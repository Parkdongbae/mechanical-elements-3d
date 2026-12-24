// 전신관 C 구역(바다를 건너다) 확인: node scripts/tech-telegraph-c-check.mjs <단계> [크기] [밝기]
//  단계: walk(구역 눈높이 시점들) | ins(물속에서 새지 않는 선) | sig(번지는 신호) | atl(대서양) | all
//  크기 1280x800(기본) | 390x844    밝기 bright(기본) | dark
// 그림은 shots/tech/tgc-*.png. 콘솔 오류와 그리기 호출 수를 함께 찍는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const step = process.argv[2] ?? 'all';
const size = process.argv[3] ?? '1280x800';
const env = process.argv[4] ?? 'bright';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const tag = `${W}x${H}-${env}`;
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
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
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    if (!sessionStorage.getItem('tech-env-init')) {
      sessionStorage.setItem('tech-env-init', '1');
      localStorage.setItem('musk-theme-v1', t.env);
    }
  } catch {}
}, { env: env === 'dark' ? 'dark' : 'bright' });
await page.goto(BASE + '#/tech/comm/telegraph', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'telegraph' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(800);

const shot = async (name) => {
  const f = `shots/tech/tgc-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const calls = async () => {
  const i = await page.evaluate(() => window.__museum?.info());
  console.log('calls', i?.calls, 'tris', i?.triangles);
};
const wait = (ms) => page.waitForTimeout(ms);
const open = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(600);
  await page.evaluate((i) => window.__museum.open(i), id);
  await wait(touch ? 8000 : 2600);
};
const close = async () => {
  await page.keyboard.press('Escape');
  await wait(touch ? 7000 : 1500);
};
const setRange = async (idx, v) => {
  await page.evaluate(([i, val]) => {
    const el = document.querySelectorAll('.mk-exp input[type=range]')[i];
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, [idx, v]);
};
const seg = async (group, i) => {
  await page.locator('.mk-exp-seg').nth(group).locator('button').nth(i).click();
};
const btn = async (text) => {
  const exact = page.locator('.mk-exp .mk-btn', { hasText: new RegExp('^\\s*' + text + '\\s*$') });
  if (await exact.count()) await exact.first().click();
  else await page.locator('.mk-exp .mk-btn', { hasText: text }).first().click();
};
const panelInfo = async () =>
  page.evaluate(() => {
    const p = document.querySelector('.mk-exp');
    const r = p?.getBoundingClientRect();
    return { r: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, text: p?.innerText.slice(0, 160) };
  });
const camView = async (pos, tgt) => {
  await page.evaluate(([p, t]) => window.__museum.view(p, t), [pos, tgt]);
  await page.evaluate(() => window.__museum.hud(false));
  await wait(900);
};

if (step === 'walk' || step === 'all') {
  // 구역 눈높이 시점(통로에서 북쪽·남쪽 전시를 본다)
  await camView([11.2, 1.65, 0], [16, 1.2, 0]);
  await shot('walk-in');
  await calls();
  await camView([14.6, 1.65, -1.2], [14.6, 1.0, -6.5]);
  await shot('walk-ins');
  await camView([17.0, 1.65, 2.8], [17.0, 1.0, 6.5]);
  await shot('walk-sig');
  await camView([19.4, 1.65, -1.6], [19.4, 1.0, -7.4]);
  await shot('walk-atl');
  await camView([20.0, 1.65, 4.6], [19.4, 1.4, 11.0]);
  await shot('walk-globe');
  await camView([14, 9, 6], [17, 0, 0]);
  await shot('walk-top');
  await page.evaluate(() => window.__museum.hud(true));
}
if (step === 'ins' || step === 'all') {
  await open('telegraph-cable-insulation');
  console.log('panel', JSON.stringify(await panelInfo()));
  await shot('ins-open');
  await setRange(0, 100);
  await wait(1500);
  await shot('ins-explode');
  await seg(0, 1);
  await wait(1200);
  await shot('ins-test-open');
  await seg(1, 1);
  await wait(300);
  await setRange(1, 90);
  await btn('신호 보내기');
  await wait(5200);
  await shot('ins-test-rubber-fail');
  await seg(2, 1);
  await wait(300);
  await btn('신호 보내기');
  await wait(5200);
  await shot('ins-test-gutta-ok');
  await seg(1, 0);
  await wait(300);
  await setRange(1, 100);
  await btn('신호 보내기');
  await wait(3000);
  await shot('ins-test-both');
  await close();
}
if (step === 'dbg') {
  await open('telegraph-cable-insulation');
  await setRange(0, 100);
  await wait(1500);
  const r = await page.evaluate(() => {
    const out = [];
    window.__tgkit.root.traverse((o) => {
      if (o.isSprite && o.parent && o.parent.name === 'explode:labels') {
        const w = o.getWorldPosition(o.position.clone());
        out.push([o.visible, +w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2), +o.scale.x.toFixed(2)]);
      }
    });
    return out;
  });
  console.log(JSON.stringify(r));
}
if (step === 'sig' || step === 'all') {
  await open('telegraph-cable-signal');
  console.log('panel', JSON.stringify(await panelInfo()));
  await shot('sig-open');
  await btn('보내기');
  await wait(touch ? 4500 : 3500);
  await shot('sig-short-mid');
  await wait(5000);
  await shot('sig-short-ok');
  await setRange(0, 100);
  await setRange(1, 20);
  await btn('보내기');
  await wait(11000);
  await shot('sig-long-fail');
  await btn('반대 신호');
  await btn('거울 검류계');
  await setRange(1, 0);
  await btn('보내기');
  await wait(13000);
  await shot('sig-long-ok');
  await seg(0, 1);
  await wait(500);
  await btn('보내기');
  await wait(16000);
  await shot('sig-sea');
  await close();
}
if (step === 'atl' || step === 'all') {
  await open('telegraph-cable-atlantic');
  console.log('panel', JSON.stringify(await panelInfo()));
  await shot('atl-open');
  for (const y of [1850, 1858, 1866]) {
    await setRange(0, y);
    await wait(700);
    await shot(`atl-y${y}`);
  }
  await setRange(0, 1866);
  await btn('케이블 놓아 보기');
  await wait(4500);
  await shot('atl-laying');
  await wait(6000);
  await seg(0, 1);
  await wait(300);
  await setRange(1, 100);
  await wait(1800);
  await shot('atl-ship');
  await seg(0, 2);
  await wait(400);
  await shot('atl-fee-open');
  await btn('보내기');
  await wait(500);
  await shot('atl-fee-sent');
  await close();
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
