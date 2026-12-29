// 기술 박물관 로비 열한 곳의 그리기 호출을 한자리에서 잰다(renderer.info 의 본 장면 한 번 + 그림자).
//  node scripts/tech-lobby-calls.mjs calls <갈래,갈래…|all> [bright|dark|both]   들어온 자리 · 걷는 자리(여덟 방향) 최대 · 위 시점 최대
//  node scripts/tech-lobby-calls.mjs shots <갈래…> [bright|dark|both] <before|after>   shots/tech/lobby-calls-<갈래>-<before|after>[-<이름>]-1280x800-<밝기>.png
//  node scripts/tech-lobby-calls.mjs doors <갈래…> [밝기]   문마다 앞에 서면 열리고 멀어지면 닫히는지 + 첫 문으로 들어갔다 나오기(ENTER=관,관 이면 그 문들로)
//  node scripts/tech-lobby-calls.mjs leak <갈래…> [밝기]    로비 ↔ 첫 화면 다섯 번: 모양·그림·프로그램 수
//  node scripts/tech-lobby-calls.mjs theme <갈래…> bright   「밝게/어둡게」 단추로 네 번 바꾸기: 수가 늘지 않는지
//  WHO=1 이면 calls 에서 가장 큰 자리의 호출을 물건별로 적는다. 갈래 이름 자리에 musk 를 쓰면 #/musk 로비를 잰다
import { chromium } from 'playwright';
const [mode, who = 'all', envArg = 'both', tag = 'after'] = process.argv.slice(2);
/** 갈래: [방 너비, 깊이, 높이] */
const SIZE = { bio: [24, 28, 7.6], build: [22, 42, 7.5], comm: [30, 30, 7.5], elec: [24, 28, 7.4], energy: [24, 28, 7.2], fusion: [24, 28, 7.8], inv: [24, 34, 7.5], manu: [22, 40, 7], robot: [28, 32, 7.5], soc: [24, 28, 7], trans: [22, 38, 7], musk: [30, 30, 7.5] };
const list = who === 'all' ? Object.keys(SIZE).filter((k) => k !== 'musk') : who.split(',');
const hashOf = (m) => (m === 'musk' ? '#/musk' : `#/tech/${m}`);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const ready = (page, hall) => page.waitForFunction((h) => window.__museum?.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 200000 });
async function open(m, env) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
  page.on('pageerror', (e) => errors.push(`${m} ${env} ${e}`));
  page.on('console', (c) => ['error', 'warning'].includes(c.type()) && errors.push(`${m} ${env} ${c.type()} ${c.text()}`));
  await page.addInitScript((t) => {
    localStorage.setItem('mech3d-settings-v1', JSON.stringify({ quality: 'high' }));
    localStorage.setItem('musk-theme-v1', t);
  }, env);
  await page.goto(`http://localhost:${process.env.PORT ?? 5282}/${hashOf(m)}`, { waitUntil: 'load', timeout: 120000 });
  await ready(page, 'lobby');
  await page.waitForTimeout(2500);
  return page;
}

async function calls(m, env) {
  const page = await open(m, env);
  const spawn = await page.evaluate(() => window.__museum.info().calls);
  const walk = await page.evaluate(async ([W, D]) => {
    const f = () => new Promise((q) => requestAnimationFrame(q));
    const out = [];
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 8; k++) {
          window.__museum.place((j / 5 - 0.5) * (W - 2.4), (i / 8 - 0.5) * (D - 2.4), (k * Math.PI) / 4);
          const p = window.__museum.state().player;
          await f();
          await f();
          out.push([window.__museum.info().calls, p.x, p.z, k * 45]);
        }
    return out.sort((a, b) => b[0] - a[0]);
  }, SIZE[m]);
  const top = await page.evaluate(async ([W, D, H]) => {
    const f = () => new Promise((q) => requestAnimationFrame(q));
    const out = [];
    for (const v of [
      [[0, D * 0.75, 0.1], [0, 0, 0]],
      [[0, H * 2.4, D * 0.55], [0, 0, -1]],
      [[0, H * 2.4, -D * 0.55], [0, 0, 1]],
      [[W * 0.42, H - 0.5, D * 0.45], [0, 0, 0]],
      [[-W * 0.42, H - 0.5, -D * 0.45], [0, 0, 0]]
    ]) {
      window.__museum.view(v[0], v[1]);
      for (let i = 0; i < 12; i++) await f();
      out.push(window.__museum.info().calls);
    }
    return out;
  }, SIZE[m]);
  console.log(`${m} ${env} | 들어온 자리 ${spawn} | 걷는 자리 최대 ${walk[0][0]} (${walk[0].slice(1)}) | 위 시점 최대 ${Math.max(...top)} [${top}]`);
  if (process.env.WHO) {
    await page.evaluate(() => window.__museum.release());
    const r = await page.evaluate(async ([, x, z, d]) => {
      const T = await import(performance.getEntriesByType('resource').map((e) => e.name).find((u) => /deps\/three\.js/.test(u)));
      const rec = [];
      const label = (o) => {
        let t = o;
        while (t.parent && !t.parent.name.startsWith('hall:')) t = t.parent;
        const mt = Array.isArray(o.material) ? o.material[0] : o.material;
        return `${t.name || t.type}#${t.parent ? t.parent.children.indexOf(t) : '-'} ${o.geometry?.type ?? o.type} ${mt?.type?.replace('Material', '')} ${mt?.color?.getHexString?.() ?? ''}${mt?.emissive?.getHex() ? ' em' + mt.emissive.getHexString() : ''}${mt?.map ? ' map' : ''}`;
      };
      const f = () => new Promise((q) => requestAnimationFrame(q));
      window.__museum.place(x, z, (d * Math.PI) / 180);
      await f();
      await f();
      T.Object3D.prototype.onBeforeRender = function () { rec.push('본 ' + label(this)); };
      T.Object3D.prototype.onBeforeShadow = function () { rec.push('그림자 ' + label(this)); };
      window.__museum.info();
      const own = [...rec];
      T.Object3D.prototype.onBeforeRender = T.Object3D.prototype.onBeforeShadow = function () {};
      const c = {};
      for (const k of own) c[k] = (c[k] ?? 0) + 1;
      return [own.filter((k) => k.startsWith('그림자')).length, own.length, Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))];
    }, walk[0]);
    console.log(`  그림자 ${r[0]} 모두 ${r[1]}`);
    for (const [k, n] of r[2]) console.log('   ', n, k);
  }
  await page.close();
}

async function shots(m, env) {
  const page = await open(m, env);
  await page.evaluate(() => window.__museum.hud(false));
  const snap = async (name) => {
    await page.waitForTimeout(1200);
    const file = `shots/tech/lobby-calls-${m}-${tag}${name ? '-' + name : ''}-1280x800-${env}.png`;
    await page.screenshot({ path: file });
    console.log('shot', file, await page.evaluate(() => window.__museum.info().calls));
  };
  await snap('');
  const doors = await page.evaluate(() => window.__museum.state().doors);
  // 닫힌 문을 비스듬히(가까운 두 문이 함께), 열린 문을 바로 앞에서, 위에서
  const [W, D, H] = SIZE[m];
  const d0 = doors[0];
  const eye = (d, back, side, y) => [d.x + Math.sin(d.yaw) * back + Math.cos(d.yaw) * side, y, d.z + Math.cos(d.yaw) * back - Math.sin(d.yaw) * side];
  const last = doors.filter((d) => d.to !== 'home').at(-1);
  for (const [name, d, back, side] of [['door', d0, 4.2, 3], ['door2', last, 4.2, -3]]) {
    const p = eye(d, back, side, 2.6);
    await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, [d.x, 2.4, d.z]]);
    await snap(name);
  }
  await page.evaluate((d) => window.__museum.place(d.x, d.z, d.yaw), d0);
  await page.waitForTimeout(1500);
  await page.evaluate(([a, b]) => window.__museum.view(a, b), [eye(d0, 1.8, 1.2, 2.3), [d0.x - Math.sin(d0.yaw) * 1.5, 1.9, d0.z - Math.cos(d0.yaw) * 1.5]]);
  await snap('open');
  await page.evaluate(([a, b]) => window.__museum.view(a, b), [[W * 0.42, H - 0.6, D * 0.45], [0, 0.5, -2]]);
  await snap('top');
  await page.close();
}

async function doorsTest(m, env) {
  const page = await open(m, env);
  const ds = await page.evaluate(() => window.__museum.state().doors);
  const far = await page.evaluate(() => window.__museum.state().player);
  for (const d of ds) {
    const r = await page.evaluate(async ([d, far]) => {
      const st = () => window.__museum.state().doors.find((q) => q.to === d.to).open;
      const wait = (ms) => new Promise((q) => setTimeout(q, ms));
      const away = d.to === 'home' ? [0, 0] : [far.x, far.z];
      window.__museum.place(away[0], away[1], 0);
      await wait(1800);
      const a = st();
      window.__museum.place(d.x, d.z, d.yaw);
      await wait(1800);
      const b = st();
      window.__museum.place(away[0], away[1], 0);
      await wait(1800);
      return [a, b, st()];
    }, [d, far]);
    console.log(`  ${m} ${env} 문 ${d.to}: 먼 곳 ${r[0]} → 앞 ${r[1]} → 먼 곳 ${r[2]} ${r[0] < 0.05 && r[1] > 0.95 && r[2] < 0.05 ? '좋음' : '틀림!'}`);
  }
  for (const to of process.env.ENTER?.split(',') ?? [ds[0].to]) {
    await page.evaluate((id) => { window.__museum.goto('door:' + id); }, to);
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await ready(page, to);
    console.log(`  ${m} 들어감`, await page.evaluate(() => location.hash));
    await page.evaluate(() => { window.__museum.goto('door:lobby'); });
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__museum.interact());
    await ready(page, 'lobby');
    console.log(`  ${m} 로비로 돌아옴`, await page.evaluate(() => [location.hash, window.__museum.info().calls].join(' ')));
  }
  await page.close();
}

async function leak(m, env) {
  const page = await open(m, env);
  const rows = [];
  for (let i = 0; i < 6; i++) {
    if (i) {
      await page.evaluate(() => (location.hash = '#/'));
      await page.waitForTimeout(2500);
      await page.evaluate((h) => (location.hash = h), hashOf(m));
      await ready(page, 'lobby');
      await page.waitForTimeout(1800);
    }
    rows.push(await page.evaluate(() => { const i = window.__museum.info(); return `${i.geometries}/${i.textures}/${i.programs}/${i.calls}`; }));
  }
  console.log(`  ${m} ${env} 다시 들어오기(모양/그림/프로그램/호출): ${rows.join('  ')}`);
  await page.close();
}

/** 화면의 「밝게/어둡게」 단추로 네 번 바꾸며 수가 늘지 않는지 */
async function theme(m, env) {
  const page = await open(m, env);
  const rows = [];
  for (let i = 0; i < 5; i++) {
    if (i) {
      await page.evaluate(() => document.querySelector('[data-act="theme"]').click());
      await page.waitForTimeout(4000);
      await ready(page, 'lobby');
    }
    rows.push(await page.evaluate(() => { const i = window.__museum.info(); return `${localStorage.getItem('musk-theme-v1')} ${i.geometries}/${i.textures}/${i.programs}/${i.calls}`; }));
  }
  console.log(`  ${m} 밝게·어둡게 바꾸기(모양/그림/프로그램/호출): ${rows.join('  ')}`);
  await page.close();
}

const run = { calls, shots, doors: doorsTest, leak, theme }[mode];
for (const m of list)
  for (const env of envArg === 'both' ? ['bright', 'dark'] : [envArg])
    try {
      await run(m, env);
    } catch (e) {
      console.log(`${m} ${env} 멈춤: ${String(e.message).split('\n')[0]}`);
    }
console.log(errors.length ? `콘솔 오류·경고 ${errors.length}:\n${[...new Set(errors)].slice(0, 10).join('\n')}` : '콘솔 오류·경고 0');
await browser.close();
