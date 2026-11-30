// 435 워런 중앙 배출 터빈 전용 키트 — 상수·바퀴 각·원호 날개 윤곽·물 입자 길(닫힌 식)·화살표
// 설계표 docs/mm507-sheets/435.md 의 「키트 추가」 절 그대로.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K435 = {
  O: [0, 1.7] as V2,
  OMEGA: 0.628319, // rad/s, 시계
  PERIOD: 10,
  TB: 0.5,
  RG: [0.99, 1.3] as V2,
  RW: [0.71, 0.95] as V2,
  QG: [1.3, -0.35854] as V2,
  RGA: 0.35854,
  DAG: 74.5813,
  LG: 0.466702,
  QB: [0.95, 0.31671] as V2,
  RBA: 0.31671,
  DAB: -52.3588,
  LB: 0.28942,
  TH: 0.03,
  AGE: 3.0,
  C_K: [0.153151, 0.278151, 0.403151, 0.028151],
  LANES_Z: [0.0, 0.06],
  ENDS: [0.3, 1.077836, 1.157836, 1.640202, 2.460202]
};

export function state435(t: number): { theta: number } {
  return { theta: -K435.OMEGA * t };
}

/** 날개 원호 중심선 위 13 점(바깥 끝 각 0 기준) 과 바깥쪽 법선 */
function centerline(kind: 'guide' | 'bucket'): { p: V2; n: V2 }[] {
  const g = kind === 'guide';
  const q = g ? K435.QG : K435.QB;
  const R = g ? K435.RGA : K435.RBA;
  const a0 = (g ? 90 : -90) * DEG;
  const da = (g ? K435.DAG : K435.DAB) * DEG;
  const out: { p: V2; n: V2 }[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = a0 + (da * i) / 12;
    out.push({ p: [q[0] + R * Math.cos(a), q[1] + R * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] });
  }
  return out;
}

/** 날개 윤곽 다각형 점(세계 xy, O 기준). 안내: 15° + 22.5°·idx, 바퀴: 18°·idx 돌림 */
export function vaneOutline435(kind: 'guide' | 'bucket', idx: number): V2[] {
  const rot = (kind === 'guide' ? 15 + 22.5 * idx : 18 * idx) * DEG;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const cl = centerline(kind);
  const h = K435.TH / 2;
  const a = cl.map(({ p, n }): V2 => [p[0] + n[0] * h, p[1] + n[1] * h]);
  const b = cl.map(({ p, n }): V2 => [p[0] - n[0] * h, p[1] - n[1] * h]).reverse();
  return [...a, ...b].map(([x, y]): V2 => [x * c - y * s, x * s + y * c]);
}

export function vane435(kind: 'guide' | 'bucket', idx: number): THREE.Shape {
  return shapeFrom(vaneOutline435(kind, idx));
}

const polar = (x: number, y: number): { r: number; deg: number } => ({ r: Math.hypot(x, y), deg: Math.atan2(y, x) / DEG });

/** 물 입자 하나의 위치(통로 k, 나이 age) — r 은 O 에서, phi 는 도(바퀴 로컬이 아니라 세계 기준) */
export function dropPos435(k: number, age: number): { r: number; phi: number; visible: boolean } {
  const E = K435.ENDS;
  const gk = 26.25 + 22.5 * k;
  const wk = 8.831 + 22.5 * k;
  const a = age;
  if (a < 0 || a >= E[4]!) return { r: 0, phi: 0, visible: false };
  if (a < E[0]!) return { r: 1.45 - 0.5 * a, phi: gk, visible: true };
  if (a < E[1]!) {
    const s = 0.6 * (a - E[0]!);
    const al = (90 + (K435.DAG * s) / K435.LG) * DEG;
    const x = K435.QG[0] + K435.RGA * Math.cos(al);
    const y = K435.QG[1] + K435.RGA * Math.sin(al);
    const p = polar(x, y);
    return { r: p.r, phi: p.deg + gk, visible: true };
  }
  if (a < E[2]!) {
    const u = (a - E[1]!) / 0.08;
    return { r: 0.99 - 0.04 * u, phi: 10.831 + 22.5 * k - 2 * u, visible: true };
  }
  const spin = -36 * (a - E[2]!);
  if (a < E[3]!) {
    const s = 0.6 * (a - E[2]!);
    const al = (-90 + (K435.DAB * s) / K435.LB) * DEG;
    const x = K435.QB[0] + K435.RBA * Math.cos(al);
    const y = K435.QB[1] + K435.RBA * Math.sin(al);
    const p = polar(x, y);
    return { r: p.r, phi: wk + spin + p.deg, visible: true };
  }
  return { r: 0.71 - 0.5 * (a - E[3]!), phi: wk + spin + 10, visible: true };
}

/** +x 곧은 화살표, 원점 = 꼬리 */
export function flowArrow435(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const headL = 0.1;
  const shaftL = len - headL;
  const shaft = mesh(new THREE.CylinderGeometry(0.014, 0.014, shaftL, 14), mat);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = shaftL / 2;
  const head = mesh(new THREE.ConeGeometry(0.045, headL, 18), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = shaftL + headL / 2;
  shaft.castShadow = false;
  head.castShadow = false;
  g.add(shaft, head);
  return g;
}

/** 시계 방향 호 화살표(원점 중심, a0 → a1 도, a0 > a1), 머리는 a1 쪽 */
export function arcArrow435(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const headL = 0.14;
  const aEnd = a1Deg * DEG + headL / r;
  const pts: THREE.Vector3[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = a0Deg * DEG + ((aEnd - a0Deg * DEG) * i) / n;
    pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0));
  }
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.017, 10, false), mat);
  tube.castShadow = false;
  const a1 = a1Deg * DEG;
  const tan = new THREE.Vector3(Math.sin(a1), -Math.cos(a1), 0);
  const head = mesh(new THREE.ConeGeometry(0.055, headL, 18), mat);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  const tip = new THREE.Vector3(r * Math.cos(a1), r * Math.sin(a1), 0);
  head.position.copy(tip).addScaledVector(tan, -headL / 2);
  head.castShadow = false;
  g.add(tube, head);
  return g;
}
