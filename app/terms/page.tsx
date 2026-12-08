import Link from 'next/link';

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="text-xs font-semibold text-blue-400 hover:underline">
          ← Back to CarouselStudio
        </Link>
        <h1 className="text-3xl font-bold text-white">Terms &amp; Conditions</h1>
        <p className="text-xs text-slate-400">Last updated: December 8, 2026 • NavyaHQ</p>

        <section className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            Welcome to <strong>CarouselStudio</strong> (<code>carousel.navyahq.com</code>), operated
            by <strong>NavyaHQ</strong>. By using our service, you agree to the friendly guidelines
            below.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">1. Service &amp; Usage</h2>
          <p>
            CarouselStudio helps you create 4:5 LinkedIn PDF carousels in seconds. Free users may
            export up to 3 watermarked PDFs per day. Pro Pass holders receive unlimited watermark-free
            exports and access to all premium themes and fonts for the duration of their pass (24 hours
            or 1 year).
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">2. Content Ownership</h2>
          <p>
            You retain 100% ownership of all text, branding, and exported PDF carousels you create
            using CarouselStudio. Please review AI-assisted drafts before publishing to ensure they
            match your voice and accuracy standards.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">3. Fair Use</h2>
          <p>
            To keep the platform fast and reliable for everyone, Pro passes are meant for individual
            use and automated scraping or bulk abuse of our endpoints is not permitted.
          </p>
          <h2 className="text-lg font-semibold text-white pt-2">4. Contact</h2>
          <p>
            We&apos;re always happy to help at{' '}
            <a href="mailto:qsceshivam@gmail.com" className="text-blue-400 underline">
              qsceshivam@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </main>
  );
}
