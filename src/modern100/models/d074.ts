// 074 플라스틱 사출기 — 돌아가는 나사가 알갱이를 녹여 앞에 모으며 뒤로 물러나고, 막는 고리가 닫히면 나사가 앞으로 밀려 녹은 플라스틱을 틀에 쏜다.
// 더 눌러 채운 뒤 식히는 동안 나사는 다시 돌며 다음 양을 모으고, 틀이 열리면 핀이 그릇을 밀어내 벨트로 보낸다.
// 설계표 docs/modern100-sheets/074.md · 식은 kit/k074.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초). 조작 칸은 없다.
// 좌표: machine 그룹(scale .78, 위치 (.23, 1.75, 0))의 로컬. 나사 축이 x, 앞이 +x, 카메라가 +z 쪽. 1~3 단계는 z ≤ 0 인 뒤쪽 반만 남긴 모양.
// 회전체는 [x, r] 의 닫힌 단면을 revSolid 로 직접 돌려 만든다(각 φ: y = r cos φ, z = r sin φ, 뒤쪽 반은 φ = π ~ 2π).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k074';

const PI = Math.PI;
const TAU = PI * 2;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

type Prof = readonly (readonly [number, number])[];

// ───────────── 회전체(닫힌 단면을 φ 범위만큼 돌린다) ─────────────
interface RevOut {
  body: THREE.BufferGeometry;
  /** φ = a0 쪽 자른 면(없으면 null) */
  cap0: THREE.BufferGeometry | null;
  /** φ = a1 쪽 자른 면 */
  cap1: THREE.BufferGeometry | null;
}

/** 삼각형의 앞면이 e 쪽이 되게 인덱스를 넣는다 */
function pushTri(idx: number[], pos: number[], a: number, b: number, c: number, ex: number, ey: number, ez: number): void {
  const ux = pos[b * 3]! - pos[a * 3]!;
  const uy = pos[b * 3 + 1]! - pos[a * 3 + 1]!;
  const uz = pos[b * 3 + 2]! - pos[a * 3 + 2]!;
  const wx = pos[c * 3]! - pos[a * 3]!;
  const wy = pos[c * 3 + 1]! - pos[a * 3 + 1]!;
  const wz = pos[c * 3 + 2]! - pos[a * 3 + 2]!;
  const nx = uy * wz - uz * wy;
  const ny = uz * wx - ux * wz;
  const nz = ux * wy - uy * wx;
  if (nx * ex + ny * ey + nz * ez >= 0) idx.push(a, b, c);
  else idx.push(a, c, b);
}

function bufGeo(pos: number[], nor: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** [x, r] 의 닫힌 단면을 x 축 둘레로 a0 ~ a1(라디안) 돌린다. 단면의 변마다 따로 정점을 두어 모서리는 날카롭게, 둘레는 매끈하게 */
function revSolid(profile: Prof, a0: number, a1: number, segs: number): RevOut {
  const pts: [number, number][] = profile.map(([x, r]) => [x, Math.max(0, r)] as [number, number]);
  const f0 = pts[0]!;
  const l0 = pts[pts.length - 1]!;
  if (pts.length > 2 && Math.abs(f0[0] - l0[0]) < 1e-12 && Math.abs(f0[1] - l0[1]) < 1e-12) pts.pop();
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    area += p[0] * q[1] - q[0] * p[1];
  }
  const sg = area >= 0 ? 1 : -1;
  const full = a1 - a0 >= TAU - 1e-9;
  const ns = Math.max(3, Math.round((segs * (a1 - a0)) / TAU));
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    const dx = q[0] - p[0];
    const dr = q[1] - p[1];
    const len = Math.hypot(dx, dr);
    if (len < 1e-12 || (p[1] < 1e-9 && q[1] < 1e-9)) continue;
    const nx = (sg * dr) / len;
    const nr = (-sg * dx) / len;
    const base = pos.length / 3;
    for (let k = 0; k <= ns; k++) {
      const a = a0 + ((a1 - a0) * k) / ns;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(p[0], p[1] * c, p[1] * s, q[0], q[1] * c, q[1] * s);
      nor.push(nx, nr * c, nr * s, nx, nr * c, nr * s);
    }
    for (let k = 0; k < ns; k++) {
      const a = base + 2 * k;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      for (const t of [[a, b, c], [a, c, d]] as const) {
        let ex = 0;
        let ey = 0;
        let ez = 0;
        for (const v of t) {
          ex += nor[v * 3]!;
          ey += nor[v * 3 + 1]!;
          ez += nor[v * 3 + 2]!;
        }
        pushTri(idx, pos, t[0], t[1], t[2], ex, ey, ez);
      }
    }
  }
  const body = bufGeo(pos, nor, idx);
  let cap0: THREE.BufferGeometry | null = null;
  let cap1: THREE.BufferGeometry | null = null;
  if (!full) {
    const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const end of [0, 1] as const) {
      const a = end === 0 ? a0 : a1;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const ny = end === 0 ? s : -s;
      const nz = end === 0 ? -c : c;
      const p2: number[] = [];
      const n2: number[] = [];
      const i2: number[] = [];
      for (const p of pts) {
        p2.push(p[0], p[1] * c, p[1] * s);
        n2.push(0, ny, nz);
      }
      for (const f of faces) pushTri(i2, p2, f[0]!, f[1]!, f[2]!, 0, ny, nz);
      const g = bufGeo(p2, n2, i2);
      if (end === 0) cap0 = g;
      else cap1 = g;
    }
  }
  return { body, cap0, cap1 };
}

// ───────────── 층층이 쌓아 매 장면 반지름만 바꾸는 회전체(그릇의 틀 길과 벽) ─────────────
class RevStack {
  readonly geo = new THREE.BufferGeometry();
  private readonly pos: Float32Array;
  private readonly nR: number;
  private readonly nS: number;
  private readonly nV: number;
  private readonly inner: boolean;
  private readonly angular: boolean;
  private readonly a0: number;
  private readonly a1: number;
  private readonly oIn: number;
  private readonly oC0: number;
  private readonly oC1: number;
  private readonly oA0: number;
  private readonly oA1: number;

  constructor(nR: number, nS: number, a0: number, a1: number, inner: boolean, sx: number[], sro: number[], sri: number[] | null) {
    this.nR = nR;
    this.nS = nS;
    this.nV = nS + 1;
    this.inner = inner;
    this.a0 = a0;
    this.a1 = a1;
    this.angular = a1 - a0 < TAU - 1e-9;
    const nV = this.nV;
    this.oIn = nR * nV;
    const afterLat = nR * nV * (inner ? 2 : 1);
    this.oC0 = afterLat;
    this.oC1 = afterLat + 2 * nV;
    const afterCap = afterLat + 4 * nV;
    this.oA0 = afterCap;
    this.oA1 = afterCap + 2 * nR;
    const total = afterCap + (this.angular ? 4 * nR : 0);
    this.pos = new Float32Array(total * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.fill(sx, sro, sri);
    // 인덱스: 견본 모양에서 앞면 방향을 정한다
    const posArr = Array.from(this.pos);
    const idx: number[] = [];
    const quad = (a: number, b: number, c: number, d: number, ex: number, ey: number, ez: number): void => {
      pushTri(idx, posArr, a, b, c, ex, ey, ez);
      pushTri(idx, posArr, a, c, d, ex, ey, ez);
    };
    for (let i = 0; i < nR - 1; i++) {
      for (let k = 0; k < nS; k++) {
        const am = a0 + ((a1 - a0) * (k + 0.5)) / nS;
        const ey = Math.cos(am);
        const ez = Math.sin(am);
        quad(i * nV + k, (i + 1) * nV + k, (i + 1) * nV + k + 1, i * nV + k + 1, 0, ey, ez);
        if (inner) {
          const o = this.oIn;
          quad(o + i * nV + k, o + (i + 1) * nV + k, o + (i + 1) * nV + k + 1, o + i * nV + k + 1, 0, -ey, -ez);
        }
      }
    }
    for (let k = 0; k < nS; k++) {
      quad(this.oC0 + k, this.oC0 + nV + k, this.oC0 + nV + k + 1, this.oC0 + k + 1, -1, 0, 0);
      quad(this.oC1 + k, this.oC1 + nV + k, this.oC1 + nV + k + 1, this.oC1 + k + 1, 1, 0, 0);
    }
    if (this.angular) {
      for (let i = 0; i < nR - 1; i++) {
        quad(this.oA0 + 2 * i, this.oA0 + 2 * i + 1, this.oA0 + 2 * i + 3, this.oA0 + 2 * i + 2, 0, Math.sin(a0), -Math.cos(a0));
        quad(this.oA1 + 2 * i, this.oA1 + 2 * i + 1, this.oA1 + 2 * i + 3, this.oA1 + 2 * i + 2, 0, -Math.sin(a1), Math.cos(a1));
      }
    }
    this.geo.setIndex(idx);
    this.geo.computeVertexNormals();
  }

  /** 층 i 의 x, 바깥 반지름 ro, 안쪽 반지름 ri(없으면 축) */
  fill(xs: ArrayLike<number>, ro: ArrayLike<number>, ri: ArrayLike<number> | null): void {
    const { pos, nR, nS, nV } = this;
    const put = (vi: number, x: number, r: number, c: number, s: number): void => {
      pos[vi * 3] = x;
      pos[vi * 3 + 1] = r * c;
      pos[vi * 3 + 2] = r * s;
    };
    for (let k = 0; k <= nS; k++) {
      const a = this.a0 + ((this.a1 - this.a0) * k) / nS;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let i = 0; i < nR; i++) {
        put(i * nV + k, xs[i]!, ro[i]!, c, s);
        if (this.inner) put(this.oIn + i * nV + k, xs[i]!, ri![i]!, c, s);
      }
      const riAt = (i: number): number => (ri === null ? 0 : ri[i]!);
      put(this.oC0 + k, xs[0]!, ro[0]!, c, s);
      put(this.oC0 + nV + k, xs[0]!, riAt(0), c, s);
      put(this.oC1 + k, xs[nR - 1]!, ro[nR - 1]!, c, s);
      put(this.oC1 + nV + k, xs[nR - 1]!, riAt(nR - 1), c, s);
    }
    if (this.angular) {
      for (const end of [0, 1]) {
        const a = end === 0 ? this.a0 : this.a1;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const o = end === 0 ? this.oA0 : this.oA1;
        for (let i = 0; i < nR; i++) {
          put(o + 2 * i, xs[i]!, ri === null ? 0 : ri[i]!, c, s);
          put(o + 2 * i + 1, xs[i]!, ro[i]!, c, s);
        }
      }
    }
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    if (this.geo.index !== null) this.geo.computeVertexNormals();
  }
}

/** 볼록 육면체(바깥 네 점 0~3, 안쪽 네 점 4~7 같은 차례). 면마다 따로 정점을 둔 납작한 면 */
function hexa(p: THREE.Vector3[]): THREE.BufferGeometry {
  const cx = p.reduce((s, q) => s + q.x, 0) / 8;
  const cy = p.reduce((s, q) => s + q.y, 0) / 8;
  const cz = p.reduce((s, q) => s + q.z, 0) / 8;
  const faces = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7]
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  for (const f of faces) {
    const base = pos.length / 3;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (const i of f) {
      pos.push(p[i]!.x, p[i]!.y, p[i]!.z);
      fx += p[i]!.x / 4;
      fy += p[i]!.y / 4;
      fz += p[i]!.z / 4;
    }
    const ex = fx - cx;
    const ey = fy - cy;
    const ez = fz - cz;
    pushTri(idx, pos, base, base + 1, base + 2, ex, ey, ez);
    pushTri(idx, pos, base, base + 2, base + 3, ex, ey, ez);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** 깔때기: 바닥 x −1.80~−1.56, z ±.12, y .27 → 위 x −2.02~−1.34, z ±.40, y 1.05, 벽 .03. full=false 면 z ≤ 0 반쪽(앞쪽 열림) */
function funnelGeo(full: boolean): THREE.BufferGeometry {
  const yb = 0.27;
  const yt = 1.05;
  const th = 0.03;
  const xlb = -1.8;
  const xlt = -2.02;
  const xrb = -1.56;
  const xrt = -1.34;
  const zbb = -0.12;
  const zbt = -0.4;
  const zfb = full ? 0.12 : 0;
  const zft = full ? 0.4 : 0;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(hexa([v3(xlb, yb, zbb), v3(xlb, yb, zfb), v3(xlt, yt, zft), v3(xlt, yt, zbt), v3(xlb + th, yb, zbb), v3(xlb + th, yb, zfb), v3(xlt + th, yt, zft), v3(xlt + th, yt, zbt)]));
  parts.push(hexa([v3(xrb, yb, zbb), v3(xrb, yb, zfb), v3(xrt, yt, zft), v3(xrt, yt, zbt), v3(xrb - th, yb, zbb), v3(xrb - th, yb, zfb), v3(xrt - th, yt, zft), v3(xrt - th, yt, zbt)]));
  parts.push(
    hexa([
      v3(xlb + th, yb, zbb),
      v3(xrb - th, yb, zbb),
      v3(xrt - th, yt, zbt),
      v3(xlt + th, yt, zbt),
      v3(xlb + th, yb, zbb + th),
      v3(xrb - th, yb, zbb + th),
      v3(xrt - th, yt, zbt + th),
      v3(xlt + th, yt, zbt + th)
    ])
  );
  if (full) {
    parts.push(
      hexa([
        v3(xlb + th, yb, zfb),
        v3(xrb - th, yb, zfb),
        v3(xrt - th, yt, zft),
        v3(xlt + th, yt, zft),
        v3(xlb + th, yb, zfb - th),
        v3(xrb - th, yb, zfb - th),
        v3(xrt - th, yt, zft - th),
        v3(xlt + th, yt, zft - th)
      ])
    );
  }
  return merge(parts);
}

/** x 방향으로 압출한 판. 단면 shape 는 (y, z) 좌표 */
function xSlab(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const geo = extrude(shape, x1 - x0, 0, 24);
  permuteXYZtoZXY(geo);
  geo.translate((x0 + x1) / 2, 0, 0);
  return geo;
}

/** z = 0 변에 반지름 nr 의 반원 홈(가운데 y = 0)이 있는 판의 단면. 뒤쪽(z1 < 0) 또는 앞쪽(z1 > 0) */
function notchedShape(y0: number, y1: number, z1: number, nr: number, front: boolean): THREE.Shape {
  const s = new THREE.Shape();
  if (!front) {
    s.moveTo(y0, z1);
    s.lineTo(y1, z1);
    s.lineTo(y1, 0);
    s.lineTo(nr, 0);
    s.absarc(0, 0, nr, 0, PI, true);
    s.lineTo(y0, 0);
  } else {
    s.moveTo(y0, 0);
    s.lineTo(-nr, 0);
    s.absarc(0, 0, nr, PI, 0, true);
    s.lineTo(y1, 0);
    s.lineTo(y1, z1);
    s.lineTo(y0, z1);
  }
  s.closePath();
  return s;
}

/** 움직이는 쪽 틀 판의 단면: y ±.62, 핀 구멍(±.378, 0) 반원 둘과 (0, −.378) 온 구멍 */
function movingPlateShape(front: boolean): THREE.Shape {
  const s = new THREE.Shape();
  const pr = 0.019;
  const pc = 0.378;
  if (!front) {
    s.moveTo(-0.62, -0.55);
    s.lineTo(0.62, -0.55);
    s.lineTo(0.62, 0);
    s.lineTo(pc + pr, 0);
    s.absarc(pc, 0, pr, 0, PI, true);
    s.lineTo(-pc + pr, 0);
    s.absarc(-pc, 0, pr, 0, PI, true);
    s.lineTo(-0.62, 0);
    s.closePath();
    s.holes.push(circlePath(0, -pc, pr));
  } else {
    s.moveTo(-0.62, 0);
    s.lineTo(-pc - pr, 0);
    s.absarc(-pc, 0, pr, PI, 0, true);
    s.lineTo(pc - pr, 0);
    s.absarc(pc, 0, pr, PI, 0, true);
    s.lineTo(0.62, 0);
    s.lineTo(0.62, 0.55);
    s.lineTo(-0.62, 0.55);
    s.closePath();
  }
  return s;
}

/** 보이지 않는 작은 삼각형(지시선이 닿는 자리) */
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

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string, headLen = 0.09, headR = 0.045, shaftR = 0.016): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.95);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - headLen);
  const sg = new THREE.CylinderGeometry(shaftR, shaftR, sl, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(headR, headLen, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(len - headLen / 2, 0, 0);
  for (const gg of [sg, hg]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 오른나사의 산: 피치 .36, 축 방향 너비 .05, 겉 r .198, 한 바퀴 64칸. 산을 따라가는 격자라 모서리가 톱니처럼 보이지 않는다 */
function flightGeo(): THREE.BufferGeometry {
  const w = K.FLIGHT_W;
  const qa = K.Q_REAR + w / 2;
  const qb = -0.34 - w / 2;
  const N = Math.ceil(((qb - qa) / K.P) * 64);
  const pos: number[] = [];
  const idx: number[] = [];
  const emb = 0.004;
  const vtx = (q: number, rho: number, phi: number): void => {
    pos.push(q, rho * Math.cos(phi), rho * Math.sin(phi));
  };
  const bases: number[] = [];
  for (let s = 0; s < 3; s++) {
    bases.push(pos.length / 3);
    for (let i = 0; i <= N; i++) {
      const qc = qa + ((qb - qa) * i) / N;
      const phi = (K.TAU * qc) / K.P;
      const qLo = qc - w / 2;
      const qHi = qc + w / 2;
      const rb1 = K.rrOf(qLo) - emb;
      const rb2 = K.rrOf(qHi) - emb;
      if (s === 0) {
        vtx(qLo, rb1, phi);
        vtx(qLo, K.R_TOP, phi);
      } else if (s === 1) {
        vtx(qLo, K.R_TOP, phi);
        vtx(qHi, K.R_TOP, phi);
      } else {
        vtx(qHi, K.R_TOP, phi);
        vtx(qHi, rb2, phi);
      }
    }
  }
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < N; i++) {
      const qc = qa + ((qb - qa) * (i + 0.5)) / N;
      const phi = (K.TAU * qc) / K.P;
      const e = s === 0 ? [-1, 0, 0] : s === 1 ? [0, Math.cos(phi), Math.sin(phi)] : [1, 0, 0];
      const a = bases[s]! + 2 * i;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      pushTri(idx, pos, a, b, c, e[0]!, e[1]!, e[2]!);
      pushTri(idx, pos, a, c, d, e[0]!, e[1]!, e[2]!);
    }
  }
  // 두 끝면
  for (const end of [0, 1]) {
    const qc = end === 0 ? qa : qb;
    const phi = (K.TAU * qc) / K.P;
    const rho = 0.17;
    const ex = (end === 0 ? -1 : 1) * (K.P / K.TAU);
    const ey = (end === 0 ? -1 : 1) * -rho * Math.sin(phi);
    const ez = (end === 0 ? -1 : 1) * rho * Math.cos(phi);
    const base = pos.length / 3;
    const qLo = qc - w / 2;
    const qHi = qc + w / 2;
    vtx(qLo, K.rrOf(qLo) - emb, phi);
    vtx(qLo, K.R_TOP, phi);
    vtx(qHi, K.R_TOP, phi);
    vtx(qHi, K.rrOf(qHi) - emb, phi);
    pushTri(idx, pos, base, base + 1, base + 2, ex, ey, ez);
    pushTri(idx, pos, base, base + 2, base + 3, ex, ey, ez);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ───────────── 틀에 차는 그릇(틀 길·바닥·벽) ─────────────
class MoldedPart {
  readonly group = new THREE.Group();
  private readonly gate: RevStack;
  private readonly wall: RevStack;
  private readonly bottom: THREE.Mesh;
  private readonly gateMesh: THREE.Mesh;
  private readonly wallMesh: THREE.Mesh;
  private readonly gx = new Float64Array(11);
  private readonly gr = new Float64Array(11);
  private readonly wx = new Float64Array(25);
  private readonly wro = new Float64Array(25);
  private readonly wri = new Float64Array(25);

  constructor(full: boolean, mat: THREE.Material) {
    const a0 = full ? 0 : PI;
    const a1 = full ? TAU : TAU;
    const segs = full ? 48 : 24;
    this.group.name = full ? 'moldedPartFull' : 'moldedPartHalf';
    const sx: number[] = [];
    const sro: number[] = [];
    for (let i = 0; i < 11; i++) {
      sx.push(K.X_G0 + ((K.X_G1 - K.X_G0) * i) / 10);
      sro.push(K.gateR(sx[i]!));
    }
    this.gate = new RevStack(11, segs, a0, a1, false, sx, sro, null);
    const wx: number[] = [];
    const wro: number[] = [];
    const wri: number[] = [];
    for (let j = 0; j < 25; j++) {
      wx.push(K.X_B1 + ((K.X_W1 - K.X_B1) * j) / 24);
      wro.push(K.roOf(wx[j]!));
      wri.push(K.riOf(wx[j]!));
    }
    this.wall = new RevStack(25, segs, a0, a1, true, wx, wro, wri);
    this.gateMesh = named(new THREE.Mesh(this.gate.geo, mat), 'moldGate');
    this.wallMesh = named(new THREE.Mesh(this.wall.geo, mat), 'moldWall');
    const bp: Prof = [[K.X_G1, 0], [K.X_G1, K.roOf(K.X_G1)], [K.X_B1, K.roOf(K.X_B1)], [K.X_B1, 0]];
    const rb = revSolid(bp, a0, a1, segs);
    const parts = [rb.body];
    if (rb.cap0) parts.push(rb.cap0);
    if (rb.cap1) parts.push(rb.cap1);
    this.bottom = named(new THREE.Mesh(merge(parts), mat), 'moldBottom');
    for (const m of [this.gateMesh, this.wallMesh, this.bottom]) {
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
    if (!full) {
      // 앞면(자른 면)을 z = −.001 에 닫는다
      this.gateMesh.position.z = -0.001;
      this.wallMesh.position.z = -0.001;
      this.bottom.position.z = -0.001;
    }
  }

  /** 틀에 들어간 부피 v(0 ~ VC) */
  update(v: number): void {
    const vg = Math.min(v, K.V1);
    this.gateMesh.visible = v > 1e-9;
    if (this.gateMesh.visible) {
      const xf = K.gateFrontX(vg);
      for (let i = 0; i < 11; i++) {
        this.gx[i] = K.X_G0 + ((xf - K.X_G0) * i) / 10;
        this.gr[i] = K.gateR(this.gx[i]!);
      }
      this.gate.fill(this.gx, this.gr, null);
    }
    const vb = K.clamp(v - K.V1, 0, K.V2);
    this.bottom.visible = vb > 1e-12;
    if (this.bottom.visible) {
      const s = Math.max(1e-3, Math.sqrt(vb / K.V2));
      this.bottom.scale.set(1, s, s);
    }
    const vw = K.clamp(v - K.V1 - K.V2, 0, K.V3);
    this.wallMesh.visible = vw > 1e-12;
    if (this.wallMesh.visible) {
      const xw = K.wallEndX(vw);
      for (let j = 0; j < 25; j++) {
        const x = K.X_B1 + ((xw - K.X_B1) * j) / 24;
        this.wx[j] = x;
        this.wro[j] = K.roOf(x);
        this.wri[j] = K.riOf(x);
      }
      this.wall.fill(this.wx, this.wro, this.wri);
    }
  }
}

export default function buildD074(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.0));
  const SC = K.MACHINE_SC;
  const M = named(new THREE.Group(), 'machine');
  M.position.set(0.23, K.MACHINE_Y, 0);
  M.scale.setScalar(SC);
  g.add(M);

  // ───────────── 재질 ─────────────
  const mBarrel = paint(0x71899a);
  const mCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const mHeater = paint(0xc95543);
  const mHeaterCut = paint(0xe9a08d, { roughness: 0.6, metalness: 0 });
  const mHousing = paint(0x57788f);
  const mSeal = paint(0x3e4b55);
  const mHopper = paint(0x7fa9bd);
  const mCarriage = paint(0x3e8c68);
  const mMotor = paint(0x2f7fd8);
  const mSteel = steel();
  const mCyl = paint(0x4c687b);
  const mBed = paint(0xd5dfe5);
  const mBedPanel = paint(0x3c4a55);
  const mPlaten = paint(0x4e7fae);
  const mFrame = paint(0xaebdca);
  const mInsert = paint(0xc2ced6);
  const mMoving = paint(0xc5a788);
  const mCore = paint(0xd7b28e);
  const mEjHouse = paint(0x8799a5);
  const mEjector = paint(0x2f9a63);
  const mScrew = paint(0xe9b93f);
  const mFlight = paint(0xf4d77d);
  const mCheck = paint(0x399bb7);
  const mCheckCut = paint(0xa6d8e4, { roughness: 0.6, metalness: 0 });
  const mBeltTop = paint(0x39454e);
  const mBeltRail = paint(0x6f7f8a);
  const mCover = paint(0x4a6074);
  const mStripe = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  const mDark = paint(0x2b3238);
  const mMelt = new THREE.MeshStandardMaterial({ color: 0xee6a25, roughness: 0.5, emissive: 0x3a1405 });
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xee6a25, roughness: 0.55 });
  const shade = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    return m;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const grp = (parent: THREE.Object3D, name: string): THREE.Group => {
    const o = named(new THREE.Group(), name);
    parent.add(o);
    return o;
  };
  /** 단계별 보임. stages 에 든 단계에서만 보인다 */
  const vis: { o: THREE.Object3D; m: boolean[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, ...stages: number[]): T => {
    vis.push({ o, m: [0, 1, 2, 3].map((s) => stages.includes(s)) });
    return o;
  };
  const HALF0 = PI;
  const HALF1 = TAU;
  /** 회전체 부품: 온 모양(0 단계)과 뒤쪽 반(1~3 단계)을 따로 만든다. caps 는 자른 면 */
  const addRev = (
    parent: THREE.Object3D,
    name: string,
    prof: Prof,
    mat: THREE.Material,
    full: boolean,
    capMat: THREE.Material = mCut,
    segs = 64,
    a1Half = HALF1
  ): { body: THREE.Mesh; cut: THREE.Mesh | null; grp: THREE.Group } => {
    const holder = grp(parent, name + (full ? 'Full' : 'Half'));
    const r = revSolid(prof, full ? 0 : HALF0, full ? TAU : a1Half, segs);
    const body = add(holder, r.body, mat, name);
    let cut: THREE.Mesh | null = null;
    if (r.cap0 !== null) {
      cut = shade(add(holder, r.cap0, capMat, name + 'Cut'));
      if (r.cap1 !== null) {
        const wedge = a1Half < TAU - 1e-9;
        shade(add(holder, r.cap1, wedge ? mat : capMat, name + (wedge ? 'WedgeWall' : 'CutTop')));
      }
    }
    return { body, cut, grp: holder };
  };

  // ═════════════ 바닥 틀과 받침 ═════════════
  add(M, boxGeo(-3.04, -0.12, -2.012821, -0.72, -0.6, 0.36), mBed, 'machineBed');
  shade(add(M, boxGeo(-2.7, -0.5, -1.85, -1.05, 0.355, 0.362), mBedPanel, 'machineBedPanel'));
  {
    // barrelSupport: 위가 통 바깥면에 맞닿게 파임
    const s = new THREE.Shape();
    const rr = 0.2706;
    s.moveTo(-0.72, 0);
    s.lineTo(-rr, 0);
    for (let k = 1; k <= 12; k++) {
      const z = (-0.26 * k) / 12;
      s.lineTo(-Math.sqrt(rr * rr - z * z), z);
    }
    s.lineTo(-0.0746, -0.3);
    s.lineTo(-0.72, -0.3);
    s.closePath();
    reg(add(M, xSlab(s, -1.5, -1.4), mHousing, 'barrelSupport'), 0, 1, 2);
  }

  // ═════════════ 통·히터·깔때기 ═════════════
  const profAll: Prof = [[-2.28, 0.2], [-2.28, 0.27], [-0.42, 0.27], [-0.22, 0.1], [0.1, 0.06], [0.1, 0.022], [-0.22, 0.022], [-0.42, 0.2]];
  const profFront: Prof = [[-0.42, 0.2], [-0.42, 0.27], [-0.22, 0.1], [0.1, 0.06], [0.1, 0.022], [-0.22, 0.022]];
  const barrelFullG = reg(addRev(M, 'barrel', profAll, mBarrel, true, mCut, 64).grp, 0);
  const barrelRearG = grp(M, 'barrelRearHalf');
  reg(barrelRearG, 1, 2);
  addRev(barrelRearG, 'barrelRearA', [[-2.28, 0.2], [-1.8, 0.2], [-1.8, 0.27], [-2.28, 0.27]], mBarrel, false);
  addRev(barrelRearG, 'barrelWindow', [[-1.8, 0.2], [-1.56, 0.2], [-1.56, 0.27], [-1.8, 0.27]], mBarrel, false, mCut, 64, TAU - PI / 6);
  addRev(barrelRearG, 'barrelRearB', [[-1.56, 0.2], [-0.42, 0.2], [-0.42, 0.27], [-1.56, 0.27]], mBarrel, false);
  const barrelFrontHalf = reg(addRev(M, 'barrelFront', profFront, mBarrel, false).grp, 1, 2, 3);
  const heaterX: [number, number][] = [[-1.34, -1.04], [-0.98, -0.68], [-0.64, -0.44]];
  heaterX.forEach(([x0, x1], i) => {
    const p: Prof = [[x0, 0.27], [x1, 0.27], [x1, 0.31], [x0, 0.31]];
    reg(addRev(M, `heater${i}`, p, mHeater, true, mHeaterCut, 64).grp, 0);
    reg(addRev(M, `heater${i}`, p, mHeater, false, mHeaterCut).grp, 1, 2);
  });
  reg(addRev(M, 'rearSeal', [[-2.28, 0.102], [-2.22, 0.102], [-2.22, 0.2], [-2.28, 0.2]], mSeal, true).grp, 0);
  reg(addRev(M, 'rearSeal', [[-2.28, 0.102], [-2.22, 0.102], [-2.22, 0.2], [-2.28, 0.2]], mSeal, false).grp, 1, 2);
  // 깔때기
  const hopperFull = reg(grp(M, 'hopperFull'), 0);
  add(hopperFull, funnelGeo(true), mHopper, 'hopper');
  const hopperHalf = reg(grp(M, 'hopperHalf'), 1, 2);
  add(hopperHalf, funnelGeo(false), mHopper, 'hopperHalfShell');
  {
    const yb = 0.27;
    const yt = 1.05;
    const strip = (xb0: number, xb1: number, xt0: number, xt1: number): THREE.BufferGeometry => {
      const sh = new THREE.Shape();
      sh.moveTo(xb0, yb);
      sh.lineTo(xb1, yb);
      sh.lineTo(xt1, yt);
      sh.lineTo(xt0, yt);
      sh.closePath();
      const gg = new THREE.ShapeGeometry(sh);
      gg.translate(0, 0, 0.002);
      return gg;
    };
    shade(add(hopperHalf, merge([strip(-1.8, -1.77, -2.02, -1.99), strip(-1.59, -1.56, -1.37, -1.34)]), mCut, 'hopperCut'));
  }
  // 깔때기 속 알갱이
  const pile = reg(grp(M, 'pelletPile'), 1, 2);
  {
    const pts: number[] = [];
    const rP = 0.027;
    for (let j = 0; j < 9; j++) {
      const y = 0.5 + 0.05 * j;
      const t = (y - 0.27) / 0.78;
      const xl = -1.8 - 0.22 * t + 0.03 + rP;
      const xr = -1.56 + 0.22 * t - 0.03 - rP;
      const zb = -0.12 - 0.28 * t + 0.03 + rP;
      for (let m = -12; m <= 12; m++) {
        const x = -1.5 + 0.054 * m;
        if (x < xl || x > xr) continue;
        for (let nz = 0; nz < 9; nz++) {
          const z = -0.03 - 0.054 * nz;
          if (z < zb) break;
          pts.push(x, y, z);
        }
      }
    }
    const nP = pts.length / 3;
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(rP, 1), new THREE.MeshStandardMaterial({ color: 0xf7eba9, roughness: 0.5 }), nP);
    im.name = 'pelletsInHopper';
    const mm = new THREE.Matrix4();
    for (let i = 0; i < nP; i++) {
      mm.makeTranslation(pts[i * 3]!, pts[i * 3 + 1]!, pts[i * 3 + 2]!);
      im.setMatrixAt(i, mm);
    }
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    pile.add(im);
  }
  // 깔때기 아래로 떨어지는 알갱이(두 줄)
  const dropMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.027, 1), new THREE.MeshStandardMaterial({ color: 0xf7eba9, roughness: 0.5 }), 36);
  dropMesh.name = 'pelletDrop';
  dropMesh.castShadow = false;
  dropMesh.receiveShadow = false;
  dropMesh.frustumCulled = false;
  dropMesh.userData.noAO = true;
  setMM(dropMesh, { kind: 'flow' });
  reg(dropMesh, 1, 2);
  M.add(dropMesh);

  // ═════════════ feedHousing·구동 판·실린더 ═════════════
  {
    const half = new THREE.Shape();
    half.moveTo(-0.72, -0.55);
    half.lineTo(0.36, -0.55);
    half.lineTo(0.36, 0);
    half.lineTo(0.27, 0);
    half.absarc(0, 0, 0.27, 0, PI, true);
    half.lineTo(-0.72, 0);
    half.closePath();
    for (const yy of [0.2, -0.2]) half.holes.push(circlePath(yy, -0.46, 0.06));
    reg(add(M, xSlab(half, -2.28, -1.92), mHousing, 'feedHousing'), 1, 2);
    const full = new THREE.Shape();
    full.moveTo(-0.72, -0.55);
    full.lineTo(0.36, -0.55);
    full.lineTo(0.36, 0.36);
    full.lineTo(-0.72, 0.36);
    full.closePath();
    full.holes.push(circlePath(0, 0, 0.27));
    for (const yy of [0.2, -0.2]) full.holes.push(circlePath(yy, -0.46, 0.06));
    reg(add(M, xSlab(full, -2.28, -1.92), mHousing, 'feedHousingFull'), 0);
  }
  // 나사 쪽 판과 모터(x 에 −r 을 더한다)
  const carriage = reg(grp(M, 'driveCarriage'), 0, 1, 2);
  add(carriage, boxGeo(-2.46, -2.36, -0.64, 0.36, -0.55, 0.3), mCarriage, 'carriagePlate');
  add(carriage, cylGeo('x', 0.26, -2.7, -2.46, 0, 0, 48), mMotor, 'screwMotor');
  shade(add(carriage, cylGeo('x', 0.268, -2.52, -2.46, 0, 0, 48), mDark, 'motorRing'));
  for (const yy of [0.2, -0.2]) {
    add(carriage, cylGeo('x', 0.022, -2.36, -1.52, yy, -0.46, 16), mSteel, 'injectRod');
    add(carriage, cylGeo('x', 0.045, -1.52, -1.46, yy, -0.46, 24), mCyl, 'injectPiston');
    const prof: Prof = [[-2.28, 0.022], [-2.28, 0.06], [-1.42, 0.06], [-1.42, 0], [-1.44, 0], [-1.44, 0.046], [-2.26, 0.046], [-2.26, 0.022]];
    const r = revSolid(prof, 0, TAU, 32);
    r.body.translate(0, yy, -0.46);
    reg(add(M, r.body, mCyl, 'injectCylinder'), 0, 1, 2);
  }
  for (const zz of [0.24, -0.24]) reg(add(M, boxGeo(-3.04, -2.32, -0.72, -0.64, zz - 0.04, zz + 0.04), mSteel, 'carriageRail'), 0, 1, 2);

  // ═════════════ 나사(screwFollow: x = xt, screwG: 회전 θ) ═════════════
  const screwFollow = reg(grp(M, 'screwFollow'), 0, 1, 2);
  const screwG = grp(screwFollow, 'screwG');
  {
    const body: Prof = [[-2.02, 0], [-2.02, 0.1], [-1.52, 0.1], [-1.52, 0.125], [-0.88, 0.125], [-0.56, 0.165], [-0.3, 0.165], [-0.3, 0]];
    add(screwG, revSolid(body, 0, TAU, 48).body, mScrew, 'screwBody');
    const head: Prof = [[-0.3, 0], [-0.3, 0.08], [-0.16, 0.08], [-0.16, 0.105], [0, 0]];
    add(screwG, revSolid(head, 0, TAU, 48).body, mSteel, 'screwHead');
    add(screwG, flightGeo(), mFlight, 'screwFlight');
    const wings: THREE.BufferGeometry[] = [];
    for (const deg of [45, 135, 225, 315]) wings.push(boxGeo(-0.2, -0.12, 0.07, 0.17, -0.02, 0.02).rotateX((deg * PI) / 180));
    add(screwG, merge(wings), mSteel, 'screwWings');
  }
  // 막는 고리(회전하지 않는다, x = xt − .30 + g)
  const checkRing = reg(grp(M, 'checkRing'), 0, 1, 2);
  {
    const r = revSolid([[0, 0.125], [0.07, 0.125], [0.07, 0.198], [0, 0.198]], HALF0, HALF1, 64);
    add(checkRing, r.body, mCheck, 'checkRingBody');
    shade(add(checkRing, merge([r.cap0!, r.cap1!]), mCheckCut, 'checkRingCut'));
  }
  // 홈 속 재료(InstancedMesh 210 개, instanceColor)
  const NROW = 70;
  const grooveDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), NROW * 3);
  grooveDots.name = 'meltRows';
  grooveDots.castShadow = false;
  grooveDots.receiveShadow = false;
  grooveDots.frustumCulled = false;
  grooveDots.userData.noAO = true;
  setMM(grooveDots, { kind: 'flow' });
  grooveDots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < NROW * 3; i++) grooveDots.setColorAt(i, new THREE.Color(0xffffff));
  screwG.add(grooveDots);
  // 고리 사이로 흐르는 재료(네 길)
  const NRK = 46;
  const ringDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0xee6a25, 0.7), NRK * 4);
  ringDots.name = 'ringFlowDots';
  ringDots.castShadow = false;
  ringDots.receiveShadow = false;
  ringDots.frustumCulled = false;
  ringDots.userData.noAO = true;
  ringDots.renderOrder = 4;
  setMM(ringDots, { kind: 'flow' });
  screwG.add(ringDots);

  // 앞쪽의 녹은 덩어리(meltBack 은 길이만 바뀐다. meltCone 은 늘 차 있다)
  const meltBack = reg(grp(M, 'meltBackG'), 1, 2);
  {
    const r = revSolid([[0, 0], [0, 0.199], [1, 0.199], [1, 0]], HALF0, HALF1, 64);
    const gm = merge([r.body, r.cap0!, r.cap1!]);
    const mm = shade(add(meltBack, gm, mMelt, 'meltPoolBack'));
    setMM(mm, { kind: 'flow' });
  }
  const meltCone = reg(grp(M, 'meltConeG'), 1, 2, 3);
  {
    const r = revSolid([[-0.42, 0], [-0.42, 0.199], [-0.22, 0.022], [0.1, 0.022], [0.1, 0]], HALF0, HALF1, 64);
    const mm = shade(add(meltCone, merge([r.body, r.cap0!, r.cap1!]), mMelt, 'meltPoolFront'));
    setMM(mm, { kind: 'flow' });
  }

  // ═════════════ 틀과 여닫는 장치 ═════════════
  const platenS = notchedShape(-2.012821, 0.72, -0.82, 0.14, false);
  for (const yy of [0.46, -0.46]) platenS.holes.push(circlePath(yy, -0.72, 0.029));
  add(M, xSlab(platenS, -0.1, 0.1), mPlaten, 'fixedPlaten');
  add(M, xSlab(notchedShape(-0.62, 0.62, -0.55, 0.5, false), 0.1, 0.58), mFrame, 'fixedMoldFrame');
  const insertProf: Prof = [[0.1, 0.5], [0.1, 0.022], [0.36, 0.035], [0.36, 0.37], [0.58, 0.4], [0.58, 0.5]];
  reg(addRev(M, 'fixedMoldInsert', insertProf, mInsert, true, mCut, 96).grp, 0);
  const insertHalf = reg(addRev(M, 'fixedMoldInsert', insertProf, mInsert, false, mCut, 96).grp, 1, 2, 3);
  void insertHalf;
  // 움직이는 쪽(moldG)
  const moldG = grp(M, 'moldG');
  add(moldG, xSlab(movingPlateShape(false), 0.58, 0.9), mMoving, 'movingMoldPlate');
  const plateCut = reg(grp(moldG, 'movingMoldPlateCut'), 1, 2, 3);
  for (const [y0, y1] of [[-0.62, -0.397], [-0.359, 0.359], [0.397, 0.62]] as const) shade(add(plateCut, boxGeo(0.58, 0.9, y0, y1, 0, 0.003), mCut, 'plateFace'));
  const coreProf: Prof = [[0.405, 0], [0.405, 0.325], [0.58, 0.355], [0.58, 0]];
  reg(addRev(moldG, 'core', coreProf, mCore, true, mCut, 96).grp, 0);
  reg(addRev(moldG, 'core', coreProf, mCore, false, mCut, 96).grp, 1, 2, 3);
  add(moldG, xSlab(((): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-0.62, -0.55);
    s.lineTo(0.62, -0.55);
    s.lineTo(0.62, 0);
    s.lineTo(0.49, 0);
    s.lineTo(0.49, -0.51);
    s.lineTo(-0.49, -0.51);
    s.lineTo(-0.49, 0);
    s.lineTo(-0.62, 0);
    s.closePath();
    return s;
  })(), 0.9, 1.26), mEjHouse, 'ejectorHousing');
  add(moldG, xSlab(notchedShape(-0.64, 0.62, -0.82, 0.028, false), 1.26, 1.4), mPlaten, 'movingPlaten');
  // 핀 판과 핀(ejectorG: x = −e)
  const ejectorG = grp(moldG, 'ejectorG');
  add(ejectorG, boxGeo(1.14, 1.2, -0.45, 0.45, -0.48, 0), mEjector, 'ejectorPlate');
  const pinCenters: [number, number][] = [[0.378, 0], [-0.378, 0], [0, -0.378]];
  pinCenters.forEach(([py, pz], i) => add(ejectorG, cylGeo('x', 0.018, 0.58, 1.14, py, pz, 16), mSteel, `ejectorPin${i}`));
  add(ejectorG, cylGeo('x', 0.025, 1.2, 1.68, 0, 0, 16), mSteel, 'ejectorRod');
  add(ejectorG, cylGeo('x', 0.063, 1.62, 1.68, 0, 0, 24), mCyl, 'ejectorPiston');
  {
    const prof: Prof = [[1.4, 0.025], [1.4, 0.085], [1.72, 0.085], [1.72, 0], [1.7, 0], [1.7, 0.065], [1.42, 0.065], [1.42, 0.025]];
    reg(addRev(moldG, 'ejectorCylinder', prof, mCyl, true, mCut, 48).grp, 0);
    reg(addRev(moldG, 'ejectorCylinder', prof, mCyl, false, mCut, 48).grp, 1, 2, 3);
  }
  // 틀 여닫는 실린더 둘(몸은 고정, 피스톤과 막대는 moldG)
  for (const yy of [0.46, -0.46]) {
    const prof: Prof = [[-0.98, 0], [-0.98, 0.07], [-0.1, 0.07], [-0.1, 0.028], [-0.12, 0.028], [-0.12, 0.055], [-0.96, 0.055], [-0.96, 0]];
    const r = revSolid(prof, 0, TAU, 32);
    r.body.translate(0, yy, -0.72);
    add(M, r.body, mCyl, 'clampCylinder');
    add(moldG, cylGeo('x', 0.053, -0.9, -0.84, yy, -0.72, 24), mCyl, 'clampPiston');
    add(moldG, cylGeo('x', 0.028, -0.84, 1.26, yy, -0.72, 16), mSteel, 'clampRod');
  }
  // 레일과 기둥
  add(M, boxGeo(0.1, 2.36, -0.77, -0.64, -0.82, -0.62), mSteel, 'moldRail');
  add(M, boxGeo(2.2, 2.34, -2.012821, -0.77, -0.82, -0.62), mSteel, 'moldRailPillar');

  // 0단계의 앞쪽 반(z 0 ~ .55·.60)
  const frontG = reg(grp(M, 'frontHalves'), 0);
  add(frontG, xSlab(notchedShape(-2.012821, 0.72, 0.6, 0.14, true), -0.1, 0.1), mPlaten, 'fixedPlatenFront');
  add(frontG, xSlab(notchedShape(-0.62, 0.62, 0.55, 0.5, true), 0.1, 0.58), mFrame, 'fixedMoldFrameFront');
  const frontMoving = grp(moldG, 'movingFront');
  reg(frontMoving, 0);
  add(frontMoving, xSlab(movingPlateShape(true), 0.58, 0.9), mMoving, 'movingMoldPlateFront');
  add(
    frontMoving,
    xSlab(((): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(-0.62, 0);
      s.lineTo(-0.49, 0);
      s.lineTo(-0.49, 0.51);
      s.lineTo(0.49, 0.51);
      s.lineTo(0.49, 0);
      s.lineTo(0.62, 0);
      s.lineTo(0.62, 0.55);
      s.lineTo(-0.62, 0.55);
      s.closePath();
      return s;
    })(), 0.9, 1.26),
    mEjHouse,
    'ejectorHousingFront'
  );
  add(frontMoving, xSlab(notchedShape(-0.64, 0.62, 0.6, 0.028, true), 1.26, 1.4), mPlaten, 'movingPlatenFront');

  // 냉각수 길의 잘린 면(1·3단계). 아래는 ⊙(보는 쪽으로 나옴), 위는 ⊗(안쪽으로 들어감)
  const coolDisc = glow(0x2fa4e8, 0.55);
  const coolRim = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const coolMark = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const coolSet = (parent: THREE.Object3D, name: string, x: number, y: number, dot: boolean): THREE.Mesh => {
    const rim = shade(add(parent, cylGeo('z', 0.034, 0.002, 0.007, x, y, 24), coolRim, `${name}Rim`));
    const disc = shade(add(parent, cylGeo('z', 0.03, 0.002, 0.008, x, y, 24), coolDisc, `${name}Disc`));
    setMM(disc, { kind: 'flow' });
    if (dot) {
      const d = shade(add(parent, cylGeo('z', 0.009, 0.008, 0.011, x, y, 12), coolMark, `${name}Dot`));
      setMM(d, { kind: 'flow' });
    } else {
      for (const a of [PI / 4, -PI / 4]) {
        const b = boxGeo(-0.019, 0.019, -0.0035, 0.0035, 0.008, 0.011);
        b.rotateZ(a);
        b.translate(x, y, 0);
        const m = shade(add(parent, b, coolMark, `${name}Cross`));
        setMM(m, { kind: 'flow' });
      }
    }
    return rim;
  };
  const coolFixedG = reg(grp(M, 'coolingFixed'), 1, 3);
  const coolFixedRimLow = coolSet(coolFixedG, 'coolingFixedLow', 0.46, -0.47, true);
  coolSet(coolFixedG, 'coolingFixedHigh', 0.46, 0.47, false);
  markAnchor(coolFixedRimLow, [0, 0, 0]);
  const coolCoreG = reg(grp(moldG, 'coolingCore'), 1, 3);
  coolSet(coolCoreG, 'coolingCoreLow', 0.52, -0.2, true);
  coolSet(coolCoreG, 'coolingCoreHigh', 0.52, 0.2, false);

  // ═════════════ 그릇(moldedPart) ═════════════
  const partFull = new MoldedPart(true, bowlMat);
  const partHalf = new MoldedPart(false, bowlMat);
  const partG = grp(M, 'moldedPart');
  partG.add(partFull.group, partHalf.group);
  reg(partFull.group, 0);
  reg(partHalf.group, 1, 2, 3);

  // 틀 길을 따라 흐르는 점(fillDots)
  const NFK = 50;
  const fillDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 12, 8), glow(0xffd36b, 0.6), NFK * 2);
  fillDots.name = 'fillDots';
  fillDots.castShadow = false;
  fillDots.receiveShadow = false;
  fillDots.frustumCulled = false;
  fillDots.userData.noAO = true;
  setMM(fillDots, { kind: 'flow' });
  reg(fillDots, 1, 2, 3);
  M.add(fillDots);

  // ═════════════ 벨트와 덮개(세계 좌표) ═════════════
  const beltG = grp(g, 'takeBelt');
  add(beltG, boxGeo(0.66, 1.14, 0.47, 0.5, -1.8, 0.3), mBeltTop, 'beltTop');
  add(beltG, merge([boxGeo(0.66, 0.68, 0.44, 0.5, -1.8, 0.3), boxGeo(1.12, 1.14, 0.44, 0.5, -1.8, 0.3)]), mBeltRail, 'beltSides');
  add(beltG, merge([cylGeo('x', 0.03, 0.66, 1.14, 0.47, 0.27, 24), cylGeo('x', 0.03, 0.66, 1.14, 0.47, -1.77, 24)]), mBeltRail, 'beltRollers');
  add(
    beltG,
    merge(
      [-1.7, -0.75, 0.2].flatMap((z) => [boxGeo(0.68, 0.72, 0.18, 0.44, z - 0.02, z + 0.02), boxGeo(1.08, 1.12, 0.18, 0.44, z - 0.02, z + 0.02)])
    ),
    mBeltRail,
    'beltLegs'
  );
  const NSTR = 15;
  const stripes = new THREE.InstancedMesh(boxGeo(-0.22, 0.22, 0, 0.003, -0.012, 0.012), mStripe, NSTR);
  stripes.name = 'beltStripes';
  stripes.castShadow = false;
  stripes.receiveShadow = false;
  stripes.frustumCulled = false;
  beltG.add(stripes);
  const coverG = grp(g, 'exitCover');
  add(
    coverG,
    merge([
      boxGeo(0.58, 0.61, 0.18, 1.18, -1.85, -1.05),
      boxGeo(1.19, 1.22, 0.18, 1.18, -1.85, -1.05),
      boxGeo(0.58, 1.22, 1.18, 1.22, -1.85, -1.05),
      boxGeo(0.61, 1.19, 0.18, 1.18, -1.85, -1.82)
    ]),
    mCover,
    'exitCoverShell'
  );

  // ═════════════ 화살표 ═════════════
  const aInject = makeArrow(0.3, 0x8cf04a, 'injectForce');
  const aBack = makeArrow(0.3, 0xf08c1e, 'screwBack');
  const aPush = makeArrow(0.2, 0x16a34a, 'screwPush');
  const aMelt = makeArrow(0.2, 0xb0102d, 'meltForce');
  aBack.rotation.z = PI;
  aMelt.rotation.z = PI;
  const heatFixed: THREE.Group[] = [];
  const heatCore: THREE.Group[] = [];
  for (const sgn of [1, -1]) {
    const a = makeArrow(0.04, 0xe03a2e, 'heatFixed', 0.025, 0.02, 0.008);
    a.rotation.z = (sgn * PI) / 2;
    a.position.set(0.46, sgn * 0.39, 0.02);
    M.add(a);
    reg(a, 3);
    heatFixed.push(a);
    const b = makeArrow(0.06, 0xe03a2e, 'heatCore', 0.025, 0.02, 0.008);
    b.rotation.z = (-sgn * PI) / 2;
    b.position.set(0.52, sgn * 0.31, 0.02);
    moldG.add(b);
    reg(b, 3);
    heatCore.push(b);
  }
  M.add(aInject, aPush, aMelt, aBack);
  reg(aInject, 1);
  reg(aBack, 1);
  reg(aPush, 2);
  reg(aMelt, 2);

  // ═════════════ 이름표 ═════════════
  const T = {
    hopper0: tip(hopperFull, 'tipHopper0', -1.363, 0.97, 0.05),
    barrel0: tip(barrelFullG, 'tipBarrel0', -1.01, 0.271, 0),
    motor: tip(carriage, 'tipMotor', -2.6, 0.22, 0.14),
    frame0: tip(M, 'tipFrame0', 0.22, 0.621, 0.2),
    moving0: tip(moldG, 'tipMoving0', 0.72, 0.621, 0.2),
    belt0: tip(beltG, 'tipBelt0', 0.9, 0.49, 0.302),
    pellet1: tip(pile, 'tipPellet1', -1.5, 0.85, -0.003),
    barrel1: tip(barrelFrontHalf, 'tipBarrel1', -0.66, 0.24, 0.004),
    heater1: tip(M, 'tipHeater1', -0.84, 0.29, 0.004),
    shaft1: tip(screwFollow, 'tipShaft1', -1.59, -0.05, 0.087),
    melt1: tip(M, 'tipMelt1', -0.31, -0.06, -0.0005),
    mold1: tip(M, 'tipMold1', 0.48, -0.387, 0),
    pin1: tip(ejectorG, 'tipPin1', 1.04, -0.378, 0.019),
    barrel2: tip(barrelFrontHalf, 'tipBarrel2', -1.01, 0.24, 0.004),
    heater2: tip(M, 'tipHeater2', -0.55, 0.29, 0.004),
    groove2: tip(screwFollow, 'tipGroove2', -0.64, -0.06, 0.1449),
    ring2: tip(checkRing, 'tipRing2', 0.035, -0.16, 0.002),
    melt2: tip(M, 'tipMelt2', -0.36, 0.08, -0.0005),
    nozzle2: tip(M, 'tipNozzle2', -0.1, -0.05, 0.004),
    insert3: tip(M, 'tipInsert3', 0.22, 0.48, 0.002),
    moving3: tip(moldG, 'tipMoving3', 0.73, 0.55, 0.002),
    nozzle3: tip(M, 'tipNozzle3', 0.02, -0.045, 0.004),
    cool3: tip(coolFixedG, 'tipCool3', 0.46, -0.502, 0.009),
    bowl3: tip(partG, 'tipBowl3', 0.5, -0.38, 0.002),
    belt3: tip(beltG, 'tipBelt3', 0.8, 0.49, 0.302)
  };
  const D = K.newDrive();
  const bp: K.BowlPose = { x: 0, y: 0, z: 0, on: true };
  type P3 = [number, number, number];
  const W = (x: number, y: number, z: number): P3 => [SC * x + 0.23, K.MACHINE_Y + SC * y, SC * z];
  interface TagDef {
    stage: number;
    text: string;
    scale: number;
    tip: THREE.Object3D | null;
    pos: () => P3;
    show?: () => boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '깔때기', scale: 0.72, tip: T.hopper0, pos: () => W(-1.1, 1.2, 0) },
    { stage: 0, text: '가열 통', scale: 0.72, tip: T.barrel0, pos: () => W(-0.85, 0.8, 0.2) },
    { stage: 0, text: '나사 모터', scale: 0.72, tip: T.motor, pos: () => W(-2.35 - D.r, 0.8, 0) },
    { stage: 0, text: '고정 쪽 틀', scale: 0.72, tip: T.frame0, pos: () => W(0.18, 1.22, 0) },
    { stage: 0, text: '움직이는 쪽 틀', scale: 0.72, tip: T.moving0, pos: () => W(0.95 + D.o, 0.98, 0) },
    { stage: 0, text: '완성품 벨트', scale: 0.72, tip: T.belt0, pos: () => [1.15, 0.3, 1.0] },
    { stage: 1, text: '플라스틱 알갱이', scale: 0.62, tip: T.pellet1, pos: () => W(-1.0, 1.25, 0) },
    { stage: 1, text: '가열 통', scale: 0.62, tip: T.barrel1, pos: () => W(-0.4, 0.56, 0) },
    { stage: 1, text: '히터', scale: 0.62, tip: T.heater1, pos: () => W(-0.86, 0.8, 0) },
    { stage: 1, text: '나사 축', scale: 0.62, tip: T.shaft1, pos: () => W(-1.25, -0.55, 0.2) },
    { stage: 1, text: '모인 녹은 플라스틱', scale: 0.62, tip: T.melt1, pos: () => W(-0.36, -0.8, 0.2) },
    { stage: 1, text: '틀 속 빈 곳', scale: 0.62, tip: T.mold1, pos: () => W(0.1, -1.34, 0.2) },
    { stage: 1, text: '밀어내는 핀', scale: 0.62, tip: T.pin1, pos: () => W(0.95 + D.o, -0.95, 0.2) },
    { stage: 1, text: '나사 모터', scale: 0.62, tip: T.motor, pos: () => W(-2.45 - D.r, 0.78, 0) },
    { stage: 1, text: '축을 미는 힘', scale: 0.55, tip: null, pos: () => W(-2.1 - D.r, -0.68, 0.3), show: () => D.c >= 0.8 && D.c <= 3.5 },
    { stage: 1, text: '나사가 뒤로 감', scale: 0.55, tip: null, pos: () => W(-2.18 - D.r, -0.68, 0.3), show: () => D.c >= 4.0 && D.c <= 8.7 },
    { stage: 2, text: '가열 통', scale: 0.28, tip: T.barrel2, pos: () => W(-1.0, 0.48, 0) },
    { stage: 2, text: '히터', scale: 0.28, tip: T.heater2, pos: () => W(-0.6, 0.48, 0) },
    { stage: 2, text: '나사 홈', scale: 0.28, tip: T.groove2, pos: () => W(D.xt - 0.62, -0.4, 0.2) },
    { stage: 2, text: '막는 고리', scale: 0.28, tip: T.ring2, pos: () => W(D.xt - 0.32, -0.5, 0.2) },
    { stage: 2, text: '앞에 모인 것', scale: 0.28, tip: T.melt2, pos: () => W(-0.17, 0.42, 0) },
    { stage: 2, text: '노즐', scale: 0.28, tip: T.nozzle2, pos: () => W(0.16, -0.24, 0.1) },
    { stage: 2, text: '나사가 미는 힘', scale: 0.26, tip: null, pos: () => W(D.xt + 0.08, -0.28, 0.2), show: () => D.c >= 0.8 && D.c <= 3.5 },
    { stage: 2, text: '녹은 것이 미는 힘', scale: 0.26, tip: null, pos: () => W(D.xt + 0.12, -0.28, 0.2), show: () => D.c >= 4.0 && D.c <= 8.7 },
    { stage: 3, text: '고정 쪽 틀', scale: 0.46, tip: T.insert3, pos: () => W(0.18, 0.8, 0) },
    { stage: 3, text: '움직이는 쪽 틀', scale: 0.46, tip: T.moving3, pos: () => W(0.92 + D.o, 0.8, 0) },
    { stage: 3, text: '밀어내는 핀', scale: 0.46, tip: T.pin1, pos: () => W(1.02 + D.o - 0.5 * D.e, -0.78, 0.1) },
    { stage: 3, text: '녹은 것이 오는 길', scale: 0.46, tip: T.nozzle3, pos: () => W(-0.02, -0.5, 0.1) },
    { stage: 3, text: '냉각수 길', scale: 0.46, tip: T.cool3, pos: () => W(0.14, -0.86, 0.1) },
    { stage: 3, text: '그릇이 되는 곳', scale: 0.46, tip: T.bowl3, pos: () => W(0.62 + D.o, -1.1, 0.1), show: () => D.c < 10.2 },
    { stage: 3, text: '완성품 벨트', scale: 0.46, tip: T.belt3, pos: () => [0.5, 0.62, 0.35] }
  ];
  const tagRoot = grp(g, 'tags');
  const tagWraps = TAGS.map((t) => {
    const w = named(new THREE.Group(), `tagWrap_${t.stage}_${t.text}`);
    w.add(leaderTo(tag(t.text, v3(0, 0, 0)), t.tip === null ? w : t.tip));
    w.scale.set(t.scale, t.scale, 1);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const mM = new THREE.Matrix4();
  const tmp2: [number, number] = [0, 0];
  const colHot = new THREE.Color(0xee6a25);
  const colCold = new THREE.Color(0xf4e0a4);
  const colPellet = new THREE.Color(0xf7eba9);
  const colMelt = new THREE.Color(0xee6a25);
  const colTmp = new THREE.Color();

  // 틀 길의 점: 채운 면 앞의 점은 숨긴다(상태 하나를 다시 쓴다)
  const fs = { fid: 0, shrink: 1, v: 0, xf: 0, sBot: 0, xw: 0 };
  const fput = (x: number, y: number, ok: boolean): void => {
    if (ok && fs.shrink > 0) {
      mM.makeScale(fs.shrink, fs.shrink, fs.shrink);
      mM.setPosition(x, y, 0.012);
    } else mM.makeScale(0, 0, 0);
    fillDots.setMatrixAt(fs.fid++, mM);
  };
  const fokY = (xx: number, yy: number): boolean => {
    if (fs.v < K.V1 + K.V2) return fs.v >= K.V1 && Math.abs(yy) <= fs.sBot * K.roOf(0.3825) - 0.014 && xx <= K.X_B1;
    if (xx <= K.X_B1) return true;
    return xx <= fs.xw - 0.018;
  };

  const setStageVis = (): void => {
    for (const e of vis) e.o.visible = e.m[stage]!;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === stage;
    const inside = stage === 1 || stage === 2;
    grooveDots.visible = inside;
    ringDots.visible = inside;
    meltBack.visible = inside;
  };

  const apply = (): void => {
    K.drive(tm, D);
    const { c, h, r, xt, theta, g: gg, o, e, v } = D;
    screwFollow.position.x = xt;
    screwG.rotation.x = theta;
    checkRing.position.x = xt - 0.3 + gg;
    carriage.position.x = -r;
    moldG.position.x = o;
    ejectorG.position.x = -e;
    // 나사 앞쪽의 녹은 덩어리
    meltBack.position.x = xt - 0.2;
    meltBack.scale.x = Math.max(1e-4, -0.22 - xt);

    // 그릇
    K.bowlPose(c, o, e, bp);
    partG.visible = bp.on;
    partG.position.set(bp.x, bp.y, bp.z);
    colTmp.copy(colHot).lerp(colCold, K.Q((c - 3.5) / 5));
    bowlMat.color.copy(colTmp);
    if (bp.on) {
      if (stage === 0) partFull.update(v);
      else partHalf.update(v);
    }

    // 벨트의 흰 줄(한 주기 10 칸)
    const sh = K.beltShift(c);
    const SP = 0.142;
    for (let k = 0; k < NSTR; k++) {
      const z = -1.8 + K.mod(SP * k + sh, SP * NSTR);
      if (z > 0.3 - 0.012) mM.makeScale(0, 0, 0);
      else {
        mM.makeTranslation(0.9, 0.5, z);
      }
      stripes.setMatrixAt(k, mM);
    }
    stripes.instanceMatrix.needsUpdate = true;

    // 홈 속 재료
    if (stage === 1 || stage === 2) {
      const Mv = K.A * K.S * h;
      const kmin = Math.ceil(-Mv / K.DM);
      const kmax = Math.floor((K.GM_END - Mv) / K.DM);
      let id = 0;
      for (let k = kmin; k <= kmax && id < NROW * 3; k++) {
        for (let j = 0; j < 3; j++) {
          if (id >= NROW * 3) break;
          const m = k * K.DM + Mv + K.DOT_DM[j]!;
          let sc = 0;
          let q = 0;
          if (m >= 0 && m <= K.GM_END) {
            q = K.qOfM(m);
            const xg = xt + q + K.DOT_O[j]!;
            sc = K.clamp01((xg + 1.8) / 0.18) * K.clamp01((K.GM_END - m) / K.DM);
          }
          if (sc <= 0) {
            mM.makeScale(0, 0, 0);
            grooveDots.setMatrixAt(id, mM);
            id++;
            continue;
          }
          const f = K.clamp01((q + 0.88) / 0.32);
          const sa = K.lerp(0.024, 0.034, f) * sc;
          const sr = K.lerp(0.024, 0.014, f) * sc;
          const st = K.lerp(0.024, 0.034, f) * sc;
          const eta = (K.TAU * q) / K.P + PI;
          const rm = (Math.max(K.rrOf(q), K.rrOf(q + K.DOT_O[j]!)) + K.RB) / 2;
          const ce = Math.cos(eta);
          const se = Math.sin(eta);
          mM.set(sa, 0, 0, q + K.DOT_O[j]!, 0, sr * ce, -st * se, rm * ce, 0, sr * se, st * ce, rm * se, 0, 0, 0, 1);
          grooveDots.setMatrixAt(id, mM);
          // 색: 알갱이(옅은 노랑) → 녹은 덩어리(붉은 주황)
          colTmp.copy(colPellet).lerp(colMelt, f);
          grooveDots.setColorAt(id, colTmp);
          id++;
        }
      }
      for (; id < NROW * 3; id++) {
        mM.makeScale(0, 0, 0);
        grooveDots.setMatrixAt(id, mM);
      }
      grooveDots.instanceMatrix.needsUpdate = true;
      if (grooveDots.instanceColor) grooveDots.instanceColor.needsUpdate = true;

      // 고리 사이로 흐르는 재료
      const act = K.clamp01(h * 25) * K.clamp01((1 - h) * 25) * (gg / 0.03);
      let rid = 0;
      for (let pth = 0; pth < 4; pth++) {
        const ang = (pth * PI) / 2;
        const ca = Math.cos(ang);
        const sa2 = Math.sin(ang);
        for (let k = -40; k < NRK - 40; k++) {
          const d = 0.07 * k + 2.8 * h;
          let sc = 0;
          if (act > 1e-3 && d >= 0 && d <= K.RING_LEN) sc = act * Math.min(1, d / 0.02, (K.RING_LEN - d) / 0.02) * 0.01;
          if (sc > 0) {
            K.ringPoint(d, tmp2);
            mM.makeScale(sc, sc, sc);
            mM.setPosition(tmp2[0], tmp2[1] * ca, tmp2[1] * sa2);
          } else mM.makeScale(0, 0, 0);
          ringDots.setMatrixAt(rid++, mM);
        }
      }
      ringDots.instanceMatrix.needsUpdate = true;

      // 깔때기 아래로 떨어지는 알갱이
      const F = K.A * K.S * h - K.gmAt(-1.68 - xt);
      const off = (F * 1.26) / (K.A * K.S);
      let did = 0;
      for (let line = 0; line < 2; line++) {
        const x = line === 0 ? -1.74 : -1.62;
        for (let k = 0; k < 18; k++) {
          const d = K.mod(0.07 * k + 0.035 * line + off, 1.26);
          if (d <= 0.3) {
            const sc = Math.min(1, (0.3 - d) / 0.04);
            mM.makeScale(sc, sc, sc);
            mM.setPosition(x, 0.44 - d, -0.05);
          } else mM.makeScale(0, 0, 0);
          dropMesh.setMatrixAt(did++, mM);
        }
      }
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    // 틀 길을 따라 흐르는 점
    if (stage >= 1 && c < 4.0) {
      const off = 2.1 * (1 - r / K.S);
      const shrink = 1 - K.clamp01((c - 3.5) / 0.5);
      fs.v = v;
      fs.shrink = shrink;
      fs.xf = K.gateFrontX(Math.min(v, K.V1));
      fs.sBot = Math.sqrt(K.clamp(v - K.V1, 0, K.V2) / K.V2);
      fs.xw = K.wallEndX(K.clamp(v - K.V1 - K.V2, 0, K.V3));
      fs.fid = 0;
      for (let k = -(NFK - 19); k <= 18; k++) {
        const d = 0.07 * k + off;
        if (d < 0 || d > K.FILL_L_END) {
          fput(0, 0, false);
          fput(0, 0, false);
          continue;
        }
        const br = K.fillPoint(d, tmp2);
        const x = tmp2[0];
        const y = tmp2[1];
        if (br === 0) {
          fput(x, 0, fs.v < K.V1 ? x <= fs.xf : true);
          fput(0, 0, false);
        } else {
          fput(x, y, fokY(x, y));
          fput(x, -y, fokY(x, -y));
        }
      }
      fillDots.instanceMatrix.needsUpdate = true;
      fillDots.visible = stage >= 1;
    } else {
      fillDots.visible = false;
    }

    // 화살표
    aInject.position.set(-2.4 - r, -0.46, 0.3);
    aInject.visible = stage === 1 && c >= 0.8 && c <= 3.5;
    aBack.position.set(-1.95 - r, -0.46, 0.3);
    aBack.visible = stage === 1 && c >= 4.0 && c <= 8.7;
    aPush.position.set(xt - 0.3, -0.15, 0.22);
    aPush.visible = stage === 2 && c >= 0.8 && c <= 3.5;
    aMelt.position.set(xt - 0.05, -0.15, 0.22);
    aMelt.visible = stage === 2 && c >= 4.0 && c <= 8.7;
    const heatOn = stage === 3 && c >= 2.3 && c <= 9.0;
    for (let i = 0; i < heatFixed.length; i++) {
      heatFixed[i]!.visible = heatOn;
      heatCore[i]!.visible = heatOn;
    }

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      const w = tagWraps[i]!;
      const p = t.pos();
      w.position.set(p[0], p[1], p[2]);
      w.visible = t.stage === stage && (t.show === undefined || t.show());
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = D.c;
    out.push({ label: '지금', value: K.nowText(c) });
    if (stage === 1 || stage === 2) {
      out.push({ label: '나사의 회전', value: c >= 4.0 && c < 8.7 ? '돌고 있음' : '멈춤' });
      out.push({ label: '나사 앞에 모인 양(틀을 채울 양 = 100%)', value: `${Math.round((100 * D.r) / K.S1)}%` });
    }
    if (stage === 2) out.push({ label: '막는 고리', value: D.g < 0.0005 ? '닫힘' : '열림' });
    if (stage === 3) {
      let fill: string;
      if (c < 3.5) fill = `${Math.round(100 * Math.min(1, (K.S - D.r) / K.S1))}%`;
      else if (c < 10.9) fill = '100%(그릇 모양)';
      else fill = '0%(비어 있음)';
      out.push({ label: '틀에 채운 양', value: fill });
      out.push({ label: '더 눌러 넣은 양(모형)', value: c < 2.3 ? '0%' : c < 3.5 ? `${(6 * K.Q((c - 2.3) / 1.2)).toFixed(1)}%` : '6%' });
    }
    const principle = [
      '나사는 돌 때 재료를 녹이고 모아요. 다음에는 회전을 거의 멈춘 채 앞으로 밀려 재료를 틀에 넣어요.',
      '홈이 얕아지면 알갱이 사이의 공기가 빠지고 재료가 눌려요. 히터의 열과 비벼지는 열이 재료를 녹여요. 앞에 모인 재료의 압력이 나사를 뒤로 밀어요.',
      '모을 때는 압력이 고리를 앞으로 밀어 길을 열어요. 쏠 때는 앞의 압력이 고리를 뒤로 밀어 고정 자리에 붙여요. 그래서 녹은 재료는 노즐 쪽으로 가요.',
      '식으면 플라스틱의 부피가 줄어요. 틀 길이 굳기 전까지 조금 더 누르면 줄어드는 만큼을 채울 수 있어요. 냉각수가 틀에서 열을 가져간 뒤에 틀을 열어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '뜨거운 통과 녹은 플라스틱에 닿으면 심하게 데어요. 닫히는 틀과 움직이는 부분에 끼일 수 있어요. 움직이는 기계나 열린 틀에 손을 넣지 마세요. 고치는 사람은 전원을 끊고 켜지 못하게 잠근 뒤, 뜨거운 부분과 남은 압력도 확인해요. 실제 기계는 안전문을 닫아야 움직여요.' });
    out.push({ label: '메모', value: '주사기처럼 밀어내지만, 나사는 돌면서 재료를 녹이고 모으는 일도 해요. 모형의 크기와 시간, 채우는 순서는 줄여서 보여요. 전기 모터로 앞뒤를 움직이는 기계와 다른 모양의 막는 고리도 있어요.' });
    const m3 = [
      '안전문과 전기·기름·냉각수 관은 생략했어요.',
      '앞쪽 반을 떼어 속을 보였어요. 점은 홈에 가득 찬 재료 중 일부예요. 히터와 비벼지는 열의 비는 재료와 기계마다 달라요.',
      '앞쪽 반을 떼어 속을 보였어요. 점은 홈에 가득 찬 재료 중 일부예요. 히터와 비벼지는 열의 비는 재료와 기계마다 달라요.',
      '뒤쪽 반만 남긴 그릇이에요. 실제로는 온 그릇이 나와요. 파란 ⊙는 물이 앞으로, ⊗는 뒤로 흐르는 길이며 바깥 관으로 이어져요. 빨간 짧은 화살표는 열이 냉각수 쪽으로 가는 방향이에요. 노즐의 점은 방향만 보여요. 떨어진 그릇은 벨트가 덮개 속으로 옮겨요.'
    ];
    out.push({ label: '메모', value: m3[stage]! });
    return out;
  };

  const views = [
    { pos: [0.25, 2.55, 6.0] as [number, number, number], target: [0, 1.5, -0.1] as [number, number, number] },
    { pos: [0.02, 1.95, 5.55] as [number, number, number], target: [0, 1.62, -0.1] as [number, number, number] },
    { pos: [-0.3, 1.96, 1.45] as [number, number, number], target: [-0.31, 1.75, 0] as [number, number, number] },
    { pos: [1.1, 1.7, 3.0] as [number, number, number], target: [1.1, 1.4, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '그릇 만들기', hint: '틀을 채우고 식히면 새 그릇이 나와요. 틀이 닫히고 열리는 차례를 보세요.', view: views[0]! },
      { id: 'cut', label: '속 보기', hint: '나사가 돌 때 알갱이와 나사는 각각 어느 쪽으로 가나요? 틀을 채울 때는 나사가 돌지 않아요.', view: views[1]! },
      { id: 'ring', label: '모으고 쏘기', hint: '모을 때는 고리 사이의 길이 열려요. 앞으로 쏠 때는 고리가 나사에 닿아 길을 막아요.', view: views[2]! },
      { id: 'mold', label: '채우고 식히기', hint: '녹은 플라스틱이 바닥에서 벽으로 차요. 잠깐 더 누르고 식힌 뒤 핀이 밀어내요.', view: views[3]! }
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
      partFull.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh === true) m.geometry.dispose();
      });
      partHalf.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh === true) m.geometry.dispose();
      });
    }
  };
}
