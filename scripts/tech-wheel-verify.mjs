// 바퀴와 돛의 관(wheel) 검증 촬영(tech-machine-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-wheel-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(진입 시간) | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | mclick:<선택자>[@n] | seg:<글> | range:<번째>=<값>
//        | key:<글쇠> | hold:<글쇠>=<ms> | type:<글> | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | tap:x,y | state | stations | until:<글> | hook:<window 이름>(훅 바꾸기) | eng | call:<함수>=<값> | fast:<배속>
//        | untilEng:<done|head|inside|oneWay|tiller|flap|글 조각>(최대 90초) | door:<to> | quiz | body | overlap | eval:<식> | evalf:<파일>
//  HALL=wheel(기본) | lobby, MUSEUM=trans(기본), HOOK=__wheelSail(기본) | __whDrag | __whOldest | __whAxle | __whCart | __whRoad | __whStation | __whNav | __whCompare
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/wheel-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [progArg = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
// 셋째 구역(C 돛배) 갈래 — `node scripts/tech-wheel-verify.mjs c-boat|c-keel|c-panok|c-joun`
const C_PRESETS = {
  'c-boat': 'hook:__whBoat|open:wheel-boat-why|wait:800|shot:c-boat-open|click:노를 물 밖에서 젓기|wait:1800|eng|shot:c-boat-air|click:처음부터|click:돛 펴기|wait:1800|eng|shot:c-boat-nowind|click:처음부터|click:노 젓기|wait:2500|click:노 젓기|click:바람 불기|click:돛 펴기|wait:2500|eng|shot:c-boat-ok|click:처음부터|click:시범 보기|wait:13000|eng|shot:c-boat-demo|close',
  'c-keel': 'hook:__whKeel|open:wheel-sail-how|wait:2500|eng|shot:c-keel-fail|click:센터보드 내리기|wait:2500|eng|shot:c-keel-ok|seg:키 손잡이|click:손잡이를 왼쪽으로|wait:2500|eng|shot:c-tiller-ok|click:처음부터|click:손잡이를 왼쪽으로|wait:2500|eng|shot:c-tiller-fail|click:처음부터|click:시범 보기|wait:7000|eng|close',
  'c-panok': "hook:__whPanok|open:wheel-panokseon|wait:800|shot:c-panok-open|click:쏘기|eng|click:천자총통 놓기|click:쏘기|wait:2500|eng|shot:c-panok-heading|click:처음부터|click:천자총통 놓기|click:왼쪽 노 앞으로|click:왼쪽 노 앞으로|click:왼쪽 노 앞으로|wait:1500|click:쏘기|wait:2500|eng|shot:c-panok-side|click:처음부터|click:천자총통 놓기|click:왼쪽 노 앞으로|click:오른쪽 노 뒤로|click:왼쪽 노 앞으로|click:오른쪽 노 뒤로|wait:1500|click:쏘기|wait:600|shot:c-panok-flight|wait:2000|eng|shot:c-panok-ok|eval:for(let i=0;i<9;i++){window.__whPanok.stroke(0,-1);window.__whPanok.stroke(1,-1)}|wait:2000|click:쏘기|wait:2500|eng|shot:c-panok-far|click:처음부터|click:시범 보기|wait:14000|eng|close",
  'c-joun': 'hook:__whJoun|open:wheel-joun|wait:800|shot:c-joun-open|click:실어 보내기|wait:8000|eng|shot:c-joun-sea|click:바닥이 평평한 200석 배|click:실어 보내기|wait:800|eng|shot:c-joun-many|click:한강 줄기|click:1,000석 배|click:실어 보내기|wait:3000|eng|shot:c-joun-shallow|click:바닥이 평평한 200석 배|click:실어 보내기|wait:6000|eng|shot:c-joun-river|click:시범 보기|wait:16000|eng|close'
};
const prog = C_PRESETS[progArg] ?? progArg;
const HALL = process.env.HALL ?? 'wheel';
const MUSEUM = process.env.MUSEUM ?? 'trans';
let HOOK = process.env.HOOK ?? '__wheelSail';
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
await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 90000 });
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
  const file = `shots/tech/${HALL === 'wheel' ? 'wheel' : HALL + 'v'}-${name}-${tag}.png`;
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
    } else if (op === 'openT') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
      const r = await page.evaluate(async (id) => {
        window.__museum.frames(true);
        const t0 = performance.now();
        window.__museum.open(id);
        const tOpen = performance.now() - t0;
        let panelAt = -1;
        let last = t0;
        let worst = 0;
        let worstAt = 0;
        while (performance.now() - t0 < 6000) {
          await new Promise((res) => requestAnimationFrame(res));
          const now = performance.now();
          if (now - last > worst) {
            worst = now - last;
            worstAt = now - t0;
          }
          last = now;
          if (panelAt < 0 && document.querySelector('.mk-exp')) panelAt = now - t0;
        }
        return { tOpen: Math.round(tOpen), panelAt: Math.round(panelAt), worstFrame: Math.round(worst), worstAt: Math.round(worstAt), frames: window.__museum.frames(true) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r));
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
      const [t, n] = nth(arg);
      const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const loc = page.locator('.mk-exp button:visible').filter({ hasText: new RegExp('^\\s*' + esc + '\\s*$') }).nth(n);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(250);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await wait(400);
    } else if (op === 'press') {
      // 단추를 실제 마우스로 ms 동안 누르고 있기(키 손잡이): press:<글>=<ms>
      const [t, ms] = arg.split('=');
      const loc = page.locator('.mk-exp button:visible', { hasText: t }).first();
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(200);
      const bb = await loc.boundingBox();
      await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await page.mouse.down();
      await wait(Number(ms));
      await page.mouse.up();
      await wait(200);
    } else if (op === 'evalf') {
      console.log('EVAL', String(await page.evaluate(readFileSync(arg, 'utf8'))));
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    } else if (op === 'mclick') {
      const [t, n] = nth(arg);
      const r = await page.evaluate(([q, k]) => {
        const e = document.querySelectorAll(q)[k];
        if (!e) return null;
        e.scrollIntoView({ block: 'center' });
        return true;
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
      const [t, n] = nth(arg);
      await page.locator('.mk-exp-seg button', { hasText: t }).nth(n).click();
      await wait(500);
    } else if (op === 'range') {
      const [idx, v] = arg.split('=');
      const r = page.locator('.mk-exp input[type=range]').nth(Number(idx));
      await r.scrollIntoViewIfNeeded();
      await r.focus();
      await page.keyboard.press('Home');
      for (let k = 0; k < 400; k++) {
        const cur = Number(await r.inputValue());
        if (cur >= Number(v)) break;
        await page.keyboard.press('ArrowRight');
      }
      await wait(400);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'hold') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(200);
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
      await page.evaluate(() => window.__museum.view([0, 52, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'tap') {
      const [x, y] = arg.split(',').map(Number);
      await page.mouse.click(x, y);
      await wait(500);
    } else if (op === 'hook') {
      HOOK = arg;
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1400));
    } else if (op === 'call') {
      const [fn, v] = arg.split('=');
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => {
        const args = a === undefined ? [] : a.split(',').map((x) => (x === 'true' ? true : x === 'false' ? false : isNaN(Number(x)) ? x : Number(x)));
        return window[h]?.[f]?.(...args) ?? null;
      }, [HOOK, fn, v])));
      await wait(300);
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window[v[1]]) window[v[1]].fast = v[0];
      }, [Number(arg), HOOK]);
    } else if (op === 'untilEng') {
      let s = null;
      for (let k = 0; k < 360; k++) {
        s = await page.evaluate((h) => window[h]?.state(), HOOK);
        if (s && ((arg === 'done' && s.done) || s.failed === arg || s.outcome === arg || (s.result && s.result.includes(arg)))) break;
        await wait(250);
      }
      console.log('UNTIL', arg, JSON.stringify(s).slice(0, 600));
    } else if (op === 'door') {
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
  await page.screenshot({ path: `shots/tech/wheel-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
