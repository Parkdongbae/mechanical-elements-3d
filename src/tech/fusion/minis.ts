// 융합 기술 박물관 소품(로비 「꼬이는 띠」 매듭마다 하나 · 문 옆 받침) — docs/tech-text/fusion/lobby.md 2절·4절.
// 상표·로고·글자·사람 없이 생김새(연잎의 물방울, 자판기의 칸, 봉투, 온실의 유리 지붕, 층층이 쌓인 조직 …)만 살린 단순한 코드 모형.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다(기술과 사회·발명 박물관 소품과 같은 이름은 같은 재질 — 함께 합쳐진다).
// 움직이는 부분은 없다. 여러 재질을 한 메시에 붙이지 않는다(합칠 수 있게).

import * as THREE from 'three';
import type { Mini } from '../../musk/kit/minis';
import { Pal } from '../../lee/minis';

export { Pal };

// ───────── 도우미 ─────────

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  g.add(m);
  return m;
};
const cylY = (g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  g.add(m);
  return m;
};
function rod(g: THREE.Object3D, mat: THREE.Material, r: number, a: [number, number, number], b: [number, number, number], seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  g.add(m);
  return m;
}
const ball = (g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, seg = 14): THREE.Mesh => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), mat, x, y, z);
  g.add(m);
  return m;
};
/** 바닥에 누운 고리(축 = y) */
function ringY(g: THREE.Object3D, mat: THREE.Material, R: number, r: number, x: number, y: number, z: number, seg = 32): THREE.Mesh {
  const m = mesh(new THREE.TorusGeometry(R, r, 8, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return m;
}

// ───────── 재질(Pal 이름표 — 기술과 사회·발명 박물관과 같은 이름은 같은 색) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  paper: (P: Pal) => P.get('iPaper', () => new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.85, side: THREE.DoubleSide })),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  green: (P: Pal) => P.get('iGreen', std(0x5d7a3a, 0.7)),
  leaf: (P: Pal) => P.get('fLeaf', () => new THREE.MeshStandardMaterial({ color: 0x4f9a46, roughness: 0.55, side: THREE.DoubleSide })),
  soil: (P: Pal) => P.get('fSoil', std(0x5a3e2a, 0.95)),
  asphalt: (P: Pal) => P.get('sAsphalt', std(0x3b3d40, 0.9)),
  lane: (P: Pal) => P.get('sLane', std(0xf2f0e6, 0.6)),
  ink: (P: Pal) => P.get('iInk', std(0x2a2d33, 0.6)),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  water: (P: Pal) => P.get('fWater', () => new THREE.MeshStandardMaterial({ color: 0xcfe9f6, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.75 })),
  whiteGlow: (P: Pal) => P.get('iWhiteGlow', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.5, roughness: 0.3 })),
  screen: (P: Pal) => P.get('sScreen', () => new THREE.MeshStandardMaterial({ color: 0x2c5a7a, emissive: 0x4f9ad8, emissiveIntensity: 0.7, roughness: 0.3 })),
  sensor: (P: Pal) => P.get('fSensor', () => new THREE.MeshStandardMaterial({ color: 0x7ff0c8, emissive: 0x3fe0a8, emissiveIntensity: 1.6, roughness: 0.3 })),
  wave: (P: Pal) => P.get('fWave', () => new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x5fb0ff, emissiveIntensity: 1.2, roughness: 0.4, transparent: true, opacity: 0.85 })),
  tissue: (P: Pal) => P.get('fTissue', std(0xe58c8c, 0.6)),
  tint: (P: Pal, c: number) => P.get(`sTint${c}`, std(c, 0.5, 0.1))
};

// ───────── 연표 소품 ─────────

/** 2 연잎과 물방울: 넓게 펼친 잎(가운데가 조금 오목) + 굴러 맺힌 물방울 몇 + 짧은 줄기 */
export function miniLotus(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.green(P), 0.018, 0.022, 0.14, 0, 0.07, 0, 10);
  const pts: THREE.Vector2[] = [];
  for (let k = 0; k <= 10; k++) {
    const r = (k / 10) * 0.26;
    pts.push(new THREE.Vector2(r, 0.14 + 0.06 * (r / 0.26) ** 1.6));
  }
  const leaf = mesh(new THREE.LatheGeometry(pts, 36), M.leaf(P));
  g.add(leaf);
  for (const [x, z, r] of [
    [0.02, 0.0, 0.045],
    [-0.12, 0.08, 0.028],
    [0.11, -0.1, 0.03],
    [-0.06, -0.14, 0.022],
    [0.15, 0.09, 0.02]
  ] as const) {
    const d = Math.hypot(x, z) / 0.26;
    const b = ball(g, M.water(P), r, x, 0.14 + 0.06 * d ** 1.6 + r * 0.8, z, 16);
    b.scale.y = 0.8;
  }
  return { object: g };
}

/** 3 컴퓨터망에 이은 자판기: 칸이 있는 음료 자판기 + 뒤로 이어진 줄 + 작은 화면의 컴퓨터 */
export function miniVending(c = 0x8b5cd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = M.tint(P, 0xb8473c);
  box(g, body, 0.2, 0.42, 0.22, 0, 0.21, -0.1);
  box(g, M.glass(P), 0.005, 0.24, 0.17, 0.101, 0.28, -0.1);
  for (let r = 0; r < 3; r++)
    for (let q = 0; q < 3; q++) cylY(g, M.cream(P), 0.018, 0.018, 0.05, 0.06, 0.2 + r * 0.075, -0.155 + q * 0.055, 10);
  box(g, M.black(P), 0.01, 0.05, 0.12, 0.103, 0.07, -0.1);
  // 컴퓨터(작은 화면)
  box(g, M.cream(P), 0.12, 0.12, 0.14, 0.0, 0.06 + 0.06, 0.17);
  box(g, M.screen(P), 0.004, 0.08, 0.1, 0.062, 0.13, 0.17);
  box(g, M.cream(P), 0.14, 0.02, 0.16, 0.0, 0.01, 0.17);
  // 잇는 줄(망)
  const cable = M.tint(P, c);
  rod(g, cable, 0.008, [-0.1, 0.36, -0.1], [-0.12, 0.36, 0.05], 6);
  rod(g, cable, 0.008, [-0.12, 0.36, 0.05], [-0.06, 0.15, 0.17], 6);
  return { object: g };
}

/** 4 지속가능한 발전의 뜻을 적은 보고서: 펼친 책 + 그 위 새싹 화분 */
export function miniReport(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const cover = M.tint(P, 0x3f7a8a);
  for (const s of [-1, 1]) {
    const p = box(g, cover, 0.2, 0.014, 0.17, 0, 0.007, s * 0.088);
    p.rotation.x = s * 0.12;
    const pg = box(g, M.paper(P), 0.185, 0.02, 0.155, 0, 0.022, s * 0.086);
    pg.rotation.x = s * 0.12;
    for (let k = 0; k < 4; k++) box(g, M.ink(P), 0.13, 0.002, 0.008, 0, 0.034 + s * 0.0, s * (0.04 + k * 0.025));
  }
  // 새싹
  cylY(g, M.soil(P), 0.04, 0.032, 0.05, 0.03, 0.065, 0, 14);
  rod(g, M.green(P), 0.005, [0.03, 0.09, 0], [0.03, 0.2, 0], 6);
  for (const s of [-1, 1]) {
    const l = mesh(new THREE.SphereGeometry(0.04, 10, 6), M.leaf(P), 0.03, 0.2, s * 0.035);
    l.scale.set(0.5, 0.18, 1);
    l.rotation.x = s * 0.4;
    g.add(l);
  }
  return { object: g };
}

/** 5 회의에서 정한 실천 계획: 둥근 받침 위 지구 공(바다·땅) + 앞에 놓인 종이 묶음 */
export function miniGlobe(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.08, 0.1, 0.03, 0, 0.015, 0, 24);
  rod(g, M.steel(P), 0.008, [0, 0.03, 0], [0, 0.1, 0], 6);
  ball(g, M.tint(P, 0x3f78b8), 0.12, 0, 0.22, 0, 24);
  for (const [la, lo, s] of [
    [0.4, 0.3, 0.06],
    [-0.2, 1.2, 0.05],
    [0.7, 2.6, 0.045],
    [-0.5, 3.8, 0.05],
    [0.1, 5.0, 0.055]
  ] as const) {
    const p = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)).multiplyScalar(0.118);
    const land = mesh(new THREE.SphereGeometry(s, 10, 6), M.tint(P, 0x6aa05a), p.x, 0.22 + p.y, p.z);
    land.scale.setScalar(1);
    land.lookAt(0, 0.22, 0);
    land.scale.set(1, 1, 0.25);
    g.add(land);
  }
  for (let k = 0; k < 3; k++) {
    const sh = box(g, M.paper(P), 0.12, 0.006, 0.16, 0.16, 0.006 + k * 0.007, 0.02 * k - 0.02);
    sh.rotation.y = 0.15 * k;
  }
  return { object: g };
}

/** 6 쓰레기 종량제: 묶은 봉투(둥근 몸 + 묶은 목) + 뚜껑 있는 통 */
export function miniBag(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const bagM = M.tint(P, 0xd9d2a0);
  const b = ball(g, bagM, 0.11, 0.04, 0.11, 0.06, 18);
  b.scale.set(1, 1.05, 0.9);
  const neck = mesh(new THREE.ConeGeometry(0.045, 0.08, 10), bagM, 0.04, 0.24, 0.06);
  g.add(neck);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.03, 8, 6), bagM, 0.04, 0.29, 0.06 + s * 0.03);
    ear.scale.set(0.5, 1, 0.6);
    g.add(ear);
  }
  // 통
  const bin = M.tint(P, 0x4f8a5a);
  cylY(g, bin, 0.075, 0.065, 0.2, -0.05, 0.1, -0.12, 18);
  cylY(g, M.ink(P), 0.08, 0.08, 0.02, -0.05, 0.21, -0.12, 18);
  return { object: g };
}

/** 7 「사물 인터넷」이라는 말: 발표 판(받침 + 화면) 위 이어진 점과 선 + 앞에 작은 물건 셋(전구·컵·시계 꼴)과 신호 고리 */
export function miniIotTalk(c = 0x8b5cd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.05, 0.02, 0.3, -0.08, 0.01, 0);
  rod(g, M.steel(P), 0.008, [-0.08, 0.02, 0], [-0.08, 0.16, 0], 6);
  box(g, M.black(P), 0.02, 0.2, 0.34, -0.08, 0.27, 0);
  box(g, M.screen(P), 0.004, 0.17, 0.3, -0.069, 0.27, 0);
  const dot = M.whiteGlow(P);
  const nodes: [number, number][] = [
    [0.3, -0.1],
    [0.2, 0.0],
    [0.33, 0.1],
    [0.22, 0.12],
    [0.27, -0.0]
  ];
  for (const [y, z] of nodes) ball(g, dot, 0.012, -0.066, y, z, 8);
  for (let k = 0; k < nodes.length - 1; k++) rod(g, dot, 0.003, [-0.066, nodes[k]![0], nodes[k]![1]], [-0.066, nodes[k + 1]![0], nodes[k + 1]![1]], 4);
  // 물건 셋
  cylY(g, M.cream(P), 0.03, 0.025, 0.06, 0.08, 0.03, -0.1, 12);
  ball(g, M.whiteGlow(P), 0.03, 0.08, 0.08, 0.0, 12);
  cylY(g, M.ink(P), 0.012, 0.012, 0.04, 0.08, 0.02, 0.0, 8);
  box(g, M.tint(P, c), 0.06, 0.06, 0.06, 0.08, 0.03, 0.1);
  ringY(g, M.wave(P), 0.05, 0.004, 0.08, 0.12, -0.1, 20);
  ringY(g, M.wave(P), 0.05, 0.004, 0.08, 0.12, 0.1, 20);
  return { object: g };
}

/** 8 공장을 똑똑하게 잇는 생각: 톱니 지붕 공장 + 굴뚝 대신 안테나 + 신호 고리 */
export function miniSmartFactory(c = 0x2a9aa8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const wall = M.tint(P, 0xb9b3a6);
  box(g, wall, 0.3, 0.14, 0.34, 0, 0.07, 0);
  for (let k = 0; k < 3; k++) {
    const roof = mesh(new THREE.CylinderGeometry(0.0, 0.08, 0.3, 3, 1), M.tint(P, 0x6c727a), 0, 0.17, -0.11 + k * 0.113);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 2;
    roof.scale.set(1, 1, 0.75);
    g.add(roof);
    box(g, M.glass(P), 0.28, 0.06, 0.004, 0, 0.17, -0.07 + k * 0.113);
  }
  for (let k = 0; k < 4; k++) box(g, M.screen(P), 0.004, 0.04, 0.05, 0.151, 0.07, -0.12 + k * 0.08);
  rod(g, M.steel(P), 0.006, [-0.08, 0.2, 0.12], [-0.08, 0.38, 0.12], 6);
  ball(g, M.tint(P, c), 0.016, -0.08, 0.39, 0.12, 10);
  for (const r of [0.05, 0.09]) {
    const w = mesh(new THREE.TorusGeometry(r, 0.004, 6, 24, Math.PI * 0.9), M.wave(P), -0.08, 0.39, 0.12);
    w.rotation.set(0, Math.PI / 2, Math.PI * 0.05);
    g.add(w);
  }
  return { object: g };
}

/** 9 함께 정한 열일곱 가지 목표: 기운 판 위 색이 다른 네모 칸 열일곱(4 줄, 무늬·글자 없음) */
export function miniGoals(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const board = new THREE.Group();
  box(board, M.cream(P), 0.02, 0.3, 0.36, 0, 0, 0);
  const cols = [0xd4553c, 0xd99a2b, 0x4a9a4a, 0x3f78b8, 0x8a5ac0, 0x2a9aa8];
  for (let k = 0; k < 17; k++) {
    const r = Math.floor(k / 5);
    const q = k % 5;
    box(board, M.tint(P, cols[k % cols.length]!), 0.012, 0.055, 0.055, 0.013, 0.105 - r * 0.068, -0.13 + q * 0.065);
  }
  board.position.set(0, 0.2, 0);
  board.rotation.z = -0.2;
  g.add(board);
  box(g, M.darkWood(P), 0.14, 0.03, 0.3, -0.02, 0.015, 0);
  return { object: g };
}

/** 10 새활용: 반을 자른 병에 흙과 새싹을 심은 화분 + 헌 천을 이어 만든 주머니 */
export function miniUpcycle(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const bottle = M.glass(P);
  cylY(g, bottle, 0.07, 0.07, 0.16, 0, 0.08, -0.06, 20);
  cylY(g, M.soil(P), 0.065, 0.065, 0.06, 0, 0.03, -0.06, 20);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    rod(g, M.green(P), 0.005, [0, 0.06, -0.06], [Math.cos(a) * 0.03, 0.2, -0.06 + Math.sin(a) * 0.03], 5);
    const l = mesh(new THREE.SphereGeometry(0.03, 8, 6), M.leaf(P), Math.cos(a) * 0.035, 0.205, -0.06 + Math.sin(a) * 0.035);
    l.scale.set(1, 0.25, 0.6);
    g.add(l);
  }
  // 이어 붙인 천 주머니
  const pieces = [0x3d5a8a, 0x8a4a3a, 0xc9a24a, 0x4a7a5a];
  for (let k = 0; k < 4; k++) box(g, M.tint(P, pieces[k]!), 0.03, 0.09, 0.08, 0.04, 0.045 + Math.floor(k / 2) * 0.09, 0.08 + (k % 2) * 0.08);
  const strap = mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 20, Math.PI), M.tint(P, 0x3d5a8a), 0.04, 0.18, 0.12);
  strap.rotation.y = Math.PI / 2;
  g.add(strap);
  return { object: g };
}

/** 12 차와 도로가 정보를 주고받아요: 짧은 길 + 차 한 대 + 길가 기둥 장치 + 둘 사이 신호 고리 */
export function miniCarRoad(c = 0x3a86d4, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.asphalt(P), 0.4, 0.02, 0.2, 0, 0.01, 0.02);
  for (let k = 0; k < 4; k++) box(g, M.lane(P), 0.05, 0.003, 0.012, -0.15 + k * 0.1, 0.021, 0.02);
  const car = M.tint(P, c);
  box(g, car, 0.2, 0.06, 0.1, 0, 0.06, 0.04);
  box(g, car, 0.11, 0.05, 0.09, -0.01, 0.115, 0.04);
  box(g, M.glass(P), 0.115, 0.04, 0.092, -0.01, 0.115, 0.04);
  for (const x of [-0.065, 0.065]) for (const z of [-0.008, 0.088]) {
    const w = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), M.black(P), x, 0.034, z);
    w.rotation.x = Math.PI / 2;
    g.add(w);
  }
  // 길가 장치
  rod(g, M.steel(P), 0.008, [0.05, 0.0, -0.13], [0.05, 0.3, -0.13], 6);
  box(g, M.black(P), 0.04, 0.05, 0.04, 0.05, 0.3, -0.13);
  ball(g, M.sensor(P), 0.012, 0.072, 0.3, -0.13, 8);
  for (const r of [0.05, 0.085]) {
    const w = mesh(new THREE.TorusGeometry(r, 0.004, 6, 24, Math.PI * 0.7), M.wave(P), 0.03, 0.22, -0.05);
    w.rotation.set(0, 0, -Math.PI * 0.35);
    g.add(w);
  }
  return { object: g };
}

/** 13 스마트 빌딩: 창이 줄줄이 난 건물 + 층마다 작은 빛 점(센서) + 옥상 작은 장치 */
export function miniSmartBuilding(c = 0xd9b23a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.tint(P, 0x8f9aa8), 0.18, 0.44, 0.2, 0, 0.22, 0);
  for (let f = 0; f < 6; f++) {
    box(g, M.glass(P), 0.004, 0.04, 0.17, 0.091, 0.06 + f * 0.065, 0);
    ball(g, M.sensor(P), 0.008, 0.094, 0.085 + f * 0.065, 0.075, 8);
  }
  box(g, M.tint(P, c), 0.08, 0.03, 0.08, -0.02, 0.455, 0.03);
  box(g, M.darkWood(P), 0.26, 0.02, 0.28, 0, 0.0, 0);
  return { object: g };
}

/** 14·문 2관 스마트 팜 온실: 둥근 유리 지붕 + 줄지은 작물 + 기둥 센서 + 물 주는 관 */
export function miniGreenhouse(c = 0x2a9aa8, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.soil(P), 0.36, 0.03, 0.26, 0, 0.015, 0);
  const frame = M.steel(P);
  // 반 원통(위쪽 반) 유리 지붕 — 축 = x
  const domeGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.36, 20, 1, true, 0, Math.PI);
  domeGeo.rotateZ(Math.PI / 2);
  g.add(mesh(domeGeo, M.glass(P), 0, 0.03, 0));
  for (const x of [-0.17, -0.06, 0.06, 0.17]) {
    const arch = mesh(new THREE.TorusGeometry(0.13, 0.005, 6, 20, Math.PI), frame, x, 0.03, 0);
    arch.rotation.y = Math.PI / 2;
    g.add(arch);
  }
  for (const z of [-0.06, 0.06])
    for (let k = 0; k < 4; k++) {
      const x = -0.13 + k * 0.087;
      rod(g, M.green(P), 0.004, [x, 0.03, z], [x, 0.1, z], 5);
      const l = ball(g, M.leaf(P), 0.025, x, 0.1, z, 8);
      l.scale.set(1, 0.6, 1);
      ball(g, M.red(P), 0.01, x + 0.012, 0.085, z + 0.012, 8);
    }
  rod(g, M.tint(P, c), 0.006, [-0.17, 0.12, 0], [0.17, 0.12, 0], 6);
  rod(g, frame, 0.005, [0.15, 0.03, 0.1], [0.15, 0.2, 0.1], 6);
  ball(g, M.sensor(P), 0.016, 0.15, 0.2, 0.1, 10);
  return { object: g };
}

/** 15 3D 바이오 프린팅(앞날): 작은 틀 + 노즐 머리 + 접시 위에 층층이 쌓인 둥근 조직 */
export function miniBioPrint(c = 0x3fb06a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const frame = M.white(P);
  box(g, frame, 0.3, 0.03, 0.26, 0, 0.015, 0);
  for (const z of [-0.12, 0.12]) box(g, frame, 0.03, 0.32, 0.03, -0.12, 0.17, z);
  box(g, frame, 0.03, 0.03, 0.27, -0.12, 0.33, 0);
  box(g, frame, 0.18, 0.025, 0.03, -0.035, 0.29, 0);
  box(g, M.tint(P, c), 0.05, 0.06, 0.05, 0.03, 0.26, 0);
  const noz = mesh(new THREE.ConeGeometry(0.012, 0.04, 10), M.steel(P), 0.03, 0.21, 0);
  noz.rotation.x = Math.PI;
  g.add(noz);
  cylY(g, M.glass(P), 0.07, 0.07, 0.02, 0.03, 0.04, 0, 24);
  for (let k = 0; k < 5; k++) cylY(g, M.tissue(P), 0.045 - k * 0.005, 0.047 - k * 0.005, 0.011, 0.03, 0.055 + k * 0.012, 0, 20);
  return { object: g };
}

// ───────── 문 옆 소품 ─────────

/** 1관 합쳐서 새로워지는 기술: 서로 다른 색 카드 두 장이 비스듬히 겹쳐 하나로 이어지고 가운데 빛 점 */
export function miniCardJoin(c = 0xc8507e, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.34, 0.03, 0.34, 0, 0.015, 0);
  const a = box(g, M.tint(P, 0x3a86d4), 0.02, 0.26, 0.18, -0.011, 0.17, -0.06);
  a.rotation.x = 0.35;
  const b = box(g, M.tint(P, 0xe07b2e), 0.02, 0.26, 0.18, 0.011, 0.17, 0.06);
  b.rotation.x = -0.35;
  ball(g, M.tint(P, c), 0.04, 0.03, 0.31, 0, 16);
  ball(g, M.whiteGlow(P), 0.02, 0.05, 0.31, 0, 10);
  return { object: g };
}

/** 3관 이어 가는 지속가능한 기술: 받침 위 둥근 고리(끊김 없이 돌아오는 길) + 고리 위 세 화살 머리 */
export function miniLoop(c = 0x7a9a2e, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.16, 0.18, 0.03, 0, 0.015, 0, 28);
  const R = 0.12;
  const ring = mesh(new THREE.TorusGeometry(R, 0.022, 10, 40), M.tint(P, c), 0, 0.17, 0);
  ring.rotation.y = Math.PI / 2;
  g.add(ring);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    const head = mesh(new THREE.ConeGeometry(0.035, 0.06, 10), M.tint(P, c), 0, 0.17 + Math.sin(a) * R, Math.cos(a) * R);
    head.rotation.x = -a;
    g.add(head);
  }
  rod(g, M.steel(P), 0.008, [0, 0.03, 0], [0, 0.17 - R, 0], 6);
  return { object: g };
}
