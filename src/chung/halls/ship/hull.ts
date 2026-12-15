// 대형 유조선 선형 — 단면 곡선(초타원)을 배 길이를 따라 이어 만든 선체(구상 선수, 선미 곡면·트랜섬, 프로펠러·키, 선교·굴뚝, 갑판 배관).
// 좌표: 배 길이 = +x(선미 x=0 → 선수 x=L), 폭 = z, 위 = +y, 용골 바닥 y = 0. 1 단위 = 모형 1 m.
// 비례는 대형 유조선의 일반 비례(폭 ≈ 길이/5.9, 깊이 ≈ 폭 × 0.53, 만재 흘수 ≈ 깊이 × 0.72) — 실제 배의 치수를 옮긴 것이 아니다.

import * as THREE from 'three';
import { canvasTex, smooth } from './common';
import { mergeStatic } from '../../../musk/kit/merge';

export interface HullDims {
  L: number;
  B: number;
  D: number;
  /** 만재 흘수(배 바닥에서 흘수선까지) */
  T: number;
}

export function dims(L: number): HullDims {
  const B = L / 5.9;
  const D = B * 0.53;
  return { L, B, D, T: D * 0.72 };
}

/** 단면 모양 값: 갑판 반폭 비율 hb, 초타원 지수 n(클수록 네모), 바닥 높이 k(깊이 비율) */
export function sec(u: number): { hb: number; n: number; k: number } {
  let hb = 1;
  if (u > 0.74) {
    const t = (u - 0.74) / 0.26;
    hb = Math.pow(Math.max(0, 1 - t * t), 0.55);
  } else if (u < 0.2) {
    const t = (0.2 - u) / 0.2;
    hb = 1 - 0.3 * t * t;
  }
  let n = 10;
  if (u > 0.74) n = 10 - 7.4 * smooth(0.74, 0.97, u);
  else if (u < 0.22) n = 10 - 7.6 * smooth(0.22, 0.03, u);
  const k = 0.5 * smooth(0.14, 0.0, u);
  return { hb, n, k };
}

/** 단면 위 점(한쪽 현): θ 0 = 바닥 가운데, π/2 = 갑판 끝. 돌려주는 값 [z(+), y] */
export function sectionPoint(d: HullDims, u: number, th: number, inset = 0, kin = 0): [number, number] {
  const { hb, n, k } = sec(u);
  const b = Math.max(0, hb * (d.B / 2) - inset);
  const kk = Math.max(k * d.D, kin);
  const s = Math.sin(th);
  const c = Math.cos(th);
  const z = b * Math.pow(Math.max(0, s), 2 / n);
  const y = d.D - (d.D - kk) * Math.pow(Math.max(0, c), 2 / n);
  return [z, y];
}

/** 높이에 따른 앞뒤 기울기(선수는 위로 갈수록 앞으로, 트랜섬은 뒤로) */
export function xAt(d: HullDims, u: number, y: number): number {
  const h = y / d.D;
  return u * d.L + smooth(0.86, 1, u) * h * 0.05 * d.L - smooth(0.06, 0, u) * h * 0.016 * d.L;
}

export interface HullGeoOpts {
  /** 'both' 양쪽 현, 'port' 한쪽(z ≤ 0, 단면 모형) */
  side: 'both' | 'port';
  u0?: number;
  u1?: number;
  /** 안쪽으로 줄이기(이중 선체 안벽) */
  inset?: number;
  /** 안쪽 바닥 높이 */
  kin?: number;
  segU?: number;
  segT?: number;
}

/** 선체 껍질(겉면 법선이 바깥) + 트랜섬 막음. uv = (x/L, y/D) */
export function hullGeometry(d: HullDims, o: HullGeoOpts): THREE.BufferGeometry {
  const u0 = o.u0 ?? 0;
  const u1 = o.u1 ?? 1;
  const NU = o.segU ?? 56;
  const M = o.segT ?? 14;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const ringLen = o.side === 'both' ? 2 * M + 1 : M + 1;
  // u 간격: 끝 쪽을 촘촘히
  const us: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const t = i / NU;
    const w = t < 0.5 ? 0.5 * Math.pow(2 * t, 1.25) : 1 - 0.5 * Math.pow(2 * (1 - t), 1.25);
    us.push(u0 + (u1 - u0) * w);
  }
  const ring = (u: number): [number, number, number][] => {
    const pts: [number, number, number][] = [];
    const side: [number, number][] = [];
    for (let j = 0; j <= M; j++) side.push(sectionPoint(d, u, (j / M) * (Math.PI / 2), o.inset ?? 0, o.kin ?? 0));
    // 왼쪽 현(z<0): 갑판 끝 → 바닥 가운데
    for (let j = M; j >= 0; j--) {
      const [z, y] = side[j]!;
      pts.push([xAt(d, u, y), y, -z]);
    }
    if (o.side === 'both') {
      for (let j = 1; j <= M; j++) {
        const [z, y] = side[j]!;
        pts.push([xAt(d, u, y), y, z]);
      }
    }
    return pts;
  };
  for (const u of us) {
    for (const p of ring(u)) {
      pos.push(...p);
      uv.push(p[0] / d.L, p[1] / d.D);
    }
  }
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = a + 1;
      const c = a + ringLen;
      const e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
  }
  // 트랜섬(선미 끝 단면) 막기 — u0 가 0 일 때만
  if (u0 === 0) {
    const r0 = ring(0);
    const ci = pos.length / 3;
    let cy = 0;
    for (const p of r0) cy += p[1];
    cy /= r0.length;
    const cx = xAt(d, 0, cy);
    pos.push(cx, cy, 0);
    uv.push(cx / d.L, cy / d.D);
    const n = r0.length;
    for (let j = 0; j < n - 1; j++) idx.push(ci, j, j + 1);
    if (o.side === 'both') idx.push(ci, n - 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 감은 방향 확인: 가운데 단면의 왼쪽 현 옆면 점의 법선이 -z 여야 한다
  const midRing = Math.floor(NU / 2) * ringLen + Math.floor(M / 2);
  const nz = g.attributes.normal!.getZ(midRing);
  if (nz > 0) {
    const ia = g.index!.array as Uint32Array | Uint16Array;
    for (let k = 0; k < ia.length; k += 3) {
      const t = ia[k + 1]!;
      ia[k + 1] = ia[k + 2]!;
      ia[k + 2] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}

/** 갑판 판(갑판 끝 점들을 이은 띠). side 'port' 면 z = 0 까지 */
export function deckGeometry(d: HullDims, side: 'both' | 'port', segU = 56, y = d.D): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const [z] = sectionPoint(d, u, Math.PI / 2);
    const x = xAt(d, u, d.D);
    pos.push(x, y, -z, x, y, side === 'both' ? z : 0);
    uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < segU; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal!.getY(0) < 0) {
    const ia = g.index!.array as Uint16Array;
    for (let k = 0; k < ia.length; k += 3) {
      const t = ia[k + 1]!;
      ia[k + 1] = ia[k + 2]!;
      ia[k + 2] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}

/** 단면 다각형(한쪽 현 + 가운데 선) — 칸막이·기름 채움용. 점은 [z(≤0), y] */
export function sectionPolygon(d: HullDims, u: number, inset = 0, kin = 0, M = 16): [number, number][] {
  const pts: [number, number][] = [[0, d.D]];
  for (let j = M; j >= 0; j--) {
    const [z, y] = sectionPoint(d, u, (j / M) * (Math.PI / 2), inset, kin);
    pts.push([-z, y]);
  }
  return pts;
}

/** 다각형을 y ≤ top 으로 자른다 */
export function clipBelow(poly: [number, number][], top: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const ain = a[1] <= top;
    const bin = b[1] <= top;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (top - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, top]);
    }
  }
  return out;
}

/** 다각형(z,y) → x 평면의 판(ShapeGeometry), x 위치에 */
export function sectionPlate(poly: [number, number][], x: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ShapeGeometry(sh);
  g.rotateY(-Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

/** 선체 칠 텍스처: 흘수선 아래 붉은 방오 도료, 흰 띠, 위는 짙은 남색 + 철판 이음 줄 */
let hullTexCache: THREE.CanvasTexture | null = null;
export function hullTexture(d: HullDims): THREE.CanvasTexture {
  if (hullTexCache) return hullTexCache;
  const tex = canvasTex(1024, 256, (g) => {
    const W = 1024;
    const H = 256;
    const wl = H * (1 - d.T / d.D); // 캔버스는 위가 v=1
    g.fillStyle = '#1f2b3a';
    g.fillRect(0, 0, W, wl);
    g.fillStyle = '#9a3a25';
    g.fillRect(0, wl, W, H - wl);
    g.fillStyle = '#e8e4da';
    g.fillRect(0, wl - 5, W, 5);
    // 철판 이음(세로 줄, 가로 줄)
    g.globalAlpha = 0.18;
    g.fillStyle = '#000';
    for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 1, H);
    for (let y = 18; y < H; y += 34) g.fillRect(0, y, W, 1);
    g.globalAlpha = 1;
    // 흘수 눈금(선수·선미 쪽)
    g.fillStyle = '#f2efe6';
    for (const x0 of [40, W - 70]) for (let y = wl + 18; y < H - 10; y += 22) g.fillRect(x0, y, 16, 3);
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.userData.keep = true;
  hullTexCache = tex;
  return tex;
}

let deckTexCache: THREE.CanvasTexture | null = null;
function deckTexture(): THREE.CanvasTexture {
  if (deckTexCache) return deckTexCache;
  const t = canvasTex(1024, 64, (g) => {
    g.fillStyle = '#5c6e4e';
    g.fillRect(0, 0, 1024, 64);
    g.globalAlpha = 0.25;
    g.fillStyle = '#000';
    for (let x = 0; x < 1024; x += 16) g.fillRect(x, 0, 1, 64);
    g.globalAlpha = 1;
  });
  t.userData.keep = true;
  deckTexCache = t;
  return t;
}

let winTexCache: THREE.CanvasTexture | null = null;
function windowTexture(): THREE.CanvasTexture {
  if (winTexCache) return winTexCache;
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#eef0f0';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#c9cdd0';
    for (let y = 0; y < 256; y += 42) g.fillRect(0, y + 38, 256, 4);
    g.fillStyle = '#20303f';
    for (let y = 0; y < 256; y += 42) for (let x = 10; x < 256; x += 30) g.fillRect(x, y + 14, 16, 14);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.keep = true;
  winTexCache = t;
  return t;
}

export interface TankerMats {
  hull: THREE.Material;
  hullInner: THREE.Material;
  deck: THREE.Material;
  white: THREE.Material;
  steel: THREE.Material;
  bronze: THREE.Material;
  funnel: THREE.Material;
  pipe: THREE.Material;
}

const matCache = new WeakMap<object, TankerMats>();
/** 배 재질(관 하나에서 같은 것을 함께 쓴다 — key 는 관 ctx) */
export function tankerMats(key: object, d: HullDims): TankerMats {
  const hit = matCache.get(key);
  if (hit) return hit;
  const win = windowTexture();
  const m: TankerMats = {
    hull: new THREE.MeshStandardMaterial({ map: hullTexture(d), roughness: 0.55, metalness: 0.25 }),
    hullInner: new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.75, metalness: 0.2, side: THREE.BackSide }),
    deck: new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.8, metalness: 0.1 }),
    white: new THREE.MeshStandardMaterial({ map: win, roughness: 0.6, metalness: 0.05 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.45, metalness: 0.6 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc9933f, roughness: 0.3, metalness: 0.85 }),
    funnel: new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.3 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0xc9b25a, roughness: 0.5, metalness: 0.4 })
  };
  matCache.set(key, m);
  return m;
}

/** 프로펠러(날개 5장, +x 축으로 돈다). 반지름 r */
export function propeller(r: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.24, r * 0.5, 16), mat);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = -r * 0.25;
  g.add(cap);
  // 날개: 둥근 잎 모양을 비틀어 붙인다
  const sh = new THREE.Shape();
  sh.moveTo(0, -r * 0.16);
  sh.bezierCurveTo(r * 0.35, -r * 0.34, r * 0.95, -r * 0.3, r * 1.0, 0);
  sh.bezierCurveTo(r * 0.95, r * 0.28, r * 0.4, r * 0.3, 0, r * 0.14);
  sh.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(sh, { depth: r * 0.03, bevelEnabled: false, curveSegments: 10 });
  bladeGeo.translate(0, 0, -r * 0.015);
  // 날개 길이 방향 → +y(바퀴살), 날개 폭(시위) → 돌아가는 방향(z)에서 축 쪽으로 조금 비튼 방향
  bladeGeo.rotateZ(Math.PI / 2);
  bladeGeo.rotateY(Math.PI / 2 - 0.6);
  bladeGeo.translate(0, r * 0.15, 0);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(bladeGeo, mat);
    const holder = new THREE.Group();
    holder.rotation.x = (i / 5) * Math.PI * 2;
    holder.add(b);
    g.add(holder);
  }
  mergeStatic(g); // 날개·허브를 재질 하나로(그리기 호출 1)
  return g;
}

export interface TankerOpts {
  L: number;
  half?: boolean;
  /** 낮은 정밀도(작은 모형) */
  lite?: boolean;
  /** 재질 공유 키 */
  key: object;
  /** 갑판 위 선교·굴뚝·배관 */
  topside?: boolean;
}

export interface Tanker {
  group: THREE.Group;
  d: HullDims;
  prop: THREE.Group;
  /** 움직이지 않는 부분(합치기 대상) */
  body: THREE.Group;
  mats: TankerMats;
}

/** 유조선 한 척(원점 = 선미 끝 용골 바닥, +x 가 선수). 반쪽(half)이면 z ≤ 0 만 */
export function buildTanker(o: TankerOpts): Tanker {
  const d = dims(o.L);
  const mats = tankerMats(o.key, d);
  const side = o.half ? 'port' : 'both';
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const segU = o.lite ? 34 : 64;
  const segT = o.lite ? 9 : 16;
  const hull = new THREE.Mesh(hullGeometry(d, { side, segU, segT }), mats.hull);
  body.add(hull);
  if (o.half) {
    const inner = new THREE.Mesh(hull.geometry, mats.hullInner);
    body.add(inner);
  }
  const deck = new THREE.Mesh(deckGeometry(d, side, segU), mats.deck);
  body.add(deck);
  // 구상 선수(공 모양 앞부리)
  const bulbGeo = new THREE.SphereGeometry(1, o.lite ? 14 : 24, o.lite ? 10 : 16, 0, o.half ? Math.PI : Math.PI * 2);
  const bulb = new THREE.Mesh(bulbGeo, mats.hull);
  bulb.scale.set(d.L * 0.05, d.D * 0.2, d.B * 0.12);
  bulb.position.set(d.L * 0.995, d.D * 0.26, 0);
  if (o.half) bulb.rotation.x = Math.PI; // phi 0~π 는 +z 쪽 반구 → x 축으로 뒤집어 -z 쪽으로
  body.add(bulb);
  // 선미 축 덮개(선체에서 프로펠러로 이어지는 원뿔)
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(d.D * 0.07, d.D * 0.15, d.L * 0.1, 16, 1, false, o.half ? Math.PI / 2 : 0, o.half ? Math.PI : Math.PI * 2), mats.hull);
  boss.rotation.z = Math.PI / 2;
  boss.position.set(d.L * 0.09, d.D * 0.24, 0);
  body.add(boss);
  // 프로펠러·키
  const prop = propeller(d.D * 0.19, mats.bronze);
  prop.position.set(d.L * 0.032, d.D * 0.24, 0);
  group.add(prop);
  const rudderSh = new THREE.Shape();
  rudderSh.moveTo(0, 0);
  rudderSh.lineTo(d.L * 0.028, 0);
  rudderSh.quadraticCurveTo(d.L * 0.032, d.D * 0.25, d.L * 0.026, d.D * 0.47);
  rudderSh.lineTo(0, d.D * 0.47);
  rudderSh.closePath();
  const rudder = new THREE.Mesh(new THREE.ExtrudeGeometry(rudderSh, { depth: d.B * 0.02, bevelEnabled: false }), mats.hull);
  rudder.position.set(-d.L * 0.012, d.D * 0.04, -d.B * 0.01);
  body.add(rudder);
  if (o.topside !== false) topside(body, d, mats, !!o.half, !!o.lite);
  return { group, d, prop, body, mats };
}

function topside(body: THREE.Group, d: HullDims, m: TankerMats, half: boolean, lite: boolean): void {
  const zc = (w: number): number => (half ? -w / 4 : 0);
  const wf = (w: number): number => (half ? w / 2 : w);
  // 선교(거주 구역): 기관실 위, 여러 층
  const aw = d.B * 0.86;
  const al = d.L * 0.06;
  const ah = d.D * 0.62;
  const acc = new THREE.Mesh(new THREE.BoxGeometry(al, ah, wf(aw)), m.white);
  scaleUV(acc.geometry, al / (d.D * 0.12), ah / (d.D * 0.12), wf(aw) / (d.D * 0.12));
  acc.position.set(d.L * 0.075, d.D + ah / 2, zc(aw));
  body.add(acc);
  // 조종실(선교 맨 위, 양옆 날개)
  const bw = d.B * 1.0;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(al * 0.55, d.D * 0.1, wf(bw)), m.white);
  bridge.position.set(d.L * 0.09, d.D + ah + d.D * 0.05, zc(bw));
  body.add(bridge);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(al * 0.62, d.D * 0.015, wf(bw) + 0.002), m.funnel);
  roof.position.set(d.L * 0.09, d.D + ah + d.D * 0.108, zc(bw));
  body.add(roof);
  // 굴뚝(로고 없음 — 위쪽만 검은 띠)
  const fw = d.B * 0.22;
  const fun = new THREE.Mesh(new THREE.BoxGeometry(al * 0.5, d.D * 0.42, wf(fw)), m.white);
  fun.position.set(d.L * 0.035, d.D + ah * 0.55 + d.D * 0.21, zc(fw));
  body.add(fun);
  const funTop = new THREE.Mesh(new THREE.BoxGeometry(al * 0.52, d.D * 0.1, wf(fw) + 0.002), m.funnel);
  funTop.position.set(d.L * 0.035, d.D + ah * 0.55 + d.D * 0.47, zc(fw));
  body.add(funTop);
  // 갑판 배관(길게 세 줄) + 가운데 연결관(매니폴드) + 통로
  const pr = d.D * 0.025;
  const x0 = d.L * 0.16;
  const x1 = d.L * 0.84;
  const pipeGeo = new THREE.CylinderGeometry(pr, pr, x1 - x0, lite ? 6 : 10);
  pipeGeo.rotateZ(Math.PI / 2);
  const zs = half ? [-d.B * 0.08, -d.B * 0.16, -d.B * 0.24] : [-d.B * 0.16, -d.B * 0.08, d.B * 0.08, d.B * 0.16];
  for (const z of zs) {
    const p = new THREE.Mesh(pipeGeo, m.pipe);
    p.position.set((x0 + x1) / 2, d.D + pr * 2.2, z);
    body.add(p);
  }
  // 매니폴드(배 가운데에서 옆으로 나가는 관)
  for (let k = -2; k <= 2; k++) {
    const len = half ? d.B * 0.4 : d.B * 0.8;
    const mp = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.8, pr * 0.8, len, 8), m.pipe);
    mp.rotation.x = Math.PI / 2;
    mp.position.set(d.L * 0.5 + k * pr * 4, d.D + pr * 4.6, half ? -len / 2 : 0);
    body.add(mp);
  }
  // 통로(가운데 위 좁은 다리)
  const cw = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, pr * 0.6, d.B * 0.035), m.steel);
  cw.position.set((x0 + x1) / 2, d.D + pr * 7, half ? -d.B * 0.02 : 0);
  body.add(cw);
  if (!lite) {
    for (let x = x0 + 0.02 * d.L; x < x1; x += 0.04 * d.L) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(pr * 0.5, pr * 7, pr * 0.5), m.steel);
      post.position.set(x, d.D + pr * 3.5, half ? -d.B * 0.02 : 0);
      body.add(post);
    }
  }
  // 앞갑판(선수루) 계류 장치: 작은 원통 둘
  for (const s of half ? [-1] : [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(d.D * 0.04, d.D * 0.04, d.B * 0.12, 12), m.steel);
    w.rotation.x = Math.PI / 2;
    w.position.set(d.L * 0.93, d.D + d.D * 0.05, s * d.B * 0.14);
    body.add(w);
  }
}

/** 상자 uv 를 면 크기에 맞게 반복(창문 텍스처) */
function scaleUV(g: THREE.BufferGeometry, sx: number, sy: number, sz: number): void {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z (면마다 4점)
  const fs: [number, number][] = [
    [sz, sy],
    [sz, sy],
    [sx, sz],
    [sx, sz],
    [sx, sy],
    [sx, sy]
  ];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * fs[f]![0], uv.getY(f * 4 + k) * fs[f]![1]);
}

/** 단면 u 에서 높이 y(용골 기준)의 반폭. 바닥보다 낮으면 -1 */
export function halfBreadthAt(d: HullDims, u: number, y: number): number {
  const { hb, n, k } = sec(u);
  const kk = k * d.D;
  if (y < kk) return -1;
  if (y >= d.D) return hb * (d.B / 2);
  const c = Math.pow((d.D - y) / (d.D - kk), n / 2);
  const th = Math.acos(Math.min(1, Math.max(0, c)));
  return hb * (d.B / 2) * Math.pow(Math.sin(th), 2 / n);
}

/**
 * 물에 뜬 배 둘레의 물(반투명): 수면(배 둘레를 뺀 판) + 앞 단면(배 옆모습을 뺀 판) + 뒤·양 끝 벽.
 * 배 지역 좌표(선미 용골 = 원점)를 물 좌표로: 배 원점이 (sx, sy) 에 있고 앞뒤로 trim(rad, +면 선수가 내려감) 기울었다.
 * 물 좌표: x 앞뒤, y 위(0 = 물 통 바닥), z ≤ 0(앞 단면이 z = 0). half=false 면 배 양쪽 모두 물(앞 단면 없음, 수면만 양쪽).
 */
export function waterGeometry(
  d: HullDims,
  box: { x0: number; x1: number; z0: number; z1?: number; wl: number },
  ship: { sx: number; sy: number; trim: number },
  half: boolean
): THREE.BufferGeometry {
  const ct = Math.cos(ship.trim);
  const st = Math.sin(ship.trim);
  // 배 지역 (lx, ly) → 물 좌표 (x, y): 선미 원점 기준 회전(선수가 내려가면 +trim)
  const toW = (lx: number, ly: number): [number, number] => [ship.sx + lx * ct + ly * st, ship.sy - lx * st + ly * ct];
  // 수면과 배가 만나는 선: 단면마다 지역 y 를 찾는다(작은 각 근사)
  const N = 40;
  const wlPts: [number, number][] = []; // (x, -half breadth)
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const lx0 = u * d.L;
    // 물 높이 wl 에서의 지역 y: sy - lx*st + ly*ct = wl
    const ly = (box.wl - ship.sy + lx0 * st) / ct;
    const b = halfBreadthAt(d, u, ly);
    if (b < 0) continue;
    const [x] = toW(xAt(d, u, Math.max(0, ly)), ly);
    wlPts.push([x, -b]);
  }
  const pos: number[] = [];
  const idx: number[] = [];
  const addPoly = (pts: THREE.Vector2[], to3: (p: THREE.Vector2) => [number, number, number]): void => {
    if (pts.length < 3) return;
    const tri = THREE.ShapeUtils.triangulateShape(pts, []);
    const base = pos.length / 3;
    for (const p of pts) pos.push(...to3(p));
    for (const t of tri) idx.push(base + t[0]!, base + t[1]!, base + t[2]!);
  };
  const zBack = box.z0;
  const zFront = box.z1 ?? 0;
  // 수면(뒤쪽 반)
  {
    const pts: THREE.Vector2[] = [new THREE.Vector2(box.x0, 0)];
    if (wlPts.length > 1) {
      pts.push(new THREE.Vector2(wlPts[0]![0], 0));
      for (const [x, z] of wlPts) pts.push(new THREE.Vector2(x, z));
      pts.push(new THREE.Vector2(wlPts[wlPts.length - 1]![0], 0));
    }
    pts.push(new THREE.Vector2(box.x1, 0), new THREE.Vector2(box.x1, zBack), new THREE.Vector2(box.x0, zBack));
    addPoly(pts, (p) => [p.x, box.wl, p.y]);
    if (!half) {
      // 앞쪽 반(대칭)
      const q: THREE.Vector2[] = [new THREE.Vector2(box.x0, 0)];
      if (wlPts.length > 1) {
        q.push(new THREE.Vector2(wlPts[0]![0], 0));
        for (const [x, z] of wlPts) q.push(new THREE.Vector2(x, -z));
        q.push(new THREE.Vector2(wlPts[wlPts.length - 1]![0], 0));
      }
      q.push(new THREE.Vector2(box.x1, 0), new THREE.Vector2(box.x1, zFront), new THREE.Vector2(box.x0, zFront));
      addPoly(q, (p) => [p.x, box.wl, p.y]);
    }
  }
  // 앞 단면(z = 0): 물 통 단면에서 배 옆모습(가운데 선)을 뺀다
  if (half) {
    const prof: [number, number][] = [];
    // 배 가운데 선 옆모습: 트랜섬 위 → 용골 → 선수 아래 → 선수 위 (물 높이 아래 부분만 쓰려고 전체를 만든 뒤 자른다)
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ky = sec(u).k * d.D;
      prof.push(toW(xAt(d, u, ky), ky));
    }
    const top = d.D * 1.02;
    prof.push(toW(xAt(d, 1, top), top));
    prof.push(toW(xAt(d, 0, top), top));
    // 물 통 단면 사각형에서 배 모양을 뺀 것 = 바깥 다각형 + 구멍. 배가 수면 위로 나와 있으면 구멍이 수면을 넘으므로 잘라 낸다
    const outer = [new THREE.Vector2(box.x0, 0), new THREE.Vector2(box.x1, 0), new THREE.Vector2(box.x1, box.wl), new THREE.Vector2(box.x0, box.wl)];
    const clipped = clipPolyY(prof, box.wl);
    if (clipped.length >= 3) {
      // 구멍이 위 변에 닿으면 바깥선과 합친 하나의 다각형으로 만든다
      const pts = mergeNotch(outer, clipped, box.wl);
      addPoly(pts, (p) => [p.x, p.y, zFront]);
    } else addPoly(outer, (p) => [p.x, p.y, zFront]);
  }
  // 뒤 벽과 양 끝 벽
  const quad = (a: number[], b: number[], c: number[], e: number[]): void => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...e);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad([box.x0, 0, zBack], [box.x1, 0, zBack], [box.x1, box.wl, zBack], [box.x0, box.wl, zBack]);
  quad([box.x0, 0, zFront], [box.x0, 0, zBack], [box.x0, box.wl, zBack], [box.x0, box.wl, zFront]);
  quad([box.x1, 0, zBack], [box.x1, 0, zFront], [box.x1, box.wl, zFront], [box.x1, box.wl, zBack]);
  if (!half) quad([box.x0, 0, zFront], [box.x1, 0, zFront], [box.x1, box.wl, zFront], [box.x0, box.wl, zFront]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 닫힌 다각형을 y ≤ top 으로 자른다(Sutherland–Hodgman) */
function clipPolyY(poly: [number, number][], top: number): [number, number][] {
  return clipBelow(poly.map(([x, y]) => [x, y]), top);
}

/** 바깥 사각형(아래 왼 → 아래 오 → 위 오 → 위 왼)의 위 변에 닿은 구멍을 파낸 다각형 */
function mergeNotch(outer: THREE.Vector2[], hole: [number, number][], top: number): THREE.Vector2[] {
  // 구멍에서 top 위에 놓인 점(잘린 변) 둘을 찾아 그 사이를 위 변 대신 구멍 둘레로 돈다
  const onTop = hole.map((p, i) => ({ p, i })).filter((o) => Math.abs(o.p[1] - top) < 1e-6);
  if (onTop.length < 2) {
    // 배가 완전히 잠겼다: 구멍을 떼어 내지 않고 바깥만(드문 경우)
    return outer;
  }
  // 오른쪽(x 큰) 점부터 구멍을 따라 왼쪽 점까지 — 수면 아래쪽 경로로
  onTop.sort((a, b) => b.p[0] - a.p[0]);
  const right = onTop[0]!.i;
  const left = onTop[onTop.length - 1]!.i;
  const n = hole.length;
  // 두 방향 중 수면 아래로 가는 길(점들이 top 보다 낮은 쪽)
  const walk = (dir: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let k = right; ; k = (k + dir + n) % n) {
      out.push(hole[k]!);
      if (k === left) break;
      if (out.length > n + 1) break;
    }
    return out;
  };
  const a = walk(1);
  const b = walk(-1);
  const below = (w: [number, number][]): number => w.reduce((s, p) => s + (top - p[1]), 0);
  const path = below(a) >= below(b) ? a : b;
  const pts: THREE.Vector2[] = [outer[0]!, outer[1]!, outer[2]!];
  for (const [x, y] of path) pts.push(new THREE.Vector2(x, y));
  pts.push(outer[3]!);
  return pts;
}
