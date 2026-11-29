import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/user_profile.dart';
import '../services/app_state.dart';
import 'admin_screen.dart';
import 'buyer_dashboard.dart';
import 'farmer_dashboard.dart';
import 'mandi_prices_screen.dart';
import 'marketplace_screen.dart';
import 'nearby_screen.dart';
import 'profile_screen.dart';

/// Tab indices used by dashboards to jump around.
class Tabs {
  static const home = 0, mandi = 1, nearby = 2, market = 3, profile = 4;
}

class HomeShell extends StatelessWidget {
  const HomeShell({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final role = s.user!.role;
    final Widget home = switch (role) {
      UserRole.farmer => const FarmerDashboard(),
      UserRole.admin => const AdminScreen(),
      _ => const BuyerDashboard(),
    };
    final pages = [home, const MandiPricesScreen(), const NearbyScreen(), const MarketplaceScreen(), const ProfileScreen()];
    return Scaffold(
      body: IndexedStack(index: s.tab, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: s.tab,
        onDestinationSelected: s.setTab,
        destinations: [
          NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: context.tr('home')),
          NavigationDestination(icon: const Icon(Icons.show_chart), label: context.tr('mandi_bhav')),
          NavigationDestination(icon: const Icon(Icons.near_me_outlined), selectedIcon: const Icon(Icons.near_me), label: context.tr('nearby')),
          NavigationDestination(icon: const Icon(Icons.storefront_outlined), selectedIcon: const Icon(Icons.storefront), label: context.tr('market')),
          NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: context.tr('profile')),
        ],
      ),
    );
  }
}
