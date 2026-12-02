'use client';

import React, { useState } from 'react';
import { Crown, Check, X, Loader2, ShieldCheck, AlertCircle, Lock } from 'lucide-react';
import { PAYMENT_CONFIG, FREE_DAILY_EXPORT_LIMIT } from '@/lib/payment-config';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface ProModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPro: boolean;
  onUnlockPro: (durationHours: number) => void;
  limitReached?: boolean;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const ProModal: React.FC<ProModalProps> = ({
  isOpen,
  onClose,
  isPro,
  onUnlockPro,
  limitReached = false,
}) => {
  const [loadingPlan, setLoadingPlan] = useState<'microPass' | 'annual' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleCheckout = async (planKey: 'microPass' | 'annual') => {
    setErrorMsg('');
    setLoadingPlan(planKey);

    try {
      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planKey }),
      });

      const orderData = await orderRes.json();

      // If Razorpay API keys are not configured on server yet, fallback to Payment Link
      if (orderRes.status === 503 && orderData.fallback) {
        window.open(PAYMENT_CONFIG[planKey].checkoutUrl, '_blank', 'noopener,noreferrer');
        setLoadingPlan(null);
        return;
      }

      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Could not initiate payment');
      }

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Failed to load Razorpay Checkout. Please check your internet connection.');
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'CarouselStudio by NavyaHQ',
        description: orderData.planName,
        order_id: orderData.orderId,
        theme: {
          color: '#2563eb',
        },
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan: planKey,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.verified) {
              onUnlockPro(verifyData.durationHours || orderData.durationHours);
              onClose();
            } else {
              setErrorMsg(verifyData.error || 'Payment verification failed. Contact support.');
            }
          } catch {
            setErrorMsg('Error verifying payment. Please contact qsceshivam@gmail.com');
          } finally {
            setLoadingPlan(null);
          }
        },
        modal: {
          ondismiss: function () {
            setLoadingPlan(null);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        setErrorMsg(response?.error?.description || 'Payment failed. Please try again.');
        setLoadingPlan(null);
      });
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start checkout');
      setLoadingPlan(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-3xl border border-amber-500/30 bg-slate-900 p-6 sm:p-8 shadow-2xl shadow-amber-500/10 my-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-200 transition-colors"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Limit Reached Banner */}
        {limitReached && !isPro && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <span className="font-bold block">
                Daily Free Limit Reached ({FREE_DAILY_EXPORT_LIMIT}/{FREE_DAILY_EXPORT_LIMIT} PDFs)
              </span>
              <span>Upgrade to Pro for unlimited high-DPI PDF exports &amp; zero watermark!</span>
            </div>
          </div>
        )}

        {/* Crown Badge */}
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 shadow-lg shadow-amber-500/30 shrink-0">
            <Crown className="h-6 w-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-bold text-white tracking-tight">CarouselStudio Pro</h3>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                No Auto-Renewal
              </span>
            </div>
            <p className="text-xs text-slate-400">Stand out on LinkedIn with unbranded, studio-grade carousels</p>
          </div>
        </div>

        {/* Feature List */}
        <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
          {[
            'Remove "Made with carousel.navyahq.com" watermark completely',
            `Unlimited 4:5 High-DPI PDF Exports (Free tier: ${FREE_DAILY_EXPORT_LIMIT}/day)`,
            'Unlock all 8 Premium Themes (Indigo, Emerald, Swiss, Sunset, Nordic)',
            'Unlock Editorial Serif & Tech Mono typography styles',
            'Instant activation right inside this window — zero redirects',
          ].map((feat, i) => (
            <div key={i} className="flex items-center gap-2.5 text-slate-300">
              <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </div>
              <span>{feat}</span>
            </div>
          ))}
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Pricing Options */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          {/* 24-Hour Micro Pass */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-700 bg-slate-950 p-4 text-left hover:border-slate-600 transition-all">
            <div>
              <div className="text-[11px] font-semibold uppercase text-slate-400">24-Hour Pass</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-black text-white">{PAYMENT_CONFIG.microPass.priceInr}</span>
                <span className="text-xs text-slate-400">/ {PAYMENT_CONFIG.microPass.priceUsd}</span>
              </div>
              <p className="mt-1.5 text-[10px] text-slate-400">24 hours unlimited Pro access</p>
            </div>
            <button
              onClick={() => handleCheckout('microPass')}
              disabled={loadingPlan !== null || isPro}
              className="mt-3 flex items-center justify-center gap-1.5 w-full text-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs py-2.5 transition-all border border-slate-700 disabled:opacity-50"
            >
              {loadingPlan === 'microPass' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
              <span>{loadingPlan === 'microPass' ? 'Opening...' : 'Pay ₹99 (GPay/UPI)'}</span>
            </button>
          </div>

          {/* 1-Year Pro Pass */}
          <div className="relative flex flex-col justify-between rounded-2xl border-2 border-amber-500/60 bg-gradient-to-b from-amber-500/10 to-slate-950 p-4 text-left shadow-lg shadow-amber-500/10">
            <span className="absolute -top-2.5 right-3 rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950">
              Best Value
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase text-amber-300">1-Year Pro Pass</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-black text-white">{PAYMENT_CONFIG.annual.priceInr}</span>
                <span className="text-xs text-slate-400">/ {PAYMENT_CONFIG.annual.priceUsd}</span>
              </div>
              <p className="mt-1.5 text-[10px] text-slate-400">Full 365 days • Pay once a year</p>
            </div>
            <button
              onClick={() => handleCheckout('annual')}
              disabled={loadingPlan !== null || isPro}
              className="mt-3 flex items-center justify-center gap-1.5 w-full text-center rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 font-bold text-xs py-2.5 shadow-md transition-all disabled:opacity-50"
            >
              {loadingPlan === 'annual' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
              <span>{loadingPlan === 'annual' ? 'Opening...' : 'Pay ₹499 (GPay/UPI)'}</span>
            </button>
          </div>
        </div>

        {isPro && (
          <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center text-xs font-semibold text-emerald-300">
            ✓ Pro Mode is active! Enjoy unlimited watermark-free exports.
          </div>
        )}

        {/* Trust Footer */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>256-bit Encrypted Checkout by Razorpay • Instant Auto-Unlock</span>
        </div>
      </div>
    </div>
  );
};
