import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/pool_lot.dart';
import '../services/app_state.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import '../widgets/lot_card.dart';
import 'lot_detail_screen.dart';

/// Module 20 — Admin management (basic overview in v1).
class AdminScreen extends StatelessWidget {
  const AdminScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final forming = s.lots.where((l) => l.status == LotStatus.forming).toList();
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('admin_panel'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Row(children: [
          Expanded(child: StatTile(icon: Icons.inventory_2, label: 'Lots', value: '${s.lots.length}')),
          const SizedBox(width: 8),
          Expanded(child: StatTile(icon: Icons.gavel, label: 'Bids', value: '${s.lots.fold<int>(0, (t, l) => t + l.bids.length)}', color: AppColors.saffron)),
          const SizedBox(width: 8),
          Expanded(child: StatTile(icon: Icons.assignment, label: 'Requirements', value: '${s.requirements.length}', color: AppColors.navy)),
        ]),
        SectionTitle('Lots awaiting consent / verification (${forming.length})'),
        for (final l in forming)
          LotCard(lot: l, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LotDetailScreen(lot: l)))),
        SectionTitle('Management'),
        for (final t in ['Verify farmers', 'Assign quality agents', 'Manage testing / collection centres', 'Logistics partners', 'Disputes'])
          Card(child: ListTile(title: Text(t), trailing: const Icon(Icons.chevron_right), onTap: () => comingSoon(context))),
      ]),
    );
  }
}
