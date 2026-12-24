// 컴퓨터·인터넷관(net) 검증 촬영 — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-net-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | click:<단추 글>[@n] | css:<선택자>[@n] | seg:<글> | range:<번째>=<값> | key:<글쇠> | type:<글>
//        | wait:<ms> | shot:<이름> | dump | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | hud:0|1
//        | tap:x,y(화면 좌표 마우스 누름) | state | until:<글>(상태 글에 나올 때까지 최대 40초)
//        | route:best|near|warn(★ 길 고르기 끝까지) | sortall[:bad] | clearslots | gridfix[:bad](짝수 맞춤 보통) | modem(모뎀 받는 쪽 풀기)
//        | quiz[:right](퀴즈 6문제, 정답 자리 출력) | btns(보이는 단추 목록)
//  크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/netv-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
// HALL=<관 id> 로 다른 관에서도 같은 명령을 쓴다(기본 net). 그림 이름 앞머리는 <관>v-
const HALL = process.env.HALL ?? 'net';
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
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(BASE + '#/tech/comm/' + HALL, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const statusText = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.mk-exp [role=status], .mk-exp .net-status, .mk-exp .tg-res, .mk-exp .mk-exp-status')]
      .map((e) => e.textContent.trim())
      .filter(Boolean)
      .join(' / ')
  );
const shot = async (name) => {
  const info = await page.evaluate(() => window.__museum.info());
  const file = `shots/tech/${HALL}v-${name}-${tag}.png`;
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
    } else if (op === 'route') {
      // 길 고르기를 끝까지 실제로 눌러 간다. best: 깜박이는 길 · near: 받는 컴퓨터에 가까운 길 · warn: 라우터 2에서 번개 길(→ 라우터 4)을 일부러
      const rank = ['나', '라우터 5', '라우터 4', '라우터 3', '라우터 2', '라우터 1'];
      let shotBreak = false;
      for (let k = 0; k < 120; k++) {
        const ph = await page.evaluate(() => {
          if (document.querySelector('.nq-opt:not(:disabled)')) return 'opt';
          if (document.querySelector('.nq-slots')) return 'sort';
          return 'wait';
        });
        if (ph === 'sort') break;
        if (ph === 'opt') {
          const opts = page.locator('.nq-opt:not(:disabled)');
          const texts = await opts.allTextContents();
          const at = await page.evaluate(() => document.querySelector('.mk-exp')?.innerText.match(/지금 있는 곳: (\S+ ?\d?)/)?.[1] ?? '');
          let pick = -1;
          const bestIdx = await page.evaluate(() => [...document.querySelectorAll('.nq-opt:not(:disabled)')].findIndex((b) => b.classList.contains('best')));
          if (arg === 'warn' && !shotBreak && at.startsWith('라우터 2')) pick = texts.findIndex((t) => t.includes('라우터 4'));
          if (arg === 'warn' && !shotBreak && at.startsWith('가')) pick = texts.findIndex((t) => t.includes('라우터 2'));
          if (pick < 0 && arg !== 'near' && bestIdx >= 0) pick = bestIdx;
          if (pick < 0) {
            const cand = texts.map((t, i) => [t, i]).filter(([t]) => !t.includes('⚡'));
            const rk = (t) => {
              const i = rank.findIndex((r) => t.includes(r));
              return i < 0 ? 20 : i;
            };
            cand.sort((a, b) => rk(a[0]) - rk(b[0]));
            pick = cand[0]?.[1] ?? 0;
          }
          if (process.env.LOG) console.log('  at', at, '→', texts[pick]?.replace(/\s+/g, ' '), bestIdx >= 0 ? '(best ' + texts[bestIdx]?.split('혼잡')[0] + ')' : '');
          try {
            await opts.nth(pick).click({ timeout: 6000 });
          } catch (e) {
            const why = await page.evaluate(() => {
              const b = document.querySelectorAll('.nq-opt:not(:disabled)')[0];
              if (!b) return 'no btn';
              const r = b.getBoundingClientRect();
              const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return `btn ${Math.round(r.left)},${Math.round(r.top)} top=${top?.className} ${top?.tagName} pending=${document.querySelectorAll('.nq-opt').length}`;
            });
            const samp = await page.evaluate(async () => {
              const out = [];
              for (let i = 0; i < 6; i++) {
                await new Promise((r) => requestAnimationFrame(r));
                const b = document.querySelector('.nq-opt.best') ?? document.querySelector('.nq-opt');
                const r = b?.getBoundingClientRect();
                out.push(r ? `${r.top.toFixed(1)}/${b.isConnected}/${document.querySelector('.mk-exp-body, .mk-exp')?.scrollTop}` : 'x');
              }
              return out.join(' ');
            });
            console.log('  samp', samp);
            console.log('  click fail', why, e.message.split('\n').slice(0, 8).join(' / '));
            throw e;
          }
        }
        await wait(ph === 'wait' ? 500 : 300);
        const st = await statusText();
        if (!shotBreak && st.includes('번개')) {
          shotBreak = true;
          await wait(300);
          await shot(`${process.env.TAG ?? 'q'}-break`);
        }
      }
    } else if (op === 'sortall') {
      // 도착 칸 조각을 번호 칸에. bad 면 첫 조각을 일부러 틀린 칸에
      for (let k = 0; k < 20; k++) {
        const chips = await page.locator('.nq-chip').allTextContents();
        if (!chips.length) break;
        const num = Number(chips[0].match(/(\d+)번/)[1]);
        await page.locator('.nq-chip').first().click();
        await wait(200);
        const n = await page.locator('.nq-slot').count();
        let slot = arg === 'bad' && k === 0 ? (num === n ? 1 : n) : num;
        const fulls = await page.evaluate(() => [...document.querySelectorAll('.nq-slot')].map((b) => b.classList.contains('full')));
        if (fulls[slot - 1]) slot = fulls.findIndex((f) => !f) + 1;
        await page.locator('.nq-slot').nth(slot - 1).click();
        await wait(250);
      }
    } else if (op === 'clearslots') {
      for (let k = 0; k < 12; k++) {
        const full = page.locator('.nq-slot.full');
        if (!(await full.count())) break;
        await full.first().click();
        await wait(150);
      }
    } else if (op === 'gridfix') {
      // 짝수 맞춤 보통: 빨간 테두리 맞춤 칸(줄 끝·칸 맨 아래)으로 줄과 칸을 읽어 만나는 칸을 누른다(arg=bad 면 일부러 옆 칸)
      const sel = '.mk-exp div[style*="repeat(8"] button';
      const rc = await page.evaluate((q) => {
        const bs = [...document.querySelectorAll(q)].filter((b) => b.offsetParent);
        const red = bs.map((b, i) => [i, getComputedStyle(b).outlineColor, b.style.outline]).filter(([, , o]) => o.includes('224, 87, 74') || o.includes('#e0574a'));
        let r = -1;
        let c = -1;
        for (const [i] of red) {
          if (i % 8 === 7 && Math.floor(i / 8) !== 4) r = Math.floor(i / 8);
          if (Math.floor(i / 8) === 4 && i % 8 !== 7) c = i % 8;
          if (i === 39) {
            if (r < 0) r = 4;
            if (c < 0) c = 7;
          }
        }
        return [r, c, red.map((x) => x[0]).join(',')];
      }, sel);
      console.log('  gridfix', rc);
      let [r, c] = rc;
      if (arg === 'bad') c = (c + 1) % 7;
      await page.locator(sel + ':visible').nth(r * 8 + c).click();
      await wait(400);
    } else if (op === 'modem') {
      // 모뎀 받는 쪽: 칸마다 0을 넣고 복조 → 「N번째 칸이 처음 줄과 달라요」면 그 칸을 1로 … (arg=flip 이면 끝난 뒤 모두 뒤집어 한 번 더)
      const slots = page.locator('.mk-exp button[aria-label$="번째 칸"]');
      const n = await slots.count();
      const val = Array(n).fill(0);
      const setAll = async () => {
        await slots.nth(0).click();
        for (let k = 0; k < n; k++) await page.locator('.mk-exp button', { hasText: val[k] ? '1로' : '0으로' }).first().click();
      };
      for (let tries = 0; tries < 10; tries++) {
        await setAll();
        await page.locator('.mk-exp button', { hasText: '복조(' }).first().click();
        await wait(400);
        const st = await statusText();
        const m = st.match(/(\d+)번째 칸이 처음 줄과 달라요/);
        if (st.includes('뒤바뀌었어요')) {
          for (let k = 0; k < n; k++) val[k] = 1 - val[k];
          continue;
        }
        if (!m) break;
        val[Number(m[1]) - 1] = 1 - val[Number(m[1]) - 1];
      }
      if (arg === 'flip') {
        await shot('eni-solved-before-flip');
      }
    } else if (op === 'quiz') {
      // 퀴즈: 문제마다 틀린 보기(첫 번째가 아닌 정답 아닌 것)를 먼저 누르고, 정답 자리를 읽어 기록
            const order = [];
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        const pickWrong = arg === 'right' ? -1 : (q % 2 === 0 ? 0 : 3);
        await opts.nth(pickWrong < 0 ? 0 : pickWrong).click();
        await wait(400);
        const right = await page.evaluate(() => {
          const bs = [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent);
          return bs.findIndex((b) => b.classList.contains('is-right')) + 1;
        });
        order.push(right);
        const txt = await page.evaluate(() => document.querySelector('.mk-x')?.closest('div[class]')?.parentElement?.innerText ?? document.body.innerText);
        console.log(`  Q${q + 1} 정답 ${right} |`, txt.replace(/\s+/g, ' ').slice(0, 420));
        await shot(`quiz-q${q + 1}`);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      console.log('  QUIZ 정답 자리', order.join(''));
      await shot('quiz-end');
      console.log('  END', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300));
    } else if (op === 'btns') {
      console.log('  BTNS', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0).map((b) => `${b.className}|${b.textContent.trim().slice(0, 30)}`).join(' ; ')));
    } else if (op === 'state') {
      console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 600));
    }
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/netv-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
await browser.close();
