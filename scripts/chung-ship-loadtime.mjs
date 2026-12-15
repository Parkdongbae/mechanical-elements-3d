import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const h of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(){}\nexport function removeStyle(){}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
  const t0 = Date.now();
  await p.goto('http://localhost:5274/' + h);
  const hall = h.split('/').pop();
  await p.waitForFunction((hh) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === hh && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 150000, polling: 300 });
  console.log(h, Date.now() - t0, 'ms');
  await p.close();
}
await b.close();
