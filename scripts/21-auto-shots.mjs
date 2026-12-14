// 자율주행 0~5단계 실험 촬영: node scripts/21-auto-shots.mjs [only]
//  only: all | levels | driver | events | tor | narrow | exit  (여러 개는 쉼표로)
// 결과: shots/auto/*.png, 콘솔에 상태·오류 출력. dev 서버(5273)가 떠 있어야 한다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const only = (process.argv[2] ?? 'all').split(',');
const want = (k) => only.includes('all') || only.includes(k);
const OUT = 'shots/auto';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];

async function open(w = 1440, h = 900) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load')) errors.push(m.text());
  });
  await page.goto(`http://localhost:${process.env.PORT ?? 5273}/#/lab/auto`, { waitUntil: 'load' });
  await page.waitForSelector('.ad-wrap', { timeout: 20000 });
  await page.waitForFunction(() => typeof window.__auto === 'object', null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  return page;
}

async function retry(name, fn) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let p = null;
    try {
      await fn((page) => (p = page));
      return;
    } catch (e) {
      console.log(`retry ${name}:`, String(e).slice(0, 200));
    } finally {
      if (p) await p.close().catch(() => {});
    }
  }
  console.log(`FAILED ${name}`);
}

const A = (p, code, arg) => p.evaluate(([c, a]) => new Function('a', `return (${c})(a)`)(a), [code, arg]);
const st = (p) => p.evaluate(() => window.__auto.state());
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
const call = (p, fn, ...args) => p.evaluate(([f, a]) => window.__auto[f](...a), [fn, args]);
const keyHold = async (p, key, ms) => {
  await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  await p.keyboard.up(key);
};
void A;

if (want('perf')) {
  await retry('perf', async (keep) => {
    const p = keep(await open());
    for (const [s, name] of [[120, 'highway'], [820, 'city'], [1000, 'city2']]) {
      await call(p, 'place', s, 5.4, 60);
      await p.waitForTimeout(1200);
      console.log('perf', name, JSON.stringify(await call(p, 'info')));
    }
    await call(p, 'view', 'top');
    await p.waitForTimeout(1500);
    console.log('perf top', JSON.stringify(await call(p, 'info')));
  });
}

if (want('ui')) {
  await retry('ui', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'place', 120, 5.4, 70);
    await p.waitForTimeout(2600);
    await shot(p, 'ui-L2');
    // 3D 가 가려지지 않은 넓이(패널 사각형을 빼고 화면 칸을 센다)
    const cover = () =>
      p.evaluate(() => {
        const W = innerWidth;
        const H = innerHeight;
        const rects = [...document.querySelectorAll('.ad-wrap .ad-panel, .ad-wrap .ad-alert:not([hidden]), .app-home, .mode-home, header')]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0);
        let free = 0;
        const step = 8;
        for (let y = 0; y < H; y += step)
          for (let x = 0; x < W; x += step) if (!rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) free++;
        return +((free * step * step) / (W * H)).toFixed(3);
      });
    console.log('free3d open', await cover());
    await p.click('.ad-fold');
    await p.waitForTimeout(900);
    await shot(p, 'ui-L2-folded');
    console.log('free3d folded', await cover());
    await p.click('.ad-fold');
    await call(p, 'level', 1);
    await p.waitForTimeout(800);
    await shot(p, 'ui-L1');
    await call(p, 'level', 4);
    await p.waitForTimeout(800);
    await shot(p, 'ui-L4');
  });
  await retry('ui-narrow', async (keep) => {
    const p = keep(await open(390, 844));
    await call(p, 'level', 2);
    await call(p, 'place', 120, 5.4, 70);
    await p.waitForTimeout(2200);
    await shot(p, 'ui-narrow-L2');
  });
}

if (want('dark')) {
  await retry('dark', async (keep) => {
    const p = keep(await browser.newPage({ viewport: { width: 1440, height: 900 } }));
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(`http://localhost:${process.env.PORT ?? 5273}/#/`);
    await p.evaluate(() => {
      const k = 'mech3d-settings-v1';
      const s = JSON.parse(localStorage.getItem(k) ?? '{}');
      s.theme = 'dark';
      localStorage.setItem(k, JSON.stringify(s));
    });
    await p.goto(`http://localhost:${process.env.PORT ?? 5273}/#/lab/auto`);
    await p.reload();
    await p.waitForFunction(() => typeof window.__auto === 'object', null, { timeout: 20000 });
    await call(p, 'level', 3);
    await call(p, 'place', 120, 5.4, 70);
    await call(p, 'engage');
    await p.waitForTimeout(2500);
    await shot(p, 'dark-L3');
    await call(p, 'tab', 'cmp');
    await p.waitForTimeout(500);
    await shot(p, 'dark-compare');
    await p.evaluate(() => {
      const k = 'mech3d-settings-v1';
      const s = JSON.parse(localStorage.getItem(k) ?? '{}');
      s.theme = 'light';
      localStorage.setItem(k, JSON.stringify(s));
    });
  });
}

if (want('l1curve')) {
  // 1단계: 간격 유지만 켜고 굽은 길을 키(←→)로 직접 운전해 지나간다(간단한 비례 조향)
  await retry('l1curve', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 1); // 1단계에 들어가면 「간격 유지」가 기본으로 켜진다
    await call(p, 'place', 410, 5.4, 50);
    await p.waitForTimeout(500);
    let held = '';
    let maxErr = 0;
    let prevD = 5.4;
    let shotTaken = false;
    for (let i = 0; i < 400; i++) {
      const s = await st(p);
      const err = s.d - 5.4;
      const rate = s.d - prevD;
      prevD = s.d;
      if (s.s > 445 && s.s < 670) maxErr = Math.max(maxErr, Math.abs(err));
      // 운전대 목표각: 굽은 길 기본각 + 옆 어긋남·변화율 보정(+ = 왼쪽)
      const inCurve = s.s > 438 && s.s < 676;
      const target = (inCurve ? 31 : 0) + 18 * err + 160 * rate;
      const de = target - s.wheel;
      const key = de > 2 ? 'ArrowLeft' : de < -2 ? 'ArrowRight' : '';
      if (key !== held) {
        if (held) await p.keyboard.up(held);
        if (key) await p.keyboard.down(key);
        held = key;
      }
      if (!shotTaken && s.s > 540) {
        await shot(p, 'l1-curve-keys');
        shotTaken = true;
        console.log('l1curve mid', JSON.stringify({ s: s.s, d: s.d, wheel: s.wheel, kmh: s.kmh, speedBy: s.speedBy, steerBy: s.steerBy }));
      }
      if (s.s > 690) break;
      await p.waitForTimeout(60);
    }
    if (held) await p.keyboard.up(held);
    const s = await st(p);
    console.log('l1curve end', JSON.stringify({ s: s.s, d: s.d, maxErr: +maxErr.toFixed(2), tasks: s.tasks, log: s.log }));
  });
}

if (want('workl2')) {
  // 2단계: 공사 구간에서 보조가 꺼진 뒤 아무것도 안 하면 고깔 앞에서 긴급 제동하는가
  await retry('workl2', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'sensors', false);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(1000);
    await call(p, 'event', 'work');
    let aebSeen = false;
    let shotN = 0;
    for (let i = 0; i < 80; i++) {
      await p.waitForTimeout(300);
      const s = await st(p);
      if (s.aeb && !aebSeen) {
        aebSeen = true;
        await shot(p, 'work-L2-aeb');
        shotN++;
      }
      if (i % 10 === 0) console.log('workl2', i, JSON.stringify({ s: s.s, d: s.d, kmh: s.kmh, aeb: s.aeb, steerBy: s.steerBy, log: s.log.slice(-1) }));
      if (s.kmh < 0.5 && i > 8) {
        await call(p, 'cam', [-9, 5, -4], [6, 0.6, 1]);
        await p.waitForTimeout(600);
        await shot(p, 'work-L2-stopped');
        console.log('workl2 stopped', JSON.stringify({ s: s.s, d: s.d, aebSeen, log: s.log }));
        break;
      }
    }
    console.log('work zone', JSON.stringify(await call(p, 'work')));
  });
}

if (want('cutin2')) {
  // 끼어들기 순간을 여러 장
  await retry('cutin2', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'sensors', false);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(1500);
    await call(p, 'event', 'cutin');
    let hit = -1;
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(150);
      const s = await st(p);
      if (hit < 0 && s.gap !== null && s.gap < 30) hit = i;
      if (hit >= 0 && i - hit <= 6 && (i - hit) % 2 === 0) {
        await shot(p, `cutin-${i - hit}`);
        console.log('cutin', i - hit, JSON.stringify({ kmh: s.kmh, gap: s.gap, aeb: s.aeb, d: s.d }));
      }
      if (hit >= 0 && i - hit > 6) break;
    }
  });
}

if (want('world')) {
  await retry('world', async (keep) => {
    const p = keep(await open());
    await call(p, 'sensors', false);
    await call(p, 'level', 4);
    const views = [
      ['world-city', 800, [-12, 5, -3], [10, 1.5, 0]],
      ['world-city-high', 900, [-30, 22, -18], [20, 0, 6]],
      ['world-highway', 200, [-14, 6, -6], [20, 1, 2]],
      ['world-curve', 470, [-12, 9, 8], [12, 0, -4]]
    ];
    for (const [name, s, c, t] of views) {
      await call(p, 'place', s, 5.4, 30);
      await call(p, 'cam', c, t);
      await p.waitForTimeout(1500);
      await shot(p, name);
    }
  });
}

if (want('car')) {
  await retry('car', async (keep) => {
    const p = keep(await open());
    await call(p, 'sensors', false);
    await call(p, 'level', 2);
    const views = [
      ['car-rear34', [-6.5, 2.4, -3.6], [0.2, 0.8, 0]],
      ['car-front34', [6.2, 1.9, 3.8], [0, 0.7, 0]],
      ['car-side', [0.2, 1.3, -7.5], [0.2, 0.75, 0]],
      ['car-top', [-2.5, 6.5, -1.2], [0.2, 0.8, 0]],
      ['car-chase', [-10, 4.5, -1.6], [0.8, 1.0, 0]]
    ];
    for (const [name, c, t] of views) {
      await call(p, 'place', 140, 5.4, 0);
      await call(p, 'cam', c, t);
      await p.waitForTimeout(900);
      await shot(p, name);
    }
  });
}

if (want('levels')) {
  await retry('levels', async (keep) => {
    const p = keep(await open());
    await shot(p, 'L0-start');
    console.log('start', await st(p));
    for (const n of [0, 1, 2, 3, 4, 5]) {
      await call(p, 'level', n);
      await call(p, 'place', 120, 5.4, 70);
      if (n === 3) await call(p, 'engage');
      await p.waitForTimeout(2600);
      await shot(p, `L${n}`);
      const s = await st(p);
      const who = await p.evaluate(() => [...document.querySelectorAll('.ad-whot-row')].map((r) => `${r.querySelector('.ad-whot-k').textContent}=${r.querySelector('.ad-whot-v').textContent}`));
      console.log(`L${n}`, JSON.stringify({ steer: s.steerBy, speed: s.speedBy, hands: s.hands, eng: s.engaged, kmh: s.kmh, d: s.d }), who.join(' | '));
    }
    // 위에서 / 비교 탭 / 과제 탭
    await call(p, 'level', 4);
    await call(p, 'view', 'top');
    await p.waitForTimeout(1500);
    await shot(p, 'view-top-L4');
    await call(p, 'view', 'chase');
    await call(p, 'tab', 'cmp');
    await p.waitForTimeout(1200);
    await shot(p, 'tab-compare');
    await call(p, 'tab', 'task');
    await p.waitForTimeout(400);
    await shot(p, 'tab-tasks');
  });
}

if (want('driver')) {
  await retry('driver', async (keep) => {
    const p = keep(await open());
    await call(p, 'sensors', false);
    // 가까이: 운전석 쪽 위 뒤에서 유리 지붕 너머 운전자를 본다
    const close = [[-1.5, 3.7, 1.7], [0.0, 0.9, -0.4]];
    const cases = [
      ['drv-L0-wheel', 0, false],
      ['drv-L2-lap', 2, false],
      ['drv-L2-phone', 2, true],
      ['drv-L3-phone', 3, true],
      ['drv-L5-nowheel', 5, false]
    ];
    for (const [name, lv, phone] of cases) {
      await call(p, 'level', lv);
      await call(p, 'place', 140, 5.4, 60);
      if (lv === 3) await call(p, 'engage');
      await call(p, 'phone', phone);
      await call(p, 'cam', close[0], close[1]);
      await p.waitForTimeout(1800);
      await shot(p, name);
      const s = await st(p);
      console.log(name, s.hands, s.steerBy, s.phone);
    }
    // 0단계 왼쪽으로 운전대를 돌린 모습
    await call(p, 'level', 0);
    await call(p, 'place', 140, 5.4, 40);
    await call(p, 'cam', close[0], close[1]);
    await keyHold(p, 'ArrowLeft', 900);
    await p.waitForTimeout(150);
    await shot(p, 'drv-L0-steer-left');
    console.log('steer-left wheel', (await st(p)).wheel);
    // 운전석 시점
    await call(p, 'level', 2);
    await call(p, 'place', 140, 5.4, 60);
    await call(p, 'phone', false);
    await call(p, 'view', 'driver');
    await p.waitForTimeout(1600);
    await shot(p, 'view-driver-L2');
    await call(p, 'level', 5);
    await p.waitForTimeout(900);
    await shot(p, 'view-driver-L5');
    await call(p, 'view', 'chase');
    await call(p, 'sensors', true);
    await call(p, 'level', 2);
    await call(p, 'place', 820, 5.4, 35);
    await p.waitForTimeout(2500);
    await shot(p, 'city-sensors');
  });
}

if (want('events')) {
  // 같은 급정거를 0·2·3·4단계로
  for (const lv of [0, 2, 3, 4]) {
    await retry(`brake-L${lv}`, async (keep) => {
      const p = keep(await open());
      await call(p, 'level', lv);
      await call(p, 'place', 80, 5.4, 72);
      if (lv === 3) await call(p, 'engage');
      if (lv === 0) {
        await p.keyboard.down('ArrowUp');
        await p.waitForTimeout(1200);
        await p.keyboard.up('ArrowUp');
      } else await p.waitForTimeout(1500);
      await call(p, 'event', 'brake');
      let aeb = false;
      for (let i = 0; i < 14; i++) {
        await p.waitForTimeout(250);
        const s = await st(p);
        if (s.aeb) aeb = true;
        if (i === 6) await shot(p, `ev-brake-L${lv}`);
      }
      const s = await st(p);
      console.log(`brake L${lv}`, JSON.stringify({ aeb, kmh: s.kmh, gap: s.gap, speedBy: s.speedBy, log: s.log }));
    });
  }
  await retry('ped', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'event', 'ped');
    await p.waitForTimeout(2600);
    await shot(p, 'ev-ped-L2');
    console.log('ped L2', JSON.stringify(await st(p)));
  });
  await retry('cutin', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(1500);
    await call(p, 'event', 'cutin');
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(300);
      if (i === 9) await shot(p, 'ev-cutin-L2');
    }
    await shot(p, 'ev-cutin-L2-b');
    console.log('cutin L2', JSON.stringify(await st(p)));
  });
  await retry('rain', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 4);
    await call(p, 'place', 100, 5.4, 70);
    await p.waitForTimeout(1200);
    await call(p, 'event', 'rain');
    await p.waitForTimeout(9000);
    await shot(p, 'ev-rain-L4-pullover');
    console.log('rain L4', JSON.stringify(await st(p)));
    await call(p, 'dest', 'airport');
    await p.waitForTimeout(700);
    await shot(p, 'L4-dest-airport');
    console.log('dest airport', JSON.stringify((await st(p)).log));
  });
  await retry('work-L2', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(1000);
    await call(p, 'event', 'work');
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(400);
      const s = await st(p);
      if (s.kmh < 1 && i > 5) break;
    }
    await shot(p, 'ev-work-L2');
    console.log('work L2', JSON.stringify(await st(p)));
  });
  await retry('work-L4', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 4);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(1000);
    await call(p, 'event', 'work');
    let minD = 9;
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(400);
      const s = await st(p);
      minD = Math.min(minD, s.d);
      if (i === 22) await shot(p, 'ev-work-L4');
    }
    console.log('work L4 minD', minD, JSON.stringify(await st(p)));
  });
  await retry('L2-eyes', async (keep) => {
    const p = keep(await open());
    await call(p, 'level', 2);
    await call(p, 'place', 60, 5.4, 70);
    await p.waitForTimeout(800);
    await call(p, 'phone', true);
    await p.waitForTimeout(4200);
    await shot(p, 'L2-attention-warn');
    await p.waitForTimeout(9000);
    await shot(p, 'L2-lockout');
    console.log('L2 lockout', JSON.stringify(await st(p)));
  });
}

if (want('tor')) {
  for (const respond of [true, false]) {
    await retry(`tor-${respond}`, async (keep) => {
      const p = keep(await open());
      await call(p, 'level', 3);
      await call(p, 'place', 40, 5.4, 75);
      await call(p, 'engage');
      await call(p, 'phone', true);
      await p.waitForTimeout(1200);
      await call(p, 'event', 'work');
      await p.waitForTimeout(1800);
      const s0 = await st(p);
      await shot(p, `tor-${respond ? 'a' : 'b'}-request`);
      console.log('tor request', JSON.stringify({ tor: s0.tor, kmh: s0.kmh, hands: s0.hands }));
      if (respond) {
        await p.waitForTimeout(2500);
        await p.keyboard.press('Space');
        await p.waitForTimeout(800);
        await shot(p, 'tor-a-taken');
        console.log('tor taken', JSON.stringify(await st(p)));
      } else {
        const ticks = [];
        for (let i = 0; i < 30; i++) {
          await p.waitForTimeout(500);
          const s = await st(p);
          ticks.push(`${s.tor ?? '-'}/${s.mrm ?? '-'}/${s.kmh}`);
          if (i === 12) await shot(p, 'tor-b-countdown');
        }
        await shot(p, 'tor-b-stopped');
        const s = await st(p);
        console.log('tor ticks', ticks.join(' '));
        console.log('tor no response', JSON.stringify({ kmh: s.kmh, d: s.d, mrm: s.mrm, s: s.s }));
      }
    });
  }
}

if (want('narrow')) {
  await retry('narrow', async (keep) => {
    const p = keep(await open(390, 844));
    await call(p, 'level', 2);
    await call(p, 'place', 120, 5.4, 70);
    await p.waitForTimeout(2200);
    await shot(p, 'narrow-L2');
    const box = await p.evaluate(() => {
      const r = (s) => document.querySelector(s)?.getBoundingClientRect();
      const sh = r('.ad-sheet');
      const hud = r('.ad-hud');
      return { sheetTop: sh?.top, hudBottom: hud?.bottom, h: innerHeight, overflowX: document.documentElement.scrollWidth > innerWidth };
    });
    console.log('narrow boxes', JSON.stringify(box));
    // 조작 단추가 눌리는지: 화면 단추로 3단계 고르기 → 브레이크 단추 누르기
    await p.click('.ad-lvb >> nth=0');
    await p.waitForTimeout(300);
    const btn = p.locator('.ad-h-down');
    const bb = await btn.boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(900);
    const s1 = await st(p);
    await p.mouse.up();
    console.log('narrow brake via button', JSON.stringify({ level: s1.level, kmh: s1.kmh }));
    await call(p, 'level', 3);
    await call(p, 'place', 40, 5.4, 75);
    await call(p, 'engage');
    await p.waitForTimeout(500);
    await call(p, 'event', 'work');
    await p.waitForTimeout(1800);
    await shot(p, 'narrow-L3-tor');
    await p.evaluate(() => document.querySelector('.ad-sheet').scrollTo(0, 600));
    await p.waitForTimeout(400);
    await shot(p, 'narrow-sheet-scrolled');
  });
}

if (want('exit')) {
  await retry('exit', async (keep) => {
    const p = keep(await open());
    await call(p, 'event', 'rain');
    await p.waitForTimeout(1500);
    await p.evaluate(() => (location.hash = '#/lab/bike'));
    await p.waitForSelector('.bike-wrap', { timeout: 15000 });
    await p.waitForTimeout(2200);
    await shot(p, 'exit-to-bike');
    const info = await p.evaluate(() => ({ auto: !!document.querySelector('.ad-wrap'), hook: typeof window.__auto }));
    console.log('after exit', JSON.stringify(info));
    await p.evaluate(() => (location.hash = '#/'));
    await p.waitForTimeout(1200);
    await shot(p, 'exit-home');
  });
}

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
