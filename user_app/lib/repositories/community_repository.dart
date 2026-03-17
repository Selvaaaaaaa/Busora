import '../models/feedback_item.dart';
import '../models/lost_found_item.dart';
import '../networking/dio_client.dart';
import '../utils/json_utils.dart';

class CommunityRepository {
  CommunityRepository({required this.client});

  final ApiClient client;

  Future<List<FeedbackItem>> getFeedback({String? userId}) async {
    final response = await client.get<List<dynamic>>(
      '/feedback',
      queryParameters: userId == null
          ? null
          : <String, dynamic>{'user_id': userId},
    );
    final items = response.data ?? const <dynamic>[];
    return items
        .map((dynamic entry) => FeedbackItem.fromJson(asMap(entry)))
        .toList(growable: false);
  }

  Future<FeedbackItem> submitFeedback(Map<String, dynamic> payload) async {
    final response = await client.post<Map<String, dynamic>>(
      '/feedback',
      data: payload,
    );
    return FeedbackItem.fromJson(asMap(response.data));
  }

  Future<List<LostFoundItem>> getLostFoundItems() async {
    final response = await client.get<List<dynamic>>('/lostfound');
    final items = response.data ?? const <dynamic>[];
    return items
        .map((dynamic entry) => LostFoundItem.fromJson(asMap(entry)))
        .toList(growable: false);
  }

  Future<LostFoundItem> submitLostFound(Map<String, dynamic> payload) async {
    final response = await client.post<Map<String, dynamic>>(
      '/lostfound',
      data: payload,
    );
    return LostFoundItem.fromJson(asMap(response.data));
  }
}
