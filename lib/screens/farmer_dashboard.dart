import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../localization/strings.dart';
import '../models/place.dart';
import '../models/pool_lot.dart';
import '../services/app_state.dart';
import '../services/location_service.dart';
import '../services/mandi_service.dart';
import '../utils/geo.dart';
import '../utils/stats.dart';
import '../utils/theme.dart';
import '../widgets/common.dart';
import 'add_produce_screen.dart';
import 'home_shell.dart';
import 'notifications_screen.dart';
import 'pooling_screen.dart';
import 'settlement_screen.dart';

class FarmerDashboard extends StatelessWidget {
  const FarmerDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final myLots = s.myLots;
    final bidding = s.lots.where((l) => l.status == LotStatus.open && l.bids.isNotEmpty).length;
    final deals = s.lots.where((l) => l.acceptedBid != null).toList();
    final testing = s.places.nearest(s.lat, s.lng, PlaceType.testingCenter);
    final collection = s.places.nearest(s.lat, s.lng, PlaceType.collectionCenter);

    return Scaffold(
      appBar: AppBar(
        title: const BrandTitle(),
        actions: [
          IconButton(
            icon: Badge(
              isLabelVisible: s.notifications.isNotEmpty,
              label: Text('${s.notifications.length}'),
              child: const Icon(Icons.notifications_outlined),
            ),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AppColors.saffron,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: Text(context.tr('add_produce')),
        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddProduceScreen())),
      ),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 90), children: [
        // Greeting
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [AppColors.green, AppColors.greenLight]),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${context.tr('namaste')}, ${u.name}',
                style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text('${context.tr('farmer_id')}: ${u.id}', style: const TextStyle(color: Colors.white70)),
            const SizedBox(height: 6),
            Row(children: [
              Icon(s.locationSource == LocationSource.gps ? Icons.my_location : Icons.location_searching,
                  size: 16, color: Colors.white),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  '${u.village.isNotEmpty ? '${u.village}, ' : ''}${u.district} · '
                  '${s.locationSource == LocationSource.gps ? context.tr('gps_on') : context.tr('gps_fallback')}',
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                ),
              ),
              if (s.locating)
                const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              else
                InkWell(onTap: s.refreshLocation, child: const Icon(Icons.refresh, color: Colors.white, size: 18)),
            ]),
          ]),
        ),
        const SizedBox(height: 8),
        _ExpectedPriceCard(crop: u.crops.isNotEmpty ? u.crops.first : 'Wheat'),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          childAspectRatio: 1.55,
          mainAxisSpacing: 4,
          crossAxisSpacing: 8,
          children: [
            StatTile(icon: Icons.grass, label: context.tr('my_produce'), value: '${s.produces.length}',
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddProduceScreen()))),
            StatTile(icon: Icons.groups, label: context.tr('my_pooled_lots'), value: '${myLots.length}', color: AppColors.saffron,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PoolingScreen()))),
            StatTile(icon: Icons.gavel, label: context.tr('current_bidding'), value: '$bidding', color: AppColors.navy,
                onTap: () => s.setTab(Tabs.market)),
            StatTile(icon: Icons.receipt_long, label: context.tr('transactions'), value: '${deals.length}', color: AppColors.gold,
                onTap: () {
                  if (deals.isEmpty) return comingSoon(context);
                  Navigator.push(context, MaterialPageRoute(builder: (_) => SettlementScreen(lot: deals.first)));
                }),
          ],
        ),
        SectionTitle(context.tr('pooling')),
        Card(
          child: ListTile(
            leading: const CircleAvatar(backgroundColor: AppColors.saffron, child: Icon(Icons.groups, color: Colors.white)),
            title: Text(context.tr('create_pool')),
            subtitle: Text(context.tr('pool_hint'), maxLines: 2, overflow: TextOverflow.ellipsis),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PoolingScreen())),
          ),
        ),
        SectionTitle(context.tr('nearby'), trailing: TextButton(onPressed: () => s.setTab(Tabs.nearby), child: const Icon(Icons.arrow_forward))),
        if (testing != null)
          _NearestTile(icon: Icons.science, label: context.tr('nearest_testing'), name: testing.place.name,
              km: testing.distanceKm, lat: testing.place.lat, lng: testing.place.lng),
        if (collection != null)
          _NearestTile(icon: Icons.warehouse, label: context.tr('nearest_collection'), name: collection.place.name,
              km: collection.distanceKm, lat: collection.place.lat, lng: collection.place.lng),
        SectionTitle(context.tr('how_it_works')),
        const _HowItWorks(),
      ]),
    );
  }
}

class _NearestTile extends StatelessWidget {
  final IconData icon;
  final String label, name;
  final double km, lat, lng;
  const _NearestTile({required this.icon, required this.label, required this.name, required this.km, required this.lat, required this.lng});

  @override
  Widget build(BuildContext context) => Card(
        child: ListTile(
          leading: Icon(icon, color: AppColors.green),
          title: Text(name),
          subtitle: Text('$label · ${formatKm(km)}'),
          trailing: IconButton(
            icon: const Icon(Icons.directions, color: AppColors.saffron),
            onPressed: () => openUri(context, directionsUri(lat, lng)),
          ),
        ),
      );
}

class _ExpectedPriceCard extends StatefulWidget {
  final String crop;
  const _ExpectedPriceCard({required this.crop});

  @override
  State<_ExpectedPriceCard> createState() => _ExpectedPriceCardState();
}

class _ExpectedPriceCardState extends State<_ExpectedPriceCard> {
  late Future<MandiSnapshot> _f = MandiService().load(widget.crop);

  @override
  void didUpdateWidget(covariant _ExpectedPriceCard old) {
    super.didUpdateWidget(old);
    if (old.crop != widget.crop) _f = MandiService().load(widget.crop);
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return FutureBuilder<MandiSnapshot>(
      future: _f,
      builder: (context, snap) {
        if (!snap.hasData) return const Card(child: SizedBox(height: 80, child: Center(child: CircularProgressIndicator())));
        final withLoc = snap.data!.latest.where((p) => p.lat != null).toList();
        if (withLoc.isEmpty) return const SizedBox.shrink();
        withLoc.sort((a, b) => s.distanceTo(a.lat!, a.lng!).compareTo(s.distanceTo(b.lat!, b.lng!)));
        final near = withLoc.first;
        final km = s.distanceTo(near.lat!, near.lng!);
        return Card(
          child: ListTile(
            onTap: () => s.setTab(Tabs.mandi),
            leading: const CircleAvatar(backgroundColor: AppColors.cream, child: Icon(Icons.currency_rupee, color: AppColors.saffron)),
            title: Text('${context.tr('expected_price_card')} · ${cropLabel(context, widget.crop)}'),
            subtitle: Text('${near.market} (${formatKm(km)}) · ${snap.data!.live ? context.tr('live_data') : context.tr('sample_data')}'),
            trailing: Text('${rupees(near.modalPrice)}\n/qtl',
                textAlign: TextAlign.right,
                style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.green, fontSize: 16)),
          ),
        );
      },
    );
  }
}

class _HowItWorks extends StatelessWidget {
  const _HowItWorks();

  @override
  Widget build(BuildContext context) {
    final hi = context.isHindi;
    final steps = hi
        ? ['किसान', 'गुणवत्ता जाँच', 'पूलिंग', 'खरीदार बोली', 'समझौता', 'डिलीवरी', 'भुगतान']
        : ['Farmer', 'Quality testing', 'Pooling', 'Buyer bidding', 'Agreement', 'Delivery', 'Settlement'];
    final icons = [Icons.agriculture, Icons.science, Icons.groups, Icons.gavel, Icons.handshake, Icons.local_shipping, Icons.payments];
    return SizedBox(
      height: 92,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: steps.length,
        separatorBuilder: (_, _) => const Icon(Icons.arrow_forward, color: AppColors.gold),
        itemBuilder: (_, i) => SizedBox(
          width: 86,
          child: Column(children: [
            CircleAvatar(backgroundColor: AppColors.cream, child: Icon(icons[i], color: AppColors.green)),
            const SizedBox(height: 6),
            Text(steps[i], textAlign: TextAlign.center, style: const TextStyle(fontSize: 12)),
          ]),
        ),
      ),
    );
  }
}

