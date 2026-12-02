// 070 무한궤도 — 톱니바퀴가 핀을 밀어 판 띠를 돌린다. 곧게 갈 때 땅에 닿은 판은 멈춰 있고 위쪽 판은 차의 두 배 빠르기로 가며,
// 닿는 넓이가 넓으면 무른 땅에 덜 빠진다. 좌우 띠의 빠르기를 달리해 돌 때는 판이 땅에서 옆으로 미끄러진다.
// 설계표 docs/modern100-sheets/070.md · 식은 kit/k070.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 차의 앞 +x, 위 +y, 오른쪽 +z. 궤도 하나(trackSet)의 로컬은 바퀴 중심이 원점이고 z 0 이 띠의 가운데.
// 크기: 판 띠와 핀을 크게 그렸고(판 30개) 0·2단계 차는 0.6배 그룹이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tint, type V2 } from '../../models/parts/geom';
import { sprocketOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k070';

const PI = Math.PI;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const GREEN = 0x2fae5a;
const DBLUE = 0x1749a5;
const DORANGE = 0xad4b00;
const GRAY_PLATE = 0x59656f;
const BUSH = 0.028;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

// ───────────── 납작한 화살표(카메라에서 세모로 보임) ─────────────
const HEADL = 0.09;
interface Flat {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  plane: 'xz' | 'xy';
}
function makeFlat(color: number, name: string, plane: 'xz' | 'xy'): Flat {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = plane === 'xz' ? new THREE.BoxGeometry(1, 0.002, 0.03) : new THREE.BoxGeometry(1, 0.03, 0.002);
  sg.translate(0.5, 0, 0);
  const hg = extrude(shapeFrom([[HEADL, 0], [0, -0.045], [0, 0.045]]), 0.002, 0, 1);
  if (plane === 'xz') hg.rotateX(-PI / 2);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  grp.visible = false;
  return { grp, shaft, head, plane };
}
function setFlat(a: Flat, len: number, on: boolean): void {
  const vis = on && len > 0.05;
  a.grp.visible = vis;
  if (!vis) return;
  const hl = Math.min(HEADL, len * 0.55);
  a.head.scale.set(hl / HEADL, a.plane === 'xz' ? 1 : hl / HEADL, a.plane === 'xz' ? hl / HEADL : 1);
  a.head.position.x = len - hl;
  a.shaft.scale.x = Math.max(1e-4, len - hl);
}
/** 위치와 방향(xz 면이면 (dx, dz), xy 면이면 (dx, dy))을 정한다 */
function aimFlat(a: Flat, x: number, y: number, z: number, d1: number, d2: number): void {
  a.grp.position.set(x, y, z);
  if (a.plane === 'xz') a.grp.rotation.y = Math.atan2(-d2, d1);
  else a.grp.rotation.z = Math.atan2(d2, d1);
}

// ───────────── 궤도 부품의 모양 ─────────────
/** 이음판: 핀 구멍 둘(0,0)·(p,0)을 잇는 둥근 막대에 판 쪽으로 향한 발. 두께 0.018 */
function linkShape(): THREE.Shape {
  const w = 0.035;
  const s = new THREE.Shape();
  s.moveTo(0, w);
  s.lineTo(K.P, w);
  s.absarc(K.P, 0, w, PI / 2, -PI / 2, true);
  s.lineTo(0.135, -w);
  s.lineTo(0.135, -0.09);
  s.lineTo(0.045, -0.09);
  s.lineTo(0.045, -w);
  s.lineTo(0, -w);
  s.absarc(0, 0, w, -PI / 2, (-3 * PI) / 2, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.015), circlePath(K.P, 0, 0.015));
  return s;
}
/** 이음판 한 쌍(양쪽 z, 가운데 |z| = zc) */
function linkPair(zc: number): THREE.BufferGeometry {
  const a = extrude(linkShape(), 0.018, 0, 12);
  a.translate(0, 0, zc);
  const b = extrude(linkShape(), 0.018, 0, 12);
  b.translate(0, 0, -zc);
  return merge([a, b]);
}
function sprocketGeo(): THREE.BufferGeometry {
  const disc = extrude(shapeFrom(sprocketOutline(K.NS, K.P, BUSH, 0)), 0.1, 0, 1);
  const hub = cylGeo('z', 0.12, -0.125, 0.125, 0, 0, 36);
  const marks = [cylGeo('z', 0.025, 0.05, 0.054, 0.22, 0, 16), cylGeo('z', 0.025, -0.054, -0.05, 0.22, 0, 16)];
  return merge([tint(disc, 0xe6a52e), tint(hub, 0xe6a52e), ...marks.map((m) => tint(m, 0x5a3410))]);
}
function idlerGeo(): THREE.BufferGeometry {
  const rimP: V2[] = [[0.24, -0.116], [0.3, -0.116], [0.3, -0.055], [0.312, -0.055], [0.312, 0.055], [0.3, 0.055], [0.3, 0.116], [0.24, 0.116], [0.24, -0.116]];
  const rim = lathe(rimP, 56);
  rim.rotateX(PI / 2);
  const hubP: V2[] = [[0, -0.125], [0.06, -0.125], [0.06, 0.125], [0, 0.125]];
  const hub = lathe(hubP, 24);
  hub.rotateX(PI / 2);
  const col = 0x6ea7a0;
  const parts: THREE.BufferGeometry[] = [tint(rim, col), tint(hub, col)];
  for (let i = 0; i < 5; i++) {
    const sp = boxGeo(0.055, 0.245, -0.025, 0.025, -0.05, 0.05);
    sp.rotateZ((i * 2 * PI) / 5);
    parts.push(tint(sp, col));
  }
  return merge(parts);
}
/** 받침 바퀴: 가운데 몸통과 양쪽 테. 바깥 끝 면의 작은 표시로 도는 것이 보인다 */
function rollerGeo(rFl: number, rBody: number): THREE.BufferGeometry {
  const prof: V2[] = [[0, -0.116], [rFl, -0.116], [rFl, -0.068], [rBody, -0.068], [rBody, 0.068], [rFl, 0.068], [rFl, 0.116], [0, 0.116]];
  const lg = lathe(prof, 36);
  lg.rotateX(PI / 2);
  const parts: THREE.BufferGeometry[] = [tint(lg, 0x9b7bb5)];
  parts.push(tint(boxGeo(rFl * 0.4, rFl * 0.9, -0.007, 0.007, 0.116, 0.119), 0xf1ece0));
  parts.push(tint(boxGeo(rFl * 0.4, rFl * 0.9, -0.007, 0.007, -0.119, -0.116), 0xf1ece0));
  return merge(parts);
}
/** 궤도 틀 한 장: z 가 sign·(0.130~0.160). 판 + 둥근 판 + 위쪽 바퀴를 잡는 발(끝면이 겹치지 않게 아주 조금씩 안쪽으로) */
function frameGeo(sign: number): THREE.BufferGeometry {
  const z0 = sign > 0 ? 0.13 : -0.16;
  const z1 = sign > 0 ? 0.16 : -0.13;
  const st = extrude(stadiumShape(-0.81, 0, 0.81, 0, 0.08), 0.029, 0, 24);
  st.translate(0, 0, (z0 + z1) / 2);
  return merge([boxGeo(-0.62, 0.62, -0.26, 0.1, z0, z1), st, boxGeo(-0.04, 0.04, 0.1, 0.28, z0 + 0.001, z1 - 0.001)]);
}
const LOW_X = [-0.42, -0.21, 0, 0.21, 0.42];
const LOW_Y = -K.R + 0.125;
const UP_Y = K.R - 0.105;

// ───────────── 위쪽 차체와 팔 ─────────────
function upperGeo(): THREE.BufferGeometry {
  const Y = 0xe3b23c;
  const G = 0x566570;
  const S = 0x7c8d98;
  const W = 0x8fc9ee;
  return merge([
    tint(cylGeo('y', 0.3, 0.72, 1.0, 0, 0, 40), S),
    tint(boxGeo(-0.8, 0.42, 1.0, 1.42, -0.5, 0.5), Y),
    tint(boxGeo(-0.98, -0.8, 1.0, 1.4, -0.46, 0.46), G),
    tint(boxGeo(0, 0.4, 1.42, 1.9, -0.48, -0.1), Y),
    tint(boxGeo(0.4, 0.404, 1.54, 1.82, -0.44, -0.14), W),
    tint(boxGeo(0.04, 0.36, 1.54, 1.82, -0.484, -0.48), W)
  ]);
}
function armGeo(): THREE.BufferGeometry {
  const Y = 0xd9a62f;
  const G = 0x566570;
  const PN = 0xc7d1d8;
  const boom = extrude(stadiumShape(0.48, 1.2, 1.05, 2.05, 0.035), 0.12, 0, 16);
  boom.translate(0, 0, 0.02);
  const f1 = extrude(stadiumShape(1.05, 2.05, 1.42, 1.35, 0.0275), 0.03, 0, 16);
  f1.translate(0, 0, -0.055);
  const f2 = extrude(stadiumShape(1.05, 2.05, 1.42, 1.35, 0.0275), 0.03, 0, 16);
  f2.translate(0, 0, 0.095);
  const bucket = extrude(shapeFrom([[1.35, 1.32], [1.5, 1.28], [1.46, 1.05], [1.18, 1.05], [1.15, 1.17]]), 0.32, 0, 1);
  bucket.translate(0, 0, 0.02);
  return merge([
    tint(boxGeo(0.42, 0.56, 1.04, 1.28, -0.08, -0.04), Y),
    tint(boxGeo(0.42, 0.56, 1.04, 1.28, 0.08, 0.12), Y),
    tint(boom, Y),
    tint(f1, Y),
    tint(f2, Y),
    tint(bucket, G),
    tint(cylGeo('z', 0.05, -0.04, 0.08, 1.42, 1.35, 24), G),
    tint(cylGeo('z', 0.025, -0.085, 0.125, 0.48, 1.2, 16), PN),
    tint(cylGeo('z', 0.025, -0.085, 0.125, 1.05, 2.05, 16), PN),
    tint(cylGeo('z', 0.025, -0.085, 0.125, 1.42, 1.35, 16), PN)
  ]);
}
/** 가운데 몸통(carBase): 두 틀의 안쪽 면(|z| 0.46)에 가로대로 닿는다. sideOnly 이면 오른쪽(+z)만 잇는다 */
function carBaseGeo(sideOnly: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [boxGeo(-0.6, 0.6, 0.36, 0.72, -0.26, 0.26)];
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 0.28 : -0.48;
    const x1 = sx > 0 ? 0.48 : -0.28;
    parts.push(boxGeo(x0, x1, 0.4, 0.56, 0.26, 0.46));
    if (!sideOnly) parts.push(boxGeo(x0, x1, 0.4, 0.56, -0.46, -0.26));
  }
  return merge(parts);
}

// ───────────── 3단계 모양 ─────────────
function stadiumPath(x0: number, x1: number, cy: number, r: number): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(x0, cy - r);
  p.lineTo(x1, cy - r);
  p.absarc(x1, cy, r, -PI / 2, PI / 2, false);
  p.lineTo(x0, cy + r);
  p.absarc(x0, cy, r, PI / 2, (3 * PI) / 2, false);
  p.closePath();
  return p;
}
/** 띠 하나(z 폭 1 짜리 단위 모양, z −0.5~0.5): 고리 + 0.10 간격의 얇은 판 무늬 + 안쪽 바퀴. 가장 아래가 y 0 */
function bandUnitGeo(): THREE.BufferGeometry {
  const ro = 0.23;
  const ring = new THREE.Shape();
  ring.moveTo(-0.6, 0.24 - ro);
  ring.lineTo(0.6, 0.24 - ro);
  ring.absarc(0.6, 0.24, ro, -PI / 2, PI / 2, false);
  ring.lineTo(-0.6, 0.24 + ro);
  ring.absarc(-0.6, 0.24, ro, PI / 2, (3 * PI) / 2, false);
  ring.closePath();
  ring.holes.push(stadiumPath(-0.6, 0.6, 0.24, 0.19));
  const parts: THREE.BufferGeometry[] = [tint(extrude(ring, 1, 0, 32), BLUE)];
  // 판 무늬: 바깥 둘레(반지름 0.24 기준)를 0.10 간격으로 나눈 위치마다 높이 0.01 의 얇은 판
  const per = 2 * 1.2 + 2 * PI * 0.24;
  const n = Math.round(per / 0.1);
  for (let i = 0; i < n; i++) {
    let d = (i + 0.5) * (per / n);
    let px: number;
    let py: number;
    let nx: number;
    let ny: number;
    if (d < 1.2) {
      px = -0.6 + d;
      py = 0.24 - ro;
      nx = 0;
      ny = -1;
    } else if ((d -= 1.2) < PI * 0.24) {
      const a = -PI / 2 + d / 0.24;
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = 0.6 + ro * nx;
      py = 0.24 + ro * ny;
    } else if ((d -= PI * 0.24) < 1.2) {
      px = 0.6 - d;
      py = 0.24 + ro;
      nx = 0;
      ny = 1;
    } else {
      d -= 1.2;
      const a = PI / 2 + d / 0.24;
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = -0.6 + ro * nx;
      py = 0.24 + ro * ny;
    }
    const rib = boxGeo(-0.006, 0.006, -0.001, 0.0105, -0.5, 0.5);
    rib.rotateZ(Math.atan2(-nx, ny));
    rib.translate(px, py, 0);
    parts.push(tint(rib, 0x1f5fb0));
  }
  for (const sx of [-1, 1]) parts.push(tint(cylGeo('z', 0.188, -0.5, 0.5, sx * 0.6, 0.24, 28), 0x7b8c99));
  return merge(parts);
}

// ───────────── 흙 한 덩어리: 윗점만 위아래로 바뀌는 긴 조각(z 0~1 단위 모양) ─────────────
const NC = 120;
const SOIL_TOP = 0xb7926c;
const SOIL_CUT = 0xa9825c;
const SOIL_Y0 = 0.24;
interface Soil {
  geo: THREE.BufferGeometry;
  pos: THREE.BufferAttribute;
  nor: THREE.BufferAttribute;
  xs: Float64Array;
  ys: Float64Array;
}
function makeSoil(x0: number, x1: number): Soil {
  const nv = 6 * (NC + 1) + 8 + 4;
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const col = new Float32Array(nv * 3);
  const xs = new Float64Array(NC + 1);
  const ys = new Float64Array(NC + 1).fill(K.YS);
  const idx: number[] = [];
  const cTop = new THREE.Color(SOIL_TOP);
  const cCut = new THREE.Color(SOIL_CUT);
  const setV = (i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color): void => {
    pos.set([x, y, z], i * 3);
    nor.set([nx, ny, nz], i * 3);
    col.set([c.r, c.g, c.b], i * 3);
  };
  const F = 2 * (NC + 1);
  const B = 4 * (NC + 1);
  for (let i = 0; i <= NC; i++) {
    const x = x0 + ((x1 - x0) * i) / NC;
    xs[i] = x;
    setV(2 * i, x, K.YS, 0, 0, 1, 0, cTop);
    setV(2 * i + 1, x, K.YS, 1, 0, 1, 0, cTop);
    setV(F + 2 * i, x, K.YS, 1, 0, 0, 1, cCut);
    setV(F + 2 * i + 1, x, SOIL_Y0, 1, 0, 0, 1, cCut);
    setV(B + 2 * i, x, K.YS, 0, 0, 0, -1, cCut);
    setV(B + 2 * i + 1, x, SOIL_Y0, 0, 0, 0, -1, cCut);
  }
  for (let i = 0; i < NC; i++) {
    const a = 2 * i;
    const b = a + 1;
    const c = 2 * (i + 1) + 1;
    const d = 2 * (i + 1);
    idx.push(a, b, c, a, c, d);
    idx.push(F + a, F + b, F + c, F + a, F + c, F + d);
    idx.push(B + a, B + c, B + b, B + a, B + d, B + c);
  }
  const E = 6 * (NC + 1);
  setV(E, x0, K.YS, 0, -1, 0, 0, cCut);
  setV(E + 1, x0, K.YS, 1, -1, 0, 0, cCut);
  setV(E + 2, x0, SOIL_Y0, 1, -1, 0, 0, cCut);
  setV(E + 3, x0, SOIL_Y0, 0, -1, 0, 0, cCut);
  setV(E + 4, x1, K.YS, 0, 1, 0, 0, cCut);
  setV(E + 5, x1, K.YS, 1, 1, 0, 0, cCut);
  setV(E + 6, x1, SOIL_Y0, 1, 1, 0, 0, cCut);
  setV(E + 7, x1, SOIL_Y0, 0, 1, 0, 0, cCut);
  idx.push(E, E + 2, E + 1, E, E + 3, E + 2, E + 4, E + 5, E + 6, E + 4, E + 6, E + 7);
  const Bt = E + 8;
  setV(Bt, x0, SOIL_Y0, 0, 0, -1, 0, cCut);
  setV(Bt + 1, x1, SOIL_Y0, 0, 0, -1, 0, cCut);
  setV(Bt + 2, x1, SOIL_Y0, 1, 0, -1, 0, cCut);
  setV(Bt + 3, x0, SOIL_Y0, 1, 0, -1, 0, cCut);
  idx.push(Bt, Bt + 1, Bt + 2, Bt, Bt + 2, Bt + 3);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  const na = new THREE.BufferAttribute(nor, 3);
  pa.setUsage(THREE.DynamicDrawUsage);
  na.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', na);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(v3((x0 + x1) / 2, 0.4, 0.5), Math.hypot((x1 - x0) / 2, 0.3, 0.6));
  geo.boundingBox = new THREE.Box3(v3(x0, SOIL_Y0, 0), v3(x1, K.YS, 1));
  return { geo, pos: pa, nor: na, xs, ys };
}
/** 눌린 깊이 함수 dent(x)로 윗점의 높이와 법선을 다시 쓴다 */
function setSoilDent(s: Soil, dent: (x: number) => number): void {
  const F = 2 * (NC + 1);
  const B = 4 * (NC + 1);
  for (let i = 0; i <= NC; i++) {
    const y = K.YS - dent(s.xs[i]!);
    s.ys[i] = y;
    s.pos.setY(2 * i, y);
    s.pos.setY(2 * i + 1, y);
    s.pos.setY(F + 2 * i, y);
    s.pos.setY(B + 2 * i, y);
  }
  for (let i = 0; i <= NC; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(NC, i + 1);
    const dydx = (s.ys[i1]! - s.ys[i0]!) / (s.xs[i1]! - s.xs[i0]!);
    const l = Math.hypot(dydx, 1);
    s.nor.setXYZ(2 * i, -dydx / l, 1 / l, 0);
    s.nor.setXYZ(2 * i + 1, -dydx / l, 1 / l, 0);
  }
  s.pos.needsUpdate = true;
  s.nor.needsUpdate = true;
}

// ───────────── 궤도 하나(trackSet) ─────────────
interface Rig {
  g: THREE.Group;
  sol: K.Track;
  plates: THREE.InstancedMesh;
  /** 바깥쪽 틀(1단계에서는 숨긴다) */
  frameOut: THREE.Mesh;
  set(s: number): void;
  /** 판의 폭 배율(조작): 판의 z 두께 ±0.24 에 곱한다. 이음판·핀·틀은 그대로 */
  setWidth(k: number): void;
  paintPlates(mode: number): void;
  plateMid(id: number, out: number[]): void;
}
const TMP_M = new THREE.Matrix4();
const TMP_P = new THREE.Vector3();
const TMP_Q = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
const SCW = new THREE.Vector3(1, 1, 1);
/** 판 폭 배율의 위쪽 끝: 윗몸통 돌림대(반지름 0.3)와 판의 안쪽 면(z 0.62 − 0.24k)이 닿지 않게 반 너비를 0.318 까지만 */
const PLATE_HALF = 0.24;
const PLATE_HALF_MAX = 0.318;
const COL_GRAY = new THREE.Color(GRAY_PLATE);
const COL_BLUE = new THREE.Color(BLUE);
const COL_ORANGE = new THREE.Color(ORANGE);

export default function buildD070(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.2));
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  // 단계마다 켜고 끄는 것(모두 g 의 바로 아래에 둔다)
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const put = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    g.add(o);
    byStage.push({ o, st });
    return o;
  };

  // ───────────── 재질과 공용 모양 ─────────────
  const matVC = (rough: number, metal = 0): THREE.MeshStandardMaterial => {
    const m = plastic(0xffffff, { grain: false, roughness: rough, metalness: metal });
    m.vertexColors = true;
    return m;
  };
  const matPlate = plastic(0xffffff, { grain: false, roughness: 0.55, metalness: 0.25 });
  const matLink = plastic(0x83919c, { grain: false, roughness: 0.5, metalness: 0.3 });
  const matPin = paint(0xc7d1d8, { roughness: 0.3, metalness: 0.7 });
  const matSprocket = matVC(0.45, 0.1);
  const matIdler = matVC(0.5);
  const matRoller = matVC(0.5);
  const matFrame = plastic(0x3d8b66, { grain: false, roughness: 0.5 });
  const matAxle = steel();
  const matMotorL = paint(BLUE, { roughness: 0.4 });
  const matMotorR = paint(ORANGE, { roughness: 0.4 });
  const matBase = paint(0x657785, { roughness: 0.5 });
  const matUpper = paint(0xffffff, { roughness: 0.45 });
  matUpper.vertexColors = true;
  const geoPlate = boxGeo(0.008, 0.172, -0.12, -0.09, -0.24, 0.24);
  const geoLinkE = linkPair(0.079);
  const geoLinkO = linkPair(0.101);
  const geoPin = merge([cylGeo('z', 0.014, -0.116, 0.116, 0, 0, 12), cylGeo('z', BUSH, -0.068, 0.068, 0, 0, 20)]);
  const geoSprocket = sprocketGeo();
  const geoIdler = idlerGeo();
  const geoRollerLow = rollerGeo(0.09, 0.055);
  const geoRollerUp = rollerGeo(0.07, 0.045);
  const geoAxles = (() => {
    const p: THREE.BufferGeometry[] = [cylGeo('z', 0.035, -0.166, 0.166, -0.81, 0, 20), cylGeo('z', 0.03, -0.166, 0.166, 0, UP_Y, 16)];
    for (const x of LOW_X) p.push(cylGeo('z', 0.03, -0.166, 0.166, x, LOW_Y, 16));
    return merge(p);
  })();
  const geoIdlerAxle = cylGeo('z', 0.035, -0.166, 0.166, 0, 0, 20);
  const geoFrame = [frameGeo(1), frameGeo(-1)];

  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.name = name;
    im.frustumCulled = false;
    im.castShadow = true;
    im.receiveShadow = true;
    return im;
  };

  /** inner = +1: 안쪽 틀·모터가 +z 쪽(왼쪽 궤도), −1: −z 쪽(오른쪽 궤도). kind: 지시선 자리를 둘 곳 */
  function makeRig(name: string, inner: number, motorMat: THREE.Material, kind: 'side' | 'crawler' | 'none'): Rig {
    const rg = named(new THREE.Group(), name);
    const sol = K.newTrack();
    const plates = inst(geoPlate, matPlate, K.M, 'trackPlates');
    const linkE = inst(geoLinkE, matLink, K.M / 2, 'trackLinksEven');
    const linkO = inst(geoLinkO, matLink, K.M / 2, 'trackLinksOdd');
    const pins = inst(geoPin, matPin, K.M, 'trackPins');
    for (let i = 0; i < K.M; i++) plates.setColorAt(i, COL_GRAY);
    rg.add(plates, linkE, linkO, pins);
    const sprocket = named(mesh(geoSprocket, matSprocket), 'driveSprocket');
    sprocket.position.x = -C2;
    rg.add(sprocket);
    const idlerG = named(new THREE.Group(), 'idlerSlide');
    const idler = named(mesh(geoIdler, matIdler), 'frontIdler');
    idlerG.add(idler, named(mesh(geoIdlerAxle, matAxle), 'idlerAxle'));
    rg.add(idlerG);
    const lows: THREE.Mesh[] = LOW_X.map((x, i) => {
      const m = named(mesh(geoRollerLow, matRoller), `lowerRoller${i}`);
      m.position.set(x, LOW_Y, 0);
      rg.add(m);
      return m;
    });
    const up = named(mesh(geoRollerUp, matRoller), 'upperRoller');
    up.position.set(0, UP_Y, 0);
    rg.add(up);
    rg.add(named(mesh(geoAxles, matAxle), 'trackAxles'));
    const frameIn = named(mesh(geoFrame[inner > 0 ? 0 : 1]!, matFrame), 'trackFrameInner');
    const frameOut = named(mesh(geoFrame[inner > 0 ? 1 : 0]!, matFrame), 'trackFrameOuter');
    rg.add(frameIn, frameOut);
    const motor = named(mesh(cylGeo('z', 0.13, inner > 0 ? 0.16 : -0.36, inner > 0 ? 0.36 : -0.16, -C2, 0, 36), motorMat), 'driveMotor');
    rg.add(motor);
    const outer = -inner;
    let tipPlate: THREE.Mesh | null = null;
    if (kind === 'side') {
      tip(rg, 'tipSprocket', -0.75, 0.1, outer * 0.126);
      tip(idlerG, 'tipIdler', 0.05, 0.24, outer * 0.117);
      tip(rg, 'tipUpperRoller', 0, UP_Y, outer * 0.117);
      tip(rg, 'tipLowerRoller', 0.42, LOW_Y, outer * 0.117);
      // 설계표의 (−0.55, 0.03)은 톱니바퀴 뒤에 가려져 틀이 아니라 톱니바퀴를 가리키는 것처럼 보여, 틀이 보이는 (−0.25, −0.05)로 옮겼다
      tip(rg, 'tipFrame', -0.25, -0.05, inner * 0.129);
      tipPlate = tip(rg, 'tipPlate6', 0, 0, 0.241);
    } else if (kind === 'crawler') {
      tip(rg, 'tipBand', 0.75, 0.469, 0.08);
    }
    let pm = -1;
    const mids = [0, 0];
    const plateXY = (id: number, ox: number, oy: number, out: number[]): void => {
      const i0 = K.slot(id, sol.m);
      const i1 = K.slot(id + 1, sol.m);
      const x = sol.px[i0]!;
      const y = sol.py[i0]!;
      const ang = Math.atan2(sol.py[i1]! - y, sol.px[i1]! - x);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      out[0] = x + c * ox - s * oy;
      out[1] = y + s * ox + c * oy;
      out[2] = ang;
    };
    const tmp3 = [0, 0, 0];
    let kw = 1;
    return {
      g: rg,
      sol,
      plates,
      frameOut,
      setWidth(k: number): void {
        kw = Math.min(k, PLATE_HALF_MAX / PLATE_HALF);
      },
      set(s: number): void {
        K.solveTrack(s, sol);
        const px = sol.px;
        const py = sol.py;
        for (let id = 0; id < K.M; id++) {
          const i0 = K.slot(id, sol.m);
          const i1 = K.slot(id + 1, sol.m);
          const x = px[i0]!;
          const y = py[i0]!;
          const ang = Math.atan2(py[i1]! - y, px[i1]! - x);
          TMP_Q.set(0, 0, Math.sin(ang / 2), Math.cos(ang / 2));
          TMP_P.set(x, y, 0);
          SCW.set(1, 1, kw);
          TMP_M.compose(TMP_P, TMP_Q, SCW);
          plates.setMatrixAt(id, TMP_M);
          TMP_M.compose(TMP_P, TMP_Q, ONE);
          if (id % 2 === 0) linkE.setMatrixAt(id >> 1, TMP_M);
          else linkO.setMatrixAt(id >> 1, TMP_M);
          TMP_M.makeTranslation(x, y, 0);
          pins.setMatrixAt(id, TMP_M);
        }
        plates.instanceMatrix.needsUpdate = true;
        linkE.instanceMatrix.needsUpdate = true;
        linkO.instanceMatrix.needsUpdate = true;
        pins.instanceMatrix.needsUpdate = true;
        sprocket.rotation.z = sol.rot;
        idlerG.position.x = C2 + sol.e;
        idler.rotation.z = (-K.TAU * s) / (K.NS * K.P);
        for (const m of lows) m.rotation.z = -s / 0.09;
        up.rotation.z = -s / 0.07;
        if (tipPlate) {
          plateXY(6, 0.09, -0.105, tmp3);
          tipPlate.position.set(tmp3[0]!, tmp3[1]!, PLATE_HALF * kw + 0.001);
          tipPlate.rotation.z = tmp3[2]!;
        }
      },
      paintPlates(mode: number): void {
        if (mode === pm) return;
        pm = mode;
        for (let i = 0; i < K.M; i++) {
          const c = mode === 0 ? COL_GRAY : mode === 2 ? COL_BLUE : mode === 3 ? COL_ORANGE : i === 6 ? COL_ORANGE : i === 21 ? COL_BLUE : COL_GRAY;
          plates.setColorAt(i, c);
        }
        plates.instanceColor!.needsUpdate = true;
      },
      plateMid(id: number, out: number[]): void {
        plateXY(id, 0.09, 0, mids);
        out[0] = mids[0]!;
        out[1] = mids[1]!;
      }
    };
  }
  const C2 = K.C / 2;

  // ───────────── 0·2단계: 바닥과 차 ─────────────
  let floorTilesMesh!: THREE.Object3D;
  let floorScroll!: THREE.Mesh;
  let floorTex!: THREE.CanvasTexture;
  {
    const matTiles = plastic(0xffffff, { grain: false, roughness: 0.9 });
    matTiles.vertexColors = true;
    const cells: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        cells.push(tint(boxGeo(-2 + 0.4 * i, -2 + 0.4 * (i + 1), 0.18, 0.2, -2 + 0.4 * j, -2 + 0.4 * (j + 1)), (i + j) % 2 === 0 ? 0xc7d3db : 0xaebfca));
      }
    }
    floorTilesMesh = put(named(mesh(merge(cells), matTiles), 'floorTiles'), [0, 2]);
    // 직접 몰 때 차가 가운데 근처를 넘어서면 차는 그 자리에 두고 바닥이 반대로 흐른다: 같은 체크무늬(0.4 칸, 두 색)를 입힌 한 장의 판(064 와 같은 방식)
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const cx2 = cv.getContext('2d')!;
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        cx2.fillStyle = (i + j) % 2 === 0 ? '#c7d3db' : '#aebfca';
        cx2.fillRect(i * 64, j * 64, 64, 64);
      }
    }
    floorTex = new THREE.CanvasTexture(cv);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(5, 5);
    floorTex.anisotropy = 4;
    floorTex.colorSpace = THREE.SRGBColorSpace;
    const fg = new THREE.PlaneGeometry(4.0, 4.0);
    fg.rotateX(-PI / 2);
    fg.translate(0, 0.2, 0);
    const fm = plastic(0xffffff, { grain: false, roughness: 0.9 });
    fm.map = floorTex;
    fm.needsUpdate = true;
    floorScroll = put(named(new THREE.Mesh(fg, fm), 'floorScroll'), [0, 2]);
    floorScroll.receiveShadow = true;
    floorScroll.visible = false;
  }
  const carFrame = put(named(new THREE.Group(), 'carFrame'), [0, 2]);
  const crawler = named(new THREE.Group(), 'crawler');
  crawler.scale.setScalar(K.KS);
  crawler.position.y = 0.2;
  carFrame.add(crawler);
  crawler.add(named(mesh(carBaseGeo(false), matBase), 'carBase'));
  const upper0 = named(new THREE.Group(), 'upper');
  crawler.add(upper0);
  const upperMesh0 = named(mesh(upperGeo(), matUpper), 'upperBody');
  upper0.add(upperMesh0);
  upper0.add(named(mesh(armGeo(), matUpper), 'arm'));
  tip(upperMesh0, 'tipUpper', -0.75, 1.421, 0);
  tip(upper0, 'tipBucket', 1.43, 1.25, 0.181);
  const rigL = makeRig('trackSetL', 1, matMotorL, 'none');
  rigL.g.position.set(0, K.WHEEL_Y, -K.TRACK_B);
  const rigR = makeRig('trackSetR', -1, matMotorR, 'crawler');
  rigR.g.position.set(0, K.WHEEL_Y, K.TRACK_B);
  crawler.add(rigL.g, rigR.g);
  // 모터 이름표의 자리: 카메라에서 먼 쪽 궤도의 모터 윗면(가까운 쪽 모터는 자기 궤도의 위쪽 판에 가려진다)
  const tipMotor = tip(crawler, 'tipMotor', -0.81, K.WHEEL_Y + 0.1313, 0.34);

  // 2단계 화살표(차 로컬의 축척 없는 그룹)
  const arrL = makeFlat(DBLUE, 'leftTrackSpeed', 'xz');
  const arrR = makeFlat(DORANGE, 'rightTrackSpeed', 'xz');
  const slip: Flat[] = [];
  for (let i = 0; i < 4; i++) slip.push(makeFlat(RED, `slideForce${i}`, 'xz'));
  carFrame.add(arrL.grp, arrR.grp);
  for (const a of slip) carFrame.add(a.grp);

  // 긁힌 자리 표시(미리 만든 표본)
  const NSC = 188;
  const scuffT: number[] = [];
  const scuffX: number[] = [];
  const scuffZ: number[] = [];
  const scuffOn: boolean[] = [];
  {
    const pp = K.newPose();
    const vv0 = { vL: 0, vR: 0, w: 0 };
    for (let k = 0; k < NSC; k++) {
      const t = 0.08 * k;
      K.pose2(t, pp);
      K.vel2(t, vv0);
      const turning = Math.abs(vv0.w) > 0.25;
      const cp = Math.cos(pp.psi);
      const sp = Math.sin(pp.psi);
      for (const X of [0.81, -0.81]) {
        for (const Z of [-K.TRACK_B, K.TRACK_B]) {
          scuffT.push(t);
          scuffX.push(pp.x + K.KS * (X * cp + Z * sp));
          scuffZ.push(pp.z + K.KS * (-X * sp + Z * cp));
          scuffOn.push(turning);
        }
      }
    }
  }
  const scuff = new THREE.InstancedMesh(cylGeo('y', 0.024, 0.2, 0.206, 0, 0, 20), paint(0x596b68, { roughness: 0.9, metalness: 0 }), NSC * 4);
  scuff.name = 'scuffMarks';
  scuff.frustumCulled = false;
  scuff.castShadow = false;
  scuff.receiveShadow = false;
  scuff.userData.noAO = true;
  setMM(scuff, { kind: 'flow' });
  put(scuff, [2]);

  // ───────────── 1단계: 옆에서 본 궤도 하나 ─────────────
  {
    const segs: THREE.BufferGeometry[] = [];
    let prev = -2.1;
    for (let k = -11; k <= 11; k++) {
      const a = 0.18 * k - 0.003;
      const b = 0.18 * k + 0.003;
      segs.push(tint(boxGeo(prev, a, 0.18, 0.2, -1.15, 0.9), 0xb7c5ca));
      segs.push(tint(boxGeo(a, b, 0.18, 0.2, -1.15, 0.9), 0x7f939b));
      prev = b;
    }
    segs.push(tint(boxGeo(prev, 2.1, 0.18, 0.2, -1.15, 0.9), 0xb7c5ca));
    const matSideFloor = plastic(0xffffff, { grain: false, roughness: 0.85 });
    matSideFloor.vertexColors = true;
    put(named(mesh(merge(segs), matSideFloor), 'sideFloor'), [1]);
    const disc = (x: number, z: number, c: number, nm: string): void => {
      put(named(mesh(cylGeo('y', 0.03, 0.2, 0.21, x, z, 24), paint(c, { roughness: 0.5 })), nm), [1]);
    };
    disc(0, 0.34, ORANGE, 'startMarkOrange');
    disc(-0.54, 0.5, GREEN, 'startMarkGreen');
    disc(-1.08, 0.66, BLUE, 'startMarkBlue');
  }
  const barGeo = (z: number): THREE.BufferGeometry => boxGeo(0, 1, 0.2, 0.215, z - 0.0175, z + 0.0175);
  const carTravelBar = named(mesh(barGeo(0.5), paint(GREEN, { roughness: 0.5 })), 'carTravelBar');
  carTravelBar.position.x = -0.54;
  const topTravelBar = named(mesh(barGeo(0.66), paint(BLUE, { roughness: 0.5 })), 'topTravelBar');
  topTravelBar.position.x = -1.08;
  put(carTravelBar, [1]);
  put(topTravelBar, [1]);
  const sideCar = put(named(new THREE.Group(), 'sideCar'), [1]);
  sideCar.position.set(-0.54, 0.2, -K.TRACK_B);
  sideCar.add(named(mesh(carBaseGeo(true), matBase), 'carBase'));
  sideCar.add(named(mesh(upperGeo(), matUpper), 'upperBody'));
  const rigS = makeRig('trackSetS', -1, matMotorR, 'side');
  rigS.g.position.set(0, K.WHEEL_Y, K.TRACK_B);
  rigS.paintPlates(1);
  rigS.frameOut.visible = false;
  sideCar.add(rigS.g);
  const carSpeedA = makeFlat(GREEN, 'carSpeed', 'xy');
  const topSpeedA = makeFlat(DBLUE, 'topPlateSpeed', 'xy');
  g.add(carSpeedA.grp, topSpeedA.grp);

  // ───────────── 3단계: 무른 땅 ─────────────
  const CAR_X = [-1.07, 1.07];
  const matSoil = plastic(0xffffff, { grain: false, roughness: 0.97 });
  matSoil.vertexColors = true;
  const soilX: [number, number][] = [
    [-1.97, -0.06],
    [0.06, 1.97]
  ];
  const soilD = [makeSoil(soilX[0]![0], soilX[0]![1]), makeSoil(soilX[1]![0], soilX[1]![1])];
  const soilF = [makeSoil(soilX[0]![0], soilX[0]![1]), makeSoil(soilX[1]![0], soilX[1]![1])];
  const mkPiece = (s: Soil, nm: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(s.geo, matSoil), nm);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    put(m, [3]);
    return m;
  };
  const wheelFront = mkPiece(soilD[0]!, 'soilWheelFront');
  const wheelRear = mkPiece(soilD[0]!, 'soilWheelRear');
  const wheelCenter = mkPiece(soilF[0]!, 'soilWheelCenter');
  const wheelEdge = mkPiece(soilF[0]!, 'soilWheelEdge');
  const bandFront = mkPiece(soilD[1]!, 'soilBandFront');
  const bandRear = mkPiece(soilD[1]!, 'soilBandRear');
  const bandCenter = mkPiece(soilF[1]!, 'soilBandCenter');
  const bandEdge = mkPiece(soilF[1]!, 'soilBandEdge');
  const setPiece = (m: THREE.Mesh, z0: number, z1: number): void => {
    m.position.z = z0;
    m.scale.z = z1 - z0;
  };
  setPiece(wheelFront, 0.32, 0.42);
  setPiece(wheelRear, -0.42, -0.32);
  setPiece(wheelCenter, -0.32, 0.32);
  setPiece(wheelEdge, -0.48, -0.42);
  setPiece(bandEdge, -0.48, -0.42);
  for (let k = 0; k < 2; k++) {
    put(named(mesh(boxGeo(soilX[k]![0], soilX[k]![1], 0.18, SOIL_Y0, -0.48, 0.42), plastic(0x94704a, { grain: false, roughness: 0.97 })), `soilFixed${k}`), [3]);
  }
  // 매다는 틀
  {
    const matGantry = plastic(0x536a7a, { grain: false, roughness: 0.5 });
    const posts = merge([-2.12, 0, 2.12].map((x) => cylGeo('y', 0.04, 0.18, 2.1, x, 0, 20)));
    put(named(mesh(posts, matGantry), 'testGantryPosts'), [3]);
    put(named(mesh(boxGeo(-2.14, 2.14, 2.1, 2.2, -0.08, 0.08), matGantry), 'testGantryBeam'), [3]);
    put(named(mesh(boxGeo(-2.05, 2.05, 2.2, 2.95, -0.06, 0), paint(0xf3f6f8, { roughness: 0.6, metalness: 0 })), 'pressureBoard'), [3]);
  }
  // 압력 막대와 최대 길이를 남기는 회색 테두리
  const BAR_X = [-1.85, 0.25];
  const bars = [0, 1].map((k) => {
    const m = named(mesh(boxGeo(0, 1, 2.38, 2.5, 0.002, 0.018), paint(k === 0 ? ORANGE : BLUE, { roughness: 0.5 })), k === 0 ? 'pressureBarWheel' : 'pressureBarTrack');
    m.position.x = BAR_X[k]!;
    put(m, [3]);
    return m;
  });
  {
    const e = 0.008;
    const fr: THREE.BufferGeometry[] = [];
    for (const x0 of BAR_X) {
      fr.push(boxGeo(x0, x0 + 1.5, 2.372, 2.38, 0.002, 0.01), boxGeo(x0, x0 + 1.5, 2.5, 2.508, 0.002, 0.01), boxGeo(x0 - e, x0, 2.372, 2.508, 0.002, 0.01), boxGeo(x0 + 1.5, x0 + 1.5 + e, 2.372, 2.508, 0.002, 0.01));
    }
    put(named(mesh(merge(fr), paint(0x8a959d, { roughness: 0.6, metalness: 0 })), 'pressureBarFrames'), [3]);
  }
  // 감는 통과 줄
  const drums: THREE.Mesh[] = [];
  const ropes: THREE.Mesh[] = [];
  {
    const matWinch = plastic(0x7c8d98, { grain: false, roughness: 0.5, metalness: 0.2 });
    const ropeGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 8);
    ropeGeo.translate(0, -0.5, 0);
    const matRope = plastic(0xd5a442, { grain: false, roughness: 0.8 });
    for (let k = 0; k < 2; k++) {
      const xc = CAR_X[k]! - 0.07;
      const drum = merge([tint(cylGeo('z', 0.07, -0.08, 0.08, 0, 0, 28), 0x7c8d98), tint(boxGeo(0.055, 0.075, -0.008, 0.008, -0.06, 0.06), 0xf1ece0)]);
      const dm = new THREE.Mesh(drum, matVC(0.5, 0.2));
      dm.name = `loweringWinch${k}`;
      dm.position.set(xc, 2.02, 0);
      dm.castShadow = true;
      put(dm, [3]);
      drums.push(dm);
      put(named(mesh(cylGeo('z', 0.02, -0.12, 0.12, xc, 2.02, 12), matAxle), `winchAxle${k}`), [3]);
      const plate = (zc: number): THREE.BufferGeometry => {
        const sh = shapeFrom([[xc - 0.03, 1.99], [xc + 0.03, 1.99], [xc + 0.03, 2.12], [xc - 0.03, 2.12]]);
        sh.holes.push(circlePath(xc, 2.02, 0.021));
        const pg = extrude(sh, 0.02, 0, 16);
        pg.translate(0, 0, zc);
        return pg;
      };
      put(named(mesh(merge([plate(0.09), plate(-0.09)]), matWinch), `winchPlates${k}`), [3]);
      // 줄은 감는 통의 겉면에 닿는다(통 가운데에서 0.07 + 줄 반지름 0.012)
      const rp = named(mesh(ropeGeo, matRope), `loweringRope${k}`);
      rp.position.set(CAR_X[k]! + 0.012, 2.02, 0);
      put(rp, [3]);
      ropes.push(rp);
    }
    put(tip(g, 'tipRope', -1.058, 1.82, 0.013), [3]);
    put(tip(g, 'tipSoil', 0.18, 0.45, 0.421), [3]);
  }
  // 두 비교 차
  const matTest = matVC(0.55, 0.1);
  const loadGeo = (): THREE.BufferGeometry =>
    merge([
      tint(boxGeo(-0.66, 0.66, 0.2, 0.52, -0.1, 0.1), 0x8a98a3),
      tint(boxGeo(-0.5, 0.5, 0.52, 0.9, -0.28, 0.28), 0x9aa7b0),
      tint(boxGeo(-0.5, 0.5, 0.66, 0.72, 0.28, 0.283), 0xe3b23c)
    ]);
  const carA = named(new THREE.Group(), 'testCarWheels');
  carA.position.set(CAR_X[0]!, K.YS, 0);
  const carB = named(new THREE.Group(), 'testCarTracks');
  carB.position.set(CAR_X[1]!, K.YS, 0);
  put(carA, [3]);
  put(carB, [3]);
  carA.add(named(mesh(loadGeo(), matTest), 'testBody'));
  carB.add(named(mesh(loadGeo(), matTest), 'testBody'));
  {
    const wp: THREE.BufferGeometry[] = [];
    for (const x of [-0.42, 0.42]) {
      wp.push(tint(cylGeo('z', K.WHEEL_R, 0.32, 0.42, x, 0.28, 44), ORANGE));
      wp.push(tint(cylGeo('z', K.WHEEL_R, -0.42, -0.32, x, 0.28, 44), ORANGE));
      wp.push(tint(cylGeo('z', 0.03, -0.425, 0.425, x, 0.28, 16), 0xb8c4cc));
    }
    carA.add(named(mesh(merge(wp), matTest), 'wheelSample'));
    tip(carA, 'tipWheel', 0.42, 0.28, 0.421);
    tip(carA, 'tipLoad0', 0, 0.7, 0.2845);
    tip(carB, 'tipLoad1', 0, 0.7, 0.2845);
    tip(carB, 'tipBand3', 0, 0.025, 0.421);
    const ap = merge([-0.6, 0.6].map((x) => cylGeo('z', 0.03, -0.425, 0.425, x, 0.24, 16)));
    carB.add(named(mesh(ap, matAxle), 'trackAxles3'));
  }
  const unitBand = bandUnitGeo();
  const matBand = matVC(0.5, 0.05);
  const bandF = named(new THREE.Mesh(unitBand, matBand), 'trackSampleFront');
  const bandR = named(new THREE.Mesh(unitBand, matBand), 'trackSampleRear');
  for (const m of [bandF, bandR]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    carB.add(m);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    const wr = named(new THREE.Group(), `label${st}_${text}`);
    wr.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    wr.scale.setScalar(k);
    tagRoot.add(wr);
    labs.push({ w: wr, stage: st, place, show });
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 조작: 판의 너비(manW, 모든 단계), 왼쪽·오른쪽 띠의 빠르기(manD, 0·1·2단계)
  let manW = false;
  let manD = false;
  let widthPct = 100;
  /** 그림에 쓰는 너비(조작을 풀 때 100 으로 0.5초 걸려 돌아간다) */
  let widthShown = 100;
  /** 3단계의 c=7 로 멈추는 섞임(0 자동 ~ 1 멈춤). 0.5초에 움직인다 */
  let wFreeze = 0;
  /** 두 띠 조작의 섞임(1 조작 ~ 0 자동). 풀 때만 0.6초에 걸쳐 자동 자세로 간다 */
  let wDrive = 0;
  let wFreezeGoal = 0;
  let wDriveGoal = 0;
  let lastUpd = -1e9;
  const drv = { l: 0, r: 0 };
  const dm = K.newDrive();
  const dmv = { vL: 0, vR: 0, w: 0 };
  const d1 = { s: 0 };
  let d1v = 0;
  let blocked = false;
  const tmpS = { s: 0 };
  /** 조작값 → 차 빠르기(화살표·이름표용, 막혔으면 0). 세계 빠르기 = 0.6 × 축척 전 띠의 빠르기 */
  const setDriveSpeeds = (stop = false): void => {
    const vl = stop ? 0 : (drv.l / 100) * K.VMAX;
    const vr = stop ? 0 : (drv.r / 100) * K.VMAX;
    dmv.vL = K.KS * vl;
    dmv.vR = K.KS * vr;
    dmv.w = (vr - vl) / (2 * K.TRACK_B);
    d1v = (vl + vr) / 2;
  };
  const fold1 = (v: number): number => v - Math.floor(v);
  let floorFlow = false;
  const wrapPi = (a: number): number => {
    const x = (a + PI) % (2 * PI);
    return (x < 0 ? x + 2 * PI : x) - PI;
  };
  const sm = (u: number): number => {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
  };
  const ps = K.newPose();
  const vv = { vL: 0, vR: 0, w: 0 };
  let sCar = 0;
  let vCar = 0;
  const bluePos = [0, 0];
  let xBlue = -1.08;
  const follow: [number, number, number] = [0, 0, 0];
  // 3단계
  let hB = K.bandDepth(0.2);
  let wBand = 0.2;
  let bodyA = 0.22;
  let bodyB = 0.22;
  let dentA = -1;
  let dentB = -1;
  let dentW = -1;

  // 축척 전 차 로컬 (X, Z) → 세계(y 는 세계 값)
  const R = (X: number, y: number, Z: number, w: THREE.Group): void => {
    const cp = Math.cos(ps.psi);
    const sp = Math.sin(ps.psi);
    w.position.set(ps.x + K.KS * (X * cp + Z * sp), y, ps.z + K.KS * (-X * sp + Z * cp));
  };
  // 0단계
  addLab(0, '윗몸통', 0.65, 'tipUpper', (w) => R(-1.35, 1.71, 0, w));
  addLab(0, '판 띠', 0.65, 'tipBand', (w) => R(0.75, 0.24, 1.78, w));
  addLab(0, '버킷', 0.65, 'tipBucket', (w) => R(1.65, 1.7, 0, w));
  // 1단계
  const X1 = (): number => -0.54 + sCar;
  addLab(1, '구동 톱니바퀴', 0.62, 'tipSprocket', (w) => w.position.set(X1() - 0.95, 1.66, 0.3));
  addLab(1, '앞 안내 바퀴', 0.62, 'tipIdler', (w) => w.position.set(X1() + 1.02, 1.62, 0.3));
  addLab(1, '위쪽 받침 바퀴', 0.62, 'tipUpperRoller', (w) => w.position.set(X1() + 0.02, 1.95, 0.3));
  addLab(1, '아래 받침 바퀴', 0.62, 'tipLowerRoller', (w) => w.position.set(X1() + 0.62, 0.04, 0.95));
  addLab(1, '궤도 틀', 0.62, 'tipFrame', (w) => w.position.set(X1() - 0.8, 0.04, 0.95));
  addLab(1, '땅에 닿은 판', 0.62, 'tipPlate6', (w) => w.position.set(0, 0.28, 1.0));
  addLab(1, '차의 빠르기', 0.5, null, (w) => w.position.set(X1() + 0.22 * Math.sign(vCar), 0.82, 0.35), () => Math.abs(vCar) > 0.04);
  addLab(1, '위쪽 판의 빠르기', 0.5, null, (w) => w.position.set(-1.08 + 2 * sCar + 0.3 * Math.sign(vCar), 1.36, 0.35), () => Math.abs(vCar) > 0.04);
  // 2단계
  addLab(2, '왼쪽 띠', 0.55, null, (w) => R(0.4 * vv.vL, 0.3, -1.5, w), () => Math.abs(vv.vL) > 0.1);
  addLab(2, '오른쪽 띠', 0.55, null, (w) => R(0.4 * vv.vR, 0.3, 1.5, w), () => Math.abs(vv.vR) > 0.1);
  addLab(2, '옆으로 미끄러짐', 0.5, null, (w) => R(1.36, 0.25, 0, w), () => Math.abs(vv.w) > 0.25);
  addLab(2, '모터', 0.55, 'tipMotor', (w) => R(-1.55, 0.35, 0, w));
  // 3단계
  addLab(3, '바퀴 네 개', 0.75, 'tipWheel', (w) => w.position.set(-1.07, 0.32, 0.6));
  addLab(3, '띠 두 개', 0.75, 'tipBand3', (w) => w.position.set(1.07, 0.32, 0.6));
  addLab(3, '짐(무게가 같음)', 0.62, 'tipLoad0', (w) => w.position.set(-1.07, 1.3 + bodyA, 0.5));
  addLab(3, '짐(무게가 같음)', 0.62, 'tipLoad1', (w) => w.position.set(1.07, 1.3 + bodyB, 0.5));
  addLab(3, '가장 세게 누르는 곳의 압력', 0.62, null, (w) => w.position.set(-1.05, 2.74, 0.05));
  addLab(3, '가장 세게 누르는 곳의 압력', 0.62, null, (w) => w.position.set(1.05, 2.74, 0.05));
  addLab(3, '내리는 줄', 0.62, 'tipRope', (w) => w.position.set(-1.6, 1.9, 0.1));
  addLab(3, '무른 땅', 0.62, 'tipSoil', (w) => w.position.set(0, 0.2, 0.95));

  // ───────────── 그리기 ─────────────
  const tm4 = new THREE.Matrix4();
  const tq = new THREE.Quaternion();
  const tp = new THREE.Vector3();
  const ts = new THREE.Vector3();
  /** 긁힌 자리: 자동 움직임이 남긴 표본이라 조작 중(k=0)에는 보이지 않는다 */
  const applyScuff = (k: number): void => {
    for (let i = 0; i < scuffT.length; i++) {
      const age = K.mod(tm - scuffT[i]!, K.T_CYCLE);
      const sc = scuffOn[i] && age < 5 ? (1 - age / 5) * k : 0;
      tp.set(scuffX[i]!, 0, scuffZ[i]!);
      ts.set(sc, 1, sc);
      tm4.compose(tp, tq, ts);
      scuff.setMatrixAt(i, tm4);
    }
    scuff.instanceMatrix.needsUpdate = true;
  };

  const wheelDent = (cx: number, h: number): ((x: number) => number) => (x) => Math.max(K.sinkArc(x - (cx - 0.42), h, K.WHEEL_R), K.sinkArc(x - (cx + 0.42), h, K.WHEEL_R));
  const bandDent = (cx: number, h: number): ((x: number) => number) => (x) => K.sinkBand(x - cx, h);

  const apply = (): void => {
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    if (stage !== 1) {
      setFlat(carSpeedA, 0, false);
      setFlat(topSpeedA, 0, false);
    }
    const kw = widthShown / 100;
    rigL.setWidth(kw);
    rigR.setWidth(kw);
    rigS.setWidth(kw);
    const wd = sm(wDrive);
    if (stage === 0 || stage === 2) {
      K.pose2(tm, ps);
      K.vel2(tm, vv);
      let shX = 0;
      let shZ = 0;
      if (wd > 0) {
        // 조작한 자세(dm)와 자동 자세 사이: 풀 때 0.6초에 걸쳐 이어진다.
        // 진짜 자리가 CENTER 를 넘으면 차는 그 자리에 두고 넘은 만큼(sh)은 바닥이 흐른다
        const dx = Math.max(-K.CENTER, Math.min(K.CENTER, dm.x));
        const dz = Math.max(-K.CENTER, Math.min(K.CENTER, dm.z));
        shX = (dm.x - dx) * wd;
        shZ = (dm.z - dz) * wd;
        ps.x += (dx - ps.x) * wd;
        ps.z += (dz - ps.z) * wd;
        ps.psi += wrapPi(dm.psi - ps.psi) * wd;
        ps.sL += (dm.sL - ps.sL) * wd;
        ps.sR += (dm.sR - ps.sR) * wd;
        vv.vL += (dmv.vL - vv.vL) * wd;
        vv.vR += (dmv.vR - vv.vR) * wd;
        vv.w += (dmv.w - vv.w) * wd;
      }
      const scroll = wd > 0;
      floorFlow = Math.abs(shX) > 1e-6 || Math.abs(shZ) > 1e-6;
      floorTilesMesh.visible = !scroll;
      floorScroll.visible = scroll;
      // 바닥 무늬는 차가 간 방향의 반대로 흐른다(offset 0 은 고정 타일과 같은 무늬). 판의 v 는 −z 쪽으로 커진다
      floorTex.offset.set(fold1(shX / 0.8), fold1(-shZ / 0.8));
      carFrame.position.set(ps.x, 0, ps.z);
      carFrame.rotation.y = ps.psi;
      rigL.set(ps.sL);
      rigR.set(ps.sR);
      const s2 = stage === 2;
      tipMotor.position.z = Math.cos(ps.psi) > 0 ? -0.34 : 0.34;
      upper0.visible = !s2;
      if (s2) {
        rigL.paintPlates(2);
        rigR.paintPlates(3);
      } else {
        rigL.paintPlates(0);
        rigR.paintPlates(0);
      }
      const turning = Math.abs(vv.w) > 0.25;
      aimFlat(arrL, 0, 0.302, -1.04 * K.KS, Math.sign(vv.vL), 0);
      aimFlat(arrR, 0, 0.302, 1.04 * K.KS, Math.sign(vv.vR), 0);
      setFlat(arrL, 0.4 * Math.abs(vv.vL), s2 && Math.abs(vv.vL) > 0.1);
      setFlat(arrR, 0.4 * Math.abs(vv.vR), s2 && Math.abs(vv.vR) > 0.1);
      let k = 0;
      for (const X of [0.81, -0.81]) {
        for (const Z of [-K.TRACK_B, K.TRACK_B]) {
          const len = 0.45 * Math.abs(vv.w * X);
          const dz = -vv.w * X;
          aimFlat(slip[k]!, K.KS * X, 0.22, K.KS * Z, 0, Math.sign(dz));
          setFlat(slip[k]!, len, s2 && turning);
          k++;
        }
      }
      if (s2) applyScuff(1 - wd);
      follow[0] = ps.x;
      follow[1] = 0;
      follow[2] = ps.z;
    } else if (stage === 1) {
      sCar = K.s1(tm);
      vCar = K.vel1(tm);
      if (wd > 0) {
        sCar += (d1.s - sCar) * wd;
        vCar += (d1v - vCar) * wd;
      }
      const X = -0.54 + sCar;
      sideCar.position.x = X;
      rigS.set(sCar);
      rigS.plateMid(21, bluePos);
      xBlue = X + bluePos[0]!;
      const dirv = Math.sign(vCar);
      const on = Math.abs(vCar) > 0.04;
      aimFlat(carSpeedA, X, 0.67, 0.3, dirv, 0);
      setFlat(carSpeedA, 2 * Math.abs(vCar), on);
      aimFlat(topSpeedA, xBlue, 1.19, 0.3, dirv, 0);
      setFlat(topSpeedA, 4 * Math.abs(vCar), on);
      // 뒤로 간 거리(음수)도 시작 표시에서 왼쪽으로 늘어나게(앞으로만 갈 때는 전과 같다)
      carTravelBar.position.x = -0.54 + Math.min(0, sCar);
      carTravelBar.scale.x = Math.max(1e-4, Math.abs(sCar));
      carTravelBar.visible = Math.abs(sCar) > 0.002;
      topTravelBar.position.x = -1.08 + Math.min(0, xBlue + 1.08);
      topTravelBar.scale.x = Math.max(1e-4, Math.abs(xBlue + 1.08));
      topTravelBar.visible = Math.abs(xBlue + 1.08) > 0.002;
    } else {
      const wf = sm(wFreeze);
      wBand = (0.2 * widthShown) / 100;
      hB = K.bandDepth(wBand);
      const cAuto = K.mod(tm, K.T_CYCLE);
      const cx = wf > 0 && wf < 1 ? cAuto : wf >= 1 ? 7 : cAuto;
      // 멈춤(c=7)과 자동 사이는 값(내린 깊이·눌린 깊이)을 섞는다: 시각을 되감지 않는다
      const dA = K.descent(cx);
      let bA = Math.max(dA, -K.WHEEL_H);
      let bB = Math.max(dA, -hB);
      let nA = K.dentOf(cx, bA, K.WHEEL_H);
      let nB = K.dentOf(cx, bB, hB);
      if (wf > 0 && wf < 1) {
        const d7 = K.descent(7);
        const a7 = Math.max(d7, -K.WHEEL_H);
        const b7 = Math.max(d7, -hB);
        bA += (a7 - bA) * wf;
        bB += (b7 - bB) * wf;
        nA += (K.dentOf(7, a7, K.WHEEL_H) - nA) * wf;
        nB += (K.dentOf(7, b7, hB) - nB) * wf;
      }
      bodyA = bA;
      bodyB = bB;
      carA.position.y = K.YS + bodyA;
      carB.position.y = K.YS + bodyB;
      if (Math.abs(nA - dentA) > 1e-9) {
        dentA = nA;
        setSoilDent(soilD[0]!, wheelDent(CAR_X[0]!, nA));
      }
      if (Math.abs(nB - dentB) > 1e-9) {
        dentB = nB;
        setSoilDent(soilD[1]!, bandDent(CAR_X[1]!, nB));
      }
      if (Math.abs(wBand - dentW) > 1e-9) {
        dentW = wBand;
        setPiece(bandFront, 0.42 - wBand, 0.42);
        setPiece(bandRear, -0.42, -0.42 + wBand);
        setPiece(bandCenter, -0.42 + wBand, 0.42 - wBand);
        bandF.scale.z = wBand;
        bandF.position.z = 0.42 - wBand / 2;
        bandR.scale.z = wBand;
        bandR.position.z = -0.42 + wBand / 2;
      }
      for (let k = 0; k < 2; k++) {
        const by = k === 0 ? bodyA : bodyB;
        ropes[k]!.scale.y = 2.02 - (K.YS + by + 0.9);
        drums[k]!.rotation.z = by / 0.07;
        bars[k]!.scale.x = Math.max(1e-4, (1.5 * Math.max(0, -by)) / K.WHEEL_H);
        bars[k]!.visible = -by > 1e-4;
      }
    }
    for (const l of labs) {
      const on = l.stage === stage && l.show();
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    dentA = -1;
    dentB = -1;
    dentW = -1;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const word = (v: number): string => (v > 0.01 ? '앞으로' : v < -0.01 ? '뒤로' : '멈춤');
  const nowText = (): string => {
    if (manD) {
      const l = drv.l;
      const r = drv.r;
      if (blocked) return '바닥 끝에서 멈춤';
      if (Math.abs(l) < 1 && Math.abs(r) < 1) return '멈춤';
      if (Math.abs(l - r) < 1) return l > 0 ? '곧게 앞으로 감' : '곧게 뒤로 감';
      if (Math.abs(l + r) < 1) return r > l ? '제자리에서 왼쪽으로 돎' : '제자리에서 오른쪽으로 돎';
      return r > l ? '왼쪽으로 휘어 감' : '오른쪽으로 휘어 감';
    }
    const h = ps.h;
    const left = ps.half === 0;
    if (h < 0.2 || h >= 7.3 || (h >= 4.8 && h < 5.0)) return '멈춤';
    if (h >= 5.0 && h < 7.3) return left ? '제자리에서 왼쪽으로 돎' : '제자리에서 오른쪽으로 돎';
    if (ps.phi > 1e-6 && ps.phi < PI - 1e-6) return left ? '왼쪽으로 휘어 감' : '오른쪽으로 휘어 감';
    return '곧게 감';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0 || stage === 2) {
      out.push({ label: '지금', value: nowText() });
      if (stage === 2) {
        out.push({ label: '왼쪽 띠', value: word(vv.vL) });
        out.push({ label: '오른쪽 띠', value: word(vv.vR) });
      }
      if (manW) out.push({ label: '띠의 판 너비', value: `${widthPct}%` });
      if (manD && floorFlow) out.push({ label: '바닥', value: '차가 가운데 있고 바닥이 뒤로 흘러요' });
      if (stage === 2 && manD) out.push({ label: '긁힌 자리', value: '직접 조종하는 동안에는 그리지 않아요(차가 도는 모습과 미끄러지는 화살표를 봐요).' });
    } else if (stage === 1) {
      out.push({ label: '차가 간 거리', value: `${(sCar / 0.18).toFixed(1)}칸` });
      out.push({ label: '땅에 닿은 주황 판이 간 거리', value: '0칸' });
      out.push({ label: '위쪽 파란 판이 간 거리', value: `${((2 * sCar) / 0.18).toFixed(1)}칸` });
      if (manW) out.push({ label: '띠의 판 너비', value: `${widthPct}%` });
      if (manD) out.push({ label: '조작 중', value: blocked ? '바닥 끝에서 멈춤' : `두 띠 빠르기의 평균(${Math.round((drv.l + drv.r) / 2)}%)으로 곧게 가요. 휘는 것은 「돌 때」 그림에서 봐요.` });
    } else {
      out.push({ label: '띠의 판 너비', value: `${widthPct}%` });
      out.push({ label: '바퀴가 들어간 깊이', value: '기준 100%' });
      out.push({ label: '띠가 들어간 깊이', value: `${Math.round((hB / K.WHEEL_H) * 100)}%` });
      const c = manW ? 7 : K.mod(tm, K.T_CYCLE);
      out.push({
        label: '지금',
        value: manW ? '판의 너비를 비교하는 중' : c >= 1 && c < 5.5 ? '천천히 내리는 중' : c >= 5.5 && c < 9.2 ? '흙이 무게를 받침' : c >= 9.2 && c < 11.4 ? '들어 올리는 중' : '다음 비교를 준비하는 중'
      });
      out.push({ label: '조작 칸', value: '왼쪽·오른쪽 띠의 빠르기는 차가 달리는 그림에서만 써요. 이 그림은 차를 줄로 내려서 땅의 무르기를 비교해요.' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '좌우 띠를 같은 빠르기로 돌리면 곧게 가요. 다르게 돌리면 느린 쪽으로 휘고, 서로 반대로 돌리면 제자리에서 돌아요.'
          : stage === 1
            ? '판이 차에 대해 뒤로 가는 빠르기와 차가 앞으로 가는 빠르기가 같아요. 그래서 땅에 닿은 판은 멈춰 있어요. 위쪽에서는 두 빠르기가 같은 쪽으로 더해져 두 배가 돼요.'
            : stage === 2
              ? '긴 띠는 돌 때 앞과 뒤가 옆으로 움직여야 해요. 그래서 땅에 닿은 판이 옆으로 미끄러져 땅을 긁을 수 있어요. 마찰은 미끄러지는 쪽의 반대로 작용해요.'
              : '무게가 같아도 닿는 면이 넓으면 한 곳을 누르는 압력이 작아져요. 그래서 무른 땅에 덜 빠져요. 넓은 띠도 땅이 너무 무르면 빠질 수 있어요.'
    });
    out.push({
      label: '메모',
      value: stage <= 2 ? '판 띠와 핀을 크게 그리고 판의 수를 줄였어요. 판의 돌기, 띠를 팽팽하게 하는 장치, 모터 속은 생략했어요.' : '압력 막대는 가장 깊이 눌린 곳을 비교해요. 실제 궤도는 받침 바퀴 아래를 더 세게 눌러요. 땅이 다시 고르게 되는 것은 다음 비교를 위한 그림이에요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '굴착기의 팔은 움직이지 않게 했어요. 판을 톱니의 구멍에 거는 방식처럼 다른 구조도 있어요.'
          : stage === 1
            ? '앞으로 갈 때와 거꾸로 올 때 모두, 땅에 닿은 판은 멈춰 있어요. 톱니에 들어가며 꺾이기 때문에 위쪽 판의 빠르기가 두 배에서 아주 조금 변해요. 바깥쪽 틀은 뺐어요.'
            : stage === 2
              ? '윗몸통을 뺐어요. 차의 가운데를 중심으로 돌고 앞뒤로는 미끄러지지 않는다고 정했어요. 실제로는 다를 수 있어요. 어두운 점은 긁힌 자리예요.'
              : '두 차의 전체 무게를 같게 했어요. 흙은 눌린 깊이에 비례해 받친다고 정했어요. 실제 깊이나 압력이 아니에요. 낮추는 줄은 차가 땅에 다 놓이면 멈춰요.'
    });
    return out;
  };

  const views = [
    { pos: [0.1, 3.75, 4.25] as [number, number, number], target: [-0.05, 0.43, -0.02] as [number, number, number] },
    { pos: [0.25, 1.75, 4.95] as [number, number, number], target: [0, 1.02, 0] as [number, number, number] },
    { pos: [0, 3.35, 2.15] as [number, number, number], target: [0, 0.3, 0.04] as [number, number, number] },
    { pos: [0, 2.25, 5.75] as [number, number, number], target: [0, 1.5, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '굴러가는 차', hint: '왼쪽과 오른쪽 판 띠를 보세요. 빠르기가 다르면 휘고, 서로 반대로 돌면 제자리에서 돌아요.', view: views[0]! },
      { id: 'straight', label: '곧게 갈 때', hint: '차가 가는 동안 주황색 판은 땅에 멈춰 있어요. 파란 위쪽 판은 초록 화살표보다 두 배 빨라요.', view: views[1]! },
      { id: 'turn', label: '돌 때', hint: '빨간 화살표를 보세요. 차가 돌 때 앞뒤의 판은 땅 위에서 서로 다른 쪽으로 미끄러져요.', view: views[2]! },
      { id: 'pressure', label: '누르는 압력', hint: '같은 무게를 내려요. 바퀴와 띠가 무른 땅에 얼마나 깊이 들어가는지 비교하세요.', view: views[3]! }
    ],
    setStage,
    controls: [
      { id: 'width', label: '너비 바꾸기(띠의 판, 기준 = 100)', min: 60, max: 140, step: 10, value: 100, unit: '%' },
      { id: 'left', label: '왼쪽 띠의 빠르기(뒤 −100, 앞 100)', min: -100, max: 100, step: 10, value: 0, unit: '%' },
      { id: 'right', label: '오른쪽 띠의 빠르기(뒤 −100, 앞 100)', min: -100, max: 100, step: 10, value: 0, unit: '%' }
    ],
    presets: [
      { label: '좁은 판', values: { width: 60 } },
      { label: '보통 판', values: { width: 100 } },
      { label: '넓은 판', values: { width: 140 } },
      { label: '곧게 가기', values: { left: 100, right: 100 } },
      { label: '제자리 돌기', values: { left: -100, right: 100 } }
    ],
    setControl(id: string, v: number): void {
      const paused = performance.now() - lastUpd > 250;
      if (id === 'width') {
        manW = true;
        widthPct = Math.max(60, Math.min(140, v));
        widthShown = widthPct;
        if (paused) wFreeze = 1;
        else wFreezeGoal = 1;
      } else if (id === 'left' || id === 'right') {
        if (!manD) {
          if (wDrive > 0) {
            // 자동 자세로 돌아가는 중에 다시 조작하면 지금 보이는 자세에서 이어서
            if (stage === 1) d1.s = sCar;
            else if (stage === 0 || stage === 2) {
              dm.x = ps.x;
              dm.z = ps.z;
              dm.psi = ps.psi;
              dm.sL = ps.sL;
              dm.sR = ps.sR;
            }
          } else {
            // 지금 보이는 자동 자세에서 이어서 시작한다(순간이동 없이)
            K.pose2(tm, ps);
            dm.x = ps.x;
            dm.z = ps.z;
            dm.psi = ps.psi;
            dm.sL = ps.sL;
            dm.sR = ps.sR;
            d1.s = K.s1(tm);
          }
          manD = true;
        }
        wDrive = 1;
        wDriveGoal = 1;
        if (id === 'left') drv.l = Math.max(-100, Math.min(100, v));
        else drv.r = Math.max(-100, Math.min(100, v));
        blocked = false;
        setDriveSpeeds();
      } else return;
      apply();
    },
    resetControls(): void {
      const paused = performance.now() - lastUpd > 250;
      manW = false;
      widthPct = 100;
      if (paused) {
        widthShown = 100;
        wFreeze = 0;
      }
      wFreezeGoal = 0;
      if (manD) {
        manD = false;
        drv.l = 0;
        drv.r = 0;
        blocked = false;
        dmv.vL = 0;
        dmv.vR = 0;
        dmv.w = 0;
        d1v = 0;
        wDriveGoal = 0;
        if (paused) wDrive = 0;
      }
      apply();
    },
    isManual: () => manW || manD,
    notes,
    followPoint(): readonly [number, number, number] | null {
      return stage === 2 ? follow : null;
    },
    update(dt: number, speed: number): void {
      lastUpd = performance.now();
      const ds = dt * speed;
      tm += ds;
      // 너비는 풀 때만 0.5초에 걸쳐 100 으로, 3단계의 멈춤(c=7)은 0.5초에 걸쳐 섞는다
      if (!manW && widthShown !== 100) {
        const st = 80 * dt;
        widthShown = widthShown > 100 ? Math.max(100, widthShown - st) : Math.min(100, widthShown + st);
      }
      if (wFreeze !== wFreezeGoal) wFreeze = wFreezeGoal > wFreeze ? Math.min(wFreezeGoal, wFreeze + dt / 0.5) : Math.max(wFreezeGoal, wFreeze - dt / 0.5);
      if (wDrive !== wDriveGoal) wDrive = wDriveGoal > wDrive ? Math.min(wDriveGoal, wDrive + dt / 0.6) : Math.max(wDriveGoal, wDrive - dt / 0.6);
      if (manD && ds > 0) {
        const vl = (drv.l / 100) * K.VMAX;
        const vr = (drv.r / 100) * K.VMAX;
        const n = Math.max(1, Math.ceil(ds / 0.02));
        const h = ds / n;
        if (stage === 1) {
          const v = (vl + vr) / 2;
          let hit = false;
          for (let i = 0; i < n; i++) {
            hit = K.driveStep1(d1.s, v, h, tmpS) || hit;
            d1.s = tmpS.s;
          }
          blocked = hit;
          d1v = hit ? 0 : v;
        } else if (stage === 0 || stage === 2) {
          let hit = false;
          for (let i = 0; i < n; i++) hit = K.driveStep(dm, vl, vr, h) || hit;
          blocked = hit;
          setDriveSpeeds(hit);
        }
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
