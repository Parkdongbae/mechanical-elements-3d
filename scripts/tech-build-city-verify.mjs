// 도시와 미래 건설의 관(build/city) 검증 촬영(tech-build-bridge-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-build-city-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>(창 안 단추를 실제 마우스로) | seg:<글>(쉬움/보통) | res:<ok|bad|info>[=<초>](결과 줄 기다리기) | say(결과 줄 글)
//        | key:<글쇠> | wait:<ms> | shot:<이름> | dump[:<글자 수>] | demo[:<초>] | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | fast:<배속>
//        | s:<data-k>=<값>(손잡이를 실제 마우스로 끌고, 남은 차이는 화살표 글쇠로) | quick:<ms,…>(들어온 지 그만큼 뒤에 로비로 나가기를 되풀이)
//        | rep:<검사 이름>(window.__city.dev.report 한 번) | dry(★ 판정 표) | leak:<id 끝,id 끝|all>=<번>(창을 열고 닫기를 되풀이하며 모양·그림·프로그램 수를 잰다)
//        | sweep(걷는 자리 여덟 방향 + 위 시점의 그리기 호출) | entry:<id>(진입 때 가장 긴 프레임) | allopen[:<이름>] | door:<to> | quiz:<번호 여섯> | more | overlap | stations | state | body | eval:<식>
//        | cut:<data-k>=<ms,ms…>(시범 도중 그 단추를 눌러 끼어들고 글·할 일을 본다) | brief[:<이름>](결과 줄·할 일·반짝임·잠김)
//  HALL=city(기본) | lobby | bridge, 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/build-city-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'city';
const PRE = process.env.SHOT ?? 'build-city';
const ROUTE = '#/tech/build';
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
page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 600)));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 600)}`);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + ROUTE + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 100000 });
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
/** 결과 줄 · 끝난 할 일 · 반짝이는 단추 · 잠긴 단추 */
const brief = () =>
  page.evaluate(() => {
    const ex = document.querySelector('.mk-exp');
    if (!ex) return '창 없음';
    const res = ex.querySelector('.cty-res');
    const on = [...ex.querySelectorAll('.cty-list li')];
    const btn = [...ex.querySelectorAll('[data-k]')].filter((b) => b.offsetParent);
    const name = (l) => l.map((b) => b.getAttribute('data-k')).join(',');
    return `${(res?.className ?? '').replace('cty-res', '').trim() || '-'} 「${res?.textContent.trim() ?? ''}」 할일 ${on.filter((l) => l.classList.contains('on')).length}/${on.length} 반짝 [${name(btn.filter((b) => b.classList.contains('cty-blink')))}] 잠김 [${name(btn.filter((b) => b.disabled))}] 켜짐 [${name(btn.filter((b) => b.getAttribute('aria-pressed') === 'true' || b.classList.contains('is-on')))}]`;
  });
let lastOpen = '';
const report = (id) => page.evaluate((x) => JSON.parse(JSON.stringify(window.__city.dev.report[x]?.() ?? null)), id);
const round = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
const full = (id) => (id.startsWith('city-') ? id : `city-${id}`);

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      lastOpen = full(arg);
      if (await page.evaluate(() => !!document.querySelector('.mk-exp'))) {
        await page.keyboard.press('Escape');
        await wait(900);
      }
      await page.evaluate((id) => window.__museum.goto(id), lastOpen);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), lastOpen);
      await wait(touch ? 4000 : 2200);
    } else if (op === 'entry') {
      await page.evaluate((x) => window.__museum.goto(x), full(arg));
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
        full(arg)
      );
      console.log('ENTRY', arg, '[가장 긴 프레임 ms, 그때]', JSON.stringify(r));
    } else if (op === 'sweep') {
      const r = await page.evaluate(async () => {
        const f = () => new Promise((q) => requestAnimationFrame(q));
        const out = [];
        for (const z of [-4.4, 0, 4.4])
          for (let x = -28; x <= 28; x += 5.6)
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
        [[0, 44, 0.01], [0, 0, 0]],
        [[0, 30, 26], [0, 0, 0]],
        [[-24, 5.4, 0], [27, 0, 0]],
        [[24, 5.4, 0], [-27, 0, 0]]
      ]) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(1200);
        console.log('  VIEW', JSON.stringify(p), await page.evaluate(() => window.__museum.info()?.calls));
      }
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), full(arg));
      await wait(1500);
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'demo') {
      // 시범을 눌러 「시범이 끝났어요」가 나올 때까지 본다(도중에 ok 줄이 뜨면 알린다)
      await page.locator('.mk-exp [data-k="demo"]').first().click();
      const t0 = Date.now();
      const seen = [];
      let end = false;
      while (!end && Date.now() - t0 < (Number(arg) || 45) * 1000) {
        const [cls, s] = await page.evaluate(() => [document.querySelector('.mk-exp .cty-res')?.className ?? '', document.querySelector('.mk-exp .cty-res')?.textContent.trim() ?? '']);
        if (s && seen.at(-1) !== s) seen.push(s);
        if (/\bok\b/.test(cls)) console.log('  시범 도중 ok 줄:', s);
        end = s.includes('시범이 끝났어요');
        await wait(150);
      }
      console.log(`DEMO ${lastOpen} ${end ? '끝' : '안 끝남'} ${((Date.now() - t0) / 1000).toFixed(1)}초 글 ${seen.length} | ${seen.at(-1)}`);
    } else if (op === 'cut') {
      // 시범을 누르고 그만큼 뒤에 단추를 0.12초 눌러(사람 손처럼) 끼어든다 — 멈춘 뒤의 글·할 일·반짝임과 2.5초 뒤에도 그대로인지
      const [key, list = '3000'] = arg.split('=');
      for (const ms of list.split(',').map(Number)) {
        await page.locator('.mk-exp [data-k="demo"]').first().click();
        await wait(ms);
        const at = () =>
          page.evaluate((k) => {
            const e = document.querySelector(`.mk-exp [data-k="${k}"]`);
            if (!e || !e.offsetParent) return null;
            e.scrollIntoView({ block: 'center' });
            const b = e.getBoundingClientRect();
            return [b.left + b.width / 2, b.top + b.height / 2];
          }, key);
        if (!(await at())) {
          console.log(`CUT ${lastOpen} ${key} ${ms}ms — 단추가 없음 |`, await brief());
          await page.locator('.mk-exp [data-k="reset"]').first().click();
          await wait(300);
          continue;
        }
        await wait(60);
        const p = await at();
        await page.mouse.move(p[0], p[1]);
        await page.mouse.down();
        await wait(120);
        await page.mouse.up();
        await wait(500);
        const a = await brief();
        await wait(2500);
        const b = await brief();
        console.log(`CUT ${lastOpen} ${key} ${ms}ms |`, a, a === b ? '| 그대로' : `| 2.5초 뒤 ${b}`);
        await page.locator('.mk-exp [data-k="reset"]').first().click();
        await wait(300);
      }
    } else if (op === 'brief') console.log('BRIEF', arg, await brief());
    else if (op === 'say') console.log('SAY', await page.evaluate(() => document.querySelector('.mk-exp .cty-res')?.className ?? '없음'), '|', await statusText());
    else if (op === 'dump') {
      console.log(
        'DUMP',
        await page.evaluate((len) => {
          const ex = document.querySelector('.mk-exp');
          if (!ex) return 'no panel';
          const r = ex.getBoundingClientRect();
          const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.getAttribute('data-k') ?? ''} ${b.textContent.trim().slice(0, 24)}${b.disabled ? ' (x)' : ''}${b.classList.contains('cty-blink') ? ' *' : ''}]`);
          return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}\n${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, len)}`;
        }, Number(arg) || 420)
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
      await page.evaluate(() => window.__museum.view([0, 44, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'rep') console.log('REP', arg, round(await report(full(arg)))?.slice(0, 1200));
    else if (op === 'dry') {
      for (const [k, v] of Object.entries((await report('city-quake-game:dry')) ?? {})) console.log('DRY', k, round(v));
    } else if (op === 'res') {
      const [key, sec] = arg.split('=');
      let hit = false;
      for (let k = 0; k < (Number(sec) || 20) * 5 && !hit; k++) {
        hit = await page.evaluate((x) => {
          const e = document.querySelector(x);
          return !!e?.textContent?.trim() && !!e.offsetParent;
        }, `.mk-exp .cty-res.${key}`);
        if (!hit) await wait(200);
      }
      console.log(`RES ${hit ? '' : '안 나옴 '}${key}`, '|', await statusText());
    } else if (op === 'more') {
      const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="more:"]')].map((e) => [e.getAttribute('data-k'), e.textContent.trim()]));
      const here = page.url();
      for (const [k, text] of keys) {
        const loc = page.locator(`.mk-exp [data-k="${k}"]`).first();
        await loc.scrollIntoViewIfNeeded();
        await loc.click();
        await wait(4000);
        const seen = await page.evaluate(() => (document.title + ' / ' + document.body.innerText).replace(/\s+/g, ' ').slice(0, 160));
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
        if (arg) await shot(`${arg}-${id.replace('city-', '')}`);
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
              window.__city?.kit.root.traverse((o) => o.geometry && own.add(o.geometry));
              return { 관의모양: own.size, 모양: i.geometries, 그림: i.textures, 프로그램: i.programs, 문서마디: document.querySelectorAll('*').length, 힙: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
            })
          )
        );
      }
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window.__city) window.__city.dev.fast = v;
      }, Number(arg));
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
        await page.evaluate((r) => (location.hash = `${r}/city`), ROUTE);
        await page.waitForFunction(() => window.__museum?.state().hall === 'city' && window.__city, null, { timeout: 60000 }).catch(() => console.log('QUICK 못 들어감'));
        await wait(ms);
        await page.evaluate((r) => (location.hash = r), ROUTE);
        await page.waitForFunction(() => window.__museum?.state().hall === 'lobby', null, { timeout: 60000 }).catch(() => console.log('QUICK 못 나감'));
        await wait(1200);
        console.log('QUICK', ms, '오류', errors.length, '남은 창 표시', await page.evaluate(() => typeof window.__city));
      }
    } else if (op === 'k') {
      const q = `.mk-exp [data-k="${arg}"]`;
      const at = () =>
        page.evaluate((qq) => {
          const e = document.querySelector(qq);
          if (!e || !e.offsetParent) return null;
          e.scrollIntoView({ block: 'center' });
          const b = e.getBoundingClientRect();
          return [b.left + b.width / 2, b.top + b.height / 2];
        }, q);
      if (!(await at())) throw new Error('없음 ' + arg);
      await wait(200);
      const p = await at();
      await page.mouse.click(p[0], p[1]);
      await wait(300);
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
        // quiz:241331 처럼 적으면 그 번호를 차례로 누른다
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
