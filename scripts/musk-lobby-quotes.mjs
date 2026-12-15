// 로비 「머스크 사업 연표」 촬영: 사건 카드 14장 + 머스크가 한 말 10장 + 벽 패널 전경.
//   MUSK_ENV=bright|dark node scripts/musk-lobby-quotes.mjs [크기]
//   예) MUSK_ENV=dark node scripts/musk-lobby-quotes.mjs 1280x800
//       MUSK_ENV=bright node scripts/musk-lobby-quotes.mjs 390x844
// 그림: shots/musk/lq-<모드>-<크기>-ev<번호>[-end].png, -q<번호>.png, -wall*.png
// 칸이 스크롤되면 맨 아래까지 내린 그림(-end)도 찍는다. 글이 칸 밖으로 넘치는지(가로) 함께 검사한다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const ENV = process.env.MUSK_ENV === 'dark' ? 'dark' : 'bright';
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const touch = W < 600;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
// HMR 막기(촬영 중 다른 파일이 바뀌어도 새로 불러오지 않게)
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
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
await page.addInitScript((env) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.theme = 'dark';
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', env);
  } catch {}
}, ENV);
await page.goto(BASE + '#/musk', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'lobby' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(1200);
const tag = `lq-${ENV}-${W}x${H}`;
const info = () => page.evaluate(() => window.__musk.info());
console.log('lobby follow calls', (await info()).calls);
await page.screenshot({ path: `shots/musk/${tag}-follow.png` });

// 넘침 검사: 조작 칸 안 글이 가로로 잘리는지, 칸이 세로로 스크롤되는지
const check = () =>
  page.evaluate(() => {
    const body = document.querySelector('.mk-exp-body');
    if (!body) return { err: 'no panel' };
    const br = body.getBoundingClientRect();
    const bad = [];
    for (const e of body.querySelectorAll('.mk-tl-pane:not([hidden]) *')) {
      if (!(e instanceof HTMLElement) || !e.offsetParent) continue;
      const r = e.getBoundingClientRect();
      if (r.right > br.right + 1 || r.left < br.left - 1) bad.push(e.className || e.tagName);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') bad.push('scrollX:' + (e.className || e.tagName));
    }
    return { scroll: body.scrollHeight - body.clientHeight, bad: [...new Set(bad)] };
  });

await page.evaluate(() => window.__musk.open('timeline'));
await page.waitForTimeout(1600);
const n = await page.evaluate(() => Number(document.querySelector('.mk-tl-range input, input.mk-tl-range, .mk-tl input[type=range]').max) + 1);
for (let i = 0; i < n; i++) {
  await page.evaluate((v) => {
    const r = document.querySelector('.mk-tl input[type=range]');
    r.value = String(v);
    r.dispatchEvent(new Event('input', { bubbles: true }));
  }, i);
  await page.waitForTimeout(i === 0 ? 1200 : 950);
  const c = await check();
  const nn = String(i + 1).padStart(2, '0');
  await page.screenshot({ path: `shots/musk/${tag}-ev${nn}.png` });
  if (c.scroll > 0) {
    await page.evaluate(() => (document.querySelector('.mk-exp-body').scrollTop = 99999));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `shots/musk/${tag}-ev${nn}-end.png` });
  }
  console.log(`ev${nn}`, JSON.stringify(c));
}
// 명언 탭
await page.click('.mk-tl-tabs button:nth-child(2)');
await page.waitForTimeout(1300);
const qn = await page.evaluate(() => document.querySelectorAll('.mk-q-dots button').length);
for (let i = 0; i < qn; i++) {
  await page.evaluate((k) => document.querySelectorAll('.mk-q-dots button')[k].click(), i);
  await page.waitForTimeout(1300);
  const c = await check();
  const nn = String(i + 1).padStart(2, '0');
  await page.screenshot({ path: `shots/musk/${tag}-q${nn}.png` });
  if (c.scroll > 0) {
    await page.evaluate(() => (document.querySelector('.mk-exp-body').scrollTop = 99999));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `shots/musk/${tag}-q${nn}-end.png` });
  }
  console.log(`q${nn}`, JSON.stringify(c), 'calls', (await info()).calls);
}
// 꼬리표로 사건 카드 가기(3번째 말 → 2008 팰컨 1)
await page.evaluate(() => document.querySelectorAll('.mk-q-dots button')[2].click());
await page.waitForTimeout(600);
await page.click('.mk-q-ev');
await page.waitForTimeout(1000);
console.log('tag → event:', await page.evaluate(() => document.querySelector('.mk-tl-card strong').textContent + ' ' + document.querySelector('.mk-tl-card b').textContent));
// 한 줄 인용 → 명언 탭
await page.click('.mk-tl-qref');
await page.waitForTimeout(800);
console.log('qref → quote:', await page.evaluate(() => document.querySelector('.mk-q-no').textContent));
await page.screenshot({ path: `shots/musk/${tag}-link.png` });
await page.evaluate(() => window.__musk.close());
await page.waitForTimeout(1200);
// 벽 패널 전경(HUD 숨김)
await page.evaluate(() => window.__musk.hud(false));
const views = [
  ['wall-a', [0, 2.2, 6], [0, 3.4, -16]],
  ['wall-b', [0, 2.0, -4], [0, 3.4, 16]],
  ['wall-c', [3, 1.8, 3], [15, 3.4, 6]]
];
for (const [name, pos, target] of views) {
  await page.evaluate(([p, t]) => window.__musk.view(p, t), [pos, target]);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/musk/${tag}-${name}.png` });
  console.log(name, 'calls', (await info()).calls);
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
