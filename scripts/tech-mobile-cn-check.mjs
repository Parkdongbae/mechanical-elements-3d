// 이동 통신·위성관 셀과 세대·가까운 무선과 앞으로 구역 검증 촬영: node scripts/tech-mobile-cn-check.mjs <장면> [크기] [밝기]
//  장면: cell | handheld | gen | near | now | quiz | walk | all   크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark
//  그림은 shots/tech/mobile-cn-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력. 단추·눌러야 하는 것은 실제 마우스·탭으로 누른다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'all', size = '1280x800', env = 'bright'] = process.argv.slice(2);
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
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'mobile' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/mobile-cn-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const status = await page.evaluate(() => document.querySelector('.mo-status')?.textContent ?? '');
  console.log('shot', file, 'calls', info?.calls, status ? '| ' + status : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 7000 : 2400);
};
const closeSt = async () => {
  await page.keyboard.press('Escape');
  await wait(700);
  if (await page.evaluate(() => !!window.__museum.state().exp)) {
    await page.locator('.mk-exp button', { hasText: '돌아가기' }).first().click().catch(() => {});
    await wait(700);
  }
};
const btn = async (label, exact = false) => {
  const loc = exact ? page.locator('.mk-exp button', { hasText: new RegExp(`^${label}$`) }).first() : page.locator('.mk-exp button', { hasText: label }).first();
  await loc.scrollIntoViewIfNeeded();
  await loc.click();
  await wait(450);
};
const setRange = async (v) => {
  await page.evaluate((x) => {
    const r = document.querySelector('.mk-exp input[type=range]');
    r.value = String(x);
    r.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
  await wait(500);
};
const phoneBottom = async (name) => {
  if (!touch) return;
  await page.evaluate(() => {
    const p = document.querySelector('.mk-exp');
    if (p) p.scrollTop = p.scrollHeight;
  });
  await wait(500);
  await shot(name + '-panelbottom');
};
/** 3D 안의 점을 실제 마우스로 누른다 */
const clickWorld = async ([x, y, z]) => {
  const p = await page.evaluate(([x, y, z]) => {
    const k = window.__mobilekit;
    const v = new k.camera.position.constructor(x, y, z).project(k.camera);
    const r = k.renderer.domElement.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }, [x, y, z]);
  await page.mouse.click(p[0], p[1]);
  await wait(350);
};
const clickCell = async (i) => clickWorld(await page.evaluate((i) => window.__mobileCell.pos(i), i));

const doCell = async () => {
  await openSt('mobile-cell');
  await shot('cell-open');
  await phoneBottom('cell-open');
  const info = await page.evaluate(() => window.__mobileCell.info());
  // 실패: 고정되지 않은 이웃한 두 칸에 같은 번호(둘 다 첫 번호)
  let a = -1, b = -1;
  for (let i = 0; i < info.nb.length && a < 0; i++) {
    if (!info.active[i] || info.fixed[i]) continue;
    for (const j of info.nb[i]) if (j > i && info.active[j] && !info.fixed[j]) { a = i; b = j; break; }
  }
  await clickCell(a);
  await clickCell(b);
  await wait(600);
  await shot('cell-fail');
  // 정해진 칸 눌러 보기
  await clickCell(0);
  await shot('cell-locked');
  // 성공: 풀이 번호가 되도록 누른 횟수 맞추기
  await btn('모두 지우기');
  const cur = (await page.evaluate(() => window.__mobileCell.info()));
  for (let i = 0; i < cur.colors.length; i++) {
    if (!cur.active[i] || cur.fixed[i]) continue;
    for (let k = 0; k <= cur.sol[i]; k++) await clickCell(i);
  }
  await wait(700);
  await shot('cell-ok');
  // 보통
  await btn('보통', true);
  await wait(500);
  await shot('cell-normal-open');
  const n2 = await page.evaluate(() => window.__mobileCell.info());
  for (let i = 0; i < n2.colors.length; i++) {
    for (let k = 0; k <= n2.sol[i]; k++) await clickCell(i);
  }
  await wait(700);
  await shot('cell-normal-ok');
  await btn('모두 지우기');
  await btn('시범 보기');
  await wait(3500);
  await shot('cell-normal-demo');
  await wait(9000);
  await shot('cell-normal-demo-end');
  await closeSt();
};
const doHand = async () => {
  await openSt('mobile-handheld');
  await shot('hand-open');
  await phoneBottom('hand-open');
  await btn('1983년 9월 21일');
  await setRange(40);
  await shot('hand-1983');
  await closeSt();
};
const doGen = async () => {
  await openSt('mobile-generations');
  await shot('gen-open');
  await phoneBottom('gen-open');
  await btn('3세대', true);
  await btn('우리나라');
  await shot('gen-easy-3');
  await btn('5세대', true);
  await shot('gen-easy-5');
  await btn('보통', true);
  await shot('gen-normal-open');
  // 실패: 영상 카드를 1세대에
  await btn('영상', true);
  await btn('1세대', true);
  await shot('gen-normal-fail-early');
  await btn('많은 기기의 신호', true);
  await btn('5세대', true);
  await btn('목소리', true);
  await btn('3세대', true);
  await shot('gen-normal-fail-late');
  await btn('목소리', true);
  await btn('1세대', true);
  await btn('디지털 목소리', true);
  await btn('2세대', true);
  await btn('글자 메시지', true);
  await btn('2세대', true);
  await btn('영상', true);
  await btn('3세대', true);
  await wait(800);
  await shot('gen-normal-ok');
  await phoneBottom('gen-normal-ok');
  await closeSt();
};
const doNear = async () => {
  await openSt('mobile-near');
  await shot('near-open');
  await phoneBottom('near-open');
  await setRange(12);
  await shot('near-nfc-cut');
  await setRange(70);
  await shot('near-ok');
  await btn('보통', true);
  await shot('near-normal');
  await closeSt();
};
const doNow = async () => {
  await openSt('mobile-now');
  await shot('now-open');
  await phoneBottom('now-open');
  await btn('카드 2');
  await shot('now-card2');
  await btn('받는 사람의 기분');
  await shot('now-picked');
  await phoneBottom('now-picked');
  await closeSt();
};
const doQuiz = async () => {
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
      await page.locator('.mk-q-explain button').click();
      await wait(400);
      await page.evaluate(() => {});
      // 틀려도 다시 풀 수 있어요: 이 판은 다음 문제로 넘어가므로 정답을 따로 누르지 않는다
      continue;
    }
    await pick(ans[q]);
    if (q === 0 || q === 5) await shot(`quiz-q${q + 1}-right`);
    await page.locator('.mk-q-explain button').click();
    await wait(400);
  }
  await shot('quiz-end');
  await page.keyboard.press('Escape');
  await wait(500);
};
const doWalk = async () => {
  const views = [
    ['A', [-24, 1.7, 0], [-16, 1.3, -3]],
    ['A2', [-17, 1.7, 1.2], [-17, 1.1, -6]],
    ['D', [15.5, 1.7, 0], [21, 1.1, -2]],
    ['D2', [24, 1.7, 1.5], [21, 1.1, 5]]
  ];
  await page.evaluate(() => window.__museum.hud(false));
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await wait(1400);
    await shot(`walk-${n}`);
  }
  await page.evaluate(() => window.__museum.view([-4, 38, 0.01], [-4, 0, 0]));
  await wait(1500);
  await shot('top-west');
  await page.evaluate(() => window.__museum.view([12, 38, 0.01], [12, 0, 0]));
  await wait(1500);
  await shot('top-east');
};
const scenes = { cell: doCell, handheld: doHand, gen: doGen, near: doNear, now: doNow, quiz: doQuiz, walk: doWalk };
if (scene === 'all') for (const k of Object.keys(scenes)) await scenes[k]();
else await scenes[scene]();
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
