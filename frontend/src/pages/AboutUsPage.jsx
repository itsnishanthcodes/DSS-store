import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { DEPARTMENTS, deptColor } from '../lib/departments';
import { PageHeader, SectionTitle, TempleBorder, KolamMark } from '../components/Heritage';
import { TA, DEPT_TA, WEAVES } from '../lib/heritage';
import '../styles/home.css';

const VALUES = [
  ['நேர்மை', 'Honesty', 'Fair prices, bought straight from weavers and mills. What you see is what reaches your home.'],
  ['தரம்', 'Quality', 'Every saree, shirt and frock is checked for weave, colour and stitching before it is packed.'],
  ['குடும்பம்', 'Family', 'Men, women and kids shop together, from a newborn jhabla to a wedding silk.'],
  ['கைத்தறி', 'Handloom', 'We keep handloom cottons and silks on our shelves so the weavers keep weaving.'],
];

const JOURNEY = [
  ['The loom', 'Silks from Kanchipuram, cottons from Chettinad and handloom from weaving towns across Tamil Nadu.'],
  ['Our counter', 'Each piece is unfolded, checked and priced by people who know fabric by touch.'],
  ['Your function', 'From a naming ceremony to a wedding, we help the whole family choose together.'],
  ['Your doorstep', 'Now the same collection is packed in Rasipuram and delivered across India.'],
];

export default function AboutUsPage() {
  const { navigate } = useShop();
  return (
    <div>
      <PageHeader
        ta={TA.story}
        kicker="The DSS story"
        title="A family textile shop,"
        script="now online"
        sub="DSS Dubai Sundar is a textile store in Rasipuram. Families come to us for festival sarees, wedding veshtis and their children's clothes. Now the same collection reaches homes across India."
        crumbs={
          <>
            <button type="button" onClick={() => navigate('home')}>Home</button>
            <span>/</span>
            <b>About</b>
          </>
        }
      >
        <button type="button" className="ds-btn ds-btn--accent" onClick={() => navigate('collection', 'all')}>
          Explore the store <ArrowRight />
        </button>
        <button type="button" className="ds-btn ds-btn--ghost" onClick={() => navigate('contact-us')}>
          Visit us
        </button>
      </PageHeader>

      <section className="ds-band">
        <div className="ds-wrap ds-about-emblem">
          <div className="ds-heritage__seal ds-reveal" style={{ width: 'min(300px, 70vw)' }}>
            <img src="/dss-logo-512.jpg" alt="DSS Dubai Sundar emblem" />
          </div>
          <div className="ds-reveal">
            <SectionTitle ta={TA.tradition} kicker="Our emblem" title="What our seal" script="says" />
            <p className="ds-lead" style={{ marginTop: -8 }}>
              The red script reads DSS. Around it, the store's name is written in Tamil,{' '}
              <span className="ds-ta">துபாய் சுந்தர் இராசிபுரம்</span>, inside a ring that recalls the temple border woven
              into a silk saree. It is the mark that goes on every bag that leaves our counter.
            </p>
          </div>
        </div>
      </section>

      <TempleBorder tone="accent" className="ds-divider" />

      <section className="ds-band">
        <div className="ds-wrap">
          <SectionTitle ta="மதிப்புகள்" kicker="What we stand for" title="Four words we" script="live by" center />
          <div className="ds-promise" style={{ marginTop: 10 }}>
            {VALUES.map(([ta, t, d]) => (
              <div key={t} className="ds-promise__item ds-reveal">
                <span className="ds-promise__icon ds-ta" style={{ fontSize: 15, width: 'auto', padding: '0 14px', borderRadius: 999 }}>{ta}</span>
                <b>{t}</b>
                <span>{d}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ds-band ds-heritage" style={{ paddingBlock: 0 }}>
        <TempleBorder className="ds-heritage__edge" />
        <div className="ds-wrap" style={{ paddingBlock: 'clamp(50px, 7vw, 100px)' }}>
          <p className="ds-eyebrow" style={{ color: 'var(--ds-gold)' }}>
            <KolamMark size={26} className="is-in" />
            <span className="ds-ta">{TA.weave}</span>
            <i aria-hidden="true">·</i>
            <span>Loom to doorstep</span>
          </p>
          <h2 className="ds-h2">
            How a saree reaches <span className="ds-script">your home</span>
          </h2>
          <ol className="ds-journey">
            {JOURNEY.map(([t, d], i) => (
              <li key={t} className="ds-reveal" style={{ transitionDelay: `${i * 0.08}s` }}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <b>{t}</b>
                <small>{d}</small>
              </li>
            ))}
          </ol>
          <div className="ds-about-weaves">
            {WEAVES.map((w) => (
              <button type="button" key={w.id} onClick={() => navigate('product', w.product)}>
                <img src={w.img} alt="" loading="lazy" />
                <span>
                  <b>{w.name}</b>
                  <small className="ds-ta">{w.ta}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
        <TempleBorder flip className="ds-heritage__edge" />
      </section>

      <section className="ds-band">
        <div className="ds-wrap">
          <SectionTitle ta={TA.family} kicker="Three departments" title="One store for" script="every generation" />
          <div className="ds-occ" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))' }}>
            {DEPARTMENTS.map((d) => (
              <button type="button" key={d.id} className="ds-reveal" style={{ '--c': deptColor(d.id) }} onClick={() => navigate('department', d.id)}>
                <span className="ds-occ__ta ds-ta">{DEPT_TA[d.id]}</span>
                <b>{d.name} →</b>
                <span>{d.blurb}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
