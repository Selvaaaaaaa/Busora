@TestOn('browser')
library;

import 'package:dio/dio.dart';
import 'package:flutter_app/networking/dio_client.dart';
import 'package:flutter_app/repositories/auth_repository.dart';
import 'package:flutter_app/repositories/token_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('browser uses first-party auth and never saves a refresh token', () async {
    SharedPreferences.setMockInitialValues({'busora.refresh_token': 'legacy'});
    final storage = TokenStorage();
    final client = ApiClient(tokenStorage: storage);
    final auth = AuthRepository(client: client, storage: storage);
    final requests = <RequestOptions>[];
    client.dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          requests.add(options);
          handler.resolve(
            Response<Map<String, dynamic>>(
              requestOptions: options,
              statusCode: 200,
              data: {
                'user': {'id': 'passenger'},
                'access_token': 'access',
                'refresh_token': 'unexpected',
              },
            ),
          );
        },
      ),
    );

    await auth.login(email: 'test@example.invalid', password: 'fixture');
    await auth.register({'registration_proof': 'proof'});
    expect(requests.map((r) => r.uri.path), ['/api/auth/login', '/api/auth/register']);
    for (final request in requests) {
      expect(request.uri.origin, Uri.base.origin);
      expect(request.data['cookie_session'], isTrue);
    }
    expect(requests.last.data['registration_proof'], 'proof');
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.containsKey('busora.refresh_token'), isFalse);
    expect((await auth.restoreSession())?.accessToken, 'access');
  });
}
