// 전시대: 바닷길과 짐 싣는 방법 — 물이 담긴 긴 전시 탁자 위에 세 부두. 컨테이너선(부두 크레인이 박스를 들어 올려 쌓음),
// 유조선(파이프로 기름을 탱크에 넣음, 탱크 속이 보이는 단면), 벌크선(깔때기와 이동 띠로 곡물을 짐칸에 부음, 짐칸이 보이는 단면).
// 세 배의 길이·크기는 실제 비율이 아니다(화면에 밝힌다). 1976 아세아상선·1983 현대상선 이름은 설명 카드에.
// 「지금」(hmm-now): 같은 컨테이너선 모형을 작게 만들어 동쪽 끝 전시대에 얹는다(buildHmm).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { mergeStatic } from '../../../musk/kit/merge';
import { FlowDots } from '../../../musk/kit/fx';
import { sfx } from '../../../musk/kit/audio';
import { type Ctx, PH, TEAL, addTags, hoist, fitView, clamp01, smooth } from './common';
import { TEXT } from './data';
import { type HullSpec, hullGeo, deckGeo, rimGeo, volumeBetween, bulkhead } from './hull';

const T = TEXT.sea;
const TW = 7.4;
const TD = 2.3;
const QUAY_Z = -0.42; // 부두 앞 가장자리
const QUAY_TOP = 0.15;
const WATER_TOP = 0.08;
const SHIP_Z = -0.18;
const KEEL = 0.012;
const BERTH_X = [-2.45, 0, 2.45];
const SPEC: HullSpec = { L: 2.0, B: 0.44, dp: 0.2, k: 0.3 };
const CONT_COLORS = [0xd7503e, 0x2e86c1, 0xe0a82e, 0x4caf7d, 0xd8dde0, 0x8e5bb5];

export interface SeaModel {
  group: THREE.Group;
  update(dt: number, t: number): void;
  /** 세 배의 가운데 x(월드 기준은 호출하는 쪽에서 더한다) */
  berthX: number[];
}

/** 아주 간단한 되풀이 수(고정 시드 풍) */
const rnd = (i: number): number => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function addTo(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 선체 뒤쪽 거주 구역(사다리꼴 블록 + 연통 + 창 띠). 원점 = 고물 쪽 갑판 위 */
function deckhouse(P: Ctx['P'], parent: THREE.Object3D, x: number, dp: number, tall = 1, funnel = 0xd7503e): void {
  const white = P.get('sea:white', () => new THREE.MeshStandardMaterial({ color: 0xeceff2, roughness: 0.6 }));
  const win = P.get('sea:win', () => new THREE.MeshStandardMaterial({ color: 0x222a33, emissive: 0xffe9a8, emissiveIntensity: 1.1 }));
  const fm = P.get('sea:fun' + funnel, () => new THREE.MeshStandardMaterial({ color: funnel, roughness: 0.5 }));
  const h1 = 0.07 * tall;
  addTo(parent, new THREE.BoxGeometry(0.2, h1, 0.34), white, x, dp + h1 / 2, 0);
  addTo(parent, new THREE.BoxGeometry(0.16, 0.06 * tall, 0.3), white, x - 0.01, dp + h1 + 0.03 * tall, 0);
  addTo(parent, new THREE.BoxGeometry(0.1, 0.035, 0.4), white, x + 0.02, dp + h1 + 0.06 * tall + 0.0175, 0);
  addTo(parent, new THREE.BoxGeometry(0.003, 0.02, 0.36), win, x + 0.1, dp + h1 + 0.06 * tall + 0.0175, 0);
  for (let i = 0; i < 2; i++) addTo(parent, new THREE.BoxGeometry(0.004, 0.012, 0.28), win, x + 0.1, dp + 0.032 + i * 0.03 * tall, 0);
  addTo(parent, new THREE.CylinderGeometry(0.034, 0.04, 0.1 * tall, 14), fm, x - 0.07, dp + h1 + 0.09 * tall, 0);
}

interface Ship {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

/** 컨테이너선(원점 = 배 가운데·용골). crane 이 있으면 부두 크레인은 호출하는 쪽에서 만든다 */
export function containerShip(c: Ctx, spec: HullSpec = SPEC, gap?: { b: number; r: number }): Ship {
  const P = c.P;
  const g = new THREE.Group();
  const hullM = P.get('sea:hullNavy', () => new THREE.MeshStandardMaterial({ color: 0x2b4a6b, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }));
  const deckM = P.get('sea:deckGray', () => new THREE.MeshStandardMaterial({ color: 0x6c7580, roughness: 0.7 }));
  const st = new THREE.Group();
  g.add(st);
  addTo(st, hullGeo(spec), hullM, 0, 0, 0);
  addTo(st, deckGeo(spec), deckM, 0, spec.dp + 0.002, 0);
  deckhouse(P, st, -0.74, spec.dp, 1.15);
  mergeStatic(st);
  // 컨테이너(여섯 칸 × 네 줄 × 2~4 층)
  const bx = 0.16;
  const by = 0.052;
  const bz = 0.088;
  const list: { x: number; y: number; z: number; c: number }[] = [];
  for (let b = 0; b < 6; b++)
    for (let r = 0; r < 4; r++) {
      const tiers = gap && gap.b === b && gap.r === r ? 0 : 2 + Math.floor(rnd(b * 7 + r * 3) * 3);
      for (let k = 0; k < tiers; k++) list.push({ x: -0.4 + b * 0.175, y: spec.dp + 0.003 + (k + 0.5) * by, z: (r - 1.5) * 0.095, c: Math.floor(rnd(b * 13 + r * 5 + k * 3) * CONT_COLORS.length) });
    }
  const cm = P.get('sea:cont', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.15 }));
  const cont = new THREE.InstancedMesh(new THREE.BoxGeometry(bx, by - 0.004, bz - 0.004), cm, list.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  list.forEach((it, i) => {
    m4.makeTranslation(it.x, it.y, it.z);
    cont.setMatrixAt(i, m4);
    cont.setColorAt(i, col.set(CONT_COLORS[it.c]!));
  });
  g.add(cont);
  return { group: g, update(): void {} };
}

export function buildSea(c: Ctx, pos: [number, number]): SeaModel {
  const kit = c.kit;
  const P = c.P;
  const g = new THREE.Group();
  g.name = 'sea-table';
  g.position.set(pos[0], PH.sea, pos[1]);
  kit.root.add(g);
  const st = new THREE.Group();
  g.add(st);
  const updaters: ((dt: number, t: number) => void)[] = [];
  const concrete = P.get('sea:concrete', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xbfc3c7 : 0x7e848a, roughness: 0.9 }));
  const dark = c.M.dark;
  const orange = P.get('sea:orange', () => new THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.5, metalness: 0.2 }));
  const steel = c.M.steel;
  const hullRed = P.get('sea:hullRed', () => new THREE.MeshStandardMaterial({ color: 0x8a2f26, roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide }));
  const hullGreen = P.get('sea:hullGreen', () => new THREE.MeshStandardMaterial({ color: 0x2f6d4a, roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide }));
  const inner = P.get('sea:inner', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb9bfc6 : 0x59616b, roughness: 0.7, side: THREE.DoubleSide }));
  const oil = P.get('sea:oil', () => new THREE.MeshStandardMaterial({ color: 0xc2700f, emissive: 0x8a4a00, emissiveIntensity: c.bright ? 0.35 : 0.9, roughness: 0.3, metalness: 0.1 }));
  const grain = P.get('sea:grain', () => new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.9 }));
  const white = P.get('sea:white', () => new THREE.MeshStandardMaterial({ color: 0xeceff2, roughness: 0.6 }));
  const waterM = P.get('sea:water', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x4aa3dd : 0x1f6fb0, transparent: true, opacity: 0.58, roughness: 0.15, metalness: 0.1, depthWrite: false }));

  // ── 전시 탁자(받침 + 부두 + 물 통) ──
  const h = PH.sea;
  addTo(st, new THREE.BoxGeometry(TW - 0.1, h - 0.14, TD - 0.1), c.M.plinth, 0, -h + 0.08 + (h - 0.14) / 2, 0);
  addTo(st, new THREE.BoxGeometry(TW - 0.2, 0.08, TD - 0.2), c.M.frame, 0, -h + 0.04, 0);
  for (const [w, d, ox, oz] of [
    [TW - 0.2, 0.02, 0, TD / 2 - 0.1],
    [0.02, TD - 0.2, TW / 2 - 0.1, 0],
    [0.02, TD - 0.2, -TW / 2 + 0.1, 0]
  ] as const)
    addTo(st, new THREE.BoxGeometry(w, 0.02, d), c.M.glow, ox, -h + 0.07, oz);
  addTo(st, new THREE.BoxGeometry(TW, 0.04, TD), c.M.plinthTop, 0, -0.02, 0);
  // 바닥(물 통 밑)과 부두
  addTo(st, new THREE.BoxGeometry(TW - 0.12, QUAY_TOP, TD / 2 - 0.06 + QUAY_Z), concrete, 0, QUAY_TOP / 2, (-TD / 2 + 0.06 + QUAY_Z) / 2);
  // 앞·옆 테두리(물 통 가장자리)
  addTo(st, new THREE.BoxGeometry(TW - 0.04, 0.12, 0.05), c.M.frame, 0, 0.06, TD / 2 - 0.06);
  for (const sx of [-1, 1]) addTo(st, new THREE.BoxGeometry(0.05, 0.12, TD - 0.1), c.M.frame, sx * (TW / 2 - 0.06), 0.06, 0);
  // 부두 가장자리 방현재(노란 띠)
  addTo(st, new THREE.BoxGeometry(TW - 0.12, 0.025, 0.03), P.get('sea:yellow', () => new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 })), 0, QUAY_TOP - 0.02, QUAY_Z + 0.015);
  kit.collider.addBox(pos[0], pos[1], TW / 2 + 0.1, TD / 2 + 0.1);
  // 물
  const waterD = TD / 2 - 0.06 - QUAY_Z;
  addTo(st, new THREE.BoxGeometry(TW - 0.12, 0.012, waterD), dark, 0, 0.006, QUAY_Z + waterD / 2);
  const water = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.12, WATER_TOP, waterD), waterM);
  water.position.set(0, WATER_TOP / 2, QUAY_Z + waterD / 2);
  water.renderOrder = 1;
  g.add(water);

  // ── 부두 레일 ──
  for (const z of [-0.605, -0.955]) addTo(st, new THREE.BoxGeometry(TW - 0.4, 0.012, 0.02), steel, 0, QUAY_TOP + 0.006, z); // 크레인 발 앞면과 어긋나게

  // ══ 부두 1: 컨테이너선 + 부두 크레인 ══
  const bx0 = BERTH_X[0]!;
  const cs = containerShip(c, SPEC, { b: 2, r: 0 });
  cs.group.position.set(bx0, KEEL, SHIP_Z);
  g.add(cs.group);
  // 부두 쪽 쌓아 둔 박스
  const stackM = P.get('sea:cont', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.15 }));
  const qList: { x: number; y: number; z: number; c: number }[] = [];
  for (const sx of [-1.1, 1.1])
    for (let r = 0; r < 2; r++)
      for (let b = 0; b < 3; b++) {
        const tiers = 1 + Math.floor(rnd(b * 3 + r + sx * 5) * 3);
        for (let k = 0; k < tiers; k++) qList.push({ x: bx0 + sx + (b - 1) * 0.175, y: QUAY_TOP + (k + 0.5) * 0.052, z: -0.98 + r * 0.095 - (sx > 0 ? 0 : 0), c: Math.floor(rnd(b * 9 + r * 7 + k + sx * 11) * CONT_COLORS.length) });
      }
  const quayConts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.156, 0.048, 0.084), stackM, qList.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  qList.forEach((it, i) => {
    m4.makeTranslation(it.x, it.y, it.z);
    quayConts.setMatrixAt(i, m4);
    quayConts.setColorAt(i, col.set(CONT_COLORS[it.c]!));
  });
  g.add(quayConts);
  // 부두 크레인(문형): 다리 네 개, 보 둘(바다 쪽으로 뻗음), 기계실
  const crane = new THREE.Group();
  crane.position.set(bx0, QUAY_TOP, 0);
  g.add(crane);
  const cst = new THREE.Group();
  crane.add(cst);
  const CH = 0.66;
  for (const sx of [-0.24, 0.24])
    for (const z of [-0.62, -0.98]) {
      addTo(cst, new THREE.BoxGeometry(0.035, CH, 0.035), orange, sx, CH / 2, z);
      addTo(cst, new THREE.BoxGeometry(0.06, 0.03, 0.06), dark, sx, 0.017, z); // 레일 밑면과 겹치지 않게 2 mm 띄움
    }
  for (const z of [-0.62, -0.98]) addTo(cst, new THREE.BoxGeometry(0.54, 0.035, 0.035), orange, 0, CH, z);
  for (const z of [-0.62, -0.98]) addTo(cst, new THREE.BoxGeometry(0.54, 0.03, 0.03), orange, 0, 0.32, z);
  for (const sx of [-0.24, 0.24]) {
    addTo(cst, new THREE.BoxGeometry(0.035, 0.035, 0.36), orange, sx, 0.32, -0.8);
    addTo(cst, new THREE.BoxGeometry(0.035, 0.035, 0.36), orange, sx, CH, -0.8);
    // 바다 쪽으로 뻗은 보와 뒤쪽 보
    addTo(cst, new THREE.BoxGeometry(0.035, 0.04, 1.5), orange, sx, CH + 0.05, -0.3);
    // 보를 받치는 비스듬한 줄
    const stay = addTo(cst, new THREE.BoxGeometry(0.012, 0.012, 0.9), steel, sx, CH + 0.28, -0.36);
    void stay;
    for (const z of [-0.7, 0.2]) addTo(cst, new THREE.BoxGeometry(0.012, 0.23, 0.012), steel, sx, CH + 0.165, z);
  }
  // 위에 기계실
  addTo(cst, new THREE.BoxGeometry(0.34, 0.12, 0.26), white, 0, CH + 0.14, -1.0);
  addTo(cst, new THREE.BoxGeometry(0.3, 0.025, 0.04), c.M.glowAmber, 0, CH + 0.04, -0.86);
  mergeStatic(cst);
  // 트롤리·줄·잡는 틀·박스(움직임)
  const hangM = P.get('sea:hang', () => new THREE.MeshStandardMaterial({ color: 0xd7503e, roughness: 0.55 }));
  const CY = QUAY_TOP + CH + 0.07; // 트롤리 높이(탁자 좌표)
  crane.position.x = bx0 - 0.05; // 비어 있는 칸(둘째 칸 첫 줄) 바로 위
  const trolley = new THREE.Group();
  trolley.position.set(0, CH + 0.07, -0.5);
  crane.add(trolley);
  addTo(trolley, new THREE.BoxGeometry(0.16, 0.05, 0.1), dark, 0, 0, 0);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5), steel);
  trolley.add(rope);
  const spreader = new THREE.Group();
  trolley.add(spreader);
  addTo(spreader, new THREE.BoxGeometry(0.17, 0.014, 0.09), dark, 0, 0, 0);
  const hanging = addTo(spreader, new THREE.BoxGeometry(0.156, 0.048, 0.084), hangM, 0, -0.031, 0);
  // 바닥에 놓인 박스(집기 전)와 배 위에 놓인 박스(내려놓은 뒤)
  const groundCont = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.048, 0.084), hangM);
  groundCont.position.set(bx0 - 0.05, QUAY_TOP + 0.026, -0.55);
  g.add(groundCont);
  const placed = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.048, 0.084), hangM);
  placed.position.set(-0.05, SPEC.dp + 0.003 + 0.026, -0.1425);
  placed.visible = false;
  cs.group.add(placed);
  const PICK = QUAY_TOP + 0.057; // 박스를 집을 때 잡는 틀 높이
  const DROP = KEEL + SPEC.dp + 0.003 + 0.057; // 배 위 칸에 내려놓을 때
  const CARRY = 0.52; // 옮길 때(배 위 박스 더미보다 높게)
  const tgtZ = SHIP_Z - 0.1425;
  const PZ = -0.55;
  updaters.push((_dt, t) => {
    const p = (t / 10) % 1;
    // 0~0.12 집으러 내려감 / 0.12~0.24 들어 올림 / 0.24~0.56 바다 쪽으로 / 0.56~0.7 내려놓음 / 0.7~0.76 놓음 / 0.76~1 빈 틀이 돌아옴
    let z = PZ;
    let y = PICK;
    let have = false;
    if (p < 0.12) {
      y = CARRY + (PICK - CARRY) * smooth(0, 0.12, p);
    } else if (p < 0.24) {
      y = PICK + (CARRY - PICK) * smooth(0.12, 0.24, p);
      have = true;
    } else if (p < 0.56) {
      z = PZ + (tgtZ - PZ) * smooth(0.24, 0.56, p);
      y = CARRY;
      have = true;
    } else if (p < 0.7) {
      z = tgtZ;
      y = CARRY + (DROP - CARRY) * smooth(0.56, 0.7, p);
      have = true;
    } else if (p < 0.76) {
      z = tgtZ;
      y = DROP;
    } else {
      z = tgtZ + (PZ - tgtZ) * smooth(0.76, 1, p);
      y = DROP + (CARRY - DROP) * smooth(0.76, 0.84, p);
    }
    trolley.position.z = z;
    spreader.position.y = y - CY;
    const ropeLen = CY - 0.025 - y;
    rope.scale.y = Math.max(0.02, ropeLen);
    rope.position.y = -0.025 - ropeLen / 2;
    hanging.visible = have;
    groundCont.visible = p < 0.12;
    placed.visible = p >= 0.7;
  });
  // ══ 부두 2: 유조선 + 탱크 + 파이프 ══
  const bx1 = BERTH_X[1]!;
  const tanker = new THREE.Group();
  tanker.position.set(bx1, KEEL, SHIP_Z);
  g.add(tanker);
  const tst = new THREE.Group();
  tanker.add(tst);
  addTo(tst, hullGeo(SPEC), hullRed, 0, 0, 0);
  addTo(tst, rimGeo(SPEC), steel, 0, 0, 0);
  const ubs = [0.2, 0.36, 0.52, 0.68];
  for (const u of ubs) addTo(tst, bulkhead(SPEC, u, 0.014), inner, 0, 0, 0);
  // 가운데 세로 칸막이(길이 방향)
  addTo(tst, new THREE.BoxGeometry((ubs[3]! - ubs[0]!) * SPEC.L, SPEC.dp * 0.95, 0.012), inner, ((ubs[0]! + ubs[3]!) / 2 - 0.5) * SPEC.L, SPEC.dp * 0.5, 0);
  // 갑판 위 파이프 길(가로 받침 보 + 가운데 파이프 두 줄)
  for (let i = 0; i < 6; i++) {
    const u = ubs[0]! + 0.02 + i * 0.1;
    const b = SPEC.B / 2 - 0.01;
    addTo(tst, new THREE.BoxGeometry(0.02, 0.012, b * 2), steel, (u - 0.5) * SPEC.L, SPEC.dp + 0.006, 0);
  }
  const pipeG = new THREE.CylinderGeometry(0.012, 0.012, (ubs[3]! - ubs[0]! + 0.08) * SPEC.L, 10);
  pipeG.rotateZ(Math.PI / 2);
  for (const z of [-0.025, 0.025]) addTo(tst, pipeG, orange, ((ubs[0]! + ubs[3]!) / 2 - 0.5) * SPEC.L, SPEC.dp + 0.03, z);
  deckhouse(P, tst, -0.74, SPEC.dp, 1.0, 0x2e86c1);
  // 선수 앞쪽 닻 올리는 곳(작은 상자)
  addTo(tst, new THREE.BoxGeometry(0.1, 0.03, 0.12), white, 0.7, SPEC.dp + 0.01, 0);
  mergeStatic(tst);
  // 탱크 속 기름(전체 한 덩어리, 높이만 오르내림)
  const oilGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) oilGeos.push(volumeBetween(SPEC, ubs[i]! + 0.012, ubs[i + 1]! - 0.012, 0.95, SPEC.dp * 0.95));
  const oilMerged = mergeLite(oilGeos);
  const oilMesh = new THREE.Mesh(oilMerged, oil);
  tanker.add(oilMesh);
  // 부두: 저장 탱크 둘 + 파이프 + 하역 팔
  const tx = [bx1 - 0.55, bx1 + 0.05];
  const tankM = P.get('sea:tank', () => new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.5, metalness: 0.3 }));
  for (const x of tx) {
    addTo(st, new THREE.CylinderGeometry(0.17, 0.17, 0.3, 28), tankM, x, QUAY_TOP + 0.15, -0.92);
    addTo(st, new THREE.SphereGeometry(0.17, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), tankM, x, QUAY_TOP + 0.3, -0.92).scale.y = 0.35;
    addTo(st, new THREE.TorusGeometry(0.172, 0.006, 6, 32), steel, x, QUAY_TOP + 0.1, -0.92).rotation.x = Math.PI / 2;
    addTo(st, new THREE.TorusGeometry(0.172, 0.006, 6, 32), steel, x, QUAY_TOP + 0.22, -0.92).rotation.x = Math.PI / 2;
  }
  const pts = [
    new THREE.Vector3(tx[0]!, QUAY_TOP + 0.04, -0.75),
    new THREE.Vector3(tx[0]! + 0.2, QUAY_TOP + 0.04, -0.7),
    new THREE.Vector3(tx[1]! - 0.02, QUAY_TOP + 0.04, -0.7),
    new THREE.Vector3(bx1 + 0.05, QUAY_TOP + 0.04, -0.6),
    new THREE.Vector3(bx1 + 0.05, QUAY_TOP + 0.3, -0.52),
    new THREE.Vector3(bx1 + 0.04, KEEL + SPEC.dp + 0.34, -0.38),
    new THREE.Vector3(bx1 + 0.03, KEEL + SPEC.dp + 0.15, SHIP_Z - 0.1),
    new THREE.Vector3(bx1 + 0.0, KEEL + SPEC.dp + 0.04, SHIP_Z - 0.03)
  ];
  const flowCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
  addTo(st, new THREE.TubeGeometry(flowCurve, 70, 0.014, 8, false), orange, 0, 0, 0);
  const flowTank = new FlowDots(flowCurve, { count: 22, color: 0xffb347, size: 0.05, speed: 0.55 });
  g.add(flowTank);
  updaters.push((dt, t) => {
    flowTank.update(dt);
    // 기름이 천천히 차올랐다 빠짐
    oilMesh.scale.y = 0.62 + 0.33 * (0.5 + 0.5 * Math.sin(t * 0.35));
  });

  // ══ 부두 3: 벌크선 + 깔때기 + 이동 띠 ══
  const bx2 = BERTH_X[2]!;
  const bulk = new THREE.Group();
  bulk.position.set(bx2, KEEL, SHIP_Z);
  g.add(bulk);
  const bst = new THREE.Group();
  bulk.add(bst);
  addTo(bst, hullGeo(SPEC), hullGreen, 0, 0, 0);
  addTo(bst, rimGeo(SPEC), steel, 0, 0, 0);
  const ubk = [0.2, 0.38, 0.56, 0.74];
  for (const u of ubk) addTo(bst, bulkhead(SPEC, u, 0.014), inner, 0, 0, 0);
  deckhouse(P, bst, -0.74, SPEC.dp, 1.0, 0xf2c230);
  // 첫째 칸은 덮개가 닫힘, 둘째 칸은 덮개가 접혀 세워짐
  const holdCx = (i: number): number => ((ubk[i]! + ubk[i + 1]!) / 2 - 0.5) * SPEC.L;
  const holdLen = (ubk[1]! - ubk[0]!) * SPEC.L - 0.03;
  addTo(bst, new THREE.BoxGeometry(holdLen, 0.012, SPEC.B * 0.8), P.get('sea:hatch', () => new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.6, metalness: 0.4 })), holdCx(0), SPEC.dp + 0.008, 0);
  for (const dx of [-0.05, 0.0, 0.05]) addTo(bst, new THREE.BoxGeometry(0.008, 0.01, SPEC.B * 0.8 - 0.006), steel, holdCx(0) + dx * 2, SPEC.dp + 0.017, 0);
  for (const s of [-1, 1]) {
    const f = addTo(bst, new THREE.BoxGeometry(0.012, 0.1, SPEC.B * 0.75), P.get('sea:hatch', () => new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.6, metalness: 0.4 })), holdCx(1) + s * (holdLen / 2 - 0.02), SPEC.dp + 0.05, 0);
    f.rotation.z = s * 0.15;
  }
  mergeStatic(bst);
  // 짐 더미(첫째 칸 덮개 아래·둘째 칸은 가득, 셋째 칸은 쌓이는 중)
  const grain2 = new THREE.Mesh(volumeBetween(SPEC, ubk[1]! + 0.012, ubk[2]! - 0.012, 0.95, SPEC.dp * 0.72), grain);
  bulk.add(grain2);
  const heap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 20, 1), grain);
  heap.position.set(holdCx(2), 0.02, 0);
  heap.scale.set(1.3, 1, 1.0);
  bulk.add(heap);
  // 부두: 깔때기 + 다리 + 이동 띠
  const hx = bx2 + 0.05;
  const hopperG = new THREE.ConeGeometry(0.2, 0.22, 24, 1, true);
  hopperG.rotateX(Math.PI);
  const hopMat = P.get('sea:hopper', () => new THREE.MeshStandardMaterial({ color: 0xc7a24a, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }));
  addTo(st, hopperG, hopMat, hx, QUAY_TOP + 0.46, -0.95);
  addTo(st, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 24, 1, true), hopMat, hx, QUAY_TOP + 0.59, -0.95);
  for (const [dx, dz] of [
    [-0.15, -0.15],
    [0.15, -0.15],
    [-0.15, 0.15],
    [0.15, 0.15]
  ] as const)
    addTo(st, new THREE.BoxGeometry(0.02, 0.4, 0.02), dark, hx + dx, QUAY_TOP + 0.2, -0.95 + dz);
  const beltA = new THREE.Vector3(hx, QUAY_TOP + 0.34, -0.9);
  const beltB = new THREE.Vector3(bx2 + holdCx(2), KEEL + SPEC.dp + 0.4, SHIP_Z + 0.0);
  const bvec = beltB.clone().sub(beltA);
  const blen = bvec.length();
  const belt = addTo(st, new THREE.BoxGeometry(0.07, 0.014, blen), dark, 0, 0, 0);
  belt.position.copy(beltA.clone().add(beltB).multiplyScalar(0.5));
  belt.lookAt(beltB);
  for (const s of [-1, 1]) {
    const rail = addTo(st, new THREE.BoxGeometry(0.01, 0.03, blen), steel, 0, 0, 0);
    rail.position.copy(belt.position);
    rail.quaternion.copy(belt.quaternion);
    rail.translateX(s * 0.04);
    rail.translateY(0.012);
  }
  for (let i = 1; i < 4; i++) {
    const p = beltA.clone().lerp(beltB, i / 4);
    addTo(st, new THREE.BoxGeometry(0.02, p.y - QUAY_TOP, 0.02), steel, p.x, QUAY_TOP + (p.y - QUAY_TOP) / 2, p.z);
  }
  // 곡물 알갱이(띠 위 이동 → 떨어짐)
  const NG = 18;
  const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 5), grain, NG);
  grains.frustumCulled = false;
  g.add(grains);
  const heapTop = (s: number): number => 0.02 + 0.16 * s;
  updaters.push((_dt, t) => {
    const s = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.3 - 1));
    heap.scale.set(1.3 * (0.6 + 0.4 * s), s, 1.0 * (0.6 + 0.4 * s));
    heap.position.y = 0.02 + 0.08 * s;
    for (let i = 0; i < NG; i++) {
      const p = (t * 0.25 + i / NG) % 1;
      let x: number, y: number, z: number;
      if (p < 0.7) {
        const k = p / 0.7;
        x = beltA.x + bvec.x * k;
        y = beltA.y + bvec.y * k + 0.012;
        z = beltA.z + bvec.z * k;
      } else {
        const k = (p - 0.7) / 0.3;
        const drop = beltB.y - (KEEL + heapTop(s));
        x = beltB.x;
        y = beltB.y + 0.012 - drop * k * k;
        z = beltB.z;
      }
      m4.makeTranslation(x, y, z);
      grains.setMatrixAt(i, m4);
    }
    grains.instanceMatrix.needsUpdate = true;
  });

  // ══ 이름표 ══
  addTags(
    c,
    g,
    [
      { text: T.labels.container, pos: [bx0, 0.145, TD / 2 - 0.25], pitch: 1.1 },
      { text: T.labels.tanker, pos: [bx1, 0.145, TD / 2 - 0.25], pitch: 1.1 },
      { text: T.labels.bulk, pos: [bx2, 0.145, TD / 2 - 0.25], pitch: 1.1 },
      { text: TEXT.simple, pos: [0, -0.3, TD / 2 - 0.03], color: 0xb5532f }, // 탁자 앞면(물 위 이름표와 겹치지 않게)
      { text: T.labels.crane, pos: [bx0, 1.1, -0.75] },
      { text: T.labels.pipe, pos: [bx1 + 0.55, 0.62, -0.52] },
      { text: T.labels.hopper, pos: [bx2 + 0.05, 1.12, -0.95] }
    ],
    0.07
  );
  hoist(c, g, [trolley, placed, groundCont, oilMesh, heap, water, flowTank, grains, quayConts]);
  void TEAL;
  void clamp01;
  return {
    group: g,
    berthX: BERTH_X,
    update(dt: number, t: number): void {
      for (const u of updaters) u(dt, t);
    }
  };
}

/** 인덱스 있는 지오메트리 여럿을 하나로(위치·법선만) */
function mergeLite(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g of list) {
    const n = g.index ? g.toNonIndexed() : g;
    const p = n.attributes.position as THREE.BufferAttribute;
    const q = n.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(q.getX(i), q.getY(i), q.getZ(i));
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

/** 체험: 배를 골라 보기(카메라가 그 부두로, 설명 카드) */
export class SeaExperience implements Experience {
  constructor(
    private m: SeaModel,
    private world: [number, number],
    private base: number
  ) {}
  private view(i: number): { pos: [number, number, number]; target: [number, number, number] } {
    const wx = this.world[0] + this.m.berthX[i]!;
    // 조금 위에서 내려다보아 짐칸 속(기름·곡물)이 보이게
    return { pos: [wx + 0.4, this.base + 1.85, this.world[1] + 2.9], target: [wx, this.base + 0.12, this.world[1] - 0.3] };
  }
  enter(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text(T.intro);
    const card = p.card();
    const show = (i: number): void => {
      const s = T.ships[i]!;
      card.set(T.big[i]!, s.t, s.n);
      x.focus(fitView(this.view(i)), 1.0);
      sfx('blip');
    };
    p.choices(T.choices, (i) => show(i), 0);
    show(0);
    p.text([T.fact], 'is-note');
    x.setOrbitLimits(2.2, 9);
  }
  update(): void {}
  exit(): void {}
}

/** 지금(hmm-now): 작은 컨테이너선 모형 하나(둥근 받침 위) — 호출하는 쪽이 받침을 만든다 */
export function buildHmmShip(c: Ctx, pos: [number, number]): THREE.Group {
  const sh = containerShip(c, { ...SPEC, L: 2.0 });
  const g = new THREE.Group();
  g.add(sh.group);
  g.scale.setScalar(0.72);
  g.position.set(pos[0], PH.hmm, pos[1]);
  g.rotation.y = -0.45;
  c.kit.root.add(g);
  const keel = new THREE.Group();
  void keel;
  return g;
}
