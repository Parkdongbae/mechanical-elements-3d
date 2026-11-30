// 381 보워리의 목수용 조임쇠 전용 키트 — 상수 K381, 닫힌 식 자세(state381), 뺨(cheek381)·쐐기(wedge381) 육면체/기둥 형상.
// 설계표 docs/mm507-sheets/381.md 의 치수·식 그대로. 쐐기 끝 x = p(t) 하나만 시간표.
import * as THREE from 'three';

export const K381 = {
  ZC: 0.25,
  TAN_V: 0.286745,
  TAN_D: 0.267949,
  F0: 0.069,
  X_APEX: -1.45,
  X_END: -0.3375,
  P_C: -0.93735,
  P_O: -0.58735,
  STROKE: 0.35,
  HALF_BOARD: 0.14,
  T: 6
};

/** 쐐기 끝 x = p 일 때 쐐기 안쪽 면의 가운데선에서 잰 거리 */
export const vin381 = (p: number): number => (p + 1.45) * K381.TAN_V - 0.004;

const g = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

export interface State381 { tc: number; p: number; vin: number; gap: number }

/** 시각 t 의 쐐기 끝 x(p)·안쪽 면 거리·나무와의 틈 */
export function state381(t: number): State381 {
  const tc = ((t % K381.T) + K381.T) % K381.T;
  let p: number;
  if (tc < 1) p = K381.P_O;
  else if (tc < 3) p = K381.P_O - K381.STROKE * g((tc - 1) / 2);
  else if (tc < 4.5) p = K381.P_C;
  else p = K381.P_C + K381.STROKE * g((tc - 4.5) / 1.5);
  const vin = vin381(p);
  return { tc, p, vin, gap: vin - K381.HALF_BOARD };
}

/** 같은 점 수의 아래·위 볼록 다각형(x, y, 높이)을 이은 기둥. 바깥을 향하도록 삼각형 방향을 중심 기준으로 바로잡는다 */
function prism(bot: [number, number][], top: [number, number][], y0: number, y1: number): THREE.BufferGeometry {
  const n = bot.length;
  const B = bot.map(([x, z]) => new THREE.Vector3(x, y0, z));
  const T = top.map(([x, z]) => new THREE.Vector3(x, y1, z));
  const c = new THREE.Vector3();
  for (const p of B) c.add(p);
  for (const p of T) c.add(p);
  c.multiplyScalar(1 / (2 * n));
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3): void => {
    const nrm = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    const mid = new THREE.Vector3().add(a).add(b).add(d).multiplyScalar(1 / 3).sub(c);
    const [q, r] = nrm.dot(mid) >= 0 ? [b, d] : [d, b];
    pos.push(a.x, a.y, a.z, q.x, q.y, q.z, r.x, r.y, r.z);
  };
  for (let i = 1; i < n - 1; i++) {
    tri(B[0]!, B[i]!, B[i + 1]!);
    tri(T[0]!, T[i]!, T[i + 1]!);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(B[i]!, B[j]!, T[j]!);
    tri(B[i]!, T[j]!, T[i]!);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 뺨 — 아래·위 네 점(x, z)씩, 세계 좌표. 높이 y 0.378 ~ 0.58 */
export function cheek381(bottom: [number, number][], top: [number, number][]): THREE.BufferGeometry {
  return prism(bottom, top, 0.378, 0.58);
}

/** 쐐기 — 국소 (a: 끝에서 +x, b: 안쪽 면에서 바깥). sign −1 뒤(b → −z), +1 앞(b → +z). 국소 y 0 ~ 0.196 */
export function wedge381(sign: -1 | 1): THREE.BufferGeometry {
  const poly = (b0: number, b1: number): [number, number][] => {
    const pts: [number, number][] = [[0, 0], [0, b0], [0.6, b1]];
    for (let k = 1; k <= 7; k++) {
      const u = k / 8;
      pts.push([0.6 + 0.12 * u * (1 - u), b1 * (1 - u)]);
    }
    pts.push([0.6, 0]);
    return pts;
  };
  const map = (pts: [number, number][]): [number, number][] => pts.map(([a, b]) => [a, sign * b]);
  return prism(map(poly(0.06946, 0.24151)), map(poly(0.01695, 0.18899)), 0, 0.196);
}
