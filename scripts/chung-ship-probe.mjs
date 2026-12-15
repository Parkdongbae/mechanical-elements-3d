// 조선관 검사용: 관에 들어가 window.__shipkit 으로 장면을 살펴 JS 식 결과를 찍는다.
//  node scripts/chung-ship-probe.mjs "<JS 식(kit 사용)>"
import { chromium } from 'playwright';
const expr = process.argv[2] ?? 'kit.root.children.length';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(){}\nexport function removeStyle(){}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.type(), m.text().slice(0, 400)); });
page.on('pageerror', (e) => console.log('pageerror', e.stack || String(e)));
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/ship`);
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'ship', null, { timeout: 90000, polling: 500 }).catch(async (e) => { console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum?.state()))); throw e; });
await page.waitForTimeout(500);
const out = await page.evaluate((e) => { const kit = window.__shipkit; const THREE_ = null; return JSON.stringify(eval(e), null, 0); }, expr);
console.log(out);
await browser.close();
