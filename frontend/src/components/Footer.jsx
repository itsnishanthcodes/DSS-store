import React from 'react';
import { useShop } from '../context/ShopContext';
import { DEPARTMENTS, categoriesForDepartment } from '../lib/departments';
import { TempleBorder, KolamMark } from './Heritage';
import { TA, DEPT_TA } from '../lib/heritage';

export default function Footer() {
  const { navigate, collections } = useShop();
  const year = new Date().getFullYear();

  return (
    <footer className="ds-footer ds-footer--heritage">
      <TempleBorder className="ds-footer__edge" />
      <div className="ds-wrap">
        <div className="ds-footer__thanks">
          <KolamMark size={40} className="is-in" />
          <p className="ds-ta">{TA.thanks}</p>
          <span>Thank you, please come again</span>
        </div>
        <div className="ds-footer__big" aria-hidden="true">Dubai Sundar</div>
        <div className="ds-footer__cols">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <img src="/dss-logo-192.png" alt="DSS Dubai Sundar" width="64" height="64" style={{ borderRadius: '50%', background: '#fff' }} />
              <div>
                <b style={{ fontFamily: 'var(--ds-font-display)', fontSize: 26, fontWeight: 'var(--ds-display-weight)' }}>DSS</b>
                <div style={{ fontSize: 13, opacity: 0.7 }}>Dubai Sundar, Rasipuram</div>
              </div>
            </div>
            <p style={{ marginTop: 16, opacity: 0.72, fontSize: 14.5, lineHeight: 1.6, maxWidth: 320 }}>
              Sarees, kurtis, shirts, veshtis and kidswear for the whole family, from daily cotton to wedding silk.
            </p>
          </div>
          {DEPARTMENTS.map((d) => (
            <div key={d.id}>
              <h4>
                {d.name} <span className="ds-ta">{DEPT_TA[d.id]}</span>
              </h4>
              {categoriesForDepartment(collections, d.id)
                .slice(0, 5)
                .map((c) => (
                  <button type="button" key={c.slug} onClick={() => navigate('collection', c.slug)}>
                    {c.name}
                  </button>
                ))}
              <button type="button" onClick={() => navigate('department', d.id)}>
                All {d.name.toLowerCase()}
              </button>
            </div>
          ))}
          <div>
            <h4>Help</h4>
            <button type="button" onClick={() => navigate('track-order')}>Track order</button>
            <button type="button" onClick={() => navigate('contact-us')}>Contact us</button>
            <button type="button" onClick={() => navigate('about-us')}>About DSS</button>
            <button type="button" onClick={() => navigate('wishlist')}>Wishlist</button>
          </div>
        </div>
        <div className="ds-footer__base">
          <span>© {year} DSS Dubai Sundar, Rasipuram</span>
          <span>Cash on delivery · 7-day doorstep exchange · Secure payments by Razorpay</span>
        </div>
      </div>
    </footer>
  );
}
