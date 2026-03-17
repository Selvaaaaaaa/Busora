import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../config/app_breakpoints.dart';
import '../../../models/bus.dart';
import '../../../models/bus_location.dart';
import '../../../models/route_model.dart';
import '../../../state/app_providers.dart';
import '../../widgets/bus_map_panel.dart';
import '../../widgets/section_card.dart';

class TrackingScreen extends ConsumerStatefulWidget {
  const TrackingScreen({super.key});

  @override
  ConsumerState<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends ConsumerState<TrackingScreen> {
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
    final selected = tracking.selectedBusId;

    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= AppBreakpoints.medium;
        final sidePanel = _TrackingControls(
          buses: tracking.allBuses,
          locations: tracking.locations,
          routes: tracking.routes,
          selectedBusId: selected,
          statusFilter: tracking.statusFilter,
          routeFilter: tracking.routeFilter,
          socketConnected: tracking.socketConnected,
          onSelectBus: ref.read(trackingControllerProvider).selectBus,
          onStatusChanged: ref
              .read(trackingControllerProvider)
              .updateStatusFilter,
          onRouteChanged: ref
              .read(trackingControllerProvider)
              .updateRouteFilter,
          onRefresh: ref.read(trackingControllerProvider).refresh,
          loading: tracking.loading,
        );

        final details = ListView(
          children: <Widget>[
            Builder(
              builder: (context) {
                final mapLocations = tracking.selectedLocation == null
                    ? tracking.locations.values.toList(growable: false)
                    : <BusLocation>[tracking.selectedLocation!];
                return BusMapPanel(
                  locations: mapLocations,
                  selectedBusId: selected,
                  height: 360,
                );
              },
            ),
            const SizedBox(height: 16),
            SectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    'Selected bus details',
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Connection: ${tracking.socketConnected ? 'WebSocket live' : 'REST fallback'}',
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Address: ${tracking.selectedAddress ?? 'Waiting for location...'}',
                  ),
                  const SizedBox(height: 8),
                  Text(
                    tracking.eta == null
                        ? 'ETA will appear after a live location arrives.'
                        : 'ETA: ${tracking.eta!.etaMinutes?.toStringAsFixed(0) ?? '--'} mins • Distance: ${tracking.eta!.distanceKm?.toStringAsFixed(1) ?? '--'} km',
                  ),
                ],
              ),
            ),
          ],
        );

        if (wide) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              SizedBox(width: 360, child: sidePanel),
              const SizedBox(width: 16),
              Expanded(child: details),
            ],
          );
        }

        return ListView(
          children: <Widget>[
            sidePanel,
            const SizedBox(height: 16),
            SizedBox(height: 500, child: details),
          ],
        );
      },
    );
  }
}

class _TrackingControls extends StatelessWidget {
  const _TrackingControls({
    required this.buses,
    required this.locations,
    required this.routes,
    required this.selectedBusId,
    required this.statusFilter,
    required this.routeFilter,
    required this.socketConnected,
    required this.onSelectBus,
    required this.onStatusChanged,
    required this.onRouteChanged,
    required this.onRefresh,
    required this.loading,
  });

  final List<Bus> buses;
  final Map<String, BusLocation> locations;
  final List<TransitRoute> routes;
  final String? selectedBusId;
  final String statusFilter;
  final String? routeFilter;
  final bool socketConnected;
  final ValueChanged<String?> onSelectBus;
  final ValueChanged<String> onStatusChanged;
  final ValueChanged<String?> onRouteChanged;
  final Future<void> Function() onRefresh;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final hasSelectedBus =
        selectedBusId != null &&
        buses.any((Bus bus) => bus.id == selectedBusId);
    final safeSelectedBusId = hasSelectedBus ? selectedBusId : null;

    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  'Live tracking',
                  style: Theme.of(
                    context,
                  ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              Icon(
                socketConnected
                    ? Icons.wifi_rounded
                    : Icons.sync_problem_rounded,
              ),
            ],
          ),
          const SizedBox(height: 16),
          DropdownButtonFormField<String>(
            key: ValueKey<String>('status-$statusFilter'),
            initialValue: statusFilter,
            decoration: const InputDecoration(labelText: 'Status'),
            items: const <DropdownMenuItem<String>>[
              DropdownMenuItem(value: 'all', child: Text('All')),
              DropdownMenuItem(value: 'active', child: Text('Active')),
              DropdownMenuItem(value: 'inactive', child: Text('Inactive')),
            ],
            onChanged: (value) => onStatusChanged(value ?? 'all'),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            key: ValueKey<String>('route-${routeFilter ?? 'all'}'),
            initialValue: routeFilter ?? 'all',
            decoration: const InputDecoration(labelText: 'Route'),
            items: <DropdownMenuItem<String>>[
              const DropdownMenuItem(value: 'all', child: Text('All routes')),
              ...routes.map(
                (route) => DropdownMenuItem(
                  value: route.id,
                  child: Text(route.routeName),
                ),
              ),
            ],
            onChanged: onRouteChanged,
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String?>(
            key: ValueKey<String>('bus-${safeSelectedBusId ?? 'overview'}'),
            initialValue: safeSelectedBusId,
            decoration: const InputDecoration(labelText: 'Bus'),
            items: <DropdownMenuItem<String?>>[
              const DropdownMenuItem<String?>(
                value: null,
                child: Text('Overview'),
              ),
              ...buses.map(
                (bus) =>
                    DropdownMenuItem(value: bus.id, child: Text(bus.busNumber)),
              ),
            ],
            onChanged: onSelectBus,
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: loading ? null : onRefresh,
              icon: const Icon(Icons.refresh_rounded),
              label: Text(loading ? 'Refreshing...' : 'Refresh'),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'Tracked buses',
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          for (final bus in buses.take(10))
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(bus.busNumber),
              subtitle: Text('Status: ${_deriveStatus(bus, locations)}'),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => onSelectBus(bus.id),
            ),
        ],
      ),
    );
  }

  String _deriveStatus(Bus bus, Map<String, BusLocation> locations) {
    final location = locations[bus.id];
    if (location != null) {
      return location.isFresh ? 'active' : 'inactive';
    }
    return bus.status.toLowerCase();
  }
}
