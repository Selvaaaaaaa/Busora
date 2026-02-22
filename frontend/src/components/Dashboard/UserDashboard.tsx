import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, FileText, Send, Camera } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  MapPin,
  MessageSquare,
  Package,
  Bus,
  TrendingUp,
  Star,
  Target,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { userDashboardAnalyticsAPI } from '../../lib/api';
import { sosAPI } from '../../lib/api';
import { Link } from 'react-router-dom';

const getInitial = (user: any): string => {
  if (user?.displayName) return user.displayName.charAt(0).toUpperCase();
  if (user?.name) return user.name.charAt(0).toUpperCase();
  if (user?.firstName) return user.firstName.charAt(0).toUpperCase();
  if (user?.email) return user.email.charAt(0).toUpperCase();
  if (user?.role === 'admin') return 'A';
  return 'U';
};

const UserDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // SOS & Incident Report state
  const [showSOS, setShowSOS] = useState(false);
  const [sosMessage, setSOSMessage] = useState('');
  const [sosSending, setSOSSending] = useState(false);
  const [sosSent, setSOSSent] = useState(false);

  const [showIncident, setShowIncident] = useState(false);
  const [incidentType, setIncidentType] = useState('');
  const [incidentDesc, setIncidentDesc] = useState('');
  const [incidentPhoto, setIncidentPhoto] = useState<File | null>(null);
  const [incidentSending, setIncidentSending] = useState(false);
  const [incidentSent, setIncidentSent] = useState(false);

  const fetchDashboardData = async () => {
    if (!user) return;
    try {
      const analyticsData = await userDashboardAnalyticsAPI.getAnalytics();
      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    // eslint-disable-next-line
  }, [user]);

  const quickActions = [
    {
      icon: MapPin,
      title: 'Track Buses',
      description: 'Real-time bus locations',
      path: '/tracking',
      iconColor: 'text-[#E2231A]',
    },
    {
      icon: MessageSquare,
      title: 'Give Feedback',
      description: 'Share your experience',
      path: '/feedback',
      iconColor: 'text-green-500',
    },
    {
      icon: Package,
      title: 'Lost & Found',
      description: 'Report or find items',
      path: '/lost-found',
      iconColor: 'text-orange-500',
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] font-sans flex items-center justify-center">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 border-2 border-[#2E2E2E] border-t-[#E2231A] rounded-full animate-spin"></div>
          <span className="text-[#A0A0A0] text-sm leading-relaxed">{t('Loading dashboard...')}</span>
        </div>
      </div>
    );
  }

  // Calculate points change and level progress
  let pointsChange = null;
  let percentToNextLevel = null;
  if (analytics) {
    // Example: analytics.last_month_points, analytics.points
    if (typeof analytics.last_month_points === 'number' && typeof analytics.points === 'number') {
      const diff = analytics.points - analytics.last_month_points;
      if (analytics.last_month_points > 0) {
        pointsChange = ((diff / analytics.last_month_points) * 100).toFixed(1);
      } else if (analytics.points > 0) {
        pointsChange = '100';
      } else {
        pointsChange = '0';
      }
    }
    if (typeof analytics.level_progress === 'number') {
      percentToNextLevel = Math.round(analytics.level_progress * 100);
    }
  }

  return (
    <div className="min-h-screen bg-[#0D0D0D] font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <div className="fixed z-50 bottom-8 right-8 flex flex-col gap-6 items-end">
          {/* SOS Button */}
          <button
            onClick={() => setShowSOS(true)}
            className="w-14 h-14 flex items-center justify-center rounded-xl bg-redbus hover:opacity-90 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-redbus relative group"
            title={t('Send SOS')}
          >
            <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          </button>
          {/* Incident Report Button */}
          <button
            onClick={() => setShowIncident(true)}
            className="w-14 h-14 flex items-center justify-center rounded-xl bg-orange-500 hover:bg-orange-600 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 relative group"
            title={t('Report Incident')}
          >
            <FileText className="w-6 h-6 flex-shrink-0" />
          </button>
        </div>

        {/* SOS Modal */}
        {showSOS && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
            <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-2xl p-8 w-full max-w-md relative max-h-[90vh] overflow-y-auto">
              <button onClick={() => setShowSOS(false)} className="absolute top-3 right-3 text-[#6B6B6B] hover:text-white transition-colors">✕</button>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-[#E2231A] tracking-tight"><AlertTriangle /> {t('Send SOS')}</h2>
              {sosSent ? (
                <div className="text-green-500 font-semibold text-center py-8">{t('SOS sent successfully!')}</div>
              ) : (
                <form
                  onSubmit={async e => {
                    e.preventDefault();
                    setSOSSending(true);
                    if (!user) return;
                    try {
                      await sosAPI.sendSOS({ user_id: user.id, message: sosMessage });
                      setSOSSending(false);
                      setSOSSent(true);
                      setTimeout(() => { setShowSOS(false); setSOSSent(false); setSOSMessage(''); }, 1500);
                    } catch {
                      setSOSSending(false);
                      alert(t('Failed to send SOS. Please try again.'));
                    }
                  }}
                  className="space-y-4"
                >
                  <textarea
                    className="w-full bg-[#0D0D0D] border border-[#2E2E2E] rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] resize-none transition-colors"
                    rows={4}
                    placeholder={t('Describe your emergency (optional)')}
                    value={sosMessage}
                    onChange={e => setSOSMessage(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-redbus hover:opacity-90 text-white rounded-lg font-semibold text-base disabled:opacity-60"
                    disabled={sosSending}
                  >
                    <Send className="w-4 h-4 flex-shrink-0" /> {sosSending ? t('Sending...') : t('Send SOS')}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Incident Report Modal */}
        {showIncident && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
            <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-2xl p-8 w-full max-w-md relative max-h-[90vh] overflow-y-auto">
              <button onClick={() => setShowIncident(false)} className="absolute top-3 right-3 text-[#6B6B6B] hover:text-white transition-colors">✕</button>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-orange-500 tracking-tight"><FileText /> {t('Report Incident')}</h2>
              {incidentSent ? (
                <div className="text-green-500 font-semibold text-center py-8">{t('Incident reported successfully!')}</div>
              ) : (
                <form
                  onSubmit={async e => {
                    e.preventDefault();
                    setIncidentSending(true);
                    if (!user) return;
                    try {
                      const formData = new FormData();
                      formData.append('user_id', user.id);
                      formData.append('type', incidentType);
                      formData.append('description', incidentDesc);
                      if (incidentPhoto) formData.append('photo', incidentPhoto);
                      await sosAPI.sendIncident(formData);
                      setIncidentSending(false);
                      setIncidentSent(true);
                      // Show toast for success
                      import('react-hot-toast').then(({ toast }) => toast.success(t('Incident reported successfully!')));
                      setTimeout(() => {
                        setShowIncident(false);
                        setIncidentSent(false);
                        setIncidentType('');
                        setIncidentDesc('');
                        setIncidentPhoto(null);
                      }, 1500);
                    } catch {
                      setIncidentSending(false);
                      import('react-hot-toast').then(({ toast }) => toast.error(t('Failed to report incident. Please try again.')));
                    }
                  }}
                  className="space-y-4"
                >
                  <select
                    className="w-full bg-[#0D0D0D] border border-[#2E2E2E] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors"
                    value={incidentType}
                    onChange={e => setIncidentType(e.target.value)}
                    required
                  >
                    <option value="">{t('Select Incident Type')}</option>
                    <option value="harassment">{t('Harassment')}</option>
                    <option value="theft">{t('Theft')}</option>
                    <option value="accident">{t('Accident')}</option>
                    <option value="medical">{t('Medical Emergency')}</option>
                    <option value="other">{t('Other')}</option>
                  </select>
                  <textarea
                    className="w-full bg-[#0D0D0D] border border-[#2E2E2E] rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] resize-none transition-colors"
                    rows={4}
                    placeholder={t('Describe the incident...')}
                    value={incidentDesc}
                    onChange={e => setIncidentDesc(e.target.value)}
                    required
                  />
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Camera className="w-5 h-5 text-[#6B6B6B]" />
                    <span className="text-[#A0A0A0] text-sm">{t('Attach Photo (optional)')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => setIncidentPhoto(e.target.files?.[0] || null)}
                    />
                  </label>
                  {incidentPhoto && (
                    <div className="text-xs text-[#6B6B6B] mt-1">{incidentPhoto.name}</div>
                  )}
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-lg px-5 py-2.5 text-sm transition-colors disabled:opacity-60"
                    disabled={incidentSending}
                  >
                    <Send className="w-4 h-4 flex-shrink-0" /> {incidentSending ? t('Reporting...') : t('Report Incident')}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
        {/* Welcome Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 flex flex-col sm:flex-row items-center gap-4"
        >
          <div className="flex items-center gap-4 flex-1">
            {user?.photoUrl || user?.avatar ? (
              <img
                src={user?.photoUrl || user?.avatar}
                alt={user?.firstName || 'User'}
                className="rounded-full border-2 border-dark-border h-12 w-12 object-cover flex-shrink-0"
              />
            ) : (
              <div className="rounded-full border-2 border-dark-border h-12 w-12 bg-redbus flex items-center justify-center flex-shrink-0 text-white font-bold text-lg">
                {getInitial(user)}
              </div>
            )}
            <div>
              <h1 className="text-white font-bold text-xl tracking-tight">
                {t('Welcome back, {{name}}! 👋', { name: user?.firstName })}
              </h1>
              <p className="text-[#A0A0A0] text-sm leading-relaxed">
                {t("Here's what's happening with your Smart Bus experience today.")}
              </p>
            </div>
          </div>
          <span className="bg-[#E2231A]/10 text-[#E2231A] border border-[#E2231A]/20 rounded-full px-3 py-1 text-xs font-medium">
            {user?.role ?? 'User'}
          </span>
        </motion.div>

        {/* Stats Cards (from backend analytics) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {/* Stat Card - Total Points */}
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-[#2E2E2E] flex items-center justify-center">
                <Star className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
              </div>
            </div>
            <p className="text-[#6B6B6B] text-xs font-medium uppercase tracking-widest mt-3">{t('Total Points')}</p>
            <p className="text-white font-bold text-2xl tabular-nums mt-1">{analytics?.points ?? 0}</p>
            <div className="mt-2 flex items-center text-xs">
              <TrendingUp className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
              <span className={Number(pointsChange) >= 0 ? 'text-green-500 text-xs font-medium' : 'text-[#E2231A] text-xs font-medium'}>
                {pointsChange !== null
                  ? t('{{val}}% from last month', { val: pointsChange })
                  : t('No data for last month')}
              </span>
            </div>
          </div>
          {/* Stat Card - Current Level */}
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-[#2E2E2E] flex items-center justify-center">
                <Target className="w-5 h-5 text-green-500 flex-shrink-0" />
              </div>
            </div>
            <p className="text-[#6B6B6B] text-xs font-medium uppercase tracking-widest mt-3">{t('Current Level')}</p>
            <p className="text-white font-bold text-2xl tabular-nums mt-1">{analytics?.level ?? 1}</p>
            <div className="mt-3">
              <div className="w-full bg-[#2E2E2E] rounded-full h-1.5">
                <div
                  className="bg-[#E2231A] h-1.5 rounded-full transition-all"
                  style={{ width: `${percentToNextLevel ?? 0}%` }}
                ></div>
              </div>
              <p className="text-[#6B6B6B] text-xs mt-2">
                {percentToNextLevel !== null
                  ? t('{{val}}% to next level', { val: percentToNextLevel })
                  : t('No progress data')}
              </p>
            </div>
          </div>
          {/* Stat Card - Active Buses */}
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-[#2E2E2E] flex items-center justify-center">
                <Bus className="w-5 h-5 text-orange-500 flex-shrink-0" />
              </div>
            </div>
            <p className="text-[#6B6B6B] text-xs font-medium uppercase tracking-widest mt-3">{t('Active Buses')}</p>
            <p className="text-white font-bold text-2xl tabular-nums mt-1">
              {analytics?.active_buses ?? 0}
            </p>
            <p className="text-[#6B6B6B] text-xs mt-2">
              {t('Out of {{count}} total buses', { count: analytics?.total_buses ?? 0 })}
            </p>
          </div>
          {/* Stat Card - Achievements */}
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-lg bg-[#2E2E2E] flex items-center justify-center">
                <Star className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
              </div>
            </div>
            <p className="text-[#6B6B6B] text-xs font-medium uppercase tracking-widest mt-3">{t('Achievements')}</p>
            <p className="text-white font-bold text-2xl tabular-nums mt-1">
              {analytics?.completed_achievements ?? 0}
            </p>
            <p className="text-[#6B6B6B] text-xs mt-2">
              {t('Out of {{count}} total', { count: analytics?.total_achievements ?? 0 })}
            </p>
          </div>
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <h2 className="text-white font-bold text-lg tracking-tight mb-4">{t('Quick Actions')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <Link
                  key={index}
                  to={action.path}
                  className="group"
                >
                  <div
                    className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-5 hover:border-[#E2231A] transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#2E2E2E] flex items-center justify-center">
                      <Icon className={`w-5 h-5 flex-shrink-0 ${action.iconColor}`} />
                    </div>
                    <h3 className="text-white font-semibold text-sm mt-3">
                      {t(action.title)}
                    </h3>
                    <p className="text-[#6B6B6B] text-xs mt-1 leading-relaxed">
                      {t(action.description)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </motion.div>

        {/* Content Grid removed as per user request */}
      </div>
    </div>
  );
};

export default UserDashboard;