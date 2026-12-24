// 신호와 글의 관 구역 C·D 검증 촬영: node scripts/tech-signal-pf-check.mjs [크기] [밝기] [장면]
//  장면: all(기본) | walk | model | play | limit | compare | quiz. 그림은 shots/tech/signal-pf-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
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
  const file = `shots/tech/signal-pf-${name}-${tag}.png`;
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
const hold = async (label, ms) => {
  const b = page.locator('.mk-exp button', { hasText: label }).first();
  await b.scrollIntoViewIfNeeded();
  const box = await b.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await wait(ms);
  await page.mouse.up();
  await wait(300);
};
const pc = async (re) => {
  await page.locator('.mk-exp button', { hasText: re }).first().click();
  await wait(500);
};
const stt = () => page.evaluate(() => document.querySelector('.sg-status')?.textContent ?? '');

if (want('walk')) {
  for (const [id, n] of [['signal-type-wax', 'w'], ['signal-type-press', 'p'], ['signal-type-compare', 'c'], ['signal-news', 'n']]) {
    await page.evaluate((i) => window.__museum.goto(i), id);
    await wait(touch ? 6000 : 1500);
    await shot('walk-' + n);
  }
}
if (want('wax')) {
  await openSt('signal-type-wax');
  await shot('wax-open');
  await pc('빈자리에 쇳물을'); // 일찍 붓기
  await shot('wax-fail-pour');
  await pc('가마에서 데워');
  await shot('wax-fail-dry');
  const steps = ['거꾸로 쓴 글자 종이를', '밀랍 글자를 밀랍 줄기에', '흙과 모래로 감싸', '가마에서 데워', '빈자리에 쇳물을', '굳으면 흙을 깨고'];
  for (let i = 0; i < 6; i++) {
    await pc(steps[i]);
    if (i === 2) await shot('wax-step3');
    if (i === 4) await shot('wax-step5');
  }
  await wait(600);
  await shot('wax-ok');
  await btn('처음부터');
  await setRange(0, 100);
  await wait(1500);
  await shot('wax-explode');
  await setRange(0, 0);
  await seg('보통');
  await wait(500);
  await shot('wax-normal');
  await btn('시범 보기');
  await wait(6000);
  await shot('wax-demo');
  await wait(6000);
  await shot('wax-demo-end');
  await closeSt();
}
if (want('press')) {
  await openSt('signal-type-press');
  await shot('press-open');
  // 쉬움 성공
  await pc(/^소/);
  await pc(/^식/);
  await wait(800);
  await shot('press-easy-placed');
  await btn('판 고정하기');
  await btn('먹 바르기');
  await wait(900);
  await shot('press-inking');
  await wait(1200);
  await btn('한지 올리기');
  await wait(1200);
  await hold('문지르기', 1200);
  await shot('press-rub-part');
  await hold('문지르기', 2200);
  await shot('press-rub-full');
  await btn('한지 떼어 보기');
  await wait(1500);
  await shot('press-ok');
  console.log('ok-msg', await stt());
  await btn('풀어서 닦기');
  await wait(900);
  await shot('press-wiped');
  // 새 원고(활자)
  await pc(/^활/);
  await pc(/^자/);
  await btn('판 고정하기');
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1200);
  await hold('문지르기', 6000);
  await btn('한지 떼어 보기');
  await wait(1500);
  await shot('press-ok-again');
  console.log('again-msg', await stt());
  await btn('풀어서 닦기');
  // 먹을 안 바름
  await pc(/^활/);
  await pc(/^자/);
  await btn('판 고정하기');
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 3000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-fail-noink');
  console.log('noink-msg', await stt());
  await btn('풀어서 닦기');
  // 문지르기 부족(쉬움)
  await pc(/^소/);
  await pc(/^식/);
  await btn('판 고정하기');
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 1000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-fail-rub');
  console.log('rub-msg', await stt());
  await btn('풀어서 닦기');
  // 보통
  await seg('보통');
  await wait(800);
  await shot('press-normal');
  // 바로 새긴 활자
  await pc(/소 \(바로 새김\)/);
  await pc(/식 \(거꾸로 새김\)/);
  await btn('판 고정하기');
  await page.locator('.mk-exp-seg button', { hasText: '기름 그을음 먹' }).first().click();
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 6000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-fail-mirror');
  console.log('mirror-msg', await stt());
  await btn('풀어서 닦기');
  // 보통 먹
  await pc(/소 \(거꾸로 새김\)/);
  await pc(/식 \(거꾸로 새김\)/);
  await btn('판 고정하기');
  await page.locator('.mk-exp-seg button', { hasText: '보통 먹' }).first().click();
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 6000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-fail-ink');
  console.log('ink-msg', await stt());
  await btn('풀어서 닦기');
  // 순서 틀림(왼쪽 칸부터)
  await pc(/소 \(거꾸로 새김\)/);
  await pc(/식 \(거꾸로 새김\)/);
  await btn('판 고정하기');
  await page.locator('.mk-exp-seg button', { hasText: '기름 그을음 먹' }).first().click();
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 6000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-fail-order');
  console.log('order-msg', await stt());
  await btn('풀어서 닦기');
  // 보통 성공(오른쪽 칸부터)
  await page.locator('.mk-exp-seg button', { hasText: '오른쪽 칸' }).first().click();
  await pc(/소 \(거꾸로 새김\)/);
  await pc(/식 \(거꾸로 새김\)/);
  await btn('판 고정하기');
  await page.locator('.mk-exp-seg button', { hasText: '기름 그을음 먹' }).first().click();
  await btn('먹 바르기');
  await wait(2200);
  await btn('한지 올리기');
  await wait(1000);
  await hold('문지르기', 6000);
  await btn('한지 떼어 보기');
  await wait(1200);
  await shot('press-normal-ok');
  console.log('normal-ok-msg', await stt());
  await btn('풀어서 닦기');
  await btn('시범 보기');
  await wait(9000);
  await shot('press-demo');
  await wait(7000);
  await shot('press-demo-end');
  await closeSt();
}
if (want('compare')) {
  await openSt('signal-type-compare');
  await shot('cmp-open');
  await setRange(0, 1);
  await wait(900);
  await shot('cmp-1377');
  await setRange(0, 3);
  await wait(900);
  await shot('cmp-done');
  await btn('몇 년 앞서요?');
  await shot('cmp-gap');
  await btn('틀 하나로 몇 개');
  await wait(2600);
  await shot('cmp-mold-a');
  await wait(3000);
  await shot('cmp-mold-b');
  await wait(3500);
  await setRange(1, 100);
  await wait(1500);
  await shot('cmp-explode');
  await setRange(1, 0);
  await seg('보통');
  await wait(500);
  await pc('구텐베르크의 인쇄기');
  await btn('첫째 자리');
  await shot('cmp-fail');
  await pc('『직지』');
  await btn('셋째 자리');
  await shot('cmp-fail-swap');
  await pc('송나라 필승의 흙 활자');
  await btn('첫째 자리');
  await pc('『직지』');
  await btn('둘째 자리');
  await pc('구텐베르크의 인쇄기');
  await btn('셋째 자리');
  await pc('구텐베르크의 성서');
  await btn('넷째 자리');
  await wait(600);
  await shot('cmp-normal-ok');
  await pc('금속 활자를 처음 만든 책이에요');
  await shot('cmp-first');
  await btn('시범 보기');
  await wait(5000);
  await shot('cmp-demo');
  await closeSt();
}
if (want('news')) {
  await openSt('signal-news');
  await shot('news-open');
  await btn('한성순보 (열흘마다)');
  await btn('한성주보 (한 주에 한 번)');
  await wait(500);
  await shot('news-cal');
  await page.locator('.mk-exp button', { hasText: /^20$/ }).first().click();
  await wait(1500);
  await shot('news-raise');
  await closeSt();
}
console.log('calls errors', errors.length);
for (const e of errors) console.log('ERR', e.slice(0, 200));
await browser.close();
