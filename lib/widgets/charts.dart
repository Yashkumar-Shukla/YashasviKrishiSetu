import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../utils/theme.dart';

const seriesColors = [AppColors.saffron, AppColors.green, AppColors.navy, AppColors.gold, Color(0xFF8E44AD), Color(0xFF16A085)];

/// Minimal multi-series line chart (no external chart package needed).
class MultiLineChart extends StatelessWidget {
  final Map<String, List<double>> series;
  final double height;
  const MultiLineChart({super.key, required this.series, this.height = 200});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(
          height: height,
          width: double.infinity,
          child: CustomPaint(painter: _LinePainter(series.values.toList())),
        ),
        const SizedBox(height: 8),
        Wrap(spacing: 12, runSpacing: 4, children: [
          for (var i = 0; i < series.length; i++)
            Row(mainAxisSize: MainAxisSize.min, children: [
              Container(width: 12, height: 3, color: seriesColors[i % seriesColors.length]),
              const SizedBox(width: 4),
              Text(series.keys.elementAt(i), style: const TextStyle(fontSize: 12)),
            ]),
        ]),
      ]);
}

class _LinePainter extends CustomPainter {
  final List<List<double>> data;
  _LinePainter(this.data);

  @override
  void paint(Canvas canvas, Size size) {
    final all = data.expand((e) => e).toList();
    if (all.isEmpty) return;
    var lo = all.reduce(math.min), hi = all.reduce(math.max);
    final pad = (hi - lo) * 0.1 + 1;
    lo -= pad;
    hi += pad;
    const left = 44.0, bottom = 18.0;
    final w = size.width - left, h = size.height - bottom;
    final grid = Paint()
      ..color = Colors.black12
      ..strokeWidth = 1;
    final tp = TextPainter(textDirection: TextDirection.ltr);
    for (var i = 0; i <= 4; i++) {
      final y = h * i / 4;
      canvas.drawLine(Offset(left, y), Offset(size.width, y), grid);
      final v = hi - (hi - lo) * i / 4;
      tp.text = TextSpan(text: '₹${v.round()}', style: const TextStyle(fontSize: 10, color: Colors.black54));
      tp.layout();
      tp.paint(canvas, Offset(0, y - 6));
    }
    final n = data.map((e) => e.length).reduce(math.max);
    for (final (label, x) in [('-${n - 1}d', left), ('today', size.width - 30)]) {
      tp.text = TextSpan(text: label, style: const TextStyle(fontSize: 10, color: Colors.black54));
      tp.layout();
      tp.paint(canvas, Offset(x, h + 4));
    }
    for (var s = 0; s < data.length; s++) {
      final d = data[s];
      if (d.length < 2) continue;
      final path = Path();
      for (var i = 0; i < d.length; i++) {
        final x = left + w * i / (d.length - 1);
        final y = h - (d[i] - lo) / (hi - lo) * h;
        i == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = seriesColors[s % seriesColors.length]
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.2
          ..strokeJoin = StrokeJoin.round,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _LinePainter old) => old.data != data;
}

/// Heat-map of a correlation matrix (values −1…1).
class CorrelationMatrix extends StatelessWidget {
  final List<String> labels;
  final List<List<double?>> values;
  const CorrelationMatrix({super.key, required this.labels, required this.values});

  Color _color(double? v) {
    if (v == null) return Colors.grey.shade200;
    if (v >= 0) return Color.lerp(Colors.white, AppColors.green, v.clamp(0, 1))!;
    return Color.lerp(Colors.white, AppColors.saffron, (-v).clamp(0, 1))!;
  }

  @override
  Widget build(BuildContext context) {
    const cell = 52.0, head = 72.0;
    String short(String s) => s.length > 8 ? '${s.substring(0, 7)}.' : s;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const SizedBox(width: head),
          for (final l in labels)
            SizedBox(
              width: cell,
              child: Text(short(l), textAlign: TextAlign.center, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
            ),
        ]),
        for (var i = 0; i < labels.length; i++)
          Row(children: [
            SizedBox(width: head, child: Text(short(labels[i]), style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600))),
            for (var j = 0; j < labels.length; j++)
              Container(
                width: cell - 2,
                height: 34,
                margin: const EdgeInsets.all(1),
                alignment: Alignment.center,
                decoration: BoxDecoration(color: _color(values[i][j]), borderRadius: BorderRadius.circular(4)),
                child: Text(values[i][j] == null ? '–' : values[i][j]!.toStringAsFixed(2),
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: (values[i][j] ?? 0).abs() > 0.6 ? Colors.white : Colors.black87)),
              ),
          ]),
      ]),
    );
  }
}
