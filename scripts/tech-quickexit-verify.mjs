// 관에 들어온 지 0.1~0.6초 만에(또 셰이더를 엮기 시작한 바로 그때) 로비로 나가도 콘솔 오류·경고가 없는지 확인한다.
//  node scripts/tech-quickexit-verify.mjs <museum/hall> [<museum/hall> …]     예) elec/parts soc/solve
//  OLD=1 이면 compileThen 을 옛 방식(compileAsync)으로 바꿔 끼워, 이 검사가 그 오류를 잡는지 본다(파일은 그대로).
//  「엮는 중」 은 나가는 순간 compileThen 의 done 이 아직 불리지 않은 회차 수다. 검사하는 동안에만 응답에 셈 줄을 끼운다.
//  화면이 죽으면(메모리 부족 등) 새 화면을 열어 그 회차부터 잇고, 죽은 횟수를 따로 적는다.
import { chromium } from 'playwright';

const halls = process.argv.slice(2);
if (!halls.length) throw new Error('관 이름을 주세요: elec/parts …');
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
const PLAN = [100, 150, 200, 250, 300, 350, 450, 600, 'start', 'start', 'start', 'start'];
const OLD = process.env.OLD === '1';
const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
let browser = await launch();
let bad = 0;

async function open(museum, log) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  // 다른 사람이 파일을 고쳐도 화면이 새로 고쳐지지 않게 바뀐 파일 알림을 끈다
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
  // vite.config 의 감시 제외 「**/parts/**」 때문에 켜 둔 개발 서버는 elec/halls/parts 의 고친 파일을 모른다 → 새 주소로 받아 디스크의 것을 쓴다
  await page.route(/\/src\/tech\/elec\/halls\/parts\//, async (r) => {
    const u = r.request().url();
    await r.fulfill({ response: await r.fetch({ url: `${u}${u.includes('?') ? '&' : '?'}fresh=${Date.now()}` }) });
  });
  await page.route(/\/src\/tech\/shared\/compileThen\.ts(\?.*)?$/, async (r) => {
    const res = await r.fetch();
    let body = await res.text();
    const at = 'r.compile(group, camera, world);';
    if (!body.includes(at)) throw new Error('compileThen 모양이 달라 셈 줄을 못 끼움');
    const count = 'const W=(window.__warm??={s:0,d:0});W.s++;const d0=done;done=()=>{W.d++;d0();};';
    body = body.replace(at, count + (OLD ? 'r.compileAsync(group, camera, world).then(done, () => undefined); return;' : at));
    await r.fulfill({ response: res, body });
  });
  page.on('pageerror', (e) => log.errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log.errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on('load', () => log.loads++);
  await page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  });
  await page.goto(`${BASE}#/tech/${museum}`, { waitUntil: 'load', timeout: 120000 });
  await toLobby(page);
  return page;
}
const ready = (page, h) =>
  page.waitForFunction((x) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === x, h, { timeout: 90000, polling: 'raf' });
async function toLobby(page) {
  await ready(page, 'lobby');
  await page.waitForFunction(() => !document.querySelector('.mk-fade.is-on'), null, { timeout: 60000 });
}

async function trial(page, museum, hall, when) {
  await page.evaluate((h) => {
    window.__warm = { s: 0, d: 0 };
    location.hash = h;
  }, `#/tech/${museum}/${hall}`);
  await ready(page, hall);
  const out = `#/tech/${museum}`;
  let w;
  if (when === 'start') {
    // 셰이더를 엮기 시작한 바로 그때 나간다(오류가 나기 가장 쉬운 때)
    const got = await page.waitForFunction(
      (h) => {
        if (!window.__warm.s) return false;
        const x = { ...window.__warm };
        location.hash = h;
        return x;
      },
      out,
      { polling: 'raf', timeout: 60000 }
    );
    w = await got.jsonValue();
  } else {
    await page.waitForTimeout(when);
    w = await page.evaluate((h) => {
      const x = { ...window.__warm };
      location.hash = h;
      return x;
    }, out);
  }
  await toLobby(page);
  await page.waitForTimeout(700); // 뒤늦게 터지는 오류를 기다린다
  return w;
}

for (const id of halls) {
  const [museum, hall] = id.split('/');
  const log = { errors: [], loads: 0 };
  let page = null;
  let done = 0;
  let pending = 0;
  let crashes = 0;
  const marks = [];
  for (let k = 0; k < PLAN.length && crashes < 6; ) {
    try {
      page ??= await open(museum, log);
      const loads = log.loads;
      const w = await trial(page, museum, hall, PLAN[k]);
      if (log.loads !== loads) continue; // 새로 고쳐졌으면 그 회차만 다시
      marks.push(`${PLAN[k] === 'start' ? '엮기 시작' : PLAN[k] + 'ms'} ${w.d}/${w.s}`);
      if (w.s > w.d) pending++;
      done++;
      k++;
    } catch (e) {
      crashes++;
      console.log(`  ${id} ${PLAN[k]} 회차 중단: ${e.message.split('\n')[0]}`);
      await browser.close().catch(() => {});
      browser = await launch();
      page = null;
    }
  }
  bad += log.errors.length + (done < PLAN.length ? 1 : 0);
  console.log(`${OLD ? '[옛 방식] ' : ''}${id}: 나가기 ${done}번, 엮는 중에 나간 회차 ${pending}, 오류·경고 ${log.errors.length}, 화면 죽음 ${crashes}  [나간 때 done/시작: ${marks.join(' · ')}]`);
  const seen = new Map();
  for (const e of log.errors) seen.set(e, (seen.get(e) ?? 0) + 1);
  for (const [e, n] of [...seen].slice(0, 6)) console.log(`    ${n}× ${e.slice(0, 260)}`);
  await page?.close().catch(() => {});
}
await browser.close();
process.exit(bad && !OLD ? 1 : 0);
