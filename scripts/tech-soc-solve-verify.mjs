// 기술과 사회 박물관 문제 해결의 관(solve) 검증 촬영 — scripts/tech-machine-verify.mjs 를 본뜸.
//  node scripts/tech-soc-solve-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | openT:<id>(진입 시간) | x:<꼭 같은 단추 글>[@n](실제 마우스) | c:<단추 글 조각>[@n] | css:<선택자>[@n] | sel:<번째>=<값> | fill:<번째>=<글>
//        | wait:<ms> | shot:<이름> | dump | over(창 밖으로 넘친 것) | close | view:x,y,z>x,y,z | top | hud:0|1 | eng | fast:<배속> | call:<함수>[=값] | until:<글>
//        | scroll:<px>(창 굴리기) | sweep(여러 시점 그리기 호출) | openall(열 전시대 차례로 열기) | bridge(★ 틀린 순서 → 실패 → 돌아가기 → 성공, 실제 클릭)
//  HOOK=__solveBridge(기본) | __svA | __svB | __svC | __svD. 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/socv-<이름>-<크기>-<밝기>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'openall', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'solve';
const MUSEUM = process.env.MUSEUM ?? 'soc';
const HOOK = process.env.HOOK ?? '__solveBridge';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
const tag = `${W}x${H}-${env}`;
const touch = W < 700;
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
let maxCalls = 0;
let page;
const wait = (ms) => page.waitForTimeout(ms);
const calls = async () => {
  const n = (await page.evaluate(() => window.__museum.info()))?.calls ?? 0;
  maxCalls = Math.max(maxCalls, n);
  return n;
};
const status = () => page.evaluate(() => [...document.querySelectorAll('.mk-exp [role=status]')].map((e) => e.textContent.trim()).filter(Boolean).join(' / '));
const eng = () => page.evaluate((h) => ([h, '__svA', '__svB', '__svC', '__svD', '__solveBridge'].map((k) => window[k]).find(Boolean)?.state() ?? null), HOOK);
const shot = async (name) => {
  const file = `shots/tech/socv-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, 'calls', await calls(), '|', (await status()).slice(0, 200));
};
const nth = (s) => {
  const m = s.match(/^(.*)@(\d+)$/);
  return m ? [m[1], Number(m[2])] : [s, 0];
};
/** 실제 마우스로 누르기(창 안에서 보이게 굴린 뒤) */
const press = async (loc) => {
  await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await wait(120);
  const b = await loc.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await wait(220);
};
const exact = (t, n = 0) => {
  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return press(page.locator('.mk-exp button:visible').filter({ hasText: new RegExp('^\\s*' + esc + '\\s*$') }).nth(n));
};
const part = (t, n = 0) => press(page.locator('.mk-exp button:visible', { hasText: t }).nth(n));
const pickSel = async (i, v) => {
  await page.locator('.mk-exp select').nth(i).selectOption(String(v));
  await wait(80);
};
const expect = async (what, frag) => {
  const s = await status();
  console.log(s.includes(frag) ? '  통과' : '  어긋남', what, '|', s.slice(0, 130));
};

/** ★ 전체 흐름을 실제 클릭으로 */
async function bridge() {
  await part('3 해결 방안 탐색');
  await expect('앞 단계 잠금', '먼저 어떤 문제가');
  await exact('종이와 테이프만 써서');
  await press(page.locator('.sv-slots button').nth(0));
  await expect('틀린 칸', '다른 칸에 어울려요');
  await exact('종이와 테이프만 써서');
  const ans = ['우리 모둠', '기술 시간', '교실의 두 책상 사이', '종이로 두 책상 사이를 건너는 다리', '종이와 테이프만 써서', '추를 올려도 버티는 다리가 필요해서'];
  for (let i = 0; i < 6; i++) {
    await exact(ans[i]);
    await press(page.locator('.sv-slots button').nth(i));
  }
  await expect('1단계 마침', '문제를 정했어요');
  await shot('br1');
  await exact('다음으로');
  for (let i = 0; i < 6; i++) await part('읽기');
  await exact('기술적 정보');
  await expect('잘못 담기', '상황 정보예요');
  for (const k of ['상황 정보', '기술적 정보', '상황 정보', '기술적 정보', '상황 정보', '기술적 정보']) await exact(k);
  await expect('2단계 마침', '정보를 모았어요');
  await shot('br2');
  await exact('다음으로');
  await exact('점수 단추');
  await expect('점수 잠김', '비판하지 않아요');
  for (const f of ['평평하게 깔기', '여러 장 겹쳐 두껍게']) await exact(f);
  await exact('다 냈어요 — 점수 단추 풀기');
  await expect('아이디어 적음', '많이 내요');
  for (const f of ['접어서 높이 세우기', '아치 꼴로 받치기', '네모 뼈대 넣기', '세모 뼈대 넣기']) await exact(f);
  await shot('br3-wide');
  await exact('다 냈어요 — 점수 단추 풀기');
  await exact('평평하게 깔기');
  await expect('점수 없이 고르기', '점수를 매겨');
  await pickSel(0, 5);
  await exact('평평하게 깔기');
  await exact('이 안으로 정하기');
  await expect('약점 없음', '약점을 적어야');
  await page.locator('.mk-exp input.sv-in').first().fill('가운데가 처질 것 같아요');
  await exact('이 안으로 정하기');
  await expect('3단계 마침', '평평하게 깔기');
  await shot('br3');
  await exact('다음으로');
  const draw = async (name) => {
    await exact('스케치 그리기');
    await exact('구상도 그리기');
    for (const s of ['길이', '폭', '높이']) await exact(s);
    await shot(name);
    await exact('구상도 마치기');
    await expect('4단계 마침', '구상도를 마쳤어요');
    await exact('다음으로');
  };
  const make = async (fold) => {
    await exact('주변 살피기');
    await exact('가위로 자르기');
    await wait(900);
    await exact('가위 제자리에 두기');
    if (fold) await exact('접기');
    await exact('테이프 붙이기');
  };
  await exact('구상도 그리기');
  await expect('스케치 먼저', '스케치를 먼저');
  await draw('br4-flat');
  await exact('가위로 자르기');
  await expect('살피기 먼저', '주변을 살피며');
  await exact('주변 살피기');
  await exact('가위로 자르기');
  await wait(700);
  await shot('br5-cut');
  await exact('테이프 붙이기');
  await expect('가위 두기', '안전한 곳에 둬요');
  await exact('가위 제자리에 두기');
  await exact('테이프 붙이기');
  await exact('시험하러 가기');
  await wait(1200);
  await exact('끝');
  await expect('시험 먼저', '시험을 먼저');
  await exact('추 올리기(100 g)');
  await wait(1800);
  await expect('평평한 다리 실패', '내려앉았어요');
  await shot('br6-flat');
  await exact('해결 방안 구체화로');
  await expect('자기 평가 먼저', '스스로 평가');
  for (let i = 0; i < 5; i++) await pickSel(i, 2);
  await exact('끝');
  await expect('실패인데 끝', '되풀이해요');
  // 3단계로 돌아가 네모 뼈대
  await exact('해결 방안 탐색 및 선정으로');
  await pickSel(16, 5);
  await exact('네모 뼈대 넣기');
  await page.locator('.mk-exp input.sv-in').first().fill('네모가 찌그러질까요');
  await exact('이 안으로 정하기');
  await exact('다음으로');
  await draw('br4-box');
  await make(true);
  await exact('시험하러 가기');
  await exact('계속 올리기');
  for (let k = 0; k < 40 && !(await eng()).failed; k++) await wait(250);
  await wait(1500);
  await expect('네모 찌그러짐', '찌그러졌어요');
  await shot('br6-box');
  for (let i = 0; i < 5; i++) await pickSel(i, 3);
  // 4단계로 돌아가 세모 덧대기
  await exact('해결 방안 구체화로');
  await exact('스케치 그리기');
  await exact('구상도 그리기');
  for (const s of ['길이', '폭', '높이']) await exact(s);
  await exact('구상도 마치기');
  await expect('고친 곳 없음', '고친 곳이 없어요');
  await exact('세모 뼈대 덧대기');
  await draw('br4-fix');
  await make(true);
  await shot('br5-done');
  await exact('시험하러 가기');
  await exact('계속 올리기');
  for (let k = 0; k < 60 && !(await eng()).tested; k++) await wait(250);
  await wait(900);
  await expect('고친 다리', '덜 처져요');
  await shot('br6-fix');
  for (let i = 0; i < 5; i++) await pickSel(i, 4);
  await exact('끝');
  await expect('마침', '완성했어요');
  await shot('br-end');
  console.log('ENG', JSON.stringify(await eng()));
}

try {
  page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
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
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
  });
  await page.addInitScript((t) => {
    const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
    s.quality = 'high';
    localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    localStorage.setItem('musk-theme-v1', t);
  }, env === 'dark' ? 'dark' : 'bright');
  await page.goto(`${BASE}#/tech/${MUSEUM}${HALL === 'lobby' ? '' : '/' + HALL}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 90000 });
  await wait(800);
  for (const cmd of prog.split('|').filter(Boolean)) {
    const i = cmd.indexOf(':');
    const op = i < 0 ? cmd : cmd.slice(0, i);
    const arg = i < 0 ? '' : cmd.slice(i + 1);
    if (op === 'open') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(500);
      await page.evaluate((id) => window.__museum.open(id), arg);
      await wait(2600);
    } else if (op === 'openT') {
      await page.evaluate((id) => window.__museum.goto(id), arg);
      await wait(1500);
      const r = await page.evaluate(async (id) => {
        const t0 = performance.now();
        window.__museum.open(id);
        let panelAt = -1;
        let last = t0;
        let worst = 0;
        let worstAt = 0;
        while (performance.now() - t0 < 6000) {
          await new Promise((res) => requestAnimationFrame(res));
          const now = performance.now();
          if (now - last > worst) {
            worst = now - last;
            worstAt = now - t0;
          }
          last = now;
          if (panelAt < 0 && document.querySelector('.mk-exp')) panelAt = now - t0;
        }
        return { panelAt: Math.round(panelAt), worstFrame: Math.round(worst), worstAt: Math.round(worstAt) };
      }, arg);
      console.log('OPENT', arg, JSON.stringify(r), 'calls', await calls());
    } else if (op === 'x') await exact(...nth(arg));
    else if (op === 'c') await part(...nth(arg));
    else if (op === 'css') {
      const [t, n] = nth(arg);
      await press(page.locator(t).nth(n));
    } else if (op === 'sel') {
      const [k, v] = arg.split('=');
      await pickSel(Number(k), v);
    } else if (op === 'fill') {
      const j = arg.indexOf('=');
      await page.locator('.mk-exp input[type=text]:visible, .mk-exp input.sv-in:visible, .mk-exp textarea:visible').nth(Number(arg.slice(0, j))).fill(arg.slice(j + 1));
    } else if (op === 'wait') await wait(Number(arg));
    else if (op === 'shot') await shot(arg);
    else if (op === 'say') console.log('  ', arg, '|', (await status()).slice(0, 220));
    else if (op === 'bridge') await bridge();
    else if (op === 'scroll') await page.evaluate((v) => document.querySelector('.mk-exp-body')?.scrollTo(0, v), Number(arg));
    else if (op === 'dump') {
      console.log('DUMP', await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        return ex ? [...ex.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `[${b.textContent.trim().slice(0, 30)}${b.disabled ? ' (x)' : ''}]`).join(' ') + '\n' + ex.innerText.replace(/\s+/g, ' ').slice(0, 1500) : 'no panel';
      }));
    } else if (op === 'over') {
      console.log('OVER', JSON.stringify(await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return null;
        const r = ex.getBoundingClientRect();
        return [...ex.querySelectorAll('*')].filter((e) => {
          const q = e.getBoundingClientRect();
          return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
        }).map((e) => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20)).slice(0, 8);
      })));
    } else if (op === 'close') {
      await page.keyboard.press('Escape');
      await wait(900);
    } else if (op === 'view') {
      const [a, b] = arg.split('>').map((s) => s.split(',').map(Number));
      await page.evaluate(([p, t]) => window.__museum.view(p, t), [a, b]);
      await wait(1300);
    } else if (op === 'top') {
      await page.evaluate(() => window.__museum.view([0, 42, 0.01], [0, 0, 0]));
      await wait(1500);
    } else if (op === 'hud') await page.evaluate((v) => window.__museum.hud(v === '1'), arg);
    else if (op === 'eng') console.log('ENG', JSON.stringify(await eng()).slice(0, 1400));
    else if (op === 'fast') await page.evaluate(([h, v]) => window[h] && (window[h].fast = v), [HOOK, Number(arg)]);
    else if (op === 'call') {
      const [fn, v] = arg.split('=');
      await page.evaluate(([h, f, a]) => void window[h]?.[f]?.(a === undefined ? undefined : isNaN(Number(a)) ? a : Number(a)), [HOOK, fn, v]);
      await wait(300);
    } else if (op === 'until') {
      let ok = false;
      for (let k = 0; k < 480 && !ok; k++) {
        ok = (await status()).includes(arg);
        if (!ok) await wait(250);
      }
      console.log('UNTIL', arg, ok ? '나옴' : '안 나옴');
    } else if (op === 'sweep') {
      const views = [['top', [0, 42, 0.01], [0, 0, 0]], ['entry', [-24.4, 1.6, 0], [10, 1.4, 0]], ['east', [24.4, 1.6, 0], [-10, 1.4, 0]], ['high', [-24, 5.4, 9.8], [10, 0, -4]]];
      for (const x of [-16, -4, 6, 12.5, 22]) views.push([`n${x}`, [x, 1.6, 2], [x, 1.2, -9]], [`s${x}`, [x, 1.6, -2], [x, 1.2, 9]]);
      const out = [];
      for (const [n, p, t] of views) {
        await page.evaluate(([a, b]) => window.__museum.view(a, b), [p, t]);
        await wait(700);
        out.push(`${n}=${await calls()}`);
      }
      console.log('SWEEP', out.join(' '));
    } else if (op === 'openall') {
      const ids = await page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
      console.log('전시대', ids.length);
      for (const id of ids) {
        await page.evaluate((x) => window.__museum.goto(x), id);
        await wait(400);
        await page.evaluate((x) => window.__museum.open(x), id);
        await wait(2400);
        const t = await page.evaluate(() => document.querySelector('.mk-exp-title')?.textContent ?? document.querySelector('[class*=quiz]')?.textContent?.slice(0, 30) ?? '');
        console.log('OPEN', id, t ? '창 뜸' : '창 없음', t);
        await shot('st-' + id.replace('solve-', ''));
        await page.keyboard.press('Escape');
        await wait(900);
      }
    } else console.log('모르는 명령', op);
  }
} catch (e) {
  console.log('ERROR', e.message.split('\n').slice(0, 3).join(' '));
  await page?.screenshot({ path: `shots/tech/socv-_error-${tag}.png` }).catch(() => {});
} finally {
  await browser.close();
}
console.log('그리기 호출 최대', maxCalls, '|', errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors');
