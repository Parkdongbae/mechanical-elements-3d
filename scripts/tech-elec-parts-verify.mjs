// 부품 도감의 관(parts) 검증 촬영(tech-elec-spark-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-elec-parts-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>[@n](창 안 단추를 실제 마우스로) | css:<선택자>[@n] | range:<번째>=<값> | key:<글쇠> | wait:<ms>
//        | expect:<ok|bad|info>=<글 조각>(최대 25초 기다려 맞으면 PASS) | st(체험 상태 window.__parts) | fast:<배속>
//        | is:<이름>=<값>(체험 상태가 그 값이면 PASS, 최대 6초)
//        | cut:<data-k>(누르는 동안 매 프레임 상태를 적어, 스위치가 꺼진 뒤 불빛이나 알갱이가 남은 프레임이 있으면 FAIL)
//        | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | state | stations | door:<to> | quiz | overlap(창 가로 넘침) | allopen | entry:<id>[@ms](첫 진입 가장 긴 프레임) | sweep(그리기 호출)
//  HALL=parts(기본) | lobby, MUSEUM=elec(기본), PORT=5282, SHOT=elp(그림 앞머리)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/elp-<이름>-<크기>-<밝기>.png
//  콘솔 오류뿐 아니라 경고도 모은다. expect 가 하나라도 어긋나면 끝에 FAIL 개수를 적는다.
import { chromium } from 'playwright';
import { mkdirSync, statSync } from 'node:fs';

const [prog = 'stations', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'parts';
const PRE = process.env.SHOT ?? 'elp';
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
// vite.config.ts 가 「**/parts/**」 폴더를 감시에서 빼서, 이 관 파일을 고쳐도 개발 서버가 옛 코드를 준다 —
// 파일이 바뀐 때를 물음표 뒤에 붙여 새 주소로 받아 온다(서버를 다시 띄우지 않아도 늘 지금 코드로 본다)
await page.route(/\/src\/tech\/elec\/halls\/parts\/[^?]*\.ts/, async (r) => {
  const path = new URL(r.request().url()).pathname;
  const res = await r.fetch({ url: `${BASE.slice(0, -1)}${path}?now=${Math.round(statSync('.' + path).mtimeMs)}` });
  await r.fulfill({ response: res });
});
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
      // 단추가 생기고 풀릴 때까지 기다린다(최대 12초)
      if (op === 'k') await page.waitForFunction(([q, m]) => document.querySelectorAll(q)[m]?.disabled === false || document.querySelectorAll(q)[m]?.tagName === 'CANVAS', [`.mk-exp [data-k="${t}"]`, n], { timeout: 12000 });
      const p = await centerOf(op === 'k' ? `.mk-exp [data-k="${t}"]` : t, n);
      await page.mouse.click(p[0], p[1]);
      await wait(300);
    } else if (op === 'expect') {
      const j = arg.indexOf('=');
      const kind = arg.slice(0, j);
      const text = arg.slice(j + 1);
      let s = null;
      for (let k = 0; k < 100; k++) {
        s = await page.evaluate(() => window.__parts?.state());
        const shown = await statusText();
        if (s && s.kind === kind && shown.includes(text)) break;
        await wait(250);
      }
      const good = s && s.kind === kind && (await statusText()).includes(text);
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', s?.id, kind, '|', text, good ? '' : '← ' + JSON.stringify(s));
    } else if (op === 'is') {
      const [name, v] = arg.split('=');
      let s = null;
      for (let k = 0; k < 24; k++) {
        s = await page.evaluate(() => window.__parts?.state());
        if (String(s?.[name]) === v) break;
        await wait(250);
      }
      const good = String(s?.[name]) === v;
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', s?.id, arg, good ? '' : '← ' + JSON.stringify(s));
    } else if (op === 'cut') {
      const p = await centerOf(`.mk-exp [data-k="${arg}"]`, 0);
      await page.evaluate(() => {
        const log = (window.__cutlog = []);
        const tick = () => {
          const s = window.__parts.state();
          // 불이 켜질 까닭이 있는 상태인가(전시대마다 이름이 다르다)
          // 발전기는 손을 놓아도 코일이 멎을 때까지 전기를 만드므로 「코일이 도는가」로 본다
          const on = s.on ?? s.linked ?? s.sw ?? (s.small !== undefined ? `${s.small}/${s.big}` : s.om !== undefined ? `${s.bat || s.om >= 0.3}` /* om 은 소수 첫째 자리로 반올림한 값 */ : null);
          log.push({ on, lit: s.lamp ?? s.lit, beads: s.beads });
          if (log.length < 90) requestAnimationFrame(tick);
        };
        tick(); // 누르기 전 상태를 바로 하나 적어 둔다
      });
      await page.mouse.click(p[0], p[1]);
      await wait(1800);
      const r = await page.evaluate(() => {
        const l = window.__cutlog;
        const was = l[0];
        const k = l.findIndex((q) => q.on !== was.on);
        return { frames: l.length, was, at: k, after: k < 0 ? null : l.slice(k, k + 3), left: k < 0 ? -1 : l.slice(k).filter((q) => q.on === l[k].on && (q.lit || q.beads)).length };
      });
      const good = r.at >= 0 && r.left === 0;
      if (!good) fails++;
      console.log(good ? 'PASS' : 'FAIL', 'cut', arg, JSON.stringify(r));
    } else if (op === 'st') console.log('ST', JSON.stringify(await page.evaluate(() => window.__parts?.state())));
    else if (op === 'fast') await page.evaluate((v) => window.__parts?.fast(v), Number(arg));
    else if (op === 'range') {
      const [idx, v] = arg.split('=');
      const r = page.locator('.mk-exp input[type=range]').nth(Number(idx));
      await r.scrollIntoViewIfNeeded();
      await r.focus();
      await page.keyboard.press('Home');
      for (let k = 0; k < 400; k++) {
        if (Number(await r.inputValue()) >= Number(v) - 1e-6) break;
        await page.keyboard.press('ArrowRight');
      }
      await wait(200);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(700);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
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
        for (const z of [-4.4, 0, 4.4])
          for (let x = -22; x <= 22; x += 4)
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
        [[-23, 6, 0], [24, 0, 0]],
        [[23, 6, 0], [-24, 0, 0]]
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
      await wait(5000);
      console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth([3, 1, 0, 2, 0, 2][q]).click();
        await wait(400);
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
    } else if (op === 'state') console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 900));
    else if (op === 'stations') console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    else throw new Error('모르는 명령 ' + op);
  }
} catch (e) {
  fails++;
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(`FAIL ${fails}`);
console.log(errors.length ? 'console:\n' + [...new Set(errors)].join('\n') : 'no console errors or warnings');
await browser.close();
