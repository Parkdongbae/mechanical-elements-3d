// 생명기술 박물관 로비 촬영·검증: node scripts/tech-bio-lobby-verify.mjs [bright|dark|both] [desk|mobile|flow|regress|all]
// 그림은 shots/tech/biol-*.png. 장면마다 그리기 호출 수(250 미만), 연표 카드 20장·견줌 벽·사람 판·닫힌 문 안내·안내 로봇·수첩·홈 ↔ 로비 왕복,
// 390 × 844 화면 넘침을 확인하고, 기둥 훅(window.__bioLobby — 개발 서버에서만)으로 꼬리표·소품 높이(0.8~2.4 m), 가로대 20개 간격, 도는 것을 잰다.
// 끝에 콘솔 오류를 모아 출력한다. 브라우저는 하나만 띄우고, 쪽은 한 번에 하나만 연다(ONLY=wide,front 로 장면을 고른다).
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
  // 다른 작업자가 파일을 고쳐도 촬영 중에 쪽이 다시 읽히지 않게 vite 클라이언트를 빈 것으로 바꾼다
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
      await page.screenshot({ path: 'shots/tech/biol-_failed.png' }).catch(() => {});
      console.log('NOT READY', want, '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(900);
}

const shot = async (p, name) => {
  const file = `shots/tech/biol-${name}.png`;
  await p.screenshot({ path: file });
  console.log('shot', file);
};
const callLog = [];
async function calls(p, label) {
  await p.waitForTimeout(400);
  const i = await p.evaluate(() => window.__museum?.info());
  console.log('calls', label, i?.calls, 'tris', i?.triangles);
  callLog.push([label, i?.calls ?? 0]);
  if (!label.startsWith('regress')) check((i?.calls ?? 999) < 250, `그리기 호출 250 미만: ${label} = ${i?.calls}`);
}
async function cam(p, pos, target) {
  await p.evaluate(([a, b]) => window.__museum.view(a, b), [pos, target]);
  await p.evaluate(() => window.__museum.hud(false));
  await p.waitForTimeout(800);
}
async function panelCheck(p, label) {
  await p.waitForTimeout(400);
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
  await p.waitForTimeout(1900);
  if (after) await after();
  await panelCheck(p, label);
  await shot(p, label);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
}
const text = (p, sel) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel);

/** 기둥·선반 재기: 꼬리표와 소품 높이, 가로대 간격, 도는지 */
async function pillarCheck(p) {
  const a = await p.evaluate(() => window.__bioLobby?.() ?? null);
  if (!a) {
    check(false, '기둥 검사 훅이 없음');
    return;
  }
  await p.waitForTimeout(2000);
  const b = await p.evaluate(() => window.__bioLobby());
  const gaps = a.rungs.slice(1).map((y, k) => y - a.rungs[k]);
  console.log('pillar', JSON.stringify({ tagLow: +a.tagLow.toFixed(3), tagHigh: +a.tagHigh.toFixed(3), propHigh: +a.propHigh.toFixed(3), rungLow: a.rungs[0], rungHigh: a.rungs.at(-1), gapMin: +Math.min(...gaps).toFixed(3), turned: +(b.angle - a.angle).toFixed(3) }));
  check(a.rungs.length === 20 && gaps.every((g) => g > 0.25), '가로대 20개, 아래에서 위로 0.25 m 넘는 간격');
  check(a.tagLow >= 0.78 && a.propHigh <= 2.4, `꼬리표·소품이 걷는 높이 0.8~2.4 m (${a.tagLow.toFixed(2)}~${a.propHigh.toFixed(2)})`);
  check(Math.abs(b.angle - a.angle) > 0.05, '기둥이 천천히 돎');
}

const HALLS = ['grow', 'germ', 'body', 'gene'];
const envs = envArg === 'both' ? ['bright', 'dark'] : [envArg];
const ONLY = process.env.ONLY;
const PZ = -2;

try {
  if (what === 'all' || what === 'desk') {
    for (const env of envs) {
      const p = await open('#/tech/bio', env);
      await ready(p, 'lobby', 'tech-bio');
      await calls(p, `${env} spawn`);
      await shot(p, `spawn-${env}`);
      const s = await p.evaluate(() => window.__museum.state());
      const ids = s.interactables?.map((i) => i.id) ?? [];
      const need = ['station:timeline', 'station:compare', 'station:people', 'talk:guide', 'door:home', ...HALLS.map((h) => `soon:${h}`)];
      check(need.every((x) => ids.includes(x)), `전시대·문 말풍선이 모두 있음 ${need.filter((x) => !ids.includes(x)).join(',')}`);
      check(Array.from({ length: 20 }, (_, k) => `card:${k + 1}`).every((x) => ids.includes(x)), '연표 카드 말풍선 20개');
      await pillarCheck(p);
      const views = [
        ['top', [0, 34, 0.01], [0, 0, 0]],
        ['corner', [10.5, 7.0, 12.5], [-3, 1.5, -5]],
        ['wide', [0, 5.6, 13.2], [0, 2.8, -4]],
        // 걷는 눈높이로 기둥 둘레를 한 바퀴
        ['front', [0, 1.6, 6.2], [0, 2.6, PZ]],
        ['pillar-e', [9.0, 1.6, PZ + 2], [0, 2.9, PZ]],
        ['pillar-n', [1.5, 1.6, -11.5], [0, 2.9, PZ]],
        ['pillar-w', [-9.0, 1.6, PZ + 1], [0, 2.9, PZ]],
        ['tags-se', [3.6, 1.6, 3.4], [1.9, 1.3, 0.6]],
        ['tags-ne', [4.4, 1.6, -6.2], [2.2, 1.6, -4.2]],
        ['tags-w', [-6.4, 1.6, -3.0], [-3.2, 1.7, -2.2]],
        ['pillar-top', [2.6, 1.6, 4.0], [0, 5.6, PZ]],
        ['pillar-low', [0.2, 1.6, 4.4], [0, 0.9, PZ]],
        ['westdoors', [-3.6, 2.4, 7.0], [-12, 2.0, -1.5]],
        ['eastdoors', [3.6, 2.4, 7.0], [12, 2.0, -1.5]],
        ['door-w1', [-7.0, 1.8, 2.5], [-12, 1.9, 2.5]],
        ['compare', [5.0, 2.6, 9.3], [12, 2.55, 9.3]],
        ['people', [0, 2.8, -6.6], [0, 3.1, -14]],
        ['frame', [-6.6, 2.3, 9.4], [-12, 2.4, 9.4]],
        ['controls', [5.6, 2.0, 9.4], [5.6, 2.3, 14]],
        ['strip', [0, 2.9, 10.6], [0, 0, 6.6]]
      ];
      for (const [n, a, b] of views) {
        if (ONLY && !ONLY.split(',').includes(n)) continue;
        await cam(p, a, b);
        await calls(p, `${env} ${n}`);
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
        check(n === 20, `연도 단추 20개 (${n})`);
        const cards = [];
        for (let k = 0; k < n; k++) {
          await p.click(`.tm-years button >> nth=${k}`);
          const pic = k % 5 === 0 || k === 19;
          await p.waitForTimeout(pic ? 1400 : 350);
          const card = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
          cards.push(card);
          if (!/이어지는 관/.test(card) || !/그래서/.test(card)) check(false, `카드 ${k + 1}: 「그래서」·「이어지는 관」이 보임`);
          if (pic) {
            await panelCheck(p, `timeline-ev${k + 1}-${env}`);
            await calls(p, `${env} 카드 ${k + 1}`);
            await shot(p, `exp-timeline-ev${k + 1}-${env}`);
          }
        }
        check(new Set(cards).size === 20, `카드 20장 글이 모두 다름 (${new Set(cards).size})`);
        if (env === 'bright') cards.forEach((c, k) => console.log(`card ${k + 1}:`, c.slice(0, 220)));
        const all = cards.join(' ');
        check(/한 병원/.test(cards[15] ?? ''), '카드 16: 병원 이름 없이 「한 병원」');
        check(/로슬린 연구소/.test(cards[17] ?? ''), '카드 18: 로슬린 연구소');
        const latin = all.match(/[A-Za-z]{2,}/g) ?? [];
        check(latin.length === 0, `카드 글에 영어 낱말 없음 ${[...new Set(latin)].join(',')}`);
        check(!/세계 최초|노벨|전쟁/.test(all), '카드 글에 「세계 최초」·상·전쟁 없음');
        await p.keyboard.press('Escape');
        await p.waitForTimeout(900);
        // 꼬리표 말풍선으로 연 카드 20장
        let okCards = 0;
        for (let k = 1; k <= 20; k++) {
          await p.evaluate((x) => window.__museum.open(`card:${x}`), k);
          await p.waitForTimeout(700);
          const cur = await p.evaluate(() => (document.querySelector('.tm-ev')?.innerText ?? '').replace(/\s+/g, ' '));
          if (cur === cards[k - 1]) okCards++;
          else console.log(`card:${k} 다름:`, cur.slice(0, 80));
          await p.keyboard.press('Escape');
          await p.waitForTimeout(500);
        }
        check(okCards === 20, `꼬리표 말풍선 card:1~20 이 저마다 제 카드를 엶 (${okCards})`);
        await openExp(p, 'people', `exp-people-${env}`);
        if (ids.includes('station:photos')) await openExp(p, 'photos', `exp-photos-${env}`);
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
      }
      await p.close();
    }
  }

  if (what === 'all' || what === 'mobile') {
    for (const env of envs) {
      const p = await open('#/tech/bio', env, 390, 844);
      await ready(p, 'lobby', 'tech-bio');
      await calls(p, `m390 ${env} spawn`);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      check(w[0] <= w[1] + 1, `390 화면 가로 넘침 없음 (${w.join('/')})`);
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
    // 홈 → 생명기술 카드 → 로비 → 출구 → 홈 → 다시 로비 → 닫힌 관 주소
    const p = await open('#/', 'bright');
    await p.waitForSelector('.home-tech-bio', { timeout: 60000 });
    check(!(await p.evaluate(() => document.querySelector('.home-tech-bio')?.classList.contains('is-soon'))), '홈 카드 「생명기술 박물관」이 열림으로');
    await p.locator('.home-tech-bio').scrollIntoViewIfNeeded();
    await p.waitForTimeout(400);
    await shot(p, 'home-card');
    await p.evaluate(() => document.querySelector('.home-tech-bio').click());
    await ready(p, 'lobby', 'tech-bio');
    check((await p.evaluate(() => location.hash)) === '#/tech/bio', '카드 → #/tech/bio 로비');
    await p.evaluate(() => window.__museum.goto('home'));
    await p.waitForTimeout(600);
    await p.evaluate(() => window.__museum.interact());
    await p.waitForTimeout(2500);
    const h1 = await p.evaluate(() => location.hash);
    check(h1 === '' || h1 === '#/' || h1 === '#', `출구 → 홈 (${h1})`);
    await p.waitForSelector('.home-tech-bio', { timeout: 30000 }).catch(() => {});
    check(await p.evaluate(() => !!document.querySelector('.home-tech-bio')), '홈에 돌아와 카드가 다시 보임');
    await p.evaluate(() => document.querySelector('.home-tech-bio').click());
    await ready(p, 'lobby', 'tech-bio');
    check(true, '홈 → 로비 두 번째도 열림');
    await p.goto(BASE + '#/tech/bio/germ', { waitUntil: 'load' });
    await ready(p, 'germ', 'tech-bio');
    await shot(p, 'soon-hall-germ');
    check(true, '닫힌 관 주소 #/tech/bio/germ → 준비 중 빈 관');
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
      check(true, `${name} 로비가 열림`);
      await p.close();
    }
  }
} finally {
  await browser.close();
}

console.log('calls max', JSON.stringify(callLog.filter(([l]) => !l.startsWith('regress')).sort((a, b) => b[1] - a[1]).slice(0, 5)));
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
console.log(fails.length ? `FAILS ${fails.length}:\n` + fails.join('\n') : 'all checks ok');
