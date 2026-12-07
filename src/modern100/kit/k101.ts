// 101 식기세척기의 도는 물 날개 — 식(three 없이). 설계표 docs/modern100-sheets/101.md
// 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초). 날개 각 θ = W·t(위에서 보아 반시계), 물의 점은 「나온 시각 te」로 정해진다.
// 좌표는 세계 좌표(전시대 윗면 y 0.18). 날개는 y 축 둘레로 돌고 three 의 rotation.y = θ 와 같다(+x 끝은 −z 쪽으로 간다).
import { roundedPath, type P2 } from './k106';

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const PERIOD = 12;
/** 날개 각속도(rad/s): 6초에 한 바퀴 */
export const W = TAU / 6;
/** 물의 중력(화면 단위) */
export const G = 6.0;
/** 물 점이 바닥에 놓이는 높이(바닥 윗면 0.90 + 점 반지름 0.022) */
export const GROUND = 0.92;
/** 곧게 뿜는 물이 닿는 선반 밑 높이 */
export const RACK_Y = 2.08;
/** 선반에서 떨어지는 물이 처음 놓이는 높이 */
export const DRIP_Y0 = 2.07;

export type V3 = [number, number, number];

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const thetaOf = (t: number): number => W * t;

/** three 의 rotation.y = th 와 같은 회전 */
export function rotY(th: number, x: number, y: number, z: number, out: number[]): void {
  const c = Math.cos(th);
  const s = Math.sin(th);
  out[0] = x * c + z * s;
  out[1] = y;
  out[2] = -x * s + z * c;
}

// ───────────── 구멍(여섯 개) ─────────────
export interface Nozzle {
  kind: 'straight' | 'drive';
  /** 물이 나오는 자리(날개 로컬) */
  p: V3;
  /** 나오는 빠르기(날개 로컬) */
  v: V3;
  /** 점이 보이는 시간(초) */
  life: number;
}

/** 비스듬한 구멍의 방향(날개가 도는 방향의 뒤쪽 +z, 위로 30°) */
export const DRIVE_DIR: V3 = [0, 0.5, 0.866];
export const DRIVE_BASE: V3 = [1.3, 1.19, 0.13];
export const DRIVE_LEN = 0.06;
export const DRIVE_TIP: V3 = [DRIVE_BASE[0], DRIVE_BASE[1] + DRIVE_DIR[1] * DRIVE_LEN, DRIVE_BASE[2] + DRIVE_DIR[2] * DRIVE_LEN];
export const STRAIGHT_X = [0.45, 0.85, -0.45, -0.85];
export const STRAIGHT_V = 3.6;
export const DRIVE_V = 2.6;

/** 곧게 위로 뿜는 물이 선반 밑에 닿는 시간(올라가는 도중의 첫 만남) */
function lifeUp(y0: number, vy: number): number {
  return (vy - Math.sqrt(vy * vy - 2 * G * (RACK_Y - y0))) / G;
}
/** 비스듬히 뿜은 물이 바닥에 떨어지는 시간 */
function lifeDown(y0: number, vy: number): number {
  return (vy + Math.sqrt(vy * vy + 2 * G * (y0 - GROUND))) / G;
}

// ───────────── 물의 세기(조작 칸 「물의 세기(펌프)」) ─────────────
// 모형 값: 세기 s(0~1, 자동은 1)에 비례해 구멍을 나오는 물의 빠르기가 s 배, 날개의 각속도도 W·s 가 된다.
// (마찰이 없는 반동 날개는 물이 날개에 대해 뒤로 나가는 빠르기와 날개 끝 빠르기의 비가 일정할 때 고르게 돈다 — 그래서 비례 꼴로 둔다.)
// s = 0 이면 물이 나오지 않아 미는 힘이 없고 날개가 선다.
// 세기는 시각에 따라 조각마다 일정하다(조작한 순간부터 새 조각). 날개 각 θ(t) = θk + W·sk·(t − tk).
// 자동(조각 하나: t 0, s 1, θ 0)이면 θ = W·t 로 예전 닫힌 식과 같다.
export interface FlowSeg {
  t: number;
  s: number;
  th: number;
}
/** 정지 중 조작은 이만큼 앞 시각부터 새 세기였던 것으로 놓는다(뿜는 물의 가장 긴 수명 0.6 초보다 길게) — 멈춘 화면에도 바로 보이게 */
export const RETRO = 0.7;
export class Flow {
  segs: FlowSeg[] = [{ t: 0, s: 1, th: 0 }];
  private seg(t: number): FlowSeg {
    let k = 0;
    for (let i = 1; i < this.segs.length; i++) {
      if (this.segs[i]!.t <= t) k = i;
      else break;
    }
    return this.segs[k]!;
  }
  sAt(t: number): number {
    return this.seg(t).s;
  }
  thAt(t: number): number {
    const g = this.seg(t);
    return g.th + W * g.s * (t - g.t);
  }
  /** 물 점이 길을 따라간 「흐름 시각」: 자동이면 t 와 같고, 세기 0 이면 멈춘다 */
  tauAt(t: number): number {
    return this.thAt(t) / W;
  }
  /** tStart 부터 세기 s. tKeep(지금)의 날개 각은 그대로 둔다(날개가 튀지 않게) */
  set(tStart: number, s: number, tKeep: number): void {
    const keep = this.thAt(tKeep);
    const segs = this.segs.filter((g) => g.t < tStart && g.t > tKeep - 8);
    segs.push({ t: tStart, s, th: keep - W * s * (tKeep - tStart) });
    this.segs = segs;
  }
}
export const AUTO_FLOW = new Flow();

/** 곧게 뿜는 물이 선반 밑(2.08)까지 올라가는 가장 작은 세기 ≈ 0.866 */
export const STRAIGHT_REACH = Math.sqrt(2 * G * (RACK_Y - 1.27)) / STRAIGHT_V;
/** 곧은 물이 선반까지 가는 시간(세기 1). 떨어지는 물은 이만큼 앞 시각의 세기로 정한다 */
const RACK_LAG = 0.3;

/** 세기 s 일 때 구멍 n 의 물 점이 보이는 시간 */
export function jetLife(n: number, s: number): number {
  const nz = NOZZLES[n]!;
  const vy = nz.v[1] * s;
  if (nz.kind === 'drive') return lifeDown(nz.p[1], vy);
  // 곧은 물: 선반에 닿으면 거기서, 못 닿으면 날개 높이로 되떨어질 때까지
  if (s >= STRAIGHT_REACH) return lifeUp(nz.p[1], vy);
  return (2 * vy) / G;
}

export const NOZZLES: Nozzle[] = (() => {
  const out: Nozzle[] = [];
  for (const x of STRAIGHT_X) out.push({ kind: 'straight', p: [x, 1.27, 0], v: [0, STRAIGHT_V, 0], life: lifeUp(1.27, STRAIGHT_V) });
  for (const s of [1, -1]) {
    out.push({
      kind: 'drive',
      p: [s * DRIVE_TIP[0], DRIVE_TIP[1], s * DRIVE_TIP[2]],
      v: [0, DRIVE_V * DRIVE_DIR[1], s * DRIVE_V * DRIVE_DIR[2]],
      life: lifeDown(DRIVE_TIP[1], DRIVE_V * DRIVE_DIR[1])
    });
  }
  return out;
})();

// ───────────── 뿜는 물 jetDots ─────────────
export const JET_DT = 1 / 25;
export const JET_J = 16;
export const JET_OFF = 0.0057;
export const SHRINK = 0.04;

const tmp: number[] = [0, 0, 0];
const tmp2: number[] = [0, 0, 0];

/** 구멍 n 의 j 번째 점. out = [x, y, z, 크기]. 보이지 않으면 false */
export function jetAt(n: number, j: number, t: number, out: number[], fl: Flow = AUTO_FLOW): boolean {
  const nz = NOZZLES[n]!;
  const te = (Math.floor(t / JET_DT) - j) * JET_DT + n * JET_OFF;
  const a = t - te;
  if (a < 0) return false;
  // 그 점이 나온 순간의 세기: 물의 빠르기와 날개의 각속도가 모두 s 배
  const s = fl.sAt(te);
  if (s < 0.02) return false;
  const life = jetLife(n, s);
  if (a > life) return false;
  const the = fl.thAt(te);
  const w = W * s;
  rotY(the, nz.p[0], nz.p[1], nz.p[2], tmp);
  rotY(the, nz.v[0] * s, nz.v[1] * s, nz.v[2] * s, tmp2);
  // 물은 날개의 빠르기도 함께 가지고 나간다: V = vr + ω × P
  const vx = tmp2[0]! + w * tmp[2]!;
  const vy = tmp2[1]!;
  const vz = tmp2[2]! - w * tmp[0]!;
  out[0] = tmp[0]! + vx * a;
  out[1] = tmp[1]! + vy * a - (G * a * a) / 2;
  out[2] = tmp[2]! + vz * a;
  out[3] = Math.min(1, (life - a) / SHRINK);
  return true;
}

// ───────────── 떨어지는 물 dripDots ─────────────
export const DRIP_N = 16;
export const DRIP_DT = 0.5;
export const DRIP_J = 6;
export const DRIP_OFF = 0.031;
/** 곳 i: [반지름, 각(rad)] — 안쪽 여덟은 22.5° + 45°k, 바깥 여덟은 45°k */
export const DRIP_SPOTS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let k = 0; k < 8; k++) out.push([0.55, (22.5 + 45 * k) * DEG]);
  for (let k = 0; k < 8; k++) out.push([0.95, 45 * k * DEG]);
  return out;
})();
export const DRIP_FALL = Math.sqrt((2 * (DRIP_Y0 - GROUND)) / G);
const R_HOLE = 0.36;
const R_FILT = 0.3;
const R_IN = 0.2;
export const SLIDE_V = 0.5;
export const SUMP_V = 0.4;
export const SUMP_Y0 = 0.82;
export const SUMP_Y1 = 0.62;
const T_WALL = (R_HOLE - R_FILT) / SLIDE_V;
const T_IN = 0.2;
const T_DROP = (SUMP_Y0 - SUMP_Y1) / SUMP_V;
export function dripTotal(i: number): number {
  return DRIP_FALL + (DRIP_SPOTS[i]![0] - R_HOLE) / SLIDE_V + T_WALL + T_IN + T_DROP;
}

/** 곳 i 의 j 번째 점. rack = 선반이 보이는가(아니면 바닥에 닿은 뒤부터만 그린다). out = [x, y, z, 크기] */
export function dripAt(i: number, j: number, t: number, rackIn: boolean, out: number[], fl: Flow = AUTO_FLOW): boolean {
  const [r0, al] = DRIP_SPOTS[i]!;
  const te = (Math.floor(t / DRIP_DT) - j) * DRIP_DT + DRIP_OFF * i;
  const a = t - te;
  const total = dripTotal(i);
  if (a < 0 || a > total) return false;
  // 곧은 물이 선반까지 올라가던 때에만 그릇에서 물이 떨어진다(세기가 약하면 물이 선반에 못 닿는다).
  // 그때도 물이 나오고 있으면 날개에서 떨어진 물이 바닥을 따라 거름망으로 모이므로 바닥 위 부분만 그린다. 물이 멎으면 없다.
  const fromRack = fl.sAt(te - RACK_LAG) >= STRAIGHT_REACH - 1e-6;
  if (!fromRack && fl.sAt(te) < 0.02) return false;
  const rack = rackIn && fromRack;
  let r: number;
  let y: number;
  let sc = 1;
  if (a <= DRIP_FALL) {
    if (!rack) return false;
    r = r0;
    y = DRIP_Y0 - (G * a * a) / 2;
    sc = Math.min(1, a / 0.06);
  } else {
    let u = a - DRIP_FALL;
    if (!rack) sc = Math.min(1, u / 0.12);
    const T1 = (r0 - R_HOLE) / SLIDE_V;
    if (u <= T1) {
      r = r0 - SLIDE_V * u;
      y = GROUND;
    } else {
      u -= T1;
      if (u <= T_WALL) {
        r = R_HOLE - SLIDE_V * u;
        y = GROUND;
      } else {
        u -= T_WALL;
        if (u <= T_IN) {
          const f = u / T_IN;
          r = R_FILT + (R_IN - R_FILT) * f;
          y = GROUND + (SUMP_Y0 - GROUND) * f;
        } else {
          u -= T_IN;
          r = R_IN;
          y = SUMP_Y0 - SUMP_V * u;
        }
      }
    }
  }
  out[0] = r * Math.cos(al);
  out[1] = y;
  out[2] = r * Math.sin(al);
  out[3] = Math.min(sc, (total - a) / 0.1);
  return true;
}

// ───────────── 보내는 물 feedDots ─────────────
/** 돌아가는 관(z 0 평면, x·y). 꺾인 곳은 반지름 0.10 으로 둥글게 */
export const RETURN_PIPE: P2[] = roundedPath([[0, 0.56], [0, 0.4], [0.7, 0.4]], [0, 0.1, 0], 10);
/** 보내는 관과 가운데 관(한 줄기로 이어 씀). 위 끝은 날개 가운데통 속(y 1.20) */
export const FEED_PIPE: P2[] = roundedPath([[1.0, 0.6], [1.0, 0.7], [0, 0.7], [0, 1.2]], [0, 0.095, 0.095, 0], 10);
export const PIPE_R = 0.06;
export const PIPE_RIN = 0.045;

/** 점이 가는 길(세계, z 0). 거름통 바닥 → 돌아가는 관 → 펌프 속 → 보내는 관 → 가운데 관 → 날개 가운데(0, 1.19) */
export const FEED_PATH: V3[] = (() => {
  const pts: V3[] = [[0, 0.62, 0]];
  for (const p of RETURN_PIPE) pts.push([p[0], p[1], 0]);
  pts.push([1.0, 0.45, 0]);
  for (let i = 0; i < FEED_PIPE.length; i++) {
    const p = FEED_PIPE[i]!;
    pts.push([p[0], i === FEED_PIPE.length - 1 ? 1.19 : p[1], 0]);
  }
  return pts;
})();

/** 날개 속 길(날개 로컬). 구멍 n 의 입구까지 */
export function bladePath(n: number): V3[] {
  const nz = NOZZLES[n]!;
  const x = nz.p[0];
  if (nz.kind === 'straight') return [[0, 1.19, 0], [x, 1.19, 0], [x, 1.27, 0]];
  const s = x > 0 ? 1 : -1;
  return [[0, 1.19, 0], [s * DRIVE_BASE[0], 1.19, 0], [s * DRIVE_BASE[0], 1.19, s * DRIVE_BASE[2]], [nz.p[0], nz.p[1], nz.p[2]]];
}

export interface Poly {
  pts: V3[];
  cum: number[];
  len: number;
}
export function makePoly(pts: V3[]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1]! };
}
export function polyAt(p: Poly, d: number, out: number[]): void {
  const dd = clamp(d, 0, p.len);
  let i = 1;
  while (i < p.cum.length - 1 && p.cum[i]! < dd) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.cum[i]! - p.cum[i - 1]!;
  const f = seg > 1e-9 ? (dd - p.cum[i - 1]!) / seg : 0;
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
}

export const FEED = makePoly(FEED_PATH);
export const BLADE_POLY: Poly[] = NOZZLES.map((_, n) => makePoly(bladePath(n)));
export const FEED_V = 0.9;
export const FEED_DT = 1 / 3;
export const FEED_J = 16;

/** 줄 b(구멍 b)의 j 번째 점. 날개 속에서는 날개와 함께 돈다. out = [x, y, z, 크기] */
export function feedAt(b: number, j: number, t: number, out: number[], fl: Flow = AUTO_FLOW): boolean {
  // 관 속 물은 세기에 비례하는 빠르기로 간다: 「흐름 시각」 τ 로 셈한다(자동이면 τ = t, 세기 0 이면 멈춤)
  const tau = fl.tauAt(t);
  const te = (Math.floor(tau / FEED_DT) - j) * FEED_DT + b / 18;
  const a = tau - te;
  const s = FEED_V * a;
  const total = FEED.len + BLADE_POLY[b]!.len;
  if (a < 0 || s > total) return false;
  if (s <= FEED.len) polyAt(FEED, s, tmp);
  else {
    polyAt(BLADE_POLY[b]!, s - FEED.len, tmp2);
    rotY(fl.thAt(t), tmp2[0]!, tmp2[1]!, tmp2[2]!, tmp);
  }
  out[0] = tmp[0]!;
  out[1] = tmp[1]!;
  out[2] = tmp[2]!;
  out[3] = Math.min(1, s / 0.06, (total - s) / 0.04);
  return true;
}
