
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const RewardNavCard: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="relative overflow-hidden rounded-3xl group">
      {/* Animated glassy gradient background */}
      <div className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-[120%] h-40 bg-gradient-to-r from-amber-900/20 via-slate-800/10 to-amber-900/20 blur-2xl rounded-full"></div>
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full opacity-30 animate-pulse"
            style={{
              width: `${16 + Math.random() * 18}px`,
              height: `${16 + Math.random() * 18}px`,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              background: `radial-gradient(circle at 50% 50%, #fff7, #fff0 70%)`,
              filter: 'blur(1.5px)',
              animationDelay: `${Math.random() * 2}s`,
            }}
          />
        ))}
      </div>
      <div className="relative z-10 bg-slate-800/90 backdrop-blur-xl border border-slate-700 rounded-2xl p-8 flex flex-col items-center gap-4 hover:scale-[1.04] transition-transform duration-200">
        <div className="w-20 h-20 flex items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-pink-500 shadow-xl mb-2 border-4 border-slate-900">
          <span className="material-symbols-rounded text-6xl text-yellow-100 drop-shadow-lg">stars</span>
        </div>
        <div className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-tr from-yellow-500 via-amber-500 to-pink-500 dark:from-yellow-300 dark:via-yellow-400 dark:to-pink-300 mb-1 tracking-tight drop-shadow">{t('reward.card_title', 'Rewards')}</div>
        <div className="text-lg font-semibold text-amber-300 mb-2">{t('reward.card_subtitle', 'Earn & Redeem Points')}</div>
        <p className="text-slate-400 text-base mb-2 text-center max-w-xs font-medium">{t('reward.card_hint', 'Check your points and earn more by using the app!')}</p>
        <Link to="/rewards" className="px-8 py-3 bg-gradient-to-r from-amber-500 via-amber-400 to-pink-500 text-white rounded-full shadow-xl hover:from-amber-600 hover:to-pink-600 transition font-bold text-lg mt-2 ring-2 ring-amber-600/40">
          {t('reward.card_cta', 'View Rewards')}
        </Link>
      </div>
    </div>
  );
};

export default RewardNavCard;
