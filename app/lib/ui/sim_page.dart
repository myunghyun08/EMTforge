import 'package:flutter/material.dart';

import '../engine/engine.dart';
import 'kit.dart';

/// 현장과 이송. 위에서부터 시간, 잰 값, 그림, 환자 상태, 말과 결과, 행동 순서로 쌓는다. 그림 위에는 아무것도 얹지 않는다.
class SimPage extends StatefulWidget {
  const SimPage({super.key, required this.data, required this.scene, this.toast});

  final Json data;
  final Widget scene;
  final Json? toast;

  @override
  State<SimPage> createState() => _SimPageState();
}

class _SimPageState extends State<SimPage> {
  bool _speeds = false;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), d = widget.data, menu = d['menu'] == true;
    return ColoredBox(
      color: Tone.paper,
      child: Column(children: [
        ColoredBox(
          color: Tone.night,
          child: Column(children: [
            SizedBox(height: MediaQuery.viewPaddingOf(context).top),
            _top(app, d),
            _vitals(d),
          ]),
        ),
        Expanded(flex: menu ? 34 : 52, child: widget.scene),
        _chips(d),
        _feed(app, d),
        _crew(app, d),
        Expanded(flex: menu ? 46 : 30, child: menu ? _acts(app, d) : _cats(app, d)),
      ]),
    );
  }

  Widget _top(App app, Json d) => Padding(
        padding: const EdgeInsets.fromLTRB(8, 6, 8, 4),
        child: SizedBox(
          height: 46,
          child: Row(children: [
            _dark('pause', () => app.tap('pause'), '일시정지'),
            const SizedBox(width: 10),
            if (_speeds)
              for (final x in d['spd'] as List)
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () {
                      app.tap('spd', x);
                      setState(() => _speeds = false);
                    },
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 3),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(color: d['sp'] == x ? Tone.yellow : const Color(0xff232b42), borderRadius: BorderRadius.circular(13)),
                      child: Kt('${x}x', style: ink(17, c: d['sp'] == x ? Tone.navy : Colors.white)),
                    ),
                  ),
                )
            else ...[
              Kt('${d['t']}', style: const TextStyle(fontFamily: 'Galmuri', fontSize: 23, color: Tone.yellow, height: 1)),
              const SizedBox(width: 10),
              Expanded(child: Kt('${d['ph']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ink(14, c: const Color(0xffc6cddd)))),
              GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => setState(() => _speeds = true),
                child: Container(
                  width: 46,
                  height: 46,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: const Color(0xff232b42), borderRadius: BorderRadius.circular(13)),
                  child: Kt('${d['sp']}x', style: ink(16, c: Tone.yellow)),
                ),
              ),
              const SizedBox(width: 6),
              GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => app.tap('hint'),
                child: Container(
                  height: 46,
                  padding: const EdgeInsets.symmetric(horizontal: 13),
                  decoration: BoxDecoration(color: Tone.yellow, borderRadius: BorderRadius.circular(13)),
                  child: Row(children: [const Ic('hint', size: 21), const SizedBox(width: 5), Kt('힌트', style: ink(16))]),
                ),
              ),
            ],
          ]),
        ),
      );

  Widget _dark(String icon, VoidCallback f, String label) => Semantics(
        button: true,
        label: label,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: f,
          child: Container(
            width: 46,
            height: 46,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: const Color(0xff232b42), borderRadius: BorderRadius.circular(13)),
            child: Ic(icon, color: Colors.white),
          ),
        ),
      );

  static const _vc = [Color(0xff52e08a), Color(0xff5cc8ff), Color(0xffff8f8f), Color(0xffffd23f), Color(0xffd9b45b), Color(0xffe3e7f2)];

  Widget _vitals(Json d) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 6),
        child: Row(children: [
          for (final (i, v) in (d['vit'] as List).cast<Json>().indexed)
            Expanded(
              flex: i == 2 ? 15 : 10,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 3),
                decoration: BoxDecoration(color: v['al'] == true ? const Color(0xff7a1526) : null, borderRadius: BorderRadius.circular(8)),
                child: Column(children: [
                  Kt('${v['n']}${v['ar']}', style: ink(11, c: _vc[i], h: 1.2)),
                  FittedBox(
                    child: Kt(
                      v['v'] == '--' ? '–' : '${v['v']}',
                      style: ink(19, w: FontWeight.w900, c: v['v'] == '--' ? const Color(0xff5c6785) : Colors.white, h: 1.2),
                    ),
                  ),
                  Kt('${v['s']}', style: ink(10, w: FontWeight.w500, c: const Color(0xff8d98b5), h: 1.2)),
                ]),
              ),
            ),
        ]),
      );

  Widget _chips(Json d) => Container(
        color: Tone.night,
        height: 36,
        width: double.infinity,
        child: SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          child: Row(children: [
            for (final c in (d['chips'] as List).cast<Json>())
              Builder(builder: (_) {
                final k = '${c['c']}';
                final (bg, fg) = switch (k) {
                  'A' || 'n' => (Colors.white, Tone.navy),
                  'V' => (Tone.yellow, Tone.navy),
                  'P' || 'U' || 'X' => (Tone.red, Colors.white),
                  'bad' => (const Color(0xff4a3a12), Tone.yellow),
                  'good' => (const Color(0xff12402f), const Color(0xff7ff0bb)),
                  _ => (const Color(0xff232b42), Colors.white),
                };
                return Container(
                  margin: const EdgeInsets.only(right: 6),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(9)),
                  child: Kt('${c['t']}', style: ink(13, c: fg, h: 1.2)),
                );
              }),
          ]),
        ),
      );

  Widget _feed(App app, Json d) {
    final ask = d['ask'] as Json?, r = d['res'] as Json, say = d['say'] as Json?, t = widget.toast;
    final h = ask != null ? 106.0 : 82.0;
    Widget body;
    Color bg = Colors.white;
    if (t != null) {
      final c = '${t['c']}';
      bg = switch (c) { 'danger' => Tone.red, 'warn' => const Color(0xffb35c00), 'good' => Tone.green, _ => Tone.navy };
      body = Text.rich(
        TextSpan(children: [
          TextSpan(text: ko('${t['t']}  '), style: ink(15, w: FontWeight.w900, c: Colors.white)),
          TextSpan(text: ko('${t['m']}'), style: ink(15, c: Colors.white)),
        ]),
        maxLines: 3,
        overflow: TextOverflow.ellipsis,
      );
    } else if (ask != null) {
      bg = const Color(0xffe2eaff);
      body = Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
        Face('${ask['sp']}', size: 42),
        const SizedBox(width: 10),
        Expanded(
          child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Kt('${ask['n']}: ${'${ask['see']}'.isEmpty ? '' : '${ask['see']} '}${ask['t']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: ink(15, h: 1.3)),
            const SizedBox(height: 6),
            Row(children: [
              if ('${ask['y']}'.isNotEmpty) _mini('${ask['y']}', Tone.blue, () => app.tap('ask', 'y')),
              if (ask['m'] == true) _mini('내가 할게요', '${ask['y']}'.isEmpty ? Tone.blue : Tone.navy, () => app.tap('ask', 'm')),
              _mini('아니요', const Color(0xff6b7385), () => app.tap('ask', 'n')),
            ]),
          ]),
        ),
      ]);
    } else {
      body = Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
        if (say != null)
          Kt(
            say['nv'] == true ? '${say['t']}' : '${say['w']}  “${say['t']}”',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: ink(15, c: Tone.blueDeep),
          ),
        Flexible(
          child: Text.rich(
            TextSpan(children: [
              if ('${r['by']}'.isNotEmpty) TextSpan(text: ko('${r['by']} '), style: ink(14, c: Tone.blue)),
              TextSpan(text: ko('${r['n']}  '), style: ink(15, w: FontWeight.w900, c: r['bad'] == true ? Tone.red : Tone.navy)),
              TextSpan(text: ko('${r['t']}'), style: ink(15, w: FontWeight.w500)),
              if ('${r['side']}'.isNotEmpty) TextSpan(text: ko(' ${r['side']}'), style: ink(15, c: Tone.red)),
              if ('${r['next']}'.isNotEmpty) TextSpan(text: ko(' 다음: ${r['next']}'), style: ink(15, c: Tone.blue)),
            ]),
            maxLines: say == null ? 3 : 2,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ]);
    }
    return AnimatedContainer(
      duration: const Duration(milliseconds: 120),
      height: h,
      width: double.infinity,
      color: bg,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      alignment: Alignment.centerLeft,
      child: body,
    );
  }

  Widget _mini(String t, Color c, VoidCallback f) => Flexible(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: f,
          child: Container(
            margin: const EdgeInsets.only(right: 6),
            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
            decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(11)),
            child: Kt(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ink(14, c: Colors.white, h: 1.2)),
          ),
        ),
      );

  Widget _crew(App app, Json d) {
    final menu = d['menu'] == true, cats = (d['cats'] as List).cast<Json>();
    final cat = cats.firstWhere((c) => c['v'] == d['cat'], orElse: () => cats.first), crew = (d['crew'] as List).cast<Json>();
    final cur = crew.firstWhere((c) => c['id'] == d['who']), busy = (cur['pg'] as num) >= 0, hold = '${cur['hold']}';
    final me = cur['id'] == 'me';
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 8, 10, 6),
      child: SizedBox(
        height: 48,
        child: Row(children: [
          Expanded(
            child: menu
                ? GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => app.tap('back'),
                    child: Row(children: [
                      const Ic('back'),
                      const SizedBox(width: 4),
                      Flexible(child: Kt('${cat['n']}', maxLines: 1, style: ink(18, w: FontWeight.w900))),
                    ]),
                  )
                : busy || hold == 'bvm'
                    ? GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => app.tap(busy ? 'cancel' : 'rel', cur['id']),
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Kt('${cur['s']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ink(16, w: FontWeight.w900, h: 1.2)),
                          Kt('하는 중 · 눌러서 중단', style: ink(12, c: Tone.gray, h: 1.2)),
                        ]),
                      )
                    : Kt(me ? '무엇을 할까요?' : '${'${cur['n']}'.split(' ').first} 대원에게 맡기기', maxLines: 1, style: ink(18, w: FontWeight.w900)),
          ),
          for (final c in crew)
            Semantics(
              button: true,
              label: '${c['n']} ${c['s']}',
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => app.tap('who', c['id']),
                child: Container(
                  margin: const EdgeInsets.only(left: 6),
                  padding: const EdgeInsets.fromLTRB(5, 4, 9, 4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: c['on'] == true ? Tone.blue : Tone.line, width: 2),
                  ),
                  child: Row(children: [
                    Stack(alignment: Alignment.center, children: [
                      Face('${c['id']}', size: 32),
                      if ((c['pg'] as num) >= 0)
                        SizedBox(
                          width: 34,
                          height: 34,
                          child: CircularProgressIndicator(value: (c['pg'] as num).toDouble().clamp(0, 1), strokeWidth: 4, color: Tone.blue),
                        ),
                    ]),
                    const SizedBox(width: 5),
                    Kt('${c['n']}'.split(' ').first, style: ink(15)),
                  ]),
                ),
              ),
            ),
        ]),
      ),
    );
  }

  Widget _cats(App app, Json d) {
    final cats = (d['cats'] as List).cast<Json>();
    final L = [
      for (final c in cats) (hex('${c['c']}'), '${c['ic']}', '${c['n']}', c['hint'] == true, () => app.tap('cat', c['v'])),
      (const Color(0xff3a4358), 'chart', '기록장', false, () => app.tap('note')),
      if (d['jump'] == true) (Tone.blue, 'ff', '변화까지 넘기기', false, () => app.tap('jump')),
    ];
    return LayoutBuilder(builder: (context, box) {
      final cols = L.length > 10 ? 4 : 5, rows = (L.length / cols).ceil(), pad = 10 + MediaQuery.viewPaddingOf(context).bottom;
      final h = ((box.maxHeight - pad - (rows - 1) * 7) / rows).clamp(48.0, 92.0), w = (box.maxWidth - 20 - (cols - 1) * 7) / cols;
      return SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(10, 0, 10, pad),
        child: Wrap(spacing: 7, runSpacing: 7, children: [
          for (final (c, icon, n, hint, f) in L)
            SizedBox(
              width: w,
              height: h,
              child: Press(
                onTap: f,
                pad: const EdgeInsets.symmetric(horizontal: 2, vertical: 3),
                radius: 14,
                depth: 3,
                border: hint ? Tone.yellow : null,
                label: n,
                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Flexible(child: FittedBox(child: Ic(icon, size: 27, color: c))),
                  const SizedBox(height: 2),
                  FittedBox(child: Kt(n, style: ink(13, h: 1.2))),
                ]),
              ),
            ),
        ]),
      );
    });
  }

  Widget _acts(App app, Json d) {
    final acts = (d['acts'] as List).cast<Json>();
    return LayoutBuilder(builder: (context, box) {
      final cols = box.maxWidth > 700 ? 4 : 2, w = (box.maxWidth - 20 - (cols - 1) * 8) / cols;
      return SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(10, 0, 10, 14 + MediaQuery.viewPaddingOf(context).bottom),
        child: Wrap(spacing: 8, runSpacing: 8, children: [
          for (final a in acts)
            SizedBox(
              width: w,
              child: Builder(builder: (_) {
                final lock = '${a['lock']}'.isNotEmpty, done = a['done'] == true, c = hex('${a['c']}'), s = '${a['s']}';
                return Press(
                  onTap: () => app.tap('act', a['id']),
                  onLong: () => app.tap('info', a['id']),
                  pad: const EdgeInsets.fromLTRB(8, 8, 2, 8),
                  radius: 15,
                  color: lock ? const Color(0xffe9ecf3) : Colors.white,
                  border: a['hint'] == true ? Tone.yellow : null,
                  label: '${a['n']}',
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 44),
                    child: Row(children: [
                      Stack(clipBehavior: Clip.none, children: [
                        Container(
                          width: 40,
                          height: 40,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(color: lock ? const Color(0xffaab2c4) : c, borderRadius: BorderRadius.circular(12)),
                          child: Ic(lock && !done ? 'lock' : '${a['ic']}', size: 25, color: Colors.white),
                        ),
                        if (done)
                          Positioned(
                            right: -5,
                            bottom: -5,
                            child: Container(
                              padding: const EdgeInsets.all(2),
                              decoration: BoxDecoration(color: Tone.green, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
                              child: const Ic('check', size: 11, color: Colors.white),
                            ),
                          ),
                      ]),
                      const SizedBox(width: 9),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Kt('${a['n']}', style: ink(15, c: lock ? Tone.gray : Tone.navy, h: 1.25)),
                          if (s.isNotEmpty) Kt(s, style: ink(13, w: FontWeight.w500, c: Tone.gray, h: 1.25)),
                          if (a['g1'] == true) Kt('1급', style: ink(12, c: Tone.blue, h: 1.25)),
                        ]),
                      ),
                      GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => app.tap('info', a['id']),
                        child: const SizedBox(width: 32, height: 44, child: Center(child: Ic('info', size: 18, color: Color(0xff8a93a8)))),
                      ),
                    ]),
                  ),
                );
              }),
            ),
        ]),
      );
    });
  }
}
