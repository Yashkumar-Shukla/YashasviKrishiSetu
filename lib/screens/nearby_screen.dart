import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/place.dart';
import '../services/app_state.dart';
import '../services/location_service.dart';
import '../services/places_service.dart';
import '../utils/geo.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';

/// Uses the farmer's Google (device) location to list the nearest
/// farmers for pooling, testing centres, collection centres and logistics providers.
class NearbyScreen extends StatefulWidget {
  const NearbyScreen({super.key});

  @override
  State<NearbyScreen> createState() => _NearbyScreenState();
}

class _NearbyScreenState extends State<NearbyScreen> {
  double _radius = 50;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final tabs = [
      (PlaceType.farmer, context.tr('farmers_pooling'), Icons.groups),
      (PlaceType.testingCenter, context.tr('testing_centers'), Icons.science),
      (PlaceType.collectionCenter, context.tr('collection_centers'), Icons.warehouse),
      (PlaceType.logistics, context.tr('logistics'), Icons.local_shipping),
    ];
    return DefaultTabController(
      length: tabs.length,
      child: Scaffold(
        appBar: AppBar(
          title: Text(context.tr('nearby')),
          bottom: TabBar(
            isScrollable: true,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            indicatorColor: AppColors.gold,
            tabs: [for (final t in tabs) Tab(icon: Icon(t.$3), text: t.$2)],
          ),
        ),
        body: Column(children: [
          _LocationCard(radius: _radius, onRadius: (v) => setState(() => _radius = v)),
          Expanded(
            child: TabBarView(children: [
              for (final t in tabs)
                _PlaceList(
                  items: s.places.nearby(lat: s.lat, lng: s.lng, type: t.$1, radiusKm: _radius),
                ),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _LocationCard extends StatelessWidget {
  final double radius;
  final ValueChanged<double> onRadius;
  const _LocationCard({required this.radius, required this.onRadius});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final gps = s.locationSource == LocationSource.gps;
    return Container(
      color: Colors.white,
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
      child: Column(children: [
        Row(children: [
          Icon(gps ? Icons.my_location : Icons.location_disabled, color: gps ? AppColors.green : AppColors.saffron),
          const SizedBox(width: 8),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(gps ? context.tr('gps_on') : context.tr('gps_fallback'), style: const TextStyle(fontWeight: FontWeight.w600)),
              Text('${s.lat.toStringAsFixed(4)}, ${s.lng.toStringAsFixed(4)}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
            ]),
          ),
          s.locating
              ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2))
              : TextButton.icon(onPressed: s.refreshLocation, icon: const Icon(Icons.gps_fixed), label: Text(context.tr('use_gps'))),
        ]),
        Row(children: [
          Text('${context.tr('radius')}: ${radius.round()} km', style: const TextStyle(fontSize: 13)),
          Expanded(child: Slider(value: radius, min: 5, max: 200, divisions: 39, onChanged: onRadius)),
        ]),
      ]),
    );
  }
}

class _PlaceList extends StatelessWidget {
  final List<NearbyPlace> items;
  const _PlaceList({required this.items});

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) {
      return Padding(padding: const EdgeInsets.all(16), child: InfoBanner(context.tr('none_nearby')));
    }
    return ListView(padding: const EdgeInsets.all(12), children: [
      if (items.first.place.isDemo)
        InfoBanner(context.tr('demo_data'))
      else if (context.read<AppState>().places.usingSample(context.read<AppState>().lat, context.read<AppState>().lng))
        InfoBanner(context.tr('sample_data')),
      for (final n in items) _PlaceCard(n),
    ]);
  }
}

class _PlaceCard extends StatelessWidget {
  final NearbyPlace n;
  const _PlaceCard(this.n);

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final p = n.place;
    final isFarmer = p.type == PlaceType.farmer;
    final invited = s.invitedFarmers.contains(p.id);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(p.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
            Pill(formatKm(n.distanceKm), color: AppColors.saffron),
          ]),
          const SizedBox(height: 4),
          Text(p.address, style: const TextStyle(color: Colors.black54, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(spacing: 6, runSpacing: 4, children: [
            if (isFarmer) ...[
              Pill(cropLabel(context, p.crop ?? '')),
              Pill('${context.tr('grade')} ${p.grade}'),
              Pill('${p.quantityQtl?.toStringAsFixed(0)} qtl', color: AppColors.navy),
            ],
            for (final sv in p.services) Pill(sv, color: AppColors.navy),
            if (p.capacity != null) Pill(p.capacity!, color: AppColors.gold),
            if (p.ratePerKm != null) Pill('₹${p.ratePerKm!.toStringAsFixed(0)}/km', color: AppColors.gold),
            if (!isFarmer) Pill('★ ${p.rating.toStringAsFixed(1)}', color: AppColors.gold),
          ]),
          const SizedBox(height: 8),
          Row(children: [
            if (p.phone.isNotEmpty)
              TextButton.icon(
                onPressed: () => openUri(context, Uri(scheme: 'tel', path: p.phone)),
                icon: const Icon(Icons.call, size: 18),
                label: Text(context.tr('call')),
              ),
            TextButton.icon(
              onPressed: () => openUri(context, directionsUri(p.lat, p.lng)),
              icon: const Icon(Icons.directions, size: 18),
              label: Text(context.tr('directions')),
            ),
            const Spacer(),
            if (isFarmer)
              invited
                  ? OutlinedButton.icon(
                      onPressed: () => s.toggleInvite(p.id),
                      icon: const Icon(Icons.check, size: 18),
                      label: Text(context.tr('invited')))
                  : ElevatedButton(
                      style: ElevatedButton.styleFrom(minimumSize: const Size(40, 38)),
                      onPressed: () => s.toggleInvite(p.id),
                      child: Text(context.tr('invite_pool'))),
          ]),
        ]),
      ),
    );
  }
}
