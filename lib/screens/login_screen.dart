import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/user_profile.dart';
import '../services/app_state.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _mobile = TextEditingController();
  final _otp = TextEditingController();
  bool _otpSent = false;
  UserRole _role = UserRole.farmer;
  String? _error;

  @override
  void dispose() {
    _mobile.dispose();
    _otp.dispose();
    super.dispose();
  }

  bool _busy = false;

  Future<void> _sendOtp() async {
    final m = _mobile.text.trim();
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(m)) {
      setState(() => _error = context.trr('mobile_number'));
      return;
    }
    setState(() => _busy = true);
    final err = await context.read<AppState>().sendOtp(m, _role);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _otpSent = err == null;
      _error = err;
    });
  }

  Future<void> _verify() async {
    setState(() => _busy = true);
    final err = await context.read<AppState>().verifyOtp(_otp.text.trim());
    if (!mounted) return;
    setState(() {
      _busy = false;
      _error = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final roles = {
      UserRole.farmer: (context.tr('role_farmer'), Icons.agriculture),
      UserRole.buyer: (context.tr('role_buyer'), Icons.storefront),
      UserRole.exporter: (context.tr('role_exporter'), Icons.local_shipping),
      UserRole.agent: (context.tr('role_agent'), Icons.verified),
      UserRole.admin: (context.tr('role_admin'), Icons.admin_panel_settings),
    };
    return Scaffold(
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(20), children: [
          const SizedBox(height: 10),
          const Center(child: BrandLogo(size: 110)),
          const SizedBox(height: 10),
          Text(context.tr('app_name'),
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: AppColors.navy)),
          Text(context.tr('tagline'), textAlign: TextAlign.center, style: const TextStyle(color: AppColors.green)),
          const SizedBox(height: 24),
          Text(context.tr('i_am'), style: const TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            // Backend mode: admin / quality-agent roles are granted by an admin (see BACKEND_SETUP.md).
            for (final e in roles.entries.where((e) =>
                !context.watch<AppState>().online || (e.key != UserRole.admin && e.key != UserRole.agent)))
              ChoiceChip(
                avatar: Icon(e.value.$2, size: 18),
                label: Text(e.value.$1),
                selected: _role == e.key,
                onSelected: (_) => setState(() => _role = e.key),
              ),
          ]),
          const SizedBox(height: 18),
          TextField(
            controller: _mobile,
            keyboardType: TextInputType.phone,
            maxLength: 10,
            enabled: !_otpSent,
            decoration: InputDecoration(
              labelText: context.tr('mobile_number'),
              prefixText: '+91 ',
              prefixIcon: const Icon(Icons.phone_android),
            ),
          ),
          if (_otpSent) ...[
            TextField(
              controller: _otp,
              keyboardType: TextInputType.number,
              maxLength: 6,
              decoration: InputDecoration(labelText: context.tr('enter_otp'), prefixIcon: const Icon(Icons.lock_outline)),
            ),
            if (!context.watch<AppState>().online) InfoBanner(context.tr('demo_otp_hint')),
          ],
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text('⚠ $_error', style: const TextStyle(color: AppColors.danger)),
            ),
          const SizedBox(height: 8),
          ElevatedButton(
            onPressed: _busy ? null : (_otpSent ? _verify : _sendOtp),
            child: Text(_otpSent ? context.tr('verify') : context.tr('send_otp')),
          ),
          TextButton(
            onPressed: () => context.read<AppState>().setLanguage(context.read<AppState>().lang == 'hi' ? 'en' : 'hi'),
            child: Text(context.isHindi ? 'Switch to English' : 'हिंदी में बदलें'),
          ),
        ]),
      ),
    );
  }
}
