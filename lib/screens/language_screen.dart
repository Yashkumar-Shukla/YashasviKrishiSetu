import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../services/app_state.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

class LanguageScreen extends StatelessWidget {
  const LanguageScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    Widget option(String code, String title, String sub) {
      final selected = s.lang == code;
      return Card(
        color: selected ? Color.alphaBlend(AppColors.green.withValues(alpha: 0.10), Colors.white) : Colors.white,
        child: ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
          title: Text(title, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
          subtitle: Text(sub),
          trailing: Icon(selected ? Icons.check_circle : Icons.circle_outlined, color: AppColors.green),
          onTap: () => s.previewLanguage(code),
        ),
      );
    }

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const SizedBox(height: 24),
            const Center(child: BrandLogo(size: 110)),
            const SizedBox(height: 20),
            const Text('अपनी भाषा चुनें\nChoose your language',
                textAlign: TextAlign.center, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AppColors.navy)),
            const SizedBox(height: 20),
            option('hi', 'हिंदी', 'Hindi'),
            option('en', 'English', 'अंग्रेज़ी'),
            const Spacer(),
            ElevatedButton(
              onPressed: () => s.setLanguage(s.lang),
              child: Text(s.lang == 'hi' ? 'आगे बढ़ें' : 'Continue'),
            ),
          ]),
        ),
      ),
    );
  }
}
