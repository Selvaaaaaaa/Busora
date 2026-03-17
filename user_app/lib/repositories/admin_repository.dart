import '../models/admin_analytics.dart';
import '../networking/dio_client.dart';
import '../utils/json_utils.dart';

class AdminRepository {
  AdminRepository({required this.client});

  final ApiClient client;

  Future<AdminAnalytics> getAnalytics() async {
    final response = await client.get<Map<String, dynamic>>('/analytics');
    return AdminAnalytics.fromJson(asMap(response.data));
  }
}
