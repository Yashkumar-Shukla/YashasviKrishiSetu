import 'dart:math' as math;

/// Pearson correlation of two equal-length series. Returns null if undefined.
double? pearson(List<double> a, List<double> b) {
  final n = math.min(a.length, b.length);
  if (n < 3) return null;
  double ma = 0, mb = 0;
  for (var i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  double cov = 0, va = 0, vb = 0;
  for (var i = 0; i < n; i++) {
    final da = a[i] - ma, db = b[i] - mb;
    cov += da * db;
    va += da * da;
    vb += db * db;
  }
  if (va == 0 || vb == 0) return null;
  return cov / math.sqrt(va * vb);
}

/// Day-on-day percentage changes; correlating changes (not levels) avoids
/// every mandi looking "correlated" just because all prices trend up.
List<double> pctChanges(List<double> s) => [
      for (var i = 1; i < s.length; i++) s[i - 1] == 0 ? 0 : (s[i] - s[i - 1]) / s[i - 1] * 100
    ];

double mean(List<double> s) => s.isEmpty ? 0 : s.reduce((a, b) => a + b) / s.length;

String rupees(num v) {
  final s = v.round().toString();
  if (s.length <= 3) return '₹$s';
  // Indian digit grouping: 12,34,567
  final last3 = s.substring(s.length - 3);
  var rest = s.substring(0, s.length - 3);
  final parts = <String>[];
  while (rest.length > 2) {
    parts.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) parts.insert(0, rest);
  return '₹${parts.join(',')},$last3';
}
