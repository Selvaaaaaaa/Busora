import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';

abstract class AppCookieStore {
  void attach(Dio dio);

  Future<String?> loadCookie(Uri uri, String name);
}

class InMemoryCookieStore extends AppCookieStore {
  InMemoryCookieStore() : _jar = CookieJar();

  final CookieJar _jar;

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

AppCookieStore createCookieStore() => InMemoryCookieStore();
