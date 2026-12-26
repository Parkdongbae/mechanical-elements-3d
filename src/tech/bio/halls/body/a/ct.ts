// 컴퓨터 단층 촬영 셈 — 통 속 그림(64×64)을 여러 방향에서 그림자로 찍고(막힌 정도의 합), 걸러서 되돌려 겹쳐 단면을 다시 그린다(거른 뒤 되비추기).
// 그림을 짐작해 꾸미지 않고 실제로 셈한다: 방향이 하나면 줄무늬, 늘어날수록 또렷해진다.

export const S = 64;
/** 통 속에 든 것 셋: 가 = 큰 동그라미와 작은 동그라미, 나 = 세모, 다 = 속이 빈 네모. x·y 는 −1~1, turn = 돌린 각 */
export function inside(kind: number, x0: number, y0: number, turn: number): number {
  const x = x0 * Math.cos(turn) + y0 * Math.sin(turn);
  const y = -x0 * Math.sin(turn) + y0 * Math.cos(turn);
  if (kind === 0) return Math.hypot(x + 0.25, y + 0.08) < 0.36 || Math.hypot(x - 0.42, y - 0.28) < 0.19 ? 1 : 0;
  if (kind === 1) return y > -0.42 && y < 0.62 - Math.abs(x) * 1.75 ? 1 : 0;
  const m = Math.max(Math.abs(x), Math.abs(y));
  return m < 0.54 && m > 0.3 ? 1 : 0;
}

export function phantom(kind: number, turn: number): Float32Array {
  const a = new Float32Array(S * S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      // 칸마다 네 점을 재어 테를 부드럽게
      let v = 0;
      for (const [p, q] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) v += inside(kind, ((i + p) / S) * 2 - 1, 1 - ((j + q) / S) * 2, turn) / 4;
      a[j * S + i] = v;
    }
  return a;
}

/** 각 ang 방향에서 찍은 그림자(받는 칸 S 개) */
function shadow(im: Float32Array, ang: number): Float32Array {
  const out = new Float32Array(S);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const v = im[j * S + i]!;
      if (!v) continue;
      const u = (i - S / 2 + 0.5) * c + (S / 2 - j - 0.5) * s + S / 2 - 0.5;
      const k = Math.floor(u);
      const f = u - k;
      if (k >= 0 && k < S) out[k]! += v * (1 - f);
      if (k + 1 >= 0 && k + 1 < S) out[k + 1]! += v * f;
    }
  return out;
}

/** 거르기(Ram-Lak 꼴) */
function ramp(p: Float32Array): Float32Array {
  const out = new Float32Array(S);
  for (let i = 0; i < S; i++) {
    let v = p[i]! / 4;
    for (let k = 0; k < S; k++) {
      const n = i - k;
      if (n % 2) v -= p[k]! / (Math.PI * Math.PI * n * n);
    }
    out[i] = v;
  }
  return out;
}

/** n 방향 가운데 앞의 m 방향까지 모은 단면(0~1 로 맞춘 값) */
export function rebuild(im: Float32Array, n: number, m: number): Float32Array {
  const out = new Float32Array(S * S);
  for (let a = 0; a < m; a++) {
    const ang = (a / n) * Math.PI;
    const q = ramp(shadow(im, ang));
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const u = (i - S / 2 + 0.5) * c + (S / 2 - j - 0.5) * s + S / 2 - 0.5;
        const k = Math.floor(u);
        if (k < 0 || k + 1 >= S) continue;
        const f = u - k;
        out[j * S + i]! += q[k]! * (1 - f) + q[k + 1]! * f;
      }
  }
  let hi = 1e-6;
  for (const v of out) hi = Math.max(hi, v);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, out[i]! / hi);
  return out;
}
