import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';
import '../../widgets/stat_chip.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  @override
  void initState() {
    super.initState();
    Future<void>.microtask(
      () => ref.read(trackingControllerProvider).initialize(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final tracking = ref.watch(trackingControllerProvider);
    final activeCount = tracking.activeBusesCount;
    final inactiveCount = tracking.inactiveBusesCount;

    return ListView(
      children: <Widget>[
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Welcome, ${auth.user?.firstName ?? 'Rider'}',
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Use the same Busora backend with Flutter on mobile and web, while keeping live tracking and notifications quota-safe.',
              ),
              const SizedBox(height: 20),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: <Widget>[
                  StatChip(
                    label: 'Tracked buses',
                    value: '${tracking.buses.length}',
                    icon: Icons.directions_bus_filled_rounded,
                  ),
                  StatChip(
                    label: 'Active now',
                    value: '$activeCount',
                    icon: Icons.bolt_rounded,
                  ),
                  StatChip(
                    label: 'Inactive now',
                    value: '$inactiveCount',
                    icon: Icons.timelapse_rounded,
                  ),
                  StatChip(
                    label: 'Routes cached',
                    value: '${tracking.routes.length}',
                    icon: Icons.alt_route_rounded,
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Wrap(
            spacing: 12,
            runSpacing: 12,
            children: <Widget>[
              FilledButton.icon(
                onPressed: () => context.go('/tracking'),
                icon: const Icon(Icons.location_searching_rounded),
                label: const Text('Open live tracking'),
              ),
              FilledButton.tonalIcon(
                onPressed: () => context.go('/fleet'),
                icon: const Icon(Icons.directions_bus_rounded),
                label: const Text('View buses and routes'),
              ),
              FilledButton.tonalIcon(
                onPressed: () => context.go('/notifications'),
                icon: const Icon(Icons.notifications_rounded),
                label: const Text('Review notifications'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
