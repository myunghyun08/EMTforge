import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../engine/engine.dart';
import '../scene.dart';
import '../ui/kit.dart';
import 'cloud.dart';

/// 만들던 임무 하나. [doc] 은 글자와 숫자로만 된 자료이고, 뜻은 규칙 쪽 tool/custom.js 가 정한다.
class Draft {
  Draft(this.id, this.doc, {this.code, this.shown = true, this.passed = false, int? at}) : at = at ?? DateTime.now().millisecondsSinceEpoch;

  final String id;
  Json doc;
  String? code;
  bool shown, passed;
  int at;

  String get title => '${(doc['info'] as Json)['title']}';
  Json get save => {'id': id, 'doc': doc, 'code': code, 'shown': shown, 'passed': passed, 'at': at};
}

/// 임무 제작소가 함께 쓰는 것 : 규칙 창구, 그림, 고를 수 있는 목록, 기기에 저장한 임무, 서버.
class Studio {
  Studio._(this.engine, this.art, this._disk, this.cloud) : list = engine.studio();

  final Engine engine;
  final PixelArt art;
  final Json list;
  final Cloud cloud;
  final SharedPreferences _disk;
  final List<Draft> drafts = [];

  static const maxDrafts = 30;
  static const _key = 'missions_v1';

  static Future<Studio> open(Engine engine, PixelArt art) async {
    final s = Studio._(engine, art, await SharedPreferences.getInstance(), await Cloud.open());
    try {
      for (final Object? x in jsonDecode(s._disk.getString(_key) ?? '[]') as List) {
        final m = x as Json, doc = engine.fixMission(m['doc']);
        if (doc != null) s.drafts.add(Draft('${m['id']}', doc, code: m['code'] as String?, shown: m['shown'] != false, passed: m['passed'] == true, at: m['at'] as int?));
      }
    } catch (_) {
      // 저장된 글이 망가졌으면 빈 목록으로 시작한다. 원래 글은 다음 저장 전까지 그대로 남는다
    }
    return s;
  }

  Future<void> save() => _disk.setString(_key, jsonEncode([for (final d in drafts) d.save]));

  Draft add(Json doc, {String? code, bool shown = true}) {
    final d = Draft('d${DateTime.now().microsecondsSinceEpoch}', doc, code: code, shown: shown);
    drafts.insert(0, d);
    save();
    return d;
  }

  void remove(Draft d) {
    drafts.remove(d);
    save();
  }

  String get nick => _disk.getString('mission_nick') ?? '';
  set nick(String v) => _disk.setString('mission_nick', v);
  bool get agreed => _disk.getBool('mission_rules_1') ?? false;
  set agreed(bool v) => _disk.setBool('mission_rules_1', v);
  String get diff => _disk.getString('mission_diff') ?? 'normal';
  set diff(String v) => _disk.setString('mission_diff', v);
  int get grade => _disk.getInt('mission_grade') ?? 1;
  set grade(int v) => _disk.setInt('mission_grade', v);

  Json sub(String k) => list[k] as Json;
  Map<String, String> names(String k) => sub(k).cast<String, String>();
  late final Map<String, Json> acts = {for (final a in (list['act'] as List).cast<Json>()) '${a['v']}': a};
  String actName(Object? id) => '${acts[id]?['t'] ?? '고르지 않음'}';

  /// 새 화면을 연다. 아이콘과 얼굴 그림이 필요로 하는 규칙 창구를 함께 넘긴다.
  Future<T?> push<T>(BuildContext context, Widget page) => Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => wrap(page)));
  Widget wrap(Widget page) => App(engine: engine, tap: (_, [_]) {}, child: page);
  Future<T?> sheet<T>(BuildContext context, Widget child) => showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    constraints: const BoxConstraints(maxWidth: 620),
    builder: (c) => wrap(
      Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
        child: Container(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(c).height * .86),
          decoration: const BoxDecoration(
            color: Tone.paper,
            borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
          ),
          child: child,
        ),
      ),
    ),
  );
}
