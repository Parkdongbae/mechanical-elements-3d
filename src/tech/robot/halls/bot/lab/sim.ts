// ★ 로봇 팔 관절로 상자 옮기기의 셈(R-04) — 길이는 모두 cm, 각도는 도(°). 화면을 모르는 순수한 셈이라 dry() 로 여러 갈래를 끝까지 돌려 볼 수 있다.
// 자리: x = 앞, z = 오른쪽, y = 작업대에서 위로. 허리 = 오른쪽이 +. 상자는 손잡이(공)를 잡는다 — 어느 쪽에서 다가가도 잡을 수 있다.
// 값 표(R-04)와 다른 것(까닭은 docs/tech-text/robot/_rulings.md 끝): 어깨가 0°~150° 이면 어깨보다 25 cm 낮은 상자에 닿지 못해 −80°~120° 로 했고,
// 「어깨보다 25 cm 아래」는 상자 손잡이 높이로 잡아 어깨 축이 작업대 위 33 cm 다(거리 셈 47·39·65 cm 는 값 표 그대로).

import { fk, ik } from '../arm';

export const L1 = 30;
export const L2 = 20;
export const REACH = L1 + L2;
/** 어깨 축 높이, 손잡이 가운데 높이 */
export const SH = 33;
export const KH = 8;
export const BOX_H = 6;
export const BOX_HALF = 3;
export const A_POS: [number, number] = [40, 0];
export const B_POS: [number, number] = [0, 30];
export const C_POS: [number, number] = [60, 0];
export const LIMIT: [number, number][] = [
  [-90, 90],
  [-80, 120],
  [-150, 150]
];
/** 처음 자세 */
export const START: [number, number, number] = [-35, 70, -80];
const RAD = Math.PI / 180;
/** 관절 빠르기(°/초) */
const SPEED = [60, 45, 60];
/** 잡히는 거리·놓을 곳으로 보는 거리 */
export const TOUCH = 2.5;
export const PLACE = 3.5;
/** 힘 막대가 빨간 칸에 드는 수평 거리 */
export const HEAVY = 45;

export type Pose = [number, number, number];
export type Hit = '' | 'table' | 'boxTable' | 'column' | 'box';

/** 손끝 [앞쪽 거리 r, 높이 y] */
export function tipOf(p: readonly number[], l1 = L1, l2 = L2): [number, number] {
  const [x, y] = fk(p[1]! * RAD, p[2]! * RAD, l1, l2);
  return [x, y + SH];
}
/** 손끝의 평면 자리 [x, z] */
export function planOf(p: readonly number[], r = tipOf(p)[0]): [number, number] {
  return [r * Math.cos(p[0]! * RAD), r * Math.sin(p[0]! * RAD)];
}
/** 평면 자리 [x, z]·높이 y 에 손끝을 놓는 자세 */
export function solve(x: number, z: number, y: number, up = true, l1 = L1, l2 = L2): Pose {
  const [a, e] = ik(Math.hypot(x, z), y - SH, l1, l2, up);
  return [Math.atan2(z, x) / RAD, a / RAD, e / RAD];
}

/** 이 자세에서 무엇에 닿나. box = 작업대 위 상자의 평면 자리(들고 있으면 null) */
export function hit(p: readonly number[], held: boolean, box: readonly [number, number] | null): Hit {
  const ey = SH + L1 * Math.sin(p[1]! * RAD);
  const [r, y] = tipOf(p);
  // 팔꿈치에는 바깥 반지름 4.55 cm 인 큰 톱니가 있다
  if (ey < 4.6 || y < 1.6) return 'table';
  if (held && y < KH - 0.05) return 'boxTable';
  // 받침판(반지름 9.6 cm)과 허리 톱니: 든 상자는 모서리까지 비켜야 한다
  if (y < (held ? 11 : 5.6) && Math.abs(r) < (held ? 14 : 10.8)) return 'column';
  const ex = L1 * Math.cos(p[1]! * RAD);
  for (const t of [0.35, 0.7, 1]) {
    const x = ex + (r - ex) * t;
    const h = ey + (y - ey) * t;
    if (h < SH - 5 && Math.abs(x) < (held && t === 1 ? 9 : 4.6)) return 'column';
  }
  if (box) {
    const [px, pz] = planOf(p, r);
    if (Math.hypot(px - box[0], pz - box[1]) < BOX_HALF + 1.6 && y < BOX_H + 0.6) return 'box';
  }
  return '';
}

/**
 * 든 상자의 기울기(°). 상자는 손잡이 공에 매달려 바로 서 있으려 하지만, 아래팔이 18° 보다 위를 향하면 집게가 상자 윗면에 닿아 함께 기운다
 * (그대로 세워 두면 집게가 상자를 뚫는다). 작업대에 내려놓을 수 있는 자세에서는 늘 0 이다.
 */
export function boxTilt(p: readonly number[]): number {
  const f = p[1]! + p[2]!;
  return f > 18 ? f - 18 : f < -198 ? f + 198 : 0;
}

export class ArmSim {
  cur: Pose = [...START];
  to: Pose = [...START];
  /** 집게 0 닫힘 ~ 1 벌어짐 */
  grip = 1;
  gripTo = 1;
  held = false;
  /** 상자 A 의 평면 자리와 작업대에서의 높이 */
  box: [number, number] = [...A_POS];
  boxY = 0;
  /** 이번 걸음에 닿아서 멈춘 까닭(한 번 읽으면 비운다) */
  stop: Hit = '';
  place(): void {
    this.cur = [...START];
    this.to = [...START];
    this.grip = this.gripTo = 1;
    this.held = false;
    this.box = [...A_POS];
    this.boxY = 0;
    this.stop = '';
  }
  /** 관절 하나의 목표(범위 안으로) */
  aim(i: number, deg: number): void {
    this.to[i] = Math.min(LIMIT[i]![1], Math.max(LIMIT[i]![0], deg));
  }
  get moving(): boolean {
    return this.cur.some((v, i) => Math.abs(v - this.to[i]!) > 0.05) || Math.abs(this.grip - this.gripTo) > 0.01;
  }
  /** free = 부딪힘을 보지 않는다(정해 둔 길로 움직이는 시범) */
  step(dt: number, free = false): void {
    for (let i = 0; i < 3; i++) {
      const d = this.to[i]! - this.cur[i]!;
      if (Math.abs(d) < 1e-6) continue;
      // 목표 각도와 지금 각도의 차이가 작아지면 느려진다(되먹임)
      const v = Math.min(SPEED[i]!, Math.max(3, Math.abs(d) * 6));
      const next = [...this.cur];
      next[i]! += Math.sign(d) * Math.min(Math.abs(d), v * dt);
      const bad = free ? '' : hit(next, this.held, this.held ? null : this.box);
      if (bad && bad !== hit(this.cur, this.held, this.held ? null : this.box)) {
        this.to[i] = this.cur[i]!;
        this.stop = bad;
      } else this.cur[i] = next[i]!;
    }
    this.grip += Math.sign(this.gripTo - this.grip) * Math.min(Math.abs(this.gripTo - this.grip), dt * 2.6);
    if (this.held) {
      this.box = planOf(this.cur);
      this.boxY = Math.max(0, tipOf(this.cur)[1] - KH);
    } else this.boxY = Math.max(0, this.boxY - dt * 6);
  }
  /** 손끝에서 상자 손잡이까지의 거리 */
  gap(): number {
    const [r, y] = tipOf(this.cur);
    const [x, z] = planOf(this.cur, r);
    return Math.hypot(x - this.box[0], z - this.box[1], y - KH - this.boxY);
  }
  toB(): number {
    return Math.hypot(this.box[0] - B_POS[0], this.box[1] - B_POS[1]);
  }
  /** 어깨 모터가 버티는 힘(무게 × 수평 거리)을 가장 큰 값으로 나눈 것 */
  load(): number {
    return this.held ? Math.abs(tipOf(this.cur)[0]) / REACH : 0;
  }
}

/** 화면 없이 끝까지 돌려 본 갈래들(검증용) */
export function dry(): Record<string, unknown> {
  const far = (p: readonly [number, number]): number => Math.hypot(p[0], p[1], SH - KH);
  const run = (goals: [Pose, (s: ArmSim) => void][]): ArmSim => {
    const s = new ArmSim();
    for (const [to, then] of goals) {
      s.to = [...to];
      for (let i = 0; i < 1200 && s.moving && !s.stop; i++) s.step(1 / 60);
      then(s);
    }
    return s;
  };
  const no = (): void => undefined;
  const grab = (s: ArmSim): void => {
    s.held = s.gap() < TOUCH;
  };
  const out: Record<string, unknown> = { 거리: { A: far(A_POS), B: far(B_POS), C: far(C_POS), 닿는거리: REACH } };
  for (const up of [true, false]) {
    const k = up ? '팔꿈치위' : '팔꿈치아래';
    // 어깨를 먼저 들고 나서 나머지 관절을 맞춘다(사람이 손잡이를 하나씩 움직이는 것과 같게)
    const A = solve(...A_POS, KH, up);
    const lift: Pose = [0, A[1] + 25, A[2]];
    const B = solve(...B_POS, KH, up);
    const s = run([
      [solve(...A_POS, KH + 10, up), no],
      [A, grab],
      [lift, no],
      [[90, lift[1], lift[2]], no],
      [[90, lift[1], B[2]], no],
      [B, no]
    ]);
    out[k] = { 잡음: s.held, B까지: s.toB(), 멈춤: s.stop, A자세: solve(...A_POS, KH, up), B자세: solve(...B_POS, KH, up) };
  }
  out['작업대'] = run([[[-60, -80, 0], no]]).stop;
  out['상자누름'] = run([[solve(...A_POS, KH + 8), no], [solve(...A_POS, 3), no]]).stop;
  out['C로뻗음'] = (() => {
    const p = solve(...C_POS, KH);
    const [r, y] = tipOf(p);
    return { 자세: p, 모자람: Math.hypot(C_POS[0] - r, KH - y) };
  })();
  return out;
}
