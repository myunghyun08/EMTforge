import 'package:flutter/material.dart';

import 'main.dart';

/// 자동 화면 확인용 시작점. 배포에는 쓰지 않는다.
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const EmtApp(demo: true));
}
