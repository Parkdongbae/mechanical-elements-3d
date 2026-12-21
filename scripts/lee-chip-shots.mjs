// 반도체관 촬영·검증(주인용): node scripts/lee-chip-shots.mjs [밝기] [크기] 단계…
//  밝기: bright | dark (기본 bright)   크기: 1280x800(기본) | 390x844 …
//  단계(차례대로):
//    cam:x,y,z,tx,ty,tz   카메라 고정(HUD 숨김)          free           카메라 풀기
//    ceil:off|on          천장 등·구역 표지 숨기기/보이기 (위에서 내려다볼 때)
//    goto:id              전시대 앞으로                     open:id        체험 열기       close   체험 닫기(Esc)
//    btn:글자             조작 칸에서 글자가 든 단추 누르기   seg:n          n번째 선택 단추
//    slider:n:값          n번째 손잡이 값                    click:x,y      화면 좌표 누르기
//    quiz:id              퀴즈 전시대 열고 끝까지 풀기(첫 문제는 일부러 틀림)
//    wait:ms   shot:이름   measure   state   text(조작 칸 글 출력)
// 그림은 shots/lee/chip-<이름>-<크기>-<밝기>.png. 콘솔 오류는 끝에 모아 출력.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

let args = process.argv.slice(2);
let env = 'bright';
let size = '1280x800';
if (args[0] === 'bright' || args[0] === 'dark') env = args.shift();
if (/^\d+x\d+$/.test(args[0] ?? '')) size = args.shift();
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
    s.quality = t.quality;
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t.env);
  } catch {}
}, { quality: process.env.QUALITY ?? 'high', env });
await page.goto(BASE + '#/lee/chip', { waitUntil: 'load', timeout: 150000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'chip' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 150000 });
await page.waitForTimeout(800);

const tag = `${W}x${H}-${env}`;
for (const step of args) {
  const [cmd, ...rest] = step.split(':');
  const arg = rest.join(':');
  if (cmd === 'cam') {
    const v = arg.split(',').map(Number);
    await page.evaluate((v) => {
      window.__museum.hud(false);
      window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
    }, v);
    await page.waitForTimeout(600);
  } else if (cmd === 'free') {
    await page.evaluate(() => {
      window.__museum.release();
      window.__museum.hud(true);
    });
  } else if (cmd === 'ceil') {
    await page.evaluate((on) => {
      const k = window.__chipkit;
      k?.root.traverse((o) => {
        if (o.name === 'chip:ceiling' || o.name === 'chip:zoneSigns') o.visible = on;
      });
    }, arg !== 'off');
  } else if (cmd === 'goto') {
    await page.evaluate((id) => window.__museum.goto(id), arg);
    await page.waitForTimeout(900);
  } else if (cmd === 'open') {
    await page.evaluate((id) => window.__museum.open(id), arg);
    await page.waitForTimeout(2200);
  } else if (cmd === 'close') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
  } else if (cmd === 'btn') {
    const ok = await page.evaluate((t) => {
      const b = [...document.querySelectorAll('.mk-exp button')].find((e) => e.textContent.includes(t));
      b?.click();
      return !!b;
    }, arg);
    if (!ok) console.log('단추 없음', arg);
    await page.waitForTimeout(400);
  } else if (cmd === 'seg') {
    await page.evaluate((n) => [...document.querySelectorAll('.mk-exp .mk-exp-seg button')][n]?.click(), Number(arg));
    await page.waitForTimeout(400);
  } else if (cmd === 'slider') {
    const [n, v] = arg.split(':').map(Number);
    await page.evaluate(([n, v]) => {
      const el = [...document.querySelectorAll('.mk-exp input[type=range]')][n];
      if (!el) return;
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, [n, v]);
    await page.waitForTimeout(400);
  } else if (cmd === 'click') {
    const [x, y] = arg.split(',').map(Number);
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
  } else if (cmd === 'quiz') {
    await page.evaluate((id) => window.__museum.open(id), arg);
    await page.waitForTimeout(1200);
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const has = await page.$('.mk-q-choices button');
      if (!has) break;
      // 첫 문제는 틀린 보기, 나머지는 정답(정답은 data 의 answer 를 모르므로 틀리면 풀이가 정답을 보여 줌)
      const btns = await page.$$('.mk-q-choices button');
      await btns[i === 0 ? btns.length - 1 : 0].click();
      await page.waitForTimeout(300);
      n++;
      const nx = await page.$('.mk-q-explain .mk-btn');
      if (i === 0) await shot('quiz-wrong');
      await nx?.click();
      await page.waitForTimeout(300);
    }
    console.log('퀴즈 문제 수', n);
    await shot('quiz-result');
    await page.evaluate(() => document.querySelector('.mk-q-actions [data-act=ok]')?.click());
    await page.waitForTimeout(600);
  } else if (cmd === 'quizall') {
    // 모두 맞히는 길: data.ts 의 정답 번호로 끝까지 풀고, 배지가 저장되는지 본다
    const answers = await page.evaluate(async () => (await import('/src/lee/halls/chip/data.ts')).TEXT.quiz.items.map((q) => q.answer));
    await page.evaluate((id) => window.__museum.open(id), arg);
    await page.waitForTimeout(1200);
    for (const a of answers) {
      const btns = await page.$$('.mk-q-choices button');
      if (!btns.length) break;
      await btns[a].click();
      await page.waitForTimeout(300);
      await (await page.$('.mk-q-explain .mk-btn'))?.click();
      await page.waitForTimeout(300);
    }
    await shot('quiz-all');
    await page.evaluate(() => document.querySelector('.mk-q-actions [data-act=ok]')?.click());
    await page.waitForTimeout(600);
    console.log('퀴즈 정답', JSON.stringify(answers), '저장', await page.evaluate(() => localStorage.getItem('lee-progress-v1')));
  } else if (cmd === 'wait') {
    await page.waitForTimeout(Number(arg));
  } else if (cmd === 'shot') {
    await shot(arg);
  } else if (cmd === 'measure') {
    await page.evaluate(() => window.__museum.frames(true));
    await page.waitForTimeout(2000);
    const f = await page.evaluate(() => window.__museum.frames(false));
    const i = await page.evaluate(() => window.__museum.info());
    console.log('frames', JSON.stringify(f), 'calls', i?.calls, 'tris', i?.triangles, 'geo', i?.geometries, 'tex', i?.textures);
  } else if (cmd === 'state') {
    console.log('state', JSON.stringify(await page.evaluate(() => window.__museum.state())));
  } else if (cmd === 'text') {
    console.log('panel', await page.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '(없음)'));
  } else console.log('모르는 단계', step);
}

async function shot(name) {
  const file = `shots/lee/chip-${name}-${tag}.png`;
  // GPU 가 바쁠 때(다른 촬영과 겹칠 때) 촬영이 늦어질 수 있어 두 번 더 해 본다
  for (let i = 0; ; i++) {
    try {
      await page.screenshot({ path: file, timeout: 90000 });
      break;
    } catch (e) {
      if (i >= 2) throw e;
      await page.waitForTimeout(2000);
    }
  }
  console.log('shot', file);
}

console.log(errors.length ? '콘솔 오류:\n' + errors.join('\n') : '콘솔 오류 없음');
await browser.close();
