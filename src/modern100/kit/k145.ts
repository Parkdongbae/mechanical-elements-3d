// 145 핀볼의 채 — 식(three 없음). 설계표 docs/modern100-sheets/145.md
// 좌표는 모두 판 로컬(x 오른쪽, y 판에 수직 위, z 앞쪽 = 비탈 아래). 채 각 a 는 도(°): 위에서 보아 +x 에서 비탈 위쪽(−z) 쪽으로 +.
export const DEG = Math.PI / 180;
export type V2 = [number, number];
export type V3 = [number, number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 부드러운 걸음 S(x) = x²(3 − 2x), 0~1 로 자름 */
export const sstep = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
/** S 의 거꾸로(0~1) */
export function sstepInv(y: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (sstep(m) < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export const PERIOD = 8;
/** 채 축 */
export const SX = -0.55;
export const SZ = 0.7;
export const A_REST = -30;
export const A_UP = 25;
export const TAIL_L = 0.1;
/** 크랭크 꼬리 반폭(설계 폭 .024) */
export const TAIL_HW = 0.012;
/** 끝 스위치: 받침판 아래 몸통에 매달린 세운 칼날 둘(판 로컬 y 가 아래로).
 *  긴 칼날(움직임)은 쉼에서 +x 쪽 면 x EOS_X, 반두께 EOS_H, 뿌리(위 끝) (x EOS_ROOT_X, y EOS_ROOT_Y)에서 z 축 둘레로 돈다.
 *  꼬리(y −.225~−.2)의 윗모서리 y EOS_TOUCH_Y 가 칼날을 −x 로 밀고, 아래 끝(y −.24)의 접점이 짧은 칼날에서 떨어진다 */
export const EOS_X = -0.5825;
export const EOS_H = 0.005;
export const EOS_ROOT_X = EOS_X - EOS_H;
export const EOS_ROOT_Y = -0.13;
export const EOS_TOUCH_Y = -0.2;
/** 긴 칼날 z 범위(꼬리 끝 z .60~.615 가 닿는 곳까지), 짧은 칼날 z 범위(꼬리가 지나가지 않는 앞쪽) */
export const EOS_AZ: V2 = [0.55, 0.625];
export const EOS_BZ: V2 = [0.55, 0.585];
/** 꼬리의 −x 쪽 끝 모서리(긴 칼날을 미는 곳)의 세계 자리 */
export const tailCorner = (a: number): V2 => [
  SX - TAIL_L * Math.sin(a * DEG) - TAIL_HW * Math.cos(a * DEG),
  SZ - TAIL_L * Math.cos(a * DEG) + TAIL_HW * Math.sin(a * DEG)
];
/** 끝 스위치가 열리기 시작하는 채 각(꼬리 모서리가 긴 칼날 면에 닿는 각, 약 12°) */
export const A_EOS = ((): number => {
  let lo = 0;
  let hi = A_UP;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (tailCorner(m)[0] > EOS_X) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();
export const T_UP = 0.4;
export const T_DOWN = 0.25;
export const BALL_R = 0.14;

// ───────────── 채 윤곽 ─────────────
export const FLIP_LEN = 0.8;
const SPHI = (0.115 - 0.05) / FLIP_LEN;
const CPHI = Math.sqrt(1 - SPHI * SPHI);
/** 채 가운데 선에서 뒤쪽(비탈 위쪽) 테두리(고무 겉 r .13·.065)까지의 거리 d(u) */
export const dEdge = (u: number): number => (0.13 - ((0.13 - 0.065) / FLIP_LEN) * u) / CPHI;

/** 채 윤곽 점열(채 묶음 로컬 x·z): 축 원 r1 · 끝 원 r2(중심 u .80)의 바깥 접선. 반시계 */
export function flipperOutline(r1: number, r2: number, n = 28): V2[] {
  const al = Math.atan2(CPHI, SPHI); // 접점의 각(원 중심에서)
  const pts: V2[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = al + ((2 * Math.PI - 2 * al) * i) / (n * 2);
    pts.push([r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let i = 0; i <= n; i++) {
    const a = -al + (2 * al * i) / n;
    pts.push([FLIP_LEN + r2 * Math.cos(a), r2 * Math.sin(a)]);
  }
  return pts;
}

/** 위에서 본 각 a 의 방향 dir(a) = (cos a, −sin a), 뒤쪽(비탈 위쪽) 법선 back(a) = (−sin a, −cos a) */
export const dirOf = (a: number): V2 => [Math.cos(a * DEG), -Math.sin(a * DEG)];
export const backOf = (a: number): V2 => [-Math.sin(a * DEG), -Math.cos(a * DEG)];

/** 공 중심(채 뒤쪽에 닿음) Pb(u, a) = S + u·dir + (.14 + d(u))·back */
export function ballOnFlipper(u: number, a: number): V2 {
  const d = dirOf(a);
  const b = backOf(a);
  const k = BALL_R + dEdge(u);
  return [SX + u * d[0] + k * b[0], SZ + u * d[1] + k * b[1]];
}

/** 받침(공 멈춤 기둥에 기댄 자리): 채가 올라간 자세의 Pb(.10, 25) */
export const BALL_REST: V2 = ballOnFlipper(0.1, A_UP);
export const POST: V2 = [-0.7333, 0.4961];

// ───────────── 자동 움직임(T = 8초, 시각만의 식) ─────────────
/** 채가 올라가 날아가기 시작하는 순간(채 각 0°)과 끝 스위치가 열리는 순간 */
const X_LAUNCH = sstepInv(30 / 55);
export const C_LAUNCH = 2.75 + T_UP * X_LAUNCH; // ≈ 2.9621
export const C_UP_DONE = 2.75 + T_UP; // 3.15
export const C_EOS = 2.75 + T_UP * sstepInv((A_EOS - A_REST) / (A_UP - A_REST)); // ≈ 3.0849
export const C_LAND_T = 2.4; // 날아간 시간
export const C_LAND = C_LAUNCH + C_LAND_T; // ≈ 5.3621
export const C_RELEASE = 1.0;
export const C_DOWN_DONE = 1.0 + T_DOWN; // 1.25
export const C_PRESS = 2.75;
const V0 = 2.2272;
const GRAV = 1.7716;
const LAUNCH_PT: V2 = ballOnFlipper(0.5, 0);
const U_LAND = 0.653;

/** 주기 안의 시각 c(0~8) */
export const cOf = (t: number): number => {
  const c = t - PERIOD * Math.floor(t / PERIOD);
  return c;
};

export function autoAngle(t: number): number {
  const c = cOf(t);
  if (c < C_RELEASE) return A_UP;
  if (c < C_DOWN_DONE) return A_UP + (A_REST - A_UP) * sstep((c - C_RELEASE) / T_DOWN);
  if (c < C_PRESS) return A_REST;
  if (c < C_UP_DONE) return A_REST + (A_UP - A_REST) * sstep((c - C_PRESS) / T_UP);
  return A_UP;
}

export const autoPressed = (t: number): boolean => {
  const c = cOf(t);
  return c < C_RELEASE || c >= C_PRESS;
};

/** 자동 공 자리(판 로컬 x·z) */
export function autoBall(t: number): V2 {
  const c = cOf(t);
  if (c < C_RELEASE) return ballOnFlipper(0.1, A_UP);
  if (c < C_DOWN_DONE) return ballOnFlipper(0.1, autoAngle(t));
  if (c < C_PRESS) return ballOnFlipper(0.1 + 0.4 * sstep((c - C_DOWN_DONE) / 1.5), A_REST);
  if (c < C_LAUNCH) return ballOnFlipper(0.5, autoAngle(t));
  if (c < C_LAND) {
    const tau = c - C_LAUNCH;
    return [LAUNCH_PT[0], LAUNCH_PT[1] - V0 * tau + 0.5 * GRAV * tau * tau];
  }
  if (c < C_LAND + 1) return ballOnFlipper(U_LAND - (U_LAND - 0.1) * sstep(c - C_LAND), A_UP);
  return ballOnFlipper(0.1, A_UP);
}

// ───────────── 크랭크·막대·플런저·용수철 ─────────────
export const PIN_L = 0.22;
/** 쉼 멈춤 기둥(고무 r .02): −30° 에서 꼬리 가운데 선 .085 자리의 +x 쪽에 닿는다(가운데 선에서 .0315 = 꼬리 반폭 .012 + 고무 .02 − .0005) */
export const REST_STOP: V2 = (() => {
  const a = A_REST * DEG;
  const r = 0.085;
  const off = 0.0315;
  return [SX - r * Math.sin(a) + off * Math.cos(a), SZ - r * Math.cos(a) - off * Math.sin(a)];
})();
export const LINK_L = 0.3;
export const PLUNGER_Z = 0.905;
export const PLUNGER_LEN = 0.4;
export const SPRING_POST: V2 = [-0.95, 0.905];
export const COIL_Y = -0.25;
export const COIL_X0 = -0.14;
export const COIL_X1 = 0.26;
export const STOP_FRONT = 0.2429;

/** 크랭크 핀 자리(세계 x·z) */
export function pinAt(a: number): V2 {
  return [SX + PIN_L * Math.sin(a * DEG), SZ + PIN_L * Math.cos(a * DEG)];
}
/** 플런저 앞 핀(연결 막대 끝) x */
export function plungerX(a: number): number {
  const p = pinAt(a);
  return p[0] + Math.sqrt(LINK_L * LINK_L - (PLUNGER_Z - p[1]) ** 2);
}
/** 용수철 길이(기둥 → 크랭크 핀) */
export function springLen(a: number): number {
  const p = pinAt(a);
  return Math.hypot(p[0] - SPRING_POST[0], p[1] - SPRING_POST[1]);
}
/** 코일이 플런저를 끌어들인 길이(쉼 0 → 올림 .203) */
export const plungerIn = (a: number): number => plungerX(a) - plungerX(A_REST);

// ───────────── 끝 스위치 ─────────────
/** 꼬리 끝(채 묶음 로컬 −z 쪽 .10)의 세계 자리 */
export const tailEnd = (a: number): V2 => [SX - TAIL_L * Math.sin(a * DEG), SZ - TAIL_L * Math.cos(a * DEG)];
/** 꼬리가 긴 칼날을 −x 로 민 거리와 칼날이 뿌리 둘레(z 축)로 돈 각 β(라디안, 아래 끝이 −x 로). 0 이면 닫힘.
 *  꼬리 모서리의 윗점(깊이 d = 뿌리 아래 .07)이 돌아간 칼날의 +x 면 위에 있게 — dx·cosβ + d·sinβ = 반두께 */
export function eosPush(a: number): { delta: number; beta: number } {
  const c = tailCorner(a);
  const delta = Math.max(0, EOS_X - c[0]);
  if (delta <= 0) return { delta: 0, beta: 0 };
  const dx = c[0] - EOS_ROOT_X;
  const d = EOS_ROOT_Y - EOS_TOUCH_Y;
  const beta = Math.asin(EOS_H / Math.hypot(dx, d)) - Math.atan2(dx, d);
  return { delta, beta: Math.max(0, beta) };
}
export const eosOpen = (a: number): boolean => a >= A_EOS;

/** 전류: 0 없음 · 1 센 전류(굵은 감은 선 → 끝 스위치) · 2 붙잡는 전류(굵은 → 가는 감은 선) */
export function currentKind(pressed: boolean, a: number): 0 | 1 | 2 {
  if (!pressed) return 0;
  return a < A_EOS ? 1 : 2;
}

// ───────────── 전선과 전류 점의 길 ─────────────
/** 짧은 칼날(고정)의 가운데 x: 긴 칼날 +x 면에서 접점 돌기 두께 .006 을 건너 반두께 */
export const EOS_B_X = EOS_X + 0.006 + EOS_H;
/** 끝 스위치 몸통(받침판 아래에 붙은 절연 덩어리) x·y·z 범위 */
export const EOS_BASE = { x0: -0.62, x1: -0.555, y0: -0.13, y1: -0.11, z0: 0.54, z1: 0.635 };
export const WIRES: { name: string; pts: V3[]; color: number }[] = [
  {
    name: 'wire1',
    color: 0xd8503f,
    pts: [
      [-1.01, -0.2672, 1.0118], // 버튼 스위치 안쪽 면(세계 x −1.01, y .62, z .975)
      [-0.95, -0.4, 0.987],
      [-0.2, -0.4, 0.987],
      [-0.155, -0.2, 0.99]
    ]
  },
  {
    name: 'wire2',
    color: 0x27313a,
    pts: [
      [-0.155, -0.3, 0.99],
      [-0.18, -0.4, 0.99],
      [-0.68, -0.4, 0.6],
      [-0.68, -0.12, 0.59],
      [EOS_BASE.x0, -0.12, 0.59] // 몸통 −x 면(속에서 긴 칼날 뿌리로)
    ]
  },
  {
    name: 'wire3',
    color: 0x27313a,
    pts: [
      [EOS_BASE.x1, -0.12, 0.57], // 몸통 +x 면(속에서 짧은 칼날 뿌리로)
      [-0.54, -0.4, 0.52],
      [0.35, -0.4, 0.48],
      [0.35, -0.118, 0.48]
    ]
  },
  {
    name: 'wire4',
    color: 0x27313a,
    pts: [
      [0.275, -0.3, 1.0],
      [0.35, -0.4, 1.0],
      [0.35, -0.4, 0.48]
    ]
  }
];

export interface Path {
  pts: V3[];
  cum: number[];
  len: number;
}
export function makePath(pts: V3[]): Path {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1]! };
}
/** 길 위 s(0 ≤ s < len, 넘으면 되돌아 감김)의 점 */
export function pathAt(p: Path, s: number, out: V3): V3 {
  let q = s % p.len;
  if (q < 0) q += p.len;
  let lo = 0;
  let hi = p.cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p.cum[m]! <= q) lo = m;
    else hi = m;
  }
  const a = p.pts[lo]!;
  const b = p.pts[hi]!;
  const seg = p.cum[hi]! - p.cum[lo]!;
  const f = seg > 1e-9 ? (q - p.cum[lo]!) / seg : 0;
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
  return out;
}

const COIL_Z = PLUNGER_Z;
const onCoil = (x: number, r: number, phiDeg: number): V3 => [x, COIL_Y + r * Math.cos(phiDeg * DEG), COIL_Z + r * Math.sin(phiDeg * DEG)];
/** 코일 속 나선: 반지름 r, 각 phi0 에서 sweep 만큼 돌며 x0 → x1 */
function helix(r: number, phi0: number, sweep: number, x0: number, x1: number, per = 16): V3[] {
  const n = Math.max(2, Math.round((Math.abs(sweep) / 360) * per));
  const out: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    out.push(onCoil(x0 + (x1 - x0) * f, r, phi0 + sweep * f));
  }
  return out;
}

const W1 = WIRES[0]!.pts;
const W2 = WIRES[1]!.pts;
const W3 = WIRES[2]!.pts;
const W4 = WIRES[3]!.pts;
const phiOf = (p: V3): number => Math.atan2(p[2] - COIL_Z, p[1] - COIL_Y) / DEG;
const PHI_W1 = phiOf(W1[3]!); // 굵은 감은 선이 시작하는 각
const PHI_J = phiOf(W2[0]!); // 두 감은 선 사이(이음)의 각
const PHI_W4 = phiOf(W4[0]!);
const R_THICK = 0.07;
const R_THIN = 0.1025; // 가는 감은 선 층(.085~.12)의 가운데 — 점(r .011)이 코일 겉으로 삐져나오지 않게
/** 굵은 감은 선: 앞에서 뒤로 나선 3바퀴, 뒤에서 앞으로 되돌아오는 곧은 선(감긴 층 속) */
const thick: V3[] = [...helix(R_THICK, PHI_W1, 3 * 360 + (PHI_J - PHI_W1), COIL_X0, COIL_X1), onCoil(COIL_X0, R_THICK, PHI_J)];
/** 센 전류 길: 버튼 → 굵은 감은 선 → 이음 → 끝 스위치(긴 칼날 → 접점 → 짧은 칼날) → 되돌아가는 선 */
const EOS_PATH: V3[] = [
  [EOS_ROOT_X, -0.125, 0.59],
  [EOS_ROOT_X, -0.24, 0.59],
  [EOS_ROOT_X, -0.24, 0.57],
  [EOS_B_X, -0.24, 0.57],
  [EOS_B_X, -0.125, 0.57]
];
export const pathStrong: Path = makePath([...W1, ...thick, ...W2, ...EOS_PATH, ...W3]);
/** 붙잡는 전류 길: 버튼 → 굵은 감은 선 → 가는 감은 선(앞에서 뒤로 3바퀴) → 되돌아가는 선 */
const thin: V3[] = [onCoil(COIL_X0, R_THIN, PHI_J), ...helix(R_THIN, PHI_J, 3 * 360 + (PHI_W4 - PHI_J), COIL_X0, COIL_X1)];
export const pathHold: Path = makePath([...W1, ...thick, W2[0]!, ...thin, ...W4, W3[3]!]);

export const DOT_SP = 0.3;
export const N_STRONG = Math.round(pathStrong.len / DOT_SP);
export const N_HOLD = Math.round(pathHold.len / DOT_SP);
const SP_S = pathStrong.len / N_STRONG;
const SP_H = pathHold.len / N_HOLD;
/** 한 주기에 센 전류·붙잡는 전류가 흐르는 시간 */
export const TS_FULL = C_EOS - C_PRESS;
export const TH_FULL = C_RELEASE + (PERIOD - C_EOS);
/** 점이 가는 빠르기(길이/초). 한 주기에 간격의 정수 배만큼 가서 주기가 바뀌어도 이어진다 */
export const V_STRONG = (Math.max(1, Math.round((1.2 * TS_FULL) / SP_S)) * SP_S) / TS_FULL;
export const V_HOLD = (Math.max(1, Math.round((0.4 * TH_FULL) / SP_H)) * SP_H) / TH_FULL;

export interface Flow {
  /** 보이는 점 무리: 1 센 전류 길, 2 붙잡는 전류 길(전류가 0 이어도 마지막 길에서 멈춰 있다) */
  kind: 1 | 2;
  /** 각 길 위에서 점들이 간 길이 */
  sS: number;
  sH: number;
}
/** 자동 전류 점(시각만의 식) */
export function autoFlow(t: number): Flow {
  const n = Math.floor(t / PERIOD);
  const c = t - PERIOD * n;
  const sS = V_STRONG * (n * TS_FULL + clamp(c - C_PRESS, 0, TS_FULL));
  const sH = V_HOLD * (n * TH_FULL + Math.min(c, C_RELEASE) + Math.max(0, c - C_EOS));
  const kind: 1 | 2 = c >= C_PRESS && c < C_EOS ? 1 : 2;
  return { kind, sS, sH };
}

// ───────────── 힘 화살표 길이 ─────────────
export const FORCE_STRONG = 0.25;
export const FORCE_HOLD = 0.08;
export const SPRING_ARROW = 0.25;
export const SPRING_MAX = 0.493;
