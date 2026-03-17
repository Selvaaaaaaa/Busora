import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';

import '../models/app_notification.dart';
import '../repositories/notification_repository.dart';

class NotificationsController extends ChangeNotifier {
  NotificationsController({required NotificationRepository repository})
    : _repository = repository;

  final NotificationRepository _repository;
  bool _loading = false;
  String? _error;
  List<AppNotification> _notifications = const <AppNotification>[];

  bool get loading => _loading;
  String? get error => _error;
  List<AppNotification> get notifications => _notifications;

  Future<void> load({required String userType, required String userId}) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      _notifications = await _repository.listNotifications(
        userType: userType,
        userId: userId,
      );
    } catch (error) {
      _error = _toDisplayError(error);
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> markRead({
    required String userType,
    required String userId,
    required String notificationId,
  }) async {
    await _repository.markAsRead(
      userType: userType,
      userId: userId,
      notificationId: notificationId,
    );
    _notifications = _notifications
        .map(
          (AppNotification notification) => notification.id == notificationId
              ? _copyAsRead(notification)
              : notification,
        )
        .toList(growable: false);
    notifyListeners();
  }

  Future<void> markAllRead({
    required String userType,
    required String userId,
  }) async {
    await _repository.markAllAsRead(userType: userType, userId: userId);
    _notifications = _notifications.map(_copyAsRead).toList(growable: false);
    notifyListeners();
  }

  Future<void> delete({
    required String userType,
    required String userId,
    required String notificationId,
  }) async {
    await _repository.deleteNotification(
      userType: userType,
      userId: userId,
      notificationId: notificationId,
    );
    _notifications = _notifications
        .where((AppNotification item) => item.id != notificationId)
        .toList(growable: false);
    notifyListeners();
  }

  AppNotification _copyAsRead(AppNotification notification) {
    return AppNotification(
      id: notification.id,
      title: notification.title,
      message: notification.message,
      isRead: true,
      type: notification.type,
      createdAt: notification.createdAt,
      priority: notification.priority,
      senderType: notification.senderType,
    );
  }

  String _toDisplayError(Object error) {
    if (error is DioException) {
      final code = error.response?.statusCode;
      if (code == 404) {
        return 'Notifications are not available on the server yet.';
      }
      if (code != null) {
        return 'Failed to load notifications (HTTP $code).';
      }
      return 'Failed to load notifications. Please check your connection.';
    }
    final text = error.toString();
    if (text.startsWith('Exception: ')) {
      return text.substring('Exception: '.length);
    }
    return text;
  }
}
