// 에너지 관 체험 중간 상태 촬영: node scripts/musk-energy-exp.mjs day|next|quiz [크기]
//  day : 하루 전기 맞추기 — 메가팩 수·시각을 바꿔 가며 여러 장
//  next: AI 는 어떻게 답할까 — 낱말을 눌러 문장을 잇는 중간·끝
// 그림은 shots/musk/ 에, 콘솔 오류도 함께 찍는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'day', size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const touch = W < 600;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.theme = 'dark';
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  } catch {}
});
await page.goto(BASE + '#/musk/energy', { waitUntil: 'load' });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'energy' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 30000 });
await page.waitForTimeout(600);
const shot = async (name) => {
  await page.screenshot({ path: `shots/musk/energy-exp-${what}-${name}-${W}x${H}.png` });
  console.log('shot', name);
};
const sliders = () => page.locator('.mk-exp input[type=range]');

if (what === 'day') {
  await page.evaluate(() => window.__musk.goto('day-electricity'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__musk.open('day-electricity'));
  await page.waitForTimeout(1800);
  const set = async (packs, t) => {
    await sliders().nth(0).fill(String(packs));
    await sliders().nth(1).fill(String(t));
    await page.waitForTimeout(700);
  };
  await set(0, 6);
  await shot('p0-noon');
  await set(0, 15);
  await shot('p0-night');
  await set(3, 8);
  await shot('p3-afternoon');
  await set(3, 16);
  await shot('p3-late');
  await set(8, 15);
  console.log('draw calls with 8 megapacks', (await page.evaluate(() => window.__musk.info())).calls);
  await shot('p7-night');
  await set(7, 23.9);
  await shot('p7-end');
} else if (what === 'next') {
  await page.evaluate(() => window.__musk.goto('next-word'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__musk.open('next-word'));
  await page.waitForTimeout(1800);
  await shot('start');
  await page.locator('.mke-bar').first().click();
  await page.waitForTimeout(600);
  await page.locator('.mke-bar').nth(1).click();
  await page.waitForTimeout(700);
  await shot('mid');
  for (let i = 0; i < 4; i++) {
    const n = await page.locator('.mke-bar').count();
    if (!n) break;
    await page.locator('.mke-bar').first().click();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(500);
  await shot('done');
} else if (what === 'quiz') {
  await page.evaluate(() => window.__musk.goto('quiz'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__musk.interact());
  await page.waitForTimeout(900);
  await shot('quiz');
}
const st = await page.evaluate(() => window.__musk.state());
console.log('exp', JSON.stringify(st.exp));
// 체험 끝내고 제자리인지
await page.evaluate(() => window.__musk.close());
await page.waitForTimeout(1500);
const st2 = await page.evaluate(() => window.__musk.state());
console.log('after close exp', JSON.stringify(st2.exp), 'player', JSON.stringify(st2.player));
await shot('closed');
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no console errors');
await browser.close();
