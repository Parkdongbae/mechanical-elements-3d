// 스스로 움직이는 장치의 관(robot/auto) 검증 촬영(tech-robot-elem-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-robot-auto-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | click:<단추 글>[@n] | css:<선택자>[@n] | seg:<글> | range:<번째>=<값> | key:<글쇠> | type:<글>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | tap:x,y | state | stations | until:<글> | rep:<전시대 id>(검사 함수 window.__auto.dev.report 한 번) | fast:<배속> | res:<ok|bad|info>[=<초>](결과 줄 기다리기)
//        | mesh:<검사 이름>[=<ms>](화면 속 물체 각도를 두 번 읽어 돈 각도의 비와 이 수·반지름의 비를 견줌, 맞물림 어긋남도 함께)
//        | k:<data-k>[@n](창 안 data-k 단추를 실제 마우스로) | door:<to>(문 지나기) | quiz | body | overlap | allopen(전시대 모두 열고 닫기)
//        | more(열린 창의 「더 보기」 단추를 하나씩 실제로 눌러 주소와 오류를 봄 — 맨 끝에 쓴다)
//        | move:<검사 이름>[=<ms>](화면 속 물체의 자리·각도를 두 번 읽어 값마다 달라진 만큼을 보임) | probe:<검사 이름>=<번>(여러 번 읽어 err·cam·gap 값의 가장 큰 것을 보임)
//        | rooms(걷는 자리 여덟 방향 + 위 시점의 그리기 호출) = sweep
//  HALL=auto(기본) | lobby | elem, MUSEUM=robot(기본)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/roa-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'auto';
// 그림 이름 앞머리(roa- …) — SHOT=<앞머리> 로 바꿀 수 있다
const PRE = process.env.SHOT ?? 'roa';
const MUSEUM = process.env.MUSEUM ?? 'robot';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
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
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + (process.env.QUERY ?? '') + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 200000 });
} catch (e) {
  // 방이 뜨지 않으면 그동안 쌓인 콘솔 오류를 먼저 보여 준다
  console.log('LOAD FAIL', e.message.split('\n')[0], '\n' + errors.join('\n'));
  console.log(
    'LOAD STATE',
    await page.evaluate(() => JSON.stringify({ s: window.__museum?.state()?.ready, hall: window.__museum?.state()?.hall, fade: !!document.querySelector('.mk-fade.is-on') })).catch((x) => String(x))
  );
  await page.screenshot({ path: `shots/tech/${PRE}-_loadfail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
}
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const statusText = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.mk-exp [role=status]')]
      .map((e) => e.textContent.trim())
      .filter(Boolean)
      .join(' / ')
  );
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/${PRE}-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 220));
};
let lastOpen = '';
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      lastOpen = arg;
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 8000 : 2500);
    } else if (op === 'profile') {
      // 체험 열기의 CPU 프로필(가장 오래 걸린 함수 위쪽 20개)
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await cdp.send('Profiler.start');
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(6000);
      const { profile } = await cdp.send('Profiler.stop');
      const self = new Map();
      const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      const dt = profile.timeDeltas;
      const cnt = new Map();
      profile.samples.forEach((sid, k) => cnt.set(sid, (cnt.get(sid) ?? 0) + (dt[k] ?? 0)));
      for (const [sid, us] of cnt) {
        const n = byId.get(sid);
        const key = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`;
        self.set(key, (self.get(key) ?? 0) + us);
      }
      console.log('PROFILE self ms', JSON.stringify([...self].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => [k, Math.round(v / 1000)])));
    } else if (op === 'opentime') {
      // 체험을 연 뒤 카메라가 멈출 때까지 걸린 시간(실제 시계, 0.2초마다 카메라 자리를 견줌)
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(600);
      const t0 = Date.now();
      await page.evaluate((id) => window.__museum.open(id), arg);
      let last = null;
      let still = 0;
      let tStop = -1;
      for (let k = 0; k < 100; k++) {
        await wait(200);
        const cam = await page.evaluate(() => window.__museum.state().cam);
        const moved = last ? Math.hypot(cam[0] - last[0], cam[1] - last[1], cam[2] - last[2]) : 1;
        last = cam;
        if (process.env.TRACE) console.log('  cam', Date.now() - t0, JSON.stringify(cam));
        if (moved < 0.004) {
          still++;
          if (still === 1) tStop = Date.now() - t0;
          if (still === 3) {
            break;
          }
        } else { still = 0; tStop = -1; }
      }
      const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
      console.log('OPENTIME', arg, tStop, 'ms', 'fps', fps, 'cam', JSON.stringify(last));
    } else if (op === 'entry') {
      // 체험 진입 때 가장 긴 한 프레임(ms) — entry:<id>[@들어가기 전에 기다릴 ms, 기본 4000]
      const [id, pre] = nth(arg);
      await page.evaluate((x) => window.__museum.goto(x), id);
      await wait(pre || 4000);
      const r = await page.evaluate(
        (x) =>
          new Promise((ok) => {
            // info() 는 한 번 더 그리므로(다른 그림 프로그램을 엮음) 재는 동안 부르지 않는다
            const f = [];
            const s = performance.now();
            let last = s;
            window.__museum.open(x);
            const sync = performance.now() - s;
            const tick = () => {
              const n = performance.now();
              f.push([Math.round(n - last), Math.round(n - s)]);
              last = n;
              if (n - s < 4000) requestAnimationFrame(tick);
              else ok({ sync: Math.round(sync), frames: f.length, top: f.sort((a, b) => b[0] - a[0]).slice(0, 5) });
            };
            requestAnimationFrame(tick);
          }),
        id
      );
      console.log('ENTRY', id, JSON.stringify(r));
    } else if (op === 'sweep') {
      // 걷는 눈높이 자리마다 여덟 방향 그리기 호출(가장 큰 다섯) + 위 시점
      const r = await page.evaluate(async () => {
        const f = () => new Promise((q) => requestAnimationFrame(q));
        const out = [];
        for (const z of [-4.6, 0, 4.4])
          for (let x = -24; x <= 24; x += 4)
            for (let k = 0; k < 8; k++) {
              window.__museum.place(x, z, (k * Math.PI) / 4);
              await f();
              await f();
              await f();
              out.push([window.__museum.info()?.calls ?? 0, x, z, k * 45]);
            }
        return out.sort((a, b) => b[0] - a[0]).slice(0, 5);
      });
      console.log('SWEEP', JSON.stringify(r));
      for (const [p, t] of [
        [[0, 42, 0.01], [0, 0, 0]],
        [[0, 30, 26], [0, 0, 0]],
        [[-24, 5.4, 0], [25, 0, 0]],
        [[24, 5.4, 0], [-25, 0, 0]]
      ]) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(1200);
        console.log('  VIEW', JSON.stringify(p), await page.evaluate(() => window.__museum.info()?.calls));
      }
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'click') {
      const [t, n] = nth(arg);
      await page.locator('.mk-exp button:visible', { hasText: t }).nth(n).click({ timeout: 8000 });
      await wait(400);
    } else if (op === 'css') {
      const [t, n] = nth(arg);
      await page.locator(t).nth(n).click({ timeout: 8000 });
      await wait(350);
    } else if (op === 'xclick') {
      // 글이 꼭 같은 단추(앞뒤 빈칸 무시)
      const [t, n] = nth(arg);
      const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const loc = page.locator('.mk-exp button:visible').filter({ hasText: new RegExp('^\\s*' + esc + '\\s*$') }).nth(n);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(250);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await wait(400);
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    } else if (op === 'mclick') {
      // 선택자 n번째를 창 안에서 보이게 굴린 뒤 그 가운데를 실제 마우스로 누른다
      const [t, n] = nth(arg);
      const r = await page.evaluate(([q, k]) => {
        const e = document.querySelectorAll(q)[k];
        if (!e) return null;
        e.scrollIntoView({ block: 'center' });
        const b = e.getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, [t, n]);
      if (!r) throw new Error('없음 ' + arg);
      await wait(250);
      const r2 = await page.evaluate(([q, k]) => {
        const b = document.querySelectorAll(q)[k].getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, [t, n]);
      await page.mouse.click(r2[0], r2[1]);
      await wait(300);
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
    } else if (op === 'range') {
      const [idx, v] = arg.split('=');
      const r = page.locator('.mk-exp input[type=range]').nth(Number(idx));
      await r.scrollIntoViewIfNeeded();
      // 실제 글쇠로: 맨 앞으로 간 뒤 목표 값까지 오른쪽 글쇠
      await r.focus();
      await page.keyboard.press('Home');
      for (let k = 0; k < 400; k++) {
        const cur = Number(await r.inputValue());
        if (cur >= Number(v)) break;
        await page.keyboard.press('ArrowRight');
      }
      await wait(400);
    } else if (op === 'select') {
      const [idx, v] = arg.split('=');
      await page.locator('.mk-exp select').nth(Number(idx)).selectOption(v);
      await wait(250);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'type') {
      await page.keyboard.type(arg);
      await wait(300);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'until') {
      for (let k = 0; k < 80; k++) {
        if ((await statusText()).includes(arg)) break;
        await wait(500);
      }
    } else if (op === 'dump') {
      const d = await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return 'no panel';
        const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.textContent.trim().slice(0, 30)}${b.disabled ? ' (x)' : ''}]`);
        const ranges = [...ex.querySelectorAll('input[type=range]')].map((r) => `range ${r.min}-${r.max} v${r.value}`);
        const r = ex.getBoundingClientRect();
        const off = [...ex.querySelectorAll('button')].filter((b) => {
          const q = b.getBoundingClientRect();
          return b.offsetParent && (q.right > innerWidth + 1 || q.left < -1);
        }).length;
        return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} | 화면 밖 단추 ${off}\n${btns.join(' ')}\n${ranges.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
      });
      console.log('DUMP', d);
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'place') {
      const [x, z, yaw] = arg.split(',').map(Number);
      await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), [x, z, yaw]);
      await wait(900);
    } else if (op === 'walk') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(500);
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'tap') {
      const [x, y] = arg.split(',').map(Number);
      await page.mouse.click(x, y);
      await wait(500);
    } else if (op === 'rep') {
      console.log('REP', arg, JSON.stringify(await page.evaluate((id) => window.__auto.dev.report[id]?.(), arg), (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))?.slice(0, 900));
    } else if (op === 'mesh') {
      // 각도를 두 번 읽는다: 돈 각도의 비 = −(주는 이 수 ÷ 받는 이 수), 벨트는 각도 × 반지름(겉 거리)이 서로 같아야 한다
      const [id, ms] = arg.split('=');
      const read = () => page.evaluate((x) => window.__auto.dev.report[x]?.(), id);
      const A = await read();
      await wait(Number(ms) || 700);
      const B = await read();
      const pick = (r) => r.a ?? [r.a1 ?? r.crank ?? r.motor, r.a2 ?? r.wheel];
      const [p, q] = [pick(A), pick(B)];
      const d = p.map((v, k) => q[k] - v);
      const turn = (v) => ((v + Math.PI) % (2 * Math.PI)) - Math.PI;
      const out = { 돈각도: d.map((v) => +v.toFixed(4)), 비: d.slice(1).map((v, k) => +(v / d[k]).toFixed(5)), 이수: B.teeth, 맞물림: B.err ?? [B.errFront, B.errRear] };
      if (B.r) out.겉거리 = d.map((v, k) => +(v * B.r[k]).toFixed(5));
      if (B.belt && A.belt) out.벨트 = [A.belt, B.belt];
      if (B.chain) out.체인맞물림 = B.chain;
      void turn;
      console.log('MESH', id, JSON.stringify(out));
    } else if (op === 'move') {
      // 화면 속 물체의 자리·각도를 두 번 읽어 숫자마다 [처음, 나중, 차이]
      const [id, ms] = arg.split('=');
      const read = () => page.evaluate((x) => JSON.parse(JSON.stringify(window.__auto.dev.report[x]?.() ?? null)), id);
      const flat = (o, p = '', out = {}) => {
        for (const [k, v] of Object.entries(o ?? {})) {
          if (typeof v === 'number') out[p + k] = v;
          else if (v && typeof v === 'object') flat(v, p + k + '.', out);
        }
        return out;
      };
      const A = flat(await read());
      await wait(Number(ms) || 700);
      const B = flat(await read());
      console.log('MOVE', id, Object.keys(B).map((k) => `${k} ${(A[k] ?? 0).toFixed(4)}→${B[k].toFixed(4)}(${(B[k] - (A[k] ?? 0)).toFixed(4)})`).join(' · '));
    } else if (op === 'probe') {
      // 여러 프레임 동안 읽어 err(어긋남)·low(가장 낮은 자리)의 끝값을 보인다
      const [id, n] = arg.split('=');
      const r = await page.evaluate(
        async ([x, k]) => {
          const max = {};
          const min = {};
          for (let i = 0; i < k; i++) {
            await new Promise((q) => requestAnimationFrame(q));
            const o = window.__auto.dev.report[x]?.() ?? {};
            for (const [a, b] of Object.entries(o)) {
              for (const v of Array.isArray(b) ? b : [b])
                if (typeof v === 'number') {
                  max[a] = Math.max(max[a] ?? -1e9, v);
                  min[a] = Math.min(min[a] ?? 1e9, v);
                }
            }
          }
          return Object.fromEntries(Object.keys(max).map((a) => [a, [+min[a].toFixed(5), +max[a].toFixed(5)]]));
        },
        [id, Number(n) || 120]
      );
      console.log('PROBE', id, '[가장 작음, 가장 큼]', JSON.stringify(r));
    } else if (op === 'res') {
      // 창의 결과 줄이 이 갈래(ok/bad/info)가 될 때까지
      const [kind, sec] = arg.split('=');
      let hit = false;
      for (let k = 0; k < (Number(sec) || 20) * 5 && !hit; k++) {
        hit = await page.evaluate((x) => !!document.querySelector(`.mk-exp .at-res.${x}`)?.textContent?.trim(), kind);
        if (!hit) await wait(200);
      }
      console.log(hit ? 'RES ' + kind : 'RES 안 나옴 ' + kind, '|', await statusText());
    } else if (op === 'more') {
      const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="more:"]')].map((e) => e.getAttribute('data-k')));
      const here = page.url();
      for (const k of keys) {
        const loc = page.locator(`.mk-exp [data-k="${k}"]`).first();
        await loc.scrollIntoViewIfNeeded();
        await loc.click();
        await wait(3500);
        console.log('MORE', k, '→', await page.evaluate(() => location.hash), '|', (await page.evaluate(() => document.title + ' / ' + (document.querySelector('h1,h2,.title')?.textContent ?? ''))).slice(0, 80));
        await page.goto(here, { waitUntil: 'load' });
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => window.__museum?.state().ready && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
        await wait(500);
        await page.evaluate((x) => window.__museum.goto(x), lastOpen);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), lastOpen);
        await wait(1800);
      }
    } else if (op === 'allopen') {
      // 전시대마다 열어 창이 뜨는지, 그리기 호출이 얼마인지 보고 닫는다
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1800);
        const info = await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal') }));
        console.log('OPEN', id, JSON.stringify(info));
        await page.keyboard.press('Escape');
        await wait(800);
      }
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window.__auto) window.__auto.dev.fast = v;
      }, Number(arg));
    } else if (op === 'k') {
      // 창 안의 data-k 단추를 보이게 굴린 뒤 실제 마우스로 누른다
      const [t, n] = nth(arg);
      const q = `.mk-exp [data-k="${t}"]`;
      const r = await page.evaluate(([qq, kk]) => {
        const e = document.querySelectorAll(qq)[kk];
        if (!e) return null;
        e.scrollIntoView({ block: 'center' });
        return true;
      }, [q, n]);
      if (!r) throw new Error('없음 ' + arg);
      await wait(200);
      const r2 = await page.evaluate(([qq, kk]) => {
        const b = document.querySelectorAll(qq)[kk].getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, [q, n]);
      await page.mouse.click(r2[0], r2[1]);
      await wait(350);
    } else if (op === 'door') {
      // 문 앞에 서서 E(문 지나기)
      await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        window.__museum.place(d.x, d.z, d.yaw);
      }, arg);
      await wait(900);
      await page.keyboard.press('e');
      await wait(4500);
      console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(q % 2 === 0 ? 0 : 3).click();
        await wait(400);
        const right = await page.evaluate(() => {
          const bs = [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent);
          return bs.findIndex((b) => b.classList.contains('is-right')) + 1;
        });
        console.log(`  Q${q + 1} 정답 ${right}`);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'body') {
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600));
    } else if (op === 'overlap') {
      // 창 안 글이 가로로 넘치는지(폰)
      console.log('OVER', JSON.stringify(await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return null;
        const r = ex.getBoundingClientRect();
        const bad = [...ex.querySelectorAll('*')].filter((e) => {
          const q = e.getBoundingClientRect();
          return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
        }).map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
        return { panel: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 10) };
      })));
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
