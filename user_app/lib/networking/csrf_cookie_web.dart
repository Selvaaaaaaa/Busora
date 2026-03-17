// ignore_for_file: deprecated_member_use, avoid_web_libraries_in_flutter

import 'dart:html' as html;

String? readCsrfTokenFromWeb() {
  final cookie = html.document.cookie;
  if (cookie == null || cookie.isEmpty) {
    return null;
  }

  for (final item in cookie.split(';')) {
    final parts = item.trim().split('=');
    if (parts.length >= 2 && parts.first == 'csrf_token') {
      return Uri.decodeComponent(parts.sublist(1).join('='));
    }
  }
  return null;
}
