// 자동차관 포니 모양 확인 촬영: 회전 받침의 포니를 정한 방향으로 멈춰 세우고 옆·앞·뒤·비스듬히 찍는다.
//  node scripts/chung-car-pony.mjs <밝기 bright|dark> [peel 0~1]
// 그림은 shots/chung/carpony-<시점>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [env = 'bright', peelArg = '0'] = process.argv.slice(2);
mkdirSync('shots/chung', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/car`, { timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'car' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(1500);
// 회전 받침의 포니를 찾아 방향을 고정한다
const ok = await page.evaluate((peel) => {
  const kit = window.__carkit;
  if (!kit) return 'no kit';
  let best = null;
  let bd = 1e9;
  kit.root.traverse((o) => {
    if (o.name !== 'pony') return;
    const p = o.getWorldPosition(o.position.clone());
    const d = Math.hypot(p.x + 17, p.z - 0.6);
    if (d < bd) {
      bd = d;
      best = o;
    }
  });
  if (!best) return 'no pony';
  const spin = best.parent;
  window.__ponyYaw = 0;
  const tick = () => {
    spin.rotation.y = window.__ponyYaw - best.rotation.y;
    requestAnimationFrame(tick);
  };
  tick();
  window.__museum.hud(false);
  return 'ok ' + bd.toFixed(2);
}, Number(peelArg));
console.log(ok);
const cx = -17;
const cz = 0.6;
const views = [
  ['side', 0, [cx + 7.5, 0.95, cz], [cx, 0.68, cz]],
  ['side2', Math.PI, [cx + 7.5, 0.95, cz], [cx, 0.68, cz]],
  ['front', Math.PI / 2, [cx + 6.5, 0.9, cz], [cx, 0.68, cz]],
  ['rear', -Math.PI / 2, [cx + 6.5, 1.0, cz], [cx, 0.68, cz]],
  ['34f', 0.75, [cx + 5.2, 1.6, cz + 1.2], [cx, 0.62, cz]],
  ['34r', -0.9, [cx + 5.2, 1.7, cz + 1.0], [cx, 0.62, cz]],
  ['top', 0, [cx + 0.01, 7, cz], [cx, 0.5, cz]]
];
for (const [name, yaw, pos, tgt] of views) {
  await page.evaluate(([yaw, pos, tgt]) => {
    window.__ponyYaw = yaw;
    window.__museum.view(pos, tgt);
  }, [yaw, pos, tgt]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `shots/chung/carpony-${name}-${env}.png` });
  console.log('shot', name);
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
