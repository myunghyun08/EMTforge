import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../engine/engine.dart';
import '../main.dart';
import '../ui/kit.dart';
import 'cloud.dart';
import 'fields.dart';
import 'store.dart';

/// 임무를 실행하고 점수를 돌려준다. 끝까지 하지 않았으면 null.
Future<int?> play(BuildContext context, Studio s, Json doc) async {
  final go = await s.sheet<bool>(
    context,
    StatefulBuilder(
      builder: (c, set) => Padding(
        padding: const EdgeInsets.fromLTRB(18, 0, 18, 22),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHead('출동 준비'),
            Chips(const {'easy': '쉬움', 'normal': '보통', 'hard': '어려움'}, (v) => s.diff == v, (v) => set(() => s.diff = v), label: '난이도'),
            Chips(const {'2': '2급', '1': '1급'}, (v) => '${s.grade}' == v, (v) => set(() => s.grade = int.parse(v)), label: '응급구조사 자격'),
            Btn('출동', style: 'red', icon: 'van', onTap: () => Navigator.pop(c, true)),
          ],
        ),
      ),
    ),
  );
  if (go != true || !context.mounted) return null;
  ScaffoldMessenger.of(context).clearSnackBars();
  return Navigator.of(context).push<int>(
    MaterialPageRoute(
      builder: (_) => Game(engine: s.engine, art: s.art, mission: doc, diff: s.diff, grade: s.grade),
    ),
  );
}

Future<void> shareMission(BuildContext context, String title, String code) async {
  final url = Cloud.link(code), text = 'EMTforge 임무 "$title"\n코드 $code${url.isEmpty ? '' : '\n$url'}';
  try {
    final r = await SharePlus.instance.share(ShareParams(text: text, mailToFallbackEnabled: false));
    if (r.status != ShareResultStatus.unavailable) return;
  } catch (_) {
    // 공유 창이 없는 기기에서는 복사한다
  }
  await Clipboard.setData(ClipboardData(text: text));
  if (context.mounted) snack(context, '링크와 코드를 복사했습니다. 붙여 넣어 보내세요.');
}

/// 다른 사람이 만든 임무 하나
class MissionPage extends StatefulWidget {
  const MissionPage(this.s, this.code, {super.key});

  final Studio s;
  final String code;

  @override
  State<MissionPage> createState() => _MissionPageState();
}

class _MissionPageState extends State<MissionPage> {
  Json? m, doc;
  String? wrong;
  Studio get s => widget.s;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await s.cloud.get(widget.code);
      if (!mounted) return;
      setState(() {
        m = r;
        doc = r == null ? null : s.engine.fixMission(r['doc']);
        wrong = r == null || doc == null ? '찾을 수 없는 임무입니다. 코드를 다시 확인해 주세요. 지워졌거나 가려졌을 수도 있습니다.' : null;
      });
    } on CloudError catch (e) {
      if (mounted) setState(() => wrong = e.say);
    }
  }

  Future<void> _do(Future<Json> Function() f) async {
    if (!s.cloud.signedIn) return needLogin(context, s);
    try {
      final r = await f();
      if (mounted) setState(() => m = {...m!, ...r});
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
  }

  Future<void> _play() async {
    final r = await play(context, s, doc!);
    if (r == null || !mounted) return;
    snack(context, r >= 60 ? '$r점으로 통과했습니다.' : '$r점입니다. 60점이 넘으면 통과입니다.');
    if (s.cloud.signedIn && m!['mine'] != true) await _do(() => s.cloud.done(widget.code, r));
  }

  Future<void> _report() async {
    if (!s.cloud.signedIn) return needLogin(context, s);
    final f = <String, dynamic>{'why': '', 'note': ''};
    final ok = await s.sheet<bool>(
      context,
      StatefulBuilder(
        builder: (c, set) => SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SheetHead('신고하기'),
              Chips(
                const {'med': '의학 내용이 잘못됨', 'bad': '욕설, 혐오, 성적인 내용', 'real': '실제 사람의 정보', 'copy': '남의 글을 베낌', 'etc': '그 밖'},
                (v) => f['why'] == v,
                (v) => set(() => f['why'] = v),
                label: '무엇이 문제인가요?',
              ),
              TextBox('자세히 (적지 않아도 됩니다)', f, 'note', max: 200, lines: 4, onChanged: () {}),
              Btn('신고 보내기', style: 'red', onTap: f['why'] == '' ? null : () => Navigator.pop(c, true)),
              const SizedBox(height: 8),
              Kt(
                '서로 다른 세 사람이 신고하면 운영자가 확인할 때까지 가려집니다. 급한 내용은 ${Cloud.help}로 알려 주세요.',
                style: ink(13, w: FontWeight.w500, c: Tone.gray),
              ),
            ],
          ),
        ),
      ),
    );
    if (ok != true) return;
    try {
      await s.cloud.report(widget.code, '${f['why']}', '${f['note']}');
      if (mounted) snack(context, '신고를 받았습니다. 확인하겠습니다.');
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
  }

  Future<void> _mute() async {
    if (!s.cloud.signedIn) return needLogin(context, s);
    if (!await sure(context, s, '이 사람의 임무를 보지 않을까요?', '"${m!['nick']}"이 만든 임무가 목록에서 모두 사라집니다.', '보지 않기')) return;
    try {
      await s.cloud.mute(widget.code);
      if (mounted) Navigator.pop(context, true);
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
  }

  void _copy() {
    if (s.drafts.length >= Studio.maxDrafts) return snack(context, '이 기기에는 ${Studio.maxDrafts}개까지 저장합니다. 안 쓰는 임무를 지워 주세요.', bad: true);
    final c = s.engine.fixMission(doc)!;
    final t = '${(c['info'] as Json)['title']}'.characters.take(17);
    (c['info'] as Json)['title'] = '$t 고친 판';
    s.add(c);
    snack(context, '내 임무에 담았습니다. 고쳐서 새 임무로 올릴 수 있습니다.');
  }

  @override
  Widget build(BuildContext context) {
    final m = this.m, doc = this.doc;
    if (m == null || doc == null) {
      return StudioFrame(
        title: '임무',
        children: [
          const SizedBox(height: 60),
          if (wrong == null)
            const Center(child: CircularProgressIndicator(color: Tone.blue))
          else ...[
            Kt(wrong!, textAlign: TextAlign.center, style: ink(17)),
            const SizedBox(height: 16),
            Btn('다시 불러오기', style: '', onTap: _load),
          ],
        ],
      );
    }
    final info = doc['info'] as Json, plays = m['plays'] as int, liked = m['liked'] == true, mine = m['mine'] == true;
    return StudioFrame(
      title: '${info['title']}',
      sub: '${m['nick']} 만듦',
      top: MissionPic.doc(s.art, doc, height: 210),
      bottom: Btn('출동하기', style: 'red', icon: 'van', onTap: _play),
      children: [
        Panel('신고 내용', [
          Kt('${info['dispatch']}', style: ink(17, w: FontWeight.w500)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 7,
            runSpacing: 7,
            children: [
              for (final t in [info['cat'], info['lv'], info['place'], info['time']]) Tag('$t'),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: _num('플레이', '$plays')),
              Expanded(child: _num('통과', plays == 0 ? '-' : '${((m['passes'] as int) / plays * 100).round()}%')),
              Expanded(child: _num('좋아요', '${m['likes']}')),
              Expanded(child: _num('내 점수', m['best'] == null ? '-' : '${m['best']}')),
            ],
          ),
          const SizedBox(height: 12),
        ]),
        const Notice(),
        Row(
          children: [
            Expanded(
              child: Btn(liked ? '좋아요 취소' : '좋아요', style: liked ? 'dark' : '', icon: 'heart', onTap: mine ? null : () => _do(() => s.cloud.like(widget.code, !liked))),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Btn('공유하기', icon: 'people', onTap: () => shareMission(context, '${info['title']}', widget.code)),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Btn('가져와서 고치기', style: '', icon: 'pen', onTap: _copy),
        const SizedBox(height: 10),
        if (!mine)
          Row(
            children: [
              Expanded(
                child: Btn('신고', style: 'bad', onTap: _report),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Btn('이 사람 보지 않기', style: '', onTap: _mute),
              ),
            ],
          ),
        const SizedBox(height: 14),
        Kt(
          '공유 코드 ${m['code']}',
          textAlign: TextAlign.center,
          style: ink(15, c: Tone.gray),
        ),
      ],
    );
  }

  Widget _num(String n, String v) => Column(
    children: [
      Kt(v, style: ink(21, w: FontWeight.w900)),
      Kt(n, style: ink(13, c: Tone.gray)),
    ],
  );
}

class Tag extends StatelessWidget {
  const Tag(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(color: Tone.line, borderRadius: BorderRadius.circular(10)),
    child: Kt(text, style: ink(13, h: 1.3)),
  );
}

class Notice extends StatelessWidget {
  const Notice({super.key});

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 14),
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(color: const Color(0xfffff0c4), borderRadius: BorderRadius.circular(16)),
    child: Kt('이용자가 만든 임무입니다. 의학 내용은 전문가가 검토하지 않았습니다. 실제 환자에게 적용하지 마세요. 경험치와 리그 점수는 오르지 않습니다.', style: ink(14, w: FontWeight.w500)),
  );
}

Future<void> needLogin(BuildContext context, Studio s) async {
  if (await sure(context, s, '구글 로그인이 필요합니다', '퍼블리시, 좋아요, 신고는 로그인한 사람만 할 수 있습니다. 만들던 임무는 이 기기에 그대로 있습니다.', '구글로 로그인', red: false)) await s.cloud.signIn();
}

/// 퍼블리시 전 마지막 확인
class PublishPage extends StatefulWidget {
  const PublishPage(this.s, this.d, {super.key});

  final Studio s;
  final Draft d;

  @override
  State<PublishPage> createState() => _PublishPageState();
}

class _PublishPageState extends State<PublishPage> {
  late final Json _f = {'nick': widget.s.nick};
  late bool _ok = widget.s.agreed;
  bool _busy = false, _done = false;
  Studio get s => widget.s;
  Draft get d => widget.d;

  static const rules = ['실제 환자, 병원, 동료의 이름이나 사연을 넣지 않았습니다.', '교재, 기출문제, 지침을 그대로 베끼지 않았습니다.', '욕설, 혐오, 성적인 내용이 없습니다.', '의학 내용은 내가 책임지고 확인했습니다. 잘못된 내용은 가려지거나 지워질 수 있습니다.'];

  Future<void> _go() async {
    if (!s.cloud.signedIn) return needLogin(context, s);
    setState(() => _busy = true);
    try {
      final doc = s.engine.fixMission(d.doc)!, r = await s.cloud.publish(doc, '${_f['nick']}'.trim(), d.shown, d.code);
      d.code = '${r['code']}';
      s
        ..nick = '${_f['nick']}'.trim()
        ..agreed = true;
      await s.save();
      if (mounted) setState(() => _done = true);
    } on CloudError catch (e) {
      if (mounted) snack(context, e.say, bad: true);
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => _done
      ? StudioFrame(
          title: '퍼블리시했습니다',
          top: MissionPic.doc(s.art, d.doc, height: 230),
          children: [
            const SizedBox(height: 10),
            Kt(
              d.title,
              textAlign: TextAlign.center,
              style: ink(24, w: FontWeight.w900),
            ),
            const SizedBox(height: 10),
            Kt(
              '공유 코드',
              textAlign: TextAlign.center,
              style: ink(14, c: Tone.gray),
            ),
            SelectableText(
              d.code!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontFamily: 'Galmuri', fontSize: 40, color: Tone.blue, letterSpacing: 2),
            ),
            const SizedBox(height: 18),
            Btn('친구에게 보내기', icon: 'people', onTap: () => shareMission(context, d.title, d.code!)),
            const SizedBox(height: 10),
            Btn('닫기', style: '', onTap: () => Navigator.pop(context)),
          ],
        )
      : StudioFrame(
          title: '퍼블리시',
          sub: d.title,
          bottom: Btn(_busy ? '올리는 중' : '퍼블리시', style: 'red', icon: 'cloud', onTap: _busy || !_ok ? null : _go),
          children: [
            Panel('누가 만들었나요?', [TextBox('만든 사람 이름', _f, 'nick', max: 12, hint: '다른 사람에게 보이는 별명', onChanged: () {})]),
            Panel('누구에게 보일까요?', [
              Chips(const {'all': '모두에게', 'link': '링크나 코드를 받은 사람만'}, (v) => (v == 'all') == d.shown, (v) => setState(() => d.shown = v == 'all')),
            ]),
            Panel('올리기 전 약속', [
              for (final t in rules)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Padding(
                        padding: EdgeInsets.only(top: 3),
                        child: Ic('check', size: 17, color: Tone.green),
                      ),
                      const SizedBox(width: 9),
                      Expanded(
                        child: Kt(t, style: ink(16, w: FontWeight.w500)),
                      ),
                    ],
                  ),
                ),
              Toggle('모두 확인했습니다', _ok, (v) => setState(() => _ok = v)),
            ]),
          ],
        );
}
