// 둘째 구역(b/) 전시대 셋이 함께 쓰는 작은 도우미 — 정적 묶음 만들기, 이름표 놓기, 움직이는 네모 판 묶음, 사진 기둥.

import * as THREE from 'three';
import { type Ctx, type Frame, type TagBag, B_COLOR, box, stationPhotos, photoWall, world } from '../common';
import type { Slot } from '../zone';

/** 받침 윗면 가운데에 놓인 정적 묶음(모형 좌표). c.statics 에 붙여 두면 관이 끝에서 재질별로 합친다 */
export function staticGroup(c: Ctx, f: Frame): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(f.g.position);
  g.rotation.y = f.g.rotation.y;
  c.statics.add(g);
  return g;
}

/** 모형 좌표 p 에 부품 이름표(구역 이름표 한 판에 들어감) */
export function labelAt(tags: TagBag, f: Frame, text: string, p: [number, number, number]): void {
  tags.add(text, world(f, p), { yaw: f.g.rotation.y, color: B_COLOR });
}

/** 같은 꼴 네모 여럿을 한 메시로 그리는 판(위치·글자 칸을 매 프레임 바꿀 수 있다). 평면 위(+y)를 본다 */
export class QuadSet {
  readonly mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private uv: THREE.BufferAttribute;
  constructor(readonly n: number, mat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 12), 3);
    this.uv = new THREE.BufferAttribute(new Float32Array(n * 8), 2);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.uv.setUsage(THREE.DynamicDrawUsage);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    geo.setAttribute('position', this.pos);
    geo.setAttribute('uv', this.uv);
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.hide(i);
  }
  /** i 번 네모를 가운데 (x, y, z), 반 크기 h 로 놓는다(앞은 +z 쪽) */
  set(i: number, x: number, y: number, z: number, h: number): void {
    const o = i * 4;
    this.pos.setXYZ(o, x - h, y, z + h);
    this.pos.setXYZ(o + 1, x + h, y, z + h);
    this.pos.setXYZ(o + 2, x + h, y, z - h);
    this.pos.setXYZ(o + 3, x - h, y, z - h);
    this.pos.needsUpdate = true;
  }
  hide(i: number): void {
    this.set(i, 0, -9, 0, 0.0001);
  }
  /** 글자 칸(왼쪽 아래 u0,v0 ~ 오른쪽 위 u1,v1) */
  cell(i: number, u0: number, v0: number, u1: number, v1: number): void {
    const o = i * 4;
    this.uv.setXY(o, u0, v0);
    this.uv.setXY(o + 1, u1, v0);
    this.uv.setXY(o + 2, u1, v1);
    this.uv.setXY(o + 3, u0, v1);
    this.uv.needsUpdate = true;
  }
}

/** 받침 옆에 사진 한 장(기둥 위 액자). 사진이 없으면 아무것도 하지 않는다. localX = 모형 좌표 x(받침 반 너비 1.3 밖) */
export function sidePhoto(c: Ctx, f: Frame, s: Slot, sg: THREE.Group, localX: number, width: number): void {
  const p = stationPhotos(s.id)[0];
  if (!p) return;
  const aspect = p.w && p.h ? p.w / p.h : 4 / 3;
  const H = width / aspect;
  const cy = 0.72; // 받침 윗면 기준 높이(눈높이쯤)
  const pos = world(f, [localX, cy, -0.12]);
  if (!photoWall(c, p, pos, s.yaw, width)) return;
  const bottom = cy - H / 2 - 0.05;
  sg.add(box(c.M.frame, [0.05, f.top + bottom, 0.05], [localX, (bottom - f.top) / 2, -0.16]));
  sg.add(box(c.M.plinth, [0.3, 0.04, 0.3], [localX, -f.top + 0.02, -0.16]));
  const w = world(f, [localX, 0, -0.16]);
  c.kit.collider.addCircle(w[0], w[2], 0.2);
}
