// 전자·의료관 촬영: 관을 한 번 불러 여러 장면을 찍는다(다른 작업자와 함께 찍어 느릴 때를 위해 기다림을 길게).
//  node scripts/chung-more-shots.mjs <밝기 bright|dark> <장면 …>
//  크기: SIZE=390x844 (그림 이름에 -390x844 가 붙는다)
//  장면: cam:x,y,z,tx,ty,tz[:이름]  |  open:전시대id[:이름]  |  slide:값[:이름](열린 체험의 첫 슬라이더) | click:글자[:이름[:기다림ms]](열린 체험의 단추)
//        wait:ms | close | near:전시대id[:이름]
// 그림은 shots/chung/more-<이름>-<밝기>.png. 끝에 그리기 호출·콘솔 오류를 찍는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [env = 'bright', ...steps] = process.argv.slice(2);
mkdirSync('shots/chung', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const [VW, VH] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const phone = VW < 700;
const page = await browser.newPage({ viewport: { width: VW, height: VH }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
const sz = VW === 1280 && VH === 800 ? '' : `-${VW}x${VH}`;
const errors = [];
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' })
);
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300));
});
await page.addInitScript((e) => {
  try {
    localStorage.setItem('musk-theme-v1', e);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/more`, { timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'more' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(1500);
let n = 0;
for (const s of steps) {
  const [kind, arg, nameArg, msArg] = s.split(':');
  const name = nameArg ?? `${kind}${++n}`;
  if (kind === 'cam') {
    const v = arg.split(',').map(Number);
    await page.evaluate((v) => {
      window.__museum.hud(false);
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/chung/more-${name}${sz}-${env}.png` });
    console.log('shot', name);
  } else if (kind === 'open' || kind === 'near') {
    await page.evaluate(() => {
      window.__museum.release?.();
      window.__museum.hud(true);
    });
    await page.evaluate((id) => window.__museum.goto(id), arg);
    await page.waitForTimeout(800);
    if (kind === 'open') await page.evaluate((id) => window.__museum.open(id), arg);
    // 느린 headless 에서는 카메라 이동(약 1초)이 여러 초 걸린다 — 끝날 때까지 기다린다(OPENWAIT ms)
    await page.waitForTimeout(Number(process.env.OPENWAIT ?? 5000));
    await page.screenshot({ path: `shots/chung/more-${name}${sz}-${env}.png` });
    console.log('shot', name);
  } else if (kind === 'slide') {
    await page.locator('.mk-exp input[type=range]').first().fill(arg);
    await page.waitForTimeout(Number(process.env.SLIDEWAIT ?? 2500));
    await page.screenshot({ path: `shots/chung/more-${name}${sz}-${env}.png` });
    console.log('shot', name);
  } else if (kind === 'click') {
    await page.locator('.mk-exp button', { hasText: arg }).first().click();
    await page.waitForTimeout(msArg ? Number(msArg) : Number(process.env.CLICKWAIT ?? 2600));
    await page.screenshot({ path: `shots/chung/more-${name}${sz}-${env}.png` });
    console.log('shot', name);
  } else if (kind === 'follow') {
    await page.evaluate(() => { window.__museum.release?.(); window.__museum.hud(true); });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/chung/more-${arg ?? 'follow'}${sz}-${env}.png` });
    console.log('shot follow');
  } else if (kind === 'wait') await page.waitForTimeout(Number(arg));
  else if (kind === 'close') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
  }
}
const info = await page.evaluate(() => window.__museum.info());
console.log('calls', info?.calls, 'tris', info?.triangles);
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
