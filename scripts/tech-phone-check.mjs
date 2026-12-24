// 전화관 검증 촬영: node scripts/tech-phone-check.mjs <장면> [크기] [밝기]
//  장면: sb(교환대: 연 직후·실패·성공·보통 겹침·선 수 100명·떼어 보기) | sbdemo(교환대 시범 보기) | a-<전시대>(구역 A 전시대: 연 직후·실패·성공)
//        | walk(구역마다 눈높이) | top(위 시점)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/phone-*.png, 그리기 호출 수와 콘솔 오류를 함께 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'sb', size = '1280x800', env = 'bright'] = process.argv.slice(2);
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
await page.goto(BASE + '#/tech/comm/phone', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'phone' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/phone-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const status = await page.evaluate(() => document.querySelector('.ph-status')?.textContent ?? '');
  console.log('shot', file, 'calls', info?.calls, status ? '| ' + status : '');
};
const openSt = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(500);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 7000 : 2200);
};
const seg = async (label) => {
  await page.locator('.mk-exp-seg button', { hasText: label }).first().click();
  await wait(400);
};
const btn = async (label) => {
  await page.locator('.mk-exp button', { hasText: label }).first().click();
  await wait(300);
};

if (scene === 'sb') {
  await openSt('phone-switchboard');
  await shot('sb-open');
  await wait(1200);
  const S = (j) => page.evaluate((x) => window.__phoneSB.tap(x), j);
  // 실패: 건 사람이 아닌 구멍부터
  await S(3);
  await wait(400);
  await shot('sb-fail-notcaller');
  // 건 사람(0) → 엉뚱한 사람(2)
  await S(0);
  await wait(300);
  await S(2);
  await wait(500);
  await shot('sb-fail-wrong');
  await wait(1200);
  await S(3);
  await wait(600);
  await shot('sb-ok');
  // 통화 끝 → 뽑기
  await wait(4500);
  await shot('sb-ended');
  await S(0);
  await wait(500);
  console.log('state', JSON.stringify(await page.evaluate(() => window.__phoneSB.state())));
  // 보통: 겹치는 통화와 통화 중
  await seg('보통');
  await wait(1200);
  await S(0);
  await S(7);
  await wait(3200);
  await S(12);
  await S(3);
  await wait(3200);
  await S(5);
  await S(7);
  await wait(400);
  await shot('sb-normal-busy');
  // 선 수 100명 + 떼어 보기
  await seg('100명');
  await page.evaluate(() => {
    const r = [...document.querySelectorAll('.mk-exp input[type=range]')].pop();
    r.value = '100';
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait(1500);
  await shot('sb-100-explode');
} else if (scene === 'sbdemo') {
  await openSt('phone-switchboard');
  await btn('시범 보기');
  await wait(3600);
  await shot('sb-demo-mid');
  await wait(4600);
  await shot('sb-demo-end');
} else if (scene.startsWith('a-')) {
  const id = 'phone-' + scene.slice(2);
  await openSt(id);
  await wait(800);
  await shot(`${scene}-open`);
  const steps = (await page.evaluate((i) => window.__phoneA?.[i] ? Object.keys(window.__phoneA[i]) : [], id)) ?? [];
  for (const s of steps) {
    await page.evaluate(([i, k]) => window.__phoneA[i][k](), [id, s]);
    await wait(2600);
    await shot(`${scene}-${s}`);
  }
} else if (scene === 'walk') {
  const views = [
    ['A', [-23, 1.7, 0], [-14, 1.4, 0]],
    ['A2', [-12, 1.7, 1.5], [-17, 1.2, -4]],
    ['B', [-6, 1.7, 1], [3, 1.4, -2]],
    ['C', [12.5, 1.7, 0], [20, 1.3, 0]]
  ];
  await page.evaluate(() => window.__museum.hud(false));
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await wait(1200);
    await shot(`walk-${n}`);
  }
} else if (scene === 'ph') {
  // 폰: 전시대마다 열고 찍기(창을 맨 아래까지 내려 한 장 더)
  const ids = (process.env.IDS ?? 'string,why,build,first,carbon,switchboard,korea,strowger,dial,amp,tone').split(',');
  for (const s of ids) {
    const id = 'phone-' + s;
    await openSt(id);
    await shot(`ph-${s}`);
    const box = await page.evaluate(() => {
      const p = document.querySelector('.mk-exp');
      const r = p?.getBoundingClientRect();
      return r ? { top: Math.round(r.top), h: Math.round(r.height), sh: p.scrollHeight } : null;
    });
    console.log('  창', JSON.stringify(box));
    if (s === 'tone' || s === 'amp') {
      const sel = s === 'tone' ? '.mk-exp button:text-is("5")' : '.mk-exp button:has-text("피츠버그")';
      const el = page.locator(sel).first();
      await el.scrollIntoViewIfNeeded();
      await wait(600);
      const r = await el.boundingBox();
      console.log('  단추 자리', JSON.stringify(r));
      await el.tap();
      await wait(1500);
      await shot(`ph-${s}-tap`);
    }
    await page.keyboard.press('Escape');
    await wait(800);
    if (await page.evaluate(() => !!window.__museum.state().exp)) {
      await page.locator('.mk-exp button', { hasText: '돌아가기' }).first().tap();
      await wait(800);
    }
  }
} else if (scene === 'top') {
  await page.evaluate(() => window.__museum.hud(false));
  await page.evaluate(() => window.__museum.view([0, 40, 0.01], [0, 0, 0]));
  await wait(1500);
  await shot('top');
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
