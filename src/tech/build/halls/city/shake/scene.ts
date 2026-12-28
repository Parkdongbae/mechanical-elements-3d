// ★ 전용 장면 — 흔들리는 땅 판 위의 네 층 건물 하나. 셈의 자리(sim.ts)를 그림 자리로 옮기고, 단 부품과 금을 보인다.
// 땅과 받침의 움직임은 1.5배, 층 사이의 어긋남은 클수록 덜 늘려 그린다(많이 휘어도 건물이 넘어지는 모습이 되지 않게).

import * as THREE from 'three';
import { B_COLOR, tagSheet, type Ctx } from '../common';
import { ISO_H, Tower } from '../b/tower';
import { FLOORS } from '../force';
import { X_GAME as X } from '../labs';
import { Beads, COL, box, cylX, join, paint, type V3 } from '../mech';
import type { Cfg } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 모형 크기 곱 */
export const S = 2.1;
const W = 0.86;
const D = 0.56;
const H = 0.27;
const BASE = 0.16;
const HEAT = new THREE.Color(COL.ember);

/** 셈의 자리 x[] → 그림 자리 */
export function shown(x: ArrayLike<number>, g: number): { ground: number; x: number[]; mass: number } {
  const ground = g * 1.5;
  const out = [ground + (x[0]! - g) * 1.5];
  for (let i = 1; i <= FLOORS; i++) {
    const d = x[i]! - x[i - 1]!;
    out.push(out[i - 1]! + (1.4 * d) / (1 + Math.abs(d) / 0.045));
  }
  const m = x[FLOORS + 1]! - x[FLOORS]!;
  return { ground, x: out, mass: out[FLOORS]! + (0.9 * m) / (1 + Math.abs(m) / 0.12) };
}

export class ShakeScene {
  readonly group = new THREE.Group();
  private tower: Tower;
  private table: THREE.Mesh;
  private stops: THREE.Mesh[];
  private heat: Beads;
  private tags: Record<'ground' | 'wall' | 'brace' | 'wrap' | 'iso' | 'gap' | 'stop' | 'damper' | 'mass' | 'heat', THREE.Mesh>;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'ct:shakeScene';
    const wm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xe9e4f4 : 0x2a2538, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 10), wm);
      o.position.set(x, 5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(24, 0, -3.4, 0);
    wall(18, -12, 5.6, Math.PI / 2);
    wall(18, 12, 5.6, -Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.bright ? 0xb9b2c9 : 0x4a4558, roughness: 0.95 }));
    floor.position.set(0, 0, 5.6);
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xffffff, 0x8f8a9a, c.bright ? 2.4 : 1.6));
    const key = new THREE.SpotLight(0xfff3e0, c.bright ? 220 : 150, 0, 0.8, 0.6, 2);
    key.position.set(-2.4, 6.2, 5.2);
    key.target.position.set(0, 1.3, 0);
    g.add(key, key.target);
    const w = new THREE.Group();
    w.scale.setScalar(S);
    g.add(w);
    const mesh = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const q = new THREE.Mesh(join(list), c.M.vc);
      w.add(q);
      return q;
    };
    mesh([paint(box(2.3, 0.04, 1.2, 0, 0.02, 0), COL.concreteDark), ...[-0.36, 0.36].map((z) => paint(box(2.1, 0.03, 0.05, 0, 0.055, z), COL.steel))]);
    this.table = mesh([paint(box(1.7, 0.08, 1.0, 0, 0.12, 0), COL.soil), ...[-0.6, 0, 0.6].flatMap((x) => [-0.36, 0.36].map((z) => paint(cylX(0.013, 0.1, x, 0.075, z, 10), COL.iron)))]);
    // 받침 둘레의 벽: [틈 없음, 틈 비움]
    const pit = (x: number): THREE.BufferGeometry[] => [-1, 1].map((k) => paint(box(0.05, 0.13, D, k * (W / 2 + 0.025 + x), BASE + 0.065, 0), COL.concrete));
    this.stops = [mesh(pit(0.018)), mesh(pit(0.13))];
    this.tower = new Tower(w, c.M.bar, c.M.bar, { floors: FLOORS, w: W, d: D, h: H, at: [0, BASE, 0], r: 0.021 });
    this.heat = new Beads(48, c.M.rod, [0, 0.7, 0.3], 1.6, 0.013);
    w.add(this.heat.mesh);
    const tag = (text: string): THREE.Mesh => {
      const q = tagSheet([{ text, pos: [0, 0, 0], color: B_COLOR }], 0.045);
      w.add(q);
      return q;
    };
    const L = X.labels;
    this.tags = { ground: tag(L.ground), wall: tag(L.wall), brace: tag(L.brace), wrap: tag(L.wrap), iso: tag(L.iso), gap: tag(L.gap), stop: tag(L.stop), damper: tag(L.damper), mass: tag(L.mass), heat: tag(L.heat) };
  }

  /** work = 댐퍼·추가 움직이는 빠르기(0~1) */
  draw(q: Cfg, x: ArrayLike<number>, g: number, crack: number, work: number, t: number): void {
    const s = shown(x, g);
    const m = q.method;
    const iso = m === 2;
    const damper = m === 3 && q.damper;
    const mass = m === 3 && q.mass;
    const walls = m === 1 && q.walls;
    const wrap = m === 1 && q.wrap;
    this.table.position.x = s.ground;
    this.stops[0]!.visible = iso && !q.gap;
    this.stops[1]!.visible = iso && q.gap;
    for (const o of this.stops) o.position.x = s.ground;
    this.tower.draw({ x: s.x, ground: s.ground, walls, brace: walls ? 1 : m === 3 ? (damper ? 2 : 1) : 0, wrap, iso, mass: mass ? s.mass : undefined, crack });
    const y = (k: number): number => this.tower.y(k, iso);
    const put = (k: keyof ShakeScene['tags'], on: boolean, p: V3): void => {
      const o = this.tags[k];
      o.visible = on;
      if (on) o.position.set(...p);
    };
    const mid = (k: number): number => (s.x[k]! + s.x[k + 1]!) / 2;
    put('ground', true, [s.ground, 0.12, 0.54]);
    put('wall', walls, [mid(2) - W / 2 - 0.1, y(2) + H / 2, 0]);
    put('brace', walls || (m === 3 && !damper), [mid(1), y(1) + H * 0.5, D / 2 + 0.04]);
    put('wrap', wrap, [mid(0) - W / 2 - 0.13, y(0) + H * 0.55, D / 2]);
    put('iso', iso, [s.ground, BASE + ISO_H * 0.5, D / 2 + 0.03]);
    put('gap', iso && q.gap, [s.ground + W / 2 + 0.2, BASE + 0.19, D / 2]);
    put('stop', iso && !q.gap, [s.ground + W / 2 + 0.24, BASE + 0.19, D / 2]);
    put('damper', damper, [mid(1), y(1) + H * 0.5, D / 2 + 0.04]);
    put('mass', mass, [s.mass, y(FLOORS) + 0.21, 0.1]);
    const hot = work > 0.12 && (damper || mass);
    put('heat', hot, [W / 2 + 0.32 + s.x[2]!, y(2) + 0.1, D / 2]);
    this.heat.begin();
    if (hot)
      for (let k = 0; k < (damper ? FLOORS : 0); k++)
        for (let i = 0; i < 6; i++) {
          const u = (t * 0.9 + i / 6 + k * 0.17) % 1;
          this.heat.put([mid(k) - 0.02 + 0.05 * Math.sin(i * 2.6), y(k) + H * 0.45 + u * 0.11, D / 2 + 0.02 + 0.01 * i], HEAT, (1 - u) * (0.4 + work));
        }
    if (hot && mass) for (let i = 0; i < 6; i++) {
      const u = (t * 0.9 + i / 6) % 1;
      this.heat.put([s.mass + (i - 2.5) * 0.05, y(FLOORS) + 0.13 + u * 0.12, 0.16], HEAT, (1 - u) * (0.4 + work));
    }
    this.heat.end();
  }
}
