import 'dart:convert';

import 'package:web_socket_channel/web_socket_channel.dart';

import '../config/app_config.dart';
import '../models/bus_location.dart';
import '../networking/dio_client.dart';
import '../networking/request_coordinator.dart';
import '../utils/json_utils.dart';

class EtaResult {
  const EtaResult({this.etaMinutes, this.distanceKm, this.usedSpeed});

  final double? etaMinutes;
  final double? distanceKm;
  final double? usedSpeed;

  factory EtaResult.fromJson(Map<String, dynamic> json) {
    return EtaResult(
      etaMinutes: asDouble(json['eta_minutes']),
      distanceKm: asDouble(json['distance_km']),
      usedSpeed: asDouble(json['used_speed']),
    );
  }
}

class TrackingRepository {
  TrackingRepository({required this.client, required this.coordinator});

  final ApiClient client;
  final RequestCoordinator coordinator;

  Future<List<BusLocation>> listLocations({
    bool forceRefresh = false,
    int limit = 50,
    List<String> busIds = const <String>[],
  }) {
    final normalizedIds =
        busIds
            .map((String id) => id.trim())
            .where((String id) => id.isNotEmpty)
            .toList()
          ..sort();
    final cacheKey = 'bus-locations|$limit|${normalizedIds.join(',')}';
    return coordinator.run<List<BusLocation>>(
      key: cacheKey,
      ttl: const Duration(seconds: 4),
      forceRefresh: forceRefresh,
      loader: () async {
        final response = await client.get<Map<String, dynamic>>(
          '/bus-locations-realtime',
          queryParameters: <String, dynamic>{
            'limit': limit,
            if (normalizedIds.isNotEmpty) 'bus_ids': normalizedIds.join(','),
          },
        );
        final items =
            (asMap(response.data)['items'] as List<dynamic>? ??
                    const <dynamic>[])
                .map((dynamic entry) => BusLocation.fromJson(asMap(entry)))
                .toList(growable: false);
        return items;
      },
    );
  }

  Future<BusLocation?> getLocation(String busId, {bool forceRefresh = false}) {
    return coordinator.run<BusLocation?>(
      key: 'bus-location|$busId',
      ttl: const Duration(seconds: 2),
      forceRefresh: forceRefresh,
      loader: () async {
        final response = await client.get<Map<String, dynamic>>(
          '/bus-locations-realtime/$busId',
        );
        return BusLocation.fromJson(asMap(response.data));
      },
    );
  }

  WebSocketChannel connectBusLocation(String busId) {
    final uri = Uri.parse(
      '${AppConfig.wsBaseUrl}/ws/bus-location/${Uri.encodeComponent(busId)}',
    );
    return WebSocketChannel.connect(uri);
  }

  BusLocation? parseSocketPayload(dynamic payload, String busId) {
    try {
      if (payload == null) {
        return null;
      }
      final decoded = payload is String ? jsonDecode(payload) : payload;
      final map = asMap(decoded);
      if (map.isEmpty) {
        return null;
      }
      return BusLocation.fromJson(<String, dynamic>{'bus_id': busId, ...map});
    } catch (_) {
      return null;
    }
  }

  Future<EtaResult> getEta({
    required BusLocation location,
    required String routeId,
    double? speed,
  }) async {
    final response = await client.post<Map<String, dynamic>>(
      '/bus-eta',
      data: <String, dynamic>{
        'bus_lat': location.latitude,
        'bus_lon': location.longitude,
        'speed_mps': location.speed,
        if (location.speed == null) 'speed': speed,
        'route_id': routeId,
      },
    );
    return EtaResult.fromJson(asMap(response.data));
  }

  Future<String> reverseGeocode({
    required double latitude,
    required double longitude,
  }) async {
    try {
      final response = await client.get<Map<String, dynamic>>(
        '/reverse-geocode',
        queryParameters: <String, dynamic>{'lat': latitude, 'lon': longitude},
      );
      final payload = asMap(response.data);
      return asString(payload['display_name']) ?? '$latitude, $longitude';
    } catch (_) {
      return '$latitude, $longitude';
    }
  }
}
