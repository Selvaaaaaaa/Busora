import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/user.dart';

class TokenStorage {
  static const String _accessTokenKey = 'busora.access_token';
  static const String _refreshTokenKey = 'busora.refresh_token';
  static const String _userKey = 'busora.user';

  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage();

  Future<SharedPreferences> get _prefs async => SharedPreferences.getInstance();

  Future<void> persistSession({
    required String accessToken,
    required String refreshToken,
    required User user,
  }) async {
    if (kIsWeb) {
      final prefs = await _prefs;
      await prefs.setString(_accessTokenKey, accessToken);
      await prefs.remove(_refreshTokenKey);
    } else {
      await _secureStorage.write(key: _accessTokenKey, value: accessToken);
      // Rotated cookies are persisted separately in secure storage.
      await _secureStorage.delete(key: _refreshTokenKey);
    }
    final prefs = await _prefs;
    await prefs.setString(_userKey, jsonEncode(user.toJson()));
  }

  Future<void> writeAccessToken(String accessToken) async {
    if (kIsWeb) {
      final prefs = await _prefs;
      await prefs.setString(_accessTokenKey, accessToken);
      return;
    }
    await _secureStorage.write(key: _accessTokenKey, value: accessToken);
  }

  Future<String?> readAccessToken() async {
    if (kIsWeb) {
      final prefs = await _prefs;
      return prefs.getString(_accessTokenKey);
    }
    return _secureStorage.read(key: _accessTokenKey);
  }

  Future<String?> readRefreshToken() async {
    if (kIsWeb) {
      final prefs = await _prefs;
      // Discard any token saved by an older web client.
      await prefs.remove(_refreshTokenKey);
      return null;
    }
    return _secureStorage.read(key: _refreshTokenKey);
  }

  Future<User?> readUser() async {
    final prefs = await _prefs;
    final jsonText = prefs.getString(_userKey);
    if (jsonText == null || jsonText.isEmpty) {
      return null;
    }
    return User.fromJson(jsonDecode(jsonText) as Map<String, dynamic>);
  }

  Future<void> writeUser(User user) async {
    final prefs = await _prefs;
    await prefs.setString(_userKey, jsonEncode(user.toJson()));
  }

  Future<void> clear() async {
    if (kIsWeb) {
      final prefs = await _prefs;
      await prefs.remove(_accessTokenKey);
      await prefs.remove(_refreshTokenKey);
    } else {
      await _secureStorage.delete(key: _accessTokenKey);
      await _secureStorage.delete(key: _refreshTokenKey);
    }
    final prefs = await _prefs;
    await prefs.remove(_userKey);
  }
}
