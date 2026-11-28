import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { DEPARTMENTS, deptColor } from '../lib/departments';
import '../styles/home.css';

const VALUES = [
  ['Straight from the loom', 'We buy from weavers and mills in Kanchipuram, Chanderi and across Tamil Nadu, so prices stay fair.'],
  ['Checked by hand', 'Every saree, shirt and frock is checked for weave, colour and stitching before it is packed.'],
  ['One store, every age', 'Men, women and kids shop together, from a newborn jhabla to a wedding silk.'],
  ['Still a local shop', 'Visit us in Rasipuram to touch the fabric, try the fit and pick colours in person.'],
];

export default function AboutUsPage() {
  const { navigate } = useShop();
  return (
    <div>
      <section className="ds-band">
        <div className="ds-wrap ds-two" style={{ alignItems: 'center' }}>
          <div className="ds-reveal" style={{ display: 'grid', gap: 18 }}>
            <p className="ds-kicker" style={{ margin: 0 }}>The DSS story</p>
            <h1 className="ds-h1" style={{ fontSize: 'clamp(42px, 6vw, 88px)' }}>
              A family textile shop, now <span className="ds-script">online</span>
            </h1>
            <p className="ds-lead">
              DSS Dubai Sundar began as a textile counter in Rasipuram, stacked with bolts of cotton and silk. Families
              came to us for festival sarees, wedding veshtis and school clothes for their children. That has not changed.
              Now the same collection reaches homes across India.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ds-btn ds-btn--accent" onClick={() => navigate('collection', 'all')}>
                Explore the store <ArrowRight />
              </button>
              <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate('contact-us')}>
                Visit us
              </button>
            </div>
          </div>
          <div className="ds-visit__art ds-reveal" style={{ borderRadius: 'var(--ds-radius)', minHeight: 420 }}>
            <img src="/dss-logo-512.jpg" alt="DSS Dubai Sundar emblem" />
          </div>
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap ds-trust">
          {VALUES.map(([t, d]) => (
            <div key={t} className="ds-reveal">
              <b>{t}</b>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ds-band" style={{ paddingTop: 0 }}>
        <div className="ds-wrap">
          <h2 className="ds-h2 ds-reveal" style={{ marginBottom: 24 }}>
            Three <span className="ds-script">departments</span>
          </h2>
          <div className="ds-occ" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))' }}>
            {DEPARTMENTS.map((d) => (
              <button type="button" key={d.id} className="ds-reveal" style={{ '--c': deptColor(d.id) }} onClick={() => navigate('department', d.id)}>
                <span>{d.blurb}</span>
                <b>{d.name} →</b>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
