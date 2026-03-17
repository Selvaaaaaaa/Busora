import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../config/app_breakpoints.dart';
import '../../../models/bus.dart';
import '../../../models/bus_location.dart';
import '../../../models/route_model.dart';
import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';

class FleetScreen extends ConsumerStatefulWidget {
  const FleetScreen({super.key});

  @override
  ConsumerState<FleetScreen> createState() => _FleetScreenState();
}

class _FleetScreenState extends ConsumerState<FleetScreen> {
  @override
  void initState() {
    super.initState();
    Future<void>.microtask(
      () => ref.read(trackingControllerProvider).initialize(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tracking = ref.watch(trackingControllerProvider);
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= AppBreakpoints.medium;
        final routesPanel = _RoutesList(routes: tracking.routes);
        final busesPanel = _BusesList(
          buses: tracking.allBuses,
          locations: tracking.locations,
        );

        if (wide) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Expanded(child: routesPanel),
              const SizedBox(width: 16),
              Expanded(child: busesPanel),
            ],
          );
        }

        return ListView(
          children: <Widget>[
            routesPanel,
            const SizedBox(height: 16),
            busesPanel,
          ],
        );
      },
    );
  }
}

class _RoutesList extends StatelessWidget {
  const _RoutesList({required this.routes});

  final List<TransitRoute> routes;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            'Routes',
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          for (final route in routes)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.alt_route_rounded),
              title: Text(route.routeName),
              subtitle: Text(
                '${route.stops.length} stops • ${(route.totalDistanceKm ?? 0).toStringAsFixed(1)} km',
              ),
            ),
        ],
      ),
    );
  }
}

class _BusesList extends StatelessWidget {
  const _BusesList({required this.buses, required this.locations});

  final List<Bus> buses;
  final Map<String, BusLocation> locations;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            'Buses',
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          for (final bus in buses)
            Builder(
              builder: (context) {
                final location = locations[bus.id];
                final status = location == null
                    ? bus.status.toLowerCase()
                    : (location.isFresh ? 'active' : 'inactive');
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    Icons.directions_bus_filled_rounded,
                    color: status == 'active'
                        ? Theme.of(context).colorScheme.primary
                        : Theme.of(context).colorScheme.outline,
                  ),
                  title: Text(bus.busNumber),
                  subtitle: Text(
                    'Status: $status • Routes: ${bus.routeIds.join(', ')}',
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}
