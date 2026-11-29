enum LotStatus { forming, open, dealConfirmed, inTransit, settled }

class PoolMember {
  final String farmerId;
  String farmerName; // empty when hidden from this viewer
  final double quantityQtl;
  final double distanceKm;
  bool consent;

  PoolMember({
    required this.farmerId,
    required this.farmerName,
    required this.quantityQtl,
    required this.distanceKm,
    this.consent = false,
  });
}

class Bid {
  final String id;
  final String lotId;
  final String buyerName;
  final double pricePerQtl;
  final double quantityQtl;
  final DateTime validTill;
  final DateTime placedAt;
  bool accepted;

  Bid({
    required this.id,
    required this.lotId,
    required this.buyerName,
    required this.pricePerQtl,
    required this.quantityQtl,
    required this.validTill,
    DateTime? placedAt,
    this.accepted = false,
  }) : placedAt = placedAt ?? DateTime.now();

  double get value => pricePerQtl * quantityQtl;
}

class PoolLot {
  final String id; // e.g. YKS-LOT-0007
  final String crop;
  final String variety;
  final String grade;
  final String region; // district, state — buyers only see this, not farmer identities
  final double lat;
  final double lng;
  final List<PoolMember> members;
  final List<Bid> bids;
  final double? reservePrice;
  final String? collectionCenter;
  final String qualityNote;
  /// Firebase uids of member farmers (backend mode).
  final List<String> memberUids;
  LotStatus status;
  final DateTime createdAt;
  final DateTime closesAt;

  PoolLot({
    required this.id,
    required this.crop,
    required this.variety,
    required this.grade,
    required this.region,
    required this.lat,
    required this.lng,
    required this.members,
    List<Bid>? bids,
    this.reservePrice,
    this.collectionCenter,
    this.qualityNote = '',
    this.memberUids = const [],
    this.status = LotStatus.open,
    DateTime? createdAt,
    DateTime? closesAt,
  })  : bids = bids ?? [],
        createdAt = createdAt ?? DateTime.now(),
        closesAt = closesAt ?? DateTime.now().add(const Duration(days: 3));

  double get totalQtl => members.fold(0, (s, m) => s + m.quantityQtl);
  bool get allConsented => members.every((m) => m.consent);

  Bid? get bestBid {
    if (bids.isEmpty) return null;
    final sorted = [...bids]..sort((a, b) => b.pricePerQtl.compareTo(a.pricePerQtl));
    return sorted.first;
  }

  Bid? get acceptedBid {
    for (final b in bids) {
      if (b.accepted) return b;
    }
    return null;
  }
}
