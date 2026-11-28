import React, { useEffect } from 'react';

export const INTRO_SESSION_KEY = 'dss_intro_seen';

/**
 * Opening reveal: the DSS logo spins in, then three fabric panels
 * (Men, Women, Kids) lift away like a shop shutter. Built in CSS, so it
 * follows the active theme and adds almost nothing to page weight.
 */
export default function CurtainIntro({ onComplete }) {
  useEffect(() => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => onComplete?.(), reduce ? 0 : 2300);
    return () => clearTimeout(t);
  }, [onComplete]);

  return (
    <>
      <div className="ds-curtain" aria-hidden="true">
        <i style={{ '--c': 'var(--ds-men)' }}>Men</i>
        <i style={{ '--c': 'var(--ds-women)' }}>Women</i>
        <i style={{ '--c': 'var(--ds-kids)' }}>Kids</i>
      </div>
      <div className="ds-curtain__logo" aria-hidden="true">
        <img src="/dss-logo-512.jpg" alt="" />
      </div>
    </>
  );
}
