// 전시대 charging-parking: 충전·주차 로봇 미니 장면(실물 크기).
// 납작한 주차 로봇 둘이 차 밑으로 들어가 바퀴를 들어 올려 충전 자리로 옮기고, 충전 로봇의 팔이 충전구를 찾아 꽂는다.
// 안전 기둥의 라이다가 주변 사람을 감지한다. 차는 엠블럼 없는 일반 형태.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag, C, vcMat, aim, tag, disposeTree, sampleKeys, humanStanding, type Display, type Key, focusFit } from './parts';
import { buildCarBody } from './carbody';
import { OTHERS, kickerOf } from './data';

const T = OTHERS.charging;
const T_LOOP = 40;
const MOVE = 5.2; // 차를 옮기는 거리(m)
const LIFT = 0.075;
const AWAY_A = 3.6; // 앞쪽 로봇이 대기하는 거리
const AWAY_B = 1.7; // 뒤쪽 로봇(동쪽 벽이 가까워 짧게)
const CAR_COLOR = 0x4f86c0;

// [차 x, 바퀴 들림(0~1), 집게 닫힘(0~1), 주차 로봇 멀리(0~1), 충전 팔(0~1), 꽂음(0~1)]
const KEYS: Key[] = [
  { t: 0, v: [0, 0, 0, 1, 0, 0] },
  { t: 3.5, v: [0, 0, 0, 0, 0, 0] },
  { t: 4.5, v: [0, 0, 1, 0, 0, 0] },
  { t: 5.5, v: [0, 1, 1, 0, 0, 0] },
  { t: 10.5, v: [MOVE, 1, 1, 0, 0, 0] },
  { t: 11.5, v: [MOVE, 0, 1, 0, 0, 0] },
  { t: 12.5, v: [MOVE, 0, 0, 0, 0, 0] },
  { t: 14.5, v: [MOVE, 0, 0, 1, 0, 0] },
  { t: 17, v: [MOVE, 0, 0, 1, 0.7, 0] },
  { t: 18.7, v: [MOVE, 0, 0, 1, 1, 1] },
  { t: 23.5, v: [MOVE, 0, 0, 1, 1, 1] },
  { t: 24.7, v: [MOVE, 0, 0, 1, 0.7, 0] },
  { t: 26.5, v: [MOVE, 0, 0, 1, 0, 0] },
  { t: 28.5, v: [MOVE, 0, 0, 0, 0, 0] },
  { t: 29.5, v: [MOVE, 0, 1, 0, 0, 0] },
  { t: 30.5, v: [MOVE, 1, 1, 0, 0, 0] },
  { t: 35.5, v: [0, 1, 1, 0, 0, 0] },
  { t: 36.5, v: [0, 0, 1, 0, 0, 0] },
  { t: 37.5, v: [0, 0, 0, 0, 0, 0] },
  { t: 39.3, v: [0, 0, 0, 1, 0, 0] },
  { t: T_LOOP, v: [0, 0, 0, 1, 0, 0] }
];
export const STEP_T = [0.2, 5, 14.5];

const stepOf = (t: number): number => (t < 5 ? 0 : t < 14.5 ? 1 : t < 27 ? 2 : 1);

// 충전 로봇 자리
const SHOULDER = new THREE.Vector3(6.7, 0.95, 2.0);
const REST = new THREE.Vector3(6.55, 1.2, 1.55);
const L1 = 0.62;
const L2 = 0.62;
const PERSON = new THREE.Vector3(5.6, 0, 3.7);
const POLE = new THREE.Vector3(8.0, 0, 2.45);
const SCAN_R = 2.7;

export class ChargingModel {
  readonly object = new THREE.Group();
  private car = new THREE.Group();
  private slabs: THREE.Mesh[] = [];
  private rollers: THREE.InstancedMesh;
  private link1: THREE.Mesh;
  private link2: THREE.Mesh;
  private hand: THREE.Mesh;
  private cable: THREE.InstancedMesh;
  private portLight: THREE.Mesh;
  private wedge: THREE.Mesh;
  private ring: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  t = 0;
  paused = false;
  detected = false;
  plugged = false;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private scl = new THREE.Vector3(1, 1, 1);
  private pp = new THREE.Vector3();
  private scanAng = 0;
  private cableSeg: THREE.Vector3[] = [];

  constructor() {
    const g = this.object;
    const mat = vcMat(0.34, 0.2);

    // 차
    const cp = buildCarBody(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.4 }), CAR_COLOR);
    this.car.add(cp.body);
    this.car.rotation.y = Math.PI; // 앞이 서쪽(−x)
    g.add(this.car);
    this.portLight = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0x35e07a, toneMapped: false }));
    this.portLight.visible = false;
    g.add(this.portLight);
    this.portPos = cp.port.clone();

    // 주차 로봇 둘(납작, 두께 110 mm)
    for (let i = 0; i < 2; i++) {
      const b = new Bag();
      b.rbox(1.1, 0.11, 1.3, 0.045, 0, 0.055, 0, 0xe6ebf0);
      b.rbox(0.14, 0.114, 1.0, 0.03, i === 0 ? -0.5 : 0.5, 0.056, 0, C.accent); // 앞뒤 띠
      for (const sz of [-1, 1]) b.rbox(1.0, 0.08, 0.1, 0.03, 0, 0.05, sz * 0.74, C.shell2); // 집게 레일
      b.cyl(0.05, 0.02, 'y', i === 0 ? -0.42 : 0.42, 0.12, 0, C.dark, 14); // 라이다 둥근 창
      const m = b.mesh(mat)!;
      g.add(m);
      this.slabs.push(m);
    }
    // 집게 롤러 8개(인스턴스)
    const rg = new THREE.CylinderGeometry(0.05, 0.05, 0.22, 14);
    rg.rotateX(Math.PI / 2);
    this.rollers = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0x252b33, roughness: 0.5, metalness: 0.2 }), 8);
    this.rollers.castShadow = true;
    this.rollers.frustumCulled = false;
    g.add(this.rollers);

    // 충전 로봇: 바닥 상자 + 어깨 + 팔 두 마디 + 손(플러그) + 케이블
    const base = new Bag();
    base.rbox(0.85, 0.72, 0.7, 0.1, 6.7, 0.36, 2.25, C.shell);
    base.rbox(0.87, 0.05, 0.72, 0.03, 6.7, 0.1, 2.25, C.dark);
    base.rbox(0.7, 0.05, 0.03, 0.015, 6.7, 0.5, 1.9, C.accent);
    base.cyl(0.13, 0.28, 'y', SHOULDER.x, SHOULDER.y - 0.14, SHOULDER.z, C.shell2, 24);
    base.sphere(0.1, SHOULDER.x, SHOULDER.y, SHOULDER.z, C.joint, 1, 1, 1, 16);
    const bm = base.mesh(mat)!;
    g.add(bm);
    const mkLink = (color: number, r: number): THREE.Mesh => {
      const b = new Bag();
      b.rbox(r * 2, 1, r * 2.3, r * 0.7, 0, 0.5, 0, color);
      return b.mesh(mat)!;
    };
    this.link1 = mkLink(C.shell, 0.055);
    this.link2 = mkLink(C.shell2, 0.045);
    g.add(this.link1, this.link2);
    const hb = new Bag();
    hb.rbox(0.1, 0.1, 0.16, 0.03, 0, 0, 0.0, C.dark);
    hb.cyl(0.032, 0.14, 'z', 0, 0, -0.14, 0x20262d, 14);
    hb.cyl(0.024, 0.05, 'z', 0, 0, -0.23, C.accent, 12);
    hb.sphere(0.052, 0, 0, 0.0, C.joint, 1, 1, 1, 12);
    this.hand = hb.mesh(mat)!;
    g.add(this.hand);
    const cg = new THREE.CylinderGeometry(0.014, 0.014, 1, 6);
    this.cable = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.6 }), 14);
    this.cable.frustumCulled = false;
    g.add(this.cable);
    for (let i = 0; i < 15; i++) this.cableSeg.push(new THREE.Vector3());

    // 안전 기둥(라이다) + 쓸어 보는 부채꼴 + 사람 + 발밑 고리
    const pole = new Bag();
    pole.cyl(0.2, 0.04, 'y', POLE.x, 0.02, POLE.z, C.dark, 20);
    pole.cyl(0.045, 1.3, 'y', POLE.x, 0.65, POLE.z, C.shell, 14);
    pole.rbox(0.2, 0.22, 0.2, 0.05, POLE.x, 1.4, POLE.z, C.shell2);
    pole.cyl(0.07, 0.04, 'y', POLE.x, 1.52, POLE.z, C.accent, 18);
    pole.rbox(0.21, 0.05, 0.21, 0.02, POLE.x, 1.4, POLE.z, C.dark);
    g.add(pole.mesh(mat)!);
    const wg = new THREE.CircleGeometry(SCAN_R, 14, 0, 0.9);
    wg.rotateX(-Math.PI / 2);
    this.wedge = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0x2aa8ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.wedge.position.set(POLE.x, 0.042, POLE.z);
    this.wedge.renderOrder = 2;
    g.add(this.wedge);
    const person = humanStanding(mat);
    person.position.copy(PERSON);
    person.rotation.y = Math.PI * 0.85;
    g.add(person);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x35b6ff, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2), this.ringMat);
    this.ring.position.set(PERSON.x, 0.048, PERSON.z);
    this.ring.renderOrder = 3;
    g.add(this.ring);
    this.update(0);
  }

  private portPos: THREE.Vector3;

  /** 충전구 세계 좌표(모델 좌표) */
  getPort(out: THREE.Vector3): THREE.Vector3 {
    this.car.updateMatrix();
    return out.copy(this.portPos).applyMatrix4(this.car.matrix);
  }

  get step(): number {
    return stepOf(this.t);
  }

  restartAt(t: number): void {
    this.t = t;
  }

  /** 2 관절 팔: 어깨 S → 팔꿈치 E → 끝 T (팔꿈치는 위쪽) */
  private ik(target: THREE.Vector3, out: THREE.Vector3): void {
    const S = SHOULDER;
    const d0 = target.clone().sub(S);
    const d = THREE.MathUtils.clamp(d0.length(), 0.12, L1 + L2 - 0.01);
    const u = d0.normalize();
    const a = (d * d + L1 * L1 - L2 * L2) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const up = new THREE.Vector3(0, 1, 0);
    const perp = up.clone().addScaledVector(u, -up.dot(u));
    if (perp.lengthSq() < 1e-4) perp.set(1, 0, 0);
    perp.normalize();
    out.copy(S).addScaledVector(u, a).addScaledVector(perp, h);
  }

  update(dt: number): void {
    if (!this.paused) this.t += dt;
    if (this.t >= T_LOOP) this.t -= T_LOOP;
    const t = this.t;
    const [carX, lift, closed, away, k, plug] = sampleKeys(KEYS, t) as [number, number, number, number, number, number];
    const ly = lift * LIFT;
    this.car.position.set(carX, ly, 0);
    // 주차 로봇(앞 바퀴 아래 = 서쪽, 뒷바퀴 아래 = 동쪽)
    const ax = [carX - 1.38 - away * AWAY_A, carX + 1.42 + away * AWAY_B];
    for (let i = 0; i < 2; i++) this.slabs[i]!.position.set(ax[i]!, 0, 0);
    let n = 0;
    const off = 0.24 + (1 - closed) * 0.22;
    for (let i = 0; i < 2; i++)
      for (const dx of [-1, 1])
        for (const sz of [-1, 1]) {
          this.pp.set(ax[i]! + dx * off, 0.055 + ly * 0.8, sz * 0.82);
          this.m4.compose(this.pp, this.q.identity(), this.scl);
          this.rollers.setMatrixAt(n++, this.m4);
        }
    this.rollers.instanceMatrix.needsUpdate = true;

    // 충전 팔
    const port = this.getPort(new THREE.Vector3());
    const approach = port.clone().add(new THREE.Vector3(0, 0, 0.3));
    const contact = port.clone().add(new THREE.Vector3(0, 0, 0.07));
    const tgt = new THREE.Vector3();
    if (k <= 0.7) tgt.lerpVectors(REST, approach, k / 0.7);
    else tgt.lerpVectors(approach, contact, (k - 0.7) / 0.3);
    const E = new THREE.Vector3();
    this.ik(tgt, E);
    aim(this.link1, SHOULDER, E);
    aim(this.link2, E, tgt);
    this.hand.position.copy(tgt);
    this.plugged = plug > 0.5;
    this.portLight.visible = this.plugged;
    this.portLight.position.set(port.x + 0.0, port.y + 0.08, port.z + 0.04);

    // 케이블: 바닥 상자 앞에서 손까지 늘어진 곡선
    const c0 = new THREE.Vector3(6.55, 0.55, 1.88);
    const c1 = c0.clone().lerp(tgt, 0.5).add(new THREE.Vector3(0.2, -0.35 - 0.2 * (1 - k), 0.25));
    const curve = new THREE.QuadraticBezierCurve3(c0, c1, tgt.clone().add(new THREE.Vector3(0, 0, 0.02)));
    for (let i = 0; i <= 14; i++) curve.getPoint(i / 14, this.cableSeg[i]!);
    for (let i = 0; i < 14; i++) {
      const a = this.cableSeg[i]!;
      const b = this.cableSeg[i + 1]!;
      const dv = b.clone().sub(a);
      const len = dv.length();
      this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize());
      this.pp.copy(a).add(b).multiplyScalar(0.5);
      this.scl.set(1, len, 1);
      this.m4.compose(this.pp, this.q, this.scl);
      this.cable.setMatrixAt(i, this.m4);
    }
    this.scl.set(1, 1, 1);
    this.q.identity();
    this.cable.instanceMatrix.needsUpdate = true;

    // 라이다 부채꼴이 쓸고 지나가며 사람을 감지
    this.scanAng += dt * 1.6;
    this.wedge.rotation.y = this.scanAng;
    const ang = Math.atan2(-(PERSON.z - POLE.z), PERSON.x - POLE.x);
    const center = (this.scanAng + 0.45) % (Math.PI * 2);
    let diff = Math.abs(((ang - center + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    diff = Math.abs(diff);
    const near = Math.hypot(PERSON.x - POLE.x, PERSON.z - POLE.z) < SCAN_R;
    this.detected = near && diff < 0.5;
    this.ringMat.color.setHex(this.detected ? 0xffb02e : 0x35b6ff);
    this.ringMat.opacity = this.detected ? 0.95 : 0.55;
  }
}

class ChargingExp implements Experience {
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private sensor: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private seg: { set(i: number): void } | null = null;
  private last = -1;
  private lastDet = '';

  constructor(private m: ChargingModel, private origin: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    this.seg = x.panel.choices(T.steps, (i) => {
      this.m.restartAt(STEP_T[i]!);
      this.last = -1;
    });
    this.card = x.panel.card();
    this.sensor = x.panel.card();
    x.panel.button(T.play, () => {
      this.m.restartAt(0);
      this.last = -1;
    });
    x.panel.text(T.intro[1]!);
    x.panel.text(T.plan);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const o = this.origin;
    const mk = (s: string, px: number, py: number, pz: number): void => {
      const sp = tag(s, 0.15);
      sp.position.set(o.x + px, o.y + py, o.z + pz);
      this.tags.add(sp);
    };
    mk(T.tags[2]!, POLE.x, 1.95, POLE.z);
    mk(T.tags[1]!, 6.7, 1.55, 2.4);
    mk(T.tags[0]!, -1.4, 0.55, 1.2);
    mk(T.carTag, 2.0, 1.95, 0);
    focusFit(x, [o.x - 4.6, o.y + 4.2, o.z + 3.8], [o.x + 5.2, o.y + 0.4, o.z + 0.4]);
    x.setOrbitLimits(3, 14);
    this.m.restartAt(0);
    this.last = -1;
  }

  update(): void {
    const s = this.m.step;
    if (s !== this.last) {
      this.last = s;
      this.seg?.set(s);
      this.card?.set(T.stepLabel(s + 1, 3), T.steps[s]!, s === 0 ? T.camera : s === 2 ? T.port : '');
    }
    const key = this.m.detected ? 'on' : 'off';
    if (key !== this.lastDet) {
      this.lastDet = key;
      this.sensor?.set(this.m.detected ? '◉' : '○', T.lidar, this.m.detected ? T.sensorOn : T.sensorOff);
      if (this.m.detected) sfx('blip', 0.3);
    }
  }

  exit(): void {
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.m.paused = false;
  }
}

export function buildCharging(origin: THREE.Vector3): Display {
  const m = new ChargingModel();
  return { object: m.object, experience: new ChargingExp(m, origin), update: (dt) => m.update(dt), dispose: () => undefined };
}
