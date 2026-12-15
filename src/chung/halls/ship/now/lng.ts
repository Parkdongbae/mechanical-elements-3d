// 전시대 lng-carrier: LNG 운반선 모형 + 화물창 가로 단면(크게 키움). 겹겹이 막힌 벽: 선체 철판 → 단열층 → 2차 방벽 → 단열층 → 1차 방벽 → 액체 LNG.
// 체험: 세 단계(배 전체 / 화물창 단면 / 1차가 새면). 층 두께는 알아보기 쉽게 키웠다(S19: 단열재와 1·2차 방벽).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag } from './hull';
import { buildShip, type ShipModel } from './ships';
import { COOL, longPlinth, tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const LNG_PH = 0.78;
export const LNG_W = 7.6;
export const LNG_D = 2.4;

// 단면(지역 좌표: x 가운데 0, y 바닥 0)
const HW = 1.3;
const HH = 1.6;
const C1 = 0.34;
const C2 = 0.2;
const INS = [0, 0.05, 0.2, 0.235, 0.335, 0.365, 0.465, 0.495]; // 층 경계(바깥에서 안으로 줄어드는 값)
const KT = 0.7;

function poly(o: number): THREE.Vector2[] {
  const hw = HW - o;
  const yb = o;
  const yt = HH - o * KT;
  const c1 = Math.max(0.03, C1 - o * 0.55);
  const c2 = Math.max(0.03, C2 - o * 0.4);
  return [
    new THREE.Vector2(-hw + c1, yb),
    new THREE.Vector2(hw - c1, yb),
    new THREE.Vector2(hw, yb + c1),
    new THREE.Vector2(hw, yt - c2),
    new THREE.Vector2(hw - c2, yt),
    new THREE.Vector2(-hw + c2, yt),
    new THREE.Vector2(-hw, yt - c2),
    new THREE.Vector2(-hw, yb + c1)
  ];
}

/** 볼록 다각형을 y <= level 로 자른다 */
function clipBelow(p: THREE.Vector2[], level: number): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const ain = a.y <= level;
    const bin = b.y <= level;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (level - a.y) / (b.y - a.y);
      out.push(new THREE.Vector2(a.x + (b.x - a.x) * t, level));
    }
  }
  return out;
}

function ring(outer: THREE.Vector2[], inner: THREE.Vector2[] | null, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape(outer);
  if (inner) s.holes.push(new THREE.Path(inner.slice().reverse()));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, steps: 1 });
}

export interface SliceParts {
  group: THREE.Group;
  barrier1: THREE.Mesh;
  barrier2: THREE.Mesh;
  /** 층 이름표를 붙일 지역 좌표(오른쪽 벽 가운데 높이에서 바깥 → 안) */
  layerX: number[];
  midY: number;
}

function buildSlice(): SliceParts {
  const g = new THREE.Group();
  const P = INS.map(poly);
  const front = [0.3, 0.3, 0.33, 0.36, 0.39, 0.42, 0.45, 0.42];
  const mat = (c: number, rough = 0.6, metal = 0.1, emi = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: emi ? c : 0x000000, emissiveIntensity: emi });
  // 안쪽 바탕(탱크 속 빈 곳은 어둡게)
  const back = new THREE.Mesh(ring(P[0]!, null, 0.02).translate(0, 0, -0.022), mat(0x13222f, 0.9, 0)); // 층들의 뒷면(z = 0)과 겹치지 않게 뒤로
  g.add(back);
  const hullGeo = ring(P[0]!, P[1]!, front[0]!);
  const inner = ring(P[2]!, P[3]!, front[1]!);
  const merged = new Bag().push(hullGeo, 0x6a7480).push(inner, 0x6a7480);
  const hull = merged.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 }))!;
  g.add(hull);
  const ballast = new THREE.Mesh(ring(P[1]!, P[2]!, front[0]! - 0.02), mat(0x9fc3db, 0.5, 0.05));
  g.add(ballast);
  const ins2 = new THREE.Mesh(ring(P[3]!, P[4]!, front[2]!), mat(0xf0e2bf, 0.9, 0));
  g.add(ins2);
  const bar2 = new THREE.Mesh(ring(P[4]!, P[5]!, front[3]!), mat(0xe58a3a, 0.35, 0.7));
  g.add(bar2);
  const ins1 = new THREE.Mesh(ring(P[5]!, P[6]!, front[4]!), mat(0xf6ecd0, 0.9, 0));
  g.add(ins1);
  const bar1 = new THREE.Mesh(ring(P[6]!, P[7]!, front[5]!), mat(0xc8d2dc, 0.25, 0.85));
  g.add(bar1);
  // 액체 LNG(탱크 아래쪽 4분의 3)
  const lvl = P[7]![0]!.y + (P[7]![4]!.y - P[7]![0]!.y) * 0.62;
  const liq = new THREE.Mesh(ring(clipBelow(P[7]!, lvl), null, front[6]!), mat(0x58d4ff, 0.15, 0.1, 0.25));
  g.add(liq);
  g.children.forEach((c) => {
    (c as THREE.Mesh).castShadow = true;
    (c as THREE.Mesh).receiveShadow = true;
  });
  const layerX = INS.slice(0, 7).map((o, i) => HW - (o + INS[i + 1]!) / 2);
  return { group: g, barrier1: bar1, barrier2: bar2, layerX, midY: HH * 0.5 };
}

export interface LngDisplay {
  object: THREE.Group;
  experience: Experience;
}

const SHIP_L = 3.7;
const SLICE_X = 2.55;

export function buildLng(kit: HallKit): LngDisplay {
  const g = new THREE.Group();
  g.add(longPlinth(kit, LNG_W, LNG_D, LNG_PH));
  const world = new THREE.Group();
  world.position.y = LNG_PH;
  g.add(world);
  // 배(받침대 위)
  const ship = buildShip('lng', SHIP_L, 1);
  const cradle = new Bag();
  for (const x of [-1.2, -0.3, 0.6, 1.4]) cradle.box(0.16, 0.06, 0.5, x, 0, 0, 0x4b535b);
  world.add(cradle.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))!);
  ship.group.position.set(-1.55, 0.06, 0);
  world.add(ship.group);
  // 단면
  const slice = buildSlice();
  slice.group.position.set(SLICE_X, 0.0, -0.17);
  world.add(slice.group);
  const exp = new LngExperience(kit, { world, ship, slice });
  return { object: g, experience: exp };
}

interface Parts {
  world: THREE.Group;
  ship: ShipModel;
  slice: SliceParts;
}

class LngExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private idx = 0;
  private tags = new THREE.Group();
  private lines: THREE.LineSegments | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private count: HTMLElement | null = null;
  private pulse: THREE.MeshStandardMaterial[] = [];
  private t = 0;
  private leakDot: THREE.Mesh | null = null;

  constructor(
    private kit: HallKit,
    private p: Parts
  ) {}

  private w(x: number, y: number, z: number): THREE.Vector3 {
    return this.p.slice.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = NOW.lng;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    row.append(
      x.panel.button(T.prev, () => this.go(Math.max(0, this.idx - 1))),
      x.panel.button(T.next, () => this.go(Math.min(T.steps.length - 1, this.idx + 1)), true)
    );
    this.count = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(T.simple, 'mk-exp-note');
    this.kit.root.add(this.tags);
    this.go(0, true);
  }

  private clearTags(): void {
    for (const c of [...this.tags.children]) {
      this.tags.remove(c);
      disposeTree(c);
    }
    this.lines = null;
    this.pulse = [];
    this.leakDot = null;
    this.restoreBarriers();
  }

  private restoreBarriers(): void {
    const s = this.p.slice;
    const m1 = s.barrier1.material as THREE.MeshStandardMaterial;
    const m2 = s.barrier2.material as THREE.MeshStandardMaterial;
    m1.color.set(0xc8d2dc);
    m1.metalness = 0.85;
    m2.color.set(0xe58a3a);
    m2.metalness = 0.7;
  }

  private go(i: number, first = false): void {
    const x = this.x;
    if (!x) return;
    this.idx = i;
    const T = NOW.lng;
    const st = T.steps[i]!;
    this.card?.set(`${i + 1}`, st.name, st.text);
    if (this.count) this.count.textContent = T.stepLabel(i + 1, T.steps.length);
    if (!first) sfx('blip', 0.7);
    this.clearTags();
    const sl = this.p.slice;
    const base = sl.group.getWorldPosition(new THREE.Vector3());
    const shipPos = this.p.ship.group.getWorldPosition(new THREE.Vector3());
    if (i === 0) {
      x.focus({ pos: [shipPos.x + 0.2, base.y + 2.2, shipPos.z + 4.3], target: [shipPos.x + 0.9, base.y + 0.5, shipPos.z] }, first ? 1.1 : 0.9);
      x.setOrbitLimits(2.4, 9);
      const t = tag(T.title.replace(' (지금)', ''), 0.2);
      t.position.set(shipPos.x + 0.2, base.y + 0.95, shipPos.z);
      this.tags.add(t);
    } else {
      x.focus({ pos: [base.x + 0.6, base.y + 1.0, base.z + 5.0], target: [base.x + 0.85, base.y + 0.85, base.z + 0.1] }, 0.9);
      x.setOrbitLimits(2.2, 7);
      this.layerTags(i === 2);
    }
  }

  private layerTags(leak: boolean): void {
    const T = NOW.lng;
    const verts: number[] = [];
    const topY = (k: number): number => HH - ((INS[k]! + INS[k + 1]!) / 2) * KT;
    const add = (nm: string, ty: number, px: number, py: number, color?: string): void => {
      const t = tag(nm, 0.13, color);
      const a = this.w(HW + 0.45, ty, 0.5);
      t.position.set(a.x + (t.scale.x / 2) + 0.05, a.y, a.z);
      this.tags.add(t);
      const b = this.w(px, py, 0.47);
      verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    };
    if (!leak) {
      // 바깥 → 안 순서대로 위에서 아래로(선이 서로 엇갈리지 않게)
      const rows: [string, number, number][] = [
        [T.layers[5]!, 0, topY(0)],
        [T.ballast, 1, topY(1)],
        [T.layers[4]!, 3, topY(3)],
        [T.layers[3]!, 4, topY(4)],
        [T.layers[2]!, 5, topY(5)],
        [T.layers[1]!, 6, topY(6)],
        [T.layers[0]!, 7, 0.5]
      ];
      rows.forEach(([nm, , py], i) => add(nm, 1.75 - i * 0.26, 0.35, py));
    } else {
      add(T.leakTags[0]!, 1.45, HW - (INS[6]! + INS[7]!) / 2 - 0.02, 1.0, '#ffb3a8');
      add(T.leakTags[1]!, 0.75, HW - (INS[4]! + INS[5]!) / 2 - 0.02, 0.75, '#b5ffe0');
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: leak ? 0xffffff : COOL, transparent: true, opacity: 0.95 }));
    this.tags.add(this.lines);
    this.pulse = [];
    if (leak) {
      const sl = this.p.slice;
      const m1 = sl.barrier1.material as THREE.MeshStandardMaterial;
      const m2 = sl.barrier2.material as THREE.MeshStandardMaterial;
      m1.color.set(0xff3b2a);
      m2.color.set(0x19c98a);
      m1.metalness = m2.metalness = 0.2;
      this.pulse = [m1, m2];
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
      dot.position.copy(this.w(HW - (INS[6]! + INS[7]!) / 2, 1.0, 0.5));
      this.tags.add(dot);
      this.leakDot = dot;
    }
  }

  update(dt: number): void {
    this.t += dt;
    const k = 0.5 + 0.5 * Math.sin(this.t * 4);
    this.pulse.forEach((m, i) => {
      m.emissive.set(i === 0 ? 0xff2a1a : 0x19c98a);
      m.emissiveIntensity = i === 0 ? 0.2 + 0.7 * k : 0.2 + 0.7 * (1 - k);
    });
    if (this.leakDot) this.leakDot.scale.setScalar(0.8 + 0.5 * k);
  }

  exit(): void {
    this.clearTags();
    for (const m of [this.p.slice.barrier1, this.p.slice.barrier2]) {
      const mm = m.material as THREE.MeshStandardMaterial;
      mm.emissive.set(0x000000);
      mm.emissiveIntensity = 0;
    }
    this.tags.removeFromParent();
    this.x = null;
  }
}
