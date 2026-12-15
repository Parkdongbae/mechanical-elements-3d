// 겹침(z-fighting) 후보 근접 촬영: 표본점 pt 를 카메라 쪽(cam) 방향으로 d m 떨어져 비스듬히 내려다본다.
//   node scripts/musk-zfight-shots.mjs <목록.json> <태그> [bright|dark|both] [이름,…]
//   목록: [{ "name": "lobby-car", "hall": "lobby", "pt": [x,y,z], "cam": [x,y,z], "d": [0.9, 2.2], "up": 0.4, "player": [x,z,yaw] }]
//   그림: shots/musk/zf-<태그>-<이름>-<d>-<a|b>-<모드>.png  (a, b 는 카메라를 2 cm 옮겨 0.7초 뒤 다시 찍은 것)
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [, , listFile, tag = 'x', modeArg = 'dark', only = ''] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
let list = JSON.parse(readFileSync(listFile, 'utf8'));
if (only) list = list.filter((c) => only.split(',').includes(c.name));
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openPage(hall, mode) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.on('pageerror', (e) => errors.push(`[${hall}/${mode}] ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${hall}/${mode}] ${m.text()}`));
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  await page.addInitScript((m) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', m);
    } catch {}
  }, mode);
  await page.goto(BASE + (hall === 'lobby' ? '#/musk' : `#/musk/${hall}`), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__musk.hud(false));
  return page;
}

const modes = modeArg === 'both' ? ['bright', 'dark'] : [modeArg];
for (const mode of modes) {
  const halls = [...new Set(list.map((c) => c.hall))];
  for (const h of halls) {
    const p = await openPage(h, mode);
    for (const c of list.filter((q) => q.hall === h)) {
      // player: [x, z, yaw] — 사람을 그 자리에 세운다(문 앞이면 문이 열린다)
      if (c.player) {
        await p.evaluate((pl) => window.__musk.place(pl[0], pl[1], pl[2] ?? 0), c.player);
        await p.waitForTimeout(1500);
      }
      const [px, py, pz] = c.pt;
      let dx = c.cam[0] - px, dy = c.cam[1] - py + (c.up ?? 0), dz = c.cam[2] - pz;
      const L = Math.hypot(dx, dy, dz) || 1;
      dx /= L; dy /= L; dz /= L;
      for (const d of c.d ?? [0.9, 2.2]) {
        for (const [k, off] of [['a', 0], ['b', 0.02]]) {
          const pos = [px + dx * d + off, py + dy * d + off * 0.5, pz + dz * d - off];
          await p.evaluate(([pos, t]) => window.__musk.view(pos, t), [pos, c.pt]);
          await p.waitForTimeout(700);
          const f = `shots/musk/zf-${tag}-${c.name}-${d}-${k}-${mode}.png`;
          await p.screenshot({ path: f });
          console.log('shot', f);
        }
      }
    }
    await p.close();
  }
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
