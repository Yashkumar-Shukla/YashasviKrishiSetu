import 'package:material_ui/material_ui.dart';

import '../utils/constants.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppColors.cream,
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              TweenAnimationBuilder<double>(
                tween: Tween(begin: 0.7, end: 1),
                duration: const Duration(milliseconds: 900),
                curve: Curves.easeOutBack,
                builder: (_, v, child) => Transform.scale(scale: v, child: child),
                child: const BrandLogo(size: 200),
              ),
              const SizedBox(height: 20),
              const Text(Brand.nameDisplay,
                  style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: AppColors.navy, letterSpacing: 0.5)),
              const Text(Brand.nameHi,
                  style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.saffron)),
              const SizedBox(height: 12),
              const Text('किसान से बाज़ार तक, सीधा और पारदर्शी।',
                  textAlign: TextAlign.center, style: TextStyle(fontSize: 15, color: AppColors.green)),
              const Text(Brand.taglineEn,
                  textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: Colors.black54)),
              const SizedBox(height: 28),
              const SizedBox(
                width: 140,
                child: LinearProgressIndicator(color: AppColors.saffron, backgroundColor: Colors.white),
              ),
            ]),
          ),
        ),
      );
}
