// 생활 산업관 지금 구역(bio/) 촬영·검증: node scripts/lee-life-bio.mjs [할 일] [크기] [밝기]
//  할 일: room(구역 전경·위에서·그리기 호출) | look(전시 가까이 몇 장) | stations(전시대 셋 열고 닫기) | flow(배양 체험: 시범 → 직접 성공 → 실패 → 순서 틀림 → 보통)
//        | scale(세 단계) | cdmo(카드·맡기기·시범) | phone(390×844 체험) | all
//  크기: 1280x800(기본) | 390x844   밝기: bright(기본) | dark
// 그림은 shots/lee/life-bio-*.png. life/ 폴더 모듈을 부를 때 주소 끝에 ?cb=<시각> 을 붙여 개발 서버가 새로 변환하게 한다.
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
  await page.route(/\/src\/lee\/halls\/life\/.*\.ts(\?.*)?$/, (r) => {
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
  await page.goto(BASE + '#/lee/life', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'life' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return page;
}
const tag = (w = W, h = H, e = env) => `${w}x${h}-${e}`;
const shot = async (p, name, t = tag()) => {
  const f = `shots/lee/life-bio-${name}-${t}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const calls = async (p, label) => {
  await p.waitForTimeout(500);
  const i = await p.evaluate(() => window.__museum.info());
  console.log('calls', label, i?.calls, 'tris', i?.triangles, 'fps', i?.fps ?? '');
  return i?.calls;
};
const wait = (p, ms) => p.waitForTimeout(ms);
const view = async (p, pos, target) => {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await wait(p, 700);
};
const clickText = async (p, text, nth = 0) => {
  await p.locator('.mk-exp button', { hasText: text }).nth(nth).click();
};
const fs = (p) => p.evaluate(() => window.__bio?.flow());
const msg = (p) => p.evaluate(() => [...document.querySelectorAll('.mk-exp-text')].filter((e) => e.style.borderLeft && e.style.display !== 'none').map((e) => e.textContent).join(' | '));
const card = (p) => p.evaluate(() => [...document.querySelectorAll('.mk-exp-card')].map((e) => e.textContent).join(' | '));
/** 슬라이더: 실제 마우스로 손잡이를 끌고(터치 화면이면 눌러서), 남은 차이는 화살표 키로 맞춘다 */
async function setSlider(p, idx, v) {
  const inp = p.locator('.mk-exp input[type=range]').nth(idx);
  await inp.scrollIntoViewIfNeeded();
  const b = await inp.boundingBox();
  const min = Number(await inp.getAttribute('min'));
  const max = Number(await inp.getAttribute('max'));
  const cur = Number(await inp.inputValue());
  const tw = 20;
  const xOf = (val) => b.x + tw / 2 + ((val - min) / (max - min)) * (b.width - tw);
  const y = b.y + b.height / 2;
  if ((p.viewportSize()?.width ?? 1280) < 700) await p.touchscreen.tap(xOf(v), y);
  else {
    await p.mouse.move(xOf(cur), y);
    await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(xOf(cur) + ((xOf(v) - xOf(cur)) * k) / 6, y);
    await p.mouse.up();
  }
  let now = Number(await inp.inputValue());
  if (now !== v) {
    await inp.focus();
    for (let g = 0; g < 40 && now !== v; g++) {
      await p.keyboard.press(now < v ? 'ArrowRight' : 'ArrowLeft');
      now = Number(await inp.inputValue());
    }
  }
  return now;
}

async function room(p) {
  await p.evaluate(() => window.__museum.hud(false));
  await view(p, [10, 7.5, 12.5], [16, 1.5, -3]);
  await shot(p, 'room-wide');
  await view(p, [14.5, 4.2, -1.5], [14.5, 2.2, -10]);
  await shot(p, 'room-north');
  await view(p, [12, 4, 0], [20, 1.2, -6]);
  await shot(p, 'room-east');
  await view(p, [14.5, 30, 0.01], [14.5, 0, 0]);
  await calls(p, 'zone top');
  await shot(p, 'room-top');
  await view(p, [0, 34, 0.01], [0, 0, 0]);
  await calls(p, 'hall top');
  console.log('bio zone draw objects', await p.evaluate(() => window.__bio.calls()));
  await shot(p, 'room-hall-top');
  await view(p, [6, 4, 10], [16, 1.5, 0]);
  await calls(p, 'zone from entrance');
  await shot(p, 'room-entrance');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
}

async function look(p) {
  await p.evaluate(() => window.__museum.hud(false));
  await view(p, [13.9, 2.6, -5.2], [13.7, 2.4, -9.9]);
  await shot(p, 'look-reactor');
  await view(p, [9.5, 2.4, -6.5], [9.4, 1.2, -10.6]);
  await shot(p, 'look-seed');
  await view(p, [16.6, 2.3, -6.5], [20.2, 1.0, -7]);
  await shot(p, 'look-purify');
  await view(p, [17.0, 2.0, 2.4], [19.0, 1.0, -1.2]);
  await shot(p, 'look-fill');
  await view(p, [11.0, 2.2, 10.5], [11.6, 1.4, 3.4]);
  await shot(p, 'look-scale');
  await view(p, [17.4, 2.2, 11.5], [17.4, 1.1, 6.5]);
  await shot(p, 'look-cdmo');
  await view(p, [17.0, 2.6, 3.4], [22, 2.6, 3.4]);
  await shot(p, 'look-wall');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
}

async function stations(p) {
  for (const id of ['life-bio-flow', 'life-bio-scale', 'life-cdmo']) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await wait(p, 900);
    const st = await p.evaluate(() => window.__museum.state());
    await shot(p, `near-${id.replace('life-', '')}`);
    await p.evaluate(() => window.__museum.interact());
    await wait(p, 2000);
    const opened = await p.evaluate(() => !!document.querySelector('.mk-exp'));
    await shot(p, `open-${id.replace('life-', '')}`);
    console.log('open', id, 'near', st.near, 'panel', opened);
    await p.keyboard.press('Escape');
    await wait(p, 1300);
    console.log('closed', id, await p.evaluate(() => !document.querySelector('.mk-exp')));
  }
}

async function flow(p) {
  await p.evaluate(() => window.__museum.goto('life-bio-flow'));
  await wait(p, 600);
  await p.evaluate(() => window.__museum.open('life-bio-flow'));
  await wait(p, 2200);
  await calls(p, 'flow exp');
  await shot(p, 'flow-0-start');
  console.log('start', JSON.stringify(await fs(p)), await card(p));
  // 시범
  await clickText(p, '시범 보기');
  for (const [ms, name] of [[3800, 'move'], [2600, 'hot'], [4000, 'fixed'], [11000, 'grown'], [7000, 'purify'], [12000, 'end']]) {
    await wait(p, ms);
    console.log('demo', name, JSON.stringify(await fs(p)), '|', await msg(p));
    await shot(p, `flow-demo-${name}`);
  }
  // 직접 — 쉬움
  await clickText(p, '처음으로');
  await wait(p, 300);
  await clickText(p, '세포 걸러 내기');
  console.log('before move', await msg(p));
  await clickText(p, '옮겨 담기');
  await wait(p, 3600);
  console.log('moved', JSON.stringify(await fs(p)), await msg(p));
  // 틀린 조건: 산소 너무 많이
  await setSlider(p, 0, 63);
  await setSlider(p, 1, 95);
  await setSlider(p, 2, 54);
  await clickText(p, '배양 시작');
  await wait(p, 1500);
  console.log('oxy high', JSON.stringify(await fs(p)), await msg(p));
  await shot(p, 'flow-wrong-oxy');
  await setSlider(p, 1, 57);
  await setSlider(p, 2, 10);
  await wait(p, 1200);
  console.log('feed low', JSON.stringify(await fs(p)), await msg(p));
  await setSlider(p, 2, 54);
  await p.waitForFunction(() => window.__bio.flow().culture === 2, null, { timeout: 30000 });
  console.log('grown', JSON.stringify(await fs(p)), await msg(p));
  await shot(p, 'flow-grown');
  // 순서 틀림
  await clickText(p, '정제 3');
  console.log('order wrong', await msg(p));
  const labels = ['세포 걸러 내기', '정제 1', '정제 2', '정제 3', '정제 4', '정제 5', '완성'];
  for (const [i, l] of labels.entries()) {
    await p.locator('.mk-exp button', { hasText: new RegExp(`^${l}$`) }).click();
    await wait(p, 1500);
    console.log('step', l, JSON.stringify(await fs(p)), '|', await msg(p));
    if (i === 3) await shot(p, 'flow-step-p3');
  }
  await wait(p, 1200);
  console.log('success', await card(p));
  await shot(p, 'flow-success');
  // 실패: 너무 뜨겁게
  await clickText(p, '처음으로');
  await clickText(p, '옮겨 담기');
  await wait(p, 3600);
  await setSlider(p, 0, 98);
  await clickText(p, '배양 시작');
  await p.waitForFunction(() => window.__bio.flow().failed, null, { timeout: 30000 });
  await wait(p, 400);
  console.log('fail', JSON.stringify(await fs(p)), await card(p), '|', await msg(p));
  await shot(p, 'flow-fail');
  // 보통
  await clickText(p, '처음으로');
  await p.locator('.mk-exp .mk-exp-seg').nth(0).locator('button').nth(1).click();
  await clickText(p, '옮겨 담기');
  await wait(p, 3600);
  console.log('normal', JSON.stringify(await fs(p)), await card(p));
  await shot(p, 'flow-normal');
  await p.keyboard.press('Escape');
  await wait(p, 1200);
  console.log('after exit', JSON.stringify(await fs(p)));
}

async function scale(p) {
  await p.evaluate(() => window.__museum.goto('life-bio-scale'));
  await wait(p, 600);
  await p.evaluate(() => window.__museum.open('life-bio-scale'));
  await wait(p, 2200);
  for (const v of [0, 1, 2]) {
    await setSlider(p, 0, v);
    await wait(p, 900);
    console.log('scale', v, await card(p));
    await shot(p, `scale-${v}`);
  }
  await p.keyboard.press('Escape');
  await wait(p, 1000);
}

async function cdmo(p) {
  await p.evaluate(() => window.__museum.goto('life-cdmo'));
  await wait(p, 600);
  await p.evaluate(() => window.__museum.open('life-cdmo'));
  await wait(p, 2200);
  await shot(p, 'cdmo-0');
  const seg = p.locator('.mk-exp .mk-exp-seg').nth(0).locator('button');
  await seg.nth(2).click();
  console.log('cdmo order wrong', await msg(p));
  for (let i = 0; i < 4; i++) {
    await seg.nth(i).click();
    await wait(p, 400);
    console.log('card', i, await msg(p));
  }
  await shot(p, 'cdmo-cards');
  await clickText(p, '맡기기');
  await wait(p, 1500);
  await shot(p, 'cdmo-send');
  await wait(p, 2600);
  await shot(p, 'cdmo-back');
  await wait(p, 2500);
  console.log('cdmo done', JSON.stringify(await p.evaluate(() => window.__bio.cdmo())), await msg(p));
  await clickText(p, '시범 보기');
  await wait(p, 7000);
  console.log('cdmo demo', JSON.stringify(await p.evaluate(() => window.__bio.cdmo())), await msg(p));
  await shot(p, 'cdmo-demo');
  await p.keyboard.press('Escape');
  await wait(p, 1000);
}

async function phone() {
  const p = await open(390, 844, env);
  await p.evaluate(() => window.__museum.goto('life-bio-flow'));
  await wait(p, 900);
  await shot(p, 'phone-near', tag(390, 844));
  await p.evaluate(() => window.__museum.open('life-bio-flow'));
  await wait(p, 2200);
  await shot(p, 'phone-flow', tag(390, 844));
  await clickText(p, '옮겨 담기');
  await wait(p, 3600);
  await setSlider(p, 0, 63);
  await setSlider(p, 1, 57);
  await setSlider(p, 2, 54);
  await clickText(p, '배양 시작');
  await p.waitForFunction(() => window.__bio.flow().culture === 2, null, { timeout: 30000 });
  for (const l of ['세포 걸러 내기', '정제 1', '정제 2', '정제 3', '정제 4', '정제 5', '완성']) {
    await p.locator('.mk-exp button', { hasText: new RegExp(`^${l}$`) }).click();
    await wait(p, 300);
  }
  await wait(p, 1500);
  console.log('phone flow', JSON.stringify(await fs(p)), await card(p));
  await shot(p, 'phone-flow-done', tag(390, 844));
  await p.evaluate(() => document.querySelector('.mk-exp-body')?.scrollTo(0, 99999));
  await wait(p, 400);
  await shot(p, 'phone-flow-scrolled', tag(390, 844));
  await p.keyboard.press('Escape');
  await wait(p, 1000);
  for (const id of ['life-bio-scale', 'life-cdmo']) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await wait(p, 600);
    await p.evaluate((i) => window.__museum.open(i), id);
    await wait(p, 2000);
    await shot(p, `phone-${id.replace('life-', '')}`, tag(390, 844));
    await p.keyboard.press('Escape');
    await wait(p, 900);
  }
  await p.close();
}

const p = what === 'phone' ? null : await open();
if (p) {
  if (what === 'room' || what === 'all') await room(p);
  if (what === 'look' || what === 'all') await look(p);
  if (what === 'stations' || what === 'all') await stations(p);
  if (what === 'flow' || what === 'all') await flow(p);
  if (what === 'scale' || what === 'all') await scale(p);
  if (what === 'cdmo' || what === 'all') await cdmo(p);
}
if (what === 'phone' || what === 'all') await phone();
console.log('errors', errors.length);
for (const e of errors.slice(0, 20)) console.log('  ', e);
await browser.close();
