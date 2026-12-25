// 하늘의 관(sky) 검증 촬영(tech-car-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-car-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | click:<단추 글>[@n] | css:<선택자>[@n] | seg:<글> | range:<번째>=<값> | key:<글쇠> | type:<글>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | tap:x,y | state | stations | until:<글> | eng(★ 상태 window.__skyWing) | fast:<배속> | untilEng:<ok|bad|글> | door:<to>(문 지나기) | quiz | body | overlap
//  HALL=sky(기본) | lobby, MUSEUM=trans(기본)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/skyv-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
// HALL=<관 id> 로 다른 관에서도 같은 명령을 쓴다(기본 sky). 그림 이름 앞머리는 <관>v-
const HALL = process.env.HALL ?? 'sky';
const MUSEUM = process.env.MUSEUM ?? 'trans';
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
  if (r.status() >= 500) errors.push('HTTP ' + r.status() + ' ' + r.url());
});
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 90000 });
} catch (e) {
  // 관이 열리지 않으면 그때까지의 콘솔 오류를 보여 주고 끝낸다
  console.log('LOAD FAIL', e.message.split('\n')[0], '\n' + errors.join('\n'));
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
  const file = `shots/tech/${HALL}v-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 220));
};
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
    } else if (op === 'maxframe') {
      // 체험을 연 뒤 4초 동안 가장 긴 한 프레임(ms)과 그 동안의 그리기 호출. 닫고 나서 다음을 잰다
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(700);
      await page.evaluate(() => {
        window.__mf = { max: 0, last: performance.now(), on: true, n: 0 };
        const f = () => {
          const m = window.__mf;
          if (!m.on) return;
          const now = performance.now();
          m.max = Math.max(m.max, now - m.last);
          m.last = now;
          m.n++;
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(4000);
      const r = await page.evaluate(() => {
        window.__mf.on = false;
        return { max: Math.round(window.__mf.max), frames: window.__mf.n, calls: window.__museum.info().calls };
      });
      console.log('MAXFRAME', arg, JSON.stringify(r));
      await page.keyboard.press('Escape');
      await wait(900);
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
        if (!ex) {
          // 퀴즈는 체험 판(.mk-exp)이 아니라 가운데 모달 창으로 뜬다
          const st = window.__museum.state();
          if (st.modal) {
            const m = [...document.querySelectorAll('.mk-hud div')].filter((d) => /\d\s*\/\s*\d/.test(d.textContent) && d.querySelector('button')).pop();
            return 'modal(퀴즈 등) ' + (m ? m.innerText.replace(/\s+/g, ' ').slice(0, 600) : '');
          }
          return 'no panel';
        }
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
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate(() => window.__skyWing?.state())).slice(0, 900));
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window.__skyWing) window.__skyWing.fast = v;
      }, Number(arg));
    } else if (op === 'untilDeg') {
      // ★ 크랭크 각(0~)이 이 값을 넘을 때까지 최대 40초
      for (let k = 0; k < 800; k++) {
        const s = await page.evaluate(() => window.__skyWing?.state());
        if (s && s.deg >= Number(arg)) break;
        await wait(50);
      }
    } else if (op === 'untilEng') {
      // ★ 상태의 kind(ok/bad/info) 또는 글 조각이 나올 때까지 최대 60초
      for (let k = 0; k < 240; k++) {
        const s = await page.evaluate(() => window.__skyWing?.state());
        if (s && (s.kind === arg || (s.text && s.text.includes(arg)))) break;
        await wait(250);
      }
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
    } else if (op === 'wset') {
      // ★ 손잡이 값을 화면 없이(검증용): wset:alpha=12
      const [k, v] = arg.split('=');
      await page.evaluate(([a, b]) => window.__skyWing.set(a, Number(b)), [k, v]);
      await wait(300);
    } else if (op === 'jeval') {
      // 개발용 전역 상태 읽기: jeval:__skyLift
      console.log('JS', arg, JSON.stringify(await page.evaluate((n) => window[n]?.state?.(), arg)).slice(0, 900));
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${HALL}v-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
