import '../models/bus.dart';
import '../networking/dio_client.dart';
import '../networking/request_coordinator.dart';
import '../utils/json_utils.dart';

class BusRepository {
  BusRepository({required this.client, required this.coordinator});

  final ApiClient client;
  final RequestCoordinator coordinator;

  Future<List<Bus>> listBuses({
    bool forceRefresh = false,
    int limit = 50,
    String? status,
    String? routeId,
  }) {
    final cacheKey = 'buses|$limit|${status ?? ''}|${routeId ?? ''}';
    return coordinator.run<List<Bus>>(
      key: cacheKey,
      ttl: const Duration(seconds: 20),
      forceRefresh: forceRefresh,
      loader: () async {
        final response = await client.get<Map<String, dynamic>>(
          '/buses',
          queryParameters: <String, dynamic>{
            'limit': limit,
            if (status != null && status.isNotEmpty) 'status': status,
            if (routeId != null && routeId.isNotEmpty) 'route_id': routeId,
          },
        );
        final items = _extractList(response.data);
        return items.map(Bus.fromJson).toList(growable: false);
      },
    );
  }

  Future<Bus> getBus(String busId) async {
    final response = await client.get<Map<String, dynamic>>('/buses/$busId');
    return Bus.fromJson(asMap(response.data));
  }

  Future<Bus> createBus(Map<String, dynamic> payload) async {
    final response = await client.post<Map<String, dynamic>>(
      '/buses',
      data: payload,
    );
    coordinator.invalidatePrefix('buses|');
    return Bus.fromJson(asMap(response.data));
  }

  Future<Bus> updateBus(String busId, Map<String, dynamic> payload) async {
    final response = await client.patch<Map<String, dynamic>>(
      '/buses/$busId',
      data: payload,
    );
    coordinator.invalidatePrefix('buses|');
    return Bus.fromJson(asMap(response.data));
  }

  Future<void> deleteBus(String busId) async {
    await client.delete<void>('/buses/$busId');
    coordinator.invalidatePrefix('buses|');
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
