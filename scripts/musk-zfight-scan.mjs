// 같은 평면에 포갠 면(z-fighting 후보) 자동 찾기: 관을 열고 장면의 모든 삼각형을 월드 좌표로 모아
// 같은 평면(간격 < 1.5 mm)·같은 방향 면이 서로 겹치는 곳을 메시 짝별로 보고한다.
//   node scripts/musk-zfight-scan.mjs [관,관…] [bright|dark]
//   출력: shots/musk/zscan-<관>-<모드>.json  + 콘솔 요약(간격 0.5 mm 미만 = 확실, 0.5~1.5 mm = 멀리서만)
//   정주영 박물관: MUSEUM=chung node scripts/musk-zfight-scan.mjs lobby bright  → shots/chung/zscan-…
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , only = 'lobby,tesla,spacex,starlink,optimus,neuralink,energy,boring', mode = 'dark'] = process.argv;
const BASE = process.env.MUSK_URL ?? `http://localhost:${process.env.PORT ?? 5274}/`;
const MUSEUM = process.env.MUSEUM ?? 'musk';
mkdirSync(`shots/${MUSEUM}`, { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });

async function openPage(hall) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => errors.push(`[${hall}] ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${hall}] ${m.text()}`));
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
  await page.addInitScript((m) => {
    window.__scenes = [];
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => {
      if (e.detail && e.detail.isScene) window.__scenes.push(e.detail);
    });
    try {
      const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
      s.theme = 'dark';
      s.quality = 'high';
      localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
      localStorage.setItem('musk-theme-v1', m);
    } catch {}
  }, mode);
  const hash = hall === 'lobby' ? `#/${MUSEUM}` : `#/${MUSEUM}/${hall}`;
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h && !document.querySelector('.mk-fade.is-on'), hall, { timeout: 120000 });
  await page.waitForTimeout(2500);
  return page;
}

async function scan() {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  const TOL = 0.0015;
  const scenes = window.__scenes;
  let scene = null;
  let best = -1;
  for (const s of scenes) {
    let n = 0;
    s.traverse(() => n++);
    if (n > best) (best = n), (scene = s);
  }
  scene.updateMatrixWorld(true);
  const meshes = [];
  const visibleChain = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    if (!visibleChain(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((m) => !m || !m.visible || m.colorWrite === false || (m.transparent && m.opacity < 0.02))) return;
    meshes.push(o);
  });
  const desc = (o) => {
    const names = [];
    for (let p = o; p && names.length < 4; p = p.parent) if (p.name) names.push(p.name);
    const g = o.geometry;
    const gp = g.parameters ? Object.entries(g.parameters).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k[0]}${+v.toFixed(3)}`).join(' ') : '';
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = m && m.color ? '#' + m.color.getHexString() : '';
    const em = m && m.emissive && m.emissive.getHex() ? ' em#' + m.emissive.getHexString() : '';
    const wp = o.getWorldPosition(o.position.clone());
    return `${names.join('<') || '-'} | ${g.type} ${gp} | ${m?.type} ${col}${em}${m?.transparent ? ' T' + (+m.opacity.toFixed(2)) : ''}${m?.side === 2 ? ' DS' : ''}${m?.polygonOffset ? ' PO' : ''} | at ${wp.toArray().map((v) => +v.toFixed(3)).join(',')}`;
  };
  // 삼각형 모으기
  const T = []; // [meshIdx, nx,ny,nz(canonical), d, orient, ax(drop), 2D coords x6, bbox]
  let triCount = 0;
  const e = new Float64Array(16);
  const ie = new Float64Array(16);
  const mul = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  const mm = (a, b) => {
    const r = new Float64Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
    return r;
  };
  meshes.forEach((o, mi) => {
    const g = o.geometry;
    const pos = g.attributes.position;
    if (!pos) return;
    const idx = g.index;
    const n = idx ? idx.count : pos.count;
    const mats = [];
    if (o.isInstancedMesh) {
      const cnt = Math.min(o.count, 400);
      for (let k = 0; k < cnt; k++) {
        for (let q = 0; q < 16; q++) ie[q] = o.instanceMatrix.array[k * 16 + q];
        mats.push(mm(o.matrixWorld.elements, ie));
      }
    } else mats.push(o.matrixWorld.elements);
    if (n / 3 * mats.length > 300000) return;
    const groupsMat = Array.isArray(o.material) ? g.groups : null;
    const colA = g.attributes.color;
    for (const M of mats) {
      for (let t = 0; t + 2 < n; t += 3) {
        if (groupsMat) {
          const gr = groupsMat.find((G) => t >= G.start && t < G.start + G.count);
          const mat = gr && o.material[gr.materialIndex];
          if (!mat || !mat.visible) continue;
        }
        const ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
        const a = mul(M, pos.getX(ia), pos.getY(ia), pos.getZ(ia));
        const b = mul(M, pos.getX(ib), pos.getY(ib), pos.getZ(ib));
        const c = mul(M, pos.getX(ic), pos.getY(ic), pos.getZ(ic));
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const L = Math.hypot(nx, ny, nz);
        if (L < 1e-9) continue;
        nx /= L; ny /= L; nz /= L;
        let orient = 1;
        const big = Math.abs(nx) > Math.abs(ny) ? (Math.abs(nx) > Math.abs(nz) ? 0 : 2) : Math.abs(ny) > Math.abs(nz) ? 1 : 2;
        const comp = [nx, ny, nz][big];
        if (comp < 0) { nx = -nx; ny = -ny; nz = -nz; orient = -1; }
        const d = nx * a[0] + ny * a[1] + nz * a[2];
        // 2D 투영(가장 큰 성분 축 빼기)
        const P = (p) => (big === 0 ? [p[1], p[2]] : big === 1 ? [p[0], p[2]] : [p[0], p[1]]);
        const A = P(a), B = P(b), C = P(c);
        triCount++;
        let col = null;
        if (colA) col = [0, 1, 2].map((k) => +(((colA.getComponent(ia, k) + colA.getComponent(ib, k) + colA.getComponent(ic, k)) / 3).toFixed(2))).join(',');
        T.push({ w3: [a, b, c], col, mi, nx, ny, nz, d, orient, big, A, B, C, minx: Math.min(A[0], B[0], C[0]), maxx: Math.max(A[0], B[0], C[0]), miny: Math.min(A[1], B[1], C[1]), maxy: Math.max(A[1], B[1], C[1]), key: `${big}:${Math.round(nx * 400)}:${Math.round(ny * 400)}:${Math.round(nz * 400)}` });
      }
    }
  });
  // 볼록 다각형 자르기
  const area = (poly) => {
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return s / 2;
  };
  const clip = (subj, clipP) => {
    let out = subj;
    for (let i = 0; i < clipP.length && out.length; i++) {
      const p1 = clipP[i], p2 = clipP[(i + 1) % clipP.length];
      const inside = (p) => (p2[0] - p1[0]) * (p[1] - p1[1]) - (p2[1] - p1[1]) * (p[0] - p1[0]) > 1e-12;
      const inter = (s, e2) => {
        const dcx = p1[0] - p2[0], dcy = p1[1] - p2[1], dpx = s[0] - e2[0], dpy = s[1] - e2[1];
        const n1 = p1[0] * p2[1] - p1[1] * p2[0], n2 = s[0] * e2[1] - s[1] * e2[0];
        const den = dcx * dpy - dcy * dpx;
        if (Math.abs(den) < 1e-18) return s;
        return [(n1 * dpx - n2 * dcx) / den, (n1 * dpy - n2 * dcy) / den];
      };
      const inp = out;
      out = [];
      for (let k = 0; k < inp.length; k++) {
        const cur = inp[k], prev = inp[(k + inp.length - 1) % inp.length];
        const ci = inside(cur), pi = inside(prev);
        if (ci) {
          if (!pi) out.push(inter(prev, cur));
          out.push(cur);
        } else if (pi) out.push(inter(prev, cur));
      }
    }
    return out;
  };
  const ccw = (t) => (area([t.A, t.B, t.C]) < 0 ? [t.A, t.C, t.B] : [t.A, t.B, t.C]);
  const byKey = new Map();
  for (const t of T) {
    let a = byKey.get(t.key);
    if (!a) byKey.set(t.key, (a = []));
    a.push(t);
  }
  const pairs = new Map();
  let checks = 0;
  for (const arr of byKey.values()) {
    if (arr.length < 2) continue;
    arr.sort((p, q) => p.d - q.d);
    let s = 0;
    while (s < arr.length) {
      let e2 = s + 1;
      while (e2 < arr.length && arr[e2].d - arr[e2 - 1].d < TOL) e2++;
      if (e2 - s > 1) {
        const cl = arr.slice(s, e2).sort((p, q) => p.minx - q.minx);
        for (let i = 0; i < cl.length; i++) {
          const ti = cl[i];
          for (let j = i + 1; j < cl.length && cl[j].minx < ti.maxx; j++) {
            const tj = cl[j];
            if (tj.maxy <= ti.miny || tj.miny >= ti.maxy) continue;
            const gap = Math.abs(ti.d - tj.d);
            if (gap >= TOL) continue;
            if (ti.mi === tj.mi && gap < 1e-7 && ti.orient === tj.orient) {
              // 같은 메시 안의 이웃 삼각형은 겹침 넓이 0 — 아래 넓이 검사로 거른다
            }
            const oi = meshes[ti.mi], oj = meshes[tj.mi];
            const mI = Array.isArray(oi.material) ? oi.material[0] : oi.material;
            const mJ = Array.isArray(oj.material) ? oj.material[0] : oj.material;
            if (ti.orient !== tj.orient && mI.side !== 2 && mJ.side !== 2) continue;
            // 같은 재질·같은 방향 면끼리는 겹쳐도 색이 같아 보이지 않는다
            const sig = (m) => `${m.type}|${m.color ? m.color.getHex() : ''}|${m.emissive ? m.emissive.getHex() : ''}|${m.emissiveIntensity ?? ''}|${m.map ? m.map.uuid : ''}|${m.opacity}|${m.roughness ?? ''}|${m.metalness ?? ''}`;
            if (ti.orient === tj.orient && (!mI.vertexColors || ti.col === tj.col) && (mI === mJ || sig(mI) === sig(mJ))) continue;
            checks++;
            const poly = clip(ccw(ti), ccw(tj));
            if (poly.length < 3) continue;
            const ar = Math.abs(area(poly)) / Math.abs(ti.big === 0 ? ti.nx : ti.big === 1 ? ti.ny : ti.nz);
            if (ar < 2e-6) continue;
            const k = ti.mi < tj.mi ? `${ti.mi}|${tj.mi}` : `${tj.mi}|${ti.mi}`;
            let pr = pairs.get(k);
            if (!pr) {
              pr = { a: Math.min(ti.mi, tj.mi), b: Math.max(ti.mi, tj.mi), area: 0, gap: 1, n: [ti.nx, ti.ny, ti.nz].map((v) => +v.toFixed(3)), d: +ti.d.toFixed(4), cx: 0, cy: 0, w: 0, opp: ti.orient !== tj.orient, po: !!(mI.polygonOffset || mJ.polygonOffset), cols: ti.col || tj.col ? `${ti.col}/${tj.col}` : '' };
              pairs.set(k, pr);
            }
            pr.area += ar;
            pr.gap = Math.min(pr.gap, gap);
            const cxy = poly.reduce((acc, p) => [acc[0] + p[0] / poly.length, acc[1] + p[1] / poly.length], [0, 0]);
            pr.cx += cxy[0] * ar; pr.cy += cxy[1] * ar; pr.w += ar; pr.big = ti.big;
            // 3D 표본점(넓은 겹침 우선, 6개까지)
            const dropV = (ti.d - (ti.big === 0 ? ti.ny * cxy[0] + ti.nz * cxy[1] : ti.big === 1 ? ti.nx * cxy[0] + ti.nz * cxy[1] : ti.nx * cxy[0] + ti.ny * cxy[1])) / (ti.big === 0 ? ti.nx : ti.big === 1 ? ti.ny : ti.nz);
            const p3 = ti.big === 0 ? [dropV, cxy[0], cxy[1]] : ti.big === 1 ? [cxy[0], dropV, cxy[1]] : [cxy[0], cxy[1], dropV];
            pr.samples = pr.samples || [];
            pr.samples.push({ p: p3, ar, f: [ti.nx * ti.orient, ti.ny * ti.orient, ti.nz * ti.orient] });
            if (!pr.big3 || ar > pr.big3.ar) {
              const loc = (o, w) => {
                const inv = o.matrixWorld.clone().invert();
                return w.map((q) => o.position.clone().set(q[0], q[1], q[2]).applyMatrix4(inv).toArray().map((v) => +v.toFixed(4)));
              };
              pr.big3 = { ar, A: loc(meshes[ti.mi], ti.w3), B: loc(meshes[tj.mi], tj.w3) };
            }
            if (pr.samples.length > 12) { pr.samples.sort((u, v) => v.ar - u.ar); pr.samples.length = 6; }
          }
        }
      }
      s = e2;
    }
  }
  const out = [...pairs.values()]
    .filter((p) => p.area > 2e-5)
    .map((p) => {
      const c2 = [p.cx / p.w, p.cy / p.w];
      return { gapMm: +(p.gap * 1000).toFixed(3), areaCm2: +(p.area * 1e4).toFixed(2), n: p.n, d: p.d, at2d: c2.map((v) => +v.toFixed(3)), drop: 'xyz'[p.big], opp: p.opp, po: p.po, same: p.a === p.b, cols: p.cols, A: desc(meshes[p.a]), B: p.a === p.b ? '(same)' : desc(meshes[p.b]), ai: p.a, bi: p.b, big3: p.big3, samples: (p.samples || []).sort((u, v) => v.ar - u.ar).slice(0, 4) };
    })
    .sort((x, y) => x.gapMm - y.gapMm || y.areaCm2 - x.areaCm2);
  // 보이는지: 표본점에서 둘레 카메라 자리(사람 눈높이~위)로 광선을 쏘아 가리는 것이 없으면 보임
  const rc = new THREE.Raycaster();
  const occluders = meshes.filter((o) => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    return !(m.transparent && m.opacity < 0.9) && m.depthWrite !== false;
  });
  const V = THREE.Vector3;
  // 속이 찬 물체 안에서 출발한 광선도 막히게 — 검사하는 동안만 모든 재질을 양면으로
  const sides = new Map();
  for (const o of occluders) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!sides.has(m)) { sides.set(m, m.side); m.side = 2; }
  for (const q of out) {
    if (q.gapMm >= 0.3) continue;
    let vis = 0, tried = 0, best = null;
    const clipOf = (o) => (Array.isArray(o.material) ? o.material[0] : o.material).clippingPlanes || [];
    const planes = [...clipOf(meshes[q.ai]), ...clipOf(meshes[q.bi])];
    for (const s of q.samples) {
      const P = new V(...s.p);
      if (planes.some((pl) => pl.distanceToPoint(P) < 0)) continue;
      const dirs = q.opp ? [new V(...s.f), new V(...s.f).negate()] : [new V(...s.f)];
      for (const F of dirs) {
        const O = P.clone().addScaledVector(F, 0.0006);
        for (const h of [1.6, 2.8, 4.5]) for (let k = 0; k < 8; k++) for (const R of [1.8, 4]) {
          const a = (k / 8) * Math.PI * 2;
          const C = new V(P.x + Math.cos(a) * R, h, P.z + Math.sin(a) * R);
          const dir = C.clone().sub(O);
          const L = dir.length();
          dir.normalize();
          if (dir.dot(F) < 0.08) continue;
          tried++;
          rc.set(O, dir);
          rc.far = L;
          const hit = rc.intersectObjects(occluders, false).find((it) => it.distance > 1e-4);
          if (!hit) { vis++; if (!best) best = C.toArray().map((v) => +v.toFixed(2)); }
        }
      }
    }
    q.vis = vis; q.tried = tried; q.cam = best;
  }
  for (const [m, sd] of sides) m.side = sd;
  return { meshes: meshes.length, tris: triCount, checks, pairs: out };
}

const halls = only.split(',');
for (const h of halls) {
  const p = await openPage(h);
  const r = await p.evaluate(scan);
  const f = `shots/${MUSEUM}/zscan-${h}-${mode}.json`;
  writeFileSync(f, JSON.stringify(r, null, 1));
  const sure = r.pairs.filter((q) => q.gapMm < 0.5 && !q.po);
  const seen = sure.filter((q) => q.vis > 0);
  console.log(`== ${h}: meshes ${r.meshes}, tris ${r.tris}, pairs ${r.pairs.length}, sure(<0.5mm) ${sure.length}, visible ${seen.length} -> ${f}`);
  await p.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
