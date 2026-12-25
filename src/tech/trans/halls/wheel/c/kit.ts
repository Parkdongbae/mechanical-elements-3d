// C 구역(돛배) 전시대 공통 도우미(작업자 c/) — 자리 틀(Frame)·배 몸통 만들기·납작한 화살표·따라다니는 이름표(Pin).
// 전시대마다 자기 자리(slot)의 앞쪽(+z)이 보는 사람 쪽인 지역 좌표로 짓고, 정적인 것은 frame.stat 에 모아 마지막에 c.statics 로 굳힌다.

import * as THREE from 'three';
import { type Ctx, type TagBag, tag } from '../common';
import type { Slot } from '../zone';

/** 지역 좌표(x 오른쪽 · z 보는 사람 쪽) 틀. root = 움직이는 것, stat = 정적인 것(bake 로 c.statics 에) */
export class Frame {
  readonly root = new THREE.Group();
  readonly stat = new THREE.Group();
  private cs: number;
  private sn: number;
  constructor(
    private c: Ctx,
    readonly s: Slot,
    readonly top: number
  ) {
    this.cs = Math.cos(s.yaw);
    this.sn = Math.sin(s.yaw);
    for (const g of [this.root, this.stat]) {
      g.position.set(s.pos[0], 0, s.pos[1]);
      g.rotation.y = s.yaw;
    }
    c.kit.root.add(this.root);
  }
  /** 지역 → 세계 좌표 */
  W(lx: number, y: number, lz: number): [number, number, number] {
    return [this.s.pos[0] + lx * this.cs + lz * this.sn, y, this.s.pos[1] - lx * this.sn + lz * this.cs];
  }
  /** 정적 묶음을 세계 좌표로 굳혀 c.statics 에 넣는다 */
  bake(): void {
    this.stat.updateMatrixWorld(true);
    const list: THREE.Mesh[] = [];
    this.stat.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
    });
    for (const m of list) {
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      this.c.statics.add(new THREE.Mesh(g, m.material));
    }
    this.stat.clear();
  }
  /** 받침 앞면에 제목 + 기둥 이름표 */
  plaque(tags: TagBag, title: string, part: string | undefined, front: number, color: number): void {
    tags.add(title, this.W(0, 0.54, front), { yaw: this.s.yaw, color });
    if (part) tags.add(part, this.W(0, 0.33, front), { yaw: this.s.yaw, color });
  }
}

/** 따라다니는 이름표: anchor(움직이는 부품 안의 점)를 따라가되 늘 보는 사람 쪽을 본다. frame.root 에 붙는다 */
export class Pin {
  readonly mesh: THREE.Mesh;
  private v = new THREE.Vector3();
  constructor(
    private frame: Frame,
    text: string,
    private anchor: THREE.Object3D,
    color: number,
    h = 0.075,
    private dy = 0,
    private dx = 0
  ) {
    this.mesh = tag(text, h, color);
    this.mesh.renderOrder = 9;
    (this.mesh.material as THREE.MeshBasicMaterial).depthTest = false; // 부품에 가려지지 않게
    frame.root.add(this.mesh);
  }
  update(): void {
    this.anchor.getWorldPosition(this.v);
    this.frame.root.worldToLocal(this.v);
    this.mesh.position.set(this.v.x + this.dx, this.v.y + this.dy, this.v.z + 0.02);
  }
  set visible(v: boolean) {
    this.mesh.visible = v;
  }
}

/** 양면 재질(배 몸통용) */
export function woodDS(c: Ctx, name: string, color: number): THREE.MeshStandardMaterial {
  return c.P.get(name, () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, side: THREE.DoubleSide }));
}

export interface HullOpt {
  /** 길이(뱃머리 −z → 배꼬리 +z) · 너비 · 깊이 */
  L: number;
  B: number;
  D: number;
  /** 바닥 너비 비율(0.2 둥근 ~ 0.7 납작) */
  flat?: number;
  /** 뱃머리 쪽 뱃전이 올라가는 높이 */
  rise?: number;
  /** 바닥이 앞뒤로 들리는 높이 */
  lift?: number;
  /** 윗면 덮개(갑판) */
  deck?: boolean;
}

/** 뱃머리 −z 쪽이 뾰족한 배 몸통(양면 재질로 쓴다). 바닥 y = 0 */
export function hullGeo(o: HullOpt): THREE.BufferGeometry {
  const N = 16;
  const flat = o.flat ?? 0.4;
  const rise = o.rise ?? 0;
  const lift = o.lift ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];
  const sec: [number, number][][] = [];
  for (let i = 0; i <= N; i++) {
    const s = (2 * i) / N - 1;
    const as = Math.abs(s);
    const f = s < 0 ? Math.pow(Math.max(0, 1 - as * as), 0.6) : Math.pow(Math.max(0, 1 - as * as * as), 0.5);
    const hb = Math.max(0.004, (o.B / 2) * f);
    const top = o.D + (s < 0 ? rise * Math.pow(as, 2.2) : rise * 0.35 * Math.pow(as, 2.2));
    const yb = lift * s * s;
    const ym = yb + (top - yb) * 0.4;
    sec.push([
      [-hb, top],
      [-hb * 0.97, ym],
      [-hb * flat, yb],
      [hb * flat, yb],
      [hb * 0.97, ym],
      [hb, top]
    ]);
  }
  const zAt = (i: number): number => -o.L / 2 + (o.L * i) / N;
  const base: number[][] = [];
  for (let i = 0; i <= N; i++) {
    base.push([]);
    for (const [x, y] of sec[i]!) {
      base[i]!.push(pos.length / 3);
      pos.push(x, y, zAt(i));
    }
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 5; k++) {
      const a = base[i]![k]!;
      const b = base[i]![k + 1]!;
      const c2 = base[i + 1]![k]!;
      const d = base[i + 1]![k + 1]!;
      idx.push(a, b, c2, b, d, c2);
    }
  }
  if (o.deck) {
    const dk: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const l = sec[i]![0]!;
      const r = sec[i]![5]!;
      dk.push([pos.length / 3, pos.length / 3 + 1]);
      pos.push(l[0], l[1], zAt(i), r[0], r[1], zAt(i));
    }
    for (let i = 0; i < N; i++) {
      const [a, b] = dk[i]!;
      const [c2, d] = dk[i + 1]!;
      idx.push(a!, c2!, b!, b!, c2!, d!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 납작한(눕힌) 화살표: x 방향으로 len. 길이를 바꿀 때만 set 을 부른다 */
export class Arrow {
  readonly mesh: THREE.Mesh;
  private last = -1;
  constructor(
    color: number,
    private w = 0.03,
    flat = true
  ) {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.renderOrder = 7;
    if (flat) this.mesh.rotation.x = -Math.PI / 2;
    this.set(0.2);
  }
  set(len: number): void {
    if (Math.abs(len - this.last) < 0.004) return;
    this.last = len;
    const hl = Math.min(len * 0.5, this.w * 2.4);
    const sh = Math.max(0.001, len - hl);
    const hw = this.w / 2;
    const s = new THREE.Shape();
    s.moveTo(0, -hw);
    s.lineTo(sh, -hw);
    s.lineTo(sh, -hw * 2.6);
    s.lineTo(len, 0);
    s.lineTo(sh, hw * 2.6);
    s.lineTo(sh, hw);
    s.lineTo(0, hw);
    s.closePath();
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.ShapeGeometry(s);
    this.mesh.visible = len > 0.01;
  }
}

/** 천 돛(위 가장자리가 원점, 아래로 늘어짐, 너비 z, 높이 y, 바람에 볼록한 만큼 x 로 부풀림) */
export function sailGeo(w: number, h: number, bulge: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w;
    const v = p.getY(i) / h + 0.5; // 0 아래 ~ 1 위
    p.setXYZ(i, bulge * (1 - 4 * u * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)), -(1 - v) * h, p.getX(i));
  }
  g.computeVertexNormals();
  return g;
}

/** 납작한 상자 메시(지도·바닥 면) */
export function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

/** 검증 훅에서 쓰는 배속 */
export const wrap = (v: number, lo: number, hi: number): number => ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo)) + lo;
