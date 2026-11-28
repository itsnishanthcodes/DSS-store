import React from 'react';

/**
 * DSS (Dubai Sundar, Rasipuram) round emblem.
 * The logo is a circle on white, so it is shown cropped to a circle with a
 * white disc behind it. That keeps it readable on dark and light surfaces.
 * `variant` is kept for compatibility with existing callers.
 */
// eslint-disable-next-line no-unused-vars
export default function BrandLogo({ variant = 'dark', className = 'h-10 w-auto', alt = 'DSS Dubai Sundar' }) {
  return (
    <img
      src="/dss-logo-192.png"
      alt={alt}
      className={`aspect-square rounded-full bg-white object-cover flex-shrink-0 select-none ${className}`}
      loading="eager"
    />
  );
}
