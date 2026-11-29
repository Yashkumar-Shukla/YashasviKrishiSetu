import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../models/produce.dart';
import '../services/app_state.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import 'pooling_screen.dart';

class AddProduceScreen extends StatefulWidget {
  const AddProduceScreen({super.key});

  @override
  State<AddProduceScreen> createState() => _AddProduceScreenState();
}

class _AddProduceScreenState extends State<AddProduceScreen> {
  final _form = GlobalKey<FormState>();
  String _crop = 'Wheat';
  String _grade = 'A';
  final _variety = TextEditingController();
  final _qty = TextEditingController();
  final _moisture = TextEditingController(text: '12');
  final _price = TextEditingController();
  int _year = DateTime.now().year;

  @override
  void initState() {
    super.initState();
    final crops = context.read<AppState>().user?.crops ?? [];
    if (crops.isNotEmpty) _crop = crops.first;
  }

  @override
  void dispose() {
    for (final c in [_variety, _qty, _moisture, _price]) {
      c.dispose();
    }
    super.dispose();
  }

  void _save() {
    if (!_form.currentState!.validate()) return;
    final s = context.read<AppState>();
    final u = s.user!;
    s.addProduce(Produce(
      id: 'P${DateTime.now().millisecondsSinceEpoch}',
      farmerId: u.id,
      farmerName: u.name,
      crop: _crop,
      variety: _variety.text.trim(),
      quantityQtl: double.parse(_qty.text),
      harvestYear: _year,
      moisturePct: double.tryParse(_moisture.text) ?? 0,
      grade: _grade,
      expectedPrice: double.tryParse(_price.text),
      lat: s.lat,
      lng: s.lng,
      village: u.village,
    ));
    toast(context, context.trr('produce_saved'));
    _qty.clear();
    _variety.clear();
    _price.clear();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    String? numReq(String? v) => (double.tryParse(v ?? '') ?? 0) <= 0 ? context.tr('required') : null;
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('add_produce'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Form(
          key: _form,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            DropdownButtonFormField<String>(
              initialValue: _crop,
              decoration: InputDecoration(labelText: context.tr('crop')),
              items: [for (final c in MockData.crops) DropdownMenuItem(value: c, child: Text(cropLabel(context, c)))],
              onChanged: (v) => setState(() => _crop = v!),
            ),
            const SizedBox(height: 12),
            TextFormField(controller: _variety, decoration: InputDecoration(labelText: context.tr('variety'), hintText: 'HD-2967 / Pusa 1121')),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: TextFormField(
                  controller: _qty,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(labelText: context.tr('quantity_qtl')),
                  validator: numReq,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: DropdownButtonFormField<int>(
                  initialValue: _year,
                  decoration: InputDecoration(labelText: context.tr('harvest_year')),
                  items: [for (var y = DateTime.now().year; y >= DateTime.now().year - 2; y--) DropdownMenuItem(value: y, child: Text('$y'))],
                  onChanged: (v) => setState(() => _year = v!),
                ),
              ),
            ]),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: TextFormField(
                  controller: _moisture,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(labelText: context.tr('moisture')),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'A', label: Text('A')),
                    ButtonSegment(value: 'B', label: Text('B')),
                    ButtonSegment(value: 'C', label: Text('C')),
                  ],
                  selected: {_grade},
                  onSelectionChanged: (v) => setState(() => _grade = v.first),
                ),
              ),
            ]),
            const SizedBox(height: 12),
            TextFormField(
              controller: _price,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: context.tr('expected_price')),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              icon: const Icon(Icons.photo_camera),
              label: Text(context.tr('photos')),
              onPressed: () => comingSoon(context), // Phase 3: image_picker + Firebase Storage
            ),
            const SizedBox(height: 8),
            InfoBanner('📍 ${s.lat.toStringAsFixed(4)}, ${s.lng.toStringAsFixed(4)}', icon: Icons.place, color: AppColors.green),
            const SizedBox(height: 8),
            ElevatedButton(onPressed: _save, child: Text(context.tr('save'))),
          ]),
        ),
        if (s.produces.isNotEmpty) SectionTitle(context.tr('my_produce')),
        for (final p in s.produces)
          Card(
            child: ListTile(
              leading: const Icon(Icons.grass, color: AppColors.green),
              title: Text('${cropLabel(context, p.crop)} ${p.variety.isNotEmpty ? '· ${p.variety}' : ''}'),
              subtitle: Text('${p.quantityQtl.toStringAsFixed(0)} qtl · ${context.tr('grade')} ${p.grade} · ${p.moisturePct}%'
                  '${p.expectedPrice != null ? ' · ${rupees(p.expectedPrice!)}' : ''}'),
              trailing: p.status == ProduceStatus.listed
                  ? TextButton(
                      onPressed: () => Navigator.push(context,
                          MaterialPageRoute(builder: (_) => PoolingScreen(initialProduce: p))),
                      child: Text(context.tr('create_pool')),
                    )
                  : Pill(context.tr('status_${p.status.name}')),
            ),
          ),
      ]),
    );
  }
}
