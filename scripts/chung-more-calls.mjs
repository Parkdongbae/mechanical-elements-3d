// 전자·의료관 그리기 호출 세기: 위 시점의 info().calls + 관(kit.root) 메시 수(양면 반투명은 2로 셈) + 묶음별.
//  node scripts/chung-more-calls.mjs [bright|dark]
import { chromium } from 'playwright';
const env = process.argv[2] ?? 'bright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(){}\nexport function removeStyle(){}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' }));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript((e) => localStorage.setItem('musk-theme-v1', e), env);
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/more`);
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'more' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__museum.hud(false); window.__museum.view([0, 17, 6], [0, 0, 0]); });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => window.__museum.info());
const WHO = process.argv[3] ?? '';
const own = await page.evaluate((WHO) => {
  const kit = window.__morekit;
  const by = {};
  let tot = 0;
  kit.root.traverseVisible((o) => {
    if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let n = 0;
    for (const m of mats) n += m.transparent && m.side === 2 ? 2 : 1;
    tot += n;
    let top = o;
    while (top.parent && top.parent !== kit.root) top = top.parent;
    if (WHO && (top.name === WHO || (WHO === 'Group' && top.type === 'Group' && !top.name))) {
      const m0 = mats[0];
      by['  · ' + (m0.name || m0.type) + ' ' + (m0.color ? m0.color.getHexString() : '') + ' ' + (o.geometry?.type) + (o.isInstancedMesh ? ' inst' : '') + ' @' + o.getWorldPosition(new o.position.constructor()).toArray().map((v) => v.toFixed(1)).join(',')] = n;
    }
    const k = (top.name || top.type) + (top === o ? ':' + (mats[0].name || o.geometry?.type) : '');
    by[k] = (by[k] || 0) + n;
  });
  return { tot, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 80) };
}, WHO);
console.log(env, 'calls(위 시점)', info.calls, '관 메시', own.tot);
console.log(own.by.map(([k, v]) => `${v}\t${k}`).join('\n'));
console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no console errors');
await browser.close();
