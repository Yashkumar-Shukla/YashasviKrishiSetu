class BuyerRequirement {
  final String id;
  final String buyerName;
  final String crop;
  final String grade;
  final double quantityQtl;
  final String deliveryLocation;
  final double? targetPrice;
  final DateTime postedAt;

  BuyerRequirement({
    required this.id,
    required this.buyerName,
    required this.crop,
    required this.grade,
    required this.quantityQtl,
    required this.deliveryLocation,
    this.targetPrice,
    DateTime? postedAt,
  }) : postedAt = postedAt ?? DateTime.now();
}

class AppNotification {
  final String text;
  final DateTime at;
  AppNotification(this.text) : at = DateTime.now();
}
