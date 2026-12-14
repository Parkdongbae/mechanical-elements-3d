// 운전 체험 과제 1(회생 제동으로 정지선에 서기)을 끝까지: 가속을 놓는 속도를 나눠 찾아 성공·실패 판정을 모두 확인한다.
import { chromium } from 'playwright';
const BASE = process.env.MUSK_URL ?? 'http://localhost:5274/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => { const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}'); s.theme = 'dark'; s.quality = 'high'; localStorage.setItem('mech3d-settings-v1', JSON.stringify(s)); });
await page.goto(BASE + '#/musk/tesla', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'tesla', null, { timeout: 120000 });
await page.evaluate(() => { window.__musk.goto('drive-test'); window.__musk.open('drive-test'); });
await page.waitForFunction(() => !!window.__muskDrive, null, { timeout: 20000 });
await page.waitForTimeout(2000);
const ds = () => page.evaluate(() => window.__muskDrive.state());
// 초록 막대(예상 정지 자리)가 정지선에 닿을 때(m1gap ≥ 목표) 발을 뗀다. 목표를 바꿔 성공·지나침·너무 앞 세 경우를 모두 본다
for (const [run, target] of [[0, -14], [1, 8], [2, -30]]) {
  await page.evaluate(() => window.__muskDrive.mission(1));
  await page.waitForTimeout(300);
  await page.keyboard.down('w');
  let q;
  for (let i = 0; i < 600; i++) { q = await ds(); if (q.m1gap >= target && q.kmh > 40) break; await page.waitForTimeout(20); }
  await page.keyboard.up('w');
  console.log('release', target, 'kmh', q.kmh, 'gap', q.m1gap, 'phase', q.phase);
  if (run === 0) {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'shots/musk/drive-m1-coast.png' });
    // 학생처럼: 초록 막대가 정지선보다 많이 앞이면 가속 페달을 살짝 밟아 맞춘다
    for (let i = 0; i < 200; i++) {
      const g = await ds();
      if (g.phase === 'done' || g.kmh < 3) break;
      if (g.m1gap < -3) { await page.keyboard.down('w'); await page.waitForTimeout(60); await page.keyboard.up('w'); }
      await page.waitForTimeout(120);
    }
  }
  let s;
  for (let i = 0; i < 900; i++) { s = await ds(); if (s.phase === 'done') break; await page.waitForTimeout(100); }
  console.log('target', target, '->', s.result, 'pct', s.pct);
  await page.screenshot({ path: `shots/musk/drive-m1-result${run}.png` });
}
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors');
await browser.close();
