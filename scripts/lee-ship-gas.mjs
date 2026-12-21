// 조선관 가스 구역(gas/) 촬영·검증: node scripts/lee-ship-gas.mjs [크기] [밝기] 명령…
//  크기: 1280x800(기본) | 390x844   밝기: bright | dark
//  명령(차례대로):
//   cam:x,y,z,tx,ty,tz      카메라 고정(HUD 숨김)          release      카메라 풀기
//   goto:id                 전시대 앞으로                   open:id      전시대 체험 열기       close
//   click:글자[:n]          조작 칸 단추 누르기(n 번째)     slider:n:값  n 번째 슬라이더 값
//   wait:ms                 기다리기                        shot:이름    shots/lee/ship-gas-<이름>-<크기>-<밝기>.png
//   calls:이름              그리기 호출 수                   text         조작 칸 글 출력       eval:자바스크립트
// gas/ 모듈은 부를 때마다 ?cb=<시각> 을 붙여 개발 서버가 새로 변환하게 한다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const argv = process.argv.slice(2);
const size = /^\d+x\d+$/.test(argv[0] ?? '') ? argv.shift() : '1280x800';
const env = argv[0] === 'dark' || argv[0] === 'bright' ? argv.shift() : 'bright';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
const CB = Date.now();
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
await page.route(/\/src\/lee\/halls\/ship\/.*\.ts(\?.*)?$/, (r) => {
  const u = new URL(r.request().url());
  u.search = `?cb=${CB}`;
  r.continue({ url: u.toString() });
});
page.on('pageerror', (e) => errors.push(`${e}`));
page.on('console', (m) => {
  if (m.type() === 'error' || (m.type() === 'warning' && /gas/.test(m.text()))) errors.push(m.text());
});
await page.addInitScript((t) => {
  try {
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/lee/ship', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'ship' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1500);

for (const cmd of argv) {
  const [op, ...rest] = cmd.split(':');
  const arg = rest.join(':');
  try {
    if (op === 'cam') {
      const v = arg.split(',').map(Number);
      await page.evaluate(() => window.__museum.hud(false));
      await page.evaluate(([a, b]) => window.__museum.view(a, b), [v.slice(0, 3), v.slice(3, 6)]);
      await page.waitForTimeout(700);
    } else if (op === 'release') {
      await page.evaluate(() => {
        window.__museum.release();
        window.__museum.hud(true);
      });
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await page.waitForTimeout(900);
    } else if (op === 'open') {
      await page.evaluate((id) => window.__museum.open(id), arg);
      await page.waitForTimeout(1800);
    } else if (op === 'close') {
      await page.evaluate(() => window.__museum.close());
      await page.waitForTimeout(900);
    } else if (op === 'click') {
      const [t, n] = arg.split(':');
      await page.locator('.mk-exp button', { hasText: t }).nth(Number(n ?? 0)).click();
      await page.waitForTimeout(350);
    } else if (op === 'slider') {
      const [n, v] = arg.split(':');
      await page.evaluate(
        ([n, v]) => {
          const el = document.querySelectorAll('.mk-exp input[type=range]')[n];
          el.value = v;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        },
        [Number(n), v]
      );
      await page.waitForTimeout(300);
    } else if (op === 'wait') {
      await page.waitForTimeout(Number(arg));
    } else if (op === 'shot') {
      const f = `shots/lee/ship-gas-${arg}-${size}-${env}.png`;
      await page.screenshot({ path: f });
      console.log('shot', f);
    } else if (op === 'calls') {
      await page.waitForTimeout(400);
      const i = await page.evaluate(() => window.__museum.info());
      console.log('calls', arg, i?.calls, 'tris', i?.triangles);
    } else if (op === 'text') {
      const t = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-text, .mk-exp-meter, .mk-exp-card')].map((e) => e.textContent.trim()).join(' | '));
      console.log('text', t);
    } else if (op === 'eval') {
      const r = await page.evaluate(arg);
      console.log('eval', JSON.stringify(r));
    } else console.log('?', cmd);
  } catch (e) {
    console.log('fail', cmd, String(e).slice(0, 300));
  }
}
console.log(errors.length ? `콘솔 오류 ${errors.length}:\n` + errors.slice(0, 20).join('\n') : '콘솔 오류 0');
await browser.close();
