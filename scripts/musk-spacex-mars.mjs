// 스페이스X 관 「화성 탐사 구상」 벽 촬영: node scripts/musk-spacex-mars.mjs [bright|dark|both] [크기] [시점이름,…]
//  시점은 아래 CAMS 표(이름 → 카메라 x,y,z,tx,ty,tz). open:<전시대> 는 그 전시대 체험(설명 카드) 열기.
//  그림: shots/musk/mars-<시점>-<모드>-<크기>.png, 그리기 호출(반사 포함 한 프레임)·본 장면 호출 수를 함께 찍는다.
// 다른 작업자의 저장으로 vite 가 페이지를 새로 고치지 않게 HMR 연결을 빈 모듈로 바꾼다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , modeArg = 'both', size = '1280x800', only = ''] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });

const CAMS = {
  // 서쪽 면(주인 구역에서 보는 칸막이 x 10.2)
  front: [-6, 4.2, -1.5, 10.3, 3.0, -1.5],
  oblN: [2, 2.6, 12, 10.3, 3.0, -8],
  oblS: [3, 2.6, -15, 10.3, 3.0, 6],
  s1: [5.4, 2.6, -14.55, 10.3, 2.75, -14.55],
  s2: [4.6, 2.6, -9.6, 10.3, 2.75, -9.6],
  gap: [5.0, 2.6, -4.8, 10.3, 2.9, -4.8],
  s3: [5.2, 2.6, -0.45, 10.3, 2.75, -0.45],
  s4: [6.2, 2.6, 3.35, 10.3, 2.75, 3.35],
  s5: [5.6, 2.6, 7.0, 10.3, 2.75, 7.0],
  s6: [5.6, 2.6, 10.95, 10.3, 2.75, 10.95],
  orbit: [7.9, 3.3, -10.75, 10.3, 3.35, -10.75],
  steps: [7.6, 1.6, -9.6, 10.3, 1.55, -9.6],
  fuel: [7.6, 2.8, -0.45, 10.3, 2.8, -0.45],
  // 동쪽 면(기록실 쪽)
  east: [19, 3.4, -1.5, 10.3, 3.0, -1.5],
  eastObl: [16, 2.4, 14, 10.3, 3.0, -6],
  // 걷는 눈높이
  walk: [-1, 1.7, 13, 10.3, 2.2, -2],
  hall: [-4, 20, 40, -4, 2, -4]
};

const modes = modeArg === 'both' ? ['bright', 'dark'] : [modeArg];
const names = only ? only.split(',') : Object.keys(CAMS);
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openPage(mode) {
  const touch = W < 700;
  const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(`[${mode}] ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${mode}] ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`[${mode}] HTTP ${r.status()} ${r.url()}`));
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
  await page.addInitScript((m) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', m);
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
  }, mode);
  await page.goto(BASE + '#/musk/spacex', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'spacex' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return page;
}

const E = (p, fn, a) => p.evaluate(fn, a);
for (const mode of modes) {
  const p = await openPage(mode);
  for (const n of names) {
    const file = `shots/musk/mars-${n.replace(':', '_')}-${mode}-${size}.png`;
    if (n.startsWith('open:') || n.startsWith('near:')) {
      const id = n.slice(5);
      await E(p, () => window.__musk.release());
      await E(p, () => window.__musk.hud(true));
      await E(p, (i) => window.__musk.goto(i), id);
      await p.waitForTimeout(700);
      if (n.startsWith('open:')) {
        await E(p, (i) => window.__musk.open(i), id);
        await p.waitForTimeout(Number(process.env.WAIT ?? 2200));
        console.log('camera', JSON.stringify(await E(p, () => { const c = window.__sxkit?.camera; return c ? [c.position.x, c.position.y, c.position.z].map((v) => +v.toFixed(2)) : null; })));
        if (process.env.PICK) {
          await E(p, (i) => document.querySelectorAll('.mk-exp-seg button')[i]?.click(), Number(process.env.PICK));
          await p.waitForTimeout(Number(process.env.WAIT ?? 1800));
          await p.screenshot({ path: file.replace('.png', '-pick' + process.env.PICK + '.png') });
        }
      }
      await p.screenshot({ path: file });
      const txt = await E(p, () => document.querySelector('.mk-exp, .mk-card, .mk-desc')?.innerText ?? '');
      console.log('shot', file, txt ? 'text: ' + txt.replace(/\n+/g, ' | ').slice(0, 900) : '');
      if (n.startsWith('open:')) {
        await E(p, () => window.__musk.close());
        await p.waitForTimeout(1200);
      }
      continue;
    }
    const v = CAMS[n];
    await E(p, (v) => {
      window.__musk.hud(false);
      window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
    await p.waitForTimeout(1300);
    await E(p, () => (window.__dc.max = 0));
    await p.waitForTimeout(800);
    const dc = await E(p, () => ({ last: window.__dc.last, max: window.__dc.max }));
    const info = await E(p, () => window.__musk.info());
    await p.screenshot({ path: file });
    console.log('shot', file, 'frame', JSON.stringify(dc), 'main', info.calls);
  }
  await p.close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'console errors: 0');
