// 기술과 사회 박물관 — 기술과 사회의 관(change) 검증 촬영(scripts/tech-machine-verify.mjs 를 본뜸). 실제 마우스·키보드로 체험을 눌러 본다.
//  node scripts/tech-soc-change-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(진입 시간) | goto:<id> | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | mclick:<선택자>[@n]
//        | seg:<글> | wait:<ms> | shot:<이름> | until:<글> | dump | close | place:x,z,yaw | view:x,y,z>x,y,z | top | eng | call:<함수>=<값>
//        | fast:<배속> | untilEng:<ok|bad|글> | quiz | stations | state | overlap | eval:<식> | calls(여러 시점 그리기 호출) | openAll(모든 전시대 열고 닫기)
//  HOOK=__changeChain(기본) | __cgA | __cgB | __cgC | __cgD. 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/socc-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = 'change';
const MUSEUM = 'soc';
const HOOK = process.env.HOOK ?? '__changeChain';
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
await page.goto(BASE + (process.env.QS ?? '') + '#/tech/' + MUSEUM + '/' + HALL, { waitUntil: 'load', timeout: 120000 });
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
  const file = `shots/tech/socc-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 220));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};
const calls = async () => {
  await wait(700);
  return (await page.evaluate(() => window.__museum.info()))?.calls;
};

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    globalThis.cmdNow = cmd;
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 6000 : 2500);
    } else if (op === 'openT') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
      const r = await page.evaluate(async (id) => {
        window.__museum.frames(true);
        const t0 = performance.now();
        window.__museum.open(id);
        let panelAt = -1;
        let last = t0;
        let worst = 0;
        while (performance.now() - t0 < 6000) {
          await new Promise((res) => requestAnimationFrame(res));
          const now = performance.now();
          worst = Math.max(worst, now - last);
          last = now;
          if (panelAt < 0 && document.querySelector('.mk-exp')) panelAt = now - t0;
        }
        return { panelAt: Math.round(panelAt), worstFrame: Math.round(worst) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r));
    } else if (op === 'openAll') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1600);
        const ok = await page.evaluate(() => !!document.querySelector('.mk-exp, .mk-quiz, [class*=quiz]'));
        const c = (await page.evaluate(() => window.__museum.info()))?.calls;
        console.log('OPEN', id, ok ? '창 열림' : '창 없음', 'calls', c);
        await page.keyboard.press('Escape');
        await wait(900);
      }
    } else if (op === 'calls') {
      // 여러 시점에서 그리기 호출: 들어가는 곳, 구역마다 통로에서 동쪽·서쪽, 위에서
      const pts = [
        [[-30.4, 1.6, 0], [0, 1.4, 0]],
        [[-20, 1.6, 0], [-10, 1.4, 0]],
        [[-6, 1.6, 0], [4, 1.4, 0]],
        [[8, 1.6, 0], [18, 1.4, 0]],
        [[20, 1.6, 0], [30, 1.4, 0]],
        [[30, 1.6, 0], [-30, 1.4, 0]],
        [[0, 1.6, 0], [-30, 1.4, 0]],
        [[-31, 4.5, 9.5], [10, 0.5, -4]],
        [[31, 4.5, -9.5], [-10, 0.5, 4]]
      ];
      const out = [];
      for (const [p, t] of pts) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        out.push(await calls());
      }
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      out.push(await calls());
      console.log('CALLS', JSON.stringify(out), 'max', Math.max(...out.filter((x) => typeof x === 'number')));
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'click') {
      const [t, n] = nth(arg);
      await page.locator('.mk-exp button:visible', { hasText: t }).nth(n).click({ timeout: 8000 });
      await wait(400);
    } else if (op === 'xclick') {
      const [t, n] = nth(arg);
      const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const loc = page.locator('.mk-exp button:visible').filter({ hasText: new RegExp('^\\s*' + esc + '\\s*$') }).nth(n);
      await loc.scrollIntoViewIfNeeded();
      await loc.click({ timeout: 8000 });
      await wait(400);
    } else if (op === 'css') {
      const [t, n] = nth(arg);
      await page.locator(t).nth(n).click({ timeout: 8000 });
      await wait(350);
    } else if (op === 'mclick') {
      const [t, n] = nth(arg);
      const loc = page.locator(t).nth(n);
      await loc.scrollIntoViewIfNeeded();
      await loc.click({ timeout: 8000 });
      await wait(300);
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
    } else if (op === 'pick3') {
      // 3차원 접시를 화면 자리로 옮겨 실제 마우스로 누른다: pick3:good | bad | fix (물체 이름)
      const q = await page.evaluate((name) => {
        const kit = window.__cgkit;
        let hit = null;
        kit.root.traverse((o) => {
          if (hit || o.name !== name) return;
          for (let p = o; p; p = p.parent) if (!p.visible) return;
          hit = o;
        });
        if (!hit) return null;
        const w = kit.camera.position.clone();
        hit.getWorldPosition(w);
        w.project(kit.camera);
        const r = kit.renderer.domElement.getBoundingClientRect();
        const px = r.left + ((w.x + 1) / 2) * r.width;
        const py = r.top + ((1 - w.y) / 2) * r.height;
        return [Math.round(px), Math.round(py), document.elementFromPoint(px, py)?.tagName ?? ''];
      }, arg);
      if (!q) throw new Error('3D 물체 없음 ' + arg);
      await page.mouse.click(q[0], q[1]);
      await wait(700);
      console.log('PICK3', arg, q.join(','), '|', (await statusText()).slice(0, 160));
    } else if (op === 'type') {
      await page.keyboard.type(arg);
      await wait(300);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'walk') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'say') {
      console.log('SAY', arg, await statusText());
    } else if (op === 'door') {
      await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        window.__museum.place(d.x, d.z, d.yaw);
      }, arg);
      await wait(900);
      await page.keyboard.press('e');
      await wait(4500);
      console.log('HALL', JSON.stringify(await page.evaluate(() => window.__museum.state().hall)));
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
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
        return `${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
      });
      console.log('DUMP', d);
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'place') {
      const [x, z, yaw] = arg.split(',').map(Number);
      await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), [x, z, yaw]);
      await wait(900);
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1400));
    } else if (op === 'call') {
      const [fn, v] = arg.split('=');
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v])));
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
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(q % 2 === 0 ? 0 : 3).click();
        await wait(400);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'overlap') {
      console.log('OVER', JSON.stringify(await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return null;
        const r = ex.getBoundingClientRect();
        const bad = [...ex.querySelectorAll('*')].filter((e) => {
          const q = e.getBoundingClientRect();
          return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
        }).map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
        return { scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 10) };
      })));
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    }
  }
} catch (e) {
  console.log('ERROR', `[${globalThis.cmdNow}]`, e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/socc-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
