// 360 흔들림에서 연속 회전 전용 키트 — 상수·구동 식(rho360)·폴 들림(pawlChi360)·자세(state360)·빔·드럼·폴·플라이휠·기둥 형상
// 설계표 docs/mm507-sheets/360.md 의 치수·식 그대로. 빔 각은 ρ 시간표에서 닫힌 식으로 나온다.
import * as THREE from 'three';
import { annularSector, circlePath, lathe, merge, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { zExt } from './k336';

const DEG = Math.PI / 180;

/** 폴 들림 Δ 표(도) — ρm = 0, −0.5, … −22.5 의 46 값 */
const DELTA_TABLE: number[] = [
  0, -0.278, -0.548, -0.822, -1.101, -1.384, -1.671, -1.963, -2.26, -2.56, -2.866, -3.176, -3.491, -3.81, -4.135, -4.464, -4.799, -5.139, -5.484,
  -5.834, -6.19, -6.616, -7.361, -8.08, -8.783, -9.415, -10.082, -10.687, -11.249, -11.832, -12.36, -12.846, -13.357, -13.725, -13.929, -13.941,
  -13.701, -13.227, -13.711, -14.205, -14.708, -15.222, -15.746, -16.282, -16.829, -17.388
];

export const K360 = {
  P: [-0.4875, 2.58] as V2,
  F: [0.21, 1.4325] as V2,
  RA: 1.1625,
  RD: 0.465,
  K: 2.5,
  Q: 22.5 * DEG,
  OMEGA_F: 0.589049,
  T: 2,
  T1: 1.2,
  TAU: 0.8,
  S1: 0.8,
  DELTA_O: 7.875 * DEG,
  THETA_MID: 0.237583,
  PAWL_PIVOT: [0.011691, 0.334796] as V2,
  PAWL_L: 0.154652,
  CHI_E: -122.651 * DEG,
  DELTA_TABLE
};

const g = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

/** 구동 식: 드럼이 래칫보다 앞선 각 ρ(rad) — tc 는 0 ~ 2 초 */
export function rho360(tc: number): number {
  const rhoMax = 75.375 * DEG;
  if (tc <= K360.T1) return 0;
  if (tc <= K360.T1 + 0.64) return -rhoMax * g((tc - K360.T1) / 0.64);
  return -rhoMax + K360.DELTA_O * g((tc - 1.84) / 0.16);
}

/** 폴 각 χ(rad, 드럼 좌표) = χ_e + Δ(ρm) — Δ 는 0.5° 간격 표를 선형 보간 */
export function pawlChi360(rho: number): number {
  const q = K360.Q;
  let rm = rho - q * Math.ceil(rho / q - 1e-9);
  if (rm > 0) rm = 0;
  const d = -rm / DEG; // 0 ~ 22.5
  let delta = 0;
  if (d > 1e-9) {
    const i = Math.min(DELTA_TABLE.length - 2, Math.floor(d / 0.5));
    const f = d / 0.5 - i;
    delta = DELTA_TABLE[i]! * (1 - f) + DELTA_TABLE[i + 1]! * f;
  }
  return K360.CHI_E + delta * DEG;
}

export interface State360 {
  tc: number;
  rho: number;
  thetaD: number;
  thetaF: number;
  beta: number;
  chi: number;
  yBall: number;
  yW: number;
}

export function state360(t: number): State360 {
  const tc = ((t % K360.T) + K360.T) % K360.T;
  const rho = rho360(tc);
  const thetaD = K360.OMEGA_F * tc + rho;
  const thetaF = K360.OMEGA_F * t;
  const beta = (thetaD - K360.THETA_MID) / K360.K;
  return {
    tc,
    rho,
    thetaD,
    thetaF,
    beta,
    chi: pawlChi360(rho),
    yBall: K360.P[1] - 1.1 - K360.RA * beta,
    yW: 0.8 + K360.RD * (thetaD - K360.THETA_MID)
  };
}

/** 흔들 빔(원점 = 빔 핀, z 0 ~ 0.075): 허브·가로대·버팀 넷·활 머리 둘. 겹치는 면이 같은 자리에 오지 않게 겹별로 0.002 씩 어긋남 */
export function beam360(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 0.09, 0, Math.PI * 2, false);
  hub.holes.push(circlePath(0, 0, 0.031));
  parts.push(zExt(hub, 0, 0.075, 0, 48));
  const bar = shapeFrom([[-1.08, -0.035], [1.08, -0.035], [1.08, 0.035], [-1.08, 0.035]]);
  bar.holes.push(circlePath(0, 0, 0.031));
  parts.push(zExt(bar, 0.004, 0.071, 0));
  const braces: [V2, V2][] = [
    [[0, 0.06], [0.998, 0.487]],
    [[0, -0.06], [1.043, -0.38]],
    [[0, 0.06], [-0.998, 0.487]],
    [[0, -0.06], [-1.043, -0.38]]
  ];
  for (const [a, b] of braces) parts.push(zExt(stadiumShape(a[0], a[1], b[0], b[1], 0.025), 0.002, 0.073, 0, 16));
  parts.push(zExt(annularSector(1.07, 1.1505, -20 * DEG, 26 * DEG), 0, 0.075, 0, 48));
  parts.push(zExt(annularSector(1.07, 1.1505, 154 * DEG, 200 * DEG), 0, 0.075, 0, 48));
  return merge(parts);
}

/** 기둥(wood): 상자 + 꼭대기 원판 + 버팀 둘 + 받침 상자. 겹별로 앞뒤 0.002 씩 줄임 */
export function post360(): THREE.BufferGeometry {
  const P = K360.P;
  const parts: THREE.BufferGeometry[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b;
  };
  parts.push(box(-0.56, -0.41, 0.18, 2.66, -0.11, -0.01));
  const disc = new THREE.Shape();
  disc.absarc(P[0], P[1], 0.1, 0, Math.PI * 2, false);
  parts.push(zExt(disc, -0.108, -0.012, 0, 48));
  // 버팀: 아래 끝은 받침 상자 안(y 0.20)에서 수평으로 자르고, 위 끝은 기둥 안으로 0.1 더 들어감
  const strut = (x0: number, y0: number, x1: number, y1: number): THREE.BufferGeometry => {
    const hw = 0.04;
    let dx = x1 - x0;
    let dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    dx /= L;
    dy /= L;
    const nx = -dy * hw;
    const ny = dx * hw;
    const top: V2 = [x1 + dx * 0.1, y1 + dy * 0.1];
    const yc = 0.2;
    const at = (sx: number): V2 => {
      const px = x0 + sx * nx;
      const py = y0 + sx * ny;
      const tt = (yc - py) / dy;
      return [px + dx * tt, yc];
    };
    const a = at(-1);
    const b = at(1);
    return zExt(
      shapeFrom([a, b, [top[0] + nx, top[1] + ny], [top[0] - nx, top[1] - ny]]),
      -0.106,
      -0.014,
      0
    );
  };
  parts.push(strut(-1.05, 0.18, -0.56, 1.1));
  parts.push(strut(0.1, 0.18, -0.41, 1.1));
  parts.push(box(-1.15, 0.2, 0.18, 0.24, -0.13, 0.01));
  return merge(parts);
}

/** 드럼(원점 = 축 중심, z 0 ~ 0.14): 몸통 0.453 + 테 셋 0.50, 구멍 0.048 */
export function drum360(): THREE.BufferGeometry {
  const prof: V2[] = [
    [0.048, 0],
    [0.5, 0],
    [0.5, 0.01],
    [0.453, 0.01],
    [0.453, 0.065],
    [0.5, 0.065],
    [0.5, 0.075],
    [0.453, 0.075],
    [0.453, 0.13],
    [0.5, 0.13],
    [0.5, 0.14],
    [0.048, 0.14],
    [0.048, 0]
  ];
  const geo = lathe(prof, 96);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** 폴(원점 = 피벗, +x 가 끝 쪽, z 0.155 ~ 0.205): 보스(구멍 0.012) + 막대 + 끝 원 */
export function pawl360(): THREE.BufferGeometry {
  const boss = new THREE.Shape();
  boss.absarc(0, 0, 0.025, 0, Math.PI * 2, false);
  boss.holes.push(circlePath(0, 0, 0.012));
  const bar = shapeFrom([[0.02, -0.012], [K360.PAWL_L, -0.012], [K360.PAWL_L, 0.012], [0.02, 0.012]]);
  const tip = new THREE.Shape();
  tip.absarc(K360.PAWL_L, 0, 0.012, 0, Math.PI * 2, false);
  return merge([zExt(boss, 0.155, 0.205, 0.002, 32), zExt(bar, 0.157, 0.203, 0, 4), zExt(tip, 0.157, 0.203, 0, 24)]);
}

/** 피벗 핀(원점 = 피벗): 반지름 0.011, z 0.14 ~ 0.21, 머리 0.02 (z 0.205 ~ 0.21) */
export function pawlPin360(): THREE.BufferGeometry {
  const prof: V2[] = [
    [0, 0.139],
    [0.011, 0.139],
    [0.011, 0.205],
    [0.02, 0.205],
    [0.02, 0.21],
    [0, 0.21]
  ];
  const geo = lathe(prof, 24);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** 말린 스프링 장식: 피벗 둘레 1.5 바퀴 나선(관 0.004), 드럼 면 z 0.142 */
export function spring360(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = u * 3 * Math.PI;
    const r = 0.014 + (0.035 - 0.014) * u;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.142));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.004, 6, false);
}

/** 플라이휠(원점 = 축 중심): 테 + 바퀴살 넷 + 허브 */
export function flywheel360(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rim = new THREE.Shape();
  rim.absarc(0, 0, 1.125, 0, Math.PI * 2, false);
  rim.holes.push(circlePath(0, 0, 1.04));
  parts.push(zExt(rim, -0.2, -0.13, 0.003, 128));
  for (let k = 0; k < 4; k++) {
    // 안쪽은 허브(0.12) 안, 바깥은 테(1.04) 안으로 조금씩 들어가 붙는다
    const b = new THREE.BoxGeometry(0.945, 0.07, 0.05);
    b.translate(0.5825, 0, -0.165);
    b.rotateZ((k * Math.PI) / 2);
    parts.push(b);
  }
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 0.12, 0, Math.PI * 2, false);
  hub.holes.push(circlePath(0, 0, 0.045));
  parts.push(zExt(hub, -0.215, -0.117, 0.003, 48));
  return merge(parts);
}
