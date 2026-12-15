import 'dart:async';
import 'dart:math';

import 'package:dio/dio.dart';

import 'api_metrics.dart';

class RetryBackoff {
  RetryBackoff({
    this.maxAttempts = 4,
    this.maxDelay = const Duration(seconds: 15),
  });

  final int maxAttempts;
  final Duration maxDelay;
  final Random _random = Random();

  Future<T> run<T>(String tag, Future<T> Function() operation) async {
    Object? lastError;

    for (var attempt = 1; attempt <= maxAttempts; attempt++) {
      final stopwatch = Stopwatch()..start();
      try {
        final result = await operation();
        stopwatch.stop();
        ApiMetrics.instance.recordTiming('request.$tag', stopwatch.elapsed);
        return result;
      } catch (error) {
        stopwatch.stop();
        ApiMetrics.instance.increment('request.failures');
        ApiMetrics.instance.increment('request.failures.$tag');
        ApiMetrics.instance.recordTiming('request.$tag', stopwatch.elapsed);
        lastError = error;

        // A lost response to a write does not mean the server rejected it.
        if (!tag.startsWith('GET ') ||
            !_shouldRetry(error) ||
            attempt == maxAttempts) {
          rethrow;
        }

        final delay = _delayForAttempt(attempt, error);
        ApiMetrics.instance.increment('request.retries');
        ApiMetrics.instance.increment('request.retries.$tag');
        ApiMetrics.instance.log(
          'Retrying $tag in ${delay.inMilliseconds}ms (attempt $attempt/$maxAttempts)',
        );
        await Future<void>.delayed(delay);
      }
    }

    throw lastError ??
        StateError('RetryBackoff exhausted without captured error');
  }

  bool _shouldRetry(Object error) {
    if (error is TimeoutException) {
      return true;
    }
    if (error is DioException) {
      final statusCode = error.response?.statusCode;
      return error.type == DioExceptionType.connectionError ||
          error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.receiveTimeout ||
          statusCode == 429 ||
          statusCode == 503;
    }
    return false;
  }

  Duration _delayForAttempt(int attempt, Object error) {
    if (error is DioException) {
      final retryAfter = error.response?.headers.value('retry-after');
      final retryAfterSeconds = int.tryParse(retryAfter ?? '');
      if (retryAfterSeconds != null && retryAfterSeconds > 0) {
        return Duration(seconds: retryAfterSeconds);
      }
    }

    final exponentialMs = 500 * (1 << (attempt - 1));
    final jitterMs = _random.nextInt(350);
    final computed = Duration(milliseconds: exponentialMs + jitterMs);
    return computed > maxDelay ? maxDelay : computed;
  }
}
