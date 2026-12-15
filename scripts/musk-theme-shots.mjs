// 박물관 환경 모드(밝은/어두운 전시장) 촬영: 로비 + 7개 관을 로비 문으로 걸어 들어간 첫 화면과 전시대 근접 한 곳씩.
//   node scripts/musk-theme-shots.mjs [bright|dark|both] [크기] [관,관…]
//   예) node scripts/musk-theme-shots.mjs both
//       node scripts/musk-theme-shots.mjs bright 390x844 tesla
//       QUALITY=low node scripts/musk-theme-shots.mjs bright 1280x800 lobby,spacex
//   toggle: node scripts/musk-theme-shots.mjs toggle   — 단추로 모드를 오가며 관을 옮겨 다닌 뒤 렌더러 상태·홈·#/lab/bike 확인
// 그림: shots/musk/theme-<모드>-<관>-<enter|near>-<크기>[-low].png  (어두운 모드 첫 화면은 고치기 전 flow-8-<관>-enter-…-dark.png 와 비교)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , modeArg = 'both', size = '1280x800', only = ''] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const LOW = process.env.QUALITY === 'low';
mkdirSync('shots/musk', { recursive: true });
const ALL = ['lobby', 'tesla', 'spacex', 'starlink', 'optimus', 'neuralink', 'boring', 'energy'];
const halls = only ? only.split(',') : ALL;
// 관마다 근접 촬영할 전시대(없으면 집계 전시대 가운데)
const NEAR = { lobby: 'timeline' };

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];

async function open(mode, hash = '') {
  const touch = W < 600;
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
  page.on('pageerror', (e) => errors.push(`[${mode}] ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${mode}] ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[${mode}] HTTP ${r.status()} ${r.url()}`);
  });
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = t.quality;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      if (!sessionStorage.getItem('musk-theme-init')) {
        sessionStorage.setItem('musk-theme-init', '1');
        localStorage.setItem('musk-theme-v1', t.mode);
      }
    } catch {}
  }, { mode, quality: LOW ? 'low' : 'high' });
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

async function ready(page, want, timeout = 90000) {
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), want, { timeout });
  await page.waitForTimeout(600);
}
const st = (p) => p.evaluate(() => window.__musk?.state());
const tag = `${W}x${H}${LOW ? '-low' : ''}`;
async function shot(p, name) {
  const file = `shots/musk/${name}.png`;
  await p.screenshot({ path: file });
  const i = await p.evaluate(() => window.__musk?.info());
  console.log('shot', file, 'calls', i?.calls, 'exposure', i?.exposure, 'fog', JSON.stringify(i?.fog));
}

async function run(mode) {
  const p = await open(mode, '#/musk');
  await ready(p, 'lobby');
  for (const h of halls) {
    if (h === 'lobby') {
      await p.evaluate(() => (location.hash = '#/'));
      await p.waitForTimeout(800);
      await p.evaluate(() => (location.hash = '#/musk'));
      await ready(p, 'lobby');
      await p.waitForTimeout(500);
      await shot(p, `theme-${mode}-lobby-enter-${tag}`);
    } else {
      await p.evaluate((id) => window.__musk.goto('door:' + id), h);
      await p.waitForTimeout(250);
      await p.keyboard.press('e');
      await ready(p, h);
      await p.waitForTimeout(500);
      await shot(p, `theme-${mode}-${h}-enter-${tag}`);
    }
    const s = await st(p);
    const counted = s.stations.filter((x) => !x.extra).map((x) => x.id);
    const sid = NEAR[h] ?? counted[Math.floor(counted.length / 2)];
    await p.evaluate((id) => window.__musk.goto(id), sid);
    await p.waitForTimeout(900);
    await shot(p, `theme-${mode}-${h}-near-${tag}`);
    if (h !== 'lobby') {
      await p.evaluate(() => window.__musk.goto('door:lobby'));
      await p.waitForTimeout(250);
      await p.keyboard.press('e');
      await ready(p, 'lobby');
    }
  }
  await p.close();
}

async function toggleTest() {
  const state = (p) =>
    p.evaluate(() => {
      const sm = window.__sceneMgr;
      const r = sm.renderer;
      const f = sm.scene.fog;
      return {
        exposure: +r.toneMappingExposure.toFixed(3),
        envI: sm.scene.environmentIntensity,
        fog: f ? [f.near, f.far, f.color.getHexString()] : null,
        bg: sm.scene.background && sm.scene.background.isColor ? sm.scene.background.getHexString() : String(sm.scene.background),
        geometries: r.info.memory.geometries,
        textures: r.info.memory.textures,
        kids: sm.scene.children.length,
        theme: localStorage.getItem('musk-theme-v1'),
        btn: document.querySelector('.mk-chip-theme')?.textContent ?? null
      };
    });
  const p = await open('bright', '');
  await p.waitForSelector('.home-musk', { timeout: 20000 });
  console.log('home before   ', JSON.stringify(await state(p)));
  await p.click('.home-musk');
  await ready(p, 'lobby');
  console.log('lobby bright  ', JSON.stringify(await state(p)));
  for (const h of ['tesla', 'starlink', 'boring', 'lobby', 'optimus']) {
    if (h === 'lobby') await p.evaluate(() => window.__musk.goto('door:lobby'));
    else {
      if ((await st(p)).hall !== 'lobby') {
        await p.evaluate(() => window.__musk.goto('door:lobby'));
        await p.waitForTimeout(200);
        await p.keyboard.press('e');
        await ready(p, 'lobby');
      }
      await p.evaluate((id) => window.__musk.goto('door:' + id), h);
    }
    await p.waitForTimeout(200);
    await p.keyboard.press('e');
    await ready(p, h);
    const before = (await st(p)).player;
    await p.click('.mk-chip-theme');
    await p.waitForFunction(() => window.__musk.state().ready, null, { timeout: 15000 });
    await p.waitForTimeout(900);
    const after = (await st(p)).player;
    console.log(`${h} toggled   `, JSON.stringify(await state(p)), 'moved', Math.hypot(after.x - before.x, after.z - before.z).toFixed(3));
    await p.screenshot({ path: `shots/musk/theme-toggle-${h}-${tag}.png` });
  }
  // 체험을 연 채로 바꾸기
  const s = await st(p);
  const mid = s.stations.filter((x) => !x.extra).map((x) => x.id)[1];
  await p.evaluate((id) => window.__musk.open(id), mid);
  await p.waitForTimeout(1500);
  await p.click('.mk-chip-theme');
  await p.waitForTimeout(1500);
  console.log('toggle during exp:', JSON.stringify(await st(p).then((x) => ({ exp: x.exp, ready: x.ready, hall: x.hall }))));
  await p.evaluate(() => (location.hash = '#/'));
  await p.waitForTimeout(1500);
  console.log('home after    ', JSON.stringify(await state(p)));
  await p.evaluate(() => (location.hash = '#/lab/bike'));
  await p.waitForTimeout(3000);
  console.log('lab/bike after', JSON.stringify(await state(p)));
  await p.screenshot({ path: `shots/musk/theme-after-bike-${tag}.png` });
  await p.evaluate(() => (location.hash = '#/'));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `shots/musk/theme-after-home-${tag}.png` });
  await p.close();
}

if (modeArg === 'toggle') await toggleTest();
else for (const m of modeArg === 'both' ? ['dark', 'bright'] : [modeArg]) await run(m);
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
