import 'dart:convert';
import 'dart:developer' as developer;
import 'package:http/http.dart' as http;
import 'session_service.dart';
import '../config.dart';

class ApiService {
  static List<dynamic> _extractList(dynamic decoded) {
    if (decoded is List) return decoded;
    if (decoded is Map<String, dynamic>) {
      final items = decoded['items'];
      if (items is List) return items;
    }
    return const [];
  }

  // Update driver online/offline status
  static Future<bool> updateDriverStatus(
      {required String userId, required bool online}) async {
    final token = await SessionService.getToken();
    final response = await http.post(
      Uri.parse(AppConfig.apiUrl('/drivers/status')),
      headers: {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      },
      body: jsonEncode({'user_id': userId, 'online': online}),
    );
    return response.statusCode == 200;
  }

  // Get assigned bus for a driver by userId
  static Future<Map<String, dynamic>?> getAssignedBusForUser(
      String userId) async {
    final token = await SessionService.getToken();
    final response = await http.get(
      Uri.parse(AppConfig.apiUrl('/buses')),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      final buses = _extractList(decoded);
      final assigned = buses.firstWhere(
        (bus) => bus['driverId'] == userId,
        orElse: () => null,
      );
      return assigned;
    } else {
      return null;
    }
  }

  // Example: Driver login
  static Future<http.Response> loginDriver(Map<String, dynamic> data) async {
    return await http.post(
      Uri.parse(AppConfig.apiUrl('/driver/login')),
      body: data,
    );
  }

  // Update bus location (integrated with backend)
  static Future<http.Response> updateLocation({
    required String busId,
    required double latitude,
    required double longitude,
    required String driverId,
    double? speed,
    int? timestamp,
    String? token,
  }) async {
    final Map<String, dynamic> body = {
      'bus_id': busId,
      'latitude': latitude,
      'longitude': longitude,
      'driver_id': driverId,
    };
    if (speed != null) body['speed'] = speed;
    if (timestamp != null) body['timestamp'] = timestamp;
    final url = AppConfig.apiUrl('/bus-locations-realtime/update');
    developer.log(
      '[GPS] Sending location update -> $url | bus_id=$busId driver_id=$driverId lat=$latitude lng=$longitude speed=${speed ?? 0}',
      name: 'ApiService.updateLocation',
    );
    final response = await http.post(
      Uri.parse(url),
      headers: {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      },
      body: jsonEncode(body),
    );
    developer.log(
      '[GPS] Location update response <- ${response.statusCode} ${response.reasonPhrase ?? ''}',
      name: 'ApiService.updateLocation',
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      developer.log(
        '[GPS] Location update failed body <- ${response.body}',
        name: 'ApiService.updateLocation',
      );
    }
    return response;
  }

  // Example: Get assigned bus
  static Future<http.Response> getAssignedBus(String token) async {
    return await http.get(
      Uri.parse(AppConfig.apiUrl('/bus/driver/assigned-bus')),
      headers: {'Authorization': 'Bearer $token'},
    );
  }
}
