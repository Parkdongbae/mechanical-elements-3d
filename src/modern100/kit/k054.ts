// 054 서보 모터 — 목표와 지금 각도의 차이가 모터의 전기를 정하고, 모터가 감속 기어로 팔을 돌려 각도를 다시 재는 되먹임의 식.
// three 를 쓰지 않는다(검산 스크립트가 그대로 불러 쓴다). 설계표 docs/modern100-sheets/054.md.
// 각도는 모두 도(°), 시간은 초. 세계 +x 는 오른쪽, +z 는 앞. 팔의 0° 는 +z, 오른쪽(+x)이 +.
//
// 움직임의 식(출력축에 모은 식): θ″ = (55V + 55h − θ′)/0.06, V = 목표 − 지금의 차이로 정한 전기(−1~1), h = 손의 힘(−1~1).
// 자동과 조작 모두 미리 만든 표에서 값을 찾는다. update 에서 적분하지 않는다.

export const PI = Math.PI;
export const DEG = PI / 180;
export const PERIOD = 14;

// ───────────── 기어(세 단, 각각 1/2, 전체 1/8) ─────────────
export const MODULE = 0.035;
export const Z_SMALL = 16;
export const Z_LARGE = 32;
export const RP_SMALL = (Z_SMALL * MODULE) / 2; // 0.28
export const RP_LARGE = (Z_LARGE * MODULE) / 2; // 0.56
export const CD = RP_SMALL + RP_LARGE; // 0.84
export const GEAR_W = 0.16;
/** 세계 (x, z) 의 축 위치. 기어의 평면 좌표는 (X, Y) = (x, −z) */
export const DX = CD * Math.cos(35 * DEG);
export const DZ = (CD * Math.sin(35 * DEG)) / 2;
export const AX_M: [number, number] = [-0.42 - DX, DZ];
export const AX_A1: [number, number] = [-0.42, -DZ];
export const AX_A2: [number, number] = [0.42, -DZ];
export const AX_O: [number, number] = [0.42 + DX, DZ];
/** 기어 층의 가운데 높이(1층 1.37~1.53, 2층 1.59~1.75, 3층 1.81~1.97) */
export const Y_L1 = 1.45;
export const Y_L2 = 1.67;
export const Y_L3 = 1.89;

// ───────────── 식의 값 ─────────────
export const RATE = 55; // 모터가 가장 센 전기로 낼 수 있는 출력축 빠르기(°/초)
export const TAU_M = 0.06;
export const DEAD = 1; // 무시 구간(°)
export const FULL = 15; // 가장 센 전기가 되는 차이의 넘는 양(°)
export const DT = 0.002;
export const REC = 0.01;
export const AUTO_STEPS = 7000; // 14초 / 0.002
export const N_AUTO = 1400;
export const MAN_SECONDS = 8;
export const N_MAN = 801; // 0 ~ 8초, 0.01초 간격

export const mod = (x: number, m: number): number => ((x % m) + m) % m;
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const sm = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 모터에 주는 전기 V(−1~1): 차이(목표 − 지금) 1° 이하는 0, 16° 이상은 가장 세다 */
export function voltage(err: number): number {
  const x = Math.abs(err) - DEAD;
  return x <= 0 ? 0 : Math.sign(err) * Math.min(1, x / FULL);
}

/** 자동의 목표 각도(c = 주기 안의 시각) */
export const targetAuto = (c: number): number => (c < 0.5 ? -40 : c < 4 ? 50 : -40);

/** 자동의 손의 힘(오른쪽 +): 7~8.6초 오른쪽, 10.2~11.8초 왼쪽으로 미는 부드러운 혹 */
export const handAuto = (c: number): number => 0.6 * (sm((c - 7) / 0.4) - sm((c - 8.6) / 0.2)) - 0.6 * (sm((c - 10.2) / 0.4) - sm((c - 11.8) / 0.2));

// ───────────── 지금 상태 ─────────────
export interface Sim {
  /** 지금 각도 */
  th: number;
  /** 각속도(°/초) */
  w: number;
  /** 모터에 주는 전기 */
  V: number;
  /** K = ∫V dt */
  K: number;
  /** 목표 각도 */
  H: number;
  /** 손의 힘 */
  h: number;
}
export const newSim = (): Sim => ({ th: -40, w: 0, V: 0, K: 0, H: -40, h: 0 });

// ───────────── 자동 표(14초, 0.01초 간격 1,400개) ─────────────
interface AutoTab {
  th: Float32Array;
  w: Float32Array;
  V: Float32Array;
  /** 1,401개: 마지막은 한 주기의 K 전체 */
  K: Float32Array;
  kTotal: number;
}
let autoTab: AutoTab | null = null;

/** θ = −40, θ′ = 0 으로 시작해 네 주기를 계산한다. 셋째 주기가 이미 처음과 끝이 같으므로 넷째 주기를 저장한다 */
export function buildAuto(): AutoTab {
  let th = -40;
  let w = 0;
  const tab: AutoTab = { th: new Float32Array(N_AUTO), w: new Float32Array(N_AUTO), V: new Float32Array(N_AUTO), K: new Float32Array(N_AUTO + 1), kTotal: 0 };
  for (let cyc = 0; cyc < 4; cyc++) {
    let k = 0;
    for (let i = 0; i < AUTO_STEPS; i++) {
      const c = i * DT;
      const h = handAuto(c);
      const V = voltage(targetAuto(c) - th);
      if (cyc === 3 && i % 5 === 0) {
        const j = i / 5;
        tab.th[j] = th;
        tab.w[j] = w;
        tab.V[j] = V;
        tab.K[j] = k;
      }
      k += V * DT;
      w += ((RATE * V + RATE * h - w) / TAU_M) * DT;
      th += w * DT;
    }
    if (cyc === 3) {
      tab.K[N_AUTO] = k;
      tab.kTotal = k;
    }
  }
  return tab;
}

/** 자동 표에서 시각 t 의 θ·θ′·V·K 를 찾는다(표 사이는 직선, 1399번 다음은 0번, K 는 한 주기마다 한 주기의 K 를 더한다) */
export function autoAt(t: number, o: Sim): Sim {
  if (autoTab === null) autoTab = buildAuto();
  const T = autoTab;
  const c = mod(t, PERIOD);
  const cyc = Math.floor(t / PERIOD);
  const u = c / REC;
  let j = Math.floor(u);
  if (j >= N_AUTO) j = N_AUTO - 1;
  const f = u - j;
  const k = (j + 1) % N_AUTO;
  o.th = T.th[j]! + f * (T.th[k]! - T.th[j]!);
  o.w = T.w[j]! + f * (T.w[k]! - T.w[j]!);
  o.V = T.V[j]! + f * (T.V[k]! - T.V[j]!);
  o.K = T.K[j]! + f * (T.K[j + 1]! - T.K[j]!) + cyc * T.kTotal;
  o.H = targetAuto(c);
  o.h = handAuto(c);
  return o;
}

// ───────────── 조작 표(8초, 0.01초 간격 801개). 값이 바뀔 때만 한 번 채운다 ─────────────
export class ManualTable {
  th = new Float32Array(N_MAN);
  w = new Float32Array(N_MAN);
  V = new Float32Array(N_MAN);
  K = new Float32Array(N_MAN);
  /** 표가 시작한 시각 */
  t0 = 0;
  H = 0;
  h = 0;

  /** t0 시각의 θ·θ′·K 를 시작값으로 목표 H, 손의 힘 h 로 8초를 dt = 0.002 로 계산해 같은 배열에 쓴다 */
  build(t0: number, th0: number, w0: number, K0: number, H: number, h: number): void {
    this.t0 = t0;
    this.H = H;
    this.h = h;
    let th = th0;
    let w = w0;
    let k = K0;
    const steps = Math.round(MAN_SECONDS / DT);
    for (let i = 0; i <= steps; i++) {
      const V = voltage(H - th);
      if (i % 5 === 0) {
        const j = i / 5;
        this.th[j] = th;
        this.w[j] = w;
        this.V[j] = V;
        this.K[j] = k;
      }
      k += V * DT;
      w += ((RATE * V + RATE * h - w) / TAU_M) * DT;
      th += w * DT;
    }
  }

  /** 시각 t 의 값. 8초 뒤에는 끝값을 쓰고 K 는 끝 K + 끝 V × 더 지난 시간 */
  at(t: number, o: Sim): Sim {
    const s = Math.max(0, t - this.t0);
    const last = N_MAN - 1;
    if (s >= MAN_SECONDS) {
      o.th = this.th[last]!;
      o.w = this.w[last]!;
      o.V = this.V[last]!;
      o.K = this.K[last]! + this.V[last]! * (s - MAN_SECONDS);
    } else {
      const u = s / REC;
      const j = Math.min(last - 1, Math.floor(u));
      const f = u - j;
      o.th = this.th[j]! + f * (this.th[j + 1]! - this.th[j]!);
      o.w = this.w[j]! + f * (this.w[j + 1]! - this.w[j]!);
      o.V = this.V[j]! + f * (this.V[j + 1]! - this.V[j]!);
      o.K = this.K[j]! + f * (this.K[j + 1]! - this.K[j]!);
    }
    o.H = this.H;
    o.h = this.h;
    return o;
  }
}

/** 모터가 팔에 내는 힘(가장 센 힘 = 1): 전기를 받아 내는 V − θ′/55 */
export const motorForce = (V: number, w: number): number => V - w / RATE;
