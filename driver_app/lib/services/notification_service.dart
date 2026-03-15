import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../config.dart';

class NotificationService extends ChangeNotifier {
  static const _enabledKey = 'notificationsEnabled';
  bool _enabled = true;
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
    try {
      final response = await http.get(
        Uri.parse(AppConfig.apiUrl('/notifications')),
      );
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data is List) {
          _notifications = List<String>.from(data);
        } else {
          _notifications = [];
        }
        notifyListeners();
      } else {
        _notifications = [];
        notifyListeners();
      }
    } catch (e) {
      _notifications = [];
      notifyListeners();
    }
  }
}
