// 회로 작업대의 관(bench) 검증 촬영(tech-elec-semi-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-elec-bench-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  이 관에만 있는 명령: tap:<단자>(★ 의 둥근 단자를 누름) | wire:<단자>><단자>(끌어서 잇기) | hole:<칸>.<줄>(브레드보드 구멍을 3D 에서 바로 누름)
//        | set:<data-k>=<값>(손잡이를 글쇠로 그 값까지) | cut3:(시범 중 단자를 누른 채 떼기 살피기는 press:<단자> → release)
//  명령: open:<전시대 id> | k:<data-k>[@n](창 안 단추를 실제 마우스로) | hold:<data-k>@<ms>(누르고 있다가 떼기) | css:<선택자>[@n] | key:<글쇠> | wait:<ms>
//        | expect:<ok|bad|info>=<글 조각>(최대 25초 기다려 맞으면 PASS) | blank(결과 글이 비어 있으면 PASS) | st(체험 상태 window.__bench) | fast:<배속>
//        | is:<이름>=<값>(체험 상태가 그 값이면 PASS, 최대 6초)
//        | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | enter:<id>=x,z(걸어가서 [E]) | state | stations | door:<to> | quiz | quizbad(모두 오답) | overlap(창 가로 넘침) | allopen | entry:<id>[@ms](첫 진입 가장 긴 프레임) | sweep(그리기 호출)
//  체험이 열려 있는 동안 매 프레임 「끊긴 길에 불빛·알갱이가 남았는가」를 그린 직후에 살펴, 한 프레임이라도 있으면 끝에 FAIL 로 센다.
//  HALL=bench(기본) | lobby | spark | semi | parts, MUSEUM=elec(기본), PORT=5282, SHOT=elb(그림 앞머리)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/elb-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'stations', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'bench';
const PRE = process.env.SHOT ?? 'elb';
const MUSEUM = process.env.MUSEUM ?? 'elec';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
let fails = 0;
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
// 다른 작업자가 파일을 고쳐도 다시 불러오지 않게 개발 서버의 갱신 연결을 끊는다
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
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
  // 끊긴 길 감시: 화면을 그린 바로 그 프레임 콜백이 끝난 때에 살핀다(그 사이에 단추가 눌릴 수 없으므로 한 프레임짜리도 거르지 않는다)
  const cutOf = (s) => {
    switch (s.id) {
      case 'bench-real':
        return !s.closed || s.n < 4 ? s.beads || s.lit || s.i !== 0 : null;
      case 'bench-series':
        // 스위치가 떨어져 있거나, 직렬에서 전구를 뺀 때
        return !s.closed || (!s.tab && !s.kindOf && s.out) ? s.beads || s.lit || s.i !== 0 : null;
      case 'bench-breadboard':
        return !s.bat || !(s.i > 0) ? s.beads || s.lit : null;
      case 'bench-auto':
        // 스위치를 꺼도 켜지는 짜임(그렇게 이었다고 알리는 갈래)만 빼고, 스위치가 떨어져 있으면 아무것도 없어야 한다
        if (!s.closed) return s.always ? null : s.beads || s.lit || s.i !== 0;
        if (!s.stage) return !(s.i > 0) ? s.beads || s.lit : null;
        if (s.stage === 1) return !(s.i > 0) ? s.beads || s.lit : null;
        return !(s.i > 0) ? s.lit : null;
      default:
        return null;
    }
  };
  const mon = (window.__mon = { frames: 0, cut: 0, bad: [] });
  let drew = false;
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext])
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const f = C?.prototype[k];
      if (f)
        C.prototype[k] = function (...a) {
          drew = true;
          return f.apply(this, a);
        };
    }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      drew = false;
      cb(t);
      if (!drew) return;
      const s = window.__bench?.state();
      if (!s?.open) return;
      const c = cutOf(s);
      // 알갱이 한도에 닿으면 뒤쪽 가지에 전류가 안 흐르는 것처럼 보인다
      if (s.full && mon.bad.length < 5) mon.bad.push('알갱이 한도 ' + JSON.stringify(s));
      mon.frames++;
      if (c !== null) mon.cut++;
      if (c) {
        mon.n = (mon.n ?? 0) + 1;
        if (mon.bad.length < 5) mon.bad.push(JSON.stringify(s));
      }
    });
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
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
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 160));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};
/** 창 안에서 보이게 굴린 뒤 가운데 자리 */
const centerOf = async (q, n) => {
  const ok = await page.evaluate(([qq, kk]) => {
    const e = document.querySelectorAll(qq)[kk];
    if (!e) return false;
    e.scrollIntoView({ block: 'center' });
    return true;
  }, [q, n]);
  if (!ok) throw new Error('없음 ' + q);
  await wait(200);
  return page.evaluate(([qq, kk]) => {
    const b = document.querySelectorAll(qq)[kk].getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2, b.width];
  }, [q, n]);
};
const ready = (t, n) => page.waitForFunction(([q, m]) => document.querySelectorAll(q)[m]?.disabled === false, [`.mk-exp [data-k="${t}"]`, n], { timeout: 12000 });

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(touch ? 4000 : 2200);
    } else if (op === 'k' || op === 'css') {
      const [t, n] = nth(arg);
      if (op === 'k') await ready(t, n);
      const p = await centerOf(op === 'k' ? `.mk-exp [data-k="${t}"]` : t, n);
      await page.mouse.click(p[0], p[1]);
      await wait(300);
    } else if (op === 'hold') {
      const [t, ms] = nth(arg);
      await ready(t, 0);
      const p = await centerOf(`.mk-exp [data-k="${t}"]`, 0);
      await page.mouse.move(p[0], p[1]);
      await page.mouse.down();
      await wait(ms || 1500);
      if (process.env.HOLDSHOT) await shot(process.env.HOLDSHOT);
      console.log('HELD', JSON.stringify(await page.evaluate(() => window.__bench?.state())));
      await page.mouse.up();
      await wait(300);
    } else if (op === 'tap' || op === 'wire' || op === 'press') {
      // 단자의 화면 자리를 실제 마우스로. 다른 것에 덮여 있으면 못 누른 것으로 센다
      const spot = (t) =>
        page.evaluate((q) => {
          const e = document.querySelector(`.bn-pad[data-t="${q}"]`);
          if (!e) return null;
          const b = e.getBoundingClientRect();
          const p = [b.left + b.width / 2, b.top + b.height / 2];
          const hit = document.elementFromPoint(...p);
          return hit === e ? p : ['덮임', hit?.className ?? '화면 밖', ...p.map(Math.round)];
        }, t);
      const names = arg.split('>');
      const ps = [];
      for (const n of names) {
        const p = await spot(n);
        if (!p || typeof p[0] !== 'number') throw new Error(`단자 ${n} 못 누름 ${JSON.stringify(p)}`);
        ps.push(p);
      }
      await page.mouse.move(...ps[0]);
      await page.mouse.down();
      if (op === 'wire') await page.mouse.move(...ps[1], { steps: 6 });
      if (op !== 'press') await page.mouse.up();
      await wait(250);
    } else if (op === 'release') {
      await page.mouse.up();
      await wait(250);
    } else if (op === 'hole') {
      const [c, r] = arg.split('.').map(Number);
      const p = await page.evaluate(([cc, rr]) => {
        const kit = window.__benchkit;
        const g = kit.root.getObjectByName('bench:model:bench-breadboard');
        const V = kit.camera.position.clone();
        V.set(-1.12 + cc * 0.1, 0.09, -0.36 + rr * 0.076 + (rr > 0 ? 0.035 : 0) + (rr > 5 ? 0.06 : 0) + (rr > 10 ? 0.035 : 0));
        g.localToWorld(V).project(kit.camera);
        const b = kit.renderer.domElement.getBoundingClientRect();
        const q = [b.left + ((V.x + 1) / 2) * b.width, b.top + ((1 - V.y) / 2) * b.height];
        return document.elementFromPoint(...q) === kit.renderer.domElement ? q : null;
      }, [c, r]);
      if (!p) throw new Error('구멍이 덮임 ' + arg);
      await page.mouse.click(...p);
      await wait(250);
    } else if (op === 'set') {
      const [k, v] = arg.split('=');
      const q = `.mk-exp input[data-k="${k}"]`;
      const b = await centerOf(q, 0);
      const r = await page.evaluate((s) => {
        const e = document.querySelector(s);
        return [Number(e.min), Number(e.max)];
      }, q);
      // 마우스로 가까이 옮긴 뒤 글쇠로 딱 맞춘다
      const x = b[0] - b[2] / 2 + 9 + ((Number(v) - r[0]) / (r[1] - r[0])) * (b[2] - 18);
      await page.mouse.click(x, b[1]);
      for (let n = 0; n < 60; n++) {
        const now = await page.evaluate((s) => Number(document.querySelector(s).value), q);
        if (now === Number(v)) break;
        await page.keyboard.press(now < Number(v) ? 'ArrowRight' : 'ArrowLeft');
      }
      await wait(200);
    } else if (op === 'expect') {
      const j = arg.indexOf('=');
      const kind = arg.slice(0, j);
      const text = arg.slice(j + 1);
      let s = null;
      let shown = '';
      for (let k = 0; k < 100; k++) {
        s = await page.evaluate(() => window.__bench?.state());
        shown = await statusText();
        if (s && s.kind === kind && shown.includes(text)) break;
        await wait(250);
      }
      const good = s && s.kind === kind && shown.includes(text);
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', s?.id, kind, '|', text, good ? '' : '← ' + JSON.stringify(s));
    } else if (op === 'blank') {
      const s = await page.evaluate(() => window.__bench?.state());
      const good = s && !s.kind && !(await statusText());
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', s?.id, '결과 글 비어 있음', good ? '' : '← ' + JSON.stringify(s));
    } else if (op === 'is') {
      const [name, v] = arg.split('=');
      let s = null;
      for (let k = 0; k < 24; k++) {
        s = await page.evaluate(() => window.__bench?.state());
        if (String(s?.[name]) === v) break;
        await wait(250);
      }
      const good = String(s?.[name]) === v;
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', s?.id, arg, good ? '' : '← ' + JSON.stringify(s));
    } else if (op === 'st') console.log('ST', JSON.stringify(await page.evaluate(() => window.__bench?.state())));
    else if (op === 'fast') await page.evaluate((v) => window.__bench?.fast(v), Number(arg));
    else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(700);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'quit') {
      // 관이 선 지 <ms> 뒤에 로비로 나간다(쉼표로 여러 번). 끝에 콘솔 오류로 센다
      for (const ms of arg.split(',').map(Number)) {
        const go = (h) => page.evaluate((x) => void (location.hash = x), h);
        await go(`#/tech/${MUSEUM}`);
        await page.waitForFunction(() => window.__museum?.state().ready && window.__museum.state().hall === 'lobby', null, { timeout: 60000 });
        await wait(300);
        const n0 = errors.length;
        const got = await page.evaluate(
          ([to, back, id, late]) =>
            new Promise((ok) => {
              location.hash = to;
              const poll = () => {
                const s = window.__museum?.state();
                if (!s?.ready || s.hall !== id) return setTimeout(poll, 4);
                const t = performance.now();
                setTimeout(() => {
                  location.hash = back;
                  ok(Math.round(performance.now() - t));
                }, late);
              };
              poll();
            }),
          [`#/tech/${MUSEUM}/${HALL}`, `#/tech/${MUSEUM}`, HALL, ms]
        );
        await wait(1500);
        if (errors.length > n0) fails++;
        console.log(errors.length > n0 ? 'FAIL' : 'PASS', `들어온 지 ${got} ms 에 나가기`, errors.slice(n0).join(' | ').slice(0, 200));
      }
    } else if (op === 'entry') {
      const [id, pre] = nth(arg);
      await page.evaluate((x) => window.__museum.goto(x), id);
      await wait(pre || 4000);
      const r = await page.evaluate(
        (x) =>
          new Promise((ok) => {
            // info() 는 한 번 더 그리므로(다른 그림 프로그램을 엮음) 재는 동안 부르지 않는다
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
        id
      );
      console.log('ENTRY', id, JSON.stringify(r));
    } else if (op === 'sweep') {
      const r = await page.evaluate(async () => {
        const f = () => new Promise((q) => requestAnimationFrame(q));
        const out = [];
        for (const z of [-4.2, 0, 4.2])
          for (let x = -21; x <= 21; x += 3.5)
            for (let k = 0; k < 8; k++) {
              window.__museum.place(x, z, (k * Math.PI) / 4);
              await f();
              await f();
              await f();
              out.push([window.__museum.info()?.calls ?? 0, x, z, k * 45]);
            }
        return out.sort((a, b) => b[0] - a[0]).slice(0, 5);
      });
      console.log('SWEEP', JSON.stringify(r));
      for (const [p, t] of [
        [[0, 38, 0.01], [0, 0, 0]],
        [[0, 28, 24], [0, 0, 0]],
        [[-22, 6, 0], [23, 0, 0]],
        [[22, 6, 0], [-23, 0, 0]]
      ]) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(1200);
        console.log('  VIEW', JSON.stringify(p), await page.evaluate(() => window.__museum.info()?.calls));
      }
    } else if (op === 'dump') {
      console.log(
        'DUMP',
        await page.evaluate(() => {
          const ex = document.querySelector('.mk-exp');
          if (!ex) return 'no panel';
          const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.dataset.k ?? ''}:${b.textContent.trim().slice(0, 30)}]`);
          return btns.join(' ') + '\n' + ex.innerText.replace(/\s+/g, ' ').slice(0, 1800);
        })
      );
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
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
      console.log('PLAYER', JSON.stringify(await page.evaluate(() => window.__museum.state().player)));
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1200);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 38, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    else if (op === 'allopen') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(300);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(1600);
        const info = await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal') }));
        console.log('OPEN', id, JSON.stringify(info));
        await page.keyboard.press('Escape');
        await wait(700);
      }
    } else if (op === 'door') {
      await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        window.__museum.place(d.x, d.z, d.yaw);
      }, arg);
      await wait(900);
      await page.keyboard.press('e');
      await wait(6000);
      console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
    } else if (op === 'enter') {
      // 통로에서 걸어가 [E] 로 연다: enter:<id>=x,z(전시대 앞 자리)
      const [id, at] = arg.split('=');
      const [x, z] = at.split(',').map(Number);
      const s = z < 0 ? 1 : -1;
      await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), [x, z + s * 2.6, z < 0 ? Math.PI : 0]);
      await wait(700);
      await page.keyboard.down('w');
      await wait(700);
      await page.keyboard.up('w');
      await wait(400);
      const p = await page.evaluate(() => window.__museum.state().player);
      await page.keyboard.press('e');
      await wait(1800);
      const got = await page.evaluate(() => (window.__bench?.state().open ? window.__bench.state().id : document.querySelector('.mk-quiz') ? 'bench-quiz' : null));
      if (got !== id) fails++;
      console.log(got === id ? 'PASS' : 'FAIL', '걸어가서 [E]', id, got, JSON.stringify(p));
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'quiz' || op === 'quizbad') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(([2, 3, 0, 1, 3, 1][q] + (op === 'quizbad' ? 1 : 0)) % 4).click();
        await wait(400);
        if (op === 'quizbad' && q === 0) await shot('quiz-bad');
        const right = await page.evaluate(() => {
          const bs = [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent);
          return bs.findIndex((b) => b.classList.contains('is-right')) + 1;
        });
        console.log(`  Q${q + 1} 정답 ${right}`);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'overlap') {
      console.log(
        'OVER',
        JSON.stringify(
          await page.evaluate(() => {
            const ex = document.querySelector('.mk-quiz, .mk-exp'); // 퀴즈 창도 잰다
            if (!ex) return null;
            const r = ex.getBoundingClientRect();
            const bad = [...ex.querySelectorAll('*')]
              .filter((e) => {
                const q = e.getBoundingClientRect();
                return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
              })
              .map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
            return { panel: [r.left, r.top, r.width, r.height].map(Math.round), scrollW: document.documentElement.scrollWidth, innerWidth, inner: ex.scrollWidth - ex.clientWidth, bad: bad.slice(0, 8) };
          })
        )
      );
    } else if (op === 'where') {
      // 문을 걸어 지난 뒤: 어느 관에 섰나, 그 관의 문 자리
      const s = await page.evaluate(() => window.__museum.state());
      console.log('WHERE', JSON.stringify({ hall: s.hall, ready: s.ready, player: s.player, near: s.near, doors: s.doors }));
    } else if (op === 'state') console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 900));
    else if (op === 'stations') console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    else throw new Error('모르는 명령 ' + op);
  }
} catch (e) {
  fails++;
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
const mon = await page.evaluate(() => window.__mon).catch(() => null);
if (mon?.frames) {
  if (mon.bad.length) fails++;
  console.log(mon.bad.length ? 'FAIL' : 'PASS', `끊긴 길 감시 ${mon.cut}/${mon.frames} 프레임, 남은 불빛 ${mon.n ?? 0}`,mon.bad.join('\n'));
}
console.log(`FAIL ${fails}`);
console.log(errors.length ? 'console:\n' + [...new Set(errors)].join('\n') : 'no console errors or warnings');
await browser.close();
