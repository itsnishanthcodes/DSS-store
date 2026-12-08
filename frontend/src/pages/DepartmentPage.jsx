import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useSeo, breadcrumbJsonLd } from '../lib/seo';
import ProductCard from '../components/ProductCard';
import CatalogError, { useCatalogFailed } from '../components/CatalogError';
import { categoriesForDepartment, deptColor, getDepartment, productDepartment, SIZE_PRESETS } from '../lib/departments';
import { TempleBorder, Toran, KolamMark, SectionTitle } from '../components/Heritage';
import { BUILT_IN_BANNERS, bannerSrcSet, useDeptBanners } from '../lib/deptBanners';
import '../styles/home.css';

const OCC_NOTES = ['Under ₹999', 'Smart and easy', 'Bright and rich', 'Silk and zari'];
const KID_TABS = [
  { id: 'all', name: 'All kids' },
  { id: 'girls', name: 'Girls', cats: ['girls-frocks', 'kids-ethnic'] },
  { id: 'boys', name: 'Boys', cats: ['boys-sets', 'kids-ethnic'] },
  { id: 'babies', name: 'Babies', cats: ['babywear'] },
];

/* One banner photo. Tries each candidate in turn (admin photo, product photo, built-in
   photo) and moves on if one fails to load, so the banner never shows a broken image. */
function BannerPhoto({ candidates }) {
  const [step, setStep] = useState(0);
  const [noSet, setNoSet] = useState(false);
  const key = candidates.join('|');
  useEffect(() => {
    setStep(0);
    setNoSet(false);
  }, [key]);
  const src = candidates[Math.min(step, candidates.length - 1)];
  if (!src) return null;
  const srcSet = noSet ? undefined : bannerSrcSet(src);
  return (
    <span className="ds-arch ds-dhero__photo">
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? '(max-width: 860px) 45vw, 24vw' : undefined}
        alt=""
        loading="eager"
        decoding="async"
        onError={() => {
          if (srcSet) setNoSet(true); // the small copy is missing: try the full photo first
          else if (step < candidates.length - 1) {
            setStep(step + 1);
            setNoSet(false);
          }
        }}
      />
    </span>
  );
}

export default function DepartmentPage({ departmentId }) {
  const { products, collections, navigate, catalogLoading } = useShop();
  const catalogFailed = useCatalogFailed();
  const dept = getDepartment(departmentId) || getDepartment('women');
  useSeo({
    title: `${dept.name}'s clothing`,
    description: dept.blurb,
    path: `/${dept.id}`,
    image: dept.hero,
    jsonLd: breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: dept.name, path: `/${dept.id}` },
    ]),
  });
  const [kidTab, setKidTab] = useState('all');
  const [sort, setSort] = useState('featured');

  const cats = categoriesForDepartment(collections, dept.id);
  const items = useMemo(() => {
    let list = products.filter((p) => productDepartment(p, collections) === dept.id);
    if (dept.id === 'kids' && kidTab !== 'all') {
      const allow = KID_TABS.find((t) => t.id === kidTab)?.cats || [];
      list = list.filter((p) => allow.includes(p.category));
    }
    if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'featured') list = [...list].sort((a, b) => Number((b.tags || []).includes('bestseller')) - Number((a.tags || []).includes('bestseller')));
    return list;
  }, [products, collections, dept.id, kidTab, sort]);

  // Banner photos: the admin's choice, else the newest product photos, else built-in ones.
  // Wait for the saved choice (and for the catalogue when a product photo is needed) so the
  // banner does not swap pictures after it appears.
  const { banners, ready: bannersReady } = useDeptBanners();
  const productArt = items.slice(0, 2).map((p) => p.images?.[0]).filter(Boolean);
  const heroArt = [0, 1].map((i) => {
    const custom = banners[dept.id]?.[i];
    if (!custom && (!bannersReady || catalogLoading)) return null;
    return [...new Set([custom, productArt[i], BUILT_IN_BANNERS[dept.id][i]].filter(Boolean))];
  });
  const occasionTarget = (i) => {
    const festive = cats.find((c) => (c.parentCategories || []).includes('festive'));
    return i >= 2 && festive ? festive.slug : cats[i % Math.max(1, cats.length)]?.slug || 'all';
  };

  return (
    <div style={{ '--c': deptColor(dept.id) }}>
      <section className="ds-dhero ds-dhero--heritage">
        <Toran count={19} />
        <span className="ds-dhero__ta" aria-hidden="true">{dept.name}</span>
        <div className="ds-wrap ds-dhero__in">
          <div className="ds-reveal">
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, opacity: 0.85 }}>
              <button type="button" onClick={() => navigate('home')} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0, font: 'inherit' }}>
                Home
              </button>{' '}
              / {dept.name}
            </p>
            <p className="ds-eyebrow" style={{ color: 'var(--ds-gold)', marginTop: 16 }}>
              <KolamMark size={26} className="is-in" />
              <span>DSS {dept.name}</span>
            </p>
            <h1 className="ds-h1">{dept.name}</h1>
            <p>{dept.blurb}</p>
            <button type="button" className="ds-btn ds-btn--light" onClick={() => navigate('collection', 'group-' + dept.id)}>
              Shop all {dept.name.toLowerCase()} <ArrowRight />
            </button>
          </div>
          <div className="ds-dhero__art" aria-hidden="true">
            {heroArt.map((candidates, i) => (candidates ? <BannerPhoto key={i} candidates={candidates} /> : <span key={i} hidden />))}
          </div>
        </div>
        <TempleBorder className="ds-dhero__edge" />
      </section>

      {dept.id === 'kids' && (
        <div className="ds-wrap" style={{ paddingTop: 26 }}>
          <div className="ds-tabs">
            {KID_TABS.map((t) => (
              <button type="button" key={t.id} className={`ds-chip ${kidTab === t.id ? 'is-on' : ''}`} onClick={() => setKidTab(t.id)}>
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <section className="ds-band" style={{ paddingBottom: 20 }}>
        <div className="ds-wrap">
          <SectionTitle kicker={`${dept.name} categories`} title="Shop by" script="category" />
          <div className="ds-catrow">
            {cats.map((c) => (
              <button type="button" key={c.slug} className="ds-blob" onClick={() => navigate('collection', c.slug)}>
                <div className="ds-blob__shape">{c.imageUrl && <img src={c.imageUrl} alt="" loading="lazy" />}</div>
                <b>{c.name}</b>
                <small>{c.description?.split('.')[0]}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 20 }}>
        <div className="ds-wrap">
          <SectionTitle kicker="Dress for the day" title="Shop by" script="occasion" />
          <div className="ds-occ">
            {dept.occasions.map((o, i) => (
              <button type="button" key={o} className="ds-reveal" onClick={() => navigate('collection', occasionTarget(i))}>
                <b>{o} →</b>
                <span>{OCC_NOTES[i]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap">
          <div className="ds-sechd">
            <div>
              <h2 className="ds-h2">
                All {dept.name.toLowerCase()} <span className="ds-script">styles</span>
              </h2>
              <p className="ds-mute" style={{ margin: '8px 0 0' }}>{items.length} pieces</p>
            </div>
            <div className="ds-tabs">
              {[
                ['featured', 'Best sellers'],
                ['low', 'Price: low to high'],
                ['high', 'Price: high to low'],
              ].map(([id, label]) => (
                <button type="button" key={id} className={`ds-chip ${sort === id ? 'is-on' : ''}`} onClick={() => setSort(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <CatalogError />
          <div className="ds-grid">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {items.length === 0 && !catalogFailed && !catalogLoading && (
            <p className="ds-mute">New pieces for this section are on their way. Please check back soon.</p>
          )}
          <div style={{ marginTop: 40, padding: 24, borderRadius: 'var(--ds-radius)', background: 'var(--ds-surface)', display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <b style={{ fontFamily: 'var(--ds-font-display)', fontSize: 22 }}>Size guide</b>
            <div className="ds-sizes">
              {(dept.id === 'kids' ? SIZE_PRESETS.kids : SIZE_PRESETS[dept.id]).map((s) => (
                <span key={s}>{s}</span>
              ))}
              {dept.id === 'women' && <span>Saree: free size</span>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
