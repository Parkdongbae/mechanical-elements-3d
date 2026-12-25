// 둘째·넷째 구역(b/·d/) 작업자 공용 도우미 — 기하 합치기, 시점, 고르기 단추 data-k, 개발용 상태 창구, 인스턴스 화살표.
// common.ts 는 주인 몫이라 고치지 않고, b/·d/ 에서만 쓰는 것을 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Slot } from '../zone';

/** 색인이 있든 없든 하나로 합친다(자리·법선·그림 좌표만 남긴다). 합친 뒤 원래 기하는 버린다 */
export function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    g.dispose();
    return n;
  });
  const out = mergeGeometries(flat, false);
  for (const g of flat) g.dispose();
  return out ?? new THREE.BufferGeometry();
}

/** 상자 기하를 가운데 (x,y,z)에 놓아 돌려준다 */
export function boxG(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/** 두 점을 잇는 둥근 막대 기하 */
export function rodG(a: [number, number, number], b: [number, number, number], r: number, seg = 6): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  g.applyQuaternion(q);
  const m = va.add(vb).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 전시대 앞(통로 쪽) 시점: dist 만큼 앞, 받침 윗면에서 h 위, 바라보는 곳은 받침 윗면에서 ty 위. side 는 모형의 왼(−)·오른(+)쪽 */
export function viewOf(s: Slot, top: number, dist: number, h: number, ty: number, side = 0, tside = side): { pos: [number, number, number]; target: [number, number, number] } {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return { pos: [x + side * fz + fx * dist, top + h, z - side * fx + fz * dist], target: [x + tside * fz, top + ty, z - tside * fx] };
}

/** 받침 위 모형 좌표(lx 오른쪽, y 위, lz 통로 쪽) → 방 좌표 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => [number, number, number] {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
}

/** 고르기 단추 묶음(.mk-exp-seg)의 단추마다 data-k = 머리글자 + 번호 를 단다 */
export function tagSeg(seg: Element | null, prefix: string): void {
  seg?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.dataset.k = `${prefix}${b.dataset.i}`));
}

/** 개발 모드에서만: 검증 스크립트가 읽는 상태 창구(window.__steelBD[id]) */
export function exposeState(id: string, get: () => unknown): () => void {
  if (!import.meta.env.DEV) return () => {};
  const w = window as unknown as { __steelBD?: Record<string, () => unknown> };
  w.__steelBD ??= {};
  w.__steelBD[id] = get;
  return () => {
    if (w.__steelBD && w.__steelBD[id] === get) delete w.__steelBD[id];
  };
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * 인스턴스 막대 묶음: 같은 꼴(단위 원기둥)의 막대 n 개를 그리기 호출 1 로. setRod(i, a, b, color) 로 놓고, hide(i) 로 숨긴다.
 */
export class Rods {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private col = new THREE.Color();
  constructor(n: number, r: number, mat: THREE.Material, seg = 8) {
    const g = new THREE.CylinderGeometry(r, r, 1, seg);
    this.mesh = new THREE.InstancedMesh(g, mat, n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.hide(i);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  }
  setRod(i: number, a: THREE.Vector3, b: THREE.Vector3, color?: number): void {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-6) return this.hide(i);
    this.q.setFromUnitVectors(UP, d.divideScalar(len));
    this.m.compose(a.clone().add(b).multiplyScalar(0.5), this.q, new THREE.Vector3(1, len, 1));
    this.mesh.setMatrixAt(i, this.m);
    if (color !== undefined) this.mesh.setColorAt(i, this.col.setHex(color));
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  hide(i: number): void {
    this.m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * 인스턴스 화살표 묶음(몸통 + 머리, 그리기 호출 2). set(i, from, to, color) — 머리가 to 쪽.
 */
export class Arrows {
  readonly group = new THREE.Group();
  private shaft: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private col = new THREE.Color();
  constructor(
    private n: number,
    mat: THREE.Material,
    private r = 0.012
  ) {
    this.shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), mat, n);
    this.head = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 12), mat, n);
    for (const im of [this.shaft, this.head]) {
      im.frustumCulled = false;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      this.group.add(im);
    }
    this.clear();
  }
  set(i: number, from: THREE.Vector3, to: THREE.Vector3, color: number, r = this.r): void {
    const d = to.clone().sub(from);
    const len = d.length();
    if (len < 1e-5) return this.hideOne(i);
    d.divideScalar(len);
    const headL = Math.min(r * 4.2, len * 0.55);
    this.q.setFromUnitVectors(UP, d);
    this.m.compose(from.clone().addScaledVector(d, (len - headL) / 2), this.q, new THREE.Vector3(r, Math.max(1e-4, len - headL), r));
    this.shaft.setMatrixAt(i, this.m);
    this.m.compose(from.clone().addScaledVector(d, len - headL / 2), this.q, new THREE.Vector3(r * 2.6, headL, r * 2.6));
    this.head.setMatrixAt(i, this.m);
    this.col.setHex(color);
    this.shaft.setColorAt(i, this.col);
    this.head.setColorAt(i, this.col);
    this.touch();
  }
  hideOne(i: number): void {
    this.m.makeScale(0, 0, 0);
    this.shaft.setMatrixAt(i, this.m);
    this.head.setMatrixAt(i, this.m);
    this.touch();
  }
  clear(): void {
    for (let i = 0; i < this.n; i++) this.hideOne(i);
  }
  private touch(): void {
    for (const im of [this.shaft, this.head]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
}
