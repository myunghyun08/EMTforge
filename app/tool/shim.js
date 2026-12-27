/* 규칙이 기대하는 바깥 환경을 최소한으로 흉내 낸다. 화면은 여기 없고, 그림 명령은 목록으로 모아 Flutter 에 넘긴다 */
var globalThis_ = globalThis;
if (typeof console === 'undefined') globalThis.console = { log(){}, error(){}, warn(){} };
const localStorage = { getItem(){ return null; }, setItem(){}, removeItem(){} };
const performance = { now:() => Date.now() };
let innerWidth = 390, innerHeight = 760;
const window = { devicePixelRatio:3 };
class Image { set src(v){ const [k, w, h] = v.split('|'); this.k = k; this.width = +w; this.height = +h; if (this.onload) this.onload(); } }
// 그림판 : 실제로 칠하지 않고 명령을 적는다. 다른 그림판을 붙일 때는 그때까지의 명령을 통째로 넣는다
let cvN = 0; const CVDEF = {};
class Rec {
  constructor(cv){ this.cv = cv; this.L = []; this.f = '#000'; this.op = 'source-over'; }
  set fillStyle(v){ this.f = v; } get fillStyle(){ return this.f; } set imageSmoothingEnabled(v){}
  set globalCompositeOperation(v){ if (v !== this.op) { this.op = v; this.L.push(['o', v]); } } get globalCompositeOperation(){ return this.op; }
  clearRect(){ this.L = []; } fillRect(x, y, w, h){ this.L.push(['r', this.f, x, y, w, h]); }
  save(){ this.L.push(['s']); } restore(){ this.L.push(['u']); } translate(x, y){ if (x || y) this.L.push(['t', x, y]); } scale(x, y){ this.L.push(['c', x, y]); }
  setTransform(){ this.L.push(['z']); } beginPath(){ this.p = []; } rect(x, y, w, h){ this.p.push(x, y, w, h); } clip(){ this.L.push(['k', this.p]); }
  drawImage(i, ...a){
    const W = i.width, H = i.height, [sx, sy, sw, sh, x, y, w, h] = a.length === 2 ? [0, 0, W, H, a[0], a[1], W, H] : a.length === 4 ? [0, 0, W, H, ...a] : a;
    if (i.k && i instanceof Image) return void this.L.push(['i', i.k, sx, sy, sw, sh, x, y, w, h]);
    if (i.k) { const id = 'cv:' + i.k; CVDEF[id] = CVDEF[id] || { w:W, h:H, l:i.c.L }; return void this.L.push(['v', id, sx, sy, sw, sh, x, y, w, h]); }
    this.L.push(['b', i.c.L.slice(), sx, sy, sw, sh, x, y, w, h]);
  }
}
class Cv { constructor(){ this.width = 158; this.height = 112; this.c = new Rec(this); } getContext(){ return this.c; } }
const document = { createElement:() => new Cv(), documentElement:{ classList:{ contains:() => false } } };
const ic = k => k;
