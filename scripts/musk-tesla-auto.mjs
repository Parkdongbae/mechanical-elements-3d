// 테슬라 관 「자율주행 연구실」 구역 촬영·검증: node scripts/musk-tesla-auto.mjs [what] [크기]
//  what: all(기본) | wide | cams | percept | fleet | sae | train | trainflow
// 그림은 shots/musk/tesla-auto-*.png. 주소는 MUSK_URL 또는 http://localhost:5274/
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'all', size = '1280x800'] = process.argv;
const [W, H] = size.split('x').map(Number);
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700, deviceScaleFactor: W < 700 ? 2 : 1 });
// 다른 작업자의 파일 저장으로 페이지가 새로 불러와지지 않게 이 페이지만 HMR 연결을 빈 모듈로 바꾼다
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({
    contentType: 'application/javascript',
    body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('type','text/css');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
  })
);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript(() => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.theme = 'dark';
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
});
const boot = async () => {
  await page.goto(BASE + '#/musk/tesla', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__musk && window.__musk.state().ready && window.__musk.state().hall === 'tesla' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
};
await boot();
// 다른 작업자가 파일을 고치면 개발 서버가 페이지를 다시 읽는다 → 그 구역을 처음부터 다시
const section = async (name, fn) => {
  for (let k = 0; k < 3; k++) {
    try {
      await fn();
      return;
    } catch (e) {
      console.log(`(${name} 다시 시도: ${String(e).split('\n')[0]})`);
      await boot().catch(() => {});
    }
  }
};
const tag = `${W}x${H}`;
const shot = async (name) => {
  const f = `shots/musk/tesla-auto-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const ev = (fn, a) => page.evaluate(fn, a);
const measure = async (label, ms = 2000) => {
  await ev(() => window.__musk.frames(true));
  await page.waitForTimeout(ms);
  const f = await ev(() => window.__musk.frames(false));
  const i = await ev(() => window.__musk.info());
  const mine = Object.entries(i.groups).filter(([k]) => /eight-cameras|perception|train-neuralnet|fleet-learning|wall-sae|^auto:/.test(k));
  const sum = mine.reduce((a, [, v]) => a + v, 0);
  console.log(label, 'fps', f.fps, 'avg', f.avg, 'calls', i.calls, 'auto meshes', sum, JSON.stringify(Object.fromEntries(mine)));
};
const open = async (id) => {
  await ev((id) => window.__musk.goto(id), id);
  await page.waitForTimeout(500);
  await ev((id) => window.__musk.open(id), id);
  await page.waitForTimeout(1800);
};
const close = async () => {
  await ev(() => window.__musk.close());
  await page.waitForTimeout(1200);
};
const clickText = async (text, n = 0) => {
  const b = page.locator('.mk-exp button', { hasText: text }).nth(n);
  await b.click();
};
const all = what === 'all';

if (all || what === 'wide') {
  await section('wide', async () => {
    await ev(() => window.__musk.view([10.5, 7.5, 13.5], [19, 0.6, -2]));
    await ev(() => window.__musk.hud(false));
    await page.waitForTimeout(1200);
    await measure('wide');
    await shot('wide');
    await ev(() => window.__musk.view([6, 9, -14], [20, 0.5, 2]));
    await page.waitForTimeout(900);
    await shot('wide2');
    await ev(() => window.__musk.hud(true));
    await ev(() => window.__musk.release());
  });
}
if (all || what === 'cams') {
  await section('cams', async () => {
    await open('eight-cameras');
    await clickText('모두 켜기');
    await page.waitForTimeout(1200);
    await measure('cams-open');
    await shot('cams-open');
    await close();
  });
}
if (all || what === 'percept') {
  await section('percept', async () => {
    await open('perception-planning');
    await shot('percept-1');
    for (const k of [1, 2, 3, 4, 5]) {
      await clickText('다음');
      await page.waitForTimeout(900);
      if (k === 2 || k === 3 || k === 5) await shot(`percept-${k + 1}`);
    }
    await close();
  });
}
if (all || what === 'fleet') {
  await section('fleet', async () => {
    await open('fleet-learning');
    for (const k of [0, 2, 4]) {
      await page.locator('.mk-exp .mk-exp-seg button').nth(k).click();
      await page.waitForTimeout(1500);
      await shot(`fleet-${k + 1}`);
    }
    await close();
  });
}
if (all || what === 'sae') {
  await section('sae', async () => {
    await open('wall-sae-levels');
    await shot('sae');
    await close();
  });
}
if (all || what === 'train' || what === 'trainflow') {
  await section('train', async () => {
    await ev(() => window.__musk.goto('train-neuralnet'));
    await page.waitForTimeout(800);
    await shot('train-near');
    await open('train-neuralnet');
    await measure('train-open');
    await shot('train-open');
    // 곧은 길 모범 운전 → 학습 → 시험
    await page.locator('.mk-exp .mk-exp-seg button', { hasText: '3배 빠르게' }).click();
    await page.locator('.mk-exp .mk-exp-seg button', { hasText: '곧은 길' }).click();
    await clickText('모범 운전');
    await page.waitForTimeout(2500);
    await shot('train-demo-straight');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent.includes('모범 운전')), null, { timeout: 60000 });
    await clickText('학습하기');
    await page.waitForTimeout(700);
    await shot('train-learning');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent === '학습하기'), null, { timeout: 30000 });
    await clickText('신경망이 운전');
    await page.waitForTimeout(4000);
    await shot('train-run-straightonly');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent === '신경망이 운전'), null, { timeout: 60000 });
    console.log('result A:', await ev(() => document.querySelectorAll('.mk-exp .mk-exp-card')[1]?.textContent));
    await shot('train-result-straightonly');
    // 위에서 보기
    await page.locator('.mk-exp .mk-exp-seg button', { hasText: '위에서 보기' }).click();
    await page.waitForTimeout(1500);
    await shot('train-top-straightonly');
    await page.locator('.mk-exp .mk-exp-seg button', { hasText: '뒤따라 보기' }).click();
    // 굽은 길 데이터 더하기
    await page.locator('.mk-exp .mk-exp-seg button', { hasText: '굽은 길' }).click();
    await clickText('모범 운전');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent.includes('모범 운전')), null, { timeout: 90000 });
    await clickText('학습하기');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent === '학습하기'), null, { timeout: 30000 });
    await shot('train-learned-both');
    await clickText('신경망이 운전');
    await page.waitForTimeout(3000);
    await shot('train-run-both');
    await page.waitForFunction(() => [...document.querySelectorAll('.mk-exp button')].some((b) => b.textContent === '신경망이 운전'), null, { timeout: 60000 });
    console.log('result B:', await ev(() => document.querySelectorAll('.mk-exp .mk-exp-card')[1]?.textContent));
    await shot('train-result-both');
    // 직접 운전(키보드) 잠깐
    await clickText('직접 운전 시작');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowLeft');
    await page.waitForTimeout(800);
    await shot('train-drive');
    await clickText('운전 멈추기');
    await close();
    console.log('state after close', JSON.stringify((await ev(() => window.__musk.state())).player));
    await measure('after-train');
  });
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
