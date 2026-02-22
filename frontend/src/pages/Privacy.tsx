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
            alt="Smart Transit Logo"
            className="mx-auto mb-6 h-16 w-auto"
          />

          <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
            {t("privacy_title", "Privacy Policy")}
          </h1>
          <p className="text-base md:text-lg text-[#A0A0A0] leading-relaxed">
            {t("privacy_intro", { app: "YatraOne" })}
          </p>
        </div>
      </section>

      {/* Content Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex justify-center">
        <div className="max-w-3xl w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 space-y-8">
          {/* Introduction */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("privacy_intro_title", "Introduction")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("privacy_intro_content")}
            </p>
          </div>

          {/* Data Collection */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("privacy_what_we_collect_title", "What We Collect")}
            </h2>
            <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
              <li>
                <span className="font-semibold text-[#E2231A]">
                  {t("privacy_location", "Location Data")}
                </span>{" "}
                {t("privacy_location_desc")}
              </li>
              <li>
                <span className="font-semibold text-[#E2231A]">
                  {t("privacy_personal_info", "Personal Information")}
                </span>{" "}
                {t("privacy_personal_info_desc")}
              </li>
              <li>
                <span className="font-semibold text-[#E2231A]">
                  {t("privacy_analytics", "Analytics Data")}
                </span>{" "}
                {t("privacy_analytics_desc")}
              </li>
              <li>
                <span className="font-semibold text-[#E2231A]">
                  {t("privacy_device_info", "Device Information")}
                </span>{" "}
                {t("privacy_device_info_desc")}
              </li>
            </ul>
          </div>

          {/* Data Usage */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("privacy_how_we_use_title", "How We Use Data")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("privacy_how_we_use_intro")}
            </p>
            <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed mt-2">
              <li>{t("privacy_use_tracking")}</li>
              <li>{t("privacy_use_sos")}</li>
              <li>{t("privacy_use_personalize")}</li>
              <li>{t("privacy_use_improve")}</li>
            </ul>
          </div>

          {/* Security */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("privacy_security_title", "Security")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("privacy_security_content")}
            </p>
          </div>

          {/* User Rights */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("privacy_rights_title", "Your Rights")}
            </h2>
            <ul className="list-disc pl-6 space-y-2 text-[#A0A0A0] text-sm leading-relaxed">
              <li>{t("privacy_rights_access")}</li>
              <li>{t("privacy_rights_correction")}</li>
              <li>{t("privacy_rights_deletion")}</li>
              <li>{t("privacy_rights_optout")}</li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h2 className="text-white font-bold text-lg tracking-tight mb-3">
              {t("contact_title", "Contact Us")}
            </h2>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              {t("privacy_contact", { email: "privacy@yatraone.com" })}
            </p>
          </div>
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
