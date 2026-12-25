// 둘째·넷째 구역 작업자(b/·d/)가 함께 쓰는 작은 도우미 — 받침 좌표(오른쪽 lx · 높이 y · 앞(보는 쪽) lz) ↔ 세상 좌표, 정적 메시 굳히기, 바퀴.
// 정적 메시는 받침 자리·방향(yaw)을 가진 묶음에 지어 두었다가 bake 로 세상 좌표를 굳혀 c.statics 로 옮긴다(주인이 한 번에 합친다).

import * as THREE from 'three';
import { type Ctx, type TagBag } from '../common';
import type { Slot } from '../zone';

export interface Frame {
  X: number;
  Z: number;
  yaw: number;
  fx: number;
  fz: number;
  /** 움직이는 것을 붙이는 묶음(kit.root 아래, 받침 가운데에 놓이고 yaw 만큼 돌아 있다) */
  root: THREE.Group;
  /** 받침 좌표(오른쪽, 높이, 앞) → 세상 좌표 */
  W(lx: number, y: number, lz: number): [number, number, number];
  /** 정적 이름표를 받침 좌표로 모은다 */
  tag(tags: TagBag, text: string, lx: number, y: number, lz: number, color: number, pitch?: number): void;
}

export function frameOf(c: Ctx, s: Slot): Frame {
  const [X, Z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const root = new THREE.Group();
  root.position.set(X, 0, Z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [X + lx * fz + lz * fx, y, Z - lx * fx + lz * fz];
  return {
    X,
    Z,
    yaw: s.yaw,
    fx,
    fz,
    root,
    W,
    tag(tags, text, lx, y, lz, color, pitch) {
      tags.add(text, W(lx, y, lz), { yaw: s.yaw, color, pitch });
    }
  };
}

/** 정적 묶음 st(f.root 아래에 지은 것)의 메시를 세상 좌표로 굳혀 c.statics 로 옮긴다 */
export function bake(c: Ctx, f: Frame, st: THREE.Object3D): void {
  f.root.updateMatrixWorld(true);
  const list: THREE.Mesh[] = [];
  st.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  for (const m of list) {
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    c.statics.add(m);
  }
  st.removeFromParent();
}

/** 바퀴 한 개(굴대가 x 축: yz 면에 놓인 원판). 살 여섯, 쇠 테는 선택 */
export function wheelDisc(c: Ctx, R: number, tyre: boolean, solidMat?: THREE.Material): THREE.Group {
  const M = c.M;
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.88, R * 0.11, 6, 22), solidMat ?? M.wood);
  rim.rotation.y = Math.PI / 2;
  g.add(rim);
  for (let k = 0; k < 3; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(R * 0.1, R * 1.75, R * 0.09), M.woodLight);
    sp.rotation.x = (k * Math.PI) / 3;
    g.add(sp);
  }
  if (tyre) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(R * 0.995, R * 0.04, 6, 26), M.iron);
    t.rotation.y = Math.PI / 2;
    g.add(t);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 0.3, 10), M.woodDark);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  return g;
}

/** 두 점 사이 가는 막대(굳힌 뒤 정적 묶음에 넣을 용도) */
export function bar(mat: THREE.Material, a: [number, number, number], b: [number, number, number], r: number): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 6), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

export const rad = (d: number): number => (d * Math.PI) / 180;

/** 체험 시점: 받침 앞(통로 쪽)에서 내려다보되, 오른쪽 조작 창을 피해 모형이 화면 왼쪽 가운데에 오게 겨눔을 오른쪽으로 옮긴다(좁은 화면은 그대로) */
export function viewOf(s: Slot, top: number, dist: number, h: number, side = 0.6, lift = 0.25): { pos: [number, number, number]; target: [number, number, number] } {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const k = window.innerWidth / Math.max(1, window.innerHeight) > 1.1 ? side : 0;
  const tx = s.pos[0] + fz * k;
  const tz = s.pos[1] - fx * k;
  return { pos: [tx + fx * dist, top + h, tz + fz * dist], target: [tx, top + lift, tz] };
}
