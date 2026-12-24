# 로그인 켜는 방법

게임 쪽 기능은 모두 들어 있습니다. 아래 설정을 마치기 전에는 로그인 버튼이 보이지 않고, 기록은 기기에만 저장됩니다. 2026-12-24 기준 공식 문서를 확인해 적었습니다.

## 1. Supabase 프로젝트 만들기

1. https://supabase.com 에서 가입하고 새 프로젝트를 만듭니다. 지역은 서울(Northeast Asia, Seoul)을 고릅니다.
2. SQL Editor 에 [schema.sql](schema.sql) 내용을 붙여 넣고 실행합니다.
3. Authentication의 URL Configuration에서 Site URL과 Redirect URLs에 게임 주소를 넣습니다.
   `https://myunghyun08.github.io/pulse-skill-up/public/emtforge.html`

기존 Lovable 연결 파일은 건드리지 않았고, 이 로그인과 관계가 없습니다.

## 2. Google

1. https://console.cloud.google.com 에서 프로젝트를 만들고 Google Auth Platform을 엽니다.
2. Audience는 External로 두고, 누구나 로그인하게 하려면 게시 상태를 Production으로 바꿉니다. 권한은 openid, email, profile만 씁니다.
3. Clients에서 Web application 클라이언트를 만듭니다.
   - Authorized JavaScript origins: `https://myunghyun08.github.io`
   - Authorized redirect URIs: Supabase의 Google 설정 화면에 나온 Callback URL
4. 만들어진 Client ID와 Client Secret을 **Supabase의 Authentication > Providers > Google 화면에만** 입력하고 켭니다.

## 3. 켜기

1. [public/privacy.html](../../public/privacy.html)의 노란 칸을 채우고 첫머리의 초안 문구를 지웁니다.
2. [public/emtforge-config.js](../../public/emtforge-config.js)에 프로젝트 주소와 공개 키(`sb_publishable_`로 시작)를 넣습니다. 공개 키는 저장소에 있어도 됩니다.
3. `sb_secret_` 키, service_role 키, 데이터베이스 비밀번호, Google의 비밀값은 저장소나 채팅에 올리지 않습니다. 올렸다면 지우는 것으로 끝내지 말고 폐기하고 새로 발급합니다.

## 알아둘 점

- 무료 프로젝트는 7일 동안 이용이 거의 없으면 멈춥니다. 1년 안에 관리 화면에서 다시 켤 수 있습니다.
- 끄려면 설정 파일의 url을 비웁니다. 이용자 기기의 기록은 남습니다.
- 저장 항목은 프로필 1개와 진행 중인 훈련 1개입니다. 탈퇴하면 계정과 함께 지워집니다.

출처: [Google 로그인](https://supabase.com/docs/guides/auth/social-login/auth-google), [무료 프로젝트 정지](https://supabase.com/docs/guides/platform/free-project-pausing.md)
