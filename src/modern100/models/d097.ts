// 097 스케이트보드의 바퀴 축 — 바퀴 축 틀이 고무 컵 속의 공과 두 고무 받침 사이의 고리를 잇는 비스듬한 중심선 둘레로 돌아,
// 판을 기울이면 앞축과 뒤축이 서로 반대로 틀어져 기울인 쪽으로 돈다. 설계표 docs/modern100-sheets/097.md · 식은 kit/k097.ts.
// 좌표: 앞 +x, 위 +y, 오른쪽 +z. 그룹의 차례: board(Z, 방향 −ψ) → boardTilt(H, −B, 기울기 φ) → truck(앞 +0.70, 뒤 −0.70 에 rotation.y = π)
//   → hangerMove(고리 중심 C 에 놓음, 도는 중심선 p 둘레로 ±θ). 움직이는 부품의 좌표는 모두 C 를 빼고 만든다.
// 모든 움직임은 시각 t(와 1단계의 조작 값)만의 식이다(T = 12 초).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { chrome, paint, plastic, steel } from '../../models/materials';
import { creased, hexPrism, lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k097';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const TEAL = 0x3a7180;
const WOOD = 0xd9a15d;
const DECKTOP = 0x315c72;
const CUT = 0xf2c79b;
const GREYP = 0x657a88;
const CUPC = 0xa85a8d;
const NUTC = 0xe4b93b;
const SKY = 0x16a9d5;
const HAND = 0x7a4fd0;
const FORCE = 0xe03a2e;
const GREENP = 0x2f9e5b;
const VIOLET = 0x7454a6;

const KV = v3(K.KX, K.KY, 0);
const CV = v3(K.CX, K.CY, 0);
const PPOS = v3(K.PX, K.PY, 0);
const PAXIS = v3(K.COSB, K.SINB, 0);
const UPV = v3(0, 1, 0);
/** 볼트를 따르는 자리 K(q) = C + q·k (truck 로컬) */
const Kp = (q: number): THREE.Vector3 => CV.clone().addScaledVector(KV, q);

function named<T extends THREE.Object3D>(o: T, n: string): T {
  o.name = n;
  return o;
}

/** 두 점 사이의 원기둥(뿔대): r0 는 a 쪽, r1 은 b 쪽 */
function cylSeg(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, segs = 24): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, segs, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 면의 방향으로 정점색을 칠한 상자 */
function colorBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colorOf: (nx: number, ny: number, nz: number) => number): THREE.BufferGeometry {
  const g0 = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g0.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const g = g0.toNonIndexed();
  g0.dispose();
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const col = new Float32Array(nor.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < nor.count; i++) {
    c.setHex(colorOf(nor.getX(i), nor.getY(i), nor.getZ(i)));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function vcMat(roughness = 0.5): THREE.MeshStandardMaterial {
  const m = plastic(0xffffff, { grain: false, roughness });
  m.vertexColors = true;
  return m;
}

/** 지시선이 닿는 자리: 보이지 않는 작은 삼각형(d019 의 drivePostTip 방식) */
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
function tip(name: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)), tipMat);
  m.name = name;
  m.position.set(x, y, z);
  return m;
}

// ───────────── 덧그림(설명 선·띠·화살표): 깊이 검사·쓰기 끔, renderOrder 8, layer 1, noAO ─────────────
function ovMat(color: number): THREE.MeshBasicMaterial {
  // 조명에 씻기지 않는 제 색(바닥이나 부품과 확실히 구별되게)
  return new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
}

function ovPrep<T extends THREE.Object3D>(o: T, kind: 'arrow' | 'flow'): T {
  o.traverse((c) => {
    c.layers.set(1);
    c.renderOrder = 8;
    c.userData.noAO = true;
    c.castShadow = false;
    c.receiveShadow = false;
  });
  setMM(o, { kind });
  return o;
}

/** +x 방향으로 눕는 납작한 화살표(막대와 촉이 하나의 면). 꼬리는 원점, 끝은 len */
function flatArrow(len: number, ws: number, hw: number, hl: number, color: number, name: string): THREE.Mesh {
  const sl = len - hl;
  const p = [0, -ws / 2, sl, -ws / 2, sl, ws / 2, 0, ws / 2, sl, -hw / 2, len, 0, sl, hw / 2];
  const pos: number[] = [];
  const idx = [0, 1, 2, 0, 2, 3, 4, 5, 6];
  for (const i of idx) pos.push(p[i * 2]!, 0, p[i * 2 + 1]!);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(27).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(geo, ovMat(color));
  m.name = name;
  return ovPrep(m, 'arrow');
}

/** 세우거나 기울여 쓰는 막대 화살표: +x 방향, 꼬리는 원점. setLen 으로 길이만 바꾼다(촉은 끝에 이어진다) */
interface VArrow {
  grp: THREE.Group;
  setLen(len: number): void;
}
function vArrow(color: number, name: string, s: number, hl: number): VArrow {
  const grp = named(new THREE.Group(), name);
  const mat = ovMat(color);
  const sg = new THREE.CylinderGeometry(0.022 * s, 0.022 * s, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.06 * s, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(hl / 2, 0, 0);
  const shaft = new THREE.Mesh(sg, mat);
  const head = new THREE.Mesh(hg, mat);
  grp.add(shaft, head);
  ovPrep(grp, 'arrow');
  return {
    grp,
    setLen(len: number): void {
      const sl = Math.max(0.004, len - hl);
      shaft.scale.x = sl;
      head.position.x = sl;
    }
  };
}

// ───────────── 정점색 삼각형 묶음(판) ─────────────
function fullDeckGeo(): THREE.BufferGeometry {
  const N = 48;
  const pos: number[] = [];
  const col: number[] = [];
  const topC = new THREE.Color(DECKTOP);
  const woodC = new THREE.Color(WOOD);
  const add = (a: number[], b: number[], c: number[], hint: number[], color: THREE.Color): void => {
    const ux = b[0]! - a[0]!;
    const uy = b[1]! - a[1]!;
    const uz = b[2]! - a[2]!;
    const wx = c[0]! - a[0]!;
    const wy = c[1]! - a[1]!;
    const wz = c[2]! - a[2]!;
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    const flip = nx * hint[0]! + ny * hint[1]! + nz * hint[2]! < 0;
    const tri = flip ? [a, c, b] : [a, b, c];
    for (const p of tri) {
      pos.push(p[0]!, p[1]!, p[2]!);
      col.push(color.r, color.g, color.b);
    }
  };
  const xs: number[] = [];
  const ws: number[] = [];
  const ub: number[] = [];
  for (let i = 0; i <= N; i++) {
    const x = -1.36 + (2.72 * i) / N;
    const ax = Math.abs(x);
    xs.push(x);
    ws.push(ax <= 1 ? 0.36 : 0.36 * Math.sqrt(Math.max(0, 1 - ((ax - 1) / 0.36) ** 2)));
    ub.push(0.34 + 0.9 * Math.max(0, ax - 0.96) ** 2);
  }
  for (let i = 0; i < N; i++) {
    const x0 = xs[i]!;
    const x1 = xs[i + 1]!;
    const w0 = ws[i]!;
    const w1 = ws[i + 1]!;
    const b0 = ub[i]!;
    const b1 = ub[i + 1]!;
    const t0 = b0 + 0.04;
    const t1 = b1 + 0.04;
    add([x0, t0, -w0], [x1, t1, -w1], [x1, t1, w1], [0, 1, 0], topC);
    add([x0, t0, -w0], [x1, t1, w1], [x0, t0, w0], [0, 1, 0], topC);
    add([x0, b0, -w0], [x1, b1, -w1], [x1, b1, w1], [0, -1, 0], woodC);
    add([x0, b0, -w0], [x1, b1, w1], [x0, b0, w0], [0, -1, 0], woodC);
    for (const sg of [1, -1]) {
      add([x0, t0, sg * w0], [x1, t1, sg * w1], [x1, b1, sg * w1], [0, 0, sg], woodC);
      add([x0, t0, sg * w0], [x1, b1, sg * w1], [x0, b0, sg * w0], [0, 0, sg], woodC);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return creased(geo, 40);
}

/** 판의 윗면 둘레를 따라가는 가는 관(판의 테두리) */
function outlineGeo(): THREE.BufferGeometry {
  const N = 48;
  const pts: THREE.Vector3[] = [];
  const at = (i: number, sg: number): THREE.Vector3 => {
    const x = -1.36 + (2.72 * i) / N;
    const ax = Math.abs(x);
    const w = ax <= 1 ? 0.36 : 0.36 * Math.sqrt(Math.max(0, 1 - ((ax - 1) / 0.36) ** 2));
    return v3(x, 0.34 + 0.9 * Math.max(0, ax - 0.96) ** 2 + 0.04, sg * w);
  };
  for (let i = 0; i <= N; i++) pts.push(at(i, 1));
  for (let i = N - 1; i >= 1; i--) pts.push(at(i, -1));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 288, 0.01, 6, true);
}

// ───────────── 바퀴 ─────────────
function wheelGeo(outerSign: 1 | -1): THREE.BufferGeometry {
  const prof: V2[] = [];
  const hw = 0.07;
  prof.push([0.0185, -hw], [0.06, -hw], [0.13, -hw], [0.15, -hw]);
  for (let k = 1; k <= 4; k++) {
    const a = (-90 + 22.5 * k) * DEG;
    prof.push([0.15 + 0.02 * Math.cos(a), -0.05 + 0.02 * Math.sin(a)]);
  }
  for (let k = 1; k <= 4; k++) {
    const a = 22.5 * k * DEG;
    prof.push([0.15 + 0.02 * Math.cos(a), 0.05 + 0.02 * Math.sin(a)]);
  }
  prof.push([0.13, hw], [0.06, hw], [0.0185, hw], [0.0185, -hw]);
  const geo = lathe(prof, 120);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const teal = new THREE.Color(TEAL);
  const white = new THREE.Color(0xf4f6f8);
  for (let t = 0; t + 2 < pos.count; t += 3) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      cx += pos.getX(t + k) / 3;
      cy += pos.getY(t + k) / 3;
      cz += pos.getZ(t + k) / 3;
    }
    const ang = Math.atan2(cx, cz) / DEG;
    const wedge = Math.abs(K.mod(ang + 60, 120) - 60) <= 6;
    const rr = Math.hypot(cx, cz);
    const yy = cy * outerSign;
    const rim = rr >= 0.145 && yy > -0.055;
    const face = rr >= 0.06 && yy > 0.06;
    const c = wedge && (rim || face) ? white : teal;
    for (let k = 0; k < 3; k++) {
      col[(t + k) * 3] = c.r;
      col[(t + k) * 3 + 1] = c.g;
      col[(t + k) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.rotateX(Math.PI / 2);
  return geo;
}

// ───────────── 변하는 고무 받침 ─────────────
const NA = 48;
const NV = 12;
interface Bush {
  mesh: THREE.Mesh;
  pos: THREE.BufferAttribute;
  col: THREE.BufferAttribute;
  fPos: number;
  mPos: number;
}
const COL_Y = new THREE.Color(0xf2c94c);
const COL_R = new THREE.Color(0xe4572e);
const COL_L = new THREE.Color(0xffe8a3);
const _tc = new THREE.Color();

function makeBush(fPos: number, mPos: number, name: string, mat: THREE.Material): Bush {
  const nVert = (NV + 1) * NA;
  const pos = new THREE.BufferAttribute(new Float32Array(nVert * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.BufferAttribute(new Float32Array(nVert * 3), 3);
  col.setUsage(THREE.DynamicDrawUsage);
  const idx: number[] = [];
  const flip = mPos < fPos; // 위 받침은 F → M 이 +k, 아래 받침은 −k
  for (let i = 0; i < NV; i++) {
    for (let j = 0; j < NA; j++) {
      const a = i * NA + j;
      const b = i * NA + ((j + 1) % NA);
      const c = (i + 1) * NA + ((j + 1) % NA);
      const d = (i + 1) * NA + j;
      if (!flip) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setAttribute('color', col);
  geo.setIndex(idx);
  const m = mesh(geo, mat);
  m.name = name;
  m.frustumCulled = false;
  return { mesh: m, pos, col, fPos, mPos };
}

const _rk = [0, 0, 0];
const _ru = [0, 0, 0];
/** theta: 이 틀의 hangerMove 가 도는 각(앞은 θ, 뒤는 −θ). F 는 고정면, M 은 고리면 */
function updateBush(b: Bush, theta: number): void {
  const cs = Math.cos(theta);
  const sn = Math.sin(theta);
  const pcx = K.COSB;
  const psy = K.SINB;
  const rot = (vx: number, vy: number, vz: number, out: number[]): void => {
    const pdv = pcx * vx + psy * vy;
    out[0] = vx * cs + psy * vz * sn + pcx * pdv * (1 - cs);
    out[1] = vy * cs - pcx * vz * sn + psy * pdv * (1 - cs);
    out[2] = vz * cs + (pcx * vy - psy * vx) * sn;
  };
  rot(K.KX, K.KY, 0, _rk);
  const L0 = Math.abs(b.fPos - b.mPos);
  const p = b.pos.array as Float32Array;
  const c = b.col.array as Float32Array;
  for (let j = 0; j < NA; j++) {
    const a = (2 * Math.PI * j) / NA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ux = 0.066 * K.EX * ca;
    const uy = 0.066 * K.EY * ca;
    const uz = 0.066 * sa;
    rot(ux, uy, uz, _ru);
    const fx = K.CX + ux + b.fPos * K.KX;
    const fy = K.CY + uy + b.fPos * K.KY;
    const fz = uz;
    const mx = K.CX + _ru[0]! + b.mPos * _rk[0]!;
    const my = K.CY + _ru[1]! + b.mPos * _rk[1]!;
    const mz = _ru[2]! + b.mPos * _rk[2]!;
    const L = Math.abs((mx - fx) * K.KX + (my - fy) * K.KY);
    const jj = Math.max(-1, Math.min(1, (L0 - L) / 0.04));
    if (jj >= 0) _tc.copy(COL_Y).lerp(COL_R, jj);
    else _tc.copy(COL_Y).lerp(COL_L, -jj);
    const rx = ux / 0.066;
    const ry = uy / 0.066;
    const rz = uz / 0.066;
    for (let i = 0; i <= NV; i++) {
      const v = i / NV;
      const bl = 0.012 * jj * 4 * v * (1 - v);
      const o = (i * NA + j) * 3;
      p[o] = fx * (1 - v) + mx * v + rx * bl;
      p[o + 1] = fy * (1 - v) + my * v + ry * bl;
      p[o + 2] = fz * (1 - v) + mz * v + rz * bl;
      c[o] = _tc.r;
      c[o + 1] = _tc.g;
      c[o + 2] = _tc.b;
    }
  }
  b.pos.needsUpdate = true;
  b.col.needsUpdate = true;
  const g = b.mesh.geometry;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
}

// ───────────── 받침 틀(앞뒤가 같은 함수) ─────────────
interface Truck {
  group: THREE.Group;
  hanger: THREE.Group;
  /** [로컬 +z 쪽, 로컬 −z 쪽] */
  wheels: THREE.Mesh[];
  bushU: Bush;
  bushL: Bush;
  bodyFull: THREE.Mesh;
  bodyHalf: THREE.Object3D;
  cupFull: THREE.Mesh;
  cupHalf: THREE.Object3D;
}

function buildTruck(sfx: 'F' | 'R', hangerColor: number, wheelGeos: THREE.BufferGeometry[], mats: { grey: THREE.Material; cup: THREE.Material; hanger: THREE.Material; steel: THREE.Material; bright: THREE.Material; nut: THREE.Material; wheel: THREE.Material; bush: THREE.Material; cutPeach: THREE.Material; cutCup: THREE.Material }): Truck {
  void hangerColor;
  const grp = named(new THREE.Group(), `truck${sfx}`);
  // 받침판 + 볼트 자리 받침(하나로 merge)
  {
    const bp = new THREE.BoxGeometry(0.43, 0.03, 0.26);
    bp.translate(-0.045, 0.325, 0);
    const seat = cylSeg(Kp(-0.252), Kp(-0.122), 0.072, 0.072, 32);
    grp.add(named(mesh(merge([bp, seat]), mats.grey), `baseplate${sfx}`));
  }
  // 공을 감싸는 통과 고무 컵: 앞 절반(z > 0)을 자른 모양은 2단계에서만 쓴다
  const dy = 0.31 - K.PY;
  const bodyProf: V2[] = [[0.042, 0], [0.056, 0], [0.056, dy], [0, dy], [0, 0.042]];
  for (let k = 1; k <= 12; k++) {
    const a = (90 - 7.5 * k) * DEG;
    bodyProf.push([0.042 * Math.cos(a), 0.042 * Math.sin(a)]);
  }
  const cupProf: V2[] = [[0.03, 0], [0.042, 0]];
  for (let k = 1; k <= 12; k++) {
    const a = 7.5 * k * DEG;
    cupProf.push([0.042 * Math.cos(a), 0.042 * Math.sin(a)]);
  }
  cupProf.push([0, 0.03]);
  for (let k = 1; k <= 12; k++) {
    const a = (90 - 7.5 * k) * DEG;
    cupProf.push([0.03 * Math.cos(a), 0.03 * Math.sin(a)]);
  }
  const bodyFull = named(mesh(lathe(bodyProf, 48).translate(K.PX, K.PY, 0), mats.grey), `pivotCupBody${sfx}`);
  const cupFull = named(mesh(lathe(cupProf, 48).translate(K.PX, K.PY, 0), mats.cup), `pivotCup${sfx}`);
  grp.add(bodyFull, cupFull);
  const half = (prof: V2[], matBody: THREE.Material, matCut: THREE.Material, name: string): THREE.Group => {
    const h = named(new THREE.Group(), `${name}Half${sfx}`);
    h.add(named(mesh(lathe(prof, 48, Math.PI / 2, Math.PI).translate(K.PX, K.PY, 0), matBody), `${name}HalfBody${sfx}`));
    const right = new THREE.Shape();
    prof.forEach(([r, y], i) => (i === 0 ? right.moveTo(r, y) : right.lineTo(r, y)));
    right.closePath();
    const left = new THREE.Shape();
    prof.forEach(([r, y], i) => (i === 0 ? left.moveTo(-r, y) : left.lineTo(-r, y)));
    left.closePath();
    const cg = merge([new THREE.ShapeGeometry(right), new THREE.ShapeGeometry(left)]);
    cg.translate(K.PX, K.PY, 0);
    const cm = named(new THREE.Mesh(cg, matCut), `${name}Cut${sfx}`);
    cm.castShadow = false;
    h.add(cm);
    return h;
  };
  const bodyHalf = half(bodyProf, mats.grey, mats.cutPeach, 'pivotCupBody');
  const cupHalf = half(cupProf, mats.cup, mats.cutCup, 'pivotCup');
  grp.add(bodyHalf, cupHalf);
  // 볼트·와셔·너트(고정)
  grp.add(named(mesh(cylSeg(Kp(-0.24), Kp(0.16), 0.022, 0.022, 24), mats.steel), `kingpin${sfx}`));
  const wsh = lathe(tubeProfile(0.022, 0.07, -0.005, 0.005, 0.0008), 48);
  wsh.rotateZ(10 * DEG);
  const wp = Kp(0.107);
  wsh.translate(wp.x, wp.y, wp.z);
  grp.add(named(mesh(wsh, mats.bright), `washer${sfx}`));
  const nutG = hexPrism(0.036 * Math.sqrt(3), 0.035, true, true, 0.022);
  nutG.rotateZ(10 * DEG);
  const np = Kp(0.1295);
  nutG.translate(np.x, np.y, np.z);
  grp.add(named(mesh(nutG, mats.nut), `nut${sfx}`));
  // 고무 받침 둘(고정 자식): 위 F −0.122 / M −0.022, 아래 F 0.102 / M 0.022
  const bushU = makeBush(-0.122, -0.022, `upperBushing${sfx}`, mats.bush);
  const bushL = makeBush(0.102, 0.022, `lowerBushing${sfx}`, mats.bush);
  grp.add(bushU.mesh, bushL.mesh);

  // 바퀴 축 틀(움직임): hangerMove 는 C 에 놓고, 부품 좌표는 모두 C 를 뺀다
  const hanger = named(new THREE.Group(), `hangerMove${sfx}`);
  hanger.position.copy(CV);
  grp.add(hanger);
  const toLocal = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(-K.CX, -K.CY, 0);
  {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(cylSeg(v3(0, 0, -0.2), v3(0, 0, 0.2), 0.05, 0.05, 32));
    parts.push(cylSeg(v3(0, 0, 0.2), v3(0, 0, 0.26), 0.05, 0.03, 32));
    parts.push(cylSeg(v3(0, 0, -0.2), v3(0, 0, -0.26), 0.05, 0.03, 32));
    parts.push(cylSeg(v3(0, 0, 0), v3(K.CX + 0.08 * K.EX, K.CY + 0.08 * K.EY, 0), 0.022, 0.022, 16));
    const dir = PPOS.clone().normalize();
    parts.push(cylSeg(v3(0, 0, 0), PPOS.clone().addScaledVector(dir, -0.02), 0.04, 0.022, 20));
    const ring = lathe(tubeProfile(0.045, 0.085, -0.022, 0.022, 0.004), 48);
    ring.rotateZ(10 * DEG);
    ring.translate(K.CX, K.CY, 0);
    parts.push(ring);
    hanger.add(named(mesh(toLocal(merge(parts)), mats.hanger), `hanger${sfx}`));
  }
  const ball = new THREE.SphereGeometry(0.03, 32, 20);
  ball.translate(K.PX, K.PY, 0);
  hanger.add(named(mesh(toLocal(ball), mats.bright), `pivotBall${sfx}`));
  {
    const parts: THREE.BufferGeometry[] = [cylSeg(v3(0, 0, -0.46), v3(0, 0, 0.46), 0.018, 0.018, 16)];
    for (const sg of [1, -1]) {
      parts.push(cylSeg(v3(0, 0, sg * 0.26), v3(0, 0, sg * 0.3), 0.026, 0.026, 20));
      parts.push(cylSeg(v3(0, 0, sg * 0.445), v3(0, 0, sg * 0.465), 0.035, 0.035, 6));
    }
    hanger.add(named(mesh(toLocal(merge(parts)), mats.steel), `axleRod${sfx}`));
  }
  const wheels: THREE.Mesh[] = [];
  [1, -1].forEach((sg, i) => {
    const w = named(mesh(wheelGeos[i]!, mats.wheel), `wheel${sfx}${sg > 0 ? 'p' : 'm'}`);
    w.position.set(-K.CX, -K.CY, sg * K.WH);
    hanger.add(w);
    wheels.push(w);
  });
  return { group: grp, hanger, wheels, bushU, bushL, bodyFull, bodyHalf, cupFull, cupHalf };
}

export default function buildD097(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.4));

  // ───────────── 재질 ─────────────
  const matGround = new THREE.MeshStandardMaterial({ color: 0xb8c9d3, roughness: 0.95, metalness: 0 });
  const matLine = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
  const matDeck = vcMat(0.45);
  const mats = {
    grey: paint(GREYP, { metalness: 0.4, roughness: 0.5 }),
    cup: plastic(CUPC, { grain: false, roughness: 0.5 }),
    hangerF: paint(BLUE, { metalness: 0.3, roughness: 0.45 }),
    hangerR: paint(ORANGE, { metalness: 0.3, roughness: 0.45 }),
    steel: steel(),
    bright: chrome({ color: 0xe6ebef }),
    nut: paint(NUTC, { metalness: 0.2, roughness: 0.45 }),
    wheel: vcMat(0.5),
    bush: (() => {
      const m = plastic(0xffffff, { grain: false, roughness: 0.55 });
      m.vertexColors = true;
      return m;
    })(),
    cutPeach: paint(CUT, { roughness: 0.6, metalness: 0 }),
    cutCup: plastic(CUPC, { grain: false, roughness: 0.6 })
  };

  // ───────────── 바닥 ─────────────
  g.add(named(mesh(new THREE.BoxGeometry(4, 0.02, 3).translate(0, 0.19, 0), matGround), 'ground'));
  const lineGeo = new THREE.BoxGeometry(0.035, 0.002, 2.92);
  const groundLines = new THREE.InstancedMesh(lineGeo, matLine, 8);
  groundLines.name = 'groundLines';
  groundLines.frustumCulled = false;
  groundLines.castShadow = false;
  groundLines.receiveShadow = false;
  groundLines.userData.noAO = true;
  setMM(groundLines, { kind: 'flow' });
  g.add(groundLines);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);

  // ───────────── 판 ─────────────
  const board = named(new THREE.Group(), 'board');
  const tilt = named(new THREE.Group(), 'boardTilt');
  board.add(tilt);
  g.add(board);

  const fullDeck = named(mesh(fullDeckGeo(), matDeck), 'fullDeck');
  tilt.add(fullDeck);
  const deckSpine = named(
    mesh(colorBox(-1.0, 1.0, 0.34, 0.38, -0.07, 0.07, (nx) => (Math.abs(nx) > 0.5 ? CUT : WOOD)), matDeck),
    'deckSpine'
  );
  tilt.add(deckSpine);
  const deckPiece = named(
    mesh(colorBox(0.42, 0.9, 0.34, 0.38, -0.16, 0.16, (_nx, ny) => (Math.abs(ny) > 0.5 ? WOOD : CUT)), matDeck),
    'deckPiece'
  );
  tilt.add(deckPiece);
  const deckOutline = new THREE.Mesh(outlineGeo(), ovMat(DECKTOP));
  deckOutline.name = 'deckOutline';
  ovPrep(deckOutline, 'flow');
  tilt.add(deckOutline);

  const wheelGeos = [wheelGeo(1), wheelGeo(-1)];
  const truckF = buildTruck('F', BLUE, wheelGeos, { ...mats, hanger: mats.hangerF });
  const truckR = buildTruck('R', ORANGE, wheelGeos, { ...mats, hanger: mats.hangerR });
  truckF.group.position.set(K.X0, 0, 0);
  truckR.group.position.set(-K.X0, 0, 0);
  truckR.group.rotation.y = Math.PI;
  tilt.add(truckF.group, truckR.group);

  // ───────────── 이름표 점(보이지 않는 작은 삼각형) ─────────────
  const tipDeck = tip('deckTip', 0.8, 0.381, -0.2);
  tilt.add(tipDeck);
  const tipFAx0 = tip('frontAxleTip', 0, 0, 0.466 + 0);
  tipFAx0.position.set(-K.CX, -K.CY, 0.466);
  truckF.hanger.add(tipFAx0);
  const tipRAx0 = tip('rearAxleTip');
  tipRAx0.position.set(-K.CX, -K.CY, -0.466);
  truckR.hanger.add(tipRAx0);
  const tipFSp = tip('frontSpacerTip');
  tipFSp.position.set(-K.CX, 0.0265 - K.CY, -0.28);
  truckF.hanger.add(tipFSp);
  const tipRSp = tip('rearSpacerTip');
  tipRSp.position.set(-K.CX, 0.0265 - K.CY, 0.28);
  truckR.hanger.add(tipRSp);
  const tipOutline = tip('outlineTip', -0.9, 0.391, 0.36);
  tilt.add(tipOutline);
  const tipBase = tip('baseplateTip', -0.2, 0.325, 0.131);
  truckF.group.add(tipBase);
  const tipLine = tip('pivotLineTip', K.PX + 0.14 * K.COSB, K.PY + 0.14 * K.SINB, 0);
  truckF.group.add(tipLine);
  const tipBall = tip('ballTip', K.PX - 0.012, K.PY, 0.0275);
  truckF.group.add(tipBall);
  const tipBolt = tip('boltTip');
  {
    const q = Kp(0.146);
    tipBolt.position.set(q.x, q.y, 0.032);
  }
  truckF.group.add(tipBolt);
  const tipUp = tip('upperBushTip');
  const tipLow = tip('lowerBushTip');
  truckF.group.add(tipUp, tipLow);
  const tipHanger = tip('hangerTip');
  tipHanger.position.set(0.025 - K.CX, -0.043 - K.CY, 0.15);
  truckF.hanger.add(tipHanger);
  const tipTrail = tip('trailTip');
  g.add(tipTrail);
  const tipRoll = tip('rollTip', 1.2, 0.206, 0.5);
  g.add(tipRoll);

  // ───────────── 설명 선과 화살표 ─────────────
  // 2단계: 도는 중심선(truck 로컬, 고정)
  const pivotLine = named(new THREE.Group(), 'pivotLine');
  {
    const a = v3(K.CX - 0.16 * K.COSB, K.CY - 0.16 * K.SINB, 0);
    const b = v3(K.PX + 0.16 * K.COSB, K.PY + 0.16 * K.SINB, 0);
    const mat = ovMat(SKY);
    pivotLine.add(new THREE.Mesh(cylSeg(a, b, 0.006, 0.006, 12), mat));
    for (const p of [CV, PPOS]) pivotLine.add(new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8).translate(p.x, p.y, p.z), mat));
    ovPrep(pivotLine, 'flow');
    truckF.group.add(pivotLine);
  }
  // 2단계: 고무가 되미는 힘 둘(truck 로컬)
  const rubU = vArrow(FORCE, 'rubberForceU', 0.5, 0.05);
  const rubL = vArrow(FORCE, 'rubberForceL', 0.5, 0.05);
  truckF.group.add(rubU.grp, rubL.grp);
  // 0단계: 한쪽을 더 누르는 힘(세계의 아래로)
  const footF = vArrow(HAND, 'footForce', 1, 0.12);
  footF.grp.rotation.z = -Math.PI / 2;
  const footH = named(new THREE.Group(), 'footForceH');
  footH.add(footF.grp);
  g.add(footH);
  // 1단계: 앞뒤 바퀴가 향하는 쪽
  const dirF = flatArrow(0.45, 0.05, 0.15, 0.15, BLUE, 'directionFront');
  const dirR = flatArrow(0.45, 0.05, 0.15, 0.15, ORANGE, 'directionRear');
  g.add(dirF, dirR);
  // 1단계: 처음 축의 방향(흰 점선)
  const neutral = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.004, 0.05), ovMat(0xffffff), 28);
  neutral.name = 'neutralAxles';
  {
    const m4 = new THREE.Matrix4();
    let n = 0;
    for (const x of [K.X0, -K.X0]) {
      for (let k = 0; k < 14; k++) {
        m4.makeTranslation(x, 0.204, -0.575 + (1.15 * k) / 13);
        neutral.setMatrixAt(n++, m4);
      }
    }
    neutral.frustumCulled = false;
    ovPrep(neutral, 'flow');
    g.add(neutral);
  }
  // 1단계: 앞바퀴가 같은 각만큼 돌 때 구를 길이(왼쪽 보라, 오른쪽 초록)
  const NP = 40;
  interface Strip {
    mesh: THREE.Mesh;
    pos: THREE.BufferAttribute;
  }
  const makeStrip = (n: number, mat: THREE.Material, name: string, withAlpha: boolean): Strip & { col: THREE.BufferAttribute | null } => {
    const pos = new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pos);
    let col: THREE.BufferAttribute | null = null;
    if (withAlpha) {
      col = new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 4), 4);
      col.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('color', col);
    }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.frustumCulled = false;
    ovPrep(m, 'flow');
    g.add(m);
    return { mesh: m, pos, col };
  };
  const rollL = makeStrip(NP, ovMat(VIOLET), 'rollPathL', false);
  const rollR = makeStrip(NP, ovMat(GREENP), 'rollPathR', false);
  // 0단계: 지나온 길(하늘, 끝이 흐려진다)
  const NT = 60;
  const trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const trail = makeStrip(NT, trailMat, 'trail', true);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; stage: number }[] = [];
  const addTag = (stage: number, text: string, pos: [number, number, number], target: string | null, scale: number): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${stage}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...pos);
    w.scale.set(scale, scale, 1);
    tagRoot.add(w);
    wraps.push({ w, stage });
    return w;
  };
  // 0단계
  const tDeck = addTag(0, '판', [1.42, 0.98, -0.55], 'deckTip', 0.62);
  const tFAx0 = addTag(0, '앞 바퀴 축', [0.98, 0.3, 0.78], 'frontAxleTip', 0.62);
  const tRAx0 = addTag(0, '뒤 바퀴 축', [-0.75, 0.3, 0.8], 'rearAxleTip', 0.62);
  addTag(0, '지나온 길', [-1.45, 0.26, -1.4], 'trailTip', 0.62);
  const tFoot = addTag(0, '한쪽을 더 누르는 힘', [0.36, 0.91, 0.22], null, 0.58);
  // 1단계
  addTag(1, '앞 바퀴 축', [0.42, 0.3, -0.92], 'frontSpacerTip', 0.55);
  addTag(1, '뒤 바퀴 축', [-0.72, 0.3, -0.92], 'rearSpacerTip', 0.55);
  addTag(1, '판의 테두리', [-1.0, 0.75, 0.8], 'outlineTip', 0.55);
  const tDirF = addTag(1, '앞바퀴가 향하는 쪽', [1.27, 0.24, -0.79], null, 0.5);
  const tDirR = addTag(1, '뒷바퀴가 향하는 쪽', [-0.15, 0.24, 0.79], null, 0.5);
  addTag(1, '오른쪽 바퀴가 갈 길', [1.12, 0.24, 0.92], 'rollTip', 0.5);
  // 2단계
  const tBase = addTag(2, '받침판', [0.36, 0.78, 0], 'baseplateTip', 0.21);
  const tLine = addTag(2, '도는 중심선', [0.95, 0.77, 0], 'pivotLineTip', 0.21);
  const tBall = addTag(2, '공과 고무 컵', [1.02, 0.62, 0], 'ballTip', 0.21);
  addTag(2, '볼트', [0.34, 0.31, 0.05], 'boltTip', 0.21);
  addTag(2, '위 고무 받침', [0.27, 0.59, 0.05], 'upperBushTip', 0.21);
  addTag(2, '아래 고무 받침', [0.27, 0.45, 0.05], 'lowerBushTip', 0.21);
  const tRub = addTag(2, '고무가 되미는 힘', [0.28, 0.69, 0.05], null, 0.19);
  addTag(2,'바퀴 축 틀', [0.72, 0.24, 0.25], 'hangerTip', 0.21);

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let lean = 10;
  const ps = K.newPose();
  const rd = K.newRideAt();
  const rtmp = K.newRideAt();
  const xzA = { X: 0, Z: 0 };
  const xzB = { X: 0, Z: 0 };
  const dummy = new THREE.Object3D();
  const tv = v3(0, 0, 0);
  const tq = new THREE.Quaternion();
  const XAXIS = v3(1, 0, 0);
  let curPhi = 0;

  // ───────────── 조작(기울기)을 모든 단계에서: 자동↔조작 전환을 0.45초로 잇는다 ─────────────
  // wb: 0 = 자동, 1 = 조작(현재 시계로 0.45초에 걸쳐 움직임). 기울기 φ 와 0단계의 길을 같은 비율 ws 로 섞는다.
  // 0단계의 조작 길은 같은 식(U, δ, xA)을 기울기 이력으로 이어 센다(1/60초 걸음, 지난 4초의 이력을 지나온 길에 쓴다).
  const BLEND = 0.45;
  const HD = 1 / 60;
  const NH = 250;
  const MF_PER = 6 * 2 * Math.PI * K.WR;
  const hPsi = new Float64Array(NH);
  const hX = new Float64Array(NH);
  const hZ = new Float64Array(NH);
  const hMF = new Float64Array(NH);
  const hMR = new Float64Array(NH);
  let hHead = 0;
  let simAlive = false;
  let rem = HD;
  let simT = 0;
  let prevPhi = 0;
  let wb = 0;
  let dead = false;
  let pumping = false;
  const nowS = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  let wbT = nowS();
  const smooth = (x: number): number => x * x * (3 - 2 * x);
  const stepWb = (): void => {
    const t = nowS();
    const d = Math.min(0.1, Math.max(0, t - wbT));
    wbT = t;
    const tg = manual ? 1 : 0;
    if (wb < tg) wb = Math.min(tg, wb + d / BLEND);
    else if (wb > tg) wb = Math.max(tg, wb - d / BLEND);
  };
  const phiD = (t: number, w: number): number => {
    const pa = K.phiAuto(K.mod(t, K.T));
    return w >= 1 ? lean * DEG : pa + w * (lean * DEG - pa);
  };
  const pushH = (psi: number, x: number, z: number, mf: number, mr: number): void => {
    hHead = (hHead + 1) % NH;
    hPsi[hHead] = psi;
    hX[hHead] = x;
    hZ[hHead] = z;
    hMF[hHead] = mf;
    hMR[hHead] = mr;
  };
  /** 이력의 idx 번째(0 = 가장 새것, 클수록 옛날)를 이웃한 둘의 직선으로 읽는다 */
  const hv = (arr: Float64Array, idx: number): number => {
    const i0 = Math.floor(idx);
    const f = idx - i0;
    const a = arr[(hHead - i0 + NH * 2) % NH]!;
    const b = arr[(hHead - i0 - 1 + NH * 2) % NH]!;
    return a + (b - a) * f;
  };
  const initSim = (): void => {
    simAlive = true;
    for (let j = NH - 1; j >= 0; j--) {
      const t = tm - j * HD;
      const k = Math.floor(t / K.T);
      K.readRide(t - k * K.T, rtmp);
      pushH(rtmp.psi, rtmp.X + k * K.X_PERIOD, rtmp.Z, rtmp.MF + k * MF_PER, rtmp.MR + k * MF_PER);
    }
    rem = HD;
    simT = tm;
    prevPhi = phiD(tm, smooth(wb));
  };
  const stepSim = (w: number): void => {
    const t1 = simT + HD;
    const p0 = prevPhi;
    const p1 = phiD(t1, w);
    const pm = (p0 + p1) / 2;
    const dl0 = K.deltaOf(pm);
    const xA0 = K.xAOf(pm);
    const tn = Math.tan(dl0);
    const cd = Math.cos(dl0);
    const hh = 1e-6;
    const xd = (((K.xAOf(pm + hh) - K.xAOf(pm - hh)) / (2 * hh)) * (p1 - p0)) / HD;
    const W = xd * tn;
    const psi0 = hPsi[hHead]!;
    const x0 = hX[hHead]!;
    const z0 = hZ[hHead]!;
    const mf0 = hMF[hHead]!;
    const mr0 = hMR[hHead]!;
    const psiD = (K.U_SPEED * tn) / xA0;
    const psiM = psi0 + (psiD * HD) / 2;
    pushH(
      psi0 + psiD * HD,
      x0 + (K.U_SPEED * Math.cos(psiM) - W * Math.sin(psiM)) * HD,
      z0 + (K.U_SPEED * Math.sin(psiM) + W * Math.cos(psiM)) * HD,
      mf0 + ((K.U_SPEED + xd) / cd) * HD,
      mr0 + ((K.U_SPEED - xd) / cd) * HD
    );
    simT = t1;
    prevPhi = p1;
  };
  const ensureSim = (): void => {
    const need = stage === 0 && (manual || wb > 0);
    if (need && !simAlive) initSim();
    else if (!need && simAlive) simAlive = false;
  };
  // 지나온 길의 한 점(나이 s): 자동 길과 조작 길을 ws 로 섞은 「지금 자리에 대한 상대」 + 보드 Z
  let tpx = 0;
  let tpz = 0;
  let tNx = 0;
  let tNz = 0;
  let tMx = 0;
  let tMz = 0;
  let tIi = 0;
  let tWs = 0;
  let tZb = 0;
  let tOn = false;
  const trailPt = (s: number): void => {
    K.readXZ(tm - s, xzB, rtmp);
    let px = xzB.X - tNx;
    let pz = xzB.Z - tNz;
    if (tOn) {
      const jj = tIi + s / HD;
      px += tWs * (hv(hX, jj) - tMx - px);
      pz += tWs * (hv(hZ, jj) - tMz - pz);
    }
    tpx = px;
    tpz = pz + tZb;
  };
  const NTP = 60;
  const trX = new Float64Array(NTP + 1);
  const trZ = new Float64Array(NTP + 1);
  const kick = (): void => {
    if (pumping || dead || typeof requestAnimationFrame !== 'function') return;
    pumping = true;
    requestAnimationFrame(() => {
      pumping = false;
      if (dead) return;
      apply();
      if (wb !== (manual ? 1 : 0)) kick();
    });
  };

  const setStageVis = (): void => {
    const s = stage;
    fullDeck.visible = s === 0;
    deckSpine.visible = s === 1;
    deckOutline.visible = s === 1;
    deckPiece.visible = s === 2;
    truckR.group.visible = s <= 1;
    truckF.wheels[0]!.visible = s <= 1; // 앞 오른쪽(로컬 +z) 바퀴
    for (const t of [truckF, truckR]) {
      t.bodyFull.visible = s < 2;
      t.cupFull.visible = s < 2;
      t.bodyHalf.visible = s === 2;
      t.cupHalf.visible = s === 2;
    }
    trail.mesh.visible = s === 0;
    rollL.mesh.visible = s === 1;
    rollR.mesh.visible = s === 1;
    neutral.visible = s === 1;
    dirF.visible = s === 1;
    dirR.visible = s === 1;
    pivotLine.visible = s === 2;
    if (s !== 0) footH.visible = false;
    if (s !== 2) {
      rubU.grp.visible = false;
      rubL.grp.visible = false;
    }
    for (const w of wraps) w.w.visible = w.stage === s;
  };

  const setStrip = (st: { pos: THREE.BufferAttribute }, i: number, cx: number, cz: number, dx: number, dz: number, y: number, half: number): void => {
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l;
    st.pos.setXYZ(i * 2, cx - nx * half, y, cz - nz * half);
    st.pos.setXYZ(i * 2 + 1, cx + nx * half, y, cz + nz * half);
  };

  const apply = (): void => {
    stepWb();
    const ws = smooth(wb);
    ensureSim();
    const c = K.mod(tm, K.T);
    const phi = phiD(tm, ws);
    K.pose(phi, ps);
    curPhi = phi;
    const dl = ps.delta;
    let psi = 0;
    let X = 0;
    let Z = 0;
    let E = 0;
    let MFd = 0;
    let MRd = 0;
    if (stage === 0) {
      K.readRide(c, rd);
      psi = rd.psi;
      X = rd.X;
      Z = rd.Z;
      MFd = rd.MF;
      MRd = rd.MR;
      tOn = ws > 0 && simAlive;
      tIi = 1 - rem / HD;
      if (tOn) {
        const kk = Math.floor(tm / K.T);
        psi = rd.psi + ws * (hv(hPsi, tIi) - rd.psi);
        const xa = rd.X + kk * K.X_PERIOD;
        X = xa + ws * (hv(hX, tIi) - xa);
        const fa = rd.MF + kk * MF_PER;
        MFd = fa + ws * (hv(hMF, tIi) - fa);
        const ra = rd.MR + kk * MF_PER;
        MRd = ra + ws * (hv(hMR, tIi) - ra);
        Z = (1 - ws) * rd.Z; // 조작 중에는 카메라가 보드를 따라가 보드는 가운데에 있다
      }
    } else {
      Z = K.slipZ(phi);
      E = K.slipE(phi);
    }
    board.position.set(0, 0.2, Z);
    board.rotation.y = -psi;
    tilt.position.set(0, ps.H, -ps.B);
    tilt.rotation.x = phi;
    truckF.hanger.quaternion.setFromAxisAngle(PAXIS, ps.theta);
    truckR.hanger.quaternion.setFromAxisAngle(PAXIS, -ps.theta);
    // 네 바퀴의 구름: 앞은 −길/r, 뒤는 +길/r. 로컬의 오른쪽 바퀴는 앞 +h, 뒤 −h
    [1, -1].forEach((s, i) => {
      const sigF = s;
      const pathF = stage === 0 ? MFd - sigF * K.WH * (psi + dl) : E - sigF * K.WH * dl;
      truckF.wheels[i]!.rotation.z = -pathF / K.WR;
      const sigR = -s;
      const pathR = stage === 0 ? MRd - sigR * K.WH * (psi - dl) : -E + sigR * K.WH * dl;
      truckR.wheels[i]!.rotation.z = pathR / K.WR;
    });
    updateBush(truckF.bushU, ps.theta);
    updateBush(truckF.bushL, ps.theta);
    if (stage <= 1) {
      updateBush(truckR.bushU, -ps.theta);
      updateBush(truckR.bushL, -ps.theta);
    }
    // 바닥의 줄(0단계에서만 뒤로 간다)
    for (let i = 0; i < 8; i++) {
      const x = -2 + K.mod(i * K.GAP - X, 8 * K.GAP);
      const sx = Math.min(1, Math.max(0, (2 - Math.abs(x)) / 0.15));
      dummy.position.set(x, 0.201, 0);
      dummy.scale.set(sx, 1, 1);
      dummy.updateMatrix();
      groundLines.setMatrixAt(i, dummy.matrix);
    }
    groundLines.instanceMatrix.needsUpdate = true;
    board.updateMatrixWorld(true);

    const sgn = phi > 0 ? 1 : phi < 0 ? -1 : 0;
    const aphi = Math.abs(phi);
    if (stage === 0) {
      // 앞뒤 축 가운데의 세계 자리
      const fx = ps.xA * Math.cos(psi);
      const fz = Z + ps.xA * Math.sin(psi);
      tDeck.position.set(1.42, 0.98, Z - 0.55);
      tFAx0.position.set(fx + 0.28, 0.3, fz + 0.78);
      tRAx0.position.set(-fx - 0.05, 0.3, Z - ps.xA * Math.sin(psi) + 0.8);
      // 한쪽을 더 누르는 힘
      const on = aphi > 4 * DEG;
      footH.visible = on;
      tFoot.visible = on;
      if (on) {
        tv.set(0, 0.39, 0.22 * sgn);
        tilt.localToWorld(tv);
        g.worldToLocal(tv);
        const len = 0.15 + (0.3 * aphi) / (20 * DEG);
        footH.position.set(tv.x, tv.y + len, tv.z);
        footF.setLen(len);
        tFoot.position.set(0.36, 0.91 + (0.3 * aphi) / (20 * DEG), Z + 0.22 * sgn);
      }
      // 지나온 길
      K.readXZ(tm, xzA, rtmp);
      tNx = xzA.X;
      tNz = xzA.Z;
      tWs = ws;
      tZb = Z;
      if (tOn) {
        tMx = hv(hX, tIi);
        tMz = hv(hZ, tIi);
      }
      for (let i = 0; i <= NT; i++) {
        trailPt((3.7 * i) / NT);
        trX[i] = tpx;
        trZ[i] = tpz;
      }
      for (let i = 0; i <= NT; i++) {
        const a = trX[i]! < -1.95 || Math.abs(trZ[i]!) > 1.47 ? 0 : 1;
        const x = Math.max(trX[i]!, -1.95);
        const z = Math.max(-1.47, Math.min(1.47, trZ[i]!));
        const n = Math.min(i + 1, NT);
        const p = Math.max(i - 1, 0);
        const xn = Math.max(trX[n]!, -1.95);
        const xp = Math.max(trX[p]!, -1.95);
        setStrip(trail, i, x, z, xn - xp, trZ[n]! - trZ[p]!, 0.204, 0.0175);
        const co = trail.col!;
        for (let k = 0; k < 2; k++) co.setXYZW(i * 2 + k, 0.086, 0.663, 0.835, a);
      }
      trail.pos.needsUpdate = true;
      trail.col!.needsUpdate = true;
      trailPt(3.2);
      tipTrail.position.set(Math.max(tpx, -1.95), 0.204, Math.max(-1.47, Math.min(1.47, tpz)));
    } else if (stage === 1) {
      const sd = Math.sin(dl);
      const cd = Math.cos(dl);
      dirF.position.set(ps.xA + 0.62 * sd, 0.24, Z - 0.62 * cd);
      dirF.rotation.y = -dl;
      dirR.position.set(-ps.xA + 0.62 * sd, 0.24, Z + 0.62 * cd);
      dirR.rotation.y = dl;
      tDirF.position.set(ps.xA + 0.62 * sd + 0.45 * cd + 0.12, 0.24, Z - 0.62 * cd + 0.45 * sd - 0.17);
      tDirR.position.set(-ps.xA + 0.62 * sd + 0.45 * cd + 0.1, 0.24, Z + 0.62 * cd - 0.45 * sd + 0.17);
      // 굽은 길
      const kappa = sd / ps.xA;
      const o = { ix: 0, iz: 0, a: 0 };
      for (const [st, sig] of [[rollR, 1], [rollL, -1]] as const) {
        for (let i = 0; i <= NP; i++) {
          const s = (0.9 * i) / NP;
          K.pathPoint(dl, kappa, s, o);
          const px = ps.xA + o.ix - sig * K.WH * Math.sin(o.a);
          const pz = Z + o.iz + sig * K.WH * Math.cos(o.a);
          setStrip(st, i, px, pz, Math.cos(o.a), Math.sin(o.a), 0.206, 0.015);
          if (st === rollR && i === 16) tipRoll.position.set(px, 0.206, pz);
        }
        st.pos.needsUpdate = true;
      }
    } else {
      // 2단계: 고무가 되미는 힘, 이름표 높이
      const on = aphi > 3 * DEG;
      rubU.grp.visible = on;
      rubL.grp.visible = on;
      tRub.visible = on;
      if (on) {
        const len = (0.16 * aphi) / (20 * DEG);
        const bu = Kp(-0.122);
        rubU.grp.position.set(bu.x, bu.y, 0.05 * sgn);
        tq.setFromUnitVectors(XAXIS, KV.clone().negate());
        rubU.grp.quaternion.copy(tq);
        rubU.setLen(len);
        const bl = Kp(0.102);
        rubL.grp.position.set(bl.x, bl.y, -0.05 * sgn);
        tq.setFromUnitVectors(XAXIS, KV);
        rubL.grp.quaternion.copy(tq);
        rubL.setLen(len);
      }
      const dh = ps.H - K.WR;
      tBase.position.set(0.36, 0.78 + dh, 0);
      tLine.position.set(0.95, 0.77 + dh, 0);
      tBall.position.set(1.02, 0.62 + dh, 0);
      const pu = truckF.bushU.pos;
      const pl = truckF.bushL.pos;
      const vi = 6 * NA + NA / 4;
      tipUp.position.set(pu.getX(vi), pu.getY(vi), pu.getZ(vi));
      tipLow.position.set(pl.getX(vi), pl.getY(vi), pl.getZ(vi));
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const pd = curPhi / DEG;
    out.push({ label: '판을 기울인 쪽', value: Math.abs(pd) < 0.5 ? '곧음' : pd > 0 ? '오른쪽' : '왼쪽' });
    out.push({ label: '판을 기울인 각', value: `${Math.round(Math.abs(pd))}°` });
    if (manual) {
      out.push({ label: '조작', value: lean === 0 ? '기울기를 곧게 둠' : `기울기를 ${lean > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(lean)}°로 둠` });
      if (stage === 0) out.push({ label: '메모', value: '기울기를 그대로 두고 달리는 모습이에요. 오래 두면 계속 한쪽으로 돌아요. 카메라가 보드를 따라가요.' });
    }
    if (stage === 0) {
      out.push({ label: '지금', value: Math.abs(pd) < 0.5 ? '곧게 가는 순간' : '기울인 쪽으로 도는 중' });
    } else if (stage === 1) {
      const straight = Math.abs(pd) < 0.5;
      out.push({ label: '앞축이 틀어진 쪽', value: straight ? '그대로' : pd > 0 ? '오른쪽' : '왼쪽' });
      out.push({ label: '뒤축이 틀어진 쪽', value: straight ? '그대로' : pd > 0 ? '왼쪽' : '오른쪽' });
      out.push({ label: '축마다 틀어진 각', value: `${Math.abs(ps.delta / DEG).toFixed(1)}°` });
      const RA = Math.abs(ps.xA / Math.sin(ps.delta || 1e-9));
      out.push({ label: '바깥 바퀴와 안쪽 바퀴의 길이 비', value: Math.abs(ps.delta / DEG) < 0.2 ? '같음' : `${((RA + K.WH) / (RA - K.WH)).toFixed(2)}배` });
    } else {
      out.push({ label: '더 눌린 곳', value: Math.abs(pd) < 0.5 ? '양쪽이 같음' : pd > 0 ? '위 고무의 오른쪽, 아래 고무의 왼쪽' : '위 고무의 왼쪽, 아래 고무의 오른쪽' });
    }
    const principle = [
      '판을 기울이면 앞바퀴는 기울인 쪽을 향하고, 뒷바퀴는 반대쪽을 향해요. 두 축이 함께 길을 휘게 해요.',
      '기울어진 판에서도 네 바퀴는 바닥에 닿아야 해요. 축 틀이 비스듬한 중심선 둘레로 돌면서 앞뒤 축이 반대로 틀어져요. 바깥 바퀴는 안쪽보다 더 긴 길을 굴러요.',
      '축 틀은 고무 컵 속의 공과 고리의 가운데를 잇는 선 둘레로 돌아요. 볼트의 방향이 아니에요. 더 눌린 고무가 판을 기운 쪽의 반대로 되밀어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '안전모, 손목·무릎·팔꿈치 보호대를 쓰고 어른과 함께 안전한 곳에서 타요. 찻길에서 타거나 움직이는 차를 잡지 마세요.' });
    out.push({ label: '메모', value: '바퀴와 축 틀, 기울기와 틀어짐을 크게 그렸어요. 부품의 모양과 각은 제품마다 달라요. 볼트가 축의 바깥쪽에 있는 방식도 있어요.' });
    const three = [
      '보드의 앞뒤 자리를 화면에 두고 바닥의 흰 줄을 뒤로 움직였어요. 사람은 뺐고, 보라색은 발로 한쪽을 더 누르는 힘이에요. 땅을 미는 장면도 뺐어요.',
      '보드를 세워 놓고 기울여 봐요. 판은 가운데만 남기고 테두리를 선으로 그렸어요. 두 띠는 앞바퀴가 같은 각만큼 돌 때 구를 길이에요. 왼쪽은 보라, 오른쪽은 초록이에요. 흰 점선은 처음 축의 방향이에요.',
      '오른쪽 바퀴와 판의 대부분을 빼고, 공을 감싼 고무 컵의 앞쪽을 잘랐어요. 고무 받침은 미리 조여 있어요. 빨간색은 더 눌린 곳이에요. 빨간 화살표는 고무가 판에 붙은 부품을 미는 힘이고, 길이는 실제 힘의 크기가 아니에요.'
    ];
    out.push({ label: '메모', value: three[stage]! });
    out.push({ label: '메모', value: '딱딱한 바퀴가 폭의 가운데에서 구른다고 계산했어요. 실제 넓은 바퀴는 굽은 길에서 조금 미끄러져요.' });
    return out;
  };

  const views = [
    { pos: [1.15, 2.75, 3.75] as [number, number, number], target: [-0.05, 0.38, 0.02] as [number, number, number] },
    { pos: [0.12, 3.75, 1.75] as [number, number, number], target: [0.13, 0.42, 0.02] as [number, number, number] },
    { pos: [-0.014, 0.52, 1.08] as [number, number, number], target: [0.67, 0.5, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'ride', label: '기울여 돌기', hint: '판의 오른쪽이 내려가면 어느 쪽으로 도나요? 하늘색 길과 앞뒤 바퀴 축을 함께 보세요.', view: views[0]! },
      { id: 'steer', label: '서로 반대로 틀기', hint: '판을 기울여 보세요. 앞 화살표와 뒤 화살표는 같은 쪽으로 움직이나요?', view: views[1]! },
      { id: 'rubber', label: '속의 고무 받침', hint: '하늘색 중심선과 볼트를 견줘 보세요. 축 틀이 돌 때 고무의 어느 쪽이 눌리나요?', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'lean', label: '기울기 조절(오른쪽 +)', min: -20, max: 20, step: 5, value: 10, unit: '°' }],
    presets: [
      { label: '왼쪽', values: { lean: -20 } },
      { label: '곧게', values: { lean: 0 } },
      { label: '오른쪽', values: { lean: 20 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lean') return;
      if (!manual) {
        wbT = nowS();
        if (tm === 0) wb = 1; // 시각 0 에서 정한 값(주소의 ctl 등 처음 상태)은 전환이 아니므로 바로 쓴다
      }
      manual = true;
      lean = Math.max(-20, Math.min(20, v));
      apply();
      kick();
    },
    resetControls(): void {
      if (manual) wbT = nowS();
      manual = false;
      apply();
      kick(); // lean 은 되돌아가는 0.45초 동안 그대로 두어 자세가 튀지 않게 한다
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const ds = dt * speed;
      tm += ds;
      stepWb();
      ensureSim();
      if (simAlive && ds < 0) {
        initSim(); // 시간을 거꾸로 돌릴 때는 이력을 되감을 수 없어 그 시각의 자동 길에서 다시 시작한다
      } else if (simAlive) {
        rem = Math.min(rem + ds, HD * 16);
        const w = smooth(wb);
        while (rem >= HD) {
          rem -= HD;
          stepSim(w);
        }
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      dead = true;
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const w of wheelGeos) w.dispose();
      for (const b of [truckF.bushU, truckF.bushL, truckR.bushU, truckR.bushL]) b.mesh.geometry.dispose();
    }
  };
}
