// 전파관 촬영·검증(주인 몫 구역 A·B): node scripts/tech-radio-check.mjs <장면> [크기] [밝기]
//  장면: st-<전시대 id 끝>(예: st-hertz — 창 열기 → window.__radio[id] 의 단계를 차례로 부르며 촬영) | walk(구역마다 눈높이) | top(위에서)
// 그림은 shots/tech/radio-*.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'top', size = '1280x800', env = 'bright'] = process.argv.slice(2);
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
await page.goto(BASE + '#/tech/comm/radio', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'radio' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/radio-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const status = await page.evaluate(() => document.querySelector('.rd-status')?.textContent ?? '');
  console.log('shot', file, 'calls', info?.calls, status ? '| ' + status : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 7000 : 2200);
};
const seg = async (label) => {
  await page.locator('.mk-exp-seg button', { hasText: label }).first().click();
  await wait(400);
};
const btn = async (label) => {
  await page.locator('.mk-exp button', { hasText: label }).first().click();
  await wait(300);
};

if (scene.startsWith('st-')) {
  const id = 'radio-' + scene.slice(3);
  await openSt(id);
  await wait(800);
  await shot(`${scene}-open`);
  const steps = (await page.evaluate((i) => (window.__radio?.[i] ? Object.keys(window.__radio[i]) : []), id)) ?? [];
  for (const s of steps) {
    await page.evaluate(([i, k]) => window.__radio[i][k](), [id, s]);
    await wait(Number(process.env.STEP_WAIT ?? 1500));
    await shot(`${scene}-${s}`);
    await wait(1400);
  }
} else if (scene === 'walk') {
  const views = [
    ['A', [-28, 1.7, 0.5], [-19, 1.3, 2]],
    ['A2', [-17, 1.7, 0], [-23, 1.2, -6]],
    ['B', [-13, 1.7, 0.5], [-4, 1.3, 1]],
    ['B2', [-2, 1.7, 0], [-8, 1.2, 6]],
    ['C', [2, 1.7, 0], [11, 1.3, 0]],
    ['D', [17, 1.7, 0], [26, 1.3, 0]]
  ];
  await page.evaluate(() => window.__museum.hud(false));
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await wait(1200);
    await shot(`walk-${n}`);
  }
} else if (scene === 'calls') {
  // 주인 몫(방 + A + B) 그리기 횟수: 위에서 본 뒤 C·D 작업자가 더한 것을 숨기고 다시 센다(받침·바닥 빛·판 합본은 주인 쪽에 남음 — 어림값)
  await page.evaluate(() => window.__museum.hud(false));
  await page.evaluate(() => window.__museum.view([0, 46, 0.01], [0, 0, 0]));
  await wait(2500);
  const all = await page.evaluate(() => window.__museum.info().calls);
  const hidden = await page.evaluate(() => {
    const k = window.__radiokit;
    const mine = window.__radioMine;
    const off = k.root.children.filter((o) => !mine.has(o) && o.visible);
    off.forEach((o) => (o.visible = false));
    window.__radioOff = off;
    return off.length;
  });
  await wait(1200);
  const own = await page.evaluate(() => window.__museum.info().calls);
  console.log('calls all', all, '| hidden C/D objects', hidden, '| owner share', own);
  const rows = await page.evaluate(() => {
    const out = [];
    for (const o of window.__radiokit.root.children) {
      if (!o.visible) continue;
      let n = 0;
      o.traverseVisible((m) => {
        if (m.isMesh || m.isLine || m.isPoints || m.isSprite) n++;
      });
      if (n) out.push([n, o.name || o.type, Math.round(o.position.x * 10) / 10, Math.round(o.position.z * 10) / 10]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, 40);
  });
  const idx = await page.evaluate(() => window.__radiokit.root.children.map((o, i) => [i, o.visible]).filter((r) => r[1]).map((r) => r[0]));
  const diffs = [];
  for (const i of idx) {
    await page.evaluate((j) => (window.__radiokit.root.children[j].visible = false), i);
    await wait(250);
    const n = await page.evaluate(() => window.__museum.info().calls);
    await page.evaluate((j) => (window.__radiokit.root.children[j].visible = true), i);
    const o = await page.evaluate((j) => { const o = window.__radiokit.root.children[j]; return [o.name || o.type, Math.round(o.position.x * 10) / 10, Math.round(o.position.z * 10) / 10]; }, i);
    if (own - n > 0) diffs.push([own - n, ...o]);
  }
  await wait(250);
  diffs.sort((a, b) => b[0] - a[0]);
  for (const r of diffs) console.log(r.join('\t'));
} else if (scene === 'top') {
  await page.evaluate(() => window.__museum.hud(false));
  await page.evaluate(() => window.__museum.view([0, 46, 0.01], [0, 0, 0]));
  await wait(1500);
  await shot('top');
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
