// EMTforge 로그인 설정. 비어 있으면 로그인 없이 기기에만 저장한다.
// key 에는 Supabase 의 공개 키(sb_publishable_...)만 넣는다.
// sb_secret_ 키나 service_role 키, 데이터베이스 비밀번호는 절대 넣지 않는다.
// 켜기 전에 privacy.html 의 노란 빈칸을 모두 채운다. 순서: docs/account/SETUP.md
window.EMT_ACCOUNT = {
  url: "",
  key: "",
  ways: ["kakao", "google"], // 이메일 인증번호는 발송 서버를 연결한 뒤 "email" 추가
};
