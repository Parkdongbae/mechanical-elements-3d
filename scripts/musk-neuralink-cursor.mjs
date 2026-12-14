// 뉴럴링크 관 체험 「생각으로 커서 움직이기」 중간 상태 촬영: 단추를 눌러 방향을 바꾸며 찍는다.
import { chromium } from 'playwright';
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.addInitScript(() => { const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}'); s.theme = 'dark'; s.quality = 'high'; localStorage.setItem('mech3d-settings-v1', JSON.stringify(s)); });
await p.goto(BASE + '#/musk/neuralink');
await p.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'neuralink' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 30000 });
await p.waitForTimeout(600);
await p.evaluate(() => { window.__musk.goto('mind-cursor'); });
await p.waitForTimeout(600);
await p.evaluate(() => window.__musk.open('mind-cursor'));
await p.waitForTimeout(1800);
for (const [label, name] of [['왼쪽을 생각', 'left'], ['오른쪽을 생각', 'right'], ['위를 생각', 'up']]) {
  await p.getByRole('button', { name: label }).click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `shots/musk/neuralink-cursor-${name}.png` });
}
// 목표 맞히기 시도: 위/오른쪽 번갈아 5초
await p.getByRole('button', { name: '오른쪽을 생각' }).click();
await p.waitForTimeout(2500);
await p.screenshot({ path: 'shots/musk/neuralink-cursor-after.png' });
console.log(await p.evaluate(() => document.querySelector('.mk-exp-card')?.textContent));
await p.keyboard.press('Escape');
await p.waitForTimeout(1200);
console.log(JSON.stringify(await p.evaluate(() => window.__musk.state().exp)), errors.length ? errors.join('\n') : 'no errors');
await browser.close();
