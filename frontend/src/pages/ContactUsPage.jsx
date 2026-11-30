import { STORE } from '../config/store';
import React, { useState } from 'react';
import { PageHeader } from '../components/Heritage';
import { useShop } from '../context/ShopContext';
import { useSeo } from '../lib/seo';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from 'lucide-react';

export default function ContactUsPage() {
  const { navigate } = useShop();
  useSeo({ title: 'Contact us', description: 'Call, WhatsApp or visit DSS Dubai Sundar in Rasipuram. We help with sizes, orders, exchanges and bulk family purchases.', path: '/contact-us' });
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <>
    <PageHeader kicker="Visit or write to us" title="Come, let's" script="talk" sub="Questions about an order, a size exchange or a saree for a function? Message us, call us, or visit the store in Rasipuram." crumbs={<><button type="button" onClick={() => navigate('home')}>Home</button><span>/</span><b>Contact</b></>} />
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-10">

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Contact Info */}
        <div className="space-y-6 bg-neutral-50 p-6 sm:p-8 rounded-2xl border border-neutral-200">
          <h2 className="text-base font-extrabold text-neutral-900 uppercase tracking-tight">
            Store & Customer Care
          </h2>

          <div className="space-y-4 text-xs text-neutral-600">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-neutral-900">Store & Central Fulfillment:</p>
                {STORE.addressLines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-neutral-900">Phone Support & WhatsApp:</p>
                <p>{STORE.phone}</p>
                <p className="text-[11px] text-neutral-400">{STORE.hours}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-neutral-900">Email Inquiries:</p>
                <p>{STORE.email || 'Message us on WhatsApp for the fastest reply'}</p>
                <p className="text-[11px] text-neutral-400">We respond within 24 business hours</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 shadow-md">
          {submitted ? (
            <div className="text-center py-12 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-base font-extrabold text-neutral-900">Message Received!</h3>
              <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                Thank you, {form.name}. Our support team will get in touch with you shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <h2 className="text-base font-extrabold text-neutral-900 uppercase tracking-tight mb-2">
                Send Us a Message
              </h2>

              <div>
                <label className="text-xs font-semibold text-neutral-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your Name"
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg outline-hidden focus:border-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="10-digit mobile"
                    className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg outline-hidden focus:border-black"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@email.com"
                    className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg outline-hidden focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">Message / Query *</label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Order ID, sizing question, or exchange details..."
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg outline-hidden focus:border-black"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-black hover:bg-neutral-800 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Query</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
    </>
  );
}
