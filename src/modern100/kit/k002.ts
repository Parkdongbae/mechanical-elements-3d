// 002 회오리 청소기 — 점의 식(모두 시각만의 닫힌 식, three 를 쓰지 않아 노드에서도 검산할 수 있다).
// 설계표 docs/modern100-sheets/002.md 「동작」. 좌표: 통의 축 x = CX, z = 0. 통 둘레의 각 β(도)는 위에서 보아 +x 에서 반시계:
// 점 = (CX + r·cos β, y, −r·sin β). 공기는 위에서 보아 시계 방향(β 가 줄어든다).
export const CX = 0.45;
export const T = 10;
export const N_AIR = 96;
export const N_DUST = 36;
export const N_FINE = 14;

const PI = Math.PI;
export const frac = (x: number): number => x - Math.floor(x);
const S = (s: number): number => s * s * (3 - 2 * s);
const mix = (a: number, b: number, s: number): number => a + (b - a) * s;
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const h1 = (k: number): number => frac((k + 0.5) * 0.618034);
export const h2 = (k: number): number => frac((k + 0.5) * 0.754878);
export const h3 = (k: number): number => frac((k + 0.5) * 0.56984);

/** 통 안쪽 반지름: 원통부(y ≥ 1.50)는 0.62, 원뿔은 0.24 → 0.62 */
export const Rw = (y: number): number => (y >= 1.5 ? 0.62 : 0.24 + (0.38 * (y - 0.72)) / 0.78);

export const B1 = -846;
export const B2 = -1056;
export const B3 = -1956;

// ───────────── 호스 길(z = −0.51 평면) ─────────────
interface Seg {
  len: number;
  /** 0 이면 비킴 없음, 1 이면 완전, 'ramp' 면 구간 안에서 S(s) */
  w: 0 | 1 | 'ramp';
  line?: { x0: number; y0: number; dx: number; dy: number; nx: number; ny: number };
  arc?: { cx: number; cy: number; r: number; a0: number; a1: number };
}
const SEG: Seg[] = [
  { len: 0.44, w: 0, line: { x0: -2.02, y0: 0.2, dx: 1, dy: 0, nx: 0, ny: 1 } },
  { len: Math.hypot(0.03, 0.14), w: 'ramp', line: { x0: -1.58, y0: 0.2, dx: 0.03 / Math.hypot(0.03, 0.14), dy: 0.14 / Math.hypot(0.03, 0.14), nx: -1, ny: 0 } },
  { len: 1.11, w: 1, line: { x0: -1.55, y0: 0.34, dx: 0, dy: 1, nx: -1, ny: 0 } },
  { len: (PI / 2) * 0.4, w: 1, arc: { cx: -1.15, cy: 1.45, r: 0.4, a0: PI, a1: PI / 2 } },
  { len: 1.6, w: 1, line: { x0: -1.15, y0: 1.85, dx: 1, dy: 0, nx: 0, ny: 1 } }
];
export const HOSE_LEN = SEG.reduce((a, s) => a + s.len, 0);
export const HOSE_Z = -0.51;

/** 호스 길 위 d(0 ~ HOSE_LEN) 의 중심선 점·법선·비킴 비율. out = [x, y, nx, ny, w] */
export function hoseFrame(d: number, out: number[]): void {
  let rest = Math.max(0, Math.min(HOSE_LEN, d));
  let i = 0;
  while (i < SEG.length - 1 && rest > SEG[i]!.len) {
    rest -= SEG[i]!.len;
    i++;
  }
  const sg = SEG[i]!;
  const u = Math.min(1, rest / sg.len);
  if (sg.line) {
    out[0] = sg.line.x0 + sg.line.dx * sg.len * u;
    out[1] = sg.line.y0 + sg.line.dy * sg.len * u;
    out[2] = sg.line.nx;
    out[3] = sg.line.ny;
  } else {
    const a = sg.arc!;
    const th = mix(a.a0, a.a1, u);
    out[2] = Math.cos(th);
    out[3] = Math.sin(th);
    out[0] = a.cx + a.r * out[2];
    out[1] = a.cy + a.r * out[3];
  }
  out[4] = sg.w === 'ramp' ? S(u) : sg.w;
}

const FR = [0, 0, 0, 0, 0];
/** 호스 길을 따라 d(0 ~ HOSE_LEN) 만큼 간 자리. 관 안에서 (en, ez) 만큼 비킨다. out = [x, y, z] */
export function hoseAt(d: number, en: number, ez: number, out: number[]): void {
  hoseFrame(d, FR);
  const w = FR[4]!;
  out[0] = FR[0]! + FR[2]! * en * w;
  out[1] = FR[1]! + FR[3]! * en * w;
  out[2] = HOSE_Z - ez * w;
}

/** 호스 길에서 세 번째 구간(세로)이 시작하는 길이 — 호스 몸통이 시작하는 곳(머리 윗판 위) */
export const HOSE_BODY_D0 = SEG[0]!.len + SEG[1]!.len;

const toWorld = (r: number, betaDeg: number, y: number, out: number[]): void => {
  const b = (betaDeg * PI) / 180;
  out[0] = CX + r * Math.cos(b);
  out[1] = y;
  out[2] = -r * Math.sin(b);
};

// ───────────── 공기 ─────────────
export interface AirP {
  en: number;
  ez: number;
  y0: number;
  r0: number;
  g: number;
  yt: number;
  rin: number;
  rf: number;
  e: number;
  dB: number;
}
export function airParams(k: number): AirP {
  const a = h1(k);
  const b = h2(k);
  const c = h3(k);
  const en = 0.06 * Math.cos(2 * PI * a);
  const ez = 0.06 * Math.sin(2 * PI * a);
  const e = [5, 15, 25, 35][k % 4]!;
  let dB = mod(B3 - e, 360);
  if (dB < 90) dB += 360;
  return { en, ez, y0: 1.85 + en, r0: 0.51 + ez, g: 0.13 + 0.07 * b, yt: 0.92 + 0.4 * c, rin: 0.08 + 0.06 * b, rf: 0.1 + 0.42 * a, e, dB };
}

/** 점이 드나들 때 크기 0 ↔ 1: 처음 0.015, 끝 0.03 */
export const edgeSize = (f: number): number => Math.min(1, f / 0.015) * Math.min(1, (1 - f) / 0.03);

/**
 * 공기 한 점의 자리. out = [x, y, z, 크기, β(도), 구간]. 구간 0 = 호스(들어옴), 1 = 바깥 소용돌이, 2 = 그 뒤(안쪽 소용돌이~배기).
 * f 는 0 ~ 1(되풀이 위치).
 */
export function airPos(p: AirP, f: number, out: number[]): void {
  const w = [0, 0, 0];
  let r = 0;
  let beta = 90;
  let y = 0;
  let zone = 1;
  if (f < 0.22) {
    hoseAt((f / 0.22) * HOSE_LEN, p.en, p.ez, w);
    out[0] = w[0]!;
    out[1] = w[1]!;
    out[2] = w[2]!;
    out[3] = edgeSize(f);
    out[4] = 90;
    out[5] = 0;
    return;
  }
  if (f < 0.54) {
    const s = (f - 0.22) / 0.32;
    y = mix(p.y0, p.yt, Math.pow(s, 1.3));
    r = mix(p.r0, Rw(y) - p.g, S(Math.min(1, s / 0.15)));
    beta = 90 - 360 * (1.7 * s + 0.9 * s * s);
    zone = 1;
  } else if (f < 0.59) {
    const s = (f - 0.54) / 0.05;
    r = mix(Rw(p.yt) - p.g, p.rin, S(s));
    beta = B1 - 210 * s;
    y = p.yt - 0.04 * Math.sin(PI * s);
    zone = 2;
  } else if (f < 0.74) {
    const s = (f - 0.59) / 0.15;
    r = p.rin;
    beta = B2 - 900 * s;
    y = mix(p.yt, 2.16, s);
    zone = 2;
  } else if (f < 0.77) {
    const s = (f - 0.74) / 0.03;
    r = mix(p.rin, p.rf, S(s));
    beta = B3;
    y = mix(2.16, 2.245, s);
    zone = 2;
  } else if (f < 0.8) {
    const s = (f - 0.77) / 0.03;
    r = p.rf;
    beta = B3;
    y = mix(2.245, 2.395, s);
    zone = 2;
  } else if (f < 0.84) {
    const s = (f - 0.8) / 0.04;
    r = mix(p.rf, 0.11, S(Math.min(1, s / 0.6)));
    beta = B3;
    y = mix(2.395, 2.57, S(s));
    zone = 2;
  } else if (f < 0.9) {
    const s = (f - 0.84) / 0.06;
    r = mix(0.11, 0.42, s);
    beta = B3 - p.dB * s;
    y = mix(2.57, 2.65, s);
    zone = 2;
  } else {
    const s = (f - 0.9) / 0.1;
    r = mix(0.42, 1.1, s);
    beta = p.e;
    y = 2.65;
    zone = 2;
  }
  toWorld(r, beta, y, w);
  out[0] = w[0]!;
  out[1] = w[1]!;
  out[2] = w[2]!;
  out[3] = edgeSize(f);
  out[4] = beta;
  out[5] = zone;
}

// ───────────── 굵은 먼지 ─────────────
export interface DustP {
  en: number;
  ez: number;
  y0: number;
  r0: number;
  rb: number;
}
export function dustParams(k: number): DustP {
  const a = h1(k);
  const b = h2(k);
  const en = 0.05 * Math.cos(2 * PI * b);
  const ez = 0.05 * Math.sin(2 * PI * b);
  return { en, ez, y0: 1.85 + en, r0: 0.51 + ez, rb: 0.1 + 0.3 * a };
}

/** 먼지 앉는 높이(쌓인 먼지 윗면 y = 0.41 − 0.30 r 보다 0.015 위, 중심 기준) */
export const dustRest = (rb: number): number => 0.425 - 0.3 * rb;

/** 굵은 먼지 한 점. out = [x, y, z, 크기, β(도), 단계] 단계 0 호스, 1 돌며 내려옴, 2 떨어짐, 3 쌓인 먼지 위, 4 숨김 */
export function dustPos(p: DustP, f: number, out: number[]): void {
  const w = [0, 0, 0];
  if (f < 0.22) {
    hoseAt((f / 0.22) * HOSE_LEN, p.en, p.ez, w);
    out[0] = w[0]!;
    out[1] = w[1]!;
    out[2] = w[2]!;
    out[3] = edgeSize(Math.min(f, 0.5));
    out[4] = 90;
    out[5] = 0;
    return;
  }
  let r: number;
  let beta: number;
  let y: number;
  let size = Math.min(1, f / 0.015);
  let ph = 1;
  if (f < 0.68) {
    const s = (f - 0.22) / 0.46;
    const delta = 360 * (1.6 * s + 0.6 * s * s);
    beta = 90 - delta;
    y = mix(p.y0, 0.74, Math.pow(s, 1.6));
    const cap = Rw(y) - 0.03;
    r = 0.7 * delta >= 80 ? cap : Math.min(cap, p.r0 / Math.cos((0.7 * delta * PI) / 180));
  } else if (f < 0.76) {
    const s = (f - 0.68) / 0.08;
    beta = -702 - 120 * s;
    // 설계표에서 다르게 한 곳: 원뿔 아랫 모서리(r 0.24)에 닿지 않게 먼저 0.19 까지 안쪽으로 모았다가 쌓인 먼지 쪽으로 퍼진다(틈 0.002 → 0.02 이상)
    r = s < 0.35 ? mix(Rw(0.74) - 0.03, 0.19, S(s / 0.35)) : mix(0.19, p.rb, S(clamp01((s - 0.35) / 0.65)));
    y = mix(0.74, dustRest(p.rb), s * s);
    ph = 2;
  } else {
    beta = -822;
    r = p.rb;
    y = dustRest(p.rb);
    ph = 3;
    size = f < 0.86 ? 1 - (f - 0.76) / 0.1 : 0;
    if (f >= 0.86) ph = 4;
  }
  toWorld(r, beta, y, w);
  out[0] = w[0]!;
  out[1] = w[1]!;
  out[2] = w[2]!;
  out[3] = size;
  out[4] = beta;
  out[5] = ph;
}

/** 고운 먼지 한 점(공기 식 그대로, 필터 앞 f = 0.77 에서 멈춤) */
export function finePos(p: AirP, f: number, out: number[]): void {
  const ff = Math.min(f, 0.77);
  airPos(p, ff, out);
  let size = Math.min(1, f / 0.015);
  if (f >= 0.9) size = Math.max(0, 1 - (f - 0.9) / 0.1);
  out[3] = size;
}
