import { Link } from 'react-router-dom';

import Logo from '/logo.png';
import LanguageSelector from '../Layout/LanguageSelector';
import { useTranslation } from 'react-i18next';

function HeroNav() {
    const { t } = useTranslation();
    return (
        <nav className="bg-dark border-b border-dark-border sticky top-0 z-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <Link to="/" className="flex items-center gap-2.5">
                        <img src={Logo} alt="Busora Logo" className="h-8 w-auto object-contain flex-shrink-0" />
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
                            className="px-4 py-2 rounded-lg text-gray-200 font-medium border border-dark-border hover:bg-dark-card transition-colors text-sm"
                        >
                            {t('publicnav.signup', 'Sign up')}
                        </Link>
                        <Link
                            to="/login"
                            className="px-4 py-2 rounded-lg font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors text-sm"
                        >
                            {t('publicnav.get_started', 'Login')}
                        </Link>
                    </div>
                </div>
            </div>
        </nav>
    );
}
export default HeroNav;