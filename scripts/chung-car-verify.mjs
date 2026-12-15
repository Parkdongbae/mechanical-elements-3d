// 자동차관 검증(검증·수정 담당): node scripts/chung-car-verify.mjs <할 일> [bright|dark]
//  return   전시대마다 앞으로 가서 → 열기 → Esc → 걷던 자리·HUD·체험 상태가 그대로인지, 콘솔 오류
//  links    다른 화면으로 가는 단추(lab/cycle, lab/auto, musk/tesla)를 눌러 주소가 바뀌는지
//  count    전시대 수·탐험 수첩 분모·그리기 호출(보통 시점 / 관 전체 시점)
//  crack    프레스 찢어짐을 위에서 찍기(shots/chung/carver-crack-<밝기>.png)
//  walk     벽·전시물 쪽으로 걸어 뚫고 들어가는지(충돌) — 걸은 뒤 자리를 찍는다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [what = 'return', env0] = process.argv.slice(2);
const env = env0 === 'dark' ? 'dark' : 'bright';
mkdirSync('shots/chung', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({ contentType: 'application/javascript', body: 'export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}\nexport function updateStyle(id,css){let s=document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\');if(!s){s=document.createElement(\'style\');s.setAttribute(\'data-vite-dev-id\',id);document.head.appendChild(s)}s.textContent=css}\nexport function removeStyle(id){document.querySelector(\'style[data-vite-dev-id="\'+id+\'"]\')?.remove()}\nexport function injectQuery(u){return u}\nexport class ErrorOverlay extends HTMLElement{}' })
);
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300));
});
await page.addInitScript((e) => {
  try {
    localStorage.setItem('musk-theme-v1', e);
  } catch {}
}, env);
const load = async () => {
  await page.goto(`http://localhost:${process.env.PORT ?? 5274}/#/chung/car`, { timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'car' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 300000, polling: 500 });
  await page.waitForTimeout(1200);
};
await load();
const E = (f, a) => page.evaluate(f, a);
const ids = await E(() => window.__carkit.stations.map((s) => s.spec.id));

if (what === 'open1') {
  // 전시대 하나만 열어 보고 상태·오류를 찍는다: VID=<id>
  const id = process.env.VID;
  await E((id) => {
    window.__museum.goto(id);
    window.__museum.open(id);
  }, id);
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(800);
    const st = await Promise.race([E(() => JSON.stringify(window.__museum.state().exp)), new Promise((r) => setTimeout(() => r('TIMEOUT'), 5000))]);
    console.log('tick', i, st, errors.slice(-3).join(' | ').slice(0, 400));
  }
} else if (what === 'return') {
  for (const id of ids) {
    await E((id) => {
      window.__museum.release?.();
      window.__museum.goto(id);
    }, id);
    await page.waitForTimeout(500);
    const a = await E(() => window.__museum.state());
    await E((id) => window.__museum.open(id), id);
    await page.waitForTimeout(1800);
    const mid = await E(() => window.__museum.state());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1400);
    // 퀴즈·안내처럼 창이 남으면 한 번 더
    if ((await E(() => window.__museum.state())).exp) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
    }
    const b = await E(() => window.__museum.state());
    const d = Math.hypot(a.player.x - b.player.x, a.player.z - b.player.z);
    const left = await E(() => ({ exp: document.querySelectorAll('.mk-exp').length, layer: document.querySelector('.mk-layer')?.childElementCount ?? -1 }));
    console.log(id.padEnd(22), 'open', mid.exp ?? '-', 'back', b.exp ?? 'null', 'moved', d.toFixed(3), 'dom', JSON.stringify(left));
  }
} else if (what === 'links') {
  const tries = [
    ['engine-four-stroke', '엔진의 작동 원리', 'lab/cycle'],
    ['driver-assist', '자율주행', 'lab/auto'],
    ['pony-to-ev', '테슬라 관으로', 'musk/tesla']
  ];
  for (const [id, text, want] of tries) {
    await load();
    await E((id) => {
      window.__museum.goto(id);
      window.__museum.open(id);
    }, id);
    await page.waitForTimeout(1800);
    const btn = page.locator('.mk-exp button', { hasText: text }).first();
    const n = await btn.count();
    if (!n) {
      console.log(id, 'no button', text);
      continue;
    }
    await btn.click();
    await page.waitForTimeout(3500);
    const h = await E(() => location.hash);
    console.log(id, 'button →', h, h.includes(want) ? 'OK' : 'NG');
    await page.screenshot({ path: `shots/chung/carver-link-${id}-${env}.png` });
  }
} else if (what === 'count') {
  const st = await E(() => ({ n: window.__carkit.stations.length, ids: window.__carkit.stations.map((s) => s.spec.id) }));
  console.log('stations', st.n, st.ids.join(','));
  const book = await E(() => document.querySelector('.mk-hud')?.innerText?.match(/\d+\s*\/\s*\d+/)?.[0] ?? document.body.innerText.match(/\d+\s*\/\s*1\d/)?.[0]);
  console.log('book', book);
  const i0 = await E(() => window.__museum.info());
  console.log('calls follow', i0.calls, 'tris', i0.triangles);
  const views = [
    ['all-high', [0, 34, 30], [0, 0, 0]],
    ['all-w', [-30, 5, 14], [10, 1, -6]],
    ['all-e', [30, 5, 14], [-10, 1, -6]],
    ['then', [-8, 3, 13], [-22, 1, -6]],
    ['line', [10, 4, 13], [8, 1, -5]],
    ['now', [22, 3, 14], [27, 1, -8]]
  ];
  for (const [n, p, t] of views) {
    await E(([p, t]) => {
      window.__museum.hud(false);
      window.__museum.view(p, t);
    }, [p, t]);
    await page.waitForTimeout(900);
    const i = await E(() => window.__museum.info());
    console.log('calls', n, i.calls, 'tris', i.triangles);
    if (n === 'all-high' || process.env.GROUPS) console.log('  groups', JSON.stringify(Object.entries(i.groups).sort((a, b) => b[1] - a[1]).slice(0, 12)));
    // 그림자 패스를 뺀 본 장면 호출 수(그림자 지도 그리기가 몇 번인지 가늠)
    const noSh = await E(() => {
      const k = window.__carkit;
      const r = k.renderer;
      const was = r.shadowMap.enabled;
      r.shadowMap.enabled = false;
      r.info.reset();
      r.render(k.scene, k.camera);
      const n = r.info.render.calls;
      r.shadowMap.enabled = was;
      return n;
    });
    console.log('  calls without shadow pass', noSh);
    await page.screenshot({ path: `shots/chung/carver-${n}-${env}.png` });
  }
} else if (what === 'crack') {
  await E(() => {
    window.__museum.goto('design-to-body');
    window.__museum.open('design-to-body');
  });
  await page.waitForTimeout(2000);
  for (const [how, force, name] of [
    ['한 번에 깊게', '알맞게', 'crack'],
    ['한 번에 깊게', '너무 세게', 'torn']
  ]) {
    await page.locator('.mk-exp button', { hasText: how }).first().click();
    await page.locator('.mk-exp button', { hasText: force }).first().click();
    await page.locator('.mk-exp button', { hasText: '누르기' }).first().click();
    await page.waitForTimeout(3000);
    await E(() => {
      window.__museum.hud(false);
      window.__museum.view([-12.2, 2.5, -11.7], [-12.2, 1.05, -12.65]);
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `shots/chung/carver-${name}-${env}.png` });
    await E(() => window.__museum.hud(true));
  }
} else if (what === 'walk') {
  // 들어선 자리에서 여러 방향으로 3초씩 걸어 본다(벽·전시물에 막히는지)
  const tests = [
    ['pony', -17, 6.0, Math.PI],
    ['press', -12.2, -8.5, Math.PI],
    ['repair', -24, -6, Math.PI * 0.8],
    ['eng', -5.9, -8.4, Math.PI],
    ['guide', -8.5, 8.4, -Math.PI / 2],
    ['nowev', 21, -11.4, Math.PI / 2],
    ['wallS', 0, 12, 0],
    ['wallW', -27, 0, -Math.PI / 2]
  ];
  for (const [n, x, z, yaw] of tests) {
    await E(([x, z, yaw]) => window.__museum.place(x, z, yaw), [x, z, yaw]);
    await page.waitForTimeout(400);
    await page.keyboard.down('w');
    await page.waitForTimeout(3000);
    await page.keyboard.up('w');
    await page.waitForTimeout(300);
    const s = await E(() => window.__museum.state());
    console.log('walk', n, 'from', x, z, '→', s.player.x.toFixed(2), s.player.z.toFixed(2));
    await page.screenshot({ path: `shots/chung/carver-walk-${n}-${env}.png` });
  }
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
