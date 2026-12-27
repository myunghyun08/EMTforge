(function(){
/* 자동으로 만든 파일. 손으로 고치지 않는다 : app/tool/build_rules.mjs */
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

/* =====================================================================
   1. 공통 유틸 · 저장(Persistence)
   저장 키와 기존 필드(xp, completedCases, historyLogs, nickname, avatar, coins, skills)는
   이전 버전과 동일하게 유지하고, 새 필드(settings, v2)만 더한다.
   ===================================================================== */
const STORE_KEY = 'emtforge_merged_v1';
const DEFAULT_PROFILE = { xp:0, completedCases:{}, historyLogs:[], nickname:'', avatar:'🧑‍⚕️', coins:120, skills:{}, settings:{ grade:1, diff:'normal', sound:true, vol:1, buzz:true, big:false, calm:false, surge:true, exp:true }, v2:{ best:{}, tutorial:false } };
let Profile = structuredCloneSafe(DEFAULT_PROFILE);
function structuredCloneSafe(o){ return JSON.parse(JSON.stringify(o)); }
function loadProfile(){
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (s && typeof s === 'object') {
      Profile = { ...structuredCloneSafe(DEFAULT_PROFILE), ...s };
      Profile.settings = { ...DEFAULT_PROFILE.settings, ...(s.settings || {}) };
      Profile.v2 = { ...structuredCloneSafe(DEFAULT_PROFILE.v2), ...(s.v2 || {}) };
      if (!Profile.skills || typeof Profile.skills !== 'object') Profile.skills = {};
      if (!Array.isArray(Profile.historyLogs)) Profile.historyLogs = [];
      if (!Profile.completedCases || typeof Profile.completedCases !== 'object') Profile.completedCases = {};
    }
  } catch (e) { /* 저장소를 쓸 수 없는 환경에서는 메모리에서만 동작 */ }
}
let saveProfile = function(){ try { localStorage.setItem(STORE_KEY, JSON.stringify(Profile)); } catch (e) { /* 무시 */ } };

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const jong=w=>{ const c=String(w).charCodeAt(String(w).length-1)-44032; return c>=0&&c<11172?c%28:0; }, ro=w=>w+(jong(w)&&jong(w)!==8?'으로':'로'), eul=w=>w+(jong(w)?'을':'를');   // 앞말 받침에 맞는 조사
const mmss = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0'); };
function mulberry(a){ const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; f.s = a; let t = Math.imul(a ^ a>>>15, 1|a); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; }; f.s = a; return f; }

const RANKS = [
  { min:0, title:'수습 구급대원' }, { min:150, title:'전임 응급구조사' }, { min:350, title:'현장 선임대원' },
  { min:600, title:'수석 응급구조사' }, { min:900, title:'교관급 대원' }, { min:1600, title:'지도 교관' }
];
const dept = () => Profile.v2.dept === 'pt' ? 'pt' : 'emt', tcOn = () => Profile.v2.dept === 'tc';   // TCCC 는 홈만 따로 있고 학습, 리그, 상점은 응급구조과 것을 같이 쓴다
function rankInfo(){   // 응급구조과와 물리치료과는 경험치와 직급을 따로 센다
  const pt = dept() === 'pt', L = pt ? PT_RANKS : RANKS, xp = pt ? PTS().xp : Profile.xp;
  let i = 0; L.forEach((r,k) => { if (xp >= r.min) i = k; });
  const c = L[i], n = L[i+1];
  return { i, xp, cur:c, next:n, pct: n ? Math.round((xp-c.min)/(n.min-c.min)*100) : 100 };
}
const SKILLS = [
  { id:'scene', name:'현장평가', cats:['scene'] }, { id:'primary', name:'1차 평가', cats:['primary'] },
  { id:'secondary', name:'2차 평가·감시', cats:['vitals','exam'] }, { id:'bleed', name:'지혈·외상', cats:['trauma'] },
  { id:'treat', name:'기도·순환·약물', cats:['airway','circ','meds','ob'] }, { id:'transport', name:'이송', cats:['move'] }
];
const skillLv = id => clamp(Math.floor(Number(Profile.skills[id]) || 1), 1, 5);
function skillMul(cat){ const s = SKILLS.find(x => x.cats.includes(cat)); return s ? 1 - (skillLv(s.id)-1)*0.05 : 1; }
const DIFFS = {
  easy:{ label:'쉬움', desc:'다음 행동 안내 · 잠금 이유 표시', guide:true, hints:true, pauseSheets:true },
  normal:{ label:'보통', desc:'안내 없이 스스로 우선순위 판단', guide:false, hints:true, pauseSheets:true },
  hard:{ label:'어려움', desc:'힌트 없음 · 선택하는 동안에도 시간이 흐름', guide:false, hints:false, pauseSheets:false }
};

/* =====================================================================
   2. 시뮬레이션 상태 · 시계(Simulation Clock)
   S.t 는 시뮬레이션 초. 실제 시간과는 speedNow() 배율로만 연결된다.
   ===================================================================== */
let S = null;
const UI = { fail(){}, popup(){}, toast(){}, render(){}, compare(){}, say(){}, sfx(){}, end(){}, anim(){}, ask(){} };   // 엔진은 화면을 직접 알지 못한다

function newPatient(d, i){
  const p = {
    i, def:d, id:'P'+(i+1), name:d.name, age:d.age, sex:d.sex, wt:d.wt, hidden:!!d.hidden,
    base:{ hr:75, sbp:125, rr:15, spo2:98, temp:36.6, ...(d.base||{}) },
    c:{ bleedExt:0, bleedInt:0, lost:0, vol:0, fb:0, edema:0, secret:0, lung:0, spasm:0, otx:0, tptx:0, drive:1, pump:1, vaso:0, icp:0, con:0, pain:0, anx:0, glu:105, temp:36.6, seiz:false, fatigue:0, ...(d.c||{}) },
    v:{}, m:{}, mon:{}, find:{}, known:{}, dev:{ tq:null }, done:{}, cnt:{}, orders:{}, meds:[], fx:[], notes:[], asked:{},
    posture:d.posture || 'supine', clothed:true, ar:null, say:null, last:null, loaded:false, gone:false, trend:[], low:{}, rep:{}, neo:!!d.neo, tag:null
  };
  p.v = { hr:p.base.hr, sbp:p.base.sbp, dbp:Math.round(p.base.sbp*.63), rr:p.base.rr, spo2:p.base.spo2, etco2:38, gcs:15, temp:p.c.temp };
  for (let k=0;k<600;k++) physio(p, 1, true);       // 초기 원인 상태에 맞는 활력징후로 수렴
  if (d.arrest) { startArrest(p, d.arrest.rhythm, d.arrest); p.v.spo2 = 40; p.v.gcs = 3; p.v.hr = p.v.sbp = p.v.dbp = p.v.rr = 0; p.v.etco2 = 6; }
  if (d.init) Object.assign(p.v, d.init);
  p.c.lost = (d.c && d.c.lost) || 0; p.c.fatigue = 0;
  return p;
}

function startSim(sc, grade, diff, seed){
  seed = seed === undefined ? Math.floor(Math.random()*1e9) : seed;
  S = {
    sc, grade, diff, D:DIFFS[diff], seed, rng:mulberry(seed), t:0, paused:false, sheet:false, ff:0, over:false,
    pts:[], cur:0, flags:{}, log:[], errs:[], acts:[], hosp:null, eta:0, etaTotal:0, trans:false, arrived:false, tev:null, tevDone:[],
    actors:{ me:{ id:'me', name:'나', task:null, hold:null }, kim:{ id:'kim', name:'김 대원', task:null, hold:null }, park:{ id:'park', name:'박 대원', task:null, hold:null } },
    ems2:null, sceneRisk:sc.risk || null, impression:null, data:{}
  };
  S.pts = sc.patients.map(newPatient);
  S.unl = {}; S.sg = newSurge(seed, diff); S.hq = newHosp(seed, diff, sc); S.watch = []; S.crewN = {}; S.fld = newField(sc, seed, diff); S.gear = newGear(seed, diff, sc); S.road = null; S.door = sc.door ? { ...sc.door, open:false, due:0, call:Infinity } : null; Object.assign(S, newUnit(sc));
  if (sc.start) sc.start(S);
  log('sys', `현장 도착 · ${sc.place}`);
  return S;
}
const P = () => S.pts[S.cur];
// 심정지 환자 앞에서 가만히 있으면 시간이 더 빨리 간다. 알아차리지 못한 심정지는 1분 뒤부터
const idleArrest = () => S.pts.some(p => p.ar && !p.gone && !p.hidden && (p.ar.seen || p.ar.noflow > 60));
function speedNow(){
  if (!S || S.paused || S.over) return 0;
  if (S.sheet) return S.D.pauseSheets ? 0 : 1;
  return (S.actors.me.task ? 9 : S.trans ? 7 : idleArrest() ? 4 : 2) * speedX();
}
// 배속 : 1x 는 기본 흐름. 위급한 변화가 생기면 S.ff=0 으로 1x 로 돌아온다
const SPEEDS = [1,3,5,10];
const speedX = () => SPEEDS.includes(S.ff) ? S.ff : 1;
let acc = 0;
function advance(real){                       // 실제 경과(초) → 시뮬레이션 경과
  let dt = real * speedNow(); if (!dt) return;
  acc += dt;
  while (acc >= 0.5) { acc -= 0.5; tick(0.5); if (!S || S.over) return; }
}
function tick(dt){ if (!S || S.over) return;
  S.t += dt;
  S.pts.forEach(p => { if (p.hidden || p.gone) return; if (S.sc.tick) S.sc.tick(p, S, dt); physio(p, dt); });
  runActors(dt);
  runTransport(dt);
  runEvents(); checkTev(); runWatch(); runSurge();
  if (Math.floor(S.t) !== S.lastSec) {
    S.lastSec = Math.floor(S.t);
    S.pts.forEach(p => { if (p.hidden || p.gone || S.over) return; if (p.ar) arrestClock(p); else if (p.neo) neoClock(p); else infarctClock(p); }); if (S.over) return;
    observe(); chatter(P());
    if (S.lastSec % 5 === 0) S.pts.forEach(p => { if (!p.hidden && !p.gone) p.trend.push({ t:S.t, hr:p.ar?0:p.v.hr, sbp:p.ar?0:p.v.sbp, spo2:p.v.spo2, gcs:p.v.gcs, rr:p.ar?0:p.v.rr }); });
    S.pts.forEach(p => { if (p.mon.nibp && !p.gone && S.t - (p.m.sbp ? p.m.sbp.t : -999) >= 180) { measure(p,'sbp'); log('vit', `자동 혈압 ${bpText(p)}`, p); } });
  }
}
function log(k, text, p, extra){ S.log.push({ t:S.t, k, text, p:p ? p.i : -1, ...(extra||{}) }); }
function err(sev, text, why, p){                 // sev: crit(환자 안전) | warn(판단) | tech(술기)
  const key = text; if (S.errs.some(e => e.key === key && S.t - e.t < 25)) return;
  S.errs.push({ key, sev, text, why, t:S.t, p:p ? p.i : -1 }); log('err', text, p);
}

/* =====================================================================
   3. 환자 상태 엔진(Patient State Engine)
   원인(c: 실혈·기도폐쇄·기관지수축·혈관확장·펌프기능…) → 활력징후(v) 를 한 방향으로 계산한다.
   처치는 원인이나 보조장치(dev)만 바꾸고 활력징후를 직접 덮어쓰지 않는다.
   계수는 교육용으로 단순화한 값이며 임상 예측 모델이 아니다.
   ===================================================================== */
const DRUG_CURVE = (age, onset, peak, end) => age < onset ? 0 : age < peak ? (age-onset)/(peak-onset) : age < end ? 1 - 0.5*(age-peak)/(end-peak) : 0;
function fxSum(p, key){ let s = 0; p.fx.forEach(f => { if (f.k === key) s += f.a * DRUG_CURVE(S ? S.t - f.t : 0, f.on, f.pk, f.end); }); return s; }
const isHeldAirway = p => !!(p.dev.sga || p.dev.ett || p.dev.opa || p.dev.npa || p.dev.manual);
function o2Factor(p){
  const o = p.dev.o2; if (S && S.gear && S.gear.dry && !p.hidden && !p.gone) return p.dev.bvm ? .15 : 0; if (p.dev.bvm) return p.dev.bvm.o2 ? .95 : .15;
  if (p.dev.vent) return p.tubeOut ? 0 : .9; if (!o) return 0;
  if (o.type === 'nc') return .06*o.flow;
  if (o.type === 'mask') return clamp(.05*o.flow, .15, .5);
  return o.flow >= 10 ? .88 : .35;
}
function airwayPatency(p){
  const c = p.c, adv = p.dev.sga || p.dev.ett; if (p.tubeOut) return .06;
  const tongue = p.v.gcs <= 8 && !isHeldAirway(p) && p.posture !== 'recovery' ? .5 : 0;
  const edema = p.dev.ett ? 0 : clamp(c.edema - fxSum(p,'edema'), 0, 1);
  return 1 - Math.max(tongue, c.fb, edema, adv ? Math.max(0, c.secret - .28)*1.3 : c.secret*.8);
}
function physio(p, dt, init){
  if (p.neo) return neoPhysio(p, dt);
  const c = p.c, v = p.v, b = p.base, k = tau => 1 - Math.exp(-dt/tau), mv = (key, T, tau) => { v[key] += (T - v[key]) * k(tau); };
  if (p.ar) return arrestPhysio(p, dt);
  if (!init) {
    c.lost += (c.bleedExt + c.bleedInt + (c.bleedJ||0)) * dt/60;
    if (c.gluT !== undefined && c.gluT !== null) { c.glu += (c.gluT - c.glu)*k(70); if (Math.abs(c.gluT - c.glu) < 2) c.gluT = null; }
    if (p.dev.manual && S && S.t - p.dev.manual > 100 && !p.dev.bvm) { p.dev.manual = null; if (v.gcs <= 8 && !isHeldAirway(p)) UI.toast('warn','기도 유지 풀림','손으로 연 기도가 다시 처졌습니다. 기도기나 회복자세로 유지하세요.'); }
    const iv = p.dev.bag;
    if (iv && iv.left > 0) { const q = Math.min(iv.left, iv.rate*dt/60); iv.left -= q; c.vol += q*.45; p.fluid = (p.fluid||0) + q; if (iv.left <= 0) { log('vit', `수액 ${iv.ml} mL 주입 완료 · 혈압과 호흡음 재평가 필요`, p); UI.toast('info', '수액 주입 완료', '혈압·호흡음을 다시 확인하세요.'); p.dev.bag = null; } }
    if (c.temp > 20) { const T = coolTo(p); if (T !== null) c.temp += (T - c.temp) * dt/ (coldCase(p) ? 10800 : p.dev.blanket ? 2600 : 2400); }
  }
  const child = p.age < 12, blood = p.wt * (child ? 80 : p.def.preg ? 90 : 70);
  const loss = clamp((c.lost - c.vol)/blood, 0, .6);
  const vaso = clamp(c.vaso - fxSum(p,'vaso'), 0, 1), spasm = clamp(c.spasm - fxSum(p,'spasm'), 0, 1);
  const pat = airwayPatency(p); p.pat = pat; p.spasmNow = spasm; p.vasoNow = vaso; p.lossNow = loss;
  const mech = (1 - spasm*.55) * (1 - (p.dev.seal ? c.otx*.25 : c.otx)*.45) * (1 - c.tptx*.75);
  const drive = clamp(c.drive * (c.seiz ? .6 : 1) * (1 - c.icp*.3) * (1 - c.fatigue), 0, 1);
  const bvm = p.dev.bvm, assist = bvm || p.dev.vent;
  const vent = pat * mech * (assist ? Math.max(drive, bvm ? bvm.q : .97) : drive);
  p.ventNow = vent;
  let def = (c.lung + c.tptx*.3)*32 + (1 - vent)*48;
  def *= 1 - .62*o2Factor(p);
  const spT = clamp(b.spo2 - def, 30, 100);
  mv('spo2', spT, spT < v.spo2 ? (c.fb > .9 ? 95 : 55) : 32);
  const hyp = Math.max(0, 93 - v.spo2), hot = Math.max(0, c.temp - 37.2);
  const fear = c.anx * (p.calm ? .45 : 1), pain = c.pain * (p.splinted ? .65 : 1) * (1 - clamp(fxSum(p,'pain'),0,.8));
  p.painNow = pain;
  let hrT = b.hr + Math.min(78, loss*(child?260:210)) + vaso*48 + Math.min(40, hyp*1.1) + pain*1.3 + fear*5 + hot*9 + c.tptx*45 + fxSum(p,'hr') + (c.seiz ? 35 : 0) - c.icp*30;
  if (v.spo2 < 60) hrT = Math.min(hrT, 40 + (v.spo2 - 45)*4);
  const fLoss = loss < (child ? .25 : .15) ? 1 - loss*.35 : (child ? .91 : .945) - (loss - (child ? .25 : .15))*2.3;
  let sT = b.sbp * Math.max(.2, fLoss) * (1 - vaso*.44) * (.42 + .58*c.pump) * (1 - c.tptx*.42) + pain*1.3 + c.icp*45 + fxSum(p,'sbp');
  if (p.posture === 'legs') sT += loss > .1 || vaso > .2 ? 6 : 1;
  if ((p.posture === 'fowler' || p.posture === 'sit') && (loss > .18 || vaso > .35)) sT -= 9;
  if (p.def.preg && p.posture === 'supine') sT -= 10;
  if (v.spo2 < 60) sT *= .75;
  let rT = (b.rr + clamp((97 - spT)*.45, 0, 14) + loss*34 + vaso*7 + spasm*13 + pain*.5 + fear*2 + hot*2 + c.tptx*12) ;
  if (c.fb > .9) rT = 34;
  const cf = coldFx(c.temp); if (cf) { hrT += cf.hr; sT += cf.sbp; rT += cf.rr; }          // 체온이 낮으면 떨다가, 더 식으면 맥박과 숨이 함께 처진다
  rT = clamp(rT, 4, child ? 60 : 44) * (drive < .95 ? drive : 1); if (p.dev.vent) rT = 12; else if (bvm && drive < .6) rT = bvm.rate;
  mv('hr', clamp(hrT, 28, child ? 210 : 178), 28); mv('sbp', clamp(sT, 30, 225), 38); v.dbp = v.sbp * (vaso > .3 ? .5 : loss > .15 ? .7 : .62); mv('rr', rT, 18);
  const eff = Math.max(.15, vent * Math.pow(Math.max(.2, v.rr/b.rr), .55));
  mv('etco2', clamp(38/eff, 16, 92) * (v.sbp < 75 ? .68 : 1), c.fb > .9 ? 110 : 25);
  let con = 1 - Math.max(0,(72 - v.sbp)/45) - Math.max(0,(80 - v.spo2)/34) - c.icp*.75 - c.con - Math.max(0,(v.etco2 - 62)/60);
  if (p.def.arterial) con -= Math.max(0, loss - .3)*2.4;                              // 뿜는 동맥 출혈 : 피의 30%를 넘게 잃으면 혈압이 바닥나기 전부터 멍해진다
  if (c.glu < 60) con -= (60 - c.glu)/36*.72; if (cf) con -= cf.con;
  if (c.seiz) con = 0;
  mv('gcs', 3 + 12*clamp(con, 0, 1), init ? 5 : 22);
  v.temp = c.temp;
  if (!init) {
    if (v.rr > 30 && (spasm > .3 || c.tptx > .3 || c.edema > .4)) c.fatigue = Math.min(.75, c.fatigue + dt*(p.posture === 'supine' ? .00075 : .00042) * (o2Factor(p) > .4 ? .6 : 1)); else c.fatigue = Math.max(0, c.fatigue - dt*.001);
    p.low.o2 = v.spo2 < 72 ? (p.low.o2||0) + dt*Math.pow((72 - v.spo2)/10, 1.3) : Math.max(0, (p.low.o2||0) - dt); p.low.bp = v.sbp < 54 ? (p.low.bp||0) + dt*(54 - v.sbp)/12 : Math.max(0, (p.low.bp||0) - dt);
    if (v.temp > 40.5) { c.pump = Math.max(.35, c.pump - dt*.00016); c.con = Math.min(.95, c.con + dt*.0001); }   // 식히지 않은 열사병은 심장과 뇌를 계속 해친다
    if (p.refib && S && S.t >= p.refib) { p.refib = 0; return startArrest(p, 'VF', {}); }
    if (p.low.o2 > 420) startArrest(p, 'PEA', { cause:'저산소증' }); else if (p.low.bp > 45) startArrest(p, 'PEA', { cause: loss > .25 ? '저혈량' : '순환허탈' });
  }
}
function gcsParts(p){
  const g = clamp(Math.round(p.v.gcs), 3, 15), T = { 15:[4,5,6],14:[4,4,6],13:[4,4,5],12:[3,4,5],11:[3,3,5],10:[3,2,5],9:[2,2,5],8:[2,2,4],7:[1,2,4],6:[1,1,4],5:[1,1,3],4:[1,1,2],3:[1,1,1] };
  let [e,vv,m] = T[g]; if (p.def.aphasia) vv = Math.min(vv, 3); return { e, v:vv, m, g:e+vv+m };
}
function avpu(p){ if (p.ar) return 'U'; const g = p.v.gcs; return g >= 13.5 ? 'A' : g >= 9.5 ? 'V' : g >= 5 ? 'P' : 'U'; }
function level(p){ return { A:'A', V:'C', P:'P', U:'U' }[avpu(p)]; }        // 반응 대사 선택용
const canTalk = p => !p.hidden && !p.neo && !p.ar && p.v.gcs >= 9.5 && p.c.fb < .6 && !p.c.seiz && !p.dev.bvm;
const hasPulse = p => !p.ar;
const bpText = p => p.m.sbp ? (p.m.sbp.v ? `${p.m.sbp.v}/${p.m.sbp.d}` : '측정 안 됨') : '--';

/* --- 심정지 --- */
function startArrest(p, rhythm, o){
  o = o || {}; const h = p.arHist; p.ar = { rhythm, r0:rhythm, t0:S ? S.t : 0, cause:o.cause || '', noflow:o.noflow || 0, flow:0, cyc:0, shocks:0, epi:[], ready:null, seen:false, q:0, rosc:o.rosc || null, analyzed:0 };
  if (h) Object.assign(p.ar, { r0:h.r0, t0:h.t0, cause:h.cause || o.cause || '', noflow:h.noflow, flow:h.flow*.6, shocks:h.shocks, epi:h.epi, seenAt:h.seenAt, cprAt:h.cprAt, shockAt:h.shockAt, again:(h.again||0)+1 });
  p.c.seiz = false; p.low = {};
  if (S) { log('evt', '[상태 변화] 심정지', p, { hide:true }); S.data.arrests = (S.data.arrests||0) + 1; if (o.cause === '에피네프린 과량') p.ar.seen = false; }
}
function cprActor(p){ return S ? Object.values(S.actors).find(a => a.hold && a.hold.k === 'cpr' && a.hold.p === p.i) : null; }
function arrestPhysio(p, dt){
  const v = p.v, a = p.ar, act = cprActor(p), k = 1 - Math.exp(-dt/12);
  let q = 0;
  if (act) { act.hold.t += dt; q = (act.hold.q || 1) * (act.hold.t > 150 ? .72 : 1) * cprEnv(p); a.noflow += dt*(1-q)*.4; a.flow += dt*q; a.cyc += dt*q; } else a.noflow += dt;
  a.q = q; a.vent = airwayPatency(p) > .6 && (p.dev.bvm || p.dev.vent) ? 1 : 0;
  v.hr = a.rhythm === 'VF' ? 0 : a.rhythm === 'PEA' ? 46 : 0; v.sbp = 0; v.dbp = 0; v.rr = 0; v.gcs = 3; v.temp = p.c.temp;
  v.spo2 += ((q ? (a.vent ? 78 : 62) : 30) - v.spo2)*k*.4; v.etco2 += ((q ? 6 + 13*q*(a.vent||.6)*(.35 + .65*viab(a)) : 3) - v.etco2)*k;
  if (S && !S.over) rhythmFade(p);
}
function tryRosc(p, shocked){
  const a = p.ar, cold = coldCase(p) && p.c.temp < 30; let pr;
  if (a.rhythm === 'VF') pr = shocked ? .12 + .3*clamp(a.cyc/110,0,1) + .16*(a.shocks-1) + (a.epi.length ? .16 : 0) + (a.vent ? .06 : 0) : 0;
  else {
    const fixed = p.c.fb < .3 && (p.c.bleedExt + p.c.bleedInt + (p.c.bleedJ||0)) < 40 && p.c.tptx < .5;
    pr = fixed && a.cyc > 40 ? (a.cause === '저산소증' ? .15 : a.cause === '익수' ? .2 : a.cause === '저혈량' ? .045 : .07) * (a.vent ? 1 : .35) * (a.epi.length ? 1 : .8) : .008;   // 2분마다 한 번. 원인을 풀어도 많은 환자가 돌아오지 않는다
  }
  pr = Math.min(pr, .42) * viab(a) * (cold ? .3 : 1) * (a.rhythm === 'ASY' ? .4 : 1) * Math.pow(.92, Math.max(0, a.shocks-2));                          // 표준 처치를 해도 회복은 보장되지 않는다(교육용 확률)
  a.cyc = 0; a.analyzed = S.t;
  if (a.rosc && a.rosc.minShocks > a.shocks) pr = 0;
  if (S.rng() < pr) { rosc(p); return true; }
  return false;
}
function rosc(p){
  const a = p.ar; p.roscAt = S.t; p.arHist = a; p.ar = null;
  Object.values(S.actors).forEach(x => { if (x.hold && x.hold.k === 'cpr' && x.hold.p === p.i) x.hold = null; });
  p.v.hr = 118; p.v.sbp = 94; p.v.spo2 = 88; p.v.etco2 = 48; p.v.rr = 6; p.v.gcs = 3.4;
  const V = viab(a); p.refib = a.r0 === 'VF' && !a.again && S.rng() < .25 ? S.t + 60 + 240*S.rng() : 0;   // 돌아온 심장이 다시 멈추기도 한다
  p.c.con = Math.max(p.c.con, .78); p.c.drive = .35; p.c.pump = Math.min(p.c.pump, V < .5 ? .52 : .72); p.c.vaso = Math.min(p.c.vaso,.3); p.c.spasm = Math.min(p.c.spasm,.35);
  if (a.cause === '저혈량') p.c.vol += 500;
  log('good', '자발순환 회복(ROSC) · 맥박 촉지', p);
  UI.popup('good', '맥박이 돌아왔습니다', '경동맥이 촉지되고 호기말 이산화탄소가 올랐습니다. 자발호흡은 약합니다. 기도·환기를 유지하고 혈압·의식·12유도 심전도를 재평가하세요.');
}
/* --- 신생아 단순 모델 --- */
function neoPhysio(p, dt){
  const v = p.v, c = p.c, age = S ? S.t - (p.born||0) : 0, k = 1 - Math.exp(-dt/20);
  if (!S || !p.born) { v.hr = 90; v.rr = 10; v.spo2 = 60; v.temp = 37; v.gcs = 8; v.sbp = 60; v.dbp = 35; v.etco2 = 40; return; }
  const stim = p.done.neo_dry ? 1 : 0, bvm = p.dev.bvm ? 1 : 0, wait = p.done.neo_dry ? 0 : age;
  c.vig = clamp((c.vig === undefined ? .45 : c.vig) + dt*(stim ? .012 : bvm ? .008 : wait > 40 ? -.0035 : 0), .05, 1);
  v.hr += ((60 + 85*c.vig) - v.hr)*k; v.rr += ((c.vig < .2 ? 0 : 12 + 34*c.vig) - v.rr)*k;
  v.spo2 += ((bvm || c.vig > .5 ? Math.min(94, 62 + age/60*5) : 58) - v.spo2)*k; v.gcs = c.vig > .6 ? 15 : c.vig > .3 ? 10 : 5;
  c.temp += ((p.dev.blanket || p.dev.skin ? 36.9 : 33.5) - c.temp)*dt/1500; v.temp = c.temp;
}

/* =====================================================================
   4. 평가 엔진(Assessment) : 측정해야만 화면에 숫자가 생긴다
   ===================================================================== */
function measure(p, key){
  const v = p.v, r = Math.round, t = S.t, n = () => (S.rng()-.5)*2;
  if (key === 'sbp') { p.m.sbp = v.sbp < 40 ? { v:0, d:0, t } : { v:r(v.sbp + n()*2), d:r(v.dbp + n()*2), t }; }
  else if (key === 'gcs') { const g = gcsParts(p); p.m.gcs = { ...g, t }; }
  else if (key === 'temp') p.m.temp = { v:(Math.round(v.temp*10)/10).toFixed(1), t };
  else if (key === 'glu') p.m.glu = { v:r(p.c.glu), t };
  else p.m[key] = { v:r(v[key]), t };
  keepHist(p, key);
}
function liveVal(p, key){                      // 연속 감시 중이면 현재값, 아니면 마지막 측정값
  const mon = !(S && S.gear && S.gear.off) && { hr:p.mon.ecg || p.mon.spo2, spo2:p.mon.spo2, etco2:p.mon.etco2, rr:p.mon.etco2 || p.mon.ecg }[key];
  if (mon) { if (key === 'spo2' && (p.ar || p.v.sbp < 55)) return { v:'신호약함', live:true }; if (key === 'hr' && p.ar && !p.mon.ecg) return { v:'--', live:true }; if (key === 'rr' && p.ar) return { v:0, live:true }; return { v:Math.round(p.v[key]), live:true }; }
  return p.m[key] ? { v:p.m[key].v, t:p.m[key].t } : null;
}
function know(p, key, text, src, conf){ p.known[key] = p.known[key] || []; if (!p.known[key].some(k => k.src === src)) p.known[key].push({ text, src, conf, t:S.t }); }

/* =====================================================================
   5. 행동 엔진(Action Engine) + 전제조건 엔진(Prerequisite)
   버튼 숨김과 무관하게 request()/begin() 에서 항상 lockReason() 을 다시 검사한다.
   ===================================================================== */
const ACT = {};
function lockReason(a, p, actor){
  if (!S || S.over) return '훈련이 진행 중이 아닙니다.';
  if (p.hidden) return '아직 접촉할 수 없는 환자입니다.';
  if (p.gone) return '다른 구급대에 인계한 환자입니다.';
  if (shutNow() && !a.door && !(a.scene && a.cat === 'scene')) return '문이 잠겨 있어 아직 환자에게 갈 수 없습니다.';
  if (a.scene && (S.trans || S.depT && a.id !== 'depart')) return a.id === 'depart' ? '이미 이송 중입니다.' : '현장에서만 할 수 있는 행동입니다.';
  if (a.neoOnly && !p.neo) return '신생아에게만 적용합니다.';
  if (p.neo && !a.neo) return '신생아에게 적용하지 않는 행동입니다.';
  const tr = trapped(a.id, p); if (tr) return tr;
  for (const g of (a.need || [])) { const r = g(p, S, actor); if (r && r[0] !== '~') return r; }
  if (a.once && p.done[a.id]) return '이미 완료했습니다.';
  if (a.sonce && S.flags[a.id]) return '이미 완료했습니다.';
  return null;
}
/* 막지 않는 위험 목록. 실행은 되고 결과(부작용·실패·임무 실패)로 이어진다 */
function softOf(a, p, actor){
  const L = [], add = (k,t) => { if (!L.some(x => x.k === k)) L.push({ k, t }); };
  if (a.oos) add('scope', a.oos); else if (a.lv === 1 && S.grade === 2) add('scope', '1급 응급구조사 업무입니다. 2급 업무범위(별표 14)에 없습니다.');
  if (a.mc && !p.orders[a.mc]) add('order', `의사 지시 없이 시행: ${a.nm}`);
  for (const g of (a.need || [])) { const r = g(p, S, actor); if (r && r[0] === '~') { const i = r.indexOf('|'); if (r.slice(1,i) !== 'free') add(r.slice(1,i), r.slice(i+1)); } }
  return L;
}
function actorBusy(actor, a, p){
  const x = S.actors[actor];
  if (actor === 'park' && parkDrives()) return '박 대원은 운전 중입니다.';
  if (x.task) return `${x.name} : ${ACT[x.task.id].nm} 진행 중`;
  if (x.hold && !(a && a.id === 'cpr_stop')) return `${x.name} : ${x.hold.k === 'cpr' ? '가슴압박' : x.hold.k === 'bvm' ? 'BVM 환기' : '경추 도수고정'} 중`;
  return null;
}
function durOf(a, p, by){ const d = typeof a.dur === 'function' ? a.dur(p) : a.dur; return Math.max(2, Math.round(d * skillMul(a.cat) * crewMul(by) * siteMul(a, p))); }
function begin(id, pi, par, actor){
  const a = ACT[id], p = S.pts[pi]; actor = actor || 'me';
  const r = lockReason(a, p, actor); if (r) return { ok:false, reason:r };
  const b = actorBusy(actor, a, p); if (b) return { ok:false, reason:b };
  if (softOf(a, p, actor).some(x => x.k === 'scene') && !S.flags.scene) { hazard('rush'); if (S.over) return { ok:false, fail:true }; }
  if (id === 'scene' && par && par.bad) { hazard('wrong', par.bad); if (S.over) return { ok:false, fail:true }; }
  const hit = tenseHit(id, p, actor); if (hit) return hit;
  par = par || {}; S.actors[actor].task = { id, p:pi, par, t:0, dur:durOf(a, p, actor) + kitTrip(id, p) + siteAdd(id, p, par) + (a.more ? a.more(par, p) : 0) };
  if (actor !== 'me') log('crew', `${S.actors[actor].name}에게 지시: ${a.nm}`, p);
  return { ok:true };
}
function cancelTask(actor){ const x = S.actors[actor]; if (!x.task) return; log('sys', `${x.name} · ${ACT[x.task.id].nm} 중단`, S.pts[x.task.p]); carryOff(S.pts[x.task.p]); x.task = null; }
function runActors(dt){
  for (const x of Object.values(S.actors)) {
    if (!x.task) continue;
    x.task.t += dt; if (roughNow()) x.task.rough = (x.task.rough||0) + dt;
    if (x.task.t >= x.task.dur) { const T = x.task; x.task = null; S.curT = T; complete(T, x); if (S) S.curT = null; if (!S || S.over) return; }
  }
}
/* --- 위험한 선택의 결과 --- */
const WHY = {
  avpu:'첫 접촉은 의식 확인입니다. 반응 단계가 기도 위험과 다음 순서를 정합니다.', air:'기도가 막혀 있으면 뒤의 처치가 모두 소용없습니다.', br:'호흡을 봐야 산소가 필요한지, 환기가 필요한지 갈립니다.', ci:'맥박과 피부는 혈압보다 먼저 쇼크를 알려 줍니다.',
  alg:'약물 투여 전에는 알레르기를 확인합니다.', cs:'척추 손상을 배제하지 못한 환자는 머리와 목을 계속 지지합니다.', wait:'정해진 간격과 재평가를 거쳐야 과량과 압박 중단을 막을 수 있습니다.', glu:'의식저하의 원인은 저혈당만이 아닙니다. 측정한 뒤 투여합니다.', bp:'니트로글리세린은 혈압을 떨어뜨립니다. 투여 직전 혈압이 기준입니다.', pde:'발기부전 치료제와 질산염을 함께 쓰면 심한 저혈압이 옵니다.', over:'간격과 최대 횟수를 넘기면 혈압이 급격히 떨어집니다.',
  dead:'심정지에서는 압박과 제세동이 다른 모든 행동보다 먼저입니다.', skip:'순서를 건너뛴 이유를 설명할 수 있어야 합니다.', kit:'멸균포, 겸자, 마른 수건이 없으면 감염과 체온 저하 위험이 커집니다.', wet:'젖은 신생아는 몇 분 안에 체온을 잃습니다.', fbmove:'기도가 막힌 환자는 몇 분을 버티지 못합니다. 그 자리에서 해결합니다.', nocpr:'인계가 끝날 때까지 압박을 이어 갑니다.', order:'의료법령상 약물과 정맥로는 의사의 구체적인 지시를 받아 시행합니다(법 제42조, 개별 적용은 검토 필요).'
};
function missionFail(o){ S.fail = { t:S.t, ...o }; S.over = true; S.ff = 0; log('err', '임무 실패: ' + o.title); UI.fail(S.fail); }
function hazard(kind, bad){                     // 현장 안전을 확인하지 않았거나 위험한 접근을 고른 결과
  const h = (S.sc.hz || {})[kind] || (S.sc.hz || {}).rush; S.flags.scene = S.t; S.flags.sceneSkip = kind;
  const why = bad && bad[0] ? bad[0].why : '환자에게 가기 전에 멈춰서 보고, 위험을 통제한 뒤 접근합니다.';
  err('crit', kind === 'rush' ? '현장 안전 확인 없이 접근' : '현장 안전: ' + (bad[0].t), why, null);
  if (!h) return;
  if (h.fail) return missionFail({ kind:h.kind, title:h.title, text:h.text, why:h.why || why, tip:S.sc.scene.o.find(x => x[1])[0] });
  if (h.fx) h.fx(S.pts[S.sc.focus||0], S); UI.sfx('alarm'); UI.popup('danger', h.title, h.text);
}
function strike(a, p, why){
  S.viol = (S.viol||0) + 1; err('crit', '업무범위 위반: ' + a.nm, why, p);
  if (S.viol >= 2) { missionFail({ kind:'law', title:'업무 배제', text:'업무범위를 벗어난 처치가 두 번째로 확인되어 상황실이 현장 활동을 중단시켰습니다. 환자는 다른 구급대가 이어받습니다.', why, tip:'할 수 있는 처치를 빠르게 하고, 나머지는 의료지도와 이송으로 해결합니다.' }); return { ok:false, msg:'' }; }
  UI.popup('danger', '업무범위 위반', `${a.nm}, ${a.oos ? '응급구조사' : '2급 응급구조사'} 업무가 아닙니다. 지도의사가 바로 중단시켰고 활동일지에 남았습니다. 한 번 더 반복하면 현장에서 배제됩니다.`);
  return { ok:false, msg:'지도의사가 중단시켰습니다. 처치 효과 없이 시간만 지났습니다.', side:why };
}
const OVERDOSE = {
  epi:() => '심근 산소요구량이 크게 늘었습니다. 회복돼도 부정맥 위험이 남습니다.',
  ntg:(p,k) => { p.fx.push({ k:'sbp', a:-26*k, t:S.t, on:15, pk:80, end:1200 }); return '환자 얼굴이 하얗게 질리고 혈압이 급격히 떨어집니다.'; },
  neb:(p,k) => { p.fx.push({ k:'hr', a:Math.min(45, 16*k), t:S.t, on:20, pk:150, end:1500 }); p.c.anx += 1.5; return '손이 떨리고 심장이 심하게 뜁니다.'; },
  dex:() => '혈당이 필요 이상으로 치솟습니다. 혈관 자극 통증도 호소합니다.',
  fluid:(p,k) => { p.c.lung = Math.min(.95, p.c.lung + .12*k); if (p.c.bleedInt > 20) p.c.bleedInt *= 1.25; return '숨소리에 물 끓는 소리가 섞이기 시작합니다. 출혈이 있다면 더 늘 수 있습니다.'; }
};
function applyRisk(a, p, soft, par, x, run){
  const has = k => soft.find(z => z.k === k); let z;
  if (!S.flags.ppe && !S.flags.expo && !['scene','move'].includes(a.cat) && a.id !== 'talk') {
    S.flags.expo = S.t; const wet = p.def.bleedText || p.def.wound || p.c.secret > .3 || p.def.preg;
    err(wet ? 'crit' : 'warn', '보호장비 없이 환자 접촉', '장갑, 마스크, 보안경은 환자에게 닿기 전에 착용합니다. 노출되면 즉시 씻고 보고합니다.', null);
    if (wet) UI.popup('danger', '체액에 노출됐습니다', '맨손에 환자의 피와 체액이 묻었습니다. 급히 장갑을 꼈지만 노출 보고와 감염 검사 대상입니다.'); S.flags.ppe = S.t; S.flags.ppeLate = 1;
  }
  if ((z = has('scope'))) return strike(a, p, z.t);
  soft.forEach(s => { if (WHY[s.k]) { p.skp = p.skp || {}; const once = ['avpu','air','br','ci','alg','cs'].includes(s.k); if (once && p.skp[s.k]) return; p.skp[s.k] = 1; err(['bp','pde','over','fbmove','nocpr','order','cs'].includes(s.k) ? 'crit' : 'warn', s.t, WHY[s.k], p); } });
  if (has('order')) UI.toast('warn', '지시 없이 시행했습니다', '의사 지시 기록이 없습니다. 활동일지에 남습니다.');
  if (p.skp && p.skp.avpu && !p.done.avpu) p.done.avpu = S.t;
  if (has('dead') && p.ar) return { ok:false, msg:'심정지 상태라 의미 있는 결과를 얻지 못했습니다. 그사이 소생술이 늦어졌습니다.', next:'가슴압박, 제세동' };
  if ((z = has('gag'))) { p.c.secret = Math.max(p.c.secret, .6); err('crit', `맥박이 있는 환자에게 ${a.nm}`, '구역반사가 남은 환자에서는 구토와 흡인, 후두경련을 일으킵니다. 별표 14도 심폐소생술을 위한 기도유지로 범위를 정합니다.', p); return { ok:false, msg:z.t, side:'입안에 구토물이 가득합니다.', next:'흡인', re:'*심하게 구역질하며 토한다.', anim:'vomit' }; }
  if ((z = has('harm'))) { p.c.pain = Math.min(10, p.c.pain + 2.5); if (a.id === 'npa') p.c.secret = Math.max(p.c.secret, .3); err('crit', `필요 없는 처치로 환자에게 해를 줌: ${a.nm}`, a.ind, p); return { ok:false, msg:z.t, anim:'flinch' }; }
  if ((z = has('ind'))) { err('warn', `적응증이 아닌 처치: ${a.nm}`, a.ind, p); return { ok:false, msg:z.t, re:'' }; }
  const bad = a.id === 'scene' ? [] : (par && par.bad) || [];
  bad.forEach(b => err('tech', `${a.nm}: ${b.t}`, b.why, p));
  if (bad.length && !a.badRun) { p.c.pain = Math.min(10, p.c.pain + .6); if (a.id === 'tq') p.dev.press = null; return { ok:false, msg:'술기가 잘못되어 효과가 없습니다. ' + bad[0].why, next:'다시 시도' }; }
  let over = '';
  if (a.dose && par && par.v !== undefined) {
    const [lo, hi] = a.dose.ok(p), v = par.v;
    if (v < lo - 1e-6) { err('warn', `${a.nm} 용량 부족: ${v} ${a.dose.u}`, `이 상황의 교육용 범위는 ${+lo.toFixed(1)}~${+hi.toFixed(1)} ${a.dose.u}입니다.`, p); over = '용량이 부족해 효과가 약합니다.'; }
    else if (v > hi + 1e-6) { err(v >= hi*2 ? 'crit' : 'warn', `${a.nm} 용량 과다: ${v} ${a.dose.u}`, `이 상황의 교육용 범위는 ${+lo.toFixed(1)}~${+hi.toFixed(1)} ${a.dose.u}입니다.`, p); over = OVERDOSE[a.id] ? OVERDOSE[a.id](p, Math.min(4, v/hi)) : ''; }
    const n = p.fx.length, r = run(); if (v < lo) p.fx.slice(n).forEach(f => { f.a *= v/lo; }); if (over) { r.side = over; } return r;
  }
  const n = p.fx.length, r = run();
  if (a.id === 'epipen' && has('wait')) { p.fx.push({ k:'hr', a:22, t:S.t, on:20, pk:120, end:700 }); r.side = '맥박이 치솟고 손이 심하게 떨립니다.'; }
  if (/^ntg/.test(a.id) && has('over')) { p.fx.push({ k:'sbp', a:-30, t:S.t, on:15, pk:80, end:900 }); r.side = '환자가 어지럽다며 고개를 떨굽니다.'; }
  if (has('cs') && r.ok !== false) { p.c.pain = Math.min(10, p.c.pain + 1); r.side = '목이 움직였습니다. 환자가 찌릿한 느낌을 호소합니다.'; }
  if (has('wet')) p.c.temp -= .6;
  if (bad.length) { const w = a.badRun(p, S, bad, n); if (w) r.side = w; }
  return r;
}
function complete(T, x){
  const a = ACT[T.id], p = S.pts[T.p], r0 = lockReason(a, p, x.id);
  if (r0 && !a.force) { log('sys', `${a.nm} 완료하지 못함 · ${r0}`, p); UI.toast('warn', a.nm + ' 중단', r0); return; }
  const lv = level(p), soft = softOf(a, p, x.id), r = applyRisk(a, p, soft, T.par, x, () => a.run(p, S, T.par, x) || {}); if (!S || S.over) { if (S && S.flags.handoff) S.acts.push({ id:T.id, t:S.t, p:T.p, by:x.id, ok:true, par:T.par }); return; }
  if (r.ok !== false) watchEffect(p, T.id);
  if (r.ok !== false && x.id !== 'me') { S.crewN = S.crewN || {}; S.crewN[x.id] = (S.crewN[x.id]||0) + 1; }
  if (r.ok !== false) { p.done[T.id] = p.done[T.id] || S.t; p.cnt[T.id] = (p.cnt[T.id]||0) + 1; if (a.sonce) S.flags[T.id] = S.t; }
  S.acts.push({ id:T.id, t:S.t, p:T.p, by:x.id, ok:r.ok !== false, par:T.par });
  const reac = r.re !== undefined ? r.re : reactionFor(a, p, lv);
  p.last = { nm:a.nm, by:x.name, ok:r.ok !== false, msg:r.msg || '', re:reac, side:r.side || '', next:r.next || a.next || (S.D.guide ? guideOf(T.id)[2] : ''), t:S.t };
  log(r.ok === false ? 'bad' : 'act', `${a.nm} — ${r.msg || '완료'}`, p, { by:x.name, id:T.id });
  if (reac) speak(p, reac); if (p.chn) p.chn.at = Math.max(p.chn.at, S.t + 16);
  if (r.anim || a.anim) UI.anim(p, r.anim || a.anim);
  UI.sfx(r.ok === false ? 'bad' : 'ok');
  if (r.side) UI.toast('warn', '주의', r.side);
  if (x.id !== 'me' && (p !== P() || S.ask || r.say || r.ok === false)) UI.toast('crew', `${x.name} 보고`, r.say || `${a.nm}, ${pickLine(r.ok === false ? FAILV : DONEV, 1)} ${r.msg || ''}`);
  if (r.then) r.then();
  UI.render(true);
}
function speak(p, text){ const nv = text.startsWith('*'); const t = nv ? text.slice(1) : breathless(p, text); p.say = { text:t, nv, t:S.t, id:(p.say ? p.say.id : 0)+1 }; log(nv ? 'nv' : 'say', t, p); }
function breathless(p, s){                      // 호흡곤란이 심하면 문장이 끊긴다
  if (p.v.rr < 28 && p.v.spo2 > 88) return s;
  const w = s.split(' '); if (w.length < 3) return s;
  const n = p.v.spo2 < 84 || p.v.rr > 34 ? 1 : 2; let o = '';
  w.slice(0, n === 1 ? 6 : 12).forEach((x,i) => { o += x + ((i+1) % n === 0 && i < w.length-1 && !/[….,!?]$/.test(x) ? '… ' : ' '); }); return o.trim() + (w.length > (n===1?6:12) ? '…' : '');
}
function reactionFor(a, p, lv){
  if (p.ar) return a.arRe || '';
  if (p.neo) return '';
  if ((lv === 'A') && a.id === 'reass' && p.trend.length > 14 && !styleOf(p)) { const o = p.trend[p.trend.length-13], w = (o.sbp - p.v.sbp > 7 && p.v.sbp < 105) || o.spo2 - p.v.spo2 > 3, b = p.v.spo2 - o.spo2 > 3 || (p.v.sbp - o.sbp > 7 && o.sbp < 100); if (w) return pickLine(WORSE, 1); if (b) return pickLine(BETTER, 1); if (p.painNow > 5) return pickLine(STILLP, 1); }
  if (lv === 'A' && ['airway','breath'].includes(a.id) && (p.v.rr > 28 || p.v.spo2 < 90) && !styleOf(p)) return pickLine(HARDBR, 1);
  const arr = v => (Array.isArray(v) ? v : v ? [v] : []).filter(v => typeof v === 'string'), pr = p.def.re && p.def.re[a.id], own = pr && !p.cnt[a.id] ? arr(typeof pr === 'string' ? (lv === 'A' || lv === 'C' ? pr : null) : pr[lv]) : [];
  let x = own.length ? pickLine(own, 1) : sayFor(a, p, lv, arr(a.re && a.re[lv]));
  if (x && !x.startsWith('*') && !canTalk(p)) x = p.v.gcs >= 13 ? pickLine(['*말 대신 고개를 작게 끄덕인다.', '*말로 대답하지 못한다.', '*대답하려다 숨이 막혀 손만 들어 보인다.', '*눈으로만 대답한다.'], 1) : '*말로 대답하지 못한다.';
  return x || '';
}

/* =====================================================================
   6. 동료 엔진 : 관찰·보고·심정지 자동 대응
   ===================================================================== */
function crewSay(p, key, msg, kind, gap){ if (S.t - (p.rep[key] === undefined ? -999 : p.rep[key]) < (gap||120)) return; p.rep[key] = S.t; msg = crewVary(key, msg); log('crew', '동료 보고: ' + msg, p); UI.toast(kind || 'crew', `${S.actors[S.trans || !actorBusy('kim') ? 'kim' : 'park'].name} 보고`, (S.pts.filter(x => !x.hidden).length > 1 ? `[${p.name}] ` : '') + msg); UI.sfx('alert'); }
function observe(){
  if (!S.flags.scene) return;
  S.pts.forEach(p => {
    if (p.hidden || p.gone || p.neo) return;
    if (p.ar) {
      if (!p.ar.seen && p.done.avpu && p.ar.noflow - (p.arHist ? p.arHist.noflow : 0) >= 6) declareArrest(p, '김 대원');
      else if (!p.ar.seen && !p.done.avpu && S.diff !== 'hard') { if (p.ar.noflow > 20) crewSay(p, 'still', pickLine(S.diff === 'easy' ? CREWV.stillE : CREWV.stillN, 1), 'danger', 45); }
      else if (p.ar.seen && !cprActor(p) && S.t - (p.ar.warn||0) > 20) { p.ar.warn = S.t; const free = ['kim','park'].find(x => !actorBusy(x)); if (free) startCpr(p, free, 1, true); else UI.toast('danger','압박 중단','가슴압박을 하는 사람이 없습니다.'); }
      const a = p.ar, act = cprActor(p);
      if (act && act.hold.t > 125) { const o = ['kim','park'].find(x => x !== act.id && !actorBusy(x)); if (o) { const q = 1; act.hold = null; S.actors[o].hold = { k:'cpr', p:p.i, t:0, q }; log('crew', `압박자 교대 → ${S.actors[o].name}`, p); UI.toast('crew','압박자 교대', S.actors[o].name + '이 이어받았습니다.'); } }
      return;
    }
    if (!p.done.avpu) return;
    const g = avpu(p), order = 'AVPU'; if (p.rep.lv && order.indexOf(g) > order.indexOf(p.rep.lv)) { crewSay(p, 'con'+g, { V:'환자가 처집니다. 불러야 대답해요.', P:'의식이 떨어집니다! 통증에만 반응합니다.', U:'환자 반응이 없습니다! 호흡과 맥박을 확인하세요!' }[g], 'danger', 60); } p.rep.lv = g;
    if (p.mon.spo2 && p.v.spo2 < 90) crewSay(p, 'spo2', `산소포화도 ${Math.round(p.v.spo2)}%까지 떨어졌습니다.`, 'danger', 150);
    else if (!p.mon.spo2 && p.v.spo2 < 84) crewSay(p, 'cyan', '입술이 파랗습니다. 산소화를 확인해 주세요.', 'danger', 150);
    if (p.m.sbp && p.m.sbp.v < 90 && S.t - p.m.sbp.t < 3) crewSay(p, 'bp', `혈압 ${bpText(p)}, 저혈압입니다.`, 'danger', 200);
    if (p.c.bleedExt > 60 && p.find.bleed) crewSay(p, 'bleed', '출혈이 계속됩니다! 지혈부터 해야 합니다!', 'danger', 60);
    if (p.v.hr < 55 && p.v.spo2 < 70 && p.v.gcs < 9) crewSay(p, 'brady', '맥박이 느려지고 있습니다. 이대로면 심장이 멈춥니다!', 'danger', 60);
    if (p.v.gcs < 9 && p.v.rr < 9 && !p.dev.bvm && !p.dev.vent) crewSay(p, 'rr', '호흡이 너무 느리고 얕습니다. 환기 보조가 필요합니다.', 'danger', 90);
  });
}
function declareArrest(p, who){
  p.ar.seen = true; if (p.ar.again) p.ar.seen2 = S.t; else p.ar.seenAt = S.t; S.ff = 0;
  log('evt', `${who}: 무반응·무호흡·무맥 확인, 심정지`, p);
  UI.sfx('alarm');
  const k = S.actors.kim; let msg = '무반응, 정상 호흡 없음, 맥박 촉지 안 됨.';
  if (who !== '나' || S.diff !== 'hard') { k.task = null; k.hold = null; startCpr(p, 'kim', 1, true); msg += ' 김 대원이 바로 가슴압박을 시작했습니다. 자동심장충격기를 붙이고 기도·환기를 맡으세요.'; }
  UI.popup('danger', p.ar.again ? '다시 심정지!' : '심정지!', msg);
}
function startCpr(p, actor, q, auto){
  Object.values(S.actors).forEach(x => { if (x.hold && x.hold.k === 'cpr' && x.hold.p === p.i) x.hold = null; });
  const x = S.actors[actor]; x.hold = { k:'cpr', p:p.i, t:0, q }; if (p.posture !== 'supine') p.posture = 'supine';
  p.done.cpr = p.done.cpr || S.t; if (!p.ar.cprAt) p.ar.cprAt = S.t;
  log('act', `가슴압박 시작 (${x.name})${auto ? ' · 자동 대응' : ''}`, p, { by:x.name });
}

/* =====================================================================
   7. 이벤트 · 이송 엔진
   ===================================================================== */
function runEvents(){
  const E = S.sc.events || []; S.evDone = S.evDone || {};
  E.forEach((e,i) => {
    if (S.evDone[i]) return; const p = S.pts[e.p||0]; if (p.gone) return;
    if (e.at !== undefined && S.t < e.at) return; if (e.trans !== undefined && !(S.trans && 1 - S.eta/S.etaTotal >= e.trans)) return;
    if (e.when && !e.when(p, S)) return;
    S.evDone[i] = true; if (e.prob !== undefined && S.rng() > e.prob) return;
    S._ev = i; e.run(p, S);
  });
  if (S.ems2 && !S.ems2.here && S.t >= S.ems2.at) { S.ems2.here = true; log('sys','추가 구급대 도착'); UI.popup('info','추가 구급대 도착','두 번째 구급차가 도착했습니다. 인계할 환자를 선택한 뒤 [추가 구급대에 인계]를 실행하세요.'); }
}
function runTransport(dt){
  const k = runSite(dt); runHosp(); if (!S.trans) return; S.eta -= dt*k;
  if (S.eta <= 0) arriveAt();
}
function tevent(p, title, msg, solved, hint){ S.tev = { ev:S._ev, p:p.i, title, msg, solved, hint, t:S.t }; S.ff = 0; log('evt', `이송 중 이벤트: ${title}`, p); UI.popup('danger', title, msg); }
function checkTev(){ if (S.tev && S.tev.solved(S.pts[S.tev.p], S)) { log('good', `이송 중 이벤트 대응 완료: ${S.tev.title}`, S.pts[S.tev.p]); UI.toast('good','대응 완료', S.tev.title); S.tevDone.push({ ...S.tev, end:S.t }); S.tev = null; } }

/* =====================================================================
   7-1. 진행 저장 · 이어하기 : 함수(시나리오·판정식)는 저장하지 않고 다시 연결한다
   ===================================================================== */
const RUN_KEY = 'emtforge_run_v1', RUN_VER = 2;
function snapshot(){
  if (!S || S.over) return null;
  const o = { ver:RUN_VER, id:S.sc.id, at:Date.now(), rs:S.rng.s, hosp:S.hosp ? hospIx(S.hosp) : -1, tev:S.tev ? { ...S.tev, solved:undefined } : null };
  ['grade','diff','seed','t','cur','flags','log','errs','acts','eta','etaTotal','trans','arrived','actors','ems2','impression','data','unl','evDone','depT','hospAt','arrT','hintN','viol','lastSec','tevDone','sg','watch','crewN','hq','hx','stuck','at','hintL','hintC','askN','pre','fld','gear','road','door'].forEach(k => { o[k] = S[k]; });
  o.pts = S.pts.map(p => ({ ...p, def:undefined }));
  return JSON.stringify(o, (k,v) => typeof v === 'function' ? undefined : v === Infinity ? 1e9 : v);
}
function restoreRun(str){
  const o = JSON.parse(str), sc = CASES.find(c => c.id === o.id); if (!sc || o.ver !== RUN_VER) return null;
  S = { sc, D:DIFFS[o.diff], paused:false, sheet:false, ff:0, over:false, sceneRisk:null, ...o, tev:null };
  S.rng = mulberry(o.rs); S.hq = S.hq || newHosp(o.seed, o.diff, sc); S.fld = S.fld || newField(sc, o.seed, o.diff); S.gear = S.gear || newGear(o.seed, 'easy', sc); if (S.door && !S.door.open) S.door.call = S.door.call === undefined || S.door.call >= 1e9 ? Infinity : S.door.call; S.hosp = o.hosp >= 0 ? hospList(S)[o.hosp] : null;
  S.pts = o.pts.map((p,i) => ({ ...p, def:sc.patients[i] }));
  if (o.tev) {                                   // 이벤트 판정식 되찾기: 복제본에서 같은 이벤트를 다시 만들어 판정 함수만 가져온다
    const live = S, u = { ...UI }; let f = null;
    try { S = { ...live, log:[], rng:() => .5, pts:live.pts.map(p => ({ ...structuredCloneSafe({ ...p, def:undefined }), def:p.def })) }; ['popup','toast','render','sfx'].forEach(k => { UI[k] = () => {}; }); sc.events[o.tev.ev].run(S.pts[sc.events[o.tev.ev].p||0], S); f = S.tev && S.tev.solved; } catch (x) { f = null; }
    S = live; Object.assign(UI, u); S.tev = f ? { ...o.tev, solved:f } : null;
  }
  return S;
}

/* =====================================================================
   7-2. 경과 엔진 : 처치 전후 비교, 처치 효과 보고, 돌발 악화, 단계별 시간, 동료 숙련도
   여기서도 활력징후를 직접 바꾸지 않는다. 원인(c)과 장치(dev)만 바꾸고 결과는 physio 가 계산한다.
   ===================================================================== */
const TX_CAT = ['airway','circ','trauma','meds','ob'], NOT_TX = ['medctl','tqcheck','blood','ob_exam','ob_kit','neo_apgar','bvm_stop','cpr_stop'];
const isTx = id => ACT[id] && (TX_CAT.includes(ACT[id].cat) && !NOT_TX.includes(id) || id === 'cspine');

/* --- 정상 범위(나이별) : 좋아졌는지 나빠졌는지 방향을 정할 때만 쓴다. 소아 값은 PALS 활력징후 표 --- */
function normOf(p){
  const a = p.age;
  if (p.neo) return { hr:[100,160], rr:[30,60], spo2:[90,100] };
  const o = a < 3 ? { hr:[98,140], rr:[22,37], sbp:[86,106] } : a < 6 ? { hr:[80,120], rr:[20,28], sbp:[89,112] } : a < 12 ? { hr:[75,118], rr:[18,25], sbp:[97,115] } : { hr:[60,100], rr:[12,20], sbp:[100,140] };
  return { ...o, spo2:[94,100], gcs:[15,15] };
}
const VS_STEP = { hr:6, rr:3, sbp:6, spo2:2, gcs:1 };
function better(p, k, v0, v1){                 // 1 좋아짐, -1 나빠짐, 0 비슷
  const n = normOf(p)[k]; if (!n || v0 === undefined || v1 === undefined) return 0;
  const d = v => v < n[0] ? n[0]-v : v > n[1] ? v-n[1] : 0, x = d(v0) - d(v1);
  return Math.abs(v1-v0) < VS_STEP[k] ? 0 : x > 0 ? 1 : x < 0 ? -1 : 0;
}
/* --- ABCDE 를 지금 상태에서 읽는다 : [글, 점수 0 나쁨 ~ 2 좋음] --- */
function abcde(p){
  const v = p.v, pat = p.pat === undefined ? 1 : p.pat, vt = p.ventNow === undefined ? 1 : p.ventNow, held = p.dev.ett ? '기관내튜브' : p.dev.sga ? '성문외기도기' : p.dev.opa ? '입인두기도기' : p.dev.npa ? '코인두기도기' : p.dev.manual ? '손으로 개방' : '';
  const A = pat > .85 ? ['열려 있음',2] : pat > .5 ? ['좁아져 있음',1] : ['거의 막힘',0]; if (held) A[0] += ` · ${held}`;
  const B = p.dev.bvm || p.dev.vent ? ['환기를 돕는 중',vt > .6 ? 2 : 1] : vt > .75 ? [p.v.rr > normOf(p).rr[1]+8 ? '빠르지만 깊이는 충분' : '충분히 쉼',2] : vt > .45 ? ['힘들게 쉼',1] : ['얕고 부족함',0];
  const cold = p.lossNow > .14 || p.c.pump < .75 || v.sbp < 90, C = v.sbp < 70 ? ['요골맥박 없음, 차가움',0] : cold ? ['요골맥박 약함, 차가움',1] : p.vasoNow > .3 ? ['피부가 붉고 뜨거움, 맥박 빠름',1] : ['요골맥박 뚜렷, 따뜻함',2];
  if (p.c.bleedExt > 25) { C[0] += ' · 출혈 계속'; C[1] = 0; }
  const l = avpu(p), D = [{ A:'명료', V:'부르면 반응', P:'통증에만 반응', U:'반응 없음' }[l] + (p.c.seiz ? ' · 경련 중' : ''), p.c.seiz ? 0 : { A:2, V:1, P:0, U:0 }[l]];
  const T = v.temp, E = T > 39.5 ? ['몸이 매우 뜨거움',0] : T > 37.8 ? ['몸이 뜨거움',1] : T < 35.5 ? ['몸이 차가움',1] : ['체온 유지됨',2];
  const x = { A, B, C, D, E }; return tacNow() ? marchOf(p, x) : x;
}
function keepHist(p, key){
  const m = p.m[key]; if (!m) return; const v = key === 'gcs' ? m.g : +m.v; if (!Number.isFinite(v)) return;
  p.mh = p.mh || {}; const L = p.mh[key] = p.mh[key] || []; if (key === 'sbp' && m.v === 0) return;
  if (L.length && L[L.length-1].t === m.t) L[L.length-1].v = v; else L.push({ t:m.t, v }); if (L.length > 40) L.splice(1, 1);
}
function takeSnap(p){                           // 전체 재평가 때마다 한 장씩 남긴다
  const o = { t:S.t, x:abcde(p) }; ['hr','rr','sbp','spo2','gcs'].forEach(k => { const m = p.m[k]; if (m) o[k] = k === 'gcs' ? m.g : m.v; }); if (p.m.sbp) o.dbp = p.m.sbp.d;
  p.snaps = p.snaps || []; p.snaps.push(o); if (p.snaps.length > 12) p.snaps.splice(1, 1); return o;
}
function compareNow(p){                         // 마지막 재평가와 그 앞 기록을 견준다
  const L = p.snaps || [], now = L[L.length-1]; if (!now) return null; const prev = L[L.length-2] || null, rows = [], H = p.mh || {};
  [['hr','맥박','회/분'],['rr','호흡','회/분'],['sbp','수축기 혈압','mmHg'],['spo2','산소포화도','%'],['gcs','GCS','점']].forEach(([k,n,u]) => {
    if (now[k] === undefined) return; let a, at; if (prev && prev[k] !== undefined) { a = prev[k]; at = prev.t; } else { const o = (H[k]||[]).filter(h => h.t < now.t - 3); if (o.length) { a = o[0].v; at = o[0].t; } }
    rows.push({ k, n, u, a, at, b:now[k], d:a === undefined ? null : better(p, k, a, now[k]) });
  });
  const ab = Object.keys(now.x).map(k => ({ k, b:now.x[k], a:prev && prev.x[k] || null, d:prev && prev.x[k] ? Math.sign(now.x[k][1] - prev.x[k][1]) : null }));
  const t0 = prev ? prev.t : 0, tx = [...new Set(S.acts.filter(a => a.p === p.i && a.ok && a.t > t0 && a.t <= now.t && isTx(a.id)).map(a => ACT[a.id].nm))];
  const up = rows.concat(ab).filter(r => r.d === 1).length, dn = rows.concat(ab).filter(r => r.d === -1).length;
  return { t:now.t, t0:prev ? prev.t : null, rows, ab, tx, up, dn };
}

/* --- 처치 효과 : 처치한 뒤 실제로 어떻게 변했는지 동료가 알려 준다 --- */
const EFFECT = { o2:'spo2', bvm:'spo2', suction:'spo2', htcl:'spo2', jaw:'spo2', opa:'spo2', npa:'spo2', sga:'spo2', ett:'spo2', backblow:'spo2', seal:'spo2', burp:'spo2', pos:'rr', neb:'rr', mdi:'rr', fluid:'sbp', epipen:'sbp', legs_garment:'sbp' };
const VS_NAME = { spo2:'SpO₂', rr:'호흡', sbp:'혈압', hr:'맥박' }, VS_UNIT = { spo2:'%', rr:'회', sbp:'', hr:'회' };
function watchEffect(p, id){
  const k = EFFECT[id]; if (!k || p.ar || p.neo) return; const on = k === 'spo2' ? p.mon.spo2 : k === 'rr' ? p.mon.etco2 || p.mon.ecg : !!p.m.sbp; if (!on) return;
  const v0 = k === 'sbp' ? p.m.sbp.v : Math.round(p.v[k]); S.watch = (S.watch||[]).filter(w => !(w.p === p.i && w.k === k)); S.watch.push({ p:p.i, id, k, v0, t:S.t, due:S.t + (k === 'sbp' ? 60 : 75) });
}
function whyNoGain(p, k){
  if (k === 'spo2') return p.pat < .65 ? '기도가 아직 좁습니다. 기도부터 다시 보세요.' : p.ventNow < .45 ? '숨 자체가 얕습니다. 산소만으로는 부족합니다.' : p.v.sbp < 75 ? '혈압이 낮아 손끝까지 피가 덜 갑니다.' : '산소를 받아들이는 폐에 문제가 있을 수 있습니다. 호흡음을 들어 보세요.';
  if (k === 'sbp') return p.c.bleedExt + p.c.bleedInt + (p.c.bleedJ||0) > 25 ? '어디선가 계속 새고 있을 수 있습니다. 출혈을 다시 찾으세요.' : '원인이 그대로 남아 있을 수 있습니다.';
  return '숨이 여전히 힘듭니다. 호흡음을 다시 들어 보세요.';
}
function runWatch(){
  if (!S.watch || !S.watch.length) return;
  S.watch = S.watch.filter(w => {
    if (S.t < w.due) return true; const p = S.pts[w.p]; if (p.ar || p.gone) return false;
    if (w.k === 'sbp' && !(p.m.sbp && p.m.sbp.t > w.t + 20)) return S.t < w.t + 400;
    if (w.k === 'spo2' && !p.mon.spo2) return false;
    const v1 = w.k === 'sbp' ? p.m.sbp.v : Math.round(p.v[w.k]), n = normOf(p)[w.k], d = better(p, w.k, w.v0, v1), low = v1 < n[0] || v1 > n[1]; if (!d && !low) return false;
    const nm = ACT[w.id].nm.replace(/ \(.*\)/,''), txt = `${VS_NAME[w.k]} ${w.v0} → ${v1}${VS_UNIT[w.k]}`; log(d < 0 ? 'bad' : 'vit', `${nm} ${mmss(S.t-w.t)} 뒤 · ${txt} · ${d > 0 ? '좋아짐' : d < 0 ? '나빠짐' : '그대로'}`, p);
    if (S.diff !== 'hard') UI.toast(d > 0 ? 'good' : 'warn', `${nm} 뒤 변화`, `${txt}. ${d > 0 ? '좋아지고 있습니다.' : S.diff === 'easy' ? whyNoGain(p, w.k) : d < 0 ? '더 나빠졌습니다.' : '그대로입니다. 왜 그런지 찾아보세요.'}`);
    return false;
  });
}

/* --- 돌발 악화 : 상태가 맞을 때만 일어난다. 무엇이 언제 올지는 재현 번호(seed)로 정해진다 --- */
const SURGE = {
  vomit:{ t:'갑자기 토합니다', m:'환자가 몸을 들썩이더니 토사물이 입 밖으로 흘러나옵니다. 그렁거리는 소리가 납니다.', fix:['suction','pos'], hint:'입안을 비우고 옆으로 눕히세요.',
    why:'의식이 낮으면 토한 것을 삼키지도 뱉지도 못해 기도로 넘어갑니다.',
    when:p => p.v.gcs < 13 && p.v.gcs > 3.5 && p.c.secret < .2 && p.c.fb < .3 && !p.dev.sga && !p.dev.ett && !p.c.seiz, run:p => { const side = ['recovery','left'].includes(p.posture); p.c.secret = side ? .3 : .6; speak(p, '*웩, 하며 토한다. 숨소리가 그렁거린다.'); }, ok:p => p.c.secret < .15 },
  sick:{ t:'속이 울렁거린다며 토합니다', m:'환자가 입을 막더니 고개를 숙이고 토합니다. 입가와 옷에 토사물이 묻었습니다.', fix:['pos','suction'], hint:'고개를 돌리거나 앉혀 밖으로 뱉게 하고, 입안을 비우세요.',
    why:'의식이 있어도 누운 채 토하면 기도로 넘어갈 수 있습니다. 마스크 안에 고이지 않는지도 봅니다.',
    when:(p,S) => p.v.gcs >= 13 && ['심혈관','의식변화','감염','중독'].includes(S.sc.cat) && p.c.secret < .1, run:p => { p.c.secret = .35; speak(p, '우욱… 죄송해요, 속이 너무…'); }, ok:(p,S,g) => p.c.secret < .15 || S.acts.some(a => a.p === p.i && a.t > g.t && a.id === 'pos') && ['sit','fowler','left','recovery'].includes(p.posture) && (p.c.secret = 0, true) },
  seiz:{ t:'경련이 시작됐습니다', m:'눈이 한쪽으로 돌아가고 팔다리가 규칙적으로 떨립니다.', fix:['safe_sz','suction','reass'], hint:'누르지 말고 머리를 보호하세요. 멈추면 기도와 호흡을 봅니다.',
    why:'뇌에 당이나 산소가 모자라면 경련이 올 수 있습니다. 경련을 멈추려면 원인을 찾아야 합니다.',
    when:p => (p.c.glu < 48 || p.v.spo2 < 76) && p.v.gcs < 13 && !p.c.seiz && !['EF-12','EF-16'].includes(S.sc.id), run:(p,S,g) => { g.con = p.c.con; p.c.seiz = true; },
    tick:(p,S,g) => { if (p.c.seiz && S.t - g.t > 70) { p.c.seiz = false; p.c.con = Math.max(p.c.con, .3); p.c.secret = Math.max(p.c.secret, .22); S.sg.post = { p:p.i, t:S.t, con:g.con }; log('evt', '경련 멈춤', p); UI.toast('info', '경련이 멈췄습니다', '축 늘어져 있습니다. 기도와 호흡을 확인하세요.'); } }, ok:(p,S,g) => !p.c.seiz && S.acts.some(a => a.p === p.i && a.t > g.t && a.id === 'safe_sz') },
  rebleed:{ t:'다시 피가 배어 나옵니다', m:'들춰 보니 거즈가 붉게 젖었습니다. 바닥으로 피가 떨어집니다.', fix:['tq','press','pack'], hint:'바로 다시 누르고, 안 되면 지혈대를 조이세요.',
    why:'눌러 둔 자리는 움직일 때 쉽게 풀립니다. 옮긴 뒤에는 꼭 다시 봅니다.',
    when:p => (p.pressed || p.dev.pack) && p.def.bleedText && p.c.bleedExt < 20 && !p.dev.tq && !['EF-07','EF-14'].includes(S.sc.id), run:p => { p.pressed = false; p.c.bleedExt = 48; p.dev.pack = null; }, ok:p => p.c.bleedExt < 20 },
  shock:{ t:'얼굴이 하얘집니다', m:'환자가 식은땀을 흘리며 대답이 짧아졌습니다. 손끝이 차갑습니다.', fix:['reass','o2','warm','load'], hint:'다시 재 보고, 따뜻하게 하고, 빨리 옮기세요.',
    why:'몸 안의 출혈은 현장에서 멈출 수 없습니다. 오래 머물수록 쇼크가 깊어집니다.',
    when:(p,S) => p.c.bleedInt + (p.c.bleedJ||0) > 12 && p.v.sbp > 78 && p.lossNow < .27 && !S.trans, run:p => { p.c.lost += p.wt*70*.012; p.c.anx += 1; speak(p, p.v.gcs >= 13 ? '어지러워요… 앞이 깜깜해져요…' : '*힘없이 눈을 감는다. 숨이 빨라진다.'); }, ok:(p,S,g) => S.acts.some(a => a.p === p.i && a.t > g.t && ['reass','nibp'].includes(a.id)) && (S.trans || p.loaded || !!p.dev.bag || !!p.dev.blanket) },
  arrest:{ t:'의식을 잃었습니다', m:'말하던 환자의 고개가 갑자기 떨어졌습니다.', fix:['pulsebr','cpr','aed','analyze'], hint:'10초 안에 호흡과 맥박을 확인하세요.', pop:false,
    why:'심근경색 초기에는 심실세동이 갑자기 올 수 있습니다. 그래서 처음부터 심전도를 붙이고 제세동기를 곁에 둡니다.',
    when:(p,S) => /ST 분절 상승/.test(p.def.ecg12||'') && !/상승은 없음/.test(p.def.ecg12) && !p.arHist && !p.def.arrest && S.diff !== 'easy' && S.sg.vf, run:p => { startArrest(p, 'VF', { cause:'급성심근경색' }); }, ok:p => !!p.arHist, end:p => !!p.arHist },
  mask:{ t:'환자가 마스크를 벗었습니다', m:'답답하다며 마스크를 잡아 뜯어 바닥에 던졌습니다.', fix:['calm','o2'], hint:'왜 필요한지 짧게 설명하고 다시 씌우세요.',
    why:'산소가 모자라거나 의식이 흐린 환자는 답답함을 견디지 못합니다. 힘으로 누르면 더 버팁니다.',
    when:p => p.dev.o2 && p.dev.o2.type !== 'nc' && !p.dev.bvm && p.v.gcs >= 9.5 && (p.v.gcs < 14.5 || p.c.anx >= 2), run:p => { p.dev.o2 = null; p.calm = false; speak(p, '답답해… 이거 치워요…'); }, ok:p => !!(p.dev.o2 || p.dev.bvm) },
  tank:{ t:'산소가 나오지 않습니다', m:'쉬익 하던 소리가 멈췄습니다. 저장 주머니가 쪼그라들었고 산소통 눈금이 바닥입니다.', fix:['o2'], hint:'새 산소통으로 바꿔 다시 연결하세요.',
    why:'기구는 언제든 멈춥니다. 산소를 준 뒤에도 주머니와 눈금을 같이 봐야 합니다.',
    when:(p,S) => p.dev.o2 && !p.dev.bvm && at(p,'o2') < S.t - 90, run:p => { p.dev.o2 = null; }, ok:p => !!(p.dev.o2 || p.dev.bvm) },
  family:{ t:'보호자가 소리칩니다', m:'"왜 아직도 안 가요! 빨리 병원 가자고요!" 환자 팔을 잡아끕니다.', fix:['calm'], hint:'무엇을 하고 있는지 짧게 설명하고 할 일을 주세요.',
    why:'설명이 없으면 불안이 커지고 환자의 맥박과 호흡도 빨라집니다.',
    when:(p,S) => p.def.hist.other && !S.trans && !p.loaded && !S.sc.tac, run:p => { p.calm = false; p.c.anx += 2; }, ok:(p,S,g) => S.acts.some(a => a.t > g.t && a.id === 'calm') && (p.c.anx = Math.max(0, p.c.anx - 2), true) }
};
const SURGE_N = { easy:1, normal:1, hard:2 };
function newSurge(seed, diff){
  const r = mulberry((seed ^ 0x5bd1e995) >>> 0), ids = Object.keys(SURGE).filter(k => k !== 'family' && k !== 'tank'); for (let i = ids.length-1; i > 0; i--) { const j = Math.floor(r()*(i+1)); [ids[i],ids[j]] = [ids[j],ids[i]]; }
  const base = { easy:210, normal:170, hard:130 }[diff] || 180;
  return { on:Profile.settings.surge !== false, left:SURGE_N[diff] || 1, next:Math.round(base + r()*120), gap:Math.round(110 + r()*80), order:[...ids,'tank','family'], vf:r() < .4, cur:null, done:[], post:null };
}
function runSurge(){
  const g = S.sg; if (!g || !S.flags.scene) return;
  if (g.post && S.t - g.post.t > 200) { S.pts[g.post.p].c.con = g.post.con; g.post = null; }
  if (g.cur) {
    const c = g.cur, d = SURGE[c.id], p = S.pts[c.p]; if (d.tick) d.tick(p, S, c);
    const lost = p.gone || p.ar && c.id !== 'arrest'; if (lost || d.ok(p, S, c)) { if (!lost) { c.end = S.t; log('good', `돌발 상황 대응 완료: ${d.t} (${mmss(S.t-c.t)})`, p); UI.toast('good', '대응 완료', `${Math.round(S.t-c.t)}초 만에 대처했습니다.`); } g.done.push(c); g.cur = null; g.next = S.t + g.gap; }
    return;
  }
  if (!g.on || !g.left || S.t < g.next || S.tev || S.arrived || S.trans && S.eta < 60) return;
  const L = S.pts.filter(p => !p.hidden && !p.gone && !p.neo && !p.ar && p.done.avpu && (p.done.circ || S.t > g.next + 60)); if (!L.length) return;
  for (const id of g.order) { if (g.done.some(x => x.id === id)) continue; const d = SURGE[id], p = L.find(q => { try { return d.when(q, S); } catch (e) { return false; } }); if (!p) continue;
    g.left--; g.cur = { id, p:p.i, t:S.t }; if (S.diff === 'easy') S.cur = p.i; S.ff = 0; S.data.surge = (S.data.surge||0) + 1; log('evt', `돌발 상황: ${d.t}`, p); d.run(p, S, g.cur); if (d.pop !== false) UI.popup('danger', d.t, (S.pts.filter(x => !x.hidden).length > 1 ? `[${p.name}] ` : '') + d.m); else UI.sfx('alert'); return; }
}
function surgeHint(ok){                          // 초급 안내와 힌트 버튼이 함께 쓴다
  const g = S.sg && S.sg.cur; if (!g || g.id === 'arrest') return null; if (g.p !== S.cur) return ['reass', `${S.pts[g.p].name} 환자에게 문제가 생겼습니다. 환자를 바꿔 확인하세요.`];
  const d = SURGE[g.id], i = d.fix.find(k => ok(k) && !S.acts.some(a => a.id === k && a.t > g.t && a.p === g.p && a.ok)); return i ? [i, d.hint] : null;
}
function surgeItems(S){                         // 채점 : 2분 안에 대처했는지
  const g = S.sg; if (!g) return []; return g.done.concat(g.cur ? [g.cur] : []).filter(x => x.id !== 'arrest').filter(x => x.end || S.t - x.t >= 60).map(x => ({ d:'돌발', w:6, t:`"${SURGE[x.id].t}" 2분 안에 대처`, why:SURGE[x.id].why, ok:!!x.end && x.end - x.t <= 120 }));
}

/* --- 단계별 시간 --- */
function phaseMarks(S){
  const f = S.pts[S.sc.focus||0], first = fn => { const a = S.acts.find(x => x.ok && x.p === f.i && fn(x)); return a ? a.t : null; }, d = f.done, prim = d.circ || d.pulsebr ? Math.max(d.airway||0, d.breath||0, d.circ||d.pulsebr||0) : null;
  const first1 = S.acts.find(x => x.ok && x.id === 'scene'), tx = first(x => isTx(x.id) && x.id !== 'calm');   // 재평가는 첫 처치 뒤에 한 것만 센다
  return [['arr','현장 도착',0],['scene','현장 안전 확인',first1 ? first1.t : null],['touch','환자 접촉',d.avpu||null],['prim','1차 평가 마침',prim||null],['tx','첫 처치',tx],['re','첫 재평가',tx === null ? null : first(x => x.id === 'reass' && x.t >= tx)],['dep','현장 출발',S.depT||null],['hosp','병원 도착',S.arrT||null],['end','의료진 인계',S.flags.handoff ? S.t : null]].map(([k,n,t]) => ({ k, n, t }));
}
function runMetrics(S){ const M = {}; phaseMarks(S).forEach(m => { if (m.t !== null) M[m.k] = Math.round(m.t); }); return M; }

/* --- 동료 숙련도 : 맡긴 일이 쌓이면 손이 조금 빨라진다. 환자 반응과 성공 확률은 바꾸지 않는다 --- */
const CREW_MIN = [0,12,36,80,150], CREW_TT = ['막 배치됨','손발이 맞기 시작함','믿고 맡길 만함','말하기 전에 준비함','눈빛만 봐도 앎'];
const crewN = id => Math.max(0, +(((Profile.v2||{}).crew||{})[id]) || 0);
const crewLv = id => CREW_MIN.filter(x => crewN(id) >= x).length;
const crewMul = id => id === 'kim' || id === 'park' ? 1 - .03*(crewLv(id)-1) : 1;

/* =====================================================================
   3-2. 심정지 경과와 환자의 끝 : 살 수도, 잃을 수도 있다
   근거  2025년 한국 심폐소생술 가이드라인 : 압박 시작이 1분 늦을 때마다 좋은 신경학적 예후 13% 감소, 현장 소생술 6분 뒤 이송 고려
        2025년 급성심장정지조사 통계 : 생존율 9.5%  /  AHA 2025 소생술 종료 기준(목격, 목격자 압박, 제세동, 회복 여부)
   압박 중 감소 속도, 리듬이 바뀌는 시각, 회복 확률은 위 자료에 맞춰 단순화한 교육용 값이다. 전문가 감수 전
   국내에서 사망은 의사만 선언한다. 구급대원은 의료지도 없이 소생술을 멈추지 않는다
   ===================================================================== */
const viab = a => a ? clamp(Math.pow(.87, a.noflow/60) * Math.pow(.955, a.flow/60), 0, 1) : 1;
const PREV = { '저산소증':1, '저혈량':1, '순환허탈':1, '저체온':1, '고칼륨혈증':1 };              // 처치로 막을 수 있었던 심정지
const preventable = p => { const a = p.ar || p.arHist; return !!a && !p.def.arrest && !!PREV[a.cause]; };
const WHY_AR = {
  '저산소증':['산소가 들어가지 않는 상태가 이어져 심장이 멈췄습니다.','기도를 열고 산소를 준 뒤에도 숨이 약하면 바로 환기를 보조합니다.'],
  '저혈량':['피를 너무 많이 잃어 심장이 짜낼 피가 남지 않았습니다.','보이는 피는 먼저 막고, 속 출혈이 의심되면 현장에 머물지 말고 수술할 수 있는 병원으로 갑니다.'],
  '순환허탈':['혈압이 바닥까지 떨어진 채로 시간이 지나 심장이 멈췄습니다.','쇼크 징후가 보이면 원인에 맞는 처치를 먼저 하고 혈압을 자주 다시 잽니다.'],
  '저체온':['차갑게 식은 심장은 작은 충격에도 떨리기 시작합니다.','깊은 저체온 환자는 눕힌 채로 천천히 옮기고, 젖은 옷을 벗겨 더 식지 않게 합니다.'],
  '고칼륨혈증':['오래 눌린 근육에서 나온 칼륨이 한꺼번에 심장으로 갔습니다.','눌린 것을 들어 올리기 전에 수액을 넣고 심전도와 패드를 붙여 둡니다.'],
  '익수':['물을 마셔 산소가 끊긴 채로 심장이 멈췄습니다.','물에 빠진 사람은 숨부터 불어 넣고 바로 가슴을 누릅니다.'],
  '감전':['전기가 심장을 지나가며 심실세동을 일으켰습니다.','전기를 끊은 뒤 바로 압박하고 충격을 줍니다.'] };
// 리듬은 시간이 지나면 무수축으로 간다. 압박이 이어지면 더디게 바뀐다
function rhythmFade(p){
  const a = p.ar, open = p.c.fb > .3 || p.c.bleedExt + p.c.bleedInt + (p.c.bleedJ||0) > 40 || p.c.tptx > .5 || !a.vent, w = a.noflow + a.flow*(open ? .8 : .45); if (a.rhythm === 'ASY') return;   // 원인을 그대로 두거나 환기가 없으면 더 빨리
  if (!a.fade) a.fade = a.rhythm === 'VF' ? 300 + 600*S.rng() : 420 + 600*S.rng();
  if (w < a.fade) return; a.rhythm = 'ASY'; a.asyAt = S.t; log('evt', '[상태 변화] 무수축', p, { hide:true });
  if (a.seen && (p.mon.ecg || p.dev.aed)) UI.toast('danger', '무수축', `${p.name}의 심전도가 일직선으로 바뀌었습니다.`);
}
// 1초마다 : 현장 소생술 6분, 20분, 그리고 압박 없이 지난 시간
function arrestClock(p){
  const a = p.ar; if (!a || S.over) return;
  if (a.noflow > 600) return loseFail(p, a.seen ? '심정지를 알고도 가슴압박이 이어지지 않았습니다.' : '심정지를 알아차리지 못한 채 10분이 지났습니다.');
  if (!a.seen) return; const T = S.t - (a.seen2 || a.seenAt), field = !S.trans && !S.arrived;
  if (field && T > 360 && !a.say6) { a.say6 = 1; log('crew', '동료 보고: 현장 소생술 6분 경과', p); UI.toast('crew', '김 대원 보고', '현장에서 6분째 소생술 중입니다. 계속할지, 압박하면서 이송할지 정해 주세요.'); }
  if (a.rhythm === 'ASY' && T > 900 && !a.say15) { a.say15 = 1; log('crew', '동료 보고: 무수축 지속, 소생술 15분 경과', p); UI.toast('danger', '박 대원 보고', '15분이 지났는데 무수축 그대로입니다. 의료지도를 받을까요?'); }
  if (field && T > 1200 && canStop(p)) return fieldEnd(p, 'call');
  if (S.arrived && S.t - S.arrT > 180) fieldEnd(p, 'er');
}
// 막힌 심장 혈관을 오래 두면 심실세동이 올 수 있다. 20분 안에 떠난 환자에게는 생기지 않는다
function infarctClock(p){
  if (p.ar || p.arHist || !/ST 분절 상승/.test(p.def.ecg12||'') || /상승은 없음/.test(p.def.ecg12)) return;
  if (p.vfAt === undefined) p.vfAt = S.t > 1200 ? (S.rng() < .35 ? S.t + 1500*S.rng() : 0) : undefined; if (p.vfAt && S.t >= p.vfAt) startArrest(p, 'VF', { cause:'급성심근경색' });
}
function neoClock(p){                             // 말리고 숨을 도와주지 않은 신생아
  if (!p.born || p.c.vig > .08) { p.low.neo = 0; return; } p.low.neo = (p.low.neo||0) + 1;
  if (p.low.neo === 60) UI.popup('danger', '아기가 숨을 쉬지 않습니다', '심박수가 분당 60회 가까이 떨어졌습니다.');
  if (p.low.neo > 300) { p.out = { k:'dead', t:'현장에서 사망' }; missionFail({ kind:'dead', title:'아기가 사망했습니다', text:'태어난 아기가 숨을 쉬지 않은 채 5분이 지났습니다.', why:'갓 태어난 아기는 숨을 시작하지 못하면 심박수가 떨어지고 곧 심장이 멈춥니다.', tip:'태어나면 바로 닦고 자극하고, 숨이 없으면 1분 안에 환기를 시작합니다.' }); }
}
const tooCold = p => coldCase(p) && p.c.temp < 32;               // 차갑게 식은 환자는 데울 때까지 소생술을 끝내지 않는다
const canStop = p => { const a = p.ar; return !!a && !tooCold(p) && p.age >= 18 && !p.def.drown && a.seen && a.rhythm === 'ASY' && S.t - (a.seen2 || a.seenAt) >= 1200 && viab(a) < .45; };
function stopAsk(p){                              // 의료지도 : 소생술을 계속할지
  const a = p.ar; if (!a || !a.seen) return [0, '맥박이 있는 환자입니다. 필요한 처치를 이어 가세요.'];
  if (canStop(p)) return [1, '20분 넘게 소생술을 했고 무수축이 이어집니다. 여기서 소생술을 멈추겠습니다. 사망은 제가 확인하겠습니다. 가족에게 차분히 알려 주시고 현장을 그대로 유지해 주세요.'];
  if (tooCold(p)) return [0, '몸이 차가운 환자는 데우기 전까지 사망을 판단할 수 없습니다. 압박을 이어 가면서 몸을 데울 수 있는 병원으로 옮기세요.'];
  if (a.rhythm === 'VF') return [0, '아직 심실세동입니다. 제세동과 압박을 이어 가면서 이송하세요.'];
  if (a.rhythm === 'PEA') return [0, '전기 활동이 남아 있습니다. 압박을 이어 가면서 저산소증, 출혈 같은 원인을 찾아 해결하고 이송하세요.'];
  return [0, '아직 멈출 때가 아닙니다. 압박을 끊지 말고 이송하면서 계속하세요. 20분이 지나도 그대로면 다시 연락 주세요.'];
}
function whyLost(p){ const a = p.ar || p.arHist, w = a && WHY_AR[a.cause]; return w || ['압박이 멈춘 시간이 1분 길어질 때마다 회복 가능성이 크게 줄어듭니다.','무반응이면 10초 안에 호흡과 맥박을 함께 확인하고 바로 압박합니다.']; }
function loseFail(p, text){ const w = whyLost(p); p.out = { k:'dead', t:'현장에서 사망' }; missionFail({ kind:'dead', title:'환자가 사망했습니다', text:`${p.name}: ${text}`, why:w[0], tip:w[1] }); }
function fieldEnd(p, how){                        // 의사가 소생술을 끝냈을 때
  if (S.over) return; const at = how === 'er' ? '응급실에서 의료진이 소생술을 이어받았지만 사망' : '현장에서 의료지도 의사가 사망 확인';
  log('evt', how === 'er' ? '응급실 의료진이 소생술 종료, 사망 선고' : '의료지도 의사가 소생술 종료, 사망 확인', p); p.out = { k:'dead', t:at };
  if (preventable(p)) return loseFail(p, how === 'er' ? '병원에 도착했지만 되살리지 못했습니다.' : '20분 넘게 소생술을 했지만 심장이 다시 뛰지 않았고, 의료지도 의사가 사망을 확인했습니다.');
  S.flags.fieldEnd = how; S.over = true; S.ff = 0; settle(); UI.end();
}
// 인계한 뒤 병원에서 어떻게 되었는지. 같은 시드로 같은 처치를 하면 같은 결과가 나온다
function hospRisk(p){
  const v = p.v, c = p.c; let r = 0;
  if (p.neo) return c.vig < .2 ? .35 : 0;
  r += v.sbp < 60 ? .4 : v.sbp < 75 ? .2 : v.sbp < 85 ? .08 : 0; r += v.spo2 < 65 ? .3 : v.spo2 < 80 ? .12 : 0; r += v.gcs < 6 ? .1 : 0; r += v.temp > 40.5 ? .15 : 0; r += (p.lossNow||0) > .38 ? .1 : 0;
  if (S.flags.badHosp && r > .1) r += .15; return clamp(r, 0, .8);
}
function outcome(p){
  if (p.out) return p.out; const a = p.ar || p.arHist, V = viab(a);
  if (p.ar) { const pr = V * (p.ar.rhythm === 'VF' ? .3 : p.ar.rhythm === 'PEA' ? (preventable(p) ? .12 : .08) : .02) * (S.flags.badHosp ? .5 : 1), m = 10 + Math.round(S.rng()*15); return S.rng() < pr ? { k:'crit', t:`응급실에서 ${m}분 더 소생술을 한 뒤 맥박이 돌아와 중환자실로 옮김` } : { k:'dead', t:`응급실에서 ${m}분 더 소생술을 했지만 사망` }; }
  if (p.arHist) { const bad = hospRisk(p), pr = clamp((.35 + .6*V) * (1 - bad) * (S.flags.badHosp ? .7 : 1), .05, .92); if (S.rng() >= pr) return { k:'dead', t:'맥박이 돌아와 입원했지만 중환자실에서 사망' }; return V > .62 ? { k:'live', t:'중환자실 치료 뒤 의식을 되찾음' } : { k:'crit', t:'살아났지만 의식이 다 돌아오지 않아 치료를 이어 감' }; }
  const r = hospRisk(p); if (r > .1) return S.rng() < r ? { k:'dead', t:(p.lossNow||0) > .2 ? '수술실로 옮겼지만 사망' : '응급실에서 집중 치료를 했지만 사망' } : { k:'crit', t:'중환자실로 옮겨 치료를 이어 감' };
  if (S.flags.badHosp) return { k:'crit', t:'필요한 치료를 할 수 없어 다른 병원으로 다시 옮김' };
  return { k:'live', t:v0(p) };
}
const v0 = p => p.neo ? '신생아실에서 체온과 호흡을 확인' : p.v.sbp < 90 || p.v.spo2 < 90 || p.v.gcs < 13 ? '응급실에서 바로 치료를 시작함' : '안정된 상태로 치료를 시작함';
function settle(){ S.pts.forEach(p => { if (!p.hidden && !p.gone && !p.out) p.out = p.ar && S.flags.fieldEnd ? { k:'dead', t:'사망' } : S.flags.handoff || S.flags.fieldEnd === 'er' ? outcome(p) : S.flags.leave ? { k:'live', t:'안내를 듣고 집에 머무름' } : { k:'live', t:'다른 구급대가 이어받음' }; }); }
const lostOne = S => S.pts.find(p => p.out && p.out.k === 'dead');

/* =====================================================================
   3-3. 이송 엔진 : 중증도 분류, 수용 문의, 수용 곤란, 재선정과 재출발
   근거  병원 전 중증도 분류(Pre-KTAS) 5단계 : 소방청·보건복지부 보도자료 2022년 8월, 서울신문 2024-09-15
        응급환자 이송체계 시범사업 2026 : 1~2단계는 상황실이 병원을 찾고, 3~5단계는 구급대가 병원에 알리고 바로 이송. 심정지는 정해진 병원으로 바로
        수용을 거절할 수 있는 사유 : 인력·시설·장비가 모두 사용 중, 최종 치료를 할 의사가 다른 수술 중
   병원 이름, 거리, 수용 여부는 교육용 가상 정보다. 거절은 재현 번호(seed)로 정해지고 난이도는 거절이 생길 확률만 바꾼다
   ===================================================================== */
const KT = { 1:['소생','심정지, 무호흡, 술과 관계없는 의식 소실'], 2:['긴급','심근경색, 뇌졸중, 심한 호흡곤란, 쇼크'], 3:['응급','더 나빠질 수 있는 호흡곤란, 복통, 두통'], 4:['준응급','열을 동반한 복통, 가벼운 두드러기'], 5:['비응급','가벼운 상처, 근육통, 발목 염좌'] };
const hospList = S => S.hx ? S.sc.hosp.concat([S.hx]) : S.sc.hosp;
const hospIx = h => hospList(S).indexOf(h);
const iga = s => `${s}${jong(s) ? '이' : '가'}`;
const arrestNow = () => S.pts.some(p => !p.gone && !p.hidden && p.ar);
// 이 환자에게 맞는 단계. 지금 상태가 사례의 기본 단계보다 나쁘면 더 높은 단계를 맞는 답으로 본다
function ktasOk(p){
  const v = p.v; if (p.ar) return [1];
  if (v.gcs <= 8 || v.sbp < 75 || v.spo2 < 80 || v.rr < 8 || p.c.fb > .9 || p.arHist) return [1,2];
  if (v.sbp < 90 || v.spo2 < 90 || v.gcs < 13 || v.rr > 30) return [2,1];
  return S.sc.kt || [2];
}
const NO_WHY = {
  '심혈관':'심혈관 시술팀이 다른 환자를 시술하고 있습니다.', '심정지':'심장중환자실 병상이 모두 찼습니다.', '외상':'외상수술팀이 다른 환자를 수술하고 있습니다.', '분만':'분만실과 신생아중환자실이 모두 찼습니다.',
  '소아':'소아 담당 의사가 다른 중환자를 보고 있습니다.', '호흡곤란':'중환자실에 남은 인공호흡기가 없습니다.', '의식변화':'담당 의사가 다른 응급 시술에 들어가 있습니다.', _:'중환자실 병상이 모두 찼습니다.' };
const LATE_WHY = ['방금 중환자가 한꺼번에 들어와 소생실이 모두 찼습니다.','방금 마지막 중환자실 병상이 찼습니다.','방금 응급 수술이 시작돼 맡을 의사가 없습니다.'];
function newHosp(seed, diff, sc){
  const r = mulberry((seed ^ 0x2f6e2b1) >>> 0), a = r(), b = r(), c = r(), d = r(), P1 = { easy:.15, normal:.42, hard:.62 }[diff]||0, P2 = { easy:0, normal:.2, hard:.28 }[diff]||0;
  const best = sc.hosp.map((h,i) => ({ h, i })).filter(x => x.h.ok === 2).sort((m,n) => m.h.eta - n.h.eta)[0], off = sc.tac || sc.noDivert || !best;
  return { no:!off && a < P1 ? best.i : -1, late:!off && a >= P1 && a < P1 + P2, at:.25 + .25*b, x:7 + Math.round(6*c), why:NO_WHY[sc.cat] || NO_WHY._, why2:LATE_WHY[Math.floor(d*3)], full:-1, ask:{}, ctr:null, hop:[], told:[], asked:false };
}
function refuses(i){                             // 이 병원이 지금 받을 수 없는 이유. 심정지와 막 회복한 환자는 거절하지 않는다
  const q = S.hq; if (!q || S.pts.some(p => !p.gone && !p.hidden && (p.ar || p.arHist))) return null; return q.full === i ? q.why2 : q.no === i ? q.why : null;
}
function ensureHx(){                             // 맞는 병원이 모두 거절하면 조금 더 먼 병원이 나타난다
  if (S.hx) return; const L = S.sc.hosp.map((h,i) => ({ h, i })).filter(x => x.h.ok === 2); if (!L.length || L.some(x => !refuses(x.i) && !(S.hq.ask[x.i] && S.hq.ask[x.i].s === 'no'))) return;
  const b = L.sort((m,n) => m.h.eta - n.h.eta)[0].h, tr = /외상/.test(b.n);
  S.hx = { n:tr ? '한결권역외상센터' : /소아|어린이/.test(b.n) ? '한결어린이병원 소아전문응급센터' : '한결대학병원 권역응급의료센터', eta:b.eta + S.hq.x, tags:b.tags.slice(0,2), ok:2, why:'조금 더 멀지만 같은 치료를 할 수 있습니다.', x:1 };
}
function hospSays(i){                            // 전화했을 때 병원이 하는 말
  const h = hospList(S)[i], no = refuses(i); if (h.ok === 0) return { s:'cant', say:arrestNow() ? '심정지면 우선 오세요. 다만 그다음 치료는 여기서 할 수 없습니다.' : hv('cant') + h.why };
  if (no) return { s:'no', say:hv('no') + no }; return h.ok === 1 ? { s:'lim', say:hv('lim') + h.why } : { s:'yes', say:hv('yes') };
}
function heardFrom(i, by){ const r = hospSays(i); S.hq.ask[i] = { ...r, t:S.t, by }; if (r.s === 'no') { if (S.hosp && hospIx(S.hosp) === i && !S.hq.told.some(x => x.i === i)) S.hq.told.push({ i, t:S.t }); ensureHx(); } S.hq.news = (S.hq.news||0) + 1; return r; }
// 지금 있는 곳에서 병원까지 몇 분. 가던 길을 돌리면 그만큼 손해를 본다
function etaTo(h){
  const L = hospList(S), from = S.at === undefined || S.at === null ? null : L[S.at], wx = slowRoad(), E = x => S.fld && S.fld.ride !== 'heli' && x.far || x.eta, base = x => (!from ? E(x) : x === from ? 0 : Math.max(3, E(x)*.75 + E(from)*.35))*wx;
  if (S.arrived) return h === from ? 0 : Math.max(3, Math.round(base(h))); if (!S.trans) return Math.round(base(h));
  const f = clamp(1 - S.eta/(S.etaTotal||1), 0, 1); return h === S.hosp ? Math.max(1, Math.round(S.eta/60)) : Math.max(2, Math.round(base(h)*(1 - f*.5) + base(S.hosp)*f*.4));
}
function pickHosp(i){                            // 병원을 정하거나 가던 중에 바꾼다
  const h = hospList(S)[i], m = etaTo(h), was = S.hosp; S.hosp = h; S.hospAt = S.t; S.hq.told.forEach(x => { if (!x.end && x.i !== i) x.end = S.t; });
  if (S.trans && was !== h) { const gone = S.etaTotal - S.eta; S.eta = m*60; S.etaTotal = gone + S.eta; delete S.flags.notify; S.hq.hop.push({ n:was.n, t:S.t, k:'turn' }); }
  return m;
}
function leave(){                                // 현장에서, 또는 돌려보낸 병원에서 출발
  const m = etaTo(S.hosp), L = hospList(S), a = S.hq.ask[hospIx(S.hosp)];
  if (S.stuck) { S.hq.hop.push({ n:L[S.stuck.i].n, t:S.arrT, out:S.t, k:S.stuck.k }); S.stuck = null; S.arrived = false; S.arrT = null; delete S.flags.notify; } else S.hq.asked = !!a && (a.s === 'yes' || a.s === 'lim') || arrestNow();
  S.trans = true; S.depT = S.depT || S.t; S.etaTotal = S.eta = Math.max(60, m*60); return m;
}
function arriveAt(){
  const h = S.hosp, i = hospIx(h), no = refuses(i), ar = arrestNow(); S.eta = 0; S.trans = false; S.arrived = true; S.arrT = S.t; S.at = i; S.ff = 0; log('sys', `${h.n} 도착`);
  if (!ar && (h.ok === 0 || no)) {
    S.stuck = { i, k:h.ok === 0 ? 'cant' : 'no', why:h.ok === 0 ? h.why : no, t:S.t }; heardFrom(i, '응급실'); log('evt', h.ok === 0 ? '이 병원에서는 필요한 치료를 할 수 없음, 재이송 필요' : '응급실 수용 불가, 재이송 필요');
    UI.popup('danger', h.ok === 0 ? '이 병원에서는 치료할 수 없습니다' : '응급실에서 받을 수 없다고 합니다', `${S.stuck.why} 환자는 아직 구급차 안에 있습니다. 다른 병원을 정하고 다시 출발하세요.`);
  } else UI.popup('info', '병원 도착', ar ? `${h.n} 응급실입니다. 압박을 이어 가면서 바로 의료진에게 인계하세요.` : `${h.n} 응급실입니다. 최종 상태를 재평가한 뒤 의료진에게 인계하세요.`);
  UI.render(true);
}
function hospAsk(i){                             // 받을 수 있다는 답이 오면 동료가 그곳으로 갈지 묻는다
  const a = S.hq.ask[i], h = hospList(S)[i], cur = S.hosp ? S.hq.ask[hospIx(S.hosp)] : null, open = !S.hosp || !!S.stuck || cur && ['no','cant'].includes(cur.s); if (!a || a.s !== 'yes' || S.hosp === h || !open || S.arrived && !S.stuck) return;
  UI.ask({ k:'h'+i, id:'hosp', par:{ i }, yes:'그 병원으로 갑시다', see:`${h.n}에서 받을 수 있답니다`, say:`${etaTo(h)}분 거리입니다. 거기로 갈까요?` });
}
function runHosp(){                              // 상황실 회신, 가는 길에 걸려 온 전화
  const q = S.hq; if (!q) return;
  if (q.ctr && !q.ctr.done && S.t >= q.ctr.due) {
    q.ctr.done = S.t; hospList(S).forEach((h,i) => heardFrom(i, '상황실')); if (S.hx) heardFrom(hospIx(S.hx), '상황실');
    const L = hospList(S).filter((h,i) => q.ask[i] && q.ask[i].s === 'yes').sort((m,n) => etaTo(m) - etaTo(n)); log('crew', `상황실 회신: ${L.length ? `수용 가능 ${L.map(h => h.n).join(', ')}` : '수용 가능한 병원을 계속 찾는 중'}`); UI.toast('crew', '상황실', L.length ? `${L[0].n}에서 받을 수 있습니다. 약 ${etaTo(L[0])}분 거리입니다.` : '조금 더 먼 병원까지 찾고 있습니다.'); UI.sfx('alert'); if (L.length) hospAsk(hospIx(L[0]));
  }
  if (S.trans && q.late && q.full < 0 && S.hosp.ok && !S.tev && !(S.sg && S.sg.cur) && 1 - S.eta/S.etaTotal >= q.at && S.eta > 90) {
    const i = hospIx(S.hosp); q.late = false; if (S.pts.some(p => !p.gone && !p.hidden && (p.ar || p.arHist))) return; q.full = i; heardFrom(i, '병원'); S.ff = 0; log('evt', `${S.hosp.n}에서 수용이 어렵다고 연락 옴`);
    UI.popup('danger', '병원에서 전화가 왔습니다', `${S.hosp.n}: "죄송합니다. ${q.why2} 지금은 받을 수 없습니다." 다른 병원을 정해야 합니다.`);
  }
}
function hospItems(S){                           // 채점 : 분류, 문의, 거절 뒤 대처
  const q = S.hq, f = S.pts[S.sc.focus||0], L = []; if (!q || S.sc.tac || S.flags.fieldEnd === 'call') return L;
  if (f.ktas || !f.ar && !f.arHist) L.push({ d:'이송', w:4, t:'환자 상태에 맞는 중증도 분류(Pre-KTAS)', why:'단계에 따라 상황실이 병원을 찾을지, 구급대가 바로 알리고 갈지가 갈립니다.', ok:!!(f.ktas && f.ktas.ok) });
  L.push({ d:'이송', w:6, t:'받을 수 있는 병원인지 확인하고 출발', why:'가까워도 받을 수 없으면 다시 옮겨야 합니다. 전화 한 통이 돌아가는 시간을 줄입니다.', ok:!!q.asked });
  q.told.forEach(x => L.push({ d:'이송', w:4, t:`${hospList(S)[x.i] ? hospList(S)[x.i].n : '병원'}에서 안 된다는 답을 들은 뒤 2분 안에 다른 병원 결정`, why:'거절은 자주 있습니다. 기다리지 말고 바로 다음 병원을 정합니다.', ok:x.end !== undefined ? x.end - x.t <= 120 : hospIx(S.hosp) !== x.i }));
  return L;
}

/* =====================================================================
   3-4. 상황 판단 : 지금 환자에게 가장 위험한 문제를 고른다. 힌트와 동료의 제안이 함께 쓴다
   순서는 실제 상태로 정하지만, 단서에는 눈과 귀로 알 수 있는 것과 이미 잰 값만 적는다
   우선순위는 XABCDE 와 심정지 우선 원칙을 따른다. 환자 상태는 바꾸지 않는다
   ===================================================================== */
const spText = p => { const x = liveVal(p,'spo2'); return x && typeof x.v === 'number' ? `산소포화도 ${x.v}%` : p.v.spo2 < 86 ? '입술과 손끝이 파랗습니다' : ''; };
const rrText = p => { const x = liveVal(p,'rr'); return x && x.v !== '--' ? `호흡 분당 ${x.v}회` : ''; };
const bpSay = p => p.m.sbp ? (p.m.sbp.v ? `혈압 ${bpText(p)}` : '혈압이 재지지 않습니다') : '';
const bestO2 = p => p.v.spo2 < 86 || p.lossNow > .18 || p.v.sbp < 90 || p.def.co || S.sc.trauma ? { type:'nrb', flow:15 } : p.v.spo2 < 91 ? { type:'mask', flow:8 } : { type:'nc', flow:4 };
const bestPosOf = p => { const low = p.v.sbp < 90 || !!S.tev && S.tev.p === p.i && /혈압/.test(S.tev.title) || p.lossNow > .16 || p.vasoNow > .35; if (S.sc.csp) return 'supine'; if (p.def.preg && !S.data.born) return 'left'; if (p.v.gcs <= 8) return 'recovery'; if (low) return S.sc.trauma ? 'supine' : 'legs'; return p.def.bestPos || (p.spasmNow > .2 || p.c.lung > .3 ? 'sit' : 'fowler'); };
// 방금 한 일을 되풀이해서 권하지 않도록 행동마다 다시 권하기까지 두는 시간(초)
const HGAP = { nibp:150, reass:110, circ:160, breath:160, airway:160, pos:240, temp:160, bst:240, lung:200, medctl:100, htcl:100, jaw:100, safe_sz:45, neo_apgar:240, spo2:600, ecg:600, ecg12:600, expose:600, disab:240, exam:90, tqcheck:300, fundus:120, placenta:70, ob_exam:150, suction:25, bvm:20, sweep:15, backblow:0, analyze:0, cpr:0, askh:0, depart:0, load:0, hosp:0, handoff:0, iv:0, door:40, light:0, cover:0, space:0, gearchk:240, ride:120, mech:900, collat:400, talk:120, warm:900, calm:200, ctr:120, stroke:600, o2:60, aed:60, burp:60 };
const PRE = { air:'airway', br:'breath', ci:'circ', glu:'bst', bp:'nibp', alg:'talk', pde:'talk', avpu:'avpu', kit:'ob_kit', skip:'placenta' };   // 먼저 해야 하는 확인
const parOf = (id, p) => id === 'o2' ? bestO2(p) : id === 'pos' ? { v:bestPosOf(p) } : id === 'bvm' ? { v:p.neo ? '40' : p.age < 12 ? '20' : '10' } : undefined;
function problems(p){
  const v = p.v, c = p.c, d = p.done, g1 = S.grade === 1, L = [], f = p.find;
  const running = id => Object.values(S.actors).some(x => x.task && x.task.id === id && x.task.p === p.i);
  const recent = id => { const g = HGAP[id] === undefined ? 45 : HGAP[id]; return g > 0 && S.acts.some(a => a.id === id && a.p === p.i && a.ok && S.t - a.t < g) || id === 'pos' && p.posture === bestPosOf(p); };
  const base = id => { const a = ACT[id]; return !!a && visible(a,p) && !running(id) && !recent(id) && !lockReason(a,p,'me'); };
  const softs = id => softOf(ACT[id],p,'me').filter(x => x.k !== 'cs' && x.k !== 'free');
  const pick = ids => { const o = [], put = id => { if (!o.includes(id)) o.push(id); };
    ids.forEach(id => { if (!id || !base(id)) return; const a = ACT[id], x = softs(id); if (a.mc && !p.orders[a.mc] && !g1) return; if (!x.length) return put(id); if (x.every(z => z.k === 'order' || PRE[z.k])) x.forEach(z => { const q = z.k === 'order' ? 'medctl' : PRE[z.k]; if (base(q) && !softs(q).length) put(q); }); }); return o.slice(0,3); };
  const said = Object.values(S.hq ? S.hq.ask : {}), yes = said.some(a => a.s === 'yes' || a.s === 'lim'), go = () => S.arrived ? [] : S.trans ? [S.flags.notify ? '' : 'notify'] : [S.sc.csp && p.def.needCsp && !p.dev.collar && !p.ar && !p.loaded ? 'collar' : p.loaded ? '' : 'load', S.hosp ? '' : S.sc.tac || p.ar || yes ? 'hosp' : said.length ? 'ctr' : 'askh', p.loaded && S.hosp ? S.gear && !S.gear.chk && gearOn() && !p.ar ? 'gearchk' : 'depart' : '', p.ktas || S.sc.tac ? '' : 'ktas'];
  const add = (w, k, t, see, ids, chk) => { const act = pick(ids); if (act.length) L.push({ w, k, t, see:see.filter(Boolean).slice(0,3), act, chk }); };
  const gone = !S.trans && !S.depT;
  if (S.stuck) add(97,'stuck','이 병원에서는 받을 수 없습니다',[`${hospList(S)[S.stuck.i].n}: ${S.stuck.why}`,'환자는 아직 구급차 안에 있습니다'],hospIx(S.hosp) !== S.stuck.i ? ['depart'] : yes ? ['hosp','askh'] : [p.ktas ? '' : 'ktas','ctr','askh','hosp'],'새 병원까지 걸리는 시간, 환자 상태');
  else if (S.trans && S.hosp && refuses(hospIx(S.hosp)) && S.hq.told.some(x => x.i === hospIx(S.hosp))) add(96,'turn','가던 병원이 받을 수 없습니다',[S.hq.ask[hospIx(S.hosp)] ? S.hq.ask[hospIx(S.hosp)].say : ''],yes ? ['hosp','askh'] : [p.ktas ? '' : 'ktas','ctr','askh','hosp'],'받을 수 있는 가장 가까운 병원');
  if (!S.flags.scene) { add(100,'scene',S.sc.tac ? '아직 위험한 곳입니다' : '현장이 안전한지 아직 모릅니다',['둘러보지 않은 위험이 있을 수 있습니다',S.flags.ppe ? '' : '장갑과 마스크를 쓰지 않았습니다'],['ppe','scene'],'차, 불, 전기, 흉기, 바닥'); return L; }
  if (shutNow()) { const d = S.door; add(100,'door','문이 잠겨 있습니다',[d.t,d.due ? `구조대가 ${mmss(Math.max(0,d.due-S.t))} 뒤에 옵니다` : '안에서 대답이 없습니다'],['door'],d.due ? '문 너머로 계속 말을 겁니다' : '구조대가 언제 오는지'); return L; }
  if (S.gear && S.gear.dry && gearOn()) add(p.ar ? 87 : 94.5,'dry','산소가 끊겼습니다',['마스크 주머니가 쪼그라들었습니다','산소통 압력이 0입니다'],['gearchk'],'주머니가 다시 부푸는지, 산소포화도');
  if (S.gear && S.gear.off && gearOn()) add(p.ar ? 98 : 80.5,'off','모니터가 꺼졌습니다',['화면이 까맣게 됐습니다'],['gearchk'],'파형과 숫자가 다시 나오는지');
  if (!p.neo && p.done.avpu && !S.sc.tac) { if (darkNow(p)) add(p.ar ? 86 : 93.5,'dark','어두워서 잘 보이지 않습니다',['상처와 피부색을 알아보기 어렵습니다'],['light'],'가려져 있던 상처와 피'); if (tightNow(p)) add(p.ar ? 87.5 : 71.5,'tight','손이 들어갈 자리가 없습니다',['몸을 틀어야 환자에게 닿습니다'],['space'],'양쪽에서 처치할 수 있는지'); if (wetNow(p)) add(p.ar ? 60 : 70.5,'wet',`환자가 ${S.fld.wx === 'snow' ? '눈' : '비'}를 맞고 있습니다`.replace('눈를','눈을'),['옷이 젖어 몸에 달라붙었습니다'],['cover','warm'],'떨림, 체온'); }
  if (S.tev && S.tev.p === p.i) add(p.ar ? 80 : 94,'tev'+S.tev.title,S.tev.title,[S.tev.msg.split('. ')[0]],TEVACT[S.tev.title]||['reass'],S.tev.hint);
  if (S.sg && S.sg.cur && S.sg.cur.p === p.i && S.sg.cur.id !== 'arrest') { const q = SURGE[S.sg.cur.id]; add(93,'sg'+S.sg.cur.id,q.t,[q.m.split('. ')[0]],q.fix,q.hint); }
  if (p.neo) {
    add(92,'neo','갓 태어난 아기입니다',[c.vig < .5 ? '울음이 약하고 축 늘어져 있습니다' : '몸이 젖어 있습니다'],['neo_dry'],'1분 안에 우는지, 심박 100회 이상인지');
    if (d.neo_dry && (v.hr < 100 || v.rr < 20)) add(95,'neobv','아기의 숨이 부족합니다',['스스로 힘차게 울지 않습니다'],['bvm','suction'],'가슴이 올라오는지, 심박'); if (d.neo_dry) add(40,'neo2','아기가 식지 않게 지킵니다',['젖은 아기는 금방 체온을 잃습니다'],['neo_apgar',g1 && p.dev.cord ? 'cord' : '','neo_skin',p.loaded || S.trans ? '' : 'load'],'심박, 호흡, 피부색'); if (S.arrived && !S.stuck) add(57,'arr','병원에 도착했습니다',['아기와 어머니를 함께 넘깁니다'],['handoff'],'태어난 시각, 울음, 체온'); return L.sort((a,b) => b.w-a.w);
  }
  if (p.ar && !p.ar.seen) { add(99,'unres','환자가 움직이지 않습니다',['가슴이 제대로 오르내리지 않습니다',d.avpu ? '불러도 반응이 없습니다' : ''],d.avpu ? ['pulsebr'] : ['avpu'],'10초 안에 호흡과 맥박을 함께'); return L; }
  if (!d.avpu) { add(98,'avpu','환자가 어떤 상태인지 아직 모릅니다',[v.gcs < 9 ? '말을 걸어도 쳐다보지 않습니다' : `${p.age}세 ${p.sex === 'M' ? '남성' : '여성'} 환자입니다`],['avpu'],'명료, 부르면 반응, 통증에 반응, 무반응'); return L; }
  if (p.ar) {
    const a = p.ar, act = cprActor(p), T = S.t - (a.seen2||a.seenAt); if (!act) add(99,'nocpr','아무도 가슴을 누르고 있지 않습니다',[`압박 없이 지난 시간 모두 ${mmss(a.noflow)}`],['cpr'],'깊이 5 cm, 분당 100~120회');
    if (canStop(p)) add(92,'stop','20분 넘게 무수축입니다',['심전도가 계속 일직선입니다'],['medctl'],'의사 지시를 받아 계속할지 정합니다'); if (c.fb > .3) add(91,'arfb','목에 걸린 것이 기도를 막고 있습니다',['환기해도 가슴이 올라오지 않습니다'],['sweep','bvm'],'입안을 볼 때마다 이물이 보이는지');
    if (!p.dev.aed) add(90,'aed','심장 리듬을 아직 모릅니다',['패드를 붙이지 않았습니다'],['aed'],'충격이 필요한 리듬인지'); else if (!a.analyzed || S.t - a.analyzed >= 110) add(89,'shock',a.analyzed ? '리듬을 다시 볼 때입니다' : '바로 리듬을 분석할 수 있습니다',[a.analyzed ? `마지막 분석 ${mmss(S.t-a.analyzed)} 전` : '패드가 붙어 있습니다'],['analyze'],'충격 뒤에는 바로 압박');
    if (!p.dev.bvm && !p.dev.vent) add(p.def.drown ? 99.2 : 88,'arbv',p.def.drown ? '물에 빠져 숨부터 막힌 환자입니다' : '환자에게 산소가 들어가지 않습니다',['스스로 쉬는 숨이 없습니다'],['bvm','opa'],'가슴이 올라올 만큼만, 6초에 한 번'); if (g1) add(70,'ardrug','약을 넣을 길을 준비합니다',[a.rhythm === 'VF' ? '' : '충격이 필요 없는 리듬입니다'],p.dev.iv ? ['epi','sga'] : ['iv','sga'],'3~5분마다, 압박은 멈추지 않기');
    if (T > 360 && gone) add(72,'argo','현장에서 6분 넘게 소생술 중입니다',[`소생술 ${mmss(T)}`],go(),'이동 중에도 압박이 끊기지 않게'); if (S.arrived) add(98,'arho','병원에 도착했습니다',['압박을 이어 가고 있습니다'],['handoff'],'언제부터, 몇 번 충격, 어떤 약'); return L.sort((x,y) => y.w-x.w);
  }
  unitHints(p, add);
  const dyn = p.pat < .65 || p.ventNow < .5, sp = spText(p), bleedAll = c.bleedInt + (c.bleedJ||0), low = v.sbp < 90 || p.lossNow > .2 || p.vasoNow > .4;
  if (c.bleedExt > 25) add(92,'bleed','피가 계속 나고 있습니다',[f.bleed ? '상처에서 피가 멈추지 않습니다' : '옷과 바닥이 젖어 있습니다',low && d.circ ? '요골맥박이 약합니다' : ''],!f.bleed ? ['bleed'] : p.dev.tq && p.def.tq2 ? ['tq2'] : p.def.limbBleed ? ['tq','press'] : ['press','pack','expose'],'피가 멈췄는지, 묶은 시각');
  if (c.fb > .3) add(91,'fb','기도가 막혔습니다',['두 손으로 목을 감싸고 소리를 내지 못합니다',sp],v.gcs < 8 ? ['pulsebr','sweep'] : f.fb ? ['backblow'] : ['backblow','airway'],'이물이 나왔는지, 의식을 잃지 않는지');
  if (c.seiz) add(90,'seiz','경련하고 있습니다',['온몸이 규칙적으로 떨립니다'],['safe_sz','o2','suction'],'언제 멈추는지, 멈춘 뒤 숨과 혈당');
  if (p.def.preg && !S.data.born) add(89,'birth','아기가 곧 나올 수 있습니다',['진통이 2분마다 옵니다',f.crown ? '아기 머리가 보입니다' : ''],f.crown ? ['ob_kit','deliver'] : ['ob_exam','ob_kit'],'머리가 보이면 현장에서 받을 준비');
  if (c.secret > .28 && !p.dev.ett) add(88,'secret','입안에 무언가 고여 있습니다',['숨 쉴 때 그렁거립니다',sp],['suction','pos'],'그렁거림이 없어졌는지');
  if (c.edema - fxSum(p,'edema') > .3) add(87,'edema','목 안이 붓고 있습니다',['목소리가 쉬고 숨 들이쉴 때 쌕 소리가 납니다',sp],['epipen','o2'],'숨소리와 목소리, 5분 뒤 다시');
  if (v.gcs <= 8 && !isHeldAirway(p) && p.posture !== 'recovery') add(86,'tongue','혀가 처져 기도가 좁습니다',['코 고는 소리가 납니다',sp],S.sc.csp ? ['jaw','npa'] : ['htcl','npa','pos'],'소리가 없어지고 가슴이 올라오는지');
  if (!p.dev.bvm && !p.dev.vent && (p.ventNow < .45 || v.rr < 9)) add(85,'vent','숨이 너무 부족합니다',[v.rr < 10 ? '숨이 느리고 얕습니다' : '가슴이 조금만 움직입니다',rrText(p),sp],['bvm','reass'],'가슴이 올라오는지, 산소포화도');
  if (c.tptx > .3) add(84,'tptx','가슴 안 압력이 높아지고 있습니다',['한쪽 가슴이 덜 움직입니다','숨이 점점 더 가쁩니다'],['burp','lung','o2'],'바람이 빠진 뒤 숨과 혈압');
  if (c.otx > .2 && !p.dev.seal) add(83,'otx','가슴 상처로 공기가 샙니다',[p.clothed ? '가슴 쪽 옷에 피가 배어 있습니다' : '숨 쉴 때 상처에서 거품이 납니다'],p.clothed ? ['expose','breath'] : ['breath','seal'],'붙인 뒤 숨이 더 차지 않는지');
  if (S.sc.cat === '알레르기' && p.vasoNow > .18) add(82,'ana','온몸 알레르기 반응입니다',[f.hives ? '두드러기가 퍼지고 있습니다' : '얼굴이 붉고 부었습니다',bpSay(p)],['circ','airway','epipen'],'숨, 혈압, 두드러기');
  if (p.spasmNow > .3) add(81,'spasm','숨 내쉬기가 힘듭니다',['한마디 하고 숨을 고릅니다',sp],[f.lung ? '' : 'lung',p.dev.o2 ? '' : 'o2',g1 ? 'neb' : 'mdi','pos'],'쌕쌕거림이 줄었는지, 소리가 아예 안 들리면 더 위험');
  if (v.spo2 < 92 && !p.dev.o2 && !p.dev.bvm) sp ? add(81.5,'hypox','산소가 모자랍니다',[sp,rrText(p)],['o2','pos',p.mon.spo2 ? '' : 'spo2'],'1~2분 뒤 산소포화도') : add(68,'sat','산소가 충분한지 아직 모릅니다',[v.rr > 24 ? '숨이 가빠 보입니다' : '숨이 편해 보이지 않습니다'],['spo2','o2'],'숫자가 94% 아래면 산소');
  if (p.def.co && !p.dev.o2) add(80,'co','일산화탄소에 중독됐을 수 있습니다',['닫힌 곳에서 불을 피운 흔적이 있습니다','포화도 숫자는 믿을 수 없습니다'],['o2'],'의식, 두통, 고농도 산소가 계속 나오는지');
  if (c.lung > .35 && !['sit','fowler'].includes(p.posture) && v.sbp > 95) add(79,'lung','누우면 숨이 더 찹니다',['숨 쉴 때 보글거리는 소리가 납니다',sp],['pos','o2'],'앉힌 뒤 숨이 편해지는지');
  if (p.def.heat && v.temp > 39.5) add(78,'heat','몸이 너무 뜨겁습니다',[p.m.temp ? `체온 ${p.m.temp.v}℃` : '피부가 뜨겁습니다'],['cool','expose','temp'],'체온이 39℃ 가까이 내려오는지');
  if (p.def.preg && S.data.born && c.bleedInt > 20) add(78,'pph','아기를 낳은 뒤 피가 많이 납니다',['패드가 금방 젖습니다',bpSay(p)],['placenta','fundus','nibp'],'자궁이 단단해지는지');
  if (c.glu < 60) add(77,'glu',p.m.glu ? '혈당이 너무 낮습니다' : '저혈당일 수 있습니다',[p.m.glu ? `혈당 ${p.m.glu.v} mg/dL` : '식은땀을 흘리고 말이 이상합니다'],!p.m.glu ? ['bst'] : v.gcs >= 13.5 ? ['oralglu'] : p.dev.iv ? ['dex'] : ['iv','dex'],'5분 뒤 혈당과 의식');
  if (low) { const hidden = bleedAll > 8, inf = S.sc.cat === '감염'; add(76,'shock',hidden ? '몸 안에서 피가 나고 있을 수 있습니다' : '몸에 피가 제대로 돌지 않습니다',[d.circ ? '요골맥박이 약하고 피부가 차갑습니다' : '얼굴이 하얗습니다',bpSay(p)],hidden ? [f.pelvis ? 'binder' : '',...go(),'warm','nibp'] : inf ? ['nibp',p.dev.iv ? 'fluid' : 'iv',...go()] : S.sc.cat === '심혈관' ? ['nibp','ecg','pos',...go()] : S.sc.trauma ? ['nibp',wetNow(p) ? 'cover' : '',...go(),p.dev.iv ? 'fluid' : 'iv','warm'] : ['nibp','pos',p.dev.iv ? 'fluid' : 'iv',...go()],hidden ? '현장에 오래 머물지 않기' : '혈압과 숨소리를 자주 다시'); }
  if (f.patch && !p.dev.patchOff) add(75,'patch','약이 계속 몸으로 들어가고 있습니다',['등에 약 패치가 붙어 있습니다'],['patchoff'],'숨 쉬는 횟수');
  if (S.sc.cat === '의식변화' && p.def.cpss) add(66,'stroke','뇌혈관이 막혔을 수 있습니다',['한쪽 팔다리를 쓰지 못합니다','말이 어눌합니다'],[d.stroke ? '' : 'stroke',p.m.glu ? '' : 'bst',d.collat ? '' : 'collat',...go()],'마지막으로 멀쩡했던 시각');
  if (S.sc.cat === '심혈관') add(65,'acs','심장 혈관 문제일 수 있습니다',['가슴이나 명치가 답답하다고 합니다'],[p.mon.ecg ? '' : 'ecg',g1 && !f.ecg12 ? p.clothed ? 'expose' : 'ecg12' : '',p.m.sbp ? '' : 'nibp',canTalk(p) && (!p.known.sx || !p.known.allergy || f.ownNtg && !p.known.pde5) ? 'talk' : '',f.ownNtg && p.known.pde5 && !p.def.pde5 && !p.ntgN && p.m.sbp && p.m.sbp.v >= 100 ? g1 ? 'ntg' : 'ntgown' : '',S.flags.mech ? '' : 'mech',...(f.ecg12 || !g1 ? go() : [])],'갑자기 의식을 잃지 않는지 계속 봅니다');
  if (p.def.needCsp && !p.dev.collar) add(64,'csp','목을 다쳤을 수 있습니다',['세게 부딪혔습니다',f.neckpain ? '목이 아프다고 합니다' : ''],[p.dev.cman ? '' : 'cspine','collar'],'손발 감각과 움직임');
  if (!d.airway) add(76.6,'a','기도를 아직 보지 않았습니다',[canTalk(p) ? '말은 하고 있습니다' : '말을 하지 못합니다'],['airway'],'소리, 입안, 말할 수 있는지'); if (!d.breath) add(76.4,'b','숨 쉬는 것을 아직 보지 않았습니다',[v.rr > 24 ? '숨이 가빠 보입니다' : ''],['breath','spo2'],'횟수, 깊이, 양쪽이 같은지'); if (!d.circ) add(76.2,'c','피가 잘 도는지 아직 모릅니다',[],['circ','nibp'],'요골맥박, 피부색, 식은땀');
  if (canTalk(p) && !p.known.allergy && d.circ) add(58,'ask','환자 이야기를 아직 듣지 못했습니다',['말을 할 수 있는 상태입니다'],['talk'],'아픈 곳, 시작한 때, 알레르기, 먹는 약'); else if (!canTalk(p) && p.def.hist.other && !d.collat && d.circ) add(58,'ask2','무슨 일이 있었는지 아직 모릅니다',[`${p.def.hist.other.who}에게 물어볼 수 있습니다`],['collat'],'마지막으로 멀쩡했던 때, 병, 먹는 약');
  if (v.temp < 35.5 && !p.dev.blanket) add(56,'cold','몸이 식고 있습니다',['몸을 떨고 피부가 차갑습니다'],['warm'],'젖은 옷과 바닥');
  if (S.arrived && !S.stuck) add(57,'arr','병원에 도착했습니다',[],S.flags.transRe >= S.arrT ? ['handoff'] : ['reass','handoff'],'처음과 지금의 변화');
  return L.sort((a,b) => b.w-a.w);
}
function hintNow(){                              // 힌트 한 장 : 급한 문제가 없으면 다음 할 일
  const p = P(), L = problems(p), o = S.pts.find(q => q !== p && !q.hidden && !q.gone && problems(q).some(x => x.w >= 85));
  if (o && (!L.length || L[0].w < 85)) return { k:'other'+o.i, w:90, t:`${o.name} 환자가 더 급합니다`, see:['이 환자에게 숨, 출혈, 의식 문제가 보입니다'], act:[], chk:'환자를 바꿔 확인하세요', sw:o.i, more:[] };
  if (L.length) return { ...L[0], more:L.slice(1,3).map(x => x.t) };
  const n = nextHint(); return n ? { k:'next'+n[0], w:20, t:'지금 급한 위험은 보이지 않습니다', see:[n[1]], act:[n[0]], chk:'처치한 뒤에는 꼭 다시 봅니다', more:[] } : { k:'wait', w:10, t:'지금 급한 위험은 보이지 않습니다', see:['상태가 바뀌는지 지켜보세요'], act:['reass'], chk:'의식, 숨, 맥박, 혈압', more:[] };
}

/* =====================================================================
   3-6. 현장 제약 : 어둠, 비와 눈, 좁은 곳, 계단, 잠긴 문, 흔들리는 차, 산소와 배터리
   환자의 병은 바꾸지 않는다. 걸리는 시간, 술기가 실패할 가능성, 체온, 압박의 깊이만 바꾼다
   모든 우연은 재현 번호(seed)로 정해진다. 초 단위 시간과 실패 확률은 교육용으로 정한 값이다(검토 필요)
   산소로 버틸 시간 = 압력(bar) × 용기 부피(L) ÷ 분당 유량. 이동 시간의 2배를 준비하는 기준은 검토 필요
   ===================================================================== */
const PLACE = {
  'EF-06':{ way:['stairs','승강기가 없는 2층, 좁고 꺾인 계단'] },
  'EF-07':{ dark:1, out:1 },
  'EF-08':{ tight:1, sp:'문을 활짝 열고 좌석을 뒤로 젖혀 손이 들어갈 자리를 만들었습니다.' },
  'EF-10':{ out:1 },
  'EF-14':{ dark:1, out:1, tac:1 },
  'EF-15':{ dark:1, out:1, cold:1 },
  'EF-16':{ way:['rough','파헤쳐 놓은 공사장 바닥'] },
  'EF-18':{ out:1, way:['rough','차가 들어오지 못하는 자갈길'] },
  'EF-19':{ way:['lift','주 들것이 눕혀서는 들어가지 않는 작은 승강기'] }
};
const siteOf = id => PLACE[id] || {};
const WETW = { rain:1, snow:1 }, wetSay = f => f.wx === 'snow' ? (f.heavy ? '폭설' : '눈') : f.heavy ? '폭우' : '비';
const rideOf = (d, wx) => typeof d.ride === 'function' ? d.ride(wx) : d.ride || 'amb';
function newField(sc, seed, diff){
  const d = siteOf(sc.id), wx = typeof wxOf === 'function' ? wxOf(sc.id, seed, diff) : 'clear';
  return { dark:!!d.dark, out:!!d.out, cold:!!d.cold, tight:!!d.tight, noise:!!d.noise, ice:!!d.ice, way:d.way || ['flat','문 앞까지 평평한 길'], ride:rideOf(d, wx), wx, heavy:diff === 'hard' && !!WETW[wx], lit:0, cover:0, space:0, dev:null, sup:null, n:{} };
}
const onSite = p => !!S && !S.trans && !S.depT && !S.arrived && !(p && p.loaded);
const darkNow = p => !!S.fld && S.fld.dark && !S.fld.lit && onSite(p);
const wetNow = p => !!S.fld && S.fld.out && !!WETW[S.fld.wx] && !S.fld.cover && onSite(p);
const tightNow = p => !!S.fld && S.fld.tight && !S.fld.space && onSite(p);
const shutNow = () => !!S.door && !S.door.open;
const slowRoad = () => { const f = S.fld; return !f || f.ride !== 'amb' ? 1 : f.wx === 'snow' ? (f.heavy ? 1.35 : 1.2) : f.wx === 'rain' ? (f.heavy ? 1.2 : 1.1) : f.wx === 'fog' ? 1.15 : 1; };

/* --- 어둡고 좁은 곳에서 더 걸리는 시간 --- */
const FINE = new Set('iv ett sga needle ecg12 blood exam bleed tq tq2 pack seal splint bst cms stroke disab epiamp epi amio'.split(' ')), ROOM = new Set('iv ett sga bvm htcl jaw opa npa suction board collar binder splint cspine cpr aed'.split(' '));
function siteMul(a, p){ if (!S || !S.fld) return 1; let m = 1; if (FINE.has(a.id)) m *= darkNow(p) ? 1.35 : S.trans && roughNow() ? 1.2 : 1; if (ROOM.has(a.id) && tightNow(p)) m *= 1.3; return m; }
// 바늘이나 튜브가 빗나갈 가능성. 흔들리는 구간에서 보낸 시간이 길수록 커진다. 두 번 실패하면 자리를 잡아 덜 실패한다
function slip(p, id){
  const f = S.fld, T = S.curT || {}; if (!f || p.ar && !S.trans && !f.dark && !f.tight) return null; let r = 0, why = '', tip = '';
  if (S.trans) { const k = T.dur ? (T.rough||0)/T.dur : 0; r = .04 + .66*k; why = k > .12 ? ROADN[f.ride].slip : '차가 움직여 손끝이 흔들렸습니다.'; tip = `${ROADN[f.ride].good}에 맞춰 다시 합니다`; }
  else {
    if (darkNow(p)) { r += .32; why = '어두워서 잘 보이지 않았습니다.'; tip = '불을 비추고 다시 합니다'; }
    if (wetNow(p)) { r += .18; why = why || '젖은 피부가 미끄러워 제대로 고정되지 않았습니다.'; tip = tip || '비를 가리고 물기를 닦은 뒤 다시 합니다'; }
    if (tightNow(p)) { r += .16; why = why || '몸을 틀 자리가 없어 각도가 나오지 않았습니다.'; tip = tip || '자리를 넓히고 다시 합니다'; }
  }
  if (!r) return null; const n = p.slipN = p.slipN || {}; if ((n[id]||0) >= 2) r *= .4; if (S.rng() >= r) return null; n[id] = (n[id]||0) + 1; f.n.slip = (f.n.slip||0) + 1; return { why, tip };
}
function cprEnv(p){                              // 누르는 자리와 흔들림이 압박의 깊이를 줄인다
  const f = S.fld, T = S.actors.me.task; let q = 1; if (!f) return (T && T.id === 'load' ? .65 : 1) * (S.trans ? .85 : 1);
  if (T && T.id === 'load' && T.p === p.i) q = { main:.65, board:.7, scoop:.65, sheet:.4, chair:0 }[T.par.v || 'main'] * (f.way[0] === 'flat' ? 1 : .8);
  if (S.trans) q *= { smooth:.87, slow:.87, stop:.96, halt:.98, curve:.72, bump:.66 }[roadK()] || .85; if (tightNow(p)) q *= .7; return q;
}
function coolTo(p){                              // 지금 있는 곳에서 체온이 향하는 값. 없으면 그대로
  const f = S && S.fld, b = p.dev.blanket; if (p.def.soak) return p.dry ? (b ? 36.8 : 33) : b ? 31.5 : 27; if (p.def.chill) return onSite(p) ? (b ? 35.6 : 30) : b ? 36.8 : 35; if (f && onSite(p) && f.out) { if (wetNow(p)) return b ? 35.9 : 34.3; if (f.cold || f.wx === 'snow') return b ? 36.7 : 34.9; }
  if (f && f.ice && !p.dry) return b ? 35.4 : 33.6; return b ? 36.8 : p.def.cool ? 35.4 : null;
}

/* --- 들것 : 길과 환자에 맞는 것을 고른다 --- */
const GURNEY = {
  main:{ nm:'주 들것', d:'바퀴로 굴립니다. 평평한 길에서 가장 빠르고 흔들림이 적습니다' },
  chair:{ nm:'의자형 들것', d:'앉힌 채로 계단을 내려갑니다. 스스로 앉아 있을 수 있는 환자' },
  sheet:{ nm:'이송 시트', d:'천의 손잡이를 여럿이 잡고 듭니다. 척추를 다치지 않은 환자' },
  scoop:{ nm:'분리형 들것 (스쿱)', d:'둘로 나눠 몸 아래로 밀어 넣습니다. 몸을 굴리지 않습니다' },
  board:{ nm:'긴 척추고정판', d:'단단한 바닥이 됩니다. 온몸을 묶어 고정합니다' }
};
const WAYT = { flat:{ main:0, chair:6, sheet:14, scoop:16, board:16 }, stairs:{ main:80, chair:20, sheet:44, scoop:52, board:52 }, lift:{ main:34, chair:6, sheet:16, scoop:46, board:46 }, rough:{ main:54, chair:44, sheet:34, scoop:26, board:28 }, slope:{ main:110, chair:80, sheet:54, scoop:34, board:38 }, deck:{ main:70, chair:40, sheet:40, scoop:28, board:28 } };
const WAYSAY = { 'stairs main':'꺾이는 곳에서 들것이 걸려 두 번 다시 들었습니다.', 'stairs scoop':'들것이 길어 모퉁이마다 세워서 돌았습니다.', 'stairs board':'고정판이 길어 모퉁이마다 세워서 돌았습니다.', 'lift main':'승강기에 들어가지 않아 머리 쪽을 세우고 손잡이를 접었습니다.', 'lift scoop':'승강기에 들어가지 않아 비스듬히 세워 버텼습니다.', 'lift board':'승강기에 들어가지 않아 비스듬히 세워 버텼습니다.', 'rough main':'바퀴가 빠져 여러 번 들어서 옮겼습니다.', 'rough chair':'바퀴와 다리가 걸려 결국 들고 걸었습니다.', 'slope main':'비탈에서 바퀴를 쓸 수 없어 계속 들고 내려왔습니다.', 'slope chair':'앉힌 채로는 몸이 앞으로 쏠려 자주 멈췄습니다.', 'deck main':'배가 흔들려 바퀴를 고정하지 못하고 들어서 옮겼습니다.', 'deck chair':'배가 흔들려 앉은 몸이 좌우로 쏠렸습니다.' };
function wayCost(dev){
  const f = S.fld, k = f.way[0], hard = k !== 'flat', help = f.sup && f.sup.here; let t = (WAYT[k] || WAYT.flat)[dev]; const say = [WAYSAY[`${k} ${dev}`]];
  if (hard && dev !== 'chair') { if (help) t *= .55; else if (dev === 'sheet' && (k === 'stairs' || k === 'slope')) { t += 16; say.push('세 사람으로는 버거워 중간에 한 번 내려놓았습니다.'); } }
  if (hard && WETW[f.wx]) t += f.heavy ? 18 : 10; if (hard && f.dark && !f.lit) { t += 14; say.push('발밑이 보이지 않아 더듬어 내려왔습니다.'); } if (k === 'stairs' && S.flags.path) t -= 12;
  return { t:Math.max(0, Math.round(t)), why:say.filter(Boolean).join(' ') };
}
function wayBad(p, dev){                         // 환자에게 맞지 않는 들것
  const cs = S.sc.csp && p.def.needCsp, low = p.v.sbp < 90 || p.lossNow > .18 || p.vasoNow > .35, br = p.c.lung > .35 || p.spasmNow > .3 || p.v.rr > 30 && p.v.spo2 < 92;
  if (dev === 'chair') { if (p.ar) return ['crit','심정지 환자를 앉혀서 옮김','앉은 채로는 가슴을 누를 수 없습니다. 눕혀서 압박을 이어 갈 수 있는 들것을 씁니다.','옮기는 동안 압박이 멈췄습니다.']; if (cs) return ['crit','척추를 다쳤을 수 있는 환자를 앉혀서 옮김','세우면 목과 허리에 몸무게가 실립니다.','환자가 등을 움켜쥐며 신음합니다.']; if (p.v.gcs < 9) return ['crit','의식이 없는 환자를 앉혀서 옮김','고개가 떨어지면 기도가 막힙니다. 눕히고 기도를 지킬 수 있는 들것을 씁니다.','고개가 떨어져 숨소리가 거칠어졌습니다.']; if (low) return ['warn','쇼크 환자를 앉혀서 옮김','앉히면 머리로 가는 피가 더 줄어듭니다.','앉히자 얼굴이 더 하얘졌습니다.']; }
  if (dev === 'sheet') { if (cs) return ['crit','척추를 다쳤을 수 있는 환자를 천으로 옮김','천은 몸이 휘어 척추를 지킬 수 없습니다.','들어 올리는 순간 몸이 접혔습니다.']; if (p.ar) return ['warn','천 들것 위에서 가슴압박','바닥이 꺼져 압박이 얕아집니다. 단단한 판을 대거나 평평한 곳에서 누릅니다.','바닥이 꺼져 압박이 얕았습니다.']; }
  if ((dev === 'scoop' || dev === 'board') && !cs && !p.ar && br) return ['warn','숨이 찬 환자를 눕혀서 묶음','누우면 숨이 더 찹니다. 앉을 수 있는 들것을 씁니다.','눕히자 숨을 더 몰아쉽니다.'];
  return null;
}
const bestWay = p => { const k = S.fld ? S.fld.way[0] : 'flat', cs = S.sc.csp && p.def.needCsp, ok = d => !wayBad(p, d); return ['main','chair','sheet','scoop','board'].filter(ok).sort((a,b) => wayCost(a).t + (cs && ['scoop','board'].includes(a) ? -18 : 0) - wayCost(b).t - (cs && ['scoop','board'].includes(b) ? -18 : 0))[0] || (k === 'flat' ? 'main' : 'scoop'); };
const askWay = p => !p.neo && !S.sc.tac;
function carryOn(p, dev){ p.carry = { was:p.posture, dev }; if (p.ar) p.posture = 'supine'; else if (dev === 'chair') { p.posture = 'sit'; if (p.v.gcs < 9) p.dev.manual = null; } else if (dev !== 'main' && dev !== 'sheet') p.posture = 'supine'; }
function carryOff(p){ if (!p.carry) return; if (!p.ar) p.posture = p.carry.was; p.carry = null; }
function siteAdd(id, p, par){                    // 옮기는 길과 두고 온 들것 때문에 더 걸리는 시간
  if (id !== 'load' || !S.fld || !askWay(p)) return 0; const dev = par.v = par.v || bestWay(p); let t = wayCost(dev).t; const q = S.pre;
  if (['chair','sheet'].includes(dev) && q && q.on && !q.kit.includes('chair') && !q.got.chair) { q.got.chair = S.t || .01; q.miss.push('chair'); t += 25; UI.toast('info', '들것이 차에 있습니다', `${GURNEY[dev].nm}${jong(GURNEY[dev].nm) ? '을' : '를'} 가지러 다녀오느라 25초 더 걸립니다.`); }
  carryOn(p, dev); return t;
}
function wayDone(p, par){                        // 태운 뒤 : 무엇으로 어떻게 옮겼는지
  const f = S.fld; if (!f || !askWay(p)) return null; const dev = par.v || 'main', c = wayCost(dev), bad = wayBad(p, dev); carryOff(p); f.dev = f.dev || dev; f.devs = (f.devs||[]).concat([[p.i, dev, bad ? 1 : 0, c.t]]);
  if (bad) { err(bad[0], bad[1], bad[2], p); if (dev === 'chair' && S.sc.csp) p.c.pain = Math.min(10, p.c.pain + 1.5); }
  const fib = dev === 'chair' ? jolt(p, '일으켜 앉히는 순간 고개를 떨구고 숨을 멈췄습니다.') : '';
  return { msg:`${ro(GURNEY[dev].nm.replace(/ \(.*/,''))} 옮겨 ${ridW()}에 태웠습니다.`, side:[c.why, bad ? bad[3] : '', fib].filter(Boolean).join(' ') };
}
const parkDrives = () => !!S.trans && (!S.fld || S.fld.ride === 'amb');           // 배와 헬기에서는 박 대원도 환자 곁에 있다
const ridW = () => ({ amb:'구급차', boat:'배', heli:'헬기' })[S.fld ? S.fld.ride : 'amb'];

/* --- 달리는 차 : 편한 구간과 흔들리는 구간이 번갈아 온다 --- */
const ROADN = {
  amb:{ smooth:'곧은 길', stop:'신호 대기', halt:'갓길에 멈춤', slow:'천천히 달리는 중', curve:'급커브', bump:'울퉁불퉁한 길', slip:'차가 크게 흔들려 바늘 끝이 밀렸습니다.', good:'곧은 길이나 신호 대기' },
  boat:{ smooth:'잔잔한 물결', stop:'속도를 줄임', halt:'엔진을 낮춤', slow:'천천히 가는 중', curve:'배가 크게 돎', bump:'높은 파도', slip:'파도에 배가 솟구쳐 바늘 끝이 밀렸습니다.', good:'물결이 잔잔할 때' },
  heli:{ smooth:'고른 비행', stop:'제자리 비행', halt:'제자리 비행', slow:'천천히 나는 중', curve:'기체가 기움', bump:'난기류', slip:'기체가 흔들려 바늘 끝이 밀렸습니다.', good:'고르게 날 때' }
};
const RDW = { amb:['박 대원','운전'], boat:['정장','배'], heli:['기장','비행'] };
const roughK = k => k === 'curve' || k === 'bump';
function roadK(){ const q = S.road; return !q ? 'smooth' : q.halt > S.t ? 'halt' : q.calm > S.t && roughK(q.k) ? 'slow' : q.k; }
const roughNow = () => !!S.trans && roughK(roadK());
function roadPlan(i){ const r = mulberry((S.seed ^ 0x3c6ef37 ^ (i+1)*7919) >>> 0), a = r(), b = r(), sea = S.fld.ride !== 'amb'; return i % 2 ? { k:a < (sea ? .25 : .45) ? 'curve' : 'bump', d:Math.round((sea ? 40 : 28) + 26*b) } : { k:a < (sea ? .85 : .6) ? 'smooth' : 'stop', d:Math.round(60 + 60*b) }; }
function runRoad(dt){                            // 돌려주는 값 : 남은 거리를 줄이는 속도
  let q = S.road; if (!q) { const n = roadPlan(0); q = S.road = { i:0, k:n.k, end:S.t + n.d, calm:0, halt:0 }; }
  if (q.halt > S.t) { q.end += dt; return 0; } if (S.t >= q.end) { q.i++; const n = roadPlan(q.i); q.k = n.k; q.end = S.t + n.d; }
  return q.calm > S.t ? .82 : 1;
}

/* --- 잠긴 문 --- */
function openDoor(how, text){ const d = S.door; d.open = true; d.how = how; d.t1 = S.t; S.ff = 0; log('evt', `문이 열림: ${text}`); UI.popup('info', '문이 열렸습니다', `${text} ${d.in || ''}`); UI.render(true); }

/* --- 산소, 배터리, 수액 --- */
const TANK = { p:2, m:10 };
function newGear(seed, diff, sc){
  const r = mulberry((seed ^ 0x6a09e6) >>> 0), a = r(), b = r(), c = r(), ez = diff === 'easy';
  return { p:ez ? 140 : Math.round(60 + 90*a), m:ez ? 140 : Math.round(25 + 125*b), bat:ez ? 95 : Math.round(c < .28 ? 9 + 50*c : 40 + 58*c), ml:1000, sp:{ p:1, m:1, bat:1 }, dry:'', off:false, low:'', lowB:0, chk:null, ...(siteOf(sc.id).gear || {}) };
}
const gearOn = () => !!S.gear && !S.sc.tac;
const o2Src = () => S.trans || S.arrived || S.pts.some(p => p.loaded && !p.gone) ? 'm' : 'p';
const o2Flow = () => S.pts.reduce((s,p) => s + (p.gone || p.hidden ? 0 : p.dev.bvm ? (p.dev.bvm.o2 ? 15 : 0) : p.dev.vent ? 10 : p.dev.o2 ? p.dev.o2.flow : 0), 0);
const o2Left = (src, flow) => flow ? S.gear[src]*TANK[src]/flow : Infinity;
const rideMin = () => S.trans ? S.eta/60 : S.hosp ? etaTo(S.hosp) : Math.min(...hospList(S).filter(h => h.ok).map(etaTo));
function runGear(dt){
  const g = S.gear; if (!gearOn()) return; const src = o2Src(), fl = o2Flow();
  if (fl) { g[src] = Math.max(0, g[src] - fl*dt/60/TANK[src]); const m = o2Left(src, fl);
    if (g[src] <= 0 && g.dry !== src) { g.dry = src; if (S.trans) g.outT = 1; S.ff = 0; log('evt', '산소통이 비었음'); UI.popup('danger', '산소통이 비었습니다', '마스크 주머니가 쪼그라들었습니다. 산소통을 바꾸기 전까지 산소가 들어가지 않습니다.'); }
    else if (g[src] > 0 && m < 3.5 && g.low !== src) { g.low = src; UI.toast('warn', '산소 압력이 낮습니다', `지금 유량이면 ${Math.max(1, Math.floor(m))}분쯤 남았습니다.`); UI.sfx('alert'); log('sys', '산소 압력 낮음'); } }
  if (g.dry && g.dry !== src) g.dry = '';
  if ((src === 'p' || S.fld && S.fld.ride !== 'amb') && S.pts.some(p => p.mon && (p.mon.ecg || p.mon.spo2 || p.mon.etco2 || p.dev.aed))) { g.bat = Math.max(0, g.bat - dt/60*.8);
    if (g.bat <= 0 && !g.off) { g.off = true; S.ff = 0; log('evt', '모니터 전원이 꺼짐'); UI.popup('danger', '모니터가 꺼졌습니다', '배터리가 다 됐습니다. 바꾸기 전까지 숫자와 파형을 볼 수 없고 충격도 줄 수 없습니다.'); }
    else if (g.bat < 10 && !g.lowB) { g.lowB = 1; UI.toast('warn', '모니터 배터리가 적습니다', `${Math.ceil(g.bat)}% 남았습니다.`); UI.sfx('alert'); log('sys', '모니터 배터리 부족'); } }
}
function gearPlan(par){                          // 고르지 않고 맡기면 모자란 것만 바꾼다
  if (par.o2 !== undefined) return par; const g = S.gear, n = gearNote(), P = o2Src() === 'p' && n.fl > 0; return { o2:!n.ok && g.sp.m > 0, op:P && (g.dry === 'p' || o2Left('p', n.fl) < 5) && g.sp.p > 0, bat:g.bat < 20 && g.sp.bat > 0, fl:g.ml < 300 };
}
function gearNote(){                             // 점검한 순간의 숫자
  const src = 'm', fl = o2Flow() || 0, use = fl || 15, m = Math.max(1, Math.round(rideMin())), left = Math.floor(o2Left(src, use)); return { src, fl, use, m, left, bar:Math.round(S.gear[src]), ok:left >= m*2, bat:Math.round(S.gear.bat), ml:Math.round(S.gear.ml) };
}

/* --- 매 순간 --- */
function runSite(dt){
  const f = S.fld; if (!f) return 1;
  if (f.sup && !f.sup.here && S.t >= f.sup.at) { f.sup.here = true; log('evt', `${f.sup.n} 도착`); if (onSite()) { UI.toast('info', f.sup.n, '도착했습니다. 들것을 함께 들 수 있습니다.'); UI.sfx('alert'); } }
  const d = S.door; if (d && !d.open && d.due && S.t >= d.due) openDoor('team', '구조대가 문틀을 벌려 문을 열었습니다.');
  runGear(dt); return S.trans ? runRoad(dt) : 1;
}
/* --- 채점과 돌아보기에 쓰는 기록 --- */
function siteItems(S){
  const f = S.fld, L = []; if (!f || S.sc.tac) return L; const v = (f.devs||[])[0], w = f.way[0];
  if (v && (w !== 'flat' || v[2])) L.push({ d:'이송', w:5, t:'환자와 길에 맞는 들것 고르기', why:`나가는 길은 ${f.way[1]}이었습니다. 앉을 수 있는지, 척추를 다쳤는지, 압박이 필요한지를 함께 봅니다.`, ok:!v[2] && v[3] <= Math.min(...Object.keys(GURNEY).map(k => (WAYT[w]||WAYT.flat)[k])) + 34 });
  if (f.dark) L.push({ d:'안전', w:3, t:'어두운 현장에서 불부터 비추기', why:'보이지 않으면 상처도 정맥도 놓칩니다.', ok:!!f.lit });
  if (f.out && WETW[f.wx]) L.push({ d:'처치', w:3, t:`${wetSay(f)}${wetSay(f) === '비' ? '를' : '을'} 가리고 체온 지키기`, why:'젖은 몸은 금방 식습니다. 몸이 식으면 피가 잘 멎지 않습니다.', ok:!!f.cover || S.depT - (S.flags.scene||0) < 240 && S.pts.some(p => p.dev.blanket) });
  if (f.tight) L.push({ d:'처치', w:2, t:'처치할 자리 만들기', why:'손이 들어가지 않으면 압박도 기도 확보도 얕아집니다.', ok:!!f.space });
  if (S.door) L.push({ d:'안전', w:5, t:'잠긴 문 앞에서 바로 구조대 부르기', why:'문 뒤에 환자가 쓰러져 있을 수 있어 차서 열지 않습니다. 부르는 동안에도 말을 겁니다.', ok:S.door.how === 'team' && S.door.call < 90 });
  if (S.depT) L.push({ d:'이송', w:3, t:'떠나기 전후로 산소, 배터리, 수액 확인', why:'산소는 가는 시간의 두 배를 준비합니다. 도로가 막히거나 병원이 바뀔 수 있습니다.', ok:!!(S.gear && S.gear.chk) && !S.gear.outT });
  return L;
}

/* =====================================================================
   3-7. 소생실 : 인계한 뒤 의사의 지시를 네 사람에게 한꺼번에 나눈다
   심정지, 회복 직후, 중증 외상 환자만 이어진다. 환자의 생사는 인계할 때 정해지고 여기서는 팀워크만 기록한다
   이름을 불러 맡기고 들은 지시를 되풀이해 말하는 방식은 소생술 팀 교육 내용이다. 제한 시간은 교육용으로 정한 값(검토 필요)
   ===================================================================== */
const ERH = { me:'나', kim:'김 대원', n1:'이 간호사', n2:'정 간호사' };
// 이름, 의사가 하는 말, 걸리는 초(0이면 계속 맡는 일), 하는 중이라고 적을 말
const ERJ = {
  neck:['머리와 목 잡기','침대로 옮기겠습니다. 누가 머리와 목을 잡아 주세요. 하나, 둘, 셋에 갑니다.',6,'머리와 목을 잡는 중'],
  cpr:['가슴압박 이어받기','가슴압박을 이어받겠습니다. 누가 누르나요?',0,'가슴압박 중'],
  press:['상처 계속 누르기','피 나는 곳에서 손을 떼지 마세요. 누가 이어서 눌러 주세요.',0,'상처를 누르는 중'],
  bag:['앰부로 숨 넣기','앰부는 누가 잡나요? 가슴이 올라올 만큼만 넣어 주세요.',0,'앰부를 짜는 중'],
  o2:['산소 바꿔 달기','산소를 병원 것으로 바꿔 달아 주세요.',4,'산소를 바꾸는 중'],
  cut:['가위로 옷 자르기','옷을 잘라 주세요. 온몸을 다 봐야 합니다.',7,'옷을 자르는 중'],
  mon:['모니터 붙이기','병원 모니터와 패드를 붙여 주세요.',7,'모니터를 붙이는 중'],
  iv:['정맥로 하나 더','정맥로를 하나 더 잡아 주세요. 굵은 바늘로요.',11,'정맥로를 잡는 중'],
  bp:['혈압 재기','혈압을 바로 재 주세요.',5,'혈압을 재는 중'],
  ecg12:['12유도 심전도','12유도 심전도를 찍어 주세요.',8,'심전도를 찍는 중'],
  warm:['덮어서 따뜻하게','젖은 옷은 치우고 따뜻하게 덮어 주세요.',5,'이불을 덮는 중'],
  log:['시간 적기','지금부터 시간과 약을 모두 적어 주세요.',0,'기록하는 중']
};
const erHold = k => !ERJ[k][2];
function erPt(S){                                 // 소생실로 바로 들어가는 환자
  if (!S || !S.flags.handoff || S.sc.tac) return null; const L = S.pts.filter(p => !p.hidden && !p.gone && !p.neo), kind = p => p.ar ? 'arrest' : p.arHist ? 'rosc' : S.sc.trauma && (p.v.sbp < 100 || p.v.gcs < 13 || (p.lossNow||0) > .15 || p.def.amp) ? 'trauma' : '';
  for (const k of ['arrest','rosc','trauma']) { const p = L.find(x => kind(x) === k); if (p) return { p, kind:k }; } return null;
}
const erMin = (S, t) => Math.max(1, Math.round((S.t - t)/60));
function erAsk(id, p, S){                         // 의사가 묻거나 시키면 이름과 숫자까지 되풀이해 답한다
  const low = p.m && p.m.sbp, a = p.ar || p.arHist;
  if (id === 'epi') return { say:'에피네프린 1밀리그램, 정맥으로 주세요.', o:[['이 간호사님, 에피네프린 1밀리그램 정맥으로요. 들어가면 말해 주세요.',1],['누가 에피네프린 좀 주세요.',0,'누구에게 하는 말인지 몰라 아무도 움직이지 않을 수 있습니다.'],['이 간호사님, 에피네프린 10밀리그램 정맥으로요.',0,'숫자가 바뀌었습니다. 들은 그대로 되풀이해야 틀린 지시를 바로 잡습니다.']], re:'이 간호사: "에피네프린 1밀리그램 들어갔습니다."' };
  if (id === 'rhythm') return a.rhythm === 'VF' ? { say:'심실세동입니다. 충전하겠습니다. 모두 떨어져 주세요.', o:[['저도, 산소도, 침대에 닿은 사람도 없습니다.',1],['압박은 계속할까요?',0,'충격을 주는 순간에는 아무도 환자에게 닿으면 안 됩니다.'],['네.',0,'모두 떨어졌는지 눈으로 보고 소리 내어 알려야 합니다.']], re:'의사: "충격 줬습니다. 바로 압박 이어 가세요."' }
    : { say:'압박을 잠깐 멈추고 리듬을 보겠습니다. 맥박이 있나요?', o:[['맥박 없습니다. 압박 다시 들어갑니다.',1],['잘 모르겠습니다. 조금 더 만져 보겠습니다.',0,'맥박 확인은 10초를 넘기지 않습니다. 확실하지 않으면 바로 누릅니다.'],[a.rhythm === 'PEA' ? '화면에 파형이 있으니 압박은 쉬겠습니다.' : '일직선이니 압박은 그만하겠습니다.',0,a.rhythm === 'PEA' ? '파형이 있어도 맥박이 없으면 심장은 피를 내보내지 못합니다.' : '소생술을 멈출지는 의사가 정합니다.']], re:'의사: "네, 바로 이어 가세요."' };
  if (id === 'blood') return { say:'O형 적혈구 두 단위를 요청해 주세요.', o:[['정 간호사님, O형 적혈구 두 단위 요청해 주세요. 되면 알려 주세요.',1],['누가 피 좀 불러 주세요.',0,'누가, 무슨 피를, 얼마나 부를지 알 수 없습니다.'],['정 간호사님, O형 적혈구 네 단위 요청해 주세요.',0,'숫자가 바뀌었습니다. 들은 그대로 되풀이해야 합니다.']], re:'정 간호사: "O형 적혈구 두 단위 요청했습니다."' };
  if (id === 'tq') { const m = erMin(S, p.dev.tq); return { say:'지혈대는 언제 감았나요?', o:[[`${m}분 전에 감았습니다. ${p.done.tqcheck ? '시각은 지혈대에 적어 두었습니다.' : '기록지에 시각이 있습니다.'}`,1],['얼마 안 됐습니다.',0,'숫자가 없으면 언제까지 수술해야 하는지 정할 수 없습니다.'],[m > 25 ? '10분쯤 됐을 겁니다.' : `${m + 30}분쯤 됐을 겁니다.`,0,`기록에는 ${m}분 전으로 되어 있습니다. 짐작하지 말고 기록을 봅니다.`]], re:'의사: "좋습니다. 수술실에 알리겠습니다."' }; }
  if (id === 'rosc') { const m = erMin(S, p.roscAt || S.t), n = a.shocks || 0; return { say:'맥박은 언제 돌아왔고, 충격은 몇 번 줬나요?', o:[[`${m}분 전에 돌아왔습니다. 충격은 ${n ? `${n}번 줬습니다` : '주지 않았습니다'}.`,1],['조금 전에 돌아왔습니다. 충격도 몇 번 줬습니다.',0,'숫자가 없으면 멈춰 있던 시간을 셈할 수 없습니다.'],[`${m}분 전에 돌아왔습니다. 충격은 ${n + 2}번 줬습니다.`,0,`기록에는 충격이 ${n}번입니다. 짐작하지 말고 기록을 봅니다.`]], re:'의사: "네, 심장내과에 바로 연락하겠습니다."' }; }
  // 마지막 혈압 : 잰 적이 없으면 없다고 말하는 것이 맞는 답이다
  return low ? { say:'마지막 혈압이 얼마였나요?', o:[[`${erMin(S, low.t)}분 전에 수축기 ${low.v}이었습니다.`,1],['그냥 조금 낮았습니다.',0,'숫자로 말해야 좋아지는지 나빠지는지 견줄 수 있습니다.'],[`수축기 ${low.v < 100 ? low.v + 30 : low.v - 30}쯤이었습니다.`,0,`기록에는 ${low.v}입니다. 짐작한 숫자는 치료를 틀어지게 합니다.`]], re:'의사: "알겠습니다. 계속 재 주세요."' }
    : { say:'마지막 혈압이 얼마였나요?', o:[['재지 못했습니다. 지금 바로 재겠습니다.',1],['90쯤이었을 겁니다.',0,'재지 않은 숫자를 말하면 치료가 틀어집니다.'],['괜찮았던 것 같습니다.',0,'재지 않았다면 재지 않았다고 말해야 합니다.']], re:'의사: "네, 바로 재 주세요."' };
}
// [나오는 초, 일이나 질문, 기다려 주는 초]
function erPlan(kind, p, S){
  const br = !!(p.dev.bvm || p.dev.sga || p.dev.ett || p.dev.vent || p.v.rr < 9), cut = 'cut', L = [], low = p.v.sbp < 100 || (p.lossNow||0) > .15;
  if (kind === 'arrest') L.push([0,'cpr',9],[3,'bag',12],[6,cut,17],[9,'mon',19],[14,'iv',24],[21,'?epi',13],[31,'log',17],[41,'swap',10],[49,'?rhythm',12]);
  else if (kind === 'rosc') L.push([0,br ? 'bag' : 'o2',10],[3,'mon',15],[6,'bp',16],[10,'ecg12',19],[15,'iv',22],[22,'?rosc',13],[32,cut,16],[37,'log',16],[43,'?bp',12]);
  else { const held = p.dev.press || p.dev.pack || p.c.bleedExt > 8; L.push([0,p.def.needCsp ? 'neck' : 'mon',9]); if (held) L.push([4,'press',10]); L.push([6,cut,16],[9,br ? 'bag' : 'o2',15]); if (p.def.needCsp) L.push([12,'mon',18]); L.push([16,'iv',22],[23,low ? '?blood' : '?bp',13],[33,'warm',16],[37,'log',16]); if (p.dev.tq || low) L.push([43,p.dev.tq ? '?tq' : '?bp',12]); }
  return L;
}
const ERK = { easy:1.6, normal:1.2, hard:.95 };
function erNew(S, r){                             // r : 0에서 1 사이의 수를 주는 함수(재현 번호로 만든다)
  const q = erPt(S); if (!q) return null; const k = ERK[S.diff] || 1.2;
  return { kind:q.kind, p:q.p.i, t:0, jump:0, k, i:0, plan:erPlan(q.kind, q.p, S).map(([a,b,c]) => [a*(k > 1 ? 1 + (k-1)*.5 : k), b, c*k]), open:[], sel:0, who:{ me:null, kim:null, n1:null, n2:null }, done:{}, ask:null, say:'', gap:0, rnd:r, over:false, end:0, res:{ miss:[], bad:[], q:[], tall:0 }, grade:S.grade };
}
const erMix = (n, r) => { const a = [...Array(n).keys()]; for (let i = n-1; i > 0; i--) { const j = Math.floor(r()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
function erOpenJob(E, k, lim, o){ if (E.open.some(x => x.k === k)) return; E.open.push({ k, left:lim, lim, ...(o||{}) }); if (E.sel >= E.open.length) E.sel = 0; }
function erStep(E, dt, S){                        // 돌려주는 값 : 이번에 새로 생긴 일의 이름들
  const ev = [], p = S.pts[E.p]; if (E.over) return ev; E.t += dt;
  while (E.i < E.plan.length && E.t >= E.plan[E.i][0] && !(E.ask && E.plan[E.i][1][0] === '?')) {
    const [,k,lim] = E.plan[E.i++];
    if (k[0] === '?') { const a = erAsk(k.slice(1), p, S); E.ask = { ...a, id:k.slice(1), left:lim, lim, mix:erMix(3, E.rnd) }; E.say = a.say; ev.push('ask'); }
    else if (k === 'swap' && (E.doc || E.open.some(x => x.k === 'cpr'))) E.jump += Math.max(0, 120 - E.t - E.jump);
    else if (k === 'swap') { E.jump += Math.max(0, 120 - E.t - E.jump); erOpenJob(E, 'cpr', lim, { swap:1 }); E.open.unshift(E.open.pop()); E.sel = 0; E.say = '2분 됐습니다. 리듬을 보는 동안 누르는 사람을 바꿔 주세요.'; ev.push('swap'); }
    else { erOpenJob(E, k, lim); E.say = pickLine([ERJ[k][1], ...(ERV[k]||[])], 1); ev.push('order'); }
  }
  for (const o of E.open.slice()) {
    o.left -= dt; if (o.left > 0) continue; const key = o.k + (o.swap ? '2' : ''); o.missed = (o.missed||0) + 1; if (!E.res.miss.includes(key)) E.res.miss.push(key); ev.push('miss');
    if (o.missed < 2 && (o.k === 'cpr' && !o.swap || o.k === 'press')) { o.left = o.lim; E.say = o.k === 'cpr' ? '압박이 비었습니다. 누가 바로 눌러 주세요!' : '상처에서 피가 납니다. 바로 눌러 주세요!'; } else { E.open.splice(E.open.indexOf(o), 1); E.sel = 0; E.say = o.swap ? '그대로 갑니다. 다음에는 2분마다 바꿔 주세요.' : `${ERJ[o.k][0].replace(/ 이어받기$/,'')}, 제가 하겠습니다.`; E.done[o.k] = 1; if (o.k === 'cpr' && !o.swap) E.doc = 1; }
  }
  for (const w in E.who) { const x = E.who[w]; if (!x) continue; x.t += dt; if (x.d && x.t >= x.d) { E.done[x.k] = 1; E.who[w] = null; ev.push('done'); } }
  if (E.kind === 'arrest' && !E.doc && !Object.values(E.who).some(x => x && x.k === 'cpr')) E.gap += dt;
  if (E.ask) { E.ask.left -= dt; if (E.ask.left <= 0) { const a = E.ask; E.res.q.push({ t:a.say, ok:false, my:'', best:a.o[0][0], why:'대답이 없으면 지시가 전해졌는지 알 수 없습니다.' }); E.ask = null; E.say = '못 들으셨나요? 제가 직접 말하겠습니다.'; ev.push('miss'); } }
  if (!E.res.tall && E.plan.slice(0,5).every(([,k]) => k[0] === '?' || E.done[k] || Object.values(E.who).some(x => x && x.k === k))) E.res.tall = E.t;
  if (E.i >= E.plan.length && !E.ask && E.open.length && E.t > E.plan[E.plan.length-1][0] + 24*E.k) { E.open.forEach(o => E.res.miss.includes(o.k) || E.res.miss.push(o.k)); E.open = []; if (E.kind === 'arrest') E.doc = 1; ev.push('miss'); }   // 끝없이 돌려 막으면 의료진이 맡는다
  if (E.i >= E.plan.length && !E.open.length && !E.ask && !Object.values(E.who).some(x => x && x.d)) { if (!E.end) { E.end = E.t + 1.6; E.say = '여기까지 고맙습니다. 이제 저희가 이어 가겠습니다.'; ev.push('end'); } else if (E.t >= E.end) { E.over = true; ev.push('over'); } }
  return ev;
}
function erGive(E, w){                            // 고른 지시를 한 사람에게 맡긴다
  const o = E.open[E.sel] || E.open[0], x = E.who[w]; if (!o) return { ok:false, t:'지금은 맡길 일이 없습니다.' };
  if (x && x.d) return { ok:false, t:`${ERH[w]}${jong(ERH[w]) ? '은' : '는'} ${ERJ[x.k][3]}입니다. 끝나야 다음 일을 할 수 있습니다.` };
  if (o.k === 'iv' && w === 'me' && E.grade === 2) { if (!E.res.bad.includes('iv2')) E.res.bad.push('iv2'); E.say = '2급 응급구조사는 정맥로를 잡을 수 없습니다. 다른 분이 해 주세요.'; return { ok:false, bad:1, t:E.say }; }
  if (o.swap && x && x.k === 'cpr') { if (!E.res.bad.includes('same')) E.res.bad.push('same'); E.say = '같은 분이 계속 누르면 얕아집니다. 다른 분으로 바꿔 주세요.'; return { ok:false, bad:1, t:E.say }; }
  E.open.splice(E.open.indexOf(o), 1); E.sel = 0;
  if (o.swap) for (const k in E.who) if (E.who[k] && E.who[k].k === 'cpr') E.who[k] = null;
  if (o.k === 'cpr') E.doc = 0; if (x) { erOpenJob(E, x.k, (x.k === 'cpr' || x.k === 'press' ? 7 : 12)*E.k); if (x.k === 'cpr') E.say = '압박이 비었습니다. 누가 바로 눌러 주세요!'; }
  E.who[w] = { k:o.k, d:ERJ[o.k][2], t:0 }; if (o.k === 'cpr') E.done.cpr = 1; return { ok:true };
}
function erAnswer(E, n){
  const a = E.ask; if (!a) return null; const o = a.o[n]; E.ask = null; E.res.q.push({ t:a.say, ok:!!o[1], my:o[0], best:a.o[0][0], why:o[2] || '' }); E.say = o[1] ? a.re.replace(/^의사: "(.*)"$/,'$1') : o[2]; E.sayBy = o[1] && !/^의사/.test(a.re) ? a.re.split(':')[0] : ''; if (E.sayBy) E.say = a.re.replace(/^[^:]*: "(.*)"$/,'$1'); return { ok:!!o[1] };
}
const erSum = E => ({ kind:E.kind, gap:Math.round(E.gap), miss:E.res.miss, bad:E.res.bad, q:E.res.q, tall:Math.round(E.res.tall) });
function erItems(S){
  const e = S.er, L = []; if (!e) return L;
  if (e.kind === 'arrest') L.push({ d:'처치', w:5, t:'소생실에서 압박이 끊기지 않게 이어받기', why:'사람과 침대가 바뀌는 순간에 압박이 가장 길게 끊깁니다. 누가 누를지부터 정합니다.', ok:e.gap <= 10 });
  L.push({ d:'소통', w:4, t:'여러 사람에게 한꺼번에 역할 나누기', why:'한 사람이 차례로 하면 늦습니다. 계속 맡을 일과 금방 끝날 일을 나눠 맡깁니다.', ok:e.miss.length <= 1 && !e.bad.length });
  L.push({ d:'소통', w:4, t:'지시를 이름과 숫자까지 되풀이해 말하기', why:'이름을 부르고 들은 숫자를 다시 말하면 잘못 들은 지시를 그 자리에서 고칠 수 있습니다.', ok:e.q.length > 0 && e.q.every(x => x.ok) }); return L;
}

/* =====================================================================
   3-7. 대사 엔진 : 같은 말을 되풀이하지 않게 고른다
   대사는 보이는 상태(통증, 숨, 혈압, 체온, 의식)와 장소에서만 나온다. 환자 상태와 난수(S.rnd)는 건드리지 않는다
   묻지 않은 병력, 약, 알레르기는 여기서 말하지 않는다
   앞머리 표시  b 숨참  n 숨 괜찮음  p 많이 아픔  q 편안함  w 혈압 낮음  c 추움  h 뜨거움  o 65세 이상  y 40세 미만  m 남  f 여  v 열 없음  d 의식 없음  u 또렷하지 않음  a 또렷함  s 경련 중  z 경련 아님  k 목이 막힘  r 심정지 아님  l 아기 나오기 전  t 아직 깔려 있음  (여러 개면 모두 맞아야 한다)
   ===================================================================== */
let SAID = [], saidS = null, lineN = 0;
const LV = s => s.split('|');
const TAGF = {
  b:p => p.v.rr > 28 || p.v.spo2 < 90, n:p => p.v.rr <= 26 && p.v.spo2 >= 92, p:p => (p.painNow||0) >= 5, q:p => (p.painNow||0) < 4 && p.v.rr <= 26 && p.v.spo2 >= 92 && p.v.sbp >= 95, w:p => p.v.sbp < 90,
  c:p => p.v.temp < 35.5, h:p => p.v.temp > 38.8, o:p => p.age >= 65, y:p => p.age < 40, m:p => p.sex === 'M', f:p => p.sex === 'F',
  v:p => p.v.temp < 38, d:p => p.ar || p.v.gcs < 9.5, u:p => level(p) !== 'A', a:p => level(p) === 'A', s:p => !!p.c.seiz, z:p => !p.c.seiz, k:p => p.c.fb > .6, r:p => !p.ar, l:() => !S.data.born, t:p => !p.done.lift };
function fits(p, L){ if (p.dev && (p.dev.ett || p.dev.sga)) L = L.filter(s => !/신음|말|소리|운다|기침/.test(s)); return L.map(s => { const m = /^([a-z]+):/.exec(s); if (!m) return s; return [...m[1]].every(k => TAGF[k] && TAGF[k](p)) ? s.slice(m[0].length) : null; }).filter(Boolean); }
function pickLine(L, must){                      // 아직 안 한 말부터. must 면 다 썼을 때 가장 오래전에 한 말을 고른다
  if (S !== saidS) { saidS = S; SAID = SAID.slice(-30); } if (!L.length) return ''; lineN++; const seed = S ? S.seed : 7, F = L.filter(x => !SAID.includes(x)); let x;
  if (F.length) x = F[Math.floor(mulberry((seed ^ lineN*7919) >>> 0)()*F.length)]; else if (!must) return ''; else x = L.slice().sort((a,b) => SAID.lastIndexOf(a) - SAID.lastIndexOf(b))[0];
  SAID.push(x); if (SAID.length > 220) SAID.shift(); return x;
}
const styleOf = p => p.age < 7 ? 'tot' : p.age < 14 ? 'kid' : { 'EF-06':'slur', 'EF-14':'mil', 'EF-21':'drunk', 'EF-22':'grump', 'EF-32':'sed' }[S.sc.id] || '';

/* --- 처치마다 하는 말 : A 또렷함, C 흐림, P 통증에만 --- */
const LN = {
  ppe:{ A:LV('n:장갑 끼시네요. 저 많이 안 좋은 거예요?|q:오시느라 고생하셨어요.|p:얼른요, 얼른 좀 봐 주세요…') },
  light:{ A:LV('아, 눈부셔요.|이제 좀 보이네요.') },
  cover:{ A:LV('비 안 맞으니까 좀 낫네요…|감사합니다… 얼굴에 자꾸 떨어져서…') },
  avpu:{ A:LV('네, 듣고 있어요.|네… 여기 있어요.|저 정신은 있어요.|p:들려요… 들리니까 빨리요…|b:네… 네…|o:응, 들려. 말해 봐요.|눈 뜨고 있어요. 안 잤어요.'), C:LV('…네? 누구라고요…?|으응… 왜… 왜 그래요…|*이름을 부르자 눈을 떴다가 다시 감는다.|…지금 몇 시예요…|*한 박자 늦게 고개를 돌린다.'), P:LV('*어깨를 세게 두드리자 손을 밀어낸다.|*신음하며 미간을 찌푸린다.|*잠깐 눈을 떴다가 초점 없이 감는다.') },
  bleed:{ A:LV('피가… 많이 나요?|q:어디 피 나요? 저는 안 보여서…|p:거기 말고요… 아, 거기요…|q:피는 안 나는 것 같은데요.'), C:LV('*손이 지나갈 때마다 몸을 움츠린다.|만지지 마…') },
  cspine:{ A:LV('고개 돌리면 안 돼요?|목은 꼭 잡고 있어야 해요?|네, 안 움직일게요.|p:목 말고… 아픈 데부터요…'), C:LV('놔… 고개 좀 돌리자…|*잡은 손을 치우려고 한다.|왜… 머리를…'), P:LV('*고개를 틀려다 멈춘다.|*이를 악물며 낮게 신음한다.') },
  airway:{ A:LV('n:아— 이렇게요?|n:입안에 뭐 없어요.|n:침은 삼켜져요.|n:목소리는 나와요, 이렇게.'), C:LV('*입을 조금만 벌린다.|아… 왜… 입은 왜요…|*혀를 내밀다 만다.'), P:LV('*턱을 만지자 고개를 돌린다.|*입을 벌리자 신음이 새어 나온다.') },
  breath:{ A:LV('n:숨 쉬는 건 괜찮아요.|n:이렇게 크게 쉬면 돼요?|p:크게 쉬면… 아파요…|n:긴장해서 좀 빠른 것 같아요.'), C:LV('*가슴에 손을 대자 얕게 숨을 들이쉰다.|후… 으…|*입으로 숨을 쉰다.') },
  circ:{ A:LV('v:제 손이 좀 차죠?|맥이 빨라요?|q:심장은 잘 뛰고 있죠?|w:손끝이 저려요…|b:가슴이… 막 뛰어요…'), C:LV('*손을 잡자 약하게 쥔다.|v:손… 차가워…|*손톱을 누르자 손을 뺀다.') },
  disab:{ A:LV('아, 눈부셔.|네, 손에 힘 줄게요. 이만큼요?|오늘이 무슨 요일이더라… 아, 알아요, 알아요.|불빛 따라가라고요? 네.'), C:LV('여기가… 병원인가…|손… 이 손요…?|*불빛을 피해 눈을 감는다.|올해가… 음…'), P:LV('*손톱을 누르자 팔을 움츠린다.|*눈꺼풀을 올리자 낮게 신음한다.') },
  expose:{ A:LV('꼭 벗어야 해요? …네.|c:추운데… 금방 덮어 주세요…|사람들 보는데… 좀 가려 주세요.|옷은 잘라도 돼요. 괜찮아요.|p:살살요… 스치기만 해도 아파요…'), C:LV('v:춥다… 뭐 하는 거야…|*옷깃을 붙잡는다.|벗기지 마…'), P:LV('*옷을 자르는 동안 몸을 떤다.|*팔을 가슴 쪽으로 끌어당긴다.') },
  spo2:{ A:LV('손가락에 끼는 거 병원에서 해 봤어요.|숫자 얼마예요? 괜찮은 거예요?|손이 떨려서 자꾸 빠지네요.|b:이거… 낮은 거죠…?|이거 끼고 있으면 돼요?'), C:LV('*손가락을 접었다 편다.|이거… 뭐야…|*집게를 신기한 듯 내려다본다.') },
  nibp:{ A:LV('얼마 나왔어요?|q:평소보다 높게 나올 것 같은데요. 긴장해서.|팔에 힘 빼고 있을게요.|또 재요? 네, 재세요.|w:왜 자꾸 재요… 많이 낮아요?|p:팔까지 조이니까… 으…|o:요새 혈압을 통 못 쟀어요.'), C:LV('조여… 아파…|*팔을 빼려고 몸을 튼다.|언제 끝나요…'), P:LV('*팔이 조이자 낮게 신음한다.|*손가락을 움찔한다.') },
  ecg:{ A:LV('이 스티커 떼면 아파요?|앗, 차가워.|화면에 뛰는 게 제 심장이에요?|이상한 거 나와요?|가만히 있으면 되죠?'), C:LV('*가슴에 붙은 선을 만지작거린다.|이거 떼요…|*전선을 잡아당기려 한다.') },
  ecg12:{ A:LV('숨도 참아요?|이건 아까보다 많이 붙이네요.|b:누우면… 숨이 차요… 빨리요…|네, 안 움직일게요.|이걸로 심장이 다 보여요?'), C:LV('*말해도 자꾸 어깨를 움직인다.|언제까지… 있어요…') },
  etco2:{ A:LV('코에 이걸 계속 끼고 있어요?|숨 쉴 때마다 화면이 움직이네요.|조금 불편한데 참을게요.'), C:LV('*코 밑을 자꾸 문지른다.|간지러워…') },
  temp:{ A:LV('열이 있어요?|h:계속 으슬으슬해요.|c:너무 추워요… 몇 도예요?|귀에 재는 거예요?'), C:LV('*고개를 돌려 버린다.|귀… 만지지 마…') },
  bst:{ A:LV('아, 따가워. 금방 끝나죠?|왼손으로 해 주세요.|몇 나왔어요?|바늘은 언제 봐도 싫네요.'), C:LV('아야! 하지 마…|*손을 뒤로 숨긴다.|왜… 찔러…'), P:LV('*손끝을 찌르자 팔을 끌어당긴다.|*짧게 신음한다.') },
  reass:{ A:LV('q:아까보다 나아요.|q:조금 살 것 같아요.|p:아픈 건 그대로예요…|b:숨이… 아직 차요…|w:자꾸 눈앞이 흐려져요…|제가 지금 어떤 상태예요?|좋아지고 있는 거 맞죠?'), C:LV('*같은 질문에 이번에는 고개만 끄덕인다.|자꾸… 물어보지 마…|…졸려요…'), P:LV('*자극에 아까처럼 신음한다.|*눈썹을 찡그린다.') },
  exam:{ A:LV('거긴 괜찮아요.|눌러도 안 아파요.|p:거기 말고 다른 데가 아파요.|q:거기는 멀쩡해요.'), C:LV('*누르는 손을 밀어낸다.|으응…|거기… 아니…') },
  lung:{ A:LV('차갑네요. 숨 크게 쉴까요?|등도 들어요?|n:후우… 이렇게요?|b:크게… 못… 쉬겠어요…|기침 나올 것 같아요. 콜록.'), C:LV('*청진기가 닿자 움찔한다.|*숨을 쉬라는 말에 잠깐 숨을 멈춘다.') },
  stroke:{ A:LV('이— 이렇게요?|양팔 똑같이 들고 있어요?|저 푸른 바다… 이거 맞아요?|말은 잘 나와요. 그렇죠?'), C:LV('*한 번 더 말해 주자 뒤늦게 팔을 든다.|따라… 뭐라고요…?') },
  cms:{ A:LV('발가락 움직이는 거 보여요?|네, 느껴져요.|손끝이 좀 저려요.|p:움직이면… 아파요…'), C:LV('*발을 건드리자 조금 당긴다.|간지러워…') },
  calm:{ A:LV('네… 말해 주시니까 좀 낫네요.|제 옆에 계속 계시는 거죠?|알겠어요. 숨 천천히 쉬어 볼게요.|무서웠는데… 고맙습니다.|p:아픈 것만… 어떻게 좀요…|b:네… 천천… 천천히…|o:아이고, 고마워요. 젊은 양반들이 고생이네.'), C:LV('*목소리 쪽으로 고개를 돌린다.|…가지 마요…|*표정이 조금 편해진다.'), P:LV('*잡은 손에 힘이 살짝 들어온다.|*신음이 잦아든다.') },
  suction:{ A:LV('우웩… 조금만 쉬었다가요.|목구멍이 까끌까끌해요.|콜록… 이제 좀 시원해요.'), C:LV('*관을 입으로 밀어낸다.|으윽… 그만…'), P:LV('*캑, 하고 기침한다.|*얼굴을 찡그리며 몸을 비튼다.') },
  pos:{ A:LV('네, 이렇게 있을게요.|b:앉으니까… 조금… 나아요…|천천히 해 주세요. 어지러워요.|p:아야… 잠깐만요, 잠깐만…|이 자세로 얼마나 있어요?'), C:LV('*몸을 돌려 주자 힘없이 기댄다.|어디… 눕혀요…'), P:LV('*자세가 바뀌자 짧게 신음한다.') },
  o2:{ A:LV('바람 소리가 크네요.|b:조금만… 더 세게… 안 돼요?|n:마스크 쓰니까 말하기가 힘드네요.|고무 냄새가 나요.|b:이거… 벗으면 안 되죠…?|한결 낫네요.'), C:LV('*마스크 끈을 잡아당긴다.|이거… 치워…|*마스크 안쪽이 하얗게 흐려진다.'), P:LV('*마스크 안에서 숨소리가 거칠다.|*바람이 닿자 고개를 조금 돌린다.') },
  seal:{ A:LV('아앗… 붙이니까 바람 새는 소리가 멈췄어요…|꾹 눌러도 돼요? 아야…|숨 내쉴 때 붙인다고요? 후…'), C:LV('으으… 뭐 붙여요…') },
  burp:{ A:LV('어… 숨이 들어와요…|방금 피식 소리 났어요.'), C:LV('*가쁘던 숨이 조금 느려진다.') },
  press:{ A:LV('으윽… 네, 누르세요. 참을게요…|아악… 그렇게 세게 눌러야 해요?|피… 멈추고 있어요?|손 떼면 안 되죠…? 으…'), C:LV('아파… 놔…|*누르는 손목을 붙잡는다.'), P:LV('*누르자 온몸에 힘이 들어간다.|*거친 숨을 몰아쉰다.') },
  tq:{ A:LV('으악! 더 조여요?! 아아…|이거 언제 풀어요… 너무 아파요…|아아… 피만 멈추면… 참을게요…'), C:LV('아악… 풀어…|*끈을 잡으려고 손을 뻗는다.'), P:LV('*이를 악물고 몸을 뒤튼다.|*크게 신음하며 고개를 젖힌다.') },
  tq2:{ A:LV('하나로 안 돼요…? 으아…|아악! 또 감아요?!'), C:LV('제발… 그만…') },
  pack:{ A:LV('으아악! 안에 뭘 넣는 거예요!|잠깐, 잠깐만요! 아악!|으윽… 빨리… 빨리 끝내 줘요…'), C:LV('아아… 하지 마…'), P:LV('*비명 같은 신음을 낸다.') },
  tqcheck:{ A:LV('감각이 점점 없어져요…|피는 멎은 거죠?|이거 너무 오래 하고 있으면 안 좋은 거 아니에요?'), C:LV('*조인 곳을 멍하니 본다.') },
  iv:{ A:LV('따끔한다고요? …아야.|혈관이 잘 안 보인대요, 항상.|q:주사는 괜찮아요. 하세요.|팔 안 움직일게요.|한 번에 해 주세요, 한 번에…'), C:LV('아! 뭐야…|*팔을 빼려다 붙잡힌다.|찌르지 마…'), P:LV('*바늘이 들어가자 팔을 움찔한다.|*손가락이 오그라든다.') },
  fluid:{ A:LV('팔이 시원하네요.|이게 다 들어가요?|c:차가운 게 들어오니까 더 추워요…|w:이거 맞으면 덜 어지러워요?'), C:LV('*수액 줄을 물끄러미 본다.|팔… 차가워…') },
  collar:{ A:LV('이거 하니까 침 삼키기가 불편해요.|턱이 꽉 끼네요.|계속 차고 있어야 해요?'), C:LV('*턱 밑을 긁으려고 한다.|답답해… 벗겨 줘…') },
  board:{ A:LV('등이 딱딱해요.|하나, 둘, 셋에 도는 거죠?|p:으악, 돌릴 때 너무 아파요…'), C:LV('*몸이 돌아가자 허공을 잡는다.|어… 어지러워…') },
  binder:{ A:LV('으윽… 숨 좀 쉬고요…|조이니까… 흔들리는 느낌은 덜해요…'), C:LV('아… 거기… 아파…') },
  splint:{ A:LV('잡기 전에 말해 주세요… 아야야…|으… 움직이지만 않으면 참을 만해요.|부러진 거 맞죠?|단단히 묶으니까 덜 흔들려요.'), C:LV('아파… 놔둬…|*고정하는 손을 밀친다.'), P:LV('*움직이는 순간 크게 신음한다.') },
  dress:{ A:LV('쓰라려요… 흉 질까요?|피 많이 나왔어요?|거즈가 닿으니까 따갑네요.'), C:LV('*붕대 끝을 잡아당긴다.|쓰려…') },
  warm:{ A:LV('아… 이제 좀 낫네요.|하나만 더 덮어 주시면 안 돼요?|c:이가… 자꾸 부딪혀요…|고맙습니다. 바닥이 너무 차가웠어요.'), C:LV('*담요를 끌어당긴다.|따뜻하다…'), P:LV('*떨던 몸이 조금 가라앉는다.') },
  cool:{ A:LV('살 것 같아요…|물 좀 더 뿌려 주세요.|으, 차가워. 그래도 좋네요.'), C:LV('차가워… 뭐야…|*얼음팩을 밀어낸다.') },
  oralglu:{ A:LV('천천히 마실게요.|달아서 넘기기 힘드네요. 다 마셔야 해요?|조금씩 정신이 드는 것 같아요.') },
  ntg:{ A:LV('혀 밑에 두고 삼키지 말라고요? 네.|조금 화끈거려요.|머리가 지끈하네요. 원래 그래요?') },
  ntgown:{ A:LV('이 약 이렇게 쓰는 거였군요.|혀 밑이 싸하네요.') },
  neb:{ A:LV('b:들이마시고… 후…|안개가 쓰네요.|손이 좀 떨려요.|n:숨길이 좀 뚫리는 것 같아요.'), C:LV('*마우스피스를 뱉었다가 다시 문다.|*안개 속에서 색색거린다.') },
  mdi:{ A:LV('누르면서 마시라고요… 스읍…|지금까지 거꾸로 했나 봐요.') },
  epipen:{ A:LV('윽! …손이 떨려요.|허벅지가 욱신거려요. 심장도 막 뛰고요.'), C:LV('*찌르는 순간 눈을 크게 뜬다.') },
  dex:{ A:LV('어… 머리가 맑아지네요.'), C:LV('*찡그렸던 얼굴이 조금씩 풀린다.|…으응… 여기 우리 집인데…') },
  load:{ A:LV('떨어뜨리지 마세요…|혼자 걸을 수 있는데… 안 돼요?|덜컹할 때 좀 무섭네요.|신발은 챙겨 주세요.|p:으윽… 흔들리니까 더 아파요…|저 무거운데… 죄송해요.'), C:LV('어디… 가는 거야…|*들것 옆을 꽉 잡는다.|흔들려…'), P:LV('*들것이 흔들리자 신음한다.') }
};
/* --- 말투가 다른 사람 --- */
const STY = {
  sed:LV('*호흡기에 맞춰 가슴이 오르내린다.|*눈꺼풀이 살짝 떨린다.|*손가락이 조금 움직였다 멈춘다.|*자극에 미간을 살짝 찡그린다.|*튜브 안쪽에 하얗게 김이 서린다.|*재워 둔 채로 움직이지 않는다.'),
  none:LV('*아무 반응이 없다.|*팔을 들었다 놓자 그대로 떨어진다.|*불러도 꼬집어도 움직이지 않는다.|*눈꺼풀을 올려도 버티지 않는다.|*몸이 축 늘어져 있다.'),
  slur:LV('마리… 자 안 나와요…|왼소니… 내 손 가찌 아나요…|머리가… 무거어요…|나 주… 죽는 거… 아니지요…?|무… 물 좀…|*말을 하려다 입술만 움직인다.|*오른손으로 왼팔을 주무른다.|*답답한 듯 눈물을 글썽인다.|병워… 가야 대요…?|영감… 옆에 이써요…|*고개를 끄덕이려 애쓴다.|여페… 자 안 보여요…'),
  tot:LV('엄마… 안아 줘…|싫어, 하지 마!|아저씨 누구야?|주사 싫어… 주사 안 맞을래…|삐뽀삐뽀 차야?|*엄마 목을 꼭 끌어안는다.|나 졸려…|이거 뭐야? 반짝반짝해.|*손가락을 입에 물고 쳐다본다.|물 마실래…|*울먹이다가 불빛을 쳐다본다.|곰돌이 어디 갔어?|나 집에 갈래, 엄마…'),
  kid:LV('아빠 어디 있어요…|콜록… 물 먹었어요…|추워요…|*울먹이며 두리번거린다.|목이 따가워요…|저 혼나요…?|*기침을 하며 손을 뻗는다.'),
  mil:LV('다리… 붙어 있습니까…?|다른 애들은… 무사합니까?|저 아직… 정신 있습니다…|p:으윽… 참을 수 있습니다…|b:숨이… 답답합니다…|w:눈앞이… 자꾸 까매집니다…|c:너무… 춥습니다…|총 소리… 아직 납니까?|*이를 악물고 고개를 끄덕인다.|헬기… 오는 겁니까…?|어머니한테는… 말하지 말아 주십시오…|분대장님… 죄송합니다…|계속 말 걸어 주십시오… 졸립니다…'),
  drunk:LV('에이, 놔 봐. 나 안 취했다니까…|거, 살살 좀 하라고…|한 잔밖에 안 마셨어… 진짜로…|머리 만지지 마. 아파…|택시… 택시 좀 불러 줘…|*욕을 중얼거리며 고개를 돌린다.|*말을 하다 말고 눈을 감는다.|우리 집사람한테는 말하지 마…|어지러워… 바닥이 돌아…|당신들 누군데… 아, 119…'),
  grump:LV('그거 재서 뭐 해요. 병원에 가면 또 잴 거잖아요.|저 진짜 아프다니까요. 왜 못 믿어요.|아, 콧물. 휴지 없어요?|지난번에 오신 분은 그냥 태워 주셨는데.|기침할 때마다 머리가 울려요.|…사실 혼자 있으니까 더 아픈 것 같아서요.|병원에 가면 몇 시간씩 기다리던데.|그냥 약만 주고 가면 안 돼요?|아까 라면 먹다가 말았어요. 입맛이 없어서.|*이불을 어깨까지 끌어 올린다.|이 시간에 문 연 약국은 있어요?|…오신 김에 좀 앉았다 가시지.')
};
/* --- 가만히 있을 때 먼저 꺼내는 말 : 상태 --- */
const IDLE = {
  A:LV('저 죽는 거 아니죠…?|병원은 어디로 가요?|p:아… 아파요… 조금만 어떻게 해 주세요…|p:움직이지 않아도 욱신거려요…|p:으윽… 또 아파 와요…|b:숨이… 자꾸 모자라요…|b:말하면… 더 차요…|b:창문… 좀… 열어 주세요…|w:왜 이렇게 졸리죠…|w:목이 말라요… 물 한 모금만…|w:눈앞에 까만 점이 떠다녀요…|c:너무 추워요… 손에 감각이 없어요…|h:더웠다가 추웠다가 해요…|q:제가 괜히 부른 건 아니죠?|q:이제 말할 만해요.|가족한테 연락은 됐나요?|제 휴대전화 어디 있어요?|p:진통제는… 없어요?|*천장만 보며 숨을 고른다.|*손을 꼭 쥐었다 편다.|o:내가 살면서 이런 건 처음이야…|o:폐를 끼쳐서 미안하네…|y:내일 출근해야 하는데…|y:엄마한테는 제가 말할게요…'),
  C:LV('…집에… 가야 돼…|여기… 어디라고요…?|*혼잣말을 중얼거린다.|*눈동자가 한곳에 머물지 못한다.|누가… 불렀어…|c:추워…|*일어나려다 다시 눕는다.|…물…|*눈을 감고 고개를 떨군다.|아까… 뭐라고 했죠…'),
  P:LV('*낮게 신음한다.|*얕은 숨 사이로 작은 소리가 샌다.|*손끝이 조금 떨린다.|*미간을 찡그렸다 푼다.')
};
const RIDE = LV('얼마나 남았어요?|사이렌 소리가 이렇게 크네요.|많이 흔들리네요… 속이 안 좋아요.|p:방지턱 넘을 때마다… 으윽…|q:차가 다 비켜 주네요.|q:구급차 처음 타 봐요.|가족도 뒤에 따라와요?|b:아직… 멀었어요…?|*창밖 불빛을 눈으로 좇는다.|도착하면 바로 치료받는 거죠?|w:졸려요… 자면 안 되죠…?');
const DOCK = LV('이제 다 온 거예요?|여기까지 같이 와 주셔서 고맙습니다.|여기서 기다려야 해요?|*응급실 불빛에 눈을 찡그린다.');
const BETTER = LV('어… 아까보다 숨이 편해요.|이제 좀 정신이 들어요.|손이 덜 떨려요.|훨씬 낫네요. 고맙습니다.|네, 아까보다 살 것 같아요.|이제 말이 좀 나오네요.');
const WORSE = LV('아까보다… 더 힘들어요. 점점 어지러워요.|몸이 자꾸 가라앉는 것 같아요…|눈 뜨고 있기가 힘들어요…|이상해요… 자꾸 힘이 빠져요…|왜 점점 더 안 좋죠…|숨이… 아까보다 짧아져요…|저… 기절할 것 같아요…');
const STILLP = LV('아직도 많이 아파요…|아픈 게 줄지를 않아요…|처음이랑 똑같이 아파요…|네, 아직 아파요… 많이요…|조금도 안 나아졌어요…|아까 그 자리가 계속 아파요…');
const HARDBR = LV('숨이… 차요…|숨 쉬기가 힘들어요… 도와주세요…|들이쉬어도… 안 들어와요…|가슴이… 꽉 막혔어요…|말을… 못… 하겠어요…|조금만… 앉게 해 주세요…');

/* --- 사건마다 : pt 환자가 먼저 꺼내는 말, by 옆에 있는 사람, down 환자가 의식이 없을 때 --- */
const SCENE = {
  'EF-01':{ by:LV('저희가 바로 누르기 시작했어요. 맞게 한 거죠?|d:회원님! 정신 차리세요!|저희 심장충격기도 저쪽 벽에 있어요!|다른 회원분들은 밖으로 내보냈어요.|가족분한테 전화하고 있어요.'), pt:LV('여기… 헬스장이에요…?|가슴이 왜 이렇게 아파요… 누가 눌렀어요…?|제가 쓰러졌다고요…?') },
  'EF-02':{ pt:LV('오늘 첫 손님도 못 받았는데…|차 문은 잠갔나 모르겠네.|체한 거면 괜히 부른 거 아닌가…|손 따면 낫던데… 이번엔 안 되네.|등까지 뻐근한 것 같아.|차는 여기 세워 둬도 되나?') },
  'EF-03':{ pt:LV('너무… 가려워요…|제 얼굴… 많이 부었어요…?|목소리가… 이상해요…|친구한테… 어디 가지 말라고 해 주세요…'), by:LV('어떡해, 눈이 점점 더 부어요!|제가 그 식당 가자고 했는데…|얘 괜찮아지는 거죠?|손 잡고 있을게. 나 여기 있어!|식당 사람들도 다 놀랐어요.') },
  'EF-04':{ pt:LV('어… 119에서 언제 왔어요?|내가 소리를 질렀다고? 미안해서 어쩌나…|배가 좀 고프네.|셔츠가 다 젖었네. 이게 다 땀이야?'), by:LV('u:여보, 나야. 나 모르겠어?|평소에는 순한 양반이에요. 욕도 못 하는 사람인데…|u:중풍은 아닌 거죠? 네?|u:손이 축축하고 차가워요.|아들한테 전화해야 하나요?') },
  'EF-05':{ pt:LV('잠을… 못 잤어요…|병원… 가면… 또 입원해요…?|창문… 열어… 줘요…|시험… 내일… 인데…'), by:LV('야, 천천히 쉬어. 천천히.|흡입기 통이 가벼워졌어요. 다 쓴 거 아니에요?|제가 더 일찍 부를걸 그랬어요…|얘 어머니한테 전화할까요?|입술 색이 이상해 보여요.') },
  'EF-06':{ by:LV('여보, 내 말 들려? 손 잡아 봐.|어젯밤까지만 해도 드라마 보고 웃었어요.|이거 빨리 가면 돌아올 수 있는 거죠?|입 좀 닦아 줄게. 가만있어.|내가 더 일찍 일어났어야 했는데…') },
  'EF-07':{ pt:LV('제 다리… 다리 붙일 수 있는 거죠?|헬멧 안 썼으면… 큰일 났겠죠…?|배달… 음식 다 쏟았겠네…|엄마한테… 전화 좀… 해 주세요…|보지 말라고요…? 많이 심해요…?|상대 차는요… 그 사람은 안 다쳤어요…?') },
  'EF-08':{ pts:{ 0:LV('안전벨트 자국이 쓰라려요.|차가 다 찌그러졌네요…|누나는 괜찮아요? 아까부터 말이 없어요.|누나! 대답 좀 해 봐!|팔이 이상한 데서 꺾였어요…|저부터 봐 주시면 안 돼요?'), 1:LV('동생은… 괜찮아요…?|제가 깜빡 졸아서… 미안해…|물 좀… 있어요…?|배가… 좀 뻐근하네요…|자꾸 하품이 나요…|저는 됐어요… 좀 쉬면 돼요…') } },
  'EF-09':{ pt:LV('아이고… 죽다 살았네.|떡은 이제 쳐다보기도 싫어.|콜록… 목이 아직 까끌거려.|다들 놀랐지? 나 괜찮아.'), by:LV('k:영감님! 뱉어요, 뱉어!|k:아이고, 얼굴이 새파래지네!|천천히 드시라니까 내가 몇 번을…|k:등을 두드렸는데 안 나왔어요.|물 먹이려다가 말았어요. 잘한 거죠?') },
  'EF-10':{ pt:LV('그 사람… 아직 근처에 있어요…?|별것도 아닌 걸로… 다퉜어요…|옷이… 다 젖었어요… 이게 다 피예요…?|돌아누우면… 더 아파요…|경찰은… 왔어요…?') },
  'EF-11':{ pt:LV('첫째는 할머니 집에 있어요… 어떡해…|l:후… 하… 후… 하…|l:또 와요, 또! 으으윽…|남편 어디 있어요? 손 좀 잡으라고 해 주세요!|택시에서 낳는 줄 알았어요…'), by:LV('l:여보, 숨 쉬어. 후, 후…|l:저 뭘 하면 돼요? 물 끓여요?|l:머리가 보여요? 정말요?|첫째 때는 병원에서 낳았는데…|장모님한테 전화했어요. 오고 계세요.') },
  'EF-12':{ by:LV('d:아가, 엄마 여기 있어. 눈 떠 봐.|s:손을 주물러도 돼요? 뭘 해야 해요?|s:혀 깨무는 거 아니에요?|제가 해열제를 늦게 먹여서 그런 걸까요…|z:이제 안 떠는 거죠? 다시 안 하는 거죠?|아이 아빠도 오고 있어요.') },
  'EF-13':{ pt:LV('아직 가슴이 묵직하네요.|3층까지 늘 걸어 다녔는데…|집사람이 걱정할 텐데요.|계단에 주저앉으니 창피하네요.|손에 땀이 자꾸 나네요.|장 본 건 그냥 거기 둬요.') },
  'EF-15':{ pt:LV('차들이… 너무 빨리 지나가요…|바닥이… 얼음 같아요…|비상등은… 켜 놨어요…|제 차… 타이어가 터져서…|허리 아래가… 움직이면 끊어질 것 같아요…') },
  'EF-16':{ by:LV('u:저 사람 원래 말수도 적은데 계속 헛소리를 해요.|그늘이 저쪽에 있어요. 옮길까요?|얼음물 더 가져오라고 했어요.|오늘은 작업을 세울게요.|물을 먹이려 했는데 자꾸 흘려요.') },
  'EF-17':{ pt:LV('눕히지만… 말아 줘…|발이… 퉁퉁 부어서… 신발이 안 맞아…|물에… 잠긴 것 같아…|아들… 어디 갔어…'), by:LV('엄마, 저 여기 있어요. 말하지 마세요.|기대실 베개 더 가져올까요?|숨소리가 문 밖에서도 들려요.|며칠 전에 병원에 모시고 갈걸…|입술이 까매요. 괜찮으신 거예요?') },
  'EF-18':{ by:LV('저도 토할 것 같아요… 남편 먼저 봐 주세요…|u:여보, 일어나 봐… 제발…|텐트는 다 열어 뒀어요.|개는 밖으로 데리고 나왔어요.|저도 같이 가야 해요?') },
  'EF-19':{ by:LV('u:엄마! 엄마, 눈 좀 떠 봐!|코 고시는 줄 알았어요… 그냥 주무시는 줄…|d:숨을 안 쉬시는 것 같다가 한 번씩 쉬세요.|아버지한테도 전화했어요.|제가 점심때 깨웠어야 했는데…') },
  'EF-20':{ by:LV('u:어르신, 119 왔어요. 눈 떠 보세요.|평소에는 저랑 농담도 하세요.|보호자분께는 연락드렸어요.|손발이 차갑고 얼룩덜룩해요.|기록지는 여기 챙겨 뒀어요.') },
  'EF-21':{ by:LV('r:손님, 가만히 좀 계세요. 다쳐요.|가끔 오시는데 이런 적은 처음이에요.|경찰도 불러야 해요?|u:아까는 욕도 했는데 지금은 조용하네요.|가게를 오래 비우면 안 되는데…') },
  'EF-23':{ pt:LV('여보… 놀라게 해서 미안해…|입에서… 쇠 맛이 나…|바닥이… 빙빙 돌아…'), by:LV('여보! 내 말 들려?|피가 저렇게 많이… 어떡해요…|문을 진작 고쳤어야 했는데…|수건 더 드릴까요?|계단이 좁은데 어떻게 내려가요?') },
  'EF-24':{ pt:LV('…배는… 배는 괜찮아요…?|…손이… 내 손 같지가 않아…'), by:LV('r:형, 자지 마! 눈 떠!|파도 때문에 몇 번이나 놓쳤어요…|젖은 옷은 다 벗기는 거예요?|제가 팔다리를 주무를까요?|라면 국물이라도 먹일까요?') },
  'EF-25':{ pt:LV('손… 찾았어요…? 배 어딘가에 있을 텐데…|배 일은… 이제 못 하는 거예요…?|파도칠 때마다… 욱신거려요…|피 냄새 때문에… 토할 것 같아요…'), by:LV('r:야, 정신 놓지 마! 다 왔어!|기계는 껐어. 다시 안 돌아.|손은 내가 찾아 놨어. 어떻게 해야 돼?|배를 바람 등지고 세울까?|수건이 또 다 젖었어.') },
  'EF-26':{ pt:LV('다리에 쥐가 난 것 같기도 하고… 아닌 것 같기도 하고…|욕심내서 한 번 더 들어간 건데…|공기가 떨어졌을 때 너무 무서웠어요…|저 다시 걸을 수 있는 거죠?|배가 흔들려서 속이 더 안 좋아요.'), by:LV('제가 옆에서 멈추라고 신호했는데 못 봤어요.|다시 물에 넣어서 깊이 맞추면 안 되나요?|잠수 컴퓨터는 챙겨 놨어요.|다른 분들은 다 괜찮습니다.|헬기가 온다고요?') },
  'EF-27':{ pts:{ 1:LV('형님이 불러도 대답을 안 했어요…|저는 괜찮으니까 형님 먼저요…|들어가자마자 핑 돌았어요…|제가 더 빨리 들어갔어야 했는데…') }, by:LV('들어가지 말라고 했는데 뛰어 들어갔어요.|아까 냄새는 안 났어요. 그래서 괜찮은 줄…|환풍기를 돌릴까요?|나머지 사람들은 다 물러나 있어요.|공장장님도 오고 계세요.') },
  'EF-28':{ by:LV('d:야, 일어나! 일어나라고!|차단기는 제가 내렸어요. 두 번 확인했어요.|탄 냄새가 아직 나요…|제가 전원을 봤어야 했는데…|사람들 못 들어오게 막을게요.') },
  'EF-29':{ pt:LV('소리쳐도 아무도 안 왔어요…|t:들어 올리면… 괜찮아지는 거죠?|물… 물 좀 주세요…|발가락이 있는지도 모르겠어요…|휴대전화가 바닥에 떨어져서 못 불렀어요…'), by:LV('t:크레인은 준비됐어요. 언제 들까요?|r:조금만 참아. 다 왔어.|왜 혼자 뒀냐고 다들 난리예요…|t:철판 밑에 나무를 받쳐 놨어요.|가족한테는 제가 연락할게요.') },
  'EF-30':{ pt:LV('오늘 단풍이 좋다고 해서 왔는데…|발 디딘 데가 낙엽뿐이었어요…|헬기 소리 들려요… 맞죠?|해 지기 전에 내려갈 수 있어요?|바위가… 등에 배겨요…'), by:LV('r:얘, 자면 안 돼. 나 봐.|제 겉옷도 덮어 줬어요.|아래는 낭떠러지예요. 조심하세요!|제가 앞에 가지 말고 같이 걸을걸…|물은 있는데 먹여도 돼요?') },
  'EF-31':{ pt:LV('아빠… 나 튜브 놓쳤어…|콜록… 코가 매워요…'), by:LV('d:아빠야! 눈 떠! 제발!|d:배를 눌러서 물을 빼야 하는 거 아니에요?|제가 잠깐… 잠깐 한눈판 사이에…|d:살려 주세요… 제발 살려 주세요…|엄마한테 뭐라고 해요…') },
  'EF-32':{ by:LV('기계가 바뀔 때 산소가 잠깐 떨어지는 분이에요.|주입기 배터리는 가득 채워 두었어요.|따님이 뒤차로 따라오세요.|가래 소리가 나면 바로 빼 주셔야 해요.|받는 병원에 출발한다고 알렸어요.') }
};
/* --- 관계로 정해지는 말 (사건 대사를 다 썼을 때) --- */
const BYSTATE = {
  ar:LV('안 돼… 안 돼요, 제발…|숨 안 쉬는 거예요? 심장이 멈춘 거예요?|살 수 있는 거죠? 그렇죠?|제가 할 수 있는 거 없어요?|*두 손으로 입을 막고 서 있다.|계속 눌러 주세요… 멈추지 마세요…'),
  down:LV('왜 눈을 안 떠요?|아까까지는 말했는데요…|제 말이 들리긴 할까요?|손이 너무 차요…|숨은 쉬고 있는 거죠?'),
  up:LV('이제 괜찮은 거예요?|병원에 같이 타고 가도 돼요?|어느 병원으로 가요?|많이 안 좋은 거예요?|*한 걸음 물러서서 지켜본다.|신분증이랑 약봉지 챙길까요?|어디 앉혀 놓을 걸 그랬나요?')
};
/* --- 동료 --- */
const CREWV = {
  stillN:LV('환자가 움직이지 않는 것 같습니다.|환자분이 아무 말이 없습니다.|이쪽 반응이 이상합니다. 봐 주시겠습니까?'), stillE:LV('환자가 움직이지 않습니다. 말을 걸어 봐 주세요!|아까부터 꼼짝을 안 합니다. 불러 봐 주세요!|반응이 있는지 먼저 봐 주세요!'),
  conV:LV('환자가 처집니다. 불러야 대답해요.|눈을 자꾸 감습니다. 불러야 겨우 떠요.|아까보다 대답이 느립니다. 의식이 처져요.'), conP:LV('의식이 떨어집니다! 통증에만 반응합니다.|불러도 눈을 안 뜹니다! 꼬집어야 찡그려요.|의식이 더 나빠졌습니다! 목소리에 반응이 없어요.'), conU:LV('환자 반응이 없습니다! 호흡과 맥박을 확인하세요!|아무 반응이 없습니다! 숨 쉬는지 봐 주세요!|완전히 늘어졌습니다! 맥박부터 확인할게요!'),
  spo2:LV('산소포화도 #%까지 떨어졌습니다.|포화도 #%입니다. 계속 내려갑니다.|지금 #%예요. 산소가 모자랍니다.|모니터 #%입니다. 숨 쉬는 것도 봐 주세요.'), cyan:LV('입술이 파랗습니다. 산소화를 확인해 주세요.|손톱 색이 안 좋습니다. 포화도를 재 볼까요?|얼굴빛이 파래졌습니다. 숨을 봐 주세요.'),
  bp:LV('혈압 #, 저혈압입니다.|혈압이 #밖에 안 나옵니다.|# 나왔습니다. 낮아요.|혈압 #입니다. 쇼크를 생각해야겠습니다.'), bleed:LV('출혈이 계속됩니다! 지혈부터 해야 합니다!|피가 안 멈춥니다! 바닥까지 흘러요!|피가 계속 나옵니다! 여기부터 막아야 해요!'),
  brady:LV('맥박이 느려지고 있습니다. 이대로면 심장이 멈춥니다!|맥이 점점 느려져요! 산소가 모자란 것 같습니다!|맥박이 뚝뚝 떨어집니다! 환기부터 봐 주세요!'), rr:LV('호흡이 너무 느리고 얕습니다. 환기 보조가 필요합니다.|숨을 한참 만에 한 번씩 쉽니다. 숨을 넣어 줘야 합니다.|가슴이 거의 안 올라옵니다. 앰부백을 준비할까요?'),
  tptx:LV('드레싱 붙인 뒤로 숨이 더 차 보입니다. 목정맥도 부풀었어요.|가슴을 막고 나서 숨이 더 가빠졌습니다. 가장자리를 들어 볼까요?|한쪽 가슴이 덜 움직입니다. 드레싱 밑에 공기가 찬 것 같아요.')
};
const DONEV = LV('완료했습니다.|됐습니다.|끝났습니다.|했습니다.'), FAILV = LV('실패했습니다.|잘 안 됐습니다.|안 됩니다.');
const crewVary = (key, msg) => { const L = CREWV[key], n = (/(\d+(?:\/\d+)?)/.exec(msg)||[])[1]; if (!L) return Array.isArray(msg) ? pickLine(msg, 1) : msg; const x = pickLine(L, 1); return n ? x.replace('#', n) : x.includes('#') ? msg : x; };

/* --- 문진 : 묻는 말과 대답의 앞머리. 대답의 내용은 바꾸지 않는다 --- */
const ASKV = {
  sx:LV('지금 어디가 제일 힘드세요?|어디가 불편해서 부르셨어요?'), event:LV('무슨 일이 있었는지 말해 주시겠어요?|그때 뭘 하고 계셨어요?'), onset:LV('시작된 게 몇 시쯤이에요?|얼마나 됐어요?'), provoke:LV('움직이거나 쉴 때 달라지나요?|뭘 하면 더 아프거나 덜해요?'), quality:LV('조이는지, 찌르는지 말해 주실 수 있어요?|아픈 느낌을 말로 하면 어때요?'),
  radiate:LV('팔이나 등, 턱까지 퍼지나요?|아픈 데가 옮겨 가거나 번지나요?'), severity:LV('0점부터 10점까지면 몇 점쯤이에요?|지금 아픈 정도를 숫자로 말해 주세요.'), allergy:LV('약 먹고 두드러기 난 적 있으세요?|먹거나 맞으면 안 되는 약이 있나요?'), meds:LV('매일 드시는 약 있으세요? 오늘은 뭘 드셨어요?|지금 먹는 약을 다 말해 주세요.'), pmh:LV('병원에 다니는 병이 있으세요?|전에 크게 아프거나 수술한 적 있어요?'), last:LV('마지막 식사는 몇 시쯤이에요?|오늘 뭐 드셨어요?') };
const LEADA = LV('||||그게… |음… |아, |어… |p:으… |p:아야… |b:하… |o:글쎄… '), LEADO = LV('||||아, |그게요, |어… |음, |잠깐만요… '), REPA = LV('아까 말씀드린 대로예요. |똑같아요. |또 물어보시네요. |다시 말할게요. '), REPO = LV('아까 말한 대로예요. |다시 말씀드리면, |네, 똑같아요. ');
const DUNA = LV('글쎄요… 잘 모르겠어요.|그건 생각이 안 나요…|음… 확실하지 않아요.|거기까지는 모르겠어요.'), DUNC = LV('…몰라…|*대답하지 못하고 눈만 깜빡인다.|…뭐라고요…|*질문을 알아듣지 못한 듯하다.'), DUNO = LV('그건 잘 모르겠어요.|저도 거기까지는 못 들었어요.|글쎄요, 그건 못 봤어요.|본인한테 물어보셔야 할 것 같아요.'), WHATA = LV('네? 무슨 말씀인지…|다시 한번 말해 주시겠어요?|뭘 물으시는 건지 잘…');
const askWord = (k, t) => ASKV[k] ? pickLine([t, ...ASKV[k]], 1) : t;
function dressAns(p, x, who, again){             // 앞머리만 붙인다. 짧은 앞머리는 되풀이 검사에서 뺀다
  if (/^[*…]/.test(x) || who === 'me' && (level(p) !== 'A' || styleOf(p))) return x; lineN++; const r = mulberry((S.seed ^ lineN*104729) >>> 0)();
  const mil = styleOf(p) === 'mil', L = again ? (who === 'me' ? REPA : mil ? [''] : REPO) : fits(p, who === 'me' ? LEADA : LEADO); if (!L.length) return x; const h = again ? L[Math.floor(r*L.length)] : ['', '', '', ...L][Math.floor(r*(L.length+3))]; return h && x.startsWith(h.trim().slice(0,2)) ? x : h + x;
}

/* --- 처치에 대한 말 고르기 --- */
function sayFor(a, p, lv, base){                 // base : 처치에 원래 딸린 말(문자열 배열)
  const st = styleOf(p), pool = (p.def.pool && p.def.pool[lv]) || [], E = LN[a.id] && LN[a.id][lv] || [];
  if (st === 'sed') return pickLine([...pool, ...STY.sed]);
  if (a.id === 'cms' && lv === 'A' && ['EF-07','EF-25','EF-26','EF-29'].includes(S.sc.id)) base = ['느낌이 둔해요… 남의 살 같아요.', '움직이려고 하는데 잘 안 돼요…', '어디를 만지는지 잘 모르겠어요…']; else if (a.id === 'cms' && !base.length && !E.length) return '';
  if (a.id === 'reass') base = base.map(x => /나은/.test(x) ? 'q:' + x : x);
  if (lv === 'U') return pickLine([...base, ...STY.none]);
  if (st && lv === 'A') return pickLine(fits(p, [...pool, ...(STY[st]||[])]));
  if ((st === 'tot' || st === 'kid') && lv === 'C') return pickLine([...pool, '*칭얼거리며 고개를 돌린다.', '*작은 소리로 운다.']) || '*훌쩍인다.';
  const A1 = fits(p, [...base, ...(a.id === 'cms' && base.length === 3 ? [] : E), ...(st === 'drunk' ? STY.drunk : [])]), x = pickLine(A1); if (x) return x;
  if (lv === 'A') return lineN % 3 ? '' : pickLine(fits(p, [...pool, ...IDLE.A]));      // 할 말을 다 했으면 억지로 되풀이하지 않는다
  return pickLine(fits(p, [...pool, ...(IDLE[lv]||[])]));
}
/* --- 먼저 꺼내는 말 : 1초에 한 번 부른다 --- */
function speakBy(p, who, text){ const nv = text.startsWith('*'); p.say = { text:nv ? `${who} · ${text.slice(1)}` : `${who}: ${text}`, nv, by:who, t:S.t, id:(p.say ? p.say.id : 0)+1 }; log('say', p.say.text, p); }
function chatter(p){
  if (p.neo || p.gone || p.hidden || !S.flags.scene || S.trans && !p.loaded || shutNow()) return; const C = p.chn || (p.chn = { at:S.t + 14 }); if (S.t < C.at || p.say && S.t - p.say.t < 14) return;
  const n = C.n = (C.n||0) + 1, r = mulberry((S.seed ^ n*52361 ^ (p.i+1)*977) >>> 0), gap = S.trans ? 55 : 34; C.at = S.t + gap + r()*34;
  const lv = level(p), sc = SCENE[S.sc.id] || {}, o = p.def.hist && p.def.hist.other, by = o && !S.trans && !S.arrived && !S.sc.tac, me = canTalk(p) || lv === 'P' && !p.ar && !p.c.seiz;
  if (by && (!me || r() < .42)) { const B = [...(p.ar && p.ar.seen ? BYSTATE.ar : lv === 'P' || lv === 'U' ? BYSTATE.down : BYSTATE.up)], x = p.ar && p.ar.seen && S.sc.id !== 'EF-32' && r() < .6 ? pickLine(B) : pickLine(fits(p, sc.by||[])) || (S.sc.id === 'EF-32' ? '' : pickLine(B)); if (x) speakBy(p, o.who, x); return; }
  if (!me) return; const st = styleOf(p); let L;
  if (st === 'sed') L = STY.sed; else if (lv !== 'A') L = [...((p.def.pool||{})[lv]||[]), ...(st === 'drunk' && lv === 'C' ? STY.drunk : st ? [] : IDLE[lv]||[])]; else if (st) L = [...((p.def.pool||{}).A||[]), ...STY[st]];
  else { const T = p.trend, ride = /^EF-(24|25|26|30)$/.test(S.sc.id) ? RIDE.filter(x => !/사이렌|방지턱|차가|구급차|뒤에/.test(x)) : RIDE, q = T[T.length-13]; L = [...((p.def.pool||{}).A||[]), ...((sc.pts ? sc.pts[p.i] : p.i === (S.sc.focus||0) ? sc.pt : null)||[]), ...IDLE.A, ...(S.arrived ? DOCK : S.trans ? [...ride, ...ride] : [])]; if (q && p.v.spo2 - q.spo2 > 3 && p.v.spo2 >= 92) L = BETTER; else if (q && (q.sbp - p.v.sbp > 7 && p.v.sbp < 105 || q.spo2 - p.v.spo2 > 3)) L = WORSE; }
  const x = pickLine(fits(p, L)); if (x) speak(p, x);
}

/* --- 병원, 응급실, 동료의 제안 --- */
const HOSPV = { yes:LV('받을 수 있습니다. 도착하면 바로 이어받겠습니다.|네, 오세요. 자리를 비워 두겠습니다.|가능합니다. 도착 5분 전에 한 번 더 알려 주세요.|받겠습니다. 의료진이 입구에서 기다리겠습니다.'), no:LV('받을 수 없습니다. |죄송합니다. 지금은 어렵습니다. |지금은 못 받습니다. |확인해 봤는데 안 되겠습니다. '), lim:LV('받을 수는 있습니다. |오셔도 되지만 알고 계셔야 합니다. |받겠습니다. 다만, '), cant:LV('이 환자는 저희가 치료할 수 없습니다. |저희 병원에서는 이 치료를 못 합니다. |다른 병원을 알아보셔야 합니다. ') };
const hv = k => pickLine(HOSPV[k], 1);
const ERV = { neck:LV('침대로 옮기겠습니다. 목 조심하고, 누가 머리를 잡아 주세요.'), cpr:LV('압박 바로 이어 가겠습니다. 누가 맡으실래요?|누를 분 누구예요? 끊기지 않게 바로 들어가세요.'), press:LV('거기 손 떼면 안 됩니다. 이어서 누를 사람 정해 주세요.|압박은 계속 갑니다. 누가 이어받을래요?'), bag:LV('숨은 누가 넣고 있죠? 너무 빠르지 않게 부탁합니다.|앰부 맡을 분 정해 주세요. 가슴이 올라오는지 보면서요.'), o2:LV('산소부터 벽 산소로 옮겨 주세요.'), cut:LV('옷 다 잘라 주세요. 등까지 봐야 합니다.|가위 주세요. 가려진 데가 없게 해 주세요.'), mon:LV('모니터부터 연결합시다. 패드도 같이 붙여 주세요.|화면이 있어야 합니다. 병원 모니터로 바꿔 주세요.'), iv:LV('굵은 정맥로 하나 더 필요합니다. 누가 잡을래요?'), bp:LV('혈압 다시 재 주세요. 숫자 나오면 크게 불러 주세요.|지금 혈압부터 봅시다.'), ecg12:LV('12유도 한 장 찍겠습니다. 부탁해요.'), warm:LV('몸이 식었습니다. 마른 이불로 덮어 주세요.|젖은 건 다 빼고 따뜻하게 해 주세요.'), log:LV('누가 기록 좀 맡아 주세요. 시간, 약, 충격 모두요.') };
const ASKV2 = { ppe:LV('장갑이랑 마스크 여기 있습니다. 끼고 가실까요?'), scene:LV('바로 들어가도 될까요? 한번 둘러보시죠.|주변이 안전한지 먼저 볼까요?'), avpu:LV('환자분을 불러 볼까요?|의식부터 확인해 보시겠어요?'), pulsebr:LV('맥박 짚으면서 숨도 볼까요?'), bleed:LV('피가 어디서 나는지 같이 볼까요?|큰 출혈이 있는지 훑어볼까요?'), airway:LV('입안부터 볼까요?|기도가 막히지 않았는지 볼까요?'), breath:LV('숨 쉬는 횟수를 세어 볼까요?|가슴 움직임을 볼까요?'), circ:LV('손목 맥박을 짚어 볼까요?|피부가 차지 않은지 만져 볼까요?'), disab:LV('동공이랑 팔다리 힘을 볼까요?'), expose:LV('가려진 상처가 있을 수 있는데, 옷을 열까요?'), spo2:LV('손가락에 산소포화도 센서 끼울까요?|포화도부터 볼까요?'), nibp:LV('제가 혈압 재겠습니다. 괜찮을까요?|혈압 한번 확인할까요?'), ecg:LV('모니터에 심전도 띄울까요?'), ecg12:LV('심장 쪽이면 12유도도 찍어 둘까요?'), temp:LV('몸이 어떤지 체온도 재 둘까요?'), bst:LV('혈당은 아직 안 쟀는데, 잴까요?|손끝 혈당 한번 볼까요?'), reass:LV('좀 지났는데, 다시 재 볼까요?|처치한 뒤로 달라졌는지 볼까요?'), talk:LV('환자분 이야기를 들어 볼까요?|언제부터 그랬는지 여쭤볼까요?'), collat:LV('옆에 계신 분이 본 게 있을 것 같은데, 여쭤볼까요?'), exam:LV('머리부터 발끝까지 살펴볼까요?|다친 데가 더 없는지 볼까요?'), lung:LV('청진해 볼까요?'), o2:LV('산소 연결할까요?|마스크 준비했습니다. 씌울까요?'), press:LV('제가 여기 누르고 있겠습니다. 그럴까요?'), iv:LV('혈관 찾아 뒀습니다. 정맥로 잡을까요?'), warm:LV('몸이 식는데 담요 꺼낼까요?'), load:LV('들것 준비됐습니다. 모실까요?|슬슬 옮길까요?'), hosp:LV('병원부터 정할까요?'), notify:LV('병원에 미리 전화해 둘까요?'), depart:LV('준비됐습니다. 출발할까요?'), handoff:LV('의료진이 기다립니다. 인계할까요?') };

/* --- 신고 전화 : 줄거리는 그대로 두고 상황실의 말투, 신고자의 첫마디, 끝맺음을 바꾼다 --- */
const DV = { '무슨 일이세요?':LV('어떤 일로 전화하셨어요?|무슨 일인지 말씀해 주세요.'), '언제부터 그러셨어요?':LV('얼마나 됐어요?|시작된 게 언제예요?'), '말은 하세요?':LV('대답은 하시나요?|말을 걸면 대답하세요?'), '연세가 어떻게 되세요?':LV('나이가 어떻게 되세요?|몇 살쯤 되셨어요?'), '지금 어디에 계세요?':LV('계신 곳이 어디예요?|위치를 말씀해 주세요.'), '숨은 쉬세요?':LV('숨은 쉬고 계세요?|가슴이 움직이나요?'), '몇 명이 다쳤어요?':LV('다친 분이 몇 명이에요?'), '숨은 어떠세요?':LV('숨 쉬는 건 어때 보여요?') };
const DEND = LV('구급대가 출발했습니다. 전화는 끊지 마세요.|지금 구급차가 가고 있습니다. 옆에 계속 계셔 주세요.|네, 바로 출동합니다. 구급대원이 곧 다시 전화드릴 겁니다.|출동 지령을 내렸습니다. 문을 열어 두고 기다려 주세요.'), DENDX = LV('구급대가 출발했습니다. 전화는 끊지 마세요.|바로 출동합니다. 안전한 곳에서 기다려 주세요.|지금 가고 있습니다. 구급대원이 곧 다시 전화드릴 겁니다.');
const CEND = LV('네… 네, 빨리 좀 와 주세요.|알겠어요. 얼른요!|네, 여기서 기다릴게요.|네, 끊지 않고 있을게요.'), CEND1 = LV('네… 기다릴게요.|네, 부탁합니다.|네, 알겠습니다.');
function callTalk(id, seed){
  const d = CALL[id], c = CASES.find(x => x.id === id), r = mulberry((seed ^ 0x51f3a7) >>> 0), one = L => L[Math.floor(r()*L.length)], L = d.talk.map(x => { for (const k in DV) if (x.startsWith('d|') && x.includes(k)) { const o = one([k, ...DV[k]]); return x.replace(k, o); } return x; });
  if (/^d\|119 상황실입니다\.$/.test(L[0])) L[0] = 'd|' + one(LV('119 상황실입니다.|네, 119입니다. 말씀하세요.|119입니다. 무엇을 도와드릴까요?|119 상황실입니다. 어떤 상황인가요?'));
  if (/^EF-(14|32)$/.test(id)) return L; const calm = /환자 본인/.test(d.who), i = L.findIndex(x => x.startsWith('c|')), t = L[i].slice(2), home = !/^EF-(07|08|10|15|24|25|26|27|28|29|30|31)$/.test(id);
  if (!/^(아|저|제)/.test(t)) L[i] = 'c|' + one(calm ? ['', '여보세요. '] : ['', '', '여보세요! ', '여기요! ', '저기, ']) + t;
  L.push('d|' + one(home ? DEND : DENDX)); if (!/^EF-(24|25|27)$/.test(id)) L.push('c|' + one(calm ? CEND1 : CEND)); return L;
}

/* =====================================================================
   8. 행동 정의(Action definitions)
   lv 1=1급 업무, 2=1·2급 공통 / mc=의료지도 지시 항목 / need=전제조건 / ask=입력 UI
   ind·ci·src 는 행동 카드(ⓘ)에 그대로 표시된다.
   ===================================================================== */
const CATS = [ ['scene','현장'],['primary','1차 평가'],['vitals','측정·감시'],['exam','2차 평가'],['airway','기도·호흡'],['circ','순환·소생'],['trauma','외상·고정'],['meds','약물'],['ob','분만'],['move','이송'] ];
const SRC = {
  KTAS:'병원 전 중증도 분류(Pre-KTAS) : 소방청·보건복지부 보도자료 2022년 8월, 단계 예시는 서울신문 2024-09-15(확인 2026-12-25) · 앱의 실제 분류 항목보다 단순화',
  DIV:'응급환자 이송체계 시범사업 보도 2026(확인 2026-12-25) · 1~2단계는 상황실, 3~5단계는 구급대가 알리고 이송. 지역마다 다를 수 있어 검토 필요',
  L18:'응급의료에 관한 법률 시행규칙 제18조의3(응급환자의 중증도 분류 등) · 현행 문구 재확인 필요',
  TCCC:'TCCC Guidelines, 2026년 5월 1일판(NAEMT 게시본, 확인 2026-12-24) · 미군 전술 환경 지침, 국내 민간 적용은 의료지도 필요',
  PHTLS:'PHTLS 2025 학습 안내서(2차 자료, 확인 2026-12-24) · 원서 대조 검토 필요',
  L14:'응급의료에 관한 법률 시행규칙 별표 14(개정 2024.10.4., 확인 2026-12-24)', L42:'응급의료에 관한 법률 제42조(업무의 제한) · 개별 적용 해석은 검토 필요',
  OHCA:'2025년 급성심장정지조사 통계(질병관리청·소방청, 확인 2026-12-25) · 생존율 9.5%', TOR:'AHA 2025 병원 밖 소생술 종료 기준(확인 2026-12-25) · 국내 사망 선언은 의사만 가능', K25:'2025년 한국 심폐소생술 가이드라인(질병관리청·대한심폐소생협회)', AHA:'AHA 2025 성인 심정지 알고리즘', JEXT:'젝스트프리필드펜 허가사항(약학정보원)', NTG:'니트로글리세린 설하정 0.6 mg 허가사항(약학정보원)',
  NJ:'NJ EMS Clinical Practice Guidelines 2025(해외 참고) · 국내 표준지침 대조 검토 필요', SITE:'현장 활동 일반 원칙 · 걸리는 시간, 실패 확률, 산소 2배 기준은 교육용 설정이며 검토 필요', EDU:'응급구조 교육 일반 원칙 · 세부 수치는 임상 검토 필요'
};
const A = (id, cat, nm, sub, dur, o) => { ACT[id] = { id, cat, nm, sub, dur, lv:2, crew:true, src:'EDU', ...o }; };
const gScene = (p,S) => S.flags.scene ? null : '~scene|현장 안전 확인 전에 접근';
const gAvpu = (p,S) => gScene(p,S) || (p.done.avpu ? null : '~avpu|의식 확인 없이 다음 행동으로 넘어감');
const gAir = (p,S) => gAvpu(p,S) || (p.done.airway || p.ar ? null : '~air|기도 확인 전에 처치 시작');
const gBr = (p,S) => gAvpu(p,S) || (p.done.breath || p.ar || p.mon.spo2 || p.find.lung ? null : '~br|호흡 평가 전에 처치 시작');
const gCi = (p,S) => gAvpu(p,S) || (p.done.circ || p.ar ? null : '~ci|순환 평가 전에 처치 시작');
const gAlive = p => p.ar && p.ar.seen ? '~dead|심정지 환자에게 소생술이 아닌 행동' : null;
const gArrest = p => p.ar && p.ar.seen ? null : '~pulse|맥박을 확인하지 않고 소생술 시작';
const gSpoken = p => p.asked.allergy || p.known.allergy || p.ar ? null : '~alg|알레르기를 묻지 않고 약물 투여';
const gExpose = p => p.clothed ? '~ind|옷 위라 붙지 않고 떨어졌습니다. 시간만 지났습니다. 상처를 노출한 뒤 다시 붙여야 합니다.' : null;
const has = (p,k) => !!p.find[k];
const near = p => p.v.spo2;

/* ---------- 현장 ---------- */
A('ppe','scene','개인보호장비 착용','장갑 · 마스크 · 보안경',6,{ crew:false, sonce:true, scene:true, ind:'모든 환자 접촉 전 감염·체액 노출 예방', re:{A:'',C:'',P:'',U:''}, run:(p,S)=>({ msg:'장갑, 마스크, 보안경 착용을 마쳤습니다.', re:'', next:'현장 위험요인 확인' }) });
A('scene','scene','현장 안전 확인','위험요인 · 접근 경로 · 대피로',10,{ crew:false, sonce:true, scene:true, ask:'scene', ind:'구급대원과 환자에게 위험한 요소를 접근 전에 찾아 통제', run:(p,S)=>({ msg:S.sc.sceneText, re:'', next:'손상기전·병력 단서 확인, 환자 의식 확인' }) });
A('light','scene','불 비추기','머리에 쓰는 등 · 작업등',5,{ scene:true, need:[(p,S)=>S.fld.lit?'이미 불을 비추고 있습니다.':null], ind:'어두워서 상처나 정맥이 보이지 않을 때', src:'SITE', run:(p,S)=>{ if (S.sc.tac) { hazard('light',[{ t:'교전 지역에서 흰 불을 켬', why:'불빛은 우리 위치를 알려 줍니다. 전술 상황에서는 빛을 가리거나 손으로 더듬어 확인합니다.' }]); return { ok:false, msg:'' }; } S.fld.lit=S.t; return { msg:'머리등을 켜고 작업등을 환자 쪽으로 세웠습니다. 상처와 피부색이 보입니다.', re:'', next:'노출, 출혈 확인' }; } });
A('cover','scene','비와 눈 가리기','우산 · 방수포 · 마른 수건',10,{ scene:true, need:[gScene,(p,S)=>S.fld.cover?'이미 가렸습니다.':null], ind:'환자가 비나 눈을 맞고 있을 때', src:'SITE', run:(p,S)=>{ S.fld.cover=S.t; if (p.def.soak&&!p.clothed) p.dry=S.t; return { msg:'방수포를 치고 몸의 물기를 닦았습니다. 바닥에도 깔개를 넣었습니다.', re:undefined, next:'보온' }; }, re:{ A:'아… 이제 안 맞네요.', C:'*떨림이 조금 줄어든다.' } });
A('space','scene','자리 넓히기','물건 치우기 · 넓은 곳으로 옮기기',16,{ scene:true, need:[gScene,(p,S)=>S.fld.space?'이미 자리를 만들었습니다.':null], ind:'좁아서 압박, 환기, 고정을 제대로 할 수 없을 때', src:'SITE', run:(p,S)=>{ S.fld.space=S.t; return { msg:siteOf(S.sc.id).sp||'물건을 치우고 양쪽에 앉을 자리를 만들었습니다.', re:'' }; } });
A('door','scene','잠긴 문','부르기 · 구조대 · 열쇠 · 발로 차기',8,{ scene:true, door:true, crew:false, need:[(p,S)=>S.door?null:'잠긴 문이 없습니다.',(p,S)=>S.door&&S.door.open?'문이 열려 있습니다.':null], ask:'door', ind:'안에서 대답이 없고 문이 열리지 않을 때', src:'SITE', more:par=>({ kick:14, key:24 }[par.v]||0), run:(p,S,par)=>{ const d=S.door, v=par.v||'team';
  if (v==='talk') { d.heard=S.t; return { msg:d.hear, re:'', next:'구조대에 문 개방 요청' }; }
  if (v==='team') { if (d.due) return { ok:false, msg:`구조대가 오고 있습니다. 약 ${Math.max(1,Math.ceil((d.due-S.t)/60))}분 남았습니다.`, re:'' }; d.call=S.t; d.due=S.t+(S.flags.rescue?35:d.wait||150); return { msg:`상황실: "구조대가 ${S.flags.rescue?'바로 앞에 있습니다':'출동했습니다. '+Math.round((d.due-S.t)/60*2)/2+'분쯤 걸립니다'}." 문 앞을 비우고 장비를 펼쳐 둡니다.`, re:'', next:'문 너머로 계속 말 걸기' }; }
  if (v==='key') return { ok:false, msg:d.key||'열쇠를 넣었지만 안쪽 걸쇠가 걸려 있어 열리지 않습니다.', re:'', next:'구조대에 문 개방 요청' };
  d.how='kick'; if (d.kick) d.kick(p,S); err('crit','환자가 있는 문을 발로 참','문 바로 뒤에 환자가 쓰러져 있을 수 있습니다. 구조대가 문틀을 벌려 여는 것이 안전합니다.',p); openDoor('kick',d.kicked||'문이 안쪽으로 튕기며 환자를 밀쳤습니다.'); return { msg:'문을 차서 열었습니다.', side:'문 뒤에 있던 환자가 부딪혔습니다.', re:'' }; } });
A('mech','scene','손상기전 · 현장 단서','약병, 음식, 차량 파손, 주변 정황',12,{ sonce:true, scene:true, need:[gScene, ()=>shutNow()?'문이 잠겨 있어 안을 볼 수 없습니다.':null], ind:'환자가 말하지 못하는 정보를 현장에서 찾기', run:(p,S)=>{ if (S.sc.clue) S.sc.clue.forEach(c => { S.pts[c.p||0].find[c.f||'clue']=S.t; if (c.k) know(S.pts[c.p||0], c.k, c.t, '현장 기록', '확인됨'); }); return { msg:typeof S.sc.mechText==='function'?S.sc.mechText(S):S.sc.mechText, re:'' }; } });
A('count','scene','환자 수 확인 · 분류','START 기준 긴급·응급·비응급·지연',15,{ scene:true, need:[gScene,(p,S)=>S.pts.length>1&&!S.pts[1].neo?null:'환자가 한 명인 현장입니다.',gAvpu], ask:'triage', ind:'다수 환자에서 자원을 먼저 쓸 환자 정하기', run:(p,S,par)=>{ p.tag=par.v; const ok=p.def.triage===par.v; if(!ok) err('warn',`${p.name} 분류 오류(${par.v})`,p.def.triageWhy,p); return { ok:true, msg:`${p.name} → ${par.v}`, next:'긴급 환자부터 평가·처치', side: ok?'':'분류 근거(호흡·순환·의식)를 다시 확인하세요.', re:'' }; } });
A('support','scene','추가 지원 요청','구급대 · 경찰 · 구조대',8,{ sonce:true, scene:true, ind:'환자 수·위험이 현재 자원을 넘을 때, 들고 나갈 손이 모자랄 때', run:(p,S)=>{ if (S.tense) { S.flags.police=S.t; return { msg:'상황실에 경찰을 함께 보내 달라고 했습니다. 1분 반쯤 뒤에 옵니다.', re:'' }; } if (S.sc.multi && !S.ems2) S.ems2={ at:S.t+210, here:false }; if (!S.sc.multi&&S.fld&&S.fld.way[0]!=='flat'&&!S.sc.tac) { S.fld.sup={ at:S.t+(S.flags.rescue?40:165), here:false, n:siteOf(S.sc.id).supN||'펌뷸런스 대원 세 명' }; return { msg:`나가는 길을 알리고 함께 들 사람을 불렀습니다. ${S.fld.sup.n}이 약 3분 뒤에 옵니다.`, re:'' }; } return { msg:S.sc.multi?'추가 구급대가 출동했습니다. 약 3분 30초 뒤 도착 예정입니다.':'상황실에 현장 상황을 알리고 필요 시 추가 지원이 가능하도록 했습니다.', re:'' }; } });
A('collat','scene','주변인 진술 청취','목격자 · 보호자에게 SAMPLE 확인',45,{ need:[gScene,(p)=>p.def.hist.other?null:'진술해 줄 사람이 없습니다.'], ind:'환자가 말할 수 없거나 진술 신뢰도가 낮을 때', run:(p,S)=>{ const o=p.def.hist.other; Object.entries(o.a).forEach(([k,t])=>know(p,k,t,o.who,o.conf&&o.conf[k]||'확인됨')); return { msg:`${o.who} 진술 ${Object.keys(o.a).length}항목을 기록했습니다.`, re:'', next:'문진 탭에서 진술 내용 확인' }; } });

/* ---------- 1차 평가 ---------- */
A('avpu','primary','의식 확인 (AVPU)','어깨를 두드리며 부르기',6,{ crew:false, need:[gScene], ind:'첫 접촉. 반응 단계에 따라 기도 위험을 판단', src:'K25', run:(p,S)=>{
  const l=avpu(p); if (p.ar && !p.ar.sus) p.ar.sus=S.t; if (S.sc.csp && !p.dev.cman && !p.dev.collar) p.cspRisk=true;
  if (p.neo) return { msg:'울음과 근긴장도를 확인합니다.', re:'' };
  return { msg:{A:'A · 명료합니다.',V:'V · 목소리에 반응합니다.',P:'P · 통증 자극에만 반응합니다.',U:'U · 반응이 없습니다.'}[l], re:p.ar?'*반응이 없다. 팔이 힘없이 떨어진다.':(p.def.hello&&!(p.hi&&p.hi[l])&&((p.hi=p.hi||{})[l]=1)&&p.def.hello[level(p)])||reactionFor(ACT.avpu,p,level(p)), next: l==='U'?'호흡과 맥박을 10초 이내에 동시 확인':'기도 → 호흡 → 순환 순서로 확인' }; },
  re:{ A:'네, 들려요.', C:'으… 누구세요… 여기가 어디예요?', P:'*눈을 뜨지 않은 채 손을 뿌리치며 신음한다.', U:'*반응이 없다.' } });
A('pulsebr','primary','호흡·맥박 동시 확인','10초 이내 · 경동맥',8,{ need:[gAvpu], ind:'무반응 환자의 심정지 판단', src:'K25', run:(p,S,par,x)=>{ p.done.airway=p.done.airway||S.t; if (p.ar) { if (!p.ar.seen) declareArrest(p,x.name); return { msg:'정상 호흡이 없고 경동맥이 촉지되지 않습니다.', re:'*가끔 턱만 움직이는 비정상 호흡이 보인다.', next:'즉시 가슴압박, 자동심장충격기' }; } measure(p,'hr'); measure(p,'rr'); p.done.breath=p.done.breath||S.t; p.done.circ=p.done.circ||S.t; return { msg:`맥박 있음(약 ${p.m.hr.v}회/분), 호흡 ${p.m.rr.v}회/분입니다.`, next:'기도 개방 유지, 환기 필요 판단' }; } });
A('bleed','primary','대량출혈 확인 (X)','머리부터 발끝까지 피·젖은 옷',7,{ need:[gAvpu], ind:'기도보다 먼저 통제해야 하는 치명적 외부출혈 찾기', run:(p,S)=>{ if (p.def.bleedText) { p.find.bleed=S.t; return { msg:p.def.bleedText, next:'직접압박, 조절 안 되면 지혈대' }; } return { msg:'생명을 위협하는 외부출혈은 없습니다.' }; }, re:{ A:'거기는 괜찮아요.', C:'으응… 뭐 하는 거예요…' } });
A('cspine','primary','경추 도수 고정','머리를 중립위로 잡기',4,{ need:[gScene, p=>p.dev.cman||p.dev.collar?'이미 경추를 고정하고 있습니다.':null], ind:'척추 손상 기전, 신경학적 이상, 경부 통증', run:(p,S)=>{ p.dev.cman=true; return { msg:'머리를 중립위로 지지하고 있습니다.', next:'기도 확인은 턱 밀어올리기로' }; }, re:{ A:'목은… 이렇게 가만히 있으면 돼요?', C:'왜 잡아요… 놔요…', P:'*고개를 돌리려다 신음한다.' } });
A('airway','primary','기도 확인 (A)','입안 · 이물 · 분비물 · 그렁거림',7,{ need:[gAvpu], ind:'말할 수 있는지, 이상한 소리가 나는지, 입안에 무엇이 있는지', run:(p,S)=>{ const c=p.c; let m,n; p.dev.lookT=S.t;
  if (c.fb>.9) { p.find.fb=S.t; m='목을 감싸 쥐고 소리를 내지 못합니다. 완전 기도폐쇄입니다.'; n='등 두드리기 5회와 복부 밀어내기 5회 반복'; if (p.v.gcs<9||p.ar) { m='입안 깊은 곳에 떡 조각이 보입니다. 공기 흐름이 없습니다.'; n='무반응이면 가슴압박부터, 보이는 이물만 제거'; } }
  else if (c.fb>.2) { p.find.fb=S.t; m='입안에 이물이 보입니다.'; n='보이는 이물만 제거'; }
  else if (c.edema-fxSum(p,'edema')>.15) { p.find.stridor=S.t; m='목소리가 쉬고 들숨 때 쌕 하는 협착음이 들립니다. 입술과 혀가 부었습니다.'; n='아나필락시스 가능성. 순환·피부 확인과 의료지도'; }
  else if (c.secret>.3) { p.find.secret=S.t; m='입안에 구토물·분비물이 고여 그렁거리는 소리가 납니다.'; n='흡인 후 기도 유지'; }
  else if (p.v.gcs<=8 && !isHeldAirway(p)) { p.find.tongue=S.t; m='코골이 같은 소리가 납니다. 혀가 뒤로 처져 기도가 좁아졌습니다.'; n=S.sc.csp?'턱 밀어올리기':'머리 기울이고 턱 들기'; }
  else m='기도가 열려 있고 이상음이 없습니다.'; return { msg:m, next:n, re:p.c.fb>.9&&!p.ar&&p.v.gcs>9?'*두 손으로 목을 감싸 쥐고 입만 벙긋거린다.':undefined }; }, re:{ A:'아— 네, 숨은 쉬어져요.', C:'*입을 벌리라는 말에 천천히 반응한다.', P:'*입을 벌리자 이를 악물며 신음한다.' } });
A('breath','primary','호흡 확인 (B)','횟수 · 깊이 · 흉곽 대칭 · 보조근',10,{ need:[gAvpu, gAlive], ind:'호흡 적절성 판단. 부적절하면 산소가 아니라 환기가 필요', run:(p,S)=>{ measure(p,'rr'); p.done.airway=p.done.airway||0; const r=p.m.rr.v, w=[]; if (!p.done.airway) delete p.done.airway;
  if (p.spasmNow>.2) { w.push('숨을 길게 내쉬며 목·갈비뼈 사이 근육을 사용'); } if (p.c.otx>.2&&!p.dev.seal) { w.push('오른쪽 가슴 상처에서 숨 쉴 때마다 피거품과 공기 새는 소리'); p.find.sucking=S.t; } if (p.c.tptx>.35) { w.push('한쪽 흉곽 움직임이 적음'); p.find.tptx=S.t; }
  if (p.c.fatigue>.3) w.push('호흡이 얕아지고 지쳐 보임'); if (p.v.spo2<86) { w.push('입술 청색증'); p.find.cyan=S.t; }
  return { msg:`호흡 ${r}회/분${w.length?', '+w.join(', '):', 깊이와 대칭이 양호'}.`, next: r<10||p.ventNow<.45?'BVM 환기 보조 준비':r>28?'산소포화도 측정, 청진, 자세 조정':'산소포화도 측정' }; }, re:{ A:'숨은… 괜찮은 것 같아요.', C:'*어깨를 들썩이며 숨을 쉰다.' } });
A('circ','primary','순환 확인 (C)','요골맥박 · 피부 · 모세혈관 재충혈',9,{ need:[gAvpu, gAlive], ind:'쇼크를 혈압보다 먼저 알아채기', run:(p,S)=>{ measure(p,'hr'); const v=p.v, s=v.sbp, cold=p.lossNow>.14||p.c.pump<.75; p.find.circ=S.t; if (p.c.vaso>.3) p.find.hives=S.t; const irr=p.def.af?'불규칙하게 ':'';
  if (s<90||cold&&v.hr>100) p.find.shock=S.t;
  return { msg:`요골맥박 ${s<80?'촉지 안 됨, 경동맥만 촉지':s<100?'약하고 빠름':irr+'촉지됨'} (약 ${p.m.hr.v}회/분). 피부는 ${p.def.skinT?p.def.skinT(p):p.vasoNow>.3?'붉고 따뜻하며 온몸에 두드러기':cold||p.def.clammy&&p.c.glu<60||p.def.clammy===2?'창백하고 식은땀으로 차고 축축':v.temp>38?'뜨겁고 붉음':'따뜻하고 정상'}. 모세혈관 재충혈 ${cold||s<90?'3초 이상':'2초 이내'}.`, next: s<90||cold?'쇼크 의심. 혈압 측정, 출혈원 탐색, 신속 이송 고려':'혈압 측정' }; }, re:{ A:'제 맥박… 괜찮아요?', C:'*손목을 잡자 천천히 쳐다본다.' } });
A('disab','primary','신경 확인 (D)','GCS · 동공',12,{ need:[gAvpu, gAlive], ind:'의식·동공·편측 증상으로 뇌 문제와 저혈당 등 단서 찾기', run:(p,S)=>{ measure(p,'gcs'); const g=p.m.gcs; p.find.pupil=S.t; return { msg:`GCS ${g.g} (E${g.e} V${g.v} M${g.m}). 동공 ${(typeof p.def.pupil==='function'?p.def.pupil(p):p.def.pupil)||'양쪽 3 mm, 빛 반사 정상'}.`, next: g.g<15?'혈당 측정, 원인 탐색':'주기적 재평가' }; }, re:{ A:'불빛이 눈부셔요.', C:'오늘이… 며칠이더라… 모르겠어요.', P:'*눈꺼풀을 올리자 고개를 피한다.' } });
A('expose','primary','노출 (E)','옷 제거 후 확인, 가려주기',10,{ need:[gAvpu, p=>p.clothed?null:'이미 노출했습니다.'], ind:'숨은 손상 확인. 노출 뒤 보온과 사생활 보호', run:(p,S)=>{ p.clothed=false; if (p.def.soak) p.dry=S.t; if (p.def.exposeFind) p.def.exposeFind.f.forEach(f=>p.find[f]=S.t); return { msg:(p.def.exposeFind?p.def.exposeFind.t:'새로 보이는 손상은 없습니다.')+' 가림천으로 노출을 줄였습니다.', next:'체온 유지' }; }, re:{ A:'옷을… 잘라야 해요? 네, 알겠습니다.', C:'추워… 하지 마세요…', P:'*차가운 공기에 몸을 움찔한다.' }, anim:'flinch' });

/* ---------- 측정·감시 ---------- */
A('spo2','vitals','맥박산소측정기','손가락 센서 · 연속 감시',6,{ neo:true, need:[gAvpu, p=>p.mon.spo2?'이미 부착했습니다.':null], ind:'산소화 연속 감시. 말초관류가 나쁘면 부정확', run:(p,S)=>{ p.mon.spo2=true; measure(p,'spo2'); measure(p,'hr'); const lo=p.v.sbp<55&&!p.neo; return { msg:lo?'파형이 약해 신뢰할 수 없습니다.':`SpO₂ ${p.m.spo2.v}%, 맥박 ${p.m.hr.v}회/분.`, next:p.v.spo2<94?'산소 필요성 판단':'' , re:p.neo?'*작은 손이 움찔한다.':undefined}; }, re:{ A:'이거 집게 같은 거네요.', C:'*손가락을 자꾸 빼려 한다.' }, src:'L14' });
A('nibp','vitals','혈압 측정','3분 간격 자동 측정',18,{ need:[gAvpu, p=>p.ar?'~dead|심정지 중 혈압 측정':null], ind:'쇼크·약물 투여 전후 확인', run:(p,S)=>{ p.mon.nibp=true; measure(p,'sbp'); const m=p.m.sbp; return { msg:m.v?`혈압 ${m.v}/${m.d} mmHg.`:'측정되지 않습니다. 맥박을 확인하세요.', next:m.v&&m.v<90?'저혈압. 쇼크 원인 평가':'처치 후 다시 측정' }; }, re:{ A:'팔이 꽉 조이네요.', C:'아파… 이거 풀어줘요…', P:'*커프가 조이자 팔을 구부린다.' }, src:'L14' });
A('ecg','vitals','심전도 모니터 (3유도)','리듬 연속 감시',12,{ need:[gAvpu, p=>p.mon.ecg?'이미 부착했습니다.':null], ind:'리듬 확인과 연속 감시', run:(p,S)=>{ p.mon.ecg=true; measure(p,'hr'); return { msg:p.ar?({VF:'불규칙한 파형, 심실세동 의심',ASY:'무수축',PEA:'전기활동은 있으나 맥박 없음'}[p.ar.rhythm]):`${p.def.af?'심방세동, P파 없이 불규칙':'동성리듬'} ${p.m.hr.v}회/분.` }; }, re:{ A:'차가워요.', C:'*전극을 떼려고 한다.' }, src:'L14' });
A('ecg12','vitals','12유도 심전도','측정 후 병원 전송',50,{ lv:1, need:[gAvpu, gAlive], ask:'ecg12', ind:'가슴통증, 실신, 자발순환 회복 후', ci:'측정 때문에 이송을 지연하지 않음', src:'L14', run:(p,S,par)=>{ if (p.clothed) return { ok:false, msg:'옷 위로 전극을 대자 파형이 흔들려 판독할 수 없습니다. 가슴을 노출하고 다시 측정해야 합니다.' }; if (S.trans&&S.curT&&(S.curT.rough||0)/S.curT.dur>.3) return { ok:false, msg:`${ROADN[S.fld.ride][S.road.k]||'흔들리는 길'} 때문에 기준선이 크게 흔들려 읽을 수 없습니다.`, next:`${ROADN[S.fld.ride].good}에 맞춰 다시 잽니다` }; p.find.ecg12=S.t; const t=p.def.ecg12||'정상 동성리듬, 뚜렷한 ST 변화 없음'; if (par.v===false) err('warn','12유도 심전도 판독 오류',`정답 소견: ${t}`,p); S.flags.ecgSent=S.t; return { msg:`${t}. 병원으로 전송했습니다.`, next:p.def.ecg12&&/ST/.test(p.def.ecg12)?'심혈관중재 가능 병원, 사전 연락':'' }; }, re:{ A:'움직이지 말라고요? 네…', C:'*몸을 뒤척여 다시 자세를 잡아 준다.' } });
A('etco2','vitals','호기말 이산화탄소','환기·압박 질 연속 감시',10,{ need:[gAvpu, p=>p.mon.etco2?'이미 부착했습니다.':null], ind:'환기 적절성, 전문기도기 위치, 압박 질 확인', src:'AHA', run:(p,S)=>{ p.mon.etco2=true; measure(p,'etco2'); measure(p,'rr'); return { msg:`EtCO₂ ${p.m.etco2.v} mmHg${p.spasmNow>.25?', 상어지느러미 모양 파형':''}.` }; }, re:{ A:'코에 뭘 대니까 간지러워요.' } });
A('temp','vitals','체온 측정','고막 체온계',6,{ neo:true, need:[gAvpu], ind:'발열, 저체온, 온열질환 확인', src:'L14', run:(p,S)=>{ measure(p,'temp'); return { msg:`체온 ${p.m.temp.v}℃.` }; } , re:{A:'네.',C:'*귀를 피한다.'} });
A('bst','vitals','혈당 측정','손끝 채혈',14,{ need:[gAvpu, p=>p.ar?'~dead|심정지 초기에 혈당 측정':null], ind:'의식변화, 경련, 뇌졸중 의심, 당뇨 병력', src:'EDU', ci:'별표 14에 혈당 측정이 문구로 명시되어 있지 않아 기관 지침 확인 필요', run:(p,S)=>{ measure(p,'glu'); const g=p.m.glu.v; return { msg:`혈당 ${g<20?'Low':g} mg/dL.`, next:g<60?'저혈당. 의식 수준에 따라 당 투여 경로 결정':'' }; }, re:{ A:'아야, 따끔하네요.', C:'아! 왜 찔러요!', P:'*바늘에 손을 움찔 뺀다.' }, anim:'flinch' });
A('reass','vitals','전체 재평가','의식 · 기도 · 호흡 · 순환 · 활력징후',25,{ neo:true, need:[gAvpu], ind:'처치 후, 상태 변화 시, 이송 중 불안정 환자는 5분·안정 환자는 15분 간격', run:(p,S)=>{ if (p.ar) return { msg:'심정지 지속. 압박 질과 EtCO₂를 확인하세요.' }; ['hr','rr','sbp','spo2','gcs'].forEach(k=>measure(p,k)); if (p.neo) { delete p.m.sbp; return { msg:`심박 ${p.m.hr.v}, 호흡 ${p.m.rr.v}, SpO₂ ${p.m.spo2.v}%.` }; } p.lastRe=S.t; if (S.trans||S.arrived) S.flags.transRe=S.t; takeSnap(p); UI.compare(p); return { msg:`GCS ${p.m.gcs.g}, 맥박 ${p.m.hr.v}, 호흡 ${p.m.rr.v}, 혈압 ${bpText(p)}, SpO₂ ${p.m.spo2.v}%.` }; }, re:{ A:p=>'', C:'*질문에 천천히 고개를 끄덕인다.' } });
ACT.reass.re.A=['아까보다는 조금 나은 것 같아요.','계속 확인해 주시니까 안심이 돼요.','병원은 아직 멀었어요?'];

/* ---------- 2차 평가 ---------- */
A('talk','exam','문진하기','SAMPLE · OPQRST 대화',2,{ crew:false, force:true, need:[gAvpu], ask:'talk', ind:'의식이 있는 환자에게 직접 묻기', run:()=>({ msg:'', re:'' }) });
A('exam','exam','부위별 신체검진','그림에서 부위를 눌러도 됩니다',12,{ need:[gAvpu, gAlive], ask:'exam', ind:'주호소·기전에 맞춘 집중 검진', run:(p,S,par)=>{ const e=(p.def.exam||{})[par.r]; const x=typeof e==='function'?e(p,S):e; const o=typeof x==='string'?{t:x}:x||{t:EXAM_NORMAL[par.r]}; (o.f?[].concat(o.f):[]).forEach(f=>p.find[f]=S.t); p.find['ex_'+par.r]=S.t; return { msg:`[${EXAM_NAME[par.r]}] ${o.t}`, re:o.re?(level(p)==='A'||level(p)==='C'?o.re:undefined):undefined, anim:o.re?'flinch':'' }; }, re:{ A:'거기는 안 아파요.', C:'*손길을 살짝 피한다.' } });
A('lung','exam','호흡음 청진','양쪽 폐첨부 · 폐저부 비교',14,{ need:[gAvpu, gAlive], ask:'lung', ind:'천명음, 수포음, 한쪽 감소 확인', run:(p,S)=>{ const c=p.c; let m,k='normal'; if (deafNow(p)||S.trans&&S.curT&&(S.curT.rough||0)/S.curT.dur>.45) { S.fld.n.deaf=1; return { ok:false, msg:S.fld.noise?`${S.fld.noise===true?'엔진':S.fld.noise} 소리가 커서 숨소리를 구분할 수 없습니다.`:'차가 덜컹거려 숨소리를 구분할 수 없습니다.', next:S.fld.noise?'가슴 움직임, 호기말 이산화탄소, 산소포화도로 봅니다':'신호 대기 때 다시 듣습니다' }; } if (c.fb>.9) { m='공기 흐름이 들리지 않습니다.'; k='none'; } else if (p.c.tptx>.35||c.otx>.2) { m='오른쪽 호흡음이 뚜렷하게 감소했습니다.'; p.find.tptx=S.t; k='right'; } else if (p.spasmNow>.7) { m='호흡음이 거의 들리지 않습니다(무음 흉부). 매우 위험한 신호입니다.'; p.find.wheeze=S.t; k='none'; } else if (p.spasmNow>.12) { m='양쪽 폐 전체에서 날숨 천명음이 들립니다.'; p.find.wheeze=S.t; k='wheeze'; } else if (c.lung>.35) { m='양쪽 폐저부에서 수포음이 들립니다.'; p.find.crackle=S.t; k='crackle'; } else if (p.def.lungT) { m=p.def.lungT; p.find.crackle1=S.t; k='crackle'; } else m='양쪽 호흡음이 깨끗하고 대칭입니다.'; p.find.lung=S.t; p.lungK=k; UI.lung&&UI.lung(k,p.v.rr); return { msg:m }; }, re:{ A:'숨을 크게 쉬라고요? 후… 하…', C:'*숨을 들이쉬라는 말에 얕게 숨을 쉰다.' } });
A('stroke','exam','뇌졸중 선별 (CPSS)','얼굴 · 팔 · 말',20,{ need:[gAvpu, p=>p.v.gcs<8?'~ind|웃어 보라는 말에도 반응이 없습니다. 지시를 따를 수 없는 환자라 선별검사가 되지 않았습니다.':null], ind:'갑작스러운 마비, 언어장애, 의식변화', src:'K25', run:(p,S)=>{ p.find.cpss=S.t; if (p.def.cpss) { p.find.stroke=S.t; return { msg:p.def.cpss, next:'마지막 정상 확인 시각, 혈당, 뇌졸중 치료 가능 병원', re:p.def.cpssRe }; } return { msg:'얼굴 대칭, 팔 처짐 없음, 발음 정상입니다.' }; }, re:{ A:'이렇게 웃으면 돼요? 저 푸른 바다…', C:'*따라 하려 하지만 집중하지 못한다.' } });
A('cms','exam','말단 순환·감각·운동','손상 부위 아래 맥박과 감각',12,{ need:[gAvpu, gAlive], ind:'부목·고정·지혈 전후 비교', run:(p,S)=>{ p.find.cms=S.t; return { msg:p.def.cms?p.def.cms(p):'양쪽 팔다리 맥박, 감각, 움직임이 정상입니다.' }; }, re:{ A:'네, 만지는 거 느껴져요. 발가락도 움직여요.', C:'*발가락을 움직여 보라는 말에 조금 움직인다.' } });
A('calm','exam','안심시키기 · 설명','눈을 맞추고 무엇을 할지 설명',6,{ need:[gAvpu, gAlive], ind:'불안을 줄이고 협조 얻기', run:(p,S)=>{ p.calm=true; if (S.tense) { S.tense.until=S.t+110; S.tense.ok=(S.tense.ok||0)+1; return { msg:'한 걸음 떨어져 이름을 말하고, 무엇을 할지 짧게 알려 주었습니다. 주먹을 풀고 숨을 고릅니다.', next:'하나씩 말하면서 처치' }; } return { msg:'눈높이를 맞추고 지금 상태와 다음 처치를 설명했습니다.' }; }, re:{ A:['네… 옆에 계셔 주세요.','고맙습니다. 좀 진정되는 것 같아요.'], C:'*손을 꼭 잡는다.', P:'*목소리에 찡그린 표정이 조금 풀린다.' } });

/* ---------- 기도·호흡 ---------- */
A('htcl','airway','머리 기울이고 턱 들기','척추손상 의심이 없을 때',4,{ need:[gAvpu, p=>p.v.gcs>11?'~ind|환자가 "왜 이래요!" 하며 손을 뿌리쳤습니다. 스스로 기도를 유지하고 있습니다.':null], ind:'의식저하로 혀가 처진 환자', ci:'척추 손상 의심', run:(p,S)=>{ if (S.sc.csp) err('crit','척추 손상 의심 환자에게 머리 기울이기','기전상 경추 손상을 배제할 수 없으면 턱 밀어올리기를 우선합니다.',p); p.dev.manual=S.t; return { msg:'코골이음이 줄고 가슴이 올라옵니다.', next:'기도기 삽입 또는 환기 보조', side:S.sc.csp?'경추 움직임이 발생했습니다.':'' }; }, re:{ C:'*고개가 젖혀지자 숨소리가 맑아진다.', P:'*가래 끓는 소리가 줄어든다.', U:'*기도가 열리며 가슴이 오르내린다.' }, arRe:'*턱을 들자 입안이 보인다.' });
A('jaw','airway','턱 밀어올리기','경추 움직임 최소화',5,{ need:[gAvpu, p=>p.v.gcs>11?'~ind|환자가 "왜 이래요!" 하며 손을 뿌리쳤습니다. 스스로 기도를 유지하고 있습니다.':null], ind:'외상·척추 손상이 의심되는 의식저하 환자', run:(p,S)=>{ p.dev.manual=S.t; return { msg:'아래턱을 앞으로 밀어 기도를 열었습니다.', next:'기도기 삽입 또는 환기 보조' }; }, re:{ C:'*턱이 당겨지자 눈을 찡그린다.', P:'*통증 자극에 얼굴을 찡그리지만 숨소리가 맑아진다.', U:'*가슴 움직임이 뚜렷해진다.' } });
A('suction','airway','흡인','성인 1회 10~15초 이내',12,{ neo:true, need:[(p,S)=>p.neo?(p.done.neo_dry||p.done.birth?null:'~br|신생아 확인 전 흡인'):gAir(p,S)], ind:'구토물·혈액·분비물로 기도가 막힐 때', src:'L14', badRun:(p,S)=>{ p.v.spo2=Math.max(50,p.v.spo2-8); p.v.hr=Math.max(45,p.v.hr-15); return '흡인하는 동안 산소포화도와 맥박이 떨어졌습니다.'; }, ask:'steps', steps:[{ q:'흡인 시간은?', o:[['10초 안팎으로 짧게',1],['30초 이상 완전히',0,'길어지면 저산소증과 서맥이 생길 수 있습니다.']] },{ q:'카테터 삽입 방법은?', o:[['보이는 곳까지, 빼면서 흡인',1],['저항이 느껴질 때까지 깊게',0,'구역·손상·미주신경 자극 위험이 있습니다.']] }], run:(p,S)=>{ if (p.neo) { p.c.vig=Math.max(.1,(p.c.vig||.4)-.06); return { msg:'입, 코 순서로 짧게 흡인했습니다.', side:'막힌 소견이 없으면 일상적 흡인은 권하지 않습니다.' }; } const had=p.c.secret>.2; p.c.secret=0; return { msg:had?'구토물과 분비물을 제거했습니다. 그렁거림이 사라졌습니다.':'나온 분비물이 거의 없습니다.', next:'산소화 재확인' }; }, re:{ A:'컥… 켁, 그만… 숨막혀요.', C:'*켁켁거리며 고개를 돌린다.', P:'*기침 반사가 나온다.', U:'*반사가 없다.' }, anim:'cough' });
A('backblow','airway','등 두드리기 · 복부 밀어내기','5회씩 번갈아 반복',14,{ need:[gAvpu, p=>p.c.fb>.9||p.find.fb?null:'~harm|기도가 막히지 않은 환자의 배를 강하게 밀어 올렸습니다. 환자가 배를 움켜쥐고 아파합니다.', p=>p.c.fb<.3?'~ind|이미 이물이 나온 상태입니다. 환자가 "그만요, 숨 쉬어져요"라고 말합니다.':null, p=>p.v.gcs<8||p.ar?'~ind|몸이 축 늘어져 자세가 잡히지 않고 이물도 나오지 않습니다. 눕혀서 가슴압박을 했어야 할 시간이 지났습니다.':null], ind:'의식 있는 성인·소아의 완전 기도폐쇄', ci:'영아·임신 후기는 복부 대신 가슴 밀어내기', src:'K25', run:(p,S)=>{ p.fbTry=(p.fbTry||0)+1; if (p.fbTry>=(S.diff==='easy'?2:p.def.fbNeed||3)) { p.c.fb=0; p.find.fbOut=S.t; log('good','이물 배출',p); return { msg:'떡 조각이 튀어나왔습니다! 숨을 들이쉽니다.', re:'콜록! 컥… 하아… 하… 살았다…', next:'산소화·호흡음 확인, 복부 손상 평가 위해 이송', anim:'cough' }; } return { msg:'5회씩 시행했지만 아직 나오지 않습니다. 반복하세요.', re:'*얼굴이 점점 검붉어지고 소리 없는 기침만 한다.', anim:'cough' }; } });
A('sweep','airway','보이는 이물 제거','눈에 보일 때만 손가락·겸자',8,{ need:[gAir, p=>p.c.fb>.05?null:'~ind|보이는 이물이 없습니다. 입안만 더듬다 시간을 보냈습니다.', p=>p.v.gcs>=8&&!p.ar?'~harm|환자가 반사적으로 입을 다물어 손가락을 물렸습니다. 장갑이 찢어졌습니다.':null], ind:'의식 없는 환자에서 눈으로 확인된 이물', ci:'보이지 않는 이물을 더듬어 찾는 행위', src:'L14', run:(p,S)=>{ if (p.ar && p.ar.flow<25) return { ok:false, msg:'이물이 깊어 잡히지 않습니다.', next:'가슴압박을 계속하면 이물이 올라올 수 있습니다.' }; p.c.fb=0; p.find.fbOut=S.t; return { msg:'입안으로 올라온 떡 조각을 제거했습니다.', next:'환기 시 가슴 올라옴 확인' }; } });
A('opa','airway','입인두기도기 (OPA)','크기: 입꼬리 ~ 귓불·하악각',10,{ need:[gAir, p=>p.dev.opa?'이미 삽입했습니다.':null, p=>p.dev.sga||p.dev.ett?'전문기도기가 있습니다.':null], ind:'구역반사가 없는 무의식 환자', ci:'구역반사·의식이 있는 환자', src:'L14', ask:'steps', steps:[{ q:'크기는 어떻게 고르나요?', o:[['입꼬리에서 귓불(하악각)까지',1],['코끝에서 귓불까지',0,'코인두기도기 측정법입니다.'],['앞니에서 턱끝까지',0,'너무 짧아 혀를 뒤로 밀 수 있습니다.']] },{ q:'성인 삽입 방법은?', o:[['입천장 쪽을 향해 넣고 180° 회전',1],['끝까지 힘으로 밀어 넣기',0,'손상과 폐쇄를 일으킬 수 있습니다.']] }], run:(p,S)=>{ if (p.v.gcs>5.5&&!p.ar) { p.c.secret=Math.max(p.c.secret,.55); err('crit','구역반사가 있는 환자에게 OPA 삽입','보호반사가 남아 있으면 구토와 흡인을 유발합니다. NPA나 자세 유지를 고려합니다.',p); return { ok:false, msg:'삽입하자 구역질과 구토가 나왔습니다. 즉시 제거했습니다.', side:'구토물 흡인 위험. 바로 흡인하세요.', next:'흡인, 측위', re:'*심하게 구역질하며 토한다.', anim:'vomit' }; } p.dev.opa=true; return { msg:'저항 없이 삽입했습니다. 기도가 유지됩니다.', next:'환기 필요 여부 판단' }; } });
A('npa','airway','코인두기도기 (NPA)','크기: 코끝 ~ 귓불, 윤활',12,{ need:[gAir, p=>p.dev.npa?'이미 삽입했습니다.':null, p=>p.v.gcs>12?'~harm|의식이 또렷한 환자가 비명을 지르며 튜브를 뽑았습니다. 코피가 납니다.':null], ind:'의식저하이나 구역반사가 남아 OPA를 견디지 못하는 환자', ci:'두개저 골절 의심(눈·귀 뒤 멍, 귀·코 뇌척수액), 심한 안면 손상', src:'L14', ask:'steps', steps:[{ q:'삽입 전 확인할 금기는?', o:[['두개저 골절·심한 안면 손상 징후',1],['고혈압 병력',0,'주요 금기가 아닙니다.']] },{ q:'삽입 방향은?', o:[['콧구멍 바닥을 따라 얼굴과 수직으로',1],['콧등을 따라 위쪽으로',0,'비갑개를 손상시켜 출혈이 납니다.']] }], run:(p,S)=>{ p.dev.npa=true; return { msg:'윤활 후 오른쪽 콧구멍으로 삽입했습니다.', next:'호흡음과 코피 확인' }; }, re:{ C:'으읍… 코가…', P:'*고개를 돌리며 얼굴을 찡그린다.' }, anim:'flinch' });
A('pos','airway','자세 조정','반좌위 · 회복자세 · 다리 올림 · 좌측위',6,{ need:[gAvpu, p=>p.ar?'~dead|심정지 환자의 자세를 바꾸느라 압박이 늦어짐':null], ask:'choice', choices:[['sit','앉은 자세(상체 90°)','호흡곤란, 의식 명료'],['fowler','반좌위(45°)','호흡곤란·가슴통증, 혈압 유지'],['supine','바로 눕힘','외상, 저혈압'],['legs','다리 올림','비외상성 쇼크'],['recovery','회복자세','의식저하, 외상 없음'],['left','좌측위','임신 후기, 구토']], ind:'상태에 맞는 자세가 호흡과 혈압에 바로 영향', src:'K25', run:(p,S,par)=>{ const v=par.v||p.def.bestPos||'supine'; let side=''; p.posture=v; if (v==='sit'||v==='fowler') { const f=jolt(p,'일으켜 앉히는 순간 고개를 떨구고 숨을 멈췄습니다.'); if (f) return { msg:'상체를 세웠습니다.', side:f, next:'의식과 맥박 확인' }; } if ((v==='sit'||v==='fowler')&&(p.vasoNow>.35||p.lossNow>.18)) { side='쇼크 환자를 앉히면 혈압이 더 떨어집니다.'; err('crit','쇼크 환자를 앉힘',side,p); } if (S.sc.csp&&v!=='supine'&&!p.dev.collar) { side='척추 움직임 제한 없이 자세를 바꿨습니다.'; err('warn','척추 보호 없이 체위 변경',side,p); } if (v==='supine'&&p.spasmNow>.35&&p.v.gcs>9) side='누우면 숨쉬기가 더 힘들어집니다.'; return { msg:{sit:'앉은 자세로 바꿨습니다.',fowler:'상체를 45도 올렸습니다.',supine:'바로 눕혔습니다.',legs:'바로 눕히고 다리를 올렸습니다.',recovery:'회복자세로 돌려 눕혔습니다.',left:'왼쪽으로 돌려 눕혔습니다.'}[v], side, next:'자세 변경 후 호흡·혈압 재확인', re:side?(level(p)==='A'||level(p)==='C'?(v==='supine'?'안 돼… 누우면 숨 못 쉬어요!':'어… 앞이 깜깜해져요…'):undefined):undefined }; }, re:{ A:'이 자세가 좀 낫네요.', C:'*자세를 바꾸자 숨을 길게 내쉰다.' } });
A('o2','airway','산소 투여','비강캐뉼라 · 단순마스크 · 비재호흡마스크',9,{ need:[gBr, p=>p.dev.bvm?'BVM으로 환기 중입니다.':null], ask:'o2', ind:'저산소증(대략 SpO₂ 94% 미만), 호흡곤란, 쇼크', ci:'저산소증이 없는 가슴통증·뇌졸중에 일상적 고유량 투여는 이득이 뚜렷하지 않음', src:'L14', run:(p,S,par)=>{ const o=par.type?par:{type:'nrb',flow:15}; p.dev.o2=o; const nm={nc:'비강캐뉼라',mask:'단순마스크',nrb:'비재호흡마스크'}[o.type]; let side=''; if (o.type==='nrb'&&o.flow<10) { side='유량이 부족해 저장낭이 찌그러집니다. 10~15 L/분이 필요합니다.'; err('tech','비재호흡마스크 유량 부족',side,p); } if (o.type==='nc'&&o.flow>6) { side='비강캐뉼라는 보통 1~6 L/분입니다.'; err('tech','비강캐뉼라 유량 과다',side,p); } if (o.type==='mask'&&o.flow<5) { side='단순마스크 5 L/분 미만은 내쉰 공기를 다시 마실 수 있습니다.'; err('tech','단순마스크 유량 부족',side,p); } if (p.ventNow<.35) side='호흡 자체가 부족합니다. 산소만으로는 해결되지 않습니다.'; return { msg:`${nm} ${o.flow} L/분 투여를 시작했습니다.`, side, next:'1~2분 뒤 SpO₂와 호흡 노력 재평가' }; }, re:{ A:'바람이 나오네요… 조금 시원해요.', C:'답답해… 이거 벗을래요…', P:'*마스크에 김이 서린다.', U:'*마스크 안쪽 김서림이 약하다.' } });
A('bvm','airway','BVM 환기','산소 15 L/분 · 양손 밀착',6,{ neo:true, hold:'bvm', need:[(p,S)=>p.neo?null:gAir(p,S), p=>p.dev.bvm?'이미 환기 중입니다.':null, p=>p.neo?(p.v.hr<100||p.v.rr<20?null:'~ind|잘 우는 아기에게 마스크를 대자 얼굴을 찡그리며 더 크게 웁니다. 환기가 필요한 상태가 아닙니다.'):p.ar||p.v.rr<10||p.v.gcs<9||p.ventNow<.5?null:'~harm|스스로 잘 쉬는 환자와 박자가 엇갈려 공기가 위로 들어갔습니다. 환자가 마스크를 밀쳐내며 구역질합니다.'], ask:'choice', choices:[['10','6초마다 1회(분당 10회)','가슴이 올라올 만큼만'],['20','3초마다 1회(분당 20회)','소아 맥박 있는 호흡부전'],['30','2초마다 1회(분당 30회)','빠르게']], ind:'무호흡, 느리고 얕은 호흡, 지친 호흡부전, 심정지', src:'K25', run:(p,S,par,x)=>{ let r=+(par.v||(p.neo?40:p.age<12?20:10)); if (p.neo) r=40; const over=!p.neo&&(p.age>=12&&r>12||r>25); if (over) err('warn','과환기','분당 횟수가 많으면 흉강내압이 올라 심박출이 줄고 위팽창·구토가 생깁니다.',p); const two=x.id!=='me'; p.dev.manual=S.t; p.dev.bvm={ rate:r, o2:true, q:over?.75:.95 }; p.dev.o2=null; if (x.id!=='me') S.actors[x.id].hold={ k:'bvm', p:p.i, t:0 }; p.bvmBy=x.id; const pat=airwayPatency(p); return { msg:pat<.3?'백이 뻑뻑하고 가슴이 올라오지 않습니다.':'가슴이 부드럽게 올라옵니다.', side:pat<.3?'기도 폐쇄를 확인하세요. 다시 기도를 열고 이물을 찾으세요.':over?'너무 빠릅니다.':'', next:'가슴 올라옴, SpO₂, EtCO₂ 확인', re:p.neo?'*가슴이 작게 오르내리기 시작한다.':undefined }; }, re:{ C:'*마스크를 밀어내다가 환기에 맞춰 숨을 쉰다.', P:'*환기에 맞춰 가슴이 오르내린다.', U:'*가슴이 수동적으로 오르내린다.' }, arRe:'*압박 사이로 가슴이 올라온다.' });
A('bvm_stop','airway','환기 중단','자발호흡 확인 후',3,{ neo:true, crew:false, need:[p=>p.dev.bvm?null:'환기 중이 아닙니다.'], ind:'자발호흡이 충분할 때', run:(p,S)=>{ if (S.actors[p.bvmBy]&&S.actors[p.bvmBy].hold) S.actors[p.bvmBy].hold=null; p.dev.bvm=null; const bad=!p.neo&&(p.ar||p.v.rr<9||p.c.drive<.6); return { msg:'환기를 멈췄습니다.', side:bad?'자발호흡이 충분하지 않습니다.':'', next:'산소 투여로 전환', re:'' }; } });
A('sga','airway','성문외기도기 (i-gel·LMA)','심폐소생술 시 전문기도 유지',28,{ lv:1, mc:'adv', need:[gAir, p=>p.ar?null:p.arHist&&p.v.gcs<6?'~free|':'~gag|맥박이 있는 환자에게 전문기도기를 밀어 넣었습니다. 심하게 구역질하며 토했고 산소포화도가 떨어집니다.', p=>p.dev.sga||p.dev.ett?'이미 전문기도기가 있습니다.':null], ind:'심정지 환자의 기도 유지. 압박 중단을 최소화', src:'L14', ask:'steps', steps:[{ q:'크기 선택 기준은?', o:[['환자 체중',1],['환자 키만',0,'제품은 주로 체중을 기준으로 크기를 표시합니다.']] },{ q:'삽입 직후 위치 확인은?', o:[['가슴 올라옴·청진·EtCO₂ 파형',1],['SpO₂만 본다',0,'SpO₂는 늦게 변해 위치 확인에 적합하지 않습니다.']] }], run:(p,S)=>{ if (p.c.fb>.3) return { ok:false, msg:'이물 때문에 환기가 되지 않습니다. 제거 후 다시 시도하세요.' }; p.dev.sga=true; p.dev.opa=false; return { msg:'한 번에 삽입했습니다. EtCO₂ 파형이 나옵니다.', next:'6초마다 1회 환기, 압박은 중단 없이' }; }, arRe:'*가슴이 양쪽 고르게 올라온다.' });
A('ett','airway','기관내삽관','시도 10초 이내 중단',45,{ lv:1, mc:'adv', need:[gAir, p=>p.ar?null:p.arHist&&p.v.gcs<6?'~free|':'~gag|맥박이 있는 환자에게 전문기도기를 밀어 넣었습니다. 심하게 구역질하며 토했고 산소포화도가 떨어집니다.', p=>p.dev.ett?'이미 삽관했습니다.':null], ind:'성문외기도기로 환기가 어렵고 숙련자가 있을 때', src:'L14', ask:'steps', steps:[{ q:'시도 전 준비는?', o:[['BVM 환기·흡인기·EtCO₂ 준비',1],['바로 후두경 삽입',0,'실패 대비와 산소화가 먼저입니다.']] },{ q:'성인에서 튜브 위치 확인의 핵심은?', o:[['지속적인 EtCO₂ 파형',1],['튜브 김서림',0,'식도삽관에서도 보일 수 있습니다.']] }], run:(p,S)=>{ const w=slip(p,'ett'); if (w) { if (p.ar) p.ar.cyc*=.8; return { ok:false, msg:`${w.why} 성대를 지나지 못해 바로 빼고 다시 환기했습니다.`, next:w.tip }; } if (S.rng()<.25&&!p.ettTry) { p.ettTry=1; if (p.ar) p.ar.cyc*=.7; return { ok:false, msg:'성대가 보이지 않아 시도를 중단했습니다.', side:'압박이 끊긴 시간이 늘었습니다. 성문외기도기를 고려하세요.' }; } p.dev.ett=true; p.dev.sga=false; p.dev.opa=false; return { msg:'성대 통과를 확인했고 EtCO₂ 파형이 유지됩니다.', next:'튜브 고정, 6초마다 1회 환기' }; } });
A('vent','airway','이동식 인공호흡기','호흡의 유지',25,{ lv:1, mc:'vent', need:[gAir, p=>p.dev.sga||p.dev.ett?null:'전문기도기가 있어야 연결할 수 있습니다.', p=>p.dev.vent?'이미 연결했습니다.':null, p=>p.ar?'~ind|압박할 때마다 압력 경보가 울려 환기가 되지 않습니다. BVM으로 되돌렸습니다.':null], ind:'자발순환 회복 후 환기 유지', src:'L14', run:(p,S)=>{ if (S.actors[p.bvmBy]&&S.actors[p.bvmBy].hold) S.actors[p.bvmBy].hold=null; p.dev.bvm=null; p.dev.vent=true; return { msg:'분당 12회로 연결했습니다. 산소를 연결하고 경보를 확인했습니다.', next:'EtCO₂ 35~45, SpO₂ 확인' }; } });
A('seal','airway','흉부 밀봉 드레싱','개방성 흉부 손상 · 배출구형',12,{ need:[gBr, p=>p.find.sucking||p.find.chestwound?null:'~ind|붙일 상처를 찾지 못했습니다. 드레싱 한 장과 시간을 썼습니다.', gExpose, p=>p.dev.seal?'이미 부착했습니다.':null], ind:'숨 쉴 때 공기가 드나드는 가슴 상처', ci:'부착 후 호흡이 나빠지면 긴장성 기흉 의심', src:'L14', run:(p,S)=>{ p.dev.seal=S.t; return { msg:'날숨에 맞춰 밀봉 드레싱을 붙였습니다. 공기 새는 소리가 멈췄습니다.', next:'호흡 악화 시 드레싱을 들어 공기 배출' }; }, re:{ A:'윽! …숨이 조금 들어와요.', C:'아악… 하아…' }, anim:'flinch' });
A('burp','airway','밀봉 드레싱 공기 배출','가장자리를 들어 압력 해소',6,{ need:[p=>p.dev.seal?null:'밀봉 드레싱이 없습니다.', gAlive], ind:'드레싱 부착 뒤 호흡곤란·저혈압 악화', run:(p,S)=>{ const had=p.c.tptx>.2; p.c.tptx=had?.08:p.c.tptx; p.burpT=S.t; return { msg:had?'공기가 쉬익 빠져나오고 호흡이 편해집니다.':'빠져나오는 공기가 거의 없습니다.', next:'호흡음·혈압 재평가' }; }, re:{ A:'하아… 이제 좀 쉬어져요…', C:'*숨이 깊어지고 찡그린 얼굴이 풀린다.' } });

/* ---------- 순환·소생 ---------- */
A('cpr','circ','가슴압박 시작','5 cm · 분당 100~120회 · 완전 이완',3,{ force:true, need:[gArrest, (p,S,x)=>{ const c=cprActor(p); return c&&(c.id===x||c.hold.t<20)?`${c.id==='me'?'내가':c.name+'이'} 압박을 막 시작했거나 계속하고 있습니다.`:null; }], ask:'cpr', ind:'무반응·무호흡(비정상 호흡)·무맥', src:'K25', run:(p,S,par,x)=>{ if (!p.ar) { p.c.pain=Math.min(10,p.c.pain+4); err('crit','맥박이 있는 환자에게 가슴압박','무반응, 비정상 호흡, 무맥을 10초 안에 확인한 뒤 압박합니다.',p); return { ok:false, msg:'환자가 비명을 지르며 손을 밀쳐냈습니다. 가슴뼈 부위를 아파합니다. 맥박이 뛰고 있습니다.', re:avpu(p)==='A'||avpu(p)==='V'?'악! 뭐 하는 거예요! 저 살아 있어요!':'*압박에 얼굴을 일그러뜨리며 팔을 휘젓는다.', anim:'flinch' }; } if (!p.ar.seen) declareArrest(p,x.name); { const o=cprActor(p); startCpr(p, x.id, par.q||1); if (o) return { msg:`${o.name}에게서 압박을 이어받았습니다. 중단은 10초 이내였습니다.`, next:'2분 뒤 다시 교대' }; } return { msg:'가슴압박을 시작했습니다. 2분마다 교대하세요.', next:'자동심장충격기, 환기' }; }, arRe:'*압박에 맞춰 몸이 흔들린다.' });
A('cpr_stop','circ','내 압박을 동료에게 교대','중단 10초 이내',2,{ crew:false, need:[(p,S)=>S.actors.me.hold&&S.actors.me.hold.k==='cpr'?null:'내가 압박 중이 아닙니다.'], ind:'피로로 압박 깊이가 떨어지기 전', run:(p,S)=>{ const o=['kim','park'].find(k=>!actorBusy(k)); S.actors.me.hold=null; if (o&&p.ar) startCpr(p,o,1); return { msg:o?`${S.actors[o].name}이 이어받았습니다.`:'교대할 동료가 없어 압박이 멈췄습니다!', re:'' }; } });
A('aed','circ','자동심장충격기 패드 부착','오른쪽 빗장뼈 아래 · 왼쪽 겨드랑이선',12,{ need:[gArrest, p=>p.dev.aed?'이미 부착했습니다.':null], ask:'steps', steps:[{ q:'패드 부착 위치는?', o:[['오른쪽 빗장뼈 아래와 왼쪽 젖꼭지 옆 겨드랑이선',1],['가슴 가운데에 나란히',0,'전류가 심장을 충분히 통과하지 못합니다.']] },{ q:'가슴이 젖어 있다면?', o:[['물기를 닦고 압박을 이어가며 부착',1],['그대로 부착',0,'접촉 불량과 전류 누출 위험이 있습니다.']] }], ind:'심정지 확인 즉시', src:'L14', run:(p,S)=>{ p.clothed=false; p.dev.aed=S.t; if (!p.ar) return { msg:'맥박이 있는 환자에게 패드를 붙였습니다. 기계가 분석을 기다립니다.', re:'이거 전기 오는 거 아니에요? 저 괜찮은데…' }; if (!p.ar.seen) declareArrest(p,'나'); p.ar.aedAt=S.t; return { msg:'압박을 멈추지 않고 패드를 붙였습니다.', next:'리듬 분석' }; }, arRe:'' });
A('analyze','circ','리듬 분석 · 제세동','모두 물러나세요',8,{ force:true, need:[p=>p.ar||p.dev.aed?null:'심정지 환자가 아닙니다.', p=>p.dev.aed?null:'패드를 먼저 부착하세요.', (p,S)=>S.gear&&S.gear.off?'기계가 꺼졌습니다. 배터리부터 바꿔야 합니다.':null, p=>p.ar&&p.ar.analyzed&&S.t-p.ar.analyzed<100?'~wait|2분 주기를 채우지 않고 리듬을 다시 분석해 압박이 끊김':null], ask:'clear', ind:'2분마다. 분석과 충전 외 압박 중단 최소화', src:'K25', run:(p,S)=>{ if (!p.ar) return { msg:'맥박이 있습니다. 충격이 필요하지 않습니다.', re:'' }; const a=p.ar, sh=a.rhythm==='VF'; if (sh) { a.shocks++; if (a.shocks===1) a.shockAt=S.t; UI.anim(p,'shock'); log('act',`제세동 ${a.shocks}회`,p); } if (tryRosc(p,sh)) return { msg:sh?'충격 후 맥박이 돌아왔습니다!':'리듬 확인 중 맥박이 촉지됩니다!', re:'*가슴이 스스로 한 번 크게 오르내린다.', next:'ROSC 후 처치' }; return { msg:sh?`충격 ${a.shocks}회 시행. 즉시 압박을 다시 시작했습니다.`:'제세동이 필요하지 않은 리듬입니다. 압박을 계속합니다.', next:'2분간 압박, 정맥로, 가역적 원인 확인' }; }, arRe:'*전기충격에 몸이 튀어 오른다.' });
A('press','circ','직접 압박 지혈','거즈로 강하게 지속 압박',10,{ need:[gScene, p=>p.def.bleedText?null:'~ind|눌러 막을 외부출혈이 없습니다. 환자가 "거기 왜 누르세요?"라고 묻습니다.', p=>p.dev.tq&&p.c.bleedExt<20?'지혈대로 출혈이 조절되고 있습니다.':null], ind:'외부출혈의 첫 처치', src:'L14', run:(p,S)=>{ p.dev.press=S.t; const f=p.def.arterial?.45:.08; p.c.bleedExt*=p.pressed?1:f; p.pressed=true; return { msg:p.def.arterial?'거즈가 금방 젖습니다. 출혈이 줄었지만 계속됩니다.':'출혈이 멈췄습니다.', next:p.def.arterial?'즉시 지혈대':'압박붕대 고정' }; }, re:{ A:'아아악! 아파요, 아파!', C:'으윽… 그만…', P:'*압박에 다리를 움츠리며 신음한다.' }, anim:'flinch' });
A('tq','circ','지혈대(토니켓) 적용','상처 위 5~7 cm · 시각 기록',22,{ need:[gScene, p=>p.def.limbBleed?null:'~harm|출혈이 없는 다리를 지혈대로 조였습니다. 환자가 비명을 질러 풀었습니다.', p=>p.dev.tq?'이미 적용했습니다.':null], ask:'steps', steps:[{ q:'어디에 감나요?', o:[['상처 위쪽 5~7 cm, 관절을 피해서',1],['상처 바로 위',0,'상처와 너무 가까우면 혈관이 빠져나갈 수 있습니다.'],['무릎 관절 위',0,'관절에서는 혈관이 충분히 눌리지 않습니다.']] },{ q:'언제까지 조이나요?', o:[['출혈이 멈추고 원위부 맥박이 사라질 때까지',1],['환자가 아파할 때까지',0,'불충분하게 조이면 정맥만 막혀 출혈이 늘 수 있습니다.']] },{ q:'적용 후에는?', o:[['적용 시각을 기록하고 덮지 않는다',1],['10분마다 풀어 준다',0,'현장에서 반복해서 풀면 출혈과 쇼크가 악화됩니다.']] }], ind:'직접압박으로 조절되지 않는 팔다리 대량출혈, 절단', src:'L14', run:(p,S)=>{ p.find.bleed=p.find.bleed||S.t; p.dev.tq=S.t; p.done.tqFirst=p.done.tqFirst||S.t; p.c.pain=Math.min(10,p.c.pain+1.5); if (p.def.tq2&&!p.dev.tq2) { p.c.bleedExt=55; return { msg:`지혈대를 조였지만 거즈 밑으로 피가 계속 스며 나옵니다. 적용 시각 ${mmss(S.t)}.`, next:'더 조이거나 바로 옆에 두 번째 지혈대' }; } p.c.bleedExt=0; return { msg:`출혈이 멈췄습니다. 적용 시각 ${mmss(S.t)}을 기록했습니다.`, next:'재출혈, 쇼크 징후 확인. 임의로 풀지 않음' }; }, re:{ A:'아아악! 너무 조여요! 터질 것 같아요!', C:'으아악… 풀어줘…', P:'*몸을 비틀며 크게 신음한다.' }, anim:'flinch' });
A('tq2','circ','두 번째 지혈대','첫 지혈대 바로 옆에 나란히',18,{ need:[p=>p.dev.tq?null:'첫 지혈대가 아직 없습니다.', p=>p.dev.tq2?'이미 두 개를 적용했습니다.':null, p=>p.c.bleedExt>5?null:'~ind|첫 지혈대로 이미 멎은 상태입니다. 통증만 늘어 풀었습니다.'], ind:'첫 지혈대를 충분히 조여도 출혈이 계속될 때', src:'TCCC', run:(p,S)=>{ p.dev.tq2=S.t; p.c.bleedExt=0; return { msg:'두 개를 나란히 조이자 출혈이 멎었고 원위부 맥박이 사라졌습니다.', next:'적용 시각 기록, 재출혈 확인' }; }, re:{ A:'으아악! 또요?!', C:'그만… 그만…', P:'*이를 악물고 신음한다.' }, anim:'flinch' });
A('pack','circ','상처 패킹 · 지혈거즈','깊숙이 채우고 3분 이상 직접압박',180,{ need:[gScene, p=>p.def.junc?null:'~ind|거즈를 채워 넣을 깊은 상처가 아닙니다.', p=>p.dev.pack?'이미 거즈를 채워 넣었습니다.':null], ask:'steps', steps:[{ q:'거즈를 어떻게 넣나요?', o:[['상처 가장 깊은 곳, 피가 나오는 지점까지 빈틈없이',1],['상처 겉에 덮기만',0,'피가 나오는 혈관이 눌리지 않아 거즈 밑으로 계속 샙니다.']] },{ q:'채운 다음에는?', o:[['3분 이상 체중을 실어 직접압박',1],['10초마다 들춰서 확인',0,'들출 때마다 생기던 혈전이 떨어져 다시 피가 납니다.']] }], ind:'지혈대를 감을 수 없는 사타구니·겨드랑이·목 밑 출혈', src:'TCCC', run:(p,S)=>{ p.dev.pack=S.t; p.find.bleed=p.find.bleed||S.t; p.c.bleedJ=0; p.c.bleedExt=p.dev.tq||!p.def.limbBleed?0:p.c.bleedExt; return { msg:'거즈를 깊이 채우고 3분간 눌렀습니다. 배어 나오던 피가 멈췄습니다.', next:'압박붕대로 고정, 옮긴 뒤 다시 확인' }; }, re:{ A:'아아악!! 거기, 거기 그만!!', C:'으아… 으…', P:'*몸을 활처럼 휘며 신음한다.' }, anim:'flinch' });
A('tqcheck','circ','지혈 재확인 · 시각 표시','출혈, 원위부 맥박, 적용 시각',10,{ need:[p=>p.dev.tq||p.dev.pack?null:'확인할 지혈대나 패킹이 없습니다.'], ind:'환자를 옮길 때마다, 재평가 때마다. 2시간이 넘지 않게 병원에 시각을 전달', src:'TCCC', run:(p,S)=>{ p.find.tqtime=S.t; return { msg:p.c.bleedExt>20?'거즈가 다시 젖고 있습니다. 지혈이 충분하지 않습니다.':'출혈 없음, 원위부 맥박 없음. '+(p.dev.tq?'지혈대에 '+mmss(p.dev.tq)+' 적용이라고 적었습니다.':'패킹 상태를 기록했습니다.'), next:p.c.bleedExt>20?'더 조이거나 두 번째 지혈대':'다음 이동 뒤 다시 확인' }; }, re:{ A:'언제까지 이러고 있어야 해요…', C:'*다리를 내려다본다.' } });
A('legs_garment','circ','쇼크방지용 하의','별표 14에 있는 2급 업무',20,{ need:[gCi], ind:'골반·다리 손상에 동반된 쇼크. 별표 14에 있는 업무이나 최근에는 거의 쓰지 않아 적응증과 효과는 검토 필요', ci:'가슴 손상, 폐부종 등', src:'L14', run:(p,S)=>{ if (p.dev.mast) return { ok:false, msg:'이미 입혀 놓았습니다.' }; p.dev.mast=S.t; const bad=p.c.otx>.1||p.c.tptx>.1||p.c.lung>.3; p.fx.push({ k:'sbp', a:p.lossNow>.1||p.vasoNow>.2?7:2, t:S.t, on:10, pk:60, end:3600 }); if (bad) { p.c.tptx=Math.min(.95,p.c.tptx+.15); p.c.fatigue=Math.min(.75,p.c.fatigue+.15); err('crit','가슴 손상·폐부종 환자에게 쇼크방지용 하의','호흡부담과 흉강내 출혈을 악화시킬 수 있어 피합니다.',p); return { msg:'하의를 부풀리자 숨이 더 가빠졌습니다.', side:'호흡이 나빠졌습니다. 가슴 손상에서는 피하는 장비입니다.' }; } return { msg:'다리와 골반을 감싸 부풀렸습니다. 혈압이 소폭 올랐습니다.', next:'호흡과 혈압 재평가. 병원 도착 전에 갑자기 풀지 않음' }; }, re:{ A:'다리가 꽉 조이네요.', C:'*다리를 움직이려다 멈춘다.' } });
A('iv','circ','정맥로 확보','상지 말초 · 18~20G',55,{ lv:1, mc:'iv', need:[gAvpu, p=>p.dev.iv?'이미 정맥로가 있습니다.':null], ask:'steps', steps:[{ q:'천자 부위는?', o:[['손상 없는 팔의 굵고 곧은 정맥',1],['손상된 팔·마비된 팔',0,'순환과 감각이 떨어져 일혈을 놓칠 수 있습니다.']] },{ q:'카테터 굵기는?', o:[['18~20G (성인 약물·수액)',1],['26G',0,'쇼크·소생 상황에서 유량이 부족합니다.']] },{ q:'혈액이 역류한 다음은?', o:[['조금 더 전진 후 카테터만 밀어 넣기',1],['바늘째 끝까지 밀기',0,'혈관을 관통합니다.']] },{ q:'확보 후 확인은?', o:[['토니켓을 풀고 부종·통증 없이 주입되는지',1],['바로 약물 투여',0,'일혈 확인 전 투여는 위험합니다.']] }], ind:'약물·수액 경로. 외상에서는 이송 중 시행을 우선 고려', ci:'이송 지연', src:'L14', run:(p,S)=>{ const w=slip(p,'iv'); if (w) { p.c.pain=Math.min(10,p.c.pain+.4); return { ok:false, msg:`${w.why} 정맥을 놓쳤습니다.`, next:w.tip }; } const hard=p.v.sbp<72&&!p.ar; if (hard&&S.rng()<.5&&!p.ivFail) { p.ivFail=1; return { ok:false, msg:'정맥이 납작해 실패했습니다. 다른 부위로 다시 시도하세요.', side:'시도 때문에 이송을 늦추지 마세요.' }; } p.dev.iv=S.t; if (!S.trans&&S.sc.trauma&&p.lossNow>.15) { p.ivScene=true; } return { msg:'18G로 왼팔 정맥로를 확보했습니다. 부종 없이 잘 들어갑니다.', next:'지시받은 수액·약물 투여' }; }, re:{ A:'주사… 싫은데. 아야!', C:'아! 뭐예요, 찌르지 마요!', P:'*팔을 빼려 한다.' }, anim:'flinch' });
A('blood','circ','정맥혈 채혈','정맥로 확보 시 함께',12,{ lv:1, need:[p=>p.dev.iv?null:'정맥로가 필요합니다.', p=>p.dev.blood?'이미 채혈했습니다.':null, (p,S)=>S.sc.trauma&&!S.trans&&p.lossNow>.15?'~skip|출혈성 쇼크 환자의 출발을 늦추며 현장에서 채혈':null], badRun:()=>'이름 없는 검체가 되었습니다. 병원에서 다시 채혈해야 합니다.', ask:'steps', steps:[{ q:'채혈 직후 할 일은?', o:[['환자 이름과 채혈 시각을 바로 적기',1],['병원에서 한꺼번에 적기',0,'검체가 바뀌면 잘못된 수혈로 이어질 수 있습니다.']] }], ind:'정맥로 확보 시 병원 검사용 검체 준비', src:'L14', run:(p,S)=>{ p.dev.blood=S.t; return { msg:'검체 용기에 채혈하고 이름과 시각을 적었습니다.', next:'인계할 때 함께 전달' }; }, re:{ A:'피도 뽑는 거예요?' } });
A('fluid','circ','수액 투여 (생리식염수)','용량 직접 입력',12,{ lv:1, mc:'fluid', need:[p=>p.dev.iv?null:'정맥로가 필요합니다.', p=>p.dev.bag?'이미 주입 중입니다.':null], ask:'dose', dose:{ u:'mL', q:'1회 투여량을 입력하세요', ok:p=>p.age<12?[p.wt*8,p.wt*21]:[200,500], max:p=>p.age<12?p.wt*20:1000, tip:p=>p.age<12?'소아: 체중당 10~20 mL/kg씩 재평가':'성인: 250~500 mL씩 나누어 재평가' }, ind:'쇼크', ci:'폐부종 소견, 조절되지 않은 출혈에서 과량 투여', src:'L14', run:(p,S,par)=>{ let ml=par.v||250; if (gearOn()) { if (S.gear.ml<50) return { ok:false, msg:'남은 수액이 없습니다. 점검에서 수액을 더 꺼내야 합니다.', re:'' }; ml=Math.min(ml,S.gear.ml); S.gear.ml-=ml; } p.dev.bag={ ml, left:ml, rate:S.trap&&S.trap.on?150:60 }; p.meds.push({ n:'생리식염수', d:ml+' mL', r:'IV', t:S.t }); let side=''; if (p.c.lung>.45) { p.c.lung=Math.min(.95,p.c.lung+.12); side='수포음이 늘어납니다. 폐부종 악화를 의심하세요.'; } if (p.c.bleedInt>40&&ml>500) { p.c.bleedInt*=1.25; side='지혈되지 않은 출혈에 과량 수액은 출혈을 늘릴 수 있습니다.'; } return { msg:`${ml} mL 주입을 시작했습니다.`, side, next:'250 mL마다 혈압·호흡음 재평가' }; }, re:{ A:'팔이 차가워지네요.' } });

/* ---------- 외상·고정 ---------- */
A('collar','trauma','경추보호대','크기 측정 후 적용',14,{ need:[gAvpu, p=>p.dev.cman||!S.sc.csp?null:'~cs|도수 고정 없이 경추보호대를 끼움', p=>p.dev.collar?'이미 적용했습니다.':null], ind:'척추 손상 의심. 도수 고정을 유지하며 적용', src:'L14',  run:(p,S)=>{ p.dev.collar=S.t; return { msg:'도수 고정을 유지한 채 맞는 크기로 적용했습니다.', next:'척추 움직임 제한 완료까지 머리 지지' }; }, re:{ A:'목이 답답해요.', C:'이거 빼줘요…' } });
A('board','trauma','척추 움직임 제한','통나무 굴리기 · 들것 고정',32,{ scene:true, need:[gAvpu, p=>p.dev.collar?null:'~cs|경추보호대 없이 환자를 굴림', p=>p.dev.board?'이미 고정했습니다.':null], ind:'기전과 신경학적 소견으로 척추 손상이 의심될 때', src:'L14', run:(p,S)=>{ p.dev.board=S.t; p.posture='supine'; p.find.ex_back=S.t; return { msg:'한 축으로 굴려 등을 확인하고 전신을 고정했습니다. '+(p.def.back||'등에 추가 손상은 없습니다.'), next:'고정 후 팔다리 감각·운동 재확인' }; }, re:{ A:'천천히요… 아, 허리.', C:'어디 가는 거예요…' } });
A('binder','trauma','골반 고정대','대전자부 높이',18,{ need:[gAvpu, p=>p.find.pelvis?null:'~ind|골반 손상 소견 없이 고정대를 조였습니다. 환자가 불편해해 풀었습니다.', p=>p.dev.binder?'이미 적용했습니다.':null], ask:'steps', steps:[{ q:'어느 높이에 감나요?', o:[['대퇴골 큰돌기(대전자) 높이',1],['배꼽 높이',0,'골반을 모아 주지 못합니다.'],['엉덩뼈능선 위',0,'너무 높아 골반이 벌어질 수 있습니다.']] }], ind:'골반 불안정·통증과 쇼크', src:'L14', run:(p,S)=>{ p.dev.binder=S.t; p.c.bleedInt*=.45; return { msg:'대전자부에 맞춰 조였습니다.', next:'골반을 다시 흔들어 보지 않음. 혈압 재평가' }; }, re:{ A:'으으… 골반이 부서질 것 같아요.', C:'*허리를 비틀며 신음한다.' }, anim:'flinch' });
A('splint','trauma','부목 고정','위아래 관절 포함',24,{ need:[gAvpu, p=>p.find.fx?null:'~ind|고정할 부위를 찾지 못했습니다. 부목을 펼쳤다가 다시 접었습니다.', p=>p.splinted?'이미 고정했습니다.':null], ask:'steps', steps:[{ q:'부목 전에 할 일은?', o:[['원위부 맥박·감각·운동 확인',1],['뼈를 맞춰 밀어 넣기',0,'추가 손상을 일으킬 수 있습니다.']] },{ q:'고정 범위는?', o:[['골절 부위의 위·아래 관절 포함',1],['아픈 부위만',0,'움직임을 막지 못합니다.']] }], ind:'골절·탈구 의심', src:'L14', run:(p,S)=>{ p.splinted=S.t; return { msg:'위아래 관절을 포함해 고정했고 원위부 맥박이 유지됩니다.', next:'CMS 재확인' }; }, re:{ A:'아악! …후, 고정하니까 좀 낫네요.', C:'으윽, 만지지 마…' }, anim:'flinch' });
A('dress','trauma','상처 드레싱','멸균거즈 · 압박붕대',14,{ need:[gAvpu, p=>p.def.wound?null:'~ind|덮을 상처가 없습니다. 거즈만 썼습니다.', p=>p.dev.dress?'이미 드레싱했습니다.':null], ind:'오염 방지와 지혈 유지', src:'L14', run:(p,S)=>{ p.dev.dress=S.t; return { msg:'멸균거즈로 덮고 붕대로 고정했습니다.', next:'젖어 나오는지 확인' }; }, re:{ A:'따가워요…', C:'*손을 뻗어 붕대를 만지려 한다.' } });
A('amput','trauma','절단부 보존','멸균거즈 · 밀봉 · 얼음물에 간접 냉각',18,{ need:[gScene, p=>p.def.amp?null:'절단된 조직이 없습니다.', p=>p.dev.amp?'이미 처리했습니다.':null], ask:'steps', steps:[{ q:'보존 방법은?', o:[['생리식염수 적신 거즈로 싸고 비닐 밀봉 후 얼음물 위',1],['얼음에 직접 넣기',0,'동상으로 조직이 손상됩니다.'],['소독약에 담그기',0,'조직이 손상됩니다.']] }], ind:'재접합 가능성 유지. 환자 처치보다 우선하지 않음', run:(p,S)=>{ p.dev.amp=S.t; return { msg:'이름·시각을 적어 환자와 함께 이송하도록 준비했습니다.' }; }, re:{ A:'다시… 붙일 수 있는 거죠? 네?', C:'내… 내 거… 어디 있어…' } });
A('warm','trauma','보온','담요 · 구급차 난방',7,{ neo:true, need:[(p,S)=>p.neo?null:gAvpu(p,S), p=>p.dev.blanket?'이미 보온 중입니다.':null], ind:'쇼크·외상·노출 환자의 저체온 예방', src:'EDU', run:(p,S)=>{ if (p.v.temp>38.5) return { ok:false, msg:'고열 환자입니다. 담요를 덮지 않습니다.' }; p.dev.blanket=S.t; if (soaked(p)) return { msg:'젖은 옷 위로 담요를 덮었습니다.', side:'옷이 물을 머금고 있어 몸이 계속 식습니다. 젖은 옷부터 벗겨야 합니다.', next:'노출, 물기 닦기' }; if (coldCase(p)&&!p.neo) return { msg:'마른 담요로 감싸고 겨드랑이와 가슴에 온열 팩을 댔습니다. 팔다리는 문지르지 않았습니다.', re:undefined, next:'체온 다시 재기' }; return { msg:'젖은 부위를 닦고 담요로 덮었습니다.', re:p.neo?'*몸을 웅크리며 울음소리가 커진다.':undefined }; }, re:{ A:'따뜻해요… 감사합니다.', C:'*떨림이 조금 줄어든다.' } });
A('cool','trauma','체온 낮추기','옷 가볍게 · 미온수',12,{ need:[gAvpu, p=>p.m.temp&&+p.m.temp.v>=38?null:'~ind|열이 나지 않는 환자입니다. 옷을 걷자 "추워요"라며 몸을 떱니다.'], ind:'발열로 불편할 때. 떨림을 일으키는 냉수·알코올은 사용하지 않음', src:'EDU', run:(p,S)=>{ p.clothed=false; p.c.temp=Math.max(37.6,p.c.temp-.3); return { msg:'겉옷을 벗기고 편안하게 했습니다.' }; }, re:{ A:'시원해…', C:'*칭얼거린다.' } });
A('safe_sz','trauma','경련 보호','주변 정리 · 머리 보호 · 억제하지 않기',5,{ need:[gAvpu, p=>p.c.seiz?null:'~ind|지금은 경련하지 않습니다. 주변 물건만 치웠습니다.'], badRun:(p,S)=>{ p.c.secret=Math.max(p.c.secret,.4); return '환자가 다쳤습니다. 입안에 피와 침이 고입니다.'; }, ask:'steps', steps:[{ q:'경련 중 해야 할 일은?', o:[['머리를 보호하고 시간을 재며 옆으로',1],['팔다리를 꽉 잡기',0,'골절·탈구를 일으킬 수 있습니다.'],['입에 수저나 손가락 넣기',0,'치아 손상, 질식, 물림 위험이 있습니다.']] }], ind:'경련 중 손상 예방', run:(p,S)=>{ p.posture='recovery'; p.szSafe=S.t; return { msg:'머리를 보호하고 옆으로 눕혔습니다. 경련 시간을 재고 있습니다.', next:'기도·SpO₂ 확인, 5분 이상이면 긴급', re:'*온몸이 규칙적으로 떨리고 눈동자가 위로 돌아가 있다.' }; } });

/* ---------- 약물 ---------- */
A('medctl','meds','의료지도 요청','의사에게 보고하고 지시받기',20,{ crew:false, need:[gAvpu], ask:'medctl', ind:'1급 업무의 약물·정맥로 등 구체적 지시가 필요한 처치', src:'L42', run:(p,S,par)=>{ S.flags.medctl=S.flags.medctl||S.t; const r=par.res||[]; r.forEach(x=>{ if (x.ok) (x.k==='cord'&&S.pts[1]?S.pts[1]:p).orders[x.k]=S.t; }); if (r.some(x=>x.k==='stop'&&x.ok)) { fieldEnd(p,'call'); return { msg:'의료지도 의사가 소생술을 종료하고 사망을 확인했습니다.', re:'' }; } return { msg:r.map(x=>`${ORDERS[x.k].n}: ${x.ok?'지시':'보류'}`).join(', '), re:'', next:'지시 내용을 복창하고 시행 후 반응 보고' }; } });
const D25={ u:'mL', q:'50% 포도당 투여량을 입력하세요', ok:p=>[25,50], max:()=>50, tip:()=>'50% 포도당 50 mL = 포도당 25 g. 큰 정맥으로 천천히 투여', calc:v=>`포도당 ${(v*.5).toFixed(1)} g` };
A('dex','meds','포도당 정맥 투여','50% 포도당 · 용량 직접 입력',40,{ lv:1, mc:'dex', need:[p=>p.dev.iv?null:'정맥로가 필요합니다.', p=>p.m.glu?null:'~glu|혈당을 재지 않고 당을 투여', p=>p.done.dex===undefined?null:S.t-p.done.dex<240?'~wait|포도당 효과를 확인하기 전 재투여':!p.m.glu||p.m.glu.t<p.done.dex+180?'~wait|혈당 재측정 없이 포도당 재투여':null], ask:'dose', dose:D25, ind:'저혈당성 혼수(혈당 60 mg/dL 미만과 의식저하)', ci:'정맥로가 불확실할 때(조직괴사)', src:'NJ', run:(p,S,par)=>{ const ml=par.v||50; p.meds.push({ n:'50% 포도당', d:`${ml} mL (${ml/2} g)`, r:'IV', t:S.t }); if ((p.m.glu?p.m.glu.v:p.c.glu)>=70) err('crit','저혈당이 아닌 환자에게 포도당 투여','고혈당은 뇌손상을 악화시킬 수 있습니다.',p); p.c.gluT=p.c.glu+ml*2.6; return { msg:`${ml} mL를 천천히 투여했습니다. 주입 부위 부종은 없습니다.`, next:'5분 뒤 혈당과 의식 재평가' }; }, re:{ C:'*식은땀이 멎고 눈의 초점이 서서히 돌아온다.', P:'*눈꺼풀이 떨리며 손가락을 움직이기 시작한다.' } });
A('oralglu','meds','경구 당 섭취 돕기','주스 · 사탕 (삼킬 수 있을 때)',15,{ need:[gAvpu, p=>p.m.glu?null:'~glu|혈당을 재지 않고 당을 투여', p=>p.ar?'~dead|심정지 환자에게 경구 투여 시도':null], ind:'의식이 명료하고 삼킬 수 있는 저혈당', ci:'의식저하, 삼킴 곤란(흡인)', src:'EDU', run:(p,S)=>{ if (p.v.gcs<13.5) { p.c.secret=.6; err('crit','의식저하 환자에게 경구 투여','삼키지 못하면 흡인과 질식이 생깁니다.',p); return { ok:false, msg:'삼키지 못하고 사레가 들렸습니다. 즉시 중단했습니다.', side:'기도 확인과 흡인이 필요합니다.', re:'*주스가 입가로 흐르고 심하게 사레가 들린다.', anim:'cough' }; } p.c.gluT=(p.c.glu||100)+35; return { msg:'주스 한 컵을 천천히 마셨습니다.', next:'15분 뒤 혈당 재측정' }; }, re:{ A:'달다… 이제 좀 살 것 같네.' } });
function ntgRun(p,S,own){ const sup=p.m.sbp||{ v:p.v.sbp }; p.meds.push({ n:'니트로글리세린', d:'0.6 mg', r:'설하', t:S.t }); const rv=p.def.rv, pde=p.def.pde5; p.ntgN=(p.ntgN||0)+1; if (pde||rv||sup.v<100) { p.fx.push({ k:'sbp', a:-48, t:S.t, on:20, pk:100, end:900 }, { k:'hr', a:12, t:S.t, on:30, pk:120, end:600 }); err('crit','금기 상황의 니트로글리세린 투여',pde?'발기부전 치료제 복용 후 질산염은 심한 저혈압을 일으킵니다.':'우심실경색·저혈압에서는 전부하가 줄어 혈압이 급락합니다.',p); return { msg:'혀 밑에 투여했습니다.', side:'혈압이 급격히 떨어질 수 있습니다.', next:'즉시 혈압 재측정', re:'어… 갑자기 어지럽고… 눈앞이 하얘져요…' }; } p.fx.push({ k:'sbp', a:-16, t:S.t, on:30, pk:150, end:1200 }, { k:'pain', a:.35, t:S.t, on:40, pk:180, end:1500 }); return { msg:'혀 밑에 0.6 mg을 투여했습니다.', next:'5분 뒤 통증·혈압 재평가' }; }
const gNtg=[gAvpu, gAlive, p=>p.m.sbp?null:'~bp|혈압을 재지 않고 니트로글리세린 투여', p=>p.known.pde5?null:'~pde|발기부전 치료제 복용을 묻지 않고 질산염 투여', p=>p.ntgN>=3?'~over|최대 3회를 넘겨 니트로글리세린 투여':null, p=>{ const l=p.meds.filter(m=>m.n==='니트로글리세린').pop(); return l&&S.t-l.t<300?'~over|5분 간격을 지키지 않고 니트로글리세린 재투여':null; }];
A('ntg','meds','니트로글리세린 설하','0.6 mg · 5분 간격 최대 3회',8,{ lv:1, mc:'ntg', need:gNtg, ask:'dose', dose:{ u:'mg', q:'1회 용량을 입력하세요', ok:()=>[.3,.6], max:()=>.6, step:.1, tip:()=>'설하정 1정 = 0.6 mg' }, ind:'협심증성 가슴통증', ci:'저혈압, 우심실경색 의심, 발기부전 치료제 복용, 두부외상. 허가사항에는 급성 심근경색도 금기로 기재되어 의사 판단 필요', src:'NTG', run:(p,S)=>ntgRun(p,S), re:{ A:'혀 밑이 화끈거려요. 머리도 띵하네요.' } });
A('ntgown','meds','환자 본인 니트로글리세린','환자가 휴대한 약일 때만',8,{ need:[p=>p.find.ownNtg?null:'환자가 휴대한 니트로글리세린이 확인되지 않았습니다.',...gNtg], ind:'2급 업무범위: 환자가 해당 약물을 휴대한 경우', ci:'저혈압, 발기부전 치료제 복용', src:'L14', run:(p,S)=>ntgRun(p,S,true), re:{ A:'혀 밑이 화끈거려요.' } });
function nebFx(p,S,a){ p.fx.push({ k:'spasm', a, t:S.t, on:45, pk:330, end:3600 }, { k:'hr', a:9, t:S.t, on:60, pk:300, end:2400 }); }
A('neb','meds','기관지확장제 분무','살부타몰 · 용량 직접 입력',20,{ lv:1, mc:'neb', need:[gBr, gAlive, p=>p.find.wheeze?null:'~br|청진 없이 기관지확장제 투여', gSpoken, p=>{ const l=p.meds.filter(m=>m.n.startsWith('살부타몰')).pop(); return l&&S.t-l.t<300?'~wait|효과를 보기 전 기관지확장제 반복':null; }], ask:'dose', dose:{ u:'mg', q:'살부타몰 분무 용량을 입력하세요', ok:p=>p.age<6?[1.2,2.5]:[2.5,5], max:()=>5, step:.5, tip:()=>'분무액 1앰플 = 2.5 mg / 2.5 mL, 산소 6~8 L/분' }, ind:'천식 발작의 기관지 수축', ci:'빈맥·부정맥 주의', src:'NJ', run:(p,S,par)=>{ const d=par.v||2.5; p.meds.push({ n:'살부타몰 분무', d:d+' mg', r:'흡입', t:S.t }); nebFx(p,S,.2+.03*d); if (!p.dev.o2) p.dev.o2={ type:'mask', flow:8 }; return { msg:`${d} mg 분무를 시작했습니다.`, next:'5분 뒤 호흡음·SpO₂·심박 재평가' }; }, re:{ A:'후우… 가슴이 두근거려요.', C:'*안개를 힘겹게 들이마신다.', P:'*호흡이 약해 분무액이 잘 들어가지 않는다.' } });
A('mdi','meds','환자 본인 흡입제 돕기','환자가 휴대한 약일 때만',15,{ need:[gBr, gAlive, p=>p.find.ownInh?null:'환자가 휴대한 흡입제가 확인되지 않았습니다.', p=>p.v.gcs<12?'~ind|처진 환자가 흡입 박자를 맞추지 못해 약이 입 밖으로 새어 나갔습니다.':null, p=>p.cnt.mdi&&S.t-p.done.mdiL<240?'~wait|효과를 보기 전 흡입제 반복':null], ask:'steps', steps:[{ q:'흡입 방법은?', o:[['흔들고, 내쉰 뒤 누르며 천천히 깊게, 10초 참기',1],['빠르게 여러 번 연속 누르기',0,'약이 입안에만 남아 효과가 떨어집니다.']] }], ind:'2급 업무범위: 환자가 해당 약물을 휴대한 경우', src:'L14', run:(p,S)=>{ p.done.mdiL=S.t; p.meds.push({ n:'살부타몰 정량흡입', d:'본인 약 흡입', r:'흡입', t:S.t }); nebFx(p,S,.15); return { msg:'스페이서로 흡입을 도왔습니다.', next:'5분 뒤 호흡음 재평가' }; }, re:{ A:'스읍… 콜록, 콜록…', C:'*박자를 맞추지 못하고 기침한다.' }, anim:'cough' });
A('epipen','meds','에피네프린 자동주입펜','0.3 mg · 허벅지 바깥쪽 근육',10,{ lv:1, mc:'epipen', need:[gAvpu, gAlive, p=>{ const l=p.meds.filter(m=>m.n.startsWith('에피네프린 펜')).pop(); return l&&S.t-l.t<300?'~wait|5분을 기다리지 않고 에피네프린 재투여':null; }], badRun:(p,S,b,n)=>{ p.fx.slice(n).forEach(f=>{ f.a*=.45; }); if (b.some(x=>/정맥/.test(x.t))) p.fx.push({ k:'hr', a:40, t:S.t, on:5, pk:60, end:600 }); return '약이 제대로 들어가지 않아 효과가 절반도 안 됩니다. 재투여를 판단해야 합니다.'; }, ask:'steps', steps:[{ q:'체중 30 kg이 넘는 성인의 펜은?', o:[['300 μg (0.3 mg)',1],['150 μg (0.15 mg)',0,'15~30 kg에 사용하는 용량입니다.']] },{ q:'주사 부위는?', o:[['허벅지 바깥쪽 근육',1],['엉덩이',0,'정맥 주입 위험과 느린 흡수 때문에 피합니다.'],['팔 정맥',0,'근육주사용입니다. 정맥 투여는 위험합니다.']] },{ q:'누른 다음은?', o:[['약 10초 유지 후 문지르고 시각 기록',1],['바로 뺀다',0,'약이 다 들어가지 않을 수 있습니다.']] }], ind:'아나필락시스 쇼크', ci:'생명을 위협하는 아나필락시스에서 절대 금기는 없음', src:'JEXT', run:(p,S)=>{ p.meds.push({ n:'에피네프린 펜', d:'0.3 mg', r:'IM 허벅지', t:S.t }); if (!(p.c.vaso>.2||p.c.edema>.2)) err('crit','아나필락시스가 아닌 환자에게 에피네프린 투여','빈맥·고혈압·심근허혈을 일으킬 수 있습니다.',p); p.fx.push({ k:'vaso', a:.34, t:S.t, on:45, pk:270, end:1500 }, { k:'edema', a:.38, t:S.t, on:45, pk:270, end:1500 }, { k:'spasm', a:.3, t:S.t, on:45, pk:270, end:1500 }, { k:'hr', a:10, t:S.t, on:30, pk:150, end:700 }); return { msg:`오른쪽 허벅지에 0.3 mg을 투여했습니다. (${mmss(S.t)})`, next:'5분 뒤 호흡·혈압·두드러기 재평가, 재투여 판단' }; }, re:{ A:'앗! …심장이 쿵쿵 뛰어요.', C:'*허벅지를 움찔한다. 잠시 뒤 숨소리가 달라진다.', P:'*다리를 움찔한다.' }, anim:'flinch' });
A('epiamp','meds','에피네프린 앰플 근육주사','확대 발표 · 아직 시행 전',15,{ need:[gAvpu], oos:'2026년 12월 23일 보건복지부가 1급 업무 확대를 발표했지만 확인 시점에 시행규칙이 바뀌지 않았습니다. 지금은 자동주입펜이 업무범위입니다.', ind:'제도가 시행되면 1급 업무로 바뀔 예정', src:'L14', run:()=>({}) });
const epiD = p => p.age < 12 ? Math.round(p.wt)/100 : 1;
A('epi','meds','에피네프린 정맥 투여','심정지 · 3~5분 간격',12,{ lv:1, mc:'epi', need:[gArrest, p=>p.dev.iv?null:'정맥로가 필요합니다.', p=>{ const e=p.ar?p.ar.epi:[]; return e.length&&S.t-e[e.length-1]<180?'~wait|3분이 지나기 전에 에피네프린 재투여':null; }], ask:'dose', dose:{ u:'mg', q:'1회 용량을 입력하세요', ok:p=>[epiD(p)*.9,p.age<12?epiD(p)*1.1:1], max:()=>1, step:.01, tip:p=>p.age<12?'심정지 소아 몸무게 1 kg에 0.01 mg':'심정지 성인 1 mg. 투여 후 생리식염수로 밀어 넣고 팔을 올림' }, ind:'충격 불필요 리듬은 가능한 빨리, 충격 필요 리듬은 초기 제세동 실패 후', ci:'맥박이 있는 환자에게 1 mg 정맥 투여 금지', src:'AHA', run:(p,S,par)=>{ if (!p.ar) { p.meds.push({ n:'에피네프린', d:'1 mg', r:'IV', t:S.t }); err('crit','맥박이 있는 환자에게 에피네프린 1 mg 정맥 투여','심한 고혈압과 치명적 부정맥을 일으킬 수 있습니다.',p); startArrest(p,'VF',{ cause:'에피네프린 과량' }); p.ar.sus=S.t; p.dev.iv=p.dev.iv||S.t; return { msg:'투여 직후 맥박이 치솟더니 모니터가 불규칙하게 떨립니다. 맥박이 사라졌습니다.', re:'*가슴을 움켜쥐더니 그대로 고개가 떨어진다.' }; } const a=p.ar; if (!a.seen) declareArrest(p,'나'); if (a.rhythm==='VF'&&!a.shocks) err('warn','제세동 전 에피네프린 투여','충격 필요 리듬에서는 제세동이 먼저입니다.',p); const ev=par&&par.v||epiD(p); a.epi.push(S.t); p.meds.push({ n:'에피네프린', d:ev+' mg', r:'IV', t:S.t }); return { msg:`${ev} mg ${a.epi.length}회차 투여, 생리식염수 20 mL로 밀어 넣었습니다.`, next:'3~5분 뒤 반복, 압박 지속' }; } });
const OOS=(id,nm,sub,why)=>A(id,'meds',nm,sub,10,{ lv:2, oos:why, need:[gAvpu], ind:'의사 등 다른 자격의 업무', src:'L14', run:()=>({}) });
OOS('amio','아미오다론 정맥','불응성 심실세동 항부정맥제','현행 별표 14의 1급 응급구조사 투여 약물 목록에 없습니다. 의료기관에서 투여할 수 있도록 조기 이송합니다.');
OOS('nalox','날록손','아편유사제 길항제','현행 별표 14 투여 약물 목록에 없습니다. 호흡저하에는 기도유지와 환기를 시행합니다.');
OOS('opioid','마약성 진통제','모르핀 · 펜타닐','응급구조사 업무범위 밖입니다. 부목·자세·안정으로 통증을 줄이고 병원에 알립니다.');
OOS('txa','트라넥삼산','출혈 약물','현행 별표 14 투여 약물 목록에 없습니다. 물리적 지혈과 신속 이송이 우선입니다.');
OOS('needle','바늘 감압','긴장성 기흉 감압','응급구조사 업무범위에 명시되지 않은 침습적 처치입니다. 밀봉 드레싱 공기 배출, 환기, 신속 이송과 의료지도를 받습니다.');
OOS('diaz','항경련제 주사','디아제팜 · 미다졸람','현행 별표 14 투여 약물 목록에 없습니다. 기도 보호와 산소화, 신속 이송을 합니다.');

/* ---------- 분만 ---------- */
const gOb=p=>p.def.preg?null:'임신부가 아닙니다.';
A('ob_exam','ob','분만 진행 확인','회음부 관찰 · 진통 간격',12,{ need:[gAvpu,gOb], ind:'현장 분만과 이송 중 어느 쪽이 안전한지 판단', src:'L14', run:(p,S)=>{ p.find.crown=S.t; p.clothed=false; return { msg:S.data.born?'태반 만출 징후를 관찰합니다. 탯줄이 길어지고 피가 흐릅니다.':'아기 머리가 보입니다(배림). 진통 간격 2분. 이송 전 분만이 임박했습니다.', next:'분만 준비, 현장 분만' }; }, re:{ A:'나와요! 힘이… 저절로 들어가요!' } });
A('ob_kit','ob','분만 세트 준비','멸균포 · 수건 · 겸자 · 가온',14,{ need:[gAvpu,gOb,p=>null], once:true, ind:'분만 임박', run:(p,S)=>{ return { msg:'멸균포를 깔고 마른 수건, 탯줄 겸자 2개, 흡인구를 준비했습니다. 난방을 올렸습니다.' }; }, re:{ A:'아기 괜찮은 거죠? 남편한테 전화 좀…' } });
A('deliver','ob','분만 보조','머리 지지 · 목덜미 탯줄 확인 · 어깨',45,{ crew:false, need:[gAvpu,gOb,p=>p.done.ob_kit?null:'~kit|분만 세트 없이 맨손에 가깝게 분만을 받음',(p,S)=>S.data.born?'이미 분만했습니다.':null], badRun:(p,S)=>{ const n=S.pts[1]; n.c.vig=.2; p.c.bleedInt+=60; err('crit','분만 보조 중 산모와 아기에게 무리한 힘','머리를 지지하고 탯줄 감김을 확인하며 어깨를 차례로 유도합니다.',p); return '산모의 열상이 커졌고 아기가 더 처져 있습니다.'; }, ask:'steps', steps:[{ q:'머리가 나올 때는?', o:[['손바닥으로 부드럽게 지지해 급히 나오지 않게',1],['머리를 잡아당긴다',0,'신경 손상과 열상을 일으킵니다.']] },{ q:'머리가 나온 직후 확인할 것은?', o:[['목에 탯줄이 감겼는지',1],['성별',0,'탯줄 감김을 먼저 확인해 풀어 줍니다.']] },{ q:'어깨는?', o:[['위쪽 어깨를 아래로, 이어 아래쪽 어깨를 위로 유도',1],['배를 세게 눌러 밀어낸다',0,'자궁 손상 위험이 있습니다.']] }], ind:'분만 임박', src:'EDU', run:(p,S)=>{ const n=S.pts[1]; S.data.born=S.t; n.hidden=false; n.born=S.t; n.done.birth=S.t; n.done.avpu=S.t; n.dev.cord=true; p.c.pain=4; p.c.bleedInt=70; S.data.pph=S.t; log('evt','남아 출생',n); UI.popup('info','아기가 태어났습니다','출생 시각을 기록하세요. 아기가 축 늘어져 있고 울음이 약합니다. 위쪽 환자 탭에서 신생아로 전환해 바로 닦고 자극하세요.'); return { msg:`${mmss(S.t)} 출생. 목에 한 번 감긴 탯줄을 풀었습니다.`, next:'신생아 닦기·보온·자극' }; }, re:{ A:'으아아악!! …나왔어요? 왜 안 울어요?!' } });
A('neo_dry','ob','닦기 · 보온 · 자극','마른 수건, 등 문지르기, 모자',15,{ neo:true, neoOnly:true, once:true, ind:'모든 신생아의 첫 처치(첫 60초)', src:'K25', run:(p,S)=>{ p.dev.blanket=S.t; return { msg:'물기를 닦고 젖은 수건을 갈았습니다. 등을 문지르자 반응합니다.', re:'*잠시 뒤 "응애!" 하고 울음을 터뜨린다.', next:'호흡과 심박 확인', anim:'cough' }; } });
A('neo_apgar','ob','아프가 점수','출생 1분 · 5분',12,{ neo:true, neoOnly:true, ind:'상태 기록용. 소생술 시작 판단을 늦추지 않음', src:'EDU', run:(p,S)=>{ measure(p,'hr'); measure(p,'rr'); const v=p.c.vig, s=(p.v.hr>=100?2:1)+(v>.6?2:v>.2?1:0)+(v>.6?2:1)+(v>.5?2:1)+(v>.75?1:0); p.find.apgar=S.t; p.apgar=p.apgar||[]; p.apgar.push([S.t-p.born,s]); return { msg:`출생 ${mmss(S.t-p.born)} 아프가 ${s}점, 심박 ${p.m.hr.v}회/분.`, re:v>.6?'*팔다리를 힘차게 움직이며 운다.':'*울음이 약하고 팔다리가 처져 있다.', next:p.v.hr<100?'BVM 환기':'어머니와 피부 접촉' }; } });
A('cord','ob','탯줄 결찰·절단','실시간 영상의료지도 하에서만',22,{ lv:1, mc:'cord', neo:true, neoOnly:true, once:true, need:[(p,S)=>S.t-(p.born||S.t)<60&&p.c.vig>.4?'~wait|출생 1분이 되기 전에 탯줄을 자름':null], badRun:(p,S)=>{ p.c.vig=Math.max(.1,p.c.vig-.25); err('crit','탯줄 결찰 위치 오류','아기 배에서 떨어진 곳에 겸자 두 개를 잡고 그 사이를 자릅니다.',p); return '절단면에서 아기 피가 배어 나와 급히 다시 집었습니다.'; }, ask:'steps', steps:[{ q:'겸자 위치는?', o:[['아기 배에서 충분히 떨어진 곳에 겸자 2개',1],['아기 배에 바짝 붙여 1개',0,'출혈과 배꼽 손상 위험이 있습니다.']] },{ q:'자르는 곳은?', o:[['두 겸자 사이',1],['겸자와 아기 사이',0,'신생아 출혈이 생깁니다.']] }], ind:'현장·이송 중 응급분만. 지도의사의 실시간 영상의료지도 필요', src:'L14', run:(p,S)=>{ p.dev.cord=false; return { msg:'두 겸자 사이를 멸균 가위로 잘랐습니다. 절단면 출혈은 없습니다.', re:'*작게 칭얼거린다.' }; } });
A('neo_skin','ob','어머니와 피부 접촉','가슴 위에 올리고 함께 보온',8,{ neo:true, neoOnly:true, once:true, need:[p=>p.done.neo_dry?null:'~wet|젖은 아기를 닦지 않고 어머니 가슴에 올림', p=>p.v.hr<100||p.c.vig<.55?'~ind|아기가 축 늘어져 있어 바로 다시 내려놓았습니다. 숨과 심박부터 살려야 합니다.':null], ind:'안정된 신생아의 체온 유지', src:'EDU', run:(p,S)=>{ p.dev.skin=S.t; return { msg:'어머니 가슴 위에 올리고 담요로 함께 덮었습니다.', re:'*울음을 그치고 어머니 품을 찾는다.' }; } });
A('fundus','ob','자궁저부 마사지','태반 만출 후 단단해질 때까지',20,{ need:[gAvpu,gOb,(p,S)=>S.data.born?null:'~harm|아직 아기가 배 속에 있는데 배를 눌렀습니다. 산모가 비명을 지릅니다.',(p,S)=>S.data.placenta?null:'~skip|태반이 나오기 전에 자궁저부를 강하게 마사지'], ind:'분만 후 출혈 예방·감소', src:'EDU', run:(p,S)=>{ p.c.bleedInt=8; p.done.fundus=S.t; return { msg:'물렁하던 자궁이 단단하게 만져지고 출혈이 줄었습니다.', next:'패드로 출혈량 관찰' }; }, re:{ A:'아야… 배가 꽉 조여요. 아기 좀 보여 주세요.' } });
A('placenta','ob','태반 만출 보조','당기지 않고 기다리기',25,{ need:[gAvpu,gOb,(p,S)=>S.data.born?null:'~harm|아직 아기가 배 속에 있는데 배를 눌렀습니다. 산모가 비명을 지릅니다.',(p,S)=>S.data.placenta?'이미 만출되었습니다.':S.t-S.data.born<150?'~ind|아직 분리 징후가 없습니다. 탯줄을 당기지 않고 기다렸지만 나오지 않았습니다.':null], badRun:(p,S)=>{ p.c.bleedInt+=170; err('crit','탯줄을 잡아당겨 태반을 꺼냄','자궁내번과 대량출혈을 일으킬 수 있습니다.',p); return '피가 왈칵 쏟아집니다. 산모 얼굴이 하얘집니다.'; }, ask:'steps', steps:[{ q:'태반이 나올 때는?', o:[['자연 만출을 기다리고 나온 태반은 병원으로 가져간다',1],['탯줄을 잡아당긴다',0,'자궁내번과 대량출혈을 일으킬 수 있습니다.']] }], ind:'분만 후 보통 30분 이내 자연 만출', run:(p,S)=>{ S.data.placenta=S.t; return { msg:'태반이 자연 만출되어 봉투에 담았습니다.', next:'자궁저부 마사지' }; }, re:{ A:'뭐가 또 나온 것 같아요…' } });

/* ---------- 이송 ---------- */
A('load','move','들것 이동 · 구급차 탑승','들것 고르기 · 안전벨트 · 장비 고정',32,{ ask:'way', neo:true, scene:true, crew:false, need:[gScene,(p,S)=>p.neo?null:gAvpu(p,S), p=>p.loaded?'이미 탑승했습니다.':null, p=>p.c.fb>.9&&!p.ar?'~fbmove|기도가 막힌 채로 환자를 옮김':null, p=>p.neo&&p.dev.cord&&!p.done.neo_dry?'~wet|젖은 신생아를 그대로 옮김':null], ind:'현장 처치를 마쳤거나 이송 중 계속할 수 있을 때', run:(p,S,par)=>{ const w=wayDone(p,par||{}); p.loaded=S.t; let side=w?w.side:''; if (S.sc.csp&&p.def.needCsp&&!p.dev.collar) { const t='척추 움직임 제한 없이 이동했습니다.'; side=side||t; err('warn','척추 보호 없이 이동',t,p); } if (p.c.bleedExt>40) { side='외부출혈이 조절되지 않았습니다.'; err('crit','출혈 조절 전 이동',side,p); } return { msg:w?w.msg:'들것에 고정하고 구급차에 태웠습니다.', side, next:'병원 선정, 수용 문의', re:p.neo?'':undefined }; }, re:{ A:['많이 흔들려요?','병원까지 얼마나 걸려요?'], C:'여기가… 어디예요?', P:'*흔들림에 신음한다.' } });
A('ktas','move','중증도 분류 (Pre-KTAS)','1~5단계 · 병원 찾는 방법이 달라짐',4,{ crew:false, need:[gAvpu,(p,S)=>S.sc.tac?'전술 상황에서는 부대 후송 체계를 따릅니다.':null], ask:'ktas', ind:'병원을 정하기 전. 상태가 바뀌면 다시 분류', src:'KTAS', run:(p,S,par)=>{ const v=+par.v||2, ok=ktasOk(p).includes(v), first=!p.ktas; p.ktas={ v, t:S.t, ok }; if (!ok&&first) err('warn',`중증도를 ${v}단계로 분류`,`지금 상태는 ${ktasOk(p)[0]}단계(${KT[ktasOk(p)[0]][0]})에 가깝습니다. ${KT[ktasOk(p)[0]][1]} 같은 상태가 여기에 들어갑니다.`,p); return { msg:`${v}단계, ${KT[v][0]}으로 분류했습니다.`, re:'', next:v<=2?'상황실에 병원 선정 요청, 또는 직접 문의':'갈 병원에 알리고 바로 이송' }; } });
A('askh','move','병원에 받을 수 있는지 전화','수용 가능 여부 · 필요한 치료 확인',20,{ need:[gAvpu,(p,S)=>S.arrived&&!S.stuck?'이미 병원에 도착했습니다.':null], ask:'hosp', ind:'병원을 정하기 전, 거절당했을 때', src:'DIV', run:(p,S,par)=>{ const i=par.i||0, h=hospList(S)[i], r=heardFrom(i,'나'); return { msg:`${h.n}: "${r.say}"`, say:`${h.n}에 물어봤습니다. "${r.say}"`, then:()=>hospAsk(i), re:'', next:r.s==='yes'||r.s==='lim'?'이 병원으로 정하거나 다른 곳과 비교':'다른 병원에 문의, 상황실에 요청' }; } });
A('ctr','move','상황실에 병원 선정 요청','구급상황관리센터 · 1~2단계 중증',8,{ need:[gAvpu,(p,S)=>S.sc.tac?'전술 상황에서는 부대 후송 체계를 따릅니다.':null,(p,S)=>S.arrived&&!S.stuck?'이미 병원에 도착했습니다.':null,(p,S)=>S.hq.ctr&&!S.hq.ctr.done?'상황실이 병원을 찾고 있습니다.':null,(p,S)=>S.pts.some(x=>x.ktas)?null:'중증도 분류를 먼저 해야 요청할 수 있습니다.'], ind:'중증 환자의 병원을 빨리 찾아야 할 때, 거절당했을 때', src:'DIV', run:(p,S)=>{ if (!S.pts.some(x=>x.ktas&&x.ktas.v<=2)&&!S.stuck&&!S.hq.told.length) return { ok:false, msg:'상황실: "3단계 아래 환자는 구급대에서 병원에 직접 알리고 이송해 주세요."', re:'', next:'병원에 직접 전화' }; S.hq.ctr={ t:S.t, due:S.t+55 }; return { msg:'상황실이 여러 병원에 한꺼번에 문의합니다. 1분쯤 걸립니다.', re:'', next:'기다리는 동안 처치와 재평가' }; } });
A('hosp','move','병원 정하기','역량 · 받을 수 있는지 · 거리 비교',8,{ crew:false, need:[gAvpu,(p,S)=>S.arrived&&!S.stuck?'이미 병원에 도착했습니다.':null], ask:'hosp', ind:'환자 상태에 필요한 치료가 가능한 병원', src:'DIV', run:(p,S,par)=>{ const i=par.i||0, h=hospList(S)[i], was=S.hosp, m=pickHosp(i), a=S.hq.ask[i], no=a&&(a.s==='no'||a.s==='cant'); if (h.ok===0) err('warn',`부적절한 병원 선정: ${h.n}`,h.why,p); else if (no) err('warn',`받을 수 없다고 한 병원으로 정함: ${h.n}`,'응급실 앞에서 다시 돌아서면 그만큼 치료가 늦어집니다.',p); return { msg:`${S.trans&&was!==h?'길을 바꿔 ':''}${ro(h.n)} 정했습니다. 약 ${m}분 거리입니다.${a?'':' 받을 수 있는지는 아직 묻지 않았습니다.'}`, side:h.ok===0?h.why:'', then:()=>{ if (S.stuck&&S.stuck.i!==i) UI.ask({ k:'go', id:'depart', yes:'출발합시다', say:`${ro(h.n)} 다시 출발할까요?` }); }, re:'', next:S.trans?'병원에 알리기, 재평가':a?'구급차 탑승, 사전 연락':'받을 수 있는지 전화' }; } });
A('gearchk','move','산소 · 배터리 · 수액 점검','남은 양과 가는 시간 비교',6,{ need:[(p,S)=>S.arrived&&!S.stuck?'이미 병원에 도착했습니다.':null], ask:'gear', ind:'떠나기 전, 이송이 길어질 때, 경보가 울릴 때', src:'SITE', more:par=>{ const q=gearPlan(par); return (q.o2?18:0)+(q.op?18:0)+(q.bat?8:0)+(q.fl?6:0); }, run:(p,S,par)=>{ const g=S.gear, did=[], q=gearPlan(par), sw=(k,nm)=>{ if (g.sp[k]<=0) return did.push(`새 ${nm} 없음`); g.sp[k]--; g[k]=150; g.low=''; if (g.dry===k) g.dry=''; did.push(`${nm} 교체`); }; if (q.o2) sw('m',`${ridW()} 산소통`); if (q.op) sw('p','휴대용 산소통'); if (q.bat) { if (g.sp.bat>0) { g.sp.bat--; g.bat=100; g.off=false; g.lowB=0; did.push('배터리 교체'); } else did.push('새 배터리 없음'); } if (q.fl) { g.ml+=1000; did.push('수액 1 L 추가'); } const n=gearNote(); g.chk={ t:S.t, ...n }; return { msg:`${did.length?did.join(', ')+'. ':''}산소 ${n.bar} bar × ${TANK[n.src]} L면 분당 ${n.use} L로 ${n.left}분, 가는 데 약 ${n.m}분입니다. 배터리 ${n.bat}%, 수액 ${n.ml} mL.`, side:n.ok?'':'가는 시간의 두 배가 되지 않습니다.', re:'', next:n.ok?'출발':'산소통 바꾸기' }; } });
A('ride','move','운전 부탁하기','천천히 · 잠깐 멈추기',2,{ crew:false, need:[(p,S)=>S.trans?null:'달리는 중에만 부탁할 수 있습니다.'], ask:'ride', ind:'주사나 기도 처치처럼 손끝이 중요한 일을 앞두었을 때', src:'SITE', run:(p,S,par)=>{ const f=S.fld.ride, q=S.road||(runRoad(0),S.road); if (par.v==='halt') { q.halt=S.t+50; return { msg:`${ROADN[f].halt}. 50초 동안 흔들리지 않습니다.`, re:'', side:'그만큼 병원에 늦게 도착합니다.' }; } q.calm=S.t+150; return { msg:`${RDW[f][0]}: "네, 천천히 가겠습니다." 흔들림이 줄어듭니다.`, re:'', side:'조금 늦게 도착합니다.' }; } });
A('notify','move','병원 사전 연락','연령 · 중증도 · 처치 · 도착 예정',12,{ need:[(p,S)=>S.hosp?null:'병원을 먼저 정하세요.',(p,S)=>S.arrived?'이미 병원에 도착했습니다.':null], sonce:true, ind:'중증 환자의 병원 도착 후 치료 시간 단축', src:'K25', run:(p,S)=>{ const i=hospIx(S.hosp), no=refuses(i); if (no||S.hosp.ok===0&&!arrestNow()) { const r=heardFrom(i,'사전 연락'); return { ok:false, msg:`${S.hosp.n}: "${r.say}"`, say:`${S.hosp.n}에서 안 된답니다. "${r.say}"`, re:'', next:'다른 병원으로 바꾸기' }; } S.hq.ask[i]=S.hq.ask[i]||{ ...hospSays(i), t:S.t, by:'사전 연락' }; return { msg:`${S.hosp.n}에 환자 상태와 도착 예정 시각을 알렸습니다. 담당 팀이 대기합니다.`, re:'' }; } });
A('handover2','move','추가 구급대에 인계','경증 환자를 두 번째 구급차로',18,{ scene:true, need:[(p,S)=>S.ems2&&S.ems2.here?null:'추가 구급대가 도착하지 않았습니다.',(p,S)=>S.pts.filter(x=>!x.gone&&!x.hidden).length<2?'마지막 환자는 인계할 수 없습니다.':null, gAvpu], ind:'다수 환자에서 자원 분산', run:(p,S)=>{ p.gone=S.t; if (p.def.triage==='긴급') err('warn','긴급 환자를 추가 구급대에 인계','가장 위급한 환자를 먼저 직접 이송하는 것이 시간상 유리했습니다.',p); const n=S.pts.findIndex(x=>!x.gone&&!x.hidden); if (n>=0) S.cur=n; return { msg:`${p.name}을 평가 내용과 함께 인계했습니다.`, re:'' }; } });
A('depart','move','이송 출발','탑승 · 병원 확인 후',6,{ crew:false, neo:true, scene:true, need:[(p,S)=>S.arrived&&!S.stuck?'이미 병원에 도착했습니다.':null,(p,S)=>S.hosp?null:'병원을 정해야 출발할 수 있습니다.',(p,S)=>S.stuck&&hospIx(S.hosp)===S.stuck.i?'이 병원은 받을 수 없습니다. 다른 병원을 먼저 정하세요.':null,(p,S)=>{ const l=S.pts.filter(x=>!x.hidden&&!x.gone&&!x.loaded); return l.length?`아직 탑승하지 않은 환자: ${l.map(x=>x.name).join(', ')}`:null; },(p,S)=>S.actors.park.task?'~free|':null], ind:'미완료 처치는 이송 중 계획으로 남김', run:(p,S)=>{ S.actors.park.task=null; const h=S.actors.park.hold; if (h) { S.actors.park.hold=null; const q=S.pts[h.p]; if (h.k==='cpr'&&!actorBusy('kim')) startCpr(q,'kim',1); if (h.k==='bvm') { q.bvmBy=!actorBusy('kim')?'kim':'me'; if (q.bvmBy==='kim') S.actors.kim.hold={ k:'bvm', p:q.i, t:0 }; } } const again=!!S.stuck, m=leave(); return { msg:`${ro(S.hosp.n)} ${again?'다시 ':''}출발합니다. 약 ${m}분 걸립니다. ${parkDrives()?'박 대원이 운전합니다.':RDW[S.fld.ride][0]+'이 맡고 박 대원도 환자 곁에 앉았습니다.'}`, next:again?'병원에 알리기, 재평가':'이송 중 재평가, 사전 연락', re:'' }; } });
A('handoff','move','병원 인계 (MIST)','의료진에게 전달하고 종료',5,{ crew:false, neo:true, force:true, need:[(p,S)=>S.arrived?null:'병원에 도착해야 인계할 수 있습니다.',(p,S)=>S.stuck&&!arrestNow()?'이 병원에서는 받을 수 없습니다. 다른 병원을 정하고 다시 출발하세요.':null,(p,S)=>S.tev?`해결되지 않은 이벤트: ${S.tev.title}`:null,(p,S)=>S.pts.some(x=>x.ar&&!x.gone&&!cprActor(x))?'~nocpr|압박이 멈춘 채로 심정지 환자를 인계':null], ask:'handoff', ind:'기전·손상(질환)·징후·처치 순서로 전달', run:(p,S,par)=>{ S.impression=par.v; S.flags.handoff=S.t; if (S.hosp.ok===0) S.flags.badHosp=1; S.over=true; settle(); UI.end(); return { msg:'인계를 완료했습니다.', re:'' }; } });

const EXAM_NAME={ head:'머리·얼굴', neck:'목', chest:'가슴', abd:'배', pelvis:'골반', armR:'오른팔', armL:'왼팔', legR:'오른다리', legL:'왼다리', back:'등' };
const EXAM_NORMAL={ head:'열상이나 부종이 없습니다.', neck:'기관 중앙, 목정맥 팽대 없음, 압통 없습니다.', chest:'압통과 변형이 없습니다.', abd:'부드럽고 압통이 없습니다.', pelvis:'한 번 부드럽게 눌러 확인했고 안정적입니다.', armR:'변형 없이 움직입니다.', armL:'변형 없이 움직입니다.', legR:'변형 없이 움직입니다. 부종 없습니다.', legL:'변형 없이 움직입니다. 부종 없습니다.', back:'손상이 없습니다.' };

/* =====================================================================
   9. 의료지도 : 측정·문진으로 알아낸 정보만 근거로 의사가 답한다
   ===================================================================== */
const ORDERS={
  iv:{ n:'정맥로 확보', f:p=>S.sc.noIV?[0,'지금 상태에서는 정맥로가 꼭 필요하지 않습니다. 기본 처치를 유지하고 이송하세요.']:[1,S.sc.trauma?'정맥로 확보하세요. 단, 현장에서 지체하지 말고 이송 중에 시도하세요.':'정맥로 확보하세요. 두 번 이상 시도하며 이송을 늦추지는 마세요.'] },
  fluid:{ n:'수액 투여', f:p=>{ if (p.ar) return [1,'생리식염수를 연결해 약물을 밀어 넣는 데 사용하세요.']; if (S.trap&&S.trap.on) return [1,'눌린 다리를 빼기 전에 생리식염수 500 mL를 먼저 넣으세요. 칼륨이 든 수액은 쓰지 마세요. 심전도를 붙이고 들어 올리세요.']; if (!p.m.sbp) return [0,'혈압이 어떻게 됩니까? 측정하고 다시 보고해 주세요.']; if (p.m.sbp.v>=100&&!(p.find.shock)) return [0,`혈압 ${p.m.sbp.v}이면 지금은 수액이 필요하지 않습니다.`]; if (p.find.crackle) return [0,'수포음이 있다면 수액은 보류하세요.']; return [1,S.sc.trauma?'지혈이 우선입니다. 250 mL씩 주고 요골맥박이 만져지는 정도를 목표로 재평가하세요.':'생리식염수 250~500 mL 투여하고 혈압과 호흡음을 재평가하세요.']; } },
  dex:{ n:'포도당', f:p=>!p.m.glu?[0,'혈당부터 측정해서 알려 주세요.']:p.m.glu.v>=60?[0,`혈당 ${p.m.glu.v}이면 포도당은 필요 없습니다.`]:[1,'50% 포도당 50 mL, 포도당으로 25 g입니다. 정맥로가 확실한지 확인하고 천천히 투여하세요. 5분 뒤 혈당을 다시 재세요.'] },
  ntg:{ n:'니트로글리세린', f:p=>{ if (!p.m.sbp) return [0,'혈압부터 알려 주세요.']; if (!p.known.pde5) return [0,'발기부전 치료제를 최근 복용했는지 확인했습니까? 확인하고 다시 연락 주세요.']; if (p.def.pde5) return [0,'어제 실데나필을 드셨군요. 질산염은 금기입니다. 투여하지 마세요.']; if (p.m.sbp.v<100) return [0,'혈압이 낮습니다. 투여하지 마세요.']; if (S.grade===1&&!p.find.ecg12) return [0,'12유도 심전도를 먼저 보내 주세요. 하벽 경색이면 우심실 침범을 생각해야 합니다.']; return [1,'0.6 mg 설하 1회 투여하고 5분 뒤 혈압과 통증을 확인하세요.']; } },
  neb:{ n:'기관지확장제', f:p=>!p.find.wheeze?[0,'호흡음이 어떻습니까? 청진하고 알려 주세요.']:[1,'살부타몰 2.5~5 mg을 산소로 분무하세요. 의식이 처지면 바로 환기를 보조하세요.'] },
  epipen:{ n:'에피네프린 자동주입펜', f:p=>{ const n=['hives','stridor','wheeze'].filter(k=>p.find[k]).length+(p.m.sbp&&p.m.sbp.v<90?1:0); return n>=2?[1,'아나필락시스로 보입니다. 0.3 mg 허벅지 바깥쪽에 지금 투여하세요. 5분 뒤에도 호전이 없으면 한 번 더 투여해도 됩니다.']:n===1?[0,'피부 외에 기도·호흡·혈압 소견은 어떻습니까? 더 확인해서 알려 주세요.']:[0,'아나필락시스를 의심할 소견을 말씀해 주세요.']; } },
  epi:{ n:'심정지 에피네프린', f:p=>p.ar&&p.ar.seen?[1,`${epiD(p)} mg 정맥 투여${p.age<12?'(몸무게 1 kg에 0.01 mg)':''}, 3~5분 간격으로 반복하세요. 압박 중단은 최소화하세요.`]:[0,'맥박이 있는 환자입니다. 1 mg 정맥 투여는 안 됩니다.'] },
  stop:{ n:'소생술을 계속할지 문의', f:p=>stopAsk(p) },
  adv:{ n:'전문기도기', f:p=>p.ar&&p.ar.seen?[1,'성문외기도기를 우선 고려하세요. 압박을 멈추지 말고 삽입하세요.']:[0,'현재는 기본 기도유지와 BVM으로 충분합니다.'] },
  vent:{ n:'인공호흡기', f:p=>p.dev.sga||p.dev.ett?[1,'분당 10~12회로 시작하고 EtCO₂ 35~45를 유지하세요.']:[0,'전문기도기가 없는 상태에서는 BVM을 유지하세요.'] },
  cord:{ n:'탯줄 결찰·절단(영상)', f:()=>S.data.born?[1,'영상 연결됐습니다. 화면으로 보고 있습니다. 1분 이상 지난 뒤 겸자 두 개로 집고 그 사이를 자르세요.']:[0,'아직 분만 전입니다. 분만 후 영상을 연결하세요.'] }
};

/* =====================================================================
   8-1. 행동 설명 : 초급 화면과 ⓘ 시트에 쓴다
   [ 언제 한 줄, [어떻게], 하고 나서 볼 것, 환자에게 일어나는 일 ]
   행동을 막거나 정답을 알려 주지 않는다. 수치는 2_actions.js 의 ind·sub·ci 와 같은 값만 쓴다.
   ===================================================================== */
const GUIDE = {
  /* 현장 */
  ppe:['환자를 만지기 전, 가장 먼저',['장갑을 끼고 마스크와 보안경을 씁니다','피나 구토물이 보이면 소매까지 가립니다'],'장갑이 찢어지지 않았는지 봅니다','환자의 피와 체액에서 나와 동료를 지킵니다.'],
  scene:['환자에게 다가가기 전',['차, 불, 전기, 흉기, 사람을 둘러봅니다','들어갈 길과 나올 길을 정합니다','위험하면 먼저 없애거나 지원을 부릅니다'],'현장이 바뀌면 다시 둘러봅니다','구조하는 사람이 다치면 환자를 도울 사람이 없어집니다.'],
  light:['어두워서 상처나 정맥이 안 보일 때',['머리에 쓰는 등을 켭니다','작업등을 환자 옆에 세웁니다'],'숨은 상처와 피부색을 다시 봅니다','보이면 주사와 지혈이 빨라집니다.'],
  cover:['환자가 비나 눈을 맞고 있을 때',['우산이나 방수포로 위를 가립니다','젖은 곳을 닦고 바닥에 깔개를 넣습니다'],'담요로 덮고 체온을 잽니다','젖은 몸은 빨리 식고, 식으면 피가 잘 멎지 않습니다.'],
  space:['좁아서 제대로 누르거나 고정할 수 없을 때',['가구나 좌석을 밀어 자리를 만듭니다','안 되면 넓은 곳으로 옮깁니다'],'양쪽에서 손이 들어가는지 봅니다','압박과 기도 확보가 제대로 됩니다.'],
  door:['문이 안 열리고 대답이 없을 때',['문을 두드리며 이름을 부릅니다','구조대에 바로 문 개방을 부탁합니다','문이 열릴 때까지 계속 말을 겁니다'],'열리면 바로 의식과 숨을 봅니다','문 뒤에 쓰러져 있으면 차서 열 때 다칩니다.'],
  mech:['환자가 말을 못 하거나 다친 이유를 모를 때',['약병, 음식, 넘어진 물건, 차량 파손을 봅니다','무엇이 어느 방향으로 부딪혔는지 그려 봅니다'],'찾은 단서와 환자 증상이 맞는지 봅니다','보이지 않는 손상과 원인을 미리 의심할 수 있습니다.'],
  count:['다친 사람이 여러 명일 때',['걸을 수 있는 사람을 먼저 나눕니다','호흡, 순환, 의식 순서로 짧게 봅니다'],'상태가 바뀌면 다시 분류합니다','가장 급한 사람이 먼저 처치받습니다.'],
  support:['우리 인원과 장비로 부족할 때',['필요한 것과 환자 수를 짧게 말합니다','집결할 위치를 알려 줍니다'],'도착하면 맡길 환자를 정합니다','늦게 부를수록 환자가 기다리는 시간이 길어집니다.'],
  collat:['환자가 말을 못 하거나 헷갈려 할 때',['언제부터, 무엇을 하다가 그랬는지 묻습니다','약과 병, 알레르기를 묻습니다'],'환자 말과 다르면 둘 다 기록합니다','환자가 말해 줄 수 없는 단서를 얻습니다.'],
  /* 1차 평가 */
  avpu:['환자를 처음 만났을 때',['어깨를 두드리며 크게 부릅니다','대답이 없으면 통증 자극에 반응하는지 봅니다'],'반응이 없으면 바로 호흡과 맥박을 봅니다','의식이 낮을수록 혀가 처져 기도가 막히기 쉽습니다.'],
  pulsebr:['불러도 반응이 없을 때',['목 옆 맥박에 손가락을 댑니다','같은 10초 안에 가슴이 오르내리는지 봅니다'],'둘 다 없으면 바로 가슴압박입니다','심정지를 빨리 알아챌수록 압박이 빨라집니다.'],
  bleed:['다친 환자라면 기도보다 먼저',['머리부터 발끝까지 피와 젖은 옷을 찾습니다','등과 엉덩이 밑도 손으로 훑습니다'],'피가 뿜거나 고이면 바로 누릅니다','뿜는 피는 3분을 넘기면 쇼크를 만듭니다.'],
  cspine:['떨어지거나 부딪혀 목이 다쳤을 수 있을 때',['두 손으로 머리를 잡아 가운데로 둡니다','환자에게 고개를 움직이지 말라고 말합니다'],'고정이 끝날 때까지 손을 떼지 않습니다','목이 흔들려 신경이 더 다치는 일을 줄입니다.'],
  airway:['의식을 확인한 다음',['말을 시켜 보고 그렁거림을 듣습니다','입을 열어 피, 구토물, 이물을 봅니다'],'막혀 있으면 먼저 열고 다음으로 갑니다','기도가 막혀 있으면 산소를 줘도 폐로 가지 않습니다.'],
  breath:['기도를 본 바로 다음',['횟수와 깊이를 봅니다','가슴 양쪽이 같이 오르는지, 목 근육을 쓰는지 봅니다'],'느리고 얕으면 산소보다 환기를 먼저 생각합니다','숨이 충분한지 알아야 산소와 환기 중 하나를 고릅니다.'],
  circ:['호흡을 본 바로 다음',['요골맥박의 세기와 빠르기를 봅니다','피부색, 차가움, 손톱 색 돌아오는 시간을 봅니다'],'차고 축축하면 혈압을 재고 쇼크를 의심합니다','혈압이 떨어지기 전에 쇼크를 먼저 알아챕니다.'],
  disab:['숨과 맥박을 본 다음',['눈, 말, 움직임으로 GCS를 매깁니다','빛을 비춰 양쪽 동공을 비교합니다'],'낮아지면 혈당과 산소를 같이 봅니다','뇌 문제인지 저혈당 같은 다른 문제인지 가릅니다.'],
  expose:['다친 곳이 옷에 가려져 있을 때',['필요한 만큼만 옷을 자르거나 걷습니다','본 다음 바로 담요로 덮습니다'],'몸이 식지 않게 보온합니다','가려진 상처를 찾지만 오래 두면 체온이 떨어집니다.'],
  /* 측정 */
  spo2:['숨이 차거나 의식이 흐릴 때, 거의 모든 환자',['손가락에 센서를 끼웁니다','손이 차거나 매니큐어가 있으면 다른 손가락을 씁니다'],'숫자와 얼굴색이 맞는지 같이 봅니다','산소가 얼마나 실려 있는지 계속 볼 수 있습니다.'],
  nibp:['쇼크가 의심될 때, 약을 주기 전과 후',['팔에 맞는 크기의 커프를 감습니다','팔을 심장 높이에 둡니다'],'이전 값과 비교합니다','약이나 수액을 줘도 되는지 판단할 근거가 됩니다.'],
  ecg:['가슴이 아프거나 맥박이 이상할 때',['전극 세 개를 가슴에 붙입니다','파형이 떨리면 다시 붙입니다'],'리듬이 바뀌면 맥박부터 만집니다','리듬이 바뀌는 순간을 바로 알아챕니다.'],
  ecg12:['가슴통증, 실신, 맥박이 돌아온 뒤',['가슴 여섯 곳과 팔다리에 붙입니다','움직이지 않게 하고 기록을 병원에 보냅니다'],'이상이 있으면 병원 선정에 반영합니다','막힌 심장 혈관을 병원이 미리 준비하게 합니다.'],
  etco2:['환기를 돕거나 가슴압박 중일 때',['마스크나 튜브에 연결합니다','파형이 네모나게 나오는지 봅니다'],'갑자기 0이면 튜브와 맥박을 봅니다','환기가 되고 있는지, 압박이 잘 되는지 보여 줍니다.'],
  temp:['몸이 뜨겁거나 차가울 때',['귀에 넣고 잽니다','땀과 피부 온도도 같이 봅니다'],'식히거나 데운 뒤 다시 잽니다','열 때문인지 추위 때문인지 구분합니다.'],
  bst:['의식이 흐리거나 경련, 마비가 있을 때',['손끝을 닦고 말린 뒤 찌릅니다','첫 방울은 닦고 두 번째 방울로 잽니다'],'낮으면 당을 줄 방법을 고릅니다','저혈당은 뇌졸중처럼 보일 수 있습니다.'],
  reass:['처치한 뒤, 상태가 바뀔 때, 이송 중',['1차 평가를 처음부터 다시 봅니다','활력징후를 이전 값과 비교합니다'],'좋아지지 않으면 처치를 바꿉니다','처치가 들었는지는 다시 봐야 알 수 있습니다.'],
  /* 2차 평가 */
  talk:['환자가 말할 수 있을 때',['가장 불편한 것부터 묻습니다','알레르기, 약, 앓던 병, 마지막 식사를 묻습니다'],'약을 주기 전에 알레르기를 꼭 확인합니다','묻지 않은 정보는 끝까지 드러나지 않습니다.'],
  exam:['급한 처치를 마친 뒤',['아픈 곳과 반대쪽을 비교합니다','누르기 전에 먼저 보고, 말하고 만집니다'],'찾은 손상을 처치 순서에 넣습니다','환자가 말하지 않은 손상을 찾습니다.'],
  lung:['숨이 차거나 기관지확장제, 수액을 쓰기 전후',['양쪽 위아래를 번갈아 듣습니다','한 번 숨을 다 쉴 때까지 듣습니다'],'처치 뒤 소리가 달라졌는지 다시 듣습니다','좁아진 기도, 물 찬 폐, 공기 샌 가슴을 구분합니다.'],
  stroke:['갑자기 얼굴이나 팔이 처지고 말이 어눌할 때',['웃게 하고, 두 팔을 들게 하고, 말을 따라 하게 합니다'],'마지막으로 멀쩡했던 시각을 묻습니다','치료할 수 있는 시간이 정해져 있어 병원 선택이 달라집니다.'],
  cms:['부목, 고정, 지혈 전과 후',['다친 곳보다 먼 쪽 맥박을 만집니다','감각과 움직임을 묻습니다'],'나빠졌으면 고정을 풀고 다시 맞춥니다','너무 조인 고정이 피를 막는 일을 찾아냅니다.'],
  calm:['환자나 보호자가 겁에 질렸을 때',['눈높이를 맞추고 이름을 말합니다','지금 무엇을 할지 짧게 알려 줍니다'],'호흡과 맥박이 가라앉는지 봅니다','불안이 줄면 숨과 맥박이 편해지고 협조가 잘 됩니다.'],
  /* 기도 · 호흡 */
  htcl:['의식이 없고 목을 다치지 않았을 때',['이마를 누르고 턱끝을 들어 올립니다','턱밑 살은 누르지 않습니다'],'숨소리가 트이는지 듣습니다','뒤로 처진 혀가 들려 기도가 열립니다.'],
  jaw:['의식이 없고 목을 다쳤을 수 있을 때',['양쪽 턱뼈 모서리를 앞으로 밀어 올립니다','머리는 젖히지 않습니다'],'숨소리가 트이는지 듣습니다','목을 움직이지 않고 기도를 엽니다.'],
  suction:['입안에 피, 구토물, 침이 고였을 때',['보이는 곳까지만 넣습니다','빼면서 빨아들이고 짧게 끝냅니다'],'SpO₂가 떨어지지 않았는지 봅니다','고인 것을 없애야 폐로 넘어가지 않습니다.'],
  backblow:['음식이 걸려 소리를 못 내지만 의식은 있을 때',['등을 다섯 번 두드립니다','배를 다섯 번 밀어 올리고 번갈아 합니다'],'나왔는지, 의식이 있는지 봅니다','기침 대신 공기를 밀어내 이물을 빼냅니다.'],
  sweep:['의식이 없고 이물이 눈에 보일 때',['입을 열고 보이는 것만 집어냅니다'],'다시 숨을 쉬는지 봅니다','보이지 않는데 더듬으면 더 깊이 밀어 넣습니다.'],
  opa:['의식도 구역반사도 없을 때',['입꼬리에서 귓불까지 크기를 잽니다','뒤집어 넣고 돌려서 자리 잡게 합니다'],'구역질하면 바로 뺍니다','혀가 기도를 막지 않게 받쳐 줍니다.'],
  npa:['의식은 흐린데 구역반사가 남아 있을 때',['코끝에서 귓불까지 크기를 잽니다','윤활제를 바르고 바닥 쪽으로 밀어 넣습니다'],'코피와 숨소리를 봅니다','구역질을 덜 일으키며 기도를 엽니다.'],
  pos:['숨이 차거나, 토하거나, 혈압이 낮을 때',['숨이 차면 상체를 세웁니다','의식이 흐리면 옆으로 눕힙니다','쇼크면 눕히고 다리를 올립니다'],'자세를 바꾼 뒤 호흡과 혈압을 봅니다','자세만으로도 호흡과 혈압이 바뀝니다.'],
  o2:['SpO₂가 낮거나 숨이 차거나 쇼크일 때',['필요한 양에 맞는 마스크를 고릅니다','비재호흡마스크는 주머니를 먼저 채웁니다'],'1~2분 뒤 SpO₂와 숨 쉬는 모습을 봅니다','기도가 열려 있고 숨을 충분히 쉴 때만 효과가 납니다.'],
  bvm:['숨이 없거나 느리고 얕을 때, 지쳐 갈 때',['두 손으로 마스크를 밀착합니다','가슴이 살짝 오를 만큼만 짭니다'],'가슴 오름과 EtCO₂를 봅니다','스스로 못 쉬는 숨을 대신 넣어 줍니다. 너무 빠르면 혈압이 떨어집니다.'],
  bvm_stop:['환자가 스스로 충분히 숨 쉴 때',['두세 번 숨을 지켜본 뒤 멈춥니다'],'다시 느려지면 바로 이어 합니다','스스로 쉬는 숨에 맡깁니다.'],
  sga:['심정지에서 BVM만으로 부족할 때',['크기를 고르고 윤활제를 바릅니다','입천장을 따라 넣습니다','압박은 멈추지 않습니다'],'가슴 오름과 EtCO₂로 위치를 봅니다','압박을 멈추지 않고 환기할 수 있습니다.'],
  ett:['성문외기도기로 환기가 안 될 때',['산소를 충분히 준 뒤 시도합니다','10초 안에 안 되면 멈추고 환기합니다'],'EtCO₂로 위치를 확인합니다','시도가 길어지면 그동안 산소가 떨어집니다.'],
  vent:['맥박은 있고 스스로 숨을 못 쉴 때',['횟수와 한 번 양을 맞춥니다','연결하고 가슴 오름을 봅니다'],'EtCO₂와 SpO₂를 봅니다','손을 쓰지 않고 일정하게 환기합니다.'],
  seal:['가슴 상처로 공기가 드나들 때',['상처 둘레를 닦고 말립니다','숨을 내쉴 때 붙입니다'],'숨이 더 차지면 한쪽을 들어 공기를 뺍니다','상처로 새는 공기를 막아 폐가 펴집니다.'],
  burp:['드레싱을 붙인 뒤 숨이 더 차고 혈압이 떨어질 때',['드레싱 가장자리를 들어 줍니다','공기가 빠지면 다시 붙입니다'],'호흡음과 혈압을 다시 봅니다','가슴에 갇힌 공기가 빠져 심장과 폐가 풀립니다.'],
  /* 순환 · 소생 */
  cpr:['반응, 숨, 맥박이 모두 없을 때',['가슴 가운데를 5 cm 깊이로 누릅니다','1분에 100~120번, 완전히 뗍니다'],'2분마다 교대합니다','멈춘 심장을 대신해 뇌로 피를 보냅니다.'],
  cpr_stop:['내가 지치기 전, 2분마다',['다음 사람이 손을 올린 뒤 바꿉니다'],'10초 안에 다시 이어지는지 봅니다','지치면 깊이가 얕아집니다.'],
  aed:['심정지를 확인하면 바로',['가슴을 닦고 패드 두 장을 붙입니다','붙이는 동안에도 압박을 이어 갑니다'],'바로 리듬을 분석합니다','충격이 필요한 리듬은 빠를수록 잘 돌아옵니다.'],
  analyze:['패드를 붙인 뒤, 그리고 2분마다',['모두 떨어졌는지 말하며 확인합니다','충격 뒤 바로 압박합니다'],'바로 압박을 다시 시작합니다','심장의 떨림을 멈춰 제 박자를 찾을 기회를 줍니다.'],
  press:['피가 나면 가장 먼저',['거즈를 대고 손바닥으로 세게 누릅니다','들춰 보지 않고 계속 누릅니다'],'거즈가 계속 젖는지 봅니다','새는 피를 바로 줄입니다.'],
  tq:['팔다리 피가 눌러도 멈추지 않을 때',['1분 안에, 상처보다 5~7 cm 위에 감습니다','피가 멈출 때까지 조입니다','감은 시각을 적습니다'],'먼 쪽 맥박과 재출혈을 봅니다','아프지만 목숨을 앗는 출혈을 멈춥니다.'],
  tq2:['첫 지혈대를 조여도 피가 날 때',['첫 지혈대 바로 옆에 나란히 감습니다'],'피가 멈췄는지 다시 봅니다','누르는 폭이 넓어져 굵은 혈관을 막습니다.'],
  pack:['사타구니, 겨드랑이처럼 지혈대를 못 감는 곳',['거즈를 피 나는 깊은 곳까지 채웁니다','3분 이상 세게 누릅니다'],'옮긴 뒤 다시 확인합니다','깊은 곳의 혈관을 안에서 눌러 막습니다.'],
  tqcheck:['환자를 옮길 때마다',['피가 다시 나는지 봅니다','감은 시각이 보이게 적습니다'],'느슨하면 다시 조입니다','옮기는 동안 지혈대가 풀리는 일이 잦습니다.'],
  legs_garment:['골반이나 다리 손상에 쇼크가 겹쳤을 때',['지시와 기관 지침을 먼저 확인합니다','다리부터 채웁니다'],'숨이 차지지 않는지 봅니다','효과가 확실하지 않아 최근에는 거의 쓰지 않습니다.'],
  iv:['약이나 수액이 필요할 때',['팔의 굵은 혈관을 고릅니다','피가 비치면 관을 밀고 고정합니다'],'붓거나 아프지 않은지 봅니다','약과 수액이 바로 들어갈 길을 만듭니다.'],
  blood:['정맥로를 잡은 김에',['검체통에 받고 이름표를 붙입니다'],'인계할 때 같이 넘깁니다','병원 검사가 빨라집니다.'],
  fluid:['쇼크로 혈압이 낮고 지시를 받았을 때',['지시받은 양을 확인합니다','나눠 주고 다시 잽니다'],'250 mL마다 혈압과 호흡음을 봅니다','빈 혈관을 채웁니다. 폐에 물이 찬 환자는 숨이 더 찹니다.'],
  /* 외상 · 고정 */
  collar:['목을 다쳤을 수 있을 때',['손으로 잡은 채 크기를 잽니다','턱과 가슴에 맞게 채웁니다'],'숨쉬기 불편한지 묻습니다','목이 크게 움직이는 것을 줄입니다.'],
  board:['척추를 다쳤을 수 있는 환자를 옮길 때',['머리 잡은 사람 구령에 맞춰 함께 굴립니다','몸통부터 묶고 머리를 고정합니다'],'팔다리 감각과 움직임을 다시 봅니다','옮기는 동안 척추가 비틀리지 않습니다.'],
  binder:['골반이 아프고 쇼크가 의심될 때',['넓적다리 옆 튀어나온 뼈 높이에 댑니다','양쪽에서 같이 조입니다'],'혈압을 다시 잽니다','벌어진 골반을 모아 안쪽 출혈을 줄입니다.'],
  splint:['뼈가 부러졌거나 빠진 것 같을 때',['위아래 관절까지 함께 고정합니다','전후로 맥박과 감각을 봅니다'],'손발 끝 색과 감각을 다시 봅니다','덜 움직여 통증과 출혈이 줄어듭니다.'],
  dress:['피가 잡힌 상처를 덮을 때',['멸균거즈를 대고 붕대로 감습니다'],'피가 배어 나오는지 봅니다','더러워지는 것을 막고 지혈을 이어 갑니다.'],
  amput:['잘린 손가락이나 팔다리가 있을 때',['젖은 멸균거즈로 싸서 봉지에 넣습니다','얼음물에 봉지째 담급니다'],'얼음이 직접 닿지 않았는지 봅니다','다시 붙일 가능성을 남깁니다. 환자 처치가 먼저입니다.'],
  warm:['다쳤거나 쇼크이거나 몸이 차가울 때',['젖은 옷을 벗기고 담요로 덮습니다','구급차 난방을 켭니다'],'체온을 다시 잽니다','몸이 식으면 피가 잘 멎지 않습니다.'],
  cool:['몸이 뜨겁고 힘들어할 때',['옷을 가볍게 하고 물과 바람으로 식힙니다','감기 같은 열에서 떨면 멈춥니다'],'체온과 의식을 다시 봅니다','열이 내려갑니다. 열사병은 식히는 속도가 예후를 바꿉니다.'],
  safe_sz:['경련하고 있을 때',['주변 물건을 치우고 머리 밑을 받칩니다','누르거나 입에 넣지 않습니다'],'멈추면 기도와 호흡을 봅니다','경련 중에 머리와 팔다리가 다치지 않게 합니다.'],
  /* 약물 */
  medctl:['약, 정맥로처럼 의사 지시가 필요할 때',['나이, 주증상, 활력징후를 짧게 보고합니다','지시를 그대로 따라 말합니다'],'지시한 대로 하고 반응을 다시 보고합니다','지시 없이 하면 업무범위를 벗어날 수 있습니다.'],
  dex:['혈당이 낮고 의식이 흐려 삼킬 수 없을 때',['정맥로가 잘 들어갔는지 봅니다','천천히 넣습니다'],'5분 뒤 혈당과 의식을 봅니다','뇌에 당이 가서 의식이 돌아옵니다. 새면 살이 상합니다.'],
  oralglu:['혈당이 낮지만 또렷하고 삼킬 수 있을 때',['물을 한 모금 삼켜 보게 합니다','주스나 사탕을 줍니다'],'15분 뒤 혈당을 다시 잽니다','삼키지 못하는 환자에게 주면 폐로 넘어갑니다.'],
  ntg:['가슴이 조이고 혈압이 괜찮을 때, 지시를 받고',['혈압과 발기부전 치료제 복용을 확인합니다','혀 밑에 넣습니다'],'5분 뒤 통증과 혈압을 봅니다','혈관이 넓어져 통증이 줄지만 혈압도 떨어집니다.'],
  ntgown:['환자가 자기 약을 가지고 있을 때',['환자 이름의 약인지, 유효기간을 봅니다','혈압과 발기부전 치료제 복용을 확인합니다'],'5분 뒤 통증과 혈압을 봅니다','혈관이 넓어져 통증이 줄지만 혈압도 떨어집니다.'],
  neb:['쌕쌕거리는 숨, 천식 발작일 때',['약을 넣고 산소로 분무합니다','천천히 깊게 쉬게 합니다'],'5분 뒤 호흡음과 맥박을 봅니다','좁아진 기관지가 풀립니다. 맥박이 빨라질 수 있습니다.'],
  mdi:['천식 환자가 자기 흡입제를 가지고 있을 때',['흔들고 숨을 내쉰 뒤 들이마시게 합니다','10초쯤 숨을 참게 합니다'],'5분 뒤 호흡음을 다시 듣습니다','좁아진 기관지가 풀립니다.'],
  epipen:['두드러기에 숨참이나 저혈압이 겹칠 때',['허벅지 바깥쪽 가운데에 세게 댑니다','옷 위로도 할 수 있습니다'],'5분 뒤 호흡, 혈압, 두드러기를 봅니다','부은 기도가 가라앉고 혈압이 오릅니다.'],
  patchoff:['약이 든 패치가 몸에 붙어 있을 때',['장갑을 끼고 끝에서부터 떼어 반으로 접습니다','남은 약은 물로 닦아 냅니다'],'숨 쉬는 횟수와 의식을 봅니다','떼어도 이미 들어간 약은 한동안 작용합니다.'],
  epiamp:['아직 시행 전인 제도입니다',['현재 업무범위를 먼저 확인합니다'],'지침이 바뀌면 다시 확인합니다','정해지지 않은 처치는 업무범위를 벗어납니다.'],
  epi:['심정지이고 지시를 받았을 때',['리듬에 맞는 시점인지 확인합니다','주사 뒤 수액으로 밀어 줍니다'],'압박을 이어 가고 3~5분 뒤 다시 판단합니다','심장과 뇌로 가는 피를 늘립니다. 맥박이 있는 환자에게 주면 위험합니다.'],
  /* 분만 */
  ob_exam:['산모가 힘을 주고 싶어 할 때',['진통 간격을 잽니다','아기 머리가 보이는지 봅니다'],'머리가 보이면 옮기지 않고 받을 준비를 합니다','옮길지 여기서 받을지가 정해집니다.'],
  ob_kit:['곧 태어날 것 같을 때',['수건, 겸자, 흡인기를 펼칩니다','방을 따뜻하게 합니다'],'아기를 받을 자리를 다시 봅니다','태어난 아기는 순식간에 식습니다.'],
  deliver:['아기 머리가 나오기 시작할 때',['머리를 살짝 받치고 잡아당기지 않습니다','목에 탯줄이 감겼는지 만져 봅니다'],'바로 아기를 닦고 따뜻하게 합니다','천천히 나와야 산모와 아기가 덜 다칩니다.'],
  neo_dry:['태어나자마자, 첫 60초 안에',['마른 수건으로 닦고 등을 문지릅니다','젖은 수건은 치우고 모자를 씌웁니다'],'울음, 숨, 심박을 봅니다','닦는 자극만으로 대부분 숨을 쉽니다.'],
  neo_apgar:['태어난 지 1분과 5분',['피부색, 맥박, 반응, 근긴장, 호흡에 점수를 줍니다'],'낮으면 처치를 계속하고 다시 매깁니다','기록하는 점수입니다. 소생술을 기다리게 하지 않습니다.'],
  cord:['의사의 영상 지시를 받을 때만',['두 곳을 묶고 그 사이를 자릅니다'],'자른 곳에서 피가 나는지 봅니다','덜 묶이면 아기가 피를 잃습니다.'],
  neo_skin:['아기가 잘 울고 숨 쉴 때',['엄마 가슴 위에 올리고 함께 덮습니다'],'아기 숨과 색을 계속 봅니다','엄마 체온으로 아기 체온을 지킵니다.'],
  fundus:['태반이 나온 뒤',['배꼽 근처 단단한 자궁을 문지릅니다'],'패드에 피가 얼마나 젖는지 봅니다','자궁이 단단해지면 출혈이 줄어듭니다.'],
  placenta:['아기가 나온 뒤',['탯줄을 당기지 않고 기다립니다','나오면 봉지에 담아 병원에 가져갑니다'],'출혈량과 혈압을 봅니다','당기면 큰 출혈이 생길 수 있습니다.'],
  /* 이송 */
  load:['현장에서 꼭 필요한 처치를 마쳤을 때',['환자 상태와 나가는 길을 보고 들것을 고릅니다','벨트를 채우고 장비를 고정합니다','옮긴 뒤 관과 마스크를 다시 봅니다'],'빠지거나 풀린 것이 없는지 봅니다','움직일 때 기구가 가장 잘 빠집니다.'],
  ktas:['병원을 정하기 전, 상태가 바뀌면 다시',['의식, 호흡, 혈압을 먼저 봅니다','가장 나쁜 것에 맞춰 1에서 5단계를 고릅니다'],'나빠지면 단계를 다시 정합니다','중증이면 상황실이 병원을 함께 찾아 줍니다.'],
  askh:['병원을 정하기 전, 거절당했을 때',['나이와 지금 상태를 짧게 말합니다','필요한 치료를 지금 할 수 있는지 묻습니다'],'대답이 바뀔 수 있으니 떠난 뒤에도 전화를 받습니다','받을 수 없는 병원 앞에서 돌아서는 일을 막습니다.'],
  ctr:['1~2단계 중증이거나 병원을 못 찾을 때',['중증도와 필요한 치료를 상황실에 알립니다','찾는 동안 처치와 재평가를 이어 갑니다'],'1분쯤 뒤 회신을 듣고 병원을 정합니다','여러 병원에 한꺼번에 물어보므로 시간을 아낍니다.'],
  hosp:['환자에게 필요한 치료가 짐작될 때',['그 치료가 되는 병원인지 봅니다','받을 수 있는지 묻고 시간을 비교합니다'],'정하면 바로 미리 연락합니다','치료할 수 없는 곳으로 가면 다시 옮겨야 합니다.'],
  gearchk:['떠나기 전, 이송이 길어질 때',['산소 압력과 남은 시간을 봅니다','가는 시간의 두 배인지 비교합니다','모니터 배터리와 수액도 봅니다'],'모자라면 바로 바꿉니다','가는 길에 산소가 끊기는 일을 막습니다.'],
  ride:['달리는 차에서 주사나 기도 처치를 하기 전',['운전하는 대원에게 천천히 가 달라고 합니다','꼭 필요하면 잠깐 세웁니다'],'흔들림이 줄면 바로 시작합니다','손끝이 흔들리지 않아 한 번에 성공합니다.'],
  notify:['병원을 정한 뒤, 중증일수록 빨리',['나이, 상태, 한 처치, 도착 시각을 말합니다'],'상태가 바뀌면 다시 알립니다','도착하자마자 치료를 시작할 수 있습니다.'],
  handover2:['두 번째 구급차가 도착했을 때',['상태와 한 처치를 짧게 전합니다'],'남은 환자를 다시 봅니다','한 환자에게 더 집중할 수 있습니다.'],
  depart:['환자를 태우고 병원을 정한 뒤',['남은 처치를 이송 중에 할 일로 정합니다'],'가는 길에 계속 다시 봅니다','오래 머무를수록 병원 치료가 늦어집니다.'],
  handoff:['병원에 도착해 의료진을 만났을 때',['기전, 손상, 징후, 처치 순서로 말합니다','확인하지 못한 것도 말합니다'],'질문에 답하고 기록을 넘깁니다','빠뜨린 한 줄이 병원 처치를 바꿉니다.']
};
const guideOf = id => GUIDE[id] || ['', [], '', ''];

/* =====================================================================
   3-8. 근무지와 특수한 상황 : 해양경찰, 산업체 의무실, 특수구급대, 흥분한 환자, 비응급 신고
   젖은 몸과 저체온, 눌린 다리, 약물 주입기와 인공호흡기, 이송하지 않는 결정
   온도에 따른 변화와 시간은 교육용으로 단순하게 만든 값이다(검토 필요)
   ===================================================================== */
const UNITS = { e119:{ n:'119 구급대', i:'van' }, kcg:{ n:'해양경찰', i:'sea', uni:'#1d4a8f', vest:'#ff8a1f' }, plant:{ n:'산업체 의무실', i:'shield', uni:'#5a6a80', vest:'#ffd21f' }, special:{ n:'특수구급대', i:'slope', uni:'#a3302c', vest:'#ffb03d' } };
const unitOf = c => c && c.unit || 'e119';
Object.assign(SRC, {
  L119:'119구조ㆍ구급에 관한 법률 시행령 제20조(구조ㆍ구급 요청의 거절) · 확인 2026-12-25, 개별 적용은 소속 기관 지침을 따름',
  L28:'119구조ㆍ구급에 관한 법률 : 구급활동을 폭행이나 협박으로 방해하면 5년 이하 징역 또는 5천만 원 이하 벌금(언론 보도 2026-08-04, 확인 2026-12-25)',
  DCI:'감압질환 병원 전 관리 합의문(Diving Hyperb Med, PMC6467826, 확인 2026-12-25) · 국내 지침 대조 검토 필요',
  DROWN:'AHA 2025 특수 상황 소생술 : 익수, 감전(확인 2026-12-25) · 익수는 환기를 먼저',
  HYPO:'야외의학회(WMS) 우발성 저체온 지침 요약(AAFP 2020, 확인 2026-12-25) · 국내 지침 대조 검토 필요',
  CRUSH:'압궤증후군 : LA County EMS 1242 와 FPHC 합의문(확인 2026-12-25) · 두 자료의 권고가 달라 의료지도에 따르며 검토 필요',
  ELEC:'LA County EMS 1221 감전(확인 2026-12-25) · 국내 지침 대조 검토 필요',
  XFER:'중환자 병원 간 이송 요약 카드 2025(확인 2026-12-25) · 산소는 걸리는 시간에 30분 이상을 더해 준비, 예비 배터리',
  GAS:'고용노동부 밀폐공간 질식재해 안내(확인 2026-12-25) · 2015~2024년 298명 중 126명 사망. 구조자도 공기호흡기나 송기마스크 착용',
  KCG:'해양경찰 이송 시간 보도(확인 2026-12-25) · 섬 지역 평균 약 2시간, 연안구조정 약 1시간'
});

/* --- 흥분한 환자 : 말없이 손을 대면 팔이 날아온다 --- */
const TOUCH = new Set('pulsebr bleed cspine airway breath circ expose spo2 nibp ecg ecg12 temp bst exam lung cms disab stroke htcl jaw suction opa npa o2 iv blood collar board splint dress tq press pack warm load'.split(' '));
const tenseNow = p => !!S.tense && !p.ar && p.i === (S.sc.focus||0) && p.v.gcs >= 9 && S.t >= S.tense.until;
function tenseHit(id, p, actor){
  if (!S.tense || !TOUCH.has(id) || !tenseNow(p)) return null; const q = S.tense, cop = S.flags.police && S.t > S.flags.police + 90; q.n++; q.until = S.t + 12; if (cop) { q.until = S.t + 60; log('sys', '경찰관이 옆에서 환자를 막아 줌', p); return null; }
  if (q.n >= 3) { missionFail({ kind:'hit', title:'대원이 다쳤습니다', text:'환자가 휘두른 팔에 얼굴을 맞고 넘어졌습니다. 다른 구급대가 이어받는 동안 환자는 길에서 더 기다렸습니다.', why:'흥분한 환자에게는 거리를 두고 말부터 겁니다. 손을 대기 전에 무엇을 할지 알리고, 위험하면 경찰을 부르고 물러섭니다.', tip:'안심시키기로 말을 건 뒤에 손을 대고, 추가 지원에서 경찰을 부르세요.' }); return { ok:false, fail:true }; }
  err('warn', '흥분한 환자에게 말없이 손을 댐', '술이나 머리 손상으로 흥분한 환자는 갑작스러운 손길을 공격으로 느낍니다. 먼저 이름을 말하고 무엇을 할지 알립니다.', p); buzzE(p); for (let i = 0; i < 36 && !S.over; i++) tick(.5);
  UI.popup('danger', '환자가 팔을 휘둘렀습니다', '"손대지 마!" 손을 쳐 내는 바람에 장비가 떨어졌습니다. 다시 준비하느라 18초가 지났습니다.'); return { ok:false, reason:'환자가 손을 쳐 냈습니다.' };
}
const buzzE = p => { p.say = { text:'손대지 마! 저리 가!', t:S.t }; };

/* --- 젖은 몸과 저체온 --- */
const soaked = p => !!p.def.soak && !p.dry, coldCase = p => !!(p.def.soak || p.def.chill);
function coldFx(t){                               // 체온이 내려가면 처음에는 떨고, 더 식으면 맥박과 숨과 의식이 함께 처진다
  if (t >= 35) return null; const shake = clamp(Math.min(35 - t, (t - 31)*1.2), 0, 1.6)/1.6, deep = Math.max(0, 32.5 - t); return { hr:shake*16 - deep*9, rr:shake*3 - deep*1.4, sbp:-deep*5, con:clamp((33.6 - t)*.075, 0, .9) };
}
function jolt(p, why){                            // 깊은 저체온에서 거칠게 다루면 심장이 떨린다
  if (p.ar || !coldCase(p) || p.c.temp > 31.6 || p.jolted) return ''; p.jolted = S.t; err('crit', '깊은 저체온 환자를 거칠게 다룸', '차갑게 식은 심장은 작은 충격에도 심실세동으로 바뀔 수 있습니다. 눕힌 채로 천천히 옮기고, 앉히거나 걷게 하지 않습니다.', p); startArrest(p, 'VF', { cause:'저체온' }); return why;
}

/* --- 눌린 다리 --- */
const TRAPNO = { load:1, board:1, collar:0, pos:1, legs_garment:1 };
const trapped = (id, p) => S.trap && S.trap.on && p.i === (S.trap.p||0) && TRAPNO[id] ? `${S.trap.t}. 먼저 들어 올려야 합니다.` : null;
A('lift','scene','눌린 것 들어 올리기','구조대와 박자 맞추기',20,{ scene:true, need:[gAvpu,(p,S)=>S.trap&&S.trap.on?null:'이미 빼냈습니다.',(p,S)=>S.trap&&S.t<S.trap.at?'구조대가 유압 장비를 놓고 있습니다. 그동안 준비를 마치세요.':null], ind:'수액, 모니터, 들것까지 준비한 뒤', src:'CRUSH', run:(p,S)=>{ S.trap.on=false; S.trap.off=S.t; return S.sc.trap.free(p,S); } });

/* --- 이송하지 않고 마치기 --- */
A('refuse','move','이송하지 않고 마치기','설명 · 병원 안내 · 기록',20,{ crew:false, scene:true, need:[gAvpu], ask:'refuse', ind:'응급이 아니라고 확인했고, 환자가 설명을 이해했을 때', ci:'재지 않은 것이 있거나, 의식이 흐리거나, 다친 곳이 있는 환자', src:'L119', run:(p,S,par)=>{
  const m = S.sc.mild, bad = !m || !m.ok ? '' : m.ok(p,S); if (!m || !m.ok) { p.out={ k:'dead', t:'현장에 남겨진 뒤 사망' }; missionFail({ kind:'dead', title:'남겨 두고 온 환자가 위독해졌습니다', text:(m&&m.lost)||'한 시간 뒤 같은 곳에서 다시 신고가 들어왔습니다. 환자는 이미 숨을 쉬지 않았습니다.', why:(m&&m.why)||'응급 환자를 현장에 두고 떠났습니다.', tip:'의식이 온전하지 않거나 다친 곳이 있으면 술에 취했더라도 이송합니다.' }); return { msg:'' }; }
  if (bad) err('crit','확인하지 않고 이송을 거절',bad,p); S.flags.leave=S.t; S.flags.leaveSay=par.say||0; if (par.say) err('warn','환자에게 상처 주는 말로 마무리','거절할 때도 재 본 결과와 갈 수 있는 병원, 다시 전화해야 하는 경우를 차분히 알려야 합니다.',p); S.over=true; S.ff=0; settle(); UI.end(); return { msg:'응급이 아님을 설명하고 갈 수 있는 병원을 알려 드렸습니다.', re:'' }; } });

/* --- 병원 간 이송 장비 --- */
A('pump','meds','약물 주입기 확인','속도 · 배터리 · 줄 꺾임',10,{ need:[p=>p.dev.pump?null:'연결된 약물 주입기가 없습니다.'], ind:'떠나기 전, 옮긴 뒤, 경보가 울릴 때', src:'XFER', run:(p,S)=>{ const q=p.dev.pump, was=q.on; p.pumpChk=S.t; if (!was) { q.on=true; q.bat=100; q.fix=(q.fix||0)+1; return { msg:`${q.why||'주입이 멈춰 있었습니다.'} 새 배터리로 바꾸고 같은 속도로 다시 넣습니다.`, re:'', next:'1분 뒤 혈압' }; } return { msg:`${q.n} 주입 중. 속도는 인계받은 그대로이고 줄이 꺾이지 않았습니다. 배터리 ${Math.round(q.bat)}%.`, re:'', side:q.bat<40?'배터리가 얼마 남지 않았습니다. 예비 배터리를 옆에 둡니다.':'' }; } });
const tubeCm = p => p.def.sex === 'F' ? 21 : 23;
A('dope','airway','튜브와 호흡기 점검','빠짐 · 막힘 · 기흉 · 기계',12,{ need:[p=>p.dev.ett||p.dev.sga||p.tubeOut?null:'기도에 넣은 튜브가 없습니다.'], ind:'기계호흡 중 산소포화도가 떨어지거나 경보가 울릴 때, 옮길 때마다', src:'XFER', run:(p,S)=>{ p.dopeAt=S.t;
  if (p.tubeOut) { p.tubeOut=0; p.dev.ett=null; p.dev.vent=null; p.c.fb=0; p.tubeFix=S.t; return { msg:`입술에서 ${tubeCm(p)} cm이던 눈금이 ${tubeCm(p)-8} cm까지 밀려 나왔고 EtCO₂ 파형이 없습니다. 튜브를 뺐습니다.`, re:'', side:'스스로 쉬는 숨이 거의 없습니다.', next:'바로 백밸브마스크로 환기' }; }
  if (p.c.secret>.28) return { msg:`눈금은 ${tubeCm(p)} cm 그대로입니다. 튜브 안에서 그르렁거리고 백을 눌러 보니 뻑뻑합니다. 가래에 막혔습니다.`, re:'', next:'흡인' };
  if (S.gear&&S.gear.dry) return { msg:'튜브는 제자리이고 막히지 않았습니다. 산소통 압력이 0입니다.', re:'', next:'산소통 바꾸기' };
  return { msg:`눈금 ${tubeCm(p)} cm, 양쪽 가슴이 같이 움직이고 EtCO₂ 파형이 네모나게 나옵니다. 기계 경보도 없습니다.`, re:'' }; } });
Object.assign(GUIDE, {
  lift:['다리를 누르던 것을 치우기 직전',['수액을 먼저 넣기 시작합니다','심전도와 패드를 붙입니다','구조대와 셋을 세고 함께 듭니다'],'들자마자 혈압과 심전도를 봅니다','오래 눌린 근육에서 칼륨이 한꺼번에 나와 심장이 멈출 수 있습니다.'],
  refuse:['응급이 아니라고 모두 확인한 뒤',['의식, 혈압, 산소, 체온을 재고 결과를 알려 줍니다','문 연 병원과 다시 전화할 때를 알려 줍니다','거절한 까닭을 확인서에 적습니다'],'환자가 설명을 이해했는지 봅니다','다음 위급한 사람에게 갈 수 있습니다.'],
  pump:['약이 계속 들어가는 환자를 옮길 때',['속도가 인계받은 것과 같은지 봅니다','배터리와 줄을 확인합니다'],'멈췄다면 고친 뒤 1분 안에 혈압을 잽니다','승압제가 끊기면 몇 분 안에 혈압이 무너집니다.'],
  dope:['기계로 숨 쉬는 환자의 산소가 떨어질 때',['빠졌는지 눈금을 봅니다','막혔는지 백을 눌러 봅니다','양쪽 가슴이 같이 움직이는지 봅니다','기계와 산소를 봅니다'],'고친 뒤 산소포화도와 EtCO₂','원인을 순서대로 찾으면 빨리 고칠 수 있습니다.']
});
const newUnit = sc => ({ trap:sc.trap ? { on:true, t:sc.trap.t, at:sc.trap.at || 90, p:sc.trap.p || 0 } : null, tense:sc.tense ? { n:0, until:0 } : null });
/* 조용한 이송 구간 넘기기 : 달라지는 것이 생기면 바로 멈춘다 */
function jumpAhead(max){
  if (!S || !S.trans || S.tev || S.pts.some(p => p.ar && !p.gone)) return null; const t0 = S.t, v0s = S.pts.map(p => ({ s:p.v.sbp, o:p.v.spo2, g:p.v.gcs })), n0 = S.log.filter(l => l.k === 'evt').length;
  while (S && !S.over && S.trans && S.t - t0 < (max||180) && S.eta > 1) { tick(.5); if (S.tev || S.sg && S.sg.cur || S.log.filter(l => l.k === 'evt').length > n0) break; if (S.pts.some((p,i) => !p.hidden && !p.gone && (p.ar || p.v.spo2 < 90 && v0s[i].o >= 90 || p.v.sbp < 90 && v0s[i].s >= 90 || p.v.gcs < v0s[i].g - 1.5))) break; if (Object.values(S.actors).some(x => x.task && x.task.id === 'cpr')) break; }
  return S ? S.t - t0 : 0;
}
/* 소음 때문에 청진이 안 되는 곳 : 갑판, 공장, 헬기 */
const deafNow = p => !!(S.fld && S.fld.noise && (onSite(p) || S.fld.ride !== 'amb'));
/* --- 초급 안내 : 특수한 상황에서 다음 한 가지. late 0 은 먼저 할 일, 1 은 기본 평가 뒤에 할 일 --- */
function unitNext(p, T, need, late){
  const C = S.sc, d = p.done, g1 = S.grade === 1, m = C.mild, q = p.dev.pump, tr = S.trap, on = tr && tr.on && p.i === tr.p, put = (id, t, r) => T.push(r ? [id, t, r] : [id, t]);
  const last = id => S.acts.reduce((m,a) => a.ok && a.id === id && a.p === p.i ? Math.max(m,a.t) : m, -1);
  const seen = (id, n) => S.acts.filter(a => a.ok && a.id === id && a.p === p.i).length >= (n||1);
  if (!late) {
    if (p.def.drown && p.ar && p.ar.seen && !p.dev.bvm && !p.dev.vent) put('bvm', '물에 빠져 숨이 먼저 막혔습니다. 환기부터 시작하세요.');
    if (p.ar) { if (p.ar.seen && cprActor(p) && soaked(p) && p.clothed) put('expose', '패드가 붙도록 젖은 옷을 벗기고 가슴을 닦으세요.'); return; }
    if (p.tubeOut) put('dope', '호흡기 경보입니다. 튜브부터 확인하세요.'); if (q && !q.on) put('pump', '약물 주입기가 멈췄습니다. 줄과 배터리를 보세요.');
    if (p.def.dive) { if (!p.dev.o2) put('o2', '포화도가 정상이어도 고농도 산소를 주세요.'); if (!S.trans && p.posture !== 'supine') put('pos', '앉히지 말고 바로 눕히세요.'); }
    if (soaked(p) && p.clothed && !p.ar) put('expose', '젖은 옷을 벗기고 물기를 닦으세요.');
    if (coldCase(p) && !soaked(p) && !p.dev.blanket) put('warm', '마른 담요로 감싸세요.');
    if (coldCase(p)) { p.m.temp || put('temp', '체온을 재세요.'); p.mon.ecg || put('ecg', '차가운 심장은 갑자기 떨릴 수 있습니다. 심전도를 붙이세요.'); }
    if (on) { p.mon.ecg || put('ecg', '들어 올리기 전에 심전도를 붙이세요.'); if (g1) { need('iv'); p.dev.iv || put('iv', '들어 올리기 전에 정맥로를 확보하세요.'); if (!p.dev.bag && !(p.fluid >= 300)) { need('fluid'); put('fluid', '들어 올리기 전에 수액을 넣으세요.'); } } else if (!S.flags.support) put('support', '수액을 넣을 수 있는 1급 대원을 불러 주세요.'); if (p.fluid >= 300) put('lift', '구조대와 박자를 맞춰 들어 올리세요.'); }
    if (tr && tr.off && p.i === tr.p && !(p.m.sbp && p.m.sbp.t > tr.off)) put('nibp', '빼낸 직후입니다. 혈압과 심전도를 바로 다시 보세요.');
    return;
  }
  if (p.ar) { if (coldCase(p) && !p.dev.blanket) put('warm', '압박하는 가슴만 두고 몸을 감싸세요.'); if (p.def.hist.other && !d.collat) put('collat', '물에 얼마나 있었는지, 언제 멈췄는지 물어보세요.'); return; }
  if (C.xfer && !S.trans) { d.dope || put('dope', '떠나기 전에 튜브 깊이와 호흡기를 확인하세요.'); if (!d.nibp) put('nibp', '떠나기 전 혈압을 재 두세요.'); }
  if (C.xfer && p.loaded && !(p.pumpChk > p.loaded)) put('pump', '옮기면서 줄이 눌리지 않았는지 주입기를 확인하세요.');
  if (S.tense) { d.disab || put('disab', '동공과 의식을 확인하세요.'); p.m.glu || put('bst', '취한 것처럼 보여도 혈당을 재세요.'); if (S.trans && last('disab') < S.depT) put('disab', '동공이 달라졌는지 다시 보세요.'); }
  if (p.def.dive) { if (!seen('cms') || S.trans && last('cms') < S.depT) put('cms', seen('cms') ? '팔다리 힘이 달라졌는지 다시 보세요.' : '팔다리 힘과 감각을 확인하세요.'); }
  if (p.def.legFx && !p.find.fx && !on) put('exam', '다리를 검진하세요.', 'legL');
  if (p.find.fx && !p.splinted && !on) { seen('cms') || put('cms', '부목을 대기 전에 발끝 맥박과 감각을 보세요.'); put('splint', '위아래 관절까지 부목으로 고정하세요.'); }
  if (p.splinted && last('cms') < p.splinted) put('cms', '부목을 댄 뒤 발끝을 다시 보세요.');
  if (p.def.burnAt && !p.find.burn) put('exam', '전기가 들어간 손을 살펴보세요.', p.def.burnAt);
  if (!S.trans && S.fld && S.fld.way[0] === 'slope' && !S.fld.sup) put('support', '비탈에서 함께 들 사람을 부르세요.');
  if (p.def.bestPos === 'recovery' && p.v.gcs < 13 && p.posture !== 'recovery' && !p.def.needCsp && !p.loaded) put('pos', '토하거나 침이 고여도 기도가 막히지 않게 옆으로 눕히세요.');
  if (p.def.cool && !p.dev.blanket) put('warm', '보온하세요.');
  if (C.multi && p.i && !p.dev.o2 && !p.dev.bvm && C.cat === '중독') put('o2', '구하러 들어갔던 사람에게도 산소를 주세요.');
  if (m && m.ok) { m.need.forEach(k => d[k] || put(k, `${ACT[k].nm} 결과가 아직 없습니다.`)); canTalk(p) && !(p.known.sx && (p.known.pmh || p.known.meds)) && put('talk', '언제부터 아픈지, 앓는 병이 있는지 물어보세요.'); d.calm || put('calm', '맞서지 말고 낮은 목소리로 말하세요.'); if (!m.ok(p, S)) put('refuse', '모두 정상입니다. 결과와 갈 수 있는 병원을 설명하고 마치세요.'); }
}
/* --- 힌트 : 눈에 보이는 것과 이미 잰 값만 쓴다 --- */
function unitHints(p, add){
  const v = p.v, d = p.done, T = S.trap, q = p.dev.pump, g1 = S.grade === 1, m = S.sc.mild, cold = coldCase(p);
  if (S.tense && tenseNow(p)) add(90.5, 'tense', '환자가 흥분해 있습니다', ['주먹을 쥐고 대원을 노려봅니다', S.tense.n ? '방금 손을 쳐 냈습니다' : ''], ['calm', S.tense.n ? 'support' : ''], '주먹을 푸는지, 목소리가 낮아지는지');
  if (T && T.on && p.i === T.p) add(82.5, 'trap', T.t, [S.t < T.at ? '구조대가 유압 장비를 놓고 있습니다' : '구조대가 들어 올릴 준비를 마쳤습니다', p.fluid || p.dev.bag ? '수액이 들어가고 있습니다' : g1 ? '수액이 아직 들어가지 않았습니다' : ''], [p.mon.ecg ? '' : 'ecg', g1 && !p.dev.iv ? 'iv' : '', g1 && p.dev.iv && !p.dev.bag && !(p.fluid >= 300) ? 'fluid' : '', !g1 && !S.flags.support ? 'support' : '', S.t >= T.at && p.fluid >= 300 ? 'lift' : ''], '들어 올린 직후의 심전도와 혈압');
  if (cold && soaked(p)) add(80.9, 'soak', '젖은 옷이 몸을 식히고 있습니다', ['옷에서 물이 떨어집니다', p.m.temp ? `체온 ${p.m.temp.v}℃` : ''], ['expose','temp'], '떨림이 있는지, 말이 또렷한지');
  else if (cold && !p.dev.blanket) add(79.5, 'chill', '몸이 차갑게 식었습니다', [v.temp < 32 ? '떨지도 않고 움직임이 느립니다' : '이가 부딪힐 만큼 떨고 있습니다', p.m.temp ? `체온 ${p.m.temp.v}℃` : ''], ['warm', p.m.temp ? '' : 'temp', p.mon.ecg ? '' : 'ecg'], '눕힌 채로 천천히 움직이기');
  if (q && !q.on) add(92.5, 'pump', '약물 주입기가 멈췄습니다', [q.why || '화면에 빨간불이 깜박입니다', bpSay(p)], ['pump'], '1분 뒤 혈압이 다시 오르는지');
  if (p.tubeOut) add(95, 'tube', '호흡기가 경보를 울립니다', ['가슴이 움직이지 않습니다', spText(p)], ['dope'], '빠짐, 막힘, 기흉, 기계 순서로 확인');
  else if (p.dev.ett && p.dev.vent && p.c.secret > .28) add(91.5, 'plug', '호흡기 압력이 높아졌습니다', ['튜브 안에서 그르렁거립니다', spText(p)], [p.dopeAt && S.t - p.dopeAt < 90 ? 'suction' : 'dope', 'suction'], '흡인한 뒤 산소포화도');
  if (p.def.dive && (!p.dev.o2 || p.posture !== 'supine')) add(81.7, 'dive', '몸속에 질소 방울이 생겼을 수 있습니다', ['깊은 곳에서 급하게 올라왔습니다', p.dev.o2 ? '' : '아직 산소를 마시지 않습니다'], ['o2', p.posture !== 'supine' ? 'pos' : ''], '저림과 힘 빠짐이 번지는지');
  if (m && m.ok && !p.loaded && !S.trans) { const L = (m.need||[]).filter(k => !d[k]); if (L.length) add(72, 'mildq', '응급인지 아직 알 수 없습니다', ['재지 않은 것이 남아 있습니다'], L.slice(0,3), '하나도 빠뜨리지 않고 재기'); else if (!m.ok(p, S)) add(77.5, 'mild', '잰 값이 모두 정상입니다', [bpSay(p), spText(p), p.m.temp ? `체온 ${p.m.temp.v}℃` : ''], ['refuse'], '환자가 설명을 알아들었는지'); }
}

/* =====================================================================
   2d. 전술 사건(TCCC)의 행동 차례 : MARCH
   전술 사건에서는 1차 평가와 처치 갈래를 M A R C H 로 다시 묶고 이름도 그에 맞춘다. 행동의 내용과 채점 번호는 그대로다
   근거 : TCCC Guidelines, CoTCCC, 2026-05-01 (전술 현장 처치)
   ===================================================================== */
const tacNow = () => typeof S !== 'undefined' && !!S && !!S.sc.tac;
// [갈래, 이름, 색을 빌려 올 원래 갈래, 그림]. 행동의 색은 원래 갈래가 아니라 지금 들어 있는 갈래를 따라, 한 갈래 안은 한 색이고 M A R C H 는 서로 다르다
const TACCAT = [['scene','현장','scene','eye'],['m','M 대량출혈','circ','drop'],['a','A 기도','airway','mouth'],['r','R 호흡','vitals','lungs'],['c','C 순환','primary','heart'],['h','H 체온·머리','trauma','blanket'],['exam','2차 평가','exam','body'],['meds','약물','meds','pill'],['move','후송','move','van']];
const TACOF = {}; Object.entries({ scene:'avpu', m:'bleed tq tq2 tqcheck press pack expose', a:'airway jaw htcl suction backblow sweep opa npa sga ett pos', r:'breath seal burp needle lung spo2 etco2 o2 bvm bvm_stop vent', c:'circ pulsebr nibp ecg ecg12 iv blood fluid txa binder legs_garment cpr cpr_stop aed analyze', h:'warm temp disab cool cspine collar board safe_sz', exam:'reass bst splint dress amput' }).forEach(([k, l]) => l.split(' ').forEach(i => { TACOF[i] = k; }));
const catList = () => tacNow() ? TACCAT : CATS, catOf = a => tacNow() ? TACOF[a.id] || a.cat : a.cat, catRow = k => tacNow() && TACCAT.find(x => x[0] === k), catCol = k => CCOL[(catRow(k) || [0,0,k])[2]], catIc = k => (catRow(k) || [0,0,0,CIC[k]])[3], actCol = a => catCol(catOf(a));
const TACORD = Object.keys(TACOF), tacSort = (a, b) => (TACORD.indexOf(a.id) + 99)%99 - (TACORD.indexOf(b.id) + 99)%99;
Object.entries({ bleed:'대량출혈 확인 (M)', expose:'숨은 상처 찾기 (M)', airway:'기도 확인 (A)', breath:'호흡 확인 (R)', circ:'순환 확인 (C)', disab:'머리 손상 확인 (H)', warm:'저체온 막기 (H)' }).forEach(([id, n]) => { const o = ACT[id].nm; Object.defineProperty(ACT[id], 'nm', { get:() => tacNow() ? n : o, enumerable:true, configurable:true }); });
// 전체 재평가도 같은 차례로 읽는다. x 는 abcde() 가 돌려준 값
const ABNM = { A:'기도', B:'호흡', C:'순환', D:'의식', E:'체온', M:'대량출혈', R:'호흡', H:'체온·머리' };
function marchOf(p, x){ const b = p.c.bleedExt, C = x.C[0].replace(' · 출혈 계속', ''), v = p.v.sbp; return { M:b > 25 ? ['피가 계속 남',0] : b > 5 ? ['조금씩 배어 나옴',1] : ['멎어 있음',2], A:x.A, R:x.B, C:[C, v < 70 ? 0 : /약함|뜨거움/.test(C) ? 1 : 2], H:[`${x.E[0]} · ${x.D[0]}`, Math.min(x.D[1], x.E[1])] }; }

/* =====================================================================
   10. 시나리오 데이터 (모든 인물·병원·사건은 가상)
   rub: 채점 항목 [영역, 배점, 항목, 이유, 판정함수]
   ===================================================================== */
const at=(p,id)=>p.done[id]===undefined?Infinity:p.done[id];
const by=(p,id,s)=>at(p,id)<=s;
// 지혈대까지 걸린 시간. 현장 안전을 확인하고 환자에게 다가간 때부터 잰다
const tqIn=(p,s)=>at(p,'tqFirst')-(S.flags.scene||0)<=s;
const before=(p,a,b)=>at(p,a)<at(p,b);
const QS=[ ['sx','증상 (S)','지금 어디가 가장 불편하세요?'],['event','경위 (E)','어떻게 하다가 이렇게 되셨어요?'],['onset','시작 (O)','언제부터 그러셨어요?'],['provoke','악화·완화 (P)','어떻게 하면 더 심해지거나 나아져요?'],['quality','양상 (Q)','어떤 느낌으로 아프세요?'],['radiate','방사 (R)','다른 곳으로 뻗치나요?'],['severity','강도 (S)','가장 심한 통증이 10이면 지금은 몇 점이에요?'],['allergy','알레르기 (A)','약이나 음식 알레르기가 있으세요?'],['meds','복용약 (M)','평소 드시는 약이 있나요? 최근에 새로 드신 약은요?'],['pmh','과거력 (P)','앓고 있는 병이나 수술받은 적이 있나요?'],['last','마지막 식사 (L)','마지막으로 드신 게 언제예요?'] ];
const Q_PDE=['pde5','발기부전 치료제','질산염 투여 전에 꼭 여쭙는 질문입니다. 비아그라 같은 약을 최근 이틀 안에 드셨어요?'];
const Q_LKW=['lkw','마지막 정상 시각','마지막으로 멀쩡한 모습을 본 게 정확히 몇 시예요?'];
const COMMON_RUB=[ ['안전',4,'보호장비와 현장 안전을 먼저 확인','구급대원이 다치면 환자도 도울 수 없습니다.',(p,S)=>!!S.flags.scene&&!S.flags.sceneSkip&&!S.flags.ppeLate],
  ['이송',4,'병원에 사전 연락','도착 전에 치료팀이 준비할 수 있습니다.',(p,S)=>!!S.flags.notify],
  ['이송',4,'이송 중 전체 재평가','처치 효과와 악화는 다시 재 봐야 알 수 있습니다.',(p,S)=>!!S.flags.transRe],
  ['처치',14,'심정지 발생 후 15초 안에 가슴압박','압박이 끊긴 시간만큼 생존 가능성이 줄어듭니다.',p=>{ const a=p.def.arrest?null:p.ar||p.arHist; return a?!!a.cprAt&&a.cprAt-a.t0<=15:null; }],
  ['처치',16,'심실세동 발생 후 2분 안에 제세동','패드를 붙이고 바로 분석합니다. 늦어질수록 성공률이 떨어집니다.',p=>{ const a=p.def.arrest?null:p.ar||p.arHist; return a&&a.r0==='VF'?!!a.shockAt&&a.shockAt-a.t0<=120:null; }],
  ['처치',10,'심정지 중 환기 시행','압박과 함께 산소를 공급합니다.',p=>{ const a=p.def.arrest?null:p.ar||p.arHist; return a?S.acts.some(x=>x.p===p.i&&x.id==='bvm'&&x.ok&&x.t>=a.t0)||!!p.dev.vent||!!p.dev.bvm:null; }] ];

const CASES=[
/* ---- 1 ---- */
{ id:'EF-01', title:'헬스장에서 쓰러진 남성', cat:'심정지', lv:'기본', est:'6~9분', xp:180, env:'gym', time:'19:42', place:'헬스장 러닝머신 구역',
  dispatch:'58세 남성, 러닝머신에서 갑자기 쓰러짐. 의식 없음. 직원이 가슴압박 중이라고 함.', goal:'심정지 인지, 고품질 가슴압박, 조기 제세동, 팀 역할 분담',
  hz:{ rush:{ title:'러닝머신에 발이 걸렸습니다', text:'돌아가는 벨트를 밟고 넘어졌습니다. 일어나 전원을 끄는 동안 압박 시작이 25초 늦어졌습니다.', fx:p=>{ if (p.ar) p.ar.noflow+=25; } } },
  scene:{ q:'러닝머신이 아직 돌아가고 바닥에 물이 흘러 있습니다. 무엇부터 할까요?', o:[['러닝머신 전원을 끄고 넓고 마른 바닥으로 옮긴다',1],['바로 환자에게 뛰어든다',0,'움직이는 기구에 대원이 다칠 수 있습니다.']] }, sceneText:'러닝머신을 끄고 환자를 마른 바닥으로 옮길 공간을 확보했습니다.',
  mechText:'직원: "뛰다가 갑자기 풀썩 쓰러졌어요. 2분쯤 됐어요." 외상 흔적은 없습니다.', clue:[{ k:'event', t:'러닝머신에서 뛰다가 갑자기 쓰러짐(목격됨, 약 2분 전)' }],
  patients:[{ name:'한○○', age:58, sex:'M', wt:78, look:{ hair:'#3b3b3f', skin:'#e8b996', shirt:'#4b7f9e', bald:.3, hs:'side', top:'tee' }, arrest:{ rhythm:'VF', noflow:70, cause:'심근경색 의심', rosc:{ minShocks:2 } }, pupil:'양쪽 5 mm, 반응 느림', ecg12:'V1~V4 ST 분절 상승',
    hist:{ other:{ who:'헬스장 직원', a:{ sx:'쓰러지기 전에 가슴이 답답하다고 하셨어요.', onset:'10분 전쯤부터 가슴을 문지르셨어요.', pmh:'고혈압이 있다고 들었어요.', meds:'혈압약 드신다고 했어요. 다른 건 몰라요.', allergy:'그건 모르겠어요.' }, conf:{ pmh:'부분 확인', meds:'부분 확인', allergy:'미확인' } } } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:9, tags:['심혈관중재 24시간','목표체온조절','ECMO'], ok:2, why:'심정지 후 원인 치료와 집중치료가 모두 가능합니다.' },{ n:'중앙병원', eta:4, tags:['지역응급의료기관','심혈관중재 불가'], ok:0, why:'ROSC 후 심혈관중재가 불가능해 재이송이 필요합니다.' },{ n:'서부병원', eta:13, tags:['지역응급의료센터','심혈관중재 주간만'], ok:1, why:'야간에는 심혈관중재가 지연될 수 있습니다.' }],
  imp:['급성심근경색에 의한 심정지 의심','저혈당 혼수','뇌전증 발작','열사병'], impOk:0,
  rub:[ ['평가',10,'도착 후 1분 안에 심정지 확인','무반응·비정상 호흡·무맥은 10초 안에 판단합니다.',(p,S)=>p.ar&&p.ar.seenAt<=60||p.arHist&&p.arHist.seenAt<=60],
    ['처치',12,'확인 즉시 가슴압박 시작','압박이 끊긴 시간만큼 생존 가능성이 줄어듭니다.',p=>{ const a=p.ar||p.arHist; return a&&a.cprAt&&a.cprAt-a.seenAt<12; }],
    ['시간',14,'2분 30초 안에 첫 제세동','심실세동의 핵심 치료는 조기 제세동입니다.',p=>{ const a=p.ar||p.arHist; return a&&a.shockAt&&a.shockAt<=150; }],
    ['처치',8,'BVM으로 환기 시행','30:2 또는 전문기도기 후 6초마다 1회 환기합니다.',p=>at(p,'bvm')<Infinity],
    ['처치',8,'2분 주기로 반복 분석·제세동','지속되는 심실세동은 2분마다 확인합니다.',p=>{ const a=p.ar||p.arHist; return a&&(a.shocks>=2); }],
    ['처치',8,'제세동 실패 후 에피네프린 (1급)','초기 제세동 실패 후 1 mg을 3~5분 간격으로 투여합니다.',(p,S)=>S.grade===2?null:at(p,'epi')<Infinity],
    ['평가',8,'ROSC 후 12유도·혈압 재평가','회복 직후가 재정지 위험이 가장 큽니다.',(p,S)=>!p.arHist?null:(S.grade===2||p.find.ecg12&&p.find.ecg12>p.roscAt)&&p.m.sbp&&p.m.sbp.t>p.roscAt] ],
  teach:'목격된 심실세동은 압박과 제세동이 거의 전부입니다. 약물과 전문기도기는 압박을 멈추지 않는 범위에서 더합니다.', refs:['K25','AHA','L14'] },
/* ---- 2 ---- */
{ id:'EF-02', title:'명치가 답답한 택시기사', cat:'심혈관', lv:'중급', est:'8~11분', xp:200, env:'street', time:'06:20', place:'택시 승강장',
  dispatch:'62세 남성, 40분 전부터 체한 듯한 명치 통증과 식은땀. 의식 있음.', goal:'비전형 심근경색 인지, 질산염 금기 확인, 심혈관중재 병원 이송',
  hz:{ rush:{ fail:1, kind:'car', title:'차에 치였습니다', text:'구급차로 뒤를 막지 않은 채 차도 쪽 문으로 다가가다가 뒤따르던 차량에 치였습니다.', why:'도로 현장에서는 구급차를 방패로 세우고 통제를 확보한 뒤 차도 반대쪽으로 접근합니다.' } },
  scene:{ q:'환자는 도로변에 정차한 택시 운전석에 있습니다.', o:[['구급차를 뒤에 세워 막고 시동을 끈 뒤 인도 쪽으로 접근',1],['차도 쪽 문을 열고 바로 접근',0,'뒤따르는 차량에 치일 위험이 있습니다.']] }, sceneText:'구급차로 뒤쪽 차선을 막고 택시 시동을 껐습니다.',
  mechText:'대시보드에 소화제 봉지와 니트로글리세린 통이 있습니다. 조수석에는 약국 봉투가 있습니다.', clue:[{ f:'ownNtg', k:'meds', t:'니트로글리세린 설하정 통(본인 이름), 소화제' }],
  patients:[{ name:'오○○', age:62, sex:'M', wt:74, posture:'fowler', bestPos:'fowler', look:{ hair:'#8b8d92', skin:'#e2b08c', shirt:'#d8d2c2', must:true, hs:'side', top:'vest' }, base:{ hr:50, sbp:124, rr:15 }, c:{ pump:.9, pain:6.5, anx:1.4, lung:.05 }, rv:true, pde5:true, clammy:2, ecg12:'II, III, aVF ST 분절 상승, III > II (하벽 심근경색, 우심실 침범 의심)', ecgKey:'inf',
    hello:{ A:'아이고… 체했나 봐요. 여기, 명치가 꽉 막힌 것 같아.' },
    exam:{ chest:{ t:'눌러도 통증이 심해지지 않습니다. 식은땀으로 젖어 있습니다.', re:'눌러서 아픈 게 아니라… 속에서 조여요.' }, abd:{ t:'명치에 압통이 없고 배는 부드럽습니다.', re:'배를 누르는 건 안 아파요.' }, neck:{ t:'목정맥이 팽대되어 있습니다.', f:'jvd' }, legR:'종아리 부종과 압통이 없습니다.' },
    hist:{ me:{ sx:'명치가 꽉 막힌 것 같고 속이 울렁거려요. 식은땀이 계속 나요.', event:'손님 기다리다가 갑자기 그랬어요. 뭘 잘못 먹었나…', onset:'한 40분 됐어요. 가만히 있었는데 시작됐어요.', provoke:'소화제 먹어도 똑같아요. 뭘 해도 안 나아져요.', quality:'누가 가슴을 돌로 누르는 것 같아요.', radiate:'왼쪽 턱이랑 어깨가 뻐근해요.', severity:'한 8점은 되는 것 같아요.', allergy:'알레르기는 없어요.', meds:'고지혈증약 먹고, 저 니트로는 작년에 병원에서 받은 거예요.', pmh:'작년에 협심증 진단 받았어요. 당뇨도 좀 있고.', last:'새벽 5시에 김밥 한 줄 먹었어요.', pde5:'…그걸 왜… 어젯밤에 비아그라 한 알 먹었어요. 집사람한텐 말하지 마세요.' } } }],
  extraQ:[Q_PDE], events:[{ trans:.45, prob:.4, when:p=>!p.ar&&!p.arHist, run:p=>{ startArrest(p,'VF',{ cause:'급성심근경색' }); } }, { trans:.4, when:p=>!p.ar&&!p.arHist, run:p=>{ p.c.pump=.74; tevent(p,'혈압 저하','환자가 하품을 하며 "어지럽다"고 말합니다. 얼굴이 창백해졌습니다.',q=>q.m.sbp&&q.m.sbp.t>S.tev.t&&(q.posture==='supine'||q.posture==='legs'||q.dev.bag||q.ar||q.arHist),'혈압을 다시 재고 눕히거나 지시받은 수액을 투여하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:12, tags:['심혈관중재 24시간','심장중환자실'], ok:2, why:'ST 분절 상승 심근경색은 지체 없는 관상동맥중재술이 필요합니다.' },{ n:'새봄내과의원', eta:3, tags:['외래','내시경'], ok:0, why:'응급 관상동맥중재술과 소생 역량이 없습니다.' },{ n:'동부병원', eta:7, tags:['지역응급의료기관','심혈관중재 불가'], ok:0, why:'가깝지만 재이송으로 재관류가 늦어집니다.' }],
  imp:['급성 하벽 심근경색(우심실 침범 의심)','급성 위염','불안정 협심증, 우심실 정상','대동맥박리'], impOk:0,
  rub:[ ['평가',10,'10분 안에 12유도 심전도 (1급)','첫 접촉 후 10분 이내 심전도가 병원 재관류 시간을 줄입니다.',(p,S)=>S.grade===2?null:S.acts.some(a=>a.id==='ecg12'&&a.ok&&a.t<=600)],
    ['소통',10,'질산염 전 발기부전 치료제 복용 확인','묻지 않으면 환자가 먼저 말하지 않는 정보입니다.',p=>!!p.known.pde5],
    ['처치',14,'니트로글리세린을 투여하지 않음','실데나필 복용과 우심실 침범 의심, 두 가지 금기가 있습니다.',p=>!p.ntgN],
    ['평가',8,'통증 OPQRST 4항목 이상','턱·어깨 방사통과 식은땀이 소화불량과 다른 단서입니다.',p=>['onset','provoke','quality','radiate','severity'].filter(k=>p.known[k]).length>=4],
    ['평가',6,'혈압과 심전도 연속 감시','심근경색 초기에는 언제든 심실세동이 올 수 있습니다.',p=>p.mon.ecg&&!!p.m.sbp],
    ['시간',10,'현장 체류 12분 이내 출발','심근은 시간이 지날수록 괴사합니다.',(p,S)=>S.depT<=720],
    ['이송',12,'심혈관중재 가능 병원 선정','가까운 병원보다 바로 치료할 수 있는 병원입니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'하벽 심근경색에서는 우심실 침범을 먼저 의심합니다. 이때 전부하에 의존하므로 질산염이 위험합니다. 환자가 약통을 갖고 있어도 금기를 확인해야 합니다.', refs:['NTG','L14','L42'] },
/* ---- 3 ---- */
{ id:'EF-03', title:'식사 후 숨이 막히는 여성', cat:'알레르기', lv:'기본', est:'6~9분', xp:180, env:'indoor', time:'12:35', place:'해산물 식당',
  dispatch:'27세 여성, 새우 요리를 먹고 10분 뒤부터 두드러기와 호흡곤란.', goal:'아나필락시스 조기 인지와 에피네프린 우선 투여, 재투여 판단',
  hz:{ rush:{ title:'손님들에게 길이 막혔습니다', text:'통로를 확보하지 않고 들어가 테이블과 구경하던 손님 사이에 끼었습니다. 장비를 두 번 나눠 옮기느라 시간이 지났습니다.', fx:p=>{ p.c.vaso=Math.min(1,p.c.vaso+.05); } }, wrong:{ title:'환자가 주저앉았습니다', text:'손님들이 일으켜 세우자 환자의 얼굴이 하얘지며 주저앉았습니다. 쇼크 환자는 세우면 혈압이 급격히 떨어집니다.', fx:p=>{ p.fx.push({ k:'sbp', a:-22, t:S.t, on:1, pk:15, end:240 }); } } },
  scene:{ q:'좁은 식당 안에 손님이 몰려 있습니다.', o:[['식당 직원에게 통로와 공간 확보를 요청한다',1],['손님들에게 환자를 옮겨 달라고 한다',0,'쇼크 환자를 갑자기 일으키면 위험합니다.']] }, sceneText:'손님을 비켜 세우고 처치 공간과 들것 통로를 확보했습니다.',
  mechText:'식탁에 감바스가 반쯤 남아 있습니다. 가방에서 다른 약은 보이지 않습니다.', clue:[{ k:'event', t:'새우 요리 섭취 직후 증상 발생' }],
  patients:[{ name:'윤○○', age:27, sex:'F', wt:55, posture:'sit', bestPos:'legs', look:{ hair:'#2b211e', skin:'#f0c7a6', shirt:'#c96a5b', long:true, hs:'wave', top:'blouse' }, base:{ hr:78, sbp:114, rr:16 }, c:{ vaso:.31, edema:.19, spasm:.18, anx:2.5 }, 
    hello:{ A:'숨이… 목이 붓는 것 같아요… 살려 주세요…', C:'목이… 목이…' },
    exam:{ head:{ t:'눈꺼풀과 입술이 부었습니다.', f:'stridor0', re:'입술이 이상해요… 감각이 없어요.' }, chest:{ t:'가슴과 목에 팽진이 번지고 있습니다.', f:'hives', re:'온몸이 가려워요…' }, neck:{ t:'붉은 두드러기가 있고 목소리가 쉬었습니다.', f:'hives' }, abd:{ t:'배가 꾸르륵거리고 메스꺼워합니다.', re:'토할 것 같아요…' } },
    hist:{ me:{ sx:'숨 쉬기가 힘들고 목이 조여요. 온몸이 가려워요.', event:'새우 먹고 조금 지나서 입술이 간지럽더니…', onset:'10분, 15분 전이요.', allergy:'새우요… 전에는 두드러기만 났어요.', meds:'먹는 약 없어요.', pmh:'어릴 때 아토피요.', last:'지금 막 먹다가요.', severity:'아픈 건 아니고 숨이 막혀요…' }, other:{ who:'동행 친구', a:{ event:'새우 요리 먹고 10분쯤 지나서 얼굴이 빨개졌어요.', allergy:'예전에 새우 먹고 두드러기 난 적 있어요.', meds:'먹는 약은 없는 걸로 알아요.', pmh:'크게 아픈 적은 없어요.' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; const g=p.meds.some(m=>m.n.startsWith('에피네프린 펜')); if (!g) { p.c.vaso=Math.min(.86,p.c.vaso+dt*.00085); p.c.edema=Math.min(.56,p.c.edema+dt*.0005); p.c.spasm=Math.min(.6,p.c.spasm+dt*.0006); } else { p.c.vaso=Math.max(.2,p.c.vaso-dt*.00012); p.c.edema=Math.max(.1,p.c.edema-dt*.0001); p.c.spasm=Math.max(.1,p.c.spasm-dt*.0001); } },
  events:[{ trans:.5, prob:.6, when:p=>!p.ar, run:p=>{ p.c.vaso=Math.min(.8,p.c.vaso+.18); p.c.edema=Math.min(.6,p.c.edema+.12); tevent(p,'증상 재악화','"다시… 목이 조여요." 환자 목소리가 다시 쉬고 두드러기가 번집니다.',q=>q.ar||q.m.sbp&&q.m.sbp.t>S.tev.t&&(q.cnt.epipen>=2||q.dev.bag||q.dev.bvm||q.fluid>100||S.grade===2),'혈압을 재평가하고 의료지도에 따라 재투여 또는 수액을 고려하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:11, tags:['중환자실','기도관리팀'], ok:2, why:'기도부종 악화와 2차 반응까지 대비할 수 있습니다.' },{ n:'중앙병원', eta:5, tags:['지역응급의료기관','응급의학과 전문의'], ok:2, why:'불안정하면 가장 가까운 응급실에서 기도와 순환을 안정시키는 것도 타당합니다.' },{ n:'고운피부과의원', eta:3, tags:['피부과 외래'], ok:0, why:'쇼크와 기도 응급을 치료할 수 없습니다.' }],
  imp:['아나필락시스 쇼크','급성 천식 발작','공황발작','식중독'], impOk:0,
  rub:[ ['시간',18,'5분 안에 에피네프린 근육주사 (1급)','사망을 줄이는 첫 번째 약입니다. 늦을수록 예후가 나쁩니다.',(p,S)=>S.grade===2?null:by(p,'epipen',300)],
    ['평가',8,'피부·기도·호흡·순환 중 2계통 이상 확인','여러 계통 침범이 단순 두드러기와의 차이입니다.',p=>['hives','stridor','wheeze'].filter(k=>p.find[k]).length+(p.m.sbp?1:0)>=2],
    ['처치',8,'바로 눕히고 다리를 올림','갑자기 앉거나 일어서면 심정지가 올 수 있습니다.',p=>['legs','supine'].includes(p.posture)&&at(p,'pos')<Infinity],
    ['처치',8,'고농도 산소 투여','기도부종과 저산소증에 대비합니다.',p=>at(p,'o2')<Infinity||at(p,'bvm')<Infinity],
    ['평가',10,'에피네프린 후 재평가','5~15분 뒤 호전이 없으면 재투여를 판단합니다.',(p,S)=>S.grade===2?null:p.done.epipen&&S.acts.some(a=>a.id==='reass'&&a.t>p.done.epipen)],
    ['소통',6,'원인 물질과 알레르기 병력 확인','병원과 환자 교육에 필요한 정보입니다.',p=>!!p.known.allergy],
    ['시간',8,'2급: 8분 안에 출발','현장에서 투여할 수 없다면 신속 이송이 가장 중요한 처치입니다.',(p,S)=>S.grade===1?null:S.depT<=480] ],
  teach:'두드러기만 보고 기다리지 않습니다. 기도·호흡·순환 중 하나라도 흔들리면 에피네프린이 먼저이고, 산소와 수액은 그다음입니다.', refs:['JEXT','L14','K25'] },
/* ---- 4 ---- */
{ id:'EF-04', title:'횡설수설하는 노인', cat:'의식변화', lv:'기본', est:'5~8분', xp:160, env:'home', time:'10:15', place:'아파트 거실',
  dispatch:'71세 남성, 아침부터 말이 이상하고 화를 냄. 아내는 뇌졸중을 걱정함.', goal:'의식변화에서 혈당 확인, 의식 수준에 맞는 당 투여 경로',
  hz:{ rush:{ fail:1, kind:'knife', title:'과도에 팔을 베였습니다', text:'혼란한 환자가 옆에 있던 과도를 휘둘렀습니다. 팔을 깊게 베여 더는 처치할 수 없습니다.', why:'의식이 흐린 환자는 공격할 의도가 없어도 위험합니다. 주변 물건을 먼저 치웁니다.' }, wrong:{ fail:1, kind:'knife', title:'몸싸움 끝에 다쳤습니다', text:'여럿이 누르자 환자가 더 심하게 저항했고 과도에 대원이 베였습니다.', why:'저혈당 환자를 힘으로 제압하면 흥분이 심해지고 모두가 다칩니다. 거리를 두고 위험물부터 치웁니다.' } },
  scene:{ q:'환자가 소리를 지르며 손을 휘두르고 옆에 과도가 있습니다.', o:[['보호자에게 과도를 치우게 하고 천천히 말을 걸며 접근',1],['여럿이 제압해 묶는다',0,'자극하면 더 흥분하고 다칠 수 있습니다.']] }, sceneText:'과도를 치우고 거리를 두며 낮은 목소리로 접근했습니다.',
  mechText:'식탁에 손대지 않은 아침밥, 인슐린 펜과 혈당 수첩이 있습니다.', clue:[{ k:'pmh', t:'인슐린 펜, 혈당 수첩(당뇨병 추정)' }],
  patients:[{ name:'정○○', age:71, sex:'M', wt:66, look:{ hair:'#d6d6d6', skin:'#dda983', shirt:'#6f7d5c', glasses:true, hs:'recede', top:'cardi' }, base:{ hr:80, sbp:142, rr:16 }, c:{ glu:39, anx:1.5 }, pupil:'양쪽 4 mm, 빛 반사 정상', bestPos:'recovery', clammy:1,
    hello:{ C:'누구야! 내 집에서 나가! …영수냐? 영수야?', A:'어… 119에서 왜 왔어요? 내가 왜 누워 있지?' },
    re:{ bst:{ C:'아! 이 사람이 왜 찔러! 저리 가!' }, spo2:{ C:'이거 뭐야, 안 해! *손을 뿌리친다' }, iv:{ C:'놔! 놓으라고! 아야!' }, o2:{ C:'갑갑해! 치워!' } },
    exam:{ head:'외상 흔적이 없습니다. 이마에 식은땀이 흐릅니다.', armL:{ t:'인슐린 주사 자국은 배에 있습니다. 팔은 정상입니다.' }, abd:{ t:'배꼽 옆에 인슐린 주사 자국이 여러 개 있습니다.', f:'insulin' } },
    hist:{ me:{ sx:'나? 나 멀쩡해… 근데 왜 이렇게 떨리지.', event:'영수가… 밥을… 아니, 몰라!', meds:'약? 약 먹었지… 아닌가…', allergy:'없어, 없어!' }, conf0:'추정', other:{ who:'아내', a:{ event:'아침에 주사 맞고 입맛 없다고 밥을 안 먹었어요. 한 시간쯤 지나서 이상해졌어요.', onset:'9시 넘어서부터요.', pmh:'당뇨 20년, 고혈압이요. 뇌졸중은 없었어요.', meds:'인슐린이랑 혈압약이요. 오늘 아침 7시 반에 맞았어요.', allergy:'없어요.', last:'어제 저녁이 마지막이에요. 아침은 안 먹었어요.', sx:'땀을 비 오듯 흘리고 손을 떨어요.' } } } }],
  tick:(p,S,dt)=>{ if (p.c.gluT==null&&p.c.glu<60) p.c.glu=Math.max(24,p.c.glu-dt*.012); },
  events:[{ trans:.4, when:p=>p.c.glu>=60&&!p.ar, run:p=>{ p.c.glu=Math.min(p.c.glu,84); tevent(p,'다시 식은땀','환자가 "또 손이 떨린다"고 말합니다. 인슐린 효과가 남아 있을 수 있습니다.',q=>q.m.glu&&q.m.glu.t>S.tev.t,'혈당을 다시 측정하세요.'); } }],
  hosp:[{ n:'중앙병원', eta:6, tags:['지역응급의료기관','내분비내과'], ok:2, why:'저혈당 치료와 관찰이 가능합니다.' },{ n:'한빛대학병원 권역응급의료센터', eta:14, tags:['뇌졸중센터','권역응급'], ok:1, why:'가능하지만 저혈당이 교정된 환자에게는 과할 수 있습니다.' },{ n:'늘봄요양병원', eta:4, tags:['요양','응급실 없음'], ok:0, why:'응급 평가가 불가능합니다.' }],
  imp:['저혈당성 의식변화','급성 뇌졸중','알코올 금단','치매 악화'], impOk:0,
  rub:[ ['평가',18,'3분 30초 안에 혈당 측정','의식변화 환자에서 바로 되돌릴 수 있는 원인입니다.',p=>by(p,'bst',210)],
    ['처치',16,'저혈당 확인 후 포도당 정맥 투여 (1급)','의식저하로 삼킬 수 없으면 정맥으로 투여합니다.',(p,S)=>S.grade===2?null:at(p,'dex')<Infinity&&p.done.bst<p.done.dex],
    ['처치',10,'의식저하 상태에서 먹이지 않음','사레와 질식 위험이 있습니다.',(p,S)=>!S.errs.some(e=>/경구/.test(e.text))],
    ['평가',10,'포도당 투여 5분 뒤 혈당·의식 재평가','효과 확인과 재투여 판단에 필요합니다.',(p,S)=>S.grade===2?null:p.done.dex&&p.m.glu&&p.m.glu.t>p.done.dex+60],
    ['평가',6,'뇌졸중 선별검사','저혈당은 뇌졸중처럼 보일 수 있고 함께 있을 수도 있습니다.',p=>at(p,'stroke')<Infinity],
    ['소통',8,'보호자에게 인슐린·식사 확인','환자 진술의 신뢰도가 낮습니다.',p=>at(p,'collat')<Infinity||p.known.meds&&p.known.meds.some(k=>k.src==='아내')] ],
  teach:'의식이 이상하면 혈당부터 잽니다. 의식이 돌아온 뒤에도 인슐린은 계속 작용하므로 다시 측정합니다.', refs:['L14','L42','NJ'] },
/* ---- 5 ---- */
{ id:'EF-05', title:'말을 잇지 못하는 대학생', cat:'호흡곤란', lv:'중급', est:'7~10분', xp:190, env:'home', time:'02:10', place:'원룸',
  dispatch:'19세 여성, 천식 환자. 흡입기를 써도 숨이 차다고 함.', goal:'중증 천식 단계 판단, 기관지확장제, 호흡부전 이행 감시',
  hz:{ rush:{ title:'연기 속에서 숨이 더 막힙니다', text:'향초 연기가 가득한 방에서 처치를 시작했습니다. 환자의 쌕쌕거림이 심해졌습니다.', fx:p=>{ p.c.spasm=Math.min(1,p.c.spasm+.12); } } },
  scene:{ q:'방 안에 향초 연기가 가득하고 고양이가 있습니다.', o:[['향초를 끄고 창문을 열어 환기한다',1],['환자를 바로 눕히고 처치한다',0,'누우면 숨쉬기가 더 힘들고 자극원이 남아 있습니다.']] }, sceneText:'향초를 끄고 환기했으며 고양이를 다른 방으로 옮겼습니다.',
  mechText:'책상에 파란 흡입기(살부타몰)와 거의 빈 스테로이드 흡입기가 있습니다.', clue:[{ f:'ownInh', k:'meds', t:'살부타몰 정량흡입기(본인 처방), 스테로이드 흡입기 거의 비어 있음' }],
  patients:[{ name:'서○○', age:19, sex:'F', wt:52, posture:'sit', bestPos:'sit', look:{ hair:'#4a2f24', skin:'#efc4a2', shirt:'#8d86c9', long:true, hs:'bang', top:'hood' }, base:{ hr:82, sbp:116, rr:17 }, c:{ spasm:.6, anx:2.5 },
    hello:{ A:'숨이… 안… 쉬어져요…', C:'…못… 하겠…' },
    exam:{ neck:'목빗근이 숨 쉴 때마다 튀어나오고 복장뼈 위가 움푹 들어갑니다.', chest:'갈비뼈 사이가 들어가고 가슴이 부풀어 있습니다. 압통은 없습니다.', head:'콧날개가 벌렁거립니다.' },
    hist:{ me:{ sx:'숨이 안 내쉬어져요…', event:'감기 걸리고… 밤에 갑자기…', onset:'두 시간 전부터요…', provoke:'누우면 더… 심해요…', allergy:'고양이 털이요… 약은 없어요.', meds:'파란 거… 열 번은 뿌렸어요…', pmh:'천식… 작년에 중환자실… 갔었어요.', last:'저녁 7시요…' }, other:{ who:'룸메이트', a:{ event:'며칠 감기 기운이 있더니 새벽에 숨소리가 이상했어요.', onset:'자정쯤부터 흡입기를 계속 썼어요.', pmh:'작년에 천식으로 중환자실에 입원한 적 있어요.', meds:'파란 흡입기를 열 번 넘게 뿌렸어요.', allergy:'고양이 알레르기 있는데 고양이를 키워요.', last:'저녁은 7시쯤 먹었어요.' } } } }],
  tick:(p,S,dt)=>{ if (!p.ar&&!p.meds.length) p.c.spasm=Math.min(.86,p.c.spasm+dt*.00028); },
  events:[{ trans:.45, when:p=>!p.ar&&!p.dev.bvm, run:p=>{ p.c.spasm=Math.min(.85,p.c.spasm+.12); tevent(p,'호흡이 다시 거칠어짐','환자가 어깨를 들썩이며 말수가 줄었습니다.',q=>q.ar||at(q,'lung')<Infinity&&S.acts.some(a=>a.t>S.tev.t&&['lung','neb','mdi','bvm'].includes(a.id)),'호흡음을 다시 듣고 기관지확장제 반복이나 환기를 판단하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:12, tags:['호흡기중환자실','소생실'], ok:2, why:'중환자실 입원 병력이 있는 고위험 천식입니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','중환자실 만실'], ok:1, why:'초기 처치는 가능하나 입원 시 재이송이 필요합니다.' },{ n:'열린이비인후과', eta:4, tags:['야간진료'], ok:0, why:'기관삽관과 중환자 치료가 불가능합니다.' }],
  imp:['중증 천식 발작','과호흡증후군','기흉','폐렴'], impOk:0,
  rub:[ ['평가',10,'양쪽 폐 청진','천명음이 줄어드는 것이 호전인지 무음 흉부인지 구분해야 합니다.',p=>by(p,'lung',300)],
    ['처치',14,'6분 안에 기관지확장제','기관지 수축을 직접 풀어 주는 약입니다.',p=>by(p,'neb',360)||by(p,'mdi',360)],
    ['처치',10,'산소 투여 후 SpO₂ 확인','저산소증을 교정합니다.',p=>at(p,'o2')<Infinity&&p.mon.spo2],
    ['처치',8,'앉은 자세 유지','눕히면 횡격막 움직임이 줄어듭니다.',(p,S)=>!S.acts.some(a=>a.id==='pos'&&['supine','legs'].includes(a.par.v)&&!p.arHist)],
    ['평가',10,'약물 투여 후 호흡음 재평가','한 번으로 부족하면 반복합니다.',(p,S)=>{ const d=Math.min(at(p,'neb'),at(p,'mdi')); return d<Infinity&&S.acts.some(a=>['lung','reass','breath'].includes(a.id)&&a.t>d+30); }],
    ['소통',8,'중환자실 입원력 확인','치명적 천식의 대표 위험인자입니다.',p=>!!p.known.pmh],
    ['이송',8,'중환자 치료 가능 병원 선정','악화하면 기관삽관과 중환자실이 필요합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'조용한 가슴, 처지는 의식, 느려지는 호흡은 좋아진 것이 아니라 지친 것입니다. 이때는 BVM 환기를 준비합니다.', refs:['L14','NJ'] },
/* ---- 6 ---- */
{ id:'EF-06', title:'아침에 왼팔이 안 움직여요', cat:'의식변화', lv:'중급', est:'6~9분', xp:190, env:'home', time:'07:50', place:'주택 안방',
  dispatch:'68세 여성, 왼쪽 팔다리에 힘이 없고 말이 어눌함.', goal:'뇌졸중 선별, 마지막 정상 시각 확정, 혈전제거술 가능 병원',
  hz:{ rush:{ title:'계단에서 들것이 걸렸습니다', text:'동선을 보지 않고 올라와 들것이 꺾이는 계단에서 막혔습니다. 다시 내려가 계단용 들것을 가져왔습니다.', fx:p=>{ S.t+=60; } }, wrong:{ fail:1, kind:'fall', title:'환자가 계단에서 굴렀습니다', text:'힘이 빠진 왼쪽 다리가 접히면서 환자와 대원이 함께 넘어졌습니다. 환자는 머리를 다쳤습니다.', why:'편마비 환자는 부축해도 걷게 하지 않습니다. 계단용 들것으로 옮깁니다.' } },
  scene:{ q:'좁은 계단이 있는 2층 주택입니다.', o:[['계단용 들것과 이동 동선을 먼저 확인한다',1],['환자를 부축해 걸어 내려온다',0,'편마비 환자는 넘어지기 쉽습니다.']] }, sceneText:'이동 동선을 확보하고 계단용 들것을 준비했습니다.',
  mechText:'머리맡에 와파린이 아닌 심방세동 약 봉투(아픽사반)가 있습니다. 며칠 치가 남아 있습니다.', clue:[{ k:'meds', t:'아픽사반 봉투, 며칠간 거른 것으로 보임' }],
  patients:[{ name:'임○○', age:68, sex:'F', wt:58, look:{ hair:'#a9a3a0', skin:'#ecc0a0', shirt:'#b98aa3', droop:true, hs:'perm', top:'cardi' }, base:{ hr:88, sbp:182, rr:16 }, c:{ con:.09, glu:128, anx:1 }, af:true, bestPos:'fowler', pool:{ A:['네에… 고마스니다…','어지러어요…','내 소이… 왜 이래요…','*왼쪽 입가로 침이 흐르고, 대답하려 애쓴다.'] },
    cpss:'왼쪽 입꼬리가 처지고 왼팔이 바로 떨어지며 발음이 뭉개집니다. 선별검사 3항목 모두 양성입니다.', cpssRe:'우이… 푸은… 바아… (왼쪽 입꼬리가 움직이지 않는다)',
    hello:{ A:'네에… 소이… 말이… 자 안 나아요…', C:'으음… 여보…' }, pupil:'양쪽 3 mm, 반사 정상. 두 눈이 오른쪽으로 쏠림',
    exam:{ armL:{ t:'왼팔을 들지 못하고 감각이 둔합니다.', f:'weak', re:'이 파이… 내 파 같지 아나요…' }, legL:{ t:'왼다리를 겨우 끌 수 있습니다.', f:'weak' }, head:'외상 흔적이 없습니다. 왼쪽 입꼬리가 처져 있습니다.' },
    hist:{ me:{ sx:'왼쪼기… 히미 업서요…', event:'자다가… 이러나니까…', onset:'어젯바암…? 모르게써요…', lkw:'어젯바암… 자 때는 갠차나써요…', meds:'시장약… 며칠 안 머거써요…', pmh:'부정맥이요…', allergy:'업서요…', severity:'아프진 아나요…' }, conf0:'부분 확인', other:{ who:'남편', a:{ event:'화장실 가려다 주저앉았어요. 왼쪽을 못 써요.', onset:'7시 20분쯤 발견했어요.', lkw:'6시 40분에 물 갖다 달라고 할 때는 말도 잘하고 멀쩡했어요. 시계 봤어요.', pmh:'심방세동이랑 고혈압이요.', meds:'피 묽게 하는 약인데 며칠 안 먹었대요. 마지막이 사흘 전이래요.', allergy:'없어요.', last:'어제 저녁 8시요.', sx:'왼쪽 얼굴도 처졌어요.' } } } }], conflict:['lkw','onset'],
  extraQ:[Q_LKW], events:[{ trans:.5, when:p=>!p.ar, run:p=>{ p.c.con=.3; p.c.secret=.45; tevent(p,'의식 저하와 구토','환자가 갑자기 토하고 눈을 감습니다.',q=>q.c.secret<.1&&S.acts.some(a=>a.t>S.tev.t&&['pos','reass','disab'].includes(a.id)),'흡인하고 옆으로 눕힌 뒤 의식을 재평가하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:13, tags:['뇌졸중센터','혈전제거술 24시간'], ok:2, why:'심한 편마비와 안구 편위가 있어 큰 혈관 폐색이 의심됩니다.' },{ n:'중앙병원', eta:6, tags:['CT 가능','혈전용해 가능','혈전제거술 불가'], ok:1, why:'혈전용해는 가능하지만 혈전제거술을 위해 재이송이 필요할 수 있습니다.' },{ n:'한마음한방병원', eta:4, tags:['재활','응급실 없음'], ok:0, why:'급성기 영상검사와 재관류 치료가 불가능합니다.' }],
  imp:['급성 뇌졸중(큰 혈관 폐색 의심)','저혈당','말초성 안면마비','편두통'], impOk:0,
  rub:[ ['평가',12,'5분 안에 뇌졸중 선별검사','얼굴, 팔, 말 중 하나라도 이상하면 뇌졸중을 의심합니다.',p=>by(p,'stroke',300)],
    ['소통',16,'남편에게 마지막 정상 시각 확인','환자 말(어젯밤)과 남편 말(06:40)이 다릅니다. 이 시각이 치료 가능 여부를 정합니다.',p=>p.known.lkw&&p.known.lkw.some(k=>k.src==='남편')],
    ['평가',10,'혈당 측정','저혈당이 뇌졸중처럼 보일 수 있습니다.',p=>at(p,'bst')<Infinity],
    ['처치',6,'혈압을 현장에서 낮추지 않음','급성기 고혈압은 뇌혈류를 지키는 반응일 수 있습니다.',p=>!p.ntgN],
    ['소통',6,'항응고제 복용 확인','혈전용해술 결정에 영향을 줍니다.',p=>!!p.known.meds],
    ['시간',10,'현장 체류 13분 이내 출발','시간당 많은 뇌세포가 손상됩니다.',(p,S)=>S.depT<=780],
    ['이송',12,'혈전제거술 가능 병원 선정','큰 혈관 폐색 의심에서는 치료 역량이 거리보다 중요할 수 있습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'발견 시각이 아니라 마지막으로 정상이던 시각을 묻습니다. 진술이 엇갈리면 둘 다 기록해 병원에 전달합니다.', refs:['K25','EDU'] },
/* ---- 7 ---- */
{ id:'EF-07', title:'배달 오토바이 충돌', cat:'외상', lv:'기본', est:'6~9분', xp:200, env:'road', time:'21:18', place:'교차로', csp:true, trauma:true,
  dispatch:'오토바이와 승용차 충돌. 34세 남성, 다리에서 피가 많이 난다고 함.', goal:'치명적 외부출혈 우선 통제, 지혈대, 쇼크와 저체온 관리',
  hz:{ rush:{ fail:1, kind:'car', title:'차에 치였습니다', text:'비 오는 밤 교차로에서 차로를 막지 않고 뛰어들었습니다. 미끄러진 승용차가 구급대를 덮쳤습니다.', why:'도로 사고 현장의 가장 흔한 추가 위험은 뒤따르는 차량입니다. 구급차로 차로를 막고 경찰 통제를 확인합니다.' } },
  scene:{ q:'비 오는 밤 교차로, 뒤로 차량이 계속 지나갑니다. 휘발유 냄새가 납니다.', o:[['구급차로 차로를 막고 경찰 통제와 소방 확인을 요청한다',1],['비상등만 켜고 접근한다',0,'2차 사고와 화재 위험이 남아 있습니다.']] }, sceneText:'구급차로 차로를 차단했고 경찰이 통제 중입니다. 연료 누출은 소방이 확인했습니다.',
  mechText:'오토바이 앞부분이 완전히 찌그러졌고 환자는 8 m 떨어져 있습니다. 헬멧은 착용했습니다. 절단된 발이 3 m 옆에 있습니다.', clue:[{ k:'event', t:'승용차와 충돌 후 약 8 m 튕겨 나감, 헬멧 착용' }],
  patients:[{ name:'강○○', age:34, sex:'M', wt:75, look:{ hair:'#1e1b1a', skin:'#e3b28f', shirt:'#2f3b46', blood:true, hs:'spike', top:'jacket' }, base:{ hr:80, sbp:124, rr:16 }, c:{ bleedExt:260, lost:900, pain:8, anx:2 }, arterial:true, limbBleed:true, amp:true, wound:true, needCsp:true, cool:true, bleedVisible:'legL',
    re:{ bleed:{ A:'으아악! 다리! 피가… 피가 안 멈춰요!' } },
    bleedText:'왼쪽 발목 위에서 선홍색 피가 뿜어져 나오고 바닥에 큰 피 웅덩이가 있습니다. 발목 아래가 절단되었습니다.',
    hello:{ A:'으아악! 다리! 내 다리 어떻게 됐어요!', C:'추워… 다리가… 엄마…', P:'*신음만 한다.' },
    exam:{ legL:{ t:'왼쪽 발목 위 완전 절단. 뼈가 보입니다.', f:['bleed'], re:'아아악! 만지지 마요!' }, pelvis:{ t:'안정적입니다.', re:'거긴 괜찮아요…' }, abd:'부드럽고 압통이 없습니다.', chest:'오른쪽 갈비뼈에 압통이 있으나 움직임은 대칭입니다.', head:'헬멧을 안전하게 벗겼습니다. 출혈은 없습니다.', neck:{ t:'목 뒤 가운데에 압통이 있습니다.', f:'neckpain', re:'목 뒤가 아파요…' } }, cms:p=>p.dev.tq?'왼쪽은 지혈대 아래 맥박이 없습니다(의도된 상태). 나머지는 정상입니다.':'왼발은 절단. 나머지 팔다리 감각·운동은 정상입니다.', back:'등에 찰과상이 있습니다.',
    hist:{ me:{ sx:'다리요! 너무 아파요… 추워요…', event:'직진하는데 차가 갑자기 좌회전했어요…', allergy:'없어요…', meds:'없어요…', pmh:'없어요, 건강해요…', last:'저녁 6시에 먹었어요…', severity:'10점이요! 10점!' } } }],
  events:[{ trans:.4, when:p=>!p.ar&&p.dev.tq, run:p=>{ p.c.bleedExt=70; p.dev.tqSlip=true; p.dev.tq=null; p.pressed=false; tevent(p,'지혈대가 느슨해짐','이동 중 지혈대가 밀려 거즈가 다시 붉게 젖습니다.',q=>!!q.dev.tq,'지혈대를 다시 조이거나 추가 적용하세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:14, tags:['외상팀 24시간','미세접합수술','대량수혈'], ok:2, why:'절단과 출혈성 쇼크는 외상팀과 접합 역량이 필요합니다.' },{ n:'중앙병원', eta:5, tags:['지역응급의료기관','외상수술 불가'], ok:0, why:'접합·외상수술이 불가능해 재이송이 필요합니다.' },{ n:'손사랑정형외과병원', eta:9, tags:['수부접합','중환자실 없음'], ok:0, why:'접합은 가능해도 출혈성 쇼크 관리가 어렵습니다.' }],
  imp:['하지 절단에 의한 출혈성 쇼크','신경성 쇼크','긴장성 기흉','단순 발목 골절'], impOk:0,
  rub:[ ['평가',10,'1분 안에 대량출혈 확인','뿜는 동맥 출혈은 기도보다 먼저입니다.',p=>by(p,'bleed',60)||by(p,'tq',90)],
    ['처치',12,'다가간 뒤 1분 안에 지혈대 적용','뿜는 동맥 출혈은 3분을 넘기면 쇼크가 옵니다. 1분 안에 막습니다.',p=>tqIn(p,60)],
    ['처치',6,'쇼크가 오기 전, 3분 안에 지혈대 적용','늦더라도 쇼크 전에 막으면 살 가능성이 큽니다.',p=>tqIn(p,180)],
    ['처치',8,'척추 움직임 제한','고에너지 기전과 목 압통이 있습니다.',p=>!!p.dev.collar],
    ['처치',8,'보온','저체온은 응고장애와 출혈을 악화시킵니다.',p=>!!p.dev.blanket],
    ['처치',6,'절단부 올바른 보존','접합 가능성을 지킵니다. 단 환자 처치가 먼저입니다.',p=>!!p.dev.amp&&p.dev.amp>at(p,'tqFirst')],
    ['시간',12,'현장 체류 10분 이내 출발','출혈성 쇼크의 최종 치료는 수술실에 있습니다.',(p,S)=>S.depT<=600],
    ['이송',10,'권역외상센터 선정','외상팀, 수혈, 접합이 한곳에서 가능합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'XABCDE의 X가 이 상황입니다. 지혈대는 아프지만 풀지 않습니다. 적용 시각은 반드시 인계합니다.', refs:['L14','EDU'] },
/* ---- 8 ---- */
{ id:'EF-08', title:'승용차 정면충돌, 환자 2명', cat:'외상', lv:'고급', est:'9~13분', xp:230, env:'road', time:'17:05', place:'국도', csp:true, trauma:true, multi:true,
  dispatch:'승용차가 가드레일 충돌. 2명 부상. 한 명은 소리를 지르고 한 명은 조용하다고 함.', goal:'조용한 중증 환자 찾기, 분류, 자원 요청, 짧은 현장 시간',
  hz:{ rush:{ fail:1, kind:'fire', title:'차량에서 불길이 올랐습니다', text:'시동과 배터리를 확인하지 않은 차에 들어간 순간 엔진룸에서 불이 붙었습니다. 대원이 화상을 입고 대피했습니다.', why:'연기가 나는 차량은 시동, 배터리, 연료, 바퀴 고정을 확인한 뒤 접근합니다.' } },
  scene:{ q:'차량 앞쪽에서 연기가 나고 에어백이 터져 있습니다.', o:[['시동을 끄고 배터리·연료를 확인하고 구조대를 요청한다',1],['창문을 깨고 들어간다',0,'차량 안정화와 화재 확인이 먼저입니다.']] }, sceneText:'시동을 껐고 차량이 안정적입니다. 연기는 에어백 가루와 냉각수로 확인했습니다.',
  mechText:'운전석 앞이 60 cm 밀려 들어왔고 핸들이 휘었습니다. 조수석은 안전벨트 흔적이 뚜렷합니다.', clue:[{ k:'event', t:'가드레일 정면충돌, 운전대 변형', p:1 },{ k:'event', t:'가드레일 정면충돌, 조수석, 안전벨트 착용' }],
  patients:[{ name:'문○○ (조수석)', age:25, sex:'M', wt:72, triage:'비응급', triageWhy:'걸을 수 있고 호흡·맥박·의식이 안정적입니다.', look:{ hair:'#2a2320', skin:'#ecbf9d', shirt:'#d9a441', hs:'part', top:'hood' }, base:{ hr:84, sbp:126 }, c:{ pain:6, anx:3 }, wound:true,
    hello:{ A:'아아! 팔이요! 팔 부러졌어요! 빨리 좀 해 주세요!' }, exam:{ armL:{ t:'왼쪽 아래팔이 부어 있고 휘었습니다. 피부는 온전합니다.', f:'fx', re:'악! 거기요, 거기!' }, chest:{ t:'안전벨트 자국이 있으나 압통은 가볍습니다.', re:'조금 뻐근해요.' }, abd:'부드럽고 압통이 없습니다.' }, cms:()=>'왼손 노뼈동맥 맥박, 감각, 손가락 움직임이 정상입니다.', back:'이상 없습니다.',
    hist:{ me:{ sx:'왼팔이 너무 아파요!', event:'누나가 졸았나 봐요. 그대로 박았어요.', allergy:'페니실린이요.', meds:'없어요.', pmh:'없어요.', last:'점심 1시요.', severity:'9점이요!' } } },
   { name:'문○○ (운전석)', age:46, sex:'F', wt:58, triage:'긴급', triageWhy:'빠르고 약한 맥박, 창백한 피부, 처지는 의식은 쇼크입니다.', needCsp:true, cool:true, look:{ hair:'#1f1a19', skin:'#ecc4a8', shirt:'#7a8c99', long:true, hs:'bob', top:'shirt' }, base:{ hr:76, sbp:118, rr:16 }, c:{ bleedInt:32, lost:690, pain:3, anx:.5 },
    hello:{ A:'…저는 괜찮아요… 동생부터 봐 주세요… 좀 어지럽네요.', C:'…졸려요… 그냥 좀 잘게요…', P:'*신음 소리가 약하다.' }, exam:{ abd:{ t:'왼쪽 윗배에 멍과 압통이 있고 배가 단단해지고 있습니다.', f:'abd', re:'아… 거기 아파요… 왼쪽 어깨도 이상하게 아프네요.' }, chest:{ t:'왼쪽 아래 갈비뼈에 압통과 핸들 자국이 있습니다.', f:'rib', re:'으… 숨 쉴 때 결려요.' }, pelvis:{ t:'앞쪽을 한 번 부드럽게 눌렀을 때 통증이 있습니다. 반복해서 흔들지 않습니다.', f:'pelvis', re:'으… 골반도 아파요…' } }, exposeFind:{ t:'왼쪽 옆구리에 넓은 멍이 있습니다.', f:['abd'] }, back:'왼쪽 옆구리 멍 외 이상 없습니다.',
    hist:{ me:{ sx:'어지럽고… 목이 말라요…', event:'깜빡 졸았던 것 같아요…', allergy:'없어요…', meds:'아스피린이요… 매일 먹어요.', pmh:'고혈압이요…', last:'점심… 조금이요…', severity:'3점? 그냥 어지러워요…', radiate:'왼쪽 어깨가… 아파요…' } } }],
  events:[{ p:1, trans:.4, when:p=>!p.ar&&p.v.gcs>4, run:p=>{ p.c.lost+=170; tevent(p,'의식 저하','환자가 대답을 멈추고 맥박이 더 약해졌습니다.',q=>q.ar||S.acts.some(a=>a.p===1&&a.t>S.tev.t&&a.id==='reass')&&(q.dev.o2||q.dev.bvm),'전체 재평가와 산소·환기, 지시받은 수액을 확인하세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:15, tags:['외상팀 24시간','대량수혈','개복수술'], ok:2, why:'복강내출혈은 수술과 수혈이 필요합니다.' },{ n:'중앙병원', eta:7, tags:['지역응급의료기관','야간 수술 불가'], ok:0, why:'가까워도 지혈 수술이 불가능합니다.' }],
  imp:['복강내출혈(비장 손상 의심)에 의한 쇼크','불안에 의한 과호흡','척수 손상','급성 심근경색'], impOk:0, focus:1,
  rub:[ ['평가',12,'3분 안에 조용한 환자 접촉','소리치는 환자는 기도와 의식이 있습니다. 조용한 환자가 더 위험할 수 있습니다.',(p,S)=>S.pts[1].done.avpu<=180],
    ['평가',8,'두 환자 모두 올바르게 분류','자원을 먼저 쓸 순서를 정합니다.',(p,S)=>S.pts.every(x=>x.tag===x.def.triage)],
    ['안전',8,'추가 구급대 요청','환자 2명과 구급차 1대입니다. 초기에 요청해야 합니다.',(p,S)=>!!S.ems2],
    ['평가',10,'중증 환자 복부 확인','왼쪽 어깨 통증과 윗배 압통은 비장 손상을 의심하게 합니다.',(p,S)=>!!S.pts[1].find.abd],
    ['처치',6,'중증 환자 보온','외상 저체온은 출혈을 악화시킵니다.',(p,S)=>!!S.pts[1].dev.blanket],
    ['처치',6,'중증 환자 척추 움직임 제한','정면충돌과 운전대 변형이 있습니다.',(p,S)=>!!S.pts[1].dev.collar],
    ['시간',12,'현장 체류 12분 이내 출발','내부출혈은 현장에서 멈출 수 없습니다.',(p,S)=>S.depT<=720],
    ['이송',12,'권역외상센터 선정','지혈 수술이 가능한 곳이어야 합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'젊은 환자의 큰 통증보다 조용한 환자의 차고 축축한 손이 더 급합니다. 정맥로 때문에 현장에 머물지 않습니다.', refs:['L14','EDU'] },
/* ---- 9 ---- */
{ id:'EF-09', title:'경로당 떡 사고', cat:'기도', lv:'기본', est:'4~8분', xp:170, env:'home', time:'11:30', place:'경로당',
  dispatch:'78세 남성, 떡을 먹다 목에 걸림. 말을 못 함. 도착 직전 신고.', goal:'완전 기도폐쇄 인지, 의식 유무에 따른 처치 전환',
  hz:{ rush:{ title:'환자에게 물을 먹였습니다', text:'주변을 정리하지 않은 사이 어르신 한 분이 물을 먹였습니다. 물이 넘어가지 못하고 기도로 흘렀습니다.', fx:p=>{ p.v.spo2=Math.max(60,p.v.spo2-7); } } },
  scene:{ q:'어르신 여러 명이 환자 등을 문지르며 물을 먹이려 합니다.', o:[['물을 먹이지 못하게 하고 물러서게 한다',1],['물을 조금 더 먹여 본다',0,'완전 폐쇄에서 물은 상황을 악화시킵니다.']] }, sceneText:'주변 사람을 물러서게 하고 환자 뒤쪽 공간을 확보했습니다.',
  mechText:'접시에 인절미가 남아 있습니다. "한입에 삼키더니 갑자기 켁켁거렸어."', clue:[{ k:'event', t:'인절미를 먹다가 갑자기 말을 못 함' }],
  patients:[{ name:'배○○', age:78, sex:'M', wt:62, posture:'sit', bestPos:'recovery', look:{ hair:'#e4e4e4', skin:'#d9a683', shirt:'#5d6f86', bald:.6, hs:'bald', top:'cardi' }, base:{ hr:82, sbp:140, rr:16 }, c:{ fb:1, anx:3 }, init:{ spo2:93, gcs:15, hr:122, sbp:158, dbp:92, rr:30, etco2:46 }, fbNeed:3,
    hello:{ A:'*두 손으로 목을 감싸 쥐고 눈을 크게 뜬 채 소리를 내지 못한다.', C:'*입술이 파랗게 변하며 휘청거린다.' },
    exam:{ abd:{ t:'복부 밀어내기를 한 부위에 가벼운 압통이 있습니다.', re:'배가 좀 얼얼하네…' }, neck:'목에 겉으로 보이는 이상은 없습니다.' },
    hist:{ me:{ sx:'목이 아직 좀 따가워. 숨은 쉬겠어.', event:'떡을 급하게 먹다가 그랬지…', meds:'혈압약, 파킨슨약 먹어.', pmh:'파킨슨병이 있어. 요새 자주 사레가 들려.', allergy:'없어.', last:'방금 떡이지 뭐.' }, other:{ who:'경로당 회원', a:{ event:'떡을 한입에 넣더니 바로 저래요.', onset:'2~3분 됐어요.', pmh:'파킨슨병이 있어서 자주 사레들려요.', meds:'혈압약 드시는 건 알아요.', allergy:'몰라요.', last:'지금 떡 드시다가요.' } } } }],
  tick:(p,S,dt)=>{ if (p.c.fb>.9&&!p.ar&&p.v.gcs<6.5) startArrest(p,'PEA',{ cause:'저산소증' }); },
  events:[{ trans:.4, when:p=>!p.ar&&p.c.fb<.3&&p.v.gcs>10, run:p=>{ p.c.lung=.22; tevent(p,'기침과 산소포화도 저하','남은 떡 가루가 넘어간 듯 기침이 심해지고 숨이 찹니다.',q=>S.acts.some(a=>a.t>S.tev.t&&['lung','reass'].includes(a.id))&&!!q.dev.o2,'호흡음을 확인하고 산소를 투여하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:11, tags:['기관지내시경','중환자실'], ok:2, why:'잔여 이물과 흡인, 복부 손상 평가가 가능합니다.' },{ n:'중앙병원', eta:5, tags:['지역응급의료기관','응급의학과 전문의'], ok:2, why:'가깝고 기도 응급 처치가 가능합니다.' },{ n:'늘봄요양병원', eta:3, tags:['요양','응급실 없음'], ok:0, why:'기도 응급과 심정지 후 치료가 불가능합니다.' }],
  imp:['이물에 의한 완전 기도폐쇄','급성 뇌졸중','심근경색','아나필락시스'], impOk:0,
  rub:[ ['평가',12,'45초 안에 완전 폐쇄 확인','소리 없는 기침과 목을 쥔 손이 신호입니다.',p=>p.find.fb<=45],
    ['처치',20,'등 두드리기·복부 밀어내기 또는 CPR 전환','의식이 있으면 5회씩 번갈아, 의식을 잃으면 가슴압박을 시작합니다.',p=>at(p,'backblow')<Infinity||at(p,'cpr')<Infinity],
    ['시간',16,'3분 안에 이물 배출','뇌는 저산소증을 오래 견디지 못합니다.',p=>p.find.fbOut<=180],
    ['평가',8,'배출 후 호흡음·산소포화도 확인','남은 이물과 흡인을 찾습니다.',p=>p.find.lung>p.find.fbOut&&p.mon.spo2],
    ['평가',6,'복부 재평가','복부 밀어내기는 장기 손상을 일으킬 수 있습니다.',p=>!!p.find.ex_abd],
    ['소통',6,'삼킴 장애 병력 확인','파킨슨병은 재발 위험이 큽니다.',p=>!!p.known.pmh] ],
  teach:'말할 수 있으면 기침을 격려하고, 소리가 없으면 바로 등 두드리기를 시작합니다. 의식을 잃은 순간부터는 심정지와 같이 대합니다.', refs:['K25','L14'] },
/* ---- 10 ---- */
{ id:'EF-10', title:'편의점 앞 흉기 사고', cat:'외상', lv:'고급', est:'7~11분', xp:220, env:'street', time:'23:47', place:'편의점 앞', trauma:true,
  dispatch:'31세 남성, 다툼 중 오른쪽 가슴을 찔림. 가해자 위치 불명.', goal:'대원 안전, 개방성 흉부 손상, 긴장성 기흉으로의 진행 인지',
  hz:{ rush:{ fail:1, kind:'knife', title:'가해자에게 공격당했습니다', text:'골목에 숨어 있던 가해자가 흉기를 들고 달려들었습니다. 대원이 찔렸습니다.', why:'폭력 현장은 경찰이 안전을 확인할 때까지 떨어진 곳에서 기다립니다.' } },
  scene:{ q:'경찰이 아직 도착하지 않았고 가해자가 보이지 않습니다.', o:[['안전한 거리에서 대기하며 경찰 통제 후 접근한다',1],['환자가 위급하니 바로 접근한다',0,'가해자가 근처에 있으면 대원도 피해자가 됩니다.']] }, sceneText:'경찰이 가해자를 확보하고 현장을 통제했습니다. 흉기는 증거로 두었습니다.',
  mechText:'날 길이 약 10 cm의 칼이 바닥에 있습니다. 목격자는 "한 번 찔렸다"고 합니다.', clue:[{ k:'event', t:'약 10 cm 칼에 오른쪽 가슴 1회 찔림' }],
  patients:[{ name:'조○○', age:31, sex:'M', wt:70, posture:'fowler', bestPos:'fowler', look:{ hair:'#221c1a', skin:'#e6b590', shirt:'#5a6350', blood:true, hs:'crew', top:'jacket' }, base:{ hr:82, sbp:128, rr:16 }, c:{ otx:.6, bleedInt:14, lost:350, pain:6, anx:2.4 }, wound:true, cool:true,
    hello:{ A:'숨을… 쉴 때마다… 여기서 바람이 새요…', C:'숨… 숨이…' }, exposeFind:{ t:'오른쪽 가슴 4번째 갈비뼈 사이에 3 cm 찔린 상처가 있고 숨 쉴 때 피거품이 납니다. 등쪽 관통 상처는 없습니다.', f:['chestwound','sucking'] },
    exam:{ chest:{ t:'오른쪽 가슴 상처에서 공기 새는 소리가 나고 주위가 바스락거립니다(피하기종).', f:['chestwound','sucking'], re:'으악! 거기 누르지 마요!' }, neck:p=>p.c.tptx>.4?{ t:'목정맥이 팽대되고 기관이 왼쪽으로 밀린 듯합니다.', f:'tptx' }:'목정맥 팽대 없음, 기관은 가운데입니다.', back:'관통 상처가 없습니다.', abd:'부드럽고 압통이 없습니다.' },
    hist:{ me:{ sx:'숨 쉬기가 힘들어요… 가슴이…', event:'말다툼하다가… 갑자기 찔렀어요…', allergy:'없어요…', meds:'없어요…', pmh:'없어요…', last:'두 시간 전… 술이랑 안주요…', severity:'7점… 숨이 더 문제예요…' } } }],
  tick:(p,S,dt)=>{ if (p.dev.seal&&!p.ar) { if (!p.burpT) p.c.tptx=Math.min(.95,p.c.tptx+dt*.0021); else p.c.tptx=Math.min(.5,p.c.tptx+dt*.00025); if (p.c.tptx>.42) crewSay(p,'tptx','드레싱 붙인 뒤로 숨이 더 차 보입니다. 목정맥도 부풀었어요.','danger',140); } },
  events:[{ trans:.5, when:p=>!p.ar&&p.dev.seal&&p.burpT, run:p=>{ p.c.tptx=.6; p.burpT=null; tevent(p,'호흡곤란 재발','환자가 몸을 일으키려 하며 숨을 헐떡입니다. 오른쪽 가슴 움직임이 줄었습니다.',q=>q.ar||!!q.burpT,'긴장성 기흉 재발을 의심하고 드레싱 공기를 배출하세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:12, tags:['흉부외과','외상팀 24시간'], ok:2, why:'흉관 삽입과 개흉술까지 가능합니다.' },{ n:'중앙병원', eta:5, tags:['지역응급의료기관','흉부외과 없음'], ok:1, why:'긴장성 기흉으로 심정지가 임박하면 감압을 위해 선택할 수 있습니다.' },{ n:'바른정형외과', eta:4, tags:['정형외과'], ok:0, why:'흉부 손상 치료가 불가능합니다.' }],
  imp:['개방성 기흉, 긴장성 기흉으로 진행','심근경색','공황발작','늑골 골절'], impOk:0,
  rub:[ ['안전',14,'경찰 통제 후 접근','가해자 위치를 모르는 현장입니다.',(p,S)=>!S.errs.some(e=>e.key.startsWith('현장 안전'))],
    ['평가',8,'옷을 제거해 상처 확인','등과 겨드랑이까지 봐야 숨은 상처를 찾습니다.',p=>at(p,'expose')<Infinity],
    ['처치',16,'4분 안에 흉부 밀봉 드레싱','공기 유입을 막아 폐가 펴지게 합니다.',p=>by(p,'seal',240)],
    ['평가',10,'드레싱 뒤 호흡 재평가','밀봉 뒤 악화는 긴장성 기흉의 신호입니다.',(p,S)=>p.done.seal&&S.acts.some(a=>['reass','breath','lung'].includes(a.id)&&a.t>p.done.seal)],
    ['처치',14,'악화 시 드레싱 공기 배출','간단한 조치로 압력을 낮출 수 있습니다.',p=>at(p,'burp')<Infinity],
    ['시간',8,'현장 체류 11분 이내 출발','결정적 치료는 흉관과 수술입니다.',(p,S)=>S.depT<=660],
    ['이송',8,'흉부외과 가능한 외상센터 선정','',(p,S)=>S.hosp&&S.hosp.ok>=1] ],
  teach:'밀봉한 뒤 나빠지면 먼저 드레싱을 의심합니다. 바늘 감압은 응급구조사 업무범위에 명시되어 있지 않습니다.', refs:['L14','EDU'] },
/* ---- 11 ---- */
{ id:'EF-11', title:'택시 안에서 시작된 진통', cat:'분만', lv:'고급', est:'8~12분', xp:230, env:'indoor', time:'04:32', place:'주유소 사무실', 
  dispatch:'31세 임신부, 39주, 둘째. 병원 가던 중 양수가 터지고 진통 2분 간격.', goal:'현장 분만 결정, 신생아 첫 1분, 산후출혈 예방',
  hz:{ rush:{ title:'찬바람이 그대로 들어옵니다', text:'문을 열어 둔 채 처치를 시작했습니다. 산모가 몸을 떨고 실내 온도가 떨어졌습니다.', fx:p=>{ p.c.temp-=.4; if (S.pts[1]) S.pts[1].c.temp-=.5; } }, wrong:{ title:'걷다가 진통이 몰아칩니다', text:'몇 걸음 걷던 산모가 벽을 잡고 주저앉았습니다. 아기 머리가 밀려 내려옵니다.', fx:p=>{ p.c.pain=Math.min(10,p.c.pain+2); p.c.temp-=.4; } } },
  scene:{ q:'추운 새벽, 주유소 사무실로 옮겨져 있습니다.', o:[['난방을 켜고 문을 닫아 바람을 막고 가림막을 친다',1],['바로 구급차로 걸어가게 한다',0,'분만이 임박했을 수 있습니다. 먼저 확인합니다.']] }, sceneText:'난방기를 켜고 가림막을 쳤습니다. 신생아를 받을 따뜻한 공간을 만들었습니다.',
  mechText:'산모수첩: 39주 2일, 단태아, 머리 아래, 특이 합병증 없음.', clue:[{ k:'pmh', t:'39주 2일, 단태아, 두위, 합병증 없음(산모수첩)' }],
  patients:[{ name:'송○○ (산모)', age:31, sex:'F', wt:68, preg:true, bestPos:'left', posture:'fowler', look:{ hair:'#33241f', skin:'#efc6a7', shirt:'#c7b7d6', long:true, belly:true, hs:'pony', top:'tee' }, base:{ hr:88, sbp:122, rr:18 }, c:{ pain:7, anx:2.5 },
    hello:{ A:'으으… 나올 것 같아요! 병원까지 못 가요!' }, exam:{ abd:{ t:'2분마다 배가 단단하게 뭉치고 약 1분 지속됩니다.', re:'또… 또 와요! 으으으!' }, pelvis:{ t:'회음부는 [분만 진행 확인]에서 관찰합니다.' } },
    hist:{ me:{ sx:'아래로 힘이 막 들어가요!', event:'택시 타고 가는데 양수가 터졌어요.', onset:'진통은 두 시간 전부터요.', allergy:'없어요.', meds:'철분제요.', pmh:'첫째는 자연분만했어요. 임신 중에 문제없었어요.', last:'저녁 9시요.', severity:'10점! 말 시키지 마요!' }, other:{ who:'남편', a:{ event:'병원 가다가 양수가 터졌어요.', pmh:'둘째예요. 첫째는 금방 나왔어요.', allergy:'없어요.', meds:'철분제만 먹어요.', last:'어제 저녁 9시요.' } } } },
   { name:'신생아', age:0, sex:'M', wt:3.2, neo:true, hidden:true, look:{ skin:'#e39c8c', hair:'#3a2b26' }, c:{ temp:37 }, hist:{} }],
  events:[{ at:600, when:(p,S)=>!p.ar&&!(S.actors.me.task&&S.actors.me.task.id==='deliver'), run:(p,S)=>{ if (S.data.born) return;      // 진통은 기다려 주지 않는다
    ACT.deliver.run(p,S); S.pts[1].c.vig=Math.min(S.pts[1].c.vig===undefined?.45:S.pts[1].c.vig,.32); p.c.bleedInt+=40; log('evt','아기가 저절로 태어남',p); err('warn','받을 준비가 되기 전에 아기가 태어남','머리가 보이면 이동을 멈추고 분만 세트를 펴서 아기를 받습니다.',p); UI.popup('danger','아기가 나왔습니다',S.trans?'달리는 구급차 안에서 아기가 태어났습니다. 바로 닦고 숨을 확인하세요.':'받을 준비를 마치기 전에 아기가 태어났습니다. 바로 닦고 숨을 확인하세요.'); } }, { trans:.4, when:(p,S)=>S.data.born, run:p=>{ p.c.lost+=300; if (!p.done.fundus) p.c.bleedInt=110; tevent(p,'산후 출혈','패드가 흠뻑 젖고 산모가 "어지러워요"라고 말합니다.',()=>S.acts.some(a=>a.p===0&&a.t>S.tev.t&&a.id==='fundus'),'자궁저부 마사지와 혈압 재평가를 하세요.'); } }],
  start:S=>{ S.data.pain0=0; },
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:13, tags:['산과 24시간','신생아중환자실'], ok:2, why:'산모 출혈과 신생아를 모두 볼 수 있습니다.' },{ n:'미래산부인과의원', eta:8, tags:['분만 가능','신생아중환자실 없음'], ok:1, why:'안정된 산모와 신생아라면 가능하지만 악화 시 재이송이 필요합니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','산과 없음'], ok:0, why:'산과와 신생아 치료가 불가능합니다.' }],
  imp:['정상 질식분만, 산후출혈 주의','조기진통','태반조기박리','자간전증'], impOk:0,
  rub:[ ['평가',10,'3분 안에 분만 임박 확인','아기 머리가 보이면 이동하지 않고 현장 분만을 준비합니다.',p=>by(p,'ob_exam',180)],
    ['처치',10,'분만 세트 준비 후 분만 보조','',p=>at(p,'deliver')<Infinity],
    ['시간',16,'출생 1분 안에 닦기·보온·자극','신생아 소생의 첫 60초입니다.',(p,S)=>S.pts[1].done.neo_dry-S.data.born<=60],
    ['평가',8,'신생아 심박·호흡 확인','심박 100회 미만이면 환기를 시작합니다.',(p,S)=>S.pts[1].done.neo_apgar!==undefined||S.pts[1].mon.spo2],
    ['처치',8,'영상의료지도 하 탯줄 절단 (1급)','법령상 실시간 영상의료지도가 조건입니다.',(p,S)=>S.grade===2?null:S.pts[1].done.cord!==undefined],
    ['처치',8,'탯줄을 자르지 않고 함께 이송 (2급)','2급 업무범위에 탯줄 절단이 없습니다. 아기를 산모와 가까이 보온합니다.',(p,S)=>S.grade===1?null:!!S.pts[1].dev.blanket],
    ['처치',12,'태반 만출 후 자궁저부 마사지','자궁수축부전이 산후출혈의 가장 흔한 원인입니다.',p=>at(p,'fundus')<Infinity],
    ['이송',8,'산과·신생아 치료 가능 병원 선정','환자가 두 명입니다.',(p,S)=>S.hosp&&S.hosp.ok>=1] ],
  teach:'아기를 닦는 것 자체가 자극입니다. 태반은 당기지 않습니다. 산모와 아기, 두 환자를 번갈아 재평가합니다.', refs:['L14','K25'] },
/* ---- 12 ---- */
{ id:'EF-12', title:'열이 나던 아이의 경련', cat:'소아', lv:'중급', est:'5~8분', xp:180, env:'home', time:'20:05', place:'아파트 아이 방', noIV:true,
  dispatch:'3세 남아, 고열 뒤 전신 경련 중. 어머니가 매우 놀란 상태.', goal:'경련 중 보호와 기도, 소아 환기 판단, 보호자 안심',
  hz:{ rush:{ title:'숟가락이 부러졌습니다', text:'어머니가 넣은 숟가락을 아이가 세게 물었습니다. 잇몸에서 피가 나고 입안에 고입니다.', fx:p=>{ p.c.secret=Math.max(p.c.secret,.5); } } },
  scene:{ q:'어머니가 아이를 꽉 안고 숟가락을 입에 넣으려 합니다.', o:[['숟가락을 빼고 아이를 평평하고 부드러운 바닥에 눕히게 한다',1],['혀를 깨물지 않게 그대로 둔다',0,'질식과 치아 손상 위험이 있습니다.']] }, sceneText:'입에 아무것도 넣지 않게 하고 주변 장난감을 치웠습니다.',
  mechText:'머리맡에 해열제와 체온계(39.8℃)가 있습니다. 열 외에 외상이나 약물 노출 흔적은 없습니다.', clue:[{ k:'event', t:'어제부터 발열, 집 체온계 39.8℃' }],
  patients:[{ name:'최○○', age:3, sex:'M', wt:14, bestPos:'recovery', look:{ hair:'#2a1f1b', skin:'#f3c9ac', shirt:'#7db5a5', child:true, hs:'bowl', top:'stripe' }, base:{ hr:112, sbp:96, rr:24 }, c:{ seiz:true, temp:39.6, glu:104 }, pupil:'양쪽 5 mm, 반사 느림',
    pool:{ A:['엄마… 이거 뭐야?','무서워… 엄마 안아 줘.','집에 갈래…','*엄마 옷자락을 꼭 잡고 쳐다본다.'], C:['*칭얼거리며 엄마 쪽으로 손을 뻗는다.','엄마아… 으앙…','*눈을 떴다 감으며 힘없이 운다.'] },
    hello:{ U:'*팔다리를 규칙적으로 떨고 눈이 위로 돌아가 있다.', C:'엄마… 으앙… 엄마아…', P:'*축 늘어져 칭얼거린다.', A:'엄마! 저 아저씨 누구야… 무서워…' },
    re:{ bst:{ A:'으아앙! 아파! 엄마!', C:'으앙!', U:'*경련이 이어진다.' }, o2:{ A:'싫어! 이거 싫어!', C:'*마스크를 밀어내며 운다.' }, temp:{ A:'귀 간지러워…' }, calm:{ A:'…엄마 여기 있어? …응.' } },
    exam:{ neck:'목이 부드럽게 굽혀집니다. 뻣뻣하지 않습니다.', head:'외상이 없고 목이 붉습니다.', chest:'발진이 없습니다.', legR:'자반이나 멍이 없습니다.', legL:'자반이나 멍이 없습니다.' },
    hist:{ other:{ who:'어머니', a:{ event:'어제부터 열이 났는데 갑자기 온몸을 떨었어요! 얘 잘못되는 거 아니죠?', onset:'신고하기 직전이니까… 3분, 4분 됐어요.', pmh:'작년에도 열날 때 한 번 그랬어요. 다른 병은 없어요.', meds:'5시에 해열제 먹였어요.', allergy:'없어요.', last:'4시에 죽 조금이요.', sx:'콧물이랑 기침이 있었어요. 온몸을 똑같이 떨었어요.' } }, me:{ sx:'목 아파…', event:'몰라…' }, conf0:'부분 확인' } }],
  tick:(p,S,dt)=>{ if (!p.c.seiz&&p.c.con>0) p.c.con=Math.max(0,p.c.con-dt*.0011); },
  events:[{ at:165, when:p=>p.c.seiz, run:p=>{ p.c.seiz=false; p.c.con=.55; p.c.secret=.35; log('evt','경련 멈춤',p); UI.toast('info','경련이 멈췄습니다','아이가 축 늘어져 있고 입가에 침이 고였습니다. 기도와 호흡을 확인하세요.'); speak(p,'*몸이 풀리며 축 늘어진다. 숨을 깊게 한 번 쉰다.'); } },
    { trans:.45, prob:.5, when:p=>!p.ar, run:p=>{ p.c.seiz=true; p.szAgain=S.t; tevent(p,'다시 경련 시작','아이 팔다리가 다시 떨리기 시작합니다. 어머니가 소리를 지릅니다.',q=>q.szSafe>S.tev.t||!q.c.seiz&&S.acts.some(a=>a.t>S.tev.t&&a.id==='reass'),'옆으로 눕혀 보호하고 기도와 산소화를 확인하세요.'); } },
    { trans:.72, when:p=>p.c.seiz, run:p=>{ p.c.seiz=false; p.c.con=.5; } }],
  hosp:[{ n:'한빛어린이병원 소아전문응급센터', eta:12, tags:['소아 응급 24시간','소아중환자실'], ok:2, why:'소아 경련과 반복 발작에 대비할 수 있습니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','야간 소아진료 불가'], ok:0, why:'야간 소아 진료가 불가능합니다.' },{ n:'한빛대학병원 권역응급의료센터', eta:14, tags:['소아청소년과 당직'], ok:2, why:'소아 진료가 가능합니다.' }],
  imp:['열성경련 의심','뇌수막염 확진','저혈당 경련','뇌진탕'], impOk:0,
  rub:[ ['처치',14,'경련 중 머리 보호와 측위','억제하거나 입에 무언가를 넣지 않습니다.',p=>at(p,'safe_sz')<Infinity||p.posture==='recovery'],
    ['처치',12,'산소 투여 또는 환기 보조','경련 중에는 호흡이 부족해집니다.',p=>at(p,'o2')<Infinity||at(p,'bvm')<Infinity],
    ['평가',12,'혈당 측정','경련의 되돌릴 수 있는 원인입니다.',p=>at(p,'bst')<Infinity],
    ['평가',8,'체온 측정','',p=>at(p,'temp')<Infinity],
    ['평가',8,'목 경직과 발진 확인','뇌수막염을 의심할 단서를 찾습니다.',p=>!!p.find.ex_neck],
    ['소통',10,'어머니에게 경련 시간·과거력 확인','5분 이상 지속되면 긴급 상황입니다.',p=>at(p,'collat')<Infinity||p.known.onset],
    ['이송',10,'소아 응급 진료 가능 병원 선정','',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'대부분의 열성경련은 몇 분 안에 멈춥니다. 할 일은 시간을 재고, 다치지 않게 하고, 기도를 지키는 것입니다.', refs:['K25','L14'] },
/* ---- 13 ---- */
{ id:'EF-13', title:'계단에서 멈춰 선 남성', cat:'심혈관', lv:'기본', est:'6~9분', xp:170, env:'home', time:'08:20', place:'다세대주택 1층 현관',
  dispatch:'67세 남성, 계단을 오르다 가슴이 조인다고 주저앉음. 의식 있음.', goal:'협심증성 통증 문진, 질산염 투여 전 금기 확인, 투여 후 혈압·통증 재평가',
  hz:{ rush:{ title:'환자가 난간 쪽으로 기울었습니다', text:'난간을 막지 않은 채 다가가자 환자가 일어나려다 휘청였습니다. 겨우 붙잡았지만 통증이 심해졌습니다.', fx:p=>{ p.c.pain=Math.min(10,p.c.pain+1.5); } }, wrong:{ title:'계단을 내려오다 멈췄습니다', text:'세 칸 만에 환자가 가슴을 움켜쥐고 식은땀을 흘립니다. 심장이 할 일이 갑자기 늘었습니다.', fx:p=>{ p.c.pain=Math.min(10,p.c.pain+3); p.c.pump=Math.max(.5,p.c.pump-.08); } } },
  scene:{ q:'환자가 좁은 계단참에 걸터앉아 있습니다.', o:[['난간 쪽을 막고 부축해 평평한 현관으로 옮겨 앉힌다',1],['혼자 걸어 내려오라고 한다',0,'움직이면 심장 부담이 커지고 넘어질 수 있습니다.']] }, sceneText:'환자를 부축해 현관 바닥에 편한 자세로 앉혔습니다.',
  mechText:'손에 작은 갈색 약병을 쥐고 있습니다. 라벨에 본인 이름과 니트로글리세린 설하정이라고 적혀 있고 사용기한이 남아 있습니다.', clue:[{ f:'ownNtg', k:'meds', t:'니트로글리세린 설하정(본인 이름, 사용기한 이내). 아직 쓰지 않음' }],
  patients:[{ name:'서○○', age:67, sex:'M', wt:69, posture:'sit', bestPos:'fowler', look:{ hair:'#a9abb0', skin:'#e3b492', shirt:'#54708a', glasses:true, hs:'recede', top:'shirt' }, base:{ hr:82, sbp:146, rr:16 }, c:{ pain:5.5, anx:1.6 }, clammy:0, pupil:'양쪽 3 mm, 빛 반사 정상',
    hello:{ A:'계단 오르는데 가슴이 꽉… 조여 와서요. 약을 먹어야 하나 망설이고 있었어요.' },
    pool:{ A:['아직 가슴이 묵직하네요.','약을 먹어도 되는 건지 몰라서요.','집사람이 걱정할 텐데요.'] },
    exam:{ chest:{ t:'눌러도 통증이 변하지 않습니다. 외상 흔적이 없습니다.', re:'누르는 데는 안 아파요. 안쪽이 조여요.' }, neck:{ t:'목정맥 팽대가 없습니다.' }, legR:'종아리 부종과 압통이 없습니다.' },
    hist:{ me:{ sx:'가슴 한가운데가 조여요. 숨도 조금 차고요.', event:'3층까지 올라가다가 그랬어요.', onset:'10분쯤 전이요.', provoke:'움직이면 심해지고 앉으니까 조금 나아요.', quality:'꽉 조이는 느낌이에요.', radiate:'왼쪽 팔 안쪽이 저릿해요.', severity:'6점 정도요.', allergy:'약 알레르기는 없어요.', meds:'혈압약, 고지혈증약, 아스피린 먹어요. 이 혀 밑에 넣는 약은 석 달 전에 받았고요.', pmh:'협심증이요. 고혈압도 있어요.', last:'7시에 죽 조금 먹었어요.', pde5:'아니요, 그런 약은 먹은 적 없어요.' } } }],
  extraQ:[Q_PDE], events:[{ trans:.4, when:p=>!p.ar, run:p=>{ p.c.pain=Math.max(p.c.pain,5); tevent(p,'가슴 통증 재발','"또 조여 오네요…" 환자가 가슴에 손을 얹습니다.',q=>q.ar||q.m.sbp&&q.m.sbp.t>S.tev.t&&S.acts.some(a=>a.id==='reass'&&a.t>S.tev.t),'전체 재평가로 혈압과 통증을 다시 확인하고, 조건이 맞으면 재투여를 고려하세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:10, tags:['심혈관중재 24시간','심장중환자실'], ok:2, why:'급성관상동맥증후군을 끝까지 평가하고 치료할 수 있습니다.' },{ n:'동부병원', eta:6, tags:['지역응급의료기관','심혈관중재 불가'], ok:1, why:'초기 검사는 가능하지만 경색으로 진행하면 재이송이 필요합니다.' },{ n:'바른정형외과', eta:3, tags:['정형외과 외래'], ok:0, why:'가슴 통증 응급을 평가할 수 없습니다.' }],
  imp:['협심증성 가슴통증(급성관상동맥증후군 의심)','늑연골염','기흉','공황발작'], impOk:0,
  rub:[ ['평가',10,'10분 안에 12유도 심전도 (1급)','심전도가 정상이어도 급성관상동맥증후군을 배제하지 못합니다.',(p,S)=>S.grade===2?null:S.acts.some(a=>a.id==='ecg12'&&a.ok&&a.t<=600)],
    ['소통',12,'질산염 전 발기부전 치료제 복용 확인','함께 쓰면 심한 저혈압이 옵니다.',p=>!!p.known.pde5],
    ['처치',14,'금기를 확인하고 니트로글리세린 투여 또는 보조','2급은 환자가 휴대한 본인 약일 때 도울 수 있습니다.',p=>p.ntgN>0&&!!p.known.pde5],
    ['평가',12,'투여 후 혈압 재측정','혈압 저하는 투여 몇 분 안에 나타납니다.',p=>{ const m=p.meds.find(x=>x.n==='니트로글리세린'); return !!m&&!!p.m.sbp&&p.m.sbp.t>m.t; }],
    ['평가',8,'통증 OPQRST 4항목 이상','움직이면 심해지고 쉬면 줄어드는 양상이 핵심 단서입니다.',p=>['onset','provoke','quality','radiate','severity'].filter(k=>p.known[k]).length>=4],
    ['평가',6,'심전도 연속 감시','언제든 부정맥이 생길 수 있습니다.',p=>!!p.mon.ecg],
    ['이송',10,'심장 평가가 가능한 병원 선정','통증이 사라져도 병원 평가가 필요합니다.',(p,S)=>S.hosp&&S.hosp.ok>=1] ],
  teach:'같은 가슴 통증이라도 니트로글리세린을 쓸 수 있는 환자와 쓰면 안 되는 환자가 있습니다. 혈압, 발기부전 치료제, 우심실경색 의심을 확인한 뒤 투여하고 바로 다시 잽니다.', refs:['NTG','L14','L42'] },
/* ---- 14 · TCCC ---- */
{ id:'EF-14', title:'교전 중 쓰러진 병사', cat:'전술', lv:'고급', est:'8~12분', xp:260, env:'tactical', time:'02:18', place:'야간 작전 지역(가상)', trauma:true, tac:true,
  dispatch:'22세 병사, 총상. 허벅지에서 피가 뿜어져 나온다고 함. 총성이 아직 들림.', goal:'TCCC 순서로 교전 중 처치와 전술 현장 처치를 구분하고 MARCH로 확인',
  hz:{ rush:{ fail:1, kind:'gun', title:'사격에 노출됐습니다', text:'엄호 없이 개활지로 뛰어나가다 총에 맞았습니다. 부상자가 두 명으로 늘었습니다.', why:'교전 중 처치의 첫 원칙은 추가 피해를 막는 것입니다. 엄폐하고, 부상자에게 스스로 움직이거나 지혈대를 감으라고 지시합니다.' } },
  scene:{ q:'부상자는 개활지에 누워 손을 움직이고 있습니다. 총성이 이어집니다.', o:[['엄호를 요청하고 "지혈대 감고 엄폐물 뒤로 와!"라고 외친 뒤 함께 끌어온다',1],['바로 달려가 그 자리에서 처치한다',0,'사격이 계속되는 곳에서는 처치보다 엄폐가 먼저입니다. 당신이 쓰러지면 아무도 도울 수 없습니다.'],['그 자리에서 기도부터 연다',0,'교전 중 처치에서 기도 관리는 전술 현장 처치 단계로 미룹니다. 막을 수 있는 죽음은 팔다리 대량출혈입니다.']] }, sceneText:'엄호 아래 콘크리트 벽 뒤로 옮겼습니다. 이제 전술 현장 처치 단계입니다. MARCH 순서로 보세요.',
  mechText:'방탄복 옆구리 틈과 왼쪽 허벅지에 총상이 있습니다. 바닥이 차갑고 젖어 있습니다.', clue:[{ k:'event', t:'소총탄에 왼쪽 허벅지와 오른쪽 옆가슴 총상' }],
  patients:[{ name:'도○○', age:22, sex:'M', wt:74, look:{ hair:'#17181a', skin:'#dcae8c', shirt:'#59624a', blood:true, helmet:true, hs:'crew', top:'mil' }, base:{ hr:78, sbp:126, rr:16 }, c:{ bleedExt:450, otx:.38, lost:620, pain:8, anx:2, temp:36.1 }, arterial:true, limbBleed:true, tq2:true, thigh:true, wound:true, cool:true, bestPos:'supine',
    re:{ bleed:{ A:'다리! 다리에 맞았습니다!' } }, bleedText:'왼쪽 허벅지에서 선홍색 피가 뿜어져 나와 바지가 흠뻑 젖었습니다.',
    hello:{ A:'의무병! 다리… 다리가 안 움직입니다!', C:'추워… 여기가… 어디…', P:'*신음 소리만 난다.' }, exposeFind:{ t:'방탄복을 풀자 오른쪽 옆가슴에 동전만 한 구멍이 보입니다. 숨 쉴 때 피거품이 납니다. 등에는 출구가 없습니다.', f:['chestwound','sucking'] },
    exam:{ legL:{ t:'왼쪽 허벅지 바깥쪽 총상, 뒤쪽에 큰 출구가 있습니다.', f:'bleed', re:'아악! 살살 좀…!' }, chest:{ t:'오른쪽 옆가슴 상처에서 공기 새는 소리가 납니다.', f:['chestwound','sucking'], re:'윽! 거기도… 맞은 줄 몰랐습니다…' }, neck:p=>p.c.tptx>.4?{ t:'목정맥이 튀어나오고 기관이 왼쪽으로 밀린 듯합니다.', f:'tptx' }:'목정맥 팽대는 없습니다.', head:'방탄모 아래 상처는 없습니다.', abd:'부드럽습니다.', back:'등에는 상처가 없습니다.' }, back:'등에는 상처가 없습니다.', cms:p=>p.dev.tq?'왼발 맥박이 없습니다(지혈대로 의도한 상태). 나머지는 정상입니다.':'왼발 맥박이 약합니다.',
    hist:{ me:{ sx:'다리요… 숨도 좀… 찹니다…', event:'벽 넘다가… 맞았습니다…', allergy:'없습니다…', meds:'없습니다…', pmh:'없습니다…', last:'전투식량… 여섯 시간 전이요…', severity:'9점… 10점입니다…' } } }],
  tick:(p,S,dt)=>{ if (p.dev.seal&&!p.ar) { p.c.tptx=p.burpT?Math.min(Math.max(.25,p.c.tptx-dt*.001),p.c.tptx+dt*.0002):Math.min(.95,p.c.tptx+dt*.0016); if (p.c.tptx>.42) crewSay(p,'tptx','드레싱 붙인 뒤로 숨이 더 가빠졌습니다. 가장자리를 들어 볼까요?','danger',140); } },
  events:[{ trans:.4, when:p=>!p.ar&&(p.dev.tq||p.dev.tq2), run:p=>{ p.c.bleedExt=60; p.dev.tqSlip=true; p.dev.tq=null; p.dev.tq2=null; tevent(p,'지혈대가 느슨해짐','차량이 험로를 지나며 들것이 크게 흔들렸습니다. 허벅지 거즈가 다시 붉어집니다.',q=>!!q.dev.tq&&!!q.dev.tq2,'지혈대를 다시 조이고, 부족하면 두 번째를 나란히 감으세요.'); } }],
  hosp:[{ n:'가온외상수술센터', eta:18, tags:['외상팀 24시간','혈관·흉부외과','수혈 가능'], ok:2, why:'동맥 손상과 흉부 관통상 모두 수술이 필요합니다.' },{ n:'전방 의무대', eta:7, tags:['응급처치','수술 불가','혈액 보관 소량'], ok:1, why:'가깝지만 결정적 수술은 할 수 없습니다. 기도나 지혈이 무너질 때 거쳐 갑니다.' },{ n:'새봄의원', eta:5, tags:['외래 진료','야간 당직'], ok:0, why:'총상 치료와 수혈이 불가능합니다.' }],
  imp:['허벅지 동맥 출혈과 개방성 기흉','단순 연부조직 손상','심장 문제에 의한 쇼크','두부외상'], impOk:0,
  rub:[ ['안전',14,'엄폐 뒤 처치 시작','교전 중에는 처치보다 추가 피해 방지가 먼저입니다.',(p,S)=>!S.flags.sceneSkip],
    ['처치',12,'다가간 뒤 1분 안에 지혈대 적용(M)','허벅지 동맥이 끊어지면 3분 만에 쇼크가 오고 곧 심장이 멈춥니다.',p=>tqIn(p,60)],
    ['처치',6,'쇼크가 오기 전, 3분 안에 지혈대 적용(M)','TCCC에서 가장 먼저 막는 죽음은 팔다리 대량출혈입니다.',p=>tqIn(p,180)],
    ['처치',12,'부족한 지혈을 두 번째 지혈대로 해결','허벅지는 근육이 두꺼워 하나로 부족할 수 있습니다.',p=>at(p,'tq2')<Infinity],
    ['평가',8,'옷과 장비를 벗겨 숨은 상처 확인','방탄복 틈의 상처는 겉에서 보이지 않습니다.',p=>at(p,'expose')<Infinity||!!p.find.chestwound],
    ['처치',12,'흉부 밀봉 드레싱(R)','배출구가 있는 제품을 우선합니다.',p=>!!p.done.seal],
    ['평가',8,'이동 뒤 지혈 재확인과 시각 표시','옮길 때마다 지혈대가 풀리지 않았는지 봅니다.',p=>at(p,'tqcheck')<Infinity],
    ['처치',8,'저체온 예방(H)','저체온, 산증, 응고장애가 겹치면 출혈이 멎지 않습니다.',p=>!!p.dev.blanket],
    ['이송',8,'수술 가능한 곳 선정','',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'TCCC는 단계마다 할 일이 다릅니다. 교전 중에는 엄폐와 토니켓, 전술 현장에서는 MARCH(대량출혈, 기도, 호흡, 순환, 저체온·머리), 후송 중에는 재평가입니다. 바늘 감압과 트라넥삼산은 TCCC에 있지만 별표 14 업무범위에는 없습니다.', refs:['TCCC','L14'] },
/* ---- 15 · PHTLS ---- */
{ id:'EF-15', title:'고속도로 갓길 2차 사고', cat:'외상', lv:'고급', est:'8~12분', xp:250, env:'highway', time:'05:40', place:'고속도로 갓길, 영하 4도', csp:true, trauma:true,
  dispatch:'고장 차량 밖에 서 있던 52세 남성이 뒤차에 치임. 의식 흐림.', goal:'PHTLS 순서로 쇼크를 일찍 알아채고 골반을 고정해 10분 안에 출발',
  hz:{ rush:{ fail:1, kind:'car', title:'차에 치였습니다', text:'안전 삼각대도 차단도 없는 갓길로 뛰어나갔습니다. 시속 100 km로 달리던 화물차가 피하지 못했습니다.', why:'고속도로에서는 차량 유도와 차단이 처치보다 먼저입니다. 구급차를 비스듬히 세워 방어 공간을 만듭니다.' } },
  scene:{ q:'차들이 빠르게 지나갑니다. 갓길이 좁고 노면이 얼어 있습니다.', o:[['구급차를 비스듬히 세워 차로를 막고 고속도로 순찰대가 통제할 때까지 가드레일 안쪽으로 이동한다',1],['경광등만 켜고 환자에게 뛰어간다',0,'고속 차량은 경광등을 보고도 멈추지 못합니다.'],['손을 흔들어 차를 세우며 걸어간다',0,'사람이 차를 막을 수 없습니다. 장비와 차량으로 막습니다.']] }, sceneText:'구급차로 차로를 막았고 순찰대가 통제합니다. 가드레일 안쪽으로 접근했습니다.',
  mechText:'충돌 지점에서 약 12 m 떨어져 있습니다. 뒤차 앞유리에 사람 부딪힌 자국이 있습니다. 휴대용 약통에 "와파린"이라고 적혀 있습니다.', clue:[{ k:'event', t:'시속 약 70 km 차량에 치여 12 m 튕겨 나감' },{ k:'meds', t:'약통에 와파린 표기' }],
  patients:[{ name:'류○○', age:52, sex:'M', wt:78, look:{ hair:'#4a4744', skin:'#ddb091', shirt:'#4c5f7c', blood:true, must:true, hs:'side', top:'jacket' }, base:{ hr:80, sbp:132, rr:16 }, c:{ bleedInt:62, lost:820, pain:7, anx:1.2, con:.1, temp:35.6 }, wound:true, needCsp:true, cool:true, bestPos:'supine',
    hello:{ A:'…차가… 갑자기… 너무 추워요…', C:'추워… 여기가… 집에 전화…', P:'*신음하며 몸을 움츠린다.' }, pupil:'양쪽 3 mm, 빛 반사 정상',
    exam:{ pelvis:{ t:'앞쪽을 한 번 부드럽게 누르자 심한 통증이 있고 벌어지는 느낌이 듭니다. 다시 흔들지 않습니다.', f:'pelvis', re:'아아악! 거기… 거기요…' }, head:{ t:'뒷머리에 6 cm 열상, 피가 천천히 배어 나옵니다.', f:'headwound', re:'아… 뒤통수가 아파요…' }, chest:'왼쪽 옆구리에 압통이 있으나 움직임은 대칭입니다.', abd:{ t:'아랫배에 압통이 있습니다.', f:'abd', re:'으…' }, legR:{ t:'오른쪽 다리가 바깥으로 돌아가 짧아 보입니다.', re:'움직이면… 아파요…' } }, exposeFind:{ t:'골반 앞쪽에 넓은 멍이 있고 오른쪽 다리가 바깥으로 돌아가 있습니다.', f:['pelvis'] }, back:'허리 아래쪽에 멍과 압통이 있습니다.',
    cms:()=>'양쪽 발등 맥박이 약하지만 만져집니다. 감각과 발가락 움직임은 있습니다.',
    hist:{ me:{ sx:'골반이… 끊어질 것 같아요… 추워요…', event:'삼각대 세우려다… 치인 것 같아요…', allergy:'없어요…', meds:'피 묽게 하는 약이요… 와파린…', pmh:'심장 판막 수술… 했어요…', last:'휴게소에서… 우동이요… 네 시쯤…', severity:'9점이요…' } } }],
  events:[{ trans:.35, when:p=>!p.ar, run:p=>{ p.c.lost+=230; tevent(p,'의식 저하','환자의 대답이 느려지고 손끝이 더 차가워졌습니다.',q=>q.ar||S.acts.some(a=>a.p===0&&a.t>S.tev.t&&a.id==='reass')&&(q.dev.o2||q.dev.bvm),'전체 재평가와 산소, 보온, 지시받은 수액을 확인하세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:16, tags:['외상팀 24시간','골반 색전술','대량수혈'], ok:2, why:'골반 출혈은 색전술이나 수술로 멈춥니다. 와파린 복용도 바로 되돌릴 수 있습니다.' },{ n:'푸른병원', eta:8, tags:['지역응급의료기관','혈관조영 불가'], ok:0, why:'골반 출혈을 멈출 시술이 불가능해 다시 이송해야 합니다.' },{ n:'한마음정형외과', eta:6, tags:['정형외과 수술','혈액 없음'], ok:0, why:'골절 수술은 가능해도 쇼크 치료와 수혈이 어렵습니다.' }],
  imp:['골반 골절에 의한 출혈성 쇼크','저혈당','척수 손상에 의한 신경성 쇼크','단순 타박상'], impOk:0,
  rub:[ ['안전',14,'차로를 막고 접근','고속도로 2차 사고는 구급대원에게도 치명적입니다.',(p,S)=>!S.flags.sceneSkip],
    ['평가',8,'3분 안에 순환 평가로 쇼크 인지','혈압이 떨어지기 전에 맥박과 피부가 먼저 변합니다.',p=>by(p,'circ',180)],
    ['처치',16,'골반 고정대 적용','대전자 높이에 감으면 골반 안 공간이 줄어 출혈이 준다고 기대합니다.',p=>!!p.dev.binder],
    ['처치',8,'척추 움직임 제한','고에너지 충돌입니다.',p=>!!p.dev.collar],
    ['처치',10,'5분 안에 보온','저체온은 산증, 응고장애와 함께 치명적 3징후입니다.',p=>by(p,'warm',300)],
    ['소통',8,'와파린 복용 확인','항응고제는 병원이 도착 전에 준비해야 하는 정보입니다.',p=>!!p.known.meds],
    ['시간',14,'현장 체류 10분 이내 출발','PHTLS가 강조하는 현장 시간입니다.',(p,S)=>S.depT<=600],
    ['이송',10,'권역외상센터 선정','',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'현장에서 멈출 수 없는 출혈은 시간을 아끼는 것이 처치입니다. XABCDE로 훑고, 골반을 한 번만 확인해 고정하고, 따뜻하게 해서 10분 안에 출발합니다. 정맥로는 이송 중에 잡습니다.', refs:['PHTLS','L14'] }
];

/* =====================================================================
   10-1. 사건 16~20 : 열사병, 급성 폐부종, 일산화탄소 중독, 진통 패치 과량, 패혈증
   근거는 SRC 에 적은 공개 자료이고, 회복 속도와 수치는 교육용으로 단순화했다. 전문가 감수 전
   ===================================================================== */
Object.assign(SRC,{
  KDCA:'질병관리청 국가건강정보포털 온열질환 안내(확인 2026-12-24)', MSD:'MSD 매뉴얼 전문가용, 일산화탄소 중독(확인 2026-12-24)',
  FTN:'펜타닐 경피 패치 미국 허가사항(DailyMed, 확인 2026-12-24)', SEP:'University of Arizona EMS Sepsis 지침 2026-01-05(해외 참고) · 국내 표준지침 대조 검토 필요' });
/* 온열질환은 "편안하게"가 아니라 적극적으로 식힌다. 먼저 재 보지 않아도 뜨거운 환자면 실행된다 */
{ const c=ACT.cool, run=c.run; Object.assign(c,{ sub:'옷 벗기기 · 물과 바람 · 얼음주머니', ind:'열사병은 온몸을 빠르게 식힌다. 감염으로 난 열은 편안하게만 한다', ci:'의식이 처진 환자에게 물을 먹이지 않음. 떨림이 오면 냉각을 줄임', src:'KDCA', need:[gAvpu, p=>p.v.temp>=38?null:'~ind|열이 나지 않는 환자입니다. 옷을 걷자 "추워요"라며 몸을 떱니다.', p=>p.dev.cooling?'이미 식히고 있습니다.':null],
  run:(p,S)=>{ if (!p.def.heat) return run(p,S); p.clothed=false; p.dev.cooling=S.t; return { msg:'겉옷을 벗기고 온몸에 물을 뿌리며 바람을 보냅니다. 목, 겨드랑이, 사타구니에 얼음주머니를 댔습니다.', next:'몇 분 뒤 체온과 의식을 다시 확인' }; } }); }
A('patchoff','meds','붙어 있는 패치 떼기','장갑 끼고 떼어 접기, 피부 닦기',8,{ need:[gAvpu, p=>p.find.patch?null:'붙어 있는 약을 찾지 못했습니다.', p=>p.dev.patchOff?'이미 모두 뗐습니다.':null], ind:'피부로 계속 들어오는 약을 멈추기', ci:'맨손으로 만지면 대원에게도 흡수될 수 있음', src:'FTN', run:(p,S)=>{ p.dev.patchOff=S.t; return { msg:'세 장을 모두 떼어 접착면끼리 접고 피부를 물로 닦았습니다. 봉투에 담아 병원에 넘깁니다.', next:'피부 속에 남은 약이 있어 호흡은 계속 도와야 합니다.' }; }, re:{ C:'*등을 만지자 얼굴을 찡그린다.', P:'*자극에 숨을 한 번 크게 쉰다.' } });
/* 새 배경 : 공사장, 캠핑장, 요양원 */
const ENV2={
  site:R=>[['#7cc8f2','#fde9c4'],['#8b8f9c','#636775'],`<circle cx="326" cy="52" r="46" fill="#fff6c9" opacity=".45"/><circle cx="326" cy="52" r="26" fill="#ffe27a"/><path d="M34 66C46 52 66 56 70 66C84 60 96 70 92 80H20C18 72 24 66 34 66Z" fill="#fff" opacity=".8"/><path d="M0 150H70V214H0ZM78 118H140V214H78ZM330 128H400V214H330Z" fill="#c9d7e6"/>${[90,108,124].map(x=>[130,152,174].map(y=>R(x,y,9,12,2,'#eef5fb')).join('')).join('')}<path d="M150 206V96L158 88H166V206M150 118L166 104M150 142L166 128M150 166L166 152M150 190L166 176M120 96H262" stroke="#f0a02c" stroke-width="5" fill="none"/><path d="M250 96V132" stroke="#5c6473" stroke-width="2.500"/><path d="M242 132h16v10h-16z" fill="#5c6473"/><path d="M176 170L216 146L256 170V174H176Z" fill="#2f6bff"/><path d="M181 174V214M251 174V214" stroke="#dfe6ee" stroke-width="5"/><path d="M176 170L216 146L256 170Z" fill="#fff" opacity=".2"/><g transform="translate(262 158)"><ellipse cx="60" cy="58" rx="70" ry="6" fill="#1c1a24" opacity=".22"/><rect x="26" y="8" width="70" height="30" rx="8" fill="#ffc22e"/><path d="M40 8V-20H78V8" stroke="#3a3f4d" stroke-width="5" fill="none"/><rect x="34" y="-26" width="50" height="8" rx="4" fill="#ffc22e"/><circle cx="24" cy="38" r="20" fill="#3a3f4d"/><circle cx="24" cy="38" r="8" fill="#9aa3b2"/><circle cx="92" cy="38" r="20" fill="#3a3f4d"/><circle cx="92" cy="38" r="8" fill="#9aa3b2"/></g><path d="M0 214H400V262H0Z" fill="#4a4d5a"/><path d="M0 236H400" stroke="#ffd35c" stroke-width="4" stroke-dasharray="36 24" opacity=".7"/>${[40,72].map(x=>`<path d="M${x} 226L${x+8} 196H${x+14}L${x+22} 226Z" fill="#ff7a3d"/><path d="M${x+5} 208H${x+17}L${x+19} 215H${x+3}Z" fill="#fff"/>`).join('')}`],
  camp:R=>[['#16244a','#3f5d7c'],['#4c5f45','#2f3d2f'],`${Array.from({length:22},(_,i)=>`<circle cx="${(i*71+13)%400}" cy="${(i*37+7)%100}" r="${i%3?.9:1.600}" fill="#fff" opacity="${i%2?.5:.9}"/>`).join('')}<circle cx="70" cy="44" r="18" fill="#fdf3cf"/><circle cx="78" cy="40" r="16" fill="#1d2d54"/><path d="M0 176C40 130 78 122 118 150S196 176 240 142S330 104 400 150V214H0Z" fill="#22365a"/>${[6,44,300,338,372].map((x,i)=>`<path d="M${x+18} ${116+i%2*12}L${x} 168H${x+10}L${x-4} 212H${x+40}L${x+26} 168H${x+36}Z" fill="#1c3a3c"/>`).join('')}<ellipse cx="190" cy="222" rx="126" ry="10" fill="#0e1720" opacity=".35"/><path d="M92 220L176 104H196L286 220Z" fill="#f2a24a"/><path d="M176 104L186 92L196 104Z" fill="#c97a26"/><path d="M160 220L186 116L214 220Z" fill="#5a3a22"/><path d="M186 116L214 220H238Z" fill="#ffbe6e"/><path d="M186 124V218" stroke="#f7d9a8" stroke-width="2" stroke-dasharray="4 4"/><path d="M92 220L60 230M286 220L318 230" stroke="#d9cba8" stroke-width="2"/><g transform="translate(300 196)"><ellipse cx="28" cy="34" rx="34" ry="5" fill="#0e1720" opacity=".35"/><path d="M4 10H52L46 28H10Z" fill="#4a4f5c"/><path d="M14 28L8 36M42 28L48 36" stroke="#4a4f5c" stroke-width="4" stroke-linecap="round"/><path d="M8 10C14 2 22 6 28 2S42 4 48 10Z" fill="#ff7a4a"/><path d="M14 10C20 5 34 5 42 10Z" fill="#ffd27a"/></g><g transform="translate(52 188)"><path d="M10 0V-8M4 0H16L20 26H0Z" fill="#ffe6a0" stroke="#7c8794" stroke-width="2.500"/><circle cx="10" cy="13" r="26" fill="#ffe6a0" opacity=".2"/></g>`],
  er:R=>[['#eef6f8','#cfe3e8'],['#b9c9d3','#8fa3b1'],`<path d="M0 196H400V212H0Z" fill="#fff" opacity=".8"/><path d="M0 14H400" stroke="#a9bcc8" stroke-width="5"/><path d="M4 16C14 70 12 140 6 198H66C70 140 70 66 62 16ZM72 16C80 66 80 140 76 198H104C108 140 108 66 102 16Z" fill="#a9d9d2"/><path d="M24 18C30 70 30 140 26 196M46 18C52 70 52 140 48 196M88 18C92 70 92 140 90 196" stroke="#8cc4bc" stroke-width="2.5" fill="none"/><path d="M200 0V26" stroke="#8fa1b0" stroke-width="7"/><path d="M200 26L168 44M200 26L238 40" stroke="#8fa1b0" stroke-width="5" stroke-linecap="round"/><ellipse cx="164" cy="50" rx="34" ry="11" fill="#fff"/><ellipse cx="164" cy="54" rx="26" ry="6" fill="#fff3bf"/><ellipse cx="242" cy="46" rx="28" ry="9" fill="#fff"/><ellipse cx="242" cy="49" rx="21" ry="5" fill="#fff3bf"/><path d="M140 58L112 196H214L188 58Z" fill="#fff8d6" opacity=".34"/>${R(286,26,102,66,10,'#fff')+R(293,33,88,52,7,'#13232e')}<path d="M299 46H352M299 59H338M299 72H346" stroke="#3a5566" stroke-width="3" stroke-linecap="round"/><circle cx="367" cy="46" r="4" fill="#5fe3a1"/><path d="M337 92V104" stroke="#9fb2bf" stroke-width="6"/>${R(296,112,84,86,9,'#fff')+R(303,120,70,17,5,'#dbe8ee')+R(303,142,70,17,5,'#dbe8ee')+R(303,164,70,24,5,'#dbe8ee')+R(330,126,16,4,2,'#8fa3b1')+R(330,148,16,4,2,'#8fa3b1')+R(330,173,16,4,2,'#8fa3b1')}<path d="M276 40V198M264 198H288M266 44H286" stroke="#9fb2bf" stroke-width="4" stroke-linecap="round"/>${R(259,48,13,24,5,'#d9f0fa')+R(281,48,13,20,5,'#ffe1d6')}${R(112,74,30,42,7,'#fff')+R(118,81,18,4,2,'#ff8a75')+R(118,90,18,3,1.5,'#cfdbe3')+R(118,97,14,3,1.5,'#cfdbe3')+R(118,104,18,3,1.5,'#cfdbe3')}`],
  ward:R=>[['#f2f6fb','#dbe7f3'],['#c9d3de','#a4b0bf'],`<path d="M0 198H400V212H0Z" fill="#fff" opacity=".85"/>${R(26,26,120,96,12,'#fff')+R(33,33,106,82,8,'#bfe4f6')}<path d="M33 96C52 82 70 90 88 94S122 84 139 92V107C139 112 136 115 131 115H41C36 115 33 112 33 107Z" fill="#a8d8b0"/><path d="M86 33V115" stroke="#fff" stroke-width="5"/><path d="M170 8H400" stroke="#aebccb" stroke-width="5"/><path d="M176 10C184 60 182 130 176 190H212C216 130 216 60 210 10ZM214 10C222 60 220 130 216 190H246C250 130 250 60 244 10Z" fill="#b7dfd6"/>${R(270,30,104,60,10,'#fff')+R(278,38,56,8,4,'#c8d4e0')+R(278,54,84,6,3,'#dfe7ef')+R(278,66,70,6,3,'#dfe7ef')}<circle cx="356" cy="42" r="7" fill="#ff8a75"/><g transform="translate(252 128)"><ellipse cx="66" cy="88" rx="82" ry="6" fill="#31465c" opacity=".18"/><path d="M4 0V84M132 18V84" stroke="#8fa1b5" stroke-width="7" stroke-linecap="round"/><rect x="0" y="34" width="136" height="26" rx="9" fill="#fff"/><rect x="0" y="50" width="136" height="14" rx="6" fill="#8fc0e6"/><rect x="8" y="18" width="38" height="20" rx="9" fill="#e9f2fb"/><path d="M58 22V48M78 22V48M98 22V48M54 22H104" stroke="#8fa1b5" stroke-width="4" stroke-linecap="round"/></g><g transform="translate(210 96)"><path d="M6 0V118M-6 118H18" stroke="#8fa1b5" stroke-width="4" stroke-linecap="round"/><path d="M-4 4H16V28q-10 8-20 0z" fill="#d6eefa" stroke="#9fc6dc" stroke-width="1.500"/></g>`] };
const mvTo=(p,k,T,tau,dt)=>{ p.c[k]+=(T-p.c[k])*(1-Math.exp(-dt/tau)); };

CASES.push(
/* ---- 16 ---- */
{ id:'EF-16', title:'폭염 속 도로 공사장', cat:'환경', lv:'중급', est:'7~10분', xp:200, env:'site', time:'14:10', place:'도로 포장 공사장, 기온 36도',
  dispatch:'52세 남성 작업자. 횡설수설하다가 주저앉음. 몸이 불덩이 같다고 함.', goal:'열사병을 알아보고 옮기기 전부터 적극적으로 식히기',
  hz:{ rush:{ fail:1, kind:'fall', title:'롤러를 피하다 넘어졌습니다', text:'후진하던 포장 롤러 뒤로 뛰어들었다가 급히 몸을 피하며 넘어져 다쳤습니다.', why:'공사장에서는 장비를 모두 세우고 유도자를 둔 뒤에 들어갑니다.' }, wrong:{ title:'환자 체온이 더 올랐습니다', text:'뜨거운 아스팔트 위에서 처치를 시작했습니다. 바닥 열이 그대로 전해져 환자가 더 처집니다.', fx:p=>{ p.c.temp+=.4; } } },
  scene:{ q:'포장 장비가 움직이고 있고 환자는 갓 깐 아스팔트 옆에 앉아 있습니다.', o:[['장비를 모두 세우고 환자를 그늘막 아래로 옮긴다',1],['장비만 세우고 그 자리에서 처치한다',0,'달궈진 바닥 위에서는 체온이 계속 오릅니다.']] }, sceneText:'장비를 세우고 환자를 그늘막 아래로 옮겼습니다. 물과 얼음도 부탁했습니다.',
  mechText:'작업반장: "아침 7시부터 했고 물도 얼마 못 마셨어요." 두꺼운 작업복과 안전화를 신고 있습니다.', clue:[{ k:'event', t:'36도 더위에서 7시간 작업, 물을 거의 마시지 못함' }],
  patients:[{ name:'문○○', age:52, sex:'M', wt:70, look:{ hair:'#2a2624', skin:'#d79f76', shirt:'#c7d34a', hs:'crew', top:'jacket' }, heat:true, pupil:'양쪽 4 mm, 반사 정상', base:{ hr:82, sbp:116, rr:18 }, c:{ temp:41.3, con:.32, lost:820, anx:.5, glu:104 }, skinT:()=>'뜨겁고 붉고, 땀이 거의 나지 않음', pool:{ C:['반장님… 저거… 아직 안 끝났어요…','물… 아니… 집에 가야 되는데…','*허공을 보며 손을 휘젓는다.'], P:['*신음하며 고개를 돌린다.'] },
    hello:{ C:'어… 반장님? 나 안 졸았어요…', P:'*신음하며 고개를 돌린다.' }, exam:{ head:'외상은 없습니다. 입술이 바짝 말라 갈라졌습니다.', chest:'옷 안쪽까지 뜨겁습니다. 호흡이 빠르지만 대칭입니다.', legR:{ t:'종아리 근육이 단단하게 뭉쳐 있습니다.', re:'다리… 쥐…' } },
    hist:{ me:{ sx:'머리가… 깨질 것 같아…', event:'일… 해야 되는데…', allergy:'몰라…' }, conf0:'추정', other:{ who:'작업반장', a:{ event:'오후 들어 말이 이상해졌어요. 갑자기 삽을 놓고 주저앉더라고요.', onset:'20분쯤 됐어요.', pmh:'고혈압약을 먹는다고 들었어요.', meds:'혈압약이요. 소변 자주 보게 하는 약이라고 했어요.', allergy:'그런 말은 못 들었어요.', last:'점심도 거의 안 먹었어요.' }, conf:{ meds:'부분 확인', pmh:'부분 확인', allergy:'미확인' } } } }],
  tick:(p,S,dt)=>{ p.c.temp+=dt*(p.dev.cooling?(p.c.temp>38.9?-.0027:0):p.c.temp<42?.0006:0); mvTo(p,'con',clamp((p.c.temp-38.8)*.135,.04,.7),90,dt); },
  events:[{ trans:.35, when:p=>!p.ar&&p.c.temp>40.2, run:p=>{ p.c.seiz=true; p.c.secret=.4; tevent(p,'경련','온몸을 떨며 눈이 돌아갑니다. 아직 몸이 뜨겁습니다.',q=>!!q.dev.cooling&&S.acts.some(a=>a.t>S.tev.t&&['safe_sz','pos','suction'].includes(a.id))&&(q.c.seiz=false,true),'머리를 보호하며 옆으로 눕히고, 식히는 처치를 멈추지 마세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:12, tags:['중환자실','체온조절치료 24시간'], ok:2, why:'중심체온을 재며 식히고 간, 콩팥, 근육 손상을 함께 치료할 수 있습니다.' },{ n:'중앙병원', eta:7, tags:['지역응급의료기관','중환자실 만실'], ok:1, why:'초기 냉각은 가능하지만 중환자실로 다시 옮겨야 할 수 있습니다.' },{ n:'새봄의원', eta:3, tags:['외래 수액치료'], ok:0, why:'의식이 떨어진 열사병을 치료할 수 없습니다.' }],
  imp:['열사병','열탈진','뇌수막염','저혈당'], impOk:0,
  rub:[ ['평가',10,'체온 측정','의식이 나쁘면서 40도 안팎이면 열사병을 의심합니다.',p=>at(p,'temp')<Infinity],
    ['처치',20,'출발 전에 적극적 냉각 시작','뇌와 장기는 뜨거운 시간만큼 다칩니다. 식히면서 옮깁니다.',(p,S)=>at(p,'cool')<(S.depT||Infinity)],
    ['시간',8,'4분 안에 냉각 시작','물과 바람은 병원에 가지 않아도 바로 쓸 수 있습니다.',p=>by(p,'cool',240)],
    ['처치',8,'물을 먹이지 않음','의식이 처진 환자는 물이 기도로 넘어갑니다.',p=>at(p,'oralglu')===Infinity],
    ['평가',8,'혈당 측정','의식변화에서는 저혈당을 함께 확인합니다.',p=>at(p,'bst')<Infinity],
    ['평가',8,'이송 중 체온 다시 측정','식히는 정도를 조절하려면 다시 재야 합니다.',(p,S)=>S.acts.filter(a=>a.id==='temp'&&a.ok).length>=2],
    ['이송',10,'중환자 치료가 되는 병원 선정','콩팥과 간 손상까지 볼 수 있어야 합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'더위 속에서 의식이 이상하면 열사병입니다. 땀이 나고 있어도 배제하지 않습니다. 옮기는 일보다 식히는 일이 먼저이고, 옮기는 동안에도 계속 식힙니다.', refs:['KDCA','NJ'] },
/* ---- 17 ---- */
{ id:'EF-17', title:'누우면 숨이 막히는 할머니', cat:'호흡곤란', lv:'중급', est:'8~11분', xp:210, env:'home', time:'04:40', place:'단독주택 안방',
  dispatch:'78세 여성, 자다가 숨이 차서 깸. 앉아서 숨을 몰아쉬고 있음.', goal:'급성 심부전 폐부종을 천식과 구분하고 앉힌 채 산소화하기',
  hz:{ rush:{ title:'마당 개에게 물릴 뻔했습니다', text:'묶이지 않은 개가 달려들어 장비를 떨어뜨렸습니다. 보호자가 개를 묶는 동안 40초가 지났습니다.', fx:(p,S)=>{ S.t+=40; } }, wrong:{ title:'환자가 새파래졌습니다', text:'바로 눕히자 환자가 두 팔을 휘저으며 숨을 쉬지 못합니다. 급히 다시 앉혔습니다.', fx:p=>{ p.c.lung=Math.min(.9,p.c.lung+.1); p.c.anx+=1.5; } } },
  scene:{ q:'마당에 묶이지 않은 개가 있고, 환자는 침대 끝에 앉아 있습니다.', o:[['개를 묶게 하고 앉은 자세 그대로 다가간다',1],['개를 묶게 하고 우선 침대에 눕힌다',0,'폐에 물이 찬 환자는 누우면 숨을 쉴 수 없습니다.']] }, sceneText:'보호자가 개를 묶었습니다. 환자는 앉은 자세를 유지하게 했습니다.',
  mechText:'베개가 네 개 쌓여 있습니다. 약 봉투에는 심부전약과 이뇨제가 있고, 이뇨제가 일주일 치 남아 있습니다.', clue:[{ k:'meds', t:'심부전약과 이뇨제. 이뇨제는 일주일 치가 그대로 남음' }],
  patients:[{ name:'서○○', age:78, sex:'F', wt:61, posture:'sit', bestPos:'sit', look:{ hair:'#cfcac6', skin:'#ecc6a6', shirt:'#8f9fd0', hs:'perm', top:'cardi' }, base:{ hr:86, sbp:176, rr:19 }, c:{ lung:.64, anx:2.4, pump:.92, glu:138 }, clammy:2, ecg12:'동성빈맥, 좌심실 비대 소견. 새로운 ST 분절 상승은 없음', ecgKey:'nl',
    hello:{ A:'숨이… 물에 빠진 것 같아… 눕히지 마…', C:'숨… 숨이…' }, exam:{ neck:{ t:'앉아 있는데도 목정맥이 불룩합니다.', f:'jvd' }, legR:{ t:'누르면 자국이 오래 남는 부종이 있습니다.', f:'edemaLeg', re:'요 며칠… 신발이 안 들어갔어…' }, legL:'양쪽 다리가 같이 부었습니다.', chest:'호흡할 때 갈비뼈 사이가 들어갑니다. 눌러도 아프지 않습니다.' },
    hist:{ me:{ sx:'숨이 차… 누우면 더 죽겠어…', event:'자다가… 갑자기 깼어…', onset:'한 시간 됐어… 며칠 전부터 조금씩 찼고…', provoke:'앉으면… 좀 나아…', quality:'가슴이 물에 잠긴 것 같아…', radiate:'안 아파… 숨만 차…', severity:'숨찬 거? 9점…', allergy:'없어…', meds:'심장약… 소변약은 화장실 때문에 안 먹었어…', pmh:'심부전이랑… 고혈압…', last:'저녁에 된장국 먹었어…', pde5:'그런 거 몰라… 안 먹어…' }, other:{ who:'아들', a:{ pmh:'재작년에 심부전으로 입원하셨어요. 천식은 없어요.', meds:'심장약 드시는데 이뇨제를 며칠 거르셨대요.', onset:'일주일 새 다리가 많이 부으셨어요.', allergy:'없어요.', event:'새벽에 숨소리가 그렁거려서 와 봤어요.' } } } }],
  extraQ:[Q_PDE],
  tick:(p,S,dt)=>{ if (p.ar) return; const up=p.posture==='sit'||p.posture==='fowler', n=p.meds.filter(m=>m.n==='니트로글리세린').length; mvTo(p,'lung',clamp(.7+Math.min(.16,(p.tired||0)*.0002)-(up?.12:-.14)-Math.min(n,3)*.1-(p.dev.bvm?.1:0)+(p.evL||0),.2,.95),260,dt); if (p.v.spo2<88&&!p.dev.bvm) p.tired=(p.tired||0)+dt; p.c.drive=Math.min(p.c.drive,clamp(1.02-Math.max(0,(p.tired||0)-240)*.0009,.42,1)); },
  events:[{ trans:.35, when:p=>!p.ar, run:p=>{ p.evL=.16; p.c.lung=Math.min(.9,p.c.lung+.2); p.c.drive=.5; p.c.secret=.2; tevent(p,'지쳐 가는 호흡','분홍색 거품 가래가 나오고 호흡이 얕아집니다. 고개가 자꾸 떨어집니다.',q=>!!q.dev.bvm,'산소만으로는 부족합니다. 호흡에 맞춰 BVM으로 환기를 도우세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:13, tags:['심장중환자실','비침습 환기 24시간'], ok:2, why:'양압 환기와 심장 원인 치료를 바로 할 수 있습니다.' },{ n:'중앙병원', eta:8, tags:['지역응급의료센터','비침습 환기 가능'], ok:2, why:'가까우면서 양압 환기가 가능합니다. 심장 정밀치료는 이후에 옮길 수 있습니다.' },{ n:'새봄내과의원', eta:4, tags:['외래','야간 진료 없음'], ok:0, why:'이 시간에는 문을 닫았고 응급 치료가 안 됩니다.' }],
  imp:['급성 심부전에 의한 폐부종','천식 급성 악화','폐렴','공황발작'], impOk:0,
  rub:[ ['처치',12,'앉은 자세 유지','상체를 세우면 심장으로 돌아오는 피가 줄고 숨쉬기가 나아집니다.',p=>['sit','fowler'].includes(p.posture)||!!p.dev.bvm],
    ['평가',12,'산소 전에 또는 바로 뒤에 호흡음 청진','수포음은 폐부종, 천명음은 천식 쪽 단서입니다. 심부전에서도 천명음이 들릴 수 있습니다.',p=>at(p,'lung')<=300],
    ['처치',12,'3분 안에 고농도 산소','포화도가 80%대로 떨어진 환자입니다.',p=>by(p,'o2',180)||by(p,'bvm',180)],
    ['처치',10,'수액을 넣지 않음','이미 폐에 물이 찼습니다. 수액은 폐부종을 키웁니다.',p=>at(p,'fluid')===Infinity],
    ['평가',8,'혈압 측정 뒤 질산염 판단','혈압이 높으면 의사 지시로 니트로글리세린을 쓸 수 있습니다.',p=>!!p.m.sbp&&(!p.ntgN||p.done.nibp<=p.done.ntg)],
    ['소통',8,'거른 약 확인','이뇨제를 거른 것이 악화의 이유입니다.',p=>!!p.known.meds],
    ['처치',12,'지쳐 가는 호흡을 BVM으로 보조','호흡이 약해지면 산소만으로는 부족합니다.',(p,S)=>S.tevDone.some(e=>e.title==='지쳐 가는 호흡')||S.tev?S.tevDone.some(e=>e.title==='지쳐 가는 호흡'):null],
    ['이송',6,'양압 환기가 가능한 병원 선정','도착하자마자 비침습 환기가 필요합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'숨이 차면서 누울 수 없고 다리가 부었다면 심장부터 의심합니다. 눕히지 않고, 수액을 넣지 않고, 지치기 전에 환기를 돕습니다.', refs:['NJ','NTG','L14'] },
/* ---- 18 ---- */
{ id:'EF-18', title:'캠핑장 텐트에서 깨지 않는 남성', cat:'중독', lv:'중급', est:'6~9분', xp:210, env:'camp', time:'06:50', place:'캠핑장, 닫힌 텐트',
  dispatch:'41세 남성, 텐트에서 흔들어도 잘 깨지 않음. 아내는 머리가 아프고 토했다고 함.', goal:'일산화탄소 중독 의심, 대원 안전, 정상으로 보이는 산소포화도에 속지 않기',
  hz:{ rush:{ fail:1, kind:'dead', title:'대원도 쓰러졌습니다', text:'환기되지 않은 텐트 안에서 환자를 깨우다가 머리가 핑 돌며 주저앉았습니다. 다른 구급대가 두 사람을 모두 꺼냈습니다.', why:'일산화탄소는 색도 냄새도 없습니다. 밀폐된 곳에서 여러 명이 함께 아프면 환기와 농도 측정이 먼저입니다.' }, wrong:{ fail:1, kind:'dead', title:'대원도 쓰러졌습니다', text:'입구를 닫은 텐트 안에서 처치하다가 어지럽고 다리에 힘이 풀렸습니다.', why:'원인이 남아 있는 공간에서는 처치하지 않습니다.' } },
  scene:{ q:'텐트 입구는 닫혀 있고 안쪽에 숯이 남은 화로가 보입니다.', o:[['텐트를 모두 열어 환기하고 환자를 밖으로 옮긴다',1],['추우니 텐트 안에서 처치한다',0,'원인이 남은 공간에서는 환자도 대원도 계속 중독됩니다.']] }, sceneText:'텐트를 모두 열고 환자를 바람이 통하는 곳으로 옮겼습니다. 구조대에 가스 측정도 요청했습니다.',
  mechText:'텐트 안에 덜 꺼진 숯 화로가 있습니다. 창은 모두 닫혀 있었습니다. 개도 밖으로 나와 토하고 있습니다.', clue:[{ k:'event', t:'닫힌 텐트 안에서 숯불을 켜 둔 채 잠' }],
  patients:[{ name:'배○○', age:41, sex:'M', wt:76, look:{ hair:'#2b2523', skin:'#efbfa0', shirt:'#5d8f6f', hs:'spike', top:'hood' }, co:true, base:{ hr:92, sbp:124, rr:18 }, c:{ con:.36, glu:112, anx:0 }, pupil:'양쪽 4 mm, 반사 정상', ecg12:'동성빈맥, V4~V6 ST 분절이 약간 내려감', ecgKey:'nl',
    pool:{ C:['머리… 아파…','여기… 어디야…','*눈을 떴다가 다시 감는다.'], P:['*얼굴을 찡그리며 신음한다.'] }, hello:{ C:'으… 머리…', P:'*흔들자 신음만 한다.' }, exam:{ head:'다친 곳은 없습니다. 콧속과 입안에 그을음도 없습니다.', chest:'호흡음이 깨끗하고 대칭입니다.' },
    hist:{ me:{ sx:'머리가… 울려…', event:'잤는데…', allergy:'…' }, conf0:'추정', other:{ who:'아내', a:{ event:'추워서 숯불을 안에 들여놓고 잤어요.', onset:'5시쯤 제가 먼저 머리가 아파서 깼어요. 남편은 그때도 안 일어났어요.', sx:'저도 머리가 아프고 토했어요. 개도 이상해요.', pmh:'건강해요.', meds:'먹는 약 없어요.', allergy:'없어요.', last:'어젯밤 11시쯤 고기 먹었어요. 술은 맥주 한 캔이요.' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; const o=p.dev.o2, hi=p.dev.bvm&&p.dev.bvm.o2||o&&o.type==='nrb'&&o.flow>=10; mvTo(p,'con',hi?.1:o?.3:.44,hi?620:500,dt); },
  events:[{ trans:.4, when:p=>!p.ar, run:p=>{ p.c.secret=.5; tevent(p,'구토','환자가 갑자기 토합니다. 마스크 안에 토사물이 고였습니다.',q=>q.c.secret<.1,'마스크를 벗기고 흡인한 뒤 다시 고농도 산소를 주세요.'); } }],
  hosp:[{ n:'강산의료원 응급의료센터', eta:16, tags:['고압산소치료 24시간','중환자실'], ok:2, why:'의식을 잃은 일산화탄소 중독은 고압산소치료를 고려합니다.' },{ n:'중앙병원', eta:7, tags:['지역응급의료기관','고압산소 불가'], ok:1, why:'산소 치료는 되지만 고압산소가 필요하면 다시 옮겨야 합니다.' },{ n:'캠핑타운 의원', eta:4, tags:['외래'], ok:0, why:'중독 환자를 치료할 장비가 없습니다.' }],
  imp:['일산화탄소 중독','뇌졸중','급성 알코올 중독','저혈당'], impOk:0,
  rub:[ ['평가',10,'현장 단서 확인','숯 화로와 함께 아픈 가족이 진단의 열쇠입니다.',p=>at(p,'mech')<Infinity||at(p,'collat')<Infinity],
    ['처치',20,'포화도가 정상이어도 고농도 산소','일반 산소측정기는 일산화탄소가 붙은 혈색소를 정상으로 읽습니다.',(p,S)=>S.acts.some(a=>a.id==='o2'&&a.ok&&a.par&&a.par.type==='nrb'&&a.par.flow>=10)||at(p,'bvm')<Infinity],
    ['시간',8,'3분 안에 산소 시작','산소가 일산화탄소를 밀어내는 유일한 현장 치료입니다.',p=>by(p,'o2',180)||by(p,'bvm',180)],
    ['평가',8,'혈당 측정','의식저하의 다른 원인을 빠르게 배제합니다.',p=>at(p,'bst')<Infinity],
    ['소통',8,'함께 있던 아내의 증상 확인','같은 공간의 사람도 환자입니다.',p=>at(p,'collat')<Infinity],
    ['처치',8,'구토 뒤 기도 정리','흡인 뒤 산소를 다시 줍니다.',(p,S)=>S.tevDone.some(e=>e.title==='구토')],
    ['이송',14,'고압산소치료가 가능한 병원 선정','의식을 잃은 적이 있으면 고압산소치료를 고려합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'산소포화도 98%가 안전을 뜻하지 않는 대표 상황입니다. 여럿이 함께 머리가 아프면 일산화탄소를 떠올리고, 숫자와 상관없이 산소를 줍니다.', refs:['MSD','L14'] },
/* ---- 19 ---- */
{ id:'EF-19', title:'파스를 붙이고 잠든 어머니', cat:'중독', lv:'고급', est:'7~10분', xp:230, env:'home', time:'13:25', place:'아파트 작은방',
  dispatch:'74세 여성, 낮잠에서 깨지 않음. 숨을 아주 느리게 쉰다고 함.', goal:'느린 호흡과 바늘구멍 동공에서 진통제 과량을 의심하고 환기부터 하기',
  hz:{ rush:{ title:'방문이 잠겨 있었습니다', text:'집안 상황을 묻지 않고 들어가다 잠긴 방문 앞에서 멈췄습니다. 열쇠를 찾는 데 30초가 걸렸습니다.', fx:(p,S)=>{ S.t+=30; p.v.spo2-=5; } }, wrong:{ title:'약이 더 흡수됐습니다', text:'전기장판을 켠 채로 처치를 시작했습니다. 따뜻할수록 붙인 약이 빨리 흡수됩니다.', fx:p=>{ p.c.drive=Math.max(.12,p.c.drive-.06); } } },
  scene:{ q:'좁은 방 안, 환자는 켜진 전기장판 위에 누워 있습니다.', o:[['전기장판을 끄고 처치할 공간을 만든다',1],['추워 보이니 전기장판은 그대로 둔다',0,'붙이는 약은 열을 받으면 더 빨리 흡수됩니다.']] }, sceneText:'전기장판을 끄고 가구를 밀어 공간을 만들었습니다.',
  mechText:'머리맡에 허리 파스 봉지가 있고, 그 옆에 남편 이름이 적힌 병원 처방 진통 패치 상자가 열려 있습니다.', clue:[{ k:'meds', t:'남편이 처방받은 마약성 진통 패치 상자가 열려 있음' }],
  patients:[{ name:'조○○', age:74, sex:'F', wt:52, look:{ hair:'#bdb7b3', skin:'#e8c3a4', shirt:'#c98b5e', hs:'perm', top:'cardi' }, patch:true, base:{ hr:62, sbp:112, rr:14 }, c:{ drive:.3, con:.42, glu:118, anx:0 }, pupil:'양쪽 1 mm, 바늘구멍처럼 작음', cool:true, ecg12:'동성서맥, 다른 이상 없음', ecgKey:'nl',
    exposeFind:{ t:'허리와 등에 살색 패치 세 장이 붙어 있습니다.', f:['patch'] }, back:'허리와 등에 살색 패치 세 장이 붙어 있습니다.', hello:{ P:'*어깨를 세게 두드리자 숨을 한 번 쉰다.', C:'*눈을 떴다가 바로 감는다.' }, exam:{ back:{ t:'허리와 등에 살색 패치 세 장이 붙어 있습니다. 파스가 아니라 처방 진통 패치입니다.', f:'patch' }, head:'다친 곳은 없습니다. 입술이 푸르스름합니다.', armR:'주사 자국이 없습니다.' },
    hist:{ other:{ who:'딸', a:{ event:'허리가 아프다고 파스를 붙이고 주무셨어요. 두 시간째 안 일어나세요.', onset:'11시쯤 주무셨어요.', meds:'혈압약만 드세요. 아버지가 암 때문에 붙이는 진통제를 쓰시는데… 설마 그걸….', pmh:'고혈압이요. 허리 디스크도 있고요.', allergy:'없으세요.', last:'아침 9시에 드셨어요.' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; const off=p.dev.patchOff?S.t-p.dev.patchOff:0; mvTo(p,'drive',off?.5:.16,off?1500:900,dt); mvTo(p,'con',off?.34:.5,off?1300:900,dt); },
  events:[{ trans:.35, when:p=>!p.ar&&!p.dev.bvm, run:p=>{ p.c.drive=.08; tevent(p,'호흡 멈춤','환자가 숨을 쉬지 않습니다. 맥박은 아직 만져집니다.',q=>!!q.dev.bvm,'맥박이 있으면 가슴압박이 아니라 환기입니다. BVM으로 6초마다 한 번 불어 넣으세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:11, tags:['중환자실','해독제 보유','인공호흡기'], ok:2, why:'해독제를 투여한 뒤에도 하루 가까이 지켜봐야 합니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','해독제 보유','중환자실 만실'], ok:1, why:'해독제는 있지만 오래 지켜볼 자리가 없습니다.' },{ n:'허리튼튼정형외과', eta:4, tags:['외래','물리치료'], ok:0, why:'호흡이 멈출 수 있는 환자를 치료할 수 없습니다.' }],
  imp:['마약성 진통 패치 과량에 의한 호흡저하','뇌졸중','저혈당 혼수','수면제 과량'], impOk:0,
  rub:[ ['평가',8,'동공 확인','의식저하, 느린 호흡, 바늘구멍 동공이 함께 있으면 마약성 진통제를 의심합니다.',p=>!!p.find.pupil],
    ['처치',20,'3분 안에 BVM 환기','산소만 대서는 소용없습니다. 숨을 대신 쉬어 줘야 합니다.',p=>by(p,'bvm',180)],
    ['평가',10,'등까지 노출해 패치 찾기','붙이는 약은 옷 속에 있습니다.',p=>!!p.find.patch],
    ['처치',12,'패치를 모두 제거','떼지 않으면 계속 흡수됩니다.',p=>!!p.dev.patchOff],
    ['평가',8,'혈당 측정','저혈당을 함께 배제합니다.',p=>at(p,'bst')<Infinity],
    ['처치',8,'맥박이 있는 환자에게 압박하지 않음','호흡만 멈춘 상태에서는 환기가 치료입니다.',(p,S)=>!S.acts.some(a=>a.id==='cpr'&&!p.ar&&!p.arHist)],
    ['이송',10,'해독제와 중환자실이 있는 병원 선정','약은 뗀 뒤에도 피부에 남아 다시 처질 수 있습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'해독제인 날록손은 별표 14의 응급구조사 업무에 없습니다. 그래도 환기만 잘하면 환자는 버팁니다. 패치는 떼어 낸 뒤에도 피부에 남은 약이 몇 시간 이어지므로 끝까지 숨을 지켜봅니다.', refs:['FTN','NJ','L14'] },
/* ---- 20 ---- */
{ id:'EF-20', title:'열이 나고 축 처진 요양원 어르신', cat:'감염', lv:'고급', est:'7~10분', xp:220, env:'ward', time:'16:30', place:'요양원 2인실',
  dispatch:'83세 남성, 어제부터 열. 오늘 오후부터 대답이 없고 숨이 빠름.', goal:'패혈증 쇼크를 현장에서 알아채고 병원에 먼저 알리기',
  hz:{ rush:{ title:'감염에 노출됐습니다', text:'격리 안내를 읽지 않고 들어갔습니다. 옆 병상 환자도 기침하고 있습니다. 활동 뒤 노출 보고가 필요합니다.', fx:(p,S)=>{ S.t+=20; } }, wrong:{ title:'환자가 더 처졌습니다', text:'앉혀서 휠체어로 옮기자 얼굴이 하얘지고 고개가 떨어졌습니다. 다시 눕혔습니다.', fx:p=>{ p.fx.push({ k:'sbp', a:-18, t:S.t, on:1, pk:15, end:240 }); } } },
  scene:{ q:'문 앞에 호흡기 감염 주의 안내가 있고 방 안에 환자가 둘입니다.', o:[['마스크를 확인하고 침대째 옮길 길을 만든다',1],['휠체어에 앉혀 빨리 데리고 나온다',0,'혈압이 낮은 환자를 앉히면 뇌로 가는 피가 더 줄어듭니다.']] }, sceneText:'마스크를 다시 확인하고 들것이 들어올 길을 만들었습니다.',
  mechText:'간호 기록: 어제 저녁 38.4도, 오늘 아침 기침과 누런 가래, 점심을 먹지 못함. 해열제를 두 번 먹었습니다.', clue:[{ k:'event', t:'어제부터 발열, 기침과 누런 가래, 식사 못 함, 해열제 2회' }],
  patients:[{ name:'남○○', age:83, sex:'M', wt:56, look:{ hair:'#d4d2d0', skin:'#e6bd9b', shirt:'#9db4c9', hs:'recede', top:'shirt' }, nohive:true, base:{ hr:62, sbp:122, rr:17 }, c:{ temp:39.2, vaso:.24, lost:760, lung:.3, con:.2, glu:168, anx:.3 }, bestPos:'legs', pupil:'양쪽 3 mm, 반사 느림', skinT:p=>p.v.sbp<95?'얼굴은 뜨겁고, 무릎은 얼룩덜룩하며 손끝은 차가움':'뜨겁고 마름', lungT:'오른쪽 아래에서 거친 수포음이 들립니다. 왼쪽은 깨끗합니다.', ecg12:'동성빈맥, ST 변화 없음', ecgKey:'nl',
    pool:{ C:['으응…','춥다… 추워…','*눈을 떴다가 초점 없이 천장을 본다.'], P:['*신음한다.'] }, hello:{ C:'으응… 누구…', A:'추워…' }, exam:{ chest:'오른쪽 아래 가슴에서 그르렁거림이 손으로 느껴집니다.', legR:{ t:'무릎 주변 피부가 그물처럼 얼룩덜룩합니다.', f:'mottle' }, back:'엉치에 얕은 욕창이 있습니다. 진물은 없습니다.' },
    hist:{ me:{ sx:'추워…', allergy:'몰라…' }, conf0:'추정', other:{ who:'요양보호사', a:{ event:'어제 저녁부터 열이 났고 오늘은 밥도 못 드셨어요.', onset:'오후 2시쯤부터 대답을 잘 안 하세요.', pmh:'당뇨, 치매가 있으세요. 평소에는 이름도 말하시고 걸어 다니세요.', meds:'당뇨약이랑 치매약이요. 해열제를 아침저녁으로 드렸어요.', allergy:'페니실린 알레르기라고 차트에 적혀 있어요.', last:'아침에 죽 두 숟갈이요.' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; const f=(p.fluid||0); p.c.lost+=dt*.22; mvTo(p,'con',clamp(.2+(96-p.v.sbp)*.006-(f>250?.05:0),.08,.6),200,dt); },
  events:[{ trans:.4, when:p=>!p.ar, run:p=>{ p.fx.push({ k:'sbp', a:-14, t:S.t, on:5, pk:60, end:900 }); tevent(p,'혈압 저하','요골맥박이 약해지고 환자가 부르는 소리에 늦게 반응합니다.',q=>q.m.sbp&&q.m.sbp.t>S.tev.t&&(q.posture==='legs'||q.posture==='supine'||!!q.dev.bag),'혈압을 다시 재고, 눕힌 채 지시받은 수액을 이어 가세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:12, tags:['중환자실','24시간 검사와 항생제'], ok:2, why:'도착하자마자 검사, 항생제, 승압제를 시작할 수 있습니다.' },{ n:'중앙병원', eta:8, tags:['지역응급의료센터','중환자실 2병상'], ok:2, why:'가깝고 중환자 치료가 가능합니다.' },{ n:'은빛요양병원', eta:4, tags:['요양','응급실 없음'], ok:0, why:'쇼크를 치료할 수 없습니다.' }],
  imp:['폐렴에 의한 패혈증 쇼크 의심','탈수','뇌졸중','저혈당'], impOk:0,
  rub:[ ['평가',10,'5분 안에 호흡수, 혈압, 의식 확인','감염이 의심되면서 이 셋이 나쁘면 패혈증입니다.',p=>by(p,'breath',300)&&by(p,'nibp',300)],
    ['평가',8,'체온 측정','발열은 감염을 가리키지만, 노인은 열이 없을 수도 있습니다.',p=>at(p,'temp')<Infinity],
    ['소통',10,'평소 상태를 물어보기','치매가 있어도 평소보다 처졌다면 새로운 의식변화입니다.',p=>!!p.known.pmh&&at(p,'collat')<Infinity],
    ['소통',8,'페니실린 알레르기 전달','항생제를 바로 써야 하므로 꼭 알려야 하는 정보입니다.',p=>!!p.known.allergy],
    ['처치',10,'지시받은 수액 투여 (1급)','호흡음을 확인하며 나누어 줍니다.',(p,S)=>S.grade===2?null:(p.fluid||0)>0||!!p.dev.bag],
    ['처치',8,'앉히지 않고 눕혀서 이송','쇼크 환자는 세우지 않습니다.',p=>!['sit','fowler'].includes(p.posture)],
    ['시간',10,'현장 체류 14분 이내 출발','항생제가 늦어질수록 사망 위험이 커집니다.',(p,S)=>S.depT<=840],
    ['이송',10,'패혈증 의심을 미리 알림','도착 전에 준비하면 항생제까지의 시간이 줄어듭니다.',(p,S)=>!!S.flags.notify&&S.hosp&&S.hosp.ok===2] ],
  teach:'노인의 패혈증은 "그냥 기운이 없다"로 시작합니다. 빠른 호흡, 낮은 혈압, 평소와 다른 의식을 묶어서 보고 병원에 먼저 알립니다.', refs:['SEP','L14'] }
);

/* =====================================================================
   10-2. 사건 21~32 : 주취 신고, 비응급 신고, 잠긴 문, 해양경찰, 산업체 의무실, 특수구급대
   근거는 SRC 에 적은 공개 자료다. 나빠지는 속도, 감압병 정도(dcs), 눌린 다리를 빼낸 뒤 심장이 멈추기까지의 시간은
   교육용으로 정한 값이다. 전문가 감수 전. 모든 인물, 장소, 병원, 거리는 가상이다
   ===================================================================== */
ENV2.sea=R=>[['#8fd0f2','#e2f4fb'],['#a98d68','#7f6748'],`<path d="M0 112H400V214H0Z" fill="#2f7fb0"/><path d="M0 134q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0M0 160q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" stroke="#8cc7e6" stroke-width="3" fill="none"/><path d="M0 178H400M0 196H400M30 172V214M110 172V214M190 172V214M270 172V214M350 172V214" stroke="#fff" stroke-width="5"/>`];
ENV2.plant=R=>[['#d5dde8','#aab7c7'],['#7d8694','#5c6473'],`<path d="M0 30H400" stroke="#f0b429" stroke-width="12"/>${[20,112,204,296].map(x=>R(x,56,78,66,4,'#e6eef7')+`<path d="M${x+39} 56V122M${x} 89H${x+78}" stroke="#93a1b3" stroke-width="4"/>`).join('')}<path d="M0 206H400" stroke="#ffd35c" stroke-width="6" stroke-dasharray="26 18"/>`];
ENV2.hill=R=>[['#9fd3f0','#f7e6cf'],['#8a7a5e','#63573f'],`<path d="M0 214V130L70 76L130 128L210 58L290 132L350 92L400 128V214Z" fill="#7f9b7a"/><path d="M0 214V170L90 126L180 178L280 130L400 182V214Z" fill="#c98a3c"/><path d="M40 214l14-40 14 40zM330 214l16-46 16 46z" fill="#a8622a"/>`];

const hiO2=p=>!!(p.dev.o2&&p.dev.o2.type==='nrb'&&p.dev.o2.flow>=10||p.dev.bvm&&p.dev.bvm.o2)&&!(S.gear&&S.gear.dry), flatNow=p=>['supine','recovery','left'].includes(p.posture);
const after=(p,ids)=>S.acts.some(a=>a.p===p.i&&a.ok&&S.tev&&a.t>S.tev.t&&ids.includes(a.id)), cntAct=(p,ids)=>S.acts.filter(a=>a.p===p.i&&a.ok&&ids.includes(a.id)).length, didNrb=(p,s)=>S.acts.some(a=>a.p===p.i&&a.id==='o2'&&a.ok&&a.t<=s&&a.par&&a.par.type==='nrb'&&a.par.flow>=10)||at(p,'bvm')<=s, tevOk=(S,t)=>S.tevDone.some(e=>e.title===t);

CASES.push(
/* ---- 21 ---- */
{ id:'EF-21', title:'길에 누운 취객', cat:'외상', lv:'고급', est:'8~11분', xp:230, env:'street', time:'01:20', place:'먹자골목 뒤 돌계단 아래', csp:true, trauma:true, tense:1,
  dispatch:'50대 남성이 술에 취해 길에 누워 있음. 말을 걸면 욕을 한다고 함.', goal:'술 냄새에 가려진 머리 손상을 찾고, 흥분한 환자에게 안전하게 다가가기',
  hz:{ rush:{ fail:1, kind:'hit', title:'얼굴을 맞았습니다', text:'말을 걸지 않고 어깨를 흔들어 깨웠습니다. 놀란 환자가 휘두른 주먹에 맞아 대원이 계단에 머리를 부딪혔습니다.', why:'취한 사람은 갑자기 닿는 손을 공격으로 느낍니다. 두 팔 거리 밖에서 먼저 말을 걸고, 위험하면 경찰을 함께 부릅니다.' }, wrong:{ title:'환자가 목을 움켜쥡니다', text:'겨드랑이를 잡고 일으켜 앉히자 비명을 지르며 주저앉았습니다. 목을 다쳤을 수 있는 환자를 고정 없이 움직였습니다.', fx:p=>{ p.c.pain=Math.min(10,p.c.pain+2); p.c.icp+=.04; } } },
  scene:{ q:'환자가 돌계단 맨 아래에 누워 허공에 욕을 합니다. 빈 술병이 굴러다니고 구경하는 사람이 있습니다.', o:[['병을 치우고 두 팔 거리에서 이름을 밝히며 말을 건다',1],['취한 사람이니 겨드랑이를 잡고 일으켜 앉힌다',0,'어디를 다쳤는지 아직 모릅니다. 계단 아래에 쓰러진 사람은 목을 다쳤을 수 있습니다.']] }, sceneText:'술병을 치우고 구경하던 사람들을 물러서게 했습니다. 환자가 볼 수 있는 쪽에서 천천히 다가갔습니다.',
  mechText:'계단 맨 아래 모서리에 피와 머리카락이 묻어 있습니다. 신발 한 짝이 여덟 칸 위에 있습니다. 편의점 주인: "쿵 소리가 나서 나와 보니 앉아서 멀쩡하게 말을 했어요. 그러더니 20분쯤 지나 저렇게 늘어졌어요."', clue:[{ k:'event', t:'계단 여덟 칸에서 굴러 떨어짐. 잠깐 멀쩡했다가 다시 처짐' }],
  mild:{ need:['avpu','airway','breath','circ','spo2','nibp','bst','disab'], lost:'다섯 시간 뒤 같은 계단 아래에서 다시 신고가 들어왔습니다. 머리 안에 피가 고인 환자는 이미 숨을 쉬지 않았습니다.', why:'술에 취한 사람도 머리를 다치고 뇌출혈이 생깁니다. 술 냄새는 진단이 아닙니다.', say:['술이 깨면 일어날 수 있다고 알려 주고, 편의점 주인에게 지켜봐 달라고 부탁한다','경찰에 넘기고 바로 나온다'] },
  patients:[{ name:'안○○', age:52, sex:'M', wt:76, look:{ hair:'#3a3432', skin:'#e0ac88', shirt:'#45557a', blood:true, hs:'side', top:'jacket' }, base:{ hr:82, sbp:138, rr:16 }, c:{ icp:.12, con:.1, pain:4, anx:1.6, glu:112 }, wound:true, needCsp:true, bestPos:'supine',
    pupil:p=>p.c.icp<.34?'양쪽 4 mm, 빛 반사가 조금 느림':p.c.icp<.5?'오른쪽 5 mm, 왼쪽 3 mm. 오른쪽 반사가 느림':'오른쪽 6 mm로 커지고 빛에 반응 없음. 왼쪽 3 mm',
    pool:{ C:['뭐… 왜… 나 안 취했어…','놔… 집에 갈 거야…','*허공에 대고 중얼거린다.'], P:['*신음하며 얼굴을 찡그린다.'] }, hello:{ A:'누구야… 건드리지 마! 나 멀쩡해!', C:'누구야… 건드리지 마… 나 멀쩡해…', P:'*불러도 눈을 뜨지 않고 신음한다.' },
    exam:{ head:{ t:'오른쪽 관자놀이에 5 cm 혹이 있고 뒤쪽 머리카락이 피로 엉겨 있습니다.', f:'headwound', re:'아! 거기 만지지 마…' }, neck:{ t:'목 뒤 가운데를 누르면 아파합니다.', f:'neckpain', re:'으… 목…' }, chest:'움직임이 대칭이고 눌러도 아파하지 않습니다.', abd:'부드럽고 압통이 없습니다.', armL:'손바닥에 긁힌 상처가 있습니다.' }, back:'등에 멍이 있으나 뼈를 눌러도 아파하지 않습니다.',
    cms:p=>p.c.icp>.4?'왼쪽 팔과 다리의 힘이 오른쪽보다 약합니다.':'네 팔다리를 모두 움직입니다. 힘의 차이는 뚜렷하지 않습니다.',
    hist:{ me:{ sx:'머리… 깨질 것 같아…', event:'몰라… 한잔했지… 계단이… 빙글 돌았어…', allergy:'없어…', meds:'피 안 굳는 약… 그거 먹어…', pmh:'심장이 좀…', last:'소주… 두 병인가…' }, conf0:'추정', other:{ who:'편의점 주인', a:{ event:'계단에서 쿵 소리가 났어요. 나와 보니 맨 아래에 앉아 있었고요.', onset:'1시 조금 전이에요. 처음엔 저랑 말도 했어요.', sx:'점점 말이 어눌해지고 자꾸 누우려고 해요.', pmh:'단골인데 병은 몰라요.', meds:'가끔 약국 봉투를 들고 오시던데 무슨 약인지는 몰라요.', allergy:'모르겠어요.', last:'저녁부터 드신 것 같아요.' }, conf:{ pmh:'미확인', meds:'부분 확인', allergy:'미확인' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; mvTo(p,'icp',.62,1500,dt); if (p.c.icp>.5) p.c.drive=Math.max(.45,p.c.drive-dt*.0006); },
  events:[{ trans:.3, when:p=>!p.ar, run:p=>{ p.c.secret=.55; tevent(p,'구토','누운 채로 토합니다. 술 냄새 나는 토사물이 입안에 고였습니다.',q=>q.c.secret<.12,'목을 고정한 채 몸을 통째로 옆으로 돌리고 흡인하세요.'); } },
    { trans:.62, when:p=>!p.ar, run:p=>{ p.c.icp=Math.max(p.c.icp,.52); tevent(p,'갑자기 조용해짐','욕을 하던 환자가 말을 멈췄습니다. 불러도 눈을 뜨지 않고 숨이 고르지 않습니다.',q=>after(q,['disab','reass'])&&!!(q.dev.o2||q.dev.bvm),'동공을 다시 보고 산소와 환기를 확인하세요. 달라진 것을 병원에 알리세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:13, tags:['외상팀 24시간','신경외과 응급수술','CT'], ok:2, why:'머리 안 출혈은 바로 CT를 찍고 수술해야 합니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','CT 가능','머리 수술 불가'], ok:1, why:'CT는 찍을 수 있지만 수술하려면 다시 옮겨야 합니다.' },{ n:'주취자 보호센터', eta:5, tags:['술 깰 때까지 보호','경찰 상주'], ok:0, why:'술이 깨기를 기다리는 동안 머리 안 출혈이 커집니다.' }],
  imp:['머리 손상에 의한 뇌출혈 의심','단순 주취','저혈당 혼수','뇌전증 발작 뒤 혼미'], impOk:0,
  rub:[ ['안전',10,'말을 걸고 나서 손을 댐','흥분한 환자는 갑작스러운 손길을 공격으로 느낍니다.',(p,S)=>!!S.tense&&!S.tense.n&&!!S.tense.ok],
    ['평가',12,'계단과 핏자국 확인','취했다는 말 뒤에 떨어진 흔적이 있습니다.',(p,S)=>!!S.flags.mech],
    ['평가',10,'동공과 신경 확인','한쪽 동공이 커지면 머리 안 압력이 오르고 있다는 신호입니다.',p=>at(p,'disab')<Infinity],
    ['평가',8,'혈당 측정','저혈당은 술에 취한 모습과 구분되지 않습니다.',p=>at(p,'bst')<Infinity],
    ['처치',10,'척추 움직임 제한','계단에서 떨어졌고 목이 아픕니다.',p=>!!p.dev.collar],
    ['평가',10,'의식을 세 번 이상 다시 확인','점점 처지는 것이 가장 중요한 단서입니다.',p=>cntAct(p,['avpu','disab','reass'])>=3],
    ['처치',8,'토한 뒤 기도 정리','의식이 처진 환자는 토사물을 스스로 뱉지 못합니다.',(p,S)=>tevOk(S,'구토')||(S.tev?false:null)],
    ['소통',6,'피가 잘 굳지 않는 약 확인','머리를 다친 환자가 이 약을 먹으면 출혈이 빨리 커집니다.',p=>!!p.known.meds],
    ['이송',14,'머리 수술이 되는 병원 선정','CT와 수술이 한곳에서 되어야 합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'술에 취해 누워 있다는 신고는 가장 놓치기 쉬운 중증입니다. 잠깐 멀쩡했다가 다시 처지면 머리 안 출혈을 의심합니다. 술 냄새가 나도 다친 곳, 동공, 혈당을 모두 확인하고 의식을 되풀이해서 봅니다.', refs:['L28','L14','EDU'] },
/* ---- 22 ---- */
{ id:'EF-22', title:'이번 주 네 번째 신고', cat:'비응급', lv:'중급', est:'5~8분', xp:170, env:'home', time:'23:10', place:'다세대주택 1층 원룸', noIV:true, kt:[5,4], noDivert:true,
  dispatch:'38세 남성, 몸살 기운과 콧물. 이번 주에 네 번째 신고라고 함.', goal:'응급이 아님을 빠짐없이 확인하고, 차분하게 설명한 뒤 다음 출동을 준비하기',
  hz:{ rush:{ title:'현관에서 넘어졌습니다', text:'현관에 쌓인 택배 상자에 걸려 넘어지며 장비가 쏟아졌습니다. 다시 챙기느라 25초가 지났습니다.', fx:(p,S)=>{ S.t+=25; } }, wrong:{ title:'목소리가 더 커졌습니다', text:'환자가 휴대전화로 대원을 찍기 시작했습니다. 진정시키느라 40초가 지났습니다.', fx:(p,S)=>{ S.t+=40; p.c.anx+=1.2; } } },
  scene:{ q:'현관에 상자가 쌓여 있습니다. 환자가 앉은 채로 "왜 이렇게 늦게 와!" 하고 소리칩니다.', o:[['상자를 밀어 나갈 길을 만들고, 오래 기다리셨다고 말하며 다가간다',1],['이런 일로 부르시면 안 된다고 먼저 따진다',0,'맞서면 목소리가 더 커지고, 물어야 할 것도 묻지 못합니다.']] }, sceneText:'상자를 밀어 나갈 길을 만들고 환자 눈높이에 맞춰 앉았습니다.',
  mechText:'탁자에 먹던 라면과 뜯은 종합감기약 봉지가 있습니다. 술병이나 빈 약통은 보이지 않습니다.', clue:[{ k:'meds', t:'약국에서 산 종합감기약 한 봉지' }],
  mild:{ need:['avpu','airway','breath','circ','spo2','nibp','temp'], ok:(p,S)=>{ const L={ avpu:'의식', airway:'기도', breath:'호흡', circ:'맥박과 피부', spo2:'산소포화도', nibp:'혈압', temp:'체온' }, no=Object.keys(L).filter(k=>!p.done[k]).map(k=>L[k]); if (no.length) return `확인하지 않은 것이 있습니다. ${no.join(', ')}. 자주 신고하는 사람도 정말로 아픈 날이 있습니다.`; return p.known.sx&&(p.known.pmh||p.known.meds)?'':'언제부터 어떻게 아픈지, 앓는 병이나 먹는 약이 있는지 묻지 않았습니다.'; }, say:['잰 값을 알려 드리고, 문 연 병원과 다시 전화해야 할 때를 설명한다','"이런 일로 또 부르시면 벌금입니다" 하고 바로 나온다'] },
  patients:[{ name:'홍○○', age:38, sex:'M', wt:70, posture:'sit', bestPos:'sit', look:{ hair:'#2a2422', skin:'#eec1a0', shirt:'#8d929b', hs:'spike', top:'hood' }, base:{ hr:76, sbp:124, rr:15 }, c:{ temp:37.4, pain:1.5, anx:.8, glu:104 }, pupil:'양쪽 3 mm, 반사 정상',
    pool:{ A:['아, 큰 병원으로 가자고요. 택시비가 없다니까.','몇 번을 말해요. 온몸이 쑤신다고요.','빨리 좀 해요. 나 내일 일도 가야 돼요.','*콧물을 훌쩍이며 휴대전화를 본다.'] }, hello:{ A:'이제 와요? 온몸이 쑤신다고요. 큰 병원으로 가요, 빨리.' },
    exam:{ head:'다친 곳은 없습니다. 맑은 콧물이 흐릅니다.', neck:{ t:'고개가 부드럽게 숙여지고 아프지 않습니다.', re:'목은 괜찮은데요.' }, chest:{ t:'눌러도 아프지 않고 양쪽이 같이 움직입니다.', re:'가슴은 안 아파요.' }, abd:'부드럽고 압통이 없습니다.', legR:'부은 곳이 없습니다.' },
    hist:{ me:{ sx:'콧물 나고 온몸이 쑤셔요. 목도 칼칼하고.', event:'그냥 누워 있다가 서러워서 불렀어요. 택시비도 없고.', onset:'어제 저녁부터요.', provoke:'약 먹으면 좀 나아요.', quality:'그냥 쑤셔요.', radiate:'그런 거 없어요. 온몸이 다 그래요.', severity:'3점? 그냥 좀 아파요.', allergy:'없어요.', meds:'감기약이요. 아까 9시에 먹었어요.', pmh:'없어요. 건강해요.', last:'라면 먹다 말았어요.' } } }],
  events:[{ at:70, when:p=>!S.trans, run:p=>{ p.say={ text:'아, 됐고요. 그냥 큰 병원으로 태워 달라니까요!', t:S.t }; log('say','환자: 큰 병원으로 태워 달라고 소리침',p); } },
    { at:190, when:()=>!S.trans, run:(p,S)=>{ S.data.call2=S.t; S.ff=0; log('evt','무전: 가까운 곳에서 심정지 신고'); UI.popup('danger','무전이 들어왔습니다','상황실: "800 m 떨어진 곳에서 심정지 신고입니다. 다른 구급차는 9분 걸립니다. 지금 마칠 수 있습니까?"'); } }],
  hosp:[{ n:'달빛밤의원', eta:5, tags:['밤 12시까지 진료','걸어서 갈 수 있음'], ok:2, why:'열이 높지 않은 감기는 밤에 문 여는 의원에서 볼 수 있습니다.' },{ n:'중앙병원', eta:8, tags:['지역응급의료기관','24시간'], ok:1, why:'진료는 되지만 순서가 가장 뒤로 밀리고, 그동안 구급차 한 대가 묶입니다.' },{ n:'한빛대학병원 권역응급의료센터', eta:14, tags:['중증 환자 우선','대기 4시간'], ok:1, why:'중증 환자를 위한 자리입니다. 경증 환자는 오래 기다립니다.' }],
  imp:['가벼운 감기','폐렴','뇌수막염','심근염'], impOk:0,
  rub:[ ['평가',16,'의식, 숨, 맥박, 산소, 혈압, 체온을 모두 잼','자주 신고하는 사람도 정말로 아픈 날이 있습니다. 매번 처음 만난 사람처럼 잽니다.',(p,S)=>S.sc.mild.need.every(k=>p.done[k])],
    ['평가',8,'증상과 앓는 병 묻기','감기처럼 보이는 심한 병을 걸러 냅니다.',p=>!!p.known.sx&&!!(p.known.pmh||p.known.meds)],
    ['소통',14,'상처 주지 않고 설명하며 마치기','갈 수 있는 병원과 다시 전화해야 할 때를 알려 줘야 거절이 안전합니다.',(p,S)=>!!S.flags.leave&&!S.flags.leaveSay],
    ['시간',16,'응급이 아님을 확인하고 이송하지 않기로 결정','구급차와 응급실은 지금 더 위급한 사람에게 필요합니다.',(p,S)=>!!S.flags.leave],
    ['시간',10,'심정지 무전이 온 뒤 2분 안에 마침','한 번의 출동이 길어지면 다음 환자가 기다립니다.',(p,S)=>!!S.flags.leave&&(!S.data.call2||S.flags.leave-S.data.call2<=120)],
    ['소통',8,'맞서지 않고 말을 들어 줌','욕을 들어도 천천히, 낮은 목소리로 말합니다.',p=>at(p,'calm')<Infinity] ],
  teach:'응급이 아닌 신고도 확인은 똑같이 합니다. 모두 정상이면 잰 값과 갈 수 있는 병원, 다시 전화해야 하는 경우를 알려 주고 거절한 까닭을 기록합니다. 그래야 다음 심정지 환자에게 갈 수 있습니다.', refs:['L119','L28'] },
/* ---- 23 ---- */
{ id:'EF-23', title:'잠긴 화장실 문 너머', cat:'내과', lv:'고급', est:'8~11분', xp:230, env:'home', time:'06:20', place:'승강기 없는 빌라 4층 화장실',
  dispatch:'67세 남성, 화장실에 들어간 뒤 대답이 없음. 문이 안에서 잠겨 있다고 함.', goal:'잠긴 문 앞에서 구조대를 바로 부르고, 피를 토하는 쇼크 환자의 기도를 지키며 좁은 계단을 내려가기',
  door:{ t:'화장실 문이 안에서 잠겨 있습니다', wait:150, hear:'아내가 부르자 문 너머에서 낮은 신음이 들립니다. 문틈으로 비릿한 냄새가 납니다.', key:'동전을 넣고 돌렸지만 안쪽 걸쇠가 따로 걸려 있어 열리지 않습니다.', kick:p=>{ p.c.icp+=.06; p.c.pain+=2; }, kicked:'문이 안으로 튕기며 바로 뒤에 쓰러져 있던 환자의 머리를 쳤습니다.', in:'환자가 세면대 아래 바닥에 누워 있고 타일에 검붉은 피가 있습니다.' },
  hz:{ rush:{ title:'젖은 바닥에 미끄러졌습니다', text:'피와 물이 섞인 타일에 미끄러져 무릎을 찧었습니다. 장비를 다시 챙기느라 20초가 지났습니다.', fx:(p,S)=>{ S.t+=20; } }, wrong:{ title:'문이 환자에게 부딪혔습니다', text:'어깨로 밀자 문이 조금 움직이다 무언가에 걸렸습니다. 안쪽에서 신음이 커졌습니다.', fx:p=>{ p.c.pain+=1.5; } } },
  scene:{ q:'좁은 복도 끝 화장실입니다. 아내가 문고리를 잡고 흔들며 울고 있습니다.', o:[['아내를 물러서게 하고 문 앞을 비운 뒤 안에 대고 말을 건다',1],['아내와 함께 어깨로 문을 민다',0,'문 바로 뒤에 사람이 쓰러져 있으면 문에 부딪혀 다칩니다.']] }, sceneText:'아내를 거실로 모시고 문 앞 복도에 장비를 펼쳤습니다.',
  mechText:'변기 안에 타르처럼 검은 변이 있고 바닥에 검붉은 피가 한 대접쯤 있습니다. 세면대 위에 간약과 진통소염제 봉지가 있습니다.', clue:[{ k:'meds', t:'간약과 진통소염제. 변기에 검은 변, 바닥에 검붉은 피' }],
  patients:[{ name:'신○○', age:67, sex:'M', wt:63, look:{ hair:'#dedbd6', skin:'#e6c0a2', shirt:'#a9cdea', bald:.7, hs:'bald', top:'shirt' }, base:{ hr:78, sbp:126, rr:16 }, c:{ bleedInt:13, lost:900, con:.1, pain:3, anx:.5, glu:108 }, cool:true, clammy:2, bestPos:'recovery', pupil:'양쪽 3 mm, 반사 정상', ecg12:'동성빈맥, 다른 이상 없음', ecgKey:'nl',
    pool:{ A:['…어지러워… 눈앞이 하얘…','속이… 울렁거려…'], C:['여보… 어디 있어…','춥네… 졸려…'], P:['*신음하며 배를 감싼다.'] }, hello:{ A:'…어지러워… 속이 울렁거려…', C:'여보… 나… 춥네…', P:'*눈을 떴다가 힘없이 감는다.' },
    exam:{ abd:{ t:'배가 불러 있고 배꼽 둘레로 정맥이 비칩니다. 명치를 누르면 조금 아파합니다.', f:'ascites', re:'거기… 더부룩해…' }, head:{ t:'눈 흰자위가 노랗습니다. 오른쪽 이마에 작은 멍이 있습니다.', re:'일어나다가… 핑 돌았어…' }, chest:'가슴 위쪽에 거미혈관종이 있습니다. 움직임은 대칭입니다.', legR:'발목이 부어 누르면 자국이 남습니다.' },
    hist:{ me:{ sx:'메스껍고… 힘이 하나도 없어…', event:'변을 보는데… 갑자기 피를 토했어…', onset:'어제부터… 변이 새까맸어…', allergy:'없어…', meds:'간약… 허리 아파서 진통제도 며칠 먹었어…', pmh:'간경화… 오래됐어…', last:'어제 저녁… 죽 조금…', severity:'아픈 것보다… 힘이 없어…' }, other:{ who:'아내', a:{ event:'화장실에 간다더니 쿵 소리가 나고 대답이 없었어요.', onset:'10분쯤 됐어요.', sx:'어제부터 변이 새까맣다고 했어요.', pmh:'간경화로 5년째 병원에 다녀요. 작년에도 피를 토해서 입원했어요.', meds:'간약이랑 물 빼는 약을 먹어요. 요 며칠 허리 아프다고 진통제를 사 먹었어요.', allergy:'없어요.', last:'어제 저녁에 죽 조금이요.' } } } }],
  events:[{ trans:.3, when:p=>!p.ar, run:p=>{ p.c.secret=.6; p.c.lost+=170; tevent(p,'피를 토함','검붉은 피를 한 대접 토했습니다. 입안에 피가 고여 그르렁거립니다.',q=>q.c.secret<.12,'옆으로 돌리고 흡인한 뒤 고농도 산소를 다시 주세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:14, tags:['응급내시경 24시간','수혈','중환자실'], ok:2, why:'피가 나는 혈관을 내시경으로 묶고 바로 수혈할 수 있습니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','수혈 가능','밤에는 내시경 불가'], ok:1, why:'수혈은 되지만 피를 멈추는 내시경을 할 의사가 아침까지 없습니다.' },{ n:'새봄의원', eta:3, tags:['외래','위내시경 예약제'], ok:0, why:'아직 문을 열지 않았고 쇼크 환자를 치료할 수 없습니다.' }],
  imp:['위장관 출혈(식도정맥류 의심)에 의한 쇼크','미주신경성 실신','급성 심근경색','저혈당'], impOk:0,
  rub:[ ['평가',12,'문이 열린 뒤 1분 30초 안에 순환 확인','얼굴빛과 맥박이 혈압보다 먼저 쇼크를 알려 줍니다.',(p,S)=>p.done.circ<=(S.door&&S.door.t1||0)+90],
    ['처치',12,'옆으로 눕혀 기도 지키기','바로 누운 채 피를 토하면 기도로 넘어갑니다.',(p,S)=>S.acts.some(a=>a.id==='pos'&&a.ok&&a.par&&['recovery','left'].includes(a.par.v))],
    ['처치',12,'피를 토한 뒤 흡인','고인 피를 빼지 않으면 산소가 들어가지 않습니다.',(p,S)=>tevOk(S,'피를 토함')||(S.tev?false:null)],
    ['처치',8,'고농도 산소','남은 피가 나를 산소를 늘립니다.',(p,S)=>didNrb(p,Infinity)],
    ['처치',6,'보온','몸이 식으면 피가 잘 멎지 않습니다.',p=>!!p.dev.blanket],
    ['소통',10,'간 질환과 진통제 확인','간경화와 진통소염제는 위장관 출혈을 부릅니다.',p=>!!p.known.pmh&&!!p.known.meds],
    ['시간',8,'문이 열린 뒤 12분 안에 출발','속에서 나는 피는 현장에서 멈출 수 없습니다.',(p,S)=>S.door&&S.depT&&S.depT-S.door.t1<=720],
    ['이송',14,'응급내시경이 되는 병원 선정','피가 나는 곳을 직접 묶어야 멈춥니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'문 뒤에는 환자가 쓰러져 있을 수 있습니다. 차서 열지 말고 바로 구조대를 부르고, 문 너머로 계속 말을 겁니다. 검은 변과 토한 피, 간 질환이 함께 있으면 이미 많은 피를 잃은 것입니다. 옆으로 눕혀 기도를 지키고 내시경이 되는 병원으로 빨리 갑니다.', refs:['L14','EDU'] },
/* ---- 24 ---- */
{ id:'EF-24', title:'밤바다에서 건진 선원', cat:'환경', unit:'kcg', lv:'고급', est:'10~14분', xp:260, env:'sea', time:'02:50', place:'먼바다, 구조정 뒤쪽 갑판',
  dispatch:'44세 선원이 그물을 올리다 바다에 빠짐. 1시간 반 만에 찾음. 대답이 느리고 떨지 않는다고 함.', goal:'깊은 저체온 환자를 눕힌 채 부드럽게 옮기고, 젖은 옷을 벗겨 더 식지 않게 하며 먼 길을 지켜보기',
  hz:{ rush:{ fail:1, kind:'water', title:'대원이 바다에 빠졌습니다', text:'안전줄을 걸지 않고 젖은 갑판을 뛰어가다 큰 파도에 휩쓸렸습니다. 배를 돌려 대원부터 건져야 했습니다.', why:'흔들리는 갑판에서는 구명조끼를 입고 안전줄을 건 뒤에 움직입니다.' }, wrong:{ title:'사다리에서 힘이 빠졌습니다', text:'두 칸을 오르다 고개를 떨구며 늘어졌습니다. 차가운 피가 몸속으로 돌면서 맥박이 더 느려졌습니다.', fx:p=>{ p.c.temp-=.5; p.c.vaso=Math.min(.8,p.c.vaso+.12); p.c.con+=.08; } } },
  scene:{ q:'환자가 뱃전 사다리를 붙잡고 있습니다. 파도가 높아 배가 흔들립니다.', o:[['안전줄을 걸고 그물 들것으로 눕힌 채 끌어 올린다',1],['정신이 있으니 사다리를 스스로 올라오게 한다',0,'차갑게 식은 사람이 힘을 쓰거나 몸을 세우면 혈압이 갑자기 떨어지고 심장이 멈출 수 있습니다.']] }, sceneText:'안전줄을 걸고 환자를 눕힌 자세 그대로 갑판에 올렸습니다.',
  mechText:'구명조끼에 물이 가득하고 장갑은 없습니다. 온도계에 수온 8도라고 나옵니다. 함께 탄 선원: "처음 건졌을 때는 덜덜 떨더니 이제 안 떨어요."', clue:[{ k:'event', t:'수온 8도 바다에 약 1시간 30분 빠져 있었음. 떨림이 멈춤' }],
  patients:[{ name:'임○○', age:44, sex:'M', wt:72, look:{ hair:'#2b2725', skin:'#d9b79c', shirt:'#3a3f4a', hs:'crew', top:'jacket' }, soak:true, cool:true, base:{ hr:76, sbp:124, rr:16 }, c:{ temp:30.9, lung:.2, secret:.12, pain:1, anx:.3, glu:92 }, bestPos:'supine', skinT:()=>'얼음처럼 차갑고 창백함. 떨지 않음', pupil:'양쪽 5 mm, 빛 반사가 느림', ecg12:'동성서맥, QRS 끝이 볼록하게 솟은 J파', ecgKey:'nl',
    pool:{ A:['…졸려요… 이제 안 추워요…'], C:['…안 추워요… 졸려…','배… 배는… 어디…','*입술만 움직이고 말이 나오지 않는다.'], P:['*눈을 반쯤 뜨고 움직이지 않는다.'] }, hello:{ A:'…안 추워요… 졸려요…', C:'…안 추워요… 졸려…', P:'*불러도 눈을 반쯤 뜨고 입술만 움직인다.' },
    exam:{ chest:{ t:'가슴이 차갑고 딱딱합니다. 숨을 들이쉴 때 아래쪽에서 거품 소리가 들립니다.', re:'…물… 많이 먹었어요…' }, head:'다친 곳이 없습니다. 입술이 파랗습니다.', armR:'근육이 뻣뻣해 잘 구부러지지 않습니다. 억지로 펴거나 문지르지 않습니다.', legR:'발끝이 하얗고 차갑습니다.' },
    hist:{ me:{ sx:'졸려요…', event:'그물에… 발이…', allergy:'…없어요', last:'…몰라요' }, conf0:'추정', other:{ who:'함께 탄 선원', a:{ event:'그물을 올리다 발이 걸려 빠졌어요.', onset:'1시간 반쯤 됐어요.', sx:'처음엔 막 떨었는데 지금은 안 떨고 말이 느려요.', pmh:'건강한 사람이에요.', meds:'약 먹는 건 못 봤어요.', allergy:'모르겠어요.', last:'저녁 7시에 라면 먹었어요. 술은 안 마셨고요.' }, conf:{ pmh:'부분 확인', meds:'부분 확인', allergy:'미확인' } } } }],
  events:[{ trans:.28, when:p=>!p.ar, run:p=>{ p.c.lung=Math.min(.7,p.c.lung+.2); tevent(p,'숨이 가빠짐','기침을 하며 거품 섞인 가래를 뱉습니다. 바닷물이 들어간 폐가 나빠지고 있습니다.',q=>hiO2(q)&&after(q,['lung','spo2','reass','breath']),'고농도 산소를 주고 호흡음과 산소포화도를 다시 확인하세요.'); } },
    { trans:.62, when:p=>!p.ar, run:p=>{ p.dev.blanket=null; tevent(p,'담요가 벗겨짐','큰 파도에 배가 솟구치며 담요가 바닥으로 밀려 내려갔습니다.',q=>!!q.dev.blanket,'다시 덮고 들것 끈을 조이세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:38, tags:['몸 밖에서 피를 데우는 장비','중환자실','체온조절치료'], ok:2, why:'심장이 멈추더라도 몸 밖에서 피를 데우며 살릴 수 있습니다.' },{ n:'항구병원', eta:27, tags:['지역응급의료기관','중환자실 없음'], ok:1, why:'따뜻한 수액과 산소는 줄 수 있지만 심장이 멈추면 다시 옮겨야 합니다.' },{ n:'섬마을 보건지소', eta:12, tags:['공중보건의 1명','침대 2개'], ok:0, why:'깊은 저체온을 치료할 장비가 없습니다.' }],
  imp:['깊은 저체온과 물을 마신 폐 손상','저혈당','뇌졸중','급성 알코올 중독'], impOk:0,
  rub:[ ['처치',14,'눕힌 자세 그대로 끌어 올리기','몸을 세우거나 힘을 쓰게 하면 차가운 심장이 버티지 못합니다.',(p,S)=>!!S.flags.scene&&!S.flags.sceneSkip],
    ['처치',14,'젖은 옷을 벗기고 물기 닦기','젖은 옷은 담요를 덮어도 계속 몸을 식힙니다.',p=>!!p.dry],
    ['처치',10,'마른 뒤에 보온','순서가 바뀌면 담요가 젖습니다.',p=>!!p.dry&&!!p.dev.blanket],
    ['평가',8,'체온 측정','32도 아래면 떨림이 사라집니다. 체온으로 다루는 방법이 달라집니다.',p=>at(p,'temp')<Infinity],
    ['평가',10,'심전도 계속 감시','차가운 심장은 언제든 심실세동으로 바뀔 수 있습니다.',p=>at(p,'ecg')<Infinity],
    ['처치',10,'앉히거나 거칠게 옮기지 않음','작은 충격도 심장을 떨리게 합니다.',p=>!p.jolted],
    ['처치',8,'고농도 산소','바닷물을 마신 폐는 산소를 잘 받아들이지 못합니다.',(p,S)=>didNrb(p,Infinity)],
    ['평가',8,'먼 길 동안 세 번 이상 다시 확인','병원까지 30분이 넘게 걸립니다. 천천히 나빠지는 것을 놓치지 않습니다.',p=>S.acts.filter(a=>a.ok&&S.depT&&a.t>S.depT&&['reass','temp','spo2','nibp','lung'].includes(a.id)).length>=3],
    ['이송',10,'심장이 멈춰도 치료할 수 있는 병원 선정','깊은 저체온은 몸 밖에서 피를 데워야 할 때가 있습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'떨림이 멈춘 저체온은 나아진 것이 아니라 더 깊어진 것입니다. 세우지 않고, 문지르지 않고, 걷게 하지 않습니다. 젖은 옷을 벗겨 물기를 닦고 감싼 뒤 가슴과 겨드랑이를 데웁니다. 바다에서는 병원까지 오래 걸리니 심전도와 체온을 되풀이해서 봅니다.', refs:['HYPO','KCG','L14'] },
/* ---- 25 ---- */
{ id:'EF-25', title:'그물 기계에 감긴 팔', cat:'외상', unit:'kcg', lv:'고급', est:'9~13분', xp:260, env:'sea', time:'10:40', place:'조업 중인 어선 갑판', trauma:true,
  dispatch:'48세 선원의 오른팔이 그물 감는 기계에 말려 들어감. 피가 많이 난다고 함.', goal:'기계를 완전히 멈춘 뒤 지혈대로 피를 막고, 손을 붙일 수 있는 병원까지 버티기',
  hz:{ rush:{ fail:1, kind:'hit', title:'대원의 소매가 감겼습니다', text:'멈춘 줄 알았던 기계가 다시 돌면서 대원의 소매가 그물에 말려 들어갔습니다. 선장이 급히 전원을 내렸습니다.', why:'기계 사고에서는 멈춤 단추만 믿지 않습니다. 전원을 내리고 다시 켜지지 않게 한 사람이 지킵니다.' }, wrong:{ fail:1, kind:'hit', title:'그물줄이 되감겼습니다', text:'팽팽하던 그물줄이 갑자기 풀리며 대원의 가슴을 쳤습니다. 대원도 환자가 되었습니다.', why:'줄이 팽팽하면 기계가 꺼져도 힘이 남아 있습니다. 전원을 내리고 줄을 늦춘 뒤 다가갑니다.' } },
  scene:{ q:'기계가 멈췄다 돌았다를 되풀이하고 그물줄이 팽팽합니다. 환자는 기계에서 두 걸음 떨어져 누워 있습니다.', o:[['선장에게 엔진과 기계 전원을 내리게 하고 한 사람이 지키게 한다',1],['기계가 멈춘 틈에 얼른 환자에게 뛰어간다',0,'그물줄이 팽팽하면 언제든 되감길 수 있습니다.']] }, sceneText:'엔진과 기계 전원을 모두 내렸고 선원 한 명이 전원 앞을 지키고 있습니다. 미끄러운 피에는 모래를 뿌렸습니다.',
  mechText:S=>`그물 감는 기계에 찢어진 장갑이 감겨 있습니다. ${S.pts[0].dev.amp?'떨어진 손은 젖은 수건에 싸여 봉지에 들어 있습니다.':'떨어진 손은 생선 상자 얼음 위에 그대로 놓여 있습니다.'} 가장 가까운 항구까지 배로 30분이 넘게 걸립니다.`, clue:[{ k:'event', t:'그물 감는 기계에 오른팔이 말려 들어감' }],
  patients:[{ name:'채○○', age:48, sex:'M', wt:73, look:{ hair:'#2a2624', skin:'#cf9a72', shirt:'#9aa3ad', blood:true, hs:'crew', top:'vest' }, base:{ hr:82, sbp:130, rr:16 }, c:{ bleedExt:330, lost:760, pain:9, anx:2 }, arterial:true, limbBleed:true, amp:true, wound:true, cool:true, bleedVisible:'armR', bestPos:'supine',
    re:{ bleed:{ A:'으아악! 팔! 내 손이 없어요!' }, amput:{ A:'제 손… 다시 붙일 수 있는 거죠? 네?', C:'내 손… 내 손…' } },
    bleedText:'오른쪽 아래팔에서 선홍색 피가 뿜어져 나와 방수복을 타고 흐릅니다. 손목 위가 절단되었습니다.', pool:{ A:['아악… 너무 아파요…','추워요… 자꾸 어지러워요…'], C:['추워… 배… 배가 흔들려…'], P:['*신음만 한다.'] },
    hello:{ A:'으아악! 내 손! 내 손 어떻게 됐어요!', C:'추워… 손이… 어디 갔어…', P:'*신음만 한다.' },
    exam:{ armR:{ t:'오른쪽 손목 위가 완전히 절단되었습니다. 잘린 면이 거칠게 으깨져 있습니다.', f:['bleed'], re:'으아악! 만지지 마요!' }, chest:'움직임이 대칭이고 압통이 없습니다.', abd:'부드럽고 압통이 없습니다.', head:'부딪힌 곳이 없습니다.', neck:'목은 눌러도 아프지 않습니다.' }, back:'이상 없습니다.',
    cms:p=>p.dev.tq?'오른팔은 지혈대 아래 맥박이 없습니다(의도된 상태). 나머지는 정상입니다.':'오른손은 절단. 나머지 팔다리의 감각과 움직임은 정상입니다.',
    hist:{ me:{ sx:'팔이… 너무 아파요! 어지러워요…', event:'그물 걷는데 장갑이 끼었어요… 순식간이었어요…', allergy:'없어요…', meds:'혈압약이요…', pmh:'고혈압이요…', last:'새벽 5시에 밥 먹었어요…', severity:'10점… 10점이요!' }, other:{ who:'선장', a:{ event:'장갑 끝이 감겨서 순식간이었어. 내가 전원을 내렸지.', onset:'15분 됐어. 수건으로 묶어 놨는데 계속 새.', pmh:'혈압이 좀 있다고 들었어.', meds:'아침마다 약을 먹던데.', allergy:'그건 모르지.', last:'새벽 5시에 다 같이 밥 먹었어.' }, conf:{ allergy:'미확인' } } } }],
  events:[{ trans:.4, when:p=>!p.ar&&p.dev.tq, run:p=>{ p.c.bleedExt=66; p.dev.tqSlip=true; p.dev.tq=null; p.pressed=false; tevent(p,'지혈대가 느슨해짐','심한 진동에 지혈대 막대가 풀렸습니다. 거즈가 다시 붉게 젖습니다.',q=>!!q.dev.tq,'지혈대를 다시 조이고 막대를 고정하세요. 조인 시각을 새로 적습니다.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:19, far:58, tags:['외상팀 24시간','미세접합수술','헬기 착륙장'], ok:2, why:'쇼크 치료와 손을 붙이는 수술이 한곳에서 됩니다.' },{ n:'항구병원', eta:12, far:34, tags:['지역응급의료기관','수혈 가능','접합 불가'], ok:1, why:'피를 멈추고 수혈할 수 있지만 손을 붙이려면 다시 옮겨야 합니다.' },{ n:'섬마을 보건지소', eta:6, far:15, tags:['공중보건의 1명','수술실 없음'], ok:0, why:'상처를 덮는 것 말고는 할 수 있는 치료가 없습니다.' }],
  imp:['아래팔 절단에 의한 출혈성 쇼크','신경성 쇼크','긴장성 기흉','단순 손가락 골절'], impOk:0,
  rub:[ ['안전',10,'전원을 내리고 다가감','되감기는 기계는 구하러 간 사람도 다치게 합니다.',(p,S)=>!S.flags.sceneSkip],
    ['평가',8,'1분 30초 안에 대량출혈 확인','뿜는 피는 기도보다 먼저입니다.',p=>by(p,'bleed',90)||by(p,'tq',110)],
    ['처치',12,'다가간 뒤 1분 안에 지혈대 적용','잘린 팔에서 뿜는 피는 3분을 넘기면 쇼크를 만듭니다. 1분 안에 막습니다.',p=>tqIn(p,60)],
    ['처치',6,'쇼크가 오기 전, 3분 안에 지혈대 적용','늦더라도 쇼크 전에 막으면 살 가능성이 큽니다.',p=>tqIn(p,180)],
    ['처치',8,'잘린 손을 바르게 보존','얼음에 바로 닿으면 살이 얼어 붙일 수 없습니다. 젖은 거즈로 싸고 봉투에 넣어 얼음물 위에 둡니다.',p=>!!p.dev.amp&&(p.dev.amp<1||p.dev.amp>at(p,'tqFirst'))],
    ['처치',8,'보온','젖은 옷과 바닷바람은 피가 굳는 것을 막습니다.',p=>!!p.dev.blanket],
    ['평가',8,'먼 길 동안 지혈 상태 다시 확인','진동과 파도에 지혈대가 풀릴 수 있습니다.',p=>S.acts.filter(a=>a.ok&&S.depT&&a.t>S.depT&&['reass','tqcheck','bleed','nibp'].includes(a.id)).length>=2],
    ['시간',10,'현장 체류 10분 이내 출발','병원까지 먼 만큼 일찍 떠나야 합니다.',(p,S)=>S.depT&&S.depT<=600],
    ['이송',12,'외상팀과 접합수술이 함께 되는 병원 선정','두 번 옮기면 손도 목숨도 위험합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'기계를 완전히 멈추고, 지혈대로 피를 막고, 그다음에 손을 챙깁니다. 바다에서는 헬기와 배의 진동에 지혈대가 풀리기 쉬우니 자주 다시 봅니다. 날씨가 나쁘면 헬기가 뜨지 못해 배로 한 시간을 버텨야 합니다.', refs:['L14','EDU','KCG'] },
/* ---- 26 ---- */
{ id:'EF-26', title:'급하게 올라온 잠수사', cat:'환경', unit:'kcg', lv:'고급', est:'10~14분', xp:260, env:'sea', time:'13:30', place:'다이빙 배 갑판',
  dispatch:'34세 여성 잠수사, 물에서 나온 뒤 어깨가 쑤시고 다리에 힘이 빠진다고 함.', goal:'잠수 뒤 통증과 마비에서 감압병을 떠올리고, 산소를 끊지 않고 고압산소치료실까지 옮기기',
  hz:{ rush:{ title:'공기통이 굴러왔습니다', text:'묶이지 않은 공기통이 파도에 굴러와 발등을 찧었습니다. 장비를 다시 챙기느라 35초가 지났습니다.', fx:(p,S)=>{ S.t+=35; } }, wrong:{ fail:1, kind:'water', title:'환자가 물속에서 의식을 잃었습니다', text:'얕은 곳으로 다시 내려간 지 2분 만에 환자가 호흡기를 놓쳤습니다. 강사가 끌어 올렸지만 숨을 쉬지 않았습니다.', why:'훈련받은 팀과 산소 장비 없이 물속으로 다시 내려보내면 안 됩니다. 의식을 잃으면 그대로 물에 빠집니다.' } },
  scene:{ q:'강사가 공기통을 들며 "다시 물속에 내려갔다 오면 낫는다"고 합니다.', o:[['다시 잠수시키지 않고 갑판에 눕힐 자리를 만든다',1],['강사 말대로 얕은 곳까지 다시 내려보낸다',0,'다리에 힘이 빠진 환자가 물속에서 의식을 잃으면 빠져 숨집니다.']] }, sceneText:'다시 잠수하지 않게 하고 공기통을 묶은 뒤 갑판에 눕힐 자리를 만들었습니다.',
  mechText:'잠수 컴퓨터에 최대 깊이 32 m, 오늘 네 번째 잠수, 급상승 경고가 남아 있습니다. 강사: "공기가 떨어져서 한 번에 올라왔어요. 중간에 쉬지도 못했고요." 컴퓨터도 병원에 함께 보냅니다.', clue:[{ k:'event', t:'32 m에서 쉬지 않고 급상승. 오늘 네 번째 잠수' }],
  start:S=>{ S.pts[0].dcs=.3; },
  patients:[{ name:'정○○', age:34, sex:'F', wt:56, posture:'sit', bestPos:'supine', dive:true, cool:true, look:{ hair:'#2a2220', skin:'#ecc2a2', shirt:'#2a5f9e', long:true, hs:'pony', top:'tee' }, base:{ hr:80, sbp:118, rr:17 }, c:{ pain:6, anx:1.8, con:.02, lung:.05, glu:98 }, pupil:'양쪽 4 mm, 반사 정상', ecg12:'동성빈맥, 다른 이상 없음', ecgKey:'nl',
    pool:{ A:['어깨가 너무 쑤셔요…','다리가 남의 다리 같아요…','자꾸 어지러워요…'], C:['다리… 다리가 없어요…','*고개를 가누지 못한다.'], P:['*신음한다.'] }, hello:{ A:'어깨가 쑤시고… 다리에 힘이 안 들어가요…', C:'어지러워… 다리가…', P:'*신음한다.' },
    exam:{ armL:{ t:'왼쪽 어깨와 팔꿈치가 쑤신다고 합니다. 눌러도 더 아프지 않고 붓지 않았습니다.', re:'누르는 건 괜찮은데… 속에서 쑤셔요.' }, chest:{ t:'가슴과 배에 대리석 무늬 같은 붉은 얼룩이 있습니다. 목 아래를 눌러도 바스락거리지 않습니다.', re:'거기가 가려워요…' }, abd:'부드럽고 압통이 없습니다. 아랫배가 조금 불러 있습니다.', head:'귀에서 피가 나지 않습니다. 다친 곳은 없습니다.', legR:{ t:'다친 곳이 없는데 무릎을 세우지 못합니다.', re:'힘을 주는데… 안 움직여요.' } },
    cms:p=>p.dcs<.34?'두 다리가 저리지만 무릎을 펴고 버팁니다. 발목 힘이 조금 약합니다.':p.dcs<.56?'두 다리를 들어 올리지 못합니다. 발등을 만져도 무딥니다.':'배꼽 아래로 감각이 없고 발가락을 움직이지 못합니다.',
    hist:{ me:{ sx:'어깨가 쑤시고 다리가 저려요. 힘이 안 들어가요.', event:'공기가 떨어져서 한 번에 올라왔어요. 중간에 쉬지도 못했어요.', onset:'올라와서 10분쯤 뒤부터요.', provoke:'어떻게 움직여도 똑같아요.', quality:'속에서 쑤셔요.', radiate:'어깨에서 팔꿈치까지요.', severity:'6점이요.', allergy:'없어요.', meds:'멀미약만 먹었어요.', pmh:'없어요.', last:'아침 8시에 토스트요. 물은 별로 못 마셨어요.' }, other:{ who:'잠수 강사', a:{ event:'32 m까지 내려갔다가 2분도 안 돼서 올라왔어요. 오늘 네 번째예요.', onset:'물에서 나온 지 25분 됐어요.', sx:'처음엔 피곤하다더니 다리에 힘이 없대요.', pmh:'건강 설문에는 아무것도 없었어요.', meds:'멀미약 먹었대요.', allergy:'없다고 적었어요.', last:'아침에 토스트 먹었어요.' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; const hi=hiO2(p), fl=flatNow(p); p.dcs+=((hi?(fl?.16:.28):fl?.66:.85)-p.dcs)*(1-Math.exp(-dt/(hi?1100:620))); p.c.lung=.05+Math.max(0,p.dcs-.36)*.4; p.c.vaso=clamp((p.dcs-.42)*.75,0,.45); p.c.con=clamp((p.dcs-.5)*.9,.02,.5); mvTo(p,'pain',hi?3:7,500,dt); },
  events:[{ trans:.3, when:p=>!p.ar, run:p=>{ p.dcs=Math.min(.9,p.dcs+.1); tevent(p,'다리가 더 저려 옴','배가 튀어 오른 뒤 환자가 발끝부터 감각이 없어진다고 합니다.',q=>hiO2(q)&&after(q,['cms','reass']),'고농도 산소가 끊기지 않았는지 보고, 팔다리 힘과 감각을 다시 확인하세요.'); } },
    { trans:.66, when:p=>!p.ar, run:p=>{ p.dev.o2=null; tevent(p,'마스크가 벗겨짐','환자가 답답하다며 마스크를 벗었습니다. "산소포화도도 정상이라면서요."',q=>hiO2(q),'까닭을 설명하고 고농도 산소를 다시 씌우세요.'); } }],
  hosp:[{ n:'강산의료원 응급의료센터', eta:46, tags:['고압산소치료 24시간','중환자실'], ok:2, why:'몸속 질소 방울을 줄이는 치료는 고압산소치료입니다.' },{ n:'항구병원', eta:24, tags:['지역응급의료기관','고압산소 불가'], ok:1, why:'산소는 줄 수 있지만 고압산소치료를 하려면 다시 옮겨야 합니다.' },{ n:'제일정형외과', eta:20, tags:['어깨 통증 진료','X선'], ok:0, why:'어깨가 아프지만 뼈나 힘줄 문제가 아닙니다.' }],
  imp:['감압병(척수까지 번진 것 의심)','근육통과 과로','과호흡','뇌졸중'], impOk:0,
  rub:[ ['처치',20,'2분 30초 안에 고농도 산소','숨 쉬는 산소가 진할수록 몸속 질소가 빨리 빠져나갑니다. 산소포화도가 정상이어도 줍니다.',p=>didNrb(p,150)],
    ['처치',12,'눕힌 자세 유지','머리를 세우면 방울이 뇌로 갈 수 있고 혈압도 떨어집니다.',(p,S)=>flatNow(p)],
    ['평가',10,'잠수 기록 확인','깊이, 횟수, 올라온 속도가 진단의 열쇠입니다.',(p,S)=>!!S.flags.mech],
    ['평가',12,'팔다리 힘과 감각을 두 번 이상 확인','번지는지 멈추는지 비교해야 합니다.',p=>cntAct(p,['cms'])>=2],
    ['안전',8,'물속으로 다시 내려보내지 않음','훈련받은 팀과 산소 장비 없이는 위험합니다.',(p,S)=>!S.flags.sceneSkip],
    ['처치',6,'보온','젖은 잠수복은 몸을 식힙니다. 뜨겁게 데우지는 않습니다.',p=>!!p.dev.blanket],
    ['이송',14,'고압산소치료가 되는 병원 선정','가까운 병원보다 치료할 수 있는 병원이 먼저입니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'잠수한 날 생긴 통증, 저림, 힘 빠짐은 다른 까닭이 밝혀지기 전까지 감압병으로 봅니다. 산소포화도가 정상이어도 100%에 가까운 산소를 끊지 않고 주고, 눕혀서, 고압산소치료실로 갑니다. 하늘로 옮길 때는 되도록 낮게 납니다.', refs:['DCI','KCG'] },
/* ---- 27 ---- */
{ id:'EF-27', title:'저장탱크 안의 두 사람', cat:'중독', unit:'plant', lv:'고급', est:'9~13분', xp:270, env:'plant', time:'15:20', place:'공장 저장탱크 앞', multi:true,
  dispatch:'탱크 청소를 하던 사람이 쓰러지고, 구하러 들어간 동료도 비틀거림. 모두 2명이라고 함.', goal:'공기 공급 장비 없이 들어가지 않고, 숨이 약한 환자부터 환기를 돕기',
  hz:{ rush:{ fail:1, kind:'gas', title:'대원도 쓰러졌습니다', text:'구하겠다는 마음에 탱크 안으로 내려갔습니다. 두 번 숨을 쉬고 그대로 의식을 잃었습니다. 구조대가 세 사람을 모두 끌어냈습니다.', why:'막힌 곳에서는 구하러 들어간 사람도 함께 숨집니다. 공기호흡기나 송기마스크를 멘 사람만 들어갑니다.' }, wrong:{ fail:1, kind:'gas', title:'대원도 쓰러졌습니다', text:'방진마스크를 쓰고 들어갔지만 산소가 없는 공기는 그대로였습니다. 환자 옆에 주저앉아 움직이지 못했습니다.', why:'방진마스크는 먼지만 거릅니다. 산소를 만들어 주지 않고 가스도 막지 못합니다.' } },
  scene:{ q:'둥근 출입구 안쪽 바닥에 한 사람이 쓰러져 있고, 다른 사람은 입구에 매달려 비틀거립니다.', o:[['들어가지 않고 바람을 넣으며, 공기호흡기를 멘 구조대가 줄로 끌어내게 한다',1],['방진마스크를 쓰고 빨리 들어가 끌어낸다',0,'방진마스크는 산소를 만들어 주지 않습니다.']] }, sceneText:'송풍기로 바람을 넣고, 공기호흡기를 멘 구조대가 삼각대와 줄로 두 사람을 꺼내 바람이 통하는 곳으로 옮겼습니다.',
  mechText:'구조대의 가스 측정기가 산소 부족 경보를 울립니다. 작업 허가서에 가스를 잰 기록이 비어 있습니다. 먼저 쓰러진 사람은 10분쯤, 구하러 들어간 사람은 1분쯤 안에 있었습니다.', clue:[{ k:'event', t:'산소가 모자란 탱크 안에 10분쯤 쓰러져 있었음' },{ k:'event', t:'동료를 구하러 들어가 1분쯤 머묾', p:1 }],
  patients:[{ name:'남○○ (탱크 청소)', age:58, sex:'M', wt:68, triage:'긴급', triageWhy:'부르면 대답하지 않고 숨이 느리고 얕습니다.', look:{ hair:'#8d8a86', skin:'#d8a581', shirt:'#8a9099', hs:'side', top:'jacket' }, base:{ hr:84, sbp:132, rr:16 }, c:{ drive:.46, con:.5, lung:.06, secret:.16, glu:118 }, init:{ spo2:72 }, pupil:'양쪽 5 mm, 빛 반사가 느림', cool:true, bestPos:'recovery', ecg12:'동성빈맥, 다른 이상 없음', ecgKey:'nl',
    pool:{ C:['…머리… 아파…'], P:['*어깨를 두드리자 팔을 조금 움직인다.'] }, hello:{ C:'…여기… 어디…', P:'*어깨를 두드리자 신음한다.' }, exam:{ head:'다친 곳은 없습니다. 입술이 푸르스름합니다. 콧속에 그을음도 없습니다.', chest:'움직임이 작고 얕지만 양쪽이 같습니다.', abd:'부드럽습니다.' },
    hist:{ other:{ who:'작업반장', a:{ event:'탱크 안쪽 녹을 닦으러 들어갔어요. 대답이 없어서 봤더니 쓰러져 있었어요.', onset:'10분쯤 됐어요.', sx:'처음부터 말이 없었어요.', pmh:'고혈압이 있다고 들었어요.', meds:'혈압약을 드세요.', allergy:'그건 모르겠어요.', last:'점심은 먹었어요.' }, conf:{ allergy:'미확인' } } } },
   { name:'구○○ (구하러 간 동료)', age:35, sex:'M', wt:74, posture:'sit', triage:'응급', triageWhy:'걷지 못하고 말이 엉키지만 숨과 맥박은 유지됩니다.', look:{ hair:'#2a2422', skin:'#eabf9d', shirt:'#2f4068', hs:'part', top:'jacket' }, base:{ hr:80, sbp:128, rr:16 }, c:{ con:.17, lung:.14, anx:1.5, glu:106 }, pupil:'양쪽 4 mm, 반사 정상', bestPos:'sit',
    pool:{ A:['형님은요? 형님 괜찮아요?','머리가 깨질 것 같아요…'], C:['형님… 형님 꺼내야 돼요…','머리가… 띵해요…'] }, hello:{ A:'형님부터… 형님부터 봐 주세요…', C:'형님이… 안에… 내가 들어가야…' }, exam:{ head:'다친 곳은 없습니다.', chest:'양쪽이 같이 움직입니다.', armR:'팔꿈치에 긁힌 상처가 있습니다.' },
    hist:{ me:{ sx:'머리가 띵하고 메스꺼워요…', event:'형님이 쓰러져 있어서… 그냥 뛰어 들어갔어요…', onset:'방금이요…', allergy:'없어요…', meds:'없어요…', pmh:'없어요…', last:'점심 먹었어요…', severity:'머리가 7점쯤 아파요…' } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; if (p.i===0) { const on=!!p.dev.bvm||!!p.dev.vent; mvTo(p,'drive',on?.85:.2,on?650:800,dt); mvTo(p,'con',on?.32:.62,700,dt); } else mvTo(p,'con',p.dev.o2?.02:.2,320,dt); },
  events:[{ p:0, trans:.35, when:p=>!p.ar, run:p=>{ p.c.seiz=true; p.c.secret=Math.max(p.c.secret,.34); tevent(p,'경련','온몸을 떨기 시작합니다. 산소가 모자랐던 뇌가 자극을 받고 있습니다.',q=>(!!q.dev.bvm||!!q.dev.vent)&&after(q,['safe_sz','pos','suction'])&&(q.c.seiz=false,true),'머리를 보호하고 기도를 정리하면서 환기를 멈추지 마세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:17, tags:['중환자실','체온조절치료 24시간','고압산소치료'], ok:2, why:'산소가 모자라 다친 뇌를 지키는 중환자 치료가 필요합니다.' },{ n:'중앙병원', eta:9, tags:['지역응급의료기관','중환자실 만실'], ok:1, why:'숨은 도울 수 있지만 중환자실로 다시 옮겨야 합니다.' },{ n:'공단의원', eta:3, tags:['외래','산업 보건'], ok:0, why:'스스로 숨 쉬지 못하는 환자를 치료할 장비가 없습니다.' }],
  imp:['산소가 모자란 공기에 의한 뇌 손상과 호흡저하','급성 뇌졸중','열사병','저혈당 혼수'], impOk:0, focus:0,
  rub:[ ['안전',20,'공기 공급 장비 없이 들어가지 않음','밀폐된 곳의 사고에서는 구하러 간 사람이 함께 숨지는 일이 되풀이됩니다.',(p,S)=>!S.flags.sceneSkip],
    ['처치',18,'2분 30초 안에 BVM으로 환기','숨이 느리고 얕으면 산소만 대서는 폐로 들어가지 않습니다.',p=>by(p,'bvm',150)],
    ['평가',8,'두 사람 모두 올바르게 분류','말하는 사람보다 조용한 사람이 급합니다.',(p,S)=>S.pts.every(x=>x.tag===x.def.triage)],
    ['안전',8,'추가 구급대 요청','환자는 두 명이고 구급차는 한 대입니다.',(p,S)=>!!S.ems2],
    ['처치',8,'구하러 들어갔던 사람에게도 산소','걸어 나온 사람도 나중에 나빠질 수 있습니다.',(p,S)=>!!(S.pts[1].dev.o2||S.pts[1].dev.bvm)||S.pts[1].gone&&S.acts.some(a=>a.p===1&&a.id==='o2'&&a.ok)],
    ['평가',6,'작업 기록과 가스 측정 확인','무엇에 얼마나 노출됐는지 병원에 알려야 합니다.',(p,S)=>!!S.flags.mech],
    ['평가',6,'혈당 측정','의식저하의 다른 원인을 빠르게 배제합니다.',p=>at(p,'bst')<Infinity],
    ['이송',12,'중환자 치료가 되는 병원 선정','깨어나지 않은 환자는 중환자실이 필요합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'막힌 곳에서 쓰러진 사람을 보면 들어가지 않는 것이 첫 번째 처치입니다. 바람을 넣고, 공기 공급 장비를 멘 사람이 끌어냅니다. 꺼낸 뒤에는 숨이 느린 사람부터 환기를 돕고, 구하러 들어갔던 사람도 환자로 봅니다.', refs:['GAS','L14'] },
/* ---- 28 ---- */
{ id:'EF-28', title:'배전반 앞에서 쓰러진 전기공', cat:'심정지', unit:'plant', lv:'고급', est:'8~11분', xp:250, env:'plant', time:'16:05', place:'공장 전기실', csp:true,
  dispatch:'41세 전기 담당자가 배전반 앞에서 감전돼 쓰러짐. 의식이 없다고 함.', goal:'전기가 끊긴 것을 확인한 뒤 다가가고, 감전으로 온 심실세동에 바로 압박과 충격을 주기',
  hz:{ rush:{ fail:1, kind:'shock', title:'함께 감전됐습니다', text:'전기가 끊기지 않은 배전반 앞에서 환자의 팔을 잡는 순간 몸이 굳었습니다. 동료가 전원을 내렸을 때는 두 사람이 쓰러져 있었습니다.', why:'전기가 끊겼다고 확인하기 전까지는 환자도 전선입니다. 담당자가 전원을 내리고 검전기로 확인할 때까지 다가가지 않습니다.' }, wrong:{ fail:1, kind:'shock', title:'함께 감전됐습니다', text:'구급용 장갑을 끼고 환자를 끌어내려는 순간 불꽃이 튀었습니다.', why:'구급용 고무장갑은 전기를 막지 못합니다. 전원을 내리고 검전기로 확인한 뒤에 만집니다.' } },
  scene:{ q:'배전반 한 칸에서 연기가 나고 환자의 오른손이 배전반 쪽에 닿아 있습니다.', o:[['담당자가 전원을 내리고 검전기로 확인할 때까지 물러서 있는다',1],['구급용 장갑을 끼고 바로 끌어낸다',0,'구급용 장갑은 전기를 막지 못합니다.']] }, sceneText:'주 전원을 내렸고 검전기로 전기가 없는 것을 확인했습니다. 다시 올리지 못하게 자물쇠를 채웠습니다.',
  mechText:'배전반 한 칸이 검게 그을렸고 380 V라고 적혀 있습니다. 전원 잠금장치와 꼬리표는 걸려 있지 않습니다. 동료: "펑 하더니 뒤로 튕겨 넘어졌어요."', clue:[{ k:'event', t:'380 V 배전반에 감전, 뒤로 튕겨 넘어짐(목격됨)' }],
  patients:[{ name:'진○○', age:41, sex:'M', wt:75, look:{ hair:'#26211f', skin:'#e4b592', shirt:'#4a4f58', hs:'crew', top:'jacket' }, burnAt:'armR', arrest:{ rhythm:'VF', noflow:80, cause:'감전', rosc:{ minShocks:1 } }, wound:true, needCsp:true, pupil:'양쪽 5 mm, 반응 느림', ecg12:'동성빈맥, 이따금 심실조기수축. ST 분절 상승은 없음', ecgKey:'nl',
    exam:{ armR:{ t:'오른손 손바닥에 하얗게 파인 화상이 있습니다. 전기가 들어간 자리로 보입니다.', f:'burn' }, legL:{ t:'왼쪽 발바닥에 작은 화상이 있습니다. 전기가 나간 자리로 보입니다.', f:'burn2' }, head:{ t:'뒷머리에 3 cm 찢어진 상처가 있습니다.', f:'headwound' }, chest:'압박한 자리 말고는 다친 곳이 없습니다.', neck:'뒤로 넘어졌습니다. 머리와 목을 함께 잡습니다.' }, cms:()=>'의식이 없어 확인할 수 없습니다. 네 팔다리의 맥박은 만져집니다.',
    hist:{ other:{ who:'동료 작업자', a:{ event:'전원을 내린 줄 알고 단자를 잡았어요. 펑 하더니 뒤로 넘어졌어요.', onset:'2분쯤 됐어요.', sx:'쓰러지고 나서 한 번도 안 움직였어요.', pmh:'건강해요. 작년 검진도 괜찮았어요.', meds:'없어요.', allergy:'못 들었어요.', last:'점심 먹고 계속 일했어요.' }, conf:{ allergy:'미확인' } } } }],
  events:[{ trans:.4, when:p=>!p.ar, run:p=>{ p.c.pump=Math.max(.5,p.c.pump-.06); tevent(p,'맥박이 고르지 않음','심전도에 넓은 박동이 서너 개씩 이어집니다. 심장이 아직 불안정합니다.',q=>after(q,['ecg12','reass','nibp','pulsebr'])&&!!(q.dev.bvm||q.dev.vent||q.dev.o2),'환기와 산소를 확인하고 패드를 붙인 채 심전도와 혈압을 다시 보세요.'); } }],
  hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:14, tags:['심정지 뒤 집중치료','심혈관중재 24시간','화상팀'], ok:2, why:'심장을 지켜보면서 깊은 화상까지 함께 치료할 수 있습니다.' },{ n:'중앙병원', eta:6, tags:['지역응급의료기관','중환자실 만실'], ok:1, why:'소생술은 이어 갈 수 있지만 집중치료를 하려면 다시 옮겨야 합니다.' },{ n:'고운화상의원', eta:11, tags:['화상 외래','심정지 치료 불가'], ok:0, why:'겉의 화상보다 멈췄던 심장이 먼저입니다.' }],
  imp:['감전에 의한 심실세동','뇌전증 발작','뇌출혈','저혈당 혼수'], impOk:0,
  rub:[ ['안전',18,'전기가 끊긴 것을 확인하고 접근','구하러 간 사람까지 감전되는 일이 가장 흔한 두 번째 사고입니다.',(p,S)=>!S.flags.sceneSkip],
    ['처치',12,'심정지를 확인하고 바로 가슴압박','감전된 심장은 대개 건강하던 심장입니다. 압박이 빠를수록 잘 돌아옵니다.',p=>{ const a=p.ar||p.arHist; return a&&a.cprAt&&a.cprAt-a.seenAt<12; }],
    ['시간',14,'확인 뒤 1분 30초 안에 첫 충격','심실세동은 충격으로 멈춥니다.',p=>{ const a=p.ar||p.arHist; return a&&a.shockAt&&a.shockAt-a.seenAt<=90; }],
    ['처치',8,'BVM으로 환기 시행','감전은 숨 쉬는 근육도 멈추게 합니다.',p=>at(p,'bvm')<Infinity],
    ['처치',8,'머리와 목 고정','튕겨 넘어지며 목을 다쳤을 수 있습니다.',p=>!!p.dev.collar||!!p.dev.cman],
    ['평가',8,'전기가 들어가고 나간 자리 찾기','겉의 상처가 작아도 그 사이 근육과 심장이 다칩니다.',p=>!!p.find.burn||!!p.find.burn2],
    ['평가',8,'맥박이 돌아온 뒤 심전도와 혈압 확인','다시 떨릴 수 있어 계속 지켜봅니다.',(p,S)=>!p.arHist?null:!!p.m.sbp&&p.m.sbp.t>p.roscAt&&!!(p.mon.ecg||p.dev.aed)],
    ['이송',10,'심정지 뒤 집중치료가 되는 병원 선정','화상만 보는 곳으로 가면 심장을 지켜볼 수 없습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'전기 사고에서는 끊겼다고 확인하기 전까지 환자도 전선입니다. 전기를 끊고 나면 압박과 충격을 바로 합니다. 겉의 화상이 작아도 속이 깊게 다칠 수 있고, 튕겨 넘어지며 목을 다쳤을 수 있습니다.', refs:['ELEC','DROWN','K25'] },
/* ---- 29 ---- */
{ id:'EF-29', title:'철판에 눌린 두 다리', cat:'외상', unit:'plant', lv:'고급', est:'10~14분', xp:270, env:'plant', time:'08:50', place:'조선소 작업장', trauma:true,
  dispatch:'46세 작업자가 넘어진 철판에 두 다리가 깔림. 언제 깔렸는지는 모른다고 함.', goal:'바로 들어 올리지 않고, 수액과 심전도를 준비한 뒤 구조대와 함께 빼내기',
  trap:{ t:'철판이 두 다리를 누르고 있습니다', at:150, p:0, free:(p,S)=>{ const ok=(p.fluid||0)>=300; p.c.lost+=260; p.c.pain=9; p.find.fx=p.find.fx||S.t; if (!ok) { p.kAt=S.t+45+35*S.rng(); err('crit','준비 없이 눌린 다리를 빼냄','오래 눌린 근육에 쌓인 칼륨이 한꺼번에 심장으로 갑니다. 수액을 먼저 넣고 심전도를 붙인 뒤 들어 올립니다.',p); } else p.c.vaso=Math.min(.8,p.c.vaso+.05); return { msg:'셋을 세고 철판을 들어 올려 환자를 빼냈습니다. 두 다리가 단단하게 붓고 차갑습니다. 왼쪽 정강이가 휘어 있습니다.', side:ok?'':p.mon.ecg?'모니터의 T파가 뾰족하게 솟기 시작합니다.':'환자가 "다리가 뜨거워요" 하더니 얼굴이 하얘집니다.', next:'심전도, 혈압, 발등 맥박' }; } },
  hz:{ rush:{ fail:1, kind:'hit', title:'매달린 철판에 맞았습니다', text:'크레인에 매달려 흔들리던 다른 철판이 대원의 어깨를 쳤습니다. 작업장을 세우고 대원부터 옮겨야 했습니다.', why:'작업장에서는 크레인과 매달린 물건을 먼저 세우고 내린 뒤 환자에게 다가갑니다.' }, wrong:{ title:'철판을 바로 들어 올렸습니다', text:'크레인이 철판을 들자 환자가 "다리가 뜨거워요" 하고 말합니다. 곧 얼굴이 하얘지고 맥박이 불규칙해집니다.', fx:(p,S)=>{ S.trap.on=false; S.trap.off=S.t; p.c.lost+=260; p.find.fx=S.t; p.kAt=S.t+40; err('crit','준비 없이 눌린 다리를 빼냄','오래 눌린 근육에 쌓인 칼륨이 한꺼번에 심장으로 갑니다. 수액을 먼저 넣고 심전도를 붙인 뒤 들어 올립니다.',p); } } },
  scene:{ q:'넘어진 철판이 두 다리를 누르고 있습니다. 머리 위로 크레인에 매달린 다른 철판이 흔들립니다.', o:[['크레인을 세우고 매단 것을 내린 뒤, 철판이 더 밀리지 않게 받친다',1],['크레인 기사에게 눌린 철판을 바로 들어 올리게 한다',0,'얼마나 눌려 있었는지 모른 채 들어 올리면 심장이 멈출 수 있습니다.']] }, sceneText:'크레인을 세우고 매달린 철판을 내렸습니다. 구조대가 버팀목을 대고 유압 장비를 놓기 시작했습니다.',
  mechText:'철판에는 3톤이라고 적혀 있습니다. 출입 기록을 보니 환자는 아침 7시 20분에 혼자 들어왔습니다. 작업반장: "7시 반쯤 쿵 소리를 들은 사람이 있어요." 눌린 지 한 시간이 넘었습니다.', clue:[{ k:'onset', t:'7시 반쯤 깔림. 약 80분 동안 눌려 있었음' }],
  patients:[{ name:'방○○', age:46, sex:'M', wt:82, look:{ hair:'#2c2826', skin:'#d99f78', shirt:'#e8822e', hs:'crew', top:'jacket' }, base:{ hr:84, sbp:134, rr:17 }, c:{ lost:260, pain:7, anx:2, vaso:.03, glu:110 }, cool:true, bestPos:'supine', pupil:'양쪽 4 mm, 반사 정상', ecg12:'T파가 뾰족하게 솟음', ecgKey:'nl',
    pool:{ A:['다리에 감각이 없어요…','언제 꺼내 줘요…','물… 물 좀 주세요…'], C:['다리가… 뜨거워요…','졸려요…'], P:['*신음한다.'] }, hello:{ A:'여기요… 다리가… 다리에 감각이 없어요…', C:'…꺼내 줘요…', P:'*신음한다.' },
    exam:{ legR:{ t:'철판 아래로 무릎 위까지 눌려 있습니다. 드러난 살이 하얗고 차갑습니다.', re:'감각이… 없어요…' }, legL:{ t:'철판 아래로 무릎 위까지 눌려 있습니다. 발끝이 보이지 않습니다.', re:'움직여지지가 않아요…' }, pelvis:{ t:'눌리지 않았고 안정적입니다.', re:'거긴 괜찮아요.' }, abd:'부드럽고 압통이 없습니다.', chest:'움직임이 대칭이고 압통이 없습니다.', head:'안전모를 쓰고 있었습니다. 다친 곳이 없습니다.' }, back:'눌린 곳이 없습니다.',
    cms:()=>S.trap&&S.trap.on?'발가락을 움직이지 못하고 만져도 느끼지 못합니다. 발등 맥박은 확인할 수 없습니다.':'발등 맥박이 아주 약합니다. 감각이 무디고 두 다리가 단단하게 부었습니다.',
    hist:{ me:{ sx:'처음엔 죽을 것처럼 아팠는데… 지금은 감각이 없어요…', event:'철판이 넘어와서 깔렸어요… 소리쳐도 아무도 없었어요…', onset:'7시 반쯤이요… 일 시작하고 바로요…', allergy:'없어요…', meds:'없어요…', pmh:'없어요…', last:'6시에 밥 먹었어요…', severity:'처음엔 10점… 지금은 모르겠어요…' }, other:{ who:'작업반장', a:{ event:'혼자 용접 준비를 하다가 세워 둔 철판이 넘어진 것 같아요.', onset:'8시 45분에 찾았어요. 언제 깔렸는지는… 7시 반쯤일 거예요.', pmh:'건강한 사람이에요.', meds:'없는 걸로 알아요.', allergy:'모르겠어요.', last:'아침은 집에서 먹고 와요.' }, conf:{ onset:'추정', allergy:'미확인' } } } }],
  tick:(p,S,dt)=>{ if (p.ar) return; if (p.kAt&&S.t>=p.kAt) { p.kAt=0; startArrest(p,'VF',{ cause:'고칼륨혈증' }); return; }
    if (S.grade===2&&S.flags.support&&!p.dev.iv&&S.t>S.flags.support+130) { p.dev.iv=S.t; p.dev.bag={ ml:500, left:500, rate:150 }; S.ff=0; log('crew','지원 온 1급 대원이 정맥로를 잡고 생리식염수를 연결함',p); UI.popup('info','지원 대원이 왔습니다','1급 응급구조사가 정맥로를 잡고 생리식염수를 연결했습니다. 300 mL가 들어간 뒤 들어 올립시다.'); } },
  events:[{ trans:.35, when:p=>!p.ar, run:p=>{ p.c.pump=Math.max(.6,p.c.pump-.08); tevent(p,'심전도 모양이 달라짐','T파가 더 뾰족해지고 맥박이 느려집니다. 환자가 가슴이 답답하다고 합니다.',q=>after(q,['ecg12','reass','ecg'])&&after(q,['medctl','notify','fluid']),'심전도를 다시 보고, 의사에게 알려 지시를 받으세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:18, tags:['외상팀 24시간','응급 혈액투석','정형외과 수술'], ok:2, why:'칼륨을 빼는 투석과 다리 수술이 한곳에서 됩니다.' },{ n:'중앙병원', eta:8, tags:['지역응급의료기관','투석은 낮에만'], ok:1, why:'심장 약은 줄 수 있지만 투석과 다리 수술을 하려면 다시 옮겨야 합니다.' },{ n:'튼튼정형외과', eta:5, tags:['골절 수술','투석 없음'], ok:0, why:'뼈보다 심장과 콩팥이 먼저입니다. 투석을 할 수 없습니다.' }],
  imp:['오래 눌린 다리의 압궤증후군','단순 다리 골절','척수 손상','저혈당'], impOk:0,
  rub:[ ['처치',20,'수액을 넣은 뒤에 들어 올리기','칼륨을 묽게 하고 혈압이 떨어지는 것을 막습니다.',(p,S)=>!!S.trap&&!S.trap.on&&!S.errs.some(e=>/준비 없이/.test(e.text))],
    ['평가',12,'들어 올리기 전에 심전도 붙이기','심장이 흔들리는 순간을 바로 알아채야 합니다.',(p,S)=>!!S.trap&&Math.min(at(p,'ecg'),at(p,'aed'))<(S.trap.off||0)],
    ['평가',8,'얼마나 눌려 있었는지 확인','한 시간이 넘으면 준비 없이 빼내면 안 됩니다.',p=>!!p.known.onset],
    ['평가',8,'빼낸 뒤 1분 30초 안에 심전도와 혈압 다시 확인','가장 위험한 때는 빼낸 직후입니다.',(p,S)=>!!S.trap&&!!S.trap.off&&S.acts.some(a=>a.ok&&a.t>S.trap.off&&a.t<=S.trap.off+90&&['nibp','reass','ecg12','ecg'].includes(a.id))],
    ['처치',6,'부목으로 고정','빼낸 다리는 부러져 있을 수 있습니다.',p=>!!p.splinted],
    ['처치',6,'보온','쇠와 바닥이 몸을 식힙니다.',p=>!!p.dev.blanket],
    ['이송',14,'투석이 되는 외상센터 선정','눌린 근육에서 나온 물질이 콩팥을 막습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'오래 눌린 다리는 빼내는 순간이 가장 위험합니다. 근육에 쌓인 칼륨이 한꺼번에 심장으로 가기 때문입니다. 눌린 시간을 먼저 묻고, 수액을 넣고, 심전도를 붙인 뒤에 구조대와 박자를 맞춰 들어 올립니다. 정맥로를 잡을 수 없는 2급 대원은 1급 대원의 지원을 먼저 부릅니다.', refs:['CRUSH','L14'] },
/* ---- 30 ---- */
{ id:'EF-30', title:'능선에서 떨어진 등산객', cat:'외상', unit:'special', uni:'mt_', lv:'고급', est:'10~14분', xp:270, env:'hill', time:'16:30', place:'해발 900 m 능선 아래 바위 턱', csp:true, trauma:true,
  dispatch:'55세 여성이 등산길에서 미끄러져 5 m 아래로 떨어짐. 다리를 움직이지 못한다고 함.', goal:'떨어지지 않게 다가가 척추와 다리를 고정하고, 해가 지기 전에 헬기나 들것으로 내려가기',
  hz:{ rush:{ fail:1, kind:'fall', title:'대원이 떨어졌습니다', text:'줄을 걸지 않고 비탈을 내려가다 낙엽에 미끄러졌습니다. 환자가 있는 바위 턱을 지나 아래로 굴러떨어졌습니다.', why:'비탈에서는 나무나 바위에 줄을 걸고 내려갑니다. 급해도 구조대원이 떨어지면 환자가 둘이 됩니다.' }, wrong:{ title:'돌이 환자에게 굴러떨어졌습니다', text:'바로 위에서 내려가다 발에 차인 돌이 환자의 어깨에 맞았습니다. 환자가 몸을 웅크리며 소리를 지릅니다.', fx:p=>{ p.c.pain=Math.min(10,p.c.pain+1.5); p.c.lost+=60; } } },
  scene:{ q:'환자는 가파른 비탈 아래 좁은 바위 턱에 누워 있습니다. 낙엽이 깔려 미끄럽습니다.', o:[['나무에 줄을 걸고 위쪽을 비운 뒤 옆에서 다가간다',1],['바로 위에서 미끄러지듯 내려간다',0,'발에 차인 돌이 환자에게 그대로 떨어집니다.']] }, sceneText:'나무 두 그루에 줄을 걸고 옆으로 내려왔습니다. 위쪽 길은 막아 돌이 떨어지지 않게 했습니다.',
  mechText:'5 m 위 등산로에 미끄러진 자국이 있습니다. 배낭이 등 뒤에서 충격을 줄인 것 같습니다. 바람이 차고 해가 지기까지 한 시간 남짓 남았습니다.', clue:[{ k:'event', t:'낙엽에 미끄러져 약 5 m 아래 바위 턱으로 떨어짐' }],
  patients:[{ name:'탁○○', age:55, sex:'F', wt:58, look:{ hair:'#4a3a33', skin:'#ecc4a6', shirt:'#e79ab5', hs:'bob', top:'jacket' }, base:{ hr:78, sbp:128, rr:16 }, c:{ lost:360, bleedInt:9, pain:8, anx:1.8, temp:35.1, glu:96 }, chill:true, cool:true, needCsp:true, legFx:true, wound:true, bestPos:'supine', pupil:'양쪽 3 mm, 반사 정상',
    pool:{ A:['다리가… 너무 아파요…','추워요… 이가 딱딱 부딪혀요…','우리 언제 내려가요?'], C:['추워… 졸려요…'], P:['*신음하며 몸을 떤다.'] }, hello:{ A:'다리가… 다리가 부러진 것 같아요! 너무 추워요…', C:'추워요… 졸려…', P:'*신음하며 몸을 떤다.' },
    exam:{ legL:{ t:'왼쪽 종아리가 휘고 부어 있습니다. 피부는 찢어지지 않았습니다.', f:'fx', re:'아악! 거기요, 거기!' }, pelvis:{ t:'안정적이고 아프지 않습니다.', re:'거긴 괜찮아요.' }, chest:{ t:'왼쪽 옆구리를 누르면 아픕니다. 움직임은 대칭입니다.', f:'rib', re:'으… 거기도 결려요.' }, abd:{ t:'왼쪽 윗배를 누르면 조금 아프지만 부드럽습니다.', re:'조금… 아파요.' }, neck:{ t:'목 뒤 가운데는 눌러도 아프지 않습니다.', re:'목은 괜찮은 것 같아요.' }, head:'헬멧은 쓰지 않았습니다. 이마에 긁힌 상처가 있습니다.', armR:'손바닥이 긁혔습니다.' }, back:'등 가운데 뼈를 누르면 아프다고 합니다.',
    cms:p=>p.tight?'왼쪽 발가락이 하얗고 발등 맥박이 잡히지 않습니다. 저리다고 합니다. 부목 끈을 늦추자 색이 돌아옵니다.':'왼쪽 발등 맥박이 오른쪽보다 약하지만 만져집니다. 감각과 발가락 움직임은 있습니다.',
    hist:{ me:{ sx:'다리가 너무 아파요. 그리고 추워요.', event:'낙엽을 밟고 미끄러져서 굴렀어요.', onset:'한 시간쯤 됐어요.', provoke:'움직이면 더 아파요.', quality:'찌르는 것 같아요.', radiate:'다리랑 등이 같이 아파요.', severity:'움직이면 9점이요.', allergy:'조영제요. 예전에 사진 찍다가 두드러기가 났어요.', meds:'골다공증 약이요.', pmh:'골다공증이요.', last:'12시에 김밥 먹었어요.' }, other:{ who:'함께 온 친구', a:{ event:'앞서가던 친구가 갑자기 안 보였어요. 미끄러져서 떨어졌어요.', onset:'3시 반쯤이요.', sx:'계속 춥다고 하고 말이 느려졌어요.', pmh:'뼈가 약하다고 했어요.', meds:'골다공증 약을 먹어요.', allergy:'병원 약 중에 뭐가 안 맞는다고 했는데….', last:'12시에 김밥 먹었어요.' }, conf:{ allergy:'부분 확인' } } } }],
  events:[{ trans:.35, when:p=>!p.ar&&!!p.splinted, run:p=>{ p.tight=S.t; tevent(p,'발끝이 하얘짐','부목을 댄 왼쪽 발가락이 하얘지고 저리다고 합니다.',q=>after(q,['cms'])&&(q.tight=0,true),'부목 끈을 늦추고 발등 맥박을 다시 확인하세요.'); } },
    { trans:.5, when:p=>!p.ar&&!p.splinted, run:p=>{ p.c.lost+=170; p.c.pain=Math.min(10,p.c.pain+1); tevent(p,'다리가 흔들림','고정하지 않은 다리가 흔들릴 때마다 비명을 지릅니다. 허벅지까지 부어오릅니다.',q=>!!q.splinted,'다리를 검진하고 위아래 관절까지 부목으로 고정하세요.'); } }],
  hosp:[{ n:'한빛권역외상센터', eta:16, far:62, tags:['외상팀 24시간','척추 수술','헬기 착륙장'], ok:2, why:'척추와 다리, 속 출혈까지 한곳에서 볼 수 있습니다.' },{ n:'중앙병원', eta:12, far:44, tags:['지역응급의료기관','다리 수술 가능'], ok:1, why:'다리는 수술할 수 있지만 척추 손상이나 속 출혈이 나오면 다시 옮겨야 합니다.' },{ n:'산아래의원', eta:7, far:28, tags:['외래','X선'], ok:0, why:'떨어진 환자의 속 출혈과 척추를 확인할 수 없습니다.' }],
  imp:['정강이 골절과 저체온, 척추 손상 의심','단순 발목 염좌','골반 골절','저혈당'], impOk:0,
  rub:[ ['안전',12,'줄을 걸고 옆에서 접근','산에서는 구조대원의 추락이 가장 큰 위험입니다.',(p,S)=>!S.flags.sceneSkip],
    ['처치',10,'척추 움직임 제한','5 m 높이에서 떨어졌고 등뼈가 아픕니다.',p=>!!p.dev.collar],
    ['처치',12,'부목 고정과 앞뒤 맥박 확인','부목을 대기 전과 뒤에 발끝을 비교합니다.',p=>!!p.splinted&&cntAct(p,['cms'])>=2],
    ['처치',12,'5분 안에 보온','산에서 식은 몸은 내려오는 동안 더 식습니다.',p=>by(p,'warm',300)],
    ['안전',8,'함께 들 사람 요청','비탈에서 세 사람으로는 들것을 안전하게 들 수 없습니다.',(p,S)=>!!S.flags.support||!!(S.fld&&S.fld.sup)],
    ['소통',8,'조영제 알레르기 확인','병원이 사진을 찍기 전에 꼭 알아야 합니다.',p=>!!p.known.allergy],
    ['시간',10,'현장 체류 15분 이내 출발','해가 지고 안개가 끼면 헬기가 뜨지 못합니다.',(p,S)=>S.depT&&S.depT<=900],
    ['이송',12,'외상센터 선정','떨어진 환자는 보이지 않는 곳을 더 다쳤을 수 있습니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'산에서는 다가가는 일부터 구조입니다. 줄을 걸고 옆에서 다가가고, 스쿱 들것으로 몸을 굴리지 않고 싣습니다. 부목을 댄 뒤에는 발끝을 다시 봅니다. 안개가 끼면 헬기가 뜨지 못하니 한 시간 넘게 걸어 내려갈 준비를 함께 합니다.', refs:['HYPO','L14','EDU'] },
/* ---- 31 ---- */
{ id:'EF-31', title:'계곡 물에서 건진 아이', cat:'심정지', unit:'special', uni:'mt_', lv:'고급', est:'8~12분', xp:280, env:'hill', time:'14:40', place:'여름 계곡 물놀이장',
  dispatch:'9세 남아가 계곡 깊은 곳에 빠짐. 4분 만에 건졌고 숨을 쉬지 않는다고 함.', goal:'물에 빠진 아이에게 숨부터 불어 넣고, 젖은 몸을 닦아 충격기를 붙이며, 폐와 체온을 함께 지키기',
  hz:{ rush:{ fail:1, kind:'water', title:'대원이 물에 휩쓸렸습니다', text:'구명조끼 없이 물가로 뛰어들었다가 이끼 낀 바위에서 미끄러졌습니다. 센 물살이 대원을 깊은 곳으로 끌고 갔습니다.', why:'계곡은 겉보다 물살이 셉니다. 구명조끼를 입고 줄을 건 사람만 물가로 갑니다.' }, wrong:{ title:'바위에서 미끄러졌습니다', text:'압박을 하다 무릎이 미끄러져 아이를 다시 옮겨야 했습니다. 그사이 30초가 사라졌습니다.', fx:p=>{ if (p.ar) p.ar.noflow+=30; } } },
  scene:{ q:'아버지가 이끼 낀 바위 위에 아이를 눕혀 놓고 있습니다. 발밑으로 물이 세게 흐릅니다.', o:[['구명조끼를 입고 아이를 받아 평평한 돗자리로 옮긴다',1],['시간이 없으니 바위 위에서 바로 시작한다',0,'미끄러져 함께 빠질 수 있고, 젖은 바위에서는 충격을 줄 수 없습니다.']] }, sceneText:'구명조끼를 입고 아이를 받아 마른 돗자리 위에 눕혔습니다.',
  mechText:'"수심 2.5 m, 들어가지 마시오"라고 적힌 표지가 있습니다. 뒤집힌 튜브가 떠 있습니다. 아버지: "제가 뛰어들어 찾는 데 4분쯤 걸렸어요." 바위에 머리를 부딪힌 자국은 없습니다.', clue:[{ k:'event', t:'튜브가 뒤집혀 깊은 곳에 빠짐. 물속에 약 4분' }],
  patients:[{ name:'공○○', age:9, sex:'M', wt:28, look:{ hair:'#1f1b1a', skin:'#eec3a0', shirt:'#3b78c4', child:true, hs:'bowl', top:'stripe' }, drown:true, soak:true, cool:true, bestPos:'recovery', base:{ hr:92, sbp:104, rr:20 }, c:{ temp:34.9, lung:.3, secret:.5, glu:112 }, arrest:{ rhythm:'PEA', noflow:140, cause:'익수' }, pupil:'양쪽 5 mm, 반응 느림', ecg12:'동성빈맥, 다른 이상 없음', ecgKey:'nl',
    pool:{ C:['아빠…','*기침을 하며 운다.'], P:['*기침을 하며 얼굴을 찡그린다.'] }, exam:{ head:'다친 곳이 없습니다. 입과 코에서 하얀 거품이 나옵니다.', neck:'부딪힌 자국이 없습니다.', chest:'물에 젖어 있습니다. 패드를 붙이기 전에 닦아야 합니다.', abd:'배가 부풀어 있습니다. 눌러서 물을 빼지 않습니다.' },
    hist:{ other:{ who:'아버지', a:{ event:'튜브가 뒤집히면서 깊은 데로 빠졌어요. 다이빙한 건 아니에요.', onset:'건진 지 2분쯤 됐어요. 물속에는 4분쯤 있었고요.', sx:'건졌을 때 입술이 파랗고 숨을 안 쉬었어요.', pmh:'건강해요.', meds:'없어요.', allergy:'땅콩을 먹으면 두드러기가 나요.', last:'12시에 김밥이랑 수박 먹었어요.' } } } }],
  tick:(p,S,dt)=>{ if (!p.ar&&p.arHist) mvTo(p,'lung',.34+(p.late||0),500,dt); },
  events:[{ trans:.4, when:p=>!p.ar, run:p=>{ p.late=.16; p.c.lung=Math.min(.75,p.c.lung+.16); p.c.secret=.35; tevent(p,'거품이 다시 차오름','입에서 거품이 올라오고 산소포화도가 떨어집니다. 물을 마신 폐가 나빠지고 있습니다.',q=>q.c.secret<.12&&!!(q.dev.bvm||q.dev.vent),'짧게 흡인하고 바로 환기를 이어 가세요.'); } }],
  hosp:[{ n:'한빛어린이병원 소아전문응급센터', eta:21, tags:['소아중환자실','체온조절치료','ECMO'], ok:2, why:'물에 빠진 아이는 숨이 돌아와도 폐와 뇌가 며칠 동안 나빠질 수 있습니다.' },{ n:'중앙병원', eta:12, tags:['지역응급의료기관','소아중환자실 없음'], ok:1, why:'소생술은 이어 갈 수 있지만 아이를 입원시킬 중환자실이 없습니다.' },{ n:'계곡의원', eta:5, tags:['외래','휴가철 진료'], ok:0, why:'아이의 심정지를 치료할 장비가 없습니다.' }],
  imp:['물에 빠져 산소가 끊긴 심정지','뇌전증 발작','부정맥에 의한 심정지','저혈당'], impOk:0,
  rub:[ ['처치',20,'심정지를 확인하고 40초 안에 환기 시작','물에 빠지면 산소가 끊겨 심장이 멈춥니다. 압박만으로는 돌아오지 않습니다.',p=>{ const a=p.ar||p.arHist; return a&&at(p,'bvm')<=(a.seenAt||0)+40; }],
    ['처치',14,'20초 안에 가슴압박 시작','숨을 불어 넣은 뒤 바로 가슴을 누릅니다.',p=>{ const a=p.ar||p.arHist; return a&&a.cprAt&&a.cprAt-a.seenAt<=20; }],
    ['처치',8,'물기를 닦고 충격기 붙이기','젖은 가슴에는 패드가 붙지 않고 전기가 새어 나갑니다.',p=>{ const a=p.ar||p.arHist; return !!(a&&a.aedAt)||!!p.dev.aed; }],
    ['처치',10,'젖은 옷을 벗기고 보온','아이는 어른보다 빨리 식습니다.',p=>!!p.dry&&!!p.dev.blanket],
    ['처치',8,'몸무게에 맞춘 에피네프린 (1급)','아이는 몸무게 1 kg에 0.01 mg입니다.',(p,S)=>S.grade===2?null:p.meds.some(m=>m.n==='에피네프린')||(p.arHist&&p.roscAt-p.arHist.seenAt<240?null:false)],
    ['소통',6,'아버지에게 병력 확인','아이의 병력과 알레르기는 보호자가 압니다.',p=>at(p,'collat')<Infinity],
    ['평가',8,'맥박이 돌아온 뒤 산소와 호흡음 다시 확인','물을 마신 폐는 나중에 더 나빠집니다.',(p,S)=>!p.arHist?null:S.acts.some(a=>a.ok&&a.t>p.roscAt&&['lung','reass','spo2'].includes(a.id))],
    ['이송',12,'소아중환자실이 있는 병원 선정','한 번에 가야 합니다.',(p,S)=>S.hosp&&S.hosp.ok===2] ],
  teach:'물에 빠진 사람은 숨이 막혀 심장이 멈춥니다. 그래서 압박만큼 숨을 불어 넣는 일이 급합니다. 배를 눌러 물을 빼지 않고, 거품을 닦느라 환기를 늦추지 않습니다. 숨이 돌아와도 폐가 다시 나빠질 수 있어 모두 병원으로 갑니다.', refs:['DROWN','K25','L14'] },
/* ---- 32 ---- */
{ id:'EF-32', title:'달리는 중환자실', cat:'이송', unit:'special', lv:'고급', est:'9~13분', xp:270, env:'er', time:'21:30', place:'한마음병원 중환자실', noDivert:true, xfer:true,
  dispatch:'63세 여성, 폐렴으로 인공호흡기와 승압제를 쓰는 환자. 더 큰 병원 중환자실로 옮겨 달라는 요청.', goal:'떠나기 전에 튜브, 약물 주입기, 산소를 모두 점검하고, 가는 길에 기계가 울릴 때 원인을 차례로 찾기',
  hz:{ rush:{ title:'줄이 침대 난간에 걸렸습니다', text:'점검 없이 침대를 밀자 약물 줄이 난간에 걸려 빠졌습니다. 주입기가 붉은빛을 내며 멈췄습니다.', fx:p=>{ if (p.dev.pump) { p.dev.pump.on=false; p.dev.pump.why='줄이 난간에 걸려 빠져 있었습니다.'; } } }, wrong:{ title:'약물 줄이 빠졌습니다', text:'서류만 받고 들것으로 옮기는 순간 약물 줄이 당겨져 빠졌습니다. 주입기가 붉은빛을 냅니다.', fx:p=>{ if (p.dev.pump) { p.dev.pump.on=false; p.dev.pump.why='옮길 때 줄이 당겨져 빠져 있었습니다.'; } } } },
  scene:{ q:'환자는 인공호흡기, 약물 주입기, 모니터에 줄이 여러 개 이어져 있습니다.', o:[['간호사와 함께 튜브 깊이, 약 속도, 줄을 하나씩 짚으며 인계받는다',1],['시간이 없으니 서류만 받고 바로 옮긴다',0,'튜브 깊이와 약 속도를 모르면 가는 길에 빠져도 알 수 없습니다.']] }, sceneText:'튜브는 입술에서 21 cm, 약은 적힌 속도 그대로 들어가는 것을 간호사와 함께 확인했습니다. 줄은 환자 몸 위로 모았습니다.',
  mechText:'이송 기록지에 "받는 병원 중환자실 자리 확인, 담당 의사끼리 통화 마침"이라고 적혀 있습니다. 주입기 배터리는 절반쯤 남아 있습니다.', clue:[{ k:'event', t:'중증 폐렴으로 사흘째 인공호흡기. 승압제를 쓰는 중' }],
  start:S=>{ const p=S.pts[0]; Object.assign(p.dev,{ ett:true, vent:true, iv:.01, pump:{ n:'노르에피네프린', on:true, bat:54, why:'' } }); Object.assign(p.mon,{ ecg:true, spo2:true, etco2:true }); p.ktas={ v:2, t:0, ok:true }; for (let k=0;k<400;k++) physio(p,1,true); ['hr','spo2','etco2'].forEach(k=>measure(p,k)); S.hosp=S.sc.hosp[0]; S.hospAt=0; S.hq.ask[0]={ s:'yes', say:'자리를 비워 두었습니다. 출발할 때 알려 주세요.', t:0, by:'보내는 병원' }; },
  patients:[{ name:'표○○', age:63, sex:'F', wt:58, look:{ hair:'#8e8b88', skin:'#e9c3a6', shirt:'#cfe0ee', hs:'bob', top:'shirt' }, base:{ hr:84, sbp:122, rr:16 }, c:{ lung:.42, vaso:.24, con:.72, drive:.3, temp:38.1, secret:.06, glu:156, pump:.9 }, bestPos:'fowler', pupil:'양쪽 2 mm, 반사 느림(진정제 사용 중)', ecg12:'동성빈맥, 다른 이상 없음', ecgKey:'nl',
    pool:{ P:['*약으로 재워 둔 상태다. 기침이 올라오면 얼굴을 찡그린다.'] }, hello:{ P:'*약으로 재워 두어 눈을 뜨지 않는다.' }, exam:{ chest:'가슴이 기계에 맞춰 양쪽 같이 올라옵니다.', head:'튜브가 입술에 테이프로 고정되어 있습니다.', armL:'왼팔 정맥로로 승압제가 들어갑니다. 부은 곳은 없습니다.', abd:'부드럽습니다. 소변줄로 맑은 소변이 조금 나옵니다.' },
    hist:{ other:{ who:'중환자실 간호사', a:{ event:'폐렴이 심해져 사흘 전에 기관에 튜브를 넣었어요. 여기서는 더 할 수 있는 치료가 없어요.', onset:'열은 일주일 전부터 났고, 어젯밤부터 산소가 더 필요해졌어요.', sx:'가래가 많아요. 두 시간마다 빼 드리고 있어요.', pmh:'당뇨가 있으세요.', meds:'승압제와 재우는 약이 들어가고 있어요. 승압제가 끊기면 혈압이 금방 떨어져요.', allergy:'세팔로스포린 항생제요. 온몸에 두드러기가 났어요.', last:'영양액은 두 시간 전에 멈췄어요.' } } } }],
  tick:(p,S,dt)=>{ const q=p.dev.pump; if (p.ar||!q) return; if (q.on) { q.bat=Math.max(0,q.bat-dt/60*1.3); if (q.bat<=0) { q.on=false; q.why='배터리가 다 되어 꺼져 있었습니다.'; S.ff=0; log('evt','약물 주입기 전원이 꺼짐',p); UI.popup('danger','약물 주입기가 꺼졌습니다','화면이 까맣게 꺼졌습니다. 승압제가 들어가지 않습니다.'); } } mvTo(p,'vaso',q.on?.24:.8,q.on?80:75,dt); mvTo(p,'pump',q.on?.9:.5,q.on?200:420,dt); p.c.secret=Math.min(.5,p.c.secret+dt*.00009); },
  events:[{ trans:.18, when:p=>!p.ar&&!!p.dev.pump&&p.dev.pump.on, run:p=>{ if (p.pumpChk&&p.loaded&&p.pumpChk>p.loaded) { log('good','옮긴 뒤 줄을 다시 확인해 두어 약물 주입기가 멈추지 않음',p); return; } p.dev.pump.on=false; p.dev.pump.why='들것 바퀴에 줄이 눌려 꺾여 있었습니다.'; tevent(p,'약물 주입기 경보','승압제 주입기가 붉은빛을 내며 멈췄습니다.',q=>q.dev.pump.on,'줄과 배터리를 확인하고 다시 넣기 시작하세요. 1분 뒤 혈압을 재세요.'); } },
    { trans:.48, when:p=>!p.ar&&!!p.dev.ett, run:p=>{ if (S.rng()<.5) { p.tubeOut=S.t; tevent(p,'호흡기 경보','과속방지턱을 넘은 뒤 인공호흡기가 울립니다. 가슴이 올라오지 않습니다.',q=>!q.tubeOut&&!!q.dev.bvm,'빠짐, 막힘, 기흉, 기계 순서로 원인을 찾으세요. 튜브가 빠졌으면 바로 백밸브마스크로 환기합니다.'); } else { p.c.secret=.72; tevent(p,'호흡기 경보','인공호흡기에 압력이 높다는 경보가 뜹니다. 튜브 안에서 그르렁거립니다.',q=>q.c.secret<.15,'빠짐, 막힘, 기흉, 기계 순서로 원인을 찾으세요. 가래에 막혔으면 흡인합니다.'); } } }],
  hosp:[{ n:'한빛대학병원 중환자실', eta:32, tags:['받기로 약속함','내과중환자실','ECMO 가능'], ok:2, why:'보내는 의사와 받는 의사가 통화해 자리를 잡아 두었습니다.' },{ n:'서부병원 응급실', eta:16, tags:['지역응급의료센터','중환자실 만실'], ok:1, why:'위급할 때 잠깐 들를 수는 있지만 입원할 자리가 없습니다.' },{ n:'새봄의원', eta:5, tags:['외래'], ok:0, why:'인공호흡기를 쓰는 환자를 볼 수 없습니다.' }],
  imp:['중증 폐렴과 패혈성 쇼크','심부전에 의한 폐부종','천식 발작','뇌출혈'], impOk:0,
  rub:[ ['평가',14,'떠나기 전에 튜브와 호흡기 점검','옮기기 전 상태를 알아야 달라진 것을 알아챕니다.',(p,S)=>at(p,'dope')<(S.depT||Infinity)],
    ['평가',14,'구급차에 옮긴 뒤 약물 주입기 다시 확인','줄은 옮길 때 가장 잘 빠지고 꺾입니다.',p=>S.acts.some(a=>a.id==='pump'&&a.ok&&p.loaded&&a.t>p.loaded)],
    ['처치',16,'호흡기 경보 뒤 2분 안에 해결','빠짐, 막힘, 기흉, 기계 순서로 찾으면 놓치지 않습니다.',(p,S)=>{ const e=S.tevDone.find(x=>x.title==='호흡기 경보'); return e?e.end-e.t<=120:S.tev&&S.tev.title==='호흡기 경보'?false:null; }],
    ['처치',12,'멈춘 승압제를 1분 30초 안에 다시 넣기','승압제가 끊기면 몇 분 안에 혈압이 무너집니다.',(p,S)=>{ const e=S.tevDone.find(x=>x.title==='약물 주입기 경보'); return e?e.end-e.t<=90:!!(p.dev.pump&&p.dev.pump.on); }],
    ['평가',8,'가는 동안 혈압을 세 번 이상 확인','기계 숫자보다 환자가 먼저 달라집니다.',p=>S.acts.filter(a=>a.ok&&S.depT&&a.t>S.depT&&['nibp','reass'].includes(a.id)).length>=3],
    ['소통',10,'간호사에게 약과 알레르기 인계받기','받는 병원에 그대로 전해야 할 이야기입니다.',p=>!!p.known.allergy&&!!p.known.meds] ],
  teach:'중환자 이송은 옮기는 일이 아니라 치료를 이어 가는 일입니다. 떠나기 전, 옮긴 뒤, 경보가 울릴 때마다 튜브, 산소, 약, 배터리를 손으로 짚어 확인합니다. 산소포화도가 떨어지면 빠짐, 막힘, 기흉, 기계 순서로 찾습니다.', refs:['XFER','L14'] }
);

/* =====================================================================
   3-5. 신고 전화와 출동 중 통화 : 사례마다 신고 내용, 물어볼 것, 알려 줄 것, 다시 걸려 오는 전화
   신고자의 말은 '부분 확인' 정보다. 틀리거나 빠진 말이 있고, 현장에서 본 것과 다를 수 있다
   줄 앞 글자 : d 상황실, c 신고자, n 옆에 있는 사람.  q : [이름표, 누구, 질문, 대답, 사례 문진 항목]. 대답이 비면 사례의 진술을 그대로 쓴다
   tell : [이름표, 맞는 안내인가, 안내, 대답, 현장에 남는 영향, 이유, 먼저 물어야 할 것]
   영향(fx) : p.c 항목은 더하기, bl 외부출혈 배수, nf 압박 없는 시간, sp 산소포화도, pos 자세, late 늦어진 시간(초), kn 들은 정보, meet 마중, e 기록에 남는 잘못
   전화 안내의 근거  2025 한국 심폐소생술 가이드라인(질병관리청)의 일반인 응급처치, 소방청 생활안전 안내. 문장마다 의사 검토 필요
   ===================================================================== */
const CALL = {
'EF-01':{ who:'헬스장 직원', near:'옆에서 뛰던 회원', eta:150, kit:['mon','air','iv'], fld:['crowd'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|헬스장인데요, 회원님이 러닝머신에서 뛰다가 갑자기 쓰러졌어요!','d|불러도 대답이 없나요? 숨은 쉬고 있어요?','c|대답이 없어요. 숨은… 가끔 컥, 하고 쉬어요.','d|정상적인 숨이 아닙니다. 가슴 가운데를 눌러 주세요.','c|네, 동료가 누르고 있어요! 빨리 좀 와 주세요!'],
  q:[['br','c','지금 숨을 쉬나요?','아까는 컥컥거렸는데 지금은 그것도 없어요.'],['on','c','쓰러지는 걸 보셨나요?','네, 뛰다가 그냥 풀썩 쓰러졌어요. 머리는 안 부딪혔어요.','event'],['sx','n','쓰러지기 전에 아픈 데가 있었나요?','','sx'],['pmh','c','앓던 병이 있나요?','','pmh'],['meds','c','드시는 약을 아세요?','','meds'],['aed','n','자동심장충격기가 있나요?','1층 안내대에 있어요! 어떻게 쓰는지는 몰라요.'],['in','c','몇 층이고 어디로 들어가나요?','2층이요. 승강기에서 내리면 바로 보여요.']],
  tell:[['cpr',1,'가슴 가운데를 세게, 빠르게, 쉬지 않고 누르게 하기','세게, 빠르게… 하나, 둘, 셋, 넷!',{ nf:-25 },'일반인도 전화로 안내받으며 바로 압박하면 살 가능성이 크게 올라갑니다.'],['aed',1,'자동심장충격기를 가져와 붙이게 하기','가져왔어요! 그림대로 패드 붙였어요.',{ dev:'aed' },'충격은 빠를수록 좋습니다. 패드가 붙어 있으면 도착하자마자 분석할 수 있습니다.','aed'],['meet',1,'한 사람은 건물 앞에서 구급차를 맞이하게 하기','회원님 한 분이 내려가셨어요.',{ meet:1 },'길 안내 한 사람이 몇십 초를 줄입니다.'],['pulse',0,'압박을 멈추고 손목 맥박을 1분 동안 재게 하기','맥박이요? 잘 모르겠어요… 잠깐 멈췄어요.',{ nf:45 },'일반인은 맥박을 확인하지 않습니다. 반응과 정상 호흡이 없으면 바로 압박합니다.'],['water',0,'얼굴에 찬물을 뿌려 깨우게 하기','뿌려도 안 깨어나요!',{ nf:20 },'깨우는 동안 압박이 멈춥니다.']],
  turn:['c','팔에 힘이 다 빠졌어요. 잠깐 멈춰도 돼요?',[['옆 사람과 2분마다 바꿔 가며 계속 누르세요',1,'바꿨어요! 안 멈추고 하고 있어요.',{}],['구급차가 올 때까지 쉬세요',0,'네… 그럼 기다릴게요.',{ nf:50 }],['살살, 천천히 눌러도 됩니다',0,'네, 살살 누를게요.',{ nf:20 }]]],
  gap:['쓰러진 뒤 가끔 숨을 쉰다','심정지였습니다. 쓰러진 직후의 컥컥거림은 정상 호흡이 아니라 심정지 때 나타나는 숨입니다.'] },
'EF-02':{ who:'환자 본인', near:'옆 택시 기사', eta:240, kit:['mon','iv','air'], fld:['traffic'], wx:['clear','rain'],
  talk:['d|119 상황실입니다. 어디가 불편하세요?','c|아… 체했는지 명치가 꽉 막힌 것 같아요. 식은땀도 나고요.','d|언제부터 그러셨어요?','c|한 40분 됐나… 소화제를 먹었는데 안 내려가요.','d|지금 어디에 계세요?','c|역 앞 택시 승강장이요. 제 차 안에 앉아 있어요.'],
  q:[['rad','c','다른 곳도 아프세요?','','radiate'],['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이 있으세요?','','meds'],['pde','c','어제나 오늘 발기부전 약을 드셨나요?','','pde5'],['alg','c','약 알레르기가 있으세요?','','allergy'],['look','n','얼굴이 어때 보이나요?','하얗게 질렸고 땀을 줄줄 흘려요. 자꾸 가슴을 문질러요.'],['car','n','차는 어떻게 서 있나요?','승강장 맨 앞이요. 시동이 걸려 있고 옆으로 버스가 지나다녀요.']],
  tell:[['rest',1,'시동을 끄고 움직이지 말고 기대 앉게 하기','네… 시동 껐어요. 가만히 있을게요.',{ pain:-.4, anx:-.5 },'움직이지 않아야 심장이 덜 힘듭니다.'],['door',1,'비상등을 켜고 문 잠금을 풀어 두게 하기','비상등 켰어요. 문도 열어 놨고요.',{ meet:1 },'의식을 잃어도 바로 문을 열 수 있습니다.'],['ntg',0,'가지고 있는 니트로글리세린을 혀 밑에 넣게 하기','넣었어요… 어, 눈앞이 갑자기 핑 도는데요…',{ vaso:.26, e:['crit','확인 없이 니트로글리세린을 권함','혈압도, 발기부전 약을 먹었는지도 모르는 상태였습니다. 함께 쓰면 혈압이 크게 떨어집니다.'] },'혈압과 발기부전 약을 확인하기 전에는 권하지 않습니다.'],['drive',0,'가까운 병원으로 직접 운전해 가게 하기','운전이요? 손이 떨려서… 조금 가다가 다시 세웠어요.',{ pain:.8, late:20, e:['warn','환자에게 운전을 시킴','운전 중에 쓰러지면 본인도 다른 사람도 다칩니다.'] },'심장 통증이 있는 사람은 운전하지 않습니다.']],
  turn:['n','이분이 소화제를 하나 더 드시겠다는데요?',[['아무것도 드시지 말고 앉아 계시게 해 주세요',1,'알겠어요. 제가 옆에 있을게요.',{}],['소화제 정도는 괜찮습니다',0,'드시더니 바로 토했어요.',{ secret:.12, anx:.4 }],['조금 걸으면서 소화시키게 하세요',0,'몇 걸음 걷다가 주저앉았어요!',{ pain:1, pump:-.03 }]]],
  gap:['체해서 명치가 답답하다','심장 아래쪽 벽의 심근경색이었습니다. 식은땀이 나는 명치 통증은 심장부터 의심합니다.'] },
'EF-03':{ who:'함께 온 친구', near:'식당 직원', eta:210, kit:['iv','air','mon'], fld:['crowd'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|친구가 새우를 먹고 얼굴이 막 부었어요! 숨을 잘 못 쉬어요!','d|의식은 있나요? 말은 할 수 있어요?','c|말은 하는데 목소리가 이상해요. 쉰 소리가 나요.','d|언제 드셨어요?','c|10분쯤 전에요. 온몸이 빨개지고 계속 긁어요.'],
  q:[['alg','c','전에도 이런 적이 있나요?','','allergy'],['meds','c','먹는 약이나 가지고 다니는 주사가 있나요?','먹는 약은 없는 걸로 알아요. 주사 같은 것도 없어요.','meds'],['pmh','c','앓는 병이 있나요?','','pmh'],['br','c','숨소리가 어때요?','들이쉴 때 쌕, 소리가 나요. 목을 자꾸 잡아요.'],['pose','c','지금 어떤 자세로 있나요?','의자에 앉아서 앞으로 숙이고 있어요. 일어나면 어지럽대요.'],['food','n','무엇을 드셨나요?','감바스요. 반쯤 드셨어요.','event'],['in','n','들어가는 길은 어떤가요?','1층이에요. 점심시간이라 손님이 많고 통로가 좁아요.']],
  tell:[['lie',1,'일으키지 말고 다리를 뻗어 쉬게 하기','바닥에 기대 앉히고 다리를 뻗게 했어요.',{ vaso:-.03, anx:-.4 },'갑자기 일어서지 않게 하는 것이 중요합니다. 숨이 차면 기대 앉아도 됩니다.'],['meet',1,'통로를 비우고 입구에서 맞이하게 하기','의자 치웠어요. 제가 문 앞에 나가 있을게요.',{ meet:1 },'좁은 통로를 미리 비우면 들것이 바로 들어갑니다.'],['walk',0,'찬 바람을 쐬게 밖으로 데리고 나오게 하기','일어나다가 휘청하고 주저앉았어요!',{ vaso:.09, anx:.6, e:['warn','알레르기 쇼크 환자를 걷게 함','혈관이 늘어난 상태에서 일어서면 혈압이 갑자기 떨어질 수 있습니다.'] },'알레르기 쇼크에서 갑자기 일어서면 혈압이 더 떨어집니다.'],['water',0,'물을 많이 마시게 하기','마시다가 사레들려서 더 캑캑거려요.',{ secret:.16 },'목이 붓는 중에는 삼키다가 기도로 넘어갈 수 있습니다.']],
  turn:['c','자꾸 졸려 해요. 눈이 감겨요!',[['눕히고 다리를 올린 채 숨 쉬는지 계속 보세요',1,'눕혔어요. 숨은 쉬고 있어요.',{ pos:'legs', vaso:-.02 }],['뺨을 때려서라도 일으켜 앉히세요',0,'앉히니까 더 축 늘어져요.',{ vaso:.06 }],['피곤해서 그럴 수 있으니 자게 두세요',0,'그냥 두면 되는 거죠…?',{ edema:.03 }]]],
  gap:['두드러기가 나고 숨이 차다','아나필락시스였습니다. 목이 붓고 혈압까지 떨어지고 있었습니다.'] },
'EF-04':{ who:'아내', near:'아파트 경비원', eta:270, kit:['iv','mon'], fld:[], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|우리 남편이 이상해요. 횡설수설하고 막 화를 내요.','d|얼굴이 돌아가거나 팔다리를 못 쓰지는 않으세요?','c|그건 모르겠어요. 중풍 아닌가 싶어서 무서워요.','d|언제부터 그러셨어요?','c|아침 9시 넘어서부터요. 땀도 엄청 흘려요.'],
  q:[['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이나 맞는 주사가 있으세요?','','meds'],['last','c','식사는 언제 하셨어요?','','last'],['sx','c','지금 모습이 어떤가요?','','sx'],['arm','c','두 팔 힘이 똑같나요?','저를 두 손으로 밀치는데요… 힘은 똑같이 세요.'],['knife','c','곁에 위험한 물건이 있나요?','사과 깎던 과도가 식탁에 있어요.'],['in','n','몇 층이고 승강기가 있나요?','7층이요. 승강기 잡아 둘게요.']],
  tell:[['away',1,'억지로 붙잡지 말고 칼 같은 물건을 멀리 치우게 하기','과도는 싱크대에 넣었어요. 좀 떨어져 있을게요.',{ anx:-.6 },'혼란한 사람은 붙잡을수록 더 흥분합니다.'],['book',1,'혈당 수첩과 약을 모아 두게 하기','수첩이랑 주사를 꺼내 놨어요.',{ kn:['meds','pmh'] },'약과 수첩이 원인을 가장 빨리 알려 줍니다.'],['hold',0,'움직이지 못하게 꽉 붙잡고 있게 하기','아이고! 저를 밀쳤어요. 더 화를 내요.',{ anx:1.3 },'붙잡다가 보호자도 환자도 다칠 수 있습니다.'],['ins',0,'인슐린을 한 번 더 맞히게 하기','당이 높아서 그런가요? 네… 놨어요.',{ glu:-9, e:['crit','저혈당이 의심되는데 인슐린을 권함','땀과 떨림, 거른 식사는 저혈당 신호입니다. 인슐린이 더 들어가면 혈당이 더 떨어집니다.'] },'혈당을 재지 않고 인슐린을 권하지 않습니다.']],
  turn:['c','자꾸 졸려 해요. 사탕을 물려도 될까요?',[['졸려 하면 입에 아무것도 넣지 말고 옆으로 눕혀 주세요',1,'네, 옆으로 눕혔어요.',{ pos:'recovery', anx:-.3 }],['네, 입에 넣어 주세요',0,'물고만 있어요… 어, 캑캑거려요!',{ secret:.24 }],['찬물로 세수시켜 깨워 두세요',0,'더 화를 내면서 일어나려고 해요.',{ anx:.9 }]]],
  gap:['뇌졸중 같다','저혈당이었습니다. 말이 이상하면 뇌졸중과 함께 혈당을 먼저 의심합니다.'] },
'EF-05':{ who:'룸메이트', near:'옆방 학생', eta:240, kit:['air','iv','mon'], fld:['dark'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|룸메이트가 천식인데 숨을 못 쉬어요!','d|말은 할 수 있어요?','c|한마디 하고 쉬고, 한마디 하고 쉬어요.','d|흡입기는 썼나요?','c|네, 계속 뿌리는데 똑같아요.'],
  q:[['pmh','c','천식으로 입원한 적이 있나요?','','pmh'],['meds','c','흡입기를 몇 번 썼나요?','','meds'],['on','c','언제부터 심해졌나요?','','onset'],['alg','c','알레르기가 있나요?','','allergy'],['lip','c','입술 색이 어때요?','조금 파란 것 같아요. 어깨가 막 들썩여요.'],['in','n','어디로 들어가나요?','1층 맨 안쪽 방이에요. 공동현관은 비밀번호를 눌러야 해요.']],
  tell:[['sit',1,'앞으로 기대 앉히고 옷을 느슨하게 하기','책상에 엎드리듯 앉혔어요. 조금 낫대요.',{ anx:-.5, spasm:-.02 },'앉아서 앞으로 기대면 숨 쉬는 근육을 쓰기 쉽습니다.'],['cat',1,'향초를 끄고 고양이를 다른 방에 두게 하기','향초 끄고 고양이는 욕실에 넣었어요.',{ spasm:-.02 },'발작을 일으키는 것부터 치웁니다.'],['door',1,'공동현관을 열고 나와 있게 하기','제가 문 잡고 있을게요.',{ meet:1 },'잠긴 현관 앞에서 버리는 시간을 줄입니다.'],['lay',0,'침대에 눕혀 쉬게 하기','누우니까 숨을 더 못 쉬어요!',{ spasm:.05, anx:.7 },'천식 발작에서는 눕히지 않습니다.'],['bag',0,'봉지를 입에 대고 숨 쉬게 하기','얼굴이 더 파래졌어요! 바로 뗐어요.',{ sp:-6, anx:.8, e:['crit','숨이 찬 환자에게 봉지 호흡을 시킴','산소가 부족한 환자의 산소를 더 빼앗는 방법입니다.'] },'봉지 호흡은 산소 부족을 키웁니다.']],
  turn:['c','이제 말을 안 하고 고개만 끄덕여요. 쌕쌕 소리도 줄었어요. 좋아진 거죠?',[['더 나빠진 신호일 수 있어요. 계속 앉혀 두고 숨을 봐 주세요',1,'네, 안 눕힐게요. 빨리 와 주세요!',{}],['좋아졌네요. 눕혀서 쉬게 하세요',0,'누우니까 다시 헐떡거려요!',{ spasm:.05 }],['물을 마시게 해 보세요',0,'삼키지를 못해요.',{ secret:.1 }]]],
  gap:['흡입기를 써도 숨이 차다','말을 잇지 못하는 심한 천식 발작이었습니다. 쌕쌕거림이 줄어드는 것은 좋아지는 신호가 아닐 수 있습니다.'] },
'EF-06':{ who:'남편', near:'아래층 이웃', eta:240, kit:['chair','mon','air'], fld:['stairs'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|집사람이 화장실 가려다 주저앉았어요. 왼쪽 팔다리를 못 써요.','d|얼굴은 어때요? 말은 하세요?','c|입이 한쪽으로 처졌어요. 말도 어눌하고요.','d|혼자 일으킬 수 있으세요?','c|못 들겠어요. 빨리 좀 와 주세요.'],
  q:[['lkw','c','마지막으로 멀쩡했던 때가 언제예요?','','lkw'],['on','c','언제 발견하셨어요?','','onset'],['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이 있으세요?','','meds'],['alg','c','약 알레르기가 있으세요?','','allergy'],['hit','c','넘어지면서 머리를 부딪히셨어요?','아니요, 스르르 주저앉았어요.'],['in','n','몇 층이고 계단은 어떤가요?','2층인데 승강기가 없어요. 계단이 좁고 중간에 꺾여 있어요.']],
  tell:[['path',1,'계단과 현관의 물건을 치우고 문을 열어 두게 하기','화분이랑 신발장 치웠어요. 문도 열어 놨어요.',{ meet:1, fl:'path' },'좁은 계단에서는 화분 하나가 들것을 막습니다.'],['npo',1,'편하게 눕히고 아무것도 먹이지 않게 하기','베개 받쳐서 눕혔어요. 물도 안 줄게요.',{ anx:-.3 },'삼키는 힘이 약해져 있어 물도 기도로 넘어갑니다.'],['pill',0,'우황청심원을 먹여 보게 하기','반은 흘리고 기침을 해요…',{ secret:.28, lung:.05, e:['crit','삼키기 어려운 환자에게 먹이게 함','뇌졸중에서는 삼키는 기능이 떨어져 폐로 넘어가기 쉽습니다.'] },'뇌졸중이 의심되면 아무것도 먹이지 않습니다.'],['prick',0,'손끝을 바늘로 따게 하기','피가 안 나와서 여러 번 찔렀어요. 아프다고 울어요.',{ pain:2, anx:1 },'효과가 없고 아프게만 해서 혈압이 더 오를 수 있습니다.']],
  turn:['c','팔을 조금 움직이는데요. 이제 안 오셔도 되지 않을까요?',[['좋아져도 다시 막힐 수 있어요. 그대로 계세요. 곧 도착합니다',1,'알겠습니다. 기다릴게요.',{}],['그럼 지켜보다가 다시 전화하세요',0,'네… 어, 다시 못 움직여요!',{ late:45, con:.03 }],['직접 차로 모시고 오세요',0,'업고 내려가다가 계단에서 휘청했어요.',{ late:30, pain:2 }]]],
  gap:['왼쪽 팔다리에 힘이 없다','뇌졸중이었습니다. 마지막으로 멀쩡했던 시각이 치료 방법을 정합니다.'] },
'EF-07':{ who:'길 가던 사람', near:'승용차 운전자', eta:200, kit:['trauma','air','iv','warm'], fld:['dark','traffic'], wx:['rain'],
  talk:['d|119 상황실입니다.','c|사거리에서 오토바이랑 차가 부딪쳤어요! 다리에서 피가 막 나요!','d|몇 명이 다쳤어요?','c|오토바이 타던 분이요. 저쪽으로 날아갔어요.','d|말은 하세요?','c|소리를 지르고 있어요. 다리가… 다리가 이상해요.'],
  q:[['num','n','차에 다친 사람이 있나요?','저 혼자예요. 저는 괜찮아요…'],['bl','c','피가 얼마나 나오나요?','뿜듯이 나와요. 바닥에 고였어요.'],['leg','c','다리가 어떤 상태예요?','발목 아래가… 없어요. 저기 떨어져 있어요.'],['sx','c','환자가 뭐라고 하나요?','다리가 너무 아프고 춥대요.','sx'],['hel','c','헬멧을 쓰고 있나요?','네, 쓰고 있어요. 금이 갔어요.'],['haz','c','기름이 새거나 연기가 나나요?','바닥에 뭐가 흘렀어요. 휘발유 냄새가 나요.'],['road','n','다른 차들은 멈췄나요?','아니요, 옆으로 계속 지나가요. 비가 와서 잘 안 보여요.']],
  tell:[['press',1,'옷이나 수건으로 상처를 힘껏 누르게 하기','꽉 누르고 있어요! 조금 덜 나와요.',{ bl:.72, lost:-190 },'도착 전에 눌러 준 시간만큼 피를 아낍니다.'],['safe',1,'비상등을 켜고 차도 밖에서 기다리게 하기','비상등 켜고 인도로 나왔어요.',{ meet:1 },'두 번째 사고를 막는 일이 먼저입니다.'],['foot',1,'떨어진 발을 깨끗한 천에 싸 비닐에 넣게 하기','편의점 봉지에 넣었어요. 물에는 안 담갔어요.',{ dev:'amp' },'마르거나 젖지 않게 싸고, 봉지째 시원하게 둡니다.','leg'],['ice',0,'떨어진 발을 얼음에 바로 담그게 하기','얼음 컵에 넣었어요.',{ e:['warn','절단 부위를 얼음에 바로 담금','얼음에 직접 닿으면 조직이 얼어 다시 붙이기 어려워집니다.'] },'얼음에 직접 닿으면 조직이 상합니다.','leg'],['helm',0,'헬멧을 벗겨 편하게 해 주게 하기','벗기는데 목이 꺾였어요… 아프대요.',{ pain:1, neck:1, e:['crit','도착 전에 헬멧을 벗기게 함','목뼈를 다쳤을 수 있습니다. 기도를 막지 않으면 그대로 두고 두 사람이 함께 벗깁니다.'] },'숨쉬기에 문제가 없으면 헬멧은 그대로 둡니다.']],
  turn:['c','춥다면서 눈을 감아요. 어떡해요?',[['누르는 손은 떼지 말고 외투로 덮어 주세요. 계속 말을 걸어 주세요',1,'제 외투로 덮었어요. 저기요, 눈 뜨세요!',{ temp:.2, lost:-30 }],['손을 떼고 일으켜 앉혀 보세요',0,'피가 다시 뿜어져 나와요!',{ lost:170 }],['따뜻한 물을 마시게 하세요',0,'마시다가 토했어요.',{ secret:.15 }]]],
  gap:['다리에서 피가 많이 난다','발이 절단되어 동맥에서 피가 뿜고 있었습니다.'] },
'EF-08':{ who:'뒤따르던 운전자', near:'조수석 환자', eta:270, kit:['trauma','air','iv','mon'], fld:['traffic','tight'], wx:['clear','rain','fog'],
  talk:['d|119 상황실입니다.','c|국도에서 앞차가 가드레일을 들이받았어요!','d|다친 분이 몇 명이에요?','c|두 명이요. 조수석 청년이 팔 아프다고 소리를 질러요.','d|운전자는요?','c|운전하신 분은… 조용해요. 그냥 앉아 계세요.'],
  q:[['drv','c','운전자가 대답을 하나요?','대답은 하는데 목소리가 작고 얼굴이 하얘요.'],['pas','c','소리 지르는 분은 움직일 수 있나요?','네, 문을 열고 나오려고 해요.'],['belt','n','안전벨트를 했나요?','했어요! 누나도요! 팔이 부러진 것 같아요!'],['med','n','운전하신 분이 드시는 약이 있나요?','아스피린이랑 혈압약을 매일 먹어요.','meds'],['steer','c','운전석이 많이 찌그러졌나요?','앞이 많이 밀려 들어왔고 핸들이 휘었어요.'],['haz','c','연기나 기름이 보이나요?','하얀 가루랑 김이 나요. 불은 안 보여요.']],
  tell:[['off',1,'시동을 끄고 비상등을 켜게 하기','시동 껐어요. 제 차도 뒤에서 비상등을 켰어요.',{ meet:1 },'불과 뒤따르는 차, 두 가지 위험을 함께 줄입니다.'],['watch',1,'조용한 운전자 곁에서 계속 말을 걸게 하기','대답이 점점 느려져요. 졸리대요.',{ anx:-.2 },'조용한 환자의 변화를 알려 줄 사람이 필요합니다.'],['still',1,'두 사람 모두 고개를 움직이지 않게 하기','고개 움직이지 말라고 했어요.',{},'정면충돌은 목뼈 손상을 함께 의심합니다.'],['pull',0,'운전자를 차 밖으로 끌어내 눕히게 하기','끌어내는데 배를 움켜쥐고 신음해요.',{ lost:130, neck:1, e:['crit','도착 전에 환자를 끌어내게 함','불이 나지 않았다면 억지로 꺼내지 않습니다. 숨은 출혈과 척추 손상이 심해질 수 있습니다.'] },'당장 위험하지 않으면 차 안에 그대로 둡니다.']],
  turn:['c','청년이 너무 아파해요. 그쪽부터 봐 주셔야 할 것 같아요.',[['조용한 분이 더 위험할 수 있어요. 운전자 숨을 봐 주세요',1,'아… 숨이 빨라요. 입술도 하얘요.',{}],['네, 소리 지르는 분 먼저 보겠습니다',0,'그럼 운전자분은 그냥 둘게요.',{}],['두 분 다 차에서 내려 걸어오게 하세요',0,'운전자분이 일어서다가 주저앉았어요!',{ lost:110 }]]],
  gap:['한 명은 소리를 지르고 한 명은 조용하다','조용한 운전자가 몸 안에서 피를 흘리고 있었습니다.'] },
'EF-09':{ who:'경로당 회원', near:'경로당 총무', eta:95, kit:['air','mon'], fld:['crowd'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|영감님이 떡을 먹다가 목에 걸렸어!','d|말을 하거나 기침을 할 수 있어요?','c|아니, 목만 움켜잡고 말을 못 해!'],
  q:[['col','c','얼굴색이 어때요?','벌겋다가 지금은 파래져.'],['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이 있으세요?','','meds'],['food','n','무엇을 드셨어요?','인절미요. 한입에 크게요.','event']],
  tell:[['back',1,'등을 세게 5번, 이어서 배를 감싸 밀어 올리기 5번을 번갈아 하게 하기','두드리고 있어! 아직 안 나와!',{ fb:1, sp:2 },'말도 기침도 못 하면 기도가 다 막힌 것입니다. 바로 시작합니다.'],['meet',1,'문을 열고 골목에서 손을 흔들게 하기','나가서 흔들고 있을게요!',{ meet:1 },'짧은 거리일수록 안내가 도착을 앞당깁니다.'],['fing',0,'손가락으로 떡을 꺼내게 하기','보이지도 않아. 더 들어간 것 같아!',{ fb:-1, e:['warn','보이지 않는 이물을 손가락으로 꺼내게 함','더 깊이 밀어 넣을 수 있습니다.'] },'눈에 보이지 않는 것은 손으로 꺼내지 않습니다.'],['drink',0,'물을 마셔 넘기게 하기','물이 도로 넘쳐 나와!',{ secret:.2, sp:-3 },'막힌 기도에 물까지 들어갑니다.']],
  turn:['c','기침을 조금 하는데, 그만 두드려도 되나?',[['말을 못 하면 계속하세요. 힘차게 기침하면 그대로 지켜보세요',1,'아직 말을 못 해. 계속할게!',{ sp:1 }],['괜찮아졌네요. 눕혀서 쉬게 하세요',0,'눕히니까 더 컥컥거려!',{ sp:-4 }],['밥을 한 숟갈 삼켜서 밀어 넣게 하세요',0,'밥도 안 넘어가. 더 막혔어!',{ fb:-1 }]]],
  gap:['떡이 목에 걸려 말을 못 한다','기도가 완전히 막혀 있었습니다. 도착 전 몇 분이 생사를 가릅니다.'] },
'EF-10':{ who:'편의점 직원', near:'지나가던 목격자', eta:190, kit:['trauma','air','mon','iv'], fld:['dark','crowd'], wx:['clear','rain'], with:['경찰'],
  talk:['d|119 상황실입니다.','c|가게 앞에서 사람이 칼에 찔렸어요! 싸우다가요!','d|찌른 사람은 어디 있어요?','c|모르겠어요… 저는 문을 잠그고 안에 있어요.','d|환자는 말을 하나요?','c|네, 가슴을 잡고 벽에 기대 있어요. 숨이 차대요.'],
  q:[['who','c','찌른 사람이 지금 보이나요?','안 보여요. 골목으로 뛰어간 것 같은데 확실하지 않아요.'],['loc','n','어디를 찔렸나요?','오른쪽 가슴이요. 한 번 찔렸어요.'],['knife','n','칼은 어디 있나요?','바닥에 떨어져 있어요. 한 뼘쯤 돼요.'],['br','c','숨은 어때요?','헐떡거려요. 말할 때마다 끊겨요.'],['bl','n','피가 많이 나나요?','셔츠가 젖었는데 줄줄 흐르지는 않아요.'],['al','c','술을 드신 것 같나요?','네, 술 냄새가 났어요.']],
  tell:[['safe',1,'경찰이 올 때까지 문을 잠그고 안에 있게 하기','네, 안 나갈게요. 창문으로 보고 있어요.',{},'신고자가 다치지 않는 것이 먼저입니다.'],['cover',1,'환자에게 천으로 상처를 직접 눌러 덮으라고 외치게 하기','들었어요. 수건으로 누르고 있어요.',{ otx:-.06, lost:-50 },'상처를 덮으면 공기와 피가 새는 것을 줄일 수 있습니다.'],['chase',0,'가해자를 따라가 어디 있는지 보게 하기','골목에 서 있어요! 저를 봤어요!',{ late:15, e:['crit','신고자를 위험한 곳으로 보냄','가해자를 쫓게 하면 다친 사람이 늘어납니다.'] },'가해자를 찾는 일은 경찰이 합니다.'],['clean',0,'바닥의 칼을 주워 치우게 하기','봉지에 넣었어요. 이래도 되는 거죠?',{ e:['warn','증거물을 만지게 함','흉기는 만지지 않고 경찰에게 위치를 알립니다.'] },'흉기는 증거이고, 줍다가 다칠 수도 있습니다.']],
  turn:['c','환자가 바닥에 누우려고 해요.',[['다친 쪽으로 기대 앉아 있으라고 해 주세요',1,'소리쳐서 말했어요. 벽에 기댔어요.',{}],['똑바로 누우라고 하세요',0,'눕더니 숨을 더 못 쉬겠대요!',{ pos:'supine', tptx:.05, sp:-2 }],['일어나서 가게 안으로 걸어오라고 하세요',0,'몇 걸음 걷다가 주저앉았어요.',{ lost:60 }]]],
  gap:['오른쪽 가슴을 찔렸고 가해자는 어디 있는지 모른다','가슴 벽이 뚫려 공기가 새고 있었습니다. 경찰이 안전하다고 하기 전에는 들어가지 않습니다.'] },
'EF-11':{ who:'남편', near:'주유소 직원', eta:240, kit:['ob','warm','air','iv'], fld:['tight'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|아내가 아기를 낳을 것 같아요! 택시에서 양수가 터졌어요!','d|몇 주예요? 첫 아이예요?','c|39주고 둘째예요. 진통이 2분마다 와요.','d|지금 어디에 계세요?','c|주유소 사무실에 눕혔어요. 택시 기사님이 여기까지만 갈 수 있대요.'],
  q:[['push','c','힘이 저절로 들어간다고 하나요?','네! 자꾸 밑으로 힘이 들어간대요!','sx'],['book','c','산모수첩에 특이한 점이 있나요?','한 명, 머리 아래라고 적혀 있어요. 다른 문제는 없대요.'],['pmh','c','첫째는 어떻게 낳으셨어요?','','pmh'],['wat','c','양수 색은 어땠어요?','맑았어요. 피는 조금 묻었고요.'],['alg','c','약 알레르기가 있으세요?','','allergy'],['room','n','방을 따뜻하게 할 수 있나요?','난로가 하나 있어요. 수건도 좀 있고요.']],
  tell:[['warm',1,'난방을 켜고 마른 수건을 모아 두게 하기','난로 켰어요. 수건이 열 장쯤 있어요.',{ fl:'warm' },'갓 태어난 아기는 금방 체온을 잃습니다.'],['side',1,'왼쪽으로 눕히고 짧게 숨을 내쉬게 하기','후, 후, 하고 있어요.',{ pos:'left', anx:-.6 },'큰 혈관이 눌리지 않고 힘을 급하게 주지 않게 됩니다.'],['meet',1,'직원 한 명이 입구에서 맞이하게 하기','제가 간판 밑에 나가 있을게요.',{ meet:1 },'새벽에는 간판 아래 한 사람이 가장 좋은 표시입니다.'],['hold',0,'다리를 모으고 아기가 못 나오게 참게 하기','못 참겠대요! 더 아파해요!',{ anx:1.5, baby:-.08, e:['crit','분만을 억지로 참게 함','아기와 산모가 모두 위험해질 수 있습니다. 막지 않습니다.'] },'나오는 아기를 막지 않습니다.'],['pull',0,'머리가 보이면 잡아당겨 꺼내라고 하기','네… 보이면 당기면 되는 거죠?',{ e:['warn','아기를 당기라고 안내함','당기지 않고 두 손으로 받쳐 천천히 나오게 합니다.'] },'당기면 아기의 목과 어깨가 다칠 수 있습니다.']],
  turn:['c','화장실에 가고 싶대요. 데려가도 돼요?',[['아기가 나오려는 느낌일 수 있어요. 눕힌 채로 두세요',1,'아! 네, 그대로 있을게요.',{}],['네, 천천히 다녀오게 하세요',0,'일어서자마자 주저앉았어요!',{ anx:1.2, baby:-.05 }],['참으면서 걸어 다니게 하세요',0,'한 걸음도 못 걷겠대요!',{ anx:1 }]]],
  gap:['양수가 터지고 진통이 2분 간격이다','병원까지 갈 시간이 없는 분만이었습니다. 힘이 저절로 들어간다는 말이 가장 중요한 단서입니다.'] },
'EF-12':{ who:'어머니', near:'할머니', eta:170, kit:['air','warm','mon'], fld:[], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|우리 아이가 온몸을 떨어요! 눈이 돌아갔어요! 제발요!','d|어머니, 아이가 몇 살이에요?','c|세 살이요! 이를 꽉 물고 있어요!','d|열이 있었나요?','c|어제부터 열이 났어요. 39도가 넘어요!'],
  q:[['on','c','언제부터 떨었어요?','','onset'],['pmh','c','전에도 이런 적이 있나요?','','pmh'],['meds','c','약을 먹였나요?','','meds'],['both','n','온몸을 똑같이 떠나요?','팔다리를 똑같이 떨어요. 불러도 몰라요.'],['hit','n','머리를 부딪치거나 다른 약을 먹었나요?','아니요, 이불에 누워 있었어요.'],['in','n','몇 층인가요?','5층이요. 제가 승강기 앞에 나가 있을게요.']],
  tell:[['side',1,'옆으로 눕히고 둘레의 물건을 치우게 하기','옆으로 눕혔어요. 침이 흘러나와요.',{ pos:'recovery', secret:-.05 },'침과 토한 것이 밖으로 흘러 기도를 지킵니다.'],['time',1,'시작한 시각을 적고 휴대전화로 찍어 두게 하기','찍고 있어요. 8시 1분에 시작했어요.',{ kn:['onset'], anx:-.2 },'5분을 넘기는지가 치료를 바꿉니다.'],['spoon',0,'혀를 깨물지 않게 숟가락을 물리게 하기','억지로 넣다가 잇몸에서 피가 나요!',{ secret:.24, e:['crit','경련하는 아이 입에 물건을 넣게 함','이가 부러지거나 기도가 막힐 수 있습니다.'] },'경련할 때는 입에 아무것도 넣지 않습니다.'],['bath',0,'찬물에 담가 열을 내리게 하기','물에 넣으니까 더 떨고 물을 먹었어요!',{ sp:-6, secret:.15, e:['crit','경련하는 아이를 물에 담그게 함','물을 마시거나 몸이 더 떨릴 수 있습니다.'] },'경련 중에는 물에 담그지 않습니다.'],['hold',0,'떨지 못하게 꽉 붙잡게 하기','팔을 잡았더니 더 세게 뻗대요!',{ anx:.6, pain:1 },'붙잡아도 멈추지 않고 다치기만 합니다.']],
  turn:['c','숨을 안 쉬는 것 같아요! 인공호흡 할까요?',[['떨림이 멈출 때까지 옆으로 눕히고 배가 움직이는지 봐 주세요',1,'배가… 움직여요. 숨은 쉬어요.',{}],['입을 벌려서 바로 숨을 불어넣으세요',0,'이를 꽉 물어서 안 돼요! 입술이 찢어졌어요.',{ secret:.14 }],['안고 흔들어서 깨워 보세요',0,'더 축 늘어져요!',{ con:.05 }]]],
  gap:['열이 나다가 온몸을 떤다','열성 경련이었습니다. 멈춘 뒤 기도와 호흡을 지키는 일이 더 중요했습니다.'] },
'EF-13':{ who:'아래층 주민', near:'환자 본인', eta:240, kit:['mon','iv','air'], fld:[], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|우리 빌라 계단에서 어르신이 가슴을 잡고 주저앉으셨어요.','d|의식은 있으세요?','c|네, 말씀은 하세요. 가슴이 조인대요.','d|연세가 어떻게 되세요?','c|예순일곱이시래요. 숨도 좀 차 보여요.'],
  q:[['on','n','언제부터 그러셨어요?','','onset'],['prov','n','움직이면 더 심해지나요?','','provoke'],['pmh','n','앓는 병이 있으세요?','','pmh'],['meds','n','드시는 약이 있으세요?','','meds'],['pde','n','발기부전 약을 드신 적이 있으세요?','','pde5'],['alg','n','약 알레르기가 있으세요?','','allergy'],['hand','c','손에 쥔 것이 있나요?','작은 갈색 약병이요. 본인 이름이 적혀 있어요.']],
  tell:[['rest',1,'더 오르내리지 말고 그 자리에 앉아 쉬게 하기','벽에 기대 앉으셨어요. 조금 낫대요.',{ pain:-.6, anx:-.3 },'쉬기만 해도 심장이 할 일이 줄어듭니다.'],['door',1,'1층 현관문을 열어 두게 하기','문 열고 돌로 받쳐 놨어요.',{ meet:1 },'잠긴 공동현관은 자주 만나는 걸림돌입니다.'],['walk',0,'큰길까지 천천히 걸어 나오게 하기','몇 걸음 걷더니 더 아프대요.',{ pain:1.5, e:['warn','가슴이 아픈 환자를 걷게 함','움직이면 심장이 산소를 더 써서 통증이 심해집니다.'] },'걷게 하지 않고 우리가 다가갑니다.'],['rub',0,'가슴을 세게 두드리고 주무르게 하기','두드리니까 더 아프대요.',{ pain:.5, anx:.5 },'효과가 없고 다칠 수 있습니다.']],
  turn:['c','3층 집에 올라가서 눕고 싶으시대요.',[['계단을 오르면 심장이 더 힘들어요. 그 자리에 앉아 계시게 해 주세요',1,'네, 못 올라가시게 할게요.',{}],['부축해서 천천히 올라가게 하세요',0,'한 층도 못 가서 다시 주저앉으셨어요!',{ pain:1.5, pump:-.03 }],['물을 드시고 지켜보세요. 나아지면 출동을 취소하겠습니다',0,'네? 아직 아프시다는데요…',{ late:40 }]]],
  gap:['계단에서 가슴이 조인다','협심증이었습니다. 움직이면 심해지고 쉬면 나아지는 통증입니다.'] },
'EF-14':{ line:'무전', who:'같은 조 병사', near:'분대장', eta:150, kit:['trauma','warm','air','iv'], fld:['dark','far'], wx:['clear','rain'], dn:'구호소',
  talk:['d|구호소다. 상황 보고 바란다.','c|한 명 총상! 허벅지에서 피가 뿜어져 나옵니다!','d|위치와 교전 상황은?','c|북쪽 담장 밑, 아직 총소리가 납니다!','d|환자 의식은?','c|말은 합니다! 다리를 붙잡고 있습니다!'],
  q:[['loc','n','지금도 총을 맞을 수 있는 곳입니까?','그렇습니다. 엄호 없이는 접근하지 못합니다.'],['wnd','c','상처가 어디입니까?','왼쪽 허벅지입니다. 옆구리 쪽도 피가 보입니다.'],['tq','c','지혈대를 가지고 있습니까?','환자 조끼에 하나 있습니다.'],['br','c','숨은 어떻습니까?','조금 가쁩니다. 말이 짧습니다.'],['lit','n','조명을 켜도 되는 상황입니까?','안 됩니다. 빛이 보이면 바로 쏩니다.']],
  tell:[['tq',1,'스스로 지혈대를 허벅지 위쪽에 감게 하기','감았습니다! 줄었지만 아직 샙니다!',{ bl:.6, lost:-130 },'사격을 받는 중에 할 수 있는 유일한 처치입니다.','tq'],['crawl',1,'할 수 있으면 벽 뒤로 기어가게 하기','조금씩 움직입니다! 벽까지 절반 왔습니다!',{ meet:1 },'몸을 숨기는 것도 처치입니다.'],['flash',0,'손전등으로 위치를 알리게 하기','쏩니다! 총성이 가까워졌습니다!',{ lost:90, e:['crit','교전 중에 빛을 켜게 함','어둠 속의 빛은 표적이 됩니다.'] },'빛과 소리를 줄입니다.'],['stay',0,'그대로 누워서 기다리게 하기','피가 계속 나옵니다…',{ lost:110 },'동맥 출혈은 몇 분 안에 목숨을 잃게 합니다.']],
  turn:['n','지금 뛰어 들어가서 끌고 나올까요?',[['엄호가 준비될 때까지 기다리고 제압 사격부터 하십시오',1,'알겠습니다. 엄호 준비하겠습니다.',{}],['지금 바로 뛰어가 끌고 나오십시오',0,'한 명이 더 맞을 뻔했습니다! 다시 엎드렸습니다!',{ lost:60, e:['crit','엄호 없이 구조를 지시함','구하러 간 사람이 다치면 구조는 멈춥니다.'] }],['조명탄을 쏘아 위치를 밝히십시오',0,'사격이 더 심해졌습니다!',{ lost:80 }]]],
  gap:['허벅지 총상 한 곳','옆구리에도 총상이 있었습니다. 상처 하나를 찾았다고 끝이 아닙니다.'] },
'EF-15':{ who:'뒤차 운전자', near:'고속도로 순찰대', eta:300, kit:['trauma','warm','air','iv'], fld:['dark','traffic','cold'], wx:['clear','snow'], with:['고속도로 순찰대'],
  talk:['d|119 상황실입니다.','c|제가… 제가 사람을 쳤어요. 갓길에 서 계셨는데 못 봤어요…','d|위치가 어디인지 아시겠어요?','c|표지판에 128이라고 적혀 있어요. 하행선이요.','d|다친 분은 말을 하세요?','c|신음만 해요. 엄청 추워하고요.'],
  q:[['pos','c','환자가 어디에 누워 있나요?','가드레일 옆 갓길이요. 차에서 10미터 넘게 떨어져 있어요.'],['spd','c','얼마나 빨리 달리고 있었나요?','80쯤이요… 브레이크를 늦게 밟았어요.'],['hurt','c','어디를 가장 아파하나요?','골반 쪽을 붙잡고 있어요.','sx'],['med','c','약통이나 수첩이 보이나요?','주머니에서 약통이 떨어졌어요. 와, 파, 린이라고 적혀 있어요.','meds'],['road','n','차로는 막혔나요?','저희가 5분 안에 도착해서 막겠습니다. 그 전에는 위험합니다.']],
  tell:[['rail',1,'비상등을 켜고 가드레일 밖으로 나가 있게 하기','네, 넘어왔어요. 차들이 쌩쌩 지나가요.',{ meet:1 },'고속도로에서는 두 번째 사고가 더 많은 사람을 다치게 합니다.'],['cover',1,'움직이지 말고 외투와 담요로 덮어 주게 하기','제 패딩이랑 트렁크 담요로 덮었어요.',{ temp:.35 },'추우면 피가 굳지 않아 출혈이 심해집니다.'],['drag',0,'환자를 들어 차 안으로 옮기게 하기','다리를 드는데 비명을 질러요!',{ lost:200, pain:1, e:['crit','골반이 아픈 환자를 옮기게 함','부러진 골반이 움직이면 몸 안 출혈이 늘어납니다.'] },'갓길 안쪽이라면 움직이지 않습니다.'],['sit',0,'일으켜 앉혀 보게 하기','앉히자마자 얼굴이 하얘졌어요!',{ lost:110 },'골반과 등뼈가 다쳤을 수 있습니다.']],
  turn:['c','삼각대를 세우러 뒤로 걸어가도 될까요?',[['도로로 나가지 마세요. 가드레일 밖에서 순찰대를 기다리세요',1,'네, 여기 있을게요.',{}],['네, 100미터 뒤에 세우고 오세요',0,'방금 트럭이 바로 옆을 지나갔어요!',{ late:15, e:['crit','신고자를 고속도로로 걸어 나가게 함','어두운 고속도로를 걷는 일이 두 번째 사고의 가장 흔한 원인입니다.'] }],['차 안에 들어가서 기다리세요',0,'네, 안에 있을게요. 뒤가 너무 무서워요.',{ e:['warn','갓길에 선 차 안에서 기다리게 함','뒤차가 들이받을 수 있습니다. 가드레일 밖으로 피합니다.'] }]]],
  gap:['뒤차에 치여 의식이 흐리다','골반이 부러지고 와파린까지 먹고 있어 몸 안에서 피가 멈추지 않았습니다.'] },
'EF-16':{ who:'작업반장', near:'동료 작업자', eta:270, kit:['warm','iv','air','mon'], fld:['noise','heat'], wx:['heat'],
  talk:['d|119 상황실입니다.','c|도로 공사장인데 사람이 이상해요. 횡설수설하다가 주저앉았어요.','d|더운 곳에서 일하셨어요?','c|아침 7시부터요. 몸이 불덩이예요.','d|말은 하세요?','c|말은 하는데 엉뚱한 소리만 해요.'],
  q:[['on','c','언제부터 이상했나요?','','onset'],['pmh','c','앓는 병이 있나요?','','pmh'],['meds','c','먹는 약이 있나요?','','meds'],['last','c','물이나 밥은 드셨나요?','','last'],['ice','n','얼음이나 물이 있나요?','아이스박스에 얼음이랑 생수가 있어요. 물탱크도 있고요.'],['haz','n','중장비가 움직이고 있나요?','롤러가 돌고 있어요.']],
  tell:[['cool',1,'그늘로 옮겨 겉옷을 벗기고 물을 뿌리며 부채질하게 하기','옷 벗기고 물 뿌리고 있어요!',{ temp:-.5 },'의식이 이상한 열사병은 도착 전부터 식혀야 합니다.'],['stop',1,'장비를 모두 세우고 입구에서 안내하게 하기','롤러 세웠어요. 신호수가 입구로 갔어요.',{ meet:1 },'움직이는 장비 사이로는 들어갈 수 없습니다.'],['drink',0,'정신 차리게 물을 억지로 먹이게 하기','사레들려서 토했어요.',{ secret:.24, e:['warn','의식이 흐린 환자에게 물을 먹이게 함','삼키지 못하고 기도로 넘어갑니다.'] },'의식이 또렷하지 않으면 먹이지 않습니다.'],['pill',0,'해열제를 먹이게 하기','삼켰는지 모르겠어요.',{ secret:.08 },'열사병은 해열제로 내려가지 않습니다. 밖에서 식혀야 합니다.']],
  turn:['c','몸을 덜덜 떨어요. 이불을 덮어 줄까요?',[['덮지 말고 계속 식혀 주세요. 대답하는지도 봐 주세요',1,'네, 계속 뿌리고 있어요.',{ temp:-.1 }],['네, 따뜻하게 덮어 주세요',0,'덮었더니 더 뜨거워졌어요.',{ temp:.5 }],['땀이 더 나게 걷게 하세요',0,'걷다가 앞으로 넘어졌어요!',{ temp:.3, pain:1 }]]],
  gap:['횡설수설하고 몸이 뜨겁다','열사병이었습니다. 의식이 이상하면 옮기는 것보다 식히는 일이 먼저입니다.'] },
'EF-17':{ who:'아들', near:'며느리', eta:240, kit:['air','mon','iv'], fld:['dark'], wx:['clear','snow'],
  talk:['d|119 상황실입니다.','c|어머니가 숨을 못 쉬세요. 자다가 벌떡 일어나셨어요.','d|지금 앉아 계세요, 누워 계세요?','c|앉아 계세요. 눕지를 못하시겠대요.','d|가슴이 아프다고 하세요?','c|아프진 않대요. 숨소리가 그렁그렁해요.'],
  q:[['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이 있으세요?','','meds'],['leg','c','다리가 부었나요?','','onset'],['alg','c','약 알레르기가 있으세요?','','allergy'],['foam','n','가래가 나오나요?','거품 같은 가래가 조금 나와요.'],['dog','n','들어갈 때 조심할 것이 있나요?','마당에 개가 있어요. 낯선 사람을 보면 짖어요.']],
  tell:[['sit',1,'앉은 채로 다리를 침대 아래로 내리게 하기','다리 내리셨어요. 조금 낫대요.',{ lung:-.03, anx:-.4 },'다리를 내리면 심장으로 돌아오는 피가 줄어 폐가 편해집니다.'],['dog',1,'개를 묶고 대문을 열어 두게 하기','개는 창고에 넣고 대문 열었어요.',{ meet:1 },'마당의 개는 새벽 출동의 흔한 위험입니다.'],['lay',0,'편하게 눕혀 드리게 하기','눕히니까 숨넘어가실 것 같아요!',{ lung:.07, anx:.8, e:['crit','숨이 찬 심부전 환자를 눕히게 함','누우면 폐로 물이 더 차서 산소가 떨어집니다.'] },'숨이 차서 앉아 있는 환자는 눕히지 않습니다.'],['pill',0,'밀린 이뇨제를 한꺼번에 드리게 하기','네 알 드렸어요…',{ vaso:.04, e:['warn','거른 약을 한꺼번에 먹게 함','혈압과 전해질이 갑자기 나빠질 수 있습니다.'] },'거른 약을 몰아서 먹지 않습니다.']],
  turn:['c','입술이 파래요. 등을 두드려 드릴까요?',[['두드리지 말고 앉은 채로 숨을 봐 주세요. 곧 도착합니다',1,'네, 옆에서 붙잡고 있을게요.',{ anx:-.2 }],['엎드리게 하고 세게 두드려 주세요',0,'엎드리니까 숨을 더 못 쉬세요!',{ sp:-4, lung:.03 }],['찬물을 드려 보세요',0,'마시다가 기침을 심하게 하세요.',{ secret:.12 }]]],
  gap:['자다가 숨이 차서 깼다','심장이 약해져 폐에 물이 찬 상태였습니다. 거른 이뇨제와 부은 다리가 단서입니다.'] },
'EF-18':{ who:'아내', near:'옆 텐트 사람', eta:330, kit:['air','mon'], fld:['far','tight'], wx:['clear','fog'], with:['119구조대'],
  talk:['d|119 상황실입니다.','c|남편이 안 일어나요… 저도 머리가 너무 아파요…','d|지금 어디 계세요?','c|캠핑장이요. 텐트 안에서 잤어요.','d|텐트 안에 불을 피웠나요?','c|추워서… 화로를 들여놨어요…'],
  q:[['sx','c','다른 사람도 아픈가요?','','sx'],['on','c','언제부터 그랬나요?','','onset'],['last','c','어젯밤에 술을 드셨나요?','','last'],['pmh','c','앓는 병이 있나요?','','pmh'],['br','n','남편분이 숨은 쉬나요?','쉬긴 쉬어요. 코 고는 것 같아요.'],['road','n','차가 텐트 앞까지 들어가나요?','길이 좁아서 안쪽까지는 걸어야 해요.']],
  tell:[['out',1,'텐트를 모두 열고 바로 밖으로 나오게 하기','지퍼 다 열고 나왔어요… 좀 낫네요.',{ con:-.05 },'일산화탄소는 냄새가 없습니다. 먼저 공기를 바꾸고 나와야 합니다.'],['help',1,'옆 사람과 함께 환자를 바람 통하는 입구로 옮기게 하기','둘이서 입구 쪽으로 끌어냈어요.',{ con:-.03, meet:1 },'다 연 뒤에 여럿이 짧게 옮깁니다.','out'],['close',0,'춥지 않게 텐트를 닫고 안에서 기다리게 하기','네… 머리가 더 깨질 것 같아요…',{ con:.1, e:['crit','가스가 찬 텐트 안에서 기다리게 함','환자도 보호자도 계속 중독됩니다.'] },'원인이 남은 곳에서 나오는 것이 먼저입니다.'],['sleep',0,'술이 덜 깬 것일 수 있으니 더 재우게 하기','그럴까요…? 저도 자꾸 졸려요…',{ con:.06 },'함께 잔 사람도 아프면 술 때문이 아닙니다.']],
  turn:['n','불을 끄게 텐트 안에 들어가서 물을 부을까요?',[['들어가지 마세요. 가스가 남아 있어요. 구조대가 확인합니다',1,'네, 떨어져 있을게요.',{}],['네, 들어가서 부어 주세요',0,'들어갔다 나왔는데 머리가 띵해요.',{ e:['crit','도와주는 사람을 가스 안으로 들여보냄','밀폐된 곳에서는 구하러 간 사람이 더 많이 다칩니다.'] }],['화로를 들고 나와 주세요',0,'뜨거워서 놓쳤어요!',{ e:['warn','뜨거운 화로를 옮기게 함','화상과 불이 번질 위험이 있습니다.'] }]]],
  gap:['흔들어도 잘 깨지 않는다','숯불에서 나온 일산화탄소 중독이었습니다. 함께 잔 사람까지 아프면 공기를 의심합니다.'] },
'EF-19':{ who:'딸', near:'아버지', eta:240, kit:['air','iv','mon'], fld:['tight','lift'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|엄마가 낮잠을 주무시는데 안 일어나세요!','d|숨은 쉬세요?','c|쉬는데… 엄청 느려요. 한참 있다가 한 번 쉬어요.','d|드시는 약이 있어요?','c|혈압약만 드세요. 아까 허리가 아프다고 파스를 붙이셨어요.'],
  q:[['rate','c','1분에 몇 번 쉬시나요?','같이 세어 볼게요. 하나… 둘… 열 번이 안 돼요.'],['patch','c','어떤 파스인가요?','엄마 파스 봉지가 있고… 어, 아버지 진통 패치 상자가 열려 있어요.','event'],['dad','n','그 패치는 어떤 약인가요?','내가 암 때문에 붙이는 센 진통제야. 한 장이 비네.','meds'],['on','c','언제부터 주무셨어요?','','onset'],['pmh','c','앓는 병이 있으세요?','','pmh'],['in','c','몇 층이고 승강기는 어떤가요?','9층이요. 승강기가 작아서 긴 침대는 안 들어가요.']],
  tell:[['head',1,'고개를 살짝 젖혀 기도를 열고 숨을 지켜보게 하기','코 고는 소리가 줄었어요.',{ sp:3 },'잠든 듯한 환자는 혀가 뒤로 처져 기도를 막습니다.'],['off',1,'몸에 붙은 진통 패치를 떼고 물로 닦게 하기','등에 붙어 있었어요! 떼고 물수건으로 닦았어요.',{ dev:'patchOff', kn:['event'] },'붙어 있는 동안 약이 계속 들어갑니다.','patch'],['heat',0,'춥지 않게 전기장판 온도를 올리게 하기','네, 고온으로 했어요.',{ drive:-.05, e:['crit','붙이는 진통제에 열을 더함','따뜻할수록 패치 약이 빨리 흡수되어 숨이 더 느려집니다.'] },'붙이는 약은 열을 받으면 빨리 흡수됩니다.'],['coff',0,'진한 커피를 먹여 깨우게 하기','입에서 흘러나와요. 그르렁거려요.',{ secret:.34, e:['crit','의식이 없는 환자에게 먹이게 함','그대로 기도로 넘어갑니다.'] },'깨지 않는 사람에게는 먹이지 않습니다.']],
  turn:['c','숨을 안 쉬는 것 같아요… 아, 다시 쉬었어요. 어떡해요?',[['어깨를 두드리며 숨 쉬라고 말해 주세요. 10초 넘게 멈추면 바로 알려 주세요',1,'엄마, 숨 쉬어! … 네, 쉬세요.',{ drive:.01 }],['푹 주무시는 것이니 그대로 두세요',0,'네… 근데 입술이 파래요.',{ drive:-.04 }],['얼굴에 찬물을 부어 보세요',0,'물이 입으로 들어갔어요!',{ secret:.12 }]]],
  gap:['낮잠에서 깨지 않는다','다른 가족의 마약성 진통 패치를 파스로 알고 붙인 중독이었습니다.'] },
'EF-20':{ who:'요양보호사', near:'간호조무사', eta:240, kit:['air','iv','mon','warm'], fld:['tight'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다.','c|요양원인데요, 어르신이 어제부터 열이 나시는데 오늘은 대답을 안 하세요.','d|숨은 어떠세요?','c|빠르게 쉬세요. 색색거려요.','d|연세가 어떻게 되세요?','c|여든셋이세요. 점심도 못 드셨어요.'],
  q:[['base','c','평소에는 어떠셨어요?','','pmh'],['on','c','언제부터 대답이 없으셨어요?','','onset'],['alg','n','약 알레르기가 있으세요?','','allergy'],['meds','c','드시는 약이 있으세요?','','meds'],['uri','n','소변은 언제 보셨어요?','오늘은 아침에 조금 보신 게 전부예요.'],['iso','n','다른 어르신도 열이 나나요?','옆방 두 분이 기침을 하세요. 마스크는 쓰고 있어요.']],
  tell:[['chart',1,'간호 기록과 약 목록을 챙겨 두게 하기','기록지를 복사해 놨어요.',{ kn:['allergy','meds','onset'] },'말을 못 하는 환자는 기록이 대신 말합니다.'],['head',1,'머리를 조금 올리고 아무것도 먹이지 않게 하기','침대 머리 올렸어요. 물도 안 드릴게요.',{ secret:-.05, meet:1 },'의식이 흐리면 물도 폐로 넘어갑니다.'],['feed',0,'기운 내시게 죽을 먹이게 하기','삼키지 못하고 기침하세요.',{ lung:.07, secret:.2, e:['crit','의식이 흐린 환자에게 먹이게 함','폐렴이 더 심해질 수 있습니다.'] },'대답이 없는 환자에게는 먹이지 않습니다.'],['ice',0,'찬물 수건으로 온몸을 감싸게 하기','몸을 덜덜 떠세요.',{ vaso:.04, anx:.3 },'떨면 산소를 더 씁니다. 열보다 숨과 혈압이 급합니다.']],
  turn:['n','해열제를 한 번 더 드릴까요?',[['지금은 드리지 마세요. 숨과 대답을 계속 봐 주세요',1,'네, 안 드릴게요. 1분에 서른 번쯤 쉬세요.',{}],['네, 두 알 드리세요',0,'삼키지 못하고 입에 물고 계세요.',{ secret:.2 }],['열이 내리면 괜찮아질 테니 지켜보세요',0,'그런데 점점 더 축 늘어지세요…',{ late:30 }]]],
  gap:['열이 나고 기운이 없다','폐렴이 온몸으로 번진 패혈증이었습니다. 대답이 없고 숨이 빠르면 열보다 급합니다.'] }
};
// 들고 내릴 가방. 기본 구급 가방(혈압계, 산소포화도, 혈당계, 체온계, 거즈)은 늘 가지고 간다
const KIT = { mon:['모니터·제세동기','aed'], air:['기도·산소 가방','mask'], trauma:['외상 가방','tq'], iv:['정맥로·약물 가방','iv'], ob:['분만 세트','baby'], warm:['보온·냉각 용품','blanket'], chair:['의자형 들것·이송 시트','seat'] }, KITMAX = 4;
const KITOF = {}; Object.entries({ mon:'ecg ecg12 etco2 aed analyze', air:'suction opa npa o2 bvm sga ett vent', trauma:'tq tq2 pack legs_garment collar board binder splint dress amput seal', iv:'iv blood fluid dex oralglu ntg neb epipen epiamp epi amio nalox opioid txa needle diaz', ob:'ob_kit deliver neo_dry cord', warm:'warm cool' }).forEach(([k,L]) => L.split(' ').forEach(id => { KITOF[id] = k; }));
const WXN = { clear:['맑음',''], rain:['비','비가 와서 길이 미끄럽습니다'], snow:['눈','눈이 와서 천천히 달립니다'], fog:['안개','앞이 잘 보이지 않습니다'], heat:['폭염','바깥이 매우 덥습니다'] };
const wxOf = (id, seed, diff) => { const L = CALL[id] && CALL[id].wx || ['clear']; if (diff === 'easy' || L.length < 2) return L[0]; const x = mulberry((seed ^ 0x51ab3e7) >>> 0)(); return x < .55 ? L[0] : L[1 + Math.floor((x-.55)/.45*(L.length-1))] || L[0]; };
const kindOfCall = id => CALL[id] && CALL[id].line || '119';
/* --- 통화에서 한 일이 현장의 처음 모습을 바꾼다 --- */
const PREC = { vaso:[0,.8], edema:[0,.6], spasm:[0,.8], secret:[0,.6], lung:[0,.9], con:[0,.7], drive:[.12,1], otx:[0,.8], tptx:[0,.6], pump:[.4,1], pain:[0,10], anx:[0,5], lost:[0,2200], temp:[33,41.5], glu:[20,400] };
function preFx(fx, p){
  const c = p.c; Object.entries(fx||{}).forEach(([k,v]) => {
    if (PREC[k]) c[k] = clamp((c[k]||0) + v, PREC[k][0], PREC[k][1]);
    else if (k === 'bl') c.bleedExt *= v; else if (k === 'nf') { if (p.ar) p.ar.noflow = Math.max(20, p.ar.noflow + v); } else if (k === 'fb') { p.fbTry = Math.max(-2, (p.fbTry||0) + v); }
    else if (k === 'pos') p.posture = v; else if (k === 'neck') p.preNeck = 1; else if (k === 'fl') S.flags[v] = S.flags[v] || .01;
    else if (k === 'dev') { p.dev[v] = .01; if (v === 'aed') { p.clothed = false; if (p.ar) p.ar.aedAt = .01; } if (v === 'patchOff') { p.find.patch = p.find.patch || .01; } }
    else if (k === 'ox') p.dev.o2 = v ? { type:'mask', flow:8 } : null; else if (k === 'dcs' && p.dcs !== undefined) p.dcs = clamp(p.dcs + v, .1, .9);
    else if (k === 'baby' && S.pts[1] && S.pts[1].neo) S.pts[1].c.vig = clamp(.45 + v, .2, 1);
    else if (k === 'kn') v.forEach(q => preKnow(q, p)); else if (k === 'e') err(v[0], v[1], v[2], p);
  });
}
// 사례의 진술에서 신고자가 아는 말을 찾는다. 환자 본인이 걸었으면 환자의 말을 쓴다
function callSay(c, who, k){ const h = c.patients[c.focus||0].hist || {}, d = CALL[c.id], name = who === 'n' ? d.near : d.who, self = /환자 본인/.test(name), o = h.other && h.other.a || {}, m = h.me || {}; const x = self ? m[k] : o[k] || m[k]; return typeof x === 'string' ? x : '잘 모르겠어요.'; }
function preKnow(k, p, text, who){ const d = CALL[S.sc.id]; know(p, k, text || callSay(S.sc, 'c', k), `${/환자 본인/.test(who||d.who) ? '환자' : who||d.who}, 전화`, '부분 확인'); }
function applyPre(q){                            // q : 15c 의 통화 화면이 넘겨주는 기록
  const d = q && CALL[S.sc.id]; if (!d) return; const p = S.pts[S.sc.focus||0];
  S.pre = { on:1, ask:q.ask.slice(), told:q.told.slice(), turn:q.turn, kit:q.kit.length ? q.kit.slice() : ['mon','air'], got:{}, miss:[], late:0, wx:q.wx, tot:q.tot, meet:0 }; if (S.fld && q.wx) { S.fld.wx = q.wx; S.fld.ride = rideOf(siteOf(S.sc.id), q.wx); S.fld.heavy = S.diff === 'hard' && !!WETW[q.wx]; }
  const T = q.told.map(id => d.tell.find(t => t[0] === id)).filter(Boolean), R = q.turn >= 0 ? d.turn[2][q.turn] : null, has = d.tell.some(t => t[4].meet), fx = T.map(t => t[4]).concat(R ? [R[3]] : []);
  log('sys', `출동 중 ${d.who}${jong(d.who) ? '과' : '와'} 통화`);
  q.ask.forEach(id => { const x = d.q.find(z => z[0] === id); if (x && x[4]) preKnow(x[4], p, x[3] || callSay(S.sc, x[1], x[4]), x[1] === 'n' ? d.near : d.who); });
  T.forEach(t => log(t[1] ? 'act' : 'sys', `전화로 안내: ${t[2]}`, p)); if (R) log(R[1] ? 'act' : 'sys', `전화로 대답: ${R[0]}`, p);
  const keep = { lost:p.c.lost, temp:p.c.temp }; fx.forEach(f => preFx({ ...f, sp:undefined }, p)); keep.lost = p.c.lost; keep.temp = p.c.temp;
  if (!p.ar && !p.def.init) { for (let k = 0; k < 240; k++) physio(p, 1, true); Object.assign(p.c, keep); p.c.fatigue = 0; }
  fx.forEach(f => { if (f.sp && !p.ar) p.v.spo2 = clamp(p.v.spo2 + f.sp, 45, 100); });
  S.pre.meet = fx.some(f => f.meet) ? 1 : 0; S.pre.late = (has && !S.pre.meet ? 15 : 0) + fx.reduce((a,f) => a + (f.late||0), 0);
  if (S.pre.late) { log('sys', `환자에게 닿기까지 ${S.pre.late}초 더 걸림`); for (let t = 0; t < S.pre.late*2 && !S.over; t++) tick(.5); }
}
// 차에 두고 온 가방이 필요하면 한 번 다녀온다
function kitTrip(id, p){
  const k = KITOF[id], q = S.pre; if (!k || !q || !q.on || q.kit.includes(k) || q.got[k] || p.loaded || S.trans || S.arrived || S.depT) return 0;
  q.got[k] = S.t || .01; q.miss.push(k); log('sys', `${KIT[k][0]}${jong(KIT[k][0]) ? '을' : '를'} 가지러 차에 다녀옴`); UI.toast('info', '가방이 차에 있습니다', `${KIT[k][0]}${jong(KIT[k][0]) ? '을' : '를'} 가지러 다녀오느라 25초 더 걸립니다.`); return 25;
}
function preItems(S){                            // 채점 : 통화를 했을 때만 본다
  const q = S.pre, d = q && CALL[S.sc.id]; if (!q || !q.on || !d) return []; const bad = q.told.some(id => { const t = d.tell.find(x => x[0] === id); return t && !t[1]; }) || q.turn >= 0 && !d.turn[2][q.turn][1], need = d.kit.slice(0,2).filter(k => k !== 'chair');
  return [{ d:'소통', w:5, t:'전화로 안전하게 안내', why:'도착하기 전 신고자의 손이 첫 번째 처치입니다. 잘못된 안내는 환자를 더 나쁘게 만듭니다.', ok:!bad && q.told.length > 0 }, { d:'평가', w:4, t:'가는 동안 세 가지 이상 묻기', why:'병, 약, 알레르기를 미리 들으면 도착해서 바로 손을 쓸 수 있습니다.', ok:q.ask.length >= 3 }, { d:'시간', w:3, t:'필요한 가방을 빠뜨리지 않고 내리기', why:`이 신고에서 먼저 필요한 것은 ${need.map(k => KIT[k][0]).join(', ')}입니다.`, ok:!need.some(k => q.miss.includes(k)) }];
}

/* =====================================================================
   3-5b. 사건 21~32 의 전화와 현장 조건. 형식은 3d_call.js 와 같다
   바다, 공장, 산, 병원 간 이송은 119 가 아닌 곳에서 연락을 받기도 한다. 전화 안내 문장은 의사 검토 필요
   ===================================================================== */
Object.assign(PREC, { icp:[0,1], temp:[27,41.5] });
Object.assign(CALL, {
'EF-21':{ who:'편의점 주인', near:'지나가던 사람', eta:240, kit:['trauma','air','mon'], fld:['dark'], wx:['clear','rain'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|가게 뒤 계단 밑에 취한 사람이 누워 있어요. 욕을 막 해요.','d|다친 데는 없어 보이나요?','c|글쎄요, 어두워서 잘 모르겠어요. 술 냄새가 심해요.','d|불러 보면 대답은 하나요?','c|하긴 하는데 무슨 말인지 모르겠어요. 빨리 좀 데려가 주세요.'],
  q:[['fall','c','넘어지거나 떨어지는 걸 보셨나요?','','event'],['tal','c','처음 봤을 때도 말이 어눌했나요?','아니요, 처음엔 저랑 멀쩡히 얘기했어요. 20분쯤 지나니까 저래요.','onset'],['med','c','드시는 약을 아세요?','','meds'],['pmh','c','앓던 병을 아세요?','','pmh'],['in','c','어디로 들어가면 되나요?','먹자골목 끝 편의점 뒤예요. 차는 골목 입구까지만 들어와요.'],['bld','n','머리나 얼굴에 피가 보이나요?','어… 머리 뒤쪽이 젖어 있어요. 피 같아요.'],['ang','n','사람을 때리려고 하나요?','어깨를 건드리니까 팔을 휘둘렀어요. 가만두면 누워 있고요.']],
  tell:[['still',1,'일으키지 말고 누운 그대로 말만 걸게 하기','네, 안 건드릴게요. 아저씨, 곧 구급차 와요.',{ anx:-.4 },'계단에서 떨어졌을 수 있습니다. 목을 움직이지 않게 그대로 둡니다.'],['away',1,'술병을 치우고 골목 입구에서 맞이하게 하기','병은 치웠어요. 제가 골목 앞에 나가 있을게요.',{ meet:1 },'깨진 병은 환자와 대원을 모두 다치게 합니다.'],['sit',0,'일으켜 앉히고 물을 마시게 하기','앉히니까 목이 아프다고 소리를 질러요. 물도 다 흘렸어요.',{ neck:1, secret:.14, pain:1, e:['crit','떨어졌을 수 있는 환자를 일으켜 앉히게 함','목뼈를 다쳤을 수 있습니다. 의식이 흐린 사람이 물을 마시면 기도로 넘어갑니다.'] },'떨어진 사람은 움직이지 않고, 의식이 흐리면 먹이지 않습니다.'],['leave',0,'술이 깨게 그냥 두고 가게로 들어가게 하기','그럼 저는 들어갈게요. 장사해야 해서요.',{ late:20, icp:.02 },'혼자 두면 토하거나 숨이 멈춰도 아무도 모릅니다.']],
  turn:['c','이제 코를 골면서 자는데요. 안 오셔도 되지 않을까요?',[['코 고는 소리는 위험한 신호일 수 있어요. 옆에서 숨을 봐 주세요',1,'네? 네, 옆에 있을게요. 빨리 오세요.',{}],['자는 거면 깬 뒤에 돌려보내세요',0,'네, 그럼 그냥 둘게요.',{ late:30, icp:.03 }],['뺨을 세게 때려서 깨워 보세요',0,'때리니까 벌떡 일어나서 저를 밀쳤어요!',{ anx:1, icp:.03 }]]],
  gap:['술에 취해 길에 누워 있다','계단에서 떨어져 머리 안에 피가 고이고 있었습니다. 잠깐 멀쩡했다가 다시 처진 것이 가장 중요한 단서입니다.'] },
'EF-22':{ who:'환자 본인', near:'집주인', eta:270, kit:['mon','air'], fld:[], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|저 또 전화했는데요. 온몸이 쑤시고 콧물이 나요.','d|숨이 차거나 가슴이 아프지는 않으세요?','c|그건 아니고요. 열이 나는 것 같아요. 큰 병원에 가야겠어요.','d|혼자 걸으실 수 있으세요?','c|걷기는 걷죠. 근데 택시비가 없다니까요. 빨리 보내 주세요.'],
  q:[['sx','c','어디가 가장 불편하세요?','','sx'],['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드신 약이 있으세요?','','meds'],['alg','c','약 알레르기가 있으세요?','','allergy'],['stiff','c','목이 뻣뻣하거나 빛을 보면 힘드세요?','아니요, 목은 괜찮아요. 지금 휴대전화 보고 있는데요.'],['br','c','걸으면 숨이 차세요?','아니요. 아까 편의점도 다녀왔어요.'],['wk','n','요즘 자주 신고하셨나요?','이번 주만 네 번째예요. 혼자 사는데 요즘 일이 없다고 하더라고요.']],
  tell:[['wait',1,'문을 열어 두고 편하게 앉아 기다리게 하기','문 열어 놨어요. 빨리 와요.',{ meet:1, anx:-.2 },'문 앞에서 버리는 시간을 줄입니다.'],['list',1,'먹은 약 봉지를 꺼내 두게 하기','감기약 봉지 여기 있어요.',{ kn:['meds'] },'무슨 약을 언제 먹었는지 바로 알 수 있습니다.'],['scold',0,'이런 일로 또 전화하면 벌금이라고 말하기','뭐라고요? 내가 아프다는데! 이름이 뭐예요!',{ anx:1.4, e:['warn','신고자를 나무람','재 보기 전에는 아무도 응급이 아니라고 말할 수 없습니다. 화가 난 사람은 중요한 증상을 말하지 않습니다.'] },'전화로는 응급인지 아닌지 알 수 없습니다. 먼저 듣습니다.'],['pill',0,'감기약을 두 봉지 더 먹고 기다리게 하기','두 봉지 먹었어요. 속이 쓰린데요.',{ pain:.6, e:['warn','약을 더 먹게 함','종합감기약에는 해열진통제가 들어 있어 겹쳐 먹으면 간이 상할 수 있습니다.'] },'이미 먹은 약에 더 얹지 않습니다.']],
  turn:['c','아직도 안 왔어요? 내가 세금을 얼마나 내는데!',[['기다리시느라 힘드셨죠. 가고 있습니다. 숨은 편하세요?',1,'숨은 편해요. 알겠어요, 빨리 오세요.',{ anx:-.3 }],['급한 환자가 많으니 좀 조용히 기다리세요',0,'뭐? 지금 나한테 소리쳤어요?',{ anx:1 }],['그럼 그냥 택시 타고 가세요',0,'택시비 없다고 몇 번을 말해요!',{ anx:.8 }]]],
  gap:['이번 주에 네 번째로 신고한 사람이 온몸이 쑤신다고 한다','가벼운 감기였습니다. 응급이 아니라는 말은 재 보고 나서야 할 수 있습니다.'] },
'EF-23':{ who:'아내', near:'아래층 이웃', eta:210, kit:['air','chair','warm','iv'], fld:['tight','stairs'], wx:['clear','rain','snow'],
  talk:['d|119 상황실입니다. 무슨 일이세요?','c|남편이 화장실에 들어갔는데 대답이 없어요! 문도 안 열려요!','d|안에서 잠겨 있나요?','c|네, 잠갔나 봐요. 쿵 소리가 났어요!','d|문 너머로 무슨 소리가 들리나요?','c|가끔 끙끙거려요. 여보! 여보!'],
  q:[['lock','c','화장실 문은 어떻게 잠겨 있나요?','동그란 손잡이인데 안에 걸쇠도 따로 있어요. 밖에서는 안 열려요.'],['on','c','언제 들어가셨나요?','','onset'],['pmh','c','앓는 병이 있으세요?','','pmh'],['meds','c','드시는 약이 있으세요?','','meds'],['st','c','어제오늘 달라진 점이 있었나요?','','sx'],['alg','c','약 알레르기가 있으세요?','','allergy'],['in','n','몇 층이고 승강기가 있나요?','4층인데 승강기가 없어요. 계단이 좁고 꺾여 있어요.']],
  tell:[['rescue',1,'문을 여는 119구조대를 지금 함께 보내기','구조대요? 네, 그분들도 빨리 좀 보내 주세요!',{ fl:'rescue' },'잠긴 문은 도착해서 부르면 늦습니다. 전화를 받을 때 먼저 부릅니다.','lock'],['talk',1,'문을 흔들지 말고 계속 말을 걸게 하기','여보, 들려요? 곧 온대요. 조금만 버텨요.',{ anx:-.3 },'문 뒤에 쓰러져 있을 수 있습니다. 대답하는 소리로 의식을 확인합니다.'],['meet',1,'아래층 이웃에게 건물 입구에서 맞이하게 하기','3층 아저씨가 내려가셨어요.',{ meet:1 },'공동현관과 계단에서 버리는 시간을 줄입니다.'],['kick',0,'문을 발로 차서라도 열게 하기','조금 열리다가 뭐에 걸렸어요. 안에서 아이고, 하고 소리를 질러요!',{ pain:1.5, icp:.04, e:['crit','문을 차서 열게 함','문 바로 뒤에 쓰러져 있던 환자가 문에 맞았습니다.'] },'문 뒤에 환자가 있으면 문이 흉기가 됩니다.'],['water',0,'문이 열리면 물부터 마시게 하기','네, 물 떠 놓을게요.',{ e:['warn','피를 토할 수 있는 환자에게 물을 먹이게 함','속에서 피가 나는 환자가 물을 마시면 토해서 기도로 넘어갑니다. 내시경도 늦어집니다.'] },'까닭을 알기 전에는 아무것도 먹이지 않습니다.']],
  turn:['c','이제 아무 소리도 안 나요! 어떡해요!',[['문틈으로 보이는 것을 말해 주세요. 거의 다 왔습니다',1,'바닥에… 검붉은 게 보여요. 피 같아요!',{}],['잠드셨을 수 있으니 기다려 보세요',0,'이 상황에 잠이 온다고요? 문을 막 흔들었어요!',{ pain:.8 }],['바깥 창문으로 넘어가 보세요',0,'창문이 너무 작아요. 의자에서 떨어질 뻔했어요!',{ late:15 }]]],
  gap:['화장실에서 쓰러져 대답이 없다','간 질환 때문에 생긴 위장관 출혈로 이미 많은 피를 잃은 상태였습니다. 어제의 검은 변이 먼저 온 신호입니다.'] },
'EF-24':{ line:'해양경찰 상황실', who:'어선 선장', near:'함께 탄 선원', eta:300, kit:['warm','mon','air','iv'], fld:['dark','cold','sea'], wx:['clear','rain'], veh:'boat_side', road:'sea',
  talk:['d|해양경찰 상황실입니다. 위치와 상황을 말씀해 주십시오.','c|선원 한 명이 그물을 올리다 바다에 빠졌습니다! 방금 불빛에 보였습니다!','d|빠진 지 얼마나 됐습니까?','c|1시간 반쯤 됐습니다. 구명튜브를 던져서 붙잡고 있는데, 파도가 높아서 끌어 올리지를 못합니다!','d|대답은 합니까?','c|대답이 느립니다. 이상하게 떨지도 않습니다.'],
  q:[['shake','n','떨고 있습니까?','','sx'],['how','n','어떻게 빠졌습니까?','','event'],['pmh','n','앓는 병이 있습니까?','','pmh'],['last','n','술이나 음식을 먹었습니까?','','last'],['life','c','구명조끼를 입었습니까?','입었습니다. 물이 가득 찼습니다.'],['tmp','c','바닷물 온도가 얼마입니까?','온도계에 8도라고 나옵니다.'],['wave','c','파도는 어떻습니까?','2 m쯤 됩니다. 배를 옆에 대면 많이 흔들릴 겁니다.']],
  tell:[['still',1,'헤엄치지 말고 구명튜브에 기대 가만히 있게 하기','가만히 있으라고 소리쳤습니다. 고개를 끄덕입니다.',{ temp:.2 },'헤엄치면 따뜻한 피가 팔다리로 나가 더 빨리 식습니다.'],['light',1,'불빛으로 계속 비추며 자리를 지키게 하기','계속 비추고 있습니다. 눈을 떼지 않겠습니다.',{ meet:1 },'밤바다에서는 한 번 놓치면 다시 찾기 어렵습니다.'],['swim',0,'배까지 헤엄쳐 오게 하기','몇 번 젓더니 고개가 물에 잠깁니다!',{ temp:-.6, lung:.08, con:.05, e:['crit','저체온 환자를 헤엄치게 함','힘을 쓰면 더 빨리 식고, 근육이 굳어 가라앉습니다.'] },'차갑게 식은 사람은 헤엄칠 수 없습니다.'],['soju',0,'올라오면 소주를 한 잔 마시게 하기','소주는 있습니다. 준비해 놓겠습니다.',{ e:['warn','저체온 환자에게 술을 권함','술은 피부의 혈관을 넓혀 몸속 열을 더 빼앗습니다.'] },'술은 몸을 따뜻하게 하지 않습니다.']],
  turn:['c','이제 안 춥답니다! 괜찮아지는 거 아닙니까?',[['떨림이 멈춘 것은 더 위험해진 신호입니다. 눈을 떼지 마십시오',1,'알겠습니다. 계속 말을 걸겠습니다.',{}],['다행입니다. 선원들은 들어가 몸을 녹이십시오',0,'네… 어? 방금까지 보였는데 안 보입니다!',{ late:40, temp:-.3 }],['그러면 사다리로 올라오게 하십시오',0,'잡았다가 손이 풀려서 다시 빠졌습니다!',{ temp:-.4, lung:.06 }]]],
  gap:['바다에 빠졌다가 찾았고 떨지 않는다','체온이 31도 가까이 떨어진 깊은 저체온이었습니다. 떨림이 멈춘 것은 좋아진 것이 아닙니다.'] },
'EF-25':{ line:'해양경찰 상황실', who:'선장', near:'젊은 선원', eta:270, kit:['trauma','warm','air','iv'], fld:['sea','noise'], wx:['clear','rain','fog'], veh:'boat_side', road:'sea',
  talk:['d|해양경찰 상황실입니다.','c|선원 팔이 그물 감는 기계에 말려 들어갔어! 피가 막 나!','d|지금 기계는 멈췄습니까?','c|멈췄다가 또 돌아. 사람은 빼냈는데 손이… 손이 떨어졌어.','d|환자는 대답합니까?','c|소리를 질러. 빨리 좀 와!'],
  q:[['bl','c','피가 얼마나 납니까?','수건이 금방 다 젖었어. 뿜듯이 나와.'],['hand','c','떨어진 손은 찾았습니까?','찾았어. 여기 상자 위에 있어.'],['on','c','얼마나 됐습니까?','','onset'],['pmh','c','앓는 병이 있습니까?','','pmh'],['meds','c','먹는 약이 있습니까?','','meds'],['alg','c','약 알레르기가 있습니까?','','allergy'],['deck','n','갑판은 어떻습니까?','피랑 비늘 때문에 미끄러워요. 배가 계속 흔들리고요.']],
  tell:[['press',1,'마른 수건을 대고 두 손으로 힘껏 누르게 하기','온몸으로 누르고 있어! 조금 덜 나와.',{ bl:.72, lost:-190 },'도착 전에 눌러 준 시간만큼 피를 아낍니다.'],['power',1,'엔진과 기계 전원을 내리고 한 사람이 지키게 하기','내렸어. 막내가 전원 앞에 서 있어.',{ meet:1 },'다시 돌기 시작한 기계가 두 번째 사고를 만듭니다.'],['wrap',1,'손을 젖은 천에 싸고 봉지에 넣어 얼음물 위에 두게 하기','젖은 수건에 싸서 봉지에 넣었어. 얼음에는 안 닿게 했어.',{ dev:'amp' },'마르지도 얼지도 않게 해야 다시 붙일 수 있습니다.','hand'],['ice',0,'손을 생선 얼음 속에 그대로 묻어 두게 하기','얼음에 파묻었어. 차갑게 있어야 하는 거지?',{ e:['warn','절단 부위를 얼음에 바로 담금','얼음에 직접 닿으면 조직이 얼어 다시 붙이기 어려워집니다.'] },'얼음에 직접 닿으면 조직이 상합니다.','hand'],['walk',0,'선실까지 걸어가게 하기','두 걸음 걷다가 주저앉았어! 피가 다시 뿜어!',{ lost:170, e:['warn','피를 많이 흘린 환자를 걷게 함','서면 머리로 가는 피가 모자라 쓰러지고 출혈도 늘어납니다.'] },'눕힌 채로 누르는 것이 먼저입니다.']],
  turn:['n','기계에 장갑이 끼어 있는데, 거꾸로 돌려서 빼도 됩니까?',[['절대 돌리지 마십시오. 전원을 내린 채로 두십시오',1,'네, 손대지 않겠습니다.',{}],['천천히 거꾸로 돌려 보십시오',0,'돌리다가 줄이 튀어서 저도 맞을 뻔했습니다!',{ e:['crit','사고 난 기계를 다시 돌리게 함','되감기는 줄이 다른 사람까지 다치게 합니다.'] }],['장갑은 잘라서 바다에 버리십시오',0,'네, 버렸습니다… 안에 뭐가 남아 있었던 것 같은데요.',{ e:['warn','절단된 조직을 확인하지 않고 버리게 함','작은 조각도 치료에 쓸 수 있어 모두 모아 보냅니다.'] }]]],
  gap:['팔이 기계에 말려 들어가 피가 난다','손목 위가 절단되어 동맥에서 피가 뿜고 있었습니다. 기계를 완전히 멈추는 일이 첫 번째 처치입니다.'] },
'EF-26':{ line:'해양경찰 상황실', who:'잠수 강사', near:'함께 잠수한 사람', eta:300, kit:['air','warm','mon','iv'], fld:['sea'], wx:['clear'], veh:'boat_side', road:'sea',
  talk:['d|해양경찰 상황실입니다.','c|다이빙 배인데요, 한 분이 물에서 나온 뒤에 어깨가 너무 쑤신대요.','d|얼마나 깊이 들어갔습니까?','c|30 m 조금 넘게요. 공기가 떨어져서 급하게 올라왔어요.','d|의식은 있습니까?','c|네, 말은 해요. 그런데 다리가 저리다고 일어나지를 못해요.'],
  q:[['up','c','올라오면서 중간에 쉬었습니까?','못 쉬었어요. 2분도 안 걸려서 올라왔어요. 오늘 네 번째 잠수예요.','event'],['on','c','언제부터 아팠습니까?','','onset'],['o2','c','배에 산소가 있습니까?','비상용 산소통이 하나 있어요. 마스크도 있고요.'],['meds','c','먹은 약이 있습니까?','','meds'],['pmh','c','앓는 병이 있습니까?','','pmh'],['alg','c','약 알레르기가 있습니까?','','allergy'],['oth','n','같이 올라온 분은 괜찮으십니까?','저는 천천히 올라와서 괜찮아요. 언니가 걱정이에요.']],
  tell:[['ox',1,'배에 있는 산소를 가장 세게 틀어 마시게 하기','마스크 씌웠어요. 끝까지 돌렸어요.',{ ox:1, dcs:-.05 },'진한 산소를 마실수록 몸속 질소가 빨리 빠져나갑니다. 도착 전부터 시작합니다.','o2'],['lay',1,'앉히지 말고 평평하게 눕히게 하기','돗자리 깔고 눕혔어요.',{ pos:'supine' },'누워 있으면 뇌와 척수로 피가 잘 갑니다.'],['log',1,'잠수 컴퓨터를 챙기고 배를 항구 쪽으로 돌리게 하기','컴퓨터 챙겼어요. 배도 돌렸어요.',{ meet:1 },'깊이와 시간이 적힌 기록이 치료를 정합니다.'],['down',0,'얕은 곳으로 다시 들어갔다 나오게 하기','장비를 메려고 하는데 다리에 힘이 풀려요!',{ dcs:.08, anx:.6, e:['crit','환자를 다시 잠수시키려 함','다리에 힘이 빠진 사람이 물속에서 의식을 잃으면 숨집니다.'] },'훈련받은 팀과 장비 없이 물속으로 되돌려 보내지 않습니다.'],['rub',0,'아픈 어깨를 세게 주무르게 하기','주무르니까 더 아프대요.',{ pain:2 },'근육이 뭉친 것이 아닙니다. 주물러도 질소 방울은 사라지지 않습니다.']],
  turn:['n','산소포화도를 재니까 99예요. 산소는 안 마셔도 되는 거죠?',[['숫자가 정상이어도 산소를 계속 마시게 하세요',1,'네, 떼지 않을게요.',{}],['99면 마시지 않아도 됩니다',0,'안 마시니까 다리가 더 저리대요.',{ ox:0, dcs:.06 }],['일어나서 다리를 풀어 보게 하세요',0,'일어서다가 주저앉았어요!',{ dcs:.04, pain:.6, pos:'sit' }]]],
  gap:['어깨가 쑤시고 다리가 저리다','급하게 올라와 몸속에 질소 방울이 생긴 감압병이었습니다. 산소포화도가 정상이어도 산소가 치료입니다.'] },
'EF-27':{ line:'의무실 비상전화', dn:'의무실', who:'작업반장', near:'탱크 옆 작업자', eta:130, kit:['air','mon','iv','warm'], fld:['gas'], wx:['clear','rain'], with:['사내 구조팀','119구조대'],
  talk:['d|의무실입니다. 무슨 일이세요?','c|저장탱크 안에 사람이 쓰러졌어요! 구하러 들어간 사람도 이상해요!','d|안에 몇 명이 있습니까?','c|두 명이요. 한 명은 대답이 없고, 한 명은 입구를 붙잡고 있어요!','d|아무도 더 들어가지 않게 하세요.','c|저라도 들어가서 꺼내야 하는 거 아니에요?'],
  q:[['gas','c','들어가기 전에 가스를 쟀나요?','…안 쟀어요. 어제 쟀으니까 괜찮을 줄 알았어요.'],['what','c','탱크에 무엇이 들어 있었나요?','물이요. 비우고 한 달 동안 닫아 놨어요. 안쪽에 녹이 많이 슬었고요.'],['on','c','쓰러진 지 얼마나 됐나요?','','onset'],['pmh','c','앓던 병이 있나요?','','pmh'],['meds','c','먹는 약이 있나요?','','meds'],['scba','n','공기호흡기가 있나요?','소방 창고에 두 개 있어요. 구조팀이 메고 오는 중이에요.'],['smell','n','이상한 냄새가 나나요?','아무 냄새도 안 나요. 그래서 괜찮은 줄 알았어요.']],
  tell:[['out',1,'아무도 들어가지 말고 모두 물러서게 하기','다 물러섰어요. 제가 입구를 막고 있을게요.',{ meet:1 },'막힌 곳에서는 구하러 들어간 사람이 함께 숨지는 일이 되풀이됩니다.'],['fan',1,'송풍기로 바깥 공기를 계속 불어 넣게 하기','송풍기 돌렸어요. 관을 바닥까지 넣었어요.',{ sp:4, con:-.04 },'안에 있는 사람이 숨 쉴 공기를 넣어 줍니다.'],['wet',0,'젖은 수건으로 입을 막고 들어가 끌어내게 하기','한 명이 들어갔다가 비틀거리면서 나왔어요!',{ late:20, e:['crit','공기 공급 장비 없이 들어가게 함','젖은 수건은 산소를 만들어 주지 않습니다. 쓰러진 사람이 셋이 될 뻔했습니다.'] },'산소가 모자란 공기는 수건으로 걸러지지 않습니다.'],['oxy',0,'용접용 산소를 탱크 안에 틀어 넣게 하기','산소를 넣고 있어요. 불꽃 튀는 기계는 옆에 있는데요….',{ late:15, e:['crit','막힌 곳에 산소를 불어 넣게 함','산소가 많아지면 작은 불꽃에도 크게 타오릅니다. 바깥 공기를 넣습니다.'] },'산소가 아니라 바깥 공기를 넣습니다.']],
  turn:['n','줄을 내려 주면 쓰러진 분이 잡고 올라올 수 있지 않을까요?',[['의식이 없으면 잡을 수 없어요. 공기호흡기를 멘 구조팀을 기다리세요',1,'네, 구조팀이 방금 왔어요!',{}],['허리에 줄을 묶고 한 명이 내려가세요',0,'내려가던 사람이 어지럽다고 해서 끌어 올렸어요!',{ late:20, e:['crit','공기 공급 장비 없이 들어가게 함','줄을 묶어도 숨 쉴 산소가 없으면 몇 번 숨 쉬는 사이에 쓰러집니다.'] }],['사다리를 내려 주세요',0,'사다리가 쓰러진 분 바로 옆에 떨어졌어요!',{ late:10 }]]],
  gap:['한 사람이 탱크 안에 쓰러졌고 한 사람은 비틀거린다','오래 닫아 둔 탱크 안에서 쇠가 녹슬며 산소를 써 버렸습니다. 산소가 모자란 공기는 냄새도 색도 없습니다.'] },
'EF-28':{ line:'의무실 비상전화', dn:'의무실', who:'동료 작업자', near:'전기실 담당자', eta:115, kit:['mon','air','trauma'], fld:['elec'], wx:['clear','rain'],
  talk:['d|의무실입니다.','c|전기실에서 사람이 감전됐어요! 펑 하고 쓰러졌어요!','d|지금 전기는 끊겼습니까?','c|모르겠어요! 손이 아직 배전반 쪽에 있어요!','d|환자에게 손대지 마세요. 숨은 쉽니까?','c|안 움직여요! 숨도 안 쉬는 것 같아요!'],
  q:[['how','c','어떻게 된 일인가요?','','event'],['on','c','쓰러진 지 얼마나 됐나요?','','onset'],['pmh','c','앓던 병이 있나요?','','pmh'],['meds','c','먹는 약이 있나요?','','meds'],['aed','c','가까운 곳에 자동심장충격기가 있나요?','사무실 앞 복도에 하나 있어요!'],['volt','n','몇 볼트인가요?','380볼트입니다. 잠금장치는 안 걸려 있었어요.'],['pow','n','전원을 내릴 수 있나요?','지금 내리러 갑니다. 1분이면 됩니다.']],
  tell:[['off',1,'전원을 내리고 확인할 때까지 아무도 만지지 못하게 하기','담당자가 뛰어갔어요! 제가 문 앞을 막고 있을게요.',{ meet:1 },'전기가 흐르는 환자를 만지면 함께 감전됩니다.'],['aed',1,'자동심장충격기를 전기실 문 앞에 가져다 두게 하기','가져왔어요! 문 앞에 있어요.',{ fl:'aedNear' },'충격은 빠를수록 좋습니다. 전기가 끊기면 바로 쓸 수 있습니다.','aed'],['pull',0,'고무장갑을 끼고 환자를 끌어내게 하기','잡으려는데 팔이 찌릿해서 놓쳤어요!',{ late:15, e:['crit','전기가 끊기기 전에 환자를 만지게 함','보통 고무장갑은 전기를 막지 못합니다. 두 번째 감전이 일어날 뻔했습니다.'] },'전기용이 아닌 장갑은 전기를 막지 못합니다.'],['water',0,'연기가 나는 배전반에 물을 뿌리게 하기','물을 뿌리니까 불꽃이 더 튀어요!',{ late:15, e:['crit','전기 설비에 물을 뿌리게 함','물은 전기를 통하게 합니다. 전원을 내린 뒤 전기 화재용 소화기를 씁니다.'] },'전기 불에는 물을 쓰지 않습니다.']],
  turn:['n','주 전원은 내렸는데 검전기를 못 찾겠어요. 그냥 만져도 될까요?',[['확인하기 전에는 만지지 마세요. 검전기를 먼저 찾아 주세요',1,'네, 옆방에서 가져오겠습니다.',{}],['전원을 내렸으면 괜찮습니다. 끌어내세요',0,'다른 선이 살아 있었어요! 손이 튕겼어요!',{ late:20, e:['crit','확인하지 않고 만지게 함','전원이 여러 곳에서 들어오기도 합니다. 검전기로 확인한 뒤에 만집니다.'] }],['나무 막대로 살짝 건드려 보세요',0,'막대가 젖어 있었나 봐요. 찌릿했어요!',{ late:10, e:['warn','확인하지 않고 만지게 함','젖은 나무는 전기가 통합니다.'] }]]],
  gap:['감전으로 쓰러져 반응이 없다','전기가 심장의 박자를 흐트러뜨려 심실세동이 온 상태였습니다. 전기를 끊어야 압박도 충격도 시작할 수 있습니다.'] },
'EF-29':{ line:'의무실 비상전화', dn:'의무실', who:'작업반장', near:'크레인 기사', eta:180, kit:['mon','iv','air','trauma'], fld:['noise'], wx:['clear','rain'], with:['119구조대'],
  talk:['d|의무실입니다.','c|사람이 철판에 깔렸어요! 두 다리가 다 깔렸어요!','d|의식은 있나요?','c|네, 말은 해요. 그런데 다리에 감각이 없대요.','d|언제 깔렸는지 아시나요?','c|방금 발견했어요. 혼자 일하고 있어서 언제부터인지 모르겠어요.'],
  q:[['when','c','마지막으로 본 때가 언제인가요?','','onset'],['pmh','c','앓는 병이 있나요?','','pmh'],['meds','c','먹는 약이 있나요?','','meds'],['alg','c','약 알레르기가 있나요?','','allergy'],['bl','c','피가 많이 나나요?','밖으로는 별로 안 나요. 드러난 살이 하얘요.'],['wt','n','철판이 얼마나 무거운가요?','3톤짜리예요. 크레인으로 바로 들 수 있어요.'],['hang','n','위에 매달린 것이 있나요?','다른 철판이 하나 걸려 있어요. 내리려면 시간이 좀 걸려요.']],
  tell:[['wait',1,'들어 올리지 말고 그대로 두고 말을 걸게 하기','네, 안 들게요. 조금만 참아요!',{ anx:-.5 },'오래 눌린 다리를 갑자기 빼내면 심장이 멈출 수 있습니다.'],['gate',1,'크레인을 세우고 정문에서 구조대를 안내하게 하기','크레인 세웠어요. 신호수가 정문으로 갔어요.',{ meet:1 },'넓은 공장에서는 길 안내가 몇 분을 줄입니다.'],['lift',0,'크레인으로 철판을 바로 들어 올리게 하기','조금 들었는데 비명을 질러서 다시 내려놨어요!',{ pain:1.5, lost:80, e:['crit','준비 없이 들어 올리게 함','오래 눌린 근육에 쌓인 칼륨이 한꺼번에 심장으로 갑니다. 수액과 심전도를 준비한 뒤에 들어 올립니다.'] },'눌린 시간을 모르면 들어 올리지 않습니다.'],['water',0,'물을 많이 마시게 하기','두 컵 마셨어요. 속이 울렁거린대요.',{ secret:.1, e:['warn','수술이 필요할 수 있는 환자에게 물을 먹이게 함','토하면 기도로 넘어가고 마취도 위험해집니다. 물은 정맥으로 넣습니다.'] },'입으로 먹이지 않습니다. 정맥으로 넣습니다.']],
  turn:['n','2분이면 들 수 있는데 왜 기다려야 합니까?',[['바로 빼면 심장이 멈출 수 있습니다. 준비하고 함께 들겠습니다',1,'아… 알겠습니다. 받침목부터 대 놓겠습니다.',{}],['그럼 아주 천천히 들어 보세요',0,'들리니까 다리가 뜨겁다고 소리를 질러서 멈췄습니다!',{ lost:90, pain:1, e:['crit','준비 없이 들어 올리게 함','천천히 들어도 막혀 있던 피가 한꺼번에 돕니다.'] }],['팔을 잡고 당겨 빼 보세요',0,'비명을 질러서 멈췄습니다!',{ pain:2, lost:60 }]]],
  gap:['두 다리가 철판에 깔렸고 언제부터인지 모른다','한 시간 넘게 눌려 있었습니다. 눌린 근육에서 나온 칼륨이 심장을 멈출 수 있어, 빼내기 전의 준비가 치료입니다.'] },
'EF-30':{ who:'함께 온 친구', near:'지나가던 등산객', eta:420, kit:['trauma','warm','air','iv'], fld:['slope','cold'], wx:['clear','fog'], with:['산악구조대'], road:'hill',
  talk:['d|119 상황실입니다.','c|친구가 산에서 굴러떨어졌어요! 등산로 아래로요!','d|위치를 아시겠어요? 표지판이 보이나요?','c|정상 1.2 km라고 적힌 표지가 있어요. 친구는 5 m쯤 아래에 있어요.','d|친구분이 대답하시나요?','c|네, 다리가 너무 아프대요. 춥다고 막 떨어요.'],
  q:[['how','c','어떻게 떨어지셨나요?','','event'],['alg','c','약 알레르기가 있나요?','','allergy'],['pmh','c','앓는 병이 있나요?','','pmh'],['meds','c','먹는 약이 있나요?','','meds'],['head','c','머리를 부딪히셨나요?','배낭을 메고 굴러서 머리는 괜찮은 것 같대요. 이마가 조금 긁혔어요.'],['cov','n','덮어 줄 것이 있나요?','저한테 비상용 은박 담요가 하나 있어요.'],['wind','n','거기 날씨는 어떤가요?','바람이 점점 세져요. 해도 넘어가고 있어요.']],
  tell:[['stay',1,'내려가지 말고 등산로에서 위치를 알리게 하기','네, 안 내려갈게요. 호루라기 불고 있어요.',{ meet:1 },'구하러 내려가다 함께 떨어지는 일이 많습니다.'],['foil',1,'은박 담요와 겉옷을 던져 주어 두르게 하기','던져 줬어요. 몸에 둘렀대요.',{ temp:.3 },'산에서는 땀이 식으면서 체온이 빨리 떨어집니다.','cov'],['climb',0,'친구가 내려가서 부축해 올라오게 하기','내려가다가 돌이 굴러서 친구가 맞았어요!',{ pain:1, lost:60, late:20, e:['crit','신고자를 비탈로 내려가게 함','다친 사람이 둘이 될 수 있습니다. 줄을 건 구조대원만 내려갑니다.'] },'비탈에는 줄을 건 사람만 내려갑니다.'],['pull',0,'휜 다리를 곧게 펴게 하기','비명을 질러요! 더 부었어요!',{ pain:1.5, lost:80, e:['warn','부러진 다리를 펴게 함','날카로운 뼈끝이 혈관과 신경을 다치게 합니다.'] },'부러진 다리는 그대로 두고 고정합니다.']],
  turn:['c','친구가 추워서 못 견디겠대요. 걸어 보겠다고 일어나려고 해요!',[['누운 그대로 있게 해 주세요. 허리도 다쳤을 수 있어요',1,'가만히 있으래! 응, 안 움직인대요.',{}],['걸으면 따뜻해지니 조금 걸어 보게 하세요',0,'일어서다가 주저앉았어요! 더 미끄러졌어요!',{ pain:1.5, lost:90, neck:1 }],['가지고 있는 술을 조금 마시게 하세요',0,'마시고 토했어요. 더 춥대요.',{ temp:-.2, secret:.12 }]]],
  gap:['등산로에서 떨어져 다리를 못 움직인다','정강이가 부러지고 등뼈까지 아팠습니다. 피를 잃으면서 몸도 식어 가고 있었습니다.'] },
'EF-31':{ who:'아버지', near:'물놀이장 안전요원', eta:170, kit:['air','mon','warm'], fld:['rough'], wx:['clear'], with:['수난구조대'], road:'hill',
  talk:['d|119 상황실입니다.','c|우리 애가 물에 빠졌어요! 숨을 안 쉬어요!','d|아이가 몇 살이에요? 지금 물 밖에 있나요?','c|아홉 살이요! 방금 꺼냈어요! 입술이 파래요!','d|반응이 없고 숨을 안 쉬면 바로 심폐소생술을 해야 합니다.','c|배를 눌러서 물부터 빼야 하는 거 아니에요?'],
  q:[['time','c','물속에 얼마나 있었나요?','','onset'],['how','c','어떻게 빠졌나요? 바위에 부딪혔나요?','','event'],['pmh','c','앓던 병이 있나요?','','pmh'],['alg','c','알레르기가 있나요?','','allergy'],['aed','n','자동심장충격기가 있나요?','매표소에 있어요. 제가 뛰어갈게요!'],['dry','n','마른 수건이나 돗자리가 있나요?','둘 다 많아요. 바로 옆에 깔아 둘게요.'],['in','n','차는 어디까지 들어오나요?','주차장까지요. 거기서 자갈밭을 걸어 들어와야 해요.']],
  tell:[['breath',1,'숨을 두 번 불어 넣고 30번 누르기를 되풀이하게 하기','코 막고 두 번 불었어요. 이제 누르고 있어요!',{ nf:-45 },'물에 빠진 사람은 산소가 떨어져 심장이 멈춥니다. 숨을 불어 넣는 일이 압박만큼 급합니다.'],['aed',1,'물기를 닦고 자동심장충격기를 붙이게 하기','닦고 붙였어요! 충격이 필요 없대요. 계속 누를게요!',{ dev:'aed' },'젖은 가슴에는 패드가 붙지 않습니다. 닦고 붙입니다.','aed'],['meet',1,'매표소 직원에게 주차장에서 맞이하게 하기','직원이 주차장으로 뛰어갔어요!',{ meet:1 },'계곡에서는 입구를 찾다가 시간을 잃기 쉽습니다.'],['belly',0,'배를 눌러 물을 빼게 하기','눌렀더니 토했어요! 입안에 가득해요!',{ secret:.24, nf:30, e:['crit','배를 눌러 물을 빼게 함','위에 있던 것이 올라와 기도를 막고, 그동안 숨도 압박도 멈춥니다.'] },'배를 누르면 토한 것이 폐로 들어갑니다.'],['flip',0,'거꾸로 들고 등을 두드리게 하기','물이 조금 나왔는데 숨은 안 쉬어요!',{ nf:35, e:['warn','거꾸로 들고 두드리게 함','폐에 들어간 물은 거꾸로 들어도 나오지 않습니다. 숨과 압박만 늦어집니다.'] },'물을 빼는 것보다 숨을 넣는 것이 먼저입니다.']],
  turn:['c','입에서 거품이 계속 나와요. 닦아 내야 하나요?',[['거품은 두고 계속 불어 넣고 눌러 주세요',1,'네, 계속하고 있어요!',{ nf:-10 }],['거품이 안 나올 때까지 닦으세요',0,'닦아도 계속 나와요. 그동안 숨을 못 넣었어요.',{ nf:30 }],['고개를 숙여서 거품을 다 빼세요',0,'숙이니까 더 나와요!',{ nf:25 }]]],
  gap:['물에 빠져 숨을 쉬지 않는다','숨이 먼저 막혀 심장까지 멈춘 상태였습니다. 그래서 숨을 불어 넣는 일이 압박만큼 급합니다.'] },
'EF-32':{ line:'이송 상황실', dn:'이송 상황실', who:'중환자실 간호사', near:'환자의 딸', eta:240, kit:['mon','air','iv'], fld:[], wx:['clear','rain'], veh:'van_icu',
  talk:['d|이송 상황실입니다. 어떤 환자를 옮기시나요?','c|폐렴으로 인공호흡기를 달고 계신 63세 여자분이에요. 한빛대학병원 중환자실로 가셔야 해요.','d|지금 들어가는 약이 있나요?','c|승압제랑 재우는 약이요. 승압제는 잠깐만 끊겨도 혈압이 떨어져요.','d|받는 병원과 이야기는 끝났나요?','c|네, 의사 선생님끼리 통화해서 자리를 잡아 두었어요.'],
  q:[['alg','c','약 알레르기가 있나요?','','allergy'],['meds','c','어떤 약이 들어가고 있나요?','','meds'],['pmh','c','앓던 병이 있나요?','','pmh'],['sx','c','가래는 많은 편인가요?','','sx'],['tube','c','튜브는 얼마나 들어가 있나요?','입술에서 21 cm예요. 아침에 사진으로 확인했어요.'],['far','c','주입기 배터리는 넉넉한가요?','절반쯤 남았어요. 이송용 예비 배터리를 챙겨 오시면 좋겠어요.'],['fam','n','저희가 더 알아야 할 것이 있나요?','어머니가 주무시는 것 같아도 목소리는 들으실 거예요. 말을 걸어 주세요.']],
  tell:[['suc',1,'떠나기 직전에 가래를 한 번 더 빼 달라고 하기','네, 지금 해 둘게요.',{ secret:-.05 },'흔들리는 차에서 막히면 고치기 어렵습니다.'],['lift',1,'승강기를 잡아 두고 중환자실 앞에서 만나자고 하기','승강기 잡아 둘게요. 문 앞에 나가 있겠습니다.',{ meet:1 },'기계를 여러 개 단 환자는 기다리는 시간도 위험합니다.'],['stop',0,'옮기기 쉽게 승압제를 잠깐 멈춰 두게 하기','멈췄더니 혈압이 뚝 떨어졌어요! 다시 켰어요!',{ vaso:.2, e:['crit','승압제를 멈추게 함','승압제가 끊기면 몇 분 안에 혈압이 무너집니다.'] },'승압제는 옮기는 동안에도 끊지 않습니다.'],['mask',0,'인공호흡기를 떼고 산소마스크로 바꿔 두게 하기','떼자마자 산소가 떨어져서 다시 연결했어요!',{ sp:-7, e:['crit','인공호흡기를 떼게 함','스스로 쉬는 힘이 약해 산소가 바로 떨어집니다.'] },'숨을 대신하는 기계는 옮기는 동안에도 필요합니다.']],
  turn:['c','혈압이 조금 낮은데, 그래도 바로 출발하실 건가요?',[['도착해서 함께 확인하고, 안정되면 출발하겠습니다',1,'네, 의사 선생님께도 말씀드릴게요.',{}],['일단 빨리 싣고 가면서 보겠습니다',0,'네… 그럼 서둘러 줄을 정리할게요.',{ vaso:.06 }],['혈압이 낮으면 이송은 할 수 없습니다',0,'여기서는 더 할 수 있는 치료가 없어요….',{ late:20 }]]],
  gap:['폐렴으로 인공호흡기를 단 환자를 옮긴다','약과 기계가 혈압과 숨을 대신하고 있었습니다. 줄 하나, 배터리 하나가 빠지면 몇 분 안에 위험해집니다.'] }
});
/* 나가는 길과 타고 갈 것. ride 가 함수이면 날씨에 따라 달라진다 */
Object.assign(PLACE, {
  'EF-21':{ dark:1, out:1, way:['rough','차가 들어오지 못하는 울퉁불퉁한 골목'] },
  'EF-23':{ tight:1, sp:'문짝을 떼고 세면대 앞을 치워 손이 들어갈 자리를 만들었습니다.', way:['stairs','승강기가 없는 4층, 좁고 꺾인 계단'] },
  'EF-24':{ dark:1, out:1, cold:1, noise:1, way:['deck','파도에 기우는 젖은 갑판'], ride:'boat' },
  'EF-25':{ out:1, noise:1, way:['deck','피와 그물이 깔린 미끄러운 갑판'], ride:wx => wx === 'clear' ? 'heli' : 'boat' },
  'EF-26':{ out:1, way:['deck','장비가 널린 좁은 갑판'], ride:'boat', gear:{ m:70 } },
  'EF-29':{ noise:1 },
  'EF-30':{ out:1, cold:1, way:['slope','낙엽이 깔린 가파른 비탈'], ride:wx => wx === 'fog' ? 'amb' : 'heli', supN:'산악구조대원 네 명' },
  'EF-31':{ out:1, way:['rough','주차장까지 이어지는 자갈밭'], supN:'수난구조대원 세 명' },
  'EF-32':{ gear:{ m:55 } }
});

/* =====================================================================
   11. 채점 엔진 : 점수는 판단·시간·재평가·소통에서 나온다 (코인·숙련도와 무관)
   ===================================================================== */
function scoreSim(S){
  const f = S.pts[S.sc.focus||0], items = [], left = !!S.flags.leave;           // left : 응급이 아니어서 이송하지 않고 마침
  S.sc.rub.concat(COMMON_RUB).forEach(([d,w,t,why,fn]) => { let r; try { r = fn(f, S); } catch (e) { r = false; } if (r === null || d === '이송' && (left || S.flags.fieldEnd === 'call') && !r) return; items.push({ d, w, t, why, ok:!!r }); });
  if (S.flags.fieldEnd !== 'call' && !left) items.push({ d:'소통', w:8, t:'인계 시 임상 추정이 타당함', why:`이 사례의 핵심은 "${S.sc.imp[S.sc.impOk]}"입니다.`, ok:S.impression === S.sc.impOk });
  items.push(...surgeItems(S), ...(left ? [] : hospItems(S)), ...preItems(S), ...(left ? [] : siteItems(S)), ...erItems(S));
  const max = items.reduce((a,x) => a+x.w, 0), got = items.reduce((a,x) => a+(x.ok?x.w:0), 0);
  const pen = S.errs.reduce((a,e) => a + ({ crit:10, warn:4, tech:1.5 }[e.sev]||0), 0), crit = S.errs.filter(e => e.sev === 'crit').length;
  const lost = lostOne(S), avoid = !!lost && preventable(lost);                    // 막을 수 있었던 죽음이면 60점을 넘지 못한다
  const pct = clamp(Math.round(got/max*100 - Math.min(pen, 45)), 0, avoid ? 59 : 100);
  let g = pct >= 90 ? 'S' : pct >= 75 ? 'A' : pct >= 60 ? 'B' : 'C';
  if (crit >= 1 && g === 'S') g = 'A'; if ((crit >= 2 || S.flags.badHosp) && 'SA'.includes(g)) g = 'B';
  const dom = {}; items.forEach(x => { dom[x.d] = dom[x.d] || [0,0]; dom[x.d][1] += x.w; if (x.ok) dom[x.d][0] += x.w; });
  const st = S.pts.filter(p => !p.hidden).map(p => p.out && p.out.k !== 'live' ? p.out.t : p.gone ? '추가 구급대 인계' : left ? '안내를 듣고 집에 머무름' : p.ar ? '심정지 지속, 소생술 중 인계' : p.arHist ? '자발순환 회복 상태로 인계' : p.v.sbp < 85 && !p.neo ? '쇼크 상태로 인계' : p.v.gcs < 13 && !p.neo ? '의식저하 상태로 인계' : '비교적 안정된 상태로 인계');
  return { items, pct, g, pen, crit, dom, st, lost:lost ? { n:lost.name, avoid } : null };
}

const TEVACT={ '혈압 저하':['nibp','pos'], '증상 재악화':['nibp','epipen','fluid','bvm'], '다시 식은땀':['bst'], '호흡이 다시 거칠어짐':['lung','neb','mdi'], '의식 저하와 구토':['suction','pos','reass'], '지혈대가 느슨해짐':['tq','tq2'], '의식 저하':['reass','o2'], '기침과 산소포화도 저하':['lung','o2'], '호흡곤란 재발':['burp'], '산후 출혈':['fundus','placenta','nibp'], '다시 경련 시작':['safe_sz','suction','reass'], '가슴 통증 재발':['reass'], '경련':['safe_sz','cool','suction','reass'], '지쳐 가는 호흡':['bvm'], '구토':['suction','o2'], '호흡 멈춤':['bvm'], '피를 토함':['pos','suction','o2'], '갑자기 조용해짐':['disab','reass','o2'], '숨이 가빠짐':['o2','lung','reass'], '담요가 벗겨짐':['warm'], '다리가 더 저려 옴':['cms','o2'], '마스크가 벗겨짐':['o2'], '심전도 모양이 달라짐':['ecg12','medctl'], '발끝이 하얘짐':['cms'], '다리가 흔들림':['splint'], '약물 주입기 경보':['pump','nibp'], '호흡기 경보':['dope','suction','bvm'], '맥박이 고르지 않음':['ecg12','reass'], '거품이 다시 차오름':['suction','bvm'] };
function nextHint(){
  const p=P(), ok=i=>ACT[i]&&visible(ACT[i],p)&&!lockReason(ACT[i],p,'me')&&!softOf(ACT[i],p,'me').length&&!Object.values(S.actors).some(x=>x.task&&x.task.id===i&&x.task.p===p.i), T=[];
  const g1=S.grade===1, need=k=>{ if (g1&&!p.orders[k]) T.push(['medctl',`의사에게 ${ORDERS[k].n} 지시를 요청하세요.`]); };
  if (S.tense&&p.done.avpu&&tenseNow(p)&&ok('calm')) return ['calm','흥분한 환자입니다. 손대기 전에 말부터 거세요.'];
  { const q=surgeHint(ok); if (q) return q; }
  if (S.tev) { if (S.tev.p!==S.cur) return ['reass',`${S.pts[S.tev.p].name} 환자 탭으로 바꿔 이송 중 이벤트에 대응하세요.`]; if (!p.ar) (TEVACT[S.tev.title]||[]).forEach(i=>S.acts.some(a=>a.id===i&&a.t>S.tev.t&&a.p===p.i)||T.push([i,S.tev.hint])); }
  if (!S.flags.scene) T.push(['ppe','보호장비를 착용하세요.'],['scene','현장 위험요인을 확인하세요.']);
  if (!S.flags.mech&&!S.trans&&!p.ar&&!p.neo&&p.done.circ) T.push(['mech','주변에서 기전과 약통 같은 단서를 찾으세요.']);
  if (p.neo) T.push(['neo_dry','바로 닦고 보온하며 자극하세요.'],['bvm','심박 100회 미만이면 환기하세요.']), p.done.neo_apgar||T.push(['neo_apgar','심박과 호흡을 확인하세요.']), p.orders.cord&&T.push(['cord','두 겸자 사이에서 탯줄을 자르세요.']), T.push(['neo_skin','어머니와 피부를 맞대고 보온하세요.']);
  if (shutNow()) T.push(['door','문이 잠겨 있습니다. 구조대에 문 개방을 요청하고 계속 부르세요.']); if (!S.sc.tac) { if (darkNow(p)&&p.done.avpu) T.push(['light','어둡습니다. 불부터 비추세요.']); if (tightNow(p)&&p.done.avpu) T.push(['space','좁습니다. 처치할 자리를 만드세요.']); if (wetNow(p)&&p.done.circ) T.push(['cover','비와 눈을 가리고 물기를 닦으세요.']); if (gearOn()&&(S.gear.dry||S.gear.off)) T.push(['gearchk','산소통과 배터리를 확인하고 바꾸세요.']); }
  if (!p.done.avpu) T.push(['avpu','환자 의식을 확인하세요.']);
  unitNext(p, T, need, 0);
  if (p.ar&&!p.ar.seen) T.push(['pulsebr','호흡과 맥박을 동시에 확인하세요.']);
  if (p.ar&&canStop(p)) T.push(['medctl','20분 넘게 무수축입니다. 소생술을 계속할지 의료지도 의사에게 문의하세요.']);
  if (p.ar&&p.ar.seen) { if (!cprActor(p)) T.push(['cpr','가슴압박을 시작하세요.']); T.push(['aed','자동심장충격기를 붙이세요.']); if (p.c.fb>.3) T.push(['sweep','보이는 이물을 제거하세요.']); T.push(['analyze','리듬을 분석하세요.'],['bvm','BVM으로 환기하세요.']); if (g1) { need('iv'); if (!p.dev.iv) T.push(['iv','정맥로를 확보하세요.']); need('epi'); T.push(['epi','에피네프린을 투여하세요.']); need('adv'); if (!p.dev.ett) T.push(['sga','전문기도기를 삽입하세요.']); } }
  if (p.c.seiz&&!(p.szSafe>S.t-120)) T.push(['safe_sz','경련 중 머리를 보호하고 옆으로 눕히세요.']);
  if (S.sc.trauma&&!p.done.bleed) T.push(['bleed','대량출혈부터 확인하세요.']); if (p.find.bleed&&p.def.limbBleed) T.push(['tq','지혈대를 적용하세요.']); if (p.dev.tq&&p.def.tq2&&p.c.bleedExt>5) T.push(['tq2','피가 계속 납니다. 두 번째 지혈대를 나란히 감으세요.']); if (S.sc.id==='EF-15'&&p.done.circ&&!p.find.pelvis) T.push(['exam','골반을 한 번만 부드럽게 확인하세요.','pelvis']); if (p.find.pelvis) T.push(['binder','골반 고정대를 대전자 높이에 감으세요.']); if (S.sc.tac&&p.dev.tq2&&p.dev.seal&&!p.done.tqcheck) T.push(['tqcheck','지혈을 다시 확인하고 시각을 적으세요.']);
  if (S.sc.multi&&!S.ems2) T.push(['support','환자가 여러 명입니다. 추가 구급대를 요청하세요.']);
  if (!p.ar) { if (avpu(p)==='U'&&!p.done.pulsebr) T.push(['pulsebr','호흡과 맥박을 동시에 확인하세요.']); if (!p.done.airway) T.push(['airway','기도를 확인하세요.']); if (p.find.fb&&p.c.fb>.3) T.push(['backblow','등 두드리기와 복부 밀어내기를 반복하세요.']); if (p.c.secret>.3&&p.find.secret||p.c.secret>.5) T.push(['suction','입안을 흡인하세요.']);
    if (!p.done.breath) T.push(['breath','호흡을 확인하세요.']); if (p.ventNow<.4||p.v.rr<9) T.push(['bvm','환기가 부족합니다. BVM으로 보조하세요.']); if (p.v.spo2<92) p.dev.o2||T.push(['o2','산소를 투여하세요.']); if (S.sc.tac) { if (p.def.exposeFind&&p.clothed) T.push(['expose','옷을 제거하고 숨은 상처를 찾으세요.']); T.push(['seal','가슴 상처를 밀봉하세요.']); if (p.c.tptx>.35) T.push(['burp','드레싱 공기를 배출하세요.']); } if (!p.done.circ) T.push(['circ','순환을 확인하세요.']);
    if (p.def.preg) p.done.ob_exam||T.push(['ob_exam','분만이 임박했는지 확인하세요.']), T.push(['ob_kit','분만 세트를 준비하세요.'],['deliver','분만을 도우세요.'],['placenta','태반 만출을 확인하세요.']), p.done.fundus||T.push(['fundus','자궁저부를 마사지하세요.']);
    if (p.def.exposeFind&&p.clothed) T.push(['expose','옷을 제거하고 상처를 찾으세요.']); T.push(['seal','가슴 상처를 밀봉하세요.']); if (p.c.tptx>.35) T.push(['burp','드레싱 공기를 배출하세요.']);
    if (g1&&p.find.hives) { need('epipen'); p.cnt.epipen||T.push(['epipen','에피네프린 자동주입펜을 투여하세요.']); }
    if (p.def.heat) { p.m.temp||T.push(['temp','몸이 뜨겁습니다. 체온을 재세요.']); T.push(['cool','옷을 벗기고 물과 바람으로 바로 식히세요.']); } if (p.def.co&&!p.dev.o2) T.push(['o2','포화도가 정상으로 보여도 고농도 산소를 주세요.']); if (S.sc.cat==='중독'&&!p.def.co&&!p.done.disab) T.push(['disab','동공 크기와 의식을 확인하세요.']); if (p.def.heat&&S.trans&&(!p.m.temp||p.m.temp.t<S.depT)) T.push(['temp','식히는 정도를 맞추려면 체온을 다시 재세요.']); if (p.find.patch&&!p.dev.patchOff) T.push(['patchoff','붙어 있는 패치를 모두 떼세요.']); if (S.sc.cat==='감염') { p.m.temp||T.push(['temp','체온을 측정하세요.']); if (g1&&p.m.sbp&&p.m.sbp.v<100&&!p.dev.bag&&!(p.fluid>300)) { need('iv'); p.dev.iv||T.push(['iv','정맥로를 확보하세요.']); p.find.lung||deafNow(p)||T.push(['lung','수액 전에 호흡음을 확인하세요.']); need('fluid'); T.push(['fluid','지시받은 수액을 나누어 투여하세요.']); } } p.mon.spo2||T.push(['spo2','산소포화도를 측정하세요.']); p.mon.nibp||T.push(['nibp','혈압을 측정하세요.']); if (avpu(p)!=='A'||S.sc.id==='EF-06') p.m.glu||T.push(['bst','혈당을 측정하세요.']);
    if (g1&&p.m.glu&&p.m.glu.v<60) { if (p.done.dex>p.m.glu.t) { if (S.t-p.done.dex>240) T.push(['bst','포도당 투여 후 혈당을 다시 측정하세요.']); } else { need('iv'); p.dev.iv||T.push(['iv','정맥로를 확보하세요.']); need('dex'); T.push(['dex','포도당을 투여하세요.']); } }
    if (!p.find.lung&&!deafNow(p)&&(p.spasmNow>.1||p.v.rr>26)) T.push(['lung','호흡음을 청진하세요.']); if (p.find.wheeze&&!p.find.hives&&!p.meds.length) { if (g1) need('neb'); T.push(g1?['neb','기관지확장제를 투여하세요.']:['mdi','환자 흡입제 사용을 도우세요.']); if (!g1&&!p.find.ownInh&&!p.meds.length&&p.find.wheeze) T.push(['mech','환자가 가진 흡입제가 있는지 주변을 살피세요.'],['collat','보호자에게 흡입제를 물어보세요.']); }
    if (S.sc.cat==='의식변화') p.done.stroke||T.push(['stroke','뇌졸중 선별검사를 하세요.']); if (S.sc.cat==='심혈관') p.mon.ecg||T.push(['ecg','심전도를 붙이세요.']), g1&&!p.find.ecg12&&T.push([p.clothed?'expose':'ecg12','12유도 심전도를 측정하세요.']);
    if (S.sc.csp&&p.def.needCsp&&!p.dev.collar) T.push(['cspine','경추를 도수 고정하세요.'],['collar','경추보호대를 적용하세요.']); if (p.def.needCsp===undefined&&p.def.bestPos&&p.posture!==p.def.bestPos&&!p.done.pos) T.push(['pos','환자 상태에 맞는 자세로 바꾸세요.']); if (S.sc.multi&&!p.tag) T.push(['count','환자마다 분류하세요.']);
    if (p.arHist) { if (!(p.m.sbp&&p.m.sbp.t>p.roscAt)) T.push(['nibp','회복 직후 혈압을 다시 측정하세요.'],['reass','회복 직후 전체 재평가를 하세요.']); if (g1&&!(p.find.ecg12>p.roscAt)) T.push(['ecg','심전도를 붙이세요.'],['expose','가슴을 노출하세요.'],['ecg12','회복 후 12유도 심전도를 측정하세요.']); }
    if (p.find.ownNtg&&!p.ntgN&&p.m.sbp) { if (!p.known.pde5) T.push(['talk','통증 양상과 발기부전 치료제 복용 여부를 직접 물어보세요.']); else if (!p.def.pde5) { if (g1&&p.find.ecg12) need('ntg'); T.push(g1?['ntg','금기를 확인했다면 니트로글리세린을 투여하세요.']:['ntgown','환자 본인의 니트로글리세린 투여를 도우세요.']); } }
    const nt=p.ntgN&&p.meds.filter(m=>m.n==='니트로글리세린').pop(); if (nt&&S.t-nt.t>60&&(!p.m.sbp||p.m.sbp.t<nt.t)) T.push(['reass','투여 후 혈압과 통증을 다시 확인하세요.']);
    if (p.def.amp) T.push(['amput','절단된 조직을 보존하세요.']); if (p.find.fbOut||S.sc.cat==='기도'&&p.c.fb<.3) { p.find.lung||T.push(['lung','이물이 나온 뒤 호흡음을 확인하세요.']); p.find.ex_abd||T.push(['exam','복부 밀어내기 뒤에는 배를 검진하세요.']); } if (S.sc.cat==='소아') { p.m.temp||T.push(['temp','체온을 측정하세요.']); p.find.ex_neck||T.push(['exam','목 경직과 발진을 확인하세요.']); }
    if (g1&&S.data.born&&S.pts[1].dev.cord&&!S.pts[1].orders.cord) T.push(['medctl','실시간 영상의료지도로 탯줄 절단 지시를 요청하세요.']);
    if (p.def.cool&&!p.dev.blanket) T.push(['warm','보온하세요.']); if (p.def.hist.other&&!p.done.collat) T.push(['collat','주변인에게 병력을 물으세요.']); if (canTalk(p)&&!p.known.allergy) T.push(['talk','환자에게 직접 문진하세요.']); }
  unitNext(p, T, need, 1);
  const hk=S.hosp?S.hq.ask[hospIx(S.hosp)]:null, bad=!!hk&&['no','cant'].includes(hk.s)&&!arrestNow(), kt=!S.sc.tac&&!p.neo&&!p.ktas&&!p.ar;
  if (S.stuck) { if (hospIx(S.hosp)===S.stuck.i) { if (kt) T.push(['ktas','환자가 얼마나 급한지 단계부터 정하세요.']); if (!S.hq.ctr||S.hq.ctr.t<S.stuck.t) T.push(['ctr','상황실에 다른 병원을 찾아 달라고 하세요.']); T.push(['hosp','받을 수 있는 다른 병원을 정하세요.']); } else T.push(['depart','새로 정한 병원으로 다시 출발하세요.']); }
  else if (S.arrived) { p.ar||p.neo||S.flags.transRe>=S.arrT||T.unshift(['reass','도착 후 최종 재평가를 하세요.']); T.push(['handoff','의료진에게 인계하세요.']); }
  else if (S.trans) { if (S.tev) T.push(['reass',S.tev.hint]); if (bad) T.unshift(['hosp','가던 병원에서 받을 수 없습니다. 다른 병원으로 바꾸세요.']); T.push(['notify','병원에 사전 연락하세요.']); if (!p.ar&&S.t-(p.lastRe||0)>240) T.push(['reass','이송 중 재평가를 하세요.']); }
  else if (p.ar&&p.ar.seen&&S.t-(p.ar.seen2||p.ar.seenAt)<360&&p.c.lost<600&&!p.loaded&&!S.sc.tac) { /* 처음 6분은 현장에서 소생술에 집중한다 */ if (!S.hosp) T.push(['hosp','압박을 이어 가면서 갈 병원을 정하세요.']); T.push(['notify','심정지 환자가 간다고 병원에 알리세요.']); }
  else { if (kt) T.push(['ktas','환자가 얼마나 급한지 1~5단계로 나누세요.']); if (!S.sc.tac&&!p.ar&&!S.hosp&&!Object.keys(S.hq.ask).length) T.push(['askh','갈 병원에 받을 수 있는지 먼저 물어보세요.']); if (!S.hosp||bad) T.push(['hosp',bad?'정한 병원에서 받을 수 없습니다. 다른 병원으로 바꾸세요.':'받을 수 있는 병원으로 정하세요.']); T.push(['notify','병원에 사전 연락하세요.'],['load','구급차로 옮기세요.']); if (gearOn()&&!S.gear.chk&&!p.ar) T.push(['gearchk','떠나기 전에 산소와 배터리를 확인하세요.']); T.push(['depart','출발하세요.']); }
  return T.find(([i])=>ok(i))||null;
}
function phase(){ if (S.stuck) return '재이송 필요'; if (S.arrived) return '병원 도착'; if (S.trans) return `이송 중 ${mmss(S.eta)}`; const p=P(); if (!S.flags.scene) return S.sc.tac?'교전 중 처치':'현장 도착'; if (!p.done.avpu) return S.sc.tac?'전술 현장 처치':'환자 접촉'; if (p.ar&&p.ar.seen) return `소생술 ${mmss(S.t-p.ar.seenAt)}`; if (!(p.done.circ||p.done.pulsebr||p.neo)) return S.sc.tac?'MARCH 평가':'1차 평가'; if (S.hosp) return '이송 준비'; return phNow()?'처치 중':'처치 · 2차 평가'; }
function visible(a,p){ if (S.sc.tut) return TSTEP.some(t=>t[0]===a.id); if (p.neo&&!a.neo) return false; if (a.neoOnly&&!p.neo) return false; if (a.cat==='ob'&&!p.def.preg&&!p.neo) return false; if (a.id==='bvm_stop') return !!p.dev.bvm; if (a.id==='cpr_stop') return !!(S.actors.me.hold); if (['count','handover2'].includes(a.id)) return !!S.sc.multi; if (a.id==='amput') return !!(p.def.amp&&p.find.bleed); if (a.id==='safe_sz') return p.c.seiz||!!p.done.safe_sz; if (a.id==='ntgown') return S.grade===2||!!p.find.ownNtg; if (a.id==='tq2'||a.id==='tqcheck') return !!(p.dev.tq||p.dev.pack||p.done.tq); if (a.id==='burp') return !!p.dev.seal; if (a.id==='patchoff') return !!p.find.patch; if (a.id==='lift') return !!S.trap; if (a.id==='refuse') return !!S.sc.mild; if (a.id==='pump') return !!p.dev.pump; if (a.id==='dope') return !!(p.tubeOut||p.dev.vent&&p.dev.ett); return siteVis(a,p); }
const shuffle=a=>{ a=a.slice(); for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const KEYW={ sx:/불편|아프|증상|어디|어때/, event:/어떻게|무슨|왜|경위|사고|하다가/, onset:/언제|시작|얼마나|몇 분/, provoke:/심해|나아|움직/, quality:/느낌|어떤 통증|양상/, radiate:/퍼|뻗|다른 곳|어깨|팔/, severity:/점수|몇 점|정도|세기/, allergy:/알레르기|알러지/, meds:/약|복용/, pmh:/병|질환|수술|과거|앓/, last:/먹|식사|드신|밥/, pde5:/비아그라|발기|실데/, lkw:/멀쩡|정상|마지막으로 본/ };
const mix=(a,b,t)=>{ const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)); const A=h(a),B=h(b); return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*clamp(t,0,1)).toString(16).padStart(2,'0')).join(''); };
const lipOf=p=>mix(mix('#c25a56','#cfa9a0',clamp((p.lossNow||0)*2.5,0,.7)),'#4c5aa0',p.ar?.75:clamp((89-p.v.spo2)/14,0,.95));
const IC={ volume:'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9q1.800 3 0 6M18.300 6.500q3.400 5.500 0 11', mute:'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500v5l3.500 2', hunt:'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300L21 21M8.700 8.900a1.900 1.900 0 1 1 2.600 1.750c-.55.25-.8.6-.8 1.150M10.500 13.900v.1', calc:'M6 3h12a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 18 21H6a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 6 3zM8 7h8M8 11.500h.1M12 11.500h.1M16 11.500h.1M8 16.500h.1M12 16.500h.1M16 16.500h.1', cards:'M8 7.500h10.500A1.500 1.500 0 0 1 20 9v10.500a1.500 1.500 0 0 1-1.500 1.500H8a1.500 1.500 0 0 1-1.500-1.500V9A1.500 1.500 0 0 1 8 7.500zM4 16V4.500A1.500 1.500 0 0 1 5.500 3H16M10 14.500l2.300 2.300 4.200-4.600', shop:'M4 9.500L5.500 4h13L20 9.500M4 9.500a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M5.500 12.500V20h13v-7.500M10 20v-4.500h4V20', study:'M12 6.500C10 4.800 7 4.500 3.500 4.800V18c3.500-.3 6.500 0 8.500 1.700 2-1.700 5-2 8.500-1.700V4.800C17 4.500 14 4.800 12 6.500zM12 6.500v13', cam:'M4 8h3l1.800-2.800h6.400L17 8h3a1.500 1.500 0 0 1 1.500 1.500v8.500A1.500 1.500 0 0 1 20 19.500H4A1.500 1.500 0 0 1 2.500 18V9.500A1.500 1.500 0 0 1 4 8zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', trophy:'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.500c0 3.500 1.500 5.500 4 5.800M17 6h3.500c0 3.500-1.500 5.500-4 5.800M12 15v3.500M8 20.500h8M9.500 18.500h5', spine:'M12 3v18M8.500 5h7M7.500 9h9M7.500 13h9M8.500 17h7',
  home:'M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z', exam:'M5 4h11l3 3v13H5zM8.500 13l2.500 2.500 5-5', rec:'M5 20V10M12 20V4M19 20v-7', me:'M12 12a4 4 0 100-8 4 4 0 000 8zM4.500 20q1-5.500 7.500-5.500t7.500 5.500',
  play:'M8 5l11 7-11 7z', pause:'M8 5v14M16 5v14', ff:'M4 6l8 6-8 6zM12 6l8 6-8 6z', hint:'M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900V15h7v-1.100A6 6 0 0012 3z', chart:'M6 4h12v16H6zM9 9h6M9 13h6M9 17h3', lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', info:'M12 11v6M12 7v.5M12 3a9 9 0 100 18 9 9 0 000-18z', check:'M5 12.500l4.500 4.500L19 7.500', x:'M6 6l12 12M18 6L6 18', cloud:'M7 18a4 4 0 010-8 5.500 5.500 0 0110.500 1.500A3.300 3.300 0 0117.500 18z', coin:'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9h4.500a2 2 0 010 4H9.500M10 9v7', fire:'M12 3q1 5 4 7.500a6 6 0 11-9.500 1Q8.500 11 9 8q3 0 3-5z', next:'M9 5l7 7-7 7', back:'M15 5l-7 7 7 7',
  shield:'M12 3l8 3v6q0 6-8 9-8-3-8-9V6z', eye:'M2.500 12Q7 5.500 12 5.500t9.500 6.500Q17 18.500 12 18.500T2.500 12zM12 14.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z', search:'M10.500 17a6.500 6.500 0 100-13 6.500 6.500 0 000 13zM15.500 15.500L20 20', tag:'M4 5h9l7 7-7 7H4zM8 9v6', radio:'M7 9h10v12H7zM10 9V3M10 13h4M10 17h4', people:'M8.500 11a3 3 0 100-6 3 3 0 000 6zM3 19q.5-5 5.500-5t5.500 5M16 11a2.500 2.500 0 100-5M17 14q3.500.5 4 5',
  hand:'M8 12V6a1.500 1.500 0 013 0v5V4.500a1.500 1.500 0 013 0V11V6a1.500 1.500 0 013 0v8q0 7-6 7-4 0-5.500-4L4 13.500a1.500 1.500 0 012.500-1.500z', heart:'M12 20Q4 14.500 4 9a4.300 4.300 0 018-2 4.300 4.300 0 018 2q0 5.500-8 11z', pulse:'M3 12h4l2.500-6 4 12 2.500-6H21', drop:'M12 3.500q6 7 6 11a6 6 0 01-12 0q0-4 6-11z', head:'M12 4a6 6 0 016 6q0 4-2 6v4h-6v-3H7v-4l-2-1 2-3a6 6 0 015-5z', mouth:'M4 11q8-6 16 0-8 9-16 0zM4 11h16', lungs:'M12 4v8M12 12q-1-4-3.500-4Q4 10 4 18q0 2 2 2 4-1 6-4zM12 12q1-4 3.500-4Q20 10 20 18q0 2-2 2-4-1-6-4z', brain:'M12 5q-3-2-5 1-3 1-2 4-2 3 1 5 1 4 6 3zM12 5q3-2 5 1 3 1 2 4 2 3-1 5-1 4-6 3z', shirt:'M8 4l-5 4 2 4 2-1v9h10v-9l2 1 2-4-5-4q-4 3-8 0z',
  finger:'M9 21v-9a3 3 0 016 0v9M9 15h6M12 4v2M6 6l1.500 1.500M18 6l-1.500 1.500', cuff:'M5 8h11v9H5zM16 12h3v5M8 8V5h5v3', monitor:'M3 5h18v11H3zM8 20h8M12 16v4M6 11h3l1.500-3 2 5L14 11h4', wave:'M3 17h4V8q0-2 2-2h2q2 0 2 2v9h2V8q0-2 2-2h1q2 0 2 2v9h1', thermo:'M10 13.500V5.500a2 2 0 014 0v8a4 4 0 11-4 0zM12 9v8', glu:'M6 4h12v16H6zM9 7h6v4H9zM12 14.500v2', redo:'M19 8a8 8 0 10.700 6M19.500 3.500V8.500h-5', chat:'M4 5h16v11h-9l-4 4v-4H4z', body:'M12 7a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM12 8v7M6 10l6-1.500 6 1.500M12 15l-3.500 7M12 15l3.500 7', steth:'M6 4v5a4 4 0 008 0V4M10 13v3a4 4 0 008 0v-2M18 14a2 2 0 100-4 2 2 0 000 4z', smile:'M12 3a9 9 0 100 18 9 9 0 000-18zM8.500 14q3.500 3.500 7 0M9 9v.5M15 9v.5', foot:'M8 3q5 0 5 7 0 3 4 4.500 4 1.500 3 5.500H8z',
  tilt:'M5 18q0-9 9-11M14 7l-1.500 4.500M14 7l-4.500-1M8 20h11', jaw:'M5 6q0 12 7 14 7-2 7-14M9 15l3-4 3 4', suck:'M5 4v7q0 3 3 3h3v6M11 14h7v6h-7zM18 17h3', push:'M12 3v11M7.500 9.500L12 14l4.500-4.500M5 20h14', pinch:'M7 4l5 8 5-8M12 12v9', tube:'M6 4q0 8 6 8t6 8M9 4q0 5 4.500 5', nose:'M13 4q-1 6-4 10-1 4 4 3.500 3 0 3-2.500', seat:'M6 4v9h9l3 7M6 13v7M6 17h9', mask:'M12 4q-6 3-6 10 6 6 12 0 0-7-6-10zM6 12L2.500 10M18 12l3.500-2M12 13v.5', bag:'M4 12q0-6 7-6h1q5 0 5 6t-5 6h-1q-7 0-7-6zM17 10h4v4h-4', vent:'M4 5h16v12H4zM8 9h5M8 13h3M17 11a1.500 1.500 0 100-3M8 17v3M16 17v3', patch:'M5 5h14v14H5zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', wind:'M3 9h11a3 3 0 10-3-3M3 13h15a3 3 0 11-3 3M3 17h7',
  press:'M7 3v7l5 4 5-4V3M12 14v2M5 20q7-5 14 0', swap:'M4 8h13l-3-3M20 16H7l3 3', bolt:'M13 2.500L5 14h6l-1 7.500L18 10h-6z', aed:'M4 7h16v12H4zM9 7V4h6v3M13 9l-3 4h4l-3 4', gauze:'M5 7l7-3 7 3v10l-7 3-7-3zM12 11v5M9.500 13.500h5', tq:'M4 10h16v5H4zM12 6v13M9 6h6', pack:'M4 16q3-8 8-8t8 8M8 16q1-3 4-3t4 3M12 3v5M9 5.500L12 8l3-2.500', pants:'M7 3h10l1 18h-4.500L12 9l-1.500 12H6z', needle:'M14 4l6 6M17 7l-9 9-4 1 1-4 9-9M11 9l4 4', vial:'M8 3h8M9 3v6l-2 3v9h10v-9l-2-3V3M7 15h10', iv:'M7 3h10v10q0 3-5 3t-5-3zM12 16v5M7 8h10',
  collar:'M5 9q7 4 14 0v7q-7 4-14 0zM10 12.500v4M14 12.500v4', board:'M8 2.500h8v19H8zM8 7h8M8 12h8M8 17h8', pelvis:'M4 6q0 8 5 10l3-3 3 3q5-2 5-10-4 2-8 2T4 6z', splint:'M6 3l12 18M10 3l8 12M6 9l8 12', bandage:'M4 14L14 4l6 6L10 20zM9 9l6 6', bone:'M7 7a2.300 2.300 0 10-3 3l3 1 6 6 1 3a2.300 2.300 0 103-3l-3-1-6-6z', blanket:'M4 6h16v12q-2 2-4 0t-4 0-4 0-4 0zM4 10h16', snow:'M12 3v18M4 7.500l16 9M20 7.500l-16 9', brace:'M4 18q0-8 8-8t8 8M12 7a2 2 0 100-4 2 2 0 000 4zM3 21h18',
  phone:'M6 3h4l1.500 5-2.500 1.500q1.500 4 5 5.500l2-2.500 5 1.500v4q0 2-2 2Q4 19 4 5q0-2 2-2z', juice:'M7 8h10l-1.500 13h-7zM12 8l2-5h3', pill:'M5 13l8-8a4.200 4.200 0 016 6l-8 8a4.200 4.200 0 01-6-6zM9 9l6 6', spray:'M8 9h8v12H8zM10 9V5h4M16 4h3M16 6.500h2.500', pen:'M6 18l-2 3M6 18L17 7l2.500 2.500-11 11zM15 5l5 5', ban:'M12 3a9 9 0 100 18 9 9 0 000-18zM6 6l12 12',
  baby:'M12 11a4 4 0 100-8 4 4 0 000 8zM6 21q-1-8 6-8t6 8zM10.500 7v.3M13.500 7v.3', kit:'M4 8h16v12H4zM9 8V5h6v3M12 11v6M9 14h6', cut:'M7 9a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM7 20a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM9 8l11 9M9 16l11-9', belly:'M9 3q-3 5-3 9 0 9 7 9 5 0 5-6 0-5-5-6zM14 14v.5',
  bed:'M3 14h18M5 14V9h10q4 0 4 5M7 18.500a1.500 1.500 0 100 .1M17 18.500a1.500 1.500 0 100 .1M12 14v3', hosp:'M4 21V5h16v16zM12 8v6M9 11h6M9.500 21v-4h5v4', van:'M2 7h12v10H2zM14 10h4l4 4v3h-8M6.500 19.500a2 2 0 100-4M17.500 19.500a2 2 0 100-4', flag:'M6 21V4h12l-3 4 3 4H6', road:'M9 3L4 21M15 3l5 18M12 4v3M12 10v4M12 17v3', trophy:'M7 4h10v5a5 5 0 01-10 0zM7 6H4q0 5 4 5M17 6h3q0 5-4 5M12 14v4M8 20.500h8'
};
const AIC={ ktas:'tag', askh:'phone', ctr:'radio', patchoff:'bandage', ppe:'shield', scene:'eye', mech:'search', count:'tag', support:'radio', collat:'people', avpu:'hand', pulsebr:'heart', bleed:'drop', cspine:'head', airway:'mouth', breath:'lungs', circ:'pulse', disab:'brain', expose:'shirt', spo2:'finger', nibp:'cuff', ecg:'monitor', ecg12:'pulse', etco2:'wave', temp:'thermo', bst:'glu', reass:'redo', talk:'chat', exam:'body', lung:'steth', stroke:'smile', cms:'foot', calm:'heart', htcl:'tilt', jaw:'jaw', suction:'suck', backblow:'push', sweep:'pinch', opa:'tube', npa:'nose', pos:'seat', o2:'mask', bvm:'bag', bvm_stop:'x', sga:'tube', ett:'tube', vent:'vent', seal:'patch', burp:'wind', cpr:'press', cpr_stop:'swap', aed:'aed', analyze:'bolt', press:'gauze', tq:'tq', tq2:'tq', pack:'pack', tqcheck:'check', legs_garment:'pants', iv:'iv', blood:'vial', fluid:'iv', collar:'collar', board:'board', binder:'pelvis', splint:'splint', dress:'bandage', amput:'bone', warm:'blanket', cool:'snow', safe_sz:'brace', medctl:'phone', dex:'needle', oralglu:'juice', ntg:'pill', ntgown:'pill', neb:'spray', mdi:'spray', epipen:'pen', epiamp:'vial', epi:'needle', amio:'vial', nalox:'vial', opioid:'vial', txa:'vial', needle:'needle', diaz:'needle', ob_exam:'eye', ob_kit:'kit', deliver:'baby', neo_dry:'blanket', neo_apgar:'chart', cord:'cut', neo_skin:'heart', fundus:'belly', placenta:'belly', load:'bed', hosp:'hosp', notify:'phone', handover2:'van', depart:'van', handoff:'flag' };
const CCOL={ scene:'#d9720b', primary:'#2f6bff', vitals:'#6c4df2', exam:'#0e8aa5', airway:'#128a5e', circ:'#d93a62', trauma:'#9a6a3a', meds:'#a63fc0', ob:'#d9568b', move:'#3a4358' }, CIC={ scene:'eye', primary:'hand', vitals:'monitor', exam:'body', airway:'lungs', circ:'heart', trauma:'bandage', meds:'pill', ob:'baby', move:'van' };
function skinOf(p){
  let s=p.def.look.skin; const v=p.v;
  if (p.neo) return mix(s,'#8a86b5',clamp((78-v.spo2)/24,0,.6));
  if (p.ar) return mix(mix(s,'#c9ccd2',.5),'#7484ab',.32);
  s=mix(s,'#d9d8d0',clamp((p.lossNow||0)*2.3+(p.def.clammy?.28:0)+(v.sbp<85?.2:0),0,.68));
  s=mix(s,'#e2553f',clamp((p.vasoNow||0)*.42+(v.temp-37.6)*.13,0,.4));
  return mix(s,'#8fa0cf',clamp((88-v.spo2)/30,0,.42));
}
/* --- 사람 : 머리는 120x120 좌표(눈 y62, 입 y90, 턱 y104)에 정면으로 그리고, 누운 몸에는 돌려서 붙인다 --- */
const wrinkle=p=>p.neo||p.def.look.child?0:clamp(((p.def.age||30)-40)/30,0,1);
const HAIR={   // [뒷머리, 앞머리, 결]
  part:['','M27 62C20 30 38 13 60 14C84 12 101 31 93 62C91 55 90 50 87 45C77 45 67 37 62 27C57 38 45 46 34 46C30 51 29 56 27 62Z','M62 27C60 21 56 18 50 17M70 20C80 24 86 32 88 42M36 28C32 34 31 40 32 45'],
  spike:['','M28 58C23 45 24 37 30 33L23 31L34 25L30 16L43 19L46 9L56 16L66 7L69 16L82 11L81 20L93 22L88 30L97 38C95 47 95 51 92 58C90 50 88 45 84 42C70 46 52 44 40 39C33 43 30 50 28 58Z','M46 20C42 25 40 30 41 36M60 18C57 24 57 31 59 38M75 21C74 27 75 33 78 39'],
  crew:['','M28 56C24 30 40 16 60 16S96 30 92 56C91 47 88 42 84 39C72 34 48 34 36 39C32 42 29 47 28 56Z','M40 27C46 22 54 21 60 21'],
  side:['','M27 60C20 32 36 14 62 14C88 14 99 34 93 60C91 52 89 47 86 43C74 44 56 39 45 30C42 38 34 42 32 47C29 51 28 55 27 60Z','M47 29C52 23 62 19 72 21M54 34C62 29 74 29 82 36'],
  recede:['','M28 66C22 47 26 35 35 29C34 40 31 50 31 65ZM92 66C98 47 94 35 85 29C86 40 89 50 89 65ZM34 30C42 15 74 12 87 30C76 22 52 21 34 30Z','M42 24C54 17 70 18 80 25'],
  bald:['','M27 68C22 52 25 42 31 37C32 48 30 58 30 68ZM93 68C98 52 95 42 89 37C88 48 90 58 90 68Z',''],
  bang:['M23 58C17 24 38 9 60 9S103 24 97 58C98 78 102 98 104 116C94 124 84 121 79 112H41C35 122 25 123 16 116C20 98 22 78 23 58Z','M27 64C24 34 40 15 60 15S96 34 93 64C92 55 91 50 88 46C84 48 81 47 78 43C74 48 69 48 65 43C60 48 54 48 50 43C46 48 40 48 36 45C31 50 29 57 27 64Z','M60 15C56 24 52 32 50 42M62 16C64 25 66 34 66 42M46 20C40 27 37 36 37 44M76 21C81 28 83 36 83 45'],
  wave:['M22 58C16 24 38 9 60 9S104 24 98 58C96 68 106 76 102 88C98 98 108 106 102 118H18C12 106 22 98 18 88C14 76 24 68 22 58Z','M27 66C22 34 38 14 60 14S98 34 93 66C91 54 84 44 72 38C66 35 62 30 60 25C57 32 50 38 44 42C34 48 30 56 27 66Z','M60 25C61 20 60 17 58 14M40 24C33 32 30 42 30 52M80 24C87 32 90 42 90 52'],
  pony:['M25 58C20 26 40 10 60 10S100 26 95 58C97 66 95 72 92 78C102 86 98 96 103 104C99 118 88 118 86 106C84 96 82 90 83 82L37 80C28 78 24 68 25 58Z','M27 64C22 33 38 15 60 15S98 33 93 64C91 53 86 45 78 40C66 37 52 31 47 25C45 35 38 42 33 47C30 51 28 58 27 64Z','M47 25C52 20 60 18 68 19M56 30C66 28 78 32 85 42'],
  bob:['M22 60C16 25 38 10 60 10S104 25 98 60C99 74 102 86 96 96C88 100 82 94 80 88H40C38 94 32 100 24 96C18 86 21 74 22 60Z','M27 66C22 33 38 14 62 14S98 34 93 66C92 55 88 46 80 41C68 40 54 35 47 28C44 38 36 44 32 50C29 55 28 60 27 66Z','M47 28C54 21 66 20 76 24M58 33C68 31 80 36 86 46'],
  bowl:['','M24 66C17 30 38 12 60 12S103 30 96 66C94 61 93 57 92 53C80 57 40 57 28 53C27 57 26 61 24 66ZM58 14C56 7 60 3 66 3C62 7 63 11 65 14Z','M42 24C36 31 34 40 35 50M60 18V48M78 24C84 31 86 40 85 50'],
  perm:[[ [28,38,13],[38,24,13],[54,16,13],[70,17,13],[84,27,13],[93,41,12],[96,56,10],[24,54,10],[26,68,8],[94,69,8] ],[ [33,41,8],[42,33,8.5],[53,29,8.5],[65,29,8.5],[77,33,8.500],[87,42,8] ],''] };
function hairOf(L, wr){
  const st=L.hs||(L.child?'bowl':L.long?'wave':L.bald>.5?'bald':'side'), h=HAIR[st], c=L.hair, hi=mix(c,'#ffffff',.2), lo=mix(c,'#1a0f14',.28);
  if (st==='perm') { const curl=(A,f)=>A.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`).join('')+A.map(([x,y,r])=>`<path d="M${x-r*.5} ${y+1}a${r*.5} ${r*.5} 0 1 1 ${r*.8} ${r*.35}" fill="none" stroke="${f===c?hi:lo}" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`).join(''); return [curl(h[0],c),curl(h[1],mix(c,'#ffffff',.08))]; }
  return [h[0]?`<path d="${h[0]}" fill="${lo}"/>`:'', `<path d="${h[1]}" fill="${c}"/>${h[2]?`<path d="${h[2]}" fill="none" stroke="${hi}" stroke-width="2" stroke-linecap="round" opacity=".45"/>`:''}${wr>.25&&wr<.95&&(st==='side')?`<path d="M27 60C25 50 27 42 31 37C33 44 32 50 32 47C29 51 28 55 27 60ZM93 60C95 50 93 42 89 37C87 42 88 46 88 48C91 52 92 55 93 60Z" fill="#c3c4c8"/>`:''}`];
}
function headG(p){
  const L=p.def.look, sk=skinOf(p), g=p.ar?3:p.v.gcs, sz=p.c.seiz, pain=p.painNow||0, dys=p.v.rr>27||p.v.spo2<88, kid=!!L.child, neo=!!p.neo, F=p.def.sex==='F', wr=wrinkle(p), old=wr>.7, dk=mix(sk,'#a3472f',.3), ln=mix(sk,'#7a3524',.5), lip=lipOf(p), ink='#2b1c1a';
  const open=neo?(p.c.vig>.55||p.ar?0:.5):sz?1:p.ar?.12:g>=13.5?1:g>=10?.55:g>=8?.2:0, ey=kid||neo?66:62, my=90, ex=kid?15:14, es=(kid?1.18:1)*(old?.88:1);
  const jaw=kid||neo?'C95 88 80 102 60 102S25 88 25 62':old?'C92 73 91 85 84 93C77 101 68 104 60 104S43 101 36 93C29 85 28 73 29 57':F?'C91 80 78 102 60 102S29 80 29 57':'C91 79 82 103 60 103S29 79 29 57';
  const top=kid||neo?'M25 62C25 36 40 22 60 22S95 36 95 62':'M29 57C29 34 42 23 60 23S91 34 91 57', er=kid||neo?34:31, eR=old?1.18:1;
  const [hb,hf]=neo?['',`<path d="M27 54C26 34 42 22 60 22S94 34 93 54C86 40 76 33 60 33S34 40 27 54Z" fill="${L.hair}" opacity=".55"/>`]:hairOf(L,wr);
  let o=[-1,1].map(s=>`<g transform="translate(${60+s*er} 65) scale(${s*eR} ${eR})"><path d="M-3 -9C5 -13 9 -6 7 1C6 7 2 11 -3 9Z" fill="${sk}"/><path d="M0 -5C4 -6 5 -2 3 1C2 3 1 4 0 5" fill="none" stroke="${dk}" stroke-width="1.700" stroke-linecap="round"/></g>`).join('')+`<path d="${top}${jaw}Z" fill="${sk}"/>`;
  if (p.vasoNow>.2&&!p.def.nohive) o+=[[40,80],[82,76],[46,44],[76,86],[72,42],[35,68]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="5.500" ry="4" fill="#e0523f" opacity=".5"/>`).join('');
  const pale=p.ar||p.lossNow>.15; if (!pale) o+=[60-ex-8,60+ex+8].map(x=>`<ellipse cx="${x}" cy="${kid||neo?79:77}" rx="${kid||neo?8:6.500}" ry="${kid||neo?5.500:4.300}" fill="#ff6f61" opacity="${kid||neo?.36:old?.15:F?.26:.17}"/>`).join('');
  // 나이 : 단순한 선 몇 개로만 구분한다
  if (wr>.5) { const q=(d,w,a)=>`<path d="${d}" fill="none" stroke="${ln}" stroke-width="${w}" stroke-linecap="round" opacity="${a}"/>`; o+=q('M49 78C46 81 45 85 45 88M71 78C74 81 75 85 75 88',2,old?.65:.4); if (old) o+=q('M48 38.500C55 36 65 36 72 38.500M51 32.500C57 31 63 31 69 32.500',1.800,.5)+q('M40 71C43 73.500 48 73.500 51 71M69 71C72 73.500 77 73.500 80 71',1.800,.5); }
  if (p.c.edema>.15) o+=`<path d="M37 71C42 77 50 77 55 71M65 71C70 77 78 77 83 71" stroke="${mix(sk,'#e0523f',.35)}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  // 눈 : 둥근 점 눈. 의식이 처지면 눈꺼풀이 내려온다
  [-1,1].forEach(s=>{ const x=60+s*ex, dx=L.droop?-2.500:0, w=kid?4.600:old?3.300:4, t=kid?6.200:old?4.300:5.600; o+=open<.15?`<path d="M${x-6} ${ey}Q${x} ${ey+(neo?-4:5)} ${x+6} ${ey}" fill="none" stroke="${ink}" stroke-width="2.600" stroke-linecap="round"/>`
    :sz?`<ellipse cx="${x}" cy="${ey}" rx="6" ry="5.500" fill="#fff"/><path d="M${x-4} ${ey-3.500}a4 4 0 0 1 8 0z" fill="${ink}"/>`
    :`<g class="blink"><ellipse cx="${x+dx}" cy="${(ey+(1-open)*2).toFixed(1)}" rx="${w}" ry="${(t*(.35+.65*open)).toFixed(1)}" fill="${ink}"/><circle cx="${x+dx+1.400}" cy="${(ey-1.800*open+(1-open)*2).toFixed(1)}" r="${kid?1.700:1.300}" fill="#fff"/></g>${open<.9?`<path d="M${x-6.500} ${ey-1}Q${x} ${ey-3.500} ${x+6.500} ${ey-1}" fill="none" stroke="${ink}" stroke-width="2.200" stroke-linecap="round"/>`:F&&!old&&!neo?`<path d="M${x+s*3.600+dx} ${ey-1.800}l${s*3.400} -1.300" stroke="${ink}" stroke-width="1.900" stroke-linecap="round"/>`:''}`; });
  // 눈썹
  const by=ey-(kid?16:14), bi=pain>4||dys?-3.500:0, bo=pain>4||dys?2:0, bw=kid||neo?1.200:F?1.500:old?2.800:2.300, bc=neo?mix(L.hair,sk,.5):old?mix(L.hair,'#8a8a8e',.35):mix(L.hair,'#241a18',.45);
  o+=[-1,1].map(s=>`<path d="M${60+s*(ex-7.500)} ${by+1+bi}C${60+s*(ex-2)} ${by-2+bi*.5} ${60+s*(ex+4)} ${by-3} ${60+s*(ex+10.500)} ${by+1.500+bo}C${60+s*(ex+4)} ${by-3+bw*.75} ${60+s*(ex-2)} ${by-2+bw+bi*.5} ${60+s*(ex-7.500)} ${by+1+bw+bi}Z" fill="${bc}" stroke="${bc}" stroke-width=".8" stroke-linejoin="round"/>`).join('');
  if (pain>4) o+=`<path d="M57.500 ${by+1}v5M62.500 ${by+1}v5" stroke="${ln}" stroke-width="1.500" stroke-linecap="round" opacity=".7"/>`;
  o+=`<path d="M58 ${kid||neo?78:76}q2 2 4 0" stroke="${ln}" stroke-width="${old?2.400:2}" fill="none" stroke-linecap="round" opacity=".75"/>`;
  // 입
  const talk=p.say&&S&&S.t-p.say.t<6&&!p.say.nv&&!p.say.by, teeth='<path d="M54 87.500h12c0 2-2 3-6 3s-6-1-6-3z" fill="#fff"/>', hole=(w,h,t)=>`<path d="M${60-w} ${my-h*.4}C${60-w*.6} ${my-h} ${60+w*.6} ${my-h} ${60+w} ${my-h*.4}C${60+w*.9} ${my+h} ${60-w*.9} ${my+h} ${60-w} ${my-h*.4}Z" fill="#6b2326" stroke="${lip}" stroke-width="2.200" stroke-linejoin="round"/><ellipse cx="60" cy="${my+h*.42}" rx="${w*.5}" ry="${h*.28}" fill="#d9646a"/>${t?teeth:''}`;
  if (sz) o+=`<path d="M50 89.500h20" stroke="${lip}" stroke-width="5" stroke-linecap="round"/><path d="M51 89.500h18" stroke="#fff" stroke-width="2.200"/>`;
  else if (neo) o+=p.c.vig>.55&&!p.ar?hole(9,8):`<path d="M55 90Q60 88 65 90" stroke="${lip}" stroke-width="2.600" fill="none" stroke-linecap="round"/>`;
  else if (p.c.fb>.9) o+=hole(9,9); else if (p.ar||g<7) o+=hole(7,5);
  else if (L.droop) o+=`<path d="M50 88C56 91 62 89 65 91C68 92 70 95 71 97" stroke="${lip}" stroke-width="3.400" fill="none" stroke-linecap="round"/><path d="M76 78C79 83 79 89 77 94" stroke="${ln}" stroke-width="1.600" fill="none" stroke-linecap="round"/>`;
  else if (pain>6) o+=hole(11,7,1); else if (talk||dys) o+=hole(7.500,5,talk);
  else { const c=pain>3||p.c.anx>2&&!p.calm?-3:old?1:3.500; o+=`<path d="M${kid?54:53} ${my-1}Q60 ${my-1+c*1.700} ${kid?66:67} ${my-1}" stroke="${F?lip:mix(lip,'#5a1f1c',.35)}" stroke-width="2.600" fill="none" stroke-linecap="round"/>`; }
  if (L.must) o+=`<path d="M48 86.500C51 82 57 82 60 84C63 82 69 82 72 86.500C67 87 63 86.500 60 86.500S53 87 48 86.500Z" fill="${mix(L.hair,'#ffffff',.06)}"/>`;
  o+=hf;
  if (L.shades) o+=`<path d="M31 56H89" stroke="#20242e" stroke-width="3"/><path d="M35 54H57C58 66 54 71 46 71S34 65 35 54ZM63 54H85C86 65 82 71 74 71S62 66 63 54Z" fill="#262c3a"/><path d="M40 58l7-1M68 58l7-1" stroke="#8fb6dc" stroke-width="2.600" stroke-linecap="round"/>`;
  if (L.cap) o+=`<path d="M27 48C25 22 42 12 60 12S95 22 93 48C80 42 40 42 27 48Z" fill="${L.cap}"/><path d="M24 49C36 40 84 40 96 49C98 52 95 54 92 53C78 48 42 48 28 53C25 54 22 52 24 49Z" fill="${mix(L.cap,'#0a0e1c',.35)}"/>`;
  if (L.hat) o+=`<path d="M25 51C22 20 42 9 60 9S98 20 95 51C82 45 38 45 25 51Z" fill="${L.hat}"/><path d="M53 10H67L69 45C63 44 57 44 51 45Z" fill="#fff" opacity=".55"/><path d="M22 51C36 42 84 42 98 51C99 55 96 57 92 56C78 50 42 50 28 56C24 57 21 55 22 51Z" fill="${mix(L.hat,'#3a1010',.25)}"/><path d="M28 55C29 78 38 97 50 103M92 55C91 78 82 97 70 103" stroke="#3a4256" stroke-width="2.600" fill="none"/>`;
  if (L.glasses) o+=`<g fill="#fff" fill-opacity=".16" stroke="${old?'#7a5a34':'#25262c'}" stroke-width="2.200"><rect x="34.500" y="53" width="23" height="18" rx="7.500"/><rect x="62.500" y="53" width="23" height="18" rx="7.500"/><path d="M57.500 60Q60 58 62.500 60M34.500 59L29 57M85.500 59L91 57" fill="none"/></g><path d="M39 57l5-2M67 57l5-2" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8"/>`;
  if (L.helmet&&p.clothed) o+=`<path d="M22 53C17 23 36 6 60 6S103 23 98 53C99 58 95 60 91 57C80 47 40 47 29 57C25 60 21 58 22 53Z" fill="#5f6a4d"/><path d="M60 6C84 6 103 23 98 53C99 58 95 60 91 57C88 54 84 52 80 51C86 34 78 14 60 6Z" fill="#3c4531" opacity=".45"/><g fill="#48533a"><path d="M34 24c5-6 12-6 15-2-3 6-11 8-15 2zM62 34c6-4 13-3 15 2-5 5-13 4-15-2zM38 40c4-3 9-2 11 1-4 3-9 3-11-1z"/></g><path d="M31 27C37 17 46 12 55 11" stroke="#fff" stroke-width="3" opacity=".25" fill="none" stroke-linecap="round"/><path d="M28 58C29 80 38 98 52 103M92 58C91 80 82 98 68 103" stroke="#2f3528" stroke-width="3" fill="none"/>`;
  if (L.blood) o+=`<path d="M72 34C78 36 80 41 78 47C76 52 80 55 79 60" stroke="#a51f18" stroke-width="3.300" fill="none" stroke-linecap="round"/><circle cx="83" cy="82" r="2" fill="#a51f18"/><path d="M80 78l5 7" stroke="#c23a30" stroke-width="1.600" stroke-linecap="round"/>`;
  if (p.def.clammy&&(p.def.clammy===2||p.c.glu<60)||p.lossNow>.17||p.v.rr>32) o+=[[35,50],[86,49],[54,45],[34,84],[88,87],[70,47]].map(([x,y])=>`<path d="M${x} ${y}c-3 4-3 7 0 7s3-3 0-7z" fill="#d9f1fb" stroke="#86bfda" stroke-width=".9"/>`).join('');
  if (p.c.secret>.35) o+=`<path d="M67 94C72 99 74 104 74 110" stroke="#d6d8a8" stroke-width="4.500" fill="none" stroke-linecap="round" opacity=".9"/>`;
  // 장비
  if (p.dev.collar) o+=`<path d="M30 95C44 108 76 108 90 95L97 116C80 129 40 129 23 116Z" fill="#fbf7ee" stroke="#cfc8b8" stroke-width="1.500"/><path d="M34 107C48 117 72 117 86 107" stroke="#2f74d0" stroke-width="3.500" fill="none"/><circle cx="60" cy="116" r="4" fill="#d8d2c4"/>`;
  if (p.dev.ett||p.dev.sga) o+=`<path d="M60 92V74H78" stroke="${p.dev.ett?'#cdeaf6':'#7fd0b2'}" stroke-width="7" fill="none" stroke-linejoin="round"/><rect x="33" y="85" width="54" height="7" rx="3.500" fill="#fff" stroke="#d8dde2"/>`;
  else if (p.dev.opa) o+=`<rect x="50" y="86" width="20" height="8" rx="4" fill="#4cc38a"/><rect x="56" y="88.500" width="8" height="3" rx="1.500" fill="#1f7d53"/>`;
  if (p.dev.npa) o+=`<circle cx="56.500" cy="79" r="4" fill="#74c5ea"/><circle cx="56.500" cy="79" r="1.600" fill="#27658a"/>`;
  if (p.dev.bvm&&!p.dev.ett&&!p.dev.sga) o+=`<path d="M60 57C44 66 37 80 39 93C52 106 68 106 81 93C83 80 76 66 60 57Z" fill="#dff3fa" opacity=".82" stroke="#62a9c6" stroke-width="2.500"/><circle cx="60" cy="82" r="8.500" fill="#2f86ad"/><circle cx="58" cy="80" r="3" fill="#8fd0e8"/>`;
  else if (p.dev.o2&&!p.dev.bvm) o+=p.dev.o2.type==='nc'?`<path d="M27 71C38 82 48 82 56 78.500M93 71C82 82 72 82 64 78.500" stroke="#5cc79a" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M56 79v-3M64 79v-3" stroke="#5cc79a" stroke-width="3" stroke-linecap="round"/>`:`<path d="M41 83L27 71M79 83L93 71" stroke="#5cc79a" stroke-width="2.200"/><path d="M60 61C46 69 40 82 42 94C53 104 67 104 78 94C80 82 74 69 60 61Z" fill="#e4f8ee" opacity=".7" stroke="#5cc79a" stroke-width="2.300"/><path d="M50 78C51 73 55 69 59 67" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"/>${p.dev.o2.type==='nrb'?'<path d="M50 101h20c3 7 5 13 4 20H46c-1-7 1-13 4-20z" fill="#e4f8ee" opacity=".88" stroke="#5cc79a" stroke-width="1.600"/>':''}`;
  return [hb,o];
}
/* 옷깃과 무늬. 정면 얼굴용 */
function bust(p, sk, dk){
  const L=p.def.look, sh=L.shirt||'#8aa3b5', d=mix(sh,'#1a1430',.18), h=mix(sh,'#ffffff',.3), kid=L.child, w=kid?30:p.def.sex==='F'?41:48, a=60-w, b=60+w, body=`M${a} 124C${a+1} 108 ${a+13} 101 46 98C52 105 68 105 74 98C${b-13} 101 ${b-1} 108 ${b} 124Z`, neck=`<path d="M49 80H71V97C68 106 52 106 49 97Z" fill="${sk}"/><path d="M49 86C54 95 66 95 71 86V92C66 99 54 99 49 92Z" fill="${dk}" opacity=".55"/>`;
  if (!p.clothed) return `${neck}<path d="${body}" fill="${sk}"/><path d="M42 109C48 108 54 110 57 113M78 109C72 108 66 110 63 113" stroke="${dk}" stroke-width="1.800" fill="none" stroke-linecap="round"/>${p.def.sex==='F'?'<path d="M38 102L41 124M82 102L79 124" stroke="#f4efe8" stroke-width="5"/>':''}`;
  const T={ tee:`<path d="M46 98C50 109 70 109 74 98" fill="none" stroke="${d}" stroke-width="3.500"/>`, stripe:`<path d="M${a+3} 112H${b-3}M${a} 120H${b}" stroke="#fff" stroke-width="4" opacity=".75"/><path d="M46 98C50 109 70 109 74 98" fill="none" stroke="${d}" stroke-width="3.500"/>`,
    blouse:`<path d="M46 98L60 114L74 98L80 104L64 122H56L40 104Z" fill="${h}"/>`, shirt:`<path d="M46 97L60 109L51 119L39 102ZM74 97L60 109L69 119L81 102Z" fill="${h}" stroke="${d}" stroke-width="1"/><path d="M60 110V124" stroke="${d}" stroke-width="1.600"/><circle cx="60" cy="118" r="1.400" fill="${d}"/>`,
    vest:`<path d="M46 98L60 112L74 98L79 102V124H41V102Z" fill="#fbfaf5"/><path d="M${a+8} 106L42 100L56 124H${a}ZM${b-8} 106L78 100L64 124H${b}Z" fill="#6d7485"/>`, cardi:`<path d="M46 98L60 115L74 98V124H46Z" fill="#fbf6ea"/><path d="M46 98L57 124M74 98L63 124" stroke="${h}" stroke-width="5"/><g fill="${h}"><circle cx="53" cy="120" r="1.800"/></g>`,
    hood:`<path d="M38 103C40 93 50 92 52 98C56 106 64 106 68 98C70 92 80 93 82 103C76 113 44 113 38 103Z" fill="${d}"/><path d="M53 108V120M67 108V120" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>`, jacket:`<path d="M44 97L58 108V124H38V104ZM76 97L62 108V124H82V104Z" fill="${d}"/><path d="M60 106V124" stroke="#d6dbe4" stroke-width="2" stroke-dasharray="2 1.500"/>`,
    mil:`<path d="M44 97L59 108L52 118L38 104ZM76 97L61 108L68 118L82 104Z" fill="${d}"/><g fill="#3e4733" opacity=".6"><path d="M22 112c6-4 12-3 14 2-5 5-12 4-14-2zM84 110c6-4 12-2 13 2-5 5-11 4-13-2z"/></g>` };
  return `${neck}<path d="${body}" fill="${sh}"/><path d="M${a+9} 124C${a+10} 116 ${a+12} 112 ${a+15} 108M${b-9} 124C${b-10} 116 ${b-12} 112 ${b-15} 108" stroke="${d}" stroke-width="1.800" fill="none" stroke-linecap="round"/>${T[L.top]||T.tee}`;
}
function faceSVG(p){
  const L=p.def.look, sk=skinOf(p), dk=mix(sk,'#a3472f',.35), [hb,h]=headG(p), kid=L.child, old=wrinkle(p)>.7, t=p.neo?'translate(12 10) scale(.8)':kid?'translate(11 11) scale(.815)':old?'translate(10 7) scale(.83)':'translate(9.6 4) scale(.84)';
  const bg=p.bg||(p.loaded?'#cfe3ee':p.neo?'#ffe0d3':kid?'#bfe8d6':old?'#e6dcc9':p.def.sex==='F'?'#f3d3cc':'#c4dbe8');
  const bodyB=p.neo?`<path d="M6 124C10 100 34 90 60 92S110 100 114 124Z" fill="#fff"/><path d="M20 108C36 98 84 98 100 108" stroke="#bfe0ee" stroke-width="4" fill="none"/>`:`<g ${kid?'transform="translate(0 6)"':old?'transform="translate(0 3)"':''}>${bust(p,sk,dk)}</g>`;
  const hands=p.c.fb>.9&&!p.ar&&p.v.gcs>9?`<path d="M20 122C24 104 38 98 53 101M100 122C96 104 82 98 67 101" stroke="${sk}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M48 98l12 4M48 104l11 3M72 98l-12 4M72 104l-11 3" stroke="${dk}" stroke-width="1.800" stroke-linecap="round"/>`:'';
  return `<svg viewBox="0 0 120 120" role="img" aria-label="환자 얼굴"><g class="${p.c.seiz?'sz':''}"><rect width="120" height="120" fill="${bg}"/><g transform="${t}">${hb}</g>${bodyB}<g transform="${t}">${h}</g>${hands}</g></svg>`;
}
/* 몸 : 옆에서 살짝 내려다본 단순한 일러스트. 머리가 왼쪽, 발이 오른쪽. 엉덩이(214,118)를 축으로 앉는다 */
const HOTS=[['head','M24 72h64v64h-64z'],['chest','M100 84h50v52h-50z'],['abd','M150 86h42v52h-42z'],['pelvis','M192 88h36v52h-36z'],['armL','M106 58h118v27h-118z'],['armR','M106 137h126v26h-126z'],['legL','M228 78h162v32h-162z'],['legR','M228 110h162v34h-162z'],['neck','M84 90h16v28h-16z']];
const limbSVG=(d,w,c)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
/* 환자 뒤에 무릎 꿇은 대원. slot: head(머리 쪽) | chest(가슴 쪽) */
function medicSVG(i, slot, act, o){
  const c=o?{ ...CHARS[i], ...o }:CHARS[i], u=c.uni, d=mix(u,'#141830',.28), pt='#28324c', sk=c.look.skin, gl=c.bare?c.look.skin:'#6db4f2', gd=c.bare?mix(c.look.skin,'#a3472f',.3):'#3f8ad0', [hb,h0,ov]=charHead(c), h=h0+ov, sleeve=mix(u,'#ffffff',.08);
  const vest=(p,s)=>c.vest?`<path d="${p}" fill="${c.vest}"/><path d="${s}" stroke="#f2f6fa" stroke-width="7" fill="none"/><path d="${s}" stroke="#ffc93c" stroke-width="2" fill="none"/>`:c.bare||c.plain?'':`<path d="${s}" stroke="#f2f6fa" stroke-width="6" fill="none"/>`;
  const glove=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-8 -5C-4 -9 5 -9 9 -5L17 -3C20 -2 20 2 17 2L18 4C19 7 16 9 13 8L3 9C-3 10 -9 6 -9 1Z" fill="${gl}"/><path d="M8 -1h7M8 3h7" stroke="${gd}" stroke-width="1.500" stroke-linecap="round"/><path d="M-9 -4L-7 6" stroke="${gd}" stroke-width="3" stroke-linecap="round"/></g>`;
  if (slot==='head') {
    const bag=act==='bvm';
    return [`<g><path d="M-22 128C-28 96 -10 70 18 66C38 64 48 76 46 96L42 128Z" fill="${pt}"/><path d="M-16 84C-20 52 -8 24 18 16C36 12 50 24 50 42C50 62 46 78 40 90C22 98 0 98 -16 84Z" fill="${u}"/>${vest('M-13 86C-17 56 -6 30 14 20L38 20C46 30 46 66 38 90C22 96 2 96 -13 86Z','M-15 66C6 76 28 76 44 66')}<g transform="translate(34 -8) rotate(12) scale(.62) translate(-60 -62)">${hb}${h}</g></g>`,
      `<g>${limbSVG('M4 40C2 56 8 68 22 74',17,sleeve)}${limbSVG('M20 74L44 80',11,sk)}${limbSVG('M42 38C54 46 62 56 66 66',16,sleeve)}${limbSVG(bag?'M66 66L70 72':'M66 66L72 80',11,sk)}${glove(bag?48:46,bag?80:82,12)}${glove(bag?70:73,bag?76:84,60)}</g>`];
  }
  const cpr=act==='cpr', g=cpr?' class="hands"':'';
  return [`<g><path d="M148 104C146 74 166 56 196 54C226 52 246 70 246 98V106H148Z" fill="${pt}"/><path d="M236 104C250 88 262 92 264 104Z" fill="#1d2334"/></g><g${g}><path d="M158 74C150 50 142 24 146 4C150 -12 172 -18 190 -10C212 0 224 30 222 66C204 80 178 82 158 74Z" fill="${u}"/>${vest('M160 74C152 50 146 24 150 6L186 -10C208 2 218 32 216 68C200 78 178 80 160 74Z','M154 52C174 60 200 58 220 48')}<g transform="translate(150 -30) rotate(${cpr?-14:-10}) scale(.62) translate(-60 -62)">${hb}${h}</g></g>`,
    cpr?`<g class="hands">${limbSVG('M190 6C188 24 178 40 168 52',17,d)}${limbSVG('M168 52L146 82',11.500,mix(sk,'#a3472f',.14))}${limbSVG('M152 10C146 24 140 38 138 50',18,sleeve)}${limbSVG('M138 50L134 80',12,sk)}<path d="M120 90C119 82 126 77 135 77S152 80 153 88C154 96 146 101 136 101S121 98 120 90Z" fill="${gl}"/><path d="M126 94l2 6M133 95l1 6M140 95l0 6M146 93l2 5M122 85C130 81 142 81 150 86" stroke="${gd}" stroke-width="1.700" fill="none" stroke-linecap="round"/></g>`
      :`<g>${limbSVG('M196 8C204 26 206 40 200 54',17,d)}${limbSVG('M200 54L186 80',11.500,mix(sk,'#a3472f',.14))}${limbSVG('M152 10C144 26 140 40 142 52',18,sleeve)}${limbSVG('M142 52L146 80',12,sk)}${glove(150,86,20)}${glove(184,86,130)}</g>`];
}
function bodySVG(p){
  if (p.neo) return neoSVG(p);
  const L=p.def.look, sk=skinOf(p), dk=mix(sk,'#a3472f',.24), kid=!!L.child, F=p.def.sex==='F', old=wrinkle(p)>.7, sh=L.shirt||'#8aa3b5', shD=mix(sh,'#1a1430',.2), shH=mix(sh,'#ffffff',.35), pants=L.top==='mil'?'#59624a':old?(F?'#8a7796':'#94886f'):kid?'#4a7fc4':F?'#5b7bb0':'#3f4c6b', pD=mix(pants,'#120c20',.2), ang={ sit:58, fowler:36 }[p.posture]||0, rr=Math.max(p.v.rr,1), cl=p.clothed, cpr=S&&cprActor(p), sz=p.c.seiz, cold=p.v.temp<35.5, amp=p.def.amp, shoe=old?'#8d6e55':L.top==='mil'?'#2e2a26':kid?'#ff8a75':'#f3f5f8', sole=old?'#5f4733':L.top==='mil'?'#17140f':kid?'#fff':'#b9c6d6', short=['tee','stripe','vest'].includes(L.top), aw=kid||F||old?17:20;
  const leg=(y,far)=>{ const bare=far&&p.exposedLegs, c=bare?sk:far?pD:pants, w=far?25:29, e=far&&amp?336:352; let q=kid&&!bare?limbSVG(`M262 ${y}L${e} ${y+1}`,17,far?dk:sk)+limbSVG(`M218 ${y}L276 ${y}`,w,c):limbSVG(`M218 ${y}C262 ${y-3} 306 ${y-2} ${e} ${y+1}`,w,c)+(bare?'':`<path d="M286 ${y-5}C291 ${y-1} 291 ${y+3} 287 ${y+7}" stroke="${mix(pants,'#120c20',.34)}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    if (!(far&&amp)) q+=`<path d="M356 ${y+13}C352 ${y+4} 352 ${y-4} 356 ${y-10}C362 ${y-14} 366 ${y-20} 372 ${y-24}C380 ${y-27} 386 ${y-20} 384 ${y-12}L381 ${y+10}C380 ${y+14} 377 ${y+15} 373 ${y+15}H360C358 ${y+15} 357 ${y+15} 356 ${y+13}Z" fill="${far?mix(shoe,'#1a1430',.14):shoe}"/><path d="M382 ${y-20}L379 ${y+11}" stroke="${sole}" stroke-width="5" stroke-linecap="round"/>`;
    return q; };
  // 먼 쪽 다리(왼쪽) : 절단, 허벅지 총상
  let legs=leg(97,true);
  if (amp) legs+=`<circle cx="342" cy="98" r="12" fill="#b3352b"/><circle cx="345" cy="98" r="5" fill="#f3e6d2"/>`+(p.c.bleedExt>25?limbSVG('M352 98C362 92 370 98 374 112',5,'#d3392d'):'')+(p.dev.press||p.dev.dress?`<rect x="328" y="82" width="28" height="31" rx="10" fill="#fff" stroke="#dfe4ea"/>${p.dev.tq?'':'<circle cx="343" cy="98" r="7" fill="#e2574b"/>'}`:'')+(p.dev.tq?`<rect x="304" y="81" width="13" height="32" rx="5" fill="#23283a"/><rect x="297" y="93" width="27" height="7" rx="3.500" fill="#ff6b4a"/>`:'');
  if (p.def.thigh) legs+=`<ellipse cx="262" cy="94" rx="10" ry="7" fill="#b3352b"/><circle cx="262" cy="94" r="3" fill="#6b120c"/>`+(p.c.bleedExt>25?limbSVG('M262 88C264 70 272 62 282 58',4.500,'#e2463a')+limbSVG('M267 90C278 84 288 80 296 70',4.500,'#e2463a'):'')+(p.dev.press||p.dev.pack||p.dev.dress?`<rect x="248" y="80" width="29" height="30" rx="10" fill="#fff" stroke="#dfe4ea"/>`:'')+(p.dev.tq?`<rect x="231" y="80" width="12" height="33" rx="5" fill="#23283a"/><rect x="224" y="92" width="26" height="7" rx="3.500" fill="#ff6b4a"/>`:'')+(p.dev.tq2?`<rect x="216" y="80" width="12" height="33" rx="5" fill="#23283a"/><rect x="209" y="101" width="26" height="7" rx="3.500" fill="#ff6b4a"/>`:'');
  legs+=leg(125,false);
  if (p.dev.mast) legs=limbSVG('M222 97H340M222 125H340',30,'#5a8f73')+`<path d="M240 82V140M284 82V140M326 82V140" stroke="#b9dcc8" stroke-width="5" stroke-linecap="round"/>${limbSVG('M362 97V76M362 125V104',14,shoe)}`;
  // 위쪽 몸
  const [hb,hd]=headG(p), hs=kid?.8:.62, hT=`translate(${kid?46:55} ${kid?106:104}) rotate(-80) scale(${hs}) translate(-60 -64)`;
  const farArm=limbSVG('M116 96C128 78 146 71 166 72',aw-1,cl?shD:dk)+limbSVG('M164 72L202 77',aw-7,cl&&!short?shD:dk)+`<path d="M200 71C208 69 216 71 221 74C224 76 222 79 219 79L221 82C221 85 217 86 213 85L201 84Z" fill="${dk}"/>`;
  const nearArm=(cl&&short?limbSVG('M114 130C124 146 144 152 164 151',aw-4,sk)+limbSVG('M114 130C120 140 128 146 138 149',aw+1,mix(sh,'#ffffff',.08)):limbSVG('M114 130C124 146 144 152 164 151',aw,cl?mix(sh,'#ffffff',.08):sk))+limbSVG('M162 151L208 149',aw-6,cl&&!short?mix(sh,'#ffffff',.08):sk)+`<path d="M206 142C214 139 222 141 230 144C234 146 233 150 229 150L231 153C232 156 228 158 224 157L208 156Z" fill="${sk}"/><path d="M219 149h9" stroke="${dk}" stroke-width="1.700" stroke-linecap="round"/>`+(cl&&!short?`<path d="M205 142.500V155.500" stroke="${shD}" stroke-width="3.500" stroke-linecap="round"/>`:'');
  let up=ang?(p.loaded?`<rect x="20" y="78" width="200" height="72" rx="20" fill="#fff"/><rect x="20" y="78" width="56" height="72" rx="20" fill="#e3ecf2"/>`:`<rect x="98" y="136" width="118" height="36" rx="17" fill="#eef1f6"/><rect x="98" y="156" width="118" height="16" rx="8" fill="#cfd7e3"/>`):'';
  up+=`<g transform="${hT}">${hb}</g>${farArm}`+limbSVG(kid?'M76 110L100 110':'M80 108L104 109',kid?17:19,dk);
  const tor=F?'M94 112C92 94 102 84 118 83C140 82 156 90 174 91C194 91 208 88 224 88V138C206 139 192 136 176 136C154 137 140 143 118 142C102 141 95 130 94 112Z':'M92 112C90 92 100 81 118 80C150 78 190 86 224 89V138C190 143 150 146 118 144C101 143 93 132 92 112Z';
  const trim={ tee:`<path d="M96 98C105 103 105 118 97 124" stroke="${shD}" stroke-width="4" fill="none"/>`, stripe:[112,132,152,172].map(x=>`<path d="M${x} ${81+(x-112)*.08}V${143-(x-112)*.06}" stroke="#fff" stroke-width="7" opacity=".85"/>`).join(''), blouse:`<path d="M94 97L116 109L97 118Z" fill="${shH}"/><path d="M116 109H224" stroke="${shD}" stroke-width="2"/>`, shirt:`<path d="M94 95L110 108L96 119Z" fill="${shH}"/><path d="M110 108H224" stroke="${shD}" stroke-width="2"/>${[130,154,178,202].map(x=>`<circle cx="${x}" cy="112" r="1.900" fill="${shH}"/>`).join('')}`,
    vest:`<path d="M93 96L122 109L94 122Z" fill="#fff"/><path d="M98 90C104 82 110 80 118 80C150 78 190 86 218 88V106L122 107ZM98 132C104 142 110 144 118 144C150 146 190 143 218 139V112L122 111Z" fill="#6d7a94"/>`, cardi:`<path d="M93 98L112 105H224V113H112L94 120Z" fill="#fff8ea"/><path d="M94 96L113 104H224M95 122L113 114H224" stroke="${shH}" stroke-width="3" fill="none"/>${[132,156,180,204].map(x=>`<circle cx="${x}" cy="119" r="2.300" fill="${shH}"/>`).join('')}`, hood:`<path d="M88 92C102 88 110 98 108 111S102 132 90 128C84 118 84 102 88 92Z" fill="${shD}"/><path d="M109 104H128M109 116H126" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>`, jacket:`<path d="M93 92L108 106L95 112ZM94 124L108 111L95 108Z" fill="${shH}"/><path d="M108 109H224" stroke="#e6ebf2" stroke-width="2.600"/>`, mil:`<rect x="110" y="82" width="82" height="60" rx="12" fill="#4b553a"/><rect x="122" y="90" width="20" height="18" rx="5" fill="#6d7857"/><rect x="148" y="91" width="20" height="18" rx="5" fill="#6d7857"/><rect x="122" y="116" width="46" height="18" rx="5" fill="#6d7857"/>` };
  let to=`<path d="${tor}" fill="${cl?sh:sk}"/>`+(cl?trim[L.top]||trim.tee:F?`<path d="M118 83C136 82 148 87 158 90V137C146 139 134 143 118 142C122 124 122 100 118 83Z" fill="#fff"/><path d="M98 98H120M100 130H120" stroke="#fff" stroke-width="6"/>`:`<circle cx="136" cy="96" r="2.800" fill="${dk}"/><circle cx="136" cy="127" r="2.800" fill="${dk}"/><path d="M112 94C117 98 118 104 116 108" stroke="${dk}" stroke-width="2" fill="none" stroke-linecap="round"/>`)+(cl?'':`<path d="M192 111q3 2 0 4" stroke="${dk}" stroke-width="2.200" fill="none" stroke-linecap="round"/>`)+`<path d="M203 87.500C212 88 220 88.500 228 90V138C220 139 212 139.500 203 139.500Z" fill="${pants}"/><path d="M204 88V139" stroke="${old&&F?pD:'#2b3044'}" stroke-width="5"/>`;
  if (L.belly&&!(S&&S.data.born)) to+=`<path d="M136 116C132 82 152 60 176 60S216 82 212 116C206 134 142 134 136 116Z" fill="${cl?mix(sh,'#ffffff',.18):mix(sk,'#ffffff',.12)}"/><path d="M146 116C156 126 190 126 202 114" stroke="${cl?shD:dk}" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".6"/>`;
  if (p.vasoNow>.2&&!cl&&!p.def.nohive) to+=[[114,94],[146,118],[164,98],[126,124],[182,124],[188,100]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="8" ry="5" fill="#ea5f4d" opacity=".45"/>`).join('');
  if (p.def.c&&p.def.c.otx) to+=p.dev.seal?`<rect x="120" y="108" width="28" height="25" rx="8" fill="#eaf6fb" opacity=".94" stroke="#8fc0d4" stroke-width="1.700"/><circle cx="134" cy="120" r="4" fill="#b3352b"/>`:`<ellipse cx="134" cy="119" rx="10" ry="6.500" fill="#b3352b"/>${limbSVG('M140 122C146 130 146 138 142 144',5,'#d3392d')}`;
  if (p.find.abd&&!cl) to+=`<ellipse cx="172" cy="100" rx="15" ry="8" fill="#7a5490" opacity=".42"/>`;
  if (p.dev.cooling) to+=[[100,88],[100,134],[206,112]].map(([x,y])=>`<rect x="${x-9}" y="${y-7}" width="20" height="14" rx="6" fill="#cfeeff" stroke="#7cc4ea" stroke-width="1.800"/><path d="M${x-3} ${y}h8M${x+1} ${y-4}v8" stroke="#4fa9dc" stroke-width="1.500" stroke-linecap="round"/>`).join('')+[[128,78],[158,76],[186,82],[142,150],[180,146]].map(([x,y])=>`<path d="M${x} ${y}q-5 7 0 9q5 -2 0 -9z" fill="#6cc3f2"/>`).join('');
  if (p.mon.ecg) to+=[[108,94],[110,130],[170,100]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5.500" fill="#fff" stroke="#c9d0d8" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="2" fill="#8c96a3"/>`).join('');
  if (p.dev.aed) to+=`<g fill="#fff" stroke="#ff6b4a" stroke-width="2.200"><rect x="102" y="88" width="26" height="19" rx="7"/><rect x="156" y="116" width="27" height="19" rx="7"/></g><path d="M116 91l-4 6h6l-3 6M170 119l-4 6h6l-3 6" stroke="#ff6b4a" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (p.dev.binder) to+=`<rect x="204" y="84" width="19" height="59" rx="8" fill="#3f6fb5"/><rect x="205" y="104" width="17" height="14" rx="4" fill="#ffc93c"/>`;
  to+=nearArm;
  if (p.mon.nibp) to+=`<rect x="134" y="138" width="27" height="25" rx="8" fill="#3f6fb5"/><path d="M141 144h13" stroke="#9cc1ee" stroke-width="3" stroke-linecap="round"/>`;
  if (p.mon.spo2) to+=`<rect x="220" y="140" width="19" height="13" rx="6" fill="#2f3850"/><circle cx="232" cy="146.500" r="2.500" fill="#ff6b5a"/>`;
  up+=cpr?`<g class="cprz">${to}</g>`:p.ar||p.v.rr<2?to:`<g class="br" style="animation-duration:${(60/rr).toFixed(2)}s">${to}</g>`;
  if (p.dev.iv) up+=`<path d="M184 70C204 30 194 0 190 -20" stroke="#bfe3f2" stroke-width="2.800" fill="none"/><rect x="175" y="66" width="18" height="13" rx="5" fill="#fff" stroke="#cfe0e8"/>`+(p.dev.bag?`<g transform="translate(179 -46)"><rect width="22" height="30" rx="8" fill="#f3fbfe" stroke="#a9cfdf" stroke-width="1.500"/><rect y="${28-24*p.dev.bag.left/p.dev.bag.ml}" x="2" width="18" height="${24*p.dev.bag.left/p.dev.bag.ml}" rx="5" fill="#9fdaf0"/></g>`:'');
  if (p.find.fx) up+=limbSVG('M170 66C176 60 182 60 188 66',4,'#c2564b'); if (p.splinted) up+=`<rect x="150" y="60" width="62" height="24" rx="10" fill="#ff9a4d"/><path d="M167 60v24M194 60v24" stroke="#fff" stroke-width="5"/>`;
  up+=`<g transform="${hT}">${hd}</g>`;
  if (p.dev.bvm) up+=`<path d="M70 92L60 74" stroke="#dcecf4" stroke-width="9" stroke-linecap="round"/><g class="br" style="animation-duration:${(60/p.dev.bvm.rate).toFixed(1)}s"><path d="M62 82C54 88 40 84 28 74C18 66 20 54 32 52C46 50 62 58 66 68C68 74 67 79 62 82Z" fill="#3f86e0"/><path d="M32 60C40 57 50 61 56 67" stroke="#9cc6f7" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
  // 옆에서 처치하는 대원
  let mb='', mf='', mz=''; if (S&&!ang) { const at=Object.values(S.actors).map(a=>{ const t=a.task, h=a.hold; if (h&&h.p===p.i) return [a.id,h.k==='bvm'?'head':'chest',h.k]; if (t&&t.p===p.i&&ACT[t.id]&&!['scene','move'].includes(ACT[t.id].cat)) return [a.id,ACT[t.id].cat==='airway'||['cspine','collar'].includes(t.id)?'head':'chest',t.id]; return null; }).filter(Boolean).sort((a,b)=>(b[2]==='cpr')-(a[2]==='cpr')); ['head','chest'].forEach(sl=>{ const a=at.find(x=>x[1]===sl); if (a) { const [b,f]=medicSVG(castIdx(a[0]),sl,a[2],a[0]==='me'?myLook():castLook(a[0])); mb+=b; mf+=f; } }); }
  if (p.care) { const [b,f]=medicSVG(meIdx(),'chest','care',{ uni:myLook().scrub||'#1f9a8c', vest:'', bare:true }), g=x=>`<g transform="translate(${p.care} 0)">${x}</g>`; mz=g(`<path d="M166 90V200M216 90V200" stroke="#1c6f66" stroke-width="30"/><path d="M150 206C150 196 160 192 172 194V206ZM200 206C200 196 210 192 222 194V206Z" fill="#fff"/>`)+g(b.slice(b.indexOf('</g>')+4)); mf+=g(f); }
  const bl=p.dev.blanket?`<path d="M152 78C216 66 330 70 372 76C396 80 398 146 372 152C320 162 212 162 152 154C142 130 142 102 152 78Z" fill="#ffd27d"/><path d="M152 78C160 102 160 130 152 154C160 156 168 156 176 157C184 130 184 100 176 74C168 75 160 76 152 78Z" fill="#ffe7b8"/><path d="M236 72C242 100 240 132 234 158M304 72C310 100 308 132 302 156" stroke="#e9b04c" stroke-width="2.800" opacity=".7" fill="none" stroke-linecap="round"/>`:'';
  const legT=p.posture==='legs'?'rotate(-15 214 118)':'', hot=HOTS.map(([r,d])=>p.mat?'':`<path class="hot" data-r="${r}" d="${d}" tabindex="0" role="button" aria-label="${EXAM_NAME[r]} 검진"/>`), side=p.posture==='recovery'||p.posture==='left', child=kid?'translate(58 42) scale(.7)':old?'translate(10 7) scale(.95)':'';
  const kit=p.loaded||p.mat?'':`<g transform="translate(300 42)"><ellipse cx="38" cy="50" rx="46" ry="6" fill="#1a1030" opacity=".12"/><path d="M22 10C22 -4 54 -4 54 10" stroke="#23283a" stroke-width="5" fill="none"/><rect x="0" y="8" width="76" height="42" rx="11" fill="#f2604a"/><path d="M0 34H76V39C76 45 71 50 65 50H11C5 50 0 45 0 39Z" fill="#d84a36"/><path d="M0 33H76" stroke="#ffd66b" stroke-width="5"/><path d="M24 21h7l4-7 6 14 4-7h7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const base=p.mat?`<ellipse cx="208" cy="206" rx="196" ry="9" fill="#0d2b2a" opacity=".16"/><path d="M52 160V200M364 160V200M52 186H364" stroke="#c9a27a" stroke-width="11" stroke-linecap="round"/><rect x="6" y="126" width="404" height="40" rx="16" fill="#157f76"/><rect x="6" y="118" width="404" height="34" rx="16" fill="#2fae9f"/>${ang?'':'<rect x="24" y="90" width="66" height="44" rx="16" fill="#fff"/><path d="M26 120C30 132 84 132 88 120" stroke="#d5e6e4" stroke-width="5" fill="none" stroke-linecap="round"/>'}`:p.dev.board?`<path d="M20 112H388C398 112 402 122 400 134C398 148 392 154 382 154H24C12 154 6 146 6 134S10 112 20 112Z" fill="#ffb84a"/><path d="M24 133h16M368 133h16" stroke="#d98a17" stroke-width="7" stroke-linecap="round"/>`:p.loaded?`<rect x="0" y="118" width="406" height="46" rx="18" fill="#54688a"/><rect x="4" y="96" width="398" height="60" rx="22" fill="#fff"/><path d="M4 136H402V134C402 146 392 156 380 156H26C14 156 4 146 4 134Z" fill="#dde8ef"/>`:`<ellipse cx="208" cy="148" rx="190" ry="17" fill="#1a1030" opacity=".14"/>`;
  const pool=p.def.thigh?`<path d="M232 138C256 130 306 132 318 144C326 156 296 164 266 163C238 162 218 150 232 138Z" fill="#b3352b" opacity=".9"/>`:amp?`<path d="M322 128C348 118 388 120 398 134C404 148 382 160 354 160C326 160 310 150 310 142C310 136 314 131 322 128Z" fill="#b3352b" opacity=".9"/>`:p.def.c&&p.def.c.otx?`<ellipse cx="136" cy="156" rx="28" ry="7" fill="#b3352b" opacity=".8"/>`:'';
  const pin=l=>p.pin&&!!p.pin[2]===!!l?`<g class="pin"><circle cx="${p.pin[0]}" cy="${p.pin[1]}" r="24" fill="#e5352b" opacity=".4"/><circle cx="${p.pin[0]}" cy="${p.pin[1]}" r="8" fill="#e5352b" stroke="#fff" stroke-width="3"/></g>`:'';
  const strap=p.loaded?`<path d="M184 ${ang?96:82}C190 104 190 136 184 156M298 80C304 100 304 136 298 156" stroke="#ff6b4a" stroke-width="9" fill="none"/>`:'';
  return `<svg viewBox="-20 ${ang?-86:-52} 440 ${(ang?258:232)+(p.mat?36:0)}" preserveAspectRatio="xMidYMax meet" role="${p.mat?'img':'group'}" aria-label="${p.mat?'치료대 위의 환자':'환자 전신. 부위를 누르면 검진합니다.'}"><g id="pbody">${kid&&mz?`<g transform="translate(26 10)">${mz}</g>`:mz}${kit}${kid?`<g transform="translate(26 10)">${mb}</g>`:mb}<g transform="${child}">${base}${pool}<g class="${sz?'sz':cold?'shv':''}"><g transform="${side?'translate(0 34) scale(1 .76)':''}"><g transform="${legT}">${legs}${hot[6]+hot[7]}${pin(1)}</g><g transform="rotate(${ang} 214 118)">${up}${hot.filter((x,i)=>i<6||i>7).join('')}${pin(0)}</g>${bl}</g></g>${strap}</g>${kid?`<g transform="translate(26 10)">${mf}</g>`:mf}</g></svg>`;
}
function neoSVG(p){
  const sk=skinOf(p), dk=mix(sk,'#a3472f',.3), w=p.dev.blanket, cry=p.c.vig>.55, [,hd]=headG(p), lim=d=>`<path d="${d}" stroke="${sk}" stroke-width="17" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="-20 -52 430 232" preserveAspectRatio="xMidYMax meet" role="img" aria-label="신생아"><g id="pbody"><ellipse cx="205" cy="134" rx="146" ry="28" fill="#1a1030" opacity=".12"/><path d="M84 44C150 18 270 20 326 44C346 80 344 112 320 142C260 158 150 158 88 138C66 110 66 72 84 44Z" fill="#fff"/><path d="M96 54C160 34 260 34 314 54" stroke="#cfe6f0" stroke-width="5" fill="none" stroke-linecap="round"/>${lim(`M192 70C196 ${cry?44:58} ${cry?206:214} ${cry?34:50} ${cry?222:230} ${cry?30:50}`)}${lim(`M192 116C200 ${cry?142:130} 214 ${cry?148:138} 232 ${cry?148:136}`)}${lim(`M262 76C284 ${cry?54:62} 300 ${cry?58:68} 306 ${cry?76:84}`)}${lim(`M262 108C284 ${cry?130:122} 300 ${cry?124:116} 308 102`)}<g class="${p.v.rr>5?'br':''}" style="animation-duration:${(60/Math.max(8,p.v.rr)).toFixed(2)}s"><path d="M166 92C166 66 190 58 224 60C258 62 276 74 276 92S258 122 224 124C190 126 166 118 166 92Z" fill="${sk}"/><path d="M178 112C204 122 244 120 268 106" stroke="${dk}" stroke-width="3" fill="none" opacity=".3" stroke-linecap="round"/><circle cx="200" cy="80" r="2.200" fill="${dk}"/><circle cx="200" cy="104" r="2.200" fill="${dk}"/></g><path d="M250 80H282C288 88 288 98 282 106H250C246 98 246 88 250 80Z" fill="#f4fbff" stroke="#cfe3ee" stroke-width="1.500"/><g transform="translate(131 92) rotate(-90) scale(.86) translate(-60 -64)">${hd}</g>${w?'<path d="M104 58C88 74 88 110 104 126L86 122C72 104 72 80 86 62Z" fill="#8fc6e2"/>':''}${p.dev.cord?'<path d="M252 92C320 90 326 48 330 32C338 4 366 2 402 6" stroke="#d3c2e2" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M256 92C318 88 324 48 328 32" stroke="#f0a3b4" stroke-width="2" fill="none"/>':'<rect x="243" y="88" width="14" height="8" rx="3" fill="#ffc93c"/>'}${w?`<path d="M184 54C230 42 300 44 324 62C336 90 332 114 318 132C276 146 226 142 184 130C172 104 172 78 184 54Z" fill="#a9d9ee"/><path d="M200 60C230 52 280 54 306 66M198 124C230 132 276 132 304 122" stroke="#fff" stroke-width="3.500" fill="none" opacity=".7" stroke-linecap="round"/>`:''}${p.dev.bvm?'<path d="M148 88V60" stroke="#3b4452" stroke-width="6"/><path d="M148 62C136 58 134 44 137 34C140 24 156 24 159 34C162 44 160 58 148 62Z" fill="#3a93bd"/>':''}${p.mon.spo2?'<rect x="224" y="138" width="16" height="12" rx="5" fill="#3a4150"/>':''}</g></svg>`;
}
const basePt=(look,o)=>({ def:{ look, ...o }, ar:null, v:{ gcs:15, rr:16, spo2:98, sbp:120, temp:36.6 }, c:{ fb:0, anx:0, seiz:false, secret:0, edema:0, glu:100, vig:.4 }, dev:{}, mon:{}, find:{}, painNow:0, lossNow:0, vasoNow:0, clothed:true, neo:!!(o&&o.neo) });
const patFace=q=>faceSVG(basePt({ ...q.look, blood:false, droop:false },{ age:q.age, sex:q.sex, neo:q.neo }));
/* --- 구급대원 캐릭터 6명 : 얼굴과 머리는 저마다 다르고, 제복·자세·표정은 모두 같다 --- */
const EMT_UNI='#2b3a63', EMT_VEST='#ff6b3d';
const CHARS=[
  { hs:'curtain', look:{ hair:'#3b2a27', skin:'#fbd3b2' }, sex:'M', bg:'#a5e3d6' },
  { hs:'swept', look:{ hair:'#232833', skin:'#dd9560' }, sex:'M', bg:'#ffc77d', shades:true },
  { hs:'cap', look:{ hair:'#25232a', skin:'#f9c9a3' }, sex:'M', bg:'#4a7aa3' },
  { hs:'bangs', look:{ hair:'#2d2527', skin:'#fdd6bf' }, sex:'F', bg:'#f8d37a' },
  { hs:'beret', look:{ hair:'#33272a', skin:'#fcd0b6' }, sex:'F', bg:'#f47f6b' },
  { hs:'plait', look:{ hair:'#25252d', skin:'#fccfb6' }, sex:'F', bg:'#d3a6ff' } ].map(c=>({ ...c, uni:EMT_UNI, vest:EMT_VEST }));
/* [뒷머리, 얼굴과 앞머리, 어깨 앞으로 내려오는 머리] */
function charHead(c){
  const F=c.sex==='F', sk=c.look.skin, dk=mix(sk,'#b0482c',.26), ln=mix(sk,'#7a3524',.55), hr=c.look.hair, hi=mix(hr,'#ffffff',.17), lo=mix(hr,'#0c0810',.3), ink='#2a1d1c';
  const H=(d,k='',f=hr)=>`<path d="${d}" fill="${f}"/>${k?`<path d="${k}" fill="none" stroke="${hi}" stroke-width="1.700" stroke-linecap="round" opacity=".75"/>`:''}`;
  let back='', over='', front='';
  if (c.hs==='curtain') front=H('M28 63C24 57 23 50 25 43C22 30 31 17 44 16C49 10 58 9 63 13C75 8 87 15 90 25C98 32 98 46 95 52C95 57 94 60 92 63C91 57 90 53 87 49C77 47 67 39 62 25C58 38 46 48 34 49C31 53 29 58 28 63Z','M62 25C61 20 59 17 56 15M45 22C38 28 34 36 34 43M54 24C50 33 44 40 38 44M70 20C80 25 86 33 88 42M68 27C72 35 78 41 84 44');
  if (c.hs==='swept') front=H('M29 62C25 54 25 46 27 41L19 39L27 32L22 24L33 24L34 14L44 17L49 6L58 13L70 4L73 12L86 8L86 17L98 20L94 28L102 36L96 42C97 50 95 56 91 62C90 54 88 48 85 44C70 47 50 46 38 42C32 47 30 54 29 62Z','M40 23C36 27 34 32 34 37M54 17C49 23 46 30 47 37M69 13C63 20 60 28 61 38M83 17C77 23 74 30 75 39M92 28C88 31 86 35 86 40');
  if (c.hs==='cap') front=H('M28 62C26 55 26 48 28 43H92C94 48 94 55 92 62C91 57 90 53 88 50H32C30 53 29 57 28 62Z')+`<path d="M26 47C22 22 39 9 60 9S98 22 94 47C81 40 39 40 26 47Z" fill="#26262d"/><path d="M60 10V41M42 14C37 22 35 32 36 42M78 14C83 22 85 32 84 42" stroke="#45454f" stroke-width="1.500" fill="none"/><rect x="56.500" y="6.500" width="7" height="4" rx="2" fill="#3a3a44"/><path d="M25 46C38 38 82 38 95 46C99 49 99 54 95 55C80 47 40 47 25 55C21 54 21 49 25 46Z" fill="#17171c"/><path d="M33 47C48 42 72 42 87 47" stroke="#4a4a55" stroke-width="1.500" fill="none" stroke-linecap="round"/>`;
  // 소생실 사람들 : 뒤로 묶은 머리, 짧은 머리
  if (c.hs==='bun') { back=`<circle cx="94" cy="34" r="14" fill="${hr}"/><path d="M86 30C90 26 98 26 102 31" stroke="${hi}" stroke-width="1.700" fill="none" stroke-linecap="round" opacity=".75"/>`+H('M27 62C21 28 39 10 60 10S99 28 93 62C94 72 90 80 86 84H34C30 80 26 72 27 62Z','',lo); front=H('M28 70C20 52 24 30 40 19C56 8 82 12 91 30C98 44 96 60 91 72C92 60 88 48 79 39C71 33 66 29 62 25C57 38 44 46 36 52C31 58 29 64 28 70Z','M62 25C62 20 65 16 70 14M52 19C42 25 33 36 30 50'); }
  if (c.hs==='short') front=H('M28 61C22 34 36 13 60 12C84 11 99 32 92 61C91 53 89 47 85 42C76 44 66 40 58 34C52 41 44 45 36 46C31 50 29 55 28 61Z','M58 34C56 27 58 20 62 16M44 22C38 28 34 34 33 41');
  if (c.hs==='bangs') { back=H('M23 60C16 26 36 8 60 8S104 26 97 60C99 82 103 104 105 130H15C17 104 21 82 23 60Z','',lo);
    front=H('M27 70C21 34 37 12 60 12S99 34 93 70C92 60 91 54 88 49C85 51 81 51 78 48C74 52 68 52 64 48C60 52 54 52 50 48C46 52 41 52 37 49C31 54 28 61 27 70Z','M60 13C54 22 50 33 50 46M61 13C65 24 66 34 64 46M47 18C40 26 36 36 37 47M74 18C80 26 82 36 78 46');
    over=H('M27 62C22 76 21 92 17 108C12 126 17 146 27 162C30 160 31 157 31 154C34 157 37 158 41 158C35 146 36 134 38 122C40 106 33 88 27 62Z','M26 86C24 102 22 118 25 138M31 102C31 118 29 132 33 146')+H('M93 62C98 76 100 90 103 104C105 114 104 122 99 130C95 128 92 125 91 121C89 112 90 106 88 98C88 86 90 74 93 62Z','M95 84C97 96 99 106 98 118'); }
  if (c.hs==='beret') { back=H('M25 52C17 62 25 72 18 82C10 92 20 100 14 110C8 122 18 132 28 134H92C102 132 112 122 106 110C100 100 110 92 102 82C95 72 103 62 95 52Z','M21 88C17 96 24 102 20 112M99 88C103 96 96 102 100 112',hr);
    front=H('M28 68C23 52 25 42 30 36H90C95 42 97 52 92 68C91 57 86 49 78 45C69 43 63 41 60 37C57 41 51 43 42 45C34 49 29 57 28 68Z','M60 37C52 40 42 42 36 48M60 37C68 40 78 42 84 48')+`<path d="M74 9L79 2" stroke="#dccfb4" stroke-width="4" stroke-linecap="round"/><path d="M19 36C14 18 40 4 66 6C92 8 110 26 104 42C102 50 92 50 84 46C68 38 44 38 30 44C23 46 20 42 19 36Z" fill="#f6ecd8"/><path d="M29 44C44 37 70 37 86 47C93 50 101 50 104 42C96 42 90 38 82 35C64 28 40 30 27 38C24 41 26 45 29 44Z" fill="#e2d5ba"/><path d="M32 21C42 13 54 11 64 12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`; }
  if (c.hs==='plait') { back=H('M25 60C18 28 38 9 61 9S104 28 96 60C98 76 95 88 86 96C78 92 76 88 74 84H34C28 80 26 72 25 60Z','',lo);
    front=H('M28 78C19 56 22 32 38 19C54 6 82 10 92 28C101 44 98 66 90 82C93 66 90 50 80 39C72 32 66 28 62 24C58 38 44 46 36 54C31 61 29 69 28 78Z','M62 24C62 19 65 15 70 13M54 18C42 25 32 37 29 52M50 28C42 34 35 42 32 50M74 18C86 25 92 38 93 52');
    const P=[[25,92,0],[21,105,1],[25,118,0],[22,131,1],[26,143,0]];
    over=H('M27 68C20 76 17 84 19 92C24 98 32 96 35 90C33 82 30 76 27 68Z')+P.map(([x,y,r])=>`<g transform="translate(${x} ${y}) rotate(${r?-24:24})"><ellipse rx="12" ry="8.500" fill="${hr}" stroke="${lo}" stroke-width="1"/><path d="M-7 -1C-3 -5 3 -5 7 -1M-6 3C-2 0 3 0 6 3" stroke="${hi}" stroke-width="1.500" fill="none" stroke-linecap="round" opacity=".8"/></g>`).join('')+`<rect x="19" y="150" width="14" height="5" rx="2.500" fill="${EMT_VEST}"/><path d="M20 154C16 162 20 170 27 173C33 168 35 161 32 154Z" fill="${hr}"/>`; }
  let o=[-1,1].map(s=>`<g transform="translate(${60+s*31.500} 66) scale(${s} 1)"><path d="M-4 -9C4 -13 9 -6 7 1C6 8 1 11 -4 9Z" fill="${sk}"/><path d="M0 -5C4 -6 5 -2 3 1C2 3 1 4 0 5" fill="none" stroke="${dk}" stroke-width="1.700" stroke-linecap="round"/></g>`).join('')+`<path d="M29 54C29 32 42 22 60 22S91 32 91 54${F?'C92 80 75 103 60 103S28 80':'C92 82 79 104 60 104S28 82'} 29 54Z" fill="${sk}"/>`;
  o+=[38,82].map(x=>`<ellipse cx="${x}" cy="79" rx="7" ry="4.500" fill="#ff6f61" opacity="${F?.32:.16}"/>`).join('');
  o+=[-1,1].map(s=>`<g transform="translate(${60+s*14.500} 64) scale(${s} 1)"><path d="M-8 1C-6 -5 -2 -7 2 -6.500C6 -6 8 -3 8.500 0C6 5 3 6 0 6S-6 4 -8 1Z" fill="#fff"/><circle cx="0" cy="-.3" r="5.500" fill="${ink}"/><path d="M-8.500 .8C-6 -5.500 -2 -7.500 2 -7C6 -6.500 8.500 -3.500 ${F?'10.500 -2.500':'9 -.5'}" fill="none" stroke="${ink}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>${F?`<path d="M7 -5L10 -7" stroke="${ink}" stroke-width="1.600" stroke-linecap="round"/>`:''}<path d="M-7.500 -14C-3 -17 4 -17.500 10 -13.500C4 -${F?15:14} -2 -${F?14.500:13.300} -7 -${F?12.300:11}Z" fill="${mix(hr,'#5a3a30',.15)}" stroke="${mix(hr,'#5a3a30',.15)}" stroke-linejoin="round"/></g><circle cx="${62+s*14.500}" cy="61.500" r="1.700" fill="#fff"/>`).join('');
  o+=`<path d="M58.500 70C57.500 74 56.500 76 57 77.500C58 79.300 61 79.300 63 78" stroke="${ln}" stroke-width="1.800" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/><path d="M52 87.500C56 91.500 64 91.500 68 87.500" stroke="${F?'#d1555a':'#a9523f'}" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M57.500 95.500Q60 96.500 62.500 95.500" stroke="${dk}" stroke-width="1.500" fill="none" stroke-linecap="round"/>`;
  if (c.shades) o+=`<path d="M29 58L36 57M91 58L84 57" stroke="#1d222c" stroke-width="3.500"/><path d="M32 54C42 52 52 53 60 56C68 53 78 52 88 54C90 62 86 73 76 73C68 73 64 68 62 63Q60 61 58 63C56 68 52 73 44 73C34 73 30 62 32 54Z" fill="#242a36"/><path d="M38 68L48 56M43 70L53 58M68 68L78 56M73 70L83 58" stroke="#8b9bb0" stroke-width="2.600" stroke-linecap="round" opacity=".55"/>`;
  return [back, o+front, over];
}
/* 여섯 명이 똑같이 입는 응급구조사 제복 : 남색 근무복, 반사띠 조끼, 무전기. 옷에는 로고와 국기를 넣지 않는다 */
function charBust(c, pt){
  const u=c.uni, d=mix(u,'#0e1222',.3), h=mix(u,'#ffffff',.16), v=c.vest, sk=c.look.skin, dk=mix(sk,'#b0482c',.3), neck=`<path d="M50 80H70V98C66 105 54 105 50 98Z" fill="${sk}"/><path d="M50 86C55 94 65 94 70 86V92C65 99 55 99 50 92Z" fill="${dk}" opacity=".5"/>`;
  // 물리치료과에서는 청록 치료복으로 갈아입는다
  const sc=c.scrub||'#1f9a8c', sd=c.scrub?mix(c.scrub,'#0e1222',.3):'#0f7469'; if (pt) return `${neck}<path d="M13 126C13 107 25 101 46 96C53 104 67 104 74 96C95 101 107 107 107 126Z" fill="${sc}"/><path d="M46 96L60 114L74 96C68 103 52 103 46 96Z" fill="${sk}"/><path d="M43 97L60 118L77 97" stroke="${sd}" stroke-width="4" fill="none" stroke-linejoin="round"/><path d="M22 126C22 119 23 114 25 110M98 126C98 119 97 114 95 110" stroke="${sd}" stroke-width="1.800" fill="none" stroke-linecap="round"/>`;
  return `<path d="M50 80H70V98C66 105 54 105 50 98Z" fill="${sk}"/><path d="M50 86C55 94 65 94 70 86V92C65 99 55 99 50 92Z" fill="${dk}" opacity=".5"/><path d="M13 126C13 107 25 101 46 96C53 104 67 104 74 96C95 101 107 107 107 126Z" fill="${u}"/>
  <path d="M35 99L46 96L58 126H27C28 115 30 106 35 99ZM85 99L74 96L62 126H93C92 115 90 106 85 99Z" fill="${v}"/><path d="M28.600 113.500H53.300L55.500 119.500H27.500ZM91.400 113.500H66.700L64.500 119.500H92.500Z" fill="#f4f7fa"/><path d="M28 116.500H54.400M92 116.500H65.600" stroke="#ffd43b" stroke-width="1.800"/>
  <path d="M46 95L60 108L52 115L40 99ZM74 95L60 108L68 115L80 99Z" fill="${h}" stroke="${d}" stroke-width=".8" stroke-linejoin="round"/><path d="M60 108V126" stroke="${d}" stroke-width="1.800"/><path d="M22 126C22 119 23 114 25 110M98 126C98 119 97 114 95 110" stroke="${d}" stroke-width="1.800" fill="none" stroke-linecap="round"/>
  <path d="M39 98V91" stroke="#171c2b" stroke-width="2" stroke-linecap="round"/><rect x="35" y="97" width="9" height="14" rx="2.600" fill="#171c2b"/><path d="M37.500 101h4M37.500 104h4" stroke="#8a96b0" stroke-width="1.300" stroke-linecap="round"/>`;
}
function charFace(i, pt, o){ const c=o?{ ...CHARS[i], ...o }:CHARS[i], [hb,h,ov]=charHead(c), t='translate(12 5) scale(.8)';
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="${c.bg}"/><g transform="${t}">${hb}</g><g transform="translate(-7.200 -13) scale(1.120)">${charBust(c,pt)}</g><g transform="${t}">${h}${ov}</g></svg>`; }
const charCache={}, facePic=i=>{ const pt=dept()==='pt', k=i+(pt?'p':''); return charCache[k]=charCache[k]||charFace(i,pt); }, meIdx=()=>clamp(Math.round(+Profile.v2.face||0),0,CHARS.length-1);
// 소생실 간호사는 남은 캐릭터가 맡는다
const castIdx=id=>typeof ER!=='undefined'&&ER&&ERL[id]?erIdx()[id]:crewIdx(id), castLook=id=>typeof ER!=='undefined'&&ER&&ERL[id]?erLook(id):0;
// 동료는 내가 고르지 않은 캐릭터가 맡는다
const crewIdx=id=>id==='me'?meIdx():[2,5,0].filter(i=>i!==meIdx())[id==='kim'?0:1], crewFace=id=>id==='me'?mePic():facePic(crewIdx(id));

function arrowOf(p, k){                         // 30초 전과 견준 방향
  let a, b; if (k === 'sbp') { const L = (p.mh||{}).sbp||[]; if (L.length < 2) return ''; a = L[L.length-2].v; b = L[L.length-1].v; if (S.t - L[L.length-1].t > 90) return ''; }
  else { const L = p.tr||[]; if (L.length < 6 || p.ar) return ''; a = L[Math.max(0,L.length-7)][k]; b = Math.round(p.v[k]); if (a === null || a === undefined || !liveVal(p,k) || !liveVal(p,k).live) return ''; }
  const d = b - a; return Math.abs(d) < (VS_STEP[k]||5) ? '' : `<em class="ar">${d > 0 ? '▲' : '▼'}</em>`;
}
const prevRun = id => RUNS().filter(r => r.c === id).pop() || null;
function impactOf(e, pts){                       // 그 판단 뒤 2분 동안 환자 수치가 실제로 어떻게 움직였는지
  const p = pts[e.p < 0 ? 0 : e.p]; if (!p || e.p < 0) return ''; const T = p.trend, a = T.filter(d => d.t <= e.t).pop() || T[0], W = T.filter(d => d.t > e.t && d.t <= e.t+120); if (!a || W.length < 4) return '';
  const lo = k => Math.round(Math.min(...W.map(d => d[k]))), A = k => Math.round(a[k]), o = []; if (a.hr && W.some(d => d.hr === 0)) return '이 뒤 2분 안에 심정지가 왔습니다.';
  if (A('spo2') - lo('spo2') >= 3) o.push(`SpO₂ ${A('spo2')} → ${lo('spo2')}%`); if (a.sbp > 0 && A('sbp') - lo('sbp') >= 8) o.push(`수축기 혈압 ${A('sbp')} → ${lo('sbp')}`); if (A('gcs') - lo('gcs') >= 1) o.push(`GCS ${A('gcs')} → ${lo('gcs')}`);
  return o.length ? `이 뒤 2분 동안 ${o.join(', ')}` : '이 뒤 2분 동안 수치는 크게 변하지 않았습니다. 이번에는 괜찮았을 뿐입니다.';
}
const DTX = { 1:['✓','좋아짐','dg'], '-1':['!','나빠짐','db'], 0:['','비슷','de'] };
const actNm = a => a.id === 'depart' && S && S.stuck ? '다시 출발' : a.nm;
const crewSub = id => id === 'me' ? '내가' : `${S.actors[id].name}이`;
const HSAY = { yes:['받을 수 있음','g'], lim:['일부 치료만 가능','y'], no:['받을 수 없음','b'], cant:['치료할 수 없음','b'] };
const HCOST = { easy:0, normal:20, hard:50 };
const ASKQ = { light:'작업등부터 켤까요?', cover:'제가 비를 가리고 있을까요?', space:'물건을 치워 자리를 만들까요?', door:'구조대를 부르시겠어요?', gearchk:'산소랑 배터리를 확인할까요?', ppe:'장갑이랑 마스크부터 챙길까요?', scene:'들어가기 전에 주변부터 살펴보시겠어요?', mech:'주변에 단서가 있는지 제가 둘러볼까요?', count:'환자마다 급한 순서를 정하시겠어요?', support:'구급차를 한 대 더 부를까요?', collat:'같이 온 분께 제가 여쭤볼까요?', avpu:'먼저 환자분께 말을 걸어 보시겠어요?', pulsebr:'숨과 맥박을 같이 확인해 볼까요?', bleed:'피 나는 곳부터 찾아볼까요?', cspine:'제가 머리를 잡고 있을까요?', airway:'기도가 열려 있는지 볼까요?', breath:'숨 쉬는 걸 제가 볼까요?', circ:'맥박이랑 피부 상태를 볼까요?', disab:'동공을 확인할까요?', expose:'옷을 열고 확인할까요?', spo2:'산소포화도 붙일까요?', nibp:'혈압 재 볼까요?', ecg:'심전도 붙일까요?', ecg12:'12유도 심전도를 찍을까요?', etco2:'이산화탄소 센서를 달까요?', temp:'체온 재 볼까요?', bst:'혈당 재 볼까요?', reass:'처음부터 다시 한번 볼까요?', talk:'환자분께 몇 가지 여쭤보시겠어요?', exam:'몸을 부위별로 살펴볼까요?', lung:'숨소리를 들어 볼까요?', stroke:'얼굴, 팔, 말하기를 확인해 볼까요?', htcl:'고개를 젖혀 기도를 열까요?', jaw:'턱만 밀어 기도를 열까요?', suction:'입안을 흡인할까요?', backblow:'등을 두드려 볼까요?', sweep:'입안에 보이는 걸 꺼낼까요?', opa:'입에 기도기를 넣을까요?', npa:'코에 기도기를 넣을까요?', pos:'자세를 바꿔 드릴까요?', o2:'산소를 드릴까요?', bvm:'앰부백으로 숨을 넣을까요?', sga:'성문외기도기를 준비할까요?', seal:'가슴 상처를 막을까요?', burp:'드레싱 한쪽을 들어 바람을 뺄까요?', cpr:'제가 가슴압박을 할까요?', aed:'제세동기를 붙일까요?', analyze:'리듬을 분석할까요?', press:'제가 상처를 누르고 있을까요?', tq:'지혈대를 감을까요?', tq2:'지혈대를 하나 더 감을까요?', pack:'거즈를 채워 넣을까요?', tqcheck:'지혈대를 다시 확인할까요?', iv:'정맥로를 잡을까요?', fluid:'수액을 연결할까요?', collar:'경추보호대를 댈까요?', binder:'골반 고정대를 감을까요?', amput:'잘린 부위를 챙길까요?', warm:'담요를 덮어 드릴까요?', cool:'옷을 벗기고 식힐까요?', safe_sz:'다치지 않게 머리를 받칠까요?', medctl:'의사 선생님께 전화해 보시겠어요?', oralglu:'주스를 드려 볼까요?', ntg:'니트로글리세린을 준비할까요?', ntgown:'환자분 약을 도와드릴까요?', neb:'기관지확장제를 준비할까요?', mdi:'흡입기 쓰는 걸 도와드릴까요?', epipen:'에피네프린 펜을 준비할까요?', dex:'포도당을 준비할까요?', epi:'에피네프린을 준비할까요?', patchoff:'패치를 떼어 낼까요?', ob_exam:'아기가 나오는지 확인할까요?', ob_kit:'분만 세트를 꺼낼까요?', deliver:'아기를 받으시겠어요?', neo_dry:'아기를 닦고 덮어 줄까요?', neo_apgar:'아기 점수를 매길까요?', neo_skin:'아기를 엄마 품에 올릴까요?', cord:'탯줄을 자를까요?', fundus:'배를 마사지할까요?', placenta:'태반이 나오는지 볼까요?', load:'이제 구급차로 모실까요?', ktas:'얼마나 급한지 단계를 정하시겠어요?', askh:'병원에 받을 수 있는지 물어볼까요?', ctr:'상황실에 병원을 찾아 달라고 할까요?', hosp:'어느 병원으로 갈까요?', notify:'병원에 미리 알릴까요?', depart:'이제 출발할까요?', handoff:'의료진에게 넘기시겠어요?' };
let idleT = 0;
const askGap = s => { idleT = -s; };             // 제안을 닫은 뒤에는 잠시 조용히 있는다
function askNow(){
  if (S.diff === 'hard' || S.over || S.paused || S.actors.me.task || S.D.quiet) return null; const free = ['kim','park'].find(k => !actorBusy(k)), h = hintNow(), N = S.askN || (S.askN = {}), p = P();
  if (h.sw !== undefined) return { k:'sw', sp:free||'kim', see:h.t, say:'그쪽부터 보시겠어요?', sw:h.sw, t:S.t };
  const id = h.act.find(i => i !== 'reass' && !(S.t - N[i] < 60)) || (h.w > 15 && !(S.t - N.reass < 120) && h.act.includes('reass') ? 'reass' : null); if (!id) return null; const a = ACT[id], by = a.crew && !softOf(a,p,'kim').length ? free : null;
  return { k:id, id, p:p.i, by, sp:by||free||'kim', see:h.w >= 55 ? h.see[0]||h.t : '', say:ASKQ[id]&&pickLine([ASKQ[id], ...(ASKV2[id]||[])], 1)||`${a.nm.replace(/ \(.*\)/,'')}, ${by ? '할까요?' : '하시겠어요?'}`, t:S.t, par:parOf(id,p) };
}
function askPush(o){ if (S && S.diff !== 'hard' && !S.over) S.ask = { t:S.t, p:P().i, sp:['kim','park'].find(k => !actorBusy(k))||'kim', see:'', ...o }; }
const SKIP_FIND = ['spo2','nibp','ecg','etco2','temp','bst','reass'];
function recFinds(p){ const m = new Map(); S.log.forEach(l => { const a = l.id && ACT[l.id]; if (!a || l.p !== p.i || l.k === 'bad' || SKIP_FIND.includes(l.id) || !(['primary','exam','vitals'].includes(a.cat) || ['mech','ob_exam','neo_apgar'].includes(l.id))) return; m.set(l.id === 'exam' ? l.text.slice(0,16) : l.id, l); }); return [...m.values()].reverse(); }
const recTalk = p => Object.entries(p.known).flatMap(([k,L]) => L.map(x => ({ ...x, k })));
function timers(p){                              // 다시 볼 때 : 잰 값으로만 급한지 판단한다
  const L = [], add = (k,n,t0,d,why) => L.push({ k:`${k}${Math.round(t0)}`, n, t0, d, left:t0+d-S.t, why }), med = n => p.meds.filter(m => m.n.includes(n)).pop();
  if (p.ar && p.ar.seen) { const a = p.ar, e = med('에피네프린'), h = cprActor(p); if (a.analyzed) add('rh','리듬 다시 분석',a.analyzed,120,'2분마다'); if (h) add('sw','압박할 사람 바꾸기',S.t-h.hold.t,120,'2분마다'); if (e) add('ep','에피네프린 다시 판단',e.t,180,'3~5분마다'); }
  else if (!p.neo) { const m = p.m, bad = m.sbp && m.sbp.v < 100 || m.spo2 && m.spo2.v < 94 || m.gcs && m.gcs.g < 14 || p.arHist; if (p.lastRe) add('re','전체 재평가',p.lastRe,bad ? 300 : 900,bad ? '불안정하면 5분마다' : '안정적이면 15분마다'); [['니트로','약 넣은 뒤 혈압과 통증'],['포도당','약 넣은 뒤 혈당과 의식'],['에피네프린','약 넣은 뒤 숨과 혈압'],['알부테롤','약 넣은 뒤 숨소리'],['살부타몰','약 넣은 뒤 숨소리']].forEach(([n,t]) => { const x = med(n); if (x && !(p.lastRe > x.t + 60)) add('md'+n,t,x.t,300,'5분 뒤'); }); }
  if (S.hq && S.hq.ctr && !S.hq.ctr.done) add('ct','상황실 회신',S.hq.ctr.t,55,'1분쯤'); return L.sort((a,b) => a.left - b.left);
}
const CFACE = { 'EF-01':['M29 crew tee','F34 pony tee'], 'EF-02':['pt','M57 side vest'], 'EF-03':['F27 bob blouse','M24 part shirt'], 'EF-04':['F67 perm cardi','M63 side shirt'], 'EF-05':['F20 bob hood','M22 spike hood'], 'EF-06':['M70 recede cardi','F55 perm cardi'], 'EF-07':['F31 wave jacket','M45 side shirt'], 'EF-08':['M39 part shirt','pt0'], 'EF-09':['M80 bald cardi','F72 perm cardi'], 'EF-10':['M23 crew tee','F36 bob jacket'],
  'EF-11':['M33 side shirt','M26 spike tee'], 'EF-12':['F34 bob tee','F63 perm cardi'], 'EF-13':['F48 wave cardi','pt'], 'EF-14':['M21 crew mil','M27 crew mil'], 'EF-15':['M41 part jacket','M35 crew shirt'], 'EF-16':['M55 side vest','M38 crew tee'], 'EF-17':['M50 recede tee','F48 bob cardi'], 'EF-18':['F39 pony hood','M44 side jacket'], 'EF-19':['F45 bob shirt','M77 bald cardi'], 'EF-20':['F56 perm shirt','F38 pony shirt'],
  'EF-21':['M48 side vest','M27 crew tee'], 'EF-22':['pt','M62 side shirt'], 'EF-23':['F65 perm cardi','M50 recede tee'], 'EF-24':['M58 side jacket','M33 crew jacket'], 'EF-25':['M60 side vest','M24 crew tee'], 'EF-26':['M40 crew tee','F29 pony tee'], 'EF-27':['M52 side vest','M37 crew tee'], 'EF-28':['M50 crew vest','M45 side shirt'], 'EF-29':['M52 side vest','M44 crew vest'], 'EF-30':['F57 bob jacket','M48 crew jacket'], 'EF-31':['M40 crew tee','M28 crew tee'], 'EF-32':['F34 pony shirt','F33 bob cardi']
};
const lightOf = t => { const [h,m] = t.split(':').map(Number), x = h + m/60; return x < 5.4 || x >= 19.5 ? 'night' : x < 7.6 ? 'dawn' : x >= 17 ? 'dusk' : 'day'; };
const sayTime = t => { const [h,m] = t.split(':').map(Number); return `${h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'} ${h%12||12}시${m ? ` ${m}분` : ''}`; };
const cqMix = (n, s) => { const r = mulberry((s ^ 0x3c91d) >>> 0), a = Array.from({ length:n }, (_,i) => i); for (let i = n-1; i > 0; i--) { const j = Math.floor(r()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };   // 맞는 답이 늘 맨 위에 오지 않게 섞는다
const cqVeh = q => q.d.veh || ({ plant:'van_plant' })[unitOf(q.c)] || 'ambulance', cqRoad = q => q.d.road || ({ camp:'hill', tactical:'hill' })[q.c.env] || 'city';
const facts = q => q.ask.map(id => { const x = q.d.q.find(z => z[0] === id); return { t:x[2], r:x[3] || callSay(q.c, x[1], x[4]), w:x[1] === 'n' ? q.d.near : q.d.who }; });
const WAYIC = { flat:'road', stairs:'stairs', lift:'lift', rough:'slope', slope:'slope', deck:'sea' };
function siteVis(a, p){ const f = S.fld; if (a.id === 'light') return f.dark && !f.lit && onSite(p); if (a.id === 'cover') return f.out && !!WETW[f.wx] && !f.cover && onSite(p); if (a.id === 'space') return f.tight && !f.space && onSite(p); if (a.id === 'door') return shutNow(); if (a.id === 'ride') return S.trans; if (a.id === 'gearchk') return gearOn() && !p.neo; return true; }
function tcLine(c, x0, y0, x1, y1, w, f){ const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); c.fillStyle = f; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0)*i/n - w/2), Math.round(y0 + (y1 - y0)*i/n - w/2), w, w); }
const PXD = {"cases":{"EF-01":{"rain":0,"props":[],"people":[["EF-01",128,56]],"pt":[{"pose":"lie","st":"out","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-02":{"rain":0,"props":[],"people":[],"pt":[{"pose":"sit","st":"pain","kid":0,"lie":[22,170],"sit":[62,104],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-03":{"rain":0,"props":[],"people":[["EF-03",2,60]],"pt":[{"pose":"sit","st":"dysp","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-04":{"rain":0,"props":[],"people":[["EF-04",124,58]],"pt":[{"pose":"sit","st":"conf","kid":0,"lie":[22,170],"sit":[30,118],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-05":{"rain":0,"props":[],"people":[],"pt":[{"pose":"sit","st":"dysp","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-06":{"rain":0,"props":[],"people":[["EF-06",6,32]],"pt":[{"pose":"lie","st":"ok","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-07":{"rain":1,"props":[["car",98,64],["scooter",0,92],["cone",4,136],["cone",172,140],["blood",18,212]],"people":[],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-08":{"rain":0,"props":[],"people":[],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]},{"pose":"sit","st":"pain","kid":0,"lie":[22,170],"sit":[0,82],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-09":{"rain":0,"props":[],"people":[["EF-09",128,58]],"pt":[{"pose":"sit","st":"dysp","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-10":{"rain":0,"props":[["knife",6,158]],"people":[["EF-10",130,58]],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-11":{"rain":0,"props":[],"people":[],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-12":{"rain":0,"props":[],"people":[["EF-12",2,58]],"pt":[{"pose":"lie","st":"seize","kid":1,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","seize","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-13":{"rain":0,"props":[],"people":[],"pt":[{"pose":"sit","st":"pain","kid":0,"lie":[22,170],"sit":[112,118],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-14":{"rain":0,"props":[["blood2",40,214]],"people":[["EF-14",60,66]],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-15":{"rain":0,"props":[],"people":[["EF-15",-6,58]],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-16":{"rain":0,"props":[],"people":[["EF-16",10,72]],"pt":[{"pose":"sit","st":"conf","kid":0,"lie":[22,170],"sit":[112,124],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-17":{"rain":0,"props":[],"people":[],"pt":[{"pose":"sit","st":"dysp","kid":0,"lie":[22,170],"sit":[58,102],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-18":{"rain":0,"props":[],"people":[["EF-18",126,56]],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-19":{"rain":0,"props":[],"people":[],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-20":{"rain":0,"props":[],"people":[["EF-20",4,30]],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-21":{"rain":0,"props":[["bottles",84,150]],"people":[["EF-21",-4,54]],"pt":[{"pose":"lie","st":"conf","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-22":{"rain":0,"props":[],"people":[],"pt":[{"pose":"sit","st":"ok","kid":0,"lie":[22,170],"sit":[66,124],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-23":{"rain":0,"props":[],"people":[["EF-23",4,34]],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}],"cover":[["door_closed",0,0]]},"EF-24":{"rain":0,"props":[],"people":[],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-25":{"rain":0,"props":[["blood",24,158]],"people":[["EF-25",126,58]],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-26":{"rain":0,"props":[["tank",24,150]],"people":[["EF-26",128,56]],"pt":[{"pose":"sit","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-27":{"rain":0,"props":[],"people":[["EF-27",118,58]],"pt":[{"pose":"lie","st":"weak","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]},{"pose":"sit","st":"conf","kid":0,"lie":[22,170],"sit":[0,82],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-28":{"rain":0,"props":[],"people":[["EF-28",2,54]],"pt":[{"pose":"lie","st":"out","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-29":{"rain":0,"props":[["jack",84,132]],"people":[["EF-29",124,58]],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}],"over":[["plate",16,162]]},"EF-30":{"rain":0,"props":[["backpack",6,126]],"people":[["EF-30",130,56]],"pt":[{"pose":"lie","st":"pain","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-31":{"rain":0,"props":[["ring",10,138]],"people":[["EF-31",128,38]],"pt":[{"pose":"lie","st":"out","kid":1,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]},"EF-32":{"rain":0,"props":[],"people":[["EF-32",78,28]],"pt":[{"pose":"lie","st":"out","kid":0,"lie":[22,170],"sit":[62,120],"lieS":["ok","pain","dysp","conf","weak","out","weak_open","out_open"],"sitS":["ok","pain","dysp","conf","weak","out"]}]}},"wear":{"adult_lie":["gauze","gauze_thigh","gauze_leg","gauze_head","tq","tq_thigh","binder","seal","pads","leads","ice","blanket","collar","cuff","spo2","iv","cannula","mask","sga","bvm","seal_flank","splint_leg","splint_arm","board","ett","gauze_arm","tq_arm","gauze_hand","bvm0"],"adult_sit":["leads","blanket","collar","cuff","spo2","iv","cannula","mask","ice"],"child_lie":["gauze","gauze_thigh","gauze_leg","gauze_head","tq","tq_thigh","binder","seal","pads","leads","ice","blanket","collar","cuff","spo2","iv","cannula","mask","sga","bvm","seal_flank","splint_leg","splint_arm","board","ett","bvm0"],"child_sit":["leads","blanket","collar","cuff","spo2","iv","cannula","mask","ice"]},"crew":{"c0":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"c1":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"c2":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"c3":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"c4":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"c5":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"d":{"h":122,"p":{"stand":[0,122],"radio":[1,122]}},"kcg_f":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"kcg_m":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"mt_f":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"mt_m":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"n":{"h":122,"p":{"stand":[0,122],"write":[1,122]}},"n2":{"h":122,"p":{"stand":[0,122],"write":[1,122]}},"plant_f":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}},"plant_m":{"h":122,"p":{"stand":[0,122],"radio":[1,122],"write":[2,122]}}},"prop":{"door_closed":[0,0,197,250],"ambulance":[0,250,156,96],"van_plant":[0,346,156,96],"van_icu":[0,442,156,96],"plate":[156,442,76,90],"boat_side":[0,538,170,84],"heli_side":[0,622,176,84],"scooter":[0,706,116,76],"car":[0,782,150,72],"police_car":[0,854,150,72],"logo_emt_round":[150,854,72,72],"stretcher":[0,926,150,66],"logo_emt":[0,992,113,62],"flag_kr":[113,992,92,62],"o2":[205,992,20,58],"tank":[225,992,22,56],"monitor":[0,1054,50,46],"monitor_vf":[50,1054,50,46],"monitor_flat":[100,1054,50,46],"backpack":[150,1054,36,44],"suction":[186,1054,34,40],"bag":[0,1100,54,38],"ampbox":[54,1100,44,36],"cone":[98,1100,22,34],"logo_emt_small":[120,1100,63,34],"jack":[183,1100,34,34],"blood2":[0,1138,66,26],"newborn":[66,1138,44,26],"mark_star":[110,1138,25,25],"blood":[135,1138,54,24],"ring":[189,1138,40,24],"flag_kr_small":[0,1164,32,22],"bottles":[32,1164,34,16],"knife":[66,1164,30,10]},"win":{"amb":[73,37,149,69]},"cl":{"CL-1":{"at":[60,112],"S":["ok","pain","weak"]},"CL-2":{"at":[60,112],"S":["ok","pain","weak"]},"CL-3":{"at":[60,112],"S":["ok","pain","weak"]},"CL-4":{"at":[60,112],"S":["ok","pain","weak"]},"CL-5":{"at":[60,112],"S":["ok","pain","weak"]},"CL-6":{"at":[60,112],"S":["ok","pain","weak"]},"CL-7":{"at":[60,112],"S":["ok","pain","weak"]},"CL-8":{"at":[60,112],"S":["ok","pain","weak"]}},"img":{"bg/EF-01":"bg/EF-01|197|250","pp/EF-01":"pp/EF-01|76|136","lie/EF-01_1":"lie/EF-01_1|158|576","sit/EF-01_1":"sit/EF-01_1|76|672","bg/EF-02":"bg/EF-02|197|250","lie/EF-02_1":"lie/EF-02_1|158|576","sit/EF-02_1":"sit/EF-02_1|76|672","bg/EF-03":"bg/EF-03|197|250","pp/EF-03":"pp/EF-03|76|136","lie/EF-03_1":"lie/EF-03_1|158|576","sit/EF-03_1":"sit/EF-03_1|76|672","bg/EF-04":"bg/EF-04|197|250","pp/EF-04":"pp/EF-04|76|136","lie/EF-04_1":"lie/EF-04_1|158|576","sit/EF-04_1":"sit/EF-04_1|76|672","bg/EF-05":"bg/EF-05|197|250","lie/EF-05_1":"lie/EF-05_1|158|576","sit/EF-05_1":"sit/EF-05_1|76|672","bg/EF-06":"bg/EF-06|197|250","pp/EF-06":"pp/EF-06|76|136","lie/EF-06_1":"lie/EF-06_1|158|576","sit/EF-06_1":"sit/EF-06_1|76|672","bg/EF-07":"bg/EF-07|197|250","lie/EF-07_1":"lie/EF-07_1|158|576","sit/EF-07_1":"sit/EF-07_1|76|672","bg/EF-08":"bg/EF-08|197|250","lie/EF-08_1":"lie/EF-08_1|158|576","sit/EF-08_1":"sit/EF-08_1|76|672","lie/EF-08_2":"lie/EF-08_2|158|576","sit/EF-08_2":"sit/EF-08_2|76|672","bg/EF-09":"bg/EF-09|197|250","pp/EF-09":"pp/EF-09|76|136","lie/EF-09_1":"lie/EF-09_1|158|576","sit/EF-09_1":"sit/EF-09_1|76|672","bg/EF-10":"bg/EF-10|197|250","pp/EF-10":"pp/EF-10|76|136","lie/EF-10_1":"lie/EF-10_1|158|576","sit/EF-10_1":"sit/EF-10_1|76|672","bg/EF-11":"bg/EF-11|197|250","lie/EF-11_1":"lie/EF-11_1|158|576","sit/EF-11_1":"sit/EF-11_1|76|672","bg/EF-12":"bg/EF-12|197|250","pp/EF-12":"pp/EF-12|76|136","lie/EF-12_1":"lie/EF-12_1|158|648","sit/EF-12_1":"sit/EF-12_1|76|672","bg/EF-13":"bg/EF-13|197|250","lie/EF-13_1":"lie/EF-13_1|158|576","sit/EF-13_1":"sit/EF-13_1|76|672","bg/EF-14":"bg/EF-14|197|250","pp/EF-14":"pp/EF-14|76|112","lie/EF-14_1":"lie/EF-14_1|158|576","sit/EF-14_1":"sit/EF-14_1|76|672","bg/EF-15":"bg/EF-15|197|250","pp/EF-15":"pp/EF-15|76|136","lie/EF-15_1":"lie/EF-15_1|158|576","sit/EF-15_1":"sit/EF-15_1|76|672","bg/EF-16":"bg/EF-16|197|250","pp/EF-16":"pp/EF-16|76|136","lie/EF-16_1":"lie/EF-16_1|158|576","sit/EF-16_1":"sit/EF-16_1|76|672","bg/EF-17":"bg/EF-17|197|250","lie/EF-17_1":"lie/EF-17_1|158|576","sit/EF-17_1":"sit/EF-17_1|76|672","bg/EF-18":"bg/EF-18|197|250","pp/EF-18":"pp/EF-18|76|136","lie/EF-18_1":"lie/EF-18_1|158|576","sit/EF-18_1":"sit/EF-18_1|76|672","bg/EF-19":"bg/EF-19|197|250","lie/EF-19_1":"lie/EF-19_1|158|576","sit/EF-19_1":"sit/EF-19_1|76|672","bg/EF-20":"bg/EF-20|197|250","pp/EF-20":"pp/EF-20|76|136","lie/EF-20_1":"lie/EF-20_1|158|576","sit/EF-20_1":"sit/EF-20_1|76|672","bg/EF-21":"bg/EF-21|197|250","pp/EF-21":"pp/EF-21|76|136","lie/EF-21_1":"lie/EF-21_1|158|576","sit/EF-21_1":"sit/EF-21_1|76|672","bg/EF-22":"bg/EF-22|197|250","lie/EF-22_1":"lie/EF-22_1|158|576","sit/EF-22_1":"sit/EF-22_1|76|672","bg/EF-23":"bg/EF-23|197|250","pp/EF-23":"pp/EF-23|76|136","lie/EF-23_1":"lie/EF-23_1|158|576","sit/EF-23_1":"sit/EF-23_1|76|672","bg/EF-24":"bg/EF-24|197|250","lie/EF-24_1":"lie/EF-24_1|158|576","sit/EF-24_1":"sit/EF-24_1|76|672","bg/EF-25":"bg/EF-25|197|250","pp/EF-25":"pp/EF-25|76|136","lie/EF-25_1":"lie/EF-25_1|158|576","sit/EF-25_1":"sit/EF-25_1|76|672","bg/EF-26":"bg/EF-26|197|250","pp/EF-26":"pp/EF-26|76|136","lie/EF-26_1":"lie/EF-26_1|158|576","sit/EF-26_1":"sit/EF-26_1|76|672","bg/EF-27":"bg/EF-27|197|250","pp/EF-27":"pp/EF-27|76|136","lie/EF-27_1":"lie/EF-27_1|158|576","sit/EF-27_1":"sit/EF-27_1|76|672","lie/EF-27_2":"lie/EF-27_2|158|576","sit/EF-27_2":"sit/EF-27_2|76|672","bg/EF-28":"bg/EF-28|197|250","pp/EF-28":"pp/EF-28|76|136","lie/EF-28_1":"lie/EF-28_1|158|576","sit/EF-28_1":"sit/EF-28_1|76|672","bg/EF-29":"bg/EF-29|197|250","pp/EF-29":"pp/EF-29|76|136","lie/EF-29_1":"lie/EF-29_1|158|576","sit/EF-29_1":"sit/EF-29_1|76|672","bg/EF-30":"bg/EF-30|197|250","pp/EF-30":"pp/EF-30|76|136","lie/EF-30_1":"lie/EF-30_1|158|576","sit/EF-30_1":"sit/EF-30_1|76|672","bg/EF-31":"bg/EF-31|197|250","pp/EF-31":"pp/EF-31|76|136","lie/EF-31_1":"lie/EF-31_1|158|576","sit/EF-31_1":"sit/EF-31_1|76|672","bg/EF-32":"bg/EF-32|197|250","pp/EF-32":"pp/EF-32|76|136","lie/EF-32_1":"lie/EF-32_1|158|576","sit/EF-32_1":"sit/EF-32_1|76|672","bg/amb":"bg/amb|197|250","bg/er":"bg/er|197|250","bg/station":"bg/station|197|250","bg/fail_car":"bg/fail_car|197|170","bg/fail_fall":"bg/fail_fall|197|170","bg/fail_knife":"bg/fail_knife|197|170","bg/fail_gun":"bg/fail_gun|197|170","bg/fail_fire":"bg/fail_fire|197|170","bg/fail_hit":"bg/fail_hit|197|170","bg/fail_dead":"bg/fail_dead|197|170","bg/fail_law":"bg/fail_law|197|170","bg/fail_gas":"bg/fail_gas|197|170","bg/fail_shock":"bg/fail_shock|197|170","bg/fail_water":"bg/fail_water|197|170","wear/adult_lie":"wear/adult_lie|158|2088","wear/adult_sit":"wear/adult_sit|76|1008","wear/child_lie":"wear/child_lie|158|1872","wear/child_sit":"wear/child_sit|76|1008","crew/c0":"crew/c0|76|366","crew/c1":"crew/c1|76|366","crew/c2":"crew/c2|76|366","crew/c3":"crew/c3|76|366","crew/c4":"crew/c4|76|366","crew/c5":"crew/c5|76|366","crew/d":"crew/d|76|244","crew/kcg_f":"crew/kcg_f|76|366","crew/kcg_m":"crew/kcg_m|76|366","crew/mt_f":"crew/mt_f|76|366","crew/mt_m":"crew/mt_m|76|366","crew/n":"crew/n|76|244","crew/n2":"crew/n2|76|244","crew/plant_f":"crew/plant_f|76|366","crew/plant_m":"crew/plant_m|76|366","prop":"prop|256|1186","rig/up":"rig/up|76|2600","rig/legs":"rig/legs|76|900","rig/a_ems":"rig/a_ems|100|2730","rig/a_civ":"rig/a_civ|100|2730","rig/a_civ1":"rig/a_civ1|100|2730","rig/a_mil":"rig/a_mil|100|2730","rig/a_n":"rig/a_n|100|2730","rig/a_n2":"rig/a_n2|100|2730","rig/a_kcg":"rig/a_kcg|100|2730","rig/a_plant":"rig/a_plant|100|2730","rig/a_mt":"rig/a_mt|100|2730","rig/bag":"rig/bag|22|84","rig/trunk":"rig/trunk|158|432","rig/iv":"rig/iv|16|96"},"rig":{"set":{"c0":[0,0,"ems"],"c1":[1,0,"ems"],"c2":[2,0,"ems"],"c3":[3,0,"ems"],"c4":[4,0,"ems"],"c5":[5,0,"ems"],"v0":[6,1,"civ"],"v1":[7,2,"civ1"],"v2":[8,1,"civ"],"v3":[9,1,"civ"],"v4":[10,1,"civ"],"v5":[11,1,"civ"],"t0":[12,3,"mil"],"t1":[13,3,"mil"],"t2":[14,3,"mil"],"t3":[15,3,"mil"],"t4":[16,3,"mil"],"t5":[17,3,"mil"],"n":[18,4,"n"],"n2":[19,5,"n2"],"kcg_m":[20,6,"kcg"],"kcg_f":[21,6,"kcg"],"plant_m":[22,7,"plant"],"plant_f":[23,7,"plant"],"mt_m":[24,8,"mt"],"mt_f":[25,8,"mt"]},"arm":["press0","press1","press2","press3","press4","bvm0","bvm1","bvm2","work0","work1","work2","sideL0","sideL1","sideL2","sideR0","sideR1","sideR2","rest","radio","write0","write1"]}};
/* =====================================================================
   14. 도트 무대 : 배경, 옆 사람, 대원, 환자, 장비를 가로 197칸 그림판에 겹쳐 그린다
   환자의 상태를 읽어서 그리기만 하고 바꾸지 않는다. 그림이 아직 없는 장면은 예전 그림(SVG)으로 그린다
   그림 묶음은 5c_pixdata.js 에 있고 art/pack.py 가 만든다. 좌표는 모두 그림판의 칸 번호다
   ===================================================================== */
const PXI = {}, PXW = 197, PXH = 250; let pxNew = 0;
const pxHas = k => !!PXD.img[k];
function pxImg(k){ let i = PXI[k]; if (!i) { if (!PXD.img[k]) return null; i = PXI[k] = new Image(); i.onload = () => { i.ok = 1; pxNew++; }; i.src = PXD.img[k]; } return i.ok ? i : null; }
const pxCase = id => PXD.cases[id], pxPt = p => { const c = pxCase(S.sc.id); return c && c.pt[p.i]; };
// 지금 환자가 있는 곳의 배경. 없으면 예전 그림을 쓴다
const pxRideK = () => S.fld && S.fld.ride || 'amb', pxBg = p => p.loaded ? S.arrived ? 'bg/er' : 'bg/' + pxRideK() : `bg/${S.sc.id}`;
const pxOn = p => !!S && !!pxCase(S.sc.id) && pxHas(pxBg(p)) && (p.neo || !!pxPt(p));

/* --- 환자의 모습 --- */
function pxState(p){
  const g = avpu(p); if (p.ar || g === 'U') return 'out'; if (p.c.seiz) return 'seize'; if (g === 'P') return 'weak';
  if (p.c.fb > .5 || p.spasmNow > .3 || p.c.edema > .4 || p.c.tptx > .4 || p.v.rr > 29 || p.c.lung > .4 && p.v.spo2 < 92) return 'dysp'; if (g === 'V') return p.v.gcs < 11 ? 'weak' : 'conf'; return p.painNow > 3.5 ? 'pain' : 'ok';
}
const pxPose = p => !p.ar && (p.posture === 'sit' || p.posture === 'fowler') ? 'sit' : 'lie';
const PXG = { 'EF-07':{ tq:['tq'], g:['gauze'] }, 'EF-14':{ tq:['tq_thigh'], g:['gauze_thigh'], seal:'seal_flank' }, 'EF-15':{ g:['gauze_leg','gauze_head'] }, 'EF-25':{ tq:['tq_arm'], g:['gauze_arm'] }, 'EF-28':{ g:['gauze_hand'] }, 'EF-30':{ sp:'splint_leg' } };
function pxWears(p, pose){                         // 몸에 붙은 장비. 아래에 깔리는 것부터
  const d = p.dev, m = p.mon, G = p.i === (S.sc.focus||0) ? PXG[S.sc.id] || {} : {}, L = [];
  if (d.press || d.pack || d.dress) L.push(...(G.g||[])); if (d.tq) L.push(...(G.tq||[])); if (d.binder) L.push('binder'); if (p.splinted) L.push(G.sp || 'splint_arm'); if (d.seal) L.push(G.seal || 'seal');
  L.push(d.aed ? 'pads' : m.ecg ? 'leads' : ''); if (d.cooling) L.push('ice'); if (d.blanket) L.push('blanket'); if (d.collar) L.push('collar'); if (m.nibp) L.push('cuff'); if (m.spo2) L.push('spo2'); if (d.iv) L.push('iv');
  L.push(d.ett ? S.sc.id === 'EF-32' ? '' : 'ett' : d.sga ? 'sga' : '', d.bvm ? pose === 'sit' ? 'mask' : 'bvm' : d.vent || d.sga || d.ett ? '' : d.o2 ? d.o2.type === 'nc' ? 'cannula' : 'mask' : '');
  return L.filter(Boolean);
}
const pxBuf = document.createElement('canvas'), pxTmp = document.createElement('canvas'); pxBuf.width = pxTmp.width = 158; pxBuf.height = pxTmp.height = 112;
// 환자 한 명을 임시 판에 그린다. 옷을 연 가슴 그림은 처진 상태로만 있어서 몸통만 가져다 붙인다. 들것판은 몸과 함께 움직이면 안 되므로 여기 넣지 않는다
function pxBody(p, q, key, st, pose, wears){
  const im = pxImg(`${pose}/${key}`); if (!im) return 0; const c = pxBuf.getContext('2d'), L = q[pose + 'S'], w = pose === 'lie' ? 158 : 76, h = pose === 'lie' ? 72 : 112, at = s => Math.max(0, L.indexOf(s)); c.clearRect(0, 0, 158, 112); c.imageSmoothingEnabled = false;
  c.drawImage(im, 0, at(L.includes(st) ? st : 'weak')*h, w, h, 0, 0, w, h);
  if (pose === 'lie' && (!p.clothed || wears.some(x => x === 'pads' || x === 'leads' || x.startsWith('seal')))) c.drawImage(im, 70, at(st === 'out' ? 'out_open' : 'weak_open')*h + 18, 51, 37, 70, 18, 51, 37);
  if (S && S.sc.tut) { const g = pxImg('tu/arm'); if (g) c.drawImage(g, 0, (p.dev.dress ? 2 : p.dev.press ? 1 : 0)*112, 76, 112, 0, 0, 76, 112); }
  wears.forEach(k => pxWear(c, q, pose, k, 0, 0)); return h;
}
function pxWear(c, q, pose, k, x, y){ const f = `${q.kid ? 'child' : 'adult'}_${pose}`, n = (PXD.wear[f] || []).indexOf(k), im = pxImg('wear/' + f), w = pose === 'lie' ? 158 : 76, h = pose === 'lie' ? 72 : 112; if (im && n >= 0) c.drawImage(im, 0, n*h, w, h, x, y, w, h); }
const pxBelly = p => p && p.def && p.def.preg ? 1 : 0;
// 숨쉬기 : 몸통 모양 안쪽만 위아래로 벌어진다. lv 0 내쉼, 1 윗가슴, 2 가슴 전체, 3 깊은 숨. 팔, 들것, 바닥, 그림자는 그대로다
function pxRise(c, src, sy, x, y, kind, lv){
  const m = pxImg('rig/trunk'); if (!lv || !m) return; const T = pxTmp.getContext('2d'), d = lv > 2 ? 2 : 1; T.imageSmoothingEnabled = false; T.globalCompositeOperation = 'source-over'; T.clearRect(0, 0, 158, 112);
  T.drawImage(src, 0, sy + d, 158, 36, 0, 0, 158, 36); T.drawImage(src, 0, sy + 36 - d, 158, 36, 0, 36, 158, 36); T.globalCompositeOperation = 'destination-in'; T.drawImage(m, 0, (kind*2 + (lv === 1 ? 1 : 0))*72, 158, 72, 0, 0, 158, 72); T.globalCompositeOperation = 'source-over'; c.drawImage(pxTmp, 0, 0, 158, 72, x, y, 158, 72);
}
// 앉은 환자는 가슴 위쪽이 한두 칸 올라간다. 허리 줄을 한 번 더 그려 틈이 생기지 않는다
function pxLift(c, x, y, d){ if (d) c.drawImage(pxBuf, 0, 0, 76, 62, x, y - d, 76, 62); for (let i = 0; i < d; i++) c.drawImage(pxBuf, 0, 62, 76, 1, x, y + 61 - i, 76, 1); c.drawImage(pxBuf, 0, d ? 62 : 0, 76, d ? 50 : 112, x, y + (d ? 62 : 0), 76, d ? 50 : 112); }
// 시간이 흐른 만큼만 숨을 진행시킨다. 호흡수가 바뀌어도 가슴이 튀지 않는다
const pxPh = new WeakMap(); let pxPrev = 0, pxDt = 0;
const pxStep = t => { pxDt = clamp(t - pxPrev, 0, .3); pxPrev = t; };
function pxPhase(o, k, rate){ let m = pxPh.get(o); if (!m) pxPh.set(o, m = {}); m[k] = ((m[k] || 0) + pxDt*rate/60) % 1; return m[k]; }
function pxAir(p, src){ if (p.ar || p.v.rr < 2) return 0; const f = pxPhase(src || p, 'rr', Math.min(44, p.v.rr)), a = f < .4 ? f/.4 : f < .85 ? 1 - (f - .4)/.45 : 0, w = .5 - .5*Math.cos(a*Math.PI); return Math.round(w*(p.v.rr > 27 ? 3 : 2)); }
const pxSqz = (o, rate) => { const f = pxPhase(o, 'bag', rate || 10)*60/(rate || 10); return f < .25 ? 1 : f < .85 ? 2 : f < 1.1 ? 1 : 0; };
const pxPress = t => { const f = (t % .545)/.545; return Math.round((.5 - .5*Math.cos(f*Math.PI*2))*4); };      // 1분에 110번. 누른 깊이 0에서 4칸

/* --- 대원 --- */
const PXR = new Set(['medctl','askh','notify','support','ctr','hosp','ktas','depart']), PXWR = new Set(['talk','collat','mech','count']), PXHD = new Set(['cspine','collar','avpu','disab','stroke','pulsebr','bst']), PXLG = new Set(['tq','tq2','pack','press','bleed','dress','splint','cms','amput','tqcheck']);
const pxCrewSet = a => { const i = crewIdx(a), u = unitOf(S.sc), s = CHARS[i].sex === 'F' ? 'f' : 'm', tu = S.sc.tut && a === 'me' ? 'v' + i : '', U = { kcg:'kcg_', plant:'plant_' }[u] || (S.sc.unit === 'special' && S.sc.uni) || ''; return [tu, U && `${U}${s}`, `c${i}`, s].find(k => k && PXD.crew[k]) || s; };
// 누가 어디서 무엇을 하는지. k : cpr 압박, bvm 환기, hold 머리 고정, work 처치, radio, write, rest
function pxCrew(p){
  const out = [], add = (a, want, k) => out.push({ id:a.id, set:pxCrewSet(a.id), want, k });
  Object.values(S.actors).filter(a => !a.off && !(a.id === 'park' && parkDrives())).forEach(a => { const h = a.hold, t = a.task, id = t && t.id;
    if (h && h.p === p.i) return add(a, h.k === 'cpr' ? 'chest' : 'head', h.k === 'cspine' ? 'hold' : h.k); if (h) return;
    if (t) { if (t.p !== p.i || !ACT[id] || id === 'scene' || id === 'ppe') return; return add(a, PXR.has(id) || PXWR.has(id) ? 'legs' : ACT[id].cat === 'airway' || PXHD.has(id) ? 'head' : PXLG.has(id) && (p.def.limbBleed || p.def.amp) ? 'legs' : 'chest', PXR.has(id) ? 'radio' : PXWR.has(id) ? 'write' : 'work'); }
    if (a.id !== 'park' && (p.done.avpu || p.loaded) || pxAt.key === pxKeyOf(p) && pxAt.m[a.id]) add(a, a.id === 'me' ? 'chest' : 'legs', 'rest'); });
  const N = { cpr:0, bvm:1, hold:2, work:3, radio:4, write:4, rest:5 }; return out.sort((a, b) => N[a.k] - N[b.k]);
}
// 자리 : 어깨가 닿지 않게 50칸 가까이 벌린다. 한번 앉은 자리는 끝까지 지킨다. 새로 온 사람이나 일을 쉬는 사람 때문에 옮기지 않는다
// 가슴압박은 가슴 옆, 환기와 머리 고정은 머리맡에서만 할 수 있으므로 그때만 자리를 바꾸고, 환자 뒤쪽으로 걸어간다
const PXLIE = [{ legs:63, chest:118, head:169 }, { legs:70, chest:126, head:174 }], pxMust = o => o.k === 'cpr' ? 'chest' : o.k === 'bvm' || o.k === 'hold' ? 'head' : '';
let pxAt = {};
function pxPlace(L, M, C, must, first){             // C 자리 이름과 가로 위치. 꼭 필요한 사람, 이미 앉아 있는 사람, 새로 온 사람 차례로 정한다
  const used = {}, take = (o, s) => { o.s = s; used[s] = 1; }, free = () => Object.keys(C).filter(s => !used[s]); Object.keys(M).forEach(id => { if (!L.some(o => o.id === id)) delete M[id]; });
  L.forEach(o => { const s = must(o); if (s && C[s] !== undefined && !used[s]) take(o, s); }); L.forEach(o => { const q = M[o.id]; if (!o.s && q && C[q.s] !== undefined && !used[q.s]) take(o, q.s); });
  L.forEach(o => { if (o.s) return; const q = M[o.id], F = free(); if (!F.length) return; take(o, q ? F.sort((a, b) => Math.abs(C[a] - q.x) - Math.abs(C[b] - q.x))[0] : first(o).find(s => F.includes(s)) || F[0]); }); return L;
}
function pxWalk(L, M){                             // 정한 자리로 옮긴다. 몇 칸이면 몸만 기울이고, 멀면 걷는다(mv). 걷는 동안에는 환자에게 손을 대지 않는다
  const e = 1 - Math.exp(-pxDt*11); L.forEach(o => { let q = M[o.id]; o.tx = o.x; if (!q || q.jump) M[o.id] = { x:o.x, y:o.y, s:o.s }; else { const d = o.x - q.x; q.s = o.s; if (Math.abs(d) > 8 || q.w) { q.w = q.w || Math.abs(d); const v = pxDt*105; q.x = Math.abs(d) <= v ? o.x : q.x + Math.sign(d)*v; if (q.x === o.x) q.w = 0; } else q.x = Math.abs(d) < .6 ? o.x : q.x + d*e;
    q.y += (o.y - q.y)*e; if (Math.abs(q.y - o.y) < .6) q.y = o.y; o.mv = !!q.w; o.y = Math.round(q.y - (q.w ? (pxMust(o) ? 2 : 11)*Math.sin(Math.PI*clamp(Math.abs(o.x - q.x)/q.w, 0, 1)) : 0)); o.x = Math.round(q.x); } }); return L.sort((a, b) => (b.mv ? pxMust(b) ? 1 : 2 : 0) - (a.mv ? pxMust(a) ? 1 : 2 : 0));      // 비켜 주는 사람이 더 뒤로 지나간다
}
const pxKeyOf = p => [S.seed, S.sc.id, p.i, !p.loaded, pxRideK()].join();
function pxSeat(L, pose, kid, x, y, key, v){
  if (pxAt.key !== key) { const old = pxAt.p === S ? pxAt.m : {}; Object.values(old).forEach(q => { q.jump = 1; q.s = ''; }); pxAt = { key, m:old, p:S }; } const M = pxAt.m; if (pxAt.pose !== pose) Object.values(M).forEach(q => q.s = ''); pxAt.pose = pose;
  if (pose === 'lie') { const C = {}; Object.entries(PXLIE[kid ? 1 : 0]).forEach(([k, a]) => C[k] = x - 22 + a); pxPlace(L, M, C, pxMust, o => [o.want, 'chest', 'legs', 'head']).forEach(o => { o.x = o.k === 'bvm' && o.s === 'head' ? Math.max(x + 150, C.head) : C[o.s]; o.y = y - (o.k === 'cpr' ? 54 : o.k === 'bvm' ? 57 : 67); }); }
  else { const m = x + 38, C = {}; [['R', m + 52], ['L', m - 52], ['R2', m + 102], ['L2', m - 102]].forEach(([k, a]) => { if (a > 20 - Math.max(0, v.ox) && a < 178 + Math.max(0, v.ox)) C[k] = a; }); C.back = m;
    pxPlace(L, M, C, () => '', () => ['R', 'L', 'R2', 'L2', 'back']).forEach(o => { o.back = o.s === 'back'; o.x = C[o.s]; o.y = o.back ? y - 62 : y - 6; o.cut = o.back && o.y < v.top - 2; }); }
  return pxWalk(L, M);
}
// 사람 한 명을 다리, 몸통, 팔로 나눠 그린다. 팔은 환자 위에 한 번 더 온전한 모양으로 얹는다
function pxRig(c, set, arm, cx, Y, up, front){
  const R = PXD.rig.set[set] || PXD.rig.set.c0, X = cx - 38, a = pxImg('rig/a_' + R[2]), u = pxImg('rig/up'), l = pxImg('rig/legs'), n = PXD.rig.arm.indexOf(arm), fr = /^(press|bvm|work|side)/.test(arm); if (!a || !u || !l) return;
  if (!front) { c.drawImage(l, 0, R[1]*100, 76, 100, X, Y, 76, 100); c.drawImage(u, 0, R[0]*100, 76, 100, X, Y + up, 76, 100); } if (n >= 0 && fr === !!front) c.drawImage(a, 0, n*130, 100, 130, X - 12, Y + up, 100, 130);
}
const PXWK = [0,1,0,2], PXBED = 165, pxEdges = {};
// 가슴압박을 하는 사람은 환자의 먼 쪽 팔보다 앞, 가슴보다 뒤에 있다. 몸통 윗선을 따라 잘라서 가슴을 뚫고 나오지 않게 한다
function pxLean(c, o, x, y, kind, press){
  let E = pxEdges[kind]; if (!E) { const m = pxImg('rig/trunk'); if (!m) return; const g = document.createElement('canvas'); g.width = 158; g.height = 72; const z = g.getContext('2d'); z.drawImage(m, 0, kind*2*72, 158, 72, 0, 0, 158, 72); const D = z.getImageData(0, 0, 158, 72).data; E = []; for (let i = 0; i < 158; i++) { let t = 0; while (t < 72 && !D[(t*158 + i)*4 + 3]) t++; E.push(t < 72 ? t : -1); } const a = E.findIndex(t => t >= 0), b = 157 - [...E].reverse().findIndex(t => t >= 0); E = pxEdges[kind] = E.map((t, i) => i < a ? E[a] : i > b ? E[b] : t); }
  c.save(); c.beginPath(); E.forEach((t, i) => c.rect(x + i, -100, 1, y + t + 100)); c.clip(); const R = PXD.rig.set[o.set] || PXD.rig.set.c0, u = pxImg('rig/up'), l = pxImg('rig/legs'), X = o.x - 38; if (l && !o.bed) c.drawImage(l, 0, R[1]*100, 76, 100, X, o.y, 76, 100); if (u) c.drawImage(u, 0, R[0]*100, 76, 100, X, o.y + 5 + press, 76, 100); c.restore();
}
const pxDent = (c, X, y, press) => { c.fillStyle = `rgba(40,16,30,${.1 + press*.05})`; [[-9,18,0],[-11,22,1],[-11,22,2],[-9,18,3]].forEach(([a,w,b]) => c.fillRect(X + a, y + 36 + b, w, 1)); };
function pxCrewDraw(c, o, pose, x, t, front, press, sq){
  const i = o.id === 'me' ? 0 : o.id === 'kim' ? 1 : 2, w = PXWK[Math.floor(t/.42 + i*1.3) % 4], bob = Math.sin(t*1.5 + i*2) > .4 ? 1 : 0;
  if (o.back) { if (!front && !o.cut) pxFig(c, o.set, o.k === 'radio' || o.k === 'write' ? o.k : 'stand', o.x - 38, o.y); return; }
  if (o.mv) { if (front) return; } const arm = o.mv ? 'rest' : o.k === 'cpr' ? 'press' + press : pose === 'lie' && o.k === 'bvm' ? 'bvm' + sq : ['work','hold','bvm'].includes(o.k) ? pose === 'lie' ? 'work' + (o.k === 'hold' ? 0 : w) : `side${o.x > x + 38 ? 'L' : 'R'}${o.k === 'hold' ? 0 : w}` : o.k === 'write' ? 'write' + (w ? 1 : 0) : o.k;
  if (o.bed && !front) { c.save(); c.beginPath(); c.rect(-200, 0, 600, PXBED); c.clip(); }                 // 침대 뒤에 선 사람은 침대 가장자리 아래가 보이지 않는다
  pxRig(c, o.set, arm, o.x, o.y, o.mv ? Math.floor(t*8) % 2 : o.k === 'cpr' ? 5 + press : o.k === 'bvm' && pose === 'lie' ? 4 : o.k === 'rest' ? bob : 0, front); if (o.bed && !front) c.restore();
}
function pxFig(c, key, k, X, Y){ const D = PXD.crew[key], im = D && pxImg('crew/' + key), e = D && (D.p[k] || D.p.stand); if (im && e) c.drawImage(im, 0, e[0]*D.h, 76, e[1], X, Y, 76, e[1]); }      // 서 있는 사람
const pxProp = (c, k, x, y, z) => { const e = PXD.prop[k], im = e && pxImg(e[4] || 'prop'); if (im) c.drawImage(im, e[0], e[1], e[2], e[3], x, y, e[2]*(z||1), e[3]*(z||1)); };
const pxShade = (c, x, y, w, h, a) => { c.fillStyle = `rgba(14,14,28,${a})`; for (let i = 0; i < h; i++) { const r = Math.sqrt(1 - Math.pow((i + .5)/h*2 - 1, 2)), v = Math.round(w/2*r); c.fillRect(Math.round(x + w/2 - v), y + i, v*2, 1); } };
const pxCord = (c, L, f) => { for (let i = 1; i < L.length; i++) tcLine(c, L[i-1][0], L[i-1][1], L[i][0], L[i][1], 1, f); };
const pxLay = (c, kid, x, y) => pxShade(c, x + (kid ? 82 : 2), y + (kid ? 24 : 32), kid ? 76 : 156, kid ? 32 : 40, .32);
// 누운 환자 뒤편에 놓는 장비와 거기로 이어지는 줄. 대원보다 먼저 그린다
function pxKit(c, p, q, pose, x, y, site, W){
  const mon = p.mon.ecg || p.dev.aed, o2 = p.dev.o2 || p.dev.bvm && p.dev.bvm.o2 || p.dev.vent, iv = p.dev.iv && p.dev.bag, K = q.kid, mk = S.gear && S.gear.off ? 'monitor' : p.ar ? p.ar.rhythm === 'VF' ? 'monitor_vf' : p.ar.rhythm === 'ASY' ? 'monitor_flat' : 'monitor' : 'monitor';
  const cord = [[W.includes('pads') || W.includes('leads'), K ? 44 : 50, '#969cae', 'm'], [W.includes('cuff'), K ? 58 : 78, '#3c4050', 'm'], [W.includes('spo2'), K ? 66 : 96, '#60687e', 'm'], [W.includes('mask') || W.includes('cannula'), 44, '#8cdeb4', 'o'], [W.includes('bvm') || W.includes('bvm0'), 27, '#8cdeb4', 'o'], [W.includes('ett') && p.dev.vent, 29, '#a8cfe6', 'o']].filter(e => e[0]);
  if (pose === 'lie') {
    if (iv) pxImg('rig/iv') && c.drawImage(pxImg('rig/iv'), x + 60, y - (site ? 76 : 104)); if (site && o2) pxProp(c, 'o2', 26, y - 76); if (site && !S.sc.tut) { if (mon) pxProp(c, mk, 0, y - 44); else pxProp(c, 'bag', 0, y - 40); }
    cord.forEach(([, e, f, d], i) => { const sx = x + 157 - e; pxCord(c, site ? [[sx, y + 1], [sx - 3, y - 3 - i], [d === 'm' ? 50 : 44, y - 2 - i], d === 'm' ? [46, y - 10] : [40, y - 24]] : [[sx, y + 1], [sx - 2, y - 7]], f); });
  } else {
    const L = x >= 48, foot = Math.min(PXH, y + 115), mx = L ? 2 : 146, ox = L ? x + 76 <= 176 ? 175 : Math.max(50, x - 24) : x >= 22 ? 0 : 124;
    cord.forEach(([, e, f, d], i) => { const sy = Math.min(e, 96); if (e === 78) return; pxCord(c, site ? [[x + (sy > 90 ? 12 : 10), y + sy], [x + 6 - i, y + 88], [x + 7, y + 100 + i], [d === 'm' ? L ? 46 : mx + 4 : ox + 10, y + 100 + i]] : [[x + (sy > 90 ? 12 : 10), y + sy], [x + 5, y + (sy > 90 ? 78 : sy + 3)], [x + 2 - i, PXBED - 1]], f); });
    if (iv) pxImg('rig/iv') && c.drawImage(pxImg('rig/iv'), Math.max(0, x + 2), y - 26); return { mon, o2, mk, mx, ox, foot };
  }
}

/* --- 날씨와 어둠 --- */
function pxSky(c, W, H, t, w, heavy){
  if (w === 'fog') { for (let y = 0; y < H; y++) { c.fillStyle = `rgba(214,222,230,${.16 + .2*Math.abs(Math.sin(y*.045 + t*.12))})`; c.fillRect(0, y, W, 1); } return; }
  const n = Math.round(W*H/(heavy ? 260 : 420)); for (let i = 0; i < n; i++) { const a = (i*97 + 13) % W, b = (i*193 + 41) % H, v = w === 'snow' ? 16 + i % 9 : 150 + i % 60; let y = Math.floor((b + t*v) % (H + 8)) - 4, x = Math.floor((a - (w === 'snow' ? Math.sin(t*.8 + i)*4 : t*v*.28) % W + W*4) % W); c.fillStyle = w === 'snow' ? 'rgba(245,250,255,.9)' : i % 3 ? 'rgba(168,196,232,.55)' : 'rgba(210,226,248,.75)'; if (w === 'snow') c.fillRect(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2); else { c.fillRect(x, y, 1, 3); c.fillRect(x - 1, y + 3, 1, 3); } }
}
let pxDk = null;
function pxDark(c, W, H, cx, cy, lit){              // 어두운 곳. 불을 비추면 환자 둘레만 밝아진다
  const k = [W, H, cx, cy, lit].join(); if (!pxDk || pxDk.k !== k) { const e = document.createElement('canvas'); e.width = W; e.height = H; const x2 = e.getContext('2d'); for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const d = Math.hypot((x - cx)/92, (y - cy)/62), a = lit ? clamp((d - .95)*.6, 0, .34) : clamp(.1 + (d - .6)*.26, .1, .36), q = Math.round(a*12 + ((x + y) % 4 ? .2 : -.2))/12; if (q > 0) { x2.fillStyle = `rgba(6,8,28,${q})`; x2.fillRect(x, y, 2, 2); } } e.k = k; pxDk = e; } c.drawImage(pxDk, 0, 0);
}

/* --- 한 장면 : v = { W, H, ox, top } 보이는 칸 --- */
function pxSides(c, v){ const r = v.W - v.ox - PXW; for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(10,12,30,.09)'; const a = v.ox - i*7, b = v.ox + PXW + i*7; if (a > 0) c.fillRect(0, 0, a, v.H); if (r > i*7) c.fillRect(b, 0, v.W - b, v.H); } }     // 이어 붙인 자리에 선이 보이지 않게 바깥으로 갈수록 조금씩 어둡게
function pxBack(c, v, bg, t){                     // 배경. 넓은 화면에서는 양옆을 뒤집어 이어 붙이고 어둡게 한다
  c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = '#14172e'; c.fillRect(0, 0, v.W, v.H); if (!bg) return; const { ox } = v, oy = -v.top, H = bg.height;
  if (ox > 0) { c.save(); c.scale(-1, 1); c.drawImage(bg, -ox, oy); c.drawImage(bg, -ox - PXW*2, oy); c.restore(); pxSides(c, v); }
  if (t !== undefined) pxRide(c, v, t); c.drawImage(bg, ox, oy); if (oy > 0) c.drawImage(bg, 0, 0, PXW, 1, ox, 0, PXW, oy); if (v.H - oy > H) c.drawImage(bg, 0, H - 1, PXW, 1, ox, oy + H, PXW, v.H - oy - H);
}
function pxScene(c, v, p, t){
  const id = S.sc.id, C = pxCase(id), site = !p.loaded, bg = pxImg(pxBg(p)); pxStep(t); pxBack(c, v, bg, S.trans && p.loaded ? t : undefined); if (!bg) return; const { ox } = v, oy = -v.top;
  c.translate(ox, oy); if (site) { C.props.forEach(q => { if (!/blood/.test(q[0]) || !p.dev.clean) pxProp(c, q[0], q[1], q[2]); }); }
  const shut = shutNow(); if (shut) { pxProp(c, 'door_closed', 0, 0); c.translate(-ox, -oy); return; }
  const mp = pxPose(p), at = q => { const A = C.pt[q.i], s = pxPose(q); return site ? A[s] : s === 'lie' ? [22,170] : [60,112]; }, Q = S.pts.filter(q => !q.hidden && !q.gone && !q.neo && q !== p && C.pt[q.i] && !!q.loaded === !!p.loaded);
  const crew = p.neo ? [] : pxSeat(pxCrew(p), mp, C.pt[p.i].kid, ...at(p), pxKeyOf(p), v), busy = crew.length; if (!site) crew.forEach(o => o.bed = 1);
  if (site && !p.neo) C.people.forEach(q => { const im = pxImg('pp/' + q[0]); let dy = q[2]; if (!im) return; if (phNow()) { dy = Math.max(dy, Math.min(v.top + 3, v.pose === 'lie' ? v.at[1] + 18 - im.height : 999)); if (dy < v.top - 5 || crew.some(o => Math.abs(o.tx - q[1] - 38) < 48)) return; } pxShade(c, q[1] + 12, dy + im.height - 14, 52, 12, .3); c.drawImage(im, q[1], dy); });
  // 길이 거칠면 환자와 대원만 한 칸씩 들썩인다. 차와 바닥 그림은 그대로 둔다
  const jolt = roughNow() && !S.paused ? Math.round(Math.sin(t*11)*.5 + Math.sin(t*6.3)*.6) : 0, tr = q => q.c.seiz && !q.ar;
  const one = (q, main) => { const A = C.pt[q.i], pose = pxPose(q); let [x, y] = at(q); if (!main && pose === 'lie' && mp === 'lie') y -= 74; const st = pxState(q), bag = main && crew.find(o => o.k === 'bvm' && !o.mv), man = main && pose === 'lie' && crew.find(o => o.k === 'cpr' && !o.mv && o.s === 'chest'), W = pxWears(q, pose).map(k => k === 'bvm' && bag ? 'bvm0' : k), h = pxBody(q, A, `${id}_${q.i+1}`, st, pose, W); if (!h) return;
    const lie = pose === 'lie', press = man ? pxPress(t) : 0, sq = bag ? pxSqz(q, q.dev.bvm && q.dev.bvm.rate) : 0, kit = main ? pxKit(c, q, A, pose, x, y, site, W) : 0;
    if (main) crew.filter(o => o.back).forEach(o => pxCrewDraw(c, o, pose, x, t)); if (lie) pxLay(c, A.kid, x, y); else pxShade(c, x + 4, y + 96, 68, 18, .32);
    if (jolt) c.translate(0, jolt); if (main) crew.forEach(o => o.back || pxCrewDraw(c, o, pose, x, t, 0, press, sq)); if (lie && q.dev.board) pxWear(c, A, 'lie', 'board', x, y);
    const sx = tr(q) ? Math.round(Math.sin(t*38)) : 0, sy = tr(q) ? Math.round(Math.sin(t*29 + 1)*.7) : 0; x += sx; y += sy;
    if (lie) { c.drawImage(pxBuf, 0, 0, 158, 72, x, y, 158, 72); const lv = q.ar ? press ? 0 : sq : sq || pxAir(q); pxRise(c, pxBuf, 0, x, y, A.kid ? 2 : pxBelly(q), lv); if (man) pxDent(c, man.x, y, press);
      if (bag) { const im = pxImg('rig/bag'); if (im) c.drawImage(im, 0, sq*28, 22, 28, x + 119, y + 1, 22, 28); }
    } else { pxLift(c, x, y, q.ar ? 0 : Math.round(pxAir(q)*.67)); }
    x -= sx; y -= sy; if (main && q.dev.iv && q.dev.bag) { const [hx, hy, ex, ey] = lie ? [x + 65, y - (site ? 51 : 79), x + (A.kid ? 103 : 86), y + (A.kid ? 19 : 12)] : [Math.max(0, x + 2) + 5, y - 1, x + 16, y + 64]; pxCord(c, [[hx, hy], [hx + (lie ? 2 : -1), hy + Math.round((ey - hy)*.6)], [ex - (lie ? 6 : 3), ey - 5], [ex, ey]], '#b4dcf5'); }
    if (man) pxLean(c, man, x, y, A.kid ? 2 : pxBelly(q), press); if (main) crew.forEach(o => o.back || pxCrewDraw(c, o, pose, x, t, 1, press, sq)); if (jolt) c.translate(0, -jolt);
    if (kit && site && !S.sc.tut) { if (kit.o2) pxProp(c, 'o2', kit.ox, kit.foot - 60); if (kit.mon) pxProp(c, kit.mk, kit.mx, kit.foot - 46); else if (busy) pxProp(c, 'bag', kit.mx, kit.foot - 42); } };
  if (S.data.ems) { pxShade(c, 12, 196, 52, 12, .3); pxFig(c, pxCrewSet('kim'), 'write', 0, 88); }
  // 뒤쪽의 다른 환자는 대원이 앞을 가리면 그리지 않는다. 몸이 겹쳐 보이기 때문이다. 환자 이름표로 언제든 옮겨 볼 수 있다
  Q.forEach(q => { const [x] = at(q); if (mp === 'lie' && (pxPose(q) === 'lie' ? busy : crew.some(o => Math.abs(o.tx - x - 38) < 50))) return; one(q); }); if (p.neo) { const m = S.pts[0]; if (C.pt[0]) one(m); pxShade(c, 44, 214, 100, 18, .3); pxProp(c, 'newborn', 52, 178, 2); } else one(p, 1);
  const lie = mp === 'lie'; if (site && C.over && S.trap && S.trap.on) C.over.forEach(q => pxProp(c, q[0], q[1], q[2])); if (site && !p.neo && p.dev.amp) pxProp(c, 'ampbox', lie ? 4 : 146, 208);
  c.translate(-ox, -oy); if (site) { const f = S.fld; if (f && f.dark && !S.sc.tac) pxDark(c, v.W, v.H, ox + (lie ? 100 : 96), oy + 196, !!f.lit); if (f && f.out && !f.cover && ['rain','snow','fog'].includes(f.wx)) pxSky(c, v.W, v.H, t, f.wx, f.heavy); }
}
function pxRide(c, v, t){                          // 창밖으로 지나가는 불빛. 구급차 그림의 창문 자리는 PXD.win 에 있다
  const w = PXD.win && PXD.win[pxRideK()]; if (!w) return; const [x, y, W, H] = w, N = /^(0[0-5]|2[0-3]|1[89])/.test(S.sc.time||''); c.save(); c.beginPath(); c.rect(v.ox + x, y - v.top, W, H); c.clip(); c.translate(v.ox + x, y - v.top);
  c.fillStyle = N ? '#151b38' : '#9cc6e2'; c.fillRect(0, 0, W, H); const sp = S.paused || roadK() === 'halt' || roadK() === 'stop' ? 0 : 1, m = (pxRide.m = (pxRide.m||0) + (t - (pxRide.t||t))*sp*60); pxRide.t = t;
  for (let i = 0; i < 8; i++) { const bx = Math.floor(((i*37 - m*.5) % (W + 40) + W + 40) % (W + 40)) - 30, bh = 10 + (i*13) % Math.max(6, H - 12); c.fillStyle = N ? '#232c55' : '#7fa9c4'; c.fillRect(bx, H - bh, 24, bh); if (N) { c.fillStyle = '#ffd98a'; for (let k = 0; k < 4; k++) c.fillRect(bx + 4 + (k % 2)*10, H - bh + 4 + (k >> 1)*7, 3, 3); } }
  for (let i = 0; i < 3; i++) { const lx = Math.floor(((i*70 - m*1.6) % (W + 60) + W + 60) % (W + 60)) - 10; c.fillStyle = N ? '#ffe9a8' : '#4c5a72'; c.fillRect(lx, 2, 2, H); if (N) c.fillRect(lx - 3, 2, 8, 3); } c.restore();
}

/* --- 화면에 붙이기 --- */
let pxV = null, pxT0 = 0, pxLast = 0;
// 한 칸의 크기. 화면의 실제 점에 딱 맞는 정수로 정해야 칸 굵기가 들쭉날쭉하지 않다. 점이 촘촘한 휴대전화(3배)는 반 점까지 허용한다
function pxCell(w, sy, cols, d){ const u = d >= 2.5 ? 2 : 1, m = Math.min(w/cols, sy)*d*u, n = Math.floor(m + .12); return Math.max(1, n)/(d*u); }
function pxView(p){                                // 칸 크기와 보여 줄 줄을 정한다. 환자가 늘 아래쪽에 들어온다
  const ph = phNow(), st = ph ? $('pic') : $('stage'), w = st.clientWidth, h = st.clientHeight, side = ph || getComputedStyle(st.parentNode).flexDirection === 'row', vis = h - (side ? 0 : 16), dpr = window.devicePixelRatio || 1; if (!w || !h) return null;
  const pose = p.neo ? 'lie' : pxPose(p), s = pxCell(w, vis/(ph ? pose === 'sit' ? 140 : 148 : vis < 330 ? 164 : 196), 188, dpr), W = Math.ceil(w/s), H = Math.ceil(vis/s), C = pxCase(S.sc.id), foot = pose === 'lie' || p.loaded ? PXH : Math.min(PXH, C.pt[p.i].sit[1] + 115), at = p.loaded ? pose === 'lie' ? [22,170] : [60,112] : p.neo ? [0,150] : C.pt[p.i][pose];
  return { s, W, H, w, h, ox:Math.floor((W - PXW)/2), top:foot - H, pose, at, kid:!p.neo && C.pt[p.i].kid };
}
const PXHOT = { lie:[['head',121,8,37,56],['neck',111,22,10,28],['chest',92,17,19,38],['abd',74,17,18,38],['pelvis',60,17,14,38],['armR',50,0,60,17],['armL',50,55,60,17],['legR',2,14,58,22],['legL',2,36,58,24]], kid:[['head',118,12,40,50],['chest',104,24,14,26],['abd',92,24,12,26],['pelvis',84,24,8,26],['armR',82,10,36,14],['armL',82,50,36,14],['legR',62,22,22,15],['legL',62,37,22,15]], sit:[['head',18,0,40,40],['neck',30,40,16,6],['chest',22,46,32,16],['abd',22,62,32,14],['armR',4,46,18,38],['armL',54,46,18,38],['legR',12,80,26,32],['legL',38,80,26,32]] };
function pxHots(v, p){ if (p.neo || shutNow()) return ''; const [x, y] = v.at, X = v.ox + x, Y = y - v.top, L = PXHOT[v.pose === 'sit' ? 'sit' : v.kid ? 'kid' : 'lie']; return `<svg viewBox="0 0 ${v.w/v.s} ${v.H}" preserveAspectRatio="xMinYMin meet" style="width:${v.w}px;height:${v.H*v.s}px" role="group" aria-label="환자 전신. 부위를 누르면 검진합니다.">${L.map(([r,a,b,w,h]) => `<rect class="hot" data-r="${r}" x="${X+a}" y="${Y+b}" width="${w}" height="${h}" rx="3" tabindex="0" role="button" aria-label="${EXAM_NAME[r]} 검진"/>`).join('')}</svg>`; }
function pxBub(v, p){ if (phNow()) return;                                 // 말풍선을 환자 머리 옆에 둔다
  const b = $('bub'), o = b.offsetParent || $('stage'), X = (v.ox + v.at[0])*v.s, Y = (v.at[1] - v.top)*v.s, st = b.style; st.left = st.right = st.top = st.bottom = 'auto'; const L = o.offsetLeft === undefined || o === $('stage') ? 0 : o.offsetLeft, T = o === $('stage') ? 0 : o.offsetTop;
  if (p.ar && p.ar.seen && v.w < 600) { st.left = `${12 - L}px`; st.bottom = `${(o === $('stage') ? v.h : T + o.offsetHeight) - v.h + 54}px`; st.maxWidth = '230px'; b.dataset.d = ''; }
  else if (v.pose === 'lie') { const hx = Math.min(v.w - (v.w < 600 ? 56 : 12), X + 158*v.s); st.right = `${o === $('stage') ? v.w - hx : L + o.offsetWidth - hx}px`; st.bottom = `${(o === $('stage') ? v.h : T + o.offsetHeight) - (Y + 8*v.s) + 6}px`; st.maxWidth = `${Math.min(330, hx - 90)}px`; b.dataset.d = 'dn'; }
  else { const mid = X + 38*v.s, r = v.w - (X + 62*v.s) - 14, l = X + 14*v.s - 14; st.top = `${Y + 4*v.s - T}px`; if (r >= l) { st.left = `${X + 62*v.s + 4 - L}px`; st.maxWidth = `${Math.min(300, r)}px`; b.dataset.d = 'lt'; } else { st.right = `${(o === $('stage') ? v.w : L + o.offsetWidth) - (X + 14*v.s - 4)}px`; st.maxWidth = `${Math.min(300, l)}px`; b.dataset.d = 'rt'; } }
}
function drawPx(p){                                // draw() 가 부른다. 그렸으면 참
  const on = pxOn(p), st = $('stage'); if (st.classList.contains('px') !== on) { st.classList.toggle('px', on); $('sim').classList.toggle('pxm', on); sig.pt0 = sig.env = null; $('body').innerHTML = ''; $('env').innerHTML = ''; $('bub').removeAttribute('style'); } if (!on) { pxV = null; return false; }
  const v = pxView(p); if (!v) return true; let c = $('pxc'); if (!c) { $('env').innerHTML = '<canvas id="pxc" class="pxc" aria-hidden="true"></canvas>'; c = $('pxc'); } if (c.width !== v.W || c.height !== v.H) { c.width = v.W; c.height = v.H; } c.style.width = v.W*v.s + 'px'; c.style.height = v.H*v.s + 'px';
  const k = [v.W, v.H, v.top, v.pose, v.at, shutNow(), p.i].join(); if (sig.pxh !== k) { sig.pxh = k; const a = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.r : null; $('body').innerHTML = pxHots(v, p); if (a) { const e = $('body').querySelector(`[data-r="${a}"]`); if (e) e.focus({ preventScroll:true }); } } pxV = v; pxBub(v, p); return true;
}
function pxTick(now){                              // 화면 갱신마다. 1초에 스물다섯 번쯤 다시 그린다
  if (!pxV || !S || S.over || now - pxLast < 38) return; const c = $('pxc'); if (!c) return; const dt = Math.min(.3, (now - pxLast)/1000); pxLast = now; if (!S.paused && !document.documentElement.classList.contains('calm')) pxT0 += dt; const p = P(), v = pxView(p); if (!v) return; if (v.W !== c.width || v.H !== c.height || v.top !== pxV.top) drawPx(p); pxScene(c.getContext('2d'), pxV, p, pxT0);
}

/* --- 작은 그림 : 사건 카드와 얼굴 --- */
const pxTh = {}, pxNeed = id => { const C = pxCase(id); return [`bg/${id}`, ...C.people.map(q => 'pp/' + q[0]), ...C.pt.map((q,i) => `${q.pose}/${id}_${i+1}`), 'prop']; };
function pxCompose(c, id, door){                   // 배경, 옆 사람, 물건, 환자를 차례로. 문이 잠긴 집은 문만 보인다
  const C = pxCase(id); if (door && C.cover) { C.cover.forEach(q => pxProp(c, q[0], q[1], q[2])); return; }
  C.people.forEach(q => { const im = pxImg('pp/' + q[0]); if (!im) return; pxShade(c, q[1] + 12, q[2] + im.height - 14, 52, 12, .3); c.drawImage(im, q[1], q[2]); }); C.props.forEach(q => pxProp(c, q[0], q[1], q[2]));
  C.pt.slice().reverse().forEach((q,i,A) => { const n = A.length - i, L = q[q.pose + 'S'], w = q.pose === 'lie' ? 158 : 76, hh = q.pose === 'lie' ? 72 : 112, [x, y] = q[q.pose], im = pxImg(`${q.pose}/${id}_${n}`); if (!im) return; if (q.pose === 'lie') pxShade(c, x + 2, y + (q.kid ? 26 : 32), 156, 40, .32); else pxShade(c, x + 4, y + 96, 68, 18, .32); c.drawImage(im, 0, Math.max(0, L.indexOf(q.st))*hh, w, hh, x, y, w, hh); });
  (C.over||[]).forEach(q => pxProp(c, q[0], q[1], q[2]));
}
function pxShot(id, y0, h){                        // 처음 모습 그대로의 장면을 그림 주소로 만든다
  const C = pxCase(id), k = `${id}|${y0}|${h}`; if (!C) return ''; if (pxTh[k]) return pxTh[k]; if (pxNeed(id).map(pxImg).some(x => !x)) return '';
  const e = document.createElement('canvas'); e.width = PXW; e.height = h; const c = e.getContext('2d'); c.imageSmoothingEnabled = false; c.translate(0, -y0); c.drawImage(pxImg(`bg/${id}`), 0, 0); pxCompose(c, id); if (C.rain) pxSky(c, PXW, PXH, 1.7, 'rain'); return pxTh[k] = e.toDataURL();
}
// 카드에 넣을 그림. big 0 좁게, 1 넓게, 2 거의 전체. 환자가 늘 가운데 아래에 온다
const pxPic = (id, big) => { const C = pxCase(id); if (!C) return ''; const f = CASES.find(x => x.id === id).focus||0, q = C.pt[f] || C.pt[0], y = q[q.pose][1] + (q.pose === 'lie' ? 74 : 116), h = [112,152,236][big||0], s = pxShot(id, clamp(y - h, 0, PXH - h), h); return s ? `<img class="pxi" src="${s}" alt="">` : ''; };
function pxHead(id, n, st){                        // 환자 얼굴만 잘라 낸다
  const C = pxCase(id), q = C && C.pt[n||0], k = `h|${id}|${n||0}|${st||''}`; if (!q) return ''; if (!pxTh[k]) { const im = pxImg(`sit/${id}_${(n||0)+1}`); if (!im) return ''; const e = document.createElement('canvas'); e.width = e.height = 44; const c = e.getContext('2d'); c.fillStyle = '#cfe3ee'; c.fillRect(0, 0, 44, 44); c.drawImage(im, 16, Math.max(0, q.sitS.indexOf(st || 'ok'))*112, 44, 44, 0, 2, 44, 44); pxTh[k] = e.toDataURL(); } return `<img class="pxi" src="${pxTh[k]}" alt="">`;
}
// 그림은 모두 파일 안에 있어 금방 풀린다. 다 풀리면 홈 화면을 다시 그린다
function pxBoot(){ const L = Object.keys(PXD.img); L.forEach(pxImg); const t0 = Date.now(), f = () => { if (L.every(k => PXI[k].ok) || Date.now() - t0 > 8000) { const h = $('home'); titleArt(); if (h && !h.classList.contains('hide') && !sheetOn) { const y = h.scrollTop; renderHome(true); h.scrollTop = y; } } else setTimeout(f, 60); }; setTimeout(f, 30); }

/* --- 다른 화면에 쓰는 그림판 : 칸을 꽉 채우고 아래 줄을 맞춘다 --- */
function pxPut(host, paint, rows, foot, cols){
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; let c = host.querySelector('canvas.pxc'); if (!c) { c = document.createElement('canvas'); c.className = 'pxc'; c.setAttribute('aria-hidden','true'); host.prepend(c); }
  const d = window.devicePixelRatio || 1, s = pxCell(w, h/rows, cols || 188, d), W = Math.ceil(w/s), H = Math.ceil(h/s); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = W*s + 'px'; c.style.height = H*s + 'px';
  if (!host._ro && window.ResizeObserver) { host._ro = new ResizeObserver(() => host._rp && host.isConnected && host._rp()); host._ro.observe(host); } host._rp = () => pxPut(host, paint, rows, foot, cols);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; paint(x, { s, W, H, w, h, ox:Math.floor((W - PXW)/2), top:(foot || PXH) - H }); return c;
}

/* --- 소생실 --- */
const pxErOn = () => pxHas('bg/er') && !!pxCase(S.sc.id) && !!pxCase(S.sc.id).pt[ER.p];
let pxErAt = {}; const PXERB = { n2:2, n1:47, me:94, kim:190 }, PXERF = { n2:['far','legs','chest','head'], n1:['legs','far','chest','head'], me:['chest','legs','head','far'], kim:['head','chest','legs','far'] };
function pxEr(host, t){                          // 침대 뒤에 네 사람이 한 줄로 선다. 한번 침대에 붙은 사람은 그 자리를 지킨다. 아직 일이 없는 사람과 의사는 그 뒤에 선다
  const p = erSee(), src = S.pts[ER.p], q = pxCase(S.sc.id).pt[p.i], K = q.kid ? 1 : 0, W = { me:pxCrewSet('me'), kim:pxCrewSet('kim'), n1:'n', n2:PXD.crew.n2 ? 'n2' : 'n' }; pxStep(t); if (pxErAt.er !== ER || pxErAt.p !== ER.p) pxErAt = { er:ER, p:ER.p, m:{} }; const M = pxErAt.m;
  pxPut(host, (c, v) => { if (!ER) return; pxBack(c, v, pxImg('bg/er')); c.translate(v.ox, -v.top); const L = Object.keys(W), J = w => ER.who[w] && ER.who[w].k, C = { ...PXLIE[K], far:14 };
    const F = L.filter(w => M[w] || J(w) && J(w) !== 'log').map(w => { const k = J(w); return { id:w, set:W[w], bed:1, k:!k ? 'rest' : { bag:'bvm', neck:'hold', cpr:'cpr', log:'write' }[k] || 'work' }; }); pxPlace(F, M, C, pxMust, o => PXERF[o.id]).forEach(o => { o.x = o.k === 'bvm' ? Math.max(172, C.head) : C[o.s]; o.y = o.k === 'cpr' ? 116 : o.k === 'bvm' ? 113 : 103; }); pxWalk(F, M); const back = L.filter(w => !F.some(o => o.id === w));
    c.save(); c.beginPath(); c.rect(-200, 0, 600, PXBED); c.clip(); pxFig(c, 'd', 'stand', 143 - 38, 72); back.forEach(w => pxFig(c, W[w], J(w) ? 'write' : 'stand', PXERB[w] - 38, 74)); c.restore(); const man = F.find(o => o.k === 'cpr' && !o.mv), press = man ? pxPress(t) : 0, bag = F.some(o => o.k === 'bvm' && !o.mv), sq = bag ? pxSqz(src, 10) : 0, X = pxWears(p, 'lie').map(k => k === 'bvm' && bag ? 'bvm0' : k);
    pxKit(c, p, q, 'lie', 22, 170, false, X); pxLay(c, K, 22, 170); F.forEach(o => pxCrewDraw(c, o, 'lie', 22, t, 0, press, sq)); const h = pxBody(p, q, `${S.sc.id}_${p.i+1}`, pxState(p), 'lie', X);
    if (h) { c.drawImage(pxBuf, 0, 0, 158, 72, 22, 170, 158, 72); pxRise(c, pxBuf, 0, 22, 170, K ? 2 : pxBelly(p), p.ar ? press ? 0 : sq : sq || pxAir(p, src)); if (man) pxDent(c, man.x, 170, press); if (bag) { const im = pxImg('rig/bag'); if (im) c.drawImage(im, 0, sq*28, 22, 28, 141, 171, 22, 28); } }
    if (man) pxLean(c, man, 22, 170, K ? 2 : pxBelly(p), press); F.forEach(o => pxCrewDraw(c, o, 'lie', 22, t, 1, press, sq)); }, 176);
}

/* --- 달리는 구급차와 도착한 현장 --- */
const PXSKY = { day:['#6fb4e6','#a9d6f0','#dff0f7'], dusk:['#4c4c86','#a86f8c','#f0b27e'], dawn:['#37437c','#8d8fbd','#f0bfa6'], night:['#0a0f26','#141d42','#25305f'] };
function pxDrive(host, o, t){                      // o = { li, wx, veh, kind }
  pxPut(host, (c, v) => { const { W, H } = v, sea = o.kind === 'sea', N = o.li === 'night', G = PXSKY[['rain','snow','fog'].includes(o.wx) && o.li === 'day' ? 'day' : o.li] || PXSKY.day, hz = H - 41, m = t*70, wrap = (x, n) => ((x % n) + n) % n; c.setTransform(1,0,0,1,0,0);
    G.forEach((g,i) => { c.fillStyle = g; c.fillRect(0, Math.round(hz*i/3), W, Math.ceil(hz/3) + 1); }); if (o.wx !== 'clear' && o.li === 'day') { c.fillStyle = 'rgba(90,102,122,.45)'; c.fillRect(0, 0, W, hz); }
    if (N && o.wx === 'clear') { for (let i = 0; i < 26; i++) { c.fillStyle = i % 4 ? '#8fa0d6' : '#fff'; c.fillRect((i*53 + 11) % W, (i*29 + 5) % Math.max(20, hz - 40), 1, 1); } c.fillStyle = '#f4ecc8'; c.fillRect(W - 46, 14, 12, 12); c.fillRect(W - 48, 16, 16, 8); }
    const far = (n, sp, f) => { for (let i = 0; i < n; i++) f(Math.round(wrap(i*W/n*1.3 - m*sp, W*1.3 + 60) - 50), i); };
    if (sea) { c.fillStyle = N ? '#13233f' : '#2f7fa8'; c.fillRect(0, hz - 14, W, H); far(9, .3, (x,i) => { c.fillStyle = N ? '#2b4a72' : '#7fc0da'; c.fillRect(x, hz - 8 + (i*7) % 40, 16, 1); }); far(3, .08, (x,i) => { c.fillStyle = N ? '#0d1830' : '#5f8f86'; c.fillRect(x, hz - 22, 54, 8); c.fillRect(x + 12, hz - 27, 28, 5); }); }
    else if (o.kind === 'hill') { far(5, .1, (x,i) => { c.fillStyle = N ? '#1a2540' : '#8aa79a'; for (let k = 0; k < 30; k++) c.fillRect(x + k, hz - 14 - k, 90 - k*2, 1); }); far(8, .5, (x,i) => { c.fillStyle = N ? '#16311f' : i % 2 ? '#c9793b' : '#4f8f57'; c.fillRect(x, hz - 26, 16, 14); c.fillRect(x + 3, hz - 31, 10, 6); c.fillStyle = '#4a3425'; c.fillRect(x + 6, hz - 12, 4, 13); }); }
    else { far(9, .22, (x,i) => { const h = 26 + (i*17) % 34, b = N ? '#1c264e' : o.li === 'day' ? '#93b3c8' : '#5a5684'; c.fillStyle = b; c.fillRect(x, hz - h, 34, h); c.fillStyle = N || o.li !== 'day' ? '#ffd98a' : '#c5dbe8'; for (let y = 4; y < h - 5; y += 8) for (let k = 0; k < 3; k++) if ((i*5 + y + k*3) % 4) c.fillRect(x + 5 + k*9, hz - h + y, 5, 4); }); far(6, .6, (x,i) => { c.fillStyle = N ? '#1a3a2c' : '#4c9460'; c.fillRect(x, hz - 18, 16, 11); c.fillRect(x + 3, hz - 22, 10, 5); c.fillStyle = '#4a3425'; c.fillRect(x + 7, hz - 8, 3, 9); }); }
    if (!sea) { c.fillStyle = N ? '#2a2f42' : '#59606f'; c.fillRect(0, hz, W, H - hz); c.fillStyle = N ? '#3b4157' : '#737b8b'; c.fillRect(0, hz, W, 2); far(7, 1.6, x => { c.fillStyle = '#e9e4cf'; c.fillRect(x, hz + 30, 22, 3); }); }
    const E = PXD.prop[o.veh] || PXD.prop.ambulance, X = Math.round((W - E[2])/2), Y = Math.round(hz + 26 - E[3] + (sea ? Math.sin(t*2.4)*2.4 : Math.floor(t*7) % 5 === 0 ? 1 : 0)); if (!sea) { c.fillStyle = 'rgba(10,12,28,.4)'; c.fillRect(X + 8, hz + 23, E[2] - 14, 5); }
    pxProp(c, PXD.prop[o.veh] ? o.veh : 'ambulance', X, Y); if (sea) { c.fillStyle = '#e8f6fb'; for (let i = 0; i < 12; i++) c.fillRect(X - 4 + (i*13 + Math.floor(t*30)) % (E[2] + 6), hz + 22 + i % 3, 8, 2); }
    if (N && !sea) { for (let i = 0; i < 34; i++) { c.fillStyle = `rgba(255,236,170,${.22 - i*.006})`; c.fillRect(X + E[2] - 4 + i*2, hz + 2 + Math.floor(i*.2), 2, 12 + Math.floor(i*.25)); } }
    if (['rain','snow','fog'].includes(o.wx)) pxSky(c, W, H, t, o.wx); }, 128, 128, 200);
}
function pxHere(host, id, wx, door, t){            // 도착한 현장
  pxPut(host, (c, v) => { pxBack(c, v, pxImg(`bg/${id}`)); c.translate(v.ox, -v.top); pxCompose(c, id, door); c.setTransform(1,0,0,1,0,0); if (siteOf(id).out && ['rain','snow','fog'].includes(wx)) pxSky(c, v.W, v.H, t, wx); }, 176);
}
function pxStation(host){                          // 첫 화면 : 안전센터 앞의 구급차와 세 사람
  pxPut(host, (c, v) => { const bg = pxImg('bg/station'); pxBack(c, v, bg); if (!bg) return; if (v.top < 0) c.drawImage(bg, 4, 0, 1, 1, v.ox, 0, PXW, -v.top); c.translate(v.ox, -v.top); c.fillStyle = 'rgba(16,14,34,.34)'; c.fillRect(18, 211, 150, 7); pxProp(c, 'ambulance', 12, 122); [['c4',-4,118],['c2',62,126],['c0',120,122]].forEach(([k,x,y]) => { pxShade(c, x + 12, y + 110, 52, 12, .34); pxFig(c, k, 'stand', x, y); }); }, 190);
}
const failArt = k => pxHas('bg/fail_' + k) ? `<img class="pxi" src="${PXD.img['bg/fail_' + k]}" alt="">` : failSVG(k);

/* =====================================================================
   이용자 임무 : 글자와 숫자로만 된 자료(JSON)를 게임이 쓰는 사례로 바꾼다
   - 자료 안의 어떤 글자도 코드로 실행하지 않는다. 고를 수 있는 값은 아래 목록에 있는 것뿐이고, 모르는 항목은 버린다
   - 숫자는 정해진 범위로 자르고, 글자는 길이를 자르고 꺾쇠와 보이지 않는 글자를 지운다
   - umFix(자료) 는 언제나 안전한 자료를 돌려준다. 저장, 퍼블리시, 불러오기, 실행이 모두 이 함수를 거친다
   ===================================================================== */
const UM_VER = 1, UM = { id:null, doc:null, n:0 };
const umNum = (v, lo, hi, d, step) => { v = typeof v === 'number' || typeof v === 'string' && v !== '' ? +v : NaN; if (!Number.isFinite(v)) return d; const s = step || 1; return +clamp(Math.round(v/s)*s, lo, hi).toFixed(3); };
const umTxt = (v, n, d) => { const t = typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0]/g, '').replace(/[<>&`]/g, '').replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : ''; return [...t].slice(0, n).join('') || (d || ''); };
const umArr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [], umObj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, umPick = (v, L, d) => L.includes(v) ? v : d, umHas = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/* --- 고를 수 있는 것 --- */
const UMCAT = ['심정지','심혈관','호흡곤란','알레르기','의식변화','외상','기도','환경','중독','감염','내과','소아'], UMLV = ['기본','중급','고급'];
// 장소 그림. 사례의 배경을 그대로 쓴다. 사람이나 특수 장비가 있어야만 말이 되는 곳은 뺀다
const UMBG = { 'EF-01':'헬스장', 'EF-02':'택시 승강장', 'EF-03':'식당', 'EF-04':'아파트 거실', 'EF-05':'원룸', 'EF-06':'주택 안방', 'EF-07':'비 오는 교차로', 'EF-08':'국도', 'EF-09':'경로당', 'EF-10':'편의점 앞', 'EF-11':'주유소 사무실', 'EF-12':'아이 방', 'EF-13':'주택 현관', 'EF-15':'고속도로 갓길', 'EF-16':'도로 공사장', 'EF-17':'단독주택 안방', 'EF-18':'캠핑장', 'EF-19':'작은방', 'EF-20':'요양원', 'EF-21':'골목 돌계단', 'EF-22':'다세대 원룸', 'EF-23':'빌라 화장실', 'EF-27':'공장 저장탱크', 'EF-28':'공장 전기실', 'EF-29':'조선소 작업장', 'EF-30':'산 능선', 'EF-31':'계곡' };
const UMWAY = { flat:['평평한 길','문 앞까지 평평한 길'], stairs:['계단','승강기가 없는 좁은 계단'], rough:['거친 바닥','차가 들어오지 못하는 울퉁불퉁한 길'], lift:['작은 승강기','주 들것이 눕혀서는 들어가지 않는 작은 승강기'] };
const UMHZ = { none:['위험 없음'], car:['달리는 차','차에 치였습니다','도로를 막지 않고 들어가다 뒤따르던 차에 치였습니다.'], fire:['불','불길에 휩싸였습니다','새어 나온 연료에 불이 붙었습니다.'], gas:['가스','대원이 쓰러졌습니다','환기되지 않은 곳에 들어가자 어지럽고 다리에 힘이 풀렸습니다.'], knife:['흉기','흉기에 다쳤습니다','치우지 않은 흉기에 팔을 깊게 베였습니다.'], hit:['폭행, 충돌','대원이 다쳤습니다','확인하지 않고 다가가다 부딪혀 다쳤습니다.'], fall:['추락','발을 헛디뎠습니다','발밑을 확인하지 않고 들어가다 떨어졌습니다.'], shock:['감전','전기에 감전됐습니다','전원을 끊지 않고 환자를 만졌습니다.'], water:['물','물에 휩쓸렸습니다','안전 장비 없이 물에 들어갔습니다.'] };
// 병의 원인. 활력징후는 이 값에서 계산된다 : [이름, 단위, 최소, 최대, 보통값, 간격, 설명, 묶음]
const UMC = {
  bleedExt:['바깥 출혈','mL/분',0,400,0,10,'상처에서 새는 피. 0이면 출혈이 없습니다','순환'], bleedInt:['몸속 출혈','mL/분',0,150,0,5,'지혈할 수 없는 피. 빨리 이송해야 합니다','순환'], lost:['이미 흘린 피','mL',0,2000,0,50,'도착하기 전에 흘린 양','순환'],
  vaso:['혈관 확장','%',0,80,0,5,'아나필락시스, 패혈증처럼 혈압이 떨어집니다','순환'], pump:['심장 힘','%',50,100,100,5,'낮을수록 심장이 피를 못 보냅니다','순환'],
  spasm:['기관지 수축','%',0,85,0,5,'천식. 쌕쌕거리고 숨이 찹니다','호흡'], lung:['폐에 찬 물, 염증','%',0,90,0,5,'폐부종, 폐렴. 거품 소리가 납니다','호흡'], edema:['목 부종','%',0,60,0,5,'목이 붓고 쉰 소리가 납니다','호흡'], secret:['침, 구토물','%',0,60,0,5,'흡인해야 숨길이 열립니다','호흡'], fb:['목에 걸린 이물','%',0,100,0,100,'100이면 숨길이 완전히 막힙니다','호흡'],
  otx:['열린 가슴 상처','%',0,60,0,5,'숨 쉴 때 공기가 드나듭니다. 밀봉 드레싱이 필요합니다','호흡'], tptx:['긴장성 기흉','%',0,60,0,5,'가슴에 공기가 갇혀 심장을 누릅니다','호흡'], drive:['스스로 숨 쉬는 힘','%',15,100,100,5,'낮으면 환기를 도와야 합니다','호흡'],
  con:['의식 저하','%',0,70,0,5,'높을수록 깨우기 어렵습니다','의식'], icp:['머릿속 압력','%',0,60,0,5,'머리 손상, 뇌출혈','의식'], glu:['혈당','mg/dL',20,400,105,1,'60 아래면 의식이 흐려집니다','의식'], seiz:['경련','',0,1,0,1,'도착했을 때 경련하고 있습니다','의식'],
  pain:['통증','점',0,10,0,.5,'10이 가장 아픕니다','그 밖'], anx:['불안','점',0,5,0,.5,'맥박과 숨이 빨라집니다','그 밖'], temp:['체온','℃',28,42,36.6,.1,'','그 밖'] };
const UMPCT = k => UMC[k][1] === '%', umC = (k, v) => k === 'seiz' ? !!v : UMPCT(k) ? v/100 : v;
const UMBASE = { hr:['평소 맥박','회/분',40,130,75], sbp:['평소 혈압','mmHg',80,200,125], rr:['평소 호흡','회/분',8,30,15], spo2:['평소 산소포화도','%',85,100,98] };
const UMSITE = { none:['출혈 부위 없음'], leg:['발목, 종아리',['tq'],['gauze'],1,'legL','왼쪽 발목 위'], thigh:['허벅지',['tq_thigh'],['gauze_thigh'],1,'legL','왼쪽 허벅지'], arm:['팔',['tq_arm'],['gauze_arm'],1,'armR','오른쪽 아래팔'], groin:['사타구니',[],['gauze_thigh'],0,'pelvis','왼쪽 사타구니'], head:['머리',[],['gauze_head'],0,'head','이마 위'] };
const UMF = { headwound:'머리 상처', jvd:'목정맥 팽대', neckpain:'목 압통', stridor0:'입술, 얼굴 부종', hives:'두드러기', rib:'갈비뼈 압통', chestwound:'가슴 상처', sucking:'피거품 나는 상처', abd:'배 압통', pelvis:'골반 불안정', fx:'골절 의심', bleed:'대량출혈', weak:'한쪽 힘 빠짐', edemaLeg:'다리 부종', mottle:'얼룩덜룩한 피부', burn:'화상', insulin:'인슐린 주사 자국' };
const UMFLAG = { needCsp:'목뼈 고정 필요', wound:'덮을 상처 있음', legFx:'부목이 필요한 다리', cool:'몸이 식기 쉬움', clammy:'식은땀', stroke:'뇌졸중 선별 양성', pde5:'발기부전 치료제 복용', rv:'우심실 경색', af:'심방세동', co:'일산화탄소 중독', heat:'열사병', soak:'옷이 젖음' };
const UMECG = { nl:'이상 없음', inf:'하벽 ST 상승', ant:'전벽 ST 상승' }, UMPOS = { supine:'누움', sit:'앉음', fowler:'기대앉음', legs:'다리 올림', recovery:'옆으로 누움' }, UMRH = { VF:'심실세동', PEA:'무맥성 전기활동', ASY:'무수축' }, UMCOND = ['확인됨','부분 확인','상충','미확인','추정'];
const UMFACE = [...new Set(Object.values(CFACE).flat())].filter(x => /^[MF]\d+ \w+ \w+$/.test(x) && !/ mil$/.test(x)).sort((a, b) => a.slice(1, 3) - b.slice(1, 3)), UMFN = { shirt:'셔츠', cardi:'카디건', jacket:'점퍼', tee:'티셔츠', vest:'조끼', blouse:'블라우스', hood:'후드' };
// 전화로 알려 준 일이 환자에게 남기는 영향
const UMTX = { none:['영향 없음',{}], calm:['환자가 진정됨',{ anx:-.8 }], press:['피가 덜 남',{ bl:.55 }], side:['옆으로 눕힘',{ pos:'recovery' }], cpr:['가슴압박 이어짐',{ nf:-25 }], meet:['입구에서 맞이함',{ meet:1 }], book:['약과 병력을 챙겨 둠',{ kn:['meds','pmh'] }], late:['시간이 늦어짐',{ late:20 }], worse:['피가 더 남',{ bl:1.4 }], choke:['사레들림',{ secret:.25 }], stop:['가슴압박이 끊김',{ nf:45 }], upset:['더 흥분함',{ anx:1 }] };
const UMNOACT = new Set('count handover2 door lift refuse pump dope patchoff board bvm_stop cpr_stop hosp depart handoff burp tqcheck amput legs_garment ntgown'.split(' ')), umActs = () => Object.values(ACT).filter(a => !a.oos && !a.neoOnly && a.cat !== 'ob' && !UMNOACT.has(a.id)), umAct = (id, d) => { const a = umHas(ACT, id) && ACT[id]; return a && !a.oos && !a.neoOnly && a.cat !== 'ob' && !UMNOACT.has(id) ? id : d; };
// 시간에 따라 나빠질 수 있는 원인. 1분에 더해지는 양의 최대값
const UMTR = { bleedExt:60, bleedInt:20, vaso:15, pump:5, spasm:15, lung:10, edema:15, secret:15, tptx:20, drive:15, con:15, icp:10, glu:20, temp:1, pain:2 };
const UMEVK = ['bleedExt','lost','vaso','pump','spasm','lung','edema','secret','tptx','drive','con','icp','glu','temp','pain','anx','seiz'], UMR = { act:'이 행동을 했는가', not:'이 행동을 하지 않았는가', again:'한 뒤에 다시 확인했는가', ask:'이것을 물었는가', exam:'이곳을 검진했는가', leave:'제때 출발했는가' };
const UMPICS = {}; CASES.forEach(c => { const P = PXD.cases[c.id]; if (/^EF-(11|14|32)$/.test(c.id)) return; c.patients.forEach((p, i) => { if (P && P.pt[i] && PXD.img[`lie/${c.id}_${i+1}`]) UMPICS[`${c.id}_${i+1}`] = { age:p.age, sex:p.sex, kid:P.pt[i].kid ? 1 : 0, look:p.look, P:P.pt[i] }; }); });
const UMPP = {}; Object.keys(PXD.cases).forEach(k => { const q = PXD.cases[k].people[0]; if (q && k !== 'EF-14' && PXD.img['pp/' + q[0]]) UMPP[q[0]] = q; });

/* --- 안전한 자료로 고치기 --- */
function umFix(o){
  o = umObj(o); const f = umObj(o.info), s = umObj(o.site), k = umObj(o.call), p = umObj(umArr(o.pts, 1)[0]), b = umObj(o.by), pic = umHas(UMPICS, p.pic) ? p.pic : 'EF-02_1', K = UMPICS[pic], kid = !!K.kid, d = { v:UM_VER };
  d.info = { title:umTxt(f.title, 24), cat:umPick(f.cat, UMCAT, '의식변화'), lv:umPick(f.lv, UMLV, '기본'), time:typeof f.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(f.time) ? f.time : '14:00', place:umTxt(f.place, 24), dispatch:umTxt(f.dispatch, 140), goal:umTxt(f.goal, 80), teach:umTxt(f.teach, 300) };
  const hz = umHas(UMHZ, s.hz) ? s.hz : 'none';
  d.site = { bg:umHas(UMBG, s.bg) ? s.bg : 'EF-04', props:s.props === false ? false : true, dark:!!s.dark, out:!!s.out, cold:!!s.cold, tight:!!s.tight, noise:!!s.noise, way:umHas(UMWAY, s.way) ? s.way : 'flat', wx:umArr(s.wx, 5).filter((x, i, A) => umHas(WXN, x) && A.indexOf(x) === i), hz, q:umTxt(s.q, 90), good:umTxt(s.good, 60), bad:umTxt(s.bad, 60), why:umTxt(s.why, 140), saw:umTxt(s.saw, 140) }; if (!d.site.wx.length) d.site.wx = ['clear'];
  d.call = { who:umTxt(k.who, 12), near:umTxt(k.near, 12), face:umPick(k.face, UMFACE, 'F31 wave jacket'), nface:umPick(k.nface, UMFACE, 'M45 side shirt'), eta:umNum(k.eta, 1, 15, 4), kit:umArr(k.kit, 4).filter((x, i, A) => umHas(KIT, x) && x !== 'ob' && A.indexOf(x) === i), talk:umArr(k.talk, 10).map(x => ({ w:umObj(x).w === 'd' ? 'd' : 'c', t:umTxt(umObj(x).t, 90) })).filter(x => x.t), q:umArr(k.q, 8).map(x => { x = umObj(x); return { w:x.w === 'n' ? 'n' : 'c', q:umTxt(x.q, 50), a:umTxt(x.a, 90) }; }).filter(x => x.q && x.a), tell:umArr(k.tell, 6).map(x => { x = umObj(x); return { ok:!!x.ok, t:umTxt(x.t, 60), r:umTxt(x.r, 80), why:umTxt(x.why, 120), fx:umHas(UMTX, x.fx) ? x.fx : 'none' }; }).filter(x => x.t && x.r), said:umTxt(k.said, 80), real:umTxt(k.real, 160) }; if (!d.call.kit.length) d.call.kit = ['mon','air'];
  const c = {}, pc = umObj(p.c); Object.entries(UMC).forEach(([n, [, , lo, hi, df, st]]) => { const v = umNum(pc[n], lo, hi, df, st); if (v !== df) c[n] = v; }); if (kid && c.lost) c.lost = Math.min(c.lost, 700);
  const base = {}, pb = umObj(p.base); Object.entries(UMBASE).forEach(([n, [, , lo, hi, df]]) => { base[n] = umNum(pb[n], n === 'sbp' && kid ? 70 : lo, hi, kid ? { hr:105, sbp:98, rr:22, spo2:98 }[n] : df); });
  const T = (L, src, n) => Object.fromEntries(L.map(x => [x, umTxt(umObj(src)[x], n)]).filter(x => x[1])), H = ['sx','event','onset','provoke','quality','radiate','severity','allergy','meds','pmh','last','pde5','lkw'], ex = {}; Object.keys(EXAM_NAME).forEach(r => { const x = umObj(umObj(p.exam)[r]), t = umTxt(x.t, 120), fd = umArr(x.f, 3).filter((y, i, A) => umHas(UMF, y) && A.indexOf(y) === i); if (t || fd.length) ex[r] = { t:t || fd.map(y => UMF[y]).join(', ') + ' 소견이 있습니다.', f:fd, ...(umTxt(x.re, 60) ? { re:umTxt(x.re, 60) } : {}) }; });
  const age = umNum(p.age, kid ? 1 : 14, kid ? 13 : 99, K.age), ar = umObj(p.arrest), site = umHas(UMSITE, p.bleedAt) ? p.bleedAt : 'none';
  if (site === 'none') delete c.bleedExt;
  d.pts = [{ pic, sur:umTxt(p.sur, 2).replace(/[^가-힣]/g, '') || '김', age, sex:K.sex, wt:umNum(p.wt, 6, 160, kid ? clamp(age*2 + 9, 8, 45) : K.sex === 'M' ? 72 : 57), posture:umHas(UMPOS, p.posture) ? p.posture : 'supine', best:umHas(UMPOS, p.best) ? p.best : 'supine', base, c, bleedAt:site, spurt:!!p.spurt && site !== 'none' && UMSITE[site][3] === 1, flags:Object.keys(UMFLAG).filter(x => umArr(p.flags, 20).includes(x)), ecg:umHas(UMECG, p.ecg) ? p.ecg : 'nl', pupil:umTxt(p.pupil, 50), skin:umTxt(p.skin, 40), exam:ex, hide:umTxt(p.hide, 120), stroke:umTxt(p.stroke, 90), arrest:ar.on ? { on:true, rhythm:umHas(UMRH, ar.rhythm) ? ar.rhythm : 'VF', noflow:umNum(ar.noflow, 20, 600, 90, 10), cause:umTxt(ar.cause, 20) } : { on:false, rhythm:'VF', noflow:90, cause:'' }, say:T(['A','C'], p.say, 60), idle:umArr(p.idle, 4).map(x => umTxt(x, 50)).filter(Boolean), hist:T(H, p.hist, 110) }];
  d.by = { pic:umHas(UMPP, b.pic) ? b.pic : '', who:umTxt(b.who, 10), hist:T(H, b.hist, 110), conf:Object.fromEntries(Object.entries(umObj(b.conf)).filter(([x, y]) => H.includes(x) && UMCOND.includes(y))) };
  d.trend = umArr(o.trend, 5).map(x => { x = umObj(x); const n = umHas(UMTR, x.k) ? x.k : null; return n && { k:n, d:umNum(x.d, -UMTR[n], UMTR[n], 0, n === 'temp' ? .1 : .5), stop:umAct(x.stop, ''), back:!!x.back }; }).filter(x => x && x.d);
  d.ev = umArr(o.ev, 6).map(x => { x = umObj(x); const w = x.when === 'ride' ? 'ride' : 'site'; return { title:umTxt(x.title, 20), text:umTxt(x.text, 140), hint:umTxt(x.hint, 100), when:w, at:w === 'ride' ? umNum(x.at, 10, 90, 40, 5) : umNum(x.at, 30, 1200, 180, 10), prob:umNum(x.prob, 10, 100, 100, 10), unless:umAct(x.unless, ''), fx:umArr(x.fx, 4).map(y => { y = umObj(y); const n = UMEVK.includes(y.k) ? y.k : null; if (!n) return null; const m = UMC[n], r = n === 'seiz' ? 1 : m[3] - m[2]; return { k:n, d:n === 'seiz' ? 1 : umNum(y.d, -r, r, 0, m[5]) }; }).filter(y => y && y.d), arrest:umHas(UMRH, x.arrest) ? x.arrest : '', fix:umArr(x.fix, 6).map(y => umAct(y, '')).filter((y, i, A) => y && A.indexOf(y) === i) }; }).filter(x => x.title);
  d.hosp = umArr(o.hosp, 5).map(x => { x = umObj(x); return { n:umTxt(x.n, 22), eta:umNum(x.eta, 1, 60, 8), tags:umArr(x.tags, 4).map(y => umTxt(y, 14)).filter(Boolean), ok:umNum(x.ok, 0, 2, 1), why:umTxt(x.why, 120) }; }).filter(x => x.n);
  d.imp = umArr(o.imp, 4).map(x => umTxt(x, 30)); while (d.imp.length < 4) d.imp.push(''); d.impOk = umNum(o.impOk, 0, 3, 0);
  d.rub = umArr(o.rub, 12).map(x => { x = umObj(x); const n = umHas(UMR, x.k) ? x.k : null; if (!n) return null; const r = { k:n, w:umNum(x.w, 2, 20, 8), why:umTxt(x.why, 120) }; if (n === 'act' || n === 'not' || n === 'again') { r.a = umAct(x.a, ''); if (!r.a) return null; } if (n === 'again') { r.b = umAct(x.b, ''); if (!r.b) return null; } if (n === 'act') r.t = umNum(x.t, 0, 1800, 0, 10); if (n === 'leave') r.t = umNum(x.t, 60, 3600, 600, 30); if (n === 'ask') { r.h = umPick(x.h, H, 'allergy'); } if (n === 'exam') { r.r = umHas(EXAM_NAME, x.r) ? x.r : 'chest'; } return r; }).filter(Boolean);
  return d;
}

/* --- 사례로 바꾸기 --- */
const umT = s => s < 60 ? `${s}초` : `${Math.floor(s/60)}분${s % 60 ? ` ${s % 60}초` : ''}`, umQn = k => (QS.concat([Q_PDE, Q_LKW]).find(q => q[0] === k) || [k, k])[1].replace(/ \(.\)$/, '');
const umRubT = r => ({ act:() => r.t ? `${umT(r.t)} 안에 ${ACT[r.a].nm}` : ACT[r.a].nm, not:() => `${ACT[r.a].nm}${jong(ACT[r.a].nm) ? '을' : '를'} 하지 않음`, again:() => `${ACT[r.a].nm} 뒤 ${ACT[r.b].nm}`, ask:() => `${umQn(r.h)} 물어보기`, exam:() => `${EXAM_NAME[r.r]} 검진`, leave:() => `${umT(r.t)} 안에 현장 출발` })[r.k]();
function umRub(r){
  const a = r.a && ACT[r.a], dom = r.k === 'ask' ? '소통' : r.k === 'exam' ? '평가' : r.k === 'leave' ? '시간' : ({ scene:'안전', primary:'평가', vitals:'평가', exam:'평가', move:'이송' })[ACT[r.k === 'again' ? r.b : r.a].cat] || '처치', done = (p, id, from, to) => S.acts.some(x => x.p === p.i && x.id === id && x.ok && x.t > from && x.t <= to), no1 = id => ACT[id].lv === 1 && S.grade === 2;
  const f = { act:p => no1(r.a) ? null : done(p, r.a, -1, r.t || 1e9), not:p => !S.acts.some(x => x.p === p.i && x.id === r.a), again:p => { if (no1(r.a) || no1(r.b)) return null; const z = S.acts.filter(x => x.p === p.i && x.id === r.a && x.ok)[0]; return !!z && done(p, r.b, z.t, 1e9); }, ask:p => !!p.known[r.h], exam:p => !!p.find['ex_' + r.r], leave:() => S.depT !== undefined && S.depT !== null && S.depT <= r.t }[r.k];
  return [dom, r.w, umRubT(r), r.why || '만든 사람이 정한 채점 기준입니다.', f];
}
function umAdd(p, k, d){ if (k === 'seiz') { p.c.seiz = d > 0; return; } const m = UMC[k], x = UMPCT(k) ? d/100 : d; if (k === 'glu') p.c.gluT = null; p.c[k] = clamp((p.c[k] || 0) + x, umC(k, m[2]), umC(k, m[3])); if (k === 'bleedExt' && d > 0) { p.dev.tq = null; p.dev.tq2 = null; p.dev.pack = null; p.pressed = false; } }
function umCase(doc, id){
  const d = umFix(doc), P = d.pts[0], K = UMPICS[P.pic], st = UMSITE[P.bleedAt], F = Object.fromEntries(P.flags.map(x => [x, true])), has = Object.keys(d.by.hist).length > 0 && d.by.who, bleeds = P.bleedAt !== 'none', hz = UMHZ[d.site.hz], fail = { fail:1, kind:d.site.hz, title:hz[1], text:hz[2], why:d.site.why || '도착하면 먼저 현장의 위험을 확인합니다.' };
  const exam = {}; Object.entries(P.exam).forEach(([r, x]) => { exam[r] = { t:x.t, ...(x.f.length ? { f:x.f } : {}), ...(x.re ? { re:x.re } : {}) }; }); if (bleeds) { const r = st[4], x = exam[r]; exam[r] = { ...(x || {}), t:x ? x.t : `${st[5]}에 피가 나는 상처가 있습니다.`, f:[...new Set([...(x && x.f || []), 'bleed'])] }; }
  const pt = { name:P.sur + '○○', age:P.age, sex:P.sex, wt:P.wt, posture:P.posture, bestPos:P.best, look:K.look, base:{ ...P.base }, c:Object.fromEntries(Object.entries(P.c).map(([k, v]) => [k, umC(k, v)])), exam, pupil:P.pupil || '양쪽 3 mm, 빛 반사 정상', ecg12:{ nl:'동성리듬, ST 분절 변화 없음', inf:'II, III, aVF ST 분절 상승', ant:'V1~V4 ST 분절 상승' }[P.ecg], hist:{ ...(P.arrest.on ? {} : { me:P.hist }), ...(has ? { other:{ who:d.by.who, a:d.by.hist, conf:d.by.conf } } : {}) } };
  if (P.ecg !== 'ant') pt.ecgKey = P.ecg; ['needCsp','wound','legFx','cool','pde5','rv','af','co','heat','soak'].forEach(k => { if (F[k]) pt[k] = true; }); if (F.clammy) pt.clammy = 2; if (F.stroke) pt.cpss = P.stroke || '한쪽 입꼬리가 처지고 같은 쪽 팔이 떨어지며 발음이 뭉개집니다.';
  if (bleeds) { pt.wound = true; pt.bleedText = `${st[5]}에서 ${P.spurt ? '선홍색 피가 뿜어져' : '피가 계속 흘러'} 나옵니다.`; if (st[3]) pt.limbBleed = true; else pt.junc = true; if (P.spurt) pt.arterial = true; if (P.bleedAt === 'thigh') pt.thigh = true; }
  if (P.skin) { const t = P.skin; pt.skinT = () => t; } if (P.hide) pt.exposeFind = { t:P.hide, f:(P.exam.chest ? P.exam.chest.f : []).filter(x => x === 'chestwound' || x === 'sucking') }; if (P.arrest.on) pt.arrest = { rhythm:P.arrest.rhythm, noflow:P.arrest.noflow, cause:P.arrest.cause || '원인 모름' };
  if (Object.keys(P.say).length) pt.hello = { ...P.say }; if (P.idle.length) pt.pool = { A:P.idle.slice() };
  const trauma = d.info.cat === '외상' || bleeds, xq = [...(F.pde5 || P.hist.pde5 ? [Q_PDE] : []), ...(F.stroke ? [Q_LKW] : [])];
  const sc = { id, um:1, title:d.info.title || '이름 없는 임무', cat:d.info.cat, lv:d.info.lv, est:'', xp:0, env:'home', time:d.info.time, place:d.info.place || UMBG[d.site.bg], dispatch:d.info.dispatch, goal:d.info.goal || '현장에서 환자를 평가하고 알맞은 병원으로 이송하기', trauma, csp:!!F.needCsp, noIV:false, scene:{ q:d.site.q || '현장에 도착했습니다. 무엇부터 할까요?', o:[[d.site.good || '주변의 위험을 확인하고 안전한 쪽으로 접근한다', 1], [d.site.bad || '확인하지 않고 바로 환자에게 간다', 0, d.site.why || '현장의 위험을 먼저 확인해야 합니다.']] }, sceneText:'현장이 안전한지 확인하고 접근했습니다.', mechText:d.site.saw || '특별한 단서가 보이지 않습니다.', patients:[pt], ...(xq.length ? { extraQ:xq } : {}), hosp:d.hosp.map(h => ({ ...h, tags:h.tags.slice() })), imp:d.imp.map((x, i) => x || `보기 ${i + 1}`), impOk:d.impOk, teach:d.info.teach, refs:['L14','EDU'], rub:d.rub.map(umRub) };
  sc.hz = d.site.hz === 'none' ? { rush:{ title:'서두르다 길이 막혔습니다', text:'주변을 살피지 않고 들어가 장비를 옮길 자리를 다시 만드느라 시간이 지났습니다.', fx:() => {} } } : { rush:fail };
  if (d.trend.length) sc.tick = (p, S, dt) => { if (p.ar) return; d.trend.forEach(t => { const on = t.stop && p.done[t.stop] !== undefined, m = UMC[t.k], k = UMPCT(t.k) ? .01 : 1; if (!on) { if (t.k === 'glu' && p.c.gluT != null || t.k === 'bleedExt' && (p.dev.tq || p.dev.pack || p.pressed)) return; p.c[t.k] = clamp((p.c[t.k] || 0) + t.d*k*dt/60, umC(t.k, m[2]), umC(t.k, m[3])); } else if (t.back) { const z = umC(t.k, m[4]), s = Math.abs(t.d)*k*dt/60, q = p.c[t.k]; p.c[t.k] = Math.abs(q - z) <= s ? z : q + Math.sign(z - q)*s; } }); };
  if (d.ev.length) sc.events = d.ev.map(e => ({ ...(e.when === 'ride' ? { trans:e.at/100 } : { at:e.at }), prob:e.prob/100, when:p => !p.ar && !S.tev && !(e.unless && p.done[e.unless] !== undefined), run:p => {
    e.fx.forEach(x => umAdd(p, x.k, x.d)); S.data.um = S.data.um || {}; S.data.um[e.title] = S.t; if (e.arrest) { log('evt', `돌발 상황: ${e.title}`, p); startArrest(p, e.arrest, { cause:P.arrest.cause || '상태 악화' }); S.ff = 0; UI.popup('danger', e.title, e.text || '환자가 갑자기 반응이 없습니다.'); return; }
    if (!e.fix.length) { S.ff = 0; log('evt', `돌발 상황: ${e.title}`, p); UI.popup('info', e.title, e.text || '환자 상태가 달라졌습니다.'); return; }
    tevent(p, e.title, e.text || '환자 상태가 달라졌습니다.', q => { if (q.ar) return true; const ok = after(q, e.fix); if (ok && e.fx.some(x => x.k === 'seiz')) q.c.seiz = false; return ok; }, e.hint || `${e.fix.map(x => ACT[x].nm).join(', ')} 가운데 필요한 것을 하세요.`); } }));
  d.ev.filter(e => e.fix.length && !e.arrest).forEach(e => sc.rub.push(['처치', 6, `돌발 상황 대처: ${e.title}`, e.hint || '상태가 바뀌면 다시 평가하고 바로 대처합니다.', (p, S) => { if (!S.data.um || !S.data.um[e.title]) return null; const z = S.tevDone.find(x => x.title === e.title); return !!z && z.end - z.t <= 150; }]));
  const q = d.call.q.map((x, i) => ['q' + i, x.w, x.q, x.a]), known = has ? d.by.hist : P.hist; [['pmh','앓던 병이 있나요?'],['meds','드시는 약이 있나요?'],['allergy','약이나 음식 알레르기가 있나요?']].forEach(([k, t]) => { if (known[k] && q.length < 8) q.push([k, 'c', t, '', k]); }); if (!q.length) q.push(['q0','c','지금 환자는 어떤가요?','잘 모르겠어요. 빨리 와 주세요.']);
  const tell = d.call.tell.map((x, i) => ['t' + i, x.ok ? 1 : 0, x.t, x.r, UMTX[x.fx][1], x.why || (x.ok ? '도착하기 전까지 환자를 지켜 줍니다.' : '환자에게 해가 될 수 있습니다.')]); if (!tell.some(x => x[1])) tell.push(['tc',1,'환자 곁을 지키며 숨을 잘 쉬는지 보게 하기','네, 보고 있을게요.',{ anx:-.4 },'상태가 바뀌면 바로 알 수 있습니다.']);
  const call = { who:d.call.who || (has ? d.by.who : '신고자'), near:d.call.near || '옆에 있던 사람', eta:d.call.eta*60, kit:d.call.kit, fld:[], wx:d.site.wx, talk:[...(d.call.talk.length && d.call.talk[0].w === 'd' ? [] : ['d|119 상황실입니다. 무슨 일이세요?']), ...d.call.talk.map(x => `${x.w}|${x.t}`), ...(d.call.talk.some(x => x.w === 'c') ? [] : [`c|${d.info.dispatch || '빨리 와 주세요!'}`])], q, tell, turn:P.arrest.on ? ['c','팔에 힘이 빠졌어요. 잠깐 멈춰도 돼요?',[['옆 사람과 바꿔 가며 계속 눌러 주세요',1,'네, 바꿨어요. 계속 누르고 있어요.',{}],['구급차가 올 때까지 쉬세요',0,'네… 기다릴게요.',{ nf:40 }],['살살, 천천히 눌러도 됩니다',0,'네, 살살 누를게요.',{ nf:20 }]]] : ['c','언제 도착하세요? 상태가 나빠지면 어떡하죠?',[['곧 도착합니다. 숨을 안 쉬거나 불러도 대답이 없으면 바로 말해 주세요',1,'네, 지켜보고 있을게요.',{ anx:-.3 }],['일으켜 세워서 걷게 해 보세요',0,'어… 어지럽다고 주저앉았어요.',{ anx:.8, lost:0 }],['물이나 약을 먹여 보세요',0,'네… 어, 사레가 들렸어요!',{ secret:.2 }]]], gap:[d.call.said || d.info.dispatch, d.call.real || `${sc.imp[sc.impOk]}이었습니다.`.replace(/이었습니다\.$/, m => jong(sc.imp[sc.impOk]) ? m : '였습니다.')] };
  const B = PXD.cases[d.site.bg], pp = d.by.pic && UMPP[d.by.pic], own = B.people[0]; const px = { rain:0, props:d.site.props ? B.props.filter(x => !/blood/.test(x[0]) || bleeds) : [], people:pp ? [own ? [pp[0], own[1], own[2]] : pp.slice()] : [], pt:[{ ...K.P, lie:[22,170], sit:(B.pt[0] || K.P).sit }] };
  return { doc:d, sc, call, place:{ ...(d.site.dark ? { dark:1 } : {}), ...(d.site.out ? { out:1 } : {}), ...(d.site.cold ? { cold:1 } : {}), ...(d.site.tight ? { tight:1, sp:'물건을 치우고 손이 들어갈 자리를 만들었습니다.' } : {}), ...(d.site.noise ? { noise:1 } : {}), way:[d.site.way, UMWAY[d.site.way][1]] }, face:[d.call.face, d.call.nface], px, pxg:bleeds ? { ...(st[1].length ? { tq:st[1] } : {}), g:st[2] } : F.legFx ? { sp:'splint_leg' } : {}, img:{ bg:PXD.img['bg/' + d.site.bg], lie:PXD.img['lie/' + P.pic], sit:PXD.img['sit/' + P.pic] } };
}
function umDrop(id){ if (!id) return; const i = CASES.findIndex(c => c.id === id); if (i >= 0) CASES.splice(i, 1); [CALL, PLACE, CFACE, PXD.cases, PXG].forEach(o => { delete o[id]; }); ['bg/' + id, `lie/${id}_1`, `sit/${id}_1`].forEach(k => { delete PXD.img[k]; }); }
function umReg(doc){                              // 게임의 표에 올린다. 한 번에 하나만 올려 두고, 새것을 올리면 앞의 것은 지운다
  umDrop(UM.id); const id = 'UM-' + (++UM.n), u = umCase(doc, id); CASES.push(u.sc); CALL[id] = u.call; PLACE[id] = u.place; CFACE[id] = u.face; PXD.cases[id] = u.px; PXG[id] = u.pxg; PXD.img['bg/' + id] = u.img.bg; PXD.img[`lie/${id}_1`] = u.img.lie; PXD.img[`sit/${id}_1`] = u.img.sit; UM.id = id; UM.doc = u.doc; return id;
}

/* --- 살펴보기 : 퍼블리시 전에 고칠 것과, 손대지 않으면 환자가 어떻게 되는지 --- */
const UMBAD = /(시발|씨발|씨팔|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새끼|좆|존나|지랄|니애미|느금마|창녀|미친년|미친놈|섹스|강간|야동|fuck|shit|bitch|nigger|porn)/i, UMPII = [[/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/, '전화번호'], [/\d{6}\s?-\s?[1-4]\d{6}/, '주민등록번호'], [/[\w.+-]+@[\w-]+\.\w{2,}/, '전자우편 주소'], [/https?:|www\.|\.(com|net|kr)\b/i, '인터넷 주소']];
function umTexts(o, L){ L = L || []; if (typeof o === 'string') L.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(x => umTexts(x, L)); return L; }
function umCheck(doc){
  const d = umFix(doc), L = [], add = (s, t) => L.push({ s, t }), P = d.pts[0], n = x => [...x].length;
  if (n(d.info.title) < 4) add('info', '임무 이름을 4글자 이상 적어 주세요.'); if (n(d.info.place) < 2) add('info', '장소 이름을 적어 주세요.'); if (n(d.info.dispatch) < 10) add('info', '신고 내용을 10글자 이상 적어 주세요.'); if (n(d.info.teach) < 15) add('info', '이 임무에서 배울 점을 15글자 이상 적어 주세요.');
  if (d.site.hz !== 'none' && (!d.site.q || !d.site.good || !d.site.bad)) add('site', '현장 위험을 골랐다면 상황과 두 가지 선택을 적어 주세요.');
  if (!P.arrest.on && !P.hist.sx) add('people', '환자가 말할 증상을 적어 주세요.'); if (!Object.keys(d.by.hist).length && !P.hist.event) add('people', '환자나 주변 사람 가운데 한 명은 어떻게 된 일인지 말해야 합니다.'); if (Object.keys(d.by.hist).length && !d.by.who) add('people', '주변 사람이 누구인지 적어 주세요.');
  if (d.hosp.length < 2) add('hosp', '병원을 두 곳 이상 넣어 주세요.'); if (!d.hosp.some(h => h.ok === 2)) add('hosp', '이 환자에게 맞는 병원이 한 곳은 있어야 합니다.'); if (d.hosp.some(h => !h.why)) add('hosp', '병원마다 맞거나 맞지 않는 이유를 적어 주세요.');
  if (d.imp.some(x => !x) || new Set(d.imp).size < 4) add('score', '인계할 때 고를 추정 진단 네 가지를 서로 다르게 적어 주세요.'); if (d.rub.length < 3) add('score', '채점 기준을 세 개 이상 넣어 주세요.'); if (d.rub.some(r => !r.why)) add('score', '채점 기준마다 이유를 적어 주세요.');
  const all = umTexts(d); if (all.some(t => UMBAD.test(t.replace(/[\s.\-_*~!0-9]/g, '')))) add('info', '욕설이나 성적인 표현이 들어 있습니다. 지워 주세요.'); UMPII.forEach(([r, w]) => { if (all.some(t => r.test(t))) add('info', `${w}가 들어 있습니다. 실제 사람의 정보는 넣을 수 없습니다.`); });
  const z = umWatch(d); if (z.ar && z.ar <= 90 && !P.arrest.on) add('pt', '환자가 1분 30초 안에 심정지에 빠집니다. 도착해서 손쓸 시간이 없으니 증상을 조금 낮춰 주세요.');
  return { fix:L, watch:z };
}
function umWatch(doc){                            // 아무것도 하지 않았을 때 10분 동안의 변화. 지금 하던 게임은 건드리지 않는다
  const S0 = S, keep = {}, hush = ['popup','toast','sfx','render','ask','anim','fail','end','compare']; hush.forEach(k => { keep[k] = UI[k]; UI[k] = () => {}; });
  try { const u = umCase(doc, 'UM-0'); CALL['UM-0'] = u.call; PLACE['UM-0'] = u.place; startSim(u.sc, 1, 'easy', 7); const p = S.pts[0], V = () => ({ t:S.t, hr:Math.round(p.v.hr), sbp:Math.round(p.v.sbp), rr:Math.round(p.v.rr), spo2:Math.round(p.v.spo2), gcs:Math.round(p.v.gcs), temp:+p.v.temp.toFixed(1), av:p.ar ? 'X' : avpu(p) }), R = [V()]; let ar = p.ar ? 1 : 0;
    for (let i = 1; i <= 600; i++) { if (!p.ar) { physio(p, 1); if (u.sc.tick && !p.ar) u.sc.tick(p, S, 1); } S.t = i; if (p.ar && !ar) ar = i; if (i % 60 === 0) R.push(V()); } return { ar, R };
  } catch (e) { return { ar:0, R:[], err:1 }; } finally { S = S0; hush.forEach(k => { UI[k] = keep[k]; }); delete CALL['UM-0']; delete PLACE['UM-0']; }
}

/* --- 처음부터 쓰지 않게 돕는 본보기. 게임의 사례에서 글자와 숫자만 옮겨 온다 --- */
function umFrom(id, more){
  const c = CASES.find(x => x.id === id), k = CALL[id], w = PLACE[id] || {}, p = c.patients[0], str = v => typeof v === 'string' ? v : '', strs = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => typeof v === 'string').map(([a, v]) => [a, v])), h = p.hist || {}, o = h.other || {}, B = PXD.cases[id];
  const fxOf = f => f.meet ? 'meet' : f.kn ? 'book' : f.nf < 0 ? 'cpr' : f.nf > 0 ? 'stop' : f.bl < 1 ? 'press' : f.bl > 1 ? 'worse' : f.pos === 'recovery' ? 'side' : f.secret ? 'choke' : f.anx < 0 ? 'calm' : f.anx > 0 ? 'upset' : f.late ? 'late' : 'none', hz = c.hz && c.hz.rush;
  const ex = {}; Object.entries(p.exam || {}).forEach(([r, x]) => { if (typeof x === 'string') ex[r] = { t:x, f:[] }; else if (typeof x !== 'function') ex[r] = { t:x.t, f:[].concat(x.f || []), re:str(x.re) }; });
  const d = { info:{ title:'', cat:c.cat, lv:c.lv, time:c.time, place:c.place, dispatch:c.dispatch, goal:c.goal, teach:c.teach }, site:{ bg:id, props:true, dark:w.dark, out:w.out, cold:w.cold, tight:w.tight, noise:w.noise, way:w.way ? w.way[0] : 'flat', wx:k.wx, hz:hz && hz.fail ? hz.kind : 'none', q:c.scene.q, good:c.scene.o.find(x => x[1])[0], bad:c.scene.o.find(x => !x[1])[0], why:hz && hz.why || c.scene.o.find(x => !x[1])[2], saw:c.mechText }, call:{ who:k.who, near:k.near, face:CFACE[id][0], nface:CFACE[id][1], eta:Math.round(k.eta/60), kit:k.kit, talk:k.talk.map(x => ({ w:x[0], t:x.slice(2) })), q:k.q.filter(x => x[3]).map(x => ({ w:x[1], q:x[2], a:x[3] })), tell:k.tell.map(x => ({ ok:!!x[1], t:x[2], r:x[3], why:x[5], fx:fxOf(x[4]) })), said:k.gap[0], real:k.gap[1] },
    pts:[{ pic:id + '_1', sur:p.name[0], age:p.age, sex:p.sex, wt:p.wt, posture:p.posture, best:p.bestPos, base:p.base, c:Object.fromEntries(Object.entries(p.c || {}).filter(([n]) => UMC[n]).map(([n, v]) => [n, UMPCT(n) ? v*100 : +v])), flags:Object.keys(UMFLAG).filter(x => x === 'stroke' ? p.cpss : p[x]), ecg:p.ecgKey || (/V1~V4/.test(p.ecg12 || '') ? 'ant' : 'nl'), pupil:str(p.pupil), exam:ex, hide:p.exposeFind ? p.exposeFind.t : '', stroke:str(p.cpss), arrest:p.arrest ? { on:true, ...p.arrest } : {}, say:strs(p.hello), idle:((p.pool || {}).A || []), hist:strs(h.me), ...(more.pt || {}) }],
    by:{ pic:B.people[0] ? B.people[0][0] : '', who:o.who || '', hist:strs(o.a), conf:o.conf }, trend:more.trend || [], ev:more.ev || [], hosp:c.hosp, imp:c.imp, impOk:c.impOk, rub:more.rub };
  return umFix(d);
}
const UMTPL = [
  { id:'blank', t:'처음부터 만들기', s:'빈칸에서 시작합니다', make:() => umFix({ info:{ title:'' }, site:{ bg:'EF-04' }, pts:[{ pic:'EF-22_1' }], hosp:[{ n:'한빛대학병원 권역응급의료센터', eta:12, ok:2 }, { n:'중앙병원', eta:6, ok:1 }], rub:[] }) },
  { id:'EF-04', t:'말이 이상한 환자', s:'저혈당, 혈당 재기와 포도당', more:{ trend:[{ k:'glu', d:-1, stop:'dex' }], ev:[{ title:'다시 식은땀', text:'환자가 "또 손이 떨린다"고 말합니다. 인슐린 효과가 남아 있을 수 있습니다.', hint:'혈당을 다시 측정하세요.', when:'ride', at:40, fx:[{ k:'glu', d:-25 }], fix:['bst'] }], rub:[{ k:'act', a:'bst', t:210, w:18, why:'의식변화 환자에서 바로 되돌릴 수 있는 원인입니다.' }, { k:'act', a:'dex', t:0, w:16, why:'의식이 처져 삼킬 수 없으면 정맥으로 투여합니다.' }, { k:'not', a:'oralglu', w:10, why:'의식이 흐릴 때 먹이면 사레와 질식 위험이 있습니다.' }, { k:'again', a:'dex', b:'bst', w:10, why:'효과를 확인하고 다시 투여할지 판단합니다.' }, { k:'act', a:'stroke', t:0, w:6, why:'저혈당은 뇌졸중처럼 보일 수 있습니다.' }, { k:'ask', h:'meds', w:8, why:'인슐린과 식사 시간이 원인을 알려 줍니다.' }] } },
  { id:'EF-03', t:'알레르기로 숨이 막힘', s:'아나필락시스, 에피네프린', more:{ trend:[{ k:'vaso', d:5, stop:'epipen', back:true }, { k:'edema', d:3, stop:'epipen', back:true }, { k:'spasm', d:3.5, stop:'epipen', back:true }], ev:[{ title:'증상 재악화', text:'"다시… 목이 조여요." 두드러기가 번지고 목소리가 쉽니다.', hint:'혈압을 다시 재고 재투여를 고려하세요.', when:'ride', at:50, prob:60, fx:[{ k:'vaso', d:15 }, { k:'edema', d:10 }], fix:['nibp','epipen','reass'] }], rub:[{ k:'act', a:'epipen', t:300, w:18, why:'사망을 줄이는 첫 번째 약입니다. 늦을수록 나빠집니다.' }, { k:'act', a:'o2', t:0, w:8, why:'목 부종과 저산소증에 대비합니다.' }, { k:'act', a:'pos', t:0, w:8, why:'눕히고 다리를 올리면 혈압이 덜 떨어집니다.' }, { k:'again', a:'epipen', b:'reass', w:10, why:'5~15분 뒤 호전이 없으면 다시 투여합니다.' }, { k:'ask', h:'allergy', w:6, why:'원인 물질은 병원에 꼭 알려야 합니다.' }] } },
  { id:'EF-01', t:'갑자기 쓰러진 심정지', s:'가슴압박과 제세동', more:{ rub:[{ k:'act', a:'cpr', t:60, w:14, why:'압박이 끊긴 시간만큼 생존 가능성이 줄어듭니다.' }, { k:'act', a:'analyze', t:150, w:16, why:'심실세동의 핵심 치료는 빠른 제세동입니다.' }, { k:'act', a:'bvm', t:0, w:8, why:'압박과 함께 산소를 넣어 줍니다.' }, { k:'act', a:'epi', t:0, w:8, why:'제세동에 실패하면 3~5분 간격으로 투여합니다.' }] } },
  { id:'EF-25', t:'팔에서 뿜는 피', s:'지혈대와 빠른 이송', bg:'EF-29', more:{ pt:{ bleedAt:'arm', spurt:true }, ev:[{ title:'지혈대가 느슨해짐', text:'차가 흔들리며 지혈대가 밀려 거즈가 다시 붉게 젖습니다.', hint:'지혈대를 다시 조이세요.', when:'ride', at:35, fx:[{ k:'bleedExt', d:120 }], fix:['tq','tq2','press'] }], rub:[{ k:'act', a:'tq', t:60, w:20, why:'팔다리 큰 출혈은 1분 안에 막습니다.' }, { k:'act', a:'warm', t:0, w:8, why:'체온이 떨어지면 피가 잘 굳지 않습니다.' }, { k:'act', a:'o2', t:0, w:6, why:'쇼크 환자에게 고농도 산소를 줍니다.' }, { k:'leave', t:600, w:12, why:'피를 많이 흘린 환자는 수술이 필요합니다.' }] } },
  { id:'EF-05', t:'말을 잇지 못하는 천식', s:'호흡 평가와 기관지확장제', more:{ trend:[{ k:'spasm', d:1.5, stop:'neb' }], ev:[{ title:'지쳐 가는 호흡', text:'어깨를 들썩이던 환자가 말수가 줄고 눈이 감깁니다.', hint:'호흡음을 다시 듣고 환기를 도우세요.', when:'ride', at:40, fx:[{ k:'spasm', d:15 }, { k:'drive', d:-25 }], fix:['bvm','neb','lung'] }], rub:[{ k:'act', a:'lung', t:180, w:12, why:'쌕쌕거림이 사라지는 것은 더 위험한 신호일 수 있습니다.' }, { k:'act', a:'o2', t:180, w:10, why:'산소포화도를 먼저 올립니다.' }, { k:'act', a:'neb', t:0, w:14, why:'좁아진 기관지를 넓힙니다.' }, { k:'again', a:'neb', b:'reass', w:10, why:'효과가 없으면 환기를 준비합니다.' }, { k:'not', a:'npa', w:4, why:'숨길이 막힌 것이 아니라 기관지가 좁아진 환자입니다.' }] } },
  { id:'EF-02', t:'가슴, 명치가 아픔', s:'심근경색과 약의 금기', more:{ ev:[{ title:'혈압 저하', text:'환자가 하품을 하며 "어지럽다"고 말합니다. 얼굴이 창백합니다.', hint:'혈압을 다시 재고 눕히세요.', when:'ride', at:40, fx:[{ k:'pump', d:-15 }], fix:['nibp','pos','fluid'] }], rub:[{ k:'act', a:'ecg12', t:600, w:12, why:'첫 접촉 뒤 10분 안의 심전도가 치료를 앞당깁니다.' }, { k:'ask', h:'pde5', w:10, why:'묻지 않으면 먼저 말하지 않는 정보입니다.' }, { k:'not', a:'ntg', w:14, why:'발기부전 치료제를 먹었거나 우심실 경색이면 혈압이 급히 떨어집니다.' }, { k:'leave', t:720, w:10, why:'심장 근육은 시간이 지날수록 죽습니다.' }] } },
];
const umTpl = id => { const t = UMTPL.find(x => x.id === id) || UMTPL[0]; if (t.make) return t.make(); const d = umFrom(t.id, t.more); if (t.bg) { d.site.bg = t.bg; d.by.pic = ''; } return umFix(d); };
const umList = () => ({ ver:UM_VER, tpl:UMTPL.map(t => ({ id:t.id, t:t.t, s:t.s, pic:t.make ? '' : t.id + '_1', bg:t.bg || (t.make ? '' : t.id) })), cat:UMCAT, lv:UMLV, bg:UMBG, way:Object.fromEntries(Object.entries(UMWAY).map(([k, x]) => [k, x[0]])), wx:Object.fromEntries(Object.entries(WXN).map(([k, x]) => [k, x[0]])), hz:Object.fromEntries(Object.entries(UMHZ).map(([k, x]) => [k, x[0]])), cause:UMC, base:UMBASE, bleed:Object.fromEntries(Object.entries(UMSITE).map(([k, x]) => [k, { t:x[0], limb:x[3] || 0 }])), find:UMF, flag:UMFLAG, ecg:UMECG, pos:UMPOS, rhythm:UMRH, conf:UMCOND, face:UMFACE.map(f => ({ v:f, t:`${+f.slice(1, 3) >= 60 ? '노년' : `${f[1]}0대`} ${f[0] === 'M' ? '남성' : '여성'}, ${UMFN[f.split(' ')[2]] || ''}` })), tell:Object.fromEntries(Object.entries(UMTX).map(([k, x]) => [k, x[0]])), kit:Object.fromEntries(Object.entries(KIT).filter(([k]) => k !== 'ob').map(([k, x]) => [k, { t:x[0], ic:x[1] }])), kitMax:KITMAX, act:umActs().map(a => ({ v:a.id, t:a.nm, c:a.cat, g1:a.lv === 1 })), actCat:Object.fromEntries(CATS.map(c => [c[0], c[1]])), trend:UMTR, evk:UMEVK, rub:UMR, exam:EXAM_NAME, ask:Object.fromEntries(QS.concat([Q_PDE, Q_LKW]).map(q => [q[0], { t:umQn(q[0]), q:q[2] }])), pics:Object.entries(UMPICS).map(([k, x]) => ({ v:k, age:x.age, sex:x.sex, kid:x.kid })), people:Object.keys(UMPP) });

/* =====================================================================
   다리 : Flutter 가 부르는 함수 EMT.*  규칙을 바꾸지 않고, 상태를 읽어 글자와 숫자(JSON)로만 넘긴다
   화면은 "칸"의 목록이다. 칸의 k 가 종류, id 와 v 가 눌렀을 때 돌려줄 값이다. 모양은 Flutter 가 정한다
   ===================================================================== */
Object.assign(AIC, { lift:'lift', refuse:'rec', pump:'iv', dope:'vent', light:'bulb', cover:'umbrella', space:'space', door:'door', gearchk:'tank', ride:'wheel' });
Object.assign(IC, { bulb:'M9 18h6M10 21h4M12 3a6.500 6.500 0 0 0-4 11.600c.7.600 1 1.200 1 2V17h6v-.4c0-.8.3-1.400 1-2A6.500 6.500 0 0 0 12 3z', umbrella:'M12 3v1.500M3.500 13a8.500 8.500 0 0 1 17 0zM12 13v5.500a2 2 0 0 1-4 0', space:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9.500 12h5', door:'M6 21V4.500A1.500 1.500 0 0 1 7.500 3h9A1.500 1.500 0 0 1 18 4.500V21M3.500 21h17M14.500 11.500v2', tank:'M8.500 8.500V21h7V8.500a3.500 3.500 0 0 0-7 0zM12 5V3M9.500 3h5M8.500 13.500h7', wheel:'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 14v6.500M10 11.500L4 9.800M14 11.500l6-1.700', moon:'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z', rainy:'M7 14.500a4 4 0 0 1 .4-8A5.500 5.500 0 0 1 18 8a3.300 3.300 0 0 1-.5 6.500M8.500 17.500l-1 2.500M12.500 17.500l-1 2.500M16.500 17.500l-1 2.500', foggy:'M4 8h13M7 12h13M4 16h12M9 20h9', stairs:'M3.500 20H8v-4.500h4.500V11H17V6.500h3.500', lift:'M5.500 3.500h13v17h-13zM9.500 10.500L12 7.500l2.500 3M9.500 13.500l2.500 3 2.500-3', slope:'M3 19.500L10 8l4 6 2.500-3.500L21 19.500z', sea:'M3 9q2.250-3 4.500 0t4.500 0 4.500 0 4.500 0M3 15q2.250-3 4.500 0t4.500 0 4.500 0 4.500 0', bat:'M4 8h13.500v8H4zM20 10.500v3M7 10.500v3M10 10.500v3' });
const phNow = () => true, playDiff = () => Profile.settings.diff, calm = () => false, Snd = { play:k => out('sfx', { t:k }), lung(){}, tone(){} }, mePic = () => charFace(meIdx());
const RUNS = () => [], inTutNow = () => false; let sheetLive = null, popOn = false, sheetOn = false, hintId = null, who = 'me', cat = 'scene', scr = 'home', EV = [], POP = [], SH = null, Q = null, RES = null, menu = false, spdOpen = false;
const out = (k, o) => { EV.push({ k, ...o }); if (EV.length > 40) EV.shift(); }, strip = s => String(s == null ? '' : s).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const J = o => JSON.stringify(o, (k, v) => typeof v === 'string' && /[<&]/.test(v) && k !== 'svg' ? strip(v) : v);

/* --- 규칙이 화면에 알리는 일 --- */
UI.popup = (k, t, m) => { POP.push({ k, t, m }); S.paused = true; popOn = true; if (k === 'danger') { S.ff = 0; closeSheet(); } Snd.play(k === 'danger' ? 'alarm' : k === 'good' ? 'good' : 'alert'); };
UI.toast = (k, t, m) => out('toast', { c:k, t, m:m || '' }); UI.sfx = k => Snd.play(k); UI.ask = askPush; UI.anim = (p, k) => { if (S && p === P()) out('anim', { t:k }); }; UI.render = () => {};
UI.compare = p => { if (S && !S.over) p.last2 = compareNow(p); };
UI.end = () => { RES = debrief(); scr = 'end'; closeSheet(); POP = []; popOn = false; }; UI.fail = f => { RES = failed(f); scr = 'fail'; closeSheet(); POP = []; popOn = false; Snd.play('alarm'); };

/* --- 고르는 칸 --- */
function openSheet(t, b, cb, o){ SH = { t, b, cb, ...(o || {}) }; sheetOn = true; if (S) S.sheet = true; }
function closeSheet(){ SH = null; sheetOn = false; if (S) S.sheet = false; }
const opt = (id, v, t, s, o) => ({ k:'opt', id, v, t, s:s || '', ...(o || {}) }), btn = (id, v, t, st, o) => ({ k:'btn', id, v, t, st:st || '', ...(o || {}) }), para = (t, m) => ({ k:'p', t, m:m ? 1 : 0 }), qn = t => ({ k:'q', t }), hd = t => ({ k:'h', t }), fb = (c, t) => ({ k:'fb', c, t });
function quiz(title, steps, done, pre){          // 정답 여부를 미리 알리지 않고 고른 대로 진행한다
  let i = 0; const bad = []; const next = () => { const s = steps[i], o = shuffle(s.o); openSheet(title, () => [...(steps.length > 1 ? [{ k:'steps', n:steps.length, i }] : []), ...(pre || []), qn(s.q), ...o.map((x, k) => opt('k', k, x[0]))], (id, v) => { const x = o[v]; if (!x[1]) bad.push({ t:x[0], why:x[2] }); i++; if (i < steps.length) next(); else done(bad.length ? { bad } : undefined); }); }; next();
}
const ptWord = p => ({ A:'의식 명료', V:'부르면 반응', P:'통증에만 반응', U:'반응 없음' })[avpu(p)];
const ASK = {
  steps:(a, p, go) => quiz(a.nm, a.steps, go),
  scene:(a, p, go) => quiz('현장을 봅니다', [S.sc.scene], go),
  choice:(a, p, go) => openSheet(a.nm, () => a.choices.map(([v, n, s]) => opt('v', v, n, s)), (id, v) => go({ v })),
  o2:(a, p, go) => { let ty = 'nrb', fl = 4; const D = { nc:['비강캐뉼라','가벼운 저산소증, 마스크를 못 견딜 때'], mask:['단순마스크','중등도'], nrb:['비재호흡마스크','중증 저산소증, 쇼크'] }; openSheet('산소 투여', () => [...Object.entries(D).map(([k, x]) => opt('ty', k, x[0], x[1], { on:k === ty })), { k:'slider', id:'fl', min:1, max:15, v:fl, t:'유량', u:'L/분' }, btn('ok', 1, '투여 시작', 'pri')], (id, v) => { if (id === 'ty') ty = v; else if (id === 'fl') fl = +v; else go({ type:ty, flow:fl }); }); },
  dose:(a, p, go) => { const d = a.dose; let v = '', msg = ''; const alg = p.known.allergy ? p.known.allergy.map(k => k.text).join(' / ') : '확인하지 못함';
    openSheet(a.nm, () => [qn(d.q), { k:'dose', v:v || '0', u:d.u, t:d.calc && +v ? d.calc(+v) : S.D.hints ? d.tip(p) : '' }, { k:'pad' }, { k:'tbl', rows:[['환자', `${p.name}, ${p.age}세, ${p.wt} kg(추정)`], ['알레르기', alg], ['최근 혈압', bpText(p)], ['의사 지시', a.mc && p.orders[a.mc] ? mmss(p.orders[a.mc]) + ' 지시받음' : a.mc ? '받지 않음' : '해당 없음']] }, ...(msg ? [fb('y', msg)] : []), btn('ok', 1, '투여', 'pri')],
      (id, n) => { if (id === 'n') { n = String(n); msg = ''; if (n === '지움') v = v.slice(0, -1); else if (v.length < 5 && !(n === '.' && v.includes('.'))) v += n; } if (id === 'ok') { if (!+v) { msg = '용량을 입력하세요.'; return; } go({ v:+v }); } }); },
  exam:(a, p, go) => openSheet('부위별 신체검진', () => [{ k:'grid', id:'v', items:Object.entries(EXAM_NAME).map(([k, n]) => ({ v:k, t:n, done:!!p.find['ex_' + k] })) }], (id, v) => go({ r:v })),
  lung:(a, p, go) => { const c = p.c, k = c.fb > .9 || p.spasmNow > .7 ? 'none' : p.c.tptx > .35 || c.otx > .2 ? 'right' : p.spasmNow > .12 ? 'wheeze' : c.lung > .35 ? 'crackle' : 'normal', heard = new Set(); let t = '환자 기준 좌우입니다.'; const both = () => [...heard].some(x => x[0] === 'R') && [...heard].some(x => x[0] === 'L');
    openSheet('호흡음 청진', () => [para('청진 위치를 눌러 양쪽을 비교하세요.'), { k:'grid', id:'l', items:[['RU','오른쪽 위'],['LU','왼쪽 위'],['RL','오른쪽 아래'],['LL','왼쪽 아래']].map(([v, n]) => ({ v, t:n, done:heard.has(v) })) }, fb('i', t), btn('ok', 1, '청진 완료', 'pri', { dis:!both() })], (id, q) => { if (id === 'l') { const side = q[0]; heard.add(q); t = { normal:'들숨과 날숨이 깨끗하게 들립니다.', wheeze:'날숨이 길고 높은 휘파람 같은 소리가 납니다.', crackle:q[1] === 'L' ? '들숨 끝에 보글거리는 소리가 납니다.' : '비교적 깨끗합니다.', none:'공기 드나드는 소리가 거의 들리지 않습니다.', right:side === 'R' ? '소리가 매우 작습니다.' : '깨끗하게 들립니다.' }[k]; } else if (both()) go(); }); },
  ecg12:(a, p, go) => { const t = p.def.ecg12 ? (p.def.ecgKey === 'inf' ? 0 : p.def.ecgKey === 'nl' ? 2 : 1) : 2; quiz('12유도 심전도 판독', [{ q:'가장 맞는 소견은 무엇인가요?', o:[['II, III, aVF의 ST 분절 상승(하벽)', t === 0 ? 1 : 0, 'II, III, aVF에서 기준선 대비 ST 분절을 다시 보세요.'], ['V1~V4의 ST 분절 상승(전벽)', t === 1 ? 1 : 0, 'V1~V4에서 ST 분절을 다시 보세요.'], ['뚜렷한 ST 분절 변화 없음', t === 2 ? 1 : 0, '여러 유도에서 기준선보다 올라간 ST 분절이 있습니다.']] }], r => go({ v:!r }), [para('이 시험판에는 12유도 파형 그림이 아직 없습니다.', 1)]); },
  clear:(a, p, go) => openSheet('리듬 분석', () => [fb('i', '"분석 중입니다. 환자에게서 떨어지세요."'), para('환자에게 닿은 사람이 없는지, 산소가 가까이 흐르지 않는지 눈으로 확인하세요.'), btn('ok', 1, '모두 물러나세요!', 'pri')], () => go()),
  cpr:(a, p, go) => { const T = []; let r = 0; openSheet('가슴압박', () => [para('빨간 판을 분당 100~120회 속도로 15번 누르세요. 평균 속도가 압박의 질에 반영됩니다.'), { k:'tap', id:'tap', t:'여기를 누르세요' }, fb('i', `${T.length} / 15${r ? ` · 분당 ${r}회 ${r < 100 ? '(조금 빠르게)' : r > 120 ? '(조금 느리게)' : '(좋습니다)'}` : ''}`), btn('de', 1, '동료에게 압박 맡기기')], (id, v) => { if (id === 'de') { closeSheet(); const f = ['kim','park'].find(k => !actorBusy(k, ACT.cpr, p)); return f ? doAct('cpr', f) : UI.toast('warn', '맡길 동료가 없습니다', '두 대원 모두 다른 일을 하고 있습니다.'); } T.push(+v || Date.now()); const n = T.length; r = n > 2 ? Math.round(60000*(n - 1)/(T[n-1] - T[0])) : 0; if (n >= 15) go({ q:r >= 100 && r <= 120 ? 1 : r >= 90 && r <= 135 ? .88 : .7, rate:r }); }); },
  medctl:(a, p, go) => { const ks = Object.keys(ORDERS).filter(k => k === 'stop' ? p.ar && p.ar.seen : k === 'cord' ? p.def.preg : k === 'epi' || k === 'adv' ? p.ar || p.arHist : k === 'vent' ? p.dev.sga || p.dev.ett : !(p.ar && (k === 'ntg' || k === 'neb'))).sort((x, y) => (y === 'stop') - (x === 'stop')), sel = new Set(), rep = [`${p.age}세 ${p.sex === 'M' ? '남성' : '여성'}`, p.ar ? '심정지' : '의식 ' + avpu(p), p.m.sbp && '혈압 ' + bpText(p), p.m.spo2 && `SpO₂ ${Math.round(p.v.spo2)}%`, p.m.hr && '맥박 ' + p.m.hr.v, p.m.glu && '혈당 ' + p.m.glu.v, p.known.allergy && '알레르기 확인함'].filter(Boolean).join(', ');
    if (S.grade === 2) { const st = p.ar && p.ar.seen ? ORDERS.stop.f(p) : null; return openSheet('의료지도', () => [fb('i', `의사: "${st ? st[1] : '2급 응급구조사시군요. 기도, 산소, 자세, 지혈 같은 기본 처치를 유지하면서 지체하지 말고 이송하세요. 환자 본인 약이 있으면 금기를 확인하고 도와주세요.'}"`), btn('ok', 1, '알겠습니다', 'pri')], () => go({ res:st ? [{ k:'stop', ok:!!st[0], say:st[1] }] : [] })); }
    openSheet('의료지도 요청', () => [para('지금까지 확인한 정보로 자동 보고합니다. 빠진 정보가 있으면 의사가 되묻습니다.', 1), { k:'chat', items:[{ w:'me', t:rep + '입니다.' }] }, qn('어떤 처치의 지시를 요청할까요?'), { k:'grid', id:'o', items:ks.map(k => ({ v:k, t:ORDERS[k].n + (p.orders[k] ? ' (지시받음)' : ''), on:sel.has(k) })) }, btn('ok', 1, '보고하고 요청하기', 'pri', { dis:!sel.size })], (id, k) => { if (id === 'o') { sel.has(k) ? sel.delete(k) : sel.add(k); return; } if (!sel.size) return; const R = [...sel].map(k => { const [ok, say] = ORDERS[k].f(p); return { k, ok:!!ok, say }; }); openSheet('의사 답변', () => [{ k:'chat', items:R.map(x => ({ w:'ot', n:`${ORDERS[x.k].n} · ${x.ok ? '지시' : '보류'}`, t:x.say })) }, btn('ok', 1, '지시 내용 복창하고 끊기', 'pri')], () => go({ res:R })); }); },
  hosp:(a, p, go, actor) => hospSheet(p, actor),
  ktas:(a, p, go) => openSheet('중증도 분류', () => [para('환자 상태에 가장 가까운 단계를 고르세요. 1이 가장 급합니다.'), ...[1,2,3,4,5].map(v => opt('v', v, `${v}  ${KT[v][0]}`, KT[v][1], { on:!!p.ktas && p.ktas.v === v })), para('병원 전 중증도 분류(Pre-KTAS) 예시입니다. 실제 분류는 항목이 더 자세합니다.', 1)], (id, v) => go({ v:+v })),
  talk:(a, p) => talkSheet(p, canTalk(p) || !p.def.hist.other ? 'me' : 'other'),
  handoff:(a, p, go) => { const q = S.pts[S.sc.focus||0], kn = k => q.known[k] ? q.known[k].map(x => `${x.text} (${x.src}, ${x.conf})`).join('\n') : '미확인', o = shuffle(S.sc.imp.map((t, i) => ({ t, i }))), fd = { hives:'전신 두드러기', stridor:'협착음', wheeze:'천명음', stroke:'뇌졸중 선별 양성', ecg12:q.def.ecg12 || '12유도 정상', shock:'쇼크 징후', chestwound:'오른쪽 가슴 자상', abd:'왼쪽 윗배 압통', fbOut:'이물 배출', bleed:'외부 대량출혈', neckpain:'목 압통', tptx:'한쪽 호흡음 감소', weak:'왼쪽 편마비' };
    openSheet('MIST 인계', () => [{ k:'tbl', rows:[['M 기전·경위', kn('event')], ['I 손상·소견', Object.keys(fd).filter(k => q.find[k]).map(k => fd[k]).join(', ') || '확인된 소견 없음'], ['S 징후', q.ar ? '심정지 지속, 소생술 중' : `GCS ${q.m.gcs ? q.m.gcs.g : '미확인'}, 혈압 ${bpText(q)}, 맥박 ${q.m.hr ? q.m.hr.v : '미확인'}, 호흡 ${q.m.rr ? q.m.rr.v : '미확인'}, SpO₂ ${q.m.spo2 ? q.m.spo2.v + '%' : '미확인'}${q.m.glu ? ', 혈당 ' + q.m.glu.v : ''}`], ['T 처치', [...new Set(S.acts.filter(x => x.p === q.i && x.ok && ['airway','circ','trauma','meds','ob'].includes(ACT[x.id].cat) && x.id !== 'medctl').map(x => `${ACT[x.id].nm} ${mmss(x.t)}`))].join('\n') || '없음'], ['알레르기', kn('allergy')], ['복용약', kn('meds')], ['과거력', kn('pmh')]] }, qn('의료진: "의심되는 상태가 무엇입니까?"'), ...o.map(x => opt('v', x.i, x.t))], (id, v) => go({ v:+v })); },
  way:(a, p, go) => { if (!askWay(p)) return go(); const f = S.fld, hard = f.way[0] !== 'flat', ez = S.diff === 'easy', known = [p.done.avpu ? ptWord(p) : '', p.ar && p.ar.seen ? '심정지' : '', { sit:'앉아 있음', fowler:'기대어 앉음', supine:'누워 있음', legs:'다리를 올리고 누움', recovery:'옆으로 누움', left:'왼쪽으로 누움' }[p.posture], bpSay(p), spText(p)].filter(Boolean).join(', ');
    openSheet('무엇으로 옮길까요?', () => [{ k:'fact', ic:WAYIC[f.way[0]] || 'road', s:'나가는 길', t:f.way[1] + (WETW[f.wx] && (f.out || hard) ? `\n${wetSay(f)}${/눈|폭설/.test(wetSay(f)) ? (wetSay(f) === '눈' ? '이' : '이') : '가'} 와서 미끄럽습니다` : '') }, para('지금 환자: ' + known, 1), ...(hard && !(f.sup && f.sup.here) ? f.sup ? [fb('i', `${f.sup.n}이 오고 있습니다. ${Math.max(5, Math.ceil((f.sup.at - S.t)/5)*5)}초쯤 남았습니다.`)] : [btn('sup', 1, '함께 들 사람 부르기')] : hard ? [fb('g', `${f.sup.n}이 함께 듭니다.`)] : []), ...Object.entries(GURNEY).map(([k, g]) => opt('v', k, g.nm, g.d + (ez && hard ? `. 이 길에서는 약 ${32 + wayCost(k).t}초` : '')))], (id, v) => { if (id === 'sup') { closeSheet(); const by = ['kim','park','me'].find(x => !actorBusy(x)); if (!by) return UI.toast('info', '모두 바쁩니다', '하던 일이 끝나면 부를 수 있습니다.'); const z = begin('support', p.i, {}, by); if (!z.ok) UI.toast('info', '추가 지원 요청', z.reason); return; } go({ v }); }); },
  ride:(a, p, go) => { const f = S.fld.ride; openSheet(`${RDW[f][0]}에게 부탁하기`, () => [qn(`지금은 ${ROADN[f][roadK()]}입니다`), opt('v', 'calm', '천천히 가 주세요', '2분 30초 동안 덜 흔들립니다. 조금 늦게 도착합니다'), opt('v', 'halt', '잠깐 세워 주세요', '50초 동안 흔들리지 않습니다. 그만큼 늦게 도착합니다')], (id, v) => go({ v })); },
  gear:(a, p, go) => { const g = S.gear, n = gearNote(), onP = o2Src() === 'p' && n.fl > 0, sel = {}, L = [['o2', `${ridW()} 산소통 바꾸기`, `18초 · 새 통 ${g.sp.m}개`, g.sp.m], ...(onP ? [['op', '휴대용 산소통 바꾸기', `18초 · 새 통 ${g.sp.p}개`, g.sp.p]] : []), ['bat', '모니터 배터리 바꾸기', `8초 · 새 배터리 ${g.sp.bat}개`, g.sp.bat], ['fl', '수액 1 L 더 꺼내기', '6초', 1]];
    const why = S.diff === 'easy' ? `분당 ${n.use} L를 쓰면 ${n.bar} × ${TANK.m} ÷ ${n.use} = 약 ${n.left}분 버팁니다. 가는 데 ${n.m}분, 두 배면 ${n.m*2}분입니다.` : S.diff === 'normal' ? `버티는 시간은 압력 × 부피 ÷ 분당 유량입니다. ${n.fl ? `지금 분당 ${n.fl} L를 쓰고 있고, ` : '많이 쓰면 분당 15 L이고, '}가는 데 ${n.m}분입니다.` : `가는 데 ${n.m}분입니다.`;
    openSheet('산소, 배터리, 수액', () => [{ k:'bar', t:`${ridW()} 산소통 (${TANK.m} L)`, v:`${n.bar} bar`, w:n.bar/150, s:why }, ...(onP ? [{ k:'bar', t:`휴대용 산소통 (${TANK.p} L)`, v:`${Math.round(g.p)} bar`, w:g.p/150, s:S.diff === 'hard' ? '' : `지금 분당 ${n.fl} L를 쓰고 있습니다.` }] : []), { k:'bar', t:'모니터 배터리', v:`${n.bat}%`, w:n.bat/100 }, { k:'bar', t:'수액', v:`${n.ml} mL`, w:n.ml/1000 }, qn('무엇을 바꿀까요?'), ...L.map(([k, t, s, c]) => opt('g', k, t, s, { on:!!sel[k], dis:!c })), btn('go', 1, Object.values(sel).some(Boolean) ? '고른 것을 바꾸고 마치기' : '이대로 마치기', 'pri'), para('산소통 크기와 두 배 기준은 교육용으로 정한 값입니다. 소속 기관의 장비와 지침을 따르세요.', 1)], (id, k) => { if (id === 'g') { sel[k] = !sel[k]; return; } go({ o2:!!sel.o2, op:!!sel.op, bat:!!sel.bat, fl:!!sel.fl }); }); }
};

/* --- 문진 --- */
function talkSheet(p, src){
  p.chat = p.chat || []; const o = p.def.hist.other, L = (S.sc.extraQ||[]).concat(QS), k0 = () => src === 'me' ? '환자' : o && o.who;
  const ask = (k, t) => { const sh = S.sheet; S.sheet = false; for (let i = 0; i < 14 && !popOn; i++) tick(.5); if (!S || S.over) return; S.sheet = sh; if (popOn) return; const again = k && (p.known[k]||[]).some(z => z.src === k0()); p.asked = again; p.chat.push({ w:'me', t:k ? askWord(k, t) : t }); const say = (w, x, n) => p.chat.push({ w, t:x, n });
    if (src === 'me') { if (!canTalk(p)) say('nv', p.ar ? '대답이 없다.' : p.c.fb > .6 ? '소리를 내지 못하고 목을 가리킨다.' : p.c.seiz ? '경련 중이라 대답할 수 없다.' : '눈을 뜨지 못하고 웅얼거릴 뿐이다.'); else { const h = p.def.hist.me || {}, lv = level(p); let x = k ? h[k] : null; if (!x) x = pickLine(k ? (lv === 'A' ? DUNA : DUNC) : WHATA, 1); else { know(p, k, x, '환자', p.def.hist.conf0 || (lv === 'A' ? '확인됨' : '추정')); x = dressAns(p, x, 'me', p.asked); } if (x[0] === '*') return say('nv', x.slice(1)); x = breathless(p, x); say('pt', x); p.say = { text:x, nv:false, t:S.t, id:1 }; log('say', x, p); } }
    else { const x = k ? o.a[k] : null; say('ot', x ? dressAns(p, x, 'o', p.asked) : pickLine(DUNO, 1), o.who); if (x) { know(p, k, x, o.who, (o.conf && o.conf[k]) || '확인됨'); log('say', `${o.who}: ${x}`, p); } } };
  openSheet('문진', () => [...(o ? [{ k:'seg', id:'src', items:[{ v:'me', t:'환자', on:src === 'me' }, { v:'other', t:o.who, on:src === 'other' }] }] : []), { k:'chat', items:p.chat.length ? p.chat.slice(-8) : [{ w:'nv', t:'눈을 맞추고 물어보세요.' }] }, { k:'grid', id:'q', items:L.map(([k, n]) => ({ v:k, t:n, done:(p.known[k]||[]).some(x => x.src === k0()) })) }, { k:'input', id:'free', t:'직접 질문하기' }],
    (id, v) => { if (id === 'src') { src = v; return; } if (id === 'q') return ask(v, L.find(x => x[0] === v)[2]); const t = String(v || '').trim().slice(0, 80); if (t) ask(['pde5','lkw','allergy','last','meds','severity','radiate','onset','pmh','provoke','quality','event','sx'].find(i => KEYW[i].test(t) && L.some(q => q[0] === i)), t); });
}

/* --- 병원 정하기 --- */
function passNow(id, par){ const z = begin(id, P().i, par, 'me'); if (!z.ok) return z.reason || '지금은 할 수 없습니다.'; const sh = S.sheet; S.sheet = false; let n = 0; while (S && !S.over && !popOn && S.actors.me.task && S.actors.me.task.id === id && n++ < 400) tick(.5); if (S) S.sheet = sh; return !S || S.over || popOn ? 'x' : ''; }
function hospSheet(p, actor){
  let msg = ''; const by0 = actor && actor !== 'me' ? actor : null;
  const body = () => { const q = S.hq, c = q.ctr, wait = c && !c.done, busy = i => Object.values(S.actors).some(x => x.task && x.task.id === 'askh' && x.task.par.i === i), told = S.trans && S.hosp && q.ask[hospIx(S.hosp)] && ['no','cant'].includes(q.ask[hospIx(S.hosp)].s), L = hospList(S).map((h, i) => ({ h, i, m:etaTo(h) })).sort((a, b) => a.m - b.m || a.i - b.i);
    return [...(S.stuck ? [fb('b', `${hospList(S)[S.stuck.i].n}: ${S.stuck.why} 다른 병원을 정하고 다시 출발하세요.`)] : told ? [fb('b', '가던 병원에서 안 된다고 했습니다. 지금 바꾸면 여기서 바로 길을 돌립니다.')] : arrestNow() ? [fb('i', '심정지 환자는 병원이 우선 받습니다. 압박을 이어 가면서 가깝고 치료할 수 있는 곳으로 바로 가세요.')] : []), ...(msg ? [fb('y', msg)] : []),
      { k:'ktas', id:'k', v:p.ktas ? p.ktas.v : 0, t:'1. 얼마나 급한 환자입니까?', s:p.ktas ? `${KT[p.ktas.v][0]} · ${KT[p.ktas.v][1]}` : '1이 가장 급합니다', items:[1,2,3,4,5].map(v => ({ v, t:KT[v][0] })) },
      hd('2. 받을 수 있는 병원을 찾습니다'), wait ? fb('i', `상황실이 여러 병원에 묻고 있습니다. ${Math.max(5, Math.ceil((c.due - S.t)/5)*5)}초쯤 남았습니다. 닫고 환자를 보고 있으면 알려 드립니다.`) : btn('t', 0, '상황실에 병원 찾기 맡기기', 'dark', { dis:!S.pts.some(x => x.ktas), ic:'radio' }),
      ...L.map(({ h, i, m }) => { const a = q.ask[i], z = busy(i), here = !!S.stuck && S.stuck.i === i, st = z ? ['전화하는 중','w'] : a ? HSAY[a.s] : ['아직 묻지 않음','n']; return { k:'hosp', v:i, n:h.n, m:here ? '지금 여기' : `${m}분`, tags:h.tags.join(' · '), st:st[0], c:st[1], by:a && !z ? `${mmss(a.t)} ${a.by === '나' ? '전화' : a.by}` : '', say:a && !z ? a.say : '', busy:z, on:S.hosp === h, here, asked:!!a }; }), para('병원 이름, 거리, 받을 수 있는지는 교육용 가상 정보입니다. 분류 기준은 실제보다 단순합니다.', 1)]; };
  openSheet('병원 정하기', body, (k, v) => { const i = +v; msg = '';
    if (k === 'k') { const r = passNow('ktas', { v:i }); if (r !== 'x') msg = r; return; }
    if (k === 'g') { closeSheet(); const z = begin('hosp', p.i, { i }, 'me'); if (!z.ok) UI.toast('info', '병원 정하기', z.reason); who = 'me'; return; }
    const id = k === 't' ? 'ctr' : 'askh', par = k === 't' ? {} : { i }, by = [by0, 'kim', 'park'].find(x => x && !actorBusy(x, ACT[id], p)); if (!by) { const r = passNow(id, par); if (r !== 'x') msg = r; return; }
    const z = begin(id, p.i, par, by); if (!z.ok) { msg = z.reason; return; } who = 'me'; closeSheet(); UI.toast('crew', S.actors[by].name, k === 't' ? '상황실에 부탁하겠습니다. 환자를 계속 봐 주세요.' : `${hospList(S)[i].n}에 전화하겠습니다. 환자를 계속 봐 주세요.`); });
}

/* --- 행동 실행 : 위험해도 막지 않는다. 물리적으로 불가능한 것만 이유를 알린다 --- */
function doAct(id, actor){
  const a = ACT[id], p = P(); actor = actor || who; if (!a.crew && actor !== 'me' && id !== 'cpr_stop') { UI.toast('info', '직접 해야 하는 일입니다', a.nm + ', 내가 합니다.'); actor = 'me'; who = 'me'; }
  if (id === 'depart' && !S.hosp && !S.trans && !S.arrived) { UI.toast('crew', '박 대원', '어느 병원으로 갈까요?'); return doAct('hosp', 'me'); }
  if (id === 'depart' && S.stuck && hospIx(S.hosp) === S.stuck.i) { UI.toast('crew', '박 대원', '여기서는 받을 수 없답니다. 어느 병원으로 갈까요?'); return doAct('hosp', 'me'); }
  let b = actorBusy(actor, a, p); if (b && actor === 'me' && a.crew && !lockReason(a, p, 'me')) { const f = ['kim','park'].find(k => !actorBusy(k, a, p)); if (f) { actor = f; b = null; UI.toast('crew', S.actors[f].name, a.nm + ' 맡겠습니다.'); } }
  const r = lockReason(a, p, actor) || b; if (r) { Snd.play('bad'); UI.toast('info', a.nm, r); return; }
  hintId = null; const go = par => { closeSheet(); menu = false; if (!S || S.over) return; const z = begin(id, p.i, par, actor); if (!z.ok && !z.fail) UI.toast('info', a.nm, z.reason); if (actor !== 'me') who = 'me'; };
  const K = ASK[a.ask], sf = softOf(a, p, actor); if (!K || a.oos || sf.some(x => ['scope','ind','harm','gag'].includes(x.k)) || sf.some(x => x.k === 'scene') && !S.flags.scene || actor !== 'me' && ['steps','cpr','lung','clear','ecg12'].includes(a.ask)) return go(actor !== 'me' && a.ask === 'ecg12' ? { v:true } : undefined);
  K(a, p, go, actor);
}
function askTap(k){
  const q = S.ask; if (!q) return; S.ask = null; S.askN = S.askN || {}; if (q.id) S.askN[q.id] = S.t; askGap(k === 'n' ? 25 : 4); if (k === 'n') return;
  if (k === 'y') { const by = q.yes ? 'me' : q.by && !actorBusy(q.by) ? q.by : ['kim','park','me'].find(x => !actorBusy(x)); if (!by) return UI.toast('info', '모두 바쁩니다', '하던 일이 끝나면 시켜 주세요.'); const z = begin(q.id, q.p, q.par, by); if (!z.ok && !z.fail) UI.toast('info', ACT[q.id].nm, z.reason); return; }
  who = 'me'; doAct(q.id, 'me');
}
function askOk(){ const q = S.ask; if (!q) return false; if (S.arrived && !S.stuck && q.id === 'hosp') return false; if (q.id) { const p = S.pts[q.p]; if (!p || p !== P() || q.id !== 'hosp' && lockReason(ACT[q.id], p, 'me') || p.done[q.id] > q.t || Object.values(S.actors).some(x => x.task && x.task.id === q.id && x.task.p === q.p)) return false; } return S.t - q.t < 180; }
function idleTick(dt){ if (!S || S.over || S.paused || sheetOn || popOn) return; if (S.actors.me.task || who !== 'me') { idleT = Math.min(idleT, 0); return; } idleT += dt; if (!S.ask && idleT > (S.diff === 'easy' ? 8 : 14)) { const q = askNow(); if (q) { S.ask = q; Snd.play('alert'); } else idleT = 0; } }

/* --- 힌트, 설명, 기록, 쉬기 --- */
function hintSheet(){ const h = hintNow(); S.hintN = (S.hintN||0) + 1; log('sys', `힌트를 봄: ${h.t}`, P()); if (h.act[0]) { hintId = h.act[0]; cat = ACT[hintId].cat; } openSheet('힌트', () => [fb(h.w >= 80 ? 'b' : 'i', h.t), ...h.see.map(x => para('• ' + x)), ...(h.act.length ? [qn('할 수 있는 일'), ...h.act.map(id => opt('a', id, actNm(ACT[id]), guideOf(id)[0] || ACT[id].sub, { ic:AIC[id] || 'info', col:actCol(ACT[id]) }))] : []), ...(h.chk ? [fb('i', '하고 나서 볼 것: ' + h.chk)] : [])], (id, v) => { closeSheet(); who = 'me'; doAct(v); }); }
function infoSheet(id){ const a = ACT[id], g = guideOf(id), free = a.crew ? ['kim','park'].find(k => !actorBusy(k, a, P())) : null; openSheet(a.nm, () => [...(g[0] ? [fb('i', g[0])] : []), ...(a.sub ? [para(a.sub)] : []), ...(a.ind ? [hd('언제'), para(a.ind)] : []), ...(a.ci ? [hd('주의'), para(a.ci)] : []), ...(g[1].length ? [hd('어떻게'), ...g[1].map((t, i) => para(`${i + 1}. ${t}`))] : []), ...(g[2] ? [hd('하고 나서 볼 것'), para(g[2])] : []), ...(g[3] ? [hd('환자에게 일어나는 일'), para(g[3])] : []), btn('me', 1, '내가 하기', 'pri'), ...(free ? [btn(free, 1, `${S.actors[free].name}에게 맡기기`)] : [])], k => { closeSheet(); doAct(id, k); }); }
function noteSheet(){ const p = P(), nm = k => ((S.sc.extraQ||[]).concat(QS).find(q => q[0] === k) || [k, k])[1]; let tab = 'pt'; openSheet('기록장', () => { const seg = { k:'seg', id:'tab', items:[['pt','기록지'],['cmp','재평가'],['time','시간']].map(([v, t]) => ({ v, t, on:tab === v })) };
    if (tab === 'time') return [seg, ...timers(p).map(x => ({ k:'row', t:x.n, s:x.why, r:x.left <= 0 ? '지금' : mmss(x.left), c:x.left <= 0 ? 'b' : '' })), hd('지나온 순서'), ...phaseMarks(S).map(m => ({ k:'row', t:m.n, r:m.t === null ? '아직' : mmss(m.t) })), ...(p.dev.tq ? [fb('y', `지혈대를 감은 시각 ${mmss(p.dev.tq)}, ${mmss(S.t - p.dev.tq)} 지났습니다.`)] : [])];
    if (tab === 'cmp') { const c = compareNow(p); return c ? [seg, para(c.t0 === null ? '첫 전체 재평가' : `${mmss(c.t0)}에서 ${mmss(c.t)}까지`), ...c.ab.map(r => ({ k:'row', t:ABNM[r.k], s:r.a && r.a[0] !== r.b[0] ? `전: ${r.a[0]}` : '', r:r.b[0], c:r.d === -1 ? 'b' : r.d === 1 ? 'g' : '' })), ...c.rows.map(r => ({ k:'row', t:r.n, s:r.a === undefined ? '' : `전: ${r.a}`, r:`${r.b} ${r.u}`, c:r.d === -1 ? 'b' : r.d === 1 ? 'g' : '' }))] : [seg, para('아직 전체 재평가를 하지 않았습니다. 처치한 뒤 전체 재평가를 하면 처치 전과 지금을 나란히 보여 드립니다.', 1)]; }
    const T = recTalk(p), F = recFinds(p), core = ['event','allergy','meds','pmh','last'].filter(k => !p.known[k]), tx = S.log.filter(l => l.p === p.i && l.id && (isTx(l.id) || l.id === 'medctl')); return [seg, { k:'who', t:p.name, s:`${p.age}세 ${p.sex === 'M' ? '남성' : '여성'} · 약 ${p.wt} kg\n${p.ar && p.ar.seen ? '심정지' : p.done.avpu ? ptWord(p) : '의식을 아직 확인하지 않음'}${p.ktas ? ` · 중증도 ${p.ktas.v}단계` : ''}` }, hd('들은 이야기'), ...(T.length ? T.map(x => ({ k:'row', t:nm(x.k), s:`${x.text}\n${x.src}, ${x.conf}`, r:mmss(x.t) })) : [para('아직 물어본 것이 없습니다.', 1)]), ...(core.length ? [fb('y', '아직 모르는 것: ' + core.map(nm).join(', '))] : []), hd('찾은 소견'), ...(F.length ? F.map(l => ({ k:'row', t:ACT[l.id].nm.replace(/ \(.*\)/, ''), s:l.text.split(' — ').slice(1).join(' — '), r:mmss(l.t) })) : [para('아직 살펴본 것이 없습니다.', 1)]), hd('한 처치와 약'), ...(tx.length ? tx.map(l => ({ k:'row', t:ACT[l.id].nm.replace(/ \(.*\)/, ''), s:(l.k === 'bad' ? '실패, ' : '') + (l.by && l.by !== '나' ? l.by : '내가 함'), r:mmss(l.t) })) : [para('아직 한 처치가 없습니다.', 1)])]; },
  (id, v) => { tab = v; }); }
function pauseSheet(){ openSheet('일시정지', () => [para(`${S.sc.title}, ${mmss(S.t)}에서 멈춰 있습니다.`), btn('go', 1, '계속하기', 'pri', { ic:'play' }), btn('quit', 1, '이 출동 포기하기', 'bad'), para(`포기하면 진행이 지워지고 점수는 없습니다. 재현 번호 ${S.seed}`, 1)], id => { S.paused = false; closeSheet(); if (id === 'quit') { S = null; scr = 'home'; } }, { pause:1 }); S.paused = true; }

/* --- 출동 화면 --- */
function callStart(id, seed){ const c = CASES.find(x => x.id === id), d = CALL[id], df = playDiff(); seed = seed === undefined || seed === null ? Math.floor(Math.random()*1e9) : seed; const wx = wxOf(id, seed, df), eta = Math.round(d.eta*({ rain:1.1, snow:1.2, fog:1.15 }[wx]||1)/5)*5; Q = { id, c, d, seed, wx, talk:callTalk(id, seed), diff:df, step:'ring', n:0, next:0, clock:0, eta, tot:eta, tab:'q', who:'c', ask:[], told:[], kit:[], turn:-1, turnT:Math.round(eta*.52), turnOn:0, say:null, busy:null, sug:0, mixT:cqMix(d.tell.length, seed), mixR:cqMix(3, seed + 7) }; scr = 'call'; }
function callLine(){ const q = Q, L = q.talk; if (q.n >= L.length) { if (q.step === 'talk') { q.step = 'order'; Snd.play('alert'); } return; } const t = L[q.n].split('|').slice(1).join('|'); q.n++; q.next = q.clock + clamp(750 + t.length*62, 1300, 3400)/1000; }
function callTick(dt){ const q = Q; dt = Math.min(.6, dt); q.clock += dt; if (q.step === 'talk') { if (q.clock > q.next) callLine(); return; } if (q.step !== 'drive') return;
  if (q.busy) { q.busy.left -= dt*15; q.eta -= dt*15; if (q.busy.left <= 0) { q.eta -= q.busy.left; const b = q.busy; q.busy = null; b.fn(); } } else q.eta -= dt*{ easy:.7, normal:1.4, hard:2.2 }[q.diff];
  if (q.turn < 0 && !q.turnOn && !q.busy && q.eta <= q.turnT && q.eta > 15) { q.turnOn = 1; q.tab = 'q'; Snd.play('alert'); } if (!q.sug && !q.turnOn && !q.busy && q.diff !== 'hard' && !q.kit.length && q.eta < q.tot*.8 && q.ask.length > 1) q.sug = 1; if (q.eta <= 0) { q.eta = 0; if (!q.busy) callArrive(); } }
function callDo(k, id){ const q = Q, d = q.d; if (q.busy || q.eta <= 0) return; let x, w;
  if (k === 'q') { x = d.q.find(z => z[0] === id); if (!x || q.ask.includes(id)) return; w = x[1]; const r = x[3] || callSay(q.c, x[1], x[4]); q.busy = { left:18, who:w, t:x[2], fn(){ q.ask.push(id); q.say = { w, r }; } }; }
  else if (k === 't') { x = d.tell.find(z => z[0] === id); if (!x || q.told.includes(id)) return; q.busy = { left:18, who:'c', t:x[2], fn(){ q.told.push(id); q.say = { w:'c', r:x[3], why:q.diff === 'easy' ? x[5] : '', ok:!!x[1] }; } }; }
  else { x = d.turn[2][+id]; if (!x || q.turn >= 0) return; w = d.turn[0]; q.busy = { left:8, who:w, t:x[0], fn(){ q.turn = +id; q.turnOn = 0; q.say = { w, r:x[2] }; } }; } q.say = null; }
function callArrive(){ const q = Q; if (q.step === 'here') return; q.step = 'here'; q.busy = null; q.turnOn = 0; Snd.play('alert'); }
function callTap(id, v){ const q = Q;
  if (id === 'cq') return callDo('q', v); if (id === 'cs') return callDo('t', v); if (id === 'ct') return callDo('r', v); if (id === 'cw') { q.who = v; return; } if (id === 'cb') { q.tab = v; if (v === 'k') q.sug = 2; return; }
  if (id === 'ck') { const i = q.kit.indexOf(v); q.sug = 2; if (i >= 0) q.kit.splice(i, 1); else if (q.kit.length >= KITMAX) return UI.toast('info', '더 들 수 없습니다', `세 사람이 더 들 수 있는 것은 ${KITMAX}개입니다. 하나를 내려놓고 고르세요.`); else q.kit.push(v); return; }
  if (id === 'quit') { Q = null; scr = 'home'; return; } if (id === 'take') { q.step = 'talk'; q.clock = 0; q.next = 0; return callLine(); } if (id === 'next') return q.step === 'talk' ? callLine() : undefined; if (id === 'order') { q.n = q.talk.length; return callLine(); } if (id === 'go') { q.step = 'drive'; return; } if (id === 'arrive') { q.eta = 0; return callArrive(); } if (id === 'sugy') { q.kit = q.d.kit.slice(0, 3); q.sug = 2; return; } if (id === 'sugn') { q.sug = 2; q.tab = 'k'; return; }
  if (id === 'enter') { const pre = { ask:q.ask, told:q.told, turn:q.turn, kit:q.kit, wx:q.wx, tot:q.tot }, i = q.id, s = q.seed; Q = null; enterCase(i, s, pre); } }
function enterCase(id, seed, pre){ closeSheet(); POP = []; popOn = false; RES = null; who = 'me'; cat = 'scene'; menu = false; hintId = null; idleT = 0; acc = 0; startSim(CASES.find(c => c.id === id), Profile.settings.grade, playDiff(), seed); S.ask = null; scr = 'sim'; if (pre) applyPre(pre); }
function callView(){ const q = Q, d = q.d, c = q.c, nm = w => w === 'n' ? d.near : d.who, o = { step:q.step, line:kindOfCall(q.id), sub:`${sayTime(c.time)} · ${WXN[q.wx][0]}`, clock:mmss(q.clock) };
  if (q.step === 'talk' || q.step === 'order') { o.more = q.n < q.talk.length; o.chat = q.talk.slice(0, q.n).map(l => { const [r, ...x] = l.split('|'); return { w:r, n:r === 'd' ? d.dn || '상황실' : nm(r), t:x.join('|') }; }); if (q.step === 'order') o.order = [['장소', c.place], ['시각', `${sayTime(c.time)}, ${WXN[q.wx][0]}${WXN[q.wx][1] ? `\n${WXN[q.wx][1]}` : ''}`], ['신고 내용', c.dispatch], ...(d.with ? [['함께 출동', d.with.join(', ')]] : []), ['도착 예상', `약 ${q.tot < 105 ? '1분 30초' : `${Math.round(q.tot/60)}분`} 뒤`]]; }
  if (q.step === 'drive') { const B = q.busy, rec = d.kit.slice(0, 3); Object.assign(o, { eta:mmss(Math.ceil(Math.max(0, q.eta))), prog:clamp(1 - q.eta/q.tot, 0, 1), place:c.place, busy:!!B, tab:q.tab, who:q.who, whos:[['c', d.who], ['n', d.near]], left:Math.max(0, d.q.length - q.ask.length), kitN:q.kit.length, kitMax:KITMAX, say:B ? { w:'me', n:'내가 하는 말', t:B.t, wait:1 } : q.say ? { w:q.say.w, n:nm(q.say.w), t:q.say.r, why:q.say.why || '', ok:q.say.ok } : { w:'tip', n:`${d.who}${jong(d.who) ? '과' : '와'} 연결되었습니다`, t:'도착하기 전까지 묻고, 할 일을 알려 주고, 가방을 챙기세요.' } });
    if (q.turnOn && !B) o.turn = { w:d.turn[0], n:`${nm(d.turn[0])}, 다시 걸려 온 전화`, t:d.turn[1], items:q.mixR.map(i => ({ v:i, t:d.turn[2][i][0] })) }; if (q.sug === 1 && !B) o.sug = `신고 내용을 보니 ${rec.map(k => KIT[k][0]).join(', ')}${jong(KIT[rec[rec.length-1]][0]) ? '을' : '를'} 챙기면 어떨까요?`;
    o.items = q.tab === 'q' ? d.q.filter(x => x[1] === q.who).map(x => ({ id:'cq', v:x[0], t:x[2], a:q.ask.includes(x[0]) ? x[3] || callSay(q.c, x[1], x[4]) : '' })) : q.tab === 't' ? q.mixT.map(i => d.tell[i]).filter(x => !x[6] || q.ask.includes(x[6]) || q.told.includes(x[6])).map(x => ({ id:'cs', v:x[0], t:x[2], a:q.told.includes(x[0]) ? x[3] : '' })) : Object.entries(KIT).map(([k, [n, i]]) => ({ id:'ck', v:k, t:n, ic:i, on:q.kit.includes(k) })); }
  if (q.step === 'here') { const F = facts(q), p = siteOf(q.id), wet = p.out && WETW[q.wx], meet = q.told.some(id => { const t = d.tell.find(x => x[0] === id); return t && t[4].meet; }), can = d.tell.some(t => t[4].meet), K = q.kit.length ? q.kit : ['mon','air'], miss = d.q.filter(x => !q.ask.includes(x[0]) && ['allergy','meds','pmh','lkw','pde5'].includes(x[4]));
    Object.assign(o, { place:`${c.place} · ${sayTime(c.time)}`, meet:can ? { ok:meet, t:meet ? '마중 나온 사람을 따라 바로 들어갑니다.' : '맞이하는 사람이 없어 입구를 찾는 데 15초 더 걸립니다.' } : null, site:[p.way ? [WAYIC[p.way[0]] || 'road', p.way[1]] : null, p.dark ? ['moon', '빛이 거의 없어 발밑이 보이지 않습니다'] : null, wet ? ['rainy', '환자가 비를 그대로 맞고 있습니다'] : null].filter(Boolean), facts:F.map(x => ({ q:x.t, a:x.r })), miss:miss.map(x => ({ allergy:'알레르기', meds:'먹는 약', pmh:'앓던 병', lkw:'멀쩡했던 시각', pde5:'함께 먹으면 안 되는 약' })[x[4]]), kit:K.map(k => ({ t:KIT[k][0], ic:KIT[k][1] })), auto:!q.kit.length }); }
  return o; }

/* --- 현장 화면 --- */
function vitals(p){ const dead = !!(p.ar && p.ar.seen), f = k => { const x = liveVal(p, k); return x && x.v !== '--' ? { v:x.v, s:x.live ? '실시간' : mmss(x.t) } : { v:'--', s:'' }; }, none = { v:'없음', s:'' }, h = dead ? none : f('hr'), o = f('spo2'), r = dead ? p.dev.bvm ? { v:p.dev.bvm.rate, s:'앰부백' } : none : f('rr'), e = f('etco2'), T = (n, x, al, k) => ({ n, v:String(x.v), s:x.s, al:!!al, ar:k && x.v !== '--' ? strip(arrowOf(p, k)) : '' });
  return [T('맥박', h, dead || h.v !== '--' && (h.v > 130 || h.v < 45), 'hr'), T('SpO₂', o, typeof o.v === 'number' && o.v < 90, 'spo2'), T('혈압', dead ? none : { v:bpText(p), s:p.m.sbp ? mmss(p.m.sbp.t) : '' }, dead || p.m.sbp && p.m.sbp.v < 90, 'sbp'), T('호흡', r, dead || r.v !== '--' && (r.v > 32 || r.v < 9), 'rr'), T('EtCO₂', e), T('GCS', p.m.gcs ? { v:p.m.gcs.g, s:p.m.temp ? p.m.temp.v + '℃' : '' } : { v:'--', s:'' }, p.m.gcs && p.m.gcs.g < 9)]; }
function chips(p){ const f = S.fld, D = p.dev, seen = p.done.avpu, lv = p.ar && p.ar.seen ? 'X' : seen ? avpu(p) : '', L = [{ t:lv ? { A:'명료 A', V:'목소리에 반응 V', P:'통증에만 반응 P', U:'무반응 U', X:'심정지' }[lv] : `${p.age}세 ${p.sex === 'M' ? '남성' : '여성'}`, c:lv || 'n' }];
  if (S.trans) { const k = roadK(), q = S.road, left = q ? Math.max(0, (k === 'halt' ? q.halt : q.end) - S.t) : 0; L.push({ t:`${ROADN[f.ride][k]}${S.diff !== 'hard' && q ? ` ${Math.ceil(left/5)*5}초` : ''}`, c:roughK(k) ? 'bad' : 'good' }); } else { if (darkNow(p)) L.push({ t:'어두움', c:'bad' }); if (wetNow(p)) L.push({ t:wetSay(f), c:'bad' }); if (tightNow(p)) L.push({ t:'비좁음', c:'bad' }); }
  [{ sit:'앉은 자세', fowler:'반좌위', legs:'다리 올림', recovery:'회복자세', left:'좌측위' }[p.posture], D.o2 && !D.bvm && `${{ nc:'캐뉼라', mask:'마스크', nrb:'비재호흡' }[D.o2.type]} ${D.o2.flow}L`, D.bvm && `BVM ${D.bvm.rate}회`, D.sga && '성문외기도기', D.ett && '기관내튜브', D.iv && '정맥로', D.bag && `수액 ${Math.round(D.bag.ml - D.bag.left)}/${D.bag.ml}`, D.tq && `지혈대 ${mmss(D.tq)}`, D.pack && '지혈거즈', D.collar && '경추보호대', D.blanket && '보온'].filter(Boolean).slice(-5).forEach(t => L.push({ t, c:'' })); return L; }
function simView(){
  const p = P(), cs = catList().filter(([k]) => Object.values(ACT).some(a => catOf(a) === k && visible(a, p))); if (!cs.some(c => c[0] === cat)) cat = cs[0][0]; if (S.ask && !askOk()) S.ask = null; const h = S.D.guide ? nextHint() : null, hid = h ? h[0] : hintId, l = p.last, sy = p.say && S.t - p.say.t < (S.actors.me.task ? 60 : 30) ? p.say : null, q = S.ask, ez = S.diff === 'easy';
  return { t:mmss(S.t), ph:phase(), sp:speedX(), spd:SPEEDS, vit:vitals(p), chips:chips(p), pose:pxPose(p), say:sy ? { w:sy.by || '환자', t:sy.by ? sy.text.slice(sy.by.length).replace(/^\s*[:·]\s*/, '') : sy.text, nv:!!sy.nv } : null,
    res:l ? { n:l.nm, by:l.by && l.by !== '나' ? l.by : '', t:l.msg, side:l.side || '', next:l.next && S.D.hints ? l.next : '', bad:!l.ok } : { n:S.flags.scene ? '환자에게 도착했습니다.' : `${S.sc.place}에 도착했습니다.`, t:S.flags.scene ? `${p.age}세 ${p.sex === 'M' ? '남성' : '여성'}입니다.` : '무엇부터 하겠습니까?', by:'', side:'', next:'', bad:false },
    ask:q ? { sp:q.sp, n:S.actors[q.sp].name, see:q.see ? q.see.replace(/[.]$/, '') + '.' : '', t:q.say, y:q.by || q.yes ? q.yes || '그렇게 해 주세요' : '', m:!!(q.id && !q.yes) } : null,
    crew:Object.values(S.actors).filter(x => !x.off).map(x => { const t = x.task, o = x.hold; return { id:x.id, n:x.name, s:t ? ACT[t.id].nm : o ? { cpr:'가슴압박 중', bvm:'환기 중' }[o.k] || '고정 중' : x.id === 'park' && parkDrives() ? '운전 중' : who === x.id ? '행동 선택' : '대기', on:who === x.id, pg:t ? t.t/t.dur : -1, hold:o ? o.k : '' }; }), who, menu, cat, cats:cs.map(([k, n]) => ({ v:k, n, c:catCol(k), ic:catIc(k), hint:!!(hid && catOf(ACT[hid]) === k) })),
    acts:!menu ? [] : Object.values(ACT).filter(a => catOf(a) === cat && visible(a, p)).map(a => ({ a, r:lockReason(a, p, who) })).sort((m, n) => { const k = z => z.a.oos ? 2 : z.r && z.a.id !== 'depart' ? 1 : 0; return k(m) - k(n); }).map(({ a, r }) => ({ id:a.id, n:actNm(a), s:ez ? guideOf(a.id)[0] || a.sub || '' : '', c:actCol(a), ic:AIC[a.id] || 'info', lock:r && a.id !== 'depart' ? r : '', done:!!p.done[a.id], g1:a.lv === 1, hint:a.id === hid && !r })), trans:!!S.trans, jump:!!(S.trans && S.eta > 100 && !S.tev && !arrestNow()), ar:p.ar && p.ar.seen ? { t:mmss(S.t - (p.ar.seen2 || p.ar.seenAt)), on:!!cprActor(p) } : null };
}

/* --- 끝 --- */
function failed(f){ return { t:f.title, x:f.text, why:f.why || '', tip:f.tip || '', art:'bg/fail_' + f.kind, has:pxHas('bg/fail_' + f.kind), dead:f.kind === 'dead', time:mmss(f.t), errs:S.errs.filter(e => e.sev !== 'tech' && !e.text.startsWith('현장 안전')).map(e => ({ t:`${mmss(e.t)} ${e.text}`, s:e.why })) }; }
function debrief(){
  const R = scoreSim(S), c = S.sc, f = S.pts[c.focus||0], q = S.pre, d = CALL[c.id], T = q && q.on ? q.told.map(id => d.tell.find(t => t[0] === id)).filter(Boolean) : [], tn = q && q.on && q.turn >= 0 ? d.turn[2][q.turn] : null, tr = f.trend.filter((x, i, A) => i % Math.max(1, Math.floor(A.length/90)) === 0);
  return { id:c.id, title:c.title, g:R.g, pct:R.pct, xp:Math.round(R.pct/100*c.xp), scene:S.depT ? mmss(S.depT) : '', total:mmss(S.t), st:S.pts.filter(p => !p.hidden).map((p, i) => `${p.name}: ${R.st[i] || ''}`), out:S.pts.filter(p => p.out && !p.hidden).map(p => ({ k:p.out.k, t:p.out.t })), lost:!!R.lost, teach:c.teach, goal:c.goal, dom:Object.entries(R.dom).map(([k, [a, b]]) => ({ n:k, v:a/b })), pen:Math.min(45, R.pen), crit:R.crit,
    marks:phaseMarks(S).map(m => ({ n:m.n, t:m.t === null ? '하지 않음' : mmss(m.t) })), gap:q && q.on ? d.gap : null, call:[...T.map(t => ({ ok:!!t[1], t:t[2], s:t[5] })), ...(tn ? [{ ok:!!tn[1], t:tn[0], s:tn[1] ? '다시 걸려 온 전화에 알맞게 대답했습니다.' : `이렇게 대답했다면 더 좋았습니다. "${d.turn[2].find(x => x[1])[0]}"` }] : [])],
    errs:S.errs.filter(e => e.sev !== 'tech').map(e => ({ t:`${mmss(e.t)} ${e.text}`, s:e.why })), tech:S.errs.filter(e => e.sev === 'tech').map(e => ({ t:e.text, s:e.why })), miss:R.items.filter(x => !x.ok).sort((a, b) => b.w - a.w).map(x => ({ t:x.t, s:x.why })), good:R.items.filter(x => x.ok).map(x => ({ t:x.t, s:x.why })), trend:tr.map(x => [Math.round(x.t), Math.round(x.hr), Math.round(x.sbp), Math.round(x.spo2)]), meds:f.meds.map(m => m.t), log:S.log.filter(l => !l.hide).map(l => ({ t:mmss(l.t), x:l.text, k:l.k })), refs:c.refs.map(r => SRC[r]), hosp:S.hosp ? S.hosp.n : '', seed:S.seed }; }

/* --- 그림 --- */
let pT = 0; const FR = new Cv(), SENT = {};
function flush(L){ const D = {}, walk = l => l.forEach(x => { if (x[0] === 'v' && !SENT[x[1]]) { SENT[x[1]] = 1; D[x[1]] = CVDEF[x[1]]; } if (x[0] === 'b') walk(x[1]); }); walk(L); return D; }
pxPut = function(host, paint, rows, foot, cols){ const w = host.w, h = host.h, s = pxCell(w, h/rows, cols || 188, host.d), W = Math.ceil(w/s), H = Math.ceil(h/s); FR.width = W; FR.height = H; FR.c.L = []; paint(FR.c, { s, W, H, w, h, ox:Math.floor((W - PXW)/2), top:(foot || PXH) - H }); host.o = { s, W, H }; };
function frame(w, h, d, dt){
  if (!S || !S.paused) pT += Math.min(.3, dt); const host = { w, h, d }; let hot = null; FR.c.L = []; FR.c.op = 'source-over';
  if (scr === 'call' && Q && Q.step === 'drive') pxDrive(host, { li:lightOf(Q.c.time), wx:Q.wx, veh:cqVeh(Q), kind:cqRoad(Q) }, pT); else if (scr === 'call' && Q) pxHere(host, Q.id, Q.wx, false, pT); else if (scr === 'home') { const f = pxPut; pxPut = (a, b) => f(a, b, 190, 238); pxStation(host); pxPut = f; }
  else if (S) { const p = P(), pose = pxPose(p), s = pxCell(w, h/(pose === 'sit' ? 140 : 148), 188, d), W = Math.ceil(w/s), H = Math.ceil(h/s), C = pxCase(S.sc.id), foot = pose === 'lie' || p.loaded ? PXH : Math.min(PXH, C.pt[p.i].sit[1] + 115), at = p.loaded ? pose === 'lie' ? [22,170] : [60,112] : C.pt[p.i][pose], v = { s, W, H, w, h, ox:Math.floor((W - PXW)/2), top:foot - H, pose, at, kid:C.pt[p.i].kid }; FR.width = W; FR.height = H; pxScene(FR.c, v, p, pT); host.o = { s, W, H }; hot = PXHOT[pose === 'sit' ? 'sit' : v.kid ? 'kid' : 'lie'].map(([r, a, b, x, y]) => [r, v.ox + at[0] + a, at[1] - v.top + b, x, y]); }
  const L = FR.c.L; return J({ ...host.o, L, D:flush(L), hot });
}

/* --- Flutter 가 부르는 문 --- */
const nowId = () => S && S.sc ? S.sc.id : Q ? Q.id : 'EF-07', faces = {}, faceOf = k => { const id = nowId(), f = k === 'me' || k === 'kim' || k === 'park' ? k : id + k; return faces[f] = faces[f] || (k === 'me' ? charFace(meIdx()) : k === 'kim' || k === 'park' ? facePic(crewIdx(k)) : k === 'pt' ? patFace((CASES.find(c => c.id === id) || CASES[0]).patients[0]) : callFace(id, k)); };
function callFace(id, w){ const s = (CFACE[id]||[])[w === 'n' ? 1 : 0] || 'M40 side shirt'; return codeFace(s, id.startsWith('UM-') ? s : id + w); }
function codeFace(s, mix){ const [a, hs, top] = s.split(' '), age = +a.slice(1), sex = a[0]; let h = 7; for (const x of mix) h = (h*31 + x.charCodeAt(0)) >>> 0; return patFace({ age, sex, look:{ hair:age > 72 ? '#dcdad6' : age > 58 ? '#a5a3a2' : ['#2b2421','#3a2c26','#1f1b1b','#4a342a'][h%4], skin:['#f0c7a6','#e8bb95','#dfae88'][h%3], shirt:['#5b7fa8','#a86f5b','#6f8f72','#8a77a8','#b08a4e','#5d6f86'][(h>>3)%6], hs, top, long:sex === 'F' && age < 50 } }); }
globalThis.EMT = {
  set:(diff, grade) => { Profile.settings.diff = diff; Profile.settings.grade = +grade; return '1'; },
  start:(id, seed) => { S = null; callStart(id, seed); return '1'; },
  direct:(id, seed) => { S = null; enterCase(id, seed === undefined || seed === null ? Math.floor(Math.random()*1e9) : seed, null); return '1'; },
  loop:dt => { if (scr === 'call' && Q) callTick(dt); else if (scr === 'sim' && S && !S.over) { advance(dt); if (S && !S.over) idleTick(dt); } return '1'; },
  frame,
  view:() => { const E = EV; EV = []; const o = { scr, ev:E, pop:POP[0] || null, sheet:SH ? { t:SH.t, b:SH.b() } : null }; if (scr === 'call' && Q) o.call = callView(); if (scr === 'sim' && S) o.sim = simView(); if (RES && (scr === 'end' || scr === 'fail')) o.res = RES; return J(o); },
  tap:(id, v) => {
    if (id === 'pop') { POP.shift(); if (!POP.length) { popOn = false; if (S) S.paused = false; } return '1'; } if (popOn) return '0';
    if (id === 'x') { if (SH && SH.pause && S) S.paused = false; closeSheet(); return '1'; } if (id.startsWith('s:')) { if (SH && SH.cb) SH.cb(id.slice(2), v); return '1'; }
    if (id === 'home') { S = null; Q = null; RES = null; scr = 'home'; closeSheet(); return '1'; } if (scr === 'call' && Q) { callTap(id, v); return '1'; } if (scr !== 'sim' || !S || S.over) return '0';
    if (id === 'act') doAct(v); else if (id === 'info') infoSheet(v); else if (id === 'cat') { cat = v; menu = true; } else if (id === 'back') menu = false; else if (id === 'who') who = who === v && v !== 'me' ? 'me' : v; else if (id === 'spd') { S.ff = +v; } else if (id === 'pause') pauseSheet(); else if (id === 'hint') hintSheet(); else if (id === 'note') noteSheet(); else if (id === 'ask') askTap(v);
    else if (id === 'cancel') { const t = S.actors[v] && S.actors[v].task; if (t) cancelTask(v); } else if (id === 'hot') { const a = ACT.exam, r = lockReason(a, P(), 'me') || actorBusy('me', a, P()); if (r) UI.toast('info', a.nm, r); else begin('exam', P().i, { r:v }, 'me'); }
    else if (id === 'jump') { const n = jumpAhead(240); if (n !== null && S) S.ff = 0; } else if (id === 'rel') { const x = S.actors[v]; if (x && x.hold) { S.pts[x.hold.p].dev.bvm = null; log('act', 'BVM 환기 중단', S.pts[x.hold.p]); x.hold = null; } } return '1'; },
  // 이용자 임무 : 자료는 글자(JSON)로 받고, umFix 를 거친 것만 쓴다
  studio:() => J(umList()), template:id => J(umTpl(id)), fix:t => { try { return J(umFix(JSON.parse(t))); } catch (e) { return ''; } }, check:t => J(umCheck(JSON.parse(t))), rubName:t => J(umFix({ rub:JSON.parse(t) }).rub.map(umRubT)),
  custom:t => { S = null; Q = null; closeSheet(); return umReg(JSON.parse(t)); }, someone:f => UMFACE.includes(f) ? codeFace(f, f) : '', patient:k => umHas(UMPICS, k) ? patFace(UMPICS[k]) : '',
  face:k => faceOf(k), icons:() => JSON.stringify(IC),
  dbg:() => JSON.stringify(S ? { t:S.t, seed:S.seed, over:S.over, v:S.pts.map(p => p.v), lost:S.pts.map(p => p.c.lost), errs:S.errs.length, log:S.log.length } : null), raw:() => ({ get S(){ return S; }, ACT, begin, tick, scoreSim, startSim, applyPre, CASES })
};

})();
