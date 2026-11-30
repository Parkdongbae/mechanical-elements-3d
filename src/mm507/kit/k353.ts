// 353 변형된 기울임(트립) 해머 전용 키트 — 상수·받침 각 표·닫힌 식 운동(state353)·자루 묶음·돌기 바퀴·모루.
// 설계표 docs/mm507-sheets/353.md 의 치수 그대로. 바퀴 각만 시간표, 자루 각은 받침 각 표(누름) + 포물선(떨어짐).
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt } from './k326';

const D2R = Math.PI / 180;

/** 받침 각 표(0.5° 간격, u = 0 ~ 45, 91 값, 도) */
const TAB: number[] = [
  0, -0.346, -0.689, -1.027, -1.363, -1.695, -2.025, -2.351, -2.675, -2.997, -3.316, -3.634, -3.949, -4.263, -4.575, -4.885, -5.195, -5.503,
  -5.81, -6.116, -6.42, -6.725, -7.028, -7.332, -7.634, -7.937, -8.239, -8.54, -8.842, -9.144, -9.446, -9.748, -10.051, -10.354, -10.658, -10.962,
  -11.267, -11.573, -11.879, -12.187, -12.495, -12.805, -13.116, -13.428, -13.743, -14.058, -14.375, -14.694, -15.014, -15.337, -15.662, -15.989, -16.318, -16.649,
  -16.984, -17.32, -17.66, -18.003, -18.348, -18.696, -19.037, -19.371, -19.698, -20.017, -20.328, -20.63, -20.923, -21.207, -21.481, -21.745, -21.998, -22.24,
  -22.471, -22.69, -22.896, -23.089, -23.269, -23.434, -23.584, -23.718, -23.835, -23.935, -24.015, -24.074, -24.11, -24.122, -24.106, -24.058, -23.975, -23.846,
  -23.663
];

export const K353 = {
  /** 받침점(세계) */
  F: [-0.15, 1.45] as V2,
  /** 바퀴 중심(세계) */
  W: [0.8, 1.45] as V2,
  /** 누름쇠 중심(자루 로컬 x) */
  LT: 0.56,
  /** 누름쇠 반지름 */
  RK: 0.075,
  /** 돌기 끝·통·돌기 밑 반지름 */
  RT: 0.42,
  RH: 0.24,
  RB: 0.22,
  /** 돌기 밑 두 점의 축 각에서 앞(+, 반시계) 쪽 각 — 끝이 뒤(시계 쪽), 앞이 긴 빗변(판화대로) */
  LEAD_DEG: 4,
  TRAIL_DEG: 26,
  TH0: 150,
  OMEGA_DEG: 45,
  U0: 165.069,
  TAB,
  U_REL: 44.2,
  PHI_REL: -23.953,
  W_REL: 0.1954,
  ALPHA: 8.71,
  U_LAND: 57.17,
  MARGIN: 0.03,
  /** 쿵 뒤 모루가 달아오르는 길이(바퀴 상대각 °) */
  U_FLASH: 63.92
} as const;

export interface State353 {
  /** 바퀴 각(라디안, 반시계 +) */
  theta: number;
  /** 바퀴 상대각(도, 0 ≤ u < 90) */
  u: number;
  /** 자루 각(라디안, 반시계 +, 0 = 수평) */
  phi: number;
  phase: 'press' | 'fall' | 'rest';
}

/** t(초)에서의 자세 — 바퀴 각만 시간표, 자루 각은 받침 각 표 + 놓인 뒤 포물선 */
export function state353(t: number): State353 {
  const thDeg = K353.TH0 + K353.OMEGA_DEG * t;
  const u = ((((thDeg - K353.U0) % 90) + 90) % 90);
  let phiDeg = 0;
  let phase: State353['phase'] = 'rest';
  if (u <= K353.U_REL) {
    phase = 'press';
    const x = u / 0.5;
    const i = Math.min(Math.floor(x), TAB.length - 2);
    const f = x - i;
    const v = TAB[i]! * (1 - f) + TAB[i + 1]! * f;
    phiDeg = v < 0 ? v - K353.MARGIN : 0;
  } else if (u < K353.U_LAND) {
    phase = 'fall';
    const tau = (u - K353.U_REL) / 45;
    const r = K353.PHI_REL * D2R + K353.W_REL * tau + 0.5 * K353.ALPHA * tau * tau;
    phiDeg = Math.min(0, r / D2R);
  }
  return { theta: thDeg * D2R, u, phi: phiDeg * D2R, phase };
}

/** 해머 머리 윤곽(자루 로컬 xy) */
function headShape(): THREE.Shape {
  const pts: V2[] = [[-1.3, -0.32], [-0.86, -0.32], [-0.86, 0.14]];
  for (let a = 10; a <= 90; a += 10) pts.push([-1.02 + 0.16 * Math.cos(a * D2R), 0.14 + 0.16 * Math.sin(a * D2R)]);
  for (let a = 90; a <= 180; a += 10) pts.push([-1.14 + 0.16 * Math.cos(a * D2R), 0.14 + 0.16 * Math.sin(a * D2R)]);
  return shapeFrom(pts);
}

function hurstShape(): THREE.Shape {
  const s = shapeFrom([[-0.14, -0.11], [0.14, -0.11], [0.14, 0.11], [-0.14, 0.11]]);
  s.holes.push(circlePath(0, 0, 0.036));
  return s;
}

/** 자루 묶음: 자루·누름쇠·받침점 상자·해머 머리. 원점 = 받침점 F, +x = 꼬리 쪽 */
export function helve353(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'helveGroup';
  const helve = mesh(new THREE.BoxGeometry(1.46, 0.12, 0.1), wood(0x8a6a44));
  helve.name = 'helve';
  helve.position.set(-0.17, 0, 0);
  const knob = mesh(lathe([[0, -0.06], [K353.RK - 0.004, -0.06], [K353.RK, -0.056], [K353.RK, 0.056], [K353.RK - 0.004, 0.06], [0, 0.06]], 40).rotateX(Math.PI / 2), steel());
  knob.name = 'tappetKnob';
  knob.position.set(K353.LT, 0, 0);
  const circ: V2[] = [];
  for (let k = 0; k < 24; k++) circ.push([K353.LT + K353.RK * Math.cos((k / 24) * 2 * Math.PI), K353.RK * Math.sin((k / 24) * 2 * Math.PI)]);
  knob.userData.outline = circ.map(([x, y]) => [x - K353.LT, y] as V2); // 메시 로컬(중심 0)
  const hurst = mesh(zExt(hurstShape(), -0.08, 0.08, 0.004), castIron());
  hurst.name = 'hurst';
  const ring = mesh(lathe(tubeProfile(0.045, 0.07, 0.08, 0.086), 40).rotateX(Math.PI / 2), darkSteel());
  ring.name = 'hurstRing';
  const head = mesh(zExt(headShape(), -0.15, 0.15, 0.008), steel());
  head.name = 'hammerHead';
  g.add(helve, knob, hurst, ring, head);
  return g;
}

/** 돌기 바퀴 묶음: 통(+표시)·돌기 넷. 원점 = 바퀴 중심, 회전축 = 로컬 Z. userData.outlines = 돌기 넷 */
export function wiperWheel353(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'camWheelGroup';
  const hubShape = new THREE.Shape();
  hubShape.absarc(0, 0, K353.RH, 0, Math.PI * 2, false);
  hubShape.holes.push(circlePath(0, 0, 0.041));
  const hub = mesh(zExt(hubShape, -0.06, 0.06, 0.004, 48), brass());
  hub.name = 'camHub';
  const shapes: THREE.Shape[] = [];
  const outlines: Record<string, V2[]> = {};
  for (let i = 0; i < 4; i++) {
    const a = i * 90 * D2R;
    // 판화대로: 끝(a)이 밑(a+4° ~ a+26°)보다 시계 쪽(뒤)에 있는 발톱 — 반시계로 돌 때 앞서는 면이 긴 빗변, 뒤 면이 가파름
    const p = (r: number, off: number): V2 => [r * Math.cos(a + off * D2R), r * Math.sin(a + off * D2R)];
    const tri: V2[] = [[K353.RT * Math.cos(a), K353.RT * Math.sin(a)], p(K353.RB, K353.TRAIL_DEG), p(K353.RB, K353.LEAD_DEG)];
    shapes.push(shapeFrom(tri));
    outlines[`wiper${i}`] = tri;
  }
  const wipers = mesh(merge(shapes.map((s) => zExt(s, -0.05, 0.05, 0.003))), brass());
  wipers.name = 'wipers';
  wipers.userData.outlines = outlines;
  const mark = mesh(new THREE.BoxGeometry(0.1, 0.02, 0.004), paint(0xf2b619));
  mark.name = 'camMark';
  mark.position.set(0.15 * Math.cos(Math.PI / 4), 0.15 * Math.sin(Math.PI / 4), 0.062);
  mark.rotation.z = Math.PI / 4;
  mark.castShadow = false;
  g.add(hub, wipers, mark);
  return g;
}

/** 모루(고정): 몸통·윗판. userData.topMat = 윗판 재질(쿵 표시용) */
export function anvil353(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.6, 0.87, 0.4), castIron());
  body.name = 'anvilBase';
  body.position.set(-1.2, 0.615, 0);
  const topMat = castIron();
  const top = mesh(new THREE.BoxGeometry(0.76, 0.08, 0.44), topMat);
  top.name = 'anvil';
  top.position.set(-1.2, 1.09, 0);
  g.add(body, top);
  g.userData.topMat = topMat;
  return g;
}
