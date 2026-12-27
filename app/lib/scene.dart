import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'engine/engine.dart';

/// 도트 그림 묶음. 파일 이름의 __ 는 / 를 뜻한다.
class PixelArt {
  final Map<String, ui.Image> images = {};
  final Map<String, ui.Image> cached = {};

  static Future<PixelArt> load() async {
    final art = PixelArt();
    final manifest = await AssetManifest.loadFromAssetBundle(rootBundle);
    final files = manifest.listAssets().where((a) => a.startsWith('assets/px/'));
    await Future.wait(files.map((f) async {
      final data = await rootBundle.load(f);
      final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
      final key = f.substring('assets/px/'.length, f.length - 4).replaceAll('__', '/');
      art.images[key] = (await codec.getNextFrame()).image;
    }));
    return art;
  }

  /// 자주 바뀌지 않는 큰 그림(어둠)은 한 번만 그려 둔다.
  void define(Json defs) {
    defs.forEach((id, d) {
      final rec = ui.PictureRecorder();
      SceneOps(this, Canvas(rec)).run((d as Json)['l'] as List);
      final w = (d['w'] as num).toInt(), h = (d['h'] as num).toInt();
      cached[id] = rec.endRecording().toImageSync(w, h);
    });
  }
}

/// 규칙 쪽에서 만든 그림 명령을 차례로 칠한다.
class SceneOps {
  SceneOps(this.art, this.c);

  final PixelArt art;
  final Canvas c;
  static final Map<String, Color> _colors = {};
  final Paint _fill = Paint()..isAntiAlias = false;
  final Paint _img = Paint()
    ..isAntiAlias = false
    ..filterQuality = FilterQuality.none;

  static Color color(String s) => _colors[s] ??= _parse(s);

  static Color _parse(String s) {
    if (s.startsWith('#')) {
      var h = s.substring(1);
      if (h.length == 3) h = h.split('').map((x) => '$x$x').join();
      return Color(0xff000000 | int.parse(h, radix: 16));
    }
    final v = s.substring(s.indexOf('(') + 1, s.indexOf(')')).split(',').map(double.parse).toList();
    return Color.fromRGBO(v[0].round(), v[1].round(), v[2].round(), v.length > 3 ? v[3].clamp(0, 1) : 1);
  }

  static double _n(Object? v) => (v as num).toDouble();
  static Rect _rect(List o, int i) => Rect.fromLTWH(_n(o[i]), _n(o[i + 1]), _n(o[i + 2]), _n(o[i + 3]));

  void run(List ops) {
    final base = c.getSaveCount();
    c.save();
    for (final Object? raw in ops) {
      final o = raw as List;
      switch (o[0]) {
        case 'r':
          _fill.color = color(o[1] as String);
          c.drawRect(_rect(o, 2), _fill);
        case 'i':
          final im = art.images[o[1]];
          if (im != null) c.drawImageRect(im, _rect(o, 2), _rect(o, 6), _img);
        case 'v':
          final im = art.cached[o[1]];
          if (im != null) c.drawImageRect(im, _rect(o, 2), _rect(o, 6), _img);
        case 'b':
          final src = _rect(o, 2), dst = _rect(o, 6), sub = o[1] as List;
          final mask = sub.any((x) => (x as List)[0] == 'o');
          final blend = _img.blendMode;
          _img.blendMode = BlendMode.srcOver;
          c.save();
          c.clipRect(dst, doAntiAlias: false);
          if (mask) c.saveLayer(dst, Paint());
          c.translate(dst.left - src.left, dst.top - src.top);
          run(sub);
          if (mask) c.restore();
          c.restore();
          _img.blendMode = blend;
        case 'o':
          _img.blendMode = o[1] == 'destination-in' ? BlendMode.dstIn : BlendMode.srcOver;
        case 's':
          c.save();
        case 'u':
          c.restore();
        case 't':
          c.translate(_n(o[1]), _n(o[2]));
        case 'c':
          c.scale(_n(o[1]), _n(o[2]));
        case 'z':
          c.restoreToCount(base);
          c.save();
        case 'k':
          final p = o[1] as List;
          if (p.length == 4) {
            c.clipRect(_rect(p, 0), doAntiAlias: false);
          } else {
            final path = Path();
            for (var i = 0; i < p.length; i += 4) {
              path.addRect(_rect(p, i));
            }
            c.clipPath(path, doAntiAlias: false);
          }
      }
    }
    c.restoreToCount(base);
  }
}

class ScenePainter extends CustomPainter {
  ScenePainter(this.art, this.frame);

  final PixelArt art;
  final ValueNotifier<Json?> frame;

  @override
  void paint(Canvas canvas, Size size) {
    final f = frame.value;
    if (f == null) return;
    final s = (f['s'] as num).toDouble();
    canvas
      ..clipRect(Offset.zero & size)
      ..scale(s, s);
    SceneOps(art, canvas).run(f['L'] as List);
  }

  @override
  bool shouldRepaint(ScenePainter old) => true;
}

/// 도트 장면. 크기를 알게 되면 [onSize] 로 알려 주고, 그림은 [frame] 이 바뀔 때마다 다시 칠한다.
class SceneView extends StatelessWidget {
  const SceneView({super.key, required this.art, required this.frame, required this.onSize, this.onHot});

  final PixelArt art;
  final ValueNotifier<Json?> frame;
  final ValueChanged<Size> onSize;
  final ValueChanged<String>? onHot;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        onSize(box.biggest);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: onHot == null ? null : (d) => _hit(d.localPosition),
          child: RepaintBoundary(
            child: ValueListenableBuilder(
              valueListenable: frame,
              builder: (_, _, _) => CustomPaint(size: box.biggest, painter: ScenePainter(art, frame)),
            ),
          ),
        );
      });

  void _hit(Offset at) {
    final f = frame.value, hot = f?['hot'] as List?;
    if (hot == null) return;
    final s = (f!['s'] as num).toDouble(), p = at / s;
    for (final h in hot.cast<List>()) {
      if (SceneOps._rect(h, 1).contains(p)) return onHot!(h[0] as String);
    }
  }
}
