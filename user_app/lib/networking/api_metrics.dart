import 'dart:developer' as developer;

import '../config/app_config.dart';

class ApiMetrics {
  ApiMetrics._();

  static final ApiMetrics instance = ApiMetrics._();

  final Map<String, int> counters = <String, int>{};
  final Map<String, int> timingsMs = <String, int>{};

  void increment(String key, {int amount = 1}) {
    counters[key] = (counters[key] ?? 0) + amount;
  }

  void recordTiming(String key, Duration duration) {
    timingsMs[key] = duration.inMilliseconds;
  }

  void log(String message, [Object? error, StackTrace? stackTrace]) {
    if (!AppConfig.trackingDebug) {
      return;
    }
    developer.log(
      message,
      name: 'Busora.API',
      error: error,
      stackTrace: stackTrace,
    );
  }
}
