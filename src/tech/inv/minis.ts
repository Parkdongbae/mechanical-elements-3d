// 발명 박물관 소품(로비 「전구 기둥을 도는 띠 선반」 연표의 사건마다 하나 · 문 옆 받침) — docs/tech-text/inv/lobby.md 2절·4절.
// 상표·로고·글자·사람 없이 발명품의 생김새(바퀴의 판자, 측우기의 받침돌, 지퍼의 이빨, 주름 빨대의 주름 …)만 살린 단순한 코드 모형.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고
// mergeStatic 하면 재질 수만큼만 그린다. 움직이는 부분은 없다. 여러 재질을 한 메시에 붙이지 않는다(합칠 수 있게).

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
const cylY = (g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20, open = false): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat, x, y, z);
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
/** 점들을 잇는 굽은 관 */
function tube(g: THREE.Object3D, mat: THREE.Material, pts: [number, number, number][], r: number, seg = 60, closed = false): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    closed,
    'centripetal'
  );
  const m = mesh(new THREE.TubeGeometry(c, seg, r, 8, closed), mat);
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

function canvasTex(w: number, h: number, draw: (q: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ───────── 재질(Pal 이름표) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  paper: (P: Pal) => P.get('iPaper', () => new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.85, side: THREE.DoubleSide })),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  bronze: (P: Pal) => P.get('iBronze', std(0x6f5536, 0.45, 0.65)),
  stone: (P: Pal) => P.get('iStone', () => new THREE.MeshStandardMaterial({ color: 0xaaa69c, roughness: 0.9, flatShading: true })),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  yellow: (P: Pal) => P.get('iYellow', std(0xf2c230, 0.45)),
  pink: (P: Pal) => P.get('iPink', std(0xe88a9a, 0.7)),
  note: (P: Pal) => P.get('iNote', std(0xf7e26b, 0.75)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  green: (P: Pal) => P.get('iGreen', std(0x5d7a3a, 0.7)),
  burr: (P: Pal) => P.get('iBurr', () => new THREE.MeshStandardMaterial({ color: 0x7c6433, roughness: 0.85, flatShading: true })),
  clay: (P: Pal) => P.get('iClay', std(0x7a4a2a, 0.4, 0.05)),
  fabric: (P: Pal, c: number) => P.get(`iFabric${c}`, std(c, 0.9)),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  bubble: (P: Pal) =>
    P.get('iBubble', () => new THREE.MeshStandardMaterial({ color: 0xdcecf6, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })),
  water: (P: Pal) => P.get('iWater', () => new THREE.MeshStandardMaterial({ color: 0x6aa6d8, roughness: 0.1, transparent: true, opacity: 0.75 })),
  juice: (P: Pal) => P.get('iJuice', () => new THREE.MeshStandardMaterial({ color: 0xe0802c, roughness: 0.2, transparent: true, opacity: 0.8, depthWrite: false })),
  glow: (P: Pal) => P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })),
  blue: (P: Pal) =>
    P.get('iBlueLed', () => new THREE.MeshStandardMaterial({ color: 0x5f8dff, emissive: 0x2f62ff, emissiveIntensity: 1.6, roughness: 0.1, transparent: true, opacity: 0.85 })),
  whiteGlow: (P: Pal) => P.get('iWhiteGlow', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.5, roughness: 0.3 })),
  screen: (P: Pal) => P.get('iScreen', () => new THREE.MeshStandardMaterial({ color: 0x334a2a, emissive: 0x6c9a4a, emissiveIntensity: 0.5, roughness: 0.3 })),
  ink: (P: Pal) => P.get('iInk', std(0x2a2d33, 0.6))
};

// ───────── 연표 소품 20 ─────────

/** 1 바퀴: 판자 세 장을 맞댄 둥근 나무 바퀴(통바퀴)와 굴대, 받침 나무 */
export function miniWheel(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const r = 0.2;
  cylX(g, M.wood(P), r, 0.05, 0, r + 0.01, 0, 40);
  // 판자 이음 두 줄(앞뒤)
  for (const s of [-1, 1]) for (const dz of [-0.065, 0.065]) box(g, M.darkWood(P), 0.004, 2 * Math.sqrt(r * r - dz * dz) - 0.01, 0.008, s * 0.026, r + 0.01, dz);
  // 테두리 덧댄 나무 조각과 가운데 통
  ring(g, M.darkWood(P), r - 0.008, 0.012, 0.026, r + 0.01, 0, 'x', 40);
  cylX(g, M.darkWood(P), 0.045, 0.1, 0, r + 0.01, 0);
  cylX(g, M.wood(P), 0.016, 0.26, -0.05, r + 0.01, 0, 12);
  // 굴대 받침(뒤쪽 나무 틀)
  box(g, M.darkWood(P), 0.05, r + 0.01, 0.05, -0.17, (r + 0.01) / 2, 0);
  box(g, M.darkWood(P), 0.24, 0.03, 0.14, -0.08, 0.015, 0);
  return { object: g };
}

/** 2 종이: 쌓인 종이와 종이 뜨는 발(나무 틀 + 가는 살) */
export function miniPaper(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = box(g, M.paper(P), 0.26, 0.006, 0.2, 0.04, 0.004 + i * 0.008, 0);
    s.rotation.y = (i % 3) * 0.05 - 0.05;
  }
  // 발: 기대 세운 틀
  const f = new THREE.Group();
  for (const dz of [-0.14, 0.14]) box(f, M.wood(P), 0.012, 0.3, 0.022, 0, 0.15, dz);
  for (const y of [0.01, 0.29]) box(f, M.wood(P), 0.012, 0.022, 0.3, 0, y, 0);
  for (let k = 0; k < 9; k++) box(f, M.darkWood(P), 0.004, 0.28, 0.004, 0.004, 0.15, -0.12 + k * 0.03);
  const sheet = box(f, M.paper(P), 0.003, 0.25, 0.25, 0.008, 0.15, 0);
  sheet.receiveShadow = true;
  f.position.set(-0.12, 0, 0);
  f.rotation.z = 0.28;
  g.add(f);
  return { object: g };
}

/** 3 금속 활자: 나무 판에 놓인 활자 열두 개(위에 도드라진 글자 꼴 — 글자는 없고 획 덩이만)와 펼친 책 */
export function miniType(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.24, 0.025, 0.2, 0.02, 0.0125, -0.04);
  const s = 0.042;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const x = 0.02 + (r - 1) * (s + 0.008);
      const z = -0.04 + (c - 1.5) * (s + 0.008);
      box(g, M.bronze(P), s, 0.045, s, x, 0.025 + 0.0225, z);
      // 획 덩이 두세 개(도드라짐)
      const k = (r * 4 + c) % 3;
      box(g, M.bronze(P), s * 0.7, 0.008, s * 0.14, x, 0.074, z - s * 0.2);
      box(g, M.bronze(P), s * 0.14, 0.008, s * 0.62, x + (k - 1) * s * 0.2, 0.074, z + s * 0.06);
      if (k !== 1) box(g, M.bronze(P), s * 0.5, 0.008, s * 0.14, x + s * 0.08, 0.074, z + s * 0.26);
    }
  // 책(펼쳐 기울여 둠)
  const b = new THREE.Group();
  for (const s2 of [-1, 1]) {
    const page = box(b, M.paper(P), 0.16, 0.012, 0.11, 0, 0.012, s2 * 0.058);
    page.rotation.x = -s2 * 0.12;
    const cover = box(b, M.ink(P), 0.17, 0.006, 0.115, 0, 0.003, s2 * 0.06);
    cover.rotation.x = -s2 * 0.12;
  }
  b.position.set(-0.02, 0, 0.17);
  b.rotation.y = 0.15;
  g.add(b);
  return { object: g };
}

/** 4 측우기: 네모난 받침돌(측우대) 위 쇠 원통 그릇(띠 셋), 그릇 안에 고인 빗물 */
export function miniRainGauge(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.24, 0.17, 0.24, 0, 0.085, 0);
  box(g, M.stone(P), 0.21, 0.025, 0.21, 0, 0.18, 0);
  // 받침돌 윗면의 둥근 홈 테
  ring(g, M.stone(P), 0.082, 0.008, 0, 0.193, 0, 'y');
  const y0 = 0.193;
  const h = 0.24;
  cylY(g, M.bronze(P), 0.075, 0.075, h, 0, y0 + h / 2, 0, 32, true);
  cylY(g, M.ink(P), 0.071, 0.071, h - 0.01, 0, y0 + h / 2 + 0.005, 0, 32, true).scale.set(1, 1, 1);
  for (const k of [0.25, 0.5, 0.75]) ring(g, M.bronze(P), 0.078, 0.008, 0, y0 + h * k, 0, 'y', 32);
  ring(g, M.bronze(P), 0.076, 0.006, 0, y0 + h, 0, 'y', 32);
  // 그릇 안 빗물
  cylY(g, M.water(P), 0.07, 0.07, 0.008, 0, y0 + h * 0.42, 0, 28);
  return { object: g };
}

/** 5 거중기: 두 기둥 틀 위 가로대, 위 도르래 넷·아래 도르래 넷과 줄, 매단 돌, 아래 물레 */
export function miniGeojunggi(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const W = 0.32;
  const H = 0.46;
  const wood = M.wood(P);
  const dark = M.darkWood(P);
  // 바닥 틀
  for (const dz of [-W / 2, W / 2]) box(g, dark, 0.34, 0.025, 0.03, 0, 0.0125, dz);
  for (const dx of [-0.15, 0.15]) box(g, dark, 0.03, 0.025, W + 0.03, dx, 0.0125, 0);
  // 양쪽 ㅅ자 기둥
  for (const dz of [-W / 2, W / 2]) {
    rod(g, wood, 0.012, [-0.13, 0.025, dz], [0, H, dz]);
    rod(g, wood, 0.012, [0.13, 0.025, dz], [0, H, dz]);
  }
  box(g, wood, 0.035, 0.035, W + 0.06, 0, H + 0.01, 0);
  // 위 가로대 + 도르래 넷
  box(g, dark, 0.03, 0.025, 0.2, 0, H - 0.04, 0);
  const uz = [-0.075, -0.025, 0.025, 0.075];
  for (const z of uz) cylX(g, M.brass(P), 0.018, 0.016, 0, H - 0.07, z, 16);
  // 아래 가로대 + 도르래 넷 + 돌
  const ly = 0.2;
  box(g, dark, 0.03, 0.025, 0.2, 0, ly, 0);
  for (const z of uz) cylX(g, M.brass(P), 0.018, 0.016, 0, ly - 0.03, z, 16);
  // 줄 여덟 가닥(도르래 양 옆)
  for (const z of uz) for (const dz of [-0.017, 0.017]) rod(g, M.cream(P), 0.0035, [0, H - 0.07, z + dz], [0, ly - 0.03, z + dz], 6);
  // 매단 돌
  for (const dz of [-0.06, 0.06]) rod(g, M.cream(P), 0.003, [0, ly - 0.05, dz], [0, ly - 0.1, dz * 1.3], 6);
  const st = box(g, M.stone(P), 0.13, 0.07, 0.17, 0, ly - 0.14, 0);
  st.rotation.y = 0.05;
  // 물레(뒤쪽 굴대와 손잡이)
  cylZ(g, wood, 0.022, W, -0.13, 0.09, 0, 16);
  for (const dz of [-W / 2 - 0.02, W / 2 + 0.02]) {
    rod(g, dark, 0.006, [-0.13, 0.09, dz], [-0.13, 0.15, dz]);
    rod(g, dark, 0.006, [-0.13, 0.09, dz], [-0.13, 0.03, dz]);
  }
  rod(g, M.cream(P), 0.003, [-0.13, 0.11, 0.09], [0, H - 0.07, 0.09], 6);
  return { object: g };
}

/** 6 안전핀: 철사 한 줄(위 다리 → 둥근 고리 → 아래 다리)과 끝을 덮는 머리, 작은 받침 */
export function miniSafetyPin(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.12, 0.03, 0.4, 0, 0.015, 0);
  for (const dz of [-0.11, 0.11]) box(g, M.darkWood(P), 0.03, 0.09, 0.03, 0, 0.075, dz);
  const steel = M.steel(P);
  const y0 = 0.13;
  const pts: [number, number, number][] = [];
  // 위 다리(머리 쪽 → 고리 쪽)
  for (let i = 0; i <= 6; i++) pts.push([0, y0 + 0.1 - i * 0.004, 0.15 - i * 0.045]);
  // 고리(한 바퀴 반)
  const cz = -0.16;
  const cy = y0 + 0.05;
  for (let i = 1; i <= 18; i++) {
    const a = Math.PI / 2 - (i / 18) * Math.PI * 2.0;
    pts.push([0.012 * Math.sin(i * 0.7), cy + Math.sin(a) * 0.045, cz + Math.cos(a) * 0.045 - 0.01]);
  }
  // 아래 다리(고리 → 끝, 머리 안으로)
  for (let i = 0; i <= 6; i++) pts.push([0.006, y0 + 0.008 + i * 0.002, -0.13 + i * 0.046]);
  tube(g, steel, pts, 0.0065, 160);
  // 머리(끝을 덮는 집)
  const cap = box(g, steel, 0.03, 0.12, 0.045, 0, y0 + 0.055, 0.165);
  cap.rotation.x = 0.02;
  box(g, steel, 0.02, 0.1, 0.012, 0.012, y0 + 0.055, 0.145);
  return { object: g };
}

/** 7 지우개 달린 연필: 육각 연필(노랑) · 깎은 끝 · 쇠 띠 · 분홍 지우개, 비스듬히 받침에 */
export function miniPencil(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const p = new THREE.Group();
  const L = 0.4;
  const r = 0.026;
  const body = mesh(new THREE.CylinderGeometry(r, r, L, 6), M.yellow(P), 0, 0, 0);
  p.add(body);
  // 깎은 나무 끝 + 심
  const cone = mesh(new THREE.CylinderGeometry(r * 0.25, r, 0.07, 12), M.wood(P), 0, L / 2 + 0.035, 0);
  p.add(cone);
  p.add(mesh(new THREE.ConeGeometry(r * 0.25, 0.022, 10), M.ink(P), 0, L / 2 + 0.081, 0));
  // 쇠 띠(주름 둘) + 지우개
  p.add(mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.045, 20), M.steel(P), 0, -L / 2 - 0.022, 0));
  for (const dy of [-0.012, 0.012]) {
    const t = mesh(new THREE.TorusGeometry(r * 1.07, 0.003, 6, 20), M.brass(P), 0, -L / 2 - 0.022 + dy, 0);
    t.rotation.x = Math.PI / 2;
    p.add(t);
  }
  p.add(mesh(new THREE.CylinderGeometry(r * 0.98, r * 1.0, 0.05, 20), M.pink(P), 0, -L / 2 - 0.07, 0));
  // 비스듬히: 축을 z 쪽으로 눕히고 끝을 들어 올림
  p.rotation.x = Math.PI / 2 - 0.38;
  p.position.set(0, 0.16, 0);
  g.add(p);
  // 받침 둘(V 홈)
  box(g, M.darkWood(P), 0.1, 0.025, 0.36, 0, 0.0125, 0.02);
  box(g, M.darkWood(P), 0.06, 0.1, 0.04, 0, 0.075, -0.1);
  box(g, M.darkWood(P), 0.06, 0.2, 0.04, 0, 0.1, 0.12).scale.set(1, 1, 1);
  return { object: g };
}

/** 8 옛 전화기: 받침·기둥·입에 대는 나팔·귀에 대는 수화기(갈고리에 걸림)·줄, 옆에 리본 묶은 특허 문서 */
export function miniPhone(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const blk = M.black(P);
  lathe(g, blk, [[0, 0], [0.085, 0], [0.085, 0.015], [0.06, 0.035], [0.02, 0.05], [0, 0.05]], 0, 0, 0);
  cylY(g, blk, 0.016, 0.02, 0.24, 0, 0.17, 0, 16);
  // 입에 대는 나팔(앞 = +x)
  const horn = mesh(new THREE.CylinderGeometry(0.045, 0.018, 0.06, 20, 1, true), blk, 0.04, 0.3, 0);
  horn.rotation.z = -Math.PI / 2;
  g.add(horn);
  cylY(g, M.brass(P), 0.022, 0.022, 0.03, 0, 0.29, 0, 16);
  // 수화기(옆 갈고리)
  rod(g, M.brass(P), 0.005, [0, 0.25, 0.018], [0, 0.26, 0.05]);
  const ear = new THREE.Group();
  ear.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 16), blk, 0, 0, 0));
  ear.add(mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.035, 18), blk, 0, 0.07, 0));
  ear.position.set(0, 0.2, 0.065);
  g.add(ear);
  tube(g, M.ink(P), [[0, 0.14, 0.065], [0.02, 0.06, 0.09], [0.04, 0.02, 0.06], [0.03, 0.03, 0.02]], 0.004, 40);
  // 특허 문서(말아 리본 묶음) — 앞 오른쪽
  cylZ(g, M.paper(P), 0.028, 0.2, 0.06, 0.028, -0.17, 20);
  cylZ(g, M.red(P), 0.03, 0.02, 0.06, 0.028, -0.17, 20);
  box(g, M.red(P), 0.004, 0.06, 0.012, 0.088, 0.01, -0.16).rotation.z = 0.3;
  return { object: g };
}

/** 9 탄소 필라멘트 전구: 배 꼴 유리구 · 그 안 머리핀 꼴 필라멘트(빛남) · 나사 꼴 쇠 받침 · 나무 받침대 */
export function miniBulb(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.08, 0.09, 0.03, 0, 0.015, 0, 28);
  cylY(g, M.black(P), 0.036, 0.04, 0.03, 0, 0.045, 0, 20);
  // 나사 받침 + 나사 테
  const by = 0.06;
  cylY(g, M.brass(P), 0.031, 0.031, 0.07, 0, by + 0.035, 0, 20);
  for (let k = 0; k < 4; k++) ring(g, M.brass(P), 0.032, 0.004, 0, by + 0.01 + k * 0.016, 0, 'y', 20);
  // 유리구(배 꼴)
  const gy = by + 0.07;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const h = t * 0.26;
    const r = t < 0.25 ? 0.03 + (t / 0.25) * 0.035 : 0.065 + Math.sin(((t - 0.25) / 0.75) * Math.PI) * 0.045 - ((t - 0.25) / 0.75) ** 3 * 0.065;
    prof.push([Math.max(0.001, r), h]);
  }
  lathe(g, M.glass(P), prof, 0, gy, 0, 32);
  // 유리 대롱과 이끄는 줄 둘 + 필라멘트(머리핀 꼴)
  cylY(g, M.glass(P), 0.008, 0.012, 0.07, 0, gy + 0.035, 0, 10);
  for (const dz of [-0.018, 0.018]) rod(g, M.steel(P), 0.0018, [0, gy + 0.05, dz * 0.4], [0, gy + 0.11, dz], 6);
  const fil: [number, number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI + (i / 20) * Math.PI;
    fil.push([0, gy + 0.11 - Math.sin(a) * 0.075, Math.cos(a) * 0.018]);
  }
  tube(g, M.glow(P), fil, 0.0028, 40);
  return { object: g };
}

/** 10 새 날개를 본뜬 글라이더: 활 꼴로 굽은 두 날개(살이 부챗살처럼) · 꼬리 날개 · 가운데 손잡이 틀, 막대 받침 */
export function miniGlider(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const cloth = P.get('iCloth', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.85, side: THREE.DoubleSide }));
  const gl = new THREE.Group();
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.05);
    sh.quadraticCurveTo(0.12, 0.08, 0.26, 0.04);
    sh.quadraticCurveTo(0.3, 0.0, 0.27, -0.03);
    for (let k = 0; k < 5; k++) {
      const z0 = 0.27 - k * 0.055;
      sh.quadraticCurveTo(z0 - 0.02, -0.06, z0 - 0.055, -0.07 + k * 0.004);
    }
    sh.lineTo(0, -0.06);
    sh.closePath();
    const geo = new THREE.ShapeGeometry(sh, 16);
    // 모양 x = 날개 길이(바깥으로), y = 앞뒤 → 3D: z = s*x, x = y
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getY(i);
      pos.setXYZ(i, v, 0.02 * Math.sin((u / 0.3) * Math.PI) + u * 0.12 - 0.04 * (v + 0.06), s * (u + 0.02));
    }
    geo.computeVertexNormals();
    const wing = mesh(geo, cloth);
    gl.add(wing);
    // 날개 살(부챗살)
    for (let k = 0; k < 6; k++) {
      const a = -0.6 + k * 0.24;
      const L = 0.27 - Math.abs(a) * 0.05;
      const ex = Math.sin(a) * 0.09;
      const ez = L * Math.cos(a * 0.3);
      rod(gl, M.darkWood(P), 0.0025, [0.0, 0.004, s * 0.02], [ex, 0.004 + 0.02 * Math.sin(Math.PI * 0.9) + ez * 0.12, s * (ez + 0.02)], 5);
    }
  }
  // 가운데 틀 · 꼬리
  rod(gl, M.darkWood(P), 0.004, [0.08, 0, 0], [-0.34, 0.01, 0]);
  box(gl, cloth, 0.08, 0.002, 0.14, -0.34, 0.012, 0);
  box(gl, cloth, 0.07, 0.07, 0.002, -0.34, 0.045, 0);
  for (const s of [-1, 1]) rod(gl, M.darkWood(P), 0.003, [0.02, 0, s * 0.03], [0.02, -0.07, s * 0.05]);
  rod(gl, M.darkWood(P), 0.003, [0.02, -0.07, -0.05], [0.02, -0.07, 0.05]);
  gl.rotation.z = 0.12;
  gl.position.set(0, 0.25, 0);
  g.add(gl);
  // 받침
  cylY(g, M.darkWood(P), 0.07, 0.08, 0.025, 0, 0.0125, 0, 24);
  cylY(g, M.steel(P), 0.005, 0.005, 0.18, 0, 0.11, 0, 8);
  return { object: g };
}

/** 고리·갈고리 줄(걸쇠 사슬) — 판 위 점 a → b 를 잇는 n 개 */
function claspChain(g: THREE.Object3D, P: Pal, a: [number, number], b: [number, number], n: number, x = 0.012): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const m = mesh(new THREE.TorusGeometry(0.011, 0.0032, 6, 14), M.brass(P), x, y, z);
    m.rotation.set(0, Math.PI / 2, 0);
    m.rotateX(i % 2 ? 0.0 : Math.PI / 2 - ang);
    g.add(m);
  }
}

/** 11 걸쇠 잠금·풀기 장치: 판 위 Y자 틀(밀개) — 위의 두 갈래 걸쇠 줄이 틀 안에서 한 줄로 합쳐져 아래로 */
export function miniClasp(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const board = new THREE.Group();
  box(board, M.darkWood(P), 0.02, 0.36, 0.3, -0.01, 0.18, 0);
  // Y 틀(가운데 높이 0.2)
  const yS = new THREE.Shape();
  yS.moveTo(-0.025, 0.0);
  yS.lineTo(0.025, 0.0);
  yS.lineTo(0.03, 0.05);
  yS.lineTo(0.07, 0.11);
  yS.lineTo(0.045, 0.12);
  yS.lineTo(0.0, 0.065);
  yS.lineTo(-0.045, 0.12);
  yS.lineTo(-0.07, 0.11);
  yS.lineTo(-0.03, 0.05);
  yS.closePath();
  const yg = new THREE.ExtrudeGeometry(yS, { depth: 0.03, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  // 모양 x → z, y → y, 두께 → x
  yg.rotateY(Math.PI / 2);
  const ym = mesh(yg, M.steel(P), 0.0, 0.14, 0);
  board.add(ym);
  // 위 두 갈래 걸쇠 줄 + 아래 합친 줄
  claspChain(board, P, [0.27, -0.12], [0.255, -0.06], 5, 0.012);
  claspChain(board, P, [0.27, 0.12], [0.255, 0.06], 5, 0.012);
  claspChain(board, P, [0.14, -0.006], [0.02, -0.006], 6, 0.012);
  claspChain(board, P, [0.14, 0.006], [0.02, 0.006], 6, 0.02);
  // 밀개 당김 고리
  ring(board, M.steel(P), 0.018, 0.004, 0.04, 0.125, 0, 'x', 16);
  board.rotation.z = 0.25;
  board.position.set(-0.04, 0.0, 0);
  g.add(board);
  box(g, M.darkWood(P), 0.18, 0.025, 0.32, 0, 0.0125, 0);
  return { object: g };
}

/** 12·문 지퍼: 천 띠 두 줄 + 엇갈린 쇠 이빨 — 아래는 맞물리고, 미끄개 위로는 벌어진 Y 꼴, 손잡이 */
export function miniZipper(c = 0x2f9e8f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const b = new THREE.Group();
  const tape = M.fabric(P, c ? new THREE.Color(c).multiplyScalar(0.75).getHex() : 0x3c5a80);
  const tooth = M.brass(P);
  box(b, M.darkWood(P), 0.02, 0.4, 0.3, -0.03, 0.2, 0);
  const sy = 0.2; // 미끄개 높이
  const tw = 0.05;
  // 아래: 맞물린 두 띠
  for (const s of [-1, 1]) box(b, tape, 0.006, sy - 0.03, tw, -0.012, (sy - 0.03) / 2 + 0.02, s * (tw / 2 + 0.008));
  const tH = 0.016;
  for (let k = 0; k * tH < sy - 0.04; k++) {
    const s = k % 2 ? 1 : -1;
    box(b, tooth, 0.012, tH * 0.8, 0.026, -0.004, 0.03 + k * tH, s * 0.006);
  }
  // 위: 벌어진 두 띠(미끄개에서 위로 갈수록 벌어짐)
  for (const s of [-1, 1]) {
    const ang = s * 0.32;
    const arm = new THREE.Group();
    box(arm, tape, 0.006, 0.17, tw, -0.012, 0.085, s * (tw / 2));
    for (let k = 0; k < 9; k++) box(arm, tooth, 0.012, tH * 0.8, 0.022, -0.004, 0.012 + k * 0.019, s * 0.0 - s * 0.006 + (k % 2 ? 0 : s * 0.004));
    arm.position.set(0, sy + 0.02, 0);
    arm.rotation.x = -ang;
    b.add(arm);
  }
  // 미끄개 + 손잡이
  box(b, M.steel(P), 0.026, 0.05, 0.05, 0.002, sy + 0.01, 0);
  box(b, M.steel(P), 0.01, 0.07, 0.022, 0.022, sy - 0.03, 0).rotation.x = 0.0;
  ring(b, M.steel(P), 0.009, 0.003, 0.022, sy - 0.07, 0, 'x', 12);
  b.rotation.z = 0.2;
  b.position.set(0, 0, 0);
  g.add(b);
  box(g, M.darkWood(P), 0.16, 0.025, 0.32, -0.02, 0.0125, 0);
  return { object: g };
}

/** 13 주름 빨대: 유리컵 · 음료 · 꺾인 빨대(꺾인 자리 주름 고리) */
export function miniStraw(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  lathe(
    g,
    M.glass(P),
    [
      [0.0, 0.0],
      [0.065, 0.0],
      [0.07, 0.01],
      [0.08, 0.22],
      [0.077, 0.22],
      [0.067, 0.012],
      [0.0, 0.012]
    ],
    0,
    0,
    0,
    32
  );
  cylY(g, M.juice(P), 0.07, 0.064, 0.15, 0, 0.087, 0, 28);
  // 빨대: 컵 안에서 올라와 꺾여 앞으로
  const z = -0.02;
  const R = 0.04;
  const y0 = 0.29;
  const arc = (a: number): [number, number, number] => [R - R * Math.cos(a), y0 + R * Math.sin(a), z];
  const pts: [number, number, number][] = [[0, 0.03, z], [0, 0.16, z], [0, y0, z]];
  for (let k = 1; k <= 6; k++) pts.push(arc((k / 6) * (Math.PI / 2)));
  pts.push([0.15, y0 + R, z]);
  tube(g, M.white(P), pts, 0.009, 90);
  // 줄무늬(고리 몇 개)와 꺾인 자리 주름(빨대 축을 감싸는 고리)
  for (const y of [0.09, 0.16, 0.23]) ring(g, M.red(P), 0.0095, 0.0024, 0, y, z, 'y', 14);
  for (let k = 0; k < 7; k++) {
    const a = 0.08 + (k / 6) * (Math.PI / 2 - 0.16);
    const [px, py] = arc(a);
    const m = mesh(new THREE.TorusGeometry(0.0102, 0.003, 6, 14), M.white(P), px, py, z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(a), Math.cos(a), 0));
    g.add(m);
  }
  return { object: g };
}

/** 14 한글 타자기: 비스듬한 몸통 · 앞의 둥근 글쇠 세 줄 · 부챗살 활자대 · 뒤의 굴림대와 종이 */
export function miniTypewriter(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = M.ink(P);
  // 몸통(옆에서 본 사다리꼴, 앞 = +x)
  const s = new THREE.Shape();
  s.moveTo(0.16, 0);
  s.lineTo(-0.14, 0);
  s.lineTo(-0.14, 0.13);
  s.lineTo(-0.02, 0.13);
  s.lineTo(0.16, 0.05);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  geo.translate(0, 0, -0.17);
  g.add(mesh(geo, body));
  // 글쇠 세 줄
  const cols = [8, 8, 7];
  cols.forEach((n, r) => {
    const x = 0.13 - r * 0.045;
    const y = 0.065 + r * 0.02;
    for (let k = 0; k < n; k++) {
      const z = (k - (n - 1) / 2) * 0.036;
      rod(g, M.steel(P), 0.0025, [x - 0.01, y - 0.03, z], [x, y + 0.012, z], 5);
      cylY(g, M.cream(P), 0.013, 0.013, 0.008, x, y + 0.016, z, 14);
    }
  });
  // 띄움쇠(긴 막대)
  box(g, M.cream(P), 0.018, 0.008, 0.2, 0.165, 0.045, 0);
  // 부챗살 활자대
  for (let k = 0; k < 13; k++) {
    const a = -Math.PI / 2 + (k / 12) * Math.PI;
    rod(g, M.steel(P), 0.0018, [-0.03, 0.135, Math.sin(a) * 0.07], [-0.03 + Math.cos(a) * 0.0, 0.135, Math.sin(a) * 0.012], 4);
  }
  // 굴림대 + 손잡이 + 종이
  cylZ(g, M.black(P), 0.026, 0.4, -0.08, 0.17, 0, 24);
  for (const dz of [-0.215, 0.215]) cylZ(g, M.steel(P), 0.016, 0.03, -0.08, 0.17, dz, 16);
  rod(g, M.steel(P), 0.004, [-0.06, 0.2, 0.21], [0.02, 0.22, 0.22]);
  const paper = box(g, M.paper(P), 0.003, 0.17, 0.22, -0.1, 0.27, 0);
  paper.rotation.z = 0.2;
  return { object: g };
}

/** 15 찍찍이: 갈고리 띠와 보풀 띠(한쪽을 들어 올림) · 갈고리 가시가 돋은 우엉 열매 */
export function miniVelcro(c = 0xd8a060, P = new Pal()): Mini {
  const g = new THREE.Group();
  const hookM = M.fabric(P, 0x37507a);
  const loopM = M.fabric(P, 0x9aa9c4);
  box(g, M.darkWood(P), 0.22, 0.02, 0.34, 0, 0.01, 0);
  // 아래 보풀 띠(납작)
  box(g, loopM, 0.09, 0.012, 0.3, 0.02, 0.026, 0);
  for (let i = 0; i < 24; i++) ring(g, loopM, 0.006, 0.0018, 0.0 + ((i % 3) - 1) * 0.026, 0.034, -0.13 + Math.floor(i / 3) * 0.037, 'z', 8);
  // 위 갈고리 띠(절반쯤 들려 있음)
  const up = new THREE.Group();
  box(up, hookM, 0.09, 0.012, 0.18, 0, 0.006, 0.09);
  for (let i = 0; i < 15; i++) {
    const h = mesh(new THREE.ConeGeometry(0.004, 0.012, 5), hookM, ((i % 3) - 1) * 0.026, -0.006, 0.02 + Math.floor(i / 3) * 0.035);
    h.rotation.x = Math.PI;
    up.add(h);
  }
  up.position.set(0.02, 0.04, -0.01);
  up.rotation.x = -0.5;
  g.add(up);
  // 우엉 열매(가시 공)
  const bx = -0.05;
  const by = 0.1;
  const bz = -0.09;
  g.add(mesh(new THREE.IcosahedronGeometry(0.045, 1), M.burr(P), bx, by, bz));
  const dirs = new THREE.IcosahedronGeometry(1, 1).attributes.position as THREE.BufferAttribute;
  const seen = new Set<string>();
  for (let i = 0; i < dirs.count; i++) {
    const d = new THREE.Vector3(dirs.getX(i), dirs.getY(i), dirs.getZ(i)).normalize();
    const key = `${d.x.toFixed(2)},${d.y.toFixed(2)},${d.z.toFixed(2)}`;
    if (seen.has(key) || d.y < -0.6) continue;
    seen.add(key);
    const sp = mesh(new THREE.ConeGeometry(0.005, 0.035, 5), M.burr(P));
    sp.position.set(bx + d.x * 0.06, by + d.y * 0.06, bz + d.z * 0.06);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    g.add(sp);
  }
  void c;
  return { object: g };
}

/** 16 공기 방울 포장재: 비스듬히 세운 판 위 둥근 공기 방울(반구) 줄줄이 + 뒤에 만 두루마리 */
export function miniBubble(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const sheet = new THREE.Group();
  const bub = M.bubble(P);
  box(sheet, bub, 0.006, 0.28, 0.32, 0, 0.14, 0);
  const geo = new THREE.SphereGeometry(0.019, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.rotateZ(-Math.PI / 2);
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 7; c++) {
      const z = -0.135 + c * 0.045 + (r % 2 ? 0.0225 : 0);
      if (z > 0.15) continue;
      sheet.add(mesh(geo, bub, 0.003, 0.025 + r * 0.045, z));
    }
  sheet.rotation.z = 0.55;
  sheet.position.set(0.05, 0.02, 0);
  g.add(sheet);
  // 받침 막대
  box(g, M.darkWood(P), 0.06, 0.1, 0.3, -0.06, 0.05, 0);
  box(g, M.darkWood(P), 0.24, 0.02, 0.34, -0.02, 0.01, 0);
  // 두루마리
  cylZ(g, bub, 0.055, 0.3, -0.13, 0.075, 0, 24);
  cylZ(g, M.cream(P), 0.018, 0.31, -0.13, 0.075, 0, 12);
  return { object: g };
}

/** 17 손에 드는 휴대 전화 시제품: 길쭉한 몸통 · 짧은 안테나 · 작은 화면 · 단추 세 줄 다섯 칸, 받침 */
export function miniBrickPhone(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const h = 0.3;
  const body = box(g, M.cream(P), 0.05, h, 0.09, 0, 0.03 + h / 2, 0);
  body.rotation.z = 0.0;
  box(g, M.ink(P), 0.052, 0.035, 0.092, 0, 0.03 + h - 0.04, 0);
  cylY(g, M.black(P), 0.008, 0.01, 0.1, -0.005, 0.03 + h + 0.05, 0.028, 10);
  box(g, M.screen(P), 0.004, 0.03, 0.06, 0.026, 0.03 + h - 0.1, 0);
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 3; c++) box(g, r === 0 ? M.red(P) : M.ink(P), 0.006, 0.016, 0.018, 0.027, 0.03 + h - 0.15 - r * 0.026, (c - 1) * 0.024);
  // 귀 구멍 줄
  for (let k = 0; k < 3; k++) box(g, M.black(P), 0.004, 0.003, 0.04, 0.026, 0.03 + h - 0.06 + k * 0.007, 0);
  // 받침
  box(g, M.darkWood(P), 0.12, 0.03, 0.16, 0, 0.015, 0);
  return { object: g };
}

/** 18 붙였다 떼는 쪽지: 쌓인 쪽지 묶음(맨 위 한 장 모서리가 들림) · 작은 판에 붙인 쪽지 두 장(줄 무늬만, 글자 없음) */
export function miniNotes(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const s = 0.13;
  box(g, M.note(P), s, 0.05, s, 0.05, 0.025, 0.06);
  // 맨 위 한 장(모서리 들림)
  const top = new THREE.Group();
  box(top, M.note(P), s, 0.003, s, -s / 2, 0, 0);
  top.position.set(0.05 + s / 2, 0.052, 0.06);
  top.rotation.z = 0.35;
  g.add(top);
  // 판 + 쪽지 둘
  const b = new THREE.Group();
  box(b, M.wood(P), 0.02, 0.3, 0.24, -0.01, 0.15, 0);
  const pale = P.get('iNotePale', std(0xf4b9c0, 0.75));
  for (const [y, z, mat, rz] of [
    [0.2, -0.05, M.note(P), 0.06],
    [0.12, 0.055, pale, -0.08]
  ] as const) {
    const n = new THREE.Group();
    box(n, mat, 0.004, 0.1, 0.1, 0.004, 0, 0);
    for (let l = 0; l < 3; l++) box(n, M.ink(P), 0.002, 0.006, 0.07 - l * 0.012, 0.007, 0.025 - l * 0.022, -0.005);
    n.position.set(0, y, z);
    n.rotation.x = rz;
    b.add(n);
  }
  b.position.set(-0.08, 0, -0.06);
  b.rotation.z = 0.12;
  g.add(b);
  return { object: g };
}

/** 19 김치냉장고: 세워 둔 몸통 · 서랍 셋(손잡이) · 작은 조절판 · 옆의 작은 옹기 */
export function miniKimchiFridge(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const W = 0.2;
  const H = 0.36;
  const D = 0.2;
  box(g, M.white(P), D, H, W, 0, H / 2 + 0.01, 0);
  box(g, M.ink(P), D * 0.2, 0.01, W * 1.02, -D * 0.3, 0.005, 0);
  // 서랍 이음매 + 손잡이
  for (const y of [0.13, 0.25]) box(g, M.ink(P), 0.004, 0.004, W - 0.01, D / 2 + 0.001, y, 0);
  for (const y of [0.115, 0.235, 0.335]) box(g, M.steel(P), 0.012, 0.012, W * 0.55, D / 2 + 0.008, y, 0);
  // 조절판
  box(g, M.screen(P), 0.004, 0.022, 0.05, D / 2 + 0.002, H - 0.0, 0.05);
  // 옹기
  lathe(
    g,
    M.clay(P),
    [
      [0, 0],
      [0.04, 0],
      [0.058, 0.04],
      [0.06, 0.07],
      [0.045, 0.11],
      [0.032, 0.12],
      [0.036, 0.13],
      [0, 0.13]
    ],
    0.02,
    0,
    W / 2 + 0.07,
    24
  );
  return { object: g };
}

/** 20 파란빛을 내는 발광 다이오드: 크게 키운 다이오드(둥근 머리 · 테 · 길이가 다른 다리 둘) + 옆의 흰빛 발광 다이오드 전구 */
export function miniLed(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.2, 0.02, 0.34, 0, 0.01, 0);
  // 다리(긴 다리 + 짧은 다리)
  const lx = 0;
  const lz = -0.06;
  box(g, M.steel(P), 0.006, 0.16, 0.006, lx, 0.02 + 0.08, lz - 0.02);
  box(g, M.steel(P), 0.006, 0.12, 0.006, lx, 0.02 + 0.1, lz + 0.02);
  // 몸통
  const by = 0.17;
  cylY(g, M.blue(P), 0.05, 0.052, 0.012, lx, by, lz, 24);
  cylY(g, M.blue(P), 0.045, 0.045, 0.06, lx, by + 0.036, lz, 24);
  const dome = mesh(new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.blue(P), lx, by + 0.066, lz);
  g.add(dome);
  // 속의 받침 컵과 작은 칩
  cylY(g, M.steel(P), 0.012, 0.006, 0.012, lx, by + 0.03, lz - 0.008, 12);
  box(g, M.whiteGlow(P), 0.008, 0.004, 0.008, lx, by + 0.038, lz - 0.008);
  // 흰빛 전구(작은 집 전구 꼴)
  const ex = 0.0;
  const ez = 0.1;
  cylY(g, M.steel(P), 0.022, 0.022, 0.04, ex, 0.04, ez, 18);
  lathe(
    g,
    M.white(P),
    [
      [0.022, 0],
      [0.034, 0.03],
      [0.04, 0.045],
      [0, 0.045]
    ],
    ex,
    0.06,
    ez,
    24
  );
  g.add(mesh(new THREE.SphereGeometry(0.048, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), M.whiteGlow(P), ex, 0.14, ez));
  return { object: g };
}

// ───────── 문 옆 ─────────

/** 지식재산의 관 문: 비스듬한 받침에 세운 특허 도면(선 그림만) · 겹친 서류 · 붉은 둥근 인장과 리본 */
export function miniPatent(c = 0x5b6fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const drawM = P.get('iPatentDraw', () => {
    const t = canvasTex(256, 320, (q) => {
      q.fillStyle = '#f4eedf';
      q.fillRect(0, 0, 256, 320);
      q.strokeStyle = '#2b3a66';
      q.lineWidth = 3;
      q.strokeRect(14, 14, 228, 292);
      // 톱니바퀴 하나와 연필 꼴(선 그림)
      q.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = i % 2 ? 46 : 56;
        q.lineTo(100 + Math.cos(a) * r, 120 + Math.sin(a) * r);
      }
      q.stroke();
      q.beginPath();
      q.arc(100, 120, 16, 0, Math.PI * 2);
      q.stroke();
      q.beginPath();
      q.moveTo(160, 230);
      q.lineTo(215, 70);
      q.lineTo(232, 76);
      q.lineTo(177, 236);
      q.closePath();
      q.stroke();
      q.beginPath();
      q.moveTo(160, 230);
      q.lineTo(165, 260);
      q.lineTo(177, 236);
      q.stroke();
      for (let k = 0; k < 4; k++) {
        q.beginPath();
        q.moveTo(36, 230 + k * 16);
        q.lineTo(140 - k * 14, 230 + k * 16);
        q.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  });
  // 받침(이젤)
  const e = new THREE.Group();
  const sheet = mesh(new THREE.PlaneGeometry(0.24, 0.3), drawM, 0.012, 0.17, 0);
  sheet.rotation.y = Math.PI / 2;
  e.add(sheet);
  box(e, M.darkWood(P), 0.02, 0.32, 0.27, 0, 0.17, 0);
  e.rotation.z = 0.22;
  e.position.set(-0.04, 0.02, 0);
  g.add(e);
  rod(g, M.darkWood(P), 0.008, [-0.06, 0.0, -0.1], [-0.15, 0.25, 0]);
  // 겹친 서류
  for (let i = 0; i < 4; i++) {
    const s = box(g, M.paper(P), 0.16, 0.006, 0.12, 0.09, 0.023 + i * 0.008, 0.08);
    s.rotation.y = (i - 1.5) * 0.06;
  }
  // 인장 + 리본
  cylY(g, M.red(P), 0.032, 0.032, 0.012, 0.1, 0.06, 0.08, 24);
  const accent = M.fabric(P, c);
  for (const s of [-1, 1]) {
    const rb = box(g, accent, 0.07, 0.003, 0.016, 0.1 + s * 0.02, 0.058, 0.08 + s * 0.03);
    rb.rotation.y = s * 0.7;
  }
  box(g, M.darkWood(P), 0.3, 0.02, 0.34, 0.02, 0.01, 0);
  return { object: g };
}
