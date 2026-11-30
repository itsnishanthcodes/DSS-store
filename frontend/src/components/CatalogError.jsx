import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useShop } from '../context/ShopContext';

/**
 * Shown where products would appear when the catalogue could not be loaded and
 * nothing is cached. Renders nothing otherwise, so it can be dropped in anywhere.
 */
export default function CatalogError({ className = '' }) {
  const { catalogError, products, retryCatalog } = useShop();
  const [busy, setBusy] = useState(false);
  if (!catalogError || products.length > 0) return null;

  const retry = async () => {
    setBusy(true);
    try {
      await retryCatalog();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`ds-catalog-error ${className}`} role="alert">
      <p className="ds-kicker">We couldn't load the collection</p>
      <p className="ds-catalog-error__title">Our shelves are taking a moment to open.</p>
      <p className="ds-mute ds-catalog-error__text">Please check your connection and try again. If it keeps happening, call or WhatsApp the store.</p>
      <button type="button" className="ds-btn ds-btn--accent" onClick={retry} disabled={busy}>
        <RefreshCw className={busy ? 'animate-spin' : ''} />
        {busy ? 'Trying again…' : 'Try again'}
      </button>
    </div>
  );
}

/** True when product sections should show the error panel instead of their (empty) content. */
export function useCatalogFailed() {
  const { catalogError, products } = useShop();
  return Boolean(catalogError) && products.length === 0;
}
