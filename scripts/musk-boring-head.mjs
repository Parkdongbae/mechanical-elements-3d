// 보링 관 커터 헤드·벽 패널 근접 촬영(밝은/어두운 전시장): node scripts/musk-boring-head.mjs <태그> [bright|dark|both] [보기,…]
//  보기: hero-front hero-close hero-oblique hero-low dig-mini cut-front dig-exp vegas proof rule steps hyper why
//  그림: shots/musk/bhead-<태그>-<보기>-<모드>.png  — 커터 헤드는 도는 중 두 번(…-a, …-b) 찍는다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , tag = 'x', modeArg = 'both', only = ''] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

// 큰 커터 헤드: 바닥 [3.6, 1.2], 앞이 들어서는 자리 [0, 6.6] 쪽, 높이 2.3
const HX = 3.6, HZ = 1.2, HY = 2.3;
const yaw = Math.atan2(0 - HX, 6.6 - HZ);
const at = (d, side = 0, dy = 0) => {
  const a = yaw + side;
  return [HX + Math.sin(a) * d, HY + dy, HZ + Math.cos(a) * d, HX, HY, HZ];
};
const nz = -10 + 0.06;
const panel = (x, w, ratio, y = 2.7) => [x, y, nz + w * 0.9, x, y, nz];
const VIEWS = {
  'hero-front': { cam: at(5.2), spin: true },
  'hero-close': { cam: at(2.6, 0, 0.1), spin: true },
  'hero-oblique': { cam: at(3.2, 0.7, 0.6), spin: true },
  'hero-low': { cam: at(3.0, -0.45, -1.2), spin: true },
  'dig-mini': { cam: [8.6, 1.35, -5.0 + 1.6, 8.6, 0.95, -5.0], spin: true },
  'cut-front': { cam: [-1.5 + 2.2, 1.4, -3.6 + 2.2, -1.5, 1.0, -3.6], spin: true },
  'dig-exp': { open: 'dig', spin: true },
  vegas: { cam: panel(12.6, 3.8, 0.8) },
  proof: { cam: panel(-9.2, 3.6, 0.62) },
  rule: { cam: panel(5.4, 3.6, 0.62) },
  steps: { cam: panel(-1.5, 4.6, 0.5, 3.0) },
  hyper: { cam: [-17 + 0.06 + 3.2, 2.7, 2.0, -17, 2.7, 2.0] },
  why: { cam: [17 - 0.06 - 3.2, 2.7, 1.6, 17, 2.7, 1.6] }
};
if (process.env.CAMS) Object.assign(VIEWS, JSON.parse(process.env.CAMS));
const views = only ? only.split(',') : Object.keys(VIEWS);

async function openPage(mode) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(`[${mode}] ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${mode}] ${m.text()}`));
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
  await page.addInitScript((m) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', m);
    } catch {}
  }, mode);
  await page.goto(BASE + '#/musk/boring', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'boring' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return page;
}

const modes = modeArg === 'both' ? ['bright', 'dark'] : [modeArg];
for (const mode of modes) {
  const p = await openPage(mode);
  for (const v of views) {
    const s = VIEWS[v];
    if (!s) continue;
    if (s.open) {
      await p.evaluate((i) => window.__musk.goto(i), s.open);
      await p.waitForTimeout(500);
      await p.evaluate((i) => window.__musk.open(i), s.open);
      await p.waitForTimeout(2000);
      await p.evaluate(() => {
        const el = document.querySelectorAll('.mk-exp input[type=range]')[0];
        if (el) { el.value = '80'; el.dispatchEvent(new Event('input', { bubbles: true })); }
      });
      await p.waitForTimeout(1500);
      if (process.env.EXPCAM) {
        const c = process.env.EXPCAM.split(',').map(Number);
        await p.evaluate((c) => window.__musk.view([c[0], c[1], c[2]], [c[3], c[4], c[5]]), c);
        await p.waitForTimeout(500);
      }
    } else {
      await p.evaluate((c) => {
        window.__musk.hud(false);
        window.__musk.view([c[0], c[1], c[2]], [c[3], c[4], c[5]]);
      }, s.cam);
      await p.waitForTimeout(900);
    }
    const names = s.spin ? ['a', 'b'] : [''];
    for (const n of names) {
      const f = `shots/musk/bhead-${tag}-${v}${n ? '-' + n : ''}-${mode}.png`;
      await p.screenshot({ path: f });
      console.log('shot', f);
      if (n) await p.waitForTimeout(1300);
    }
    if (s.open) {
      await p.keyboard.press('Escape');
      await p.waitForTimeout(1500);
    }
  }
  const calls = await p.evaluate(() => window.__musk.state().calls);
  console.log(mode, 'calls(last frame)', calls);
  await p.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
