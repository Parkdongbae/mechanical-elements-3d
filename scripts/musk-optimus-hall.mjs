// 옵티머스 관 촬영·검증: node scripts/musk-optimus-hall.mjs <명령> [인자…]
//  shot:<이름>:<js>   관에 들어가 js(window.__muskOpt 사용) 실행 뒤 cam 으로 촬영.  예) node scripts/musk-optimus-hall.mjs eval "JSON.stringify(...)"
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const [, , cmd = 'eval', ...rest] = process.argv;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript(() => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.theme = 'dark';
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  } catch {}
});
await page.goto(BASE + '#/musk/optimus', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'optimus' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(500);
if (cmd === 'eval') {
  console.log(await page.evaluate(rest[0]));
} else if (cmd === 'shot') {
  // shot <파일이름> <이전 실행 js> <cam x,y,z,tx,ty,tz>
  const [name, js, cam] = rest;
  if (js && js !== '-') console.log(await page.evaluate(js));
  const v = cam.split(',').map(Number);
  await page.evaluate((v) => window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
  await page.evaluate(() => window.__musk.hud(false));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/musk/opt-${name}.png` });
  console.log('shot', `shots/musk/opt-${name}.png`);
}
else if (cmd === 'all') {
  // 모든 전시대를 차례로 열었다 닫는다(콘솔 오류·체험 뒤 제자리 확인). 퀴즈는 열어서 3문제 풀이 창이 뜨는지만 본다
  const ids = ['robot-body', 'robot-hand', 'two-leg-balance', 'factory-sorting', 'actuator-cutaway', 'quiz'];
  for (const id of ids) {
    await page.evaluate((id) => window.__musk.goto(id), id);
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => window.__musk.state().player);
    await page.evaluate((id) => window.__musk.open(id), id);
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => window.__musk.state());
    console.log(id, 'exp=', st.exp, 'modal=', st.modal);
    if (st.modal) await page.keyboard.press('Escape');
    await page.evaluate(() => window.__musk.close());
    await page.waitForTimeout(1300);
    const after = await page.evaluate(() => window.__musk.state());
    console.log('  closed exp=', after.exp, 'player moved', Math.hypot(after.player.x - before.x, after.player.z - before.z).toFixed(3));
  }
  console.log('info', JSON.stringify(await page.evaluate(() => window.__musk.info())).slice(0, 400));
}
else if (cmd === 'seq') {
  // seq <전시대> <시작 js> <표본 js> <횟수> <간격ms>   체험을 열고 시작 js 를 실행한 뒤 표본 js 결과를 여러 번 찍어 본다(페이지가 다시 불려 끊기면 처음부터 재시도)
  const [id, start, sample, n = '8', gap = '250'] = rest;
  for (let tryN = 0; tryN < 4; tryN++) {
    try {
      await page.evaluate((id) => window.__musk.goto(id), id);
      await page.waitForTimeout(400);
      await page.evaluate((id) => window.__musk.open(id), id);
      await page.waitForTimeout(1500);
      if (start && start !== '-') console.log(await page.evaluate(start));
      for (let i = 0; i < Number(n); i++) {
        await page.waitForTimeout(Number(gap));
        console.log(String(await page.evaluate(sample)).slice(0, 1200));
      }
      break;
    } catch (e) {
      console.log('(retry)', String(e).split('\n')[0].slice(0, 80));
      await page.goto(BASE + '#/musk/optimus', { waitUntil: 'domcontentloaded' }).catch(() => {});
      await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'optimus' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 }).catch(() => {});
    }
  }
}
else if (cmd === 'frames') {
  // frames <전시대> <이름> <시작 js> <cam|-> <대기ms,대기ms,…>   체험을 열고 시작 js 후 각 시각마다 촬영(이름-번호.png)
  const [id, name, js, cam, waits] = rest;
  await page.evaluate((id) => window.__musk.goto(id), id);
  await page.waitForTimeout(400);
  await page.evaluate((id) => window.__musk.open(id), id);
  await page.waitForTimeout(1500);
  if (cam && cam !== '-') {
    const v = cam.split(',').map(Number);
    await page.evaluate((v) => window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
  }
  if (js && js !== '-') console.log(await page.evaluate(js));
  let k = 0;
  for (const w of waits.split(',')) {
    await page.waitForTimeout(Number(w));
    await page.screenshot({ path: `shots/musk/opt-${name}-${k}.png` });
    console.log('shot', `shots/musk/opt-${name}-${k}.png`);
    k++;
  }
}
else if (cmd === 'exp') {
  // exp <전시대> <파일이름> <js> <대기ms> [cam]   체험을 열고 js 실행 → ms 기다린 뒤 촬영(cam 이 있으면 카메라 고정)
  const [id, name, js, wait = '1500', cam] = rest;
  await page.evaluate((id) => window.__musk.goto(id), id);
  await page.waitForTimeout(500);
  await page.evaluate((id) => window.__musk.open(id), id);
  await page.waitForTimeout(1500);
  if (js && js !== '-') console.log(await page.evaluate(js));
  await page.waitForTimeout(Number(wait));
  if (cam) {
    const v = cam.split(',').map(Number);
    await page.evaluate((v) => window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `shots/musk/opt-${name}.png` });
  console.log('shot', `shots/musk/opt-${name}.png`);
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
