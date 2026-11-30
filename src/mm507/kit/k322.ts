// 322 삼각자 평행자 전용 키트 — 눕힌 제도판 계열(322~325)이 같이 쓰는 제도판·종이·선·납작 화살표·판 세우기 도우미와
// 322 의 상수·닫힌 식 운동(state322). 설계표 docs/mm507-sheets/322.md 의 치수 그대로.
import * as THREE from 'three';
import { paint, wood } from '../../models/materials';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

export const K322 = {
  W: 1.14,
  H: 0.76,
  X0: -0.39,
  Z0: -0.235,
  STEP: 0.12,
  PERIOD: 12,
  PAPER_Y: 0.223,
  RULER_Y0: 0.225,
  RULER_T: 0.035,
  A_PTS: [[-0.39, -0.235], [0.7464, -0.235], [-0.39, 0.5226]] as V2[],
  B_PTS: [[0.75, -0.235], [0.75, 0.525], [-0.39, 0.525]] as V2[],
  LINE_L: 1.0164
} as const;

/** 0~1 로 자른 부드러운 증가(smoothstep) */
export const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface State322 {
  d: number;
  g2: number;
  g3: number;
  opacity: number;
  sliding: boolean;
  back: boolean;
}

/** t 에서의 자세 — 닫힌 식(구동 표) */
export function state322(t: number): State322 {
  const P = K322.PERIOD;
  const u = ((t % P) + P) % P;
  const S = K322.STEP;
  let d = 0;
  let g2 = 0;
  let g3 = 0;
  let opacity = 1;
  if (u < 1) {
    // 처음 자리
  } else if (u < 2.5) d = S * ss((u - 1) / 1.5);
  else if (u < 4) {
    d = S;
    g2 = (u - 2.5) / 1.5;
  } else if (u < 5.5) {
    d = S + S * ss((u - 4) / 1.5);
    g2 = 1;
  } else if (u < 7) {
    d = 2 * S;
    g2 = 1;
    g3 = (u - 5.5) / 1.5;
  } else if (u < 8.5) {
    d = 2 * S;
    g2 = 1;
    g3 = 1;
  } else if (u < 10.5) {
    const s = ss((u - 8.5) / 2);
    d = 2 * S * (1 - s);
    g2 = 1;
    g3 = 1;
    opacity = 1 - s;
  } else opacity = 0;
  return { d, g2, g3, opacity, sliding: (u >= 1 && u < 2.5) || (u >= 4 && u < 5.5), back: u >= 8.5 && u < 10.5 };
}

/** 모양(shape 좌표 = (x, −z))을 눕혀 y0 ~ y0+thick 판으로. 세계 좌표 그대로 */
export function flatShape322(shape: THREE.Shape, thick: number, y0: number, mat: THREE.Material, bevel = 0.002): THREE.Mesh {
  const geo = extrude(shape, thick, bevel);
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.y = y0 + thick / 2;
  return m;
}

/** xz 다각형(세계 (x, z))을 y0 ~ y0+thick 판으로 */
export function flatPlate322(pts: [number, number][], thick: number, y0: number, mat: THREE.Material): THREE.Mesh {
  return flatShape322(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), thick, y0, mat);
}

/** 납작 화살표(로컬 +x 가 화살 방향, 두께 0.004, 아래면 y 0) */
export function flatArrow322(): THREE.Mesh {
  const pts: [number, number][] = [[0, -0.0125], [0.16, -0.0125], [0.16, -0.035], [0.23, 0], [0.16, 0.035], [0.16, 0.0125], [0, 0.0125]];
  const m = flatPlate322(pts, 0.004, 0, paint(0xf2b619));
  m.position.y = 0.002;
  return m;
}

/** 종이 위 선 상자(왼쪽 끝이 원점, 높이 0.002, 폭 0.018) */
export function traceLine322(len: number, color: number): THREE.Mesh {
  const geo = new THREE.BoxGeometry(len, 0.002, 0.018);
  geo.translate(len / 2, 0, 0);
  const m = mesh(geo, paint(color));
  m.castShadow = false;
  return m;
}

/** 제도판(받침 위에 눕힘): x ±1.9, y 0.18~0.22, z −0.28~0.78 */
export function drawingBoard322(): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(3.8, 0.04, 1.06), wood(0x9a6a40));
  m.name = 'drawingBoard';
  m.position.set(0, 0.2, 0.25);
  return m;
}

/** 종이: x ±1.6, y 0.22~0.223, z −0.26~0.77 */
export function paper322(): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(3.2, 0.003, 1.03), paint(0xf4efe2));
  m.name = 'paper';
  m.position.set(0, 0.2215, 0.255);
  return m;
}

/** 위로 선 원기둥 손잡이(반지름 r, y0~y1) — 세계 (x, z) 에 둔다 */
export function knob322(r: number, y0: number, y1: number, color: number): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 28), paint(color));
  m.position.y = (y0 + y1) / 2;
  return m;
}
