// 자동 관람 한 전시대를 실제 빠르기로 돌리며 몇 초마다 화면을 찍는다(말과 움직임이 맞는지 눈으로 확인).
//   PORT=5311 node scripts/tech-narr/watch.mjs soc <관> <전시대 id> <찍을 폴더> [간격 초=10]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const [key, hall, station, out, gap = '10'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://localhost:${process.env.PORT ?? 5311}/#/tech/${key}/${hall}`);
await page.waitForFunction(() => window.__museum?.state()?.ready && document.querySelector('.mk-chip-tour') && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.evaluate((st) => {
  window.__tour.startAt = st;
  document.querySelector('.mk-chip-tour').click();
}, station);
const t0 = Date.now();
let n = 0;
let started = false;
for (;;) {
  await page.waitForTimeout(Number(gap) * 1000);
  const s = await page.evaluate(() => ({ active: window.__tour.active, where: window.__tour.where, cap: document.querySelector('.mk-tour-cap p')?.textContent ?? '', miss: window.__tour.misses }));
  const here = s.where.startsWith(station + '-');
  if (here) started = true;
  if (started && !here) break;
  if (!s.active || Date.now() - t0 > 12 * 60000) break;
  if (!here) continue;
  const f = path.join(out, `${station}-${String(++n).padStart(2, '0')}.jpg`);
  await page.screenshot({ path: f, type: 'jpeg', quality: 60 });
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${s.where} ${s.cap.slice(0, 50)}`);
}
console.log('못 찾은 조작:', await page.evaluate(() => window.__tour.misses));
console.log('오류:', errs);
await browser.close();
