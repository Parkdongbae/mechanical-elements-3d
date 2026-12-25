// 기술과 사회 박물관 기술이란 관(meaning) 검증 촬영 — scripts/tech-machine-verify.mjs 를 본뜸. 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-soc-meaning-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(진입 시간) | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | mclick:<선택자>[@n] | seg:<글>
//        | range:<번째>=<값> | type:<글> | key:<글쇠> | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | view:x,y,z>x,y,z | top
//        | hud:0|1 | eng(체험 상태 window[HOOK]) | call:<함수>=<값> | untilEng:<ok|bad|글> | door:<to> | quiz | stations | state | sweep(여러 시점 그리기 호출)
//        | openall(모든 전시대를 차례로 열고 닫기) | eval:<식>
//  HALL=meaning(기본) | lobby, MUSEUM=soc, HOOK=__socMeaning(기본) | __mnA | __mnB | __mnC
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/socm-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'meaning';
const MUSEUM = process.env.MUSEUM ?? 'soc';
const HOOK = process.env.HOOK ?? '__socMeaning';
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
await page.goto(BASE + (process.env.QS ?? '') + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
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
const calls = async () => (await page.evaluate(() => window.__museum.info()))?.calls;
const shot = async (name) => {
  const file = `shots/tech/socm-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', await calls(), '|', (await statusText()).slice(0, 220));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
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
        return { panelAt: Math.round(panelAt), worstFrame: Math.round(worst), worstAt: Math.round(worstAt) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r), 'calls', await calls());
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
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(250);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await wait(400);
    } else if (op === 'css') {
      const [t, n] = nth(arg);
      await page.locator(t).nth(n).click({ timeout: 8000 });
      await wait(350);
    } else if (op === 'mclick') {
      const [t, n] = nth(arg);
      const ok = await page.evaluate(([q, k]) => {
        const e = document.querySelectorAll(q)[k];
        if (!e) return false;
        e.scrollIntoView({ block: 'center' });
        return true;
      }, [t, n]);
      if (!ok) throw new Error('없음 ' + arg);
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
        if (Number(await r.inputValue()) >= Number(v)) break;
        await page.keyboard.press('ArrowRight');
      }
      await wait(400);
    } else if (op === 'type') {
      await page.keyboard.type(arg);
      await wait(300);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'dump') {
      const d = await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return 'no panel';
        const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.textContent.trim().slice(0, 30)}${b.disabled ? ' (x)' : ''}]`);
        const off = [...ex.querySelectorAll('button')].filter((b) => {
          const q = b.getBoundingClientRect();
          return b.offsetParent && (q.right > innerWidth + 1 || q.left < -1);
        }).length;
        return `화면 밖 단추 ${off}\n${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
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
      await page.evaluate(() => window.__museum.view([0, 34, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1400));
    } else if (op === 'call') {
      const j = arg.indexOf('=');
      const fn = j < 0 ? arg : arg.slice(0, j);
      const v = j < 0 ? undefined : arg.slice(j + 1);
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v])));
      await wait(300);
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
      console.log('HALL', JSON.stringify(await page.evaluate(() => window.__museum.state().hall)));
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
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 800));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    } else if (op === 'pick3') {
      // 3차원 물체를 화면 자리로 옮겨 실제 마우스로 누른다: pick3:card=s-bolt | basket=sci | bin=make (userData 의 이름=값)
      const [k, v] = arg.split('=');
      const q = await page.evaluate(([key, val]) => {
        const kit = window.__mnkit;
        let hit = null;
        kit.root.traverse((o) => {
          if (hit || o.userData?.[key] !== val) return;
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
      }, [k, v]);
      if (!q) throw new Error('3D 물체 없음 ' + arg);
      await page.mouse.click(q[0], q[1]);
      await wait(900);
      console.log('PICK3', arg, q.join(','), '|', (await statusText()).slice(0, 160));
    } else if (op === 'walk') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(500);
    } else if (op === 'say') {
      console.log('SAY', arg, await statusText());
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    } else if (op === 'sweep') {
      // 여러 시점에서 그리기 호출(위·들어가는 곳·구역마다 눈높이 양쪽)
      const views = [
        ['top', [0, 34, 0.01], [0, 0, 0]],
        ['entry', [-18.4, 1.6, 0], [10, 1.4, 0]],
        ['east', [18.4, 1.6, 0], [-10, 1.4, 0]],
        ['A-n', [-10, 1.6, 1.5], [-10, 1.0, -8]],
        ['A-s', [-10, 1.6, -1.5], [-10, 1.0, 8]],
        ['B-n', [1, 1.6, 1.5], [1, 1.0, -8]],
        ['B-s', [1, 1.6, -1.5], [1, 1.0, 8]],
        ['C-n', [12, 1.6, 1.5], [12, 1.0, -8]],
        ['C-s', [12, 1.6, -1.5], [12, 1.0, 8]],
        ['high', [-19, 6, 10], [8, 0, -4]]
      ];
      let max = 0;
      const out = [];
      for (const [n, p, t] of views) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(900);
        const k = await calls();
        max = Math.max(max, k);
        out.push(`${n}=${k}`);
      }
      console.log('SWEEP', out.join(' '), '| 최대', max);
    } else if (op === 'openall') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1800);
        const has = await page.evaluate(() => !!document.querySelector('.mk-exp') || !!document.querySelector('.mk-quiz, .mk-modal'));
        console.log('OPEN', id, has ? '창 뜸' : '창 없음', 'calls', await calls());
        await page.keyboard.press('Escape');
        await wait(900);
      }
    }
  }
} catch (e) {
  console.log('ERROR', `[${globalThis.cmdNow}]`, e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/socm-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
