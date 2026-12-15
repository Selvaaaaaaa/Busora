import 'package:dio/dio.dart';

abstract class AppCookieStore {
  void attach(Dio dio) {}
  Future<void> clear() async {}

  Future<String?> loadCookie(Uri uri, String name) async => null;
}

class NoopCookieStore extends AppCookieStore {}

AppCookieStore createCookieStore() => NoopCookieStore();
