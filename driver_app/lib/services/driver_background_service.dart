import 'dart:ui';
import 'dart:async';
import 'dart:developer' as developer;

import 'package:flutter/widgets.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:geolocator/geolocator.dart';

import 'api_service.dart';
import 'location_service.dart';
import 'session_service.dart';

class DriverBackgroundService {
  static const notificationChannelId = 'driver_location_tracking';
  static const notificationChannelName = 'Driver background tracking';
  static const notificationId = 8801;

  static final FlutterBackgroundService _service = FlutterBackgroundService();
  static final FlutterLocalNotificationsPlugin _notifications =
      FlutterLocalNotificationsPlugin();

  static Future<void> initialize() async {
    const androidSettings =
        AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosSettings = DarwinInitializationSettings();
    const initializationSettings = InitializationSettings(
      android: androidSettings,
      iOS: iosSettings,
    );

    await _notifications.initialize(initializationSettings);

    const channel = AndroidNotificationChannel(
      notificationChannelId,
      notificationChannelName,
      description:
          'Persistent notification for driver background location updates.',
      importance: Importance.low,
      playSound: false,
      enableVibration: false,
    );

    await _notifications
        .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(channel);

    await _service.configure(
      androidConfiguration: AndroidConfiguration(
        onStart: _onStart,
        autoStart: false,
        autoStartOnBoot: false,
        isForegroundMode: true,
        notificationChannelId: notificationChannelId,
        initialNotificationTitle: 'Busora Driver',
        initialNotificationContent: 'Location sharing is inactive.',
        foregroundServiceNotificationId: notificationId,
      ),
      iosConfiguration: IosConfiguration(
        autoStart: false,
        onForeground: _onStart,
        onBackground: _onIosBackground,
      ),
    );
  }

  static Future<bool> requestNotificationPermission() async {
    final androidImplementation =
        _notifications.resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>();
    final granted =
        await androidImplementation?.requestNotificationsPermission();
    return granted ?? true;
  }

  static Future<bool> isRunning() => _service.isRunning();

  static Future<void> startTracking({
    required String userId,
    required String busId,
    required int intervalSeconds,
  }) async {
    await SessionService.saveBackgroundTrackingConfig(
      enabled: true,
      userId: userId,
      busId: busId,
      intervalSeconds: intervalSeconds,
    );

    if (!await _service.isRunning()) {
      await _service.startService();
      await Future<void>.delayed(const Duration(milliseconds: 400));
    }

    final token = await SessionService.getToken();
    _service.invoke('configureTracking', {
      'userId': userId,
      'busId': busId,
      'token': token,
      'intervalSeconds': intervalSeconds,
    });
  }

  static Future<void> stopTracking() async {
    await SessionService.clearBackgroundTrackingConfig();
    if (await _service.isRunning()) {
      _service.invoke('stopTracking');
    }
  }

  @pragma('vm:entry-point')
  static Future<bool> _onIosBackground(ServiceInstance service) async {
    WidgetsFlutterBinding.ensureInitialized();
    DartPluginRegistrant.ensureInitialized();
    return true;
  }

  @pragma('vm:entry-point')
  static void _onStart(ServiceInstance service) async {
    WidgetsFlutterBinding.ensureInitialized();
    DartPluginRegistrant.ensureInitialized();

    StreamSubscription<Position>? positionSubscription;
    String? currentUserId;
    String? currentBusId;
    String? token;
    int intervalSeconds = 5;
    int lastSentAtMs = 0;

    Future<void> updateForegroundNotification(String content) async {
      if (service is AndroidServiceInstance) {
        service.setForegroundNotificationInfo(
          title: 'Busora Driver',
          content: content,
        );
      }
    }

    Future<void> stopTrackingLoop({bool stopService = false}) async {
      await positionSubscription?.cancel();
      positionSubscription = null;
      await updateForegroundNotification('Location sharing is inactive.');
      service.invoke('trackingStatus', {
        'running': false,
      });
      if (stopService) {
        service.stopSelf();
      }
    }

    Future<void> sendPosition(Position position) async {
      if (currentUserId == null || currentBusId == null) {
        await updateForegroundNotification('Missing driver or bus assignment.');
        return;
      }

      final timestamp = DateTime.now().toUtc().millisecondsSinceEpoch;
      if (timestamp - lastSentAtMs < intervalSeconds * 1000) {
        return;
      }
      lastSentAtMs = timestamp;

      final speed =
          position.speed.isFinite && position.speed > 0 ? position.speed : 0.0;

      try {
        final response = await ApiService.updateLocation(
          busId: currentBusId!,
          latitude: position.latitude,
          longitude: position.longitude,
          driverId: currentUserId!,
          speed: speed,
          timestamp: timestamp,
          token: token,
        );

        if (response.statusCode >= 200 && response.statusCode < 300) {
          await updateForegroundNotification('Sharing location in background.');
          service.invoke('trackingStatus', {
            'running': true,
            'timestamp': timestamp,
            'latitude': position.latitude,
            'longitude': position.longitude,
          });
          return;
        }

        if (response.statusCode == 401) {
          await updateForegroundNotification(
              'Session expired. Reopen the app to sign in again.');
          service.invoke('trackingError', {
            'message': 'Session expired. Please sign in again.',
          });
          return;
        }

        await updateForegroundNotification('Retrying location sync...');
      } catch (error, stackTrace) {
        developer.log(
          'Background location sync failed: $error',
          name: 'DriverBackgroundService',
          error: error,
          stackTrace: stackTrace,
        );
        await updateForegroundNotification(
            'Background sync failed. Retrying...');
        service.invoke('trackingError', {
          'message': error.toString(),
        });
      }
    }

    Future<void> startTrackingLoop() async {
      await positionSubscription?.cancel();
      await updateForegroundNotification(
          'Starting background location sharing...');

      positionSubscription = LocationService.getLocationStream(
        intervalSeconds: intervalSeconds,
        distanceFilterMeters: LocationService.defaultDistanceFilterMeters,
        allowBackgroundUpdates: true,
      ).listen(
        (position) => sendPosition(position),
        onError: (error) async {
          await updateForegroundNotification(
              'Location unavailable. Check permissions.');
          service.invoke('trackingError', {
            'message': error.toString(),
          });
        },
      );

      service.invoke('trackingStatus', {
        'running': true,
      });
    }

    service.on('configureTracking').listen((event) async {
      currentUserId = event?['userId']?.toString();
      currentBusId = event?['busId']?.toString();
      token = event?['token']?.toString();
      intervalSeconds = int.tryParse('${event?['intervalSeconds'] ?? 5}') ?? 5;
      await startTrackingLoop();
    });

    service.on('stopTracking').listen((event) async {
      await stopTrackingLoop(stopService: true);
    });

    final savedConfig = await SessionService.getBackgroundTrackingConfig();
    if (savedConfig['enabled'] == true) {
      currentUserId = savedConfig['userId']?.toString();
      currentBusId = savedConfig['busId']?.toString();
      intervalSeconds = savedConfig['intervalSeconds'] as int? ?? 5;
      token = await SessionService.getToken();
      await startTrackingLoop();
    } else {
      await updateForegroundNotification('Location sharing is inactive.');
    }
  }
}
