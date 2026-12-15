// 색 칠한 조각 모으기 → 한 메시(그리기 호출을 줄이려고). 이 구역 안에서만 쓴다.
// 상자·원기둥 같은 단순한 부품(받침, 센서, 전선, 배터리 칸)만 여기 담는다. 차체 곡면은 suv.ts 가 단면을 이어 만든다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const col = new THREE.Color();

function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  col.set(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

const AX_X = new THREE.Vector3(1, 0, 0);
const AX_Y = new THREE.Vector3(0, 1, 0);
const AX_Z = new THREE.Vector3(0, 0, 1);

export class Bag {
  private list: THREE.BufferGeometry[] = [];

  get size(): number {
    return this.list.length;
  }

  push(g: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4): this {
    const c = g.index ? g.toNonIndexed() : g.clone();
    if (c.getAttribute('uv')) c.deleteAttribute('uv');
    if (!c.getAttribute('normal')) c.computeVertexNormals();
    if (m) c.applyMatrix4(m);
    paint(c, hex);
    this.list.push(c);
    g.dispose();
    return this;
  }

  /** 바닥(y)에서 위로 서는 상자. 가운데 x, z */
  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, ry = 0): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromAxisAngle(AX_Y, ry), new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.BoxGeometry(w, h, d), hex, m);
  }

  /** 가운데 기준 상자(회전 가능: 오일러) */
  boxC(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.BoxGeometry(w, h, d), hex, m);
  }

  /** 세운 원기둥(바닥 y) */
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, hex: number, seg = 14): this {
    return this.push(new THREE.CylinderGeometry(rt, rb, h, seg), hex, new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
  }

  /** 가운데 기준 원기둥, axis: 'x' | 'y' | 'z' 방향으로 누움 */
  cylC(r: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, hex: number, seg = 16, r2 = r): this {
    const q = new THREE.Quaternion();
    if (axis === 'x') q.setFromAxisAngle(AX_Z, Math.PI / 2);
    else if (axis === 'z') q.setFromAxisAngle(AX_X, Math.PI / 2);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.CylinderGeometry(r2, r, len, seg), hex, m);
  }

  sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1, seg = 14): this {
    return this.push(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), hex, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  }

  /** 두 점 사이 굵은 선(원기둥) */
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number, seg = 8): this {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-5) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(AX_Y, d.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.CylinderGeometry(r, r, len, seg), hex, m);
  }

  mesh(mat: THREE.Material): THREE.Mesh | null {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list, false);
    this.list.forEach((l) => l.dispose());
    this.list = [];
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** 정점 색 + 약한 광택(상자 모음용 기본 재질) */
export function vcMat(rough = 0.5, metal = 0.2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

export function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (mat)
      (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
        const mm = x as THREE.SpriteMaterial;
        mm.map?.dispose();
        x.dispose();
      });
  });
}
