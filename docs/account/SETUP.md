# 로그인 켜는 방법

게임 쪽 기능은 모두 들어 있습니다. 아래 설정을 마치기 전에는 로그인 버튼이 보이지 않고, 기록은 기기에만 저장됩니다. 2026-12-24 기준 공식 문서를 확인해 적었습니다.

## 1. Supabase

프로젝트(EMTforge, 호주 시드니)가 있고, [schema.sql](schema.sql)의 표와 접근 규칙이 적용된 것을 2026-12-24에 확인했습니다. 남은 것은 Authentication의 URL Configuration에서 Site URL과 Redirect URLs에 게임 주소를 넣는 일입니다.

`https://myunghyun08.github.io/EMTforge/public/emtforge.html`

기존 Lovable 연결 파일은 이 로그인과 관계가 없습니다.

## 2. Google

1. https://console.cloud.google.com 에서 프로젝트를 만들고 Google Auth Platform을 엽니다.
2. Audience는 External로 두고, 누구나 로그인하게 하려면 게시 상태를 Production으로 바꿉니다. 권한은 openid, email, profile만 씁니다.
3. Clients에서 Web application 클라이언트를 만듭니다.
   - Authorized JavaScript origins: `https://myunghyun08.github.io`
   - Authorized redirect URIs: Supabase의 Google 설정 화면에 나온 Callback URL
4. 만들어진 Client ID와 Client Secret을 **Supabase의 Authentication > Providers > Google 화면에만** 입력하고 켭니다.

## 3. 켜기

1. [public/privacy.html](../../public/privacy.html)의 노란 칸을 채우고 첫머리의 초안 문구를 지웁니다.
2. [public/emtforge-config.js](../../public/emtforge-config.js)에서 `on: false`를 `on: true`로 바꿉니다.
3. `sb_secret_` 키, service_role 키, 데이터베이스 비밀번호, Google의 비밀값은 저장소나 채팅에 올리지 않습니다. 올렸다면 지우는 것으로 끝내지 말고 폐기하고 새로 발급합니다.

## 4. 주간 리그와 친구

[league.sql](league.sql)을 Supabase SQL Editor에서 한 번 실행하면 리그 탭이 열립니다. 실행하기 전에는 "리그를 준비하고 있습니다"로 보이고 나머지 기능은 그대로 됩니다. 하루 점수는 3.7부터 좋은 사건 10개까지만 더합니다. 되돌리는 명령은 파일 끝에 적어 두었습니다.

- 표는 모두 직접 접근을 막았고, 로그인한 이용자가 정해진 함수로만 읽고 씁니다.
- 한 주는 한국 시간 월요일 0시에 시작합니다. 정산은 새 주에 처음 들어온 사람의 요청이 한 번만 처리하므로 예약 작업이 필요 없습니다.
- 점수는 게임 화면이 계산해 보냅니다. 서버는 없는 사건, 0에서 100을 벗어난 점수, 같은 날 중복 점수를 거르지만 화면을 조작해 만든 점수까지는 가려내지 못합니다. 상금이나 실물 보상을 걸려면 서버 채점이 먼저 필요합니다.

## 5. 공개 전 보안 (3.7)

[league_v4.sql](league_v4.sql)을 schema.sql, league.sql, league_v3.sql 다음에 한 번 실행합니다. 여러 번 실행해도 됩니다. **게임 3.7을 올리기 전에 먼저 실행합니다.** 3.6 게임은 이 파일을 실행한 뒤에도 그대로 됩니다. 막는 것과 못 막는 것, 이용자를 차단하는 방법은 [SECURITY.md](../emtforge/SECURITY.md)에 있습니다.

Supabase 관리 화면에서 확인할 것: Authentication의 Providers에서 **Google만 켜고 Email은 끕니다.** 켜져 있으면 아무 메일로나 계정을 대량으로 만들 수 있습니다. 서버 함수도 Google 계정만 받도록 막아 두었습니다.

## 알아둘 점

- 무료 프로젝트는 7일 동안 이용이 거의 없으면 멈춥니다. 1년 안에 관리 화면에서 다시 켤 수 있습니다.
- 끄려면 설정 파일의 on을 false로 바꿉니다. 이용자 기기의 기록은 남습니다.
- 저장 항목은 프로필 1개와 진행 중인 훈련 1개입니다. 탈퇴하면 계정과 함께 지워집니다.

출처: [Google 로그인](https://supabase.com/docs/guides/auth/social-login/auth-google), [무료 프로젝트 정지](https://supabase.com/docs/guides/platform/free-project-pausing.md)
