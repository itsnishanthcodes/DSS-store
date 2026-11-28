import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import ProductCard from '../components/ProductCard';
import { categoriesForDepartment, deptColor, getDepartment, productDepartment, SIZE_PRESETS } from '../lib/departments';
import '../styles/home.css';

const OCC_NOTES = ['Under ₹999', 'Smart and easy', 'Bright and rich', 'Silk and zari'];
const KID_TABS = [
  { id: 'all', name: 'All kids' },
  { id: 'girls', name: 'Girls', cats: ['girls-frocks', 'kids-ethnic'] },
  { id: 'boys', name: 'Boys', cats: ['boys-sets', 'kids-ethnic'] },
  { id: 'babies', name: 'Babies', cats: ['babywear'] },
];

export default function DepartmentPage({ departmentId }) {
  const { products, collections, navigate } = useShop();
  const dept = getDepartment(departmentId) || getDepartment('women');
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

  const heroArt = items.slice(0, 2).map((p) => p.images?.[0]).filter(Boolean);
  const occasionTarget = (i) => {
    const festive = cats.find((c) => (c.parentCategories || []).includes('festive'));
    return i >= 2 && festive ? festive.slug : cats[i % Math.max(1, cats.length)]?.slug || 'all';
  };

  return (
    <div style={{ '--c': deptColor(dept.id) }}>
      <section className="ds-dhero">
        <div className="ds-wrap ds-dhero__in">
          <div className="ds-reveal">
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, opacity: 0.85 }}>
              <button type="button" onClick={() => navigate('home')} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', padding: 0, font: 'inherit' }}>
                Home
              </button>{' '}
              / {dept.name}
            </p>
            <h1 className="ds-h1">{dept.name}</h1>
            <p>{dept.blurb}</p>
            <button type="button" className="ds-btn ds-btn--light" onClick={() => navigate('collection', 'group-' + dept.id)}>
              Shop all {dept.name.toLowerCase()} <ArrowRight />
            </button>
          </div>
          <div className="ds-dhero__art" aria-hidden="true">
            {heroArt.map((src) => (
              <img key={src} src={src} alt="" style={{ borderRadius: 'var(--ds-radius)' }} />
            ))}
          </div>
        </div>
        <svg className="ds-dhero__wave" viewBox="0 0 1440 50" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 50V28C200 4 420 0 640 18S1100 50 1440 16V50Z" fill="currentColor" />
        </svg>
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
          <h2 className="ds-h2 ds-reveal">
            Shop by <span className="ds-script">category</span>
          </h2>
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
          <h2 className="ds-h2 ds-reveal" style={{ marginBottom: 24 }}>
            Shop by <span className="ds-script">occasion</span>
          </h2>
          <div className="ds-occ">
            {dept.occasions.map((o, i) => (
              <button type="button" key={o} className="ds-reveal" onClick={() => navigate('collection', occasionTarget(i))}>
                <span>{OCC_NOTES[i]}</span>
                <b>{o} →</b>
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
          <div className="ds-grid">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {items.length === 0 && <p className="ds-mute">No products here yet. Add some from the admin dashboard.</p>}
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
