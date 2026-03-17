import 'dart:async';

import 'api_metrics.dart';

class RequestCoordinator {
  final Map<String, _CacheEntry<dynamic>> _cache =
      <String, _CacheEntry<dynamic>>{};
  final Map<String, Future<dynamic>> _inFlight = <String, Future<dynamic>>{};

  Future<T> run<T>({
    required String key,
    required Duration ttl,
    required Future<T> Function() loader,
    bool forceRefresh = false,
  }) async {
    final now = DateTime.now();
    final cached = _cache[key];
    if (!forceRefresh && cached != null && cached.expiresAt.isAfter(now)) {
      ApiMetrics.instance.increment('cache.hit');
      ApiMetrics.instance.increment('cache.hit.$key');
      return cached.value as T;
    }

    final existing = _inFlight[key];
    if (existing != null) {
      ApiMetrics.instance.increment('cache.dedupe');
      ApiMetrics.instance.increment('cache.dedupe.$key');
      return existing as Future<T>;
    }

    ApiMetrics.instance.increment('cache.miss');
    ApiMetrics.instance.increment('cache.miss.$key');
    final future = loader()
        .then((value) {
          _cache[key] = _CacheEntry<dynamic>(
            value: value,
            expiresAt: DateTime.now().add(ttl),
          );
          return value;
        })
        .whenComplete(() {
          _inFlight.remove(key);
        });

    _inFlight[key] = future;
    return future;
  }

  void invalidatePrefix(String prefix) {
    final keys = _cache.keys
        .where((key) => key.startsWith(prefix))
        .toList(growable: false);
    for (final key in keys) {
      _cache.remove(key);
    }
  }
}

class _CacheEntry<T> {
  const _CacheEntry({required this.value, required this.expiresAt});

  final T value;
  final DateTime expiresAt;
}
