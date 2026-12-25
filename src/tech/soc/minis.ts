// 기술과 사회 박물관 소품(로비 「맞물려 도는 톱니 연표」의 사건마다 하나 · 문 옆 받침) — docs/tech-text/soc/lobby.md 2절·4절·10절.
// 상표·로고·글자·사람 없이 생김새(돌찍개의 깨진 면, 움집의 지붕, 인쇄기의 누름판, 증기 기관의 바퀴, 바둑판의 줄 …)만 살린 단순한 코드 모형.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다(발명 박물관 소품과 같은 이름은 같은 재질 — 함께 합쳐진다).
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
/** 돌림 꼴(축 = y): [반지름, 높이] 점들 */
function lathe(g: THREE.Object3D, mat: THREE.Material, pts: [number, number][], x: number, y: number, z: number, seg = 28): THREE.Mesh {
  const m = mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat, x, y, z);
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
/** 앞(+x)을 보는 납작한 톱니(이 n 개, 두께 t) — 소품 장식용 */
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

// ───────── 재질(Pal 이름표 — 발명 박물관과 같은 이름은 같은 색) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  paper: (P: Pal) => P.get('iPaper', () => new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.85, side: THREE.DoubleSide })),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  iron: (P: Pal) => P.get('sIron', std(0x3a3b3e, 0.45, 0.6)),
  stone: (P: Pal) => P.get('iStone', () => new THREE.MeshStandardMaterial({ color: 0xaaa69c, roughness: 0.9, flatShading: true })),
  flint: (P: Pal) => P.get('sFlint', () => new THREE.MeshStandardMaterial({ color: 0x8d8170, roughness: 0.75, flatShading: true })),
  clay: (P: Pal) => P.get('sClay', std(0xa8663a, 0.85)),
  straw: (P: Pal) => P.get('sStraw', std(0xd8b25a, 0.9)),
  thatch: (P: Pal) => P.get('sThatch', () => new THREE.MeshStandardMaterial({ color: 0xa88a4c, roughness: 0.95, flatShading: true })),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  green: (P: Pal) => P.get('iGreen', std(0x5d7a3a, 0.7)),
  asphalt: (P: Pal) => P.get('sAsphalt', std(0x3b3d40, 0.9)),
  lane: (P: Pal) => P.get('sLane', std(0xf2f0e6, 0.6)),
  sea: (P: Pal) => P.get('sSea', std(0x3f78b8, 0.5)),
  land: (P: Pal) => P.get('sLand', std(0x6aa05a, 0.7)),
  ink: (P: Pal) => P.get('iInk', std(0x2a2d33, 0.6)),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  glow: (P: Pal) => P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })),
  whiteGlow: (P: Pal) => P.get('iWhiteGlow', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.5, roughness: 0.3 })),
  screen: (P: Pal) => P.get('sScreen', () => new THREE.MeshStandardMaterial({ color: 0x2c5a7a, emissive: 0x4f9ad8, emissiveIntensity: 0.7, roughness: 0.3 })),
  tubeGlow: (P: Pal) => P.get('sTube', () => new THREE.MeshStandardMaterial({ color: 0xffb070, emissive: 0xff7a2a, emissiveIntensity: 1.4, roughness: 0.3 })),
  liquid: (P: Pal) => P.get('sLiquid', () => new THREE.MeshStandardMaterial({ color: 0x9fd0e8, roughness: 0.1, transparent: true, opacity: 0.8 })),
  tint: (P: Pal, c: number) => P.get(`sTint${c}`, std(c, 0.5, 0.1))
};

// ───────── 연표 소품 ─────────

/** 1 돌 도구: 한쪽을 여러 번 쳐서 날을 세운 돌찍개(각진 면) + 옆의 깨뜨릴 때 쓴 둥근 돌 */
export function miniStoneTool(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(0.16, 0);
  geo.scale(1.15, 0.72, 0.95);
  const core = mesh(geo, M.flint(P), 0, 0.11, 0);
  core.rotation.set(0.25, 0.4, 0.1);
  g.add(core);
  // 깨진 날(앞쪽 비스듬한 면)
  const edge = mesh(new THREE.TetrahedronGeometry(0.11, 0), M.flint(P), 0.12, 0.1, 0.02);
  edge.rotation.set(0.6, 0.2, 0.9);
  g.add(edge);
  const ham = mesh(new THREE.IcosahedronGeometry(0.075, 1), M.stone(P), -0.05, 0.065, 0.26);
  ham.scale.set(1.1, 0.85, 1);
  g.add(ham);
  return { object: g };
}

/** 2 농사와 정착: 움집(둥근 초가 지붕 + 문) · 볏단 둘 · 낫 */
export function miniFarm(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const roof = mesh(new THREE.ConeGeometry(0.2, 0.26, 10, 1), M.thatch(P), -0.06, 0.13, 0);
  g.add(roof);
  box(g, M.darkWood(P), 0.06, 0.1, 0.07, 0.11, 0.05, 0);
  box(g, M.black(P), 0.01, 0.08, 0.05, 0.142, 0.045, 0);
  for (const [z, s] of [
    [0.26, 1],
    [0.36, 0.85]
  ] as const) {
    cylY(g, M.straw(P), 0.035 * s, 0.05 * s, 0.2 * s, 0.05, 0.1 * s, z, 10);
    ring(g, M.darkWood(P), 0.04 * s, 0.006, 0.05, 0.1 * s, z, 'y', 12);
  }
  rod(g, M.wood(P), 0.008, [0.12, 0.005, -0.18], [0.12, 0.005, -0.32]);
  const blade = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 16, Math.PI), M.steel(P));
  blade.rotation.set(-Math.PI / 2, 0, 0);
  blade.position.set(0.17, 0.006, -0.18);
  g.add(blade);
  return { object: g };
}

/** 3 토기: 바닥이 둥근 깊은 바리 그릇(흙빛)과 무늬 띠, 기울어지지 않게 받친 고리 */
export function miniPot(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  lathe(
    g,
    M.clay(P),
    [
      [0.001, 0.03],
      [0.07, 0.04],
      [0.12, 0.1],
      [0.14, 0.2],
      [0.135, 0.3],
      [0.125, 0.34],
      [0.115, 0.34],
      [0.12, 0.3],
      [0.125, 0.2]
    ],
    0,
    0,
    0,
    28
  );
  for (const y of [0.24, 0.28]) ring(g, M.darkWood(P), 0.137, 0.005, 0, y, 0, 'y', 28);
  ring(g, M.stone(P), 0.07, 0.016, 0, 0.016, 0, 'y', 16);
  return { object: g };
}

/** 5 인쇄기: 나무 틀 두 기둥 · 가운데 나사 · 누름판 · 손잡이 막대 · 아래 판 위 종이 */
export function miniPress(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.36, 0.04, 0.3, 0, 0.02, 0);
  for (const z of [-0.12, 0.12]) box(g, M.wood(P), 0.05, 0.42, 0.04, -0.02, 0.23, z);
  box(g, M.wood(P), 0.06, 0.05, 0.3, -0.02, 0.44, 0);
  box(g, M.wood(P), 0.06, 0.04, 0.3, -0.02, 0.3, 0);
  cylY(g, M.brass(P), 0.016, 0.016, 0.14, -0.02, 0.21, 0, 12);
  box(g, M.darkWood(P), 0.14, 0.03, 0.16, -0.02, 0.135, 0);
  rod(g, M.iron(P), 0.007, [-0.02, 0.24, 0], [0.16, 0.24, 0.05]);
  box(g, M.paper(P), 0.12, 0.005, 0.14, -0.02, 0.043, 0);
  box(g, M.black(P), 0.13, 0.012, 0.15, 0.13, 0.046, 0);
  return { object: g };
}

/** 6·문 증기 기관: 받침 위 누운 실린더 · 피스톤 막대 · 큰 바퀴(살 여섯) · 연결 막대 */
export function miniSteamEngine(c = 0x2a8a76, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.34, 0.04, 0.5, 0, 0.02, 0);
  cylZ(g, M.iron(P), 0.07, 0.2, 0, 0.12, -0.12, 20);
  ring(g, M.brass(P), 0.07, 0.008, 0, 0.12, -0.22, 'z', 20);
  ring(g, M.brass(P), 0.07, 0.008, 0, 0.12, -0.02, 'z', 20);
  rod(g, M.steel(P), 0.009, [0, 0.12, -0.02], [0, 0.12, 0.08]);
  // 큰 바퀴(축 = x — 앞에서 바퀴 면이 보이게)
  const R = 0.15;
  const wx = 0.04;
  const wz = 0.16;
  const wy = R + 0.05;
  ring(g, M.tint(P, c), R, 0.014, wx, wy, wz, 'x', 36);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    rod(g, M.tint(P, c), 0.006, [wx, wy, wz], [wx, wy + R * Math.sin(a), wz + R * Math.cos(a)]);
  }
  cylX(g, M.brass(P), 0.022, 0.06, wx, wy, wz, 12);
  rod(g, M.steel(P), 0.008, [0, 0.12, 0.08], [wx, wy + R * 0.55, wz - R * 0.4]);
  for (const z of [wz - 0.05, wz + 0.05]) box(g, M.iron(P), 0.04, wy, 0.02, wx - 0.05, wy / 2, z);
  return { object: g };
}

/** 7 증기 기관차: 보일러 · 굴뚝 · 기관사 칸 · 바퀴 넷 · 선로 */
export function miniLoco(c = 0x2a8a76, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const x of [-0.06, 0.06]) box(g, M.steel(P), 0.012, 0.012, 0.56, x, 0.006, 0);
  for (let k = 0; k < 6; k++) box(g, M.darkWood(P), 0.2, 0.01, 0.03, 0, 0.005, -0.25 + k * 0.1);
  cylZ(g, M.tint(P, c), 0.06, 0.28, 0, 0.13, 0.06, 20);
  cylY(g, M.black(P), 0.022, 0.016, 0.09, 0, 0.23, 0.17, 12);
  box(g, M.tint(P, c), 0.13, 0.13, 0.12, 0, 0.14, -0.14);
  box(g, M.black(P), 0.15, 0.02, 0.14, 0, 0.215, -0.14);
  for (const z of [-0.12, 0.0, 0.12])
    for (const s of [-1, 1]) {
      const w = cylX(g, M.iron(P), 0.04, 0.012, s * 0.07, 0.05, z, 16);
      w.rotation.z = Math.PI / 2;
    }
  return { object: g };
}

/** 10 전등: 쇠기둥 위 등갓 · 그 안 빛나는 전구, 아래 받침 */
export function miniLamp(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.iron(P), 0.07, 0.08, 0.04, 0, 0.02, 0, 16);
  cylY(g, M.iron(P), 0.012, 0.016, 0.38, 0, 0.23, 0, 10);
  rod(g, M.iron(P), 0.008, [0, 0.4, 0], [0.09, 0.42, 0]);
  const shade = mesh(new THREE.ConeGeometry(0.06, 0.05, 16, 1, true), M.iron(P), 0.1, 0.4, 0);
  g.add(shade);
  const b = mesh(new THREE.SphereGeometry(0.03, 12, 8), M.glow(P), 0.1, 0.37, 0);
  g.add(b);
  return { object: g };
}

/** 11 경인선: 선로 위 작은 객차 둘(창문 줄)과 앞의 기관차 머리 */
export function miniRail(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const x of [-0.05, 0.05]) box(g, M.steel(P), 0.01, 0.01, 0.6, x, 0.005, 0);
  for (let k = 0; k < 7; k++) box(g, M.darkWood(P), 0.16, 0.008, 0.025, 0, 0.004, -0.27 + k * 0.09);
  // 객차 둘
  for (const z of [-0.17, 0.0]) {
    box(g, M.tint(P, 0x8a3a2a), 0.11, 0.08, 0.15, 0, 0.07, z);
    box(g, M.black(P), 0.12, 0.012, 0.16, 0, 0.115, z);
    for (const dz of [-0.04, 0, 0.04]) box(g, M.cream(P), 0.002, 0.025, 0.025, 0.056, 0.08, z + dz);
  }
  // 기관차 머리
  cylZ(g, M.black(P), 0.045, 0.12, 0, 0.075, 0.16, 16);
  cylY(g, M.black(P), 0.016, 0.012, 0.06, 0, 0.14, 0.2, 10);
  box(g, M.black(P), 0.1, 0.1, 0.06, 0, 0.07, 0.08);
  return { object: g };
}

/** 12 움직이는 조립 줄: 두 굴림대 사이 띠 · 띠 위 차 몸통 둘(하나는 바퀴까지) · 다리 */
export function miniAssembly(c = 0x2a8a76, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const z of [-0.26, 0.26]) cylX(g, M.steel(P), 0.03, 0.16, 0, 0.12, z, 14);
  box(g, M.black(P), 0.15, 0.01, 0.52, 0, 0.152, 0);
  box(g, M.black(P), 0.15, 0.01, 0.52, 0, 0.088, 0);
  for (const z of [-0.24, 0.24]) for (const x of [-0.06, 0.06]) box(g, M.iron(P), 0.02, 0.1, 0.02, x, 0.05, z);
  // 차 몸통(앞: 다 됨, 뒤: 바퀴 없음)
  for (const [z, done] of [
    [0.12, true],
    [-0.12, false]
  ] as const) {
    box(g, M.tint(P, c), 0.1, 0.05, 0.16, 0, 0.19, z);
    box(g, M.tint(P, c), 0.09, 0.04, 0.08, 0, 0.235, z - 0.01);
    if (done) for (const dz of [-0.05, 0.05]) for (const s of [-1, 1]) cylX(g, M.black(P), 0.022, 0.014, s * 0.055, 0.176, z + dz, 12);
  }
  // 옆에 쌓인 바퀴
  for (let k = 0; k < 3; k++) cylY(g, M.black(P), 0.022, 0.022, 0.014, 0.12, 0.007 + k * 0.015, -0.3, 12);
  return { object: g };
}

/** 13 대형 전자식 계산 기계: 줄지어 선 큰 장(앞면에 진공관 줄 · 다이얼 · 선) */
export function miniEniac(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const n = 4;
  for (let k = 0; k < n; k++) {
    const z = (k - (n - 1) / 2) * 0.12;
    box(g, M.ink(P), 0.08, 0.36, 0.11, 0, 0.18, z);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) cylX(g, M.tubeGlow(P), 0.008, 0.02, 0.045, 0.27 + r * 0.03, z - 0.03 + q * 0.03, 8);
    for (let q = 0; q < 2; q++) cylX(g, M.white(P), 0.012, 0.006, 0.042, 0.15, z - 0.02 + q * 0.04, 10);
    box(g, M.cream(P), 0.002, 0.1, 0.08, 0.041, 0.07, z);
  }
  // 앞을 지나는 굵은 선
  const pts = [new THREE.Vector3(0.06, 0.12, -0.22), new THREE.Vector3(0.1, 0.06, -0.05), new THREE.Vector3(0.08, 0.1, 0.1), new THREE.Vector3(0.06, 0.2, 0.22)];
  const cable = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.008, 6), M.black(P));
  g.add(cable);
  return { object: g };
}

/** 컴퓨터 한 대(받침 · 화면 · 자판) — z 위치 */
function terminal(g: THREE.Object3D, P: Pal, z: number, s = 1): void {
  box(g, M.cream(P), 0.12 * s, 0.11 * s, 0.14 * s, -0.02, 0.055 * s + 0.02, z);
  box(g, M.screen(P), 0.002, 0.075 * s, 0.1 * s, 0.041 * s, 0.065 * s + 0.02, z);
  box(g, M.cream(P), 0.06 * s, 0.012 * s, 0.14 * s, 0.09 * s, 0.006, z);
  box(g, M.darkWood(P), 0.18 * s, 0.02, 0.18 * s, 0, 0.01, z);
}

/** 14 컴퓨터끼리 메시지: 떨어진 두 컴퓨터를 잇는 긴 선과 선 위의 빛 점(메시지) */
export function miniLink(c = 0x2a8a76, P = new Pal()): Mini {
  const g = new THREE.Group();
  terminal(g, P, -0.2, 0.9);
  terminal(g, P, 0.2, 0.9);
  const pts = [new THREE.Vector3(-0.08, 0.03, -0.2), new THREE.Vector3(-0.08, 0.2, -0.08), new THREE.Vector3(-0.08, 0.2, 0.08), new THREE.Vector3(-0.08, 0.03, 0.2)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.006, 6), M.tint(P, c)));
  g.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), M.glow(P), -0.08, 0.205, 0.0));
  return { object: g };
}

/** 15 고속도로: 길게 뻗은 찻길(가운데 줄 · 양쪽 흰 선) · 작은 차 둘 */
export function miniHighway(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.green(P), 0.32, 0.02, 0.62, 0, 0.01, 0);
  box(g, M.asphalt(P), 0.22, 0.012, 0.62, 0, 0.026, 0);
  for (const x of [-0.1, 0.1]) box(g, M.lane(P), 0.008, 0.004, 0.62, x, 0.034, 0);
  for (let k = 0; k < 6; k++) box(g, M.lane(P), 0.006, 0.004, 0.06, 0, 0.034, -0.27 + k * 0.11);
  for (const [x, z, col] of [
    [0.05, 0.12, 0xc8463a],
    [-0.05, -0.14, 0x4a6fcc]
  ] as const) {
    box(g, M.tint(P, col), 0.05, 0.03, 0.09, x, 0.05, z);
    box(g, M.tint(P, col), 0.044, 0.024, 0.05, x, 0.075, z - 0.005);
  }
  return { object: g };
}

/** 16 천연두가 사라짐: 작은 약병 둘(유리 · 마개) · 끝이 갈라진 접종 바늘(받침 접시 위) */
export function miniVial(c = 0xc8733a, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.cream(P), 0.13, 0.14, 0.02, 0, 0.01, 0, 28);
  for (const [x, z] of [
    [-0.03, -0.05],
    [0.03, 0.06]
  ] as const) {
    cylY(g, M.glass(P), 0.035, 0.035, 0.12, x, 0.08, z, 16);
    cylY(g, M.liquid(P), 0.03, 0.03, 0.06, x, 0.05, z, 16);
    cylY(g, M.tint(P, c), 0.028, 0.028, 0.03, x, 0.155, z, 14);
  }
  rod(g, M.steel(P), 0.004, [0.06, 0.024, -0.09], [0.08, 0.024, 0.1]);
  rod(g, M.steel(P), 0.003, [0.06, 0.024, -0.09], [0.056, 0.024, -0.12]);
  rod(g, M.steel(P), 0.003, [0.06, 0.024, -0.09], [0.066, 0.024, -0.12]);
  return { object: g };
}

/** 17 우리나라 컴퓨터 잇기: 두 컴퓨터 사이 지도 판(한반도 꼴 땅 조각)과 두 점을 잇는 빛 선 */
export function miniKoreaNet(c = 0xc8463a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.sea(P), 0.3, 0.012, 0.44, 0, 0.006, 0);
  // 한반도 꼴(위가 넓고 아래로 좁아지는 땅 — 대충의 덩어리)
  const s = new THREE.Shape();
  const pts: [number, number][] = [
    [-0.02, 0.18],
    [0.06, 0.16],
    [0.07, 0.08],
    [0.05, 0.0],
    [0.06, -0.08],
    [0.03, -0.16],
    [-0.04, -0.17],
    [-0.06, -0.08],
    [-0.04, 0.0],
    [-0.07, 0.08],
    [-0.06, 0.15]
  ];
  pts.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const land = mesh(geo, M.land(P), 0, 0.012, 0);
  land.rotation.y = Math.PI / 2;
  g.add(land);
  // 서울(위)과 구미(가운데 아래)
  const a = new THREE.Vector3(-0.1, 0.03, -0.0);
  const b = new THREE.Vector3(0.03, 0.03, 0.03);
  g.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), M.tint(P, c), a.x, a.y, a.z));
  g.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), M.tint(P, c), b.x, b.y, b.z));
  const mid = a.clone().add(b).multiplyScalar(0.5).setY(0.12);
  g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 20, 0.005, 6), M.glow(P)));
  terminal(g, P, -0.3, 0.8);
  return { object: g };
}

/** 18 월드 와이드 웹: 받침 위 둥근 땅덩이(바다 공) 둘레를 감은 고리 줄과 옆에 세운 문서 한 장(줄 무늬만) */
export function miniWeb(c = 0x2a8a76, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.06, 0.08, 0.04, 0, 0.02, 0, 16);
  rod(g, M.brass(P), 0.008, [0, 0.04, 0], [0, 0.09, 0]);
  g.add(mesh(new THREE.SphereGeometry(0.11, 24, 16), M.sea(P), 0, 0.2, 0));
  for (const [rx, ry] of [
    [0.4, 0],
    [-0.5, 0.7],
    [1.2, 0.3]
  ] as const) {
    const t = mesh(new THREE.TorusGeometry(0.13, 0.005, 6, 40), M.tint(P, c), 0, 0.2, 0);
    t.rotation.set(rx, ry, 0);
    g.add(t);
  }
  for (const [x, y, z] of [
    [0.1, 0.25, 0.05],
    [0.06, 0.12, -0.08],
    [-0.02, 0.3, 0.09]
  ] as const)
    g.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), M.glow(P), x, y, z));
  box(g, M.paper(P), 0.004, 0.22, 0.16, 0.02, 0.11, 0.24);
  for (let k = 0; k < 5; k++) box(g, M.ink(P), 0.002, 0.008, 0.11, 0.024, 0.18 - k * 0.03, 0.24);
  return { object: g };
}

/** 19 스마트폰: 비스듬히 세운 납작한 몸통 · 큰 화면(빛남, 글자 없음) · 화면 안 네모 칸들, 받침 */
export function miniSmartphone(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = new THREE.Group();
  box(body, M.black(P), 0.02, 0.3, 0.15, 0, 0, 0);
  box(body, M.screen(P), 0.003, 0.26, 0.13, 0.011, 0, 0);
  for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) box(body, M.whiteGlow(P), 0.002, 0.025, 0.025, 0.0135, 0.08 - r * 0.045, -0.04 + q * 0.04);
  body.position.set(0, 0.17, 0);
  body.rotation.z = -0.22;
  g.add(body);
  box(g, M.darkWood(P), 0.12, 0.02, 0.18, -0.02, 0.01, 0);
  box(g, M.darkWood(P), 0.03, 0.06, 0.16, 0.04, 0.03, 0);
  return { object: g };
}

/** 20 바둑판과 바둑돌: 두꺼운 나무판 · 줄(가는 검은 띠) · 흰 돌 검은 돌 몇 · 돌 그릇 둘 */
export function miniBaduk(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const S = 0.34;
  box(g, M.wood(P), S, 0.08, S, 0, 0.04, 0);
  const n = 9;
  for (let k = 0; k < n; k++) {
    const o = -S * 0.42 + (k * S * 0.84) / (n - 1);
    box(g, M.ink(P), S * 0.84, 0.002, 0.004, 0, 0.081, o);
    box(g, M.ink(P), 0.004, 0.002, S * 0.84, o, 0.081, 0);
  }
  const step = (S * 0.84) / (n - 1);
  const stones: [number, number, boolean][] = [
    [2, 3, true],
    [3, 4, false],
    [4, 4, true],
    [5, 3, false],
    [4, 5, false],
    [3, 3, true],
    [6, 5, true],
    [5, 5, false]
  ];
  for (const [i, j, black] of stones) {
    const st = mesh(new THREE.SphereGeometry(step * 0.45, 14, 8), black ? M.black(P) : M.white(P), -S * 0.42 + i * step, 0.086, -S * 0.42 + j * step);
    st.scale.y = 0.45;
    g.add(st);
  }
  for (const [z, black] of [
    [S / 2 + 0.07, true],
    [-S / 2 - 0.07, false]
  ] as const) {
    lathe(
      g,
      M.darkWood(P),
      [
        [0.001, 0],
        [0.045, 0.005],
        [0.055, 0.04],
        [0.05, 0.06]
      ],
      0.06,
      0,
      z,
      20
    );
    const st = mesh(new THREE.SphereGeometry(0.03, 12, 8), black ? M.black(P) : M.white(P), 0.06, 0.06, z);
    st.scale.y = 0.5;
    g.add(st);
  }
  return { object: g };
}

// ───────── 문 옆 소품 ─────────

/** 기술이란 관 문: 돋보기(과학 — 왜 그럴까) 와 톱니 둘(기술 — 어떻게 만들까)을 한 받침에 */
export function miniScope(c = 0xc8733a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.56, 0, 0.015, 0);
  // 돋보기(비스듬히 세움)
  const mag = new THREE.Group();
  ring(mag, M.brass(P), 0.1, 0.014, 0, 0, 0, 'x', 32);
  const lens = mesh(new THREE.CircleGeometry(0.095, 28), M.glass(P));
  lens.rotation.y = Math.PI / 2;
  mag.add(lens);
  rod(mag, M.darkWood(P), 0.016, [0, -0.1, 0], [0, -0.26, 0]);
  mag.position.set(0, 0.3, -0.14);
  mag.rotation.x = 0.35;
  g.add(mag);
  // 톱니 둘(맞물린 꼴)
  smallGear(g, M.tint(P, c), 0.12, 12, 0.03, 0, 0.17, 0.15);
  smallGear(g, M.brass(P), 0.075, 8, 0.03, 0, 0.3, 0.3);
  rod(g, M.iron(P), 0.01, [0, 0.03, 0.15], [0, 0.17, 0.15]);
  return { object: g };
}

/** 표준과 적정 기술의 관 문: 볼트와 너트(맞물리는 나사산) · 반으로 접히는 종이 크기 묶음 */
export function miniBolt(c = 0x4a6fcc, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.56, 0, 0.015, 0);
  // 볼트(세움): 육각 머리 + 몸통 + 나사산(감긴 관)
  cylY(g, M.steel(P), 0.07, 0.07, 0.05, 0, 0.055, -0.12, 6);
  cylY(g, M.steel(P), 0.032, 0.032, 0.3, 0, 0.23, -0.12, 16);
  const tp: THREE.Vector3[] = [];
  for (let k = 0; k <= 8 * 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    tp.push(new THREE.Vector3(0.034 * Math.cos(a), 0.1 + (k / (8 * 24)) * 0.26, -0.12 + 0.034 * Math.sin(a)));
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 8 * 24, 0.006, 5), M.steel(P)));
  // 너트(볼트 위에 끼움)
  const nut = cylY(g, M.tint(P, c), 0.06, 0.06, 0.05, 0, 0.27, -0.12, 6);
  nut.rotation.y = Math.PI / 6;
  // 종이 크기 묶음(큰 장 위에 반, 또 반)
  // 큰 장(0.2 × 0.28) → 반(0.2 × 0.14) → 또 반(0.1 × 0.14): 한쪽 모서리를 맞춰 겹침
  const papers: [number, number, number][] = [
    [0.2, 0.28, 0.034],
    [0.2, 0.14, 0.04],
    [0.1, 0.14, 0.046]
  ];
  for (const [w, d, y] of papers) box(g, M.paper(P), w, 0.004, d, 0.02 + (0.2 - w) / 2, y, 0.28 - d / 2);
  box(g, M.tint(P, c), 0.2, 0.006, 0.006, 0.02, 0.05, 0.14);
  return { object: g };
}

/** 문제 해결의 관 문: 두 받침 사이 종이 다리(접은 골판 꼴) · 가운데 올린 추 */
export function miniPaperBridge(c = 0x8a58c0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.6, 0, 0.015, 0);
  for (const z of [-0.22, 0.22]) box(g, M.wood(P), 0.18, 0.14, 0.12, 0, 0.1, z);
  // 접은 종이(지그재그 골)
  const n = 16;
  const deck = new THREE.Group();
  const L = 0.56;
  for (let k = 0; k < n; k++) {
    const z0 = -L / 2 + (k * L) / n;
    const z1 = z0 + L / n;
    const ya = k % 2 ? 0.03 : 0;
    const yb = k % 2 ? 0 : 0.03;
    const seg = new THREE.PlaneGeometry(0.16, Math.hypot(L / n, 0.03));
    const m = mesh(seg, M.paper(P), 0, 0.17 + (ya + yb) / 2, (z0 + z1) / 2);
    m.rotation.set(-Math.PI / 2 + Math.atan2(yb - ya, L / n), 0, 0);
    deck.add(m);
  }
  g.add(deck);
  box(g, M.paper(P), 0.16, 0.003, L, 0, 0.202, 0);
  // 추
  cylY(g, M.tint(P, c), 0.04, 0.04, 0.06, 0, 0.235, 0, 16);
  cylY(g, M.steel(P), 0.012, 0.012, 0.03, 0, 0.28, 0, 10);
  return { object: g };
}
