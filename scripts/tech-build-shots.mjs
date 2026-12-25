// 건설기술 박물관 로비 촬영·검증: node scripts/tech-build-shots.mjs [bright|dark|both] [desk|mobile|regress|all]
// 그림은 shots/tech/build-*.png. 장면마다 그리기 호출 수, 끝에 콘솔 오류를 모아 출력한다.
// scripts/tech-shots.mjs 와 같은 띄우기(HMR 연결을 빈 모듈로 바꿔 다른 파일이 바뀌어도 흐름이 끊기지 않게).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const envArg = process.argv[2] ?? 'both';
const what = process.argv[3] ?? 'all';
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
        if (!sessionStorage.getItem('tech-env-init')) {
          sessionStorage.setItem('tech-env-init', '1');
          localStorage.setItem('musk-theme-v1', t.env);
        }
      } catch {}
    },
    { env: env === 'dark' ? 'dark' : 'bright', theme: env === 'dark' ? 'dark' : 'light' }
  );
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

async function ready(page, want, museum) {
  await page
    .waitForFunction(
      ([h, m]) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && window.__museum.state().museum === m && !document.querySelector('.mk-fade.is-on'),
      [want, museum],
      { timeout: 90000 }
    )
    .catch(async (e) => {
      await page.screenshot({ path: 'shots/tech/build-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/build-${name}.png`;
  await p.screenshot({ path: file });
  console.log('shot', file);
};
async function calls(p, label) {
  await p.waitForTimeout(500);
  const i = await p.evaluate(() => window.__museum?.info());
  const f = await p.evaluate(async () => {
    window.__museum?.frames(true);
    await new Promise((r) => setTimeout(r, 1200));
    return window.__museum?.frames(false);
  });
  console.log('calls', label, i?.calls, 'tris', i?.triangles, 'frames', JSON.stringify(f));
}
async function cam(p, pos, target) {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(900);
}
async function panelCheck(p, label) {
  const m = await p.evaluate(() => {
    const panel = document.querySelector('.mk-exp');
    const r = panel?.getBoundingClientRect();
    const over = [...(panel?.querySelectorAll('*') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && !e.classList.contains('tm-years')).map((e) => e.className || e.tagName);
    return { panel: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth, overX: over.slice(0, 6) };
  });
  console.log('panel', label, JSON.stringify(m));
}
async function openExp(p, id, label, after) {
  await p.evaluate((x) => window.__museum.goto(x), id);
  await p.waitForTimeout(600);
  await p.evaluate((x) => window.__museum.open(x), id);
  await p.waitForTimeout(process.env.WAIT ? +process.env.WAIT : 1900);
  if (after) await after();
  await panelCheck(p, label);
  await shot(p, label);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
}

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/build', env);
    await ready(p, 'lobby', 'tech-build');
    await calls(p, `${env} spawn`);
    await shot(p, `lobby-spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const views = [
      ['top', [0, 40, 0.01], [0, 0, 0]],
      ['aisle', [0, 1.6, 12.8], [0, 1.8, 2]],
      ['wide', [0, 8.5, 19.5], [0, 1.5, 0]],
      ['westcards', [1.6, 1.6, 7], [-2, 1.6, 3]],
      ['westcards2', [1.6, 1.6, -3], [-2, 2.0, -7]],
      ['eastcards', [-1.6, 1.6, -8], [2, 2.3, -4]],
      ['eastcards2', [-1.6, 1.6, 2], [2, 2.9, 6]],
      ['upper', [-1.2, 1.6, 4.5], [2, 3.0, 8.0]],
      ['back', [0, 4, -15], [0, 1.6, 10]],
      ['westout', [-7.5, 1.8, 5], [-4.2, 1.7, 0]],
      ['eastout', [7.5, 1.8, -5], [4.2, 1.7, 0]],
      ['westdoors', [-5, 2.2, 1], [-11, 2, -1]],
      ['eastdoors', [5, 2.2, 1], [11, 2, -1]],
      ['entrance', [0, 2.2, 20], [-2, 1.4, 14]],
      ['frame', [-4.6, 1.8, 19.6], [-6.7, 1.9, 17.9]],
      ['force', [-2.6, 1.7, 18.6], [-3.6, 1.3, 15.9]],
      ['north', [0, 3.2, -12.5], [0, 3, -21]],
      ['crane', [-1.5, 2.0, 2], [3, 5.0, 9.2]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (n === 'top' || n === 'aisle' || n === 'wide') await calls(p, `${env} ${n}`);
      await shot(p, `lobby-${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 19.4, Math.PI));
    await p.waitForTimeout(500);
    if (!ONLY || ONLY.includes('exp')) {
      await openExp(p, 'timeline', `exp-timeline-${env}`, async () => {
        await p.click('.tm-years button >> nth=0');
        await p.waitForTimeout(1300);
      });
      for (const n of [7, 13, 19]) {
        await openExp(p, 'timeline', `exp-timeline-ev${n}-${env}`, async () => {
          await p.click(`.tm-years button >> nth=${n}`);
          await p.waitForTimeout(1300);
        });
      }
      await openExp(p, 'inventors', `exp-inventors-${env}`);
      await openExp(p, 'photos', `exp-photos-${env}`);
      await openExp(p, 'compare', `exp-compare-${env}`);
      await openExp(p, 'force', `exp-force-${env}`);
      await openExp(p, 'guide', `exp-guide-${env}`);
    }
    await p.close();
  }
}

if (what === 'all' || what === 'mobile') {
  const p = await open('#/tech/build', 'bright', 390, 844);
  await ready(p, 'lobby', 'tech-build');
  await shot(p, 'm390-spawn');
  await openExp(p, 'timeline', 'm390-timeline');
  await openExp(p, 'inventors', 'm390-inventors');
  await openExp(p, 'photos', 'm390-photos');
  await openExp(p, 'compare', 'm390-compare');
  await openExp(p, 'force', 'm390-force');
  await openExp(p, 'guide', 'm390-guide');
  await p.close();
}

if (what === 'all' || what === 'regress') {
  for (const [hash, museum, name] of [
    ['#/tech/comm', 'tech-comm', 'comm'],
    ['#/tech/trans', 'tech-trans', 'trans'],
    ['#/tech/manu', 'tech-manu', 'manu']
  ]) {
    const p = await open(hash, 'bright');
    await ready(p, 'lobby', museum);
    await calls(p, `regress ${name}`);
    await shot(p, `regress-${name}-lobby`);
    await p.close();
  }
  const p = await open('', 'bright');
  await p.waitForSelector('.gate-tech', { timeout: 20000 });
  const cards = await p.evaluate(() => [...document.querySelectorAll('.tech-card')].map((c) => `${c.tagName}:${c.getAttribute('href') ?? ''}:${c.classList.contains('is-soon') ? 'soon' : 'open'}`));
  console.log('home cards', JSON.stringify(cards));
  await p.locator('.gate-tech').scrollIntoViewIfNeeded();
  await p.waitForTimeout(600);
  await shot(p, 'regress-home');
  await p.close();
}

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
