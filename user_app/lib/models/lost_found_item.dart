import '../utils/json_utils.dart';

class LostFoundItem {
  const LostFoundItem({
    required this.id,
    required this.type,
    required this.itemName,
    required this.description,
    required this.status,
    this.location,
    this.dateReported,
  });

  final String id;
  final String type;
  final String itemName;
  final String description;
  final String status;
  final String? location;
  final String? dateReported;

  factory LostFoundItem.fromJson(Map<String, dynamic> json) {
    return LostFoundItem(
      id: asString(json['id']) ?? '',
      type: asString(json['type']) ?? 'lost',
      itemName: asString(json['itemName']) ?? asString(json['item_name']) ?? '',
      description: asString(json['description']) ?? '',
      status: asString(json['status']) ?? 'open',
      location: asString(json['location']),
      dateReported: asString(json['dateReported']),
    );
  }
}
