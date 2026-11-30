// 464 헤론의 분수 전용 키트 — 닫힌 식 운동(state464)·사발 물/공기 다각형(bowlWater464·airTop464)·흐름 화살표(flowArrow464)
// 설계표 docs/mm507-sheets/464.md 의 구동·치수 식 그대로. 마개·꼭지 시간표 κ 하나만 시간표, 나머지는 모두 κ·X 의 닫힌 식.
import * as THREE from 'three';
import type { V2 } from '../../models/parts/geom';

export const K464 = {
  PERIOD: 16,
  BOWL_Y0: 1.455, // 사발 안쪽 곡선 y = 1.455 + C·x²
  BOWL_C: 1.4698,
  BASIN_Y: 2.4, // 위 그릇 수위(일정)
  NOZZLE_Y: 2.68, // 분수 구멍 높이
  YL0: 0.42 // 아래 수위 최소
} as const;

const TAU = Math.PI * 2;
const ease = (s: number): number => {
  const u = Math.min(1, Math.max(0, s));
  return u - Math.sin(TAU * u) / TAU;
};
const I = (s: number): number => (s * s) / 2 + (Math.cos(TAU * s) - 1) / (4 * Math.PI * Math.PI);

export interface State464 {
  tc: number; // 주기 안의 시각
  kappa: number; // 마개·꼭지 자리(0 채움, 1 분수)
  X: number; // 옮겨간 물 몫
  ym: number; // 가운데 그릇 수위
  yl: number; // 아래 그릇 수위
  pa: number; // 공기 압력(물기둥 높이)
  hj: number; // 그린 분수 높이(구멍 위)
}

/** t(초) → 자세. κ 만 시간표, 나머지는 닫힌 식 */
export function state464(t: number): State464 {
  const P = K464.PERIOD;
  const tc = ((t % P) + P) % P;
  let kappa = 0;
  let X = 1;
  if (tc < 3) {
    kappa = 0;
    X = 1 - ease(tc / 3);
  } else if (tc < 4) {
    kappa = ease(tc - 3);
    X = I(tc - 3) / 11.5;
  } else if (tc < 14.5) {
    kappa = 1;
    X = (0.5 + tc - 4) / 11.5;
  } else if (tc < 15.5) {
    kappa = 1 - ease(tc - 14.5);
    X = (11 + (tc - 14.5) - I(tc - 14.5)) / 11.5;
  }
  const area = 0.41836 - 0.26833 * X;
  const ym = K464.BOWL_Y0 + Math.pow((3 * area * Math.sqrt(K464.BOWL_C)) / 4, 2 / 3);
  const yl = K464.YL0 + 0.14426 * X + 0.025 * kappa;
  const pa = kappa * (K464.BASIN_Y - yl);
  const hj = 0.45 * kappa * (ym + K464.BASIN_Y - yl - K464.NOZZLE_Y);
  return { tc, kappa, X, ym, yl, pa, hj };
}

const N_BOWL = 40;

/** 사발 속 물 다각형(안쪽 곡선과 수평선 y_m 사이). 곡선은 사발 안쪽보다 0.001 위 */
export function bowlWater464(ym: number): V2[] {
  const xm = Math.sqrt(Math.max(0, (ym - 1.456) / K464.BOWL_C));
  const pts: V2[] = [];
  for (let i = 0; i <= N_BOWL; i++) {
    const x = -xm + (2 * xm * i) / N_BOWL;
    pts.push([x, i === 0 || i === N_BOWL ? ym : 1.456 + K464.BOWL_C * x * x]);
  }
  pts.push([xm, ym], [-xm, ym]);
  // 처음·끝 점이 윗변과 겹치므로 중복 제거
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) > 1e-6);
}

/** 사발 위 빈 곳(공기) 다각형. 물 면·사발 곡선에서 0.002 띄움 */
export function airTop464(ym: number): V2[] {
  const yAir = ym + 0.002;
  const xa = Math.sqrt(Math.max(0, (yAir - 1.457) / K464.BOWL_C));
  const pts: V2[] = [[-0.648, 2.022]];
  const n = 16;
  // 왼쪽 테에서 곡선을 따라 물 면까지
  for (let i = 0; i <= n; i++) {
    const x = -0.62 + ((0.62 - xa) * i) / n;
    pts.push([x, i === n ? yAir : 1.457 + K464.BOWL_C * x * x]);
  }
  // 물 면을 건너 오른쪽 곡선을 따라 테까지
  for (let i = 0; i <= n; i++) {
    const x = xa + ((0.618 - xa) * i) / n;
    pts.push([x, i === 0 ? yAir : 1.457 + K464.BOWL_C * x * x]);
  }
  pts.push([0.618, 2.128], [-0.648, 2.128]);
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) > 1e-6);
}

/** 흐름 화살표 — 관 r 0.015 + 끝 원뿔 0.04 × 0.1 */
export function flowArrow464(points: THREE.Vector3[], color: number, r = 0.015): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 8, false), mat);
  g.add(tube);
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
  g.userData.mm = { kind: 'arrow' };
  return g;
}
