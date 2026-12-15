import 'package:cookie_jar/cookie_jar.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';

abstract class AppCookieStore {
  void attach(Dio dio);
  Future<void> clear();

  Future<String?> loadCookie(Uri uri, String name);
}

class _SecureCookieStorage implements Storage {
  static const storage = FlutterSecureStorage();
  String _key(String name) => 'busora.cookies.$name';

  @override
  Future<void> init(bool persistSession, bool ignoreExpires) async {}
  @override
  Future<String?> read(String key) => storage.read(key: _key(key));
  @override
  Future<void> write(String key, String value) =>
      storage.write(key: _key(key), value: value);
  @override
  Future<void> delete(String key) => storage.delete(key: _key(key));
  @override
  Future<void> deleteAll(List<String> keys) async {
    for (final key in keys) {
      await delete(key);
    }
  }
}

class SecureCookieStore extends AppCookieStore {
  final CookieJar _jar = PersistCookieJar(
    storage: _SecureCookieStorage(),
    persistSession: false,
  );

  @override
  Future<void> clear() => _jar.deleteAll();

  @override
  void attach(Dio dio) {
    dio.interceptors.add(CookieManager(_jar));
  }

  @override
  Future<String?> loadCookie(Uri uri, String name) async {
    final cookies = await _jar.loadForRequest(uri);
    for (final cookie in cookies) {
      if (cookie.name == name) {
        return cookie.value;
      }
    }
    return null;
  }
}

AppCookieStore createCookieStore() => SecureCookieStore();
