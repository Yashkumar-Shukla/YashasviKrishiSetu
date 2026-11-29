import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../database/mock_data.dart';
import '../localization/strings.dart';
import '../services/app_state.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

class RegistrationScreen extends StatefulWidget {
  const RegistrationScreen({super.key});

  @override
  State<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends State<RegistrationScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _district = TextEditingController();
  final _village = TextEditingController();
  final _land = TextEditingController();
  final _org = TextEditingController();
  String? _state;
  final Set<String> _crops = {};
  bool _consent = false;

  @override
  void dispose() {
    for (final c in [_name, _district, _village, _land, _org]) {
      c.dispose();
    }
    super.dispose();
  }

  void _submit() async {
    if (!_form.currentState!.validate() || !_consent) {
      if (!_consent) toast(context, context.trr('consent_text'));
      return;
    }
    final s = context.read<AppState>();
    final u = s.user!;
    u
      ..name = _name.text.trim()
      ..state = _state ?? ''
      ..district = _district.text.trim()
      ..village = _village.text.trim()
      ..landAcres = double.tryParse(_land.text) ?? 0
      ..crops = _crops.toList()
      ..orgName = _org.text.trim();
    await s.saveProfile();
    // Ask for GPS right after registration so "Nearby" works immediately.
    s.refreshLocation();
  }

  @override
  Widget build(BuildContext context) {
    final u = context.watch<AppState>().user!;
    String? req(String? v) => (v == null || v.trim().isEmpty) ? context.tr('required') : null;
    return Scaffold(
      appBar: AppBar(title: Text(context.tr('registration'))),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Card(
            child: ListTile(
              leading: const Icon(Icons.badge, color: AppColors.saffron),
              title: Text(u.isFarmer ? context.tr('farmer_id') : context.tr('user_id')),
              subtitle: Text(u.id, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              trailing: Text('+91 ${u.mobile}'),
            ),
          ),
          const SizedBox(height: 10),
          TextFormField(controller: _name, decoration: InputDecoration(labelText: context.tr('name')), validator: req),
          if (!u.isFarmer) ...[
            const SizedBox(height: 12),
            TextFormField(controller: _org, decoration: InputDecoration(labelText: context.tr('org_name')), validator: req),
          ],
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _state,
            decoration: InputDecoration(labelText: context.tr('state')),
            items: [for (final s in MockData.states) DropdownMenuItem(value: s, child: Text(s))],
            onChanged: (v) => setState(() => _state = v),
            validator: req,
          ),
          const SizedBox(height: 12),
          TextFormField(controller: _district, decoration: InputDecoration(labelText: context.tr('district')), validator: req),
          if (u.isFarmer) ...[
            const SizedBox(height: 12),
            TextFormField(controller: _village, decoration: InputDecoration(labelText: context.tr('village')), validator: req),
            const SizedBox(height: 12),
            TextFormField(
              controller: _land,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: context.tr('land_acres')),
            ),
            SectionTitle(context.tr('crops_grown')),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final c in MockData.crops)
                FilterChip(
                  label: Text(cropLabel(context, c)),
                  selected: _crops.contains(c),
                  onSelected: (v) => setState(() => v ? _crops.add(c) : _crops.remove(c)),
                ),
            ]),
          ],
          const SizedBox(height: 12),
          CheckboxListTile(
            value: _consent,
            onChanged: (v) => setState(() => _consent = v ?? false),
            controlAffinity: ListTileControlAffinity.leading,
            contentPadding: EdgeInsets.zero,
            title: Text(context.tr('consent_text'), style: const TextStyle(fontSize: 13)),
          ),
          // TODO(Phase 2): duplicate-registration check on mobile + name/village in Firestore;
          // optional agent verification; Aadhaar only if legally permissible and consent-based.
          const SizedBox(height: 8),
          ElevatedButton(onPressed: _submit, child: Text(context.tr('register'))),
        ]),
      ),
    );
  }
}
