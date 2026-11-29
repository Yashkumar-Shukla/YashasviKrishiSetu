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
        SectionTitle(context.tr('charges'),
            trailing: TextButton.icon(
                onPressed: () => _editFees(context), icon: const Icon(Icons.edit, size: 18), label: Text(context.tr('edit')))),
        Card(
          child: Column(children: [
            ListTile(dense: true, leading: const Icon(Icons.local_shipping), title: Text(context.tr('fee_transport')),
                trailing: Text('₹${s.fees.transportRsPerQtlPerKm}/qtl/km')),
            ListTile(dense: true, leading: const Icon(Icons.percent), title: Text(context.tr('platform_fee')),
                trailing: Text('${s.fees.platformFeePercent}%')),
            ListTile(dense: true, leading: const Icon(Icons.inventory), title: Text(context.tr('fee_logistics')),
                trailing: Text('₹${s.fees.logisticsRsPerQtl}/qtl')),
          ]),
        ),
        SectionTitle('Lots awaiting consent / verification (${forming.length})'),
        for (final l in forming)
          LotCard(lot: l, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LotDetailScreen(lot: l)))),
        SectionTitle('Management'),
        for (final t in ['Verify farmers', 'Assign quality agents', 'Manage testing / collection centres', 'Logistics partners', 'Disputes'])
          Card(child: ListTile(title: Text(t), trailing: const Icon(Icons.chevron_right), onTap: () => comingSoon(context))),
      ]),
    );
  }

  void _editFees(BuildContext context) {
    final s = context.read<AppState>();
    final t = TextEditingController(text: '${s.fees.transportRsPerQtlPerKm}');
    final p = TextEditingController(text: '${s.fees.platformFeePercent}');
    final l = TextEditingController(text: '${s.fees.logisticsRsPerQtl}');
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(context.trr('charges'), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          TextField(controller: t, keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: '${context.trr('fee_transport')} (₹/qtl/km)')),
          const SizedBox(height: 10),
          TextField(controller: p, keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: '${context.trr('platform_fee')} (%)')),
          const SizedBox(height: 10),
          TextField(controller: l, keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: '${context.trr('fee_logistics')} (₹/qtl)')),
          const SizedBox(height: 14),
          ElevatedButton(
            onPressed: () async {
              final tv = double.tryParse(t.text), pv = double.tryParse(p.text), lv = double.tryParse(l.text);
              if (tv == null || pv == null || lv == null || tv < 0 || pv < 0 || pv > 20 || lv < 0) return;
              Navigator.pop(ctx);
              await s.saveFees(FeeConfig(transportRsPerQtlPerKm: tv, platformFeePercent: pv, logisticsRsPerQtl: lv));
              if (context.mounted) toast(context, context.trr('saved'));
            },
            child: Text(context.trr('save')),
          ),
        ]),
      ),
    );
  }
}
