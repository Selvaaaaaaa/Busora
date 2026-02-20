import React from "react";
import { useTranslation } from 'react-i18next';
import { Link } from "react-router-dom";

const Footer: React.FC = () => {
  const { t } = useTranslation();
  return (
    <footer className="w-full bg-slate-950 text-slate-400 pt-14 pb-8 mt-auto border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">

        {/* Logo & Brand */}
        <div className="flex flex-col items-start">
          <img src="/logo.png" alt="Busora Logo" className="h-9 mb-2" />
          <h3 className="text-base font-bold text-white mb-2">
            {t('footer.brand_title', 'Busora')}
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            {t('footer.brand_desc', 'Smart, safe & rewarding bus journeys for the future of public transit. We connect cities and communities efficiently.')}
          </p>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
            {t('footer.quick_links', 'Quick Links')}
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/about" className="text-slate-400 hover:text-blue-400 transition-colors">
                {t('publicfooter.about', 'About')}
              </Link>
            </li>
            <li>
              <Link to="/contact" className="text-slate-400 hover:text-blue-400 transition-colors">
                {t('publicfooter.contact', 'Contact')}
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="text-slate-400 hover:text-blue-400 transition-colors">
                {t('publicfooter.privacy', 'Privacy')}
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact Info */}
        <div>
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
            {t('footer.contact', 'Contact')}
          </h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li>
              {t('footer.email', 'Email')}:{' '}
              <a href="mailto:busora.app@gmail.com" className="hover:text-blue-400 transition-colors">
                busora.app@gmail.com
              </a>
            </li>
            <li>
              {t('footer.phone', 'Phone')}:{' '}
              <a href="tel:+1234567890" className="hover:text-blue-400 transition-colors">
                +91 9258728706
              </a>
            </li>
            <li>
              {t('footer.address', 'Address')}: Invertis University, Bareilly
            </li>
          </ul>
        </div>

        {/* Social Media */}
        <div>
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-4">
            {t('footer.follow_us', 'Follow Us')}
          </h4>
          <div className="flex gap-4">
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-blue-400 transition-colors">
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 4.557a9.93 9.93 0 01-2.828.775 4.932 4.932 0 002.165-2.724c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.691 8.094 4.066 6.13 1.64 3.161c-.542.929-.855 2.01-.855 3.17 0 2.188 1.115 4.118 2.813 5.254a4.904 4.904 0 01-2.229-.616c-.054 2.281 1.581 4.415 3.949 4.89a4.936 4.936 0 01-2.224.084c.627 1.956 2.444 3.377 4.6 3.417A9.867 9.867 0 010 21.543a13.94 13.94 0 007.548 2.212c9.058 0 14.009-7.513 14.009-14.009 0-.213-.005-.425-.014-.636A10.025 10.025 0 0024 4.557z" />
              </svg>
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-blue-500 transition-colors">
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                <path d="M22.675 0h-21.35C.595 0 0 .594 0 1.326v21.348C0 23.406.595 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.464.099 2.797.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.762v2.31h3.587l-.467 3.622h-3.12V24h6.116C23.406 24 24 23.406 24 22.674V1.326C24 .594 23.406 0 22.675 0z" />
              </svg>
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-pink-400 transition-colors">
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.33 3.608 1.304.975.975 1.242 2.242 1.304 3.608.058 1.266.07 1.645.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.33 2.633-1.304 3.608-.975.975-2.242 1.242-3.608 1.304-1.266.058-1.645.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.33-3.608-1.304-.975-.975-1.242-2.242-1.304-3.608C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.062-1.366.33-2.633 1.304-3.608C4.512 2.495 5.779 2.228 7.145 2.166 8.411 2.108 8.791 2.096 12 2.096m0-2.163C8.736-.067 8.332-.075 7.052.008 5.778.092 4.678.387 3.708 1.357c-.97.97-1.265 2.07-1.35 3.344C2.075 5.668 2.067 6.072 2.067 9.336v5.328c0 3.264.008 3.668.291 4.952.085 1.274.38 2.374 1.35 3.344.97.97 2.07 1.265 3.344 1.35C8.332 23.075 8.736 23.083 12 23.083s3.668-.008 4.952-.291c1.274-.085 2.374-.38 3.344-1.35.97-.97 1.265-2.07 1.35-3.344.283-1.284.291-1.688.291-4.952V9.336c0-3.264-.008-3.668-.291-4.952-.085-1.274-.38-2.374-1.35-3.344-.97-.97-2.07-1.265-3.344-1.35C15.668-.075 15.264-.067 12 0z" />
                <circle cx="12" cy="12" r="3.2" />
              </svg>
            </a>
          </div>
        </div>

      </div>

      {/* Bottom copyright */}
      <div className="max-w-7xl mx-auto px-4 mt-10 pt-6 border-t border-slate-800">
        <p className="text-xs text-slate-600 text-center">
          © {new Date().getFullYear()} {t('publicfooter.copyright_brand', 'Smart Transit')}. {t('publicfooter.copyright', 'All rights reserved.')}
        </p>
      </div>
    </footer>
  );
};

export default Footer;
