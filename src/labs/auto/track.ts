// 자율주행 실험 — 도시 한 구역을 도는 순환 도로의 기하(중심선·차로·구간).
// 좌표: 1 단위 = 1 m, 위 = +Y. 진행 방향 각 ψ: 앞 = (cos ψ, 0, −sin ψ), 오른쪽 = (sin ψ, 0, cos ψ).
// 차로 위치는 (s, d): s = 중심선을 따라 간 거리, d = 진행 방향 오른쪽(+)으로 벗어난 거리.
// 우리 방향 차로는 d > 0, 맞은편 차로는 d < 0(같은 너비로 거울 대칭).

export const LANE_W = 3.5;
/** 우리 방향 차로 중심 d (0 = 1차로(안쪽), 1 = 2차로, 2 = 3차로(고속 구간에만)) */
export const LANES = [1.9, 5.4, 8.9] as const;
export const LANE_IN = 0.15; // 1차로 안쪽 경계(중앙선 바로 옆)
export const LANE2_OUT = LANE_IN + LANE_W * 2; // 7.15

export const S_HW_END = 440;
export const R_EAST = 75;
export const S_CURVE_END = S_HW_END + Math.PI * R_EAST; // 675.62
export const S_CITY_END = S_CURVE_END + 440; // 1115.62
export const R_WEST = 40;
export const S_W1 = S_CITY_END + (Math.PI / 2) * R_WEST; // 1178.45
export const S_W2 = S_W1 + 70; // 1248.45
export const TRACK_LEN = S_W2 + (Math.PI / 2) * R_WEST; // 1311.28

/** 시내 교차로(중심 s)와 그 x 좌표 */
export const INTERSECTIONS = [S_CURVE_END + 120, S_CURVE_END + 320] as const;
export const CROSS_X = [100, -100] as const;
export const CITY_Z = -150;
export const CROSS_HALF = 7.15; // 교차 도로 반폭
export const STOP_OFF = 13.5; // 교차로 중심에서 정지선까지
/** 횡단보도(진입 쪽): 교차로 중심에서 [8.15, 12.15] 떨어진 띠 */
export const CW_NEAR = 8.15;
export const CW_FAR = 12.15;
/** 3단계 작동 구역(고속 직선 구간) */
export const ODD3: [number, number] = [20, S_HW_END];
/** 4단계 허가 구역(직사각형, 월드 x·z) */
export const GEOFENCE = { x0: -305, x1: 320, z0: -215, z1: 48 };
/** 늘 있는 공사 구간(서쪽 구간, 2차로 막힘) */
export const WORK_FIXED: [number, number] = [S_W1 + 6, S_W2 - 4];
export const TAPER = 30;

export type Section = 'hw' | 'curve' | 'city' | 'west';
export const SECTION_NAME: Record<Section, string> = { hw: '고속 직선 구간', curve: '굽은 길', city: '시내 구간', west: '서쪽 길' };

export interface Pose {
  x: number;
  z: number;
  h: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Track {
  readonly ds = 0.5;
  readonly L = TRACK_LEN;
  readonly n: number;
  readonly xs: Float64Array;
  readonly zs: Float64Array;
  readonly hs: Float64Array; // 펼친 각(누적) — 한 바퀴에 2π 증가
  readonly ks: Float64Array;

  constructor() {
    const segs: { len: number; k: number }[] = [
      { len: S_HW_END, k: 0 },
      { len: Math.PI * R_EAST, k: 1 / R_EAST },
      { len: 440, k: 0 },
      { len: (Math.PI / 2) * R_WEST, k: 1 / R_WEST },
      { len: 70, k: 0 },
      { len: (Math.PI / 2) * R_WEST, k: 1 / R_WEST }
    ];
    const n = Math.round(this.L / this.ds);
    this.n = n;
    this.xs = new Float64Array(n + 1);
    this.zs = new Float64Array(n + 1);
    this.hs = new Float64Array(n + 1);
    this.ks = new Float64Array(n + 1);
    const kAt = (s: number): number => {
      let acc = 0;
      for (const g of segs) {
        if (s < acc + g.len) return g.k;
        acc += g.len;
      }
      return segs[segs.length - 1]!.k;
    };
    let x = -220;
    let z = 0;
    let h = 0;
    const sub = 10;
    for (let i = 0; i <= n; i++) {
      const s = i * this.ds;
      this.xs[i] = x;
      this.zs[i] = z;
      this.hs[i] = h;
      this.ks[i] = kAt(s);
      // 다음 점까지 잘게 나누어 적분(곡선 이음매에서도 정확하게)
      for (let k = 0; k < sub; k++) {
        const ss = s + ((k + 0.5) * this.ds) / sub;
        const kk = kAt(ss);
        const dh = (kk * this.ds) / sub;
        const hm = h + dh / 2;
        x += (Math.cos(hm) * this.ds) / sub;
        z -= (Math.sin(hm) * this.ds) / sub;
        h += dh;
      }
    }
  }

  wrap(s: number): number {
    const L = this.L;
    return ((s % L) + L) % L;
  }

  /** b − a (가장 짧은 쪽, −L/2 ~ L/2) */
  diff(a: number, b: number): number {
    let d = this.wrap(b) - this.wrap(a);
    if (d > this.L / 2) d -= this.L;
    if (d < -this.L / 2) d += this.L;
    return d;
  }

  /** 중심선 위 (s)에서 d만큼 오른쪽 점과 진행 방향 */
  pose(s: number, d: number, out: Pose): Pose {
    const w = this.wrap(s);
    const f = w / this.ds;
    const i = Math.min(this.n - 1, Math.floor(f));
    const t = f - i;
    const x = this.xs[i]! + (this.xs[i + 1]! - this.xs[i]!) * t;
    const z = this.zs[i]! + (this.zs[i + 1]! - this.zs[i]!) * t;
    const h = this.hs[i]! + (this.hs[i + 1]! - this.hs[i]!) * t;
    out.x = x + Math.sin(h) * d;
    out.z = z + Math.cos(h) * d;
    out.h = h;
    return out;
  }

  heading(s: number): number {
    const w = this.wrap(s);
    const f = w / this.ds;
    const i = Math.min(this.n - 1, Math.floor(f));
    const t = f - i;
    return this.hs[i]! + (this.hs[i + 1]! - this.hs[i]!) * t;
  }

  curvature(s: number): number {
    const i = Math.min(this.n, Math.round(this.wrap(s) / this.ds));
    return this.ks[i]!;
  }

  /** 월드 점 → (s, d). hint 근처(±60 m)에서만 찾는다(빠르고 갈림 없이) */
  project(x: number, z: number, hint: number): { s: number; d: number } {
    const n = this.n;
    const c = Math.round(this.wrap(hint) / this.ds);
    let best = -1;
    let bestD = Infinity;
    for (let k = -120; k <= 120; k++) {
      const i = (((c + k) % n) + n) % n;
      const dx = x - this.xs[i]!;
      const dz = z - this.zs[i]!;
      const dd = dx * dx + dz * dz;
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    // 이웃 구간에 수선의 발을 내려 매끈하게
    const h = this.hs[best]!;
    const fx = Math.cos(h);
    const fz = -Math.sin(h);
    const dx = x - this.xs[best]!;
    const dz = z - this.zs[best]!;
    const along = dx * fx + dz * fz;
    const d = dx * Math.sin(h) + dz * Math.cos(h);
    return { s: this.wrap(best * this.ds + along), d };
  }

  /** 전체 다시 찾기(순간 이동 뒤) */
  projectGlobal(x: number, z: number): { s: number; d: number } {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.n; i += 4) {
      const dx = x - this.xs[i]!;
      const dz = z - this.zs[i]!;
      const dd = dx * dx + dz * dz;
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    return this.project(x, z, best * this.ds);
  }
}

export function sectionOf(s: number): Section {
  if (s < S_HW_END) return 'hw';
  if (s < S_CURVE_END) return 'curve';
  if (s < S_CITY_END) return 'city';
  return 'west';
}

/** 제한 속도(km/h) */
export function limitKmh(s: number): number {
  switch (sectionOf(s)) {
    case 'hw':
      return 80;
    case 'curve':
      return 50;
    case 'city':
      return 40;
    default:
      return 30;
  }
}

/** 3차로가 있는 정도(0~1) — 고속 구간에서만 */
export function lane3(s: number): number {
  return smooth(20, 60, s) * (1 - smooth(400, 440, s));
}

/** 우리 방향 가장 바깥 차로의 바깥 경계 */
export function outerEdge(s: number): number {
  return LANE2_OUT + LANE_W * lane3(s);
}

/** 갓길 너비(시내는 연석이라 0) */
export function shoulderW(s: number, L: number): number {
  const w = (x: number): number => {
    const sec = sectionOf(((x % L) + L) % L);
    return sec === 'hw' ? 2.5 : sec === 'city' ? 0 : 2.0;
  };
  // 구간 경계에서 20 m에 걸쳐 바뀐다
  return (w(s - 10) + w(s + 10)) / 2;
}

/** 시내 보도(연석 위) 바깥 경계 */
export const WALK_OUT = 11.6;

export function isCity(s: number): boolean {
  return s >= S_CURVE_END && s < S_CITY_END;
}

/** 길가에 세울 때의 목표 d */
export function pulloverD(s: number, L: number): number {
  const sh = shoulderW(s, L);
  if (sh >= 1.8) return outerEdge(s) + sh / 2 + 0.1;
  return LANES[1] + 0.85;
}

export function inIntersection(s: number, margin = 0): number {
  for (let i = 0; i < INTERSECTIONS.length; i++) if (Math.abs(s - INTERSECTIONS[i]!) < CROSS_HALF + margin) return i;
  return -1;
}
