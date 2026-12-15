import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../state/app_providers.dart';
import '../ui/screens/auth/login_screen.dart';
import '../ui/screens/auth/register_screen.dart';
import '../ui/screens/auth/reset_password_screen.dart';
import '../ui/screens/account/account_screen.dart';
import '../ui/screens/dashboard/admin_dashboard_screen.dart';
import '../ui/screens/dashboard/dashboard_screen.dart';
import '../ui/screens/dashboard/fleet_screen.dart';
import '../ui/screens/notifications/notifications_screen.dart';
import '../ui/screens/tracking/tracking_screen.dart';
import '../ui/widgets/app_shell.dart';

final appRouterProvider = Provider<GoRouter>((Ref ref) {
  final auth = ref.watch(authControllerProvider.notifier);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: auth,
    redirect: (context, state) {
      final isPublic = <String>{'/login', '/register', '/reset-password'};
      final loggedIn = auth.isAuthenticated;
      final isAdmin = auth.user?.role == 'admin';
      final path = state.uri.path;

      if (!loggedIn && !isPublic.contains(path)) {
        return '/login';
      }

      if (loggedIn && isPublic.contains(path)) {
        return isAdmin ? '/admin' : '/dashboard';
      }

      if (path == '/') {
        return loggedIn ? (isAdmin ? '/admin' : '/dashboard') : '/login';
      }

      if (path.startsWith('/admin') && !isAdmin) {
        return '/dashboard';
      }

      return null;
    },
    routes: <RouteBase>[
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/reset-password',
        builder: (context, state) => const ResetPasswordScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) => AppShell(child: child),
        routes: <RouteBase>[
          GoRoute(
            path: '/dashboard',
            builder: (context, state) => const DashboardScreen(),
          ),
          GoRoute(
            path: '/fleet',
            builder: (context, state) => const FleetScreen(),
          ),
          GoRoute(
            path: '/tracking',
            builder: (context, state) => const TrackingScreen(),
          ),
          GoRoute(
            path: '/notifications',
            builder: (context, state) => const NotificationsScreen(),
          ),
          GoRoute(
            path: '/account',
            builder: (context, state) => const AccountScreen(),
          ),
          GoRoute(
            path: '/admin',
            builder: (context, state) => const AdminDashboardScreen(),
          ),
        ],
      ),
    ],
  );
});
