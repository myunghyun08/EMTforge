import 'package:flutter/material.dart';

import '../engine/engine.dart';
import 'kit.dart';
import 'sheet.dart';

/// 신고 전화, 지령, 달리는 동안, 도착.
class CallPage extends StatelessWidget {
  const CallPage({super.key, required this.data, required this.scene});

  final Json data;
  final Widget scene;

  @override
  Widget build(BuildContext context) => switch (data['step']) {
        'ring' => _Ring(data),
        'talk' || 'order' => _Talk(data),
        'drive' => _Drive(data, scene),
        _ => _Here(data, scene),
      };
}

class _Ring extends StatelessWidget {
  const _Ring(this.d);
  final Json d;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context);
    return ColoredBox(
      color: Tone.night,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(children: [
            Align(
              alignment: Alignment.centerLeft,
              child: IconButton(onPressed: () => app.tap('quit'), icon: const Ic('x', color: Colors.white), tooltip: '나가기'),
            ),
            const Spacer(),
            Kt('119 종합상황실', style: ink(17, c: const Color(0xffa9b3c9))),
            Kt('${d['sub']}', style: ink(15, w: FontWeight.w500, c: const Color(0xffa9b3c9))),
            const SizedBox(height: 40),
            const _Pulse(),
            const SizedBox(height: 40),
            Kt('신고 전화가 왔습니다', style: ink(27, w: FontWeight.w900, c: Colors.white)),
            Kt('무슨 일인지 먼저 들어 보세요', style: ink(16, w: FontWeight.w500, c: const Color(0xffa9b3c9))),
            const Spacer(flex: 2),
            Btn('전화 받기', style: 'red', icon: 'phone', onTap: () => app.tap('take')),
          ]),
        ),
      ),
    );
  }
}

class _Pulse extends StatefulWidget {
  const _Pulse();
  @override
  State<_Pulse> createState() => _PulseState();
}

class _PulseState extends State<_Pulse> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1700))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 210,
        height: 210,
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, child) => Stack(alignment: Alignment.center, children: [
            for (var i = 0; i < 3; i++)
              Builder(builder: (_) {
                final t = (_c.value + i / 3) % 1;
                return Container(
                  width: 100 + 110 * t,
                  height: 100 + 110 * t,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: Tone.red.withValues(alpha: .35 * (1 - t))),
                );
              }),
            child!,
          ]),
          child: Container(
            width: 108,
            height: 108,
            alignment: Alignment.center,
            decoration: const BoxDecoration(color: Tone.red, shape: BoxShape.circle),
            child: const Ic('phone', size: 54, color: Colors.white),
          ),
        ),
      );
}

class _Talk extends StatelessWidget {
  const _Talk(this.d);
  final Json d;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), order = d['order'] as List?;
    return ColoredBox(
      color: Tone.night,
      child: SafeArea(
        bottom: false,
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 6, 18, 6),
            child: Row(children: [
              IconButton(onPressed: () => app.tap('quit'), icon: const Ic('x', color: Colors.white), tooltip: '나가기'),
              Kt('신고 전화', style: ink(18, w: FontWeight.w900, c: Colors.white)),
              const Spacer(),
              Kt('${d['clock']}', style: const TextStyle(fontFamily: 'Galmuri', fontSize: 20, color: Tone.yellow)),
            ]),
          ),
          Expanded(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => app.tap('next'),
              child: ListView(
                reverse: true,
                padding: const EdgeInsets.all(16),
                children: [Bubbles(items: (d['chat'] as List).cast<Json>(), faces: true)],
              ),
            ),
          ),
          if (order == null)
            Padding(
              padding: EdgeInsets.fromLTRB(18, 8, 18, 14 + MediaQuery.viewPaddingOf(context).bottom),
              child: Column(children: [
                Kt('화면을 누르면 다음 말이 나옵니다', style: ink(14, w: FontWeight.w500, c: const Color(0xffa9b3c9))),
                const SizedBox(height: 8),
                Btn('다 들었어요', style: 'dark', onTap: () => app.tap('order')),
              ]),
            )
          else
            Container(
              padding: EdgeInsets.fromLTRB(20, 18, 20, 18 + MediaQuery.viewPaddingOf(context).bottom),
              decoration: const BoxDecoration(color: Tone.paper, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [const Ic('radio', color: Tone.red), const SizedBox(width: 8), Kt('출동 지령', style: ink(21, w: FontWeight.w900))]),
                const SizedBox(height: 10),
                for (final r in order.cast<List>())
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SizedBox(width: 84, child: Kt('${r[0]}', style: ink(15, c: Tone.gray))),
                      Expanded(child: Kt('${r[1]}', style: ink(16))),
                    ]),
                  ),
                const SizedBox(height: 6),
                Btn('출동', icon: 'van', onTap: () => app.tap('go')),
              ]),
            ),
        ]),
      ),
    );
  }
}

class _Drive extends StatelessWidget {
  const _Drive(this.d, this.scene);
  final Json d;
  final Widget scene;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), say = d['say'] as Json, turn = d['turn'] as Json?, busy = d['busy'] == true;
    final items = (d['items'] as List).cast<Json>(), prog = (d['prog'] as num).toDouble();
    return ColoredBox(
      color: Tone.paper,
      child: Column(children: [
        SizedBox(
          height: 214,
          child: Stack(children: [
            Positioned.fill(child: scene),
            Positioned(
              left: 14,
              top: MediaQuery.viewPaddingOf(context).top + 12,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(color: Tone.night.withValues(alpha: .86), borderRadius: BorderRadius.circular(14)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Kt('도착까지', style: ink(12, c: const Color(0xffa9b3c9))),
                  Kt('${d['eta']}', style: const TextStyle(fontFamily: 'Galmuri', fontSize: 24, color: Tone.yellow, height: 1.1)),
                ]),
              ),
            ),
            Positioned(
              right: 14,
              top: MediaQuery.viewPaddingOf(context).top + 12,
              child: Press(
                onTap: () => app.tap('arrive'),
                color: Tone.navy,
                edge: Colors.black,
                pad: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                depth: 2,
                child: Row(children: [const Ic('ff', size: 18, color: Colors.white), const SizedBox(width: 6), Kt('바로 도착', style: ink(14, c: Colors.white))]),
              ),
            ),
          ]),
        ),
        LinearProgressIndicator(value: prog, minHeight: 6, color: Tone.red, backgroundColor: Tone.line),
        Expanded(
          child: ListView(padding: EdgeInsets.fromLTRB(14, 12, 14, 20 + MediaQuery.viewPaddingOf(context).bottom), children: [
            if (turn != null) ...[
              Bubbles(items: [turn], faces: true),
              Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Kt('뭐라고 대답할까요?', style: ink(18))),
              for (final x in (turn['items'] as List).cast<Json>()) _line(app, x, 'ct', false),
            ] else ...[
              _saying(say),
              if (d['sug'] != null)
                Container(
                  margin: const EdgeInsets.only(top: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xffe2eaff), borderRadius: BorderRadius.circular(16)),
                  child: Column(children: [
                    Row(children: [const Face('park', size: 38), const SizedBox(width: 10), Expanded(child: Kt('${d['sug']}', style: ink(15)))]),
                    const SizedBox(height: 8),
                    Row(children: [
                      Expanded(child: Btn('그렇게 해요', onTap: () => app.tap('sugy'))),
                      const SizedBox(width: 8),
                      Expanded(child: Btn('내가 고를게요', style: '', onTap: () => app.tap('sugn'))),
                    ]),
                  ]),
                ),
              const SizedBox(height: 10),
              Row(children: [
                for (final (k, n) in [('q', '묻기'), ('t', '알려 주기'), ('k', '챙기기 ${d['kitN']}/${d['kitMax']}')])
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: Press(
                        onTap: () => app.tap('cb', k),
                        pad: const EdgeInsets.symmetric(vertical: 11),
                        radius: 13,
                        depth: 3,
                        color: d['tab'] == k ? Tone.navy : Colors.white,
                        child: Center(child: Kt(n, style: ink(15, c: d['tab'] == k ? Colors.white : Tone.navy))),
                      ),
                    ),
                  ),
              ]),
              const SizedBox(height: 10),
              if (d['tab'] == 'q')
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(children: [
                    for (final w in (d['whos'] as List).cast<List>())
                      Expanded(
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () => app.tap('cw', w[0]),
                          child: Row(children: [
                            Face('${w[0]}', size: 36, ring: d['who'] == w[0] ? Tone.blue : null),
                            const SizedBox(width: 8),
                            Flexible(child: Kt('${w[1]}', style: ink(15, c: d['who'] == w[0] ? Tone.blue : Tone.gray))),
                          ]),
                        ),
                      ),
                  ]),
                ),
              if (d['tab'] == 't')
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Kt('맞는 것만 골라 알려 주세요. 신고자는 들은 대로 합니다.', style: ink(14, w: FontWeight.w500, c: Tone.gray)),
                ),
              if (d['tab'] == 'k') _kits(app, items) else for (final x in items) _line(app, x, '${x['id']}', busy),
            ],
          ]),
        ),
      ]),
    );
  }

  Widget _saying(Json s) {
    if (s['w'] == 'tip') {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
        child: Row(children: [
          const Ic('phone', color: Tone.green),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Kt('${s['n']}', style: ink(14, c: Tone.green)),
              Kt('${s['t']}', style: ink(16)),
            ]),
          ),
        ]),
      );
    }
    final wait = s['wait'] == 1, why = '${s['why'] ?? ''}';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Bubbles(items: [s], faces: true),
      if (wait) const Padding(padding: EdgeInsets.only(top: 6), child: LinearProgressIndicator(minHeight: 3, color: Tone.blue, backgroundColor: Tone.line)),
      if (why.isNotEmpty) Kt(why, style: ink(14, c: s['ok'] == true ? Tone.green : Tone.red)),
    ]);
  }

  Widget _line(App app, Json x, String id, bool busy) {
    final a = '${x['a'] ?? ''}';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Press(
        onTap: a.isNotEmpty || busy ? (a.isNotEmpty ? () {} : null) : () => app.tap(id, x['v']),
        color: a.isNotEmpty ? const Color(0xffe6f5ee) : Colors.white,
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Kt('${x['t']}', style: ink(16)),
              if (a.isNotEmpty) Kt(a, style: ink(15, w: FontWeight.w500, c: Tone.gray)),
            ]),
          ),
          Ic(a.isNotEmpty ? 'check' : 'chat', size: 20, color: a.isNotEmpty ? Tone.green : Tone.blue),
        ]),
      ),
    );
  }

  Widget _kits(App app, List<Json> items) => LayoutBuilder(builder: (context, box) {
        final w = (box.maxWidth - 8) / 2;
        return Wrap(spacing: 8, runSpacing: 8, children: [
          for (final x in items)
            SizedBox(
              width: w,
              child: Press(
                onTap: () => app.tap('ck', x['v']),
                color: x['on'] == true ? Tone.blue : Colors.white,
                edge: x['on'] == true ? Tone.blueDeep : const Color(0xffd3d9e6),
                pad: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                child: Row(children: [
                  Ic('${x['ic']}', size: 26, color: x['on'] == true ? Colors.white : Tone.navy),
                  const SizedBox(width: 10),
                  Expanded(child: Kt('${x['t']}', style: ink(15, c: x['on'] == true ? Colors.white : Tone.navy, h: 1.25))),
                ]),
              ),
            ),
        ]);
      });
}

class _Here extends StatelessWidget {
  const _Here(this.d, this.scene);
  final Json d;
  final Widget scene;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), meet = d['meet'] as Json?, facts = (d['facts'] as List).cast<Json>(), miss = (d['miss'] as List).cast<String>();
    Widget line(String icon, String t, [Color c = Tone.navy]) => Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Row(children: [Ic(icon, size: 22, color: c), const SizedBox(width: 10), Expanded(child: Kt(t, style: ink(16, c: c)))]),
        );
    Widget head(String t) => Padding(padding: const EdgeInsets.only(top: 10, bottom: 8), child: Kt(t, style: ink(17, w: FontWeight.w900)));
    return ColoredBox(
      color: Tone.paper,
      child: Column(children: [
        SizedBox(height: 300, child: scene),
        Expanded(
          child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 10), children: [
            Kt('도착했습니다', style: ink(25, w: FontWeight.w900)),
            Kt('${d['place']}', style: ink(15, w: FontWeight.w500, c: Tone.gray)),
            const SizedBox(height: 10),
            if (meet != null) line(meet['ok'] == true ? 'check' : 'clock', '${meet['t']}', meet['ok'] == true ? Tone.green : Tone.navy),
            for (final s in (d['site'] as List).cast<List>()) line('${s[0]}', '${s[1]}'),
            head('들은 이야기'),
            if (facts.isEmpty) Kt('가는 동안 물어본 것이 없습니다.', style: ink(15, w: FontWeight.w500, c: Tone.gray)),
            for (final f in facts)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Kt('${f['q']}', style: ink(14, c: Tone.gray)),
                  Kt('${f['a']}', style: ink(16)),
                ]),
              ),
            if (miss.isNotEmpty) Kt('아직 모르는 것: ${miss.join(', ')}', style: ink(15, c: const Color(0xff9a5a00))),
            head('챙긴 가방'),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final k in (d['kit'] as List).cast<Json>())
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [Ic('${k['ic']}', size: 20), const SizedBox(width: 6), Kt('${k['t']}', style: ink(15))]),
                ),
            ]),
            const SizedBox(height: 10),
            Kt('신고자의 말은 실제와 다를 수 있습니다. 환자를 직접 보고 확인하세요.', style: ink(14, w: FontWeight.w500, c: Tone.gray)),
          ]),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(18, 4, 18, 16 + MediaQuery.viewPaddingOf(context).bottom),
          child: Btn('현장으로', onTap: () => app.tap('enter')),
        ),
      ]),
    );
  }
}
