import '../utils/json_utils.dart';

class AdminAnalytics {
  const AdminAnalytics({
    required this.totalUsers,
    required this.activeUsers,
    required this.totalBuses,
    required this.activeBuses,
    required this.totalFeedback,
    required this.resolvedFeedback,
  });

  final int totalUsers;
  final int activeUsers;
  final int totalBuses;
  final int activeBuses;
  final int totalFeedback;
  final int resolvedFeedback;

  factory AdminAnalytics.fromJson(Map<String, dynamic> json) {
    return AdminAnalytics(
      totalUsers: asInt(json['totalUsers']) ?? 0,
      activeUsers: asInt(json['activeUsers']) ?? 0,
      totalBuses: asInt(json['totalBuses']) ?? 0,
      activeBuses:
          asInt(json['activeBuses']) ?? asInt(json['active_buses']) ?? 0,
      totalFeedback: asInt(json['totalFeedback']) ?? 0,
      resolvedFeedback: asInt(json['resolvedFeedback']) ?? 0,
    );
  }
}
