
import HeroNav from "../components/HomePage/publicnav";
import Footer from "../components/HomePage/publicfooter";
import { useTranslation } from "react-i18next";

function About() {
  const { t, i18n } = useTranslation();
  // Example: locale date formatting
  const today = new Date();
  const formattedDate = today.toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric' });

  // Feature list with translation keys
  const features = [
    {
      icon: "🚌",
      title: t("about_features_liveTracking_title", "Live Tracking"),
      desc: t("about_features_liveTracking_desc", "Track buses in real-time and get accurate ETAs for every stop."),
    },
    {
      icon: "🛡️",
      title: t("about_features_sos_title", "SOS & Safety"),
      desc: t("about_features_sos_desc", "Emergency SOS system with instant location sharing and support."),
    },
    {
      icon: "📊",
      title: t("about_features_analytics_title", "Smart Analytics"),
      desc: t("about_features_analytics_desc", "Personalized trip insights, crowd prediction, and carbon footprint tracking."),
    },
    {
      icon: "🏆",
      title: t("about_features_rewards_title", "Rewards"),
      desc: t("about_features_rewards_desc", "Earn points and badges for sustainable travel choices."),
    },
  ];

  // Set lang attribute for Unicode font support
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
            alt="Smart Transit Logo"
            className="mx-auto mb-6 h-16 w-auto"
          />

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white tracking-tight mb-6">
            {t("about_title", "About YatraOne")}
          </h1>
          <p className="text-base md:text-lg text-[#A0A0A0] leading-relaxed">
            <span className="font-semibold text-[#E2231A]">YatraOne</span> {t("about_hero_desc1", "is a next-generation public transportation platform designed for")}
            <span className="text-green-500 font-semibold">{t("about_hero_safety", "safety")}</span>,
            <span className="text-white font-semibold">{t("about_hero_efficiency", "efficiency")}</span>,
            {t("about_hero_and", "and")}
            <span className="text-[#E2231A] font-semibold">{t("about_hero_sustainability", "sustainability")}</span>.
            <br />
            {t("about_hero_desc2", "With smart technology, we aim to transform everyday commutes into smoother, safer, and more rewarding journeys.")}
          </p>
          <div className="mt-4 text-xs text-[#6B6B6B]">{t("about_today", "Today is")}: {formattedDate}</div>
        </div>
      </section>

      {/* Vision & Mission Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
            <h2 className="text-white font-bold text-2xl tracking-tight mb-4">
              {t("about_vision_title", "Our Vision")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("about_vision_desc", "To redefine public transport by making it accessible, safe, and eco-friendly for millions of daily travelers. We envision a future where smart transit solutions contribute to greener cities and happier communities.")}
            </p>
          </div>
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
            <h2 className="text-white font-bold text-2xl tracking-tight mb-4">
              {t("about_mission_title", "Our Mission")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("about_mission_desc", "To empower commuters with real-time tracking, reliable safety systems, and personalized rewards. Every feature we build is focused on making your journey not just efficient\u0014but rewarding.")}
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h2 className="text-white font-bold text-2xl tracking-tight text-center mb-10">
          {t("about_features_title", "What We Offer")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f, i) => (
            <div
              key={i}
              className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5 flex flex-col items-center text-center hover:border-[#E2231A] transition-colors"
            >
              <div className="w-12 h-12 flex items-center justify-center rounded-lg bg-[#2E2E2E] text-2xl mb-4">
                {f.icon}
              </div>
              <h3 className="text-white font-semibold text-sm mb-2">
                {f.title}
              </h3>
              <p className="text-[#A0A0A0] text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 text-center">
          <h2 className="text-white font-bold text-2xl tracking-tight mb-4">
            {t("about_why_title", "Why Choose YatraOne?")}
          </h2>
          <p className="text-[#A0A0A0] text-sm leading-relaxed max-w-3xl mx-auto">
            {t("about_why_desc", "Unlike traditional transport apps, YatraOne combines safety, rewards, and analytics to create a truly holistic travel experience. From your first ride of the day to the last, our platform ensures peace of mind and a sense of contribution\u0014towards both your personal journey and the planet.")}
          </p>
        </div>
      </section>

      {/* Back Button */}
      <div className="flex justify-center mb-16">
        <button
          onClick={() => window.history.back()}
          className="border border-[#2E2E2E] hover:bg-[#2E2E2E] text-[#A0A0A0] hover:text-white font-medium rounded-lg px-5 py-2.5 text-sm transition-colors flex items-center gap-2"
        >
          <span className="text-lg">←</span> {t("Back", "Back")}
        </button>
      </div>

      {/* Footer */}
      <div className="mt-auto">
        <Footer />
      </div>
    </div>
  );
}

export default About;
