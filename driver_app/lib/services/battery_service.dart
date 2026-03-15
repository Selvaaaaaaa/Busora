import 'dart:async';
import 'package:battery_plus/battery_plus.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:audioplayers/audioplayers.dart';

class BatteryService {
  static final Battery _battery = Battery();
  static final FlutterLocalNotificationsPlugin _notifications =
      FlutterLocalNotificationsPlugin();
  static final AudioPlayer _audioPlayer = AudioPlayer();

  static Timer? _timer;
  static bool _alertSentAt20 = false;
  static bool _alertSentAt15 = false;

  static Future<void> initialize() async {
    const androidSettings =
        AndroidInitializationSettings('@mipmap/ic_launcher');
    await _notifications.initialize(
      const InitializationSettings(android: androidSettings),
    );
  }

  static void startMonitoring() {
    _timer = Timer.periodic(const Duration(seconds: 60), (_) async {
      final level = await _battery.batteryLevel;
      final state = await _battery.batteryState;

      if (state == BatteryState.discharging) {
        if (level <= 15 && !_alertSentAt15) {
          _alertSentAt15 = true;
          await _sendAlert(level, critical: true);
        } else if (level <= 20 && !_alertSentAt20) {
          _alertSentAt20 = true;
          await _sendAlert(level, critical: false);
        }
        if (level > 25) {
          _alertSentAt20 = false;
          _alertSentAt15 = false;
        }
      }
    });
  }

  static Future<void> _sendAlert(int level, {required bool critical}) async {
    final title = critical
        ? '🔴 Critical Battery: $level%'
        : '🟡 Low Battery Warning: $level%';
    final body = critical
        ? 'Battery critically low! Please charge immediately.'
        : 'Battery below 20%. Please plug in your charger soon.';

    await _audioPlayer.play(AssetSource('sounds/alert.mp3'));

    await _notifications.show(
      critical ? 2 : 1,
      title,
      body,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'battery_alert_channel',
          'Battery Alerts',
          channelDescription: 'Low battery alerts for drivers',
          importance: Importance.max,
          priority: Priority.high,
          enableVibration: true,
        ),
      ),
    );
  }

  static Future<int> getBatteryLevel() async {
    return await _battery.batteryLevel;
  }

  static void stopMonitoring() => _timer?.cancel();
}
