// 홈 「정주영 박물관」 카드 그림 3장 촬영 → public/chung/thumb/*.webp (480×360, 머스크 카드 그림과 같은 크기·형식)
//  node scripts/chung-thumbs.mjs                     세 장 모두 찍고 webp 로 바꾼다(지도 조형물, 회사 나무, 문 옆 미니어처)
//  node scripts/chung-thumbs.mjs try x,y,z,tx,ty,tz …   로비 후보 시점 여러 개를 shots/chung/thumb-try-*.png 로(구도 고르기용)
// HUD·플레이어는 숨기고 1280×960(4:3)으로 찍은 뒤 ffmpeg-static 으로 줄인다. 전시장 밝기는 THEME=bright|dark(기본 dark).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

const [, , what = 'all', ...args] = process.argv;
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const THEME = process.env.THEME === 'bright' ? 'bright' : 'dark';
mkdirSync('shots/chung', { recursive: true });
mkdirSync('public/chung/thumb', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openLobby() {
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
  await page.addInitScript((theme) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.quality = 'high';
      s.sound = false;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', theme);
    } catch {}
  }, THEME);
  await page.goto(BASE + '#/chung', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().museum === 'chung' && window.__museum.state().hall === 'lobby' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    window.__museum.hud(false);
    window.__museum.debug('player', 0);
    for (const el of document.querySelectorAll('.mk-title')) el.style.display = 'none';
  });
  return page;
}

const view = (page, v) => page.evaluate((v) => window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);

function toWebp(png, out) {
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=480:360:flags=lanczos', '-quality', '82', out]);
  console.log('webp', out);
}

// 고른 구도(시점 x,y,z → 보는 곳 x,y,z)
const SHOTS = {
  // 한반도 산업 지도 조형물(남동쪽 위에서)
  map: [1.6, 4.3, 4.6, 0.15, 0.9, -0.2],
  // 북쪽 벽 현대 회사 나무
  tree: [0, 3.1, -9.3, 0, 3.0, -15.9],
  // 건설관 문 옆 굴착기 미니어처(문과 함께)
  mini: [-6.3, 1.55, 11.0, -7.9, 1.1, 12.6]
};

if (what === 'try') {
  const page = await openLobby();
  for (const [i, c] of args.entries()) {
    await view(page, c.split(',').map(Number));
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/chung/thumb-try-${i}.png` });
    console.log('shot', `shots/chung/thumb-try-${i}.png`, c);
  }
  await page.close();
} else {
  const page = await openLobby();
  for (const [name, v] of Object.entries(SHOTS)) {
    await view(page, v);
    await page.waitForTimeout(1300);
    const png = `shots/chung/thumb-${name}.png`;
    await page.screenshot({ path: png });
    toWebp(png, `public/chung/thumb/${name}.webp`);
  }
  await page.close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
