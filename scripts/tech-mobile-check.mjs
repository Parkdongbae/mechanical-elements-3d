// 이동 통신·위성관 검증 촬영(주인 몫 전시): node scripts/tech-mobile-check.mjs <장면> [크기] [밝기]
//  장면: st-<전시대 끝 이름>(예: st-geo-orbit, st-position, st-sat-why …: 연 직후 → 검증 훅 단계마다 한 장)
//        | walk(구역마다 눈높이) | top(위 시점) | calc(정지 궤도 도는 시간 검산만 출력)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/mobile-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
//  STEPS=a,b(환경 변수)로 훅 단계를 골라 찍을 수 있다. WAIT=ms 로 단계 뒤 기다림을 바꾼다(기본 2600).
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
await page.goto(BASE + '#/tech/comm/mobile', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'mobile' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1000);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/mobile-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const status = await page.evaluate(() => document.querySelector('.mo-status')?.textContent ?? '');
  console.log('shot', file, 'calls', info?.calls, status ? '| ' + status : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 8000 : 2500);
};

if (scene.startsWith('probe-')) {
  // probe-<전시대>-<단계>: 단계 하나를 부르고 2초마다 상태 글을 출력(그림 없음)
  const [, st, step] = scene.match(/^probe-(.+)-([^-]+)$/);
  const id = 'mobile-' + st;
  await openSt(id);
  await page.evaluate(([i, k]) => window.__mobile[i][k](), [id, step]);
  for (let n = 0; n < 6; n++) {
    await wait(2000);
    console.log(JSON.stringify(await page.evaluate(() => [window.__mobileGeo?.state(), [...document.querySelectorAll('.mo-status')].map((e) => e.textContent)])));
  }
} else if (scene === 'calc') {
  console.log(JSON.stringify(await page.evaluate(() => window.__mobileGeo && { periodGeo: window.__mobileGeo.periodGeo, periodGps: window.__mobileGeo.periodGps, sidereal: window.__mobileGeo.sidereal })));
} else if (scene.startsWith('st-')) {
  const id = 'mobile-' + scene.slice(3);
  await openSt(id);
  await wait(800);
  await shot(`${scene}-open`);
  let steps = (await page.evaluate((i) => (window.__mobile?.[i] ? Object.keys(window.__mobile[i]) : []), id)) ?? [];
  if (process.env.STEPS) steps = process.env.STEPS.split(',');
  for (const s of steps) {
    await page.evaluate(([i, k]) => window.__mobile[i][k](), [id, s]);
    await wait(Number(process.env.WAIT ?? 2600));
    await shot(`${scene}-${s}`);
  }
} else if (scene === 'walk') {
  const views = [
    ['A', [-24, 1.7, 0], [-16, 1.4, -2]],
    ['B', [-11, 1.7, 1], [-2, 1.6, -3]],
    ['B2', [-4, 1.7, 1.5], [4, 1.5, 3]],
    ['sky', [-8, 1.6, 0], [-1, 5.6, 0]],
    ['C', [9, 1.7, 0], [15, 1.3, 4]],
    ['D', [16, 1.7, 0], [24, 1.3, 0]]
  ];
  await page.evaluate(() => window.__museum.hud(false));
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await wait(1400);
    await shot(`walk-${n}`);
  }
} else if (scene === 'top') {
  await page.evaluate(() => window.__museum.hud(false));
  await page.evaluate(() => window.__museum.view([0, 44, 0.01], [0, 0, 0]));
  await wait(1800);
  await shot('top');
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
