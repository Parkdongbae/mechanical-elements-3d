// 136 공구 자동 바꿈 장치 — 식(three 없음). 설계표 docs/modern100-sheets/136.md
// T = 24 초. 앞 12 초 = 바꾸기 1(파랑 T1 → 주황 T2), 뒤 12 초 = 바꾸기 2(주황 → 파랑). c = 한 바꾸기 안의 시각(0~12).
// 각은 three 의 rotation.y 와 같은 쪽(위에서 보아 반시계가 +). 팔 각 θ·창고 각 φ 는 도, 주축 각 σ 는 라디안(위에서 보아 시계가 +).
export const DEG = Math.PI / 180;
export const PERIOD = 24;
export const HALF = 12;

export const ARM_R = 0.75; // 팔 축 → 집게 가운데
export const ARM_Y = 1.94; // 팔 묶음 원점 높이(Y = 0 일 때)
export const SPX = 0.75; // 주축 축 x
export const MAG_X = -1.35; // 창고 가운데 x
export const POCKET_R = 0.6;
export const TOOL_Y = 2.0; // 꽂혔을 때 공구 원점(테 윗면) 높이
export const DROP = 0.36; // 팔이 내려가는 양
export const W0 = (2 * Math.PI * 4) / 2.1; // 주축이 4 바퀴 도는 빠르기

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(u) = u²(3 − 2u), u 는 0~1 로 자름 */
export function S(x: number): number {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
}
/** S 의 기울기(u 에 대해) */
function dS(x: number): number {
  if (x <= 0 || x >= 1) return 0;
  return 6 * x * (1 - x);
}

export const wrapT = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;

export interface Pose {
  /** 0 = 바꾸기 1, 1 = 바꾸기 2 */
  k: number;
  c: number;
  /** 팔 각(도) */
  theta: number;
  /** 팔 각 빠르기(도/초) */
  dTheta: number;
  /** 팔 높이(0 또는 음수) */
  Y: number;
  dY: number;
  /** 실린더 0~1 */
  p: number;
  dp: number;
  /** 당김 막대가 내려간 양 */
  db: number;
  /** 손가락 벌림 */
  o: number;
  /** 주축 각(라디안, 위에서 보아 시계) */
  sigma: number;
  /** 주축 빠르기(라디안/초) */
  dSigma: number;
  /** 창고 각(도) */
  phi: number;
  dPhi: number;
  /** 캠 상자 모터 표시 각(라디안) */
  mu: number;
}

export function thetaOf(k: number, c: number): number {
  return 60 - 180 * k - 60 * S((c - 2) / 1.2) - 180 * S((c - 5) / 1.6) + 60 * S((c - 8.4) / 1.2);
}
function dThetaOf(c: number): number {
  return (-60 * dS((c - 2) / 1.2)) / 1.2 - (180 * dS((c - 5) / 1.6)) / 1.6 + (60 * dS((c - 8.4) / 1.2)) / 1.2;
}
export const yOf = (c: number): number => -DROP * S(c - 4) + DROP * S((c - 6.6) / 1);
export const pOf = (c: number): number => S((c - 3.2) / 0.6) - S((c - 7.6) / 0.6);
export const dbOf = (p: number): number => Math.max(0, 0.07 * p - 0.04);
export const oOf = (db: number): number => 0.016 * S((db - 0.02) / 0.01);
export function sigmaOf(c: number): number {
  if (c < 2) return W0 * (1.1 + c - (c * c) / 4);
  if (c >= 9.8) return (W0 * (c - 9.8) * (c - 9.8)) / 4.4;
  return 0;
}
export function dSigmaOf(c: number): number {
  if (c < 2) return W0 * (1 - c / 2);
  if (c >= 9.8) return (W0 * 2 * (c - 9.8)) / 4.4;
  return 0;
}
export function phiOf(k: number, c: number): number {
  return k === 0 ? 60 * S((c - 0.3) / 1.5) : 60 - 60 * S((c - 9.8) / 1.8);
}

export function poseAt(tIn: number): Pose {
  const t = wrapT(tIn);
  const k = t >= HALF ? 1 : 0;
  const c = t - HALF * k;
  const p = pOf(c);
  const db = dbOf(p);
  const dp = dS((c - 3.2) / 0.6) / 0.6 - dS((c - 7.6) / 0.6) / 0.6;
  const dPhi = k === 0 ? (60 * dS((c - 0.3) / 1.5)) / 1.5 : (-60 * dS((c - 9.8) / 1.8)) / 1.8;
  return {
    k,
    c,
    theta: thetaOf(k, c),
    dTheta: dThetaOf(c),
    Y: yOf(c),
    dY: -DROP * dS(c - 4) + DROP * dS(c - 6.6),
    p,
    dp,
    db,
    o: oOf(db),
    sigma: sigmaOf(c),
    dSigma: dSigmaOf(c),
    phi: phiOf(k, c),
    dPhi,
    mu: 2 * Math.PI * 6 * clamp((c - 2) / 7.6, 0, 1)
  };
}

// ───────────── 공구가 붙은 곳 ─────────────
/** 공구 번호: 0 = 파랑 T1, 1 = 주황 T2, 2~6 = 회색(꽂이 0~4) */
export type Holder = 'spindle' | 'arm1' | 'arm2' | 'pocket';
export interface ToolPlace {
  holder: Holder;
  /** pocket 일 때 꽂이 번호(0~5) */
  pocket: number;
  /** 붙은 곳에 대한 돌림(도). 세계 돌림 = 붙은 곳의 각 + 이것 */
  yaw: number;
}

/**
 * T1·T2 가 어디에 붙었나. 4 초 전 / 7.6 초 뒤에는 주축·꽂이 5, 그 사이에는 팔 끝(A1 = 처음 주축 쪽 끝).
 * yaw 는 옮겨 붙는 순간 세계 돌림이 이어지게 정했다(주축 σ 는 바꾸는 동안 2π 의 배수, 팔은 0°·−180°·−360°, 창고는 60°).
 */
export function placeOf(tool: 0 | 1, k: number, c: number): ToolPlace {
  // inSpindle: 이 바꾸기를 시작할 때 주축에 있던 공구
  const startSpindle = k === 0 ? 0 : 1;
  const isStartSpindle = tool === startSpindle;
  if (c < 4) {
    if (isStartSpindle) return { holder: 'spindle', pocket: 0, yaw: tool === 0 ? 0 : 180 };
    return { holder: 'pocket', pocket: 5, yaw: tool === 0 ? 120 : 300 };
  }
  if (c < 7.6) {
    // k = 0: A1 이 주축(T1), A2 가 꽂이(T2). k = 1: A2 가 주축(T2), A1 이 꽂이(T1)
    const holder: Holder = tool === 0 ? 'arm1' : 'arm2';
    return { holder, pocket: 0, yaw: 0 };
  }
  if (isStartSpindle) return { holder: 'pocket', pocket: 5, yaw: tool === 0 ? 120 : 300 };
  return { holder: 'spindle', pocket: 0, yaw: tool === 0 ? 0 : 180 };
}

/** 창고 로컬 꽂이 j 의 각(도) */
export const pocketAngle = (j: number): number => 60 * j;

/** 세계 좌표(xz)와 세계 돌림(도). sigmaOn = false 면 주축 σ 를 0 으로(자른 그림 단계) */
export function toolWorld(tool: 0 | 1, pose: Pose, sigmaOn: boolean): { x: number; y: number; z: number; yaw: number } {
  const pl = placeOf(tool, pose.k, pose.c);
  if (pl.holder === 'spindle') {
    const s = sigmaOn ? pose.sigma : 0;
    return { x: SPX, y: TOOL_Y, z: 0, yaw: pl.yaw - s / DEG };
  }
  if (pl.holder === 'pocket') {
    const a = (pocketAngle(pl.pocket) + pose.phi) * DEG;
    return { x: MAG_X + POCKET_R * Math.cos(a), y: TOOL_Y, z: -POCKET_R * Math.sin(a), yaw: pose.phi + pl.yaw };
  }
  const lx = pl.holder === 'arm1' ? ARM_R : -ARM_R;
  const th = pose.theta * DEG;
  return { x: lx * Math.cos(th), y: TOOL_Y + pose.Y, z: -lx * Math.sin(th), yaw: pose.theta + pl.yaw };
}

/** 지금 하는 일(notes 의 「지금」) */
export function phaseText(k: number, c: number): string {
  if (c < 2) {
    if (k === 0 && c >= 0.3 && c < 1.8) return '창고가 다음 공구를 가져옴(주축은 돎)';
    return '주축이 돎(깎는 일은 뺐어요)';
  }
  if (c < 3.2) return '팔이 돌아 두 공구를 잡음';
  if (c < 4) return '주축이 공구를 놓음';
  if (c < 5) return '팔이 내려가 공구를 뺌';
  if (c < 6.6) return '팔이 반 바퀴 돎';
  if (c < 7.6) return '팔이 올라가 공구를 끼움';
  if (c < 8.4) return '주축이 공구를 물음';
  if (c < 9.8) return '팔이 처음 자리로';
  if (k === 1 && c >= 9.8 && c < 11.6) return '창고가 처음 자리로 돎(주축은 돎)';
  return '주축이 돎(깎는 일은 뺐어요)';
}

/** 손가락 기울기: 윗끝(r .036, 막대 몸 밑) 둘레로 돌려 갈고리가 o 만큼 바깥으로 */
export const FINGER_PIVOT_R = 0.036;
export const FINGER_ARM = 0.052;
export const fingerTilt = (o: number): number => Math.atan2(o, FINGER_ARM);

// 소리 나는 순간(c)
export const T_RELEASE = 3.8;
export const T_CLAMP = 8.2;

// ───────────── 조작(검증에서 더함) ─────────────
/** 「순서」 막대 0~100% ↔ 한 바꾸기 안의 시각 c(2 = 팔이 처음 자리, 9.6 = 팔이 처음 자리로 돌아옴). 이 사이에는 주축이 멈춰 있고 창고 각은 60° 그대로다 */
export const SEQ_C0 = 2;
export const SEQ_C1 = 9.6;
export const cOfSeq = (v: number): number => SEQ_C0 + ((SEQ_C1 - SEQ_C0) * clamp(v, 0, 100)) / 100;

/** 팔의 가까운 집게 가운데와 주축 축 사이 거리(팔 각 θ, 도) */
export function gripDist(theta: number): number {
  const a = ((theta % 360) + 360) % 360;
  const ang = Math.min(a, 360 - a, Math.abs(a - 180));
  return 2 * ARM_R * Math.sin((ang * DEG) / 2);
}
/** 집게가 공구 테에 닿을 수 있는 거리(집게 바깥 r .13 + 테 r .10) */
export const GRIP_REACH = 0.23;
/** 손가락이 다 벌어졌는데 팔이 잡지 않을 때 공구가 내려와 손에 받히는 양 */
export const HAND_DROP = 0.02;
/**
 * 「공구풀기 단추」로 손가락이 벌어졌을 때 주축 공구가 내려오는 양.
 * 7/24 원뿔은 저절로 물리지 않아 손가락이 놓으면 공구가 빠진다 — 손으로 받쳐 HAND_DROP 만큼만 내려온다.
 * 집게가 테에 닿을 만큼 다가와 있으면(GRIP_REACH 안) 손이 공구를 끝까지 밀어 올린 채로 둔다(집게와 홈의 높이를 맞추려고).
 */
export function handDrop(o: number, theta: number): number {
  return HAND_DROP * clamp(o / 0.016, 0, 1) * S((gripDist(theta) - GRIP_REACH) / 0.12);
}
