// 흙과 돌의 관(build/stone) 검증 촬영 — 실제 마우스·키보드로 체험을 끝까지 눌러 본다(tech-build-bridge-verify.mjs 와 같은 명령 꼴).
//  node scripts/tech-build-stone-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id 끝> | k:<data-k>(창 안 단추를 실제 마우스로) | seg:<글>(쉬움/보통) | s:<data-k>=<값>(슬라이더 끌기, 남은 차이는 화살표 글쇠)
//        | res:<ok|bad|info>[=<초>](결과 줄 기다리기) | say(결과 줄·말풍선·반짝이는 단추) | rep:<id 끝>(전시대의 상태) | dump[:<글자 수>]
//        | easy[:<번>](쉬움 — 반짝이는 단추·막대만 따라 눌러 끝까지) | auto:<id 끝>=<값>(답 단추 차례) | wait:<ms> | shot:<이름> | fast:<배속> | close
//        | demo(시범을 끝까지 보며 글을 적기) | cut[:<ms,…>](시범 도중 보이는 조작마다 끼어들기)
//        | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top | door:<to> | quiz[:<번호 여섯>] | more
//        | sweep(여덟 방향 + 위 시점의 그리기 호출) | entry:<id 끝>(진입 때 가장 긴 프레임) | leak:<id 끝,…|all>=<번> | quick:<ms,…>
//        | allopen[:<그림 이름>] | overlap | stations | state | body | eval:<식>
//  HALL=stone(기본) | lobby | arch, 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/build-stone-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'stone';
const PRE = process.env.SHOT ?? 'build-stone';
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
const wait = (ms) => page.waitForTimeout(ms);
const ready = (h) => page.waitForFunction((x) => window.__museum?.state().ready && window.__museum.state().hall === x && !document.querySelector('.mk-fade.is-on'), h, { timeout: 100000 });
await page.goto(BASE + ROUTE + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
try {
  await ready(HALL);
} catch (e) {
  console.log('LOAD FAIL', e.message.split('\n')[0], '\n' + errors.join('\n'));
  await page.screenshot({ path: `shots/tech/${PRE}-_loadfail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
}
await wait(800);
const tag = `${W}x${H}-${env}`;
const full = (id) => (id.startsWith('stone-') ? id : `stone-${id}`);
const round = (o) => JSON.stringify(o, (_k, v) => (typeof v === 'number' ? Math.round(v * 1e3) / 1e3 : v));
const status = () =>
  page.evaluate(() => {
    const e = document.querySelector('.mk-exp .stn-res');
    const tip = [...document.querySelectorAll('.mk-exp .stn-tip')].filter((q) => q.offsetParent && q.textContent).map((q) => q.textContent);
    const lit = [...document.querySelectorAll('.mk-exp .stn-blink')].map((q) => q.getAttribute('data-k'));
    return { kind: (e?.className ?? '').replace('stn-res', '').trim(), text: e?.textContent ?? '', tip: tip.join(' / '), lit };
  });
const shot = async (name) => {
  const calls = await page.evaluate(() => window.__museum.info()?.calls);
  const file = `shots/tech/${PRE}-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', calls);
};
const click = async (k) => {
  const at = () =>
    page.evaluate((kk) => {
      const e = document.querySelector(`.mk-exp [data-k="${kk}"]`);
      if (!e || !e.offsetParent) return null;
      e.scrollIntoView({ block: 'center' });
      const b = e.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2, e.disabled];
    }, k);
  if (!(await at())) throw new Error('없는 단추 ' + k);
  await wait(130);
  const p = await at();
  if (p[2]) console.log('  (잠긴 단추)', k);
  await page.mouse.click(p[0], p[1]);
  await wait(180);
};
const slide = async (n, v) => {
  const loc = page.locator(`.mk-exp input[data-k="${n}"]`).first();
  const at = () => loc.evaluate((e) => [Number(e.min), Number(e.max), Number(e.value), Number(e.step) || 1]);
  await loc.scrollIntoViewIfNeeded();
  await wait(150);
  const b = await loc.boundingBox();
  const [lo, hi, v0, step] = await at();
  const x = (q) => b.x + 8 + ((q - lo) / (hi - lo)) * (b.width - 16);
  const y = b.y + b.height / 2;
  await page.mouse.move(x(v0), y);
  await page.mouse.down();
  await page.mouse.move(x(v), y, { steps: 6 });
  await page.mouse.up();
  for (let q = 0; q < 14; q++) {
    const d = v - (await at())[2];
    if (Math.abs(d) < step / 2) break;
    await page.keyboard.press(d > 0 ? 'ArrowRight' : 'ArrowLeft');
  }
  console.log('SLIDE', n, v0, '→', (await at())[2]);
};
/** 쉬움에서 반짝이는 슬라이더를 맞출 값 */
const GOAL = { tilt: 0, lean: 0, inset: 4, crew: 12 };
let last = '';

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      last = full(arg);
      if (await page.evaluate(() => !!document.querySelector('.mk-exp'))) {
        await page.keyboard.press('Escape');
        await wait(900);
      }
      await page.evaluate((id) => window.__museum.goto(id), last);
      await wait(400);
      await page.evaluate((id) => window.__museum.open(id), last);
      await wait(touch ? 3500 : 1900);
    } else if (op === 'k') await click(arg);
    else if (op === 's') {
      const [n, v] = arg.split('=');
      await slide(n, Number(v));
    } else if (op === 'seg') {
      await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
      await wait(400);
    } else if (op === 'easy') {
      const path = [];
      let s = await status();
      for (let q = 0; q < (Number(arg) || 60) && s.kind !== 'ok'; q++) {
        if (s.lit.length && s.lit[0]) {
          path.push(s.lit[0]);
          if (s.lit[0] in GOAL) await slide(s.lit[0], GOAL[s.lit[0]]);
          else await click(s.lit[0]);
        } else await wait(400);
        s = await status();
      }
      console.log('EASY', last, s.kind === 'ok' ? '끝냄' : '못 끝냄', path.join(' '), '\n   ', s.text, s.kind === 'ok' && (s.tip || s.lit.length) ? `끝낸 뒤 남은 안내: ${s.tip} ${s.lit}` : '');
    } else if (op === 'demo') {
      // 시범을 끝까지 보며 바뀌는 글을 때와 함께 적는다. 끝난 글이 두 번 나오거나 「마침」(ok)이 되면 흠
      await click('demo');
      const t0 = Date.now();
      let was = '';
      let ends = 0;
      while (Date.now() - t0 < 100000) {
        const s = await status();
        if (s.text !== was) {
          console.log('  시범', ((Date.now() - t0) / 1000).toFixed(1), s.kind, '|', s.text, s.lit.length || s.tip ? `| 흠: 시범 중 안내 ${s.tip} ${s.lit}` : '');
          was = s.text;
          if (s.text.endsWith('시범이 끝났어요. 이제 직접 해 봐요.')) ends++;
        }
        if (s.kind === 'ok') console.log('  흠: 시범이 마침이 됨');
        if (ends) {
          await wait(1500);
          const e = await status();
          if (e.text !== was) console.log('  흠: 끝난 뒤 글이 바뀜 |', e.text);
          break;
        }
        await wait(120);
      }
      if (!ends) console.log('  흠: 시범이 끝나지 않음');
      console.log('DEMO', last, ((Date.now() - t0) / 1000).toFixed(1), '초');
    } else if (op === 'cut') {
      // 시범 도중(값 = 기다릴 ms, 여럿이면 쉼표) 보이는 조작을 하나씩 눌러 끼어든다: 멈춘 까닭 글이 남는지, 마침이 되지 않는지
      const times = (arg || '1500,6000').split(',').map(Number);
      let n = 0;
      for (const ms of times) {
        await click('demo');
        await wait(ms);
        const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button[data-k], .mk-exp input[data-k], .mk-exp-seg button')].filter((b) => b.offsetParent && !b.disabled && !/^(more:|demo)/.test(b.dataset.k ?? '')).map((b) => b.dataset.k ?? `seg:${b.textContent}`));
        for (const k of keys) {
          await click('demo');
          await wait(ms);
          const name = k.startsWith('seg:') ? k : await page.evaluate((q) => document.querySelector(`.mk-exp [data-k="${q}"]`)?.textContent || q, k);
          try {
            if (k.startsWith('seg:')) await page.locator('.mk-exp-seg button', { hasText: k.slice(4) }).first().click();
            else if (await page.evaluate((q) => document.querySelector(`.mk-exp [data-k="${q}"]`)?.tagName === 'INPUT', k)) {
              await page.locator(`.mk-exp input[data-k="${k}"]`).focus();
              await page.keyboard.press('ArrowRight');
            } else await click(k);
          } catch {
            console.log('  (단추가 없어짐)', k);
            continue;
          }
          await wait(250);
          const s = await status();
          await wait(700);
          const later = await status();
          const bad = !/처음으로 돌아왔어요/.test(s.text) ? '흠: 까닭 없음 ' : s.kind === 'ok' ? '흠: 마침 ' : later.text !== s.text && !/처음으로 돌아왔어요/.test(later.text) ? '흠: 글이 사라짐 ' : '';
          console.log(` ${ms}`, k, `「${name.slice(0, 16)}」`, bad, s.kind, '|', s.text, s.tip ? `| ${s.tip.slice(0, 24)} * ${s.lit}` : '');
          n++;
        }
        if (await page.evaluate(() => document.querySelectorAll('.mk-exp-seg button')[1]?.classList.contains('is-on'))) await page.locator('.mk-exp-seg button').first().click();
      }
      console.log('CUT', last, n, '번');
    } else if (op === 'matrix') {
      // 큰 돌 옮기기의 모든 갈래를 실제 단추로 눌러, 코드와 따로 적어 둔 기대표(필요한 사람 몫, 틀린 까닭의 앞말)와 견준다
      const ARM = [4, 6, 12, 24, 48];
      const HAUL = [[8, 6, 6, '모래 길에서 쓰는'], [10, '굴림대는 고른 길', '땅이 울퉁불퉁해서', '모래 길에서 쓰는'], [12, '굴림대가 무른 모래', '무른 모래에는', 6]];
      const PULL = [[13, 14, 18], [7, 8, 12], [4, 5, 9]];
      const FEW = ['필요한 힘보다 끄는', '울퉁불퉁한 땅에', '마른 모래가'];
      let bad = 0;
      let n = 0;
      const R = () => page.evaluate(() => window.__stone.dev.report['stone-move']());
      const crew = async (v) => {
        await page.locator('.mk-exp input[data-k="crew"]').focus();
        for (let q = 0; q < 14; q++) {
          const c = (await R()).crew;
          if (c === v) break;
          await page.keyboard.press(c < v ? 'ArrowRight' : 'ArrowLeft');
        }
      };
      const settle = async () => {
        await page.waitForFunction(() => !window.__stone.dev.report['stone-move']().job, null, { timeout: 20000 });
        await wait(60);
        return [await R(), await status()];
      };
      const check = (name, ok, r, s) => {
        n++;
        if (!ok) bad++;
        console.log(ok ? '  맞음' : '  어긋남', name, `단계${r.stage} 필요${r.need}`, s.kind, '|', s.text.slice(0, 60));
      };
      const [part] = [arg || '0'];
      await page.evaluate(() => (window.__stone.dev.fast = 8));
      await page.locator('.mk-exp-seg button', { hasText: '보통' }).first().click();
      const lift = async () => {
        await click('reset');
        await crew(12);
        await click('arm0');
        await click('press');
        await settle();
      };
      if (part === '0')
        for (let a = 0; a < 5; a++)
          for (const c of [4, ARM[a] - 1, ARM[a], 12].filter((v, q, l) => v >= 4 && v <= 12 && l.indexOf(v) === q)) {
            await click('reset');
            await crew(c);
            await click(`arm${a}`);
            const need = (await R()).need;
            await click('press');
            const [r, s] = await settle();
            const can = c >= ARM[a];
            check(`지레${a} 사람${c}`, need === ARM[a] && (can ? r.stage === 1 && s.text.startsWith('양쪽을 차례로') : r.stage === 0 && s.kind === 'bad' && s.text.startsWith(a > 2 ? '받침점이 돌에서 멀어' : '필요한 힘보다')), { ...r, need }, s);
          }
      if (part === '1')
        for (let d = 0; d < 3; d++)
          for (let w = 0; w < 4; w++) {
            const e = HAUL[d][w];
            await lift();
            await click(`road${d}`);
            await click(`way${w}`);
            if (typeof e === 'string') {
              await click('haul');
              const [r, s] = await settle();
              check(`길${d} 방법${w}`, r.stage === 1 && s.kind === 'bad' && s.text.startsWith(e), r, s);
              continue;
            }
            const need = (await R()).need;
            await crew(e - 1);
            await click('haul');
            let [r, s] = await settle();
            check(`길${d} 방법${w} 사람${e - 1}`, need === e && r.stage === 1 && s.kind === 'bad' && s.text.startsWith(FEW[w === 3 ? 0 : d]), r, s);
            await crew(e);
            await click('haul');
            [r, s] = await settle();
            check(`길${d} 방법${w} 사람${e}`, r.stage === 2 && s.kind === 'info', { ...r, need }, s);
          }
      if (part === '2')
        for (let d = 0; d < 3; d++)
          for (let w = 0; w < 3; w++) {
            const e = PULL[d][w];
            await lift();
            await click('way1');
            await click('haul');
            await settle();
            await click(`ramp${d}`);
            await click(`top${w}`);
            const need = (await R()).need;
            const why = d === 0 ? '비탈이 가팔라서' : w === 2 ? '비탈 겉이' : d === 2 ? '필요한 힘보다 끄는 사람이 적어요. 사람을 늘리거나 비탈 겉에' : '필요한 힘보다 끄는 사람이 적어요. 사람을 늘리거나 비탈을';
            let r;
            let s;
            if (e > 4) {
              await crew(Math.min(12, e - 1));
              await click('pull');
              [r, s] = await settle();
              check(`비탈${d} 겉${w} 사람${Math.min(12, e - 1)}`, need === e && r.stage === 2 && s.kind === 'bad' && s.text.startsWith(why), r, s);
            }
            if (e <= 12) {
              await crew(e);
              await click('pull');
              [r, s] = await settle();
              check(`비탈${d} 겉${w} 사람${e}`, need === e && r.stage === 3 && s.text.startsWith('덮개돌이 받침돌 위에 올랐어요'), { ...r, need }, s);
            }
          }
      await page.evaluate(() => (window.__stone.dev.fast = 1));
      console.log('MATRIX', part, n, '갈래, 어긋남', bad);
    } else if (op === 'asks') {
      // 이어지는 물음을 답 차례(012 또는 210)대로 맞을 때까지 눌러 끝까지: 두 차례로 돌리면 틀린 까닭이 모두 나온다
      for (let n = 0; n < 40; n++) {
        const s0 = await status();
        const left = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="ans"]')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.dataset.k));
        if (!left.length) break;
        const k = [...(arg || '012')].map((x) => `ans${x}`).find((x) => left.includes(x) && !(globalThis.tried ??= new Set()).has(s0.tip + x));
        if (!k) break;
        globalThis.tried.add(s0.tip + k);
        await click(k);
        await wait(200);
        const s = await status();
        console.log('  답', k, s.kind, '|', s.text, s.kind === 'bad' ? '' : `|| ${s0.tip}`);
      }
      globalThis.tried = new Set();
    } else if (op === 'auto') {
      for (const a of arg.split(',')) {
        await click(`ans${a}`);
        const s = await status();
        console.log('  답', a, s.kind, '|', s.text.slice(0, 90));
      }
    } else if (op === 'res') {
      const [key, sec] = arg.split('=');
      let s = await status();
      for (let q = 0; q < (Number(sec) || 20) * 5 && s.kind !== key; q++) {
        await wait(200);
        s = await status();
      }
      console.log(`RES ${s.kind === key ? '' : '안 나옴 '}${key}`, '|', s.text);
    } else if (op === 'say') {
      const s = await status();
      console.log('SAY', s.kind, '|', s.text, s.tip ? `| 말풍선: ${s.tip}` : '', s.lit.length ? `| 반짝임: ${s.lit}` : '');
    } else if (op === 'rep') console.log('REP', arg, round(await page.evaluate((x) => window.__stone.dev.report[x]?.() ?? null, full(arg))));
    else if (op === 'dump')
      console.log(
        'DUMP',
        await page.evaluate((len) => {
          const ex = document.querySelector('.mk-exp');
          if (!ex) return 'no panel';
          const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.getAttribute('data-k') ?? ''} ${b.textContent.trim().slice(0, 24)}${b.disabled ? ' (x)' : ''}${b.classList.contains('stn-blink') ? ' *' : ''}]`);
          return `${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, len)}`;
        }, Number(arg) || 420)
      );
    else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'fast') await page.evaluate((v) => window.__stone && (window.__stone.dev.fast = v), Number(arg));
    else if (op === 'close') {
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
      await wait(400);
      console.log('WALK', k, ms, JSON.stringify(await page.evaluate(() => window.__museum.state().player)));
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'door') {
      const has = await page.evaluate((to) => {
        const d = window.__museum.state().doors.find((x) => x.to === to);
        if (d) window.__museum.place(d.x, d.z, d.yaw);
        return !!d;
      }, arg);
      if (!has) throw new Error('없는 문 ' + arg);
      await wait(900);
      await page.keyboard.press('e');
      await ready(arg).catch(() => console.log('문을 지나지 못함', arg));
      await wait(1200);
      console.log('DOOR', arg, JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player, hash: location.hash }))));
    } else if (op === 'quiz') {
      for (let q = 0; q < 6; q++) {
        const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
        await opts.first().waitFor();
        await opts.nth(arg ? Number(arg[q]) - 1 : 0).click();
        await wait(400);
        const right = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent).findIndex((b) => b.classList.contains('is-right')) + 1);
        console.log(`  Q${q + 1} 고름 ${arg?.[q] ?? 1} 정답 ${right}`);
        const next = page.locator('button.mk-btn-primary');
        if (await next.count()) await next.first().click();
        await wait(500);
      }
      await shot('quiz-end');
    } else if (op === 'more') {
      const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="more:"]')].map((e) => [e.getAttribute('data-k'), e.textContent.trim()]));
      const here = page.url();
      for (const [k, text] of keys) {
        await click(k);
        await wait(3500);
        console.log('MORE', `「${text}」`, '→', await page.evaluate(() => `${location.hash} | ${window.__museum?.state().hall}`));
        await page.goto(here, { waitUntil: 'load' });
        await page.reload({ waitUntil: 'load' });
        await ready('stone');
        await wait(500);
        await page.evaluate((x) => (window.__museum.goto(x), window.__museum.open(x)), last);
        await wait(1500);
      }
      if (!keys.length) console.log('MORE 없음');
    } else if (op === 'entry') {
      await page.evaluate((x) => window.__museum.goto(x), full(arg));
      await wait(4000);
      const r = await page.evaluate(
        (x) =>
          new Promise((ok) => {
            const f = [];
            const s = performance.now();
            let was = s;
            window.__museum.open(x);
            const sync = performance.now() - s;
            const tick = () => {
              const n = performance.now();
              f.push([Math.round(n - was), Math.round(n - s)]);
              was = n;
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
        for (const z of [-4.6, 0, 4.4])
          for (let x = -26; x <= 26; x += 5.2)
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
    } else if (op === 'allopen') {
      for (const id of await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s))) {
        await page.evaluate((x) => (window.__museum.goto(x), window.__museum.open(x)), id);
        await wait(1900);
        console.log('OPEN', id, JSON.stringify(await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal') }))));
        if (arg) await shot(`${arg}-${id.replace('stone-', '')}`);
        await page.keyboard.press('Escape');
        await wait(700);
      }
    } else if (op === 'leak') {
      const [list, n] = arg.split('=');
      const all = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      const ids = list === 'all' ? all : list.split(',').map(full);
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
              const v = window.__museum.info();
              const own = new Set();
              window.__stone?.kit.root.traverse((o) => o.geometry && own.add(o.geometry));
              return { 관의모양: own.size, 모양: v.geometries, 그림: v.textures, 프로그램: v.programs, 문서마디: document.querySelectorAll('*').length };
            })
          )
        );
      }
    } else if (op === 'quick') {
      for (const ms of arg.split(',').map(Number)) {
        await page.evaluate((r) => (location.hash = `${r}/stone`), ROUTE);
        await page.waitForFunction(() => window.__museum?.state().hall === 'stone' && window.__stone, null, { timeout: 60000 }).catch(() => console.log('QUICK 못 들어감'));
        await wait(ms);
        await page.evaluate((r) => (location.hash = r), ROUTE);
        await page.waitForFunction(() => window.__museum?.state().hall === 'lobby', null, { timeout: 60000 }).catch(() => console.log('QUICK 못 나감'));
        await wait(1200);
        console.log('QUICK', ms, '오류', errors.length, '남은 창 표시', await page.evaluate(() => `${typeof window.__stone} / ${JSON.stringify([window.__museum.info().geometries, window.__museum.info().textures])}`));
      }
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
              .map((e) => `${e.tagName}.${e.className}:${(e.textContent || '').slice(0, 20)}`);
            return { panel: [r.left, r.top, r.width, r.height].map(Math.round), scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.slice(0, 8) };
          })
        )
      );
    } else if (op === 'body') console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600));
    else if (op === 'state') console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 700));
    else if (op === 'stations') console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations)));
    else if (op === 'eval') console.log('EVAL', JSON.stringify(await page.evaluate(arg)));
    else throw new Error('모르는 명령 ' + op);
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + [...new Set(errors)].join('\n') : 'no console errors');
await browser.close();
