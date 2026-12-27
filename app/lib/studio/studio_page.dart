import 'dart:async';

import 'package:flutter/material.dart';

import '../engine/engine.dart';
import '../ui/kit.dart';
import 'cloud.dart';
import 'editor_page.dart';
import 'fields.dart';
import 'mission_page.dart';
import 'store.dart';

/// 임무 제작소 : 둘러보기와 내 임무
class StudioPage extends StatefulWidget {
  const StudioPage(this.s, {super.key, this.code});

  final Studio s;

  /// 링크로 들어왔을 때 바로 열 임무
  final String? code;

  @override
  State<StudioPage> createState() => _StudioPageState();
}

class _StudioPageState extends State<StudioPage> {
  Studio get s => widget.s;
  late bool _mine = s.drafts.isNotEmpty && widget.code == null;
  String _sort = 'hot';
  String? _cat, _say;
  final _find = <String, dynamic>{'t': ''};
  List<Json> _list = [], _pub = [];
  bool _busy = false, _more = false;
  int _turn = 0;
  Timer? _later;
  StreamSubscription<Object?>? _auth;

  @override
  void initState() {
    super.initState();
    _load();
    _auth = s.cloud.changes.listen((_) => _load(), onError: (Object _) {});
    if (widget.code != null) WidgetsBinding.instance.addPostFrameCallback((_) => _open(widget.code!));
  }

  @override
  void dispose() {
    _auth?.cancel();
    _later?.cancel();
    super.dispose();
  }

  Future<void> _load({bool add = false}) async {
    final turn = ++_turn;
    if (mounted) setState(() => _busy = true);
    try {
      final r = await s.cloud.browse(sort: _sort, cat: _cat, find: '${_find['t']}', from: add ? _list.length : 0);
      final p = add ? _pub : (s.cloud.signedIn ? await s.cloud.mine() : <Json>[]);
      if (!mounted || turn != _turn) return;
      setState(() {
        _list = add ? [..._list, ...r] : r;
        _pub = p;
        _more = r.length == 20;
        _say = null;
      });
    } on CloudError catch (e) {
      if (mounted && turn == _turn) setState(() => _say = e.say);
    }
    if (mounted && turn == _turn) setState(() => _busy = false);
  }

  Future<void> _open(String code) async {
    await s.push<Object>(context, MissionPage(s, code));
    if (mounted) _load();
  }

  Future<void> _edit(Draft d) async {
    await s.push<void>(context, EditorPage(s, d));
    if (mounted) _load();
  }

  void _new() {
    if (s.drafts.length >= Studio.maxDrafts) return snack(context, '이 기기에는 ${Studio.maxDrafts}개까지 저장합니다. 안 쓰는 임무를 지워 주세요.', bad: true);
    s.sheet<void>(
      context,
      Builder(
        builder: (c) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHead('무엇으로 시작할까요?'),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.fromLTRB(18, 0, 18, 24),
                children: [
                  Kt(
                    '본보기를 고르면 모든 칸이 채워져 있어 원하는 곳만 바꾸면 됩니다.',
                    style: ink(15, w: FontWeight.w500, c: Tone.gray),
                  ),
                  const SizedBox(height: 10),
                  for (final t in (s.list['tpl'] as List).cast<Json>())
                    Padding(
                      padding: const EdgeInsets.only(bottom: 9),
                      child: Press(
                        pad: const EdgeInsets.all(8),
                        label: '${t['t']}',
                        onTap: () {
                          Navigator.pop(c);
                          _edit(s.add(s.engine.template('${t['id']}')));
                        },
                        child: Row(
                          children: [
                            SizedBox(
                              width: 104,
                              child: t['bg'] == ''
                                  ? Container(
                                      height: 76,
                                      alignment: Alignment.center,
                                      decoration: BoxDecoration(color: Tone.navy, borderRadius: BorderRadius.circular(11)),
                                      child: const Ic('pen', size: 30, color: Tone.yellow),
                                    )
                                  : MissionPic(s.art, bg: '${t['bg']}', pic: '${t['pic']}', height: 76, radius: 11),
                            ),
                            const SizedBox(width: 13),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Kt('${t['t']}', style: ink(17, w: FontWeight.w900)),
                                  Kt(
                                    '${t['s']}',
                                    style: ink(14, w: FontWeight.w500, c: Tone.gray),
                                  ),
                                ],
                              ),
                            ),
                            const Ic('next', size: 18, color: Tone.gray),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _byCode() {
    final f = <String, dynamic>{'c': ''};
    s.sheet<void>(
      context,
      Builder(
        builder: (c) => Padding(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SheetHead('코드로 열기'),
              TextBox('받은 코드 8자리', f, 'c', max: 12, hint: '예: ABCD2345', onChanged: () {}),
              Btn(
                '열기',
                onTap: () {
                  final code = '${f['c']}'.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
                  if (code.length != 8) return;
                  Navigator.pop(c);
                  _open(code);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => StudioFrame(
    title: '임무 제작소',
    sub: '직접 만들고, 나누고, 출동하세요',
    action: Pill('코드로 열기', false, _byCode),
    top: Container(
      color: Tone.navy,
      padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
      child: Row(
        children: [
          for (final (v, n) in const [(false, '둘러보기'), (true, '내 임무')])
            Expanded(
              child: Semantics(
                button: true,
                selected: _mine == v,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => setState(() => _mine = v),
                  child: Container(
                    alignment: Alignment.center,
                    padding: const EdgeInsets.symmetric(vertical: 11),
                    decoration: BoxDecoration(
                      color: _mine == v ? Colors.white : const Color(0x1affffff),
                      borderRadius: BorderRadius.horizontal(left: Radius.circular(v ? 0 : 14), right: Radius.circular(v ? 14 : 0)),
                    ),
                    child: Kt(
                      n,
                      style: ink(16, w: FontWeight.w900, c: _mine == v ? Tone.navy : Colors.white),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
    bottom: Btn('새 임무 만들기', style: 'red', icon: 'pen', onTap: _new),
    children: _mine ? _mines() : _browse(),
  );

  List<Widget> _browse() => [
    TextBox(
      '',
      _find,
      't',
      max: 24,
      hint: '임무나 만든 사람 찾기',
      onChanged: () {
        _later?.cancel();
        _later = Timer(const Duration(milliseconds: 450), _load);
      },
    ),
    Chips(const {'hot': '인기', 'new': '새로 올라온', 'like': '좋아요 많은'}, (v) => _sort == v, (v) {
      _sort = v;
      _load();
    }),
    SizedBox(
      height: 52,
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: [
          for (final c in [null, ...(s.list['cat'] as List).cast<String>()])
            Padding(
              padding: const EdgeInsets.only(right: 7, bottom: 10),
              child: Pill(c ?? '전체', _cat == c, () {
                _cat = c;
                _load();
              }),
            ),
        ],
      ),
    ),
    if (_say != null) _empty(_say!) else if (_list.isEmpty) _empty(_busy ? '불러오는 중입니다.' : '아직 임무가 없습니다. 첫 임무를 만들어 보세요.'),
    if (_say == null)
      for (final m in _list) Padding(padding: const EdgeInsets.only(bottom: 11), child: MissionCard(s, m, () => _open('${m['code']}'))),
    if (_more && _say == null) Btn(_busy ? '불러오는 중' : '더 보기', style: '', onTap: _busy ? null : () => _load(add: true)),
  ];

  Widget _empty(String t) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 34, horizontal: 14),
    child: Kt(
      t,
      textAlign: TextAlign.center,
      style: ink(16, w: FontWeight.w500, c: Tone.gray),
    ),
  );

  List<Widget> _mines() {
    final lost = _pub.where((m) => !s.drafts.any((d) => d.code == m['code'])).toList();
    return [
      if (s.drafts.isEmpty && lost.isEmpty) _empty('만든 임무가 없습니다. 본보기를 고르면 몇 분 만에 첫 임무를 만들 수 있습니다.'),
      for (final d in s.drafts)
        Padding(
          padding: const EdgeInsets.only(bottom: 11),
          child: Press(
            pad: EdgeInsets.zero,
            onTap: () => _edit(d),
            label: d.title.isEmpty ? '이름 없는 임무' : d.title,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                MissionPic.doc(s.art, d.doc, height: 128, radius: 16),
                Padding(
                  padding: const EdgeInsets.fromLTRB(15, 10, 6, 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Kt(
                              d.title.trim().isEmpty ? '이름 없는 임무' : d.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: ink(18, w: FontWeight.w900),
                            ),
                            Kt(
                              _state(d),
                              style: ink(14, w: FontWeight.w500, c: Tone.gray),
                            ),
                          ],
                        ),
                      ),
                      if (d.code != null) IconTap('people', '공유하기', () => shareMission(context, d.title, d.code!), color: Tone.blue),
                      IconTap('x', '지우기', () => _drop(d), color: Tone.gray),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      if (lost.isNotEmpty) ...[
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 4, 8),
          child: Kt('다른 기기에서 올린 임무', style: ink(17, w: FontWeight.w900)),
        ),
        for (final m in lost)
          Padding(
            padding: const EdgeInsets.only(bottom: 11),
            child: MissionCard(s, m, () async {
              try {
                final r = await s.cloud.get('${m['code']}'), doc = r == null ? null : s.engine.fixMission(r['doc']);
                if (doc != null && mounted) _edit(s.add(doc, code: '${m['code']}', shown: m['shown'] != false));
              } on CloudError catch (e) {
                if (mounted) snack(context, e.say, bad: true);
              }
            }),
          ),
      ],
      if (!s.cloud.signedIn) ...[const SizedBox(height: 6), Btn('구글로 로그인하고 올린 임무 보기', style: '', onTap: s.cloud.signIn)] else ...[const SizedBox(height: 6), Btn('보지 않기로 한 사람 모두 되돌리기', style: '', onTap: _unmute)],
    ];
  }

  String _state(Draft d) {
    if (d.code == null) return d.passed ? '퍼블리시할 수 있습니다' : '만드는 중';
    final m = _pub.where((x) => x['code'] == d.code).firstOrNull;
    if (m == null) return '퍼블리시함, 코드 ${d.code}';
    if (m['hid'] == true) return '신고가 모여 가려졌습니다. 문의: ${Cloud.help}';
    return '플레이 ${m['plays']}, 좋아요 ${m['likes']}, 코드 ${d.code}${d.shown ? '' : ', 링크로만'}';
  }

  Future<void> _unmute() async {
    try {
      await s.cloud.unmuteAll();
      if (!mounted) return;
      snack(context, '모든 사람의 임무가 다시 보입니다.');
      _load();
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
  }

  Future<void> _drop(Draft d) async {
    if (!await sure(context, s, '이 임무를 지울까요?', d.code == null ? '이 기기에서 지워지고 되돌릴 수 없습니다.' : '공유한 임무도 함께 지워집니다. 링크를 받은 사람도 열 수 없고, 되돌릴 수 없습니다.', '지우기')) return;
    try {
      if (d.code != null) {
        if (!s.cloud.signedIn) return mounted ? await needLogin(context, s) : null;
        await s.cloud.remove(d.code!);
      }
      s.remove(d);
      if (mounted) _load();
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
  }
}

class MissionCard extends StatelessWidget {
  const MissionCard(this.s, this.m, this.onTap, {super.key});

  final Studio s;
  final Json m;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final plays = m['plays'] as int;
    return Press(
      pad: const EdgeInsets.all(9),
      onTap: onTap,
      label: '${m['title']}',
      child: Row(
        children: [
          SizedBox(
            width: 116,
            child: MissionPic(s.art, bg: '${m['bg']}', pic: '${m['pic']}', height: 100, radius: 11),
          ),
          const SizedBox(width: 13),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Kt(
                  '${m['title']}',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: ink(17, w: FontWeight.w900, h: 1.3),
                ),
                Kt(
                  '${m['nick']} · ${m['cat']} · ${m['lv']}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: ink(14, w: FontWeight.w500, c: Tone.gray),
                ),
                const SizedBox(height: 5),
                Row(
                  children: [
                    const Ic('play', size: 15, color: Tone.gray),
                    Kt(' $plays', style: ink(14)),
                    const SizedBox(width: 11),
                    Ic('heart', size: 15, color: m['liked'] == true ? Tone.red : Tone.gray),
                    Kt(' ${m['likes']}', style: ink(14)),
                    if (m['best'] != null) ...[
                      const SizedBox(width: 11),
                      Flexible(
                        child: Kt('내 점수 ${m['best']}', maxLines: 1, style: ink(14, c: Tone.green)),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
