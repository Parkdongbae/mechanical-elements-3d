// 조선관 주인 구역 확인(주인용): 전시대를 차례로 열고 단추·슬라이더를 눌러 본 뒤 찍고 닫는다. 퀴즈는 끝까지 푼다.
//  node scripts/lee-ship-check.mjs [전시대 id …|all|quiz] [dark|bright] [크기]
// 그림은 shots/lee/ship-chk-<id>-<단계>-<밝기>.png. 콘솔 오류는 끝에 모아 출력. 브라우저는 channel: 'chrome' 꼴만.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'dark';
const size = args.find((a) => /^\d+x\d+$/.test(a)) ?? '1280x800';
const ids = args.filter((a) => a !== env && a !== size);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? 'http://localhost:5281/';
mkdirSync('shots/lee', { recursive: true });

/** 전시대마다 할 일: [단계 이름, 누를 단추 글(여러 개), 기다릴 ms] — 'slider:n=v' 는 n번째 슬라이더를 v 로 */
const PLAN = {
  'ship-origin': [['mid', ['slider:0=30'], 1400], ['dock', ['slider:0=100'], 2600], ['demo', ['시범 보기'], 9500]],
  'ship-dp-why': [['thr', ['slider:none'], 4500], ['line', ['줄 방식'], 5200], ['thr2', ['추진기 방식'], 5200], ['demo', ['시범 보기'], 9500]],
  'ship-force-add': [['init', ['slider:none'], 1500], ['chain', ['화살표 이어 붙이기'], 1500], ['zero', ['합이 0인 예 보기'], 1800], ['demo', ['시범 보기'], 14000]],
  'ship-dp': 'dp',
  'ship-quiz': 'quiz'
};
const list = !ids.length || ids[0] === 'all' ? Object.keys(PLAN) : ids.map((i) => (i === 'quiz' ? 'ship-quiz' : i));

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` })
);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript((t) => {
  try {
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env);
await page.goto(BASE + '#/lee/ship', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'ship' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);

const clickText = async (txt) => {
  if (txt.startsWith('slider:')) {
    const [n, v] = txt.slice(7).split('=').map(Number);
    await page.evaluate(([n, v]) => {
      const el = document.querySelectorAll('.mk-exp input[type=range]')[n];
      if (!el) return;
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, [n, v]);
    return;
  }
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.trim() === t);
    if (b) b.click();
    return !!b;
  }, txt);
  if (!ok) console.log('  단추 없음:', txt);
};

for (const id of list) {
  const plan = PLAN[id];
  if (plan === 'quiz') {
    await page.evaluate(() => window.__museum.goto('ship-quiz'));
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await page.waitForTimeout(800);
    let n = 0;
    for (let k = 0; k < 12; k++) {
      const done = await page.evaluate(() => !!document.querySelector('.mk-q-result'));
      if (done) break;
      // 정답(data.ts 순서: 2·4·1·3·4·1번)을 누른다
      await page.evaluate((k) => document.querySelector(`.mk-q-choices button[data-k="${k}"]`)?.click(), [1, 3, 0, 2, 3, 0][k] ?? 0);
      await page.waitForTimeout(250);
      if (k === 0) await page.screenshot({ path: `shots/lee/ship-chk-quiz-1-${env}.png` });
      await page.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
      await page.waitForTimeout(250);
      n++;
    }
    const res = await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim());
    await page.screenshot({ path: `shots/lee/ship-chk-quiz-end-${env}.png` });
    console.log('quiz', n, '문제 넘김, 결과:', res);
    const prog = await page.evaluate(() => window.__museum.state().progress);
    console.log('progress', JSON.stringify(prog), 'saved', await page.evaluate(() => localStorage.getItem('lee-progress-v1')));
    await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
    continue;
  }

  if (plan === 'dp') {
    const snap = async (n) => page.screenshot({ path: `shots/lee/ship-chk-dp-${n}-${env}.png`, timeout: 120000 });
    const st = () => page.evaluate(() => JSON.stringify(window.__dp.state()));
    await page.evaluate(() => window.__museum.open('ship-dp'));
    await page.waitForTimeout(1800);
    await snap('0-hole');
    await clickText('다음');
    await page.waitForTimeout(900);
    await snap('1-read');
    await clickText('다음');
    await page.waitForTimeout(900);
    // 틀린 입력: 추진기를 바다 합력과 같은 쪽으로
    await page.evaluate(() => { const s = window.__dp.sea().sum; window.__dp.setThr(0, s.x / 3, s.z / 3); });
    await page.waitForTimeout(900);
    await snap('2-same-wrong');
    console.log('same-wrong why', (await st()).slice(0, 400));
    // 모자람
    await page.evaluate(() => { const s = window.__dp.sea().sum; window.__dp.setThr(0, -s.x / 8, -s.z / 8); });
    await page.waitForTimeout(900);
    console.log('short why', (await page.evaluate(() => window.__dp.state().why)));
    await snap('3-short');
    // 맞게
    await page.evaluate(() => { const s = window.__dp.sea().sum; window.__dp.setThr(0, -s.x / 4, -s.z / 4); });
    await page.waitForTimeout(900);
    console.log('good why', (await page.evaluate(() => window.__dp.state().why)), JSON.stringify(await page.evaluate(() => window.__dp.balance())));
    await snap('4-good');
    await clickText('출발! 바다 힘 켜기');
    await page.waitForTimeout(6000);
    await snap('5-run');
    await page.waitForTimeout(11000);
    console.log('easy end', (await st()).slice(0, 300), 'popup:', await page.evaluate(() => document.querySelector('.sd-pop')?.textContent?.slice(0, 80)));
    await snap('6-result-ok');
    await clickText('한 번 더 해 보기');
    await page.waitForTimeout(500);
    // 보통: 아무것도 안 하고 출발 → 아쉬움
    await clickText('보통');
    await page.waitForTimeout(800);
    await clickText('다음');
    await clickText('다음');
    await page.waitForTimeout(500);
    await snap('7-normal-setup');
    await clickText('출발! 바다 힘 켜기');
    await page.waitForTimeout(10000);
    await snap('8-normal-drift');
    await page.waitForTimeout(8000);
    console.log('normal fail', (await st()).slice(0, 300), 'popup:', await page.evaluate(() => document.querySelector('.sd-pop')?.textContent?.slice(0, 80)));
    await snap('9-result-no');
    await clickText('한 번 더 해 보기');
    await page.waitForTimeout(500);
    await clickText('시범 보기');
    for (const [k, ms] of [[1, 3000], [2, 3000], [3, 3000], [4, 3500], [5, 4500]]) {
      await page.waitForTimeout(ms);
      await snap(`d${k}-demo`);
    }
    await page.waitForTimeout(3500);
    console.log('demo end', (await st()).slice(0, 200));
    await page.evaluate(() => window.__museum.close());
    await page.waitForTimeout(900);
    console.log('  닫은 뒤 exp', (await page.evaluate(() => window.__museum.state())).exp);
    continue;
  }
  const opened = await page.evaluate((i) => window.__museum.open(i), id);
  await page.waitForTimeout(1600);
  const st = await page.evaluate(() => window.__museum.state());
  console.log(id, 'open', opened, 'exp', st.exp);
  await page.screenshot({ path: `shots/lee/ship-chk-${id}-0-${env}.png`, timeout: 120000 });
  for (const [name, clicks, wait] of plan) {
    for (const t of clicks) await clickText(t);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `shots/lee/ship-chk-${id}-${name}-${env}.png`, timeout: 120000 });
    const card = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-card')].map((d) => d.textContent.trim()).join(' | '));
    const meters = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-meter')].map((d) => d.textContent.trim() + ' ' + d.querySelector('b')?.style.width).join(' | '));
    console.log(' ', name, 'card:', card, meters ? 'meters: ' + meters : '');
  }
  // 시범 보기 단추가 있는지
  const hasDemo = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent.trim() === '시범 보기'));
  await page.evaluate(() => window.__museum.close());
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => window.__museum.state());
  console.log('  시범 보기', hasDemo, '닫은 뒤 exp', after.exp);
}
const info = await page.evaluate(() => window.__museum.info());
console.log('calls(마지막 화면)', info?.calls);
console.log(errors.length ? '콘솔 오류:\n' + errors.join('\n') : 'no console errors');
await browser.close();
