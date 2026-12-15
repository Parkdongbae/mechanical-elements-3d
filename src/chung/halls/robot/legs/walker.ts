// 방 안의 네 발 로봇이 길(닫힌 곡선)을 따라 대각선 두 발씩(트롯) 걷는 움직임.
// 디딘 발은 바닥(계단·경사·울퉁불퉁한 바닥의 높이)에 붙어 있고, 든 발은 다음 디딜 자리로 호를 그리며 옮겨 간다.
// 몸 높이·앞뒤 기울기는 네 발 아래 바닥 높이로 정한다. 멈춤 자리(계기 앞)에서는 서서 살펴본다.

import * as THREE from 'three';
import { Quad, HX, HZ, OFF, STAND_H } from './quad';

export type Terrain = (x: number, z: number) => number;

interface Foot {
  pos: THREE.Vector3;
  on: boolean;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t0: number;
}

export interface Stop {
  /** 길 위 거리(m) */
  s: number;
  /** 서 있는 시간 */
  hold: number;
  id: number;
}

const PHASE = [0, 0.5, 0.5, 0];

export class PathWalker {
  readonly curve: THREE.CatmullRomCurve3;
  readonly length: number;
  s = 0;
  v = 0;
  vMax: number;
  /** 한 주기(초)와 든 채로 있는 비율 */
  T = 0.72;
  sigma = 0.45;
  private clock = 0;
  private feet: Foot[];
  private stopIdx = 0;
  private holdLeft = 0;
  /** 지금 서서 살펴보는 멈춤 자리(없으면 -1) */
  holding = -1;
  onStop: ((id: number) => void) | null = null;
  private bodyPos = new THREE.Vector3();
  private bodyQ = new THREE.Quaternion();
  private tmp = new THREE.Vector3();

  constructor(
    readonly quad: Quad,
    pts: [number, number][],
    readonly ground: Terrain,
    readonly stops: Stop[] = [],
    speed = 0.55,
    s0 = 0
  ) {
    this.curve = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal'
    );
    this.curve.arcLengthDivisions = 600;
    this.length = this.curve.getLength();
    this.vMax = speed;
    this.v = speed;
    this.s = s0;
    while (this.stopIdx < this.stops.length && this.stops[this.stopIdx]!.s < s0) this.stopIdx++;
    this.stopIdx %= Math.max(1, this.stops.length);
    const { p, yaw } = this.at(this.s);
    this.feet = [0, 1, 2, 3].map((i) => {
      const f = this.hipGround(p, yaw, i, 0);
      return { pos: f.clone(), on: true, from: f.clone(), to: f.clone(), t0: 0 };
    });
    this.place();
  }

  /** 길 위 거리 s 의 자리와 방향 */
  at(s: number): { p: THREE.Vector3; yaw: number } {
    const u = (((s / this.length) % 1) + 1) % 1;
    const p = this.curve.getPointAt(u);
    const t = this.curve.getTangentAt(u);
    return { p, yaw: Math.atan2(-t.z, t.x) };
  }

  /** 엉덩이 i 바로 아래(+앞으로 fwd m) 바닥 점 */
  private hipGround(p: THREE.Vector3, yaw: number, i: number, fwd: number): THREE.Vector3 {
    const fx = i < 2 ? HX : -HX;
    const sz = i % 2 === 0 ? -1 : 1;
    const lx = fx + fwd;
    const lz = sz * (HZ + OFF);
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    // 모델 좌표(앞 +x, 오른쪽 +z) → 방 좌표(yaw 만큼 y 축 돌림)
    const x = p.x + lx * c + lz * sn;
    const z = p.z - lx * sn + lz * c;
    return new THREE.Vector3(x, this.ground(x, z), z);
  }

  update(dt: number): void {
    // 멈춤 자리
    const stop = this.stops[this.stopIdx];
    if (this.holding < 0 && stop) {
      const ahead = (((stop.s - this.s) % this.length) + this.length) % this.length;
      const brake = (this.vMax * this.vMax) / (2 * 0.9);
      if (ahead < brake + 0.05) this.v = Math.max(0, Math.min(this.v, Math.sqrt(Math.max(0, 2 * 0.9 * (ahead - 0.02)))));
      else this.v = Math.min(this.vMax, this.v + dt * 0.8);
      if (ahead < 0.03 || (this.v < 0.02 && ahead < 0.2)) {
        this.v = 0;
        this.holding = stop.id;
        this.holdLeft = stop.hold;
        this.onStop?.(stop.id);
      }
    } else if (this.holding >= 0) {
      this.holdLeft -= dt;
      if (this.holdLeft <= 0) {
        this.holding = -1;
        this.stopIdx = (this.stopIdx + 1) % Math.max(1, this.stops.length);
        this.s += 0.06;
      }
    } else this.v = Math.min(this.vMax, this.v + dt * 0.8);
    this.s = (this.s + this.v * dt) % this.length;
    // 걸음 시계: 움직이거나 든 발이 있을 때만 간다(서 있으면 네 발을 모두 딛고 멈춘다)
    const moving = this.v > 0.01;
    const anySwing = this.feet.some((f) => !f.on);
    if (moving || anySwing) this.clock += dt;
    const Ts = this.sigma * this.T;
    const cyc = this.clock / this.T;
    const { p, yaw } = this.at(this.s);
    for (let i = 0; i < 4; i++) {
      const f = this.feet[i]!;
      const ph = (((cyc - PHASE[i]!) % 1) + 1) % 1;
      const sw = ph < this.sigma;
      if (sw && f.on && moving) {
        // 내릴 때의 엉덩이 자리 + 앞으로 반 걸음
        const tLeft = (this.sigma - ph) * this.T;
        const fut = this.at(this.s + this.v * tLeft);
        const a = (this.v * this.T * (1 - this.sigma)) / 2;
        f.on = false;
        f.t0 = this.clock - ph * this.T;
        f.from.copy(f.pos);
        f.to.copy(this.hipGround(fut.p, fut.yaw, i, a));
      }
      if (!f.on) {
        const k = Math.min(1, (this.clock - f.t0) / Ts);
        const e = k * k * (3 - 2 * k);
        f.pos.lerpVectors(f.from, f.to, e);
        f.pos.y += (0.09 + Math.abs(f.to.y - f.from.y) * 0.6) * Math.sin(Math.PI * k);
        if (k >= 1) {
          f.pos.copy(f.to);
          f.on = true;
        }
      }
    }
    void p;
    void yaw;
    this.place();
  }

  /** 발 자리로 몸 높이·기울기를 정하고 관절을 맞춘다 */
  private place(): void {
    const { p, yaw } = this.at(this.s);
    const gf = (this.hipGround(p, yaw, 0, 0).y + this.hipGround(p, yaw, 1, 0).y) / 2;
    const gh = (this.hipGround(p, yaw, 2, 0).y + this.hipGround(p, yaw, 3, 0).y) / 2;
    const pitch = Math.atan2(gf - gh, 2 * HX) * 0.9;
    // 몸은 발 아래 바닥보다 STAND_H 위(디딘 발 높이도 조금 따른다)
    let fy = 0;
    for (const f of this.feet) fy += f.on ? f.pos.y : this.ground(f.pos.x, f.pos.z);
    fy /= 4;
    const base = (gf + gh) / 2 * 0.5 + fy * 0.5;
    // 걸을 때 몸이 살짝 오르내린다
    const bob = this.v > 0.01 ? Math.sin((this.clock / this.T) * Math.PI * 4) * 0.008 : 0;
    this.bodyPos.set(p.x, base + STAND_H - 0.02 + bob, p.z);
    this.bodyQ.setFromEuler(new THREE.Euler(0, yaw, pitch, 'YXZ'));
    this.quad.pose(this.bodyPos, this.bodyQ, this.feet.map((f) => f.pos));
  }

  /** 몸 가운데(월드) */
  body(out = this.tmp): THREE.Vector3 {
    return out.copy(this.bodyPos);
  }
  yaw(): number {
    return this.at(this.s).yaw;
  }
  feetPos(): THREE.Vector3[] {
    return this.feet.map((f) => f.pos);
  }
  contacts(): boolean[] {
    return this.feet.map((f) => f.on);
  }
}
