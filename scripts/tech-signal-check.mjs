// 신호와 글의 관(signal) 체험 촬영: node scripts/tech-signal-check.mjs <크기> <밝기> <전시대> <동작 …>
//  동작: click:<단추 글>(창 안 단추를 글로 찾아 누름, 같은 글이 여럿이면 click:<글>#n) · wait:<ms> · shot:<이름> · calls(그리기 호출 출력)
//        state(체험 상태 글 출력) · esc(체험 닫기) · top(위 시점) · cam:x,y,z,tx,ty,tz
//  예) node scripts/tech-signal-check.mjs 1280x800 bright signal-beacon-play shot:open click:"불 다섯" "click:불 올리기" wait:8000 shot:fail
// 그림은 shots/tech/signal-<전시대 끝>-<이름>-<크기>-<밝기>.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [size = '1280x800', env = 'bright', station = '-', ...steps] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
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
page.on('pageerror', (e) => errors.push(`${e}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(`${BASE}#/tech/comm/signal`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'signal' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const short = station.replace(/^signal-/, '');
if (station !== '-') {
  await page.evaluate((id) => window.__museum.goto(id), station);
  await page.waitForTimeout(600);
  await page.evaluate((id) => window.__museum.open(id), station);
  await page.waitForTimeout(touch ? 6000 : 2200);
}
for (const s of steps) {
  if (s.startsWith('click:')) {
    let label = s.slice(6);
    let nth = 0;
    const m = label.match(/^(.*)#(\d+)$/);
    if (m) {
      label = m[1];
      nth = Number(m[2]);
    }
    const loc = page.locator('.mk-exp button', { hasText: label });
    const n = await loc.count();
    if (!n) {
      console.log('NO BUTTON', label);
      continue;
    }
    // 글이 정확히 같은 단추를 먼저
    let idx = -1;
    let seen = 0;
    for (let i = 0; i < n; i++) {
      const t = (await loc.nth(i).innerText()).trim();
      if (t === label) {
        if (seen === nth) {
          idx = i;
          break;
        }
        seen++;
      }
    }
    await loc.nth(idx >= 0 ? idx : nth).click();
    await page.waitForTimeout(250);
  } else if (s.startsWith('slider:')) {
    await page.evaluate((v) => {
      const i = document.querySelector('.mk-exp input[type=range]');
      if (!i) return;
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }, s.slice(7));
    await page.waitForTimeout(900);
  } else if (s.startsWith('wait:')) await page.waitForTimeout(Number(s.slice(5)));
  else if (s.startsWith('shot:')) {
    const file = `shots/tech/signal-${short}-${s.slice(5)}-${size}-${env}.png`;
    await page.screenshot({ path: file });
    console.log('shot', file);
  } else if (s === 'calls') {
    await page.waitForTimeout(400);
    const i = await page.evaluate(() => window.__museum?.info());
    console.log('calls', i?.calls, 'tris', i?.triangles);
  } else if (s === 'zonecount') {
    // 보이는 메시(재질 묶음 수 포함)를 x 위치로 나눠 센다: 구역 A(x < −6)와 문·방 공통(벽 등 큰 것)은 따로
    const r = await page.evaluate(() => {
      const kit = window.__sgkit;
      if (!kit) return null;
      let root = kit.root;
      while (root.parent) root = root.parent;
      const out = { A: 0, rest: 0, big: 0, names: {} };
      const box = { min: [0, 0, 0], max: [0, 0, 0] };
      const v = { x: 0, y: 0, z: 0 };
      root.updateMatrixWorld(true);
      root.traverseVisible((o) => {
        if (!o.isMesh && !o.isSprite && !o.isPoints && !o.isLine) return;
        const n = Array.isArray(o.material) ? Math.max(1, o.geometry.groups.length) : 1;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const bs = o.geometry.boundingSphere;
        const c = bs.center.clone().applyMatrix4(o.matrixWorld);
        const big = bs.radius * o.matrixWorld.getMaxScaleOnAxis() > 9;
        if (big) out.big += n;
        else if (c.x < -6 && Math.abs(c.z) < 30) out.A += n;
        else out.rest += n;
        if (!big && c.x < -6 && Math.abs(c.z) < 30) {
          const k = o.name || o.parent?.name || o.type;
          out.names[k] = (out.names[k] ?? 0) + n;
        }
      });
      return out;
    });
    console.log('zonecount', JSON.stringify(r));
  } else if (s === 'state') {
    const t = await page.evaluate(() => document.querySelector('.mk-exp [role=status]')?.textContent ?? '');
    console.log('status:', t);
  } else if (s === 'esc') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
  } else if (s === 'top') {
    await page.evaluate(() => window.__museum.view([0, 30, 0.01], [0, 0, 0]));
    await page.evaluate(() => window.__museum.hud(false));
    await page.waitForTimeout(900);
  } else if (s.startsWith('cam:')) {
    const v = s.slice(4).split(',').map(Number);
    await page.evaluate((v) => window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
    await page.evaluate(() => window.__museum.hud(false));
    await page.waitForTimeout(900);
  }
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
