// 192 회전문 — 식(three 없음). 설계표 docs/modern100-sheets/192.md
// 단위 1 = 1m. 평면 각 φ(위에서 본 반시계) 의 점 = (r·cos φ, −r·sin φ). +z 가 바깥(길), −z 가 안(로비).
// 날개 3(120° 간격)과 둥근 벽 2(호 124°)라서, 어느 순간에도 양쪽 벽에 날개 끝이 하나씩은 닿는다.
// 사람 셋은 문 각 θ 만의 식으로 움직인다: 손잡이를 밀며 반 바퀴쯤 실려 간 뒤 걸어 나가 돌아선다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const DEG = Math.PI / 180;

export const SPEED = 30; // 자동 회전 각속도(도/초) — 12초에 한 바퀴
export const T = 24; // 사람까지 처음 모습으로 돌아오는 시간(초) = 문 두 바퀴

export const R_TIP = 1.104; // 날개 끝 솔(고무)의 바깥 반지름
export const R_IN = 1.105; // 둥근 벽 안면
export const R_OUT = 1.15; // 둥근 벽 바깥면
export const WALL_HALF = 62; // 벽 호의 절반(도) — 호 124° > 날개 간격 120°
export const WALLS: [number, number][] = [
  [-WALL_HALF, WALL_HALF],
  [180 - WALL_HALF, 180 + WALL_HALF]
];

export const Y0 = 0.2; // 날개 아래 끝
export const Y1 = 2.4; // 날개 위 끝 = 천장 아랫면
export const BAR_Y = 1.08; // 미는 손잡이 높이
export const BAR_OFF = 0.09; // 날개 가운데 면에서 손잡이까지

export const RIDE_R = 0.68; // 문 안에서 사람이 걷는 원의 반지름
export const LEAD = 38; // 사람보다 앞서가는 날개까지의 각(도)
const RIDE = 140; // 실려 가는 동안의 문 각(도)
const LOBBY = 160; // 로비에서 돌아서는 동안
const STREET = 280; // 길에서 돌아서는 동안
export const CYCLE = 2 * RIDE + LOBBY + STREET; // 720°
const IN0 = 292; // 바깥에서 들어올 때 타는 곳(φ)
const OUT0 = 112; // 안에서 나갈 때 타는 곳(φ)

/** 누적 각(도) — 계속 한 방향(반시계) */
export function thOf(t: number): number {
  return SPEED * t;
}

/** 조작 turn(0~100)의 회전 각속도(도/초) — 50 = 자동과 같은 30 */
export function speedOf(v: number): number {
  return (v / 50) * SPEED;
}

export const mod = (a: number, m: number): number => ((a % m) + m) % m;
export const polar = (phi: number, r: number): [number, number] => [r * Math.cos(phi * DEG), -r * Math.sin(phi * DEG)];

/** 날개 k 의 각 */
export const wingDeg = (th: number, k: number): number => mod(th + 120 * k, 360);

/** 그 각의 날개 끝이 둥근 벽에 닿아 있는가 */
export function onWall(phi: number): boolean {
  const p = mod(phi, 360);
  return p <= WALL_HALF || p >= 360 - WALL_HALF || Math.abs(p - 180) <= WALL_HALF;
}

type P = [number, number]; // (x, z)

function catmull(pts: P[], n = 30): P[] {
  const out: P[] = [];
  const at = (i: number): P => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const s = k / n;
      const f = (j: 0 | 1): number =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s);
      out.push([f(0), f(1)]);
    }
  }
  out.push(at(pts.length - 1));
  return out;
}

/** 꺾은선을 걸은 거리 d 로 읽는 함수와 전체 길이 */
function walker(pts: P[]): { total: number; at: (d: number) => P } {
  const len: number[] = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const total = len[len.length - 1]!;
  const at = (d: number): P => {
    const s = clamp(d, 0, total);
    let i = 1;
    while (i < len.length - 1 && len[i]! < s) i++;
    const u = (s - len[i - 1]!) / (len[i]! - len[i - 1]! || 1);
    return [pts[i - 1]![0] + (pts[i]![0] - pts[i - 1]![0]) * u, pts[i - 1]![1] + (pts[i]![1] - pts[i - 1]![1]) * u];
  };
  return { total, at };
}

const lobby = walker(
  catmull([polar(IN0 + RIDE, RIDE_R), [0.245, -1.0], [0.27, -1.32], [0, -1.56], [-0.27, -1.32], [-0.245, -1.0], polar(OUT0, RIDE_R)])
);
const street = walker(
  catmull([polar(OUT0 + RIDE, RIDE_R), [-0.245, 1.0], [-0.3, 1.34], [-0.2, 1.56], [0.2, 1.56], [0.3, 1.34], [0.245, 1.0], polar(IN0, RIDE_R)])
);

/** 사람 i(0~2)의 되풀이 자리(도). 0~140 들어오며 탐, 140~300 로비, 300~440 나가며 탐, 440~720 길 */
export const phaseOf = (th: number, i: number): number => mod(th - LEAD + 240 * i - IN0, CYCLE);

/** 문 밖에서 걸은 거리: 뒤따라오는 날개가 닿기 전에 얼른 비켜 나고 → 천천히 돌아서며 기다리고 → 앞 날개가 지나간 뒤 들어선다 */
function outside(deg: number, span: number, total: number, waitAt: number): number {
  const out = 0.92; // 처음 60° 동안 나가는 거리
  const go = span - 31; // 다시 들어서기 시작하는 때
  if (deg < 60) return (deg / 60) * out;
  if (deg < go) return out + ((deg - 60) / (go - 60)) * (waitAt - out);
  return waitAt + ((deg - go) / (span - go)) * (total - waitAt);
}

const RIDE_LEN = RIDE * DEG * RIDE_R;
const D1 = RIDE_LEN + lobby.total;
const D2 = D1 + RIDE_LEN;
const D_ALL = D2 + street.total;

/** 되풀이 자리 v 까지 걸은 거리(한 바퀴 = D_ALL) */
function distAt(v: number): number {
  const w = mod(v, CYCLE);
  const base = ((v - w) / CYCLE) * D_ALL;
  if (w < RIDE) return base + w * DEG * RIDE_R;
  if (w < RIDE + LOBBY) return base + RIDE_LEN + outside(w - RIDE, LOBBY, lobby.total, 1.3);
  if (w < 2 * RIDE + LOBBY) return base + D1 + (w - RIDE - LOBBY) * DEG * RIDE_R;
  return base + D2 + outside(w - 2 * RIDE - LOBBY, STREET, street.total, 1.5);
}

function posAt(v: number): P {
  const w = mod(v, CYCLE);
  if (w < RIDE) return polar(IN0 + w, RIDE_R);
  if (w < RIDE + LOBBY) return lobby.at(outside(w - RIDE, LOBBY, lobby.total, 1.3));
  if (w < 2 * RIDE + LOBBY) return polar(OUT0 + w - RIDE - LOBBY, RIDE_R);
  return street.at(outside(w - 2 * RIDE - LOBBY, STREET, street.total, 1.5));
}

/** 다리 흔들기(라디안): 걸은 거리로 걸음이 나아가고, 느리게 걸을 때는 보폭도 작다 */
function swingAt(v: number): number {
  const speed = (distAt(v + 7) - distAt(v - 7)) / 14;
  const amp = 0.25 * clamp(speed / (DEG * RIDE_R), 0.2, 1);
  return amp * Math.sin((2 * Math.PI * 8 * distAt(v)) / D_ALL);
}

export interface Walker192 {
  x: number;
  z: number;
  /** 바라보는 쪽(rotation.y, 0 = +z) */
  yaw: number;
  /** 손이 손잡이에 가 있는 정도 0~1 */
  hold: number;
  /** hold>0 일 때 미는 날개의 각(도) */
  wing: number;
  /** 되풀이 자리(도) */
  v: number;
  /** 다리 흔들림(라디안) */
  swing: number;
}

const smooth = (u: number): number => {
  const s = clamp(u, 0, 1);
  return s * s * (3 - 2 * s);
};

export function walkerAt(th: number, i: number): Walker192 {
  const v = phaseOf(th, i);
  const [x, z] = posAt(v);
  const [ax, az] = posAt(v - 14);
  const [bx, bz] = posAt(v + 14);
  const inW = v < RIDE ? v : v >= RIDE + LOBBY && v < 2 * RIDE + LOBBY ? v - RIDE - LOBBY : -1;
  const hold = inW < 0 ? 0 : smooth(inW / 22) * smooth((RIDE - inW) / 22);
  const phi = v < RIDE ? IN0 + v : OUT0 + v - RIDE - LOBBY;
  return { x, z, yaw: Math.atan2(bx - ax, bz - az), hold, wing: mod(phi + LEAD, 360), v, swing: swingAt(v) };
}

/** 길에서 −z 쪽으로 부는 바람(x 자리)이 처음 닿아 멈추는 z. 날개나 가운데 축에 닿는다 */
export function windStop(th: number, x: number): number {
  let best = Math.abs(x) < 0.07 ? Math.sqrt(0.07 * 0.07 - x * x) : -9;
  for (let k = 0; k < 3; k++) {
    const phi = wingDeg(th, k) * DEG;
    const c = Math.cos(phi);
    if (Math.abs(c) < 1e-6) continue;
    const s = x / c;
    if (s < 0 || s > R_TIP) continue;
    best = Math.max(best, -s * Math.sin(phi));
  }
  return best;
}
