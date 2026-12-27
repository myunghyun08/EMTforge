// 규칙 파일 묶기. 지금 게임의 규칙(화면 코드가 없는 부분)을 그대로 읽어 assets/rules.js 하나로 만들고,
// 도트 그림은 PNG 로 풀어 assets/px 에 둔다.   사용법: node tool/build_rules.mjs <규칙 소스 폴더>
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const SRC = process.argv[2], APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); if (!SRC) { console.error('규칙 소스 폴더를 적어 주세요.'); process.exit(1); }
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const RULES = ['1_engine','1b_course','1c_outcome','1d_field','1e_judge','1f_site','1g_er','1h_lines','2_actions','2b_guide','2c_unit','2d_march','3_cases','3b_cases2','3c_cases3','3d_call','3e_call2','4_score'];
// 화면 파일 안에 섞여 있지만 글자와 상태만 다루는 부분. 이름으로 골라 그대로 가져온다
const PICK = {
  '6_ui': ['TEVACT','nextHint','phase','visible','shuffle','KEYW'],
  '5_draw': ['mix','lipOf','IC','AIC','CCOL','skinOf'],
  '5a_people': '*',
  '15_sim_plus': ['arrowOf','prevRun','impactOf','DTX'],
  '15b_sim_ui': ['actNm','crewSub','HSAY','HCOST','ASKQ','idleT','askGap','askNow','askPush','SKIP_FIND','recFinds','recTalk','timers'],
  '15c_call': ['CFACE','lightOf','sayTime','cqMix','cqVeh','facts'],
  '15d_site_ui': ['WAYIC','siteVis'],
  '18d_tccc_ui': ['tcLine'],
};
function pick(file, name){
  const L = read(file + '.js').split('\n'), i = L.findIndex(l => new RegExp(`^(async )?(function|const|let) ${name}\\b`).test(l)); if (i < 0) throw new Error(`${file} 에 ${name} 이(가) 없습니다`);
  let j = i + 1; while (j < L.length && (/^\s/.test(L[j]) || /^[}\])]/.test(L[j]))) j++; return L.slice(i, j).join('\n').trimEnd();
}
const parts = [`/* 자동으로 만든 파일. 손으로 고치지 않는다 : app/tool/build_rules.mjs */`, fs.readFileSync(path.join(APP, 'tool/shim.js'), 'utf8')];
RULES.forEach(f => parts.push(read(f + '.js')));
Object.entries(PICK).forEach(([f, N]) => parts.push(N === '*' ? read(f + '.js') : N.map(n => pick(f, n)).join('\n')));

/* --- 그림 --- */
const box = {}; vm.createContext(box); vm.runInContext(read('5c_pixdata.js') + '\n' + read('5c_rigpix.js') + '\n;globalThis.PXD_ = PXD', box); const D = box.PXD_;
const CASES = Object.keys(D.cases).filter(k => /^EF-\d\d$/.test(k)), want = k => { const c = k.match(/EF-\d\d/); return c ? CASES.includes(c[0]) : /^(rig|crew|wear)\/|^prop$|^bg\/(amb|er|station|fail_)/.test(k); };
const out = path.join(APP, 'assets/px'); fs.rmSync(out, { recursive:true, force:true }); fs.mkdirSync(out, { recursive:true }); const img = {}; let bytes = 0;
Object.entries(D.img).filter(([k]) => want(k)).forEach(([k, v]) => { const b = Buffer.from(v.split(',')[1], 'base64'), f = k.replace(/\//g, '__') + '.png'; fs.writeFileSync(path.join(out, f), b); bytes += b.length; img[k] = `${k}|${b.readUInt32BE(16)}|${b.readUInt32BE(20)}`; });
parts.push(`const PXD = ${JSON.stringify({ ...D, img, cases:Object.fromEntries(CASES.map(c => [c, D.cases[c]])) })};`);
parts.push(read('5c_pixel.js'));
parts.push(fs.readFileSync(path.join(APP, 'tool/custom.js'), 'utf8'));
const icons = fs.readdirSync(SRC).filter(f => /^(9|1\d)/.test(f)).flatMap(f => [...read(f).matchAll(/Object\.assign\(\s*IC\s*,\s*\{[^}]*\}\s*\);?/g)].map(m => m[0]));
parts.push(fs.readFileSync(path.join(APP, 'tool/bridge.js'), 'utf8').replace('PICK_ICONS();', () => icons.join('\n')));
const js = `(function(){\n${parts.join('\n')}\n})();\n`; new vm.Script(js); fs.writeFileSync(path.join(APP, 'assets/rules.js'), js);
console.log(`rules.js ${(js.length/1024).toFixed(0)} KB, 그림 ${Object.keys(img).length}장 ${(bytes/1024).toFixed(0)} KB`);
