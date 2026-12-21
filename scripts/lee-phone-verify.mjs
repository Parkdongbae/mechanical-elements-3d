// 휴대전화관 검증(검증 담당): 한 페이지에서 여러 시점·전시대를 차례로 찍는다.
//  node scripts/lee-phone-verify.mjs <일> [bright|dark] [크기]
//   일: views(관 전경·눈높이 시점들) | stations(전시대 16개 열기→조작→시범→닫기) | info(전시대 목록)
// 그림은 shots/lee/phv-*.png. 브라우저는 channel: 'chrome' 꼴만.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const job = args[0] ?? 'info';
const env = args.find((a) => a === 'dark' || a === 'bright') ?? 'bright';
const size = args.find((a) => /^\d+x\d+$/.test(a)) ?? '1280x800';
const only = args.filter((a) => a !== job && a !== env && a !== size);
const [W, H] = size.split('x').map(Number);
const BASE = process.env.LEE_URL ?? 'http://localhost:5281/';
mkdirSync('shots/lee', { recursive: true });
const tag = `${env}${W < 700 ? '-m' : ''}`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` })
);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript((t) => {
  try {
    localStorage.setItem('musk-theme-v1', t);
  } catch {}
}, env);
await page.goto(BASE + '#/lee/phone', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'phone' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 120000 });
await page.waitForTimeout(1200);
const shot = async (name) => {
  const f = `shots/lee/phv-${name}-${tag}.png`;
  await page.screenshot({ path: f, timeout: 120000 });
  console.log('shot', f);
};
const st = () => page.evaluate(() => window.__museum.state());

if (job === 'info') {
  const s = await st();
  console.log(JSON.stringify(s.interactables.map((i) => [i.id, +i.x.toFixed(1), +i.z.toFixed(1)])));
  console.log('calls', (await page.evaluate(() => window.__museum.info()))?.calls);
}

if (job === 'views') {
  // [이름, 카메라, 바라보는 곳]
  const V = [
    ['top-w', [-12.5, 22, 3], [-12.5, 0, -0.5]],
    ['top-e', [12.5, 22, 3], [12.5, 0, -0.5]],
    ['in-sw', [-3, 1.6, 13], [-14, 1.2, -2]],
    ['in-nw', [-22, 1.6, 12], [-14, 1.2, -6]],
    ['in-w', [-6, 1.6, 0], [-24, 1.5, 0]],
    ['in-cell', [4, 1.6, 12], [9, 1.0, -4]],
    ['in-now', [13, 1.6, 10], [21, 1.2, -4]],
    ['in-now2', [24, 1.6, 12], [18, 1.2, -6]],
    ['in-n', [-13.5, 1.7, -3], [-13.5, 3.0, -15]],
    ['in-entry', [0, 1.6, 13.5], [0, 1.5, 0]]
  ];
  await page.evaluate(() => window.__museum.hud(false));
  for (const [n, p, t] of V) {
    if (only.length && !only.includes(n)) continue;
    await page.evaluate(([p, t]) => window.__museum.view(p, t), [p, t]);
    await page.waitForTimeout(900);
    const i = await page.evaluate(() => window.__museum.info());
    console.log(n, 'calls', i?.calls);
    await shot(`view-${n}`);
  }
}

if (job === 'quiz') {
  // 정답 글로 골라 끝까지 풀고, 정답 자리(몇 번째 보기)와 배지 저장을 적는다
  const ans = ['빈틈없이 이어 붙이고, 가운데에서 가장 먼 곳까지 거리가 짧아서', '조금 겹쳐서 신호가 더 강한 쪽으로 넘길 수 있어야 해요', '손가락이 가까워진 교차점의 전기를 담는 능력이 달라져서', '모든 사람이 같은 때 같은 부호를 쓰기', '4배가 돼요', '한 점에 힘이 몰리지 않고 길게 퍼져서 부러지거나 주름지기 어려워서'];
  await page.evaluate(() => window.__museum.goto('phone-quiz'));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__museum.interact());
  await page.waitForTimeout(900);
  for (let k = 0; k < 8; k++) {
    if (await page.evaluate(() => !!document.querySelector('.mk-q-result'))) break;
    const r = await page.evaluate((ans) => {
      const q = document.querySelector('.mk-q-text, .mk-q-q, h3')?.textContent?.trim();
      const bs = [...document.querySelectorAll('.mk-q-choices button')];
      const i = bs.findIndex((b) => ans.some((a) => b.textContent.includes(a)));
      bs[i]?.click();
      return { q, i, n: bs.length };
    }, ans);
    await page.waitForTimeout(400);
    const ex = await page.evaluate(() => document.querySelector('.mk-q-explain')?.textContent?.trim().slice(0, 120));
    console.log('문제', k + 1, '정답 자리', r.i + 1, '/', r.n, '|', ex);
    if (k === 0) await shot('quiz-1');
    await page.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
    await page.waitForTimeout(400);
  }
  console.log('결과', await page.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim()));
  await shot('quiz-end');
  await page.evaluate(() => document.querySelector('.mk-q-result [data-act="ok"]')?.click());
  await page.waitForTimeout(600);
  console.log('저장', await page.evaluate(() => JSON.stringify((({ quiz, badges, quizTotal }) => ({ quiz, badges, quizTotal }))(JSON.parse(localStorage.getItem('lee-progress-v1') || '{}')))));
}

if (job === 'hinge') {
  await page.evaluate(() => window.__museum.goto('phone-fold-hinge'));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__museum.open('phone-fold-hinge'));
  await page.waitForTimeout(8000);
  for (const mode of ['물방울 모양으로 말기', '꺾어 접기']) {
    await page.evaluate((t) => [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.trim() === t)?.click(), mode);
    for (const v of [30, 60, 85, 100]) {
      await page.evaluate((v) => {
        const el = document.querySelector('.mk-exp input[type=range]');
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, v);
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => [...document.querySelectorAll('.mk-exp-meter')].map((d) => d.textContent.trim() + ' ' + d.querySelector('b')?.style.width).join(' | '));
      console.log(mode, v, m);
      await shot(`hinge-${mode === '꺾어 접기' ? 'kink' : 'round'}-${v}`);
    }
  }
}

if (job === 'stations') {
  const ids = (await st()).interactables.map((i) => i.id).filter((i) => i.startsWith('station:') && i !== 'station:phone-quiz' && i !== 'station:phone-handover').map((i) => i.slice(8));
  for (const id of ids) {
    if (only.length && !only.includes(id)) continue;
    await page.evaluate((i) => window.__museum.goto(i), id);
    await page.waitForTimeout(500);
    const ok = await page.evaluate((i) => window.__museum.open(i), id);
    await page.waitForTimeout(Number(process.env.OPEN_WAIT ?? 1800));
    await shot(`st-${id}-0`);
    const ctl = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('.mk-exp button')].map((b) => b.textContent.trim()).filter((t) => t && !/시범|닫기|돌아가기|×|✕/.test(t));
      const rs = [...document.querySelectorAll('.mk-exp input[type=range]')].length;
      return { bs, rs };
    });
    console.log(id, 'open', ok, 'buttons', JSON.stringify(ctl.bs), 'sliders', ctl.rs);
    for (let k = 0; k < ctl.rs; k++) {
      await page.evaluate((k) => {
        const el = document.querySelectorAll('.mk-exp input[type=range]')[k];
        el.value = el.max;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, k);
      await page.waitForTimeout(400);
    }
    for (const t of ctl.bs.slice(0, 8)) {
      await page.evaluate((t) => [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.trim() === t)?.click(), t);
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(1200);
    await shot(`st-${id}-1`);
    const hasDemo = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.mk-exp button')].find((x) => x.textContent.trim() === '시범 보기');
      b?.click();
      return !!b;
    });
    if (hasDemo) {
      await page.waitForTimeout(5000);
      await shot(`st-${id}-demo1`);
      const t0 = Date.now();
      let txt = '';
      while (Date.now() - t0 < 25000) {
        txt = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button')].map((b) => b.textContent.trim()).join('|'));
        if (!/멈추기|시범 중/.test(txt) && Date.now() - t0 > 8000) break;
        await page.waitForTimeout(1000);
      }
      await shot(`st-${id}-demo2`);
      console.log('  demo', Math.round((Date.now() - t0) / 1000), 's', txt.slice(0, 160));
    } else console.log('  시범 보기 없음');
    await page.evaluate(() => window.__museum.close());
    await page.waitForTimeout(900);
    console.log('  닫은 뒤 exp', (await st()).exp);
  }
}

await browser.close();
console.log(errors.length ? '콘솔 오류:\n' + [...new Set(errors)].join('\n') : 'no console errors');
