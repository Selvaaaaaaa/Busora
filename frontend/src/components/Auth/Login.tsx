import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Mail, Lock, ArrowRight } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import debounce from 'lodash.debounce';
import Confetti from 'react-confetti';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import Logo from '/logo.png';
import HeroNav from '../HomePage/publicnav';


// Advanced email regex (RFC 5322 Official Standard)
const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').regex(emailRegex, 'Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

function LoginForm() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [challengeEmail, setChallengeEmail] = useState<string>();
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isValid, dirtyFields, submitCount },
    watch,
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onChange',
    reValidateMode: 'onChange',
    shouldFocusError: false,
    criteriaMode: 'all',
  });

  // Watch fields for live validation
  const emailValue = watch('email');
  const passwordValue = watch('password');


  // Debounced submit handler
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedLogin = useCallback(
    debounce(async (data: LoginForm, secondFactor?: string) => {
      setIsLoading(true);
      try {
        await login(data.email, data.password, secondFactor);
        setShowConfetti(true);
        // Small delay lets Firebase auth state propagate before redirect
        setTimeout(() => {
          setShowConfetti(false);
          const freshUser = JSON.parse(localStorage.getItem('user') || 'null');
          navigate(freshUser?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
        }, 1500);
      } catch (err: any) {
        if (err?.response?.status === 428) {
          setChallengeEmail(data.email);
          setCode('');
          return;
        }
        let msg = 'Login failed!';
        if (err?.response?.data?.detail) msg = err.response.data.detail;
        else if (err?.response?.data?.message) msg = err.response.data.message;
        else if (err?.message) msg = err.message;
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [login, navigate]
  );

  const onSubmit = (data: LoginForm) => {
    if (challengeEmail === data.email && !/^\d{6}$/.test(code)) {
      toast.error('Enter the six-digit sign-in code.');
      return;
    }
    if (!isLoading) debouncedLogin(data, challengeEmail === data.email ? code : undefined);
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

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <Toaster position="top-center" />
        {showConfetti && (
          <Confetti width={window.innerWidth} height={window.innerHeight} />
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-md w-full bg-dark-card border border-dark-border rounded-2xl shadow-lg p-8"
        >
          <div className="text-center">
            <Link to="/" className="inline-flex items-center justify-center mb-8">
              <img
                src={Logo}
                alt="Busora Logo"
                className="h-16 w-auto object-contain scale-[2.5]"
              />
            </Link>

            {/* Step Indicator */}
            <div className="flex justify-center gap-2 mb-4">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 w-8 rounded-full ${s === 1 ? 'bg-[#E2231A]' : 'bg-dark-secondary'
                    } transition-all`}
                />
              ))}
            </div>

            <h2 className="text-2xl font-bold text-white">{t('login_title', 'Welcome back')}</h2>
            <p className="mt-2 text-sm text-[#A0A0A0]">
              {t('login_subtitle', 'Sign in to your account to continue')}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">

            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                {t('login_email_label', 'Email Address')}
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6B6B] pointer-events-none flex-shrink-0" />
                <input
                  {...register('email')}
                  type="email"
                  className={`w-full pl-10 pr-4 py-2.5 bg-dark border ${errors.email && (dirtyFields.email || submitCount > 0) ? 'border-red-500' : 'border-dark-border'} rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                  placeholder={t('login_email_label', 'Email Address')}
                  disabled={isLoading}
                  autoComplete="username"
                />
              </div>
              {errors.email && (dirtyFields.email || submitCount > 0) && (
                <p className="text-red-400 text-xs mt-1">
                  {errors.email.message}
                </p>
              )}
              {!errors.email && emailValue && (
                <p className="text-emerald-400 text-xs mt-1">{t('login_email_valid', 'Looks good!')}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-wider mb-1">
                {t('login_password_label', 'Password')}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6B6B] pointer-events-none flex-shrink-0" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  className={`w-full pl-10 pr-10 py-2.5 bg-dark border ${errors.password && (dirtyFields.password || submitCount > 0) ? 'border-red-500' : 'border-dark-border'} rounded-lg text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A] transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                  placeholder={t('login_password_label', 'Password')}
                  disabled={isLoading}
                  autoComplete="current-password"
                />
                {challengeEmail === emailValue && (
                <label className="block text-sm text-white">
                  Sign-in code sent to your email
                  <input className="mt-2 w-full rounded-lg border border-dark-border bg-dark-secondary px-4 py-3"
                    inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                    value={code} onChange={(event) => setCode(event.target.value)} />
                </label>
              )}
              <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] hover:text-white transition-colors z-10"
                  onClick={() => setShowPassword((v) => !v)}
                  tabIndex={-1}
                  disabled={isLoading}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 flex-shrink-0" />
                  ) : (
                    <Eye className="h-4 w-4 flex-shrink-0" />
                  )}
                </button>
              </div>
              {errors.password && (dirtyFields.password || submitCount > 0) && (
                <p className="text-red-400 text-xs mt-1">
                  {errors.password.message}
                </p>
              )}
              {!errors.password && passwordValue && (
                <p className="text-emerald-400 text-xs mt-1">{t('login_password_valid', 'Looks good!')}</p>
              )}
            </div>

            {/* Forgot password */}
            <div className="text-right">
              <Link
                to="/reset-password"
                className="text-xs text-[#E2231A] hover:text-[#CC1F17] transition-colors"
              >
                {t('login_forgot_password', 'Forgot your password?')}
              </Link>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isLoading || !isValid || !emailValue || !passwordValue}
              className="w-full flex justify-center items-center py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              aria-busy={isLoading}
            >
              <span className="flex items-center space-x-2">
                <span>{isLoading ? t('login_signing_in', 'Signing in...') : t('login_sign_in', 'Sign in')}</span>
                {!isLoading && (
                  <ArrowRight className="h-4 w-4 flex-shrink-0" />
                )}
              </span>
            </motion.button>

            {/* Links */}
            <div className="text-center space-y-2 pt-2">
              <p className="text-sm text-[#A0A0A0]">
                {t('login_no_account', "Don't have an account?")}{' '}
                <Link
                  to="/register"
                  className="text-[#E2231A] hover:text-[#CC1F17] transition-colors"
                >
                  {t('login_sign_up_here', 'Sign up here')}
                </Link>
              </p>
            </div>
          </form>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="w-full bg-dark text-[#A0A0A0] py-6 mt-auto border-t border-dark-border">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="text-xs text-[#6B6B6B]">
            © {new Date().getFullYear()} Busora. All rights reserved.
          </span>
          <div className="flex gap-6 text-sm">
            <Link
              to="/about"
              className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors"
            >
              {t('About Us', 'About')}
            </Link>
            <Link
              to="/contact"
              className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors"
            >
              {t('Contact Us', 'Contact')}
            </Link>
            <Link
              to="/privacy"
              className="text-[#A0A0A0] hover:text-[#CC1F17] transition-colors"
            >
              {t('Privacy Policy', 'Privacy')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LoginForm;
