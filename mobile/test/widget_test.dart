// The splash and the no-internet screen (the web view itself needs a phone to run).
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:vins_spark/main.dart';

void main() {
  testWidgets('the no-internet screen tries again', (tester) async {
    var tries = 0;
    await tester.pumpWidget(MaterialApp(home: Offline(onRetry: () => tries++)));
    expect(find.text('No internet'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    expect(tries, 1);
  });

  testWidgets('the splash shows the logo', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Splash()));
    expect(find.byType(Image), findsOneWidget);
  });
}
