import 'dart:js_interop';
import 'dart:js_interop_unsafe';

/// 웹: 브라우저의 자바스크립트로 규칙 파일을 실행한다.
class JsHost {
  JsHost(String source) {
    globalContext.callMethod<JSAny?>('eval'.toJS, source.toJS);
    _emt = globalContext['EMT'] as JSObject;
  }

  late final JSObject _emt;

  String call(String name, List<Object?> args) {
    final r = _emt.callMethodVarArgs<JSAny?>(name.toJS, [
      for (final a in args)
        switch (a) {
          null => null,
          final num n => n.toJS,
          final bool b => b.toJS,
          final Object o => o.toString().toJS,
        },
    ]);
    return r.isA<JSString>() ? (r as JSString).toDart : '';
  }
}
