import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  Search, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Package, 
  ShieldCheck, 
  AlertCircle,
  ExternalLink,
  Phone,
  FileText
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { API_BASE } from '../config/api';

export default function TrackOrderPage() {
  const { currentView, navigate } = useShop();

  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);

  // If navigated from checkout with params or opened from email link with query params, prefill and auto-track
  useEffect(() => {
    let preOrder = '';
    let prePhone = '';

    if (typeof window !== 'undefined' && window.location.search) {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        preOrder = urlParams.get('orderNumber') || urlParams.get('order') || '';
        prePhone = urlParams.get('phone') || '';
      } catch {}
    }

    if (currentView?.param && typeof currentView.param === 'object') {
      const { orderNumber: navOrder, phone: navPhone } = currentView.param;
      if (navOrder) preOrder = navOrder;
      if (navPhone) prePhone = navPhone;
    }

    if (preOrder) setOrderNumber(preOrder);
    if (prePhone) setPhone(prePhone);
    if (preOrder && prePhone) {
      performTrackLookup(preOrder, prePhone);
    }
  }, [currentView]);

  const performTrackLookup = async (lookupOrder, lookupPhone) => {
    const cleanOrder = String(lookupOrder || '').trim().toUpperCase();
    const cleanPhone = String(lookupPhone || '').replace(/\D/g, '').slice(-10);

    if (!cleanOrder) {
      setErrorMessage('Please enter your Order Number (e.g. DB-78241)');
      return;
    }
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMessage('Please enter the 10-digit mobile number used during checkout.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch(`${API_BASE}/orders/track-lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: cleanOrder,
          phone: cleanPhone,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Order not found or mobile number mismatch.');
      }

      const data = await res.json();
      setTrackedOrder(data);
    } catch (err) {
      setTrackedOrder(null);
      setErrorMessage(err.message || 'Unable to find matching order. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    performTrackLookup(orderNumber, phone);
  };

  const steps = [
    { label: 'Order Confirmed', desc: 'Order verified & payment confirmed', step: 1 },
    { label: 'Quality Check & Packing', desc: 'Careful inspection & packaging', step: 2 },
    { label: 'Dispatched & Shipped', desc: 'Handed over to delivery partner', step: 3 },
    { label: 'Delivered', desc: 'Delivered to your doorstep', step: 4 },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Title */}
      <div className="text-center max-w-xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-black uppercase tracking-wider shadow-xs">
          <Package className="w-3.5 h-3.5 text-black" />
          <span>Order Tracking Portal</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-900">
          Track Your DSS Order
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500">
          Enter your <strong>Order Number</strong> and registered <strong>Mobile Number</strong> to check your order packaging and dispatch status.
        </p>
      </div>

      {/* Dual Input Form */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-md">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-black text-neutral-700 flex items-center gap-1.5 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-black" />
                <span>Order Number</span>
              </label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. DB-78241"
                className="w-full px-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-black uppercase tracking-wider"
              />
            </div>

            <div>
              <label className="text-xs font-black text-neutral-700 flex items-center gap-1.5 mb-1.5">
                <Phone className="w-3.5 h-3.5 text-black" />
                <span>Mobile Phone Used at Checkout</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3.5 text-xs font-bold text-neutral-400">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile"
                  className="w-full pl-12 pr-4 py-3 text-xs sm:text-sm border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-bold"
                />
              </div>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-8 py-3.5 bg-black text-white text-xs font-black uppercase tracking-wider rounded-full hover:bg-neutral-800 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Searching Order...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Track Order Status</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Tracked Order Details */}
      {trackedOrder && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Card */}
          <div className="bg-neutral-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-black">{trackedOrder.orderNumber}</span>
                <span className="text-[10px] font-black bg-white/20 px-2.5 py-0.5 rounded-full uppercase">
                  {trackedOrder.paymentMethod?.toUpperCase()} • ₹{trackedOrder.totalAmount}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-1">
                Recipient: <strong className="text-white">{trackedOrder.customerName}</strong> ({trackedOrder.phone})
              </p>
              <p className="text-xs text-neutral-400">
                Destination: {trackedOrder.shippingAddress?.city}, {trackedOrder.shippingAddress?.state} - {trackedOrder.shippingAddress?.pincode}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                trackedOrder.orderStatus === 'dispatched'
                  ? 'bg-amber-400 text-black'
                  : trackedOrder.orderStatus === 'delivered'
                  ? 'bg-emerald-400 text-black'
                  : 'bg-white text-black'
              }`}>
                {trackedOrder.orderStatus}
              </span>
              <p className="text-[11px] text-neutral-400 mt-1.5">
                Placed on: {new Date(trackedOrder.createdAt).toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </p>
            </div>
          </div>

          {/* Native Order Status Banner */}
          <div className="p-5 sm:p-6 rounded-3xl border bg-neutral-50 border-neutral-200 text-neutral-900 shadow-xs">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-black text-white shadow-xs">
                <Package className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black capitalize">
                    {trackedOrder.orderStatus === 'dispatched' 
                      ? 'Package Dispatched & Shipped' 
                      : trackedOrder.orderStatus === 'delivered'
                      ? 'Order Delivered'
                      : 'Order Confirmed & Processing'}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-700 uppercase">
                    Fulfillment Hub
                  </span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {trackedOrder.statusMessage}
                </p>
                {trackedOrder.dispatchedAt && (
                  <p className="text-[11px] text-neutral-500 font-semibold">
                    Dispatched on: {new Date(trackedOrder.dispatchedAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Visual Step Progress Tracker */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-md">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-400 mb-6">
              Order Fulfillment Progress
            </h3>

            <div className="relative">
              {/* Connector Line */}
              <div className="hidden sm:block absolute top-5 left-8 right-8 h-1 bg-neutral-100 -z-0">
                <div 
                  className="h-full bg-black transition-all duration-500" 
                  style={{ width: `${Math.min(100, Math.max(0, ((trackedOrder.statusStep - 1) / 3) * 100))}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 relative z-10">
                {steps.map((st) => {
                  const isDone = trackedOrder.statusStep >= st.step;
                  const isCurrent = trackedOrder.statusStep === st.step;

                  return (
                    <div key={st.step} className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs transition-all shadow-xs shrink-0 ${
                        isDone
                          ? 'bg-black text-white'
                          : isCurrent
                          ? 'bg-amber-400 text-black ring-4 ring-amber-100'
                          : 'bg-neutral-100 text-neutral-400'
                      }`}>
                        {isDone ? <CheckCircle2 className="w-5 h-5" /> : st.step}
                      </div>

                      <div className="flex-1 sm:flex-none">
                        <p className={`text-xs font-black ${isDone ? 'text-black' : 'text-neutral-400'}`}>
                          {st.label}
                        </p>
                        <p className="text-[10px] text-neutral-500 mt-0.5">
                          {st.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Order Items Summary */}
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-md space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-500">
              Ordered Items ({trackedOrder.items?.length || 0})
            </h3>
            <div className="divide-y divide-neutral-100">
              {trackedOrder.items?.map((item, idx) => (
                <div key={idx} className="py-3 flex items-center gap-4">
                  {item.image && (
                    <img 
                      src={item.image} 
                      alt={item.title} 
                      className="w-14 h-16 object-cover rounded-xl bg-neutral-100 shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-neutral-900 truncate">{item.title}</h4>
                    <p className="text-[11px] text-neutral-500">
                      Size: <strong>{item.size || 'M'}</strong> • Qty: <strong>{item.quantity}</strong>
                      {item.color && <span> • Color: {item.color}</span>}
                    </p>
                  </div>
                  <div className="text-right font-black text-xs text-neutral-900">
                    ₹{item.price * item.quantity}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
