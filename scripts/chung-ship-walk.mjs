// 조선관 전시대 모두 돌기: 진행 기록을 지운 뒤 전시대마다 앞으로 가서 열고(체험·설명·퀴즈) 닫는다.
// 닫은 뒤 걷던 자리로 돌아왔는지, 수첩 집계(본 전시대 수)·배지, 콘솔 오류를 찍는다. 크기 SIZE=390x844, 밝기 ENV=dark.
//  node scripts/chung-ship-walk.mjs [shot]   (shot 이면 전시대마다 열린 화면을 shots/chung/ship-walk-<id>-<크기>-<밝기>.png 로)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const env = process.env.ENV ?? 'bright';
const doShot = process.argv[2] === 'shot';
const touch = W < 700;
mkdirSync('shots/chung', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.setDefaultTimeout(180000);
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(){}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
await page.addInitScript((e) => {
  if (!sessionStorage.getItem('walk-cleared')) {
    localStorage.removeItem('chung-progress-v1');
    sessionStorage.setItem('walk-cleared', '1');
  }
  localStorage.setItem('musk-theme-v1', e);
}, env);
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/ship`);
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'ship' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(1500);
const st0 = await page.evaluate(() => window.__museum.state());
const ids = st0.stations.map((s) => s.id);
console.log('전시대', ids.length, '(extra', st0.stations.filter((s) => s.extra).length + ')', ids.join(','));
const tag = `${W}x${H}-${env}`;
let bad = 0;
for (const id of ids) {
  await page.evaluate((id) => window.__museum.goto(id), id);
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => window.__museum.state().player);
  await page.evaluate((id) => window.__museum.open(id), id);
  await page.waitForTimeout(2200);
  const s1 = await page.evaluate(() => window.__museum.state());
  if (doShot) await page.screenshot({ path: `shots/chung/ship-walk-${id}-${tag}.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1300);
  let s2 = await page.evaluate(() => window.__museum.state());
  if (s2.exp || s2.modal) {
    await page.evaluate(() => window.__museum.close());
    await page.waitForTimeout(1000);
    s2 = await page.evaluate(() => window.__museum.state());
  }
  const moved = Math.hypot(s2.player.x - before.x, s2.player.z - before.z);
  const ok = moved < 0.05 && !s2.exp && !s2.modal;
  if (!ok) bad++;
  console.log(id.padEnd(16), 'open', s1.exp ?? (s1.modal ? 'modal' : '-'), 'back', ok ? 'ok' : `NO(moved ${moved.toFixed(2)}, exp ${s2.exp}, modal ${s2.modal})`, 'at', before.x.toFixed(2), before.z.toFixed(2));
}
const fin = await page.evaluate(() => window.__museum.state());
const hall = fin.progress?.halls?.ship ?? fin.progress?.ship ?? fin.progress;
console.log('수첩', JSON.stringify(hall).slice(0, 400));
console.log('seen', fin.stations.filter((s) => s.seen).length, '/', fin.stations.length, '되돌아오기 실패', bad);
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
