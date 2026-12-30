// 197 줄 당기는 팽이 발사기 — 식(three 없음). 설계표 docs/modern100-sheets/197.md
// 톱니 줄(래크) → 작은 기어(세로 축) → 기어 아래 갈고리가 팽이를 돌림 → 줄이 빠지면 팽이가 갈고리를 앞질러 벗어나 떨어짐
// → 팽이판에서 관성으로 돌다 쓰러짐 → 줄을 다시 끼우고 발사기를 내려 걸어 올림.
// 좌표: 팽이 뾰족한 끝(tip)의 위치를 팽이판 가운데 바닥에서 잰다. 각은 위에서 본 반시계(rad).

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const smooth = (s: number): number => {
  const k = clamp(s, 0, 1);
  return k * k * (3 - 2 * k);
};

// ── 기어와 줄 ──
export const MOD = 0.016; // 모듈
export const TEETH = 12; // 작은 기어 잇수
export const RP = (MOD * TEETH) / 2; // 피치원 반지름 0.096
export const PITCH = Math.PI * MOD; // 줄 이 간격
export const RACK_N = 22; // 줄 이빨 수
export const X_REL = (RACK_N - 1) * PITCH + 0.09; // 마지막 이빨이 기어 바깥원을 완전히 벗어나는 당김 거리
export const X_END = X_REL + 0.3; // 손이 멈추는 거리(줄 꼬리가 발사기를 막 벗어난다)

// ── 시간표(초) ──
export const T = 12;
export const T_PULL = 1.0;
export const TA = 1.1; // 점점 빠르게 당기는 시간
export const T_REL = T_PULL + TA; // 2.1
const ACC = (2 * X_REL) / (TA * TA);
export const V_REL = ACC * TA;
export const W_REL = V_REL / RP; // 줄이 빠지는 순간 각속도(rad/s)
const TD = (2 * (X_END - X_REL)) / V_REL; // 손이 멈추기까지
export const COAST = 4 * Math.PI; // 줄이 빠진 뒤 기어가 더 도는 각(두 바퀴)
const TB = (2 * COAST) / W_REL;
export const T_FREE_FALL = 0.24; // 갈고리를 앞지른 뒤 떨어지기 시작
export const TF = 0.38; // 떨어지는 시간(느리게)
export const DROP = 0.45; // 갈고리 아래 팽이판까지
export const T_LAND = T_REL + T_FREE_FALL + TF; // 2.72
export const D_SPIN = 5.4; // 팽이판에서 도는 시간
export const T_STOP = T_LAND + D_SPIN; // 8.12
export const T_LOAD0 = 8.2;
export const T_LOAD1 = 9.5;
export const T_OVER = 10.0; // 발사기가 쓰러진 팽이 위로 기울여 감
export const T_DOWN = 10.45; // 내려앉음
export const T_HOOK = 10.7; // 줄을 살짝 당겨 갈고리를 턱 아래로
export const T_UP = 11.7; // 들어 올림 끝

export const DOCK = 0.5; // 걸기 전 기어가 뒤로 물러난 각(턱을 비켜 가는 각)
export const X_DOCK = -DOCK * RP;

export type Phase = '당기는 중' | '발사' | '빙빙' | '줄 끼우는 중' | '다시 거는 중' | '기다림';

export interface Pose197 {
  x: number; // 줄 당김 거리
  pinion: number; // 작은 기어·갈고리 각
  lx: number; // 발사기 기준점(걸렸을 때 팽이 끝) 위치
  ly: number;
  lz: number;
  lTilt: number;
  tx: number; // 팽이 끝 위치
  ty: number;
  tz: number;
  tilt: number; // 팽이 기운 각
  azim: number; // 기운 방향(0 = 앞 +z)
  spin: number; // 팽이 각
  w: number; // 팽이 빠르기(rad/s)
  hooked: boolean;
  phase: Phase;
}

export const poseInit = (): Pose197 => ({ x: 0, pinion: 0, lx: 0, ly: DROP, lz: 0, lTilt: 0, tx: 0, ty: DROP, tz: 0, tilt: 0, azim: 0, spin: 0, w: 0, hooked: true, phase: '기다림' });

/** 당기는 시간 τ(초, 당기기 시작부터) → 거리 */
export function pullX(tau: number): number {
  if (tau <= 0) return 0;
  if (tau < TA) return 0.5 * ACC * tau * tau;
  const d = Math.min(tau - TA, TD);
  return X_REL + V_REL * d - (V_REL * d * d) / (2 * TD);
}

/** 거리 x 까지 당기는 데 걸린 시간(x ≤ X_REL) */
export const pullTime = (x: number): number => Math.sqrt((2 * clamp(x, 0, X_REL)) / ACC);

/**
 * 팽이판 위에서 스스로 도는 팽이(τ = 내려앉은 뒤 시간). theta0 = 내려앉을 때 팽이 각.
 * 빠르기가 W_REL 에서 0 까지 줄고, 마지막 각이 한 바퀴의 정수배가 되어 발사기가 다시 걸 수 있다.
 * 마지막에는 앞(+z)으로 tiltRest 만큼 기울어 눕는다.
 */
export function freeTop(o: Pose197, tau: number, theta0: number, tiltRest: number): void {
  const u = clamp(tau / D_SPIN, 0, 1);
  const TAU = Math.PI * 2;
  const near = (W_REL * D_SPIN) / 3;
  const base = (((-theta0) % TAU) + TAU) % TAU;
  const total = base + TAU * Math.round((near - base) / TAU);
  const n = (W_REL * D_SPIN) / total - 1;
  o.spin = theta0 + total * (1 - Math.pow(1 - u, n + 1));
  o.w = u >= 1 ? 0 : W_REL * Math.pow(1 - u, n);
  const wob = 0.06 * smooth(u / 0.5);
  o.tilt = wob + (tiltRest - wob) * Math.pow(smooth((u - 0.68) / 0.32), 1.6);
  o.azim = -TAU * 3 * (1 - u) * (1 - u);
  const r = 0.11 * Math.sin(Math.PI * clamp(u / 0.9, 0, 1));
  const a = TAU * 1.5 * u;
  o.tx = r * Math.cos(a);
  o.tz = r * Math.sin(a) * 0.7;
  o.ty = 0;
}

/** 쓰러진 팽이에 발사기를 다시 걸어 올리기. s = T_LOAD1 부터 잰 시간. x(줄)는 X_DOCK 에서 시작한다 */
export function dockPose(o: Pose197, s: number, tiltRest: number): void {
  const t = T_LOAD1 + s;
  const ay = Math.cos(tiltRest);
  const az = Math.sin(tiltRest);
  o.x = X_DOCK;
  o.pinion = X_DOCK / RP + COAST;
  o.tx = 0;
  o.ty = 0;
  o.tz = 0;
  o.tilt = tiltRest;
  o.azim = 0;
  o.spin = 0;
  o.w = 0;
  o.hooked = false;
  o.phase = '다시 거는 중';
  if (t < T_OVER) {
    const k = smooth((t - T_LOAD1) / (T_OVER - T_LOAD1));
    o.lx = 0;
    o.ly = DROP + (ay * DROP - DROP) * k;
    o.lz = az * DROP * k;
    o.lTilt = tiltRest * k;
  } else if (t < T_DOWN) {
    const d = DROP * (1 - smooth((t - T_OVER) / (T_DOWN - T_OVER)));
    o.lx = 0;
    o.ly = ay * d;
    o.lz = az * d;
    o.lTilt = tiltRest;
  } else if (t < T_HOOK) {
    o.x = X_DOCK * (1 - smooth((t - T_DOWN) / (T_HOOK - T_DOWN)));
    o.pinion = o.x / RP + COAST;
    o.lx = 0;
    o.ly = 0;
    o.lz = 0;
    o.lTilt = tiltRest;
  } else {
    const k = smooth((t - T_HOOK) / (T_UP - T_HOOK));
    o.x = 0;
    o.pinion = COAST;
    o.hooked = true;
    o.lx = 0;
    o.ly = DROP * k;
    o.lz = 0;
    o.lTilt = tiltRest * (1 - k);
    o.ty = o.ly;
    o.tilt = o.lTilt;
  }
}

/** 자동 시연: t초 → 자세 */
export function pose197(o: Pose197, t: number, tiltRest: number): void {
  const p = ((t % T) + T) % T;
  const thetaRel = X_REL / RP;
  o.lx = 0;
  o.ly = DROP;
  o.lz = 0;
  o.lTilt = 0;
  o.tx = 0;
  o.ty = DROP;
  o.tz = 0;
  o.tilt = 0;
  o.azim = 0;
  o.hooked = true;

  // 줄
  if (p < T_PULL) o.x = 0;
  else if (p < T_LOAD0) o.x = pullX(p - T_PULL);
  else o.x = X_END + (X_DOCK - X_END) * smooth((p - T_LOAD0) / (T_LOAD1 - T_LOAD0));

  // 작은 기어
  if (p < T_REL) o.pinion = o.x / RP;
  else if (p < T_LOAD0) {
    const d = Math.min(p - T_REL, TB);
    o.pinion = thetaRel + W_REL * d - (W_REL * d * d) / (2 * TB);
  } else o.pinion = Math.min(o.x, X_REL) / RP + COAST; // 줄을 끼우면 기어가 거꾸로 돈다

  if (p < T_REL) {
    o.spin = o.pinion;
    o.w = p < T_PULL ? 0 : (ACC * (p - T_PULL)) / RP;
    o.phase = p < T_PULL ? '기다림' : '당기는 중';
  } else if (p < T_LAND) {
    const tau = p - T_REL;
    o.spin = thetaRel + W_REL * tau;
    o.w = W_REL;
    o.hooked = tau < T_FREE_FALL;
    const s = clamp((tau - T_FREE_FALL) / TF, 0, 1);
    o.ty = DROP * (1 - s * s);
    o.phase = '발사';
  } else if (p < T_LOAD1) {
    o.hooked = false;
    freeTop(o, p - T_LAND, thetaRel + W_REL * (T_LAND - T_REL), tiltRest);
    o.phase = p < T_LOAD0 ? (p < T_STOP ? '빙빙' : '기다림') : '줄 끼우는 중';
  } else if (p < T_UP) {
    dockPose(o, p - T_LOAD1, tiltRest);
  } else {
    o.x = 0;
    o.pinion = 0;
    o.spin = 0;
    o.w = 0;
    o.phase = '기다림';
  }
}
