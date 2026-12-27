# EMTforge Flutter 시험판

사건 EF-07 하나를 출동부터 인계까지 Flutter 로 옮긴 시험판. 지금 공개된 게임(`public/`)과는 따로 있고, 공개되지 않는다.

- `assets/rules.js`: 지금 게임의 규칙을 그대로 묶은 파일. 손으로 고치지 않고 `node tool/build_rules.mjs <규칙 소스 폴더>` 로 다시 만든다. 화면 코드(HTML)는 들어 있지 않다.
- `tool/bridge.js`: 규칙의 상태를 글자와 숫자로만 넘기는 다리. `tool/shim.js`: 그림 명령을 모으는 부분.
- `lib/engine`: 웹은 브라우저, iOS 는 JavaScriptCore, 안드로이드는 QuickJS 로 규칙을 실행한다.
- `lib/scene.dart`: 도트 그림을 칠한다. `lib/ui`: 화면.
- 실행: `flutter run`, 웹 빌드: `flutter build web --release --no-web-resources-cdn`

아직 없는 것: 다른 사건, 소생실 단계, 소리, 큰 모니터와 심전도 파형, 저장, 로그인, 리그.
글꼴은 Pretendard, Galmuri (SIL OFL 1.1).
