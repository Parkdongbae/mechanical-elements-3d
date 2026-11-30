// 351 톱니 빠진 피니언 스탬프 전용 키트 — 상수, 닫힌 식 운동(state351), 랙 막대·스탬프 머리·구멍 난 안내.
// 설계표 docs/mm507-sheets/351.md 의 치수·식·표를 그대로 옮겼다. 자세는 t(초)의 절대 함수다.
import * as THREE from 'three';
import { castIron, darkSteel, steel } from '../../models/materials';
import { extrude, lathe, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;

export const K351 = {
  G: [0.3, 1.85] as V2,
  Z: 20,
  M: 0.04,
  FROM: 0,
  COUNT: 5,
  PERIOD: 6,
  PHI0_START: 230,
  YT: 1.696411,
  PITCH: 0.125664,
  XT: -0.06,
  XR: -0.15,
  XL: -0.29,
  ROD_TOP: 2.29,
  ROD_BOT: 0.47,
  /** 들어감 구간 표: [φ0(도), h] */
  APPROACH: [
    [210.0, 0], [209.5, 0.00074], [209.0, 0.00528], [208.5, 0.00976], [208.0, 0.01417], [207.5, 0.01825],
    [207.0, 0.0223], [206.5, 0.0263], [206.0, 0.03026], [205.5, 0.03419], [205.0, 0.03808], [204.5, 0.04193],
    [204.0, 0.04575], [203.5, 0.04954], [203.0, 0.05322]
  ] as [number, number][],
  MESH_C: 0.214021,
  PH_MESH_END: 98,
  PH_FLAT: 74.533,
  PH_RELEASE: 71.273,
  H_FLAT: 0.924826,
  G_ACC: 9.81
} as const;
const K = K351;

export type Phase351 = 'rest' | 'lift' | 'fall';
export interface State351 {
  theta: number;
  phi0: number;
  h: number;
  phase: Phase351;
}

export function state351(t: number): State351 {
  const tau = t - K.PERIOD * Math.floor(t / K.PERIOD);
  const phi0 = K.PHI0_START - 60 * tau;
  const theta = (phi0 - 9) * DEG;
  let h = 0;
  let phase: Phase351 = 'rest';
  if (phi0 > 210) {
    h = 0;
  } else if (phi0 > 203) {
    const tb = K.APPROACH;
    for (let i = 0; i < tb.length - 1; i++) {
      const [a0, h0] = tb[i]!;
      const [a1, h1] = tb[i + 1]!;
      if (phi0 <= a0 && phi0 >= a1) {
        h = h0 + ((a0 - phi0) / (a0 - a1)) * (h1 - h0);
        break;
      }
    }
    phase = 'lift';
  } else if (phi0 >= K.PH_MESH_END) {
    h = K.MESH_C - 0.4 * (phi0 * DEG - PI);
    phase = 'lift';
  } else if (phi0 >= K.PH_FLAT) {
    const c = (phi0 + 72) * DEG - 1.6297 * DEG;
    const tx = K.G[0] + 0.44 * Math.cos(c);
    const ty = K.G[1] + 0.44 * Math.sin(c);
    h = ty - 1.178155 + (K.XT - tx) * 0.36397;
    phase = 'lift';
  } else if (phi0 >= K.PH_RELEASE) {
    h = K.H_FLAT;
    phase = 'lift';
  } else if (phi0 >= 45.22) {
    const tf = (K.PH_RELEASE - phi0) / 60;
    h = Math.max(0, K.H_FLAT - 0.5 * K.G_ACC * tf * tf);
    phase = h > 0 ? 'fall' : 'rest';
  }
  return { theta, phi0, h, phase };
}

/** 랙 막대(쉼 자세 세계 좌표 윤곽, 깊이 0.10 z −0.05~0.05). userData.outline = 윤곽 */
export function rackRod351(): THREE.Mesh {
  const pts: V2[] = [[K.XL, K.ROD_TOP], [K.XL, K.ROD_BOT], [K.XR, K.ROD_BOT]];
  for (let i = 6; i >= 0; i--) {
    const yc = K.YT - K.PITCH * i;
    pts.push([K.XR, yc - 0.048358], [K.XT, yc - 0.0156], [K.XT, yc + 0.0156], [K.XR, yc + 0.048358]);
  }
  pts.push([K.XR, K.ROD_TOP]);
  const m = mesh(extrude(shapeFrom(pts), 0.1), steel());
  m.name = 'rackRod';
  m.userData.outline = pts;
  return m;
}

/** 스탬프 머리(축 x −0.22, 쉼 자세 세계 좌표) */
export function stampHead351(): THREE.Mesh {
  const prof: V2[] = [[0, 0.3], [0.08, 0.3], [0.115, 0.35], [0.115, 0.42], [0.09, 0.47], [0.09, 0.49], [0, 0.49]];
  const m = mesh(lathe(prof, 40), darkSteel());
  m.name = 'stampHead';
  m.position.set(-0.22, 0, 0);
  return m;
}

/** 구멍 난 안내(바깥 x −0.50~−0.03, z ±0.09, 구멍 x −0.293~−0.057, z ±0.053), 높이 y0~y0+0.07 */
export function guide351(y0: number): THREE.Mesh {
  const outer = shapeFrom([[-0.5, -0.09], [-0.03, -0.09], [-0.03, 0.09], [-0.5, 0.09]]);
  const hole = new THREE.Path();
  hole.moveTo(-0.293, -0.053);
  hole.lineTo(-0.293, 0.053);
  hole.lineTo(-0.057, 0.053);
  hole.lineTo(-0.057, -0.053);
  hole.closePath();
  outer.holes.push(hole);
  const geo = extrude(outer, 0.07);
  geo.rotateX(-PI / 2);
  geo.translate(0, y0 + 0.035, 0);
  return mesh(geo, castIron());
}
