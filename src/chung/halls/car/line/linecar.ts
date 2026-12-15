// 라인 위의 차 한 대: 받침 대차 + 포니(공정마다 부품이 붙는다). 방 안 모형과 체험이 함께 쓴다.
// 차 길이 방향 = 월드 +x(포니 +z 를 +x 로 돌림). 원점 = 컨베이어 판 윗면.

import * as THREE from 'three';
import type { StepId } from './data';
import { buildPonyRig, BARE, type PonyRig } from './pony';
import { carrier, CARRIER_H, type LineMats } from './props';

export const STEP_IDS: StepId[] = ['weld', 'paint', 'engine', 'axle', 'seat', 'glass', 'door', 'wheel', 'check'];

interface Part {
  o: THREE.Object3D;
  home: THREE.Vector3;
  from: THREE.Vector3;
}

const ease = (k: number): number => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};

export class LineCar {
  readonly root = new THREE.Group();
  readonly rig: PonyRig;
  readonly posts: THREE.Group;
  readonly pony = new THREE.Group();
  readonly done: Record<StepId, boolean> = { weld: false, paint: false, engine: false, axle: false, seat: false, glass: false, door: false, wheel: false, check: false };
  /** 용접 전 낱장 철판(용접하면 차체로 바뀐다) */
  private panels = new THREE.Group();
  private panelParts: Part[] = [];
  private parts: Partial<Record<StepId, Part[]>> = {};
  private color = new THREE.Color(0xe8742c);
  private bare = new THREE.Color(BARE);
  private lowerK = 0;
  private carY0: number;

  constructor(m: LineMats, rig?: PonyRig) {
    this.rig = rig ?? buildPonyRig();
    const c = carrier(m);
    this.posts = c.posts;
    this.root.add(c.group);
    this.pony.rotation.y = Math.PI / 2;
    this.carY0 = CARRIER_H - this.rig.sillY;
    this.pony.position.y = this.carY0;
    this.pony.add(this.rig.group);
    this.root.add(this.pony);
    const R = this.rig;
    const mk = (list: THREE.Object3D[], off: (o: THREE.Object3D) => THREE.Vector3): Part[] =>
      list.map((o) => ({ o, home: o.position.clone(), from: off(o) }));
    const side = (d: number) => (o: THREE.Object3D) => new THREE.Vector3(Math.sign(o.position.x || 1) * d, 0, 0);
    this.parts.engine = mk(R.engine, () => new THREE.Vector3(0, -0.95, 0));
    this.parts.axle = mk(R.drive, () => new THREE.Vector3(0, -0.8, 0));
    this.parts.seat = mk(R.seats, () => new THREE.Vector3(1.9, 0.25, 0));
    this.parts.glass = mk(R.glass, () => new THREE.Vector3(1.4, 0.9, 0));
    this.parts.door = mk(R.doors, side(1.1));
    this.parts.wheel = mk(R.wheels, side(0.9));
    // 낱장 철판(바닥·옆 둘·지붕·앞뒤 가로대) — 차체 색과 같은 맨 철 재질
    const bm = R.paint;
    const L = R.length - 0.3;
    const add = (geo: THREE.BufferGeometry, p: [number, number, number], d: [number, number, number]): void => {
      const mesh = new THREE.Mesh(geo, bm);
      mesh.position.set(...p);
      this.panels.add(mesh);
      this.panelParts.push({ o: mesh, home: mesh.position.clone(), from: new THREE.Vector3(...d) });
    };
    add(new THREE.BoxGeometry(1.36, 0.05, L), [0, R.sillY + 0.03, 0], [0, -0.25, 0]);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.62, L - 0.4), [s * 0.72, 0.6, -0.1], [s * 0.7, 0, 0]);
    add(new THREE.BoxGeometry(1.3, 0.04, 1.0), [0, 1.3, -0.25], [0, 0.75, 0]);
    for (const z of [1.55, -1.6]) add(new THREE.BoxGeometry(1.4, 0.4, 0.05), [0, 0.55, z], [0, 0, Math.sign(z) * 0.6]);
    this.rig.group.add(this.panels);
    this.reset();
  }

  /** 처음 상태(낱장 철판만) */
  reset(): void {
    for (const k of STEP_IDS) this.done[k] = false;
    this.applyVisibility();
    for (const p of this.panelParts) p.o.position.copy(p.home).add(p.from);
    for (const list of Object.values(this.parts)) for (const p of list!) p.o.position.copy(p.home);
    this.rig.paint.color.copy(this.bare);
    this.rig.paint.metalness = 0.8;
    this.rig.paint.roughness = 0.42;
    this.rig.paint.clearcoat = 0;
    this.lights(false, false);
    this.setLowered(0);
    if (this.rig.hood) this.rig.hood.rotation.x = 0;
  }

  /** 공정 하나를 끝난 상태로(방 안 모형·건너뛰기) */
  finish(id: StepId, color?: number): void {
    this.done[id] = true;
    if (id === 'paint') this.setPaint(color ?? this.color.getHex(), 1);
    this.progress(id, 1);
    this.applyVisibility();
  }

  setColor(c: number): void {
    this.color.setHex(c);
  }

  private setPaint(c: number, k: number): void {
    this.color.setHex(c);
    const m = this.rig.paint;
    m.color.copy(this.bare).lerp(this.color, ease(k));
    m.metalness = 0.8 - 0.45 * k;
    m.roughness = 0.42 - 0.08 * k;
    m.clearcoat = 0.8 * k;
  }

  /** 공정 id 의 진행(0~1) — 부품이 제자리로 들어온다. 끝났으면 done 을 세운다 */
  progress(id: StepId, k: number): void {
    const e = ease(k);
    if (id === 'weld') {
      for (const p of this.panelParts) p.o.position.copy(p.home).addScaledVector(p.from, 1 - e);
    } else if (id === 'paint') {
      this.setPaint(this.color.getHex(), k);
    } else if (id === 'check') {
      this.lights(k > 0.15 && k < 0.95, k > 0.5);
    } else {
      // 엔진을 올리는 동안 보닛을 열었다 닫는다
      if (id === 'engine' && this.rig.hood) this.rig.hood.rotation.x = -1.05 * Math.sin(Math.PI * Math.min(1, k * 1.05));
      const list = this.parts[id];
      if (list) for (const p of list) {
        p.o.visible = k > 0;
        p.o.position.copy(p.home).addScaledVector(p.from, 1 - e);
      }
    }
  }

  /** 시작했으나 다 못 끝낸 공정 되돌리기 */
  cancel(id: StepId): void {
    if (id === 'weld') this.progress('weld', 0);
    else if (id === 'paint') this.setPaint(this.color.getHex(), 0);
    else if (id === 'check') this.lights(false, false);
    else {
      if (id === 'engine' && this.rig.hood) this.rig.hood.rotation.x = 0;
      const list = this.parts[id];
      if (list) for (const p of list) {
        p.o.visible = false;
        p.o.position.copy(p.home);
      }
    }
  }

  lights(head: boolean, tail: boolean): void {
    this.rig.head.emissiveIntensity = head ? 3.2 : 0;
    this.rig.tail.emissiveIntensity = tail ? 3.0 : 0;
  }

  /** 바퀴를 단 뒤 받침을 낮춰 바퀴로 선다(0 = 받침 위, 1 = 바퀴로) */
  setLowered(k: number): void {
    this.lowerK = k;
    // 받침 위(carY0) → 바퀴 바닥이 판 윗면(0)
    this.pony.position.y = this.carY0 * (1 - ease(k));
    this.posts.scale.y = 1 - 0.6 * ease(k);
  }
  get lowered(): number {
    return this.lowerK;
  }

  /** 끝난 공정에 맞춰 보이기 */
  applyVisibility(): void {
    const d = this.done;
    this.panels.visible = !d.weld;
    for (const o of this.rig.shell) o.visible = d.weld;
    if (this.rig.hood) this.rig.hood.visible = d.weld;
    for (const o of this.rig.trim) o.visible = d.weld;
    const show = (id: StepId): void => {
      for (const p of this.parts[id] ?? []) p.o.visible = d[id];
    };
    show('engine');
    show('axle');
    show('seat');
    show('glass');
    show('door');
    show('wheel');
  }

  /** 공정을 시작할 때(진행 중 부품을 보이게) */
  begin(id: StepId): void {
    if (id === 'weld') {
      this.panels.visible = true;
      for (const o of this.rig.shell) o.visible = false;
    }
    this.progress(id, 0);
  }

  /** 용접이 끝나는 순간: 낱장 → 차체 */
  weldDone(): void {
    this.done.weld = true;
    this.applyVisibility();
  }

  missing(): StepId[] {
    return STEP_IDS.filter((k) => k !== 'check' && !this.done[k]);
  }

  dispose(): void {
    this.rig.dispose();
    this.panels.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
}
