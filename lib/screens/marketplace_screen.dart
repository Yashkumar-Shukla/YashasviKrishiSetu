import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../services/app_state.dart';
import '../widgets/common.dart';
import '../widgets/lot_card.dart';
import 'lot_detail_screen.dart';

/// Screen 8 — Marketplace of pooled lots.
class MarketplaceScreen extends StatefulWidget {
  const MarketplaceScreen({super.key});

  @override
  State<MarketplaceScreen> createState() => _MarketplaceScreenState();
}

class _MarketplaceScreenState extends State<MarketplaceScreen> {
  String? _crop;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final lots = s.lots.where((l) => _crop == null || l.crop == _crop).toList();
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('marketplace'))),
      body: Column(children: [
        SizedBox(
          height: 56,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(label: Text(context.tr('all')), selected: _crop == null, onSelected: (_) => setState(() => _crop = null)),
              ),
              for (final c in MockData.crops)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(label: Text(cropLabel(context, c)), selected: _crop == c, onSelected: (_) => setState(() => _crop = c)),
                ),
            ],
          ),
        ),
        Expanded(
          child: lots.isEmpty
              ? Padding(padding: const EdgeInsets.all(16), child: InfoBanner(context.tr('none_nearby')))
              : ListView(padding: const EdgeInsets.symmetric(horizontal: 16), children: [
                  for (final l in lots)
                    LotCard(
                      lot: l,
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => LotDetailScreen(lot: l))),
                    ),
                ]),
        ),
      ]),
    );
  }
}
