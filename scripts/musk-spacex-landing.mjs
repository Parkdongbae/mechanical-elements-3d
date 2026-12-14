// 스페이스X 관 「귀환·착륙 체험」 검증·촬영: node scripts/musk-spacex-landing.mjs <할 일> [...]
//  station                       전시대 앞에서 한 장 + 그리기 호출
//  menu                          체험 열고 임무 3개 기다림 화면
//  intro <임무>                  소개 장면 몇 장(0.0 ~ 끝)
//  run <임무> <난이도> <조종> [시각…]  조종: player(키보드 흉내)·auto·none·full·demo(자동 착륙 보기). 시각(초)마다 한 장 + 결과
//  matrix                        임무 × 조종(auto·none·full) × 난이도 결과 표(빠르게)
//  exit                          체험 → 나가기 → 남은 것(DOM·훅·자리) 확인
//  크기: SIZE=390x844 (기본 1280x800)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'station', ...args] = process.argv;
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const touch = W < 700;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const errors = [];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
// 다른 작업자가 파일을 고칠 때마다 vite 가 페이지를 새로 불러 촬영이 끊긴다 → 이 페이지만 HMR 연결을 빈 모듈로 바꾼다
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
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.theme = 'dark';
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  } catch {}
});
await page.goto(BASE + '#/musk/spacex', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'spacex' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(800);

const tag = `${W}x${H}`;
const shot = async (name) => {
  const f = `shots/musk/spacex-landing-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const L = (fn, a) => page.evaluate(fn, a);
const lstate = () => L(() => window.__landing?.state());

async function openExp() {
  await L(() => window.__musk.goto('landing'));
  await page.waitForTimeout(500);
  await L(() => window.__musk.open('landing'));
  await page.waitForFunction(() => !!window.__landing, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
}

async function waitFor(cond, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await lstate();
    if (cond(s)) return s;
    await page.waitForTimeout(100);
  }
  return lstate();
}

async function frames() {
  await L(() => window.__musk.frames(true));
  await page.waitForTimeout(2000);
  return L(() => window.__musk.frames(false));
}

if (what === 'station') {
  await L(() => window.__musk.goto('landing'));
  await page.waitForTimeout(1200);
  await shot('station');
  const info = await L(() => window.__musk.info());
  console.log('info', JSON.stringify(info));
  await L(() => window.__musk.view([2.5, 3.2, -6.5], [-2, 1.3, -14]));
  await page.waitForTimeout(500);
  await shot('station-close');
} else if (what === 'menu') {
  await openExp();
  for (const m of ['falcon', 'booster', 'ship']) {
    await L((m) => {
      window.__landing.start(m, 0, false);
      window.__landing.menu();
    }, m);
    await page.waitForTimeout(2500);
    await shot(`menu-${m}`);
  }
  console.log('frames', JSON.stringify(await frames()), 'state', JSON.stringify(await lstate()));
} else if (what === 'intro') {
  const m = args[0] ?? 'falcon';
  await openExp();
  await L((m) => window.__landing.start(m, 0, false), m);
  const t0 = Date.now();
  for (const at of [0.8, 2.0, 3.3, 4.6, 6.6, 8.4]) {
    const wait = at * 1000 - (Date.now() - t0);
    if (wait > 0) await page.waitForTimeout(wait);
    const s = await lstate();
    if (s.mode !== 'intro') break;
    await shot(`intro-${m}-${at}`);
  }
} else if (what === 'run') {
  const [m = 'falcon', lv = '0', pilot = 'auto', ...times] = args;
  const speed = Number(process.env.SPEED ?? 1);
  await openExp();
  await L(([m, lv, demo]) => window.__landing.start(m, Number(lv), demo), [m, lv, pilot === 'demo']);
  await page.waitForTimeout(300);
  await L(() => window.__landing.skip());
  if (pilot !== 'demo' && pilot !== 'player') await L((p) => window.__landing.pilot(p), pilot);
  await L((k) => window.__landing.speed(k), speed);
  const ts = times.map(Number).sort((a, b) => a - b);
  for (const at of ts) {
    const s = await waitFor((s) => s.mode !== 'fly' || s.s.t >= at, 120000);
    if (s.mode !== 'fly') break;
    await shot(`run-${m}-${lv}-${pilot}-t${at}`);
    console.log('at', at, JSON.stringify(s.s), 'calls', s.calls);
  }
  const fr = await frames();
  const end = await waitFor((s) => s.mode === 'result', 150000);
  console.log('result', JSON.stringify(end.result), 'frames', JSON.stringify(fr));
  await page.waitForTimeout(Number(process.env.ENDMS ?? 600));
  await shot(`run-${m}-${lv}-${pilot}-end`);
  console.log('info', JSON.stringify(await L(() => window.__musk.info())));
  await page.waitForTimeout(2200);
  await shot(`run-${m}-${lv}-${pilot}-result`);
} else if (what === 'matrix') {
  await openExp();
  for (const m of ['falcon', 'booster', 'ship']) {
    for (const lv of [0, 1, 2]) {
      for (const pilot of ['auto', 'none', 'full']) {
        await L(([m, lv]) => window.__landing.start(m, lv, false), [m, lv]);
        await L(() => window.__landing.skip());
        await L((p) => window.__landing.pilot(p), pilot);
        await L(() => window.__landing.speed(8));
        const end = await waitFor((s) => s.mode === 'result', 60000);
        const r = end.result;
        console.log(m, lv, pilot.padEnd(4), r ? `${r.ok ? 'OK  ' : 'FAIL'} ${r.reason ?? ''} v=${r.v.toFixed(1)} tilt=${r.tilt.toFixed(1)} dx=${r.dx.toFixed(1)} fuel=${Math.round(r.fuel * 100)}% ${r.where}` : 'timeout ' + JSON.stringify(end.s));
      }
    }
  }
} else if (what === 'keys') {
  // 진짜 키보드로 조종(쉬움): 안내 속도보다 빠르거나 땅 가까우면 ↑, 옆으로 벗어나면 ← →
  const [m = 'falcon', lv = '0'] = args;
  await openExp();
  await L(([m, lv]) => window.__landing.start(m, Number(lv), false), [m, lv]);
  await page.waitForTimeout(300);
  await L(() => window.__landing.skip());
  let up = false;
  let side = '';
  let shotDone = false;
  for (let i = 0; i < 900; i++) {
    const s = await lstate();
    if (s.mode !== 'fly') break;
    const belly = s.s.phase === 'belly';
    const wantUp = belly ? s.h < 480 : s.h < 100 || s.s.vy < s.vRef - 2;
    if (wantUp !== up) {
      if (wantUp) await page.keyboard.down('ArrowUp');
      else await page.keyboard.up('ArrowUp');
      up = wantUp;
    }
    const p = s.s.x + s.s.vx * 3;
    const ws = Math.abs(p) > 3 ? (p > 0 ? 'ArrowLeft' : 'ArrowRight') : '';
    if (ws !== side) {
      if (side) await page.keyboard.up(side);
      if (ws) await page.keyboard.down(ws);
      side = ws;
    }
    if (!shotDone && s.h < 60) {
      await shot('keys-' + m + '-near');
      shotDone = true;
    }
    await page.waitForTimeout(60);
  }
  if (up) await page.keyboard.up('ArrowUp');
  if (side) await page.keyboard.up(side);
  const end = await waitFor((s) => s.mode === 'result', 30000);
  console.log('keys result', JSON.stringify(end.result));
  await page.waitForTimeout(500);
  await shot('keys-' + m + '-end');
} else if (what === 'exit') {
  const before = await L(() => window.__musk.state());
  await openExp();
  await L(() => window.__landing.start('booster', 0, true));
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  const after = await L(() => window.__musk.state());
  const left = await L(() => ({ hook: !!window.__landing, ld: document.querySelectorAll('.ld-root').length, exp: document.querySelectorAll('.mk-exp').length, layer: document.querySelector('.mk-layer')?.childElementCount ?? -1 }));
  console.log('before', JSON.stringify(before.player), 'after', JSON.stringify(after.player), 'exp', after.exp, 'left', JSON.stringify(left));
  await shot('exit');
  console.log('frames', JSON.stringify(await frames()), 'info', JSON.stringify(await L(() => window.__musk.info())));
}

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
