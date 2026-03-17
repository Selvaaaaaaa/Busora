import 'package:dio/browser.dart';
import 'package:dio/dio.dart';

void configurePlatformAdapter(Dio dio) {
  final adapter = BrowserHttpClientAdapter()..withCredentials = true;
  dio.httpClientAdapter = adapter;
}
