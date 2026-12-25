// 에너지 박물관 로비 촬영·검증: node scripts/tech-energy-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|band|all]
// 그림은 shots/tech/enl-*.png. 장면마다 그리기 호출 수, 연표 카드 18장·견줌 벽·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복을 확인하고,
// 「에너지가 바뀌는 길」 띠(window.__energyBand — 개발 서버에서만)의 빠르기 이음(벨트 양쪽 겉 빠르기, 톱니 비·위상)을
// 손잡이(물길 열기·바람 보내기·증기 넣기) 앞뒤로 잰다. 끝에 콘솔 오류를 모아 출력한다(scripts/tech-soc-lobby-verify.mjs 와 같은 띄우기).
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
      await page.screenshot({ path: 'shots/tech/enl-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/enl-${name}.png`;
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
  // 창이 미끄러져 들어오는 움직임이 끝날 때까지(자리가 0.4초 동안 그대로일 때까지) 기다린 뒤 잰다
  await p.evaluate(async () => {
    let last = '';
    let same = 0;
    for (let k = 0; k < 30 && same < 2; k++) {
      const r = document.querySelector('.mk-exp')?.getBoundingClientRect();
      const s = r ? `${r.top},${r.left}` : '';
      same = s === last ? same + 1 : 0;
      last = s;
      await new Promise((q) => setTimeout(q, 200));
    }
  });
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

/** 띠 재기: 벨트 양쪽 겉 빠르기 같음, 톱니 비 = -40/16, 위상 오차 0 */
async function bandCheck(p, label) {
  const r = await p.evaluate(() => (window.__energyBand ? window.__energyBand() : null));
  if (!r) {
    check(false, `띠 검사 훅이 없음(${label})`);
    return null;
  }
  const beltErr = Math.max(...['beltWater', 'beltSteam', 'beltWind'].map((k) => Math.abs(r[k][0] - r[k][1])));
  const ratio = r.gen / r.shaft;
  const bright = r.bulbs.reduce((s, v) => s + v, 0) / r.bulbs.length;
  console.log('band', label, JSON.stringify({ valve: r.valve, wind: r.wind, steam: r.steam, shaft: +r.shaft.toFixed(3), wheel: +r.wheel.toFixed(3), fly: +r.fly.toFixed(3), windmill: +r.windmill.toFixed(3), gen: +r.gen.toFixed(3), ratio: +ratio.toFixed(3), beltErr: +beltErr.toExponential(2), phaseErr: +r.gearPhaseErr.toExponential(2), flow: +r.flow.toFixed(2), bulbs: +bright.toFixed(2) }));
  check(beltErr < 1e-9 && Math.abs(ratio + 2.5) < 1e-9 && r.gearPhaseErr < 1e-6 && r.gearDist < 1e-9, `띠(${label}): 벨트 양쪽 겉 빠르기 같음, 톱니 비 -40/16, 위상 오차 0`);
  // 식이 아니라 화면 속 물체의 각도·벨트 무늬를 두 때에 읽어 견준다(벨트가 풀리 겉과 같이 가는지)
  const q = await p.evaluate(async () => {
    const a = window.__energyBand();
    await new Promise((s) => setTimeout(s, 700));
    const b = window.__energyBand();
    return { rot: Object.fromEntries(Object.keys(a.rot).map((k) => [k, b.rot[k] - a.rot[k]])), belt: b.beltPos.map((v, i) => v - a.beltPos[i]) };
  });
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const m = q.rot;
  console.log('measured', JSON.stringify(q));
  check(near(q.belt[0], m.wheel * 0.6) && near(q.belt[0], m.shaft * 0.3) && near(q.belt[1], m.fly * 0.8) && near(q.belt[1], m.looseB * 0.4) && near(q.belt[2], m.wind * 0.55) && near(q.belt[2], m.looseC * 0.35) && near(m.gen, -m.shaft * 2.5), `띠(${label}): 잰 각도로 견준 벨트 셋·풀리 여섯·톱니 둘의 겉 빠르기가 같음`);
  check(r.shaft < 0 && r.wheel < 0 && r.gen > 0, `띠(${label}): 물레방아·축은 같은 방향, 발전기 톱니는 반대 방향`);
  return { ...r, bright };
}

const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const WZ = -14;
const HALLS = ['fire', 'renew', 'future', 'lab'];

if (what === 'all' || what === 'band') {
  const p = await open('#/tech/energy', 'bright');
  await ready(p, 'lobby', 'tech-energy');
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(2500);
  const b0 = await bandCheck(p, '처음');
  await cam(p, [-3.6, 3.3, WZ + 10], [-3.6, 3.0, WZ]);
  await shot(p, 'band-west-a');
  await cam(p, [5.5, 3.3, WZ + 9], [5.5, 3.2, WZ]);
  await shot(p, 'band-east-a');
  // 물길 열기
  await p.evaluate(() => window.__museum.hud(true));
  await p.evaluate(() => window.__museum.goto('valve'));
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__museum.open('valve'));
  await p.waitForTimeout(600);
  const tv = await text(p, '#toast');
  await p.waitForTimeout(5000);
  const b1 = await bandCheck(p, '물길 열기');
  check(b1 && b0 && Math.abs(b1.shaft) > Math.abs(b0.shaft) * 1.8 && b1.bright > b0.bright + 0.15 && b1.flow > 0.9, `물길을 열면 축이 빨라지고 전구가 밝아짐 (${b0?.shaft.toFixed(2)} → ${b1?.shaft.toFixed(2)}, 밝기 ${b0?.bright.toFixed(2)} → ${b1?.bright.toFixed(2)}) 「${tv}」`);
  await p.evaluate(() => window.__museum.hud(false));
  await cam(p, [-8.2, 2.6, WZ + 5.2], [-8.2, 2.6, WZ]);
  await shot(p, 'band-wheel-open');
  await cam(p, [0.2, 3.2, WZ + 3.2], [0.0, 3.2, WZ]);
  await shot(p, 'band-gears');
  await p.waitForTimeout(700);
  await shot(p, 'band-gears-b');
  await cam(p, [6.6, 3.4, WZ + 6], [6.6, 3.6, WZ]);
  await shot(p, 'band-bulbs-open');
  // 바람 · 증기
  await p.evaluate(() => window.__museum.hud(true));
  for (const id of ['wind', 'steam']) {
    await p.evaluate((x) => window.__museum.goto(x), id);
    await p.waitForTimeout(500);
    await p.evaluate((x) => window.__museum.open(x), id);
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(5000);
  const b2 = await bandCheck(p, '셋 모두');
  check(b2 && b1 && Math.abs(b2.shaft) > Math.abs(b1.shaft) * 1.4 && Math.abs(b2.windmill) > 0.05 && Math.abs(b2.fly) > 0.05, `바람·증기를 이으면 풍차·플라이휠이 돌고 축이 더 빨라짐 (${b2?.shaft.toFixed(2)})`);
  await p.evaluate(() => window.__museum.hud(false));
  await cam(p, [-2.0, 3.0, WZ + 8], [-2.0, 3.2, WZ]);
  await shot(p, 'band-all');
  await cam(p, [-4.0, 1.5, WZ + 3.6], [-4.0, 1.4, WZ]);
  await shot(p, 'band-steam');
  await cam(p, [-0.8, 4.6, WZ + 4.6], [-0.8, 4.4, WZ]);
  await shot(p, 'band-windmill');
  await calls(p, 'band all-on');
  // 모두 끄기 → 다시 느려짐
  await p.evaluate(() => window.__museum.hud(true));
  for (const id of ['valve', 'wind', 'steam']) {
    await p.evaluate((x) => window.__museum.goto(x), id);
    await p.waitForTimeout(400);
    await p.evaluate((x) => window.__museum.open(x), id);
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(7000);
  const b3 = await bandCheck(p, '모두 끄기');
  check(b3 && Math.abs(b3.shaft) < Math.abs(b2.shaft) * 0.5, `끄면 다시 느려짐 (${b3?.shaft.toFixed(2)})`);
  await p.close();
}

if (what === 'all' || what === 'desk') {
  for (const env of envs) {
    const p = await open('#/tech/energy', env);
    await ready(p, 'lobby', 'tech-energy');
    await calls(p, `${env} spawn`);
    await shot(p, `spawn-${env}`);
    const s = await p.evaluate(() => window.__museum.state());
    console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, doors: s.doors?.map((d) => d.to), inter: s.interactables?.map((i) => i.id) }));
    const ids = s.interactables?.map((i) => i.id) ?? [];
    check(['station:timeline', 'station:band', 'station:compare', 'station:people', 'talk:guide', 'door:home', 'valve', 'wind', 'steam', ...HALLS.map((h) => `soon:${h}`)].every((x) => ids.includes(x)), '전시대·문·손잡이 말풍선이 모두 있음');
    check(Array.from({ length: 18 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '연표 카드 말풍선 18개');
    const views = [
      ['top', [0, 34, 0.01], [0, 0, 0]],
      ['wide', [0, 6.5, 13], [0, 2.6, -10]],
      ['aisle', [0, 1.6, 4], [0, 2.6, -14]],
      ['walk-w', [-8.4, 1.6, -9.2], [-8.4, 2.4, -14]],
      ['walk-wc', [-4.2, 1.6, -9.4], [-4.2, 2.4, -14]],
      ['walk-c', [0, 1.6, -9.4], [0, 2.4, -14]],
      ['walk-ec', [4.4, 1.6, -9.4], [4.4, 2.4, -14]],
      ['walk-e', [8.4, 1.6, -9.2], [8.4, 2.4, -14]],
      ['walk-side', [-10.5, 1.7, -8.5], [2, 2.6, -13.6]],
      ['cards-w', [-6.0, 1.5, -8.6], [-6.0, 1.0, -11]],
      ['cards-e', [6.0, 1.5, -8.6], [6.0, 1.0, -11]],
      ['westdoors', [-4, 2.2, -1.5], [-12, 2.0, -1.5]],
      ['eastdoors', [4, 2.2, -1.5], [12, 2.0, -1.5]],
      ['compare', [-6.4, 2.6, 10.4], [-12, 2.4, 10.4]],
      ['people', [6.4, 2.6, 10.4], [12, 2.45, 10.4]],
      ['entrance', [0, 2.2, 13.4], [0, 1.4, 6]],
      ['frame', [-2.2, 1.8, 8.8], [-3.6, 1.6, 6.2]],
      ['controls', [2.2, 1.8, 8.8], [3.6, 1.6, 6.2]],
      ['plaza', [-9, 2.4, 9], [3, 1.4, -6]],
      ['south', [0, 3.2, 2], [0, 3.0, 14]]
    ];
    for (const [n, a, b] of views) {
      if (ONLY && !ONLY.split(',').includes(n)) continue;
      await cam(p, a, b);
      if (['top', 'wide', 'aisle', 'walk-w', 'walk-c', 'walk-e', 'walk-side', 'plaza', 'south'].includes(n)) await calls(p, `${env} ${n}`);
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
      check(n === 18, `연도 단추 18개 (${n})`);
      const seen = new Set();
      const cardTexts = [];
      for (let k = 0; k < n; k++) {
        await p.click(`.tm-years button >> nth=${k}`);
        await p.waitForTimeout(k % 5 === 0 ? 1300 : 350);
        const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
        seen.add(card.slice(0, 400));
        cardTexts.push(card);
        if (!(/이어지는 관/.test(card) && /그래서/.test(card))) check(false, `카드 ${k + 1}: 「그래서」·「이어지는 관」이 보임`);
        if (k % 5 === 0 || k === 17 || k === 8) {
          await panelCheck(p, `timeline-ev${k + 1}-${env}`);
          await shot(p, `exp-timeline-ev${k + 1}-${env}`);
        }
      }
      check(seen.size === 18, `카드 18장 글이 모두 다름 (${seen.size})`);
      if (env === 'bright') for (const [k, c] of cardTexts.entries()) console.log(`card ${k + 1}:`, c.slice(0, 260));
      const all = cardTexts.join(' ');
      check(!/세계 최초|세계에서 처음/.test(all), '연표에 「세계 최초」류 없음');
      check(/고리 1호기/.test(cardTexts[14] ?? ''), '카드 15: 고리 1호기(판정 17)');
      check(/펄 스트리트 발전소/.test(cardTexts[7] ?? ''), '카드 8: 값 표 채택 이름 펄 스트리트 발전소(2026-12-26 지시)');
      check(/우리나라/.test(cardTexts[8] ?? '') && /우리나라/.test(cardTexts[17] ?? ''), '카드 9·18: 「우리나라」 표시');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await p.evaluate(() => window.__museum.open('card:14'));
      await p.waitForTimeout(1900);
      const c14 = await p.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
      check(/소양강/.test(c14), '카드 말풍선 card:14 → 카드 14(소양강댐)');
      await shot(p, `exp-card14-${env}`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(900);
      await openExp(p, 'band', `exp-band-${env}`, async () => {
        const nb = await p.evaluate(() => document.querySelectorAll('.tt-cmp > li').length);
        check(nb === 8, `띠 창: 칸 여덟 (${nb})`);
      });
      await openExp(p, 'people', `exp-people-${env}`, async () => {
        const t = await text(p, '.mk-exp');
        check(/패러데이/.test(t) && /와트/.test(t), '사람 창: 패러데이·와트');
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
      for (const h of HALLS) {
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
    const p = await open('#/tech/energy', env, 390, 844);
    await ready(p, 'lobby', 'tech-energy');
    await calls(p, `m390 ${env} spawn`);
    await shot(p, `m390-spawn-${env}`);
    await openExp(p, 'timeline', `m390-timeline-${env}`, async () => {
      await p.click('.tm-years button >> nth=12');
      await p.waitForTimeout(1300);
    });
    await openExp(p, 'band', `m390-band-${env}`);
    await openExp(p, 'people', `m390-people-${env}`);
    await openExp(p, 'compare', `m390-compare-${env}`);
    await openExp(p, 'guide', `m390-guide-${env}`);
    await p.close();
  }
}

if (what === 'all' || what === 'flow') {
  const p = await open('#/', 'bright');
  await p.waitForSelector('.home-tech-energy', { timeout: 60000 });
  const soon = await p.evaluate(() => document.querySelector('.home-tech-energy')?.classList.contains('is-soon'));
  check(!soon, '홈 카드 「에너지 박물관」이 열림으로');
  await p.locator('.home-tech-energy').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, 'home-card');
  await p.evaluate(() => document.querySelector('.home-tech-energy').click());
  await ready(p, 'lobby', 'tech-energy');
  check((await p.evaluate(() => location.hash)) === '#/tech/energy', '카드 → #/tech/energy 로비');
  await p.evaluate(() => window.__museum.goto('home'));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__museum.interact());
  await p.waitForTimeout(2500);
  const h1 = await p.evaluate(() => location.hash);
  check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
  await p.waitForSelector('.home-tech-energy', { timeout: 30000 }).catch(() => {});
  check(await p.evaluate(() => !!document.querySelector('.home-tech-energy')), '홈에 돌아와 카드가 다시 보임');
  await p.evaluate(() => document.querySelector('.home-tech-energy').click());
  await ready(p, 'lobby', 'tech-energy');
  check(true, '홈 → 로비 두 번째도 열림');
  await p.goto(BASE + '#/tech/energy/future', { waitUntil: 'load' });
  await ready(p, 'future', 'tech-energy');
  await shot(p, 'soon-hall-future');
  check(true, '닫힌 관 주소 #/tech/energy/future → 준비 중 빈 관');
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
