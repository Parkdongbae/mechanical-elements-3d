// 생활 산업관 점검: node scripts/lee-life-check.mjs [bright|dark] [1280x800|390x844]
// 전시대마다 열어 단추를 눌러 보고(성공·실패), 창 사진을 shots/lee/life-*.png 에 찍는다. 콘솔 오류·그리기 호출도 적는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const env = process.argv[2] ?? 'bright';
const [W, H] = (process.argv[3] ?? '1280x800').split('x').map(Number);
const only = process.argv[4];
mkdirSync('shots/lee', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const p = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
await p.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}` }));
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
await p.addInitScript((e) => { localStorage.setItem('musk-theme-v1', e); }, env);
await p.goto('http://localhost:5281/#/lee/life', { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => window.__museum?.state().ready && window.__museum.state().hall === 'life' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await p.waitForTimeout(800);
const tag = `${env}-${W}x${H}`;
const shot = (n) => p.screenshot({ path: `shots/lee/life-${n}-${tag}.png`, timeout: 90000 });
const info = await p.evaluate(() => window.__museum.info());
console.log('calls', info.calls, 'tris', info.triangles);
const ids = (await p.evaluate(() => window.__museum.state().interactables.map((i) => i.id))).filter((i) => i.startsWith('station:life')).map((i) => i.slice(8));
console.log('stations', ids.join(','));
const btns = () => p.evaluate(() => [...document.querySelectorAll('.mk-exp button')].map((b) => b.textContent.trim()));
const click = async (txt, wait = 1500) => {
  const ok = await p.evaluate((t) => { const b = [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.includes(t) && !x.disabled); if (b) { b.click(); return true; } return false; }, txt);
  if (!ok) console.log('  (no button)', txt);
  await p.waitForTimeout(wait);
  return ok;
};
const slide = async (v) => { await p.evaluate((val) => { const r = document.querySelector('.mk-exp input[type=range]'); if (r) { r.value = String(val); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); } }, v); await p.waitForTimeout(600); };
const open = async (id) => { await p.evaluate((i) => window.__museum.goto(i), id); await p.waitForTimeout(500); await p.evaluate((i) => window.__museum.open(i), id); await p.waitForFunction(() => { const e = document.querySelector('.mk-exp'); return e && getComputedStyle(e).opacity === '1'; }, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(600); };
const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(900); };
const scripts = {
  'life-sanghoe': async () => { console.log(await btns()); await click('대구'); await shot('sanghoe-a'); await click('포항'); await click('밀가루'); await shot('sanghoe-b'); },
  'life-noodle': async () => { console.log(await btns()); await click('통과'); await shot('noodle-a'); await slide(0); await click('통과', 3500); await click('썰기', 2500); await click('말리기', 4000); await shot('noodle-b'); },
  'life-sugar-flow': async () => { console.log(await btns()); await shot('sugar-a'); for (let i = 0; i < 4; i++) await click('다음', 900); await shot('sugar-b'); },
  'life-sugar-spin': async () => { console.log(await btns()); await click('덩어리'); await click('돌리기', 6500); await shot('spin-a'); await click('열기', 1500); await shot('spin-b'); },
  'life-wool-yarn': async () => { console.log(await btns()); await click('당겨', 3500); await shot('yarn-a'); await slide(80); await click('당겨', 3500); await shot('yarn-b'); },
  'life-loom': async () => { console.log(await btns()); await click('북 보내기', 800); await shot('loom-a'); await click('홀수', 800); await click('북', 1500); await click('바디', 1200); await shot('loom-b'); await click('시범', 1000); await p.waitForTimeout(24000); await shot('loom-c'); },
  'life-quiz': async () => {
    for (let i = 0; i < 6; i++) { await p.evaluate(() => document.querySelector('.mk-q-choices button')?.click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('.mk-q-explain button')?.click()); await p.waitForTimeout(500); }
    console.log('quiz result:', await p.evaluate(() => document.querySelector('.mk-q-result p')?.textContent)); await shot('quiz-end');
  }
};
for (const id of ids) {
  if (only && !id.includes(only)) continue;
  if (id.startsWith('life-bio') || id === 'life-cdmo' || id.startsWith('life-gate')) continue;
  console.log('==', id);
  try { await open(id); await shot(`${id.slice(5)}-open`); await (scripts[id]?.() ?? Promise.resolve()); await close(); } catch (e) { console.log('ERR', id, String(e).slice(0, 200)); await p.keyboard.press('Escape'); }
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
