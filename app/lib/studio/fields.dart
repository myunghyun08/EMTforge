import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../engine/engine.dart';
import '../scene.dart';
import '../ui/kit.dart';
import 'store.dart';

/// 제작소 화면의 틀 : 남색 머리, 밝은 바탕, 아래에 붙는 단추 줄.
class StudioFrame extends StatelessWidget {
  const StudioFrame({super.key, required this.title, required this.children, this.top, this.bottom, this.action, this.sub});

  final String title;
  final String? sub;
  final List<Widget> children;
  final Widget? top, bottom, action;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Tone.night,
    body: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 620),
        child: ColoredBox(
          color: Tone.paper,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                color: Tone.navy,
                padding: EdgeInsets.fromLTRB(8, 8 + MediaQuery.viewPaddingOf(context).top, 14, 10),
                child: Row(
                  children: [
                    IconTap('back', '뒤로', () => Navigator.of(context).maybePop()),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Kt(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: ink(20, w: FontWeight.w900, c: Colors.white, h: 1.3),
                          ),
                          if (sub != null)
                            Kt(
                              sub!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: ink(13, c: const Color(0xffa9b3c9), h: 1.3),
                            ),
                        ],
                      ),
                    ),
                    if (action != null) action!,
                  ],
                ),
              ),
              if (top != null) top!,
              Expanded(
                child: ListView(padding: const EdgeInsets.fromLTRB(16, 14, 16, 28), children: children),
              ),
              if (bottom != null)
                Container(
                  padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + MediaQuery.viewPaddingOf(context).bottom),
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    border: Border(top: BorderSide(color: Tone.line, width: 2)),
                  ),
                  child: bottom,
                ),
            ],
          ),
        ),
      ),
    ),
  );
}

class IconTap extends StatelessWidget {
  const IconTap(this.icon, this.label, this.onTap, {super.key, this.color = Colors.white});

  final String icon, label;
  final VoidCallback? onTap;
  final Color color;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    onTap: onTap,
    excludeSemantics: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(11),
        child: Ic(icon, size: 24, color: onTap == null ? color.withValues(alpha: .35) : color),
      ),
    ),
  );
}

class Panel extends StatelessWidget {
  const Panel(this.title, this.children, {super.key, this.note, this.trailing});

  final String title;
  final String? note;
  final List<Widget> children;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 14),
    padding: const EdgeInsets.fromLTRB(16, 15, 16, 6),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Kt(title, style: ink(18, w: FontWeight.w900)),
            ),
            if (trailing != null) trailing!,
          ],
        ),
        if (note != null)
          Kt(
            note!,
            style: ink(14, w: FontWeight.w500, c: Tone.gray),
          ),
        const SizedBox(height: 10),
        ...children,
      ],
    ),
  );
}

/// 글 쓰는 칸. 자료(map)의 한 항목을 바로 고친다.
class TextBox extends StatefulWidget {
  const TextBox(this.label, this.map, this.field, {super.key, required this.max, required this.onChanged, this.lines = 1, this.hint});

  final String label, field;
  final Json map;
  final int max, lines;
  final String? hint;
  final VoidCallback onChanged;

  @override
  State<TextBox> createState() => _TextBoxState();
}

class _TextBoxState extends State<TextBox> {
  late final _c = TextEditingController(text: '${widget.map[widget.field] ?? ''}');

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.label.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 5),
            child: Kt(widget.label, style: ink(15)),
          ),
        TextField(
          controller: _c,
          minLines: 1,
          maxLines: widget.lines,
          maxLength: widget.max,
          style: ink(16, w: FontWeight.w500),
          onTapOutside: (_) => FocusScope.of(context).unfocus(),
          onChanged: (v) {
            widget.map[widget.field] = v;
            widget.onChanged();
          },
          decoration: InputDecoration(
            isDense: true,
            hintText: widget.hint,
            hintMaxLines: 3,
            hintStyle: ink(16, w: FontWeight.w500, c: const Color(0xffa0a7b4)),
            counterText: _c.text.characters.length > widget.max * .8 ? null : '',
            filled: true,
            fillColor: Tone.field,
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(13), borderSide: BorderSide.none),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(13),
              borderSide: const BorderSide(color: Tone.blue, width: 2),
            ),
          ),
        ),
      ],
    ),
  );
}

/// 여러 개 가운데 고르는 알약 모양 단추들
class Chips extends StatelessWidget {
  const Chips(this.items, this.on, this.tap, {super.key, this.label});

  final Map<String, String> items;
  final bool Function(String) on;
  final ValueChanged<String> tap;
  final String? label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Kt(label!, style: ink(15)),
          ),
        Wrap(spacing: 7, runSpacing: 7, children: [for (final e in items.entries) Pill(e.value, on(e.key), () => tap(e.key))]),
      ],
    ),
  );
}

class Pill extends StatelessWidget {
  const Pill(this.text, this.on, this.tap, {super.key});

  final String text;
  final bool on;
  final VoidCallback tap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: on,
    label: text,
    onTap: tap,
    excludeSemantics: true,
    child: GestureDetector(
      onTap: tap,
      child: Container(
        constraints: const BoxConstraints(minHeight: 42),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: BoxDecoration(color: on ? Tone.navy : Tone.field, borderRadius: BorderRadius.circular(21)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (on)
              const Padding(
                padding: EdgeInsets.only(right: 6),
                child: Ic('check', size: 16, color: Tone.yellow),
              ),
            Flexible(
              child: Kt(text, style: ink(15, c: on ? Colors.white : Tone.navy, h: 1.3)),
            ),
          ],
        ),
      ),
    ),
  );
}

class SlideRow extends StatelessWidget {
  const SlideRow(this.label, {super.key, required this.value, required this.lo, required this.hi, required this.step, required this.set, this.unit = '', this.note = '', this.normal, this.say});

  final String label, unit, note;
  final num value, lo, hi, step;
  final num? normal;
  final ValueChanged<num> set;
  final String Function(num)? say;

  @override
  Widget build(BuildContext context) {
    final v = value.clamp(lo, hi), off = normal != null && v != normal, whole = step % 1 == 0;
    final text = say != null ? say!(v) : '${whole ? v.round() : v.toStringAsFixed(1)}$unit';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Expanded(child: Kt(label, style: ink(16))),
              Kt(
                text,
                style: ink(17, w: FontWeight.w900, c: off ? Tone.red : Tone.navy),
              ),
            ],
          ),
          SliderTheme(
            data: SliderThemeData(
              trackHeight: 7,
              activeTrackColor: off ? Tone.red : Tone.blue,
              inactiveTrackColor: Tone.line,
              thumbColor: off ? Tone.red : Tone.blue,
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 18),
            ),
            child: Slider(
              value: v.toDouble(),
              min: lo.toDouble(),
              max: hi.toDouble(),
              divisions: ((hi - lo) / step).round(),
              semanticFormatterCallback: (_) => '$label $text',
              onChanged: (x) => set(whole ? x.round() : double.parse(x.toStringAsFixed(1))),
            ),
          ),
          if (note.isNotEmpty)
            Kt(
              note,
              style: ink(13, w: FontWeight.w500, c: Tone.gray),
            ),
        ],
      ),
    );
  }
}

class Toggle extends StatelessWidget {
  const Toggle(this.label, this.on, this.set, {super.key, this.note});

  final String label;
  final String? note;
  final bool on;
  final ValueChanged<bool> set;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => set(!on),
      child: Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Kt(label, style: ink(16)),
                  if (note != null)
                    Kt(
                      note!,
                      style: ink(13, w: FontWeight.w500, c: Tone.gray),
                    ),
                ],
              ),
            ),
            Switch(value: on, activeTrackColor: Tone.blue, onChanged: set),
          ],
        ),
      ),
    ),
  );
}

/// 늘리고 지울 수 있는 칸들
class Rows extends StatelessWidget {
  const Rows({super.key, required this.items, required this.max, required this.add, required this.make, required this.build1, required this.changed, this.name});

  final List items;
  final int max;
  final String add;
  final Json Function() make;
  final List<Widget> Function(Json item, int i) build1;
  final String Function(Json item, int i)? name;
  final VoidCallback changed;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (i, x) in items.cast<Json>().indexed)
        Container(
          key: ObjectKey(x),
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.fromLTRB(12, 4, 12, 2),
          decoration: BoxDecoration(
            border: Border.all(color: Tone.line, width: 2),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Kt(
                      name == null ? '${i + 1}' : name!(x, i),
                      style: ink(15, w: FontWeight.w900, c: Tone.gray),
                    ),
                  ),
                  if (i > 0)
                    IconTap('push', '위로', () {
                      items.insert(i - 1, items.removeAt(i));
                      changed();
                    }, color: Tone.gray),
                  IconTap('x', '지우기', () {
                    items.removeAt(i);
                    changed();
                  }, color: Tone.gray),
                ],
              ),
              ...build1(x, i),
            ],
          ),
        ),
      if (items.length < max)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Btn(
            '$add (${items.length}/$max)',
            style: '',
            onTap: () {
              items.add(make());
              changed();
            },
          ),
        ),
    ],
  );
}

/// 누르면 목록이 열리는 칸
class PickRow extends StatelessWidget {
  const PickRow(this.label, this.value, this.onTap, {super.key, this.face});

  final String label, value;
  final VoidCallback onTap;
  final String? face;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 5),
          child: Kt(label, style: ink(15)),
        ),
        Semantics(
          button: true,
          label: '$label, $value',
          onTap: onTap,
          excludeSemantics: true,
          child: GestureDetector(
            onTap: onTap,
            child: Container(
              constraints: const BoxConstraints(minHeight: 50),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(color: Tone.field, borderRadius: BorderRadius.circular(13)),
              child: Row(
                children: [
                  if (face != null) ...[FaceOf(face!, size: 38), const SizedBox(width: 10)],
                  Expanded(child: Kt(value, style: ink(16))),
                  const Ic('next', size: 18, color: Tone.gray),
                ],
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

class FaceOf extends StatelessWidget {
  const FaceOf(this.code, {super.key, this.size = 44});

  final String code;
  final double size;

  @override
  Widget build(BuildContext context) {
    final svg = App.of(context).engine.someone(code);
    return Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(color: Color(0xffcfe3ee), shape: BoxShape.circle),
      child: svg.isEmpty ? null : SvgPicture.string(svg, fit: BoxFit.cover),
    );
  }
}

class SheetHead extends StatelessWidget {
  const SheetHead(this.title, {super.key});

  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 14, 8, 6),
    child: Row(
      children: [
        Expanded(
          child: Kt(title, style: ink(21, w: FontWeight.w900)),
        ),
        IconTap('x', '닫기', () => Navigator.pop(context), color: Tone.navy),
      ],
    ),
  );
}

/// 행동 고르기. 게임의 분류 그대로 묶어 보여 준다. 고르지 않으면 null, [none] 을 누르면 빈 글자.
Future<String?> pickAct(BuildContext context, Studio s, String title, {String? none}) => s.sheet<String>(
  context,
  Builder(
    builder: (c) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SheetHead(title),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 24),
            children: [
              if (none != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Btn(none, style: '', onTap: () => Navigator.pop(c, '')),
                ),
              for (final g in s.names('actCat').entries)
                if (s.acts.values.any((a) => a['c'] == g.key))
                  Chips(
                    {for (final a in s.acts.values.where((a) => a['c'] == g.key)) '${a['v']}': '${a['t']}${a['g1'] == true ? ' (1급)' : ''}'},
                    (_) => false,
                    (v) => Navigator.pop(c, v),
                    label: g.value,
                  ),
            ],
          ),
        ),
      ],
    ),
  ),
);

Future<String?> pickFace(BuildContext context, Studio s) => s.sheet<String>(
  context,
  Builder(
    builder: (c) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SheetHead('얼굴 고르기'),
        Flexible(
          child: GridView.extent(
            shrinkWrap: true,
            maxCrossAxisExtent: 92,
            childAspectRatio: .72,
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: [
              for (final f in (s.list['face'] as List).cast<Json>())
                GestureDetector(
                  onTap: () => Navigator.pop(c, '${f['v']}'),
                  child: Column(
                    children: [
                      FaceOf('${f['v']}', size: 66),
                      const SizedBox(height: 4),
                      Kt('${f['t']}'.split(',').first, textAlign: TextAlign.center, style: ink(12, h: 1.2)),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    ),
  ),
);

/// 배경, 환자, 주변 사람을 겹쳐 그린 도트 그림
class MissionPic extends StatelessWidget {
  const MissionPic(this.art, {super.key, required this.bg, this.pic = '', this.person = '', this.sit = false, this.state = 0, this.dark = false, this.height = 190, this.radius = 0});

  final PixelArt art;
  final String bg, pic, person;
  final bool sit, dark;
  final int state;
  final double height, radius;

  factory MissionPic.doc(PixelArt art, Json d, {double height = 190, double radius = 0}) {
    final p = (d['pts'] as List).first as Json, s = d['site'] as Json, c = p['c'] as Json;
    final sit = p['posture'] == 'sit' || p['posture'] == 'fowler', on = (p['arrest'] as Json)['on'] == true;
    final state = on
        ? 5
        : ((c['spasm'] ?? 0) as num) > 30 || ((c['lung'] ?? 0) as num) > 40
        ? 2
        : ((c['con'] ?? 0) as num) > 40
        ? 4
        : ((c['pain'] ?? 0) as num) > 3
        ? 1
        : 0;
    return MissionPic(art, bg: '${s['bg']}', pic: '${p['pic']}', person: '${(d['by'] as Json)['pic']}', sit: sit && !on, state: state, dark: s['dark'] == true, height: height, radius: radius);
  }

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(radius),
    child: SizedBox(
      height: height,
      width: double.infinity,
      child: CustomPaint(painter: _PicPainter(this)),
    ),
  );
}

class _PicPainter extends CustomPainter {
  _PicPainter(this.m);

  final MissionPic m;

  @override
  void paint(Canvas c, Size z) {
    c.drawRect(Offset.zero & z, Paint()..color = Tone.night);
    final img = m.art.images, bg = img['bg/${m.bg}'];
    if (bg == null) return;
    final k = z.width / 188, rows = z.height / k, foot = m.pic.isEmpty ? 236.0 : 247.0, top = (foot - rows).clamp(0.0, 250.0);
    final p = Paint()
      ..isAntiAlias = false
      ..filterQuality = FilterQuality.none;
    c
      ..save()
      ..clipRect(Offset.zero & z)
      ..scale(k)
      ..translate(0, -top)
      ..drawImage(bg, Offset.zero, p);
    final by = img['pp/${m.person}'];
    if (by != null) c.drawImage(by, const Offset(122, 58), p);
    final im = img['${m.sit ? 'sit' : 'lie'}/${m.pic}'];
    if (im != null) {
      final w = m.sit ? 76.0 : 158.0, h = m.sit ? 112.0 : 72.0, y = m.state * h + h <= im.height ? m.state * h : 0.0;
      c.drawImageRect(im, Rect.fromLTWH(0, y, w, h), Rect.fromLTWH(m.sit ? 56 : 18, m.sit ? 126 : 166, w, h), p);
    }
    c.restore();
    if (m.dark) c.drawRect(Offset.zero & z, Paint()..color = const Color(0x66080c20));
  }

  @override
  bool shouldRepaint(_PicPainter o) => o.m.bg != m.bg || o.m.pic != m.pic || o.m.person != m.person || o.m.sit != m.sit || o.m.state != m.state || o.m.dark != m.dark;
}

/// 그림 한 장짜리 고르는 칸
class PicTile extends StatelessWidget {
  const PicTile({super.key, required this.art, required this.src, required this.crop, required this.label, required this.on, required this.tap, this.h = 86});

  final PixelArt art;
  final String src, label;
  final Rect crop;
  final bool on;
  final VoidCallback tap;
  final double h;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: on,
    label: label.isEmpty ? '인물 그림' : label,
    onTap: tap,
    excludeSemantics: true,
    child: GestureDetector(
      onTap: tap,
      child: Container(
        foregroundDecoration: BoxDecoration(
          borderRadius: BorderRadius.circular(13),
          border: Border.all(color: on ? Tone.blue : Colors.transparent, width: 4),
        ),
        decoration: BoxDecoration(color: on ? const Color(0xffe3ecff) : Tone.field, borderRadius: BorderRadius.circular(13)),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: art.images[src] == null ? const SizedBox() : CustomPaint(painter: _Crop(art.images[src]!, crop))),
            if (label.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 4, 4, 7),
              child: Kt(label, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: ink(13, h: 1.2)),
            ),
          ],
        ),
      ),
    ),
  );
}

class _Crop extends CustomPainter {
  _Crop(this.im, this.r);

  final ui.Image im;
  final Rect r;

  @override
  void paint(Canvas c, Size z) {
    final k = (z.width / r.width) > (z.height / r.height) ? z.width / r.width : z.height / r.height, w = z.width / k, h = z.height / k;
    c.drawImageRect(
      im,
      Rect.fromLTWH(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h),
      Offset.zero & z,
      Paint()
        ..isAntiAlias = false
        ..filterQuality = FilterQuality.none,
    );
  }

  @override
  bool shouldRepaint(_Crop o) => o.im != im || o.r != r;
}

void snack(BuildContext context, String text, {bool bad = false}) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(
    SnackBar(
      behavior: SnackBarBehavior.floating,
      margin: EdgeInsets.fromLTRB(16, 0, 16, 92 + MediaQuery.viewPaddingOf(context).bottom),
      backgroundColor: bad ? Tone.red : Tone.navy,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      content: Kt(text, style: ink(16, c: Colors.white)),
    ),
  );

Future<bool> sure(BuildContext context, Studio s, String title, String text, String yes, {bool red = true}) async =>
    await s.sheet<bool>(
      context,
      Builder(
        builder: (c) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Kt(title, style: ink(21, w: FontWeight.w900)),
              const SizedBox(height: 6),
              Kt(text, style: ink(16, w: FontWeight.w500)),
              const SizedBox(height: 16),
              Btn(yes, style: red ? 'red' : 'pri', onTap: () => Navigator.pop(c, true)),
              const SizedBox(height: 8),
              Btn('그만두기', style: '', onTap: () => Navigator.pop(c, false)),
            ],
          ),
        ),
      ),
    ) ??
    false;
