import Confetti from 'react-confetti';
import React, { useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { feedbackAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import Logo from '/logo.png';
import { motion } from 'framer-motion';
import { Toaster, toast } from 'react-hot-toast';
import debounce from 'lodash.debounce';
import { Mail, MessageCircle, List, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type FeedbackType = 'complaint' | 'suggestion' | 'compliment' | 'accessibility' | 'safety' | 'other';

const FeedbackForm: React.FC = () => {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const subjectLimit = 80;
  const messageLimit = 500;
  const [type, setType] = useState<FeedbackType | "">("");

  const [loading, setLoading] = useState(false);
  const [showConfetti] = useState(false);
  // Remove local error/success state, use toast only
  const navigate = useNavigate();
  const { user } = useAuth();

  const { t } = useTranslation();
  // Floating label class helper
  const floatingLabelClass = (value: string) =>
    `absolute left-10 transition-all duration-200 pointer-events-none ${value ? '-top-2 text-sm text-emerald-400' : 'top-3 text-[#6B6B6B] text-base'
    }`;

  // Debounced submit handler
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSubmit = useCallback(
    debounce(async () => {
      setLoading(true);
      if (!user) {
        toast.error(t('feedbackform_error_login', 'You must be logged in to submit feedback.'));
        setLoading(false);
        return;
      }
      try {
        const feedbackPayload = {
          user_id: user.id,
          type: type as any,
          subject,
          message,
          priority: 'medium' as const, // or set as needed: 'low' | 'medium' | 'high' | 'urgent'
          attachments: [],    // or set as needed
        };
        await feedbackAPI.submitFeedback(feedbackPayload);
        toast.success(t('feedbackform_success', 'Feedback submitted successfully!'));
        setSubject('');
        setMessage('');
        setType('complaint');
        setTimeout(() => navigate('/dashboard'), 1500);
      } catch {
        toast.error(t('feedbackform_error_failed', 'Failed to submit feedback. Please try again.'));
      } finally {
        setLoading(false);
      }
    }, 500, { leading: true, trailing: false }),
    [user, type, subject, message, navigate]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) debouncedSubmit();
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark">
      {/* Navbar */}
      <div className="w-full z-50">
        {/* Optionally add a public nav here if needed */}
      </div>
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <Toaster position="top-center" />
        {/* Glassmorphism effect only behind the form card */}
        {showConfetti && <Confetti width={window.innerWidth} height={window.innerHeight} />}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-md w-full space-y-8 bg-dark-card rounded-2xl border border-dark-border p-8"
        >
          <div className="text-center">
            <Link to="/dashboard" className="inline-flex items-center space-x-2 mb-6">
              <img src={Logo} alt="Busora Logo" className="h-8 w-auto object-contain flex-shrink-0 mb-2 inline-block drop-shadow-lg" />
            </Link>
            {/* Step Indicator */}
            <div className="flex justify-center gap-2 mb-4">
              <div className={`h-2 w-8 rounded-full bg-emerald-500 transition-all`} />
            </div>
            <h2 className="text-3xl font-bold text-white">{t('feedbackform_title', 'Submit Feedback')}</h2>
            <p className="mt-2 text-[#A0A0A0]">{t('feedbackform_subtitle', 'We value your feedback to improve our service')}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="relative">
              <List className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6B6B6B] w-5 h-5 flex-shrink-0" />
              <select
                className={`w-full pl-10 pr-4 py-3 border ${type ? 'border-emerald-500' : 'border-dark-border'} rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-dark text-white transition-colors appearance-none ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                value={type}
                onChange={e => setType(e.target.value as FeedbackType)}
                required
                disabled={loading}
              >
                <option value="" disabled>
                  {t('feedbackform_type_placeholder', 'Type (please select the type of feedback)')}
                </option>
                <option value="complaint">🚩 {t('feedbackform_type_complaint', 'Complaint')}</option>
                <option value="suggestion">💡 {t('feedbackform_type_suggestion', 'Suggestion')}</option>
                <option value="compliment">🎉 {t('feedbackform_type_compliment', 'Compliment')}</option>
                <option value="accessibility">♿ {t('feedbackform_type_accessibility', 'Accessibility')}</option>
                <option value="safety">🛡️ {t('feedbackform_type_safety', 'Safety')}</option>
                <option value="other">📝 {t('feedbackform_type_other', 'Other')}</option>
              </select>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#6B6B6B]">▼</span>
            </div>

            <div className="relative">
              <label className={floatingLabelClass(subject)}>{t('feedbackform_subject_label', 'Subject *')}</label>
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6B6B6B] w-5 h-5 flex-shrink-0" />
              <input
                type="text"
                className={`w-full pl-10 pr-4 py-3 border ${subject.length > 0 ? 'border-emerald-500' : 'border-dark-border'} rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-dark text-white transition-colors pr-20 ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                value={subject}
                onChange={e => setSubject(e.target.value.slice(0, subjectLimit))}
                required
                placeholder={t('feedbackform_subject_placeholder', 'Enter subject')}
                maxLength={subjectLimit}
                disabled={loading}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6B6B6B]">{subject.length}/{subjectLimit}</span>
            </div>
            <div className="relative">
              <label className={floatingLabelClass(message)}>{t('feedbackform_message_label', 'Message *')}</label>
              <MessageCircle className="absolute left-3 top-4 text-[#6B6B6B] w-5 h-5 flex-shrink-0" />
              <textarea
                className={`w-full pl-10 pr-4 py-3 border ${message.length > 0 ? 'border-emerald-500' : 'border-dark-border'} rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-dark text-white transition-colors pr-20 ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                value={message}
                onChange={e => setMessage(e.target.value.slice(0, messageLimit))}
                required
                rows={5}
                placeholder={t('feedbackform_message_placeholder', 'Enter your message')}
                maxLength={messageLimit}
                disabled={loading}
              />
              <span className="absolute right-3 bottom-3 text-xs text-[#6B6B6B]">{message.length}/{messageLimit}</span>
            </div>
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full bg-emerald-600 text-white py-3 rounded-lg font-semibold focus:ring-4 focus:ring-emerald-400/40 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:bg-emerald-700"
              aria-busy={loading}
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin flex-shrink-0" /> : null}
              {loading ? t('feedbackform_submitting', 'Submitting...') : t('feedbackform_submit', 'Submit Feedback')}
            </motion.button>
          </form>
          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-block px-6 py-2 bg-dark-secondary text-white rounded-lg font-medium hover:bg-dark-secondary transition-colors border border-dark-border mt-2"
            >
              &larr; {t('feedbackform_back_dashboard', 'Back to Dashboard')}
            </button>
          </div>
        </motion.div>
      </div>
      {/* Footer */}
      <footer className="w-full bg-dark text-[#A0A0A0] py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="text-sm">© {new Date().getFullYear()} Busora. All rights reserved.</span>
          <div className="flex gap-6 text-sm">
            <Link to="/about" className="hover:text-green-400 transition-colors">About</Link>
            <Link to="/contact" className="hover:text-green-400 transition-colors">Contact</Link>
            <Link to="/privacy" className="hover:text-green-400 transition-colors">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default FeedbackForm;
