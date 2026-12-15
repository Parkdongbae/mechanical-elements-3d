// 로보틱스관 「그 밖의 로봇」 구역 촬영(chung-shots.mjs 는 고치지 않는다).
//  node scripts/chung-robot-others.mjs <전시대 id> <이름> [동작…] [--size 1280x800] [--env bright|dark]
//  동작: click:<단추 글자 일부> · slider:<0~1> (조작 칸 첫 슬라이더) · slider2:<0~1> · wait:<ms> · shot:<이름> · key:<키> · near
// 예) node scripts/chung-robot-others.mjs gas-slider cold slider:1 wait:2500 shot:cold
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf(n);
  if (i < 0) return d;
  const v = argv[i + 1];
  argv.splice(i, 2);
  return v;
};
const size = flag('--size', '1280x800');
const env = flag('--env', 'bright');
const station = argv[0];
const name = argv[1] ?? station;
const acts = argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/chung', { recursive: true });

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
const STUB = `import { buildOthers } from '/src/chung/halls/robot/others/index.ts';
export default function createHall(){ let z; return { id:'robot', name:'로보틱스관', color:0x8fb3d9, build(kit){ kit.room({shape:'rect',width:40,depth:26,height:7,color:0x8fb3d9,color2:0xe6f0fb,pillarEvery:6,reflect:0.4,tile:2,doors:[{to:'lobby',label:'로비',kicker:'LOBBY',wall:'s',offset:0}]}); z=buildOthers(kit); kit.spawn(0,10.5,Math.PI);}, update(dt,t){z.update(dt,t)}, dispose(){z.dispose()} }; }`;
if (process.env.STUB) await page.route(/\/src\/chung\/halls\/robot\/index\.ts/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB }));
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((e) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', e);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/chung/robot', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'robot', null, { timeout: 90000 });
await page.waitForTimeout(2500);

const shot = async (n) => {
  await page.screenshot({ path: `shots/chung/oth-${n}-${size}-${env}.png` });
  console.log('shot', `shots/chung/oth-${n}-${size}-${env}.png`);
};
const calls = async () => {
  const i = await page.evaluate(() => window.__museum.info());
  const g = i.groups ?? {};
  const mine = Object.entries(g).filter(([k]) => /station:(logistics-robot|xble-shoulder|walking-assist|mobed|charging-parking)/.test(k)).reduce((a, [, v]) => a + v, 0);
  console.log('calls', i.calls, 'mine(meshes in my stations)', mine, 'tris', i.triangles);
  await page.evaluate(() => window.__museum.frames(true));
  await page.waitForTimeout(2500);
  console.log('frames', JSON.stringify(await page.evaluate(() => window.__museum.frames())));
};

await page.evaluate((id) => window.__museum.goto(id), station);
await page.waitForTimeout(600);
if (!acts.includes('near') && !acts.some((a) => a.startsWith('cam:'))) {
  await page.evaluate((id) => window.__museum.open(id), station);
  await page.waitForTimeout(1600);
}
for (const a of acts) {
  const [k, ...r] = a.split(':');
  const v = r.join(':');
  if (k === 'click') {
    await page.locator('.mk-exp button', { hasText: v }).first().click();
  } else if (k === 'slider' || k === 'slider2') {
    const idx = k === 'slider' ? 0 : 1;
    await page.evaluate(([i, f]) => {
      const el = document.querySelectorAll('.mk-exp input[type=range]')[i];
      const min = Number(el.min), max = Number(el.max);
      el.value = String(min + (max - min) * f);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, [idx, Number(v)]);
  } else if (k === 'wait') await page.waitForTimeout(Number(v));
  else if (k === 'shot') await shot(v);
  else if (k === 'key') await page.keyboard.press(v);
  else if (k === 'cam') {
    const n = v.split(',').map(Number);
    await page.evaluate((n) => { window.__museum.view([n[0], n[1], n[2]], [n[3], n[4], n[5]]); window.__museum.hud(false); }, n);
    await page.waitForTimeout(1200);
  }
  else if (k === 'calls') await calls();
}
if (!acts.some((a) => a.startsWith('shot'))) await shot(name);
await calls();
const st = await page.evaluate(() => window.__museum.state());
console.log('state', JSON.stringify({ near: st.near, exp: st.exp }));
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
