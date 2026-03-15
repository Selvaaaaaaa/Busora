class AppConfig {
  static const String _rawApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://bustracking-oxby.onrender.com/api',
  );

  static String get apiBaseUrl => _normalizeApiBaseUrl(_rawApiBaseUrl);

  static String apiUrl(String path) {
    if (path.startsWith('/')) {
      return '$apiBaseUrl$path';
    }
    return '$apiBaseUrl/$path';
  }

  static String wsBusLocationUrl(String busId) {
    final wsBase = _wsBaseUrlFromApi(apiBaseUrl);
    return '$wsBase/ws/bus-location/$busId';
  }

  static String _normalizeApiBaseUrl(String url) {
    var trimmed = url.trim();
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    if (!trimmed.endsWith('/api')) {
      trimmed = '$trimmed/api';
    }
    return trimmed;
  }

  static String _wsBaseUrlFromApi(String apiBaseUrl) {
    var base = apiBaseUrl;
    if (base.endsWith('/api')) {
      base = base.substring(0, base.length - 4);
    }
    if (base.startsWith('https://')) {
      return base.replaceFirst('https://', 'wss://');
    }
    if (base.startsWith('http://')) {
      return base.replaceFirst('http://', 'ws://');
    }
    return 'ws://$base';
  }
}
