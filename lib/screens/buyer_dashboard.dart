import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../models/pool_lot.dart';
import '../models/requirement.dart';
import '../services/app_state.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import '../widgets/lot_card.dart';
import 'home_shell.dart';
import 'lot_detail_screen.dart';
import 'notifications_screen.dart';

/// Screens 12–13 — Buyer / exporter dashboard and requirements.
class BuyerDashboard extends StatelessWidget {
  const BuyerDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final me = u.orgName.isNotEmpty ? u.orgName : u.name;
    final open = s.lots.where((l) => l.status == LotStatus.open).toList();
    final myBids = [for (final l in s.lots) for (final b in l.bids) if (b.buyerName == me) (l, b)];
    return Scaffold(
      appBar: AppBar(
        title: const BrandTitle(),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AppColors.saffron,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.post_add),
        label: Text(context.tr('post_requirement')),
        onPressed: () => _requirementSheet(context),
      ),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 90), children: [
        Text('${context.tr('namaste')}, $me', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        Text(context.tr('buyer_dashboard'), style: const TextStyle(color: Colors.black54)),
        const SizedBox(height: 8),
        Row(children: [
          Expanded(child: StatTile(icon: Icons.inventory_2, label: context.tr('available_lots'), value: '${open.length}', onTap: () => s.setTab(Tabs.market))),
          const SizedBox(width: 8),
          Expanded(child: StatTile(icon: Icons.gavel, label: context.tr('my_bids'), value: '${myBids.length}', color: AppColors.saffron)),
        ]),
        InfoBanner(context.tr('buyer_privacy'), icon: Icons.lock_outline),
        SectionTitle(context.tr('available_lots')),
        for (final l in open.take(3))
          LotCard(lot: l, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LotDetailScreen(lot: l)))),
        if (myBids.isNotEmpty) SectionTitle(context.tr('my_bids')),
        for (final (l, b) in myBids)
          Card(
            child: ListTile(
              title: Text('${l.id} · ${rupees(b.pricePerQtl)}/qtl'),
              subtitle: Text('${b.quantityQtl.toStringAsFixed(0)} qtl · ${cropLabel(context, l.crop)}'),
              trailing: Pill(b.accepted ? context.tr('deal_confirmed') : (b.pricePerQtl >= (l.bestPrice ?? 0) ? 'Leading' : 'Outbid'),
                  color: b.accepted || b.pricePerQtl >= (l.bestPrice ?? 0) ? AppColors.green : AppColors.saffron),
            ),
          ),
        SectionTitle(context.tr('requirements')),
        for (final r in s.requirements)
          Card(
            child: ListTile(
              leading: const Icon(Icons.assignment, color: AppColors.navy),
              title: Text('${r.quantityQtl.toStringAsFixed(0)} qtl ${cropLabel(context, r.crop)} · ${context.tr('grade')} ${r.grade}'),
              subtitle: Text('${r.buyerName} → ${r.deliveryLocation}${r.targetPrice != null ? ' · ${rupees(r.targetPrice!)}' : ''}'),
            ),
          ),
      ]),
    );
  }

  void _requirementSheet(BuildContext context) {
    final s = context.read<AppState>();
    String crop = 'Wheat', grade = 'A';
    final qty = TextEditingController();
    final loc = TextEditingController(text: s.user!.district);
    final price = TextEditingController();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => Padding(
          padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(context.trr('post_requirement'), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: crop,
              items: [for (final c in MockData.crops) DropdownMenuItem(value: c, child: Text(c))],
              onChanged: (v) => set(() => crop = v!),
            ),
            const SizedBox(height: 10),
            SegmentedButton<String>(
              segments: const [ButtonSegment(value: 'A', label: Text('Grade A')), ButtonSegment(value: 'B', label: Text('Grade B'))],
              selected: {grade},
              onSelectionChanged: (v) => set(() => grade = v.first),
            ),
            const SizedBox(height: 10),
            TextField(controller: qty, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: context.trr('quantity_qtl'))),
            const SizedBox(height: 10),
            TextField(controller: loc, decoration: const InputDecoration(labelText: 'Delivery location')),
            const SizedBox(height: 10),
            TextField(controller: price, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: context.trr('price_per_qtl'))),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: () {
                final q = double.tryParse(qty.text) ?? 0;
                if (q <= 0) return;
                s.addRequirement(BuyerRequirement(
                  id: 'R${DateTime.now().millisecondsSinceEpoch}',
                  buyerName: s.user!.orgName.isNotEmpty ? s.user!.orgName : s.user!.name,
                  crop: crop,
                  grade: grade,
                  quantityQtl: q,
                  deliveryLocation: loc.text,
                  targetPrice: double.tryParse(price.text),
                ));
                Navigator.pop(ctx);
              },
              child: Text(context.trr('save')),
            ),
          ]),
        ),
      ),
    );
  }
}
