// 기계·로봇 박물관 로비 촬영·검증: node scripts/tech-robot-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|arm|all]
// 그림은 shots/tech/robl-*.png. 장면마다 그리기 호출 수, 연표 카드 20장(팔이 가리키는 자리 = 고른 카드 자리인지 좌표로 잼)·견줌 벽·더 보기·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복,
// 팔 움직임 차례(손목 들기 → 허리 → 어깨·팔꿈치 → 손목 — 한 단계에 다른 관절이 멈춰 있는지), 팔이 울타리 안에만 있는지(window.__robotArm — 개발 서버에서만),
// 좁은 화면(390×844) 넘침, 다른 로비(soc·inv) 회귀를 본다. 끝에 콘솔 오류를 모아 출력한다(scripts/tech-soc-lobby-verify.mjs 와 같은 띄우기).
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
      await page.screenshot({ path: 'shots/tech/robl-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/robl-${name}.png`;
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
const arm = (p) => p.evaluate(() => (window.__robotArm ? window.__robotArm() : null));
/** 팔이 다 움직일 때까지 기다린다(최대 8초) */
async function settle(p, want) {
  const t0 = Date.now();
  for (;;) {
    const r = await arm(p);
    if (r && r.settled && r.target === want) return r;
    if (Date.now() - t0 > 8000) return r;
    await p.waitForTimeout(150);
  }
}

/** 움직임 기록에서 단계마다 움직인 관절(문턱 1e-4 rad) */
function stageMoves(log) {
  const names = ['yaw', 'q1', 'q2', 'q3'];
  const moved = {};
  for (let k = 1; k < log.length; k++) {
    const a = log[k - 1];
    const b = log[k];
    if (a[1] !== b[1]) continue;
    const st = b[1];
    moved[st] ??= new Set();
    names.forEach((n, j) => {
      if (Math.abs(b[2 + j] - a[2 + j]) > 1e-4) moved[st].add(n);
    });
  }
  return Object.fromEntries(Object.entries(moved).map(([k, v]) => [k, [...v].sort().join(',')]));
}

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const CZ = -3.5;

if (what === 'all' || what === 'arm') {
  // 팔: 20 사건을 차례로 가리키고 손끝 → 겨누는 점의 어긋남, 가장 가까운 사건 = 고른 사건, 단계 차례, 울타리 안
  const p = await open('#/tech/robot', 'bright');
  await ready(p, 'lobby', 'tech-robot');
  await p.evaluate(() => window.__museum.hud(false));
  const r0 = await arm(p);
  console.log('arm reach', JSON.stringify(r0?.reach), 'idle', r0?.idle);
  check(!!r0 && r0.idle, '처음엔 훑기(아무것도 안 고름)');
  const y0 = r0?.pose.yaw ?? 0;
  await p.waitForTimeout(2000);
  const r1 = await arm(p);
  check(Math.abs((r1?.pose.yaw ?? 0) - y0) > 0.1, `훑기: 허리가 천천히 돎 (${((r1?.pose.yaw ?? 0) - y0).toFixed(3)} rad / 2초)`);
  await cam(p, [0, 9, CZ + 15], [0, 2, CZ]);
  await shot(p, 'arm-idle');
  let worst = 0;
  let worstDeg = 0;
  let order = 0;
  const cardsAt = await p.evaluate(() => window.__museum.state().interactables.filter((i) => i.id.startsWith('card:')));
  for (let i = 0; i < 20; i++) {
    await p.evaluate((k) => window.__robotPoint(k), i);
    await p.waitForTimeout(300);
    const r = await settle(p, i);
    const moves = stageMoves(r.log);
    // 따로 재기: 말풍선 자리(팔 계산과 다른 표)의 방위와 손끝의 방위 차이
    const ci = cardsAt.find((c) => c.id === `card:${i + 1}`);
    const da = Math.atan2(ci.x, ci.z - CZ) - Math.atan2(r.seenTip[0], r.seenTip[2] - CZ);
    const deg = Math.abs((Math.atan2(Math.sin(da), Math.cos(da)) * 180) / Math.PI);
    worstDeg = Math.max(worstDeg, deg);
    // 느린 화면에서는 어떤 단계의 기록이 한 점뿐이라 비어 있을 수 있다 — 다른 관절이 움직였을 때만 어긋남
    const okOrder = ['q3', ''].includes(moves['0'] ?? '') && (moves['1'] ?? 'yaw') === 'yaw' && ['q1,q2', 'q1', 'q2', ''].includes(moves['2'] ?? '') && ['q3', ''].includes(moves['3'] ?? '');
    if (okOrder) order++;
    worst = Math.max(worst, r.aimErr ?? 9);
    console.log(`point ${i + 1}: aimErr ${r.aimErr?.toFixed(5)} along ${r.along?.toFixed(3)} nearest ${r.nearest + 1} tipDiff ${r.tipDiff.toExponential(1)} stages ${JSON.stringify(moves)}`);
    if (!(r.settled && r.target === i && r.aimErr < 0.01 && Math.abs(r.along - 0.45) < 0.01 && r.nearest === i && r.tipDiff < 1e-4)) check(false, `사건 ${i + 1}: 손끝 방향이 그 자리 소품 위를 지남`);
    if (i === 0 || i === 6 || i === 11 || i === 17) {
      const a = (-(9 + 18 * i) * Math.PI) / 180 + 0.62;
      await cam(p, [Math.sin(a) * 10.2, 3.9, CZ + Math.cos(a) * 10.2], [Math.sin(a - 0.62) * 3, 1.75, CZ + Math.cos(a - 0.62) * 3]);
      await shot(p, `arm-point-${i + 1}`);
    }
  }
  check(worst < 0.01, `20 사건 모두 가리킴 — 손끝 줄과 겨누는 점 사이 가장 큰 어긋남 ${(worst * 1000).toFixed(2)} mm`);
  check(worstDeg < 0.5, `손끝 방위와 카드 말풍선 방위의 가장 큰 차이 ${worstDeg.toFixed(3)}° (칸 간격 18°)`);
  check(order === 20, `움직임 차례(손목 들기 → 허리 → 어깨·팔꿈치 → 손목)가 지켜짐 ${order}/20`);
  const r2 = await arm(p);
  // 손끝 도구의 반지름은 0.1 m 안쪽 — 울타리까지 0.4 m 넘게 남으면 닿지 않는다
  check(r2.maxR < r2.fenceR - 0.4, `팔(팔꿈치·손목·손끝)이 간 가장 먼 반지름 ${r2.maxR.toFixed(2)} m < 울타리 ${r2.fenceR} m − 0.4`);
  // 움직이는 중간 모습(허리가 도는 때)
  await p.evaluate(() => window.__robotPoint(9));
  await cam(p, [-9, 5.5, CZ + 9], [0, 2.4, CZ]);
  await p.waitForTimeout(900);
  await shot(p, 'arm-moving');
  await calls(p, 'arm moving');
  await p.close();
}

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/robot', env);
    await ready(p, 'lobby', 'tech-robot');
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const ids = s.interactables?.map((i) => i.id) ?? [];
    check(['station:timeline', 'station:compare', 'station:people', 'station:more', 'talk:guide', 'door:home', 'soon:elem', 'soon:auto', 'soon:ctrl', 'soon:bot'].every((x) => ids.includes(x)), '전시대·문 말풍선이 모두 있음');
    check(Array.from({ length: 20 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '선반 카드 말풍선 20개');
    const views = [
      ['top', [0, 36, 0.01], [0, 0, 0]],
      ['wide', [0, 7, 15], [0, 2.2, -6]],
      ['aisle', [0, 1.6, 8], [0, 2.4, CZ]],
      ['ring-sw', [-6.5, 1.6, 2.6], [-3.2, 1.0, CZ + 1.5]],
      ['ring-w', [-8, 1.6, CZ], [-4.5, 1.0, CZ]],
      ['ring-n', [0, 1.6, CZ - 7.6], [0, 1.0, CZ - 4.6]],
      ['ring-e', [8, 1.6, CZ], [4.5, 1.0, CZ]],
      ['ring-se', [6.5, 1.6, 2.6], [3.2, 1.0, CZ + 1.5]],
      ['tags-close', [-2.9, 1.55, CZ + 6.9], [-1.4, 0.7, CZ + 5.4]],
      ['arm-side', [-10, 3.2, CZ], [0, 3.0, CZ]],
      ['arm-low', [3.5, 1.3, CZ + 7.6], [0, 3.2, CZ]],
      ['westdoors', [-5.5, 2.2, -4], [-14, 2.0, -4]],
      ['eastdoors', [5.5, 2.2, -4], [14, 2.0, -4]],
      ['doorside-w', [-8.5, 1.8, DOOR(1.5)], [-14, 1.6, DOOR(1.5)]],
      ['compare', [-7.2, 2.9, 11.1], [-14, 2.85, 11.1]],
      ['people', [7.2, 3.1, 11.1], [14, 3.05, 11.1]],
      ['north', [0, 2.6, -9.5], [0, 3.6, -16]],
      ['entrance', [0, 2.2, 15], [0, 1.4, 6]],
      ['frame', [-1.7, 1.9, 15.0], [-5.0, 1.75, 13.4]],
      ['controls', [2.0, 1.9, 14.9], [5.0, 1.75, 13.4]],
      ['plaque', [0, 2.2, 7.4], [0, 0.6, PLQ()]],
      ['south', [0, 3.2, 4], [0, 3.6, 16]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'aisle', 'ring-w', 'ring-n', 'arm-side', 'arm-low', 'north'].includes(n)) await calls(p, `${env} ${n}`);
      await shot(p, `${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 13.6, Math.PI));
    await p.waitForTimeout(500);
    if (!ONLY || ONLY.includes('exp')) {
      // 연표 카드 20장: 연도 단추를 하나씩 눌러 카드 글이 바뀌고, 팔이 그 사건을 가리키는지
      await p.evaluate(() => window.__museum.goto('timeline'));
      await p.waitForTimeout(600);
      await p.evaluate(() => window.__museum.open('timeline'));
      await p.waitForTimeout(1900);
      const n = await p.evaluate(() => document.querySelectorAll('.tm-years button').length);
      check(n === 20, `연도 단추 20개 (${n})`);
      const seen = new Set();
      const cardTexts = [];
      let pointed = 0;
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(300);
        const r = await settle(p, k);
        if (r && r.target === k && r.aimErr < 0.01 && r.nearest === k) pointed++;
        else console.log('card point mismatch', k + 1, JSON.stringify({ target: r?.target, aimErr: r?.aimErr, nearest: r?.nearest }));
        const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        cardTexts.push(card);
        if (!(/이어지는 관/.test(card) && /그래서/.test(card))) check(false, `카드 ${k + 1}: 「그래서」·「이어지는 관」이 보임`);
        if (k % 5 === 0 || k === 19 || k === 4) {
          await p.waitForTimeout(700);
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 20, `카드 20장 글이 모두 다름 (${seen.size})`);
      check(pointed === 20, `카드를 고르면 팔이 그 카드 자리를 가리킴 ${pointed}/20`);
      if (env === 'bright') for (const [k, c] of cardTexts.entries()) console.log(`card ${k + 1}:`, c.slice(0, 240));
      const all = cardTexts.join(' ');
      check(/1434년/.test(cardTexts[4] ?? '') && !/1438/.test(all) && /장영실 등/.test(cardTexts[4] ?? '') && /줄인 모형/.test(cardTexts[4] ?? ''), '카드 5: 1434년, 1438 없음, 장영실 등, 줄인 모형 꼬리표(판정 2·3·23)');
      check(/1920년에 쓴 희곡에 처음 나왔고, 1921년에 무대/.test(cardTexts[13] ?? ''), '카드 14: 판정 12 꼴');
      check(/프로그램 언어가 없어서/.test(cardTexts[15] ?? ''), '카드 16: 제조 값 M3-111 문장(판정 26)');
      check(/소저너/.test(cardTexts[17] ?? '') && /휴보/.test(cardTexts[18] ?? '') && /한국과학기술원/.test(cardTexts[19] ?? ''), '카드 18~20: 값 표 채택 이름(사용자 지시 2026-12-26)');
      check(!/최초|세계 처음|AGV|KAIST|NASA|DARPA|국방/.test(all), '「최초」·영문 약어·국방 기관 이름 없음');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      // 선반 말풍선으로 연 카드
      await p.evaluate(() => window.__museum.open('card:11'));
      await p.waitForTimeout(1900);
      const c11 = await p.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
      const r11 = await settle(p, 10);
      check(/패러데이/.test(c11) && r11?.target === 10, '선반 말풍선 card:11 → 카드 11(패러데이) + 팔이 11번을 가리킴');
      await shot(p, `exp-card11-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'people', `exp-people-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/아르키메데스/.test(t) && /엥겔버거/.test(t) && /장영실/.test(t), '사람 창: 아르키메데스·장영실·엥겔버거');
        const nn = await p.evaluate(() => document.querySelectorAll('.tm-inv, .tm-person, .tm-inv-card, .tm-people li').length);
        console.log('people rows', nn);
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
        check(/자격루/.test(t) && /글 쓰는 인형/.test(t) && /산업용 로봇 팔/.test(t) && !/태엽/.test(t), '견줌 벽: 물시계 인형·글 쓰는 인형·로봇 팔, 태엽 없음(판정 15·22)');
        // 스스로 이어 보기: 첫 칸 그때 0 → 맞는 지금
        await p.click('.tm-filter button >> nth=1');
        await p.waitForTimeout(300);
        await p.click('.rb-pairs >> nth=0 >> button[data-side="0"][data-role="0"]');
        await p.click('.rb-pairs >> nth=0 >> button[data-side="1"][data-role="1"]');
        await p.waitForTimeout(200);
        const wrong = await text(p, '#toast');
        await p.click('.rb-pairs >> nth=0 >> button[data-side="0"][data-role="0"]');
        await p.click('.rb-pairs >> nth=0 >> button[data-side="1"][data-role="0"]');
        await p.waitForTimeout(200);
        const right = await text(p, '#toast');
        check(/다시/.test(wrong) && /맞아요/.test(right), `견줌 벽 잇기: 틀리면 「${wrong}」, 맞으면 「${right}」`);
      });
      await openExp(p, 'more', `exp-more-${env}`, async () => {
        const r = await p.evaluate(() => [...document.querySelectorAll('.rb-more button')].map((b) => b.dataset.route));
        check(r.length >= 6 && !r.some((x) => /md\/(51|149)\b|md\/0?51|md\/149/.test(x)), `더 보기 단추 ${r.length}개, 요즘 기계 051·149 없음: ${r.join(' ')}`);
      });
      await openExp(p, 'guide', `exp-guide-${env}`, async () => {
        const n3 = await p.evaluate(() => document.querySelectorAll('.mk-exp-halls button').length);
        check(n3 === 4, `안내 로봇 관 단추 4개 (${n3})`);
      });
      await p.evaluate(() => window.__museum.open('guide'));
      await p.waitForTimeout(1600);
      await p.click('.mk-exp-halls button >> nth=2');
      await p.waitForTimeout(700);
      const tg = await text(p, '#toast');
      check(/준비 중/.test(tg), `안내 로봇 길 비춤 글: ${tg}`);
      await p.evaluate(() => window.__museum.release());
      await p.waitForTimeout(400);
      await shot(p, `guide-path-${env}`);
      for (const h of ['elem', 'auto', 'ctrl', 'bot']) {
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
    const p = await open('#/tech/robot', env, 390, 844);
    await ready(p, 'lobby', 'tech-robot');
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=12');
      await settle(p, 12);
      await p.waitForTimeout(600);
    });
    await openExp(p, 'people', `m390-people-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'more', `m390-more-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    // 걷는 눈높이(좁은 화면): 입구 판이 다른 벽을 가리지 않는지 보려고 몇 곳 찍는다
    for (const [n, a, b] of [
      ['m390-walk-entrance', [0, 1.6, 14.4], [0, 1.8, 0]],
      ['m390-walk-west', [-4, 1.6, 12], [-14, 2.2, 10.2]],
      ['m390-walk-east', [4, 1.6, 12], [14, 2.2, 10.2]]
    ]) {
      await cam(p, a, b);
      await shot(p, `${n}-${env}`);
    }
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-robot', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-robot')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「기계·로봇 박물관」이 열림으로');
  await p.locator('.home-tech-robot').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-robot').click());
  await ready(p, 'lobby', 'tech-robot');
  check((await p.evaluate(() => location.hash)) === '#/tech/robot', '카드 → #/tech/robot 로비');
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-robot', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-robot')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-robot').click());
  await ready(p, 'lobby', 'tech-robot');
  check(true, '홈 → 로비 두 번째도 열림');
  // 더 보기 단추 → 본편 라우트로 이동 → 다시 로비
  await p.evaluate(() => window.__museum.goto('more'));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__museum.open('more'));
  await p.waitForTimeout(1600);
  await p.click('.rb-more button >> nth=2');
  await p.waitForTimeout(3500);
  const h2 = await p.evaluate(() => location.hash);
  check(h2 === '#/mm/24', `더 보기 → 507 기계 운동 024 (${h2})`);
  await shot(p, 'more-route-mm24');
  await p.goto(BASE + '#/tech/robot', { waitUntil: 'load' });
  await ready(p, 'lobby', 'tech-robot');
  check(true, '본편에서 로비로 다시 열림');
  await p.goto(BASE + '#/tech/robot/ctrl', { waitUntil: 'load' });
  await ready(p, 'ctrl', 'tech-robot');
  await shot(p, 'soon-hall-ctrl');
  check(true, '닫힌 관 주소 #/tech/robot/ctrl → 준비 중 빈 관');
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
  const p = await open('', 'bright');
  await p.waitForSelector('.gate-tech', { timeout: 20000 });
  const cards = await p.evaluate(() => [...document.querySelectorAll('.tech-card')].map((c) => `${c.getAttribute('href') ?? ''}:${c.classList.contains('is-soon') ? 'soon' : 'open'}`));
  console.log('home cards', JSON.stringify(cards));
  await p.locator('.gate-tech').scrollIntoViewIfNeeded();
  await p.waitForTimeout(600);
  await shot(p, 'regress-home');
  await p.close();
}

function DOOR(z) {
  return z + 2.4;
}
function PLQ() {
  return CZ + 5.7 + 2.7;
}

await browser.close();
console.log('calls summary', JSON.stringify(callLog));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
console.log(fails.length ? `FAILS ${fails.length}:\n` + fails.join('\n') : 'all checks ok');
