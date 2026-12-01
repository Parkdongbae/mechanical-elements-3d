// 082 열쇠와 핀 자물쇠 — 식(three 없음). 설계표 docs/modern100-sheets/082.md
// 좌표: 자물쇠 로컬. 축은 x, 속 통 중심 y 0, 위가 +y. 열쇠는 왼쪽에서 +x 로 들어간다.
export const T = 15;
export const DEG = Math.PI / 180;
export const XI = [-0.72, -0.36, 0, 0.36, 0.72] as const;
export const R = 0.5;
export const TA = Math.tan(40 * DEG);
export const TB = Math.tan(50 * DEG);
/** 파인 곳의 높이: 맞는 열쇠 / 틀린 열쇠(3번과 4번만 다르다) */
export const H_GOOD = [-0.06, -0.18, 0, -0.12, 0.06] as const;
export const H_BAD = [-0.06, -0.18, -0.12, 0, 0.06] as const;
/** 아래 핀 길이 = 0.50 − 맞는 높이 */
export const LI = H_GOOD.map((h) => R - h) as number[];
export const DRIVER = 0.46;
export const CEIL = 1.5;
export const PIN_R = 0.08;
export const FLOOR_Y = -0.26;
export const TIP_FLAT = 0.018;
export const OFF_MAX = 2.3;
export const KEY_X0 = -1.06;
export const KEY_TOP = 0.12;
export const KEY_END = 0.75 + 0.36 / TA;

export type KeyId = 1 | 2;
export const heights = (key: KeyId): readonly number[] => (key === 1 ? H_GOOD : H_BAD);

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** 열쇠 윗선의 높이 K(x) */
export function K(x: number, key: KeyId): number {
  if (x < KEY_X0) return KEY_TOP;
  if (x > KEY_END) return -9;
  const h = heights(key);
  let v = KEY_TOP;
  for (let i = 0; i < 5; i++) v = Math.min(v, h[i]! + Math.max(0, Math.abs(x - XI[i]!) - 0.03) * TA);
  if (x > 0.75) v = Math.min(v, 0.06 - (x - 0.75) * TA);
  return v;
}

/** 열쇠 윗선의 꼭짓점(왼쪽에서 오른쪽, 마지막은 끝점) — K 가 꺾이는 곳을 모두 모아 K 로 다시 계산한다 */
export function keyVertices(key: KeyId): [number, number][] {
  const h = heights(key);
  // 직선 조각: y = a + b·x
  const lines: [number, number][] = [[KEY_TOP, 0]];
  for (let i = 0; i < 5; i++) {
    const xi = XI[i]!;
    // 오른쪽 비탈: y = h + (x − xi − 0.03)·ta
    lines.push([h[i]! - (xi + 0.03) * TA, TA]);
    // 왼쪽 비탈: y = h + (xi − 0.03 − x)·ta
    lines.push([h[i]! + (xi - 0.03) * TA, -TA]);
  }
  lines.push([0.06 + 0.75 * TA, -TA]); // 끝 내리막: 0.06 − (x − 0.75)·ta
  const xs: number[] = [KEY_X0, KEY_END, 0.75];
  for (let i = 0; i < 5; i++) xs.push(XI[i]! - 0.03, XI[i]! + 0.03);
  for (let a = 0; a < lines.length; a++) {
    for (let b = a + 1; b < lines.length; b++) {
      const [a0, a1] = lines[a]!;
      const [b0, b1] = lines[b]!;
      if (Math.abs(a1 - b1) < 1e-12) continue;
      const x = (b0 - a0) / (a1 - b1);
      if (x > KEY_X0 && x < KEY_END) xs.push(x);
    }
  }
  xs.sort((p, q) => p - q);
  const pts: [number, number][] = [];
  for (const x of xs) {
    if (pts.length > 0 && x - pts[pts.length - 1]![0] < 1e-9) continue;
    pts.push([x, K(x, key)]);
  }
  // 한 직선 위에 놓인 가운데 점은 뺀다
  const out: [number, number][] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = out[out.length - 1]!;
    const c = pts[i]!;
    const n = pts[i + 1]!;
    const cross = (c[0] - p[0]) * (n[1] - p[1]) - (c[1] - p[1]) * (n[0] - p[0]);
    if (Math.abs(cross) > 1e-9) out.push(c);
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** 핀 끝 모양(둥글린 원뿔) */
export const tip = (u: number): number => Math.max(0, Math.abs(u) - TIP_FLAT) * TB;

const KV: Record<KeyId, [number, number][]> = { 1: keyVertices(1), 2: keyVertices(2) };

/** i 번 아래 핀의 끝 높이(열쇠가 off 만큼 덜 들어간 때) — 꼭짓점과 네 점까지 비교한 정확한 접촉 */
export function pinY(i: number, off: number, key: KeyId): number {
  const x0 = XI[i]! + off;
  let y = FLOOR_Y;
  for (const [x, v] of KV[key]) {
    if (Math.abs(x - x0) <= PIN_R + 1e-12) y = Math.max(y, v - tip(x - x0));
  }
  for (const u of [-PIN_R, -TIP_FLAT, TIP_FLAT, PIN_R]) y = Math.max(y, K(x0 + u, key) - tip(u));
  return y;
}

/** 덜 들어간 거리(0 이면 다 들어감) */
export function offOf(h: number): number {
  return OFF_MAX * (1 - S((h - 0.3) / 2.6) + S((h - 5.5) / 1.8));
}

/** 도는 각(도). 틀린 열쇠는 늘 0 */
export function phiOf(h: number, key: KeyId): number {
  if (key !== 1) return 0;
  return 90 * (S((h - 3.2) / 0.8) - S((h - 4.6) / 0.8));
}

/** 시각 → (열쇠, h). 자동: c < 7.5 이면 맞는 열쇠 */
export function autoState(t: number): { key: KeyId; h: number } {
  const c = mod(t, T);
  return { key: c < 7.5 ? 1 : 2, h: mod(c, 7.5) };
}

export interface Pose {
  key: KeyId;
  h: number;
  off: number;
  /** 도(°) */
  phi: number;
  y: number[];
  /** 두 핀이 만나는 자리 − 0.50 */
  meet: number[];
  spring: number[];
}

export function pose(h: number, key: KeyId, out?: Pose): Pose {
  const o: Pose = out ?? { key, h, off: 0, phi: 0, y: [0, 0, 0, 0, 0], meet: [0, 0, 0, 0, 0], spring: [0, 0, 0, 0, 0] };
  o.key = key;
  o.h = h;
  // φ 가 0 이 아닐 때 off 는 늘 0
  const phi = phiOf(h, key);
  o.phi = phi;
  o.off = phi > 0 ? 0 : offOf(h);
  for (let i = 0; i < 5; i++) {
    const y = pinY(i, o.off, key);
    o.y[i] = y;
    o.meet[i] = y + LI[i]! - R;
    o.spring[i] = CEIL - DRIVER - LI[i]! - y;
  }
  return o;
}

/** 지금 맞는 쌍의 수(|y + L − 0.50| < 0.0005) */
export function matchCount(p: Pose): number {
  let n = 0;
  for (let i = 0; i < 5; i++) if (Math.abs(p.meet[i]!) < 0.0005) n++;
  return n;
}

/** 경계와의 비교: 0 맞음, −1 낮음, +1 높음 */
export function matchState(m: number): -1 | 0 | 1 {
  return Math.abs(m) < 0.0005 ? 0 : m < 0 ? -1 : 1;
}
