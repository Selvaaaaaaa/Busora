import '../models/user.dart';
import '../networking/dio_client.dart';
import '../utils/json_utils.dart';
import 'token_storage.dart';

class AccountRepository {
  AccountRepository({required this.client, required this.storage});

  final ApiClient client;
  final TokenStorage storage;

  Future<User> loadProfile(String userId) async {
    final response = await client.get<Map<String, dynamic>>(
      '/users/$userId/profile',
    );
    final payload = asMap(response.data);
    return User.fromJson(<String, dynamic>{'id': userId, ...payload});
  }

  Future<Map<String, dynamic>> loadSettings(String userId) async {
    final response = await client.get<Map<String, dynamic>>(
      '/users/$userId/settings',
    );
    return asMap(response.data);
  }

  Future<Map<String, dynamic>> saveSettings({
    required String userId,
    required Map<String, dynamic> settings,
  }) async {
    await client.post<Map<String, dynamic>>(
      '/users/$userId/settings',
      data: settings,
    );
    return loadSettings(userId);
  }

  Future<User> saveProfile({
    required String userId,
    required String firstName,
    required String lastName,
    required String email,
    String? emailOtp,
    required String language,
  }) async {
    await client.patch<Map<String, dynamic>>(
      '/users/$userId/profile',
      data: <String, dynamic>{
        'firstName': firstName,
        'lastName': lastName,
        'email': email,
        'emailOtp': ?emailOtp,
        'language': language,
      },
    );
    if (emailOtp != null) {
      return User.fromJson({
        'id': userId,
        'email': email,
        'firstName': firstName,
        'lastName': lastName,
      });
    }
    final user = await loadProfile(userId);
    await storage.writeUser(user);
    return user;
  }

  Future<void> sendEmailChangeCode(String id, String email) =>
      client.post<void>('/users/$id/email/send-otp', data: {'email': email});

  Future<void> resetPassword({
    required String userId,
    required String currentPassword,
    required String newPassword,
  }) {
    return client.post<void>(
      '/users/$userId/reset-password',
      data: <String, dynamic>{
        'currentPassword': currentPassword,
        'newPassword': newPassword,
      },
    );
  }

  Future<bool> toggle2FA({
    required String userId,
    required bool enabled,
  }) async {
    final response = await client.post<Map<String, dynamic>>(
      '/users/$userId/2fa',
      data: <String, dynamic>{'enabled': enabled},
    );
    final payload = asMap(response.data);
    return asBool(payload['twoFAEnabled']) ?? enabled;
  }

  Future<void> updatePhone({required String userId, required String phone}) {
    return client.patch<void>(
      '/users/$userId/phone',
      data: <String, dynamic>{'phone': phone},
    );
  }

  Future<void> updateDetails({
    required String userId,
    required Map<String, dynamic> details,
  }) {
    return client.patch<void>('/users/$userId/details', data: details);
  }

  Future<void> updateNotificationPreferences({
    required String userId,
    required Map<String, dynamic> preferences,
  }) {
    return client.patch<void>(
      '/users/$userId/notification-preferences',
      data: preferences,
    );
  }

  Future<List<Map<String, dynamic>>> getActivityLog(String userId) async {
    final response = await client.get<List<dynamic>>(
      '/users/$userId/activity-log',
    );
    final items = response.data ?? const <dynamic>[];
    return items.map((dynamic item) => asMap(item)).toList(growable: false);
  }

  Future<void> sendDeleteAccountOtp(String userId) {
    return client.post<void>('/users/$userId/delete-account/send-otp');
  }

  Future<void> deleteAccount({
    required String userId,
    required String emailOtp,
    required String currentPassword,
  }) {
    return client.post<void>(
      '/users/$userId/delete-account',
      data: <String, dynamic>{
        'emailOtp': emailOtp,
        'currentPassword': currentPassword,
      },
    );
  }

  Future<void> deleteAccountWithPassword({
    required String userId,
    required String currentPassword,
  }) {
    return client.post<void>(
      '/users/$userId/delete-account/password',
      data: <String, dynamic>{'currentPassword': currentPassword},
    );
  }
}
