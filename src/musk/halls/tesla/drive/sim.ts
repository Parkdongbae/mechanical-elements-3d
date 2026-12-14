// 운전 체험 차 물리(단순화): 자전거 모델(조향각대로 호를 그림, 옆 미끄럼 없음), 앞뒤 힘 = 구동·회생·마찰 브레이크·구름·공기·중력.
// 에너지 방향이 핵심: 가속 = 배터리에서 나감(+), 발 뗌·내리막 회생 = 배터리로 들어옴(−).
// 차종 값은 화면에 숫자로 쓰지 않는다(상대 비교만). 사이버트럭 배터리 약 123kWh·845마력(약 630kW)만 사실 문서 값.

import type { DriveCarId } from './data';
import { BOUND, RAIL_OFF, ROAD_HALF, CURB_W, ROAD_LIFT, terrainH, type Track } from './track';

export interface CarSpec {
  mass: number;
  /** 낮은 속도에서 최대 가속(m/s², 접지 한계) */
  accel: number;
  /** 최대 구동 전력 W */
  power: number;
  /** 회생 최대 감속 m/s² · 최대 회생 전력 W */
  regenA: number;
  regenP: number;
  /** 공기 저항 CdA(m²) */
  cda: number;
  /** 배터리 kWh(체험 안 계산용) */
  cap: number;
  motors: 1 | 2 | 3;
  driven: 'rear' | 'awd' | 'tri';
}

export const SPECS: Record<DriveCarId, CarSpec> = {
  model3: { mass: 1760, accel: 4.3, power: 200e3, regenA: 1.7, regenP: 85e3, cda: 0.58, cap: 60, motors: 1, driven: 'rear' },
  modelY: { mass: 1980, accel: 5.9, power: 300e3, regenA: 1.7, regenP: 110e3, cda: 0.65, cap: 75, motors: 2, driven: 'awd' },
  cybertruck: { mass: 3100, accel: 8.2, power: 630e3, regenA: 1.7, regenP: 200e3, cda: 1.25, cap: 123, motors: 3, driven: 'tri' }
};

export const MAX_ACCEL = 8.2;
const G = 9.81;
const VMAX = 45;
const A_LAT = 8.5;
/** 페달이 이만큼 아래면 회생(한 페달 운전), 위면 구동 */
const P0 = 0.2;

export interface Controls {
  /** 가속 페달 0~1 */
  pedal: number;
  /** 브레이크 0~1 */
  brake: number;
  /** 조향 −1(오른쪽)~1(왼쪽) — delta 가 있으면 무시 */
  steer: number;
  /** 자동 운전이 정한 바퀴 각(rad) */
  delta?: number;
  /** 후진 의도(S 를 누르고 있음) */
  reverseHold: boolean;
}

export type Event = 'rail' | 'bound' | null;

export class CarSim {
  spec: CarSpec;
  x = 0;
  z = 0;
  y = 0;
  yaw = 0;
  v = 0;
  delta = 0;
  gear: 'D' | 'R' = 'D';
  wheelbase: number;
  halfWidth: number;
  wheelR: number;
  /** 배터리 kWh */
  energy: number;
  /** 배터리 전력 kW(+ 나감, − 들어옴) */
  powerKW = 0;
  /** 이번 프레임 회생 전력 kW(≥0) */
  regenKW = 0;
  /** 이번 프레임 마찰 브레이크로 버린 전력 kW */
  heatKW = 0;
  /** 누적: 회생으로 되찾은 kWh, 마찰 브레이크로 버린 kWh */
  regenSum = 0;
  heatSum = 0;
  latAcc = 0;
  lonAcc = 0;
  slopePitch = 0;
  slopeRoll = 0;
  spin = 0;
  surface: 'road' | 'curb' | 'grass' | 'rough' | 'pad' = 'road';
  near = { i: 0, d: 0, s: 0 };
  charging = false;
  private revTimer = 0;
  event: Event = null;

  constructor(spec: CarSpec, dims: { wheelbase: number; width: number; wheelR: number }, startPct = 0.64) {
    this.spec = spec;
    this.wheelbase = dims.wheelbase;
    this.halfWidth = dims.width / 2;
    this.wheelR = dims.wheelR;
    this.energy = spec.cap * startPct;
  }

  get pct(): number {
    return (this.energy / this.spec.cap) * 100;
  }

  place(tr: Track, i: number, off: number, v = 0): void {
    const p = tr.point(i, off);
    this.x = p.x;
    this.z = p.z;
    this.yaw = tr.yawAt(i);
    this.v = v;
    this.delta = 0;
    this.gear = 'D';
    this.revTimer = 0;
    this.near = tr.nearestGlobal(this.x, this.z);
    this.y = terrainH(this.x, this.z) + ROAD_LIFT;
    this.lonAcc = 0;
    this.latAcc = 0;
  }

  /** 자동 운전·화면이 쓰는 최대 바퀴 각(속도에 따라 줄어듦) */
  maxDelta(v = this.v): number {
    return Math.min(0.6, Math.atan((this.wheelbase * A_LAT) / Math.max(v * v, 1)));
  }

  step(dt: number, c: Controls, tr: Track): void {
    const s = this.spec;
    const m = s.mass;
    this.event = null;
    // ── 조향 ──
    const dmax = this.maxDelta(Math.abs(this.v));
    const want = c.delta !== undefined ? Math.max(-dmax, Math.min(dmax, c.delta)) : c.steer * dmax;
    const rate = 1.6;
    this.delta += Math.max(-rate * dt, Math.min(rate * dt, want - this.delta));
    this.delta = Math.max(-dmax, Math.min(dmax, this.delta));

    // ── 비탈 ──
    const L = this.wheelbase;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const lx = Math.cos(this.yaw);
    const lz = -Math.sin(this.yaw);
    const hf = terrainH(this.x + fx * L * 0.5, this.z + fz * L * 0.5);
    const hr = terrainH(this.x - fx * L * 0.5, this.z - fz * L * 0.5);
    const hl = terrainH(this.x + lx * this.halfWidth, this.z + lz * this.halfWidth);
    const hR = terrainH(this.x - lx * this.halfWidth, this.z - lz * this.halfWidth);
    const slope = (hf - hr) / L;
    this.slopePitch = Math.atan(slope);
    this.slopeRoll = Math.atan((hl - hR) / (this.halfWidth * 2));
    const aGrav = (-G * slope) / Math.sqrt(1 + slope * slope);

    // ── 앞뒤 힘 ──
    const v = this.v;
    const av = Math.abs(v);
    let aDrive = 0; // 진행 방향(+앞) 구동
    let aRes = 0; // 움직임을 거스르는 크기(≥0)
    let regenA = 0;
    let brakeA = 0;
    if (this.gear === 'D') {
      if (c.brake > 0 && av < 0.4 && c.pedal < 0.05 && c.reverseHold) {
        this.revTimer += dt;
        if (this.revTimer > 0.35) {
          this.gear = 'R';
          this.revTimer = 0;
        }
      } else this.revTimer = 0;
      if (c.pedal > P0 && this.energy > 0) {
        const p = (c.pedal - P0) / (1 - P0);
        aDrive = p * Math.min(s.accel, s.power / (m * Math.max(av, 0.5)));
        if (v >= VMAX) aDrive = Math.min(aDrive, 0);
      } else if (v > 0.05) {
        const k = 1 - c.pedal / P0;
        const taper = av < 2 ? 0.45 + 0.55 * (av / 2) : 1;
        regenA = k * Math.min(s.regenA, s.regenP / (m * av)) * taper;
      }
    } else {
      // 후진: S(브레이크 키) = 뒤로 가속, W = 브레이크
      if (c.reverseHold && c.brake > 0) {
        aDrive = v > -4 ? -2.4 : 0;
      } else if (c.pedal > 0.05) {
        brakeA = 6;
        if (av < 0.3) {
          this.gear = 'D';
          brakeA = 0;
        }
      } else if (v < -0.05) regenA = 1.2;
    }
    if (this.gear === 'D' && c.brake > 0 && av > 0.01) brakeA = Math.max(brakeA, 8 * c.brake);
    // 바닥 종류
    const nr = tr.nearest(this.x, this.z, this.near.i);
    this.near = nr;
    const ad = Math.abs(nr.d);
    const onPad = tr.onPad(this.x, this.z);
    let roll = 0.12;
    if (onPad) this.surface = 'pad';
    else if (ad < ROAD_HALF) this.surface = 'road';
    else if (ad < ROAD_HALF + CURB_W && tr.curb[nr.i]) this.surface = 'curb';
    else if (ad < BOUND - 4) this.surface = 'grass';
    else this.surface = 'rough';
    if (this.surface === 'grass') roll = 0.7;
    if (this.surface === 'rough') roll = 2.6;
    const drag = ((0.5 * 1.2 * s.cda) / m) * v * v;
    aRes = regenA + brakeA + (av > 0.05 ? roll + drag : 0);

    let v1 = v + (aDrive + aGrav) * dt;
    if (v1 > 0) v1 = Math.max(0, v1 - aRes * dt);
    else if (v1 < 0) v1 = Math.min(0, v1 + aRes * dt);
    // 멈춤 유지(한 페달 운전의 정지 유지): 발 떼고 거의 멈췄고 비탈이 심하지 않으면 그대로 선다
    const holding = (this.gear === 'D' ? c.pedal <= P0 : !(c.reverseHold && c.brake > 0)) && Math.abs(v1) < 0.3 && Math.abs(aGrav) < 3.2 && av < 0.6;
    if (holding || (c.brake > 0 && Math.abs(v1) < 0.3 && this.gear === 'D' && !c.reverseHold)) v1 = 0;
    v1 = Math.max(-5, Math.min(VMAX, v1));
    this.lonAcc = (v1 - v) / Math.max(dt, 1e-4);
    this.v = v1;

    // ── 에너지(배터리 전력) ──
    const vm = (Math.abs(v) + Math.abs(v1)) / 2;
    const pDrive = m * Math.abs(aDrive) * vm;
    const pRegen = m * regenA * vm * 0.85;
    const pHeat = m * brakeA * vm;
    const aux = vm > 0.1 ? 1200 : 400;
    let pBatt = pDrive / 0.9 + aux - pRegen;
    if (this.charging) pBatt = -this.spec.cap * 3.6e6 * 0.012; // 빨리 감기: 초당 1.2%
    this.energy = Math.max(0, Math.min(s.cap, this.energy - (pBatt * dt) / 3.6e6));
    this.powerKW = pBatt / 1000;
    this.regenKW = pRegen / 1000;
    this.heatKW = pHeat / 1000;
    this.regenSum += (pRegen * dt) / 3.6e6;
    this.heatSum += (pHeat * dt) / 3.6e6;

    // ── 움직이기(자전거 모델) ──
    const yawRate = (this.v / L) * Math.tan(this.delta);
    this.yaw += yawRate * dt;
    this.x += Math.sin(this.yaw) * this.v * dt;
    this.z += Math.cos(this.yaw) * this.v * dt;
    this.latAcc = this.v * yawRate;
    this.spin += (this.v / this.wheelR) * dt;

    // ── 가드레일·주행장 경계 ──
    const n2 = tr.nearest(this.x, this.z, nr.i);
    const lim = RAIL_OFF - this.halfWidth - 0.15;
    let push = 0;
    if (tr.railL[n2.i] && n2.d > lim && n2.d < RAIL_OFF + 2) push = lim - n2.d;
    else if (tr.railR[n2.i] && n2.d < -lim && n2.d > -RAIL_OFF - 2) push = -lim - n2.d;
    if (push !== 0) {
      this.event = 'rail';
    } else if (Math.abs(n2.d) > BOUND) {
      push = (n2.d > 0 ? BOUND : -BOUND) - n2.d;
      this.event = 'bound';
    }
    if (push !== 0) {
      this.x += tr.leftX(n2.i) * push;
      this.z += tr.leftZ(n2.i) * push;
      // 방향을 길과 나란히 돌리고 속도를 줄인다
      const ty = tr.yawAt(n2.i);
      let dy = ty - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (Math.abs(dy) > Math.PI / 2) dy = Math.atan2(Math.sin(dy + Math.PI), Math.cos(dy + Math.PI));
      this.yaw += dy * 0.5;
      this.v *= this.event === 'rail' ? 0.55 : 0.3;
    }
    // 기둥(문·표지·충전기): 차를 원 두 개(앞·뒤)로 보고 밀어낸다
    for (const [ox, oz, orad] of tr.marks.obstacles) {
      for (const k of [-0.3, 0.3]) {
        const cx = this.x + Math.sin(this.yaw) * this.wheelbase * k;
        const cz = this.z + Math.cos(this.yaw) * this.wheelbase * k;
        const dx = cx - ox;
        const dz = cz - oz;
        const rr = orad + this.halfWidth * 0.95;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          this.x += (dx / d) * (rr - d);
          this.z += (dz / d) * (rr - d);
          if (Math.abs(this.v) > 1) this.event = 'rail';
          this.v *= 0.4;
        }
      }
    }
    this.near = n2;
    this.y = terrainH(this.x, this.z) + (this.surface === 'road' || this.surface === 'pad' || this.surface === 'curb' ? ROAD_LIFT : 0);
  }
}

/** 자동 운전(감독형) — 오른쪽 차로 가운데를 따라가는 추종(퓨어 퍼슈트) + 굽은 길 앞에서 속도 낮춤 */
export function autopilot(car: CarSim, tr: Track, lane: number): { pedal: number; brake: number; delta: number } {
  const v = Math.max(0, car.v);
  const Ld = 7 + 0.55 * v;
  const steps = Math.round(Ld / tr.ds);
  const ti = tr.wrap(car.near.i + steps);
  const tx = tr.X[ti]! + tr.leftX(ti) * lane;
  const tz = tr.Z[ti]! + tr.leftZ(ti) * lane;
  const dx = tx - car.x;
  const dz = tz - car.z;
  const lx = Math.cos(car.yaw);
  const lz = -Math.sin(car.yaw);
  const xl = dx * lx + dz * lz;
  const d2 = dx * dx + dz * dz;
  const delta = Math.atan((2 * car.wheelbase * xl) / Math.max(d2, 1));
  // 앞길에서 가장 굽은 곳
  let kmax = 0;
  const look = Math.round((40 + v * 3) / tr.ds);
  for (let j = 0; j < look; j += 2) kmax = Math.max(kmax, Math.abs(tr.K[tr.wrap(car.near.i + j)]!));
  const vt = Math.min(80 / 3.6, Math.sqrt(2.6 / Math.max(kmax, 1e-4)));
  const err = vt - v;
  let pedal = 0;
  let brake = 0;
  if (err > 0.2) pedal = Math.min(1, P0 + 0.05 + err * 0.12);
  else if (err > -1.5) pedal = Math.max(0, P0 * (1 + err / 1.5)); // 반쯤 회생
  else {
    pedal = 0;
    if (err < -4) brake = Math.min(0.6, (-err - 4) * 0.08);
  }
  return { pedal, brake, delta };
}
