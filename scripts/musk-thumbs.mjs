// 홈 「일론 머스크 박물관」 카드 그림 3장 촬영 → public/musk/thumb/*.webp (480×360, 「요즘 기계 150」 카드 그림과 같은 크기)
//  node scripts/musk-thumbs.mjs            세 장 모두 찍고 webp 로 바꾼다
//  node scripts/musk-thumbs.mjs try <관|lobby> x,y,z,tx,ty,tz …   후보 시점 여러 개를 shots/musk/thumb-try-*.png 로(구도 고르기용)
// HUD 는 숨기고 1280×960(4:3)으로 찍은 뒤 ffmpeg-static 으로 줄인다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

const [, , what = 'all', ...args] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
mkdirSync('public/musk/thumb', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openHall(hash, hall) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  // 촬영 중 다른 파일이 바뀌어도 페이지가 새로 고쳐지지 않게 HMR 연결을 빈 모듈로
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
  await page.addInitScript(() => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      s.sound = false;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
  });
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return page;
}

const view = (page, v) => page.evaluate((v) => window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
const hide = (page) =>
  page.evaluate(() => {
    window.__musk.hud(false);
    window.__musk.debug('player', 0);
    // 관 이름 큰 글자(들어설 때 잠깐 뜨는 것)도 숨긴다
    for (const el of document.querySelectorAll('.mk-title')) el.style.display = 'none';
  });

function toWebp(png, out) {
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=480:360:flags=lanczos', '-quality', '82', out]);
  console.log('webp', out);
}

// 고른 구도(시점 x,y,z → 보는 곳 x,y,z)
const LOBBY = [-8, 4.5, 9, 2, 2.2, -1];
const TESLA = [-2.2, 1.4, 11.2, -6.3, 0.75, 7.5];

if (what === 'try') {
  const [hall, ...cams] = args;
  const page = await openHall(hall === 'lobby' ? '#/musk' : `#/musk/${hall}`, hall);
  await hide(page);
  for (const [i, c] of cams.entries()) {
    await view(page, c.split(',').map(Number));
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/musk/thumb-try-${hall}-${i}.png` });
    console.log('shot', `shots/musk/thumb-try-${hall}-${i}.png`, c);
  }
  await page.close();
} else {
  // 1) 로비
  {
    const page = await openHall('#/musk', 'lobby');
    await hide(page);
    await view(page, LOBBY);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'shots/musk/thumb-lobby.png' });
    toWebp('shots/musk/thumb-lobby.png', 'public/musk/thumb/lobby.webp');
    await page.close();
  }
  // 2) 스페이스X 착륙 체험(팰컨 9 자동 착륙 보기 — 착륙 연소 중)
  {
    const page = await openHall('#/musk/spacex', 'spacex');
    await page.evaluate(() => window.__musk.goto('landing'));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__musk.open('landing'));
    await page.waitForFunction(() => !!window.__landing, null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__landing.start('falcon', 0, true));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__landing.skip());
    const at = Number(process.env.LAND_T ?? 0);
    const t0 = Date.now();
    // 고도가 낮아져 착륙 연소가 보일 때까지
    while (Date.now() - t0 < 120000) {
      const s = await page.evaluate(() => window.__landing.state());
      if (s.mode !== 'fly') break;
      if (at ? s.s.t >= at : s.s.y !== undefined && s.s.y < Number(process.env.LAND_Y ?? 22)) break;
      await page.waitForTimeout(80);
    }
    await hide(page);
    for (const el of await page.$$('.mk-layer > *')) await el.evaluate((e) => (e.style.visibility = 'hidden'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'shots/musk/thumb-landing.png' });
    console.log('landing state', JSON.stringify(await page.evaluate(() => window.__landing.state().s)));
    toWebp('shots/musk/thumb-landing.png', 'public/musk/thumb/landing.webp');
    await page.close();
  }
  // 3) 테슬라 전시장
  {
    const page = await openHall('#/musk/tesla', 'tesla');
    await hide(page);
    await view(page, TESLA);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'shots/musk/thumb-tesla.png' });
    toWebp('shots/musk/thumb-tesla.png', 'public/musk/thumb/tesla.webp');
    await page.close();
  }
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
