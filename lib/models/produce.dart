enum ProduceStatus { listed, pooled, sold }

class Produce {
  final String id;
  final String farmerId;
  final String farmerName;
  final String crop;
  final String variety;
  final double quantityQtl;
  final int harvestYear;
  final double moisturePct;
  final String grade; // A / B / C (self-declared until lab verified)
  final bool labVerified;
  final double? expectedPrice; // ₹ per quintal
  final double lat;
  final double lng;
  final String village;
  ProduceStatus status;
  final DateTime createdAt;

  Produce({
    required this.id,
    required this.farmerId,
    required this.farmerName,
    required this.crop,
    required this.variety,
    required this.quantityQtl,
    required this.harvestYear,
    required this.moisturePct,
    required this.grade,
    this.labVerified = false,
    this.expectedPrice,
    required this.lat,
    required this.lng,
    required this.village,
    this.status = ProduceStatus.listed,
    DateTime? createdAt,
  }) : createdAt = createdAt ?? DateTime.now();
}
