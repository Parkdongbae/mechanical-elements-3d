// 067 구슬 나사 — 식과 모양 도우미(three). 설계표 docs/modern100-sheets/067.md
// 좌표: 나사 축의 방향이 x. 각 φ 는 +y 에서 +z 쪽으로 잰다(위치 (x, r cos φ, r sin φ), rotation.x 의 + 방향).
// 너트 좌표 = 너트의 가운데가 x 0, 축 중심이 (y, z) = (0, 0).
import * as THREE from 'three';
import { merge } from '../../models/parts/geom';

export const TAU = Math.PI * 2;
export const T = 14;
export const P = 0.3;
export const H = P / TAU;
export const RM = 0.45;
export const RB = 0.085;
export const LAM = Math.atan(H / RM);
export const CL = Math.cos(LAM);
export const SL = Math.sin(LAM);
const CA = Math.SQRT1_2;
/** 구슬이 도는 양 / 축이 도는 양 (구름 조건에서 이끌어 냄) */
export const KAP = 0.5 * (1 - ((RB * CA) / RM) * CL * CL);
export const PH0 = Math.PI / 2;
export const PH1 = PH0 + 5 * Math.PI;
export const PHM = (PH0 + PH1) / 2;
/** 홈 길이 */
export const LG = (5 * Math.PI * RM) / CL;
export const LEG = 0.42;
export const BALLS = 52;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
export const S = (x: number): number => {
  const c = cl01(x);
  return c * c * (3 - 2 * c);
};
const dS = (x: number): number => (x <= 0 || x >= 1 ? 0 : 6 * x * (1 - x));
/** 너트가 간 비율 0~1 */
export const qOf = (t: number): number => {
  const c = mod(t, T);
  return S((c - 0.5) / 6) - S((c - 7.5) / 6);
};
/** q 의 변화율(1/초) */
export const dqOf = (t: number): number => {
  const c = mod(t, T);
  return (dS((c - 0.5) / 6) - dS((c - 7.5) / 6)) / 6;
};
/** 너트의 자리(세계 x) */
export const nutX = (q: number): number => -0.28 + 0.9 * q;
/** 축의 회전각(라디안). 오른나사라 + 로 돌면 너트는 −x 로 간다 */
export const thetaOf = (q: number): number => (-0.9 * q) / H;

// ───────────── 구슬이 도는 닫힌 길 ─────────────
type V3 = [number, number, number];
const hel = (p: number): V3 => [H * (p - PHM), RM * Math.cos(p), RM * Math.sin(p)];
const helT = (p: number): V3 => [SL, -CL * Math.sin(p), CL * Math.cos(p)];
const E0 = hel(PH1);
const TE = helT(PH1);
const N0 = hel(PH0);
const TN = helT(PH0);
const lin = (a: V3, k: number, b: V3): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const E1 = lin(E0, LEG, TE);
const N1 = lin(N0, -LEG, TN);
const CA1 = lin(E1, 0.5, TE);
const CB1 = lin(N1, -0.5, TN);
const bez = (u: number, o: Float64Array): void => {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  for (let k = 0; k < 3; k++) o[k] = E1[k]! * a + CA1[k]! * b + CB1[k]! * c + N1[k]! * d;
};
const dbez = (u: number, o: Float64Array): void => {
  const v = 1 - u;
  const a = 3 * v * v;
  const b = 6 * v * u;
  const c = 3 * u * u;
  for (let k = 0; k < 3; k++) o[k] = (CA1[k]! - E1[k]!) * a + (CB1[k]! - CA1[k]!) * b + (N1[k]! - CB1[k]!) * c;
};
const MT = 4000;
const TAB = new Float64Array(MT + 1);
{
  const a = new Float64Array(3);
  const b = new Float64Array(3);
  bez(0, a);
  for (let i = 1; i <= MT; i++) {
    bez(i / MT, b);
    TAB[i] = TAB[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!);
    a.set(b);
  }
}
/** 이어 주는 베지어 조각의 길이 */
export const LB = TAB[MT]!;
/** 닫힌 길의 전체 길이 */
export const L = LG + 2 * LEG + LB;
const tmpB = new Float64Array(3);

/** 길 위 s 의 점 p 와 단위 접선 t (너트 좌표) */
export function pathAt(s0: number, p: Float64Array, t: Float64Array): void {
  const s = mod(s0, L);
  if (s < LG) {
    const ph = PH0 + (s * CL) / RM;
    p[0] = H * (ph - PHM);
    p[1] = RM * Math.cos(ph);
    p[2] = RM * Math.sin(ph);
    t[0] = SL;
    t[1] = -CL * Math.sin(ph);
    t[2] = CL * Math.cos(ph);
  } else if (s < LG + LEG) {
    const d = s - LG;
    for (let k = 0; k < 3; k++) {
      p[k] = E0[k]! + TE[k]! * d;
      t[k] = TE[k]!;
    }
  } else if (s < LG + LEG + LB) {
    const q = s - LG - LEG;
    let a = 0;
    let b = MT;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (TAB[m]! <= q) a = m;
      else b = m;
    }
    const u = (a + (q - TAB[a]!) / (TAB[b]! - TAB[a]!)) / MT;
    bez(u, p);
    dbez(u, tmpB);
    const l = Math.hypot(tmpB[0]!, tmpB[1]!, tmpB[2]!);
    for (let k = 0; k < 3; k++) t[k] = tmpB[k]! / l;
  } else {
    const d = L - s;
    for (let k = 0; k < 3; k++) {
      p[k] = N0[k]! - TN[k]! * d;
      t[k] = TN[k]!;
    }
  }
}

/** 구슬의 처음 좌표 (t, r, b): r 은 축에서 바깥쪽 단위 벡터에서 t 성분을 뺀 것, b = t × r */
export function frameAt(p: Float64Array, t: Float64Array, r: Float64Array, b: Float64Array): void {
  const rl = Math.hypot(p[1]!, p[2]!);
  const y = p[1]! / rl;
  const z = p[2]! / rl;
  const d = y * t[1]! + z * t[2]!;
  let ry = y - d * t[1]!;
  let rz = z - d * t[2]!;
  let rx = -d * t[0]!;
  const l = Math.hypot(rx, ry, rz);
  rx /= l;
  ry /= l;
  rz /= l;
  r[0] = rx;
  r[1] = ry;
  r[2] = rz;
  b[0] = t[1]! * rz - t[2]! * ry;
  b[1] = t[2]! * rx - t[0]! * rz;
  b[2] = t[0]! * ry - t[1]! * rx;
}

/** 길 위 s 에서 구슬이 b 둘레로 더 도는 각(라디안). 길을 한 바퀴 돌면 정확히 22바퀴 */
export const spinAt = (s0: number): number => {
  const s = mod(s0, L);
  return s < LG ? (TAU * 21.3086 * s) / LG : TAU * (21.3086 + (0.6914 * (s - LG)) / (L - LG));
};

/** k 번 구슬의 길 위 자리 */
export const ballS = (k: number, theta: number): number => mod(0.75 + (k * L) / BALLS + (KAP * theta * RM) / CL, L);

// ───────────── 관 ─────────────
export const TUBE_OPEN: V3 = [0, 0.43, 0.9];

/** s 구간의 관 중심선과 (n, b) 틀. n 은 카메라 쪽 방향에서 접선 성분을 뺀 것, b = t × n */
export function tubeFrames(sA: number, sB: number, n: number): { pts: THREE.Vector3[]; ns: THREE.Vector3[]; bs: THREE.Vector3[] } {
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  const bs: THREE.Vector3[] = [];
  const p = new Float64Array(3);
  const t = new Float64Array(3);
  const v = new THREE.Vector3(TUBE_OPEN[0], TUBE_OPEN[1], TUBE_OPEN[2]);
  for (let i = 0; i <= n; i++) {
    pathAt(sA + ((sB - sA) * i) / n, p, t);
    const tv = new THREE.Vector3(t[0], t[1], t[2]);
    const nv = v.clone().addScaledVector(tv, -v.dot(tv)).normalize();
    pts.push(new THREE.Vector3(p[0], p[1], p[2]));
    ns.push(nv);
    bs.push(new THREE.Vector3().crossVectors(tv, nv));
  }
  return { pts, ns, bs };
}

// ───────────── 홈 단면 ─────────────
export const RG = 0.0885;
export const EG = (RG - RB) * CA;
export const G0 = 0.03;
export const HALF = Math.sqrt(RG * RG - (G0 + EG) ** 2) - EG;
/** 축의 반지름: 나선 중심에서 축 방향으로 w 떨어진 곳 */
export const rShaft = (w: number): number => {
  const d = Math.abs(w) * CL;
  return d < HALF ? RM + EG - Math.sqrt(RG * RG - (d + EG) ** 2) : RM - G0;
};
/** 너트 구멍의 반지름 */
export const rNut = (w: number): number => {
  const d = Math.abs(w) * CL;
  return d < HALF ? RM - EG + Math.sqrt(RG * RG - (d + EG) ** 2) : RM + G0;
};
const wrapW = (v: number): number => v - P * Math.round(v / P);

/** 격자 (nu+1)×(nv+1). 삼각형 (A,B,C),(B,D,C) 의 앞면이 ∂u×∂v 쪽, flip 이면 반대 */
export function gridSurface(
  nu: number,
  nv: number,
  fn: (i: number, j: number, o: number[]) => void,
  flip: boolean,
  nrm?: (i: number, j: number, o: number[]) => void
): THREE.BufferGeometry {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const nor = nrm ? new Float32Array((nu + 1) * (nv + 1) * 3) : null;
  const o = [0, 0, 0];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      fn(i, j, o);
      pos.set(o, (j * (nu + 1) + i) * 3);
      if (nrm && nor) {
        nrm(i, j, o);
        nor.set(o, (j * (nu + 1) + i) * 3);
      }
    }
  }
  const idx = new Uint32Array(nu * nv * 6);
  let m = 0;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      if (flip) idx.set([a, c, b, b, c, d], m);
      else idx.set([a, b, c, b, d, c], m);
      m += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (!nor) g.computeVertexNormals();
  return g;
}

/** 홈 면 r(w) 의 법선(바깥 향): 곡면 ρ = r(x − xc(φ)) 의 기울기 (−r′, ρ̂, r′·H/r φ̂) */
function grooveNormal(nut: boolean, w: number, phi: number, sign: number, o: number[]): void {
  const d = Math.abs(w) * CL;
  let fp = 0;
  let r = nut ? RM + G0 : RM - G0;
  if (d < HALF) {
    const u = d + EG;
    const sq = Math.sqrt(RG * RG - u * u);
    fp = ((nut ? -u : u) / sq) * CL * Math.sign(w);
    r = nut ? RM - EG + sq : RM + EG - sq;
  }
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const k = (fp * H) / r;
  let nx = -fp;
  let ny = cp - k * sp;
  let nz = sp + k * cp;
  const l = Math.hypot(nx, ny, nz) * sign;
  nx /= l;
  ny /= l;
  nz /= l;
  o[0] = nx;
  o[1] = ny;
  o[2] = nz;
}

/**
 * 홈 면의 격자 선. 선이 나선을 따라가므로 홈 모서리가 톱니처럼 보이지 않는다.
 * 모서리(|w| = HALF/CL)에는 선을 두 개 겹쳐 두고, 한쪽은 홈의 법선, 다른 쪽은 원통 면의 법선을 쓴다(wn 은 법선을 잴 때의 w).
 */
function helixLines(m0: number, m1: number): { w: number; wn: number }[] {
  const hw = HALF / CL;
  const e = 1e-6;
  const out: { w: number; wn: number }[] = [];
  const N = 18;
  for (let m = m0; m <= m1; m++) {
    for (let k = 0; k <= N; k++) {
      const w = -hw + (2 * hw * k) / N;
      out.push({ w: m * P + w, wn: k === 0 ? -hw + e : k === N ? hw - e : w });
    }
    const gap = P - 2 * hw;
    for (let k = 0; k <= 3; k++) out.push({ w: m * P + hw + (gap * k) / 3, wn: hw + e });
  }
  return out;
}

/** 두 점열 A, B 사이의 띠. 앞면이 want 쪽을 향하도록 방향을 맞춘다 */
export function strip(A: number[][], B: number[][], want: V3): THREE.BufferGeometry {
  const tris: number[][][] = [];
  for (let i = 0; i + 1 < A.length; i++) {
    tris.push([A[i]!, A[i + 1]!, B[i]!], [A[i + 1]!, B[i + 1]!, B[i]!]);
  }
  let sum = 0;
  for (const [a, b, c] of tris) {
    const ux = b![0]! - a![0]!;
    const uy = b![1]! - a![1]!;
    const uz = b![2]! - a![2]!;
    const vx = c![0]! - a![0]!;
    const vy = c![1]! - a![1]!;
    const vz = c![2]! - a![2]!;
    sum += (uy * vz - uz * vy) * want[0] + (uz * vx - ux * vz) * want[1] + (ux * vy - uy * vx) * want[2];
  }
  const pos: number[] = [];
  for (const [a, b, c] of tris) {
    const list = sum >= 0 ? [a!, b!, c!] : [a!, c!, b!];
    for (const p of list) pos.push(p[0]!, p[1]!, p[2]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 부채꼴 덮개: 중심 c 와 고리 점열 ring 으로 이은 닫힌 부채. 앞면이 want 쪽 */
function fan(c: number[], ring: number[][], want: V3): THREE.BufferGeometry {
  const A: number[][] = [];
  const B: number[][] = [];
  for (let i = 0; i < ring.length; i++) {
    A.push(ring[i]!);
    B.push(c);
  }
  return strip(A, B, want);
}

// ───────────── 나사 축 ─────────────
export const SHAFT_X0 = -1.4;
export const SHAFT_X1 = 1.75;
const SHAFT_NP = 96;
/** 축의 홈 중심선: x = −0.28 + H(φ − φm) (축 좌표). w = 그 선에서 축 방향으로 잰 거리를 한 피치 안으로 접은 값 */
const shaftW = (x: number, phi: number): number => wrapW(x + 0.28 - H * (phi - PHM));

/** 축 표면. 나선을 따라가는 선의 격자에 홈 반지름을 얹고(양 끝은 x 를 끝에 맞춘다), 법선은 식으로 구한다. 끝 면은 같은 점의 고리로 닫는다 */
export function shaftGeo(): THREE.BufferGeometry {
  const pj = (j: number): number => (TAU * j) / SHAFT_NP;
  const xc = (phi: number): number => -0.28 + H * (phi - PHM);
  const lines = helixLines(
    Math.floor((SHAFT_X0 - xc(TAU)) / P) - 1,
    Math.ceil((SHAFT_X1 - xc(0)) / P) + 1
  );
  const nx = lines.length - 1;
  const at = (x: number, phi: number, o: number[]): void => {
    const r = rShaft(shaftW(x, phi));
    o[0] = x;
    o[1] = r * Math.cos(phi);
    o[2] = r * Math.sin(phi);
  };
  const xAt = (i: number, phi: number): number =>
    Math.max(SHAFT_X0, Math.min(SHAFT_X1, xc(phi) + lines[i]!.w));
  const surf = gridSurface(
    nx,
    SHAFT_NP,
    (i, j, o) => at(xAt(i, pj(j)), pj(j), o),
    true,
    (i, j, o) => grooveNormal(false, lines[i]!.wn, pj(j), 1, o)
  );
  const ends = [SHAFT_X0, SHAFT_X1].map((x) => {
    const ring: number[][] = [];
    for (let j = 0; j <= SHAFT_NP; j++) {
      const o = [0, 0, 0];
      at(x, pj(j), o);
      ring.push(o);
    }
    return fan([x, 0, 0], ring, [x === SHAFT_X0 ? -1 : 1, 0, 0]);
  });
  return merge([surf, ...ends]);
}

// ───────────── 너트의 아래쪽 절반 ─────────────
export const NUT_L = 0.6;
export const NUT_R = 0.74;

/** x ±0.60, φ 90°~270°. body = 안쪽 홈 면·바깥 면·양 끝 면, cut = y 0 의 잘린 면 두 개(살구색) */
export function nutLowerGeo(): { body: THREE.BufferGeometry; cut: THREE.BufferGeometry } {
  const nx = 192;
  const np = 72;
  const xi = (i: number): number => -NUT_L + (2 * NUT_L * i) / nx;
  const pj = (j: number): number => PH0 + (Math.PI * j) / np;
  const rIn = (x: number, ph: number): number => rNut(wrapW(x - H * (ph - PHM)));
  const pt = (x: number, r: number, ph: number): number[] => [x, r * Math.cos(ph), r * Math.sin(ph)];
  const lines = helixLines(Math.floor(-NUT_L / P) - 2, Math.ceil(NUT_L / P) + 2);
  const xLine = (i: number, ph: number): number =>
    Math.max(-NUT_L, Math.min(NUT_L, H * (ph - PHM) + lines[i]!.w));
  const inner = gridSurface(
    lines.length - 1,
    np,
    (i, j, o) => o.splice(0, 3, ...pt(xLine(i, pj(j)), rIn(xLine(i, pj(j)), pj(j)), pj(j))),
    false,
    (i, j, o) => grooveNormal(true, lines[i]!.wn, pj(j), -1, o)
  );
  const outer = gridSurface(
    nx,
    np,
    (i, j, o) => o.splice(0, 3, ...pt(xi(i), NUT_R, pj(j))),
    true,
    (_i, j, o) => o.splice(0, 3, 0, Math.cos(pj(j)), Math.sin(pj(j)))
  );
  const ends: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const x = sg * NUT_L;
    const A: number[][] = [];
    const B: number[][] = [];
    for (let j = 0; j <= np; j++) {
      A.push(pt(x, rIn(x, pj(j)), pj(j)));
      B.push(pt(x, NUT_R, pj(j)));
    }
    ends.push(strip(A, B, [sg, 0, 0]));
  }
  const cuts: THREE.BufferGeometry[] = [];
  for (const j of [0, np]) {
    const A: number[][] = [];
    const B: number[][] = [];
    for (let i = 0; i <= nx; i++) {
      A.push(pt(xi(i), rIn(xi(i), pj(j)), pj(j)));
      B.push(pt(xi(i), NUT_R, pj(j)));
    }
    cuts.push(strip(A, B, [0, 1, 0]));
  }
  return { body: merge([inner, outer, ...ends]), cut: merge(cuts) };
}

// ───────────── 2단계 도우미 ─────────────
export const FLAT_D = (q: number): number => -0.3 + 0.6 * q;
