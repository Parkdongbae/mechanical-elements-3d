// ★ 전용 장면 — 탁자 위의 강 하나. 강 너비에 따라 두 둑이 벌어지고, 고른 꼴의 다리(spans.ts)와 앵커리지·짐이 놓인다.

import * as THREE from 'three';
import { ease, tagSheet, A_COLOR, type Ctx } from '../common';
import { X_BUILD as X } from '../labs';
import { COL, box, cylY, join, paint } from '../mech';
import { SUSP } from '../force';
import { Span, sideL } from '../spans';
import { Loads } from '../a/beam';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 탁자 윗면 */
export const TY = 0.8;
/** 강 셋의 모형 너비(m) */
export const SPAN_L = [0.95, 1.6, 2.4];
const Y = 0.5;
const BED = 0.05;
const HALF = 2.4;

export interface Look {
  river: number;
  shape: number;
  load: number;
  /** 짐의 자리(다리 가운데 = 0) */
  lx: number;
  /** 짐이 다리를 누르는 정도(0 = 다리 밖) */
  w: number;
  k: number;
  off: number;
  spread: number;
  tower: number;
  tied: boolean;
  slip: number;
  beads: boolean;
}

export class SpanScene {
  readonly group = new THREE.Group();
  private world = new THREE.Group();
  private span: Span;
  private loads: Loads;
  private banks: THREE.Mesh[];
  private slabs: THREE.Mesh[];
  private anchors: THREE.Mesh[];
  private L = SPAN_L[0]!;
  private anchorTag: THREE.Mesh;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'br:spanScene';
    const wm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xd9ebe9 : 0x203c3a, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), wm);
      o.position.set(x, 3.5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(18, 0, -2.6, 0);
    wall(14, -9, 4, Math.PI / 2);
    wall(14, 9, 4, -Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.bright ? 0xa7bbb9 : 0x4a5e5c, roughness: 0.95 }));
    floor.position.set(0, 0, 4);
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xffffff, 0x7c8f8e, c.bright ? 2.4 : 1.6));
    const key = new THREE.SpotLight(0xfff6e8, c.bright ? 170 : 120, 0, 0.8, 0.6, 2);
    key.position.set(-1.4, 4.8, 3.6);
    key.target.position.set(0, TY, 0);
    g.add(key, key.target);
    const mesh = (list: THREE.BufferGeometry[], to: THREE.Object3D): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      to.add(m);
      return m;
    };
    mesh([paint(box(5.0, 0.06, 1.6, 0, TY - 0.03, 0), COL.wood), paint(box(5.06, 0.03, 1.66, 0, TY - 0.075, 0), COL.woodDark), ...[-2.3, 2.3].flatMap((x) => [-0.65, 0.65].map((z) => paint(box(0.09, TY - 0.09, 0.09, x, (TY - 0.09) / 2, z), COL.woodDark)))], g);
    const w = this.world;
    w.position.y = TY;
    g.add(w);
    mesh([paint(box(HALF * 2, BED, 1.3, 0, BED / 2, 0), COL.water)], w);
    const water = new THREE.Mesh(box(HALF * 2 - 0.02, 0.17, 1.29, 0, BED + 0.085, 0), c.M.water);
    water.renderOrder = 1;
    w.add(water);
    // 둑(폭 1 로 짓고 늘인다. x = 0 이 바깥 끝), 다리와 둑을 잇는 짧은 길
    this.banks = [-1, 1].map((s) => {
      const top = Y - 0.03;
      return mesh([paint(box(1, top - 0.04, 1.3, -s * 0.5, (top - 0.04) / 2, 0), COL.soil), paint(box(1, 0.04, 1.3, -s * 0.5, top - 0.02, 0), COL.grass), paint(box(1, 0.03, 0.26, -s * 0.5, top + 0.0145, 0), COL.dark)], w);
    });
    this.slabs = [-1, 1].map(() => mesh([paint(box(0.24, 0.028, 0.26, 0, Y - 0.0145, 0), COL.dark)], w));
    this.anchors = [-1, 1].map(() => mesh([paint(box(0.2, 0.16, 0.44, 0, 0.05, 0), COL.concrete)], w));
    // 나무 몇 그루
    mesh([-2.2, -1.95, 2.05, 2.25].flatMap((x, i) => [paint(cylY(0.014, 0.08, x, Y + 0.01, -0.5 + (i % 2) * 0.08, 8), COL.woodDark), paint(new THREE.ConeGeometry(0.07, 0.2, 12).translate(x, Y + 0.14, -0.5 + (i % 2) * 0.08), COL.green)]), w);
    this.span = new Span(c.M, w, [0, 0.5, 0], 2.6);
    this.loads = new Loads(c.M.vc, w, 0.95);
    this.anchorTag = tagSheet([{ text: X.labels.anchor, pos: [0, 0, 0], color: A_COLOR }], 0.07);
    w.add(this.anchorTag);
  }

  draw(o: Look, dt: number, t: number): void {
    this.L = ease(this.L, SPAN_L[o.river]!, dt, 5);
    const L = this.L;
    const gap = L / 2 + 0.2;
    [-1, 1].forEach((s, i) => {
      this.banks[i]!.position.x = s * HALF;
      this.banks[i]!.scale.x = HALF - gap;
      this.slabs[i]!.position.x = s * (L / 2 + 0.1);
    });
    const susp = o.shape === SUSP;
    const ax = L / 2 + sideL(L) * 0.86;
    this.anchors.forEach((m, i) => {
      m.visible = susp && o.tower >= 1;
      m.position.set((i ? 1 : -1) * (ax - o.slip * 0.1), Y - 0.03, 0);
      // 묶기 전에는 가벼운 덩이, 묶으면 큰 덩이
      const s = o.tied ? 1 : 0.55;
      m.scale.set(s, s, 0.8);
    });
    this.anchorTag.visible = susp && o.tied;
    this.anchorTag.position.set(-ax, Y + 0.2, 0.24);
    const inside = Math.abs(o.lx) <= L / 2;
    let top = (_: number): number => Y;
    if (o.shape >= 0) {
      top = this.span.draw(
        { shape: o.shape, L, y: Y, ground: BED, d: 0.26, w: inside ? o.w : 0, lx: Math.max(-L / 2, Math.min(L / 2, o.lx)), k: o.k, off: o.off, spread: o.spread, rise: Math.min(0.3 * L, 0.36), tower: o.tower, slip: o.slip, beads: o.beads },
        t
      );
      this.span.rods.mesh.visible = true;
    } else {
      this.span.visible = false;
    }
    const y = (x: number): number => (Math.abs(x) <= L / 2 && o.shape >= 0 ? top(x) : Y);
    this.loads.set(o.load, o.lx, y(o.lx), 0, Math.atan2(y(o.lx + 0.06) - y(o.lx - 0.06), 0.12));
  }
}
