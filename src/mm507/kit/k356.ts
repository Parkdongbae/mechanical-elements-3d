// 356 보넨베르거의 기계 전용 키트 — 상수·짐벌 각 닫힌 식·고리·경첩 볼 부품
// 설계표 docs/mm507-sheets/356.md 의 치수·식 그대로. 세계 z 중심 ZC, 경첩 핀 중심 H.
import * as THREE from 'three';
import { paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const PI = Math.PI;

export const K356 = {
  ZC: 0.275,
  H: [0, 0.95] as [number, number],
  ARM: 1.3,
  AMP: 0.436332,
  PERIOD: 8,
  SPIN: 4 * PI,
  D_AXIS: [0.612372, 0.612372, 0.5] as [number, number, number],
  A_IN: 0.55,
  A_OUT: 0.64,
  A1_IN: 0.45,
  A1_OUT: 0.5,
  A2_IN: 0.35,
  A2_OUT: 0.4,
  BALL: 0.3
} as const;

/** 법선 z 인 납작한 원환(안 rIn, 바깥 rOut, 두께 thick, z 가운데 정렬) */
export function flatRing356(rIn: number, rOut: number, thick: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, rOut, 0, PI * 2, false);
  sh.holes.push(circlePath(0, 0, rIn));
  return extrude(sh, thick, 0, 72);
}

/** 짐벌 각: 받침 기울기 γ → A′ 각 a, A2 각 b (공 축이 세계에서 늘 D_AXIS) */
export function gimbal356(gamma: number): { a: number; b: number } {
  const k = 0.866025;
  const dx = k * Math.cos(PI / 4 - gamma);
  const dy = k * Math.sin(PI / 4 - gamma);
  return { a: Math.atan2(dx, 0.5), b: -Math.asin(dy) };
}

export interface State356 {
  gamma: number;
  a: number;
  b: number;
  spin: number;
}

export function state356(t: number): State356 {
  const gamma = K356.AMP * Math.sin(0.785398 * t);
  const { a, b } = gimbal356(gamma);
  return { gamma, a, b, spin: K356.SPIN * t };
}

/** 고정 받침 몸통(회전체) — 이름 post */
export function post356(): THREE.Mesh {
  const prof: [number, number][] = [
    [0, 0.178],
    [0.4, 0.178],
    [0.4, 0.22],
    [0.3, 0.26],
    [0.12, 0.3],
    [0.08, 0.36],
    [0.07, 0.4],
    [0.07, 0.81],
    [0, 0.81]
  ];
  const m = mesh(lathe(prof, 64), paint(0x4a6a8a));
  m.name = 'post';
  m.position.set(0, 0, K356.ZC);
  return m;
}

/** 경첩 볼(바닥 상자 + 볼 판 둘, 세계 좌표 그대로) — 이름 clevis */
export function clevis356(): THREE.Mesh {
  const zc = K356.ZC;
  const hy = K356.H[1];
  const base = new THREE.BoxGeometry(0.18, 0.04, 0.19);
  base.translate(0, 0.82, zc);
  const geos: THREE.BufferGeometry[] = [base];
  for (const sz of [1, -1]) {
    const sh = new THREE.Shape();
    sh.moveTo(-0.09, 0.84);
    sh.lineTo(0.09, 0.84);
    sh.lineTo(0.09, hy);
    sh.absarc(0, hy, 0.09, 0, PI, false);
    sh.lineTo(-0.09, 0.84);
    sh.holes.push(circlePath(0, hy, 0.031));
    const g = extrude(sh, 0.04, 0, 48);
    g.translate(0, 0, zc + sz * 0.075);
    geos.push(g);
  }
  const m = mesh(merge(geos), paint(0x4a6a8a));
  m.name = 'clevis';
  return m;
}

/** 경첩 핀(로컬 원점 = 핀 중심, 축 z) — 이름 hingePin */
export function hingePin356(): THREE.Mesh {
  const prof: [number, number][] = [
    [0, -0.122],
    [0.045, -0.122],
    [0.045, -0.11],
    [0.03, -0.11],
    [0.03, 0.11],
    [0.045, 0.11],
    [0.045, 0.122],
    [0, 0.122]
  ];
  const geo = lathe(prof, 40);
  geo.rotateX(PI / 2);
  return mesh(geo, steel());
}

/** 원기둥 두 개(축 y)를 한 지오메트리로: 가운데 y 와 길이 */
export function twoPinsY(r: number, centers: number[], len: number, x = 0): THREE.BufferGeometry {
  return merge(
    centers.map((c) => {
      const g = new THREE.CylinderGeometry(r, r, len, 24);
      g.translate(x, c, 0);
      return g;
    })
  );
}

/** 원기둥 두 개(축 x) */
export function twoPinsX(r: number, centers: number[], len: number): THREE.BufferGeometry {
  return merge(
    centers.map((c) => {
      const g = new THREE.CylinderGeometry(r, r, len, 24);
      g.rotateZ(PI / 2);
      g.translate(c, 0, 0);
      return g;
    })
  );
}

/** 핀 보스 관(축 y, 반지름 방향 r0~r1, 위·아래) */
export function bossesY(rIn: number, rOut: number, r0: number, r1: number): THREE.BufferGeometry[] {
  return [
    lathe(tubeProfile(rIn, rOut, r0, r1, 0.002), 32),
    lathe(tubeProfile(rIn, rOut, -r1, -r0, 0.002), 32)
  ];
}

/** 핀 보스 관(축 x, 반지름 방향 r0~r1, 좌·우) */
export function bossesX(rIn: number, rOut: number, r0: number, r1: number): THREE.BufferGeometry[] {
  const mk = (a: number, b: number): THREE.BufferGeometry => lathe(tubeProfile(rIn, rOut, a, b, 0.002), 32).rotateZ(-PI / 2);
  return [mk(r0, r1), mk(-r1, -r0)];
}
