// 191 감아 올리는 가게 문 — 식(three 없음). 설계표 docs/modern100-sheets/191.md
// 모형 1 = 실물 1 m. 옆에서 본 평면(z = 거리 쪽, y = 높이)에서 문 살의 길이를 하나도 잃지 않고 통에 감는다.
// 각 a 는 +z 에서 +y 쪽으로 잰다. 문은 통의 앞쪽(a ≈ 0)에서 내려오고, 올라갈 때 a 가 커진다(three 의 rotation.x = −a).
const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const smooth = (x: number): number => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

// ── 문 살 ──
export const PITCH = 0.075; // 살 하나의 높이(7.5 cm)
export const SLAT_N = 37;
export const LEN = PITCH * SLAT_N; // 통에 붙은 끝 ~ 맨 아래 고리
export const HALF_W = 1.1; // 문 반폭
export const BAR_H = 0.085; // 아래 고리 ~ 바닥 고무 끝

// ── 통과 문이 다니는 길 ──
export const YC = 2.56; // 통 가운데
export const ZC = -0.135;
export const BARREL_R = 0.09;
export const R0 = 0.1055; // 첫 겹 살의 고리 반지름
export const LAYER = 0.027; // 한 겹이 더해질 때 커지는 반지름
export const ZG = 0.02; // 옆 레일 가운데(문이 오르내리는 면)
export const YG = 2.33; // 옆 레일 위 입구
export const SILL = 0.2; // 문턱 윗면

const DZ = ZG - ZC;
const DY = YG - YC;
const DG = Math.hypot(DZ, DY);
const AG = Math.atan2(DY, DZ);

/** 감긴 각 phi(rad)에서 고리의 반지름 */
export const rAt = (phi: number): number => R0 + (LAYER * phi) / TAU;
/** 붙은 끝에서 phi 까지 감긴 길이 */
export const arcAt = (phi: number): number => R0 * phi + (LAYER * phi * phi) / (2 * TAU);
/** 감긴 길이 → 각 */
export function phiAt(s: number): number {
  const k = LAYER / (2 * TAU);
  return (-R0 + Math.sqrt(R0 * R0 + 4 * k * s)) / (2 * k);
}
/** 문이 통을 떠나는 자리의 각 */
export const tanAngle = (phi: number): number => AG + Math.acos(clamp(rAt(phi) / DG, -1, 1));
export const tanLen = (phi: number): number => Math.sqrt(Math.max(0, DG * DG - rAt(phi) ** 2));
/** 맨 아래 고리의 높이 */
export const pinBottom = (phi: number): number => YG - (LEN - arcAt(phi) - tanLen(phi));

function solve(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 48; i++) {
    const m = (a + b) / 2;
    if (f(m) < 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export const PIN_CLOSED = SILL + BAR_H;
export const PIN_OPEN = 2.275;
/** 닫힘·열림에서 통에 감긴 각 */
export const PHI0 = solve((x) => pinBottom(x) - PIN_CLOSED, 1, 12);
export const PHI1 = solve((x) => pinBottom(x) - PIN_OPEN, 6, 24);

export const phiOf = (u: number): number => PHI0 + (PHI1 - PHI0) * u;
/** 통의 각(rad, 닫힘 = 0, 올라갈 때 +) */
export const barrelAngle = (u: number): number => {
  const p = phiOf(u);
  return p + tanAngle(p) - (PHI0 + tanAngle(PHI0));
};
export const ATT0 = PHI0 + tanAngle(PHI0); // 닫힘에서 붙은 끝의 각
export const openOf = (u: number): number => (pinBottom(phiOf(u)) - PIN_CLOSED) / (PIN_OPEN - PIN_CLOSED);
/** 열림 정도(0~1) → 감김 정도 u */
export const uOfOpen = (o: number): number => (o <= 0 ? 0 : o >= 1 ? 1 : solve((x) => openOf(x) - o, 0, 1));

/** 붙은 끝에서 길이 s 인 고리의 자리 [z, y] (감김 정도 u) */
export function pinAt(s: number, u: number, out: [number, number]): [number, number] {
  const pc = phiOf(u);
  const sc = arcAt(pc);
  const at = tanAngle(pc);
  if (s <= sc) {
    const ph = phiAt(s);
    const a = at + pc - ph;
    const r = rAt(ph);
    out[0] = ZC + r * Math.cos(a);
    out[1] = YC + r * Math.sin(a);
    return out;
  }
  const tl = tanLen(pc);
  const d = s - sc;
  if (d < tl) {
    const r = rAt(pc);
    const z0 = ZC + r * Math.cos(at);
    const y0 = YC + r * Math.sin(at);
    out[0] = z0 + ((ZG - z0) * d) / tl;
    out[1] = y0 + ((YG - y0) * d) / tl;
    return out;
  }
  out[0] = ZG;
  out[1] = YG - (d - tl);
  return out;
}

// ── 용수철: 문이 내려오면 더 감기고, 올라가면 풀린다(철사 길이는 그대로) ──
export const SPRING_N0 = 15; // 닫힘에서 감긴 바퀴
export const SPRING_R0 = 0.05;
export const springTurns = (u: number): number => SPRING_N0 - barrelAngle(u) / TAU;
export const springR = (u: number): number => (SPRING_R0 * SPRING_N0) / springTurns(u);

// ── 체인: 큰 바퀴(통) 32 이, 작은 바퀴(모터) 10 이 ──
export const Z1 = 32;
export const Z2 = 10;
export const RC1 = 0.12;
export const RC2 = (RC1 * Z2) / Z1;
export const CP = (TAU * RC1) / Z1; // 링크 하나
export const CHAIN_N = 38;
const BETA = Math.atan2(-0.118, 0.158); // 모터는 통의 앞쪽 아래
const chainLen = (d: number): number => {
  const del = Math.acos((RC2 - RC1) / d);
  return 2 * Math.sqrt(d * d - (RC1 - RC2) ** 2) + RC2 * (TAU - 2 * del) + RC1 * 2 * del;
};
export const CD = solve((d) => chainLen(d) - CHAIN_N * CP, 0.1, 0.5);
export const MZ = ZC + CD * Math.cos(BETA);
export const MY = YC + CD * Math.sin(BETA);
const DEL = Math.acos((RC2 - RC1) / CD);
const TL = Math.sqrt(CD * CD - (RC1 - RC2) ** 2);
const A_TOP = BETA + Math.PI - DEL;
const A_BOT = BETA - Math.PI + DEL;
const ARC2 = RC2 * (TAU - 2 * DEL);

/** 체인 길 위 s 의 [z, y, 방향각] — 위 가닥(통 → 모터) → 모터 → 아래 가닥 → 통. s 가 늘면 a 는 준다 */
export function chainAt(s: number, out: [number, number, number]): [number, number, number] {
  let q = mod(s, CHAIN_N * CP);
  const line = (a: number, fwd: boolean): void => {
    const k = fwd ? q / TL : 1 - q / TL;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const z1 = ZC + RC1 * c;
    const y1 = YC + RC1 * n;
    const z2 = MZ + RC2 * c;
    const y2 = MY + RC2 * n;
    out[0] = z1 + (z2 - z1) * k;
    out[1] = y1 + (y2 - y1) * k;
    out[2] = fwd ? Math.atan2(y2 - y1, z2 - z1) : Math.atan2(y1 - y2, z1 - z2);
  };
  const arc = (z: number, y: number, r: number, a0: number): void => {
    const a = a0 - q / r;
    out[0] = z + r * Math.cos(a);
    out[1] = y + r * Math.sin(a);
    out[2] = a - Math.PI / 2;
  };
  if (q < TL) line(A_TOP, true);
  else if ((q -= TL) < ARC2) arc(MZ, MY, RC2, A_TOP);
  else if ((q -= ARC2) < TL) line(A_BOT, false);
  else {
    q -= TL;
    arc(ZC, YC, RC1, A_BOT);
  }
  return out;
}
/** 롤러(링크 가운데 + CP/2)가 골에 앉도록 하는 두 바퀴의 처음 각 */
export const PH1 = A_BOT - (CP / 2 - (2 * TL + ARC2)) / RC1;
export const PH2 = A_TOP - (CP / 2 - TL) / RC2;

// ── 자동 재생(14초): 단추를 누른다 → 올라간다 → 열린 채 → 단추 → 내려온다 ──
export const T = 14;
export const UP0 = 1.2;
export const UP1 = 6.4;
export const DN0 = 7.9;
export const DN1 = 13.1;
/** 부드럽게 출발·정지하는 일정 빠르기 */
function ramp(x: number): number {
  const k = clamp(x, 0, 1);
  const e = 0.08;
  const v = 1 / (1 - e);
  if (k < e) return (v * k * k) / (2 * e);
  if (k > 1 - e) return 1 - (v * (1 - k) * (1 - k)) / (2 * e);
  return v * (k - e / 2);
}
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < DN0) return ramp((c - UP0) / (UP1 - UP0));
  return 1 - ramp((c - DN0) / (DN1 - DN0));
}
/** 움직이는 방향: +1 올라감, −1 내려감, 0 멈춤 */
export function dirAt(t: number): number {
  const c = mod(t, T);
  return c > UP0 && c < UP1 ? 1 : c > DN0 && c < DN1 ? -1 : 0;
}
/** 단추가 눌린 깊이 0~1 (which: +1 올림, −1 내림) */
export function pressAt(t: number, which: number): number {
  const c = mod(t, T) - (which > 0 ? UP0 : DN0);
  if (c < -0.35 || c > 0.45) return 0;
  return c < 0 ? smooth((c + 0.35) / 0.3) : 1 - smooth((c - 0.15) / 0.3);
}
/** 누르는 화살표가 보이는 동안 */
export const handAt = (t: number, which: number): boolean => {
  const c = mod(t, T) - (which > 0 ? UP0 : DN0);
  return c > -0.8 && c < 0.45;
};
