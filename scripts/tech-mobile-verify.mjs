// 이동 통신·위성관 검증(검증·수정 담당): node scripts/tech-mobile-verify.mjs <장면들,쉼표> [크기] [밝기]
//  장면: cell handheld gen why first geo delay korea position near now quiz | walk | views | all
//  전시대는 가까이 걸어가(goto) 키보드 E 로 열고, 창의 단추·손잡이·3D 판은 실제 마우스·키보드로 누른다. 닫기는 Esc.
//  그림은 shots/tech/mobile-v-*.png, 그리기 호출 수·상태 글·콘솔 오류를 함께 출력한다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [sceneArg = 'all', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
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
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/comm/mobile', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'mobile' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const status = () => page.evaluate(() => document.querySelector('.mo-status')?.textContent ?? '');
let maxCalls = 0;
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  maxCalls = Math.max(maxCalls, info?.calls ?? 0);
  const file = `shots/tech/mobile-v-${name}-${tag}.png`;
  // 창 칸끼리 겹침 검사(앞 칸의 아래가 다음 칸의 위보다 아래면 겹침)
  const lap = await page.evaluate(() => {
    const b = document.querySelector('.mk-exp-body');
    if (!b) return [];
    const kids = Array.from(b.children).filter((e) => e.offsetParent);
    const out = [];
    for (let i = 0; i + 1 < kids.length; i++) {
      const r1 = kids[i].getBoundingClientRect();
      const r2 = kids[i + 1].getBoundingClientRect();
      if (r1.bottom - r2.top > 1.5) out.push(`${kids[i].className}↔${kids[i + 1].className} ${Math.round(r1.bottom - r2.top)}px`);
    }
    return out;
  });
  if (lap.length) console.log('!! 겹침', name, lap.join(' | '));
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await status()).slice(0, 140));
};
const settle = () => wait(touch ? 8000 : 2600);
/** 가까이 걸어가 키보드 E 로 연다 */
const openSt = async (id) => {
  await page.evaluate(() => window.__museum.close());
  await wait(400);
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(700);
  const near = await page.evaluate(() => window.__museum.state().near);
  await page.keyboard.press('KeyE');
  await wait(500);
  let exp = await page.evaluate(() => window.__museum.state().exp);
  if (exp !== id && (await page.evaluate(() => window.__museum.state().modal))) exp = id + '(모달)';
  if (!String(exp).startsWith(id)) {
    console.log(`!! ${id}: 가까이 갔을 때 열린 것 = ${exp} (near=${near}) — 훅으로 엶`);
    await page.evaluate((i) => window.__museum.open(i), id);
    exp = await page.evaluate(() => window.__museum.state().exp);
  } else console.log(`open ${id} by key E (near=${near})`);
  await settle();
};
const closeSt = async () => {
  await page.keyboard.press('Escape');
  await wait(800);
  const exp = await page.evaluate(() => window.__museum.state().exp);
  console.log('close →', exp === null ? '닫힘' : `안 닫힘(${exp})`);
};
const btn = async (label, exact = false, nth = 0) => {
  const loc = exact ? page.locator('.mk-exp button', { hasText: new RegExp(`^\\s*${label.replace(/[()]/g, '\\$&')}\\s*$`) }).nth(nth) : page.locator('.mk-exp button', { hasText: label }).nth(nth);
  await loc.scrollIntoViewIfNeeded();
  await loc.click();
  await wait(350);
};
/** 손잡이: 마우스로 대략 누른 뒤 화살표 키로 맞춘다 */
const setRange = async (k, target) => {
  const loc = page.locator('.mk-exp input[type=range]').nth(k);
  await loc.scrollIntoViewIfNeeded();
  const [min, max, step] = await loc.evaluate((r) => [Number(r.min), Number(r.max), Number(r.step) || 1]);
  const box = await loc.boundingBox();
  const f = (target - min) / (max - min);
  await page.mouse.click(box.x + 8 + f * (box.width - 16), box.y + box.height / 2);
  await wait(200);
  let v = Number(await loc.inputValue());
  let n = Math.round((target - v) / step);
  const key = n > 0 ? 'ArrowRight' : 'ArrowLeft';
  for (let i = 0; i < Math.min(300, Math.abs(n)); i++) await page.keyboard.press(key);
  await wait(300);
  v = Number(await loc.inputValue());
  return v;
};
/** 3D 월드 점을 실제 마우스로 누른다 */
const worldXY = (p) =>
  page.evaluate(([x, y, z]) => {
    const k = window.__mobilekit;
    const v = new k.camera.position.constructor(x, y, z).project(k.camera);
    const r = k.renderer.domElement.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }, p);
const clickWorld = async (p) => {
  const [x, y] = await worldXY(p);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await wait(350);
};
const l2w = (X, Z, yaw, lx, ly, lz) => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [X + lx * c + lz * s, ly, Z - lx * s + lz * c];
};
const scrollPanel = async (to = 'bottom') => {
  await page.evaluate((t) => {
    const p = document.querySelector('.mk-exp');
    if (p) p.scrollTop = t === 'bottom' ? p.scrollHeight : 0;
  }, to);
  await wait(400);
};

const S = {};
S.cell = async () => {
  await openSt('mobile-cell');
  await shot('cell-open');
  if (touch) return closeSt();
  const info = await page.evaluate(() => window.__mobileCell.info());
  // 코드 검사: 풀이(번호 세 가지)에 이웃 충돌이 없는지(19칸 전부)
  let clash = 0;
  info.nb.forEach((nb, i) => nb.forEach((j) => j >= 0 && info.sol[j] === info.sol[i] && clash++));
  console.log('풀이 이웃 충돌(19칸):', clash, '번호 종류:', new Set(info.sol).size);
  let a = -1, b = -1;
  for (let i = 0; i < info.nb.length && a < 0; i++) {
    if (!info.active[i] || info.fixed[i]) continue;
    for (const j of info.nb[i]) if (j > i && info.active[j] && !info.fixed[j]) { a = i; b = j; break; }
  }
  const clickCell = async (i) => clickWorld(await page.evaluate((i) => window.__mobileCell.pos(i), i));
  await clickCell(a);
  await clickCell(b);
  await wait(500);
  await shot('cell-fail');
  await clickCell(0);
  console.log('정해진 칸:', await status());
  await btn('모두 지우기');
  const cur = await page.evaluate(() => window.__mobileCell.info());
  for (let i = 0; i < cur.colors.length; i++) {
    if (!cur.active[i] || cur.fixed[i]) continue;
    for (let k = 0; k <= cur.sol[i]; k++) await clickCell(i);
  }
  await wait(600);
  await shot('cell-ok');
  await btn('보통', true);
  await wait(500);
  const n2 = await page.evaluate(() => window.__mobileCell.info());
  for (let i = 0; i < n2.colors.length; i++) for (let k = 0; k <= n2.sol[i]; k++) await clickCell(i);
  await wait(600);
  const fin = await page.evaluate(() => window.__mobileCell.info());
  let bad = 0;
  fin.nb.forEach((nb, i) => nb.forEach((j) => j >= 0 && fin.colors[j] === fin.colors[i] && bad++));
  console.log('보통 칠한 결과 이웃 충돌:', bad, '빈 칸:', fin.colors.filter((v) => v < 0).length);
  await shot('cell-normal-ok');
  await btn('시범 보기');
  await wait(4000);
  await shot('cell-demo-mid');
  await wait(6000);
  await shot('cell-demo-end');
  await closeSt();
};
S.handheld = async () => {
  await openSt('mobile-handheld');
  await shot('hand-open');
  await btn('1983년 9월 21일');
  await setRange(0, 45);
  await shot('hand-1983-turn');
  await closeSt();
};
S.gen = async () => {
  await openSt('mobile-generations');
  await shot('gen-open');
  await btn('3세대', true);
  await shot('gen-3');
  await btn('4세대', true);
  await shot('gen-4');
  await btn('5세대', true);
  await btn('우리나라 접기');
  await shot('gen-5-korea-hidden');
  await btn('보통', true);
  await btn('영상', true);
  await btn('1세대', true);
  await shot('gen-fail-early');
  await btn('목소리', true);
  await btn('3세대', true);
  console.log('늦은 세대:', await status());
  for (const [card, g] of [['목소리', '1세대'], ['디지털 목소리', '2세대'], ['글자 메시지', '2세대'], ['영상', '3세대'], ['많은 기기의 신호', '5세대']]) {
    await btn(card, true);
    await btn(g, true);
  }
  await wait(600);
  await shot('gen-normal-ok');
  await btn('시범 보기');
  await wait(11500);
  await shot('gen-demo-end');
  await btn('쉬움', true);
  await btn('시범 보기');
  await wait(10000);
  await shot('gen-easy-demo-end');
  await closeSt();
};
S.why = async () => {
  await openSt('mobile-sat-why');
  await shot('why-open');
  for (const r of ['증기선', '1858년 케이블', '1866년 케이블', '하늘 위의 중계기']) {
    await btn(r, true);
    await wait(r === '증기선' ? 3600 : 2800);
    if (r === '1858년 케이블') await shot('why-1858-broke');
  }
  await shot('why-all');
  await btn('보통', true);
  // 틀린 길 한 번, 그다음 맞는 길
  await btn('하늘 위의 중계기', true);
  await shot('why-normal-wrong');
  for (const r of ['증기선', '1858년 케이블', '1866년 케이블', '하늘 위의 중계기']) {
    await btn(r, true);
    await wait(500);
  }
  await shot('why-normal-done');
  await btn('시범 보기');
  await wait(17000);
  await shot('why-demo-end');
  await closeSt();
};
S.first = async () => {
  await openSt('mobile-sat-first');
  await shot('first-open');
  // 끊긴 때 누르기(실패) → 이어진 때를 기다려 누르기
  let gotFail = false, gotCut = false;
  for (let i = 0; i < 400; i++) {
    await btn('방송 보내기', true);
    const st = await status();
    if (!gotFail && st.includes('선이 이어지지 않았어요')) {
      gotFail = true;
      await shot('first-fail-unlinked');
    }
    if (!gotCut && st.includes('끊겼어요')) {
      gotCut = true;
      await shot('first-fail-cut');
    }
    if (st.includes('모두 보냈어요')) break;
    await wait(80);
  }
  await shot('first-ok');
  await btn('보통', true);
  await wait(1500);
  await shot('first-normal');
  await btn('처음부터', true);
  await btn('시범 보기');
  await wait(4000);
  await shot('first-demo-mid');
  await wait(6500);
  await shot('first-demo-end');
  console.log('보내는 중 끊김 실패 찍힘:', gotCut);
  await closeSt();
};
S.geo = async () => {
  await openSt('mobile-geo-orbit');
  await shot('geo-open');
  console.log('낮게 →', await setRange(0, 9000));
  await btn('하루 돌려 보기');
  await wait(9000);
  await shot('geo-low');
  console.log('높게 →', await setRange(0, 42000));
  await btn('하루 다시 돌려 보기');
  await wait(9000);
  await shot('geo-high');
  console.log('맞게 →', await setRange(0, 35800));
  await btn('하루 다시 돌려 보기');
  await wait(4000);
  await shot('geo-ok-mid');
  await wait(5000);
  await shot('geo-ok');
  await btn('지피에스 위성 높이로');
  await btn('하루 다시 돌려 보기');
  await wait(9000);
  await shot('geo-gps');
  await btn('보통', true);
  await btn('시범 보기');
  await wait(12000);
  await shot('geo-demo-mid');
  await wait(23000);
  await shot('geo-demo-end');
  await closeSt();
};
S.delay = async () => {
  await openSt('mobile-delay');
  await shot('delay-open');
  await btn('말하기', true);
  await wait(900);
  await shot('delay-going');
  await btn('말하기', true);
  await wait(300);
  await shot('delay-overlap');
  await wait(5500);
  for (let n = 0; n < 3; n++) {
    await btn('말하기', true);
    await wait(5300);
    if (n === 0) await shot('delay-one');
  }
  await shot('delay-ok');
  await btn('보통', true);
  await btn('말하기', true);
  await wait(3000);
  await shot('delay-normal');
  await wait(2500);
  await btn('시범 보기');
  await wait(2000);
  await shot('delay-demo-overlap');
  await wait(16000);
  await shot('delay-demo-end');
  await closeSt();
};
S.korea = async () => {
  await openSt('mobile-sat-korea');
  await shot('korea-open');
  for (const y of ['1967년 2월', '1970년 6월', '1995년 8월 5일']) {
    await btn(y, true);
    await wait(500);
    await shot('korea-' + y.slice(0, 4));
  }
  await closeSt();
};
S.position = async () => {
  await openSt('mobile-position');
  await shot('pos-open');
  const X = 13.6, Z = 6.6, yaw = Math.PI, BW = 1.9, BH = (1.9 * 11) / 16, TY = 1.13, th = -Math.PI / 2 + 0.4;
  const mapW = (m) => {
    const x = (m[0] / 16 - 0.5) * BW, y = (m[1] / 11 - 0.5) * BH, z = 0.026;
    const y2 = y * Math.cos(th) - z * Math.sin(th);
    const z2 = y * Math.sin(th) + z * Math.cos(th);
    return l2w(X, Z, yaw, x, TY + y2, 0.05 + z2);
  };
  await btn('위성 1');
  await shot('pos-1');
  await btn('위성 2');
  await shot('pos-2');
  await clickWorld(mapW([4.5, 4.2]));
  await shot('pos-2-placed-needmore');
  await btn('위성 3');
  await clickWorld(mapW([4.5, 4.2]));
  await shot('pos-3-wrong');
  await clickWorld(mapW([9.3, 5.2]));
  await wait(800);
  await shot('pos-3-ok');
  await btn('보통', true);
  await setRange(0, 1.6);
  await wait(400);
  await shot('pos-clock-bad');
  await btn('넷째 위성으로 시계 바로잡기');
  console.log('넷째 없이 바로잡기:', await status());
  await btn('위성 4');
  await btn('넷째 위성으로 시계 바로잡기');
  await wait(600);
  await shot('pos-fixing');
  await wait(2200);
  await shot('pos-fixed');
  await btn('시범 보기');
  await wait(8000);
  await shot('pos-demo-mid');
  await wait(11500);
  await shot('pos-demo-end');
  await closeSt();
};
S.near = async () => {
  await openSt('mobile-near');
  await shot('near-open');
  await setRange(0, 12);
  await shot('near-nfc-cut');
  await setRange(0, 70);
  await shot('near-ok');
  await btn('보통', true);
  await shot('near-normal');
  await btn('시범 보기');
  await wait(9500);
  await shot('near-demo-end');
  await closeSt();
};
S.now = async () => {
  await openSt('mobile-now');
  await shot('now-open');
  await btn('빅데이터', true);
  await shot('now-use-bigdata');
  await btn('확장 현실(XR)', true);
  await btn('카드 3');
  await shot('now-card3');
  await btn('만든 사람과 출처');
  await shot('now-picked');
  await btn('카드 1');
  await btn('꼭 필요할 때만 알려요');
  await scrollPanel('bottom');
  await shot('now-picked-bottom');
  await closeSt();
};
S.quiz = async () => {
  await openSt('mobile-quiz');
  await shot('quiz-open');
  const ans = [2, 0, 3, 1, 0, 2];
  for (let q = 0; q < 6; q++) {
    const pick = async (k) => {
      await page.locator(`.mk-q-choices button[data-k="${k}"]`).click({ timeout: 5000 });
      await wait(500);
    };
    if (q === 1) {
      await pick(3);
      await shot('quiz-q2-wrong');
    } else {
      await pick(ans[q]);
      if (q === 0) await shot('quiz-q1-right');
    }
    await page.locator('.mk-q-explain button').click();
    await wait(400);
  }
  await shot('quiz-end');
  await page.keyboard.press('Escape');
  await wait(500);
};
S.walk = async () => {
  // 들어선 자리에서 W 키로 동쪽으로 걸으며 가까운 전시대·자리를 기록한다
  await page.evaluate(() => window.__museum.place(-24.4, 0, Math.PI / 2));
  await wait(600);
  const log = [];
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 70; i++) {
    await wait(250);
    const s = await page.evaluate(() => window.__museum.state());
    log.push(`${s.player.x.toFixed(1)},${s.player.z.toFixed(1)} near=${s.near}`);
  }
  await page.keyboard.up('KeyW');
  console.log('걷기(통로, 서→동):', [...new Set(log)].filter((_, i) => i % 3 === 0).join(' | '));
  // 전시대 쪽으로 밀고 들어가기(뚫고 지나가는지): 각 전시대 앞에서 그 전시대 쪽으로 2초 걷기
  const st = await page.evaluate(() => window.__museum.state());
  for (const it of st.interactables.filter((i) => i.id.startsWith('station:'))) {
    const fromZ = it.z > 0 ? 1.0 : -1.0;
    const yaw = Math.atan2(0, it.z - fromZ);
    await page.evaluate(([x, z, y]) => window.__museum.place(x, z, y), [it.x, fromZ, yaw]);
    await wait(300);
    await page.keyboard.down('KeyW');
    await wait(2200);
    await page.keyboard.up('KeyW');
    const s2 = await page.evaluate(() => window.__museum.state());
    console.log(`${it.id} (${it.x},${it.z}) 쪽으로 밀기 → 멈춘 자리 ${s2.player.x.toFixed(2)},${s2.player.z.toFixed(2)} near=${s2.near}`);
  }
  console.log('문:', JSON.stringify(st.doors));
  for (const d of ['net', 'lobby']) {
    await page.evaluate((x) => window.__museum.goto('door:' + x), d);
    await wait(900);
    const s3 = await page.evaluate(() => window.__museum.state());
    console.log(`문 ${d} 앞: near=${s3.near}, 자리 ${s3.player.x},${s3.player.z}`);
  }
  await page.keyboard.press('KeyE');
  await wait(4000);
  console.log('동쪽 문에서 E → 주소', page.url());
};
S.views = async () => {
  // 구역별 눈높이, 천장, 위 시점, 구역 입구 패널과 손에 드는 전화
  await page.evaluate(() => window.__museum.hud(false));
  const views = [
    ['eye-A', [-24, 1.6, 0.5], [-16, 1.4, -1]],
    ['eye-A-hand', [-22.5, 1.6, 0.2], [-19.4, 1.2, 6.4]],
    ['eye-A-hand2', [-24.6, 1.6, 1.6], [-19.4, 1.2, 6.4]],
    ['eye-B', [-11, 1.6, 1], [-2, 1.6, -3]],
    ['eye-B-up', [-8, 1.6, 0], [-1, 5.8, 0]],
    ['eye-B2', [-3, 1.6, 1.5], [5, 1.4, 4]],
    ['eye-C', [9, 1.6, 0], [15, 1.3, 4]],
    ['eye-D', [16.5, 1.6, 0], [23, 1.3, -1]],
    ['eye-D-up', [17, 1.6, 0], [21, 4.5, 3]]
  ];
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await wait(1300);
    await shot(n);
  }
  await page.evaluate(() => window.__museum.view([0, 44, 0.01], [0, 0, 0]));
  await wait(1600);
  await shot('top');
  await page.evaluate(() => window.__museum.hud(true));
};

// 휴대폰 크기: 여섯 전시대를 열고 한 번씩 조작해 찍는다
S.phone = async () => {
  for (const [id, act] of [
    ['mobile-sat-why', async () => { await btn('1866년 케이블', true); await wait(2800); }],
    ['mobile-sat-first', async () => { await btn('시범 보기'); await wait(4500); }],
    ['mobile-delay', async () => { await btn('말하기', true); await wait(1500); }],
    ['mobile-cell', async () => {}],
    ['mobile-generations', async () => { await btn('3세대', true); }],
    ['mobile-position', async () => { await btn('위성 1'); await btn('위성 2'); }],
    ['mobile-geo-orbit', async () => {}],
    ['mobile-sat-korea', async () => { await btn('1995년 8월 5일', true); await wait(800); }]
  ]) {
    await openSt(id);
    await shot('phone-' + id.replace('mobile-', '') + '-open');
    try { await act(); } catch (e) { console.log('!! 조작 실패', id, String(e).slice(0, 120)); }
    await shot('phone-' + id.replace('mobile-', '') + '-act');
    await closeSt();
  }
};
const order = ['cell', 'handheld', 'gen', 'why', 'first', 'geo', 'delay', 'korea', 'position', 'near', 'now', 'quiz'];
const scenes = sceneArg === 'all' ? [...order, 'views', 'walk'] : sceneArg.split(',');
for (const sc of scenes) {
  try {
    await S[sc]();
  } catch (e) {
    console.log(`!! ${sc} 멈춤:`, String(e).slice(0, 300));
    await page.keyboard.press('Escape').catch(() => {});
  }
}
console.log('가장 많은 그리기 호출:', maxCalls);
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
