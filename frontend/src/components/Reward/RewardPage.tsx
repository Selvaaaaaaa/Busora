import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import api from '../../lib/api';

const API = import.meta.env.VITE_API_BASE_URL;

const RewardPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [points, setPoints] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api.get(`${API}/users/${user.id}/rewards`).then(res => {
      setPoints(res.data.points || 0);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user]);

  return (
    <div className="min-h-screen flex flex-col bg-dark">
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl w-full mx-auto mt-14 mb-24 bg-dark-card rounded-2xl border border-dark-border p-10 text-center flex flex-col items-center gap-6">
          <div className="w-20 h-20 flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-600/80 to-indigo-600/70 shadow-lg mb-2">
            <span className="material-symbols-rounded text-6xl text-white drop-shadow">★</span>
          </div>
          <h1 className="text-4xl font-extrabold mb-2 text-white tracking-tight">{t('reward.points_title', 'Your Reward Points')}</h1>
          {loading ? (
            <div className="text-2xl text-gray-500 font-semibold">{t('common.loading', 'Loading...')}</div>
          ) : (
            <div className="text-7xl font-extrabold text-emerald-400 mb-2 tracking-tight">{points}</div>
          )}
          <div className="text-lg text-gray-200 mt-2 font-medium">{t('reward.earn_points_hint', 'Earn points by reporting Lost & Found, commenting, or using the app more!')}</div>
          <div className="mt-8 text-base text-gray-500 italic">{t('reward.more_coming_soon', 'More games and rewards coming soon!')}</div>
        </div>
      </div>
    </div>
  );
};

export default RewardPage;
