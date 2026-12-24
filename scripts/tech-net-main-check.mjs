// 컴퓨터·인터넷관(주인 몫) 검증 촬영: node scripts/tech-net-main-check.mjs <장면> [크기] [밝기]
//  장면: quest(★ 패킷 길 찾기 쉬움: 연 직후·실패·끊김·순서·다시 받기·성공·견줌) | questn(보통: 직접 자르기·번호·별) | questdemo(시범 보기)
//        | grid-<전시대 id>(둘째 구역 전시대: 연 직후·조작 뒤) | walk(구역마다 눈높이) | top(위 시점)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/net-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'quest', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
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
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/comm/net', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'net' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const statusText = () => page.evaluate(() => document.querySelector('.mk-exp [role=status]')?.textContent ?? '');
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/net-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const s = await statusText();
  console.log('shot', file, 'calls', info?.calls, s ? '| ' + s : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 7000 : 2200);
};
const btn = async (label) => {
  await page.locator('.mk-exp button', { hasText: label }).first().click();
  await wait(350);
};
const has = (sel) => page.evaluate((s) => !!document.querySelector(s), sel);

/** 길 고르기를 끝까지: best 가 있으면 그것, 없으면 끊기지 않은 첫 길 */
async function routeAll(label, maxSteps = 80) {
  let shotBreak = false;
  for (let i = 0; i < maxSteps; i++) {
    const phase = await page.evaluate(() => {
      if (document.querySelector('.nq-opt.best:not(:disabled)')) return 'best';
      if (document.querySelector('.nq-opt:not(.broken):not(:disabled)')) return 'opt';
      if (document.querySelector('.nq-slots')) return 'sort';
      return 'wait';
    });
    if (phase === 'sort') return true;
    if (phase === 'best') await page.evaluate(() => document.querySelector('.nq-opt.best:not(:disabled)')?.click());
    else if (phase === 'opt')
      await page.evaluate(() => {
        // 보통(추천 없음): 받는 컴퓨터 → 라우터 5 → 4 → 3 차례로 가까운 쪽을 고른다
        const opts = [...document.querySelectorAll('.nq-opt:not(.broken):not(:disabled)')];
        const rank = (b) => ['나', '라우터 5', '라우터 4', '라우터 3', '라우터 2', '라우터 1'].findIndex((k) => b.textContent.includes(k));
        opts.sort((a, b) => (rank(a) < 0 ? 9 : rank(a)) - (rank(b) < 0 ? 9 : rank(b)));
        opts[0]?.click();
      });
    await wait(phase === 'wait' ? 500 : 250);
    const s = await statusText();
    if (!shotBreak && s.includes('번개')) {
      shotBreak = true;
      await wait(300);
      await shot(`${label}-break`);
    }
  }
  return false;
}

async function sortAll(wrongFirst) {
  // 도착 칸의 조각을 번호 칸에 놓기
  for (let k = 0; k < 20; k++) {
    const chips = await page.locator('.nq-chip').allTextContents();
    if (!chips.length) break;
    const t = chips[0];
    const num = Number(t.match(/(\d+)번/)[1]);
    await page.locator('.nq-chip').first().click();
    await wait(150);
    const slot = wrongFirst && k === 0 ? (num === 1 ? 2 : 1) : num;
    await page.locator('.nq-slot').nth(slot - 1).click();
    await wait(200);
  }
}

try {
  if (scene === 'quest' || scene === 'questn') {
    await openSt('net-packet-quest');
    if (scene === 'questn') {
      await page.locator('.mk-exp-seg button', { hasText: '보통' }).first().click();
      await wait(400);
    }
    await shot(`${scene}-open`);
    // 실패: 자르지 않고 「조각내기 끝」 → 너무 긴 조각
    await btn('조각내기 끝');
    await wait(400);
    await shot(`${scene}-fail-long`);
    // 자르기: 쉬움은 「가위선 다 넣기」, 보통은 낱말 사이를 직접 누름
    if (scene === 'quest') await btn('가위선 다 넣기');
    else {
      const gaps = page.locator('.nq-gap.word');
      const n = await gaps.count();
      for (let i = 0; i < n; i++) await gaps.nth(i).click();
    }
    await shot(`${scene}-cut`);
    await btn('조각내기 끝');
    if (scene === 'questn') {
      // 번호를 일부러 빠뜨려 실패를 보고, 그다음 채움
      await btn('머리표 다 붙임');
      await shot(`${scene}-fail-num`);
      const sels = page.locator('.nq-row select');
      const n = await sels.count();
      for (let i = 0; i < n; i++) await sels.nth(i).selectOption(String(i + 1));
    }
    await shot(`${scene}-head`);
    await btn('머리표 다 붙임');
    await wait(800);
    await shot(`${scene}-send`);
    const ok = await routeAll(scene);
    console.log('routed to sort', ok);
    await wait(600);
    await shot(`${scene}-sort`);
    await sortAll(true);
    await shot(`${scene}-fail-order`);
    // 잘못 놓은 칸을 비우고 다시
    for (let i = 0; i < 12; i++) {
      const full = page.locator('.nq-slot.full');
      if (!(await full.count())) break;
      await full.first().click();
      await wait(120);
    }
    await sortAll(false);
    await wait(400);
    await shot(`${scene}-resend-ask`);
    if (await has('.nq-slot.miss')) {
      // 완성을 먼저 눌러 실패 글 보기
      await btn('완성');
      await shot(`${scene}-fail-incomplete`);
      for (let k = 0; k < 8; k++) {
        if (!(await page.locator('.mk-exp button', { hasText: '다시 보내 주세요' }).count())) break;
        await btn('다시 보내 주세요');
        await page.waitForSelector('.nq-opt', { timeout: 15000 }).catch(() => {});
        await routeAll(`${scene}-re${k}`, 40);
        await wait(1800);
      }
    }
    await btn('완성');
    await wait(500);
    await shot(`${scene}-success`);
    await btn('전화처럼 길 하나를');
    await wait(4800);
    await shot(`${scene}-compare`);
  } else if (scene === 'questdemo') {
    await openSt('net-packet-quest');
    await btn('시범 보기');
    for (const [ms, n] of [
      [3500, 'a'],
      [9000, 'b'],
      [9000, 'c'],
      [14000, 'd'],
      [14000, 'e']
    ]) {
      await wait(ms);
      await shot(`questdemo-${n}`);
    }
  } else if (scene.startsWith('grid-')) {
    const id = scene.slice(5);
    await openSt(id);
    await shot(`${id}-open`);
    const actions = (process.env.ACT ?? '').split('|').filter(Boolean);
    let i = 0;
    for (const a of actions) {
      if (a.startsWith('wait:')) await wait(Number(a.slice(5)));
      else if (a.startsWith('seg:')) {
        await page.locator('.mk-exp-seg button', { hasText: a.slice(4) }).first().click();
        await wait(400);
      } else if (a.startsWith('six:')) {
        await page.locator('.tm-six button', { hasText: a.slice(4) }).first().click();
        await wait(400);
      } else if (a.startsWith('range:')) {
        const [idx, v] = a.slice(6).split('=');
        await page.locator('.mk-exp input[type=range]').nth(Number(idx)).evaluate((e, val) => {
          e.value = val;
          e.dispatchEvent(new Event('input', { bubbles: true }));
        }, v);
        await wait(400);
      } else if (a.startsWith('shot')) await shot(`${id}-${++i}`);
      else await btn(a);
    }
  } else if (scene === 'walk') {
    await page.evaluate(() => window.__museum.hud(false));
    for (const [n, p, t] of [
      ['bits', [-24, 1.6, 0.5], [-14, 1.2, -1]],
      ['grid', [-9.5, 1.6, 1.5], [2, 1.2, -4]],
      ['grid2', [-9.5, 1.6, -0.5], [-3, 1.0, 6]],
      ['web', [9.5, 1.6, 0.5], [20, 1.2, 0]]
    ]) {
      await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
      await wait(1200);
      await shot(`walk-${n}`);
    }
  } else if (scene === 'top') {
    await page.evaluate(() => window.__museum.hud(false));
    await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
    await wait(1500);
    await shot('top');
    await page.evaluate(() => window.__museum.view([-1, 22, 0.01], [-1, 0, 0]));
    await wait(1200);
    await shot('top-grid');
  }
} catch (e) {
  console.log('ERROR', e.message);
  await page.screenshot({ path: `shots/tech/net-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
