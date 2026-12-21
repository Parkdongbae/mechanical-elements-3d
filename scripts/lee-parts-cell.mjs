// 전기·부품관 전지 구역(cell/) 촬영·검증: node scripts/lee-parts-cell.mjs [할 일] [크기] [밝기]
//  할 일: room(구역 전경·위에서·그리기 호출) | first | flow(전시 모습) | shapes | solid | exp(충전·방전 체험: 시범 → 직접 성공 → 실패 → 선택 실험 → 닫기) | stations(전시대 넷 열고 닫기) | phone | all
//  크기: 1280x800(기본) | 390x844   밝기: bright(기본) | dark
// 그림은 shots/lee/parts-cell-*.png. 개발 서버가 parts/ 폴더의 수정을 못 따라올 때를 위해, parts/ 안의 모듈을 부를 때마다 주소 끝에 ?cb=<시각>을 붙여 새로 변환하게 한다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const what = process.argv[2] ?? 'all';
const size = process.argv[3] ?? '1280x800';
const env = process.argv[4] ?? 'bright';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
const CB = Date.now();
mkdirSync('shots/lee', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const tag = `${W}x${H}-${env}`;

async function open(w = W, h = H, theme = env) {
  const touch = w < 700;
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` })
  );
  await page.route(/\/src\/lee\/halls\/parts\/.*\.ts(\?.*)?$/, (r) => {
    const u = new URL(r.request().url());
    u.search = `?cb=${CB}`;
    r.continue({ url: u.toString() });
  });
  page.on('pageerror', (e) => errors.push(`${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript((t) => {
    try {
      localStorage.setItem('musk-theme-v1', t);
    } catch {}
  }, theme === 'dark' ? 'dark' : 'bright');
  await page.goto(BASE + '#/lee/parts', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'parts' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  return page;
}
const shot = async (p, name) => {
  const f = `shots/lee/parts-cell-${name}-${tag}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const calls = async (p, label) => {
  await p.waitForTimeout(400);
  const i = await p.evaluate(() => window.__museum.info());
  console.log('calls', label, i?.calls, 'tris', i?.triangles);
  return i?.calls;
};
const bt = (p) => p.evaluate(() => window.__battery?.state());
const wait = (p, ms) => p.waitForTimeout(ms);
const view = async (p, pos, target) => {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await wait(p, 600);
};
const clickText = async (p, text, nth = 0) => {
  await p.locator('.mk-exp button', { hasText: text }).nth(nth).click();
};
const cardText = (p) => p.evaluate(() => [...document.querySelectorAll('.mk-exp-card')].map((e) => e.textContent).join(' | '));
const msgText = (p) => p.evaluate(() => [...document.querySelectorAll('.mk-exp-text')].filter((e) => e.style.borderLeft).map((e) => e.textContent).join(' | '));

async function room(p) {
  await p.evaluate(() => window.__museum.hud(false));
  await view(p, [10, 14, 8], [10, 0.5, -7]);
  await shot(p, 'room-wide');
  await view(p, [8, 30, -6.9], [8, 0, -7]);
  await shot(p, 'room-top');
  await view(p, [0, 30, 0.01], [0, 0, 0]);
  await calls(p, 'hall top');
  await shot(p, 'room-hall-top');
  await view(p, [12, 8, 4], [12, 0.8, -9]);
  await calls(p, 'zone north');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
}

async function station(p, id, name, extra = []) {
  await p.evaluate((i) => window.__museum.goto(i), id);
  await wait(p, 1200);
  await shot(p, `near-${name}`);
  for (const [pos, target, tag2] of extra) {
    await p.evaluate(() => window.__museum.hud(false));
    await view(p, pos, target);
    await shot(p, `${name}-${tag2}`);
    await p.evaluate(() => window.__museum.release());
    await p.evaluate(() => window.__museum.hud(true));
  }
}

async function stations(p) {
  for (const id of ['parts-battery-first', 'parts-battery-flow', 'parts-battery-shapes', 'parts-solid-state']) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await wait(p, 800);
    const st = await p.evaluate(() => window.__museum.state());
    await p.evaluate((i) => window.__museum.open(i), id);
    await wait(p, 1800);
    const open = await p.evaluate(() => !!document.querySelector('.mk-exp'));
    await shot(p, `open-${id.replace('parts-', '')}`);
    console.log('open', id, 'near', st.near, 'panel', open, 'exp', JSON.stringify((await p.evaluate(() => window.__museum.state())).exp));
    await p.keyboard.press('Escape');
    await wait(p, 1200);
    const closed = await p.evaluate(() => !document.querySelector('.mk-exp'));
    console.log('closed', id, closed);
  }
}

async function exp(p) {
  await p.evaluate(() => window.__museum.goto('parts-battery-flow'));
  await wait(p, 600);
  await p.evaluate(() => window.__museum.open('parts-battery-flow'));
  await p.waitForFunction(() => !!window.__battery, null, { timeout: 20000 });
  await wait(p, 1500);
  await calls(p, 'exp start');
  await shot(p, 'exp-0-start');
  console.log('start', JSON.stringify(await bt(p)));
  // 시범 보기
  await clickText(p, '시범 보기');
  for (const [t, name] of [[2.4, 'label'], [6, 'charge'], [11, 'discharge'], [14, 'open'], [17.5, 'nosep']]) {
    await wait(p, name === 'label' ? 2400 : name === 'charge' ? 3600 : name === 'discharge' ? 5000 : name === 'open' ? 3000 : 3500);
    console.log('demo', name, JSON.stringify(await bt(p)));
    await shot(p, `exp-demo-${name}`);
  }
  await wait(p, 3000);
  console.log('demo end', JSON.stringify(await bt(p)));
  await shot(p, 'exp-demo-end');
  // 직접 — 쉬움: 이름표를 틀리게 붙이기(전자 → 전해질)
  await clickText(p, '처음부터 다시');
  await wait(p, 300);
  const segs = p.locator('.mk-exp .mk-exp-seg');
  await segs.nth(1).locator('button').nth(0).click(); // 이온 → 전해질
  await segs.nth(2).locator('button').nth(0).click(); // 전자 → 전해질 (틀림)
  await clickText(p, '이름표 확인');
  await wait(p, 2200);
  console.log('wrong electron:', await msgText(p), JSON.stringify(await bt(p)));
  await shot(p, 'exp-fail-label-electron');
  await segs.nth(2).locator('button').nth(1).click();
  await segs.nth(1).locator('button').nth(1).click(); // 이온 → 바깥 회로 (틀림)
  await clickText(p, '이름표 확인');
  await wait(p, 2400);
  console.log('wrong ion:', await msgText(p), JSON.stringify(await bt(p)));
  await shot(p, 'exp-fail-label-ion');
  await segs.nth(1).locator('button').nth(0).click();
  await wait(p, 3800);
  await clickText(p, '이름표 확인');
  await wait(p, 400);
  console.log('label ok:', await msgText(p), JSON.stringify(await bt(p)));
  // 충전
  await p.locator('.mk-exp button', { hasText: /^충전$/ }).click();
  await wait(p, 2200);
  await shot(p, 'exp-charge-mid');
  console.log('charging', JSON.stringify(await bt(p)));
  await p.waitForFunction(() => window.__battery.state().q >= 0.999, null, { timeout: 20000 });
  await wait(p, 500);
  console.log('full', JSON.stringify(await bt(p)), await msgText(p));
  await shot(p, 'exp-charge-full');
  // 방전
  await p.locator('.mk-exp button', { hasText: /^방전$/ }).click();
  await wait(p, 2200);
  await shot(p, 'exp-discharge-mid');
  console.log('discharging', JSON.stringify(await bt(p)));
  await p.waitForFunction(() => window.__battery.state().step === 3, null, { timeout: 30000 });
  await wait(p, 600);
  console.log('success', JSON.stringify(await bt(p)), await cardText(p));
  await shot(p, 'exp-success');
  // 선택: 바깥 회로 열기, 분리막 빼기
  await p.locator('.mk-exp button', { hasText: /^충전$/ }).click();
  await wait(p, 800);
  await clickText(p, '바깥 회로 열기');
  await wait(p, 1500);
  console.log('open circuit', await msgText(p), JSON.stringify(await bt(p)));
  await shot(p, 'exp-open-circuit');
  await clickText(p, '바깥 회로 닫기');
  await clickText(p, '분리막 빼기');
  await wait(p, 1600);
  console.log('no separator', await msgText(p), JSON.stringify(await bt(p)));
  await shot(p, 'exp-no-separator');
  await clickText(p, '분리막 끼우기');
  // 보통: 기기를 직접
  await clickText(p, '처음부터 다시');
  await p.locator('.mk-exp .mk-exp-seg').nth(0).locator('button').nth(1).click();
  await p.locator('.mk-exp button', { hasText: /^방전$/ }).click();
  await wait(p, 600);
  console.log('normal discharge w/o bulb', await msgText(p));
  await p.locator('.mk-exp button', { hasText: /^충전$/ }).click();
  await wait(p, 300);
  console.log('normal charge ok(dev charger)', JSON.stringify(await bt(p)));
  await shot(p, 'exp-normal');
  await p.keyboard.press('Escape');
  await wait(p, 1200);
  console.log('after exit', JSON.stringify(await bt(p)));
}

async function phone(p) {
  await p.evaluate(() => window.__museum.goto('parts-battery-flow'));
  await wait(p, 600);
  await shot(p, 'phone-near');
  await p.evaluate(() => window.__museum.open('parts-battery-flow'));
  await wait(p, 1800);
  await shot(p, 'phone-flow-open');
  await clickText(p, '시범 보기');
  await wait(p, 7000);
  await shot(p, 'phone-flow-demo');
  await p.keyboard.press('Escape');
  await wait(p, 800);
  await p.evaluate(() => window.__museum.goto('parts-battery-shapes'));
  await wait(p, 600);
  await p.evaluate(() => window.__museum.open('parts-battery-shapes'));
  await wait(p, 1800);
  await shot(p, 'phone-shapes-open');
  await p.keyboard.press('Escape');
}

const p = await open();
try {
  const t = what;
  if (t === 'room' || t === 'all') await room(p);
  if (t === 'first' || t === 'all')
    await station(p, 'parts-battery-first', 'first', [
      [[1.2, 3.2, -3.4], [1.0, 0.9, -7.6], 'front'],
      [[-2.0, 2.0, -4.4], [-1.0, 1.0, -7.6], 'left']
    ]);
  if (t === 'flow' || t === 'all')
    await station(p, 'parts-battery-flow', 'flow', [
      [[14.8, 2.6, -0.2], [15.0, 1.9, -7.6], 'front'],
      [[19, 4, -3], [14, 1.6, -7.6], 'side'],
      [[14, 14, -3], [14, 0, -8], 'top']
    ]);
  if (t === 'shapes' || t === 'all')
    await station(p, 'parts-battery-shapes', 'shapes', [
      [[9.5, 2.4, 0.4], [10, 1.0, -3.4], 'front'],
      [[19, 2.4, -6.4], [18.5, 1.3, -11.9], 'container']
    ]);
  if (t === 'solid' || t === 'all')
    await station(p, 'parts-solid-state', 'solid', [[[19, 2.2, 2.0], [18.8, 1.4, -3.4], 'front']]);
  if (t === 'stations' || t === 'all') await stations(p);
  if (t === 'exp' || t === 'all') await exp(p);
  if (t === 'phone') await phone(p);
} finally {
  console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
  await browser.close();
}
