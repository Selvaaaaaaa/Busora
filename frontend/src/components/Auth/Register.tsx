import React, { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Confetti from 'react-confetti';
import { Mail, Lock, User, Phone, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { authAPI } from '../../lib/api';
import { Toaster, toast } from 'react-hot-toast';
import debounce from 'lodash.debounce';
import Logo from '/logo.png';
import HeroNav from '../HomePage/publicnav';
import TermsModal from '../Common/TermsModal';
import PrivacyModal from '../Common/PrivacyModal';

const Register: React.FC = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeToTerms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [step] = useState(1);
  const [showConfetti, setShowConfetti] = useState(false);
  const [verification, setVerification] = useState<{ email: string; proof: string } | null>(null);
  const otpVerified = verification?.email === formData.email;
  const [showTerms, setShowTerms] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const navigate = useNavigate();
  const { register, user } = useAuth();
  const { sendOtp, verifyOtp } = authAPI;

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  const extractRetrySeconds = (err: any): number => {
    const bodyRetryAfter = Number(err?.response?.data?.retry_after_seconds);
    if (Number.isFinite(bodyRetryAfter) && bodyRetryAfter > 0) return bodyRetryAfter;

    const nestedBodyRetryAfter = Number(err?.response?.data?.detail?.retry_after_seconds);
    if (Number.isFinite(nestedBodyRetryAfter) && nestedBodyRetryAfter > 0) return nestedBodyRetryAfter;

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

  const handleSendOtp = async () => {
    if (isLoading || isSendingOtp) return;
    if (!formData.email) {
      toast.error('Please enter your email first.');
      return;
    }
    if (otpCooldown > 0) {
      toast.error(`Please wait ${otpCooldown} seconds before trying again.`);
      return;
    }

    setIsSendingOtp(true);
    try {
      await sendOtp(formData.email, 'register');
      setVerification(null);
      setOtpSent(true);
      setOtpCooldown(60);
      toast.success(otpSent ? 'OTP resent to your email.' : 'OTP sent to your email.');
    } catch (err: any) {
      if (err?.response?.status === 429) {
        const seconds = extractRetrySeconds(err);
        setOtpCooldown(seconds);
        toast.error(`Please wait ${seconds} seconds before trying again.`);
      } else {
        const backendDetail = err?.response?.data?.detail;
        const backendMsg =
          typeof backendDetail === 'string'
            ? backendDetail
            : backendDetail?.message;
        toast.error(backendMsg || 'Failed to send OTP. Try again.');
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Debounced OTP verify
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedVerifyOtp = useCallback(
    debounce(async (email: string, otpValue: string) => {
      setVerifyingOtp(true);
      try {
        const result = await verifyOtp(email, otpValue, 'register');
        if (!result.registration_proof) throw new Error('Registration proof missing');
        setVerification({ email, proof: result.registration_proof });
        toast.success('OTP verified! Now complete your registration.');
      } catch {
        toast.error('Invalid OTP. Try again.');
      } finally {
        setVerifyingOtp(false);
      }
    }, 500, { leading: true, trailing: false }),
    [verifyOtp]
  );

  const handleOtpVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingOtp) debouncedVerifyOtp(formData.email, otp);
  };

  // Debounced Register
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedRegister = useCallback(
    debounce(async (currentFormData: typeof formData, proof: string | undefined) => {
      if (!proof) {
        toast.error('Please verify your email with OTP first.');
        return;
      }
      if (!currentFormData.firstName || !currentFormData.lastName || !currentFormData.email || !currentFormData.phone || !currentFormData.password) {
        toast.error('Please fill all required fields, including phone number');
        return;
      }
      if (currentFormData.password !== currentFormData.confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }
      // Password policy validation
      const passwordPolicy = (password: string) => {
        if (password.length < 8) return 'Password must be at least 8 characters';
        if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter';
        if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter';
        if (!/[0-9]/.test(password)) return 'Password must contain a number';
        if (!/[!@#$%^&*()_+\-=[\]{};':",.<>/?]/.test(password)) return 'Password must contain a special character';
        return '';
      };
      const policyError = passwordPolicy(currentFormData.password);
      if (policyError) {
        toast.error(policyError);
        return;
      }
      if (!currentFormData.agreeToTerms) {
        toast.error('Please agree to the terms');
        return;
      }
      setIsLoading(true);
      try {
        await register({
          firstName: currentFormData.firstName,
          lastName: currentFormData.lastName,
          email: currentFormData.email,
          phone: currentFormData.phone,
          password: currentFormData.password,
          registration_proof: proof,
        });
        setShowConfetti(true);
        // Small delay lets Firebase auth state propagate before redirect
        setTimeout(() => {
          setShowConfetti(false);
          const freshUser = JSON.parse(localStorage.getItem('user') || 'null');
          navigate(freshUser?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
        }, 500);
      } catch (err: any) {
        // Show backend error detail if available
        const backendMsg = err?.response?.data?.detail || err?.response?.data?.message;
        if (backendMsg) {
          toast.error(backendMsg);
          console.error('Registration failed:', backendMsg);
        } else {
          toast.error('Registration failed. Try again.');
          console.error('Registration failed:', err);
        }
      } finally {
        setIsLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [register, navigate]
  );

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoading) debouncedRegister(formData, otpVerified ? verification?.proof : undefined);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  // Redirect if already logged in
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-dark">
      {/* Navbar */}
      <div className="w-full z-50">
        <HeroNav />
      </div>

      {/* Main Form */}
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <Toaster position="top-center" />
        {showConfetti && <Confetti width={window.innerWidth} height={window.innerHeight} />}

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
            <div className="flex justify-center gap-2 mb-4">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 w-8 rounded-full ${step === s ? 'bg-[#E2231A]' : 'bg-dark-secondary'} transition-all`}
                />
              ))}
            </div>

            <h2 className="text-2xl font-bold text-white">{t('register_title', 'Create your account')}</h2>
            <p className="mt-2 text-sm text-[#A0A0A0]">{t('register_subtitle', 'Join thousands of smart commuters')}</p>
          </div>

          <form onSubmit={handleRegister} className="mt-8 space-y-5">
            {/* Name */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('register_first_name', 'First Name *')}
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4 flex-shrink-0" />
                  <input
                    type="text"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    placeholder={t('register_first_name', 'First Name *')}
                    className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('register_last_name', 'Last Name *')}
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder={t('register_last_name', 'Last Name *')}
                  className={`w-full px-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            {/* Email with Send OTP */}
            <div>
              <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                {t('register_email', 'Email *')}
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4 flex-shrink-0" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder={t('register_email', 'Email *')}
                    className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={otpSent || isLoading}
                  />
                </div>
                <button
                  type="button"
                  className="px-3 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleSendOtp}
                  disabled={isLoading || isSendingOtp || otpCooldown > 0}
                >
                  {isSendingOtp
                    ? t('register_sending_otp', 'Sending...')
                    : otpCooldown > 0
                      ? `Retry in ${otpCooldown}s`
                      : otpSent
                        ? t('register_resend_otp', 'Resend OTP')
                        : t('register_send_otp', 'Send OTP')}
                </button>
              </div>
            </div>

            {/* OTP input (show only if OTP sent and not verified) */}
            {otpSent && !otpVerified && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  className={`w-full px-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${verifyingOtp ? 'opacity-60 cursor-not-allowed' : ''}`}
                  placeholder={t('register_otp_placeholder', 'Enter OTP')}
                  required
                  disabled={verifyingOtp}
                />
                <button
                  type="button"
                  className="px-3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleOtpVerify}
                  disabled={verifyingOtp}
                >
                  {verifyingOtp ? t('register_verifying_otp', 'Verifying...') : t('register_verify_otp', 'Verify OTP')}
                </button>
                <button
                  type="button"
                  className="px-2 py-2.5 bg-dark-secondary hover:bg-dark-secondary text-white rounded-lg text-xs font-semibold transition-colors"
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                    setVerification(null);
                  }}
                  disabled={verifyingOtp}
                >
                  {t('register_change_email', 'Change Email')}
                </button>
              </div>
            )}

            {/* OTP verified message */}
            {otpVerified && (
              <div className="text-emerald-400 text-xs font-semibold">
                {t('register_otp_verified', 'OTP verified! You can now complete registration.')}
              </div>
            )}

            {/* Phone */}
            <div>
              <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                {t('register_phone', 'Phone Number *')}
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4 flex-shrink-0" />
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder={t('register_phone', 'Phone Number *')}
                  className={`w-full pl-10 pr-4 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('register_password', 'Password *')}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4 flex-shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder={t('register_password', 'Password *')}
                    className={`w-full pl-10 pr-10 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] hover:text-white transition-colors"
                    tabIndex={-1}
                    disabled={isLoading}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4 flex-shrink-0" /> : <Eye className="w-4 h-4 flex-shrink-0" />}
                  </button>
                </div>
                {/* Password strength bar */}
                {formData.password && (
                  <div className="mt-2 flex gap-1">
                    {(() => {
                      let strength = 0;
                      if (formData.password.length >= 8) strength++;
                      if (/[A-Z]/.test(formData.password)) strength++;
                      if (/[0-9]/.test(formData.password)) strength++;
                      if (/[!@#$%^&*()_+\-=[\]{};':",.<>/?]/.test(formData.password)) strength++;
                      const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-emerald-500'];
                      return [0, 1, 2, 3].map(i => (
                        <div
                          key={i}
                          className={`h-1 flex-1 rounded-full ${i < strength ? colors[strength - 1] : 'bg-dark-secondary'} transition-colors`}
                        />
                      ));
                    })()}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                  {t('register_confirm_password', 'Confirm Password *')}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-4 h-4" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder={t('register_confirm_password', 'Confirm Password *')}
                    className={`w-full pl-10 pr-10 py-2.5 bg-dark border border-dark-border rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] hover:text-white transition-colors"
                    tabIndex={-1}
                    disabled={isLoading}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4 flex-shrink-0" /> : <Eye className="w-4 h-4 flex-shrink-0" />}
                  </button>
                </div>
                {formData.confirmPassword && formData.confirmPassword !== formData.password && (
                  <p className="text-red-400 text-xs mt-1">{t('register_passwords_mismatch', 'Passwords do not match')}</p>
                )}
                {formData.confirmPassword && formData.confirmPassword === formData.password && (
                  <p className="text-emerald-400 text-xs mt-1">{t('register_passwords_match', 'Passwords match')}</p>
                )}
              </div>
            </div>

            {/* Terms */}
            <div className="flex items-start">
              <input
                type="checkbox"
                name="agreeToTerms"
                checked={formData.agreeToTerms}
                onChange={handleChange}
                className="mt-0.5 w-4 h-4 text-[#E2231A] bg-dark border-dark-border rounded focus:ring-[#E2231A] focus:ring-1"
                required
                disabled={isLoading}
              />
              <p className="ml-3 text-sm text-[#A0A0A0]">
                {t('register_agree_to', 'I agree to the')}{' '}
                <button
                  type="button"
                  className="text-[#E2231A] hover:text-[#CC1F17] underline transition-colors"
                  onClick={() => setShowTerms(true)}
                >
                  {t('Terms of Service', 'Terms')}
                </button>{' '}
                {t('and', 'and')}{' '}
                <button
                  type="button"
                  className="text-[#E2231A] hover:text-[#CC1F17] underline transition-colors"
                  onClick={() => setShowPrivacy(true)}
                >
                  {t('Privacy Policy', 'Privacy Policy')}
                </button>
              </p>
            </div>

            <TermsModal open={showTerms} onClose={() => setShowTerms(false)} />
            <PrivacyModal open={showPrivacy} onClose={() => setShowPrivacy(false)} />

            {/* Register button */}
            <motion.button
              type="submit"
              disabled={!otpVerified || isLoading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="w-full bg-[#E2231A] hover:bg-[#CC1F17] text-white py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              aria-busy={isLoading}
            >
              {isLoading ? t('register_registering', 'Registering...') : t('register_register', 'Register')}
            </motion.button>
          </form>

          {/* Sign in Link */}
          <div className="mt-6 text-center space-y-2">
            <p className="text-sm text-[#A0A0A0]">
              {t('register_already_have_account', 'Already have an account?')}{' '}
              <Link to="/login" className="text-[#E2231A] hover:text-[#CC1F17] font-semibold transition-colors">{t('register_sign_in', 'Sign in')}</Link>
            </p>
            <p className="text-sm text-[#A0A0A0]">
              {t('register_forgot_password', 'Forgot your password?')}{' '}
              <Link to="/reset-password" className="text-[#E2231A] hover:text-[#CC1F17] font-semibold transition-colors">{t('register_reset_password', 'Reset password')}</Link>
            </p>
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

export default Register;
