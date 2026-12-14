import 'dart:convert';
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
  }) async {
    final Map<String, dynamic> body = {
      'bus_id': busId,
      'latitude': latitude,
      'longitude': longitude,
      'driver_id': driverId,
    };
    if (speed != null) body['speed'] = speed;
    if (timestamp != null) body['timestamp'] = timestamp;
    final url = SessionService.authUri('/bus-locations-realtime/update');
    Future<http.Response> publish(String token) => http
        .post(
          url,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token'
          },
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 12));

    final token = await SessionService.getToken();
    if (token == null) return http.Response('', 401);
    final response = await publish(token);
    if (response.statusCode != 401) return response;

    final renewed = await SessionService.getToken(rejectedToken: token);
    if (renewed == null) return response;
    return publish(renewed);
  }

  // Example: Get assigned bus
  static Future<http.Response> getAssignedBus(String token) async {
    return await http.get(
      Uri.parse(AppConfig.apiUrl('/bus/driver/assigned-bus')),
      headers: {'Authorization': 'Bearer $token'},
    );
  }
}
