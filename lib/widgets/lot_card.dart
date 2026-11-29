import 'package:material_ui/material_ui.dart';

import '../localization/strings.dart';
import '../models/pool_lot.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import 'common.dart';

class LotCard extends StatelessWidget {
  final PoolLot lot;
  final VoidCallback onTap;
  const LotCard({super.key, required this.lot, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final best = lot.bestBid;
    final statusColor = switch (lot.status) {
      LotStatus.open => AppColors.green,
      LotStatus.forming => AppColors.gold,
      _ => AppColors.navy,
    };
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(lot.id, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.navy)),
              const Spacer(),
              Pill(context.tr('status_${lot.status.name}'), color: statusColor),
            ]),
            const SizedBox(height: 6),
            Text('${cropLabel(context, lot.crop)}${lot.variety.isNotEmpty ? ' · ${lot.variety}' : ''}',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Wrap(spacing: 6, runSpacing: 4, children: [
              Pill('${context.tr('grade')} ${lot.grade}'),
              Pill('${lot.totalQtl.toStringAsFixed(0)} qtl', color: AppColors.saffron),
              Pill('${lot.members.length} ${context.tr('farmers')}', color: AppColors.navy),
              Pill(lot.region, color: AppColors.gold),
            ]),
            const Divider(height: 20),
            Row(children: [
              const Icon(Icons.gavel, size: 18, color: AppColors.saffron),
              const SizedBox(width: 6),
              Text(best == null
                  ? context.tr('no_bids')
                  : '${context.tr('best_bid')}: ${rupees(best.pricePerQtl)}/qtl (${lot.bids.length})'),
            ]),
          ]),
        ),
      ),
    );
  }
}
