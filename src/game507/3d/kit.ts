// 기계공방 3D 모형 도구. 크기 단위: 2D 그림의 1px = U. 2D draw 의 치수를 그대로 옮기면 운동이 어긋나지 않는다.
// 좌표: 원점 = 들어오는 포트, x 오른쪽, y 위, z 앞(보는 쪽). 회전축은 z.
import * as THREE from 'three';
import { extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile, tint, merge, threadedRod, trapezoidThread } from '../../models/parts/geom';
import { spurGear } from '../../mm507/kit/gear';
import { Flow, TAU } from './util';

export const U = 0.0125;
export { TAU };
export type P2 = [number, number];
export type P3 = [number, number, number];
export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───── 재질: 한 벌만 만들어 함께 쓴다(shared → disposeTree 가 지우지 않는다) ─────
const memo = new Map<string, THREE.MeshStandardMaterial>();
function mat(key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  let m = memo.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(o); m.userData.shared = true; memo.set(key, m); }
  return m;
}
const metal = (key: string, color: number, roughness = 0.38, metalness = 0.55): (() => THREE.MeshStandardMaterial) => () => mat(key, { color, roughness, metalness });
const matte = (key: string, color: number, roughness = 0.62): (() => THREE.MeshStandardMaterial) => () => mat(key, { color, roughness, metalness: 0 });
/** 이름으로 쓰는 재질. M.steel() 처럼 부른다 */
export const M = {
  steel: metal('steel', 0xc9d3dc), steelD: metal('steelD', 0x7f909f), iron: metal('iron', 0x4d6076, 0.6, 0.4), chrome: metal('chrome', 0xe6ecf1, 0.16, 0.8),
  brass: metal('brass', 0xe9b94f), brassD: metal('brassD', 0xc18a2c), copper: metal('copper', 0xd8814e),
  red: matte('red', 0xe2604a), redD: matte('redD', 0xb5402f), teal: matte('teal', 0x2f9e92), tealD: matte('tealD', 0x236f68), blue: matte('blue', 0x3b7dd8), green: matte('green', 0x4f8f5f), yellow: matte('yellow', 0xf2b619),
  cream: matte('cream', 0xf3ead8), white: matte('white', 0xfbfaf5), black: matte('black', 0x2b333c, 0.7), rubber: matte('rubber', 0x343b43, 0.9),
  wood: matte('wood', 0xc98d54, 0.8), woodD: matte('woodD', 0x95603a, 0.85), woodL: matte('woodL', 0xe6b982, 0.8),
  stone: matte('stone', 0xb9b4aa, 0.92), stoneD: matte('stoneD', 0x8c877d, 0.95), brick: matte('brick', 0xc77b5c, 0.9), soil: matte('soil', 0x8a6a48, 1), grass: matte('grass', 0x7fb069, 1),
  skin: matte('skin', 0xffd2a8), hair: matte('hair', 0x4b3528, 0.9), rope: matte('rope', 0xa9713f, 0.9),
  glow: (): THREE.MeshStandardMaterial => mat('glow', { color: 0xff8a2e, emissive: 0xff5a10, emissiveIntensity: 0.9, roughness: 0.6 }),
  glowY: (): THREE.MeshStandardMaterial => mat('glowY', { color: 0xffd24d, emissive: 0xffb020, emissiveIntensity: 0.9, roughness: 0.6 }),
  water: (): THREE.MeshStandardMaterial => mat('water', { color: 0x4fa8e0, roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false }),
  waterSolid: (): THREE.MeshStandardMaterial => mat('waterS', { color: 0x5fb0e0, roughness: 0.2 }),
  glass: (): THREE.MeshStandardMaterial => mat('glass', { color: 0xbfe0f2, roughness: 0.08, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
  paint: (c: number): THREE.MeshStandardMaterial => mat('p' + c.toString(16), { color: c, roughness: 0.6 })
};
export type Mat = THREE.Material;

export const grp = (parent?: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
export function put<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T { o.position.set(x, y, z); return o; }

// ───── 기본 도형 ─────
/** 상자: 크기, 재질, 가운데 자리 */
export const B = (w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0): THREE.Mesh => put(mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
/** 축 방향 원기둥. a = 축, r = 반지름, len = 길이, 가운데 자리. r2 를 주면 원뿔대(+축 쪽 반지름) */
export function C(a: 'x' | 'y' | 'z', r: number, len: number, m: Mat, x = 0, y = 0, z = 0, r2 = r): THREE.Mesh {
  const c = r2 === r ? Math.min(r * 0.15, len * 0.2, 0.02) : 0;
  const g = r2 === r ? lathe(rodProfile(r, -len / 2, len / 2, c, c), r < 0.08 ? 16 : 36) : new THREE.CylinderGeometry(r2, r, len, 36);
  if (a === 'x') g.rotateZ(-Math.PI / 2);
  if (a === 'z') g.rotateX(Math.PI / 2);
  return put(mesh(g, m), x, y, z);
}
/** 관(속이 빈 원기둥) */
export function T(a: 'x' | 'y' | 'z', rIn: number, rOut: number, len: number, m: Mat, x = 0, y = 0, z = 0): THREE.Mesh {
  const g = lathe(tubeProfile(rIn, rOut, -len / 2, len / 2, Math.min(0.01, (rOut - rIn) * 0.2)), rOut < 0.12 ? 20 : 44);
  if (a === 'x') g.rotateZ(-Math.PI / 2);
  if (a === 'z') g.rotateX(Math.PI / 2);
  return put(mesh(g, m), x, y, z);
}
export const S = (r: number, m: Mat, x = 0, y = 0, z = 0, sy = 1): THREE.Mesh => { const o = put(mesh(new THREE.SphereGeometry(r, 24, 16), m), x, y, z); o.scale.y = sy; return o; };
/** 윤곽(점 목록 또는 Shape)을 두께 d 로 밀어낸 판. z 가운데 */
export const plate = (s: P2[] | THREE.Shape, d: number, m: Mat, x = 0, y = 0, z = 0, bevel = 0.008): THREE.Mesh => put(mesh(extrude(Array.isArray(s) ? shapeFrom(s) : s, d, bevel), m), x, y, z);
/** 회전체(축 y). 윤곽 [r, y] */
export const spun = (p: P2[], m: Mat, segs = 40, x = 0, y = 0, z = 0): THREE.Mesh => put(mesh(lathe(p, segs), m), x, y, z);
/** 구멍 있는 둥근 막대(링크): 가운데 a→b */
export function bar(a: P2, b: P2, w: number, d: number, m: Mat, z = 0): THREE.Mesh {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const s = new THREE.Shape();
  s.absarc(0, 0, w / 2, Math.PI / 2, -Math.PI / 2, false);
  s.absarc(L, 0, w / 2, -Math.PI / 2, Math.PI / 2, false);
  const o = plate(s, d, m, a[0], a[1], z, 0.006);
  o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return o;
}
/** 길이가 고정된 링크: set(a, b) 로 a 에 붙이고 b 를 보게 한다 */
export function link(L: number, w: number, d: number, m: Mat, z = 0): { o: THREE.Mesh; set(a: P2, b: P2): void } {
  const o = bar([0, 0], [L, 0], w, d, m, z);
  return { o, set: (a, b) => { o.position.x = a[0]; o.position.y = a[1]; o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); } };
}
/** 두 점을 잇는 막대. 길이가 바뀌어도 된다 */
export function strut(r: number, m: Mat): { o: THREE.Mesh; set(a: THREE.Vector3, b: THREE.Vector3): void } {
  const o = mesh(new THREE.CylinderGeometry(r, r, 1, 14), m);
  const up = V(0, 1, 0);
  const d = V();
  return { o, set: (a, b) => { d.subVectors(b, a); const L = d.length() || 1e-4; o.position.addVectors(a, b).multiplyScalar(0.5); o.scale.y = L; o.quaternion.setFromUnitVectors(up, d.divideScalar(L)); } };
}
/** 점들을 지나는 굵은 관(정지) */
export const tubeAt = (pts: P3[], r: number, m: Mat, smooth = false): THREE.Mesh => mesh(new THREE.TubeGeometry(curve(pts, smooth), Math.max(12, pts.length * 10), r, 14, false), m);
export function curve(pts: P3[], smooth = false): THREE.Curve<THREE.Vector3> {
  const v = pts.map((p) => V(...p));
  if (smooth) return new THREE.CatmullRomCurve3(v);
  const c = new THREE.CurvePath<THREE.Vector3>();
  const R = 0.16;
  let from = v[0]!;
  for (let i = 1; i < v.length; i++) { // 꺾이는 곳은 둥글게
    const p = v[i]!;
    const n = v[i + 1];
    if (!n) { c.add(new THREE.LineCurve3(from, p)); break; }
    const r = Math.min(R, p.distanceTo(from) / 2, p.distanceTo(n) / 2);
    const a = p.clone().add(from.clone().sub(p).setLength(r));
    const b = p.clone().add(n.clone().sub(p).setLength(r));
    c.add(new THREE.LineCurve3(from, a));
    c.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
    from = b;
  }
  return c;
}

// ───── 바퀴 ─────
/** 인벌류트 기어(축 z). m = 모듈(units) → 피치 반지름 m·N/2. 이 0번이 +x 를 향한다. 노란 점으로 회전이 보인다 */
export function gear(N: number, m: number, body: Mat, width = 0.2, spokes = N > 20 ? 6 : N > 13 ? 4 : 0): THREE.Group {
  const g = spurGear(N, m, { width, spokes });
  g.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { const old = q.material as Mat; q.material = q === g.children[1] ? M.steelD() : body; old.dispose(); } });
  if (!spokes) g.remove(g.children[1]!);
  const rf = (m * N) / 2 - 1.25 * m;
  g.add(C('z', Math.min(0.045, rf * 0.12), 0.02, M.yellow(), rf * 0.85, 0, width / 2 + 0.006), C('z', 0.1, width + 0.08, M.steelD()));
  return g;
}
/** 홈 도르래(축 z). r = 줄이 감기는 반지름 */
export function sheave(r: number, body: Mat = M.brass(), w = 0.14): THREE.Group {
  const g = grp();
  const e = Math.min(0.06, r * 0.22);
  const p: P2[] = [[0.05, -w / 2], [r + e, -w / 2], [r + e, -w / 2 + 0.02], [r, -0.02], [r, 0.02], [r + e, w / 2 - 0.02], [r + e, w / 2], [0.05, w / 2]];
  const q = spun(p, body, 44);
  q.rotation.x = Math.PI / 2;
  g.add(q, C('z', Math.max(0.05, r * 0.24), w + 0.06, M.steelD()));
  for (let i = 0; i < 3; i++) g.add(C('z', r * 0.17, w + 0.006, M.iron(), Math.cos((i * TAU) / 3) * r * 0.58, Math.sin((i * TAU) / 3) * r * 0.58));
  g.add(C('z', r * 0.1, w + 0.016, M.yellow(), Math.cos(0.9) * r * 0.66, Math.sin(0.9) * r * 0.66));
  return g;
}
/** 둥근 원판 + 허브 */
export function disc(r: number, w: number, body: Mat, mark = true): THREE.Group {
  const g = grp();
  g.add(C('z', r, w, body), C('z', Math.min(0.11, r * 0.4), w + 0.06, M.steelD()));
  if (mark) g.add(C('z', Math.min(0.035, r * 0.16), w + 0.012, M.yellow(), 0, r * 0.78, 0));
  return g;
}
/** 사다리꼴 나사 막대(축 y, 오른나사) */
export function screwRod(r: number, pitch: number, y0: number, y1: number, m: Mat, depth = pitch * 0.42): THREE.Mesh {
  const t = trapezoidThread(0.38, 0.3);
  return mesh(threadedRod({ rMajor: r, depth, pitch, y0, y1, segs: 28, profile: t.profile, uSamples: t.uSamples, capBottom: true, capTop: true }), m);
}
/** 핀(축 z) */
export const pin = (x: number, y: number, z: number, r = 0.05, len = 0.14, m: Mat = M.steelD()): THREE.Mesh => C('z', r, len, m, x, y, z);

// ───── 줄·관·흐름 ─────
/** 매 프레임 모양이 바뀌는 줄. set(점들, 흘러간 거리) — 노란 마디가 줄과 함께 움직인다 */
export class Rope {
  readonly group = new THREE.Group();
  private readonly seg: THREE.InstancedMesh;
  private readonly marks: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly up = V(0, 1, 0);
  private readonly d = V();
  constructor(private readonly r = 0.032, private readonly max = 90, m: Mat = M.rope(), private readonly gap = 0.3) {
    this.seg = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 10), m, max);
    this.marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(r * 1.3, r * 1.3, 0.05, 10), M.yellow(), 40);
    for (const q of [this.seg, this.marks]) { q.frustumCulled = false; q.castShadow = true; q.count = 0; this.group.add(q); } // set() 을 부르기 전에는 아무것도 그리지 않는다
  }
  private at(q: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, L: number, mid: number, len: number): void {
    this.d.subVectors(b, a).divideScalar(L || 1);
    this.o.position.copy(a).addScaledVector(this.d, mid);
    this.o.quaternion.setFromUnitVectors(this.up, this.d);
    this.o.scale.set(1, len, 1);
    this.o.updateMatrix();
    q.setMatrixAt(i, this.o.matrix);
  }
  /** moved = 표식이 시작점에서 멀어진 거리. stretch = 표식 간격 배율(그림에서 줄 길이가 달라질 때 두 끝이 모두 묶인 것처럼 보이게) */
  set(pts: THREE.Vector3[], moved = 0, stretch = 1): void {
    let n = 0;
    let k = 0;
    const gap = this.gap * stretch;
    let next = ((moved % gap) + gap) % gap;
    let sum = 0;
    for (let i = 1; i < pts.length && n < this.max; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const L = a.distanceTo(b);
      if (L < 1e-5) continue;
      this.at(this.seg, n++, a, b, L, L / 2, L + this.r * 0.6);
      while (next < sum + L && k < 40) { this.at(this.marks, k++, a, b, L, next - sum, 1); next += gap; }
      sum += L;
    }
    this.seg.count = n;
    this.marks.count = k;
    this.seg.instanceMatrix.needsUpdate = this.marks.instanceMatrix.needsUpdate = true;
  }
}
/** 원호 점들(z 고정): 가운데, 반지름, 시작각 → 끝각 */
export function arc(x: number, y: number, r: number, a0: number, a1: number, z = 0, n = 10): THREE.Vector3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return V(x + r * Math.cos(a), y + r * Math.sin(a), z); });
}
export type Fluid = 'water' | 'steam' | 'heat';
const FLUID: Record<Fluid, [number, number]> = { water: [0x8fd0f5, 0x2f8fd8], steam: [0xe6eef3, 0x9fb3c2], heat: [0xffb37a, 0xff6a1e] };
/** 속이 비치는 관. set(px) 로 흘러간 거리를 주면 알갱이가 그만큼 나아간다 */
export class Pipe {
  readonly group = new THREE.Group();
  private readonly dots: THREE.InstancedMesh;
  private readonly L: number;
  private readonly o = new THREE.Object3D();
  private readonly n: number;
  constructor(pts: P3[] | THREE.Curve<THREE.Vector3>, fluid: Fluid, r = 0.12, smooth = false) {
    this.c = Array.isArray(pts) ? curve(pts, smooth) : pts;
    this.L = this.c.getLength();
    const [skin, dot] = FLUID[fluid];
    const m = new THREE.MeshStandardMaterial({ color: skin, transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false });
    const t = mesh(new THREE.TubeGeometry(this.c, Math.max(16, Math.round(this.L * 14)), r, 18, false), m);
    t.castShadow = false;
    this.skin = m;
    this.n = Math.max(2, Math.round(this.L / 0.26));
    this.dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r * 0.5, 1), new THREE.MeshStandardMaterial({ color: dot, roughness: 0.4, emissive: fluid === 'heat' ? 0xd04000 : 0, emissiveIntensity: 0.6 }), this.n);
    this.dots.frustumCulled = false;
    this.group.add(this.dots, t);
    this.set(0);
  }
  private readonly c: THREE.Curve<THREE.Vector3>;
  private readonly skin: THREE.MeshStandardMaterial;
  show(on: boolean): void { this.dots.visible = on; }
  /** 관 빛깔을 바꾼다(지금 어느 길이 열렸는지) */
  tint(c: number, dot?: number): void { this.skin.color.set(c); if (dot !== undefined) (this.dots.material as THREE.MeshStandardMaterial).color.set(dot); }
  set(px: number): void {
    const gap = this.L / this.n;
    for (let i = 0; i < this.n; i++) {
      const u = (((px * U + i * gap) % this.L) + this.L) % this.L / this.L;
      this.c.getPointAt(Math.min(1, u), this.o.position);
      this.o.scale.setScalar(Math.min(1, u * 12 + 0.25, (1 - u) * 12 + 0.25));
      this.o.updateMatrix();
      this.dots.setMatrixAt(i, this.o.matrix);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }
}
/** 관 이음 테두리 */
export const flange = (a: 'x' | 'y', r: number, x: number, y: number, z = 0, m: Mat = M.steelD()): THREE.Mesh => T(a, r, r + 0.06, 0.07, m, x, y, z);

/** 튀거나 뿜는 알갱이. on=false 면 사라진다. fn(u 0→1, seed, 자리) → 크기 */
export function spray(n: number, color: number, rate: number, fn: (u: number, seed: number, p: THREE.Vector3) => number, opacity = 1): { o: THREE.InstancedMesh; set(dt: number, on: boolean): void } {
  const f = new Flow(n, color, opacity);
  return { o: f.mesh, set: (dt, on) => { if (on) f.step(dt, rate, fn); else f.hide(); } };
}
/** 물건 위로 오르는 불꽃 */
export function flames(n = 5, k = 1): { o: THREE.Group; set(t: number, power?: number): void } {
  const o = grp();
  const g = new THREE.ConeGeometry(0.11 * k, 0.5 * k, 12);
  g.translate(0, 0.25 * k, 0);
  const f = Array.from({ length: n }, (_, i) => { const a = (i * TAU) / n; const c = put(mesh(g, i % 2 ? M.glowY() : M.glow()), Math.cos(a) * 0.14 * k, 0, Math.sin(a) * 0.14 * k); c.castShadow = false; o.add(c); return c; });
  return { o, set: (t, p = 1) => f.forEach((c, i) => c.scale.set(1, Math.max(0.05, p * (1 + 0.28 * Math.sin(t * 9 + i * 2.1))), 1)) };
}

// ───── 사람 ─────
/** 서 있는 사람(발바닥 y=0, 키 ≈ 1.5). 얼굴은 ry 만큼 돈 쪽. hand(k, 자리) 로 손을 옮긴다(사람 좌표) */
/** noLeg: 그리지 않을 다리(-1 = 오른쪽(몸 좌표 z-), 1 = 왼쪽). 그 다리는 부르는 쪽이 직접 그린다(발판을 밟는 다리처럼) */
export function person(shirt: Mat, ry = Math.PI / 2, h = 1.5, noLeg: -1 | 0 | 1 = 0): { o: THREE.Group; hand(k: 0 | 1, x: number, y: number, z: number): void } {
  const o = grp();
  const k = h / 1.5;
  const body = grp(o);
  body.scale.setScalar(k);
  const tr = M.paint(0x3b5068);
  for (const z of [-0.09, 0.09]) if (Math.sign(z) !== noLeg) body.add(C('y', 0.075, 0.6, tr, 0, 0.32, z), B(0.24, 0.07, 0.12, M.black(), 0.05, 0.035, z));
  body.add(spun([[0, 0.55], [0.17, 0.57], [0.19, 0.9], [0.13, 1.06], [0, 1.1]], shirt, 28), S(0.17, M.skin(), 0, 1.27, 0), S(0.18, M.hair(), -0.025, 1.31, 0, 0.9));
  for (const z of [-0.06, 0.06]) body.add(S(0.018, M.black(), 0.165, 1.28, z));
  body.rotation.y = ry - Math.PI / 2; // 모형은 +x 를 본다
  const A = 0.29 * k;
  const arms = [0, 1].map(() => { const u = strut(0.05 * k, shirt); const l = strut(0.042 * k, M.skin()); const e = S(0.052 * k, shirt); const p = S(0.065 * k, M.skin()); o.add(u.o, l.o, e, p); return { u, l, e, p }; });
  const hand = (i: 0 | 1, x: number, y: number, z: number): void => {
    const sh = V(0.02, 0.98, i ? 0.19 : -0.19).applyAxisAngle(V(0, 1, 0), body.rotation.y).multiplyScalar(k);
    const d = V(x, y, z).sub(sh);
    const L = Math.min(A * 1.98, Math.max(0.1, d.length()));
    d.setLength(L);
    const drop = Math.sqrt(Math.max(0, A * A - (L * L) / 4));
    const n = V(0, -1, 0).addScaledVector(d, d.y / (L * L)).normalize();
    const el = sh.clone().addScaledVector(d, 0.5).addScaledVector(n, drop);
    const end = sh.clone().add(d);
    const a = arms[i]!;
    a.u.set(sh, el); a.l.set(el, end); a.e.position.copy(el); a.p.position.copy(end);
  };
  hand(0, 0.15, 0.55, -0.24); hand(1, 0.15, 0.55, 0.24);
  return { o, hand };
}

// ───── 글씨판 ─────
/** 글자를 그린 판(앞면). 화면이 없는 곳(검사 스크립트)에서는 빈 판 */
export function sign(text: string, w: number, h: number, bg = '#fffdf7', fg = '#22384d'): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const c = document.createElement('canvas');
  c.height = 96;
  c.width = Math.round((96 * w) / h);
  const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(3, 3, c.width - 6, c.height - 6);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 62;
  do { x.font = `bold ${fs}px sans-serif`; fs -= 4; } while (x.measureText(text).width > c.width - 20 && fs > 14);
  x.fillText(text, c.width / 2, c.height / 2 + 3);
  m.map = new THREE.CanvasTexture(c);
  m.map.colorSpace = THREE.SRGBColorSpace;
  m.userData.ownMap = true;
  return mesh(new THREE.PlaneGeometry(w, h), m);
}
/** '힘 4' 처럼 화면 언어에 맞춘 글 */
export function tr(ko: string, vars?: Record<string, unknown>): string {
  const i = (globalThis as unknown as { G507?: { i18n?: { t(k: string, v?: Record<string, unknown>): string } } }).G507?.i18n;
  return i ? i.t(ko, vars) : ko.replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''));
}

// ───── 수 ─────
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const mod = (v: number, n: number): number => ((v % n) + n) % n;
export const ease = (u: number): number => { const v = clamp(u); return v * v * (3 - 2 * v); };
/** 가는 도형 여러 개를 한 번에 색칠해 합친다 */
export const fuse = (list: [THREE.BufferGeometry, number][], m: THREE.MeshStandardMaterial): THREE.Mesh => { m.vertexColors = true; return mesh(merge(list.map(([g, c]) => tint(g, c))), m); };
