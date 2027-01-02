// 자동 관람 전 구간 빠른 점검 — 소리 없이 빠르게 돌려, 대본의 단추·슬라이더가 실제로 눌리는지와 오류를 모은다.
//   (dev 서버를 띄운 뒤) PORT=5311 node scripts/tech-narr/check.mjs soc [시작 관]
import { chromium } from 'playwright';

const key = process.argv[2] ?? 'soc';
const from = process.argv[3] ? `/${process.argv[3]}` : '';
const BASE = `http://localhost:${process.env.PORT ?? 5311}/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|net::ERR/.test(m.text())) errs.push(`console: ${m.text().slice(0, 300)}`);
});
await page.goto(`${BASE}#/tech/${key}${from}`);
await page.waitForFunction(() => window.__museum?.state()?.ready && document.querySelector('.mk-chip-tour') && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.evaluate(() => {
  window.__tour.fast = true;
  document.querySelector('.mk-chip-tour').click();
});
const t0 = Date.now();
let last = '';
const seen = [];
for (;;) {
  await page.waitForTimeout(2000);
  const s = await page.evaluate(() => ({ active: window.__tour.active, where: window.__tour.where, hall: window.__museum?.state()?.hall, exp: window.__museum?.state()?.exp, miss: window.__tour.misses.length }));
  const st = s.where.replace(/-\d+$/, '');
  if (st !== last) {
    last = st;
    seen.push(st);
    console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${s.hall} ${st} (못 찾음 ${s.miss})`);
  }
  if (!s.active) break;
  if (Date.now() - t0 > 40 * 60000) {
    console.log('⚠ 시간 넘김');
    break;
  }
}
const miss = await page.evaluate(() => window.__tour.misses);
console.log(`\n지나간 곳 ${seen.length}곳`);
console.log(`못 찾은 조작 ${miss.length}개:`);
for (const m of miss) console.log('  ' + m);
console.log(`오류 ${errs.length}개:`);
for (const e of [...new Set(errs)].slice(0, 40)) console.log('  ' + e);
await browser.close();
