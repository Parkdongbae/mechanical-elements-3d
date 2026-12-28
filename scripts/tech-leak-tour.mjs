// 관을 이어서 드나들 때 무엇이 쌓이는지 잰다. 로비로 돌아올 때마다 한 줄씩 적고, 끝에 첫 바퀴와 다음 바퀴의 같은 자리를 견준다.
//  node scripts/tech-leak-tour.mjs tour  <박물관/관,관…쉼표> [바퀴 2]   보통 걸음: 다 열린 뒤 전시대 OPEN(2)개를 열어 보고 STAY(2500)ms 있다가 나감
//  node scripts/tech-leak-tour.mjs quick <박물관/관,…> [바퀴 2]        급히: 관마다 TIMES(12)번, 들어간 지 0.1~0.6초 만에 나감(한 화면에서 이어서)
//  node scripts/tech-leak-tour.mjs watch <명령> [인수…]                 다른 검사 스크립트를 그대로 돌리며 그 아래 크롬들의 메모리만 지켜본다
//  EXPOSE=1 이면 버려지지 않은 텍스처가 어디서 만들어졌는지(부른 줄)까지 적는다. THEME=dark, LOWMEM=1(메모리 4GB 기기로 속임)
//  AFTER=1 이면 끝에 ① 첫 화면에 나갔다 와 보고(붙잡아 둔 셰이더가 풀림) ② 남은 2D 캔버스를 1×1 로 줄여 보아 그래픽 메모리가 얼마나 돌아오는지 잰다
//  PROD=1 이면 받은 모듈의 import.meta.env.DEV 를 false 로 바꿔 끼워, 배포본처럼 검증용 전역 고리(window.__○○)가 없는 상태로 잰다(파일은 그대로)
//  DROP=1 이면 로비에 올 때마다 남은 전역 고리와 에너지 관 두 곳의 PROBES 목록을 비운다(고친 뒤의 모습을 미리 재기)
//  SNAP=1 이면 끝에 힙을 떠서, 남은 캔버스를 누가 붙들고 있는지(뿌리까지 가장 짧은 길)를 갈래별로 적는다
import { spawn } from 'node:child_process';

const [mode, ...rest] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MB = (b) => Math.round(b / 1048576);

// ── 내 아래에서 뜬 크롬만 지켜보기 ──
const PS = `
$ErrorActionPreference='SilentlyContinue'
while($true){
  $all=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,Name,CommandLine,WorkingSetSize,PrivatePageCount
  $mine=New-Object 'System.Collections.Generic.HashSet[int]'; [void]$mine.Add(${process.pid})
  do{$n=$mine.Count; foreach($p in $all){ if($mine.Contains([int]$p.ParentProcessId)){[void]$mine.Add([int]$p.ProcessId)} }}while($mine.Count -ne $n)
  $gpu=@{}; foreach($g in (Get-CimInstance Win32_PerfRawData_GPUPerformanceCounters_GPUProcessMemory)){ if($g.Name -match '^pid_(\\d+)_'){ $k=[int]$matches[1]; if(-not $gpu[$k]){$gpu[$k]=@(0,0)}; $gpu[$k][0]+=$g.DedicatedUsage; $gpu[$k][1]+=$g.SharedUsage } }
  $o=Get-CimInstance Win32_OperatingSystem
  $l=@(); foreach($p in $all){ if($p.Name -eq 'chrome.exe' -and $mine.Contains([int]$p.ProcessId)){ $t='browser'; if($p.CommandLine -match '--type=([a-z-]+)'){$t=$matches[1]}; $g=$gpu[[int]$p.ProcessId]; if(-not $g){$g=@(0,0)}; $l+=@{pid=$p.ProcessId;type=$t;ws=$p.WorkingSetSize;priv=$p.PrivatePageCount;ded=$g[0];sh=$g[1]} } }
  @{free=$o.FreePhysicalMemory*1024;commit=$o.FreeVirtualMemory*1024;list=$l} | ConvertTo-Json -Compress -Depth 4
  Start-Sleep -Milliseconds 700
}`;
const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(PS, 'utf16le').toString('base64')], { stdio: ['ignore', 'pipe', 'ignore'] });
let last = null;
let seq = 0;
let peak = null;
let buf = '';
const sum = (s) => {
  const of = (t) => (s.list ?? []).filter((p) => p.type === t);
  const big = of('renderer').sort((a, b) => b.priv - a.priv);
  const g = of('gpu-process')[0] ?? { priv: 0, ws: 0, ded: 0, sh: 0 };
  return { tab: MB(big[0]?.priv ?? 0), tabs: big.filter((p) => p.priv > 60e6).length, gpu: MB(g.priv), ded: MB(g.ded), sh: MB(g.sh), free: MB(s.free), commit: MB(s.commit) };
};
ps.stdout.on('data', (d) => {
  buf += d;
  const lines = buf.split('\n');
  buf = lines.pop();
  for (const l of lines) {
    try {
      last = sum(JSON.parse(l));
      seq++;
      peak ??= { ...last };
      for (const k of ['tab', 'tabs', 'gpu', 'ded', 'sh']) peak[k] = Math.max(peak[k], last[k]);
      for (const k of ['free', 'commit']) peak[k] = Math.min(peak[k], last[k]);
      if (mode === 'watch') console.log(`   [${new Date().toTimeString().slice(0, 8)}] 탭 ${last.tab}(${last.tabs}개) 그래픽 ${last.gpu} 전용 ${last.ded} 함께 ${last.sh} | 남은 메모리 ${last.free} 남은 약속 ${last.commit}`);
    } catch {}
  }
});
/** 지금부터 새로 잰 값 */
async function mem() {
  const at = seq + 2;
  while (seq < at) await sleep(100);
  const p = peak;
  peak = null;
  return { ...last, peakTab: p.tab, peakGpu: p.gpu, minFree: p.free, minCommit: p.commit };
}
const finish = (code) => {
  ps.kill();
  process.exit(code);
};
// 메모리가 넉넉할 때까지 기다린다
while (!last) await sleep(100);
for (let i = 0; last.free < 2500; i++) {
  if (i % 20 === 0) console.log(`남은 메모리 ${last.free}MB — 기다림`);
  if (i > 200) finish(2);
  await sleep(3000);
}
console.log(`시작: 남은 메모리 ${last.free}MB, 남은 약속 메모리 ${last.commit}MB`);

if (mode === 'watch') {
  const c = spawn(rest[0], rest.slice(1), { stdio: 'inherit' });
  c.on('exit', (code) => {
    console.log(`끝(코드 ${code}). 가장 컸을 때: 탭 ${peak.tab} 그래픽 ${peak.gpu} 전용 ${peak.ded} / 가장 적게 남았을 때: 메모리 ${peak.free} 약속 ${peak.commit}`);
    finish(0);
  });
} else {
  const { chromium } = await import('playwright');
  const LIST = rest[0].split(',');
  const LAPS = Number(rest[1] ?? 2);
  const STAY = Number(process.env.STAY ?? 2500);
  const OPEN = Number(process.env.OPEN ?? 2);
  const TIMES = Number(process.env.TIMES ?? 12);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  let crashed = false;
  const errs = new Map();
  let loads = 0;
  page.on('crash', () => (crashed = true));
  page.on('load', () => loads++);
  page.on('pageerror', (e) => errs.set(String(e), (errs.get(String(e)) ?? 0) + 1));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.set(m.text(), (errs.get(m.text()) ?? 0) + 1));
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  const kitUrls = [];
  page.on('request', (r) => /\/energy\/halls\/(future|lab)\/kit\.ts/.test(r.url()) && kitUrls.push(r.url()));
  let swapped = 0;
  if (process.env.PROD === '1')
    await page.route(/\/src\/.*\.ts(\?.*)?$/, async (r) => {
      const res = await r.fetch();
      const body = await res.text();
      const out = body.replace(/^import\.meta\.env = \{.*$/m, (l) => l.replace(/"DEV": ?true/, '"DEV": false').replace(/"PROD": ?false/, '"PROD": true'));
      if (out !== body) swapped++;
      await r.fulfill({ response: res, body: out });
    });
  await page.addInitScript(
    ([theme, low, expose]) => {
      localStorage.setItem('mech3d-settings-v1', JSON.stringify({ quality: 'high' }));
      localStorage.setItem('musk-theme-v1', theme);
      if (low) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 4 });
      // WebGL 물건 세기: 만든 것 − 지운 것 − 쓰레기 수거된 것. 크기는 올린 꼴에서 셈한다(어림)
      const G = (window.__gl = { live: {}, bytes: {}, at: '처음', cv: 0, cvs: new Set(), cvBytes: 0, intervals: new Map(), tex: new Map() });
      const P = WebGL2RenderingContext.prototype;
      const info = new WeakMap();
      const drop = (i) => {
        if (i.dead) return;
        i.dead = true;
        G.live[i.k]--;
        G.bytes[i.k] -= i.b;
        G.tex.delete(i);
      };
      const reg = new FinalizationRegistry(drop);
      for (const k of ['Texture', 'Buffer', 'Renderbuffer', 'Framebuffer', 'Program', 'Shader', 'VertexArray']) {
        G.live[k] = 0;
        G.bytes[k] = 0;
        const c = P['create' + k];
        P['create' + k] = function (...a) {
          const o = c.apply(this, a);
          if (!o) return o;
          const i = { k, b: 0, at: G.at, by: expose && k === 'Texture' ? new Error().stack : '' };
          info.set(o, i);
          reg.register(o, i);
          G.live[k]++;
          if (k === 'Texture') G.tex.set(i, 1);
          return o;
        };
        const d = P['delete' + k];
        P['delete' + k] = function (o) {
          const i = o && info.get(o);
          if (i) drop(i);
          return d.call(this, o);
        };
      }
      const size = (o, b) => {
        const i = o && info.get(o);
        if (!i || i.dead) return;
        G.bytes[i.k] += b - i.b;
        i.b = b;
      };
      const bind = {};
      const bt = P.bindTexture;
      P.bindTexture = function (t, o) { bind[t] = o; return bt.call(this, t, o); };
      const brb = P.bindRenderbuffer;
      P.bindRenderbuffer = function (t, o) { bind.rb = o; return brb.call(this, t, o); };
      const bb = P.bindBuffer;
      P.bindBuffer = function (t, o) { bind['b' + t] = o; return bb.call(this, t, o); };
      const bpp = (f) => ({ 0x881a: 8, 0x8814: 16, 0x8c3a: 4, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x81a5: 2, 0x1902: 4 })[f] ?? 4;
      const ts = P.texStorage2D;
      P.texStorage2D = function (t, l, f, w, h) { size(bind[t], w * h * bpp(f) * (l > 1 ? 4 / 3 : 1) * (t === 0x8513 ? 6 : 1)); return ts.call(this, t, l, f, w, h); };
      const ti = P.texImage2D;
      P.texImage2D = function (...a) { if (a.length >= 9 && a[1] === 0) size(bind[a[0]], a[3] * a[4] * bpp(a[2])); return ti.apply(this, a); };
      const rs = P.renderbufferStorage;
      P.renderbufferStorage = function (t, f, w, h) { size(bind.rb, w * h * bpp(f)); return rs.call(this, t, f, w, h); };
      const rm = P.renderbufferStorageMultisample;
      P.renderbufferStorageMultisample = function (t, s, f, w, h) { size(bind.rb, w * h * bpp(f) * Math.max(1, s)); return rm.call(this, t, s, f, w, h); };
      const bd = P.bufferData;
      P.bufferData = function (t, d, ...r) { size(bind['b' + t], typeof d === 'number' ? d : d?.byteLength ?? 0); return bd.call(this, t, d, ...r); };
      // 2D 캔버스(글자·도해)
      const creg = new FinalizationRegistry((h) => { G.cv--; G.cvBytes -= h.b; });
      const seen = new WeakMap();
      const gc = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) {
        const x = gc.call(this, t, ...a);
        if (t === '2d' && !seen.has(this)) { const h = { b: 0 }; seen.set(this, h); creg.register(this, h); G.cv++; G.cvs.add(new WeakRef(this)); }
        return x;
      };
      const tex2 = P.texSubImage2D;
      P.texSubImage2D = function (...a) {
        const s = a[a.length - 1];
        const h = s instanceof HTMLCanvasElement && seen.get(s);
        if (h) { const b = s.width * s.height * 4; G.cvBytes += b - h.b; h.b = b; }
        return tex2.apply(this, a);
      };
      const si = window.setInterval;
      const ci = window.clearInterval;
      window.setInterval = (...a) => { const id = si(...a); G.intervals.set(id, G.at); return id; };
      window.clearInterval = (id) => { G.intervals.delete(id); ci(id); };
    },
    [process.env.THEME ?? 'bright', process.env.LOWMEM === '1', process.env.EXPOSE === '1']
  );
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const ready = (h) =>
    page.waitForFunction((x) => window.__museum?.state().ready && window.__museum.state().hall === x && !document.querySelector('.mk-fade.is-on'), h, { timeout: 120000 });
  const go = (hash, at) => page.evaluate(([h, a]) => { window.__gl.at = a; location.hash = h; }, [hash, at]);
  /** 관을 옮겨도 버려지지 않는 캐릭터(sharedPlayer)의 재질이 붙들고 있는 셰이더 수(개발 모드에서만: __sceneMgr 가 있어야 한다). drop 이면 그 재질을 버려 본다 */
  const playerPrograms = (drop = false) =>
    page.evaluate((d) => {
      const sm = window.__sceneMgr;
      if (!sm) return null;
      const pl = sm.scene.children.filter((o) => !/^hall:/.test(o.name) && o.isGroup);
      const mats = new Set();
      for (const o of pl) o.traverse((m) => m.material && [m.material].flat().forEach((x) => mats.add(x)));
      const pr = new Set();
      for (const m of mats) for (const q of sm.renderer.properties.get(m).programs?.values() ?? []) pr.add(q);
      if (d) for (const m of mats) m.dispose();
      return { groups: pl.map((o) => o.name || o.type), mats: mats.size, progs: pr.size, total: sm.renderer.info.programs.length };
    }, drop);
  const rows = [];
  async function row(lap, where) {
    await page.waitForTimeout(1500);
    if (process.env.DROP === '1')
      await page.evaluate(async (urls) => {
        for (const k of Object.keys(window)) if (/^__[a-z]/.test(k) && !/^__(gl|museum|musk|sceneMgr|vite|playwright)/.test(k)) delete window[k];
        for (const u of urls) (await import(u)).PROBES.list = [];
      }, kitUrls);
    for (let i = 0; i < 3; i++) {
      await cdp.send('HeapProfiler.collectGarbage');
      await page.waitForTimeout(150);
    }
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const p = await page.evaluate(() => {
      const G = window.__gl;
      const i = window.__museum.info();
      return { geo: i.geometries, tex: i.textures, prog: i.programs, kids: i.sceneKids, live: { ...G.live }, bytes: { ...G.bytes }, cv: G.cv, cvB: G.cvBytes, iv: G.intervals.size, dom: document.getElementsByTagName('*').length };
    });
    const x = await mem();
    const glMB = MB(p.bytes.Texture + p.bytes.Buffer + p.bytes.Renderbuffer);
    const r = { lap, where, geo: p.geo, tex: p.tex, prog: p.prog, heap: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, dom: p.dom, lis: m.JSEventListeners, iv: p.iv, glT: p.live.Texture, glB: p.live.Buffer, glP: p.live.Program, glVA: p.live.VertexArray, glMB, cv: p.cv, cvMB: MB(p.cvB), ...x, player: await playerPrograms() };
    rows.push(r);
    console.log(JSON.stringify(r));
  }
  /** 힙에서 캔버스를 붙들고 있는 길 */
  async function snapshot() {
    const parts = [];
    const on = (e) => parts.push(e.chunk);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
    const { snapshot: { meta }, nodes, edges, strings } = JSON.parse(parts.join(''));
    const NF = meta.node_fields.length;
    const EF = meta.edge_fields.length;
    const [nT, nN, nE] = ['type', 'name', 'edge_count'].map((k) => meta.node_fields.indexOf(k));
    const eTypes = meta.edge_types[0];
    const N = nodes.length / NF;
    const from = new Uint32Array(N + 1);
    for (let i = 0; i < N; i++) from[i + 1] = from[i] + nodes[i * NF + nE];
    const parent = new Int32Array(N).fill(-1);
    const via = new Int32Array(N);
    const q = [0];
    parent[0] = 0;
    for (let h = 0; h < q.length; h++) {
      const n = q[h];
      for (let e = from[n]; e < from[n + 1]; e++) {
        if (eTypes[edges[e * EF]] === 'weak') continue;
        const to = edges[e * EF + 2] / NF;
        if (parent[to] >= 0) continue;
        parent[to] = n;
        via[to] = e;
        q.push(to);
      }
    }
    const name = (n) => strings[nodes[n * NF + nN]].slice(0, 40);
    const edge = (e) => (['element', 'hidden'].includes(eTypes[edges[e * EF]]) ? '[]' : strings[edges[e * EF + 1]].slice(0, 40));
    const paths = new Map();
    let total = 0;
    for (let i = 0; i < N; i++) {
      if (!/^(HTMLCanvasElement|<canvas)/.test(name(i)) || parent[i] < 0) continue;
      total++;
      let s = '';
      for (let n = i, d = 0; n && d < 40; n = parent[n], d++) s = ` →.${edge(via[n])} ${name(n)}` + s;
      paths.set(s, (paths.get(s) ?? 0) + 1);
    }
    console.log(`\n힙의 캔버스 ${total}개, 붙든 길`);
    for (const [s, n] of [...paths].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP ?? 25))) console.log(`  ${n}×${s}`);
  }
  let at = '';
  try {
    const first = LIST[0].split('/')[0];
    await page.goto(`http://localhost:${process.env.PORT ?? 5282}/#/tech/${first}`, { waitUntil: 'load', timeout: 120000 });
    await ready('lobby');
    if (process.env.EXPOSE === '1')
      await page.evaluate(async () => {
        // three.js 가 그래픽에 올린 꼭짓점 묶음 가운데 버려지지 않은 것(처음 속성을 단 줄을 적어 둔다)
        const T = await import(performance.getEntriesByType('resource').map((e) => e.name).find((u) => /deps\/three\.js/.test(u)));
        const P = T.EventDispatcher.prototype;
        const live = (window.__gl.geo = new Map());
        const by = new WeakMap();
        const set = T.BufferGeometry.prototype.setAttribute;
        T.BufferGeometry.prototype.setAttribute = function (...a) { if (!by.has(this)) by.set(this, new Error().stack); return set.apply(this, a); };
        const add = P.addEventListener;
        const rem = P.removeEventListener;
        P.addEventListener = function (t, f) { if (t === 'dispose' && this.isBufferGeometry) live.set(this, { at: window.__gl.at, by: by.get(this) ?? '' }); return add.call(this, t, f); };
        P.removeEventListener = function (t, f) { if (t === 'dispose' && this.isBufferGeometry) live.delete(this); return rem.call(this, t, f); };
      });
    await row(0, `${first} 로비(처음)`);
    for (let lap = 1; lap <= LAPS; lap++) {
      for (const id of LIST) {
        const [mu, hall] = id.split('/');
        at = `${lap}바퀴 ${id}`;
        if (!(await page.evaluate((h) => location.hash === h, `#/tech/${mu}`))) {
          await go(`#/tech/${mu}`, `${lap}바퀴 ${mu} 로비`);
          await page.waitForFunction((m) => window.__museum?.state().museum.includes(m), mu, { timeout: 60000 }).catch(() => {});
          await ready('lobby');
          await page.waitForTimeout(800);
        }
        if (mode === 'quick') {
          const DELAY = [100, 150, 200, 250, 300, 350, 450, 600];
          for (let k = 0; k < TIMES; k++) {
            await go(`#/tech/${mu}/${hall}`, at);
            await page.waitForFunction((x) => window.__museum?.state().ready && window.__museum.state().hall === x, hall, { timeout: 90000, polling: 'raf' });
            await page.waitForTimeout(DELAY[k % 8]);
            await go(`#/tech/${mu}`, `${lap}바퀴 ${mu} 로비`);
            await ready('lobby');
            await page.waitForTimeout(700);
          }
        } else {
          await go(`#/tech/${mu}/${hall}`, at);
          await ready(hall);
          await page.waitForTimeout(STAY);
          const ids = await page.evaluate(() => window.__museum.state().stations.filter((s) => !s.extra).map((s) => s.id));
          for (let j = 0; j < Math.min(OPEN, ids.length); j++) {
            await page.evaluate((x) => (window.__museum.goto(x), window.__museum.open(x)), ids[j]);
            await page.waitForTimeout(1500);
            await page.evaluate(() => window.__museum.close());
            await page.waitForTimeout(500);
          }
          await go(`#/tech/${mu}`, `${lap}바퀴 ${mu} 로비`);
          await ready('lobby');
        }
        await row(lap, id);
      }
    }
    if (process.env.SNAP === '1') await snapshot();
    if (process.env.AFTER === '1') {
      const mu = LIST.at(-1).split('/')[0];
      await go('#/', '첫 화면');
      await page.waitForTimeout(4000);
      await go(`#/tech/${mu}`, '다시 로비');
      await ready('lobby');
      await page.waitForTimeout(3000);
      await row(90, '첫 화면에 다녀온 뒤');
      await page.evaluate(() => { for (const w of window.__gl.cvs) { const c = w.deref(); if (c && !c.isConnected) c.width = c.height = 1; } });
      await page.waitForTimeout(3000);
      await row(91, '남은 캔버스를 1×1 로 줄인 뒤');
      console.log('캐릭터 재질을 버리기 앞', JSON.stringify(await playerPrograms(true)));
      await row(92, '캐릭터 재질을 한 번 버린 뒤(다시 엮임)');
    }
  } catch (e) {
    console.log(`멈춤(${at}): ${String(e.message).split('\n')[0]} / 탭 죽음 ${crashed} / 그때 ${JSON.stringify(last)} 최대·최소 ${JSON.stringify(peak)}`);
  }
  console.log('\n바퀴 비교(다음 바퀴 − 앞 바퀴, 같은 자리)');
  for (const r of rows) {
    const b = rows.find((q) => q.lap === r.lap - 1 && q.where === r.where);
    if (!b) continue;
    console.log(r.lap, r.where, ['geo', 'tex', 'prog', 'heap', 'nodes', 'lis', 'iv', 'glT', 'glB', 'glP', 'glVA', 'glMB', 'cv', 'cvMB', 'tab', 'gpu', 'ded', 'sh'].map((k) => `${k} ${+(r[k] - b[k]).toFixed(1)}`).join('  '));
  }
  if (!crashed) {
    const left = await page.evaluate(() => {
      const c = {};
      for (const i of window.__gl.tex.keys()) {
        const from = i.by.split('\n').filter((l) => /\/src\//.test(l)).slice(0, 3).map((l) => l.trim().replace(/https?:\/\/[^/]+/, '').replace(/\?[^:]*/, '')).join(' < ');
        const k = `${i.at}${from ? ' | ' + from : ''}`;
        (c[k] ??= [0, 0])[0]++;
        c[k][1] += i.b / 1048576;
      }
      return Object.entries(c).map(([k, v]) => `${k}: ${v[0]}장 ${v[1].toFixed(1)}MB`);
    }).catch(() => []);
    console.log('\n끝에 살아 있는 텍스처가 만들어진 때\n  ' + left.join('\n  '));
  }
  if (!crashed && process.env.EXPOSE === '1') {
    const g = await page.evaluate(() => {
      const c = {};
      for (const [q, i] of window.__gl.geo) {
        const from = i.by.split('\n').filter((l) => /\/src\//.test(l)).slice(0, 4).map((l) => l.trim().replace(/https?:\/\/[^/]+/, '').replace(/\?[^:]*/, '')).join(' < ');
        const k = `${i.at} | ${q.type} | ${from}`;
        c[k] = (c[k] ?? 0) + 1;
      }
      return Object.entries(c).filter(([k]) => !/^\d+바퀴 \S+ 로비/.test(k)).map(([k, n]) => `${n}× ${k}`);
    });
    console.log('\n관에서 만들어져 로비에 와서도 버려지지 않은 꼭짓점 묶음\n  ' + g.join('\n  '));
  }
  if (!crashed) console.log('로비에 돌아와서도 남은 전역 고리:', await page.evaluate(() => Object.keys(window).filter((k) => /^__[a-z]/.test(k) && !/^__(gl|museum|musk|sceneMgr|vite|playwright)/.test(k) && window[k]).join(' ')).catch(() => '?'));
  if (process.env.PROD === '1') console.log('DEV 를 끈 모듈', swapped);
  console.log('새로 고침', loads, '탭 죽음', crashed);
  for (const [e, n] of [...errs].slice(0, 10)) console.log(`  ${n}× ${e.slice(0, 220)}`);
  await browser.close().catch(() => {});
  finish(0);
}
