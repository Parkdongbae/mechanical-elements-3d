// 융합 기술 박물관 똑똑해진 공장·건물·농장의 관(smart) 검증 촬영(tech-fusion-blend-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-fusion-smart-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>[,<data-k>…](창 안 단추를 실제 마우스로 차례로) | hold:<data-k>=<ms>(누른 채 기다렸다 떼기) | ink:<data-k>=<글> | key:<글쇠> | close
//        | end:<이름>(결과 줄이 성공(ok)·실패(bad)로 끝날 때까지 기다려 찍는다) | say:<이름> | until:<글> | wait:<ms>
//        | shot:<이름> | dump | overlap(창 넘침) | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | door:<to> | quiz | allopen(전시대 모두 열고 닫기) | sweep(그리기 호출) | entry:<id>(진입 때 가장 긴 한 프레임)
//        | house(★ 상태 window.__smartHouse) | fast:<배속>(★ 시간) | state | stations | eval:<식>
//  HALL=smart(기본) | blend | lobby, MUSEUM=fusion(기본), SHOT=fus, PORT=5282
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/fus-<이름>-<크기>-<밝기>.png. 콘솔 오류와 경고를 끝에 모아 보인다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'smart';
const PRE = process.env.SHOT ?? 'fus';
const MUSEUM = process.env.MUSEUM ?? 'fusion';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
// 다른 작업자가 파일을 고쳐도 화면이 새로 뜨지 않게 개발 서버의 자동 새로고침을 끈다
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
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
});
await page.addInitScript(
  (t) => {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  },
  env === 'dark' ? 'dark' : 'bright'
);
const wait = (ms) => page.waitForTimeout(ms);
const tag = `${W}x${H}-${env}`;
await page.goto(BASE + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 200000 });
} catch (e) {
  console.log('LOAD FAIL', e.message.split('\n')[0], '\n' + errors.join('\n'));
  await page.screenshot({ path: `shots/tech/${PRE}-_loadfail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
}
await wait(800);

/** 지금 보이는 결과 줄(생각 고르기의 답글 포함) */
const status = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.mk-exp [role=status]')]
      .filter((e) => e.textContent.trim())
      .map((e) => ({ kind: ['ok', 'bad', 'info'].find((k) => e.classList.contains(k)) ?? '', text: e.textContent.trim() }))
  );
const line = (s) => s.map((q) => `[${q.kind}] ${q.text}`).join(' / ');
const shot = async (name) => {
  const calls = await page.evaluate(() => window.__museum.info()?.calls);
  const file = `shots/tech/${PRE}-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', calls, '|', line(await status()).slice(0, 200));
};
const press = async (k) => {
  const q = `.mk-exp [data-k="${k}"]`;
  const loc = page.locator(q).first();
  // 숨긴 단추도 없는 것으로 본다. ★ 의 ＋/－ 는 규칙이 놓인 줄에만 있다: 시범이 규칙을 채운 뒤 sw<번호>(빼기)를 누르면 규칙이 비어 up·dn 이 사라진다
  if (!(await loc.count()) || !(await loc.isVisible())) throw new Error('없음 ' + k);
  if (await loc.isDisabled()) throw new Error('눌리지 않음 ' + k);
  await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await wait(160);
  const b = await loc.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await wait(260);
};

try {
  for (const cmd of prog.split('|').map((q) => q.trim()).filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 6000 : 2200);
    } else if (op === 'k') for (const k of arg.split(',')) await press(k);
    else if (op === 'hold') {
      // 단추를 누른 채 기다렸다가 뗀다(시범이 도는 사이 단추가 바뀌어도 눌림이 먹는지)
      const [k, ms] = arg.split('=');
      const loc = page.locator(`.mk-exp [data-k="${k}"]`).first();
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(160);
      const b = await loc.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await wait(Number(ms));
      await page.mouse.up();
      await wait(260);
      console.log('HOLD', k, JSON.stringify(await page.evaluate((q) => {
        const e = document.querySelector(`.mk-exp [data-k="${q}"]`);
        return { text: e?.textContent, active: !!e?.matches(':active') };
      }, k)));
    } else if (op === 'ink') {
      const j = arg.indexOf('=');
      const t = page.locator(`.mk-exp textarea[data-k="${arg.slice(0, j)}"]`);
      await t.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(200);
      const b = await t.boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.keyboard.type(arg.slice(j + 1));
      await wait(200);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'end') {
      let s = [];
      for (let n = 0; n < 160; n++) {
        s = await status();
        if (s.some((q) => q.kind === 'ok' || q.kind === 'bad')) break;
        await wait(250);
      }
      console.log('END', arg, '=>', line(s));
    } else if (op === 'say') console.log('SAY', arg, '=>', line(await status()));
    else if (op === 'until') {
      for (let n = 0; n < 160; n++) {
        if (line(await status()).includes(arg)) break;
        await wait(250);
      }
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'dump') {
      console.log(
        'DUMP',
        await page.evaluate(() => {
          const ex = document.querySelector('.mk-exp');
          return ex ? ex.innerText.replace(/\s+/g, ' ').slice(0, 2400) : 'no panel';
        })
      );
    } else if (op === 'overlap') {
      console.log(
        'OVER',
        arg,
        JSON.stringify(
          await page.evaluate(() => {
            const ex = document.querySelector('.mk-exp');
            if (!ex) return null;
            const r = ex.getBoundingClientRect();
            const bad = [...ex.querySelectorAll('*')]
              .filter((e) => {
                const q = e.getBoundingClientRect();
                return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
              })
              .map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
            return { panel: [r.left, r.top, r.width, r.height].map(Math.round), scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 8) };
          })
        )
      );
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'place') {
      const [x, z, yaw] = arg.split(',').map(Number);
      await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), [x, z, yaw]);
      await wait(900);
    } else if (op === 'walk') {
      const [k, ms] = arg.split('=');
      await page.keyboard.down(k);
      await wait(Number(ms));
      await page.keyboard.up(k);
      await wait(500);
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    else if (op === 'door') {
      // 문 앞에 서서 E(문 지나기)
      await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        window.__museum.place(d.x, d.z, d.yaw);
      }, arg);
      await wait(900);
      await page.keyboard.press('e');
      await wait(5000);
      console.log('HALL', arg, JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('.mk-q-choices button');
        await opts.first().waitFor();
        // quiz:good 은 모두 맞히기, 그냥 quiz 는 첫째·넷째를 번갈아(틀린 갈래 확인)
        await opts.nth(arg === 'good' ? [1, 3, 3, 0, 2, 0][q] : q % 2 === 0 ? 0 : 3).click();
        await wait(400);
        console.log(`  Q${q + 1} 정답 ${await page.evaluate(() => [...document.querySelectorAll('.mk-q-choices button')].findIndex((b) => b.classList.contains('is-right')) + 1)}`);
        const next = page.locator('button.mk-btn-primary:visible');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'allopen') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(touch ? 4000 : 1800);
        const r = await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal'), over: document.documentElement.scrollWidth - innerWidth }));
        const file = `shots/tech/${PRE}-all-${id}-${tag}.png`;
        await page.screenshot({ path: file });
        console.log('OPEN', id, JSON.stringify(r));
        await page.keyboard.press('Escape');
        await wait(800);
      }
    } else if (op === 'sweep') {
      // 걷는 눈높이 자리마다 여덟 방향 그리기 호출(가장 큰 다섯) + 위 시점
      const r = await page.evaluate(async () => {
        const f = () => new Promise((q) => requestAnimationFrame(q));
        const out = [];
        for (const z of [-4.6, 0, 4.6])
          for (let x = -24; x <= 24; x += 4)
            for (let k = 0; k < 8; k++) {
              window.__museum.place(x, z, (k * Math.PI) / 4);
              await f();
              await f();
              await f();
              out.push([window.__museum.info()?.calls ?? 0, x, z, k * 45]);
            }
        return out.sort((a, b) => b[0] - a[0]).slice(0, 5);
      });
      console.log('SWEEP', tag, JSON.stringify(r));
      for (const [p, t] of [
        [[0, 42, 0.01], [0, 0, 0]],
        [[0, 30, 26], [0, 0, 0]],
        [[-25, 6, 0], [26, 0, 0]],
        [[25, 6, 0], [-26, 0, 0]]
      ]) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(1200);
        console.log('  VIEW', JSON.stringify(p), await page.evaluate(() => window.__museum.info()?.calls));
      }
    } else if (op === 'entry') {
      // 체험 진입 때 가장 긴 한 프레임(ms). info() 는 한 번 더 그리므로 재는 동안 부르지 않는다
      await page.evaluate((x) => window.__museum.goto(x), arg);
      await wait(4000);
      const r = await page.evaluate(
        (x) =>
          new Promise((ok) => {
            const f = [];
            const s = performance.now();
            let last = s;
            window.__museum.open(x);
            const sync = performance.now() - s;
            const tick = () => {
              const n = performance.now();
              f.push([Math.round(n - last), Math.round(n - s)]);
              last = n;
              if (n - s < 4000) requestAnimationFrame(tick);
              else ok({ sync: Math.round(sync), frames: f.length, top: f.sort((a, b) => b[0] - a[0]).slice(0, 5) });
            };
            requestAnimationFrame(tick);
          }),
        arg
      );
      console.log('ENTRY', arg, JSON.stringify(r));
    } else if (op === 'house') console.log('HOUSE', JSON.stringify(await page.evaluate(() => window.__smartHouse?.state())).slice(0, 700));
    else if (op === 'fast')
      await page.evaluate((v) => {
        if (window.__smartHouse) window.__smartHouse.fast = v;
      }, Number(arg));
    else if (op === 'state') console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 900));
    else if (op === 'stations') console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    else if (op === 'eval') console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    else throw new Error('모르는 명령 ' + op);
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
