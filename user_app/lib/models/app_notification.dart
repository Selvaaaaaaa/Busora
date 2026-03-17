import '../utils/json_utils.dart';

class AppNotification {
  const AppNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.isRead,
    this.type,
    this.createdAt,
    this.priority,
    this.senderType,
  });

  final String id;
  final String title;
  final String message;
  final bool isRead;
  final String? type;
  final String? createdAt;
  final String? priority;
  final String? senderType;

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    return AppNotification(
      id: asString(json['id']) ?? '',
      title: asString(json['title']) ?? '',
      message: asString(json['message']) ?? '',
      isRead: asBool(json['isRead']) ?? false,
      type: asString(json['type']),
      createdAt: asString(json['createdAt']),
      priority: asString(json['priority']),
      senderType: asString(json['senderType']),
    );
  }
}
