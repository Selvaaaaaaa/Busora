import 'package:dio/dio.dart';

import '../models/app_notification.dart';
import '../networking/dio_client.dart';
import '../utils/json_utils.dart';

class NotificationRepository {
  NotificationRepository({required this.client});

  final ApiClient client;

  Future<List<AppNotification>> listNotifications({
    required String userType,
    required String userId,
  }) async {
    try {
      final response = await client.post<Map<String, dynamic>>(
        '/notifications/list',
        data: <String, dynamic>{'user_type': userType, 'user_id': userId},
      );
      final payload = asMap(response.data);
      final items =
          payload['notifications'] as List<dynamic>? ?? const <dynamic>[];
      return items
          .map((dynamic entry) => AppNotification.fromJson(asMap(entry)))
          .toList(growable: false);
    } on DioException catch (error) {
      if (error.response?.statusCode == 404) {
        throw Exception(
          'Notifications endpoint is not enabled on this server yet. Please update the backend and try again.',
        );
      }
      rethrow;
    }
  }

  Future<void> markAsRead({
    required String userType,
    required String userId,
    required String notificationId,
  }) {
    return client.post<void>(
      '/notifications/mark-read',
      data: <String, dynamic>{
        'user_type': userType,
        'user_id': userId,
        'notification_id': notificationId,
      },
    );
  }

  Future<void> markAllAsRead({
    required String userType,
    required String userId,
  }) {
    return client.post<void>(
      '/notifications/mark-all-read',
      data: <String, dynamic>{'user_type': userType, 'user_id': userId},
    );
  }

  Future<void> deleteNotification({
    required String userType,
    required String userId,
    required String notificationId,
  }) {
    return client.post<void>(
      '/notifications/delete',
      data: <String, dynamic>{
        'user_type': userType,
        'user_id': userId,
        'notification_id': notificationId,
      },
    );
  }
}
