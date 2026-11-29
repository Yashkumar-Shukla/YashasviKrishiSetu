enum PlaceType { farmer, testingCenter, collectionCenter, logistics }

/// Anything we can show on the "Nearby" screen: fellow farmers for pooling,
/// quality testing labs, collection centres / warehouses, logistics providers.
class Place {
  final String id;
  final PlaceType type;
  final String name;
  final double lat;
  final double lng;
  final String address;
  final String phone;
  final double rating;

  // Farmer-specific
  final String? crop;
  final String? grade;
  final double? quantityQtl;

  // Testing centre / collection centre / logistics specifics
  final List<String> services; // e.g. Moisture, Protein, Aflatoxin / Cold storage / Truck 9T
  final String? capacity; // "5,000 MT", "10 trucks"
  final double? ratePerKm; // logistics ₹/km

  final bool isDemo; // generated around the user because no real data was nearby

  const Place({
    required this.id,
    required this.type,
    required this.name,
    required this.lat,
    required this.lng,
    this.address = '',
    this.phone = '',
    this.rating = 4.0,
    this.crop,
    this.grade,
    this.quantityQtl,
    this.services = const [],
    this.capacity,
    this.ratePerKm,
    this.isDemo = false,
  });
}
