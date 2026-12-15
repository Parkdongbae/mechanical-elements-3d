// 부재(트러스 막대·계단 디딤판·난간)를 한 InstancedMesh 로 모으는 도구와, 두 점을 잇는 줄(InstancedMesh) 도구.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();

type V3 = [number, number, number];

/** 막대 부재 묶음: add(a, b, 굵기) 를 모아 InstancedMesh 하나로 */
export class Members {
  private list: { a: V3; b: V3; w: number; d: number }[] = [];
  /** 두 점 사이 네모 막대(굵기 w, 깊이 d — d 를 안 주면 정사각) */
  add(a: V3, b: V3, w: number, d?: number): this {
    this.list.push({ a, b, w, d: d ?? w });
    return this;
  }
  /** 가운데·크기로 상자(축 나란히) */
  box(c: V3, size: V3): this {
    this.list.push({ a: [c[0], c[1] - size[1] / 2, c[2]], b: [c[0], c[1] + size[1] / 2, c[2]], w: size[0], d: size[2] });
    return this;
  }
  get count(): number {
    return this.list.length;
  }
  build(mat: THREE.Material, geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)): THREE.InstancedMesh {
    const n = Math.max(1, this.list.length);
    const im = new THREE.InstancedMesh(geo, mat, n);
    this.list.forEach((e, i) => {
      const a = new THREE.Vector3(...e.a);
      const b = new THREE.Vector3(...e.b);
      _d.subVectors(b, a);
      const len = _d.length();
      _p.addVectors(a, b).multiplyScalar(0.5);
      if (len > 1e-6) _q.setFromUnitVectors(UP, _d.normalize());
      else _q.identity();
      // 세로 막대가 아니면 깊이 방향이 비틀리지 않게: 수평 막대는 y 축을 막대 방향으로 돌린 뒤 그대로
      _s.set(e.w, Math.max(1e-4, len), e.d);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    });
    if (!this.list.length) im.count = 0;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    return im;
  }
}

/** 움직이는 줄 묶음(원기둥 n 개). set(i, a, b) 로 끝점을 매 프레임 바꾼다 */
export class Lines {
  readonly mesh: THREE.InstancedMesh;
  constructor(n: number, radius: number, mat: THREE.Material, sides = 6) {
    const geo = new THREE.CylinderGeometry(radius, radius, 1, sides, 1, true);
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    for (let i = 0; i < n; i++) this.hide(i);
  }
  set(i: number, a: THREE.Vector3, b: THREE.Vector3): void {
    _d.subVectors(b, a);
    const len = _d.length();
    _p.addVectors(a, b).multiplyScalar(0.5);
    if (len > 1e-6) _q.setFromUnitVectors(UP, _d.normalize());
    _s.set(1, Math.max(1e-4, len), 1);
    _m.compose(_p, _q, _s);
    this.mesh.setMatrixAt(i, _m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide(i: number): void {
    _m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, _m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

let concreteTex: THREE.CanvasTexture | null = null;
/** 콘크리트 무늬(거푸집 줄·얼룩) — 함께 쓰는 텍스처 */
export function concreteMap(): THREE.CanvasTexture {
  if (concreteTex) return concreteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9a9a96';
  g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    img.data[i] = img.data[i]! + n;
    img.data[i + 1] = img.data[i + 1]! + n;
    img.data[i + 2] = img.data[i + 2]! + n;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 14; k++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 20 + Math.random() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(60,58,52,${0.08 + Math.random() * 0.1})`);
    gr.addColorStop(1, 'rgba(60,58,52,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  }
  g.strokeStyle = 'rgba(40,40,40,0.35)';
  g.lineWidth = 2;
  for (const y of [0, 128]) {
    g.beginPath();
    g.moveTo(0, y + 1);
    g.lineTo(256, y + 1);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(1, 0);
  g.lineTo(1, 256);
  g.stroke();
  concreteTex = new THREE.CanvasTexture(c);
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.colorSpace = THREE.SRGBColorSpace;
  concreteTex.userData.keep = true;
  return concreteTex;
}

/** 텍스처 반복을 세계 크기에 맞춘 사본(재질과 함께 버려진다) */
export function tiled(t: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = t.clone();
  c.userData = {};
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
}
