// 반도체관 ★ 칩 만들기 체험 구역(fab/) 검증·촬영: node scripts/lee-chip-fab.mjs <할 일> [bright|dark]
//  room       방 안 구역 몇 시점 + 이 구역 그리기 호출(구역을 숨겼을 때와 차이)
//  menu       체험 첫 화면
//  demo       시범 보기 끝까지(걸음마다 촬영, 결과)
//  play       쉬움으로 직접(카드 여덟 장 순서대로) → 결과
//  normal     보통: 섞인 카드 + 노광 맞춤(맞춘 뒤 빛 쏘기) → 결과
//  fail       틀린 순서 일곱 까닭 + 그 밖의 순서 틀림 각각 → 「그 걸음 되돌리기」
//  exit       체험 → 나가기 → 방 화면·렌더러 상태가 그대로인지
//  dust       먼지 미니 과제: 둘러보기(등급 바꾸기·공기 흐름·떨어뜨리기) → 과제 성공 → 과제 실패
//  크기: SIZE=390x844 (기본 1280x800)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'room', ...args] = process.argv;
const [W, H] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const touch = W < 700;
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'bright';
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
mkdirSync('shots/lee', { recursive: true });
const errors = [];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({
    contentType: 'application/javascript',
    body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('type','text/css');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
  })
);
await page.addInitScript((t) => {
  try {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env);
await page.goto(BASE + '#/lee/chip', { waitUntil: 'domcontentloaded', timeout: 180000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'chip' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 180000 });
await page.waitForTimeout(2500);

const tag = `${W}x${H}-${env}`;
const shot = async (name) => {
  const f = `shots/lee/chip-fab-${name}-${tag}.png`;
  await page.screenshot({ path: f });
  console.log('shot', f);
};
const E = (fn, a) => page.evaluate(fn, a);
const fs = () => E(() => window.__fab?.state());
async function waitFor(get, cond, ms_) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms_) {
    const s = await get();
    if (s && cond(s)) return s;
    await page.waitForTimeout(100);
  }
  return get();
}
async function frames() {
  await E(() => window.__museum.frames(true));
  await page.waitForTimeout(2000);
  return E(() => window.__museum.frames(false));
}
async function openId(id, hook) {
  await E((i) => window.__museum.goto(i), id);
  await page.waitForTimeout(800);
  await E((i) => window.__museum.open(i), id);
  await page.waitForFunction((h) => !!window[h], hook, { timeout: 30000 });
  await page.waitForTimeout(2200);
}
const btn = (text) => page.locator('.mk-exp button', { hasText: text }).first();
const tapOrClick = async (loc) => {
  if (touch) await loc.tap();
  else await loc.click();
};
const waitIdle = () => waitFor(fs, (s) => s.mode !== 'anim', 30000);

if (what === 'room') {
  const info = await E(() => window.__museum.info());
  console.log('calls(전체, 들어선 자리)', info.calls);
  const views = {
    wide: [11, 6.4, 15.2, 11, 1.2, -3],
    south: [11.2, 3.2, 14.6, 11.2, 0.8, 5],
    bay: [13.6, 4.6, -3.2, 10.5, 1.6, -11],
    gate: [8.0, 2.2, 2.0, 10.0, 1.6, -5.5],
    stations: [11.5, 2.6, 5.4, 11.5, 0.9, 1.0],
    model: [14.7, 1.9, 11.4, 14.7, 0.9, 7.4],
    optic: [7.4, 2.4, 10.6, 7.4, 1.6, 6.8],
    scanner: [11.5, 2.4, -6.8, 11.5, 1.6, -11.6],
    top: [11, 7.4, 16, 11, 0, -2]
  };
  for (const [k, v] of Object.entries(views)) {
    await E((v) => {
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
      window.__museum.hud(false);
    }, v);
    await page.waitForTimeout(1200);
    if (k === 'top') {
      const all = (await E(() => window.__museum.info())).calls;
      // 이 구역만 숨기고 다시 세기(정적 묶음·전시대·움직이는 상자·빛)
      const hid = await E(() => {
        const kit = window.__chipkit;
        const ids = new Set(['chip-fab-process', 'chip-fab-dust']);
        const list = [];
        for (const o of kit.root.children) if (o.name === 'chip:fab') list.push(o);
        for (const h of kit.stations) if (ids.has(h.spec.id)) list.push(h.group);
        for (const o of list) o.visible = false;
        window.__fabHidden = list;
        return list.length;
      });
      await page.waitForTimeout(600);
      const without = (await E(() => window.__museum.info())).calls;
      await E(() => {
        for (const o of window.__fabHidden) o.visible = true;
      });
      console.log('top calls 전체', all, '구역 숨김', without, '구역 몫(정적+전시물, 받침·이름표 합친 것 제외)', all - without, 'hidden', hid);
    }
    if (k === 'wide') console.log('frames', JSON.stringify(await frames()), 'calls', (await E(() => window.__museum.info())).calls);
    await shot(`room-${k}`);
  }
  await E(() => window.__museum.release?.());
  await E(() => window.__museum.hud(true));
  await E(() => window.__museum.goto('chip-fab-process'));
  await page.waitForTimeout(1500);
  await shot('room-near-station');
} else if (what === 'menu') {
  await openId('chip-fab-process', '__fab');
  await shot('menu');
  console.log('frames', JSON.stringify(await frames()), 'state', JSON.stringify(await fs()));
} else if (what === 'demo') {
  await openId('chip-fab-process', '__fab');
  await tapOrClick(btn('시범 보기'));
  await page.waitForTimeout(600);
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 180000) {
    const s = await fs();
    if (!s) break;
    if (s.anim && s.anim.t > 1.6 && !seen.has(s.anim.step)) {
      seen.add(s.anim.step);
      await shot(`demo-${seen.size}-${s.anim.step}`);
      console.log('step', s.anim.step, 'calls', s.calls);
    }
    if (s.mode === 'result') break;
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1500);
  await shot('demo-result');
  console.log('end', JSON.stringify(await fs()));
  console.log('frames', JSON.stringify(await frames()));
} else if (what === 'play') {
  await openId('chip-fab-process', '__fab');
  await tapOrClick(btn('직접 해 보기'));
  await page.waitForTimeout(800);
  await shot('play-start');
  const names = ['막 입히기', '감광액 바르기', '노광', '현상', '식각', '감광액 벗기기', '이온 주입', '다시 쌓기'];
  for (const [i, n] of names.entries()) {
    await waitFor(fs, (s) => s.mode === 'pick', 30000);
    await tapOrClick(page.locator('.fb-cards button', { hasText: new RegExp(`^${i + 1}${n}$`) }).first());
    await page.waitForTimeout(1500);
    if (i === 2 || i === 4 || i === 6) await shot(`play-${i + 1}`);
    await waitIdle();
  }
  const s = await waitFor(fs, (s) => s.mode === 'result', 30000);
  await page.waitForTimeout(1200);
  await shot('play-result');
  console.log('end', JSON.stringify(s));
} else if (what === 'normal') {
  await openId('chip-fab-process', '__fab');
  await tapOrClick(page.locator('.mk-exp-seg button', { hasText: '보통' }));
  await tapOrClick(btn('직접 해 보기'));
  await page.waitForTimeout(800);
  await shot('normal-start');
  for (const st of ['film', 'coat', 'expose']) {
    await waitFor(fs, (s) => s.mode === 'pick', 30000);
    await E((st) => window.__fab.pick(st), st);
    await waitIdle();
  }
  await page.waitForTimeout(1500);
  await shot('normal-align-off');
  console.log('align', JSON.stringify(await fs()));
  await E(() => window.__fab.mask(0));
  await page.waitForTimeout(800);
  await shot('normal-align-on');
  await tapOrClick(btn('빛 쏘기'));
  await page.waitForTimeout(1600);
  await shot('normal-expose');
  for (const st of ['develop', 'etch', 'strip', 'implant', 'restack']) {
    await waitFor(fs, (s) => s.mode === 'pick', 30000);
    await E((st) => window.__fab.pick(st), st);
    await waitIdle();
  }
  const s = await waitFor(fs, (s) => s.mode === 'result', 30000);
  await page.waitForTimeout(1500);
  await shot('normal-result');
  console.log('end', JSON.stringify(s));
} else if (what === 'fail') {
  await openId('chip-fab-process', '__fab');
  const run = async (name, lv, pre, wrong, opts = {}) => {
    await E((lv) => window.__fab.start(lv, false), lv);
    await page.waitForTimeout(300);
    await E(() => window.__fab.speed(4));
    for (const st of pre) {
      await waitFor(fs, (s) => s.mode === 'pick' || s.mode === 'align', 30000);
      await E((st) => window.__fab.pick(st), st);
      if (st === 'expose' && lv === 1) {
        await waitFor(fs, (s) => s.mode === 'align', 5000);
        await E((v) => window.__fab.mask(v), opts.mask ?? 0);
        await E(() => window.__fab.shoot());
      }
      await waitIdle();
    }
    if (wrong) {
      await waitFor(fs, (s) => s.mode === 'pick', 30000);
      await E((st) => window.__fab.pick(st), wrong);
    }
    const s = await waitFor(fs, (s) => s.mode === 'fail' || s.mode === 'result', 40000);
    await E(() => window.__fab.speed(1));
    await page.waitForTimeout(900);
    console.log('fail', name, '→', s.mode, s.fail, 'placed', s.placed.join(','), 'bad', s.bad, 'doped', s.doped);
    await shot(`fail-${name}`);
  };
  await run('expose-no-resist', 0, ['film'], 'expose');
  await run('develop-no-expose', 0, ['film', 'coat'], 'develop');
  await run('etch-no-develop', 0, ['film', 'coat', 'expose'], 'etch');
  await run('etch-no-film', 0, [], 'etch');
  await run('restack-resist', 0, ['film', 'coat', 'expose', 'develop', 'etch'], 'restack');
  await run('implant-no-etch', 0, ['film', 'coat', 'expose', 'develop'], 'implant');
  await run('order-strip', 0, ['film', 'coat', 'expose'], 'strip');
  await run('misalign', 1, ['film', 'coat', 'expose'], null, { mask: 0.9 });
  // 되돌리기: 맞춤 틀림 → 그 걸음 되돌리기 → pick 으로(노광 앞)
  await tapOrClick(btn('그 걸음 되돌리기'));
  await page.waitForTimeout(800);
  console.log('after retry', JSON.stringify(await fs()));
  await shot('fail-retry');
} else if (what === 'exit') {
  const infoBefore = await E(() => window.__museum.info());
  const r0 = await E(() => {
    const k = window.__chipkit;
    return { clip: k.renderer.localClippingEnabled, exp: k.renderer.toneMappingExposure, shadow: k.renderer.shadowMap.enabled, near: k.camera.near, far: k.camera.far, fog: !!k.scene.fog, bg: k.scene.background?.getHexString?.() ?? String(k.scene.background), floors: k.floors.map((f) => f.strength) };
  });
  for (const [id, hook] of [
    ['chip-fab-process', '__fab'],
    ['chip-fab-dust', '__fabDust']
  ]) {
    await openId(id, hook);
    if (hook === '__fab') {
      await E(() => window.__fab.start(0, true));
      await page.waitForTimeout(3000);
    } else {
      await E(() => window.__fabDust.task(0));
      await page.waitForTimeout(2000);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(2000);
    const r1 = await E(() => {
      const k = window.__chipkit;
      return { clip: k.renderer.localClippingEnabled, exp: k.renderer.toneMappingExposure, shadow: k.renderer.shadowMap.enabled, near: k.camera.near, far: k.camera.far, fog: !!k.scene.fog, bg: k.scene.background?.getHexString?.() ?? String(k.scene.background), floors: k.floors.map((f) => f.strength) };
    });
    const left = await E(() => ({ fab: !!window.__fab, dust: !!window.__fabDust, hud: document.querySelectorAll('.fb-root,.fd-root').length, exp: document.querySelectorAll('.mk-exp').length, playVisible: window.__chipkit.root.children.filter((o) => (o.name === 'fab-play' || o.name === 'fab-dust') && o.visible).length }));
    console.log(id, 'renderer before', JSON.stringify(r0), 'after', JSON.stringify(r1), 'same', JSON.stringify(r0) === JSON.stringify(r1), 'left', JSON.stringify(left));
    await shot(`exit-${hook}`);
  }
  const infoAfter = await E(() => window.__museum.info());
  console.log('calls before', infoBefore.calls, 'after', infoAfter.calls);
} else if (what === 'dust') {
  const ds = () => E(() => window.__fabDust?.state());
  await openId('chip-fab-dust', '__fabDust');
  await page.waitForTimeout(1500);
  await shot('dust-look9');
  console.log('look', JSON.stringify(await ds()));
  await E(() => window.__fabDust.drop());
  await page.waitForTimeout(3500);
  await shot('dust-drop');
  await E(() => window.__fabDust.cls(3));
  await page.waitForTimeout(3000);
  await shot('dust-look5');
  await E(() => window.__fabDust.flow(true));
  await page.waitForTimeout(2500);
  await shot('dust-flow');
  console.log('look5 flow', JSON.stringify(await ds()));
  console.log('frames', JSON.stringify(await frames()));
  // 과제 성공: 바로 공기 흐름·방호복 켜기
  await E(() => window.__fabDust.task(0));
  await page.waitForTimeout(1500);
  await shot('dust-task-start');
  await tapOrClick(page.locator('.mk-exp button', { hasText: '공기 흐름' }).first());
  await page.waitForTimeout(400);
  console.log('buttons', JSON.stringify(await E(() => [...document.querySelectorAll('.mk-exp button')].map((b) => [b.textContent, b.className, b.getBoundingClientRect().y | 0]))), JSON.stringify(await ds()));
  await tapOrClick(page.locator('.mk-exp button', { hasText: '방호복' }).first());
  await E(() => window.__fabDust.speed(3));
  const w = await waitFor(ds, (s) => s.mode === 'done', 30000);
  await E(() => window.__fabDust.speed(1));
  await page.waitForTimeout(800);
  console.log('task win?', JSON.stringify(w));
  await shot('dust-task-end1');
  // 과제 실패: 아무것도 안 켜기(보통)
  await E(() => window.__fabDust.task(1));
  await E(() => window.__fabDust.speed(3));
  const l = await waitFor(ds, (s) => s.mode === 'done', 30000);
  await E(() => window.__fabDust.speed(1));
  await page.waitForTimeout(800);
  console.log('task lose?', JSON.stringify(l));
  await shot('dust-task-end2');
}

console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
