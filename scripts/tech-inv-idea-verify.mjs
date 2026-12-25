// 발명 박물관 · 발명 기법의 관(idea) 검증 촬영(tech-machine-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-inv-idea-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<전시대 id>(진입 시간) | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | mclick:<선택자>[@n]
//        | seg:<글> | range:<번째>=<값> | key:<글쇠> | type:<글> | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw
//        | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1 | tap:x,y | state | stations | until:<글> | body | overlap | quiz | door:<to>
//        | hook:<이름>(체험 훅 바꾸기) | eng(체험 상태) | call:<함수>=<값> | callj:<함수>=<JSON 배열 인자> | fast:<배속> | untilEng:<ok|bad|글> | calls(그리기 호출)
//        | sweep(열두 시점 그리기 호출) | draws(그린 물체 셈) | pick:x,y,z(그 자리를 마우스로 누르기) | fill:<n>=<글>(글 칸에 써 넣기) | say:<이름>(결과 글)
//  HALL=idea(기본) | lobby, MUSEUM=inv(기본), HOOK=__ideaMatch(기본) | __ideaFind | __ideaEffect
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/invi-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'idea';
const MUSEUM = process.env.MUSEUM ?? 'inv';
let HOOK = process.env.HOOK ?? '__ideaMatch';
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
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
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
let maxCalls = 0;
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  maxCalls = Math.max(maxCalls, info?.calls ?? 0);
  const file = `shots/tech/invi-${name}-${tag}.png`;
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
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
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
        const r = ex.getBoundingClientRect();
        const off = [...ex.querySelectorAll('button')].filter((b) => {
          const q = b.getBoundingClientRect();
          return b.offsetParent && (q.right > innerWidth + 1 || q.left < -1);
        }).length;
        return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} | 화면 밖 단추 ${off}\n${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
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
      await page.evaluate(() => window.__museum.view([0, 48, 0.01], [0, 0, 0]));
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
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v])));
      await wait(300);
    } else if (op === 'callj') {
      const k = arg.indexOf('=');
      const fn = arg.slice(0, k);
      const args = JSON.parse(arg.slice(k + 1));
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(...a), [HOOK, fn, args])));
      await wait(300);
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window[v[1]]) window[v[1]].fast = v[0];
      }, [Number(arg), HOOK]);
    } else if (op === 'untilEng') {
      for (let k = 0; k < 240; k++) {
        const s = await page.evaluate((h) => window[h]?.state(), HOOK);
        if (s && (s.kind === arg || (s.text && s.text.includes(arg)))) break;
        await wait(250);
      }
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
    } else if (op === 'calls') {
      const info = await page.evaluate(() => window.__museum.info());
      maxCalls = Math.max(maxCalls, info?.calls ?? 0);
      console.log('CALLS', info?.calls, JSON.stringify(info).slice(0, 300));
    } else if (op === 'sweep') {
      // 여러 시점의 그리기 호출(위·눈높이·구역 위·구역 경계에서 두 방향)
      const views = [
        ['위', [0, 42, 0.01], [0, 0, 0]],
        ['위 낮게', [0, 26, 14], [0, 0, 0]],
        ['서→동', [-24, 1.7, 0], [20, 1.2, 0]],
        ['동→서', [24, 1.7, 0], [-20, 1.2, 0]],
        ['서남→동북', [-24, 3.5, 10.5], [20, 0.5, -8]],
        ['서북→동남', [-24, 3.5, -10.5], [20, 0.5, 8]],
        ['동남→서북', [24, 3.5, 10.5], [-20, 0.5, -8]],
        ['동북→서남', [24, 3.5, -10.5], [-20, 0.5, 8]],
        ['가운데→서', [2, 1.7, 0], [-24, 1, 0]],
        ['가운데→동', [-2, 1.7, 0], [24, 1, 0]],
        ['B 위', [-5, 10, 10], [-5, 0, -2]],
        ['C·D 위', [15, 10, 10], [15, 0, -2]]
      ];
      const out = [];
      for (const [n, p, t] of views) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(900);
        out.push([n, await page.evaluate(() => window.__museum.info().calls)]);
      }
      const top = Math.max(...out.map((o) => o[1]));
      maxCalls = Math.max(maxCalls, top);
      console.log('SWEEP', env, 'max', top, out.map((o) => o.join(' ')).join(' · '));
    } else if (op === 'draws') {
      // 한 장면에 그린 물체를 묶음별로 센다(어느 것이 호출을 쓰는지)
      console.log('DRAWS', await page.evaluate(async () => {
        const r = window.__ivkit.renderer;
        const org = r.renderBufferDirect;
        const list = [];
        r.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
          const path = [];
          for (let o = obj; o && path.length < 4; o = o.parent) path.push(o.name || o.type);
          const v = obj.getWorldPosition(window.__ivkit.camera.position.clone());
          list.push(`${path.join('<')}|${mat.name || mat.type}|${geo.type}|${v.x.toFixed(1)},${v.z.toFixed(1)}`);
          return org.apply(this, arguments);
        };
        const frame = () => new Promise((q) => requestAnimationFrame(q));
        await frame();
        list.length = 0;
        await frame();
        const one = [...list];
        r.renderBufferDirect = org;
        const n = new Map();
        for (const s of one) n.set(s, (n.get(s) ?? 0) + 1);
        return `${one.length}\n` + [...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join('\n');
      }));
    } else if (op === 'pick') {
      // 3차원 자리(바깥 좌표)를 화면으로 옮겨 실제 마우스로 누른다: pick:x,y,z
      const q = await page.evaluate(([x, y, z]) => {
        const k = window.__ivkit;
        const v = k.camera.position.clone().set(x, y, z).project(k.camera);
        const r = k.renderer.domElement.getBoundingClientRect();
        const px = r.left + ((v.x + 1) / 2) * r.width;
        const py = r.top + ((1 - v.y) / 2) * r.height;
        const e = document.elementFromPoint(px, py);
        return [px, py, e ? e.tagName : ''];
      }, arg.split(',').map(Number));
      await page.mouse.click(q[0], q[1]);
      await wait(400);
      console.log('PICK', arg, q.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(','));
    } else if (op === 'fill') {
      // 글 칸 n번째에 실제로 써 넣기: fill:<번째>=<글>
      const k = arg.indexOf('=');
      const inp = page.locator('.mk-exp input[type=text]:visible').nth(Number(arg.slice(0, k)));
      await inp.scrollIntoViewIfNeeded();
      await inp.click();
      await page.keyboard.type(arg.slice(k + 1));
      await wait(200);
    } else if (op === 'say') {
      console.log('SAY', arg, '|', await statusText());
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/invi-_error-${tag}.png` }).catch(() => {});
}
console.log('max calls', maxCalls);
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
