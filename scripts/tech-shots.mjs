// 기술 박물관 촬영·검증: node scripts/tech-shots.mjs <관|home|doors|regress> [전시대|-] [시점] [크기] [밝기]
//  관: lobby | signal | telegraph | phone | radio | net | mobile (박물관은 MUSEUM=comm 기본, 라우트 #/tech/<MUSEUM>)
//  전시대: 전시대 id(예: timeline, compare, soon) 또는 문 'door:lobby'·'door:signal', 안내 로봇 'guide', 또는 '-'(없음)
//  시점: follow(들어선 자리) | near(전시대 앞으로 가서) | open(전시대 체험 열기) | wide(높은 곳에서 전경, HUD 숨김) | top(위에서)
//        | cam:x,y,z,tx,ty,tz(카메라 고정, HUD 숨김)
//  크기: 1280x800(기본) | 390x844 …   밝기: bright(밝은 전시장, 기본) | dark(어두운 전시장)
//  open 뒤 동작(환경 변수): TAB=n(세 탭 창의 n번째 탭, 0부터) · EVENT=n(연표 n번째 해 단추) · INV=n(발명가 n번째 카드) · FILTER=n(n번째 거르기 단추)
//  home: 홈 화면의 「기술 박물관」·「기업인 박물관」 줄(node scripts/tech-shots.mjs home 900x800 dark). 밝기 = 사이트 테마(bright → light)
//  doors: 로비에서 문 6개로 걸어가 들어가기 → 빈 관 첫 화면 → 로비 문으로 돌아오기(관마다 촬영)
//  regress <musk|chung|lee> <관 id>: 다른 박물관 로비와 관 하나가 그대로 열리는지(그림 둘)
// 그림은 shots/tech/ 에. 프레임 시간과 그리기 호출 수를 함께 찍는다. 콘솔 오류는 끝에 모아 출력.
// 촬영 중 다른 파일이 바뀌어도 vite 가 페이지를 새로 불러 흐름이 끊기지 않게 HMR 연결을 빈 모듈로 바꾼다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const hall = args[0] ?? 'lobby';
const homeMode = hall === 'home';
const regress = hall === 'regress';
const station = homeMode ? '-' : (args[1] ?? '-');
const view = homeMode ? 'home' : regress ? 'follow' : (args[2] ?? 'follow');
const size = homeMode ? (args[1] ?? '1280x800') : regress ? (args[3] ?? '1280x800') : (args[3] ?? '1280x800');
const env = homeMode ? (args[2] ?? 'bright') : regress ? (args[4] ?? 'bright') : (args[4] ?? 'bright');
const [W, H] = size.split('x').map(Number);
const KEY = process.env.MUSEUM ?? 'comm';
const MUSEUM_ID = `tech-${KEY}`;
const ROUTE = `#/tech/${KEY}`;
const BASE = process.env.TECH_URL ?? `http://localhost:${process.env.PORT ?? 5282}/`;
mkdirSync('shots/tech', { recursive: true });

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
      if (t.home) s.theme = t.theme;
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      if (!sessionStorage.getItem('tech-env-init')) {
        sessionStorage.setItem('tech-env-init', '1');
        localStorage.setItem('musk-theme-v1', t.env);
      }
    } catch {}
  }, { quality: process.env.QUALITY ?? 'high', env: env === 'dark' ? 'dark' : 'bright', theme: env === 'dark' ? 'dark' : 'light', home: homeMode });
  await page.goto(BASE + hash, { waitUntil: 'load', timeout: 120000 });
  return page;
}

async function ready(page, want, museum = MUSEUM_ID, timeout = 90000) {
  await page
    .waitForFunction(
      ([h, m]) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && window.__museum.state().museum === m && !document.querySelector('.mk-fade.is-on'),
      [want, museum],
      { timeout }
    )
    .catch(async (e) => {
      await page.screenshot({ path: 'shots/tech/_failed.png' }).catch(() => {});
      console.log('NOT READY', want, JSON.stringify(await page.evaluate(() => window.__museum?.state()).catch(() => null)), '\n' + errors.join('\n'));
      throw e;
    });
  await page.waitForTimeout(700);
}

const st = (p) => p.evaluate(() => window.__museum?.state());
const shot = async (p, name) => {
  const file = `shots/tech/${name}.png`;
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
  await p.waitForSelector('.gate-tech', { timeout: 20000 });
  const row = await p.evaluate(() => {
    const r = (e) => e?.getBoundingClientRect();
    const tech = r(document.querySelector('.gate-tech'));
    const museum = r(document.querySelector('.gate-museum'));
    const cards = [...document.querySelectorAll('.tech-card')];
    const boxes = cards.map((c) => {
      const q = r(c);
      return [q.x, q.y, q.width, q.height].map(Math.round);
    });
    // 카드끼리 겹침
    let overlap = 0;
    for (let i = 0; i < cards.length; i++)
      for (let j = i + 1; j < cards.length; j++) {
        const a = r(cards[i]);
        const b = r(cards[j]);
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
      }
    // 카드 안 글·그림이 카드 밖으로 나가는지 / 글이 잘리는지
    const outside = [];
    for (const c of cards) {
      const cb = r(c);
      for (const e of c.querySelectorAll('*')) {
        const q = r(e);
        if (q.width === 0) continue;
        if (q.left < cb.left - 1 || q.right > cb.right + 1 || q.top < cb.top - 1 || q.bottom > cb.bottom + 1) outside.push(e.tagName + '.' + e.className);
      }
    }
    const clipped = [...document.querySelectorAll('.gate-tech *, .gate-museum *')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').length;
    // 줄 사이 겹침(기술 줄과 기업인 줄, 기업인 줄과 요즘 기계)
    const gates = [...document.querySelectorAll('.gates > .gate')].map((g) => ({ c: g.className, b: r(g) }));
    let gateOverlap = 0;
    for (let i = 0; i < gates.length; i++)
      for (let j = i + 1; j < gates.length; j++) {
        const a = gates[i].b;
        const b = gates[j].b;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) gateOverlap++;
      }
    const cols = new Set(boxes.map((b) => b[0])).size;
    return {
      techAboveMuseum: !!(tech && museum && tech.bottom <= museum.top + 1),
      cards: cards.length,
      open: cards.filter((c) => c.tagName === 'A').map((c) => c.getAttribute('href')),
      soon: document.querySelectorAll('.tech-card.is-soon').length,
      cols,
      count: document.querySelector('.gate-tech-count')?.textContent,
      overlap,
      outside: outside.slice(0, 8),
      clipped,
      gateOverlap,
      docW: document.documentElement.scrollWidth,
      vw: innerWidth
    };
  });
  console.log('home tech row', JSON.stringify(row));
  // 「준비 중」 카드를 눌러도 화면이 그대로인지
  const before = await p.evaluate(() => location.hash);
  await p.locator('.tech-card.is-soon >> nth=0').click({ force: true });
  await p.waitForTimeout(300);
  console.log('soon click hash', JSON.stringify(before), '→', JSON.stringify(await p.evaluate(() => location.hash)));
  await p.locator('.gate-tech').scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -40));
  await p.waitForTimeout(600);
  await shot(p, `home-${tag}`);
  await p.locator('.gate-museum').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await shot(p, `home-museum-${tag}`);
  await p.close();
} else if (regress) {
  const m = args[1] ?? 'musk';
  const h = args[2] ?? 'lobby';
  const p = await open(`#/${m}`);
  await ready(p, 'lobby', m);
  await measure(p, 1200);
  await shot(p, `regress-${m}-lobby-${tag}`);
  await p.evaluate((x) => (location.hash = x), `#/${m}/${h}`);
  await ready(p, h, m);
  await measure(p, 1200);
  const s = await st(p);
  console.log('regress', m, JSON.stringify({ hall: s.hall, museum: s.museum, calls: s.calls }));
  await shot(p, `regress-${m}-${h}-${tag}`);
  await p.close();
} else if (hall === 'doors') {
  const p = await open(ROUTE);
  await ready(p, 'lobby');
  const halls = (await st(p)).doors.map((d) => d.to).filter((t) => t !== 'home');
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
    const hash = await p.evaluate(() => location.hash);
    await shot(p, `door-${h}-${tag}`);
    await p.evaluate(() => window.__museum.open('soon'));
    await p.waitForTimeout(1300);
    const soonOpen = (await st(p)).exp;
    await shot(p, `door-${h}-soon-${tag}`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(900);
    const back = await walkTo(p, 'door:lobby', 15000);
    if (!back) {
      await p.evaluate(() => window.__museum.goto('door:lobby'));
      await p.waitForTimeout(300);
    }
    await p.keyboard.press('e');
    await ready(p, 'lobby');
    const l = await st(p);
    const door = l.doors.find((d) => d.to === h);
    console.log(JSON.stringify({ hall: h, hash, walkedIn: walked, spawn: s.player, soonOpen, walkedBack: back, lobbyHash: await p.evaluate(() => location.hash), nearDoor: door ? +Math.hypot(l.player.x - door.x, l.player.z - door.z).toFixed(2) : null }));
  }
  await shot(p, `doors-back-lobby-${tag}`);
  await p.close();
} else {
  const p = await open(`${ROUTE}${hall === 'lobby' ? '' : '/' + hall}`);
  await ready(p, hall);
  if (station !== '-' && (view === 'near' || view === 'open' || view === 'follow')) {
    await p.evaluate((id) => window.__museum.goto(id), station);
    await p.waitForTimeout(700);
  }
  if (view === 'open') {
    await p.evaluate((id) => window.__museum.open(id), station);
    await p.waitForTimeout(1800);
    if (process.env.TAB) {
      await p.click(`.tm-tabs button >> nth=${process.env.TAB}`);
      await p.waitForTimeout(1300);
    }
    if (process.env.FILTER) {
      await p.click(`.tm-pane:not([hidden]) .tm-filter button >> nth=${process.env.FILTER}`);
      await p.waitForTimeout(1300);
    }
    if (process.env.EVENT) {
      await p.click(`.tm-years button >> nth=${process.env.EVENT}`);
      await p.waitForTimeout(1300);
    }
    if (process.env.INV) {
      await p.click(`.tm-inv-card >> nth=${process.env.INV}`);
      await p.waitForTimeout(1300);
    }
    const m = await p.evaluate(() => {
      const panel = document.querySelector('.mk-exp');
      const r = panel?.getBoundingClientRect();
      const over = [...(panel?.querySelectorAll('*') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible' && !e.classList.contains('tm-years')).map((e) => e.className || e.tagName);
      return { panel: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, vw: innerWidth, vh: innerHeight, overX: over, text: panel?.innerText.slice(0, 200) };
    });
    console.log('panel', JSON.stringify(m));
    // SWEEP=events: 연표 해 단추를 모두 눌러 보며 찍기
    if (process.env.SWEEP === 'events') {
      const n = await p.locator('.tm-years button').count();
      for (let i = 0; i < n; i++) {
        await p.click(`.tm-years button >> nth=${i}`);
        await p.waitForTimeout(900);
        await shot(p, `${hall}-sweep-ev${i}-${tag}`);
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
  console.log('state', JSON.stringify({ hall: s.hall, museum: s.museum, player: s.player, near: s.near, exp: s.exp, calls: s.calls, progress: s.progress }));
  const extra = ['TAB', 'EVENT', 'INV', 'FILTER'].filter((k) => process.env[k]).map((k) => `${k.toLowerCase()}${process.env[k]}`).join('-');
  await shot(p, `${hall}-${station.replace(/[:/]/g, '_')}-${view.replace(/[:,]/g, '_').slice(0, 40)}${extra ? '-' + extra : ''}-${tag}`);
  await p.close();
}

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
