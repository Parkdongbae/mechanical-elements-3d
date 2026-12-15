// 관마다 벽 패널 그림(캔버스 텍스처)을 그대로 PNG 로 꺼낸다 — 막대·표 글자 가림 확인용.
//   node scripts/musk-panel-dump.mjs <태그> [관,관…]   → shots/musk/panels-<태그>/<관>-<번호>.png
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , tag = 'x', only = 'lobby,tesla,spacex,starlink,optimus,neuralink,boring,energy'] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const dir = `shots/musk/panels-${tag}`;
mkdirSync(dir, { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
for (const hall of only.split(',')) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(`[${hall}] ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${hall}] ${m.text()}`));
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` })
  );
  await page.goto(BASE + (hall === 'lobby' ? '#/musk' : '#/musk/' + hall), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h, hall, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const imgs = await page.evaluate(() => {
    const out = [];
    const seen = new Set();
    window.__sceneMgr.scene.traverse((o) => {
      const m = o.material;
      if (!m || Array.isArray(m)) return;
      const img = m.map?.image;
      if (!img || !(img instanceof HTMLCanvasElement) || seen.has(img)) return;
      if (img.width < 700 || img.height < 300) return;
      seen.add(img);
      out.push(img.toDataURL('image/png'));
    });
    return out;
  });
  imgs.forEach((d, i) => writeFileSync(`${dir}/${hall}-${String(i).padStart(2, '0')}.png`, Buffer.from(d.split(',')[1], 'base64')));
  console.log(hall, imgs.length);
  await page.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
