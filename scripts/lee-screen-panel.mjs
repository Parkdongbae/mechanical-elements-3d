// 화면·가전관 「다음 세대 + 지금」 구역(panel/) 촬영·검증.
//  node scripts/lee-screen-panel.mjs <일> [크기] [밝기]
//   일: view(구역 전경 몇 장 + 그리기 호출) | open(전시대 일곱: 열기·조작·시범 보기·닫기) | pixel(화소 섞기 과제 성공·실패) | walk(화소 벽 멀리/가까이)
//       | one:<전시대 id>(그 전시대만 열어 찍기)
//   크기: 1280x800(기본) | 390x844   밝기: bright(기본) | dark
// 그림은 shots/lee/sp-*.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [job = 'view', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
mkdirSync('shots/lee', { recursive: true });
const tag = `${W}x${H}-${env}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];

async function open() {
  const touch = W < 700;
  const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  page.on('pageerror', (e) => errors.push(`${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', t);
    } catch {}
  }, env === 'dark' ? 'dark' : 'bright');
  await page.goto(BASE + '#/lee/screen', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'screen' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(900);
  return page;
}
const shot = async (p, name) => {
  const f = `shots/lee/sp-${name}-${tag}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const info = async (p, label) => {
  await p.evaluate(() => window.__museum.frames(true));
  await p.waitForTimeout(1200);
  const f = await p.evaluate(() => window.__museum.frames(false));
  const i = await p.evaluate(() => window.__museum.info());
  console.log(label, 'calls', i?.calls, 'tris', i?.triangles, 'fps', JSON.stringify(f));
};
const view = async (p, pos, tgt) => {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, tgt]);
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(900);
};
const btn = (p, text) => p.locator('.mk-exp button', { hasText: text }).first().click();
const panelState = (p) =>
  p.evaluate(() => {
    const el = document.querySelector('.mk-exp');
    const card = el?.querySelector('.mk-exp-card');
    return { title: el?.querySelector('.mk-exp-title')?.textContent, card: card ? [card.querySelector('strong')?.textContent, card.querySelector('b')?.textContent, card.querySelector('p')?.textContent] : null };
  });

const p = await open();
if (job === 'view') {
  await view(p, [10, 22, 18], [10, 0, -1]);
  await info(p, 'zone-high');
  await shot(p, 'zone-high');
  await view(p, [3, 4.5, 6.5], [3.5, 1.2, -6]);
  await shot(p, 'next-lcd');
  await view(p, [4, 2.6, 8.5], [4, 1.0, 1]);
  await shot(p, 'next-thin');
  await view(p, [16.5, 4.2, 4.5], [17, 1.3, -6]);
  await shot(p, 'now-north');
  await view(p, [12.5, 2.6, -1.5], [22.4, 2.1, -2]);
  await shot(p, 'now-pixelwall-far');
  await view(p, [20.4, 2.0, -1.4], [22.4, 2.0, -2.2]);
  await shot(p, 'now-pixelwall-near');
  await view(p, [14.5, 3.2, 12.5], [18.5, 1.1, 6.5]);
  await shot(p, 'now-south');
  await view(p, [0, 9, 15.2], [6, 1.2, 0]);
  await info(p, 'hall-wide');
  await view(p, [0, 30, 0.01], [0, 0, 0]);
  await info(p, 'hall-top');
  await shot(p, 'hall-top');
} else if (job === 'open' || job.startsWith('one:')) {
  const ids = job === 'open' ? ['screen-lcd', 'screen-thin', 'screen-amoled-start', 'screen-oled-now', 'screen-pixel-mix', 'screen-small-emit', 'screen-share'] : [job.slice(4)];
  for (const id of ids) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await p.waitForTimeout(500);
    await p.evaluate((i) => window.__museum.open(i), id);
    await p.waitForTimeout(1900);
    const s0 = await p.evaluate(() => window.__museum.state().exp);
    console.log(id, 'exp', JSON.stringify(s0), JSON.stringify(await panelState(p)));
    await shot(p, `${id}-open`);
    // 조작
    const sliders = p.locator('.mk-exp input[type=range]');
    const n = await sliders.count();
    if (n) {
      await sliders.first().fill(String(await sliders.first().evaluate((e) => e.max)));
      await sliders.first().dispatchEvent('input');
      await p.waitForTimeout(1600);
    }
    const seg = p.locator('.mk-exp .mk-exp-seg button');
    if ((await seg.count()) > 1) {
      await seg.nth(1).click();
      await p.waitForTimeout(1300);
    }
    console.log(id, 'after', JSON.stringify(await panelState(p)));
    await shot(p, `${id}-op`);
    // 시범 보기
    const demo = p.locator('.mk-exp button', { hasText: '시범 보기' });
    if (await demo.count()) {
      await demo.first().click();
      await p.waitForTimeout(4500);
      console.log(id, 'demo', JSON.stringify(await panelState(p)));
      await shot(p, `${id}-demo`);
      await p.waitForTimeout(6000);
    }
    await p.keyboard.press('Escape');
    await p.waitForTimeout(900);
    const s1 = await p.evaluate(() => window.__museum.state().exp);
    console.log(id, 'closed', JSON.stringify(s1));
  }
} else if (job === 'pixel') {
  await p.evaluate(() => window.__museum.goto('screen-pixel-mix'));
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__museum.open('screen-pixel-mix'));
  await p.waitForTimeout(2000);
  const sl = p.locator('.mk-exp input[type=range]');
  const set = async (k, v) => {
    await sl.nth(k).fill(String(v));
    await sl.nth(k).dispatchEvent('input');
  };
  // 노랑: 빨강만 → 까닭 ①
  await set(0, 4);
  await btn(p, '확인');
  await p.waitForTimeout(600);
  console.log('yellow red only', JSON.stringify(await panelState(p)));
  await shot(p, 'pixel-fail-yellow');
  await set(1, 4);
  await btn(p, '확인');
  await p.waitForTimeout(600);
  console.log('yellow ok', JSON.stringify(await panelState(p)));
  await shot(p, 'pixel-pass-yellow');
  // 흰색: 한 칸만 → 까닭 ②
  await p.locator('.mk-exp .mk-exp-seg >> nth=1').locator('button').nth(3).click();
  await set(0, 0);
  await set(1, 0);
  await set(2, 4);
  await btn(p, '확인');
  await p.waitForTimeout(500);
  console.log('white one', JSON.stringify(await panelState(p)));
  // 청록에 모두 올림 → 까닭 ③
  await p.locator('.mk-exp .mk-exp-seg >> nth=1').locator('button').nth(1).click();
  await set(0, 4);
  await set(1, 4);
  await set(2, 4);
  await btn(p, '확인');
  await p.waitForTimeout(500);
  console.log('cyan all', JSON.stringify(await panelState(p)));
  await shot(p, 'pixel-fail-all');
  // 나머지 모두 통과
  const sol = { 1: [0, 4, 4], 2: [4, 0, 4], 3: [4, 4, 4], 4: [2, 3, 4] };
  for (const [ti, v] of Object.entries(sol)) {
    await p.locator('.mk-exp .mk-exp-seg >> nth=1').locator('button').nth(Number(ti)).click();
    for (let k = 0; k < 3; k++) await set(k, v[k]);
    await btn(p, '확인');
    await p.waitForTimeout(400);
    console.log('target', ti, JSON.stringify(await panelState(p)));
  }
  await p.waitForTimeout(800);
  await shot(p, 'pixel-all-done');
  await btn(p, '확대');
  await p.waitForTimeout(2200);
  await shot(p, 'pixel-near');
  await btn(p, '멀리 보기');
  await p.waitForTimeout(2400);
  await shot(p, 'pixel-far');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1500);
} else if (job === 'calls') {
  // 구역(x −3.5~23) 밖 물체를 숨기고 위에서 본 그리기 호출 = 이 구역 몫(방 벽·바닥·천장 등 공용도 같이 숨김)
  await view(p, [10, 26, 0.01], [10, 0, 0]);
  await info(p, 'all');
  const hidden = await p.evaluate(() => {
    const kit = window.__screenkit;
    const THREE_Box = kit.root.constructor; // 자리 표시
    let n = 0;
    const meshes = [];
    kit.root.traverse((o) => {
      if (o.isMesh || o.isInstancedMesh || o.isLine || o.isPoints || o.isSprite) meshes.push(o);
    });
    for (const o of meshes) {
      o.geometry.computeBoundingBox?.();
      const bb = o.geometry.boundingBox;
      if (!bb) continue;
      const c = bb.min.clone().add(bb.max).multiplyScalar(0.5).applyMatrix4(o.matrixWorld);
      const sx = (bb.max.x - bb.min.x) * Math.abs(o.matrixWorld.elements[0]);
      const inZone = c.x > -3.6 && c.x < 23.2 && sx < 30;
      if (!inZone) {
        o.visible = false;
        n++;
      }
    }
    void THREE_Box;
    return n;
  });
  console.log('hidden outside', hidden);
  await info(p, 'zone-only');
  await shot(p, 'calls-zone-only');
} else if (job === 'walk') {
  for (const [x, name] of [
    [12.4, 'far'],
    [17.0, 'mid'],
    [20.3, 'near']
  ]) {
    await p.evaluate((xx) => window.__museum.place(xx, -1.0, -Math.PI / 2 - 0.05), x);
    await p.waitForTimeout(1500);
    await shot(p, `walk-${name}`);
  }
}
await p.close();
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
