// 039 터보 과급기 — 배기가스(둘레 → 가운데)가 한쪽 날개 바퀴를 돌리고, 같은 축의 다른 날개 바퀴가 새 공기(가운데 → 둘레)를 눌러 엔진으로 보낸다.
// 설계표 docs/modern100-sheets/039.md · 날개 곡선과 점의 길은 kit/k039.ts. 움직임은 모두 시각 t 만의 닫힌 식(점은 0.5초마다 같은 자리, 바퀴는 4초에 한 바퀴, 전체 8초).
// 좌표(터보 로컬): 축 = x, 점 (x, r cosφ, r sinφ). 흡기 쪽 +x 끝에서 −x 방향을 볼 때 φ 는 위에서 시작해 반시계. 바퀴·축은 rotation.x = Ω t.
// 0단계의 터보와 1단계의 터보는 따로 만든 두 묶음(0.5배 / 1배)이라 지시선 대상이 단계마다 고정된다(같은 지오메트리를 나눠 쓴다).
// 크기: 바퀴 지름을 6 cm 로 보면 1단계는 1단위가 약 5 cm(크게). 실제보다 아주 느리게 돌린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { bronze, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoYZX } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k039';

const DEG = K.DEG;
const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const YELLOW = 0xf2b619;
/** 휜 날개의 높이 여유(윗면) · 바닥에 묻는 깊이 */
const BLADE_TOP = 0.006;
const BLADE_SINK = 0.003;
/** 덮개 끝 반지름: 통 바깥 벽의 열린 끝(r 0.708)보다 조금 안쪽에서 끊는다(통과 맞닿지 않게) */
const R_RIM = 0.7075;
const R_PLATE = 0.728;
/** 통의 접선 관과 겹치지 않도록 칸막이를 관에서 이만큼 떨어져 시작한다(도) */
const PART_GAP = (Math.acos(0.705 / 0.74) * 180) / PI;

const dbl = <M extends THREE.Material>(m: M): M => {
  m.side = THREE.DoubleSide;
  return m;
};

// ───────────── 모양 도우미 ─────────────
/** (x, r) 단면을 x 축 둘레로 a0 ~ a1 도(φ) 돌린 입체. 점 = (x, r cosφ, r sinφ) */
function revX(prof: V2[], a0 = 0, a1 = 360, segs = 96): THREE.BufferGeometry {
  const p = prof.map(([x, r]) => [r, x] as V2);
  p.push(p[0]!);
  const n = Math.max(2, Math.ceil((segs * (a1 - a0)) / 360));
  return permuteXYZtoYZX(lathe(p, n, a0 * DEG, (a1 - a0) * DEG));
}
/** (s, r) 점들 → (x = o + d·s, r) */
const sr = (o: number, d: number, pts: [number, number][]): V2[] => pts.map(([s, r]) => [o + d * s, r] as V2);

/** 단면 다각형 (x, r) 들의 잘린 면(z = 0.001): +r 쪽과 −r 쪽 */
function capsXR(polys: V2[][]): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const p of polys) {
    for (const sg of [1, -1]) {
      const pts = p.map(([x, r]) => [x, sg * r] as V2);
      const g = new THREE.ShapeGeometry(shapeFrom(sg === 1 ? pts : pts.reverse()));
      g.translate(0, 0, 0.001);
      gs.push(g);
    }
  }
  return merge(gs);
}

/** 평평한 면 삼각형들을 모아 비인덱스 지오메트리로(면마다 법선) */
function trisToGeo(tris: THREE.Vector3[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const t of tris) for (const v of t) pos.push(v.x, v.y, v.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 곡선 날개 한 장(중심선에서 직각으로 ±0.015, 바닥 s −0.003 ~ 윗면 b(r) − 0.006). 바깥면이 앞면이 되게 부피의 부호로 순서를 맞춘다 */
function bladeGeo(kind: 'C' | 'T', o: number, d: number): THREE.BufferGeometry {
  const c = K.bladeCenter(kind, 17);
  const n = c.length;
  const HT = 0.015;
  const P = c.map(({ r, phi }) => ({ r, y: r * Math.cos(phi), z: r * Math.sin(phi) }));
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)]!;
    const b = P[Math.min(n - 1, i + 1)]!;
    const ty = b.y - a.y;
    const tz = b.z - a.z;
    const l = Math.hypot(ty, tz);
    const ny = -tz / l;
    const nz = ty / l;
    const p = P[i]!;
    const sTop = K.bOf(p.r) - BLADE_TOP;
    const sBot = -BLADE_SINK;
    const yl = p.y + ny * HT;
    const zl = p.z + nz * HT;
    const yr = p.y - ny * HT;
    const zr = p.z - nz * HT;
    rings.push([v3(o + d * sBot, yl, zl), v3(o + d * sTop, yl, zl), v3(o + d * sTop, yr, zr), v3(o + d * sBot, yr, zr)]);
  }
  const tris: THREE.Vector3[][] = [];
  for (let k = 0; k + 1 < n; k++) {
    for (let e = 0; e < 4; e++) {
      const e2 = (e + 1) % 4;
      const a = rings[k]![e]!;
      const b = rings[k]![e2]!;
      const cc = rings[k + 1]![e2]!;
      const dd = rings[k + 1]![e]!;
      tris.push([a, b, cc], [a, cc, dd]);
    }
  }
  const r0 = rings[0]!;
  const r1 = rings[n - 1]!;
  tris.push([r0[0]!, r0[2]!, r0[1]!], [r0[0]!, r0[3]!, r0[2]!], [r1[0]!, r1[1]!, r1[2]!], [r1[0]!, r1[2]!, r1[3]!]);
  let vol = 0;
  for (const t of tris) vol += t[0]!.dot(new THREE.Vector3().crossVectors(t[1]!, t[2]!)) / 6;
  if (vol < 0) for (const t of tris) [t[1], t[2]] = [t[2]!, t[1]!];
  return trisToGeo(tris);
}
/** 날개 8장(45° 간격) */
function bladesGeo(kind: 'C' | 'T', o: number, d: number): THREE.BufferGeometry {
  const one = bladeGeo(kind, o, d);
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < K.NBLADE; i++) gs.push(one.clone().rotateX(i * 45 * DEG));
  one.dispose();
  return merge(gs);
}

/** 달팽이 통의 세로 단면 (r, s) 고리 — 안쪽 벽 호 + 바깥쪽 벽 호(거꾸로). 바퀴 쪽은 열려 있다 */
function voluteSection(kind: 'C' | 'T', phiDeg: number, na = 28): V2[] {
  const a = kind === 'C' ? K.aC(phiDeg) : K.aT(phiDeg);
  const h = K.B2 / 2;
  const di = Math.asin(h / a);
  const dO = Math.asin(h / (a + K.TW));
  const out: V2[] = [];
  for (let i = 0; i <= na; i++) {
    const eta = di + ((2 * PI - 2 * di) * i) / na;
    out.push([K.RV + a - a * Math.cos(eta), h + a * Math.sin(eta)]);
  }
  for (let i = 0; i <= na; i++) {
    const eta = 2 * PI - dO - ((2 * PI - 2 * dO) * i) / na;
    out.push([K.RV + a - (a + K.TW) * Math.cos(eta), h + (a + K.TW) * Math.sin(eta)]);
  }
  return out;
}
/** (r, s, φ) → 터보 로컬 */
const polar = (o: number, d: number, r: number, s: number, phiDeg: number, out: THREE.Vector3): THREE.Vector3 => out.set(o + d * s, r * Math.cos(phiDeg * DEG), r * Math.sin(phiDeg * DEG));

/** 달팽이 통의 벽을 φ 구간으로 이어 만든 관(끝은 열려 있다) */
function voluteSweep(kind: 'C' | 'T', p0: number, p1: number, o: number, d: number, step = 2.5): THREE.BufferGeometry {
  const rows = Math.max(2, Math.ceil((p1 - p0) / step)) + 1;
  const pos: number[] = [];
  const tmp = v3(0, 0, 0);
  let m = 0;
  for (let k = 0; k < rows; k++) {
    const ph = p0 + ((p1 - p0) * k) / (rows - 1);
    const sec = voluteSection(kind, ph);
    m = sec.length;
    for (const [r, s] of sec) {
      polar(o, d, r, s, ph, tmp);
      pos.push(tmp.x, tmp.y, tmp.z);
    }
  }
  const idx: number[] = [];
  for (let k = 0; k + 1 < rows; k++) {
    for (let j = 0; j < m; j++) {
      const j2 = (j + 1) % m;
      const a = k * m + j;
      const b = k * m + j2;
      const c = (k + 1) * m + j2;
      const e = (k + 1) * m + j;
      idx.push(a, b, c, a, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 통 단면의 평평한 판: 'ring' = 벽 단면(잘린 면), 'plate' = 바깥 원에서 열린 틈을 직선으로 막은 모양(작은 끝) */
function voluteCap(kind: 'C' | 'T', phiDeg: number, o: number, d: number, shape: 'ring' | 'plate'): THREE.BufferGeometry {
  let poly: V2[];
  if (shape === 'ring') poly = voluteSection(kind, phiDeg, 20);
  else {
    const a = kind === 'C' ? K.aC(phiDeg) : K.aT(phiDeg);
    const h = K.B2 / 2;
    const dO = Math.asin(h / (a + K.TW));
    poly = [];
    for (let i = 0; i <= 28; i++) {
      const eta = dO + ((2 * PI - 2 * dO) * i) / 28;
      poly.push([K.RV + a - (a + K.TW) * Math.cos(eta), h + (a + K.TW) * Math.sin(eta)]);
    }
  }
  const contour = poly.map(([r, s]) => new THREE.Vector2(r, s));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  const tris: THREE.Vector3[][] = [];
  const pt = (i: number): THREE.Vector3 => polar(o, d, poly[i]![0], poly[i]![1], phiDeg, v3(0, 0, 0));
  for (const f of faces) tris.push([pt(f[0]!), pt(f[1]!), pt(f[2]!)]);
  return trisToGeo(tris);
}

/** 모서리를 둥글게 한 관의 중심선 */
function filletPath(corners: THREE.Vector3[], R: number, seg = 10): THREE.Vector3[] {
  const out: THREE.Vector3[] = [corners[0]!.clone()];
  for (let i = 1; i < corners.length - 1; i++) {
    const p0 = corners[i - 1]!;
    const p1 = corners[i]!;
    const p2 = corners[i + 1]!;
    const a = p0.clone().sub(p1).normalize();
    const b = p2.clone().sub(p1).normalize();
    const cosT = Math.max(-1, Math.min(1, a.dot(b)));
    if (cosT < -0.9999) {
      out.push(p1.clone());
      continue;
    }
    const ang = Math.acos(cosT);
    const t = R / Math.tan(ang / 2);
    const s0 = p1.clone().addScaledVector(a, t);
    const e0 = p1.clone().addScaledVector(b, t);
    const cen = p1.clone().addScaledVector(a.clone().add(b).normalize(), R / Math.sin(ang / 2));
    const v0 = s0.clone().sub(cen);
    const axis = new THREE.Vector3().crossVectors(v0, e0.clone().sub(cen)).normalize();
    const sweepAng = PI - ang;
    for (let k = 0; k <= seg; k++) out.push(cen.clone().add(v0.clone().applyAxisAngle(axis, (sweepAng * k) / seg)));
  }
  out.push(corners[corners.length - 1]!.clone());
  return out;
}
/** 속이 빈 관(안쪽·바깥쪽 면과 양 끝의 고리). 반지름은 자리에 따라 함수로 */
function tubeGeo(path: THREE.Vector3[], rad: (p: THREE.Vector3) => [number, number], M = 28): THREE.BufferGeometry {
  const n = path.length;
  const T: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) T.push(path[Math.min(n - 1, i + 1)]!.clone().sub(path[Math.max(0, i - 1)]!).normalize());
  let N = new THREE.Vector3().crossVectors(T[0]!, Math.abs(T[0]!.z) < 0.9 ? v3(0, 0, 1) : v3(1, 0, 0)).normalize();
  const outer: THREE.Vector3[][] = [];
  const inner: THREE.Vector3[][] = [];
  for (let i = 0; i < n; i++) {
    N = N.clone().addScaledVector(T[i]!, -N.dot(T[i]!)).normalize();
    const B = new THREE.Vector3().crossVectors(T[i]!, N);
    const [ri, ro] = rad(path[i]!);
    const ro_: THREE.Vector3[] = [];
    const ri_: THREE.Vector3[] = [];
    for (let j = 0; j < M; j++) {
      const th = (2 * PI * j) / M;
      const dir = N.clone().multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
      ro_.push(path[i]!.clone().addScaledVector(dir, ro));
      ri_.push(path[i]!.clone().addScaledVector(dir, ri));
    }
    outer.push(ro_);
    inner.push(ri_);
  }
  const tris: THREE.Vector3[][] = [];
  const surf = (rg: THREE.Vector3[][], flip: boolean): void => {
    for (let i = 0; i + 1 < n; i++)
      for (let j = 0; j < M; j++) {
        const j2 = (j + 1) % M;
        const a = rg[i]![j]!;
        const b = rg[i]![j2]!;
        const c = rg[i + 1]![j2]!;
        const e = rg[i + 1]![j]!;
        if (flip) tris.push([a, c, b], [a, e, c]);
        else tris.push([a, b, c], [a, c, e]);
      }
  };
  surf(outer, false);
  surf(inner, true);
  for (const i of [0, n - 1])
    for (let j = 0; j < M; j++) {
      const j2 = (j + 1) % M;
      tris.push([outer[i]![j]!, inner[i]![j]!, outer[i]![j2]!], [inner[i]![j]!, inner[i]![j2]!, outer[i]![j2]!]);
    }
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  for (const t of tris) for (const v of t) pos.push(v.x, v.y, v.z);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 원통 받침(엔진·냉각기) 위쪽이 둥근 통(axis x)에 닿는 안장: 폭 x0~x1, 아래 yb, 위는 중심 (yc, zc) 반지름 R 원의 아래 호보다 ov 만큼 안으로 */
function saddleX(x0: number, x1: number, zc: number, zh: number, yb: number, yc: number, R: number, ov: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  const nn = 12;
  // (X = −z, Y = y) 다각형을 만든 뒤 rotateY(π/2) 로 (x = Z, z = −X) 에 보낸다
  pts.push([-(zc - zh), yb], [-(zc + zh), yb]);
  for (let i = 0; i <= nn; i++) {
    const z = zc + zh - (2 * zh * i) / nn;
    pts.push([-z, yc - Math.sqrt(R * R - (z - zc) * (z - zc)) + ov]);
  }
  const g = extrude(shapeFrom(pts), x1 - x0, 0, 2);
  g.rotateY(PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

// ───────────── 한 번만 만드는 지오메트리(0·1단계 터보가 나눠 쓴다) ─────────────
interface Geos {
  shaft: THREE.BufferGeometry;
  mark: THREE.BufferGeometry;
  tMark: THREE.BufferGeometry;
  cMark: THREE.BufferGeometry;
  tBack: THREE.BufferGeometry;
  tHub: THREE.BufferGeometry;
  tBlades: THREE.BufferGeometry;
  cBack: THREE.BufferGeometry;
  cHub: THREE.BufferGeometry;
  cBlades: THREE.BufferGeometry;
}
const OT = -0.95;
const OC = 0.95;
const hubPts: [number, number][] = [[-0.003, 0], [-0.003, 0.11], [0.16, 0.11], [0.21, 0.07], [0.21, 0]];
const backPts: [number, number][] = [[-0.06, 0], [-0.06, 0.6], [0, 0.6], [0, 0]];
function makeGeos(): Geos {
  return {
    shaft: cylGeo('x', 0.06, -0.89, 0.89, 0, 0, 32),
    // 노란 표시: 축 가운데(x ±0.12)의 둘레 100° 줄(앞쪽 +z 가 가운데) — 도는 것이 눈에 띄게 설계표(x ±0.06, 폭 0.03)보다 키웠다
    mark: revX([[-0.12, 0.0595], [0.12, 0.0595], [0.12, 0.068], [-0.12, 0.068]], 40, 140, 24),
    // 두 바퀴의 둘레(뒤판 가장자리)에 같은 각의 작은 노란 표시(앞에서 볼 때 두 바퀴가 함께 도는지 보이게)
    tMark: revX(sr(OT, -1, [[-0.058, 0.598], [-0.002, 0.598], [-0.002, 0.607], [-0.058, 0.607]]), 70, 110, 16),
    cMark: revX(sr(OC, 1, [[-0.058, 0.598], [-0.002, 0.598], [-0.002, 0.607], [-0.058, 0.607]]), 70, 110, 16),
    tBack: revX(sr(OT, -1, backPts), 0, 360, 96),
    tHub: revX(sr(OT, -1, hubPts), 0, 360, 48),
    tBlades: bladesGeo('T', OT, -1),
    cBack: revX(sr(OC, 1, backPts), 0, 360, 96),
    cHub: revX(sr(OC, 1, hubPts), 0, 360, 48),
    cBlades: bladesGeo('C', OC, 1)
  };
}

/** 앞(흡기) 덮개 단면 (s, r): 안쪽 면 b(r) + 0.012 / 바깥 면 b(r) + 0.052, 가운데 관(r 0.335~0.375, s ~ 1.10)까지 한 덩어리 */
function shroudPts(): [number, number][] {
  const pts: [number, number][] = [];
  const sIn = (r: number): number => K.bOf(r) + 0.012;
  const sOut = (r: number): number => K.bOf(r) + 0.052;
  const rs: number[] = [];
  for (let r = 0.335; r < 0.6 - 1e-9; r += 0.0265) rs.push(r);
  rs.push(0.6);
  for (const r of rs) pts.push([sIn(r), r]);
  pts.push([K.B2, 0.62], [K.B2, R_RIM], [K.B2 + 0.04, R_RIM], [K.B2 + 0.04, 0.62]);
  for (let i = rs.length - 1; i >= 0; i--) {
    const r = rs[i]!;
    if (r >= 0.375 - 1e-9) pts.push([sOut(r), r]);
  }
  pts.push([sOut(0.375), 0.375], [1.1, 0.375], [1.1, 0.335]);
  return pts;
}
/** 뒷벽 단면 (s, r) */
const backWallPts: [number, number][] = [[0, 0.62], [0, R_RIM], [-0.09, R_RIM], [-0.09, R_PLATE], [-0.14, R_PLATE], [-0.14, 0.1], [-0.09, 0.1], [-0.09, 0.62]];

// ───────────── 점(흐름) ─────────────
/** 점이 지나는 길 하나. age 에 따라 자리·색이 정해진다 */
interface Em {
  a0: number;
  a1: number;
  /** 점을 내보내는 시각의 틈(age = k·0.5 + mod(t − t0, 0.5)) */
  t0: number;
  /** 기본 반지름 */
  r: number;
  /** 길의 처음과 끝에서 점이 나타나거나 사라지는 시간 */
  fade: number;
  /** q = 점의 발사 번호(0~15, 8초마다 되풀이) */
  pos: (age: number, q: number, out: number[]) => void;
  col: (age: number, c: THREE.Color) => void;
  /** 자리(out)에 따라 점 크기에 곱하는 0~1(없으면 1) — 1단계에서 잘려 없어진 앞쪽 절반의 점을 숨길 때 */
  gate?: (p: number[]) => number;
}
interface Dots {
  mesh: THREE.InstancedMesh;
  update(t: number): void;
}
const hash01 = (q: number, s: number): number => {
  const x = Math.sin(q * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const sphereUnit = new THREE.SphereGeometry(1, 12, 8);
function makeDots(name: string, ems: Em[]): Dots {
  const info: { em: Em; k: number }[] = [];
  for (const em of ems) {
    const kLo = Math.floor(em.a0 / K.TAU);
    const kHi = Math.ceil(em.a1 / K.TAU);
    for (let k = kLo; k <= kHi; k++) info.push({ em, k });
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false });
  mat.toneMapped = false;
  const im = new THREE.InstancedMesh(sphereUnit, mat, info.length);
  im.name = name;
  im.castShadow = false;
  im.receiveShadow = false;
  im.frustumCulled = false;
  im.renderOrder = 5;
  im.userData.noAO = true;
  setMM(im, { kind: 'flow' });
  const dm = new THREE.Object3D();
  const out = [0, 0, 0];
  const col = new THREE.Color();
  for (let i = 0; i < info.length; i++) im.setColorAt(i, col.setRGB(1, 1, 1));
  const update = (t: number): void => {
    let i = 0;
    for (const { em, k } of info) {
      const m = K.mod(t - em.t0, K.TAU);
      const n0 = Math.floor((t - em.t0) / K.TAU);
      const age = k * K.TAU + m;
      let s = 1e-4;
      if (age >= em.a0 && age <= em.a1) {
        em.pos(age, K.mod(n0 - k, 16), out);
        dm.position.set(out[0]!, out[1]!, out[2]!);
        s = Math.max(1e-4, em.r * Math.min(1, (age - em.a0) / em.fade, (em.a1 - age) / em.fade) * (em.gate ? em.gate(out) : 1));
        em.col(age, col);
        im.setColorAt(i, col);
      }
      dm.scale.setScalar(s);
      dm.updateMatrix();
      im.setMatrixAt(i, dm.matrix);
      i++;
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  return { mesh: im, update };
}

/** 굽은 화살표(시계 반대 방향): 반지름 r, a0 → a1 도 */
function curvedArrowGeo(r: number, a0: number, a1: number): THREE.BufferGeometry {
  const headL = 0.1;
  const headR = 0.045;
  const aEnd = a1 * DEG - (headL * 0.9) / r;
  const arc = new THREE.Shape();
  arc.absarc(0, 0, r + 0.014, a0 * DEG, aEnd, false);
  arc.absarc(0, 0, r - 0.014, aEnd, a0 * DEG, true);
  arc.closePath();
  const ag = extrude(arc, 0.012, 0.003, 24);
  const head = new THREE.ConeGeometry(headR, headL, 16);
  head.rotateZ(-PI / 2);
  head.rotateZ(Math.atan2(Math.cos(aEnd), -Math.sin(aEnd)));
  head.translate(Math.cos(aEnd) * r - (Math.sin(aEnd) * headL) / 2, Math.sin(aEnd) * r + (Math.cos(aEnd) * headL) / 2, 0);
  return merge([ag, head]);
}

/** 곧은 화살표(로컬 +x 로 길이 len, 0 에서 시작) */
function arrowGeo(len: number): THREE.BufferGeometry {
  const headL = 0.09;
  const sg = new THREE.CylinderGeometry(0.016, 0.016, len - headL, 10);
  sg.rotateZ(-PI / 2);
  sg.translate((len - headL) / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, headL, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  return merge([sg, hg]);
}

/** 2단계 단면 그림의 좌표: (r, φ) → 바퀴 중심에서 본 (u, v). 세로로 보이는 각의 변환 X = cx − 0.74 r sinφ, Y = 1.62 + 0.74 r cosφ */
const SC = 0.74;
const scr = (r: number, phiDeg: number): V2 => [-SC * r * Math.sin(phiDeg * DEG), SC * r * Math.cos(phiDeg * DEG)];
/** 2단계 통의 벽 단면(위에서 본 모양): 바깥 곡선 + 작은 끝의 막는 쐐기 + 안쪽 곡선. 바퀴 쪽은 트여 있다 */
function ringPoly(kind: 'C' | 'T'): V2[] {
  const aFn = kind === 'C' ? K.aC : K.aT;
  const big = kind === 'C' ? K.CC1 : K.TT0;
  const small = kind === 'C' ? K.CC0 : K.TT1;
  const N = 126;
  const rIn = (ph: number): number => K.RV + 2 * aFn(ph);
  const pts: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const ph = big + ((small - big) * i) / N;
    pts.push(scr(rIn(ph) + K.TW, ph));
  }
  // 작은 끝의 끝면(반지름 방향 직선)은 혀 모양 벽(tonguePoly)의 둥근 코와 같은 면에서 맞닿는다
  for (let i = 0; i <= N; i++) {
    const ph = small + ((big - small) * i) / N;
    pts.push(scr(rIn(ph), ph));
  }
  return pts;
}
/**
 * 2단계의 혀 모양 벽(칸막이): 접선 관의 안쪽 벽(곧은 띠) + 칸막이 호 + 그 사이를 메운 몸통을 하나의 다각형으로 만든다.
 * 바퀴 쪽 가장자리는 관에서 (r Rv − tw) 호로 시작해 통 바깥벽의 작은 끝(안쪽 반지름 Rv + 2a)에 끝 기울기까지 맞춘 부드러운 곡선으로 이어지고,
 * 관 쪽 끝은 둥근 코(반원)다. 벽이 끊기거나 겹치거나 뾰족하게 꺾이지 않는다.
 */
function tonguePoly(kind: 'C' | 'T'): V2[] {
  const sg = kind === 'C' ? 1 : -1;
  const aFn = kind === 'C' ? K.aC : K.aT;
  const small = kind === 'C' ? K.CC0 : K.TT1;
  const rInAt = (ph: number): number => K.RV + 2 * aFn(ph);
  const rS = rInAt(small);
  const uL = SC * (K.RV - K.TW);
  const uR = SC * K.RV;
  const uC = (uL + uR) / 2;
  const wN = (uR - uL) / 2;
  const vT = sg > 0 ? 3.1 - 1.62 : 0.2 - 1.62;
  const pts: V2[] = [[uR, vT], [uR, 0]];
  for (let i = 1; i < 8; i++) {
    const t = (PI * i) / 8;
    pts.push([uC + wN * Math.cos(t), -sg * wN * Math.sin(t)]);
  }
  pts.push([uL, 0]);
  const dA = 10;
  const dE = 45;
  const rA = K.RV - K.TW;
  const L = dE - dA;
  // 통 안쪽 쪽(흡기는 φ 가 커지는 쪽, 배기는 작아지는 쪽)의 한쪽 차분. 반대쪽은 360° 되감김으로 값이 튄다
  const dr = kind === 'C' ? rInAt(small + 1) - rInAt(small) : rInAt(small) - rInAt(small - 1);
  const m = sg > 0 ? dr : -dr;
  for (let d = 2.5; d <= dE + 1e-9; d += 2.5) {
    let r = rA;
    if (d > dA) {
      const s = (d - dA) / L;
      const s2 = s * s;
      const s3 = s2 * s;
      r = rA * (2 * s3 - 3 * s2 + 1) + rS * (-2 * s3 + 3 * s2) + m * L * (s3 - s2);
    }
    pts.push(scr(r, 270 + sg * d));
  }
  const q = scr(rS + K.TW, small);
  pts.push(q, [uL, q[1] - sg * (uL - q[0])], [uL, vT]);
  return pts;
}

interface Turbo {
  grp: THREE.Group;
  rotor: THREE.Group;
}
interface Variant {
  cut: boolean;
  pre: string;
  /** 배기 관 길이(아래로) · 흡기 관 길이(위로) */
  pipeT: number;
  pipeC: number;
}

export default function buildD039(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));
  const geos = makeGeos();

  // ───────────── 재질 ─────────────
  const mats = {
    steel: steel(),
    bronze: dbl(bronze()),
    housing: dbl(paint(0x9aa8b3, { roughness: 0.5, metalness: 0.5 })),
    peach: dbl(paint(CUT, { roughness: 0.6, metalness: 0 })),
    tWheel: dbl(paint(ORANGE, { roughness: 0.45, metalness: 0.1 })),
    tBlade: dbl(paint(0xff9f3a, { roughness: 0.45, metalness: 0.1 })),
    cWheel: dbl(paint(BLUE, { roughness: 0.45, metalness: 0.1 })),
    cBlade: dbl(paint(0x4a96ee, { roughness: 0.45, metalness: 0.1 })),
    mark: dbl(paint(YELLOW, { roughness: 0.5, metalness: 0 })),
    tBack: dbl(paint(0x7b7068, { roughness: 0.6, metalness: 0.1 })),
    cBack: dbl(paint(0x94a7b5, { roughness: 0.6, metalness: 0.1 })),
    tShroud: dbl(paint(0xd99a65, { roughness: 0.55, metalness: 0.1 })),
    cShroud: dbl(paint(0x75add6, { roughness: 0.55, metalness: 0.1 })),
    tVolute: dbl(paint(0xcf8f58, { roughness: 0.55, metalness: 0.1 })),
    cVolute: dbl(paint(0x6aa0cc, { roughness: 0.55, metalness: 0.1 })),
    tPipe: dbl(paint(0x8c6f5e, { roughness: 0.55, metalness: 0.2 })),
    cPipe: dbl(paint(0xf0a46a, { roughness: 0.55, metalness: 0.1 })),
    tPart: dbl(paint(0xb87a4a, { roughness: 0.6, metalness: 0.1 })),
    cPart: dbl(paint(0x5a8fbb, { roughness: 0.6, metalness: 0.1 }))
  };

  // ───────────── 터보 한 벌(고정 부품 + 도는 부분) ─────────────
  const buildTurbo = (v: Variant): Turbo => {
    const grp = named(new THREE.Group(), `${v.pre}turbo`);
    const a0 = v.cut ? 180 : 0;
    const polys: V2[][] = [];
    const rev = (name: string, pts: V2[], mat: THREE.Material, seg = 96): THREE.Mesh => {
      if (v.cut) polys.push(pts);
      const m = named(mesh(revX(pts, a0, 360, seg), mat), `${v.pre}${name}`);
      grp.add(m);
      return m;
    };
    // 축 받침 통(r 0.10~0.30, x ±0.81)과 청동 축 받침 둘
    rev('bearingHousing', [[-0.81, 0.1], [0.81, 0.1], [0.81, 0.3], [-0.81, 0.3]], mats.housing);
    {
      const pa: V2[] = [[0.3, 0.061], [0.5, 0.061], [0.5, 0.1], [0.3, 0.1]];
      const pb: V2[] = [[-0.5, 0.061], [-0.3, 0.061], [-0.3, 0.1], [-0.5, 0.1]];
      if (v.cut) polys.push(pa, pb);
      grp.add(named(mesh(merge([revX(pa, a0, 360, 48), revX(pb, a0, 360, 48)]), mats.bronze), `${v.pre}bearings`));
    }
    // 뒷벽과 앞 덮개
    rev('turbineBackWall', sr(OT, -1, backWallPts), mats.tBack);
    rev('compressorBackWall', sr(OC, 1, backWallPts), mats.cBack);
    rev('turbineShroud', sr(OT, -1, shroudPts()), mats.tShroud);
    rev('compressorShroud', sr(OC, 1, shroudPts()), mats.cShroud);
    // 달팽이 통(+ 칸막이와 끝판) — 온전한 통과 앞이 잘린 통
    const cut = v.cut;
    const xC = OC + K.B2 / 2;
    const xT = OT - K.B2 / 2;
    const volC = cut ? [voluteSweep('C', 180, 270, OC, 1), voluteSweep('C', 315, 360, OC, 1)] : [voluteSweep('C', K.CC0, K.CC1, OC, 1)];
    const volT = cut ? [voluteSweep('T', 270, 360, OT, -1), voluteSweep('T', 180, 225, OT, -1)] : [voluteSweep('T', K.TT0, K.TT1, OT, -1)];
    grp.add(named(mesh(merge(volC), mats.cVolute), `${v.pre}compressorVolute`));
    grp.add(named(mesh(merge(volT), mats.tVolute), `${v.pre}turbineVolute`));
    grp.add(named(mesh(voluteCap('C', K.CC0, OC, 1, 'plate'), mats.cVolute), `${v.pre}compressorVoluteEnd`));
    grp.add(named(mesh(voluteCap('T', K.TT1, OT, -1, 'plate'), mats.tVolute), `${v.pre}turbineVoluteEnd`));
    const partC = revX(sr(OC, 1, [[0, 0.705], [K.B2, 0.705], [K.B2, K.RV], [0, K.RV]]), 270 + PART_GAP, 315, 48);
    const partT = revX(sr(OT, -1, [[0, 0.705], [K.B2, 0.705], [K.B2, K.RV], [0, K.RV]]), 225, 270 - PART_GAP, 48);
    grp.add(named(mesh(partC, mats.cPart), `${v.pre}compressorPartition`));
    grp.add(named(mesh(partT, mats.tPart), `${v.pre}turbinePartition`));
    // 통과 이어진 관: 배기는 아래에서 위로 들어오고, 흡기는 위로 나간다
    const pT = [v3(xT, -v.pipeT, -(K.RV + 0.24)), v3(xT, 0, -(K.RV + 0.24))];
    const pC = [v3(xC, 0, -(K.RV + 0.28)), v3(xC, v.pipeC, -(K.RV + 0.28))];
    grp.add(named(mesh(tubeGeo(pT, () => [0.24, 0.275], 40), mats.tPipe), `${v.pre}turbineInPipe`));
    grp.add(named(mesh(tubeGeo(pC, () => [0.28, 0.315], 40), mats.cPipe), `${v.pre}compressorOutPipe`));
    if (cut) {
      const gs: THREE.BufferGeometry[] = [capsXR(polys), voluteCap('C', 180, OC, 1, 'ring'), voluteCap('C', 360, OC, 1, 'ring'), voluteCap('T', 180, OT, -1, 'ring'), voluteCap('T', 360, OT, -1, 'ring')];
      const cm = named(mesh(merge(gs), mats.peach), `${v.pre}cutCaps`);
      cm.castShadow = false;
      cm.position.z = 0;
      grp.add(cm);
    }
    // 도는 부분: 축·노란 표시·두 바퀴
    const rotor = named(new THREE.Group(), `${v.pre}rotor`);
    rotor.add(named(mesh(geos.shaft, mats.steel), `${v.pre}turboShaft`));
    rotor.add(named(mesh(geos.mark, mats.mark), `${v.pre}shaftMark`));
    rotor.add(named(mesh(geos.tMark, mats.mark), `${v.pre}turbineRimMark`));
    rotor.add(named(mesh(geos.cMark, mats.mark), `${v.pre}compressorRimMark`));
    rotor.add(named(mesh(geos.tBack, mats.tWheel), `${v.pre}turbineBack`));
    rotor.add(named(mesh(geos.tHub, mats.tWheel), `${v.pre}turbineHub`));
    rotor.add(named(mesh(geos.tBlades, mats.tBlade), `${v.pre}turbineBlades`));
    rotor.add(named(mesh(geos.cBack, mats.cWheel), `${v.pre}compressorBack`));
    rotor.add(named(mesh(geos.cHub, mats.cWheel), `${v.pre}compressorHub`));
    rotor.add(named(mesh(geos.cBlades, mats.cBlade), `${v.pre}compressorBlades`));
    grp.add(rotor);
    return { grp, rotor };
  };

  const T0 = buildTurbo({ cut: false, pre: 's0_', pipeT: 1.38, pipeC: 1.1 });
  const T1 = buildTurbo({ cut: true, pre: 's1_', pipeT: K.PIPE_LEN, pipeC: K.PIPE_LEN });
  T0.grp.position.set(-0.55, 1.95, 0.55);
  T0.grp.scale.setScalar(0.5);
  T1.grp.position.set(0, 1.72, 0);
  g.add(T0.grp, T1.grp);
  // 1단계 축 받침 기둥(바닥 y 0.18 ~ 축 받침 통의 가장 아래 y 1.42): 윗면은 통의 둥근 면을 따른다
  {
    const sg = saddleX(-0.12, 0.12, -0.0415, 0.0385, 0.18 - 1.72, 0, 0.3, 0.003);
    T1.grp.add(named(mesh(sg, paint(0x6f7f8a, { roughness: 0.6, metalness: 0.2 })), 's1_bearingSupport'));
  }

  // ═════════════ 0단계: 엔진·관·중간 냉각기(세계 좌표) ═════════════
  const engineG = named(new THREE.Group(), 'engineLayout');
  g.add(engineG);
  const steelMat = dbl(paint(0x8b99a4, { roughness: 0.45, metalness: 0.5 }));
  const pipeMat = (c: number): THREE.Material => dbl(paint(c, { roughness: 0.55, metalness: 0.15 }));
  engineG.add(named(mesh(boxGeo(-1.7, 0.3, 0.18, 1.15, -1.3, -0.15), paint(0x607889, { roughness: 0.55, metalness: 0.3 })), 'engineBody'));
  {
    const cyl: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) cyl.push(cylGeo('y', 0.15, 1.148, 1.19, -1.45 + 0.42 * i, -0.72, 40));
    engineG.add(named(mesh(merge(cyl), paint(0x4d6272, { roughness: 0.5, metalness: 0.4 })), 'engineCylinders'));
    // 이음판: 배기는 앞면(z −0.15 ~ −0.12), 흡기는 오른쪽 면(x 0.30 ~ 0.33). 안쪽 r 0.1215(관 r 0.12 보다 아주 조금 크게), 바깥쪽 r 0.18
    const fl = (): THREE.BufferGeometry => revX([[0, 0.1215], [0.03, 0.1215], [0.03, 0.18], [0, 0.18]], 0, 360, 40);
    const fz = fl().rotateY(-PI / 2);
    fz.translate(-1.046, 0.75, -0.15);
    const fx = fl();
    fx.translate(0.3, 0.65, -0.35);
    engineG.add(named(mesh(merge([fz, fx]), steelMat), 'engineFlanges'));
  }
  // 관: 배기 관(엔진 → 터보), 뜨거운 공기 관(터보 → 냉각기), 식은 공기 관(냉각기 → 엔진)
  const exCorners = [v3(-1.046, 0.75, -0.15), v3(-1.046, 0.75, 0.06), v3(-1.046, 1.2, 0.06), v3(-1.046, 1.26, 0.06)];
  const exPath = filletPath(exCorners, 0.18);
  engineG.add(
    named(
      mesh(
        tubeGeo(exPath, (p) => {
          const u = Math.min(1, Math.max(0, (p.y - 1.2) / 0.06));
          return [0.1 + 0.02 * u, 0.12 + 0.0175 * u];
        }),
        pipeMat(0x8c6f5e)
      ),
      'exhaustPipe'
    )
  );
  const hotCorners = [v3(-0.054167, 2.5, 0.04), v3(-0.054167, 2.56, 0.04), v3(-0.054167, 2.85, 0.04), v3(1.55, 2.85, 0.04), v3(1.55, 2.2, 0.04)];
  const hotPath = filletPath(hotCorners, 0.24);
  engineG.add(
    named(
      mesh(
        tubeGeo(hotPath, (p) => {
          const u = Math.min(1, Math.max(0, (p.y - 2.5) / 0.06));
          return [0.14 - 0.04 * u, 0.1575 - 0.0375 * u];
        }),
        pipeMat(0xf0a46a)
      ),
      'hotAirPipe'
    )
  );
  const coolCorners = [v3(1.55, 1.2, 0.04), v3(1.55, 0.65, 0.04), v3(1.55, 0.65, -0.35), v3(0.3, 0.65, -0.35)];
  const coolPath = filletPath(coolCorners, 0.19);
  engineG.add(named(mesh(tubeGeo(coolPath, () => [0.1, 0.12]), pipeMat(0x6babdc)), 'coolAirPipe'));
  // 중간 냉각기: 위·아래 탱크, 세로 관 6개, 얇은 판 9장(관이 지나는 구멍), 다리 둘
  {
    const ic = named(new THREE.Group(), 'intercooler');
    ic.add(named(mesh(merge([boxGeo(1.2, 1.9, 2.06, 2.2, -0.1, 0.18), boxGeo(1.2, 1.9, 1.2, 1.34, -0.1, 0.18)]), paint(0x7f93a0, { roughness: 0.5, metalness: 0.4 })), 'coolerTanks'));
    // 세로 관은 속이 비어(안쪽 r 0.028) 점이 그 속을 지난다
    const tubes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) tubes.push(tubeGeo([v3(1.3 + 0.1 * i, 1.335, 0.04), v3(1.3 + 0.1 * i, 2.065, 0.04)], () => [0.028, 0.035], 20));
    ic.add(named(mesh(merge(tubes), paint(0xb8c4cc, { roughness: 0.4, metalness: 0.6 })), 'coolerTubes'));
    const plateShape = (): THREE.Shape => {
      const s = shapeFrom([[1.23, -0.16], [1.87, -0.16], [1.87, 0.08], [1.23, 0.08]]);
      for (let i = 0; i < 6; i++) s.holes.push(circlePath(1.3 + 0.1 * i, -0.04, 0.0355));
      return s;
    };
    const plates: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) {
      const pg = extrude(plateShape(), 0.015, 0, 20);
      pg.rotateX(-PI / 2);
      pg.translate(0, 1.34 + (0.72 * (k + 1)) / 10, 0);
      plates.push(pg);
    }
    ic.add(named(mesh(merge(plates), paint(0x9fb0ba, { roughness: 0.45, metalness: 0.5 })), 'coolerPlates'));
    ic.add(named(mesh(merge([boxGeo(1.22, 1.28, 0.18, 1.2, 0, 0.08), boxGeo(1.82, 1.88, 0.18, 1.2, 0, 0.08)]), paint(0x5d6f7c, { roughness: 0.6, metalness: 0.3 })), 'coolerLegs'));
    engineG.add(ic);
  }
  // 터보 기둥(0단계): 바닥 y 0.18 ~ 축 받침 통의 가장 아래 y 1.80
  engineG.add(named(mesh(saddleX(-0.61, -0.49, 0.55, 0.06, 0.18, 1.95, 0.15, 0.002), paint(0x6f7f8a, { roughness: 0.6, metalness: 0.2 })), 'turboPost'));

  // ═════════════ 점(흐름) ═════════════
  const cBlue = new THREE.Color(0x2386d8);
  const cHot = new THREE.Color(0xf2a13a);
  const cCool = new THREE.Color(0x1764b5);
  const cRed = new THREE.Color(0xe03a2e);
  const lerpC = (c: THREE.Color, a: THREE.Color, b: THREE.Color, u: number): void => {
    c.copy(a).lerp(b, Math.min(1, Math.max(0, u)));
  };
  const path3 = (a: THREE.Vector3[]): number[][] => a.map((p) => [p.x, p.y, p.z]);
  // 0단계: 곧은 길 여섯
  const polyEm = (pts: number[][], speed: number, r: number, col: (u: number, c: THREE.Color) => void, scatter?: (x: number) => number): Em => {
    const pl = K.polyline(pts);
    const a1 = pl.len / speed;
    return {
      a0: 0,
      a1,
      t0: 0,
      r,
      fade: 0.06,
      pos: (age, q, out) => {
        K.polyAt(pl, speed * age, out);
        if (scatter) {
          const amp = scatter(out[0]!);
          if (amp > 0) {
            const ang = 2 * PI * hash01(q, 1);
            const rad = amp * Math.sqrt(hash01(q, 2));
            out[1] = out[1]! + rad * Math.cos(ang);
            out[2] = out[2]! + rad * Math.sin(ang);
          }
        }
      },
      col: (age, c) => col(age / a1, c)
    };
  };
  // 배기 관의 처음 0.05 는 엔진 안으로 숨는다(점이 엔진 면에 박히지 않게 곡선이 시작하는 자리부터)
  const exTo = path3(exPath).slice(1);
  exTo.push([-1.046, 1.95, 0.06]);
  const hotTo = [[-0.054167, 1.95, 0.04], ...path3(hotPath)];
  // 식은 공기 관의 끝은 엔진 면(x 0.30)에서 0.045 앞에서 멈춘다(숨는 구간)
  const coolTo = path3(coolPath);
  coolTo[coolTo.length - 1] = [0.345, 0.65, -0.35];
  // 냉각기 탱크 면에서 0.05 떨어진 곳에서 나오고 들어간다(점이 탱크에 박히지 않게)
  coolTo[0] = [1.55, 1.15, 0.04];
  hotTo[hotTo.length - 1] = [1.55, 2.25, 0.04];
  const dots0 = makeDots('dots0', [
    polyEm(exTo, 0.5, 0.033, (_u, c) => c.copy(cRed)),
    // 새 공기는 흡기 쪽 중앙 관 끝(허브 끝 x 0.03 바로 앞 x 0.075)까지, 배기는 허브 끝 바로 뒤 x −1.18 부터
    polyEm([[1.0, 1.95, 0.55], [0.075, 1.95, 0.55]], 0.4, 0.033, (_u, c) => c.copy(cBlue), (x) => 0.28 * Math.min(1, Math.max(0, (x - 0.475) / 0.5))),
    polyEm([[-1.18, 1.95, 0.55], [-2.05, 1.95, 0.55]], 0.4, 0.033, (_u, c) => c.copy(cRed), (x) => 0.28 * Math.min(1, Math.max(0, (-1.575 - x) / 0.5))),
    polyEm(hotTo, 0.26, 0.033, (_u, c) => c.copy(cHot)),
    polyEm(coolTo, 0.22, 0.033, (_u, c) => c.copy(cCool)),
    // 냉각기 속: 관 여섯 개 각각을 위 → 아래로(주황 → 파랑)
    ...[0, 1, 2, 3, 4, 5].map((i) => polyEm([[1.3 + 0.1 * i, 2.05, 0.04], [1.3 + 0.1 * i, 1.35, 0.04]], 0.24, 0.022, (u, c) => lerpC(c, cHot, cCool, u)))
  ]);
  g.add(dots0.mesh);

  // 1단계: 흡기 넷, 배기 넷(터보 로컬 좌표). 점의 반지름은 통의 바깥 벽까지의 거리에 맞춰 줄인다
  const wheelPass = K.WHEEL_TIME + K.GAP_TIME;
  const emFromPath = (P: K.FlowPath, baseR: number, scale: number, fade: number, map: (p: number[], out: number[]) => void): Em => {
    const tmp = [0, 0, 0];
    return {
      a0: P.a0,
      a1: P.a1,
      t0: P.t0,
      r: Math.max(0.01, Math.min(baseR, 0.85 * P.margin * scale)),
      fade,
      pos: (age, _q, out) => {
        P.at(age, tmp);
        map(tmp, out);
      },
      col: (age, c) => {
        if (P.kind === 'C') lerpC(c, cBlue, cHot, age / wheelPass);
        else c.copy(cRed);
      }
    };
  };
  const id3 = (p: number[], out: number[]): void => {
    out[0] = p[0]!;
    out[1] = p[1]!;
    out[2] = p[2]!;
  };
  const opC1: K.FlowOpts = { eye: 'axial', pipeLen: K.PIPE_LEN, o: OC, d: 1 };
  const opT1: K.FlowOpts = { eye: 'axial', pipeLen: K.PIPE_LEN, o: OT, d: -1 };
  const em1: Em[] = [];
  // 1단계는 앞쪽 절반(z > 0)이 잘려 있다. 점이 잘린 면 뒤(z ≤ 0)에서 도는 길을 골라(들어오는 관·날개·틈·통의 열린 단면이 이어져 보이게),
  // 바퀴 둘레 밖에서 z > 0 로 나간 점은 크기를 줄여 숨기고(경계 z ±0.03), 나머지는 깊이 검사로 벽 뒤에서는 자연스럽게 가려진다.
  const cutGate = (p: number[]): number => {
    const r = Math.hypot(p[1]!, p[2]!);
    if (r > 0.3 && r < 0.62 && Math.abs(p[0]!) < 1.14) return 1;
    return Math.min(1, Math.max(0, (0.03 - p[2]!) / 0.06));
  };
  for (const pj of [165, 185, 205, 225, 245]) {
    const e = emFromPath(K.pathCompressor(pj, opC1), 0.024, 1, 0.1, id3);
    e.gate = cutGate;
    em1.push(e);
  }
  for (const pj of [-70, -50, -30, -10, 10, 30]) {
    const e = emFromPath(K.pathTurbine(pj, opT1), 0.024, 1, 0.1, id3);
    e.gate = cutGate;
    em1.push(e);
  }
  const dots1 = makeDots('dots1', em1);
  (dots1.mesh.material as THREE.MeshBasicMaterial).depthTest = true;
  dots1.mesh.renderOrder = 5;
  T1.grp.add(dots1.mesh);

  // ═════════════ 2단계: 같은 쪽에서 본 두 단면 ═════════════
  const secG = named(new THREE.Group(), 'flowSection');
  g.add(secG);
  const CY = 1.62;
  const CXT = -1.1;
  const CXC = 1.1;
  const peachMat = dbl(paint(CUT, { roughness: 0.6, metalness: 0 }));
  const sideT = dbl(paint(0xc16d10, { roughness: 0.6, metalness: 0.1 }));
  const sideC = dbl(paint(0x1f5fa8, { roughness: 0.6, metalness: 0.1 }));
  secG.add(named(mesh(boxGeo(-2.12, 2.12, 0.18, 3.2, -0.36, -0.3), paint(0x526773, { roughness: 0.7, metalness: 0 })), 'sectionPlate'));
  const extMesh = (name: string, poly: V2[], cx: number, side: THREE.Material): THREE.Mesh => {
    const eg = new THREE.ExtrudeGeometry(shapeFrom(poly), { depth: 0.2, bevelEnabled: false, curveSegments: 1, steps: 1 });
    eg.translate(cx, CY, -0.3);
    const m = new THREE.Mesh(eg, [peachMat, side]);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const stripMesh = (name: string, x0: number, x1: number, y0: number, y1: number, side: THREE.Material): THREE.Mesh => {
    const bg = boxGeo(x0, x1, y0, y1, -0.3, -0.1);
    const m = new THREE.Mesh(bg, [side, side, side, side, peachMat, side]);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  secG.add(extMesh('sectionHousingT', ringPoly('T'), CXT, sideT));
  secG.add(extMesh('sectionHousingC', ringPoly('C'), CXC, sideC));
  // 혀 모양 벽: 접선 관의 안쪽 벽 + 칸막이 + 둥근 코가 하나(위 tonguePoly)
  secG.add(extMesh('sectionTongueT', tonguePoly('T'), CXT, sideT));
  secG.add(extMesh('sectionTongueC', tonguePoly('C'), CXC, sideC));
  {
    const wT = SC * K.TW;
    // 이음관 바깥 벽(두께 0.74·tw): 흡기는 위로(y 3.10), 배기는 아래로(y 0.20)
    secG.add(stripMesh('sectionPipeOutC', CXC + SC * (K.RV + 0.56), CXC + SC * (K.RV + 0.56) + wT, CY, 3.1, sideC));
    secG.add(stripMesh('sectionPipeOutT', CXT + SC * (K.RV + 0.48), CXT + SC * (K.RV + 0.48) + wT, 0.2, CY, sideT));
  }
  // 바퀴(축 z, 앞은 +z): 뒤판(r 0.444)+허브(r 0.08), 안쪽 구멍 r 0.051, 날개 8장, 노란 표시, 힘 화살표, 도는 방향 화살표
  const secPinMat = steel();
  const secRotors: THREE.Group[] = [];
  const mkSecRotor = (kind: 'C' | 'T', cx: number): THREE.Group => {
    const rg = named(new THREE.Group(), kind === 'C' ? 's2_rotorC' : 's2_rotorT');
    rg.position.set(cx, CY, 0);
    const body = lathe(
      [[0.051, -0.285], [SC * K.R2, -0.285], [SC * K.R2, -0.245], [0.08, -0.245], [0.08, -0.1], [0.051, -0.1]],
      64
    ).rotateX(PI / 2);
    rg.add(named(mesh(body, paint(kind === 'C' ? BLUE : ORANGE, { roughness: 0.45, metalness: 0.1 })), `${rg.name}Body`));
    // 날개: 중심선 ±0.011, z −0.248 ~ −0.10
    const cen = K.bladeCenter(kind, 17).map(({ r, phi }) => scr(r, phi / DEG));
    const L: V2[] = [];
    const Rr: V2[] = [];
    for (let i = 0; i < cen.length; i++) {
      const a = cen[Math.max(0, i - 1)]!;
      const b = cen[Math.min(cen.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / l;
      const ny = (b[0] - a[0]) / l;
      L.push([cen[i]![0] + nx * 0.011, cen[i]![1] + ny * 0.011]);
      Rr.push([cen[i]![0] - nx * 0.011, cen[i]![1] - ny * 0.011]);
    }
    const bl = extrude(shapeFrom([...L, ...Rr.reverse()]), 0.148, 0, 2);
    bl.translate(0, 0, -0.174);
    const bls: THREE.BufferGeometry[] = [];
    for (let i = 0; i < K.NBLADE; i++) bls.push(bl.clone().rotateZ(i * 45 * DEG));
    bl.dispose();
    rg.add(named(mesh(merge(bls), paint(kind === 'C' ? 0x4a96ee : 0xff9f3a, { roughness: 0.45, metalness: 0.1 })), `${rg.name}Blades`));
    // 노란 표시: 한 날개의 바깥쪽 끝 가까이(날개를 따라 긴 쪽)
    {
      const rm = 0.55;
      const phiM = (kind === 'C' ? K.phiC(rm) : K.phiT(rm)) / DEG;
      const [u, v] = scr(rm, phiM);
      const eps = 0.01;
      const [u2, v2] = scr(rm + eps, (kind === 'C' ? K.phiC(rm + eps) : K.phiT(rm + eps)) / DEG);
      const ang = Math.atan2(v2 - v, u2 - u);
      const mk = boxGeo(-0.03, 0.03, -0.0175, 0.0175, -0.1005, -0.088);
      mk.rotateZ(ang);
      mk.translate(u, v, 0);
      const mm = named(mesh(mk, mats.mark), `${rg.name}Mark`);
      mm.castShadow = false;
      rg.add(mm);
    }
    secG.add(rg);
    secRotors.push(rg);
    return rg;
  };
  const rotT = mkSecRotor('T', CXT);
  const rotC = mkSecRotor('C', CXC);
  for (const cx of [CXT, CXC]) {
    const pin = cylGeo('z', 0.05, -0.3, -0.22, cx, CY, 24);
    secG.add(named(mesh(pin, secPinMat), cx < 0 ? 's2_pinT' : 's2_pinC'));
  }
  // 화살표(깊이 검사를 끄고 나중에 그린다, 겹쳐 그리는 층)
  const arrMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const mkArrow = (name: string, geo: THREE.BufferGeometry, color: number): THREE.Mesh => {
    const m = named(mesh(geo, arrMat(color)), name);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    m.layers.set(1);
    m.userData.noAO = true;
    setMM(m, { kind: 'arrow' });
    return m;
  };
  {
    // 가스가 날개를 미는 힘: 배기 바퀴, 바깥쪽 날개 끝의 앞쪽(φ 가 커지는 쪽)에서 접선 방향으로
    const gas = mkArrow('gasPush', arrowGeo(0.25), 0xe03a2e);
    {
      const ph = 14 * DEG;
      const [u, v] = scr(0.62, 14);
      // 접선(φ 가 커지는 방향) = d/dφ (−sinφ, cosφ)
      gas.position.set(u, v, -0.06);
      gas.rotation.z = Math.atan2(-Math.sin(ph), -Math.cos(ph));
    }
    rotT.add(gas);
    // 날개가 공기를 미는 힘: 흡기 바퀴, 날개 가운데에서 같은 회전 방향으로
    const air = mkArrow('airPush', arrowGeo(0.25), 0x2fae5a);
    {
      const rr = 0.5;
      const ph = K.phiC(rr) + 10 * DEG;
      const [u, v] = scr(rr, ph / DEG);
      air.position.set(u, v, -0.06);
      air.rotation.z = Math.atan2(-Math.sin(ph), -Math.cos(ph));
    }
    rotC.add(air);
    for (const cx of [CXT, CXC]) {
      const ra = mkArrow(cx < 0 ? 'spinArrowT' : 'spinArrowC', curvedArrowGeo(0.165, 20, 275), YELLOW);
      ra.position.set(cx, CY, -0.09);
      secG.add(ra);
    }
  }
  // 점: 열두 길씩. z −0.09, 단면 위(바퀴·통 앞)
  const em2: Em[] = [];
  const mapSec = (cx: number) => (p: number[], out: number[]): void => {
    out[0] = cx - SC * p[2]!;
    out[1] = CY + SC * p[1]!;
    out[2] = -0.09;
  };
  const opC2: K.FlowOpts = { eye: 'radial', pipeLen: 2.0, o: 0, d: 1 };
  const opT2: K.FlowOpts = { eye: 'radial', pipeLen: (CY - 0.2) / SC, o: 0, d: 1 };
  for (let j = 0; j < 12; j++) {
    em2.push(emFromPath(K.pathCompressor(K.CC0 + ((j + 0.5) * 315) / 12, opC2), 0.022, SC, 0.1, mapSec(CXC)));
    em2.push(emFromPath(K.pathTurbine(K.TT0 + ((j + 0.5) * 315) / 12, opT2), 0.022, SC, 0.1, mapSec(CXT)));
  }
  const dots2 = makeDots('dots2', em2);
  secG.add(dots2.mesh);

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagGroups: THREE.Group[][] = [[], [], []];
  const addTag = (st: number, text: string, p: [number, number, number], target: string | null, sc: number, still = false): void => {
    const w = named(new THREE.Group(), `tag${st}_${tagGroups[st]!.length}`);
    w.position.set(...p);
    w.scale.set(sc, sc, 1);
    const sp = tag(text, v3(0, 0, 0));
    if (still) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, target === null ? noLeader : target));
    tagRoot.add(w);
    tagGroups[st]!.push(w);
  };
  // 0단계
  addTag(0, '배기 쪽 달팽이 통', [-1.05, 2.9, 0.55], 's0_turbineVolute', 0.65);
  addTag(0, '흡기 쪽 달팽이 통', [0.35, 1.22, 1.0], 's0_compressorVolute', 0.65);
  addTag(0, '엔진', [-1.35, 0.4, 0.2], 'engineBody', 0.7);
  addTag(0, '중간 냉각기', [1.75, 0.98, 0.4], 'intercooler', 0.65);
  addTag(0, '배기가스', [-1.75, 1.62, 0.6], null, 0.65);
  addTag(0, '새 공기', [0.85, 2.3, 0.6], null, 0.65);
  addTag(0, '뜨거워진 압축 공기', [0.72, 3.12, 0.5], 'hotAirPipe', 0.6);
  addTag(0, '식은 압축 공기', [0.85, 0.4, 0.1], 'coolAirPipe', 0.6);
  // 1단계
  addTag(1, '배기 쪽 날개 바퀴', [-1.0, 0.62, 0.7], 's1_turbineBack', 0.55, true);
  addTag(1, '흡기 쪽 날개 바퀴', [1.0, 0.62, 0.7], 's1_compressorBack', 0.55, true);
  addTag(1, '이음 축', [0, 2.25, 0.4], 's1_turboShaft', 0.55, true);
  addTag(1, '축 받침', [0.5, 1.22, 0.5], 's1_bearingHousing', 0.55);
  addTag(1, '배기 쪽 달팽이 통', [-1.0, 3.12, 0], 's1_turbineVolute', 0.55);
  addTag(1, '흡기 쪽 달팽이 통', [0.8, 3.22, 0], 's1_compressorVolute', 0.55);
  addTag(1, '나가는 배기가스', [-1.82, 2.25, 0.2], null, 0.48);
  addTag(1, '들어오는 새 공기', [1.85, 2.25, 0.2], null, 0.48);
  // 2단계
  addTag(2, '배기 쪽 날개 바퀴', [-1.15, 2.83, 0], 's2_rotorT', 0.5, true);
  addTag(2, '흡기 쪽 날개 바퀴', [0.7, 2.83, 0], 's2_rotorC', 0.5, true);
  addTag(2, '둘레로 들어감', [-0.95, 0.45, 0], null, 0.5);
  addTag(2, '가운데로 나감', [-1.1, 1.62, 0.2], null, 0.42);
  addTag(2, '가운데로 들어옴', [1.1, 1.62, 0.2], null, 0.42);
  addTag(2, '둘레로 나감', [1.72, 3.08, 0], null, 0.48);

  // ═════════════ 단계·그리기 ═════════════
  let tm = 0;
  let stage = 0;
  const apply = (): void => {
    const t = K.mod(tm, K.PERIOD);
    const ang = K.OMEGA * t;
    if (stage === 0) {
      T0.rotor.rotation.x = ang;
      dots0.update(t);
    } else if (stage === 1) {
      T1.rotor.rotation.x = ang;
      dots1.update(t);
    } else {
      for (const r of secRotors) r.rotation.z = ang;
      dots2.update(t);
    }
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    engineG.visible = stage === 0;
    T0.grp.visible = stage === 0;
    dots0.mesh.visible = stage === 0;
    T1.grp.visible = stage === 1;
    secG.visible = stage === 2;
    tagGroups.forEach((arr, s) => arr.forEach((w) => (w.visible = s === stage)));
    apply();
  };
  setStage(0);

  // ═════════════ 화면 글 ═════════════
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '두 바퀴의 연결', value: '같은 축으로 이어짐' });
    out.push({ label: '도는 방향', value: '둘 다 같은 방향' });
    if (stage === 0) out.push({ label: '뜨거워진 압축 공기', value: '중간 냉각기를 지나 엔진으로 감' });
    if (stage === 2) {
      out.push({ label: '날개 수', value: '각 바퀴에 8장(모형)' });
      out.push({ label: '빨간 화살표', value: '배기가스가 날개를 미는 힘' });
      out.push({ label: '초록 화살표', value: '날개가 공기를 미는 힘' });
    }
    if (stage === 0) out.push({ label: '원리', value: '압축된 공기는 뜨거워져요. 중간 냉각기는 바깥 공기로 열을 내보내고 눌린 공기를 더 촘촘하게 해 엔진으로 보내요.' });
    else if (stage === 1) out.push({ label: '원리', value: '배기가스가 한쪽 바퀴를 돌리면 축을 따라 반대쪽 바퀴도 돌아 새 공기를 눌러요. 배기 쪽의 압력도 올라가므로 에너지를 공짜로 얻는 것은 아니에요.' });
    else out.push({ label: '원리', value: '두 바퀴는 같은 방향으로 돌아요. 배기가스는 둘레에서 가운데로, 새 공기는 가운데에서 둘레로 가며, 날개는 흐름에 맞게 휘어 있어요.' });
    out.push({
      label: '메모',
      value:
        stage === 1
          ? '실제보다 크고 아주 느리게 그렸어요. 앞쪽을 잘라 낸 그림이라, 통 속을 도는 나머지 흐름은 “날개와 흐름”에서 봐요. 날개는 앞뒤로 비틀린 부분을 빼고 여덟 장으로 줄였어요.'
          : '실제보다 크고 아주 느리게 그렸어요. 날개는 앞뒤로 비틀린 부분을 빼고 여덟 장으로 줄였어요. 두 바퀴를 나란히 놓은 단면도 모두 흡기 쪽에서 본 거예요.'
    });
    out.push({ label: '메모', value: '배기가스를 바퀴에 보내는 우회 밸브는 뺐어요. 실제로는 이 밸브로 가스 일부를 다른 길로 보내 바퀴가 너무 빨라지는 것을 막을 수 있어요.' });
    out.push({ label: '메모', value: '배기 쪽의 압력이 높아지면 엔진이 가스를 내보내는 일이 늘 수 있어요. 점의 간격과 빠르기는 실제 압력을 재는 숫자가 아니에요. 축 받침의 기름과 엔진 속은 뺐어요.' });
    return out;
  };

  const views = [
    { pos: [0.9, 2.75, 6.1] as [number, number, number], target: [-0.1, 1.45, 0] as [number, number, number] },
    { pos: [0, 2.05, 5.5] as [number, number, number], target: [0, 1.72, 0] as [number, number, number] },
    { pos: [0, 1.75, 5.2] as [number, number, number], target: [0, 1.66, -0.2] as [number, number, number] }
  ];
  return {
    group: g,
    stages: [
      { id: 'flow', label: '공기의 전체 길', hint: '새 공기가 눌리고 냉각기를 지나 엔진으로 가요. 빨간 배기가스는 다른 길로 바퀴를 돌려요.', view: views[0]! },
      { id: 'inside', label: '같은 축의 두 바퀴', hint: '주황 바퀴와 파랑 바퀴는 같은 축에 있어요. 노란 축의 표시를 보며 두 바퀴가 함께 도는지 보세요.', view: views[1]! },
      { id: 'blades', label: '날개와 흐름', hint: '둘 다 같은 쪽에서 본 그림이에요. 배기가스는 가운데로, 새 공기는 둘레로 나가는지 비교하세요.', view: views[2]! }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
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
