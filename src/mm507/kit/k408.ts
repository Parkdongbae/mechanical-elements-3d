// 408 원점 모으기 자(센트로리니어드) 전용 키트 — 상수·닫힌 식 운동(state408)·기구 그룹·그은 선 띠·점선·핀.
// 설계표 docs/mm507-sheets/408.md 의 치수 그대로. 제도판 틀은 모델에서 직접 만든다.
import * as THREE from 'three';
import { brass, paint, steel } from '../../models/materials';
import { annularSector, extrude, lathe, mesh, rodProfile, shapeFrom, type V2 } from '../../models/parts/geom';
import { ss } from './k322';
import { markPin } from './mm';

const D2R = Math.PI / 180;

export const K408 = {
  V: [-1.75, 0.27] as [number, number],
  C: [-1.25, 0.27] as [number, number],
  R: 0.5,
  P1: [-0.81699, 0.02] as [number, number],
  P2: [-0.81699, 0.52] as [number, number],
  LEG_ANG: 105 * D2R,
  LEG_S: [0.06, 0.42] as [number, number],
  LEG_O: [0.014, 0.074] as [number, number],
  BLADE_X: [0.03, 2.35] as [number, number],
  BLADE_Z: [0.008, 0.068] as [number, number],
  PH: [-12, -6, 0, 6, 12] as number[],
  PERIOD: 12,
  S0: 1.0, // 선 시작(J 에서 거리)
  S1: 2.25, // 선 끝
  Y_LINE0: 0.222,
  Y_LINE1: 0.226
} as const;

export interface State408 {
  phi: number; // 관절 각(°)
  beta: number; // 날 기울기(°)
  J: [number, number];
  k: number;
  s: number;
  penUp: number;
  drawing: boolean;
  extOpacity: number;
  pen: [number, number]; // 연필 끝 세계 (x, z)
  done: number; // 다 그은 선 수
  fade: number; // 선 불투명도
  partial: number; // 지금 긋는 선 번호(없으면 -1)
}

export function jointAt408(phiDeg: number): [number, number] {
  const p = phiDeg * D2R;
  return [K408.C[0] + K408.R * Math.cos(p), K408.C[1] + K408.R * Math.sin(p)];
}

/** 선 k 의 s 자리 세계 점 */
export function linePt408(k: number, s: number): [number, number] {
  const phi = K408.PH[k]!;
  const J = jointAt408(phi);
  const b = (phi / 2) * D2R;
  return [J[0] + s * Math.cos(b), J[1] + s * Math.sin(b)];
}

export function state408(t: number): State408 {
  const P = K408.PERIOD;
  const u = ((t % P) + P) % P;
  const PH = K408.PH;
  const k = Math.min(4, Math.floor(u / 2));
  const w = u - 2 * k;
  const prev = k === 0 ? PH[4]! : PH[k - 1]!;
  let phi = PH[k]!;
  let s: number = K408.S0;
  let penUp = 0;
  let drawing = false;
  let partial = -1;
  let done = k;
  let penOverride: [number, number] | null = null;
  if (u >= 10) {
    phi = PH[4]!;
    s = K408.S1;
    penUp = 0.1;
    done = 5;
  } else if (w < 0.8) {
    const e = ss(w / 0.8);
    phi = prev + (PH[k]! - prev) * e;
    penUp = 0.1;
    const a = linePt408(k === 0 ? 4 : k - 1, K408.S1);
    const b = linePt408(k, K408.S0);
    penOverride = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  } else if (w < 0.9) {
    penUp = 0.1 * (1 - ss((w - 0.8) / 0.1));
  } else if (w < 1.8) {
    s = K408.S0 + (K408.S1 - K408.S0) * ss((w - 0.9) / 0.9);
    drawing = true;
    partial = k;
  } else {
    s = K408.S1;
    penUp = 0.1 * ss((w - 1.8) / 0.2);
    done = k + 1;
  }
  const J = jointAt408(phi);
  const beta = phi / 2;
  const pen: [number, number] = penOverride ?? [J[0] + s * Math.cos(beta * D2R), J[1] + s * Math.sin(beta * D2R)];
  let extOpacity = 0;
  if (u >= 10 && u < 11) extOpacity = ss(u - 10);
  else if (u >= 11) extOpacity = 1;
  let fade = 1;
  if (u >= 11.5) fade = 1 - ss((u - 11.5) / 0.5);
  extOpacity *= fade;
  return { phi, beta, J, k, s, penUp, drawing, extOpacity, pen, done, fade, partial };
}

// ───────────── 상자 위치 배열(납작 띠·점선용) ─────────────

type V3 = [number, number, number];

/** 두 점 p0→p1 을 잇는 폭 w 의 띠 상자(y0~y1)를 arr 에 삼각형으로 더한다(바깥이 앞면) */
export function stripInto408(arr: number[], p0: [number, number], p1: [number, number], w: number, y0: number, y1: number): void {
  const dx = p1[0] - p0[0];
  const dz = p1[1] - p0[1];
  const L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (w / 2);
  const nz = (dx / L) * (w / 2);
  const c: V3[] = [
    [p0[0] + nx, y0, p0[1] + nz],
    [p1[0] + nx, y0, p1[1] + nz],
    [p1[0] - nx, y0, p1[1] - nz],
    [p0[0] - nx, y0, p0[1] - nz],
    [p0[0] + nx, y1, p0[1] + nz],
    [p1[0] + nx, y1, p1[1] + nz],
    [p1[0] - nx, y1, p1[1] - nz],
    [p0[0] - nx, y1, p0[1] - nz]
  ];
  const mid: V3 = [(p0[0] + p1[0]) / 2, (y0 + y1) / 2, (p0[1] + p1[1]) / 2];
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  for (const f of faces) {
    const q = f.map((i) => c[i]!);
    const a = q[0]!;
    const b = q[1]!;
    const d = q[2]!;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const fc = [(a[0] + d[0]) / 2 - mid[0], (a[1] + d[1]) / 2 - mid[1], (a[2] + d[2]) / 2 - mid[2]];
    if (n[0]! * fc[0]! + n[1]! * fc[1]! + n[2]! * fc[2]! < 0) q.reverse();
    for (const tri of [[0, 1, 2], [0, 2, 3]]) for (const i of tri) arr.push(q[i]![0], q[i]![1], q[i]![2]);
  }
}

export function geoFromPos408(arr: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((arr.length / 3) * 2).fill(0), 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

/** p0→p1 점선 띠(선 dash, 틈 gap)를 arr 에 */
export function dashesInto408(arr: number[], p0: [number, number], p1: [number, number], dash: number, gap: number, w: number, y0: number, y1: number): void {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const ux = (p1[0] - p0[0]) / L;
  const uz = (p1[1] - p0[1]) / L;
  for (let s = 0; s < L - 1e-6; s += dash + gap) {
    const e = Math.min(L, s + dash);
    stripInto408(arr, [p0[0] + ux * s, p0[1] + uz * s], [p0[0] + ux * e, p0[1] + uz * e], w, y0, y1);
  }
}

function drawnLinePos408(st: State408 | null): number[] {
  const arr: number[] = [];
  for (let k = 0; k < 5; k++) {
    const a = linePt408(k, K408.S0);
    let b: [number, number];
    if (st === null || k < st.done) b = linePt408(k, K408.S1);
    else if (k === st.partial) b = linePt408(k, st.s);
    else b = [a[0], a[1]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) b = [a[0] + 1e-4, a[1]];
    stripInto408(arr, a, b, 0.008, K408.Y_LINE0, K408.Y_LINE1);
  }
  return arr;
}

/** 그은 선 띠 — 다섯 선 상자를 한 메시에. 위치 배열을 매 프레임 고쳐 쓴다 */
export function drawnLines408(): THREE.Mesh {
  const m = mesh(geoFromPos408(drawnLinePos408(null)), paint(0x1e3a8a));
  m.name = 'drawnLines';
  m.castShadow = false;
  m.frustumCulled = false;
  (m.material as THREE.MeshPhysicalMaterial).transparent = true;
  return m;
}

/** 지금 상태로 그은 선 위치 갱신(안 그은 선은 한 점으로 접음) */
export function updateDrawnLines408(m: THREE.Mesh, st: State408): void {
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  pos.set(drawnLinePos408(st));
  pos.needsUpdate = true;
  m.geometry.computeVertexNormals();
  m.geometry.computeBoundingSphere();
  (m.material as THREE.MeshPhysicalMaterial).opacity = st.fade;
}

// ───────────── 기구(로컬, 원점 = 관절 중심, 그룹 y 0.243) ─────────────

const U1: V2 = [Math.cos(-K408.LEG_ANG), Math.sin(-K408.LEG_ANG)];
const U2: V2 = [Math.cos(K408.LEG_ANG), Math.sin(K408.LEG_ANG)];

/** 다리 네 점(로컬 xz) — 위 다리는 u1·n1, 아래 다리는 u2·n2 */
export function legPts408(upper: boolean): [number, number][] {
  const u = upper ? U1 : U2;
  const n: V2 = upper ? [-0.9659, 0.2588] : [-0.9659, -0.2588];
  const [s0, s1] = K408.LEG_S;
  const [o0, o1] = K408.LEG_O;
  const at = (s: number, o: number): [number, number] => [s * u[0] + o * n[0], s * u[1] + o * n[1]];
  return [at(s0, o0), at(s1, o0), at(s1, o1), at(s0, o1)];
}

function plate(pts: [number, number][], thick: number, yMid: number, mat: THREE.Material): THREE.Mesh {
  const geo = extrude(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), thick, 0.002);
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.y = yMid;
  return m;
}

/** 날·다리 둘·관절판·홈·나사 셋 — 로컬 y 0 = 세계 0.243 */
export function centrolinead408(): THREE.Group {
  const g = new THREE.Group();
  const [bx0, bx1] = K408.BLADE_X;
  const [bz0, bz1] = K408.BLADE_Z;
  const blade = plate([[bx0, bz0], [bx1, bz0], [bx1, bz1], [bx0, bz1]], 0.03, 0, paint(0xb0763a));
  blade.name = 'blade';
  g.add(blade);
  const legU = plate(legPts408(true), 0.03, 0, paint(0x6b8fb3));
  legU.name = 'legUpper';
  const legL = plate(legPts408(false), 0.03, 0, paint(0x6b8fb3));
  legL.name = 'legLower';
  g.add(legU, legL);

  const dsh = new THREE.Shape();
  dsh.absarc(0, 0, 0.11, 0, Math.PI * 2, false);
  const dg = extrude(dsh, 0.012, 0.001);
  dg.rotateX(-Math.PI / 2);
  const disc = mesh(dg, brass());
  disc.name = 'jointDisc';
  disc.position.y = 0.021; // 세계 0.258~0.270
  g.add(disc);

  for (const [a0, a1] of [[110 * D2R, 150 * D2R], [-150 * D2R, -110 * D2R]] as [number, number][]) {
    const gg = extrude(annularSector(0.06, 0.08, a0, a1), 0.002, 0);
    gg.rotateX(-Math.PI / 2);
    const gm = mesh(gg, paint(0x3a2a1e));
    gm.castShadow = false;
    gm.position.y = 0.028; // 세계 0.270~0.272
    g.add(gm);
  }

  const screws: [string, number, number, number][] = [
    ['clampKnob1', -0.0645, -0.0707, 0.022],
    ['clampKnob2', -0.0645, 0.0707, 0.022],
    ['bladeScrew', 0.08, 0.038, 0.016]
  ];
  for (const [name, x, z, r] of screws) {
    const sc = mesh(new THREE.CylinderGeometry(r, r, 0.02, 24), steel());
    sc.name = name;
    sc.position.set(x, 0.037, z); // 세계 0.270~0.290
    g.add(sc);
  }
  return g;
}

/** 핀 — 그룹 원점 (x, 0, z), 몸통 반지름 0.012 y 0.221~0.300(이름 name), 머리 반지름 0.02 y 0.300~0.308 */
export function pin408(name: string): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(lathe(rodProfile(0.012, 0.221, 0.3, 0.0005, 0), 20), steel());
  body.name = name;
  markPin(body);
  g.add(body);
  g.add(mesh(lathe(rodProfile(0.02, 0.3, 0.308, 0.001, 0.001), 24), paint(0xc8553d)));
  return g;
}
