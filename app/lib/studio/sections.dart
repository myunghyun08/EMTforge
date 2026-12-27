import 'dart:async';

import 'package:flutter/material.dart';

import '../engine/engine.dart';
import '../ui/kit.dart';
import 'fields.dart';
import 'store.dart';

/// 아홉 칸 가운데 하나
class SectionPage extends StatefulWidget {
  const SectionPage(this.s, this.doc, this.k, this.name, this.changed, {super.key});

  final Studio s;
  final Json doc;
  final String k, name;
  final VoidCallback changed;

  @override
  State<SectionPage> createState() => _SectionPageState();
}

class _SectionPageState extends State<SectionPage> {
  Studio get s => widget.s;
  Json get d => widget.doc;
  Json get p => (d['pts'] as List).first as Json;
  Json get site => d['site'] as Json;
  Json get call => d['call'] as Json;
  Json get by => d['by'] as Json;
  Json? _watch;
  Timer? _later;
  String _region = 'chest';

  @override
  void initState() {
    super.initState();
    if (_live) _look();
  }

  @override
  void dispose() {
    _later?.cancel();
    super.dispose();
  }

  bool get _live => widget.k == 'pt' || widget.k == 'ev';
  void _look() => _watch = s.engine.checkMission(d)['watch'] as Json;

  /// 글자만 바뀐 때. 화면을 다시 그리면 쓰던 칸이 흔들리므로 저장만 한다.
  void typed() => widget.changed();
  void set(VoidCallback f) {
    setState(f);
    widget.changed();
    if (!_live) return;
    _later?.cancel();
    _later = Timer(const Duration(milliseconds: 160), () => mounted ? setState(_look) : null);
  }

  Widget text(String label, Json m, String k, int max, {int lines = 1, String? hint}) =>
      TextBox(label, m, k, key: ValueKey((identityHashCode(m), k)), max: max, lines: lines, hint: hint, onChanged: typed);
  Widget pick(String label, Map<String, String> items, Json m, String k) => Chips(items, (v) => m[k] == v, (v) => set(() => m[k] = v), label: label);
  Widget many(String? label, Map<String, String> items, Json m, String k, {int max = 99, bool one = false}) => Chips(
    items,
    (v) => (m[k] as List).contains(v),
    (v) => set(() {
      final l = m[k] as List;
      if (l.contains(v)) {
        if (!one || l.length > 1) l.remove(v);
      } else if (l.length < max) {
        l.add(v);
      }
    }),
    label: label,
  );
  Map<String, String> same(List l) => {for (final x in l) '$x': '$x'};

  @override
  Widget build(BuildContext context) => StudioFrame(
    title: widget.name,
    top: switch (widget.k) {
      'site' || 'who' => MissionPic.doc(s.art, d, height: 178),
      'pt' => _vitals(),
      _ => null,
    },
    children: switch (widget.k) {
      'info' => _info(),
      'site' => _site(),
      'call' => _call(),
      'who' => _who(),
      'pt' => _symptoms(),
      'people' => _people(),
      'ev' => _events(),
      'hosp' => _hosp(),
      _ => _score(),
    },
  );

  /* ---------- 기본 정보 ---------- */
  List<Widget> _info() {
    final f = d['info'] as Json, t = '${f['time']}'.split(':').map(int.parse).toList();
    return [
      Panel('임무 소개', [
        text('임무 이름', f, 'title', 24, hint: '예: 아침밥을 거른 할아버지'),
        text('신고 내용', f, 'dispatch', 140, lines: 4, hint: '예: 71세 남성, 아침부터 말이 이상하고 화를 냄'),
        text('장소 이름', f, 'place', 24, hint: '예: 아파트 거실'),
        SlideRow(
          '출동 시각',
          value: t[0] * 60 + t[1],
          lo: 0,
          hi: 1425,
          step: 15,
          set: (v) => set(() => f['time'] = '${(v ~/ 60).toString().padLeft(2, '0')}:${(v % 60).round().toString().padLeft(2, '0')}'),
          say: (_) => '${f['time']}',
        ),
      ]),
      Panel('분류', [pick('종류', same(s.list['cat'] as List), f, 'cat'), pick('난이도', same(s.list['lv'] as List), f, 'lv')]),
      Panel('배우는 것', note: '임무가 끝난 뒤 결과 화면에 나옵니다.', [text('이 임무의 핵심', f, 'teach', 300, lines: 6, hint: '예: 의식이 이상하면 혈당부터 잽니다.'), text('학습 목표', f, 'goal', 80, lines: 2)]),
    ];
  }

  /* ---------- 장소 ---------- */
  List<Widget> _site() => [
    Panel('배경', [
      _grid([
        for (final e in s.names('bg').entries)
          PicTile(art: s.art, src: 'bg/${e.key}', crop: const Rect.fromLTWH(20, 50, 160, 150), label: e.value, on: site['bg'] == e.key, tap: () => set(() => site['bg'] = e.key)),
      ]),
      Toggle('배경에 놓인 물건도 그리기', site['props'] == true, (v) => set(() => site['props'] = v)),
    ]),
    Panel('현장 조건', note: '게임에서 행동에 걸리는 시간과 성공 확률이 달라집니다.', [
      Toggle('어둡습니다', site['dark'] == true, (v) => set(() => site['dark'] = v), note: '불을 비추기 전에는 잘 보이지 않습니다'),
      Toggle('지붕이 없는 바깥입니다', site['out'] == true, (v) => set(() => site['out'] = v), note: '비와 눈을 그대로 맞습니다'),
      Toggle('비좁습니다', site['tight'] == true, (v) => set(() => site['tight'] = v), note: '자리를 넓혀야 압박과 환기가 잘됩니다'),
      Toggle('시끄럽습니다', site['noise'] == true, (v) => set(() => site['noise'] = v), note: '호흡음을 듣기 어렵습니다'),
      Toggle('춥습니다', site['cold'] == true, (v) => set(() => site['cold'] = v), note: '체온이 빨리 떨어집니다'),
      pick('나가는 길', s.names('way'), site, 'way'),
      many('날씨 (고른 것 가운데 하나가 나옵니다)', s.names('wx'), site, 'wx', one: true),
    ]),
    Panel('현장 위험', note: '확인하지 않고 들어가면 임무가 실패합니다.', [
      pick('어떤 위험이 있나요?', s.names('hz'), site, 'hz'),
      text('도착했을 때 상황', site, 'q', 90, lines: 3, hint: '예: 환자가 손을 휘두르고 옆에 과도가 있습니다.'),
      text('안전한 선택', site, 'good', 60, lines: 2),
      text('위험한 선택', site, 'bad', 60, lines: 2),
      text('위험한 까닭', site, 'why', 140, lines: 3),
    ]),
    Panel('현장에 남은 단서', [text('', site, 'saw', 140, lines: 4, hint: '예: 식탁에 손대지 않은 아침밥과 인슐린 펜이 있습니다.')]),
  ];

  Widget _grid(List<Widget> c, {double ratio = .92}) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: GridView.extent(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      maxCrossAxisExtent: 118,
      childAspectRatio: ratio,
      mainAxisSpacing: 8,
      crossAxisSpacing: 8,
      children: c,
    ),
  );

  /* ---------- 신고 전화 ---------- */
  Widget _face(String label, String k) => PickRow(label, _faceName('${call[k]}'), () async {
    final v = await pickFace(context, s);
    if (v != null) set(() => call[k] = v);
  }, face: '${call[k]}');
  String _faceName(String v) => '${(s.list['face'] as List).cast<Json>().firstWhere((f) => f['v'] == v, orElse: () => {'t': ''})['t']}';

  List<Widget> _call() => [
    Panel('전화한 사람', [text('환자와의 관계', call, 'who', 12, hint: '예: 아내'), _face('얼굴', 'face'), text('옆에 있던 사람', call, 'near', 12, hint: '예: 아파트 경비원'), _face('얼굴', 'nface')]),
    Panel('신고 전화', note: '상황실의 첫인사와 끝인사는 게임이 붙여 줍니다.', [
      Rows(
        items: call['talk'] as List,
        max: 10,
        add: '말 넣기',
        changed: () => set(() {}),
        make: () => {'w': (call['talk'] as List).isNotEmpty && ((call['talk'] as List).last as Json)['w'] == 'c' ? 'd' : 'c', 't': ''},
        name: (x, _) => x['w'] == 'd' ? '상황실' : '신고자',
        build1: (x, _) => [
          pick('', {'d': '상황실', 'c': '신고자'}, x, 'w'),
          text('', x, 't', 90, lines: 3),
        ],
      ),
    ]),
    Panel('출동하면서 물어볼 것', note: '앓던 병, 먹는 약, 알레르기 질문은 대화에 적은 답으로 저절로 들어갑니다.', [
      Rows(
        items: call['q'] as List,
        max: 8,
        add: '질문 넣기',
        changed: () => set(() {}),
        make: () => {'w': 'c', 'q': '', 'a': ''},
        build1: (x, _) => [
          pick('누구에게', {'c': '신고자', 'n': '옆 사람'}, x, 'w'),
          text('질문', x, 'q', 50, lines: 2),
          text('대답', x, 'a', 90, lines: 3),
        ],
      ),
    ]),
    Panel('전화로 알려 줄 것', note: '맞는 안내와 틀린 안내를 섞어 주세요. 환자의 처음 상태가 달라집니다.', [
      Rows(
        items: call['tell'] as List,
        max: 6,
        add: '안내 넣기',
        changed: () => set(() {}),
        make: () => {'ok': true, 't': '', 'r': '', 'why': '', 'fx': 'none'},
        name: (x, _) => x['ok'] == true ? '맞는 안내' : '틀린 안내',
        build1: (x, _) => [
          Toggle('맞는 안내입니다', x['ok'] == true, (v) => set(() => x['ok'] = v)),
          text('안내', x, 't', 60, lines: 2),
          text('신고자의 대답', x, 'r', 80, lines: 2),
          pick('환자에게 생기는 일', s.names('tell'), x, 'fx'),
          text('까닭', x, 'why', 120, lines: 3),
        ],
      ),
    ]),
    Panel('출동 준비', [
      SlideRow('도착까지', value: call['eta'] as num, lo: 1, hi: 15, step: 1, unit: '분', set: (v) => set(() => call['eta'] = v)),
      many('챙겨야 할 가방 (중요한 것부터)', {for (final e in s.sub('kit').entries) e.key: '${(e.value as Json)['t']}'}, call, 'kit', max: s.list['kitMax'] as int, one: true),
    ]),
    Panel('신고와 실제', note: '결과 화면에서 신고 내용과 실제 상황을 견줘 보여 줍니다.', [text('신고한 사람의 생각', call, 'said', 80, lines: 2, hint: '예: 뇌졸중 같다'), text('실제로는', call, 'real', 160, lines: 4, hint: '예: 저혈당이었습니다.')]),
  ];

  /* ---------- 환자 ---------- */
  List<Widget> _who() {
    final b = p['base'] as Json, pics = (s.list['pics'] as List).cast<Json>(), now = pics.firstWhere((x) => x['v'] == p['pic']), kid = now['kid'] == 1;
    return [
      Panel('생김새', [
        _grid(ratio: .8, [
          for (final x in pics)
            PicTile(
              art: s.art,
              src: 'sit/${x['v']}',
              crop: const Rect.fromLTWH(8, 0, 60, 66),
              label: '${x['age']}세 ${x['sex'] == 'M' ? '남' : '여'}',
              on: x['v'] == p['pic'],
              tap: () => set(() {
                p['pic'] = x['v'];
                p['age'] = x['age'];
                p['sex'] = x['sex'];
                p['wt'] = x['kid'] == 1 ? (x['age'] as num) * 2 + 9 : (x['sex'] == 'M' ? 72 : 57);
                if ((x['kid'] == 1) != kid) p['base'] = x['kid'] == 1 ? {'hr': 105, 'sbp': 98, 'rr': 22, 'spo2': 98} : {'hr': 75, 'sbp': 125, 'rr': 15, 'spo2': 98};
              }),
            ),
        ]),
      ]),
      Panel('환자 정보', note: '실제 사람의 이름은 쓰지 않습니다. 성만 적으면 "${p['sur']}○○"로 보입니다.', [
        text('성', p, 'sur', 2),
        SlideRow('나이', value: p['age'] as num, lo: kid ? 1 : 14, hi: kid ? 13 : 99, step: 1, unit: '세', set: (v) => set(() => p['age'] = v)),
        SlideRow('몸무게', value: p['wt'] as num, lo: kid ? 6 : 35, hi: kid ? 60 : 150, step: 1, unit: 'kg', set: (v) => set(() => p['wt'] = v)),
        pick('도착했을 때 자세', s.names('pos'), p, 'posture'),
        pick('이 환자에게 가장 좋은 자세', s.names('pos'), p, 'best'),
      ]),
      Panel('아프기 전 평소 값', note: '지금 값은 여기에 증상을 더해 게임이 계산합니다.', [
        for (final e in s.sub('base').entries)
          SlideRow(
            '${(e.value as List)[0]}',
            value: b[e.key] as num,
            lo: kid && e.key == 'sbp' ? 70 : (e.value as List)[2] as num,
            hi: (e.value as List)[3] as num,
            step: 1,
            unit: ' ${(e.value as List)[1]}',
            set: (v) => set(() => b[e.key] = v),
          ),
      ]),
      Panel('환자의 특징', [many(null, s.names('flag'), p, 'flags'), if ((p['flags'] as List).contains('stroke')) text('뇌졸중 선별에서 보이는 모습', p, 'stroke', 90, lines: 3, hint: '예: 왼쪽 입꼬리가 처지고 왼팔이 바로 떨어집니다.')]),
    ];
  }

  /* ---------- 증상 ---------- */
  Widget _vitals() {
    final w = _watch!, r = (w['R'] as List).cast<Json>(), ar = (w['ar'] as num).toInt();
    if (r.isEmpty) return const SizedBox();
    Widget cell(String t, {bool h = false, bool bad = false}) => Expanded(
      child: Kt(
        t,
        textAlign: TextAlign.center,
        maxLines: 1,
        style: ink(h ? 13 : 15, w: h ? FontWeight.w700 : FontWeight.w900, c: h ? const Color(0xffa9b3c9) : (bad ? const Color(0xffff8a75) : Colors.white), h: 1.45),
      ),
    );
    final rows = [
      for (final t in const [0, 3, 6, 10]) (t, r[t]),
    ];
    return Container(
      color: Tone.navy,
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: Column(
        children: [
          Row(children: [cell('손대지 않으면', h: true), cell('의식', h: true), cell('맥박', h: true), cell('혈압', h: true), cell('호흡', h: true), cell('산소', h: true)]),
          for (final (t, x) in rows)
            Row(
              children: [
                cell(t == 0 ? '도착' : '$t분 뒤', h: true),
                cell(const {'A': '명료', 'V': '부르면', 'P': '통증에', 'U': '없음', 'X': '심정지'}['${x['av']}'] ?? '', bad: x['av'] != 'A'),
                cell(x['av'] == 'X' ? '-' : '${x['hr']}', bad: (x['hr'] as num) > 120 || (x['hr'] as num) < 50),
                cell(x['av'] == 'X' ? '-' : '${x['sbp']}', bad: (x['sbp'] as num) < 90),
                cell(x['av'] == 'X' ? '-' : '${x['rr']}', bad: (x['rr'] as num) > 28 || (x['rr'] as num) < 10),
                cell(x['av'] == 'X' ? '-' : '${x['spo2']}%', bad: (x['spo2'] as num) < 92),
              ],
            ),
          if (ar > 1)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Kt('${ar ~/ 60}분 ${ar % 60}초에 심정지가 옵니다', style: ink(14, c: Tone.yellow)),
            ),
        ],
      ),
    );
  }

  List<Widget> _symptoms() {
    final c = p['c'] as Json, cause = s.sub('cause'), ar = p['arrest'] as Json, bleed = s.sub('bleed'), at = '${p['bleedAt']}', exam = p['exam'] as Json;
    Widget slide(String k) {
      final m = cause[k] as List, v = (c[k] ?? m[4]) as num;
      if (k == 'seiz') return Toggle('경련', v == 1, (x) => set(() => x ? c[k] = 1 : c.remove(k)), note: '${m[6]}');
      if (k == 'fb') return Toggle('목이 완전히 막힘', v > 50, (x) => set(() => x ? c[k] = 100 : c.remove(k)), note: '이물을 빼내야 숨을 쉽니다');
      return SlideRow(
        '${m[0]}',
        value: v,
        lo: m[2] as num,
        hi: m[3] as num,
        step: m[5] as num,
        unit: m[1] == '%' ? '%' : ' ${m[1]}',
        normal: m[4] as num,
        note: '${m[6]}',
        set: (x) => set(() => x == m[4] ? c.remove(k) : c[k] = x),
      );
    }

    final find = exam[_region] as Json? ?? {'t': '', 'f': <Object?>[], 're': ''};
    return [
      Panel('심정지', [
        Toggle('도착했을 때 심정지', ar['on'] == true, (v) => set(() => ar['on'] = v)),
        if (ar['on'] == true) ...[
          pick('리듬', s.names('rhythm'), ar, 'rhythm'),
          SlideRow('압박 없이 지난 시간', value: ar['noflow'] as num, lo: 20, hi: 600, step: 10, unit: '초', set: (v) => set(() => ar['noflow'] = v)),
          text('원인', ar, 'cause', 20, hint: '예: 심근경색 의심'),
        ],
      ]),
      Panel('출혈', [
        Chips(
          {for (final e in bleed.entries) e.key: '${(e.value as Json)['t']}'},
          (v) => at == v,
          (v) => set(() {
            p['bleedAt'] = v;
            if (v == 'none') {
              c.remove('bleedExt');
            } else {
              c['bleedExt'] ??= 100;
            }
          }),
          label: '피가 나는 곳',
        ),
        if (at != 'none') slide('bleedExt'),
        if (at != 'none' && (bleed[at] as Json)['limb'] == 1) Toggle('동맥에서 뿜어져 나옴', p['spurt'] == true, (v) => set(() => p['spurt'] = v)),
      ]),
      for (final g in const ['순환', '호흡', '의식', '그 밖'])
        Panel(g, [
          for (final e in cause.entries)
            if ((e.value as List)[7] == g && e.key != 'bleedExt') slide(e.key),
        ]),
      Panel('몸을 살피면 보이는 것', note: '적지 않은 부위는 정상으로 나옵니다.', [
        Chips({for (final e in s.names('exam').entries) e.key: exam.containsKey(e.key) ? '${e.value} (있음)' : e.value}, (v) => _region == v, (v) => setState(() => _region = v)),
        TextBox(
          '${s.names('exam')[_region]}에서 보이는 것',
          find,
          't',
          key: ValueKey('ex$_region'),
          max: 120,
          lines: 4,
          onChanged: () {
            _keep(exam, find);
            typed();
          },
        ),
        TextBox(
          '눌렀을 때 환자의 말',
          find,
          're',
          key: ValueKey('re$_region'),
          max: 60,
          onChanged: () {
            _keep(exam, find);
            typed();
          },
        ),
        Chips(
          s.names('find'),
          (v) => (find['f'] as List).contains(v),
          (v) => set(() {
            final l = (find['f'] as List).toList();
            l.contains(v) ? l.remove(v) : (l.length < 3 ? l.add(v) : null);
            find['f'] = l;
            _keep(exam, find);
          }),
          label: '소견 (처치 조건과 인계에 쓰입니다)',
        ),
      ]),
      Panel('그 밖의 소견', [
        text('옷을 열면 보이는 것', p, 'hide', 120, lines: 3),
        text('동공', p, 'pupil', 50, hint: '양쪽 3 mm, 빛 반사 정상'),
        text('피부', p, 'skin', 40, hint: '비워 두면 상태에 맞게 나옵니다'),
        pick('12유도 심전도', s.names('ecg'), p, 'ecg'),
      ]),
    ];
  }

  void _keep(Json exam, Json f) => '${f['t']}'.isEmpty && (f['f'] as List).isEmpty && '${f['re'] ?? ''}'.isEmpty ? exam.remove(_region) : exam[_region] = f;

  /* ---------- 사람과 대화 ---------- */
  List<Widget> _people() {
    final ask = s.sub('ask'), h = p['hist'] as Json, say = p['say'] as Json, bh = by['hist'] as Json, pde = (p['flags'] as List).contains('pde5'), lkw = (p['flags'] as List).contains('stroke');
    Iterable<MapEntry<String, dynamic>> qs() => ask.entries.where((e) => (e.key != 'pde5' || pde) && (e.key != 'lkw' || lkw));
    final idle = (p['idle'] as List);
    return [
      if ((p['arrest'] as Json)['on'] != true)
        Panel('환자의 대답', note: '비워 둔 질문에는 "잘 모르겠어요"라고 답합니다. *로 시작하면 말 대신 행동으로 나옵니다.', [for (final e in qs()) text('${(e.value as Json)['q']}', h, e.key, 110, lines: 3)]),
      if ((p['arrest'] as Json)['on'] != true)
        Panel('환자의 첫마디', [
          text('의식이 또렷할 때', say, 'A', 60, lines: 2),
          text('의식이 흐릴 때', say, 'C', 60, lines: 2, hint: '예: 누구야! 내 집에서 나가!'),
          Rows(
            items: _idle ??= [
              for (final x in idle) <String, dynamic>{'t': x},
            ],
            max: 4,
            add: '혼잣말 넣기',
            changed: () => set(_saveIdle),
            make: () => {'t': ''},
            build1: (x, _) => [
              TextBox(
                '',
                x,
                't',
                key: ObjectKey(x),
                max: 50,
                onChanged: () {
                  _saveIdle();
                  typed();
                },
              ),
            ],
          ),
        ]),
      Panel('주변 사람', [
        text('환자와의 관계', by, 'who', 10, hint: '예: 아내, 동료, 목격자'),
        _grid(ratio: .8, [
          PicTile(art: s.art, src: '', crop: Rect.zero, label: '그림 없음', on: by['pic'] == '', tap: () => set(() => by['pic'] = '')),
          for (final x in s.list['people'] as List) PicTile(art: s.art, src: 'pp/$x', crop: const Rect.fromLTWH(8, 0, 60, 66), label: '', on: by['pic'] == x, tap: () => set(() => by['pic'] = x)),
        ]),
      ]),
      Panel('주변 사람의 대답', note: '환자의 말과 다르게 적으면 누구 말이 맞는지 판단해야 합니다.', [
        for (final e in qs()) ...[
          text('${(e.value as Json)['t']}', bh, e.key, 110, lines: 3),
          if ('${bh[e.key] ?? ''}'.isNotEmpty) Chips(same(s.list['conf'] as List), (v) => ((by['conf'] as Json)[e.key] ?? '확인됨') == v, (v) => set(() => (by['conf'] as Json)[e.key] = v)),
        ],
      ]),
    ];
  }

  List<Json>? _idle;
  void _saveIdle() => p['idle'] = [
    for (final x in _idle!)
      if ('${x['t']}'.isNotEmpty) x['t'],
  ];

  /* ---------- 변수 ---------- */
  Widget act(String label, Json m, String k, {String? none}) => PickRow(label, '${m[k] ?? ''}'.isEmpty ? (none ?? '고르기') : s.actName(m[k]), () async {
    final v = await pickAct(context, s, label, none: none);
    if (v != null) set(() => m[k] = v);
  });
  String _cause(String k) => k == 'seiz' ? '경련' : '${(s.sub('cause')[k] as List)[0]}';

  List<Widget> _events() {
    final cause = s.sub('cause'), tr = s.sub('trend');
    return [
      ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: Container(color: Tone.navy, padding: const EdgeInsets.only(top: 12), child: _vitals()),
      ),
      const SizedBox(height: 14),
      Panel('시간이 지나면 나빠지는 것', note: '알맞은 처치를 하면 멈춥니다.', [
        Rows(
          items: d['trend'] as List,
          max: 5,
          add: '악화 넣기',
          changed: () => set(() {}),
          make: () => {'k': 'con', 'd': 3, 'stop': '', 'back': false},
          name: (x, _) => _cause('${x['k']}'),
          build1: (x, _) {
            final k = '${x['k']}', hi = tr[k] as num, u = '${(cause[k] as List)[1]}';
            return [
              Chips(
                {for (final e in tr.keys) e: _cause(e)},
                (v) => k == v,
                (v) => set(() {
                  x['k'] = v;
                  x['d'] = (tr[v] as num) / 4 * (v == 'glu' || v == 'pump' || v == 'drive' ? -1 : 1);
                }),
              ),
              SlideRow(
                '1분마다',
                value: x['d'] as num,
                lo: -hi,
                hi: hi,
                step: k == 'temp' ? .1 : .5,
                say: (v) => '${v > 0 ? '+' : ''}${v.toStringAsFixed(1)} $u',
                set: (v) => set(() => x['d'] = v),
              ),
              act('멈추는 처치', x, 'stop', none: '멈추지 않음'),
              if ('${x['stop']}'.isNotEmpty) Toggle('멈춘 뒤 서서히 좋아짐', x['back'] == true, (v) => set(() => x['back'] = v)),
            ];
          },
        ),
      ]),
      Panel('돌발 상황', note: '정한 때에 화면을 멈추고 알려 줍니다.', [
        Rows(
          items: d['ev'] as List,
          max: 6,
          add: '돌발 상황 넣기',
          changed: () => set(() {}),
          make: () => {'title': '', 'text': '', 'hint': '', 'when': 'site', 'at': 180, 'prob': 100, 'unless': '', 'fx': <Object?>[], 'arrest': '', 'fix': <Object?>[]},
          build1: (x, _) => [
            text('이름', x, 'title', 20, hint: '예: 다시 식은땀'),
            text('보이는 모습', x, 'text', 140, lines: 4, hint: '예: 환자가 "또 손이 떨린다"고 말합니다.'),
            Chips(
              const {'site': '현장에서', 'ride': '이송 중에'},
              (v) => x['when'] == v,
              (v) => set(() {
                x['when'] = v;
                x['at'] = v == 'ride' ? 40 : 180;
              }),
              label: '언제',
            ),
            if (x['when'] == 'ride')
              SlideRow('병원까지 간 거리', value: x['at'] as num, lo: 10, hi: 90, step: 5, unit: '%', set: (v) => set(() => x['at'] = v))
            else
              SlideRow('도착한 뒤', value: x['at'] as num, lo: 30, hi: 1200, step: 30, say: (v) => '${v ~/ 60}분${v % 60 > 0 ? ' ${(v % 60).round()}초' : ''}', set: (v) => set(() => x['at'] = v)),
            SlideRow('일어날 확률', value: x['prob'] as num, lo: 10, hi: 100, step: 10, unit: '%', set: (v) => set(() => x['prob'] = v)),
            act('이 처치를 했으면 일어나지 않음', x, 'unless', none: '언제나 일어남'),
            Kt('몸에 생기는 변화', style: ink(15)),
            const SizedBox(height: 6),
            for (final f in (x['fx'] as List).cast<Json>())
              if (f['k'] != 'seiz')
                SlideRow(
                  _cause('${f['k']}'),
                  value: f['d'] as num,
                  lo: -((cause[f['k']] as List)[3] - (cause[f['k']] as List)[2]) as num,
                  hi: (cause[f['k']] as List)[3] - (cause[f['k']] as List)[2] as num,
                  step: (cause[f['k']] as List)[5] as num,
                  say: (v) => '${v > 0 ? '+' : ''}${v % 1 == 0 ? v.round() : v.toStringAsFixed(1)} ${(cause[f['k']] as List)[1]}',
                  set: (v) => set(() => f['d'] = v),
                ),
            Chips(
              {for (final k in s.list['evk'] as List) '$k': _cause('$k')},
              (v) => (x['fx'] as List).any((f) => (f as Json)['k'] == v),
              (v) => set(() {
                final l = x['fx'] as List, m = cause[v] as List;
                final n = l.length;
                l.removeWhere((f) => (f as Json)['k'] == v);
                if (l.length == n && n < 4) {
                  final num up = v == 'seiz' ? 1 : (((m[3] as num) - (m[2] as num)) / 4 / (m[5] as num)).round() * (m[5] as num);
                  l.add(<String, dynamic>{'k': v, 'd': v == 'glu' || v == 'pump' || v == 'drive' ? -up : up});
                }
              }),
            ),
            Chips({'': '없음', ...s.names('rhythm')}, (v) => (x['arrest'] ?? '') == v, (v) => set(() => x['arrest'] = v), label: '심정지'),
            if ('${x['arrest'] ?? ''}'.isEmpty) ...[
              Kt('해결하는 처치 (이 가운데 하나를 하면 됩니다)', style: ink(15)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 7,
                runSpacing: 7,
                children: [
                  for (final a in (x['fix'] as List).toList()) Pill(s.actName(a), true, () => set(() => (x['fix'] as List).remove(a))),
                  if ((x['fix'] as List).length < 6)
                    Pill('+ 처치 고르기', false, () async {
                      final v = await pickAct(context, s, '해결하는 처치');
                      if (v != null && !(x['fix'] as List).contains(v)) set(() => (x['fix'] as List).add(v));
                    }),
                ],
              ),
              const SizedBox(height: 12),
              text('도움말', x, 'hint', 100, lines: 2, hint: '예: 혈당을 다시 측정하세요.'),
            ],
          ],
        ),
      ]),
    ];
  }

  /* ---------- 병원 ---------- */
  List<Widget> _hosp() => [
    Panel('갈 수 있는 병원', note: '이름과 거리는 가상으로 적습니다. 실제 병원 이름은 쓰지 않습니다.', [
      Rows(
        items: d['hosp'] as List,
        max: 5,
        add: '병원 넣기',
        changed: () => set(() {}),
        make: () => {'n': '', 'eta': 8, 'tags': <Object?>[], 'ok': 1, 'why': ''},
        build1: (x, _) => [
          text('병원 이름', x, 'n', 22, hint: '예: 한빛대학병원 권역응급의료센터'),
          SlideRow('거리', value: x['eta'] as num, lo: 1, hi: 60, step: 1, unit: '분', set: (v) => set(() => x['eta'] = v)),
          Chips(const {'2': '알맞음', '1': '받을 수는 있음', '0': '치료할 수 없음'}, (v) => '${x['ok']}' == v, (v) => set(() => x['ok'] = int.parse(v)), label: '이 환자에게'),
          text('까닭', x, 'why', 120, lines: 3),
          _tags(x),
        ],
      ),
    ]),
  ];
  final _tagText = Expando<Json>();
  Widget _tags(Json x) {
    final m = _tagText[x] ??= {'t': (x['tags'] as List).join(', ')};
    return TextBox(
      '할 수 있는 것 (쉼표로 나눕니다)',
      m,
      't',
      key: ValueKey((identityHashCode(x), 'tags')),
      max: 60,
      hint: '예: 뇌졸중센터, 심혈관중재 24시간',
      onChanged: () {
        x['tags'] = '${m['t']}'.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).take(4).toList();
        typed();
      },
    );
  }

  /* ---------- 채점 ---------- */
  List<Widget> _score() {
    final imp = d['imp'] as List, rub = d['rub'] as List, names = s.engine.rubricNames(rub);
    _impBox ??= {for (final (i, x) in imp.indexed) '$i': x};
    return [
      Panel('인계할 때 고를 추정 진단', note: '맞는 답 하나와 헷갈리는 답 세 개를 적고, 맞는 것을 눌러 주세요.', [
        for (var i = 0; i < 4; i++)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: TextBox(
                  '',
                  _impBox!,
                  '$i',
                  key: ValueKey('imp$i'),
                  max: 30,
                  hint: i == 0 ? '예: 저혈당성 의식변화' : '예: 급성 뇌졸중',
                  onChanged: () {
                    imp[i] = _impBox!['$i'];
                    typed();
                  },
                ),
              ),
              const SizedBox(width: 8),
              Pill('정답', d['impOk'] == i, () => set(() => d['impOk'] = i)),
            ],
          ),
      ]),
      Panel('점수를 주는 기준', note: '보호장비, 병원 연락, 심정지 대응 같은 기본 기준은 게임이 저절로 넣습니다.', [
        Rows(
          items: rub,
          max: 12,
          add: '기준 넣기',
          changed: () => set(() {}),
          make: () => {'k': 'act', 'a': 'nibp', 't': 0, 'w': 8, 'why': ''},
          name: (x, i) => i < names.length ? names[i] : '',
          build1: (x, _) {
            final k = '${x['k']}';
            return [
              Chips(
                s.names('rub'),
                (v) => k == v,
                (v) => set(() {
                  x['k'] = v;
                  if (v == 'act' || v == 'not' || v == 'again') x['a'] ??= 'nibp';
                  if (v == 'again') x['b'] ??= 'reass';
                  if (v == 'ask') x['h'] ??= 'allergy';
                  if (v == 'exam') x['r'] ??= 'chest';
                  if (v == 'leave') x['t'] = 600;
                  if (v == 'act') x['t'] = 0;
                }),
              ),
              if (k == 'act' || k == 'not' || k == 'again') act('행동', x, 'a'),
              if (k == 'again') act('그다음 확인', x, 'b'),
              if (k == 'ask') pick('질문', {for (final e in s.sub('ask').entries) e.key: '${(e.value as Json)['t']}'}, x, 'h'),
              if (k == 'exam') pick('부위', s.names('exam'), x, 'r'),
              if (k == 'act')
                SlideRow(
                  '제한 시간',
                  value: x['t'] as num,
                  lo: 0,
                  hi: 1200,
                  step: 30,
                  say: (v) => v == 0 ? '없음' : '${v ~/ 60}분${v % 60 > 0 ? ' ${(v % 60).round()}초' : ''}',
                  set: (v) => set(() => x['t'] = v),
                ),
              if (k == 'leave')
                SlideRow('제한 시간', value: x['t'] as num, lo: 60, hi: 1800, step: 30, say: (v) => '${v ~/ 60}분${v % 60 > 0 ? ' ${(v % 60).round()}초' : ''}', set: (v) => set(() => x['t'] = v)),
              SlideRow('배점', value: x['w'] as num, lo: 2, hi: 20, step: 1, unit: '점', set: (v) => set(() => x['w'] = v)),
              text('까닭 (결과 화면에 나옵니다)', x, 'why', 120, lines: 3),
            ];
          },
        ),
      ]),
    ];
  }

  Json? _impBox;
}
