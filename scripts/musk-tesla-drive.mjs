// 테슬라 관 「운전 체험」 촬영·검증: node scripts/musk-tesla-drive.mjs [all|start|m1|m2|m3|charge|cockpit|mobile|exit]
// 그림은 shots/musk/drive-*.png. 체험 안 상태는 window.__muskDrive(체험 중에만 있음)로 읽는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const what = process.argv[2] ?? 'all';
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];

async function open(w = 1280, h = 800, touch = false) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  // 다른 작업자의 파일 저장으로 페이지가 새로 불러와지지 않게 이 페이지만 HMR 연결을 빈 모듈로 바꾼다
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('type','text/css');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
  });
  await page.goto(BASE + '#/musk/tesla', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'tesla' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(500);
  return page;
}
async function retry(fn) {
  for (let k = 0; k < 5; k++) {
    try {
      await fn();
      return;
    } catch (e) {
      console.log('retry (page reloaded?)', String(e).split('\n')[0]);
      for (const pg of browser.contexts().flatMap((c) => c.pages())) await pg.close().catch(() => {});
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
const ds = async (p) => {
  const v = await p.evaluate(() => window.__muskDrive?.state());
  if (!v) throw new Error('drive experience gone');
  return v;
};
const shot = async (p, name) => {
  await p.screenshot({ path: `shots/musk/drive-${name}.png` });
  console.log('shot', `shots/musk/drive-${name}.png`);
};
async function enter(p) {
  await p.evaluate(() => window.__musk.goto('drive-test'));
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__musk.open('drive-test'));
  await p.waitForFunction(() => !!window.__muskDrive, null, { timeout: 10000 });
  await p.waitForTimeout(2500);
}
async function measure(p, ms = 2000) {
  await p.evaluate(() => window.__musk.frames(true));
  await p.waitForTimeout(ms);
  const f = await p.evaluate(() => window.__musk.frames(false));
  const i = await p.evaluate(() => window.__musk.info());
  console.log('frames', JSON.stringify(f), 'calls', i?.calls, 'tris', i?.triangles);
}
async function hold(p, keys, ms) {
  for (const k of keys) await p.keyboard.down(k);
  await p.waitForTimeout(ms);
  for (const k of keys) await p.keyboard.up(k);
}

if (what === 'all' || what === 'start') await retry(async () => {
  const p = await open();
  await p.evaluate(() => window.__musk.goto('drive-test'));
  await p.waitForTimeout(900);
  await shot(p, 'hall-near');
  await enter(p);
  console.log('state', JSON.stringify(await ds(p)));
  await shot(p, 'start');
  await measure(p);
  await p.keyboard.down('w');
  await p.waitForTimeout(3500);
  console.log('accel', JSON.stringify(await ds(p)));
  await shot(p, 'accel');
  await p.keyboard.up('w');
  await p.waitForTimeout(700);
  console.log('regen', JSON.stringify(await ds(p)));
  await shot(p, 'regen');
  // 굽은 길: 동쪽 끝까지 가서 왼쪽으로
  await p.evaluate(() => window.__muskDrive.place('stop', -2.2, 70));
  await p.keyboard.down('w');
  await p.waitForTimeout(1200);
  await p.keyboard.down('a');
  await p.waitForTimeout(1500);
  await shot(p, 'turn');
  await p.keyboard.up('a');
  await p.keyboard.up('w');
  console.log('turn', JSON.stringify(await ds(p)));
  // 풀밭으로
  await p.evaluate(() => window.__muskDrive.place('gate', -9, 50));
  await p.keyboard.down('w');
  await p.keyboard.down('d');
  await p.waitForTimeout(900);
  await p.keyboard.up('d');
  await p.waitForTimeout(500);
  await shot(p, 'grass');
  await p.keyboard.up('w');
  await measure(p, 1500);
  await p.close();
});

if (what === 'all' || what === 'm1') await retry(async () => {
  const p = await open();
  await enter(p);
  await p.evaluate(() => window.__muskDrive.mission(1));
  await p.waitForTimeout(400);
  await p.keyboard.down('w');
  for (let i = 0; i < 60; i++) {
    const s = await ds(p);
    if (s.phase !== 'go') break;
    await p.waitForTimeout(150);
  }
  await p.keyboard.up('w');
  // 정지선까지 남은 거리가 예상 정지 거리와 맞을 때 발을 떼야 하지만, 여기서는 일정 시간 더 밟아 맞춘다
  await p.waitForTimeout(200);
  await shot(p, 'm1-coast');
  for (let i = 0; i < 120; i++) {
    const s = await ds(p);
    if (s.phase === 'done') break;
    await p.waitForTimeout(200);
  }
  console.log('m1', JSON.stringify(await ds(p)));
  await shot(p, 'm1-result');
  await p.close();
});

if (what === 'all' || what === 'm2') await retry(async () => {
  const p = await open();
  await enter(p);
  await p.evaluate(() => window.__muskDrive.mission(2));
  await p.waitForTimeout(3000);
  console.log('m2 mid', JSON.stringify(await ds(p)));
  await shot(p, 'm2-mid');
  for (let i = 0; i < 150; i++) {
    const s = await ds(p);
    if (s.phase === 'done') break;
    await p.waitForTimeout(200);
  }
  console.log('m2', JSON.stringify(await ds(p)));
  await shot(p, 'm2-result');
  await p.close();
});

if (what === 'all' || what === 'm3') await retry(async () => {
  const p = await open();
  await enter(p);
  await p.evaluate(() => window.__muskDrive.mission(3));
  let shotEyes = false;
  let shotMid = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const s = await ds(p);
    if (s.phase === 'done') break;
    if (s.eyesOpen) {
      if (!shotEyes) {
        await p.waitForTimeout(400);
        await shot(p, 'm3-eyes');
        shotEyes = true;
      }
      await p.keyboard.press('f');
    }
    if (!shotMid && Date.now() - t0 > 25000) {
      await shot(p, 'm3-mid');
      console.log('m3 mid', JSON.stringify(s));
      shotMid = true;
    }
    await p.waitForTimeout(300);
  }
  console.log('m3', JSON.stringify(await ds(p)), 'sec', ((Date.now() - t0) / 1000).toFixed(0));
  await shot(p, 'm3-result');
  await p.close();
});

if (what === 'all' || what === 'charge' || what === 'cockpit') await retry(async () => {
  const p = await open();
  await enter(p);
  await p.evaluate(() => window.__muskDrive.pad());
  await p.waitForTimeout(1500);
  console.log('charge', JSON.stringify(await ds(p)));
  await shot(p, 'charge');
  await p.evaluate(() => window.__muskDrive.place('start', -2.2, 80));
  await p.evaluate(() => window.__muskDrive.view(1));
  await p.keyboard.down('w');
  await p.waitForTimeout(1500);
  await shot(p, 'cockpit');
  await p.keyboard.up('w');
  await measure(p, 1500);
  await p.evaluate(() => window.__muskDrive.car('cybertruck'));
  await p.evaluate(() => window.__muskDrive.view(0));
  await p.evaluate(() => window.__muskDrive.place('crest', -2.2, 40));
  await p.waitForTimeout(1500);
  await shot(p, 'cybertruck-hill');
  await p.evaluate(() => window.__muskDrive.car('modelY'));
  await p.evaluate(() => window.__muskDrive.place('start', -2.2, 0));
  await p.keyboard.down('w');
  await p.waitForTimeout(1200);
  await shot(p, 'modely');
  await p.keyboard.up('w');
  await p.close();
});

if (what === 'all' || what === 'exit') await retry(async () => {
  const p = await open();
  const before = await p.evaluate(() => ({ s: window.__musk.state(), fov: window.__musk.state().fov }));
  await enter(p);
  await p.keyboard.down('w');
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.keyboard.up('w');
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({
    s: window.__musk.state(),
    hook: !!window.__muskDrive,
    dv: document.querySelectorAll('.dv-root, .dv-panel').length,
    style: Array.from(document.querySelectorAll('style')).filter((s) => s.textContent.includes('.dv-root')).length
  }));
  console.log('before', JSON.stringify({ player: before.s.player, fov: before.fov, exp: before.s.exp }));
  console.log('after', JSON.stringify({ player: after.s.player, fov: after.s.fov, exp: after.s.exp, hook: after.hook, dv: after.dv, style: after.style }));
  // 나간 뒤 W 가 걷기를 움직이는지(키가 남지 않았는지)
  await shot(p, 'after-exit');
  await p.close();
});

if (what === 'all' || what === 'mobile') await retry(async () => {
  const p = await open(390, 844, true);
  await enter(p);
  await shot(p, 'mobile-start');
  // 화면 가속 단추 누르기
  const go = await p.locator('.dv-ped.go').boundingBox();
  if (go) {
    await p.touchscreen.tap(go.x + go.width / 2, go.y + go.height / 2);
    await p.evaluate(() => {
      const b = document.querySelector('.dv-ped.go');
      const r = b.getBoundingClientRect();
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: r.x + 5, clientY: r.y + 5 }));
    });
    await p.waitForTimeout(2500);
    console.log('mobile accel', JSON.stringify(await ds(p)));
    await shot(p, 'mobile-accel');
    await p.evaluate(() => {
      const b = document.querySelector('.dv-ped.go');
      b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    });
  }
  await p.close();
});

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
