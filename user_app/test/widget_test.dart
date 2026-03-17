import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:flutter_app/main.dart';

void main() {
  testWidgets('renders application shell', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: BusoraApp()));
    await tester.pumpAndSettle();

    expect(find.text('Busora'), findsWidgets);
  });
}
