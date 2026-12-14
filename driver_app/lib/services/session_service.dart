import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import '../config.dart';
import 'package:shared_preferences/shared_preferences.dart';

class SessionService {
  static const _authTokenKey = 'auth_token';
  static const _userIdKey = 'user_id';
  static const _driverOnlineKey = 'driver_online';
  static const _backgroundEnabledKey = 'background_tracking_enabled';
  static const _backgroundUserIdKey = 'background_tracking_user_id';
  static const _backgroundBusIdKey = 'background_tracking_bus_id';
  static const _backgroundIntervalKey = 'background_tracking_interval_seconds';

  static const _storage = FlutterSecureStorage(
    iOptions: IOSOptions(
        accessibility: KeychainAccessibility.first_unlock_this_device),
  );
  static const _sessionIdKey = 'driver_session_id';
  static final _refreshes = <String, Future<String?>>{};
  static final _retryAfter = <String, DateTime>{};

  static Uri authUri(String path) {
    final uri = Uri.parse(AppConfig.apiUrl(path));
    if (uri.scheme == 'https' ||
        (!kReleaseMode &&
            uri.scheme == 'http' &&
            {'localhost', '127.0.0.1', '10.0.2.2', '::1'}.contains(uri.host))) {
      return uri;
    }
    throw StateError('Driver sessions require an HTTPS API URL.');
  }

  static Future<SharedPreferences> _preferences() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.reload();
    return prefs;
  }

  static String _credentialKey(String id) => 'driver_credentials_$id';

  static Future<Map<String, dynamic>?> _credentials(String id) async {
    final stored = await _storage.read(key: _credentialKey(id));
    return stored == null ? null : jsonDecode(stored) as Map<String, dynamic>;
  }

  static Future<void> saveSession({
    required String token,
    required String refreshToken,
    required String sessionKey,
    required String userId,
  }) async {
    final id = _claims(refreshToken)['driver_session'];
    if (id is! String || id.isEmpty) throw StateError('Missing driver session');
    final prefs = await _preferences();
    final previous = prefs.getString(_sessionIdKey);
    await _storage.write(
        key: _credentialKey(id),
        value: jsonEncode({
          'access_token': token,
          'refresh_token': refreshToken,
          'session_key': sessionKey,
          'user_id': userId,
        }));
    await prefs.setString(_sessionIdKey, id);
    if (previous != null && previous != id) {
      await _storage.delete(key: _credentialKey(previous));
    }
    await prefs.remove(_authTokenKey);
    await prefs.remove(_userIdKey);
  }

  static Map<String, dynamic> _claims(String token) {
    try {
      return jsonDecode(utf8.decode(
              base64Url.decode(base64Url.normalize(token.split('.')[1]))))
          as Map<String, dynamic>;
    } catch (_) {
      return {};
    }
  }

  static Future<String?> getToken({String? rejectedToken}) async {
    final id = (await _preferences()).getString(_sessionIdKey);
    if (id == null) return null;
    final session = await _credentials(id);
    if (session == null) return null;
    final token = session['access_token'] as String;
    final expiry = _claims(token)['exp'];
    final now = DateTime.now();
    if (token != rejectedToken &&
        expiry is int &&
        expiry * 1000 > now.millisecondsSinceEpoch + 15000) {
      return token;
    }
    final retry = _retryAfter[id];
    if (retry != null && now.isBefore(retry)) {
      throw const TemporaryDriverSessionFailure();
    }
    return _refreshes.putIfAbsent(
        id,
        () => _refresh(id, session).whenComplete(() {
              _refreshes.remove(id);
            }));
  }

  static Future<String?> _refresh(
      String id, Map<String, dynamic> session) async {
    http.Response response;
    try {
      response = await http
          .post(
            authUri('/auth/driver/refresh'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'refresh_token': session['refresh_token'],
              'session_key': session['session_key'],
            }),
          )
          .timeout(const Duration(seconds: 12));
    } on http.ClientException {
      _retryAfter[id] = DateTime.now().add(const Duration(seconds: 5));
      throw const TemporaryDriverSessionFailure();
    } on TimeoutException {
      _retryAfter[id] = DateTime.now().add(const Duration(seconds: 5));
      throw const TemporaryDriverSessionFailure();
    }
    if ((await _preferences()).getString(_sessionIdKey) != id) return null;
    final stored = await _credentials(id);
    if (stored == null) return null;
    if (stored['refresh_token'] != session['refresh_token']) {
      return stored['access_token'] as String;
    }
    if (response.statusCode == 401 || response.statusCode == 403) {
      await _clearSession(id);
      return null;
    }
    if (response.statusCode != 200) {
      _retryAfter[id] = DateTime.now().add(const Duration(seconds: 5));
      throw const TemporaryDriverSessionFailure();
    }
    final rotated = jsonDecode(response.body) as Map<String, dynamic>;
    final access = rotated['access_token'] as String;
    final refresh = rotated['refresh_token'] as String;
    await _storage.write(
        key: _credentialKey(id),
        value: jsonEncode({
          ...session,
          'access_token': access,
          'refresh_token': refresh,
        }));
    _retryAfter.remove(id);
    // Logout in another isolate can finish during the secure storage write.
    if ((await _preferences()).getString(_sessionIdKey) != id) {
      await _storage.delete(key: _credentialKey(id));
      return null;
    }
    return access;
  }

  static Future<String?> getUserId() async {
    final id = (await _preferences()).getString(_sessionIdKey);
    return id == null ? null : (await _credentials(id))?['user_id'] as String?;
  }

  static Future<bool> hasActiveSession() async {
    final prefs = await _preferences();
    if (prefs.getString(_sessionIdKey) == null) {
      if (prefs.containsKey(_authTokenKey)) await prefs.remove(_authTokenKey);
      if (prefs.containsKey(_userIdKey)) await prefs.remove(_userIdKey);
      return false;
    }
    return await getUserId() != null;
  }

  static Future<void> setDriverOnline(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_driverOnlineKey, value);
  }

  static Future<bool> isDriverOnline() async {
    final prefs = await _preferences();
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
    final id = (await _preferences()).getString(_sessionIdKey);
    if (id == null) return;
    final session = await _credentials(id);
    await _clearSession(id);
    if (session == null) return;
    try {
      await http
          .post(
            authUri('/auth/driver/logout'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'refresh_token': session['refresh_token'],
              'session_key': session['session_key'],
            }),
          )
          .timeout(const Duration(seconds: 5));
    } on http.ClientException {
      // Local sign-out and tracking shutdown already completed.
    } on TimeoutException {
      // Local sign-out and tracking shutdown already completed.
    }
  }

  static Future<void> _clearSession(String id) async {
    final prefs = await _preferences();
    if (prefs.getString(_sessionIdKey) != id) return;
    await prefs.remove(_sessionIdKey);
    await prefs.remove(_driverOnlineKey);
    await clearBackgroundTrackingConfig();
    await _storage.delete(key: _credentialKey(id));
    _retryAfter.remove(id);
  }
}

class TemporaryDriverSessionFailure implements Exception {
  const TemporaryDriverSessionFailure();

  @override
  String toString() => 'Session renewal is temporarily unavailable. Retrying.';
}
