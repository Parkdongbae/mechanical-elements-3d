// 건설관 tall/ 구역 촬영·검증(tall/ 작업자 전용): node scripts/lee-build-tall.mjs <할 일> [크기] [밝기]
//  할 일: views(구역 전경 여러 시점) | calls(이 구역 그리기 호출 세기) | open:<전시대 id>[:동작,…] | game(★ 체험 성공·실패 흐름) | all(전시대 모두 열고 닫기·시범)
//  크기: 1280x800(기본) | 390x844   밝기: bright(기본) | dark
// 그림은 shots/lee/tall-*.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [job = 'views', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
mkdirSync('shots/lee', { recursive: true });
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
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/lee/build', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'build' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);
const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/lee/tall-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const ev = (f, a) => page.evaluate(f, a);
const cam = async (pos, tgt, wait = 900) => {
  await ev(([p, t]) => (window.__museum.view(p, t), window.__museum.hud(false)), [pos, tgt]);
  await page.waitForTimeout(wait);
};
const release = () => ev(() => (window.__museum.release?.(), window.__museum.hud(true)));
const openSt = async (id) => {
  await ev((i) => window.__museum.goto(i), id);
  await page.waitForTimeout(500);
  await ev((i) => window.__museum.open(i), id);
  await page.waitForTimeout(1800);
};
const closeSt = async () => {
  await ev(() => window.__museum.close());
  await page.waitForTimeout(900);
};
const clickText = async (t) => {
  const b = page.locator('.mk-exp button, .mk-exp-seg button, div[style*="position:absolute"] button', { hasText: t }).first();
  await b.click({ timeout: 4000 });
};

if (job === 'views') {
  await cam([5, 7.5, 13], [5, 3.5, -4]);
  await shot('east-next');
  await cam([20, 6, 9], [20.5, 4, -4]);
  await shot('east-now');
  await cam([6.5, 6, 3], [6.5, 6, -6]);
  await shot('game-idle');
  await cam([5, 2.6, -6], [5.5, 1.6, -12.5]);
  await shot('stayed-idle');
  await cam([4, 3.6, 10], [2.2, 3, 3.4]);
  await shot('damper-idle');
  await cam([10, 3.6, 10], [10, 2.6, 3.6]);
  await shot('crane-idle');
  await cam([20, 2.4, 9.5], [20, 1.4, 4.2]);
  await shot('fab-idle');
  await cam([19, 6.5, 6], [20.5, 5.5, -8.4]);
  await shot('merdeka-idle');
  await cam([0, 9, 14.6], [6, 3, -4]);
  await shot('from-door');
} else if (job === 'calls') {
  await cam([10, 30, 0.01], [10, 0, 0], 1200);
  const r = await ev(async () => {
    const info = () => window.__museum.info().calls;
    const wait = () => new Promise((r) => setTimeout(r, 400));
    await wait();
    const all = info();
    const objs = window.__tall?.objs ?? [];
    objs.forEach((o) => (o.userData.__v = o.visible, (o.visible = false)));
    await wait();
    const without = info();
    objs.forEach((o) => (o.visible = o.userData.__v));
    return { all, without, mine: all - without, n: objs.length };
  });
  console.log('calls(top view x 10)', JSON.stringify(r));
  await shot('calls-top');
  await cam([0, 9, 15.2], [0, 1.2, 0], 1200);
  const r2 = await ev(async () => {
    const info = () => window.__museum.info().calls;
    const wait = () => new Promise((r) => setTimeout(r, 400));
    const all = info();
    const objs = window.__tall?.objs ?? [];
    objs.forEach((o) => (o.userData.__v = o.visible, (o.visible = false)));
    await wait();
    const without = info();
    objs.forEach((o) => (o.visible = o.userData.__v));
    return { all, without, mine: all - without };
  });
  console.log('calls(wide)', JSON.stringify(r2));
  await cam([0, 30, 0.01], [0, 0, 0], 1200);
  console.log('calls(hall top)', JSON.stringify(await ev(() => window.__museum.info().calls)));
} else if (job.startsWith('open:')) {
  const [, id, acts = ''] = job.split(':');
  await openSt(id);
  await shot(`${id}-open`);
  let k = 0;
  for (const a of acts.split(',').filter(Boolean)) {
    if (a.startsWith('wait')) await page.waitForTimeout(Number(a.slice(4)) * 1000);
    else if (a.startsWith('click=')) await clickText(decodeURIComponent(a.slice(6)));
    else if (a.startsWith('js=')) console.log('js', JSON.stringify(await ev((s) => eval(s), decodeURIComponent(a.slice(3)))));
    else if (a === 'shot') await shot(`${id}-${++k}`);
  }
  await closeSt();
  console.log('after close', JSON.stringify(await ev(() => window.__museum.state().exp)));
} else if (job === 'game') {
  await openSt('build-tower-game');
  const st = () => ev(() => window.__tower.state());
  const waitPhase = async (ph, ms = 9000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const s = await st();
      if (ph.includes(s.phase)) return s;
      await page.waitForTimeout(200);
    }
    return st();
  };
  // 쉬움: 바닥판 먼저 → 되돌아옴
  await ev(() => window.__tower.level(0));
  await ev(() => window.__tower.start());
  await page.waitForTimeout(800);
  await shot('game-ask1');
  await ev(() => window.__tower.pick(1));
  await page.waitForTimeout(1200);
  await shot('game-slabfirst');
  console.log('slab', JSON.stringify(await waitPhase(['ask'])));
  await ev(() => window.__tower.pick(0));
  await page.waitForTimeout(400);
  // 얇은 코어 → 실패 창
  await ev(() => window.__tower.pick(0));
  console.log('thin', JSON.stringify(await waitPhase(['fail'], 12000)));
  await page.waitForTimeout(600);
  await shot('game-fail-thin');
  await ev(() => window.__tower.retry());
  await page.waitForTimeout(500);
  await ev(() => window.__tower.pick(0));
  await page.waitForTimeout(300);
  await ev(() => window.__tower.pick(1));
  console.log('ok1', JSON.stringify(await waitPhase(['pass'], 12000)));
  await shot('game-pass1');
  await ev(() => window.__tower.next());
  await page.waitForTimeout(600);
  await ev(() => window.__tower.pick(0)); // 네모
  console.log('square', JSON.stringify(await waitPhase(['fail'], 12000)));
  await page.waitForTimeout(500);
  await shot('game-fail-square');
  await ev(() => window.__tower.retry());
  await page.waitForTimeout(500);
  await ev(() => window.__tower.pick(1)); // 세 갈래
  console.log('ok2', JSON.stringify(await waitPhase(['pass'], 12000)));
  await ev(() => window.__tower.next());
  await page.waitForTimeout(600);
  await ev(() => window.__tower.pick(0)); // 추 없음
  console.log('nodamp', JSON.stringify(await waitPhase(['fail'], 12000)));
  await page.waitForTimeout(500);
  await shot('game-fail-nodamper');
  await ev(() => window.__tower.retry());
  await page.waitForTimeout(500);
  await ev(() => window.__tower.pick(1));
  console.log('ok3', JSON.stringify(await waitPhase(['pass'], 12000)));
  await shot('game-pass3');
  await ev(() => window.__tower.next());
  await page.waitForTimeout(900);
  console.log('done-easy', JSON.stringify(await st()));
  await shot('game-success-easy');
  // 보통: 구간 4
  await ev(() => window.__tower.level(1));
  await ev(() => window.__tower.start());
  await page.waitForTimeout(600);
  await ev(() => window.__tower.pick(0));
  await page.waitForTimeout(300);
  await ev(() => window.__tower.pick(2));
  await waitPhase(['pass'], 12000);
  await ev(() => window.__tower.next());
  await page.waitForTimeout(500);
  await ev(() => window.__tower.pick(2)); // 줄이기
  await waitPhase(['pass'], 12000);
  await ev(() => window.__tower.next());
  await page.waitForTimeout(500);
  await ev(() => window.__tower.pick(1));
  await waitPhase(['pass'], 12000);
  await ev(() => window.__tower.next());
  console.log('turn-ask', JSON.stringify(await waitPhase(['ask'], 9000)));
  await page.waitForTimeout(800);
  await shot('game-turn-ask');
  await ev(() => window.__tower.pick(0)); // 그대로
  console.log('turn-keep', JSON.stringify(await waitPhase(['fail'], 12000)));
  await page.waitForTimeout(500);
  await shot('game-fail-windturn');
  await ev(() => window.__tower.retry());
  await page.waitForTimeout(600);
  await ev(() => window.__tower.pick(1));
  console.log('turn-ok', JSON.stringify(await waitPhase(['pass'], 12000)));
  await ev(() => window.__tower.next());
  await page.waitForTimeout(900);
  console.log('done-normal', JSON.stringify(await st()));
  await shot('game-success-normal');
  // 시범
  await ev(() => window.__tower.demo());
  await page.waitForTimeout(5000);
  await shot('game-demo-a');
  await page.waitForTimeout(6000);
  await shot('game-demo-b');
  await page.waitForTimeout(7000);
  console.log('demo-end', JSON.stringify(await st()));
  await closeSt();
} else if (job === 'all') {
  for (const id of ['build-damper', 'build-crane', 'build-tower-game', 'build-stayed', 'build-now-merdeka', 'build-now-fab']) {
    await openSt(id);
    const demo = page.locator('.mk-exp button', { hasText: '시범 보기' }).first();
    if (await demo.count()) {
      await demo.click();
      await page.waitForTimeout(6000);
    }
    await shot(`all-${id}`);
    await closeSt();
    console.log(id, JSON.stringify(await ev(() => window.__museum.state().exp)));
  }
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
