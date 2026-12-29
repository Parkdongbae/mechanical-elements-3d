// 장인의 관 공용 조각 — 나무 인형(일하는 사람 모습, 팔다리는 두 마디 셈), 작은 공 무리, 돌림 그릇, 두 점을 따라 놓이는 줄, 한 덩어리로 굳히기(bake).
// 공 무리·인형 팔다리는 InstancedMesh(무리 하나 = 그리기 호출 하나).

import * as THREE from 'three';
import { type Ctx } from './common';
import { COL, ball, coneY, cylY, join, lathe, paint, type V2, type V3 } from './mech';

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const TMP = new THREE.Matrix4();
const TC = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** 작은 공 무리. put(i, x, y, z, 크기배수, 색?) 로 놓고 show(n) 으로 앞의 n 개만 그린다. squash = 세로 눌림(기장 낱알·솜 뭉치) */
export class Dots {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, readonly n: number, r: number, color: number, o: { opacity?: number; lit?: boolean; seg?: number } = {}) {
    const op = o.opacity ?? 1;
    const p = { color: 0xffffff, transparent: op < 1, opacity: op, depthWrite: op >= 1 };
    const m = o.lit ? new THREE.MeshStandardMaterial({ ...p, roughness: 0.7 }) : new THREE.MeshBasicMaterial(p);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, o.seg ?? 8, 6), m, n);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.6);
    TC.setHex(color);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, TC);
    }
    this.mesh.count = 0;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  put(i: number, x: number, y: number, z: number, s = 1, color?: number, sy = s, sx = s): void {
    TMP.makeScale(sx, sy, s).setPosition(x, y, z);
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

/** 두 점 사이에 놓이는 줄·막대(길이 1 원기둥을 늘여 쓴다) */
export class Link {
  readonly mesh: THREE.Mesh;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  constructor(parent: THREE.Object3D, c: Ctx, private r: number, color: number) {
    this.mesh = new THREE.Mesh(paint(cylY(1, 1, 0, 0, 0, 8), color), c.M.vc);
    parent.add(this.mesh);
  }
  set(a: V3, b: V3, r = this.r): void {
    this.a.set(...a);
    this.b.set(...b).sub(this.a);
    const len = Math.max(1e-4, this.b.length());
    this.mesh.position.copy(this.a).addScaledVector(this.b, 0.5);
    this.mesh.quaternion.setFromUnitVectors(UP, this.b.divideScalar(len));
    this.mesh.scale.set(r, len, r);
  }
}

/** 비치는 껍데기(속이 보이게) */
export const clear = (c: Ctx): THREE.Material =>
  c.P.get('craft:clear', () => new THREE.MeshStandardMaterial({ color: 0xf2e6cf, transparent: true, opacity: 0.32, roughness: 0.4, metalness: 0, depthWrite: false }));

/** 물(윗면) */
export const water = (c: Ctx): THREE.Material =>
  c.P.get('craft:water', () => new THREE.MeshStandardMaterial({ color: COL.water, transparent: true, opacity: 0.72, roughness: 0.12, metalness: 0.1, depthWrite: false }));

/** 윤곽 점 사이를 매끄러운 곡선으로 잇는다(도자기의 어깨가 각지지 않게) */
export const curve = (p: V2[], n = 3): V2[] => new THREE.SplineCurve(p.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((p.length - 1) * n).map((v) => [Math.max(0.0001, v.x), v.y]);

/** 그릇 꼴: 바깥 윤곽 [반지름, 높이](아래 → 위)과 두께로 속이 빈 돌림 꼴. from·len 으로 일부만 돌려 잘린 면이 보이게 할 수 있다 */
export function potG(out: V2[], t: number, seg = 40, from = 0, len = Math.PI * 2): THREE.BufferGeometry {
  const inner: V2[] = [];
  for (let i = out.length - 1; i >= 0; i--) {
    const [r, y] = out[i]!;
    if (y < out[0]![1] + t) continue;
    inner.push([Math.max(0.0001, r - t), y]);
  }
  const last = inner[inner.length - 1]!;
  return lathe([[0.0001, out[0]![1]], ...out, ...inner, [last[0], out[0]![1] + t], [0.0001, out[0]![1] + t]], seg, from, len);
}

/** 모양이 바뀌는 돌림 꼴(흙·놋쇠): 윤곽 점 n 개를 바꿔 가며 다시 놓는다. lean = 위로 갈수록 옆으로 기운 정도, wave = 둘레가 울퉁불퉁한 정도 */
export class Turned {
  readonly mesh: THREE.Mesh;
  private key = '';
  constructor(parent: THREE.Object3D, mat: THREE.Material, private n: number, private seg = 48) {
    this.mesh = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: n }, (_, i) => new THREE.Vector2(0.1, i * 0.01)), seg), mat);
    this.mesh.castShadow = true;
    parent.add(this.mesh);
  }
  set(pts: V2[], lean = 0, wave = 0): void {
    const key = pts.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join() + lean.toFixed(3) + wave.toFixed(3);
    if (key === this.key) return;
    this.key = key;
    const g = this.mesh.geometry;
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= this.seg; i++) {
      const p = (i / this.seg) * Math.PI * 2;
      for (let j = 0; j < this.n; j++) {
        const [r0, y] = pts[j]!;
        const r = r0 * (1 + wave * (0.6 * Math.sin(2 * p + 0.6) + 0.4 * Math.sin(5 * p + y * 30)));
        a.setXYZ(i * this.n + j, r * Math.sin(p) + lean * y, y + wave * 0.12 * r0 * Math.sin(3 * p), r * Math.cos(p));
      }
    }
    a.needsUpdate = true;
    g.computeVertexNormals();
    // 이음매(처음과 끝 줄)의 결을 맞춘다
    const nn = g.attributes.normal as THREE.BufferAttribute;
    for (let j = 0; j < this.n; j++) {
      const k = this.seg * this.n + j;
      const v = new THREE.Vector3(nn.getX(j) + nn.getX(k), nn.getY(j) + nn.getY(k), nn.getZ(j) + nn.getZ(k)).normalize();
      nn.setXYZ(j, v.x, v.y, v.z);
      nn.setXYZ(k, v.x, v.y, v.z);
    }
    nn.needsUpdate = true;
    g.computeBoundingSphere();
  }
}
/** 두 윤곽 사이(점 수가 같아야 한다) */
export const mixPts = (a: V2[], b: V2[], k: number): V2[] => a.map(([r, y], i) => [r + (b[i]![0] - r) * k, y + (b[i]![1] - y) * k]);
/** 색 하나짜리 재질(이 물체만의 것 — 색을 바꿔 쓴다) */
export const skin = (color: number, rough = 0.6, metal = 0.05): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
/** 사발 바깥 윤곽(반지름 1 기준) */
export const BOWL: V2[] = [[0.36, 0], [0.38, 0.09], [0.6, 0.16], [0.82, 0.36], [0.95, 0.6], [1, 0.78]];
export const bowlG = (r: number, t = 0.07, seg = 40): THREE.BufferGeometry => potG(BOWL.map(([a, b]) => [a * r, b * r]), t * r, seg);

/** 눈에 보이는 모습 그대로 꼭짓점 색 기하 하나로(움직이지 않는 진열용). root 좌표 */
export function bake(root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const list: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4();
  const walk = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    const m = o as THREE.Mesh;
    const im = o as THREE.InstancedMesh;
    const tag = m.isMesh && (m.material as THREE.MeshBasicMaterial).map;
    if (m.isMesh && !tag) {
      const put = (mat: THREE.Matrix4, col?: number): void => {
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        if (col !== undefined || !g.attributes.color) g = paint(g, col ?? (m.material as THREE.MeshStandardMaterial).color.getHex());
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
        list.push(g.applyMatrix4(mat));
      };
      const w = m4.multiplyMatrices(inv, o.matrixWorld).clone();
      if (im.isInstancedMesh) {
        const q = new THREE.Matrix4();
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, q);
          if (im.instanceColor) im.getColorAt(i, TC);
          put(w.clone().multiply(q), im.instanceColor ? TC.getHex() : undefined);
        }
      } else put(w);
    }
    for (const k of o.children) walk(k);
  };
  walk(root);
  return join(list);
}

/** root 아래의 모양·인스턴스 버퍼를 버린다(굳힌 뒤 원래 것을 치울 때) */
export function dropTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    const mat = m.material as THREE.MeshBasicMaterial;
    if (mat.map) {
      mat.map.dispose();
      mat.dispose();
    }
  });
  root.removeFromParent();
}

// ───────── 나무 인형 ─────────

const ARM: V2 = [0.3, 0.29];
const LEG: V2 = [0.42, 0.42];

/** 두 마디 팔다리의 꺾이는 자리. pole = 꺾이는 쪽. 닿지 못하면 끝을 당겨 온다 */
function bend(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, mid: THREE.Vector3): void {
  const d = t.clone().sub(a);
  let L = d.length();
  const most = (l1 + l2) * 0.999;
  if (L > most) {
    d.multiplyScalar(most / L);
    L = most;
    t.copy(a).add(d);
  }
  d.divideScalar(L);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const n = pole.clone().addScaledVector(d, -pole.dot(d));
  if (n.lengthSq() < 1e-8) n.set(0, -1, 0);
  mid.copy(a).addScaledVector(d, x).addScaledVector(n.normalize(), h);
}

export interface DollPose {
  /** 엉덩이 가운데 */
  hip: V3;
  /** 앞(−z 를 보는 쪽)으로 숙인 각 */
  lean: number;
  /** 왼손·오른손(x 가 작은 쪽이 왼손), 왼발·오른발 */
  hands: [V3, V3];
  feet: [V3, V3];
}

/**
 * 나무 인형 — 부모 좌표에서 −z 를 본다(부모를 돌려 쓴다). 몸통 1 + 팔다리 막대 무리 1 + 마디 공 무리 1 = 그리기 호출 셋.
 * k = 크기 배수(1 = 사람 크기쯤), robe = 옷 색. 닿지 못한 손은 miss 에 모자란 거리가 남는다(검증용).
 */
export class Doll {
  private body: THREE.Group;
  private rods: THREE.InstancedMesh;
  private dots: THREE.InstancedMesh;
  miss = 0;
  readonly parts: THREE.Object3D[];
  constructor(parent: THREE.Object3D, c: Ctx, private k: number, robe: number, private stand = false) {
    const m = c.P.get('craft:doll', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }));
    this.body = new THREE.Group();
    const geo = join([
      paint(lathe([[0.0001, -0.07], [0.13, -0.06], [0.15, 0.02], [0.125, 0.16], [0.14, 0.32], [0.155, 0.43], [0.11, 0.49], [0.045, 0.51], [0.0001, 0.512]], 24).scale(1.12, 1, 0.8), robe),
      paint(coneY(0.04, 0.045, 0.1, 0, 0.55, 0, 16), COL.skin),
      paint(ball(0.1, 0, 0.68, 0, 24).scale(0.92, 1, 0.98), COL.skin),
      paint(new THREE.SphereGeometry(0.105, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(0.5).translate(0, 0.683, 0.006), COL.black),
      paint(cylY(0.128, 0.035, 0, 0.13, 0, 24).scale(1.12, 1, 0.82), COL.indigo)
    ]).scale(k, k, k);
    this.body.add(new THREE.Mesh(geo, c.M.vc));
    this.rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12), m, 8);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), m, 12);
    for (const q of [this.rods, this.dots]) q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6 * k, 0), 2.2 * k + 0.4);
    for (let i = 0; i < 8; i++) this.rods.setColorAt(i, TC.setHex(i < 4 ? robe : COL.cream));
    for (let i = 0; i < 12; i++) this.dots.setColorAt(i, TC.setHex([robe, robe, robe, robe, COL.skin, COL.skin, COL.cream, COL.cream, COL.cream, COL.cream, COL.dark, COL.dark][i]!));
    this.parts = [this.body, this.rods, this.dots];
    parent.add(...this.parts);
  }
  set visible(v: boolean) {
    for (const p of this.parts) p.visible = v;
  }
  set(p: DollPose): void {
    const k = this.k;
    this.body.position.set(...p.hip);
    this.body.rotation.x = -p.lean;
    const hip = new THREE.Vector3(...p.hip);
    const rot = new THREE.Euler(-p.lean, 0, 0);
    let ri = 0;
    this.miss = 0;
    const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => {
      const d = b.clone().sub(a);
      const len = Math.max(1e-4, d.length());
      TMP.compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(len)), new THREE.Vector3(r * k, len, r * k));
      this.rods.setMatrixAt(ri++, TMP);
    };
    const dot = (i: number, a: THREE.Vector3, r: number, sz = r, dz = 0): void => {
      TMP.makeScale(r * k, r * k * (sz === r ? 1 : 0.7), sz * k).setPosition(a.x, a.y, a.z + dz * k);
      this.dots.setMatrixAt(i, TMP);
    };
    for (const s of [0, 1]) {
      const sx = s ? 1 : -1;
      const a = new THREE.Vector3(sx * 0.17 * k, 0.43 * k, 0).applyEuler(rot).add(hip);
      const t = new THREE.Vector3(...p.hands[s]!);
      const want = t.clone();
      const mid = new THREE.Vector3();
      bend(a, t, ARM[0] * k, ARM[1] * k, new THREE.Vector3(sx * 0.7, -0.8, 0.35), mid);
      this.miss = Math.max(this.miss, want.distanceTo(t));
      rod(a, mid, 0.046);
      rod(mid, t, 0.036);
      dot(s, a, 0.058);
      dot(2 + s, mid, 0.044);
      dot(4 + s, t, 0.045);
    }
    for (const s of [0, 1]) {
      const sx = s ? 1 : -1;
      const a = new THREE.Vector3(sx * 0.085 * k, 0, 0).add(hip);
      const t = new THREE.Vector3(...p.feet[s]!);
      const mid = new THREE.Vector3();
      bend(a, t, LEG[0] * k, LEG[1] * k, this.stand ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, -0.4), mid);
      rod(a, mid, 0.066);
      rod(mid, t, 0.05);
      dot(6 + s, a, 0.075);
      dot(8 + s, mid, 0.06);
      dot(10 + s, t, 0.052, 0.1, -0.045);
    }
    this.rods.instanceMatrix.needsUpdate = this.dots.instanceMatrix.needsUpdate = true;
  }
}
