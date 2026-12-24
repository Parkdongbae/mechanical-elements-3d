// 신호와 글의 관 구역 C·D 검증 촬영: node scripts/tech-signal-f-check.mjs [크기] [밝기] [장면]
//  장면: all(기본) | walk | model | play | limit | compare | quiz. 그림은 shots/tech/signal-f-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [size = '1280x800', env = 'bright', only = 'all'] = process.argv.slice(2);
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
await page.goto(BASE + '#/tech/comm/signal', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'signal' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/signal-f-${name}-${tag}.png`;
  for (let k = 0; k < 3; k++) {
    try {
      await page.screenshot({ path: file, timeout: 60000 });
      break;
    } catch (e) {
      await wait(2000);
    }
  }
  const status = await page.evaluate(() => document.querySelector('.sg-status')?.textContent ?? '');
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
  await wait(900);
};
const seg = async (label) => {
  await page.locator('.mk-exp-seg button', { hasText: label }).first().click();
  await wait(400);
};
const btn = async (label) => {
  await page.locator('.mk-exp button', { hasText: label }).first().click();
  await wait(300);
};
const setRange = async (idx, v) => {
  await page.evaluate(([i, val]) => {
    const el = document.querySelectorAll('.mk-exp input[type=range]')[i];
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, [idx, v]);
  await wait(150);
};
const want = (k) => only === 'all' || only === k;

if (want('walk')) {
  for (const [id, n] of [['signal-semaphore-model', 'm'], ['signal-semaphore-limit', 'l'], ['signal-compare', 'c'], ['signal-quiz', 'q'], ['signal-semaphore-play', 'p']]) {
    await page.evaluate((i) => window.__museum.goto(i), id);
    await wait(touch ? 6000 : 1500);
    await shot('walk-' + n);
  }
}
if (want('model')) {
  await openSt('signal-semaphore-model');
  await shot('model-open');
  await btn('막대 돌리기');
  await btn('팔 돌리기');
  await wait(1200);
  await shot('model-turn');
  await setRange(0, 100);
  await wait(1500);
  await shot('model-explode');
  await closeSt();
}
if (want('play')) {
  await openSt('signal-semaphore-play');
  await shot('play-open');
  // 실패 1: 다른 낱말(안녕) 고르고 소식 모양으로 보내기
  await page.locator('.mk-exp button', { hasText: '12 · 안녕' }).first().click();
  await setRange(1, 90);
  await setRange(2, 90);
  await btn('보내기');
  await wait(5200);
  await shot('play-fail-shape');
  // 실패 2: 망원경 흐림
  await page.locator('.mk-exp button', { hasText: '11 · 소식' }).first().click();
  await setRange(0, 0);
  await setRange(1, 90);
  await setRange(2, 90);
  await setRange(3, 10);
  await btn('보내기');
  await wait(1200);
  await shot('play-fail-blur');
  // 성공
  await setRange(3, 80);
  await btn('보내기');
  await wait(2400);
  await shot('play-mid');
  await wait(3200);
  await shot('play-ok');
  // 보통
  await seg('보통');
  await wait(600);
  await shot('play-normal');
  // 시범
  await btn('시범 보기');
  await wait(5000);
  await shot('play-demo');
  await wait(6000);
  await shot('play-demo-end');
  await closeSt();
}
if (want('limit')) {
  await openSt('signal-semaphore-limit');
  await shot('limit-open');
  await btn('보내기');
  await wait(3000);
  await shot('limit-mid');
  await wait(5000);
  await shot('limit-ok');
  // 틀리게 읽기
  await btn('틀리게 읽기');
  await btn('보내기');
  await wait(8500);
  await shot('limit-misread');
  // 보통: 안개
  await seg('보통');
  await page.evaluate(() => window.scrollTo(0, 0));
  await btn('틀리게 읽기');
  await page.locator('.mk-exp-seg button', { hasText: '안개' }).first().click();
  await wait(500);
  await btn('보내기');
  await wait(6000);
  await shot('limit-fog');
  await page.locator('.mk-exp button', { hasText: '탑 3' }).first().click();
  await wait(400);
  await shot('limit-ask-wrong');
  await page.locator('.mk-exp button', { hasText: '탑 7' }).first().click();
  await wait(400);
  await shot('limit-ask-right');
  // 밤
  await page.locator('.mk-exp-seg button', { hasText: '맑음' }).first().click();
  await page.locator('.mk-exp-seg button', { hasText: '밤' }).first().click();
  await wait(500);
  await btn('보내기');
  await wait(4500);
  await shot('limit-night');
  await btn('시범 보기');
  await wait(3000);
  await shot('limit-demo');
  await closeSt();
}
if (want('compare')) {
  await openSt('signal-compare');
  await shot('compare-open');
  const card = (n) => page.locator('.mk-exp button', { hasText: new RegExp('^' + n + '\\.') }).first().click();
  const meth = (m) => page.locator('.mk-exp button b', { hasText: m }).first().click();
  await card(1);
  await meth('봉수');
  await wait(400);
  await shot('compare-fail');
  await meth('파발');
  await wait(1800);
  await shot('compare-ok1');
  await card(2);
  await meth('완목 신호탑');
  await wait(400);
  await shot('compare-fail-night');
  await meth('봉수');
  await wait(1500);
  await card(3);
  await meth('비둘기');
  await wait(1500);
  await card(4);
  await meth('완목 신호탑');
  await wait(2800);
  await shot('compare-ok-all');
  await seg('보통');
  await btn('시범 보기');
  await wait(5000);
  await shot('compare-demo');
  await closeSt();
}
if (want('quiz')) {
  await openSt('signal-quiz');
  await wait(800);
  await shot('quiz-open');
  const ans = [1, 3, 0, 2, 3, 1];
  for (let q = 0; q < 6; q++) {
    const k = q === 0 ? 0 : ans[q];
    await page.locator('.mk-q-choices button').nth(k).click();
    await wait(300);
    if (q === 0) await shot('quiz-wrong');
    if (q === 5) await shot('quiz-last');
    await page.locator('.mk-q-explain button').click();
    await wait(300);
  }
  await shot('quiz-result');
}
console.log('console errors', errors.length);
errors.slice(0, 8).forEach((e) => console.log(' !', e.slice(0, 200)));
await browser.close();
