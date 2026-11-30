// 486 수직축 풍차(평면) 전용 키트 — 상수 · 날개 각 표(풍향계 식 + 팔 접촉) · 시간 t 만의 상태(바람 점 가림 포함)
// 설계표 docs/mm507-sheets/486.md 의 식 그대로.
export const K486 = {
  C: [0, 1.68] as [number, number], // 바퀴통 중심
  R: 0.92, // 핀 원 반지름
  LONG: 0.52, // 핀에서 긴 쪽 끝
  SHORT: 0.36, // 핀에서 짧은 쪽 끝
  NEAR: 0.047, // 날개 안쪽(팔 쪽) 면
  FAR: 0.087, // 날개 바깥(바람 쪽) 면
  LAM: 0.35, // 핀 둘레 빠르기 / 바람 빠르기
  GAIN: 18, // 풍향계 감도
  N: 1440, // 표 칸 수(0.25°)
  THETA0: 24, // t 0 의 바퀴 각(도)
  RATE: 30 // 바퀴 각속도(도/초, 반시계)
} as const;

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const MIDY = (K486.NEAR + K486.FAR) / 2; // 날개 판 가운데 선 높이 0.067

let table: Float64Array | null = null;

/** 날개 각 표 — 칸 i 는 팔 각 i·0.25° 일 때의 φ(라디안). θ 0 에서 φ 180° 로 시작해 θ 360° 에서 540° 로 이어진다 */
export function sailTable486(): Float64Array {
  if (table !== null) return table;
  const { LAM, GAIN, N } = K486;
  const delta = (th: number): number => Math.atan2(1 - LAM * Math.cos(th), LAM * Math.sin(th));
  const W = (th: number): number => 1 + LAM * LAM - 2 * LAM * Math.cos(th);
  const f = (th: number, ph: number): number => -GAIN * W(th) * Math.sin(ph - delta(th));
  const h = TAU / N;
  const M = 8;
  const hh = h / M;
  const out = new Float64Array(N);
  let ph = Math.PI;
  let th = 0;
  for (let i = 0; i < N; i++) {
    out[i] = ph;
    for (let k = 0; k < M; k++) {
      const k1 = f(th, ph);
      const k2 = f(th + hh / 2, ph + (hh / 2) * k1);
      const k3 = f(th + hh / 2, ph + (hh / 2) * k2);
      const k4 = f(th + hh, ph + hh * k3);
      ph += (hh / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      th += hh;
      const low = th + Math.PI;
      if (ph < low) ph = low; // 접촉: 팔을 뚫지 못함
    }
  }
  table = out;
  return out;
}

/** 팔 각 θ(라디안) → 날개 각 φ. 표의 이웃 두 칸을 곧게 이음(마지막 칸 다음 = 첫 칸 + 2π) */
export function sailAngle486(theta: number): number {
  const tab = sailTable486();
  const N = K486.N;
  const th = ((theta % TAU) + TAU) % TAU;
  const x = (th / TAU) * N;
  const i = Math.min(N - 1, Math.floor(x));
  const fr = x - i;
  const a = tab[i]!;
  const b = i + 1 === N ? tab[0]! + TAU : tab[i + 1]!;
  return a + (b - a) * fr;
}

export interface Arm486 {
  theta: number;
  phi: number;
  /** 팔에서 벌어진 각(라디안) */
  beta: number;
  /** 팔에 눌려 바람을 받는 날개 */
  pressed: boolean;
}
export interface Dot486 {
  x: number;
  y: number;
  show: boolean;
}

export const DOT_ROWS = 11;
export const DOT_PER_ROW = 8;
export const DOT_Z = 0.34;
/** 눕힌 배치: 바람 점이 흐르는 높이 세 층(바퀴 묶음 좌표의 z = 세계 높이 − 축 기준 높이) */
export const DOT_ZS = [0.34, 0.54, 0.74] as const;

/** 시간 t 만의 상태: 바퀴 각 · 팔·날개 각 · 바람 점 위치와 보임 */
export function state486(t: number): { theta: number; arms: Arm486[]; dots: Dot486[] } {
  const { C, R, LONG, SHORT } = K486;
  const theta = (K486.THETA0 + K486.RATE * t) * DEG;
  const arms: Arm486[] = [];
  for (let i = 0; i < 6; i++) {
    const th = theta + (i * Math.PI) / 3;
    const thm = ((th % TAU) + TAU) % TAU;
    const phi = sailAngle486(thm);
    const beta = phi - thm - Math.PI;
    arms.push({ theta: th, phi, beta, pressed: beta < 0.5 * DEG });
  }
  // 날개 가운데 선(세계)
  const segs = arms.map((a) => {
    const px = C[0] + R * Math.cos(a.theta);
    const py = C[1] + R * Math.sin(a.theta);
    const c = Math.cos(a.phi);
    const s = Math.sin(a.phi);
    const pt = (u: number): [number, number] => [px + u * c - MIDY * s, py + u * s + MIDY * c];
    return { p: [px, py] as [number, number], a: pt(-SHORT), b: pt(LONG), pressed: a.pressed };
  });
  const dots: Dot486[] = [];
  for (let k = 0; k < DOT_ROWS; k++) {
    const x = -1.25 + 0.25 * k;
    // 이 줄을 막는 눌린 날개의 높이
    const blocks: number[] = [];
    for (const sg of segs) {
      if (!sg.pressed) continue;
      const dx = sg.b[0] - sg.a[0];
      if (Math.abs(dx) < 1e-6) continue;
      const s = (x - sg.a[0]) / dx;
      if (s < 0 || s > 1) continue;
      blocks.push(sg.a[1] + s * (sg.b[1] - sg.a[1]));
    }
    for (let j = 0; j < DOT_PER_ROW; j++) {
      const u = j / DOT_PER_ROW + 0.618 * k + (0.4 * t) / 2.96;
      const y = 0.24 + 2.96 * (u - Math.floor(u));
      let show = true;
      for (const ys of blocks) if (y > ys - 0.05) show = false;
      if (show) {
        for (const sg of segs) {
          if (distSeg(x, y, sg.a, sg.b) < 0.045 || Math.hypot(x - sg.p[0], y - sg.p[1]) < 0.065) {
            show = false;
            break;
          }
        }
      }
      dots.push({ x, y, show });
    }
  }
  return { theta, arms, dots };
}

function distSeg(px: number, py: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
