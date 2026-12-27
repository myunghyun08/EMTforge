import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import 'engine/engine.dart';
import 'scene.dart';
import 'studio/store.dart';
import 'studio/studio_page.dart';
import 'ui/call_page.dart';
import 'ui/end_page.dart';
import 'ui/kit.dart';
import 'ui/sheet.dart';
import 'ui/sim_page.dart';

const caseId = 'EF-07';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  runApp(const EmtApp());
}

class EmtApp extends StatelessWidget {
  const EmtApp({super.key, this.demo = false});

  /// 시험용: 켜자마자 현장 화면까지 간다.
  final bool demo;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'EMTforge',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(fontFamily: 'Pretendard', scaffoldBackgroundColor: Tone.night, colorSchemeSeed: Tone.blue),
    home: AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Game(demo: demo),
    ),
  );
}

class Game extends StatefulWidget {
  const Game({super.key, this.demo = false, this.engine, this.art, this.mission, this.diff, this.grade});

  final bool demo;

  /// 임무 제작소에서 열 때 넘겨받는 것. [mission] 이 있으면 그 임무만 하고 점수를 돌려준다.
  final Engine? engine;
  final PixelArt? art;
  final Json? mission;
  final String? diff;
  final int? grade;

  @override
  State<Game> createState() => _GameState();
}

class _GameState extends State<Game> with SingleTickerProviderStateMixin {
  Engine? _e;
  PixelArt? _art;
  Object? _error;
  Json _v = const {'scr': 'home'};
  Json? _toast;
  Timer? _toastEnd;
  late final Ticker _ticker = createTicker(_tick);
  final _frame = ValueNotifier<Json?>(null);
  Size _stage = Size.zero;
  Duration _last = Duration.zero, _drawn = Duration.zero, _read = Duration.zero;
  late String _diff = widget.diff ?? 'normal';
  late int _grade = widget.grade ?? 1;
  Studio? _studio;
  int? _score;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (widget.mission != null) {
      _e = widget.engine;
      _art = widget.art;
      _start();
      _ticker.start();
      return;
    }
    try {
      final r = await Future.wait([Engine.load(), PixelArt.load()]);
      if (!mounted) return;
      setState(() {
        _e = r[0] as Engine;
        _art = r[1] as PixelArt;
      });
      _ticker.start();
      final link = Uri.base.queryParameters['m'];
      if (link != null && RegExp(r'^[A-Z0-9]{8}$').hasMatch(link)) unawaited(_make(link));
      if (widget.demo && const bool.fromEnvironment('STUDIO')) {
        unawaited(_make());
      } else if (widget.demo) {
        _start();
        for (final id in const ['take', 'order', 'go', 'arrive', 'enter']) {
          _e!.tap(id);
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _toastEnd?.cancel();
    _frame.dispose();
    super.dispose();
  }

  double _sec(Duration d) => d.inMicroseconds / 1e6;

  void _tick(Duration now) {
    final e = _e!;
    e.loop(_sec(now - _last).clamp(0, .1));
    _last = now;
    if (now - _drawn > const Duration(milliseconds: 38) && !_stage.isEmpty) {
      final f = e.frame(_stage.width, _stage.height, MediaQuery.devicePixelRatioOf(context), _sec(now - _drawn).clamp(0, .3));
      _drawn = now;
      final defs = f['D'] as Json;
      if (defs.isNotEmpty) _art!.define(defs);
      _frame.value = f['L'] == null ? null : f;
    }
    if (now - _read > const Duration(milliseconds: 200)) {
      _read = now;
      _refresh();
    }
  }

  void _refresh() {
    final v = _e!.view();
    for (final ev in (v['ev'] as List).cast<Json>()) {
      if (ev['k'] == 'toast') _show(ev);
      if (ev['k'] == 'sfx' && ev['t'] == 'alarm') HapticFeedback.heavyImpact();
    }
    final r = v['res'] as Json?;
    if (widget.mission != null && r != null) _score = v['scr'] == 'end' ? (r['pct'] as num).round() : 0;
    if (widget.mission != null && v['scr'] == 'home') {
      _ticker.stop();
      if (mounted) Navigator.of(context).pop(_score);
      return;
    }
    setState(() => _v = v);
  }

  /// 임무 제작소. 처음 열 때 한 번만 준비한다.
  Future<void> _make([String? code]) async {
    final s = _studio ??= await Studio.open(_e!, _art!);
    if (mounted) await s.push<void>(context, StudioPage(s, code: code));
  }

  void _show(Json t) {
    _toast = t;
    _toastEnd?.cancel();
    _toastEnd = Timer(Duration(milliseconds: t['c'] == 'danger' || t['c'] == 'warn' ? 5200 : 3400), () {
      if (mounted) setState(() => _toast = null);
    });
  }

  void _tap(String id, [Object? value]) {
    HapticFeedback.selectionClick();
    _e!.tap(id, value);
    _refresh();
  }

  void _start() {
    _toast = null;
    _e!
      ..configure(_diff, _grade)
      ..start(widget.mission == null ? caseId : _e!.mountMission(widget.mission!), Uri.base.queryParameters['seed'] == null ? null : int.tryParse(Uri.base.queryParameters['seed']!));
    if (widget.mission == null || _v['scr'] != 'home') _refresh();
  }

  @override
  Widget build(BuildContext context) {
    final e = _e, art = _art;
    if (_error != null)
      return Scaffold(
        body: Center(
          child: Kt(
            '게임을 불러오지 못했습니다.\n$_error',
            textAlign: TextAlign.center,
            style: ink(16, c: Colors.white),
          ),
        ),
      );
    if (e == null || art == null)
      return const Scaffold(
        body: Center(child: CircularProgressIndicator(color: Tone.yellow)),
      );
    final scene = SceneView(art: art, frame: _frame, onSize: (s) => _stage = s, onHot: _v['scr'] == 'sim' ? (r) => _tap('hot', r) : null);
    final pop = _v['pop'] as Json?, sheet = _v['sheet'] as Json?;
    return PopScope(
      onPopInvokedWithResult: (did, _) => did && widget.mission != null ? e.tap('home') : null,
      child: App(
        engine: e,
        tap: _tap,
        child: Scaffold(
          resizeToAvoidBottomInset: false,
          body: Stack(
            fit: StackFit.expand,
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 620),
                  child: switch (_v['scr']) {
                    'call' => CallPage(data: _v['call'] as Json, scene: scene),
                    'sim' => SimPage(data: _v['sim'] as Json, scene: scene, toast: _toast),
                    'end' => EndPage(data: _v['res'] as Json, again: _start, mission: widget.mission != null),
                    'fail' => FailPage(data: _v['res'] as Json, art: art, again: _start, mission: widget.mission != null),
                    _ => _home(scene),
                  },
                ),
              ),
              if (sheet != null) ...[
                GestureDetector(
                  onTap: () => _tap('x'),
                  child: const ColoredBox(color: Color(0x99080b16)),
                ),
                Padding(
                  padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: SheetPanel(key: ValueKey(sheet['t']), data: sheet),
                  ),
                ),
              ],
              if (pop != null) _popup(pop),
            ],
          ),
        ),
      ),
    );
  }

  Widget _home(Widget scene) => Column(
    children: [
      Expanded(child: scene),
      Container(
        padding: EdgeInsets.fromLTRB(20, 20, 20, 18 + MediaQuery.viewPaddingOf(context).bottom),
        decoration: const BoxDecoration(
          color: Tone.paper,
          borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Kt(
              'EMTforge',
              style: const TextStyle(fontFamily: 'Galmuri', fontSize: 32, color: Tone.red, height: 1.1),
            ),
            Kt('배달 오토바이 충돌', style: ink(23, w: FontWeight.w900)),
            const SizedBox(height: 14),
            _choice([('easy', '쉬움'), ('normal', '보통'), ('hard', '어려움')], _diff, (v) => setState(() => _diff = v)),
            const SizedBox(height: 8),
            _choice([(2, '2급 응급구조사'), (1, '1급 응급구조사')], _grade, (v) => setState(() => _grade = v)),
            const SizedBox(height: 14),
            Btn('출동 대기', style: 'red', icon: 'van', onTap: _start),
            const SizedBox(height: 9),
            Btn('임무 제작소', style: 'dark', icon: 'pen', onTap: _make),
            const SizedBox(height: 10),
            Kt(
              '교육용 시뮬레이터입니다. 실제 환자의 진단과 처치, 의료지도를 대신하지 않습니다. 인물, 병원, 이동시간은 모두 가상입니다.',
              style: ink(12, w: FontWeight.w500, c: Tone.gray),
            ),
          ],
        ),
      ),
    ],
  );

  Widget _choice<T>(List<(T, String)> items, T value, ValueChanged<T> set) => Container(
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(color: Tone.line, borderRadius: BorderRadius.circular(14)),
    child: Row(
      children: [
        for (final (v, n) in items)
          Expanded(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => set(v),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                alignment: Alignment.center,
                decoration: BoxDecoration(color: v == value ? Colors.white : null, borderRadius: BorderRadius.circular(11)),
                child: Kt(n, style: ink(15, c: v == value ? Tone.navy : Tone.gray)),
              ),
            ),
          ),
      ],
    ),
  );

  Widget _popup(Json p) {
    final (c, icon) = switch (p['k']) {
      'danger' => (Tone.red, 'bolt'),
      'good' => (Tone.green, 'heart'),
      _ => (Tone.blue, 'radio'),
    };
    return ColoredBox(
      color: const Color(0xb3080b16),
      child: Center(
        child: Container(
          width: 330,
          margin: const EdgeInsets.all(20),
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 18),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(26)),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: c, shape: BoxShape.circle),
                child: Ic(icon, size: 46, color: Colors.white),
              ),
              const SizedBox(height: 14),
              Kt(
                '${p['t']}',
                textAlign: TextAlign.center,
                style: ink(23, w: FontWeight.w900),
              ),
              const SizedBox(height: 6),
              Kt(
                '${p['m']}',
                textAlign: TextAlign.center,
                style: ink(16, w: FontWeight.w500),
              ),
              const SizedBox(height: 16),
              Btn('계속', style: 'dark', onTap: () => _tap('pop')),
            ],
          ),
        ),
      ),
    );
  }
}
