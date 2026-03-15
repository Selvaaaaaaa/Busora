import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:driver_app/main.dart';

void main() {
  testWidgets('shows the driver login screen when no session exists',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});

    await tester.pumpWidget(const DriverApp());
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.text('Driver Login'), findsOneWidget);
    expect(find.text('Email'), findsOneWidget);
    expect(find.text('Login'), findsOneWidget);
  });
}
