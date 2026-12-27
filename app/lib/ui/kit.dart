import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../engine/engine.dart';

abstract final class Tone {
  static const navy = Color(0xff161c2d);
  static const night = Color(0xff0e1220);
  static const blue = Color(0xff2e6bff);
  static const blueDeep = Color(0xff1c49c4);
  static const red = Color(0xffe2331a);
  static const yellow = Color(0xffffc21f);
  static const green = Color(0xff128a5e);
  static const paper = Color(0xfff3f5fa);
  static const field = Color(0xffe9edf5);
  static const line = Color(0xffdfe4ed);
  static const gray = Color(0xff5b6067);
}

Color hex(String s) => Color(0xff000000 | int.parse(s.substring(1), radix: 16));

TextStyle ink(double size, {FontWeight w = FontWeight.w700, Color c = Tone.navy, double h = 1.4}) =>
    TextStyle(fontFamily: 'Pretendard', fontSize: size, fontWeight: w, color: c, height: h, letterSpacing: -.2);

/// 한글은 낱말 가운데서 줄이 바뀌지 않게 글자 사이를 보이지 않는 글자로 붙인다.
final _syllables = RegExp(r'(?<=[가-힣0-9A-Za-z.,!?…"”’)·~%])(?=[가-힣0-9A-Za-z.,!?…"”’)·~%])');
String ko(String s) => s.split(' ').map((w) => w.length > 14 ? w : w.replaceAll(_syllables, '\u2060')).join(' ');

class Kt extends StatelessWidget {
  const Kt(this.text, {super.key, this.style, this.textAlign, this.maxLines, this.overflow});

  final String text;
  final TextStyle? style;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;

  @override
  Widget build(BuildContext context) => Text(
        ko(text),
        semanticsLabel: text,
        style: style,
        textAlign: textAlign,
        maxLines: maxLines,
        overflow: overflow,
      );
}

/// 화면 어디서나 쓰는 규칙 창구와 누르기.
class App extends InheritedWidget {
  const App({super.key, required this.engine, required this.tap, required super.child});

  final Engine engine;
  final void Function(String id, [Object? value]) tap;

  static App of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<App>()!;

  @override
  bool updateShouldNotify(App oldWidget) => false;
}

class Ic extends StatelessWidget {
  const Ic(this.name, {super.key, this.size = 24, this.color = Tone.navy});

  final String name;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final icons = App.of(context).engine.icons, d = icons[name] ?? icons['info']!;
    return SvgPicture.string(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="$d"/></svg>',
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
    );
  }
}

class Face extends StatelessWidget {
  const Face(this.who, {super.key, this.size = 34, this.ring});

  final String who;
  final double size;
  final Color? ring;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        clipBehavior: Clip.antiAlias,
        foregroundDecoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: ring ?? const Color(0x22000000), width: ring == null ? 1 : 2.5),
        ),
        decoration: const BoxDecoration(color: Color(0xffcfe3ee), shape: BoxShape.circle),
        child: SvgPicture.string(App.of(context).engine.face(who), fit: BoxFit.cover),
      );
}

/// 눌리는 느낌이 있는 칸. 아래쪽 두께가 줄어든다.
class Press extends StatefulWidget {
  const Press({
    super.key,
    required this.child,
    required this.onTap,
    this.color = Colors.white,
    this.edge = const Color(0xffd3d9e6),
    this.border,
    this.radius = 16,
    this.pad = const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
    this.depth = 4,
    this.onLong,
    this.label,
  });

  final Widget child;
  final VoidCallback? onTap, onLong;
  final Color color, edge;
  final Color? border;
  final double radius, depth;
  final EdgeInsets pad;
  final String? label;

  @override
  State<Press> createState() => _PressState();
}

class _PressState extends State<Press> {
  bool down = false;

  @override
  Widget build(BuildContext context) {
    final on = widget.onTap != null, d = down ? 1.0 : widget.depth;
    return Semantics(
      button: true,
      enabled: on,
      container: true,
      excludeSemantics: widget.label != null,
      onTap: widget.label == null ? null : widget.onTap,
      label: widget.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: on ? (_) => setState(() => down = true) : null,
        onTapCancel: () => setState(() => down = false),
        onTapUp: on ? (_) => setState(() => down = false) : null,
        onTap: widget.onTap,
        onLongPress: widget.onLong,
        child: Opacity(
          opacity: on ? 1 : .45,
          child: Container(
            margin: EdgeInsets.only(top: widget.depth - d),
            padding: EdgeInsets.only(bottom: d),
            decoration: BoxDecoration(color: widget.edge, borderRadius: BorderRadius.circular(widget.radius)),
            child: Container(
              padding: widget.pad,
              decoration: BoxDecoration(
                color: widget.color,
                borderRadius: BorderRadius.circular(widget.radius),
                border: widget.border == null ? null : Border.all(color: widget.border!, width: 2),
              ),
              child: widget.child,
            ),
          ),
        ),
      ),
    );
  }
}

class Btn extends StatelessWidget {
  const Btn(this.text, {super.key, required this.onTap, this.style = 'pri', this.icon});

  final String text, style;
  final String? icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final (bg, edge, fg) = switch (style) {
      'pri' => (Tone.blue, Tone.blueDeep, Colors.white),
      'dark' => (Tone.navy, Colors.black, Colors.white),
      'red' => (Tone.red, const Color(0xffa32210), Colors.white),
      'bad' => (Colors.white, const Color(0xffd3d9e6), Tone.red),
      _ => (Colors.white, const Color(0xffd3d9e6), Tone.navy),
    };
    return Press(
      onTap: onTap,
      color: bg,
      edge: edge,
      label: text,
      child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        if (icon != null) ...[Ic(icon!, size: 22, color: fg), const SizedBox(width: 8)],
        Flexible(child: Kt(text, textAlign: TextAlign.center, style: ink(17, c: fg, h: 1.3))),
      ]),
    );
  }
}
