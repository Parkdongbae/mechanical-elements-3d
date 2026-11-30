// 471 호치키스 공기 해머 전용 키트 — 상수 K471, 주기 해 표 table471(), 자세 state471(t)
// 크랭크 핀 각 θ(t) 하나만 시간표. 실린더 높이는 슬라이더-크랭크 식, 해머는 공기 압력·바닥 접촉 식을 푼 주기 해(시간표 아님).
// 설계표 docs/mm507-sheets/471.md 의 치수·식 그대로.

export const K471 = {
  A: [0, 1.45] as [number, number], // 크랭크 축 중심
  R: 0.16, // 크랭크 반지름
  L: 0.5, // 막대 D 길이
  QX: 0.06, // 윗 핀 x
  T: 3, // 한 바퀴 시간
  H: 0.3, // 실린더 반길이 몫(압력 기준 길이)
  TP: 0.06, // 피스톤 두께
  N: 1.2, // 압축 지수
  G: 0.4, // 해머 가속(중력 몫)
  KA: 0.19, // 압력차 몫
  CF: 0.54, // 끌림(감쇠)
  YS: 1.994, // 바닥 접촉 Yp(머리 밑면 = 달군 쇠 윗면 0.734)
} as const;

const TAU = Math.PI * 2;
const NSTEP = 6000;

export interface State471 {
  theta: number; // 크랭크 핀 각(rad)
  P: [number, number]; // 크랭크 핀
  Qy: number; // 윗 핀 높이
  rho: number; // 막대 D 각
  Yc: number; // 실린더 가운데 높이
  vc: number; // 실린더 빠르기
  Yp: number; // 피스톤 높이
  vp: number; // 해머 빠르기
  s: number; // Yp − Yc
  pUp: number; // 위 방 압력(대기압 = 1)
  pDown: number; // 아래 방 압력
  hitTau: number; // (t mod T) − 타격 시각
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;

function thetaAt(t: number): number {
  return Math.PI / 2 - (TAU / K471.T) * t;
}

function qyAt(t: number): number {
  const th = thetaAt(t);
  const px = K471.R * Math.cos(th);
  const py = K471.A[1] + K471.R * Math.sin(th);
  return py + Math.sqrt(K471.L * K471.L - (px - K471.QX) * (px - K471.QX));
}

function ycAt(t: number): number {
  return qyAt(t) + 0.4;
}

/** 방 압력: u = 0.27 − s, l = 0.27 + s (최소 0.01) */
function pressures(s: number): [number, number] {
  const half = K471.H - K471.TP / 2;
  const u = Math.max(half - s, 0.01);
  const l = Math.max(half + s, 0.01);
  return [u < K471.H ? Math.pow(K471.H / u, K471.N) : 1, l < K471.H ? Math.pow(K471.H / l, K471.N) : 1];
}

interface Table471 {
  yp: Float64Array;
  vp: Float64Array;
  hit: number; // 타격 시각(처음 바닥에 닿은 걸음)
}

let cache: Table471 | null = null;

/** 동작 5 의 주기 해 표(모듈에서 한 번만 계산) */
export function table471(): Table471 {
  if (cache !== null) return cache;
  const N = NSTEP;
  const dt = K471.T / N;
  const Y = new Float64Array(N);
  for (let i = 0; i < N; i++) Y[i] = ycAt(i * dt);
  const yp = new Float64Array(N);
  const vp = new Float64Array(N);
  let y = 2.094;
  let v = 0;
  let hit = -1;
  for (let cyc = 0; cyc < 20; cyc++) {
    const last = cyc === 19;
    hit = last ? -1 : hit;
    for (let i = 0; i < N; i++) {
      if (last) {
        yp[i] = y;
        vp[i] = v;
      }
      const vy = (Y[(i + 1) % N]! - Y[(i + N - 1) % N]!) / (2 * dt);
      const [pu, pl] = pressures(y - Y[i]!);
      v += (-K471.G + K471.KA * (pl - pu) - K471.CF * (v - vy)) * dt;
      y += v * dt;
      if (y < K471.YS) {
        y = K471.YS;
        if (last && hit < 0 && v < -0.02) hit = Math.round((i + 1) * dt * 1000) / 1000;
        v = 0;
      }
    }
  }
  cache = { yp, vp, hit: hit > 0 ? hit : 1.661 };
  return cache;
}

/** 타격 시각(표에서 처음 바닥에 닿은 걸음) */
export function hitTime471(): number {
  return table471().hit;
}

/** 시간 t 의 모든 자세(결정적) */
export function state471(t: number): State471 {
  const tb = table471();
  const theta = thetaAt(t);
  const P: [number, number] = [K471.R * Math.cos(theta), K471.A[1] + K471.R * Math.sin(theta)];
  const Qy = qyAt(t);
  const rho = Math.atan2(Qy - P[1], K471.QX - P[0]);
  const Yc = Qy + 0.4;
  const h = 1e-4;
  const vc = (ycAt(t + h) - ycAt(t - h)) / (2 * h);
  const tm = mod(t, K471.T);
  const f = (tm / K471.T) * NSTEP;
  const i0 = Math.floor(f) % NSTEP;
  const i1 = (i0 + 1) % NSTEP;
  const w = f - Math.floor(f);
  const Yp = tb.yp[i0]! * (1 - w) + tb.yp[i1]! * w;
  const vp = tb.vp[i0]! * (1 - w) + tb.vp[i1]! * w;
  const s = Yp - Yc;
  const [pUp, pDown] = pressures(s);
  return { theta, P, Qy, rho, Yc, vc, Yp, vp, s, pUp, pDown, hitTau: tm - tb.hit };
}
