import 'package:shared_preferences/shared_preferences.dart';

class SessionService {
  static const _authTokenKey = 'auth_token';
  static const _userIdKey = 'user_id';
  static const _driverOnlineKey = 'driver_online';
  static const _backgroundEnabledKey = 'background_tracking_enabled';
  static const _backgroundUserIdKey = 'background_tracking_user_id';
  static const _backgroundBusIdKey = 'background_tracking_bus_id';
  static const _backgroundIntervalKey = 'background_tracking_interval_seconds';

  static Future<void> saveSession(
      {required String token, required String userId}) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_authTokenKey, token);
    await prefs.setString(_userIdKey, userId);
  }

  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_authTokenKey);
  }

  static Future<String?> getUserId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_userIdKey);
  }

  static Future<bool> hasActiveSession() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(_authTokenKey);
    final userId = prefs.getString(_userIdKey);
    return (token?.isNotEmpty ?? false) && (userId?.isNotEmpty ?? false);
  }

  static Future<void> setDriverOnline(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_driverOnlineKey, value);
  }

  static Future<bool> isDriverOnline() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_driverOnlineKey) ?? false;
  }

  static Future<void> saveBackgroundTrackingConfig({
    required bool enabled,
    required String userId,
    required String busId,
    required int intervalSeconds,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_backgroundEnabledKey, enabled);
    await prefs.setString(_backgroundUserIdKey, userId);
    await prefs.setString(_backgroundBusIdKey, busId);
    await prefs.setInt(_backgroundIntervalKey, intervalSeconds);
  }

  static Future<Map<String, dynamic>> getBackgroundTrackingConfig() async {
    final prefs = await SharedPreferences.getInstance();
    return {
      'enabled': prefs.getBool(_backgroundEnabledKey) ?? false,
      'userId': prefs.getString(_backgroundUserIdKey),
      'busId': prefs.getString(_backgroundBusIdKey),
      'intervalSeconds': prefs.getInt(_backgroundIntervalKey) ?? 5,
    };
  }

  static Future<void> clearBackgroundTrackingConfig() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_backgroundEnabledKey);
    await prefs.remove(_backgroundUserIdKey);
    await prefs.remove(_backgroundBusIdKey);
    await prefs.remove(_backgroundIntervalKey);
  }

  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await clearBackgroundTrackingConfig();
    await prefs.remove(_driverOnlineKey);
    await prefs.remove(_authTokenKey);
    await prefs.remove(_userIdKey);
  }
}
