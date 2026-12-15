import { chromium } from 'playwright';
const BASE = process.env.BASE ?? 'https://mechanical-elements-3d.vercel.app/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const halls = ['tesla','spacex','starlink','optimus','neuralink','boring','energy'];
for (const theme of ['bright','dark']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript((t) => localStorage.setItem('musk-theme-v1', t), theme);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('PE ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 300)); });
  page.on('response', (r) => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });
  const toasts = [];
  await page.exposeFunction('__toastLog', (t) => toasts.push(t));
  await page.addInitScript(() => { new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && /불러오지/.test(n.textContent || '')) window.__toastLog(n.textContent); }).observe(document.documentElement, { childList: true, subtree: true }); });
  await page.goto(BASE + '#/musk', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'lobby', null, { timeout: 120000 });
  for (const h of halls) {
    await page.evaluate((h) => window.__musk.goto('door:' + h), h);
    await page.waitForTimeout(400);
    const near = await page.evaluate(() => window.__musk.state().near);
    await page.keyboard.press('KeyE');
    let ok = false;
    try { await page.waitForFunction((h) => window.__musk?.state().ready && window.__musk.state().hall === h, h, { timeout: 30000 }); ok = true; } catch {}
    // toggle theme in hall twice
    let tog = '';
    if (ok) {
      await page.waitForTimeout(800);
      await page.click('[data-act="theme"]'); await page.waitForTimeout(2500);
      tog = (await page.evaluate(() => window.__musk.state().hall)) ;
      await page.click('[data-act="theme"]'); await page.waitForTimeout(2500);
      await page.evaluate(() => window.__musk.goto('door:lobby'));
      await page.waitForTimeout(400);
      await page.keyboard.press('KeyE');
    }
    await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'lobby', null, { timeout: 30000 }).catch(() => {});
    console.log(theme, h, 'near=', near, 'entered=', ok, 'afterToggle=', tog, 'back=', await page.evaluate(() => window.__musk?.state().hall));
  }
  console.log(theme, 'toasts', toasts, '\nerrs', errs.slice(0, 30).join('\n'));
  await ctx.close();
}
await browser.close();
