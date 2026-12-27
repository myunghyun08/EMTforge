import 'dart:convert';

import 'package:flutter_js/flutter_js.dart';

/// iOS 는 JavaScriptCore, 안드로이드는 QuickJS 로 규칙 파일을 실행한다. 웹 화면은 쓰지 않는다.
class JsHost {
  JsHost(String source) {
    final r = _js.evaluate(source);
    if (r.isError) throw StateError('규칙 파일을 읽지 못했습니다: ${r.stringResult}');
  }

  final JavascriptRuntime _js = getJavascriptRuntime(xhr: false);

  String call(String name, List<Object?> args) {
    final list = args.map(jsonEncode).join(',');
    final r = _js.evaluate("EMT.$name($list)");
    if (r.isError) throw StateError(r.stringResult);
    return r.stringResult;
  }
}
