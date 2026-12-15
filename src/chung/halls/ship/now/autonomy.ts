// 전시대 autonomy: 스스로 가는 배 — 「보기 → 판단 → 조작」. 바다 위 우리 배가 카메라·레이더로 다른 배를 알아보고(보기),
// 피할 구역을 정해 길을 그리고(판단), 그 길을 따라 방향타를 움직여 나아간다(조작). 다른 배를 옮기면 길이 다시 바뀐다.
// 2022년 대양 횡단 값(S22: 33일, 약 2만 km 가운데 약 1만 km 를 자율운항)은 글로만. 길 찾기는 단순한 모형이다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { backdrop } from '../../../../musk/kit/env';
import { sfx } from '../../../../musk/kit/audio';
import { buildShip, type ShipModel } from './ships';
import { tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const AUTO_SIZE = 1.3;
export const AUTO_H = 0.85;

const R = 3.3; // 피할 구역 반지름(세계 단위)
const START = new THREE.Vector2(0, 9);
const GOAL = new THREE.Vector2(0, -13);
const B_POS = new THREE.Vector2(6.5, -6);
const A_Z = 1;
const SPEED = 3.2;

interface Obs {
  x: number;
  z: number;
  r: number;
}

/** 단순한 길 찾기: 직선이 피할 구역에 걸리면 옆으로 돌아가는 점을 넣고, 구역 안으로 들어간 곳은 밖으로 밀어낸다 */
export function plan(sx: number, sz: number, gx: number, gz: number, obs: Obs[]): THREE.Vector3[] {
  const S = new THREE.Vector2(sx, sz);
  const G = new THREE.Vector2(gx, gz);
  const dir = G.clone().sub(S);
  const len = dir.length();
  dir.normalize();
  const perp = new THREE.Vector2(-dir.y, dir.x);
  const pts: THREE.Vector2[] = [S.clone()];
  const sorted = obs.map((o) => ({ o, t: new THREE.Vector2(o.x, o.z).sub(S).dot(dir) })).filter((q) => q.t > 0 && q.t < len + 2).sort((a, b) => a.t - b.t);
  for (const { o, t } of sorted) {
    const d = new THREE.Vector2(o.x, o.z).sub(S).dot(perp);
    if (Math.abs(d) < o.r + 0.5) {
      const side = d > 0 ? -1 : 1;
      pts.push(S.clone().addScaledVector(dir, t).addScaledVector(perp, side * (o.r + 1.4) + d));
    }
  }
  pts.push(G.clone());
  let v3 = pts.map((p) => new THREE.Vector3(p.x, 0, p.y));
  for (let it = 0; it < 3; it++) {
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal');
    const smp = curve.getSpacedPoints(36);
    let moved = false;
    for (let i = 1; i < smp.length - 1; i++) {
      const p = smp[i]!;
      for (const o of obs) {
        const dx = p.x - o.x;
        const dz = p.z - o.z;
        const dd = Math.hypot(dx, dz);
        if (dd < o.r + 0.2) {
          const k = (o.r + 0.6) / Math.max(0.01, dd);
          p.x = o.x + dx * k;
          p.z = o.z + dz * k;
          moved = true;
        }
      }
    }
    if (!moved) break;
    v3 = smp.filter((_, i) => i === 0 || i === smp.length - 1 || i % 4 === 0);
  }
  return v3;
}

function seaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a86b9';
  g.fillRect(0, 0, 256, 256);
  let s = 3;
  const r = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = r() * 256;
    const y = r() * 256;
    g.strokeStyle = `rgba(255,255,255,${0.1 + r() * 0.16})`;
    g.lineWidth = 1 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8, y - 2, x + 18 + r() * 10, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Flags {
  cone: boolean;
  sweep: boolean;
  rings: boolean;
  detect: boolean;
  discs: boolean;
  path: boolean;
  move: boolean;
}
const FLAGS: Flags[] = [
  { cone: true, sweep: true, rings: true, detect: true, discs: false, path: false, move: false },
  { cone: false, sweep: false, rings: false, detect: true, discs: true, path: true, move: false },
  { cone: false, sweep: false, rings: true, detect: false, discs: true, path: true, move: true }
];

/** 바다 장면 — k 는 세계 → 모형 축척(전시대 위 작은 모형은 0.1, 체험은 1) */
export class AutoWorld {
  readonly group = new THREE.Group();
  private k: number;
  private mini: boolean;
  private seaMesh: THREE.Mesh;
  private seaTex: THREE.CanvasTexture;
  private own: ShipModel;
  private ownRoot = new THREE.Group();
  private rudder: THREE.Mesh;
  private shipA: ShipModel;
  private shipB: ShipModel;
  private rootA = new THREE.Group();
  private rootB = new THREE.Group();
  private discA: THREE.Mesh;
  private discB: THREE.Mesh;
  private tube: THREE.Mesh | null = null;
  private curve: THREE.CatmullRomCurve3 | null = null;
  private cone: THREE.Mesh | null = null;
  private sweep: THREE.Mesh | null = null;
  private rings: THREE.Mesh[] = [];
  private detA: THREE.Mesh | null = null;
  private detB: THREE.Mesh | null = null;
  private goalMark: THREE.Mesh;
  flags: Flags = FLAGS[2]!;
  ax = 0.6;
  private u = 0;
  private hold = 0;
  private t = 0;
  private pathProg = 1;
  private heading = Math.PI / 2;
  private lastHeading = Math.PI / 2;
  rudderAngle = 0;
  private fade = { discs: 1, cone: 1 };
  private discMat: THREE.MeshBasicMaterial;
  private coneMat: THREE.MeshBasicMaterial | null = null;
  private pathMat = new THREE.MeshBasicMaterial({ color: 0x35f0ff, transparent: true, opacity: 0.95 });
  private ringMat: THREE.MeshBasicMaterial;
  private start = new THREE.Vector3(START.x, 0, START.y);

  constructor(k: number, mini: boolean) {
    this.k = k;
    this.mini = mini;
    const g = this.group;
    this.seaTex = seaTexture();
    this.seaTex.repeat.set(mini ? 3 : 18, mini ? 3 : 18);
    this.seaMesh = new THREE.Mesh(mini ? new THREE.CylinderGeometry(12.5 * k, 12.9 * k, 1.0 * k, 56) : new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: this.seaTex, roughness: 0.3, metalness: 0.12, fog: false }));
    if (mini) this.seaMesh.position.y = -0.5 * k;
    else this.seaMesh.rotation.x = -Math.PI / 2;
    g.add(this.seaMesh);
    // 우리 배(LNG 운반선)
    const sf = mini ? 1.5 : 1;
    this.own = buildShip('lng', 4.4 * k * sf, mini ? 0.4 : 1);
    this.own.group.position.y = -this.own.waterY;
    this.ownRoot.add(this.own.group);
    this.rudder = new THREE.Mesh(new THREE.BoxGeometry(0.34 * k, 0.5 * k, 0.04 * k), new THREE.MeshStandardMaterial({ color: 0x9c3d2c, roughness: 0.5 }));
    this.rudder.position.set(-2.3 * k, -0.15 * k, 0);
    if (!mini) this.ownRoot.add(this.rudder);
    g.add(this.ownRoot);
    // 다른 배
    this.shipA = buildShip('tanker', 3.8 * k * sf, mini ? 0.3 : 0.8);
    this.shipA.group.position.y = -this.shipA.waterY;
    this.rootA.add(this.shipA.group);
    this.shipB = buildShip('container', 4.2 * k * sf, mini ? 0.3 : 0.8);
    this.shipB.group.position.y = -this.shipB.waterY;
    this.rootB.add(this.shipB.group);
    this.rootB.position.set(B_POS.x * k, 0, B_POS.y * k);
    this.rootB.rotation.y = 2.6;
    g.add(this.rootA, this.rootB);
    // 피할 구역(바다 위 붉은 원)
    this.discMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
    const dg = new THREE.CircleGeometry(R * k, 48);
    dg.rotateX(-Math.PI / 2);
    this.discA = new THREE.Mesh(dg, this.discMat);
    this.discB = new THREE.Mesh(dg, this.discMat);
    this.discA.position.y = this.discB.position.y = 0.04 * Math.max(k, 0.3);
    this.discB.position.x = B_POS.x * k;
    this.discB.position.z = B_POS.y * k;
    g.add(this.discA, this.discB);
    // 레이더 고리
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const rg = new THREE.RingGeometry(0.97, 1, 64);
    rg.rotateX(-Math.PI / 2);
    const nr = mini ? 1 : 3;
    for (let i = 0; i < nr; i++) {
      const m = new THREE.Mesh(rg, this.ringMat.clone());
      m.position.y = 0.08 * Math.max(k, 0.3);
      this.rings.push(m);
      g.add(m);
    }
    if (!mini) {
      const wedge = (a0: number, a1: number): THREE.CircleGeometry => {
        const c = new THREE.CircleGeometry(1, 40, a0, a1 - a0);
        c.rotateX(-Math.PI / 2);
        return c;
      };
      this.coneMat = new THREE.MeshBasicMaterial({ color: 0x66ffb0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
      this.cone = new THREE.Mesh(wedge(-Math.PI / 4, Math.PI / 4), this.coneMat);
      this.cone.scale.setScalar(13);
      this.cone.position.y = 0.06;
      this.ownRoot.add(this.cone);
      this.sweep = new THREE.Mesh(wedge(0, 0.28), new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
      this.sweep.scale.setScalar(15);
      this.sweep.position.y = 0.1;
      g.add(this.sweep);
      const dg2 = new THREE.RingGeometry(1.05, 1.22, 40);
      dg2.rotateX(-Math.PI / 2);
      const dm = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffb02a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      this.detA = new THREE.Mesh(dg2, dm());
      this.detB = new THREE.Mesh(dg2, dm());
      this.detA.position.y = this.detB.position.y = 0.12;
      this.detA.scale.setScalar(2.5);
      this.detB.scale.setScalar(2.7);
      this.detB.position.set(B_POS.x, 0.12, B_POS.y);
      g.add(this.detA, this.detB);
    }
    // 목적지 표시
    this.goalMark = new THREE.Mesh(new THREE.TorusGeometry(0.7 * k, 0.08 * k, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd23a }));
    this.goalMark.rotation.x = Math.PI / 2;
    this.goalMark.position.set(GOAL.x * k, 0.1 * Math.max(k, 0.3), GOAL.y * k);
    g.add(this.goalMark);
    this.setAx(this.ax);
    this.setFlags(mini ? { cone: false, sweep: false, rings: true, detect: false, discs: true, path: true, move: true } : FLAGS[0]!);
    this.reset();
  }

  setFlags(f: Flags): void {
    this.flags = f;
    if (this.sweep) this.sweep.visible = f.sweep;
    if (this.cone) this.cone.visible = f.cone;
    for (const r of this.rings) r.visible = f.rings;
    if (this.tube) this.tube.visible = f.path;
    this.discA.visible = this.discB.visible = f.discs;
    this.fade.discs = 0;
    if (f.path && !f.move) this.pathProg = 0;
    if (f.move) this.pathProg = 1;
    if (this.detA) this.detA.visible = this.detB!.visible = f.detect;
    this.t = 0;
  }

  setStep(i: number): void {
    this.setFlags(FLAGS[i]!);
    if (i < 2) this.reset();
    else if (!this.curve) this.replan();
    this.t = 0;
  }

  /** 다른 배 1 의 위치(좌우) */
  setAx(ax: number): void {
    this.ax = ax;
    const k = this.k;
    this.rootA.position.set(ax * k, 0, A_Z * k);
    this.rootA.rotation.y = 0;
    this.discA.position.x = ax * k;
    this.discA.position.z = A_Z * k;
    if (this.detA) this.detA.position.set(ax, 0.12, A_Z);
    this.replan();
  }

  private obstacles(): Obs[] {
    return [
      { x: this.ax, z: A_Z, r: R },
      { x: B_POS.x, z: B_POS.y, r: R }
    ];
  }

  private replan(): void {
    const p = this.ownRoot.position;
    const sx = this.u > 0 && this.flags.move ? p.x / this.k : START.x;
    const sz = this.u > 0 && this.flags.move ? p.z / this.k : START.y;
    const pts = plan(sx, sz, GOAL.x, GOAL.y, this.obstacles());
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => q.clone().multiplyScalar(this.k)), false, 'centripetal');
    this.curve = curve;
    this.u = 0;
    this.start.set(sx, 0, sz);
    if (this.tube) {
      this.group.remove(this.tube);
      this.tube.geometry.dispose();
    }
    const seg = this.mini ? 60 : 90;
    this.tube = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, (this.mini ? 0.02 : 0.1), 8, false), this.pathMat);
    this.tube.position.y = 0.14 * Math.max(this.k, 0.3);
    this.tube.visible = this.flags.path;
    this.group.add(this.tube);
    (this.tube.userData as { seg: number }).seg = seg;
    this.applyProg();
  }

  private applyProg(): void {
    if (!this.tube) return;
    const seg = (this.tube.userData as { seg: number }).seg;
    const total = this.tube.geometry.index!.count;
    const n = Math.floor(seg * Math.min(1, Math.max(0, this.pathProg))) * 8 * 6;
    this.tube.geometry.setDrawRange(0, Math.min(total, n));
  }

  reset(): void {
    this.u = 0;
    this.hold = 0;
    this.ownRoot.position.set(START.x * this.k, 0, START.y * this.k);
    this.ownRoot.rotation.y = Math.PI / 2;
    this.heading = this.lastHeading = Math.PI / 2;
    this.rudderAngle = 0;
    this.rudder.rotation.y = 0;
    this.replan();
  }

  /** 우리 배 위치(세계 좌표) */
  get ownPos(): THREE.Vector3 {
    return this.ownRoot.position;
  }
  get worldGoal(): THREE.Vector3 {
    return this.goalMark.position;
  }
  get aPos(): THREE.Vector3 {
    return this.rootA.position;
  }
  get bPos(): THREE.Vector3 {
    return this.rootB.position;
  }
  get ownShip(): ShipModel {
    return this.own;
  }

  update(dt: number): void {
    this.t += dt;
    const k = this.k;
    const f = this.flags;
    this.seaTex.offset.x += dt * 0.004;
    // 피할 구역·고리·길 그리기 진행
    this.fade.discs = Math.min(1, this.fade.discs + dt * 1.6);
    this.discMat.opacity = f.discs ? 0.28 * this.fade.discs : 0;
    if (f.path && !f.move && this.pathProg < 1) {
      this.pathProg = Math.min(1, this.pathProg + dt / 1.6);
      this.applyProg();
    }
    const rp = this.ownRoot.position;
    this.rings.forEach((r, i) => {
      const ph = ((this.t * 0.45 + i / this.rings.length) % 1);
      const rad = (this.mini ? 0.9 : 13) * (0.15 + ph * 0.85) * (this.mini ? 1 : 1);
      r.scale.setScalar(rad);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.55;
      r.position.x = rp.x;
      r.position.z = rp.z;
    });
    if (this.sweep && f.sweep) {
      this.sweep.rotation.y = -this.t * 1.6;
      this.sweep.position.x = rp.x;
      this.sweep.position.z = rp.z;
      this.sweep.position.y = 0.1;
    }
    if (this.detA && this.detB) {
      const a = f.detect ? Math.min(1, Math.max(0, (this.t - 0.9) / 0.4)) : 0;
      const b = f.detect ? Math.min(1, Math.max(0, (this.t - 1.8) / 0.4)) : 0;
      (this.detA.material as THREE.MeshBasicMaterial).opacity = a * (0.65 + 0.3 * Math.sin(this.t * 6));
      (this.detB.material as THREE.MeshBasicMaterial).opacity = b * (0.65 + 0.3 * Math.sin(this.t * 6 + 1));
    }
    // 따라가기
    if (f.move && this.curve) {
      if (this.hold > 0) {
        this.hold -= dt;
        if (this.hold <= 0) {
          this.reset();
          this.setFlags(FLAGS[2]!);
        }
      } else {
        const len = this.curve.getLength();
        this.u = Math.min(1, this.u + (SPEED * k * dt) / Math.max(0.01, len));
        const p = this.curve.getPointAt(this.u);
        const tg = this.curve.getTangentAt(this.u);
        const h = Math.atan2(-tg.z, tg.x);
        let dh = h - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading += dh * Math.min(1, dt * 4);
        this.ownRoot.position.set(p.x, 0, p.z);
        this.ownRoot.rotation.y = this.heading;
        const rate = (this.heading - this.lastHeading) / Math.max(dt, 1e-4);
        this.lastHeading = this.heading;
        this.rudderAngle = THREE.MathUtils.lerp(this.rudderAngle, THREE.MathUtils.clamp(rate * 0.55, -0.6, 0.6), Math.min(1, dt * 6));
        this.rudder.rotation.y = this.rudderAngle;
        if (this.u >= 1) this.hold = 1.6;
      }
    } else if (this.mini === false) {
      this.rudder.rotation.y *= 0.9;
    }
  }

  dispose(): void {
    this.seaTex.dispose();
    this.pathMat.dispose();
    disposeTree(this.group);
  }

  /** 모형 세 척 이름표 자리(세계) */
  tagSpots(): { own: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 } {
    const own = this.ownRoot.position.clone();
    return { own, a: this.rootA.position.clone(), b: this.rootB.position.clone() };
  }
}

export interface AutoDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number): void;
}

export function buildAutonomy(kit: HallKit): AutoDisplay {
  const g = new THREE.Group();
  const w = new AutoWorld(0.1, true);
  w.group.position.set(0, 0.1, 0.2);
  g.add(w.group);
  const exp = new AutoExperience(kit);
  return { object: g, experience: exp, update: (dt) => w.update(dt) };
}

class AutoExperience implements Experience {
  private scene = new THREE.Group();
  private world: AutoWorld | null = null;
  private step = 0;
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private stepLabel: HTMLElement | null = null;
  private rudderEl: HTMLElement | null = null;
  private lastRud = '';
  private tagObjs: { s: THREE.Sprite; who: 'own' | 'a' | 'b' | 'goal'; step: number[] }[] = [];

  constructor(private kit: HallKit) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.auto;
    // 바깥 장면: 자기 조명, 바다 배경
    const sc = this.scene;
    sc.name = 'autonomy-scene';
    sc.add(new THREE.HemisphereLight(0xdfeeff, 0x2a4a66, 1.5));
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
    sun.position.set(-12, 22, 14);
    sc.add(sun);
    const bd = backdrop('ocean', { shape: 'sphere', radius: 120, brightness: 0.95 });
    sc.add(bd);
    this.world = new AutoWorld(1, false);
    sc.add(this.world.group);
    sc.add(this.tags);
    x.isolate(sc);

    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    const m = x.panel.meter(T.voyageMeter);
    m.set(0.5, T.voyageText);
    x.panel.text(T.voyageDays, 'mk-exp-note');
    this.card = x.panel.card();
    this.stepLabel = x.panel.text('', 'mk-exp-note');
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    row.append(
      x.panel.button(T.prev, () => this.go(Math.max(0, this.step - 1))),
      x.panel.button(T.next, () => this.go(Math.min(2, this.step + 1)), true),
      x.panel.button(T.again, () => this.go(0))
    );
    x.panel.slider({
      label: T.slider,
      min: -80,
      max: 80,
      step: 1,
      value: 6,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: () => '',
      onInput: (v) => {
        this.world?.setAx(v / 10);
        this.world?.update(0);
      }
    });
    this.rudderEl = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.note, 'mk-exp-note');
    // 이름표
    const mk = (text: string, who: 'own' | 'a' | 'b' | 'goal', steps: number[]): void => {
      const s = tag(text, 1.0);
      s.scale.multiplyScalar(1.0);
      s.userData.base = s.scale.clone();
      this.tags.add(s);
      this.tagObjs.push({ s, who, step: steps });
    };
    mk(T.ship[0]!, 'own', [0, 1, 2]);
    mk(T.ship[1]!, 'a', [0, 1, 2]);
    mk(T.ship[2]!, 'b', [0, 1, 2]);
    mk(T.tags.camera, 'own', [0]);
    mk(T.tags.radar, 'own', [0]);
    this.world.setAx(0.6);
    this.go(0, true);
    x.focus({ pos: [0, 21, 27], target: [0, 0, -2.5] }, 1.0);
    x.setOrbitLimits(10, 42);
  }

  private go(i: number, first = false): void {
    const T = NOW.auto;
    this.step = i;
    this.world?.setStep(i);
    const s = T.steps[i]!;
    this.card?.set(`${i + 1}`, s.name, s.text);
    if (this.stepLabel) this.stepLabel.textContent = T.nowStep(i + 1, s.name);
    if (!first) sfx('blip', 0.7);
  }

  update(dt: number): void {
    const w = this.world;
    if (!w) return;
    w.update(dt);
    // 이름표 위치(카메라 거리에 따라 크기 맞춤)
    const cam = this.kit.camera.position;
    this.tagObjs.forEach((t, idx) => {
      t.s.visible = t.step.includes(this.step);
      const p = t.who === 'own' ? w.ownPos : t.who === 'a' ? w.aPos : t.who === 'b' ? w.bPos : w.worldGoal;
      // 우리 배 이름표 / 카메라(이물 쪽, 북쪽) / 레이더(오른쪽 위)
      const dz = idx === 3 ? -3.6 : idx === 4 ? -0.6 : 0;
      const dx = idx === 3 ? -1.9 : idx === 4 ? 2.6 : 0;
      const yy = idx === 4 ? 3.4 : idx === 3 ? 2.2 : 2.7;
      t.s.position.set(p.x + dx, yy, p.z + dz);
      const d = cam.distanceTo(t.s.position);
      const base = t.s.userData.base as THREE.Vector3;
      const k = d * 0.028;
      t.s.scale.set(base.x * k, base.y * k, 1);
    });
    if (this.rudderEl) {
      const T = NOW.auto;
      let txt = '';
      if (this.step === 2) {
        const a = w.rudderAngle;
        txt = `${T.rudder}: ${a > 0.08 ? T.left : a < -0.08 ? T.right : T.straight}`;
      }
      if (txt !== this.lastRud) {
        this.lastRud = txt;
        this.rudderEl.textContent = txt;
      }
    }
  }

  exit(): void {
    this.scene.removeFromParent();
    this.world?.dispose();
    disposeTree(this.scene);
    this.tags.clear();
    this.tagObjs = [];
    this.scene.clear();
    this.world = null;
  }
}

