// 3D 샘플 공용 도형. 회전축은 모두 Z(앞쪽이 +Z), 원점은 축 중심.
import * as THREE from 'three';
import { castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePts, extrude, lathe, loft, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

export const TAU = Math.PI * 2;
export const PAINT = { red: 0xe2604a, teal: 0x2f9e92, blue: 0x3b7dd8, yellow: 0xf2b619, cream: 0xf3ead8, green: 0x4f8f5f };

export function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
}

/** Z축 원기둥(z0→z1, 모따기) */
export function cylZ(r: number, z0: number, z1: number, m: THREE.Material, segs = 28): THREE.Mesh {
  const c = Math.min(r * 0.2, (z1 - z0) * 0.2, 0.02);
  const g = lathe(rodProfile(r, z0, z1, c, c), segs);
  g.rotateX(Math.PI / 2); // Y축 회전체 → Z축
  return mesh(g, m);
}

/** X축 막대(x0→x1) */
export function cylX(r: number, x0: number, x1: number, m: THREE.Material, y = 0, z = 0): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 20);
  g.rotateZ(Math.PI / 2);
  const o = mesh(g, m);
  o.position.set((x0 + x1) / 2, y, z);
  return o;
}

/** 구멍 뚫린 원판 웹 + 테두리 + 허브로 된 평벨트 풀리. 노란 표시로 회전이 보인다 */
export function flatPulley(r: number, w: number, color: number, z = 0): THREE.Group {
  const g = new THREE.Group();
  const rim = lathe(tubeProfile(r * 0.84, r, -w / 2, w / 2, 0.012), 44);
  const hub = lathe(tubeProfile(0.05, r * 0.26 + 0.03, -w / 2 - 0.02, w / 2 + 0.02, 0.01), 28);
  rim.rotateX(Math.PI / 2);
  hub.rotateX(Math.PI / 2);
  const hr = r * 0.17;
  const holes = [0, 1, 2, 3, 4].map((i) => circlePts(hr, 18, Math.cos((i * TAU) / 5) * r * 0.57, Math.sin((i * TAU) / 5) * r * 0.57));
  const web = loft(circlePts(r * 0.86, 44), holes, [{ z: -w * 0.16, s: 1 }, { z: w * 0.16, s: 1 }]);
  g.add(mesh(merge([rim, hub, web]), paint(color)));
  const mk = box(r * 0.2, r * 0.1, 0.012, paint(PAINT.yellow), 0, 0, w / 2 + 0.002);
  const a = TAU / 10;
  mk.position.x = Math.cos(a) * r * 0.9;
  mk.position.y = Math.sin(a) * r * 0.9;
  mk.rotation.z = a;
  g.add(mk);
  g.position.z = z;
  return g;
}

/** 축 받침: 바닥(y = -Y)에서 축(y = 0)까지 선 기둥 + 베어링 */
export function bearingPost(Y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.3, -Y);
  s.lineTo(0.3, -Y);
  s.lineTo(0.3, -Y + 0.08);
  s.lineTo(0.15, -Y + 0.2);
  s.lineTo(0.115, -0.1);
  s.absarc(0, 0, 0.15, -0.7, Math.PI + 0.7, false);
  s.lineTo(-0.15, -Y + 0.2);
  s.lineTo(-0.3, -Y + 0.08);
  s.closePath();
  const body = mesh(extrude(s, 0.16, 0.015), castIron({ color: 0x4d6076 }));
  body.position.z = z;
  g.add(body);
  const ring = lathe(tubeProfile(0.05, 0.1, -0.1, 0.1, 0.01), 28);
  ring.rotateX(Math.PI / 2);
  const r = mesh(ring, steel());
  r.position.z = z;
  g.add(r);
  return g;
}

/** 축 + 키 홈 표시(돌고 있는 것이 보이게) */
export function shaft(z0: number, z1: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cylZ(0.055, z0, z1, steel()));
  g.add(box(0.03, 0.02, Math.min(0.2, (z1 - z0) * 0.3), darkSteel(), 0, 0.055, z1 - 0.12));
  return g;
}

/** 회전 방향 화살표. ccw = 앞에서 보아 시계 반대 방향 */
export function turnArrow(r: number, ccw: boolean): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const span = 1.5 * Math.PI * 0.9;
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 40, span), m);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.17, 16), m);
  cone.position.set(Math.cos(span) * r, Math.sin(span) * r, 0);
  cone.rotation.z = span;
  g.add(t, cone);
  if (!ccw) g.scale.x = -1; // 좌우로 뒤집으면 시계 방향
  (m as THREE.Material).side = THREE.DoubleSide;
  return g;
}

/** 경로를 따라 흐르는 작은 알갱이(냄새·톱밥·나뭇조각·연기). fn 이 u(0~1)마다 자리와 크기를 정한다 */
export class Flow {
  readonly mesh: THREE.InstancedMesh;
  private readonly seeds: number[] = [];
  private t = 0;
  private readonly o = new THREE.Object3D();
  constructor(private readonly n: number, color: number, opacity = 1, chip = false) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    this.mesh = new THREE.InstancedMesh(chip ? new THREE.BoxGeometry(1, 0.35, 0.7) : new THREE.IcosahedronGeometry(1, 1), mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = opacity >= 1;
    this.mesh.visible = false;
    for (let i = 0; i < n; i++) this.seeds.push((i * 0.618034) % 1);
  }
  hide(): void {
    this.mesh.visible = false;
  }
  step(dt: number, rate: number, fn: (u: number, seed: number, p: THREE.Vector3) => number): void {
    this.mesh.visible = true;
    this.t += dt * rate;
    for (let i = 0; i < this.n; i++) {
      const raw = this.t + i / this.n;
      const s = this.seeds[i]!;
      const size = fn(raw % 1, s, this.o.position);
      this.o.scale.setScalar(Math.max(0.0001, size));
      this.o.rotation.set(raw * 9 * s, raw * 7, s * 6);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 도형·재질·인스턴스 버퍼·이 샘플이 만든 텍스처(userData.ownMap)를 모두 놓아준다 */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh & { dispose?: () => void };
    if ((o as THREE.InstancedMesh).isInstancedMesh) m.dispose?.();
    if (!m.material) return;
    m.geometry?.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.userData.shared) continue; // kit.ts 의 M: 모든 모형이 함께 쓴다
      if (mat.userData.ownMap) (mat as THREE.MeshStandardMaterial).map?.dispose();
      mat.dispose();
    }
  });
}
