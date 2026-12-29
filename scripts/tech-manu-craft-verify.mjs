// 장인의 관(manu/craft) 검증 촬영(tech-trans-space-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-manu-craft-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>[@n](창 안 단추를 실제 마우스로) | seg:<글>(쉬움/보통) | res:<ok|bad|info>[=<초>](결과 줄 기다리기) | btn:<data-k>[=<초>](단추가 보일 때까지)
//        | text:<글>[=<초>](결과 줄에 그 글이 나올 때까지) | key:<글쇠> | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | fast:<배속>
//        | hold:<data-k>=<ms>(누르고 있기 — 단추 밖에서 뗀다) | thold:<data-k>=<ms>(손가락으로 누르고 있기, 390x844 에서만) | s:<data-k>=<값>(슬라이더를 실제 마우스로 그 자리까지 끌고, 남은 차이는 화살표 글쇠로) | quick:<ms,ms,…>(들어온 지 그만큼 뒤에 로비로 나가기를 되풀이)
//        | rep:<검사 이름>(window.__craft.dev.report 한 번) | move:<검사 이름>[=<ms>](두 번 읽어 달라진 만큼) | probe:<검사 이름>=<번>(여러 프레임의 가장 작은·큰 값)
//        | leak:<id 끝,id 끝|all>=<번>(창을 열고 닫기를 되풀이하며 모양·그림·프로그램 수를 잰다)
//        | sweep(걷는 자리 여덟 방향 + 위 시점의 그리기 호출) | entry:<id>(진입 때 가장 긴 프레임) | allopen | door:<to> | quiz | more | overlap | stations | state | body | eval:<식>
//        | say:<머리말>(결과 줄·할 일 표시·안내·반짝이는 단추를 한 줄로) | loomcheck(베틀의 틈·엮임을 줄마다 전수 대조)
//  HALL=craft(기본) | lobby | fire | machine, 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/manu-craft-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'craft';
const PRE = process.env.SHOT ?? 'manu-craft';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
// 다른 사람이 파일을 고쳐도 화면이 새로 고쳐지지 않게 바뀐 파일 알림을 끈다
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
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/manu' +(HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 200000 });
} catch (e) {
  console.log('LOAD FAIL', e.message.split('\n')[0], '\n' + errors.join('\n'));
  await page.screenshot({ path: `shots/tech/${PRE}-_loadfail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
}
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const statusText = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.mk-exp [role=status]')]
      .map((e) => e.textContent.trim())
      .filter(Boolean)
      .join(' / ')
  );
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/${PRE}-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 220));
};
let lastOpen = '';
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};
const report = (id) => page.evaluate((x) => JSON.parse(JSON.stringify(window.__craft.dev.report[x]?.() ?? null)), id);
const round = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      lastOpen = arg;
      if (await page.evaluate(() => !!document.querySelector('.mk-exp'))) {
        await page.keyboard.press('Escape');
        await wait(900);
      }
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 5000 : 2200);
    } else if (op === 'entry') {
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
      console.log('ENTRY', arg, '[가장 긴 프레임 ms, 그때]', JSON.stringify(r));
    } else if (op === 'sweep') {
      const r = await page.evaluate(async () => {
        const f = () => new Promise((q) => requestAnimationFrame(q));
        const out = [];
        for (const z of [-4.6, 0, 4.4])
          for (let x = -27; x <= 27; x += 6)
            for (let k = 0; k < 8; k++) {
              window.__museum.place(x, z, (k * Math.PI) / 4);
              await f();
              await f();
              await f();
              out.push([window.__museum.info()?.calls ?? 0, x, z, k * 45]);
            }
        return out.sort((a, b) => b[0] - a[0]).slice(0, 5);
      });
      console.log('SWEEP [호출, x, z, 방향]', JSON.stringify(r));
      for (const [p, t] of [
        [[0, 42, 0.01], [0, 0, 0]],
        [[0, 30, 26], [0, 0, 0]],
        [[-22, 5.4, 0], [25, 0, 0]],
        [[22, 5.4, 0], [-25, 0, 0]]
      ]) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(1200);
        console.log('  VIEW', JSON.stringify(p), await page.evaluate(() => window.__museum.info()?.calls));
      }
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'dump') {
      console.log(
        'DUMP',
        await page.evaluate((len) => {
          const ex = document.querySelector('.mk-exp');
          if (!ex) return 'no panel';
          const r = ex.getBoundingClientRect();
          const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.getAttribute('data-k') ?? ''} ${b.textContent.trim().slice(0, 24)}${b.disabled ? ' (x)' : ''}]`);
          return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}\n${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, len)}`;
        }, Number(arg) || 420)
      );
    } else if (op === 'exitbtn') {
      // 화면 왼쪽 위 「박물관 로비」 단추로 나가고, 남은 것이 없는지 본다
      await page.locator('#mode-home-btn').click();
      await wait(6000);
      console.log('EXIT', JSON.stringify(await page.evaluate(() => ({ url: location.hash, hall: window.__museum?.state().hall, ready: window.__museum?.state().ready, craft: '__craft' in window, info: window.__museum?.info() }))));
    } else if (op === 'loop') {
      // loop:foot,buk,badi=12@450 — 단추들을 차례로 N 번 되풀이해 누른다(누름 사이 ms)
      const [, ks, n, ms] = /^(.+)=(\d+)@(\d+)$/.exec(arg);
      for (let i = 0; i < Number(n); i++)
        for (const k of ks.split(',')) {
          await page.locator(`.mk-exp [data-k="${k}"]`).first().click({ timeout: 4000 });
          await wait(Number(ms));
        }
    } else if (op === 'say') {
      // 지금 보이는 결과 줄·할 일 표시·할 일 글·반짝이는 단추만 짧게
      console.log(
        `SAY ${arg}`,
        await page.evaluate(() => {
          const ex = document.querySelector('.mk-exp');
          if (!ex) return 'no panel';
          const seen = (e) => e.offsetParent && e.textContent.trim();
          const res = ex.querySelector('.crf-res');
          const todo = [...ex.querySelectorAll('.crf-list li')].map((e) => (e.classList.contains('on') ? '●' : '○')).join('');
          const tip = [...ex.querySelectorAll('.crf-tip')].filter(seen).map((e) => e.textContent.trim());
          const blink = [...ex.querySelectorAll('.crf-blink')].filter(seen).map((e) => e.getAttribute('data-k'));
          return `[${res?.className.replace('crf-res', '').trim() ?? ''}] ${res?.textContent ?? ''} | 할 일 ${todo} | 안내 ${tip.join(' / ')} | 반짝 ${blink}`;
        })
      );
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'place') {
      await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), arg.split(',').map(Number));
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
    } else if (op === 'rep') console.log('REP', arg, round(await report(arg))?.slice(0, 1200));
    else if (op === 'move') {
      const [id, ms] = arg.split('=');
      const flat = (o, p = '', out = {}) => {
        for (const [k, v] of Object.entries(o ?? {})) {
          if (typeof v === 'number') out[p + k] = v;
          else if (v && typeof v === 'object') flat(v, p + k + '.', out);
        }
        return out;
      };
      const A = flat(await report(id));
      await wait(Number(ms) || 700);
      const B = flat(await report(id));
      console.log('MOVE', id, Object.keys(B).map((k) => `${k} ${(A[k] ?? 0).toFixed(4)}→${B[k].toFixed(4)}`).join(' · '));
    } else if (op === 'probe') {
      const [id, n] = arg.split('=');
      const r = await page.evaluate(
        async ([x, k]) => {
          const max = {};
          const min = {};
          for (let q = 0; q < k; q++) {
            await new Promise((f) => requestAnimationFrame(f));
            for (const [a, b] of Object.entries(window.__craft.dev.report[x]?.() ?? {}))
              for (const v of Array.isArray(b) ? b : [b])
                if (typeof v === 'number') {
                  max[a] = Math.max(max[a] ?? -1e9, v);
                  min[a] = Math.min(min[a] ?? 1e9, v);
                }
          }
          return Object.fromEntries(Object.keys(max).map((a) => [a, [min[a], max[a]]]));
        },
        [id, Number(n) || 120]
      );
      console.log('PROBE', id, '[가장 작음, 가장 큼]', round(r));
    } else if (op === 'res' || op === 'btn') {
      const [key, sec] = arg.split('=');
      const q = op === 'res' ? `.mk-exp .crf-res.${key}` : `.mk-exp [data-k="${key}"]`;
      let hit = false;
      for (let k = 0; k < (Number(sec) || 20) * 5 && !hit; k++) {
        hit = await page.evaluate((x) => {
          const e = document.querySelector(x);
          return !!e?.textContent?.trim() && !!e.offsetParent;
        }, q);
        if (!hit) await wait(200);
      }
      console.log(`${op.toUpperCase()} ${hit ? '' : '안 나옴 '}${key}`, '|', await statusText());
    } else if (op === 'text') {
      // 결과 줄에 그 글이 나올 때까지(text:시범이 끝났어요=60)
      const [key, sec] = arg.split('=');
      let hit = false;
      for (let k = 0; k < (Number(sec) || 20) * 5 && !hit; k++) {
        hit = (await statusText()).includes(key);
        if (!hit) await wait(200);
      }
      console.log(`TEXT ${hit ? '' : '안 나옴 '}${key}`, '|', await statusText());
    } else if (op === 'more') {
      const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="more:"]')].map((e) => [e.getAttribute('data-k'), e.textContent.trim()]));
      const here = page.url();
      for (const [k, text] of keys) {
        const loc = page.locator(`.mk-exp [data-k="${k}"]`).first();
        await loc.scrollIntoViewIfNeeded();
        await loc.click();
        await wait(4000);
        const seen = await page.evaluate(() => (document.title + ' / ' + document.body.innerText).replace(/\s+/g, ' ').slice(0, 260));
        console.log('MORE', k, `「${text}」`, '→', await page.evaluate(() => location.hash), '|', seen);
        await page.goto(here, { waitUntil: 'load' });
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => window.__museum?.state().ready && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
        await wait(500);
        await page.evaluate((x) => window.__museum.goto(x), lastOpen);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), lastOpen);
        await wait(1800);
      }
    } else if (op === 'allopen') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1800);
        console.log('OPEN', id, JSON.stringify(await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal') }))));
        await page.keyboard.press('Escape');
        await wait(800);
      }
    } else if (op === 'leak') {
      const [list, n] = arg.split('=');
      const all = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      const ids = list === 'all' ? all : list.split(',').map((s) => all.find((x) => x.endsWith(s)) ?? s);
      for (let q = 0; q <= (Number(n) || 10); q++) {
        if (q)
          for (const id of ids) {
            await page.evaluate((x) => (window.__museum.goto(x), window.__museum.open(x)), id);
            await wait(260);
            await page.keyboard.press('Escape');
            await wait(260);
          }
        await wait(300);
        console.log(
          'LEAK',
          q,
          JSON.stringify(
            await page.evaluate(() => {
              const i = window.__museum.info();
              // 관이 가진 모양의 수(숨은 것까지) — 올라간 모양이 이 수를 넘어 계속 늘면 새는 것이다
              const own = new Set();
              window.__craft?.kit.root.traverse((o) => o.geometry && own.add(o.geometry));
              return { 관의모양: own.size, 모양: i.geometries, 그림: i.textures, 프로그램: i.programs, 문서마디: document.querySelectorAll('*').length, 힙: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
            })
          )
        );
      }
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window.__craft) window.__craft.dev.fast = v;
      }, Number(arg));
    } else if (op === 'hold') {
      const [t, ms] = arg.split('=');
      const loc = page.locator(`.mk-exp [data-k="${t}"]`).first();
      await loc.scrollIntoViewIfNeeded();
      const b = await loc.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await wait(Number(ms));
      await page.mouse.move(b.x + b.width / 2, b.y - 60);
      await page.mouse.up();
      await wait(200);
    } else if (op === 'thold') {
      // 손가락으로 누르고 있기(닿음 신호)
      const [t, ms] = arg.split('=');
      const loc = page.locator(`.mk-exp [data-k="${t}"]`).first();
      await loc.scrollIntoViewIfNeeded();
      const b = await loc.boundingBox();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await wait(Number(ms));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(300);
    } else if (op === 's') {
      const [n, v] = arg.split('=');
      const loc = page.locator(`.mk-exp input[data-k="${n}"]`).first();
      const at = () => loc.evaluate((e) => [Number(e.min), Number(e.max), Number(e.value), Number(e.step) || 1]);
      await loc.scrollIntoViewIfNeeded();
      await wait(200);
      const b = await loc.boundingBox();
      const [lo, hi, v0, step] = await at();
      // 손잡이 가운데는 양 끝에서 8px 안쪽을 오간다
      const x = (q) => b.x + 8 + ((q - lo) / (hi - lo)) * (b.width - 16);
      const y = b.y + b.height / 2;
      await page.mouse.move(x(v0), y);
      await page.mouse.down();
      await page.mouse.move(x(Number(v)), y, { steps: 6 });
      await page.mouse.up();
      for (let q = 0; q < 12; q++) {
        const d = Number(v) - (await at())[2];
        if (Math.abs(d) < step / 2) break;
        const was = (await at())[2];
        await page.keyboard.press(d > 0 ? 'ArrowRight' : 'ArrowLeft');
        if ((await at())[2] === was) break;
      }
      console.log('SLIDE', n, v0, '→', (await at())[2]);
      await wait(150);
    } else if (op === 'quick') {
      for (const ms of arg.split(',').map(Number)) {
        await page.evaluate(() => (location.hash = '#/tech/manu/craft'));
        await page.waitForFunction(() => window.__museum?.state().hall === 'craft' && window.__craft, null, { timeout: 60000 }).catch(() => console.log('QUICK 못 들어감'));
        await wait(ms);
        await page.evaluate(() => (location.hash = '#/tech/manu'));
        await page.waitForFunction(() => window.__museum?.state().hall === 'lobby', null, { timeout: 60000 }).catch(() => console.log('QUICK 못 나감'));
        await wait(1200);
        console.log('QUICK', ms, '오류', errors.length);
      }
    } else if (op === 'k') {
      const [t, n] = nth(arg);
      const q = `.mk-exp [data-k="${t}"]`;
      const at = () =>
        page.evaluate(
          ([qq, kk]) => {
            const e = document.querySelectorAll(qq)[kk];
            if (!e || !e.offsetParent) return null;
            e.scrollIntoView({ block: 'center' });
            const b = e.getBoundingClientRect();
            return [b.left + b.width / 2, b.top + b.height / 2];
          },
          [q, n]
        );
      if (!(await at())) throw new Error('없음 ' + arg);
      await wait(200);
      const p = await at();
      await page.mouse.click(p[0], p[1]);
      await wait(350);
    } else if (op === 'door') {
      await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        window.__museum.place(d.x, d.z, d.yaw);
      }, arg);
      await wait(900);
      await page.keyboard.press('e');
      await wait(4500);
      console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        // quiz:132134 처럼 적으면 그 번호를 차례로 누른다
        await opts.nth(arg ? Number(arg[q]) - 1 : q % 2 === 0 ? 0 : 3).click();
        await wait(400);
        const right = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent).findIndex((b) => b.classList.contains('is-right')) + 1);
        console.log(`  Q${q + 1} 정답 ${right}`);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'body') {
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600));
    } else if (op === 'overlap') {
      console.log(
        'OVER',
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
            return { panel: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 10) };
          })
        )
      );
    } else if (op === 'state') console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    else if (op === 'loomcheck') {
      // 베틀 하나를 따로 지어 날실 꼭짓점의 높이를 직접 읽는다: 틈 A/B 에서 어느 무리가 위인지, 북이 틈 안에 드는지, 다져진 줄마다 날실이 씨실의 맞는 쪽에 있는지
      const r = await page.evaluate(async () => {
        const T = await import('/src/tech/manu/halls/craft/common.ts');
        const { Loom, REST, lineY } = await import('/src/tech/manu/halls/craft/weave/loom.ts');
        const G = window.__craft.kit.root.constructor;
        const c = T.makeCtx({ root: new G(), bright: true });
        const l = new Loom(c, false);
        const at = (sheet, z) => {
          const p = sheet.mesh.geometry.attributes.position;
          const n = sheet.zs.length;
          let best = [1e9, 0];
          for (let i = 0; i < n; i++) if (Math.abs(sheet.zs[i] - z) < best[0]) best = [Math.abs(sheet.zs[i] - z), i];
          return (p.getY(best[1] * 4) + p.getY(best[1] * 4 + 2)) / 2;
        };
        const bad = [];
        let rowsSeen = 0;
        const sheds = {};
        for (const first of ['A', 'B'])
          for (let n = 0; n <= 12; n++) {
            const rows = Array.from({ length: n }, (_, i) => ((i % 2 === 0) === (first === 'A') ? 'A' : 'B'));
            for (const foot of [0, 1]) {
              l.set({ ...REST, foot, rows });
              const k = foot ? 'A' : 'B';
              const P = at(l.p, 0.07);
              const Q = at(l.q, 0.07);
              const i = l.info;
              (sheds[k] ??= []).push(P - Q);
              if (foot ? P <= Q : P >= Q) bad.push(['틈', first, n, k]);
              if (i.bukY + 0.0165 > i.bukGap[1] - 0.0042 || i.bukY - 0.0125 < i.bukGap[0] + 0.0042) bad.push(['북이 닿음', n, k]);
              // 짜인 줄: A 로 넣은 줄은 P 가 씨실 위, Q 가 아래(앞부분은 첫 줄의 반대로 이어진다)
              for (let j = -8; j < n; j++) {
                const z = 0.38 - (j + 0.5) * 0.012;
                const row = j < 0 ? (((-j) % 2 === 1) === (first === 'A') ? 'B' : 'A') : rows[j];
                if (j < 0 && !n) continue;
                rowsSeen++;
                const d = at(l.p, z) - at(l.q, z);
                if (row === 'A' ? d <= 0.004 : d >= -0.004) bad.push(['엮임', first, n, j, row, d]);
              }
              if (Math.sign(l.head.scale.x) !== (n && first === 'B' ? -1 : 1)) bad.push(['앞부분', first, n]);
            }
          }
        // 느슨하면 틈이 없나
        l.set({ ...REST, foot: 1, slack: 1 });
        const slack = l.info.gap;
        const mm = (a) => [Math.min(...a), Math.max(...a)];
        // 끌신을 당기면: 잉아대가 오르고, 용두머리가 돌고, 끌신은 짜는 사람 쪽(+z)으로
        const seq = [0, 0.25, 0.5, 0.75, 1].map((foot) => (l.set({ ...REST, foot }), [l.info.bar, l.info.angle, l.info.shoeZ, l.info.miss].map((v) => Math.round(v * 1e4) / 1e4)));
        return { 잘못: bad, 본줄: rowsSeen, 틈A: mm(sheds.A), 틈B: mm(sheds.B), 느슨할때: slack, '잉아대·각·끌신·손모자람': seq, y: lineY(0) };
      });
      console.log('LOOM', JSON.stringify(r));
    } else if (op === 'stations') console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    else if (op === 'eval') console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    else throw new Error('모르는 명령 ' + op);
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
