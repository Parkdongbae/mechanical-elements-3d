// 에너지 박물관 에너지 문제 해결 작업실(lab) 검증 촬영(tech-energy-future-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-energy-lab-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  이 관에서 더한 명령: w:<단자>~<단자>[,<단자>~<단자>…](★ 창 단추로 전선 잇기, 단자 이름은 board/sim.ts) | t:<단자>(★ 그림 속 단자 누르기)
//        | text:<data-k>=<글>(글 칸에 쓰기) | hold:<data-k>=<ms>(눌러 창 밖으로 끌고 나가 떼기) | expect:<글>(결과 줄에 그 글이 없으면 MISS)
//  leak = 「끊긴 길에 불빛·알갱이가 남지 않는지」 검사 결과(관이 매 틀 스스로 센다: checks 살핀 수, dead 끊긴 길을 본 수, leaks 샌 길). 끝날 때도 저절로 찍는다
//  명령: open:<전시대 id> | click:<단추 글>[@n] | css:<선택자>[@n] | seg:<글> | range:<번째>=<값> | key:<글쇠> | type:<글>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | tap:x,y | state | stations | until:<글> | stack(★ 상태 window.__labBoard) | fast:<배속> | untilStack:<ok|bad|info|글>
//        | k:<data-k>[@n](창 안 data-k 단추를 실제 마우스로) | door:<to>(문 지나기) | quiz | body | overlap | allopen(전시대 모두 열고 닫기)
//        | say(지금 결과 줄을 찍는다) | sweep(그리기 호출) | entry:<id>(진입 때 가장 긴 한 프레임)
//        | kr:<data-k>=<값>(창 안 슬라이더를 실제 글쇠로) | drag:<data-k>=<0~1 자리>(실제 마우스로 끌기)
//        | bolt:<ms>[,<ms>…](들어온 지 ms 뒤 바로 나가기) | down:<data-k> · up(누른 채 두기 · 떼기)
//  HALL=lab(기본) | lobby | future, MUSEUM=energy(기본)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/enl-<이름>-<크기>-<밝기>.png. 콘솔 오류와 경고를 끝에 모아 보인다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
// HALL=<관 id> 로 다른 관에서도 같은 명령을 쓴다
const HALL = process.env.HALL ?? 'lab';
const PRE = process.env.SHOT ?? 'enl';
const MUSEUM = process.env.MUSEUM ?? 'energy';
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
const leak = async () => console.log('LEAK', JSON.stringify(await page.evaluate(() => (window.__labProbe ? { paths: window.__labProbe.list.length, checks: window.__labProbe.checks, dead: window.__labProbe.dead, leaks: window.__labProbe.leaks } : null))));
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
        for (const z of [-4.6, 0, 4.6])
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
        [[-25, 6, 0], [26, 0, 0]],
        [[25, 6, 0], [-26, 0, 0]]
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
    } else if (op === 'kr') {
      const [k, v] = arg.split('=');
      const r = page.locator(`.mk-exp input[data-k="${k}"]`);
      await r.scrollIntoViewIfNeeded();
      await r.focus();
      for (let n = 0; n < 400; n++) {
        const cur = Number(await r.inputValue());
        if (cur === Number(v)) break;
        await page.keyboard.press(cur < Number(v) ? 'ArrowRight' : 'ArrowLeft');
      }
      await wait(400);
    } else if (op === 'drag') {
      // 창 안 슬라이더를 실제 마우스로 끈다 — drag:<data-k>=<0~1 자리>
      const [k, f] = arg.split('=');
      const r = page.locator(`.mk-exp input[data-k="${k}"]`);
      await r.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(250);
      const b = await r.boundingBox();
      const at = await r.evaluate((e) => (Number(e.value) - Number(e.min)) / (Number(e.max) - Number(e.min)));
      const px = (q) => b.x + 10 + (b.width - 20) * q;
      await page.mouse.move(px(at), b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(px(Number(f)), b.y + b.height / 2, { steps: 12 });
      await page.mouse.up();
      await wait(400);
      console.log('DRAG', k, at.toFixed(2), '->', await r.inputValue());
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
    } else if (op === 'stack') {
      console.log('STACK', JSON.stringify(await page.evaluate(() => window.__labBoard?.state())).slice(0, 1400));
    } else if (op === 'leak') {
      await leak();
    } else if (op === 'say') {
      console.log('SAY', arg, '=>', await statusText());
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
        if (window.__labBoard) window.__labBoard.fast = v;
      }, Number(arg));
    } else if (op === 'untilStack') {
      // ★ 결과 줄의 kind(ok/bad/info) 또는 글 조각이 나올 때까지 최대 40초
      for (let k = 0; k < 160; k++) {
        const s = await page.evaluate(() => window.__labBoard?.state());
        if (s && (s.kind_ === arg || (s.text && s.text.includes(arg)))) break;
        await wait(250);
      }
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
    } else if (op === 'w') {
      // 창의 단자 단추 둘을 차례로 실제 마우스로 눌러 전선을 잇는다
      for (const pair of arg.split(',')) {
        for (const t of pair.split('~')) {
          const loc = page.locator(`.mk-exp [data-k="t-${t}"]`);
          await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
          await wait(60);
          const b = await loc.boundingBox();
          await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
          await wait(90);
        }
      }
    } else if (op === 't') {
      const [x, y] = await page.evaluate((t) => window.__labBoard.screenOf(t), arg);
      const top = await page.evaluate(([a, b]) => document.elementFromPoint(a, b)?.tagName, [x, y]);
      await page.mouse.click(x, y);
      await wait(300);
      console.log('TERM', arg, Math.round(x), Math.round(y), top, 'picked', await page.evaluate(() => window.__labBoard.state().picked));
    } else if (op === 'text') {
      const n = arg.indexOf('=');
      const loc = page.locator(`.mk-exp input[data-k="${arg.slice(0, n)}"]`);
      await loc.scrollIntoViewIfNeeded();
      await loc.click();
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Delete');
      await page.keyboard.type(arg.slice(n + 1));
      await wait(250);
      console.log('TEXT', await loc.inputValue());
    } else if (op === 'hold') {
      const [k, ms] = arg.split('=');
      const loc = page.locator(`.mk-exp [data-k="${k}"]`);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(200);
      const b = await loc.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await wait(120);
      const on = await loc.evaluate((e) => e.classList.contains('lw-on'));
      console.log('HOLD', k, 'on', on, await statusText());
      await wait(Number(ms));
      await page.mouse.move(W / 3, H / 3, { steps: 4 });
      const mid = await loc.evaluate((e) => e.classList.contains('lw-on'));
      await page.mouse.up();
      await wait(120);
      console.log('HOLD', k, '밖으로 끌었을 때', mid, '뗀 뒤', await loc.evaluate((e) => e.classList.contains('lw-on')));
    } else if (op === 'expect') {
      const s = await statusText();
      console.log(s.includes(arg) ? 'ok  ' : 'MISS', arg, s.includes(arg) ? '' : '=> ' + s);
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
        // quiz = 섞어 고르기(틀린 풀이도 본다), quiz:ok = 모두 맞히기(정답 자리 ②③④①③②)
        await opts.nth(arg === 'ok' ? [1, 2, 3, 0, 2, 1][q] : q % 2 === 0 ? 0 : 3).click();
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
    } else if (op === 'bolt') {
      // 관에 들어오자마자 나가기 — bolt:<ms>[,<ms>…]: 방이 지어진 지 ms 뒤에 로비로 나갔다가 다시 들어온다. 뒤에서 도는 셰이더 엮기가 버려진 재질을 건드리지 않는지
      const go = (h) => page.evaluate((x) => void (location.hash = x), h);
      const at = (h) => page.waitForFunction((x) => window.__museum?.state().hall === x && (x !== 'lab' || window.__labkit), h, { timeout: 60000, polling: 10 });
      for (const ms of arg.split(',').map(Number)) {
        const n0 = errors.length;
        await go('#/tech/' + MUSEUM);
        await at('lobby');
        await wait(1500);
        await go('#/tech/' + MUSEUM + '/lab');
        await at('lab');
        await wait(ms);
        await go('#/tech/' + MUSEUM);
        await at('lobby');
        await wait(1500);
        console.log('BOLT', ms, '새 오류', errors.length - n0);
      }
    } else if (op === 'down') {
      // 단추를 누른 채 둔다 — down:<data-k> 뒤에 다른 명령, up 으로 뗀다
      const loc = page.locator(`.mk-exp [data-k="${arg}"]`);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(200);
      const b = await loc.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
    } else if (op === 'up') {
      await page.mouse.up();
    } else if (op === 'body') {
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600));
    } else if (op === 'overlap') {
      // 창 안 글이 가로로 넘치는지(폰)
      console.log('OVER', JSON.stringify(await page.evaluate(() => {
        const ex = document.querySelector('.mk-quiz, .mk-exp'); // 퀴즈 창도 잰다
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
await leak().catch(() => {});
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
