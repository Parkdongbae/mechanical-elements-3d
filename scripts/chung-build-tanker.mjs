// 건설관 유조선 공법 구역 촬영·검증: node scripts/chung-build-tanker.mjs [room|scene|demo|fail|manual|all] [크기] [밝기]
//  room   : 방 안 세 전시대(먼 시점·가까이·체험 열기) + 벽 패널
//  scene  : 전용 장면 1단계(돌이 쓸려 감)·2단계 첫 화면
//  fail   : 2단계에서 일부러 세게 들이받기 → 실패 카드, 다시 하기
//  manual : 2단계를 키보드(W·S·A·D)로 직접 조종해 대기(보통) → 3·4·5단계 단추로 끝까지 → 결과
//  demo   : 「시범 보기」로 처음부터 끝까지(단계마다 촬영)
//  all    : 위 모두
//  cam:x,y,z,tx,ty,tz,이름 : 방 안 고정 시점 한 장
// 그림은 shots/chung/tanker-*.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const mode = process.argv[2] ?? 'all';
const size = process.argv[3] ?? '1280x800';
const env = process.argv[4] ?? 'bright';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/chung', { recursive: true });
const tag = `${W}x${H}-${env}`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];

async function open() {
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
  page.on('pageerror', (e) => errors.push(`${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', t);
    } catch {}
  }, env === 'dark' ? 'dark' : 'bright');
  await page.goto(BASE + '#/chung/build', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(900);
  return page;
}

const shot = async (p, name) => {
  const f = `shots/chung/tanker-${name}-${tag}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const ts = (p) => p.evaluate(() => window.__tanker?.state());
const info = async (p, label) => {
  const i = await p.evaluate(() => window.__museum.info());
  console.log(label, 'calls', i?.calls, 'tris', i?.triangles);
  if (i?.groups) {
    // 내 전시대 묶음(받침 포함)의 그릴 것 수
    const mine = Object.entries(i.groups).filter(([k]) => /build-seosan|build-ballast/.test(k));
    if (mine.length) console.log(label, 'my stations', JSON.stringify(Object.fromEntries(mine)), 'sum', mine.reduce((a, [, n]) => a + n, 0));
  }
};
async function waitFor(p, fn, arg, ms = 60000) {
  await p.waitForFunction(fn, arg, { timeout: ms, polling: 200 });
}

async function openScene(p) {
  await p.evaluate(() => window.__museum.goto('build-seosan-tanker'));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__museum.open('build-seosan-tanker'));
  await waitFor(p, () => !!window.__tanker);
  await p.waitForTimeout(1500);
}

async function room(p) {
  await p.evaluate(() => window.__museum.hud(false));
  await p.evaluate(() => window.__museum.view([15, 7.5, 9.5], [15, 0.9, -5]));
  await p.waitForTimeout(1500);
  await info(p, 'room-zone');
  await shot(p, 'room-wide');
  await p.evaluate(() => window.__museum.view([15, 3.2, -9], [15, 2.6, -16]));
  await p.waitForTimeout(900);
  await shot(p, 'room-panels');
  await p.evaluate(() => window.__museum.view([17.6, 2.6, 1.6], [17.6, 0.6, -2.6]));
  await p.waitForTimeout(900);
  await shot(p, 'room-diorama');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
  for (const id of ['build-seosan-gap', 'build-ballast']) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await p.waitForTimeout(600);
    await p.evaluate((i) => window.__museum.open(i), id);
    await p.waitForTimeout(1800);
    if (id === 'build-seosan-gap') {
      await p.locator('.mk-exp input[type=range]').fill('30');
      await p.locator('.mk-exp input[type=range]').dispatchEvent('input');
      await p.waitForTimeout(1200);
    } else {
      await p.locator('.mk-exp input[type=range]').fill('100');
      await p.locator('.mk-exp input[type=range]').dispatchEvent('input');
      await p.waitForTimeout(6000);
    }
    await shot(p, `open-${id}`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1000);
  }
  const s = await p.evaluate(() => window.__museum.state());
  console.log('after room: exp', s.exp, 'player', JSON.stringify(s.player));
}

async function sceneBasic(p) {
  await openScene(p);
  await shot(p, 's1-start');
  await info(p, 'scene');
  await p.evaluate(() => {
    window.__tanker.act('big');
    window.__tanker.act('dump');
  });
  await p.waitForTimeout(3600);
  await shot(p, 's1-dumping');
  await waitFor(p, () => window.__tanker.state().phase === 'done', null, 20000);
  await p.waitForTimeout(800);
  await shot(p, 's1-swept');
  console.log('s1', JSON.stringify(await ts(p)));
  await p.evaluate(() => window.__tanker.act('next'));
  await p.waitForTimeout(2500);
  await shot(p, 's2-start');
}

async function failRun(p) {
  if (!(await ts(p))) await openScene(p);
  await p.evaluate(() => window.__tanker.go(2));
  await p.evaluate(() => window.__tanker.level(1));
  await p.evaluate(() => {
    window.__tanker.drive(1, 0);
    window.__tanker.speed(3);
  });
  await waitFor(p, () => window.__tanker.state().phase === 'fail', null, 90000);
  await p.evaluate(() => window.__tanker.speed(1));
  await p.waitForTimeout(2200);
  const s = await ts(p);
  console.log('fail', JSON.stringify(s));
  await shot(p, 's2-fail');
  await p.evaluate(() => window.__tanker.drive(null));
  await p.click('.tk-box button.p');
  await p.waitForTimeout(800);
  console.log('after retry', JSON.stringify(await ts(p)));
}

/** 학생처럼 키보드로 조종(간단한 되먹임) */
async function manualRun(p) {
  if (!(await ts(p))) await openScene(p);
  await p.evaluate(() => window.__tanker.level(1));
  await p.evaluate(() => window.__tanker.go(2));
  await p.evaluate(() => window.__tanker.speed(2));
  const held = { KeyA: false, KeyD: false, KeyW: false, KeyS: false };
  const set = async (k, on) => {
    if (held[k] === on) return;
    held[k] = on;
    if (on) await p.keyboard.down(k);
    else await p.keyboard.up(k);
  };
  let shotMid = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const s = await ts(p);
    if (s.step !== 2 || s.phase !== 'run') break;
    const { x, z, psiDeg, v } = s.ship;
    const psi = (psiDeg * Math.PI) / 180;
    const far = Math.abs(x) > 90;
    const psiD = Math.abs(x) > 12 ? Math.max(-0.16, Math.min(0.16, -(z + (far ? 125 : 105)) * 0.012)) : 0;
    const vT = far ? Math.max(-1, Math.min(7, 0.035 * -x)) : Math.max(-1.5, Math.min(1.5, -0.05 * x));
    const e = psiD - psi;
    await set('KeyD', e > 0.012);
    await set('KeyA', e < -0.012);
    await set('KeyW', v < vT - 0.25);
    await set('KeyS', v > vT + 0.25);
    if (!shotMid && x > -260) {
      shotMid = true;
      await shot(p, 's2-manual-mid');
    }
    await p.waitForTimeout(80);
  }
  for (const k of Object.keys(held)) await set(k, false);
  await p.evaluate(() => window.__tanker.speed(1));
  const s2 = await ts(p);
  console.log('manual s2', JSON.stringify(s2));
  await p.waitForTimeout(1500);
  await shot(p, `s2-manual-${s2.phase}`);
  if (s2.phase !== 'done') return;
  await p.click('.mk-exp .mk-btn-primary');
  await p.waitForTimeout(1500);
  await p.click('.mk-exp .mk-btn-primary'); // 물 채우기
  await p.evaluate(() => window.__tanker.speed(3));
  await p.waitForTimeout(2500);
  await shot(p, 's3-sinking');
  await waitFor(p, () => window.__tanker.state().phase === 'done', null, 60000);
  await p.evaluate(() => window.__tanker.speed(1));
  await p.waitForTimeout(1500);
  await shot(p, 's3-grounded');
  console.log('s3', JSON.stringify(await ts(p)));
  await p.click('.mk-exp .mk-btn-primary');
  await p.waitForTimeout(1200);
  for (let i = 0; i < 14; i++) {
    await p.click('.mk-exp .mk-btn-primary', { timeout: 2000 }).catch(() => {});
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(6000);
  await shot(p, 's4-filling');
  await waitFor(p, () => window.__tanker.state().phase === 'done', null, 60000);
  await p.waitForTimeout(1500);
  await shot(p, 's4-done');
  console.log('s4', JSON.stringify(await ts(p)));
  await p.click('.mk-exp .mk-btn-primary');
  await p.waitForTimeout(1200);
  await p.click('.mk-exp .mk-btn-primary'); // 물 빼기
  await p.evaluate(() => window.__tanker.speed(3));
  await waitFor(p, () => window.__tanker.state().towT > 0.3, null, 60000);
  await p.evaluate(() => window.__tanker.speed(1));
  await shot(p, 's5-tow');
  await waitFor(p, () => window.__tanker.state().step === 6, null, 60000);
  await p.waitForTimeout(1500);
  await shot(p, 's6-result');
  console.log('result', JSON.stringify(await ts(p)));
}

async function demoRun(p) {
  if (!(await ts(p))) await openScene(p);
  await p.evaluate(() => window.__tanker.go(1));
  await p.evaluate(() => window.__tanker.level(0));
  await p.evaluate(() => window.__tanker.demo(true));
  await p.evaluate(() => window.__tanker.speed(2));
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const s = await ts(p);
    if (!s) break;
    const key = `${s.step}-${s.phase}`;
    if (!seen.has(key)) {
      seen.add(key);
      console.log('demo', key, JSON.stringify({ ship: s.ship, tank: s.tank, loads: s.loads, open: s.open }));
      if (['2-run', '3-done', '4-done', '6-run'].includes(key)) {
        await p.waitForTimeout(key === '6-run' ? 1500 : 600);
        await shot(p, `demo-${key}`);
      }
    }
    if (s.step === 2 && s.phase === 'run' && !seen.has('2-mid') && s.ship.x > -150) {
      seen.add('2-mid');
      await shot(p, 'demo-2-mid');
    }
    if (s.step === 4 && s.loads === 3 && !seen.has('4-mid')) {
      seen.add('4-mid');
      await shot(p, 'demo-4-mid');
    }
    if (s.step === 5 && s.towT > 0.4 && !seen.has('5-tow')) {
      seen.add('5-tow');
      await shot(p, 'demo-5-tow');
    }
    if (s.step === 6) break;
    await p.waitForTimeout(150);
  }
  console.log('demo end', JSON.stringify(await ts(p)));
  await p.evaluate(() => window.__tanker.speed(1));
}

const p = await open();
if (mode.startsWith('cam:')) {
  // cam:x,y,z,tx,ty,tz[,이름] — 방 안 고정 시점 한 장
  const v = mode.slice(4).split(',');
  const n = v.slice(0, 6).map(Number);
  await p.evaluate(() => window.__museum.hud(false));
  await p.evaluate((n) => window.__museum.view([n[0], n[1], n[2]], [n[3], n[4], n[5]]), n);
  await p.waitForTimeout(1500);
  await info(p, 'cam');
  await shot(p, `cam-${v[6] ?? 'x'}`);
}
if (mode === 'room' || mode === 'all') await room(p);
if (mode === 'scene' || mode === 'all') await sceneBasic(p);
if (mode === 'fail' || mode === 'all') await failRun(p);
if (mode === 'manual' || mode === 'all') await manualRun(p);
if (mode === 'demo' || mode === 'all') await demoRun(p);
if (await ts(p)) {
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
  const s = await p.evaluate(() => window.__museum.state());
  console.log('closed: exp', s.exp, 'hook', await p.evaluate(() => !!window.__tanker));
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
