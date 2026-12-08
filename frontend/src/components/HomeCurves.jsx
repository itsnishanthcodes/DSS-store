import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { SectionTitle } from './Heritage';
import { DEPARTMENTS, deptColor, getDepartment } from '../lib/departments';
import { linkTarget } from '../lib/homeStudio';
import '../styles/home-curves.css';

/**
 * Curved homepage showcases:
 *  - SignatureRing: signature pieces stand on the inside of a slowly turning
 *    ring. The page scroll turns it; it can also be dragged or stepped.
 *  - CategoryArches: categories as arched windows set along a gentle curve.
 *  - OccasionPanels: life's occasions as tall panels; the chosen one opens wide.
 * Every piece reads its words and products from the Home Studio config,
 * exactly like the sections they replace.
 */

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const price = (p) => `₹${Number(p.price || 0).toLocaleString('en-IN')}`;

/* ------------------------------------------------------------------ */
/* Signature ring                                                      */
/* ------------------------------------------------------------------ */

export function SignatureRing({ cfg, items, navigate }) {
  const stage = useRef(null);
  const ring = useRef(null);
  const [focus, setFocus] = useState(0);

  // the ring needs enough cards to close the circle
  const cards = useMemo(() => {
    if (!items.length) return [];
    const out = [];
    while (out.length < 12) items.forEach((p) => out.length < Math.max(12, items.length) && out.push(p));
    return out.slice(0, Math.max(12, Math.min(items.length, 16)));
  }, [items]);
  const n = cards.length;
  const step = 360 / Math.max(1, n);

  // shared motion state, written by scroll, drag and buttons, read by one rAF loop
  const m = useRef({ scroll: 0, drag: 0, target: 0, shown: 0, raf: 0, radius: 600 });

  useEffect(() => {
    const el = stage.current;
    const r = ring.current;
    if (!el || !r || !n) return undefined;
    const st = m.current;
    const nodes = [...r.children];
    const still = reduced();

    const measure = () => {
      const card = nodes[0]?.offsetWidth || 260;
      const gap = card * 0.16;
      st.radius = (card + gap) / (2 * Math.tan(Math.PI / n));
      r.style.setProperty('--r', `${st.radius.toFixed(1)}px`);
      kick();
    };

    const paint = () => {
      st.raf = 0;
      st.shown += (st.target - st.shown) * 0.12;
      if (Math.abs(st.target - st.shown) < 0.01) st.shown = st.target;
      r.style.setProperty('--turn', `${st.shown.toFixed(3)}deg`);
      // fade and disable the cards that swing round behind the viewer
      let best = 0;
      let bestA = 999;
      nodes.forEach((node, i) => {
        const a = (((i * step + st.shown) % 360) + 540) % 360 - 180;
        const abs = Math.abs(a);
        const vis = abs < 78;
        node.style.opacity = vis ? String(Math.min(1, (78 - abs) / 18)) : '0';
        node.style.visibility = vis ? 'visible' : 'hidden';
        if (abs < bestA) {
          bestA = abs;
          best = i;
        }
      });
      setFocus((f) => (f === best ? f : best));
      if (st.shown !== st.target) st.raf = requestAnimationFrame(paint);
    };
    function kick() {
      st.target = -(st.scroll + st.drag);
      if (!st.raf) st.raf = requestAnimationFrame(paint);
    }

    // page scroll turns the ring while the section crosses the screen
    const onScroll = () => {
      if (still) return;
      const b = el.getBoundingClientRect();
      const p = (window.innerHeight - b.top) / (window.innerHeight + b.height);
      st.scroll = Math.max(0, Math.min(1, p)) * step * 4;
      kick();
    };

    // drag to turn
    let down = null;
    const onDown = (e) => {
      down = { x: e.clientX, drag: st.drag, moved: false };
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 6 && !down.moved) {
        down.moved = true;
        el.setPointerCapture?.(e.pointerId);
      }
      if (down.moved) {
        st.drag = down.drag - (dx / Math.max(1, st.radius)) * (180 / Math.PI);
        kick();
      }
    };
    const onUp = () => {
      if (down?.moved) {
        // settle on the nearest card
        const total = st.scroll + st.drag;
        st.drag += Math.round(total / step) * step - total;
        kick();
        el.dataset.dragged = '1';
        setTimeout(() => delete el.dataset.dragged, 0);
      }
      down = null;
    };

    st.nudge = (dir) => {
      const total = st.scroll + st.drag;
      st.drag += Math.round(total / step) * step - total + dir * step;
      kick();
    };

    measure();
    onScroll();
    st.shown = st.target;
    paint();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [n, step]);

  if (!n) return null;
  const nudge = (d) => m.current.nudge?.(d);
  const lead = cards[focus];

  return (
    <section className="ds-band ds-ring-sec">
      <div className="ds-wrap">
        <SectionTitle kicker={cfg.kicker} title={cfg.title} script={cfg.script}>
          <div className="ds-arc__nav">
            <button type="button" aria-label="Previous piece" onClick={() => nudge(-1)}>
              <ChevronLeft />
            </button>
            <button type="button" aria-label="Next piece" onClick={() => nudge(1)}>
              <ChevronRight />
            </button>
          </div>
        </SectionTitle>
      </div>
      <div
        className="ds-ring"
        ref={stage}
        tabIndex={0}
        aria-label="Signature pieces. Drag or use the arrow keys to turn."
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') nudge(1);
          if (e.key === 'ArrowLeft') nudge(-1);
        }}
      >
        <div className="ds-ring__floor" aria-hidden="true" />
        <div className="ds-ring__spin" ref={ring} style={{ '--step': `${step}deg` }}>
          {cards.map((p, i) => (
            <div className="ds-ring__slot" key={`${p.id}-${i}`} style={{ '--i': i }}>
              <button
                type="button"
                className="ds-ring__card"
                tabIndex={i === focus ? 0 : -1}
                aria-hidden={i === focus ? undefined : true}
                onClick={() => {
                  if (stage.current?.dataset.dragged) return;
                  navigate('product', p.handle);
                }}
              >
                <img src={p.images?.[0]} alt="" loading="lazy" draggable="false" />
                <span className="ds-ring__cap">
                  <b>{p.title}</b>
                  <span>{price(p)}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>
      {lead && (
        <p className="ds-ring__now" aria-live="polite">
          <span>{lead.title}</span>
          <button type="button" onClick={() => navigate('product', lead.handle)}>
            View piece <ArrowRight size={16} />
          </button>
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Category arches                                                     */
/* ------------------------------------------------------------------ */

export function CategoryArches({ cfg, collections, navigate }) {
  const row = useRef(null);
  const tiles = useMemo(() => {
    // alternate Men, Women, Kids so the row stays balanced
    const by = DEPARTMENTS.map((d) => collections.filter((c) => (c.parentCategories || []).includes(d.id) && c.imageUrl));
    const out = [];
    for (let i = 0; out.length < 7 && i < 8; i++) by.forEach((list, j) => list[i] && out.length < 7 && out.push({ key: list[i].slug, name: list[i].name, image: list[i].imageUrl, dept: DEPARTMENTS[j].id, go: ['collection', list[i].slug] }));
    if (out.length >= 3) return out;
    // catalogue not loaded yet: the three departments
    return DEPARTMENTS.map((d) => ({ key: d.id, name: d.name, image: d.hero, dept: d.id, go: ['department', d.id] }));
  }, [collections]);

  // one entrance: the arches rise from the middle outwards
  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    if (reduced()) {
      el.classList.add('is-in');
      return undefined;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add('is-in');
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const mid = (tiles.length - 1) / 2;
  return (
    <section className="ds-band ds-arches-sec">
      <div className="ds-wrap">
        <SectionTitle kicker={cfg.kicker} title={cfg.title} script={cfg.script}>
          <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate('collection', 'all')}>
            All categories <ArrowRight />
          </button>
        </SectionTitle>
      </div>
      <div className="ds-arches" ref={row} style={{ '--n': tiles.length }}>
        {tiles.map((t, i) => {
          const u = mid ? (i - mid) / mid : 0; // -1 .. 1 across the row
          return (
            <button
              type="button"
              key={t.key}
              className="ds-catarch"
              style={{ '--u': u.toFixed(3), '--au': Math.abs(u).toFixed(3), '--c': deptColor(t.dept) }}
              onClick={() => navigate(...t.go)}
            >
              <span className="ds-catarch__win">
                <img src={t.image} alt="" loading="lazy" />
              </span>
              <b>{t.name}</b>
              <small>{getDepartment(t.dept)?.name}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Occasion panels                                                     */
/* ------------------------------------------------------------------ */

export function OccasionPanels({ cfg, navigate }) {
  const items = cfg.items || [];
  const [open, setOpen] = useState(0);
  if (!items.length) return null;
  return (
    <section className="ds-band ds-occp-sec">
      <div className="ds-wrap">
        <SectionTitle kicker={cfg.kicker} title={cfg.title} script={cfg.script} />
        {cfg.lead && <p className="ds-lead ds-occp__lead">{cfg.lead}</p>}
        <div className="ds-occp" role="list">
          {items.map((o, i) => {
            const on = i === open;
            return (
              <div
                role="listitem"
                key={o.id || i}
                className={`ds-occp__panel ${on ? 'is-open' : ''}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(i)}
              >
                {o.image ? <img src={o.image} alt="" loading="lazy" /> : <span className="ds-occp__noimg" />}
                <button type="button" className="ds-occp__tab" aria-expanded={on} onClick={() => (on ? navigate(...linkTarget(o.link)) : setOpen(i))}>
                  <span className="ds-occp__name">{o.name}</span>
                </button>
                <div className="ds-occp__body" aria-hidden={!on}>
                  <b>{o.name}</b>
                  <p>{o.line}</p>
                  <button type="button" className="ds-occp__go" tabIndex={on ? 0 : -1} onClick={() => navigate(...linkTarget(o.link))}>
                    Shop the look <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
