// ★ 돛 맞추기 계산(화면과 떨어진 순수 계산) — 위에서 본 바다, x 동쪽 · z 남쪽(북쪽 = −z), 각도 h 는 뱃머리 방향(atan2(z, x), 도 아님 rad).
// 체험용 단순한 모형이에요(값 표 E-09·T1-039 「약 45도」만 사실, 나머지 수는 체험용):
//   α = 바람이 불어오는 쪽과 뱃머리 사이 각. α < 45° → 돛이 힘을 못 받음(가기 어려운 쪽).
//   돛 각 δ(돛줄로 정함, 배 가운데 줄에서 0~90°). 알맞은 각 δ* = α/2(5~90°). δ > α − 10° 이면 돛이 바람결과 나란해져 펄럭임.
//   알맞음 q = 1 − |δ − δ*| / 45 (0.15~1), 펄럭이면 0.05. 각도별 빠르기 몫: 45°→0.55, 60°→0.8, 90°→1, 120°→0.95, 150°→0.85, 180°→0.75.
//   목표 빠르기 = VMAX × 몫 × q × 바람 세기. 빠르기는 1.4초쯤에 따라붙고, 힘이 없으면 천천히 줄어든다.
//   키 손잡이 u(−1 왼쪽 · +1 오른쪽)를 밀면 뱃머리는 반대쪽으로 돈다: dh/dt = −u × 50°/s × (0.3 + 0.7 × min(1, v / 0.9)).
//   돛이 만든 힘은 앞으로 가는 몫(sin δ)과 옆으로 미는 몫(cos δ)으로 나누어 보여 주고, 옆으로 미는 몫은 센터보드가 막는다(배는 옆으로 거의 밀리지 않음).

export const DEG = Math.PI / 180;
export const VMAX = 2.2;
export const NO_GO = 45;
export const TURN = 50 * DEG;
/** 바다 반너비(x)·반깊이(z) */
export const SEA_X = 17;
export const SEA_Z = 12;

const POLAR: [number, number][] = [
  [45, 0.55],
  [60, 0.8],
  [90, 1],
  [120, 0.95],
  [150, 0.85],
  [180, 0.75]
];

export function polar(alphaDeg: number): number {
  if (alphaDeg < NO_GO) return 0;
  for (let i = 1; i < POLAR.length; i++) {
    const [a1, v1] = POLAR[i]!;
    const [a0, v0] = POLAR[i - 1]!;
    if (alphaDeg <= a1) return v0 + ((v1 - v0) * (alphaDeg - a0)) / (a1 - a0);
  }
  return 0.75;
}

/** −π ~ π 로 */
export function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface BoatState {
  x: number;
  z: number;
  h: number;
  v: number;
}

export interface Read {
  /** 바람과 뱃머리 사이 각(도, 0~180) */
  alpha: number;
  /** +1 바람을 오른쪽에서 받음, −1 왼쪽 */
  side: number;
  /** 알맞은 돛 각(도) */
  ideal: number;
  /** 실제 돛 각(도, 바람이 밀어 δ 와 α 중 작은 쪽) */
  boom: number;
  luff: boolean;
  /** 앞으로 미는 힘(0~1)·옆으로 미는 힘(0~1) */
  drive: number;
  fwd: number;
  side2: number;
  target: number;
}

export class SailSim {
  s: BoatState = { x: 0, z: 0, h: 0, v: 0 };
  /** 바람이 불어오는 쪽 각(rad) */
  windFrom = -Math.PI / 2;
  strength = 1;
  sheet = 30;
  tiller = 0;
  r: Read = { alpha: 0, side: 1, ideal: 0, boom: 0, luff: false, drive: 0, fwd: 0, side2: 0, target: 0 };
  edge = false;

  read(): Read {
    const { h } = this.s;
    const fx = Math.cos(h);
    const fz = Math.sin(h);
    const sx = Math.cos(this.windFrom);
    const sz = Math.sin(this.windFrom);
    const dot = Math.max(-1, Math.min(1, fx * sx + fz * sz));
    const alpha = Math.acos(dot) / DEG;
    // 오른쪽 R = (−sin h, cos h)
    const side = -Math.sin(h) * sx + Math.cos(h) * sz >= 0 ? 1 : -1;
    const ideal = Math.max(5, Math.min(90, alpha / 2));
    const d = this.sheet;
    const boom = Math.min(d, alpha);
    const luff = alpha >= NO_GO && d > alpha - 10;
    let q = Math.max(0.15, Math.min(1, 1 - Math.abs(d - ideal) / 45));
    if (luff) q = 0.05;
    const p = polar(alpha);
    const drive = alpha < NO_GO ? 0 : p * q;
    const target = VMAX * drive * this.strength;
    const dd = Math.max(5, boom) * DEG;
    this.r = { alpha, side, ideal, boom, luff, drive, fwd: drive * Math.sin(dd) * 1.6, side2: drive * Math.cos(dd), target };
    return this.r;
  }

  step(dt: number): void {
    const r = this.read();
    const s = this.s;
    const k = r.target > s.v ? 1 / 1.4 : r.drive <= 0.01 ? 0.55 : 1 / 2.2;
    s.v += (r.target - s.v) * Math.min(1, dt * k * 1.6);
    s.v = Math.max(0, s.v);
    s.h = wrap(s.h - this.tiller * TURN * (0.3 + 0.7 * Math.min(1, s.v / 0.9)) * dt);
    s.x += Math.cos(s.h) * s.v * dt;
    s.z += Math.sin(s.h) * s.v * dt;
    this.edge = false;
    if (Math.abs(s.x) > SEA_X - 0.8 || Math.abs(s.z) > SEA_Z - 0.8) {
      s.x = Math.max(-SEA_X + 0.8, Math.min(SEA_X - 0.8, s.x));
      s.z = Math.max(-SEA_Z + 0.8, Math.min(SEA_Z - 0.8, s.z));
      s.v *= 0.3;
      this.edge = true;
    }
  }

  /** 목적지가 뱃머리에서 오른쪽(+)·왼쪽(−)으로 몇 도인지 */
  bearing(tx: number, tz: number): number {
    return wrap(Math.atan2(tz - this.s.z, tx - this.s.x) - this.s.h) / DEG;
  }

  /** 목적지가 가기 어려운 쪽(바람에서 45° 안)에 있는지 */
  upwind(tx: number, tz: number): boolean {
    const a = Math.atan2(tz - this.s.z, tx - this.s.x);
    return Math.abs(wrap(a - this.windFrom)) / DEG < NO_GO;
  }

  /** 바람에 직각인 쪽으로 목적지에서 떨어진 거리 */
  crossOffset(tx: number, tz: number): number {
    const px = -Math.sin(this.windFrom);
    const pz = Math.cos(this.windFrom);
    return (this.s.x - tx) * px + (this.s.z - tz) * pz;
  }
}
