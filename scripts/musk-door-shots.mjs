// 문 촬영: 로비 문 8개와 각 관의 문을 문 앞에 서서(문이 열린 채) 비스듬히·정면으로 찍는다(밝은·어두운 전시장).
//   BASE=http://localhost:5274/ node scripts/musk-door-shots.mjs [lobby,tesla,...] [bright,dark]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const OUT = 'shots/musk/doors';
mkdirSync(OUT, { recursive: true });
const halls = (process.argv[2] ?? 'lobby,tesla,spacex,starlink,optimus,neuralink,boring,energy').split(',');
const themes = (process.argv[3] ?? 'bright,dark').split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
for (const theme of themes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript((t) => localStorage.setItem('musk-theme-v1', t), theme);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  for (const h of halls) {
    await page.goto(BASE + (h === 'lobby' ? '#/musk' : `#/musk/${h}`), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction((h) => window.__musk?.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), h, { timeout: 120000 });
    const doors = (await page.evaluate(() => window.__musk.state().doors)).filter((d) => h !== 'lobby' || ['optimus', 'home', 'tesla', 'energy'].includes(d.to));
    for (const d of doors) {
      // 문 앞(방 안쪽 0.4 m 더)에 서서 문을 연다
      const ix = Math.sin(d.yaw);
      const iz = Math.cos(d.yaw);
      await page.evaluate(([x, z, y]) => window.__musk.place(x, z, y), [d.x + ix * 0.4, d.z + iz * 0.4, d.yaw + Math.PI]);
      await page.evaluate(() => window.__musk.debug('player', 0));
      await page.evaluate(() => window.__musk.hud(false));
      // 문 가운데(벽) = front - 1.6·안쪽
      const wx = d.x - ix * 1.6;
      const wz = d.z - iz * 1.6;
      const sx = iz; // 옆
      const sz = -ix;
      for (const [name, back, side] of [
        ["front", 5.5, 0],
        ["oblique", 4.2, 3.2]
      ]) {
        await page.evaluate(([p, t]) => window.__musk.view(p, t), [
          [wx + ix * back + sx * side, 1.7, wz + iz * back + sz * side],
          [wx, 1.6, wz]
        ]);
        await page.waitForTimeout(1300);
        const file = `${OUT}/${theme}-${h}-${d.to}-${name}.png`;
        await page.screenshot({ path: file });
        console.log(file, 'open', (await page.evaluate((to) => window.__musk.state().doors.find((x) => x.to === to).open, d.to)));
      }
      await page.evaluate(() => window.__musk.release());
    }
  }
  if (errs.length) console.log(theme, 'errors', errs.slice(0, 10));
  await ctx.close();
}
await browser.close();
