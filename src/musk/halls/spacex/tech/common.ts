// 스페이스X 관 주인 구역(정원·기술실) 공통 도우미: 재질 모으기, 인스턴스 풀기, 합치기용 정적 묶음, 조명, 받침.
// 그리기 호출을 아끼려고 움직이지 않는 것은 모두 `S.statics` 에 넣고 build 끝에 한 번 합친다(mergeStatic).

import * as THREE from 'three';
import type { HallKit } from '../../../kit/hallkit';
import { darkMetal, emissive } from '../../../kit/mats';
import { lightCone } from '../../../kit/fx';
import { LAYER_NO_REFLECT } from '../../../kit/env';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** 같은 이름의 재질을 하나로 모은다(rockets.ts 의 'rk:…' 등) */
export class Palette {
  private map = new Map<string, THREE.Material>();
  get<T extends THREE.Material>(name: string, make: () => T): T {
    let m = this.map.get(name);
    if (!m) {
      m = make();
      m.name = name;
      this.map.set(name, m);
    }
    return m as T;
  }
  /** root 아래 메시의 재질을 이름이 같은 첫 재질로 바꾼다. rename 으로 이름을 먼저 바꿀 수 있다(작은 모형에서 재질 줄이기) */
  canon(root: THREE.Object3D, rename: Record<string, string> = {}): void {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      const mat = m.material as THREE.Material;
      if (!mat.name) return;
      const name = rename[mat.name] ?? mat.name;
      const hit = this.map.get(name);
      if (hit) m.material = hit;
      else if (name === mat.name) this.map.set(name, mat);
      else {
        // 바꿀 이름의 재질이 아직 없으면 지금 것을 그 이름으로 쓴다
        mat.name = name;
        this.map.set(name, mat);
      }
    });
  }
}

/** InstancedMesh 를 보통 메시 여러 개로 푼다(합치기 전에) */
export function bakeInstances(root: THREE.Object3D): void {
  const list: THREE.InstancedMesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh) list.push(o as THREE.InstancedMesh);
  });
  const m = new THREE.Matrix4();
  for (const im of list) {
    const parent = im.parent;
    if (!parent) continue;
    im.updateMatrix();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      const mesh = new THREE.Mesh(im.geometry, im.material as THREE.Material);
      mesh.applyMatrix4(new THREE.Matrix4().multiplyMatrices(im.matrix, m));
      mesh.castShadow = im.castShadow;
      parent.add(mesh);
    }
    parent.remove(im);
  }
}

/** 공용 재질 묶음 */
export function sharedMats(P: Palette) {
  return {
    plinth: P.get('sx:plinth', () => darkMetal({ color: 0x1b1f27, rough: 0.3 })),
    plinthTop: P.get('sx:plinthTop', () => new THREE.MeshPhysicalMaterial({ color: 0x0d1015, metalness: 0.4, roughness: 0.14, clearcoat: 1 })),
    glow: P.get('sx:glow', () => emissive(0x5b8cff, 3.5)),
    glowWhite: P.get('sx:glowWhite', () => emissive(0xeaf1ff, 3)),
    frame: P.get('sx:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    can: P.get('sx:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    lens: P.get('sx:lens', () => emissive(0xfff1de, 6))
  };
}
export type Shared = ReturnType<typeof sharedMats>;

/** 우리 구역이 함께 쓰는 상태 */
export interface Ctx {
  kit: HallKit;
  P: Palette;
  M: Shared;
  /** build 끝에 합칠 정적 묶음 */
  statics: THREE.Group;
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'sx:statics';
  kit.root.add(statics);
  return { kit, P, M: sharedMats(P), statics };
}

/** 둥근 받침(높이 h, 반지름 r)을 정적 묶음에 넣는다 */
export function plinth(c: Ctx, x: number, z: number, r: number, h: number): void {
  const e = Math.min(0.06, h * 0.2);
  const prof = [
    [0, 0],
    [r - 0.06, 0],
    [r - 0.06, 0.08],
    [r, 0.1],
    [r, h - e],
    [r - e, h],
    [0, h]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 48), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.002, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 64), c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r - e * 0.55, 0.008, 6, 64), c.M.glow);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.set(x, h - e * 0.45, z);
  c.statics.add(body, top, ring, ring2);
  c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). cone 이면 보이는 빛 원뿔 */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xfff1de;
  const angle = o.angle ?? 0.3;
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * 2.2, 0, angle, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 24;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(can, lens);
  const up = from[1] < to[1];
  fix.position.set(from[0], from[1] + (up ? -0.1 : 0.1), from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  if (o.cone && !c.kit.bright) {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const len = d.length();
    const cone = lightCone(len, Math.tan(angle) * len * 0.9, color, o.cone, 0.1);
    cone.position.set(...from);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    cone.layers.set(LAYER_NO_REFLECT);
    c.kit.root.add(cone);
  }
  return s;
}

/** 0~1 사이 부드러운 걸음 */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
  });
  o.removeFromParent();
}
