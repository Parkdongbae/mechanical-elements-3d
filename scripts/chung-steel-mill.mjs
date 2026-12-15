// 제철관 「쇳물에서 자동차 문짝까지」 구역 검증·촬영: node scripts/chung-steel-mill.mjs <할 일> [...]
//  room [bright|dark]       방 안 큰 라인·네 단계 모형·벽 패널 몇 시점 + 그리기 호출
//  menu [bright|dark]       체험 첫 화면
//  demo <0|1> [speed]       시범 보기 끝까지(단계마다 촬영, 결과 카드)
//  play                     쉬움으로 직접 해 보기(키보드·단추로 네 단계 통과)
//  fail                     보통으로 일부러 실패: 산소 오래 불기 → 다시 → 넘침 → 다시 → 롤 한 번에 많이 줄이기(물림) → 식은 판 세게(갈라짐)
//  exit                     체험 → 나가기 → 남은 것 확인
//  크기: SIZE=390x844 (기본 1280x800)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'room', ...args] = process.argv;
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const touch = W < 700;
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'bright';
const nums = args.filter((a) => a !== 'dark' && a !== 'bright');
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
await page.goto(BASE + '#/chung/steel', { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'steel' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.waitForTimeout(2500);

const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/chung/steel-mill-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const E = (fn, a) => page.evaluate(fn, a);
const ms = () => E(() => window.__mill?.state());
async function waitFor(cond, ms_) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms_) {
    const s = await ms();
    if (s && cond(s)) return s;
    await page.waitForTimeout(120);
  }
  return ms();
}
async function frames() {
  await E(() => window.__museum.frames(true));
  await page.waitForTimeout(2000);
  return E(() => window.__museum.frames(false));
}
async function openPlay() {
  await E(() => window.__museum.goto('steel-slab-journey'));
  await page.waitForTimeout(800);
  await E(() => window.__museum.open('steel-slab-journey'));
  await page.waitForFunction(() => !!window.__mill, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
}
const btn = (text) => page.locator('.mk-exp button', { hasText: text }).first();

if (what === 'room') {
  const info = await E(() => window.__museum.info());
  console.log('calls(전체)', info.calls, 'groups', JSON.stringify(info.groups));
  const views = {
    wide: [3.5, 6.5, 9.5, 14.5, 2.0, -6.5],
    se: [21, 5.2, 4.5, 13, 2.2, -6.5],
    near: [12.0, 2.4, -2.8, 12.6, 2.0, -7.2],
    stand: [9.2, 3.0, -3.6, 10.9, 2.2, -7.0],
    coiler: [19.0, 2.6, -2.6, 20.4, 1.4, -7.0],
    ov: [14.0, 2.6, 4.5, 14.0, 1.2, -1.2],
    ovl: [10.5, 2.0, 1.4, 10.5, 1.3, -1.2],
    panel: [17.0, 2.4, 4.6, 22, 2.3, 4.6],
    top: [14, 22, 2, 14, 0, -5]
  };
  for (const [k, v] of Object.entries(views)) {
    await E((v) => {
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
      window.__museum.hud(false);
    }, v);
    await page.waitForTimeout(1200);
    if (k === 'wide') console.log('frames', JSON.stringify(await frames()), 'calls', (await E(() => window.__museum.info())).calls);
    await shot(`room-${k}`);
  }
  await E(() => window.__museum.release?.());
  await E(() => window.__museum.hud(true));
  await E(() => window.__museum.goto('steel-slab-journey'));
  await page.waitForTimeout(1500);
  await shot('room-near-station');
} else if (what === 'menu') {
  await openPlay();
  await shot('menu');
  console.log('frames', JSON.stringify(await frames()), 'state', JSON.stringify(await ms()));
} else if (what === 'demo') {
  const lv = Number(nums[0] ?? 0);
  const sp = Number(nums[1] ?? 2);
  await openPlay();
  await E(([lv]) => window.__mill.start(lv, true), [lv]);
  await page.waitForTimeout(1200);
  await E((k) => window.__mill.speed(k), sp);
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 420000) {
    const s = await ms();
    if (!s) break;
    let key = s.mode + (s.mode === 'rolling' ? ':' + Math.min(4, s.passed) : '') + (s.mode === 'finish' ? ':' + s.sub : '');
    if (s.mode === 'charge' && s.modeT > 2.6) key = 'charge:pour';
    if (s.mode === 'bof' && s.carbon < 55) key = 'bof:blow';
    if (s.mode === 'pour' && s.modeT > 3.2) key = 'pour:stream';
    if (s.mode === 'cast' && s.prog > 0.5) key = 'cast:mid';
    if (s.mode === 'finish' && s.sub === 'press' && s.modeT > 0) key = 'finish:press';
    if (!seen.has(key)) {
      seen.add(key);
      await E(() => window.__mill.speed(1));
      await page.waitForTimeout(s.mode === 'rolling' ? 300 : 1200);
      await shot(`demo${lv}-${key.replace(':', '-')}`);
      console.log('step', key, JSON.stringify({ carbon: s.carbon, level: s.level, ls: s.ls, heat: s.heat, gaps: s.gaps, outs: s.outs, head: s.head, calls: s.calls }));
      await E((k) => window.__mill.speed(k), sp);
    }
    if (s.mode === 'result') break;
    await page.waitForTimeout(150);
  }
  const end = await ms();
  console.log('end', JSON.stringify(end));
  await page.waitForTimeout(1500);
  await shot(`demo${lv}-result`);
  console.log('frames', JSON.stringify(await frames()));
} else if (what === 'play') {
  await openPlay();
  await E(() => window.__mill.start(0, false));
  await page.waitForTimeout(1000);
  await waitFor((s) => s.mode === 'bof', 30000);
  await shot('play-bof-ready');
  await page.keyboard.press('Space');
  const s1 = await waitFor((s) => s.mode === 'bof' && s.carbon < 20, 60000);
  await page.keyboard.press('Space');
  console.log('stopped', s1.carbon);
  await page.waitForTimeout(400);
  await shot('play-bof-stopped');
  await page.keyboard.press('Enter');
  await waitFor((s) => s.mode === 'cast', 60000);
  await page.waitForTimeout(1500);
  await shot('play-cast');
  // 쉬움: 들어오는 양 그대로 → 빠르기 1.2 근처로 두면 된다
  const s2 = await waitFor((s) => s.mode !== 'cast', 90000);
  console.log('after cast', s2.mode, s2.level, s2.fail);
  await waitFor((s) => s.mode === 'roll-setup', 60000);
  await page.waitForTimeout(1500);
  await shot('play-roll-setup');
  // 키보드로 간격: 1번 스탠드 고르고 ← 로 줄이기
  await E(() => window.__mill.setPlan(2, [110, 70, 50, 39]));
  await page.waitForTimeout(800);
  await shot('play-roll-plan');
  await page.keyboard.press('Enter');
  await waitFor((s) => s.mode === 'rolling' && s.passed >= 2, 60000);
  await shot('play-rolling');
  await waitFor((s) => s.mode === 'finish', 90000);
  await page.waitForTimeout(1200);
  await shot('play-finish');
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(3500);
    await page.keyboard.press('Space');
  }
  await waitFor((s) => s.mode === 'result', 60000);
  await page.waitForTimeout(1500);
  await shot('play-result');
  console.log('end', JSON.stringify(await ms()));
} else if (what === 'fail') {
  await openPlay();
  await E(() => window.__mill.start(1, false));
  await waitFor((s) => s.mode === 'bof', 30000);
  await page.keyboard.press('Space');
  const f1 = await waitFor((s) => s.mode === 'fail', 60000);
  console.log('fail1', f1.fail);
  await page.waitForTimeout(800);
  await shot('fail-lowcarbon');
  await btn('이 단계 다시').click();
  await page.waitForTimeout(800);
  // 붓기를 바로(탄소 많음)
  await page.keyboard.press('Enter');
  const f2 = await waitFor((s) => s.mode === 'fail', 20000);
  console.log('fail2', f2.fail);
  await shot('fail-highcarbon');
  // 주조로 건너뛰어 너무 느리게
  await E(() => window.__mill.jump(1));
  await waitFor((s) => s.mode === 'cast', 20000);
  await E(() => window.__mill.castSpeed(0.4));
  const f3 = await waitFor((s) => s.mode === 'fail', 60000);
  console.log('fail3', f3.fail, f3.level);
  await page.waitForTimeout(600);
  await shot('fail-overflow');
  await btn('이 단계 다시').click();
  await page.waitForTimeout(800);
  await E(() => window.__mill.castSpeed(2.4));
  const f4 = await waitFor((s) => s.mode === 'fail', 60000);
  console.log('fail4', f4.fail, f4.level, f4.ls);
  await page.waitForTimeout(600);
  await shot('fail-breakout');
  // 압연: 한 번에 크게(물림)
  await E(() => window.__mill.jump(2));
  await waitFor((s) => s.mode === 'roll-setup', 20000);
  await E(() => window.__mill.setPlan(2, [60, 50, 45, 40]));
  await page.waitForTimeout(600);
  await page.keyboard.press('Enter');
  const f5 = await waitFor((s) => s.mode === 'fail', 60000);
  console.log('fail5', f5.fail, JSON.stringify(f5.outs));
  await page.waitForTimeout(600);
  await shot('fail-bite');
  await btn('이 단계 다시').click();
  await page.waitForTimeout(800);
  await E(() => window.__mill.setPlan(0, [120, 75, 50, 40]));
  await page.waitForTimeout(600);
  await page.keyboard.press('Enter');
  const f6 = await waitFor((s) => s.mode === 'fail', 60000);
  console.log('fail6', f6.fail, JSON.stringify(f6.outs));
  await page.waitForTimeout(1200);
  await shot('fail-crack');
} else if (what === 'exit') {
  const before = await E(() => window.__museum.state());
  const infoBefore = await E(() => window.__museum.info());
  await openPlay();
  await E(() => window.__mill.start(0, true));
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1800);
  const after = await E(() => window.__museum.state());
  const left = await E(() => ({ hook: !!window.__mill, hud: document.querySelectorAll('.ml-root').length, exp: document.querySelectorAll('.mk-exp').length }));
  const infoAfter = await E(() => window.__museum.info());
  console.log('before', JSON.stringify(before.player), 'after', JSON.stringify(after.player), 'left', JSON.stringify(left));
  console.log('scene before', JSON.stringify({ exposure: infoBefore.exposure, fog: infoBefore.fog, shadow: infoBefore.shadow, kids: infoBefore.sceneKids }), 'after', JSON.stringify({ exposure: infoAfter.exposure, fog: infoAfter.fog, shadow: infoAfter.shadow, kids: infoAfter.sceneKids }));
  await shot('exit');
}

console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
