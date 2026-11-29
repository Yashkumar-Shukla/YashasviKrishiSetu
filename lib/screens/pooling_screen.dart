import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../models/place.dart';
import '../models/produce.dart';
import '../services/app_state.dart';
import '../utils/geo.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import 'home_shell.dart';

/// Screen 7 — Farmer pooling. Picks compatible (same crop + grade) farmers
/// near the user's GPS location and combines them into one lot for buyers.
class PoolingScreen extends StatefulWidget {
  final Produce? initialProduce;
  const PoolingScreen({super.key, this.initialProduce});

  @override
  State<PoolingScreen> createState() => _PoolingScreenState();
}

class _PoolingScreenState extends State<PoolingScreen> {
  late String _crop;
  late String _grade;
  double _radius = 25;
  Produce? _own;
  late Set<String> _selected;

  @override
  void initState() {
    super.initState();
    final s = context.read<AppState>();
    _own = widget.initialProduce;
    _crop = _own?.crop ?? (s.user?.crops.isNotEmpty == true ? s.user!.crops.first : 'Wheat');
    _grade = _own?.grade ?? 'A';
    _selected = {...s.invitedFarmers};
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final candidates = s.places.nearby(lat: s.lat, lng: s.lng, type: PlaceType.farmer, radiusKm: _radius, crop: _crop, grade: _grade);
    final ownOptions = s.produces.where((p) => p.status == ProduceStatus.listed && p.crop == _crop && p.grade == _grade).toList();
    if (_own != null && !ownOptions.contains(_own)) _own = null;
    final chosen = candidates.where((c) => _selected.contains(c.place.id)).toList();
    final total = chosen.fold<double>(0, (t, c) => t + (c.place.quantityQtl ?? 0)) + (_own?.quantityQtl ?? 0);
    final collection = s.places.nearest(s.lat, s.lng, PlaceType.collectionCenter);

    return Scaffold(
      appBar: AppBar(title: Text(context.tr('pooling'))),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: ElevatedButton.icon(
            icon: const Icon(Icons.groups),
            label: Text('${context.tr('create_pool')} · ${total.toStringAsFixed(0)} qtl'),
            onPressed: (chosen.isEmpty && _own == null) || (chosen.length + (_own == null ? 0 : 1)) < 2
                ? null
                : () async {
                    final nav = Navigator.of(context);
                    final messenger = ScaffoldMessenger.of(context);
                    final done = context.trr('pool_created');
                    String lotId;
                    try {
                      lotId = await s.createPool(
                      crop: _crop,
                      grade: _grade,
                      farmers: chosen.map((c) => c.place).toList(),
                      own: _own,
                      collectionCenter: collection?.place.name,
                    );
                    } catch (e) {
                      messenger.showSnackBar(SnackBar(content: Text('$e')));
                      return;
                    }
                    messenger.showSnackBar(SnackBar(content: Text('$done: $lotId')));
                    nav.pop();
                    s.setTab(Tabs.market);
                  },
          ),
        ),
      ),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        InfoBanner(context.tr('pool_hint')),
        const SizedBox(height: 8),
        Row(children: [
          Expanded(
            child: DropdownButtonFormField<String>(
              initialValue: _crop,
              decoration: InputDecoration(labelText: context.tr('crop')),
              items: [for (final c in MockData.crops) DropdownMenuItem(value: c, child: Text(cropLabel(context, c)))],
              onChanged: (v) => setState(() {
                _crop = v!;
                _selected.clear();
              }),
            ),
          ),
          const SizedBox(width: 10),
          SegmentedButton<String>(
            segments: const [ButtonSegment(value: 'A', label: Text('A')), ButtonSegment(value: 'B', label: Text('B'))],
            selected: {_grade},
            onSelectionChanged: (v) => setState(() {
              _grade = v.first;
              _selected.clear();
            }),
          ),
        ]),
        const SizedBox(height: 8),
        Text('${context.tr('radius')}: ${_radius.round()} km'),
        Slider(value: _radius, min: 5, max: 100, divisions: 19, onChanged: (v) => setState(() => _radius = v)),
        if (ownOptions.isNotEmpty) ...[
          SectionTitle(context.tr('my_produce')),
          for (final p in ownOptions)
            CheckboxListTile(
              value: _own == p,
              onChanged: (v) => setState(() => _own = v == true ? p : null),
              title: Text('${s.user!.name} (You)'),
              subtitle: Text('${p.quantityQtl.toStringAsFixed(0)} qtl · ${p.variety}'),
            ),
        ],
        SectionTitle('${context.tr('farmers_pooling')} (${candidates.length})'),
        if (candidates.isEmpty) InfoBanner(context.tr('none_nearby')),
        for (final c in candidates)
          Card(
            child: CheckboxListTile(
              value: _selected.contains(c.place.id),
              onChanged: (v) => setState(() => v == true ? _selected.add(c.place.id) : _selected.remove(c.place.id)),
              title: Text(c.place.name),
              subtitle: Text('${c.place.quantityQtl?.toStringAsFixed(0)} qtl · ${context.tr('grade')} ${c.place.grade} · '
                  '${formatKm(c.distanceKm)} · ${c.place.address}'),
              secondary: CircleAvatar(
                backgroundColor: AppColors.cream,
                child: Text(c.place.name[0], style: const TextStyle(color: AppColors.green, fontWeight: FontWeight.w700)),
              ),
            ),
          ),
        if (collection != null) ...[
          SectionTitle(context.tr('nearest_collection')),
          Card(
            child: ListTile(
              leading: const Icon(Icons.warehouse, color: AppColors.saffron),
              title: Text(collection.place.name),
              subtitle: Text('${formatKm(collection.distanceKm)} · ${collection.place.capacity ?? ''}'),
            ),
          ),
        ],
        Card(
          color: AppColors.cream,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(children: [
              Text(context.tr('total'), style: const TextStyle(fontWeight: FontWeight.w700)),
              const Spacer(),
              Text('${total.toStringAsFixed(0)} qtl',
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.green)),
            ]),
          ),
        ),
      ]),
    );
  }
}
