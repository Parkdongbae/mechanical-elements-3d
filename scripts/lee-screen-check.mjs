// 화면·가전관 창업 세대 구역 확인(주인용): 전시대를 차례로 열고 단추·슬라이더를 눌러 본 뒤 찍고 닫는다. 퀴즈는 끝까지 푼다.
//  node scripts/lee-phone-check.mjs [전시대 id …|all|quiz] [dark|bright] [크기]
// 그림은 shots/lee/screen-chk-<id>-<단계>-<밝기>.png. 콘솔 오류는 끝에 모아 출력. 브라우저는 channel: 'chrome' 꼴만.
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
const lineSteps = (r) => ['slider:0=1000', '빔 끄기', 'slider:0=0', `slider:1=${r + 1}`, '빔 켜기'];
const PLAN = {
  'screen-bw-tv': [['dim', ['slider:0=20'], 1200], ['bright', ['slider:0=95'], 1200], ['air', ['공기 넣기'], 1800], ['vac', ['공기 빼기'], 1200], ['demo-air', ['시범 보기'], 7000], ['demo-end', [], 6000]],
  'screen-scan': [
    ['half', ['slider:0=500'], 900],
    ['line1', ['slider:0=1000'], 900],
    ['retrace-err', ['slider:0=0'], 900],
    ['overlap-err', ['slider:0=1000'], 900],
    ['reset', ['처음부터 다시'], 500],
    ['skipline', ['slider:0=1000', '빔 끄기', 'slider:0=0', 'slider:1=2', '빔 켜기', 'slider:0=1000'], 900],
    ['all-skip', ['빔 끄기', 'slider:0=0', 'slider:1=5', '빔 켜기', 'slider:0=1000'], 1200],
    ['reset2', ['처음부터 다시'], 500],
    ['good', [...[0, 1, 2, 3, 4].flatMap((r) => lineSteps(r)), 'slider:0=1000'], 900],
    ['demo', ['처음부터 다시', '시범 보기'], 10500],
    ['normal', ['보통'], 900],
    ['auto-slow', ['자동으로 훑기', 'slider:0=0'], 1600],
    ['auto-mid', ['slider:0=45'], 1600],
    ['auto-fast', ['slider:0=95'], 1600]
  ],
  'screen-color-dots': [['rg', ['slider:none'], 900], ['r', ['초록 전자총 켜짐'], 900], ['nomask', ['금속판 빼기'], 1500], ['all', ['초록 전자총 꺼짐', '파랑 전자총 꺼짐', '금속판 넣기'], 1500], ['none', ['빨강 전자총 켜짐', '초록 전자총 켜짐', '파랑 전자총 켜짐'], 900], ['demo-yellow', ['시범 보기'], 5600], ['demo-nomask', [], 8000], ['demo-end', [], 3500]],
  'screen-fridge': [['on', ['slider:none'], 1500], ['door', ['문 열기'], 5000], ['off', ['문 닫기', '압축기 끄기'], 1500], ['demo-run', ['시범 보기'], 6000], ['demo-door', [], 6000], ['demo-end', [], 4500]],
  'screen-washer': [['mid', ['slider:none'], 3000], ['fast', ['slider:0=100'], 3500], ['block', ['구멍 막기'], 2500], ['still', ['구멍 열기', 'slider:0=0'], 2500], ['demo-fast', ['시범 보기'], 8500], ['demo-block', [], 4000], ['demo-end', [], 9000]],
  'screen-quiz': 'quiz'
};
const list = !ids.length || ids[0] === 'all' ? Object.keys(PLAN) : ids.map((i) => (i === 'quiz' ? 'screen-quiz' : i));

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
await page.goto(BASE + '#/lee/screen', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'screen' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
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
    await page.evaluate(() => window.__museum.goto('screen-quiz'));
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await page.waitForTimeout(800);
    let n = 0;
    for (let k = 0; k < 12; k++) {
      const done = await page.evaluate(() => !!document.querySelector('.mk-q-result'));
      if (done) break;
      // 정답(data.ts 순서: 3·1·4·2·1·3번)을 누른다
      await page.evaluate((k) => document.querySelector(`.mk-q-choices button[data-k="${k}"]`)?.click(), [2, 0, 3, 1, 0, 2][k] ?? 0);
      await page.waitForTimeout(250);
      if (k === 0) await page.screenshot({ path: `shots/lee/screen-chk-quiz-1-${env}.png` });
      await page.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
      await page.waitForTimeout(250);
      n++;
    }
    const res = await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim());
    await page.screenshot({ path: `shots/lee/screen-chk-quiz-end-${env}.png` });
    console.log('quiz', n, '문제 넘김, 결과:', res);
    const prog = await page.evaluate(() => window.__museum.state().progress);
    console.log('progress', JSON.stringify(prog), 'saved', await page.evaluate(() => localStorage.getItem('lee-progress-v1')));
    await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
    continue;
  }
  const opened = await page.evaluate((i) => window.__museum.open(i), id);
  await page.waitForTimeout(1600);
  const st = await page.evaluate(() => window.__museum.state());
  console.log(id, 'open', opened, 'exp', st.exp);
  await page.screenshot({ path: `shots/lee/screen-chk-${id}-0-${env}.png`, timeout: 120000 });
  for (const [name, clicks, wait] of plan) {
    for (const t of clicks) await clickText(t);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `shots/lee/screen-chk-${id}-${name}-${env}.png`, timeout: 120000 });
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
