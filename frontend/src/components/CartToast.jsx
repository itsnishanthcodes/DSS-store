import React, { useEffect } from 'react';
import { Check } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useCartToast, dismissToast } from '../lib/genie';

/** Brief "added to bag" confirmation shown when the product photo lands. */
export default function CartToast() {
  const { isCartOpen, setIsCartOpen } = useShop();
  const toast = useCartToast();

  useEffect(() => {
    if (isCartOpen) dismissToast();
  }, [isCartOpen]);

  return (
    // The live region stays mounted so screen readers announce each new message.
    <div className="fixed z-[46] right-3 left-3 sm:left-auto sm:right-6 top-[84px] flex justify-end pointer-events-none" role="status" aria-live="polite">
      {toast && !isCartOpen && (
        <div
          key={toast.id}
          className="ds-cart-toast pointer-events-auto flex items-center gap-3 w-full sm:w-auto sm:max-w-sm pl-3 pr-2 py-2 rounded-full bg-neutral-900 text-white shadow-xl"
        >
          <span className="grid place-items-center w-7 h-7 shrink-0 rounded-full bg-emerald-600">
            <Check className="w-4 h-4" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-xs font-bold">Added to bag</span>
            {toast.title && <span className="block text-[11px] text-neutral-300 truncate">{toast.title}</span>}
          </span>
          <button
            type="button"
            onClick={() => {
              dismissToast();
              setIsCartOpen(true);
            }}
            className="shrink-0 px-3 py-1.5 rounded-full bg-white text-neutral-900 text-[11px] font-black cursor-pointer"
          >
            View bag
          </button>
        </div>
      )}
    </div>
  );
}
