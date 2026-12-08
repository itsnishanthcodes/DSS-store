import React, { useEffect, useRef, useState } from 'react';
import { startSilkPeel } from '../lib/silkPeel';

export const INTRO_SESSION_KEY = 'dss_intro_seen';

/** True while the opening is on screen, so the hero can wait for it. */
export const introPlaying = () => typeof window !== 'undefined' && window.__dsIntro === 'pending';

const ENTER = 900; // the silk glides in from the right over the page (CSS, see .ds-saree)
const REST = 250; // settles for a beat
const PEEL = 2100; // then rolls away from the bottom-right corner

/** Draw the silk SVG onto a canvas for the WebGL peel, pixel for pixel as shown. */
function rasterise(svg) {
  return new Promise((resolve, reject) => {
    // the overlay's own size (excludes any scrollbar), so nothing stretches
    const W = svg.clientWidth || document.documentElement.clientWidth;
    const H = svg.clientHeight || document.documentElement.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', W);
    clone.setAttribute('height', H);
    clone.removeAttribute('class');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * scale);
      c.height = Math.round(H * scale);
      const g = c.getContext('2d');
      g.scale(scale, scale);
      g.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

/**
 * Opening reveal: a full-screen sheet of red-and-gold paisley silk shimmers
 * for a moment, then rolls up from the bottom-right corner like a saree being
 * drawn off, showing its duller reverse on the fold and casting a soft shadow
 * on the store behind it. WebGL when available, a CSS reveal otherwise.
 */
export default function SareeIntro({ onComplete }) {
  const svgRef = useRef(null);
  const canvasRef = useRef(null);
  const [mode, setMode] = useState('wait'); // wait -> gl | css

  useEffect(() => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.__dsIntro = 'done';
      document.documentElement.classList.remove('ds-pre-intro');
      window.dispatchEvent(new Event('ds-intro-done'));
      onComplete?.();
    };
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      finish();
      return undefined;
    }

    const born = performance.now();
    let stop = null;
    let timer = 0;
    const fallback = () => {
      setMode('css');
      timer = setTimeout(finish, ENTER + REST + PEEL + 100);
    };
    rasterise(svgRef.current)
      .then((silk) => {
        if (finished) return;
        // peel as soon as the glide has settled (or at once, if preparing the silk took longer)
        const hold = Math.max(0, born + ENTER + REST - performance.now());
        stop = startSilkPeel(canvasRef.current, silk, { hold, duration: PEEL, onDone: finish });
        if (stop) requestAnimationFrame(() => requestAnimationFrame(() => setMode('gl')));
        else fallback();
      })
      .catch(fallback);
    // never leave the shop covered
    const safety = setTimeout(finish, ENTER + REST + PEEL + 2500);
    return () => {
      stop?.();
      clearTimeout(timer);
      clearTimeout(safety);
    };
  }, [onComplete]);

  return (
    <div className={`ds-saree ds-saree--${mode}`} aria-hidden="true">
      <canvas ref={canvasRef} className="ds-saree__gl" />
      <div className="ds-saree__silk">
        <svg ref={svgRef} className="ds-saree__weave" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="ds-silk-base" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f0360f" />
              <stop offset="0.5" stopColor="#e3240b" />
              <stop offset="1" stopColor="#c8170a" />
            </linearGradient>
            <linearGradient id="ds-zari" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffd56a" />
              <stop offset="0.5" stopColor="#f0ae2c" />
              <stop offset="1" stopColor="#c98512" />
            </linearGradient>
            {/* big Kanchipuram-style paisley, filled with small florets */}
            <path id="ds-boteh" d="M-38,62 C-84,44 -88,-22 -46,-54 C-16,-76 26,-78 46,-112 C58,-100 56,-82 42,-70 C76,-40 76,28 34,60 C12,78 -16,78 -38,62 Z" />
            <g id="ds-paisley">
              <use href="#ds-boteh" fill="url(#ds-zari)" />
              <use href="#ds-boteh" fill="none" stroke="#e3240b" strokeWidth="5" strokeDasharray="2 7" strokeLinecap="round" transform="translate(1 3) scale(0.9)" />
              <use href="#ds-boteh" fill="#e3240b" transform="translate(2 8) scale(0.76)" />
              <use href="#ds-boteh" fill="url(#ds-zari)" transform="translate(3 12) scale(0.64)" />
              <use href="#ds-boteh" fill="#e3240b" transform="translate(4 18) scale(0.4)" />
              <use href="#ds-bloom" transform="translate(4 22) scale(0.9)" />
              {[[-34, 26], [36, 22], [-38, -16], [30, -26], [4, -44], [6, 58], [-20, 50]].map(([x, y], i) => (
                <use key={i} href="#ds-floret" transform={`translate(${x} ${y}) scale(0.8)`} />
              ))}
            </g>
            <g id="ds-floret">
              {Array.from({ length: 6 }, (_, i) => (
                <ellipse key={i} cx="0" cy="-6" rx="3.4" ry="6" fill="#e3240b" transform={`rotate(${i * 60})`} />
              ))}
              <circle r="2.6" fill="#e3240b" />
            </g>
            <g id="ds-bloom">
              {Array.from({ length: 10 }, (_, i) => (
                <ellipse key={i} cx="0" cy="-15" rx="6.5" ry="13" fill="url(#ds-zari)" transform={`rotate(${i * 36})`} />
              ))}
              <circle r="9" fill="#e3240b" />
              <circle r="6" fill="url(#ds-zari)" />
              {Array.from({ length: 10 }, (_, i) => (
                <circle key={i} cx={Math.cos((i / 10) * Math.PI * 2) * 6} cy={Math.sin((i / 10) * Math.PI * 2) * 6} r="1.2" fill="#e3240b" />
              ))}
            </g>
            <g id="ds-leaf">
              <path d="M0,0 C8,-10 22,-12 30,-4 C22,4 8,6 0,0 Z" fill="url(#ds-zari)" />
            </g>
            <g id="ds-sprig">
              <path d="M-30,10 C-10,-6 10,6 30,-10" fill="none" stroke="url(#ds-zari)" strokeWidth="2.4" />
              <use href="#ds-leaf" transform="translate(-14 2) rotate(-40) scale(0.6)" />
              <use href="#ds-leaf" transform="translate(4 0) rotate(150) scale(0.6)" />
              <use href="#ds-leaf" transform="translate(16 -4) rotate(-30) scale(0.55)" />
              <use href="#ds-bloom" transform="translate(30 -10) scale(0.38)" />
              <use href="#ds-bloom" transform="translate(-30 10) scale(0.3)" />
            </g>
            <pattern id="ds-silk-motif" width="440" height="400" patternUnits="userSpaceOnUse">
              <use href="#ds-paisley" transform="translate(110 115) rotate(-28)" />
              <use href="#ds-paisley" transform="translate(330 300) rotate(-28)" />
              <use href="#ds-bloom" transform="translate(320 90) scale(1.5)" />
              <use href="#ds-bloom" transform="translate(110 300) scale(1.5)" />
              <use href="#ds-bloom" transform="translate(215 200) scale(0.9)" />
              <use href="#ds-bloom" transform="translate(0 200) scale(0.9)" />
              <use href="#ds-bloom" transform="translate(440 200) scale(0.9)" />
              <use href="#ds-bloom" transform="translate(220 0) scale(1.1)" />
              <use href="#ds-bloom" transform="translate(220 400) scale(1.1)" />
              <use href="#ds-sprig" transform="translate(250 120) rotate(30)" />
              <use href="#ds-sprig" transform="translate(395 160) rotate(-60)" />
              <use href="#ds-sprig" transform="translate(40 30) rotate(10)" />
              <use href="#ds-sprig" transform="translate(185 300) rotate(-20)" />
              <use href="#ds-sprig" transform="translate(30 380) rotate(60)" />
              <use href="#ds-sprig" transform="translate(410 30) rotate(120)" />
              <use href="#ds-sprig" transform="translate(260 360) rotate(150)" />
              <use href="#ds-bloom" transform="translate(170 40) scale(0.5)" />
              <use href="#ds-bloom" transform="translate(400 250) scale(0.55)" />
              <use href="#ds-bloom" transform="translate(30 120) scale(0.5)" />
              <use href="#ds-bloom" transform="translate(270 250) scale(0.45)" />
              <use href="#ds-bloom" transform="translate(180 370) scale(0.5)" />
              <use href="#ds-bloom" transform="translate(200 120) scale(0.4)" />
              <use href="#ds-bloom" transform="translate(380 330) scale(0.42)" />
              <use href="#ds-bloom" transform="translate(60 230) scale(0.38)" />
              <use href="#ds-bloom" transform="translate(250 60) scale(0.35)" />
              <use href="#ds-bloom" transform="translate(150 220) scale(0.36)" />
              <use href="#ds-bloom" transform="translate(300 180) scale(0.34)" />
              <use href="#ds-bloom" transform="translate(420 90) scale(0.4)" />
              <use href="#ds-bloom" transform="translate(90 370) scale(0.36)" />
              <use href="#ds-bloom" transform="translate(350 30) scale(0.33)" />
              <use href="#ds-bloom" transform="translate(20 320) scale(0.34)" />
              <use href="#ds-sprig" transform="translate(170 170) rotate(80) scale(0.8)" />
              <use href="#ds-sprig" transform="translate(360 220) rotate(-120) scale(0.8)" />
              <use href="#ds-sprig" transform="translate(70 270) rotate(20) scale(0.8)" />
              <use href="#ds-sprig" transform="translate(300 40) rotate(-40) scale(0.8)" />
            </pattern>
            <linearGradient id="ds-fold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#3c0404" stopOpacity="0.30" />
              <stop offset="0.45" stopColor="#fff0dc" stopOpacity="0.06" />
              <stop offset="0.6" stopColor="#fff0dc" stopOpacity="0" />
              <stop offset="1" stopColor="#3c0404" stopOpacity="0.30" />
            </linearGradient>
            <pattern id="ds-folds" width="220" height="10" patternUnits="userSpaceOnUse">
              <rect width="220" height="10" fill="url(#ds-fold)" />
            </pattern>
            <filter id="ds-silk-grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9 0.05" numOctaves="2" seed="4" result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.18 0" />
            </filter>
          </defs>
          <rect width="100%" height="100%" fill="url(#ds-silk-base)" />
          <rect width="100%" height="100%" fill="url(#ds-silk-motif)" />
          <rect width="100%" height="100%" filter="url(#ds-silk-grain)" />
          <rect width="100%" height="100%" fill="url(#ds-folds)" />
        </svg>
      </div>
      <span className="ds-saree__fold" />
    </div>
  );
}
