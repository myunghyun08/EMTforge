import 'package:flutter/material.dart';

import '../engine/engine.dart';
import 'kit.dart';

/// 아래에서 올라오는 칸. 내용은 규칙 쪽이 준 목록을 순서대로 그린다.
class SheetPanel extends StatefulWidget {
  const SheetPanel({super.key, required this.data});

  final Json data;

  @override
  State<SheetPanel> createState() => _SheetPanelState();
}

class _SheetPanelState extends State<SheetPanel> {
  final _free = TextEditingController();

  @override
  void dispose() {
    _free.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), items = (widget.data['b'] as List).cast<Json>();
    void send(String id, [Object? v]) => app.tap('s:$id', v);
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .82, maxWidth: 560),
      child: Container(
        decoration: const BoxDecoration(color: Tone.paper, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 14, 8),
            child: Row(children: [
              Expanded(child: Kt(widget.data['t'] as String, style: ink(21, w: FontWeight.w900))),
              Press(
                onTap: () => app.tap('x'),
                pad: const EdgeInsets.all(10),
                radius: 14,
                depth: 2,
                label: '닫기',
                child: const Ic('x', size: 22),
              ),
            ]),
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(18, 4, 18, 18 + MediaQuery.viewPaddingOf(context).bottom),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final b in items)
                    Padding(padding: const EdgeInsets.only(bottom: 10), child: _block(context, b, send)),
                ],
              ),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _block(BuildContext context, Json b, void Function(String, [Object?]) send) {
    String s(String k) => '${b[k] ?? ''}';
    switch (b['k']) {
      case 'p':
        return Kt(s('t'), style: b['m'] == 1 ? ink(14, w: FontWeight.w500, c: Tone.gray) : ink(16, w: FontWeight.w500));
      case 'h':
        return Padding(padding: const EdgeInsets.only(top: 6), child: Kt(s('t'), style: ink(16, w: FontWeight.w900)));
      case 'q':
        return Kt(s('t'), style: ink(18));
      case 'fb':
        final (bg, fg) = switch (s('c')) {
          'b' => (const Color(0xffffe4de), const Color(0xffa32210)),
          'y' => (const Color(0xfffff0c7), const Color(0xff6d4a00)),
          'g' => (const Color(0xffd9f3e6), const Color(0xff0b5f40)),
          _ => (const Color(0xffe2eaff), const Color(0xff1c3f9e)),
        };
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
          child: Kt(s('t'), style: ink(16, c: fg)),
        );
      case 'steps':
        return Row(children: [
          for (var i = 0; i < (b['n'] as int); i++)
            Expanded(
              child: Container(
                height: 9,
                margin: const EdgeInsets.symmetric(horizontal: 3),
                decoration: BoxDecoration(color: i <= (b['i'] as int) ? Tone.blue : Tone.line, borderRadius: BorderRadius.circular(9)),
              ),
            ),
        ]);
      case 'opt':
        final on = b['on'] == true, col = b['col'] == null ? null : hex(s('col'));
        return Press(
          onTap: b['dis'] == true ? null : () => send(s('id'), b['v']),
          color: on ? const Color(0xffe2eaff) : Colors.white,
          border: on ? Tone.blue : Tone.line,
          label: s('t'),
          child: Row(children: [
            if (b['ic'] != null) ...[
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(color: col ?? Tone.navy, borderRadius: BorderRadius.circular(12)),
                alignment: Alignment.center,
                child: Ic(s('ic'), color: Colors.white),
              ),
              const SizedBox(width: 12),
            ],
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Kt(s('t'), style: ink(17, h: 1.35)),
                if (s('s').isNotEmpty) Kt(s('s'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
              ]),
            ),
          ]),
        );
      case 'btn':
        return Btn(s('t'), style: s('st'), icon: b['ic'] as String?, onTap: b['dis'] == true ? null : () => send(s('id'), b['v']));
      case 'grid':
        final it = (b['items'] as List).cast<Json>();
        return LayoutBuilder(builder: (context, box) {
          final w = (box.maxWidth - 8) / 2;
          return Wrap(spacing: 8, runSpacing: 8, children: [
            for (final x in it)
              SizedBox(
                width: w,
                child: Press(
                  onTap: () => send(s('id'), x['v']),
                  pad: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                  radius: 13,
                  depth: 3,
                  color: x['on'] == true ? Tone.navy : x['done'] == true ? const Color(0xffe6f5ee) : Colors.white,
                  label: '${x['t']}',
                  child: Row(children: [
                    Expanded(child: Kt('${x['t']}', style: ink(15, c: x['on'] == true ? Colors.white : Tone.navy, h: 1.3))),
                    if (x['done'] == true) const Ic('check', size: 17, color: Tone.green),
                  ]),
                ),
              ),
          ]);
        });
      case 'seg':
        final it = (b['items'] as List).cast<Json>();
        return Container(
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(color: Tone.line, borderRadius: BorderRadius.circular(14)),
          child: Row(children: [
            for (final x in it)
              Expanded(
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => send(s('id'), x['v']),
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: x['on'] == true ? Colors.white : null, borderRadius: BorderRadius.circular(11)),
                    child: Kt('${x['t']}', style: ink(15, c: x['on'] == true ? Tone.navy : Tone.gray)),
                  ),
                ),
              ),
          ]),
        );
      case 'chat':
        final it = (b['items'] as List).cast<Json>();
        return Bubbles(items: it);
      case 'tbl':
        return Container(
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)),
          child: Column(children: [
            for (final (i, r) in (b['rows'] as List).cast<List>().indexed)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(border: i == 0 ? null : const Border(top: BorderSide(color: Tone.line))),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  SizedBox(width: 96, child: Kt('${r[0]}', style: ink(14, c: Tone.gray))),
                  Expanded(child: Kt('${r[1]}', style: ink(15, w: FontWeight.w500))),
                ]),
              ),
          ]),
        );
      case 'row':
        final c = switch (s('c')) { 'b' => Tone.red, 'g' => Tone.green, _ => Tone.navy };
        return Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Kt(s('t'), style: ink(15)),
                if (s('s').isNotEmpty) Kt(s('s'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
              ]),
            ),
            const SizedBox(width: 10),
            Flexible(child: Kt(s('r'), textAlign: TextAlign.right, style: ink(15, c: c))),
          ]),
        );
      case 'who':
        return Row(children: [
          const Face('pt', size: 54),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Kt(s('t'), style: ink(18, w: FontWeight.w900)),
              Kt(s('s'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
            ]),
          ),
        ]);
      case 'fact':
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Tone.navy, borderRadius: BorderRadius.circular(16)),
          child: Row(children: [
            Ic(s('ic'), size: 28, color: Tone.yellow),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Kt(s('s'), style: ink(13, c: const Color(0xffa9b3c9))),
                Kt(s('t'), style: ink(16, c: Colors.white)),
              ]),
            ),
          ]),
        );
      case 'bar':
        final w = (b['w'] as num).toDouble().clamp(.02, 1.0), c = w < .25 ? Tone.red : w < .45 ? Tone.yellow : Tone.green;
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [Expanded(child: Kt(s('t'), style: ink(15))), Kt(s('v'), style: ink(15, w: FontWeight.w900))]),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(9),
            child: LinearProgressIndicator(value: w, minHeight: 10, color: c, backgroundColor: Tone.line),
          ),
          if (s('s').isNotEmpty) Kt(s('s'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
        ]);
      case 'slider':
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Kt('${s('t')} ${s('v')} ${s('u')}', style: ink(17)),
          Slider(
            value: (b['v'] as num).toDouble(),
            min: (b['min'] as num).toDouble(),
            max: (b['max'] as num).toDouble(),
            divisions: (b['max'] as int) - (b['min'] as int),
            activeColor: Tone.blue,
            onChanged: (v) => send(s('id'), v.round()),
          ),
        ]);
      case 'dose':
        return Column(children: [
          Text.rich(TextSpan(children: [
            TextSpan(text: s('v'), style: const TextStyle(fontFamily: 'Galmuri', fontSize: 44, color: Tone.navy)),
            TextSpan(text: ko(' ${s('u')}'), style: ink(18, c: Tone.gray)),
          ])),
          if (s('t').isNotEmpty) Kt(s('t'), textAlign: TextAlign.center, style: ink(14, w: FontWeight.w500, c: Tone.gray)),
        ]);
      case 'pad':
        return LayoutBuilder(builder: (context, box) {
          final w = (box.maxWidth - 16) / 3;
          return Wrap(spacing: 8, runSpacing: 6, children: [
            for (final n in const ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '지움'])
              SizedBox(
                width: w,
                child: Press(
                  onTap: () => send('n', n),
                  pad: const EdgeInsets.symmetric(vertical: 9),
                  radius: 13,
                  depth: 3,
                  child: Center(child: Kt(n, style: ink(19))),
                ),
              ),
          ]);
        });
      case 'tap':
        return GestureDetector(
          onTapDown: (_) => send(s('id'), DateTime.now().millisecondsSinceEpoch),
          child: Container(
            height: 150,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: Tone.red, borderRadius: BorderRadius.circular(24)),
            child: Kt(s('t'), style: ink(20, c: Colors.white)),
          ),
        );
      case 'input':
        void go() {
          if (_free.text.trim().isEmpty) return;
          send(s('id'), _free.text);
          _free.clear();
        }
        return Row(children: [
          Expanded(
            child: TextField(
              controller: _free,
              maxLength: 80,
              style: ink(16, w: FontWeight.w500),
              onSubmitted: (_) => go(),
              decoration: InputDecoration(
                counterText: '',
                hintText: s('t'),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Tone.line, width: 2)),
              ),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(width: 82, child: Btn('묻기', style: 'dark', onTap: go)),
        ]);
      case 'ktas':
        final v = b['v'];
        const colors = [Color(0xff2f6bff), Color(0xffe2331a), Color(0xffd99000), Color(0xff2f9e5c), Color(0xff6b7385)];
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Kt(s('t'), style: ink(16, w: FontWeight.w900)),
            Kt(s('s'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
            const SizedBox(height: 10),
            Row(children: [
              for (final (i, x) in (b['items'] as List).cast<Json>().indexed)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: Press(
                      onTap: () => send(s('id'), x['v']),
                      pad: const EdgeInsets.symmetric(vertical: 8),
                      radius: 12,
                      depth: 3,
                      color: v == x['v'] ? colors[i] : Tone.paper,
                      label: '중증도 ${x['v']} ${x['t']}',
                      child: Column(children: [
                        Kt('${x['v']}', style: ink(20, w: FontWeight.w900, c: v == x['v'] ? Colors.white : colors[i], h: 1.2)),
                        FittedBox(child: Kt('${x['t']}', style: ink(13, c: v == x['v'] ? Colors.white : Tone.navy))),
                      ]),
                    ),
                  ),
                ),
            ]),
          ]),
        );
      case 'hosp':
        final c = switch (s('c')) { 'g' => Tone.green, 'y' => const Color(0xffb27700), 'b' => Tone.red, 'w' => Tone.blue, _ => Tone.gray };
        final on = b['on'] == true, here = b['here'] == true;
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: on ? Tone.blue : Tone.line, width: on ? 3 : 2),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [Expanded(child: Kt(s('n'), style: ink(18, w: FontWeight.w900))), Kt(s('m'), style: ink(17, c: Tone.blue))]),
            Kt(s('tags'), style: ink(14, w: FontWeight.w500, c: Tone.gray)),
            const SizedBox(height: 6),
            Row(children: [
              Container(width: 10, height: 10, decoration: BoxDecoration(color: c, shape: BoxShape.circle)),
              const SizedBox(width: 7),
              Kt(s('st'), style: ink(15, c: c)),
              const SizedBox(width: 8),
              Kt(s('by'), style: ink(13, w: FontWeight.w500, c: Tone.gray)),
            ]),
            if (s('say').isNotEmpty) Kt('“${s('say')}”', style: ink(15, w: FontWeight.w500)),
            if (!here) ...[
              const SizedBox(height: 10),
              Row(children: [
                Expanded(child: Btn(b['asked'] == true ? '다시 묻기' : '전화로 묻기', style: '', onTap: b['busy'] == true ? null : () => send('c', b['v']))),
                const SizedBox(width: 8),
                Expanded(child: Btn(on ? '정한 병원' : '이 병원으로', onTap: on ? null : () => send('g', b['v']))),
              ]),
            ],
          ]),
        );
    }
    return const SizedBox.shrink();
  }
}

class Bubbles extends StatelessWidget {
  const Bubbles({super.key, required this.items, this.faces = false});

  final List<Json> items;
  final bool faces;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (final m in items)
          Builder(builder: (context) {
            final me = m['w'] == 'me' || m['w'] == 'd', nv = m['w'] == 'nv';
            final bubble = Container(
              constraints: const BoxConstraints(maxWidth: 270),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
              decoration: BoxDecoration(
                color: me ? Tone.blue : nv ? const Color(0xffe7eaf2) : Colors.white,
                borderRadius: BorderRadius.circular(17).copyWith(
                  bottomRight: me ? const Radius.circular(4) : null,
                  bottomLeft: me ? null : const Radius.circular(4),
                ),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if ('${m['n'] ?? ''}'.isNotEmpty)
                  Kt('${m['n']}', style: ink(12, c: me ? const Color(0xffcddaff) : Tone.gray)),
                Kt('${m['t']}', style: ink(16, w: FontWeight.w500, c: me ? Colors.white : Tone.navy)),
              ]),
            );
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                mainAxisAlignment: me ? MainAxisAlignment.end : MainAxisAlignment.start,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (faces && !me) ...[Face('${m['w']}', size: 38), const SizedBox(width: 8)],
                  Flexible(child: bubble),
                ],
              ),
            );
          }),
      ]);
}
