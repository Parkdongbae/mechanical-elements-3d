// 전화관 검증(검증·수정 담당): 실제 키보드(E·Esc)와 마우스 누르기로 전시대를 열고 체험을 끝까지 해 본다.
// node scripts/tech-phone-verify.mjs <장면> [크기] [밝기]
//   probe            : 전시대 12개를 E 로 열고 창의 단추·고르기 이름을 적는다(연 직후 촬영)
//   st-<전시대>      : 그 전시대 체험 순서(연 직후·실패·성공·시범·닫기)
//   st-walk          : 충돌 상자 사이 틈, 전시대마다 다가가 앞으로 밀어 보기, 로비 문에서 동쪽으로 걷기(WALKKEY, 기본 KeyS)
//   폰 크기 전시대 촬영은 scripts/tech-phone-check.mjs ph 390x844 (IDS=string,tone … 로 고를 수 있음)
// 그림은 shots/tech/phone-v-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [scene = 'probe', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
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
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
await page.goto(`http://localhost:${process.env.PORT ?? 5282}/#/tech/comm/phone`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__museum && window.__museum.state().ready && window.__museum.state().hall === 'phone' && !document.querySelector('.mk-fade.is-on'), null, { timeout: 90000 });
await page.waitForTimeout(800);
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const st = () => page.evaluate(() => window.__museum.state());
const status = () => page.evaluate(() => document.querySelector('.ph-status')?.textContent ?? '');
const shot = async (name) => {
  const file = `shots/tech/phone-v-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log('shot', file, '|', await status());
};
// 가까이 가서 E 키로 열기
const openE = async (id) => {
  await page.evaluate((i) => window.__museum.goto(i), id);
  await wait(700);
  const s = await st();
  if (s.near !== 'station:' + id) console.log('  ! 가까운 전시대가 다름:', id, '→', s.near);
  if (touch) {
    // 폰: 화면의 말풍선(가까이 단추)을 눌러 연다
    const b = page.locator('.mk-near button, .mk-bubble, .mk-act').first();
    if (await b.count()) await b.click();
    else await page.keyboard.press('KeyE');
  } else await page.keyboard.press('KeyE');
  await wait(touch ? 8000 : 2400);
  const s2 = await st();
  if (s2.exp !== id && !s2.modal) console.log('  ! 열린 체험이 다름:', id, '→', s2.exp);
};
const closeEsc = async () => {
  await page.keyboard.press('Escape');
  await wait(900);
  const s = await st();
  console.log('  닫기 후 exp =', s.exp);
};
const btn = async (label, exact = false) => {
  const loc = exact ? page.locator('.mk-exp button', { hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&')}\\s*$`) }) : page.locator('.mk-exp button', { hasText: label });
  const n = await loc.count();
  if (!n) {
    console.log('  ! 단추 없음:', label);
    return false;
  }
  await loc.first().scrollIntoViewIfNeeded();
  await loc.first().click();
  await wait(350);
  return true;
};
const hold = async (label, ms) => {
  const b = page.locator('.mk-exp button', { hasText: label }).first();
  await b.scrollIntoViewIfNeeded();
  const r = await b.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await wait(ms);
  return async () => {
    await page.mouse.up();
    await wait(300);
  };
};
// 손잡이(range)를 키보드로: n 번째 range 에 초점을 두고 Home/End/화살표
const slider = async (idx, keys) => {
  const r = page.locator('.mk-exp input[type=range]').nth(idx);
  await r.scrollIntoViewIfNeeded();
  await r.focus();
  for (const k of keys) {
    await page.keyboard.press(k);
    await wait(40);
  }
  await wait(300);
};
// 손잡이를 마우스로 끌기(0~1)
const drag = async (idx, from, to, steps = 12, holdMs = 0) => {
  const r = page.locator('.mk-exp input[type=range]').nth(idx);
  await r.scrollIntoViewIfNeeded();
  const b = await r.boundingBox();
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + 8 + (b.width - 16) * from, y);
  await page.mouse.down();
  await page.mouse.move(b.x + 8 + (b.width - 16) * to, y, { steps });
  if (holdMs) await wait(holdMs);
  await page.mouse.up();
  await wait(300);
};
const controls = () =>
  page.evaluate(() => {
    const p = document.querySelector('.mk-exp');
    if (!p) return null;
    return {
      title: p.querySelector('h2,h1,.mk-exp-title')?.textContent,
      buttons: [...p.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean),
      ranges: [...p.querySelectorAll('input[type=range]')].map((r) => r.closest('label,div')?.textContent?.trim().slice(0, 30)),
      six: [...p.querySelectorAll('.tm-six button')].map((b) => b.textContent.trim())
    };
  });

const IDS = ['phone-string', 'phone-why', 'phone-build', 'phone-first', 'phone-carbon', 'phone-switchboard', 'phone-korea', 'phone-strowger', 'phone-dial', 'phone-amp', 'phone-tone', 'phone-quiz'];

if (scene === 'probe') {
  for (const id of IDS) {
    await openE(id);
    console.log(id, JSON.stringify(await controls()));
    await shot(`${id.slice(6)}-open`);
    await closeEsc();
  }
} else if (scene === 'st-string') {
  await openE('phone-string');
  await shot('string-open');
  // 실패: 느슨한 실
  await slider(0, ['Home']);
  let up = await hold('말하기', 2600);
  await shot('string-slack');
  await up();
  // 성공: 팽팽
  await slider(0, ['End']);
  up = await hold('말하기', 2600);
  await shot('string-ok');
  await up();
  // 잡기(먼저 잡고 말하기)
  await btn('실 가운데 잡기');
  up = await hold('말하기', 2600);
  await shot('string-held');
  await up();
  await btn('잡은 손 놓기');
  // 보통: 길이
  await btn('보통', true);
  await slider(1, ['End']);
  await slider(0, ['Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']);
  up = await hold('말하기', 2600);
  await shot('string-normal-long');
  await up();
  await btn('시범 보기');
  await wait(3000);
  await shot('string-demo-mid');
  await wait(6000);
  await shot('string-demo-end');
  await closeEsc();
} else if (scene === 'st-why') {
  await openE('phone-why');
  await shot('why-open');
  await drag(0, 0, 0.5);
  await shot('why-half');
  await drag(0, 0.5, 1);
  const cards = page.locator('.mk-exp .ph-card, .mk-exp [data-card]');
  console.log('  카드 단추 수', await cards.count());
  await shot('why-full');
  const names = await page.evaluate(() => [...document.querySelectorAll('.mk-exp button')].map((b) => b.textContent.trim()).filter((t) => /^1[89]\d\d/.test(t)));
  console.log('  연표 단추:', names.join(' | '));
  for (const n of names) {
    await page.locator('.mk-exp button', { hasText: n }).first().click();
    await wait(500);
    console.log('   ', n, '→', (await status()).slice(0, 80));
  }
  await shot('why-card');
  await closeEsc();
} else if (scene === 'st-build') {
  await openE('phone-build');
  await shot('build-open');
  let up = await hold('말하기', 3000);
  await shot('build-ok');
  await up();
  for (const k of ['선 떼기', '전자석 떼기', '전지 떼기']) {
    await btn(k);
    up = await hold('말하기', 1800);
    await shot(`build-fail-${k.slice(0, 2)}`);
    await up();
  }
  await btn('다 붙임');
  // 보통: 순서 맞히기(틀린 것 한 번, 그다음 바른 차례)
  await btn('보통', true);
  await btn('떨림판', true);
  await shot('build-order-bad');
  for (const s of ['목소리의 떨림', '떨림판', '전류의 세기 변화', '선', '받는 쪽 전자석', '받는 쪽 떨림판', '소리']) await btn(s, true);
  await shot('build-order-ok');
  await btn('시범 보기');
  await wait(4200);
  await shot('build-demo-end');
  await closeEsc();
} else if (scene === 'st-buildstrip') {
  await openE('phone-build');
  const up = await hold('말하기', 2500);
  console.log(
    '  띠판 캔버스 색:',
    await page.evaluate(() => {
      let out = null;
      window.__phonekit.root.traverse((o) => {
        const img = o.material?.map?.image;
        if (img && img.width === 1400 && img.height === 170) {
          const g = img.getContext('2d');
          out = [100, 300, 500, 700, 900, 1100, 1300].map((x) => Array.from(g.getImageData(x, 40, 1, 1).data.slice(0, 3)).join(','));
        }
      });
      return out;
    })
  );
  await page.screenshot({ path: `shots/tech/phone-v-build-strip-${tag}.png`, clip: { x: 0, y: 180, width: 900, height: 360 } });
  await up();
  await closeEsc();
} else if (scene === 'st-first') {
  await openE('phone-first');
  await shot('first-open');
  await btn('노트의 말 보기');
  await wait(3000);
  await shot('first-show');
  await btn('다시 보기');
  await wait(1500);
  await shot('first-again');
  await closeEsc();
} else if (scene === 'st-carbon') {
  await openE('phone-carbon');
  await shot('carbon-open');
  await btn('끄기', true);
  await drag(0, 0.2, 0.9);
  await shot('carbon-nopower');
  await btn('켜기', true);
  await wait(2500);
  await shot('carbon-flat');
  // 힘을 오르내림(마우스로 여러 번)
  for (let i = 0; i < 3; i++) {
    await drag(0, 0.2, 0.9, 8);
    await drag(0, 0.9, 0.2, 8);
  }
  await shot('carbon-ok');
  await btn('보통', true);
  await btn('따라 하기 시작');
  // 손잡이를 점선 모양에 맞추려 애쓰지 않고 가만히 둠 → 낮은 점수(실패)
  await wait(8800);
  await shot('carbon-trace-bad');
  await btn('따라 하기 시작');
  // 사인 꼴로 끌기(마우스)
  const r = page.locator('.mk-exp input[type=range]').first();
  const b = await r.boundingBox();
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width / 2, y);
  await page.mouse.down();
  const t0 = Date.now();
  while (Date.now() - t0 < 8400) {
    const tt = (Date.now() - t0) / 1000;
    const u = Math.min(1, (tt + Number(process.env.LEAD ?? 0.3)) / 8); // 손이 따라가는 늦음만큼 조금 앞서
    const v = 0.5 + 0.38 * Math.sin(u * Math.PI * 4 - Math.PI / 2);
    await page.mouse.move(b.x + 8 + (b.width - 16) * v, y);
    await wait(30);
  }
  await page.mouse.up();
  await wait(800);
  await shot('carbon-trace-end');
  console.log('  마우스 따라 하기 점수:', await page.evaluate(() => [...document.querySelectorAll('.mk-exp .mk-exp-note')].map((e) => e.textContent).find((t) => /맞춘/.test(t))));
  // 같은 화면 시계로(rAF) 손잡이를 점선대로 움직여 성공 쪽 글도 확인
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.mk-exp button')].find((b) => b.textContent.includes('따라 하기 시작'));
    const r = document.querySelector('.mk-exp input[type=range]');
    btn.click();
    const t0 = performance.now();
    const tick = () => {
      const u = Math.min(1, (performance.now() - t0) / 8000);
      const v = 0.5 + 0.38 * Math.sin(u * Math.PI * 4 - Math.PI / 2);
      r.value = String(Math.round(Number(r.min) + (Number(r.max) - Number(r.min)) * v));
      r.dispatchEvent(new Event('input', { bubbles: true }));
      if (u < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await wait(9200);
  await shot('carbon-trace-ok');
  console.log('  화면 시계 따라 하기 점수:', await page.evaluate(() => [...document.querySelectorAll('.mk-exp .mk-exp-note')].map((e) => e.textContent).find((t) => /맞춘/.test(t))));
  await btn('시범 보기');
  await wait(5000);
  await shot('carbon-demo');
  await wait(3500);
  await shot('carbon-demo-end');
  await closeEsc();
} else if (scene === 'st-switchboard') {
  await openE('phone-switchboard');
  await shot('sb-open');
  await btn('시범 보기');
  await wait(8200);
  await shot('sb-demo-end');
  await wait(1500);
  console.log('  시범 끝 1.5초 뒤 상태:', await status());
  await wait(3500);
  console.log('  시범 끝 5초 뒤 상태:', await status());
  await closeEsc();
} else if (scene === 'st-sbclick') {
  // 교환대: 구멍을 화면에서 진짜 마우스로 누른다(구멍 자리를 카메라로 화면 좌표로 바꿈)
  await openE('phone-switchboard');
  await wait(1500);
  const jackXY = (j) =>
    page.evaluate((jj) => {
      const k = window.__phonekit;
      const V = k.camera.position.constructor;
      const i = jj % 7;
      const r = Math.floor(jj / 7);
      const v = new V(-1.2 + (i - 3) * 0.29, 1.85 - 0.33 * r, -8.8 + 0.36);
      v.project(k.camera);
      const c = k.renderer.domElement.getBoundingClientRect();
      return [c.left + ((v.x + 1) / 2) * c.width, c.top + ((1 - v.y) / 2) * c.height];
    }, j);
  const tapJ = async (j) => {
    const [x, y] = await jackXY(j);
    await page.mouse.click(x, y);
    await wait(450);
  };
  await shot('sbc-open');
  await tapJ(3); // 건 사람이 아닌 구멍부터
  await shot('sbc-fail-notcaller');
  await tapJ(0);
  await tapJ(2); // 엉뚱한 사람
  await shot('sbc-fail-wrong');
  await wait(1300);
  await tapJ(0); // 같은 사람
  console.log('  같은 사람:', await status());
  await tapJ(3);
  await shot('sbc-ok');
  await wait(4600);
  await shot('sbc-ended');
  await tapJ(0); // 뽑기
  console.log('  뽑기:', await status());
  // 나머지 두 요청
  for (const [a, b] of [[4, 1], [2, 5]]) {
    await wait(1400);
    await tapJ(a);
    await tapJ(b);
    await wait(4600);
    await tapJ(a);
  }
  await wait(400);
  await shot('sbc-done');
  // 보통: 겹침·통화 중
  await btn('보통', true);
  await wait(1200);
  await tapJ(0);
  await tapJ(7);
  await wait(3000);
  await tapJ(12);
  await tapJ(7); // 통화 중인 사람
  await shot('sbc-normal-busy');
  for (const n of ['6명', '50명', '100명']) {
    await btn(n, true);
    console.log('  선 수', n, await page.evaluate(() => [...document.querySelectorAll('.mk-exp .mk-meter, .mk-exp [class*=meter]')].map((m) => m.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
  }
  await shot('sbc-100');
  await drag(0, 0, 1);
  await wait(1200);
  await shot('sbc-explode');
  await closeEsc();
} else if (scene === 'st-korea' || scene === 'st-strowger' || scene === 'st-dial' || scene === 'st-amp' || scene === 'st-tone') {
  const id = 'phone-' + scene.slice(3);
  await openE(id);
  await shot(`${scene.slice(3)}-open`);
  const text = () => page.evaluate(() => document.querySelector('.mk-exp')?.innerText ?? '');
  const sid = scene.slice(3);
  if (sid === 'korea') {
    await btn('있어요', true);
    await slider(0, ['End']);
    await shot('korea-wait-long');
    await btn('없어요', true);
    await slider(0, ['Home', 'ArrowRight', 'ArrowRight']);
    await shot('korea-nowait');
    await btn('1905년', true);
    await wait(800);
    await shot('korea-1905');
    await btn('시범 보기');
    await wait(7000);
    await shot('korea-demo');
  } else if (sid === 'strowger') {
    const t0 = await text();
    console.log('  창 글(앞):', t0.slice(0, 260).replace(/\n+/g, ' / '));
    await btn('이어 줘');
    await shot('strowger-incomplete');
    const m = t0.match(/(\d)\s*(\d)\s*(\d)/);
    const num = m ? [+m[1], +m[2], +m[3]] : [1, 1, 1];
    // 틀린 번호(일의 자리를 하나 더)
    const press = async (d) => {
      for (const [i, n] of d.entries()) for (let k = 0; k < n; k++) await btn(['백', '십', '일'][i] + ' 단추');
    };
    await press([num[0], num[1], num[2] === 3 ? 1 : num[2] + 1]);
    await btn('이어 줘');
    await wait(3500);
    await shot('strowger-wrong');
    await btn('처음부터');
    await press(num);
    await btn('이어 줘');
    await wait(3500);
    await shot('strowger-ok');
    await btn('보통', true);
    const t1 = await text();
    console.log('  보통 창 글(앞):', t1.slice(0, 300).replace(/\n+/g, ' / '));
    await shot('strowger-normal');
    await btn('시범 보기');
    await wait(8000);
    await shot('strowger-demo');
  } else if (sid === 'dial') {
    const t0 = await text();
    console.log('  창 글(앞):', t0.slice(0, 200).replace(/\n+/g, ' / '));
    const m = t0.match(/보내 봐요\s*\n?\s*(\d)/);
    const d = m ? +m[1] : 4;
    console.log('  보낼 숫자', d);
    await btn(String(d), true);
    await drag(0, 0, 0.45);
    await wait(4000);
    await shot('dial-short');
    await btn(String(d), true);
    await drag(0, 0, 1, 20);
    await wait(5000);
    await shot('dial-ok');
    await btn('0', true);
    await drag(0, 0, 1, 20);
    await wait(6000);
    await shot('dial-zero');
    await btn('시범 보기');
    await wait(7500);
    await shot('dial-demo');
  } else if (sid === 'amp') {
    await btn('목소리 보내기');
    await wait(4500);
    await shot('amp-fail');
    for (const c of ['피츠버그', '오마하', '솔트레이크시티']) await btn(c, true);
    await btn('목소리 보내기');
    await wait(4500);
    await shot('amp-ok');
    await btn('증폭기 모두 빼기');
    await slider(0, ['Home']);
    await btn('목소리 보내기');
    await wait(4500);
    await shot('amp-short');
    await btn('보통', true);
    await btn('시범 보기');
    await wait(12000);
    await shot('amp-demo');
    await drag(1, 0, 1);
    await wait(1200);
    await shot('amp-explode');
  } else if (sid === 'tone') {
    for (const k of ['1', '5', '0', '*', '#']) {
      await btn(k, true);
      await wait(300);
      const wt = await page.evaluate(() => {
        let out = '';
        window.__phonekit.root.traverse((o) => {
          const img = o.material?.map?.image;
          if (img && img.width === 800 && img.height === 680) out = 'wave';
        });
        return out;
      });
      console.log(`  ${k} →`, await status(), wt);
    }
    await shot('tone-free');
    await btn('소리 맞히기', true);
    await wait(600);
    let done = false;
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']) {
      await btn(k, true);
      await wait(400);
      const s = await status();
      if (k === '1') await shot('tone-guess-first');
      if (/만나는 곳/.test(s)) {
        console.log('  맞힘:', k, s);
        await shot('tone-guess-ok');
        done = true;
        break;
      } else console.log('  ', k, '→', s);
    }
    if (!done) console.log('  ! 맞히지 못함');
    await btn('보통', true);
    await btn('다음 문제');
    await wait(500);
    await shot('tone-guess-normal');
    await btn('시범 보기');
    await wait(6000);
    await shot('tone-demo');
  }
  await closeEsc();
} else if (scene === 'st-walk') {
  // 1) 충돌 상자 사이 가장 좁은 틈(통로)  2) 전시대마다 다가가서 앞으로 밀어 보기(통과하면 안 됨)  3) 서쪽 문에서 동쪽으로 걸으며 가까운 전시대
  const geo = await page.evaluate(() => {
    const col = window.__phonekit.collider;
    const boxes = [];
    const s = col.segs.filter((q) => q.wall === false);
    for (let i = 0; i + 3 < s.length; i += 4) {
      const xs = [s[i].ax, s[i + 1].ax, s[i + 2].ax, s[i + 3].ax];
      const zs = [s[i].az, s[i + 1].az, s[i + 2].az, s[i + 3].az];
      boxes.push([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]);
    }
    const circles = col.circles.map((c) => [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r]);
    return { boxes: [...boxes, ...circles], walls: col.segs.filter((q) => q.wall !== false).length };
  });
  const B = geo.boxes;
  let minGap = 99;
  let pair = null;
  for (let i = 0; i < B.length; i++)
    for (let j = i + 1; j < B.length; j++) {
      const a = B[i];
      const b = B[j];
      const gx = Math.max(a[0] - b[2], b[0] - a[2]);
      const gz = Math.max(a[1] - b[3], b[1] - a[3]);
      const gap = Math.max(gx, gz);
      if (gap > 0.01 && gap < minGap) {
        minGap = gap;
        pair = [a.map((v) => +v.toFixed(2)), b.map((v) => +v.toFixed(2))];
      }
    }
  // 벽(방 ±24, ±12)과 상자 사이
  let wallGap = 99;
  for (const a of B) {
    for (const g of [a[0] + 24, 24 - a[2], a[1] + 12, 12 - a[3]]) if (g > 0.01 && g < wallGap) wallGap = g;
  }
  console.log('  충돌 상자', B.length, '벽 선분', geo.walls, '상자끼리 가장 좁은 틈', minGap.toFixed(2), JSON.stringify(pair), '벽과 가장 좁은 틈', wallGap.toFixed(2));
  // 2) 밀어 보기
  const inside = (x, z) => B.some((b) => x > b[0] + 0.05 && x < b[2] - 0.05 && z > b[1] + 0.05 && z < b[3] - 0.05);
  for (const id of ['phone-string', 'phone-why', 'phone-build', 'phone-first', 'phone-carbon', 'phone-switchboard', 'phone-korea', 'phone-strowger', 'phone-dial', 'phone-amp', 'phone-tone', 'phone-quiz']) {
    await page.evaluate((i) => window.__museum.goto(i), id);
    await wait(600);
    const near0 = (await page.evaluate(() => window.__museum.state().near)) ?? '';
    await page.keyboard.down('KeyW');
    await wait(1800);
    await page.keyboard.up('KeyW');
    await wait(300);
    const pl = await page.evaluate(() => window.__museum.state().player);
    console.log(`  ${id}: 다가간 뒤 가까운 것=${near0} | 앞으로 1.8초 민 뒤 자리 (${pl.x}, ${pl.z}) 상자 안=${inside(pl.x, pl.z)}`);
  }
  // 3) 서쪽 문(로비)에서 동쪽으로
  await page.evaluate(() => window.__museum.goto('door:lobby'));
  await wait(800);
  const seen = [];
  await page.keyboard.down(process.env.WALKKEY ?? 'KeyS');
  for (let k = 0; k < 60; k++) {
    await wait(250);
    const s = await page.evaluate(() => window.__museum.state());
    if (s.near && seen[seen.length - 1] !== s.near) seen.push(s.near);
    if (k % 10 === 0) console.log('   걷는 중', JSON.stringify(s.player));
  }
  await page.keyboard.up(process.env.WALKKEY ?? 'KeyS');
  console.log('  걸으며 가까워진 것:', seen.join(' → '));
  const doors = await page.evaluate(() => window.__museum.state().doors);
  console.log('  문:', JSON.stringify(doors));
} else if (scene === 'st-quiz') {
  await openE('phone-quiz');
  await shot('quiz-open');
  const answers = [2, 4, 1, 3, 4, 2];
  for (const pass of [0, 1]) {
    for (let q = 0; q < 6; q++) {
      const qtext = await page.locator('.mk-quiz .mk-q-q').textContent();
      const pick = pass === 0 && q === 0 ? 1 : answers[q];
      await page.locator('.mk-quiz .mk-q-choices button').nth(pick - 1).click();
      await wait(600);
      const ex = await page.locator('.mk-quiz .mk-q-explain').innerText();
      console.log(`  ${pass + 1}회 ${q + 1}번(${pick}번 고름) ${qtext.slice(0, 24)}… → ${ex.replace(/\s+/g, ' ').slice(0, 70)}`);
      if (pass === 0) await shot(`quiz-p1-q${q + 1}`);
      await page.locator('.mk-quiz .mk-q-explain button').click();
      await wait(500);
    }
    await shot(`quiz-p${pass + 1}-end`);
    console.log('  결과:', (await page.locator('.mk-quiz .mk-q-result p').innerText()).trim());
    if (pass === 0) await page.locator('.mk-quiz [data-act="again"]').click();
    await wait(500);
  }
  await page.locator('.mk-quiz [data-act="ok"]').click();
  await wait(600);
  console.log('  모달 닫힘:', !(await st()).modal);
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
