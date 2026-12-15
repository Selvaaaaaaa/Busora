import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_app/repositories/auth_repository.dart';
import 'package:flutter_app/repositories/token_storage.dart';
import 'package:flutter_app/repositories/tracking_repository.dart';
import 'package:flutter_app/repositories/bus_repository.dart';
import 'package:flutter_app/repositories/route_repository.dart';
import 'package:flutter_app/state/tracking_controller.dart';
import 'package:flutter_app/networking/dio_client.dart';
import 'package:flutter_app/networking/retry_backoff.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_app/models/bus.dart';
import 'package:flutter_app/models/bus_location.dart';
import 'package:flutter_app/models/route_model.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

class Fleet extends Fake implements BusRepository {
  @override
  Future<List<Bus>> listBuses({
    bool forceRefresh = false,
    int limit = 50,
    String? status,
    String? routeId,
  }) async => [
    for (final id in ['a', 'b'])
      Bus(id: id, busNumber: id, status: 'active', routeIds: [id]),
  ];
}

class Routes extends Fake implements RouteRepository {
  @override
  Future<List<TransitRoute>> listRoutes({
    bool forceRefresh = false,
    int limit = 50,
  }) async => [];
}

class Track extends Fake implements TrackingRepository {
  @override
  Future<List<BusLocation>> listLocations({
    bool forceRefresh = false,
    int limit = 50,
    List<String> busIds = const [],
  }) async => [];
  @override
  Future<BusLocation?> getLocation(
    String busId, {
    bool forceRefresh = false,
  }) async => BusLocation(busId: busId, latitude: 12, longitude: 80);
  int attempts = 0;
  @override
  WebSocketChannel connectBusLocation(String busId) {
    attempts++;
    throw StateError("offline");
  }

  @override
  Future<String> reverseGeocode({
    required double latitude,
    required double longitude,
  }) async => 'test';
  @override
  Future<EtaResult> getEta({
    required BusLocation location,
    required String routeId,
    double? speed,
  }) async => EtaResult(etaMinutes: routeId == 'a' ? 10 : 20);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test(
    'restored native session can start renewal after process restart',
    () async {
      FlutterSecureStorage.setMockInitialValues({});
      SharedPreferences.setMockInitialValues({});
      AuthRepository start() {
        final storage = TokenStorage();
        final client = ApiClient(tokenStorage: storage);
        client.dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (request, handler) {
              final login = request.path.endsWith('/login');
              if (!login) {
                expect(request.headers['X-CSRF-Token'], 'csrf');
                expect(
                  request.headers['cookie'].toString(),
                  contains('refresh_token=fixture'),
                );
              }
              handler.resolve(
                Response<Map<String, dynamic>>(
                  requestOptions: request,
                  statusCode: 200,
                  headers: Headers.fromMap({
                    'set-cookie': [
                      'refresh_token=fixture; HttpOnly; Max-Age=3600; Path=/api/auth',
                      'csrf_token=csrf; Max-Age=3600; Path=/',
                    ],
                  }),
                  data: {
                    'user': {'id': 'u'},
                    'access_token': login ? 'old' : 'renewed',
                  },
                ),
                true,
              );
            },
          ),
        );
        return AuthRepository(client: client, storage: storage);
      }

      await start().login(email: 'p@example.com', password: 'fixture');
      final auth = start();
      expect(await auth.restoreSession(), isNotNull);
      expect(await auth.refreshAccessToken(), 'renewed');
      await auth.logout();
      expect(await start().restoreSession(), isNull);
    },
  );
  test('selecting a different bus immediately refreshes ETA', () async {
    final tracking = Track();
    final c = TrackingController(
      busRepository: Fleet(),
      routeRepository: Routes(),
      trackingRepository: tracking,
    );
    addTearDown(c.dispose);
    await c.initialize();
    await c.selectBus('a');
    expect(c.eta?.etaMinutes, 10);
    await c.selectBus('b');
    expect(c.eta?.etaMinutes, 20);
  });
  testWidgets('WS reconnects after initial failure and HTTP recovery', (
    tester,
  ) async {
    final tracking = Track();
    final c = TrackingController(
      busRepository: Fleet(),
      routeRepository: Routes(),
      trackingRepository: tracking,
    );
    try {
      await c.initialize();
      await c.selectBus('a');
      for (int i = 0; i < 12; i++) {
        await tester.pump(const Duration(seconds: 3));
      }
      expect(tracking.attempts, greaterThan(1));
    } finally {
      c.dispose();
    }
  });
  test('lost POST response is not repeated by default', () async {
    int count = 0;
    final backoff = RetryBackoff(maxDelay: Duration.zero);
    await expectLater(
      backoff.run<void>('POST /feedback', () async {
        count++;
        throw TimeoutException('synthetic lost reply');
      }),
      throwsA(isA<TimeoutException>()),
    );
    expect(count, 1);
  });
}
