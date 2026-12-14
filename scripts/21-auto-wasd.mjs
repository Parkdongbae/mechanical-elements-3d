// 자율주행 실험 W·A·S·D 조작 확인: node scripts/21-auto-wasd.mjs
// 결과: shots/auto/wasd-*.png, 콘솔에 숫자. dev 서버가 떠 있어야 한다(PORT, 기본 5274).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const PORT = process.env.PORT ?? 5274;
const OUT = 'shots/auto';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];

async function open() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load')) errors.push(m.text());
  });
  // 촬영 중 다른 파일이 바뀌어도 페이지가 새로 읽히지 않게 HMR 연결을 빈 모듈로(scripts/musk-shots.mjs 와 같은 방법)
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
  await page.goto(`http://localhost:${PORT}/#/lab/auto`, { waitUntil: 'load' });
  await page.waitForSelector('.ad-wrap', { timeout: 30000 });
  await page.waitForFunction(() => typeof window.__auto === 'object', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  return page;
}

const st = (p) => p.evaluate(() => window.__auto.state());
const call = (p, fn, ...args) => p.evaluate(([f, a]) => window.__auto[f](...a), [fn, args]);
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
const alertText = (p) => p.evaluate(() => {
  const a = document.querySelector('.ad-alert');
  return a && !a.hidden ? a.textContent.trim() : '';
});
const onBtns = (p) => p.evaluate(() => [...document.querySelectorAll('.ad-hold.is-on')].map((b) => b.className.replace('ad-hold ', '').replace(' is-on', '')));
const pick = (s) => ({ kmh: s.kmh, d: s.d, wheel: s.wheel, steerBy: s.steerBy, speedBy: s.speedBy, engaged: s.engaged, tor: s.tor, mrm: s.mrm });
const log = (k, v) => console.log(k.padEnd(22), JSON.stringify(v));

const p = await open();

// ── 0단계: W 가속, A/D 조향, S 브레이크 ──
await call(p, 'level', 0);
await call(p, 'place', 120, 5.4, 0);
await p.waitForTimeout(800);
log('L0 start', pick(await st(p)));
await p.keyboard.down('KeyW');
await p.waitForTimeout(300);
log('L0 W held btns', await onBtns(p));
await shot(p, 'wasd-L0-W');
await p.waitForTimeout(2700);
await p.keyboard.up('KeyW');
const afterW = await st(p);
log('L0 after W 3s', pick(afterW));
log('L0 btns after up', await onBtns(p));
// A: 왼쪽 / D: 오른쪽 — 같은 자리(직선, 40 km/h)에서 따로 눌러 옆 위치 d 변화를 비교
for (const k of ['KeyA', 'KeyD']) {
  await call(p, 'place', 120, 5.4, 40);
  await p.waitForTimeout(600);
  const b = await st(p);
  await p.keyboard.down(k);
  await p.waitForTimeout(400);
  const h = await st(p);
  const btns = await onBtns(p);
  if (k === 'KeyA') await shot(p, 'wasd-L0-A');
  await p.keyboard.up(k);
  await p.waitForTimeout(800);
  const a = await st(p);
  log(`L0 ${k}`, { dBefore: b.d, dAfter: a.d, delta: +(a.d - b.d).toFixed(2), wheelHeld: h.wheel, btns });
}
await call(p, 'place', 120, 5.4, 40);
await p.waitForTimeout(600);
// S: 감속
const v0 = (await st(p)).kmh;
await p.keyboard.down('KeyS');
await p.waitForTimeout(300);
await shot(p, 'wasd-L0-S');
await p.waitForTimeout(700);
await p.keyboard.up('KeyS');
log('L0 S 1s', { before: v0, after: (await st(p)).kmh });

// 대문자(Shift) · 한글 자판(e.key 가 「ㅈ」) — e.code 로 동작하는지
await call(p, 'place', 120, 5.4, 0);
await p.waitForTimeout(500);
await p.keyboard.down('Shift');
await p.keyboard.down('KeyW');
await p.waitForTimeout(1500);
await p.keyboard.up('KeyW');
await p.keyboard.up('Shift');
log('Shift+W 1.5s', { kmh: (await st(p)).kmh });
await call(p, 'place', 120, 5.4, 0);
await p.waitForTimeout(500);
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ㅈ', code: 'KeyW', bubbles: true })));
await p.waitForTimeout(1500);
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ㅈ', code: 'KeyW', bubbles: true })));
log('한글 ㅈ(KeyW) 1.5s', { kmh: (await st(p)).kmh });
// 방향키도 그대로
await call(p, 'place', 120, 5.4, 0);
await p.waitForTimeout(500);
await p.keyboard.down('ArrowUp');
await p.waitForTimeout(1500);
await p.keyboard.up('ArrowUp');
log('ArrowUp 1.5s', { kmh: (await st(p)).kmh });
// 입력 칸에 글 치는 중에는 가로채지 않는다
await call(p, 'place', 120, 5.4, 0);
await p.evaluate(() => {
  const i = document.createElement('input');
  i.id = 'wasd-test-input';
  i.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99';
  document.body.append(i);
  i.focus();
});
await p.keyboard.down('KeyW');
await p.waitForTimeout(1500);
await p.keyboard.up('KeyW');
log('input focused W', { kmh: (await st(p)).kmh, typed: await p.evaluate(() => document.getElementById('wasd-test-input').value) });
await p.evaluate(() => document.getElementById('wasd-test-input').remove());
// 창이 초점을 잃으면 눌림이 풀린다
await call(p, 'place', 120, 5.4, 0);
await p.keyboard.down('KeyW');
await p.waitForTimeout(400);
await p.evaluate(() => window.dispatchEvent(new Event('blur')));
const vb = (await st(p)).kmh;
await p.waitForTimeout(1200);
log('blur while W', { atBlur: vb, after: (await st(p)).kmh, btns: await onBtns(p) });
await p.keyboard.up('KeyW');

// ── 1단계(간격 유지): W 는 안내, A/D 는 내가 조향 ──
await call(p, 'level', 1);
await call(p, 'place', 120, 5.4, 70);
// 1단계에 들어가면 간격 유지가 이미 켜져 있다
await p.waitForTimeout(800);
await p.keyboard.down('KeyW');
await p.waitForTimeout(500);
log('L1 acc W', { ...pick(await st(p)), alert: await alertText(p) });
await p.keyboard.up('KeyW');

// ── 2단계: W 는 안내, A 는 잠깐 덮어쓰기, S 는 보조 해제 ──
await call(p, 'level', 2);
await call(p, 'place', 120, 5.4, 70);
await p.waitForTimeout(1500);
log('L2 start', pick(await st(p)));
await p.keyboard.down('KeyW');
await p.waitForTimeout(500);
log('L2 W', { ...pick(await st(p)), alert: await alertText(p) });
await shot(p, 'wasd-L2-W');
await p.keyboard.up('KeyW');
await p.keyboard.down('KeyA');
await p.waitForTimeout(100);
log('L2 A tap', pick(await st(p)));
await p.keyboard.up('KeyA');
await p.waitForTimeout(1500);
log('L2 after A', pick(await st(p)));
await p.keyboard.down('KeyS');
await p.waitForTimeout(300);
await p.keyboard.up('KeyS');
log('L2 S', { ...pick(await st(p)), alert: await alertText(p) });
await shot(p, 'wasd-L2-S');

// ── 3단계: 작동 중 W 는 안내, D 로 넘겨받기, 넘겨받기 요청 중 S 로 넘겨받기 ──
await call(p, 'level', 3);
await call(p, 'place', 40, 5.4, 75);
await call(p, 'engage');
await p.waitForTimeout(1200);
log('L3 engaged', pick(await st(p)));
await p.keyboard.down('KeyW');
await p.waitForTimeout(500);
log('L3 W', { ...pick(await st(p)), alert: await alertText(p) });
await shot(p, 'wasd-L3-W');
await p.keyboard.up('KeyW');
await p.waitForTimeout(300);
await p.keyboard.down('KeyD');
await p.waitForTimeout(150);
await p.keyboard.up('KeyD');
await p.waitForTimeout(300);
log('L3 D', { ...pick(await st(p)), alert: await alertText(p) });
await call(p, 'place', 40, 5.4, 75);
await call(p, 'engage');
await p.waitForTimeout(800);
await call(p, 'event', 'work');
await p.waitForTimeout(1800);
log('L3 tor request', pick(await st(p)));
await p.keyboard.down('KeyS');
await p.waitForTimeout(200);
await p.keyboard.up('KeyS');
await p.waitForTimeout(500);
log('L3 tor + S', { ...pick(await st(p)), alert: await alertText(p), log: (await st(p)).log });
await shot(p, 'wasd-L3-tor-S');

// ── 4·5단계: 안내만 ──
for (const L of [4, 5]) {
  await call(p, 'level', L);
  await call(p, 'place', 120, 5.4, 60);
  await p.waitForTimeout(1500);
  const b = await st(p);
  await p.keyboard.down('KeyA');
  await p.waitForTimeout(600);
  const a = await st(p);
  log(`L${L} A`, { wheelBefore: b.wheel, wheelAfter: a.wheel, steerBy: a.steerBy, alert: await alertText(p) });
  if (L === 4) await shot(p, 'wasd-L4-A');
  await p.keyboard.up('KeyA');
}

// ── 나가기: W 를 누른 채 홈으로 → 다시 들어와도 눌림이 남지 않는다 ──
await call(p, 'level', 0);
await call(p, 'place', 120, 5.4, 0);
await p.keyboard.down('KeyW');
await p.waitForTimeout(300);
await p.evaluate(() => (location.hash = '#/'));
await p.waitForTimeout(1500);
log('home', await p.evaluate(() => ({ auto: !!document.querySelector('.ad-wrap'), hook: typeof window.__auto })));
await p.keyboard.press('KeyA');
await p.keyboard.press('KeyD');
await shot(p, 'wasd-home');
await p.keyboard.up('KeyW');
await p.evaluate(() => (location.hash = '#/lab/auto'));
await p.waitForFunction(() => typeof window.__auto === 'object', null, { timeout: 30000 });
await p.waitForTimeout(2000);
const r0 = await st(p);
await p.waitForTimeout(1500);
const r1 = await st(p);
log('re-enter (no key)', { kmh0: r0.kmh, kmh1: r1.kmh, wheel: r1.wheel, d: r1.d, btns: await onBtns(p) });

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
