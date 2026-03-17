import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../config/app_breakpoints.dart';
import '../../state/app_providers.dart';

class AppShell extends ConsumerWidget {
  const AppShell({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider);
    final location = GoRouterState.of(context).uri.path;
    final isAdmin = auth.user?.role == 'admin';
    final items = <_NavItem>[
      const _NavItem(
        label: 'Dashboard',
        icon: Icons.space_dashboard_rounded,
        route: '/dashboard',
      ),
      const _NavItem(
        label: 'Fleet',
        icon: Icons.directions_bus_filled_rounded,
        route: '/fleet',
      ),
      const _NavItem(
        label: 'Tracking',
        icon: Icons.location_searching_rounded,
        route: '/tracking',
      ),
      const _NavItem(
        label: 'Alerts',
        icon: Icons.notifications_active_rounded,
        route: '/notifications',
      ),
      const _NavItem(
        label: 'Account',
        icon: Icons.manage_accounts_rounded,
        route: '/account',
      ),
      if (isAdmin)
        const _NavItem(
          label: 'Admin',
          icon: Icons.admin_panel_settings_rounded,
          route: '/admin',
        ),
    ];
    final selectedIndex = items.indexWhere(
      (item) => location.startsWith(item.route),
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= AppBreakpoints.medium;
        final content = SafeArea(
          child: Padding(padding: const EdgeInsets.all(16), child: child),
        );

        if (wide) {
          return Scaffold(
            body: Row(
              children: <Widget>[
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: NavigationRail(
                    selectedIndex: selectedIndex < 0 ? 0 : selectedIndex,
                    extended: constraints.maxWidth >= AppBreakpoints.expanded,
                    onDestinationSelected: (index) =>
                        context.go(items[index].route),
                    leading: Column(
                      children: <Widget>[
                        const SizedBox(height: 12),
                        CircleAvatar(
                          radius: 28,
                          backgroundColor: Theme.of(
                            context,
                          ).colorScheme.primaryContainer,
                          child: Icon(
                            Icons.route_rounded,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        ),
                        const SizedBox(height: 16),
                        Text(auth.user?.displayName ?? 'Busora'),
                      ],
                    ),
                    trailing: Expanded(
                      child: Align(
                        alignment: Alignment.bottomCenter,
                        child: IconButton(
                          icon: const Icon(Icons.logout_rounded),
                          onPressed: () async {
                            await ref.read(authControllerProvider).logout();
                            if (context.mounted) {
                              context.go('/login');
                            }
                          },
                        ),
                      ),
                    ),
                    destinations: items
                        .map(
                          (item) => NavigationRailDestination(
                            icon: Icon(item.icon),
                            label: Text(item.label),
                          ),
                        )
                        .toList(growable: false),
                  ),
                ),
                Expanded(child: content),
              ],
            ),
          );
        }

        return Scaffold(
          appBar: AppBar(
            title: Text(items[selectedIndex < 0 ? 0 : selectedIndex].label),
            actions: <Widget>[
              IconButton(
                icon: const Icon(Icons.logout_rounded),
                onPressed: () async {
                  await ref.read(authControllerProvider).logout();
                  if (context.mounted) {
                    context.go('/login');
                  }
                },
              ),
            ],
          ),
          body: content,
          bottomNavigationBar: NavigationBar(
            selectedIndex: selectedIndex < 0 ? 0 : selectedIndex,
            onDestinationSelected: (index) => context.go(items[index].route),
            destinations: items
                .map(
                  (item) => NavigationDestination(
                    icon: Icon(item.icon),
                    label: item.label,
                  ),
                )
                .toList(growable: false),
          ),
        );
      },
    );
  }
}

class _NavItem {
  const _NavItem({
    required this.label,
    required this.icon,
    required this.route,
  });

  final String label;
  final IconData icon;
  final String route;
}
