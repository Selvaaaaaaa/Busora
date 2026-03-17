class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://127.0.0.1:8000/api',
  );

  static const String wsBaseUrlOverride = String.fromEnvironment(
    'WS_BASE_URL',
    defaultValue: '',
  );

  static const bool trackingDebug = bool.fromEnvironment(
    'TRACKING_DEBUG',
    defaultValue: false,
  );

  static const int busActiveThresholdMs = int.fromEnvironment(
    'BUS_ACTIVE_THRESHOLD_MS',
    defaultValue: 60000,
  );

  static const bool enableWebGoogleMaps = bool.fromEnvironment(
    'ENABLE_WEB_GOOGLE_MAPS',
    defaultValue: false,
  );

  static String get normalizedApiBaseUrl =>
      apiBaseUrl.replaceAll(RegExp(r'/+$'), '');

  static String get wsBaseUrl {
    if (wsBaseUrlOverride.trim().isNotEmpty) {
      return wsBaseUrlOverride.trim().replaceAll(RegExp(r'/+$'), '');
    }

    final base = normalizedApiBaseUrl.replaceFirst(RegExp(r'/api$'), '');
    if (base.startsWith('https://')) {
      return 'wss://${base.substring('https://'.length)}';
    }
    if (base.startsWith('http://')) {
      return 'ws://${base.substring('http://'.length)}';
    }
    return base;
  }
}
