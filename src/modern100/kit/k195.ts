// 195 자전거 벨 — 식(three 없음). 설계표 docs/modern100-sheets/195.md 「업그레이드 결과」
// 엄지 손잡이(부채꼴 기어)가 작은 기어 두 단을 거쳐 추를 단 팔을 빠르게 돌리고, 추가 돔 안쪽 돌기를 잇달아 친다.
// 각은 위에서 본 (x, z) 평면의 ψ: x = r cos ψ, z = r sin ψ (도). 벨 가운데 축이 원점.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const RAD = Math.PI / 180;

// ───────────── 시간표(한 사이클 10초, 시각만의 식) ─────────────
export const T = 10;
export const P1 = 0.5; //          누름 1 시작
export const P2 = 5; //            누름 2 시작
export const PUSH_T = 1; //        끝까지 미는 시간
export const HOLD_T = 0.3; //      누른 채 있는 시간
export const RETURN_T = 0.8; //    용수철이 되돌리는 시간
export const RING_T = 1.5; //      손을 뗀 뒤 울리는 시간
export const LEVER_MAX = 35; //    손잡이 최대 각(도)

// ───────────── 기어(모듈·잇수). 부채꼴 → 작은 기어 1 = 큰 기어 → 작은 기어 2(추 팔) ─────────────
export const M1 = 0.02;
export const Z_SEC = 36; //  부채꼴이 온바퀴라면 36이
export const Z_P1 = 10;
export const M2 = 0.016;
export const Z_BIG = 24;
export const Z_P2 = 10;
export const RP_SEC = (M1 * Z_SEC) / 2; // .36
export const RP_P1 = (M1 * Z_P1) / 2; //   .10
export const RP_BIG = (M2 * Z_BIG) / 2; // .192
export const RP_P2 = (M2 * Z_P2) / 2; //   .08
export const G1 = Z_SEC / Z_P1; // 3.6
export const G2 = Z_BIG / Z_P2; // 2.4
/** 손잡이 1° 에 추 팔이 도는 각 */
export const GAIN = G1 * G2; // 8.64

// 축 자리: 가운데(0, 0), 중간 축 I, 손잡이 축 L
export const DIR_I = 120; //  가운데에서 본 중간 축
export const DIR_L = 5.5; //  중간 축에서 본 손잡이 축
export const IX = (RP_BIG + RP_P2) * Math.cos(DIR_I * RAD);
export const IZ = (RP_BIG + RP_P2) * Math.sin(DIR_I * RAD);
export const LX = IX + (RP_SEC + RP_P1) * Math.cos(DIR_L * RAD);
export const LZ = IZ + (RP_SEC + RP_P1) * Math.sin(DIR_L * RAD);
/** 손잡이 팔이 뻗은 쪽(놓았을 때). 누르면 이 각이 줄어든다(엄지로 앞으로 민다) */
export const ARM_DIR = 30;

// ───────────── 추와 돔 안쪽 돌기 ─────────────
export const PIN_R = 0.4; //      추를 꿴 핀의 자리
export const SLACK = 0.025; //    추 구멍과 핀의 헐거운 틈(반지름)
export const BOB_R = 0.085; //    추(고리) 바깥 반지름
export const STUD_R = 0.03; //    돌기 끝 둥글기
export const STUD_C = 0.5; //     돌기 끝 둥근 부분의 가운데
export const STUDS = [225, 315] as const; // 돌기 자리(뒤쪽 두 곳)
export const CARRIER0 = 15; //    놓았을 때 추 1 의 자리(추 2 는 +180°)

const norm180 = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180;
const smooth = (u: number): number => {
  const c = clamp(u, 0, 1);
  return c * c * (3 - 2 * c);
};

const local = (t: number): { p: number; t0: number } => {
  const p = ((t % T) + T) % T;
  return p >= P2 ? { p, t0: P2 } : { p, t0: P1 };
};

/** 누름(0~1) */
export function pressOf(t: number): number {
  const { p, t0 } = local(t);
  const d = p - t0;
  if (d <= 0) return 0;
  if (d < PUSH_T) return smooth(d / PUSH_T);
  if (d < PUSH_T + HOLD_T) return 1;
  return 1 - smooth((d - PUSH_T - HOLD_T) / RETURN_T);
}

/** 추가 바깥으로 벌어진 정도(0~1): 빨리 돌 때만 벌어진다. 닫힌 식 */
export function flingOf(t: number): number {
  const { p, t0 } = local(t);
  const d = p - t0;
  const bump = (u: number): number => (u <= 0 || u >= 1 ? 0 : Math.min(1, 6 * u * (1 - u)));
  return Math.max(bump(d / PUSH_T), bump((d - PUSH_T - HOLD_T) / RETURN_T));
}

/** 엄지가 밀고 있는 동안(미는 힘 화살표) */
export function pushing(t: number): boolean {
  const { p, t0 } = local(t);
  const d = p - t0;
  return d > 0 && d < PUSH_T + HOLD_T;
}

/** 손잡이 각(도) */
export const leverDeg = (press: number): number => LEVER_MAX * press;
/** 중간 기어가 돈 각(도, 손잡이와 반대쪽) */
export const idlerDeg = (press: number): number => G1 * leverDeg(press);
/** 추를 단 팔이 돈 각(도, 손잡이와 같은 쪽) */
export const carrierDeg = (press: number): number => GAIN * leverDeg(press);

/** 추 k(0·1)의 자리 ψ(도) */
export const bobDir = (press: number, k: number): number => CARRIER0 + 180 * k - carrierDeg(press);

/** 추 k 에서 가장 가까운 돌기까지의 각(도, 부호 있음: 추 − 돌기) */
export function studGap(press: number, k: number): number {
  const a = bobDir(press, k);
  let best = 999;
  for (const s of STUDS) {
    const d = norm180(a - s);
    if (Math.abs(d) < Math.abs(best)) best = d;
  }
  return best;
}

/** 추 가운데의 반지름: 벌어지면 PIN_R + SLACK, 돌기에 닿으면 겉이 맞닿는 만큼 안으로 밀린다 */
export function bobRadius(press: number, k: number, fling: number): number {
  const free = PIN_R + SLACK * fling;
  const d = studGap(press, k) * RAD;
  const c = BOB_R + STUD_R;
  const h = c * c - (STUD_C * Math.sin(d)) ** 2;
  if (h <= 0 || Math.cos(d) <= 0) return free;
  return Math.min(free, STUD_C * Math.cos(d) - Math.sqrt(h));
}

/** 벌어진 추가 돌기에 닿기 시작하는 각(도) */
export const CONTACT_DEG = (() => {
  const r = PIN_R + SLACK;
  const c = BOB_R + STUD_R;
  return Math.acos((r * r + STUD_C * STUD_C - c * c) / (2 * r * STUD_C)) / RAD;
})();

/** 돌기 s 의 「방금 맞음」 밝기(0~1). dir: 추 팔이 도는 쪽(+1 누름, −1 되돌아옴, 0 멈춤) */
export function hitGlow(press: number, s: number, dir: number): number {
  let g = 0;
  for (let k = 0; k < 2; k++) {
    const d = norm180(bobDir(press, k) - STUDS[s]!); // 누를 때 ψ 가 줄어드므로 지나간 뒤 d < 0
    if (Math.abs(d) <= CONTACT_DEG) g = 1;
    else if (dir !== 0) {
      const past = -d * dir - CONTACT_DEG;
      if (past > 0 && past < 30) g = Math.max(g, 1 - past / 30);
    }
  }
  return g;
}

/** 단계 이름 */
export function phaseOf(t: number): '누르는 중' | '울리는 중' | '기다림' {
  if (pushing(t)) return '누르는 중';
  const { p, t0 } = local(t);
  const d = p - t0 - PUSH_T - HOLD_T;
  return d >= 0 && d < RING_T ? '울리는 중' : '기다림';
}

export interface Pose195 {
  press: number;
  leverDeg: number;
  carrierDeg: number;
  phase: '누르는 중' | '울리는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state195(t: number): Pose195 {
  const p = pressOf(t);
  return { press: p, leverDeg: leverDeg(p), carrierDeg: carrierDeg(p), phase: phaseOf(t) };
}
