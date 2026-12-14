// 옵티머스·보링 관 검증 촬영(검증 담당): HALL=optimus|boring node scripts/musk-ob-check.mjs <할 일> [...]
//  wide [크기] [테마]                  관 전경(HUD 숨김) + 그리기 호출(본 장면·반사 포함 한 프레임)
//  cam <이름> x,y,z,tx,ty,tz [크기] [테마]
//  near <전시대> [크기] [테마]         전시대 앞 3인칭
//  open <전시대> [기다림ms] [크기] [테마]
//  flights [처음] [끝]                 회차마다 재연 중간·끝 촬영 + 조작 칸 글 읽기
//  walls                               벽·전시물 뚫기 시험(__musk.place 후 W 로 걷기)
//  exit                                체험 열고 나가기 → 제자리, 관 나가서 #/lab/bike → 홈
// 다른 작업자의 저장으로 vite 가 페이지를 새로 고치지 않게 HMR 연결을 빈 모듈로 바꾼다.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [, , what = 'wide', ...args] = process.argv;
const HALL = process.env.HALL ?? 'optimus';
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
mkdirSync('shots/musk', { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openPage(size = '1280x800', theme = 'dark', hash = '#/musk/' + HALL) {
  const [W, H] = size.split('x').map(Number);
  const touch = W < 700;
  const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
  await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('type','text/css');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
    })
  );
  await page.addInitScript((t) => {
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = t;
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
    } catch {}
    // 한 프레임의 실제 그리기 호출 수(반사 바닥 렌더 포함)
    const dc = { n: 0, last: 0, max: 0 };
    window.__dc = dc;
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const f = C.prototype[k];
        if (!f) continue;
        C.prototype[k] = function (...a) {
          dc.n++;
          return f.apply(this, a);
        };
      }
    }
    const loop = () => {
      dc.last = dc.n;
      dc.max = Math.max(dc.max, dc.n);
      dc.n = 0;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, theme);
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (hash.includes('/musk/')) {
    await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 120000 });
    await page.waitForTimeout(1200);
  }
  page.tag = `${size}-${theme}`;
  return page;
}

const shot = async (p, name) => {
  const f = `shots/musk/${HALL}v-${name}-${p.tag}.png`;
  await p.screenshot({ path: f });
  console.log('shot', f);
};
const E = (p, fn, a) => p.evaluate(fn, a);
async function calls(p) {
  await E(p, () => (window.__dc.max = 0));
  await p.waitForTimeout(1500);
  const dc = await E(p, () => ({ last: window.__dc.last, max: window.__dc.max }));
  const info = await E(p, () => window.__musk.info());
  const fr = await E(p, () => window.__musk.frames(true));
  console.log('frame draw calls(with reflection)', JSON.stringify(dc), 'main', info.calls, 'tris', info.triangles, 'groups', JSON.stringify(info.groups));
  return { dc, info, fr };
}
const panelText = (p) => E(p, () => document.querySelector('.mk-exp')?.innerText ?? '');

if (what === 'wide' || what === 'cam') {
  let name = 'wide';
  let cam = [-4, 20, 40, -4, 2, -4];
  let rest = args;
  if (what === 'cam') {
    name = args[0];
    cam = args[1].split(',').map(Number);
    rest = args.slice(2);
  }
  const p = await openPage(rest[0], rest[1]);
  await E(p, (v) => {
    window.__musk.hud(false);
    window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]);
  }, cam);
  await p.waitForTimeout(1500);
  await calls(p);
  if (process.env.DIAG) {
    const d = await E(p, () => {
      const kit = window.__sxkit ?? window.__muskOpt?.kit;
      const cam = kit.camera;
      const fr = new kit.root.constructor.prototype.constructor(); // dummy to keep THREE out
      void fr;
      const out = {};
      cam.updateMatrixWorld();
      const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
      const e = m.elements;
      // 절두체 평면 6개
      const planes = [
        [e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]],
        [e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]],
        [e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]],
        [e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]],
        [e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]],
        [e[3] - e[2], e[7] - e[6], e[11] - e[10], e[15] - e[14]]
      ];
      const inF = (o) => {
        if (o.frustumCulled === false) return true;
        const g = o.geometry;
        if (!g) return true;
        if (!g.boundingSphere) g.computeBoundingSphere();
        const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
        const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
        return planes.every((pl) => {
          const l = Math.hypot(pl[0], pl[1], pl[2]);
          return (pl[0] * c.x + pl[1] * c.y + pl[2] * c.z + pl[3]) / l > -r;
        });
      };
      const walk = (o, key) => {
        if (!o.visible) return;
        if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && inF(o)) {
          const k = key + ' :: ' + (o.name || o.material?.name || o.material?.type || '') + (o.isInstancedMesh ? '[inst]' : '') + (o.layers.mask === 4 ? '[noRefl]' : '');
          out[k] = (out[k] ?? 0) + (Array.isArray(o.material) ? o.material.length : 1);
        }
        for (const c of o.children) walk(c, key);
      };
      kit.root.children.forEach((c, i) => walk(c, `${i}:${c.name || c.type}`));
      return Object.entries(out).sort((a, b) => b[1] - a[1]);
    });
    for (const [k, v] of d) console.log(String(v).padStart(4), k);
  }
  if (process.env.EVAL) console.log(JSON.stringify(await E(p, new Function('return (' + process.env.EVAL + ')()'))));
  await shot(p, name);
} else if (what === 'near') {
  const [id, size, theme] = args;
  const p = await openPage(size, theme);
  await E(p, (i) => window.__musk.goto(i), id);
  await p.waitForTimeout(1500);
  await calls(p);
  await shot(p, `near-${id}`);
} else if (what === 'open') {
  const [id, wait = '2500', size, theme] = args;
  const p = await openPage(size, theme);
  await E(p, (i) => window.__musk.goto(i), id);
  await p.waitForTimeout(600);
  await E(p, (i) => window.__musk.open(i), id);
  await p.waitForTimeout(Number(wait));
  await calls(p);
  await shot(p, `open-${id}`);
  console.log('panel:', (await panelText(p)).replace(/\n+/g, ' | ').slice(0, 600));
} else if (what === 'flights') {
  const [a = '1', b = '15', size] = args;
  const p = await openPage(size);
  for (let n = Number(a); n <= Number(b); n++) {
    const id = `flight-${String(n).padStart(2, '0')}`;
    await E(p, (i) => window.__musk.goto(i), id);
    await p.waitForTimeout(300);
    await E(p, (i) => window.__musk.open(i), id);
    // 재연기 시각(장면 시간)으로 기다린다 — 다른 작업자 때문에 느려져도 같은 장면
    await p.waitForFunction(() => !!window.__reenact, null, { timeout: 20000 });
    for (const s of (process.env.SECS ?? '12.5,20.5,27').split(',').map(Number)) {
      await p.waitForFunction((s) => (window.__reenact?.time ?? 0) >= Math.min(s, 26.3) && (s < 26.3 || !window.__reenact.playing), s, { timeout: 120000, polling: 50 });
      if (s >= 26.3) await p.waitForTimeout(700);
      await shot(p, `${id}-t${s}`);
    }
    console.log(id, 'panel:', (await panelText(p)).replace(/\n+/g, ' | ').slice(0, 700));
    await E(p, () => window.__musk.close());
    await p.waitForTimeout(1500);
  }
} else if (what === 'walls') {
  const p = await openPage();
  const walk = async (x, z, yaw, ms, label) => {
    await E(p, ([x, z, yaw]) => window.__musk.place(x, z, yaw), [x, z, yaw]);
    await E(p, (y) => window.__musk.look(y + Math.PI), yaw);
    await p.waitForTimeout(200);
    await p.keyboard.down('w');
    await p.waitForTimeout(ms);
    await p.keyboard.up('w');
    await p.waitForTimeout(200);
    const s = await E(p, () => window.__musk.state().player);
    console.log('walk', label, 'from', x, z, '→', s.x, s.z);
    return s;
  };
  // 4 벽(방 56×34: x ±28, z ±17)
  await walk(-20, 0, -Math.PI / 2, 4000, 'west wall');
  await walk(0, 0, Math.PI, 5000, 'north wall');
  await walk(-15, 10, 0, 3000, 'south wall');
  await walk(25, 0, Math.PI / 2, 3000, 'east wall');
  // 칸막이 x 10.3 (서쪽에서 동쪽으로)
  await walk(7, 0, Math.PI / 2, 3000, 'partition from west');
  await walk(18, 0, -Math.PI / 2, 4000, 'partition from east');
  for (const id of JSON.parse(process.env.IDS ?? '[]')) {
    const it = await E(p, (i) => window.__musk.state().interactables.find((x) => x.id === 'station:' + i), id);
    if (!it) continue;
    const s = process.env.FROMX ? await walk(it.x + 3.5, it.z, -Math.PI / 2, 3000, 'into ' + id) : await walk(it.x, it.z + 4, Math.PI, 3000, 'into ' + id);
    console.log('   dist to', id, Math.hypot(s.x - it.x, s.z - it.z).toFixed(2));
  }
  await shot(p, 'walls');
} else if (what === 'js') {
  // js <단계…>  단계: 'open:<id>' | 'goto:<id>' | 'wait:<ms>' | 'cam:x,y,z,tx,ty,tz' | 'shot:<이름>' | 'calls' | 'key:<키>' | 'hold:<키>:<ms>' | 'panel' | 그 밖은 js 식(결과 출력)
  const size = process.env.SIZE ?? '1280x800';
  const p = await openPage(size);
  for (const st of args) {
    if (st.startsWith('open:')) { await E(p, (i) => window.__musk.goto(i), st.slice(5)); await p.waitForTimeout(500); await E(p, (i) => window.__musk.open(i), st.slice(5)); await p.waitForTimeout(1800); }
    else if (st.startsWith('goto:')) { await E(p, (i) => window.__musk.goto(i), st.slice(5)); await p.waitForTimeout(1200); }
    else if (st.startsWith('wait:')) await p.waitForTimeout(Number(st.slice(5)));
    else if (st.startsWith('cam:')) { const v = st.slice(4).split(',').map(Number); await E(p, (v) => { window.__musk.hud(false); window.__musk.view([v[0], v[1], v[2]], [v[3], v[4], v[5]]); }, v); await p.waitForTimeout(400); }
    else if (st.startsWith('shot:')) await shot(p, st.slice(5));
    else if (st === 'calls') await calls(p);
    else if (st === 'panel') console.log('panel:', (await panelText(p)).replace(/\n+/g, ' | ').slice(0, 900));
    else if (st.startsWith('key:')) await p.keyboard.press(st.slice(4));
    else if (st.startsWith('hold:')) { const [, k, ms] = st.split(':'); await p.keyboard.down(k); await p.waitForTimeout(Number(ms)); await p.keyboard.up(k); }
    else console.log('=>', String(JSON.stringify(await E(p, new Function('return (async () => (' + st + '))()')))).slice(0, 1500));
  }
} else if (what === 'exit') {
  const p = await openPage();
  const ids = JSON.parse(process.env.IDS ?? '[]');
  for (const id of ids) {
    await E(p, (i) => window.__musk.goto(i), id);
    await p.waitForTimeout(500);
    const before = await E(p, () => window.__musk.state().player);
    await E(p, (i) => window.__musk.open(i), id);
    await p.waitForTimeout(2500);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1800);
    const s = await E(p, () => window.__musk.state());
    const vis = await E(p, () => document.querySelector('.mk-exp') ? 'panel-left' : 'clean');
    console.log('exit', id, 'before', JSON.stringify(before), 'after', JSON.stringify(s.player), 'exp', s.exp, vis);
  }
  await shot(p, 'after-exit');
  await calls(p);
  await E(p, () => (location.hash = '#/lab/bike'));
  await p.waitForTimeout(5000);
  await shot(p, 'bike');
  await E(p, () => (location.hash = '#/'));
  await p.waitForTimeout(3000);
  await shot(p, 'home');
}

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
