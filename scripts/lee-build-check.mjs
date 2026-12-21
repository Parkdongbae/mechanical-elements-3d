// 건설관 주인 구역 확인(주인용): 전시대를 차례로 열고 단추·슬라이더를 눌러 본 뒤 찍고 닫는다. 퀴즈는 끝까지 푼다. room 은 방 전경 몇 장.
//  node scripts/lee-build-check.mjs [전시대 id …|all|quiz|room] [dark|bright] [크기]
// 그림은 shots/lee/build-chk-<id>-<단계>-<밝기>.png. 콘솔 오류는 끝에 모아 출력. 브라우저는 channel: 'chrome' 꼴만.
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
  'build-origin': [['1978', ['slider:0=1'], 1500], ['1984', ['slider:0=2'], 1500], ['demo', ['시범 보기'], 8500]],
  'build-heights': [['pet', ['페트로나스 트윈 타워'], 1500], ['tai', ['타이베이 101'], 1500], ['burj', ['부르즈 할리파'], 1800], ['demo', ['시범 보기'], 9000]],
  'build-core': [['w50', ['slider:0=50'], 2200], ['w100', ['slider:0=100'], 2500], ['demo', ['시범 보기'], 8000]],
  'build-concrete': [['h40', ['slider:0=40'], 2600], ['h100', ['slider:0=100'], 3800], ['demo', ['시범 보기'], 11000]],
  'build-wind': [['square', ['슬라이더 없음'], 1500], ['y', ['세 갈래 꼴'], 1500], ['taper', ['켜기'], 1500], ['demo', ['시범 보기'], 10500]],
  'build-quiz': 'quiz',
  room: 'room'
};
const list = !ids.length || ids[0] === 'all' ? Object.keys(PLAN) : ids.map((i) => (i === 'quiz' ? 'build-quiz' : i));

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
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
await page.goto(BASE + '#/lee/build', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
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
  if (txt === '슬라이더 없음') return;
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.trim() === t);
    if (b) b.click();
    return !!b;
  }, txt);
  if (!ok) console.log('  단추 없음:', txt);
};

for (const id of list) {
  const plan = PLAN[id];
  if (plan === 'room') {
    await page.evaluate(() => window.__museum.hud(false));
    const views = [
      ['over', [30, 22, 28, -4, 3, -2]],
      ['west', [-6, 6, 12, -18, 3, -3]],
      ['east', [10, 7, 13, 12, 3, -4]],
      ['towers', [-9, 6, 8, -9, 5, -10]],
      ['early', [-12, 4, 6, -21, 1.5, -4]],
      ['back', [8, 5, -13, -12, 3, 10]]
    ];
    for (const [n, v] of views) {
      await page.evaluate((v) => window.__museum.view(v.slice(0, 3), v.slice(3)), v);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `shots/lee/build-chk-room-${n}-${env}.png`, timeout: 120000 });
    }
    await page.evaluate(() => { window.__museum.release(); window.__museum.hud(true); });
    const info = await page.evaluate(() => window.__museum.info());
    console.log('room info', JSON.stringify(info).slice(0, 300));
    continue;
  }
  if (plan === 'quiz') {
    await page.evaluate(() => window.__museum.goto('build-quiz'));
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await page.waitForTimeout(800);
    let n = 0;
    for (let k = 0; k < 12; k++) {
      const done = await page.evaluate(() => !!document.querySelector('.mk-q-result'));
      if (done) break;
      // 정답(data.ts 순서: 3·2·4·1·3·2번)을 누른다
      await page.evaluate((k) => document.querySelector(`.mk-q-choices button[data-k="${k}"]`)?.click(), [2, 1, 3, 0, 2, 1][n] ?? 0);
      await page.waitForTimeout(250);
      if (n === 0) await page.screenshot({ path: `shots/lee/build-chk-quiz-1-${env}.png` });
      await page.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
      await page.waitForTimeout(250);
      n++;
    }
    const res = await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim());
    await page.screenshot({ path: `shots/lee/build-chk-quiz-end-${env}.png` });
    console.log('quiz', n, '문제 넘김, 결과:', res);
    console.log('progress', JSON.stringify(await page.evaluate(() => window.__museum.state().progress)));
    await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
    continue;
  }
  const opened = await page.evaluate((i) => window.__museum.open(i), id);
  await page.waitForTimeout(1800);
  const st = await page.evaluate(() => window.__museum.state());
  console.log(id, 'open', opened, 'exp', st.exp);
  await page.screenshot({ path: `shots/lee/build-chk-${id}-0-${env}.png`, timeout: 120000 });
  for (const [name, clicks, wait] of plan ?? []) {
    for (const t of clicks) await clickText(t);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `shots/lee/build-chk-${id}-${name}-${env}.png`, timeout: 120000 });
    const card = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-card')].map((d) => d.textContent.trim()).join(' | '));
    const meters = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-meter')].map((d) => d.textContent.trim() + ' ' + d.querySelector('b')?.style.width).join(' | '));
    console.log(' ', name, 'card:', card, meters ? 'meters: ' + meters : '');
  }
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
