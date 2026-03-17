import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../state/dashboard_providers.dart';
import '../../widgets/bus_map_panel.dart';
import '../../widgets/section_card.dart';
import '../../widgets/stat_chip.dart';

class AdminDashboardScreen extends ConsumerWidget {
  const AdminDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(adminDashboardProvider);

    return summary.when(
      data: (data) {
        return ListView(
          children: <Widget>[
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: <Widget>[
                StatChip(
                  label: 'Users',
                  value: '${data.analytics.totalUsers}',
                  icon: Icons.people_alt_rounded,
                ),
                StatChip(
                  label: 'Active buses',
                  value: '${data.analytics.activeBuses}',
                  icon: Icons.bolt_rounded,
                ),
                StatChip(
                  label: 'Feedback',
                  value: '${data.analytics.totalFeedback}',
                  icon: Icons.feedback_rounded,
                ),
                StatChip(
                  label: 'Routes',
                  value: '${data.routes.length}',
                  icon: Icons.alt_route_rounded,
                ),
              ],
            ),
            const SizedBox(height: 16),
            BusMapPanel(locations: data.locations, height: 360),
            const SizedBox(height: 16),
            SectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    'Fleet status',
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  for (final bus in data.buses.take(10))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.directions_bus_rounded),
                      title: Text(bus.busNumber),
                      subtitle: Text(
                        'Status: ${bus.status} • Driver: ${bus.driverId ?? 'unassigned'}',
                      ),
                    ),
                ],
              ),
            ),
          ],
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => Center(child: Text(error.toString())),
    );
  }
}
