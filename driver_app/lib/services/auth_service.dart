import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'dart:math';
import 'session_service.dart';

class AuthService extends ChangeNotifier {
  static Future<Map<String, dynamic>> login(String email, String password,
      {String? code}) async {
    final random = Random.secure();
    final sessionKey = base64Url
        .encode(List.generate(32, (_) => random.nextInt(256)))
        .replaceAll('=', '');
    final response = await http
        .post(
          SessionService.authUri('/auth/login'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'email': email,
            'password': password,
            'driver_session_key': sessionKey,
            if (code != null) 'second_factor_code': code,
          }),
        )
        .timeout(const Duration(seconds: 15));
    if (response.statusCode == 428) throw const DriverSecondFactorRequired();
    if (response.statusCode == 200) {
      return {
        ...jsonDecode(response.body) as Map<String, dynamic>,
        'session_key': sessionKey
      };
    } else {
      throw Exception('Login failed: ${response.body}');
    }
  }
}

class DriverSecondFactorRequired implements Exception {
  const DriverSecondFactorRequired();
}
