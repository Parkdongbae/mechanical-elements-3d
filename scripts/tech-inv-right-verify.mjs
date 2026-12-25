// 발명 박물관 지식재산의 관(right) 검증 촬영 — scripts/tech-machine-verify.mjs 를 본떴다. 실제 마우스·키보드로 체험을 눌러 보고, 그리기 호출·콘솔 오류를 잰다.
//  node scripts/tech-inv-right-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(체험 진입 시간) | click:<단추 글>[@n] | xclick:<꼭 같은 글>[@n] | css:<선택자>[@n] | seg:<글> | key:<글쇠> | type:<글>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | view:x,y,z>x,y,z | top | hud:0|1 | tap:x,y
//        | state | stations | eng(체험 상태 window.__invRight.state()) | call:<함수>=<값> | fast:<배속> | untilEng:<ok|bad|글>
//        | door:<to> | quiz | body | overlap | calls(지금 그리기 호출) | sweep(전시대마다 앞에 서서 그리기 호출 최대) | all(전시대 열고 닫기 모두)
//        | quiz:314242(고를 답 차례) | gaps(60 ms 넘게 멈춘 프레임) | mclick:<선택자>[@n](실제 마우스) | say(안내 글) | pick:x,y,z(3D 자리 누르기) | walk:<글쇠>=<ms>
//  NOWAIT=1 이면 관이 열리자마자 시작한다(진입 멈춤 재기).
//  HALL=right(기본), MUSEUM=inv(기본), 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/invr-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'right';
const MUSEUM = process.env.MUSEUM ?? 'inv';
const HOOK = '__invRight';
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
// 프레임 사이가 60 ms 넘게 벌어진 때를 모두 적는다(gaps 명령). 막(.mk-fade)이 덮여 있던 때는 「막」으로 표시, 그림 프로그램·텍스처 수도 함께
await page.addInitScript(() => {
  const gaps = (window.__gaps = []);
  let last = performance.now();
  let was = '';
  const tick = () => {
    const now = performance.now();
    const cover = !window.__museum || !window.__museum.state().ready || document.querySelector('.mk-fade.is-on') ? '막' : '';
    const i = window.__irkit?.renderer?.info;
    if (was !== cover) gaps.push([Math.round(now), cover ? '막 덮임' : '막 걷힘']);
    if (now - last > 60) gaps.push([Math.round(last), Math.round(now - last), was || cover, `프로그램 ${i?.programs?.length ?? '-'} 그림 ${i?.memory?.textures ?? '-'}`]);
    was = cover;
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 120000 });
if (!process.env.NOWAIT) await page.waitForTimeout(800);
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
  const file = `shots/tech/invr-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', await calls(), '|', (await statusText()).slice(0, 220));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};
const IDS = ['right-what', 'right-types', 'right-copy', 'right-star', 'right-period', 'right-need', 'right-find', 'right-day', 'right-respect', 'right-quiz'];

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 6000 : 2500);
    } else if (op === 'gaps') {
      // 관을 연 뒤 지금까지 60 ms 넘게 멈춘 때(자료를 비운다)
      console.log('GAPS', JSON.stringify(await page.evaluate(() => window.__gaps.splice(0))));
    } else if (op === 'mclick') {
      // 선택자 n번째를 보이게 굴린 뒤 그 가운데를 실제 마우스로 누른다
      const [t, n] = nth(arg);
      const loc = page.locator(t).nth(n);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(150);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await wait(300);
    } else if (op === 'say') console.log('SAY', await statusText());
    else if (op === 'pick') {
      // 3차원 자리를 화면으로 옮겨 실제 마우스로 누른다: pick:x,y,z (바깥 좌표)
      const q = await page.evaluate(([x, y, z]) => {
        const k = window.__irkit;
        const v = k.camera.position.clone().set(x, y, z).project(k.camera);
        const r = k.renderer.domElement.getBoundingClientRect();
        return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
      }, arg.split(',').map(Number));
      await page.mouse.click(q[0], q[1]);
      await wait(400);
      console.log('PICK', arg, q.map(Math.round).join(','), await statusText());
    } else if (op === 'walk') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(500);
    } else if (op === 'openT') {
      if (!process.env.NOWAIT) {
        await page.evaluate((id) => window.__museum.goto(id), arg);
        await wait(1500);
      }
      const r = await page.evaluate(async (id) => {
        window.__museum.frames?.(true);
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
        return { tOpen: Math.round(tOpen), panelAt: Math.round(panelAt), worstFrame: Math.round(worst), worstAt: Math.round(worstAt) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r));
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
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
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
        return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}\n${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1800)}`;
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
    } else if (op === 'tap') {
      const [x, y] = arg.split(',').map(Number);
      await page.mouse.click(x, y);
      await wait(500);
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1600));
    } else if (op === 'call') {
      const [fn, v] = arg.split('=');
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v])));
      await wait(300);
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window.__invRight) window.__invRight.fast = v;
      }, Number(arg));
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
      const t0 = Date.now();
      await page.keyboard.press('e');
      await page.waitForFunction((h) => window.__museum?.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), arg, { timeout: 60000 }).catch(() => console.log('문이 60초 안에 열리지 않음'));
      await wait(700);
      console.log('HALL', Date.now() - t0, 'ms',JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(arg ? Number(arg[q]) - 1 : q % 2 === 0 ? 0 : 3).click();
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
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 800));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    } else if (op === 'calls') {
      console.log('CALLS', await calls());
    } else if (op === 'sweep') {
      // 전시대마다 앞에 서서(눈높이) 그리기 호출, 위에서 본 것, 들어가는 곳
      let max = 0;
      const out = [];
      for (const id of IDS) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(1100);
        const n = await calls();
        max = Math.max(max, n);
        out.push(`${id}:${n}`);
      }
      await page.evaluate(() => window.__museum.view([0, 34, 0.01], [0, 0, 0]));
      await wait(1400);
      const top = await calls();
      await page.evaluate(() => window.__museum.view([-18.5, 1.6, 0], [10, 1.4, 0]));
      await wait(1300);
      const entry = await calls();
      max = Math.max(max, top, entry);
      console.log('SWEEP', out.join(' '), `top:${top} entry:${entry}`, 'MAX', max);
    } else if (op === 'all') {
      // 모든 전시대를 열고 닫는다(퀴즈는 창이 뜨는지만)
      for (const id of IDS) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(700);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1800);
        const r = await page.evaluate(() => ({ exp: !!document.querySelector('.mk-exp'), modal: !!document.querySelector('.mk-modal, .mk-quiz'), title: (document.querySelector('.mk-exp h2, .mk-exp .mk-exp-title')?.textContent || '').slice(0, 40) }));
        console.log('OPEN', id, JSON.stringify(r), 'calls', await calls(), 'errors', errors.length);
        await page.keyboard.press('Escape');
        await wait(900);
      }
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/invr-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
