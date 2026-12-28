// 불꽃(Flame)·달아오르는 덩어리(Glow)·흐름 화살표(Flow)·쏟아지는 물줄기(Stream) — 모두 하나에 그리기 호출 하나.
// 약속: 불꽃은 위로 오른다. Flow 의 화살촉은 길(점들)의 처음에서 끝으로만 간다. 빛깔은 온도를 뜻하지 않는다(온도는 막대로만 보인다).

import * as THREE from 'three';
import { clamp01, rng } from './common';
import { lathe, join, paint, type V2, type V3 } from './shape';

/** 불꽃 혀 여러 갈래. set(0~1) 세기. 원점 = 불의 바닥 가운데 */
export class Flame {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;
  private tongue: Float32Array;
  private k = 0;
  private want = 0;
  private t = 0;
  constructor(parent: THREE.Object3D, n: number, w: number, d: number, h: number, seed = 3) {
    const r = rng(seed);
    const list: THREE.BufferGeometry[] = [];
    const id: number[] = [];
    const pts: V2[] = [[0.001, 0], [0.3, 0.06], [0.36, 0.2], [0.26, 0.46], [0.12, 0.74], [0.001, 1]];
    for (let i = 0; i < n; i++) {
      const s = 0.55 + r() * 0.45;
      const g = paint(lathe(pts, 9), 0xffffff);
      const p = g.attributes.position!;
      const c = g.attributes.color!;
      const lo = new THREE.Color(0xffd45a);
      const mid = new THREE.Color(0xff8a24);
      const hi = new THREE.Color(0xe0401a);
      const q = new THREE.Color();
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k);
        if (y < 0.4) q.lerpColors(lo, mid, y / 0.4);
        else q.lerpColors(mid, hi, (y - 0.4) / 0.6);
        c.setXYZ(k, q.r, q.g, q.b);
      }
      const x = n === 1 ? 0 : ((i + 0.5) / n - 0.5) * w;
      const wide = Math.min(w, h) * 0.42 * s;
      g.scale(wide, h * s, wide).translate(x, 0, (r() - 0.5) * d);
      for (let k = 0; k < p.count; k++) id.push(i);
      list.push(g);
    }
    const geo = join(list);
    this.base = (geo.attributes.position!.array as Float32Array).slice();
    this.tongue = Float32Array.from(id);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  set(k: number): void {
    this.want = clamp01(k);
  }
  update(dt: number): void {
    this.t += dt;
    this.k += (this.want - this.k) * Math.min(1, dt * 5);
    this.mesh.visible = this.k > 0.03;
    if (!this.mesh.visible) return;
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const b = this.base;
    for (let i = 0; i < p.count; i++) {
      const id = this.tongue[i]!;
      const f = 0.82 + 0.18 * Math.sin(this.t * (9 + id * 1.7) + id * 2.1);
      const y = b[i * 3 + 1]! * f * this.k;
      const sway = Math.sin(this.t * (5 + id) + id * 1.3 + y * 9) * y * 0.16;
      p.setXYZ(i, b[i * 3]! + sway, y, b[i * 3 + 2]!);
    }
    p.needsUpdate = true;
  }
}

/** 달아오르는 덩어리(숯·달군 쇠): 꼭짓점 색 + 스스로 내는 붉은빛 set(0~1) */
export class Glow {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshStandardMaterial;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, metal = false, color = 0xff4a10) {
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.45 : 0.9, metalness: metal ? 0.5 : 0, emissive: color, emissiveIntensity: 0 });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    parent.add(this.mesh);
  }
  set(k: number): void {
    this.mat.emissiveIntensity = clamp01(k) * 1.5;
  }
}

/** 길을 따라 흐르는 화살촉들(공기·연기·가스). 세기 speed(m/s), 보이고 안 보이고는 on */
export class Flow {
  readonly mesh: THREE.InstancedMesh;
  private curve: THREE.CatmullRomCurve3;
  private len: number;
  private s = 0;
  on = false;
  constructor(parent: THREE.Object3D, pts: V3[], private n: number, color: number, private r = 0.018, opacity = 0.95) {
    this.curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    this.len = this.curve.getLength();
    const geo = new THREE.ConeGeometry(1, 2.4, 12).rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthTest: true }), n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  update(dt: number, speed: number): void {
    this.mesh.visible = this.on;
    if (!this.on) return;
    this.s = (this.s + (speed * dt) / this.len) % 1;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const Z = new THREE.Vector3(0, 0, 1);
    const sc = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const u = (this.s + i / this.n) % 1;
      const p = this.curve.getPointAt(u);
      q.setFromUnitVectors(Z, this.curve.getTangentAt(u));
      // 처음과 끝에서는 작아져 갑자기 나타나거나 사라지지 않게
      const k = this.r * Math.min(1, u * 8, (1 - u) * 8);
      m.compose(p, q, sc.set(k, k, k));
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 위에서 아래로 떨어지는 가는 줄기(녹인 금속·물). from 이 to 보다 높아야 한다 */
export class Stream {
  readonly mesh: THREE.Mesh;
  constructor(parent: THREE.Object3D, r: number, color: number) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 1, 12), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  set(x: number, top: number, bottom: number, z: number): void {
    const h = top - bottom;
    this.mesh.visible = h > 0.004;
    if (!this.mesh.visible) return;
    this.mesh.position.set(x, (top + bottom) / 2, z);
    this.mesh.scale.set(1, h, 1);
  }
  hide(): void {
    this.mesh.visible = false;
  }
}
