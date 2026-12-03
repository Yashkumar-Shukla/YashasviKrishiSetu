import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../models/mandi_price.dart';
import '../services/app_state.dart';
import '../services/mandi_service.dart';
import '../utils/geo.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/charts.dart';
import '../widgets/common.dart';

/// Mandi Bhav: prices from different Indian mandis, ranked by what the farmer
/// actually takes home after transport from their GPS location, plus
/// cross-mandi rate correlation and spread.
class MandiPricesScreen extends StatefulWidget {
  const MandiPricesScreen({super.key});

  @override
  State<MandiPricesScreen> createState() => _MandiPricesScreenState();
}

class _MandiPricesScreenState extends State<MandiPricesScreen> {
  final _svc = MandiService();
  String _crop = 'Wheat';
  late Future<MandiSnapshot> _future;

  @override
  void initState() {
    super.initState();
    final crops = context.read<AppState>().user?.crops ?? [];
    if (crops.isNotEmpty) _crop = crops.first;
    _future = _svc.load(_crop);
  }

  void _select(String c) => setState(() {
        _crop = c;
        _future = _svc.load(c);
      });

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return Scaffold(
      appBar: AppBar(
        title: Text(context.tr('mandi_bhav')),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: () => _select(_crop))],
      ),
      body: Column(children: [
        SizedBox(
          height: 56,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            children: [
              for (final c in MockData.crops)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(label: Text(cropLabel(context, c)), selected: _crop == c, onSelected: (_) => _select(c)),
                ),
            ],
          ),
        ),
        Expanded(
          child: FutureBuilder<MandiSnapshot>(
            future: _future,
            builder: (context, snap) {
              if (!snap.hasData) return const Center(child: CircularProgressIndicator());
              return _Body(data: snap.data!, lat: s.lat, lng: s.lng, transport: s.fees.transportRsPerQtlPerKm);
            },
          ),
        ),
      ]),
    );
  }
}

class _Row {
  final MandiPrice p;
  final double? km;
  final double? net;
  _Row(this.p, this.km, this.net);
}

class _Body extends StatelessWidget {
  final MandiSnapshot data;
  final double lat, lng, transport;
  const _Body({required this.data, required this.lat, required this.lng, required this.transport});

  @override
  Widget build(BuildContext context) {
    final rows = data.latest.map((p) {
      final km = p.lat == null ? null : distanceKm(lat, lng, p.lat!, p.lng!);
      final net = km == null ? null : p.modalPrice - km * transport;
      return _Row(p, km, net);
    }).toList();

    // Near mandis (within 400 km) ranked by net price after transport.
    final near = rows.where((r) => r.km != null && r.km! <= 400).toList()..sort((a, b) => b.net!.compareTo(a.net!));
    final nearest = rows.where((r) => r.km != null).toList()..sort((a, b) => a.km!.compareTo(b.km!));

    final prices = rows.map((r) => r.p.modalPrice).toList();
    final hiRow = rows.reduce((a, b) => a.p.modalPrice >= b.p.modalPrice ? a : b);
    final loRow = rows.reduce((a, b) => a.p.modalPrice <= b.p.modalPrice ? a : b);

    // Correlation among the 6 nearest mandis with history (fallback: first 6).
    final corrMarkets = (nearest.isNotEmpty ? nearest.map((r) => r.p.market) : rows.map((r) => r.p.market))
        .where(data.series.containsKey)
        .take(6)
        .toList();
    final changes = {for (final m in corrMarkets) m: pctChanges(data.series[m]!)};
    final matrix = [
      for (final a in corrMarkets) [for (final b in corrMarkets) a == b ? 1.0 : pearson(changes[a]!, changes[b]!)]
    ];
    final trend = {for (final m in corrMarkets.take(4)) m: data.series[m]!};

    final strongest = <(String, String, double)>[];
    for (var i = 0; i < corrMarkets.length; i++) {
      for (var j = i + 1; j < corrMarkets.length; j++) {
        final v = matrix[i][j];
        if (v != null) strongest.add((corrMarkets[i], corrMarkets[j], v));
      }
    }
    strongest.sort((a, b) => b.$3.compareTo(a.$3));

    return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
      InfoBanner(
        data.live
            ? '${context.tr('live_data')} · ${_asOf(data)}${data.historyIsSample ? ' · correlation: ${context.tr('sample_data')}' : ''}'
            : '${context.tr('sample_data')} · Agmarknet API key → live',
        icon: data.live ? Icons.cloud_done : Icons.science_outlined,
        color: data.live ? AppColors.green : AppColors.saffron,
      ),
      if (near.isNotEmpty) ...[
        SectionTitle(context.tr('nearest_mandis')),
        for (var i = 0; i < near.length && i < 6; i++) _MandiTile(row: near[i], best: i == 0),
        Text('* ${context.tr('net_after_transport')}: ₹$transport/qtl/km',
            style: const TextStyle(fontSize: 11, color: Colors.black54)),
      ],
      SectionTitle(context.tr('price_spread')),
      Row(children: [
        Expanded(child: _Stat(context.tr('highest'), rupees(hiRow.p.modalPrice), hiRow.p.market, AppColors.green)),
        Expanded(child: _Stat(context.tr('average'), rupees(mean(prices)), '${rows.length} mandis', AppColors.navy)),
        Expanded(child: _Stat(context.tr('lowest'), rupees(loRow.p.modalPrice), loRow.p.market, AppColors.saffron)),
      ]),
      if (trend.isNotEmpty) ...[
        SectionTitle(context.tr('price_trend')),
        Card(child: Padding(padding: const EdgeInsets.all(12), child: MultiLineChart(series: trend))),
      ],
      if (corrMarkets.length >= 2) ...[
        SectionTitle(context.tr('correlation')),
        Text(context.tr('correlation_help'), style: const TextStyle(fontSize: 12, color: Colors.black54)),
        const SizedBox(height: 8),
        Card(child: Padding(padding: const EdgeInsets.all(10), child: CorrelationMatrix(labels: corrMarkets, values: matrix))),
        if (strongest.isNotEmpty)
          InfoBanner(
            '${strongest.first.$1} ↔ ${strongest.first.$2}: ${strongest.first.$3.toStringAsFixed(2)}'
            '${strongest.length > 1 ? '   ·   ${strongest.last.$1} ↔ ${strongest.last.$2}: ${strongest.last.$3.toStringAsFixed(2)}' : ''}',
            icon: Icons.insights,
            color: AppColors.navy,
          ),
      ],
      SectionTitle(context.tr('all_mandis')),
      Card(
        child: Column(children: [
          for (final r in [...rows]..sort((a, b) => b.p.modalPrice.compareTo(a.p.modalPrice)))
            ListTile(
              dense: true,
              title: Text('${r.p.market}, ${r.p.state}'),
              subtitle: Text('${rupees(r.p.minPrice)} – ${rupees(r.p.maxPrice)}${r.km != null ? ' · ${formatKm(r.km!)}' : ''}'),
              trailing: Text(rupees(r.p.modalPrice), style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
        ]),
      ),
    ]);
  }
}

class _MandiTile extends StatelessWidget {
  final _Row row;
  final bool best;
  const _MandiTile({required this.row, required this.best});

  @override
  Widget build(BuildContext context) => Card(
        color: best ? Color.alphaBlend(AppColors.green.withValues(alpha: 0.08), Colors.white) : null,
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: best ? AppColors.green : AppColors.cream,
            child: Icon(best ? Icons.star : Icons.storefront, color: best ? Colors.white : AppColors.green),
          ),
          title: Text(row.p.market, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${formatKm(row.km!)} · ${context.tr('modal_price')} ${rupees(row.p.modalPrice)}'),
            if (best) Padding(padding: const EdgeInsets.only(top: 4), child: Pill(context.tr('best_choice'))),
          ]),
          trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(rupees(row.net!), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.green, fontSize: 16)),
            Text(context.tr('net_after_transport'), style: const TextStyle(fontSize: 10, color: Colors.black54)),
          ]),
          onTap: () => openUri(context, directionsUri(row.p.lat!, row.p.lng!)),
        ),
      );
}

class _Stat extends StatelessWidget {
  final String label, value, sub;
  final Color color;
  const _Stat(this.label, this.value, this.sub, this.color);

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.all(3),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Column(children: [
            Text(label, style: const TextStyle(fontSize: 12, color: Colors.black54)),
            const SizedBox(height: 4),
            FittedBox(child: Text(value, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: color))),
            Text(sub, style: const TextStyle(fontSize: 11), overflow: TextOverflow.ellipsis),
          ]),
        ),
      );
}

/// Most recent arrival date in the snapshot, e.g. "2 Dec 2026".
String _asOf(MandiSnapshot data) {
  if (data.latest.isEmpty) return '';
  final d = data.latest.map((p) => p.date).reduce((a, b) => a.isAfter(b) ? a : b);
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${d.day} ${m[d.month - 1]} ${d.year}';
}
