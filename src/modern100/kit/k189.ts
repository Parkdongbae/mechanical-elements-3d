// 189 찍어 누르는 프레스 — 식(three 없음). 설계표 docs/modern100-sheets/189.md
// 모든 자세는 크랭크 각 θ(도, 맨 위 = 0) 하나로 정해진다: 핀 → 연결봉(길이 고정) → 누름대 높이 h → 판 받침 높이·접시 깊이·자름·밀어 넣기.
// 세계 좌표: x 오른쪽(크랭크축), y 위, z 앞. 바닥판 윗면 y 0.18.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const smooth = (u: number): number => {
  const c = clamp(u, 0, 1);
  return c * c * (3 - 2 * c);
};

// ── 구동 ──
export const T = 5; // 한 번 찍는 시간(초)
export const DIP = 0.12; // 누르고 난 뒤 바퀴가 느려지는 정도(12%)
export const DIP_AT = 185 * DEG; // 가장 느린 때(맨 아래 바로 뒤)

// ── 크랭크·연결봉·누름대 ──
export const CY = 2.3; // 크랭크축 높이
export const CZ = 0.1; // 크랭크축 앞뒤
export const RC = 0.12; // 크랭크 팔
export const ROD = 0.52; // 연결봉 구멍 사이
export const PIN_TO_BOTTOM = 0.298; // 누름대 핀 ↔ 누름대 아랫면
export const SHOE_T = 0.05; // 위 틀 판 두께
export const PUNCH_L = 0.16; // 위 틀 판 아랫면 ↔ 누르는 끝

// ── 바퀴·모터 ──
export const FLY_X = 0.61;
export const BELT_R = 0.476;
export const MOT_Y = 2.22;
export const MOT_Z = -1.1;
export const MOT_R = 0.09;

// ── 판(왼쪽에서 오른쪽으로 한 칸 P 씩) ──
export const STRIP_T = 0.012;
export const STRIP_W = 0.24;
export const P = 0.28;
export const FORM_X = -0.07; // 접시를 만드는 자리
export const CUT_X = 0.35; // 잘리는 자리(아래 틀의 오른쪽 끝)
export const DIE_TOP = 1.19;
export const D = 0.05; // 접시 깊이
export const LIFT = 0.055; // 판을 받쳐 드는 높이
export const DISH_R = 0.118; // 접시 조각의 바깥 반지름
export const FEED_X = -0.6;
export const FEED_R = 0.055;
export const FEED_Y = DIE_TOP + LIFT / 2; // 굴림대에서 판 밑면
export const COIL_X = -1.3;
export const COIL_R = 0.33;
export const COIL_Y = FEED_Y - COIL_R;

/** 시각 t(초) → 크랭크 각(누적, 도). 누른 직후 조금 느려졌다가 되돌아온다 */
export function thetaAt(t: number): number {
  const phi = (TAU * t) / T;
  return (phi - DIP * (Math.sin(phi - DIP_AT) + Math.sin(DIP_AT))) / DEG;
}

/** 지금 빠르기(평균 = 1) */
export function speedAt(t: number): number {
  return 1 - DIP * Math.cos((TAU * t) / T - DIP_AT);
}

/** 크랭크 각(0~360도) → 첫 바퀴 안의 시각 */
export function timeOf(thDeg: number): number {
  let lo = 0;
  let hi = T;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (thetaAt(m) < thDeg) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 크랭크 핀(y, z) */
export function pinPos(thDeg: number): [number, number] {
  return [CY + RC * Math.cos(thDeg * DEG), CZ + RC * Math.sin(thDeg * DEG)];
}

/** 연결봉이 기운 각(라디안, x 축 둘레): 봉의 아래쪽(로컬 −y)이 누름대 핀을 향한다 */
export function rodTilt(thDeg: number): number {
  return Math.asin((RC * Math.sin(thDeg * DEG)) / ROD);
}

/** 누름대 핀 높이 */
export function slidePinY(thDeg: number): number {
  const s = RC * Math.sin(thDeg * DEG);
  return CY + RC * Math.cos(thDeg * DEG) - Math.sqrt(ROD * ROD - s * s);
}

const PIN_BDC = CY - RC - ROD;

/** 누름대 높이: 맨 아래에서 얼마나 올라와 있나(0 ~ 2·RC) */
export function height(thDeg: number): number {
  return slidePinY(thDeg) - PIN_BDC;
}

const norm = (thDeg: number): number => ((thDeg % 360) + 360) % 360;

/** 판을 받친 높이. 내려올 때는 위 틀이 밀어 내리고, 올라갈 때는 위 틀을 따라 올라온다 */
export function lift(th: number): number {
  const h = height(th);
  return th < 180 ? clamp(h - D, 0, LIFT) : clamp(h, 0, LIFT);
}

/** 만드는 자리의 접시 깊이 */
export function dishDepth(th: number): number {
  return th < 180 ? clamp(D - height(th), 0, D) : D;
}

/** 잘리는 순간의 크랭크 각(위 틀이 판을 아래 틀에 눌러 붙인 때) */
export const TH_CUT = ((): number => {
  let lo = 90;
  let hi = 180;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (height(m) > D) lo = m;
    else hi = m;
  }
  return hi;
})();

export const FEED_A = 274;
export const FEED_B = 356;

/** 이번 바퀴에서 판을 밀어 넣은 거리(0 ~ P) */
export function feed(th: number): number {
  return P * smooth((th - FEED_A) / (FEED_B - FEED_A));
}

/** 판 밑면 높이(x 자리) — 굴림대에서 아래 틀까지 부드럽게 휘고, 두루마리와 굴림대 사이는 조금 처진다 */
export function stripY(x: number, lf: number): number {
  const y1 = DIE_TOP + lf;
  if (x >= -0.25) return y1;
  if (x >= FEED_X + 0.05) return FEED_Y + (y1 - FEED_Y) * smooth((x - FEED_X - 0.05) / (-0.25 - FEED_X - 0.05));
  if (x >= FEED_X - 0.05) return FEED_Y;
  const u = (x - COIL_X) / (FEED_X - 0.05 - COIL_X);
  return FEED_Y - 0.035 * Math.sin(Math.PI * clamp(u, 0, 1)) ** 2;
}

// ── 잘린 조각의 길: 떨어짐 → 미끄럼판 → 상자 ──
export const CHUTE_A: [number, number] = [0.42, 1.045];
export const CHUTE_B: [number, number] = [0.76, 0.7];
const CL = Math.hypot(CHUTE_B[0] - CHUTE_A[0], CHUTE_B[1] - CHUTE_A[1]);
const CDX = (CHUTE_B[0] - CHUTE_A[0]) / CL;
const CDY = (CHUTE_B[1] - CHUTE_A[1]) / CL;
export const CHUTE_TILT = Math.atan2(CDY, CDX);
const onChute = (c: number): [number, number] => [CHUTE_A[0] + CDX * c - CDY * (D + 0.004), CHUTE_A[1] + CDY * c + CDX * (D + 0.004)];

export interface PiecePose {
  x: number;
  y: number;
  rot: number;
  show: boolean;
}

/** 잘린 조각(판 밑면 가운데가 원점). q = 잘린 뒤 지나간 정도 */
export function piece(th: number, out: PiecePose): PiecePose {
  const x0 = CUT_X + P / 2;
  const q = (th - TH_CUT) / 140;
  out.show = q < 1;
  if (q <= 0) {
    out.x = x0;
    out.y = DIE_TOP + lift(th);
    out.rot = 0;
    return out;
  }
  const L0 = onChute(0.145);
  const L1 = onChute(CL);
  if (q < 0.3) {
    const u = (q / 0.3) ** 2;
    out.x = x0 + (L0[0] - x0) * u;
    out.rot = CHUTE_TILT * u * u;
    // 날이 내려오는 동안에는 날 끝보다 늘 아래에 있다(왼쪽 끝이 들리는 몫까지)
    const under = th < 180 ? DIE_TOP - Math.max(0, D - height(th)) - (P / 2) * Math.sin(-out.rot) : 9;
    out.y = Math.min(DIE_TOP + (L0[1] - DIE_TOP) * u, under);
  } else if (q < 0.66) {
    const v = (q - 0.3) / 0.36;
    const u = v * (0.35 + 0.65 * v);
    out.x = L0[0] + (L1[0] - L0[0]) * u;
    out.y = L0[1] + (L1[1] - L0[1]) * u;
    out.rot = CHUTE_TILT;
  } else {
    // 뒤끝이 미끄럼판을 벗어날 때(v 0.6)까지는 같은 비탈로 나가고, 그 뒤에 떨어진다
    const v = (q - 0.66) / 0.34;
    const w = Math.max(0, v - 0.6);
    out.x = L1[0] + 0.17 * v;
    out.y = L1[1] + (0.17 * v * CDY) / CDX - 0.9 * w * w;
    out.rot = CHUTE_TILT * (1 - 3 * w * w);
  }
  return out;
}

export interface State189 {
  /** 한 바퀴 안의 각 0~360 */
  th: number;
  /** 지나간 바퀴 수 */
  n: number;
  h: number;
  lift: number;
  dish: number;
  feed: number;
}

/** 누적 각 → 자세. top = true 면 360도를 「한 바퀴를 다 돈 때」로 본다(조작 막대의 끝) */
export function state189(thTotal: number, top: boolean, out: State189): State189 {
  let n = Math.floor(thTotal / 360);
  let th = norm(thTotal);
  if (top && th === 0 && thTotal > 0) {
    n -= 1;
    th = 360;
  }
  out.th = th;
  out.n = n;
  out.h = height(th);
  out.lift = lift(th);
  out.dish = dishDepth(th);
  out.feed = feed(th);
  return out;
}

/** 프레스가 지금 하는 일 */
export function phaseOf(th: number): '내려찍는 중' | '올라오는 중' {
  return th < 180 ? '내려찍는 중' : '올라오는 중';
}

/** 금속판이 지금 겪는 일 */
export function sheetOf(th: number): '기다리는 중' | '눌리는 중' | '접시 모양이 됨' | '한 칸 들어가는 중' {
  if (th < TH_CUT) return '기다리는 중';
  if (th < 180) return '눌리는 중';
  if (th < FEED_A) return '접시 모양이 됨';
  return th < FEED_B ? '한 칸 들어가는 중' : '기다리는 중';
}
