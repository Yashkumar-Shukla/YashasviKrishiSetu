import '../database/mock_data.dart';
import '../models/place.dart';
import '../utils/geo.dart';

class NearbyPlace {
  final Place place;
  final double distanceKm;
  const NearbyPlace(this.place, this.distanceKm);
}

/// Finds nearest farmers (for pooling), testing centres, collection centres
/// and logistics providers. Today it searches bundled sample data; swap
/// [_source] for a Firestore geo-query (e.g. geohash ranges) in Phase 3.
class PlacesService {
  /// Places loaded from Firestore around the user (backend mode). When null or
  /// empty near the user, bundled sample / demo data is used instead.
  List<Place>? remote;

  /// True when the current results come from sample/demo data.
  bool usingSample(double lat, double lng) => !_remoteNear(lat, lng);

  bool _remoteNear(double lat, double lng) =>
      remote != null && remote!.any((p) => distanceKm(lat, lng, p.lat, p.lng) <= 150);

  List<Place> _source(double lat, double lng) {
    if (_remoteNear(lat, lng)) return remote!;
    final seeded = MockData.seedPlaces;
    final anyClose = seeded.any((p) => distanceKm(lat, lng, p.lat, p.lng) <= 150);
    return anyClose ? seeded : MockData.demoPlacesAround(lat, lng);
  }

  List<NearbyPlace> nearby({
    required double lat,
    required double lng,
    required PlaceType type,
    double radiusKm = 50,
    String? crop,
    String? grade,
  }) {
    final list = <NearbyPlace>[];
    for (final p in _source(lat, lng)) {
      if (p.type != type) continue;
      if (crop != null && p.crop != crop) continue;
      if (grade != null && p.grade != grade) continue;
      final d = distanceKm(lat, lng, p.lat, p.lng);
      if (d <= radiusKm) list.add(NearbyPlace(p, d));
    }
    list.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));
    return list;
  }

  NearbyPlace? nearest(double lat, double lng, PlaceType type) {
    final l = nearby(lat: lat, lng: lng, type: type, radiusKm: 20000);
    return l.isEmpty ? null : l.first;
  }
}
