// 전신관 A·D 구역 촬영·점검: node scripts/tech-telegraph-ad-check.mjs <전시대 id|-> [size] [bright|dark]
//  STEPS 환경 변수(JSON 배열)로 체험 창 조작을 이어 간다: "click:글자"(창 안 단추 글자로 누름) · "wait:ms" · "shot:이름" · "key:키" · "slider:번호:값" ·
//  "pick:x,y"(화면 좌표 클릭) · "text"(창 글 출력) · "calls"(그리기 호출 수)
//  전시대 '-' 는 구역 둘러보기(눈높이 한 장씩).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [station = '-', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
const steps = JSON.parse(process.env.STEPS ?? '[]');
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
page.on('pageerror', (e) => errors.push(`${e}`));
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
await page.goto(`${BASE}#/tech/comm/telegraph`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'telegraph' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(5000);
const tag = `${W}x${H}-${env}`;
const shot = async (n) => {
  await page.screenshot({ path: `shots/tech/${n}-${tag}.png` });
  console.log('shot', n);
};
const calls = async () => {
  await page.evaluate(() => window.__museum?.frames(true));
  await page.waitForTimeout(1500);
  const f = await page.evaluate(() => window.__museum?.frames(false));
  const i = await page.evaluate(() => window.__museum?.info());
  console.log('frames', JSON.stringify(f), 'calls', i?.calls);
};
if (station === '-') {
  // 구역 눈높이: A, D 와 위에서 본 전경
  const spots = (process.env.SPOTS ?? 'A:-23,0:1.55:1.6:-8,D:27,0').split(',');
  void spots;
  const views = [
    ['A-west', [-26, 1.7, 1], [-20, 1.3, -6]],
    ['A-east', [-15, 1.7, 1], [-22, 1.3, 6]],
    ['D-west', [22.5, 1.7, 1], [27, 1.3, -7]],
    ['D-east', [28, 1.7, 1], [25, 1.3, 7]],
    ['top-A', [-20.5, 24, 0.01], [-20.5, 0, 0]],
    ['top-D', [27, 24, 0.01], [27, 0, 0]]
  ];
  for (const [n, p, t] of views) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await page.waitForTimeout(1300);
    await shot(`telegraph-${n}`);
  }
  await calls();
} else {
  await page.evaluate((id) => window.__museum.goto(id), station);
  await page.waitForTimeout(700);
  await page.evaluate((id) => window.__museum.open(id), station);
  await page.waitForTimeout(touch ? 7000 : 2500);
  for (const s of steps) {
    const [op, a, b] = s.split(':');
    if (op === 'click') {
      await page.locator('.mk-exp button', { hasText: a }).first().click({ timeout: 4000 }).catch((e) => console.log('click fail', a, String(e).slice(0, 80)));
    } else if (op === 'clickx') {
      await page.locator('.mk-exp button').filter({ hasText: new RegExp('^' + a + '\$') }).first().click({ timeout: 4000 }).catch((e) => console.log('clickx fail', a, String(e).slice(0, 80)));
    } else if (op === 'clicki') {
      await page.locator('.mk-exp button').nth(Number(a)).click({ timeout: 4000 }).catch((e) => console.log('clicki fail', a, String(e).slice(0, 80)));
    } else if (op === 'wait') await page.waitForTimeout(Number(a));
    else if (op === 'shot') await shot(`${station}-${a}`);
    else if (op === 'key') await page.keyboard.press(a);
    else if (op === 'slider') {
      await page.locator('.mk-exp input[type=range]').nth(Number(a)).evaluate((el, v) => {
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, Number(b));
    } else if (op === 'pick') {
      const [x, y] = a.split(',').map(Number);
      await page.mouse.click(x, y);
    } else if (op === 'text') console.log('TEXT', JSON.stringify(await page.evaluate(() => document.querySelector('.mk-exp')?.innerText.slice(0, 700))));
    else if (op === 'status') console.log('STATUS', JSON.stringify(await page.evaluate(() => document.querySelector('.mk-exp [role=status]')?.textContent)));
    else if (op === 'calls') await calls();
    else if (op === 'eval') console.log('EVAL', JSON.stringify(await page.evaluate(a)));
  }
}
await page.close();
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
