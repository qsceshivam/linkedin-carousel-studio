'use client';

import React, { useState } from 'react';
import {
  Crown,
  Check,
  X,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Lock,
  KeyRound,
  Mail,
  Copy,
} from 'lucide-react';
import { PAYMENT_CONFIG, FREE_DAILY_EXPORT_LIMIT } from '@/lib/payment-config';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export interface ProMeta {
  email?: string;
  licenseKey?: string;
  paymentId?: string;
  expiresAt?: number;
}

interface ProModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPro: boolean;
  proMeta?: ProMeta | null;
  onUnlockPro: (durationHours: number, meta?: ProMeta) => void;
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
  proMeta,
  onUnlockPro,
  limitReached = false,
}) => {
  const [loadingPlan, setLoadingPlan] = useState<'microPass' | 'annual' | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [showRestore, setShowRestore] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  if (!isOpen) return null;

  const handleCheckout = async (planKey: 'microPass' | 'annual') => {
    setErrorMsg('');
    setSuccessMsg('');
    const trimmedEmail = emailInput.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter your email first so your Pro pass can be restored on any browser or phone.');
      return;
    }

    setLoadingPlan(planKey);

    try {
      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planKey, email: trimmedEmail || undefined }),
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
        ...(trimmedEmail ? { prefill: { email: trimmedEmail } } : {}),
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
                email: trimmedEmail || undefined,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.verified) {
              onUnlockPro(verifyData.durationHours || orderData.durationHours, {
                email: verifyData.email || trimmedEmail || undefined,
                licenseKey: verifyData.licenseKey,
                paymentId: verifyData.paymentId,
                expiresAt: verifyData.expiresAt,
              });
              setSuccessMsg(
                verifyData.persistedToCloud
                  ? 'Payment verified! Saved to cloud for multi-browser access.'
                  : 'Payment verified! Save your License Key or Payment ID to restore on other browsers.'
              );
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

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const query = restoreInput.trim();
    if (!query) {
      setErrorMsg('Enter your Email, Razorpay Payment ID (pay_...), License Key, or Promo Code.');
      return;
    }

    setIsRestoring(true);
    try {
      const res = await fetch('/api/pro/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();

      if (res.ok && data.restored) {
        onUnlockPro(data.durationHours || 24, {
          email: data.email,
          licenseKey: data.licenseKey,
          paymentId: data.paymentId,
          expiresAt: data.expiresAt,
        });
        setShowRestore(false);
        setRestoreInput('');
        setSuccessMsg('Pro access restored on this browser!');
      } else {
        setErrorMsg(data.error || 'Could not restore Pro access.');
      }
    } catch {
      setErrorMsg('Network error while restoring Pro. Please try again.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleCopyLicense = () => {
    const val = proMeta?.licenseKey || proMeta?.paymentId;
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1500);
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
            'Works across browsers — restore anytime with Email or Payment ID',
          ].map((feat, i) => (
            <div key={i} className="flex items-center gap-2.5 text-slate-300">
              <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </div>
              <span>{feat}</span>
            </div>
          ))}
        </div>

        {/* Error / Success Messages */}
        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {successMsg}
          </div>
        )}

        {/* Active Pro View */}
        {isPro ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300 space-y-2">
              <div className="font-bold text-sm text-emerald-200">
                ✓ Pro Mode is Active!
              </div>
              <p className="text-emerald-300/90">
                Enjoy unlimited watermark-free 4:5 PDF exports &amp; all premium themes.
              </p>
              {proMeta?.email && (
                <div className="pt-1 text-[11px] text-slate-300">
                  <span className="text-slate-400">Linked Email: </span>
                  <span className="font-semibold text-white">{proMeta.email}</span>
                </div>
              )}
              {(proMeta?.licenseKey || proMeta?.paymentId) && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-[11px]">
                  <div className="truncate">
                    <span className="text-slate-400">Restore Key: </span>
                    <span className="font-mono font-semibold text-amber-300">
                      {proMeta.licenseKey || proMeta.paymentId}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLicense}
                    className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700 shrink-0"
                  >
                    {copiedKey ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
              {proMeta?.expiresAt && (
                <div className="text-[11px] text-slate-400">
                  Valid until: {new Date(proMeta.expiresAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 transition-all"
            >
              Start Creating Carousels
            </button>
          </div>
        ) : showRestore ? (
          /* Restore Pro Form */
          <form onSubmit={handleRestore} className="mt-5 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <KeyRound className="h-4 w-4 text-amber-400" />
                <span>Restore Pro on This Browser</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRestore(false);
                  setErrorMsg('');
                }}
                className="text-[11px] text-slate-400 hover:text-white"
              >
                ← Back to Plans
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Enter the <strong>Email</strong> or <strong>Mobile Number</strong> used during payment, your <strong>Razorpay Payment ID</strong> (<code className="text-slate-300">pay_...</code>), <strong>License Key</strong>, or a <strong>Promo Code</strong>.
            </p>
            <input
              type="text"
              value={restoreInput}
              onChange={(e) => setRestoreInput(e.target.value)}
              placeholder="Email, 10-digit Mobile, or pay_P8x7abc123"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isRestoring}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2.5 transition-all disabled:opacity-50"
            >
              {isRestoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              <span>{isRestoring ? 'Verifying...' : 'Restore Pro Access'}</span>
            </button>
          </form>
        ) : (
          /* Checkout Flow */
          <>
            {/* Email Input for Multi-Browser Sync */}
            <div className="mt-4">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 mb-1.5">
                <Mail className="h-3.5 w-3.5 text-blue-400" />
                <span>Your Email <span className="text-rose-400">*</span> <span className="font-normal text-slate-400">(saves Pro across all browsers)</span></span>
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Pricing Options */}
            <div className="mt-4 grid grid-cols-2 gap-3">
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
                  disabled={loadingPlan !== null}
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
                  disabled={loadingPlan !== null}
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

            {/* Restore Link */}
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowRestore(true);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline transition-colors"
              >
                Already paid or have a Promo Code? Restore Pro →
              </button>
            </div>
          </>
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
