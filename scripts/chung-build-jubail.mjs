// 건설관 「바다 건너 나르기」 체험을 끝까지 해 보며 단계마다 촬영: node scripts/chung-build-jubail.mjs [크기] [bright|dark] [demo|room]
//  demo 를 붙이면 「시범 보기」 단추만 눌러 끝까지 가는지 본다. room 이면 방 안 구역(전경·재킷 체험·나르기 받침)만 찍는다.
// 그림은 shots/chung/jubail-*.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const size = process.argv[2] ?? '1280x800';
const env = process.argv[3] ?? 'bright';
const demoMode = process.argv[4] === 'demo';
const roomMode = process.argv[4] === 'room';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/chung', { recursive: true });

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
  try {
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/chung/build', { waitUntil: 'load', timeout: 150000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 150000 });
await page.waitForTimeout(800);

const tag = `${W}x${H}-${env}${demoMode ? '-demo' : ''}`;
if (roomMode) {
  const sh = async (n) => { await page.screenshot({ path: `shots/chung/jubail-room-${n}-${W}x${H}-${env}.png` }); console.log('shot', n); };
  await page.evaluate(() => { window.__museum.view([1, 5.5, 4], [1, 1, -9]); window.__museum.hud(false); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__museum.frames(true));
  await page.waitForTimeout(1500);
  console.log('frames', JSON.stringify(await page.evaluate(() => window.__museum.frames(false))), 'calls', (await page.evaluate(() => window.__museum.info()))?.calls);
  await sh('wide');
  await page.evaluate(() => { window.__museum.release(); window.__museum.hud(true); window.__museum.goto('build-jacket-voyage'); });
  await page.waitForTimeout(1200);
  await sh('voyage-near');
  await page.evaluate(() => window.__museum.open('build-jacket'));
  await page.waitForTimeout(2500);
  await sh('jacket-open');
  await page.locator('.mk-exp input[type=range]').fill('80');
  await page.locator('.mk-exp input[type=range]').dispatchEvent('input');
  await page.click('.mk-exp .mk-btn >> nth=0');
  await page.waitForTimeout(1300);
  await sh('jacket-nobrace');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1200);
  await browser.close();
  console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
  process.exit(0);
}
const shot = async (name) => {
  const f = `shots/chung/jubail-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const st = () => page.evaluate(() => window.__jubail?.state());
const J = (fn, ...a) => page.evaluate(([fn, a]) => window.__jubail[fn](...a), [fn, a]);
const wait = (ms) => page.waitForTimeout(ms);
async function until(pred, ms = 30000, step = 250) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await st();
    if (s && pred(s)) return s;
    await wait(step);
  }
  const s = await st();
  console.log('TIMEOUT', JSON.stringify(s));
  return s;
}

await page.evaluate(() => window.__museum.goto('build-jacket-voyage'));
await wait(500);
await page.evaluate(() => window.__museum.open('build-jacket-voyage'));
await wait(2500);
console.log('open', JSON.stringify(await st()));
await shot('1-load-hang');

if (demoMode) {
  await page.click('.jb-demo-btn');
  const t0 = Date.now();
  let last = '';
  while (Date.now() - t0 < 150000) {
    const s = await st();
    const k = `${s.phase}/${s.load}/${s.sail}/${s.raise}`;
    if (k !== last) {
      console.log(((Date.now() - t0) / 1000).toFixed(1), k, 'trip', s.trip, 'piles', s.piles.join(','));
      last = k;
    }
    if (s.phase === 'raise' && s.raise === 'done') break;
    await wait(400);
  }
  await wait(1500);
  await shot('demo-done');
} else {
  // 치우치게 내려놓기 → 기울어 위험
  await J('drop');
  await until((s) => s.load === 'placed');
  await wait(2200);
  console.log('off-centre', JSON.stringify(await st()));
  await shot('2-load-bad');
  // 가운데로 옮기기(슬라이더) → 다시 내려놓기 → 묶기
  await page.locator('.mk-exp input[type=range] >> nth=0').fill('2');
  await page.locator('.mk-exp input[type=range] >> nth=0').dispatchEvent('input');
  await page.locator('.mk-exp input[type=range] >> nth=1').fill('0');
  await page.locator('.mk-exp input[type=range] >> nth=1').dispatchEvent('input');
  await until((s) => s.load === 'hang');
  await wait(1500);
  await page.click('.jb-drop');
  await until((s) => s.load === 'placed');
  await wait(2000);
  console.log('centred', JSON.stringify(await st()));
  await shot('3-load-ok');
  await page.click('.jb-lash');
  await wait(800);
  await shot('4-load-lashed');
  await page.click('.mk-exp .mk-btn-primary:not(.jb-demo-btn)');
  await wait(2500);
  await shot('5-sail-ready');
  await page.click('.jb-sail');
  await wait(9000);
  console.log('sailing', JSON.stringify(await st()));
  await shot('6-sail-mid');
  await page.click('.jb-fast');
  await until((s) => s.sail === 'arrived', 40000);
  await wait(1200);
  await shot('7-sail-arrived');
  await page.click('.jb-all');
  await until((s) => s.sail === 'done', 20000);
  await wait(1500);
  await shot('8-sail-done');
  await page.click('.jb-next');
  await wait(2500);
  await shot('9-raise-arrive');
  await until((s) => s.raise === 'ready', 12000);
  await page.click('.jb-r-lift');
  await until((s) => s.raise === 'lifted');
  await wait(800);
  await shot('10-raise-lifted');
  await page.click('.jb-r-upend');
  await wait(2500);
  await shot('11-raise-upending');
  await until((s) => s.raise === 'upended');
  await page.click('.jb-r-lower');
  await wait(3500);
  await shot('12-raise-lowering');
  await until((s) => s.raise === 'piles');
  await wait(1600);
  await shot('13-raise-piles');
  // 말뚝: 처음 몇 번은 리듬 고리를 직접 눌러 보고, 나머지는 「딱 맞게」
  for (let i = 0; i < 3; i++) {
    await page.click('.jb-ring', { force: true });
    await wait(500);
  }
  let guard = 0;
  while ((await st()).raise === 'piles' && guard++ < 60) {
    await J('perfect');
    await wait(420);
    if (guard === 6) await shot('14-raise-pile-2');
  }
  await until((s) => s.raise === 'pilesDone');
  await wait(1000);
  await shot('15-raise-piles-done');
  await page.click('.jb-r-deck');
  await until((s) => s.raise === 'done', 15000);
  await wait(1500);
  await shot('16-raise-done');
}
const info = await page.evaluate(() => window.__museum.info());
console.log('calls', info?.calls, 'tris', info?.triangles);
// 닫고 제자리로
await page.keyboard.press('Escape');
await wait(1500);
console.log('after close', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 200));
await shot('17-closed');
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
