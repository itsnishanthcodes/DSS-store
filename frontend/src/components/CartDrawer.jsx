import React, { useState } from 'react';
import { TempleBorder } from './Heritage';
import { TA } from '../lib/heritage';
import { 
  X, 
  ShoppingBag, 
  Plus, 
  Minus, 
  Trash2, 
  ArrowRight, 
  Tag, 
  Sparkles, 
  ShieldCheck, 
  Truck,
  CheckCircle2
} from 'lucide-react';
import { useShop } from '../context/ShopContext';

export default function CartDrawer() {
  const { 
    cart, 
    isCartOpen, 
    setIsCartOpen, 
    updateQuantity, 
    removeFromCart, 
    navigate,
    activeCoupon,
    applyCoupon,
    removeCoupon,
    couponError,
    discountAmount: shopDiscountAmount,
    shippingFee: shopShippingFee
  } = useShop();

  const [inputCoupon, setInputCoupon] = useState('');
  const [couponAppliedNotice, setCouponAppliedNotice] = useState(false);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  if (!isCartOpen) return null;

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);

  // Free shipping threshold at ₹499
  const FREE_SHIPPING_THRESHOLD = 499;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const freeShippingProgress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  // Discount calculation synchronized with shop context
  const discountAmount = typeof shopDiscountAmount === 'number'
    ? shopDiscountAmount
    : activeCoupon
      ? (activeCoupon.discountAmount ?? (activeCoupon.type === 'percent' ? Math.round((subtotal * activeCoupon.value) / 100) : Math.min(subtotal, activeCoupon.value || 0)))
      : 0;

  const shippingCost = typeof shopShippingFee === 'number'
    ? shopShippingFee
    : (subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : 49);
  const estimatedTotal = Math.max(0, subtotal - discountAmount + shippingCost);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!inputCoupon.trim() || isApplyingCoupon) return;
    setIsApplyingCoupon(true);
    try {
      const ok = await applyCoupon(inputCoupon);
      if (ok) {
        setInputCoupon('');
        setCouponAppliedNotice(true);
        setTimeout(() => setCouponAppliedNotice(false), 2500);
      }
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    navigate('checkout');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop with Soft Blur */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between animate-drawer-in">
          {/* Drawer Header */}
          <TempleBorder className="ds-temple--sm" />
          <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-neutral-900" />
              <h2 className="ds-cart-title">
                <span className="ds-ta">{TA.bag}</span>
                <b>Your bag</b>
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-neutral-900 text-white font-mono">
                {totalItems}
              </span>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-full text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors"
              aria-label="Close bag"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Indicator */}
          <div className="px-6 py-3.5 bg-neutral-950 text-white text-xs">
            <div className="flex items-center justify-between mb-1.5 font-bold">
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px]">
                  {amountToFreeShipping === 0
                    ? '🎉 You unlocked FREE Express Delivery!'
                    : `Add ₹${amountToFreeShipping} more for FREE Express Delivery`}
                </span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                {Math.round(freeShippingProgress)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div 
                className="h-full progress-shipping-bar rounded-full"
                style={{ width: `${freeShippingProgress}%` }}
              />
            </div>
          </div>

          {/* Cart Items Area */}
          <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-neutral-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
                <div className="w-16 h-16 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-neutral-900 font-display">
                    Your bag is empty
                  </h3>
                  <p className="text-xs text-neutral-500 max-w-xs leading-relaxed">
                    Explore sarees, kurtis, shirts and kidswear for the whole family.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate('collection', 'all');
                  }}
                  className="mt-2 px-6 py-3 bg-neutral-950 hover:bg-black text-white text-xs font-black uppercase tracking-wider rounded-full shadow-md hover:scale-105 active:scale-95 transition-all"
                >
                  Explore Collection
                </button>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                {cart.map((item) => (
                  <div key={item.cartItemId} className="flex gap-4 pt-4 first:pt-0 group">
                    {/* Thumbnail Image */}
                    <div 
                      onClick={() => {
                        setIsCartOpen(false);
                        navigate('product', item.handle || item.productId);
                      }}
                      className="w-20 h-24 rounded-2xl overflow-hidden bg-neutral-100 flex-shrink-0 cursor-pointer border border-neutral-200/80 shadow-2xs group-hover:scale-102 transition-transform"
                    >
                      <img 
                        src={item.image || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800'} 
                        alt={item.title} 
                        className="w-full h-full object-cover object-top"
                      />
                    </div>

                    {/* Meta & Price */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 
                            onClick={() => {
                              setIsCartOpen(false);
                              navigate('product', item.handle || item.productId);
                            }}
                            className="text-xs font-bold text-neutral-900 line-clamp-2 leading-snug cursor-pointer hover:text-red-600 transition-colors"
                          >
                            {item.title}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.cartItemId)}
                            className="text-neutral-400 hover:text-red-600 p-1 transition-colors"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Size & Color Pills */}
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {item.size && (
                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-bold text-neutral-700">
                              Size: {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-bold text-neutral-700">
                              {item.color}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quantity Modifier & Item Total */}
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2 border border-neutral-200 rounded-full px-2 py-0.5 bg-neutral-50 shadow-2xs">
                          <button
                            onClick={() => updateQuantity(item.cartItemId, -1)}
                            className="w-5 h-5 rounded-full flex items-center justify-center text-neutral-600 hover:text-black hover:bg-neutral-200 transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-black text-neutral-900 min-w-4 text-center font-mono">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.cartItemId, 1)}
                            className="w-5 h-5 rounded-full flex items-center justify-center text-neutral-600 hover:text-black hover:bg-neutral-200 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="text-sm font-black text-neutral-900 tracking-tight">
                            ₹{Number(item.price || 0) * item.quantity}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drawer Footer (Active Cart) */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-neutral-100 bg-neutral-50/70 space-y-4">
              {/* Coupon Applicator */}
              <div>
                {activeCoupon ? (
                  <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                    <div className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Code <strong>{activeCoupon.code}</strong> applied ({activeCoupon.label})</span>
                    </div>
                    <button
                      onClick={removeCoupon}
                      className="text-xs text-red-600 hover:underline font-black"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={inputCoupon}
                      onChange={(e) => setInputCoupon(e.target.value.toUpperCase())}
                      placeholder="Coupon Code (e.g. DB10)"
                      className="flex-1 px-3.5 py-2 bg-white border border-neutral-200 rounded-xl text-xs font-bold uppercase tracking-wider focus:outline-hidden focus:border-black placeholder:normal-case placeholder:tracking-normal placeholder:font-normal"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-neutral-900 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-black transition-colors"
                    >
                      Apply
                    </button>
                  </form>
                )}
                {couponError && (
                  <p className="text-[11px] text-red-600 font-bold mt-1 pl-1">
                    {couponError}
                  </p>
                )}
                {couponAppliedNotice && (
                  <p className="text-[11px] text-emerald-700 font-bold mt-1 pl-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Coupon successfully applied!</span>
                  </p>
                )}
              </div>

              {/* Order Breakdown */}
              <div className="space-y-1.5 text-xs text-neutral-600 pt-1 border-t border-neutral-200/60">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-bold text-neutral-900">₹{subtotal}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Promotional Discount</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Estimated Delivery</span>
                  <span className="font-bold text-neutral-900">
                    {shippingCost === 0 ? (
                      <span className="text-emerald-700 uppercase font-black">FREE</span>
                    ) : (
                      `₹${shippingCost}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black text-neutral-900 pt-2 border-t border-neutral-200">
                  <span className="font-display">Total Amount</span>
                  <span className="text-base tracking-tight">₹{estimatedTotal}</span>
                </div>
              </div>

              {/* Proceed to Checkout CTA Button */}
              <button
                onClick={handleProceedToCheckout}
                className="w-full py-4 px-6 bg-neutral-950 hover:bg-black text-white font-black text-xs uppercase tracking-wider rounded-full shadow-xl hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Secure Checkout</span>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span>₹{estimatedTotal}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>

              {/* Trust Badges */}
              <div className="flex items-center justify-center gap-4 text-[10px] text-neutral-400 font-bold">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Razorpay & COD
                </span>
                <span>•</span>
                <span>7-Day Easy Doorstep Exchange</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

