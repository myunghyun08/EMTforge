// EMTforge 로그인 설정. on 이 false 이면 로그인 없이 기기에만 저장한다.
// key 에는 Supabase 의 공개 키(sb_publishable_...)만 넣는다. 공개 키는 저장소에 있어도 된다.
// sb_secret_ 키나 service_role 키, 데이터베이스 비밀번호는 절대 넣지 않는다.
// 켜기 전에 Google 등록을 마치고 privacy.html 의 노란 빈칸을 모두 채운다. 순서: docs/account/SETUP.md
window.EMT_ACCOUNT = {
  on: true,
  url: "https://azjqpsuhstcdxxjesvke.supabase.co",
  key: "sb_publishable_viaUCRUdjq0v6D3a177mJQ_uJZ0NOv2",
  ways: ["google"],
  // 오류 제보를 받을 공개 연락처. 개인정보 처리방침에 적은 주소와 같다. 비우면 내용 복사만 된다
  help: "hyun23348@gmail.com",
};
