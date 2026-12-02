import Link from 'next/link';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="text-xs font-semibold text-blue-400 hover:underline">
          ← Back to CarouselStudio
        </Link>
        <h1 className="text-3xl font-bold text-white">Privacy Policy</h1>
        <p className="text-xs text-slate-400">Last updated: December 2, 2026 • NavyaHQ</p>

        <section className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            CarouselStudio (operated by <strong>NavyaHQ</strong>) respects your privacy. We designed our
            platform with a zero-bloat, client-first architecture so your drafts and exported PDFs stay
            under your control.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">1. Data We Collect</h2>
          <p>
            We do not require account registration to create carousels. Preferences such as your
            creator profile, Pro pass status, and optional Gemini API key are stored locally in your
            browser&apos;s <code>localStorage</code>.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">2. Payments</h2>
          <p>
            All payments are processed securely by <strong>Razorpay</strong> (PCI-DSS compliant). We do
            not store your credit/debit card numbers, UPI IDs, or banking credentials on our servers.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">3. Contact</h2>
          <p>
            For any privacy questions, contact us at{' '}
            <a href="mailto:qsceshivam@gmail.com" className="text-blue-400 underline">
              qsceshivam@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </main>
  );
}
