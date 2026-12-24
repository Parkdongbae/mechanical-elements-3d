// 전신관 B 구역(모스 전신기) 빈자리 채우기 — 그 시절 분위기 소품(이름표 없음, 일반 물건).
//   남쪽 뒤(z 9.6 ~ 12.6): 전신주 셋과 그 사이 전선, 전신국 책상 둘(전건·의자), 종이 띠 두루마리 선반
//   북쪽 뒤(z −12.6 ~ −10): 전신국 책상 하나, 종이 띠 두루마리 상자, 전신주 둘
// 지킬 것: 전시대 앞(전시대 상자 ~ 통로)은 비우고, 전시대 뒤와 소품 사이 1.4 m 이상 걷는 길을 남긴다.
// 모두 c.statics(공용 재질)에 넣어 index.ts 의 mergeStatic 으로 재질별 한 덩어리가 된다.

import * as THREE from 'three';
import type { Ctx } from '../common';

const box = (c: Ctx, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  c.statics.add(m);
};
const cyl = (c: Ctx, r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 10, rx = 0, rz = 0): void => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  c.statics.add(m);
};

const WIRE_DZ = [-0.55, -0.2, 0.2, 0.55];

/** 전신주(나무 기둥 + 가로대 + 애자 넷) — 꼭대기 전선 높이를 돌려준다 */
function pole(c: Ctx, x: number, z: number): number {
  const H = 4.2;
  cyl(c, 0.11, H, c.M.woodDark, x, H / 2, z, 8);
  // 가로대는 선과 직각(z 방향), 애자 넷
  box(c, 0.12, 0.1, 1.3, c.M.wood, x, H - 0.35, z);
  for (const dz of WIRE_DZ) cyl(c, 0.045, 0.14, c.M.white, x, H - 0.22, z + dz, 8);
  // 받침돌
  box(c, 0.5, 0.12, 0.5, c.M.iron, x, 0.06, z);
  c.kit.collider.addCircle(x, z, 0.3);
  return H - 0.15;
}

/** 두 전신주 사이 전선 넷(애자 자리마다, 가운데를 조금 처지게 — 두 토막) */
function wires(c: Ctx, x0: number, x1: number, z: number, y: number): void {
  const sag = 0.25;
  const xm = (x0 + x1) / 2;
  for (const dz of WIRE_DZ)
    for (const [a, b, ya, yb] of [
      [x0, xm, y, y - sag],
      [xm, x1, y - sag, y]
    ] as const) {
      const L = Math.hypot(b - a, yb - ya);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 4), c.M.ink);
      m.position.set((a + b) / 2, (ya + yb) / 2, z + dz);
      m.rotation.z = Math.atan2(yb - ya, b - a) - Math.PI / 2;
      c.statics.add(m);
    }
}

/** 전신국 책상: 나무 책상 + 전건(받침·손잡이) + 받는 기계 상자 + 종이 띠 + 의자. 앞 = +z 를 ry 만큼 돌림 */
function officeDesk(c: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number, rx = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, 0, rz);
    g.add(m);
  };
  // 책상
  add(new THREE.BoxGeometry(1.6, 0.06, 0.8), c.M.wood, 0, 0.77, 0);
  add(new THREE.BoxGeometry(1.5, 0.14, 0.7), c.M.woodDark, 0, 0.67, 0);
  for (const sx of [-0.72, 0.72]) for (const sz of [-0.32, 0.32]) add(new THREE.BoxGeometry(0.07, 0.74, 0.07), c.M.woodDark, sx, 0.37, sz);
  // 서랍 상자(오른쪽)
  add(new THREE.BoxGeometry(0.45, 0.6, 0.66), c.M.woodLight, 0.5, 0.36, 0);
  // 전건: 받침 + 지렛대 + 손잡이
  add(new THREE.BoxGeometry(0.22, 0.03, 0.12), c.M.woodDark, -0.35, 0.815, 0.15);
  add(new THREE.BoxGeometry(0.2, 0.015, 0.025), c.M.brass, -0.35, 0.845, 0.15);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), c.M.ink, -0.26, 0.86, 0.15);
  // 받는 기계(상자 + 종이 띠 바퀴 + 흘러나온 종이 띠)
  add(new THREE.BoxGeometry(0.34, 0.18, 0.22), c.M.brassDark, 0.05, 0.89, -0.15);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14), c.M.paper, 0.05, 1.07, -0.15, Math.PI / 2);
  add(new THREE.BoxGeometry(0.7, 0.004, 0.04), c.M.paper, -0.35, 0.802, -0.05);
  // 서류 묶음
  add(new THREE.BoxGeometry(0.26, 0.03, 0.2), c.M.paper, 0.5, 0.815, 0.1);
  // 의자(앞쪽)
  add(new THREE.BoxGeometry(0.44, 0.05, 0.42), c.M.wood, -0.2, 0.46, 0.65);
  add(new THREE.BoxGeometry(0.44, 0.5, 0.05), c.M.wood, -0.2, 0.72, 0.86);
  for (const sx of [-0.18, 0.18]) for (const sz of [0.47, 0.83]) add(new THREE.BoxGeometry(0.04, 0.45, 0.04), c.M.woodDark, -0.2 + sx, 0.22, sz);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.updateMatrixWorld(true);
  for (const ch of [...g.children]) {
    ch.applyMatrix4(g.matrixWorld);
    c.statics.add(ch);
  }
  // 책상 + 의자 넓이
  const s = Math.sin(ry);
  const co = Math.cos(ry);
  c.kit.collider.addBox(x + s * 0.2, z + co * 0.2, 0.85, 0.65, ry);
}

/** 종이 띠 두루마리 선반(세 칸, 칸마다 두루마리 넷) */
function rollShelf(c: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number, rx = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.x = rx;
    g.add(m);
  };
  for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.05, 1.6, 0.42), c.M.woodDark, sx, 0.8, 0);
  add(new THREE.BoxGeometry(1.45, 1.6, 0.03), c.M.wood, 0, 0.8, -0.2);
  for (const y of [0.05, 0.55, 1.05, 1.58]) add(new THREE.BoxGeometry(1.4, 0.04, 0.42), c.M.wood, 0, y, 0);
  for (const y of [0.07, 0.57, 1.07])
    for (let i = 0; i < 4; i++) {
      add(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), c.M.paper, -0.48 + i * 0.32, y + 0.15, 0.02, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.065, 8), c.M.woodDark, -0.48 + i * 0.32, y + 0.15, 0.02, Math.PI / 2);
    }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.updateMatrixWorld(true);
  for (const ch of [...g.children]) {
    ch.applyMatrix4(g.matrixWorld);
    c.statics.add(ch);
  }
  c.kit.collider.addBox(x, z, 0.78, 0.26, ry);
}

/** 두루마리를 담은 나무 상자(뚜껑 열림) */
function rollCrate(c: Ctx, x: number, z: number): void {
  box(c, 0.9, 0.45, 0.6, c.M.woodLight, x, 0.225, z);
  for (let i = 0; i < 3; i++) cyl(c, 0.12, 0.06, c.M.paper, x - 0.27 + i * 0.27, 0.5, z, 14, Math.PI / 2);
  box(c, 0.9, 0.03, 0.6, c.M.wood, x, 0.62, z - 0.42, 0);
  c.kit.collider.addBox(x, z, 0.5, 0.35);
}

export function buildEraProps(c: Ctx): void {
  // 남쪽 뒤: 전신주 셋과 선(통로 쪽 전시대 상자는 z ≤ 7.4 → 소품은 z ≥ 9.6)
  const zS = 12.4;
  const xsS = [-11, -3, 5];
  let y = 0;
  for (const x of xsS) y = pole(c, x, zS);
  for (let i = 0; i + 1 < xsS.length; i++) wires(c, xsS[i]!, xsS[i + 1]!, zS, y);
  officeDesk(c, -7, 10.4, Math.PI); // 의자가 북쪽(통로 쪽), 앉으면 벽 쪽 책상을 봄
  officeDesk(c, 1, 10.4, Math.PI);
  rollShelf(c, 9, 12.9, 0);
  rollCrate(c, 8.6, 10.6);
  // 북쪽 뒤(z −7.6 까지 전시대 → 소품은 z ≤ −10): 전신국 사무실(x 3.6 ~ 9.4)과 겹치지 않게 서쪽에
  const zN = -12.6;
  const xsN = [-12, -4];
  for (const x of xsN) y = pole(c, x, zN);
  wires(c, xsN[0]!, xsN[1]!, zN, y);
  officeDesk(c, -8, -11.2, 0);
  rollCrate(c, -1.2, -11.6);
  rollShelf(c, 1.6, -13.0, 0);
}
