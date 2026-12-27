import 'package:flutter/material.dart';

import '../engine/engine.dart';
import '../scene.dart';
import 'kit.dart';

/// 임무 실패
class FailPage extends StatelessWidget {
  const FailPage({super.key, required this.data, required this.art, required this.again, this.mission = false});

  final Json data;
  final PixelArt art;
  final VoidCallback again;

  /// 이용자가 만든 임무인지
  final bool mission;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), im = art.images[data['art']], errs = (data['errs'] as List).cast<Json>();
    Widget tip(String h, String t, Color bg) => Container(
          margin: const EdgeInsets.only(top: 10),
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(17)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Kt(h, style: ink(14, w: FontWeight.w900)),
            Kt(t, style: ink(16, w: FontWeight.w500)),
          ]),
        );
    return ColoredBox(
      color: Tone.night,
      child: ListView(padding: EdgeInsets.zero, children: [
        SizedBox(
          height: 330,
          child: Stack(fit: StackFit.expand, children: [
            if (im != null) RawImage(image: im, fit: BoxFit.cover, filterQuality: FilterQuality.none, alignment: Alignment.bottomCenter),
            const DecoratedBox(
              decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Colors.transparent, Tone.night])),
            ),
            Align(
              alignment: Alignment.bottomCenter,
              child: Kt(data['dead'] == true ? '환자 사망' : '임무 실패', style: const TextStyle(fontFamily: 'Galmuri', fontSize: 46, color: Tone.red)),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 30),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Kt('${data['t']}', style: ink(23, w: FontWeight.w900, c: Colors.white)),
            Kt('${data['x']}', style: ink(16, w: FontWeight.w500, c: const Color(0xffd5dae6))),
            tip('왜 이렇게 됐을까', '${data['why']}', Colors.white),
            tip('다음에는', '${data['tip']}', Tone.yellow),
            for (final e in errs) tip('${e['t']}', '${e['s']}', const Color(0xffe7eaf2)),
            const SizedBox(height: 16),
            Btn('바로 다시 출동', onTap: again),
            const SizedBox(height: 8),
            Btn(mission ? '임무 화면으로' : '처음으로', style: '', onTap: () => app.tap('home')),
            const SizedBox(height: 10),
            Kt(mission ? '${data['time']} 경과.' : '${data['time']} 경과. 실패에는 경험치가 없습니다.', style: ink(14, w: FontWeight.w500, c: const Color(0xffa9b3c9))),
          ]),
        ),
      ]),
    );
  }
}

/// 돌아보기
class EndPage extends StatelessWidget {
  const EndPage({super.key, required this.data, required this.again, this.mission = false});

  final Json data;
  final VoidCallback again;

  /// 이용자가 만든 임무인지
  final bool mission;

  @override
  Widget build(BuildContext context) {
    final app = App.of(context), d = data, g = '${d['g']}', gap = d['gap'] as List?;
    final top = switch (g) { 'S' || 'A' => const Color(0xff0f7a55), 'B' => Tone.blue, _ => const Color(0xff8a3b12) };
    List<Json> of(String k) => (d[k] as List).cast<Json>();
    return ColoredBox(
      color: Tone.paper,
      child: ListView(padding: EdgeInsets.zero, children: [
        Container(
          color: top,
          padding: EdgeInsets.fromLTRB(20, 26 + MediaQuery.viewPaddingOf(context).top, 20, 22),
          child: Column(children: [
            Kt(g, style: const TextStyle(fontFamily: 'Galmuri', fontSize: 92, height: 1.05, color: Colors.white)),
            Kt('${d['title']}', style: ink(24, w: FontWeight.w900, c: Colors.white)),
            Kt('${d['pct']}점 · 현장 ${d['scene']} · 전체 ${d['total']}', style: ink(16, c: const Color(0xddffffff))),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(13),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
              child: Kt((d['st'] as List).join('\n'), textAlign: TextAlign.center, style: ink(16)),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 30),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            _card('이번 사례의 핵심', [Kt('${d['teach']}', style: ink(16, w: FontWeight.w500)), const SizedBox(height: 6), Kt('학습목표: ${d['goal']}', style: ink(15))]),
            _card('환자에게 일어난 일', [
              for (final o in of('out')) Kt('${o['t']}', style: ink(17, c: o['k'] == 'dead' ? Tone.red : Tone.navy)),
              Kt('병원에서의 결과는 인계할 때 상태로 계산한 교육용 결과입니다. 실제 환자의 예후를 예측하지 않습니다.', style: ink(14, w: FontWeight.w500, c: Tone.gray)),
            ]),
            if (gap != null)
              _card('신고 전화와 현장', [
                Kt('신고 내용', style: ink(13, c: Tone.gray)),
                Kt('${gap[0]}', style: ink(15)),
                const SizedBox(height: 6),
                Kt('실제', style: ink(13, c: Tone.gray)),
                Kt('${gap[1]}', style: ink(15)),
                const SizedBox(height: 6),
                for (final x in of('call')) _item(x['ok'] == true, '${x['t']}', '${x['s']}'),
              ]),
            _card('영역별 점수', [
              for (final x in of('dom'))
                Padding(
                  padding: const EdgeInsets.only(bottom: 9),
                  child: Row(children: [
                    SizedBox(width: 62, child: Kt('${x['n']}', style: ink(15))),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(9),
                        child: LinearProgressIndicator(value: (x['v'] as num).toDouble(), minHeight: 13, color: Tone.blue, backgroundColor: Tone.line),
                      ),
                    ),
                    SizedBox(width: 52, child: Kt('${((x['v'] as num) * 100).round()}%', textAlign: TextAlign.right, style: ink(15))),
                  ]),
                ),
              if ((d['pen'] as num) > 0) Kt('안전, 판단, 술기 오류로 ${d['pen']}점을 뺐습니다.', style: ink(14, w: FontWeight.w500, c: Tone.gray)),
            ]),
            if (of('errs').isNotEmpty) _card('환자에게 위험했던 판단', [for (final x in of('errs')) _item(false, '${x['t']}', '${x['s']}')]),
            if (of('miss').isNotEmpty) _card('놓친 것', [for (final x in of('miss')) _item(false, '${x['t']}', '${x['s']}')]),
            _card('잘한 것', [for (final x in of('good')) _item(true, '${x['t']}', '${x['s']}')]),
            _card('활력징후 변화', [
              Kt('측정하지 않은 구간을 포함한 실제 값입니다. 점선은 약물 투여 시점입니다.', style: ink(14, w: FontWeight.w500, c: Tone.gray)),
              for (final (i, n, lo, hi) in const [(1, '맥박 (회/분)', 0.0, 200.0), (2, '수축기 혈압 (mmHg)', 0.0, 200.0), (3, '산소포화도 (%)', 30.0, 100.0)])
                _Trend(name: n, col: i, lo: lo, hi: hi, rows: (d['trend'] as List).cast<List>(), meds: (d['meds'] as List).cast<num>()),
            ]),
            if (of('tech').isNotEmpty) _card('술기 복습', [for (final x in of('tech')) _item(false, '${x['t']}', '${x['s']}')]),
            _card('지나온 시간', [
              for (final x in of('marks'))
                Padding(
                  padding: const EdgeInsets.only(bottom: 5),
                  child: Row(children: [Expanded(child: Kt('${x['n']}', style: ink(15, w: FontWeight.w500))), Kt('${x['t']}', style: ink(15))]),
                ),
            ]),
            if (mission) Kt('이용자가 만든 임무라서 내용과 채점 기준을 전문가가 검토하지 않았습니다.', style: ink(14, w: FontWeight.w500, c: Tone.gray)) else Kt('근거: ${(d['refs'] as List).join(' / ')}', style: ink(13, w: FontWeight.w500, c: Tone.gray)),
            const SizedBox(height: 14),
            Btn('다시 출동', onTap: again),
            const SizedBox(height: 8),
            Btn(mission ? '임무 화면으로' : '처음으로', style: '', onTap: () => app.tap('home')),
          ]),
        ),
      ]),
    );
  }

  Widget _card(String h, List<Widget> body) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Kt(h, style: ink(19, w: FontWeight.w900)), const SizedBox(height: 9), ...body]),
      );

  Widget _item(bool ok, String t, String s) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(padding: const EdgeInsets.only(top: 2), child: Ic(ok ? 'check' : 'x', size: 20, color: ok ? Tone.green : Tone.red)),
          const SizedBox(width: 9),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Kt(t, style: ink(16)), Kt(s, style: ink(14, w: FontWeight.w500, c: Tone.gray))]),
          ),
        ]),
      );
}

class _Trend extends StatelessWidget {
  const _Trend({required this.name, required this.col, required this.lo, required this.hi, required this.rows, required this.meds});

  final String name;
  final int col;
  final double lo, hi;
  final List<List> rows;
  final List<num> meds;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Kt(name, style: ink(15))),
            if (rows.isNotEmpty) Kt('${rows.first[col]}에서 ${rows.last[col]}', style: ink(14, c: Tone.gray)),
          ]),
          const SizedBox(height: 4),
          SizedBox(height: 96, child: CustomPaint(painter: _TrendPainter(this))),
        ]),
      );
}

class _TrendPainter extends CustomPainter {
  _TrendPainter(this.t);
  final _Trend t;

  @override
  void paint(Canvas canvas, Size size) {
    if (t.rows.length < 2) return;
    const left = 30.0;
    final grid = Paint()..color = Tone.line;
    double y(num v) => size.height - 6 - (v.toDouble().clamp(t.lo, t.hi) - t.lo) / (t.hi - t.lo) * (size.height - 12);
    final t0 = t.rows.first[0] as num, span = (t.rows.last[0] as num) - t0;
    double x(num v) => left + (v - t0) / (span == 0 ? 1 : span) * (size.width - left - 4);
    for (final v in [t.lo, (t.lo + t.hi) / 2, t.hi]) {
      canvas.drawLine(Offset(left, y(v)), Offset(size.width, y(v)), grid);
      final tp = TextPainter(text: TextSpan(text: ko('${v.round()}'), style: ink(11, w: FontWeight.w500, c: Tone.gray)), textDirection: TextDirection.ltr)..layout();
      tp.paint(canvas, Offset(left - 5 - tp.width, y(v) - tp.height / 2));
    }
    final dash = Paint()..color = const Color(0xff8b8f94);
    for (final m in meds) {
      for (var i = 0.0; i < size.height; i += 6) {
        canvas.drawLine(Offset(x(m), i), Offset(x(m), i + 3), dash);
      }
    }
    final p = Path();
    for (final (i, r) in t.rows.indexed) {
      final o = Offset(x(r[0] as num), y(r[t.col] as num));
      i == 0 ? p.moveTo(o.dx, o.dy) : p.lineTo(o.dx, o.dy);
    }
    canvas.drawPath(p, Paint()
      ..color = Tone.blue
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeJoin = StrokeJoin.round);
  }

  List<num> get meds => t.meds;

  @override
  bool shouldRepaint(_TrendPainter old) => true;
}
