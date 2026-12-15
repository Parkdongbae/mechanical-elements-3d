// 자동차관 그리기 호출 나눠 보기(검증용): node scripts/chung-car-groups.mjs [bright|dark]
import { chromium } from 'playwright';
const env = process.argv[2] === 'dark' ? 'dark' : 'bright';
const drill = process.argv[3] ?? '';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(){}\nexport function removeStyle(){}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
await page.addInitScript((e) => localStorage.setItem('musk-theme-v1', e), env);
await page.goto(`http://localhost:5274/#/chung/car`);
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'car', null, { timeout: 300000, polling: 500 });
const r = await page.evaluate((drill) => {
  const out = [];
  let base = window.__carkit.root;
  if (drill) base.traverse((o) => { if (o.name === drill) base = o; });
  base.children.forEach((c) => {
    let n = 0;
    const kinds = {};
    c.traverseVisible((o) => {
      if (o.isMesh || o.isPoints || o.isSprite) {
        n++;
        const k = (o.material?.name || o.material?.type || '?') + ':' + (o.geometry?.type || '');
        kinds[k] = (kinds[k] ?? 0) + 1;
      }
    });
    if (n) out.push([n, c.name || c.type, c.position.toArray().map((v) => +v.toFixed(1)).join(','), JSON.stringify(kinds).slice(0, 160)]);
  });
  return out.sort((a, b) => b[0] - a[0]);
}, drill);
for (const x of r) console.log(x.join(' | '));
await browser.close();
