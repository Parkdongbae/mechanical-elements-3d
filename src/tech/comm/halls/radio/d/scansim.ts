// 「그림을 줄로 나누어 보내기」 계산(화면 그림용 단순한 모형).
// 보내는 쪽: 그림을 N줄로 나누어 줄마다 밝기를 순서대로 신호로 보낸다(한 줄 = 구멍 하나가 훑은 것).
// 받는 쪽: 원판이 보내는 쪽의 ρ 배 빠르기로 돌며, 받은 신호를 N칸씩 끊어 줄로 쌓는다.
//   ρ = 1 이면 구멍 자리가 서로 맞아 그림이 서고, 조금이라도 다르면 줄이 한 칸씩 밀려 기울고(줄마다 N(1/ρ−1)칸), 한 장이 끝날 때마다 위아래로 흘러간다.
// 줄 수 8·16은 연습용, 30은 닙코 원판 구멍 수(베어드 받는 쪽 원판)에 맞춘 값이다.

export const LINES = [8, 16, 30] as const;
/** 원본 그림 한 변(점) */
export const SRC = 60;

/** 단순한 흑백 그림(집·해·땅) — 밝기 0~1 */
export function source(): Float32Array {
  const a = new Float32Array(SRC * SRC);
  const set = (x: number, y: number, v: number): void => {
    if (x >= 0 && x < SRC && y >= 0 && y < SRC) a[y * SRC + x] = v;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, v: number): void => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, v);
  };
  rect(0, 0, SRC, SRC, 0.08);
  // 땅
  rect(0, 50, SRC, SRC, 0.38);
  // 해
  for (let y = 0; y < SRC; y++)
    for (let x = 0; x < SRC; x++) {
      const d = Math.hypot(x - 48, y - 11);
      if (d < 6.5) set(x, y, 1);
    }
  // 집 몸통
  rect(12, 28, 40, 50, 0.82);
  // 지붕(삼각형)
  for (let y = 14; y < 28; y++) {
    const half = ((y - 14) / 14) * 19;
    for (let x = Math.round(26 - half); x <= Math.round(26 + half); x++) set(x, y, 0.55);
  }
  // 문·창
  rect(23, 36, 30, 50, 0.1);
  rect(14, 32, 20, 38, 0.1);
  rect(33, 32, 38, 38, 0.1);
  return a;
}

/** 원본을 N×N 줄로 나눈 밝기(칸 안 평균) */
export function lines(src: Float32Array, n: number): Float32Array {
  const out = new Float32Array(n * n);
  const k = SRC / n;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let s = 0;
      let cnt = 0;
      for (let y = Math.floor(r * k); y < Math.floor((r + 1) * k); y++)
        for (let x = Math.floor(c * k); x < Math.floor((c + 1) * k); x++) {
          s += src[y * SRC + x]!;
          cnt++;
        }
      out[r * n + c] = cnt ? s / cnt : 0;
    }
  return out;
}

/**
 * 받는 쪽 한 장: rho = 받는 원판 빠르기 ÷ 보내는 원판 빠르기, frame = 몇 번째 장(어긋나면 장마다 흘러감)
 * 돌려주는 것: N×N 밝기(받은 신호를 N칸씩 끊어 쌓은 것)
 */
export function receive(sig: Float32Array, n: number, rho: number, frame: number): Float32Array {
  const total = n * n;
  const out = new Float32Array(total);
  const drift = frame * total * (1 / rho - 1);
  for (let q = 0; q < total; q++) {
    let s = Math.round(q / rho + drift);
    s = ((s % total) + total) % total;
    out[q] = sig[s]!;
  }
  return out;
}

/** 어긋난 정도(0 = 맞음): 한 줄을 지나며 밀리는 칸 수 */
export function slantPerLine(n: number, rho: number): number {
  return n * (1 / rho - 1);
}

/** 두 N×N 그림이 같은가(오차 평균) */
export function diff(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - b[i]!);
  return s / a.length;
}
