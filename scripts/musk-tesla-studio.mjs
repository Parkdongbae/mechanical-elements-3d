// 테슬라 관 차 7종 검증 촬영: node scripts/musk-tesla-studio.mjs [차 id …|lineup]
// rears[-이름] = 뒷모습 모음(뒤·뒤 3/4). 그림은 shots/musk/tesla-car-<id>.png (옆·앞·뒤·위·앞 3/4·뒤 3/4), tesla-car-lineup-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.MUSK_URL ?? 'http://localhost:5274/';
mkdirSync('shots/musk', { recursive: true });
const ids = process.argv.slice(2);
const list = ids.length ? ids : ['model3', 'modelY', 'modelS', 'modelX', 'cybertruck', 'semi', 'cybercab', 'lineup'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 820 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
await page.goto(BASE + 'scripts/musk-tesla-studio.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.studioReady, null, { timeout: 120000 });
for (const id of list) {
  if (id.startsWith('rears')) {
    await page.evaluate(() => window.rears());
    await page.screenshot({ path: `shots/musk/tesla-car-${id}.png` });
    console.log(`shots/musk/tesla-car-${id}.png`);
    continue;
  }
  if (id === 'lineup') {
    for (const m of ['side', 'q']) {
      await page.evaluate((m) => window.lineup(m), m);
      await page.screenshot({ path: `shots/musk/tesla-car-lineup-${m}.png` });
      console.log(`shots/musk/tesla-car-lineup-${m}.png`);
    }
    continue;
  }
  await page.evaluate((id) => window.sheet(id), id);
  await page.screenshot({ path: `shots/musk/tesla-car-${id}.png` });
  console.log(`shots/musk/tesla-car-${id}.png`);
}
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors');
await browser.close();
