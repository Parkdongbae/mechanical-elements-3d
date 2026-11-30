// 428 고무 라이닝 회전 기관 전용 키트 — 상수 K428, 벽 반지름 w428, 볼록 껍질, 고무 안감 반지름(liningRadii428),
// 안감 띠·증기 채움 띠(매 프레임 모양이 바뀌는 메시), 몸통 네 조각·뒤판·덮개, 거미·롤러, 증기 점.
// 설계표 docs/mm507-sheets/428.md 의 「키트 추가」·해석 식 그대로. 거미 각 θ 하나만 입력.
import * as THREE from 'three';
import { castIron, darkSteel, glass, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;

export const K428 = {
  /** 축 B (x, y) */
  B: [0, 1.5] as V2,
  /** 벽에 붙은 안감 안쪽 반지름 */
  R_IN: 0.76,
  /** 안감 바깥 ~ 벽 사이 두께(안감 0.038 + 틈 0.002) */
  T: 0.04,
  /** 안감 두께 */
  LIN_T: 0.038,
  /** 꼭짓점(안감 안쪽 면) 반지름 */
  R_APEX: 0.88,
  /** 꼭짓점 둘레 접선 직선이 벽 원에 닿는 각(도) = acos(0.76 / 0.88) */
  BETA: Math.acos(0.76 / 0.88) / DEG,
  R_ARM: 0.643,
  R_ROLL: 0.115,
  /** 롤러 자전(거미에 대해) = −(0.758 / 0.115) */
  SPIN: 0.758 / 0.115,
  /** 통로 세로 범위(위 통로 y 0.055 ~ 0.125) */
  CH_Y: [0.055, 0.125] as V2,
  PIPE_X: [1.23, 1.65] as V2,
  NS: 64,
  /** 한 무늬 주기 3 초, 각 속도 −40°/초, 처음 65° */
  TH0: 65,
  W_DEG: 40,
  LIN_Z: 0.1,
  FILL_Z: -0.115
};

const BETA = K428.BETA;
const WHITE = 0xffffff;
const GRAY = 0x8a8a8a;

/** 벽에 붙은 안감 안쪽 반지름 w(φ) — 관(0°·180°) 둘레 β 안에서는 꼭짓점에서 원 0.76 에 접하는 직선 */
export function w428(phiDeg: number): number {
  const a = ((((phiDeg + 180) % 360) + 360) % 360) - 180;
  const aa = Math.abs(a);
  const d = Math.min(aa, 180 - aa);
  if (d >= BETA) return K428.R_IN;
  return K428.R_IN / Math.cos((BETA - d) * DEG);
}

// ───────────── 볼록 껍질(Andrew 단조 사슬) ─────────────
type P = [number, number];
const cross = (o: P, a: P, b: P): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const sortPts = (pts: P[]): P[] => pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);

/** 위 사슬: 가장 왼쪽 점 → 가장 오른쪽 점 */
export function hullUpper428(pts: P[]): P[] {
  const s = sortPts(pts);
  const up: P[] = [];
  for (let i = s.length - 1; i >= 0; i--) {
    const p = s[i]!;
    while (up.length >= 2 && cross(up[up.length - 2]!, up[up.length - 1]!, p) <= 0) up.pop();
    up.push(p);
  }
  return up.reverse();
}

/** 아래 사슬: 가장 왼쪽 점 → 가장 오른쪽 점 */
export function hullLower428(pts: P[]): P[] {
  const s = sortPts(pts);
  const lo: P[] = [];
  for (const p of s) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 0) lo.pop();
    lo.push(p);
  }
  return lo;
}

/** 원점에서 각 φ 로 쏜 반직선이 사슬과 만나는 거리 */
function rayHit(chain: P[], phiDeg: number): number {
  const ux = Math.cos(phiDeg * DEG);
  const uy = Math.sin(phiDeg * DEG);
  for (let k = 0; k < chain.length - 1; k++) {
    const p = chain[k]!;
    const q = chain[k + 1]!;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const den = ux * dy - uy * dx;
    if (Math.abs(den) < 1e-14) continue;
    const t = (p[0] * dy - p[1] * dx) / den;
    const s = (p[0] * uy - p[1] * ux) / den;
    if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) return t;
  }
  return NaN;
}

const smoothstep = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

const UNIT_CIRCLE: P[] = Array.from({ length: K428.NS }, (_, i) => [Math.cos((2 * PI * i) / K428.NS), Math.sin((2 * PI * i) / K428.NS)] as P);
const AL: P = [-K428.R_APEX, 0];
const AR: P = [K428.R_APEX, 0];

function rollerPts(phiDeg: number): P[] {
  const cx = K428.R_ARM * Math.cos(phiDeg * DEG);
  const cy = K428.R_ARM * Math.sin(phiDeg * DEG);
  return UNIT_CIRCLE.map((u) => [cx + K428.R_ROLL * u[0], cy + K428.R_ROLL * u[1]] as P);
}

function wallPts(a0: number, a1: number): P[] {
  const n = Math.max(2, Math.floor(Math.abs(a1 - a0) / 1) + 1);
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    const w = w428(a);
    out.push([w * Math.cos(a * DEG), w * Math.sin(a * DEG)]);
  }
  return out;
}

/** 위 반쪽(φ 0° ~ 180°, 들어옴 = 왼쪽, 배기 = 오른쪽, 롤러는 180° → 0°) 한 장 — 아래 반쪽은 롤러 각을 180° 돌려 같은 식을 쓴다 */
function halfUpper(rolls: number[]): { r: Float64Array; blend: number | null; seal: number } {
  const A = rolls.map((a) => {
    const m = ((a % 360) + 360) % 360;
    return m > 180 + BETA ? m - 360 : m;
  });
  const U = A.filter((a) => a > -BETA && a < 180 + BETA);
  const rel = U.filter((a) => a > -BETA && a < BETA);
  const seal = Math.min(...U.filter((a) => a >= BETA && a < 180));
  const build = (S: number[], w: number | null): P[] => {
    const pts: P[] = [AL, AR];
    for (const a of S) pts.push(...rollerPts(a));
    if (w !== null) pts.push(...wallPts(BETA, w));
    return hullUpper428(pts);
  };
  const after = build(
    U.filter((a) => !rel.includes(a)),
    seal
  );
  const r = new Float64Array(181);
  let blend: number | null = null;
  if (rel.length > 0) {
    blend = smoothstep((BETA - rel[0]!) / (2 * BETA));
    const before = build(U, null);
    for (let i = 0; i <= 180; i++) r[i] = (1 - blend) * rayHit(before, i) + blend * rayHit(after, i);
  } else {
    for (let i = 0; i <= 180; i++) r[i] = rayHit(after, i);
  }
  return { r, blend, seal };
}

export interface Lining428 {
  /** φ = −180° + i (i 0 ~ 360) 의 안감 안쪽 반지름 */
  r: Float32Array;
  /** 위·아래 반쪽의 섞음(빠지는 롤러가 없으면 null) */
  blendU: number | null;
  blendL: number | null;
  /** 막는 롤러 각(도): 위는 0 ~ 180, 아래는 −180 ~ 0 */
  sealU: number;
  sealL: number;
}

/** 거미 각 θ(도) → 안감 안쪽 반지름 361 개 + 섞음·막는 롤러 */
export function liningRadii428(thetaDeg: number): Lining428 {
  const rolls = [0, 1, 2].map((k) => thetaDeg + 120 * k);
  const up = halfUpper(rolls);
  const lo = halfUpper(rolls.map((a) => a + 180));
  const r = new Float32Array(361);
  for (let i = 0; i <= 180; i++) r[i] = lo.r[i]!; // φ −180 ~ 0
  for (let i = 181; i <= 360; i++) r[i] = up.r[i - 180]!; // φ 1 ~ 180
  return { r, blendU: up.blend, blendL: lo.blend, sealU: up.seal, sealL: lo.seal - 180 };
}

/** 그 각의 채움 색이 회색(배기)인가 */
export function isGray428(L: Lining428, phiDeg: number): boolean {
  if (phiDeg > 0) return L.blendU !== null && phiDeg < L.sealU;
  return L.blendL !== null && phiDeg < L.sealL;
}

export interface State428 {
  t: number;
  thetaDeg: number;
  theta: number;
  rolls: number[];
  lin: Lining428;
  minR: number;
  minPhi: number;
  mixing: boolean;
}

/** 시간 t 만의 상태 — θ = 65° − 40°·t */
export function state428(t: number): State428 {
  const thetaDeg = K428.TH0 - K428.W_DEG * t;
  const lin = liningRadii428(thetaDeg);
  let minR = 9;
  let minPhi = 0;
  for (let i = 0; i <= 360; i++) {
    if (lin.r[i]! < minR) {
      minR = lin.r[i]!;
      minPhi = -180 + i;
    }
  }
  return {
    t,
    thetaDeg,
    theta: thetaDeg * DEG,
    rolls: [0, 1, 2].map((k) => thetaDeg + 120 * k),
    lin,
    minR,
    minPhi,
    mixing: lin.blendU !== null || lin.blendL !== null
  };
}

// ───────────── 고무 안감 띠 ─────────────

export interface Ribbon428 {
  mesh: THREE.Mesh;
  set(r: Float32Array): void;
}

/** 안감 띠: 앞·뒤·안·바깥 네 면, 꼭짓점 수 고정 — set 이 위치만 고치고 법선을 다시 계산 */
export function liningRibbon428(): Ribbon428 {
  const N = 361;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(4 * N * 2 * 3);
  const idx: number[] = [];
  for (let f = 0; f < 4; f++) {
    const base = f * N * 2;
    for (let i = 0; i < N - 1; i++) {
      const a = base + 2 * i;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (f === 0) idx.push(a, b, d, a, d, c);
      else if (f === 1) idx.push(a, d, b, a, c, d);
      else if (f === 2) idx.push(a, c, d, a, d, b);
      else idx.push(a, d, c, a, b, d);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const m = mesh(geo, paint(0xd08a3c, { roughness: 0.5 }));
  m.name = 'lining';
  m.frustumCulled = false;
  const Z = K428.LIN_Z;
  const set = (r: Float32Array): void => {
    for (let i = 0; i < N; i++) {
      const ph = (-180 + i) * DEG;
      const c = Math.cos(ph);
      const s = Math.sin(ph);
      const ri = r[i]!;
      const ro = ri + K428.LIN_T;
      const w = (face: number, k: number, rad: number, z: number): void => {
        const o = (face * N * 2 + 2 * i + k) * 3;
        pos[o] = rad * c;
        pos[o + 1] = rad * s;
        pos[o + 2] = z;
      };
      w(0, 0, ri, Z);
      w(0, 1, ro, Z);
      w(1, 0, ri, -Z);
      w(1, 1, ro, -Z);
      w(2, 0, ri, Z);
      w(2, 1, ri, -Z);
      w(3, 0, ro, Z);
      w(3, 1, ro, -Z);
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    // ±180° 이음매의 법선을 맞춘다(안·바깥 면)
    const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
    for (const face of [2, 3]) {
      for (let k = 0; k < 2; k++) {
        const a = face * N * 2 + k;
        const b = face * N * 2 + 2 * (N - 1) + k;
        const x = nrm.getX(a) + nrm.getX(b);
        const y = nrm.getY(a) + nrm.getY(b);
        const z = nrm.getZ(a) + nrm.getZ(b);
        const l = Math.hypot(x, y, z) || 1;
        nrm.setXYZ(a, x / l, y / l, z / l);
        nrm.setXYZ(b, x / l, y / l, z / l);
      }
    }
    nrm.needsUpdate = true;
  };
  set(new Float32Array(N).fill(K428.R_IN));
  return { mesh: m, set };
}

// ───────────── 증기 채움 띠 ─────────────

export interface Fill428 {
  mesh: THREE.Mesh;
  set(r: Float32Array, gray: (phiDeg: number) => boolean): void;
}

/** 안감 바깥 면 r + 0.04 에서 벽 w + 0.04 − 0.003 까지의 띠 — 꼭짓점 색 흰(증기) / 회색(배기) */
export function liningFill428(): Fill428 {
  const N = 361;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 2 * 3);
  const col = new Float32Array(N * 2 * 3).fill(1);
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    const a = 2 * i;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'steamFill';
  m.frustumCulled = false;
  m.renderOrder = 2;
  const gc = new THREE.Color(GRAY);
  const wc = new THREE.Color(WHITE);
  const set = (r: Float32Array, gray: (phiDeg: number) => boolean): void => {
    for (let i = 0; i < N; i++) {
      const phi = -180 + i;
      const ph = phi * DEG;
      const c = Math.cos(ph);
      const s = Math.sin(ph);
      const hi = w428(phi) + K428.T - 0.003;
      let lo = r[i]! + K428.T;
      if (lo >= hi) lo = hi;
      const o = 6 * i;
      pos[o] = lo * c;
      pos[o + 1] = lo * s;
      pos[o + 2] = K428.FILL_Z;
      pos[o + 3] = hi * c;
      pos[o + 4] = hi * s;
      pos[o + 5] = K428.FILL_Z;
      const cc = gray(phi) ? gc : wc;
      col[o] = col[o + 3] = cc.r;
      col[o + 1] = col[o + 4] = cc.g;
      col[o + 2] = col[o + 5] = cc.b;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  };
  set(new Float32Array(N).fill(K428.R_IN), () => false);
  return { mesh: m, set };
}

// ───────────── 몸통 네 조각 · 뒤판 · 덮개 ─────────────

const W_SIGN = (phi: number): number => w428(phi) + K428.T;

/** 벽 W(φ) 위에서 y 가 y0 인 각(도) — 이분법 */
function phiAtY(y0: number): number {
  let lo = 0.2;
  let hi = 25;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (W_SIGN(mid) * Math.sin(mid * DEG) < y0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 벽 점열 φ a → b, 1° 간격(끝점 정확히) */
function wallRun(a: number, b: number): P[] {
  const out: P[] = [];
  const n = Math.max(1, Math.round(Math.abs(b - a)));
  for (let i = 0; i <= n; i++) {
    const phi = a + ((b - a) * i) / n;
    const w = W_SIGN(phi);
    out.push([w * Math.cos(phi * DEG), w * Math.sin(phi * DEG)]);
  }
  return out;
}

const R_OUT = 0.95;
const BOSS_X = 1.25;
const BOSS_Y = 0.22;

/** 뒤판·덮개 윤곽: 원판 0.95 + 관 보스 판(x ±1.25, |y| ≤ 0.22) */
function plateOutline(): P[] {
  const xo = Math.sqrt(R_OUT * R_OUT - BOSS_Y * BOSS_Y);
  const a0 = Math.asin(BOSS_Y / R_OUT) / DEG; // 13.39°
  const pts: P[] = [[BOSS_X, -BOSS_Y], [BOSS_X, BOSS_Y], [xo, BOSS_Y]];
  for (let a = a0; a <= 180 - a0 + 1e-9; a += 1) pts.push([R_OUT * Math.cos(a * DEG), R_OUT * Math.sin(a * DEG)]);
  pts.push([-xo, BOSS_Y], [-BOSS_X, BOSS_Y], [-BOSS_X, -BOSS_Y], [-xo, -BOSS_Y]);
  for (let a = 180 + a0; a <= 360 - a0 + 1e-9; a += 1) pts.push([R_OUT * Math.cos(a * DEG), R_OUT * Math.sin(a * DEG)]);
  pts.push([xo, -BOSS_Y]);
  return pts;
}

function slab(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 몸통: 위 조각·오른쪽 입술·아래 조각·왼쪽 입술(무쇠), 뒤판(무쇠), 앞 덮개(유리). 그룹 원점 = 축 B */
export function casingPieces428(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'casing';
  g.position.set(K428.B[0], K428.B[1], 0);
  const iron = castIron();
  const [yA, yB] = K428.CH_Y;
  const phiB = phiAtY(yB); // 8.366°
  const phiA = phiAtY(yA); // 3.539°
  const xo = Math.sqrt(R_OUT * R_OUT - BOSS_Y * BOSS_Y);
  const aOut = Math.asin(BOSS_Y / R_OUT) / DEG;

  // 위 조각
  const top: P[] = wallRun(phiB, 180 - phiB);
  top.push([-BOSS_X, yB], [-BOSS_X, BOSS_Y], [-xo, BOSS_Y]);
  for (let a = 180 - aOut; a >= aOut - 1e-9; a -= 1) top.push([R_OUT * Math.cos(a * DEG), R_OUT * Math.sin(a * DEG)]);
  top.push([xo, BOSS_Y], [BOSS_X, BOSS_Y], [BOSS_X, yB]);
  const topGeo = slab(shapeFrom(top), -0.12, 0.12);
  const casingTop = mesh(topGeo, iron);
  casingTop.name = 'casingTop';

  // 아래 조각 = 위 조각을 x 축에 거울
  const bot = top.map(([x, y]) => [x, -y] as P);
  const casingBottom = mesh(slab(shapeFrom(bot), -0.12, 0.12), iron);
  casingBottom.name = 'casingBottom';

  // 입술: 오른쪽 = 꼭짓점 0° 둘레 벽 + 통로 사이 덩어리
  const lipPts: P[] = wallRun(-phiA, phiA);
  lipPts.push([BOSS_X, yA], [BOSS_X, -yA]);
  const lipR = mesh(slab(shapeFrom(lipPts), -0.12, 0.12), iron);
  lipR.name = 'lipR';
  const lipL = mesh(slab(shapeFrom(lipPts.map(([x, y]) => [-x, y] as P)), -0.12, 0.12), iron);
  lipL.name = 'lipL';

  // 뒤판(축 구멍 0.064) — 앞면을 몸통 안으로 0.002 묻음
  const backShape = shapeFrom(plateOutline());
  backShape.holes.push(circlePath(0, 0, 0.064));
  const back = mesh(slab(backShape, -0.16, -0.118), iron);
  back.name = 'casingBack';

  // 앞 덮개(유리 — 몸통 앞면에서 0.025 떼어 거미·너트가 돌 자리)
  const coverMat = glass(0xcfe8ff, 0.18);
  const cover = mesh(slab(shapeFrom(plateOutline()), 0.145, 0.16), coverMat);
  cover.name = 'cover';
  cover.castShadow = false;

  g.add(casingTop, casingBottom, lipR, lipL, back, cover);
  return g;
}

/** 덮개 받침 테 — 몸통 앞면(0.12)과 덮개(0.145) 사이를 메우는 가는 테(윤곽 안쪽 0.03 폭) */
export function coverRim428(): THREE.Mesh {
  const outer = plateOutline();
  const shape = shapeFrom(outer);
  // 안쪽 구멍 = 윤곽을 0.03 줄인 모양(원 0.92 + 보스 판 안쪽)
  const xo = Math.sqrt(0.92 * 0.92 - 0.19 * 0.19);
  const a0 = Math.asin(0.19 / 0.92) / DEG;
  const hole: P[] = [[1.22, -0.19], [1.22, 0.19], [xo, 0.19]];
  for (let a = a0; a <= 180 - a0 + 1e-9; a += 1) hole.push([0.92 * Math.cos(a * DEG), 0.92 * Math.sin(a * DEG)]);
  hole.push([-xo, 0.19], [-1.22, 0.19], [-1.22, -0.19], [-xo, -0.19]);
  for (let a = 180 + a0; a <= 360 - a0 + 1e-9; a += 1) hole.push([0.92 * Math.cos(a * DEG), 0.92 * Math.sin(a * DEG)]);
  hole.push([xo, -0.19]);
  shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const m = mesh(slab(shape, 0.118, 0.147), castIron());
  m.name = 'coverRim';
  m.position.set(K428.B[0], K428.B[1], 0);
  return m;
}

// ───────────── 거미 · 롤러 ─────────────

/** 거미 윤곽: 허브 원 0.17 + 팔 셋(폭 0.10, 길이 0.643) + 팔 끝 보스 원 0.06 을 한 윤곽으로 */
function spiderOutline(): P[] {
  const R = 0.17;
  const hw = 0.05;
  const L = K428.R_ARM;
  const rb = 0.06;
  const pts: P[] = [];
  const xh = Math.sqrt(R * R - hw * hw);
  const xb = L - Math.sqrt(rb * rb - hw * hw);
  const aHub = Math.asin(hw / R) / DEG;
  const aBoss = Math.atan2(-hw, xb - L) / DEG; // −123.6°
  for (let k = 0; k < 3; k++) {
    const rot = (a: number): number => a + 120 * k;
    const put = (x: number, y: number): void => {
      const c = Math.cos(rot(0) * DEG);
      const s = Math.sin(rot(0) * DEG);
      pts.push([x * c - y * s, x * s + y * c]);
    };
    put(xh, -hw);
    put(xb, -hw);
    for (let a = aBoss; a <= -aBoss + 1e-9; a += 4) put(L + rb * Math.cos(a * DEG), rb * Math.sin(a * DEG));
    put(xb, hw);
    put(xh, hw);
    for (let a = aHub; a <= 120 - aHub + 1e-9; a += 5) {
      const c = Math.cos((rot(a) - 0) * DEG);
      const s = Math.sin((rot(a) - 0) * DEG);
      // 허브 호는 이미 회전한 각 기준(rot(a) = a + 120k)이라 put 을 쓰지 않는다
      pts.push([R * c, R * s]);
    }
  }
  return pts;
}

/** 거미 그룹(위치 B, 회전 = θ): 몸 메시 `spider` + 롤러 셋 `rollerA1~3`(각각 핀·노란 표시 포함) */
export function spiderGroup428(): { group: THREE.Group; rollers: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.name = 'spiderGroup';
  g.position.set(K428.B[0], K428.B[1], 0);
  const shape = shapeFrom(spiderOutline());
  shape.holes.push(circlePath(0, 0, 0.061));
  const spider = mesh(slab(shape, 0.105, 0.13), paint(0x2f6db5, { roughness: 0.45 }));
  spider.name = 'spider';
  g.add(spider);

  const rollers: THREE.Mesh[] = [];
  const rollGeo = new THREE.CylinderGeometry(K428.R_ROLL, K428.R_ROLL, 0.19, K428.NS);
  rollGeo.rotateX(PI / 2);
  const pinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.21, 24);
  pinGeo.rotateX(PI / 2);
  pinGeo.translate(0, 0, 0.015); // z −0.09 ~ 0.12 (거미 보스에 0.015 박힘)
  const markGeo = new THREE.BoxGeometry(0.05, 0.018, 0.004);
  const roll = steel({ roughness: 0.28 });
  const pinMat = darkSteel();
  const markMat = paint(0xf2b619);
  for (let k = 0; k < 3; k++) {
    const a = 120 * k * DEG;
    const r = mesh(rollGeo, roll);
    r.name = `rollerA${k + 1}`;
    r.position.set(K428.R_ARM * Math.cos(a), K428.R_ARM * Math.sin(a), 0);
    const pin = mesh(pinGeo, pinMat);
    pin.name = `rollerPin${k + 1}`;
    const mark = mesh(markGeo, markMat);
    mark.name = `rollerMark${k + 1}`;
    mark.position.set(0.085, 0, 0.097);
    r.add(pin, mark);
    g.add(r);
    rollers.push(r);
  }
  return { group: g, rollers };
}

// ───────────── 받침판 · 발 ─────────────

const boxGeo = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** 받침판: x ±0.95, y 0.178(전시대에 0.002 묻음) ~ 0.26, z ±0.20 */
export function basePlate428(): THREE.Mesh {
  const m = mesh(boxGeo(-0.95, 0.95, 0.178, 0.26, -0.2, 0.2), castIron());
  m.name = 'basePlate';
  return m;
}

/** 발 둘: 받침판 위에서 몸통 원(0.95) 속 0.03 까지(받침판·몸통에 0.002 / 0.03 묻음, 깊이는 몸통보다 0.005 얕게) */
export function feet428(): THREE.Mesh {
  const yc = (x: number): number => K428.B[1] - Math.sqrt(0.95 * 0.95 - x * x);
  const make = (x0: number, x1: number): THREE.BufferGeometry => {
    const s = shapeFrom([[x0, 0.258], [x1, 0.258], [x1, yc(x1) + 0.03], [x0, yc(x0) + 0.03]]);
    return slab(s, -0.115, 0.115);
  };
  const geo = new THREE.BufferGeometry();
  const a = make(-0.75, -0.45);
  const b = make(0.45, 0.75);
  const merged = mergeTwo(a, b);
  geo.copy(merged);
  const m = mesh(geo, castIron());
  m.name = 'feet';
  return m;
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const ga = a.index ? a.toNonIndexed() : a;
  const gb = b.index ? b.toNonIndexed() : b;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const pa = ga.getAttribute(name) as THREE.BufferAttribute;
    const pb = gb.getAttribute(name) as THREE.BufferAttribute;
    const arr = new Float32Array(pa.array.length + pb.array.length);
    arr.set(pa.array as Float32Array, 0);
    arr.set(pb.array as Float32Array, pa.array.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}

// ───────────── 관 ─────────────

/** 구리 관(축 x): 안 반지름 0.035 바깥 0.047, 바깥 끝 테 반지름 0.065 · 길이 0.03. xInner = 보스에 박힌 안쪽 끝(부호 포함), 바깥 끝은 ±1.65 */
export function pipe428(name: string, side: 'L' | 'R', y: number): THREE.Mesh {
  const [x0, x1] = K428.PIPE_X;
  const len = x1 - x0;
  const prof: V2[] = [
    [0.035, 0],
    [0.047, 0],
    [0.047, len - 0.03],
    [0.065, len - 0.03],
    [0.065, len],
    [0.035, len],
    [0.035, 0]
  ];
  const geo = lathe(prof, 40);
  // 로컬 +y → 세계 ±x
  geo.rotateZ(side === 'R' ? -PI / 2 : PI / 2);
  const m = mesh(geo, paint(0xb87333, { roughness: 0.35, metalness: 0.4 }));
  m.name = name;
  m.position.set(side === 'R' ? x0 : -x0, y, 0);
  void tubeProfile;
  return m;
}

// ───────────── 증기 점 ─────────────

export interface Dots428 {
  group: THREE.Group;
  place(t: number): void;
}

/** 관 속 증기 점: 간격 0.12, 빠르기 0.45/초, s_j = (0.12 j + 0.45 t) mod 길이. 경로는 세계 점 둘 이상 */
export function steamDots428(path: THREE.Vector3[], count: number, color: number, name: string): Dots428 {
  const g = new THREE.Group();
  g.name = name;
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const len = cum[cum.length - 1]!;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const geo = new THREE.SphereGeometry(0.02, 14, 10);
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = mesh(geo, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    d.renderOrder = 6;
    d.name = `${name}_${j}`;
    dots.push(d);
    g.add(d);
  }
  const place = (t: number): void => {
    dots.forEach((d, j) => {
      let s = (0.12 * j + 0.45 * t) % len;
      if (s < 0) s += len;
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < s) i++;
      const s0 = cum[i - 1]!;
      const s1 = cum[i]!;
      const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
      d.position.copy(path[i - 1]!).lerp(path[i]!, u);
    });
  };
  place(0);
  return { group: g, place };
}

export interface RoomDots428 {
  group: THREE.Group;
  place(t: number, st: State428): void;
}

/** 방 안 증기 점: 반쪽마다 12 점 — 위 반쪽 180° → 0°, 아래 반쪽 0° → −180°, 틈이 벌어질 때만 보임 */
export function roomDots428(): RoomDots428 {
  const g = new THREE.Group();
  g.name = 'dotsRoom';
  const geo = new THREE.SphereGeometry(0.02, 14, 10);
  const dots: { m: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  for (let h = 0; h < 2; h++) {
    for (let j = 0; j < 12; j++) {
      const mat = glow(WHITE, 0.9);
      mat.transparent = true;
      mat.depthWrite = false;
      const m = mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 5;
      m.name = `dotsRoom_${h}_${j}`;
      g.add(m);
      dots.push({ m, mat });
    }
  }
  const place = (t: number, st: State428): void => {
    for (let h = 0; h < 2; h++) {
      for (let j = 0; j < 12; j++) {
        const { m, mat } = dots[h * 12 + j]!;
        const u = (((j + 0.5) * 15 + 10 * t) % 180 + 180) % 180;
        const phi = h === 0 ? 180 - u : -u;
        const idx = Math.max(0, Math.min(360, Math.round(phi + 180)));
        const r = st.lin.r[idx]!;
        const w = w428(phi);
        const rad = (r + K428.T + w + K428.T) / 2;
        m.position.set(rad * Math.cos(phi * DEG), rad * Math.sin(phi * DEG), 0);
        const op = Math.min(1, Math.max(0, (w - r - 0.03) / 0.06));
        mat.opacity = op;
        m.visible = op > 0.01;
        const c = isGray428(st.lin, phi) ? GRAY : WHITE;
        mat.color.set(c);
        mat.emissive.set(c);
      }
    }
  };
  return { group: g, place };
}
