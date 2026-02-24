import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  User,
  LogOut,
  Home,
  MapPin,
  MessageSquare,
  Package,
  Users,
  BarChart3,
  Shield,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import NotificationBell from '../notification/NotificationBell';
import LanguageSelector from './LanguageSelector';
import logo from '/logo.png';

const getInitial = (user: any): string => {
  if (user?.displayName) return user.displayName.charAt(0).toUpperCase();
  if (user?.name) return user.name.charAt(0).toUpperCase();
  if (user?.firstName) return user.firstName.charAt(0).toUpperCase();
  if (user?.email) return user.email.charAt(0).toUpperCase();
  if (user?.role === 'admin') return 'A';
  return 'U';
};

const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { t } = useTranslation();
  const userNavItems = [
    { path: '/dashboard', icon: Home, label: t('nav.dashboard', 'Dashboard') },
    { path: '/tracking', icon: MapPin, label: t('nav.tracking', 'Bus Tracking') },
    { path: '/feedback', icon: MessageSquare, label: t('nav.feedback', 'Feedback') },
    { path: '/lost-found', icon: Package, label: t('nav.lostfound', 'Lost & Found') },
  ];

  const adminNavItems = [
    { path: '/admin', icon: BarChart3, label: t('nav.analytics', 'Analytics') },
    { path: '/admin/users', icon: Users, label: t('nav.users', 'Users') },
    { path: '/admin/feedback', icon: MessageSquare, label: t('nav.feedback', 'Feedback') },
    { path: '/admin/lost-found', icon: Package, label: t('nav.lostfound', 'Lost & Found') },
    { path: '/admin/batch-upload', icon: Upload, label: t('nav.batchupload', 'Batch Upload') },
  ];

  const navItems = user?.role === 'admin' ? adminNavItems : userNavItems;

  const logoDestination = user
    ? user.role === 'admin'
      ? '/admin'
      : '/dashboard'
    : '/';

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
    setShowProfileMenu(false);
  };

  const isActivePath = (path: string) => {
    if (path === '/dashboard' && location.pathname === '/') return true;
    return location.pathname.startsWith(path);
  };

  if (!user) return null;

  return (
    <nav className="bg-dark border-b border-dark-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to={logoDestination} className="flex items-center group">
            <img src={logo} alt="Busora Logo" className="h-16 w-auto object-contain scale-[2.5] origin-left" />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActivePath(item.path)
                    ? 'text-redbus bg-dark-card'
                    : 'text-gray-400 hover:text-white hover:bg-dark-card'
                    }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right Side */}
          <div className="flex items-center space-x-4">
            {/* Notification Bell for all roles */}
            <NotificationBell userType={user.role} userId={user.id} />
            {/* Language Selector - only show on desktop */}
            <div className="hidden md:block">
              <LanguageSelector />
            </div>
            {/* Profile Menu */}
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center space-x-2 text-white hover:text-white transition-colors"
              >
                {user.photoUrl || user.avatar ? (
                  <img
                    src={user.photoUrl || user.avatar}
                    alt={user.firstName}
                    className="w-8 h-8 rounded-full border-2 border-dark-border object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#E2231A] flex items-center justify-center flex-shrink-0 border-2 border-dark-border">
                    <span className="text-white font-bold text-sm select-none">
                      {getInitial(user)}
                    </span>
                  </div>
                )}
                <span className="hidden sm:block text-sm font-medium">
                  {user.firstName}
                </span>
              </button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    className="absolute right-0 mt-2 w-48 bg-dark-card rounded-md shadow-lg border border-dark-border py-1 z-50"
                  >
                    <Link
                      to="/profile"
                      className="flex items-center px-4 py-2 text-sm text-white hover:bg-dark-secondary"
                      onClick={() => setShowProfileMenu(false)}
                    >
                      <User className="w-4 h-4 mr-3 flex-shrink-0" />
                      {t('nav.profile', 'Profile')}
                    </Link>
                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        className="flex items-center px-4 py-2 text-sm text-white hover:bg-dark-secondary"
                        onClick={() => setShowProfileMenu(false)}
                      >
                        <Shield className="w-4 h-4 mr-3 flex-shrink-0" />
                        {t('nav.adminpanel', 'Admin Panel')}
                      </Link>
                    )}
                    <hr className="my-1 border-dark-border" />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center px-4 py-2 text-sm text-red-400 hover:bg-red-900/20"
                    >
                      <LogOut className="w-4 h-4 mr-3 flex-shrink-0" />
                      {t('nav.signout', 'Sign Out')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="md:hidden p-2 text-white hover:text-white transition-colors"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-dark border-t border-dark-border"
          >
            <div className="px-2 pt-2 pb-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium transition-colors ${isActivePath(item.path)
                      ? 'text-redbus bg-dark-card'
                      : 'text-gray-400 hover:text-white hover:bg-dark-card'
                      }`}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {/* Language Selector for mobile */}
              <div className="mt-4 px-3">
                <LanguageSelector />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay for profile menu */}
      {showProfileMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowProfileMenu(false)}
        />
      )}
    </nav>
  );
};

export default Navbar;