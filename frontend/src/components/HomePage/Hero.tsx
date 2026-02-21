import React, { useEffect } from "react";
import type { TFunction } from "i18next";
import { Dialog } from '@headlessui/react';
import { X } from 'lucide-react';
import { Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Canvas } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { motion } from "framer-motion";
import { MapPin, Shield, Clock, Award } from "lucide-react";
import { FittedBus } from "../3D/AnimatedBus";
import { useAuth } from "../../contexts/AuthContext";
import { Link } from "react-router-dom";
import { timetableAPI } from '../../lib/api';
import HeroNav from "./publicnav"

// Images for slider section
import bus1 from '../../assets/image1.jpg';
import bus2 from '../../assets/image2.jpeg';
import bus3 from '../../assets/image3.jpg';
import bus4 from '../../assets/image4.jpg';

// Dummy images for slider
const sliderImages = [
  bus1,
  bus2,
  bus3,
  bus4,
];

interface ExperienceJourneySliderProps {
  t: TFunction;
  sliderImages: string[];
}
function ExperienceJourneySlider({ t, sliderImages }: ExperienceJourneySliderProps) {
  const [activeTab, setActiveTab] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTab((prev) => (prev + 1) % sliderImages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [sliderImages.length]);
  return (
    <section className="w-full max-w-5xl mx-auto px-4 mt-16 mb-8">
      <h2 className="text-2xl font-bold text-center text-white mb-2">
        {t('hero.experience_journey_title', 'Experience the Journey')}
      </h2>
      <p className="text-center text-sm text-gray-400 mb-6">
        {t('hero.experience_journey_desc', 'See how Busora transforms your daily commute with real visuals from our platform.')}
      </p>
      <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden border border-dark-border">
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent z-10 pointer-events-none rounded-2xl" />
        <div className="w-full h-full flex transition-transform duration-700" style={{ transform: `translateX(-${activeTab * 100}%)` }}>
          {sliderImages.map((img, idx) => (
            <div
              key={idx}
              className="w-full h-full flex-shrink-0 relative"
              style={{ minWidth: '100%' }}
            >
              <img
                src={img}
                alt={t('hero.experience_journey_slide_alt', 'Transit showcase') + ` ${idx + 1}`}
                className="w-full h-full object-cover object-center"
                draggable={false}
              />
              <div className="absolute bottom-4 left-4 bg-dark/80 rounded-lg px-3 py-1.5 text-white text-sm font-medium max-w-xs">
                {t(`hero.experience_journey_slide_${idx + 1}`, `Real-time bus tracking, safety, and comfort for all commuters.`)}
              </div>
            </div>
          ))}
        </div>
        {/* Carousel Controls */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2 z-20">
          {sliderImages.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setActiveTab(idx)}
              className={`w-2 h-2 rounded-full transition-all ${activeTab === idx ? 'bg-indigo-400 w-5' : 'bg-dark-secondary'}`}
              aria-label={t('hero.experience_journey_slide', 'Go to slide') + ` ${idx + 1}`}
            />
          ))}
        </div>
        <button
          className="absolute left-3 top-1/2 -translate-y-1/2 bg-dark/70 hover:bg-dark-card text-white rounded-full w-8 h-8 flex items-center justify-center z-20 transition-colors"
          onClick={() => setActiveTab((activeTab - 1 + sliderImages.length) % sliderImages.length)}
          aria-label="Previous slide"
        >
          &#8592;
        </button>
        <button
          className="absolute right-3 top-1/2 -translate-y-1/2 bg-dark/70 hover:bg-dark-card text-white rounded-full w-8 h-8 flex items-center justify-center z-20 transition-colors"
          onClick={() => setActiveTab((activeTab + 1) % sliderImages.length)}
          aria-label="Next slide"
        >
          &#8594;
        </button>
      </div>
    </section>
  );
}

// PDF Timetable Section as a reusable component
interface TimetableSectionProps {
  t: TFunction;
  timetablePdfUrl: string;
  setTimetableModalOpen: (open: boolean) => void;
}
function TimetableSection({ t, timetablePdfUrl, setTimetableModalOpen }: TimetableSectionProps) {
  const handleDirectDownload = async () => {
    if (!timetablePdfUrl) return;
    try {
      const res = await fetch(timetablePdfUrl);
      if (!res.ok) throw new Error('File not found');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bus_timetable.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert(t('hero.timetable_not_present', 'Timetable is not present'));
    }
  };
  return (
    <section className="w-full max-w-5xl mx-auto px-4 mt-16 mb-8">
      <div className="bg-dark-card rounded-2xl p-7 flex flex-col items-center border border-dark-border">
        <h2 className="text-xl font-bold text-center text-white mb-1">
          {t('hero.timetable_title', 'Bus Timetable')}
        </h2>
        <p className="text-center text-sm text-gray-400 mb-6">
          {t('hero.timetable_desc', 'Download or preview the latest bus schedule for your route. Stay on time, every time!')}
        </p>
        <div className="w-full flex flex-col sm:flex-row items-center gap-5">
          <div className="flex-shrink-0 flex flex-col items-center">
            <div className="w-24 h-32 bg-dark-secondary rounded-xl flex items-center justify-center border border-dark-border mb-2">
              <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="text-indigo-400">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-xs text-gray-500 font-mono">PDF</span>
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button
              type="button"
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors text-center"
              onClick={handleDirectDownload}
            >
              {t('hero.download_timetable', 'Download Timetable')}
            </button>
            <button
              type="button"
              className="px-5 py-2.5 rounded-lg bg-dark-secondary hover:bg-dark-secondary text-white font-medium text-sm border border-dark-border transition-colors text-center"
              onClick={() => setTimetableModalOpen(true)}
            >
              {t('hero.view_timetable', 'View Timetable')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}



function Hero() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const [modalOpen, setModalOpen] = useState<number | null>(null);
  const [timetableModalOpen, setTimetableModalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [timetableExists, setTimetableExists] = useState<null | boolean>(null);
  const timetablePdfUrl = timetableAPI.getTimetableUrl();

  const isTimetablePresent = timetablePdfUrl && typeof timetablePdfUrl === 'string' && timetablePdfUrl.trim() !== '';

  useEffect(() => {
    if (timetableModalOpen && isTimetablePresent) {
      setTimetableExists(null);
      fetch(timetablePdfUrl, { method: 'HEAD' })
        .then((res) => setTimetableExists(res.ok))
        .catch(() => setTimetableExists(false));
    } else if (!timetableModalOpen) {
      setTimetableExists(null);
    }
  }, [timetableModalOpen, timetablePdfUrl, isTimetablePresent]);

  const handleTimetableDownload = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    if (!isTimetablePresent || timetableExists === false) {
      e.preventDefault();
      setToast(t('hero.timetable_not_present', 'Timetable is not present'));
      setTimeout(() => setToast(""), 2500);
    }
  };

  const features = [
    {
      icon: MapPin,
      title: t('hero.feature_live_tracking', 'Live Bus Tracking'),
      description: t('hero.feature_live_tracking_desc', 'Track buses in real-time, view routes, and get accurate ETAs. Built on top of smart transit APIs.'),
      color: "from-indigo-600 to-cyan-400",
      modal: {
        heading: t('hero.feature_live_tracking_modal_title', 'Live Bus Tracking'),
        content: (
          <>
            <p className="mb-3 text-base text-gray-200">
              Experience the future of public transit with Busora&apos;s live bus tracking. Watch your bus move in real-time on a dynamic map, get instant ETAs, and plan your journey with confidence. Our advanced GPS and smart algorithms ensure you&apos;re always in the know—no more waiting in uncertainty!
            </p>
            <ul className="list-disc list-inside text-sm text-gray-400 mb-2">
              <li>Real-time location updates every few seconds</li>
              <li>Interactive route maps and stop details</li>
              <li>Personalized notifications for your favorite routes</li>
            </ul>
            <div className="mt-2 text-xs text-indigo-400 font-semibold">Your journey, always on track.</div>
          </>
        ),
      },
    },
    {
      icon: Clock,
      title: t('hero.feature_sms_eta', 'Bus Info via SMS'),
      description: t('hero.feature_sms_eta_desc', 'Get bus ETA, current location, and next stop instantly by sending an SMS.'),
      color: "from-green-600 to-indigo-400",
      modal: {
        heading: t('hero.feature_sms_eta_modal_title', 'Bus Info via SMS'),
        content: (
          <>
            <p className="mb-3 text-base text-gray-200">
              No internet? No problem! Get instant bus information by sending a simple SMS. Receive live ETA, current location, and next stop details directly to your phone—anytime, anywhere.
            </p>
            <div className="mb-2">
              <b>{t('hero.feature_sms_eta_number', 'Send SMS to:')}</b> <span className="font-mono text-indigo-400">+16089098335</span>
            </div>
            <div className="mb-2">
              <b>{t('hero.feature_sms_eta_format', 'Format:')}</b> <span className="font-mono bg-dark-secondary px-2 py-1 rounded">BUS101</span>
            </div>
            <div className="text-sm text-gray-400">
              {t('hero.feature_sms_eta_example', 'Example: To get info for bus 101, send')} <span className="font-mono bg-dark-secondary px-2 py-1 rounded">BUS101</span> {t('hero.feature_sms_eta_to', 'to')} <span className="font-mono text-indigo-400">+16089098335</span>.
            </div>
            <div className="mt-2 text-xs text-emerald-600 font-semibold">
              Fast, reliable, and always accessible—even offline.
            </div>
          </>
        ),
      },
    },
    {
      icon: Shield,
      title: t('hero.feature_sos', 'SOS & Safety'),
      description: t('hero.feature_sos_desc', 'Emergency alerts, live sharing with authorities, and in-app support for passenger security.'),
      color: "from-red-500 to-amber-400",
      modal: {
        heading: t('hero.feature_sos_modal_title', 'SOS & Safety'),
        content: (
          <>
            <p className="mb-3 text-base text-gray-200">
              Your safety is our top priority. Instantly alert authorities and share your live location in emergencies with a single tap. Our 24/7 support and rapid response system ensure you're never alone on your journey.
            </p>
            <ul className="list-disc list-inside text-sm text-gray-400 mb-2">
              <li>One-tap SOS button in the app</li>
              <li>Live location sharing with trusted contacts & authorities</li>
              <li>Immediate in-app support and emergency resources</li>
            </ul>
            <div className="mt-2 text-xs text-red-600 font-semibold">Travel with peace of mind, every time.</div>
          </>
        ),
      },
    },
    {
      icon: Clock,
      title: t('hero.feature_eta', 'ETA & Timetable'),
      description: t('hero.feature_eta_desc', 'Get precise Estimated Time of Arrival, live timetable updates, and plan your journey with confidence.'),
      color: "from-emerald-500 to-teal-400",
      modal: {
        heading: t('hero.feature_eta_modal_title', 'ETA & Timetable'),
        content: (
          <>
            <p className="mb-3 text-base text-gray-200">
              Plan smarter with Busora&apos;s AI-powered ETA engine and always up-to-date timetables. Get accurate arrival predictions, live schedule changes, and downloadable PDFs for offline planning.
            </p>
            <ul className="list-disc list-inside text-sm text-gray-400 mb-2">
              <li>AI-driven ETA based on live traffic and analytics</li>
              <li>Instant timetable updates and notifications</li>
              <li>Downloadable PDF schedules for your route</li>
            </ul>
            <div className="mt-2 text-xs text-emerald-700 font-semibold">Never miss your bus again!</div>
          </>
        ),
      },
    },
    {
      icon: Award,
      title: t('hero.feature_rewards', 'Rewards & Community'),
      description: t('hero.feature_rewards_desc', 'Earn points for eco-friendly travel, redeem benefits, and join a safe commuter community.'),
      color: "from-purple-600 to-pink-400",
      modal: {
        heading: t('hero.feature_rewards_modal_title', 'Rewards & Community'),
        content: (
          <>
            <p className="mb-3 text-base text-gray-200">
              Join India&apos;s most vibrant commuter community! Earn points for every eco-friendly ride, unlock exclusive rewards, and connect with fellow travelers. Busora is more than a transit app—it&apos;s a movement for smarter, greener, and safer journeys.
            </p>
            <ul className="list-disc list-inside text-sm text-gray-400 mb-2">
              <li>Points for every ride and green action</li>
              <li>Redeem rewards and special offers</li>
              <li>Community events, safety tips, and more</li>
            </ul>
            <div className="mt-2 text-xs text-purple-700 font-semibold">Ride together. Grow together.</div>
          </>
        ),
      },
    },
  ];



  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-dark">

      {/* Simple subtle background — no random dots, no heavy blurs */}
      <div className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-indigo-950/60 to-transparent flex-shrink-0" />
        <div className="absolute bottom-0 left-0 w-full h-64 bg-gradient-to-t from-dark/80 to-transparent flex-shrink-0" />
      </div>

      {/* Navbar */}
      <div className="absolute top-0 left-0 w-full z-50">
        <HeroNav />
      </div>

      {/* ── MOBILE HERO ── */}
      <div className="block lg:hidden min-h-screen flex flex-col justify-start relative pt-16 pb-24 px-4">

        {/* Main Hero Card */}
        <div className="mt-6 rounded-2xl border border-dark-border bg-dark-card/70 p-6 relative z-10 animate-fade-in-up flex flex-col items-start w-full">
          <span className="text-xs font-mono text-indigo-400 tracking-widest uppercase mb-3">India&apos;s Transit Platform</span>
          <h1 className="text-4xl font-bold leading-tight text-white mb-1">
            {t('hero.brand_title', 'Busora')}
          </h1>
          <span className="text-base font-medium text-indigo-400 block mb-3">
            {t('hero.brand_subtitle', 'Smart, Safe & Rewarding Bus Journeys')}
          </span>
          <p className="text-sm text-gray-400 leading-relaxed max-w-md">
            {t('hero.brand_desc', "Experience India's next-gen transit platform:")}{' '}
            <span className="text-indigo-400 font-medium">{t('hero.brand_live_tracking', 'Live Tracking')}</span>,{' '}
            <span className="text-red-400 font-medium">{t('hero.brand_sos_safety', 'SOS Safety')}</span>,{' '}
            <span className="text-emerald-400 font-medium">{t('hero.brand_smart_analytics', 'Smart Analytics')}</span>,{' '}
            {t('hero.brand_and', 'and')}{' '}
            <span className="text-purple-400 font-medium">{t('hero.brand_rewards', 'Rewards')}</span>.
          </p>
          <div className="flex flex-col gap-3 mt-6 w-full">
            {user ? (
              <Link
                to={user.role === "admin" ? "/admin" : "/dashboard"}
                className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-center text-sm transition-colors"
              >
                {t('hero.cta_dashboard', 'Go to Dashboard')}
              </Link>
            ) : (
              <Link
                to="/login"
                className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-center text-sm transition-colors"
              >
                {t('hero.cta_get_started', 'Get Started Free')}
              </Link>
            )}
          </div>
        </div>

        {/* Features — clean card list */}
        <div className="mt-8 flex flex-col gap-4 w-full">
          {features.map((feature, idx) => (
            <div
              key={idx}
              className="bg-dark-card rounded-xl border border-dark-border p-4 flex items-start gap-4"
            >
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${feature.color} flex items-center justify-center flex-shrink-0`}>
                {feature.icon && React.createElement(feature.icon, { className: "h-5 w-5 text-white flex-shrink-0" })}
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-semibold text-white text-sm block mb-0.5">{feature.title}</span>
                <span className="text-xs text-gray-400 leading-relaxed">{feature.description}</span>
                <button
                  className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                  onClick={() => setModalOpen(idx)}
                >
                  {t('hero.learn_more', 'Learn More')} →
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Timetable for mobile */}
        <div className="block lg:hidden mt-4">
          <TimetableSection t={t} timetablePdfUrl={timetablePdfUrl} setTimetableModalOpen={setTimetableModalOpen} />
        </div>

        {/* Experience the Journey Section */}
        <ExperienceJourneySlider t={t} sliderImages={sliderImages} />

        {/* Desktop timetable card — hidden on mobile */}
        <section className="hidden lg:block w-full max-w-3xl mx-auto mt-16 mb-10 px-2">
          <div className="bg-dark-card rounded-2xl p-8 flex flex-col items-center border border-dark-border animate-fade-in-up">
            <h2 className="text-xl font-bold text-center text-white mb-1">
              {t('hero.timetable_title', 'Bus Timetable')}
            </h2>
            <p className="text-center text-sm text-gray-400 mb-6">
              {t('hero.timetable_desc', 'Download or preview the latest bus schedule for your route. Stay on time, every time!')}
            </p>
            <div className="w-full flex flex-col sm:flex-row items-center gap-5">
              <div className="flex-shrink-0 flex flex-col items-center">
                <div className="w-24 h-32 bg-dark-secondary rounded-xl flex items-center justify-center border border-dark-border mb-2">
                  <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="text-indigo-400">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <span className="text-xs text-gray-500 font-mono">PDF</span>
              </div>
              <div className="flex flex-col gap-3 w-full">
                <button
                  type="button"
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors text-center"
                  onClick={handleTimetableDownload}
                  style={!isTimetablePresent ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                >
                  {t('hero.download_timetable', 'Download Timetable')}
                </button>
                <button
                  className="px-5 py-2.5 rounded-lg bg-dark-secondary hover:bg-dark-secondary text-white font-medium text-sm border border-dark-border transition-colors text-center"
                  onClick={() => setTimetableModalOpen(true)}
                >
                  {t('hero.view_timetable', 'View Timetable')}
                </button>
              </div>

              {/* Timetable Modal */}
              <Dialog open={timetableModalOpen} onClose={() => setTimetableModalOpen(false)} className="fixed z-50 inset-0 flex items-center justify-center">
                <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={() => setTimetableModalOpen(false)} />
                <div className="relative bg-dark rounded-2xl shadow-2xl max-w-md w-full mx-4 z-10 border border-dark-border overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-dark-border">
                    <h3 className="text-lg font-bold text-white">
                      {t('hero.timetable_title', 'Bus Timetable')}
                    </h3>
                    <button
                      className="text-gray-400 hover:text-white transition-colors"
                      onClick={() => setTimetableModalOpen(false)}
                      aria-label={t('hero.close', 'Close')}
                    >
                      <X className="w-5 h-5 flex-shrink-0" />
                    </button>
                  </div>
                  <div className="p-6 flex flex-col items-center">
                    {isTimetablePresent ? (
                      timetableExists === null ? (
                        <div className="text-sm text-gray-400 my-8">{t('hero.timetable_loading', 'Checking for timetable...')}</div>
                      ) : timetableExists ? (
                        <>
                          <iframe src={timetablePdfUrl} title="Timetable PDF" className="w-full h-80 mb-4 rounded border border-dark-border flex-shrink-0" />
                          <button
                            type="button"
                            className="w-full px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors text-center"
                            onClick={async () => {
                              if (!timetablePdfUrl) return;
                              try {
                                const res = await fetch(timetablePdfUrl);
                                if (!res.ok) throw new Error('File not found');
                                const blob = await res.blob();
                                const url = window.URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = 'bus_timetable.pdf';
                                document.body.appendChild(a);
                                a.click();
                                a.remove();
                                window.URL.revokeObjectURL(url);
                              } catch {
                                alert(t('hero.timetable_not_present', 'Timetable is not present'));
                              }
                            }}
                          >
                            {t('hero.download_timetable', 'Download Timetable')}
                          </button>
                        </>
                      ) : (
                        <div className="text-sm text-red-400 font-medium mt-4 mb-2">{t('hero.timetable_not_uploaded', 'Timetable not uploaded yet')}</div>
                      )
                    ) : (
                      <div className="text-sm text-red-400 font-medium mt-4 mb-2">{t('hero.timetable_not_uploaded', 'Timetable not uploaded yet')}</div>
                    )}
                    <button
                      className="mt-3 w-full px-5 py-2.5 rounded-lg bg-dark-secondary hover:bg-dark-secondary text-white font-medium text-sm border border-dark-border transition-colors text-center"
                      onClick={() => setTimetableModalOpen(false)}
                    >
                      {t('hero.close', 'Close')}
                    </button>
                  </div>
                </div>
              </Dialog>

              {/* Toast */}
              {toast && (
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-red-600 text-white px-5 py-2.5 rounded-lg shadow-lg z-[9999] text-sm">
                  {toast}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Floating CTA Button */}
        <div className="fixed bottom-6 left-0 w-full flex justify-center z-50 lg:hidden pointer-events-none">
          <div className="pointer-events-auto">
            <Link
              to={user ? (user.role === "admin" ? "/admin" : "/dashboard") : "/login"}
              className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-full shadow-lg transition-colors text-sm"
            >
              {user ? t('hero.cta_dashboard', 'Go to Dashboard') : t('hero.cta_get_started', 'Get Started Free')}
            </Link>
          </div>
        </div>

        <style>{`
        .animate-fade-in { animation: fadeIn 0.6s both; }
        .animate-fade-in-up { animation: fadeInUp 0.6s both; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px);} to { opacity: 1; transform: none; } }
      `}</style>
      </div>

      {/* ── DESKTOP HERO ── */}
      <div className="hidden lg:block relative max-w-7xl mx-auto px-6 lg:px-8 pt-28 pb-16">
        <div className="grid lg:grid-cols-2 gap-16 items-center relative z-10">

          {/* Left Content */}
          <div className="text-left">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="space-y-5"
            >
              <span className="text-xs font-mono text-indigo-400 tracking-widest uppercase">India&apos;s Next-Gen Transit Platform</span>
              <h1 className="text-6xl lg:text-7xl font-bold leading-none text-white">
                {t('hero.brand_title', 'Busora')}
              </h1>
              <span className="text-xl font-medium text-indigo-400 block">
                {t('hero.brand_subtitle', 'Smart, Safe & Rewarding Bus Journeys')}
              </span>
              <p className="text-base text-gray-400 leading-relaxed max-w-lg">
                {t('hero.brand_desc', "Experience India's next-gen transit platform:")}{' '}
                <span className="text-indigo-400 font-medium">{t('hero.brand_live_tracking', 'Live Tracking')}</span>,{' '}
                <span className="text-red-400 font-medium">{t('hero.brand_sos_safety', 'SOS Safety')}</span>,{' '}
                <span className="text-emerald-400 font-medium">{t('hero.brand_smart_analytics', 'Smart Analytics')}</span>,{' '}
                {t('hero.brand_and', 'and')}{' '}
                <span className="text-purple-400 font-medium">{t('hero.brand_rewards', 'Rewards')}</span>.
              </p>
            </motion.div>

            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="flex gap-4 mt-8"
            >
              {user ? (
                <Link
                  to={user.role === "admin" ? "/admin" : "/dashboard"}
                  className="px-7 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  {t('hero.cta_dashboard', 'Go to Dashboard')}
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="px-7 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-sm transition-colors"
                  >
                    {t('hero.cta_get_started', 'Get Started Free')}
                  </Link>
                  <Link
                    to="/register"
                    className="px-7 py-3 bg-transparent hover:bg-dark-secondary text-gray-200 font-semibold rounded-xl text-sm border border-dark-border transition-colors"
                  >
                    {t('hero.cta_signup', 'Sign Up')}
                  </Link>
                </>
              )}
            </motion.div>
          </div>

          {/* Right 3D Bus */}
          <motion.div className="hidden sm:flex flex-1 w-full h-full items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.4 }}
              className="w-full h-[400px] flex items-center justify-center"
            >
              <Canvas camera={{ position: [28, 28, 28], fov: 75 }}>
                <Suspense fallback={null}>
                  <ambientLight intensity={0.6} />
                  <directionalLight position={[10, 10, 5]} intensity={1} />
                  <FittedBus />
                  <Environment preset="city" />
                </Suspense>
              </Canvas>
            </motion.div>
          </motion.div>
        </div>

        {/* Features Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5 }}
          className="mt-20 bg-dark-card rounded-2xl border border-dark-border overflow-hidden"
        >
          <div className="grid md:grid-cols-5">
            {/* Tabs List */}
            <div className="col-span-2 flex flex-col border-r border-dark-border">
              {features.map((feature, index) => (
                <button
                  key={index}
                  onClick={() => setActiveTab(index)}
                  className={`flex items-center gap-3 px-5 py-4 text-left transition-colors ${activeTab === index
                    ? "bg-dark-secondary/60 border-l-2 border-indigo-500"
                    : "hover:bg-dark-secondary/30 border-l-2 border-transparent"
                    }`}
                >
                  <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${feature.color} flex items-center justify-center flex-shrink-0`}>
                    <feature.icon className="h-5 w-5 text-white flex-shrink-0" />
                  </div>
                  <span className={`text-sm font-medium ${activeTab === index ? 'text-white' : 'text-gray-400'}`}>
                    {feature.title}
                  </span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="col-span-3 p-8">
              <h3 className="text-xl font-bold text-white mb-3">
                {features[activeTab].title}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                {features[activeTab].description}
              </p>
              <ul className="mt-5 space-y-2 text-gray-400 text-sm">
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />{t('hero.feature_cloud_synced', 'Cloud-synced and real-time updates')}</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />{t('hero.feature_smart_city', 'Seamless integration with smart city systems')}</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />{t('hero.feature_scalable', 'Scalable, secure, and commuter-friendly')}</li>
              </ul>
              <div className="mt-6">
                <button
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition-colors"
                  onClick={() => setModalOpen(activeTab)}
                >
                  {t('hero.learn_more', 'Learn More')}
                </button>
              </div>

              {/* Global Feature Modal */}
              <Dialog
                open={modalOpen !== null}
                onClose={() => setModalOpen(null)}
                className="fixed z-50 inset-0 flex items-center justify-center"
              >
                {modalOpen !== null && (
                  <>
                    <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={() => setModalOpen(null)} />
                    <div className="relative bg-dark rounded-2xl shadow-2xl max-w-md w-full mx-4 z-10 border border-dark-border overflow-hidden">
                      <div className={`flex items-center gap-3 px-6 py-5 bg-gradient-to-r ${features[modalOpen].color}`}>
                        <div className="p-2 rounded-lg bg-dark-secondary">
                          {features[modalOpen].icon &&
                            React.createElement(features[modalOpen].icon, { className: "w-[22px] h-[22px] text-white flex-shrink-0" })}
                        </div>
                        <h3 className="text-lg font-bold text-white">
                          {features[modalOpen].modal.heading}
                        </h3>
                        <button
                          className="ml-auto text-white/70 hover:text-white transition-colors"
                          onClick={() => setModalOpen(null)}
                          aria-label={t('hero.close', 'Close')}
                        >
                          <X className="w-5 h-5 flex-shrink-0" />
                        </button>
                      </div>
                      <div className="p-6">
                        <div className="mb-4">
                          {features[modalOpen].modal.content}
                        </div>
                        <button
                          className="w-full px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors text-center"
                          onClick={() => setModalOpen(null)}
                        >
                          {t('hero.close', 'Close')}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </Dialog>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Desktop: Timetable and Image Slider */}
      <section className="hidden lg:flex w-full max-w-5xl mx-auto mt-8 mb-12 px-4 flex-col gap-8">
        <div className="w-full">
          <TimetableSection t={t} timetablePdfUrl={timetablePdfUrl} setTimetableModalOpen={setTimetableModalOpen} />
        </div>
        <div className="w-full">
          <ExperienceJourneySlider t={t} sliderImages={sliderImages} />
        </div>
      </section>


      <footer className="w-full bg-dark text-gray-400 pt-12 pb-6 mt-auto border-t border-dark-border">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Logo + Brand Info */}
          <div className="flex flex-col items-start">
            <img src="/logo.png" alt="Busora Logo" className="h-8 w-auto object-contain flex-shrink-0 mb-2" />
            <h3 className="text-base font-bold text-white mb-2">{t('footer.brand_title', 'Busora')}</h3>
            <p className="text-sm leading-relaxed">
              {t('footer.brand_desc', 'Smart, safe & rewarding bus journeys for the future of public transit. We connect cities and communities efficiently.')}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">{t('footer.quick_links', 'Quick Links')}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/about" className="hover:text-indigo-400 transition-colors">{t('footer.about_us', 'About Us')}</Link></li>
              <li><Link to="/contact" className="hover:text-indigo-400 transition-colors">{t('footer.contact', 'Contact')}</Link></li>
              <li><Link to="/privacy" className="hover:text-indigo-400 transition-colors">{t('footer.privacy_policy', 'Privacy Policy')}</Link></li>
              <li><Link to="/faq" className="hover:text-indigo-400 transition-colors">{t('footer.faq', 'FAQ')}</Link></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">{t('footer.contact', 'Contact')}</h4>
            <ul className="space-y-2 text-sm">
              <li>{t('footer.email', 'Email')}: <a href="mailto:busora.app@gmail.com" className="hover:text-indigo-400 transition-colors">busora.app@gmail.com</a></li>
              <li>{t('footer.phone', 'Phone')}: <a href="tel:+1234567890" className="hover:text-indigo-400 transition-colors">+91 9258728706</a></li>
              <li>{t('footer.address', 'Address')}: Invertis University, Bareilly</li>
            </ul>
          </div>

          {/* Social Media */}
          <div>
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">{t('footer.follow_us', 'Follow Us')}</h4>
            <div className="flex gap-4">
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-400 transition-colors">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 4.557a9.93 9.93 0 01-2.828.775 4.932 4.932 0 002.165-2.724c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.691 8.094 4.066 6.13 1.64 3.161c-.542.929-.855 2.01-.855 3.17 0 2.188 1.115 4.118 2.813 5.254a4.904 4.904 0 01-2.229-.616c-.054 2.281 1.581 4.415 3.949 4.89a4.936 4.936 0 01-2.224.084c.627 1.956 2.444 3.377 4.6 3.417A9.867 9.867 0 010 21.543a13.94 13.94 0 007.548 2.212c9.058 0 14.009-7.513 14.009-14.009 0-.213-.005-.425-.014-.636A10.025 10.025 0 0024 4.557z" />
                </svg>
              </a>
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="hover:text-indigo-400 transition-colors">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M22.675 0h-21.35C.595 0 0 .594 0 1.326v21.348C0 23.406.595 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.464.099 2.797.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.762v2.31h3.587l-.467 3.622h-3.12V24h6.116C23.406 24 24 23.406 24 22.674V1.326C24 .594 23.406 0 22.675 0z" />
                </svg>
              </a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="hover:text-pink-400 transition-colors">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.33 3.608 1.304.975.975 1.242 2.242 1.304 3.608.058 1.266.07 1.645.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.33 2.633-1.304 3.608-.975.975-2.242 1.242-3.608 1.304-1.266.058-1.645.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.33-3.608-1.304-.975-.975-1.242-2.242-1.304-3.608C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.062-1.366.33-2.633 1.304-3.608C4.512 2.495 5.779 2.228 7.145 2.166 8.411 2.108 8.791 2.096 12 2.096m0-2.163C8.736-.067 8.332-.075 7.052.008 5.778.092 4.678.387 3.708 1.357c-.97.97-1.265 2.07-1.35 3.344C2.075 5.668 2.067 6.072 2.067 9.336v5.328c0 3.264.008 3.668.291 4.952.085 1.274.38 2.374 1.35 3.344.97.97 2.07 1.265 3.344 1.35C8.332 23.075 8.736 23.083 12 23.083s3.668-.008 4.952-.291c1.274-.085 2.374-.38 3.344-1.35.97-.97 1.265-2.07 1.35-3.344.283-1.284.291-1.688.291-4.952V9.336c0-3.264-.008-3.668-.291-4.952-.085-1.274-.38-2.374-1.35-3.344-.97-.97-2.07-1.265-3.344-1.35C15.668-.075 15.264-.067 12 0z" />
                  <circle cx="12" cy="12" r="3.2" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-gray-500 mt-10">
          © {new Date().getFullYear()} {t('footer.copyright', 'Busora. All rights reserved.')}
        </div>
      </footer>

    </div>
  );
}
export default Hero;