class AppConfig {
  static const String _rawApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static String get apiBaseUrl => _normalizeApiBaseUrl(_rawApiBaseUrl);

  static String apiUrl(String path) {
    if (path.startsWith('/')) {
      return '$apiBaseUrl$path';
    }
    return '$apiBaseUrl/$path';
  }

  static String _normalizeApiBaseUrl(String url) {
    var trimmed = url.trim();
    if (trimmed.isEmpty) {
      throw StateError('Configure API_BASE_URL before signing in.');
    }
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    if (!trimmed.endsWith('/api')) {
      trimmed = '$trimmed/api';
    }
    return trimmed;
  }
}
