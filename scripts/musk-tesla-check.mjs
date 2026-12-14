// 테슬라 관 검증자 촬영(HMR 막음, SIZE·THEME 환경 변수): node scripts/musk-tesla-check.mjs <이름> 단계...
// 테슬라 관(주인 작업자) 촬영: 여러 시점을 한 번에 찍고 프레임 시간·그리기 호출을 적는다.
// node scripts/musk-tesla-showroom.mjs <이름> "cam:x,y,z,tx,ty,tz" ["open:전시대id" | "js:식"] ...
// 그림은 shots/musk/tesla-own-<이름>-<번호>.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [, , name = 'x', ...steps] = process.argv;
const BASE = process.env.MUSK_URL ?? 'http://localhost:5274/';
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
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
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((th) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.theme = th;
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
}, process.env.THEME ?? 'dark');
await page.goto(BASE + '#/musk/tesla', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'tesla', null, { timeout: 90000, polling: 500 });
await page.waitForTimeout(2500);
// 다른 작업자의 파일 저장으로 관이 다시 불러와질 수 있어, 단계마다 안정될 때까지 기다린다
const settle = () =>
  page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'tesla' && !document.querySelector('.mk-fade.is-on') && window.__musk.state().stations.length > 10, null, { timeout: 90000, polling: 500 });
let n = 0;
async function runStep(s) {
  if (s.startsWith('logf:')) s = 'log:' + readFileSync(s.slice(5), 'utf8');
  if (s.startsWith('jsf:')) s = 'js:' + readFileSync(s.slice(4), 'utf8');
  if (!s.startsWith('js:') && !s.startsWith('wait:') && s !== 'close') await settle().then(() => page.waitForTimeout(800));
  if (s.startsWith('cam:')) {
    const v = s.slice(4).split(',').map(Number);
    await page.evaluate((v) => {
      window.__musk.hud(false);
      window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
  } else if (s.startsWith('open:')) {
    // open:전시대id|조작 코드1|조작 코드2 … (한 단계 안에서 바로 이어 실행 — 중간에 다시 불러와져도 덜 깨지게)
    const [id, ...codes] = s.slice(5).split('|');
    if (await page.evaluate(() => window.__musk.state().exp)) {
      await page.evaluate(() => window.__musk.close());
      await page.waitForTimeout(1200);
    }
    await page.evaluate((id) => {
      window.__musk.release();
      window.__musk.hud(true);
      window.__musk.goto(id);
      window.__musk.open(id);
    }, id);
    for (const c of codes) {
      await page.waitForTimeout(1300);
      if (c.startsWith('wait')) await page.waitForTimeout(Number(c.slice(4)));
      else await page.evaluate(c);
    }
    if (!(await page.evaluate(() => window.__musk?.state().exp))) throw new Error('experience not open');
  } else if (s.startsWith('do:')) {
    // 조작한 뒤 그대로 찍는다(퀴즈 창처럼 체험이 아닌 것)
    await page.evaluate(s.slice(3));
  } else if (s === 'close') {
    await page.evaluate(() => window.__musk.close());
  } else if (s.startsWith('log:')) {
    console.log('log', JSON.stringify(await page.evaluate(s.slice(4))));
    return;
  } else if (s.startsWith('js:')) {
    await page.evaluate(s.slice(3));
  } else if (s.startsWith('wait:')) {
    await page.waitForTimeout(Number(s.slice(5)));
    return;
  }
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__musk.frames(true));
  await page.waitForTimeout(1200);
  const f = await page.evaluate(() => window.__musk.frames(false));
  const i = await page.evaluate(() => window.__musk.info());
  const file = `shots/musk/tesla-chk-${name}-${n++}.png`;
  await page.screenshot({ path: file });
  console.log(file, s.slice(0, 60), 'fps', f?.fps, 'avg', f?.avg, 'calls', i?.calls, 'tri', i?.triangles, 'prog', i?.programs);
}
for (const s of steps) {
  for (let tries = 0; ; tries++) {
    try {
      await runStep(s);
      break;
    } catch (e) {
      if (tries >= 3) throw e;
      console.log('retry', s.slice(0, 30), String(e).slice(0, 80));
      await page.waitForTimeout(3000);
      await page.reload({ waitUntil: 'load', timeout: 90000 }).catch(() => {});
      await settle().catch(() => {});
      await page.waitForTimeout(1500);
    }
  }
}
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors');
await browser.close();
