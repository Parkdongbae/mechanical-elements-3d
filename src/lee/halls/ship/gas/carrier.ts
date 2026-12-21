// 전시대 ship-lng-why: 액화 천연가스 운반선 큰 모형(길이 12 m, 작게 줄인 모형 — 실물 비례)과 「상자 600개 → 1개」 분자 그림.
// 운반선은 오른쪽 뱃전(+z, 관람객 쪽)의 화물창 구간을 배 가운데 줄까지 잘라 내 화물창 넷과 그 속 액체가 보이게 했다.
// 선체 곡면(hull.ts) · 이중 바닥과 트렁크 갑판(잘린 면은 주황) · 화물창 안쪽 주름막 · 갑판 배관·돔·환기 기둥 · 선교와 굴뚝 · 프로펠러와 키.
// 분자 그림: 온도 손잡이를 내리면 분자가 느려지고, 약 영하 162 ℃에서 상자 600개(격자)가 상자 1개로 모이며 액체가 된다(H201).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { boxPlinth, canvasTex, light, MID, person, tagSheet, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag, tube } from './bag';
import { HullShape, hullGeometry, tankHalf, tankShell, clipBelow, prism } from './hull';
import { Demo, focusFit, head, tail, SPOT, clamp01, smooth, type Disp } from './util';

const S = SPOT.why;
const BX = SPOT.box;
export const SHIP = { L: 12, B: 1.9, D: 1.06, WL: 0.46 };
/** 용골 밑 높이(받침 윗면 + 괴목) */
const KEEL_Y = S.h + 0.12;
const CUT_A = -3.4;
const CUT_B = 3.9;
const TANK_X = [-3.4, -1.55, 0.3, 2.15, 3.9];
const Y0 = 0.11;
const Y1 = SHIP.D + 0.14;
const TW = 0.5;
const LIQ = 0.93;

const C = {
  bottom: 0x8e2f26,
  boot: 0x17191d,
  side: 0x26344c,
  deck: 0x5a7262,
  cut: 0xe8743a,
  trunk: 0x8f9aa3,
  white: 0xe9ecef,
  grey: 0x9aa3ab,
  dark: 0x2a2f36,
  win: 0x152230,
  pipe: 0xd6dade,
  pipeY: 0xd9b23a,
  orange: 0xf07c2a,
  funnel: 0x31363d,
  bronze: 0xb08a4a
};

/** 화물창 주름막 무늬(큰 주름·작은 주름 격자) */
function membraneTex(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#c6ccd3';
    g.fillRect(0, 0, 256, 256);
    const ridge = (horiz: boolean, p: number, w: number, hi: string, lo: string): void => {
      const gr = horiz ? g.createLinearGradient(0, p - w, 0, p + w) : g.createLinearGradient(p - w, 0, p + w, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.35, hi);
      gr.addColorStop(0.65, lo);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      if (horiz) g.fillRect(0, p - w, 256, w * 2);
      else g.fillRect(p - w, 0, w * 2, 256);
    };
    for (const p of [64, 192]) {
      ridge(true, p, 12, 'rgba(255,255,255,0.85)', 'rgba(70,80,92,0.7)');
      ridge(false, p, 12, 'rgba(255,255,255,0.85)', 'rgba(70,80,92,0.7)');
    }
    for (const p of [0, 128]) {
      ridge(true, p, 6, 'rgba(255,255,255,0.6)', 'rgba(70,80,92,0.5)');
      ridge(false, p, 6, 'rgba(255,255,255,0.6)', 'rgba(70,80,92,0.5)');
    }
    g.strokeStyle = 'rgba(90,100,112,0.35)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, 254, 254);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 운반선 모형(지역 좌표: x 길이 +x 뱃머리, y 용골 밑 0, z 폭). 정적인 것만 */
function buildShip(c: Ctx): { group: THREE.Group } {
  const g = new THREE.Group();
  const bag = new ColorBag();
  const hull = new HullShape({ L: SHIP.L, B: SHIP.B, D: SHIP.D, WL: SHIP.WL, midA: -0.3, midB: 0.22, transom: 0.55 });
  const L = SHIP.L;
  const D = SHIP.D;
  const uA = CUT_A / L;
  const uB = CUT_B / L;
  // ── 선체 ──
  bag.addColored(hullGeometry(hull, { bottom: C.bottom, boot: C.boot, side: C.side, deck: C.deck, cut: C.cut }, { a: uA, b: uB, hole: TW + 0.04 }));
  // 이중 바닥 잘린 면(z = 0, 주황)
  bag.add(new THREE.PlaneGeometry(CUT_B - CUT_A, Y0), C.cut, [(CUT_A + CUT_B) / 2, Y0 / 2, 0.001]);
  // ── 화물창 넷 ──
  const memMat = c.P.get('gas:membrane', () => {
    const tx = membraneTex();
    return new THREE.MeshStandardMaterial({ map: tx, color: 0xffffff, metalness: 0.55, roughness: 0.32, side: THREE.DoubleSide });
  });
  const liqMat = c.P.get('gas:lngLiquid', () => new THREE.MeshStandardMaterial({ color: 0x8fd6ff, emissive: 0x2a6f9a, emissiveIntensity: c.bright ? 0.25 : 0.55, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0, depthWrite: false }));
  for (let i = 0; i < 4; i++) {
    const x0 = TANK_X[i]! + 0.045;
    const x1 = TANK_X[i + 1]! - 0.045;
    // 앞쪽 끝(좁아지는 곳)에 맞춘 단면
    const ue = Math.max(Math.abs(x0), Math.abs(x1)) === Math.abs(x1) ? x1 / L : x0 / L;
    const a = Math.min(0.85, hull.widthAt(ue, 0.45) - 0.1);
    const bw = hull.widthAt(ue, Y0 + 0.02) - 0.1;
    const c1 = Math.max(0.22, a - bw + 0.14);
    const poly = tankHalf(a, Y0, D, Y1, c1, TW);
    const shell = new THREE.Mesh(tankShell(poly, x0, x1, 0.26), memMat);
    g.add(shell);
    const liq = new THREE.Mesh(prism(clipBelow(poly, LIQ), x0 + 0.004, x1 - 0.004), liqMat);
    liq.renderOrder = 2;
    g.add(liq);
    // 사이 막이(코퍼댐, 잘린 면 주황)
    if (i > 0) bag.addColored(colorize(prism(poly, TANK_X[i]! - 0.045, TANK_X[i]! + 0.045), C.cut));
    // 갑판 위 돔 둘(가운데 줄 바로 왼쪽)
    const xm = (x0 + x1) / 2;
    bag.add(new THREE.CylinderGeometry(0.075, 0.08, 0.08, 16), C.grey, [xm + 0.2, Y1 + 0.07, -0.2]);
    bag.add(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 14), C.grey, [xm - 0.35, Y1 + 0.06, -0.2]);
    // 환기 기둥(화물창 앞쪽)
    const v = tube([x1 - 0.15, Y1 + 0.03, -0.42], [x1 - 0.15, Y1 + 0.62, -0.42], 0.018);
    bag.addM(v.geo, C.white, v.m);
    bag.add(new THREE.CylinderGeometry(0.03, 0.022, 0.04, 10), C.dark, [x1 - 0.15, Y1 + 0.64, -0.42]);
  }
  // ── 트렁크 갑판(화물창 윗부분을 덮는 높은 갑판): 왼쪽 벽 + 윗판, 잘린 면은 주황 ──
  const tl = CUT_B - CUT_A;
  const tx = (CUT_A + CUT_B) / 2;
  bag.add(new THREE.BoxGeometry(tl, Y1 + 0.03 - D + 0.01, 0.04), C.trunk, [tx, (D - 0.01 + Y1 + 0.03) / 2, -TW - 0.02]);
  bag.add(new THREE.BoxGeometry(tl, 0.03, TW + 0.04), C.trunk, [tx, Y1 + 0.015, -(TW + 0.04) / 2]);
  bag.add(new THREE.PlaneGeometry(tl, 0.03), C.cut, [tx, Y1 + 0.015, 0.0015]);
  // 트렁크 위 배관(세 줄) + 받침 + 걷는 길
  const py = Y1 + 0.03;
  for (const [pz, r, col] of [
    [-0.1, 0.022, C.pipe],
    [-0.17, 0.016, C.pipe],
    [-0.23, 0.013, C.pipeY]
  ] as const) {
    const p = tube([CUT_A - 0.2, py + 0.06, pz], [CUT_B - 0.05, py + 0.06, pz], r, 10);
    bag.addM(p.geo, col, p.m);
  }
  for (let x = CUT_A; x <= CUT_B; x += 0.45) bag.add(new THREE.BoxGeometry(0.02, 0.05, 0.2), C.dark, [x, py + 0.025, -0.165]);
  bag.add(new THREE.BoxGeometry(tl, 0.012, 0.09), C.grey, [tx, py + 0.09, -0.38]);
  for (let x = CUT_A; x <= CUT_B; x += 0.3) bag.add(new THREE.BoxGeometry(0.012, 0.09, 0.012), C.dark, [x, py + 0.045, -0.38]);
  // 짐 싣는 곳(가운데, 왼쪽 뱃전): 배관 다발 + 기중기
  const mx = 0.3;
  for (let k = 0; k < 4; k++) {
    const p = tube([mx - 0.15 + k * 0.1, D + 0.02, -0.55], [mx - 0.15 + k * 0.1, D + 0.02, -0.88], 0.018);
    bag.addM(p.geo, C.pipe, p.m);
  }
  bag.add(new THREE.BoxGeometry(0.5, 0.02, 0.3), C.dark, [mx, D + 0.08, -0.72]);
  bag.add(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 10), C.orange, [mx + 0.45, D + 0.15, -0.78]);
  const jib = tube([mx + 0.45, D + 0.3, -0.78], [mx - 0.05, D + 0.55, -0.7], 0.016);
  bag.addM(jib.geo, C.orange, jib.m);
  // 화물 기계실(트렁크 뒤쪽 끝)
  bag.add(new THREE.BoxGeometry(0.55, 0.2, 0.46), C.white, [CUT_A + 0.35, Y1 + 0.13, -0.27]);
  // ── 배꼬리: 거주 구역 + 선교 + 굴뚝 ──
  const ax0 = -5.25;
  const ax1 = -4.35;
  const deckH = 0.118;
  const levels = 6;
  for (let k = 0; k < levels; k++) {
    const w = 1.32 - (k > 3 ? 0.1 : 0);
    const y = D + k * deckH;
    bag.add(new THREE.BoxGeometry(ax1 - ax0 - (k > 3 ? 0.08 : 0), deckH - 0.006, w), C.white, [(ax0 + ax1) / 2, y + deckH / 2, 0]);
    // 창 띠(앞·양옆)
    bag.add(new THREE.BoxGeometry(0.004, 0.03, w - 0.14), C.win, [ax1 - (k > 3 ? 0.04 : 0) + 0.002, y + deckH * 0.58, 0]);
    for (const sz of [-1, 1]) bag.add(new THREE.BoxGeometry(ax1 - ax0 - 0.2, 0.03, 0.004), C.win, [(ax0 + ax1) / 2, y + deckH * 0.58, sz * (w / 2 + 0.002)]);
    if (k === 3) bag.add(new THREE.BoxGeometry(ax1 - ax0 + 0.02, 0.012, w + 0.02), C.grey, [(ax0 + ax1) / 2, y + deckH - 0.003, 0]);
  }
  // 선교(맨 위, 양쪽 날개가 뱃전 끝까지)
  const by = D + levels * deckH;
  bag.add(new THREE.BoxGeometry(0.55, 0.12, 1.9), C.white, [ax1 - 0.3, by + 0.06, 0]);
  bag.add(new THREE.BoxGeometry(0.004, 0.05, 1.7), C.win, [ax1 - 0.025 + 0.002, by + 0.075, 0]);
  bag.add(new THREE.BoxGeometry(0.6, 0.015, 1.94), C.grey, [ax1 - 0.3, by + 0.127, 0]);
  // 돛대(레이더)
  const m1 = tube([ax1 - 0.35, by + 0.13, 0], [ax1 - 0.35, by + 0.55, 0], 0.016);
  bag.addM(m1.geo, C.white, m1.m);
  bag.add(new THREE.BoxGeometry(0.03, 0.012, 0.34), C.dark, [ax1 - 0.35, by + 0.45, 0]);
  bag.add(new THREE.BoxGeometry(0.03, 0.012, 0.26), C.dark, [ax1 - 0.35, by + 0.36, 0]);
  // 굴뚝(거주 구역 뒤, 선교보다 조금 높게 — 뒤로 조금 기운 상자 + 배기관)
  const fun = new THREE.BoxGeometry(0.3, 0.86, 0.44);
  fun.translate(0, 0.43, 0);
  bag.add(fun, C.funnel, [-5.42, D, 0], [0, 0, 0.08]);
  for (const dz of [-0.08, 0.08]) bag.add(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), C.dark, [-5.5, D + 0.9, dz]);
  // 구명정(배꼬리 끝 미끄럼틀 위 주황 배, 뒤로 기울어 있음)
  const boat = new THREE.CapsuleGeometry(0.06, 0.22, 4, 10);
  boat.rotateZ(Math.PI / 2);
  bag.add(boat, C.orange, [-5.78, D + 0.13, 0], [0, 0, 0.42]);
  bag.add(new THREE.BoxGeometry(0.36, 0.02, 0.16), C.dark, [-5.76, D + 0.06, 0], [0, 0, 0.42]);
  // 뱃머리: 앞 돛대 + 계선 기계
  const fm = tube([5.55, D + 0.07, 0], [5.55, D + 0.62, 0], 0.016);
  bag.addM(fm.geo, C.white, fm.m);
  for (const dz of [-0.25, 0.25]) bag.add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), C.dark, [5.1, D + 0.1, dz], [Math.PI / 2, 0, 0]);
  // 구상 선수(공 모양 뱃머리 아래)
  const bulb = new THREE.SphereGeometry(1, 24, 14);
  bulb.scale(0.5, 0.17, 0.14);
  bag.add(bulb, C.bottom, [5.52, 0.27, 0]);
  // 배꼬리 아래: 지느러미 + 축 + 프로펠러 + 키
  bag.add(new THREE.BoxGeometry(1.3, 0.34, 0.06), C.bottom, [-4.75, 0.2, 0]);
  const shaft = tube([-5.25, 0.2, 0], [-5.62, 0.2, 0], 0.03);
  bag.addM(shaft.geo, C.bronze, shaft.m);
  bag.add(new THREE.SphereGeometry(0.045, 12, 8), C.bronze, [-5.64, 0.2, 0]);
  for (let k = 0; k < 4; k++) {
    const bl = new THREE.BoxGeometry(0.02, 0.16, 0.07);
    bl.translate(0, 0.08, 0);
    bl.rotateY(0.5);
    bl.rotateX((k * Math.PI) / 2);
    bag.add(bl, C.bronze, [-5.64, 0.2, 0]);
  }
  bag.add(new THREE.BoxGeometry(0.2, 0.42, 0.04), C.bottom, [-5.86, 0.3, 0]);
  // 괴목(배를 받치는 나무토막)
  const blocks = new ColorBag();
  for (const x of [-3.6, -2.4, -1.2, 0, 1.2, 2.4]) blocks.add(new THREE.BoxGeometry(0.28, 0.12, 0.42), 0x6e4a2c, [x, -0.06, 0]);
  const hullMesh = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }));
  g.add(hullMesh);
  g.add(blocks.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 })));
  return { group: g };
}

/** 색 속성 붙이기 */
function colorize(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position!.count;
  const c = new THREE.Color(color);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 묶음 속 메시를 세계 좌표로 c.statics 에 옮긴다(합치기 대상) */
export function toStatics(c: Ctx, grp: THREE.Object3D): void {
  grp.updateMatrixWorld(true);
  const list: THREE.Mesh[] = [];
  grp.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  for (const m of list) c.statics.attach(m);
}

// ── 상자 600개 → 1개 ──
const NX = 10;
const NY = 6;
const NZ = 10;
const CELL = 0.13;
const NMOL = 100;

export function buildWhy(c: Ctx): Disp {
  const kit = c.kit;
  const T = GAS.why;
  const U = GAS.ui.why;
  const obj = new THREE.Group();
  obj.name = 'gas-why';

  // 받침 둘(배 · 분자 상자)
  boxPlinth(c, S.x, S.z, S.hw, S.hd, S.h);
  boxPlinth(c, BX.x, BX.z, BX.hw, BX.hd, BX.h);
  const ship = buildShip(c);
  ship.group.position.set(S.x, KEEL_Y, S.z);
  c.statics.add(ship.group);
  toStatics(c, ship.group);
  ship.group.removeFromParent();
  // 크기 견줌: 사람 인형(배 받침 앞, 뱃머리 쪽)
  const man = person(c.M.mannequin, 1.7);
  man.position.set(S.x + 5.3, 0, S.z + S.hd + 0.55);
  man.rotation.y = -0.4;
  c.statics.add(man);
  kit.collider.addCircle(S.x + 5.3, S.z + S.hd + 0.55, 0.35);

  // 조명(중간 색)
  light(c, [S.x - 3, kit.ceiling - 0.6, S.z + 4.5], [S.x - 2.5, 1.2, S.z], { color: MID, intensity: 220, angle: 0.55, lens: 'mid' });
  light(c, [S.x + 3, kit.ceiling - 0.6, S.z + 4.5], [S.x + 2.5, 1.2, S.z], { color: MID, intensity: 220, angle: 0.55, lens: 'mid' });
  light(c, [BX.x - 0.6, kit.ceiling - 0.6, BX.z + 3], [BX.x, BX.h + 0.5, BX.z], { color: MID, intensity: 160, angle: 0.4, lens: 'mid' });

  // ── 분자 상자(움직이는 것 — kit.root 아래, 전시대 묶음 obj 에) ──
  const ox = BX.x - S.x;
  const oz = BX.z - S.z;
  const by = BX.h + 0.02;
  const W = NX * CELL;
  const H = NY * CELL;
  const Dz = NZ * CELL;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.04, H + 0.04, Dz + 0.04),
    new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide })
  );
  glass.position.set(ox, by + H / 2 + 0.02, oz);
  glass.renderOrder = 4;
  obj.add(glass);
  const frameM = c.M.frame;
  const fb = new ColorBag();
  for (const [sx, sy, sz, px, py, pz] of edges(W + 0.05, H + 0.05, Dz + 0.05)) fb.add(new THREE.BoxGeometry(sx, sy, sz), 0x3a4049, [px, py, pz]);
  const frame = fb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, color: (frameM as THREE.MeshStandardMaterial).color, roughness: 0.4, metalness: 0.6 }));
  frame.position.set(ox, by + H / 2 + 0.02, oz);
  obj.add(frame);
  // 격자 상자 600개(테두리 무늬 상자, 인스턴스)
  const cellTex = canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(150,210,255,0.95)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 60, 60);
  });
  const cellMat = new THREE.MeshBasicMaterial({ map: cellTex, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, color: c.bright ? 0x2a6aa8 : 0xffffff });
  const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL * 0.96, CELL * 0.96, CELL * 0.96), cellMat, NX * NY * NZ);
  cells.renderOrder = 3;
  cells.position.set(ox, by + 0.02, oz);
  obj.add(cells);
  const home: THREE.Vector3[] = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) home.push(new THREE.Vector3((i - NX / 2 + 0.5) * CELL, (j + 0.5) * CELL, (k - NZ / 2 + 0.5) * CELL));
  const center = new THREE.Vector3(0, CELL / 2, 0);
  // 분자(인스턴스 공)
  const molMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x3a8ad0, emissiveIntensity: c.bright ? 0.3 : 0.8, roughness: 0.3 });
  const mols = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), molMat, NMOL);
  mols.position.copy(cells.position);
  obj.add(mols);
  const mp: THREE.Vector3[] = [];
  const mv: THREE.Vector3[] = [];
  const packed: THREE.Vector3[] = [];
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < NMOL; i++) {
    mp.push(new THREE.Vector3((rnd() - 0.5) * W * 0.95, rnd() * H * 0.95 + 0.01, (rnd() - 0.5) * Dz * 0.95));
    mv.push(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(0.5));
    // 작은 상자 안 빽빽한 자리(5×4×5)
    const a = i % 5;
    const b = Math.floor(i / 25);
    const d = Math.floor(i / 5) % 5;
    packed.push(new THREE.Vector3((a - 2) * CELL * 0.19, (b + 0.5) * CELL * 0.24, (d - 2) * CELL * 0.19));
  }
  // 액체(작은 상자 속 푸른 덩어리)
  const liq = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.9, CELL * 0.9, CELL * 0.9), new THREE.MeshStandardMaterial({ color: 0x6fc4ff, emissive: 0x2a7fc0, emissiveIntensity: c.bright ? 0.35 : 0.9, transparent: true, opacity: 0, roughness: 0.1, depthWrite: false }));
  liq.position.set(ox, by + 0.02 + CELL / 2, oz);
  liq.renderOrder = 2;
  obj.add(liq);
  // 온도계 막대(상자 옆, 빛을 받지 않는 판)
  const thermo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.05), new THREE.MeshBasicMaterial({ color: 0xff8a3a, toneMapped: false }));
  thermo.position.set(ox + W / 2 + 0.16, by + 0.02, oz + Dz / 2 - 0.05);
  obj.add(thermo);
  const tube0 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, H + 0.1, 12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }));
  tube0.position.set(ox + W / 2 + 0.16, by + 0.02 + (H + 0.1) / 2, oz + Dz / 2 - 0.05);
  obj.add(tube0);

  // ── 이름표 ──
  const tags: TagItem[] = [
    { text: U.tags.ship, pos: [-1.5, KEEL_Y + 2.35, 0.25] },
    { text: U.tags.bridge, pos: [-4.8, KEEL_Y + 2.0, 0.98], yaw: 0 },
    { text: U.tags.tanks, pos: [0.25, KEEL_Y + 1.62, 0.55] },
    { text: U.tags.cut, pos: [0.25, KEEL_Y - 0.03 + 0.0, S.hd + 0.02], pitch: -0.3 },
    { text: U.tags.pipes, pos: [2.9, KEEL_Y + 1.5, -0.1] },
    { text: U.tags.liquid, pos: [-2.47, KEEL_Y + 0.62, 0.15] },
    { text: U.tags.person, pos: [5.3, 1.95, S.hd + 0.55] },
    { text: U.tags.box, pos: [ox, by + H + 0.32, oz + 0.2] },
    { text: GAS.scaleSmall, pos: [-3.6, S.h + 0.12, S.hd + 0.02], pitch: -0.3 }
  ];
  const sheet = tagSheet(tags, 0.085);
  obj.add(sheet);

  // ── 움직임 ──
  const st = { T: 0, shown: 0 };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const tColor = new THREE.Color();
  const apply = (dt: number): void => {
    st.shown += (st.T - st.shown) * Math.min(1, dt * 4);
    const T0 = st.shown;
    const p = smooth(0.82, 1.0, T0);
    // 격자 상자: 모두 가운데 한 상자로 모인다
    for (let i = 0; i < home.length; i++) {
      const h = home[i]!;
      const d = h.distanceTo(center);
      const local = clamp01(p * 1.35 - (d / 1.0) * 0.35);
      pv.copy(h).lerp(center, local);
      sc.setScalar(1);
      if (local > 0.98 && i !== 0) sc.setScalar(0.001);
      m4.compose(pv, q, sc);
      cells.setMatrixAt(i, m4);
    }
    cells.instanceMatrix.needsUpdate = true;
    cellMat.opacity = 0.5 + 0.35 * p;
    // 분자
    const speed = 1 - 0.8 * smooth(0, 0.85, T0);
    for (let i = 0; i < NMOL; i++) {
      const pos = mp[i]!;
      const v = mv[i]!;
      pos.addScaledVector(v, dt * speed * (1 - p));
      if (pos.x < -W / 2 + 0.02 || pos.x > W / 2 - 0.02) v.x *= -1;
      if (pos.y < 0.02 || pos.y > H - 0.02) v.y *= -1;
      if (pos.z < -Dz / 2 + 0.02 || pos.z > Dz / 2 - 0.02) v.z *= -1;
      pos.x = Math.max(-W / 2 + 0.02, Math.min(W / 2 - 0.02, pos.x));
      pos.y = Math.max(0.02, Math.min(H - 0.02, pos.y));
      pos.z = Math.max(-Dz / 2 + 0.02, Math.min(Dz / 2 - 0.02, pos.z));
      pv.copy(pos).lerp(packed[i]!, p);
      sc.setScalar(1 - 0.55 * p);
      m4.compose(pv, q, sc);
      mols.setMatrixAt(i, m4);
    }
    mols.instanceMatrix.needsUpdate = true;
    (liq.material as THREE.MeshStandardMaterial).opacity = 0.75 * smooth(0.75, 1, p);
    thermo.scale.y = Math.max(0.02, (1 - T0) * (H + 0.06));
    thermo.position.y = by + 0.02 + thermo.scale.y / 2;
    tColor.setHex(0xff8a3a).lerp(new THREE.Color(0x3a8aff), T0);
    (thermo.material as THREE.MeshBasicMaterial).color.copy(tColor);
  };
  apply(1);

  const demo = new Demo();
  const exp = new WhyExp(st, demo);
  return {
    object: obj,
    experience: exp,
    update(dt) {
      demo.update(dt);
      if (exp.demoT >= 0) {
        exp.demoT += dt;
        st.T = smooth(0.4, 6.2, exp.demoT);
        exp.sync();
        if (exp.demoT > 6.6) {
          exp.demoT = -1;
          exp.done();
        }
      }
      apply(Math.min(dt, 0.05));
    },
    dispose() {
      cellTex.dispose();
    }
  };

  function edges(w: number, h: number, d: number): [number, number, number, number, number, number][] {
    const r = 0.018;
    const out: [number, number, number, number, number, number][] = [];
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) out.push([w, r, r, 0, (sy * h) / 2, (sz * d) / 2]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push([r, h, r, (sx * w) / 2, 0, (sz * d) / 2]);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push([r, r, d, (sx * w) / 2, (sy * h) / 2, 0]);
    return out;
  }
  void T;
}

class WhyExp implements Experience {
  demoT = -1;
  private slider: { set(v: number): void } | null = null;
  private meter: { set(k: number, text?: string): void } | null = null;
  private note: HTMLElement | null = null;
  constructor(
    private st: { T: number; shown: number },
    private demo: Demo
  ) {}
  sync(): void {
    this.slider?.set(Math.round(this.st.T * 100));
    this.refresh();
  }
  done(): void {
    if (this.note) this.note.textContent = GAS.demoDone;
  }
  private refresh(): void {
    const U = GAS.ui.why;
    const T = this.st.T;
    const i = T < 0.06 ? 0 : T < 0.97 ? 1 : 2;
    const vol = T < 0.82 ? 1 : 1 - smooth(0.82, 1, T) * (1 - 1 / 600);
    this.meter?.set(vol, U.vState[i]!);
    if (this.note && this.demoT < 0) this.note.textContent = U.state[i]!;
  }
  enter(x: ExperienceCtx): void {
    const T = GAS.why;
    const U = GAS.ui.why;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: U.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.st.T * 100),
      ends: [U.ends[0]!, U.ends[1]!],
      format: (v) => U.tState[v <= 5 ? 0 : v >= 97 ? 2 : 1]!,
      onInput: (v) => {
        this.demoT = -1;
        this.st.T = v / 100;
        this.refresh();
      }
    });
    this.meter = x.panel.meter(U.meter);
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.button(GAS.demo, () => {
      this.st.T = 0;
      this.st.shown = 0;
      this.demoT = 0;
      sfx('whoosh', 0.4);
    });
    tail(x, T);
    this.refresh();
    // 분자 상자(뱃머리 곁)와 뱃머리·사람 키가 함께 보이게 — 조작 칸이 오른쪽을 가리므로 상자가 화면 가운데 왼쪽에 오도록
    // 좁은 세로 화면은 거리를 1.7배로 늘리므로 카메라가 앞 전시대(끓는 가스) 속으로 들어가지 않게 더 높고 가깝게
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.7;
    focusFit(x, narrow ? { pos: [S.x + 7.7, 3.65, S.z + 2.8], target: [S.x + 8.9, 1.05, S.z] } : { pos: [S.x + 7.0, 3.3, S.z + 5.4], target: [S.x + 8.9, 1.05, S.z] }, 1.1);
    x.setOrbitLimits(3, 16);
    void this.demo;
  }
  update(): void {}
  exit(): void {
    this.demoT = -1;
    this.st.T = 0;
    this.slider = null;
    this.meter = null;
    this.note = null;
  }
}
