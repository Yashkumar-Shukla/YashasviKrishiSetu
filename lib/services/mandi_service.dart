import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../database/mock_data.dart';
import '../models/mandi_price.dart';
import '../utils/constants.dart';
import 'backend.dart';

class MandiSnapshot {
  /// Latest price per market.
  final List<MandiPrice> latest;

  /// Aligned daily modal-price series per market (oldest → newest).
  final Map<String, List<double>> series;
  final List<DateTime> dates;
  final bool live;
  final bool historyIsSample;
  final String? error;

  const MandiSnapshot({
    required this.latest,
    required this.series,
    required this.dates,
    required this.live,
    required this.historyIsSample,
    this.error,
  });
}

/// Mandi prices from Agmarknet (data.gov.in) when an API key is configured,
/// otherwise bundled sample data. Live daily prices are cached on-device so a
/// real price history (for correlation) builds up over time.
class MandiService {
  /// App crop name → Agmarknet commodity name.
  static const agmarkName = <String, String>{
    'Wheat': 'Wheat',
    'Paddy (Basmati)': 'Paddy(Dhan)(Basmati)',
    'Paddy (Non-Basmati)': 'Paddy(Dhan)(Common)',
    'Mustard': 'Mustard',
    'Bengal Gram': 'Bengal Gram(Gram)(Whole)',
    'Maize': 'Maize',
    'Soybean': 'Soyabean',
    'Bajra': 'Bajra(Pearl Millet/Cumbu)',
    'Arhar (Tur)': 'Arhar (Tur/Red Gram)(Whole)',
    'Cotton': 'Cotton',
    'Onion': 'Onion',
    'Potato': 'Potato',
  };

  Future<MandiSnapshot> load(String commodity) async {
    // Backend mode: prices collected daily on the server (API key stays secret).
    final be = Backend.instance;
    if (be != null) {
      try {
        final days = await be.mandiHistory(commodity);
        if (days.isNotEmpty && days.last.isNotEmpty) return _fromServer(commodity, days);
      } catch (_) {/* fall through */}
    }
    if (AppConfig.dataGovApiKey.isEmpty) return _sample(commodity);
    try {
      final latest = await _fetchLive(commodity);
      if (latest.isEmpty) return _sample(commodity, error: 'no_live_rows');
      final hist = await _cacheAndReadHistory(commodity, latest);
      if (hist.dates.length >= 7) {
        return MandiSnapshot(
            latest: latest, series: hist.series, dates: hist.dates, live: true, historyIsSample: false);
      }
      final s = _sample(commodity);
      return MandiSnapshot(
          latest: latest, series: s.series, dates: s.dates, live: true, historyIsSample: true);
    } catch (e) {
      return _sample(commodity, error: e.toString());
    }
  }

  MandiSnapshot _fromServer(String commodity, List<List<MandiPrice>> days) {
    final latest = days.last;
    if (days.length < 7) {
      final s = _sample(commodity);
      return MandiSnapshot(latest: latest, series: s.series, dates: s.dates, live: true, historyIsSample: true);
    }
    // Keep markets that reported on every day, carrying forward gaps of a day or two.
    final markets = latest.map((p) => p.market).toSet();
    final series = <String, List<double>>{};
    for (final m in markets) {
      final s = <double>[];
      double? last;
      var gaps = 0;
      for (final d in days) {
        final hit = d.where((p) => p.market == m);
        if (hit.isNotEmpty) {
          last = hit.first.modalPrice;
        } else {
          gaps++;
        }
        if (last != null) s.add(last);
      }
      if (s.length == days.length && gaps <= days.length ~/ 4) series[m] = s;
    }
    return MandiSnapshot(
        latest: latest,
        series: series,
        dates: days.map((d) => d.first.date).toList(),
        live: true,
        historyIsSample: false);
  }

  MandiSnapshot _sample(String commodity, {String? error}) {
    final h = MockData.sampleHistory(commodity);
    final latest = h.values.map((s) => s.last).toList();
    final dates = h.values.first.map((p) => p.date).toList();
    return MandiSnapshot(
      latest: latest,
      series: {for (final e in h.entries) e.key: e.value.map((p) => p.modalPrice).toList()},
      dates: dates,
      live: false,
      historyIsSample: true,
      error: error,
    );
  }

  Future<List<MandiPrice>> _fetchLive(String commodity) async {
    final uri = Uri.https('api.data.gov.in', '/resource/${AppConfig.agmarknetResource}', {
      'api-key': AppConfig.dataGovApiKey,
      'format': 'json',
      'limit': '1000',
      'filters[commodity]': agmarkName[commodity] ?? commodity,
    });
    final res = await http.get(uri).timeout(const Duration(seconds: 20));
    if (res.statusCode != 200) throw Exception('HTTP ${res.statusCode}');
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    final records = (body['records'] as List?) ?? const [];
    final known = {for (final m in MockData.mandis) m.market.toLowerCase(): m};
    final byMarket = <String, MandiPrice>{};
    for (final r in records.cast<Map<String, dynamic>>()) {
      final market = (r['market'] ?? '').toString();
      final m = known[market.toLowerCase()];
      final price = MandiPrice(
        market: market,
        district: (r['district'] ?? '').toString(),
        state: (r['state'] ?? '').toString(),
        commodity: commodity,
        variety: (r['variety'] ?? '').toString(),
        date: _parseDate((r['arrival_date'] ?? '').toString()),
        minPrice: double.tryParse('${r['min_price']}') ?? 0,
        maxPrice: double.tryParse('${r['max_price']}') ?? 0,
        modalPrice: double.tryParse('${r['modal_price']}') ?? 0,
        lat: m?.lat,
        lng: m?.lng,
      );
      if (price.modalPrice <= 0) continue;
      // keep one row per market (highest modal across varieties)
      final prev = byMarket[market];
      if (prev == null || price.modalPrice > prev.modalPrice) byMarket[market] = price;
    }
    return byMarket.values.toList();
  }

  static DateTime _parseDate(String s) {
    final p = s.split('/');
    if (p.length == 3) {
      return DateTime(int.parse(p[2]), int.parse(p[1]), int.parse(p[0]));
    }
    return DateTime.now();
  }

  Future<({Map<String, List<double>> series, List<DateTime> dates})> _cacheAndReadHistory(
      String commodity, List<MandiPrice> latest) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'mandi_hist_$commodity';
    final Map<String, dynamic> store = jsonDecode(prefs.getString(key) ?? '{}');
    for (final p in latest) {
      final d = '${p.date.year}-${p.date.month.toString().padLeft(2, '0')}-${p.date.day.toString().padLeft(2, '0')}';
      (store[d] ??= <String, dynamic>{})[p.market] = p.modalPrice;
    }
    // keep last 60 days
    final days = store.keys.toList()..sort();
    while (days.length > 60) {
      store.remove(days.removeAt(0));
    }
    await prefs.setString(key, jsonEncode(store));

    final markets = latest.map((p) => p.market).toSet();
    final series = <String, List<double>>{};
    for (final m in markets) {
      final s = <double>[];
      double? last;
      for (final d in days) {
        final v = (store[d] as Map)[m];
        if (v != null) last = (v as num).toDouble();
        if (last != null) s.add(last);
      }
      if (s.length == days.length) series[m] = s; // only fully-covered markets
    }
    return (series: series, dates: days.map(DateTime.parse).toList());
  }
}
