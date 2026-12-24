// 컴퓨터·인터넷관(net) 첫째·셋째 구역 검증 촬영: node scripts/tech-net-bw-check.mjs <장면> [크기] [밝기]
//  장면: smoke(관 열고 전시대 여덟 곳 모두 열었다 닫기 — 콘솔 오류·그리기 호출 수) | binary | sampling | parity | korea | web | fiber | submarine | quiz
//        | walk(구역마다 눈높이) | top(위 시점)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/net-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'smoke', size = '1280x800', env = 'bright'] = process.argv.slice(2);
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
await page.goto(BASE + '#/tech/comm/net', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'net' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/net-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const status = await page.evaluate(() => document.querySelector('.net-status')?.textContent ?? '');
  console.log('shot', file, 'calls', info?.calls, status ? '| ' + status : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 7000 : 2200);
};
const closeSt = async () => {
  await page.keyboard.press('Escape');
  await wait(600);
};
const seg = async (label) => {
  await page.locator('.mk-exp-seg button', { hasText: label }).first().click();
  await wait(400);
};
const btn = async (label, nth = 0) => {
  await page.locator('.mk-exp button', { hasText: label }).nth(nth).click();
  await wait(350);
};
const slide = async (nth, v) => {
  await page.locator('.mk-exp input[type=range]').nth(nth).evaluate((el, val) => {
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
  await wait(350);
};

const IDS = ['net-binary', 'net-sampling', 'net-parity', 'net-korea', 'net-web', 'net-fiber', 'net-submarine'];

if (scene === 'smoke') {
  const i0 = await page.evaluate(() => window.__museum.info());
  console.log('hall calls', i0?.calls);
  for (const id of IDS) {
    await openSt(id);
    await shot(`open-${id}`);
    await closeSt();
  }
} else if (scene === 'fiber') {
  await openSt('net-fiber');
  await shot('fiber-open');
  await btn('빛 쏘기');
  await wait(3500);
  await shot('fiber-fail-leak');
  await slide(0, 70);
  await btn('빛 쏘기');
  await wait(3500);
  await shot('fiber-success');
  await seg('보통');
  await slide(1, 100);
  await slide(2, 190);
  await btn('빛 쏘기');
  await wait(3500);
  await shot('fiber-fail-index');
  await btn('시범 보기');
  await wait(8000);
  await shot('fiber-demo');
} else if (scene === 'binary') {
  await openSt('net-binary');
  await shot('binary-open');
  await btn('확인하기');
  await wait(500);
  await shot('binary-fail');
  await page.locator('input[type=number], .mk-exp input:not([type=range])').first().fill('65');
  await btn('켜기');
  await wait(300);
  await btn('확인하기');
  await wait(600);
  await shot('binary-success');
  await seg('보통');
  await wait(400);
  await shot('binary-normal');
} else if (scene === 'quiz') {
  await openSt('net-quiz');
  await shot('quiz-open');
} else if (scene === 'one') {
  await openSt(process.env.ST);
  await shot('one-' + process.env.ST);
} else if (scene === 'near') {
  for (const id of ['net-binary','net-parity','net-korea','net-submarine','net-quiz']) {
    await page.evaluate((i) => window.__museum.goto(i), id);
    await wait(1200);
    await shot('near-' + id);
  }
} else if (scene === 'walk') {
  await shot('walk-start');
} else if (scene === 'top') {
  await page.evaluate(() => window.__museum.view?.('top'));
  await shot('top');
}
console.log('콘솔 오류', errors.length ? '\n' + [...new Set(errors)].slice(0, 20).join('\n') : '없음');
await browser.close();
