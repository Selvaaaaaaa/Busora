import { Link } from 'react-router-dom';

import Logo from '/logo.png';
import LanguageSelector from '../Layout/LanguageSelector';
import { useTranslation } from 'react-i18next';

function HeroNav() {
    const { t } = useTranslation();
    return (
        <nav className="bg-slate-900/95 backdrop-blur-lg border-b border-slate-800 sticky top-0 z-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <Link to="/" className="flex items-center gap-2.5">
                        <img src={Logo} alt="Busora Logo" className="h-9 w-auto" />
                        <span className="text-white font-bold text-lg hidden sm:inline">Busora</span>
                    </Link>
                    {/* Language switcher — hidden on mobile */}
                    <div className="hidden md:block">
                        <LanguageSelector />
                    </div>
                    {/* Auth buttons */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        <Link
                            to="/register"
                            className="px-4 py-2 rounded-lg text-slate-300 font-medium border border-slate-600 hover:bg-slate-800 transition-colors text-sm"
                        >
                            {t('publicnav.signup', 'Sign up')}
                        </Link>
                        <Link
                            to="/login"
                            className="px-4 py-2 rounded-lg font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors text-sm"
                        >
                            {t('publicnav.get_started', 'Get Started')}
                        </Link>
                    </div>
                </div>
            </div>
        </nav>
    );
}
export default HeroNav;