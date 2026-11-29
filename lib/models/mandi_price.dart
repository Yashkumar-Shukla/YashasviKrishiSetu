/// One row of mandi (APMC market) price data, Agmarknet style. Prices in ₹/quintal.
class MandiPrice {
  final String market;
  final String district;
  final String state;
  final String commodity;
  final String variety;
  final DateTime date;
  final double minPrice;
  final double maxPrice;
  final double modalPrice;
  final double? lat;
  final double? lng;

  const MandiPrice({
    required this.market,
    required this.district,
    required this.state,
    required this.commodity,
    required this.variety,
    required this.date,
    required this.minPrice,
    required this.maxPrice,
    required this.modalPrice,
    this.lat,
    this.lng,
  });
}

class Mandi {
  final String market;
  final String district;
  final String state;
  final double lat;
  final double lng;
  const Mandi(this.market, this.district, this.state, this.lat, this.lng);
}
