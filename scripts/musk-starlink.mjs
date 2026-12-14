// 스타링크 관 촬영·검증: node scripts/musk-starlink.mjs [what] [크기]
//  what: all(기본) | first | wide | earth | sat | connect | latency | phased | phone | deploy | reentry | quiz | stations
// 그림은 shots/musk/starlink-*.png. 주소는 MUSK_URL 또는 http://localhost:5274/
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'all', size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
});
// 다른 작업자의 저장으로 vite 가 페이지를 새로 고치지 않게 HMR 연결을 빈 모듈로 바꾼다(musk-spacex-check.mjs 와 같은 방법).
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
await page.addInitScript(() => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.theme = 'dark';
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
});
const boot = async () => {
  await page.goto(BASE + '#/musk/starlink', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'starlink' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
  await page.waitForTimeout(900);
};
await boot();
const section = async (name, fn) => {
  for (let k = 0; k < 3; k++) {
    try {
      await fn();
      return;
    } catch (e) {
      console.log(`(${name} 다시 시도: ${String(e).split('\n')[0]})`);
      await boot().catch(() => {});
    }
  }
};
const tag = `${W}x${H}`;
const shot = async (name) => {
  const f = `shots/musk/starlink-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const ev = (fn, a) => page.evaluate(fn, a);
const measure = async (label, ms = 2000) => {
  await ev(() => window.__musk.frames(true));
  await page.waitForTimeout(ms);
  const f = await ev(() => window.__musk.frames(false));
  const i = await ev(() => window.__musk.info());
  console.log(label, 'fps', f.fps, 'avg', f.avg, 'calls', i.calls, 'tris', i.triangles);
};
const open = async (id) => {
  await ev((id) => window.__musk.goto(id), id);
  await page.waitForTimeout(400);
  await ev((id) => window.__musk.open(id), id);
  await page.waitForTimeout(1900);
};
const close = async () => {
  await ev(() => window.__musk.close());
  await page.waitForTimeout(1100);
};
const click = async (text, n = 0) => {
  await page.locator('.mk-exp button', { hasText: text }).nth(n).click();
};
const all = what === 'all';
const want = (w) => all || what === w;

if (want('first')) await section('first', async () => {
  await measure('first');
  await shot('first');
});
// 로비 문으로 들어서는 첫 화면(실제 학생이 보는 첫인상)
if (want('fromlobby')) await section('fromlobby', async () => {
  await page.goto(BASE + '#/musk', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'lobby' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
  await page.waitForTimeout(600);
  await ev(() => window.__musk.goto('door:starlink'));
  await page.waitForTimeout(300);
  await ev(() => window.__musk.interact());
  await page.waitForFunction(() => window.__musk.state().ready && window.__musk.state().hall === 'starlink' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  if (process.env.LOOK) {
    const [p, d] = process.env.LOOK.split(',').map(Number);
    await ev(([p, d]) => window.__musk.look(0, p, d), [p, d]);
    await page.waitForTimeout(600);
  }
  console.log('cam', JSON.stringify((await ev(() => window.__musk.state())).cam), 'fov', (await ev(() => window.__musk.state())).fov);
  await shot('fromlobby');
  console.log('player', JSON.stringify((await ev(() => window.__musk.state())).player));
});
// 지구를 여러 방향에서(대륙 윤곽 확인): 카메라를 지구 둘레 8방향 + 위·아래
if (want('globe')) await section('globe', async () => {
  await ev(() => window.__musk.hud(false));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    await ev((a) => window.__musk.view([Math.sin(a) * 9, 4.1, Math.cos(a) * 9], [0, 4.1, 0]), a);
    await page.waitForTimeout(500);
    await shot('globe-' + k);
  }
  await ev(() => window.__musk.view([0.01, 13, 0.01], [0, 4.1, 0]));
  await page.waitForTimeout(500);
  await shot('globe-top');
  await ev(() => window.__musk.release());
  await ev(() => window.__musk.hud(true));
});
if (want('wide')) await section('wide', async () => {
  await ev(() => window.__musk.view([0, 6.5, 14.8], [0, 3.6, 0]));
  await ev(() => window.__musk.hud(false));
  await page.waitForTimeout(1000);
  await measure('wide');
  await shot('wide');
  await ev(() => window.__musk.view([10, 2.2, 9], [0, 4.5, 0]));
  await page.waitForTimeout(800);
  await shot('wide2');
  await ev(() => window.__musk.view([0.5, 1.6, 8.5], [0, 4.6, 0]));
  await page.waitForTimeout(800);
  await shot('under');
  await ev(() => window.__musk.release());
  await ev(() => window.__musk.hud(true));
});
if (want('stations')) await section('stations', async () => {
  const ids = ['satellite-model', 'connect-trail', 'height-latency', 'phased-array', 'phone-direct', 'starship-deploy', 'sat-reentry', 'quiz'];
  for (let k = 0; k < ids.length; k++) {
    const id = ids[k];
    await ev((id) => window.__musk.goto(id), id);
    await page.waitForTimeout(900);
    await shot('near-' + id);
    // 전시물 근접(방 가운데 쪽에서 전시대를 봄, HUD 숨김) — index.ts 의 ringAngle 과 같은 식
    const a = Math.PI / 2 + 0.78 + k * ((Math.PI * 2 - 1.56) / 7);
    await ev(() => window.__musk.hud(false));
    await ev(([a]) => window.__musk.view([Math.cos(a) * 8.2, 1.85, Math.sin(a) * 8.2], [Math.cos(a) * 10.8, 1.25, Math.sin(a) * 10.8]), [a]);
    await page.waitForTimeout(700);
    await shot('close-' + id);
    await ev(() => window.__musk.release());
    await ev(() => window.__musk.hud(true));
  }
});
// 벽 패널 3장 정면
if (want('panels')) await section('panels', async () => {
  const ra = (k) => Math.PI / 2 + 0.78 + k * ((Math.PI * 2 - 1.56) / 7);
  await ev(() => window.__musk.hud(false));
  for (const [name, k, y] of [['path', 1.5, 2.35], ['glance', 3.5, 2.6], ['low', 5.5, 2.35]]) {
    const st = (Math.PI * 2) / 24;
    const a = (Math.round(((ra(Math.floor(k)) + ra(Math.ceil(k))) / 2) / st - 0.5) + 0.5) * st; // index.ts 와 같게 빛기둥 사이로 맞춤
    await ev(([a, y]) => window.__musk.view([Math.cos(a) * 12.4, y, Math.sin(a) * 12.4], [Math.cos(a) * 16, y, Math.sin(a) * 16]), [a, y]);
    await page.waitForTimeout(700);
    await shot('panel-' + name);
  }
  await ev(() => window.__musk.release());
  await ev(() => window.__musk.hud(true));
});
if (want('earth')) await section('earth', async () => {
  await open('earth-dome');
  await measure('earth exp');
  await shot('earth-open');
  await click('위성 하나 따라 보기');
  await click('궤도 선 보기');
  await page.waitForTimeout(1500);
  await shot('earth-follow');
  await click('아래에서');
  await page.waitForTimeout(1500);
  await shot('earth-below');
  await close();
});
if (want('sat')) await section('sat', async () => {
  await open('satellite-model');
  await shot('sat-open');
  await click('접기');
  await page.waitForTimeout(1600);
  await shot('sat-folding');
  await page.waitForTimeout(2200);
  await shot('sat-folded');
  await click('펼치기');
  await page.waitForTimeout(1800);
  await shot('sat-unfolding');
  await close();
});
if (want('connect')) await section('connect', async () => {
  await open('connect-trail');
  await page.waitForTimeout(1500);
  await measure('connect');
  await shot('connect-1');
  await page.locator('.mk-exp .mk-exp-seg').nth(0).locator('button').nth(1).click();
  await page.waitForTimeout(2500);
  await shot('connect-antarctic');
  await page.locator('.mk-exp .mk-exp-seg').nth(0).locator('button').nth(6).click();
  await page.locator('.mk-exp .mk-exp-seg').nth(1).locator('button').nth(7).click();
  await page.waitForTimeout(4000);
  await shot('connect-atlantic');
  await close();
  console.log('after close', JSON.stringify((await ev(() => window.__musk.state())).player));
});
if (want('latency')) await section('latency', async () => {
  await open('height-latency');
  await page.waitForTimeout(800);
  await shot('latency-leo');
  await click('정지궤도');
  await page.waitForTimeout(2500);
  await measure('latency');
  await shot('latency-geo');
  await close();
});
if (want('phased')) await section('phased', async () => {
  await open('phased-array');
  await page.waitForTimeout(1000);
  await measure('phased');
  await shot('phased-1');
  await page.locator('.mk-exp input[type=range]').fill('0.6');
  await page.waitForTimeout(1500);
  await shot('phased-steer');
  await click('자동으로 따라가기');
  await page.waitForTimeout(3000);
  await shot('phased-auto');
  await close();
});
if (want('phone')) await section('phone', async () => {
  await open('phone-direct');
  await shot('phone-open');
  await click('집 접시 안테나');
  await page.waitForTimeout(800);
  await shot('phone-dish');
  await close();
});
if (want('deploy')) await section('deploy', async () => {
  await open('starship-deploy');
  await page.waitForTimeout(2500);
  await shot('deploy-open');
  await page.waitForTimeout(3000);
  await shot('deploy-later');
  await close();
});
if (want('reentry')) await section('reentry', async () => {
  await open('sat-reentry');
  await page.waitForTimeout(1500);
  await shot('reentry-1');
  await page.waitForTimeout(4000);
  await shot('reentry-2');
  await page.waitForTimeout(1300);
  await shot('reentry-3');
  await page.waitForTimeout(1300);
  await shot('reentry-4');
  await close();
});
if (want('quiz')) await section('quiz', async () => {
  await ev(() => window.__musk.goto('quiz'));
  await page.waitForTimeout(500);
  await ev(() => window.__musk.interact());
  await page.waitForTimeout(1200);
  await shot('quiz');
});
// 나갔다가 다른 실험·홈이 정상인지
if (what === 'leave') await section('leave', async () => {
  await ev(() => { location.hash = '#/lab/bike'; });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `shots/musk/starlink-leave-bike-${tag}.png` });
  await ev(() => { location.hash = '#/'; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `shots/musk/starlink-leave-home-${tag}.png` });
  console.log('leave shots done');
});
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
