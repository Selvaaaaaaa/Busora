import '../config/app_config.dart';
import '../utils/json_utils.dart';

class BusLocation {
  const BusLocation({
    required this.busId,
    required this.latitude,
    required this.longitude,
    this.speed,
    this.timestampMs,
    this.driverId,
  });

  final String busId;
  final double latitude;
  final double longitude;
  final double? speed;
  final int? timestampMs;
  final String? driverId;

  bool get isFresh {
    if (timestampMs == null) {
      return false;
    }
    return DateTime.now().millisecondsSinceEpoch - timestampMs! <=
        AppConfig.busActiveThresholdMs;
  }

  factory BusLocation.fromJson(Map<String, dynamic> json) {
    return BusLocation(
      busId: asString(json['bus_id']) ?? asString(json['id']) ?? '',
      latitude: asDouble(json['latitude']) ?? 0,
      longitude: asDouble(json['longitude']) ?? 0,
      speed: asDouble(json['speed']),
      timestampMs: normalizeTimestampMs(json['timestamp']),
      driverId: asString(json['driver_id']),
    );
  }

  BusLocation copyWith({
    String? busId,
    double? latitude,
    double? longitude,
    double? speed,
    int? timestampMs,
    String? driverId,
  }) {
    return BusLocation(
      busId: busId ?? this.busId,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      speed: speed ?? this.speed,
      timestampMs: timestampMs ?? this.timestampMs,
      driverId: driverId ?? this.driverId,
    );
  }
}
