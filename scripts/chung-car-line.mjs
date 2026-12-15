// 자동차관 「조립 라인」 구역 검증·촬영: node scripts/chung-car-line.mjs <할 일> [...]
//  room [bright|dark]     방 안 라인 모형 몇 시점 + 그리기 호출(line-zone 묶음) + 벽 패널
//  menu                   체험 첫 화면
//  demo [speed]           시범 보기 끝까지(공정 중간·결과 촬영) → 시험 주행(가속·조향·브레이크) → 결과
//  fail                   보통 난이도: 순서 틀리기(도장 칸 차에 유리) → 빠르게 돌려 놓치기 → 결과(불합격)
//  play                   쉬움: 스크립트가 알맞은 부품을 숫자 키로 직접 끼워 세 대 완성
//  drive                  시험 주행만(가속 → 브레이크 → 정지 상자)
//  exit                   체험 → 나가기 → 남은 것 확인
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
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
// HMR 로 다시 불리지 않게 vite 클라이언트를 막는다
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
await page.goto(BASE + '#/chung/car', { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'car' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 240000 });
await page.waitForTimeout(1500);

const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/chung/car-line-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const E = (fn, a) => page.evaluate(fn, a);
const ls = () => E(() => window.__line?.state());
async function waitFor(cond, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await ls();
    if (s && cond(s)) return s;
    await page.waitForTimeout(100);
  }
  return ls();
}
async function frames() {
  await E(() => window.__museum.frames(true));
  await page.waitForTimeout(2000);
  return E(() => window.__museum.frames(false));
}
async function openPlay() {
  await E(() => window.__museum.goto('assembly-line'));
  await page.waitForTimeout(700);
  await E(() => window.__museum.open('assembly-line'));
  await page.waitForFunction(() => !!window.__line, null, { timeout: 60000 });
  await page.waitForTimeout(2200);
}
const brief = (s) => JSON.stringify({ mode: s.mode, speedLv: s.speedLv, rate: s.rate, wrong: s.wrong, cars: s.cars.map((c) => `${c.n}@${c.x}z${c.zone} ${c.work ?? ''} done[${c.done.join(',')}] miss[${c.missed.join(',')}] ${c.result}${c.gone ? ' gone' : ''}`) });

async function driveRun(label) {
  await page.waitForTimeout(1500);
  await shot(`${label}-drive-start`);
  await E(() => window.__line.hold('gas', true));
  await page.waitForTimeout(4000);
  await shot(`${label}-drive-fast`);
  // 살짝 왼쪽으로 꺾었다가, 길 가운데(z = 0)로 되돌리며 달린다
  await E(() => window.__line.hold('left', true));
  await page.waitForTimeout(450);
  await E(() => window.__line.hold('left', false));
  // 정지 상자까지 남은 거리를 보며 브레이크
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const s = await ls();
    const d = s.drive;
    const wantYaw = Math.max(-0.08, Math.min(0.08, d.z * 0.05));
    await E(([l, r]) => {
      window.__line.hold('left', l);
      window.__line.hold('right', r);
    }, [d.yaw < wantYaw - 0.01, d.yaw > wantYaw + 0.01]);
    const v = d.v / 3.6;
    const left = 475 - d.x;
    if (left < (v * v) / (2 * 8.3) + 0.5) break;
    await page.waitForTimeout(60);
  }
  await E(() => {
    window.__line.hold('gas', false);
    window.__line.hold('left', false);
    window.__line.hold('right', false);
    window.__line.hold('brake', true);
  });
  await page.waitForTimeout(700);
  await shot(`${label}-drive-brake`);
  const s2 = await waitFor((s) => s.drive && s.drive.done, 20000);
  await E(() => window.__line.hold('brake', false));
  console.log('drive end', JSON.stringify(s2.drive));
  await page.waitForTimeout(1200);
  await shot(`${label}-drive-result`);
}

if (what === 'room') {
  const info = await E(() => window.__museum.info());
  console.log('calls(전체)', info.calls, 'line-zone 메시', info.groups['line-zone'], 'groups', JSON.stringify(info.groups));
  const views = {
    se: [17, 5.5, 2.5, 8, 1.2, -9],
    sw: [-2, 4.5, 1, 7, 1.2, -9],
    weld: [3.5, 2.6, -4.5, 0.4, 1.0, -9.2],
    booth: [8.2, 2.4, -5.2, 5.7, 1.1, -9.2],
    trim: [13.5, 2.6, -4.6, 11.1, 0.8, -9.2],
    check: [19.5, 2.2, -5.5, 16.4, 0.9, -9.2],
    top: [8, 18, 6, 8, 0, -6],
    panel: [11.5, 2.2, 9.5, 11.5, 2.2, 15],
    walk: [3, 2.0, 10, 8, 1.5, -6]
  };
  for (const [k, v] of Object.entries(views)) {
    await E((v) => {
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
      window.__museum.hud(false);
    }, v);
    await page.waitForTimeout(1000);
    if (k === 'se') {
      const i2 = await E(() => window.__museum.info());
      console.log('frames', JSON.stringify(await frames()), 'calls(이 시점)', i2.calls);
    }
    await shot(`room-${k}`);
  }
  await E(() => window.__museum.release?.());
  await E(() => window.__museum.hud(true));
  await E(() => window.__museum.goto('assembly-line'));
  await page.waitForTimeout(1500);
  await shot('room-near');
} else if (what === 'menu') {
  await openPlay();
  await page.waitForTimeout(2500);
  await shot('menu');
  console.log('frames', JSON.stringify(await frames()), 'state', JSON.stringify(await ls()));
} else if (what === 'demo') {
  const sp = Number(args.find((a) => /^\d/.test(a)) ?? 3);
  await openPlay();
  await E(() => window.__line.start(0, true));
  await page.waitForTimeout(2500);
  await shot('demo-start');
  await E((k) => window.__line.speed(k), sp);
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 400000) {
    const s = await ls();
    if (!s || s.mode !== 'play') break;
    for (const c of s.cars) {
      const key = c.work?.split(':')[0];
      if (key && !seen.has(key) && ['weld', 'paint', 'engine', 'seat', 'wheel', 'check'].includes(key) && c.work && Number(c.work.split(':')[1]) > 0.35) {
        seen.add(key);
        await E(() => window.__line.speed(1));
        await page.waitForTimeout(500);
        await shot(`demo-${key}`);
        console.log('at', key, brief(await ls()));
        await E((k) => window.__line.speed(k), sp);
      }
    }
    if (Date.now() - (globalThis.__lastLog ?? 0) > 6000) {
      globalThis.__lastLog = Date.now();
      console.log('tick', brief(s));
    }
    await page.waitForTimeout(120);
  }
  const end = await waitFor((s) => s.mode === 'result', 30000);
  console.log('end', brief(end));
  await page.waitForTimeout(1800);
  await shot('demo-result');
  console.log('frames', JSON.stringify(await frames()), 'calls', end.calls);
  await page.locator('.mk-exp .mk-btn-primary').first().click();
  await driveRun('demo');
} else if (what === 'fail') {
  await openPlay();
  await E(() => window.__line.start(1, false));
  await page.waitForTimeout(800);
  // 1번 차가 용접 칸에 들어오면 용접하고, 도장 칸에 들어오면 일부러 유리를 고른다
  await waitFor((s) => s.cars[0] && s.cars[0].zone === 0, 30000);
  await E(() => window.__line.pick('weld'));
  await waitFor((s) => s.cars[0] && s.cars[0].zone === 1, 40000);
  await E(() => window.__line.pick('glass'));
  await page.waitForTimeout(500);
  console.log('wrong', brief(await ls()));
  await shot('fail-order');
  await page.waitForTimeout(1300);
  await E(() => window.__line.pick('door'));
  await page.waitForTimeout(400);
  await shot('fail-order2');
  await page.waitForTimeout(1200);
  await E(() => window.__line.pick('paint'));
  // 컨베이어를 가장 빠르게: 엔진 칸 작업(4.4초)이 칸을 지나는 시간보다 길다
  await E(() => window.__line.setSpeed(5));
  await waitFor((s) => s.cars[0] && s.cars[0].zone === 2, 40000);
  await E(() => window.__line.pick('engine'));
  const cut = await waitFor((s) => s.cars[0] && s.cars[0].missed.includes('engine'), 20000);
  console.log('cut', brief(cut));
  await page.waitForTimeout(300);
  await shot('fail-cut');
  // 나머지는 아무것도 하지 않고 빨리 돌린다
  await E(() => window.__line.speed(4));
  const end = await waitFor((s) => s.mode === 'result', 240000);
  console.log('end', brief(end));
  await page.waitForTimeout(1500);
  await shot('fail-result');
} else if (what === 'play') {
  await openPlay();
  await E(() => window.__line.start(0, false));
  await page.waitForTimeout(600);
  await E(() => window.__line.color(1));
  const order = (await ls()).order;
  const ids = ['weld', 'paint', 'engine', 'axle', 'seat', 'glass', 'door', 'wheel', 'check'];
  console.log('tray order', order.join(','));
  await E(() => window.__line.speed(2));
  let shotHint = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) {
    const s = await ls();
    if (s.mode !== 'play') break;
    for (const c of s.cars) {
      if (c.gone || c.zone < 0 || c.work) continue;
      const id = ids[c.zone];
      if (c.done.includes(id)) continue;
      if (!shotHint && c.zone === 2) {
        await E(() => window.__line.speed(1));
        await page.waitForTimeout(400);
        await shot('play-hint');
        shotHint = true;
        await E(() => window.__line.speed(2));
      }
      await page.keyboard.press(`Digit${order.indexOf(id) + 1}`);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(150);
  }
  const end = await waitFor((s) => s.mode === 'result', 30000);
  console.log('end', brief(end));
  await page.waitForTimeout(1500);
  await shot('play-result');
} else if (what === 'drive') {
  await openPlay();
  await E(() => window.__line.drive());
  await driveRun('only');
  console.log('frames', JSON.stringify(await frames()));
} else if (what === 'exit') {
  const before = await E(() => window.__museum.state());
  const infoBefore = await E(() => window.__museum.info());
  await openPlay();
  await E(() => window.__line.start(0, true));
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1800);
  const after = await E(() => window.__museum.state());
  const left = await E(() => ({ hook: !!window.__line, ln: document.querySelectorAll('.ln-root').length, dr: document.querySelectorAll('.dr-root').length, exp: document.querySelectorAll('.mk-exp').length }));
  const infoAfter = await E(() => window.__museum.info());
  console.log('before', JSON.stringify(before.player), 'after', JSON.stringify(after.player), 'exp', after.exp, 'left', JSON.stringify(left));
  console.log('scene before', JSON.stringify({ exposure: infoBefore.exposure, fog: infoBefore.fog, shadow: infoBefore.shadow, calls: infoBefore.calls }), 'after', JSON.stringify({ exposure: infoAfter.exposure, fog: infoAfter.fog, shadow: infoAfter.shadow, calls: infoAfter.calls }));
  await shot('exit');
}

console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
