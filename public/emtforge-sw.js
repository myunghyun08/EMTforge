// EMTforge 오프라인 저장. 화면 파일은 항상 인터넷에서 먼저 받고, 연결이 없거나 4초 안에 답이 없을 때만 저장해 둔 것을 쓴다.
// 로그인 서버(Supabase)로 가는 요청은 건드리지 않는다.
// 열어 둔 화면이 이 숫자를 보고 새 버전이 나왔는지 안다. src 의 APP_VER 과 늘 같게 올린다
const VERSION = "3.8.10";
const CACHE = "emtforge-v48";
const PAGES = ["emtforge.html", "emtforge-config.js", "emtforge.webmanifest", "emtforge-192.png", "privacy.html", "terms.html"];
const CDN = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PAGES.map((p) => new Request(p, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("emtforge-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const keep = async (key, res) => {
  if (res && (res.ok || res.type === "opaque")) (await caches.open(CACHE)).put(key, res.clone()).catch(() => {});
  return res;
};

async function fresh(req, key, event) {
  // 브라우저가 10분 동안 들고 있는 옛 파일을 쓰지 않고 바뀌었는지 꼭 물어본다
  const net = fetch(req.url, { cache: "no-cache" }).then((r) => keep(key, r));
  event.waitUntil(net.catch(() => {}));
  const saved = await caches.match(key);
  if (!saved) return net;
  const late = new Promise((y) => setTimeout(() => y(saved), 4000));
  return Promise.race([net.catch(() => saved), late]);
}

self.addEventListener("fetch", (e) => {
  const { request: req } = e;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    // 주소 뒤의 ?f= 같은 값과 로그인 값은 저장 이름에 넣지 않는다
    if (PAGES.some((p) => u.pathname.endsWith("/" + p))) e.respondWith(fresh(req, u.origin + u.pathname, e));
  } else if (CDN.includes(u.hostname)) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((x) => keep(req, x))));
  }
});
