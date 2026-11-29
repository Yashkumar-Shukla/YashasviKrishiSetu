import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:yashasvi_krishisetu/app.dart';
import 'package:yashasvi_krishisetu/database/mock_data.dart';
import 'package:yashasvi_krishisetu/models/place.dart';
import 'package:yashasvi_krishisetu/models/user_profile.dart';
import 'package:yashasvi_krishisetu/services/app_state.dart';
import 'package:yashasvi_krishisetu/services/places_service.dart';
import 'package:yashasvi_krishisetu/utils/stats.dart';

void main() {
  test('pearson correlation basics', () {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8]), closeTo(1, 1e-9));
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2]), closeTo(-1, 1e-9));
    expect(pearson([1, 1, 1], [1, 2, 3]), isNull);
  });

  test('rupee formatting uses Indian grouping', () {
    expect(rupees(1234567), '₹12,34,567');
    expect(rupees(950), '₹950');
  });

  test('nearby search sorts by distance and filters type/crop', () {
    final r = PlacesService().nearby(lat: 29.6857, lng: 76.9905, type: PlaceType.farmer, radiusKm: 50, crop: 'Wheat', grade: 'A');
    expect(r, isNotEmpty);
    for (var i = 1; i < r.length; i++) {
      expect(r[i].distanceKm >= r[i - 1].distanceKm, isTrue);
    }
    expect(r.every((n) => n.place.crop == 'Wheat' && n.place.grade == 'A'), isTrue);
  });

  test('demo places are generated far away from seeded data', () {
    final r = PlacesService().nearby(lat: 19.07, lng: 72.87, type: PlaceType.testingCenter, radiusKm: 60);
    expect(r, isNotEmpty);
    expect(r.first.place.isDemo, isTrue);
  });

  test('nearby mandis in same region are more correlated than distant ones', () {
    final h = MockData.sampleHistory('Wheat');
    List<double> ch(String m) => pctChanges(h[m]!.map((p) => p.modalPrice).toList());
    final near = pearson(ch('Karnal'), ch('Kaithal'))!;
    final far = pearson(ch('Karnal'), ch('Latur'))!;
    expect(near, greaterThan(far));
  });

  testWidgets('app starts with splash and brand name', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(ChangeNotifierProvider(create: (_) => AppState()..init(), child: const YashasviKrishiSetuApp()));
    expect(find.text('Yashasvi KrishiSetu'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('हिंदी'), findsOneWidget); // language picker
  });

  test('demo login, pooling and bidding flow', () async {
    SharedPreferences.setMockInitialValues({});
    final s = AppState();
    await s.init();
    expect(s.online, isFalse);
    expect(await s.sendOtp('9876543210', UserRole.farmer), isNull);
    expect(await s.verifyOtp('000000'), isNotNull);
    expect(await s.verifyOtp('123456'), isNull);
    expect(s.user!.role, UserRole.farmer);
    final lot = s.lots.first;
    expect(await s.placeBid(lot, 2700, 99999, 2), isNotNull); // too much quantity
    expect(await s.placeBid(lot, 2700, 100, 2), isNull);
    expect(lot.bestBid!.pricePerQtl, 2700);
    expect(await s.acceptBid(lot, lot.bestBid!), isNull);
    expect(await s.placeBid(lot, 2800, 10, 2), isNotNull); // closed after deal
  });
}
