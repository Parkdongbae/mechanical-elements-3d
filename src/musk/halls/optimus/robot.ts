// 옵티머스 관 — 사람 크기 두 발 로봇 모형(은회색·검정, 로고 없음).
// 관절 구조: 몸통 → 허리 → 목·어깨·팔꿈치·손목, 골반 → 엉덩이·무릎·발목. 모든 마디는 관절 공(검정)과 겹쳐 있어
// 어떤 각도로 꺾어도 몸에서 떨어지거나 뚫고 들어가 보이지 않는다. 두 뼈 역운동학(solveTwoBone)으로 발을 바닥에 박아 둘 수 있다.
// 좌표: 1 = 1 m, 발바닥이 y = 0, 로봇은 +z 를 본다(왼쪽 = +x). 글자는 쓰지 않는다(글은 data.ts).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeStatic } from '../../kit/merge';

export const BODY = {
  ankle: 0.085,
  shin: 0.42,
  thigh: 0.43,
  hipX: 0.1,
  waistUp: 0.115,
  shoulderUp: 0.4,
  shoulderX: 0.205,
  neckUp: 0.5,
  upperArm: 0.3,
  forearm: 0.27
} as const;
/** 엉덩이 관절 높이(서 있을 때) */
export const HIP_Y = BODY.ankle + BODY.shin + BODY.thigh;
/** 몸 전체 키 */
export const HEIGHT = 1.735;

export type JointId = 'neck' | 'shoulder' | 'elbow' | 'wrist' | 'waist' | 'hip' | 'knee' | 'ankle';

export interface AxisDef {
  min: number;
  max: number;
  init: number;
}
/** 관절별 움직이는 방향(자유도) — 각도(°) 범위. 좌우가 있는 관절은 양쪽이 같이(거울처럼) 움직인다 */
export const JOINTS: { id: JointId; pair: boolean; axes: AxisDef[] }[] = [
  { id: 'neck', pair: false, axes: [{ min: -35, max: 40, init: 0 }, { min: -70, max: 70, init: 0 }] },
  { id: 'shoulder', pair: true, axes: [{ min: -60, max: 170, init: 0 }, { min: 0, max: 150, init: 0 }, { min: -60, max: 60, init: 0 }] },
  { id: 'elbow', pair: true, axes: [{ min: 0, max: 145, init: 0 }] },
  { id: 'wrist', pair: true, axes: [{ min: -60, max: 70, init: 0 }, { min: -30, max: 30, init: 0 }] },
  { id: 'waist', pair: false, axes: [{ min: -15, max: 50, init: 0 }, { min: -40, max: 40, init: 0 }] },
  { id: 'hip', pair: true, axes: [{ min: -25, max: 95, init: 0 }, { min: 0, max: 40, init: 0 }, { min: -20, max: 30, init: 0 }] },
  { id: 'knee', pair: true, axes: [{ min: 0, max: 135, init: 0 }] },
  { id: 'ankle', pair: true, axes: [{ min: -25, max: 40, init: 0 }, { min: -18, max: 18, init: 0 }] }
];

const D2R = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

// ───────── 재질 ─────────

export interface RobotMats {
  /** 짙은 은색 덧판(배 마디·등 배터리 덮개) */
  body: THREE.MeshPhysicalMaterial;
  /** 진주빛 은회색 껍데기(팔다리·가슴·머리 덮개) */
  shell: THREE.MeshPhysicalMaterial;
  /** 검정 관절·손가락·뼈대 */
  dark: THREE.MeshStandardMaterial;
  /** 발바닥 고무 */
  sole: THREE.MeshStandardMaterial;
  /** 얼굴 검은 유리 */
  visor: THREE.MeshPhysicalMaterial;
  /** 합친 몸(정점 색으로 은색·검정을 나눔) */
  skin: THREE.MeshPhysicalMaterial;
}

export function robotMats(): RobotMats {
  return {
    body: new THREE.MeshPhysicalMaterial({ color: 0x8d949e, metalness: 0.85, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.4 }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0xe9ecf0, metalness: 0.32, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x16191e, metalness: 0.6, roughness: 0.38, envMapIntensity: 1.2 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0, roughness: 0.9 }),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2 }),
    skin: new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.36, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.5 })
  };
}

// ───────── 모양 만들기 ─────────

type P2 = [number, number];

/** 반지름·높이 윤곽(아래 → 위 순서)을 돌려 깎은 모양 */
function lathe(prof: P2[], seg = 40, smooth = 0): THREE.LatheGeometry {
  let pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  if (smooth > 0) pts = new THREE.SplineCurve(pts).getPoints(smooth).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  return new THREE.LatheGeometry(pts, seg);
}

/** 마디 껍데기: 관절(원점)에서 아래로 off 만큼 떨어져 시작해 len 길이. 양 끝이 둥글고 가운데가 살짝 불룩하며 앞뒤(z)로 sz 만큼 납작하다 */
function pod(off: number, len: number, rTop: number, rBot: number, belly = 0.08, sz = 1): THREE.BufferGeometry {
  const p: P2[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    p.push([rBot * Math.sin(a), -len + rBot * 0.7 * (1 - Math.cos(a))]);
  }
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const y = -len + rBot * 0.7 + t * (len - rBot * 0.7 - rTop * 0.7);
    p.push([rBot + (rTop - rBot) * t + Math.sin(Math.PI * t) * Math.max(rTop, rBot) * belly, y]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (i / n) * (Math.PI / 2);
    p.push([rTop * Math.sin(a), -rTop * 0.7 * (1 - Math.cos(a))]);
  }
  const g = lathe(p, 40);
  g.scale(1, 1, sz);
  g.translate(0, -off, 0);
  return g;
}

/** 마디 속 검정 뼈대(관절에서 다음 관절까지) */
function bone(len: number, r: number, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r * 0.9, len, 16);
  g.translate(0, -len / 2, 0);
  return mesh(g, mat, false);
}

/** 접는 관절(팔꿈치·무릎): x 축 검정 원통 + 양 끝 은색 덮개 */
function hinge(r: number, w: number, mat: THREE.Material, cap: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const c = new THREE.CylinderGeometry(r, r, w, 28, 1);
  c.rotateZ(Math.PI / 2);
  g.add(mesh(c, mat));
  for (const sx of [-1, 1]) {
    const d = new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.008, 24);
    d.rotateZ(Math.PI / 2);
    d.translate((sx * (w + 0.008)) / 2, 0, 0);
    g.add(mesh(d, cap));
  }
  return g;
}

const sphere = (r: number, mat: THREE.Material, w = 22, h = 16): THREE.Mesh => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  return m;
}

// ───────── 손 ─────────

/** 손 자유도 22개의 이름 순서: 손가락 4개 × (뿌리 굽힘, 벌림, 둘째 마디, 끝 마디) + 엄지 4 + 손목 2 */
export const HAND_DOF = 22;

export class HandRig {
  readonly group = new THREE.Group();
  /** 손목 관절(굽힘·꺾임). 손바닥과 손가락이 이 아래에 있다 */
  readonly wrist = new THREE.Group();
  readonly fingers: { mcp: THREE.Group; pip: THREE.Group; dip: THREE.Group }[] = [];
  readonly thumb: { cmc: THREE.Group; mcp: THREE.Group; ip: THREE.Group };
  /** 22개 각도(°). 손가락 i: [4i] 뿌리 굽힘(+ = 쥠), [4i+1] 벌림, [4i+2] 둘째 마디, [4i+3] 끝 마디. 16~19 엄지(손목쪽부터 굽힘·맞섬·둘째·끝), 20 손목 굽힘, 21 손목 꺾임 */
  readonly dof: number[] = new Array<number>(HAND_DOF).fill(0);
  /** 엄지가 있는 쪽(+1 = +x). 손바닥은 +z 를 본다, 손가락은 -y 로 뻗는다 */
  readonly tx: 1 | -1;
  /** 손가락 길이 [첫, 둘째, 끝] */
  readonly fingerLen: number[][] = [];
  readonly palmLen = 0.095;

  constructor(thumbSide: 1 | -1, mats: RobotMats) {
    this.tx = thumbSide;
    const tx = thumbSide;
    this.group.add(this.wrist);
    const { shell, dark } = mats;
    // 손바닥(둥근 상자 + 손등 쪽 껍데기) + 손목 고리
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 6, 16), shell);
    palm.scale.set(1.12, 1, 0.5);
    palm.position.set(0, -0.056, 0);
    this.wrist.add(palm);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.075, 4, 10), dark);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, -0.094, 0.001);
    this.wrist.add(knuckle);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 20), dark);
    cuff.position.y = -0.002;
    this.wrist.add(cuff);

    const lens = [0.074, 0.082, 0.076, 0.062];
    const radii = [0.0105, 0.011, 0.0105, 0.0095];
    const xs = [0.03, 0.01, -0.01, -0.028];
    for (let i = 0; i < 4; i++) {
      const L = lens[i]!;
      const seg = [L * 0.46, L * 0.3, L * 0.24];
      this.fingerLen.push(seg);
      const r = radii[i]!;
      const mcp = new THREE.Group();
      mcp.position.set(tx * xs[i]!, -0.094, 0.002);
      const pip = new THREE.Group();
      const dip = new THREE.Group();
      this.addSegment(mcp, seg[0]!, r, r * 0.92, dark);
      pip.position.y = -seg[0]!;
      this.addSegment(pip, seg[1]!, r * 0.92, r * 0.84, dark);
      dip.position.y = -seg[1]!;
      this.addSegment(dip, seg[2]!, r * 0.84, r * 0.7, dark);
      mcp.add(pip);
      pip.add(dip);
      this.wrist.add(mcp);
      this.fingers.push({ mcp, pip, dip });
    }
    // 엄지(3마디, 뿌리 관절이 2자유도)
    const cmc = new THREE.Group();
    cmc.position.set(tx * 0.038, -0.034, 0.006);
    const mcp = new THREE.Group();
    const ip = new THREE.Group();
    this.addSegment(cmc, 0.042, 0.0135, 0.0118, dark);
    mcp.position.y = -0.042;
    this.addSegment(mcp, 0.034, 0.0118, 0.0108, dark);
    ip.position.y = -0.034;
    this.addSegment(ip, 0.03, 0.0108, 0.0092, dark);
    cmc.add(mcp);
    mcp.add(ip);
    this.wrist.add(cmc);
    this.thumb = { cmc, mcp, ip };
    this.apply();
  }

  /** 마디 하나: 위 끝이 관절. 관절 공을 겹쳐 틈이 안 보이게 한다(공과 마디를 한 모양으로 합쳐 그리기 호출을 줄인다) */
  private addSegment(node: THREE.Group, len: number, rTop: number, rBot: number, mat: THREE.Material, tip?: THREE.Material): void {
    const ball = new THREE.SphereGeometry(((rTop + rBot) / 2) * 1.01, 14, 10);
    const cap = new THREE.CapsuleGeometry((rTop + rBot) / 2, Math.max(0.001, len - rTop - rBot), 4, 10);
    cap.translate(0, -len / 2, 0);
    const g = mergeGeometries([ball, cap], false)!;
    ball.dispose();
    cap.dispose();
    node.add(new THREE.Mesh(g, tip && len < 0.03 ? tip : mat));
  }

  /** 각도 배열 → 관절 회전 */
  apply(): void {
    const d = this.dof;
    const tx = this.tx;
    const fan = [1, 0.35, -0.35, -1];
    this.wrist.rotation.set(-d[20]! * D2R, 0, tx * d[21]! * D2R);
    for (let i = 0; i < 4; i++) {
      const f = this.fingers[i]!;
      f.mcp.rotation.set(-d[4 * i]! * D2R, 0, tx * fan[i]! * (d[4 * i + 1]! + [3, 1, 0, -3][i]!) * D2R);
      f.pip.rotation.x = -d[4 * i + 2]! * D2R;
      f.dip.rotation.x = -d[4 * i + 3]! * D2R;
    }
    // 엄지: 처음에 손바닥에서 살짝 벌어져 있고(25°), 맞섬 값이 커질수록 손바닥 쪽으로 모인다
    this.thumb.cmc.rotation.set(-d[16]! * D2R, tx * -0.5 * d[17]! * D2R, tx * (25 - d[17]!) * D2R);
    this.thumb.mcp.rotation.x = -d[18]! * D2R;
    this.thumb.ip.rotation.x = -d[19]! * D2R;
  }

  /** 쥐기 정도(0 = 편 손, 1 = 꽉 쥔 주먹)에 맞춰 손가락 마디를 한꺼번에 굽힌다. 손목은 건드리지 않는다 */
  setGrip(g: number, o: { fingers?: [number, number, number]; thumb?: [number, number, number, number]; spread?: number } = {}): void {
    const f = o.fingers ?? [78, 98, 62];
    const t = o.thumb ?? [18, 40, 34, 30];
    for (let i = 0; i < 4; i++) {
      const k = i === 0 ? 0.9 : i === 3 ? 1.05 : 1;
      this.dof[4 * i] = f[0] * g * k + 4;
      this.dof[4 * i + 1] = o.spread ?? 0;
      this.dof[4 * i + 2] = f[1] * g * k + 6;
      this.dof[4 * i + 3] = f[2] * g * k + 4;
    }
    this.dof[16] = t[0] * g;
    this.dof[17] = t[1] * g;
    this.dof[18] = t[2] * g + 4;
    this.dof[19] = t[3] * g + 4;
    this.apply();
  }
}

/** 몸에 붙는 작은 손: 편안히 쥔 모양으로 굳혀 그리기 호출을 줄인다 */
function staticHand(side: 1 | -1, mats: RobotMats, palmForward = false): THREE.Group {
  // side +1 = 왼손. 기본은 손바닥이 몸 안쪽을 보고 엄지가 앞(+z)을 본다. palmForward 면 손바닥 +z 그대로(팔 끝 방향을 코드가 정한다)
  const h = new HandRig(side === 1 ? 1 : -1, mats);
  h.setGrip(palmForward ? 0.22 : 0.32, { spread: 3 });
  const g = new THREE.Group();
  g.add(h.group);
  if (!palmForward) h.group.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
  mergeStatic(h.group);
  return g;
}

/** node 아래(keep 에 든 마디는 빼고) 메시를 정점 색(재질 색)을 담아 하나로 합친다. skip 재질은 그대로 둔다 */
function mergeTinted(node: THREE.Object3D, keep: Set<THREE.Object3D>, mat: THREE.Material, skip: THREE.Material): void {
  node.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  const drop: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D): void => {
    if (o !== node && keep.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.material !== skip && !Array.isArray(m.material)) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.getAttribute('position'));
      if (!src.getAttribute('normal')) src.computeVertexNormals();
      g.setAttribute('normal', src.getAttribute('normal'));
      const n = g.getAttribute('position').count;
      const c = (m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1);
      const vc = (m.material as THREE.MeshStandardMaterial).vertexColors ? src.getAttribute('color') : undefined;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        col[i * 3] = c.r * (vc ? vc.getX(i) : 1);
        col[i * 3 + 1] = c.g * (vc ? vc.getY(i) : 1);
        col[i * 3 + 2] = c.b * (vc ? vc.getZ(i) : 1);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      geos.push(g);
      drop.push(m);
    }
    for (const ch of [...o.children]) visit(ch);
  };
  visit(node);
  if (geos.length === 0) return;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return;
  for (const m of drop) {
    m.removeFromParent();
    m.geometry.dispose();
  }
  // 비어 버린 무리(손 무리 등)는 그대로 둬도 그리지 않는다
  const out = new THREE.Mesh(merged, mat);
  out.castShadow = true;
  node.add(out);
}

// ───────── 두 뼈 역운동학 ─────────

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();

/** node 의 세계 방향을 q 로 맞춘다(부모의 세계 변환이 갱신돼 있어야 한다) */
export function setWorldQuaternion(node: THREE.Object3D, q: THREE.Quaternion): void {
  node.parent!.getWorldQuaternion(_pq);
  node.quaternion.copy(_pq.invert()).multiply(q);
}

/**
 * 뿌리 관절(엉덩이·어깨) → 가운데 관절(무릎·팔꿈치) → 끝 관절(발목·손목)을 세계 좌표 target 에 맞춘다.
 * hint = 가운데 관절이 튀어나올 쪽(세계 방향). flexSign +1 이면 가운데 관절의 x 회전이 +(무릎, 뒤로 꺾임), -1 이면 -(팔꿈치, 앞으로 꺾임).
 * 끝 관절의 방향은 건드리지 않는다. 닿을 수 없으면 가장 가까이까지 뻗는다. 돌려주는 값 = 실제 끝 관절까지 거리.
 */
export function solveTwoBone(root: THREE.Object3D, mid: THREE.Object3D, a: number, b: number, target: THREE.Vector3, hint: THREE.Vector3, flexSign: 1 | -1): number {
  const parent = root.parent!;
  parent.updateWorldMatrix(true, false);
  const p0 = _a.copy(root.position).applyMatrix4(parent.matrixWorld);
  const D = _b.subVectors(target, p0);
  const rawD = D.length();
  const d = clamp(rawD, Math.abs(a - b) + 1e-3, a + b - 1e-4);
  D.normalize();
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const hp = _c.copy(hint).addScaledVector(D, -hint.dot(D));
  if (hp.lengthSq() < 1e-8) hp.set(0, 0, 1).addScaledVector(D, -D.z);
  hp.normalize();
  const dirM = _d.copy(D).multiplyScalar(cosA).addScaledVector(hp, sinA).normalize();
  // 위 마디의 좌표축: -y = 아래 마디 방향, z = 꺾이는 평면 안에서 dirM 에 수직인 쪽
  const zc = new THREE.Vector3().copy(hint).addScaledVector(dirM, -hint.dot(dirM));
  if (zc.lengthSq() < 1e-8) zc.copy(hp);
  zc.normalize();
  if (flexSign < 0) zc.negate();
  const yAxis = new THREE.Vector3().copy(dirM).negate();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zc).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  _m.makeBasis(xAxis, yAxis, zAxis);
  _q.setFromRotationMatrix(_m);
  setWorldQuaternion(root, _q);
  const cosG = clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1);
  const flex = Math.PI - Math.acos(cosG);
  mid.rotation.set(flexSign * flex, 0, 0);
  return rawD;
}

// ───────── 로봇 ─────────

export class RobotRig {
  /** 원점 = 두 발 가운데 바닥. +z 를 본다 */
  readonly root = new THREE.Group();
  readonly pelvis = new THREE.Group();
  readonly waist = new THREE.Group();
  readonly neck = new THREE.Group();
  /** 왼쪽(+x) = 0, 오른쪽 = 1 */
  readonly shoulder: THREE.Group[] = [];
  readonly elbow: THREE.Group[] = [];
  readonly wristNode: THREE.Group[] = [];
  readonly hip: THREE.Group[] = [];
  readonly knee: THREE.Group[] = [];
  readonly ankle: THREE.Group[] = [];
  readonly mats: RobotMats;
  /** 전시용으로 지금 자세 그대로 굳혀 합친다(얼굴 유리 + 몸 = 그리기 호출 2개). 그 뒤로는 관절을 움직일 수 없다 */
  freeze(): void {
    mergeTinted(this.root, new Set(), this.mats.skin, this.mats.visor);
    mergeStatic(this.root, this.root.children.filter((c) => (c as THREE.Mesh).material === this.mats.skin));
  }
  /** 슬라이더 기준 각도(°) */
  readonly angles: Record<JointId, number[]> = {} as Record<JointId, number[]>;

  constructor(mats: RobotMats = robotMats(), opts: { palmForward?: boolean } = {}) {
    this.mats = mats;
    const { body, shell, dark, visor } = mats;
    for (const j of JOINTS) this.angles[j.id] = j.axes.map((a) => a.init);

    this.root.add(this.pelvis);
    this.pelvis.position.y = HIP_Y;
    // 골반: 아래로 좁아지는 껍데기(앞뒤로 납작) + 가랑이 검정 관절 덮개
    const pg = lathe([[0, -0.075], [0.06, -0.072], [0.115, -0.045], [0.152, 0.0], [0.166, 0.05], [0.158, 0.09], [0.12, 0.105], [0, 0.108]], 48, 40);
    pg.scale(1, 1, 0.7);
    this.pelvis.add(mesh(pg, shell));
    const crotch = sphere(0.06, dark, 18, 12);
    crotch.scale.set(1.1, 0.8, 0.9);
    crotch.position.y = -0.06;
    this.pelvis.add(crotch);

    // 허리 관절(검정 마디가 드러난 배) → 가슴 껍데기
    this.pelvis.add(this.waist);
    this.waist.position.y = BODY.waistUp;
    const abd = lathe([[0, -0.08], [0.082, -0.08], [0.09, -0.02], [0.094, 0.06], [0.1, 0.15], [0, 0.15]], 36);
    abd.scale(1, 1, 0.74);
    this.waist.add(mesh(abd, dark));
    for (const [y, r] of [[-0.005, 0.094], [0.045, 0.097], [0.095, 0.101]] as const) {
      const ring = new THREE.TorusGeometry(r, 0.011, 8, 40);
      ring.rotateX(Math.PI / 2);
      ring.scale(1, 1, 0.76);
      ring.translate(0, y, 0);
      this.waist.add(mesh(ring, body));
    }
    const chestProf: P2[] = [
      [0, 0.125],
      [0.1, 0.128],
      [0.128, 0.15],
      [0.148, 0.22],
      [0.166, 0.3],
      [0.176, 0.37],
      [0.17, 0.425],
      [0.145, 0.468],
      [0.1, 0.497],
      [0.055, 0.51],
      [0, 0.513]
    ];
    const cg = lathe(chestProf, 64, 60);
    cg.scale(1, 1, 0.64);
    this.waist.add(mesh(cg, shell));
    // 가슴 아래 테두리 검정 띠, 목 둘레 고리
    const hem = new THREE.TorusGeometry(0.118, 0.012, 8, 48);
    hem.rotateX(Math.PI / 2);
    hem.scale(1, 1, 0.66);
    hem.translate(0, 0.136, 0);
    this.waist.add(mesh(hem, dark));
    const collar = new THREE.TorusGeometry(0.05, 0.014, 8, 32);
    collar.rotateX(Math.PI / 2);
    collar.translate(0, 0.5, 0);
    this.waist.add(mesh(collar, dark));
    // 등 배터리 덮개(짙은 은색 둥근 판)
    const pack = new RoundedBoxGeometry(0.25, 0.27, 0.06, 4, 0.025);
    pack.translate(0, 0.31, -0.098);
    this.waist.add(mesh(pack, body));
    // 가슴 앞 가는 홈(가운데 세로줄)
    const seam = new THREE.BoxGeometry(0.006, 0.26, 0.006);
    seam.translate(0, 0.3, 0.113);
    this.waist.add(mesh(seam, dark, false));

    // 목 관절 → 머리(헬멧 껍데기 + 앞의 검은 유리 얼굴)
    this.waist.add(this.neck);
    this.neck.position.y = BODY.neckUp;
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.08, 18), dark);
    neckMesh.position.y = 0.025;
    this.neck.add(neckMesh);
    const headProf: P2[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI;
      headProf.push([0.084 * Math.sin(a) * (1 - 0.12 * Math.max(0, -Math.cos(a))), 0.114 - 0.11 * Math.cos(a)]);
    }
    const hg = lathe(headProf, 48);
    hg.scale(1, 1, 1.1);
    hg.translate(0, 0.012, -0.004);
    this.neck.add(mesh(hg, shell));
    // 얼굴: 머리 앞쪽을 덮는 검은 유리(머리보다 살짝 크다)
    const face = new THREE.SphereGeometry(1, 40, 24, Math.PI / 2 - 1.0, 2.0, 0.62, 1.5);
    face.scale(0.0865, 0.1, 0.0955);
    face.translate(0, 0.124, -0.002);
    this.neck.add(mesh(face, visor, false));

    // 팔 두 개
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const sh = new THREE.Group();
      sh.position.set(s * BODY.shoulderX, BODY.shoulderUp, 0);
      sh.rotation.order = 'ZXY';
      this.waist.add(sh);
      // 어깨 덮개(몸통에 붙어 있다)
      const capG = new THREE.SphereGeometry(0.074, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
      capG.scale(1, 0.9, 0.95);
      capG.translate(s * BODY.shoulderX, BODY.shoulderUp + 0.006, 0);
      this.waist.add(mesh(capG, shell));
      sh.add(sphere(0.06, dark, 20, 14));
      sh.add(bone(BODY.upperArm, 0.03, dark));
      sh.add(mesh(pod(0.046, BODY.upperArm - 0.05, 0.056, 0.046, 0.08, 0.92), shell));
      const el = new THREE.Group();
      el.position.y = -BODY.upperArm;
      sh.add(el);
      el.add(hinge(0.042, 0.088, dark, shell));
      el.add(bone(BODY.forearm, 0.026, dark));
      el.add(mesh(pod(0.042, BODY.forearm - 0.04, 0.052, 0.034, 0.14, 0.9), shell));
      const wr = new THREE.Group();
      wr.position.y = -BODY.forearm;
      wr.rotation.order = 'XZY';
      el.add(wr);
      wr.add(sphere(0.03, dark, 14, 10));
      wr.add(staticHand(s as 1 | -1, mats, opts.palmForward));
      this.shoulder.push(sh);
      this.elbow.push(el);
      this.wristNode.push(wr);
    }

    // 다리 두 개
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const hp = new THREE.Group();
      hp.position.set(s * BODY.hipX, 0, 0);
      hp.rotation.order = 'ZXY';
      this.pelvis.add(hp);
      // 엉덩이 관절: 옆으로 누운 검정 구동기 통 + 공
      const hj = new THREE.CylinderGeometry(0.066, 0.066, 0.1, 28);
      hj.rotateZ(Math.PI / 2);
      hj.translate(s * 0.03, 0, 0);
      hp.add(mesh(hj, dark));
      hp.add(bone(BODY.thigh, 0.042, dark));
      hp.add(mesh(pod(0.065, BODY.thigh - 0.12, 0.084, 0.062, 0.1, 0.94), shell));
      const kn = new THREE.Group();
      kn.position.y = -BODY.thigh;
      hp.add(kn);
      kn.add(hinge(0.052, 0.112, dark, shell));
      // 무릎 덮개(정강이와 함께 돈다)
      const kc = new THREE.SphereGeometry(0.05, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      kc.rotateX(Math.PI / 2);
      kc.scale(1, 1.15, 0.55);
      kc.translate(0, -0.012, 0.04);
      kn.add(mesh(kc, shell));
      kn.add(bone(BODY.shin, 0.032, dark));
      kn.add(mesh(pod(0.07, BODY.shin - 0.135, 0.064, 0.044, 0.08, 0.9), shell));
      // 종아리 뒤 구동기 막대 두 개
      for (const dx of [-0.022, 0.022]) {
        const rod = new THREE.CylinderGeometry(0.011, 0.011, 0.25, 10);
        rod.translate(dx, -0.19, -0.048);
        kn.add(mesh(rod, dark));
      }
      const an = new THREE.Group();
      an.position.y = -BODY.shin;
      an.rotation.order = 'ZXY';
      kn.add(an);
      an.add(sphere(0.044, dark, 16, 12));
      // 발: 옆모습 윤곽을 밀어 만든 껍데기 + 고무 바닥(발바닥 = 발목 아래 BODY.ankle)
      const fp = new THREE.Shape();
      fp.moveTo(-0.075, -0.068);
      fp.lineTo(0.15, -0.068);
      fp.quadraticCurveTo(0.185, -0.066, 0.18, -0.045);
      fp.quadraticCurveTo(0.17, -0.03, 0.12, -0.026);
      fp.quadraticCurveTo(0.05, -0.02, 0.025, 0.012);
      fp.lineTo(-0.045, 0.012);
      fp.quadraticCurveTo(-0.08, 0.0, -0.08, -0.03);
      fp.lineTo(-0.075, -0.068);
      const fg = new THREE.ExtrudeGeometry(fp, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 });
      fg.translate(0, 0, -0.035);
      fg.rotateY(-Math.PI / 2);
      an.add(mesh(fg, shell));
      const sg = new RoundedBoxGeometry(0.098, 0.02, 0.272, 2, 0.008);
      sg.translate(0, -BODY.ankle + 0.01, 0.052);
      an.add(mesh(sg, dark, false));
      this.hip.push(hp);
      this.knee.push(kn);
      this.ankle.push(an);
    }
    // 마디마다 같은 재질끼리 합쳐 그리기 호출을 줄인다(아래 관절 무리는 그대로 둔다)
    const bones: THREE.Object3D[] = [this.pelvis, this.waist, this.neck, ...this.shoulder, ...this.elbow, ...this.hip, ...this.knee, ...this.ankle];
    // 마디 하나 = 그리기 호출 하나: 은색·검정·짙은 은색을 정점 색으로 담아 한 재질(skin)로 합친다(얼굴 유리만 따로)
    const boneSet = new Set<THREE.Object3D>([...bones, ...this.wristNode]);
    for (const b of [...bones, ...this.wristNode]) mergeTinted(b, boneSet, mats.skin, visor);
    this.applyAngles();
  }

  /** 몸이 바닥에서 뜨거나 파묻히지 않게: 가장 낮은 곳이 이 로봇을 올려 둔 면(부모의 원점 높이)에 닿도록 높이를 맞춘다(앉거나 숙이면 그만큼 내려간다) */
  settleOnFloor(): void {
    this.root.position.y = 0;
    this.root.updateMatrixWorld(true);
    const base = this.root.parent ? this.root.parent.getWorldPosition(new THREE.Vector3()).y : 0;
    const box = new THREE.Box3().setFromObject(this.root);
    this.root.position.y = base - box.min.y;
  }

  /** 슬라이더 각도로 관절을 돌린다(좌우 같이). 오른쪽·왼쪽은 거울처럼 */
  applyAngles(): void {
    const A = this.angles;
    this.neck.rotation.set(A.neck[0]! * D2R, A.neck[1]! * D2R, 0);
    this.waist.rotation.set(A.waist[0]! * D2R, A.waist[1]! * D2R, 0);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      this.shoulder[i]!.rotation.set(-A.shoulder[0]! * D2R, s * A.shoulder[2]! * D2R, s * A.shoulder[1]! * D2R);
      this.elbow[i]!.rotation.set(-A.elbow[0]! * D2R, 0, 0);
      this.wristNode[i]!.rotation.set(-A.wrist[0]! * D2R, 0, s * A.wrist[1]! * D2R);
      this.hip[i]!.rotation.set(-A.hip[0]! * D2R, s * A.hip[2]! * D2R, s * A.hip[1]! * D2R);
      this.knee[i]!.rotation.set(A.knee[0]! * D2R, 0, 0);
      this.ankle[i]!.rotation.set(A.ankle[0]! * D2R, 0, s * A.ankle[1]! * D2R);
    }
  }

  setAngle(id: JointId, axis: number, deg: number): void {
    this.angles[id][axis] = deg;
    this.applyAngles();
  }

  resetAngles(): void {
    for (const j of JOINTS) this.angles[j.id] = j.axes.map((a) => a.init);
    this.applyAngles();
  }

  /** 관절 하나의 세계 위치(표시 빛 점용) — 짝이 있으면 왼쪽(0)·오른쪽(1) */
  jointNodes(id: JointId): THREE.Object3D[] {
    switch (id) {
      case 'neck':
        return [this.neck];
      case 'waist':
        return [this.waist];
      case 'shoulder':
        return this.shoulder;
      case 'elbow':
        return this.elbow;
      case 'wrist':
        return this.wristNode;
      case 'hip':
        return this.hip;
      case 'knee':
        return this.knee;
      case 'ankle':
        return this.ankle;
    }
  }

  /** 다리 역운동학: 발목을 root 좌표 target 에, 발 방향을 root 기준 yaw 로 */
  ikLeg(i: number, ankleRoot: THREE.Vector3, footYaw: number, fwdRoot: THREE.Vector3): number {
    this.root.updateWorldMatrix(true, true);
    const rq = this.root.getWorldQuaternion(new THREE.Quaternion());
    const target = this.root.localToWorld(ankleRoot.clone());
    const hint = fwdRoot.clone().applyQuaternion(rq);
    const r = solveTwoBone(this.hip[i]!, this.knee[i]!, BODY.thigh, BODY.shin, target, hint, 1);
    this.knee[i]!.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), footYaw).premultiply(rq);
    setWorldQuaternion(this.ankle[i]!, q);
    return r;
  }

  /** 팔 역운동학: 손목을 root 좌표 target 에. hand = 손목 마디의 root 기준 방향(쿼터니언) 또는 yaw(rad) */
  ikArm(i: number, wristRoot: THREE.Vector3, hand: THREE.Quaternion | number = 0): number {
    this.root.updateWorldMatrix(true, true);
    const rq = this.root.getWorldQuaternion(new THREE.Quaternion());
    const s = i === 0 ? 1 : -1;
    const target = this.root.localToWorld(wristRoot.clone());
    const hint = new THREE.Vector3(s * 0.45, -0.55, -0.7).applyQuaternion(rq);
    const r = solveTwoBone(this.shoulder[i]!, this.elbow[i]!, BODY.upperArm, BODY.forearm, target, hint, -1);
    this.elbow[i]!.updateWorldMatrix(true, false);
    const q = (typeof hand === 'number' ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hand) : hand.clone()).premultiply(rq);
    setWorldQuaternion(this.wristNode[i]!, q);
    return r;
  }

  /** 어깨 관절의 root 좌표 위치(허리가 돌거나 굽은 뒤) */
  shoulderPos(i: number, out = new THREE.Vector3()): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    this.shoulder[i]!.getWorldPosition(out);
    return this.root.worldToLocal(out);
  }

  dispose(): void {
    const geos = new Set<THREE.BufferGeometry>();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
    });
    geos.forEach((g) => g.dispose());
    this.mats.body.dispose();
    this.mats.shell.dispose();
    this.mats.dark.dispose();
    this.mats.sole.dispose();
    this.mats.visor.dispose();
    this.mats.skin.dispose();
  }
}

/** 큰 손 모형(확대용) 만들기 — 재질은 새로 */
export function bigHand(mats: RobotMats = robotMats()): HandRig {
  return new HandRig(1, mats);
}
