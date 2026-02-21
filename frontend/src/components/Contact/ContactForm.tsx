import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Mail, MessageCircle, Loader2, User } from 'lucide-react';
import debounce from 'lodash.debounce';
import toast, { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import logoUrl from '/logo.png';

const API = import.meta.env.VITE_API_BASE_URL;

const ContactForm: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const nameLimit = 50;
  const messageLimit = 500;

  const { t } = useTranslation();

  // Email validation regex (simple)
  const isValidEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const isFormValid =
    name.trim().length > 0 &&
    isValidEmail(email) &&
    message.trim().length > 0;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSubmit = useCallback(
    debounce(async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API}/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, message }),
        });

        if (!res.ok)
          throw new Error(t('contactform_error_failed', 'Failed to send message'));

        toast.success(
          t(
            'contactform_success',
            'Message sent! We will get back to you soon.'
          )
        );
        setName('');
        setEmail('');
        setMessage('');
      } catch (err: any) {
        toast.error(
          err.message ||
          t('contactform_error_failed', 'Failed to send message')
        );
      } finally {
        setLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [name, email, message, t]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) debouncedSubmit();
  };

  const floatingLabelClass = (value: string) =>
    `absolute left-10 transition-all duration-200 pointer-events-none ${value
      ? '-top-2 text-sm text-indigo-400'
      : 'top-3 text-gray-500 text-base'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-dark">
      {/* Spacing below navbar */}
      <div className="w-full" style={{ height: '96px' }} />
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <Toaster position="top-center" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-md w-full space-y-8 bg-dark-card rounded-2xl border border-dark-border p-8"
        >
          <div className="text-center">
            <img
              src={logoUrl}
              alt="Busora Logo"
              className="h-8 w-auto object-contain flex-shrink-0 mb-2 mx-auto drop-shadow-lg"
            />
            <h2 className="text-3xl font-bold text-white">
              {t('contactform_title', 'Contact Us')}
            </h2>
            <p className="mt-2 text-gray-400">
              {t(
                'contactform_subtitle',
                "We'd love to hear from you! Fill out the form below and our team will get back to you soon."
              )}
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="bg-dark/80 rounded-xl p-8 border border-dark-border"
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name */}
              <div className="relative">
                <label className={floatingLabelClass(name)}>
                  {t('contactform_name_placeholder', 'Your Name')}
                </label>
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-5 h-5 flex-shrink-0" />
                <input
                  type="text"
                  className={`w-full pl-10 pr-4 py-3 border ${name ? 'border-emerald-500' : 'border-dark-border'
                    } rounded-lg focus:ring-2 focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 bg-dark text-white transition-colors pr-20 ${loading ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, nameLimit))}
                  required
                  placeholder=" "
                  maxLength={nameLimit}
                  disabled={loading}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">
                  {name.length}/{nameLimit}
                </span>
              </div>

              {/* Email */}
              <div className="relative">
                <label className={floatingLabelClass(email)}>
                  {t('contactform_email_placeholder', 'Your Email')}
                </label>
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-5 h-5 flex-shrink-0" />
                <input
                  type="email"
                  className={`w-full pl-10 pr-4 py-3 border ${email ? (isValidEmail(email) ? 'border-emerald-500' : 'border-red-400') : 'border-dark-border'
                    } rounded-lg focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 bg-dark text-white transition-colors ${loading ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder=" "
                  disabled={loading}
                />
                {/* Email validation error */}
                {email && !isValidEmail(email) && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-red-500">
                    {t('contactform_email_invalid', 'Invalid email')}
                  </span>
                )}
              </div>

              {/* Message */}
              <div className="relative">
                <label className={floatingLabelClass(message)}>
                  {t('contactform_message_placeholder', 'Your Message')}
                </label>
                <MessageCircle className="absolute left-3 top-4 text-gray-500 w-5 h-5 flex-shrink-0" />
                <textarea
                  className={`w-full pl-10 pr-4 py-3 border ${message.length > 0 ? 'border-emerald-500' : 'border-dark-border'
                    } rounded-lg focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 bg-dark text-white transition-colors pr-20 resize-none ${loading ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  value={message}
                  onChange={(e) =>
                    setMessage(e.target.value.slice(0, messageLimit))
                  }
                  required
                  rows={5}
                  placeholder=" "
                  maxLength={messageLimit}
                  disabled={loading}
                />
                <span className="absolute right-3 bottom-3 text-xs text-gray-500">
                  {message.length}/{messageLimit}
                </span>
              </div>

              <motion.button
                type="submit"
                disabled={loading || !isFormValid}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold focus:ring-4 focus:ring-indigo-400/40 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:bg-indigo-700"
                aria-busy={loading}
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin flex-shrink-0" /> : null}
                {loading
                  ? t('contactform_sending', 'Sending...')
                  : t('contactform_send', 'Send Message')}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default ContactForm;
