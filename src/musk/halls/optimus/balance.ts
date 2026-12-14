// 「두 발 걷기와 균형」: 로봇이 둥근 판 위에 서 있다. 바닥에 빛나는 칸 = 발바닥이 닿는 범위, 노란 점 = 무게중심이 바닥에 비친 자리.
// 밀면 무게중심이 움직이고(선형 거꾸로 선 진자 모형), 점이 칸 밖으로 나가면 로봇이 쓰러진다. 「발을 내디뎌요」를 켜면 넘어질 것 같을 때 발을 옮겨 칸을 넓힌다.
// 걷기: 원을 그리며 걷는다. 땅에 닿은 발은 제자리에 박혀 있고(미끄러지지 않음), 무게중심이 땅에 닿은 발 위를 지난다.
// 모든 발·다리는 두 뼈 역운동학(robot.ts)으로 발을 바닥에 박아 계산한다. 좌표: 이 그룹 원점 = 판 위 가운데, 로봇 앞 = +z, 왼쪽 = +x.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { sfx } from '../../kit/audio';
import { emissive } from '../../kit/mats';
import { glowSprite } from '../../kit/fx';
import { BODY, RobotRig } from './robot';
import { TEXT } from './data';

const T = TEXT.balance;
const G = 9.81;
const H_COM = 0.95;
const W0 = Math.sqrt(G / H_COM);
/** 서 있을 때 무게중심이 놓이는 자리(발목 기준) */
const REST = { x: 0, z: 0.03 };
/** 발바닥 범위(발목 기준, 발 방향 좌표) */
const FOOT = { zLo: -0.07, zHi: 0.17, xHalf: 0.045 };
const LEG = (BODY.thigh + BODY.shin) * 0.99;
const STEP_T = 0.3;
const DEF_X = 0.1;
const WALK_R = 1.0;
const FLOOR_Y = 0.012;

interface Foot {
  x: number;
  z: number;
  lift: number;
  yaw: number;
}
interface Step {
  foot: number;
  from: { x: number; z: number; yaw: number };
  to: { x: number; z: number; yaw: number };
  t: number;
  dur: number;
  done?: () => void;
}
type Mode = 'stand' | 'fall' | 'fallen' | 'rise' | 'walk';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** 볼록 껍질(단조 사슬) — 발바닥 칸 그리기용 */
function hull(pts: THREE.Vector2[]): THREE.Vector2[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: THREE.Vector2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: THREE.Vector2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (up.length >= 2 && cross(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop();
    up.push(q);
  }
  lo.pop();
  up.pop();
  return lo.concat(up);
}

/** 같은 모양으로 만든 두 계층의 자세를 맞춘다 */
function syncPose(a: THREE.Object3D, b: THREE.Object3D): void {
  b.position.copy(a.position);
  b.quaternion.copy(a.quaternion);
  b.scale.copy(a.scale);
  const n = Math.min(a.children.length, b.children.length);
  for (let i = 0; i < n; i++) syncPose(a.children[i]!, b.children[i]!);
}

export class BalanceStation {
  readonly group = new THREE.Group();
  readonly rig: RobotRig;
  /** 전시 중에 보이는 합쳐 굳힌 로봇(그리기 호출이 적다). 체험이 시작되면 살아 있는 rig 로 바꾼다 */
  private display: RobotRig;
  private fallG = new THREE.Group();
  private feet: Foot[] = [
    { x: DEF_X, z: 0, lift: 0, yaw: 0 },
    { x: -DEF_X, z: 0, lift: 0, yaw: 0 }
  ];
  private c = { x: REST.x, z: REST.z };
  private v = { x: 0, z: 0 };
  private rest = { x: REST.x, z: REST.z };
  private step: Step | null = null;
  private stepsOn = false;
  mode: Mode = 'stand';
  private fall: { B: THREE.Vector3; axis: THREE.Vector3; dir: number; phi: number; w: number; end: number } | null = null;
  private riseT = 0;
  private poly: THREE.Mesh;
  private polyLine: THREE.LineLoop;
  private comDot: THREE.Mesh;
  private comBall: THREE.Group;
  private comLine: THREE.Mesh;
  private arrow: THREE.Group;
  private arrowT = 0;
  private ring: THREE.Mesh;
  private stable = true;
  private msg = '';
  private active = false;
  private regather: { phase: number; foot: number } | null = null;
  private calm = 0;
  /** 걷기 */
  private walkU = 0;
  private walking = false;
  private walkSpeed = 1;
  private walkPaused = false;
  private pendingWalk = false;
  onState: ((msg: string, stable: boolean, margin: number) => void) | null = null;

  constructor(readonly height: number) {
    this.rig = new RobotRig();
    this.group.add(this.fallG);
    this.fallG.add(this.rig.root);
    // 바닥 표시: 발바닥 범위(칸), 무게중심 점, 걷는 길
    const polyGeo = new THREE.BufferGeometry();
    polyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 9), 3));
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    this.poly = new THREE.Mesh(
      polyGeo,
      new THREE.MeshBasicMaterial({ color: 0x5fe6b0, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.poly.position.y = FLOOR_Y;
    this.poly.renderOrder = 2;
    this.polyLine = new THREE.LineLoop(lineGeo, new THREE.LineBasicMaterial({ color: 0xa8ffe0, transparent: true, opacity: 0.9, fog: false }));
    this.polyLine.position.y = FLOOR_Y + 0.002;
    this.group.add(this.poly, this.polyLine);
    this.comDot = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false, depthWrite: false }));
    this.comDot.rotation.x = -Math.PI / 2;
    this.comDot.position.y = FLOOR_Y + 0.004;
    this.comDot.renderOrder = 3;
    this.group.add(this.comDot);
    this.comLine = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, fog: false }));
    this.group.add(this.comLine);
    this.comBall = new THREE.Group();
    this.comBall.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), emissive(0xffd23f, 4)));
    const gs = glowSprite(0xffd23f, 0.4, 0.8);
    this.comBall.add(gs);
    this.rig.pelvis.add(this.comBall);
    this.comBall.position.set(0, 0.04, 0.02);
    // 미는 화살표
    this.arrow = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 14), emissive(0xff8a3d, 4));
    shaft.position.y = -0.17;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 18), emissive(0xff8a3d, 4));
    head.position.y = 0.0;
    this.arrow.add(shaft, head);
    this.arrow.visible = false;
    this.group.add(this.arrow);
    // 걷는 길(원)
    const ringGeo = new THREE.RingGeometry(WALK_R - 0.012, WALK_R + 0.012, 96);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(WALK_R, FLOOR_Y, 0);
    this.group.add(this.ring);
    this.resetState();
    this.display = new RobotRig();
    syncPose(this.rig.root, this.display.root);
    this.display.freeze();
    this.group.add(this.display.root);
    this.rig.root.visible = false;
  }

  // ───────── 바깥에서 쓰는 것 ─────────

  setActive(on: boolean): void {
    this.active = on;
    this.rig.root.visible = on;
    this.display.root.visible = !on;
    if (!on) this.resetState();
  }
  setSteps(on: boolean): void {
    this.stepsOn = on;
  }
  /** 시험용: 현재 상태 */
  debug(): unknown {
    return { mode: this.mode, c: this.c, v: this.v, feet: this.feet.map((f) => ({ ...f })), step: !!this.step, msg: this.msg };
  }
  getMode(): Mode {
    return this.mode;
  }
  isDefaultStance(): boolean {
    return this.feet.every((f, i) => Math.abs(f.x - (i === 0 ? DEF_X : -DEF_X)) < 0.005 && Math.abs(f.z) < 0.005 && f.lift === 0);
  }
  isBusy(): boolean {
    return this.step !== null || this.regather !== null || this.mode === 'fall' || this.mode === 'rise';
  }
  isWalking(): boolean {
    return this.walking;
  }

  /** 모든 것을 처음 모습으로 */
  resetState(): void {
    this.pendingWalk = false;
    this.mode = 'stand';
    this.feet = [
      { x: DEF_X, z: 0, lift: 0, yaw: 0 },
      { x: -DEF_X, z: 0, lift: 0, yaw: 0 }
    ];
    this.c = { x: REST.x, z: REST.z };
    this.v = { x: 0, z: 0 };
    this.rest = { x: REST.x, z: REST.z };
    this.step = null;
    this.fall = null;
    this.regather = null;
    this.walking = false;
    this.walkU = 0;
    this.walkPaused = false;
    this.fallG.position.set(0, 0, 0);
    this.fallG.rotation.set(0, 0, 0);
    this.rig.root.position.set(0, 0, 0);
    this.rig.resetAngles();
    this.arrow.visible = false;
    this.calm = 0;
    this.stable = true;
    this.msg = T.state.stand;
    this.pose(0);
  }

  /** 밀기: dir 0 앞 1 뒤 2 왼쪽 3 오른쪽, level 1~10 */
  push(dir: number, level: number): void {
    if (this.mode !== 'stand' || this.walking || this.regather || (this.step && !this.stepsOn)) return;
    const v = level * 0.2;
    const d = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0]
    ][dir]!;
    this.v.x += d[0]! * v;
    this.v.z += d[1]! * v;
    this.calm = 0;
    // 화살표: 몸 가슴 높이에서 밀리는 쪽으로
    this.arrow.visible = true;
    this.arrowT = 0;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0]!, 0, d[1]!));
    this.arrow.quaternion.copy(q);
    this.arrowDir = new THREE.Vector3(d[0]!, 0, d[1]!);
    this.msg = T.state.lean;
    sfx('whoosh', 0.7);
  }
  private arrowDir = new THREE.Vector3(0, 0, 1);

  /** 발 모으기(제자리 서기) */
  gather(): void {
    if (this.mode !== 'stand' || this.step || this.regather || this.isDefaultStance()) return;
    // 가장 멀리 나간 발을 먼저 제자리로
    const dist = this.feet.map((f, i) => Math.hypot(f.x - (i === 0 ? DEF_X : -DEF_X), f.z));
    const foot = dist[0]! >= dist[1]! ? 0 : 1;
    this.regather = { phase: 0, foot };
  }

  /** 넘어진 로봇 일으키기 */
  standUp(): void {
    if (this.mode !== 'fallen' || !this.fall) return;
    this.mode = 'rise';
    this.riseT = 0;
    this.msg = T.state.stand;
    sfx('whoosh', 0.5);
  }

  startWalk(): void {
    if (this.mode === 'walk') {
      this.walking = true;
      this.msg = T.state.walk;
      return;
    }
    if (this.mode !== 'stand' || this.step || this.regather) return;
    if (!this.isDefaultStance()) {
      // 먼저 발을 모으고, 다 모이면 저절로 걷기 시작한다
      this.pendingWalk = true;
      this.gather();
      return;
    }
    this.pendingWalk = false;
    this.mode = 'walk';
    this.walking = true;
    this.walkPaused = false;
    this.walkU = 0;
    this.msg = T.state.walk;
  }

  /** 멈추기: 이번 걸음을 마치고 두 발이 모두 땅에 닿으면 선다(그 자리에서 다시 걸을 수 있다) */
  stopWalk(): void {
    this.pendingWalk = false;
    this.walking = false;
  }

  setWalkSpeed(k: number): void {
    this.walkSpeed = k;
  }

  // ───────── 한 프레임 ─────────

  update(dt: number, t: number): void {
    if (!this.active) {
      // 전시 중: 서 있는 채 숨 쉬듯 조금 흔들린다
      this.c.x = REST.x + 0.006 * Math.sin(t * 0.9);
      this.c.z = REST.z + 0.006 * Math.sin(t * 0.7 + 1);
      this.pose(dt);
      this.drawOverlay(t);
      return;
    }
    const h = Math.min(dt, 0.05);
    const n = Math.max(1, Math.round(h / (1 / 120)));
    const sdt = h / n;
    for (let i = 0; i < n; i++) this.physics(sdt);
    this.drawOverlay(t);
    this.onState?.(this.msg, this.stable, this.margin());
    // 미는 화살표
    if (this.arrow.visible) {
      this.arrowT += dt;
      const k = this.arrowT / 0.55;
      if (k >= 1) this.arrow.visible = false;
      else {
        const dist = 0.62 - 0.32 * Math.min(1, k * 2.2);
        this.arrow.position.set(this.c.x - this.arrowDir.x * dist, 1.2, this.c.z - this.arrowDir.z * dist);
        const sc = 1 - Math.max(0, (k - 0.6) / 0.4);
        this.arrow.scale.setScalar(Math.max(0.01, sc));
      }
    }
  }

  /** 지금 서 있는 발바닥 범위(축 맞춘 상자, 땅에 닿은 발 기준) */
  private bounds(): { loX: number; hiX: number; loZ: number; hiZ: number } {
    const st = this.step;
    let loX = 9;
    let hiX = -9;
    let loZ = 9;
    let hiZ = -9;
    this.feet.forEach((f, i) => {
      const swinging = st && st.foot === i;
      const x0 = swinging ? st!.from.x : f.x;
      loX = Math.min(loX, x0 - FOOT.xHalf);
      hiX = Math.max(hiX, x0 + FOOT.xHalf);
      if (!swinging) {
        loZ = Math.min(loZ, f.z + FOOT.zLo);
        hiZ = Math.max(hiZ, f.z + FOOT.zHi);
      }
    });
    return { loX, hiX, loZ, hiZ };
  }

  /** 무게중심이 가장 가까운 발바닥 가장자리에서 얼마나 안쪽에 있나(m) */
  private margin(): number {
    const b = this.bounds();
    return Math.min(this.c.x - b.loX, b.hiX - this.c.x, this.c.z - b.loZ, b.hiZ - this.c.z);
  }

  private physics(dt: number): void {
    if (this.mode === 'fall') return this.fallStep(dt);
    if (this.mode === 'rise') return this.riseStep(dt);
    if (this.mode === 'fallen') return;
    if (this.mode === 'walk') return this.walkStep(dt);
    // ── 서 있기: 발목 전략(발목 힘 한도 안에서 누르는 자리 p 를 옮긴다) ──
    const b = this.bounds();
    for (const ax of ['x', 'z'] as const) {
      const lo = ax === 'x' ? b.loX : b.loZ;
      const hi = ax === 'x' ? b.hiX : b.hiZ;
      const xi = this.c[ax] + this.v[ax] / W0;
      const p = clamp(this.rest[ax] + 1.8 * (xi - this.rest[ax]), lo, hi);
      this.v[ax] += W0 * W0 * (this.c[ax] - p) * dt;
      this.c[ax] += this.v[ax] * dt;
    }
    // 걸음(켜져 있을 때): 한계 밖으로 나갈 것 같으면 발을 내디딘다
    if (this.step) {
      this.step.t += dt;
      const k = smooth(this.step.t / this.step.dur);
      const f = this.feet[this.step.foot]!;
      f.x = this.step.from.x + (this.step.to.x - this.step.from.x) * k;
      f.z = this.step.from.z + (this.step.to.z - this.step.from.z) * k;
      f.yaw = this.step.from.yaw + (this.step.to.yaw - this.step.from.yaw) * k;
      f.lift = 0.075 * Math.sin(Math.PI * clamp(this.step.t / this.step.dur, 0, 1));
      if (this.step.t >= this.step.dur) {
        f.lift = 0;
        const done = this.step.done;
        this.step = null;
        done?.();
        sfx('step', 0.9);
      }
    } else if (this.stepsOn && !this.regather) {
      this.maybeStep(b);
    }
    // 쓰러짐 검사: 무게중심이 발바닥 범위를 벗어나면
    const b2 = this.bounds();
    const tol = this.step ? 9 : 0.003;
    let fallAx: 'x' | 'z' | null = null;
    let sign: 1 | -1 = 1;
    if (this.c.z > b2.hiZ + tol) {
      fallAx = 'z';
      sign = 1;
    } else if (this.c.z < b2.loZ - tol) {
      fallAx = 'z';
      sign = -1;
    } else if (this.c.x > b2.hiX + tol) {
      fallAx = 'x';
      sign = 1;
    } else if (this.c.x < b2.loX - tol) {
      fallAx = 'x';
      sign = -1;
    }
    if (fallAx) {
      this.beginFall(fallAx, sign, b2);
      return;
    }
    // 가만해지면: 균형을 되찾음
    const still = Math.abs(this.v.x) + Math.abs(this.v.z) < 0.04 && Math.hypot(this.c.x - this.rest.x, this.c.z - this.rest.z) < 0.02;
    if (!this.step && !this.regather) {
      this.calm = still ? this.calm + dt : 0;
      if (still && this.calm > 0.5) {
        if (!this.isDefaultStance()) this.msg = T.state.recovered;
        else if (this.msg === T.state.lean || this.msg === T.state.step || this.msg === T.state.recovered) this.msg = T.state.stand;
      }
    }
    this.runRegather(dt);
    this.stable = true;
    this.pose(dt);
  }

  /** 넘어질 것 같으면(잡는 점이 범위 밖) 그쪽으로 발을 내디딘다 */
  private maybeStep(b: { loX: number; hiX: number; loZ: number; hiZ: number }): void {
    const xiX = this.c.x + this.v.x / W0;
    const xiZ = this.c.z + this.v.z / W0;
    const over = [
      xiX - (b.hiX - 0.012),
      b.loX + 0.012 - xiX,
      xiZ - (b.hiZ - 0.012),
      b.loZ + 0.012 - xiZ
    ];
    let best = 0;
    for (let i = 1; i < 4; i++) if (over[i]! > over[best]!) best = i;
    if (over[best]! <= 0) return;
    // 방향별로 내디딜 발과 놓을 자리(내디딘 뒤 잡는 점이 발바닥 범위 안에 들도록)
    const grow = Math.exp(W0 * STEP_T);
    let foot = 0;
    let tx = 0;
    let tz = 0;
    if (best === 0 || best === 1) {
      const sg = best === 0 ? 1 : -1;
      foot = sg > 0 ? 0 : 1; // 넘어지는 쪽 발을 옆으로
      const edge = sg > 0 ? b.hiX : b.loX;
      const xiLand = edge + (xiX - edge) * grow;
      const f = this.feet[foot]!;
      tx = clamp(xiLand + sg * 0.03 - sg * FOOT.xHalf, DEF_X, DEF_X + 0.5) * sg;
      if (foot === 1) tx = -clamp(-(xiLand - 0.03 + FOOT.xHalf), DEF_X, DEF_X + 0.5);
      tz = f.z;
    } else {
      const sg = best === 2 ? 1 : -1;
      foot = sg > 0 ? 1 : 0;
      const edge = sg > 0 ? b.hiZ : b.loZ;
      const xiLand = edge + (xiZ - edge) * grow;
      const f = this.feet[foot]!;
      tx = f.x;
      tz = sg > 0 ? xiLand + 0.03 - FOOT.zHi : xiLand - 0.03 - FOOT.zLo;
      tz = clamp(tz, -0.4, 0.5);
    }
    const f = this.feet[foot]!;
    this.step = { foot, from: { x: f.x, z: f.z, yaw: f.yaw }, to: { x: tx, z: tz, yaw: 0 }, t: 0, dur: STEP_T };
    this.msg = T.state.step;
  }

  /** 발 모으기: 체중을 반대 발로 옮기고 → 발을 제자리로 → 체중을 가운데로 */
  private runRegather(dt: number): void {
    const rg = this.regather;
    if (!rg || this.step) return;
    const other = 1 - rg.foot;
    const o = this.feet[other]!;
    const f = this.feet[rg.foot]!;
    const defX = rg.foot === 0 ? DEF_X : -DEF_X;
    if (rg.phase === 0) {
      // 반대 발 위로 체중 옮기기(무게중심 목표 = 그 발)
      this.rest.x = o.x;
      this.rest.z = o.z + REST.z;
      if (Math.abs(this.c.x - this.rest.x) < 0.02 && Math.abs(this.v.x) < 0.06) rg.phase = 1;
    } else if (rg.phase === 1) {
      this.step = { foot: rg.foot, from: { x: f.x, z: f.z, yaw: f.yaw }, to: { x: defX, z: 0, yaw: 0 }, t: 0, dur: 0.45, done: () => (rg.phase = 2) };
    } else if (rg.phase === 2) {
      // 체중을 가운데로, 이어서 남은 발도 제자리로
      this.rest.x = 0;
      this.rest.z = REST.z;
      if (Math.abs(this.c.x) < 0.02 && Math.abs(this.v.x) < 0.06) {
        if (this.isDefaultStance()) {
          this.regather = null;
          this.msg = T.state.stand;
          if (this.pendingWalk) {
            this.pendingWalk = false;
            this.startWalk();
          }
        } else {
          rg.foot = other;
          rg.phase = 0;
        }
      }
    }
    void dt;
  }

  // ───────── 쓰러짐 ─────────

  private beginFall(ax: 'x' | 'z', sign: 1 | -1, b: { loX: number; hiX: number; loZ: number; hiZ: number }): void {
    const mx = (this.feet[0]!.x + this.feet[1]!.x) / 2;
    const mz = (this.feet[0]!.z + this.feet[1]!.z) / 2;
    const B = new THREE.Vector3();
    const axis = new THREE.Vector3();
    let dir = 1;
    if (ax === 'z') {
      B.set(mx, 0, sign > 0 ? b.hiZ : b.loZ);
      axis.set(1, 0, 0);
      dir = sign;
    } else {
      B.set(sign > 0 ? b.hiX : b.loX, 0, mz);
      axis.set(0, 0, 1);
      dir = -sign;
    }
    // 이미 기울어 있는 정도(포즈에 들어 있는 기울기)를 빼고 마저 넘어진다
    const lean0 = Math.abs(ax === 'z' ? Math.atan2(this.c.z - REST.z, H_COM) : Math.atan2(this.c.x, H_COM));
    const w0 = Math.max(0.5, Math.abs(this.v[ax]) / H_COM + 0.25);
    this.fall = { B, axis, dir, phi: 0, w: w0, end: Math.PI / 2 - Math.min(lean0, 0.5) };
    this.fallG.position.copy(B);
    this.rig.root.position.copy(B).negate();
    this.mode = 'fall';
    this.stable = false;
    this.step = null;
    this.regather = null;
    this.msg = T.state.fall;
    sfx('wrong', 0.8);
  }

  private fallStep(dt: number): void {
    const f = this.fall!;
    const lean0 = Math.PI / 2 - f.end;
    f.w += 7.9 * Math.sin(lean0 + f.phi) * dt;
    f.phi += f.w * dt;
    // 팔이 벌어진다
    this.rig.setAngle('shoulder', 1, 20 + 40 * (f.phi / f.end));
    if (f.phi >= f.end) {
      f.phi = f.end;
      this.mode = 'fallen';
      this.msg = T.state.fallen;
      sfx('blip', 0.9);
    }
    this.applyFall();
  }

  private riseStep(dt: number): void {
    const f = this.fall!;
    this.riseT += dt;
    const k = smooth(this.riseT / 1.3);
    f.phi = f.end * (1 - k);
    this.rig.setAngle('shoulder', 1, 20 + 40 * (f.phi / f.end));
    this.applyFall();
    if (k >= 1) {
      this.fallG.position.set(0, 0, 0);
      this.fallG.rotation.set(0, 0, 0);
      this.rig.root.position.set(0, 0, 0);
      this.fall = null;
      this.mode = 'stand';
      this.rig.setAngle('shoulder', 1, 0);
      const b = this.bounds();
      this.c.x = clamp(this.c.x, b.loX + 0.02, b.hiX - 0.02);
      this.c.z = clamp(this.c.z, b.loZ + 0.02, b.hiZ - 0.02);
      this.v = { x: 0, z: 0 };
      this.calm = 0;
      this.stable = true;
      this.msg = T.state.stand;
      if (!this.isDefaultStance()) this.gather();
      this.pose(0);
    }
  }

  private applyFall(): void {
    const f = this.fall!;
    this.fallG.rotation.set(0, 0, 0);
    this.fallG.position.copy(f.B);
    this.fallG.quaternion.setFromAxisAngle(f.axis, f.dir * f.phi);
    this.group.updateMatrixWorld(true);
    // 바닥 아래로 파고들지 않게 올린다
    const box = new THREE.Box3().setFromObject(this.rig.root);
    const y0 = this.group.getWorldPosition(new THREE.Vector3()).y;
    const lift = Math.max(0, y0 + 0.006 - box.min.y);
    this.fallG.position.y = f.B.y + lift;
  }

  // ───────── 자세(역운동학) ─────────

  /** 서 있는 자세: 엉덩이를 무게중심 아래로, 발은 박아 두고 다리를 맞춘다 */
  private pose(_dt: number): void {
    const r = this.rig;
    const grounded = this.feet.filter((f, i) => !(this.step && this.step.foot === i) && f.lift === 0);
    const gx = this.feet.reduce((s, f) => s + f.x, 0) / 2;
    const gz = this.feet.reduce((s, f) => s + f.z, 0) / 2;
    const pz = this.c.z - REST.z;
    const px = this.c.x - REST.x;
    // 엉덩이 높이: 땅에 닿은 발에 다리가 닿는 만큼
    let y = 9;
    for (const f of grounded.length ? grounded : this.feet) {
      const i = this.feet.indexOf(f);
      const hx = px + (i === 0 ? BODY.hipX : -BODY.hipX);
      const dh = Math.hypot(hx - f.x, pz - f.z);
      y = Math.min(y, BODY.ankle + Math.sqrt(Math.max(0.05, LEG * LEG - dh * dh)));
    }
    r.pelvis.position.set(px, y, pz);
    const leanZ = Math.atan2(pz - gz, 0.935);
    const leanX = -Math.atan2(px - gx, 0.935);
    r.pelvis.rotation.set(clamp(leanZ, -0.7, 0.7), 0, clamp(leanX, -0.7, 0.7));
    // 팔: 빠르게 기울수록 균형을 잡으려고 벌어진다
    const sp = clamp(Math.hypot(this.v.x, this.v.z) / 0.8, 0, 1);
    if (this.mode === 'stand') {
      r.setAngle('shoulder', 1, 6 + 55 * sp);
      r.setAngle('shoulder', 0, 10 * sp * Math.sign(this.v.z || 0));
    }
    r.root.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      r.ikLeg(i, new THREE.Vector3(f.x, BODY.ankle + f.lift, f.z), f.yaw, new THREE.Vector3(0, 0, 1));
    }
  }

  // ───────── 걷기 ─────────

  private walkStep(dt: number): void {
    if (this.walkPaused) {
      if (this.walking) this.walkPaused = false;
      else return;
    }
    const tStep = 0.95 / this.walkSpeed;
    const prev = this.walkU;
    this.walkU += dt / tStep;
    // 멈추기: 걸음이 끝나 두 발이 모두 땅에 닿은 순간에 멈춘다
    if (!this.walking && Math.floor(this.walkU) > Math.floor(prev) && prev > 0) {
      this.walkU = Math.floor(this.walkU);
      this.walkPaused = true;
      this.msg = T.state.stand;
    }
    const u = this.walkU;
    const k = Math.floor(u);
    const fr = u - k;
    const S = 0.36; // 한 걸음 길이(기준 원 위, m)
    const arc = (i: number): number => (i < 0 ? 0 : i === 0 ? S / 2 : S * i);
    const side = (i: number): number => (i % 2 === 0 ? -1 : 1); // 짝수 걸음 = 오른발(-1), 홀수 = 왼발(+1)
    const refPos = (a: number, lat: number): { x: number; z: number; yaw: number } => {
      const phi = a / WALK_R;
      return { x: WALK_R * (1 - Math.cos(phi)) + Math.cos(phi) * lat, z: WALK_R * Math.sin(phi) - Math.sin(phi) * lat, yaw: phi };
    };
    // 발 두 개: 서 있는 발은 지난 걸음에 놓은 자리에 그대로, 나가는 발은 두 걸음 전 자리 → 이번 자리
    const swingStart = refPos(arc(k - 2), 0.1 * side(k));
    const swingEnd = refPos(arc(k), 0.1 * side(k));
    const stance = refPos(arc(k - 1), 0.1 * side(k - 1));
    const swingI = side(k) > 0 ? 0 : 1;
    const stanceI = 1 - swingI;
    const sw = clamp((fr - 0.12) / 0.76, 0, 1);
    const e = smooth(sw);
    const sf = this.feet[swingI]!;
    sf.x = swingStart.x + (swingEnd.x - swingStart.x) * e;
    sf.z = swingStart.z + (swingEnd.z - swingStart.z) * e;
    sf.yaw = swingStart.yaw + (swingEnd.yaw - swingStart.yaw) * e;
    sf.lift = sw > 0 && sw < 1 ? 0.065 * Math.sin(Math.PI * sw) : 0;
    const tf = this.feet[stanceI]!;
    tf.x = stance.x;
    tf.z = stance.z;
    tf.yaw = stance.yaw;
    tf.lift = 0;
    // 엉덩이(무게중심): 두 발로 서 있는 동안 서 있을 발 위로 재빨리 옮겨 가고, 한 발로 서 있는 동안은 그 발바닥 안에서 천천히 앞으로
    let d: number;
    if (fr < 0.12) d = -S / 2 + 0.15 * smooth(fr / 0.12);
    else if (fr <= 0.88) d = -0.03 + 0.15 * ((fr - 0.12) / 0.76);
    else d = 0.12 + (S / 2 - 0.12) * smooth((fr - 0.88) / 0.12);
    const g = fr < 0.12 ? smooth(fr / 0.12) : fr <= 0.88 ? 1 : 1 - smooth((fr - 0.88) / 0.12);
    const pel = refPos(arc(k - 1) + d, 0.068 * side(k - 1) * g);
    this.c.x = pel.x;
    this.c.z = pel.z;
    this.stable = true;
    this.poseWalk(pel, stanceI);
  }

  private poseWalk(pel: { x: number; z: number; yaw: number }, stanceI: number): void {
    const r = this.rig;
    // 골반 높이: 땅에 닿은 발(서 있는 발 + 두 발 지지 중이면 다른 발도)이 모두 닿을 수 있는 높이 중 가장 낮은 것 — 다리가 다 펴져 발이 끌려가지 않게
    let y = Infinity;
    for (let i = 0; i < 2; i++) {
      const f0 = this.feet[i]!;
      if (i !== stanceI && f0.lift > 0) continue;
      const hipI = i === 0 ? BODY.hipX : -BODY.hipX;
      const hx = pel.x + Math.cos(pel.yaw) * hipI;
      const hz = pel.z - Math.sin(pel.yaw) * hipI;
      const dh = Math.hypot(hx - f0.x, hz - f0.z);
      y = Math.min(y, BODY.ankle + f0.lift + Math.sqrt(Math.max(0.05, LEG * LEG - dh * dh)) - 0.004);
    }
    r.pelvis.position.set(pel.x, y, pel.z);
    r.pelvis.rotation.set(0, pel.yaw, 0);
    // 팔은 반대쪽 다리와 함께 흔든다
    const ph = Math.sin(this.walkU * Math.PI) * 0.38;
    r.shoulder[0]!.rotation.x = -ph;
    r.shoulder[1]!.rotation.x = ph;
    r.waist.rotation.set(0, -ph * 0.25, 0);
    r.root.updateMatrixWorld(true);
    const fwd = new THREE.Vector3(Math.sin(pel.yaw), 0, Math.cos(pel.yaw));
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      r.ikLeg(i, new THREE.Vector3(f.x, BODY.ankle + f.lift, f.z), f.yaw, fwd);
    }
  }

  // ───────── 바닥 표시 ─────────

  private drawOverlay(t: number): void {
    // 땅에 닿은 발의 모서리 → 볼록 껍질
    const pts: THREE.Vector2[] = [];
    this.feet.forEach((f, i) => {
      const swinging = this.step && this.step.foot === i ? true : f.lift > 0.004;
      if (swinging) return;
      const c = Math.cos(f.yaw);
      const s = Math.sin(f.yaw);
      for (const [lx, lz] of [
        [-FOOT.xHalf, FOOT.zLo],
        [FOOT.xHalf, FOOT.zLo],
        [FOOT.xHalf, FOOT.zHi],
        [-FOOT.xHalf, FOOT.zHi]
      ] as const) {
        pts.push(new THREE.Vector2(f.x + c * lx + s * lz, f.z - s * lx + c * lz));
      }
    });
    if (pts.length >= 3) {
      const h = hull(pts).slice(0, 8);
      const n = h.length;
      let cx = 0;
      let cz = 0;
      for (const q of h) {
        cx += q.x / n;
        cz += q.y / n;
      }
      const pa = this.poly.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const a = h[i]!;
        const b = h[(i + 1) % n]!;
        pa.setXYZ(i * 3, cx, 0, cz);
        pa.setXYZ(i * 3 + 1, a.x, 0, a.y);
        pa.setXYZ(i * 3 + 2, b.x, 0, b.y);
      }
      pa.needsUpdate = true;
      this.poly.geometry.setDrawRange(0, n * 3);
      const la = this.polyLine.geometry.attributes.position as THREE.BufferAttribute;
      h.forEach((q, i) => la.setXYZ(i, q.x, 0, q.y));
      la.needsUpdate = true;
      this.polyLine.geometry.setDrawRange(0, n);
    }
    // 무게중심 점·선: 몸에 붙은 공의 바닥 그림자 자리
    const ball = this.comBall.getWorldPosition(new THREE.Vector3());
    this.group.worldToLocal(ball);
    const fallen = this.mode === 'fall' || this.mode === 'fallen';
    this.comDot.position.set(ball.x, FLOOR_Y + 0.004, ball.z);
    const hgt = Math.max(0.01, ball.y - FLOOR_Y);
    this.comLine.position.set(ball.x, FLOOR_Y + hgt / 2, ball.z);
    this.comLine.scale.set(1, hgt, 1);
    const ok = !fallen && this.stable;
    (this.poly.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x5fe6b0 : 0xff6a5a);
    (this.polyLine.material as THREE.LineBasicMaterial).color.setHex(ok ? 0xa8ffe0 : 0xffb0a8);
    (this.comDot.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0xffd23f : 0xff5a3a);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = this.mode === 'walk' || this.walking ? 0.22 + 0.08 * Math.sin(t * 3) : 0;
  }

  dispose(): void {
    this.poly.geometry.dispose();
    this.polyLine.geometry.dispose();
  }
}

/** 체험 */
export class BalanceExp implements Experience {
  private modeI = 0;
  private dir = 0;
  private level = 2;
  private msg: HTMLElement | null = null;
  private meter: { el: HTMLElement; set(k: number, text?: string): void } | null = null;
  private pushBox: HTMLElement | null = null;
  private walkBox: HTMLElement | null = null;
  private noteEl: HTMLElement | null = null;
  private strat = 0;
  private startBtn: HTMLButtonElement | null = null;

  constructor(private st: BalanceStation, private center: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const p = x.panel;
    const st = this.st;
    st.setActive(true);
    p.text(T.intro);
    p.choices(T.modes, (i) => this.setMode(i), this.modeI);
    // 밀어 보기
    const pb = (this.pushBox = document.createElement('div'));
    p.body.appendChild(pb);
    const add = <E extends HTMLElement>(el: E): E => {
      pb.appendChild(el);
      return el;
    };
    add(p.text(T.pushDir, 'mk-exp-small'));
    add(p.choices(T.pushDirs, (i) => (this.dir = i), this.dir).el);
    add(p.text(T.pushHint, 'mk-exp-small'));
    add(
      p.slider({ label: T.strength, min: 1, max: 10, step: 1, value: this.level, format: T.strengthFmt, ends: T.strengthEnds, onInput: (v) => (this.level = v) }).el
    );
    add(p.text(T.strategy, 'mk-exp-small'));
    add(
      p.choices(T.strategies, (i) => {
        this.strat = i;
        st.setSteps(i === 1);
        if (this.noteEl) this.noteEl.textContent = T.strategyNote[i]!;
      }, this.strat).el
    );
    this.noteEl = add(p.text(T.strategyNote[this.strat]!, 'mk-exp-small'));
    add(p.button(T.push, () => st.push(this.dir, this.level), true));
    add(
      p.button(T.gather, () => {
        st.gather();
      })
    );
    add(p.button(T.standUp, () => st.standUp()));
    // 걸어 보기
    const wb = (this.walkBox = document.createElement('div'));
    p.body.appendChild(wb);
    this.startBtn = p.button(T.walkStart, () => this.toggleWalk(), true);
    wb.appendChild(this.startBtn);
    wb.appendChild(p.button(T.walkReset, () => st.resetState()));
    wb.appendChild(
      p.slider({ label: T.walkSpeed, min: 60, max: 140, step: 5, value: 100, format: T.walkSpeedFmt, onInput: (v) => st.setWalkSpeed(v / 100) }).el
    );
    wb.appendChild(p.text(T.walkNote, 'mk-exp-small'));
    // 공통
    this.meter = p.meter(T.meterCom);
    this.msg = p.text(T.state.stand, 'mk-exp-note');
    p.text(T.model, 'mk-exp-small');
    st.onState = (m, stable, margin) => {
      if (this.msg && this.msg.textContent !== m) this.msg.textContent = m;
      this.meter?.set(clamp(margin / 0.07, 0, 1), stable ? T.state.stable : T.state.unstable);
      if (this.startBtn) this.startBtn.textContent = st.isWalking() ? T.walkStop : T.walkStart;
    };
    this.xc = x;
    this.setMode(0);
    x.setOrbitLimits(2, 8);
  }

  private xc: ExperienceCtx | null = null;

  /** 모드마다 카메라: 서서 밀 때는 가까이, 걸을 때는 원 전체가 보이게 */
  private frame(first: boolean): void {
    const x = this.xc;
    if (!x) return;
    const c = this.center;
    if (this.modeI === 0) x.focus({ pos: [c.x + 0.5, c.y + 1.5, c.z + 3.9], target: [c.x + 0.45, c.y + 0.85, c.z] }, first ? 1.0 : 0.9);
    else x.focus({ pos: [c.x + 1.3, c.y + 3.2, c.z + 5.2], target: [c.x + 1.3, c.y + 0.6, c.z] }, first ? 1.0 : 0.9);
  }

  private toggleWalk(): void {
    const st = this.st;
    if (st.isWalking()) st.stopWalk();
    else st.startWalk();
  }

  private setMode(i: number): void {
    this.modeI = i;
    if (this.pushBox) this.pushBox.style.display = i === 0 ? '' : 'none';
    if (this.walkBox) this.walkBox.style.display = i === 1 ? '' : 'none';
    this.st.resetState();
    this.frame(false);
  }

  update(): void {}

  exit(): void {
    this.st.onState = null;
    this.st.setActive(false);
    this.xc = null;
    this.msg = null;
  }
}
