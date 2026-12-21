// ★ 전화가 이어지는 길 — 계산만 하는 부분(three 없음): 땅 높이, 전파가 곧게 가다 산에 가리는지, 신호 세기, 덮기 지도, 길, 시범 자리.
// 모든 숫자(지도 크기, 기지국이 덮는 거리, 개수, 신호 기준)는 게임용 「모형 값」이다. 실제 도시의 설계 값이 아니다.
// 좌표: 지도 [x, z], 북쪽 = −z, 동쪽 = +x. 산줄기는 x ≈ 115 에서 남북으로 뻗고, z ≈ 20 에 고개(낮은 곳)가 있다. 산 너머(동쪽)에 마을.

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** 지도 전체 */
export const MAP: Rect = { x0: -200, x1: 200, z0: -140, z1: 140 };
/** 빈 곳 없이 덮어야 하는 도시 */
export const CITY: Rect = { x0: -165, x1: 75, z0: -105, z1: 105 };
/** 산 너머 마을(③ 산 그늘 채우기) */
export const VILLAGE: Rect = { x0: 150, x1: 192, z0: -35, z1: 70 };
/** 큰 기지국을 놓을 수 있는 동쪽 끝(산기슭 앞) */
export const BIG_MAX_X = 85;
export const RIDGE_X = 115;
export const PASS_Z = 20;

export type Level = 'easy' | 'normal';
export interface LevelSpec {
  /** 큰 기지국이 덮는 거리(셀 반지름) */
  R: number;
  big: number;
  /** 작은 기지국 */
  r: number;
  small: number;
}
/** 난이도(모형 값) — 「쉬움」은 넉넉, 「보통」은 빠듯 */
export const LEVELS: Record<Level, LevelSpec> = {
  easy: { R: 75, big: 11, r: 44, small: 4 },
  normal: { R: 64, big: 10, r: 38, small: 3 }
};

/** 안테나 높이(모형 값) */
export const MAST_BIG = 30;
export const MAST_SMALL = 14;
/** 전화기를 드는 높이 */
export const HAND = 1.5;
/** 신호 기준(0~1 막대): 이보다 약하면 「약함」(덮지 못함) */
export const S_MIN = 0.13;
/** 이보다 약하면 통화가 끊김 */
export const S_DROP = 0.1;
/** 산에 가리면 남는 몫(모서리에서 휘어 들어오는 약한 전파) */
export const BLOCK_LEFT = 0.12;
/** 너무 가깝다고 보는 거리(셀 반지름의 몇 배) */
export const TOO_CLOSE = 0.9;

const sq = (v: number): number => v * v;

/** 땅 높이 */
export function height(x: number, z: number): number {
  const pass = 1 - 0.7 * Math.exp(-sq((z - PASS_Z) / 22));
  const ridgeX = RIDGE_X + 6 * Math.sin(z * 0.021);
  let h = 72 * Math.exp(-sq((x - ridgeX) / 20)) * pass * (0.86 + 0.14 * Math.sin(z * 0.06 + 1.3));
  // 봉우리 둘(남·북)
  h += 22 * Math.exp(-sq((x - 118) / 14) - sq((z + 78) / 26));
  h += 18 * Math.exp(-sq((x - 110) / 12) - sq((z - 92) / 22));
  // 도시 바깥 낮은 언덕(도시 안은 평평)
  const ox = Math.max(0, CITY.x0 - 12 - x, x - 92);
  const oz = Math.max(0, Math.abs(z) - 118);
  const out = Math.min(1, (ox + oz) / 25);
  if (out > 0 && x < 100) h += out * (5 + 3 * Math.sin(x * 0.07) * Math.cos(z * 0.05));
  // 마을 땅은 평평하게
  if (x > 140) {
    const k = Math.min(1, (x - 140) / 14);
    h = h * (1 - k) + 2.2 * k + (x > 196 ? (x - 196) * 1.5 : 0);
  }
  return Math.max(0, h);
}

export interface Tower {
  id: number;
  x: number;
  z: number;
  kind: 'big' | 'small';
  /** 덮는 거리 */
  R: number;
  /** 색 번호 */
  hue: number;
}

export function mastTop(t: Tower): number {
  return height(t.x, t.z) + (t.kind === 'big' ? MAST_BIG : MAST_SMALL);
}

/** 안테나에서 (x, z) 의 손 높이까지 곧은 선이 땅에 가리는지 — 가린 첫 자리(0~1) 또는 -1 */
export function blockedAt(t: Tower, x: number, z: number): number {
  // 산줄기(x 80~150)를 지나지 않는 선은 평지 — 가릴 것이 없다
  const lo = Math.min(t.x, x);
  const hi = Math.max(t.x, x);
  if (hi < 80 || lo > 152) return -1;
  const y0 = mastTop(t);
  const y1 = height(x, z) + HAND;
  const d = Math.hypot(x - t.x, z - t.z);
  const n = Math.max(8, Math.ceil(d / 4));
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const px = t.x + (x - t.x) * k;
    const pz = t.z + (z - t.z) * k;
    if (height(px, pz) > y0 + (y1 - y0) * k + 0.3) return k;
  }
  return -1;
}

/** 신호 세기(0~1, 막대) — 거리로 줄고, 산에 가리면 조금만 남는다 */
export function signal(t: Tower, x: number, z: number): number {
  const d = Math.hypot(x - t.x, z - t.z);
  const s = 1 - d / (t.R * 1.15);
  if (s <= 0) return 0;
  return blockedAt(t, x, z) >= 0 ? s * BLOCK_LEFT : s;
}

/** 흔들림(움직이는 동안 신호가 조금씩 오르내림 — 건물·몸에 가리는 것을 단순하게) */
export function wobble(id: number, along: number, t: number): number {
  return 0.028 * Math.sin(along * 0.11 + id * 1.7) + 0.042 * Math.sin(t * 7.3 + id * 2.3) + 0.02 * Math.sin(along * 0.53 + id * 0.9);
}

export function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

// ───────── 길 ─────────

export type P2 = [number, number];

/** 도시 길(가로 z, 세로 x) */
export const ROAD_Z = [-95, -50, -5, 40, 95];
export const ROAD_X = [-150, -105, -60, -15, 30, 60];
/** 고개를 넘어 마을로 가는 큰길 */
export const HIGHWAY: P2[] = [
  [60, -5],
  [88, 10],
  [112, 19],
  [138, 22],
  [160, 26],
  [172, 40],
  [174, 66]
];

/** ② 걷는 사람 */
export const WALK: P2[] = [
  [-150, 40],
  [-60, 40],
  [-60, -50],
  [40, -50]
];
/** ② 차를 탄 사람 */
export const DRIVE: P2[] = [
  [-160, 95],
  [60, 95],
  [60, -95],
  [-105, -95]
];
/** ③ 산을 넘어 마을로 가는 차 */
export const DRIVE_HILL: P2[] = [[15, -5], ...HIGHWAY];

/** 상대 전화(도시 남서쪽 집 앞)와 교환국 */
export const PARTNER: P2 = [-128, -72];
export const EXCHANGE: P2 = [-36, 16];

export interface PathInfo {
  pts: P2[];
  cum: number[];
  len: number;
}
export function pathInfo(pts: P2[]): PathInfo {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, cum, len: cum[cum.length - 1]! };
}
export function pointAt(p: PathInfo, s: number): { x: number; z: number; dir: number } {
  const v = Math.max(0, Math.min(p.len, s));
  let i = 1;
  while (i < p.cum.length - 1 && p.cum[i]! < v) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.cum[i]! - p.cum[i - 1]! || 1;
  const k = (v - p.cum[i - 1]!) / seg;
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, dir: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

/** ③ 에서 덮어야 하는 큰길 띠(고개 너머) — 큰길에서 6 안쪽, x 95 이상 */
export function onHillRoad(x: number, z: number): boolean {
  if (x < 95 || x > 176) return false;
  for (let i = 1; i < HIGHWAY.length; i++) {
    const a = HIGHWAY[i - 1]!;
    const b = HIGHWAY[i]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < 6) return true;
  }
  return false;
}

// ───────── 덮기 지도 ─────────

/** 지도 칸(1 칸 = 2 × 2) */
export const GRID = 2;
export const GW = (MAP.x1 - MAP.x0) / GRID;
export const GH = (MAP.z1 - MAP.z0) / GRID;
export const cellX = (i: number): number => MAP.x0 + (i + 0.5) * GRID;
export const cellZ = (j: number): number => MAP.z0 + (j + 0.5) * GRID;

/** 칸마다 지켜야 할 곳: 0 = 아님, 1 = 도시, 2 = 산 너머(마을·큰길) */
let needMap: Uint8Array | null = null;
export function need(): Uint8Array {
  if (needMap) return needMap;
  const m = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = cellX(i);
      const z = cellZ(j);
      m[j * GW + i] = inRect(CITY, x, z) ? 1 : inRect(VILLAGE, x, z) || onHillRoad(x, z) ? 2 : 0;
    }
  needMap = m;
  return m;
}

/** 기지국 하나의 칸별 신호(놓을 때 한 번 계산해 둔다) */
export interface TowerField {
  t: Tower;
  /** 칸별 신호(덮는 범위 밖은 0) */
  s: Float32Array;
  /** 칸별: 거리는 닿지만 산에 가렸는가 */
  shade: Uint8Array;
}
export function towerField(t: Tower): TowerField {
  const s = new Float32Array(GW * GH);
  const shade = new Uint8Array(GW * GH);
  const reach = t.R * 1.15;
  const i0 = Math.max(0, Math.floor((t.x - reach - MAP.x0) / GRID));
  const i1 = Math.min(GW - 1, Math.ceil((t.x + reach - MAP.x0) / GRID));
  const j0 = Math.max(0, Math.floor((t.z - reach - MAP.z0) / GRID));
  const j1 = Math.min(GH - 1, Math.ceil((t.z + reach - MAP.z0) / GRID));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const x = cellX(i);
      const z = cellZ(j);
      const d = Math.hypot(x - t.x, z - t.z);
      if (d > reach) continue;
      const v = 1 - d / reach;
      if (blockedAt(t, x, z) >= 0) {
        s[j * GW + i] = v * BLOCK_LEFT;
        if (d <= t.R) shade[j * GW + i] = 1;
      } else s[j * GW + i] = v;
    }
  return { t, s, shade };
}

export interface CoverStats {
  /** 칸별 가장 센 기지국 번호(-1 = 없음) */
  best: Int16Array;
  /** 칸별 가장 센 신호·두 번째 신호 */
  s1: Float32Array;
  s2: Float32Array;
  /** 칸별 그늘(거리는 닿지만 산에 가려 약함) */
  shade: Uint8Array;
  /** 도시: 칸 수, 덮인 칸 수, 겹친 칸 수 */
  city: number;
  cityOk: number;
  cityOver: number;
  /** 산 너머: 칸 수, 덮인 칸 수 */
  hill: number;
  hillOk: number;
}

export function cover(fields: TowerField[]): CoverStats {
  const n = GW * GH;
  const best = new Int16Array(n).fill(-1);
  const s1 = new Float32Array(n);
  const s2 = new Float32Array(n);
  const shade = new Uint8Array(n);
  for (const f of fields) {
    const id = f.t.id;
    const fs = f.s;
    for (let k = 0; k < n; k++) {
      const v = fs[k]!;
      if (f.shade[k]) shade[k] = 1;
      if (v <= 0) continue;
      if (v > s1[k]!) {
        s2[k] = s1[k]!;
        s1[k] = v;
        best[k] = id;
      } else if (v > s2[k]!) s2[k] = v;
    }
  }
  const nd = need();
  let city = 0;
  let cityOk = 0;
  let cityOver = 0;
  let hill = 0;
  let hillOk = 0;
  for (let k = 0; k < n; k++) {
    if (s1[k]! >= S_MIN) shade[k] = 0;
    const w = nd[k]!;
    if (w === 1) {
      city++;
      if (s1[k]! >= S_MIN) cityOk++;
      if (s2[k]! >= S_MIN) cityOver++;
    } else if (w === 2) {
      hill++;
      if (s1[k]! >= S_MIN) hillOk++;
    }
  }
  return { best, s1, s2, shade, city, cityOk, cityOver, hill, hillOk };
}

/** 덮지 못한 칸 하나(가장 큰 빈 곳 가운데 쪽) — 없으면 null */
export function findGap(c: CoverStats, region: 1 | 2): { x: number; z: number; n: number } | null {
  const nd = need();
  let sx = 0;
  let sz = 0;
  let cnt = 0;
  let first = -1;
  // 빈 칸 하나를 골라 그 둘레(반지름 40)의 빈 칸을 모아 가운데를 잡는다
  for (let k = 0; k < GW * GH; k++)
    if (nd[k] === region && c.s1[k]! < S_MIN) {
      first = k;
      break;
    }
  if (first < 0) return null;
  const fx = cellX(first % GW);
  const fz = cellZ(Math.floor(first / GW));
  for (let k = 0; k < GW * GH; k++) {
    if (nd[k] !== region || c.s1[k]! >= S_MIN) continue;
    const x = cellX(k % GW);
    const z = cellZ(Math.floor(k / GW));
    if (Math.hypot(x - fx, z - fz) > 40) continue;
    sx += x;
    sz += z;
    cnt++;
  }
  return { x: sx / cnt, z: sz / cnt, n: cnt };
}

/** 빈 곳이 「두 셀이 맞닿기만 한」 틈인가(가까운 두 기지국이 빈 곳의 양쪽에, 둘 다 거리 끝에 걸림) */
export function gapIsTouching(towers: Tower[], x: number, z: number): [Tower, Tower] | null {
  const near = towers
    .map((t) => ({ t, d: Math.hypot(x - t.x, z - t.z) }))
    .filter((o) => o.d < o.t.R * 1.35)
    .sort((a, b) => a.d / a.t.R - b.d / b.t.R);
  if (near.length < 2) return null;
  const a = near[0]!;
  const b = near[1]!;
  const ax = a.t.x - x;
  const az = a.t.z - z;
  const bx = b.t.x - x;
  const bz = b.t.z - z;
  const cos = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
  if (cos > -0.6) return null;
  const between = Math.hypot(a.t.x - b.t.x, a.t.z - b.t.z);
  return between > (a.t.R + b.t.R) * 0.92 && between < (a.t.R + b.t.R) * 1.25 ? [a.t, b.t] : null;
}

/** 너무 가까운 두 기지국 */
export function tooClose(towers: Tower[]): [Tower, Tower] | null {
  for (let i = 0; i < towers.length; i++)
    for (let j = i + 1; j < towers.length; j++) {
      const a = towers[i]!;
      const b = towers[j]!;
      if (a.kind !== b.kind) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) < TOO_CLOSE * Math.min(a.R, b.R)) return [a, b];
    }
  return null;
}

// ───────── 시범 자리(미리 계산한 육각 격자 — 같은 간격으로 엇갈려 놓으면 빈틈없이 덮인다) ─────────

export const DEMO_BIG: Record<Level, P2[]> = {
  easy: [
    [-100, -94],
    [4, -94],
    [-152, -4],
    [-48, -4],
    [56, -4],
    [-100, 86],
    [4, 86]
  ],
  normal: [
    [-157, -81],
    [-68, -81],
    [20, -81],
    [-113, -4],
    [-24, -4],
    [65, -4],
    [-157, 73],
    [-68, 73],
    [20, 73]
  ]
};
export const DEMO_SMALL: Record<Level, P2[]> = {
  easy: [
    [150, 22],
    [176, -14],
    [178, 48]
  ],
  normal: [
    [150, 21],
    [175, -13],
    [177, 47]
  ]
};

// ───────── 움직이는 전화의 통화 넘김(한 번 달리기) ─────────

export type RunEnd = 'ok' | 'late' | 'early' | 'gap';
export interface RunState {
  path: PathInfo;
  /** 간 거리 */
  s: number;
  t: number;
  speed: number;
  /** 지금 이어진 기지국 id(-1 = 없음) */
  serving: number;
  count: number;
  hoT: number[];
  bounces: number;
  hold: number;
  low: number;
  bounce: { to: number; t: number } | null;
  end: RunEnd | null;
  /** 이번 틀에서 계산한 신호 */
  servS: number;
  other: number;
  otherS: number;
}

/** 자동 넘기기: 옆 기지국이 기준만큼 더 센 채로 이만큼 지나면 넘긴다(초) */
export const HOLD = 0.12;
/** 이만큼 끊김 아래로 있으면 끊긴다(초) */
export const LOW_T = 0.35;
/** 이 시간(초) 안에 세 번 넘기면 「왔다 갔다」 */
export const PINGPONG_T = 4;
/** 직접 넘기기에서 일찍 넘겨 되돌아오기까지(초) */
export const BOUNCE_T = 0.6;

export function sigNow(towers: Tower[], x: number, z: number, along: number, t: number): Map<number, number> {
  const m = new Map<number, number>();
  for (const tw of towers) {
    const v = signal(tw, x, z);
    m.set(tw.id, v > 0 ? Math.max(0, Math.min(1, v + wobble(tw.id, along, t))) : 0);
  }
  return m;
}

export function newRun(path: PathInfo, speed: number, towers: Tower[]): RunState {
  const p = pointAt(path, 0);
  const sg = sigNow(towers, p.x, p.z, 0, 0);
  let best = -1;
  let bs = 0;
  for (const [id, v] of sg) if (v > bs) {
    bs = v;
    best = id;
  }
  return { path, s: 0, t: 0, speed, serving: best, count: 0, hoT: [], bounces: 0, hold: 0, low: 0, bounce: null, end: null, servS: bs, other: -1, otherS: 0 };
}

export interface StepOut {
  handover: boolean;
  bounced: boolean;
  /** 직접 넘기기에서 너무 일찍 눌렀다 */
  early: boolean;
}

/** 한 틀 나아가기. press = 직접 넘기기 단추를 이번 틀에 눌렀나 */
export function stepRun(r: RunState, towers: Tower[], dt: number, mode: 'manual' | 'auto', margin: number, press: boolean): StepOut {
  const out: StepOut = { handover: false, bounced: false, early: false };
  if (r.end) return out;
  r.t += dt;
  r.s = Math.min(r.path.len, r.s + r.speed * dt);
  const p = pointAt(r.path, r.s);
  const sg = sigNow(towers, p.x, p.z, r.s, r.t);
  const serv = r.serving >= 0 ? (sg.get(r.serving) ?? 0) : 0;
  let other = -1;
  let os = 0;
  for (const [id, v] of sg) if (id !== r.serving && v > os) {
    os = v;
    other = id;
  }
  r.servS = serv;
  r.other = other;
  r.otherS = os;
  const hand = (to: number): void => {
    r.serving = to;
    r.count++;
    r.hoT.push(r.t);
    r.hold = 0;
    out.handover = true;
    const recent = r.hoT.filter((x) => r.t - x < PINGPONG_T).length;
    if (recent >= 3) r.end = 'early';
  };
  if (r.bounce) {
    r.bounce.t -= dt;
    if (r.bounce.t <= 0) {
      r.serving = r.bounce.to;
      r.bounce = null;
      out.bounced = true;
      r.bounces++;
      if (r.bounces >= 3) r.end = 'early';
      return out;
    }
  } else if (mode === 'auto') {
    if (other >= 0 && os - serv > margin) {
      r.hold += dt;
      if (r.hold >= HOLD) hand(other);
    } else r.hold = 0;
  } else if (press && other >= 0) {
    const prev = r.serving;
    const early = os <= serv;
    hand(other);
    if (early && !r.end) {
      r.bounce = { to: prev, t: BOUNCE_T };
      out.early = true;
    }
  }
  if (r.end) return out;
  const cur = r.serving >= 0 ? (sg.get(r.serving) ?? 0) : 0;
  if (cur < S_DROP) {
    r.low += dt;
    if (r.low >= LOW_T) {
      let any = 0;
      for (const v of sg.values()) any = Math.max(any, v);
      r.end = any < S_MIN ? 'gap' : 'late';
    }
  } else r.low = 0;
  if (!r.end && r.s >= r.path.len) r.end = 'ok';
  return out;
}

/** 걷는 사람·차의 빠르기(모형 값, 지도 칸/초) */
export const SPEED = { walk: 13, drive: 38, hill: 30 };