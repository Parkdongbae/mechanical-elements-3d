// 전기·부품관 확인 도우미(주인용). 5281 개발 서버의 감시 설정이 `**/parts/**` 를 빼 두어서(vite.config.ts) src/lee/halls/parts 의 고침이 서버 캐시에 반영되지 않는다.
// 그래서 이 폴더 요청은 playwright 가 가로채 새 질의(?v=실행번호)로 다시 받아 오게 한다(서버를 새로 띄우지 않는다).
import { chromium } from 'playwright';

const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
const RUN = Date.now().toString(36);

export async function launch() {
  return chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
}

/** 관을 열고 준비될 때까지. env: 'bright' | 'dark' */
export async function openHall(browser, { hall = 'parts', env = 'bright', size = '1280x800', errors = [] } = {}) {
  const [W, H] = size.split('x').map(Number);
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
  await page.route(/\/src\/lee\/halls\/parts\//, async (route) => {
    const u = new URL(route.request().url());
    u.searchParams.set('lp', RUN);
    if (process.env.DEBUG_ROUTE) console.log('route', route.request().url(), '→', u.href);
    try {
      const r = await fetch(u.href);
      await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') ?? 'application/javascript', body: await r.text() });
    } catch (e) {
      await route.abort();
    }
  });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
    else if (process.env.DEBUG_ALL && m.type() !== 'debug') console.log(`[${m.type()}] ${m.text().slice(0, 400)}`);
  });
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.quality = t.quality;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', t.env);
    } catch {}
  }, { quality: process.env.QUALITY ?? 'high', env });
  await page.goto(`${BASE}#/lee/${hall}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && window.__museum.state().museum === 'lee' && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 120000 });
  await page.waitForTimeout(900);
  return page;
}

export const BROWSER_ARGS = ['--use-angle=d3d11'];
