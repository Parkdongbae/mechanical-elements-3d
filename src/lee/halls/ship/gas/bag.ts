// 가스 구역 도우미: 여러 도형을 꼭짓점 색으로 칠해 한 메시로 합치기(그리기 호출 1).
// 키트의 mergeStatic 은 꼭짓점 색을 버리므로, 색이 여럿인 큰 모형(운반선·바다 위 설비)은 이 묶음으로 따로 합친다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class ColorBag {
  private geos: THREE.BufferGeometry[] = [];
  private tmp = new THREE.Object3D();

  /** 도형 하나(색 하나). 위치·회전·크기는 m(행렬) 또는 pos/rot/scale 로 */
  add(geo: THREE.BufferGeometry, color: number, pos?: [number, number, number], rot?: [number, number, number], scale?: [number, number, number]): void {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    g = only(g);
    if (pos || rot || scale) {
      this.tmp.position.set(...(pos ?? [0, 0, 0]));
      this.tmp.rotation.set(...(rot ?? [0, 0, 0]));
      this.tmp.scale.set(...(scale ?? [1, 1, 1]));
      this.tmp.updateMatrix();
      g.applyMatrix4(this.tmp.matrix);
    }
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geos.push(g);
  }

  /** 이미 꼭짓점 색이 있는 도형(색 속성을 그대로 쓴다) */
  addColored(geo: THREE.BufferGeometry, m?: THREE.Matrix4): void {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    const col = g.attributes.color;
    g = only(g);
    if (col) g.setAttribute('color', col);
    if (m) g.applyMatrix4(m);
    this.geos.push(g);
  }

  /** 행렬로 놓기 */
  addM(geo: THREE.BufferGeometry, color: number, m: THREE.Matrix4): void {
    const g = geo.clone();
    geo.dispose();
    g.applyMatrix4(m);
    this.add(g, color);
  }

  get empty(): boolean {
    return this.geos.length === 0;
  }

  /** 모은 도형을 하나로 합쳐 돌려준다(꼭짓점 색 포함). 묶음은 비워진다 */
  geometry(): THREE.BufferGeometry {
    const merged = this.geos.length ? mergeGeometries(this.geos, false) : null;
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
    return merged ?? new THREE.BufferGeometry();
  }

  mesh(mat: THREE.Material): THREE.Mesh {
    const merged = this.geos.length ? mergeGeometries(this.geos, false) : new THREE.BufferGeometry();
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
    const m = new THREE.Mesh(merged ?? new THREE.BufferGeometry(), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}

/** position·normal·uv 만 남긴다(없으면 채운다) */
function only(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const p = g.attributes.position!;
  out.setAttribute('position', p);
  if (!g.attributes.normal) g.computeVertexNormals();
  out.setAttribute('normal', g.attributes.normal!);
  out.setAttribute('uv', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  return out;
}

/** 정점 색을 쓰는 기본 재질 */
export function vcMat(rough = 0.55, metal = 0.15): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

/** 다각형(볼록) 하나를 평면 도형으로 — pts 는 (u, v), 놓일 면은 fn 으로 3D 점을 만든다 */
export function fanGeo(pts: [number, number][], to3: (u: number, v: number) => [number, number, number], flip = false): THREE.BufferGeometry {
  const pos: number[] = [];
  let cu = 0;
  let cv = 0;
  for (const [u, v] of pts) {
    cu += u;
    cv += v;
  }
  cu /= pts.length;
  cv /= pts.length;
  const c = to3(cu, cv);
  for (let i = 0; i < pts.length; i++) {
    const a = to3(...pts[i]!);
    const b = to3(...pts[(i + 1) % pts.length]!);
    if (flip) pos.push(...c, ...b, ...a);
    else pos.push(...c, ...a, ...b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 두 점 사이 원기둥 */
export function tube(a: [number, number, number], b: [number, number, number], r: number, seg = 8): { geo: THREE.BufferGeometry; m: THREE.Matrix4 } {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const geo = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const m = new THREE.Matrix4().compose(va.clone().addScaledVector(d, 0.5), q, new THREE.Vector3(1, 1, 1));
  return { geo, m };
}
