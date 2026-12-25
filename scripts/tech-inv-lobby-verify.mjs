// 발명 박물관 로비 촬영·검증: node scripts/tech-inv-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|all]
// 그림은 shots/tech/invl-*.png. 장면마다 그리기 호출 수, 연표 카드 20장·견줌 벽·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복을 확인하고,
// 끝에 콘솔 오류를 모아 출력한다(scripts/tech-build-shots.mjs 와 같은 띄우기: HMR 연결을 빈 모듈로 바꿔 다른 파일이 바뀌어도 흐름이 끊기지 않게).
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
      await page.screenshot({ path: 'shots/tech/invl-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/invl-${name}.png`;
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
  // 다른 박물관 로비(regress)는 수만 적고, 250 기준은 발명 로비에만
  if (!label.startsWith('regress')) check((i?.calls ?? 999) < 250, `그리기 호출 250 미만: ${label} = ${i?.calls}`);
}
async function cam(p, pos, target) {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(900);
}
async function panelCheck(p, label) {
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

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/inv', env);
    await ready(p, 'lobby', 'tech-inv');
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const ids = s.interactables?.map((i) => i.id) ?? [];
    check(['station:timeline', 'station:compare', 'station:inventors', 'talk:guide', 'door:home', 'soon:idea', 'soon:story', 'soon:right'].every((x) => ids.includes(x)), '전시대·문 말풍선이 모두 있음');
    check(Array.from({ length: 20 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '띠 선반 카드 말풍선 20개');
    const views = [
      ['top', [0, 40, 0.01], [0, 0, 0]],
      ['wide', [0, 8.5, 16.5], [0, 2.0, 0]],
      ['aisle', [0, 1.6, 12.5], [0, 2.2, 0]],
      // 눈높이(1.1·1.6·2.2 m)로 기둥 둘레를 걸으며
      ['ring-w', [-3.4, 1.6, 0.6], [-1.6, 1.15, -0.2]],
      ['ring-nw', [-2.2, 1.6, -2.6], [-1.0, 1.35, -1.4]],
      ['ring-n', [0.6, 1.6, -3.4], [-0.3, 1.5, -1.7]],
      ['ring-ne', [2.7, 1.6, -2.1], [1.3, 1.6, -0.9]],
      ['ring-e', [3.4, 1.6, 0.7], [1.6, 1.75, 0.3]],
      ['ring-s', [-0.6, 1.6, 3.4], [0.2, 1.9, 1.7]],
      ['ring-sw', [-2.7, 1.6, 2.1], [-1.4, 1.4, 0.9]],
      ['ring-low', [-3.2, 1.1, -1.2], [-1.6, 1.1, -0.5]],
      ['ring-high', [2.4, 2.2, 2.4], [1.1, 2.1, 1.1]],
      ['bulb', [0, 2.0, 7.5], [0, 3.6, 0]],
      ['westdoor', [-6, 2.2, -2], [-12, 2.2, -6]],
      ['northdoor', [0, 2.2, -10], [0, 2.4, -17]],
      ['eastdoor', [6, 2.2, -2], [12, 2.2, -6]],
      ['compare', [-5.6, 2.9, CMP()], [-12, 2.9, CMP()]],
      ['inventors', [-7.6, 2.6, -9.5], [-7.6, 2.6, -17]],
      ['bench', [6, 2.0, 5.5], [12, 1.8, 5.5]],
      ['entrance', [0, 2.2, 16], [0, 1.4, 9]],
      ['frame', [-4.2, 1.9, 15.6], [-6.9, 1.9, 13.2]],
      ['controls', [4.2, 1.9, 15.6], [6.9, 1.9, 13.2]],
      ['south', [0, 3, 6], [0, 3, 17]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'aisle', 'ring-w', 'ring-n', 'ring-e', 'ring-s', 'ring-low', 'ring-high', 'bulb'].includes(n)) await calls(p, `${env} ${n}`);
      await shot(p, `${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 15.4, Math.PI));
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
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(k % 5 === 0 ? 1300 : 350);
        const card = await p.evaluate(() => (document.querySelector('.mk-exp')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        const hasGo = /이어지는 관/.test(card) && /그래서/.test(card);
        if (!hasGo) check(false, `카드 ${k + 1}: 「그래서」·「이어지는 관」이 보임`);
        if (k % 5 === 0 || k === 19) {
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 20, `카드 20장 글이 모두 다름 (${seen.size})`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      // 띠 선반 말풍선으로 연 카드: 그 사건이 골라져 있는지
      await p.evaluate(() => window.__museum.open('card:14'));
      await p.waitForTimeout(1900);
      const c14 = await p.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
      check(/세벌식/.test(c14), '띠 선반 말풍선 card:14 → 카드 14(세벌식 한글 타자기)');
      await shot(p, `exp-card14-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'inventors', `exp-inventors-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/정약용/.test(t) && /플레밍\(발견\)/.test(t), '발명가 창: 정약용·플레밍(발견)');
      });
      await openExp(p, 'compare', `exp-compare-${env}`, async () => {
        const n2 = await p.evaluate(() => document.querySelectorAll('.tt-cmp > li').length);
        check(n2 === 3, `견줌 벽 세 칸 (${n2})`);
      });
      await openExp(p, 'guide', `exp-guide-${env}`, async () => {
        const n3 = await p.evaluate(() => document.querySelectorAll('.mk-exp-halls button').length);
        check(n3 === 3, `안내 로봇 관 단추 3개 (${n3})`);
      });
      // 로봇 관 단추 → 길 비춤 + 안내 글
      await p.evaluate(() => window.__museum.open('guide'));
      await p.waitForTimeout(1600);
      await p.click('.mk-exp-halls button >> nth=1');
      await p.waitForTimeout(700);
      const tg = await text(p, '#toast');
      check(/준비 중/.test(tg), `안내 로봇 길 비춤 글: ${tg}`);
      await p.evaluate(() => window.__museum.release());
      await p.waitForTimeout(400);
      await shot(p, `guide-path-${env}`);
      // 닫힌 문 세 곳
      for (const h of ['idea', 'story', 'right']) {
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

function CMP() {
  return 5.4;
}

if (what === 'all' || what === 'mobile') {
  for (const env of envs) {
    const p = await open('#/tech/inv', env, 390, 844);
    await ready(p, 'lobby', 'tech-inv');
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=17');
      await p.waitForTimeout(1300);
    });
    await openExp(p, 'inventors', `m390-inventors-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  // 홈 → 발명 카드 → 로비 → 출구 → 홈
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-inv', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-inv')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「발명과 지식재산」이 열림으로');
  await p.locator('.home-tech-inv').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-inv').click());
  await ready(p, 'lobby', 'tech-inv');
  check((await p.evaluate(() => location.hash)) === '#/tech/inv', '카드 → #/tech/inv 로비');
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  console.log('after exit hash', h1);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-inv', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-inv')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-inv').click());
  await ready(p, 'lobby', 'tech-inv');
  check(true, '홈 → 로비 두 번째도 열림');
  await p.close();
}

if (what === 'all' || what === 'regress') {
  for (const [hash, museum, name] of [
    ['#/tech/comm', 'tech-comm', 'comm'],
    ['#/tech/trans', 'tech-trans', 'trans'],
    ['#/tech/manu', 'tech-manu', 'manu'],
    ['#/tech/build', 'tech-build', 'build']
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
