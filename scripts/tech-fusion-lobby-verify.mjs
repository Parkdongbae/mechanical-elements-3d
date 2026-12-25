// 융합 기술 박물관 로비 촬영·검증: node scripts/tech-fusion-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|all]
// 그림은 shots/tech/ful-*.png. 장면마다 그리기 호출 수, 꼬이는 띠(window.__fusionBand — 개발 서버에서만: 매듭 수·빛 알갱이 수·띠 길이),
// 연표 카드 15장·다섯 색 띠 탭·견줌 벽·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복·좁은 화면을 확인하고, 끝에 콘솔 오류를 모은다
// (scripts/tech-soc-lobby-verify.mjs 와 같은 띄우기).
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
      await page.screenshot({ path: 'shots/tech/ful-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/ful-${name}.png`;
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

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const CZ = -1.8;

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/fusion', env);
    await ready(p, 'lobby', 'tech-fusion');
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const ids = s.interactables?.map((i) => i.id) ?? [];
    check(['station:timeline', 'station:compare', 'station:bands', 'talk:guide', 'door:home', 'soon:blend', 'soon:smart', 'soon:sustain'].every((x) => ids.includes(x)), '전시대·문 말풍선이 모두 있음');
    check(Array.from({ length: 15 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '매듭 꼬리표 말풍선 15개');
    const band = await p.evaluate(() => (window.__fusionBand ? window.__fusionBand() : null));
    console.log('band', JSON.stringify(band));
    check(!!band && band.knots === 15 && band.particles > 300 && band.ribbonLen.length === 5, `꼬이는 띠: 매듭 15·띠 5·빛 알갱이 ${band?.particles}`);
    if (band) {
      // 매듭 사이 거리(너무 붙지 않게)
      const k = band.knotXZ;
      let minD = 99;
      for (let a = 0; a < k.length; a++) for (let b = a + 1; b < k.length; b++) minD = Math.min(minD, Math.hypot(k[a][0] - k[b][0], k[a][1] - k[b][1]));
      check(minD > 1.2, `매듭 사이 가장 짧은 거리 > 1.2 m (${minD.toFixed(2)})`);
    }
    const views = [
      ['top', [0, 30, 0.01], [0, 0, 0]],
      ['wide', [0, 6.5, 13.2], [0, 2.4, CZ]],
      ['entrance', [0, 1.6, 12.6], [0, 2.2, CZ]],
      ['corner-ne', [10.5, 5.5, -12.5], [-2, 2.0, 2]],
      ['corner-sw', [-10.5, 4.2, 12.2], [2, 2.6, -6]],
      ['column', [0, 1.6, 5.2], [0, 4.2, CZ]],
      ['column-up', [3.4, 1.2, 1.4], [0, 6.6, CZ]],
      ['knots-s', [0, 2.0, 9.0], [0, 0.6, 4.0]],
      ['knots-w', [-8.8, 2.0, -1.8], [-4.0, 0.6, -1.8]],
      ['knots-e', [8.8, 2.0, -1.8], [4.0, 0.6, -1.8]],
      ['knots-n', [0, 2.0, -11.0], [0, 0.6, -5.5]],
      ['tag-close', [0.9, 1.5, 9.2], [0, 1.0, 7.4]],
      ['walldrop', [0, 2.4, 6], [3.6, 3.2, 14]],
      ['wall-high', [0, 4.0, 4], [-12, 6.2, -6]],
      ['westdoor', [-6, 2.2, -1.8], [-12, 2.2, -1.8]],
      ['northdoor', [0, 2.2, -7.5], [0, 2.4, -14]],
      ['eastdoor', [6, 2.2, -1.8], [12, 2.2, -1.8]],
      ['compare', [-5.6, 2.6, 8.0], [-12, 2.6, 8.0]],
      ['more', [5.6, 2.5, 8.0], [12, 2.5, 8.0]],
      ['bands', [-7.6, 2.6, -7.8], [-7.6, 2.5, -14]],
      ['doorsinfo', [7.6, 2.5, -8.6], [7.6, 2.4, -14]],
      ['frame', [-5.8, 1.75, 12.75], [-8.3, 1.75, 11.0]],
      ['controls', [5.4, 1.75, 12.4], [7.6, 1.75, 10.6]],
      ['head', [-3.7, 1.6, 11.0], [-5.1, 1.1, 8.4]],
      ['south', [0, 3.0, 0], [0, 4.0, 14]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'entrance', 'corner-ne', 'corner-sw', 'column', 'knots-s', 'wall-high'].includes(n)) await calls(p, `${env} ${n}`);
      await shot(p, `${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 12.4, Math.PI));
    await p.waitForTimeout(500);
    if (!ONLY || ONLY.includes('exp')) {
      // 연표 카드 15장
      await p.evaluate(() => window.__museum.goto('timeline'));
      await p.waitForTimeout(600);
      await p.evaluate(() => window.__museum.open('timeline'));
      await p.waitForTimeout(1900);
      const n = await p.evaluate(() => document.querySelectorAll('.tm-years button').length);
      check(n === 15, `연도 단추 15개 (${n})`);
      const seen = new Set();
      const cardTexts = [];
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(k % 4 === 0 ? 1300 : 350);
        const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        cardTexts.push(card);
        if (!/가까운 띠/.test(card)) check(false, `카드 ${k + 1}: 「가까운 띠」 칩이 보임`);
        if (!/이어지는 관/.test(card)) check(false, `카드 ${k + 1}: 「이어지는 관」이 보임`);
        if (k % 4 === 0 || k === 14) {
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 15, `카드 15장 글이 모두 다름 (${seen.size})`);
      if (env === 'bright') for (const [k, c] of cardTexts.entries()) console.log(`card ${k + 1}:`, c.slice(0, 280));
      const all = cardTexts.join(' ');
      check(!/세계 최초|최초로/.test(all), '카드에 「세계 최초」류 없음');
      check(!/인더스트리/.test(all), '카드에 계획 이름 「인더스트리 4.0」 없음(판정 6)');
      check(/하노버/.test(cardTexts[7] ?? '') && /서울새활용플라자/.test(cardTexts[9] ?? ''), '이름 허용: 카드 8 하노버 박람회·카드 10 서울새활용플라자');
      check(/지금/.test(cardTexts[10] ?? '') && /앞날/.test(cardTexts[14] ?? ''), '카드 11 「지금」, 카드 15 「앞날」');
      // 둘째 탭: 다섯 색 띠
      await p.click('.tm-tabs button >> nth=1').catch(() => {});
      await p.waitForTimeout(1200);
      const nb = await p.evaluate(() => document.querySelectorAll('.tm-pane:not([hidden]) .tm-inv-card').length);
      check(nb === 5, `다섯 색 띠 카드 5장 (${nb})`);
      await panelCheck(p, `bands-tab-${env}`);
      await shot(p, `exp-bandstab-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      // 매듭 꼬리표로 연 카드
      await p.evaluate(() => window.__museum.open('card:10'));
      await p.waitForTimeout(1900);
      const c10 = await p.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
      check(/새활용/.test(c10), '꼬리표 말풍선 card:10 → 카드 10(새활용)');
      await shot(p, `exp-card10-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'bands', `exp-bands-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/재료와 제조/.test(t) && /생명기술/.test(t), '다섯 색 띠 판 → 띠 탭');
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
        await p.click('.tt-cmp > li >> nth=0 >> .tm-filter button >> nth=0');
        await p.waitForTimeout(600);
      });
      await openExp(p, 'guide', `exp-guide-${env}`, async () => {
        const n3 = await p.evaluate(() => document.querySelectorAll('.mk-exp-halls button').length);
        check(n3 === 3, `안내 로봇 관 단추 3개 (${n3})`);
      });
      await p.evaluate(() => window.__museum.open('guide'));
      await p.waitForTimeout(1600);
      await p.click('.mk-exp-halls button >> nth=1');
      await p.waitForTimeout(700);
      const tg = await text(p, '#toast');
      check(/준비 중/.test(tg), `안내 로봇 길 비춤 글: ${tg}`);
      await p.evaluate(() => window.__museum.release());
      await p.waitForTimeout(400);
      await shot(p, `guide-path-${env}`);
      for (const h of ['blend', 'smart', 'sustain']) {
        await p.evaluate((x) => window.__museum.goto(`soon:${x}`), h);
        await p.waitForTimeout(600);
        await p.evaluate((x) => window.__museum.open(`soon:${x}`), h);
        await p.waitForTimeout(500);
        const t = await text(p, '#toast');
        const st = await p.evaluate(() => window.__museum.state().hall);
        check(/준비 중/.test(t) && st === 'lobby', `닫힌 문 ${h}: 「${t}」, 로비에 그대로`);
        await shot(p, `soon-${h}-${env}`);
      }
      await p.evaluate(() => document.querySelector('.mk-chip-book')?.click());
      await p.waitForTimeout(800);
      const nbk = await p.evaluate(() => [...document.querySelectorAll('.mk-nb-hall')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40)));
      console.log('notebook', JSON.stringify(nbk));
      check(nbk.length >= 1, `수첩이 열림 (${nbk.length}칸)`);
      await shot(p, `notebook-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(600);
    }
    await p.close();
  }
}

if (what === 'all' || what === 'mobile') {
  for (const env of envs) {
    const p = await open('#/tech/fusion', env, 390, 844);
    await ready(p, 'lobby', 'tech-fusion');
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=9');
      await p.waitForTimeout(1300);
    });
    await openExp(p, 'bands', `m390-bands-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-fusion', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-fusion')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「융합 기술 박물관」이 열림으로');
  await p.locator('.home-tech-fusion').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-fusion').click());
  await ready(p, 'lobby', 'tech-fusion');
  check((await p.evaluate(() => location.hash)) === '#/tech/fusion', '카드 → #/tech/fusion 로비');
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-fusion', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-fusion')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-fusion').click());
  await ready(p, 'lobby', 'tech-fusion');
  check(true, '홈 → 로비 두 번째도 열림');
  await p.goto(BASE + '#/tech/fusion/smart', { waitUntil: 'load' });
  await ready(p, 'smart', 'tech-fusion');
  await shot(p, 'soon-hall-smart');
  check(true, '닫힌 관 주소 #/tech/fusion/smart → 준비 중 빈 관');
  await p.close();
}

if (what === 'all' || what === 'regress') {
  for (const [hash, museum, name] of [
    ['#/tech/soc', 'tech-soc', 'soc'],
    ['#/tech/inv', 'tech-inv', 'inv']
  ]) {
    const p = await open(hash, 'bright');
    await ready(p, 'lobby', museum);
    await calls(p, `regress ${name}`);
    await shot(p, `regress-${name}`);
    await p.close();
  }
}

await browser.close();
console.log('calls summary', JSON.stringify(callLog));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
console.log(fails.length ? `FAILS ${fails.length}:\n` + fails.join('\n') : 'all checks ok');
