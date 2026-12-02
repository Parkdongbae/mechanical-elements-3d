// 035 전기를 되찾는 브레이크 — 시각 t 만의 닫힌 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/035.md. 한 주기 14초: 멈춤 → 전지로 가속 → 전류 0 → 전기를 되찾는 제동 → 마찰 브레이크 → 멈춤(막대를 되돌림).
// 속력 v 는 60 km/h 를 1 로 본 값, 거리 s 는 v 를 시간으로 적분한 값(주기 끝 s = 6).
// 에너지 B(전지)·K(운동)·H(열)는 모두 이 v 에서만 나오고, 합은 모든 때에 100 이다.

export const DEG = Math.PI / 180;
export const PERIOD = 14;
/** 에너지 점 사이의 간격 */
export const Q = 0.16;
/** 점 길이 25칸(= 4.0) — 감아 도는 둘레. 실제 길 길이 3.85 보다 길어 끝에서 밀려난 점이 다시 들어온다 */
export const DOT_N = 25;

export const cl = (x: number): number => Math.min(1, Math.max(0, x));
/** x²(3 − 2x) */
export const sm = (x: number): number => {
  const c = cl(x);
  return c * c * (3 - 2 * c);
};
/** sm 을 0~x 에서 적분한 값: x³ − x⁴/2 */
export const is = (x: number): number => {
  const c = cl(x);
  return c * c * c - (c * c * c * c) / 2;
};
export const mod = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;
/** 6x(1 − x)(0 < x < 1, 밖은 0) = sm 의 미분 */
const sm1 = (x: number): number => (x > 0 && x < 1 ? 6 * x * (1 - x) : 0);

/** 구간 번호 */
export const PH = { stop0: 0, accel: 1, coast: 2, regen: 3, brake: 4, stop1: 5 } as const;

export interface Drive {
  /** 주기 안의 시각 */
  c: number;
  /** 구간(PH) */
  ph: number;
  /** 속력(60 km/h = 1) */
  v: number;
  /** 지나온 거리 */
  s: number;
  /** 가속도(v/초) */
  a: number;
  /** 전지·운동·열 에너지(칸, 합 100) */
  B: number;
  K: number;
  H: number;
  /** 에너지 막대의 폭 배율(되돌릴 때만 접힘) */
  bar: number;
  /** 에너지 점이 지나간 거리(Q 의 배수 단위가 아니라 길이) */
  dist: number;
  /** 마찰 패드가 닫힌 정도 0~1 */
  pad: number;
  /** 전지의 전류 화살표: 길이(0~0.42)와 방향(+1 전지 → 장치, −1 장치 → 전지, 0 없음) */
  iLen: number;
  iDir: number;
  /** 길이 바퀴를 미는 힘 화살표 길이(0~0.5)와 방향(+1 앞, −1 뒤, 0 없음) */
  fLen: number;
  fDir: number;
}
export const newDrive = (): Drive => ({ c: 0, ph: 0, v: 0, s: 0, a: 0, B: 100, K: 0, H: 0, bar: 1, dist: 0, pad: 0, iLen: 0, iDir: 0, fLen: 0, fDir: 0 });

export function phaseOf(c: number): number {
  if (c < 1) return PH.stop0;
  if (c < 5) return PH.accel;
  if (c < 6.5) return PH.coast;
  if (c < 10.5) return PH.regen;
  if (c < 11.5) return PH.brake;
  return PH.stop1;
}

/** 속력 */
export function speed(c: number): number {
  if (c < 1) return 0;
  if (c < 5) return sm((c - 1) / 4);
  if (c < 6.5) return 1;
  if (c < 10.5) return 1 - 0.8 * sm((c - 6.5) / 4);
  if (c < 11.5) return 0.2 * (1 - sm(c - 10.5));
  return 0;
}
/** 가속도(v 의 시간 미분) */
export function accel(c: number): number {
  if (c < 1) return 0;
  if (c < 5) return sm1((c - 1) / 4) / 4;
  if (c < 6.5) return 0;
  if (c < 10.5) return -0.2 * sm1((c - 6.5) / 4);
  if (c < 11.5) return -0.2 * sm1(c - 10.5);
  return 0;
}
/** 거리: v 를 적분한 닫힌 식. 주기 끝 6 */
export function distance(c: number): number {
  return (
    4 * is((c - 1) / 4) +
    1.5 * cl((c - 5) / 1.5) +
    4 * cl((c - 6.5) / 4) -
    3.2 * is((c - 6.5) / 4) +
    0.2 * cl(c - 10.5) -
    0.2 * is(c - 10.5)
  );
}
/** 에너지 막대(와 전지 눈금)의 폭 배율: 13~13.5 에 1 → 0, 13.5~14 에 0 → 1 */
export function barScale(c: number): number {
  if (c < 13) return 1;
  if (c < 13.5) return 1 - sm((c - 13) / 0.5);
  return sm((c - 13.5) / 0.5);
}

/** 가속 구간의 최대 전지 일률에 맞춘 값(칸/초): 136·v·a 의 최댓값 = 0.85 × 39.61 */
export const P_OUT = 0.85 * 39.61;
/** 되찾기 구간: 전지로 들어오는 최대 일률(칸/초) */
export const P_IN = 21.58;
export const COAST_V = 1;

/** 시각 t 의 모든 값 */
export function drive(t: number, o: Drive = newDrive()): Drive {
  const c = mod(t);
  const ph = phaseOf(c);
  const v = speed(c);
  const a = accel(c);
  const K = 68 * v * v;
  let B: number;
  let H: number;
  let dist: number;
  if (c >= 13.5) {
    B = 100;
    H = 0;
    dist = 0;
  } else if (ph === PH.stop0 || ph === PH.accel || ph === PH.coast) {
    B = 100 - K / 0.85;
    H = K * (1 / 0.85 - 1);
    dist = ph === PH.coast ? 10 * Q : (10 * Q * K) / 68;
  } else if (ph === PH.regen) {
    const R = 68 - K;
    B = 20 + 0.75 * R;
    H = 12 + 0.25 * R;
    dist = 10 * Q - (6 * Q * R) / 65.28;
  } else {
    B = 68.96;
    H = 28.32 + (2.72 - K);
    dist = 4 * Q;
  }
  const kk = c >= 13.5 ? 0 : K;
  o.c = c;
  o.ph = ph;
  o.v = v;
  o.s = distance(c);
  o.a = a;
  o.B = B;
  o.K = kk;
  o.H = H;
  o.bar = barScale(c);
  o.dist = dist;
  o.pad = sm((c - 10.5) / 0.1) - sm((c - 11.5) / 0.1);
  // 전지 전류: 가속(전지 → 장치)과 되찾기(장치 → 전지)에서만. 마찰 구간·전류 0·멈춤에서는 없다
  const P = 136 * v * a;
  let iLen = 0;
  let iDir = 0;
  if (ph === PH.accel && P > 0) {
    iLen = 0.42 * Math.min(1, P / P_OUT);
    iDir = 1;
  } else if (ph === PH.regen && P < 0) {
    iLen = 0.42 * Math.min(1, (0.75 * -P) / P_IN);
    iDir = -1;
  }
  if (iLen < 0.02) {
    iLen = 0;
    iDir = 0;
  }
  o.iLen = iLen;
  o.iDir = iDir;
  // 길이 바퀴를 미는 힘: a 의 부호 쪽(앞/뒤). 작은 값은 숨김
  if (v < 0.02 || Math.abs(a) < 0.01) {
    o.fLen = 0;
    o.fDir = 0;
  } else {
    o.fLen = 0.5 * Math.min(1, Math.abs(a) / 0.375);
    o.fDir = a > 0 ? 1 : -1;
  }
  return o;
}

/** 에너지의 합(그리는 세 값) */
export const total = (d: Drive): number => d.B + d.K + d.H;

// ───────────── 바퀴와 길의 표시 ─────────────
/** 0단계 앞바퀴 각(시계 방향 = 줄어듦): 한 주기에 4바퀴 */
export const wheelAngle0 = (s: number): number => (-2 * Math.PI * 4 * s) / 6;
/** 1단계 바퀴 각: 한 주기에 2바퀴 */
export const wheelAngle1 = (s: number): number => (-2 * Math.PI * 2 * s) / 6;
/** 1단계 모터 축 = 바퀴의 4배 */
export const MOTOR_RATIO = 4;
/** 바퀴가 구른 거리(0단계: 지름 0.64 바퀴 4바퀴, 1단계: 반지름 0.60 바퀴 2바퀴) */
export const roll0 = (s: number): number => (8.0425 * s) / 6;
export const roll1 = (s: number): number => (7.539822 * s) / 6;
export const GAP0 = 0.80425;
export const GAP1 = 0.376991;
export const modPos = (x: number, m: number): number => ((x % m) + m) % m;

// ───────────── 2단계: 같은 방향으로 도는 두 모터 ─────────────
/** 두 모터의 자석 각(시계 방향, 14초에 2바퀴) */
export const rotorAngle = (c: number): number => (-2 * Math.PI * c) / 7;
/** 합친 자기장의 각: 왼쪽(달릴 때)은 자석보다 도는 쪽으로 90° 앞, 오른쪽(줄일 때)은 90° 뒤 */
export const fieldL = (th: number): number => th - 90 * DEG;
export const fieldR = (th: number): number => th + 90 * DEG;
export const AXIS_DEG = [0, 120, 240] as const;
/** 세 코일의 전류: i_j = cos(W − 축 각) */
export function phaseCurrents(W: number, o: [number, number, number] = [0, 0, 0]): [number, number, number] {
  o[0] = Math.cos(W - AXIS_DEG[0] * DEG);
  o[1] = Math.cos(W - AXIS_DEG[1] * DEG);
  o[2] = Math.cos(W - AXIS_DEG[2] * DEG);
  return o;
}
/** 자석 m(θ)과 자기장 B(크기 1.5, 각 W)의 외적 z 성분: 1.5·sin(W − θ). 양수 = 시계 반대 = 회전을 막는 쪽(자석은 시계 방향) */
export const torqueZ = (theta: number, W: number): number => 1.5 * Math.sin(W - theta);

// ───────────── 조작: 가속 페달과 브레이크 페달 ─────────────
// 페달은 힘을 정하고, 빠르기는 그 힘을 시간으로 적분해 얻는다. 에너지는 자동 움직임과 같은 비율(가속 85%, 되찾기 75%)로 나눈다.
// 브레이크를 밟으면 가속 페달은 무시한다. 되찾는 감속은 A_REG 까지이고, 모자란 몫과 12 km/h 아래에서는 마찰 브레이크가 맡는다.
/** 가속 페달 100% 의 가속도(v/초) */
export const A_MAX = 0.3;
/** 브레이크 페달 100% 가 요구하는 감속(v/초) */
export const D_MAX = 0.3;
/** 되찾는 제동이 낼 수 있는 최대 감속(v/초) */
export const A_REG = 0.15;
/** 되찾는 힘은 v 0.2(12 km/h)에서 0.1 로 내려가며 0 이 된다 */
export const REG_HI = 0.2;
export const REG_LO = 0.1;
/** 패드가 닫히고 열리는 시간 상수(초) */
export const PAD_TAU = 0.08;
/** 페달을 이 값(0~1)보다 덜 밟으면 밟지 않은 것으로 본다 */
export const DEAD = 0.02;
/** 「자동으로 보기」를 눌렀을 때 멈추기까지 자동으로 밟는 브레이크(0~1) */
export const RET_BRAKE = 0.6;
/** 막대를 접고 되돌리는 시간(초) */
export const FOLD_T = 1;
/** 같은 모양으로 되풀이되는 s 의 주기(0단계 바퀴 1.5, 길 표시 0.6·0.3, 1단계 바퀴 3 의 공배수) */
export const S_PERIOD = 3;
export const DIST_WRAP = DOT_N * Q;

export interface Man {
  /** 가속·브레이크 페달 0~1 */
  acc: number;
  brk: number;
  v: number;
  s: number;
  B: number;
  K: number;
  H: number;
  bar: number;
  dist: number;
  pad: number;
  /** 지금의 가속도·되찾는 감속·마찰 감속(모두 0 이상, v/초)과 마찰 요구 */
  a: number;
  ar: number;
  af: number;
  afDem: number;
  /** 막대를 접고 되돌리는 진행(0 = 아님, 1 = 끝) */
  fold: number;
  /** 페달에서 발을 떼 자동 움직임으로 돌아가는 중 */
  ret: boolean;
  /** 2단계 모터가 도는 시각(조작 중에도 이어서 셈) */
  c2: number;
}
export const newMan = (): Man => ({ acc: 0, brk: 0, v: 0, s: 0, B: 100, K: 0, H: 0, bar: 1, dist: 0, pad: 0, a: 0, ar: 0, af: 0, afDem: 0, fold: 0, ret: false, c2: 0 });

/** 자동 움직임의 지금 상태에서 조작을 시작한다(그림이 튀지 않게 모든 값을 그대로 잇는다) */
export function startMan(D: Drive, m: Man, c2: number): void {
  m.v = D.v;
  m.s = D.s;
  m.B = D.B;
  m.K = D.K;
  m.H = D.H;
  m.bar = D.bar;
  m.dist = D.dist;
  m.pad = D.pad;
  m.fold = 0;
  m.ret = false;
  m.c2 = c2;
}

/** 지금의 페달와 빠르기에서 가속도·되찾는 감속·마찰 요구를 셈한다(패드의 닫힘 m.pad 는 그대로 쓴다) */
export function rates(m: Man): void {
  let acc = m.acc;
  let brk = m.brk;
  if (m.ret) {
    acc = 0;
    brk = m.v > 0 ? RET_BRAKE : 0;
  }
  if (m.fold > 0) {
    acc = 0;
    brk = 0;
  }
  if (brk >= DEAD) acc = 0;
  let a = 0;
  let ar = 0;
  let dem = 0;
  if (brk >= DEAD) {
    const d = D_MAX * brk;
    ar = Math.min(d, A_REG) * sm((m.v - REG_LO) / (REG_HI - REG_LO));
    dem = d - ar;
  } else if (acc >= DEAD && m.B > 0) {
    a = A_MAX * acc * cl((1 - m.v) / 0.04) * cl(m.B / 3);
  }
  m.a = a;
  m.afDem = dem;
  if (m.v <= 0) {
    m.ar = 0;
    m.af = 0;
  } else {
    m.ar = ar;
    m.af = dem * m.pad;
  }
}

/** 멈춘 채로 페달을 바꿀 때: 패드가 바로 목표 자세가 되게 한다 */
export function settlePad(m: Man): void {
  rates(m);
  m.pad = m.afDem > 0.002 ? 1 : 0;
  rates(m);
}

/** 시간 h(초) 한 걸음. 에너지 B·K·H 는 K = 68v² 의 변화를 85%·75% 비율로 나누어 더하므로 합은 늘 100 이다 */
export function stepMan(m: Man, h: number): void {
  m.c2 += h;
  if (m.fold > 0) {
    const prev = m.fold;
    m.fold = Math.min(1, m.fold + h / FOLD_T);
    if (prev < 0.5 && m.fold >= 0.5) {
      m.B = 100;
      m.K = 0;
      m.H = 0;
    }
    m.bar = m.fold < 0.5 ? 1 - sm(m.fold / 0.5) : sm((m.fold - 0.5) / 0.5);
    m.pad += (0 - m.pad) * (1 - Math.exp(-h / PAD_TAU));
    rates(m);
    // 접는 동안 페달을 다시 밟았다면(ret 가 꺼짐) 끝나는 대로 조작으로 돌아간다
    if (m.fold >= 1 && !m.ret) m.fold = 0;
    return;
  }
  rates(m);
  m.pad += ((m.afDem > 0.002 ? 1 : 0) - m.pad) * (1 - Math.exp(-h / PAD_TAU));
  rates(m);
  m.bar = Math.min(1, m.bar + 2 * h);
  const v0 = m.v;
  let v1 = v0 + (m.a - m.ar - m.af) * h;
  v1 = Math.min(1, Math.max(0, v1));
  let dK = 68 * (v1 * v1 - v0 * v0);
  if (dK > 0) {
    if (dK / 0.85 > m.B) {
      dK = 0.85 * m.B;
      v1 = Math.sqrt(v0 * v0 + dK / 68);
    }
    m.B -= dK / 0.85;
    m.H += dK * (1 / 0.85 - 1);
    m.dist += (10 * Q * dK) / 68;
  } else if (dK < 0) {
    const tot = m.ar + m.af;
    const reg = tot > 0 ? (-dK * m.ar) / tot : 0;
    m.B += 0.75 * reg;
    m.H += 0.25 * reg + (-dK - reg);
    m.dist -= (6 * Q * reg) / 65.28;
  }
  m.s += ((v0 + v1) / 2) * h;
  m.v = v1;
  m.K = 68 * v1 * v1;
  if (m.ret && m.v <= 0 && m.pad < 0.005 && m.fold === 0) m.fold = 1e-6;
}

/** 조작 상태를 자동 움직임과 같은 그림 값(Drive)으로 옮긴다. 가속도·힘·전류의 길이는 자동 움직임과 같은 식 */
export function fillMan(m: Man, o: Drive): Drive {
  rates(m);
  const net = m.a - m.ar - m.af;
  o.c = m.fold > 0 ? 13.2 : 0;
  if (m.v <= 0 && m.a <= 0) o.ph = PH.stop0;
  else if (m.a > 0.003) o.ph = PH.accel;
  else if (m.ar > 0.003) o.ph = PH.regen;
  else if (m.af > 0.003) o.ph = PH.brake;
  else o.ph = m.v > 0 ? PH.coast : PH.stop0;
  o.v = m.v;
  o.s = m.s;
  o.a = net;
  o.B = m.B;
  o.K = m.K;
  o.H = m.H;
  o.bar = m.bar;
  o.dist = m.dist;
  o.pad = m.pad;
  let iLen = 0;
  let iDir = 0;
  if (m.a > 0) {
    iLen = 0.42 * Math.min(1, (136 * m.v * m.a) / P_OUT);
    iDir = 1;
  } else if (m.ar > 0) {
    iLen = 0.42 * Math.min(1, (0.75 * 136 * m.v * m.ar) / P_IN);
    iDir = -1;
  }
  if (iLen < 0.02) {
    iLen = 0;
    iDir = 0;
  }
  o.iLen = iLen;
  o.iDir = iDir;
  if (Math.abs(net) < 0.01) {
    o.fLen = 0;
    o.fDir = 0;
  } else {
    o.fLen = 0.5 * Math.min(1, Math.abs(net) / 0.375);
    o.fDir = net > 0 ? 1 : -1;
  }
  return o;
}
