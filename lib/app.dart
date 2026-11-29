import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'screens/home_shell.dart';
import 'screens/language_screen.dart';
import 'screens/login_screen.dart';
import 'screens/registration_screen.dart';
import 'screens/splash_screen.dart';
import 'services/app_state.dart';
import 'utils/constants.dart';
import 'utils/theme.dart';

class YashasviKrishiSetuApp extends StatelessWidget {
  const YashasviKrishiSetuApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: Brand.name,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: const RootGate(),
      );
}

/// Decides which screen to show: splash → language → login → registration → home.
class RootGate extends StatefulWidget {
  const RootGate({super.key});

  @override
  State<RootGate> createState() => _RootGateState();
}

class _RootGateState extends State<RootGate> {
  bool _splashDone = false;

  @override
  void initState() {
    super.initState();
    Future.delayed(const Duration(milliseconds: 2200), () {
      if (mounted) setState(() => _splashDone = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    Widget child;
    if (!_splashDone || !s.authReady) {
      child = const SplashScreen();
    } else if (!s.languageChosen) {
      child = const LanguageScreen();
    } else if (s.user == null) {
      child = const LoginScreen();
    } else if (!s.user!.isRegistered) {
      child = const RegistrationScreen();
    } else {
      child = const HomeShell();
    }
    return AnimatedSwitcher(duration: const Duration(milliseconds: 350), child: child);
  }
}
