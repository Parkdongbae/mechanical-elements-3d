// 「신경망 가르치기」 도로: 직선과 원호를 이어 만든 중심선(곡률이 정확히 정해진 길).
// 순수 계산만 — three 없이 쓴다(시험 스크립트에서도 돌린다).

export interface TrackPt {
  x: number;
  z: number;
  /** 진행 방향(rad, 0 = +z, 늘면 왼쪽으로 돈다) */
  th: number;
  /** 곡률(1/m, + = 왼쪽으로 굽음) */
  k: number;
  /** 시작점부터의 길이(m) */
  s: number;
}

/** [길이 m, 곡률 1/m] */
export type Seg = [number, number];

const D = Math.PI / 180;

/** 왼쪽 45° → 오른쪽 90° → 왼쪽 45°: 옆으로 볼록 튀어나왔다 돌아오는 굽은 길(방향 변화 0) */
export function chicane(ra: number, rb: number): Seg[] {
  return [
    [ra * 45 * D, 1 / ra],
    [rb * 90 * D, -1 / rb],
    [ra * 45 * D, 1 / ra]
  ];
}

/** 굽은 길 시험장(닫힌 고리): 직선 + 안쪽으로 굽은 길 + 직선 → 반원 → 직선 + 바깥쪽으로 굽은 길 + 직선 → 반원 */
export function loopSegs(): Seg[] {
  const S = 16;
  const R = 13;
  const inward = chicane(15, 13);
  const outward = inward.map(([l, k]) => [l, -k] as Seg);
  return [[S, 0], ...inward, [S, 0], [R * Math.PI, 1 / R], [S, 0], ...outward, [S, 0], [R * Math.PI, 1 / R]];
}

export class Track {
  readonly pts: TrackPt[] = [];
  readonly length: number;
  readonly ds: number;

  constructor(segs: Seg[], start: { x: number; z: number; th: number }, readonly closed: boolean, ds = 0.25, smooth = 8) {
    this.ds = ds;
    // 곡률 열(구간마다 계단) → 이동 평균으로 부드럽게(직선→원호가 갑자기 바뀌지 않게, 실제 도로의 완화 곡선처럼)
    const raw: number[] = [];
    for (const [len, k] of segs) {
      const n = Math.max(1, Math.round(len / ds));
      for (let i = 0; i < n; i++) raw.push(k);
    }
    const N = raw.length;
    const half = Math.round(smooth / 2 / ds);
    let ks = raw;
    for (let pass = 0; pass < 2 && half > 0; pass++) {
      const out = new Array<number>(N);
      for (let i = 0; i < N; i++) {
        let sum = 0;
        let c = 0;
        for (let j = -half; j <= half; j++) {
          let q = i + j;
          if (closed) q = ((q % N) + N) % N;
          else if (q < 0 || q >= N) continue;
          sum += ks[q]!;
          c++;
        }
        out[i] = sum / c;
      }
      ks = out;
    }
    const segLen = segs.reduce((a, [l]) => a + l, 0);
    const h = segLen / N;
    let { x, z, th } = start;
    let s = 0;
    this.pts.push({ x, z, th, k: ks[0] ?? 0, s });
    for (let i = 0; i < N; i++) {
      const k = ks[i]!;
      th += (k * h) / 2;
      x += Math.sin(th) * h;
      z += Math.cos(th) * h;
      th += (k * h) / 2;
      s += h;
      this.pts.push({ x, z, th, k: ks[(i + 1) % N]!, s });
    }
    if (closed) {
      // 부드럽게 하며 생긴 작은 어긋남(수십 cm)을 길이에 고르게 나눠 고리를 닫는다
      const end = this.pts.pop()!;
      const gx = end.x - start.x;
      const gz = end.z - start.z;
      for (const p of this.pts) {
        p.x -= (gx * p.s) / s;
        p.z -= (gz * p.s) / s;
      }
    }
    this.length = s;
  }

  get count(): number {
    return this.pts.length;
  }

  pt(i: number): TrackPt {
    const n = this.pts.length;
    return this.pts[this.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  }

  /** 가장 가까운 중심선 점 번호. hint 가 있으면 그 둘레만 찾는다 */
  nearest(x: number, z: number, hint = -1): number {
    const n = this.pts.length;
    let best = 0;
    let bd = Infinity;
    if (hint < 0) {
      for (let i = 0; i < n; i++) {
        const p = this.pts[i]!;
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    }
    const W = 120;
    for (let j = -W; j <= W; j++) {
      let i = hint + j;
      if (this.closed) i = ((i % n) + n) % n;
      else if (i < 0 || i >= n) continue;
      const p = this.pts[i]!;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  /** i 에서 앞쪽 a~b m 사이 곡률 평균(「앞쪽 굽음」) */
  kAhead(i: number, a = 1, b = 7): number {
    const i0 = Math.round(a / this.ds);
    const i1 = Math.round(b / this.ds);
    let sum = 0;
    let c = 0;
    for (let j = i0; j <= i1; j += 2) {
      sum += this.pt(i + j).k;
      c++;
    }
    return sum / Math.max(1, c);
  }
}
