# 로그인 켜는 방법

게임 쪽 기능은 모두 들어 있습니다. 아래 설정을 마치기 전에는 로그인 버튼이 보이지 않고, 기록은 기기에만 저장됩니다. 2026-12-24 기준 공식 문서를 확인해 적었습니다.

## 1. Supabase 프로젝트 만들기

1. https://supabase.com 에서 가입하고 새 프로젝트를 만듭니다. 지역은 서울(Northeast Asia, Seoul)을 고릅니다.
2. SQL Editor 에 [schema.sql](schema.sql) 내용을 붙여 넣고 실행합니다.
3. Authentication의 URL Configuration에서 Site URL과 Redirect URLs에 게임 주소를 넣습니다.
   `https://myunghyun08.github.io/pulse-skill-up/public/emtforge.html`

기존 Lovable 연결 파일은 건드리지 않았고, 이 로그인과 관계가 없습니다.

## 2. 카카오

1. https://developers.kakao.com 에서 앱을 만들고 카카오 로그인을 켭니다.
2. Supabase의 Kakao 설정 화면에 나온 Callback URL을 카카오의 Redirect URI에 등록합니다.
3. REST API 키와 Client Secret을 **Supabase 화면에만** 입력합니다.
4. 동의항목은 닉네임과 프로필 사진만 켭니다. 이메일은 비즈 앱에서만 받을 수 있으므로, Supabase에서 "Allow users without an email"을 켭니다.

## 3. Google

1. https://console.cloud.google.com 에서 OAuth 클라이언트(웹)를 만듭니다.
2. Supabase의 Google 설정 화면에 나온 Callback URL을 승인된 리디렉션 URI에 등록합니다.
3. 클라이언트 ID와 보안 비밀번호를 **Supabase 화면에만** 입력합니다.

## 4. 이메일 (선택)

Supabase 기본 발송은 프로젝트 팀원에게만, 시간당 2통까지 보냅니다. 일반 이용자에게 보내려면 별도 메일 발송 서비스(SMTP)를 연결해야 합니다. 연결한 뒤 "Magic link or OTP"와 "Confirm sign up" 메일 양식에 `{{ .Token }}`을 넣고 설정 파일의 ways에 "email"을 추가합니다.

## 5. 켜기

1. [public/privacy.html](../../public/privacy.html)의 노란 칸을 채우고 첫머리의 초안 문구를 지웁니다.
2. [public/emtforge-config.js](../../public/emtforge-config.js)에 프로젝트 주소와 공개 키(`sb_publishable_`로 시작)를 넣습니다. 공개 키는 저장소에 있어도 됩니다.
3. `sb_secret_` 키, service_role 키, 데이터베이스 비밀번호, 카카오와 Google의 비밀값은 저장소나 채팅에 올리지 않습니다. 올렸다면 지우는 것으로 끝내지 말고 폐기하고 새로 발급합니다.

## 알아둘 점

- 무료 프로젝트는 7일 동안 이용이 거의 없으면 멈춥니다. 1년 안에 관리 화면에서 다시 켤 수 있습니다.
- 끄려면 설정 파일의 url을 비웁니다. 이용자 기기의 기록은 남습니다.
- 저장 항목은 프로필 1개와 진행 중인 훈련 1개입니다. 탈퇴하면 계정과 함께 지워집니다.

출처: [카카오 로그인](https://supabase.com/docs/guides/auth/social-login/auth-kakao), [메일 발송 제한](https://supabase.com/docs/guides/auth/auth-smtp), [이메일 인증번호](https://supabase.com/docs/guides/auth/auth-email-passwordless), [무료 프로젝트 정지](https://supabase.com/docs/guides/platform/free-project-pausing.md)
