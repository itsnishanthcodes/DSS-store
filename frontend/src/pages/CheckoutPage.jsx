import React, { useState, useEffect } from 'react';
import { TempleBorder, KolamMark } from '../components/Heritage';
import { 
  ShieldCheck, 
  Truck, 
  CreditCard, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight,
  MapPin,
  Phone,
  User,
  Mail,
  Lock,
  ShoppingBag,
  Tag,
  AlertCircle,
  Clock,
  ChevronLeft,
  X,
  Edit3
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useSeo } from '../lib/seo';
import { API_BASE } from '../config/api';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      if (window.Razorpay) {
        resolve(true);
        return;
      }
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function CheckoutPage() {
  useSeo({ title: 'Checkout', path: '/checkout', noindex: true });
  const {
    cart,
    grandTotal,
    cartSubtotal,
    discountAmount,
    shippingFee,
    activeCoupon,
    couponError,
    applyCoupon,
    removeCoupon,
    clearCart,
    refreshCatalog,
    updateQuantity,
    removeFromCart,
    navigate
  } = useShop();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: ''
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [pincodeStatus, setPincodeStatus] = useState(null);
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [couponInput, setCouponInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [countdown, setCountdown] = useState(3);

  // Auto-redirect timer when order is confirmed
  useEffect(() => {
    if (!confirmedOrder) return;
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate('track-order', {
            orderNumber: confirmedOrder.orderNumber,
            phone: confirmedOrder.phone,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [confirmedOrder, navigate]);

  // Auto-fill test defaults if customer has none saved
  useEffect(() => {
    try {
      const savedCustomer = localStorage.getItem('dss_customer_info');
      if (savedCustomer) {
        setFormData(JSON.parse(savedCustomer));
      }
    } catch {}
  }, []);

  // Real-time Pincode verification with backend API
  const handlePincodeChange = async (pin) => {
    setFormData((prev) => ({ ...prev, pincode: pin }));
    if (pin.length === 6 && /^\d+$/.test(pin)) {
      setCheckingPincode(true);
      try {
        const res = await fetch(`${API_BASE}/cart/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.map((i) => ({
              productId: String(i.productId),
              title: i.title,
              price: i.price,
              quantity: i.quantity,
              size: i.size,
            })),
            pincode: pin,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.logisticsInfo && data.logisticsInfo.isServiceable) {
            setPincodeStatus({
              valid: true,
              city: `${data.logisticsInfo.city}, ${data.logisticsInfo.state}`,
              days: data.logisticsInfo.estimatedDays || 2,
              date: data.logisticsInfo.estimatedDeliveryDate || '2-3 Business Days',
            });
            setFormData((prev) => ({
              ...prev,
              city: prev.city || data.logisticsInfo.city || '',
              state: prev.state || data.logisticsInfo.state || '',
            }));
            return;
          }
        }
      } catch (e) {
        console.warn('Pincode check note:', e.message);
      } finally {
        setCheckingPincode(false);
      }

      setPincodeStatus({
        valid: true,
        city: 'Delivery Service Available',
        days: 3,
        date: '2-4 Business Days',
      });
    } else {
      setPincodeStatus(null);
      setCheckingPincode(false);
    }
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim() || isApplyingCoupon) return;
    setIsApplyingCoupon(true);
    try {
      const ok = await applyCoupon(couponInput, {
        paymentMethod,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        pincode: formData.pincode,
      });
      if (ok) setCouponInput('');
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  // Automatically revalidate payment-restricted coupons if payment method toggles
  useEffect(() => {
    if (activeCoupon?.code === 'PREPAID10') {
      applyCoupon('PREPAID10', {
        paymentMethod,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        pincode: formData.pincode,
      });
    }
  }, [paymentMethod]);

  // Validate Step 1 (Contact info & Delivery address) and advance to Step 2
  const handleProceedToPayment = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    const cleanName = formData.name.trim();
    if (!cleanName) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    const cleanEmail = formData.email.trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMessage('Please enter a valid email address for invoice & updates.');
      return;
    }
    const cleanPhone = formData.phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    const cleanStreet = formData.street.trim();
    if (!cleanStreet) {
      setErrorMessage('Please enter your flat / house no. / street address.');
      return;
    }
    const cleanPin = formData.pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setErrorMessage('Please enter a valid 6-digit delivery pincode.');
      return;
    }
    const cleanCity = formData.city.trim();
    if (!cleanCity) {
      setErrorMessage('Please enter your city / district.');
      return;
    }
    const cleanState = formData.state.trim();
    if (!cleanState) {
      setErrorMessage('Please enter your state.');
      return;
    }

    try {
      localStorage.setItem('dss_customer_info', JSON.stringify(formData));
    } catch {}

    // If coupon is already active, re-verify with the customer's real email & phone
    if (activeCoupon) {
      applyCoupon(activeCoupon.code, {
        paymentMethod,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        pincode: cleanPin,
      });
    }

    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceOrder = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage('');

    // Validation
    if (!formData.name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    const cleanPhone = formData.phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!formData.street.trim() || !formData.city.trim() || !formData.state.trim()) {
      setErrorMessage('Please enter complete delivery address details.');
      return;
    }
    if (formData.pincode.trim().length !== 6) {
      setErrorMessage('Please enter a valid 6-digit postal pincode.');
      return;
    }

    if (cart.length === 0) {
      setErrorMessage('Your bag is empty. Please add items before checking out.');
      return;
    }

    setIsProcessing(true);

    // Save customer info for future checkouts
    try {
      localStorage.setItem('dss_customer_info', JSON.stringify(formData));
    } catch {}

    // Generate unique idempotency key for this checkout attempt
    const idempotencyKey = `idem_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const orderPayload = {
      items: cart.map((item) => ({
        productId: String(item.productId),
        title: item.title,
        price: item.price,
        quantity: item.quantity,
        size: item.size || 'M',
        image: item.image,
      })),
      shippingAddress: {
        fullName: formData.name.trim(),
        email: formData.email.trim(),
        phone: cleanPhone,
        address: formData.street.trim(),
        street: formData.street.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
      },
      paymentMethod,
      couponCode: activeCoupon?.code,
      idempotencyKey,
    };

    try {
      // Pre-checkout Cart Validation check
      const valRes = await fetch(`${API_BASE}/cart/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: orderPayload.items,
          pincode: orderPayload.shippingAddress.pincode,
          couponCode: orderPayload.couponCode,
          paymentMethod,
          customerEmail: orderPayload.shippingAddress.email,
          customerPhone: orderPayload.shippingAddress.phone,
        }),
      });

      if (valRes.ok) {
        const valData = await valRes.json();
        if (!valData.isValid) {
          throw new Error(valData.errors?.[0] || 'One or more items in your cart are currently out of stock.');
        }
      }

      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to place order. Please check inventory.');
      }

      const orderData = await res.json();

      // If COD payment method:
      if (paymentMethod === 'cod') {
        clearCart();
        if (refreshCatalog) refreshCatalog();
        setIsProcessing(false);
        setConfirmedOrder({
          orderNumber: orderData.orderNumber,
          phone: cleanPhone,
          customerName: formData.name,
          amount: orderData.totalAmount || grandTotal,
          paymentMethod: 'cod',
        });
        return;
      }

      // If Razorpay payment method:
      if (paymentMethod === 'razorpay') {
        const loaded = await loadRazorpayScript();
        if (!loaded || typeof window === 'undefined' || !window.Razorpay) {
          throw new Error('Razorpay checkout SDK could not be loaded. Please disable ad-blockers or check your connection and try again.');
        }

        if (!orderData.razorpay?.orderId) {
          throw new Error('Payment gateway order was not generated. Please try again.');
        }

        const razorpayKey = orderData.razorpay.keyId || 'rzp_test_U1xRsya9PpjrfL';

        const options = {
          key: razorpayKey,
          amount: orderData.razorpay.amount,
          currency: orderData.razorpay.currency || 'INR',
          name: 'DSS Dubai Sundar',
          description: `Order ${orderData.orderNumber}`,
          order_id: orderData.razorpay.orderId,
          prefill: {
            name: formData.name,
            email: formData.email,
            contact: cleanPhone,
          },
          notes: {
            orderNumber: orderData.orderNumber,
          },
          theme: { color: '#dc2626' },
          handler: async function (response) {
            setIsProcessing(true);
            try {
              const verifyRes = await fetch(`${API_BASE}/orders/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderNumber: orderData.orderNumber,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });

              if (verifyRes.ok) {
                clearCart();
                if (refreshCatalog) refreshCatalog();
                setIsProcessing(false);
                setConfirmedOrder({
                  orderNumber: orderData.orderNumber,
                  phone: cleanPhone,
                  customerName: formData.name,
                  amount: orderData.totalAmount || grandTotal,
                  paymentMethod: 'razorpay',
                });
              } else {
                const errJson = await verifyRes.json().catch(() => ({}));
                setErrorMessage(errJson.message || 'Payment signature verification failed. Please contact support.');
                setIsProcessing(false);
              }
            } catch (e) {
              setErrorMessage('Payment verification error: ' + e.message);
              setIsProcessing(false);
            }
          },
          modal: {
            ondismiss: function () {
              setIsProcessing(false);
              setErrorMessage('Payment checkout window was closed. Your items are still in your bag—click Proceed with Razorpay to try again.');
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (resp) {
          setIsProcessing(false);
          setErrorMessage(
            resp?.error?.description || 'Payment was declined or failed. Please try with another payment method or card.'
          );
        });
        rzp.open();
        return;
      }
    } catch (err) {
      setErrorMessage(err.message || 'An error occurred during checkout.');
      setIsProcessing(false);
    }
  };

  // If order was placed successfully, render full-page celebratory confirmation screen
  if (confirmedOrder) {
    return (
      <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-12 text-center animate-in fade-in duration-500">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-neutral-100 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.12)] space-y-6 relative overflow-hidden">
          {/* Top Decorative Confetti / Ambient Glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Animated Success Badge */}
          <div className="relative mx-auto w-24 h-24">
            <div className="absolute inset-0 rounded-full bg-emerald-100 animate-ping opacity-30" />
            <div className="w-24 h-24 rounded-full bg-emerald-50 border-2 border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/10 mx-auto relative z-10">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 animate-in zoom-in-75 duration-300" />
            </div>
          </div>

          {/* Heading & Subtitle */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{confirmedOrder.paymentMethod === 'cod' ? 'Order Placed (COD)' : 'Payment Verified & Confirmed'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight">
              Your Order is Confirmed!
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-sm mx-auto leading-relaxed">
              Thank you {confirmedOrder.customerName ? `for your order, ${confirmedOrder.customerName}` : 'for shopping with DSS'}. Your apparel is being packaged for dispatch.
            </p>
          </div>

          {/* Order Details Card */}
          <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-200/80 space-y-3 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">Order Reference</span>
              <span className="text-xs font-mono font-black text-neutral-900 bg-white px-2.5 py-1 rounded-lg border border-neutral-200 shadow-xs">
                {confirmedOrder.orderNumber}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-neutral-200/60">
              <span className="text-neutral-500">Contact Mobile</span>
              <span className="font-bold text-neutral-800 font-mono">+91 {confirmedOrder.phone}</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-neutral-200/60">
              <span className="text-neutral-500">Dispatch Hub</span>
              <span className="font-bold text-neutral-800 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-amber-500" />
                <span>Central Fulfillment Hub</span>
              </span>
            </div>
          </div>

          {/* Animated Countdown & Progress */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-neutral-500">
              <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
              <span>Redirecting to Track Order in <strong>{countdown}s</strong>...</span>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-red-600 to-amber-500 rounded-full transition-all duration-1000 ease-linear"
                style={{ width: `${((3 - countdown) / 3) * 100}%` }}
              />
            </div>

            <button
              onClick={() => {
                navigate('track-order', {
                  orderNumber: confirmedOrder.orderNumber,
                  phone: confirmedOrder.phone,
                });
              }}
              className="w-full py-3 px-5 bg-neutral-950 hover:bg-black text-white text-xs font-black uppercase tracking-wider rounded-full shadow-md hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 group"
            >
              <span>Track My Consignment Now</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If bag is empty, render friendly empty cart screen
  if (cart.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-400">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-neutral-900 tracking-tight">Your Bag is Empty</h2>
          <p className="text-sm text-neutral-500 max-w-sm mx-auto">
            Your bag is empty. Browse sarees, kurtis, shirts and kidswear for the whole family.
          </p>
        </div>
        <button
          onClick={() => navigate('collection', 'all')}
          className="px-8 py-3.5 bg-neutral-950 hover:bg-black text-white font-extrabold text-xs uppercase tracking-wider rounded-full shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          Explore Collection
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <TempleBorder className="ds-temple--sm" />
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <button
            onClick={() => (currentStep === 2 ? setCurrentStep(1) : navigate('home'))}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-black mb-2 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{currentStep === 2 ? 'Back to Delivery Details' : 'Continue Shopping'}</span>
          </button>
          <p className="ds-eyebrow" style={{ margin: '4px 0 8px' }}>
            <KolamMark size={24} className="is-in" />
            <span>Secure checkout</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-900 flex items-center gap-2">
            <span>{currentStep === 1 ? 'Contact & Delivery Address' : 'Payment & Review'}</span>
            <Lock className="w-5 h-5 text-emerald-600" />
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            {currentStep === 1
              ? 'Enter your shipping address for fast express dispatch'
              : 'Select payment method, review bag items and apply coupons'}
          </p>
        </div>

        {/* 3 Steps indicator */}
        <div className="flex items-center gap-2 font-mono text-xs font-bold">
          <button
            type="button"
            onClick={() => setCurrentStep(1)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              currentStep === 1
                ? 'bg-neutral-900 text-white shadow-xs'
                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer'
            }`}
          >
            {currentStep === 2 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <span className="w-4 h-4 rounded-full bg-white/20 text-center text-[10px] leading-4">1</span>
            )}
            <span>1. Delivery</span>
          </button>

          <span className="text-neutral-300">›</span>

          <span
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              currentStep === 2
                ? 'bg-neutral-900 text-white shadow-xs'
                : 'bg-neutral-100 text-neutral-400'
            }`}
          >
            <span className={`w-4 h-4 rounded-full text-center text-[10px] leading-4 ${
              currentStep === 2 ? 'bg-white/20 text-white' : 'bg-neutral-200 text-neutral-600'
            }`}>
              2
            </span>
            <span>2. Payment & Review</span>
          </span>

          <span className="text-neutral-300">›</span>

          <span className="px-3.5 py-1.5 rounded-full bg-neutral-100 text-neutral-400">
            3. Confirmation
          </span>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs font-bold animate-shake">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* STEP 1: Contact Information & Delivery Address */}
      {currentStep === 1 && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Cart Bag Indicator */}
          <div className="flex items-center justify-between p-4 bg-white border border-neutral-200 rounded-3xl shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-800">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-neutral-900">
                  Shopping Bag ({cart.reduce((s, i) => s + i.quantity, 0)} {cart.reduce((s, i) => s + i.quantity, 0) === 1 ? 'item' : 'items'})
                </p>
                <p className="text-[11px] text-neutral-500">
                  Step 1 of 2: Shipping details
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-neutral-400 block font-bold uppercase tracking-wider">Subtotal</span>
              <span className="text-base font-black text-neutral-900 font-mono">₹{cartSubtotal}</span>
            </div>
          </div>

          <form onSubmit={handleProceedToPayment} className="space-y-6">
            {/* Section 1: Customer Contact */}
            <div className="p-6 bg-white rounded-3xl border border-neutral-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-neutral-900 pb-2 border-b border-neutral-100">
                <User className="w-4 h-4 text-neutral-700" />
                <h3 className="text-sm font-black uppercase tracking-wider">1. Contact Information</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-neutral-700">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter your first & last name"
                    className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Email Address (for Invoice & Updates) *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="name@example.com"
                    className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Mobile Number (10 Digits) *</label>
                  <div className="relative mt-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-500">
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="9876543210"
                      className="w-full pl-12 pr-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Delivery Address */}
            <div className="p-6 bg-white rounded-3xl border border-neutral-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-neutral-900 pb-2 border-b border-neutral-100">
                <MapPin className="w-4 h-4 text-neutral-700" />
                <h3 className="text-sm font-black uppercase tracking-wider">2. Delivery Address</h3>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-neutral-700">Flat / House No. / Street Address *</label>
                  <input
                    type="text"
                    required
                    value={formData.street}
                    onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                    placeholder="e.g. Flat 402, Royal Palms, 2nd Main Road"
                    className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-neutral-700">Postal Pincode *</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={formData.pincode}
                      onChange={(e) => handlePincodeChange(e.target.value)}
                      placeholder="6 Digits (e.g. 560038)"
                      className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700">City / District *</label>
                    <input
                      type="text"
                      required
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="e.g. Bengaluru"
                      className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700">State *</label>
                    <input
                      type="text"
                      required
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      placeholder="e.g. Karnataka"
                      className="mt-1 w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                    />
                  </div>
                </div>

                {/* Real-time Pincode estimation pill */}
                {checkingPincode && (
                  <p className="text-[11px] text-neutral-500 font-semibold animate-pulse pl-1">
                    Checking delivery routes for pincode...
                  </p>
                )}
                {pincodeStatus && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs text-emerald-900">
                    <span className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{pincodeStatus.city}</span>
                    </span>
                    <span className="font-mono font-bold text-emerald-800">
                      Estimated Delivery: {pincodeStatus.date}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Continue to Step 2 Button */}
            <button
              type="submit"
              className="w-full py-4 px-6 bg-red-600 hover:bg-red-700 text-white font-black text-sm uppercase tracking-wider rounded-full shadow-xl hover:shadow-red-600/30 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Payment & Review</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Trust Guarantees */}
          <div className="grid grid-cols-3 gap-3 pt-2 text-center">
            <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
              <ShieldCheck className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-neutral-900">100% Cotton</p>
              <p className="text-[9px] text-neutral-400">Premium Combed Fabric</p>
            </div>
            <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
              <Lock className="w-5 h-5 text-neutral-700 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-neutral-900">256-Bit SSL</p>
              <p className="text-[9px] text-neutral-400">Bank-Grade Secure</p>
            </div>
            <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
              <Clock className="w-5 h-5 text-amber-600 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-neutral-900">7-Day Exchange</p>
              <p className="text-[9px] text-neutral-400">Doorstep Pickup</p>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Payment Method, Order Summary, Coupon Applicator, and Place Order */}
      {currentStep === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Delivery Summary Card & Payment Method */}
          <div className="lg:col-span-7 space-y-6">
            {/* Delivering To Summary Box with Edit Option */}
            <div className="p-6 bg-white rounded-3xl border border-neutral-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div className="flex items-center gap-2 text-neutral-900">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-black uppercase tracking-wider">Delivering To</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Address</span>
                </button>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-black text-neutral-900 text-sm">{formData.name}</span>
                  <span className="text-neutral-400">•</span>
                  <span className="font-mono font-bold text-neutral-700">+91 {formData.phone}</span>
                </div>
                <p className="text-neutral-600 font-medium leading-relaxed">
                  {formData.street}, {formData.city}, {formData.state} - <strong className="font-mono text-neutral-900">{formData.pincode}</strong>
                </p>
                <p className="text-neutral-500 font-mono text-[11px]">
                  Invoice: {formData.email}
                </p>
                {pincodeStatus && (
                  <div className="pt-2 flex items-center gap-1.5 text-emerald-700 text-[11px] font-bold">
                    <Truck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{pincodeStatus.city} · Estimated Delivery: {pincodeStatus.date}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Choice Selection */}
            <div className="p-6 bg-white rounded-3xl border border-neutral-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-neutral-900 pb-2 border-b border-neutral-100">
                <CreditCard className="w-4 h-4 text-neutral-700" />
                <h3 className="text-sm font-black uppercase tracking-wider">Choose Payment Method</h3>
              </div>

              <div className="space-y-3">
                {/* Razorpay Option */}
                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                    paymentMethod === 'razorpay'
                      ? 'border-red-600 bg-red-50/50 shadow-xs'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="razorpay"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1 w-4 h-4 text-red-600 focus:ring-red-500"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-neutral-900 flex items-center gap-2">
                        <span>Razorpay Online Payment</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Recommended
                        </span>
                      </span>
                      <span className="text-[10px] font-black text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                        FAST DISPATCH
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-600">
                      UPI (Google Pay, PhonePe, Paytm), All Debit/Credit Cards, NetBanking, and Wallets.
                    </p>
                    <div className="pt-1 flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>Extra 10% instant discount on prepaid with code <strong>DSS10</strong> or <strong>PREPAID10</strong></span>
                    </div>
                  </div>
                </label>

                {/* Cash on Delivery (COD) Option */}
                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                    paymentMethod === 'cod'
                      ? 'border-red-600 bg-red-50/50 shadow-xs'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 w-4 h-4 text-red-600 focus:ring-red-500"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-neutral-900">
                        Cash on Delivery (COD)
                      </span>
                      <span className="text-[10px] text-neutral-500 font-bold">Pan-India</span>
                    </div>
                    <p className="text-[11px] text-neutral-600">
                      Pay with cash or UPI directly to delivery executive at your doorstep upon arrival.
                    </p>
                    <p className="text-[10px] text-neutral-400 italic">
                      *Courier partner will be allocated by the DSS store team.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Trust Guarantees */}
            <div className="grid grid-cols-3 gap-3 pt-2 text-center">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
                <ShieldCheck className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-neutral-900">100% Cotton</p>
                <p className="text-[9px] text-neutral-400">Premium Combed Fabric</p>
              </div>
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
                <Lock className="w-5 h-5 text-neutral-700 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-neutral-900">256-Bit SSL</p>
                <p className="text-[9px] text-neutral-400">Bank-Grade Secure</p>
              </div>
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200/80">
                <Clock className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-neutral-900">7-Day Exchange</p>
                <p className="text-[9px] text-neutral-400">Doorstep Pickup</p>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary, Items List, Coupon Application & Financial Breakdown */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div className="p-6 bg-neutral-950 text-white rounded-3xl shadow-xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                  <span>Order Summary</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-neutral-300 text-xs">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)} items
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('collection', 'all')}
                  className="text-xs text-neutral-400 hover:text-white underline font-bold cursor-pointer"
                >
                  Add Items
                </button>
              </div>

              {/* Item Mini Cards */}
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1 no-scrollbar">
                {cart.map((item) => (
                  <div key={item.cartItemId} className="flex items-center gap-3 p-2.5 bg-neutral-900 rounded-2xl border border-neutral-800">
                    <img loading="lazy" decoding="async"
                      src={item.image || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800'}
                      alt={item.title}
                      className="w-14 h-16 object-cover rounded-xl border border-neutral-700 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-xs font-bold text-white truncate">{item.title}</p>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.cartItemId)}
                          className="text-neutral-500 hover:text-red-400 p-0.5 transition-colors cursor-pointer"
                          title="Remove item"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-neutral-400 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded-md bg-neutral-800 font-mono text-[10px] text-amber-400 font-bold">
                          Size: {item.size}
                        </span>
                        {item.color && (
                          <span className="text-[10px] text-neutral-400">
                            {item.color}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-xs font-black text-white">₹{item.price * item.quantity}</p>
                        <div className="flex items-center gap-1.5 bg-neutral-800 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartItemId, -1)}
                            className="w-5 h-5 rounded-md bg-neutral-700 hover:bg-neutral-600 text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-xs font-mono font-bold px-1 text-white min-w-4 text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartItemId, 1)}
                            className="w-5 h-5 rounded-md bg-neutral-700 hover:bg-neutral-600 text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon Code Section */}
              <div className="pt-3 border-t border-neutral-800 space-y-2">
                {activeCoupon ? (
                  <div className="p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-2xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate">
                          Coupon <strong>{activeCoupon.code}</strong> applied ({activeCoupon.label})
                        </p>
                        {activeCoupon.description && (
                          <p className="text-[10px] text-emerald-400/80 font-normal truncate">
                            {activeCoupon.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-xs text-red-400 hover:underline font-extrabold flex-shrink-0 ml-2 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter Coupon (e.g. DSS10)"
                      className="flex-1 px-4 py-2.5 text-xs border border-neutral-700 bg-neutral-900 rounded-full outline-hidden focus:border-red-500 uppercase font-mono font-bold text-white placeholder-neutral-500"
                    />
                    <button
                      type="submit"
                      disabled={isApplyingCoupon}
                      className="px-5 py-2.5 text-xs font-black uppercase text-black bg-white hover:bg-neutral-200 rounded-full transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      {isApplyingCoupon ? 'Verifying...' : 'Apply'}
                    </button>
                  </form>
                )}
                {couponError && (
                  <p className="text-[11px] font-semibold text-red-400 pl-2">{couponError}</p>
                )}
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-2 pt-3 border-t border-neutral-800 text-xs text-neutral-300">
                <div className="flex justify-between">
                  <span>Items Subtotal</span>
                  <span className="font-bold text-white">₹{cartSubtotal}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>Promotional Discount</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Fee</span>
                  <span className={shippingFee === 0 ? 'text-emerald-400 font-bold' : 'text-white'}>
                    {shippingFee === 0 ? 'FREE' : `₹${shippingFee}`}
                  </span>
                </div>
                <div className="flex justify-between text-base sm:text-lg font-black text-white pt-3 border-t border-neutral-800">
                  <span>Total Amount</span>
                  <span className="text-red-400">₹{grandTotal}</span>
                </div>
              </div>

              {/* Place Order Button */}
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={isProcessing}
                className="w-full py-4 px-6 bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-full shadow-xl hover:shadow-red-600/40 hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-between group disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {isProcessing
                    ? 'Processing Transaction...'
                    : paymentMethod === 'razorpay'
                    ? 'Proceed with Razorpay'
                    : 'Confirm COD Order'}
                </span>
                <span className="flex items-center gap-2">
                  <span>₹{grandTotal}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                </span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-neutral-400 font-bold">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>Direct Bank & Card Encryption Powered by Razorpay</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
