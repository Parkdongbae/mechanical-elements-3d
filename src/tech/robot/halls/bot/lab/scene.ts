// ★ 전용 장면 — 작업대 위 로봇 팔(짧은 팔·긴 팔), 상자 A·C, 놓을 곳 B, 손끝이 갈 자리 점선. 1 cm = 0.02 m.
// 자리는 sim.ts 의 cm(x 앞 · z 오른쪽 · y 작업대에서 위)를 그대로 S 배 한 것이다.

import * as THREE from 'three';
import { type Ctx, B_COLOR, canvasTex, smooth, tagSheet } from '../common';
import { X_LAB as X } from '../data';
import { follow } from '../kit';
import { COL, ball, box, cylX, cylY, join, paint, type V3 } from '../mech';
import { Arm3D } from '../arm';
import { A_POS, B_POS, BOX_H, C_POS, KH, L1, L2, SH, type Pose, planOf, tipOf } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
export const S = 0.02;
/** 작업대 윗면 높이 */
export const BT = 0.9;
/** 팔 받침이 놓인 자리(장면 x) */
export const BX = -0.45;
const U = 1.6;
const RAD = Math.PI / 180;
export const LONG: [number, number] = [40, 30];

/** 손잡이가 달린 상자(바닥이 y = 0) */
export function boxGeo(color: number): THREE.BufferGeometry {
  const w = 6 * S;
  return join([
    paint(box(w, BOX_H * S, w, 0, (BOX_H * S) / 2, 0), color),
    paint(box(w + 0.006, 0.016, w + 0.006, 0, 0.02, 0), COL.woodDark),
    paint(box(w + 0.006, 0.016, w + 0.006, 0, BOX_H * S - 0.02, 0), COL.woodDark),
    paint(cylY(0.007, (KH - BOX_H) * S, 0, ((KH + BOX_H) / 2) * S, 0, 12), COL.steel),
    paint(ball(0.0256, 0, KH * S, 0, 22), COL.red)
  ]);
}

/** 작업대 상판과 다리(윗면이 y = BT) */
export function benchGeo(x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const g = [paint(box(w, 0.06, d, cx, BT - 0.03, cz), 0xd9cdbb), paint(box(w + 0.02, 0.03, d + 0.02, cx, BT - 0.075, cz), COL.dark)];
  for (const x of [x0 + 0.08, x1 - 0.08]) for (const z of [z0 + 0.08, z1 - 0.08]) g.push(paint(box(0.08, BT - 0.09, 0.08, x, (BT - 0.09) / 2, z), COL.navy));
  for (const z of [z0 + 0.08, z1 - 0.08]) g.push(paint(cylX(0.02, w - 0.2, cx, 0.25, z), COL.navy));
  return join(g);
}

export class LabScene {
  readonly group = new THREE.Group();
  /** 팔이 놓인 묶음(원점 = 받침 가운데, 작업대 윗면) */
  readonly base = new THREE.Group();
  readonly arm: Arm3D;
  readonly long: Arm3D;
  readonly boxA: THREE.Mesh;
  private dots: THREE.InstancedMesh;
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: V3; long?: boolean }[] = [];
  useLong = false;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'bot:labScene';
    const tint = c.bright ? 0xffffff : 0x9a9a98;
    const wall = canvasTex(256, 256, (q) => {
      q.fillStyle = '#e9e0d3';
      q.fillRect(0, 0, 256, 256);
      q.strokeStyle = '#d3c6b4';
      q.lineWidth = 5;
      q.strokeRect(0, 0, 256, 256);
    });
    const tile = canvasTex(256, 256, (q) => {
      q.fillStyle = '#b9b2a8';
      q.fillRect(0, 0, 256, 256);
      q.strokeStyle = '#a39b8f';
      q.lineWidth = 4;
      q.strokeRect(0, 0, 256, 256);
    });
    for (const t of [wall, tile]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const wm = new THREE.MeshStandardMaterial({ map: wall, color: tint, roughness: 0.95 });
    const fm = new THREE.MeshStandardMaterial({ map: tile, color: tint, roughness: 0.85 });
    const plane = (m: THREE.Material, w: number, h: number, u: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / u, (uv.getY(k) * h) / u);
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      o.receiveShadow = true;
      g.add(o);
    };
    plane(wm, 16, 7, 1.6, 0, 3.5, -2.6, 0, 0);
    plane(wm, 14, 7, 1.6, -8, 3.5, 4.4, 0, Math.PI / 2);
    plane(wm, 14, 7, 1.6, 8, 3.5, 4.4, 0, -Math.PI / 2);
    plane(fm, 16, 14, 1, 0, 0, 4.4, -Math.PI / 2, 0);
    g.add(new THREE.HemisphereLight(0xfff8ee, 0x6a6258, c.bright ? 2.4 : 1.5));
    const key = new THREE.SpotLight(0xfff3e2, c.bright ? 170 : 125, 0, 0.7, 0.6, 2);
    key.position.set(-1.2, 4.6, 3.4);
    key.target.position.set(0, BT, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);

    // 작업대와 벽가 꾸밈(벽에 붙은 관절·막대 무늬), 자리 표시
    const deco = [benchGeo(-1.25, 1.15, -0.85, 0.95)];
    const pts: [number, number][] = [[-3.6, 2.2], [-2.3, 3.1], [-1.0, 2.4], [0.5, 3.2], [1.9, 2.5], [3.4, 3.1]];
    pts.forEach(([x, y], i) => {
      deco.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32).rotateX(Math.PI / 2).translate(x, y, -2.53), COL.navy), paint(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 20).rotateX(Math.PI / 2).translate(x, y, -2.47), COL.orange));
      const q = pts[i + 1];
      if (q) deco.push(paint(new THREE.BoxGeometry(Math.hypot(q[0] - x, q[1] - y), 0.16, 0.05).rotateZ(Math.atan2(q[1] - y, q[0] - x)).translate((x + q[0]) / 2, (y + q[1]) / 2, -2.56), 0xf0b98c));
    });
    const at = (p: readonly [number, number]): [number, number] => [BX + p[0] * S, p[1] * S];
    const ring = (p: readonly [number, number], color: number): void => {
      const [x, z] = at(p);
      deco.push(paint(new THREE.RingGeometry(0.1, 0.12, 44).rotateX(-Math.PI / 2).translate(x, BT + 0.002, z), color));
    };
    ring(A_POS, COL.blue);
    ring(B_POS, COL.green);
    deco.push(paint(new THREE.CircleGeometry(0.1, 40).rotateX(-Math.PI / 2).translate(at(B_POS)[0], BT + 0.0015, at(B_POS)[1]), 0xc4e3c6));
    ring(C_POS, COL.orange);
    const [cx, cz] = at(C_POS);
    deco.push(boxGeo(0xe8bc3a).translate(cx, BT, cz));
    const dm = new THREE.Mesh(join(deco), c.M.vc);
    dm.castShadow = dm.receiveShadow = true;
    g.add(dm);

    this.boxA = new THREE.Mesh(boxGeo(0x5d92c9), c.M.vc);
    this.boxA.castShadow = true;
    g.add(this.boxA);

    this.base.position.set(BX, BT, 0);
    g.add(this.base);
    this.arm = new Arm3D(c, { H: SH * S, L1: L1 * S, L2: L2 * S, u: U, tool: 'grip', shadow: true });
    this.long = new Arm3D(c, { H: SH * S, L1: LONG[0] * S, L2: LONG[1] * S, u: U, tool: 'grip', shadow: true });
    this.base.add(this.arm.group, this.long.group);

    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1f9a4a, transparent: true, opacity: 0.85, depthTest: false }), 18);
    this.dots.renderOrder = 4;
    this.dots.frustumCulled = false;
    g.add(this.dots);

    const T = X.labels;
    const tag = (t: string, o: THREE.Object3D, d: V3, long = false): void => {
      const m = tagSheet([{ text: t, pos: [0, 0, 0], color: B_COLOR }], 0.05);
      g.add(m);
      this.tags.push({ m, o, d, long });
    };
    tag(T.waist, this.base, [-0.3, 0.14, 0.12]);
    tag(T.shoulder, this.arm.upper, [-0.26, 0.16, 0.12]);
    tag(T.elbow, this.arm.fore, [0, 0.17, 0.14]);
    tag(T.a, this.boxA, [0, 0.03, 0.17]);
    const fixed = new THREE.Object3D();
    fixed.position.set(0, BT, 0);
    g.add(fixed);
    const [bx, bz] = at(B_POS);
    tag(T.b, fixed, [bx + 0.31, 0.04, bz + 0.04]);
    tag(T.c, fixed, [cx + 0.32, 0.05, cz + 0.02]);
  }

  /** 자세(°)대로 팔을 놓는다. shift = 받침을 앞으로 옮긴 거리(cm) */
  pose(p: readonly number[], grip: number, shift: number): void {
    const a = this.useLong ? this.long : this.arm;
    this.arm.group.visible = !this.useLong;
    this.long.group.visible = this.useLong;
    this.base.position.x = BX + shift * S;
    a.pose(p[0]! * RAD, p[1]! * RAD, p[2]! * RAD);
    a.grip(grip);
  }
  /** 상자 A(cm). tilt = 손잡이 공을 가운데로 팔의 면 안에서 기운 각도(rad) */
  putA(p: readonly [number, number], y: number, yaw: number, tilt = 0): void {
    const s = KH * Math.sin(tilt);
    this.boxA.position.set(BX + (p[0] + s * Math.cos(yaw)) * S, BT + (y + KH * (1 - Math.cos(tilt))) * S, (p[1] - s * Math.sin(yaw)) * S);
    this.boxA.rotation.set(0, yaw, tilt);
  }
  /** 손끝이 갈 길 점선(지금 자세 → 목표 자세). 없으면 숨긴다 */
  path(from: Pose | null, to: Pose, speed: readonly number[]): void {
    this.dots.visible = !!from;
    if (!from) return;
    const T = Math.max(...from.map((v, i) => Math.abs(to[i]! - v) / speed[i]!));
    if (T < 0.02) {
      this.dots.visible = false;
      return;
    }
    const m = new THREE.Matrix4();
    const n = this.dots.count;
    for (let k = 0; k < n; k++) {
      const t = (T * (k + 1)) / n;
      const q = from.map((v, i) => v + Math.sign(to[i]! - v) * Math.min(Math.abs(to[i]! - v), speed[i]! * t));
      const [r, y] = tipOf(q);
      const [x, z] = planOf(q, r);
      const s = k === n - 1 ? 2.4 : 1;
      m.makeScale(s, s, s).setPosition(BX + x * S, BT + y * S, z * S);
      this.dots.setMatrixAt(k, m);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }
  labels(): void {
    // 허리를 오른쪽(보는 사람 쪽)으로 돌리면 이름표가 팔 뒤에 숨거나 겹치므로, 「어깨·허리」는 기둥의 다른 옆으로, 「팔꿈치」는 팔 바깥으로 옮긴다
    const side = smooth(0.7, 1.2, this.arm.w);
    for (const t of this.tags) {
      follow(t.m, this.group, t.o, ...t.d);
      if (t.o === this.arm.upper) t.m.position.x += 0.54 * side;
      else if (t.o === this.base) t.m.position.x += 0.62 * side;
      else if (t.o === this.arm.fore) t.m.position.x -= 0.26 * side;
      t.m.visible = !(this.useLong && (t.o === this.arm.upper || t.o === this.arm.fore));
    }
  }
}
