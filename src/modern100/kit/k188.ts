// 188 알약 세는 원판 — 식(three 없음). 설계표 docs/modern100-sheets/188.md
// 비스듬한 구멍 원판이 낮은 쪽에서 알약을 한 알씩 구멍에 담아 올리고, 밑의 받침판이 뚫린 높은 곳에서 떨어뜨린다.
// 모든 알약의 자세는 원판이 돈 각 θ(도) 하나만의 식이다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (v: number, m: number): number => ((v % m) + m) % m;
const DEG = Math.PI / 180;

export type V3 = [number, number, number];

// ─── 원판 좌표(기울어진 틀) ───
export const TILT = 22;                 // 원판 기울기(도, 오른쪽이 높다)
export const CY = 0.62;                 // 원판 중심 높이
export const R_DISC = 0.52;
export const DISC_HALF = 0.02;          // 원판 두께 절반(알약 두께와 거의 같다)
export const PLATE_TOP = -0.022;
export const PLATE_BOT = -0.05;
export const R_OUT = 0.38;              // 바깥 줄 구멍 반지름
export const R_IN = 0.29;               // 안쪽 줄
export const HOLE_R = 0.042;
export const PILL_R = 0.034;
export const PILL_H = 0.034;
export const PICK = 180;                // 알약을 담는 곳(낮은 쪽, 방위각)
export const Y_HOLE = PLATE_TOP + PILL_H / 2;    // 구멍 속 알약 높이(받침판 위)
export const Y_TOP = DISC_HALF + PILL_H / 2;     // 원판 위에 놓인 알약
export const Y_EXTRA = Y_HOLE + PILL_H;          // 구멍 속 알약 위에 얹힌 알약
export const BRUSH_PSI = 70;            // 솔 자리
export const EXTRA_STOP = BRUSH_PSI + 7.4;       // 얹힌 알약이 솔에 닿는 자리

// ─── 묶음: 120°마다 구멍 8개(한 병) ───
export const GROUP = 120;
export const HOLES: { o: number; r: number }[] = [0, 10, 20, 30, 40, 50, 60, 70].map((o) => ({ o, r: o % 20 === 0 ? R_OUT : R_IN }));
export const PER_BOTTLE = HOLES.length;

export const SPEED = 15;                // 자동 회전(도/초) → 한 묶음 8초
export const T = GROUP / SPEED;
export const speedOf = (v: number): number => (v / 50) * SPEED;

export function toWorld(p: V3): V3 {
  const c = Math.cos(TILT * DEG);
  const s = Math.sin(TILT * DEG);
  return [p[0] * c - p[1] * s, CY + p[0] * s + p[1] * c, p[2]];
}
export const polar = (psi: number, r: number, y: number): V3 => [r * Math.cos(psi * DEG), y, -r * Math.sin(psi * DEG)];
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ─── 내리는 통(세계 좌표) ───
export const CHUTE_A: [number, number] = [0.22, 0.565];  // 바닥면 시작(x, y)
export const CHUTE_B: [number, number] = [0.68, 0.455];  // 끝
export const CHUTE_DEG = Math.atan2(CHUTE_B[1] - CHUTE_A[1], CHUTE_B[0] - CHUTE_A[0]) / DEG;
export const chuteFloor = (x: number): number => CHUTE_A[1] + ((x - CHUTE_A[0]) * (CHUTE_B[1] - CHUTE_A[1])) / (CHUTE_B[0] - CHUTE_A[0]);
const onChute = (x: number): number => chuteFloor(x) + 0.0185;

// ─── 약병과 띠 ───
export const BELT_TOP = 0.215;
export const BOTTLE_X = 0.76;
export const BOTTLE_FLOOR = BELT_TOP + 0.017;
export const SPOT = 0.3;                // 병 자리 간격(z)
export function bottleSlot(i: number): V3 {
  const layer = Math.floor(i / 3);
  const a = ([200, 320, 80][i % 3]! + layer * 25) * DEG;
  return [BOTTLE_X + 0.045 * Math.cos(a), BOTTLE_FLOOR + 0.0175 + 0.035 * layer, -0.045 * Math.sin(a)];
}

export interface PillPose {
  p: V3;
  tilt: number;       // z축 기울기(도)
  visible: boolean;
}
const onDisc = (local: V3): PillPose => ({ p: toWorld(local), tilt: TILT, visible: true });
const hidden: PillPose = { p: [0, 0, 0], tilt: 0, visible: false };

/** 구멍 (묶음 g, 번호 k)에 담기는 알약. 구멍이 간 각 s */
export function holePill(th: number, g: number, k: number): PillPose {
  const h = HOLES[k]!;
  const s = mod(th - h.o - GROUP * g, 360);
  if (s < 6) return onDisc(polar(PICK - s, h.r, Y_TOP + (Y_HOLE - Y_TOP) * (s / 6) ** 2));
  if (s < 177) return onDisc(polar(PICK - s, h.r, Y_HOLE));
  if (s < 180) return onDisc(polar(PICK - s, h.r, Y_HOLE + ((s - 177) / 3) * (-0.045 - Y_HOLE)));
  if (s < 183) return onDisc(polar(0, h.r, -0.045 - ((s - 180) / 3) * 0.04));
  const p1 = toWorld(polar(0, h.r, -0.085));
  if (s < 188) {
    const v = (s - 183) / 5;
    return { p: [p1[0], p1[1] + (onChute(p1[0]) - p1[1]) * v * v, 0], tilt: TILT + (CHUTE_DEG - TILT) * v, visible: true };
  }
  if (s < 204) {
    const v = (s - 188) / 16;
    const x = p1[0] + (CHUTE_B[0] - p1[0]) * (0.5 * v + 0.5 * v * v);
    return { p: [x, onChute(x), 0], tilt: CHUTE_DEG, visible: true };
  }
  if (s < 213) {
    const v = (s - 204) / 9;
    const a: V3 = [CHUTE_B[0], onChute(CHUTE_B[0]), 0];
    const b = bottleSlot(k);
    const f = 1 - (1 - v) * (1 - v);
    return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * v * v, a[2] + (b[2] - a[2]) * v], tilt: CHUTE_DEG * (1 - v), visible: true };
  }
  return hidden;
}

export const DROP_H = 0.3;              // 떨어지는 높이
export const FUNNEL_UP = 0.13;          // 깔때기를 올린 높이(아가리 y = 0.70 + 이 값)

/** 깔때기 아가리에서 떨어지기 시작하는 점(세계) — 담는 곳 바로 위 */
export function dropStart(r: number): V3 {
  const q = toWorld(polar(PICK, r, Y_TOP));
  return [q[0], q[1] + DROP_H, q[2]];
}

function dropTo(r: number, v: number): PillPose {
  const b = toWorld(polar(PICK, r, Y_TOP));
  return { p: lerp(dropStart(r), b, v * v), tilt: TILT * v, visible: true };
}

// 얹힌 알약(한 바퀴에 한 번): 깔때기에서 구멍 위로 → 솔에 걸림 → 미끄러져 내려와 담는 곳에서 기다림
export const EXTRA_FALL = 26;
export const EXTRA_RIDE = 32;
export const EXTRA_HIT = 20 + (PICK - EXTRA_STOP);   // 122.6
export const EXTRA_BACK = 176;

export function extraPill(th: number): PillPose {
  const f = mod(th, 360);
  if (f < EXTRA_FALL || f >= EXTRA_BACK) return hidden;
  if (f < EXTRA_RIDE) {
    const v = (f - EXTRA_FALL) / (EXTRA_RIDE - EXTRA_FALL);
    const to = toWorld(polar(PICK + 20 - f, R_OUT, Y_EXTRA));
    return { p: lerp(dropStart(R_OUT), to, v * v), tilt: TILT * v, visible: true };
  }
  if (f < EXTRA_HIT) return onDisc(polar(PICK + 20 - f, R_OUT, Y_EXTRA));
  const v = (f - EXTRA_HIT) / (EXTRA_BACK - EXTRA_HIT);
  const e = v * v * v;                   // 내리막이라 점점 빨라진다(담는 순간과 겹치지 않는다)
  const psi = EXTRA_STOP + (PICK - EXTRA_STOP) * e;
  const y = Y_EXTRA + (Y_TOP - Y_EXTRA) * clamp(((psi - EXTRA_STOP) / 6), 0, 1);
  return onDisc(polar(psi, R_OUT, y));
}

/** 담는 곳에서 기다리는 알약(바깥 줄) */
export function waitOuter(th: number): PillPose {
  const f = mod(th, 360);
  const q = mod(th, GROUP);
  const sit = onDisc(polar(PICK, R_OUT, Y_TOP));
  const second = f >= 120 && f < 240;
  const fill = (a: number, b: number): PillPose => (q < a ? hidden : q < b ? dropTo(R_OUT, (q - a) / (b - a)) : sit);
  if (q < 20) return fill(7, 17);
  if (q < 40) return fill(32, 39);
  if (q < 60) return second ? (q >= EXTRA_BACK - GROUP ? sit : hidden) : fill(47, 57);
  return fill(67, 77);
}

/** 안쪽 줄 */
export function waitInner(th: number): PillPose {
  const q = mod(th - 10, GROUP);           // 10, 30, 50, 70°에 구멍이 가져간다
  const sit = onDisc(polar(PICK, R_IN, Y_TOP));
  const since = q < 60 ? mod(q, 20) : q - 60;
  if (since < 5) return hidden;
  if (since < 15) return dropTo(R_IN, (since - 5) / 10);
  return sit;
}

/** 병 바꾸기 — u: 이번 묶음 시계(0~120, 알약은 u=0,10,…,70에 병에 닿는다), w: 병이 옮겨간 비율 */
export const LAND = 213;
export const SWAP_A = 76;
export const SWAP_B = 112;
export function bottles(th: number): { u: number; w: number; count: number; swaps: number } {
  const u = mod(th - LAND, GROUP);
  const k = clamp((u - SWAP_A) / (SWAP_B - SWAP_A), 0, 1);
  const count = HOLES.filter((h) => u >= h.o).length;
  return { u, w: k * k * (3 - 2 * k), count, swaps: Math.floor((th - LAND) / GROUP) };
}

/** 병에 떨어진 알약의 누적 수 */
export function landed(th: number): number {
  const n = (x: number): number => HOLES.reduce((a, h) => a + Math.floor((x - LAND - h.o) / GROUP) + 1, 0);
  return n(th) - n(-28);   // 처음 병(θ = −27°에 첫 알)부터 센다 — 처음에 병 속 3알이면 나온 알도 3알
}
