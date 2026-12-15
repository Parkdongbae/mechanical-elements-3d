// 전시대 yard-now: 지금의 조선소 전경 미니어처(도크 10개·골리앗 크레인 9기, S12) + 같은 축척의 배 세 척.
// 체험: 전체 보기 / 도크 세기 / 크레인 세기 / 배 크기 비교.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag } from './hull';
import { buildShip, type ShipModel } from './ships';
import { SEA, longPlinth, tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const YARD_PH = 0.78; // 받침 윗면 높이
const W = 7.2;
const D = 4.0;
const DOCKS = 10;
const CRANES = 9;
const PITCH = 0.7;
const dockX = (i: number): number => (i - (DOCKS - 1) / 2) * PITCH;

export interface Yard {
  object: THREE.Group;
  experience: Experience;
}

export function buildYard(kit: HallKit): Yard {
  const g = new THREE.Group();
  g.add(longPlinth(kit, W, D, YARD_PH));
  const y0 = YARD_PH;
  const world = new THREE.Group();
  world.position.y = y0;
  g.add(world);

  // 땅: 도크 사이 둑 + 뒤쪽 땅 + 건물
  const land = new Bag();
  const GROUND = 0xb7bdc2;
  const QUAY = 0x8e969d;
  const gh = 0.07;
  land.box(W - 0.12, gh, 0.85, 0, 0, -D / 2 + 0.06 + 0.425, GROUND);
  for (let i = 0; i <= DOCKS; i++) {
    const x0 = i === 0 ? -W / 2 + 0.06 : dockX(i - 1) + 0.25;
    const x1 = i === DOCKS ? W / 2 - 0.06 : dockX(i) - 0.25;
    land.box(x1 - x0, gh, 1.6, (x0 + x1) / 2, 0, -D / 2 + 0.06 + 0.85 + 0.8, GROUND);
    land.box(x1 - x0, 0.012, 0.05, (x0 + x1) / 2, gh, -D / 2 + 0.06 + 0.85 + 1.575, QUAY);
  }
  // 조립 공장 건물과 블록 더미
  for (const [cx, w, h] of [[-2.5, 1.9, 0.26], [-0.3, 2.1, 0.3], [2.1, 1.7, 0.24]] as const) {
    land.box(w, h, 0.34, cx, gh, -D / 2 + 0.3, 0xdde3e8);
    land.box(w - 0.08, 0.02, 0.38, cx, gh + h, -D / 2 + 0.3, 0x4a6a8a);
  }
  const blockColors = [0xd0743a, 0xc9892f, 0x8aa4b8, 0xd0743a];
  for (let i = 0; i < 8; i++) land.box(0.22, 0.08 + (i % 3) * 0.03, 0.16, -3.1 + i * 0.86, gh, -D / 2 + 0.7 + (i % 2) * 0.07, blockColors[i % 4]!);
  const landMesh = land.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }))!;
  world.add(landMesh);

  // 도크(물): 10칸
  const dockGeo = new THREE.BoxGeometry(0.5, 0.034, 1.6);
  const dockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.1 });
  const docks = new THREE.InstancedMesh(dockGeo, dockMat, DOCKS);
  const dockBase = new THREE.Color(0x1f5f8a);
  const dockHi = new THREE.Color(0x66e0ff);
  for (let i = 0; i < DOCKS; i++) {
    docks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(dockX(i), 0.017, -D / 2 + 0.06 + 0.85 + 0.8));
    docks.setColorAt(i, dockBase);
  }
  world.add(docks);

  // 바다
  const sea = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.1, 1.5), new THREE.MeshStandardMaterial({ color: SEA, roughness: 0.18, metalness: 0.15 }));
  const seaZ = -D / 2 + 0.06 + 0.85 + 1.6 + 0.75;
  sea.position.set(0, 0.05, seaZ);
  world.add(sea);

  // 골리앗 크레인 9기(문 모양 틀) — 한 번에 그림
  const cb = new Bag();
  const CH = 0.95;
  const CY = 0xe2a823;
  for (const sx of [-1, 1]) {
    cb.box(0.05, CH, 0.07, sx * 0.31, 0, 0, CY);
    cb.box(0.07, 0.04, 0.1, sx * 0.31, 0, 0, 0x3a4047);
  }
  cb.box(0.74, 0.07, 0.1, 0, CH, 0, CY);
  cb.box(0.74, 0.03, 0.14, 0, CH + 0.07, 0, 0x3a4047);
  cb.box(0.1, 0.07, 0.12, 0.05, CH - 0.07, 0, 0xd0451b);
  cb.box(0.008, 0.2, 0.008, 0.05, CH - 0.27, 0, 0x2a2e33);
  cb.box(0.03, 0.025, 0.03, 0.05, CH - 0.295, 0, 0x2a2e33);
  const craneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 });
  const craneGeo = cb.mesh(craneMat)!.geometry;
  const cranes = new THREE.InstancedMesh(craneGeo, craneMat, CRANES);
  const white = new THREE.Color(1, 1, 1);
  const hi = new THREE.Color(2.2, 2.2, 2.6);
  const craneZ = -D / 2 + 0.06 + 0.85 + 0.65;
  for (let i = 0; i < CRANES; i++) {
    cranes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(dockX(i), gh, craneZ));
    cranes.setColorAt(i, white);
  }
  cranes.castShadow = true;
  world.add(cranes);

  // 배 세 척: 같은 축척, 나란한 세 줄(낮은 배가 앞)
  const ships: { m: ShipModel; z: number; kind: number }[] = [];
  const spec: [Parameters<typeof buildShip>[0], number, number][] = [
    ['tanker', 1.6, seaZ + 0.5],
    ['lng', 1.37, seaZ + 0.02],
    ['container', 1.72, seaZ - 0.46]
  ];
  spec.forEach(([k, L, z], i) => {
    const m = buildShip(k, L, 0.6);
    m.group.position.set(0.15, 0.1 - m.waterY, z);
    world.add(m.group);
    ships.push({ m, z, kind: i });
  });

  const exp = new YardExperience(kit, { world, docks, cranes, dockBase, dockHi, white, hi, ships: ships.map((s) => s.m), seaZ });
  return { object: g, experience: exp };
}

interface Parts {
  world: THREE.Group;
  docks: THREE.InstancedMesh;
  cranes: THREE.InstancedMesh;
  dockBase: THREE.Color;
  dockHi: THREE.Color;
  white: THREE.Color;
  hi: THREE.Color;
  ships: ShipModel[];
  seaZ: number;
}

class YardExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private mode = 0;
  private count = 0;
  private acc = 0;
  private tags = new THREE.Group();
  private nums: THREE.Sprite[] = [];
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private note: HTMLElement | null = null;
  private seg: ReturnType<ExperienceCtx['panel']['choices']> | null = null;
  private lastCount = -1;

  constructor(
    private kit: HallKit,
    private p: Parts
  ) {}

  /** 월드 좌표(받침 위 지역 → 월드) */
  private w(x: number, y: number, z: number): THREE.Vector3 {
    return this.p.world.localToWorld(new THREE.Vector3(x, y, z));
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = NOW.yard;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    this.seg = x.panel.choices([...T.modes], (i) => this.setMode(i), 0);
    this.card = x.panel.card();
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.note, 'mk-exp-note');
    this.kit.root.add(this.tags);
    // 번호표(도크 10, 크레인 9)
    for (let i = 0; i < 10; i++) {
      const s = tag(`${i + 1}`, 0.15);
      s.position.copy(this.w(((i - 4.5) * 0.7), 0.3, -D / 2 + 0.06 + 0.85 + 0.8));
      s.visible = false;
      this.tags.add(s);
      this.nums.push(s);
    }
    this.setMode(0, true);
  }

  private setMode(m: number, first = false): void {
    const x = this.x;
    if (!x) return;
    this.mode = m;
    this.count = 0;
    this.acc = 0;
    this.lastCount = -1;
    this.seg?.set(m);
    this.p.ships.forEach((s) => (s.group.visible = true));
    for (const t of this.tags.children) t.visible = false;
    for (const t of this.tags.children.filter((c) => c.userData.ship)) {
      this.tags.remove(t);
      disposeTree(t);
    }
    this.paint(0);
    const T = NOW.yard;
    const base = this.p.world.getWorldPosition(new THREE.Vector3());
    const cx = base.x;
    const cz = base.z + this.p.seaZ - 1.0;
    if (m === 0) {
      this.card?.set('', T.modes[0]!, '');
      if (this.note) this.note.textContent = T.whole;
      x.focus({ pos: [cx + 1.6, base.y + 4.9, cz + 5.8], target: [cx + 1.3, base.y + 0.3, cz - 0.4] }, first ? 1.1 : 0.9);
      x.setOrbitLimits(3, 11);
    } else if (m === 1) {
      this.card?.set('0', T.countDock(0), '');
      if (this.note) this.note.textContent = '';
      x.focus({ pos: [cx + 1.4, base.y + 4.2, cz + 4.6], target: [cx + 1.3, base.y + 0.2, cz - 1.0] }, 0.9);
      x.setOrbitLimits(2.5, 9);
    } else if (m === 2) {
      this.card?.set('0', T.countCrane(0), '');
      if (this.note) this.note.textContent = '';
      x.focus({ pos: [cx + 1.4, base.y + 3.4, cz + 5.8], target: [cx + 1.3, base.y + 0.7, cz - 1.0] }, 0.9);
      x.setOrbitLimits(2.5, 9);
    } else {
      this.card?.set('', T.modes[3]!, T.scale);
      if (this.note) this.note.textContent = T.compare;
      this.p.ships.forEach((s, i) => {
        const t = tag(T.ships[i]!, 0.15);
        t.userData.ship = true;
        t.position.copy(this.p.world.localToWorld(new THREE.Vector3(0.15 - s.L * 0.5 - 0.8, s.group.position.y + 0.2, s.group.position.z)));
        this.tags.add(t);
      });
      x.focus({ pos: [cx - 1.5, base.y + 2.4, cz + 3.9], target: [cx - 0.9, base.y + 0.15, cz + 0.55] }, 0.9);
      x.setOrbitLimits(1.6, 7);
    }
  }

  private paint(n: number): void {
    const { docks, cranes, dockBase, dockHi, white, hi } = this.p;
    for (let i = 0; i < 10; i++) docks.setColorAt(i, this.mode === 1 && i < n ? dockHi : dockBase);
    for (let i = 0; i < 9; i++) cranes.setColorAt(i, this.mode === 2 && i < n ? hi : white);
    if (docks.instanceColor) docks.instanceColor.needsUpdate = true;
    if (cranes.instanceColor) cranes.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    if (this.mode !== 1 && this.mode !== 2) return;
    const max = this.mode === 1 ? 10 : 9;
    this.acc += dt;
    if (this.acc > 0.42 && this.count < max) {
      this.acc = 0;
      this.count++;
    }
    if (this.count !== this.lastCount) {
      this.lastCount = this.count;
      this.paint(this.count);
      const T = NOW.yard;
      this.card?.set(`${this.count}`, this.mode === 1 ? T.countDock(this.count) : T.countCrane(this.count), '');
      this.nums.forEach((s, i) => {
        s.visible = i < this.count && (this.mode === 1 || i < 9);
        s.position.y = this.p.world.localToWorld(new THREE.Vector3(0, this.mode === 1 ? 0.3 : 1.25, 0)).y;
      });
      if (this.count > 0) sfx('blip', 0.5);
      if (this.count === max && this.note) this.note.textContent = this.mode === 1 ? T.dockDone : T.craneDone;
    }
  }

  exit(): void {
    this.paint(0);
    this.p.ships.forEach((s) => (s.group.visible = true));
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.nums = [];
    this.x = null;
  }
}
