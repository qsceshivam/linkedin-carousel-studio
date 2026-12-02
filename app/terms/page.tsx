import Link from 'next/link';

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="text-xs font-semibold text-blue-400 hover:underline">
          ← Back to CarouselStudio
        </Link>
        <h1 className="text-3xl font-bold text-white">Terms &amp; Conditions</h1>
        <p className="text-xs text-slate-400">Last updated: December 2, 2026 • NavyaHQ</p>

        <section className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            By accessing or using <strong>CarouselStudio</strong> (<code>carousel.navyahq.com</code>),
            operated by <strong>NavyaHQ</strong>, you agree to these terms.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">1. Service &amp; Usage</h2>
          <p>
            CarouselStudio provides AI-assisted LinkedIn 4:5 PDF carousel generation. Free users may
            export up to 3 watermarked PDFs per day. Pro Pass holders receive unlimited watermark-free
            exports and access to all premium themes and fonts for the duration of their pass (24 hours
            or 1 year).
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">2. Content Ownership</h2>
          <p>
            You retain 100% ownership of all text, branding, and exported PDF carousels you create
            using CarouselStudio.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">3. Contact</h2>
          <p>
            Support email:{' '}
            <a href="mailto:qsceshivam@gmail.com" className="text-blue-400 underline">
              qsceshivam@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </main>
  );
}
