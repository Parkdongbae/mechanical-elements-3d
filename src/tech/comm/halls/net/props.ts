// 컴퓨터·인터넷관 빈자리 채우기 — 그 시절 분위기 소품(이름표 없음, 일반 물건).
//   둘째 구역(그물을 잇다) 남쪽 뒤(z 8.4 ~ 10.6): 옛 단말기 책상 둘, 서버 선반 둘과 그 위 케이블 다발, 바닥 케이블 감개
//   첫째 구역(0과 1) 남쪽 뒤: 옛 단말기 책상 하나
// 전시대 상자(남 z ≤ 7.4)와 소품 사이 1.0 m 이상 비우고, 통로·띠(x = −10, 10 ± 0.7)·전시대 앞은 비운다.
// 모두 c.statics(공용 재질)에 넣어 index.ts 의 mergeStatic 으로 재질별 한 덩어리가 된다(화면 빛은 phosphor 하나).

import * as THREE from 'three';
import type { Ctx } from './common';

type Add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;

function place(c: Ctx, x: number, z: number, ry: number, build: (add: Add) => void): void {
  const g = new THREE.Group();
  build((geo, mat, px, py, pz, rx = 0, rry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, rry, rz);
    g.add(m);
  });
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.updateMatrixWorld(true);
  for (const ch of [...g.children]) {
    ch.applyMatrix4(g.matrixWorld);
    c.statics.add(ch);
  }
}

/** 옛 단말기 책상: 책상 + 볼록 화면 단말기(초록 글자 줄) + 자판 + 종이 더미 + 의자. 앞(사람 앉는 쪽) = +z 를 ry 만큼 돌림 */
function terminalDesk(c: Ctx, x: number, z: number, ry: number): void {
  place(c, x, z, ry, (add) => {
    add(new THREE.BoxGeometry(1.5, 0.05, 0.75), c.M.woodLight, 0, 0.74, 0);
    for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.05, 0.72, 0.7), c.M.steel, sx, 0.36, 0);
    // 단말기 몸통(뒤가 불룩한 상자) + 화면 + 글자 줄
    add(new THREE.BoxGeometry(0.5, 0.42, 0.45), c.M.cabinet, -0.2, 0.98, -0.1);
    add(new THREE.BoxGeometry(0.4, 0.34, 0.3), c.M.cabinet, -0.2, 0.96, -0.42);
    add(new THREE.BoxGeometry(0.38, 0.28, 0.01), c.M.screen, -0.2, 1.0, 0.126);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.16 + ((i * 3) % 4) * 0.04, 0.018, 0.004), c.M.phosphor, -0.28 + ((i * 3) % 4) * 0.02, 1.08 - i * 0.05, 0.133);
    // 자판
    add(new THREE.BoxGeometry(0.46, 0.04, 0.17), c.M.cabinet, -0.2, 0.785, 0.24, 0.08);
    // 연속 용지 더미(접힌 종이)
    add(new THREE.BoxGeometry(0.38, 0.12, 0.28), c.M.paper, 0.45, 0.83, -0.05);
    add(new THREE.BoxGeometry(0.38, 0.004, 0.5), c.M.paper, 0.45, 0.6, 0.28, -0.9);
    // 의자(바퀴 다리 + 앉는 판 + 등받이)
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), c.M.steel, -0.2, 0.22, 0.72);
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 5), c.M.steel, -0.2, 0.03, 0.72);
    add(new THREE.BoxGeometry(0.44, 0.07, 0.42), c.M.cord, -0.2, 0.46, 0.72);
    add(new THREE.BoxGeometry(0.42, 0.42, 0.06), c.M.cord, -0.2, 0.75, 0.93);
  });
  const s = Math.sin(ry);
  const co = Math.cos(ry);
  c.kit.collider.addBox(x + s * 0.25, z + co * 0.25, 0.8, 0.65, ry);
}

/** 서버 선반(철 틀 + 상자 여럿 + 앞 불빛) 한 칸(지역 좌표, 앞 = +z) */
function rack(c: Ctx, add: Add, lx: number): void {
  const H = 2.0;
  add(new THREE.BoxGeometry(0.62, H, 0.8), c.M.steel, lx, H / 2, 0);
  for (let i = 0; i < 7; i++) {
    const y = 0.25 + i * 0.25;
    add(new THREE.BoxGeometry(0.54, 0.18, 0.02), c.M.cabinet, lx, y, 0.405);
    add(new THREE.BoxGeometry(0.04, 0.02, 0.01), c.M.phosphor, lx - 0.2 + ((i * 5) % 3) * 0.05, y + 0.04, 0.418);
  }
}

/** 서버 선반 한 줄 + 위 케이블 다발(벽까지) + 바닥 케이블 감개 */
function rackRow(c: Ctx, x: number, z: number, n: number, wallZ: number): void {
  const W = 0.66;
  // 선반 앞면(+z)을 통로(북쪽) 쪽으로: π 돌림
  place(c, x, z, Math.PI, (add) => {
    for (let i = 0; i < n; i++) rack(c, add, (i - (n - 1) / 2) * W);
  });
  // 케이블 다발: 선반 위(y 2.05)에서 벽(z = wallZ)까지 여섯 가닥, 벽을 따라 위로
  const cols = [c.M.cord, c.M.glowGrid, c.M.cord, c.M.copper, c.M.cord, c.M.glowGrid];
  const len = Math.abs(wallZ - z);
  cols.forEach((m, i) => {
    const off = (i - 2.5) * 0.05;
    const run = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), m);
    run.rotation.x = Math.PI / 2;
    run.position.set(x + off, 2.06 + (i % 2) * 0.03, (z + wallZ) / 2);
    c.statics.add(run);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 6), m);
    up.position.set(x + off, 2.86 + (i % 2) * 0.03, wallZ - 0.05);
    c.statics.add(up);
  });
  // 다발을 묶은 띠 셋
  for (let k = 1; k <= 3; k++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.04), c.M.steel);
    band.position.set(x, 2.07, z + ((wallZ - z) * k) / 4);
    c.statics.add(band);
  }
  c.kit.collider.addBox(x, z, (n * W) / 2 + 0.05, 0.45);
}

/** 바닥에 둔 케이블 감개(나무 원판 둘 + 감긴 케이블) */
function cableDrum(c: Ctx, x: number, z: number): void {
  place(c, x, z, 0, (add) => {
    for (const sx of [-0.28, 0.28]) add(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20), c.M.wood, sx, 0.55, 0, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 20), c.M.cord, 0, 0.55, 0, 0, 0, Math.PI / 2);
  });
  c.kit.collider.addBox(x, z, 0.35, 0.6);
}

export function buildEraProps(c: Ctx): void {
  // 둘째 구역 남쪽 뒤(남쪽 벽 z = 12, 벽 앞 물건 x 2 ~ 7 · z ≥ 11.1)
  terminalDesk(c, -1.6, 8.9, Math.PI); // 의자가 통로 쪽, 앉으면 벽 쪽 단말기를 봄
  terminalDesk(c, 1.6, 8.9, Math.PI);
  // 벽 앞 테이프 장치(x 2 ~ 7)를 가리지 않게 그 동쪽에(띠 x = 10 − 0.7 까지)
  rackRow(c, 8.35, 10.2, 2, 12);
  cableDrum(c, -4.0, 9.6);
  // 첫째 구역 남쪽 뒤(전시대 x −18 ~ −14.5, −8 ~ −4.5 사이)
  terminalDesk(c, -11.9, 9.2, Math.PI);
}
