// 우주의 관 공용 조각 — 지구본(코드로 그린 대륙 윤곽), 점 무리(길 점선·내뿜는 가스), 불꽃, 로켓 단 꼴, 비치는 껍데기 재질.
// 점 무리 하나 = 그리기 호출 하나(InstancedMesh).

import * as THREE from 'three';
import { LiteEarth } from '../../../../chung/halls/build/jubail/globe';
import { type Ctx } from './common';
import { COL, box, coneY, cylY, paint } from './mech';

/** 지구본. 원점 = 지구 가운데, +y = 북극. 동쪽으로 도는 것(자전)은 rotation.y 가 커지는 쪽 */
export function globe(c: Ctx, r: number, seg = 56): THREE.Group {
  const g = new LiteEarth(r, seg, false).group;
  const ball0 = g.children[0] as THREE.Mesh;
  const own = ball0.material as THREE.MeshStandardMaterial;
  // 관 안의 지구본은 모두 같은 그림 — 재질과 그림을 하나로 나눠 쓴다(지구본마다 2048×1024 그림을 따로 올리지 않게)
  const m = c.P.get('space:globe', () => {
    own.emissive.set(0xffffff);
    own.emissiveMap = own.map;
    own.emissiveIntensity = c.bright ? 0.25 : 0.5;
    return own;
  });
  if (m !== own) {
    own.map?.dispose();
    own.dispose();
    ball0.material = m;
  }
  return g;
}

/** 북극 위에서 내려다본 지구(북극이 보는 사람 쪽 +z). spin 을 돌리면 시계 반대 방향으로 자전한다 */
export function northGlobe(c: Ctx, r: number, seg = 64): { root: THREE.Group; spin: THREE.Group } {
  const spin = globe(c, r, seg);
  const root = new THREE.Group();
  root.rotation.x = Math.PI / 2;
  root.add(spin);
  return { root, spin };
}

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const TMP = new THREE.Matrix4();
const TC = new THREE.Color();

/** 작은 공 무리. put(i, x, y, z, 크기배수, 색?) 로 놓고 show(n) 으로 앞의 n 개만 그린다 */
export class Dots {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, readonly n: number, r: number, color: number, opacity = 1) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), m, n);
    this.mesh.frustumCulled = false;
    TC.setHex(color);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, TC);
    }
    this.mesh.count = 0;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  put(i: number, x: number, y: number, z: number, s = 1, color?: number): void {
    TMP.makeScale(s, s, s).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, TMP);
    if (color !== undefined) this.mesh.setColorAt(i, TC.setHex(color));
  }
  show(n: number): void {
    this.mesh.count = Math.min(n, this.n);
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** 불꽃(축 = y, 원점에서 아래로 길이 1). scale 로 길이·굵기를 바꾼다 */
export function flame(c: Ctx, parent: THREE.Object3D, r: number, len: number): THREE.Mesh {
  const g = new THREE.LatheGeometry([[0.0, 0], [r, 0], [r * 1.15, -0.22 * len], [r * 0.75, -0.6 * len], [0.0, -len]].map(([a, b]) => new THREE.Vector2(a, b)), 20);
  const m = c.P.get('space:flame', () => new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false }));
  const mesh = new THREE.Mesh(g, m);
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

/** 비치는 껍데기(탱크 안의 연료가 보이게) */
export const clear = (c: Ctx): THREE.Material =>
  c.P.get('space:clear', () => new THREE.MeshStandardMaterial({ color: 0xdfe6f2, transparent: true, opacity: 0.3, roughness: 0.3, metalness: 0.1, depthWrite: false }));

/** 엔진 종 하나(축 y, 위 끝이 원점, 아래로 넓어짐) */
export const bell = (r: number, h: number, x = 0, z = 0): THREE.BufferGeometry => coneY(r * 0.42, r, h, x, -h / 2, z, 20);

/** 로켓 단 하나(축 y, 아래 끝이 원점): 몸통 + 띠 + 아래의 엔진 종 n 개(원점 아래로 나온다) */
export function stageG(r: number, h: number, engines: number, color: number, band: number): THREE.BufferGeometry[] {
  const out = [paint(cylY(r, h, 0, h / 2, 0, 36), color), paint(cylY(r * 1.012, Math.min(0.05, h * 0.12), 0, h * 0.86, 0, 36), band), paint(cylY(r * 1.012, 0.012, 0, 0.012, 0, 36), COL.dark)];
  const er = engines > 1 ? r * 0.36 : r * 0.5;
  for (let i = 0; i < engines; i++) {
    const a = (i / engines) * Math.PI * 2 + Math.PI / 4;
    const d = engines > 1 ? r * 0.52 : 0;
    out.push(paint(bell(er, er * 1.5, Math.cos(a) * d, Math.sin(a) * d), COL.dark));
  }
  return out;
}

/** 위성(몸통 + 태양 전지판 둘). 전지판은 ±x 로 뻗는다 */
export function satG(s: number): THREE.BufferGeometry[] {
  return [
    paint(box(s, s * 1.2, s), COL.gold),
    paint(box(s * 0.4, s * 0.08, s * 0.08, s * 0.7), COL.steel),
    paint(box(s * 0.4, s * 0.08, s * 0.08, -s * 0.7), COL.steel),
    paint(box(s * 1.7, s * 0.9, s * 0.05, s * 1.7), COL.navy),
    paint(box(s * 1.7, s * 0.9, s * 0.05, -s * 1.7), COL.navy)
  ];
}
