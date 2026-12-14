import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../config/app_config.dart';
import '../repositories/token_storage.dart';
import 'api_metrics.dart';
import 'cookie_store_stub.dart' if (dart.library.io) 'cookie_store_io.dart';
import 'csrf_cookie_stub.dart'
    if (dart.library.html) 'csrf_cookie_web.dart'
    as csrf_cookie;
import 'dio_adapter_stub.dart' if (dart.library.html) 'dio_adapter_web.dart';
import 'retry_backoff.dart';

typedef TokenRefresher = Future<String?> Function();

class ApiClient {
  ApiClient({required this.tokenStorage, RetryBackoff? retryBackoff})
    : retryBackoff = retryBackoff ?? RetryBackoff(),
      cookieStore = createCookieStore(),
      dio = Dio(
        BaseOptions(
          baseUrl: AppConfig.normalizedApiBaseUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 10),
          sendTimeout: const Duration(seconds: 20),
          contentType: Headers.jsonContentType,
          headers: <String, Object>{'Accept': 'application/json'},
        ),
      ) {
    configurePlatformAdapter(dio);
    cookieStore.attach(dio);
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          if (kIsWeb &&
              const bool.fromEnvironment('SAME_ORIGIN_AUTH') &&
              options.path.startsWith('/auth/')) {
            options.baseUrl = '${Uri.base.origin}/api';
          }
          options.extra['startedAt'] = DateTime.now();
          try {
            final token = await tokenStorage.readAccessToken();
            if (token != null &&
                token.isNotEmpty &&
                options.extra['skipAuth'] != true) {
              options.headers['Authorization'] = 'Bearer $token';
            }
          } catch (error, stackTrace) {
            ApiMetrics.instance.log(
              'Failed to read access token',
              error,
              stackTrace,
            );
          }
          handler.next(options);
        },
        onResponse: (response, handler) {
          _recordDuration(response.requestOptions);
          handler.next(response);
        },
        onError: (error, handler) async {
          _recordDuration(error.requestOptions);
          final shouldRefresh =
              error.response?.statusCode == 401 &&
              error.requestOptions.extra['skipRefresh'] != true &&
              error.requestOptions.extra['replayed'] != true &&
              _tokenRefresher != null;

          if (shouldRefresh) {
            try {
              final refreshedToken = await _tokenRefresher!.call();
              if (refreshedToken != null && refreshedToken.isNotEmpty) {
                error.requestOptions.headers['Authorization'] =
                    'Bearer $refreshedToken';
                error.requestOptions.extra['replayed'] = true;
                final replay = await dio.fetch<dynamic>(error.requestOptions);
                handler.resolve(replay);
                return;
              }
            } catch (refreshError, refreshStack) {
              ApiMetrics.instance.log(
                'Token refresh failed',
                refreshError,
                refreshStack,
              );
            }
          }

          handler.next(error);
        },
      ),
    );
  }

  final Dio dio;
  final RetryBackoff retryBackoff;
  final TokenStorage tokenStorage;
  final AppCookieStore cookieStore;
  TokenRefresher? _tokenRefresher;

  void registerTokenRefresher(TokenRefresher refresher) {
    _tokenRefresher = refresher;
  }

  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) {
    return retryBackoff.run<Response<T>>(
      'GET $path',
      () =>
          dio.get<T>(path, queryParameters: queryParameters, options: options),
    );
  }

  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) {
    return retryBackoff.run<Response<T>>(
      'POST $path',
      () => dio.post<T>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      ),
    );
  }

  Future<Response<T>> patch<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) {
    return retryBackoff.run<Response<T>>(
      'PATCH $path',
      () => dio.patch<T>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      ),
    );
  }

  Future<Response<T>> delete<T>(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) {
    return retryBackoff.run<Response<T>>(
      'DELETE $path',
      () => dio.delete<T>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      ),
    );
  }

  Future<String?> readCsrfToken() async {
    if (kIsWeb) {
      return csrf_cookie.readCsrfTokenFromWeb();
    }
    return cookieStore.loadCookie(
      Uri.parse('${AppConfig.normalizedApiBaseUrl}/auth/refresh-token'),
      'csrf_token',
    );
  }

  void _recordDuration(RequestOptions options) {
    final startedAt = options.extra['startedAt'];
    if (startedAt is DateTime) {
      ApiMetrics.instance.recordTiming(
        '${options.method} ${options.path}',
        DateTime.now().difference(startedAt),
      );
    }
  }
}
