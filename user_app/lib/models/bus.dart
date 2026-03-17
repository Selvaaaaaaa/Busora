import '../utils/json_utils.dart';

class Bus {
  const Bus({
    required this.id,
    required this.busNumber,
    required this.status,
    this.routeName,
    this.routeIds = const <String>[],
    this.speed,
    this.capacity,
    this.currentOccupancy,
    this.driverId,
    this.lastUpdated,
  });

  final String id;
  final String busNumber;
  final String status;
  final String? routeName;
  final List<String> routeIds;
  final double? speed;
  final int? capacity;
  final int? currentOccupancy;
  final String? driverId;
  final String? lastUpdated;

  factory Bus.fromJson(Map<String, dynamic> json) {
    final busNumber =
        asString(json['busNumber']) ??
        asString(json['number']) ??
        asString(json['id']) ??
        '';
    return Bus(
      id: asString(json['id']) ?? busNumber,
      busNumber: busNumber,
      status: asString(json['status']) ?? 'inactive',
      routeName: asString(json['route']),
      routeIds: asStringList(json['routeIds']),
      speed: asDouble(json['speed']),
      capacity: asInt(json['capacity']),
      currentOccupancy: asInt(json['currentOccupancy']),
      driverId: asString(json['driverId']),
      lastUpdated: asString(json['lastUpdated']),
    );
  }
}
