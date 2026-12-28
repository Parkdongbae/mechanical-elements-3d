// 인공지능 관(comm/ai)과 통신 박물관 로비 검증(tech-manu-chip-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-comm-ai-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>(창 안 단추를 실제 마우스로) | ks:<data-k,data-k,…> | seg:<글>(쉬움/보통) | res:<ok|bad|info>[=<초>] | text:<글>[=<초>](결과 줄에 그 글이 나올 때까지)
//        | no:<글>(결과 줄에 그 글이 없어야 한다) | is:<ok|bad|info|없음>(지금 결과 줄의 꼴)
//        | s:<data-k>=<값>(슬라이더를 실제 마우스로 끌고, 남은 차이는 화살표 글쇠로) | rep:<검사 이름>(window.__ai.dev.report 한 번) | dump[:글자수] | overlap | fast:<배속>
//        | key:<글쇠> | wait:<ms> | shot:<이름> | close | goto:<id> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top
//        | sweep(걷는 자리 여덟 방향 + 위 시점의 그리기 호출) | entry:<id>(진입 때 가장 긴 프레임) | allopen | door:<to> | doors(문을 하나씩 실제로 지나가 본다) | quiz:<번호들> | more
//        | leak:<id 끝,id 끝|all>=<번> | quick:<ms,ms,…> | state | stations | body | eval:<식>
//        | dry(글 초안 docs/tech-text/comm/ai.md 의 기대표와 logic.ts 의 셈을 모두 대조)
//  HALL=ai(기본) | lobby | mobile, 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/comm-ai-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'ai';
const PRE = process.env.SHOT ?? 'comm-ai';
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
const hash = (h) => '#/tech/comm' + (h === 'lobby' ? '' : '/' + h);
await page.goto(BASE + hash(HALL), { waitUntil: 'load', timeout: 120000 });
const readyIn = (h, ms = 90000) => page.waitForFunction((x) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === x && !document.querySelector('.mk-fade.is-on'), h, { timeout: ms });
try {
  await readyIn(HALL);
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
  console.log('shot', file, 'calls', info?.calls, '|', (await statusText()).slice(0, 260));
};
const until = async (sec, f) => {
  for (let k = 0; k < sec * 5; k++) {
    if (await f()) return true;
    await wait(200);
  }
  return false;
};
let lastOpen = '';
let fails = 0;
const say = (ok, ...a) => {
  if (!ok) fails++;
  console.log(ok ? '  맞음' : '  ✗ 다름', ...a);
};

const OPS = {
  async open(arg) {
    lastOpen = arg;
    if (await page.evaluate(() => !!document.querySelector('.mk-exp'))) {
      await page.keyboard.press('Escape');
      await wait(900);
    }
    await page.evaluate((id) => window.__museum.goto(id), arg);
    await wait(500);
    await page.evaluate((id) => window.__museum.open(id), arg);
    await wait(touch ? 4000 : 1800);
  },
  async k(arg) {
    const at = () =>
      page.evaluate((q) => {
        const e = document.querySelector(q);
        if (!e || !e.offsetParent) return null;
        e.scrollIntoView({ block: 'center' });
        const b = e.getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      }, `.mk-exp [data-k="${arg}"]`);
    if (!(await at())) throw new Error('없음 ' + arg);
    await wait(100);
    const p = await at();
    await page.mouse.click(p[0], p[1]);
    await wait(180);
  },
  async ks(arg) {
    for (const x of arg.split(',')) await OPS.k(x);
  },
  async seg(arg) {
    await page.locator('.mk-exp-seg button', { hasText: arg }).first().click();
    await wait(400);
  },
  async res(arg) {
    const [key, sec] = arg.split('=');
    const hit = await until(Number(sec) || 15, () => page.evaluate((x) => !!document.querySelector(x)?.textContent?.trim(), `.mk-exp .aih-res.${key}`));
    if (!hit) fails++;
    console.log(`RES ${hit ? '' : '✗ 안 나옴 '}${key}`, '|', await statusText());
  },
  async is(arg) {
    const kind = await page.evaluate(() => {
      const e = document.querySelector('.mk-exp .aih-res');
      return e && e.textContent.trim() ? e.className.replace('aih-res', '').trim() : '없음';
    });
    if (kind !== arg) fails++;
    console.log(`IS ${kind === arg ? '' : `✗ ${arg} 이어야 하는데 `}${kind}`, '|', await statusText());
  },
  async text(arg) {
    const [key, sec] = arg.split('=');
    const hit = await until(Number(sec) || 15, async () => (await statusText()).includes(key));
    if (!hit) fails++;
    console.log(`TEXT ${hit ? '' : '✗ 안 나옴 '}${key}`, '|', await statusText());
  },
  async no(arg) {
    const t = await statusText();
    if (t.includes(arg)) fails++;
    console.log(`NO ${t.includes(arg) ? '✗ 있음 ' : ''}${arg}`, '|', t);
  },
  async s(arg) {
    const [n, v] = arg.split('=');
    const loc = page.locator(`.mk-exp input[data-k="${n}"]`).first();
    const at = () => loc.evaluate((e) => [Number(e.min), Number(e.max), Number(e.value), Number(e.step) || 1]);
    await loc.scrollIntoViewIfNeeded();
    await wait(200);
    const b = await loc.boundingBox();
    const [lo, hi, v0, step] = await at();
    const x = (q) => b.x + 8 + ((q - lo) / (hi - lo)) * (b.width - 16);
    const y = b.y + b.height / 2;
    await page.mouse.move(x(v0), y);
    await page.mouse.down();
    await page.mouse.move(x(Number(v)), y, { steps: 6 });
    await page.mouse.up();
    for (let q = 0; q < 12; q++) {
      const was = (await at())[2];
      const d = Number(v) - was;
      if (Math.abs(d) < step / 2) break;
      await page.keyboard.press(d > 0 ? 'ArrowRight' : 'ArrowLeft');
      if ((await at())[2] === was) break;
    }
    await wait(150);
    console.log('SLIDE', n, v0, '→', (await at())[2], '|', await statusText());
  },
  async rep(arg) {
    const r = await page.evaluate((x) => JSON.parse(JSON.stringify(window.__ai.dev.report[x]?.() ?? null)), arg);
    console.log('REP', arg, JSON.stringify(r, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v))?.slice(0, 1200));
  },
  async fast(arg) {
    await page.evaluate((v) => (window.__ai.dev.fast = v), Number(arg));
  },
  async key(arg) {
    await page.keyboard.press(arg);
    await wait(400);
  },
  wait: (arg) => wait(Number(arg)),
  shot,
  async close() {
    await page.keyboard.press('Escape');
    await wait(900);
  },
  async goto(arg) {
    await page.evaluate((id) => window.__museum.goto(id), arg);
    await wait(1500);
  },
  async place(arg) {
    await page.evaluate(([a, b, c]) => window.__museum.place(a, b, c), arg.split(',').map(Number));
    await wait(900);
  },
  async walk(arg) {
    const [k, ms] = arg.split('=');
    await page.keyboard.down(k);
    await wait(Number(ms));
    await page.keyboard.up(k);
    await wait(500);
    console.log('WALK', JSON.stringify(await page.evaluate(() => window.__museum.state().player)));
  },
  async view(arg) {
    const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
    await wait(1300);
  },
  top: () => OPS.view('0,42,0.01>0,0,0'),
  async dump(arg) {
    console.log(
      'DUMP',
      await page.evaluate((len) => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return 'no panel';
        const btns = [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.getAttribute('data-k') ?? ''} ${b.textContent.trim().slice(0, 24)}${b.disabled ? ' (x)' : ''}${b.className ? ' .' + b.className : ''}]`);
        return `${btns.join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, len)}`;
      }, Number(arg) || 420)
    );
  },
  async overlap() {
    const r = await page.evaluate(() => {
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
    });
    if (r && (r.bad.length || r.scrollW > r.innerWidth)) fails++;
    console.log('OVER', JSON.stringify(r));
  },
  async entry(arg) {
    await page.evaluate((x) => window.__museum.goto(x), arg);
    await wait(3000);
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
  },
  async sweep() {
    const r = await page.evaluate(async (lobby) => {
      const f = () => new Promise((q) => requestAnimationFrame(q));
      const out = [];
      const spots = [];
      if (lobby) for (const [rr, n] of [[6, 6], [9.5, 10], [12.5, 10]]) for (let i = 0; i < n; i++) spots.push([Math.cos((i / n) * 2 * Math.PI) * rr, Math.sin((i / n) * 2 * Math.PI) * rr]);
      else for (const z of [-4.4, 0, 4.2]) for (let x = -23; x <= 23.5; x += 5.8) spots.push([x, z]);
      for (const [x, z] of spots)
        for (let k = 0; k < 8; k++) {
          window.__museum.place(x, z, (k * Math.PI) / 4);
          await f();
          await f();
          await f();
          out.push([window.__museum.info()?.calls ?? 0, Math.round(x * 10) / 10, Math.round(z * 10) / 10, k * 45]);
        }
      return out.sort((a, b) => b[0] - a[0]).slice(0, 6);
    }, HALL === 'lobby');
    console.log('SWEEP [호출, x, z, 방향]', JSON.stringify(r));
    for (const v of HALL === 'lobby' ? ['0,6.4,11.5>0,1.6,0', '0,24,0.01>0,0,0', '0,3,13>0,2.5,-10'] : ['0,42,0.01>0,0,0', '0,30,26>0,0,0', '-22,5.4,0>25,0,0', '22,5.4,0>-25,0,0']) {
      await OPS.view(v);
      console.log('  VIEW', v, await page.evaluate(() => window.__museum.info()?.calls));
    }
  },
  async allopen() {
    const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
    for (const id of ids) {
      await page.evaluate((x) => (window.__museum.goto(x), window.__museum.open(x)), id);
      await wait(1500);
      console.log('OPEN', id, JSON.stringify(await page.evaluate(() => ({ calls: window.__museum.info()?.calls, panel: !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal') }))));
      await page.keyboard.press('Escape');
      await wait(700);
    }
  },
  async leak(arg) {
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
            const own = new Set();
            window.__ai?.kit.root.traverse((o) => o.geometry && own.add(o.geometry));
            return { 관의모양: own.size, 모양: i.geometries, 그림: i.textures, 프로그램: i.programs, 문서마디: document.querySelectorAll('*').length, 힙: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
          })
        )
      );
    }
  },
  async quick(arg) {
    for (const ms of arg.split(',').map(Number)) {
      await page.evaluate(() => (location.hash = '#/tech/comm/ai'));
      await page.waitForFunction(() => window.__museum?.state().hall === 'ai' && window.__ai, null, { timeout: 60000 }).catch(() => console.log('QUICK 못 들어감'));
      await wait(ms);
      await page.evaluate(() => (location.hash = '#/tech/comm'));
      await page.waitForFunction(() => window.__museum?.state().hall === 'lobby', null, { timeout: 60000 }).catch(() => console.log('QUICK 못 나감'));
      await wait(1200);
      console.log('QUICK', ms, '오류', errors.length, '남은 고리', await page.evaluate(() => '__ai' in window), JSON.stringify(await page.evaluate(() => ({ 모양: window.__museum.info().geometries, 그림: window.__museum.info().textures }))));
    }
  },
  async door(arg) {
    await page.evaluate((to) => {
      const d = window.__museum.state().doors.find((x) => x.to === to);
      window.__museum.place(d.x, d.z, d.yaw);
    }, arg);
    await wait(900);
    await page.keyboard.press('e');
    await wait(5000);
    console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player }))));
  },
  async doors() {
    const list = await page.evaluate(() => window.__museum.state().doors);
    console.log('DOORS', JSON.stringify(list));
    for (const d of list) {
      if (d.to === 'home') continue;
      await page.evaluate((x) => window.__museum.place(x.x, x.z, x.yaw), d);
      await wait(700);
      await page.keyboard.press('e');
      const ok = await readyIn(d.to, 60000).then(() => true, () => false);
      say(ok, '문', d.to, '→', await page.evaluate(() => `${window.__museum.state().hall} ${location.hash}`));
      await page.evaluate((h) => (location.hash = h), hash(HALL));
      await readyIn(HALL, 60000);
      await wait(400);
    }
  },
  async quiz(arg) {
    for (let q = 0; q < 6; q++) {
      const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
      await opts.first().waitFor();
      await opts.nth(Number(arg[q] ?? 1) - 1).click();
      await wait(400);
      const right = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent).findIndex((b) => b.classList.contains('is-right')) + 1);
      console.log(`  Q${q + 1} 정답 ${right}`);
      const next = page.locator('button.mk-btn-primary');
      if (await next.count()) await next.first().click();
      await wait(500);
    }
    await shot('quiz-end');
  },
  async more() {
    const keys = await page.evaluate(() => [...document.querySelectorAll('.mk-exp [data-k^="more:"]')].map((e) => [e.getAttribute('data-k'), e.textContent.trim()]));
    const here = page.url();
    for (const [k, text] of keys) {
      await OPS.k(k);
      await wait(4000);
      console.log('MORE', k, `「${text}」`, '→', await page.evaluate(() => location.hash), '|', await page.evaluate(() => (document.title + ' / ' + document.body.innerText).replace(/\s+/g, ' ').slice(0, 160)));
      await page.goto(here, { waitUntil: 'load' });
      await page.reload({ waitUntil: 'load' });
      await readyIn('ai', 120000);
      await OPS.open(lastOpen);
    }
  },
  async dry() {
    // 셈은 화면과 떼어 logic.ts 한 파일에 있다. 개발 서버에서 그대로 불러와 부른다
    const r = await page.evaluate(async () => (await import('/src/tech/comm/halls/ai/logic.ts')).dry());
    const eq = (name, got, want) => {
      const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
      say(a === b, name, a.slice(0, 230), a === b ? '' : `← 기대 ${b}`);
    };
    // ai-rules
    eq('규칙 맞음', r.rules.map((q) => q.right), [5, 6, 6]);
    eq('규칙 틀린 것', r.rules.map((q) => q.wrong), [['낮은 컵'], [], []]);
    eq('규칙 꽃병', r.rules.map((q) => q.vase), ['컵', '컵', '접시']);
    // ai-learn
    eq('배운 카드·새 카드', r.learn, { old: 6, fresh: 5, wrong: ['낮은 컵'] });
    // ai-teach 마당 1
    eq('선 441가지 가운데 모두 가름', [r.line.all, r.line.good], [441, 57]);
    eq('선 보기', r.line.samples, [
      ['10,10', ['낮은 컵 1', '낮은 컵 2', '낮은 컵 3']],
      ['4,4', ['넓은 접시 3']],
      ['5,5', []],
      ['0,10', []],
      ['8,2', ['낮은 컵 2', '낮은 컵 3', '넓은 접시 3']]
    ]);
    eq('컵과 접시가 함께 틀리면 늘 왼끝이 더 높다', r.line.mixedDown, true);
    // 마당 2
    eq('묶음 400가지(모두 맞음·하나·둘 틀림·거리 같음)', r.sets.count, { all: 400, 0: 377, 1: 22, 2: 1, tie: 0 });
    eq('묶음 표', r.sets.table, [
      ['-', '-', '작은 접시 7/9', '오목한 접시+작은 접시 1/1'],
      ['-', '-', '-', '작은 접시 9/9'],
      ['-', '-', '-', '작은 접시 5/9'],
      ['낮은 컵 1/1', '-', '-', '-']
    ]);
    // 마당 3
    eq('묶음 ㉮', r.sets.a, { cup: '7.3,14.0', plate: '12.0,2.3', right: 5, wrong: [['낮은 컵', '7.2', '5.5']] });
    eq('묶음 ㉯', r.sets.b, { cup: '8.0,6.3', plate: '24.0,3.0', right: 4, wrong: [['오목한 접시', '8.1', '8.2'], ['작은 접시', '6.6', '11.0']] });
    eq('묶음 ㉰', r.sets.c, { cup: '8.0,9.3', plate: '16.3,2.7', right: 6, wrong: [] });
    eq('숟가락(㉰)', r.sets.spoon, ['컵', '8.4', '12.4']);
    // ai-bias
    eq('치우침 셈', r.bias.fit, [
      { snow: 6, shape: 6, pick: 'snow' },
      { snow: 4, shape: 6, pick: 'shape' }
    ]);
    eq('새 장면 답', r.bias.answers, [
      ['늑대', '썰매개', '늑대', '썰매개'],
      ['늑대', '늑대', '썰매개', '썰매개']
    ]);
    // ai-perceptron
    eq('퍼셉트론 바퀴', r.perceptron, [
      { fixes: 6, w: [1, 1, 1, -1, -1, -1], right: 0 },
      { fixes: 6, w: [2, 2, 2, -2, -2, -2], right: 0 },
      { fixes: 0, w: [2, 2, 2, -2, -2, -2], right: 6 }
    ]);
    // ai-layers
    eq('글자 표', r.layers.table, [
      ['ㄱ', [2, -2, 1], 'ㄱ'],
      ['ㄴ', [-2, 2, 1], 'ㄴ'],
      ['ㅁ', [0, 0, 3], 'ㅁ'],
      ['ㄱ-2', [1, -1, 0], 'ㄱ'],
      ['ㄱ-3', [0, 0, -1], '?'],
      ['ㄴ-7', [0, 0, -1], '?'],
      ['ㅁ-3', [-2, 2, 1], 'ㄴ'],
      ['ㅁ-7', [2, -2, 1], 'ㄱ'],
      ['모두', [0, 0, 3], 'ㅁ'],
      ['없음', [0, 0, -1], '?']
    ]);
    eq('칸 512가지', r.layers.count, { ㄱ: 78, ㄴ: 78, ㅁ: 34, '?': 322 });
    eq('ㅁ에서 하나 바꿔 답이 바뀌는 칸', r.layers.keys, [3, 7]);
    // ai-word
    eq('낱말 확률', r.word.table, {
      아침에: ['하늘이 1 33', '바람이 1 33', '해가 1 33'],
      낮에: ['하늘이 1 33', '바람이 1 33', '해가 1 33'],
      저녁에: ['하늘이 2 50', '바람이 1 25', '달이 1 25'],
      하늘이: ['맑아요 3 75', '흐려요 1 25'],
      바람이: ['불어요 2 67', '멈춰요 1 33'],
      해가: ['보여요 2 100'],
      달이: ['보여요 1 100']
    });
    eq('만들 수 있는 문장 수', r.word.all, 15);
    eq('배운 문장에 없는 것', r.word.unseen, ['낮에 바람이 멈춰요', '낮에 하늘이 흐려요', '아침에 바람이 멈춰요', '아침에 하늘이 흐려요', '저녁에 바람이 불어요']);
    // ai-picture
    eq('남은 잡음', r.picture.left, [
      [32, 24, 16, 8, 0],
      [32, 24, 16, 8, 0]
    ]);
    eq('두 처음 판이 서로 다름', r.picture.differ, true);
    // ai-balance
    eq('저울(없음·왼쪽·오른쪽·둘)', r.balance, [0, 1, -1, 0]);
    console.log('DRY', fails ? `✗ 다른 것 ${fails}` : '모두 맞음');
  },
  state: async () => console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 900)),
  stations: async () => console.log('STATIONS', JSON.stringify(await page.evaluate(() => window.__museum.state().stations))),
  body: async (arg) => console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(arg) || 600)),
  eval: async (arg) => console.log('EVAL', JSON.stringify(await page.evaluate(arg)))
};

try {
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    if (!OPS[op]) throw new Error('모르는 명령 ' + op);
    await OPS[op](i < 0 ? '' : cmd.slice(i + 1));
  }
} catch (e) {
  fails++;
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/${PRE}-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors', fails ? `| ✗ ${fails}` : '');
await browser.close();
