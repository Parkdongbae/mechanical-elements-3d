// 스페이스X 비행 기록실 재연 촬영: node scripts/musk-spacex-flights.mjs <회차 번호> [초,초,…] [크기]
// 예) node scripts/musk-spacex-flights.mjs 5 1,4,9,14,22
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , num = '1', secs = '1,4,9,14,22', size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const id = `flight-${String(num).padStart(2, '0')}`;
mkdirSync('shots/musk', { recursive: true });
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => localStorage.setItem('mech3d-settings-v1', JSON.stringify({ theme: 'dark', quality: 'high' })));
await page.goto(BASE + '#/musk/spacex', { waitUntil: 'load' });
await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'spacex' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 30000 });
await page.waitForTimeout(600);
await page.evaluate((i) => window.__musk.goto(i), id);
await page.waitForTimeout(500);
await page.evaluate((i) => window.__musk.open(i), id);
const t0 = Date.now();
for (const s of secs.split(',').map(Number)) {
  const wait = s * 1000 - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  await page.screenshot({ path: `shots/musk/spacex-${id}-t${s}.png` });
  console.log('shot', `shots/musk/spacex-${id}-t${s}.png`, 'at', ((Date.now() - t0) / 1000).toFixed(1));
}
const f = await page.evaluate(() => ({ fr: window.__musk.frames(false), info: window.__musk.info() }));
console.log(JSON.stringify(f).slice(0, 400));
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
