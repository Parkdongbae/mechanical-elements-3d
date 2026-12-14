// 보링 컴퍼니 관 체험 중간 장면 촬영: node scripts/musk-boring.mjs <dig|ride|diameter|hyper|cutaway> [크기]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'dig', size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
let page;
async function run() {
  page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  // 다른 작업자의 파일 저장으로 vite 가 페이지를 다시 불러오지 않게 HMR 웹소켓을 막는다
  await page.addInitScript(() => {
    const W = window.WebSocket;
    window.WebSocket = function (url, proto) {
      if (proto === 'vite-hmr') return { close() {}, send() {}, addEventListener() {}, removeEventListener() {}, readyState: 0 };
      return new W(url, proto);
    };
    window.WebSocket.prototype = W.prototype;
    Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  });
  await page.addInitScript(() => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
  });
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto(BASE + '#/musk/boring', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'boring' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 30000 });
  await page.waitForTimeout(500);
  const shot = async (name) => {
    if (loads > 1) throw new Error('페이지가 다시 불러와짐(HMR)');
    await page.screenshot({ path: `shots/musk/boring-${name}-${W}x${H}.png` });
    console.log('shot', name);
  };
  const slider = (i, v) =>
    page.evaluate(
      ([i, v]) => {
        const el = document.querySelectorAll('.mk-exp input[type=range]')[i];
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [i, v]
    );
  const click = (txt) => page.evaluate((t) => [...document.querySelectorAll('.mk-exp button')].find((b) => b.textContent.includes(t))?.click(), txt);
  // CAM=x,y,z,tx,ty,tz 로 카메라를 고정하고 HUD 를 숨긴다(체험 안에서도)
  const cam = async () => {
    if (!process.env.CAM) return;
    const v = process.env.CAM.split(',').map(Number);
    await page.evaluate((v) => {
      window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
    await page.waitForTimeout(500);
  };
  const frames = async () => console.log('frames', JSON.stringify(await page.evaluate(() => window.__musk.frames(false))), JSON.stringify(await page.evaluate(() => window.__musk.info())));

  const open = async (id) => {
    await page.evaluate((id) => window.__musk.goto(id), id);
    await page.waitForTimeout(500);
    await page.evaluate((id) => window.__musk.open(id), id);
    await page.waitForTimeout(1800);
    await page.evaluate(() => window.__musk.frames(true));
  };

  if (what === 'dig') {
    await open('dig');
    await cam();
    await shot('dig-0');
    await slider(0, 80);
    await slider(1, 45);
    await page.waitForTimeout(2500);
    await shot('dig-1-cutting');
    await frames();
    await page.waitForTimeout(3500);
    await shot('dig-2-full');
    await click('벽 조각 끼우기');
    await page.waitForTimeout(2200);
    await shot('dig-3-erect');
    await page.waitForTimeout(4500);
    await shot('dig-4-erect2');
    await page.waitForTimeout(5000);
    await shot('dig-5-after');
    // 너무 빨리 밀기
    await slider(1, 100);
    await slider(0, 30);
    await page.waitForTimeout(3500);
    await shot('dig-6-stall');
    console.log(JSON.stringify(await page.evaluate(() => window.__musk.state().exp)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    console.log('after exit', JSON.stringify(await page.evaluate(() => window.__musk.state().exp)));
  } else if (what === 'erect') {
    await open('dig');
    await cam();
    await slider(0, 90);
    await slider(1, 60);
    await page.waitForTimeout(4500);
    await click('벽 조각 끼우기');
    for (let i = 0; i < 9; i++) {
      await page.waitForTimeout(1100);
      await shot(`erect-${i}`);
    }
  } else if (what === 'cutaway') {
    await open('tbm');
    await shot('cut-0');
    for (let i = 1; i < 4; i++) {
      await click('다음');
      await page.waitForTimeout(1900);
      await shot(`cut-${i}`);
    }
  } else if (what === 'ride') {
    await open('ride');
    await cam();
    await shot('ride-0');
    await slider(0, 70);
    await page.waitForTimeout(2500);
    await shot('ride-1');
    await page.waitForTimeout(3500);
    await shot('ride-2');
    await click('차 안에서');
    await page.waitForTimeout(1500);
    await shot('ride-3-inside');
    await click('뒤에서');
    await slider(0, 100);
    await page.waitForTimeout(9000);
    await shot('ride-4-fast');
    await page.waitForTimeout(9000);
    await shot('ride-5');
    await page.waitForTimeout(9000);
    await shot('ride-6');
    console.log(JSON.stringify(await page.evaluate(() => document.querySelector('.mk-exp')?.innerText.slice(0, 400))));
  } else {
    await open(what);
    await page.waitForTimeout(800);
    await shot(`${what}-0`);
  }
  await frames();
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');

}
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    await run();
    break;
  } catch (e) {
    console.log('RETRY', attempt, String(e).split('\n')[0]);
    await page?.close().catch(() => {});
  }
}
await browser.close();
