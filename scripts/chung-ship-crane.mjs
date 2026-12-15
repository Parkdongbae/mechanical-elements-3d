// 조선관 「골리앗 크레인」 구역 검증·촬영: node scripts/chung-ship-crane.mjs <할 일> [...]
//  room [bright|dark]          방 안 모형 몇 시점 + 그리기 호출(구역 묶음 수)
//  goliath [bright|dark]       전시대 goliath-crane 열고 주행·횡행·권상·합치기 각각 중간 촬영
//  menu                        조종 체험 첫 화면
//  demo <0|1> [speed]          시범 보기 끝까지(블록 중간·용접·진수 단계·결과 촬영)
//  fail                        보통 난이도로 직접 조종하다 일부러 빨리 내려 부딪히기 → 「무엇이 문제였나」
//  keys                        진짜 키보드로 들고 옮기기(흔들림 HUD 촬영) → 내려놓기 시도
//  exit                        체험 → 나가기 → 남은 것(DOM·훅·장면 값) 확인
//  크기: SIZE=390x844 (기본 1280x800)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'room', ...args] = process.argv;
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const touch = W < 700;
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'bright';
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/chung', { recursive: true });
const errors = [];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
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
await page.addInitScript((t) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env);
await page.goto(BASE + '#/chung/ship', { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'ship' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.waitForTimeout(1200);

const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/chung/ship-crane-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const E = (fn, a) => page.evaluate(fn, a);
const cs = () => E(() => window.__crane?.state());
async function waitFor(cond, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await cs();
    if (s && cond(s)) return s;
    await page.waitForTimeout(120);
  }
  return cs();
}
async function frames() {
  await E(() => window.__museum.frames(true));
  await page.waitForTimeout(2000);
  return E(() => window.__museum.frames(false));
}
async function openPlay() {
  await E(() => window.__museum.goto('crane-play'));
  await page.waitForTimeout(600);
  await E(() => window.__museum.open('crane-play'));
  await page.waitForFunction(() => !!window.__crane, null, { timeout: 20000 });
  await page.waitForTimeout(1800);
}

if (what === 'room') {
  const info = await E(() => window.__museum.info());
  console.log('calls(전체)', info.calls, 'crane-zone 메시', info.groups['crane-zone'], 'groups', JSON.stringify(info.groups));
  const views = {
    se: [23, 9.5, 17, 13, 4.5, -2],
    sw: [3.5, 7.5, 13, 13.5, 4, -3],
    top: [13.5, 24, 6, 13.5, 0, -2],
    north: [13.2, 2.9, -10.6, 13.6, 2.6, -16],
    low: [16.5, 2.4, 10.5, 13.5, 2.2, 2],
    hook: [17.5, 7.5, 1.5, 13.5, 5, -3.6]
  };
  for (const [k, v] of Object.entries(views)) {
    await E((v) => {
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
      window.__museum.hud(false);
    }, v);
    await page.waitForTimeout(900);
    if (k === 'se') console.log('frames', JSON.stringify(await frames()), 'calls', (await E(() => window.__museum.info())).calls);
    await shot(`room-${k}`);
  }
  await E(() => window.__museum.release?.());
  await E(() => window.__museum.hud(true));
  await E(() => window.__museum.goto('crane-play'));
  await page.waitForTimeout(1200);
  await shot('room-near-play');
  await E(() => window.__museum.goto('goliath-crane'));
  await page.waitForTimeout(1200);
  await shot('room-near-goliath');
} else if (what === 'goliath') {
  await E(() => window.__museum.goto('goliath-crane'));
  await page.waitForTimeout(600);
  await E(() => window.__museum.open('goliath-crane'));
  await page.waitForTimeout(2200);
  await shot('goliath-open');
  const btns = await page.locator('.mk-exp .mk-btn').allTextContents();
  console.log('buttons', JSON.stringify(btns));
  for (let i = 0; i < 4; i++) {
    await page.locator('.mk-exp .mk-btn').nth(i).click();
    await page.waitForTimeout(i === 2 ? 5000 : 6500);
    await shot(`goliath-move${i}`);
    await page.locator('.mk-exp .mk-btn').nth(4).click();
    await page.waitForTimeout(9000);
  }
  console.log('frames', JSON.stringify(await frames()));
} else if (what === 'menu') {
  await openPlay();
  await page.waitForTimeout(2500);
  await shot('play-menu');
  console.log('frames', JSON.stringify(await frames()), 'state', JSON.stringify(await cs()));
} else if (what === 'demo') {
  const lv = Number(args[0] ?? 0);
  const sp = Number(args[1] ?? 4);
  await openPlay();
  await E(([lv]) => window.__crane.start(lv, true), [lv]);
  await page.waitForTimeout(1500);
  await shot(`demo${lv}-start`);
  await E((k) => window.__crane.speed(k), sp);
  let lastIdx = -1;
  let shotMid = false;
  let shotWeld = false;
  const t0 = Date.now();
  const seen = new Set();
  while (Date.now() - t0 < 600000) {
    const s = await cs();
    if (!s) break;
    if (s.idx !== lastIdx) {
      lastIdx = s.idx;
      shotMid = false;
      shotWeld = false;
      console.log('block', s.idx, 'period', s.period, 'target', JSON.stringify(s.target));
    }
    if (!shotMid && s.mode === 'play' && s.pilot === 'move' && (s.idx === 0 || s.idx === 4)) {
      await E(() => window.__crane.speed(1));
      await page.waitForTimeout(1500);
      await shot(`demo${lv}-b${s.idx}-move`);
      if (s.idx === 0) {
        await E(() => window.__crane.view(true));
        await page.waitForTimeout(1600);
        await shot(`demo${lv}-b${s.idx}-top`);
        await E(() => window.__crane.view(false));
      }
      await E((k) => window.__crane.speed(k), sp);
      shotMid = true;
    }
    if (!shotWeld && s.mode === 'place' && (s.idx === 0 || s.idx === 2)) {
      await E(() => window.__crane.speed(1));
      await page.waitForTimeout(1300);
      await shot(`demo${lv}-b${s.idx}-weld`);
      await E((k) => window.__crane.speed(k), sp);
      shotWeld = true;
      console.log('placed', s.idx, 'errs', JSON.stringify(s.stats.errs), 'fails', s.stats.fails);
    }
    if (s.mode === 'launch') {
      const ph = s.launchT < 3 ? 0 : !s.floated ? 1 : s.launchT < 20 ? 2 : s.launchT < 26 ? 3 : 4;
      if (!seen.has(ph) && (ph === 0 || s.launchT > [0, 10, 16, 23, 36][ph])) {
        seen.add(ph);
        await E(() => window.__crane.speed(1));
        await page.waitForTimeout(700);
        await shot(`demo${lv}-launch${ph}`);
        console.log('launch', ph, s.launchT, 'floated', s.floated);
        await E((k) => window.__crane.speed(k), Math.min(sp, 3));
      }
    }
    if (s.mode === 'result') break;
    if (Date.now() - (globalThis.__lastLog ?? 0) > 8000) {
      globalThis.__lastLog = Date.now();
      console.log('tick', JSON.stringify({ mode: s.mode, idx: s.idx, pilot: s.pilot, resting: s.resting, pos: s.pos, err: s.err, amp: s.amp, L: s.L, cue: s.cue, launchT: s.launchT }));
    }
    await page.waitForTimeout(150);
  }
  const end = await cs();
  console.log('end', JSON.stringify({ mode: end.mode, placed: end.placed, stats: end.stats }));
  await page.waitForTimeout(1500);
  await shot(`demo${lv}-result`);
  console.log('frames', JSON.stringify(await frames()), 'calls', end.calls);
} else if (what === 'fail') {
  await openPlay();
  await E(() => window.__crane.start(1, false));
  await page.waitForTimeout(800);
  // 들어 올린 뒤(감기) 운반차 위로 세게 풀어 내린다
  await page.keyboard.down('q');
  await page.waitForTimeout(3500);
  await page.keyboard.up('q');
  await page.waitForTimeout(400);
  console.log('lifted', JSON.stringify(await cs()));
  await page.keyboard.down('e');
  const s = await waitFor((s) => s.mode === 'crash', 25000);
  await page.keyboard.up('e');
  console.log('crash', JSON.stringify({ mode: s.mode, crash: s.crash, fails: s.stats.fails }));
  await page.waitForTimeout(700);
  await shot('fail-drop');
  // 이 블록 다시 → 옆으로 크게 흔들어 다리에 부딪히기(횡행 끝까지)
  await E(() => window.__crane.retry());
  await page.waitForTimeout(600);
  await page.keyboard.down('q');
  await page.waitForTimeout(2500);
  await page.keyboard.up('q');
  await page.keyboard.down('s');
  const s2 = await waitFor((s) => s.mode === 'crash' || s.tz > 47.5, 30000);
  await page.keyboard.up('s');
  console.log('after traverse', JSON.stringify({ mode: s2.mode, crash: s2.crash, tz: s2.tz, sway: s2.sway, cue: s2.cue }));
  await page.waitForTimeout(3000);
  const s3 = await cs();
  console.log('later', JSON.stringify({ mode: s3.mode, crash: s3.crash, sway: s3.sway, cue: s3.cue, pos: s3.pos }));
  await shot('fail-side');
} else if (what === 'keys') {
  await openPlay();
  await E(() => window.__crane.start(0, false));
  await page.waitForTimeout(800);
  await page.keyboard.down('q');
  await page.waitForTimeout(4200);
  await page.keyboard.up('q');
  // 주행 왼쪽(목표 쪽)으로 급히 갔다 급히 멈춤
  await page.keyboard.down('a');
  await page.waitForTimeout(4000);
  await page.keyboard.up('a');
  await page.waitForTimeout(500);
  await shot('keys-sway');
  console.log('after stop', JSON.stringify(await cs()));
  await page.keyboard.down('w');
  await page.waitForTimeout(5000);
  await page.keyboard.up('w');
  await page.waitForTimeout(3000);
  console.log('mid', JSON.stringify(await cs()));
  await shot('keys-mid');
} else if (what === 'exit') {
  const before = await E(() => window.__museum.state());
  const infoBefore = await E(() => window.__museum.info());
  await openPlay();
  await E(() => window.__crane.start(0, true));
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1800);
  const after = await E(() => window.__museum.state());
  const left = await E(() => ({ hook: !!window.__crane, cr: document.querySelectorAll('.cr-root').length, exp: document.querySelectorAll('.mk-exp').length }));
  const infoAfter = await E(() => window.__museum.info());
  console.log('before', JSON.stringify(before.player), 'after', JSON.stringify(after.player), 'exp', after.exp, 'left', JSON.stringify(left));
  console.log('scene before', JSON.stringify({ exposure: infoBefore.exposure, fog: infoBefore.fog, shadow: infoBefore.shadow, kids: infoBefore.sceneKids }), 'after', JSON.stringify({ exposure: infoAfter.exposure, fog: infoAfter.fog, shadow: infoAfter.shadow, kids: infoAfter.sceneKids }));
  await shot('exit');
}

console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
