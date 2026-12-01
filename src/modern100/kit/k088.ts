// 088 관을 눌러 짜는 펌프 — 시각 t 만의 닫힌 식(순수 숫자, three 없음). 설계표 docs/modern100-sheets/088.md
// 좌표: 바퀴 중심 C = (0, CY). 관의 길 q 는 받침 벽의 안쪽 면을 따라 재는 길이(왼쪽 아래 곧은 부분 q < 0, 둥근 부분 0~Q, 오른쪽 아래 q > Q).
// 롤러 각 ψ: 왼쪽 0°, 위 90°, 오른쪽 180°, 시계 방향이 +. 롤러 중심 = C + AR(−cos ψ, sin ψ).
// 관의 단면은 「둥근 양 끝 + 곧은 두 면」. 겉둘레·속둘레가 눌려도 같다(L = π(RI − h/2)).

export const T = 12;
export const DEG = Math.PI / 180;
export const mod = (x: number, n: number): number => ((x % n) + n) % n;

/** 벽 안 반지름 · 관 속 반지름 · 관 벽 두께 · 롤러 반지름 · 롤러 중심 반지름 */
export const RW = 1.1;
export const RI = 0.12;
export const WT = 0.04;
export const RR = 0.2;
export const AR = 0.82;
/** 눌리지 않은 속 높이 */
export const H = 2 * RI;
export const Q = Math.PI * RW;
/** 바퀴의 각속도(6초에 한 바퀴) */
export const OMEGA = Math.PI / 3;
export const CY = 1.85;

/** 액체 점을 놓는 길의 범위와 누적 부피 표 칸 수 */
export const Q_LO = -1.46;
export const Q_HI = Q + 1.46;
export const NQ = 800;
export const DQ = (Q_HI - Q_LO) / NQ;
/** 관 모양을 만드는 범위와 칸 수 */
export const QT0 = -1.38;
export const QT1 = Q + 1.38;
export const NT = 480;

const F = (x: number): number => (x >= 2 ? 1 : x - (x * x) / 4);

// ───────────── 롤러 자세와 관의 속 높이 ─────────────
/** 롤러 k(0~2)의 각(−90°~270°) */
export function rollerPsi(t: number, k: number): number {
  return mod(OMEGA * t + (2 * Math.PI * k) / 3 + Math.PI / 2, 2 * Math.PI) - Math.PI / 2;
}
/** 롤러가 누르는 자리 */
export function rollerQr(psi: number): number {
  if (psi < 0) return AR * Math.sin(psi);
  if (psi <= Math.PI) return RW * psi;
  return Q + AR * Math.sin(psi - Math.PI);
}
/** 그 자리에서 남는 속 높이(둥근 벽 180° 전체에서 0 = 완전히 막음) */
export function rollerH0(psi: number): number {
  if (psi < 0) return AR * (1 - Math.cos(psi));
  if (psi <= Math.PI) return 0;
  return AR * (1 - Math.cos(psi - Math.PI));
}
/** pose = [qr0, h0_0, qr1, h0_1, qr2, h0_2] */
export const newPose = (): Float64Array => new Float64Array(6);
export function setPose(t: number, pose: Float64Array): Float64Array {
  for (let k = 0; k < 3; k++) {
    const psi = rollerPsi(t, k);
    pose[2 * k] = rollerQr(psi);
    pose[2 * k + 1] = rollerH0(psi);
  }
  return pose;
}
/** 길 q 에서의 관의 속 높이 h(q, t) */
export function hOf(q: number, pose: Float64Array): number {
  let h = H;
  for (let k = 0; k < 3; k++) {
    const h0 = pose[2 * k + 1]!;
    if (h0 >= H) continue;
    const d = q - pose[2 * k]!;
    const hk = h0 + (H - h0) * F((1.7 * d * d) / H);
    if (hk < h) h = hk;
  }
  return h;
}

/** 벽 안쪽 면의 점 P(0,1)와 안쪽을 향한 법선 n(2,3), 길 방향 접선 T(4,5) — C 를 더한 세계 좌표 */
export function pathAt(q: number, out: Float64Array): void {
  if (q < 0) {
    out[0] = -RW; out[1] = CY + q; out[2] = 1; out[3] = 0; out[4] = 0; out[5] = 1;
  } else if (q <= Q) {
    const f = q / RW;
    const c = Math.cos(f);
    const s = Math.sin(f);
    out[0] = -RW * c; out[1] = CY + RW * s; out[2] = c; out[3] = -s; out[4] = s; out[5] = c;
  } else {
    out[0] = RW; out[1] = CY - (q - Q); out[2] = -1; out[3] = 0; out[4] = 0; out[5] = -1;
  }
}

// ───────────── 부피 ─────────────
/** 길이 방향 작은 구간에 든 부피(중심선을 따라) — 둥근 곳에서는 중심 반지름 (RW − D/2)/RW 를 곱한다 */
export function dens(q: number, h: number): number {
  const u = h / H;
  const a = Math.PI * RI * RI * u * (2 - u);
  return q < 0 || q > Q ? a : (a * (RW - (h / 2 + WT))) / RW;
}

/** 누적 부피 표 cum[0..NQ](q = Q_LO + i·DQ 까지). 전체 부피를 돌려준다 */
export function fillCum(pose: Float64Array, cum: Float64Array): number {
  let prev = dens(Q_LO, hOf(Q_LO, pose));
  cum[0] = 0;
  for (let i = 1; i <= NQ; i++) {
    const q = Q_LO + i * DQ;
    const d = dens(q, hOf(q, pose));
    cum[i] = cum[i - 1]! + 0.5 * (prev + d) * DQ;
    prev = d;
  }
  return cum[NQ]!;
}
/** q 까지의 누적 부피(표를 선으로 이음) */
export function volAtQ(cum: Float64Array, q: number): number {
  const x = (q - Q_LO) / DQ;
  if (x <= 0) return 0;
  if (x >= NQ) return cum[NQ]!;
  const i = Math.floor(x);
  return cum[i]! + (cum[i + 1]! - cum[i]!) * (x - i);
}
/** 누적 부피 v 에 해당하는 q(두 부분으로 나눠 찾기). v 는 0~전체 부피 */
export function qAtVolume(cum: Float64Array, v: number): number {
  let lo = 0;
  let hi = NQ;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! <= v) lo = mid;
    else hi = mid;
  }
  const d = cum[hi]! - cum[lo]!;
  const f = d > 1e-15 ? (v - cum[lo]!) / d : 0;
  return Q_LO + (lo + Math.min(1, Math.max(0, f))) * DQ;
}

/** t = .5 에서 30°와 150° 롤러 사이에 갇힌 부피 */
function trapped(): number {
  const pose = setPose(0.5, newPose());
  const a = RW * 30 * DEG;
  const b = RW * 150 * DEG;
  const n = 2000;
  const dq = (b - a) / n;
  let s = 0;
  let prev = dens(a, hOf(a, pose));
  for (let i = 1; i <= n; i++) {
    const q = a + i * dq;
    const d = dens(q, hOf(q, pose));
    s += 0.5 * (prev + d) * dq;
    prev = d;
  }
  return s;
}
/** 한 칸(롤러 사이 갇힌 부피) */
export const VT = trapped();
/** 점 하나가 나타내는 부피 */
export const DV = VT / 10;

/** 들어온 부피 Vin(t) — 적분 상태를 저장하지 않는다 */
export function vinAt(t: number, cum: Float64Array): number {
  const x = t / 2;
  const n = Math.floor(x);
  const p = (x - n) * 120 * DEG;
  return n * VT + volAtQ(cum, RW * p);
}

/** 한 주기 안의 각 p(도, 0~120) */
export const pDeg = (t: number): number => (t / 2 - Math.floor(t / 2)) * 120;
/** 이름표가 따라갈 롤러 각 c(도): 막은 롤러가 바뀔 때만 다음 롤러로 옮긴다 */
export function cDeg(t: number): number {
  const p = pDeg(t);
  return p >= 30 ? p : p + 120;
}

/** 나가는 빠르기(평균 = 100%) — 계산용 배열은 미리 만들어 넘긴다 */
export interface FlowWork {
  pose: Float64Array;
  cum: Float64Array;
}
export const newFlowWork = (): FlowWork => ({ pose: newPose(), cum: new Float64Array(NQ + 1) });
function voutAt(t: number, w: FlowWork): number {
  setPose(t, w.pose);
  const tot = fillCum(w.pose, w.cum);
  return vinAt(t, w.cum) - tot;
}
export function outRate(t: number, w: FlowWork): number {
  return (voutAt(t + 0.01, w) - voutAt(t - 0.01, w)) / 0.02 / (VT / 2);
}
export function inRate(t: number, w: FlowWork): number {
  const a = (setPose(t + 0.01, w.pose), fillCum(w.pose, w.cum), vinAt(t + 0.01, w.cum));
  const b = (setPose(t - 0.01, w.pose), fillCum(w.pose, w.cum), vinAt(t - 0.01, w.cum));
  return (a - b) / 0.02 / (VT / 2);
}

// ───────────── 액체 점 ─────────────
export const DOTS = 80;
export const DOT_R = 0.045;
export interface DotWork {
  pose: Float64Array;
  cum: Float64Array;
  /** 지금 보이는 점 수와 점마다 번호 j · 길 q */
  n: number;
  j: Float64Array;
  q: Float64Array;
  total: number;
  vin: number;
}
export const newDotWork = (): DotWork => ({ pose: newPose(), cum: new Float64Array(NQ + 1), n: 0, j: new Float64Array(DOTS), q: new Float64Array(DOTS), total: 0, vin: 0 });
/** 시각 t 의 점들을 채운다. 점 j 의 부피 = Vin − (j + .5)·DV, 0~전체 부피인 것만 남긴다 */
export function fillDots(t: number, w: DotWork): void {
  setPose(t, w.pose);
  w.total = fillCum(w.pose, w.cum);
  w.vin = vinAt(t, w.cum);
  const jHi = Math.floor(w.vin / DV - 0.5);
  const jLo = Math.ceil((w.vin - w.total) / DV - 0.5);
  let n = 0;
  for (let j = jLo; j <= jHi && n < DOTS; j++) {
    const v = w.vin - (j + 0.5) * DV;
    if (v < 0 || v > w.total) continue;
    w.j[n] = j;
    w.q[n] = qAtVolume(w.cum, v);
    n++;
  }
  w.n = n;
}
/** 점 번호 j 의 색: 0 = 파랑, 1 = 자홍 */
export const dotColorIdx = (j: number): number => mod(Math.floor(j / 10), 2);
/** 관 밖의 통 속에서 크기를 0 에서 1, 1 에서 0 으로 */
export function dotTaper(q: number): number {
  const a = (q - Q_LO) / 0.08;
  const b = (Q_HI - q) / 0.08;
  return Math.max(0, Math.min(1, Math.min(a, b)));
}
/**
 * 점의 크기 배율 = min(1, (속 높이의 반 − .008)/.045) × 끝 줄임.
 * 속면이 기울어진 곳에서도 점이 면에 박히지 않도록, 점 둘레(길이 방향 ±반지름)의 속면까지 가장 가까운 거리로 높이의 반을 대신한다.
 */
export function dotScale(q: number, pose: Float64Array): number {
  // 점의 중심은 벽 쪽 속면에서 h/2, 롤러 쪽 속면은 벽에서 h(q+s) 떨어져 있다(벽 쪽 속면은 벽에서 늘 같은 거리)
  const h0 = hOf(q, pose);
  let near = h0 / 2;
  for (let m = 1; m <= 6; m++) {
    const s = (m / 6) * DOT_R * 1.4;
    const da = Math.hypot(hOf(q + s, pose) - h0 / 2, s);
    const db = Math.hypot(hOf(q - s, pose) - h0 / 2, s);
    if (da < near) near = da;
    if (db < near) near = db;
  }
  return Math.min(1, Math.max(0, (near - 0.008) / DOT_R)) * dotTaper(q);
}

// ───────────── 관의 모양(버퍼) ─────────────
const KH = 15; // 절반 단면의 점 수
const KF = 26; // 전체 단면의 점 수
const ARCN = 12;
export const NR = NT + 1;
export const HALF_BAND = NR * KH * 2;
export const HALF_CAP = HALF_BAND + NR * 4;
export const HALF_VERTS = HALF_CAP + 2 * 2 * KH;
export const FULL_VERTS = NR * KF;

/** 절반 단면(z ≤ 0): (D/2,0) → (D/2,−L/2) → 반원 12칸 → (−D/2,−L/2) → (−D/2,0). 점·바깥 법선(e, z) */
function secHalf(dd: number, len: number, off: number, e: Float64Array, z: Float64Array, ne: Float64Array, nz: Float64Array): void {
  const r = dd / 2;
  const hl = len / 2;
  e[off] = r; z[off] = 0; ne[off] = 1; nz[off] = 0;
  for (let k = 0; k <= ARCN; k++) {
    const f = (Math.PI * k) / ARCN;
    const c = Math.cos(f);
    const s = Math.sin(f);
    const m = off + 1 + k;
    e[m] = r * c; z[m] = -hl - r * s; ne[m] = c; nz[m] = -s;
  }
  e[off + KH - 1] = -r; z[off + KH - 1] = 0; ne[off + KH - 1] = -1; nz[off + KH - 1] = 0;
}
/** 전체 단면(26점, 닫힌 고리): −z 쪽 반원 13점 → 안쪽 e = −D/2 의 곧은 면 → +z 쪽 반원 13점 → e = +D/2 의 곧은 면 */
function secFull(dd: number, len: number, off: number, e: Float64Array, z: Float64Array, ne: Float64Array, nz: Float64Array): void {
  const r = dd / 2;
  const hl = len / 2;
  for (let k = 0; k <= ARCN; k++) {
    const f = (Math.PI * k) / ARCN;
    const c = Math.cos(f);
    const s = Math.sin(f);
    const a = off + k;
    e[a] = r * c; z[a] = -hl - r * s; ne[a] = c; nz[a] = -s;
    const b = off + 13 + k;
    e[b] = -r * c; z[b] = hl + r * s; ne[b] = -c; nz[b] = s;
  }
}

export interface TubeBuf {
  halfPos: Float32Array;
  halfNrm: Float32Array;
  fullPos: Float32Array;
  fullNrm: Float32Array;
  /** 절반 관(1·2단계)을 시각의 자세 pose 로 채운다 */
  updateHalf(pose: Float64Array): void;
  /** 온전한 관(0단계) */
  updateFull(pose: Float64Array): void;
}

export function makeTube(): TubeBuf {
  const halfPos = new Float32Array(HALF_VERTS * 3);
  const halfNrm = new Float32Array(HALF_VERTS * 3);
  const fullPos = new Float32Array(FULL_VERTS * 3);
  const fullNrm = new Float32Array(FULL_VERTS * 3);
  const qa = new Float64Array(NR);
  const ha = new Float64Array(NR);
  const da = new Float64Array(NR);
  const la = new Float64Array(NR);
  const px = new Float64Array(NR);
  const py = new Float64Array(NR);
  const nx = new Float64Array(NR);
  const ny = new Float64Array(NR);
  const tx = new Float64Array(NR);
  const ty = new Float64Array(NR);
  const Eo = new Float64Array(NR * KH);
  const Zo = new Float64Array(NR * KH);
  const NEo = new Float64Array(NR * KH);
  const NZo = new Float64Array(NR * KH);
  const Ei = new Float64Array(NR * KH);
  const Zi = new Float64Array(NR * KH);
  const NEi = new Float64Array(NR * KH);
  const NZi = new Float64Array(NR * KH);
  const Ef = new Float64Array(NR * KF);
  const Zf = new Float64Array(NR * KF);
  const NEf = new Float64Array(NR * KF);
  const NZf = new Float64Array(NR * KF);
  const pa = new Float64Array(6);

  const rings = (pose: Float64Array): void => {
    for (let i = 0; i < NR; i++) {
      const q = QT0 + (i * (QT1 - QT0)) / NT;
      const h = hOf(q, pose);
      qa[i] = q;
      ha[i] = h;
      da[i] = h + 2 * WT;
      la[i] = Math.PI * (RI - h / 2);
      pathAt(q, pa);
      px[i] = pa[0]!; py[i] = pa[1]!; nx[i] = pa[2]!; ny[i] = pa[3]!; tx[i] = pa[4]!; ty[i] = pa[5]!;
    }
  };

  /** 단면 배열(e, z, 법선)을 세계 좌표의 위치·법선으로. flip 이면 법선을 뒤집는다(속면) */
  const place = (K: number, E: Float64Array, Z: Float64Array, NE: Float64Array, NZ: Float64Array, pos: Float32Array, nrm: Float32Array, base: number, flip: boolean): void => {
    const sg = flip ? -1 : 1;
    for (let i = 0; i < NR; i++) {
      const i0 = i > 0 ? i - 1 : 0;
      const i1 = i < NR - 1 ? i + 1 : NR - 1;
      const dq = qa[i1]! - qa[i0]!;
      const dD = (da[i1]! - da[i0]!) / dq / 2;
      const arc = qa[i]! >= 0 && qa[i]! <= Q;
      for (let j = 0; j < K; j++) {
        const k = i * K + j;
        const e = E[k]!;
        const d = da[i]! / 2 + e;
        const v = (base + k) * 3;
        pos[v] = px[i]! + nx[i]! * d;
        pos[v + 1] = py[i]! + ny[i]! * d;
        pos[v + 2] = Z[k]!;
        const a = NE[k]!;
        const b = NZ[k]!;
        const dE = (E[i1 * K + j]! - E[i0 * K + j]!) / dq + dD;
        const dZ = (Z[i1 * K + j]! - Z[i0 * K + j]!) / dq;
        const sc = arc ? (RW - d) / RW : 1;
        const tc = -(a * dE + b * dZ) / (sc > 0.05 ? sc : 0.05);
        const X = a * nx[i]! + tc * tx[i]!;
        const Y = a * ny[i]! + tc * ty[i]!;
        const len = Math.hypot(X, Y, b) || 1;
        nrm[v] = (sg * X) / len;
        nrm[v + 1] = (sg * Y) / len;
        nrm[v + 2] = (sg * b) / len;
      }
    }
  };

  return {
    halfPos,
    halfNrm,
    fullPos,
    fullNrm,
    updateHalf(pose: Float64Array): void {
      rings(pose);
      for (let i = 0; i < NR; i++) {
        secHalf(da[i]!, la[i]!, i * KH, Eo, Zo, NEo, NZo);
        secHalf(ha[i]!, la[i]!, i * KH, Ei, Zi, NEi, NZi);
      }
      place(KH, Eo, Zo, NEo, NZo, halfPos, halfNrm, 0, false);
      place(KH, Ei, Zi, NEi, NZi, halfPos, halfNrm, NR * KH, true);
      const inner = NR * KH;
      // 잘린 벽의 띠(z = 0): 링마다 [겉 오른쪽, 속 오른쪽, 속 왼쪽, 겉 왼쪽]
      for (let i = 0; i < NR; i++) {
        const srcs = [i * KH, inner + i * KH, inner + i * KH + KH - 1, i * KH + KH - 1];
        for (let m = 0; m < 4; m++) {
          const s = srcs[m]! * 3;
          const v = (HALF_BAND + i * 4 + m) * 3;
          halfPos[v] = halfPos[s]!; halfPos[v + 1] = halfPos[s + 1]!; halfPos[v + 2] = 0;
          halfNrm[v] = 0; halfNrm[v + 1] = 0; halfNrm[v + 2] = 1;
        }
      }
      // 양 끝 고리 면(관의 열린 끝, 아래를 향함)
      for (let e = 0; e < 2; e++) {
        const ring = e === 0 ? 0 : NR - 1;
        for (let j = 0; j < KH; j++) {
          for (let m = 0; m < 2; m++) {
            const s = ((m === 0 ? 0 : inner) + ring * KH + j) * 3;
            const v = (HALF_CAP + e * 2 * KH + m * KH + j) * 3;
            halfPos[v] = halfPos[s]!; halfPos[v + 1] = halfPos[s + 1]!; halfPos[v + 2] = halfPos[s + 2]!;
            halfNrm[v] = 0; halfNrm[v + 1] = -1; halfNrm[v + 2] = 0;
          }
        }
      }
    },
    updateFull(pose: Float64Array): void {
      rings(pose);
      for (let i = 0; i < NR; i++) secFull(da[i]!, la[i]!, i * KF, Ef, Zf, NEf, NZf);
      place(KF, Ef, Zf, NEf, NZf, fullPos, fullNrm, 0, false);
    }
  };
}

/** 절반 관의 인덱스(겉, 속, 띠·끝면 순)와 그룹 경계 */
export function halfIndices(): { index: Uint32Array; groups: { start: number; count: number }[] } {
  const out: number[] = [];
  const mark: number[] = [];
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < KH - 1; j++) {
      const a = i * KH + j;
      const b = (i + 1) * KH + j;
      out.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  mark.push(out.length);
  const inner = NR * KH;
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < KH - 1; j++) {
      const a = inner + i * KH + j;
      const b = inner + (i + 1) * KH + j;
      out.push(a, b + 1, a + 1, a, b, b + 1);
    }
  }
  mark.push(out.length);
  for (let i = 0; i < NT; i++) {
    const a = HALF_BAND + i * 4;
    const b = a + 4;
    // 띠 A: (a+0 겉, a+1 속) → 다음 링 (b+1, b+0)
    out.push(a, b, b + 1, a, b + 1, a + 1);
    // 띠 B: (a+2 속 왼쪽, a+3 겉 왼쪽) → 다음 링 (b+3, b+2)
    out.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
  }
  for (let e = 0; e < 2; e++) {
    const c = HALF_CAP + e * 2 * KH;
    for (let j = 0; j < KH - 1; j++) {
      const o0 = c + j;
      const o1 = c + j + 1;
      const i0 = c + KH + j;
      const i1 = c + KH + j + 1;
      if (e === 0) out.push(o0, i1, o1, o0, i0, i1);
      else out.push(o0, o1, i1, o0, i1, i0);
    }
  }
  mark.push(out.length);
  const groups = [
    { start: 0, count: mark[0]! },
    { start: mark[0]!, count: mark[1]! - mark[0]! },
    { start: mark[1]!, count: mark[2]! - mark[1]! }
  ];
  return { index: new Uint32Array(out), groups };
}

/** 온전한 관의 인덱스(고리가 닫힌다) */
export function fullIndices(): Uint32Array {
  const out: number[] = [];
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < KF; j++) {
      const j1 = (j + 1) % KF;
      const a = i * KF + j;
      const b = (i + 1) * KF + j;
      const c = (i + 1) * KF + j1;
      const d = i * KF + j1;
      out.push(a, d, c, a, c, b);
    }
  }
  return new Uint32Array(out);
}
