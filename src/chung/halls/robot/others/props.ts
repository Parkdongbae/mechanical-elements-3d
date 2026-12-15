// 구역을 채우는 실물 크기 소품(정적, 한 메시로 합침)과 구역 이름 매달린 간판(글자 판 한 장에 모아 한 번에 그림).
// 소품: 상자 더미·선반·안전 기둥·연석 블록(100 mm·200 mm)·공구 수레·고임목·콘.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { Bag, C, vcMat } from './parts';
import { OTHERS } from './data';

const YELLOW = 0xf2c230;
const ORANGE = 0xf27a2e;

function pallet(b: Bag, x: number, z: number, layers: number, ry = 0): void {
  b.rbox(1.05, 0.14, 1.2, 0.02, x, 0.07, z, 0x6b4f33);
  for (let l = 0; l < layers; l++)
    for (let ix = 0; ix < 2; ix++)
      for (let iz = 0; iz < 2; iz++) {
        const bx = x + (ix - 0.5) * 0.5;
        const bz = z + (iz - 0.5) * 0.55;
        b.rbox(0.47, 0.34, 0.52, 0.015, bx, 0.14 + 0.17 + l * 0.341, bz, (l + ix + iz) % 2 ? 0xc99a62 : 0xd6aa72, 0, ry);
      }
  // 둘러싼 띠
  b.box(1.06, 0.03, 1.22, x, 0.14 + 0.17 + (layers - 1) * 0.341 * 0.5, z, 0x2b3138);
}

function rack(b: Bag, x: number, z: number): void {
  const W = 1.7;
  const D = 0.55;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) b.box(0.05, 2.2, 0.05, x + (sx * W) / 2, 1.1, z + (sz * D) / 2, 0x3f6fae);
  for (const y of [0.25, 0.95, 1.65]) {
    b.box(W, 0.04, D, x, y, z, 0xc3ccd6);
    for (let i = 0; i < 3; i++) b.rbox(0.45, 0.4, 0.42, 0.02, x + (i - 1) * 0.55, y + 0.22, z, i % 2 ? 0xc99a62 : 0xd6aa72);
  }
  b.box(W, 0.04, D, x, 2.2, z, 0x3f6fae);
}

function bollard(b: Bag, x: number, z: number): void {
  b.cyl(0.07, 0.9, 'y', x, 0.45, z, YELLOW, 12);
  b.cyl(0.075, 0.1, 'y', x, 0.62, z, 0x20262d, 12);
  b.cyl(0.11, 0.03, 'y', x, 0.015, z, 0x20262d, 14);
}

function cone(b: Bag, x: number, z: number): void {
  b.geo(new THREE.ConeGeometry(0.1, 0.5, 14), ORANGE, new THREE.Matrix4().makeTranslation(x, 0.27, z));
  b.cyl(0.075, 0.07, 'y', x, 0.3, z, 0xf4f6f8, 14, 0.06);
  b.rbox(0.28, 0.03, 0.28, 0.01, x, 0.015, z, 0x20262d);
}

export function buildProps(kit: HallKit): number {
  const b = new Bag();
  // 물류 구역
  pallet(b, 10.5, -12.0, 3);
  pallet(b, 11.4, -11.9, 2);
  pallet(b, 17.5, -12.0, 3);
  pallet(b, 18.5, -11.0, 1);
  rack(b, 8.2, -12.5);
  for (const [x, z] of [[9.9, -7.4], [9.9, -11.8], [19.2, -7.4], [14.9, -7.35]] as const) bollard(b, x, z);
  // 착용 구역
  b.rbox(0.9, 0.62, 0.5, 0.03, 16.3, 0.45, -6.1, C.accent); // 공구 수레
  b.rbox(0.82, 0.03, 0.46, 0.01, 16.3, 0.78, -6.1, 0xc3ccd6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.04, 0.08, 'z', 16.3 + sx * 0.38, 0.06, -6.1 + sz * 0.2, 0x20262d, 10);
  for (const y of [0.36, 0.5, 0.64]) b.rbox(0.7, 0.1, 0.02, 0.01, 16.3, y, -5.84, 0x20262d);
  bollard(b, 19.3, -6.4);
  bollard(b, 19.3, 3.0);
  bollard(b, 16.2, 3.0);
  // 이동 구역: 연석 블록 100 mm · 200 mm, 콘
  b.rbox(1.0, 0.1, 0.7, 0.012, 11.6, 0.05, -3.9, 0xb8bec6);
  b.rbox(1.0, 0.2, 0.7, 0.012, 11.6, 0.1 + 0.0, -3.1, 0xa7aeb8);
  b.rbox(1.0, 0.015, 0.7, 0.005, 11.6, 0.108, -3.9, YELLOW);
  b.rbox(1.0, 0.015, 0.7, 0.005, 11.6, 0.208, -3.1, YELLOW);
  for (const [x, z] of [[7.0, -1.5], [7.0, -5.0], [11.2, -1.3]] as const) cone(b, x, z);
  // 충전·주차 구역: 고임목, 콘, 기둥
  for (const sz of [-0.62, 0.62]) {
    b.rbox(0.16, 0.1, 0.5, 0.02, 8.35, 0.05, 7.4 + sz, YELLOW);
    b.rbox(0.16, 0.1, 0.5, 0.02, 13.55, 0.05, 7.4 + sz, YELLOW);
  }
  for (const [x, z] of [[8.5, 11.4], [19.0, 11.4], [8.5, 4.7]] as const) bollard(b, x, z);
  cone(b, 12.5, 11.0);
  cone(b, 15.5, 11.0);
  const m = b.mesh(vcMat(0.55, 0.05));
  if (m) kit.root.add(m);

  buildBanners(kit);
  return 0;
}

function buildBanners(kit: HallKit): void {
  const Z = OTHERS.floor.zones;
  const list = [
    { x: 14.0, y: 5.4, z: -7.2, ry: 0, color: '#2f8fe0', name: Z[0]!, sub: OTHERS.floor.subs[0]! },
    { x: 17.7, y: 5.9, z: -1.6, ry: -Math.PI / 2, color: '#35b9a0', name: Z[1]!, sub: OTHERS.floor.subs[1]! },
    { x: 9.0, y: 4.2, z: -5.7, ry: 0, color: '#ef9f2f', name: Z[2]!, sub: OTHERS.floor.subs[2]! },
    { x: 14.3, y: 4.8, z: 4.6, ry: 0, color: '#7b72ee', name: Z[3]!, sub: OTHERS.floor.subs[3]! }
  ];
  const cw = 512;
  const ch = 160;
  const cv = document.createElement('canvas');
  cv.width = cw * 2;
  cv.height = ch * 2;
  const g = cv.getContext('2d')!;
  g.textBaseline = 'alphabetic';
  const dark = !kit.bright;
  list.forEach((s, i) => {
    const cx = (i % 2) * cw;
    const cy = Math.floor(i / 2) * ch;
    g.fillStyle = dark ? '#0f141c' : '#f4f8fc';
    roundRect(g, cx + 4, cy + 4, cw - 8, ch - 8, 22);
    g.fill();
    g.fillStyle = s.color;
    roundRect(g, cx + 4, cy + 4, 20, ch - 8, 10);
    g.fill();
    g.fillStyle = dark ? '#ffffff' : '#142235';
    g.font = `900 64px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(s.name, cx + 48, cy + 84);
    g.fillStyle = dark ? '#9fb0c4' : '#46566c';
    g.font = `600 30px ${FONT}`;
    g.fillText(s.sub, cx + 50, cy + 130);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const W = 3.3;
  const H = W * (ch / cw);
  list.forEach((s, i) => {
    const u0 = (i % 2) * 0.5;
    const v1 = 1 - Math.floor(i / 2) * 0.5;
    const base = pos.length / 3;
    const c = Math.cos(s.ry);
    const sn = Math.sin(s.ry);
    for (const [lx, ly, u, v] of [[-W / 2, -H / 2, u0, v1 - 0.5], [W / 2, -H / 2, u0 + 0.5, v1 - 0.5], [W / 2, H / 2, u0 + 0.5, v1], [-W / 2, H / 2, u0, v1]] as const) {
      pos.push(s.x + lx * c, s.y + ly, s.z - lx * sn);
      uv.push(u, v);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
  mesh.frustumCulled = false;
  kit.root.add(mesh);
  // 매다는 줄
  const rods = new Bag();
  for (const s of list) {
    const c = Math.cos(s.ry);
    const sn = Math.sin(s.ry);
    for (const sx of [-1, 1]) rods.cyl(0.012, kit.ceiling - s.y - 0.4, 'y', s.x + sx * 1.4 * c, s.y + (kit.ceiling - s.y) / 2 + 0.2, s.z - sx * 1.4 * sn, 0x5b6572, 6);
  }
  const rm = rods.mesh(vcMat(0.5, 0.3), false);
  if (rm) kit.root.add(rm);
}
