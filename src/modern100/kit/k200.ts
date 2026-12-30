// 200 깜짝 상자 — 식(three 없음). 설계표 docs/modern100-sheets/200.md
// 실물: 용수철 인형을 손으로 눌러 넣고 뚜껑을 닫으면 걸쇠가 뚜껑을 잡는다. 손잡이는 용수철을 감지 않는다.
// 손잡이 → 작은 톱니(10) → 큰 톱니(30, 3:1) → 큰 톱니에 붙은 돌기가 걸쇠 지레의 꼬리를 민다
// → 걸쇠 끝이 뚜껑 고리에서 빠진다 → 눌린 용수철이 펴지며 인형이 뚜껑을 밀고 나온다.
// 평면 좌표 (z, y): 상자 오른쪽 벽 안쪽에 놓인 기구. 각은 +x 쪽에서 (z, y) 평면에 잰다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const smooth = (s: number): number => {
  const k = clamp(s, 0, 1);
  return k * k * (3 - 2 * k);
};
const DEG = Math.PI / 180;

export const T = 12; // 자동 시연 한 바퀴(초)
export const CRANK_ROUND = 1080; // 손잡이 3바퀴 = 큰 톱니 1바퀴
export const RATIO = 3;

// ── 기구 자리(z, y) ──
export const C_GEAR = { z: -0.07, y: 0.56 }; // 큰 톱니(돌기) 축
export const C_CRANK = { z: -0.315, y: 0.766 }; // 손잡이(작은 톱니) 축. 두 축 사이 0.32
export const C_LEVER = { z: 0.19, y: 0.8 }; // 걸쇠 지레 축
export const TAIL = { z: -0.085, y: -0.24 }; // 지레 축 → 꼬리 굴림대
export const ROLL_R = 0.025;
export const CAM_R = 0.15;
export const CAM_LIFT = 0.05;
export const CAM_PEAK = 300; // 큰 톱니가 이만큼(도) 돌면 돌기 꼭대기가 굴림대에 온다
export const CAM_HALF = 45;
export const FINGER_TIP = { z: 0.12, y: 0.3 }; // 지레 축 → 걸쇠 끝(뚜껑 고리를 덮는 턱)

// ── 뚜껑과 고리 ──
export const HINGE = { z: -0.52, y: 1.195 };
export const PIN = { z: 0.285, y: 1.075 }; // 뚜껑이 닫혔을 때 고리 핀
export const PIN_R = 0.015;
export const LID_MAX = 105;

// ── 인형 ──
export const SPRING_Y0 = 0.235; // 용수철 아래 끝(바닥 원판 위)
export const L_CLOSED = 0.237; // 눌린 길이: 방울 끝이 닫힌 뚜껑 안쪽 별에 닿는다
export const L_OPEN = 1.2;
export const FIG_TOP = 0.695; // 목에서 모자 방울 꼭대기까지

/** 돌기 바퀴의 반지름(돌기 좌표의 각 ψ, 도). 돌기 가운데 = 360 − CAM_PEAK */
export function camRadius(psiDeg: number): number {
  let d = (psiDeg - CAM_PEAK) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  if (Math.abs(d) >= CAM_HALF) return CAM_R;
  const c = Math.cos((d / CAM_HALF) * (Math.PI / 2));
  return CAM_R + CAM_LIFT * c * c;
}

/** 지레가 θ(rad) 돌았을 때 굴림대 가운데 */
export function rollerAt(th: number): { z: number; y: number } {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return { z: C_LEVER.z + TAIL.z * c - TAIL.y * s, y: C_LEVER.y + TAIL.z * s + TAIL.y * c };
}

const CAM_N = 180;

/** 손잡이 각(도)에서 돌기가 밀어낸 지레 각(rad): 굴림대가 돌기에 박히지 않는 가장 작은 각 */
export function camTheta(crankDeg: number): number {
  const gam = crankDeg / RATIO; // 큰 톱니가 돈 각(손잡이와 반대쪽)
  const rot = -gam * DEG;
  const free = (th: number): boolean => {
    const f = rollerAt(th);
    // 굴림대 가운데가 돌기 속에 들어간 때도 막힌 것이다(둘레 점과의 거리만 보면 꼭대기에서 놓친다)
    const fz = f.z - C_GEAR.z;
    const fy = f.y - C_GEAR.y;
    if (Math.hypot(fz, fy) < camRadius((((Math.atan2(fy, fz) - rot) / DEG) % 360 + 360) % 360)) return false;
    for (let i = 0; i < CAM_N; i++) {
      const psi = (i / CAM_N) * 360;
      const r = camRadius(psi);
      const a = psi * DEG + rot;
      const dz = C_GEAR.z + r * Math.cos(a) - f.z;
      const dy = C_GEAR.y + r * Math.sin(a) - f.y;
      if (dz * dz + dy * dy < (ROLL_R - 0.0002) * (ROLL_R - 0.0002)) return false;
    }
    return true;
  };
  if (free(0)) return 0;
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (free(m)) hi = m;
    else lo = m;
  }
  return hi;
}

/** 걸쇠 끝의 z */
export function fingerZ(th: number): number {
  return C_LEVER.z + FINGER_TIP.z * Math.cos(th) - FINGER_TIP.y * Math.sin(th);
}

/** 걸쇠 끝이 고리 핀에서 완전히 빠지는 지레 각 */
export const TH_RELEASE = (() => {
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (fingerZ(m) <= PIN.z - PIN_R - 0.002) hi = m;
    else lo = m;
  }
  return hi;
})();

/** 걸쇠가 빠지는 손잡이 각(한 바퀴 안에서) */
export const CRANK_REL = (() => {
  for (let c = 0; c <= CRANK_ROUND; c += 3) if (camTheta(c) >= TH_RELEASE) return c;
  return CRANK_ROUND;
})();

/** 뚜껑 각(도)일 때 고리 핀의 자리 */
export function pinAt(lidDeg: number): { z: number; y: number } {
  const a = lidDeg * DEG;
  const dz = PIN.z - HINGE.z;
  const dy = PIN.y - HINGE.y;
  return { z: HINGE.z + dz * Math.cos(a) - dy * Math.sin(a), y: HINGE.y + dz * Math.sin(a) + dy * Math.cos(a) };
}

/** 닫히는 핀이 걸쇠 끝의 비탈을 밀어내는 각(핀이 턱 아래로 다 내려가면 0 → 딸깍 되돌아감) */
export function pinTheta(lidDeg: number): number {
  const p = pinAt(lidDeg);
  if (p.y < PIN.y + 0.002 || p.y > 1.128) return 0;
  const need = p.z - PIN_R - 0.002;
  if (fingerZ(0) <= need) return 0;
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2;
    if (fingerZ(m) <= need) hi = m;
    else lo = m;
  }
  return hi;
}

/** 인형(용수철 길이 L)에 뚜껑이 닿지 않으려면 열려야 하는 최소 각(도) */
export function lidNeed(L: number): number {
  const neck = SPRING_Y0 + L;
  const pts: [number, number, number][] = [
    [0, neck + 0.65, 0.045],
    [-0.13, neck + 0.39, 0.012],
    [0, neck + 0.245, 0.18],
    [-0.144, neck + 0.28, 0.06], // 뒷머리 가운데
    [-0.163, neck + 0.3, 0.055], // 뒷머리 옆(인형이 비스듬히 서 있어 더 뒤로 간다)
    [-0.2, neck + 0.052, 0.035]
  ];
  let a = 0;
  for (const [z, y, r] of pts) {
    const dz = z - HINGE.z;
    const dy = y - HINGE.y;
    const d = Math.hypot(dz, dy);
    const v = Math.atan2(dy, dz) + Math.asin(Math.min(1, (0.026 + r) / d)); // 0.026 = 안쪽 별의 면까지
    a = Math.max(a, v / DEG);
  }
  return Math.min(LID_MAX, a);
}

/** 걸쇠가 풀린 뒤 u초의 용수철 길이 */
export function popL(u: number): number {
  if (u <= 0) return L_CLOSED;
  if (u > 2.2) return L_OPEN;
  const fade = 1 - smooth((u - 1.6) / 0.6);
  return L_OPEN - (L_OPEN - L_CLOSED) * Math.exp(-4.6 * u) * Math.cos(10 * u) * fade;
}

/** 걸쇠가 풀린 뒤 u초의 뚜껑 각: 튕겨 올라가 멈춤 턱에 닿고 살짝 되튄다 */
export function popLid(u: number): number {
  if (u <= 0) return 0;
  if (u < 0.34) return Math.max(LID_MAX * Math.pow(u / 0.34, 1.7), lidNeed(popL(u)));
  const b = u - 0.34;
  const bounce = b < 0.6 ? 9 * Math.abs(Math.sin((b / 0.3) * Math.PI)) * (1 - b / 0.6) : 0;
  return Math.max(LID_MAX - bounce, lidNeed(popL(u)));
}

export type Phase200 = '기다림' | '손잡이 돌리기' | '튀어나옴' | '나와 있음' | '눌러 넣기' | '뚜껑 닫기';

export interface Pose200 {
  crank: number; // 손잡이 각(도)
  L: number; // 용수철 길이
  lid: number; // 뚜껑 각(도, 0 = 닫힘)
  th: number; // 걸쇠 지레 각(rad)
  turning: boolean; // 손이 손잡이를 돌리는 중
  pressFig: boolean; // 손이 인형을 눌러 넣는 중
  pressLid: boolean; // 손이 뚜껑을 닫는 중
  popU: number; // 풀린 뒤 시간(풀리지 않았으면 -1)
  phase: Phase200;
}

export const T_TURN0 = 0.8;
export const T_TURN1 = 6.8;
export const T_PUSH0 = 9.0;
export const T_PUSH1 = 10.2;
export const T_LID1 = 11.2;

/** 자동 시연의 손잡이 각: 처음과 끝만 부드럽게, 나머지는 고른 빠르기 */
export function autoCrank(p: number): number {
  const D = T_TURN1 - T_TURN0;
  const e = 0.5; // 빨라지고 느려지는 시간
  const v = CRANK_ROUND / (D - e);
  const t = clamp(p - T_TURN0, 0, D);
  if (t < e) return (v * t * t) / (2 * e);
  if (t > D - e) return CRANK_ROUND - (v * (D - t) * (D - t)) / (2 * e);
  return v * (t - e / 2);
}

export const T_REL = (() => {
  let lo = T_TURN0;
  let hi = T_TURN1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (autoCrank(m) >= CRANK_REL) hi = m;
    else lo = m;
  }
  return hi;
})();

/** 눌러 넣기(k 0~1) */
export const pushL = (k: number): number => L_OPEN + (L_CLOSED - L_OPEN) * smooth(k);
/** 뚜껑 닫기(k 0~1) */
export const closeLid = (k: number): number => LID_MAX * (1 - smooth(k));

export function leverOf(crank: number, lid: number): number {
  return Math.max(camTheta(crank), pinTheta(lid));
}

/** 자동 시연 t초 → 자세 */
export function state200(t: number): Pose200 {
  const p = ((t % T) + T) % T;
  const crank = autoCrank(p);
  const o: Pose200 = { crank, L: L_CLOSED, lid: 0, th: 0, turning: false, pressFig: false, pressLid: false, popU: -1, phase: '기다림' };
  if (p >= T_TURN0 && p < T_REL) o.phase = '손잡이 돌리기';
  else if (p >= T_REL && p < T_PUSH0) {
    o.popU = p - T_REL;
    o.L = popL(o.popU);
    o.lid = popLid(o.popU);
    o.phase = o.popU < 0.8 ? '튀어나옴' : '나와 있음';
  } else if (p >= T_PUSH0 && p < T_PUSH1) {
    o.L = pushL((p - T_PUSH0) / (T_PUSH1 - T_PUSH0));
    o.lid = LID_MAX;
    o.pressFig = true;
    o.phase = '눌러 넣기';
  } else if (p >= T_PUSH1 && p < T_LID1) {
    o.lid = closeLid((p - T_PUSH1) / (T_LID1 - T_PUSH1));
    o.pressLid = true;
    o.phase = '뚜껑 닫기';
  }
  o.turning = p > T_TURN0 && p < T_TURN1;
  o.th = leverOf(o.crank, o.lid);
  return o;
}
