import HeroNav from "../components/HomePage/publicnav";
import Footer from "../components/HomePage/publicfooter";
import { useTranslation } from "react-i18next";

const FAQS = [
  {
    q: "faq_q1",
    a: "faq_a1"
  },
  {
    q: "faq_q2",
    a: "faq_a2"
  },
  {
    q: "faq_q3",
    a: "faq_a3"
  },
  {
    q: "faq_q4",
    a: "faq_a4"
  },
  {
    q: "faq_q5",
    a: "faq_a5"
  }
];

function FAQ() {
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
            alt="Smart Transit Logo"
            className="mx-auto mb-6 h-16 w-auto"
          />
          <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-6">
            {t("faq_title", "Frequently Asked Questions")}
          </h1>
          <p className="text-base md:text-lg text-[#A0A0A0] leading-relaxed">
            {t("faq_intro", "Find answers to common questions about YatraOne, our features, and how to get the most out of your smart transit experience.")}
          </p>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-3xl mx-auto space-y-4">
          {FAQS.map((faq, i) => (
            <div key={i} className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6">
              <h2 className="text-base md:text-lg font-semibold text-white mb-2 flex items-center gap-2">
                <span className="inline-block bg-[#E2231A]/10 text-[#E2231A] border border-[#E2231A]/20 rounded-full px-2.5 py-0.5 text-xs font-medium mr-2">Q{i + 1}</span>
                {t(faq.q)}
              </h2>
              <p className="text-[#A0A0A0] text-sm leading-relaxed pl-10">
                {t(faq.a)}
              </p>
            </div>
          ))}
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

export default FAQ;
