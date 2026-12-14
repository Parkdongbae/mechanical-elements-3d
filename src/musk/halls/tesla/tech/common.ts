// 기술 연구실 전시물 공통 도구
import * as THREE from 'three';
import type { Experience } from '../../../types';
import { mergeByMaterial } from '../cars';
import { radialTexture } from '../../../kit/text';

export interface Exhibit {
  object: THREE.Group;
  experience: Experience;
  /** 걷는 동안에도 도는 움직임 */
  tick(dt: number, t: number): void;
}

export const sm = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 값 v 를 목표 to 쪽으로 rate(1/초) 만큼 다가가게 */
export function approach(v: number, to: number, rate: number, dt: number): number {
  const d = to - v;
  const s = rate * dt;
  return Math.abs(d) <= s ? to : v + Math.sign(d) * s;
}

/** 원통 셀 하나(색 띠 + 위 금속 뚜껑 + 양극 돌기) — 지름 d, 길이 h(m) */
export function cellMesh(d: number, h: number, sleeve: THREE.Material, metal: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const r = d / 2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 0.94, 40), sleeve);
  body.position.y = h * 0.47;
  g.add(body);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, h * 0.06, 40), metal);
  cap.position.y = h * 0.97;
  g.add(cap);
  const nub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.4, h * 0.03, 24), metal);
  nub.position.y = h + h * 0.015;
  g.add(nub);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, h * 0.02, 40), metal);
  bottom.position.y = h * 0.01;
  g.add(bottom);
  return g;
}

/** 화살표(원뿔) — +y 방향 */
export function arrowCone(r: number, h: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), mat);
  return m;
}

/** 톱니바퀴 모양(z 방향으로 두께) */
export function gearGeo(teeth: number, rOut: number, depth: number, hole = 0.25): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const rIn = rOut * (1 - 1.6 / teeth) - 0.004;
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ph = i % 4;
    const r = ph === 1 || ph === 2 ? rOut : rIn;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, rOut * hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.12, bevelSize: depth * 0.1, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** 지운 뒤 버리기(체험이 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.removeFromParent();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
  });
}

/**
 * 그리기 호출 줄이기: 성질이 같은 재질(종류·색·금속성·거칠기·발광·그림)을 하나로 모은 뒤 재질별로 메시를 합친다.
 * keep 에 든 물체(움직이는 것)와 그 자손은 건드리지 않는다.
 */
export function mergeAlike(root: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  const keepSet = new Set(keep);
  const canon = new Map<string, THREE.Material>();
  const key = (m: THREE.Material): string => {
    const s = m as THREE.MeshStandardMaterial & THREE.MeshPhysicalMaterial;
    return [m.type, s.color?.getHex(), s.emissive?.getHex(), s.emissiveIntensity, s.metalness, s.roughness, s.clearcoat, s.map?.uuid, s.roughnessMap?.uuid, m.transparent, m.opacity, m.side, s.vertexColors, m.depthWrite].join('|');
  };
  const visit = (o: THREE.Object3D): void => {
    if (keepSet.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material) && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) {
      const k = key(m.material);
      const c = canon.get(k);
      if (c && c !== m.material) {
        (m.material as THREE.Material).dispose();
        m.material = c;
      } else if (!c) canon.set(k, m.material);
    }
    for (const ch of o.children) visit(ch);
  };
  visit(root);
  mergeByMaterial(root, keep);
}

/** 여러 곡선의 흐름 점을 한 번에 그리기(키트 FlowDots 여러 개 대신 — 그리기 호출 절약) */
export class MultiFlow extends THREE.Points {
  private lanes: { curve: THREE.Curve<THREE.Vector3>; len: number; n: number; start: number; speed: number; phase: number; on: boolean }[] = [];
  private tmp = new THREE.Vector3();
  constructor(defs: { curve: THREE.Curve<THREE.Vector3>; count: number; color: number; speed: number }[], size = 0.08) {
    const total = defs.reduce((a, d) => a + d.count, 0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const col = new Float32Array(total * 3);
    let start = 0;
    const c = new THREE.Color();
    const lanes: MultiFlow['lanes'] = [];
    for (const d of defs) {
      c.set(d.color);
      for (let i = 0; i < d.count; i++) col.set([c.r * 1.6, c.g * 1.6, c.b * 1.6], (start + i) * 3);
      lanes.push({ curve: d.curve, len: d.curve.getLength(), n: d.count, start, speed: d.speed, phase: 0, on: true });
      start += d.count;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    super(geo, new THREE.PointsMaterial({ size, map: radialTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }));
    this.lanes = lanes;
    this.frustumCulled = false;
    this.renderOrder = 4;
    this.update(0);
  }
  setOn(i: number, on: boolean): void {
    const l = this.lanes[i];
    if (l) l.on = on;
  }
  setSpeed(i: number, s: number): void {
    const l = this.lanes[i];
    if (l) l.speed = s;
  }
  setColor(i: number, color: number): void {
    const l = this.lanes[i];
    if (!l) return;
    const c = new THREE.Color(color);
    const a = this.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let k = 0; k < l.n; k++) a.setXYZ(l.start + k, c.r * 1.6, c.g * 1.6, c.b * 1.6);
    a.needsUpdate = true;
  }
  update(dt: number): void {
    const pos = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (const l of this.lanes) {
      l.phase = (l.phase + (dt * l.speed) / Math.max(0.01, l.len) + 1) % 1;
      for (let i = 0; i < l.n; i++) {
        if (!l.on) {
          pos.setXYZ(l.start + i, 0, -50, 0);
          continue;
        }
        l.curve.getPointAt((i / l.n + l.phase) % 1, this.tmp);
        pos.setXYZ(l.start + i, this.tmp.x, this.tmp.y, this.tmp.z);
      }
    }
    pos.needsUpdate = true;
  }
}

/**
 * 더 줄이기: 그림 없는 불투명 재질들을 꼭짓점 색으로 구워 재질 하나(금속성 중간)로 만들고 한 메시로 합친다.
 * 발광 재질은 발광색을 색으로 굽는다(빛 묶음은 toneMapped 를 끈 기본 재질로 따로 하나).
 */
export function bakeToOne(root: THREE.Object3D, keep: THREE.Object3D[] = [], o: { metal?: number; rough?: number } = {}): void {
  const keepSet = new Set(keep);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: o.metal ?? 0.55, roughness: o.rough ?? 0.36 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const visit = (obj: THREE.Object3D): void => {
    if (keepSet.has(obj)) return;
    const m = obj as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material) && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) {
      const mat = m.material as THREE.MeshStandardMaterial;
      const plain = (mat.type === 'MeshStandardMaterial' || mat.type === 'MeshPhysicalMaterial') && !mat.map && !mat.transparent && !mat.vertexColors;
      if (plain) {
        const lit = mat.emissiveIntensity > 0.9 && mat.emissive.getHex() !== 0;
        const c = lit ? mat.emissive.clone().multiplyScalar(Math.min(2, mat.emissiveIntensity * 0.45)) : mat.color.clone();
        const n = m.geometry.getAttribute('position').count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
        m.geometry = m.geometry.clone();
        m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
        mat.dispose();
        m.material = lit ? glow : solid;
      }
    }
    for (const ch of obj.children) visit(ch);
  };
  visit(root);
  mergeByMaterial(root, keep);
}
