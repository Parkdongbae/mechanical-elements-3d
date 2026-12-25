// 전기·전자 박물관 로비 촬영·검증: node scripts/tech-elec-lobby-verify.mjs [bright|dark|both] [circuit|desk|mobile|flow|regress|all]
// 그림은 shots/tech/ell-*.png. 장면마다 그리기 호출 수, 회로(window.__elecCircuit — 개발 서버에서만: 닫힘·곧은 토막·닿는 곳·사건 순서·알갱이 수와 자리),
// 스위치 열고 닫기(알갱이 멈춤·다시 흐름·수 그대로·전등 꺼짐/켜짐), 연표 카드 16장, 견줌 벽, 닫힌 문 안내, 안내 로봇, 수첩, 홈 ↔ 로비 왕복,
// 390 × 844 좁은 화면 넘침, 다른 로비(soc·inv 등) 회귀를 확인한다. 끝에 콘솔 오류를 모아 출력한다(scripts/tech-soc-lobby-verify.mjs 와 같은 띄우기).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const envArg = process.argv[2] ?? 'both';
const what = process.argv[3] ?? 'all';
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
const HASH = '#/tech/elec';
const MUSEUM = 'tech-elec';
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
      await page.screenshot({ path: 'shots/tech/ell-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/ell-${name}.png`;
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
  // 창이 아래에서 올라오는 등장 움직임이 끝난 뒤에 잰다(느린 화면에서 24 px 아래로 재는 일을 막는다). 6초 안에 안 끝나면 그대로 재서 걸리게 둔다
  await p
    .waitForFunction(
      () => {
        const y = document.querySelector('.mk-exp')?.getBoundingClientRect().top ?? null;
        const w = window;
        w.__ellSame = y !== null && w.__ellTop === y ? (w.__ellSame ?? 0) + 1 : 0;
        w.__ellTop = y;
        return w.__ellSame >= 5;
      },
      null,
      { timeout: 6000, polling: 120 }
    )
    .catch(() => {});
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
const circuit = (p) => p.evaluate(() => (window.__elecCircuit ? window.__elecCircuit() : null));

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const WZ = -14;

if (what === 'all' || what === 'circuit') {
  const p = await open(HASH, 'dark');
  await ready(p, 'lobby', MUSEUM);
  await p.evaluate(() => window.__museum.hud(false));
  const r = await circuit(p);
  if (!r) check(false, '회로 검사 훅(window.__elecCircuit)이 없음');
  else {
    console.log('circuit', JSON.stringify({ ...r, events: r.events.map((e) => `${e.no}@${e.s}(${e.d.toFixed(3)})`) }));
    check(r.closedLoop < 1e-9, `고리가 닫힘(끝점 = 첫 점, 차 ${r.closedLoop})`);
    check(r.axisAligned, `마디 ${r.segments}개가 모두 곧은 토막(x·y·z 하나만 바뀜)`);
    check(r.touches === 0, `이웃 아닌 마디가 닿는 곳 없음 (${r.touches})`);
    check(r.events.length === 16 && r.events.every((e) => e.d < 1e-6), `사건 16개가 모두 길 위 (최대 거리 ${Math.max(...r.events.map((e) => e.d)).toExponential(1)})`);
    check(r.switchD < 1e-6 && r.ordered, `전지 → 스위치 → 사건 1 → … → 16(전등) 순서 (스위치 ${r.switchS.toFixed(2)} m, 16 ${r.events[15]?.s} m / 전체 ${r.length.toFixed(2)} m)`);
    check(r.dots > 60 && r.dotsOff < 1e-3, `빛 알갱이 ${r.dots}개가 모두 길 위 (최대 ${r.dotsOff.toExponential(1)} m)`);
    check(r.running && r.lamp > 0.99, '처음엔 회로가 닫혀 흐르고 전등이 켜짐');
  }
  // 흐름 방향: 0.5초 뒤 처음 알갱이들이 길 앞쪽으로 나아감
  const a = await circuit(p);
  await p.waitForTimeout(500);
  const b = await circuit(p);
  const L = a.length;
  const fwd = a.phase.map((s, k) => ((b.phase[k] - s + L) % L));
  console.log('advance', JSON.stringify(fwd));
  check(fwd.every((d) => d > 0.2 && d < L / 2), `알갱이가 한 방향(앞쪽)으로 나아감 (${fwd.map((d) => d.toFixed(2)).join(', ')} m)`);
  // 전등·전지·스위치를 찍는다
  await cam(p, [0, 4.6, WZ + 6.2], [0, 4.6, WZ]);
  await shot(p, 'lamp-on');
  await cam(p, [-1.2, 2.2, 8.2], [-1.2, 0.4, 3.2]);
  await shot(p, 'battery-on');
  // 스위치를 연다(말풍선 → 동작)
  await p.evaluate(() => window.__museum.hud(true));
  await p.evaluate(() => window.__museum.goto('switch'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.open('switch'));
  await p.waitForTimeout(1500);
  const t1 = await text(p, '#toast');
  const c1 = await circuit(p);
  await p.waitForTimeout(800);
  const c2 = await circuit(p);
  console.log('open', t1, JSON.stringify({ running: c1.running, lamp: c1.lamp, phase1: c1.phase, phase2: c2.phase, dots: c2.dots }));
  check(!c1.running && c1.lamp < 0.01, `스위치를 누르면 회로가 열리고 전등이 꺼짐 (lamp ${c1.lamp.toFixed(3)}) 「${t1}」`);
  check(c1.phase.every((s, k) => Math.abs(s - c2.phase[k]) < 1e-6), '회로가 열리면 알갱이가 그 자리에 멈춤');
  check(c2.dots === r.dots, `알갱이 수 그대로 (${c2.dots})`);
  await p.evaluate(() => window.__museum.hud(false));
  await cam(p, [-1.2, 2.2, 8.2], [-1.2, 0.4, 3.2]);
  await shot(p, 'battery-off');
  await cam(p, [0, 4.6, WZ + 6.2], [0, 4.6, WZ]);
  await shot(p, 'lamp-off');
  await cam(p, [0, 6.5, 13], [0, 2.2, -10]);
  await shot(p, 'wide-off');
  // 다시 닫는다
  await p.evaluate(() => window.__museum.hud(true));
  await p.evaluate(() => window.__museum.place(-2.6, 4.7, Math.PI));
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__museum.open('switch'));
  await p.waitForTimeout(1500);
  const t2 = await text(p, '#toast');
  const d1 = await circuit(p);
  await p.waitForTimeout(600);
  const d2 = await circuit(p);
  const mv = d1.phase.map((s, k) => ((d2.phase[k] - s + L) % L));
  console.log('close', t2, JSON.stringify({ running: d1.running, lamp: d1.lamp, mv, dots: d2.dots }));
  check(d1.running && d1.lamp > 0.99 && mv.every((d) => d > 0.2), `다시 누르면 흐르고 전등이 켜짐 「${t2}」`);
  check(d2.dots === r.dots && d2.dotsOff < 1e-3, '다시 흘러도 알갱이 수·자리 그대로');
  await p.close();
}

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open(HASH, env);
    await ready(p, 'lobby', MUSEUM);
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    const ids = s.interactables?.map((i) => i.id) ?? [];
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: ids }));
    check(['station:timeline', 'station:compare', 'station:people', 'talk:guide', 'door:home', 'switch', 'soon:spark', 'soon:semi', 'soon:parts', 'soon:bench'].every((x) => ids.includes(x)), '전시대·문·스위치 말풍선이 모두 있음');
    check(Array.from({ length: 16 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '부품 카드 말풍선 16개');
    const views = [
      ['top', [0.5, 34, 0.01], [0.5, 0, -2]],
      ['wide', [0, 6.5, 13], [0, 2.2, -10]],
      ['aisle', [0, 1.6, 6.5], [0, 1.6, -14]],
      ['floor-row1', [-4.5, 2.2, 7.4], [-4.5, 0.3, 3.0]],
      ['floor-row2', [0, 2.2, 2.6], [0, 0.3, -1.8]],
      ['floor-row3', [0, 2.2, -2.4], [0, 0.3, -6.6]],
      ['wall-low', [0, 1.7, -9.2], [0, 1.6, WZ]],
      ['wall-mid', [2, 3.0, -8.4], [2, 3.4, WZ]],
      ['wall-top', [0, 3.6, -6.5], [0, 5.4, WZ]],
      ['walk-side', [-10.5, 1.6, 2.0], [4, 1.0, -10]],
      ['walk-east', [10.5, 1.6, 2.0], [-4, 1.0, -10]],
      ['westdoors', [-4, 2.2, -2.5], [-12, 2.0, -2.5]],
      ['eastdoors', [4, 2.2, -2.5], [12, 2.0, -2.5]],
      ['compare', [-5.2, 2.6, 10.2], [-12, 2.5, 10.2]],
      ['people', [5.2, 2.6, 10.2], [12, 2.5, 10.2]],
      ['entrance', [0, 2.2, 13.4], [0, 1.4, 4]],
      ['south', [0, 2.8, 4], [0, 2.6, 14]],
      ['plaza', [-9, 2.6, 11], [3, 1.0, -6]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'aisle', 'wall-low', 'wall-top', 'walk-side', 'walk-east', 'plaza', 'south'].includes(n)) await calls(p, `${env} ${n}`);
      await shot(p, `${n}-${env}`);
    }
    await p.evaluate(() => window.__museum.hud(true));
    await p.evaluate(() => window.__museum.place(0, 12.4, Math.PI));
    await p.waitForTimeout(500);
    if (!ONLY || ONLY.includes('exp')) {
      await p.evaluate(() => window.__museum.goto('timeline'));
      await p.waitForTimeout(600);
      await p.evaluate(() => window.__museum.open('timeline'));
      await p.waitForTimeout(1900);
      const n = await p.evaluate(() => document.querySelectorAll('.tm-years button').length);
      check(n === 16, `연도 단추 16개 (${n})`);
      const seen = new Set();
      const cardTexts = [];
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(k % 5 === 0 ? 1300 : 350);
        const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        cardTexts.push(card);
        if ([0, 6, 8, 11, 14, 15].includes(k)) {
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 16, `카드 16장 글이 모두 다름 (${seen.size})`);
      if (env === 'bright') for (const [k, c] of cardTexts.entries()) console.log(`card ${k + 1}:`, c.slice(0, 300));
      const all = cardTexts.join(' ');
      check(!/세계 최초/.test(all), '「세계 최초」 없음');
      check(/1947년 12월/.test(cardTexts[11] ?? '') && /벨 연구소/.test(cardTexts[11] ?? ''), '카드 12: 1947년 12월 · 벨 연구소(값 표 채택 이름)');
      check(/펄 스트리트/.test(cardTexts[6] ?? '') && /약 400개/.test(cardTexts[6] ?? ''), '카드 7: 펄 스트리트 발전소 · 약 400개');
      check(['우리나라'].every((w) => [8, 9, 14].every((k) => (cardTexts[k] ?? '').includes(w))), '카드 9·10·15에 「우리나라」 표시');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      // 부품 말풍선으로 연 카드
      await p.evaluate(() => window.__museum.open('card:16'));
      await p.waitForTimeout(1900);
      const c16 = await p.evaluate(() => document.querySelector('.tm-ev')?.innerText ?? '');
      check(/발광 다이오드|엘이디/.test(c16), '부품 말풍선 card:16 → 카드 16(흰빛 전등)');
      await shot(p, `exp-card16-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'people', `exp-people-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/볼타/.test(t) && /패러데이/.test(t) && /홀로니악/.test(t), '사람 창: 볼타·패러데이·홀로니악');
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
        check(/볼타/.test(t) && /건전지/.test(t) && /진공관/.test(t) && /집적 회로/.test(t), '견줌 벽: 볼타 전지→건전지, 탄소 전구→전등, 진공관→집적 회로');
        // 겹쳐 보기 손잡이
        const op = await p.evaluate(() => {
          const r = document.querySelector('.tt-cmp input[type=range]');
          if (!r) return null;
          r.value = '100';
          r.dispatchEvent(new Event('input'));
          return r.previousElementSibling?.querySelector('canvas:last-child')?.style.opacity ?? null;
        });
        check(op === '1', `겹쳐 보기 손잡이가 지금 그림을 짙게 함 (${op})`);
      });
      await openExp(p, 'guide', `exp-guide-${env}`, async () => {
        const n3 = await p.evaluate(() => document.querySelectorAll('.mk-exp-halls button').length);
        check(n3 === 4, `안내 로봇 관 단추 4개 (${n3})`);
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
      for (const h of ['spark', 'semi', 'parts', 'bench']) {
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
    const p = await open(HASH, env, 390, 844);
    await ready(p, 'lobby', MUSEUM);
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=11');
      await p.waitForTimeout(1300);
    });
    await openExp(p, 'people', `m390-people-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-elec', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-elec')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「전기·전자 박물관」이 열림으로');
  await p.locator('.home-tech-elec').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-elec').click());
  await ready(p, 'lobby', MUSEUM);
  check((await p.evaluate(() => location.hash)) === HASH, `카드 → ${HASH} 로비`);
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-elec', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-elec')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-elec').click());
  await ready(p, 'lobby', MUSEUM);
  check(true, '홈 → 로비 두 번째도 열림');
  await p.goto(BASE + HASH + '/parts', { waitUntil: 'load' });
  await ready(p, 'parts', MUSEUM);
  await shot(p, 'soon-hall-parts');
  check(true, `닫힌 관 주소 ${HASH}/parts → 준비 중 빈 관`);
  await p.close();
}

if (what === 'all' || what === 'regress') {
  for (const [hash, museum, name] of [
    ['#/tech/soc', 'tech-soc', 'soc'],
    ['#/tech/inv', 'tech-inv', 'inv'],
    ['#/tech/comm', 'tech-comm', 'comm']
  ]) {
    const p = await open(hash, 'bright');
    await ready(p, 'lobby', museum);
    await calls(p, `regress ${name}`);
    await shot(p, `regress-${name}`);
    check(true, `회귀: ${name} 로비가 열림`);
    await p.close();
  }
}

await browser.close();
console.log('calls summary', JSON.stringify(callLog));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
console.log(fails.length ? `FAILS ${fails.length}:\n` + fails.join('\n') : 'all checks ok');
