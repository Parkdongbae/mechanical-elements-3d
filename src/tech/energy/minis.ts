// 에너지 박물관 소품(로비 연표 카드마다 하나 · 문 옆 받침) — docs/tech-text/energy/lobby.md 2절·4절.
// 상표·로고·글자·사람 없이 생김새(물방아의 바퀴, 풍차의 날개, 증기 기관의 보, 유정의 탑, 댐의 벽 …)만 살린 단순한 코드 모형.
// 불꽃·연기·사고 장면은 만들지 않는다(판정 11): 화덕의 장작은 불을 붙이지 않은 채, 굴뚝에는 연기가 없다.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다(같은 이름은 같은 재질 — 로비가 한데 합친다).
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
/** 세운 원기둥(축 = y) */
const cylY = (g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  g.add(m);
  return m;
};
/** 눕힌 원기둥(축 = x, 앞을 봄) */
const cylX = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 24): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.z = Math.PI / 2;
  g.add(m);
  return m;
};
/** 눕힌 원기둥(축 = z) */
const cylZ = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return m;
};
/** a → b 를 잇는 막대 */
function rod(g: THREE.Object3D, mat: THREE.Material, r: number, a: [number, number, number], b: [number, number, number], seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  g.add(m);
  return m;
}
/** 고리(축 = 주어진 방향) */
function ring(g: THREE.Object3D, mat: THREE.Material, R: number, r: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 28): THREE.Mesh {
  const m = mesh(new THREE.TorusGeometry(R, r, 8, seg), mat, x, y, z);
  if (axis === 'y') m.rotation.x = Math.PI / 2;
  else if (axis === 'x') m.rotation.y = Math.PI / 2;
  g.add(m);
  return m;
}
/** 바퀴살 n 개(축 = x, 가운데 (y,z)) */
function spokesX(g: THREE.Object3D, mat: THREE.Material, R: number, n: number, x: number, y: number, z: number, r = 0.008): void {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI;
    rod(g, mat, r, [x, y + Math.sin(a) * R, z + Math.cos(a) * R], [x, y - Math.sin(a) * R, z - Math.cos(a) * R], 6);
  }
}
/** 앞(+x)을 보는 납작한 톱니(이 n 개, 두께 t) */
function smallGear(g: THREE.Object3D, mat: THREE.Material, R: number, n: number, t: number, x: number, y: number, z: number): THREE.Mesh {
  const s = new THREE.Shape();
  for (let k = 0; k < n * 4; k++) {
    const a = (k / (n * 4)) * Math.PI * 2;
    const rr = k % 4 === 1 || k % 4 === 2 ? R : R * 0.82;
    if (k === 0) s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, R * 0.25, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -t / 2);
  const m = mesh(geo, mat, x, y, z);
  m.rotation.y = Math.PI / 2;
  g.add(m);
  return m;
}

// ───────── 재질(Pal 이름표) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  copper: (P: Pal) => P.get('eCopper', std(0xc27a4a, 0.3, 0.85)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  iron: (P: Pal) => P.get('sIron', std(0x3a3b3e, 0.45, 0.6)),
  stone: (P: Pal) => P.get('iStone', () => new THREE.MeshStandardMaterial({ color: 0xaaa69c, roughness: 0.9, flatShading: true })),
  brick: (P: Pal) => P.get('eBrick', std(0xa4553a, 0.85)),
  concrete: (P: Pal) => P.get('eConcrete', std(0xc9c6bd, 0.85)),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  green: (P: Pal) => P.get('iGreen', std(0x5d7a3a, 0.7)),
  land: (P: Pal) => P.get('sLand', std(0x6aa05a, 0.7)),
  roof: (P: Pal) => P.get('eRoof', std(0x4d5560, 0.6)),
  water: (P: Pal) => P.get('eWater', () => new THREE.MeshStandardMaterial({ color: 0x4f93cf, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 })),
  steam: (P: Pal) => P.get('eSteam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.55, depthWrite: false })),
  cell: (P: Pal) => P.get('eCell', std(0x1f3a6a, 0.25, 0.4)),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  glow: (P: Pal) => P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })),
  tint: (P: Pal, c: number) => P.get(`sTint${c}`, std(c, 0.5, 0.1))
};

// ───────── 연표 소품(카드 1~18) ─────────

/** 1 불: 둥글게 놓은 돌과 쌓은 장작(불은 붙이지 않음) */
export function miniHearth(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const s = mesh(new THREE.DodecahedronGeometry(0.05, 0), M.stone(P), Math.cos(a) * 0.16, 0.035, Math.sin(a) * 0.16);
    s.rotation.set(a, a * 0.7, 0.3);
    g.add(s);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    rod(g, M.darkWood(P), 0.018, [Math.cos(a) * 0.13, 0.02, Math.sin(a) * 0.13], [0, 0.17, 0], 8);
  }
  return { object: g };
}

/** 2 물방아: 앞을 보는 물바퀴(축 = x) · 물길 · 옆의 맷돌 */
export function miniWaterMill(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  ring(g, M.wood(P), 0.16, 0.014, 0, 0.2, 0, 'x', 32);
  spokesX(g, M.darkWood(P), 0.16, 4, 0, 0.2, 0);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const p = box(g, M.wood(P), 0.06, 0.012, 0.05, 0, 0.2 + Math.sin(a) * 0.17, Math.cos(a) * 0.17);
    p.rotation.x = -a;
  }
  cylX(g, M.iron(P), 0.015, 0.14, -0.04, 0.2, 0, 10);
  box(g, M.darkWood(P), 0.08, 0.2, 0.03, -0.08, 0.1, 0);
  // 위 물길(나무 홈 + 물)
  box(g, M.darkWood(P), 0.08, 0.03, 0.26, 0, 0.4, -0.22);
  box(g, M.water(P), 0.06, 0.012, 0.24, 0, 0.414, -0.22);
  // 맷돌 둘
  cylY(g, M.stone(P), 0.09, 0.09, 0.04, -0.02, 0.02, 0.3, 20);
  cylY(g, M.stone(P), 0.08, 0.08, 0.04, -0.02, 0.065, 0.3, 20);
  return { object: g };
}

/** 3 옛 풍차: 세운 축에 바닥과 나란히 도는 날개 여섯 장, 바람을 반쪽만 받게 막은 벽 */
export function miniPersianMill(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.36, 0.06, 0.36, 0, 0.03, 0);
  cylY(g, M.darkWood(P), 0.012, 0.012, 0.36, 0, 0.24, 0, 8);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const s = box(g, M.cream(P), 0.12, 0.22, 0.008, Math.cos(a) * 0.07, 0.26, Math.sin(a) * 0.07);
    s.rotation.y = -a;
  }
  box(g, M.stone(P), 0.04, 0.32, 0.3, -0.16, 0.22, 0.02);
  box(g, M.stone(P), 0.3, 0.32, 0.04, -0.02, 0.22, 0.16);
  return { object: g };
}

/** 4 물을 퍼내는 증기 기관: 벽돌 기관실, 지붕 위로 나온 흔들 보, 내려가는 펌프 막대, 둥근 보일러 */
export function miniBeamEngine(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.brick(P), 0.22, 0.3, 0.2, -0.04, 0.15, 0);
  box(g, M.darkWood(P), 0.04, 0.03, 0.5, 0, 0.33, 0.05).rotation.x = 0.08;
  cylY(g, M.iron(P), 0.012, 0.012, 0.3, 0, 0.18, 0.28, 8);
  box(g, M.stone(P), 0.12, 0.04, 0.12, 0, 0.02, 0.28);
  cylZ(g, M.copper(P), 0.07, 0.18, 0.02, 0.07, -0.2, 20);
  cylY(g, M.brick(P), 0.025, 0.03, 0.42, -0.1, 0.21, -0.08, 10);
  return { object: g };
}

/** 5 연료를 덜 쓰는 증기 기관: 세운 실린더, 흔들 보, 앞을 보는 큰 플라이휠 */
export function miniWattEngine(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.34, 0.04, 0.5, 0, 0.02, 0);
  cylY(g, M.iron(P), 0.05, 0.05, 0.2, 0, 0.14, -0.16, 16);
  cylY(g, M.iron(P), 0.035, 0.035, 0.12, 0, 0.1, -0.03, 14);
  box(g, M.darkWood(P), 0.04, 0.24, 0.04, 0, 0.16, 0);
  box(g, M.iron(P), 0.03, 0.025, 0.42, 0, 0.29, 0);
  rod(g, M.steel(P), 0.008, [0, 0.29, 0.2], [0, 0.15, 0.2]);
  ring(g, M.iron(P), 0.12, 0.014, 0.04, 0.15, 0.2, 'x', 32);
  spokesX(g, M.iron(P), 0.12, 3, 0.04, 0.15, 0.2, 0.006);
  return { object: g };
}

/** 6 자석과 구리 원판: 말굽자석(붉은) 사이에서 도는 구리 원판, 손잡이 */
export function miniFaradayDisk(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.4, 0, 0.015, 0);
  const disc = cylX(g, M.copper(P), 0.12, 0.012, 0.02, 0.17, 0.04, 32);
  disc.castShadow = true;
  cylX(g, M.steel(P), 0.008, 0.16, -0.03, 0.17, 0.04, 8);
  box(g, M.darkWood(P), 0.03, 0.17, 0.03, -0.1, 0.09, 0.04);
  rod(g, M.steel(P), 0.006, [0.06, 0.17, 0.04], [0.06, 0.24, 0.1]);
  cylX(g, M.red(P), 0.012, 0.04, 0.08, 0.24, 0.1, 8);
  // 말굽자석(아래에서 원판 테를 끼움)
  box(g, M.red(P), 0.08, 0.04, 0.14, 0, 0.05, -0.12);
  box(g, M.red(P), 0.025, 0.06, 0.03, 0.035, 0.09, -0.12);
  box(g, M.red(P), 0.025, 0.06, 0.03, -0.035, 0.09, -0.12);
  return { object: g };
}

/** 7 석유를 얻은 우물: 나무 탑(네 다리 + 가로대)과 작은 헛간 */
export function miniDerrick(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const b = 0.1;
  const t = 0.025;
  const h = 0.42;
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ] as const)
    rod(g, M.wood(P), 0.008, [sx * b, 0, sz * b], [sx * t, h, sz * t], 6);
  for (const y of [0.12, 0.24, 0.34]) {
    const w = b - ((b - t) * y) / h;
    for (const [ax, az, len] of [
      [0, w, w * 2],
      [0, -w, w * 2]
    ] as const)
      box(g, M.darkWood(P), len, 0.008, 0.008, ax, y, az);
    box(g, M.darkWood(P), 0.008, 0.008, w * 2, w, y, 0);
    box(g, M.darkWood(P), 0.008, 0.008, w * 2, -w, y, 0);
  }
  box(g, M.wood(P), 0.14, 0.1, 0.14, 0, 0.05, 0.22);
  const roof = box(g, M.darkWood(P), 0.16, 0.012, 0.16, 0, 0.105, 0.22);
  roof.rotation.x = 0.15;
  return { object: g };
}

/** 8 여러 집에 전기를 보낸 발전소: 벽돌 건물(빛나는 창) · 연기 없는 굴뚝 · 전선 기둥 */
export function miniPowerStation(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.brick(P), 0.24, 0.2, 0.32, -0.02, 0.1, 0);
  box(g, M.roof(P), 0.26, 0.02, 0.34, -0.02, 0.21, 0);
  for (const z of [-0.1, 0, 0.1]) box(g, M.glow(P), 0.008, 0.07, 0.05, 0.102, 0.12, z);
  cylY(g, M.brick(P), 0.025, 0.03, 0.2, -0.08, 0.32, -0.1, 10);
  cylY(g, M.darkWood(P), 0.008, 0.008, 0.3, 0.05, 0.15, 0.26, 6);
  box(g, M.darkWood(P), 0.01, 0.01, 0.08, 0.05, 0.29, 0.26);
  rod(g, M.black(P), 0.003, [0.05, 0.29, 0.22], [0.08, 0.2, 0.12], 4);
  return { object: g };
}

/** 9 궁궐의 전등: 기와지붕 정자(기둥 넷) · 앞의 전등 기둥 */
export function miniPalaceLamp(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.3, 0.04, 0.3, -0.04, 0.02, 0);
  for (const [x, z] of [
    [0.06, 0.1],
    [0.06, -0.1],
    [-0.14, 0.1],
    [-0.14, -0.1]
  ] as const)
    cylY(g, M.red(P), 0.012, 0.012, 0.16, x, 0.12, z, 8);
  const roof = mesh(new THREE.ConeGeometry(0.24, 0.1, 4, 1), M.roof(P), -0.04, 0.25, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 0.85);
  g.add(roof);
  cylY(g, M.iron(P), 0.008, 0.01, 0.34, 0.13, 0.17, 0.2, 8);
  g.add(mesh(new THREE.SphereGeometry(0.035, 14, 10), M.glow(P), 0.13, 0.36, 0.2));
  return { object: g };
}

/** 10 폭포의 수력 발전소: 바위 절벽 · 떨어지는 물 · 아래의 발전소 건물 */
export function miniFalls(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.16, 0.34, 0.4, -0.1, 0.17, 0);
  box(g, M.water(P), 0.03, 0.34, 0.24, -0.005, 0.17, -0.04);
  box(g, M.water(P), 0.18, 0.02, 0.4, 0.08, 0.01, 0);
  box(g, M.concrete(P), 0.1, 0.1, 0.12, 0.06, 0.05, 0.22);
  box(g, M.roof(P), 0.11, 0.015, 0.13, 0.06, 0.105, 0.22);
  return { object: g };
}

/** 11 땅속 증기: 땅 둔덕에서 올라오는 김(흰 공) · 관 · 전구 */
export function miniGeoSteam(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const mound = mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.stone(P), 0, 0, -0.08);
  mound.scale.set(1, 0.45, 1);
  g.add(mound);
  cylY(g, M.iron(P), 0.02, 0.02, 0.12, 0, 0.1, -0.08, 10);
  for (const [y, r] of [
    [0.2, 0.04],
    [0.26, 0.05],
    [0.33, 0.045]
  ] as const)
    g.add(mesh(new THREE.SphereGeometry(r, 10, 8), M.steam(P), 0, y, -0.08 + (y - 0.2) * 0.3));
  rod(g, M.iron(P), 0.01, [0, 0.12, -0.08], [0, 0.12, 0.14]);
  box(g, M.iron(P), 0.06, 0.1, 0.06, 0, 0.05, 0.16);
  cylY(g, M.black(P), 0.004, 0.004, 0.1, 0, 0.15, 0.16, 4);
  g.add(mesh(new THREE.SphereGeometry(0.03, 14, 10), M.glow(P), 0, 0.22, 0.16));
  return { object: g };
}

/** 12 실리콘 태양 전지: 받침 위 둥근 전지판 · 작은 라디오 송신기 상자와 안테나 */
export function miniSolarCell(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.iron(P), 0.01, 0.01, 0.16, 0, 0.08, -0.08, 8);
  const disc = cylX(g, M.cell(P), 0.1, 0.012, 0.01, 0.2, -0.08, 28);
  disc.rotation.y = -0.4;
  ring(g, M.steel(P), 0.1, 0.006, 0.01, 0.2, -0.08, 'x', 28).rotation.y = Math.PI / 2 - 0.4;
  box(g, M.cream(P), 0.1, 0.08, 0.12, 0, 0.04, 0.16);
  cylY(g, M.steel(P), 0.003, 0.003, 0.18, -0.03, 0.17, 0.2, 4);
  rod(g, M.black(P), 0.003, [0, 0.12, -0.08], [0, 0.07, 0.1], 4);
  return { object: g };
}

/** 13 강어귀의 조력 발전소: 수문이 줄지어 선 낮은 둑, 둑 앞뒤로 높이가 다른 물 */
export function miniTidalRance(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.concrete(P), 0.1, 0.12, 0.5, 0, 0.06, 0);
  for (let k = 0; k < 4; k++) box(g, M.black(P), 0.012, 0.05, 0.06, 0.052, 0.04, -0.18 + k * 0.12);
  box(g, M.water(P), 0.2, 0.1, 0.5, -0.15, 0.05, 0);
  box(g, M.water(P), 0.2, 0.05, 0.5, 0.15, 0.025, 0);
  return { object: g };
}

/** 14 다목적 댐: 비스듬한 둑(사다리꼴) · 뒤에 모인 물 · 아래로 나가는 물길 */
export function miniDam(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.08, 0);
  s.lineTo(0.12, 0);
  s.lineTo(0.0, 0.3);
  s.lineTo(-0.06, 0.3);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false });
  geo.translate(0, 0, -0.25);
  g.add(mesh(geo, M.concrete(P)));
  box(g, M.water(P), 0.2, 0.26, 0.5, -0.17, 0.13, 0);
  box(g, M.water(P), 0.2, 0.02, 0.12, 0.2, 0.01, 0.0);
  box(g, M.land(P), 0.2, 0.3, 0.06, -0.17, 0.15, 0.28);
  return { object: g };
}

/** 15 원자력 발전소: 둥근 지붕을 얹은 원통 건물 · 옆의 터빈 건물 */
export function miniDomePlant(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.concrete(P), 0.11, 0.11, 0.2, 0, 0.1, -0.08, 28);
  g.add(mesh(new THREE.SphereGeometry(0.11, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.concrete(P), 0, 0.2, -0.08));
  box(g, M.cream(P), 0.18, 0.13, 0.18, -0.02, 0.065, 0.16);
  box(g, M.roof(P), 0.19, 0.015, 0.19, -0.02, 0.135, 0.16);
  return { object: g };
}

/** 16 양수 발전: 높은 저수지와 낮은 저수지, 그 사이 물길 관 */
export function miniPumped(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.land(P), 0.3, 0.3, 0.2, -0.04, 0.15, -0.16);
  box(g, M.water(P), 0.24, 0.02, 0.14, -0.04, 0.305, -0.16);
  box(g, M.land(P), 0.3, 0.06, 0.24, -0.04, 0.03, 0.14);
  box(g, M.water(P), 0.24, 0.02, 0.18, -0.04, 0.065, 0.16);
  rod(g, M.iron(P), 0.016, [0.08, 0.29, -0.1], [0.08, 0.07, 0.08], 10);
  box(g, M.concrete(P), 0.08, 0.06, 0.06, 0.08, 0.06, 0.06);
  return { object: g };
}

/** 17 리튬 이온 전지: 원통 전지 둘(양극 꼭지) */
export function miniLiCell(c = 0x3a78c4, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const [z, h] of [
    [-0.07, 0.3],
    [0.08, 0.24]
  ] as const) {
    cylY(g, M.tint(P, c), 0.06, 0.06, h, 0, h / 2, z, 24);
    cylY(g, M.steel(P), 0.061, 0.061, 0.02, 0, h - 0.01, z, 24);
    cylY(g, M.steel(P), 0.02, 0.02, 0.02, 0, h + 0.01, z, 12);
    cylY(g, M.white(P), 0.0615, 0.0615, 0.012, 0, h * 0.35, z, 24);
  }
  return { object: g };
}

/** 18 바닷가 둑의 조력 발전소: 긴 둑 · 둑 속 수차 여러 개(앞으로 나온 원통) · 안쪽 호수 */
export function miniTidalSeawall(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.concrete(P), 0.12, 0.1, 0.52, 0, 0.05, 0);
  for (let k = 0; k < 5; k++) cylX(g, M.steel(P), 0.022, 0.06, 0.07, 0.04, -0.2 + k * 0.1, 14);
  box(g, M.water(P), 0.2, 0.07, 0.52, 0.17, 0.035, 0);
  box(g, M.water(P), 0.18, 0.05, 0.52, -0.15, 0.025, 0);
  box(g, M.land(P), 0.1, 0.1, 0.52, -0.29, 0.05, 0);
  return { object: g };
}

// ───────── 문 옆 소품 ─────────

/** 1관: 손으로 돌리는 발전기(받침 상자 · 톱니 · 손잡이 · 위의 전구) */
export function miniHandGen(c = 0xd0642a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.tint(P, c), 0.3, 0.16, 0.36, 0, 0.08, 0);
  smallGear(g, M.brass(P), 0.12, 14, 0.03, 0.17, 0.2, -0.05);
  smallGear(g, M.brass(P), 0.06, 7, 0.03, 0.17, 0.2, 0.135);
  rod(g, M.steel(P), 0.01, [0.19, 0.2, -0.05], [0.24, 0.2, -0.05]);
  rod(g, M.steel(P), 0.008, [0.24, 0.2, -0.05], [0.24, 0.3, -0.05]);
  cylX(g, M.red(P), 0.016, 0.06, 0.27, 0.3, -0.05, 10);
  cylY(g, M.brass(P), 0.03, 0.03, 0.04, -0.06, 0.18, 0.08, 14);
  g.add(mesh(new THREE.SphereGeometry(0.055, 18, 12), M.glow(P), -0.06, 0.24, 0.08));
  return { object: g };
}

/** 2관: 기울여 세운 태양 전지판(격자 칸) */
export function miniSolarPanel(_c = 0x3f9a4c, P = new Pal()): Mini {
  const g = new THREE.Group();
  const panel = new THREE.Group();
  box(panel, M.steel(P), 0.02, 0.32, 0.46, 0, 0, 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) box(panel, M.cell(P), 0.008, 0.095, 0.1, 0.012, -0.105 + i * 0.105, -0.165 + j * 0.11);
  panel.position.set(0, 0.26, 0);
  panel.rotation.z = -0.6;
  g.add(panel);
  cylY(g, M.iron(P), 0.015, 0.015, 0.22, -0.02, 0.11, 0, 8);
  box(g, M.iron(P), 0.16, 0.02, 0.2, 0, 0.01, 0);
  return { object: g };
}

/** 3관: 전기를 모아 두는 전지 상자(앞면 칸 셋이 빛남) · 옆의 둥근 통 */
export function miniBattery(c = 0x3a78c4, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.tint(P, c), 0.2, 0.34, 0.26, 0, 0.17, -0.06);
  for (let k = 0; k < 3; k++) box(g, M.glow(P), 0.008, 0.06, 0.18, 0.102, 0.08 + k * 0.08, -0.06);
  box(g, M.steel(P), 0.05, 0.03, 0.05, 0, 0.355, -0.12);
  box(g, M.red(P), 0.05, 0.03, 0.05, 0, 0.355, 0.0);
  cylY(g, M.white(P), 0.07, 0.07, 0.3, -0.02, 0.15, 0.2, 22);
  g.add(mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.white(P), -0.02, 0.3, 0.2));
  return { object: g };
}

/** 4관: 회로판 위의 작은 태양 전지 · 스위치 · 발광 다이오드 · 전선 */
export function miniCircuit(c = 0x8a58c0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.tint(P, c), 0.3, 0.03, 0.44, 0, 0.015, 0);
  box(g, M.cell(P), 0.12, 0.012, 0.16, -0.04, 0.036, -0.12);
  box(g, M.black(P), 0.06, 0.03, 0.04, 0.06, 0.045, 0.04);
  box(g, M.steel(P), 0.012, 0.03, 0.012, 0.06, 0.07, 0.04).rotation.z = 0.5;
  cylY(g, M.black(P), 0.02, 0.02, 0.03, -0.02, 0.045, 0.16, 12);
  g.add(mesh(new THREE.SphereGeometry(0.02, 12, 8), M.glow(P), -0.02, 0.07, 0.16));
  for (const [a, b] of [
    [
      [0.02, 0.035, -0.12],
      [0.06, 0.035, 0.02]
    ],
    [
      [0.06, 0.035, 0.06],
      [-0.02, 0.035, 0.16]
    ]
  ] as const)
    rod(g, M.red(P), 0.004, a as [number, number, number], b as [number, number, number], 4);
  return { object: g };
}
