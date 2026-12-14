// 스페이스X 관(주인 구역) 확인 촬영: node scripts/musk-spacex-owner.mjs <이름> <시점|open:전시대id> [x,y,z,tx,ty,tz]
// musk-shots.mjs 와 같지만 페이지 'load' 대신 DOM 준비만 기다린다(여러 작업자가 동시에 찍을 때 load 가 늦음).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , name = 'sx', mode = 'cam', cam = '0,30,40,0,0,0'] = process.argv;
const BASE = process.env.MUSK_URL ?? 'http://localhost:5274/';
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.theme = 'dark';
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
});
await page.goto(BASE + '#/musk/spacex', { waitUntil: 'domcontentloaded', timeout: 120000 });
try {
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'spacex' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
} catch (e) {
  console.log('NOT READY', errors.join('\n'));
  await page.screenshot({ path: 'shots/musk/_failed.png' });
  await browser.close();
  process.exit(1);
}
await page.waitForTimeout(1500);
// 다른 작업자의 저장으로 vite 가 새로 고치면 다시 기다린다
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'spacex', null, { timeout: 120000 });
if (mode.startsWith('open:')) {
  const id = mode.slice(5);
  await page.evaluate((i) => window.__musk.goto(i), id);
  await page.waitForTimeout(600);
  await page.evaluate((i) => window.__musk.open(i), id);
  await page.waitForTimeout(Number(process.env.WAIT ?? 2500));
} else {
  const v = cam.split(',').map(Number);
  await page.evaluate((v) => {
    window.__musk.hud(false);
    window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
  }, v);
  await page.waitForTimeout(1500);
}
await page.evaluate(() => window.__musk.frames(true));
await page.waitForTimeout(2000);
const f = await page.evaluate(() => window.__musk.frames(false));
const info = await page.evaluate(() => window.__musk.info());
const st = await page.evaluate(() => window.__musk.state());
console.log('frames', JSON.stringify(f), 'render', JSON.stringify(info));
console.log('stations', JSON.stringify(st.progress), st.stations?.length);
await page.screenshot({ path: `shots/musk/${name}.png`, timeout: 150000 });
console.log('shot', `shots/musk/${name}.png`);
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors');
await browser.close();
