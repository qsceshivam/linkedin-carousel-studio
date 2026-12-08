import Link from 'next/link';

export default function RefundPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="text-xs font-semibold text-blue-400 hover:underline">
          ← Back to CarouselStudio
        </Link>
        <h1 className="text-3xl font-bold text-white">Refund &amp; Cancellation Policy</h1>
        <p className="text-xs text-slate-400">Last updated: December 8, 2026 • NavyaHQ</p>

        <section className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            CarouselStudio offers simple, one-time digital passes (24-Hour Pass and 1-Year Pro Pass)
            with zero automatic renewals.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">1. Cancellations</h2>
          <p>
            Because all passes are one-time payments without auto-renewal subscriptions, you never need
            to worry about cancelling to avoid future charges.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">2. Refunds &amp; Support</h2>
          <p>
            We offer a free tier (3 PDF exports per day) so you can try the studio comfortably before
            upgrading. Since Pro passes provide instant access to digital features, purchases are
            generally non-refundable once activated.
          </p>
          <p>
            However, we always want you to have a smooth experience: if your Pro pass did not activate
            after payment, please use the <strong>Restore Pro</strong> option in the app or write to us
            and we will gladly activate it for you right away. If you were accidentally charged twice,
            or if a technical issue cannot be resolved, please email us within 7 days at{' '}
            <a href="mailto:qsceshivam@gmail.com" className="text-blue-400 underline">
              qsceshivam@gmail.com
            </a>{' '}
            with your Razorpay Payment ID for a full refund within 5–7 business days (approved refunds
            will deactivate the associated pass).
          </p>
        </section>
      </div>
    </main>
  );
}
