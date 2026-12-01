// 039 터보 과급기 — 날개 곡선·달팽이 통·점의 길(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/039.md. 터보 로컬 좌표: 축 = x, 점 = (x, r cosφ, r sinφ). 흡기 쪽 +x 끝에서 −x 방향을 볼 때 φ 는 위에서 시작해 반시계.
// 바퀴 둘과 축이 모두 rotation.x = Ω·t 라서 φ 가 커지는 방향으로 돈다(Ω = 2π/4).

export const DEG = Math.PI / 180;
/** 한 번에 한 바퀴를 4초에 */
export const OMEGA = (2 * Math.PI) / 4;
export const R1 = 0.32;
export const R2 = 0.6;
/** 통이 시작되는 반지름 */
export const RV = 0.74;
export const TW = 0.035;
/** 지름 방향 속도 */
export const CR = 0.45;
/** 날개 높이 b(r) = 0.05 / r */
export const bOf = (r: number): number => 0.05 / r;
export const B2 = bOf(R2);
export const NBLADE = 8;
/** 점을 내보내는 간격 */
export const TAU = 0.5;
export const PERIOD = 8;

export const mod = (a: number, m: number): number => ((a % m) + m) % m;
export const cl = (x: number): number => Math.min(1, Math.max(0, x));

// ───────────── 날개의 곡선 ─────────────
const U1 = OMEGA * R1;
const TAN_IN = U1 / CR; // 1.1170
const TAN_C_OUT = Math.tan(30 * DEG);
const CB = (TAN_C_OUT - TAN_IN) / (R2 - R1);
const CA = TAN_IN - R1 * CB;
const TB = (0 - TAN_IN) / (R2 - R1);
const TA = TAN_IN - R1 * TB;
/** 흡기 쪽 날개의 휜 각(rad). 안쪽 r1 에서 0, 바깥쪽으로 갈수록 회전 방향과 반대로(음수) */
export const phiC = (r: number): number => -(CA * Math.log(r / R1) + CB * (r - R1));
/** 배기 쪽 날개의 휜 각(rad). 바깥쪽 r2 에서 0, 안쪽으로 갈수록 회전 방향과 반대로(음수) */
export const phiT = (r: number): number => -(TA * Math.log(R2 / r) + TB * (R2 - r));
export const tanC = (r: number): number => CA + CB * r;
export const tanT = (r: number): number => TA + TB * r;

// ───────────── 달팽이 통의 크기 ─────────────
export const CC0 = -45;
export const CC1 = 270;
export const TT0 = -90;
export const TT1 = 225;
/** 흡기 통의 반지름 (φ 는 도) */
export const aC = (phiDeg: number): number => Math.sqrt(0.06 * 0.06 + (0.28 * 0.28 - 0.06 * 0.06) * (mod(phiDeg - CC0, 360) / (CC1 - CC0)));
/** 배기 통의 반지름 (φ 는 도). 315~360 처럼 360 을 더한 각도도 같은 자리로 본다 */
export const aT = (phiDeg: number): number => Math.sqrt(0.06 * 0.06 + (0.24 * 0.24 - 0.06 * 0.06) * ((TT1 - (TT0 + mod(phiDeg - TT0, 360))) / (TT1 - TT0)));
/** 통을 지나는 점의 길: 흡기 φj 에서 들어온 점 */
export const rVoluteC = (phiDeg: number, phiJ: number): number => RV + 2 * aC(phiDeg) * (1 - (phiJ - CC0) / (phiDeg - CC0));
/** 배기 φj 에서 떠날 점 */
export const rVoluteT = (phiDeg: number, phiJ: number): number => RV + 2 * aT(phiDeg) * (1 - (TT1 - phiJ) / (TT1 - phiDeg));

// ───────────── 점의 길 ─────────────
/** 길 속도(설계표): 관·중앙 관 0.51, 통 흡기 0.36, 배기 0.764 */
export const V_PIPE = 0.51;
export const V_VOL_C = 0.36;
export const V_VOL_T = 0.764;
/** 통에서 나가는(들어오는) 관의 길이(1단계 3D) */
export const PIPE_LEN = 1.5;

export interface FlowOpts {
  /** 'axial' = 1단계(중앙 관), 'radial' = 2단계(r 0.20 에서 시작/끝) */
  eye: 'axial' | 'radial';
  /** 통에서 나가는(흡기) 또는 들어오는(배기) 관의 길이 */
  pipeLen: number;
  /** 흡기 쪽 +x(d = +1), 배기 쪽 −x(d = −1) 의 바퀴 가운데 x */
  o: number;
  d: 1 | -1;
}

/** 길의 표(균일한 시간 간격으로 다시 나눈 점) */
export class FlowPath {
  /** 시간 간격 */
  readonly dt = 0.005;
  /** age 0 = 바퀴 날개 입구. 길의 처음 age(음수 또는 0) */
  a0 = 0;
  a1 = 0;
  n = 0;
  pos = new Float32Array(0);
  /** 바퀴를 지나는 구간의 age 범위(색 바꿈용) */
  wheelA0 = 0;
  wheelA1 = 0;
  /** 날개 입구 각(rad): 흡기 φiC, 배기 φrT. 점을 내보내는 시각의 틈 t0 계산용 */
  phiEnter = 0;
  /** 통 안에서 바깥 벽까지 가장 가까운 거리(점 반지름 정할 때 쓴다) */
  margin = 1;
  /** 통에 들어간(나온) 각(도) */
  phiJ = 0;
  /** 흡기: 통에서 나가는 점이 뒤에 오는 관, 배기: 앞에서 들어오는 관 */
  kind: 'C' | 'T' = 'C';
  /** 점을 내보내는 시각의 틈: age = k·0.5 + mod(t − t0, 0.5) */
  t0 = 0;

  private tmp: number[] = [];
  private ages: number[] = [];

  /** age 에서 위치(x, y, z) */
  at(age: number, out: number[]): void {
    let f = (age - this.a0) / this.dt;
    if (f < 0) f = 0;
    if (f > this.n - 1) f = this.n - 1;
    const i = Math.min(this.n - 2, Math.floor(f));
    const u = f - i;
    const p = this.pos;
    const k = i * 3;
    out[0] = p[k]! + (p[k + 3]! - p[k]!) * u;
    out[1] = p[k + 1]! + (p[k + 4]! - p[k + 1]!) * u;
    out[2] = p[k + 2]! + (p[k + 5]! - p[k + 2]!) * u;
  }

  /** 점 하나(age 시간, 위치)를 더한다 */
  push(age: number, x: number, y: number, z: number): void {
    this.ages.push(age);
    this.tmp.push(x, y, z);
  }

  /** 모은 점을 균일 시간 간격으로 다시 나눈다 */
  finish(): void {
    const ages = this.ages;
    const t = this.tmp;
    this.a0 = ages[0]!;
    this.a1 = ages[ages.length - 1]!;
    const n = Math.floor((this.a1 - this.a0) / this.dt + 1e-9) + 2;
    this.n = n;
    this.pos = new Float32Array(n * 3);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.min(this.a1, this.a0 + i * this.dt);
      while (j < ages.length - 2 && ages[j + 1]! < a) j++;
      const da = ages[j + 1]! - ages[j]!;
      const u = da > 1e-12 ? cl((a - ages[j]!) / da) : 0;
      for (let c = 0; c < 3; c++) this.pos[i * 3 + c] = t[j * 3 + c]! + (t[(j + 1) * 3 + c]! - t[j * 3 + c]!) * u;
    }
    this.tmp = [];
    this.ages = [];
  }
}

/** 중앙 관 곡선: (s, r) 점들 — 흡기가 들어오는 순서(밖 → 바퀴) */
const EYE: [number, number][] = [
  [1.1, 0.22],
  [0.25, 0.22],
  [0.16, 0.24],
  [0.1, 0.28],
  [bOf(R1) / 2, R1]
];
/** Catmull-Rom 으로 부드럽게 한 (s, r) 점열과 구간 길이 */
function eyeCurve(): { pts: [number, number][]; len: number } {
  const pts: [number, number][] = [];
  const P = EYE;
  const at = (i: number): [number, number] => P[Math.max(0, Math.min(P.length - 1, i))]!;
  for (let i = 0; i + 1 < P.length; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const steps = i === 0 ? 2 : 24;
    for (let k = 0; k < steps; k++) {
      const u = k / steps;
      const u2 = u * u;
      const u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(P[P.length - 1]!);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return { pts, len };
}
const EYE_CURVE = eyeCurve();
export const EYE_LEN = EYE_CURVE.len;

const car = (o: number, d: number, s: number, r: number, phi: number): [number, number, number] => [o + d * s, r * Math.cos(phi), r * Math.sin(phi)];

/** 날개 구간(흡기)에서 r 에 따른 절대각 증분 (φiC 에서 시작) */
const dphiWheelC = (r: number): number => (OMEGA / CR) * (r - R1) + phiC(r);
const dphiWheelT = (r: number): number => (OMEGA / CR) * (R2 - r) + phiT(r);
/** 날개와 통 사이: 접선 속도 0.6827(흡기) / 0.9425(배기) */
const CTH_C = OMEGA * R2 - CR * TAN_C_OUT;
const CTH_T = OMEGA * R2;
export const GAP_PHI_C = (CTH_C / CR) * Math.log(RV / R2);
export const GAP_PHI_T = (CTH_T / CR) * Math.log(RV / R2);
export const GAP_TIME = (RV * RV - R2 * R2) / (2 * R2 * CR);
export const WHEEL_TIME = (R2 - R1) / CR;
export const WHEEL_PHI_C = dphiWheelC(R2);
export const WHEEL_PHI_T = dphiWheelT(R1);

/** 흡기 점의 길: 통에 들어간 각 φj(도) */
export function pathCompressor(phiJdeg: number, op: FlowOpts): FlowPath {
  const P = new FlowPath();
  P.kind = 'C';
  P.phiJ = phiJdeg;
  const phiJ = phiJdeg * DEG;
  const phiI = phiJ - GAP_PHI_C - WHEEL_PHI_C;
  P.phiEnter = phiI;
  const { o, d } = op;
  const ST = 0.0025;
  // 1) 바퀴 앞
  if (op.eye === 'axial') {
    const e = EYE_CURVE.pts;
    let acc = 0;
    const L: number[] = [0];
    for (let i = 1; i < e.length; i++) {
      acc += Math.hypot(e[i]![0] - e[i - 1]![0], e[i]![1] - e[i - 1]![1]);
      L.push(acc);
    }
    for (let i = 0; i < e.length; i++) {
      const c = car(o, d, e[i]![0], e[i]![1], phiI);
      P.push((L[i]! - acc) / V_PIPE, c[0], c[1], c[2]);
    }
  } else {
    const t0 = -(R1 - 0.2) / V_PIPE;
    for (let i = 0; i <= 8; i++) {
      const r = 0.2 + ((R1 - 0.2) * i) / 8;
      const c = car(o, d, bOf(R1) / 2, r, phiI);
      P.push(t0 + ((R1 - 0.2) / V_PIPE) * (i / 8), c[0], c[1], c[2]);
    }
  }
  P.wheelA0 = 0;
  // 2) 날개
  const nw = Math.ceil(WHEEL_TIME / ST);
  for (let i = 1; i <= nw; i++) {
    const tt = (WHEEL_TIME * i) / nw;
    const r = R1 + CR * tt;
    const c = car(o, d, bOf(r) / 2, r, phiI + dphiWheelC(r));
    P.push(tt, c[0], c[1], c[2]);
  }
  // 3) 날개와 통 사이
  const ng = Math.ceil(GAP_TIME / ST);
  for (let i = 1; i <= ng; i++) {
    const tt = (GAP_TIME * i) / ng;
    const r = Math.sqrt(R2 * R2 + 2 * R2 * CR * tt);
    const c = car(o, d, B2 / 2, r, phiI + WHEEL_PHI_C + (CTH_C / CR) * Math.log(r / R2));
    P.push(WHEEL_TIME + tt, c[0], c[1], c[2]);
  }
  P.wheelA1 = WHEEL_TIME + GAP_TIME;
  // 4) 통: φj → CC1, 속도 V_VOL_C, 거리 = 평면 위 호의 길이
  let age = WHEEL_TIME + GAP_TIME;
  const nv = 800;
  let prevR = RV;
  let prevPhi = phiJ;
  let margin = 1;
  for (let i = 1; i <= nv; i++) {
    const ph = phiJ + ((CC1 * DEG - phiJ) * i) / nv;
    const r = rVoluteC(ph / DEG, phiJdeg);
    age += Math.hypot(r - prevR, ((r + prevR) / 2) * (ph - prevPhi)) / V_VOL_C;
    const c = car(o, d, B2 / 2, r, ph);
    P.push(age, c[0], c[1], c[2]);
    margin = Math.min(margin, RV + 2 * aC(ph / DEG) - r);
    prevR = r;
    prevPhi = ph;
  }
  // 관으로 나간 뒤에는 안쪽 벽(r = RV)도 가깝다
  P.margin = Math.min(margin, prevR - RV);
  // 5) 통에서 나가는 관: φ = 270°(뒤쪽 −z)에서 위(+y)로 곧게
  const rEnd = prevR;
  const np = Math.ceil(op.pipeLen / V_PIPE / ST);
  for (let i = 1; i <= np; i++) {
    const u = i / np;
    P.push(age + (op.pipeLen / V_PIPE) * u, o + d * (B2 / 2), op.pipeLen * u, -rEnd);
  }
  P.finish();
  P.t0 = mod((phiI / DEG - 22.5) / 90, TAU);
  return P;
}

/** 배기 점의 길: 통을 떠난 각 φj(도) */
export function pathTurbine(phiJdeg: number, op: FlowOpts): FlowPath {
  const P = new FlowPath();
  P.kind = 'T';
  P.phiJ = phiJdeg;
  const phiJ = phiJdeg * DEG;
  const phiR = phiJ + GAP_PHI_T;
  P.phiEnter = phiR;
  const { o, d } = op;
  const ST = 0.0025;
  // 통: TT0 → φj (속도 V_VOL_T). 거리를 먼저 구해 age 를 음수로 맞춘다
  const nv = 800;
  const volPts: { ph: number; r: number; dl: number }[] = [];
  let prevR = rVoluteT(TT0, phiJdeg);
  let prevPhi = TT0 * DEG;
  volPts.push({ ph: prevPhi, r: prevR, dl: 0 });
  let margin = 1;
  for (let i = 1; i <= nv; i++) {
    const ph = TT0 * DEG + ((phiJ - TT0 * DEG) * i) / nv;
    const r = rVoluteT(ph / DEG, phiJdeg);
    const dl = Math.hypot(r - prevR, ((r + prevR) / 2) * (ph - prevPhi));
    volPts.push({ ph, r, dl });
    margin = Math.min(margin, 2 * aT(ph / DEG) - (r - RV));
    prevR = r;
    prevPhi = ph;
  }
  // 시작 점에서 안쪽 벽까지(관 안쪽 벽 r = RV)도 본다
  margin = Math.min(margin, volPts[0]!.r - RV);
  P.margin = margin;
  let tVol = 0;
  for (const v of volPts) tVol += v.dl / V_VOL_T;
  const tGap = GAP_TIME;
  const tPipe = op.pipeLen / V_PIPE;
  // 시간표(바퀴 입구 age 0): 관 → 통 → 사이 → 날개 → 눈
  let a = -(tGap + tVol);
  // 관: φ = TT0 = −90°(뒤쪽 −z)에서 아래(−y)로부터 위로
  const r0 = volPts[0]!.r;
  const npp = Math.ceil(tPipe / ST);
  for (let i = 0; i <= npp; i++) {
    const u = i / npp;
    P.push(a - tPipe * (1 - u), o + d * (B2 / 2), -op.pipeLen * (1 - u), -r0);
  }
  for (let i = 1; i < volPts.length; i++) {
    a += volPts[i]!.dl / V_VOL_T;
    const c = car(o, d, B2 / 2, volPts[i]!.r, volPts[i]!.ph);
    P.push(a, c[0], c[1], c[2]);
  }
  // 사이: RV → R2, 각 증가는 (0.9425/0.45) ln(RV / r)
  const ng = Math.ceil(tGap / ST);
  for (let i = 1; i <= ng; i++) {
    const tt = (tGap * i) / ng;
    const r = Math.sqrt(RV * RV - 2 * R2 * CR * tt);
    const c = car(o, d, B2 / 2, r, phiJ + (CTH_T / CR) * Math.log(RV / r));
    P.push(-tGap + tt, c[0], c[1], c[2]);
  }
  P.wheelA0 = -tGap;
  // 날개
  const nw = Math.ceil(WHEEL_TIME / ST);
  for (let i = 1; i <= nw; i++) {
    const tt = (WHEEL_TIME * i) / nw;
    const r = R2 - CR * tt;
    const c = car(o, d, bOf(r) / 2, r, phiR + dphiWheelT(r));
    P.push(tt, c[0], c[1], c[2]);
  }
  P.wheelA1 = WHEEL_TIME;
  const phiOut = phiR + WHEEL_PHI_T;
  // 눈
  if (op.eye === 'axial') {
    const e = EYE_CURVE.pts;
    // 배기는 거꾸로: 바퀴(안쪽) → 밖
    let acc = 0;
    for (let i = e.length - 2; i >= 0; i--) {
      acc += Math.hypot(e[i]![0] - e[i + 1]![0], e[i]![1] - e[i + 1]![1]);
      const c = car(o, d, e[i]![0], e[i]![1], phiOut);
      P.push(WHEEL_TIME + acc / V_PIPE, c[0], c[1], c[2]);
    }
  } else {
    for (let i = 1; i <= 8; i++) {
      const r = R1 - ((R1 - 0.2) * i) / 8;
      const c = car(o, d, bOf(R1) / 2, r, phiOut);
      P.push(WHEEL_TIME + ((R1 - 0.2) / V_PIPE) * (i / 8), c[0], c[1], c[2]);
    }
  }
  P.finish();
  P.t0 = mod((phiR / DEG - 22.5) / 90, TAU);
  return P;
}

/** 날개 입구 각에서 가장 가까운 날개 중심선까지의 거리(점이 날개와 부딪히지 않는지 검산) */
export function nearestBladeDist(path: FlowPath, t: number, age: number): number {
  const out = [0, 0, 0];
  path.at(age, out);
  const y = out[1]!;
  const z = out[2]!;
  const r = Math.hypot(y, z);
  const phi = Math.atan2(z, y);
  const f = path.kind === 'C' ? phiC : phiT;
  let best = 1e9;
  for (let i = 0; i < NBLADE; i++) {
    const ph = ((i * 360) / NBLADE) * DEG + OMEGA * t + f(r);
    const by = r * Math.cos(ph);
    const bz = r * Math.sin(ph);
    const dist = Math.hypot(y - by, z - bz);
    best = Math.min(best, dist);
    void phi;
  }
  return best;
}

// ───────────── 곡선 날개의 점열 ─────────────
/** 날개 한 장의 중심선: r 0.32~0.60 을 n 점으로, 각 점의 (r, φ(rad)) — kind 'C' 흡기 / 'T' 배기. 첫 장의 φ 가 0 인 자리에서 시작한다 */
export function bladeCenter(kind: 'C' | 'T', n = 17): { r: number; phi: number }[] {
  const out: { r: number; phi: number }[] = [];
  for (let i = 0; i < n; i++) {
    const r = R1 + ((R2 - R1) * i) / (n - 1);
    out.push({ r, phi: kind === 'C' ? phiC(r) : phiT(r) });
  }
  return out;
}

// ───────────── 0단계 곧은 길 ─────────────
export interface Polyline {
  /** 점들 (x, y, z) 이어 붙인 값 */
  pts: number[][];
  /** 누적 길이 */
  cum: number[];
  len: number;
}
export function polyline(pts: number[][]): Polyline {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!, pts[i]![2]! - pts[i - 1]![2]!));
  return { pts, cum, len: cum[cum.length - 1]! };
}
/** 길이 d 만큼 간 자리 */
export function polyAt(pl: Polyline, d: number, out: number[]): void {
  const dd = Math.min(pl.len, Math.max(0, d));
  let i = 0;
  while (i < pl.pts.length - 2 && pl.cum[i + 1]! < dd) i++;
  const seg = pl.cum[i + 1]! - pl.cum[i]!;
  const u = seg > 1e-12 ? (dd - pl.cum[i]!) / seg : 0;
  for (let c = 0; c < 3; c++) out[c] = pl.pts[i]![c]! + (pl.pts[i + 1]![c]! - pl.pts[i]![c]!) * u;
}
