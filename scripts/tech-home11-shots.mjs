// 홈 「기술 박물관」 열한 칸 줄과 네 박물관 새 이름 촬영·검증: node scripts/tech-home11-shots.mjs
// 그림은 shots/tech/home11-*.png. 띄우기는 scripts/tech-build-shots.mjs 와 같다(HMR 연결을 빈 모듈로).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];

async function open(hash, env, W = 1280, H = 800) {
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
  page.on('pageerror', (e) => errors.push(`[${hash}] ${e}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[${hash}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${hash}] ${m.text()}`);
  });
  await page.addInitScript(
    (t) => {
      try {
        const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
        s.quality = 'high';
        s.theme = t.theme;
        localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
        localStorage.setItem('musk-theme-v1', t.env);
      } catch {}
    },
    { env: env === 'dark' ? 'dark' : 'bright', theme: env === 'dark' ? 'dark' : 'light' }
  );
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

const sizes = [
  ['1280', 1280, 800],
  ['768', 768, 1024],
  ['390', 390, 844]
];

for (const env of ['light', 'dark']) {
  for (const [n, W, H] of sizes) {
    const p = await open('#/', env, W, H);
    await p.waitForSelector('.tech-cards .tech-card', { timeout: 60000 });
    await p.waitForTimeout(800);
    const info = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('.tech-cards .tech-card')];
      const rows = new Map();
      const clip = [];
      for (const c of cards) {
        const r = c.getBoundingClientRect();
        const top = Math.round(r.top + scrollY);
        rows.set(top, (rows.get(top) ?? 0) + 1);
        for (const e of c.querySelectorAll('strong, span')) {
          if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') clip.push(e.textContent);
        }
        if (c.scrollWidth > c.clientWidth + 1) clip.push('card:' + c.querySelector('strong')?.textContent);
      }
      return {
        n: cards.length,
        names: cards.map((c) => (c.tagName === 'A' ? '[열림] ' : '[닫힘] ') + c.querySelector('strong')?.textContent + ' — ' + c.querySelector('.gate-row-t > span')?.textContent),
        rows: [...rows.values()],
        heights: cards.map((c) => Math.round(c.getBoundingClientRect().height)),
        clip,
        head: document.querySelector('.gate-tech-head p')?.textContent,
        count: document.querySelector('.gate-tech-count')?.textContent,
        docW: document.documentElement.scrollWidth,
        vw: innerWidth,
        gates: [...document.querySelectorAll('section.gate h2')].map((h) => h.textContent)
      };
    });
    if (n === '1280' && env === 'light') console.log(info.names.join('\n'));
    console.log(env, n, JSON.stringify({ n: info.n, rows: info.rows, heights: info.heights, clip: info.clip, head: info.head, count: info.count, docW: info.docW, vw: info.vw, gates: info.gates }));
    // 줄을 위에 맞춰 화면 크기대로 차례로 찍는다(앱이 안쪽 스크롤 칸을 쓰므로 fullPage 대신)
    const h = await p.evaluate(() => {
      const s = document.querySelector('.gate-tech');
      s.scrollIntoView({ block: 'start' });
      return s.getBoundingClientRect().height;
    });
    const parts = Math.max(1, Math.ceil(h / (H - 60)));
    for (let i = 0; i < parts; i++) {
      if (i > 0) {
        await p.evaluate((dy) => {
          const s = document.querySelector('.gate-tech');
          let el = s.parentElement;
          while (el && el.scrollHeight <= el.clientHeight + 1) el = el.parentElement;
          (el ?? document.scrollingElement).scrollBy(0, dy);
        }, H - 60);
      }
      await p.waitForTimeout(300);
      await p.screenshot({ path: `shots/tech/home11-${n}-${env}${parts > 1 ? '-' + (i + 1) : ''}.png` });
    }
    console.log('shot', `shots/tech/home11-${n}-${env}.png`);
    await p.close();
  }
}

// 열린 네 칸: 눌러서 로비로 가는지, 간판·수첩·안내 로봇 글
for (const key of ['manu', 'trans', 'build', 'comm']) {
  const p = await open('#/', 'light');
  await p.waitForSelector(`.home-tech-${key}`, { timeout: 60000 });
  await p.evaluate((k) => document.querySelector(`.home-tech-${k}`).click(), key);
  await p
    .waitForFunction((m) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'lobby' && window.__museum.state().museum === m && !document.querySelector('.mk-fade.is-on'), `tech-${key}`, { timeout: 90000 })
    .catch((e) => console.log('NOT READY', key, e.message));
  await p.waitForTimeout(1500);
  console.log(key, 'hash', await p.evaluate(() => location.hash));
  await p.screenshot({ path: `shots/tech/home11-lobby-${key}.png` });
  const s = await p.evaluate(() => window.__museum.state());
  console.log(key, 'inter', JSON.stringify(s.interactables?.map((i) => i.id)));
  // 수첩
  await p.evaluate(() => document.querySelector('.mk-chip-book')?.click());
  await p.waitForTimeout(800);
  console.log(key, 'book', await p.evaluate(() => document.querySelector('.mk-nb small')?.textContent));
  await p.screenshot({ path: `shots/tech/home11-book-${key}.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(600);
  // 안내 로봇
  await p.evaluate(() => window.__museum.goto('guide'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.open('guide'));
  await p.waitForTimeout(1800);
  console.log(key, 'guide', await p.evaluate(() => (document.querySelector('.mk-exp')?.textContent ?? '').slice(0, 160)));
  await p.screenshot({ path: `shots/tech/home11-guide-${key}.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(600);
  const body = await p.evaluate(() => document.body.innerText);
  console.log(key, 'old-name-in-dom', /(통신|수송|제조|건설)기술 박물관/.test(body));
  await p.close();
}

console.log('errors', errors.length ? '\n' + errors.join('\n') : 0);
await browser.close();
