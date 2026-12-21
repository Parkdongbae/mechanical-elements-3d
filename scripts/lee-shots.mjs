// 이병철·이건희 박물관 촬영·검증: node scripts/lee-shots.mjs <관|home|doors> [전시대|-] [시점] [크기] [밝기]
//  관: lobby | life | chip | phone | screen | parts | build | ship
//  전시대: 전시대 id(예: timeline, map, soon) 또는 문 'door:lobby'·'door:ship', 안내 로봇 'guide', 또는 '-'(없음)
//  시점: follow(들어선 자리, 3인칭) | near(전시대 앞으로 가서) | open(전시대 체험 열기) | wide(높은 곳에서 전경, HUD 숨김) | top(위에서)
//        | cam:x,y,z,tx,ty,tz(카메라 고정, HUD 숨김)
//  크기: 1280x800(기본) | 390x844 …   밝기: bright(밝은 전시장, 기본) | dark(어두운 전시장)
//  open 뒤 동작(환경 변수): TAB=1(두 번째 탭) · EVENT=n(연표 n번째 사건) · QUOTE=n(n번째 말) · PICK=n(회사 지도 n번째 회사 단추). TAB=2 는 세 번째 탭
//  home: 홈 화면의 「기업인 박물관」 줄(크기 인자를 두 번째 자리에: node scripts/lee-shots.mjs home 390x844)
//  doors: 로비에서 문 7개로 걸어가 들어가기 → 빈 관 첫 화면 → 로비 문으로 돌아오기(관마다 촬영)
//  progress: 세 박물관 진행 저장 키(musk-progress-v1·chung-progress-v1·lee-progress-v1)가 따로인지 — 로비 전시를 하나 보고 키별 값을 비교
// 그림은 shots/lee/ 에. 프레임 시간(평균·95%·최악, fps)과 그리기 호출 수를 함께 찍는다. 콘솔 오류는 끝에 모아 출력.
// 촬영 중 다른 파일이 바뀌어도 vite 가 페이지를 새로 불러 흐름이 끊기지 않게 HMR 연결을 빈 모듈로 바꾼다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const hall = args[0] ?? 'lobby';
const homeMode = hall === 'home';
const station = homeMode ? '-' : (args[1] ?? '-');
const view = homeMode ? 'home' : (args[2] ?? 'follow');
const size = homeMode ? (args[1] ?? '1280x800') : (args[3] ?? '1280x800');
const env = homeMode ? (args[2] ?? 'bright') : (args[4] ?? 'bright');
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? `http://localhost:${process.env.PORT ?? 5281}/`;
mkdirSync('shots/lee', { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
});
const errors = [];

async function open(hash) {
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
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.quality = t.quality;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      if (!sessionStorage.getItem('lee-env-init')) {
        sessionStorage.setItem('lee-env-init', '1');
        localStorage.setItem('musk-theme-v1', t.env);
      }
    } catch {}
  }, { quality: process.env.QUALITY ?? 'high', env: env === 'dark' ? 'dark' : 'bright' });
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

async function ready(page, want, timeout = 90000) {
  await page
    .waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && window.__museum.state().museum === 'lee' && !document.querySelector('.mk-fade.is-on'), want, { timeout })
    .catch(async (e) => {
      await page.screenshot({ path: 'shots/lee/_failed.png' }).catch(() => {});
      console.log('NOT READY', want, JSON.stringify(await page.evaluate(() => window.__museum?.state()).catch(() => null)), '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(700);
}

const st = (p) => p.evaluate(() => window.__museum?.state());
const shot = async (p, name) => {
  const file = `shots/lee/${name}.png`;
  await p.screenshot({ path: file });
  console.log('shot', file);
};
const tag = `${W}x${H}-${env}${process.env.QUALITY === 'low' ? '-low' : ''}`;

async function measure(p, ms = 2000) {
  await p.evaluate(() => window.__museum?.frames(true));
  await p.waitForTimeout(ms);
  const f = await p.evaluate(() => window.__museum?.frames(false));
  const i = await p.evaluate(() => window.__museum?.info());
  console.log('frames', JSON.stringify(f), 'calls', i?.calls, 'tris', i?.triangles, 'geo', i?.geometries, 'tex', i?.textures);
  return f;
}

async function holdKey(p, key, ms) {
  await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  await p.keyboard.up(key);
}

/** 문/전시대를 향해 W 로 걸어가 near 가 id 가 될 때까지 */
async function walkTo(p, id, ms = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await st(p);
    if (!s) return false;
    if (s.near === id) return true;
    const it = s.interactables.find((i) => i.id === id);
    if (!it) return false;
    const yaw = Math.atan2(s.player.x - it.x, s.player.z - it.z);
    await p.evaluate((y) => window.__museum.look(y), yaw);
    await holdKey(p, 'w', 250);
  }
  return (await st(p)).near === id;
}

if (homeMode) {
  const p = await open('');
  await p.waitForSelector('.home-museums', { timeout: 20000 });
  const row = await p.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const box = (s) => {
      const q = r(s);
      return q && [q.x, q.y, q.width, q.height].map(Math.round);
    };
    const a = r('.home-chung');
    const l = r('.home-lee');
    const b = r('.home-musk');
    const md = r('.home-md');
    const order = [...document.querySelectorAll('.home-museums > .home-mm')].map((e) => e.dataset.mode);
    const count = document.querySelector('.home-museums-group .home-group-count')?.textContent;
    // 카드 안 글·그림이 카드 밖으로 넘치는지
    const over = [...document.querySelectorAll('.home-museums > .home-mm, .home-museums > .home-mm *')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible' && e.children.length === 0).length;
    return { chung: box('.home-chung'), lee: box('.home-lee'), musk: box('.home-musk'), order, count, aboveMd: !!(a && md && a.y < md.y), sameRow: !!(a && l && b && Math.abs(a.y - b.y) < 2 && Math.abs(a.y - l.y) < 2), over };
  });
  console.log('home row', JSON.stringify(row));
  await p.locator('.home-museums-group').scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -60));
  await p.waitForTimeout(600);
  await shot(p, `home-${tag}`);
  await p.close();
} else if (hall === 'progress') {
  // 세 박물관 저장 키가 따로인지: 머스크·정주영 키에 본 전시를 미리 넣고 → 이 박물관 로비에서 연표를 본 뒤 →
  // 정주영·머스크 로비에 들어갔다 나와도 앞의 두 키의 「본 전시」가 그대로인지, 이 박물관 것은 lee-progress-v1 에만 쌓이는지
  const keys = ['musk-progress-v1', 'chung-progress-v1', 'lee-progress-v1'];
  const seed = {
    'musk-progress-v1': { v: 1, seen: { tesla: ['x-test'] }, stations: {}, titles: {}, quizTotal: {}, quiz: { tesla: 2 }, badges: [] },
    'chung-progress-v1': { v: 1, seen: { build: ['y-test'] }, stations: {}, titles: {}, quizTotal: {}, quiz: {}, badges: [] }
  };
  const p = await open('#/lee');
  await ready(p, 'lobby');
  await p.evaluate((sd) => {
    for (const [k, v] of Object.entries(sd)) localStorage.setItem(k, JSON.stringify(v));
    localStorage.removeItem('lee-progress-v1');
  }, seed);
  await p.reload({ waitUntil: 'load', timeout: 120000 });
  await ready(p, 'lobby');
  await p.evaluate(() => window.__museum.open('timeline'));
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  const read = () => p.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, JSON.parse(localStorage.getItem(k) ?? 'null')])), keys);
  const a1 = await read();
  console.log('lee 본 전시', JSON.stringify(a1['lee-progress-v1']?.seen), '| musk', JSON.stringify(a1['musk-progress-v1']?.seen), '| chung', JSON.stringify(a1['chung-progress-v1']?.seen));
  for (const m of ['chung', 'musk']) {
    await p.evaluate((h) => (location.hash = h), '#/' + m);
    await p.waitForFunction((mm) => window.__museum?.state().museum === mm && window.__museum.state().ready && window.__museum.state().hall === 'lobby', m, { timeout: 90000 });
    await p.waitForTimeout(1500);
    console.log(m, 'progress', JSON.stringify((await st(p)).progress));
  }
  await p.evaluate(() => (location.hash = '#/lee'));
  await p.waitForFunction(() => window.__museum?.state().museum === 'lee' && window.__museum.state().ready, null, { timeout: 90000 });
  const a2 = await read();
  const same = (k) => JSON.stringify(a2[k]?.seen) === JSON.stringify(seed[k]?.seen ?? a1[k]?.seen);
  console.log('musk seen 그대로', same('musk-progress-v1'), '| chung seen 그대로', same('chung-progress-v1'), '| lee seen', JSON.stringify(a2['lee-progress-v1']?.seen), '| musk quiz', JSON.stringify(a2['musk-progress-v1']?.quiz));
  await p.close();
} else if (hall === 'doors') {
  const p = await open('#/lee');
  await ready(p, 'lobby');
  const halls = ['life', 'chip', 'phone', 'screen', 'parts', 'build', 'ship'];
  for (const h of halls) {
    await p.evaluate((id) => {
      const it = window.__museum.state().interactables.find((i) => i.id === 'door:' + id);
      window.__museum.place(it.x * 0.55, it.z * 0.55, Math.atan2(it.x, it.z));
    }, h);
    await p.waitForTimeout(300);
    const walked = await walkTo(p, `door:${h}`);
    if (!walked) {
      await p.evaluate((id) => window.__museum.goto('door:' + id), h);
      await p.waitForTimeout(400);
    }
    await p.keyboard.press('e');
    await ready(p, h);
    const s = await st(p);
    await shot(p, `door-${h}-${tag}`);
    // 빈 관 안내 전시대 열어 보기
    await p.evaluate(() => window.__museum.open('soon'));
    await p.waitForTimeout(1300);
    const soonOpen = (await st(p)).exp;
    await shot(p, `door-${h}-soon-${tag}`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(900);
    // 걸어서 로비 문으로 → 로비(그 관 문 앞에 서는지)
    const back = await walkTo(p, 'door:lobby', 15000);
    if (!back) {
      await p.evaluate(() => window.__museum.goto('door:lobby'));
      await p.waitForTimeout(300);
    }
    await p.keyboard.press('e');
    await ready(p, 'lobby');
    const l = await st(p);
    const door = l.doors.find((d) => d.to === h);
    console.log(JSON.stringify({ hall: h, walkedIn: walked, spawn: s.player, soonOpen, walkedBack: back, lobbyAt: l.player, nearDoor: door ? +Math.hypot(l.player.x - door.x, l.player.z - door.z).toFixed(2) : null }));
  }
  await shot(p, `doors-back-lobby-${tag}`);
  await p.close();
} else {
  const p = await open(`#/lee${hall === 'lobby' ? '' : '/' + hall}`);
  await ready(p, hall);
  if (station !== '-' && (view === 'near' || view === 'open' || view === 'follow')) {
    await p.evaluate((id) => window.__museum.goto(id), station);
    await p.waitForTimeout(700);
  }
  if (view === 'open') {
    await p.evaluate((id) => window.__museum.open(id), station);
    await p.waitForTimeout(1800);
    if (process.env.TAB) {
      await p.click(`.mk-tl-tabs button >> nth=${process.env.TAB}`);
      await p.waitForTimeout(1300);
    }
    if (process.env.EVENT) {
      await p.locator('.mk-exp input[type=range]').fill(process.env.EVENT);
      await p.waitForTimeout(1300);
    }
    if (process.env.QUOTE) {
      await p.click(`.mk-q-dots button >> nth=${process.env.QUOTE}`);
      await p.waitForTimeout(1300);
    }
    if (process.env.PICK) {
      await p.click(`.mk-tree-list button >> nth=${process.env.PICK}`);
      await p.waitForTimeout(1300);
    }
    // SWEEP=events|quotes: 연표 사건(또는 말)을 하나씩 넘기며 모두 찍고, 창 안 글 넘침·잘림을 숫자로 적는다
    if (process.env.SWEEP) {
      const quotes = process.env.SWEEP === 'quotes';
      if (quotes) {
        await p.click('.mk-tl-tabs button >> nth=1');
        await p.waitForTimeout(1200);
      }
      const n = await p.locator(quotes ? '.mk-q-dots button' : '.mk-exp input[type=range]').evaluateAll((els) => (els[0]?.tagName === 'INPUT' ? Number(els[0].max) + 1 : els.length));
      for (let i = 0; i < n; i++) {
        if (quotes) await p.click(`.mk-q-dots button >> nth=${i}`);
        else await p.locator('.mk-exp input[type=range]').fill(String(i));
        await p.waitForTimeout(1000);
        const m = await p.evaluate(() => {
          const panel = document.querySelector('.mk-exp');
          const r = panel?.getBoundingClientRect();
          const over = [...(panel?.querySelectorAll('*') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').map((e) => e.className || e.tagName);
          const scrollers = [...(panel?.querySelectorAll('*') ?? [])].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => `${e.className}:${e.scrollHeight}/${e.clientHeight}`);
          return { panel: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, vw: innerWidth, vh: innerHeight, overX: over, scroll: scrollers };
        });
        console.log('sweep', i, JSON.stringify(m));
        await shot(p, `${hall}-sweep-${quotes ? 'q' : 'ev'}${i}-${tag}`);
      }
    }
  } else if (view === 'wide' || view === 'top') {
    await p.evaluate((v) => {
      if (v === 'top') window.__museum.view([0, 30, 0.01], [0, 0, 0]);
      else window.__museum.view([0, 9, 15.2], [0, 1.2, 0]);
    }, view);
    await p.evaluate(() => window.__museum.hud(false));
    await p.waitForTimeout(900);
  } else if (view.startsWith('cam:')) {
    const v = view.slice(4).split(',').map(Number);
    await p.evaluate((v) => window.__museum.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]), v);
    await p.evaluate(() => window.__museum.hud(false));
    await p.waitForTimeout(900);
  }
  await measure(p);
  const s = await st(p);
  console.log('state', JSON.stringify({ hall: s.hall, player: s.player, near: s.near, exp: s.exp, calls: s.calls, progress: s.progress }));
  const extra = ['TAB', 'EVENT', 'QUOTE', 'PICK'].filter((k) => process.env[k]).map((k) => `${k.toLowerCase()}${process.env[k]}`).join('-');
  await shot(p, `${hall}-${station.replace(/[:/]/g, '_')}-${view.replace(/[:,]/g, '_').slice(0, 40)}${extra ? '-' + extra : ''}-${tag}`);
  await p.close();
}

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
