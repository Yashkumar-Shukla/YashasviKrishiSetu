import 'dart:math' as math;

import '../models/mandi_price.dart';
import '../models/place.dart';

/// SAMPLE DATA ONLY. Replace with Firestore collections (farmers, testing_centers,
/// collection_centers, logistics_providers) once the backend is connected.
/// Names and phone numbers below are fictional.
class MockData {
  static const crops = <String>[
    'Wheat',
    'Paddy (Basmati)',
    'Paddy (Non-Basmati)',
    'Mustard',
    'Bengal Gram',
    'Maize',
    'Soybean',
    'Bajra',
    'Arhar (Tur)',
    'Cotton',
    'Onion',
    'Potato',
  ];

  static const cropsHi = <String, String>{
    'Wheat': 'गेहूँ',
    'Paddy (Basmati)': 'धान (बासमती)',
    'Paddy (Non-Basmati)': 'धान (नॉन-बासमती)',
    'Mustard': 'सरसों',
    'Bengal Gram': 'चना',
    'Maize': 'मक्का',
    'Soybean': 'सोयाबीन',
    'Bajra': 'बाजरा',
    'Arhar (Tur)': 'अरहर (तुअर)',
    'Cotton': 'कपास',
    'Onion': 'प्याज़',
    'Potato': 'आलू',
  };

  static const states = <String>[
    'Haryana', 'Punjab', 'Uttar Pradesh', 'Madhya Pradesh', 'Rajasthan',
    'Bihar', 'Gujarat', 'Maharashtra', 'West Bengal', 'Other',
  ];

  // ---------------------------------------------------------------- Places
  static const List<Place> seedPlaces = [
    // Farmers available for pooling (Karnal–Kaithal–Kurukshetra belt)
    Place(id: 'F101', type: PlaceType.farmer, name: 'Ramesh Kumar', lat: 29.7120, lng: 76.9650,
        address: 'Gharaunda, Karnal', phone: '+919000000101', crop: 'Wheat', grade: 'A', quantityQtl: 50),
    Place(id: 'F102', type: PlaceType.farmer, name: 'Sukhwinder Singh', lat: 29.6510, lng: 77.0310,
        address: 'Nilokheri, Karnal', phone: '+919000000102', crop: 'Wheat', grade: 'A', quantityQtl: 35),
    Place(id: 'F103', type: PlaceType.farmer, name: 'Anita Devi', lat: 29.7450, lng: 76.9020,
        address: 'Assandh Road, Karnal', phone: '+919000000103', crop: 'Wheat', grade: 'A', quantityQtl: 80),
    Place(id: 'F104', type: PlaceType.farmer, name: 'Mahavir Saini', lat: 29.6200, lng: 76.9400,
        address: 'Indri, Karnal', phone: '+919000000104', crop: 'Wheat', grade: 'A', quantityQtl: 45),
    Place(id: 'F105', type: PlaceType.farmer, name: 'Gurpreet Kaur', lat: 29.8100, lng: 76.4200,
        address: 'Kaithal', phone: '+919000000105', crop: 'Paddy (Basmati)', grade: 'A', quantityQtl: 120),
    Place(id: 'F106', type: PlaceType.farmer, name: 'Jagdish Rana', lat: 29.9600, lng: 76.8500,
        address: 'Thanesar, Kurukshetra', phone: '+919000000106', crop: 'Paddy (Basmati)', grade: 'A', quantityQtl: 60),
    Place(id: 'F107', type: PlaceType.farmer, name: 'Sunita Yadav', lat: 29.4000, lng: 76.9800,
        address: 'Panipat', phone: '+919000000107', crop: 'Mustard', grade: 'A', quantityQtl: 25),
    Place(id: 'F108', type: PlaceType.farmer, name: 'Balwant Malik', lat: 29.6900, lng: 77.0800,
        address: 'Karnal East', phone: '+919000000108', crop: 'Paddy (Non-Basmati)', grade: 'B', quantityQtl: 70),

    // Quality testing centres
    Place(id: 'T201', type: PlaceType.testingCenter, name: 'Krishi Gunvatta Pariksha Kendra', lat: 29.6950, lng: 76.9800,
        address: 'Near Anaj Mandi, Karnal', phone: '+919000000201', rating: 4.5,
        services: ['Moisture', 'Foreign matter', 'Broken grains', 'Protein']),
    Place(id: 'T202', type: PlaceType.testingCenter, name: 'Kisan Grain Analysis Lab', lat: 29.8050, lng: 76.4050,
        address: 'Kaithal', phone: '+919000000202', rating: 4.2,
        services: ['Moisture', 'Aflatoxin', 'Grain length (Basmati)', 'Pesticide residue']),
    Place(id: 'T203', type: PlaceType.testingCenter, name: 'Soil & Seed Testing Lab (Govt.)', lat: 29.9700, lng: 76.8800,
        address: 'Kurukshetra', phone: '+919000000203', rating: 4.0,
        services: ['Soil health', 'Seed germination', 'Moisture']),

    // Collection centres / warehouses
    Place(id: 'C301', type: PlaceType.collectionCenter, name: 'YKS Collection Point – Karnal', lat: 29.6800, lng: 77.0000,
        address: 'GT Road, Karnal', phone: '+919000000301', rating: 4.4,
        services: ['Weighing', 'Cleaning', 'Bagging'], capacity: '2,000 MT'),
    Place(id: 'C302', type: PlaceType.collectionCenter, name: 'Gramin Bhandaran Kendra', lat: 29.7900, lng: 76.4300,
        address: 'Kaithal Bypass', phone: '+919000000302', rating: 4.1,
        services: ['Warehouse', 'Fumigation', 'Warehouse receipt'], capacity: '5,000 MT'),
    Place(id: 'C303', type: PlaceType.collectionCenter, name: 'Anaj Sangrah Kendra – Panipat', lat: 29.3950, lng: 76.9700,
        address: 'Panipat', phone: '+919000000303', rating: 3.9,
        services: ['Weighing', 'Storage'], capacity: '1,200 MT'),

    // Logistics providers
    Place(id: 'L401', type: PlaceType.logistics, name: 'Haryana Kisan Transport', lat: 29.6700, lng: 76.9700,
        address: 'Transport Nagar, Karnal', phone: '+919000000401', rating: 4.3,
        services: ['Truck 9T', 'Truck 16T', 'Tractor-trolley'], capacity: '14 vehicles', ratePerKm: 38),
    Place(id: 'L402', type: PlaceType.logistics, name: 'Setu Freight Movers', lat: 29.8200, lng: 76.3900,
        address: 'Kaithal', phone: '+919000000402', rating: 4.0,
        services: ['Truck 21T', 'Container (export)'], capacity: '8 vehicles', ratePerKm: 52),
    Place(id: 'L403', type: PlaceType.logistics, name: 'Gaon Se Mandi Logistics', lat: 29.4100, lng: 76.9500,
        address: 'Panipat', phone: '+919000000403', rating: 4.6,
        services: ['Pickup 2T', 'Truck 9T'], capacity: '20 vehicles', ratePerKm: 26),
  ];

  static const _farmerNames = [
    'Rajesh Patel', 'Savitri Bai', 'Mohan Lal', 'Kiran Verma', 'Harpal Singh',
    'Geeta Kumari', 'Vinod Chauhan', 'Pooja Meena', 'Shankar Jat', 'Rekha Gupta',
  ];

  /// When the user is far from all seeded data (e.g. in another state), we generate
  /// clearly-labelled demo entries around them so every feature can be tried.
  static List<Place> demoPlacesAround(double lat, double lng) {
    final rnd = math.Random((lat * 1000).round() ^ (lng * 1000).round());
    Place mk(int i, PlaceType t, String name, {String? crop, String? grade, double? qty,
        List<String> services = const [], String? capacity, double? ratePerKm}) {
      final angle = rnd.nextDouble() * 2 * math.pi;
      final km = 2 + rnd.nextDouble() * 35;
      final dLat = km / 111 * math.cos(angle);
      final dLng = km / (111 * math.cos(lat * math.pi / 180)) * math.sin(angle);
      return Place(
        id: 'D${t.index}$i',
        type: t,
        name: name,
        lat: lat + dLat,
        lng: lng + dLng,
        address: 'Demo location (${km.toStringAsFixed(0)} km)',
        phone: '+91900000${(9000 + i + t.index * 100)}',
        rating: 3.6 + rnd.nextDouble() * 1.3,
        crop: crop,
        grade: grade,
        quantityQtl: qty,
        services: services,
        capacity: capacity,
        ratePerKm: ratePerKm,
        isDemo: true,
      );
    }

    return [
      for (var i = 0; i < _farmerNames.length; i++)
        mk(i, PlaceType.farmer, _farmerNames[i],
            crop: crops[i % 4], grade: i % 3 == 2 ? 'B' : 'A', qty: (20 + rnd.nextInt(100)).toDouble()),
      mk(1, PlaceType.testingCenter, 'Demo Quality Testing Lab', services: ['Moisture', 'Foreign matter', 'Protein']),
      mk(2, PlaceType.testingCenter, 'Demo Soil & Grain Lab', services: ['Soil health', 'Aflatoxin']),
      mk(1, PlaceType.collectionCenter, 'Demo Collection Centre', services: ['Weighing', 'Cleaning'], capacity: '1,500 MT'),
      mk(2, PlaceType.collectionCenter, 'Demo Warehouse', services: ['Storage', 'Warehouse receipt'], capacity: '4,000 MT'),
      mk(1, PlaceType.logistics, 'Demo Transport Co.', services: ['Truck 9T', 'Tractor-trolley'], capacity: '10 vehicles', ratePerKm: 35),
      mk(2, PlaceType.logistics, 'Demo Freight Services', services: ['Truck 16T'], capacity: '6 vehicles', ratePerKm: 45),
    ];
  }

  // ---------------------------------------------------------------- Mandis
  static const mandis = <Mandi>[
    Mandi('Karnal', 'Karnal', 'Haryana', 29.6857, 76.9905),
    Mandi('Kaithal', 'Kaithal', 'Haryana', 29.8015, 76.3998),
    Mandi('Thanesar', 'Kurukshetra', 'Haryana', 29.9695, 76.8783),
    Mandi('Panipat', 'Panipat', 'Haryana', 29.3909, 76.9635),
    Mandi('Sirsa', 'Sirsa', 'Haryana', 29.5349, 75.0280),
    Mandi('Khanna', 'Ludhiana', 'Punjab', 30.7046, 76.2219),
    Mandi('Rajpura', 'Patiala', 'Punjab', 30.4840, 76.5940),
    Mandi('Amritsar', 'Amritsar', 'Punjab', 31.6340, 74.8723),
    Mandi('Narela', 'North Delhi', 'NCT of Delhi', 28.8530, 77.0929),
    Mandi('Hapur', 'Hapur', 'Uttar Pradesh', 28.7306, 77.7759),
    Mandi('Agra', 'Agra', 'Uttar Pradesh', 27.1767, 78.0081),
    Mandi('Kota', 'Kota', 'Rajasthan', 25.2138, 75.8648),
    Mandi('Indore', 'Indore', 'Madhya Pradesh', 22.7196, 75.8577),
    Mandi('Bhopal', 'Bhopal', 'Madhya Pradesh', 23.2599, 77.4126),
    Mandi('Gondal', 'Rajkot', 'Gujarat', 21.9612, 70.7939),
    Mandi('Latur', 'Latur', 'Maharashtra', 18.4088, 76.5604),
  ];

  /// ASSUMPTION: indicative base modal prices (₹/qtl) for sample data only.
  static const basePrice = <String, double>{
    'Wheat': 2560,
    'Paddy (Basmati)': 3900,
    'Paddy (Non-Basmati)': 2350,
    'Mustard': 6250,
    'Bengal Gram': 5850,
    'Maize': 2150,
    'Soybean': 4600,
    'Bajra': 2450,
    'Arhar (Tur)': 7200,
    'Cotton': 7300,
    'Onion': 1600,
    'Potato': 1300,
  };

  static int _region(Mandi m) {
    switch (m.state) {
      case 'Haryana':
      case 'Punjab':
      case 'NCT of Delhi':
        return 0; // North-west grain belt
      case 'Uttar Pradesh':
        return 1;
      case 'Rajasthan':
      case 'Madhya Pradesh':
        return 2;
      default:
        return 3; // West / Deccan
    }
  }

  /// 30 days of synthetic daily modal prices per mandi. Built from a national
  /// trend + a regional factor + local noise so nearby mandis move together,
  /// the way real markets do. SAMPLE DATA — real series come from Agmarknet.
  static Map<String, List<MandiPrice>> sampleHistory(String commodity, {int days = 30}) {
    final base = basePrice[commodity] ?? 2500;
    final rnd = math.Random(commodity.hashCode);
    final national = <double>[0];
    final regional = List.generate(4, (_) => <double>[0]);
    for (var d = 1; d < days; d++) {
      national.add(national.last + (rnd.nextDouble() - 0.47) * base * 0.012);
      for (final r in regional) {
        r.add(r.last * 0.85 + (rnd.nextDouble() - 0.5) * base * 0.012);
      }
    }
    final today = DateTime.now();
    final out = <String, List<MandiPrice>>{};
    for (final m in mandis) {
      final reg = _region(m);
      final localOffset = (rnd.nextDouble() - 0.5) * base * 0.08 + (reg == 0 ? base * 0.02 : 0);
      final series = <MandiPrice>[];
      for (var d = 0; d < days; d++) {
        final noise = (rnd.nextDouble() - 0.5) * base * 0.010;
        final modal = (base + localOffset + national[d] + regional[reg][d] + noise).roundToDouble();
        series.add(MandiPrice(
          market: m.market,
          district: m.district,
          state: m.state,
          commodity: commodity,
          variety: 'FAQ',
          date: DateTime(today.year, today.month, today.day).subtract(Duration(days: days - 1 - d)),
          minPrice: (modal * 0.95).roundToDouble(),
          maxPrice: (modal * 1.04).roundToDouble(),
          modalPrice: modal,
          lat: m.lat,
          lng: m.lng,
        ));
      }
      out[m.market] = series;
    }
    return out;
  }
}
