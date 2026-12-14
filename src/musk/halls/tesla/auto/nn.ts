// 아주 작은 신경망(입력 3 → 숨은 칸 H개(tanh) → 출력 1(tanh)). 브라우저에서 실제로 학습한다(Adam, 전체 묶음).

export interface Sample {
  x: [number, number, number];
  /** 조향각 / 최대 조향각(−1…1) */
  y: number;
}

/** 시드가 같으면 늘 같은 처음 가중치(학생마다 결과가 같게) */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class TinyNet {
  readonly nIn = 3;
  readonly nH: number;
  /** w1[h][i], b1[h], w2[h], b2 */
  w1: number[][] = [];
  b1: number[] = [];
  w2: number[] = [];
  b2 = 0;
  /** 마지막 forward 의 숨은 칸 값(그림용) */
  hAct: number[] = [];
  epochs = 0;
  private m: number[] = [];
  private v: number[] = [];
  private t = 0;

  constructor(nH = 8, seed = 7) {
    this.nH = nH;
    this.reset(seed);
  }

  reset(seed = 7): void {
    const r = rng(seed);
    const sm = (k: number): number => (r() * 2 - 1) * k;
    this.w1 = Array.from({ length: this.nH }, () => Array.from({ length: this.nIn }, () => sm(0.5)));
    this.b1 = Array.from({ length: this.nH }, () => sm(0.1));
    this.w2 = Array.from({ length: this.nH }, () => sm(0.3));
    this.b2 = 0;
    this.hAct = new Array(this.nH).fill(0);
    const P = this.nH * this.nIn + this.nH * 2 + 1;
    this.m = new Array(P).fill(0);
    this.v = new Array(P).fill(0);
    this.t = 0;
    this.epochs = 0;
  }

  forward(x: readonly number[]): number {
    let o = this.b2;
    for (let h = 0; h < this.nH; h++) {
      const w = this.w1[h]!;
      const a = Math.tanh(w[0]! * x[0]! + w[1]! * x[1]! + w[2]! * x[2]! + this.b1[h]!);
      this.hAct[h] = a;
      o += this.w2[h]! * a;
    }
    return Math.tanh(o);
  }

  /** 평균 제곱 오차 */
  loss(data: readonly Sample[]): number {
    if (!data.length) return 0;
    let L = 0;
    for (const d of data) L += (this.forward(d.x) - d.y) ** 2;
    return L / data.length;
  }

  /** 전체 데이터로 한 번 배우기(Adam). 배우기 전 오차를 돌려준다 */
  epoch(data: readonly Sample[], lr = 0.03): number {
    const n = data.length;
    if (!n) return 0;
    const H = this.nH;
    const gW1 = Array.from({ length: H }, () => [0, 0, 0]);
    const gB1 = new Array(H).fill(0);
    const gW2 = new Array(H).fill(0);
    let gB2 = 0;
    let L = 0;
    const a = new Array(H).fill(0);
    for (const d of data) {
      let z = this.b2;
      for (let h = 0; h < H; h++) {
        const w = this.w1[h]!;
        a[h] = Math.tanh(w[0]! * d.x[0] + w[1]! * d.x[1] + w[2]! * d.x[2] + this.b1[h]!);
        z += this.w2[h]! * a[h];
      }
      const o = Math.tanh(z);
      const err = o - d.y;
      L += err * err;
      const dz = ((2 * err) / n) * (1 - o * o);
      gB2 += dz;
      for (let h = 0; h < H; h++) {
        gW2[h] += dz * a[h];
        const dh = dz * this.w2[h]! * (1 - a[h] * a[h]);
        gB1[h] += dh;
        const g = gW1[h]!;
        g[0]! += dh * d.x[0];
        g[1]! += dh * d.x[1];
        g[2]! += dh * d.x[2];
      }
    }
    // Adam
    this.t++;
    const b1 = 0.9;
    const b2 = 0.999;
    const c1 = 1 - Math.pow(b1, this.t);
    const c2 = 1 - Math.pow(b2, this.t);
    let p = 0;
    const upd = (g: number): number => {
      this.m[p] = b1 * this.m[p]! + (1 - b1) * g;
      this.v[p] = b2 * this.v[p]! + (1 - b2) * g * g;
      const step = (lr * (this.m[p]! / c1)) / (Math.sqrt(this.v[p]! / c2) + 1e-8);
      p++;
      return step;
    };
    for (let h = 0; h < H; h++) {
      const w = this.w1[h]!;
      for (let i = 0; i < 3; i++) w[i]! -= upd(gW1[h]![i]!);
      this.b1[h]! -= upd(gB1[h]);
      this.w2[h]! -= upd(gW2[h]);
    }
    this.b2 -= upd(gB2);
    this.epochs++;
    return L / n;
  }
}
