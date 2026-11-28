import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../context/ShopContext';
import { useTheme } from '../context/ThemeContext';
import { API_BASE } from '../config/api';
import ProductCard from '../components/ProductCard';
import { DEPARTMENTS, productDepartment, deptColor, getDepartment } from '../lib/departments';
import '../styles/home.css';

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const FABRICS = ['Cotton', 'Pure silk', 'Linen', 'Chiffon', 'Khadi', 'Chanderi', 'Georgette', 'Ikat', 'Muslin', 'Organza', 'Rayon', 'Banarasi'];

const DOORS = [
  { id: 'men', art: '/seed/indigo-handloom-shirt.webp', line: 'Shirts, kurtas, veshtis' },
  { id: 'women', art: '/seed/kanchipuram-silk-saree.webp', line: 'Sarees, kurtis, lehengas' },
  { id: 'kids', art: '/seed/twirl-party-frock.webp', line: 'Frocks, sets, babywear' },
];

const MOODS = [
  { name: 'Daily wear', art: '/seed/block-print-cotton-kurti.webp', c: '--ds-women', to: ['collection', 'kurtis'] },
  { name: 'Office', art: '/seed/classic-white-formal-shirt.webp', c: '--ds-men', to: ['collection', 'mens-shirts'] },
  { name: 'Festive', art: '/seed/chanderi-lehenga-set.webp', c: '--ds-kids', to: ['collection', 'group-festive'] },
  { name: 'Wedding', art: '/seed/banarasi-bridal-saree.webp', c: '--ds-accent', to: ['collection', 'sarees'] },
  { name: 'Temple', art: '/seed/silk-kara-veshti-set.webp', c: '--ds-gold', to: ['collection', 'veshtis'] },
  { name: 'Play', art: '/seed/tee-and-shorts-set.webp', c: '--ds-accent-2', to: ['collection', 'boys-sets'] },
];

const FAQS = [
  ['Do you have sizes for kids and babies?', 'Yes. Kids sizes go by age, from newborn up to 12 years, and every product page shows its size chart.'],
  ['How long does delivery take?', 'Orders leave our store within one working day. Tamil Nadu usually gets them in 1 to 2 days, metros in 2 to 3 days and the rest of India in 3 to 5 days.'],
  ['Is cash on delivery available?', 'Yes, on almost every serviceable pin code in India. Pay by cash or UPI when your parcel arrives.'],
  ['Can I exchange a size?', 'Yes. Ask within 7 days for a doorstep exchange. Sarees and fabrics must be unused, with tags.'],
  ['Can I see the sarees in person?', 'Of course. Visit our store in Rasipuram, or message us on WhatsApp for a video call of the collection.'],
];

const WAVE = 'M0 60V30C180 6 360 0 540 16S900 58 1080 44 1320 8 1440 22V60Z';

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

function SectionHead({ kicker, title, script, children }) {
  return (
    <div className="ds-sechd">
      <div className="ds-reveal">
        {kicker && <p className="ds-kicker" style={{ margin: '0 0 10px' }}>{kicker}</p>}
        <h2 className="ds-h2">
          {title} {script && <span className="ds-script">{script}</span>}
        </h2>
      </div>
      {children}
    </div>
  );
}

/* ---------- 1. Hero with three department doors ---------- */
function Hero({ productCount, navigate }) {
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
      gsap.from('.ds-door', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12, delay: 0.25 });
    }, el);
    return () => {
      window.removeEventListener('pointermove', onMove);
      ctx.revert();
    };
  }, []);

  return (
    <section className="ds-hero" ref={ref}>
      <div className="ds-hero__glow" />
      <div className="ds-wrap">
        <div className="ds-hero__top">
          <div>
            <p className="ds-kicker ds-reveal" style={{ margin: '0 0 14px' }}>DSS Dubai Sundar, Rasipuram</p>
            <SplitTitle lines={[<>Woven for every</>, <span className="ds-script" key="g">generation</span>]} />
          </div>
          <div className="ds-hero__side ds-reveal">
            <p className="ds-lead">
              Silk sarees for the bride, crisp veshtis for the groom and twirl frocks for the little ones. One family
              store, now open online.
            </p>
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
          {DOORS.map((d) => {
            const dep = getDepartment(d.id);
            return (
              <button type="button" key={d.id} className="ds-door" style={{ '--c': deptColor(d.id) }} onClick={() => navigate('department', d.id)}>
                <span className="ds-door__ring" />
                <img className="ds-door__art" src={d.art} alt="" />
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
function Walkthrough({ navigate }) {
  const root = useRef(null);
  const [step, setStep] = useState(0);
  const steps = [
    ['One thread', 'A single thread draws across the loom.'],
    ['Woven fabric', 'Threads cross and weave into cloth.'],
    ['Cut and stitched', 'The cloth becomes a shirt, a saree and a frock.'],
    ['For your family', 'Each garment lands in its department.'],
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
      gsap.set(el.querySelectorAll('.gm'), { opacity: 1, x: (i) => [-330, 0, 330][i], scale: 1 });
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
          end: '+=280%',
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
        .to('.gm', { opacity: 1, scale: 1, x: (i) => [-330, 0, 330][i], duration: 2, ease: 'power3.out', stagger: 0.12 }, 4.6)
        .to('.ds-walk__cta', { opacity: 1, duration: 0.8 }, 6.6)
        .to('.ds-walk__meter i', { scaleX: 1, duration: 7.4 }, 0);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section className="ds-walk" ref={root} aria-label="From thread to wardrobe">
      <div className="ds-walk__stage ds-wrap">
        <div>
          <p className="ds-kicker" style={{ margin: 0 }}>Scroll to see</p>
          <h2 className="ds-h2" style={{ marginTop: 8 }}>
            From thread <br />
            to <span className="ds-script">wardrobe</span>
          </h2>
          <ol className="ds-walk__steps">
            {steps.map(([t, d], i) => (
              <li key={t} className={step === i ? 'is-on' : ''}>
                <b>{t}</b>
                <span>{d}</span>
              </li>
            ))}
          </ol>
          <div className="ds-walk__meter">
            <i />
          </div>
        </div>
        <div className="ds-walk__scene">
          <svg viewBox="0 0 1000 560" role="img" aria-label="A thread weaving into cloth and becoming a shirt, a saree and a frock">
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
              <image className="ds-weave__photo" href="/seed/kanchipuram-silk-saree-fabric.webp" x="330" y="140" width="330" height="272" preserveAspectRatio="xMidYMid slice" opacity="0" />
            </g>
            {['shirt', 'saree', 'frock'].map((g, i) => (
              <g key={g} className="gm">
                <image href={`/seed/art-${g}.webp`} x="400" y="120" width="200" height="250" />
                <text x="500" y="410" textAnchor="middle" fill="var(--ds-ink)" style={{ font: '700 30px var(--ds-font-display)' }}>
                  {['Men', 'Women', 'Kids'][i]}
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

/* ---------- 3. Curvy category path ---------- */
function CurvyCategories({ collections, navigate }) {
  const box = useRef(null);
  const [path, setPath] = useState('');
  const cats = useMemo(() => {
    // Interleave departments so the path alternates Men, Women, Kids
    const by = DEPARTMENTS.map((d) => collections.filter((c) => (c.parentCategories || []).includes(d.id)));
    const out = [];
    for (let i = 0; out.length < 9 && i < 6; i++) by.forEach((list, j) => list[i] && out.length < 9 && out.push({ ...list[i], dept: DEPARTMENTS[j].id }));
    return out;
  }, [collections]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    let ctx;
    const layout = () => {
      ctx?.revert();
      const blobs = [...el.querySelectorAll('.ds-blob')];
      if (el.clientWidth < 860) {
        setPath('');
        blobs.forEach((b) => {
          b.style.left = '';
          b.style.top = '';
        });
        return;
      }
      const W = el.clientWidth;
      const d = `M ${W * 0.02} 150 C ${W * 0.55} 60, ${W * 0.96} 140, ${W * 0.9} 350 S ${W * 0.2} 440, ${W * 0.12} 620 S ${W * 0.62} 770, ${W * 0.9} 840 S ${W * 0.7} 1070, ${W * 0.42} 1070`;
      setPath(d);
      requestAnimationFrame(() => {
        const p = el.querySelector('.ds-curvy__live');
        if (!p) return;
        const L = p.getTotalLength();
        const fr = blobs.map((b, i) => (i + 0.55) / (blobs.length + 0.1));
        blobs.forEach((b, i) => {
          const pt = p.getPointAtLength(L * fr[i]);
          b.style.left = `${pt.x}px`;
          b.style.top = `${pt.y}px`;
        });
        if (prefersReduced()) return;
        ctx = gsap.context(() => {
          gsap.set(p, { strokeDasharray: L, strokeDashoffset: L });
          gsap.set(blobs, { scale: 0.5, opacity: 0, xPercent: -50, yPercent: -50 });
          const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 75%', end: 'bottom 70%', scrub: 0.6 } });
          tl.to(p, { strokeDashoffset: 0, ease: 'none', duration: 1 }, 0);
          blobs.forEach((b, i) => tl.to(b, { scale: 1, opacity: 1, duration: 0.12, ease: 'back.out(2)' }, Math.max(0, fr[i] - 0.06)));
        }, el);
      });
    };
    layout();
    const ro = new ResizeObserver(() => layout());
    ro.observe(el);
    return () => {
      ro.disconnect();
      ctx?.revert();
    };
  }, [cats.length]);

  return (
    <section className="ds-band">
      <div className="ds-wrap">
        <SectionHead kicker="Follow the thread" title="Shop by" script="category">
          <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate('collection', 'all')}>
            All categories <ArrowRight />
          </button>
        </SectionHead>
        <div className="ds-curvy" ref={box}>
          {path && (
            <svg className="ds-curvy__svg" aria-hidden="true">
              <path d={path} fill="none" stroke="var(--ds-line)" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
              <path className="ds-curvy__live" d={path} fill="none" stroke="var(--ds-accent)" strokeWidth="6" strokeLinecap="round" />
            </svg>
          )}
          {cats.map((c) => (
            <button type="button" key={c.slug} className="ds-blob" style={{ '--c': deptColor(c.dept) }} onClick={() => navigate('collection', c.slug)}>
              <div className="ds-blob__shape">{c.imageUrl && <img src={c.imageUrl} alt="" loading="lazy" />}</div>
              <b>{c.name}</b>
              <small>{getDepartment(c.dept)?.name}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 4. Curved wall of signature pieces ---------- */
function ArcCarousel({ items, navigate }) {
  const track = useRef(null);
  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const mid = el.scrollLeft + el.clientWidth / 2;
      el.querySelectorAll('.ds-arc__item').forEach((it) => {
        const c = it.offsetLeft + it.offsetWidth / 2;
        const d = Math.max(-1.6, Math.min(1.6, (c - mid) / el.clientWidth));
        it.style.transform = `translateY(${Math.abs(d) * 46}px) rotateY(${d * -28}deg) scale(${1 - Math.abs(d) * 0.06})`;
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    // start a little in, so cards curve on both sides
    el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) * 0.25);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [items.length]);

  const nudge = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.5, behavior: 'smooth' });

  return (
    <section className="ds-band" style={{ paddingBottom: 0 }}>
      <div className="ds-wrap">
        <SectionHead kicker="DSS signatures" title="Woven to be" script="remembered">
          <div className="ds-arc__nav">
            <button type="button" aria-label="Previous" onClick={() => nudge(-1)}>
              <ChevronLeft />
            </button>
            <button type="button" aria-label="Next" onClick={() => nudge(1)}>
              <ChevronRight />
            </button>
          </div>
        </SectionHead>
      </div>
      <div className="ds-arc">
        <div
          className="ds-arc__track"
          ref={track}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') nudge(1);
            if (e.key === 'ArrowLeft') nudge(-1);
          }}
        >
          {items.map((p) => (
            <div className="ds-arc__item" key={p.id}>
              <button type="button" className="ds-arc__card" onClick={() => navigate('product', p.handle)}>
                <img src={p.images?.[0]} alt="" loading="lazy" />
                <span className="ds-arc__cap">
                  <b>{p.title}</b>
                  <span>₹{Number(p.price).toLocaleString('en-IN')}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 5. Festive band with wavy edges ---------- */
function FestiveBand({ items, navigate }) {
  if (!items.length) return null;
  const loop = [...items, ...items];
  return (
    <section className="ds-festive">
      <svg className="ds-festive__wave ds-festive__wave--top" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
        <path d={WAVE} fill="currentColor" />
      </svg>
      <div className="ds-wrap ds-festive__inner">
        <div className="ds-reveal">
          <p className="ds-kicker" style={{ color: 'var(--ds-gold)', margin: '0 0 12px' }}>Diwali · Pongal · Weddings</p>
          <h2 className="ds-h2">
            The festive <span className="ds-script">edit</span>
          </h2>
          <p style={{ opacity: 0.78, margin: '16px 0 26px', lineHeight: 1.6, maxWidth: 420 }}>
            Kanchipuram silks, silk veshtis, kurta sets and pattu pavadai. Matching colours for the whole family.
          </p>
          <button type="button" className="ds-btn ds-btn--accent" style={{ background: 'var(--ds-gold)', borderColor: 'var(--ds-gold)', color: '#1b1010' }} onClick={() => navigate('collection', 'group-festive')}>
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
        <path d={WAVE} fill="currentColor" />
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

/* ---------- page ---------- */
export default function HomePage() {
  const { products, collections, navigate } = useShop();
  const { theme } = useTheme();
  const [tab, setTab] = useState('all');
  const [reviews, setReviews] = useState([]);
  const [cmsBanners, setCmsBanners] = useState([]);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [cms, rev] = await Promise.all([
          fetch(`${API_BASE}/cms/homepage`).catch(() => null),
          fetch(`${API_BASE}/customer/reviews/featured`).catch(() => null),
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
      } catch {
        // backend offline: the page works from the seeded catalog
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ScrollTrigger positions depend on fonts and theme spacing
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 400);
    return () => clearTimeout(t);
  }, [theme, products.length]);

  const withDept = useMemo(() => products.map((p) => ({ p, d: productDepartment(p, collections) })), [products, collections]);
  const signatures = useMemo(() => {
    const f = products.filter((p) => (p.tags || []).includes('featured'));
    return (f.length >= 6 ? f : products).slice(0, 10);
  }, [products]);
  const festive = useMemo(() => {
    const festSlugs = collections.filter((c) => (c.parentCategories || []).includes('festive')).map((c) => c.slug);
    return products.filter((p) => (p.tags || []).includes('festive') || festSlugs.includes(p.category)).slice(0, 10);
  }, [products, collections]);
  const trending = useMemo(
    () => withDept.filter(({ d }) => tab === 'all' || d === tab).map(({ p }) => p).slice(0, 8),
    [withDept, tab]
  );

  return (
    <div>
      <Hero productCount={products.length} navigate={navigate} />

      <div className="ds-fabrics" aria-hidden="true">
        <div className="ds-fabrics__track">
          {[...FABRICS, ...FABRICS].map((f, i) => (
            <span key={i}>{f}</span>
          ))}
        </div>
      </div>

      <Walkthrough navigate={navigate} />

      <CurvyCategories collections={collections} navigate={navigate} />

      <ArcCarousel items={signatures} navigate={navigate} />

      <section className="ds-band">
        <div className="ds-wrap">
          <SectionHead kicker="Dress for the day" title="Six" script="moods" />
          <div className="ds-moods">
            {MOODS.map((m) => (
              <button type="button" key={m.name} className="ds-mood ds-reveal" style={{ '--c': `var(${m.c})` }} onClick={() => navigate(...m.to)}>
                <img src={m.art} alt="" loading="lazy" />
                <b>{m.name}</b>
              </button>
            ))}
          </div>
        </div>
      </section>

      <FestiveBand items={festive} navigate={navigate} />

      <section className="ds-band">
        <div className="ds-wrap">
          <SectionHead kicker="Fresh on the shelves" title="Trending" script="this week">
            <div className="ds-tabs" role="tablist">
              {[{ id: 'all', name: 'All' }, ...DEPARTMENTS].map((d) => (
                <button type="button" role="tab" aria-selected={tab === d.id} key={d.id} className={`ds-chip ${tab === d.id ? 'is-on' : ''}`} onClick={() => setTab(d.id)}>
                  {d.name}
                </button>
              ))}
            </div>
          </SectionHead>
          <div className="ds-grid">
            {trending.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 36 }}>
            <button type="button" className="ds-btn" onClick={() => navigate(tab === 'all' ? 'collection' : 'department', tab === 'all' ? 'all' : tab)}>
              View all <ArrowRight />
            </button>
          </div>
        </div>
      </section>

      <CmsBanners banners={cmsBanners} navigate={navigate} />

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap ds-trust">
          {[
            ['Cash on delivery', 'Pay by cash or UPI at your door, across India.'],
            ['7-day exchange', 'Wrong size? We pick it up from your address.'],
            ['Ships in a day', 'Packed in Rasipuram, at your door in 1 to 5 days.'],
            ['Sizes for all ages', 'From newborn to 3XL, with a size chart on every piece.'],
          ].map(([t, d]) => (
            <div key={t} className="ds-reveal">
              <b>{t}</b>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap ds-two">
          <div>
            <SectionHead kicker="Kind words" title="From our" script="customers" />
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
          <div className="ds-faq">
            <SectionHead kicker="Good to know" title="Questions" />
            {FAQS.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap">
          <div className="ds-visit ds-reveal">
            <div className="ds-visit__art">
              <img src="/dss-logo-512.jpg" alt="DSS Dubai Sundar emblem" />
            </div>
            <div className="ds-visit__tx">
              <p className="ds-kicker" style={{ margin: 0 }}>Visit the store</p>
              <h2 className="ds-h2">
                Come see us in <span className="ds-script">Rasipuram</span>
              </h2>
              <p className="ds-lead">
                Touch the silk, try the fit and pick the colour in person. Our team will help the whole family shop
                together.
              </p>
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

      <section className="ds-band" style={{ background: 'var(--ds-surface)', paddingBottom: 'clamp(80px, 9vw, 130px)' }}>
        <div className="ds-wrap ds-two" style={{ alignItems: 'center' }}>
          <div>
            <h2 className="ds-h2">
              New arrivals, <span className="ds-script">first</span>
            </h2>
            <p className="ds-lead" style={{ marginTop: 12 }}>One message a week. Festive collections before anyone else.</p>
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
    </div>
  );
}
