// 일론 머스크 박물관 촬영·검증: node scripts/musk-shots.mjs <관|flow> [전시대|-] [시점] [크기] [테마]
//  관: lobby | tesla | spacex | starlink | optimus | neuralink | boring | energy
//  전시대: 전시대 id(예: timeline, soon) 또는 문 'door:lobby' 또는 '-'(없음)
//  시점: follow(들어선 자리, 3인칭) | near(전시대 앞으로 가서) | open(전시대 체험 열기) | wide(높은 곳에서 전경) | top(위에서) | cam:x,y,z,tx,ty,tz
//  크기: 1280x800(기본) | 390x844 …   테마: dark(기본) | light
//  flow: 홈 카드 → 로비 → 걸어서 문 → 관 → 로비 → 체험·수첩·지도 → 나가서 #/lab/bike·홈 (키보드, 그리고 390x844 터치)
// 그림은 shots/musk/ 에. 프레임 시간(평균·95%·최악, fps)과 그리기 호출 수를 함께 찍는다.
// 다른 작업자의 파일이 아직 없어 import 가 깨질 때를 대비해 STUB 목록의 모듈은 빈 모듈로 바꿔 준다(파일은 건드리지 않음).
import { chromium } from 'playwright';
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const [, , hall = 'lobby', station = '-', view = 'follow', size = '1280x800', theme = 'dark'] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });

// main.ts 가 아직 없는 파일을 import 하면 vite 가 main.ts 자체를 못 만든다 → 그 줄만 빈 클래스로 바꾼 임시 사본을 대신 준다
const TMP_MAIN = 'src/_musk_shot_main.ts';
let useTmp = false;
let src = readFileSync('src/main.ts', 'utf8');
// 없는 파일을 가리키는 import 줄: css 는 지우고, 클래스는 빈 클래스로
src = src.replace(/^import (?:\{ (\w+) \} from )?'(\.\/[^']+)';$/gm, (line, name, rel) => {
  const base = 'src/' + rel.slice(2);
  if (existsSync(base) || existsSync(base + '.ts')) return line;
  useTmp = true;
  console.log('(촬영용 임시 대체:', rel, ')');
  return name ? `class ${name} { enter(): void {} exit(): void {} update(): void {} }` : '';
});
if (useTmp) {
  writeFileSync(TMP_MAIN, '// @ts-nocheck\n// musk-shots.mjs 가 만든 임시 파일(촬영이 끝나면 지운다)\n' + src);
  process.on('exit', () => rmSync(TMP_MAIN, { force: true }));
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];

async function open(hash, o = {}) {
  const w = o.w ?? W;
  const h = o.h ?? H;
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.touch ? 2 : 1 });
  if (useTmp) {
    await page.route(/\/src\/main\.ts(\?.*)?$/, async (r) => {
      const res = await fetch(BASE + TMP_MAIN);
      r.fulfill({ contentType: 'application/javascript', body: await res.text() });
    });
  }
  page.on('pageerror', (e) => errors.push(`[${hash}] ${e}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[${hash}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${hash}] ${m.text()}`);
  });
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = t;
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
  }, theme);
  await page.goto(BASE + hash, { waitUntil: 'load' });
  return page;
}

async function ready(page, want, timeout = 20000) {
  await page
    .waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), want, { timeout })
    .catch(async (e) => {
      await page.screenshot({ path: 'shots/musk/_failed.png' }).catch(() => {});
      console.log('NOT READY', want, JSON.stringify(await page.evaluate(() => window.__musk?.state()).catch(() => null)), '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), want, { timeout });
  await page.waitForTimeout(600);
}

const st = (p) => p.evaluate(() => window.__musk?.state());
const frames = (p, reset = true) => p.evaluate((r) => window.__musk?.frames(r), reset);
const info = (p) => p.evaluate(() => window.__musk?.info());
const shot = async (p, name) => {
  const file = `shots/musk/${name}.png`;
  await p.screenshot({ path: file });
  console.log('shot', file);
};
const tag = `${W}x${H}-${theme}`;

async function measure(p, ms = 2500) {
  await frames(p, true);
  await p.waitForTimeout(ms);
  const f = await frames(p, false);
  const i = await info(p);
  console.log('frames', JSON.stringify(f), 'render', JSON.stringify(i));
  return f;
}

async function holdKey(p, key, ms) {
  await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  await p.keyboard.up(key);
}

/** 문/전시대를 향해 W 로 걸어가 near 가 id 가 될 때까지(최대 ms) */
async function walkTo(p, id, ms = 9000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await st(p);
    if (!s) return false;
    if (s.near === id) return true;
    const it = s.interactables.find((i) => i.id === id);
    if (!it) return false;
    // 카메라를 그 쪽으로 돌린 뒤 W
    const yaw = Math.atan2(s.player.x - it.x, s.player.z - it.z);
    await p.evaluate((y) => window.__musk.look(y), yaw);
    await holdKey(p, 'w', 250);
  }
  return (await st(p)).near === id;
}

if (hall !== 'flow' && hall !== 'touch') {
  const p = await open(`#/musk${hall === 'lobby' ? '' : '/' + hall}`);
  await ready(p, hall);
  if (station !== '-' && (view === 'near' || view === 'open' || view === 'follow')) {
    await p.evaluate((id) => window.__musk.goto(id), station);
    await p.waitForTimeout(700);
  }
  if (view === 'open') {
    await p.evaluate((id) => window.__musk.open(id), station);
    await p.waitForTimeout(1800);
  } else if (view === 'wide' || view === 'top') {
    await p.evaluate((v) => {
      const s = window.__musk.state();
      const xs = s.interactables.map((i) => i.x);
      const zs = s.interactables.map((i) => i.z);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const span = Math.max(8, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      if (v === 'top') window.__musk.view([cx, span * 1.25, cz + 0.01], [cx, 0, cz]);
      else window.__musk.view([cx, span * 0.42, cz + span * 0.62], [cx, 1.2, cz]);
    }, view);
    await p.evaluate(() => window.__musk.hud(false));
    await p.waitForTimeout(900);
  } else if (view.startsWith('cam:')) {
    const v = view.slice(4).split(',').map(Number);
    await p.evaluate((v) => window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
    await p.evaluate(() => window.__musk.hud(false));
    await p.waitForTimeout(900);
  }
  await measure(p);
  console.log('state', JSON.stringify(await st(p)));
  await shot(p, `${hall}-${station.replace(/[:/]/g, '_')}-${view.replace(/[:,]/g, '_').slice(0, 40)}-${tag}`);
  await p.close();
} else if (hall === 'flow') {
  // ───── 키보드 흐름(데스크톱) ─────
  const p = await open('');
  await p.waitForSelector('.home-musk', { timeout: 20000 });
  const card = await p.locator('.home-musk').boundingBox();
  const md = await p.locator('.home-md').boundingBox();
  console.log('home card above 요즘 기계 150:', card && md ? card.y < md.y : 'n/a', 'card', JSON.stringify(card));
  await p.locator('.home-musk').scrollIntoViewIfNeeded();
  await shot(p, `flow-0-home-${tag}`);
  await p.click('.home-musk');
  await ready(p, 'lobby');
  await shot(p, `flow-1-lobby-${tag}`);
  await measure(p, 3000);

  // 벽 뚫기 시험: 남쪽 벽(출구 옆)으로 3초 걷기
  await p.evaluate(() => window.__musk.look(Math.PI * 0.2));
  await holdKey(p, 'w', 200);
  await p.evaluate(() => window.__musk.look(Math.PI * 1.25));
  await holdKey(p, 'w', 3500);
  let s = await st(p);
  console.log('wall test lobby: r =', Math.hypot(s.player.x, s.player.z).toFixed(2), '(벽 반지름 16, 플레이어 0.32 → 15.53 이하여야)');
  // 조형물 뚫기 시험: 가운데로 4초 걷기
  await p.evaluate(() => {
    const s = window.__musk.state();
    window.__musk.look(Math.atan2(s.player.x, s.player.z));
  });
  await holdKey(p, 'w', 4500);
  s = await st(p);
  console.log('sculpture test: r =', Math.hypot(s.player.x, s.player.z).toFixed(2), '(단 3.5 + 0.32 이상이어야)', 'near', s.near);
  await shot(p, `flow-2-at-sculpture-${tag}`);

  // 본보기 체험: E → 연표 → 슬라이더 → Esc
  await p.waitForTimeout(600);
  s = await st(p);
  const before = s.player;
  await p.keyboard.press('e');
  await p.waitForTimeout(1600);
  s = await st(p);
  console.log('exp opened:', s.exp);
  await shot(p, `flow-3-timeline-${tag}`);
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight').catch(() => {});
  await p.click('.mk-exp .mk-btn-primary');
  await p.click('.mk-exp .mk-btn-primary');
  await p.locator('.mk-exp input[type=range]').fill('9');
  await p.waitForTimeout(1200);
  await shot(p, `flow-4-timeline-2023-${tag}`);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
  s = await st(p);
  console.log('exp closed:', s.exp === null, 'player moved after exp (m):', Math.hypot(s.player.x - before.x, s.player.z - before.z).toFixed(3));

  // 수첩
  await p.click('.mk-chip-book');
  await p.waitForTimeout(500);
  await shot(p, `flow-5-notebook-${tag}`);
  await p.click('.mk-modal .mk-x');

  // 안내 로봇
  await p.evaluate(() => window.__musk.goto('guide'));
  await p.waitForTimeout(500);
  await p.keyboard.press('e');
  await p.waitForTimeout(1400);
  await shot(p, `flow-6-robot-${tag}`);
  await p.click('.mk-exp-halls button >> nth=1');
  await p.waitForTimeout(1500);
  await shot(p, `flow-7-guide-path-${tag}`);

  // 걸어서 각 문 → 관 → 로비
  const halls = ['tesla', 'spacex', 'starlink', 'optimus', 'neuralink', 'boring', 'energy'];
  for (const h of halls) {
    // 문과 가운데 조형물 사이(가로막는 것 없는 곳)에서 출발해 실제로 걸어간다
    await p.evaluate((id) => {
      const it = window.__musk.state().interactables.find((i) => i.id === 'door:' + id);
      window.__musk.place(it.x * 0.5, it.z * 0.5, Math.atan2(it.x, it.z));
    }, h);
    await p.waitForTimeout(300);
    const ok = await walkTo(p, `door:${h}`, 15000);
    await p.keyboard.press('e');
    try {
      await ready(p, h);
    } catch (e) {
      console.log('FAILED enter', h, ok, JSON.stringify(await st(p)));
      continue;
    }
    s = await st(p);
    if (h === 'tesla' || h === 'neuralink') await shot(p, `flow-8-${h}-${tag}`);
    const f = await measure(p, 1500);
    // 준비 중 전시대 살펴보기
    const okS = await walkTo(p, 'station:soon', 9000);
    await p.keyboard.press('e');
    await p.waitForTimeout(1200);
    if (h === 'tesla') await shot(p, `flow-9-${h}-soon-${tag}`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(900);
    // 벽 뚫기: 동쪽 옆(x=4)에서 북쪽 벽으로 5초
    await p.evaluate(() => window.__musk.place(4, 2, Math.PI));
    await p.evaluate(() => window.__musk.look(0));
    await holdKey(p, 'w', 5000);
    const sw = await st(p);
    // 로비 문으로 걸어 돌아가기
    const okD = await walkTo(p, 'door:lobby', 15000);
    await p.keyboard.press('e');
    await ready(p, 'lobby');
    const sl = await st(p);
    console.log(`hall ${h}: walkedToDoor=${ok} soon=${okS} northWall z=${sw.player.z.toFixed(2)} (>= -10.68 이어야) backDoor=${okD} lobbySpawn=(${sl.player.x.toFixed(1)},${sl.player.z.toFixed(1)}) fps=${f.fps}`);
  }

  // 나가기 → #/lab/bike → 홈
  await p.evaluate(() => (location.hash = '#/lab/bike'));
  await p.waitForTimeout(3500);
  await shot(p, `flow-10-after-bike-${tag}`);
  await p.evaluate(() => (location.hash = '#/'));
  await p.waitForTimeout(1500);
  await shot(p, `flow-11-after-home-${tag}`);
  await p.close();
}
if (hall === 'flow' || hall === 'touch') {
  // ───── 터치 흐름(390×844) ─────
  const t = await open('', { w: 390, h: 844, touch: true });
  await t.waitForSelector('.home-musk', { timeout: 20000 });
  await t.locator('.home-musk').scrollIntoViewIfNeeded();
  await t.screenshot({ path: `shots/musk/flow-t0-home-390-${theme}.png` });
  await t.tap('.home-musk');
  await ready(t, 'lobby');
  await t.screenshot({ path: `shots/musk/flow-t1-lobby-390-${theme}.png` });
  // 조이스틱을 위로 밀기(터치 포인터)
  const stick = await t.locator('.mk-stick').boundingBox();
  const cx = stick.x + stick.width / 2;
  const cy = stick.y + stick.height / 2;
  const s0 = await st(t);
  const cdp = await t.context().newCDPSession(t);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', cx, cy);
  for (let i = 1; i <= 8; i++) await touch('touchMove', cx, cy - i * 5);
  await t.waitForTimeout(1800);
  await touch('touchEnd', cx, cy - 40);
  const s1 = await st(t);
  console.log('touch joystick moved:', Math.hypot(s1.player.x - s0.player.x, s1.player.z - s0.player.z).toFixed(2), 'm');
  await t.screenshot({ path: `shots/musk/flow-t2-walk-390-${theme}.png` });
  // 끌어 둘러보기(오른쪽 화면)
  const y0 = (await t.evaluate(() => window.__musk.state())).player;
  await touch('touchStart', 300, 400);
  for (let i = 1; i <= 8; i++) await touch('touchMove', 300 - i * 10, 400);
  await touch('touchEnd', 220, 400);
  void y0;
  // 연표 앞으로 가서 행동 단추
  await t.evaluate(() => window.__musk.goto('timeline'));
  await t.waitForTimeout(600);
  await t.tap('.mk-act');
  await t.waitForTimeout(1600);
  console.log('touch exp:', (await st(t)).exp);
  await t.screenshot({ path: `shots/musk/flow-t3-timeline-390-${theme}.png` });
  await t.tap('.mk-exp-close');
  await t.waitForTimeout(900);
  // 문 → 관 → 로비
  await t.evaluate(() => window.__musk.goto('door:starlink'));
  await t.waitForTimeout(600);
  await t.tap('.mk-act');
  await ready(t, 'starlink');
  await t.screenshot({ path: `shots/musk/flow-t4-starlink-390-${theme}.png` });
  await t.evaluate(() => window.__musk.goto('door:lobby'));
  await t.waitForTimeout(600);
  console.log('touch at lobby door:', JSON.stringify((await st(t)).player), (await st(t)).near);
  await t.tap('.mk-act');
  await ready(t, 'lobby');
  console.log('touch back in lobby:', (await st(t)).hall);
  await t.tap('.mk-chip-book');
  await t.waitForTimeout(500);
  await t.screenshot({ path: `shots/musk/flow-t5-notebook-390-${theme}.png` });
  await t.close();
}

await browser.close();
if (useTmp) rmSync(TMP_MAIN, { force: true });
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
