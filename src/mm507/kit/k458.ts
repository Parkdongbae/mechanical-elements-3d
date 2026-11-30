// 458 도르래 두레박 전용 키트 — 시간표 P_L(t)·기울기 ψ·물 넓이 A·물 면 식, 기운 통 속 물(bucketWater458), 흐름 화살표(flowArrow458)
// 설계표 docs/mm507-sheets/458.md 의 식 그대로. 도르래 각 하나만 시간표, 나머지는 모두 t 만의 닫힌 식.
import * as THREE from 'three';

export const K458 = {
  R: 0.2516, // 줄 중심 반지름
  YC: 2.66, // 도르래 중심 높이
  ZC: 0.15, // 기구 판 z
  PERIOD: 8,
  P_BOT: 0.53,
  P_C: 1.8826, // 귀 막대가 걸이에 닿는 높이
  P_TOP: 2.0,
  D: 0.24, // 통 안 폭
  H: 0.23, // 통 안 높이
  A_FULL: 0.048,
  A_REM: 0.01233,
  T_IN: 6.8879, // 왼쪽 통 테가 우물 물 아래로 들어가 차기 시작
  T_OUT: 0.5144, // 우물 물 위로 나옴
  POUR_FROM: 2.8824,
  POUR_TO: 3.6,
  EAR_K: 1.8426, // 고리 높이 − 귀 막대 중심 높이 기준(k = P − 1.8426)
  PSI_OFF: 14.4703
};

const DEG = Math.PI / 180;
export const frac = (x: number): number => x - Math.floor(x);
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);
const mod8 = (t: number): number => ((t % 8) + 8) % 8;

/** 왼쪽 고리 높이 P_L(tc) — 설계표 구동 절 */
export function pL458(t: number): number {
  const tc = mod8(t);
  if (tc < 2.4) return K458.P_BOT + 1.3526 * ease(tc / 2.4);
  if (tc < 3.6) return K458.P_C + 0.1174 * ease((tc - 2.4) / 1.2);
  if (tc < 4) return K458.P_TOP;
  return 2.53 - pL458(tc - 4);
}

/** 기울기 ψ(고리 높이 P) — 귀 막대가 걸이 밑에 걸려 기움(rad) */
export function psi458(P: number): number {
  const k = P - K458.EAR_K;
  if (k <= 0.04) return 0;
  return Math.asin(Math.min(1, k / 0.160078)) - K458.PSI_OFF * DEG;
}

/** 기운 통의 남는 물 넓이 cap(ψ) */
export function cap458(psi: number): number {
  const { D, H } = K458;
  const s = Math.tan(psi);
  return D * s <= H ? D * H - (D * D * s) / 2 : (H * H) / (2 * s);
}

/** 왼쪽 통 물 넓이 A(tc) (오른쪽은 tc_R = t + 4 로 같은 식) */
export function area458(t: number): number {
  const tc = mod8(t);
  const { A_FULL, A_REM, T_IN, T_OUT } = K458;
  if (tc >= T_IN || tc < T_OUT) {
    const tau = (((tc - T_IN) % 8) + 8) % 8;
    return A_REM + (A_FULL - A_REM) * Math.min(1, tau / 0.6);
  }
  if (tc < 3.6) return Math.min(A_FULL, cap458(psi458(pL458(tc))));
  return A_REM;
}

/** 물 면 높이(두레박 로컬, 그룹 원점 기준 y). xx = 바깥이 −x 가 되도록 부호를 맞춘 x */
export function surf458(xx: number, A: number, psi: number): number {
  const { D } = K458;
  const s = Math.tan(psi);
  let y: number;
  if (s < 1e-6 || A >= (D * D * s) / 2) y = 0.02 + A / D - xx * s;
  else {
    const w = Math.sqrt((2 * A) / s);
    y = 0.02 + s * (-0.12 + w - xx);
  }
  return Math.min(0.25, Math.max(0.02, y)) - 0.3;
}

/** 위 고리 꼭짓점 y 를 물 면 식으로 고친다 — sign −1 = 바깥이 −x(왼쪽 두레박), +1 = 바깥이 +x */
export function bucketWater458(geo: THREE.BufferGeometry, A: number, psi: number, sign: 1 | -1): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  let top = geo.userData.top as Uint8Array | undefined;
  if (!top) {
    top = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) top[i] = pos.getY(i) > 0 ? 1 : 0;
    geo.userData.top = top;
  }
  for (let i = 0; i < pos.count; i++) {
    if (top[i]) pos.setY(i, surf458(-sign * pos.getX(i), A, psi));
    else pos.setY(i, -0.28);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/** 물 몸통용 원기둥(아래 반지름 0.108, 위 0.115) */
export function waterGeo458(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.115, 0.108, 1, 24, 1);
}

/** 흐름 화살표 — 관 r 0.015 + 끝 원뿔(0.04, 0.1) */
export function flowArrow458(points: THREE.Vector3[], color: number, r = 0.015): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 8, false), mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}
