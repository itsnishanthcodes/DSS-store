import React from 'react';
import { Home, Grid, Truck, Heart, ShoppingBag } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useShownCartCount } from '../lib/genie';

export default function MobileNav() {
  const { navigate, currentView, totalCartCount, wishlist, setIsCartOpen, isCartOpen } = useShop();
  const shownCartCount = useShownCartCount(totalCartCount);

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-neutral-200/80 lg:hidden px-3 py-2 shadow-[0_-10px_30px_rgba(0,0,0,0.07)] rounded-t-[1.75rem]">
      <div className="flex items-center justify-around max-w-md mx-auto">
        <button
          onClick={() => navigate('home')}
          className={`flex flex-col items-center py-1 px-3 text-[11px] font-bold rounded-2xl transition-all duration-300 active:scale-90 ${
            currentView.page === 'home' ? 'text-red-600' : 'text-neutral-500 hover:text-black'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => navigate('collection', 'all')}
          className={`flex flex-col items-center py-1 px-3 text-[11px] font-bold rounded-2xl transition-all duration-300 active:scale-90 ${
            currentView.page === 'collection' ? 'text-red-600' : 'text-neutral-500 hover:text-black'
          }`}
        >
          <Grid className="w-5 h-5 mb-0.5" />
          <span>Shop</span>
        </button>

        <button
          onClick={() => navigate('track-order')}
          className={`flex flex-col items-center py-1 px-3 text-[11px] font-bold rounded-2xl transition-all duration-300 active:scale-90 ${
            currentView.page === 'track-order' ? 'text-red-600' : 'text-neutral-500 hover:text-black'
          }`}
        >
          <Truck className="w-5 h-5 mb-0.5" />
          <span>Track</span>
        </button>

        <button
          onClick={() => navigate('wishlist')}
          className={`flex flex-col items-center py-1 px-3 text-[11px] font-bold rounded-2xl transition-all duration-300 relative active:scale-90 ${
            currentView.page === 'wishlist' ? 'text-red-600' : 'text-neutral-500 hover:text-black'
          }`}
        >
          <div className="relative">
            <Heart className="w-5 h-5 mb-0.5" />
            {wishlist.length > 0 && (
              <span className="absolute -top-1 -right-2.5 w-4 h-4 text-[9px] font-black text-white bg-red-600 rounded-full flex items-center justify-center animate-pulse">
                {wishlist.length}
              </span>
            )}
          </div>
          <span>Wishlist</span>
        </button>

        <button
          data-cart-target="dock"
          onClick={() => setIsCartOpen(true)}
          className={`flex flex-col items-center py-1 px-3 text-[11px] font-bold rounded-2xl transition-all duration-300 relative active:scale-90 ${
            isCartOpen ? 'text-red-600' : 'text-neutral-900'
          }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 mb-0.5" />
            {shownCartCount > 0 && (
              <span key={shownCartCount} className="absolute -top-1.5 -right-3 min-w-4 h-4 px-1 text-[9px] font-black text-white bg-red-600 rounded-full flex items-center justify-center shadow-xs animate-cart-pop">
                {shownCartCount}
              </span>
            )}
          </div>
          <span>Bag</span>
        </button>
      </div>
    </div>
  );
}
