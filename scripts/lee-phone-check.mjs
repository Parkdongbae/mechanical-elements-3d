// 휴대전화관 다음 세대 구역 확인(주인용): 전시대를 차례로 열고 단추·슬라이더를 눌러 본 뒤 찍고 닫는다. 퀴즈는 끝까지 푼다.
//  node scripts/lee-phone-check.mjs [전시대 id …|all|quiz] [dark|bright] [크기]
// 그림은 shots/lee/phone-chk-<id>-<단계>-<밝기>.png. 콘솔 오류는 끝에 모아 출력. 브라우저는 channel: 'chrome' 꼴만.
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
  'phone-first': [['phone', ['SH-100 모형 올리기'], 1800], ['both', ['물 0.7 L 병 올리기'], 1800]],
  'phone-anycall': [['low', ['slider:0=10', 'slider:1=20'], 1500], ['high', ['slider:0=85'], 1500], ['sens', ['slider:1=95'], 1500]],
  'phone-quality': [['keep', ['계속 돌리기', '불량 일으키기'], 14000], ['stop', ['처음으로', '라인 세우기', '불량 일으키기'], 12000]],
  'phone-share': [['time', ['시간 나누기'], 1500], ['freq', ['주파수 나누기'], 1500], ['code', ['부호 나누기', 'slider:0=8'], 1500]],
  'phone-color': [['far', ['slider:0=0'], 1500], ['near', ['slider:0=100', 'slider:1=2', 'slider:2=0', 'slider:3=2'], 2000]],
  'phone-touch': [['touch', ['slider:0=30', 'slider:1=60', 'slider:2=0'], 1500], ['glove', ['장갑 낀 손가락'], 1500]],
  'phone-pen': [['finger', ['손가락'], 2000], ['pen', ['펜'], 2000]],
  'phone-fold-first': [['half', ['slider:0=50'], 1500], ['closed', ['slider:0=100'], 2000]],
  'phone-quiz': 'quiz'
};
const list = !ids.length || ids[0] === 'all' ? Object.keys(PLAN) : ids.map((i) => (i === 'quiz' ? 'phone-quiz' : i));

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
await page.goto(BASE + '#/lee/phone', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'phone' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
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
    await page.evaluate(() => window.__museum.goto('phone-quiz'));
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await page.waitForTimeout(800);
    let n = 0;
    for (let k = 0; k < 12; k++) {
      const done = await page.evaluate(() => !!document.querySelector('.mk-q-result'));
      if (done) break;
      await page.evaluate(() => document.querySelector('.mk-q-choices button')?.click());
      await page.waitForTimeout(250);
      if (k === 0) await page.screenshot({ path: `shots/lee/phone-chk-quiz-1-${env}.png` });
      await page.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
      await page.waitForTimeout(250);
      n++;
    }
    const res = await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim());
    await page.screenshot({ path: `shots/lee/phone-chk-quiz-end-${env}.png` });
    console.log('quiz', n, '문제 넘김, 결과:', res);
    await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
    continue;
  }
  const opened = await page.evaluate((i) => window.__museum.open(i), id);
  await page.waitForTimeout(1600);
  const st = await page.evaluate(() => window.__museum.state());
  console.log(id, 'open', opened, 'exp', st.exp);
  await page.screenshot({ path: `shots/lee/phone-chk-${id}-0-${env}.png`, timeout: 120000 });
  for (const [name, clicks, wait] of plan) {
    for (const t of clicks) await clickText(t);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `shots/lee/phone-chk-${id}-${name}-${env}.png`, timeout: 120000 });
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
