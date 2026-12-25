// 기술과 사회 박물관 로비 촬영·검증: node scripts/tech-soc-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|gears|all]
// 그림은 shots/tech/socl-*.png. 장면마다 그리기 호출 수, 연표 카드 20장·견줌 벽·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복을 확인하고,
// 톱니 맞물림(window.__socGears — 개발 서버에서만: 이웃 축 거리 오차·이 위상 오차·파고든 점 수·이웃 아닌 바퀴 틈)을 여러 때에 재고,
// 맞물린 곳을 가까이 시간 차를 두고 찍는다. 끝에 콘솔 오류를 모아 출력한다(scripts/tech-inv-lobby-verify.mjs 와 같은 띄우기).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const envArg = process.argv[2] ?? 'both';
const what = process.argv[3] ?? 'all';
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];
const fails = [];
const check = (ok, msg) => {
  console.log(ok ? 'OK  ' : 'FAIL', msg);
  if (!ok) fails.push(msg);
};

async function open(hash, env, W = 1280, H = 800) {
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
  page.on('pageerror', (e) => errors.push(`[${hash}] ${e}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[${hash}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${hash}] ${m.text()}`);
  });
  await page.addInitScript(
    (t) => {
      try {
        const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
        s.quality = 'high';
        s.theme = t.theme;
        localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
        if (!sessionStorage.getItem('tech-env-init')) {
          sessionStorage.setItem('tech-env-init', '1');
          localStorage.setItem('musk-theme-v1', t.env);
        }
      } catch {}
    },
    { env: env === 'dark' ? 'dark' : 'bright', theme: env === 'dark' ? 'dark' : 'light' }
  );
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

async function ready(page, want, museum) {
  await page
    .waitForFunction(
      ([h, m]) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && window.__museum.state().museum === m && !document.querySelector('.mk-fade.is-on'),
      [want, museum],
      { timeout: 90000 }
    )
    .catch(async (e) => {
      await page.screenshot({ path: 'shots/tech/socl-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/socl-${name}.png`;
  await p.screenshot({ path: file });
  console.log('shot', file);
};
const callLog = [];
async function calls(p, label) {
  await p.waitForTimeout(500);
  const i = await p.evaluate(() => window.__museum?.info());
  const f = await p.evaluate(async () => {
    window.__museum?.frames(true);
    await new Promise((r) => setTimeout(r, 1200));
    return window.__museum?.frames(false);
  });
  console.log('calls', label, i?.calls, 'tris', i?.triangles, 'frames', JSON.stringify(f));
  callLog.push([label, i?.calls ?? 0]);
  if (!label.startsWith('regress')) check((i?.calls ?? 999) < 250, `그리기 호출 250 미만: ${label} = ${i?.calls}`);
}
async function cam(p, pos, target) {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(900);
}
async function panelCheck(p, label) {
  await p.waitForTimeout(500);
  const m = await p.evaluate(() => {
    const panel = document.querySelector('.mk-exp');
    const r = panel?.getBoundingClientRect();
    const over = [...(panel?.querySelectorAll('*') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && !e.classList.contains('tm-years')).map((e) => e.className || e.tagName);
    return { panel: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth, overX: over.slice(0, 6) };
  });
  console.log('panel', label, JSON.stringify(m));
  const ok = !!m.panel && m.panel[0] >= -1 && m.panel[2] <= m.vw + 1 && m.panel[1] >= -1 && m.panel[3] <= m.vh + 1 && m.docW <= m.vw + 1 && !m.overX.length;
  check(ok, `창이 화면 안·가로 넘침 없음: ${label}`);
}
async function openExp(p, id, label, after) {
  await p.evaluate((x) => window.__museum.goto(x), id);
  await p.waitForTimeout(600);
  await p.evaluate((x) => window.__museum.open(x), id);
  await p.waitForTimeout(process.env.WAIT ? +process.env.WAIT : 1900);
  if (after) await after();
  await panelCheck(p, label);
  await shot(p, label);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
}
const text = (p, sel) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel);

/** 맞물림 재기: 이웃 축 거리 오차·위상 오차의 가장 큰 값, 파고든 점 수의 합, 이웃 아닌 바퀴 가장 좁은 틈 */
async function gearCheck(p, label) {
  const r = await p.evaluate(() => (window.__socGears ? window.__socGears() : null));
  if (!r) {
    check(false, `맞물림 검사 훅이 없음(${label})`);
    return null;
  }
  const distErr = Math.max(...r.pairs.map((q) => q.distErr));
  const phaseErr = Math.max(...r.pairs.map((q) => q.phaseErr));
  const inside = r.pairs.reduce((s, q) => s + q.inside, 0);
  console.log('gears', label, JSON.stringify({ phi: +r.phi.toFixed(3), distErr: +distErr.toExponential(2), phaseErr: +phaseErr.toExponential(2), inside, minGap: +r.minGap.toFixed(3) }));
  check(distErr < 1e-6 && phaseErr < 1e-6 && inside === 0 && r.minGap > 0.05, `맞물림(${label}): 축 거리·위상 오차 0, 파고든 점 0, 이웃 아닌 틈 > 5 cm`);
  return r;
}

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const WZ = -14;

if (what === 'all' || what === 'gears') {
  // 톱니 맞물림: 여러 때(손잡이 전·후)에 재고, 맞물린 곳 세 군데를 시간 차를 두고 가까이 찍는다
  const p = await open('#/tech/soc', 'bright');
  await ready(p, 'lobby', 'tech-soc');
  await p.evaluate(() => window.__museum.hud(false));
  const g0 = await gearCheck(p, 't0');
  const spots = [
    ['m01', [-10.07, 2.1, WZ + 1.6], [-10.07, 2.1, WZ]],
    ['m07', [-6.9, 1.85, WZ + 1.5], [-6.9, 2.1, WZ]],
    ['m14', [3.2, 2.05, WZ + 1.5], [3.2, 2.1, WZ]]
  ];
  for (const [n, a, b] of spots) {
    await cam(p, a, b);
    await shot(p, `gear-${n}-a`);
  }
  await p.waitForTimeout(4000);
  await gearCheck(p, 't+4s');
  for (const [n, a, b] of spots) {
    await cam(p, a, b);
    await shot(p, `gear-${n}-b`);
  }
  // 손잡이
  await p.evaluate(() => window.__museum.hud(true));
  await p.evaluate(() => window.__museum.goto('crank'));
  await p.waitForTimeout(500);
  const before = (await p.evaluate(() => window.__socGears?.().phi)) ?? 0;
  await p.waitForTimeout(1000);
  const mid = (await p.evaluate(() => window.__socGears?.().phi)) ?? 0;
  await p.evaluate(() => window.__museum.open('crank'));
  await p.waitForTimeout(1000);
  const after = (await p.evaluate(() => window.__socGears?.().phi)) ?? 0;
  const tg = await text(p, '#toast');
  console.log('crank speed', (mid - before).toFixed(3), '→', (after - mid).toFixed(3), tg);
  check(after - mid > (mid - before) * 2.5 && /함께/.test(tg), `손잡이를 돌리면 빨라짐 (${(mid - before).toFixed(3)} → ${(after - mid).toFixed(3)} rad/s)`);
  await p.evaluate(() => window.__museum.hud(false));
  await cam(p, [-10.0, 1.9, WZ + 3.2], [-10.0, 1.9, WZ]);
  await shot(p, 'gear-crank');
  await gearCheck(p, 'crank');
  await p.waitForTimeout(6000);
  const late = await gearCheck(p, 'crank+7s');
  const slow = (await p.evaluate(async () => {
    const a = window.__socGears().phi;
    await new Promise((r) => setTimeout(r, 1000));
    return window.__socGears().phi - a;
  })) ?? 0;
  console.log('after crank settle', slow.toFixed(3), late?.phi);
  check(slow < (after - mid) * 0.6, `손잡이 뒤 다시 느려짐 (${slow.toFixed(3)} rad/s)`);
  await p.close();
}

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/soc', env);
    await ready(p, 'lobby', 'tech-soc');
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const ids = s.interactables?.map((i) => i.id) ?? [];
    check(['station:timeline', 'station:compare', 'station:people', 'talk:guide', 'door:home', 'crank', 'soon:meaning', 'soon:change', 'soon:standard', 'soon:solve'].every((x) => ids.includes(x)), '전시대·문·손잡이 말풍선이 모두 있음');
    check(Array.from({ length: 20 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '톱니 카드 말풍선 20개');
    const views = [
      ['top', [0, 34, 0.01], [0, 0, 0]],
      ['wide', [0, 6.5, 13], [0, 2.2, -10]],
      ['aisle', [0, 1.6, 4], [0, 2.0, -14]],
      // 걷는 눈높이로 톱니 앞을 왼쪽에서 오른쪽으로
      ['walk-w', [-8.6, 1.6, -10.2], [-8.6, 2.0, -14]],
      ['walk-wc', [-4.2, 1.6, -10.4], [-4.2, 2.0, -14]],
      ['walk-c', [0, 1.6, -10.4], [0, 2.0, -14]],
      ['walk-ec', [4.4, 1.6, -10.4], [4.4, 2.0, -14]],
      ['walk-e', [8.6, 1.6, -10.2], [8.6, 2.0, -14]],
      ['walk-side', [-10.5, 1.6, -9.5], [2, 2.0, -13.6]],
      ['walk-low', [1.5, 1.1, -11.2], [1.5, 1.8, -14]],
      ['westdoors', [-4, 2.2, -1.5], [-12, 2.0, -1.5]],
      ['eastdoors', [4, 2.2, -1.5], [12, 2.0, -1.5]],
      ['compare', [-6.4, 2.6, 9.4], [-12, 2.5, 9.4]],
      ['people', [6.4, 2.6, 9.4], [12, 2.5, 9.4]],
      ['entrance', [0, 2.2, 13.4], [0, 1.4, 6]],
      ['frame', [-2.0, 1.95, 9.1], [-4.4, 1.95, 7.2]],
      ['controls', [2.0, 1.95, 9.1], [4.4, 1.95, 7.2]],
      ['doorside-w', [-7.5, 1.6, -1.5], [-12, 1.6, -1.5]],
      ['gear-high', [-0.7, 1.6, -11.0], [-0.7, 2.6, -14]],
      ['plaza', [-9, 2.4, 9], [3, 1.4, -6]],
      ['south', [0, 3.2, 2], [0, 3.6, 14]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'aisle', 'walk-w', 'walk-c', 'walk-e', 'walk-side', 'walk-low', 'plaza'].includes(n)) await calls(p, `${env} ${n}`);
      await shot(p, `${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 12.4, Math.PI));
    await p.waitForTimeout(500);
    if (!ONLY || ONLY.includes('exp')) {
      // 연표 카드 20장: 연도 단추를 하나씩 눌러 카드 글이 바뀌는지
      await p.evaluate(() => window.__museum.goto('timeline'));
      await p.waitForTimeout(600);
      await p.evaluate(() => window.__museum.open('timeline'));
      await p.waitForTimeout(1900);
      const n = await p.evaluate(() => document.querySelectorAll('.tm-years button').length);
      check(n === 20, `연도 단추 20개 (${n})`);
      const seen = new Set();
      const cardTexts = [];
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(k % 5 === 0 ? 1300 : 350);
        const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        cardTexts.push(card);
        const hasGo = /이어지는 관/.test(card) && /그래서/.test(card);
        if (!hasGo) check(false, `카드 ${k + 1}: 「그래서」·「이어지는 관」이 보임`);
        if (k % 5 === 0 || k === 19 || k === 3) {
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 20, `카드 20장 글이 모두 다름 (${seen.size})`);
      if (env === 'bright') for (const [k, c] of cardTexts.entries()) console.log(`card ${k + 1}:`, c.slice(0, 260));
      // 판정·초안 맞춤 몇 가지
      check(!cardTexts.some((c) => /직지/.test(c)), '연표에 책 이름 없음(판정 12·16)');
      check(/1377년/.test(cardTexts[3] ?? '') && /금속 활자/.test(cardTexts[3] ?? ''), '카드 4: 1377년 금속 활자');
      check(/이세돌/.test(cardTexts[19] ?? '') && !/알파고/.test(cardTexts.join(' ')), '카드 20: 프로그램 이름 없음(판정 1)');
      check(!/처음 이어/.test(cardTexts[16] ?? ''), '카드 17: 「처음」 없음');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      // 톱니 말풍선으로 연 카드
      await p.evaluate(() => window.__museum.open('card:11'));
      await p.waitForTimeout(1900);
      const c11 = await p.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
      check(/경인선/.test(c11), '톱니 말풍선 card:11 → 카드 11(경인선)');
      await shot(p, `exp-card11-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'people', `exp-people-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/필승/.test(t) && /이세돌 9단/.test(t) && /슈마허/.test(t), '사람 창: 필승·슈마허·이세돌 9단');
      });
      if (ids.includes('station:photos'))
        await openExp(p, 'photos', `exp-photos-${env}`, async () => {
          const n4 = await p.evaluate(() => document.querySelectorAll('.mk-exp li, .mk-exp tr').length);
          check(n4 > 0, `사진 출처 창이 열리고 줄이 보임 (${n4})`);
        });
      else console.log('사진 표 없음 — 사진 출처 판 건너뜀');
      await openExp(p, 'compare', `exp-compare-${env}`, async () => {
        const n2 = await p.evaluate(() => document.querySelectorAll('.tt-cmp > li').length);
        check(n2 === 3, `견줌 벽 세 칸 (${n2})`);
        const t = await text(p, '.mk-exp');
        check(/4시간 10분/.test(t) && /12시간 30분/.test(t) && /3분의 1/.test(t) && !/컨테이너/.test(t), '견줌 벽: 고속 철도·조립 줄·연료, 컨테이너 없음(판정 19)');
      });
      await openExp(p, 'guide', `exp-guide-${env}`, async () => {
        const n3 = await p.evaluate(() => document.querySelectorAll('.mk-exp-halls button').length);
        check(n3 === 4, `안내 로봇 관 단추 4개 (${n3})`);
      });
      // 로봇 관 단추 → 길 비춤 + 안내 글
      await p.evaluate(() => window.__museum.open('guide'));
      await p.waitForTimeout(1600);
      await p.click('.mk-exp-halls button >> nth=2');
      await p.waitForTimeout(700);
      const tg = await text(p, '#toast');
      check(/준비 중/.test(tg), `안내 로봇 길 비춤 글: ${tg}`);
      await p.evaluate(() => window.__museum.release());
      await p.waitForTimeout(400);
      await shot(p, `guide-path-${env}`);
      // 닫힌 문 네 곳
      for (const h of ['meaning', 'change', 'standard', 'solve']) {
        await p.evaluate((x) => window.__museum.goto(`soon:${x}`), h);
        await p.waitForTimeout(600);
        await p.evaluate((x) => window.__museum.open(`soon:${x}`), h);
        await p.waitForTimeout(500);
        const t = await text(p, '#toast');
        const st = await p.evaluate(() => window.__museum.state().hall);
        check(/준비 중/.test(t) && st === 'lobby', `닫힌 문 ${h}: 「${t}」, 로비에 그대로`);
        await shot(p, `soon-${h}-${env}`);
      }
      // 수첩
      await p.evaluate(() => document.querySelector('.mk-chip-book')?.click());
      await p.waitForTimeout(800);
      const nb = await p.evaluate(() => [...document.querySelectorAll('.mk-nb-hall')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40)));
      console.log('notebook', JSON.stringify(nb));
      check(nb.length >= 1, `수첩이 열림 (${nb.length}칸)`);
      await shot(p, `notebook-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(600);
    }
    await p.close();
  }
}

if (what === 'all' || what === 'mobile') {
  for (const env of envs) {
    const p = await open('#/tech/soc', env, 390, 844);
    await ready(p, 'lobby', 'tech-soc');
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=12');
      await p.waitForTimeout(1300);
    });
    await openExp(p, 'people', `m390-people-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  // 홈 → 기술과 사회 카드 → 로비 → 출구 → 홈
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-soc', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-soc')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「기술과 사회 박물관」이 열림으로');
  await p.locator('.home-tech-soc').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-soc').click());
  await ready(p, 'lobby', 'tech-soc');
  check((await p.evaluate(() => location.hash)) === '#/tech/soc', '카드 → #/tech/soc 로비');
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  console.log('after exit hash', h1);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-soc', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-soc')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-soc').click());
  await ready(p, 'lobby', 'tech-soc');
  check(true, '홈 → 로비 두 번째도 열림');
  // 닫힌 관 주소로 바로: 「준비 중」 빈 관
  await p.goto(BASE + '#/tech/soc/standard', { waitUntil: 'load' });
  await ready(p, 'standard', 'tech-soc');
  await shot(p, 'soon-hall-standard');
  check(true, '닫힌 관 주소 #/tech/soc/standard → 준비 중 빈 관');
  await p.close();
}

if (what === 'all' || what === 'regress') {
  for (const [hash, museum, name] of [
    ['#/tech/comm', 'tech-comm', 'comm'],
    ['#/tech/trans', 'tech-trans', 'trans'],
    ['#/tech/manu', 'tech-manu', 'manu'],
    ['#/tech/build', 'tech-build', 'build'],
    ['#/tech/inv', 'tech-inv', 'inv']
  ]) {
    const p = await open(hash, 'bright');
    await ready(p, 'lobby', museum);
    await calls(p, `regress ${name}`);
    await shot(p, `regress-${name}`);
    await p.close();
  }
  const p = await open('', 'bright');
  await p.waitForSelector('.gate-tech', { timeout: 20000 });
  const cards = await p.evaluate(() => [...document.querySelectorAll('.tech-card')].map((c) => `${c.getAttribute('href') ?? ''}:${c.classList.contains('is-soon') ? 'soon' : 'open'}`));
  console.log('home cards', JSON.stringify(cards));
  await p.locator('.gate-tech').scrollIntoViewIfNeeded();
  await p.waitForTimeout(600);
  await shot(p, 'regress-home');
  await p.close();
}

await browser.close();
console.log('calls summary', JSON.stringify(callLog));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
console.log(fails.length ? `FAILS ${fails.length}:\n` + fails.join('\n') : 'all checks ok');
