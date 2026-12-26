# 도메인 연결 순서

도메인을 산 뒤에 합니다. 예시는 `emtforge.com` 입니다. 게임 코드에서 고칠 곳은 `build.mjs`(프로젝트 파일 `emtforge/wip-v31`)의 `SITE` 한 줄입니다.

## 먼저 정할 것

- **광고를 붙일 거라면 호스팅부터 정합니다.** GitHub Pages 는 온라인 사업이나 상거래가 중심인 사이트의 무료 호스팅으로 쓸 수 없다고 안내하고, 한 달 100 GB 의 권장 한도가 있습니다. 광고 수입이 목적이면 Cloudflare Pages 같은 곳으로 옮기는 편이 안전합니다. ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits))
- **로그인하지 않은 이용자의 기록은 새 주소로 따라가지 않습니다.** 브라우저가 기록을 주소별로 따로 보관하기 때문입니다. 연결하기 1주 전부터 "로그인하거나 기록 파일을 받아 두세요"를 첫 화면에 띄웁니다. 로그인한 이용자는 새 주소에서 다시 로그인하면 됩니다.

## 순서

1. `build.mjs` 의 `SITE` 를 `https://emtforge.com/public/` 으로 바꾸고 빌드합니다. 친구 초대 주소, 공유 그림, 대표 주소가 함께 바뀝니다.
2. 저장소의 `index.html`, `404.html`, `robots.txt`, `sitemap.xml` 의 주소를 바꿉니다.
3. Supabase 의 Authentication, URL Configuration 에서 Site URL 을 새 주소로 바꾸고 Redirect URLs 에 `https://emtforge.com/public/emtforge.html` 을 더합니다. 옛 주소는 한동안 남겨 둡니다.
4. Google Cloud 의 Clients 에서 Authorized JavaScript origins 에 `https://emtforge.com` 을 더합니다. Redirect URI(Supabase 주소)는 그대로입니다. Branding 의 홈페이지와 개인정보 처리방침 주소도 바꿉니다.
5. 도메인 회사에서 DNS 를 넣고, GitHub 저장소의 Settings, Pages 에 도메인을 적습니다. 인증서가 나오면 Enforce HTTPS 를 켭니다. 다른 사람이 도메인을 가로채지 못하게 GitHub 계정 설정에서 도메인 확인(Verify)도 합니다.
6. 새 주소에서 로그인, 저장, 친구 초대, 설치를 휴대전화로 확인합니다.

되돌리기: GitHub 의 Pages 설정에서 도메인을 지우고 1번을 되돌립니다.
