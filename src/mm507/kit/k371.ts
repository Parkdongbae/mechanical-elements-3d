// 371 양면 톱니 맹글 바퀴 전용 키트 — 상수 K371·피니언 윤곽(살 막대 랙의 짝 곡선)·피니언 메시·살 고리 바퀴(살 막대·테·덮개·바퀴살·허브)·덮개 식·자세(state371)
// 설계표 docs/mm507-sheets/371.md 의 치수·식 그대로. 피니언 각 하나만 입력, 바퀴 각·피니언 z 는 닫힌 식.
import * as THREE from 'three';
import { brass, castIron, paint } from '../../models/materials';
import { creased, extrude, merge, mesh, shapeFrom, tubeProfile, lathe, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K371 = {
  C: [0.35, 1.7] as V2,
  ZC: 0.05,
  RM: 1.1,
  PITCH_DEG: 5,
  N_STAVE: 66,
  STAVE_R: 0.02,
  STAVE_RHO: [1.015, 1.185] as V2,
  RIM_IN: [1.0, 1.03] as V2,
  RIM_OUT: [1.17, 1.2] as V2,
  RIM_HZ: 0.035,
  NP: 8,
  RP: 0.122222,
  RA: 0.162,
  CLEAR: 0.005,
  PIN_HALF: 0.035,
  RC: 0.087222,
  T: 17.25,
  OMEGA: 2 * Math.PI,
  // 덮개 끝 w_max 표(행 = ρ 1.170 / 1.185 / 1.200, 열 = |z| 0 / 0.01 / 0.02 / 0.03 / 0.035)
  CAP_TABLE: [
    [0.0422, 0.0405, 0.0347, 0.0218, 0],
    [0.0439, 0.0421, 0.036, 0.0225, 0],
    [0.0456, 0.0436, 0.0373, 0.0233, 0]
  ] as number[][],
  // 끝 살(i = 0, 65)의 바퀴 좌표 각
  ETA_E1: Math.PI,
  ETA_E2: -145 * DEG
};

const GROOVE_BAND = 0.025; // 살 0.020 + 옆 틈 0.005

// ───────────────────────── 피니언 윤곽 ─────────────────────────

let outlineCache: V2[] | null = null;

/** 피니언 윤곽 점(로컬 u·v, 0.1° 간격, 반시계). 살 중심이 피니언에 대해 그리는 자취(인벌류트)를 0.025 로 부풀린 홈 여덟을 뺀 별 모양 */
export function pinionOutline371(): V2[] {
  if (outlineCache) return outlineCache.map((p) => [p[0], p[1]] as V2);
  const { RP, RA } = K371;
  // 홈 0 의 자취 Q(s) = R(−s/RP)·(s, −RP), |Q| < 0.197
  const q0: V2[] = [];
  for (let s = -0.16; s <= 0.16 + 1e-9; s += 0.004) {
    const a = -s / RP;
    const x = s;
    const y = -RP;
    q0.push([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
  }
  const grooves = [0, 1, 7].map((j) => {
    const c = Math.cos(45 * DEG * j);
    const sn = Math.sin(45 * DEG * j);
    return q0.map((p) => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c] as V2);
  });
  const dist = (x: number, y: number): number => {
    let best = Infinity;
    for (const q of grooves) {
      for (let k = 0; k < q.length - 1; k++) {
        const ax = q[k]![0];
        const ay = q[k]![1];
        const bx = q[k + 1]![0] - ax;
        const by = q[k + 1]![1] - ay;
        const l2 = bx * bx + by * by;
        let f = ((x - ax) * bx + (y - ay) * by) / l2;
        f = Math.max(0, Math.min(1, f));
        const d = Math.hypot(x - ax - f * bx, y - ay - f * by);
        if (d < best) best = d;
      }
    }
    return best;
  };
  const radius = (alpha: number): number => {
    const c = Math.cos(alpha);
    const sn = Math.sin(alpha);
    const step = 0.001;
    let prev = 0;
    for (let r = step; r <= RA + 1e-9; r += step) {
      if (dist(r * c, r * sn) < GROOVE_BAND) {
        let lo = prev;
        let hi = r;
        for (let i = 0; i < 30; i++) {
          const mid = (lo + hi) / 2;
          if (dist(mid * c, mid * sn) < GROOVE_BAND) hi = mid;
          else lo = mid;
        }
        return Math.min(hi, RA);
      }
      prev = r;
    }
    return RA;
  };
  // 한 이 주기(−90° ~ −45°, 0.1° 450 칸) — −67.5° 에 대해 대칭이라 절반만 계산
  const half: number[] = [];
  for (let k = 0; k <= 225; k++) half.push(radius((-90 + 0.1 * k) * DEG));
  const out: V2[] = [];
  for (let m = 0; m < K371.NP; m++) {
    for (let k = 0; k < 450; k++) {
      const r = k <= 225 ? half[k]! : half[450 - k]!;
      const a = (-90 + 0.1 * k + 45 * m) * DEG;
      out.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  outlineCache = out;
  return out.map((p) => [p[0], p[1]] as V2);
}

/** 압출 피니언 메시(name 'pinion'). 로컬 x = 축(−0.035 ~ 0.035), 윤곽 u = 로컬 y, v = 로컬 z */
export function pinion371(): THREE.Mesh {
  const outline = pinionOutline371();
  const geo = extrude(shapeFrom(outline), 2 * K371.PIN_HALF, 0, 4, 1);
  // 모양 (X,Y,Z) → 로컬 (y,z,x): 새 x = Z, 새 y = X, 새 z = Y
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  const m = mesh(geo, paint(0xd8432f));
  m.name = 'pinion';
  m.userData.outline = outline;
  return m;
}

// ───────────────────────── 덮개 식 ─────────────────────────

/** 깃 중심 자취의 안쪽 감싸기 선 w_max(z; ρ) — 끝 살 축선에서 틈 쪽으로 잰 호 길이 */
export function rimCap371(rho: number, z: number): number {
  const { RP, RM, RC } = K371;
  let best = Infinity;
  const n = 1800;
  for (const zz of [z, -z]) {
    for (let i = 0; i <= n; i++) {
      const ph = (Math.PI * i) / n;
      const cx = rho * Math.atan((RP / RM) * Math.sin(ph));
      const dz = zz - RP * Math.cos(ph);
      if (Math.abs(dz) >= RC) continue;
      const w = cx - Math.sqrt(RC * RC - dz * dz);
      if (w < best) best = w;
    }
  }
  return Math.max(0, best);
}

// ───────────────────────── 기하 도우미 ─────────────────────────

type V3 = [number, number, number];

/** 삼각형 여럿을 모아 비인덱스 지오메트리로 — 면 방향은 nHint(바깥 방향) 쪽으로 맞춘다 */
class Tris {
  pos: number[] = [];
  tri(a: V3, b: V3, c: V3, hint: V3): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const flip = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0;
    const p = flip ? [a, c, b] : [a, b, c];
    for (const q of p) this.pos.push(q[0], q[1], q[2]);
  }
  quad(a: V3, b: V3, c: V3, d: V3, hint: V3): void {
    this.tri(a, b, c, hint);
    this.tri(a, c, d, hint);
  }
  geo(crease = 40): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    return creased(g, crease);
  }
}

const pol = (rho: number, eta: number, z: number): V3 => [rho * Math.cos(eta), rho * Math.sin(eta), z];

/**
 * 고리 조각: ρ r0 ~ r1, z z0 ~ z1, η a0 → a1 (반시계). round = 양 끝에 끝 살 축선을 축으로 한 반원기둥 마개(반지름 = 반높이)
 */
function ringSector(r0: number, r1: number, z0: number, z1: number, a0: number, a1: number, round: boolean): THREE.BufferGeometry {
  const T = new Tris();
  const seg = Math.max(8, Math.ceil(Math.abs(a1 - a0) / (3 * DEG)));
  const ang = (i: number): number => a0 + ((a1 - a0) * i) / seg;
  for (let i = 0; i < seg; i++) {
    const e0 = ang(i);
    const e1 = ang(i + 1);
    const em = (e0 + e1) / 2;
    const cm: V3 = [Math.cos(em), Math.sin(em), 0];
    T.quad(pol(r1, e0, z0), pol(r1, e1, z0), pol(r1, e1, z1), pol(r1, e0, z1), cm);
    T.quad(pol(r0, e0, z0), pol(r0, e1, z0), pol(r0, e1, z1), pol(r0, e0, z1), [-cm[0], -cm[1], 0]);
    T.quad(pol(r0, e0, z1), pol(r1, e0, z1), pol(r1, e1, z1), pol(r0, e1, z1), [0, 0, 1]);
    T.quad(pol(r0, e0, z0), pol(r1, e0, z0), pol(r1, e1, z0), pol(r0, e1, z0), [0, 0, -1]);
  }
  // 끝면(평면)
  for (const [e, s] of [[a0, -1], [a1, 1]] as const) {
    const tx = -Math.sin(e) * s;
    const ty = Math.cos(e) * s;
    T.quad(pol(r0, e, z0), pol(r1, e, z0), pol(r1, e, z1), pol(r0, e, z1), [tx, ty, 0]);
    if (round) {
      // 반원기둥 마개 — 끝 살 축선(ρ 방향 직선) 둘레, 틈 쪽(접선 바깥 tx, ty)으로 부풀림
      const h = (z1 - z0) / 2;
      const zc = (z0 + z1) / 2;
      const n = 12;
      const rad: V3 = [Math.cos(e), Math.sin(e), 0];
      const at = (a: number, th: number): V3 => [
        a * rad[0] + h * Math.cos(th) * tx,
        a * rad[1] + h * Math.cos(th) * ty,
        zc + h * Math.sin(th)
      ];
      for (let k = 0; k < n; k++) {
        const t0 = -Math.PI / 2 + (Math.PI * k) / n;
        const t1 = -Math.PI / 2 + (Math.PI * (k + 1)) / n;
        const tm = (t0 + t1) / 2;
        const hint: V3 = [Math.cos(tm) * tx, Math.cos(tm) * ty, Math.sin(tm)];
        T.quad(at(r0, t0), at(r1, t0), at(r1, t1), at(r0, t1), hint);
        // 반지름 방향 양 끝의 반원 면
        T.tri(at(r0, t0), at(r0, t1), [r0 * rad[0], r0 * rad[1], zc], [-rad[0], -rad[1], 0]);
        T.tri(at(r1, t0), at(r1, t1), [r1 * rad[0], r1 * rad[1], zc], [rad[0], rad[1], 0]);
      }
    }
  }
  return T.geo(50);
}

/** 휜 바퀴살 한 개: 가운데 선 극좌표(ρ, η(ρ)), 같은 ρ 위에서 바깥으로 폭 0.06(선에 수직 기준) × 두께 0.05 */
function curvedSpoke(k: number): THREE.BufferGeometry {
  const T = new Tris();
  const n = 30;
  const rows: { c: V3[]; hint: V3 }[] = [];
  for (let i = 0; i <= n; i++) {
    const rho = 0.13 + ((1.005 - 0.13) * i) / n;
    const u = (Math.PI * (rho - 0.13)) / 0.875;
    const eta = (45 + 90 * k + 22 * Math.sin(u)) * DEG;
    const slope = rho * 22 * DEG * (Math.PI / 0.875) * Math.cos(u); // ρ·dη/dρ
    const half = (0.03 * Math.sqrt(1 + slope * slope)) / rho; // 같은 ρ 위 반폭(각)
    const e0 = eta - half;
    const e1 = eta + half;
    rows.push({
      c: [pol(rho, e0, -0.025), pol(rho, e0, 0.025), pol(rho, e1, 0.025), pol(rho, e1, -0.025)],
      hint: [0, 0, 0]
    });
  }
  for (let i = 0; i < n; i++) {
    const a = rows[i]!.c;
    const b = rows[i + 1]!.c;
    const mid = (j: number): V3 => [(a[j]![0] + b[j]![0]) / 2, (a[j]![1] + b[j]![1]) / 2, (a[j]![2] + b[j]![2]) / 2];
    const cen: V3 = [
      (mid(0)[0] + mid(2)[0]) / 2,
      (mid(0)[1] + mid(2)[1]) / 2,
      0
    ];
    for (let j = 0; j < 4; j++) {
      const j1 = (j + 1) % 4;
      const m = [(mid(j)[0] + mid(j1)[0]) / 2, (mid(j)[1] + mid(j1)[1]) / 2, (mid(j)[2] + mid(j1)[2]) / 2];
      T.quad(a[j]!, a[j1]!, b[j1]!, b[j]!, [m[0]! - cen[0], m[1]! - cen[1], m[2]! - cen[2]]);
    }
  }
  const capA = rows[0]!.c;
  const capB = rows[n]!.c;
  const cenA: V3 = [(capA[0]![0] + capA[2]![0]) / 2, (capA[0]![1] + capA[2]![1]) / 2, 0];
  const cenB: V3 = [(capB[0]![0] + capB[2]![0]) / 2, (capB[0]![1] + capB[2]![1]) / 2, 0];
  T.quad(capA[0]!, capA[1]!, capA[2]!, capA[3]!, [-cenA[0], -cenA[1], 0]);
  T.quad(capB[0]!, capB[1]!, capB[2]!, capB[3]!, [cenB[0], cenB[1], 0]);
  return T.geo(50);
}

/** 테 끝 안내 덮개: ρ 1.170 / 1.185 / 1.200 세 단면(w, z)을 이은 덮개. dir = +1 이면 η 가 늘어나는 쪽(E1), −1 이면 줄어드는 쪽(E2) */
function capSolid(etaEnd: number, dir: 1 | -1): THREE.BufferGeometry {
  const T = new Tris();
  const rhos = [1.17, 1.185, 1.2];
  const zs: number[] = [];
  const H = K371.RIM_HZ;
  const nz = 28;
  for (let i = 0; i <= nz; i++) zs.push(-H + (2 * H * i) / nz);
  const layers = rhos.map((rho) => zs.map((z) => ({ w: rimCap371(rho, z), z })));
  const P = (li: number, i: number): V3 => {
    const rho = rhos[li]!;
    const L = layers[li]![i]!;
    return pol(rho, etaEnd + (dir * L.w) / rho, L.z);
  };
  const cen: V3 = (() => {
    const p = pol(1.185, etaEnd + (dir * 0.015) / 1.185, 0);
    return p;
  })();
  const out = (p: V3): V3 => [p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]];
  const m = zs.length;
  for (let li = 0; li < rhos.length - 1; li++) {
    for (let i = 0; i < m; i++) {
      const i1 = (i + 1) % m;
      const a = P(li, i);
      const b = P(li, i1);
      const c = P(li + 1, i1);
      const d = P(li + 1, i);
      const mid: V3 = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
      if (i1 === 0) {
        // 다각형을 닫는 현(w = 0 평면) 벽
        T.quad(a, b, c, d, out(mid));
      } else T.quad(a, b, c, d, out(mid));
    }
  }
  // 앞뒤 뚜껑(ρ 1.17·1.20 단면): 부채꼴 삼각분할
  for (const [li, s] of [[0, -1], [rhos.length - 1, 1]] as const) {
    const base = P(li, 0);
    for (let i = 1; i < m - 1; i++) {
      const a = P(li, i);
      const b = P(li, i + 1);
      T.tri(base, a, b, [s * Math.cos(etaEnd), s * Math.sin(etaEnd), 0]);
    }
  }
  return T.geo(40);
}

// ───────────────────────── 살 고리 바퀴 ─────────────────────────

/**
 * 바퀴 묶음(그룹 name 'wheelGroup', 원점 = 바퀴 중심 가운데 면 (0.35, 1.70, 0.05) — 위치는 호출하는 쪽에서).
 * 그룹 안: 허브·바퀴살·안쪽 테·바깥 테·덮개 둘·살 막대 64 + 끝 살 둘
 */
export function staveRing371(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const { RIM_IN, RIM_OUT, RIM_HZ, STAVE_R, STAVE_RHO, N_STAVE, PITCH_DEG } = K371;
  const rimMat = paint(0x4f6f8f);
  const a0 = K371.ETA_E2; // −145°
  const a1 = K371.ETA_E1; // 180°

  // 허브
  const hubGeo = lathe(tubeProfile(0.045, 0.14, -0.06, 0.06, 0.006), 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, castIron());
  hub.name = 'wheelHub';

  // 바퀴살 넷
  const spokes = mesh(merge([0, 1, 2, 3].map(curvedSpoke)), castIron());
  spokes.name = 'spokes';

  // 테
  const inner = mesh(ringSector(RIM_IN[0], RIM_IN[1], -RIM_HZ, RIM_HZ, a0, a1, true), rimMat);
  inner.name = 'innerRim';
  const outer = mesh(ringSector(RIM_OUT[0], RIM_OUT[1], -RIM_HZ, RIM_HZ, a0, a1, false), rimMat);
  outer.name = 'outerRim';

  // 덮개 둘
  const capE1 = mesh(capSolid(K371.ETA_E1, 1), rimMat);
  capE1.name = 'rimCapE1';
  const capE2 = mesh(capSolid(K371.ETA_E2, -1), rimMat);
  capE2.name = 'rimCapE2';

  // 살 막대
  const len = STAVE_RHO[1] - STAVE_RHO[0];
  const stave = (i: number): THREE.BufferGeometry => {
    const eta = (180 - PITCH_DEG * i) * DEG;
    const cg = new THREE.CylinderGeometry(STAVE_R, STAVE_R, len, 14, 1);
    cg.rotateZ(eta - Math.PI / 2);
    const mid = (STAVE_RHO[0] + STAVE_RHO[1]) / 2;
    cg.translate(mid * Math.cos(eta), mid * Math.sin(eta), 0);
    return cg;
  };
  const list: THREE.BufferGeometry[] = [];
  for (let i = 1; i < N_STAVE - 1; i++) list.push(stave(i));
  const staves = mesh(merge(list), brass());
  staves.name = 'staves';
  const e1 = mesh(stave(0), paint(0xf2b619));
  e1.name = 'endStave1';
  const e2 = mesh(stave(N_STAVE - 1), paint(0xf2b619));
  e2.name = 'endStave2';

  g.add(hub, spokes, inner, outer, capE1, capE2, staves, e1, e2);
  return g;
}

// ───────────────────────── 자세 ─────────────────────────

export interface State371 {
  tc: number;
  sigma: number;
  psi: number;
  zp: number;
  /** 'e1' E1 에서 넘어감 · 'back' 뒷면 달림 · 'e2' E2 에서 넘어감 · 'front' 앞면 달림 */
  phase: 'e1' | 'back' | 'e2' | 'front';
  /** 넘어갈 때만 의미 있는 피니언 반 바퀴 각 */
  phi: number;
  /** 바퀴 각속도 부호 계산용(rad/s) */
  dpsi: number;
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;

function psiOf(t: number): { psi: number; zp: number; phase: State371['phase']; phi: number } {
  const { RP, RM } = K371;
  const tc = mod(t, K371.T);
  const sp = 40 * DEG;
  if (tc < 0.5) {
    const phi = 2 * Math.PI * tc;
    return { psi: -Math.atan(Math.sin(phi) / 9), zp: RP * Math.cos(phi), phase: 'e1', phi };
  }
  if (tc < 8.625) return { psi: sp * (tc - 0.5), zp: -RP, phase: 'back', phi: 0 };
  if (tc < 9.125) {
    const phi = Math.PI + 2 * Math.PI * (tc - 8.625);
    return { psi: 325 * DEG - Math.atan((RP / RM) * Math.sin(phi)), zp: RP * Math.cos(phi), phase: 'e2', phi };
  }
  return { psi: 325 * DEG - sp * (tc - 9.125), zp: RP, phase: 'front', phi: 0 };
}

export function state371(t: number): State371 {
  const tc = mod(t, K371.T);
  const cur = psiOf(t);
  const h = 1e-4;
  const dpsi = (psiOf(t + h).psi - psiOf(t - h).psi) / (2 * h);
  return { tc, sigma: K371.OMEGA * t, psi: cur.psi, zp: cur.zp, phase: cur.phase, phi: cur.phi, dpsi };
}
