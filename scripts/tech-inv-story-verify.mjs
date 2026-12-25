// 발명 이야기의 관(story) 검증 촬영(tech-machine-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-inv-story-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<전시대 id>(진입 시간) | click:<단추 글>[@n] | xclick:<글> | css:<선택자>[@n] | mclick:<선택자>[@n] | seg:<글> | key:<글쇠>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | view:x,y,z>x,y,z | top | hud:0|1 | state | stations | until:<글>
//        | eng(체험 상태 window[HOOK]) | call:<함수>=<값> | fast:<배속> | untilEng:<ok|bad|글> | door:<to> | quiz | body | overlap | eval:<식>
//  HALL=story(기본), MUSEUM=inv(기본), HOOK=__invStoryNote(기본, ★ 이야기 길) | __srA(첫째 구역 체험)
//    | __srStraw · __srVelcro(셋째 구역: 주름 빨대·찍찍이) | __srLife(넷째 구역: 우리 생활 속 발명). 촬영 이름은 cd-* | __srB(둘째 구역 체험)
//  __srB 는 열어 둔 전시대의 함수: small step=0..2·leave·tab=0..2·sharp=l|e·erase·card=0..2 / zipper up·down·tooth·swap·judson / can step=0..2·drop /
//  bulb step=0..3·power=0..10 / 모두 demo. 촬영 이름은 b-… (shots/tech/invs-b-*.png)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/invs-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'story';
const MUSEUM = process.env.MUSEUM ?? 'inv';
const HOOK = process.env.HOOK ?? '__invStoryNote';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });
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
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
});
// 「Computed radius is NaN」 같은 오류가 어느 코드에서 났는지 부른 자리까지 적는다
await page.addInitScript(() => {
  const org = console.error;
  console.error = (...a) => org.apply(console, String(a[0]).includes('NaN') ? [...a.map((v) => (typeof v === 'string' ? v : v?.type ?? '')), new Error().stack] : a);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/' + MUSEUM + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 90000 });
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
  const file = `shots/tech/invs-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 220));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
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
      await wait(touch ? 8000 : 2500);
    } else if (op === 'openT') {
      // 체험 진입 시간: 연 뒤 가장 긴 한 장(멈춤)과, 창이 뜨고 카메라가 다 옮겨 갈 때까지 걸린 때
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
      const r = await page.evaluate(async (id) => {
        window.__museum.frames(true);
        const t0 = performance.now();
        window.__museum.open(id);
        const tOpen = performance.now() - t0;
        let panelAt = -1;
        let last = t0;
        let worst = 0;
        let worstAt = 0;
        while (performance.now() - t0 < 6000) {
          await new Promise((res) => requestAnimationFrame(res));
          const now = performance.now();
          if (now - last > worst) {
            worst = now - last;
            worstAt = now - t0;
          }
          last = now;
          if (panelAt < 0 && document.querySelector('.mk-exp')) panelAt = now - t0;
        }
        return { tOpen: Math.round(tOpen), panelAt: Math.round(panelAt), worstFrame: Math.round(worst), worstAt: Math.round(worstAt), frames: window.__museum.frames(true) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r));
    } else if (op === 'goto') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
    } else if (op === 'click') {
      const [t, n] = nth(arg);
      await page.locator('.mk-exp button:visible', { hasText: t }).nth(n).click({ timeout: 8000 });
      await wait(400);
    } else if (op === 'css') {
      const [t, n] = nth(arg);
      await page.locator(t).nth(n).click({ timeout: 8000 });
      await wait(350);
    } else if (op === 'xclick') {
      // 글이 꼭 같은 단추(앞뒤 빈칸 무시)
      const [t, n] = nth(arg);
      const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const loc = page.locator('.mk-exp button:visible').filter({ hasText: new RegExp('^\\s*' + esc + '\\s*$') }).nth(n);
      await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await wait(250);
      const bb = await loc.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await wait(400);
    } else if (op === 'evalf') {
      // 파일에 든 식을 그대로 평가(| 를 쓰는 식)
      console.log('EVAL', String(await page.evaluate(readFileSync(arg, 'utf8'))));
    } else if (op === 'eval') {
      console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    } else if (op === 'mclick') {
      // 선택자 n번째를 창 안에서 보이게 굴린 뒤 그 가운데를 실제 마우스로 누른다
      const [t, n] = nth(arg);
      const r = await page.evaluate(([q, k]) => {
        const e = document.querySelectorAll(q)[k];
        if (!e) return null;
        e.scrollIntoView({ block: 'center' });
        const b = e.getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, [t, n]);
      if (!r) throw new Error('없음 ' + arg);
      await wait(250);
      const r2 = await page.evaluate(([q, k]) => {
        const b = document.querySelectorAll(q)[k].getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, [t, n]);
      await page.mouse.click(r2[0], r2[1]);
      await wait(300);
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(500);
    } else if (op === 'range') {
      const [idx, v] = arg.split('=');
      const r = page.locator('.mk-exp input[type=range]').nth(Number(idx));
      await r.scrollIntoViewIfNeeded();
      // 실제 글쇠로: 맨 앞으로 간 뒤 목표 값까지 오른쪽 글쇠
      await r.focus();
      await page.keyboard.press('Home');
      for (let k = 0; k < 400; k++) {
        const cur = Number(await r.inputValue());
        if (cur >= Number(v)) break;
        await page.keyboard.press('ArrowRight');
      }
      await wait(400);
    } else if (op === 'select') {
      const [idx, v] = arg.split('=');
      await page.locator('.mk-exp select').nth(Number(idx)).selectOption(v);
      await wait(250);
    } else if (op === 'key') {
      await page.keyboard.press(arg);
      await wait(400);
    } else if (op === 'type') {
      await page.keyboard.type(arg);
      await wait(300);
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'until') {
      for (let k = 0; k < 80; k++) {
        if ((await statusText()).includes(arg)) break;
        await wait(500);
      }
    } else if (op === 'dump') {
      const d = await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return 'no panel';
        const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.textContent.trim().slice(0, 30)}${b.disabled ? ' (x)' : ''}]`);
        const ranges = [...ex.querySelectorAll('input[type=range]')].map((r) => `range ${r.min}-${r.max} v${r.value}`);
        const r = ex.getBoundingClientRect();
        const off = [...ex.querySelectorAll('button')].filter((b) => {
          const q = b.getBoundingClientRect();
          return b.offsetParent && (q.right > innerWidth + 1 || q.left < -1);
        }).length;
        return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} | 화면 밖 단추 ${off}\n${btns.join(' ')}\n${ranges.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
      });
      console.log('DUMP', d);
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
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') {
      await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    } else if (op === 'tap') {
      const [x, y] = arg.split(',').map(Number);
      await page.mouse.click(x, y);
      await wait(500);
    } else if (op === 'eng') {
      console.log('ENG', JSON.stringify(await page.evaluate((h) => window[h]?.state(), HOOK)).slice(0, 1400));
    } else if (op === 'call') {
      // 체험 훅의 함수 부르기(call:이름=값)
      const [fn, v] = arg.split('=');
      console.log('CALL', fn, JSON.stringify(await page.evaluate(([h, f, a]) => window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v])));
      await wait(300);
    } else if (op === 'fast') {
      await page.evaluate((v) => {
        if (window[v[1]]) window[v[1]].fast = v[0];
      }, [Number(arg), HOOK]);
    } else if (op === 'untilEng') {
      // ★ 상태의 kind(ok/bad/info) 또는 글 조각이 나올 때까지 최대 60초
      for (let k = 0; k < 240; k++) {
        const s = await page.evaluate((h) => window[h]?.state(), HOOK);
        if (s && (s.kind === arg || (s.text && s.text.includes(arg)))) break;
        await wait(250);
      }
    } else if (op === 'door') {
      // 문 앞에 서서 E(문 지나기)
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
        await opts.nth(q % 2 === 0 ? 0 : 3).click();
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
    } else if (op === 'body') {
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600));
    } else if (op === 'overlap') {
      // 창 안 글이 가로로 넘치는지(폰)
      console.log('OVER', JSON.stringify(await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return null;
        const r = ex.getBoundingClientRect();
        const bad = [...ex.querySelectorAll('*')].filter((e) => {
          const q = e.getBoundingClientRect();
          return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
        }).map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
        return { panel: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 10) };
      })));
    } else if (op === 'sweep') {
      // 여러 시점의 그리기 호출(위·눈높이 네 방향·구역 위에서)
      const views = [
        ['위', [0, 42, 0.01], [0, 0, 0]],
        ['위 낮게', [0, 26, 14], [0, 0, 0]],
        ['서→동', [-26.5, 1.7, 0], [20, 1.2, 0]],
        ['동→서', [26.5, 1.7, 0], [-20, 1.2, 0]],
        ['서남→동북', [-27, 3.5, 10.5], [20, 0.5, -8]],
        ['서북→동남', [-27, 3.5, -10.5], [20, 0.5, 8]],
        ['동남→서북', [27, 3.5, 10.5], [-20, 0.5, -8]],
        ['동북→서남', [27, 3.5, -10.5], [-20, 0.5, 8]],
        ['가운데→서', [2, 1.7, 0], [-26, 1, 0]],
        ['가운데→동', [-2, 1.7, 0], [26, 1, 0]],
        ['B 위', [-5, 10, 10], [-5, 0, -2]],
        ['C·D 위', [15, 10, 10], [15, 0, -2]]
      ];
      const out = [];
      for (const [n, p, t] of views) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(900);
        out.push([n, await page.evaluate(() => window.__museum.info().calls)]);
      }
      console.log('SWEEP', env, 'max', Math.max(...out.map((o) => o[1])), out.map((o) => o.join(' ')).join(' · '));
    } else if (op === 'pick') {
      // 3차원 자리를 화면으로 옮겨 실제 마우스로 누른다: pick:x,y,z (바깥 좌표)
      const q = await page.evaluate(([x, y, z]) => {
        const k = window.__srkit;
        const v = k.camera.position.clone().set(x, y, z).project(k.camera);
        const r = k.renderer.domElement.getBoundingClientRect();
        const px = r.left + ((v.x + 1) / 2) * r.width;
        const py = r.top + ((1 - v.y) / 2) * r.height;
        const e = document.elementFromPoint(px, py);
        return [px, py, e ? e.tagName : ''];
      }, arg.split(',').map(Number));
      await page.mouse.click(q[0], q[1]);
      await wait(400);
      console.log('PICK', arg, q.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(','));
    } else if (op === 'nan') {
      // 관 안 모든 기하·인스턴스 행렬에 셀 수 없는 값(NaN)이 있는지
      console.log('NAN', arg, JSON.stringify(await page.evaluate(() => {
        const bad = [];
        let n = 0;
        window.__srkit.root.traverse((o) => {
          for (const [k, a] of [['position', o.geometry?.attributes?.position?.array], ['instance', o.instanceMatrix?.array], ['matrix', o.matrixWorld?.elements]]) {
            if (!a) continue;
            n++;
            for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { bad.push(`${o.name || o.type}/${o.geometry?.type}/${k}`); break; }
          }
        });
        return { 본것: n, 잘못: bad };
      })));
    } else if (op === 'say') {
      console.log('SAY', await statusText());
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    } else if (op === 'stations') {
      console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/invs-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
