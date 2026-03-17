import '../utils/json_utils.dart';

class TransitRoute {
  const TransitRoute({
    required this.id,
    required this.routeName,
    required this.startLatitude,
    required this.startLongitude,
    required this.endLatitude,
    required this.endLongitude,
    this.stops = const <RouteStop>[],
    this.totalDistanceKm,
    this.speedLimit,
  });

  final String id;
  final String routeName;
  final double startLatitude;
  final double startLongitude;
  final double endLatitude;
  final double endLongitude;
  final List<RouteStop> stops;
  final double? totalDistanceKm;
  final double? speedLimit;

  factory TransitRoute.fromJson(Map<String, dynamic> json) {
    final rawStops = json['stops'];
    return TransitRoute(
      id: asString(json['id']) ?? '',
      routeName:
          asString(json['route_name']) ?? asString(json['routeName']) ?? '',
      startLatitude: asDouble(json['start_latitude']) ?? 0,
      startLongitude: asDouble(json['start_longitude']) ?? 0,
      endLatitude: asDouble(json['end_latitude']) ?? 0,
      endLongitude: asDouble(json['end_longitude']) ?? 0,
      stops: rawStops is List
          ? rawStops.map((dynamic stop) => RouteStop.fromDynamic(stop)).toList()
          : const <RouteStop>[],
      totalDistanceKm: asDouble(json['total_distance_km']),
      speedLimit: asDouble(json['speed_limit']),
    );
  }
}

class RouteStop {
  const RouteStop({this.name, this.latitude, this.longitude});

  final String? name;
  final double? latitude;
  final double? longitude;

  factory RouteStop.fromDynamic(dynamic value) {
    if (value is String) {
      return RouteStop(name: value);
    }
    final json = asMap(value);
    return RouteStop(
      name: asString(json['name']),
      latitude: asDouble(json['latitude']),
      longitude: asDouble(json['longitude']),
    );
  }
}
