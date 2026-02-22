import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Logo from '/logo.png';
import LanguageSelector from '../Layout/LanguageSelector';
import { useTranslation } from 'react-i18next';

function HeroNav() {
    const { t } = useTranslation();
    const { user } = useAuth();

    const logoDestination = user
        ? user.role === 'admin'
            ? '/admin'
            : '/dashboard'
        : '/';

    return (
        <nav className="bg-dark border-b border-dark-border sticky top-0 z-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <Link to={logoDestination} className="flex items-center gap-2.5">
                        <img src={Logo} alt="Busora Logo" className="h-8 w-auto object-contain flex-shrink-0" />
                        <span className="text-white font-bold text-lg hidden sm:inline">Busora</span>
                    </Link>
                    {/* Language switcher — hidden on mobile */}
                    <div className="hidden md:block">
                        <LanguageSelector />
                    </div>
                    {/* Auth buttons / Dashboard button */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        {!user && (
                            <>
                                <Link
                                    to="/register"
                                    className="px-4 py-2 rounded-lg text-white font-medium border border-dark-border hover:bg-dark-card transition-colors text-sm"
                                >
                                    {t('publicnav.signup', 'Sign up')}
                                </Link>
                                <Link
                                    to="/login"
                                    className="px-4 py-2 rounded-lg font-medium bg-[#E2231A] hover:bg-[#CC1F17] text-white transition-colors text-sm"
                                >
                                    {t('publicnav.get_started', 'Login')}
                                </Link>
                            </>
                        )}
                        {user && (
                            <Link
                                to={user.role === 'admin' ? '/admin' : '/dashboard'}
                                className="px-4 py-2 rounded-lg font-medium bg-[#E2231A] hover:bg-[#CC1F17] text-white transition-colors text-sm"
                            >
                                {t('publicnav.dashboard', 'Dashboard')}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </nav>
    );
}
export default HeroNav;