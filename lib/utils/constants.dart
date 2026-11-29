/// Brand + app-wide configuration for YashasviKrishiSetu.
class Brand {
  static const String name = 'YashasviKrishiSetu';
  static const String nameDisplay = 'Yashasvi KrishiSetu';
  static const String nameHi = 'यशस्वी कृषिसेतु';
  static const String taglineEn = 'From farmer to market, direct and transparent.';
  static const String taglineHi = 'किसान से बाज़ार तक, सीधा और पारदर्शी।';
  static const String logo = 'assets/images/logo.png';
}

class AppConfig {
  /// data.gov.in API key for live Agmarknet mandi prices.
  /// Pass at build time: flutter run --dart-define=DATA_GOV_IN_API_KEY=xxxx
  /// When empty, the app uses bundled sample mandi data.
  static const String dataGovApiKey =
      String.fromEnvironment('DATA_GOV_IN_API_KEY', defaultValue: '');

  /// Agmarknet "Current Daily Price of Various Commodities from Various Markets (Mandi)".
  static const String agmarknetResource = '9ef84268-d588-465a-a308-a864a43d0070';

  // Default charges. These are only starting values: the Admin can change them
  // in the app (Admin panel → Charges), stored in Firestore `config/fees`.
  // See FeeConfig in services/app_state.dart.

  /// Truck freight ≈ ₹3.5 per tonne-km (typical Indian range ₹2.5–5) = ₹0.35 per quintal per km.
  static const double defaultTransportRsPerQtlPerKm = 0.35;

  /// Platform fee on sale value. Mandi arhtiya commission is ~2.5% (Punjab/Haryana);
  /// agri B2B platforms usually charge 1–2%.
  static const double defaultPlatformFeePercent = 1.5;

  /// Farm → collection point handling: loading/unloading (palledari), cleaning,
  /// weighing and short local transport, per quintal.
  static const double defaultLogisticsRsPerQtl = 20;

  /// Demo OTP until Firebase phone auth is connected.
  static const String demoOtp = '123456';

  /// Fallback location when GPS is unavailable (Karnal, Haryana).
  static const double defaultLat = 29.6857;
  static const double defaultLng = 76.9905;
}
