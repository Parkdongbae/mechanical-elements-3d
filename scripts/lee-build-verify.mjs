// 건설관 검증(검증 담당): 전시대를 차례로 열고 **실제 마우스로** 단추·슬라이더를 하나씩 누른 뒤 「시범 보기」를 끝까지 보고 닫기 단추로 닫는다.
//  node scripts/lee-build-verify.mjs <할 일> [dark|bright] [크기]
//  할 일: all | <전시대 id>,<전시대 id>… | game(★ 쉬움·보통 성공, 틀린 경우 전부) | crane-wrong | quiz | walk(걸어 다니며 막히는 곳) | backs(선 패널·판 뒷면) | cam:x,y,z,tx,ty,tz(고정 시점 한 장)
// 그림은 shots/lee/bv-*.png. 콘솔 오류는 끝에 모아 출력. 브라우저는 channel: 'chrome' 꼴만.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const job = args[0] ?? 'all';
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'bright';
const size = args.find((a) => /^\d+x\d+$/.test(a)) ?? '1280x800';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? 'http://localhost:5281/';
mkdirSync('shots/lee', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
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
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript((t) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env);
await page.goto(BASE + '#/lee/build', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);

const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/lee/bv-${name}-${tag}.png`;
  await page.screenshot({ path: f, timeout: 120000 });
  console.log('  shot', f);
};
const st = () => page.evaluate(() => window.__museum.state());
const wait = (ms) => page.waitForTimeout(ms);

/** 요소 가운데를 실제 마우스로 누른다(손가락 화면이면 톡) */
async function press(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  if (!b) throw new Error('안 보이는 요소');
  if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
/** 슬라이더를 실제 마우스로 끌어 frac(0~1) 자리로 */
async function drag(loc, frac) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const val = await loc.evaluate((e) => (Number(e.value) - Number(e.min)) / (Number(e.max) - Number(e.min)));
  const pad = 8;
  const xAt = (f) => b.x + pad + (b.width - 2 * pad) * f;
  const y = b.y + b.height / 2;
  await page.mouse.move(xAt(val), y);
  await page.mouse.down();
  await page.mouse.move(xAt(frac), y, { steps: 8 });
  await page.mouse.up();
  return loc.evaluate((e) => e.value);
}
const btn = (text) => page.locator('.mk-exp button', { hasText: text }).first();
const visibleText = async (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).map((e) => e.textContent.trim()).join(' | '), sel);

/** 열린 체험 창 안에 영문(로마자) 글자가 남았는지 */
async function latin() {
  return page.evaluate(() => {
    const el = document.querySelector('.mk-exp');
    if (!el) return [];
    const t = el.innerText.replace(/Esc/g, '');
    return [...new Set(t.match(/[A-Za-z]{1,}[A-Za-z0-9]*/g) ?? [])];
  });
}

/** 전시대 하나: 열기 → 조작 하나하나 → 시범 보기 끝까지 → 닫기 */
const DEMO_S = { 'build-origin': 7, 'build-heights': 9, 'build-core': 8, 'build-concrete': 11, 'build-wind': 10.5, 'build-damper': 14, 'build-crane': 22, 'build-stayed': 12.5, 'build-now-merdeka': 11, 'build-now-fab': 14 };
async function station(id) {
  console.log('■', id);
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(1800);
  const s0 = await st();
  console.log('  열림', s0.exp, '영문', JSON.stringify(await latin()));
  await shot(`${id}-0`);
  const sliders = page.locator('.mk-exp input[type=range]');
  const ns = await sliders.count();
  for (let i = 0; i < ns; i++) {
    for (const f of [0, 0.5, 1]) {
      const v = await drag(sliders.nth(i), f);
      await wait(1600);
      console.log(`  슬라이더 ${i} → ${v}`, '| 계기', await visibleText('.mk-exp-meter'));
      await shot(`${id}-s${i}-${Math.round(f * 100)}`);
    }
  }
  // 단추(닫기·시범 보기·처음으로 빼고) 하나하나
  const labels = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button')].filter((b) => b.offsetParent && !b.classList.contains('mk-exp-close')).map((b) => b.textContent.trim()));
  let k = 0;
  for (const l of labels) {
    if (l === '시범 보기' || l === '처음으로') continue;
    const loc = page.locator('.mk-exp button').filter({ hasText: l }).first();
    if (!(await loc.isVisible())) continue;
    await press(loc);
    await wait(id === 'build-crane' ? 2600 : id === 'build-damper' ? 3000 : 1500);
    const say = await visibleText('.mk-exp .mk-exp-note');
    console.log(`  단추 「${l}」`, '| 카드', await visibleText('.mk-exp-card'), '| 계기', await visibleText('.mk-exp-meter'));
    if (id === 'build-crane') console.log('    알림', say.split(' | ').filter((x) => /순서|올림|윗부분|새 마디|묶|키를/.test(x)).join(' / '));
    await shot(`${id}-b${k++}`);
  }
  // 시범 보기
  if (await btn('시범 보기').count()) {
    await press(btn('시범 보기'));
    const dur = DEMO_S[id] ?? 10;
    for (const f of [0.25, 0.6, 1.05]) {
      await wait((dur * 1000 * (f - (f === 0.25 ? 0 : f === 0.6 ? 0.25 : 0.6))) | 0);
      await shot(`${id}-demo${Math.round(f * 100)}`);
    }
    console.log('  시범 끝 | 계기', await visibleText('.mk-exp-meter'));
  } else console.log('  ※ 시범 보기 단추 없음');
  await press(page.locator('.mk-exp-close'));
  await wait(1000);
  const s1 = await st();
  console.log('  닫음 → exp', s1.exp);
}

if (job === 'game') {
  const id = 'build-tower-game';
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(400);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(1800);
  await shot('game-0');
  const pickBtn = async (text) => {
    const loc = page.locator('.mk-exp button', { hasText: text }).first();
    await press(loc);
  };
  const phase = () => page.evaluate(() => window.__tower?.state());
  const waitPhase = async (want, ms = 9000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const s = await phase();
      if (want.includes(s.phase) || (want.includes('fail') && s.pop === 'block')) return s;
      await wait(250);
    }
    return phase();
  };
  const popBtn = (t) => page.locator('button.mk-btn:visible', { hasText: t }).first();
  // 시범 보기 끝까지
  await pickBtn('시범 보기');
  for (const s of [3, 7, 12, 17.5]) {
    await wait(s === 3 ? 3000 : s === 7 ? 4000 : s === 12 ? 5000 : 5500);
    await shot(`game-demo-${s}`);
  }
  console.log('시범 뒤', JSON.stringify(await phase()));
  // 쉬움 성공
  const levelBtn = async (t) => press(page.locator('.mk-exp .mk-exp-seg button', { hasText: t }).first());
  await levelBtn('쉬움');
  await wait(500);
  await pickBtn('올리기 시작');
  await wait(600);
  const choose = async (t, name) => {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await press(page.locator('button.mk-btn:visible', { hasText: new RegExp(`^${esc}( ★)?$`) }).first());
    const s = await waitPhase(['pass', 'fail', 'ask'], 9000);
    await wait(300);
    console.log(`  고름 「${t}」 →`, JSON.stringify(await phase()));
    if (name) await shot(name);
    return s;
  };
  const next = async () => {
    const l = page.locator('button.mk-btn:visible', { hasText: /다음 구간으로|꼭대기 확인하기/ }).first();
    await press(l);
    await wait(900);
  };
  console.log('쉬움 성공 흐름');
  await shot('game-easy-q0');
  await choose('코어 먼저');
  await choose('보통', 'game-easy-s1');
  await next();
  await choose('세 갈래 꼴', 'game-easy-s2');
  await next();
  await choose('추 달기', 'game-easy-s3');
  await next();
  await wait(800);
  console.log('  끝', JSON.stringify(await phase()));
  await shot('game-easy-ok');
  // 보통 성공
  console.log('보통 성공 흐름');
  await press(popBtn('처음부터'));
  await wait(500);
  await levelBtn('보통');
  await wait(500);
  await pickBtn('올리기 시작');
  await wait(600);
  await choose('코어 먼저');
  await choose('두껍게');
  await next();
  await choose('위로 갈수록 줄이기');
  await next();
  await choose('추 달기');
  await next();
  await waitPhase(['ask'], 6000);
  await shot('game-normal-turn');
  await choose('꼴을 바람 쪽으로 다시 맞추기', 'game-normal-s4');
  await next();
  await wait(800);
  console.log('  끝', JSON.stringify(await phase()));
  await shot('game-normal-ok');
  // 틀린 경우 전부
  console.log('틀린 경우');
  await press(popBtn('처음부터'));
  await wait(500);
  await levelBtn('보통');
  await wait(400);
  await pickBtn('올리기 시작');
  await wait(600);
  await press(page.locator('button.mk-btn:visible', { hasText: /^바닥판 먼저/ }).first());
  await wait(1200);
  await shot('game-wrong-slab');
  await waitPhase(['ask'], 5000);
  console.log('  바닥판 먼저 뒤', JSON.stringify(await phase()));
  await choose('코어 먼저');
  await choose('얇게', 'game-wrong-thin');
  await press(popBtn('이 구간 다시'));
  await wait(600);
  await choose('코어 먼저');
  await choose('보통');
  await next();
  await choose('네모', 'game-wrong-square');
  await press(popBtn('이 구간 다시'));
  await wait(600);
  await choose('세 갈래 꼴');
  await next();
  await choose('추 없음', 'game-wrong-nodamper');
  await press(popBtn('이 구간 다시'));
  await wait(600);
  await choose('추 달기');
  await next();
  await waitPhase(['ask'], 6000);
  for (const [t, n] of [
    ['그대로 두기', 'game-wrong-keep'],
    ['코어를 얇게 바꾸기', 'game-wrong-turnthin'],
    ['추 떼기', 'game-wrong-turnnodamper']
  ]) {
    await choose(t, n);
    await press(popBtn('이 구간 다시'));
    await wait(700);
    await waitPhase(['ask'], 6000);
  }
  await press(page.locator('.mk-exp-close'));
  await wait(1000);
  console.log('닫음 → exp', (await st()).exp);
} else if (job === 'crane-wrong') {
  const id = 'build-crane';
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(400);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(1800);
  for (const n of [3, 2, 1, 5, 4]) {
    await press(page.locator('.mk-exp button', { hasText: new RegExp(`^${n}\\.`) }).first());
    await wait(1900);
    console.log(`  ${n} 번 누름 →`, (await visibleText('.mk-exp .mk-exp-note')).split(' | ').find((x) => /순서|올림틀을|윗부분을|새 마디를|묶었|키를/.test(x)));
    await shot(`crane-wrong-${n}`);
  }
  await press(page.locator('.mk-exp-close'));
  await wait(800);
} else if (job === 'quiz') {
  await page.evaluate(() => window.__museum.goto('build-quiz'));
  await wait(600);
  await page.evaluate(() => window.__museum.interact());
  await wait(900);
  const answers = [];
  for (let k = 0; k < 6; k++) {
    const q = await page.evaluate(() => document.querySelector('.mk-q-text, .mk-modal h3, .mk-q-q')?.textContent?.trim());
    const choices = await page.evaluate(() => [...document.querySelectorAll('.mk-q-choices button')].map((b) => b.textContent.trim()));
    // 일부러 첫 보기를 누른다(틀리면 풀이가 나오는지)
    await press(page.locator('.mk-q-choices button').first());
    await wait(500);
    const exp = await page.evaluate(() => document.querySelector('.mk-q-explain')?.textContent?.trim());
    answers.push({ q, choices, exp });
    await shot(`quiz-${k + 1}`);
    const nb = page.locator('.mk-q-explain button').first();
    if (await nb.count()) await press(nb);
    await wait(500);
  }
  console.log(JSON.stringify(answers, null, 1));
  await shot('quiz-end');
} else if (job === 'walk') {
  // 걸어 다니기: 정한 길을 W 로 걸으며 막히면(자리가 거의 안 바뀌면) 적는다
  const route = [
    [0, 13.5], [0, 8], [-6, 7], [-12, 7.5], [-18, 7.5], [-21.5, 5], [-22.5, -2], [-17.5, -8], [-14, -6.5], [-9, -6.8], [-6, -2], [-10, 0], [-10, 5.5],
    [-3, 6.5], [1.5, 0], [4, -2], [2, -8], [8, -8.5], [12, -8], [14, -4], [12, 0], [7, 1], [6.5, 6.5], [14, 6], [16.5, 1], [17, -12], [20, -12], [23, -3], [21, 0], [17, 6], [17, 11], [10, 11], [0, 12]
  ];
  await page.evaluate(([x, z]) => window.__museum.place(x, z, Math.PI), route[0]);
  await wait(400);
  const blocked = [];
  for (let i = 1; i < route.length; i++) {
    const [tx, tz] = route[i];
    const t0 = Date.now();
    let last = await st();
    let stuck = 0;
    while (Date.now() - t0 < 9000) {
      const s = await st();
      const d = Math.hypot(s.player.x - tx, s.player.z - tz);
      if (d < 0.7) break;
      await page.evaluate((y) => window.__museum.look(y), Math.atan2(s.player.x - tx, s.player.z - tz));
      await page.keyboard.down('w');
      await wait(260);
      await page.keyboard.up('w');
      const s2 = await st();
      if (Math.hypot(s2.player.x - last.player.x, s2.player.z - last.player.z) < 0.05) stuck++;
      else stuck = 0;
      last = s2;
      if (stuck >= 3) {
        blocked.push({ to: [tx, tz], at: [+s2.player.x.toFixed(2), +s2.player.z.toFixed(2)] });
        await page.evaluate(([x, z]) => window.__museum.place(x, z, 0), [tx, tz]);
        break;
      }
    }
  }
  console.log('막힌 곳', JSON.stringify(blocked));
} else if (job.startsWith('cam:')) {
  const v = job.slice(4).split(',').map(Number);
  await page.evaluate((v) => (window.__museum.view(v.slice(0, 3), v.slice(3)), window.__museum.hud(false)), v);
  await wait(1200);
  const i = await page.evaluate(() => window.__museum.info());
  console.log('calls', i.calls);
  await shot(`cam-${v.join('_')}`);
} else if (job === 'backs') {
  const views = [
    ['n-west', [-8, 4.5, -14], [-9, 2, 4]],
    ['n-east', [8, 4.5, -14.2], [6, 2, 6]],
    ['e-mid', [23, 4.5, 0], [-2, 2, 2]],
    ['s-east', [10, 4, 14], [8, 2, -6]],
    ['w-mid', [-23, 4.5, -2], [0, 2, 0]],
    ['top-high', [0, 13.4, 0.5], [0, 0, 0]]
  ];
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => (window.__museum.view(p, t), window.__museum.hud(false)), [p, t]);
    await wait(1100);
    const i = await page.evaluate(() => window.__museum.info());
    console.log(n, 'calls', i.calls);
    await shot(`backs-${n}`);
  }
} else {
  const all = ['build-origin', 'build-heights', 'build-core', 'build-concrete', 'build-wind', 'build-damper', 'build-crane', 'build-stayed', 'build-now-merdeka', 'build-now-fab'];
  const list = job === 'all' ? all : job.split(',');
  for (const id of list) await station(id);
}
console.log(errors.length ? '콘솔 오류:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
