// 변조 체험의 물결 계산(화면 그림용 단순한 모형) — 소리 물결을 운반파에 싣고, 잡음을 더한 뒤, 받아서 되찾아 본다.
// 높낮이(폭)로 싣기: 소리에 따라 전파의 높이가 바뀜 → 받는 쪽은 전파의 높이를 읽음(잡음이 높이를 바로 흔듦).
// 촘촘함으로 싣기: 소리에 따라 전파의 촘촘함(주파수)이 바뀜 → 받는 쪽은 촘촘함의 변화를 읽음(높이의 흔들림은 걸러짐).
// 화면의 한 칸은 아주 짧은 순간을 늘려 그린 그림이에요(물결 수·잡음 세기는 체험용).

export const NS = 512;
/** 화면 한 칸 안에 들어가는 운반파 물결 수(체험용) */
export const CARRIER = 48;
/** 소리 높이별 화면 안 물결 수(낮은 소리 2, 높은 소리 4) */
export const TONE_CYCLES = { low: 2, high: 4 } as const;
export type Tone = keyof typeof TONE_CYCLES;
/** 높낮이로 싣기의 변조 깊이, 촘촘함으로 싣기의 흔들림 폭(물결 수) */
const AM_DEPTH = 0.7;
const FM_DEV = 22;

export interface ModSim {
  msg: Float32Array;
  am: Float32Array;
  fm: Float32Array;
  amRec: Float32Array;
  fmRec: Float32Array;
  /** 되찾은 소리와 원래 소리의 차이(0 = 같음, 약 1 = 알아듣기 어려움) */
  amErr: number;
  fmErr: number;
}

function rnd(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gauss(r: () => number): number {
  let a = 0;
  for (let i = 0; i < 6; i++) a += r();
  return (a - 3) / 0.7071;
}

/** 한 바퀴 이어진 칸(화면 양 끝이 이어짐)에서 이동 평균 */
function boxcar(x: Float32Array, w: number): Float32Array {
  const n = x.length;
  const out = new Float32Array(n);
  const h = w >> 1;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -h; k <= h; k++) s += x[(i + k + n) % n]!;
    out[i] = s / (2 * h + 1);
  }
  return out;
}

/** noise: 0~1(잡음 손잡이), seed: 잡음 모양 */
export function simulate(tone: Tone, noise: number, seed = 7): ModSim {
  const f = TONE_CYCLES[tone];
  const msg = new Float32Array(NS);
  const am = new Float32Array(NS);
  const fm = new Float32Array(NS);
  const r = rnd(seed);
  const sigma = noise * 0.55;
  const nz = new Float32Array(NS);
  for (let i = 0; i < NS; i++) nz[i] = gauss(r) * sigma;
  for (let i = 0; i < NS; i++) {
    const x = i / NS;
    const m = Math.sin(2 * Math.PI * f * x);
    msg[i] = m;
    am[i] = (1 + AM_DEPTH * m) * Math.sin(2 * Math.PI * CARRIER * x) + nz[i]!;
    const ph = 2 * Math.PI * CARRIER * x + (2 * Math.PI * FM_DEV / (2 * Math.PI * f)) * (1 - Math.cos(2 * Math.PI * f * x));
    fm[i] = Math.sin(ph) + nz[i]!;
  }
  const W = Math.round(NS / CARRIER); // 운반파 한 물결의 칸 수(약 13)
  const demod = (s: Float32Array, w: number): { I: Float32Array; Q: Float32Array } => {
    const a = new Float32Array(NS);
    const b = new Float32Array(NS);
    for (let i = 0; i < NS; i++) {
      const x = i / NS;
      a[i] = 2 * s[i]! * Math.sin(2 * Math.PI * CARRIER * x);
      b[i] = 2 * s[i]! * Math.cos(2 * Math.PI * CARRIER * x);
    }
    return { I: boxcar(boxcar(a, w), w), Q: boxcar(boxcar(b, w), w) };
  };
  // 높낮이로 싣기: 전파의 높이(포락선)를 읽는다
  const a = demod(am, W);
  const amRec = new Float32Array(NS);
  const amRaw = new Float32Array(NS);
  for (let i = 0; i < NS; i++) amRaw[i] = (Math.hypot(a.I[i]!, a.Q[i]!) - 1) / AM_DEPTH;
  amRec.set(boxcar(boxcar(amRaw, 12), 12));
  // 촘촘함으로 싣기: 위상이 돌아가는 빠르기(촘촘함의 변화)를 읽는다 — 높이는 보지 않으므로 높이의 흔들림이 걸러진다
  const d = demod(fm, Math.max(3, W >> 1));
  const ph = new Float32Array(NS);
  for (let i = 0; i < NS; i++) ph[i] = Math.atan2(d.Q[i]!, d.I[i]!);
  const fmRaw = new Float32Array(NS);
  const k = 4;
  for (let i = 0; i < NS; i++) {
    const i0 = (i - k + NS) % NS;
    const i1 = (i + k) % NS;
    let dp = ph[i1]! - ph[i0]!;
    while (dp > Math.PI) dp -= 2 * Math.PI;
    while (dp < -Math.PI) dp += 2 * Math.PI;
    // 위상 변화 → 촘촘함 변화(물결 수) → 소리 크기로 환산
    fmRaw[i] = dp / (2 * k) / (1 / NS) / (2 * Math.PI) / FM_DEV;
  }
  const fmRec = boxcar(boxcar(fmRaw, 12), 12);
  const err = (rec: Float32Array): number => {
    let e = 0;
    let n = 0;
    for (let i = 0; i < NS; i++) {
      const dd = rec[i]! - msg[i]!;
      e += dd * dd;
      n++;
    }
    return Math.sqrt(e / n);
  };
  return { msg, am, fm, amRec, fmRec, amErr: err(amRec), fmErr: err(fmRec) };
}
