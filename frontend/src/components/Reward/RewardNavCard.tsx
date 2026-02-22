
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const RewardNavCard: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="relative overflow-hidden rounded-3xl group">
      <div className="relative z-10 bg-dark-card border border-dark-border rounded-2xl p-8 flex flex-col items-center gap-4 hover:scale-[1.04] transition-transform duration-200">
        <div className="w-20 h-20 flex items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-pink-500 shadow-xl mb-2 border-4 border-dark">
          <span className="material-symbols-rounded text-6xl text-yellow-100 drop-shadow-lg">stars</span>
        </div>
        <div className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-tr from-yellow-300 via-yellow-400 to-pink-300 mb-1 tracking-tight">{t('reward.card_title', 'Rewards')}</div>
        <div className="text-lg font-semibold text-amber-300 mb-2">{t('reward.card_subtitle', 'Earn & Redeem Points')}</div>
        <p className="text-[#A0A0A0] text-base mb-2 text-center max-w-xs font-medium">{t('reward.card_hint', 'Check your points and earn more by using the app!')}</p>
        <Link to="/rewards" className="px-8 py-3 bg-gradient-to-r from-amber-500 via-amber-400 to-pink-500 text-white rounded-full shadow-xl hover:from-amber-600 hover:to-pink-600 transition font-bold text-lg mt-2 ring-2 ring-amber-600/40">
          {t('reward.card_cta', 'View Rewards')}
        </Link>
      </div>
    </div>
  );
};

export default RewardNavCard;
