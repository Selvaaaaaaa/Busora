
import { lazy } from 'react';
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';


// Layout & Common
const Layout = lazy(() => import('./components/Layout/Layout'));
const ProtectedRoute = lazy(() => import('./components/Common/ProtectedRoute'));
const BatchUpload = lazy(() => import('./components/Common/BatchUpload'));
const SOSReports = lazy(() => import('./components/Common/SOSReports'));
const IncidentReports = lazy(() => import('./components/Common/IncidentReports'));
const ContactForm = lazy(() => import('./components/Contact/ContactForm'));

// Auth
const Login = lazy(() => import('./components/Auth/Login'));
const Register = lazy(() => import('./components/Auth/Register'));
const ResetPassword = lazy(() => import('./components/Auth/ResetPassword'));

// Dashboard
const UserDashboard = lazy(() => import('./components/Dashboard/UserDashboard'));
const AdminDashboard = lazy(() => import('./components/Dashboard/AdminDashboard'));

// Features
const BusTracking = lazy(() => import('./components/BusTracking/BusTracking'));
const FeedbackForm = lazy(() => import('./components/Feedback/FeedbackForm'));
const LostFound = lazy(() => import('./components/Lost and Found/LostFound'));
const AdminLostFound = lazy(() => import('./components/Lost and Found/AdminLostFound'));
const AdminUsers = lazy(() => import('./components/Admin/AdminUsers'));
const BusManagement = lazy(() => import('./components/Admin/BusManagement'));
const FeedbackManagement = lazy(() => import('./components/Feedback/FeedbackManagement'));
const ProfilePage = lazy(() => import('./components/Profile/ProfilePage'));

const Contact = lazy(() => import('./pages/Contact').then(m => ({ default: m.default })));
const Privacy = lazy(() => import('./pages/Privacy').then(m => ({ default: m.default })));
const About = lazy(() => import('./pages/About').then(m => ({ default: m.default })));

const Hero = lazy(() => import('./components/HomePage/Hero').then(m => ({ default: m.default })));
const FAQ = lazy(() => import('./pages/FAQ').then(m => ({ default: m.default })));

const DashboardRedirect: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'admin') {
    return <AdminDashboard />;
  }
  return <UserDashboard />;
};

const NotFoundRedirect: React.FC = () => {
  const { user } = useAuth();
  return <Navigate to={
    user
      ? user.role === 'admin'
        ? '/admin'
        : '/dashboard'
      : '/'
  } replace />;
};



const LazyLoadComponent = ({ children }: { children: React.ReactNode }) => (
  <React.Suspense fallback={
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-[#2E2E2E] border-t-[#E2231A] rounded-full animate-spin"></div>
        <span className="text-[#6B6B6B] text-sm">Loading...</span>
      </div>
    </div>
  }>
    {children}
  </React.Suspense>
);


const AppRoutes: React.FC = () => {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/logo.png"
            alt="Busora"
            className="h-10 w-auto animate-pulse"
          />
          <div className="w-8 h-8 border-2 border-[#2E2E2E] border-t-[#E2231A] rounded-full animate-spin" />
          <span className="text-[#6B6B6B] text-sm">
            Loading Busora...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={
          <LazyLoadComponent>
            <Hero />
          </LazyLoadComponent>
        } />
        <Route path="/login" element={<LazyLoadComponent><Login /></LazyLoadComponent>} />
        <Route path="/register" element={<LazyLoadComponent><Register /></LazyLoadComponent>} />
        <Route path="/reset-password" element={<LazyLoadComponent><ResetPassword /></LazyLoadComponent>} />
        <Route path="/about" element={
          <LazyLoadComponent>
            <About />
          </LazyLoadComponent>
        } />
        <Route path="/contact" element={
          <LazyLoadComponent>
            <Contact />
          </LazyLoadComponent>
        } />
        <Route path="/privacy" element={
          <LazyLoadComponent>
            <Privacy />
          </LazyLoadComponent>
        } />
        <Route path="/faq" element={
          <LazyLoadComponent>
            <FAQ />
          </LazyLoadComponent>
        } />
        {/* Protected Routes with Layout */}
        <Route element={<LazyLoadComponent><ProtectedRoute><Layout /></ProtectedRoute></LazyLoadComponent>}>
          <Route path="dashboard" element={<LazyLoadComponent><DashboardRedirect /></LazyLoadComponent>} />
          <Route path="contact-form" element={<LazyLoadComponent><ContactForm /></LazyLoadComponent>} />
          <Route path="tracking" element={<LazyLoadComponent><BusTracking /></LazyLoadComponent>} />
          <Route path="feedback" element={<LazyLoadComponent><FeedbackForm /></LazyLoadComponent>} />
          <Route path="lost-found" element={<LazyLoadComponent><LostFound /></LazyLoadComponent>} />

          <Route path="profile" element={<LazyLoadComponent><ProfilePage /></LazyLoadComponent>} />

          {/* Admin Routes */}
          <Route path="admin" element={<LazyLoadComponent><ProtectedRoute requireAdmin><AdminDashboard /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/users" element={<LazyLoadComponent><ProtectedRoute requireAdmin><AdminUsers /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/feedback" element={<LazyLoadComponent><ProtectedRoute requireAdmin><FeedbackManagement /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/lost-found" element={<LazyLoadComponent><ProtectedRoute requireAdmin><AdminLostFound /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/buses" element={<LazyLoadComponent><ProtectedRoute requireAdmin><BusManagement /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/sos-reports" element={<LazyLoadComponent><ProtectedRoute requireAdmin><SOSReports /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/incident-reports" element={<LazyLoadComponent><ProtectedRoute requireAdmin><IncidentReports /></ProtectedRoute></LazyLoadComponent>} />
          <Route path="admin/batch-upload" element={<LazyLoadComponent><ProtectedRoute requireAdmin><BatchUpload /></ProtectedRoute></LazyLoadComponent>} />
        </Route>

        {/* Catch all route */}
        <Route path="*" element={<NotFoundRedirect />} />
      </Routes>

      {/* Toast Notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'var(--toast-bg, #fff)',
            color: 'var(--toast-color, #333)',
            border: '1px solid var(--toast-border, #e5e7eb)',
          },
        }}
      />
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;