// 건설관 체험 중간 촬영(chung-shots.mjs 는 고치지 않는다).
//  node scripts/chung-build-exp.mjs <전시대 id> <이름> [동작…] [--size 1280x800] [--env bright|dark]
//  동작: click:<단추 글자 일부> · slider:<0~1> (조작 칸 첫 슬라이더) · slider2:<0~1> · wait:<ms> · shot:<이름> · key:<키> · near · calls · cam:x,y,z,tx,ty,tz · eval:<JS>
// 예) node scripts/chung-build-exp.mjs road-layers pass click:표층 wait:4000 click:무거운 wait:4500 shot:after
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
await page.goto(BASE + '#/chung/build', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(800);

const shot = async (n) => {
  await page.screenshot({ path: `shots/chung/bd-${n}-${size}-${env}.png` });
  console.log('shot', `shots/chung/bd-${n}-${size}-${env}.png`);
};
const calls = async () => {
  const i = await page.evaluate(() => window.__museum.info());
  const g = i.groups ?? {};
  const mine = Object.entries(g).filter(([k]) => /station:(road-|dam-|now-|build-quiz)|build:/.test(k)).reduce((a, [, v]) => a + v, 0);
  console.log('calls', i.calls, 'mine(meshes in my stations)', mine, 'tris', i.triangles);
};

await page.evaluate((id) => window.__museum.goto(id), station);
await page.waitForTimeout(600);
if (!acts.includes('near')) {
  await page.evaluate((id) => window.__museum.open(id), station);
  await page.waitForTimeout(1600);
}
for (const a of acts) {
  const [k, ...r] = a.split(':');
  const v = r.join(':');
  if (k === 'click') {
    await (v.startsWith('=') ? page.locator('.mk-exp button', { hasText: new RegExp('^' + v.slice(1) + '$') }) : page.locator('.mk-exp button', { hasText: v })).first().click({ timeout: 8000 });
  } else if (k === 'tap') {
    const ok = await page.evaluate((v) => { const b = [...document.querySelectorAll('.mk-exp button')].find((e) => (v.startsWith('=') ? e.textContent.trim().replace(/\s+/g, ' ') === v.slice(1) : e.textContent.includes(v))); if (b && !b.disabled) { b.click(); return true; } return false; }, v);
    if (!ok) console.log('tap miss', v);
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
  else if (k === 'calls') await calls();
  else if (k === 'tally') {
    const t = await page.evaluate(() => { const i = window.__museum.info(); const g = i.groups; const mine = {}; let sum = 0; for (const [k, v] of Object.entries(g)) { if (/station:(road-|dam-|now-|build-quiz)|build:statics/.test(k)) { mine[k] = v; sum += v; } } return { calls: i.calls, groups: g, mine, sum }; });
    console.log('tally calls', t.calls, 'mine-stations+statics', t.sum, JSON.stringify(t.mine));
    console.log('other root groups', JSON.stringify(Object.fromEntries(Object.entries(t.groups).filter(([k]) => !/station:|build:statics/.test(k)))));
  }
  else if (k === 'cam') {
    const n = v.split(',').map(Number);
    await page.evaluate((n) => window.__museum.view([n[0], n[1], n[2]], [n[3], n[4], n[5]]), n);
    await page.waitForTimeout(700);
  } else if (k === 'eval') console.log('eval', JSON.stringify(await page.evaluate(v)));
}
if (!acts.some((a) => a.startsWith('shot'))) await shot(name);
await calls();
const st = await page.evaluate(() => window.__museum.state());
console.log('state', JSON.stringify({ near: st.near, exp: st.exp }));
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
