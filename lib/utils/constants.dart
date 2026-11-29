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

  /// ASSUMPTION: transport cost used for "net price at mandi" estimates,
  /// in rupees per quintal per km (≈ ₹2.5 per tonne-km truck rate).
  static const double transportRsPerQtlPerKm = 0.25;

  /// ASSUMPTION: platform facilitation fee for settlement statements.
  static const double platformFeePercent = 1.0;

  /// Demo OTP until Firebase phone auth is connected.
  static const String demoOtp = '123456';

  /// Fallback location when GPS is unavailable (Karnal, Haryana).
  static const double defaultLat = 29.6857;
  static const double defaultLng = 76.9905;
}
