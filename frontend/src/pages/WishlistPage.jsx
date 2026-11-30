import React from 'react';
import { PageHeader } from '../components/Heritage';
import { Heart, ShoppingBag, ArrowRight } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useSeo } from '../lib/seo';
import ProductCard from '../components/ProductCard';

export default function WishlistPage() {
  const { wishlist, products, navigate } = useShop();
  useSeo({ title: 'Your wishlist', path: '/wishlist', noindex: true });

  const wishlistedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <>
    <PageHeader kicker="Your wishlist" title="Saved for" script="the family" sub="Pieces you kept aside for yourself and the people you love." crumbs={<><button type="button" onClick={() => navigate('home')}>Home</button><span>/</span><b>Wishlist</b></>}><span className="ds-pill">{wishlistedProducts.length} saved</span></PageHeader>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">

      {wishlistedProducts.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200 max-w-lg mx-auto">
          <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-400 mb-4">
            <Heart className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-neutral-900">Your wishlist is empty</h3>
          <p className="text-xs text-neutral-500 mt-1">
            Tap the heart icon on any product to save it here for later.
          </p>
          <button
            onClick={() => navigate('collection', 'all')}
            className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 bg-black hover:bg-neutral-800 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all"
          >
            <span>Explore Collection</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
          {wishlistedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
    </>
  );
}
