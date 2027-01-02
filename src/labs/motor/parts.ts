// 모터의 원리 — 두 모형이 함께 쓰는 부품(도선 길·전류 점·화살표·글자판·전지·왼손)과 정리 도우미

import * as THREE from 'three';
import { extrude, merge, roundedRect, tint } from '../../models/parts/geom';
import { COL } from './data';
import { D2R, cross, type V3 } from './physics';

export interface TagDef {
  key: string;
  label: string;
  /** root 기준 자리. false = 지금은 숨김 */
  at: (out: THREE.Vector3) => boolean;
  side?: 'above' | 'below' | 'left' | 'right';
  priority?: 1 | 2 | 3;
  tone?: 'accent' | 'ok' | 'warn' | 'shaft' | 'power' | 'control';
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────────────────── 정리 ─────────────────────────

/** 묶음 안의 도형·재질·글자 텍스처를 모두 치운다(공용 금속 결 텍스처는 그대로 둔다) */
export function disposeTree(o: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !(c as THREE.Sprite).isSprite) geos.add(m.geometry);
    if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
    if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose();
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => {
    const map = (m as THREE.MeshBasicMaterial).map;
    if (map && map.userData.own) map.dispose();
    m.dispose();
  });
}

export function shadowAll(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    const see = (m.material as THREE.Material).transparent === true || c.userData.noAO === true;
    m.castShadow = !see;
    m.receiveShadow = !see;
  });
}

// ───────────────────────── 도형 도우미 ─────────────────────────

/** 정점색 상자(모서리 조금 깎음) */
export function box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, r = 0.03): THREE.BufferGeometry {
  const g = extrude(roundedRect(-w / 2, -h / 2, w / 2, h / 2, Math.min(r, w * 0.3, h * 0.3)), d, Math.min(0.015, d * 0.2), 4);
  g.translate(x, y, z);
  return tint(g, color);
}

export function cylZ(r: number, z0: number, z1: number, segs = 36): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 모서리를 둥글린 꺾은선 → 촘촘한 점 */
export function roundPath(pts: THREE.Vector3[], r = 0.1): THREE.Vector3[] {
  const out: THREE.Vector3[] = [pts[0]!.clone()];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const a = pts[i - 1]!.clone().sub(p);
    const b = pts[i + 1]!.clone().sub(p);
    const k = Math.min(r, a.length() * 0.45, b.length() * 0.45);
    const pa = p.clone().addScaledVector(a.normalize(), k);
    const pb = p.clone().addScaledVector(b.normalize(), k);
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      out.push(
        pa
          .clone()
          .multiplyScalar((1 - t) * (1 - t))
          .addScaledVector(p, 2 * t * (1 - t))
          .addScaledVector(pb, t * t)
      );
    }
  }
  out.push(pts[pts.length - 1]!.clone());
  return out;
}

/** 점 사이를 곧게 잇는 곡선 — 관 도형이 점 길을 그대로 따라가게 */
class PolyCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly p: THREE.Vector3[]) {
    super();
  }
  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    const n = this.p.length - 1;
    const f = Math.min(Math.max(t, 0), 1) * n;
    const i = Math.min(n - 1, Math.floor(f));
    return out.copy(this.p[i]!).lerp(this.p[i + 1]!, f - i);
  }
  override getPointAt(u: number, out?: THREE.Vector3): THREE.Vector3 {
    return this.getPoint(u, out);
  }
  override getTangent(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    const n = this.p.length - 1;
    const i = Math.round(t * n);
    const a = this.p[Math.max(0, i - 1)]!;
    const b = this.p[Math.min(n, i + 1)]!;
    return out.copy(b).sub(a).normalize();
  }
  override getTangentAt(u: number, out?: THREE.Vector3): THREE.Vector3 {
    return this.getTangent(u, out);
  }
}

export function tube(pts: THREE.Vector3[], r: number, segs = 8): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new PolyCurve(pts), pts.length - 1, r, segs, false);
}

/** 글자판(투명 바탕) */
export function textTexture(text: string, color: string, bg: string | null = null): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  if (bg) {
    g.fillStyle = bg;
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = color;
  g.font = '800 100px Pretendard, "Malgun Gothic", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.own = true;
  return t;
}

export function textMat(text: string, color = '#ffffff', bg: string | null = null): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: textTexture(text, color, bg), transparent: true, depthWrite: false, toneMapped: false });
}

export function textSprite(text: string, color: string, bg: string, size: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(text, color, bg), transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
}

// ───────────────────────── 전류 점 ─────────────────────────

export interface FlowPath {
  /** root 기준 좌표를 이어 붙인 배열(x,y,z …) — 전지 +극 → −극 차례 */
  pts: number[];
  /** 첫 점의 거리(다른 길과 점 간격을 맞출 때) */
  from?: number;
}

const SPACING = 0.25;
const CONE_EVERY = 4;
const UP = new THREE.Vector3(0, 1, 0);

/** 길을 따라 같은 간격으로 놓인 점과, 네 개마다 하나씩 방향을 보여 주는 작은 화살촉 */
export class Flow {
  readonly group = new THREE.Group();
  private readonly mat = new THREE.MeshBasicMaterial({ color: COL.current, toneMapped: false });
  private readonly dots: THREE.InstancedMesh;
  private readonly cones: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  /** 지금까지 흐른 거리 */
  private run = 0;
  /** 검사용: 놓인 점 수와 이웃 점 사이 가장 먼 거리 */
  count = 0;

  constructor(private readonly max = 420, r = 0.052) {
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), this.mat, max);
    this.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(r * 1.65, r * 4, 12), this.mat, Math.ceil(max / 2));
    for (const x of [this.dots, this.cones]) {
      x.frustumCulled = false;
      x.userData.noAO = true;
      x.count = 0;
      this.group.add(x);
    }
  }

  advance(dist: number): void {
    this.run = (this.run + dist) % (SPACING * CONE_EVERY);
  }

  set(paths: FlowPath[], moving: boolean): void {
    this.mat.color.setHex(moving ? COL.current : COL.idle);
    if (moving) this.mat.color.setRGB(1.15, 0.56, 0.01); // 후처리 색 조정을 거치면 범례의 노랑으로 보인다
    let nd = 0;
    let nc = 0;
    for (const path of paths) {
      const a = path.pts;
      let s = path.from ?? 0; // 이 구간 시작의 거리
      for (let i = 3; i < a.length; i += 3) {
        const x0 = a[i - 3]!;
        const y0 = a[i - 2]!;
        const z0 = a[i - 1]!;
        this.d.set(a[i]! - x0, a[i + 1]! - y0, a[i + 2]! - z0);
        const len = this.d.length();
        if (len < 1e-6) continue;
        this.d.divideScalar(len);
        // s ≤ run + k·간격 < s+len 인 점
        let k = Math.ceil((s - this.run) / SPACING - 1e-9);
        for (; ; k++) {
          const at = this.run + k * SPACING;
          if (at >= s + len) break;
          if (at < 0) continue;
          this.p.set(x0, y0, z0).addScaledVector(this.d, at - s);
          if (((k % CONE_EVERY) + CONE_EVERY) % CONE_EVERY === 0) {
            if (nc < this.cones.instanceMatrix.count) {
              this.q.setFromUnitVectors(UP, this.d);
              this.cones.setMatrixAt(nc++, this.m.compose(this.p, this.q, this.one));
            }
          } else if (nd < this.max) this.dots.setMatrixAt(nd++, this.m.makeTranslation(this.p.x, this.p.y, this.p.z));
        }
        s += len;
      }
    }
    this.dots.count = nd;
    this.cones.count = nc;
    this.count = nd + nc;
    this.dots.instanceMatrix.needsUpdate = true;
    this.cones.instanceMatrix.needsUpdate = true;
  }
}

export function pathLength(a: number[]): number {
  let s = 0;
  for (let i = 3; i < a.length; i += 3) s += Math.hypot(a[i]! - a[i - 3]!, a[i + 1]! - a[i - 2]!, a[i + 2]! - a[i - 1]!);
  return s;
}

/** 이웃한 두 점 사이 가장 큰 틈(검사용 — 길이 끊기면 커진다) */
export function pathMaxJump(a: number[]): number {
  let s = 0;
  for (let i = 3; i < a.length; i += 3) s = Math.max(s, Math.hypot(a[i]! - a[i - 3]!, a[i + 1]! - a[i - 2]!, a[i + 2]! - a[i - 1]!));
  return s;
}

// ───────────────────────── 화살표 ─────────────────────────

/** 곧은 화살표: 시작점·방향·길이를 바꿔 쓴다 */
export class Arrow {
  readonly group = new THREE.Group();
  readonly mat: THREE.MeshStandardMaterial;
  private readonly shaft: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly headLen: number;
  constructor(color: number, r = 0.05, opacity = 1) {
    this.mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.5, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    this.headLen = r * 4.4;
    const sg = new THREE.CylinderGeometry(r, r, 1, 16);
    sg.translate(0, 0.5, 0);
    const hg = new THREE.ConeGeometry(r * 2.3, this.headLen, 20);
    hg.translate(0, this.headLen / 2, 0);
    this.shaft = new THREE.Mesh(sg, this.mat);
    this.head = new THREE.Mesh(hg, this.mat);
    this.group.add(this.shaft, this.head);
    this.group.traverse((o) => (o.userData.noAO = true));
  }
  set(from: THREE.Vector3, dir: THREE.Vector3, len: number): void {
    this.group.visible = len > 0.02;
    if (!this.group.visible) return;
    const k = Math.min(1, len / (this.headLen * 1.6));
    this.group.position.copy(from);
    this.group.quaternion.setFromUnitVectors(UP, dir);
    const s = Math.max(0.001, len - this.headLen * k);
    this.shaft.scale.set(k, s, k);
    this.head.position.y = s;
    this.head.scale.setScalar(k);
  }
}

/** 도는 방향을 보여 주는 굽은 화살표(z 축 둘레, 위쪽 활). dir +1 = 앞에서 볼 때 시계 방향 */
export class SpinArrow {
  readonly group = new THREE.Group();
  constructor(r: number, half = 38, thick = 0.035) {
    const mat = new THREE.MeshStandardMaterial({ color: COL.spin, emissive: COL.spin, emissiveIntensity: 0.4, roughness: 0.5, side: THREE.DoubleSide });
    const arc = new THREE.TorusGeometry(r, thick, 10, 40, 2 * half * D2R);
    arc.rotateZ((90 - half) * D2R);
    const head = new THREE.ConeGeometry(thick * 2.8, thick * 7, 18);
    head.rotateZ(Math.PI); // 아래로
    head.rotateZ((90 - half) * D2R);
    const a = (90 - half) * D2R;
    head.translate(Math.cos(a) * r + Math.sin(a) * thick * 3, Math.sin(a) * r - Math.cos(a) * thick * 3, 0);
    this.group.add(new THREE.Mesh(merge([arc, head]), mat));
    this.group.traverse((o) => (o.userData.noAO = true));
  }
  set(dir: number, on: boolean): void {
    this.group.visible = on;
    this.group.scale.x = dir >= 0 ? 1 : -1;
  }
}

// ───────────────────────── 전지 ─────────────────────────

const CELL_L = 0.56;
export const PACK_HALF = 1.25;

/** 전지 상자: 1.5 V 전지를 줄줄이 잇는다. 원점 = 받침 아래 가운데, 오른쪽 끝이 +(뒤집으면 왼쪽) */
export class BatteryPack {
  readonly group = new THREE.Group();
  static readonly Y = 0.27;
  private readonly cells: THREE.Mesh[] = [];
  private readonly bars: THREE.Mesh[] = [];
  private readonly plus: THREE.Sprite;
  private readonly minus: THREE.Sprite;
  constructor(mat: THREE.Material, metal: THREE.Material) {
    const tray = merge([
      box(2 * PACK_HALF + 0.1, 0.07, 0.5, 0, 0.035, 0, 0x4b5563),
      box(0.06, 0.3, 0.44, -PACK_HALF, 0.2, 0, 0x6b7280),
      box(0.06, 0.3, 0.44, PACK_HALF, 0.2, 0, 0x6b7280)
    ]);
    this.group.add(new THREE.Mesh(tray, mat));
    const cyl = (r: number, x0: number, x1: number, color: number): THREE.BufferGeometry => {
      const g = new THREE.CylinderGeometry(r, r, x1 - x0, 28);
      g.rotateZ(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0, 0);
      return tint(g, color);
    };
    const h = CELL_L / 2;
    const cellG = merge([cyl(0.16, -h + 0.01, 0.1, 0x1f2937), cyl(0.161, 0.1, h - 0.05, 0xd97706), cyl(0.055, h - 0.05, h, 0xd1d5db)]);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(cellG, mat);
      c.position.y = BatteryPack.Y;
      this.cells.push(c);
      this.group.add(c);
    }
    const barG = new THREE.BoxGeometry(1, 0.05, 0.08);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(barG, metal);
      b.position.y = BatteryPack.Y;
      this.bars.push(b);
      this.group.add(b);
    }
    this.plus = textSprite('+', '#ffffff', '#d8362f', 0.3);
    this.minus = textSprite('−', '#ffffff', '#334155', 0.3);
    this.group.add(this.plus, this.minus);
  }
  set(cells: number, flip: boolean): void {
    const n = Math.max(1, Math.min(4, cells));
    this.cells.forEach((c, i) => {
      c.visible = i < n;
      c.position.x = (i - (n - 1) / 2) * CELL_L;
      c.rotation.y = flip ? Math.PI : 0;
    });
    const end = (n * CELL_L) / 2;
    const inner = PACK_HALF - 0.03;
    this.bars.forEach((b, i) => {
      const len = inner - end;
      b.visible = len > 0.01;
      b.scale.x = Math.max(0.001, len);
      b.position.x = (i ? 1 : -1) * (end + len / 2);
    });
    const s = flip ? -1 : 1;
    this.plus.position.set(s * PACK_HALF, 0.55, 0.05);
    this.minus.position.set(-s * PACK_HALF, 0.55, 0.05);
  }
}

// ───────────────────────── 왼손 ─────────────────────────

/** 왼손 모형. 손 좌표: x = 중지(전류), y = 검지(자기장), z = 엄지(힘). 엄지 = 중지 × 검지 이므로 왼손 모양이 된다 */
export class LeftHand {
  readonly group = new THREE.Group();
  readonly tip = { i: v3(1.02, 0.34, 0.02), b: v3(0, 1.2, 0.1), f: v3(0, -0.02, 1.1) };
  private readonly basis = new THREE.Matrix4();
  constructor() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xf0c3a0, roughness: 0.75 });
    const cap = (a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry => {
      const d = b.clone().sub(a);
      const g = new THREE.CapsuleGeometry(r, d.length(), 6, 14);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return g;
    };
    const palm = extrude(roundedRect(-0.085, -0.3, 0.085, 0.26, 0.07), 0.46, 0.06, 8, 3);
    palm.translate(0, 0, -0.06);
    const geo = merge([
      palm,
      cap(v3(0, 0.2, 0.1), v3(0, 0.68, 0.1), 0.065), // 검지
      cap(v3(0, 0.26, -0.02), v3(0.03, 0.34, -0.0), 0.066), // 중지 뿌리
      cap(v3(0.03, 0.34, 0.0), v3(0.52, 0.34, 0.02), 0.062), // 중지
      cap(v3(0, 0.24, -0.13), v3(0.1, 0.3, -0.13), 0.06), // 약지(접음)
      cap(v3(0.1, 0.3, -0.13), v3(0.19, 0.12, -0.13), 0.056),
      cap(v3(0, 0.21, -0.23), v3(0.09, 0.26, -0.23), 0.052), // 새끼(접음)
      cap(v3(0.09, 0.26, -0.23), v3(0.17, 0.1, -0.23), 0.048),
      cap(v3(0.02, -0.16, 0.1), v3(0, -0.04, 0.26), 0.075), // 엄지 뿌리
      cap(v3(0, -0.04, 0.26), v3(0, -0.02, 0.56), 0.066), // 엄지
      cap(v3(0, -0.34, -0.06), v3(0, -0.52, -0.06), 0.14) // 손목
    ]);
    this.group.add(new THREE.Mesh(geo, skin));
    const sleeve = new THREE.CylinderGeometry(0.19, 0.21, 0.36, 24);
    sleeve.translate(0, -0.72, -0.06);
    this.group.add(new THREE.Mesh(sleeve, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })));
    const arrows: [number, THREE.Vector3, THREE.Vector3][] = [
      [COL.current, v3(0.56, 0.34, 0.02), v3(1, 0, 0)],
      [COL.field, v3(0, 0.74, 0.1), v3(0, 1, 0)],
      [COL.force, v3(0, -0.02, 0.62), v3(0, 0, 1)]
    ];
    for (const [c, p, d] of arrows) {
      const a = new Arrow(c, 0.04);
      a.set(p, d, 0.46);
      this.group.add(a.group);
    }
    this.group.matrixAutoUpdate = false;
  }
  /** 전류·자기장 방향을 주면 엄지(힘) 방향은 벡터 곱으로 정해진다 */
  set(pos: THREE.Vector3, current: V3, field: V3, size: number): V3 {
    const f = cross(current, field);
    this.basis.makeBasis(v3(...current), v3(...field), v3(...f)).scale(v3(size, size, size)).setPosition(pos);
    this.group.matrix.copy(this.basis);
    this.group.matrixWorldNeedsUpdate = true;
    return f;
  }
}
