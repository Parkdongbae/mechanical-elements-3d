// 전화관 빈자리 채우기 — 그 시절 분위기 소품(이름표 없음, 일반 물건).
//   남쪽 뒤(z 9.6 ~ 11.6): 공중전화 부스 둘, 전화번호부 책장, 기다리는 의자
//   북쪽 뒤(z ≤ −9.8): 교환원 헤드셋 걸이, 전화번호부 책장
// 전시대 상자(북 z ≥ −7.4, 남 z ≤ 7.0)와 소품 사이 1.4 m 이상 걷는 길, 전시대 앞은 비운다.
// 모두 c.statics(공용 재질)에 넣어 index.ts 의 mergeStatic 으로 재질별 한 덩어리가 된다.

import * as THREE from 'three';
import type { Ctx } from './common';

type Add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;

/** 지역 좌표로 지은 뒤 [x, z]·돌림 ry 로 옮겨 정적 묶음에 넣는다 */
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

/** 공중전화 부스(나무 틀 + 유리 + 지붕 + 안쪽 벽걸이 전화기). 문 = +z(ry 로 돌림) */
function booth(c: Ctx, x: number, z: number, ry: number): void {
  const W = 0.95;
  const H = 2.3;
  place(c, x, z, ry, (add) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.07, H, 0.07), c.M.wood, (sx * W) / 2, H / 2, (sz * W) / 2);
    add(new THREE.BoxGeometry(W + 0.14, 0.16, W + 0.14), c.M.wood, 0, H + 0.08, 0);
    add(new THREE.BoxGeometry(W, 0.05, W), c.M.wood, 0, 0.025, 0);
    // 뒤(나무 판)·옆(유리)·문(유리 + 나무 아래판)
    add(new THREE.BoxGeometry(W, H - 0.1, 0.03), c.M.woodLight, 0, H / 2, -W / 2);
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.02, 1.4, W - 0.08), c.M.glass, (sx * W) / 2, 1.45, 0);
      add(new THREE.BoxGeometry(0.03, 0.7, W - 0.08), c.M.woodLight, (sx * W) / 2, 0.4, 0);
    }
    add(new THREE.BoxGeometry(W - 0.08, 1.4, 0.02), c.M.glass, 0, 1.45, W / 2);
    add(new THREE.BoxGeometry(W - 0.08, 0.7, 0.03), c.M.woodLight, 0, 0.4, W / 2);
    // 지붕 등(작은 판)
    add(new THREE.BoxGeometry(0.5, 0.12, 0.04), c.M.paper, 0, H + 0.02, W / 2 + 0.08);
    // 벽걸이 전화기: 상자 + 송화기 + 수화기 + 선반 위 번호부
    add(new THREE.BoxGeometry(0.26, 0.36, 0.14), c.M.ebonite, 0, 1.5, -W / 2 + 0.09);
    add(new THREE.CylinderGeometry(0.035, 0.05, 0.12, 10), c.M.ebonite, 0, 1.52, -W / 2 + 0.2, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), c.M.ebonite, 0.17, 1.55, -W / 2 + 0.12);
    add(new THREE.BoxGeometry(0.4, 0.03, 0.26), c.M.wood, 0, 1.05, -W / 2 + 0.15);
    add(new THREE.BoxGeometry(0.22, 0.06, 0.3), c.M.paper, 0, 1.1, -W / 2 + 0.15);
  });
  c.kit.collider.addBox(x, z, W / 2 + 0.1, W / 2 + 0.1, ry);
}

/** 전화번호부 책장(두꺼운 책 여러 권) */
function bookShelf(c: Ctx, x: number, z: number, ry: number): void {
  const cols = [c.M.ebonite, c.M.paper, c.M.wood];
  place(c, x, z, ry, (add) => {
    for (const sx of [-0.8, 0.8]) add(new THREE.BoxGeometry(0.05, 1.8, 0.36), c.M.wood, sx, 0.9, 0);
    add(new THREE.BoxGeometry(1.65, 1.8, 0.03), c.M.woodLight, 0, 0.9, -0.17);
    for (const y of [0.04, 0.62, 1.2, 1.78]) add(new THREE.BoxGeometry(1.6, 0.04, 0.36), c.M.wood, 0, y, 0);
    for (const [ri, y] of [0.06, 0.64, 1.22].entries()) {
      let bx = -0.74;
      for (let i = 0; bx < 0.68; i++) {
        const t = 0.09 + ((i * 7 + ri * 3) % 4) * 0.025;
        const h = 0.42 + ((i * 5 + ri) % 3) * 0.04;
        add(new THREE.BoxGeometry(t, h, 0.28), cols[(i + ri) % cols.length]!, bx + t / 2, y + h / 2, 0.01);
        bx += t + 0.012;
      }
    }
  });
  c.kit.collider.addBox(x, z, 0.88, 0.24, ry);
}

/** 교환원 헤드셋 걸이(기둥 + 가로대 + 헤드셋 넷: 머리띠·귀 덮개·말하는 깔때기) */
function headsetRack(c: Ctx, x: number, z: number, ry: number): void {
  place(c, x, z, ry, (add) => {
    add(new THREE.CylinderGeometry(0.25, 0.3, 0.06, 16), c.M.iron, 0, 0.03, 0);
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), c.M.iron, 0, 0.88, 0);
    add(new THREE.BoxGeometry(1.1, 0.04, 0.04), c.M.iron, 0, 1.68, 0);
    for (const hx of [-0.45, -0.15, 0.15, 0.45]) {
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), c.M.iron, hx, 1.61, 0);
      add(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), c.M.ebonite, hx, 1.46, 0);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), c.M.ebonite, hx - 0.09, 1.45, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), c.M.ebonite, hx + 0.09, 1.45, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.03, 0.012, 0.08, 10), c.M.brass, hx - 0.09, 1.38, 0.06, Math.PI / 2.6);
      add(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4), c.M.cord, hx + 0.09, 1.13, 0);
    }
  });
  c.kit.collider.addCircle(x, z, 0.4);
}

/** 기다리는 나무 의자(긴 의자) */
function bench(c: Ctx, x: number, z: number, ry: number): void {
  place(c, x, z, ry, (add) => {
    add(new THREE.BoxGeometry(1.6, 0.05, 0.42), c.M.woodLight, 0, 0.45, 0);
    add(new THREE.BoxGeometry(1.6, 0.4, 0.04), c.M.woodLight, 0, 0.72, -0.2);
    for (const sx of [-0.72, 0.72]) for (const sz of [-0.17, 0.17]) add(new THREE.BoxGeometry(0.05, 0.44, 0.05), c.M.wood, sx, 0.22, sz);
  });
  c.kit.collider.addBox(x, z, 0.85, 0.26, ry);
}

export function buildEraProps(c: Ctx): void {
  // 남쪽 뒤 — 벽을 등지고 북쪽(통로)을 본다: ry = π
  booth(c, -9.2, 10.6, Math.PI);
  booth(c, -7.8, 10.6, Math.PI);
  bench(c, -4.6, 11.2, Math.PI);
  bookShelf(c, 1.5, 11.4, Math.PI);
  booth(c, 10.2, 10.6, Math.PI);
  // 북쪽 뒤 — 벽을 등지고 남쪽을 본다: ry = 0
  headsetRack(c, -7.7, -9.7, 0); // 탄소 송화기 전시대 동쪽 뒤, 벽장 앞
  bookShelf(c, -10.0, -11.2, 0);
}
