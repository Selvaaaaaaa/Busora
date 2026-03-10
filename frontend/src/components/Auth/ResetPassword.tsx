import React, { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { authAPI } from '../../lib/api';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Logo from '/logo.png';
import HeroNav from '../HomePage/publicnav';
import { Toaster, toast } from 'react-hot-toast';
import debounce from 'lodash.debounce';
import { Mail, Lock, Key } from 'lucide-react';

const ResetPassword: React.FC = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [_success, setSuccess] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  const extractRetrySeconds = (err: any): number => {
    const retryAfterHeader = err?.response?.headers?.['retry-after'];
    const retryAfter = Number(retryAfterHeader);
    if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter;

    const detail = err?.response?.data?.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : typeof detail?.message === 'string'
          ? detail.message
          : '';
    const match = message.match(/wait\s+(\d+)s/i);
    if (match?.[1]) return Number(match[1]);
    return 60;
  };

  // Debounced OTP send
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSendOtp = useCallback(
    debounce(async (currentEmail: string) => {
      if (otpCooldown > 0) {
        toast.error(`Please wait ${otpCooldown}s before requesting a new OTP.`);
        return;
      }
      setLoading(true);
      setSuccess('');
      try {
        await authAPI.sendOtp(currentEmail, 'forgot_password');
        setStep('otp');
        setOtpCooldown(60);
        toast.success('OTP sent to your email.');
      } catch (err: any) {
        if (err?.response?.status === 429) {
          const seconds = extractRetrySeconds(err);
          setOtpCooldown(seconds);
        }
        let msg = 'Failed to send OTP';
        const detail = err.response?.data?.detail;
        if (typeof detail === 'object' && detail?.message) {
          msg = detail.message;
        } else if (typeof detail === 'string') {
          msg = detail;
        } else if (err.response?.data?.message) {
          msg = err.response.data.message;
        } else if (err.message) {
          msg = err.message;
        }
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [otpCooldown]
  );

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) debouncedSendOtp(email);
  };

  // Debounced password reset
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedResetPassword = useCallback(
    debounce(async (currentEmail: string, currentOtp: string, currentNewPassword: string) => {
      setLoading(true);
      setSuccess('');
      // Password policy validation
      const passwordPolicy = (password: string) => {
        if (password.length < 8) return 'Password must be at least 8 characters';
        if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter';
        if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter';
        if (!/[0-9]/.test(password)) return 'Password must contain a number';
        if (!/[!@#$%^&*()_+\-=[\]{};':",.<>/?]/.test(password)) return 'Password must contain a special character';
        return '';
      };
      const policyError = passwordPolicy(currentNewPassword);
      if (policyError) {
        toast.error(policyError);
        setLoading(false);
        return;
      }
      try {
        await authAPI.resetPassword(currentEmail, currentOtp, currentNewPassword);
        setSuccess('Password reset successful! Redirecting to login...');
        toast.success('Password reset successful! Redirecting...');
        setTimeout(() => navigate('/login'), 2000);
      } catch (err: any) {
        let msg = 'Failed to reset password';
        const detail = err.response?.data?.detail;
        if (typeof detail === 'object' && detail?.message) {
          msg = detail.message;
        } else if (typeof detail === 'string') {
          msg = detail;
        } else if (err.response?.data?.message) {
          msg = err.response.data.message;
        } else if (err.message) {
          msg = err.message;
        }
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [navigate]
  );

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) debouncedResetPassword(email, otp, newPassword);
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark">
      {/* Navbar */}
      <div className="w-full z-50">
        <HeroNav />
      </div>

      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <Toaster position="top-center" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-md w-full bg-dark-card border border-dark-border rounded-2xl shadow-lg p-8"
        >
          <div className="text-center">
            <Link to="/" className="inline-flex items-center justify-center mb-8">
              <img src={Logo} alt="Busora Logo" className="h-16 w-auto object-contain scale-[2.5]" />
            </Link>

            {/* Step Indicator */}
            <div className="flex items-center justify-center gap-0 mb-6">
              {/* Step 1 dot */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${step === 'email' ? 'bg-[#E2231A] text-white' : 'bg-dark-secondary text-[#A0A0A0]'} transition-colors`}>
                1
              </div>
              {/* Connector line */}
              <div className="w-12 h-px bg-dark-secondary" />
              {/* Step 2 dot */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${step === 'otp' ? 'bg-[#E2231A] text-white' : 'bg-dark-secondary text-[#A0A0A0]'} transition-colors`}>
                2
              </div>
            </div>

            <h2 className="text-2xl font-bold text-white">{t('reset_title', 'Reset Password')}</h2>
            <p className="mt-2 text-sm text-[#A0A0A0] max-w-xs mx-auto">{t('reset_subtitle', 'Enter your email to receive an OTP and reset your password.')}</p>
          </div>

          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="mt-8 space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('reset_email', 'Email *')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={t('reset_email', 'Email *')}
                    className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              <motion.button
                type="submit"
                disabled={loading || otpCooldown > 0}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-[#E2231A] hover:bg-[#CC1F17] text-white py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading
                  ? t('reset_sending_otp', 'Sending OTP...')
                  : otpCooldown > 0
                    ? `Retry in ${otpCooldown}s`
                    : t('reset_send_otp', 'Send OTP')}
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="mt-8 space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('reset_otp', 'OTP *')}
                </label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4" />
                  <input
                    type="text"
                    value={otp}
                    onChange={e => setOtp(e.target.value)}
                    placeholder={t('reset_otp', 'OTP *')}
                    maxLength={6}
                    className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('reset_new_password', 'New Password *')}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder={t('reset_new_password', 'New Password *')}
                    className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-[#E2231A] hover:bg-[#CC1F17] text-white py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-busy={loading}
              >
                {loading ? t('reset_resetting', 'Resetting...') : t('reset_reset_password', 'Reset Password')}
              </motion.button>
            </form>
          )}

          {/* Back to Login */}
          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/login')}
              className="text-sm text-[#E2231A] hover:text-[#CC1F17] transition-colors inline-flex items-center gap-1"
            >
              &larr; {t('reset_back_to_login', 'Back to Login')}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="w-full bg-dark text-[#A0A0A0] py-6 mt-auto border-t border-dark-border">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="text-xs text-[#6B6B6B]">© {new Date().getFullYear()} Busora. All rights reserved.</span>
          <div className="flex gap-6 text-sm">
            <Link to="/about" className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors">{t('About Us', 'About')}</Link>
            <Link to="/contact" className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors">{t('Contact Us', 'Contact')}</Link>
            <Link to="/privacy" className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors">{t('Privacy Policy', 'Privacy')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ResetPassword;
