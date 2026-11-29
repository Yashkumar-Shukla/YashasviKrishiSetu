import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/pool_lot.dart';
import '../models/user_profile.dart';
import '../services/app_state.dart';
import '../utils/geo.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import 'settlement_screen.dart';

/// Lot details + Screen 9 (Bidding).
class LotDetailScreen extends StatefulWidget {
  final PoolLot lot;
  const LotDetailScreen({super.key, required this.lot});

  @override
  State<LotDetailScreen> createState() => _LotDetailScreenState();
}

class _LotDetailScreenState extends State<LotDetailScreen> {
  @override
  void initState() {
    super.initState();
    context.read<AppState>().loadNames(widget.lot);
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    // Backend mode: the lot object is replaced on every database update.
    final lot = s.lots.firstWhere((l) => l.id == widget.lot.id, orElse: () => widget.lot);
    final u = s.user!;
    final isBuyer = u.role == UserRole.buyer || u.role == UserRole.exporter;
    final isMember = s.isMember(lot);
    final canAccept = (isMember || u.role == UserRole.admin) && lot.status == LotStatus.open;
    // Privacy: buyers don't see farmer identities until the deal is confirmed.
    final showNames = (!isBuyer || lot.status != LotStatus.open) && lot.members.every((m) => m.farmerName.isNotEmpty);
    final bids = [...lot.bids]..sort((a, b) => b.pricePerQtl.compareTo(a.pricePerQtl));

    return Scaffold(
      appBar: AppBar(title: Text(lot.id)),
      bottomNavigationBar: isBuyer && lot.status == LotStatus.open
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.gavel),
                  label: Text(context.tr('place_bid')),
                  onPressed: () => _bidSheet(context, lot),
                ),
              ),
            )
          : lot.acceptedBid != null
              ? SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: ElevatedButton.icon(
                      icon: const Icon(Icons.receipt_long),
                      label: Text(context.tr('settlement')),
                      onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => SettlementScreen(lot: lot))),
                    ),
                  ),
                )
              : null,
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text('${cropLabel(context, lot.crop)} ${lot.variety}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Wrap(spacing: 6, runSpacing: 4, children: [
          Pill('${context.tr('grade')} ${lot.grade}'),
          Pill('${lot.totalQtl.toStringAsFixed(0)} qtl', color: AppColors.saffron),
          Pill(lot.region, color: AppColors.gold),
          Pill('${formatKm(s.distanceTo(lot.lat, lot.lng))} away', color: AppColors.navy),
          Pill(context.tr('status_${lot.status.name}'), color: AppColors.navy),
        ]),
        SectionTitle(context.tr('quality_report')),
        Card(
          child: ListTile(
            leading: const Icon(Icons.verified, color: AppColors.green),
            title: Text(lot.qualityNote.isEmpty ? '—' : lot.qualityNote),
            subtitle: lot.collectionCenter != null ? Text('📦 ${lot.collectionCenter}') : null,
          ),
        ),
        if (lot.status == LotStatus.forming &&
            lot.members.any((m) => !m.consent && (m.farmerId == u.id || m.farmerId == s.backend?.uid)))
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: ElevatedButton.icon(
              icon: const Icon(Icons.how_to_reg),
              label: Text(context.tr('give_consent')),
              onPressed: () async {
                final err = await s.giveConsent(lot);
                if (context.mounted) toast(context, err ?? context.trr('consent_given'));
              },
            ),
          ),
        SectionTitle('${context.tr('members')} (${lot.members.length})'),
        if (!showNames) InfoBanner(context.tr('buyer_privacy'), icon: Icons.lock_outline),
        Card(
          child: Column(children: [
            for (var i = 0; i < lot.members.length; i++)
              ListTile(
                dense: true,
                leading: CircleAvatar(radius: 14, backgroundColor: AppColors.cream, child: Text('${i + 1}')),
                title: Text(showNames ? lot.members[i].farmerName : 'Farmer ${String.fromCharCode(65 + i)}'),
                trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                  Text('${lot.members[i].quantityQtl.toStringAsFixed(0)} qtl'),
                  const SizedBox(width: 8),
                  Icon(lot.members[i].consent ? Icons.check_circle : Icons.hourglass_top,
                      size: 18, color: lot.members[i].consent ? AppColors.green : AppColors.gold),
                ]),
              ),
          ]),
        ),
        SectionTitle('${context.tr('current_bidding')} (${bids.length})'),
        if (lot.reservePrice != null && !isBuyer)
          Text('Reserve: ${rupees(lot.reservePrice!)}/qtl', style: const TextStyle(color: Colors.black54)),
        if (bids.isEmpty) InfoBanner(context.tr('no_bids')),
        for (final b in bids)
          Card(
            color: b.accepted ? Color.alphaBlend(AppColors.green.withValues(alpha: 0.08), Colors.white) : null,
            child: ListTile(
              title: Text('${rupees(b.pricePerQtl)}/qtl · ${b.quantityQtl.toStringAsFixed(0)} qtl',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text('${b.buyerName} · valid till ${b.validTill.day}/${b.validTill.month} · ${rupees(b.value)}'),
              trailing: b.accepted
                  ? Pill(context.tr('deal_confirmed'))
                  : canAccept
                      ? TextButton(
                          onPressed: () async {
                            final ok = context.trr('deal_confirmed');
                            final err = await s.acceptBid(lot, b);
                            if (context.mounted) toast(context, err ?? ok);
                          },
                          child: Text(context.tr('accept_bid')),
                        )
                      : null,
            ),
          ),
      ]),
    );
  }

  void _bidSheet(BuildContext context, PoolLot lot) {
    final price = TextEditingController(text: lot.bestBid != null ? (lot.bestBid!.pricePerQtl + 10).toStringAsFixed(0) : '');
    final qty = TextEditingController(text: lot.totalQtl.toStringAsFixed(0));
    final days = TextEditingController(text: '2');
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('${context.trr('place_bid')} · ${lot.id}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          TextField(controller: price, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: context.trr('price_per_qtl'))),
          const SizedBox(height: 10),
          TextField(controller: qty, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: context.trr('bid_qty'))),
          const SizedBox(height: 10),
          TextField(controller: days, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: context.trr('valid_days'))),
          const SizedBox(height: 14),
          ElevatedButton(
            onPressed: () async {
              final ok = context.trr('bid_placed');
              Navigator.pop(ctx);
              final err = await context.read<AppState>().placeBid(
                    lot,
                    double.tryParse(price.text) ?? 0,
                    double.tryParse(qty.text) ?? 0,
                    int.tryParse(days.text) ?? 1,
                  );
              if (context.mounted) toast(context, err ?? ok);
            },
            child: Text(context.trr('place_bid')),
          ),
        ]),
      ),
    );
  }
}
