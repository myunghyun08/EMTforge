import 'dart:async';

import 'package:flutter/material.dart';

import '../engine/engine.dart';
import '../ui/kit.dart';
import 'fields.dart';
import 'mission_page.dart';
import 'sections.dart';
import 'store.dart';

/// 임무 하나를 고치는 첫 화면. 아홉 칸을 원하는 순서로 채운다.
class EditorPage extends StatefulWidget {
  const EditorPage(this.s, this.d, {super.key});

  final Studio s;
  final Draft d;

  @override
  State<EditorPage> createState() => _EditorPageState();
}

class _EditorPageState extends State<EditorPage> {
  late Json _check = widget.s.engine.checkMission(widget.d.doc);
  Timer? _later;

  Json get doc => widget.d.doc;
  List<Json> get fixes => (_check['fix'] as List).cast<Json>();

  static const parts = [
    ('info', '기본 정보', 'info', '이름, 신고 내용, 배울 점'),
    ('site', '장소', 'flag', '배경, 날씨, 어둠, 현장 위험'),
    ('call', '신고 전화', 'phone', '신고자의 말, 물어볼 것, 전화 안내'),
    ('who', '환자', 'people', '생김새, 나이, 자세, 평소 상태'),
    ('pt', '증상', 'heart', '출혈, 호흡, 의식, 검진 소견'),
    ('people', '사람과 대화', 'chat', '환자와 주변 사람이 하는 말'),
    ('ev', '변수', 'bolt', '시간이 지나면 나빠지는 것, 돌발 상황'),
    ('hosp', '병원', 'hosp', '거리, 받을 수 있는 병원'),
    ('score', '채점', 'check', '추정 진단, 점수 기준'),
  ];

  /// 고칠 때마다 부른다. 저장하고, 잠시 뒤 빠진 것과 환자의 변화를 다시 살핀다.
  void _changed() {
    widget.d
      ..passed = false
      ..at = DateTime.now().millisecondsSinceEpoch;
    _later?.cancel();
    _later = Timer(const Duration(milliseconds: 350), () {
      widget.s.save();
      if (mounted) setState(() => _check = widget.s.engine.checkMission(doc));
    });
  }

  @override
  void dispose() {
    if (_later?.isActive ?? false) widget.s.save();
    _later?.cancel();
    super.dispose();
  }

  Future<void> _open(String k, String name) async {
    await widget.s.push<void>(context, SectionPage(widget.s, doc, k, name, _changed));
    if (mounted) setState(() => _check = widget.s.engine.checkMission(doc));
  }

  Future<void> _try() async {
    final r = await play(context, widget.s, doc);
    if (!mounted || r == null) return;
    if (r >= 60) {
      setState(() => widget.d.passed = true);
      widget.s.save();
      snack(context, '$r점으로 통과했습니다. 이제 퍼블리시할 수 있습니다.');
    } else {
      snack(context, '$r점입니다. 만든 사람이 60점을 넘으면 퍼블리시할 수 있습니다.');
    }
  }

  Future<void> _publish() async {
    if (fixes.isNotEmpty) return _todo();
    if (!widget.d.passed) return snack(context, '먼저 시험 출동에서 60점을 넘어 주세요. 끝까지 풀 수 있는 임무인지 확인하는 단계입니다.');
    await widget.s.push<void>(context, PublishPage(widget.s, widget.d));
    if (mounted) setState(() {});
  }

  void _todo() => widget.s.sheet<void>(
    context,
    Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SheetHead('채울 것 ${fixes.length}개'),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 24),
            children: [
              for (final x in fixes)
                Padding(
                  padding: const EdgeInsets.only(bottom: 9),
                  child: Press(
                    onTap: () {
                      Navigator.pop(context);
                      final p = parts.firstWhere((p) => p.$1 == x['s']);
                      _open(p.$1, p.$2);
                    },
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Kt(parts.firstWhere((p) => p.$1 == x['s']).$2, style: ink(13, c: Tone.gray)),
                              Kt('${x['t']}', style: ink(16)),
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
  );

  @override
  Widget build(BuildContext context) {
    final s = widget.s, n = fixes.length;
    return StudioFrame(
      title: widget.d.title.trim().isEmpty ? '이름 없는 임무' : widget.d.title,
      sub: widget.d.code == null ? '이 기기에 저장됨' : '공유 코드 ${widget.d.code}',
      top: MissionPic.doc(s.art, doc, height: MediaQuery.sizeOf(context).height < 720 ? 170 : 226),
      bottom: Row(
        children: [
          Expanded(
            child: Btn('시험 출동', style: 'red', icon: 'van', onTap: _try),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Btn(widget.d.code == null ? '퍼블리시' : '고친 것 올리기', icon: 'cloud', onTap: _publish),
          ),
        ],
      ),
      children: [
        Semantics(
          button: n > 0,
          child: GestureDetector(
            onTap: n > 0 ? _todo : null,
            child: Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(15),
              decoration: BoxDecoration(color: n > 0 ? const Color(0xfffff0c4) : const Color(0xffd6f3e5), borderRadius: BorderRadius.circular(17)),
              child: Row(
                children: [
                  Expanded(
                    child: Kt(
                      n > 0
                          ? '퍼블리시하려면 $n가지를 더 채워 주세요'
                          : widget.d.passed
                          ? '모두 채웠고 통과도 했습니다'
                          : '모두 채웠습니다. 시험 출동에서 60점을 넘어 보세요',
                      style: ink(16),
                    ),
                  ),
                  if (n > 0) const Ic('next', size: 18),
                ],
              ),
            ),
          ),
        ),
        for (final (k, name, icon, what) in parts)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Press(
              onTap: () => _open(k, name),
              label: name,
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: Tone.navy, borderRadius: BorderRadius.circular(13)),
                    child: Ic(icon, size: 23, color: Tone.yellow),
                  ),
                  const SizedBox(width: 13),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Kt(name, style: ink(17, w: FontWeight.w900)),
                        Kt(
                          summary(s, doc, k) ?? what,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: ink(14, w: FontWeight.w500, c: Tone.gray),
                        ),
                      ],
                    ),
                  ),
                  if (fixes.any((x) => x['s'] == k))
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(color: Tone.yellow, borderRadius: BorderRadius.circular(12)),
                      child: Kt('${fixes.where((x) => x['s'] == k).length}개 남음', style: ink(13)),
                    )
                  else
                    const Ic('next', size: 18, color: Tone.gray),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

String? summary(Studio s, Json d, String k) {
  final p = (d['pts'] as List).first as Json, site = d['site'] as Json, c = p['c'] as Json;
  String cut(Iterable<String> x) => x.where((t) => t.isNotEmpty).take(4).join(', ');
  final t = switch (k) {
    'info' => cut(['${(d['info'] as Json)['cat']}', '${(d['info'] as Json)['lv']}', '${(d['info'] as Json)['time']}']),
    'site' => cut([s.names('bg')['${site['bg']}'] ?? '', if (site['dark'] == true) '어두움', if (site['tight'] == true) '비좁음', if (site['hz'] != 'none') s.names('hz')['${site['hz']}'] ?? '']),
    'call' => cut(['${(d['call'] as Json)['who']}', '질문 ${((d['call'] as Json)['q'] as List).length}개', '안내 ${((d['call'] as Json)['tell'] as List).length}개']),
    'who' => '${p['sur']}○○, ${p['age']}세 ${p['sex'] == 'M' ? '남성' : '여성'}, ${s.names('pos')['${p['posture']}']}',
    'pt' => cut([if ((p['arrest'] as Json)['on'] == true) '심정지', ...c.keys.map((x) => '${((s.sub('cause'))[x] as List?)?.first ?? ''}')]),
    'people' => cut(['환자의 말 ${(p['hist'] as Json).length}개', if ('${(d['by'] as Json)['who']}'.isNotEmpty) '${(d['by'] as Json)['who']}의 말 ${((d['by'] as Json)['hist'] as Json).length}개']),
    'ev' => cut(['악화 ${(d['trend'] as List).length}개', '돌발 ${(d['ev'] as List).length}개']),
    'hosp' => '${(d['hosp'] as List).length}곳',
    _ => '기준 ${(d['rub'] as List).length}개',
  };
  return t.isEmpty ? null : t;
}
