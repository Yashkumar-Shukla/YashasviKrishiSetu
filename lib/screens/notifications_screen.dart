import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../services/app_state.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

/// In-app notifications. Phase 2: Firebase Cloud Messaging for push.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final n = context.watch<AppState>().notifications;
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('notifications'))),
      body: n.isEmpty
          ? Padding(padding: const EdgeInsets.all(16), child: InfoBanner(context.tr('no_bids')))
          : ListView.separated(
              itemCount: n.length,
              separatorBuilder: (_, _) => const Divider(height: 1),
              itemBuilder: (_, i) => ListTile(
                leading: const Icon(Icons.notifications, color: AppColors.saffron),
                title: Text(n[i].text),
                subtitle: Text('${n[i].at.hour.toString().padLeft(2, '0')}:${n[i].at.minute.toString().padLeft(2, '0')}'),
              ),
            ),
    );
  }
}
