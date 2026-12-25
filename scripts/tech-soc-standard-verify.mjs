// 표준과 적정 기술의 관(soc/standard) 검증 촬영 — tech-machine-verify.mjs 를 본뜸. 실제 마우스·키보드로 체험을 눌러 본다.
//  node scripts/tech-soc-standard-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(체험 진입 시간) | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | mclick:<선택자>[@n]
//        | seg:<글> | range:<번째>=<값> | select:<번째>=<값> | fill:<번째>=<글>(입력 칸) | key:<글쇠> | type:<글> | wait:<ms> | shot:<이름> | dump | close
//        | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1 | tap:x,y | state | stations
//        | until:<글> | eng(★ 상태 window.__scVillage) | call:<함수>=<값> | fast:<배속> | untilEng:<ok|bad|글> | st:<전시대 id>(window.__scSt[id].state())
//        | door:<to> | quiz | body | overlap | calls(전시대마다 앞에 서서 그리기 호출) | eval:<식> | evalf:<파일>
//  HALL=standard(기본), MUSEUM=soc, HOOK=__scVillage(기본). 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark.
//  그림은 shots/tech/socs-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'standard';
const MUSEUM = process.env.MUSEUM ?? 'soc';
const HOOK = process.env.HOOK ?? '__scVillage';
const PREFIX = process.env.PREFIX ?? 'socs';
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
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/${PREFIX}-${name}-${tag}.png`;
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
      const loc = page.locator('.mk-exp button:visible', { hasText: t }).nth(n);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }), undefined, { timeout: 8000 });
      await wait(250);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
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
    } else if (op === 'select') {
      const [idx, v] = arg.split('=');
      await page.locator('.mk-exp select').nth(Number(idx)).selectOption(v);
      await wait(250);
    } else if (op === 'fill') {
      const k = arg.indexOf('=');
      const loc = page.locator('.mk-exp input:not([type=range]), .mk-exp textarea').nth(Number(arg.slice(0, k)));
      await loc.scrollIntoViewIfNeeded();
      await loc.click();
      await loc.fill('');
      await page.keyboard.type(arg.slice(k + 1));
      await wait(300);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'type') {
      await page.keyboard.type(arg);
      await wait(300);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'say') console.log('  ', arg, '|', (await statusText()).slice(0, 240));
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
      await page.evaluate(() => window.__museum.view([0, 40, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'tap') {
      const [x, y] = arg.split(',').map(Number);
      await page.mouse.click(x, y);
      await wait(500);
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1400));
    } else if (op === 'st') {
      console.log('ST', arg, JSON.stringify(await page.evaluate((id) => window.__scSt?.[id]?.state?.(), arg)).slice(0, 1400));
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
    } else if (op === 'calls') {
      // 전시대마다 그 앞에 서서(걷는 시점) 그리기 호출을 잰다 + 위에서 본 것
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      let max = 0;
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(1200);
        const c = (await page.evaluate(() => window.__museum.info()))?.calls ?? 0;
        max = Math.max(max, c);
        console.log('CALLS', id, c);
      }
      await page.evaluate(() => window.__museum.view([0, 40, 0.01], [0, 0, 0]));
      await wait(1500);
      const top = (await page.evaluate(() => window.__museum.info()))?.calls ?? 0;
      console.log('CALLS top', top, '| max', Math.max(max, top));
    } else if (op === 'sweep') {
      // 여러 시점의 그리기 호출(위·네 모서리·통로 양 끝·구역마다 북쪽/남쪽)
      const views = [['위', [0, 42, 0.01], [0, 0, 0]], ['서→동', [-24.6, 1.6, 0], [10, 1.4, 0]], ['동→서', [24.6, 1.6, 0], [-10, 1.4, 0]], ['서남', [-25, 5, 10.5], [12, 0, -5]], ['서북', [-25, 5, -10.5], [12, 0, 5]], ['동남', [25, 5, 10.5], [-12, 0, -5]], ['동북', [25, 5, -10.5], [-12, 0, 5]]];
      for (const x of [-17, -8, 0, 8, 15, 22]) views.push([`북${x}`, [x, 1.6, 2], [x, 1.2, -9]], [`남${x}`, [x, 1.6, -2], [x, 1.2, 9]]);
      const out = [];
      for (const [n, p, t] of views) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(700);
        out.push([n, await page.evaluate(() => window.__museum.info().calls)]);
      }
      console.log('SWEEP', env, '최대', Math.max(...out.map((o) => o[1])), out.map((o) => o.join('=')).join(' '));
    } else if (op === 'ask') {
      // 퀴즈: 정답 자리와 풀이까지 읽는다. ask:<1~4 여섯 숫자>(누를 자리)
      for (const a of arg) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(Number(a) - 1).click();
        await wait(400);
        const right = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent).findIndex((b) => b.classList.contains('is-right')) + 1);
        console.log('  누름', a, '정답', right, '|', (await page.evaluate(() => document.querySelector('[class*=quiz]')?.innerText ?? '')).replace(/\s+/g, ' ').slice(0, 330));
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
  await page.screenshot({ path: `shots/tech/${PREFIX}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
