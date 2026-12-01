import 'package:material_ui/material_ui.dart';

/// Palette taken from the YashasviKrishiSetu logo.
class AppColors {
  static const saffron = Color(0xFFC8502A); // orange-red sky
  static const saffronLight = Color(0xFFE9824A);
  static const green = Color(0xFF3F6B34); // fields
  static const greenLight = Color(0xFF6E9A4F);
  static const cream = Color(0xFFF6EBD0); // seal ring
  static const gold = Color(0xFFC9A14A); // border / wheat
  static const navy = Color(0xFF1F2A44); // lettering
  static const white = Colors.white;
  static const danger = Color(0xFFB3261E);
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.green,
    primary: AppColors.green,
    secondary: AppColors.saffron,
    tertiary: AppColors.gold,
    surface: Colors.white,
  );
  final base = ThemeData(useMaterial3: true).textTheme.apply(fontFamilyFallback: const ['NotoSansDevanagari']);
  return ThemeData(
    useMaterial3: true,
    fontFamilyFallback: const ['NotoSansDevanagari'],
    textTheme: base,
    colorScheme: scheme,
    scaffoldBackgroundColor: const Color(0xFFFBF6EA),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.green,
      foregroundColor: Colors.white,
      centerTitle: false,
      elevation: 0,
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 1,
      margin: const EdgeInsets.symmetric(vertical: 6),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: AppColors.gold.withValues(alpha: 0.35)),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.saffron,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 50),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, fontFamilyFallback: ['NotoSansDevanagari']),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.green,
        minimumSize: const Size(48, 44),
        side: const BorderSide(color: AppColors.green),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
    chipTheme: ChipThemeData(
      selectedColor: AppColors.green.withValues(alpha: 0.18),
      side: BorderSide(color: AppColors.green.withValues(alpha: 0.4)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: AppColors.saffron.withValues(alpha: 0.18),
    ),
  );
}
