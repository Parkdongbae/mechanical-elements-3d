// 398 삼각 캠으로 간헐 회전 — 상수 K398 · 홈 가운데선 식(rho398) · 홈 벽 메시(camGroove398) · 미끄럼 틀(slider398) · 자세(state398)
// 설계표 docs/mm507-sheets/398.md 의 치수·식 그대로. 캠 각 ψ 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom, pathFrom, type V2 } from '../../models/parts/geom';
import { brass, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;

export const K398 = {
  K: [-1.3, 1.6] as V2,
  M: [1.08, 1.6] as V2,
  RMIN: 0.26,
  RMAX: 0.5,
  HW: 0.038,
  RB: 0.058,
  RC: 0.12,
  LL: 1.1,
  OFF: 0.9,
  PERIOD: 6,
  /** 가운데선 점열(α° → ρ) — 설계표 기대값 */
  CENTER: [
    [0, 0.5],
    [5, 0.49845],
    [10, 0.48833],
    [15, 0.46433],
    [20, 0.42645],
    [25, 0.38],
    [30, 0.33355],
    [35, 0.29567],
    [40, 0.27167],
    [45, 0.26155],
    [50, 0.26],
    [70, 0.26],
    [75, 0.26155],
    [80, 0.27167],
    [85, 0.29567],
    [90, 0.33355],
    [95, 0.38],
    [100, 0.42645],
    [105, 0.46433],
    [110, 0.48833],
    [115, 0.49845],
    [120, 0.5]
  ] as V2[]
};

const g = (x: number): number => x - Math.sin(2 * Math.PI * x) / (2 * Math.PI);

/** u = (각 mod 120)/120 → s: 1(잎 끝) … 0(가장 안쪽) */
function sOf(u: number): number {
  if (u <= 5 / 12) return 1 - g(u / (5 / 12));
  if (u < 7 / 12) return 0;
  return 1 - g((1 - u) / (5 / 12));
}

/** 홈 가운데선의 극좌표 반지름 — 캠 좌표 각 alpha(°, +x 에서 반시계) */
export function rho398(alpha: number): number {
  const u = (((alpha % 120) + 120) % 120) / 120;
  return K398.RMIN + (K398.RMAX - K398.RMIN) * sOf(u);
}

/** z 축 원기둥(중심 x,y, z0~z1) */
export function zCyl(r: number, z0: number, z1: number, x = 0, y = 0, seg = 32): THREE.BufferGeometry {
  const geo = lathe(rodProfile(r, z0, z1), seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(x, y, 0);
  return geo;
}

export function box398(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}

/** 홈 벽 — 가운데선 ±0.038·±0.058 법선 오프셋 곡선 넷 → 안쪽·바깥 벽 두 고리. z 0.038~0.08, 캠 좌표 */
export function camGroove398(): THREE.Mesh {
  const N = 7200;
  const cx: number[] = [];
  const cy: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i * 360) / N;
    const r = rho398(a);
    cx.push(r * Math.cos(a * DEG));
    cy.push(r * Math.sin(a * DEG));
  }
  const curve = (off: number): V2[] => {
    const pts: V2[] = [];
    for (let i = 0; i < N; i++) {
      const p = cx.length;
      const i0 = (i - 1 + p) % p;
      const i1 = (i + 1) % p;
      const tx = cx[i1]! - cx[i0]!;
      const ty = cy[i1]! - cy[i0]!;
      const L = Math.hypot(tx, ty);
      // 오른쪽 직각 = 바깥 법선
      const nx = ty / L;
      const ny = -tx / L;
      pts.push([cx[i]! + off * nx, cy[i]! + off * ny]);
    }
    return pts;
  };
  const oB = curve(K398.RB);
  const oH = curve(K398.HW);
  const iH = curve(-K398.HW);
  const iB = curve(-K398.RB);
  const wall = (outer: V2[], hole: V2[]): THREE.BufferGeometry => {
    const s = shapeFrom(outer);
    s.holes.push(pathFrom(hole));
    const geo = extrude(s, 0.042, 0, 8);
    geo.translate(0, 0, 0.038 + 0.021);
    return geo;
  };
  const m = mesh(merge([wall(oB, oH), wall(iH, iB)]), brass());
  m.name = 'camGroove';
  // 검사용 2D 윤곽 — 바깥 벽의 가장 바깥 곡선(0.5° 간격)
  m.userData.outline = oB.filter((_, i) => i % 10 === 0);
  return m;
}

/** 미끄럼 틀 묶음 — 기준 x_f = 0(그룹 위치 x 로 움직임). 롤러·핀·막대·틀·실패 장식·귀·틀 핀 */
export function slider398(): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'sliderGroup';
  const Y = K398.K[1];
  const roller = mesh(zCyl(0.035, 0.042, 0.078, 0, Y, 40), paint(0xd8432f));
  roller.name = 'follower';
  const rPin = mesh(zCyl(0.015, 0.041, 0.115, 0, Y, 24), steel());
  rPin.name = 'followerPin';
  const rod = mesh(box398(0, 0.46, 1.585, 1.615, 0.09, 0.12), steel());
  rod.name = 'followerRod';
  const crosshead = mesh(box398(0.45, 0.8, 1.49, 1.71, 0, 0.12), steel());
  crosshead.name = 'crosshead';
  const spoolGeo = lathe(
    [
      [0, -0.1],
      [0.06, -0.1],
      [0.035, 0],
      [0.06, 0.1],
      [0, 0.1]
    ],
    40
  );
  spoolGeo.translate(0.625, Y, 0.178);
  const spool = mesh(spoolGeo, brass());
  spool.name = 'spool';
  const ear = mesh(
    merge([box398(0.79, 0.95, 1.56, 1.64, 0.02, 0.1), zCyl(0.025, 0.02, 0.146, K398.OFF, Y, 28), zCyl(0.035, 0.142, 0.15, K398.OFF, Y, 32)]),
    steel()
  );
  ear.name = 'crossheadEar';
  grp.add(roller, rPin, rod, crosshead, spool, ear);
  return grp;
}

export interface State398 {
  psi: number;
  rho: number;
  xf: number;
  xs: number;
  phi: number;
  dwell: boolean;
}

/** 캠 각 ψ(°) 하나로 닫힌 식 — 설계표 「동작」 */
export function state398(t: number): State398 {
  const psi = (360 / K398.PERIOD) * t;
  const lobe = Math.floor(psi / 120);
  const u = psi / 120 - lobe;
  const rho = K398.RMIN + (K398.RMAX - K398.RMIN) * sOf(u);
  const xf = K398.K[0] + rho;
  const xs = xf + K398.OFF;
  const D = K398.M[0] - xs;
  const c = (K398.LL * K398.LL - D * D - K398.RC * K398.RC) / (2 * D * K398.RC);
  const a = Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
  const phi = -360 * lobe + (u <= 5 / 12 ? -a : u < 7 / 12 ? -180 : -(360 - a));
  return { psi, rho, xf, xs, phi, dwell: u > 5 / 12 && u < 7 / 12 };
}
