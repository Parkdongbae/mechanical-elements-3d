// 신호와 글의 관(signal) 검증 촬영(tech-signal-check 에 실제 키보드·마우스 동작을 더함): node scripts/tech-signal-verify.mjs <크기> <밝기> <전시대> <동작 …>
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
  if (process.env.KEYOPEN) {
    // 실제 키보드로 열기: 전시대 앞에 서서 E
    await page.mouse.click(W / 2, H / 2);
    await page.keyboard.press('KeyE');
  } else await page.evaluate((id) => window.__museum.open(id), station);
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
  } else if (s.startsWith('pclick:')) {
    // 창 밖(퀴즈 등)의 단추를 글자로 찾아 진짜 마우스로 누른다
    const b = page.locator('button:visible', { hasText: s.slice(7) }).first();
    const bb = await b.boundingBox();
    if (!bb) console.log('NO PBUTTON', s.slice(7));
    else { await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(400); }
  } else if (s.startsWith('slider:') || s.startsWith('sliderN:')) {
    // slider:v = 첫 손잡이, sliderN:k:v = k번째(0부터) 손잡이
    const parts = s.split(':');
    const k = parts[0] === 'sliderN' ? Number(parts[1]) : 0;
    const v = parts[parts.length - 1];
    await page.evaluate(([k, v]) => {
      const i = document.querySelectorAll('.mk-exp input[type=range]')[k];
      if (!i) return;
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }, [k, v]);
    await page.waitForTimeout(900);
  } else if (s.startsWith('wait:')) await page.waitForTimeout(Number(s.slice(5)));
  else if (s.startsWith('shot:')) {
    const file = `shots/tech/signal-v-${short}-${s.slice(5)}-${size}-${env}.png`;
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
  } else if (s.startsWith('hold:')) {
    const [, key, ms] = s.split(':');
    await page.keyboard.down(key);
    await page.waitForTimeout(Number(ms));
    await page.keyboard.up(key);
    await page.waitForTimeout(300);
  } else if (s.startsWith('key:')) {
    await page.keyboard.press(s.slice(4));
    await page.waitForTimeout(600);
  } else if (s.startsWith('xy:')) {
    const [x, y] = s.slice(3).split(',').map(Number);
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
  } else if (s.startsWith('drag:')) {
    const [x1, y1, x2, y2] = s.slice(5).split(',').map(Number);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    for (let k = 1; k <= 12; k++) {
      await page.mouse.move(x1 + ((x2 - x1) * k) / 12, y1 + ((y2 - y1) * k) / 12);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    await page.waitForTimeout(300);
  } else if (s.startsWith('hover:')) {
    const label = s.slice(6);
    const b = page.locator('.mk-exp button', { hasText: label }).first();
    await b.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(300);
    const bb = await b.boundingBox();
    if (bb) {
      await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(Number(process.env.HOLDMS ?? 2500));
      await page.mouse.up();
    } else console.log('NO BUTTON', label);
  } else if (s === 'pos') {
    const st = await page.evaluate(() => window.__museum.state());
    console.log('pos', JSON.stringify(st.player), 'near', st.near, 'exp', st.exp, 'hall', st.hall);
  } else if (s === 'btns') {
    const t = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button')].filter((b) => b.offsetParent).map((b) => (b.disabled ? '(x)' : '') + b.innerText.trim().replace(/\s+/g, ' ')));
    console.log('btns', JSON.stringify(t));
  } else if (s === 'text') {
    const t = await page.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '(창 없음)');
    console.log('text>>>\n' + t + '\n<<<');
  } else if (s === 'info') {
    const i = await page.evaluate(() => window.__museum?.info());
    console.log('info', JSON.stringify({ calls: i?.calls, fog: i?.fog, exposure: i?.exposure, fov: i?.fov, sceneKids: i?.sceneKids, domLayer: i?.domLayer, clipping: i?.clipping }));
  } else if (s === 'release') {
    await page.evaluate(() => { window.__museum.release(); window.__museum.hud(true); });
    await page.waitForTimeout(600);
  } else if (s.startsWith('place:')) {
    const [x, z, yaw] = s.slice(6).split(',').map(Number);
    await page.evaluate(([x, z, yaw]) => window.__museum.place(x, z, yaw), [x, z, yaw]);
    await page.waitForTimeout(500);
  } else if (s.startsWith('goto:')) {
    await page.evaluate((id) => window.__museum.goto(id), s.slice(5));
    await page.waitForTimeout(700);
  } else if (s.startsWith('maxcalls:')) {
    // ms 동안 매 200ms 그리기 호출을 재어 가장 큰 값
    let mx = 0;
    const end = Date.now() + Number(s.slice(9));
    while (Date.now() < end) {
      const c = await page.evaluate(() => window.__museum.info()?.calls ?? 0);
      mx = Math.max(mx, c);
      await page.waitForTimeout(200);
    }
    console.log('maxcalls', mx);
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
