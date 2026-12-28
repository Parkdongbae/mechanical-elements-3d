// ★ 전용 장면 — 마당 위의 네 발 틀 하나. 단계마다 줄을 거는 방법이 달라지고, 4단계에서는 양쪽 감는 틀이 나온다.

import * as THREE from 'three';
import { C_COLOR, tagSheet, type Ctx } from '../common';
import { fill } from '../data';
import { X_CRANE as X } from '../labs';
import { Arrows, C_LOAD, COL, box, join, many, paint, personG, type V3 } from '../mech';
import { DX, DY, LIFT, LY0, Rig, UY, coilG, frameG, winchG } from '../c/crane';
import { ends, perEnd, strands } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 모형 크기 곱 */
export const S = 1.75;
const HX = 0.98;
const GAP = 0.135;
const HY = 0.26;

export interface Look {
  stage: number;
  /** −1 = 아직 고르지 않음 */
  rig: number;
  people: number;
  /** 왼쪽 · 오른쪽이 오른 정도 0~1 */
  k: [number, number];
  /** 당기는 중 */
  busy: boolean;
}

export class CraneScene {
  readonly group = new THREE.Group();
  private rig: Rig;
  private winch: THREE.Mesh;
  private coil: THREE.Mesh;
  private men: THREE.InstancedMesh;
  private arrows: Arrows;
  private tags: Record<'stone' | 'fixed' | 'move' | 'top' | 'low' | 'winch', THREE.Mesh>;
  private count: THREE.Mesh[];
  private m = new THREE.Matrix4();

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'wd:craneScene';
    const wm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xe6eedd : 0x2a3626, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), wm);
      o.position.set(x, 4.5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(22, 0, -3.2, 0);
    wall(16, -11, 4.8, Math.PI / 2);
    wall(16, 11, 4.8, -Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.bright ? 0xc3b08c : 0x5c5140, roughness: 0.95 }));
    floor.position.set(0, 0, 4.8);
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xffffff, 0x8f8a78, c.bright ? 2.4 : 1.6));
    const key = new THREE.SpotLight(0xfff3e0, c.bright ? 200 : 140, 0, 0.8, 0.6, 2);
    key.position.set(-2.0, 5.6, 4.4);
    key.target.position.set(0, 1.2, 0);
    g.add(key, key.target);
    const w = new THREE.Group();
    w.scale.setScalar(S);
    g.add(w);
    const mesh = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const q = new THREE.Mesh(join(list), c.M.vc);
      w.add(q);
      return q;
    };
    mesh([...frameG(), paint(box(0.56, 0.028, 0.4, 0, 0.014, 0), COL.woodDark)]);
    this.winch = mesh(winchG());
    this.coil = mesh(coilG(0));
    this.rig = new Rig(c, w, true);
    this.men = many(join(personG(0.4, COL.person)), c.M.vc, Array.from({ length: 8 }, () => new THREE.Matrix4()));
    this.men.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.3, 0), 2.4);
    w.add(this.men);
    this.arrows = new Arrows(3, c.M.rod, [0, 0.8, 0], 2, 0.016);
    w.add(this.arrows.group);
    const tag = (text: string, h = 0.062): THREE.Mesh => {
      const q = tagSheet([{ text, pos: [0, 0, 0], color: C_COLOR }], h);
      w.add(q);
      return q;
    };
    const L = X.labels;
    this.tags = { stone: tag(L.stone), fixed: tag(L.fixed), move: tag(L.move), top: tag(L.top), low: tag(L.low), winch: tag(L.winch) };
    this.count = [1, 2, 4, 8].map((n) => tag(fill(X.strands, { 수: n })));
  }

  draw(o: Look, t: number): void {
    const { stage, rig, people, k } = o;
    const four = stage === 3;
    const n = rig < 0 ? 0 : perEnd(stage, rig);
    const hand = stage === 0 && rig === 0;
    const lift: [number, number] = [k[0] * LIFT, k[1] * LIFT];
    // 당기는 사람(1~3단계: 오른쪽에 한 줄로, 4단계: 양쪽 감는 틀 곁, 맨손: 돌 앞)
    const spots: V3[] = [];
    if (hand) spots.push([-0.33, 0, 0.1]);
    else if (four) for (let i = 0; i < people; i++) for (const s of [-1, 1]) spots.push([s * (DX + (i % 2 ? 0.27 : 0.23) + (i >> 1) * 0.16), 0, i % 2 ? 0.24 : -0.24]);
    else for (let i = 0; i < people; i++) spots.push([HX + 0.06 + i * GAP, 0, 0]);
    const wob = o.busy ? Math.sin(t * 7) * 0.09 : 0;
    for (let i = 0; i < 8; i++) {
      const q = spots[i];
      if (q) this.m.makeRotationZ(four ? wob * (i % 2 ? 1 : -1) : hand ? wob * 0.5 : n > 0 ? -0.12 + wob * 0.6 : 0).setPosition(...q);
      else this.m.makeScale(0, 0, 0);
      this.men.setMatrixAt(i, this.m);
    }
    this.men.instanceMatrix.needsUpdate = true;
    const lastX = HX + 0.02 + Math.max(0, people - 1) * GAP;
    const hands: V3[] = [[HX, HY, 0.035], [lastX, HY, 0.035], [lastX + 0.16, 0.02, 0.035]];
    this.rig.draw({ sides: ends(stage), n, lift, hands: four ? undefined : hands });
    this.rig.setDrums(four);
    this.winch.visible = four;
    this.coil.visible = !four && n > 0;
    this.coil.position.set(lastX + 0.22, 0, 0.035);
    // 무게 화살표(노랑)
    const y = LY0 + (lift[0] + lift[1]) / 2;
    this.arrows.begin();
    this.arrows.add([-0.34, y - 0.25, 0.18], [-0.34, y - 0.46, 0.18], C_LOAD);
    this.arrows.end();
    const T = this.tags;
    T.stone.position.set(0, y - 0.355, 0.17);
    const on = (q: THREE.Mesh, v: boolean, x: number, yy: number, z: number): void => {
      q.visible = v;
      q.position.set(x, yy, z);
    };
    on(T.fixed, !four && n > 0, -0.36, UY + 0.0, 0.08);
    on(T.move, !four && n > 1, -0.46, y + 0.02, 0.08);
    on(T.top, four, 0, UY + 0.13, 0.08);
    on(T.low, four, 0, y - 0.1, 0.08);
    on(T.winch, four, -DX - 0.04, DY + 0.3, 0.1);
    const total = rig < 0 ? 0 : strands(stage, rig);
    this.count.forEach((q, i) => on(q, total === [1, 2, 4, 8][i], four ? 0.72 : total > 2 ? 0.54 : 0.33,(UY + y) / 2 + 0.06, total > 2 ? 0.42 : 0.06));
  }
}
