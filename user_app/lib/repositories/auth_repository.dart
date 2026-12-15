import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../models/auth_session.dart';
import '../config/app_config.dart';
import '../models/user.dart';
import '../networking/dio_client.dart';
import '../utils/json_utils.dart';
import 'token_storage.dart';

class AuthRepository {
  AuthRepository({required this.client, required this.storage}) {
    client.registerTokenRefresher(refreshAccessToken);
  }

  final ApiClient client;
  final TokenStorage storage;
  Future<String?>? _refreshFuture;

  Future<String?> _nativeRefreshCookie() => client.cookieStore.loadCookie(
    Uri.parse('${AppConfig.normalizedApiBaseUrl}/auth/refresh-token'),
    'refresh_token',
  );

  Future<AuthSession?> restoreSession() async {
    try {
      final accessToken = await storage.readAccessToken();
      final refreshToken = kIsWeb ? '' : await _nativeRefreshCookie() ?? '';
      final user = await storage.readUser();
      if (accessToken == null ||
          accessToken.isEmpty ||
          (!kIsWeb && refreshToken.isEmpty) ||
          user == null) {
        return null;
      }
      return AuthSession(
        user: user,
        accessToken: accessToken,
        refreshToken: refreshToken,
      );
    } catch (_) {
      // If secure storage is corrupted or unavailable on this device,
      // clear local auth state instead of crashing during app startup.
      await storage.clear();
      return null;
    }
  }

  Future<AuthSession> login({
    required String email,
    required String password,
    String? code,
  }) async {
    final response = await client.post<Map<String, dynamic>>(
      '/auth/login',
      data: <String, dynamic>{
        'email': email,
        'password': password,
        if (kIsWeb) 'cookie_session': true,
        'second_factor_code': ?code,
      },
      options: _authOptions(skipAuth: true),
    );
    return _persistSessionFromPayload(asMap(response.data));
  }

  Future<AuthSession> register(Map<String, dynamic> payload) async {
    final response = await client.post<Map<String, dynamic>>(
      '/auth/register',
      data: {...payload, if (kIsWeb) 'cookie_session': true},
      options: _authOptions(skipAuth: true),
    );
    return _persistSessionFromPayload(asMap(response.data));
  }

  Future<void> sendOtp({required String email, required String purpose}) async {
    await client.post<void>(
      '/auth/send-otp',
      data: <String, dynamic>{'email': email, 'purpose': purpose},
      options: _authOptions(skipAuth: true),
    );
  }

  Future<String?> verifyOtp({
    required String email,
    required String otp,
    required String purpose,
  }) async {
    final response = await client.post<Map<String, dynamic>>(
      '/auth/verify-otp',
      data: <String, dynamic>{'email': email, 'otp': otp, 'purpose': purpose},
      options: _authOptions(skipAuth: true),
    );
    return response.data?['registration_proof'] as String?;
  }

  Future<void> resetPassword({
    required String email,
    required String otp,
    required String newPassword,
  }) async {
    await client.post<void>(
      '/auth/reset-password',
      data: <String, dynamic>{
        'email': email,
        'otp': otp,
        'new_password': newPassword,
      },
      options: _authOptions(skipAuth: true),
    );
  }

  Future<String?> refreshAccessToken() {
    _refreshFuture ??= _refreshAccessTokenInternal().whenComplete(() {
      _refreshFuture = null;
    });
    return _refreshFuture!;
  }

  Future<void> logout() async {
    try {
      final csrf = await client.readCsrfToken();
      await client.post<void>(
        '/auth/logout',
        options: _authOptions(
          skipRefresh: true,
        ).copyWith(headers: {'X-CSRF-Token': ?csrf}),
      );
    } catch (_) {
      // Local cleanup still matters if the backend logout request fails.
    }
    try {
      await client.cookieStore.clear();
    } finally {
      await storage.clear();
    }
  }

  Future<String?> _refreshAccessTokenInternal() async {
    final csrfToken = await client.readCsrfToken();
    if (csrfToken == null || csrfToken.isEmpty) {
      return null;
    }

    final response = await client.post<Map<String, dynamic>>(
      '/auth/refresh-token',
      data: const <String, dynamic>{},
      options: _authOptions(
        skipAuth: true,
        skipRefresh: true,
        extraHeaders: <String, Object>{'X-CSRF-Token': csrfToken},
      ),
    );
    final token = asString(asMap(response.data)['access_token']);
    if (token != null && token.isNotEmpty) {
      await storage.writeAccessToken(token);
    }
    return token;
  }

  Options _authOptions({
    bool skipAuth = false,
    bool skipRefresh = false,
    Map<String, Object>? extraHeaders,
  }) {
    return Options(
      headers: extraHeaders,
      extra: <String, Object>{
        'skipAuth': skipAuth,
        'skipRefresh': skipRefresh || skipAuth,
      },
    );
  }

  Future<AuthSession> _persistSessionFromPayload(
    Map<String, dynamic> payload,
  ) async {
    final user = User.fromJson(asMap(payload['user']));
    final accessToken = asString(payload['access_token']) ?? '';
    final refreshToken = kIsWeb ? '' : await _nativeRefreshCookie() ?? '';
    final session = AuthSession(
      user: user,
      accessToken: accessToken,
      refreshToken: refreshToken,
    );
    await storage.persistSession(
      accessToken: accessToken,
      refreshToken: refreshToken,
      user: user,
    );
    return session;
  }
}
