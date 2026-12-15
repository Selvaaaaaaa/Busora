import 'dart:convert';
import 'package:http/http.dart' as http;
import 'session_service.dart';
import '../config.dart';

class ApiService {
  static bool locationAccepted(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) return false;
    if (response.body.isEmpty) return true;
    final data = jsonDecode(response.body);
    return data is Map && data['accepted'] != false && data['success'] != false;
  }

  // Update driver online/offline status
  static Future<bool> updateDriverStatus(
      {required String userId, required bool online}) async {
    final token = await SessionService.getToken();
    final response = await http
        .post(
          Uri.parse(AppConfig.apiUrl('/drivers/status')),
          headers: {
            'Content-Type': 'application/json',
            if (token != null) 'Authorization': 'Bearer $token',
          },
          body: jsonEncode({'user_id': userId, 'online': online}),
        )
        .timeout(const Duration(seconds: 8));
    return response.statusCode == 200;
  }

  // Get assigned bus for a driver by userId
  static Future<Map<String, dynamic>?> getAssignedBusForUser(
      String userId) async {
    final token = await SessionService.getToken();
    if (token == null || await SessionService.getUserId() != userId) {
      return null;
    }
    final response = await http.get(
      SessionService.authUri('/drivers/assigned-bus'),
      headers: {'Authorization': 'Bearer $token'},
    ).timeout(const Duration(seconds: 10));
    if (response.statusCode == 404) return null;
    if (response.statusCode != 200) {
      throw Exception('Cannot load bus assignment');
    }
    return jsonDecode(response.body) as Map<String, dynamic>;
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
}
