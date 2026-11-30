// 362 비스듬한 홈으로 왕복 이동 전용 키트 — 상수·홈 폭 식·홈 원통 메시·닫힌 식 운동(state362)
// 설계표 docs/mm507-sheets/362.md 의 치수·식 그대로(362.md 「키트 추가」 절).
import * as THREE from 'three';
import { brass, darkSteel } from '../../models/materials';
import { creased, mesh } from '../../models/parts/geom';

export const K362 = {
  ZC: 0.27, // 축 깊이
  YU: 1.35, // 위 축 높이
  YL: 0.82, // 아래 축 높이
  XC: 0.486, // 홈 가운데 x
  A: 0.128, // 홈 진폭
  R: 0.41, // 홈 원통 바깥 반지름
  RB: 0.36, // 홈 바닥 반지름
  HP: 0.028, // 핀 반지름 0.025 + 틈 0.003
  X0: 0.3,
  X1: 0.67,
  PIN_X0: 0.358, // v = 0 일 때 핀 x
  T: 4 // 주기(초)
};

/** 홈 반폭 h(ρ, ψ) — 홈 벽이 핀과 늘 수직 거리 0.028 이 되게 기울기만큼 넓힘 */
export function grooveHalf362(rho: number, psi: number): number {
  const k = (K362.A / rho) * Math.sin(psi);
  return K362.HP * Math.sqrt(1 + k * k);
}

type P3 = [number, number, number];

/** 원통 좌표 점 (x, ρ, ψ) → 그룹 좌표 */
const pt = (x: number, rho: number, psi: number): P3 => [x, rho * Math.cos(psi), rho * Math.sin(psi)];

/** 사각형 조각 목록 → 삼각형(법선이 hint 쪽을 향하게 감는 방향을 칸마다 맞춤) */
function quadsToGeo(quads: P3[][], hint: (c: P3) => P3): THREE.BufferGeometry {
  const pos: number[] = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const push = (a: P3, b: P3, c: P3): void => {
    A.set(...a);
    B.set(...b);
    C.set(...c);
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
    const cen: P3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const h = hint(cen);
    if (n.x * h[0] + n.y * h[1] + n.z * h[2] >= 0) pos.push(...a, ...b, ...c);
    else pos.push(...a, ...c, ...b);
  };
  for (const [p, q, r, s] of quads) {
    push(p!, q!, r!);
    push(p!, r!, s!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return creased(g, 36);
}

const NSEG = 240; // 원통 좌표 각 240 등분(1.5° 간격)
const radial = (c: P3): P3 => [0, c[1], c[2]];

/**
 * 홈 원통(그룹 좌표: 축 = x, 원통 좌표 각 ψ 는 +y 에서 +z 쪽).
 * 반환 그룹 안 메시: 'grooveCylinder'(놋쇠 겉면·끝 판·축 구멍)와 그 자식 'grooveFace'(어두운 홈 바닥·벽 둘).
 */
export function grooveCylinder362(): THREE.Mesh {
  const { X0, X1, XC, A, R, RB } = K362;
  const RH = 0.035; // 축 구멍
  const xg = (psi: number): number => XC - A * Math.cos(psi);
  const left: P3[][] = [];
  const right: P3[][] = [];
  const endA: P3[][] = [];
  const endB: P3[][] = [];
  const bore: P3[][] = [];
  const bottom: P3[][] = [];
  const wallL: P3[][] = [];
  const wallR: P3[][] = [];
  for (let i = 0; i < NSEG; i++) {
    const p0 = (i / NSEG) * Math.PI * 2;
    const p1 = ((i + 1) / NSEG) * Math.PI * 2;
    left.push([pt(X0, R, p0), pt(xg(p0) - grooveHalf362(R, p0), R, p0), pt(xg(p1) - grooveHalf362(R, p1), R, p1), pt(X0, R, p1)]);
    right.push([pt(xg(p0) + grooveHalf362(R, p0), R, p0), pt(X1, R, p0), pt(X1, R, p1), pt(xg(p1) + grooveHalf362(R, p1), R, p1)]);
    bottom.push([
      pt(xg(p0) - grooveHalf362(RB, p0), RB, p0),
      pt(xg(p0) + grooveHalf362(RB, p0), RB, p0),
      pt(xg(p1) + grooveHalf362(RB, p1), RB, p1),
      pt(xg(p1) - grooveHalf362(RB, p1), RB, p1)
    ]);
    wallL.push([
      pt(xg(p0) - grooveHalf362(RB, p0), RB, p0),
      pt(xg(p0) - grooveHalf362(R, p0), R, p0),
      pt(xg(p1) - grooveHalf362(R, p1), R, p1),
      pt(xg(p1) - grooveHalf362(RB, p1), RB, p1)
    ]);
    wallR.push([
      pt(xg(p0) + grooveHalf362(RB, p0), RB, p0),
      pt(xg(p0) + grooveHalf362(R, p0), R, p0),
      pt(xg(p1) + grooveHalf362(R, p1), R, p1),
      pt(xg(p1) + grooveHalf362(RB, p1), RB, p1)
    ]);
    endA.push([pt(X0, RH, p0), pt(X0, R, p0), pt(X0, R, p1), pt(X0, RH, p1)]);
    endB.push([pt(X1, RH, p0), pt(X1, R, p0), pt(X1, R, p1), pt(X1, RH, p1)]);
    bore.push([pt(X0, RH, p0), pt(X1, RH, p0), pt(X1, RH, p1), pt(X0, RH, p1)]);
  }
  const outer = [...left, ...right];
  const gOuter = quadsToGeo(outer, radial);
  const gEndA = quadsToGeo(endA, () => [-1, 0, 0]);
  const gEndB = quadsToGeo(endB, () => [1, 0, 0]);
  const gBore = quadsToGeo(bore, (c) => [0, -c[1], -c[2]]);
  // 한 메시로 합치기(법선은 이미 계산됨)
  // 놋쇠 메시도 홈 바닥·벽을 같은 자리에 품어 닫힌 입체로 둔다(어두운 grooveFace 가 위에 덮여 보임)
  const gBottom = quadsToGeo(bottom, radial);
  const gWL = quadsToGeo(wallL, () => [1, 0, 0]);
  const gWR = quadsToGeo(wallR, () => [-1, 0, 0]);
  const merged = mergeSimple([gOuter, gEndA, gEndB, gBore, gBottom.clone(), gWL.clone(), gWR.clone()]);
  const cyl = mesh(merged, brass());
  cyl.name = 'grooveCylinder';

  const faceMat = darkSteel();
  faceMat.polygonOffset = true;
  faceMat.polygonOffsetFactor = -2;
  faceMat.polygonOffsetUnits = -2;
  const face = mesh(mergeSimple([gBottom, gWL, gWR]), faceMat);
  face.name = 'grooveFace';
  cyl.add(face);
  return cyl;
}

function mergeSimple(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g of gs) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(...(ng.getAttribute('position').array as Float32Array));
    nor.push(...(ng.getAttribute('normal').array as Float32Array));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return out;
}

export interface State362 {
  theta: number; // 아래 축 각
  pinX: number; // 핀 x
  v: number; // 위 축 밀림
}

/** 닫힌 식: θ = (π/2)·t, 핀 x = 0.486 − 0.128·cos θ, v = 0.128·(1 − cos θ) */
export function state362(t: number): State362 {
  const theta = (Math.PI / 2) * t;
  const pinX = K362.XC - K362.A * Math.cos(theta);
  return { theta, pinX, v: pinX - K362.PIN_X0 };
}
