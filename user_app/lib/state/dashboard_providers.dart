import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/admin_analytics.dart';
import '../models/bus.dart';
import '../models/bus_location.dart';
import '../models/route_model.dart';
import 'app_providers.dart';

class DashboardSummary {
  const DashboardSummary({
    required this.analytics,
    required this.buses,
    required this.routes,
    required this.locations,
  });

  final AdminAnalytics analytics;
  final List<Bus> buses;
  final List<TransitRoute> routes;
  final List<BusLocation> locations;
}

final adminDashboardProvider = FutureProvider<DashboardSummary>((
  Ref ref,
) async {
  final adminRepository = ref.watch(adminRepositoryProvider);
  final busRepository = ref.watch(busRepositoryProvider);
  final routeRepository = ref.watch(routeRepositoryProvider);
  final trackingRepository = ref.watch(trackingRepositoryProvider);

  final results = await Future.wait<dynamic>(<Future<dynamic>>[
    adminRepository.getAnalytics(),
    busRepository.listBuses(limit: 50),
    routeRepository.listRoutes(limit: 50),
    trackingRepository.listLocations(limit: 50),
  ]);

  return DashboardSummary(
    analytics: results[0] as AdminAnalytics,
    buses: results[1] as List<Bus>,
    routes: results[2] as List<TransitRoute>,
    locations: results[3] as List<BusLocation>,
  );
});
