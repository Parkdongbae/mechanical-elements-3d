// 051 잠수함의 물탱크 — 시각만의 닫힌 식·부력 적분표. 설계표 docs/modern100-sheets/051.md.
// 위치는 fillWater 로 바로 정하지 않고, 만들 때 한 번 적분한 표(1500칸)를 잇는다.

export const T = 15;
export const YS = 2.55; // 수면
export const R = 0.42; // 몸통 반지름
export const AH = 1.15; // 곧은 부분의 절반 a
/** 옆모습 전체 넓이(완전히 잠겼을 때의 뜨는 힘) */
export const AREA = 4 * AH * R + Math.PI * R * R;
/** 두 탱크의 안쪽 넓이(0.65×0.72 씩) */
export const CAP = 2 * 0.65 * 0.72;
/** 빈 탱크의 무게(물 70%일 때 무게 = 완전 잠긴 뜨는 힘) */
export const DRY = AREA - 0.7 * CAP;

const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 완만히 이어지는 계단 S(u) = u²(3−2u) */
export const S = (x: number): number => {
  const u = cl01(x);
  return u * u * (3 - 2 * u);
};
export const mod15 = (t: number): number => ((t % T) + T) % T;

/** 탱크의 물 비율 f(0~1) */
export const fillWater = (c: number): number => S((c - 0.8) / 2.2) - S((c - 5.0) / 2.6);
/** 위쪽 공기 마개가 열린 정도(들어올 때만) */
export const ventOpen = (c: number): number => S((c - 0.3) / 0.5) - S((c - 3.0) / 0.4);
/** 압축 공기 밸브가 열린 정도(나갈 때만) */
export const gateOpen = (c: number): number => S((c - 4.5) / 0.5) - S((c - 7.7) / 0.5);
/** 물이 실제로 드나드는 정도(점 크기용) */
export const waterActive = (c: number): number =>
  S((c - 0.6) / 0.2) - S((c - 3.0) / 0.3) + S((c - 4.8) / 0.2) - S((c - 7.6) / 0.3);

/** 수면까지의 로컬 높이 h = YS − y 에 잠긴 옆모습 넓이(뜨는 힘). h 를 −R~R 로 자른다 */
export function below(hIn: number): number {
  const h = Math.max(-R, Math.min(R, hIn));
  return 2 * AH * (h + R) + h * Math.sqrt(R * R - h * h) + R * R * Math.asin(h / R) + (Math.PI * R * R) / 2;
}
/** 무게(탱크의 물을 잠수정의 무게에 넣는다) */
export const weightOf = (f: number): number => DRY + CAP * f;
/** 물의 저항(+는 위). e 는 물 위에 나온 비율 */
export function dragF(y: number, v: number): number {
  const e = (AREA - below(YS - y)) / (AREA - DRY);
  return -((0.3 + 14 * e) * v + 20 * v * Math.abs(v)) / 8;
}

// ───────────── 적분 표: dt 0.0025 · 한 주기 6000칸 · 4주기 계산해 마지막 주기만 4칸마다 저장 ─────────────
export const DT = 0.0025;
export const TAB_N = 1500;
const Y_TAB = new Float64Array(TAB_N);
const V_TAB = new Float64Array(TAB_N);

function buildTable(): void {
  // below(h) = DRY 인 h 를 60번 반으로 나눠 찾는다(뜨기 시작하는 자리)
  let lo = -R;
  let hi = R;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (below(mid) < DRY) lo = mid;
    else hi = mid;
  }
  let y = YS - (lo + hi) / 2;
  let v = 0;
  for (let i = 0; i < 4 * 6000; i++) {
    const c = mod15((i + 0.5) * DT);
    const W = weightOf(fillWater(c));
    const drag = dragF(y, v);
    const acc = (8 * (below(YS - y) - W + drag)) / 3;
    v += acc * DT;
    y += v * DT;
    const n = i + 1;
    if (n >= 3 * 6000 && n % 4 === 0 && n < 4 * 6000) {
      Y_TAB[(n - 3 * 6000) / 4] = y;
      V_TAB[(n - 3 * 6000) / 4] = v;
    }
  }
}
buildTable();

/** 표에서 시각 t 의 자리를 직선으로 잰다. out 에 y·v·f 를 넣는다 */
export function poseAt(t: number, out: { y: number; v: number; f: number }): void {
  const c = mod15(t);
  const u = c / 0.01;
  const j0 = Math.max(0, Math.min(TAB_N - 1, Math.floor(u)));
  const j1 = (j0 + 1) % TAB_N;
  const fr = u - j0;
  out.y = Y_TAB[j0]! + (Y_TAB[j1]! - Y_TAB[j0]!) * fr;
  out.v = V_TAB[j0]! + (V_TAB[j1]! - V_TAB[j0]!) * fr;
  out.f = fillWater(c);
}

