import 'dart:async';
import 'dart:convert';

import 'package:driver_app/services/api_service.dart';
import 'package:driver_app/services/session_service.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

String token(DateTime expiry, {String session = 'fixture-session'}) {
  final claims = base64Url.encode(utf8.encode(jsonEncode({
    'exp': expiry.millisecondsSinceEpoch ~/ 1000,
    'driver_session': session,
  })));
  return 'fixture.$claims.signature';
}

Future<http.Response> publish() => ApiService.updateLocation(
      busId: 'bus',
      latitude: 11,
      longitude: 77,
      driverId: 'driver',
      speed: 5,
      timestamp: 1700000000000,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('older fixes are not reported as synchronized', () {
    expect(
        ApiService.locationAccepted(http.Response('{"accepted":false}', 200)),
        isFalse);
    expect(ApiService.locationAccepted(http.Response('{"accepted":true}', 200)),
        isTrue);
  });

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
  });

  test('a rejected access token triggers one renewal and one GPS retry',
      () async {
    final now = DateTime.now();
    final first = token(now.add(const Duration(minutes: 4)));
    final second = token(now.add(const Duration(minutes: 15)));
    await SessionService.saveSession(
      token: first,
      refreshToken: first,
      sessionKey: 'fixture',
      userId: 'driver',
    );
    var renewals = 0;
    var writes = 0;
    await http.runWithClient(() async {
      expect((await publish()).statusCode, 401);
    },
        () => MockClient((request) async {
              if (request.url.path.endsWith('/auth/driver/refresh')) {
                renewals++;
                return http.Response(
                    jsonEncode(
                        {'access_token': second, 'refresh_token': second}),
                    200);
              }
              writes++;
              expect(request.headers['Authorization'],
                  'Bearer ${writes == 1 ? first : second}');
              return http.Response('', 401);
            }));
    expect(renewals, 1);
    expect(writes, 2);
  });

  test('logout disables tracking and prevents further publication', () async {
    final active = token(DateTime.now().add(const Duration(minutes: 10)));
    await SessionService.saveSession(
      token: active,
      refreshToken: active,
      sessionKey: 'fixture',
      userId: 'driver',
    );
    await SessionService.setDriverOnline(true);
    await SessionService.saveBackgroundTrackingConfig(
      enabled: true,
      userId: 'driver',
      busId: 'bus',
      intervalSeconds: 5,
    );
    var calls = 0;
    await http.runWithClient(() async {
      await SessionService.clearSession();
      expect((await publish()).statusCode, 401);
    },
        () => MockClient((request) async {
              calls++;
              expect(request.url.path, endsWith('/auth/driver/logout'));
              return http.Response('', 200);
            }));
    expect(calls, 1);
    expect(await SessionService.isDriverOnline(), isFalse);
    expect((await SessionService.getBackgroundTrackingConfig())['enabled'],
        isFalse);
    expect(await SessionService.hasActiveSession(), isFalse);
  });

  test('active GPS requests share one refresh and keep tracking state',
      () async {
    final now = DateTime.now();
    final expired = token(now.subtract(const Duration(minutes: 1)));
    final fresh = token(now.add(const Duration(minutes: 15)));
    await SessionService.saveSession(
        token: expired,
        refreshToken: fresh,
        sessionKey: 'fixture',
        userId: 'driver');
    await SessionService.setDriverOnline(true);
    var refreshes = 0;
    var writes = 0;
    await http.runWithClient(() async {
      final responses = await Future.wait([publish(), publish()]);
      expect(
          responses.map((response) => response.statusCode), everyElement(200));
    },
        () => MockClient((request) async {
              if (request.url.path.endsWith('/auth/driver/refresh')) {
                refreshes++;
                return http.Response(
                    jsonEncode({'access_token': fresh, 'refresh_token': fresh}),
                    200);
              }
              writes++;
              expect(request.headers['Authorization'], 'Bearer $fresh');
              expect(jsonDecode(request.body)['timestamp'], 1700000000000);
              return http.Response('', 200);
            }));
    expect(refreshes, 1);
    expect(writes, 2);
    expect(await SessionService.isDriverOnline(), isTrue);
  });

  test('revoked refresh stops publication and clears the session', () async {
    final expired = token(DateTime.now().subtract(const Duration(minutes: 1)));
    await SessionService.saveSession(
        token: expired,
        refreshToken: expired,
        sessionKey: 'fixture',
        userId: 'driver');
    var calls = 0;
    await http.runWithClient(() async {
      expect((await publish()).statusCode, 401);
      expect((await publish()).statusCode, 401);
    },
        () => MockClient((request) async {
              calls++;
              expect(request.url.path, endsWith('/auth/driver/refresh'));
              return http.Response('', 401);
            }));
    expect(calls, 1);
    expect(await SessionService.hasActiveSession(), isFalse);
  });

  test('logout during renewal discards the late response and GPS fix',
      () async {
    final now = DateTime.now();
    final expired = token(now.subtract(const Duration(minutes: 1)));
    final fresh = token(now.add(const Duration(minutes: 15)));
    await SessionService.saveSession(
        token: expired,
        refreshToken: expired,
        sessionKey: 'fixture',
        userId: 'driver');
    await SessionService.setDriverOnline(true);
    final started = Completer<void>();
    final reply = Completer<http.Response>();
    await http.runWithClient(() async {
      final pending = publish();
      await started.future;
      await SessionService.clearSession();
      reply.complete(http.Response(
          jsonEncode({'access_token': fresh, 'refresh_token': fresh}), 200));
      expect((await pending).statusCode, 401);
    },
        () => MockClient((request) async {
              if (request.url.path.endsWith('/auth/driver/logout')) {
                return http.Response('', 200);
              }
              expect(request.url.path, endsWith('/auth/driver/refresh'));
              started.complete();
              return reply.future;
            }));
    expect(await SessionService.isDriverOnline(), isFalse);
    expect(await const FlutterSecureStorage().readAll(), isEmpty);
  });

  test('GPS resumes after a temporary failure and throttles early retries',
      () async {
    final expired = token(DateTime.now().subtract(const Duration(minutes: 1)),
        session: 'offline');
    await SessionService.saveSession(
        token: expired,
        refreshToken: expired,
        sessionKey: 'fixture',
        userId: 'driver');
    await SessionService.setDriverOnline(true);
    final fresh = token(DateTime.now().add(const Duration(minutes: 15)),
        session: 'offline');
    var calls = 0;
    await http.runWithClient(() async {
      await expectLater(
          publish(), throwsA(isA<TemporaryDriverSessionFailure>()));
      await expectLater(
          publish(), throwsA(isA<TemporaryDriverSessionFailure>()));
      expect(calls, 1);
      await Future<void>.delayed(const Duration(seconds: 5));
      expect((await publish()).statusCode, 200);
    },
        () => MockClient((request) async {
              if (request.url.path.endsWith('/auth/driver/refresh')) {
                if (++calls == 1) return http.Response('', 503);
                return http.Response(
                    jsonEncode({'access_token': fresh, 'refresh_token': fresh}),
                    200);
              }
              expect(request.headers['Authorization'], 'Bearer $fresh');
              return http.Response('', 200);
            }));
    expect(calls, 2);
    expect(await SessionService.hasActiveSession(), isTrue);
    expect(await SessionService.isDriverOnline(), isTrue);
  });
}
