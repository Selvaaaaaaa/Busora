import '../utils/json_utils.dart';

class User {
  const User({
    required this.id,
    required this.email,
    required this.firstName,
    required this.lastName,
    required this.role,
    this.phone,
    this.photoUrl,
    this.isActive = true,
    this.blocked = false,
    this.twoFactorEnabled = false,
  });

  final String id;
  final String email;
  final String firstName;
  final String lastName;
  final String role;
  final String? phone;
  final String? photoUrl;
  final bool isActive;
  final bool blocked;
  final bool twoFactorEnabled;

  String get displayName => '$firstName $lastName'.trim();

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: asString(json['id']) ?? '',
      email: asString(json['email']) ?? '',
      firstName:
          asString(json['firstName']) ?? asString(json['first_name']) ?? '',
      lastName: asString(json['lastName']) ?? asString(json['last_name']) ?? '',
      role: asString(json['role']) ?? 'user',
      phone: asString(json['phone']),
      photoUrl: asString(json['photoUrl']) ?? asString(json['avatar']),
      isActive: asBool(json['isActive']) ?? true,
      blocked: asBool(json['blocked']) ?? false,
      twoFactorEnabled:
          asBool(json['twoFAEnabled']) ??
          asBool(json['twoFactorEnabled']) ??
          false,
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'email': email,
      'firstName': firstName,
      'lastName': lastName,
      'role': role,
      'phone': phone,
      'photoUrl': photoUrl,
      'isActive': isActive,
      'blocked': blocked,
      'twoFAEnabled': twoFactorEnabled,
    };
  }
}
