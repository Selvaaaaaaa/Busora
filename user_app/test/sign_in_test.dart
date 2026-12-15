import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:flutter_app/main.dart';
import 'package:flutter_app/models/auth_session.dart';
import 'package:flutter_app/repositories/auth_repository.dart';
import 'package:flutter_app/state/app_providers.dart';

class MockAuth extends Fake implements AuthRepository {
  int calls = 0;
  @override
  Future<AuthSession?> restoreSession() async => null;
  @override
  Future<AuthSession> login({
    required String email,
    required String password,
    String? code,
  }) async {
    calls++;
    await Future<void>.delayed(const Duration(milliseconds: 250));
    final req = RequestOptions(path: '/auth/login');
    throw DioException(
      requestOptions: req,
      response: Response(requestOptions: req, statusCode: 428),
      type: DioExceptionType.badResponse,
    );
  }
}

void main() {
  testWidgets('OTP prompt survives an asynchronous challenge', (tester) async {
    tester.view.physicalSize = const Size(1024, 1440);
    tester.view.devicePixelRatio = 1;
    final fake = MockAuth();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [authRepositoryProvider.overrideWithValue(fake)],
        child: const BusoraApp(),
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextFormField).first,
      'sample@example.com',
    );
    await tester.enterText(find.byType(TextFormField).last, 'fixture-only');
    await tester.tap(find.text('Sign in'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(fake.calls, 1);
    expect(find.text('sample@example.com'), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(3));
  });
}
