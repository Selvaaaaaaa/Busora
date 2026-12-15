import 'package:flutter/foundation.dart';

import '../models/user.dart';
import '../repositories/account_repository.dart';

class AccountController extends ChangeNotifier {
  AccountController({required AccountRepository repository})
    : _repository = repository;

  final AccountRepository _repository;

  bool _loading = false;
  bool _savingProfile = false;
  bool _savingSettings = false;
  bool _performingAction = false;
  String? _error;
  String? _successMessage;
  Map<String, dynamic> _settings = const <String, dynamic>{};
  List<Map<String, dynamic>> _activityLog = const <Map<String, dynamic>>[];

  bool get loading => _loading;
  bool get savingProfile => _savingProfile;
  bool get savingSettings => _savingSettings;
  bool get performingAction => _performingAction;
  String? get error => _error;
  String? get successMessage => _successMessage;
  Map<String, dynamic> get settings => _settings;
  List<Map<String, dynamic>> get activityLog => _activityLog;

  Future<void> loadSettings(String userId) async {
    _loading = true;
    _error = null;
    _successMessage = null;
    notifyListeners();

    try {
      _settings = await _repository.loadSettings(userId);
      _activityLog = await _repository.getActivityLog(userId);
    } catch (error) {
      _error = error.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<User?> saveProfile({
    required String userId,
    required String firstName,
    required String lastName,
    required String email,
    String? emailOtp,
    required String language,
  }) async {
    _savingProfile = true;
    _error = null;
    _successMessage = null;
    notifyListeners();

    try {
      final user = await _repository.saveProfile(
        userId: userId,
        firstName: firstName,
        lastName: lastName,
        email: email,
        emailOtp: emailOtp,
        language: language,
      );
      _successMessage = 'Profile updated successfully.';
      return user;
    } catch (error) {
      _error = error.toString();
      return null;
    } finally {
      _savingProfile = false;
      notifyListeners();
    }
  }

  Future<void> saveSettings({
    required String userId,
    required Map<String, dynamic> settings,
  }) async {
    _savingSettings = true;
    _error = null;
    _successMessage = null;
    notifyListeners();

    try {
      _settings = await _repository.saveSettings(
        userId: userId,
        settings: settings,
      );
      _successMessage = 'Settings saved successfully.';
    } catch (error) {
      _error = error.toString();
    } finally {
      _savingSettings = false;
      notifyListeners();
    }
  }

  Future<void> sendEmailChangeCode(String id, String email) => _runAction(
    () => _repository.sendEmailChangeCode(id, email),
    successMessage: 'Verification code sent to the new address.',
  );

  Future<void> resetPassword({
    required String userId,
    required String currentPassword,
    required String newPassword,
  }) async {
    await _runAction(
      () => _repository.resetPassword(
        userId: userId,
        currentPassword: currentPassword,
        newPassword: newPassword,
      ),
      successMessage: 'Password updated successfully.',
    );
  }

  Future<bool> toggle2FA({
    required String userId,
    required bool enabled,
  }) async {
    bool result = enabled;
    await _runAction(() async {
      result = await _repository.toggle2FA(userId: userId, enabled: enabled);
    }, successMessage: enabled ? '2FA enabled.' : '2FA disabled.');
    return result;
  }

  Future<void> updatePhone({required String userId, required String phone}) {
    return _runAction(
      () => _repository.updatePhone(userId: userId, phone: phone),
      successMessage: 'Phone updated successfully.',
    );
  }

  Future<void> updateDetails({
    required String userId,
    required Map<String, dynamic> details,
  }) {
    return _runAction(
      () => _repository.updateDetails(userId: userId, details: details),
      successMessage: 'Details updated successfully.',
    );
  }

  Future<void> updateNotificationPreferences({
    required String userId,
    required Map<String, dynamic> preferences,
  }) {
    return _runAction(
      () => _repository.updateNotificationPreferences(
        userId: userId,
        preferences: preferences,
      ),
      successMessage: 'Notification preferences updated.',
    );
  }

  Future<void> sendDeleteAccountOtp(String userId) {
    return _runAction(
      () => _repository.sendDeleteAccountOtp(userId),
      successMessage: 'Delete account OTP sent to your email.',
    );
  }

  Future<void> deleteAccount({
    required String userId,
    required String emailOtp,
    required String currentPassword,
  }) {
    return _runAction(
      () => _repository.deleteAccount(
        userId: userId,
        emailOtp: emailOtp,
        currentPassword: currentPassword,
      ),
      successMessage: 'Account deleted successfully.',
    );
  }

  Future<void> deleteAccountWithPassword({
    required String userId,
    required String currentPassword,
  }) {
    return _runAction(
      () => _repository.deleteAccountWithPassword(
        userId: userId,
        currentPassword: currentPassword,
      ),
      successMessage: 'Account deleted successfully.',
    );
  }

  Future<void> _runAction(
    Future<void> Function() action, {
    required String successMessage,
  }) async {
    _performingAction = true;
    _error = null;
    _successMessage = null;
    notifyListeners();

    try {
      await action();
      _successMessage = successMessage;
    } catch (error) {
      _error = error.toString();
    } finally {
      _performingAction = false;
      notifyListeners();
    }
  }

  void clearMessages() {
    _error = null;
    _successMessage = null;
    notifyListeners();
  }
}
