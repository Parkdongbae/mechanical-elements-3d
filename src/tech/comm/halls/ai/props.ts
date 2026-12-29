// 인공지능 관 공용 조각 — 점 무리, 상자 무리, 막대 무리, 고리 무리, 컵과 접시 무리(Ware), 길.
// 무리는 InstancedMesh(무리 하나 = 그리기 호출 하나). 관을 나갈 때 index.ts 가 한꺼번에 버린다.

import * as THREE from 'three';
import type { Ctx } from './common';
import type { Kind, WH } from './logic';
import { COL, box, coneY, cylY, join, paint, type V3 } from './mech';

const TMP = new THREE.Matrix4();
const TC = new THREE.Color();
const TQ = new THREE.Quaternion();
const TA = new THREE.Vector3();
const TB = new THREE.Vector3();
const TS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Herd {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, readonly n: number, geo: THREE.BufferGeometry, mat: THREE.Material, color = 0xffffff) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    TC.setHex(color);
    TMP.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, TMP);
      this.mesh.setColorAt(i, TC);
    }
    parent.add(this.mesh);
  }
  /** i 번째를 놓는다. 크기가 0 이면 숨는다 */
  at(i: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, color?: number): void {
    TMP.makeScale(sx, sy, sz).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, TMP);
    if (color !== undefined) this.mesh.setColorAt(i, TC.setHex(color));
  }
  hide(i: number): void {
    this.at(i, 0, 0, 0, 0, 0, 0);
  }
  /** 바꾼 것을 그림에 알린다(놓기를 마친 뒤 한 번) */
  flush(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

const plain = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffffff });
const lit = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 });

/** 작은 공 무리 */
export class Dots extends Herd {
  constructor(parent: THREE.Object3D, n: number, r: number, color: number, basic = true, seg = 14) {
    super(parent, n, new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), basic ? plain() : lit(), color);
  }
  put(i: number, x: number, y: number, z: number, s = 1, color?: number): void {
    this.at(i, s, s, s, x, y, z, color);
  }
}

/** 상자 무리(바닥 가운데가 원점인 1×1×1 상자를 늘여 쓴다) */
export class Boxes extends Herd {
  constructor(parent: THREE.Object3D, n: number, color: number, basic = false) {
    super(parent, n, box(1, 1, 1, 0, 0.5, 0), basic ? plain() : lit(), color);
  }
  put(i: number, x: number, y: number, z: number, w: number, h: number, d: number, color?: number): void {
    const on = h > 1e-4;
    this.at(i, on ? w : 0, on ? h : 0, on ? d : 0, x, y, z, color);
  }
}

/** 두 점을 잇는 막대 무리(굵기는 저마다) */
export class Rods extends Herd {
  constructor(parent: THREE.Object3D, n: number, color: number) {
    super(parent, n, new THREE.CylinderGeometry(1, 1, 1, 8), plain(), color);
  }
  put(i: number, a: V3, b: V3, r: number, color?: number): void {
    TA.set(...a);
    TB.set(...b).sub(TA);
    const len = TB.length();
    TQ.setFromUnitVectors(UP, TB.clone().normalize());
    TA.addScaledVector(TB, 0.5);
    this.mesh.setMatrixAt(i, TMP.compose(TA, TQ, TS.set(r, len, r)));
    if (color !== undefined) this.mesh.setColorAt(i, TC.setHex(color));
  }
}

/** 바닥에 눕힌 고리 무리(맞음·틀림·고른 것 표시) */
export class Rings extends Herd {
  constructor(parent: THREE.Object3D, n: number) {
    super(parent, n, new THREE.TorusGeometry(1, 0.13, 8, 32).rotateX(Math.PI / 2), plain());
  }
  put(i: number, x: number, y: number, z: number, r: number, color: number): void {
    this.at(i, r, r, r, x, y, z, color);
  }
}
export const RING = { good: 0x35b85a, bad: 0xf04a30, pick: 0xf2c230 };

/** 1 cm 를 몇 m 로 그리나 */
export const CM = 0.012;

/** 너비 1 · 높이 1 인 컵(손잡이 달림)과 접시 */
function cupG(): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(0.24, 0.055, 8, 18, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).translate(0.46, 0.52, 0);
  return join([paint(coneY(0.5, 0.42, 1, 0, 0.5, 0, 32), COL.cup), paint(cylY(0.43, 0.012, 0, 1.0, 0, 32), 0x1d4f70), paint(cylY(0.505, 0.05, 0, 0.955, 0, 32), 0x9fd2ee), paint(ring, COL.cup)]);
}
function plateG(): THREE.BufferGeometry {
  return join([paint(coneY(0.5, 0.27, 0.8, 0, 0.6, 0, 40), COL.plate), paint(cylY(0.27, 0.2, 0, 0.1, 0, 32), 0xb06a34), paint(cylY(0.41, 0.02, 0, 1.0, 0, 40), 0xf8d8b4)]);
}

/** 컵과 접시 무리(무리마다 그리기 호출 하나). 크기는 너비·높이(cm)에서 셈한다 */
export class Ware {
  private cups: Herd;
  private plates: Herd;
  constructor(c: Ctx, parent: THREE.Object3D, private n: number) {
    this.cups = new Herd(parent, n, cupG(), c.M.vc);
    this.plates = new Herd(parent, n, plateG(), c.M.vc);
  }
  /** s = 보이는 크기(0 이면 숨음), dim = 흐린 색 */
  put(i: number, kind: Kind, at: WH, x: number, y: number, z: number, s = 1, dim = false): void {
    const w = at[0] * CM * s;
    const h = at[1] * CM * s;
    const [on, off] = kind === 'cup' ? [this.cups, this.plates] : [this.plates, this.cups];
    on.at(i, w, h, w, x, y, z, dim ? 0x9a9aa4 : 0xffffff);
    off.hide(i);
  }
  hide(i: number): void {
    this.cups.hide(i);
    this.plates.hide(i);
  }
  flush(): void {
    this.cups.flush();
    this.plates.flush();
  }
  get count(): number {
    return this.n;
  }
}

/** 꺾인 길 위의 자리(길이로 잰 비율 k = 0~1) */
export class Path {
  private at: number[] = [0];
  readonly len: number;
  constructor(readonly pts: readonly V3[]) {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1]!, pts[i]!];
      this.at.push(this.at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    this.len = this.at[this.at.length - 1]!;
  }
  get(k: number): V3 {
    const d = Math.min(1, Math.max(0, k)) * this.len;
    let i = 1;
    while (i < this.pts.length - 1 && d > this.at[i]!) i++;
    const [a, b] = [this.pts[i - 1]!, this.pts[i]!];
    const q = (d - this.at[i - 1]!) / (this.at[i]! - this.at[i - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  }
}

/** 네발짐승 꼴(머리가 +x 를 본다). 바닥 y = 0, 어깨 높이 약 0.2. dog = 썰매개(얼굴이 희고 꼬리가 말리고 가슴줄을 맴) */
export function animalG(dog: boolean): THREE.BufferGeometry[] {
  const body = dog ? 0x3d434d : 0x8b8f96;
  const belly = dog ? 0xf4f4f2 : 0xc3c4c6;
  const out = [
    paint(box(0.26, 0.11, 0.1, 0, 0.17, 0), body),
    paint(box(0.24, 0.035, 0.085, 0, 0.105, 0), belly),
    paint(box(0.08, 0.1, 0.08, 0.14, 0.235, 0).rotateZ(0), body),
    paint(box(0.1, 0.085, 0.09, 0.19, 0.285, 0), body),
    paint(box(0.075, 0.045, 0.05, 0.265, 0.268, 0), dog ? belly : 0x75797f),
    paint(box(0.018, 0.02, 0.028, 0.306, 0.278, 0), COL.black),
    ...[-1, 1].flatMap((s) => [
      paint(coneY(0.002, 0.022, dog ? 0.05 : 0.06, 0.165, 0.35, s * 0.03, 6), body),
      paint(box(0.012, 0.016, 0.01, 0.235, 0.3, s * 0.042), dog ? 0x4a90d0 : 0xe0a030),
      ...[-0.095, 0.095].map((x) => paint(box(0.036, 0.12, 0.034, x, 0.06, s * 0.032), dog ? belly : 0x6f737a))
    ])
  ];
  if (dog) {
    // 말린 꼬리 · 흰 얼굴 · 붉은 가슴줄
    out.push(paint(new THREE.TorusGeometry(0.05, 0.02, 8, 16, Math.PI * 1.5).translate(-0.14, 0.27, 0), body));
    out.push(paint(box(0.03, 0.09, 0.075, 0.232, 0.28, 0).scale(1, 0.9, 1), belly));
    out.push(paint(box(0.03, 0.155, 0.115, 0.07, 0.165, 0), COL.red), paint(box(0.2, 0.014, 0.106, 0, 0.215, 0), COL.red));
  } else {
    // 아래로 늘어진 굵은 꼬리
    out.push(paint(box(0.13, 0.05, 0.05, 0, 0, 0).rotateZ(0.95).translate(-0.165, 0.13, 0), 0x75797f), paint(box(0.03, 0.05, 0.045, -0.2, 0.075, 0), COL.black));
  }
  return out;
}
