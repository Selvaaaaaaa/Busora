import 'package:flutter/foundation.dart';

import '../models/auth_session.dart';
import '../models/user.dart';
import '../repositories/auth_repository.dart';

class AuthController extends ChangeNotifier {
  AuthController({required AuthRepository repository})
    : _repository = repository {
    initialize();
  }

  final AuthRepository _repository;
  User? _user;
  bool _loading = true;
  String? _errorMessage;

  User? get user => _user;
  bool get loading => _loading;
  String? get errorMessage => _errorMessage;
  bool get isAuthenticated => _user != null;

  Future<void> initialize() async {
    _loading = true;
    _errorMessage = null;
    notifyListeners();
    try {
      final session = await _repository.restoreSession();
      _user = session?.user;
    } catch (error) {
      _user = null;
      _errorMessage = 'Unable to restore previous session.';
      debugPrint('Auth initialization failed: $error');
    }
    _loading = false;
    notifyListeners();
  }

  Future<void> login({
    required String email,
    required String password,
    String? code,
  }) async {
    await _runAuthAction(
      () => _repository.login(email: email, password: password, code: code),
    );
  }

  Future<void> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    required String registrationProof,
    String? phone,
  }) async {
    await _runAuthAction(
      () => _repository.register(<String, dynamic>{
        'firstName': firstName,
        'lastName': lastName,
        'email': email,
        'password': password,
        'registration_proof': registrationProof,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
      }),
    );
  }

  Future<void> sendOtp({required String email, required String purpose}) {
    return _repository.sendOtp(email: email, purpose: purpose);
  }

  Future<String?> verifyOtp({
    required String email,
    required String otp,
    required String purpose,
  }) {
    return _repository.verifyOtp(email: email, otp: otp, purpose: purpose);
  }

  Future<void> resetPassword({
    required String email,
    required String otp,
    required String newPassword,
  }) {
    return _repository.resetPassword(
      email: email,
      otp: otp,
      newPassword: newPassword,
    );
  }

  Future<void> logout() async {
    await _repository.logout();
    _user = null;
    notifyListeners();
  }

  void setUser(User user) {
    _user = user;
    notifyListeners();
  }

  Future<void> _runAuthAction(Future<AuthSession> Function() action) async {
    _loading = true;
    _errorMessage = null;
    notifyListeners();
    try {
      final session = await action();
      _user = session.user;
    } catch (error) {
      _errorMessage = error.toString();
      rethrow;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }
}
