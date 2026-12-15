import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'session_service.dart';

class NotificationService extends ChangeNotifier {
  static const _enabledKey = 'notificationsEnabled';
  bool _enabled = true;
  String? error;
  List<String> _notifications = [];

  NotificationService() {
    _load();
  }

  bool get enabled => _enabled;
  List<String> get notifications => _notifications;

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    _enabled = prefs.getBool(_enabledKey) ?? true;
    notifyListeners();
  }

  Future<void> setEnabled(bool value) async {
    if (_enabled != value) {
      _enabled = value;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_enabledKey, value);
      if (!value) {
        _notifications = [];
      }
      notifyListeners();
    }
  }

  Future<void> fetchNotifications() async {
    if (!_enabled) {
      _notifications = [];
      notifyListeners();
      return;
    }
    error = null;
    _notifications = [];
    try {
      final token = await SessionService.getToken();
      final id = await SessionService.getUserId();
      if (token == null || id == null) throw StateError('No session');
      final response = await http
          .post(
            SessionService.authUri('/notifications/list'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json'
            },
            body: jsonEncode({'user_type': 'driver', 'user_id': id}),
          )
          .timeout(const Duration(seconds: 10));
      if (response.statusCode != 200) throw StateError('Inbox unavailable');
      final items = jsonDecode(response.body)['notifications'] as List;
      if (_enabled && await SessionService.getUserId() == id) {
        _notifications = items
            .map((entry) => [entry['title'], entry['message']]
                .whereType<String>()
                .join(' — '))
            .toList();
      }
    } catch (_) {
      error = 'Unable to load notifications. Please retry.';
    }
    notifyListeners();
  }
}
