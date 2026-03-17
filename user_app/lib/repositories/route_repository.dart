import '../models/route_model.dart';
import '../networking/dio_client.dart';
import '../networking/request_coordinator.dart';
import '../utils/json_utils.dart';

class RouteRepository {
  RouteRepository({required this.client, required this.coordinator});

  final ApiClient client;
  final RequestCoordinator coordinator;

  Future<List<TransitRoute>> listRoutes({
    bool forceRefresh = false,
    int limit = 50,
  }) {
    return coordinator.run<List<TransitRoute>>(
      key: 'routes|$limit',
      ttl: const Duration(seconds: 120),
      forceRefresh: forceRefresh,
      loader: () async {
        final response = await client.get<Map<String, dynamic>>(
          '/routes',
          queryParameters: <String, dynamic>{'limit': limit},
        );
        final items = _extractList(response.data);
        return items.map(TransitRoute.fromJson).toList(growable: false);
      },
    );
  }

  Future<TransitRoute> createRoute(Map<String, dynamic> payload) async {
    final response = await client.post<Map<String, dynamic>>(
      '/routes',
      data: payload,
    );
    coordinator.invalidatePrefix('routes|');
    return TransitRoute.fromJson(asMap(response.data));
  }

  Future<TransitRoute> updateRoute(
    String routeId,
    Map<String, dynamic> payload,
  ) async {
    final response = await client.patch<Map<String, dynamic>>(
      '/routes/$routeId',
      data: payload,
    );
    coordinator.invalidatePrefix('routes|');
    return TransitRoute.fromJson(asMap(response.data));
  }

  Future<void> deleteRoute(String routeId) async {
    await client.delete<void>('/routes/$routeId');
    coordinator.invalidatePrefix('routes|');
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic>? payload) {
    final data = payload ?? const <String, dynamic>{};
    final dynamic items = data['items'];
    if (items is List) {
      return items.map((dynamic entry) => asMap(entry)).toList(growable: false);
    }
    return const <Map<String, dynamic>>[];
  }
}
