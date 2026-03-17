import '../utils/json_utils.dart';

class FeedbackItem {
  const FeedbackItem({
    required this.id,
    required this.subject,
    required this.message,
    required this.type,
    required this.status,
    this.priority,
    this.createdAt,
  });

  final String id;
  final String subject;
  final String message;
  final String type;
  final String status;
  final String? priority;
  final String? createdAt;

  factory FeedbackItem.fromJson(Map<String, dynamic> json) {
    return FeedbackItem(
      id: asString(json['id']) ?? '',
      subject: asString(json['subject']) ?? '',
      message: asString(json['message']) ?? '',
      type: asString(json['type']) ?? 'suggestion',
      status: asString(json['status']) ?? 'pending',
      priority: asString(json['priority']),
      createdAt: asString(json['createdAt']),
    );
  }
}
