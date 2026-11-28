import React from 'react';

/* Traditional design pieces shared by storefront pages:
   temple border (from the saree border), thoranam (mango-leaf garland),
   kolam ornament and the bilingual section titles. */

export function TempleBorder({ tone = 'gold', flip = false, className = '' }) {
  return <div className={`ds-temple ds-temple--${tone} ${flip ? 'is-flip' : ''} ${className}`} aria-hidden="true" />;
}

export function Toran({ count = 23 }) {
  const items = Array.from({ length: count }, (_, i) => i);
  const W = 1440;
  const step = W / (count - 1);
  // rope hangs in a shallow curve
  const y = (x) => 10 + 16 * Math.sin((x / W) * Math.PI);
  return (
    <svg className="ds-toran" viewBox={`0 0 ${W} 120`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d={`M0 10 Q${W / 2} 42 ${W} 10`} fill="none" stroke="var(--ds-gold)" strokeWidth="2.5" />
      {items.map((i) => {
        const x = i * step;
        const top = y(x);
        if (i % 2 === 0) {
          const len = 58 + (i % 4 === 0 ? 10 : 0);
          return (
            <g key={i} className="ds-toran__leaf" style={{ transformOrigin: `${x}px ${top}px`, animationDelay: `${(i % 7) * 0.35}s` }}>
              <path d={`M${x} ${top} C${x - 13} ${top + len * 0.35} ${x - 9} ${top + len * 0.8} ${x} ${top + len} C${x + 9} ${top + len * 0.8} ${x + 13} ${top + len * 0.35} ${x} ${top}Z`} fill={i % 4 === 0 ? '#2f5d32' : '#3f7a3a'} />
              <path d={`M${x} ${top + 4} L${x} ${top + len - 4}`} stroke="#c9d9a0" strokeOpacity=".55" strokeWidth="1.2" />
            </g>
          );
        }
        return (
          <g key={i} className="ds-toran__flower" style={{ animationDelay: `${(i % 5) * 0.4}s` }}>
            <circle cx={x} cy={top + 9} r="8.5" fill="#e8891c" />
            <circle cx={x} cy={top + 9} r="5" fill="#f4a93a" />
            <circle cx={x} cy={top + 24} r="6.5" fill="#f2c230" />
            <circle cx={x} cy={top + 24} r="3.4" fill="#f7d65c" />
          </g>
        );
      })}
    </svg>
  );
}

export function KolamMark({ size = 46, className = '' }) {
  // A 3 x 3 pulli kolam: dots with one continuous loop around them
  return (
    <svg className={`ds-kolam-mark ${className}`} width={size} height={size} viewBox="0 0 60 60" aria-hidden="true">
      {[15, 30, 45].map((cy) => [15, 30, 45].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.2" fill="currentColor" />))}
      <path
        pathLength="1"
        d="M30 4 C40 4 44 15 37 22 C44 15 56 20 56 30 C56 40 44 45 37 38 C44 45 40 56 30 56 C20 56 16 45 23 38 C16 45 4 40 4 30 C4 20 16 15 23 22 C16 15 20 4 30 4Z M30 20 L40 30 L30 40 L20 30Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SectionTitle({ ta, kicker, title, script, children, center = false }) {
  return (
    <div className={`ds-sechd ${center ? 'ds-sechd--center' : ''}`}>
      <div className="ds-reveal">
        {(ta || kicker) && (
          <p className="ds-eyebrow">
            <KolamMark size={26} />
            {ta && <span className="ds-ta">{ta}</span>}
            {ta && kicker && <i aria-hidden="true">·</i>}
            {kicker && <span>{kicker}</span>}
          </p>
        )}
        <h2 className="ds-h2">
          {title} {script && <span className="ds-script">{script}</span>}
        </h2>
      </div>
      {children}
    </div>
  );
}

export function PageHeader({ ta, kicker, title, script, sub, crumbs, children }) {
  return (
    <header className="ds-phead">
      <div className="ds-wrap ds-phead__in">
        <div className="ds-reveal">
          {crumbs && <nav className="ds-crumbs" aria-label="Breadcrumb">{crumbs}</nav>}
          <p className="ds-eyebrow">
            <KolamMark size={26} />
            {ta && <span className="ds-ta">{ta}</span>}
            {ta && kicker && <i aria-hidden="true">·</i>}
            {kicker && <span>{kicker}</span>}
          </p>
          <h1 className="ds-h1 ds-phead__title">
            {title} {script && <span className="ds-script">{script}</span>}
          </h1>
          {sub && <p className="ds-lead" style={{ marginTop: 14 }}>{sub}</p>}
        </div>
        {children && <div className="ds-phead__side">{children}</div>}
      </div>
      <TempleBorder />
    </header>
  );
}
