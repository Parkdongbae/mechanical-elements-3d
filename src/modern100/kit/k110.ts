// 110 여행 가방의 늘어나는 손잡이 — 식(three 없음). 설계표 docs/modern100-sheets/110.md
// 단추 b(0~1), 손잡이가 늘어난 길이 e, 핀이 들어간 정도 p(0 = 다 나옴, 1 = 다 들어감). 자동은 시각 t 만의 닫힌 식(T = 16 초).
export const T = 16;
/** 잠기는 높이 셋(접힘·가운데·끝까지) */
export const EK = [0, 0.5, 0.95] as const;
/** 바깥 관 구멍 y 셋(e = 0 일 때 핀의 높이 0.56 + EK) */
export const HOLE_Y = [0.56, 1.06, 1.51] as const;
/** 벽이 핀을 밀어 넣는 정도(코 끝이 바깥 관 안쪽 면에 닿음) */
export const BREL = 0.56;
/** 핀이 다 들어갈 때의 옆 이동 */
export const PMOVE = 0.025;
/** 단추가 다 눌릴 때 내려가는 길이 */
export const PRESS = 0.05;
/** 구멍과 맞는다고 보는 어긋남 */
export const HOLE_TOL = 0.003;
/** 조작 중 손잡이가 움직이는 빠르기(초당) */
export const SPEED = 0.6;

export const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 부드러운 0→1 (범위 밖은 자른다) */
export const S = (x: number): number => {
  const u = cl(x);
  return u * u * (3 - 2 * u);
};
export const wrapC = (t: number): number => ((t % T) + T) % T;

/** 누름 0.4초, 놓음 0.3초 */
function seg(c: number, p0: number, r0: number): number {
  if (c < p0) return 0;
  if (c < r0) return S((c - p0) / 0.4);
  return 1 - S((c - r0) / 0.3);
}

/** 자동: 단추를 누른 정도 */
export function autoB(t: number): number {
  const c = wrapC(t);
  if (c < 3.5) return seg(c, 0.5, 2.2);
  if (c < 8) return seg(c, 4.0, 5.5);
  return seg(c, 9.5, 12.0);
}

/** 자동: 늘어난 길이 */
export function autoE(t: number): number {
  const c = wrapC(t);
  if (c < 4.5) return 0.5 * S((c - 1.0) / 2.0);
  if (c < 10) return 0.5 + 0.45 * S((c - 4.5) / 1.5);
  return 0.95 * (1 - S((c - 10) / 2.5));
}

/** e 에서 가장 가까운 잠금 높이까지의 거리 */
export function dmin(e: number): number {
  let m = Infinity;
  for (const k of EK) m = Math.min(m, Math.abs(e - k));
  return m;
}

/** 핀이 들어간 정도: 단추가 당긴 만큼, 구멍이 어긋나 있으면 바깥 관 벽이 핀을 BREL 까지 밀어 넣는다 */
export function pOf(b: number, e: number): number {
  return Math.max(b, BREL * cl(dmin(e) / HOLE_TOL));
}

/** 핀 몸통 안쪽 면의 x */
export const pinX = (p: number): number => 0.561 - PMOVE * p;
/** 코 끝 x */
export const noseX = (p: number): number => 0.636 - PMOVE * p;

/** 핀이 구멍에 끼워진 상태(어긋남이 작다) */
export const aligned = (e: number): boolean => dmin(e) < HOLE_TOL;

/** y 에서 가장 가까운 바깥 관 구멍의 y */
export function nearestHoleY(y: number): number {
  let best: number = HOLE_Y[0];
  for (const h of HOLE_Y) if (Math.abs(h - y) < Math.abs(best - y)) best = h;
  return best;
}

/**
 * 조작 중 손잡이 길이 e 를 dt 만큼 움직인다(목표 높이 tgt).
 * 단추를 BREL 이상 눌러 핀이 벽을 비키면 목표까지 가고, 덜 눌렀으면 구멍과 맞을 때는 잠겨 있고 움직이는 중이면 처음 지나는 구멍에서 멈춘다.
 * dt 를 아주 크게 주면 정지 중에 바로 닿을 자리가 나온다.
 */
export function stepE(e: number, b: number, tgt: number, dt: number): number {
  if (b < BREL && aligned(e)) return e; // 잠김
  const d = tgt - e;
  if (Math.abs(d) < 1e-9) return e;
  const dir = d > 0 ? 1 : -1;
  const stepLen = Math.min(Math.abs(d), SPEED * dt);
  const ne = e + dir * stepLen;
  if (b >= BREL) return ne;
  // 단추를 덜 눌렀다: 가는 길에 있는 첫 잠금 높이에서 멈춘다
  let hit: number | null = null;
  for (const k of EK) {
    if ((k - e) * dir > 1e-9 && (k - ne) * dir <= 1e-9) {
      if (hit === null || Math.abs(k - e) < Math.abs(hit - e)) hit = k;
    }
  }
  return hit ?? ne;
}
