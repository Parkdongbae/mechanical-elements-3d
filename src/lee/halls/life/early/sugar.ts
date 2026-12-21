// life-sugar-flow 「설탕 만들기」 + 줄 전체: 원당 통 → 녹이는 통 → 거르는 틀 → 졸이는 통 → 결정 통 → 원심 분리기 → 벨트 → 설탕 자루.
// 통은 유리 몸통이라 안의 시럽 높이와 알갱이가 보이고, 관마다 시럽이 흐른다. 체험은 단계 카드(녹이기 → 거르기 → 졸이기 → 알갱이 생기기)를 넘기며
// 통 속 모습을 그린 그림과 3D 통이 함께 바뀌고, 「졸이는 정도」 슬라이더로 물이 줄어 한계를 넘으면 알갱이가 나온다. 점·알갱이는 알아보기 쉽게 크게, 적게 그렸다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, type TagItem, clamp01, lerp, light, person } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';
import { ItemFlow, beltLoop, box, cylV, cylX, pipeCurve, rodBetween, sackPile, sph, stand } from './lib';

export const SUGAR_STATION: [number, number] = [-10.0, -0.9];
export const Z = -3.2;
/** 줄의 기계 가운데 x */
export const SX = { raw: -19.0, dissolve: -16.5, filter: -13.6, boil: -10.0, crystal: -6.8, spin: -3.6, belt0: -2.7, belt1: 0.9, sack: 1.7 };
/** 원심 분리기 통 가운데(체험 단면 모형이 따로 있다) */
const SYRUP_DARK = 0x7d4519;
const SYRUP_MID = 0xc98a2e;
const SYRUP_GOLD = 0xe2b24a;

export function buildSugar(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.sugarFlow;
  const G = EARLY.tags;
  const S = c.statics;
  const root = c.kit.root;
  const liquid = (name: string, col: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.05, transparent: true, opacity: 0.9, name });

  // ── 원당 통 + 나사 이송관 ──
  const rawX = SX.raw;
  box(S, c.M.wood, 1.3, 0.6, 1.0, rawX - 0.3, 0.3, Z);
  const rawMound = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.34, 16), c.M.rawSugar);
  rawMound.position.set(rawX - 0.3, 0.77, Z);
  S.add(rawMound);
  for (const [dx, dz] of [[-0.65, -0.5], [-0.65, 0.5], [0.05, -0.5], [0.05, 0.5]] as const) box(S, c.M.wood, 0.06, 0.24, 0.06, rawX - 0.3 + dx, 0.72, Z + dz);
  rodBetween(S, c.M.steel, [rawX + 0.1, 0.65, Z], [SX.dissolve - 0.2, 2.5, Z], 0.09, 12);
  sackPile(c, S, rawX - 1.4, Z + 1.3, 2, 1, 3);
  c.kit.collider.addBox(rawX - 0.3, Z, 0.75, 0.6);

  // ── 녹이는 통 ──
  const dx = SX.dissolve;
  for (const sx of [-0.62, 0.62]) for (const sz of [-0.62, 0.62]) box(S, c.M.iron, 0.09, 0.45, 0.09, dx + sx, 0.225, Z + sz);
  cylV(S, c.M.steel, 0.86, 0.86, 0.08, dx, 0.49, Z, 36);
  cylV(S, c.M.glassTank, 0.8, 0.8, 1.6, dx, 1.33, Z, 36, true);
  cylV(S, c.M.steel, 0.86, 0.86, 0.08, dx, 2.17, Z, 36);
  box(S, c.M.paintRed, 0.5, 0.36, 0.5, dx, 2.43, Z);
  const dLiq = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.77, 1, 32), liquid('dissolve', SYRUP_DARK));
  dLiq.scale.y = 1.2;
  dLiq.position.set(dx, 0.53 + 0.6, Z);
  root.add(dLiq);
  const dProp = new THREE.Group();
  cylV(dProp, c.M.steel, 0.025, 0.025, 1.9, 0, 0.3, 0, 8);
  for (let k = 0; k < 3; k++) {
    const b = box(dProp, c.M.steel, 0.5, 0.03, 0.1, 0, -0.45, 0);
    b.rotation.y = (k * Math.PI) / 3 + 0.3;
  }
  mergeStatic(dProp);
  dProp.position.set(dx, 1.2, Z);
  root.add(dProp);
  c.kit.collider.addCircle(dx, Z, 0.95);

  // ── 거르는 틀(판 쌓은 거름기) ──
  const fx0 = SX.filter - 1.15;
  const fx1 = SX.filter + 1.15;
  for (const sz of [-0.55, 0.55]) {
    box(S, c.M.iron, fx1 - fx0 + 0.3, 0.07, 0.07, SX.filter, 0.88, Z + sz);
    for (const lx of [fx0 + 0.05, fx1 - 0.05]) box(S, c.M.iron, 0.09, 0.88, 0.09, lx, 0.44, Z + sz);
  }
  box(S, c.M.paintGreen, 0.22, 1.2, 1.2, fx0 - 0.1, 1.5, Z);
  box(S, c.M.paintGreen, 0.22, 1.2, 1.2, fx1 + 0.1, 1.5, Z);
  const cakeMat = c.P.get('lf:cake', () => new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 1 }));
  const plateMat = c.P.get('lf:plate', () => new THREE.MeshStandardMaterial({ color: bright(c, 0xcfd6dc, 0xaab3bb), metalness: 0.4, roughness: 0.45 }));
  const NP = 9;
  for (let i = 0; i < NP; i++) {
    const px = lerp(fx0 + 0.3, fx1 - 0.3, i / (NP - 1));
    box(S, plateMat, 0.07, 1.12, 1.12, px, 1.5, Z);
    box(S, cakeMat, 0.035, 1.0, 1.0, px + 0.06, 1.5, Z);
    box(S, c.M.steel, 0.04, 0.05, 0.14, px, 1.5, Z + 0.62);
  }
  rodBetween(S, c.M.steel, [fx0 - 0.2, 1.2, Z], [fx0 - 0.55, 0.62, Z], 0.05, 8);
  box(S, c.M.iron, fx1 - fx0, 0.05, 1.0, SX.filter, 0.3, Z);
  c.kit.collider.addBox(SX.filter, Z, 1.5, 0.75);

  // ── 졸이는 통(진공솥): 유리 몸통 + 시럽 + 거품 + 알갱이 ──
  const bx = SX.boil;
  const PR = 0.95;
  for (const a of [0.8, 2.4, 4.0, 5.5]) box(S, c.M.iron, 0.09, 0.92, 0.09, bx + Math.cos(a) * (PR - 0.05), 0.46, Z + Math.sin(a) * (PR - 0.05));
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(PR, 0.2, 0.6, 36, 1, true), c.M.steel);
  cone.position.set(bx, 1.2, Z);
  S.add(cone);
  cylV(S, c.M.steel, 0.2, 0.2, 0.2, bx, 0.82, Z, 16);
  cylV(S, c.M.steel, PR + 0.06, PR + 0.06, 0.08, bx, 1.54, Z, 36);
  cylV(S, c.M.glassTank, PR, PR, 1.5, bx, 2.33, Z, 40, true);
  cylV(S, c.M.steel, PR + 0.06, PR + 0.06, 0.08, bx, 3.12, Z, 36);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(PR, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), c.M.steel);
  dome.position.set(bx, 3.16, Z);
  S.add(dome);
  cylV(S, c.M.steel, 0.12, 0.12, 0.7, bx, 4.0, Z, 12);
  rodBetween(S, c.M.steel, [bx, 4.3, Z], [bx + 1.3, 4.3, Z + 0.0], 0.1, 12);
  for (const a of [Math.PI / 3, Math.PI, (5 * Math.PI) / 3]) {
    const b = box(S, c.M.brass, 0.05, 0.18, 0.28, bx + Math.cos(a) * (PR + 0.02), 2.3, Z + Math.sin(a) * (PR + 0.02));
    b.rotation.y = -a;
  }
  c.kit.collider.addCircle(bx, Z, 1.15);
  const LIQ0 = 1.54 + 0.04; // 시럽 바닥(원통 아래 경계)
  const LIQ_H = 1.46;
  const pLiq = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.03, PR - 0.03, 1, 40), liquid('boil', SYRUP_MID));
  root.add(pLiq);
  const pCone = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.03, 0.2, 0.55, 32), liquid('boilCone', SYRUP_MID));
  pCone.position.set(bx, 1.2, Z);
  root.add(pCone);
  // 거품(오르는 작은 공)
  const NB = 26;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.7, roughness: 0.2 }), NB);
  bubbles.frustumCulled = false;
  root.add(bubbles);
  const bub = Array.from({ length: NB }, (_, i) => ({ a: rand(i) * 6.28, r: Math.sqrt(rand(i + 40)) * (PR - 0.15), u: rand(i + 80), sp: 0.25 + rand(i + 120) * 0.3 }));
  // 알갱이(작은 흰 상자)
  const NC = 64;
  const crystalMat = c.M.sugarWhite;
  const pCrys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), crystalMat, NC);
  pCrys.frustumCulled = false;
  root.add(pCrys);
  const cs = Array.from({ length: NC }, (_, i) => ({ a: rand(i + 200) * 6.28, r: Math.sqrt(rand(i + 240)) * (PR - 0.18), y: rand(i + 280), rot: rand(i + 320) * 3 }));

  // ── 결정 통(눕힌 유리 통 + 천천히 도는 저음 날개) ──
  const cx = SX.crystal;
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) box(S, c.M.iron, 0.09, 0.62, 0.09, cx + sx, 0.31, Z + sz);
  box(S, c.M.iron, 2.0, 0.06, 0.9, cx, 0.65, Z);
  cylX(S, c.M.glassTank, 0.55, 2.0, cx, 1.25, Z, 32);
  // 양 끝: 얇은 이음 테 + 얕게 부푼 뚜껑(두꺼운 원판이 아님), 몸통 둘레에는 가는 띠쇠 둘
  for (const ex of [-1.0, 1.0]) {
    cylX(S, c.M.steel, 0.585, 0.03, cx + ex, 1.25, Z, 40);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2), c.M.steel);
    dish.scale.set(1, 0.22, 1);
    dish.rotation.z = ex > 0 ? -Math.PI / 2 : Math.PI / 2;
    dish.position.set(cx + ex + (ex > 0 ? 0.012 : -0.012), 1.25, Z);
    S.add(dish);
  }
  for (const bxx of [-0.55, 0.55]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.556, 0.012, 6, 48), c.M.steel);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(cx + bxx, 1.25, Z);
    S.add(hoop);
  }
  box(S, c.M.paintRed, 0.4, 0.4, 0.4, cx - 1.3, 1.25, Z);
  const cLiq = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.9, 28), liquid('crystal', 0xe6c677));
  cLiq.rotation.z = Math.PI / 2;
  cLiq.scale.set(0.55, 1, 1); // 반만 찬 통(눕힌 원통이라 x(위아래) 방향을 줄임)
  cLiq.position.set(cx, 1.0, Z);
  root.add(cLiq);
  const cAgit = new THREE.Group();
  cylX(cAgit, c.M.steel, 0.03, 1.9, 0, 0, 0, 8);
  for (let k = 0; k < 6; k++) {
    const b = box(cAgit, c.M.steel, 0.05, 0.9, 0.04, -0.75 + k * 0.3, 0, 0);
    b.rotation.x = k * 0.5;
  }
  mergeStatic(cAgit);
  cAgit.position.set(cx, 1.25, Z);
  root.add(cAgit);
  const NCC = 40;
  const cCrys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), crystalMat, NCC);
  cCrys.frustumCulled = false;
  root.add(cCrys);
  const cc = Array.from({ length: NCC }, (_, i) => ({ x: (rand(i + 400) - 0.5) * 1.7, a: rand(i + 440) * 6.28, r: 0.1 + rand(i + 480) * 0.3, rot: rand(i + 520) * 3 }));
  c.kit.collider.addBox(cx, Z, 1.25, 0.65);

  // ── 원심 분리기(겉모습: 통 둘레 받이 + 윗 뚜껑 + 돌아가는 속통) ──
  const sx0 = SX.spin;
  for (const a of [0.78, 2.36, 3.93, 5.5]) box(S, c.M.iron, 0.1, 0.6, 0.1, sx0 + Math.cos(a) * 0.7, 0.3, Z + Math.sin(a) * 0.7);
  cylV(S, c.M.paintGreen, 0.85, 0.85, 0.7, sx0, 0.95, Z, 40, true);
  cylV(S, c.M.paintGreen, 0.85, 0.75, 0.2, sx0, 0.55, Z, 40);
  box(S, c.M.paintRed, 0.5, 0.5, 0.5, sx0 + 0.0, 0.25, Z + 0.0 - 0.0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 8, 48), c.M.steel);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(sx0, 1.3, Z);
  S.add(rim);
  const drumOpen = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), c.P.get('lf:drumFloor', () => new THREE.MeshStandardMaterial({ color: 0x40464e, roughness: 0.7 })));
  drumOpen.rotation.x = -Math.PI / 2;
  drumOpen.position.set(sx0, 0.7, Z);
  S.add(drumOpen);
  const innerDrum = new THREE.Group();
  const holeTexCv = document.createElement('canvas');
  holeTexCv.width = 256;
  holeTexCv.height = 64;
  {
    const g = holeTexCv.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 64);
    g.globalCompositeOperation = 'destination-out';
    for (let r = 0; r < 3; r++) for (let i = 0; i < 28; i++) {
      g.beginPath();
      g.arc(4.5 + i * 9.1 + (r % 2 ? 4.5 : 0), 12 + r * 20, 2.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  const holeTex = new THREE.CanvasTexture(holeTexCv);
  holeTex.wrapS = THREE.RepeatWrapping;
  const drumWall = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 48, 1, true), new THREE.MeshStandardMaterial({ map: holeTex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xc4ccd6, metalness: 0.6, roughness: 0.4 }));
  drumWall.position.y = 0;
  innerDrum.add(drumWall);
  const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.4, 40, 1, true), c.M.sugarWhite);
  cake.material = c.P.get('lf:cakeWhite', () => new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.9, side: THREE.DoubleSide }));
  innerDrum.add(cake);
  innerDrum.position.set(sx0, 0.95, Z);
  root.add(innerDrum);
  c.kit.collider.addCircle(sx0, Z, 1.0);

  // 당밀 통(뒤쪽)과 당밀 관
  const mx = sx0 + 0.1;
  const mz = Z - 1.5;
  cylV(S, c.M.steel, 0.45, 0.45, 0.06, mx, 0.03, mz, 20);
  cylV(S, c.M.glassTank, 0.42, 0.42, 0.9, mx, 0.5, mz, 24, true);
  cylV(S, c.M.steel, 0.45, 0.45, 0.06, mx, 0.97, mz, 20);
  const molLiq = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 20), liquid('mol', 0x3a1e0c));
  molLiq.position.set(mx, 0.3, mz);
  root.add(molLiq);
  rodBetween(S, c.M.steel, [sx0, 0.45, Z - 0.7], [sx0, 0.45, mz + 0.45], 0.05, 8);
  c.kit.collider.addCircle(mx, mz, 0.6);

  // ── 설탕 벨트 → 자루 ──
  stand(c, S, SX.belt0, SX.belt1 + 0.4, Z + 0.0, 0.7, 0.62);
  beltLoop(c, S, SX.belt0 + 0.1, SX.belt1 + 0.3, Z, 0.52, 0.55, 0.08);
  rodBetween(S, c.M.steel, [sx0 + 0.55, 0.62, Z + 0.35], [SX.belt0 + 0.3, 0.75, Z + 0.1], 0.07, 8);
  const sackWhite = c.P.get('lf:sackWhite', () => new THREE.MeshStandardMaterial({ color: 0xece8dc, roughness: 0.95 }));
  for (const [i, k, l] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1]] as const) {
    box(S, sackWhite, 0.62, 0.2, 0.38, SX.sack + i * 0.66 + (l ? 0.05 : 0), 0.1 + l * 0.21, Z - 0.2 + k * 0.42 + 0.6);
  }
  c.kit.collider.addBox(SX.sack + 0.3, Z + 0.4, 0.9, 0.6);
  c.kit.collider.addBox((SX.belt0 + SX.belt1) / 2 + 0.1, Z, 2.0, 0.45);
  // 설탕 더미가 벨트 위로 간다
  const sugarFlow = new ItemFlow(
    root,
    new THREE.SphereGeometry(0.5, 12, 8),
    [c.M.sugarWhite],
    5,
    SX.belt0 + 0.25,
    SX.belt1 + 0.2,
    0.6,
    Z,
    (u) => ({ sx: 0.34, sy: 0.14 + 0.05 * Math.sin(u * 20), sz: 0.34, col: 0xffffff, dy: -0.02 }),
    0.45
  );

  // ── 관과 흐르는 점 ──
  const pipeSpecs: { a: number; b: number; col: number; y: number }[] = [
    { a: dx + 0.85, b: SX.filter - 1.4, col: SYRUP_DARK, y: 0.62 },
    { a: SX.filter + 1.4, b: bx - 0.95, col: SYRUP_MID, y: 0.62 },
    { a: bx + 0.95, b: cx - 1.1, col: SYRUP_GOLD, y: 0.9 },
    { a: cx + 1.1, b: sx0 - 0.85, col: 0xefe0b0, y: 1.0 }
  ];
  const dots: FlowDots[] = [];
  for (const p of pipeSpecs) {
    rodBetween(S, c.M.steel, [p.a, p.y, Z], [p.b, p.y, Z], 0.05, 10);
    sph(S, c.M.brass, 0.085, (p.a + p.b) / 2, p.y, Z, 10);
    const fd = new FlowDots(pipeCurve([[p.a, p.y, Z], [p.b, p.y, Z]]), { count: 8, color: p.col, size: 0.07, speed: 0.6 });
    root.add(fd);
    dots.push(fd);
  }
  // 증기 관(졸이는 통 둘레)
  rodBetween(S, c.M.steel, [bx + 1.3, 4.3, Z], [bx + 1.3, 2.8, Z], 0.1, 12);
  rodBetween(S, c.M.iron, [bx + 1.3, 2.8, Z], [bx + 1.3, 1.0, Z + 0.6], 0.035, 6);
  const steam = new FlowDots(pipeCurve([[bx, 4.4, Z], [bx + 0.4, 4.9, Z], [bx + 0.8, 5.5, Z]]), { count: 9, color: 0xe8eef2, size: 0.22, speed: 0.5, opacity: 0.45 });
  root.add(steam);

  // ── 사람 크기 견줌 ──
  const worker = person(c.M.mannequin, 1.7);
  worker.position.set(-8.3, 0, Z + 1.6);
  worker.rotation.y = Math.PI;
  S.add(worker);

  // 이름표
  tags.push(
    { text: G.raw, pos: [rawX - 0.3, 1.2, Z + 0.7], color: 0xa8743a },
    { text: G.dissolve, pos: [dx, 2.85, Z + 0.5], color: SYRUP_DARK },
    { text: G.filter, pos: [SX.filter, 2.4, Z + 0.7], color: 0xaab3bb },
    { text: G.boil, pos: [bx, 3.6, Z + 1.0], color: SYRUP_MID },
    { text: G.crystal, pos: [cx, 1.95, Z + 0.7], color: 0xe6c677 },
    { text: G.centrifuge, pos: [sx0, 1.55, Z + 0.95], color: 0x6fae8a },
    { text: G.molasses, pos: [mx, 1.25, mz + 0.15], color: 0x6a3a18 },
    { text: G.sugar, pos: [SX.sack + 0.4, 0.78, Z + 1.35], color: 0xe8e4d8 }
  );
  light(c, [-16.2, 5.8, Z + 3.4], [-16.2, 1.2, Z], { intensity: 230, angle: 0.5, lens: 'warm', color: 0xffe2b8, shadow: true });
  light(c, [-10.0, 6.0, Z + 3.6], [-10.0, 1.6, Z], { intensity: 260, angle: 0.5, lens: 'warm', color: 0xffe2b8 });
  light(c, [-5.6, 5.8, Z + 3.4], [-5.2, 1.0, Z], { intensity: 220, angle: 0.5, lens: 'warm', color: 0xffe2b8 });

  // ── 체험 ──
  const demo = new Demo();
  let stage = 0;
  let boil = 0.72; // 0 묽게 ~ 1 진하게
  let inExp = false;
  let xc: ExperienceCtx | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mWater: { set(k: number, text?: string): void } | null = null;
  let mCrys: { set(k: number, text?: string): void } | null = null;
  let seg: { set(i: number): void } | null = null;
  let sBoil: { set(v: number): void } | null = null;
  let cv: HTMLCanvasElement | null = null;
  const THRESH = 0.55;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd23a }));
  ring.rotation.x = Math.PI / 2;
  ring.visible = false;
  root.add(ring);
  const stageXs = [dx, SX.filter, bx, cx];
  const stageR = [1.05, 1.5, 1.2, 1.3];
  const crystalAmount = (): number => clamp01((boil - THRESH) / (1 - THRESH));
  const refresh = (): void => {
    const water = 1 - boil * 0.7;
    mWater?.set(water, water > 0.75 ? T.waterTexts[0]! : water > 0.5 ? T.waterTexts[1]! : T.waterTexts[2]!);
    const ca = crystalAmount();
    mCrys?.set(ca, ca <= 0 ? (boil > THRESH - 0.2 ? T.crystalTexts[1]! : T.crystalTexts[0]!) : ca < 0.5 ? T.crystalTexts[2]! : T.crystalTexts[3]!);
    if (stage === 2 || stage === 3) {
      const k = ca <= 0 ? T.cardBelow : ca < 0.5 ? T.cardCross : T.cardMany;
      card?.set(ca <= 0 ? '○' : '✓', k[0]!, k[1]);
    } else {
      card?.set(String(stage + 1), T.stageHeads[stage]!, T.stageNotes[stage]!);
    }
    if (cv) drawDots(cv, stage, boil, T);
    ring.visible = inExp;
    ring.position.set(stageXs[stage]!, 0.03, Z);
    ring.scale.setScalar(stageR[stage]!);
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, i));
    seg?.set(stage);
    refresh();
    if (xc) {
      const tx = stageXs[stage]!;
      focusEarly(xc, { pos: [tx + 1.6, 2.5, Z + 4.6], target: [tx, 1.3, Z] }, [tx, 1.4, Z]);
    }
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      xc = x;
      inExp = true;
      stage = 0;
      seg = x.panel.choices(T.stages, (i) => (demo.stop(), setStage(i)), 0);
      x.panel.button(T.prev, () => (demo.stop(), setStage(stage - 1)));
      x.panel.button(T.next, () => (demo.stop(), setStage(stage + 1)), true);
      sBoil = x.panel.slider({ label: T.boil, min: 0, max: 100, step: 1, value: Math.round(boil * 100), ends: T.boilEnds, format: () => '', onInput: (v) => (demo.stop(), (boil = v / 100), refresh()) });
      demoButton(x, () =>
        demo.start([
          [0, () => ((boil = 0.2), sBoil?.set(20), setStage(0))],
          [2.6, () => setStage(1)],
          [5.2, () => setStage(2)],
          [7.0, () => ((boil = 0.45), sBoil?.set(45), refresh())],
          [9.0, () => ((boil = 0.7), sBoil?.set(70), refresh())],
          [11.0, () => setStage(3)],
          [13.5, () => ((boil = 0.95), sBoil?.set(95), refresh())]
        ])
      );
      mWater = x.panel.meter(T.meterWater);
      mCrys = x.panel.meter(T.meterCrystal);
      card = x.panel.card();
      cv = document.createElement('canvas');
      cv.width = 480;
      cv.height = 260;
      cv.style.cssText = 'width:100%;border-radius:12px;margin:8px 0;display:block';
      x.panel.body.appendChild(cv);
      tail(x, T);
      setStage(0);
      x.setOrbitLimits(2.4, 9);
    },
    update() {},
    exit() {
      demo.stop();
      inExp = false;
      xc = null;
      card = mWater = mCrys = seg = sBoil = null;
      cv = null;
      boil = 0.72;
      ring.visible = false;
    }
  };
  c.kit.station({ id: 'life-sugar-flow', title: T.title, pos: SUGAR_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.6, bubbleY: 2.0, desc: T.desc, experience: exp });

  let tt = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const colTmp = new THREE.Color();
  return {
    update(dt) {
      tt += dt;
      demo.update(dt);
      for (const d of dots) d.update(dt);
      steam.update(dt);
      sugarFlow.update(dt);
      dProp.rotation.y = tt * 3.0;
      cAgit.rotation.x = tt * 0.9;
      innerDrum.rotation.y = -tt * 6;
      // 졸이는 통: 시럽 높이·색, 거품, 알갱이
      const lvl = lerp(1.0, 0.5, boil);
      pLiq.scale.y = LIQ_H * lvl;
      pLiq.position.set(bx, LIQ0 + (LIQ_H * lvl) / 2, Z);
      colTmp.set(SYRUP_MID).lerp(new THREE.Color(SYRUP_GOLD), boil);
      (pLiq.material as THREE.MeshStandardMaterial).color.copy(colTmp);
      (pCone.material as THREE.MeshStandardMaterial).color.copy(colTmp);
      const top = LIQ0 + LIQ_H * lvl;
      for (let i = 0; i < NB; i++) {
        const b = bub[i]!;
        b.u = (b.u + dt * b.sp * (0.5 + boil * 0.8)) % 1;
        p3.set(bx + Math.cos(b.a) * b.r, lerp(1.0, top - 0.02, b.u), Z + Math.sin(b.a) * b.r);
        m4.compose(p3, q.identity(), sc.set(1, 1, 1));
        bubbles.setMatrixAt(i, m4);
      }
      bubbles.instanceMatrix.needsUpdate = true;
      const ca = crystalAmount();
      const nShow = Math.round(NC * ca);
      for (let i = 0; i < NC; i++) {
        const o = cs[i]!;
        if (i >= nShow) {
          m4.makeScale(0, 0, 0);
        } else {
          const a = o.a + tt * (0.25 + (1 - o.r) * 0.15);
          p3.set(bx + Math.cos(a) * o.r, lerp(1.45, top - 0.1, o.y), Z + Math.sin(a) * o.r);
          q.setFromEuler(e.set(o.rot + tt * 0.5, o.rot * 2, 0));
          const gs = lerp(0.6, 1.3, ca);
          m4.compose(p3, q, sc.set(gs, gs, gs));
        }
        pCrys.setMatrixAt(i, m4);
      }
      pCrys.instanceMatrix.needsUpdate = true;
      q.identity();
      // 결정 통: 알갱이가 천천히 돈다
      for (let i = 0; i < NCC; i++) {
        const o = cc[i]!;
        const a = o.a + tt * 0.7;
        p3.set(cx + o.x, 1.0 + Math.cos(a) * o.r * 0.55 - 0.05, Z + Math.sin(a) * o.r);
        q.setFromEuler(e.set(o.rot + tt, o.rot * 2, 0));
        m4.compose(p3, q, sc.set(1, 1, 1));
        cCrys.setMatrixAt(i, m4);
      }
      cCrys.instanceMatrix.needsUpdate = true;
      q.identity();
      // 단계 강조 고리 맥박
      if (ring.visible) ring.scale.setScalar(stageR[stage]! * (1 + 0.04 * Math.sin(tt * 4)));
    }
  };
}

function bright(c: Ctx, a: number, b: number): number {
  return c.bright ? a : b;
}

function rand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** 통 속 그림: 녹은 설탕(주황 점)·물·먼지와 색소(회색 점)·씨앗 알갱이(흰 네모). 단계마다 모습이 바뀐다 */
function drawDots(cv: HTMLCanvasElement, stage: number, boil: number, T: typeof EARLY.sugarFlow): void {
  const g = cv.getContext('2d')!;
  const W = cv.width;
  const H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#10161f';
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle';
  const bx0 = 24;
  const by0 = 18;
  const bw = W - 48;
  const bh = H - 76;
  const water = stage < 2 ? 1 : 1 - boil * 0.7;
  const wy = by0 + bh * (1 - water);
  g.fillStyle = 'rgba(80,160,230,0.38)';
  g.fillRect(bx0, wy, bw, by0 + bh - wy);
  g.strokeStyle = '#9fb4c8';
  g.lineWidth = 3;
  g.strokeRect(bx0, by0, bw, bh);
  const nSugar = 70;
  const nDirt = 26;
  const inBox = (i: number, k: number, x0: number, x1: number): [number, number] => [lerp(x0, x1, rand(i * 3.1 + k)), lerp(wy + 10, by0 + bh - 10, rand(i * 5.7 + k + 9))];
  const dot = (x: number, y: number, r: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  if (stage === 1) {
    // 가운데 걸개(거르는 틀) — 왼쪽은 먼지와 색소가 섞임, 오른쪽은 맑음
    g.fillStyle = '#c9d3e2';
    for (let y = by0 + 8; y < by0 + bh - 8; y += 18) g.fillRect(bx0 + bw / 2 - 3, y, 6, 11);
    for (let i = 0; i < nSugar; i++) {
      const [x, y] = inBox(i, 1, bx0 + 10, bx0 + bw - 10);
      dot(x, y, 4, '#ff9a3a');
    }
    for (let i = 0; i < nDirt; i++) {
      const [x, y] = inBox(i, 2, bx0 + 10, bx0 + bw / 2 - 12);
      dot(x, y, 4.5, '#7b7f86');
    }
  } else {
    for (let i = 0; i < nSugar; i++) {
      const [x, y] = inBox(i, 1, bx0 + 10, bx0 + bw - 10);
      dot(x, y, 4, '#ff9a3a');
    }
    if (stage === 0) {
      for (let i = 0; i < nDirt; i++) {
        const [x, y] = inBox(i, 2, bx0 + 10, bx0 + bw - 10);
        dot(x, y, 4.5, '#7b7f86');
      }
      // 위쪽에서 녹아 들어가는 원당 덩이
      g.fillStyle = '#a8743a';
      for (let i = 0; i < 5; i++) g.fillRect(bx0 + 40 + i * 78, by0 + 8 + (i % 2) * 8, 26, 16);
    }
  }
  if (stage >= 2) {
    // 물이 줄면 같은 설탕이 좁은 자리에 모인다(위 점들은 이미 줄어든 물 안쪽에 그려짐)
  }
  if (stage === 3) {
    const ca = clamp01((boil - 0.55) / 0.45);
    const n = ca <= 0 ? 0 : 7;
    for (let i = 0; i < n; i++) {
      const [x, y] = inBox(i, 7, bx0 + 30, bx0 + bw - 30);
      const s = 8 + ca * 18;
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#ffd23a';
      g.lineWidth = 2;
      g.fillRect(x - s / 2, y - s / 2, s, s);
      g.strokeRect(x - s / 2, y - s / 2, s, s);
    }
  }
  // 범례
  const items: [string, string][] = [
    ['#ff9a3a', T.sugarDot],
    ['rgba(80,160,230,0.7)', T.water],
    ...(stage <= 1 ? ([['#7b7f86', T.impurity]] as [string, string][]) : []),
    ...(stage === 3 ? ([['#ffffff', T.crystalDot]] as [string, string][]) : [])
  ];
  g.font = '700 17px "Noto Sans KR", "Malgun Gothic", sans-serif';
  let x = 24;
  const y = H - 38;
  for (const [col, label] of items) {
    g.fillStyle = col;
    g.fillRect(x, y - 7, 14, 14);
    g.fillStyle = '#e8e4da';
    g.textAlign = 'left';
    g.fillText(label, x + 20, y);
    x += 40 + g.measureText(label).width;
  }
  g.font = '600 14px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.fillStyle = '#9aa7b8';
  g.fillText(T.noteDots, 24, H - 12);
}
