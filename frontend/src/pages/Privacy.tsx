import { useTranslation } from "react-i18next";
import HeroNav from "../components/HomePage/publicnav";
import Footer from "../components/HomePage/publicfooter";

function Privacy() {
  const { t, i18n } = useTranslation();
  const langAttr = i18n.language === 'ta' ? 'ta' : 'en';
  return (
    <div className="min-h-screen flex flex-col bg-[#0D0D0D] font-sans" lang={langAttr}>
      {/* Navbar */}
      <div className="sticky top-0 left-0 w-full z-50">
        <HeroNav />
      </div>

      {/* Hero Section */}
      <section className="bg-[#111111] border-b border-[#1F1F1F] py-16 px-4 sm:px-6 lg:px-8 text-center">
        <div className="max-w-4xl mx-auto">
          <img
            src="/logo.png"
            alt="Busora Logo"
            className="mx-auto mb-6 h-16 w-auto"
          />
          <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
            {t("privacy_title", "Privacy Policy")}
          </h1>
          <p className="text-[#6B6B6B] text-xs mb-4">Last updated: February 2026</p>
          <p className="text-base md:text-lg text-[#A0A0A0] leading-relaxed max-w-2xl mx-auto">
            {t("privacy_intro", "Busora is a student-built public transport platform developed for hackathon purposes. This Privacy Policy explains how we collect, use, and protect your information when you use our platform. By using Busora, you agree to the practices described below.")}
          </p>
        </div>
      </section>

      {/* Content Section */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-6">

        {/* Section 1 — Information We Collect */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            {t("privacy_what_we_collect_title", "1. Information We Collect")}
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            We collect the following types of information to provide and improve our services:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>
              <span className="font-semibold text-[#E2231A]">Account Information</span>{" "}
              — Name, email address, and password when you register on Busora.
            </li>
            <li>
              <span className="font-semibold text-[#E2231A]">Location Data</span>{" "}
              — Your real-time GPS location when you use the Live Bus Tracking or SOS Safety features. This data is used only during your active session.
            </li>
            <li>
              <span className="font-semibold text-[#E2231A]">Usage Data</span>{" "}
              — Pages visited, features used, and time spent on the platform to improve user experience.
            </li>
            <li>
              <span className="font-semibold text-[#E2231A]">SMS Data</span>{" "}
              — Phone number used for Bus Info via SMS feature to send ETA and location updates.
            </li>
            <li>
              <span className="font-semibold text-[#E2231A]">Feedback &amp; Reports</span>{" "}
              — Any content you submit through Feedback, Lost &amp; Found, or Incident Report forms.
            </li>
          </ul>
        </div>

        {/* Section 2 — How We Use Your Information */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            {t("privacy_how_we_use_title", "2. How We Use Your Information")}
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            We use your information only for the following purposes:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>To provide real-time bus tracking and ETA information</li>
            <li>To send SOS alerts and emergency location data to authorities</li>
            <li>To deliver bus information via SMS on request</li>
            <li>To improve platform features based on usage</li>
            <li>To respond to feedback and support requests</li>
            <li>To maintain security and prevent misuse</li>
          </ul>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            We do <span className="text-[#E2231A] font-medium">NOT</span> sell, rent, or share your personal information with third parties for marketing.
          </p>
        </div>

        {/* Section 3 — Data Storage & Security */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            {t("privacy_security_title", "3. Data Storage & Security")}
          </h2>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>All data is stored securely using industry-standard encryption practices.</li>
            <li>Passwords are hashed and never stored in plain text.</li>
            <li>Location data is not stored permanently — it is only used during active tracking sessions.</li>
            <li>This platform is built for demonstration purposes. Avoid using real sensitive personal information while testing.</li>
            <li>We use Firebase Authentication for secure user login and session management.</li>
          </ul>
        </div>

        {/* Section 4 — Cookies & Local Storage */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            4. Cookies &amp; Local Storage
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            <span className="text-[#E2231A] font-medium">Busora</span> uses minimal cookies and local storage for the following purposes only:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>Keeping you logged in during your session</li>
            <li>Remembering your language preference (English or Tamil)</li>
            <li>Storing theme and display preferences</li>
          </ul>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            We do not use tracking cookies or third-party advertising cookies.
          </p>
        </div>

        {/* Section 5 — Location Data */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            5. Location Data
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            Location data is the most sensitive data we handle. Here is exactly how we use it:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>
              <span className="font-semibold text-[#E2231A]">Live Tracking</span>{" "}
              — Your location is used to show nearby buses and ETA. It is not stored after your session ends.
            </li>
            <li>
              <span className="font-semibold text-[#E2231A]">SOS Safety</span>{" "}
              — When you trigger an SOS alert, your live location is shared with emergency contacts or authorities only for the duration of the emergency.
            </li>
          </ul>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            We never share your location with advertisers or unrelated third parties.
          </p>
        </div>

        {/* Section 6 — Third Party Services */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            6. Third-Party Services
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            <span className="text-[#E2231A] font-medium">Busora</span> uses the following third-party services to power its features:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li><span className="text-white font-medium">Firebase (Google)</span> — Authentication and database services</li>
            <li><span className="text-white font-medium">Twilio</span> — SMS delivery for Bus Info via SMS</li>
            <li><span className="text-white font-medium">OpenStreetMap / Leaflet</span> — Map rendering for bus tracking</li>
            <li><span className="text-white font-medium">Render</span> — Backend API hosting</li>
            <li><span className="text-white font-medium">Vercel</span> — Frontend hosting</li>
          </ul>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            Each of these services has their own privacy policy. We encourage you to review them.
          </p>
        </div>

        {/* Section 7 — Children's Privacy */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            7. Children&apos;s Privacy
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            <span className="text-[#E2231A] font-medium">Busora</span> is not directed at children under the age of 13. We do not knowingly collect personal information from children. If you believe a child has provided us personal information, please contact us and we will delete it immediately.
          </p>
        </div>

        {/* Section 8 — Your Rights */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            {t("privacy_rights_title", "8. Your Rights")}
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-3">
            As a user of Busora, you have the right to:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
            <li>Access the personal data we hold about you</li>
            <li>Request correction of inaccurate data</li>
            <li>Request deletion of your account and data</li>
            <li>Withdraw consent for location tracking at any time</li>
            <li>Contact us with any privacy concerns</li>
          </ul>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            To exercise these rights, email us at:{" "}
            <a href="mailto:busora.app@gmail.com" className="text-[#E2231A] hover:text-[#CC1F17] transition-colors font-medium">busora.app@gmail.com</a>
          </p>
        </div>

        {/* Section 9 — Changes to This Policy */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            9. Changes to This Policy
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed">
            Since <span className="text-[#E2231A] font-medium">Busora</span> is a hackathon project, this Privacy Policy may be updated as new features are added. We will update the &quot;Last Updated&quot; date at the top of this page when changes are made. Continued use of the platform after changes means you accept the updated policy.
          </p>
        </div>

        {/* Section 10 — Contact Us */}
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
          <h2 className="text-white font-bold text-lg tracking-tight mb-3">
            {t("contact_title", "10. Contact Us")}
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed mb-4">
            If you have any questions about this Privacy Policy or how your data is handled, please reach out to us:
          </p>
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#2E2E2E] flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              </div>
              <div>
                <p className="text-xs text-[#6B6B6B] uppercase tracking-wider">Email</p>
                <a href="mailto:busora.app@gmail.com" className="text-white text-sm font-medium hover:text-[#E2231A] transition-colors">busora.app@gmail.com</a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#2E2E2E] flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
              </div>
              <div>
                <p className="text-xs text-[#6B6B6B] uppercase tracking-wider">Phone</p>
                <p className="text-white text-sm font-medium">987654321</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#2E2E2E] flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
              <div>
                <p className="text-xs text-[#6B6B6B] uppercase tracking-wider">Address</p>
                <p className="text-white text-sm font-medium">Rathinam Technical Campus</p>
              </div>
            </div>
          </div>
          <div className="border-t border-[#2E2E2E] my-4" />
          <p className="text-[#6B6B6B] text-xs leading-relaxed text-center">
            This platform was built by students for educational and hackathon demonstration purposes.
          </p>
        </div>

      </section>

      {/* Back Button */}
      <div className="flex justify-center mb-16">
        <button
          onClick={() => window.history.back()}
          className="border border-[#2E2E2E] hover:bg-[#2E2E2E] text-[#A0A0A0] hover:text-white font-medium rounded-lg px-5 py-2.5 text-sm transition-colors flex items-center gap-2"
        >
          <span className="text-lg">←</span> {t('Back', 'Back')}
        </button>
      </div>
      {/* Footer */}
      <div className="mt-auto">
        <Footer />
      </div>
    </div>
  );
}

export default Privacy;
