import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../services/app_state.dart';
import '../utils/constants.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import 'notifications_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('profile'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Center(child: const BrandLogo(size: 90)),
        const SizedBox(height: 10),
        Center(child: Text(u.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800))),
        Center(child: Text('${u.id} · +91 ${u.mobile}', style: const TextStyle(color: Colors.black54))),
        const SizedBox(height: 12),
        Card(
          child: Column(children: [
            ListTile(leading: const Icon(Icons.badge), title: Text(context.tr('i_am')), trailing: Text(context.tr('role_${u.role.name}'))),
            if (u.orgName.isNotEmpty) ListTile(leading: const Icon(Icons.business), title: Text(context.tr('org_name')), trailing: Text(u.orgName)),
            ListTile(
              leading: const Icon(Icons.place),
              title: Text(context.tr('district')),
              trailing: Text([u.village, u.district, u.state].where((e) => e.isNotEmpty).join(', ')),
            ),
            if (u.isFarmer) ...[
              ListTile(leading: const Icon(Icons.landscape), title: Text(context.tr('land_acres')), trailing: Text('${u.landAcres}')),
              ListTile(
                leading: const Icon(Icons.grass),
                title: Text(context.tr('crops_grown')),
                subtitle: Text(u.crops.map((c) => cropLabel(context, c)).join(', ')),
              ),
            ],
          ]),
        ),
        Card(
          child: Column(children: [
            ListTile(
              leading: const Icon(Icons.translate, color: AppColors.green),
              title: Text(context.tr('language')),
              trailing: SegmentedButton<String>(
                segments: const [ButtonSegment(value: 'hi', label: Text('हिंदी')), ButtonSegment(value: 'en', label: Text('EN'))],
                selected: {s.lang},
                onSelectionChanged: (v) => s.setLanguage(v.first),
              ),
            ),
            ListTile(
              leading: const Icon(Icons.notifications, color: AppColors.green),
              title: Text(context.tr('notifications')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
            ),
            ListTile(
              leading: const Icon(Icons.logout, color: AppColors.danger),
              title: Text(context.tr('logout')),
              onTap: s.logout,
            ),
          ]),
        ),
        const SizedBox(height: 12),
        const Center(child: Text('${Brand.name} · v1.0.0', style: TextStyle(color: Colors.black45, fontSize: 12))),
      ]),
    );
  }
}
