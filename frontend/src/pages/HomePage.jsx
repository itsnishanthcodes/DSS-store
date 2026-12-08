import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Truck, RefreshCw, Banknote, Ruler, Gift, ShieldCheck, Heart, Sparkles, Store, Scissors, Phone, Award } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../context/ShopContext';

import { useSeo, storeJsonLd } from '../lib/seo';
import { useTheme } from '../context/ThemeContext';
import { API_BASE } from '../config/api';
import ProductCard from '../components/ProductCard';
import CatalogError, { useCatalogFailed } from '../components/CatalogError';
import { DEPARTMENTS, productDepartment, deptColor, getDepartment } from '../lib/departments';
import { SectionTitle, TempleBorder, Toran, KolamMark } from '../components/Heritage';
import { resolveHome, pickProducts, linkTarget } from '../lib/homeStudio';
import ShopWalk from '../components/ShopWalk';
import { SignatureRing, CategoryArches, OccasionPanels } from '../components/HomeCurves';
import '../styles/home.css';
import '../styles/saree-walk.css';

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const FABRICS = ['Kanchipuram silk', 'Pure cotton', 'Chettinad cotton', 'Handloom', 'Banarasi', 'Chanderi', 'Mulberry silk', 'Linen', 'Organza', 'Muslin', 'Zari', 'Khadi'];

/* ---------- small pieces ---------- */
function SplitTitle({ lines, className = 'ds-h1', as: Tag = 'h1' }) {
  return (
    <Tag className={`${className} ds-reveal`}>
      {lines.map((l, i) => (
        <span className="ds-split-line" key={i}>
          <span>{l}</span>
        </span>
      ))}
    </Tag>
  );
}

function SectionHead({ ta, kicker, title, script, children, center }) {
  return (
    <SectionTitle kicker={kicker} title={title} script={script} center={center}>
      {children}
    </SectionTitle>
  );
}

/* ---------- 1. Hero with three department doors ---------- */
function Hero({ cfg, productCount, navigate }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const arts = el.querySelectorAll('.ds-door__art');
    const onMove = (e) => {
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      arts.forEach((a, i) => {
        a.style.translate = `${x * (10 + i * 6)}px ${y * (8 + i * 4)}px`;
      });
    };
    window.addEventListener('pointermove', onMove);
    const ctx = gsap.context(() => {
      // plays when the doors come into view (they sit below the walkthrough, so a timer would finish off screen)
      const tw = gsap.from('.ds-door', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12, paused: true });
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        tw.play();
        io.disconnect();
      }, { rootMargin: '0px 0px -12% 0px' });
      io.observe(el.querySelector('.ds-doors') || el);
      return () => io.disconnect();
    }, el);
    return () => {
      window.removeEventListener('pointermove', onMove);
      ctx.revert();
    };
  }, []);

  return (
    <section className="ds-hero ds-kolam-bg" ref={ref}>
      <Toran />
      <div className="ds-hero__glow" />
      <div className="ds-wrap">
        <div className="ds-hero__top">
          <div>
            <p className="ds-eyebrow ds-reveal">
              <KolamMark size={28} />
              <span>{cfg.kicker}</span>
            </p>
            <SplitTitle lines={[<>{cfg.title}</>, <span className="ds-script" key="g">{cfg.script}</span>]} />
          </div>
          <div className="ds-hero__side ds-reveal">
            <p className="ds-lead">{cfg.lead}</p>
            <div className="ds-hero__stats">
              <div>
                <b>{productCount}+</b>
                <span>styles in store</span>
              </div>
              <div>
                <b>3</b>
                <span>departments</span>
              </div>
              <div>
                <b>COD</b>
                <span>across India</span>
              </div>
            </div>
          </div>
        </div>
        <div className="ds-doors">
          {cfg.doors.map((d, i) => {
            const dep = getDepartment(d.dept);
            if (!dep) return null;
            return (
              <button type="button" key={d.dept} className="ds-door" style={{ '--c': deptColor(d.dept) }} onClick={() => navigate('department', d.dept)}>
                <span className="ds-door__ring" />
                {d.image && (
                  <img
                    className="ds-door__art"
                    src={d.image}
                    alt=""
                    loading="eager"
                    decoding="async"
                    fetchPriority={i === 0 ? 'high' : 'auto'}
                  />
                )}
                <span className="ds-door__name">{dep.name}</span>
                <span className="ds-door__row">
                  {d.line}
                  <span className="ds-door__go">
                    <ArrowRight size={20} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- 2. Scroll walkthrough: thread to wardrobe ---------- */
function Walkthrough({ cfg, navigate }) {
  const root = useRef(null);
  const [step, setStep] = useState(0);
  const steps = [
    ['Thread', 'Cotton and silk yarn, dyed in deep traditional colours.'],
    ['Weave', 'Warp and weft cross on the loom, line by line.'],
    ['Tailoring', 'The cloth becomes a shirt and a frock.'],
    ['Family', 'Every generation finds its piece at DSS.'],
  ];

  const weave = useMemo(() => {
    const cols = ['#c9a24a', '#7a1f2b', '#e9e0cf', '#2c3e5c'];
    const v = Array.from({ length: 40 }, (_, i) => ({ x: 332 + i * 8.2, c: cols[i % 4] }));
    const h = Array.from({ length: 33 }, (_, j) => ({ y: 142 + j * 8.2, c: cols[(j + 2) % 4] }));
    return { v, h };
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const thread = el.querySelector('.ds-thread');
    const len = thread.getTotalLength();
    gsap.set(thread, { strokeDasharray: len, strokeDashoffset: len * 0.7 });
    if (prefersReduced()) {
      gsap.set(thread, { strokeDashoffset: 0 });
      gsap.set(el.querySelectorAll('.wv,.wh'), { scale: 1 });
      gsap.set(el.querySelectorAll('.gm'), { opacity: 1, x: (i) => [-220, 220][i], scale: 1 });
      gsap.set(el.querySelector('.ds-walk__cta'), { opacity: 1 });
      setStep(3);
      return undefined;
    }
    const ctx = gsap.context(() => {
      gsap.set('.wv', { scaleY: 0, transformOrigin: '50% 0%' });
      gsap.set('.wh', { scaleX: 0, transformOrigin: '0% 50%' });
      gsap.set('.gm', { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' });
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: () => (window.innerWidth < 860 ? '+=170%' : '+=280%'), // shorter on phones
          scrub: 0.8,
          pin: '.ds-walk__stage',
          onUpdate: (self) => {
            const p = self.progress;
            setStep(p < 0.22 ? 0 : p < 0.48 ? 1 : p < 0.78 ? 2 : 3);
          },
        },
      });
      tl.to(thread, { strokeDashoffset: 0, duration: 2 })
        .to('.wv', { scaleY: 1, stagger: 0.08, duration: 1 }, 1.6)
        .to('.wh', { scaleX: 1, stagger: 0.08, duration: 1 }, 2)
        .to('.ds-weave__photo', { opacity: 1, duration: 1 }, 3.3)
        .to('.ds-weave', { opacity: 0, scale: 0.6, transformOrigin: '50% 50%', duration: 1 }, 4.4)
        .to(thread, { opacity: 0.25, duration: 1 }, 4.4)
        .to('.gm', { opacity: 1, scale: 1, x: (i) => [-220, 220][i], duration: 2, ease: 'power3.out', stagger: 0.12 }, 4.6)
        .to('.ds-walk__cta', { opacity: 1, duration: 0.8 }, 6.6)
        .to('.ds-walk__meter i', { scaleX: 1, duration: 7.4 }, 0);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section className="ds-walk" ref={root} aria-label="From thread to wardrobe">
      <div className="ds-walk__stage ds-wrap">
        <div>
          <h2 className="ds-h2">
            {cfg.title} <span className="ds-script">{cfg.script}</span>
          </h2>
          <ol className="ds-walk__steps">
            {steps.map(([t, d], i) => (
              <li key={t} className={step === i ? 'is-on' : ''}>
                <b>
                  {t}
                </b>
                <span>{d}</span>
              </li>
            ))}
          </ol>
          <div className="ds-walk__meter">
            <i />
          </div>
        </div>
        <div className="ds-walk__scene">
          <svg viewBox="0 0 1000 560" role="img" aria-label="A thread weaving into cloth and becoming a shirt and a frock">
            <path
              className="ds-thread"
              d="M-40 300 C120 140 220 460 360 300 S600 140 640 300 S880 460 1040 250"
              fill="none"
              stroke="var(--ds-accent)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <g className="ds-weave">
              {weave.v.map((r, i) => (
                <rect key={`v${i}`} className="wv" x={r.x} y="140" width="4" height="272" rx="1" fill={r.c} />
              ))}
              {weave.h.map((r, i) => (
                <rect key={`h${i}`} className="wh" x="330" y={r.y} width="330" height="4" rx="1" fill={r.c} opacity="0.9" />
              ))}
              <image className="ds-weave__photo" href="/assets/home/weave-kanchipuram.webp" x="330" y="140" width="330" height="272" preserveAspectRatio="xMidYMid slice" opacity="0" />
            </g>
            {['shirt', 'frock'].map((g, i) => (
              <g key={g} className="gm">
                <image href={`/assets/home/walk-${g}.webp`} x="400" y="120" width="200" height="250" />
                <text x="500" y="410" textAnchor="middle" fill="var(--ds-ink)" style={{ font: '700 30px var(--ds-font-display)' }}>
                  {['Men', 'Kids'][i]}
                </text>
              </g>
            ))}
          </svg>
          <div className="ds-walk__cta">
            {DEPARTMENTS.map((d) => (
              <button type="button" key={d.id} className="ds-btn" style={{ background: deptColor(d.id), borderColor: deptColor(d.id), color: '#fff' }} onClick={() => navigate('department', d.id)}>
                Shop {d.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* Category arches, signature ring and occasion panels live in components/HomeCurves.jsx */

/* ---------- 5. Festive band with wavy edges ---------- */
function festivalNow(calendar, date = new Date()) {
  const m = date.getMonth();
  const i = calendar.findIndex((f) => (f.months || []).includes(m));
  if (i >= 0) return i;
  const next = calendar.findIndex((f) => (f.months || [])[0] > m);
  return next >= 0 ? next : 0;
}

function FestiveBand({ cfg, items, navigate }) {
  const calendar = cfg.calendar || [];
  const nowIdx = festivalNow(calendar);
  if (!items.length) return null;
  const loop = [...items, ...items];
  return (
    <section className="ds-festive">
      <svg className="ds-festive__wave ds-festive__wave--top" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 V34 C 180 4, 360 4, 540 26 S 900 58, 1080 30 S 1340 2, 1440 22 V60 Z" fill="currentColor" />
      </svg>
      <div className="ds-wrap ds-festive__inner">
        <div className="ds-reveal">
          <p className="ds-eyebrow" style={{ color: 'var(--ds-gold)' }}>
            <KolamMark size={26} className="is-in" />
            <span>{cfg.kicker}</span>
          </p>
          <h2 className="ds-h2">
            {cfg.title} <span className="ds-script">{cfg.script}</span>
          </h2>
          <ol className="ds-cal">
            {calendar.map((f, i) => (
              <li key={f.id || i} className={i === nowIdx ? 'is-now' : ''}>
                <span className="ds-cal__m">
                  <b>{f.month}</b>
                  <small>{f.when}</small>
                </span>
                <span className="ds-cal__t">
                  <b>
                    {f.name}
                    {i === nowIdx && <em>This season</em>}
                  </b>
                  <small>{f.note}</small>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="ds-btn ds-btn--accent" style={{ background: 'var(--ds-gold)', borderColor: 'var(--ds-gold)', color: '#1b1010', marginTop: 22 }} onClick={() => navigate('collection', 'group-festive')}>
            Shop festive <ArrowRight />
          </button>
        </div>
        <div className="ds-festive__film">
          <div className="ds-festive__strip">
            {loop.map((p, i) => (
              <button type="button" key={`${p.id}-${i}`} className="ds-festive__item" onClick={() => navigate('product', p.handle)} tabIndex={i >= items.length ? -1 : 0}>
                <img src={p.images?.[0]} alt="" loading="lazy" />
                <div>
                  <b>{p.title}</b>
                  <span>₹{Number(p.price).toLocaleString('en-IN')}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
      <svg className="ds-festive__wave ds-festive__wave--bottom" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 V34 C 180 4, 360 4, 540 26 S 900 58, 1080 30 S 1340 2, 1440 22 V60 Z" fill="currentColor" />
      </svg>
    </section>
  );
}

/* ---------- 6. Offers from the admin homepage CMS ---------- */
function CmsBanners({ banners, navigate }) {
  if (!banners.length) return null;
  const go = (url) => {
    if (url?.startsWith('/product/')) navigate('product', url.replace('/product/', ''));
    else if (url?.startsWith('/collection/')) navigate('collection', url.replace('/collection/', ''));
    else navigate('collection', 'all');
  };
  return (
    <section className="ds-band" style={{ paddingTop: 0 }}>
      <div className="ds-wrap" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))' }}>
        {banners.slice(0, 4).map((b, i) => (
          <button
            type="button"
            key={b.id || i}
            className="ds-reveal"
            onClick={() => go(b.cta_url)}
            style={{ border: 0, padding: 0, cursor: 'pointer', borderRadius: 'var(--ds-radius)', overflow: 'hidden', background: 'var(--ds-surface)' }}
          >
            <img src={b.desktop_image_url} alt={b.title || 'Offer'} style={{ width: '100%', display: 'block', aspectRatio: '16/7', objectFit: 'cover' }} loading="lazy" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------- Know your weave ---------- */
function WeaveGuide({ cfg, navigate }) {
  const [active, setActive] = useState(0);
  const items = cfg.items || [];
  const w = items[Math.min(active, items.length - 1)];
  if (!w) return null;
  return (
    <section className="ds-band ds-weaves">
      <div className="ds-wrap">
        <SectionHead kicker={cfg.kicker} title={cfg.title} script={cfg.script} />
        <div className="ds-weaves__grid">
          <div className="ds-weaves__list" role="tablist" aria-label="Weaves">
            {items.map((x, i) => (
              <button type="button" role="tab" aria-selected={x === w} key={x.id || i} className={x === w ? 'is-on' : ''} onClick={() => setActive(i)} onMouseEnter={() => setActive(i)}>
                <span className="ds-weaves__no">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <b>{x.name}</b>
                </span>
              </button>
            ))}
          </div>
          <div className="ds-weaves__view" key={w.id || active}>
            <div className="ds-weaves__img">
              {w.image && <img src={w.image} alt={`${w.name} fabric close-up`} loading="lazy" />}
              {w.from && <span className="ds-weaves__from">{w.from}</span>}
            </div>
            <div className="ds-weaves__tx">
              <h3 className="ds-h3">{w.name}</h3>
              <p>{w.feel}</p>
              <dl>
                <div>
                  <dt>Best for</dt>
                  <dd>{w.best}</dd>
                </div>
                <div>
                  <dt>Care</dt>
                  <dd>{w.care}</dd>
                </div>
              </dl>
              <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate(...linkTarget(w.link))}>
                See it in store <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Our promise ---------- */
const PROMISE_ICON = { banknote: Banknote, refresh: RefreshCw, truck: Truck, ruler: Ruler, gift: Gift, shield: ShieldCheck, heart: Heart, sparkles: Sparkles, store: Store, scissors: Scissors, phone: Phone, award: Award };

function PromiseRow({ cfg }) {
  const items = cfg.items || [];
  if (!items.length) return null;
  return (
    <section className="ds-band" style={{ paddingTop: 0 }}>
      <div className="ds-wrap ds-promise" style={{ '--n': items.length }}>
        {items.map((it, i) => {
          const Icon = PROMISE_ICON[it.icon] || Sparkles;
          return (
            <div key={it.id || i} className="ds-promise__item ds-reveal">
              <span className="ds-promise__icon">
                <Icon size={22} />
              </span>
              <b>{it.title}</b>
              <span>{it.text}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Heritage: emblem + silk care ---------- */
function Heritage({ cfg, navigate }) {
  return (
    <section className="ds-band ds-heritage">
      <TempleBorder className="ds-heritage__edge" />
      <div className="ds-wrap ds-heritage__in">
        <div className="ds-heritage__emblem ds-reveal">
          <div className="ds-heritage__seal">
            <img loading="lazy" decoding="async" src="/dss-logo-512.jpg" alt="DSS Dubai Sundar emblem" />
          </div>
          <p className="ds-eyebrow" style={{ color: 'var(--ds-gold)', justifyContent: 'center' }}>
            <span>{cfg.kicker}</span>
          </p>
          <h2 className="ds-h2">
            {cfg.title} <span className="ds-script">{cfg.script}</span>
          </h2>
          <p>{cfg.text}</p>
          <button type="button" className="ds-btn ds-btn--light" onClick={() => navigate('about-us')}>
            Read our story <ArrowRight />
          </button>
        </div>
        <div className="ds-heritage__care">
          <p className="ds-eyebrow" style={{ color: 'var(--ds-gold)' }}>
            <KolamMark size={26} className="is-in" />
            <span>Pattu care</span>
          </p>
          <h3 className="ds-h2" style={{ fontSize: 'clamp(30px, 3.4vw, 46px)' }}>
            {cfg.careTitle} <span className="ds-script">{cfg.careScript}</span>
          </h3>
          <ol>
            {(cfg.care || []).map((c, i) => (
              <li key={c.id || i} className="ds-reveal">
                <span>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <b>{c.title}</b>
                  <small>{c.text}</small>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <TempleBorder flip className="ds-heritage__edge" />
    </section>
  );
}

/* ---------- page ---------- */
const STUDIO_MSG = 'dss-home-studio';
const inStudioPreview = () => {
  try {
    return typeof window !== 'undefined' && window.parent !== window && new URLSearchParams(window.location.search).has('studio');
  } catch {
    return false;
  }
};

export default function HomePage() {
  const { products, collections, navigate } = useShop();
  const catalogFailed = useCatalogFailed();
  useSeo({ path: '/', jsonLd: storeJsonLd() });
  const { theme } = useTheme();
  const [tab, setTab] = useState('all');
  const [reviews, setReviews] = useState([]);
  const [cmsBanners, setCmsBanners] = useState([]);
  const [joined, setJoined] = useState(false);
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [cms, rev, studio] = await Promise.all([
          fetch(`${API_BASE}/cms/homepage`).catch(() => null),
          fetch(`${API_BASE}/customer/reviews/featured`).catch(() => null),
          fetch(`${API_BASE}/cms/home-studio`).catch(() => null),
        ]);
        if (alive && cms?.ok) {
          const data = await cms.json();
          const hero = (data?.sections || []).find((s) => s.section_type === 'hero_slider' || s.section_type === 'promo_banner');
          const list = (hero?.banners || []).filter((b) => b.desktop_image_url);
          setCmsBanners(list);
        }
        if (alive && rev?.ok) {
          const r = await rev.json();
          if (Array.isArray(r)) setReviews(r.slice(0, 3));
        }
        if (alive && studio?.ok) {
          const st = await studio.json();
          if (st && typeof st === 'object') setSaved(st.config || null);
        }
      } catch {
        // backend offline: the page works from the built-in content and seeded catalog
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Live preview inside the admin's Home Studio: the editor posts its draft here.
  useEffect(() => {
    if (!inStudioPreview()) return undefined;
    const onMsg = (e) => {
      if (e.origin !== window.location.origin || !e.data || e.data.source !== STUDIO_MSG) return;
      if (e.data.type === 'draft') setDraft(e.data.config || null);
      if (e.data.type === 'focus') {
        const el = document.querySelector(`[data-home-section="${CSS.escape(String(e.data.id || ''))}"]`);
        const target = el?.firstElementChild || el;
        // scrollIntoView would also scroll the admin page around the preview frame
        if (target) window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' });
      }
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({ source: STUDIO_MSG, type: 'ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const home = useMemo(() => resolveHome(draft || saved), [draft, saved]);
  const S = home.sections;

  // ScrollTrigger positions depend on fonts, theme spacing and section order
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 400);
    return () => clearTimeout(t);
  }, [theme, products.length, home]);

  const signatures = useMemo(() => pickProducts(S.signatures.source, products, collections), [S.signatures.source, products, collections]);
  const festive = useMemo(() => pickProducts(S.festive.source, products, collections), [S.festive.source, products, collections]);
  const trendingPool = useMemo(
    () => pickProducts({ ...S.trending.source, limit: 24 }, products, collections).map((p) => ({ p, d: productDepartment(p, collections) })),
    [S.trending.source, products, collections]
  );
  const trendLimit = Math.max(1, Math.min(24, Number(S.trending.source?.limit) || 8));
  const trending = useMemo(
    () => trendingPool.filter(({ d }) => tab === 'all' || d === tab).map(({ p }) => p).slice(0, trendLimit),
    [trendingPool, tab, trendLimit]
  );

  const render = {
    walkthrough: () => <Walkthrough cfg={S.walkthrough} navigate={navigate} />,
    occasions: () => <OccasionPanels cfg={S.occasions} navigate={navigate} />,
    categories: () => (
      <>
        <TempleBorder tone="accent" className="ds-divider" />
        <CategoryArches cfg={S.categories} collections={collections} navigate={navigate} />
      </>
    ),
    weaves: () => <WeaveGuide cfg={S.weaves} navigate={navigate} />,
    signatures: () => (signatures.length ? <SignatureRing cfg={S.signatures} items={signatures} navigate={navigate} /> : null),
    festive: () => <FestiveBand cfg={S.festive} items={festive} navigate={navigate} />,
    trending: () => (
      <section className="ds-band">
        <div className="ds-wrap">
          <SectionHead kicker={S.trending.kicker} title={S.trending.title} script={S.trending.script}>
            <div className="ds-tabs" role="tablist">
              {[{ id: 'all', name: 'All' }, ...DEPARTMENTS].map((d) => (
                <button type="button" role="tab" aria-selected={tab === d.id} key={d.id} className={`ds-chip ${tab === d.id ? 'is-on' : ''}`} onClick={() => setTab(d.id)}>
                  {d.name}
                </button>
              ))}
            </div>
          </SectionHead>
          <CatalogError />
          <div className="ds-grid">
            {trending.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 36, display: catalogFailed ? 'none' : undefined }}>
            <button type="button" className="ds-btn" onClick={() => navigate(tab === 'all' ? 'collection' : 'department', tab === 'all' ? 'all' : tab)}>
              View all <ArrowRight />
            </button>
          </div>
        </div>
      </section>
    ),
    banners: () => <CmsBanners banners={cmsBanners} navigate={navigate} />,
    promises: () => <PromiseRow cfg={S.promises} />,
    heritage: () => <Heritage cfg={S.heritage} navigate={navigate} />,
    stories: () => (
      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap ds-two">
          <div>
            <SectionHead kicker="Kind words" title={S.stories.reviewsTitle} script={S.stories.reviewsScript} />
            {reviews.length > 0 ? (
              <div style={{ display: 'grid', gap: 14 }}>
                {reviews.map((r, i) => (
                  <div className="ds-review ds-reveal" key={r.id || i}>
                    <span className="ds-review__stars">{'★'.repeat(Math.round(Number(r.rating) || 5))}</span>
                    <p style={{ margin: 0, lineHeight: 1.6 }}>{r.comment || r.body || r.review_text}</p>
                    <b style={{ fontSize: 14 }}>{r.customer_name || r.name || 'Verified buyer'}</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ds-review ds-reveal">
                <span className="ds-review__stars">★★★★★</span>
                <p style={{ margin: 0, lineHeight: 1.6 }} className="ds-mute">
                  Reviews from your customers appear here once they start rating their orders.
                </p>
              </div>
            )}
          </div>
          {(S.stories.faqs || []).length > 0 && (
            <div className="ds-faq">
              <SectionHead kicker="Good to know" title={S.stories.faqTitle} />
              {S.stories.faqs.map((f, i) => (
                <details key={f.id || i}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          )}
        </div>
      </section>
    ),
    visit: () => (
      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap">
          <div className="ds-visit ds-reveal">
            <div className="ds-visit__art ds-visit__art--photo">
              {S.visit.image && <img loading="lazy" decoding="async" src={S.visit.image} alt="Inside the DSS store" />}
            </div>
            <div className="ds-visit__tx">
              <p className="ds-eyebrow" style={{ margin: 0 }}>
                <span>{S.visit.kicker}</span>
              </p>
              <h2 className="ds-h2">
                {S.visit.title} <span className="ds-script">{S.visit.script}</span>
              </h2>
              <p className="ds-lead">{S.visit.text}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="ds-btn ds-btn--accent" onClick={() => navigate('contact-us')}>
                  Store details <ArrowRight />
                </button>
                <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate('about-us')}>
                  Our story
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    ),
    newsletter: () => (
      <section className="ds-band ds-kolam-bg" style={{ background: 'var(--ds-surface)', paddingBottom: 'clamp(80px, 9vw, 130px)' }}>
        <div className="ds-wrap ds-two" style={{ alignItems: 'center' }}>
          <div>
            <p className="ds-eyebrow">
              <span>{S.newsletter.kicker}</span>
            </p>
            <h2 className="ds-h2">
              {S.newsletter.title} <span className="ds-script">{S.newsletter.script}</span>
            </h2>
            <p className="ds-lead" style={{ marginTop: 12 }}>{S.newsletter.text}</p>
          </div>
          {joined ? (
            <p style={{ fontWeight: 700, fontSize: 18 }}>Thank you. You are on the list.</p>
          ) : (
            <form
              className="ds-news"
              onSubmit={(e) => {
                e.preventDefault();
                setJoined(true);
              }}
            >
              <input type="email" required placeholder="Email address" aria-label="Email address" />
              <button type="submit" className="ds-btn ds-btn--accent">
                Subscribe
              </button>
            </form>
          )}
        </div>
      </section>
    ),
  };

  const hidden = new Set(home.hidden);

  return (
    <div>
      <ShopWalk navigate={navigate} />

      <div data-home-section="hero" className="ds-home-slot">
        <Hero cfg={S.hero} productCount={products.length} navigate={navigate} />
      </div>

      <div className="ds-fabrics" aria-hidden="true">
        <div className="ds-fabrics__track">
          {[...FABRICS, ...FABRICS].map((f, i) => (
            <span key={i}>{f}</span>
          ))}
        </div>
      </div>

      {home.order.map((id) =>
        hidden.has(id) || !render[id] ? null : (
          <div key={id} data-home-section={id} className="ds-home-slot">
            {render[id]()}
          </div>
        )
      )}
    </div>
  );
}
