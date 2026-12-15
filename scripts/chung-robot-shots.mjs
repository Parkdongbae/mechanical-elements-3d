// 로보틱스관(주인 구역) 촬영: 관을 한 번 불러 여러 장면을 찍는다(다른 작업자와 함께 찍어 느릴 때를 위해 기다림을 길게).
//  node scripts/chung-robot-shots.mjs <밝기 bright|dark> <장면 …>
//  크기: SIZE=390x844 (그림 이름에 -390x844 가 붙는다)
//  장면: cam:x,y,z,tx,ty,tz[:이름]  |  open:전시대id[:이름]  |  near:전시대id[:이름]  |  follow[:이름]
//        click:글자[:이름](열린 체험의 단추 — 글자가 든 첫 단추) | seg:번호[:이름](열린 체험의 첫 고르기 묶음에서 번호)
//        slide:번호=값[:이름](열린 체험의 번호째 슬라이더) | wait:ms | close | shot:이름
//        eval=자바스크립트(페이지에서 실행) | until=자바스크립트 식(참이 될 때까지 최대 180초 기다림)
// 그림은 shots/chung/robot-<이름>[-크기]-<밝기>.png. 끝에 그리기 호출·콘솔 오류를 찍는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [env = 'bright', ...steps] = process.argv.slice(2);
mkdirSync('shots/chung', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const [VW, VH] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const phone = VW < 700;
const page = await browser.newPage({ viewport: { width: VW, height: VH }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
page.setDefaultTimeout(240000);
const sz = VW === 1280 && VH === 800 ? '' : `-${VW}x${VH}`;
const errors = [];
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' })
);
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 400));
  else if (m.text().startsWith('[robot]')) console.log('page:', m.text().slice(0, 300));
});
await page.addInitScript((e) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', e);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/robot`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'robot' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(2500);
const shot = async (name) => {
  await page.screenshot({ path: `shots/chung/robot-${name}${sz}-${env}.png` });
  console.log('shot', name);
};
let n = 0;
for (const s of steps) {
  if (s.startsWith('eval=')) {
    const r = await page.evaluate(s.slice(5));
    if (r !== undefined) console.log('eval', JSON.stringify(r)?.slice(0, 600));
    continue;
  }
  if (s.startsWith('until=')) {
    const t0 = Date.now();
    try {
      await page.waitForFunction(s.slice(6), null, { timeout: 180000, polling: 300 });
    } catch {
      console.log('until 시간 초과', s.slice(6));
    }
    console.log('until', ((Date.now() - t0) / 1000).toFixed(1), 's');
    continue;
  }
  const [kind, arg, nameArg] = s.split(':');
  const name = nameArg ?? `${kind}${++n}`;
  if (kind === 'cam') {
    const v = arg.split(',').map(Number);
    await page.evaluate((v) => {
      window.__museum.hud(false);
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
    await page.waitForTimeout(1800);
    await shot(name);
  } else if (kind === 'open' || kind === 'near') {
    await page.evaluate(() => {
      window.__museum.release?.();
      window.__museum.hud(true);
    });
    await page.evaluate((id) => window.__museum.goto(id), arg);
    await page.waitForTimeout(1000);
    if (kind === 'open') await page.evaluate((id) => window.__museum.open(id), arg);
    await page.waitForTimeout(2600);
    await shot(name);
  } else if (kind === 'slide') {
    const [i, v] = arg.split('=');
    await page.locator('.mk-exp input[type=range]').nth(Number(i)).fill(v);
    await page.waitForTimeout(1500);
    await shot(name);
  } else if (kind === 'click') {
    await page.locator('.mk-exp button', { hasText: arg }).first().click();
    await page.waitForTimeout(2600);
    await shot(name);
  } else if (kind === 'seg') {
    await page.locator('.mk-exp .mk-exp-seg').first().locator('button').nth(Number(arg)).click();
    await page.waitForTimeout(2600);
    await shot(name);
  } else if (kind === 'follow') {
    await page.evaluate(() => {
      window.__museum.release?.();
      window.__museum.hud(true);
    });
    await page.waitForTimeout(1500);
    await shot(arg ?? 'follow');
  } else if (kind === 'shot') await shot(arg);
  else if (kind === 'wait') await page.waitForTimeout(Number(arg));
  else if (kind === 'close') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1400);
  }
}
const info = await page.evaluate(() => window.__museum.info());
console.log('calls', info?.calls, 'tris', info?.triangles, 'groups', JSON.stringify(info?.groups ?? {}).slice(0, 400));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
