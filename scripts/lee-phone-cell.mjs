// 휴대전화관 ★ 「전화가 이어지는 길」 구역 촬영·검증: node scripts/lee-phone-cell.mjs [할 일] [크기] [밝기]
//  할 일: room(구역 전경·전시대 앞) | hex(셀 모양 비교 네 가지) | exp(체험: 시범 → 직접 성공 → 실패 여섯 가지 → 나가기) | phone(390×844 터치) | all
//  크기: 1280x800(기본) | 390x844   밝기: bright(기본) | dark
// 그림은 shots/lee/phone-cell-*.png. 그리기 호출 수(__museum.info().calls)와 콘솔 오류를 함께 적는다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const what = process.argv[2] ?? 'all';
const size = process.argv[3] ?? '1280x800';
const env = process.argv[4] ?? 'bright';
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
mkdirSync('shots/lee', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const tag = `${W}x${H}-${env}`;

async function open(w = W, h = H, theme = env) {
  const touch = w < 700;
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` })
  );
  page.on('pageerror', (e) => errors.push(`${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript((t) => {
    try {
      localStorage.setItem('musk-theme-v1', t);
    } catch {}
  }, theme === 'dark' ? 'dark' : 'bright');
  await page.goto(BASE + '#/lee/phone', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'phone' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
  await page.waitForTimeout(900);
  return page;
}
const shot = async (p, name) => {
  const f = `shots/lee/phone-cell-${name}-${tag}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const calls = async (p, label) => {
  await p.waitForTimeout(400);
  const i = await p.evaluate(() => window.__museum.info());
  console.log('calls', label, i?.calls, 'tris', i?.triangles);
  return i?.calls;
};
const cs = (p) => p.evaluate(() => window.__cell?.state());
const waitCell = async (p, fn, arg, ms = 60000) => p.waitForFunction(fn, arg, { timeout: ms }).catch(async () => console.log('WAIT FAIL', JSON.stringify(await cs(p))));

async function room(p) {
  await p.evaluate(() => window.__museum.hud(false));
  await p.evaluate(() => window.__museum.view([9, 9.5, 10.5], [9, 1.0, -4]));
  await calls(p, 'zone wide');
  await shot(p, 'room-wide');
  await p.evaluate(() => window.__museum.view([9, 22, -2.5], [9, 0, -3]));
  await calls(p, 'zone top');
  await shot(p, 'room-top');
  await p.evaluate(() => window.__museum.view([9.5, 3.4, -4.5], [12.4, 3.2, -11.4]));
  await shot(p, 'room-tower');
  await p.evaluate(() => window.__museum.view([7, 2.2, -10.5], [7, 2.4, -15]));
  await shot(p, 'room-wall');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
  for (const id of ['phone-cell-hex', 'phone-handover']) {
    await p.evaluate((i) => window.__museum.goto(i), id);
    await p.waitForTimeout(1200);
    await shot(p, `near-${id}`);
  }
  // 관 전체 위 시점 그리기 호출
  await p.evaluate(() => window.__museum.hud(false));
  await p.evaluate(() => window.__museum.view([0, 30, 0.01], [0, 0, 0]));
  await calls(p, 'hall top');
  await p.evaluate(() => window.__museum.release());
  await p.evaluate(() => window.__museum.hud(true));
}

async function hex(p) {
  await p.evaluate(() => window.__museum.goto('phone-cell-hex'));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__museum.open('phone-cell-hex'));
  await p.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) {
    await p.click(`.mk-exp .mk-exp-seg button >> nth=${i}`);
    await p.waitForTimeout(700);
    const card = await p.evaluate(() => document.querySelector('.mk-exp-card')?.textContent);
    console.log('hex', i, card);
    await shot(p, `hex-${i}`);
  }
  await p.click('.mk-exp .mk-exp-seg button >> nth=0');
  await p.waitForTimeout(500);
  for (const v of ['0', '100']) {
    await p.locator('.mk-exp input[type=range]').fill(v);
    await p.waitForTimeout(500);
    console.log('circle', v, await p.evaluate(() => document.querySelector('.mk-exp-card')?.textContent));
    await shot(p, `hex-circle-${v}`);
  }
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1000);
}

async function openExp(p) {
  await p.evaluate(() => window.__museum.goto('phone-handover'));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__museum.open('phone-handover'));
  await p.waitForFunction(() => !!window.__cell, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
}

async function exp(p) {
  await openExp(p);
  await calls(p, 'exp start');
  await shot(p, 'exp-0-start');
  // 시범 보기(쉬움) — 끝까지
  await p.click('.mk-exp .pc-demo-btn');
  await p.waitForTimeout(2600);
  await shot(p, 'exp-demo-place');
  await waitCell(p, () => window.__cell.state().step === 1, null, 40000);
  await p.waitForTimeout(3000);
  await calls(p, 'exp walk');
  await shot(p, 'exp-demo-walk');
  await waitCell(p, () => window.__cell.state().walkDone && window.__cell.state().run, null, 60000);
  await p.waitForTimeout(2500);
  await shot(p, 'exp-demo-drive');
  await waitCell(p, () => window.__cell.state().step === 2, null, 60000);
  await p.waitForTimeout(3500);
  await shot(p, 'exp-demo-small');
  await waitCell(p, () => window.__cell.state().step === 3, null, 60000);
  await p.waitForTimeout(800);
  console.log('demo done', JSON.stringify(await cs(p)));
  await calls(p, 'exp result');
  await shot(p, 'exp-demo-result');

  // 직접 하기(보통): 실패 ① 틈
  await p.evaluate(() => window.__cell.level('normal'));
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    window.__cell.place(-120, -60);
    window.__cell.place(-20, 40);
    window.__cell.check();
  });
  await p.waitForTimeout(900);
  console.log('fail gap', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-gap');
  await p.evaluate(() => window.__cell.retry());
  // 실패 ② 맞닿기만: 두 셀 사이가 정확히 두 반지름(보통 R=64)
  await p.evaluate(() => {
    window.__cell.clear();
    for (const [x, z] of [[-157, -81], [-68, -81], [20, -81], [-133, -44], [-24, -4], [65, -4], [-157, 73], [-68, 73], [20, 73]]) window.__cell.place(x, z);
    window.__cell.check();
  });
  await p.waitForTimeout(900);
  console.log('fail touch', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-touch');
  await p.evaluate(() => window.__cell.retry());
  // 실패 ③ 너무 가까움: 시범 자리 + 바로 옆 하나
  await p.evaluate(() => {
    window.__cell.clear();
    window.__cell.placeDemo();
    window.__cell.place(-24, 20);
    window.__cell.check();
  });
  await p.waitForTimeout(900);
  console.log('fail close', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-close');
  await p.evaluate(() => window.__cell.retry());
  // 화면 누르기로 놓기·빼기(Raycast) 시험
  await p.evaluate(() => {
    window.__cell.clear();
  });
  const tp = await p.evaluate(() => window.__cell.tapAt(-60, 20));
  await p.waitForTimeout(300);
  console.log('tap place', JSON.stringify(tp), JSON.stringify((await cs(p)).towers));
  if (tp) {
    await p.mouse.click(tp.x, tp.y);
    await p.waitForTimeout(300);
    console.log('mouse click removes', JSON.stringify((await cs(p)).towers));
    await p.mouse.click(tp.x, tp.y);
    await p.waitForTimeout(300);
    console.log('mouse click places', JSON.stringify((await cs(p)).towers));
  }
  // 성공: 시범 자리로 덮고 확인 단추
  await p.evaluate(() => {
    window.__cell.clear();
    window.__cell.placeDemo();
  });
  await p.waitForTimeout(500);
  await shot(p, 'exp-1-covered');
  await p.click('.mk-exp button.mk-btn-primary');
  await p.waitForTimeout(900);
  console.log('after check', JSON.stringify(await cs(p)));
  // ② 직접 넘기기 — 아무것도 안 누르면 늦어서 끊김
  await p.evaluate(() => window.__cell.mode('manual'));
  await p.click('.mk-exp button.mk-btn-primary');
  await waitCell(p, () => window.__cell.state().dialog, null, 60000);
  console.log('fail late', (await cs(p)).dialogTitle, JSON.stringify((await cs(p)).run));
  await shot(p, 'exp-fail-late');
  await p.evaluate(() => window.__cell.retry());
  // 직접: 일찍 세 번 누름 → 왔다 갔다
  await p.evaluate(() => window.__cell.run('walk'));
  await p.waitForTimeout(600);
  for (let i = 0; i < 3; i++) {
    await p.click('.pc-press');
    await p.waitForTimeout(900);
  }
  await waitCell(p, () => window.__cell.state().dialog, null, 20000);
  console.log('fail early', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-early');
  await p.evaluate(() => window.__cell.retry());
  // 직접: 막대가 엇갈리면 누름(사람처럼) — 걷는 사람 성공
  await p.evaluate(() => window.__cell.run('walk'));
  let pressedAt = 0;
  let shotMid = false;
  for (let k = 0; k < 400; k++) {
    const s = await cs(p);
    if (!s.run || s.run.end || s.dialog) break;
    if (s.run.otherS > s.run.servS + 0.06 && Date.now() - pressedAt > 1500) {
      if (!shotMid) {
        await shot(p, 'exp-2-cross');
        shotMid = true;
      }
      await p.keyboard.press('Space');
      pressedAt = Date.now();
    }
    await p.waitForTimeout(80);
  }
  console.log('manual walk', JSON.stringify(await cs(p)));
  await shot(p, 'exp-2-walk-ok');
  // 자동 넘기기 기준 높게 → 늦음, 낮게 → 왔다 갔다, 알맞게 → 차 성공
  await p.evaluate(() => window.__cell.mode('auto', 0.6));
  await p.evaluate(() => window.__cell.run('walk'));
  await waitCell(p, () => window.__cell.state().dialog || window.__cell.state().run?.end === 'ok' || !window.__cell.state().run, null, 60000);
  console.log('auto 0.6', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-late-auto');
  await p.evaluate(() => window.__cell.retry());
  await p.evaluate(() => window.__cell.mode('auto', 0));
  await p.evaluate(() => window.__cell.run('walk'));
  await waitCell(p, () => window.__cell.state().dialog || !window.__cell.state().run, null, 60000);
  console.log('auto 0', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-early-auto');
  await p.evaluate(() => window.__cell.retry());
  await p.evaluate(() => window.__cell.mode('auto', 0.15));
  await p.evaluate(() => window.__cell.run('drive'));
  await p.waitForTimeout(4000);
  await shot(p, 'exp-2-drive');
  await waitCell(p, () => window.__cell.state().step === 2 || window.__cell.state().dialog, null, 60000);
  console.log('drive', JSON.stringify(await cs(p)));
  // ③ 산 그늘 비워 두고 차 출발 → 그늘에서 끊김
  await shot(p, 'exp-3-shadow');
  await p.click('.mk-exp button.mk-btn-primary');
  await waitCell(p, () => window.__cell.state().dialog, null, 60000);
  console.log('fail shadow', (await cs(p)).dialogTitle);
  await shot(p, 'exp-fail-shadow');
  await p.evaluate(() => window.__cell.retry());
  await p.evaluate(() => window.__cell.placeDemo());
  await p.waitForTimeout(600);
  await shot(p, 'exp-3-filled');
  await p.click('.mk-exp button.mk-btn-primary');
  await waitCell(p, () => window.__cell.state().step === 3 || window.__cell.state().dialog, null, 60000);
  console.log('hill', JSON.stringify(await cs(p)));
  await shot(p, 'exp-4-result');
  // 나가기(결과 창 단추)
  await p.click('.pc-box .pc-row button >> nth=1');
  await p.waitForTimeout(1600);
  const st = await p.evaluate(() => ({ ...window.__museum.state(), cell: typeof window.__cell, layer: document.querySelector('.mk-layer')?.children.length }));
  console.log('after exit', JSON.stringify(st));
  await calls(p, 'room after exit');
  await shot(p, 'exp-exit-room');
}

async function phone() {
  const p = await open(390, 844);
  await openExp(p);
  await shot(p, 'phone-start');
  // 손가락 누르기로 기지국 놓기
  const tp = await p.evaluate(() => {
    const c = window.__cell;
    const pts = [[-100, -40], [-20, 30]];
    return pts.map(([x, z]) => {
      const r = c.tapAt(x, z);
      return r;
    });
  });
  console.log('phone tapAt', JSON.stringify(tp), JSON.stringify((await cs(p)).towers));
  await p.evaluate(() => window.__cell.clear());
  const scr = await p.evaluate(() => {
    const v = window.__museum;
    void v;
    return null;
  });
  void scr;
  // 실제 터치(화면 위쪽 지도)
  await p.touchscreen.tap(195, 260);
  await p.waitForTimeout(500);
  console.log('phone touch place', JSON.stringify((await cs(p)).towers));
  await shot(p, 'phone-placed');
  await p.evaluate(() => {
    window.__cell.clear();
    window.__cell.placeDemo();
    window.__cell.check();
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__cell.mode('manual'));
  await p.evaluate(() => window.__cell.run('walk'));
  await p.waitForTimeout(2500);
  await shot(p, 'phone-walk');
  const btn = await p.evaluate(() => {
    const b = document.querySelector('.pc-press');
    const r = b?.getBoundingClientRect();
    return r && getComputedStyle(b).display !== 'none' ? [r.x + r.width / 2, r.y + r.height / 2] : null;
  });
  console.log('press button at', JSON.stringify(btn));
  if (btn) {
    await p.touchscreen.tap(btn[0], btn[1]);
    await p.waitForTimeout(400);
    console.log('after tap press', JSON.stringify((await cs(p)).run));
  }
  await p.evaluate(() => window.__cell.retry());
  await p.evaluate(() => window.__cell.check && window.__cell.state());
  await p.evaluate(() => {
    window.__cell.place(-120, -60);
  });
  await p.evaluate(() => window.__cell.step(0));
  await p.evaluate(() => {
    window.__cell.clear();
    window.__cell.place(-120, -60);
    window.__cell.check();
  });
  await p.waitForTimeout(800);
  await shot(p, 'phone-fail');
  const retry = await p.evaluate(() => {
    const b = document.querySelector('.pc-box .pc-row button');
    const r = b?.getBoundingClientRect();
    return r ? [r.x + r.width / 2, r.y + r.height / 2] : null;
  });
  if (retry) await p.touchscreen.tap(retry[0], retry[1]);
  await p.waitForTimeout(500);
  console.log('phone retry closes', !(await cs(p)).dialog);
  // 돌아가기
  await p.click('.mk-exp-close');
  await p.waitForTimeout(1500);
  console.log('phone exit', JSON.stringify((await p.evaluate(() => window.__museum.state())).exp));
  await shot(p, 'phone-exit');
  // 셀 모양 비교(폰)
  await p.evaluate(() => window.__museum.goto('phone-cell-hex'));
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__museum.open('phone-cell-hex'));
  await p.waitForTimeout(1600);
  await p.tap('.mk-exp .mk-exp-seg button >> nth=1');
  await p.waitForTimeout(600);
  await shot(p, 'phone-hex');
  await p.close();
}

if (what === 'room' || what === 'all') {
  const p = await open();
  await room(p);
  await p.close();
}
if (what === 'hex' || what === 'all') {
  const p = await open();
  await hex(p);
  await p.close();
}
if (what === 'exp' || what === 'all') {
  const p = await open();
  await exp(p);
  await p.close();
}
if (what === 'phone' || what === 'all') await phone();

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
