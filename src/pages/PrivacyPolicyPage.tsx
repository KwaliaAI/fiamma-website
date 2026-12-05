export function PrivacyPolicyPage() {
  return (
    <main className="section-padding">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-[2rem] border border-fiamma-coral/20 bg-white p-8 shadow-[0_24px_60px_rgba(242,139,130,0.12)] md:p-12">
          <div className="inline-flex rounded-full border border-fiamma-coral/30 bg-[#fff5f1] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-fiamma-coral">Privacy Policy</div>
          <h1 className="mt-6 text-4xl font-bold text-fiamma-text md:text-5xl">Fiamma Books Privacy Policy</h1>
          <div className="mt-10 space-y-8 text-gray-700">
            <section><h2 className="text-2xl font-bold text-fiamma-text">Who we are</h2><p className="mt-3">Fiamma Books is a publishing imprint of Kwalia. This policy covers fiammabooks.com.</p></section>
            <section><h2 className="text-2xl font-bold text-fiamma-text">What we collect</h2><p className="mt-3">If you email us, we have your email address. If you sign up for updates, we have that too.</p><p className="mt-3">If you read on the site, you sign in with your email. We send you a sign-in link or a six-digit code, and that creates a reader account for you. For each reader we keep:</p><ul className="mt-3 list-disc space-y-1 pl-6"><li>your email address</li><li>which book you first asked for</li><li>when you asked and when you signed in</li><li>which books you've unlocked, free ones included</li><li>for each book, the last chapter you reached and whether you finished it</li></ul><p className="mt-3">Your browser also keeps your email and the chapter you're on, so the site can take you back to your place.</p></section>
            <section><h2 className="text-2xl font-bold text-fiamma-text">What we do with it</h2><p className="mt-3">Reply to you. Send updates. Let you read and keep your place. See how the site is doing.</p><p className="mt-3">Signing in to read also puts your email on our updates list. Every one of those emails has an unsubscribe link.</p><p className="mt-3">We don't sell any of it.</p></section>
            <section><h2 className="text-2xl font-bold text-fiamma-text">Third parties</h2><p className="mt-3">The site and its forms run on Netlify. Reader accounts are on Supabase, the site's database. The updates list runs on MailerLite. When a new reader signs up, we get an email alert with their address, sent through Gmail, and so is the sign-in link or code we send you. Google Analytics records page views and how people found the site.</p><p className="mt-3">The page where you ask for a sign-in link uses Cloudflare Turnstile, which gets your IP address and some technical details about your browser so it can tell a person from a bot. <a className="text-fiamma-coral underline" href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare's privacy notice for Turnstile</a> has the rest.</p></section>
            <section><h2 className="text-2xl font-bold text-fiamma-text">Your data</h2><p className="mt-3">Want it deleted? Email us. Want to unsubscribe? Use the link in the email.</p></section>
            <section><h2 className="text-2xl font-bold text-fiamma-text">Contact</h2><p className="mt-3">hello@fiammabooks.com</p><p className="mt-3">Effective date: December 5, 2026</p></section>
          </div>
        </div>
      </div>
    </main>
  )
}
