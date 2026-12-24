// 첫째 구역 계산 모음(화면·3D 와 상관없는 순수 계산 — scripts/tech-net-bits-selfcheck.mjs 가 이것만 불러 검사한다).
// import 가 없다(노드가 그대로 읽을 수 있게).

// ───────── 이진수(아스키) ─────────

/** 자리값(왼쪽 → 오른쪽). 7개의 비트 */
export const PLACES = [64, 32, 16, 8, 4, 2, 1] as const;

/** 번호 n(0~127)을 켜짐(true)·꺼짐(false) 일곱 칸으로 */
export function bitsOf(n: number): boolean[] {
  return PLACES.map((p) => (n & p) !== 0);
}

/** 켠 전구의 자리값을 더한 수 */
export function sumOf(bits: boolean[]): number {
  let s = 0;
  bits.forEach((b, i) => {
    if (b) s += PLACES[i]!;
  });
  return s;
}

/** 글자로 보이는 번호(아스키 32~126)면 그 글자, 아니면 null */
export function charOf(n: number): string | null {
  return n >= 32 && n <= 126 ? String.fromCharCode(n) : null;
}

/** 영어 글자 하나의 번호(아스키). 영어 글자·숫자·기호(0~127)가 아니면 null */
export function codeOf(ch: string): number | null {
  if (ch.length !== 1) return null;
  const n = ch.charCodeAt(0);
  return n <= 127 ? n : null;
}

// ───────── 소리 표본 뜨기 ─────────

/** 체험용 소리: 낮은 물결 하나에 높은 물결 하나를 얹은 부드러운 소리(진동수 Hz, 크기, 시작 위상) */
export const TONE = [
  { f: 200, a: 0.62, p: 0 },
  { f: 600, a: 0.28, p: 0.6 }
] as const;
/** 이 소리에서 가장 높은 진동수(Hz) */
export const TONE_MAX = 600;
/** 화면에 보이는 시간 길이(초) */
export const WINDOW = 0.01;
/** 표본 수 손잡이 단계(1초에 몇 번) — 전화 8,000번·시디 44,100번이 들어 있다 */
export const RATES = [400, 800, 1200, 2000, 3000, 4000, 8000, 16000, 44100] as const;
/** 비트 수 손잡이 단계 — 전화 8비트·시디 16비트가 들어 있다 */
export const BITS = [1, 2, 3, 4, 6, 8, 16] as const;
/** 「원래 소리와 거의 같아요」 기준(어긋남이 이보다 작으면 성공 — 체험용 숫자) */
export const GAP_OK = 0.15;

/** 원래 소리 물결(−1 ~ 1) */
export function wave(t: number): number {
  let v = 0;
  for (const p of TONE) v += p.a * Math.sin(2 * Math.PI * p.f * t + p.p);
  return v;
}

/** 값을 bits 비트(2^bits 단계)로 나눈 단계 값(−1 ~ 1) */
export function quantize(v: number, bits: number): number {
  const L = 2 ** bits;
  const i = Math.round(((Math.min(1, Math.max(-1, v)) + 1) / 2) * (L - 1));
  return (i / (L - 1)) * 2 - 1;
}

/** t 초에서 다시 만든 계단 물결의 값(표본 사이에는 앞 표본의 값을 그대로) */
export function stairs(t: number, rate: number, bits: number): number {
  const k = Math.floor(t * rate + 1e-9);
  return quantize(wave(k / rate), bits);
}

/** 원래 물결과 계단 물결이 얼마나 어긋나는지(0 = 같음). 보이는 구간 전체의 제곱 평균 차이 ÷ 원래 물결의 크기 */
export function gap(rate: number, bits: number, n = 1200): number {
  let e = 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * WINDOW;
    const o = wave(t);
    e += (o - stairs(t, rate, bits)) ** 2;
    s += o * o;
  }
  return Math.sqrt(e / s);
}

/** 어긋남이 큰 까닭: 표본이 적어서인지(rate), 단계가 적어서인지(bits) */
export function gapCause(rate: number, bits: number): 'rate' | 'bits' {
  const byRate = gap(rate, 16);
  const byBits = gap(44100, bits);
  return byRate >= byBits ? 'rate' : 'bits';
}

/** 구간 i(0 ~ n−1)가 크게 어긋나 「놓친 구간」인가 */
export function missed(rate: number, bits: number, n: number): boolean[] {
  const out: boolean[] = [];
  for (let i = 0; i < n; i++) {
    let m = 0;
    const sub = 12;
    for (let j = 0; j < sub; j++) {
      const t = ((i + (j + 0.5) / sub) / n) * WINDOW;
      m = Math.max(m, Math.abs(wave(t) - stairs(t, rate, bits)));
    }
    out.push(m > 0.3);
  }
  return out;
}

/** 소리로 들려 줄 샘플(재생 표본율 sr 로 sec 초). sampled 가 true 면 계단 물결, 아니면 원래 물결 */
export function render(sr: number, sec: number, sampled: boolean, rate: number, bits: number): Float32Array {
  const n = Math.floor(sr * sec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] = (sampled ? stairs(t, rate, bits) : wave(t)) * 0.5;
  }
  return out;
}

// ───────── 짝수 맞춤 비트 ─────────

/** 1의 개수 */
export function ones(bits: boolean[]): number {
  return bits.reduce((n, b) => n + (b ? 1 : 0), 0);
}

/** 짝수 맞춤 비트(1의 개수를 짝수로 맞추려면 붙일 값) */
export function parityOf(data: boolean[]): boolean {
  return ones(data) % 2 === 1;
}

/** 줄 하나(데이터 일곱 칸 + 맞춤 한 칸)에서 경고등이 켜지는가(1의 개수가 홀수) */
export function rowAlarm(row: boolean[]): boolean {
  return ones(row) % 2 === 1;
}

/**
 * 줄·칸 양쪽 맞춤 판: rows 줄 × 8칸(앞 7칸 데이터, 마지막 칸이 줄 맞춤) + 맨 아래 줄(칸 맞춤 줄).
 * 경고가 켜진 줄들·칸들을 돌려준다.
 */
export function gridAlarms(cells: boolean[][]): { rows: number[]; cols: number[] } {
  const rows: number[] = [];
  const cols: number[] = [];
  cells.forEach((r, i) => {
    if (ones(r) % 2 === 1) rows.push(i);
  });
  const w = cells[0]?.length ?? 0;
  for (let c = 0; c < w; c++) {
    let n = 0;
    for (const r of cells) if (r[c]) n++;
    if (n % 2 === 1) cols.push(c);
  }
  return { rows, cols };
}

/** 맞춤 칸을 모두 맞게 채운 판(데이터 rows × 7 → 맞춤 한 칸씩 붙이고 맨 아래에 칸 맞춤 줄 한 개) */
export function fillGrid(data: boolean[][]): boolean[][] {
  const out = data.map((r) => [...r, parityOf(r)]);
  const w = out[0]?.length ?? 0;
  const last: boolean[] = [];
  for (let c = 0; c < w; c++) last.push(out.reduce((n, r) => n + (r[c] ? 1 : 0), 0) % 2 === 1);
  out.push(last);
  return out;
}
