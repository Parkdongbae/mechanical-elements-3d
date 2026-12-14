// 뉴럴링크·에너지 관 검증 촬영(검증 담당): node scripts/musk-nle-check.mjs <관> <단계> [단계...]
//  단계: size:390x844(새 페이지) | goto:<전시대> | open:<전시대>[:기다림ms] | close | cam:x,y,z,tx,ty,tz | release | hud:0|1
//        wait:<ms> | click:<단추 글자> | js:<식> | shot:<이름> | calls | text | key:<키> | hash:<주소 해시>
// 그림은 shots/musk/<관>v-<이름>-<크기>.png. 다른 작업자의 저장으로 페이지가 새로 읽히지 않게 HMR 을 막는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , hall = 'neuralink', ...steps] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openPage(size = '1280x800') {
  const [W, H] = size.split('x').map(Number);
  const touch = W < 700;
  const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('type','text/css');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  await page.addInitScript(() => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
    const dc = { n: 0, last: 0, max: 0 };
    window.__dc = dc;
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const f = C.prototype[k];
        if (!f) continue;
        C.prototype[k] = function (...a) {
          dc.n++;
          return f.apply(this, a);
        };
      }
    }
    const loop = () => {
      dc.last = dc.n;
      dc.max = Math.max(dc.max, dc.n);
      dc.n = 0;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto(BASE + '#/musk/' + hall, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 120000 });
  await page.waitForTimeout(1200);
  page.tag = size;
  return page;
}

let p = await openPage();
const E = (fn, a) => p.evaluate(fn, a);
for (const st of steps) {
  const i = st.indexOf(':');
  const k = i < 0 ? st : st.slice(0, i);
  const v = i < 0 ? '' : st.slice(i + 1);
  if (k === 'size') {
    await p.close();
    p = await openPage(v);
  } else if (k === 'goto') {
    await E((id) => window.__musk.goto(id), v);
    await p.waitForTimeout(900);
  } else if (k === 'open') {
    const [id, ms] = v.split(':');
    await E((id) => window.__musk.open(id), id);
    await p.waitForTimeout(Number(ms ?? 1800));
  } else if (k === 'close') {
    await E(() => window.__musk.close());
    await p.waitForTimeout(1300);
  } else if (k === 'cam') {
    const n = v.split(',').map(Number);
    await E((n) => window.__musk.view([n[0], n[1], n[2]], [n[3], n[4], n[5]]), n);
    await p.waitForTimeout(700);
  } else if (k === 'release') await E(() => window.__musk.release());
  else if (k === 'hud') await E((on) => window.__musk.hud(on), v !== '0');
  else if (k === 'wait') await p.waitForTimeout(Number(v));
  else if (k === 'click') {
    await p.getByRole('button', { name: v }).first().click();
    await p.waitForTimeout(400);
  } else if (k === 'fill') {
    const [idx, val] = v.split(':');
    await p.locator('.mk-exp input[type=range]').nth(Number(idx)).fill(val);
    await p.waitForTimeout(700);
  } else if (k === 'scroll') {
    await E((y) => {
      const b = document.querySelector('.mk-exp');
      const el = b && [b, ...b.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible');
      if (el) el.scrollTop = y;
    }, Number(v));
    await p.waitForTimeout(400);
  } else if (k === 'key') {
    await p.keyboard.press(v);
    await p.waitForTimeout(300);
  } else if (k === 'js') console.log('js', JSON.stringify(await E((c) => eval(c), v)));
  else if (k === 'hash') {
    await E((h) => (location.hash = h), v);
    await p.waitForTimeout(3000);
  } else if (k === 'shot') {
    const f = `shots/musk/${hall}v-${v}-${p.tag}.png`;
    await p.screenshot({ path: f });
    console.log('shot', f);
  } else if (k === 'calls') {
    await E(() => (window.__dc.max = 0));
    await p.waitForTimeout(1500);
    const dc = await E(() => ({ last: window.__dc.last, max: window.__dc.max }));
    const info = await E(() => window.__musk.info());
    const fr = await E(() => window.__musk.frames(true));
    console.log('drawcalls(with reflection)', JSON.stringify(dc), 'main', info.calls, 'tris', info.triangles, 'frames', JSON.stringify(fr));
  } else if (k === 'text') console.log('panel:', await E(() => document.querySelector('.mk-exp')?.innerText ?? ''));
  else if (k === 'state') console.log('state', JSON.stringify(await E(() => window.__musk.state())));
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
