// 건설관 검증(한 번 관을 열어 주인 구역 체험을 차례로 끝까지): node scripts/chung-build-verify.mjs [크기] [bright|dark] [전시대,…]
//  전시대마다: 앞으로 가기 → 체험 열기 → 단추·슬라이더로 끝까지 → 촬영 → 닫기 → 플레이어가 제자리인지 확인
//  기본 전시대: road-layers,road-tunnel,dam-section,dam-play,dam-purpose,now-stayed,now-suspension,now-cases,build-quiz
// 그림은 shots/chung/bv-<이름>-<크기>-<밝기>.png. 그리기 호출·콘솔 오류를 끝에 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const size = process.argv[2] ?? '1280x800';
const env = process.argv[3] ?? 'bright';
const only = (process.argv[4] ?? 'road-layers,road-tunnel,dam-section,dam-play,dam-purpose,now-stayed,now-suspension,now-cases,build-quiz').split(',');
const [W, H] = size.split('x').map(Number);
const BASE = process.env.CHUNG_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/chung', { recursive: true });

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
await page.addInitScript((e) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', e);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/chung/build', { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.waitForTimeout(2500);
await page.evaluate(() => document.fonts.ready);

const tag = `${size}-${env}`;
const shot = async (n) => {
  await page.screenshot({ path: `shots/chung/bv-${n}-${tag}.png` });
  console.log('shot', `shots/chung/bv-${n}-${tag}.png`);
};
const click = async (t, wait = 300) => {
  const ok = await page.evaluate((v) => {
    const b = [...document.querySelectorAll('.mk-exp button')].find((e) => (v.startsWith('=') ? e.textContent.trim() === v.slice(1) : e.textContent.includes(v)));
    if (b && !b.disabled) {
      b.click();
      return true;
    }
    return false;
  }, t);
  if (!ok) console.log('  miss button', t);
  await page.waitForTimeout(wait);
};
const slider = async (i, f, wait = 300) => {
  await page.evaluate(([i, f]) => {
    const el = document.querySelectorAll('.mk-exp input[type=range]')[i];
    if (!el) return;
    const min = Number(el.min), max = Number(el.max);
    el.value = String(min + (max - min) * f);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, [i, f]);
  await page.waitForTimeout(wait);
};
/** 체험 단추가 다시 눌리게 될 때까지(작업이 끝날 때까지) 기다린다 — PC 가 느려도 순서가 꼬이지 않게 */
const idle = async (label = '처음부터', max = 60000) => {
  const t0 = Date.now();
  await page.waitForTimeout(400);
  while (Date.now() - t0 < max) {
    const busy = await page.evaluate((l) => [...document.querySelectorAll('.mk-exp button')].find((e) => e.textContent.includes(l))?.disabled ?? false, label);
    if (!busy) return;
    await page.waitForTimeout(400);
  }
  console.log('  idle timeout');
};
const card = () => page.evaluate(() => [...document.querySelectorAll('.mk-exp .mk-exp-card, .mk-exp [class*=card]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)[0] ?? '');
const note = () => page.evaluate(() => [...document.querySelectorAll('.mk-exp .mk-exp-note')].map((e) => e.textContent.trim()).filter(Boolean).join(' | '));

const plays = {
  async 'road-layers'() {
    await shot('layers-open');
    for (const l of ['노상', '보조기층', '=기층', '표층']) {
      await click(l, 0);
      await idle();
    }
    await click('롤러로', 0);
    await idle();
    await shot('layers-packed');
    await click('무거운', 0);
    await idle();
    console.log('  ok →', await card());
    await shot('layers-ok');
    await click('처음부터', 500);
    await click('노상', 0);
    await idle();
    await click('표층', 0);
    await idle();
    await click('무거운', 0);
    await idle();
    console.log('  sink →', await card());
    await shot('layers-sink');
  },
  async 'road-tunnel'() {
    await shot('tunnel-open');
    await click('버팀', 600);
    console.log('  before dig →', await note());
    await click('뚫기', 3200);
    await shot('tunnel-dug');
    await click('안벽', 2600);
    console.log('  no support →', await card(), '|', await note());
    await shot('tunnel-collapse');
    await click('처음부터', 500);
    await click('뚫기', 3000);
    await click('버팀', 2000);
    await click('안벽', 2600);
    console.log('  done →', await note());
    await shot('tunnel-done');
  },
  async 'dam-section'() {
    await shot('section-open');
    await click('심벽 없음', 300);
    await slider(0, 0.95, 2500);
    console.log('  no core →', await card());
    await shot('section-nocore');
  },
  async 'dam-play'() {
    await slider(0, 0.85, 300);
    await click('암석 쌓기', 300);
    await click('필터층 쌓기', 2200);
    console.log('  no core →', await card());
    await shot('play-nocore');
    await click('심벽 쌓기', 2200);
    console.log('  all →', await card());
    await shot('play-ok');
  },
  async 'dam-purpose'() {
    await click('홍수', 3500);
    console.log('  flood →', await note());
    await shot('purpose-flood');
    await slider(0, 1, 4000);
    console.log('  gate open →', await note());
    await shot('purpose-open');
  },
  async 'now-stayed'() {
    await slider(0, 0.9, 200);
    await slider(1, 1, 1200);
    await shot('stayed');
  },
  async 'now-suspension'() {
    await slider(1, 1, 600);
    await shot('susp');
    await click('고정 장치 풀기', 2500);
    console.log('  released →', await note());
    await shot('susp-released');
  },
  async 'now-cases'() {
    await shot('cases-hybrid');
    await click('쉐이크', 800);
    await click('케이블 하나 끊기', 2000);
    await shot('cases-asym-cut');
  },
  async 'build-quiz'() {
    const ans = [2, 0, 3, 1, 0, 1];
    for (let i = 0; i < ans.length; i++) {
      await page.locator(`.mk-q-choices button[data-k="${ans[i]}"]`).click({ timeout: 8000 });
      await page.waitForTimeout(300);
      if (i === 1) await shot('quiz-q2');
      await page.locator('.mk-q-explain button').click();
      await page.waitForTimeout(300);
    }
    console.log('  result →', await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent.replace(/\s+/g, ' ').trim()));
    await shot('quiz-result');
    await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
  }
};

for (const id of only) {
  console.log('▶', id);
  await page.evaluate((id) => window.__museum.goto(id), id);
  await page.waitForTimeout(900);
  const before = await page.evaluate(() => window.__museum.state().player);
  await page.evaluate((id) => window.__museum.open(id), id);
  await page.waitForTimeout(2200);
  try {
    if (plays[id]) await plays[id]();
    else await shot(`open-${id}`);
  } catch (e) {
    console.log('  play error', String(e).slice(0, 200));
    await shot(`${id}-err`);
  }
  await page.evaluate(() => window.__museum.close());
  await page.waitForTimeout(1600);
  const after = await page.evaluate(() => window.__museum.state());
  const d = Math.hypot(after.player.x - before.x, after.player.z - before.z);
  console.log(`  back in place: ${d < 0.05 ? 'yes' : 'NO'} (moved ${d.toFixed(2)} m), exp=${after.exp}`);
}
const info = await page.evaluate(() => window.__museum.info());
console.log('calls', info.calls, 'tris', info.triangles);
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
