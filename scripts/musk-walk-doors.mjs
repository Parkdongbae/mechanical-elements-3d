// 걷기 시험: 로비 시작 자리에서 실제 키 입력(W·A·S·D)으로 7개 관 문까지 걸어가 E 로 들어가고,
// 관 안에서 다시 걸어서 「로비로 나가기」 문으로 돌아온다(훅의 place/goto 순간 이동은 쓰지 않는다 — state() 읽기만).
// 끝에 왼쪽 위 단추도 본다: 관 안 → 박물관 로비, 로비 → 홈.
//   BASE=http://localhost:5274/ node scripts/musk-walk-doors.mjs [bright,dark]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const OUT = 'shots/musk/walk';
mkdirSync(OUT, { recursive: true });
const themes = (process.argv[2] ?? 'bright,dark').split(',');
const HALLS = (process.env.HALLS ?? 'tesla,spacex,starlink,optimus,neuralink,boring,energy').split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const rows = [];
let fail = 0;

for (const theme of themes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript((t) => localStorage.setItem('musk-theme-v1', t), theme);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
  page.on('response', (r) => r.status() >= 400 && errs.push(`HTTP ${r.status()} ${r.url()}`));
  if (process.env.TRACE) {
    page.on('framenavigated', (f) => f === page.mainFrame() && console.log('  nav', f.url()));
    page.on('console', (m) => console.log('  console', m.type(), m.text().slice(0, 200)));
    page.on('load', () => console.log('  LOAD (전체 새로 불러옴)'));
  }
  const st = () => page.evaluate(() => window.__musk?.state());
  // 배포본(훅에 doors 가 없던 판)도 돌게: 문 상호작용 자리로 대신
  const doorsOf = (s) => s?.doors ?? (s?.interactables ?? []).filter((i) => i.id.startsWith('door:')).map((i) => ({ to: i.id.slice(5), x: i.x, z: i.z }));
  const ready = (h) => page.waitForFunction((h) => window.__musk?.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), h, { timeout: 90000 });

  const held = new Set();
  const setKeys = async (want) => {
    for (const k of [...held]) if (!want.has(k)) (await page.keyboard.up(k), held.delete(k));
    for (const k of want) if (!held.has(k)) (await page.keyboard.down(k), held.add(k));
  };
  /** 한 점까지 키로 걷기. 성공하면 true */
  const walkTo = async (tx, tz, tol = 0.45, limit = 25000) => {
    const t0 = Date.now();
    let best = Infinity;
    let bestAt = Date.now();
    while (Date.now() - t0 < limit) {
      const s = await st();
      if (!s?.player || !s.cam) break;
      const dx = tx - s.player.x;
      const dz = tz - s.player.z;
      const d = Math.hypot(dx, dz);
      if (d < tol) {
        await setKeys(new Set());
        return true;
      }
      if (d < best - 0.05) {
        best = d;
        bestAt = Date.now();
      } else if (Date.now() - bestAt > 4000) break; // 4 초 동안 가까워지지 않음 = 막힘
      // 카메라 앞(평면) = 플레이어 - 카메라
      let fx = s.player.x - s.cam[0];
      let fz = s.player.z - s.cam[2];
      const fl = Math.hypot(fx, fz) || 1;
      fx /= fl;
      fz /= fl;
      const rx = -fz;
      const rz = fx;
      const y = (dx * fx + dz * fz) / d;
      const x = (dx * rx + dz * rz) / d;
      const want = new Set();
      if (y > 0.38) want.add('KeyW');
      if (y < -0.38) want.add('KeyS');
      if (x > 0.38) want.add('KeyD');
      if (x < -0.38) want.add('KeyA');
      await setKeys(want);
      await page.waitForTimeout(40);
    }
    await setKeys(new Set());
    return false;
  };
  /** 로비: 가운데 단(반지름 약 3.8)을 둘레 9.5 m 고리로 돌아가는 길 */
  const lobbyRoute = (p, door) => {
    const pts = [];
    const ang = (x, z) => Math.atan2(z, x);
    let a0 = ang(p.x, p.z);
    const a1 = ang(door.x, door.z);
    let da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const r = 9.5;
    pts.push([Math.cos(a0) * r, Math.sin(a0) * r]);
    const n = Math.ceil(Math.abs(da) / 0.5);
    for (let i = 1; i <= n; i++) {
      const a = a0 + (da * i) / n;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    pts.push([door.x, door.z]);
    return pts;
  };

  await page.goto(BASE + '#/musk', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await ready('lobby');
  await page.mouse.click(640, 400); // 화면에 초점
  for (const h of HALLS) {
    const row = { theme, hall: h, toDoor: false, near: null, entered: false, back: false, note: '' };
    rows.push(row);
    try {
      const s = await st();
      const door = doorsOf(s).find((d) => d.to === h);
      let ok = true;
      for (const [x, z] of lobbyRoute(s.player, door)) {
        if (!(await walkTo(x, z, 0.6))) {
          ok = false;
          const q = await st();
          row.note = `막힘 (${q.player.x},${q.player.z}) → (${x.toFixed(1)},${z.toFixed(1)})`;
          break;
        }
      }
      row.toDoor = ok;
      await page.waitForTimeout(300);
      row.near = (await st()).near;
      await page.screenshot({ path: `${OUT}/${theme}-lobby-${h}-door.png` });
      await page.keyboard.press('KeyE');
      await ready(h);
      row.entered = true;
      await page.waitForTimeout(500);
      // 관 안: 로비로 나가는 문까지 걸어서
      const s2 = await st();
      const back = doorsOf(s2).find((d) => d.to === 'lobby');
      if (!back) throw new Error('관 안 상태: ' + JSON.stringify({ hall: s2?.hall, ready: s2?.ready, player: s2?.player, doors: s2?.doors, url: page.url() }));
      if (!(await walkTo(back.x, back.z, 0.6))) row.note += ' 관 안 문까지 막힘';
      await page.waitForTimeout(300);
      const n2 = (await st()).near;
      if (n2 !== 'door:lobby') row.note += ` 관 안 near=${n2}`;
      await page.keyboard.press('KeyE');
      await ready('lobby');
      row.back = true;
      await page.waitForTimeout(400);
    } catch (e) {
      row.note += ' ' + String(e).slice(0, 600);
      console.log('ERR', h, row.note);
      await setKeys(new Set());
      await page.waitForTimeout(1500);
      await page.goto(BASE + '#/musk', { waitUntil: 'domcontentloaded' }).catch(() => {});
      await ready('lobby').catch(() => {});
    }
    if (!(row.toDoor && row.near === `door:${h}` && row.entered && row.back)) fail++;
    console.log(JSON.stringify(row));
  }

  // 왼쪽 위 단추: 관 안(체험을 연 채) → 박물관 로비, 로비 → 홈
  const navRow = { theme, hall: '(단추)', toDoor: '-', near: '-', entered: false, back: false, note: '' };
  await page.goto(BASE + '#/musk/energy', { waitUntil: 'domcontentloaded' });
  await ready('energy');
  navRow.note = `관 안 글=${await page.textContent('#mode-name')}`;
  const first = (await st()).stations.find((x) => !x.extra);
  if (first) await page.evaluate((id) => window.__musk.open(id), first.id);
  await page.waitForTimeout(800);
  await page.click('#mode-home-btn');
  await page.waitForTimeout(1500);
  navRow.entered = page.url().endsWith('#/musk');
  navRow.note += ` → ${page.url().split('#')[1]}`;
  if (navRow.entered) {
    await ready('lobby').catch(() => {});
    navRow.note += `, 로비 글=${await page.textContent('#mode-name')}`;
    await page.click('#mode-home-btn');
    await page.waitForTimeout(1500);
    navRow.back = !page.url().includes('#/musk');
    navRow.note += ` → ${page.url().split('#')[1] ?? ''}`;
  }
  if (!navRow.entered || !navRow.back) fail++;
  rows.push(navRow);
  console.log(JSON.stringify(navRow));
  if (errs.length) console.log(theme, 'errors', errs.slice(0, 10));
  await ctx.close();
}
await browser.close();
console.log('\n| 모드 | 관 | 문까지 걸음 | 문 앞 near | 입장 | 로비 복귀 | 비고 |\n|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.theme} | ${r.hall} | ${r.toDoor} | ${r.near} | ${r.entered} | ${r.back} | ${r.note} |`);
process.exit(fail ? 1 : 0);
