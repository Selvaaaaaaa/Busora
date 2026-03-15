import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AppSettingsService extends ChangeNotifier {
  static const _textScaleKey = 'textScale';
  static const _locationIntervalKey = 'locationIntervalSeconds';

  double _textScale = 1.0;
  int _locationIntervalSeconds = 5;

  AppSettingsService() {
    _load();
  }

  double get textScale => _textScale;
  int get locationIntervalSeconds => _locationIntervalSeconds;

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    _textScale = prefs.getDouble(_textScaleKey) ?? 1.0;
    _locationIntervalSeconds = prefs.getInt(_locationIntervalKey) ?? 5;
    notifyListeners();
  }

  Future<void> setTextScale(double value) async {
    if (_textScale == value) return;
    _textScale = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setDouble(_textScaleKey, value);
    notifyListeners();
  }

  Future<void> setLocationIntervalSeconds(int value) async {
    if (_locationIntervalSeconds == value) return;
    _locationIntervalSeconds = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setInt(_locationIntervalKey, value);
    notifyListeners();
  }
}
