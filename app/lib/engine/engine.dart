import 'dart:convert';

import 'package:flutter/services.dart';

import 'js_native.dart' if (dart.library.js_interop) 'js_web.dart';

typedef Json = Map<String, dynamic>;

/// 시뮬레이션 규칙과의 창구. 상태는 모두 규칙 쪽에 있고, 여기서는 읽고 누른 것만 전한다.
class Engine {
  Engine._(this._js) {
    icons = (jsonDecode(_js.call('icons', const [])) as Json).cast<String, String>();
  }

  final JsHost _js;
  late final Map<String, String> icons;
  final Map<String, String> _faces = {};

  static Future<Engine> load() async =>
      Engine._(JsHost(await rootBundle.loadString('assets/rules.js')));

  void configure(String difficulty, int grade) => _js.call('set', [difficulty, grade]);
  void start(String caseId, [int? seed]) => _js.call('start', [caseId, seed]);
  void loop(double seconds) => _js.call('loop', [seconds]);
  Json view() => jsonDecode(_js.call('view', const [])) as Json;
  void tap(String id, [Object? value]) => _js.call('tap', [id, value]);
  Json frame(double w, double h, double dpr, double dt) =>
      jsonDecode(_js.call('frame', [w, h, dpr, dt])) as Json;
  String face(String who) => _faces[who] ??= _js.call('face', [who]);
  Json debug() => (jsonDecode(_js.call('dbg', const [])) ?? <String, dynamic>{}) as Json;
}
