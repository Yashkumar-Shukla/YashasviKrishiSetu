import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/pool_lot.dart';
import '../services/app_state.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

/// Screen 10 — Settlement statement (no real payments in v1, as the guide recommends).
class SettlementScreen extends StatelessWidget {
  final PoolLot lot;
  const SettlementScreen({super.key, required this.lot});

  @override
  Widget build(BuildContext context) {
    final fees = context.watch<AppState>().fees;
    final bid = lot.acceptedBid!;
    final sale = bid.value;
    final fee = sale * fees.platformFeePercent / 100;
    final logistics = bid.quantityQtl * fees.logisticsRsPerQtl;
    final net = sale - fee - logistics;
    final shareBase = lot.totalQtl;

    Widget line(String k, double v, {bool bold = false, Color? color}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(children: [
            Text(k, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w400)),
            const Spacer(),
            Text(rupees(v), style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w600, color: color)),
          ]),
        );

    return Scaffold(
      appBar: AppBar(title: Text('${context.tr('settlement')} · ${lot.id}')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(children: [
              Text('${bid.buyerName} · ${rupees(bid.pricePerQtl)}/qtl × ${bid.quantityQtl.toStringAsFixed(0)} qtl'),
              const Divider(),
              line(context.tr('sale_value'), sale, bold: true),
              line('− ${context.tr('platform_fee')} (${fees.platformFeePercent}%)', fee, color: AppColors.danger),
              line('− ${context.tr('logistics_cost')} (₹${fees.logisticsRsPerQtl}/qtl)', logistics, color: AppColors.danger),
              const Divider(),
              line(context.tr('net_payable'), net, bold: true, color: AppColors.green),
            ]),
          ),
        ),
        SectionTitle(context.tr('farmer_share')),
        Card(
          child: Column(children: [
            for (final m in lot.members)
              ListTile(
                dense: true,
                title: Text(m.farmerName),
                subtitle: Text('${m.quantityQtl.toStringAsFixed(0)} qtl (${(m.quantityQtl / shareBase * 100).toStringAsFixed(1)}%)'),
                trailing: Text(rupees(net * m.quantityQtl / shareBase), style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
          ]),
        ),
        SectionTitle(context.tr('payment_status')),
        InfoBanner(context.tr('pending'), icon: Icons.hourglass_top),
      ]),
    );
  }
}
