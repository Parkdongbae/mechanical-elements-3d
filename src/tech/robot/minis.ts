// 기계·로봇 박물관 소품(로비 「가리키는 로봇 팔」 둥근 선반의 사건마다 하나 · 문 옆 받침) — docs/tech-text/robot/lobby.md 2절·4절.
// 상표·로고·글자·사람 얼굴 없이 생김새(지레의 받침점, 톱니바퀴, 물레바퀴와 톱, 쇠공 조속기, 롤러 체인, 바퀴 탐사 로봇 …)만 살린 단순한 코드 모형.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다. 여러 재질을 한 메시에 붙이지 않는다(합칠 수 있게).
// 연표 소품은 움직이지 않는다. 문 옆 소품 넷 가운데 셋은 움직인다(tick): 맞물린 두 톱니바퀴는 이 수 비대로 서로 반대로 돌고, 캠 인형은 캠을 따라 오르내리고, 조속기는 돈다.

import * as THREE from 'three';
import type { Mini } from '../../musk/kit/minis';
import { Pal } from '../../lee/minis';

export { Pal };

/** 움직이는 조각을 알려 주는 소품(로비가 나머지를 재질별로 합치고, 움직이는 조각은 따로 합친다) */
export interface MovingMini extends Mini {
  moving?: THREE.Object3D[];
}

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
const cylX = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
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
const sphere = (g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = mesh(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z);
  g.add(m);
  return m;
};
/** 고리(축 = 주어진 방향) */
function ring(g: THREE.Object3D, mat: THREE.Material, R: number, r: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 28): THREE.Mesh {
  const m = mesh(new THREE.TorusGeometry(R, r, 8, seg), mat, x, y, z);
  if (axis === 'y') m.rotation.x = Math.PI / 2;
  else if (axis === 'x') m.rotation.y = Math.PI / 2;
  g.add(m);
  return m;
}
/** 납작한 톱니 지오메트리(가운데 기준, 판 면 = xy, 두께 t 가 z 로 가운데 맞춤). 이 가운데가 각도 0 */
function gearGeo(R: number, n: number, t: number, hole = 0.25): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const root = R - Math.min(0.06, (Math.PI * R) / n) * 0.9;
  for (let k = 0; k < n * 4; k++) {
    const a = ((k - 1.5) / (n * 4)) * Math.PI * 2;
    const rr = k % 4 === 1 || k % 4 === 2 ? R : root;
    if (k === 0) s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, R * hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -t / 2);
  return geo;
}
/** 앞(+x)을 보는 톱니(판 면 = yz) */
function gearX(g: THREE.Object3D, mat: THREE.Material, R: number, n: number, t: number, x: number, y: number, z: number, rot = 0): THREE.Mesh {
  const m = mesh(gearGeo(R, n, t), mat, x, y, z);
  m.rotation.set(rot, Math.PI / 2, 0, 'YXZ');
  g.add(m);
  return m;
}

// ───────── 재질(Pal 이름표) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  paper: (P: Pal) => P.get('iPaper', () => new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.85, side: THREE.DoubleSide })),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  bronze: (P: Pal) => P.get('rBronze', std(0x5f7a63, 0.6, 0.5)),
  copper: (P: Pal) => P.get('rCopper', std(0xc0703a, 0.35, 0.8)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  iron: (P: Pal) => P.get('sIron', std(0x3a3b3e, 0.45, 0.6)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  stone: (P: Pal) => P.get('iStone', () => new THREE.MeshStandardMaterial({ color: 0xaaa69c, roughness: 0.9, flatShading: true })),
  sand: (P: Pal) => P.get('rSand', std(0xc4703f, 0.95)),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  blue: (P: Pal) => P.get('rBlue', std(0x2f6fb8, 0.5)),
  yellow: (P: Pal) => P.get('rYellow', std(0xe8b630, 0.5)),
  orange: (P: Pal) => P.get('rOrange', std(0xe0702a, 0.45, 0.1)),
  water: (P: Pal) => P.get('rWater', () => new THREE.MeshStandardMaterial({ color: 0x5aa0d0, roughness: 0.15, transparent: true, opacity: 0.75 })),
  glow: (P: Pal) => P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })),
  dark: (P: Pal) => P.get('rDark', std(0x2a2c30, 0.5, 0.3)),
  tint: (P: Pal, c: number) => P.get(`rTint${c}`, std(c, 0.45, 0.15))
};

// ───────── 연표 소품 ─────────

/** 1 지레: 세모 받침점 + 긴 널 + 왼쪽 무거운 돌 + 오른쪽 작은 추 */
export function miniLever(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.9, 0, 0.015, 0);
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.09, 0.14, 3), M.stone(P));
  tri.position.set(0, 0.1, -0.15);
  tri.castShadow = true;
  g.add(tri);
  const beam = box(g, M.wood(P), 0.07, 0.025, 0.86, 0, 0.18, 0);
  beam.rotation.x = 0.12;
  const rock = mesh(new THREE.DodecahedronGeometry(0.08, 0), M.stone(P), 0, 0.27, -0.35);
  g.add(rock);
  box(g, M.iron(P), 0.06, 0.06, 0.06, 0, 0.16, 0.34);
  return { object: g };
}

/** 2 안티키테라: 녹슨 청동 덩어리(판) + 그 속 톱니 셋 */
export function miniAntikythera(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const slab = mesh(new THREE.DodecahedronGeometry(0.2, 0), M.bronze(P), -0.04, 0.17, 0);
  slab.scale.set(0.35, 0.85, 1.1);
  g.add(slab);
  gearX(g, M.bronze(P), 0.15, 32, 0.02, 0.05, 0.19, 0.02);
  gearX(g, M.bronze(P), 0.06, 14, 0.02, 0.07, 0.29, -0.15, 0.1);
  gearX(g, M.bronze(P), 0.05, 12, 0.02, 0.07, 0.06, 0.13, 0.2);
  return { object: g };
}

/** 3 물레바퀴 제재소: 물레바퀴(살) + 크랭크 + 연결봉 + 톱 + 돌덩이 */
export function miniSawmill(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.stone(P), 0.36, 0.04, 0.9, 0, 0.02, 0);
  // 물레바퀴(앞을 보는 판, 축 = x)
  ring(g, M.wood(P), 0.17, 0.018, 0, 0.24, -0.25, 'x', 24);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    rod(g, M.wood(P), 0.008, [0, 0.24, -0.25], [0, 0.24 + 0.17 * Math.sin(a), -0.25 + 0.17 * Math.cos(a)]);
    box(g, M.wood(P), 0.05, 0.03, 0.04, 0, 0.24 + 0.19 * Math.sin(a), -0.25 + 0.19 * Math.cos(a)).rotation.x = -a;
  }
  cylX(g, M.iron(P), 0.015, 0.16, 0.02, 0.24, -0.25);
  box(g, M.stone(P), 0.04, 0.22, 0.04, -0.06, 0.13, -0.25);
  // 크랭크 핀 → 연결봉 → 톱
  const pin: [number, number, number] = [0.09, 0.3, -0.21];
  rod(g, M.iron(P), 0.01, [0.09, 0.24, -0.25], pin);
  rod(g, M.iron(P), 0.009, pin, [0.09, 0.14, 0.1]);
  box(g, M.steel(P), 0.012, 0.05, 0.36, 0.09, 0.12, 0.2);
  // 돌덩이(켜는 중)
  box(g, M.stone(P), 0.2, 0.1, 0.22, 0.09, 0.09, 0.26);
  return { object: g };
}

/** 4 알 자자리: 펼친 책 + 캠축(축에 박힌 캠 셋) + 지레 */
export function miniJazari(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const pg = box(g, M.paper(P), 0.24, 0.012, 0.2, -0.02, 0.03, s * 0.11);
    pg.rotation.x = s * 0.12;
  }
  box(g, M.darkWood(P), 0.26, 0.02, 0.46, -0.02, 0.012, 0);
  // 캠축
  cylZ(g, M.iron(P), 0.012, 0.5, 0.12, 0.2, 0);
  for (const [k, z] of [-0.15, 0, 0.15].entries()) {
    const cam = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 20), M.brass(P), 0.12 + 0.02 * Math.cos(k * 2.1), 0.2 + 0.02 * Math.sin(k * 2.1), z);
    cam.rotation.x = Math.PI / 2;
    cam.scale.set(1.35, 1, 1);
    g.add(cam);
    rod(g, M.wood(P), 0.008, [0.12, 0.26, z], [0.12, 0.38, z]);
  }
  for (const z of [-0.24, 0.24]) box(g, M.darkWood(P), 0.05, 0.22, 0.03, 0.12, 0.11, z);
  return { object: g };
}

/** 5 자격루(짜임을 줄인 모형): 물 단지 셋(층층) → 살대 통 → 구슬 길 → 종·북 */
export function miniJagyeong(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.4, 0.03, 0.95, 0, 0.015, 0);
  // 층층 물 단지(왼쪽 높게)
  const jars: [number, number][] = [
    [-0.36, 0.32],
    [-0.2, 0.22],
    [-0.04, 0.12]
  ];
  for (const [z, y] of jars) {
    box(g, M.darkWood(P), 0.12, y - 0.03, 0.12, -0.05, (y - 0.03) / 2 + 0.03, z);
    cylY(g, M.bronze(P), 0.06, 0.05, 0.1, -0.05, y + 0.05, z, 16);
    cylY(g, M.water(P), 0.052, 0.052, 0.012, -0.05, y + 0.09, z, 16);
  }
  // 살대 통(물받이 긴 통) + 떠오르는 잣대
  cylY(g, M.bronze(P), 0.045, 0.045, 0.32, -0.05, 0.19, 0.12, 16);
  rod(g, M.wood(P), 0.008, [-0.05, 0.35, 0.12], [-0.05, 0.44, 0.12]);
  // 구슬 길(비탈) + 구슬
  rod(g, M.brass(P), 0.01, [-0.05, 0.42, 0.15], [0.05, 0.3, 0.32]);
  sphere(g, M.steel(P), 0.022, 0.0, 0.38, 0.23);
  // 인형 집(작은 정자)과 종·북
  box(g, M.red(P), 0.2, 0.26, 0.18, 0.05, 0.16, 0.36);
  box(g, M.darkWood(P), 0.24, 0.03, 0.22, 0.05, 0.305, 0.36);
  const bell = cylY(g, M.brass(P), 0.025, 0.04, 0.06, 0.17, 0.1, 0.3, 14);
  bell.castShadow = true;
  cylX(g, M.red(P), 0.04, 0.04, 0.17, 0.1, 0.42);
  return { object: g };
}

/** 6 용수철: 매단 받침 + 감은 용수철 + 추 + 눈금 자 */
export function miniSpring(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.4, 0, 0.015, 0);
  box(g, M.darkWood(P), 0.03, 0.5, 0.03, -0.1, 0.25, -0.12);
  box(g, M.darkWood(P), 0.03, 0.03, 0.2, -0.1, 0.5, -0.03);
  // 나선(점을 이어 관)
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 120; k++) {
    const a = (k / 120) * Math.PI * 2 * 9;
    pts.push(new THREE.Vector3(-0.1 + 0.035 * Math.cos(a), 0.48 - (k / 120) * 0.2, 0.05 + 0.035 * Math.sin(a)));
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.005, 5), M.steel(P)));
  box(g, M.iron(P), 0.08, 0.07, 0.08, -0.1, 0.24, 0.05);
  // 눈금 자
  box(g, M.cream(P), 0.01, 0.34, 0.04, -0.02, 0.27, 0.13);
  for (let k = 0; k < 7; k++) box(g, M.black(P), 0.012, 0.004, 0.02, -0.014, 0.12 + k * 0.05, 0.13);
  return { object: g };
}

/** 7 글 쓰는 인형: 의자에 앉은 작은 인형(얼굴 없음) + 책상 + 깃펜 + 등 뒤 캠 묶음 */
export function miniWriter(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.36, 0.03, 0.5, 0, 0.015, 0);
  // 책상
  box(g, M.wood(P), 0.18, 0.02, 0.3, 0.06, 0.16, 0);
  for (const [x, z] of [
    [0.14, -0.13],
    [0.14, 0.13],
    [-0.02, -0.13],
    [-0.02, 0.13]
  ] as const)
    box(g, M.wood(P), 0.015, 0.15, 0.015, x, 0.08, z);
  box(g, M.paper(P), 0.1, 0.004, 0.14, 0.07, 0.172, 0);
  // 인형(몸·머리·팔)
  cylY(g, M.cream(P), 0.035, 0.05, 0.14, -0.07, 0.2, 0, 14);
  sphere(g, M.cream(P), 0.04, -0.07, 0.31, 0);
  rod(g, M.cream(P), 0.012, [-0.05, 0.24, 0.03], [0.04, 0.19, 0.03]);
  rod(g, M.white(P), 0.004, [0.04, 0.18, 0.03], [0.06, 0.26, 0.05]);
  box(g, M.darkWood(P), 0.1, 0.12, 0.12, -0.08, 0.06, 0);
  // 등 뒤 캠 묶음
  cylY(g, M.iron(P), 0.008, 0.008, 0.2, -0.17, 0.12, 0, 8);
  for (let k = 0; k < 5; k++) {
    const cam = cylY(g, M.brass(P), 0.04, 0.04, 0.012, -0.17 + 0.008 * Math.cos(k), 0.05 + k * 0.035, 0.008 * Math.sin(k), 16);
    cam.scale.set(1.3, 1, 1);
    cam.rotation.y = k * 0.9;
  }
  return { object: g };
}

/** 8·12 쇠공 조속기: 세운 축 + 두 팔 + 쇠공 둘 + 미끄럼 고리 (wobble = 기울어 흔들리는 자국 고리) */
function governor(g: THREE.Object3D, P: Pal, spread: number, color: number): THREE.Group {
  const s = new THREE.Group();
  g.add(s);
  cylY(s, M.steel(P), 0.012, 0.012, 0.42, 0, 0.27, 0, 10);
  cylY(s, M.brass(P), 0.03, 0.03, 0.02, 0, 0.47, 0, 14);
  for (const d of [-1, 1]) {
    const top: [number, number, number] = [0, 0.46, 0];
    const ball: [number, number, number] = [0, 0.46 - 0.17 * Math.cos(spread), d * 0.17 * Math.sin(spread)];
    rod(s, M.steel(P), 0.006, top, ball);
    sphere(s, M.tint(P, color), 0.035, ...ball);
    rod(s, M.steel(P), 0.005, [0, ball[1] - 0.02, ball[2] * 0.55], [0, 0.26, 0]);
  }
  cylY(s, M.brass(P), 0.028, 0.028, 0.03, 0, 0.26, 0, 14);
  return s;
}
export function miniGovernorEvent(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.34, 0.06, 0.34, 0, 0.03, 0);
  governor(g, P, 0.62, 0x3a3b3e);
  // 밸브로 가는 지레
  rod(g, M.iron(P), 0.007, [0, 0.26, 0], [0.12, 0.2, 0]);
  cylZ(g, M.copper(P), 0.025, 0.1, 0.14, 0.12, 0);
  return { object: g };
}
export function miniWobble(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.34, 0.06, 0.34, 0, 0.03, 0);
  const s = governor(g, P, 0.8, 0x3f6fd0);
  s.rotation.x = 0.08;
  // 흔들림을 보이는 물결 선(종이 띠)
  box(g, M.paper(P), 0.01, 0.12, 0.3, 0.14, 0.12, 0);
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 40; k++) pts.push(new THREE.Vector3(0.147, 0.12 + 0.045 * Math.sin(k * 0.6) * Math.exp(-k / 60), -0.14 + (k / 40) * 0.28));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.004, 4), M.blue(P)));
  return { object: g };
}

/** 9 쇠구슬 베어링: 바깥 고리 + 안 고리 + 구슬 + 꿴 축 */
export function miniBearing(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.24, 0.04, 0.24, 0, 0.02, 0);
  const cy = 0.2;
  const outer = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 36, 1, true), M.steel(P), 0.02, cy, 0);
  outer.rotation.z = Math.PI / 2;
  g.add(outer);
  ring(g, M.steel(P), 0.155, 0.01, 0.045, cy, 0, 'x', 36);
  ring(g, M.steel(P), 0.155, 0.01, -0.005, cy, 0, 'x', 36);
  ring(g, M.steel(P), 0.075, 0.012, 0.02, cy, 0, 'x', 28);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    sphere(g, M.steel(P), 0.034, 0.02, cy + 0.115 * Math.sin(a), 0.115 * Math.cos(a));
  }
  // 축은 고리 앞뒤로 튀어나오게(끝면이 고리 앞면과 겹치지 않게)
  cylX(g, M.iron(P), 0.05, 0.2, 0.02, cy, 0, 20);
  box(g, M.darkWood(P), 0.08, cy - 0.02, 0.06, -0.06, (cy - 0.02) / 2 + 0.03, 0);
  return { object: g };
}

/** 10 구멍 카드 직조 장치: 틀 + 줄줄이 이은 카드(구멍 무늬) + 짜인 천 */
export function miniLoom(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const z of [-0.2, 0.2]) {
    box(g, M.wood(P), 0.04, 0.48, 0.04, -0.08, 0.24, z);
    box(g, M.wood(P), 0.04, 0.48, 0.04, 0.12, 0.24, z);
  }
  box(g, M.wood(P), 0.24, 0.04, 0.44, 0.02, 0.48, 0);
  // 위의 카드 사슬(비스듬히 걸린 판들)
  for (let k = 0; k < 7; k++) {
    const c = box(g, M.cream(P), 0.008, 0.05, 0.3, -0.12 - k * 0.012, 0.44 - k * 0.05, 0);
    c.rotation.z = 0.25;
    for (let j = 0; j < 5; j++) if ((k + j * 2) % 3) box(g, M.black(P), 0.01, 0.014, 0.022, -0.115 - k * 0.012, 0.44 - k * 0.05, -0.1 + j * 0.05);
  }
  // 날실 + 짜인 천(띠 무늬)
  for (let k = 0; k < 9; k++) rod(g, M.white(P), 0.002, [0.02, 0.4, -0.16 + k * 0.04], [0.06, 0.12, -0.16 + k * 0.04], 4);
  for (let k = 0; k < 4; k++) box(g, k % 2 ? M.red(P) : M.blue(P), 0.006, 0.025, 0.34, 0.065, 0.1 - k * 0.025, 0);
  return { object: g };
}

/** 11 전기로 도는 실험: 수은 접시(은빛) + 가운데 세운 자석 + 매단 도선 + 전지 */
export function miniMotor(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.4, 0.03, 0.4, 0, 0.015, 0);
  cylY(g, M.cream(P), 0.12, 0.1, 0.06, 0, 0.06, -0.06, 24);
  cylY(g, M.steel(P), 0.105, 0.105, 0.01, 0, 0.09, -0.06, 24);
  // 자석(붉은 반 + 푸른 반)
  box(g, M.red(P), 0.04, 0.08, 0.04, 0, 0.13, -0.06);
  box(g, M.blue(P), 0.04, 0.08, 0.04, 0, 0.21, -0.06);
  // 받침 기둥 + 매단 도선(비스듬히)
  box(g, M.darkWood(P), 0.03, 0.42, 0.03, -0.12, 0.21, -0.06);
  box(g, M.darkWood(P), 0.03, 0.03, 0.16, -0.12, 0.42, 0.0);
  rod(g, M.copper(P), 0.004, [-0.12, 0.41, -0.06], [0.06, 0.1, -0.02]);
  // 전지(통 둘) + 전선
  for (const z of [0.1, 0.16]) cylY(g, M.copper(P), 0.025, 0.025, 0.1, 0.05, 0.08, z, 14);
  rod(g, M.copper(P), 0.003, [0.05, 0.13, 0.1], [-0.12, 0.38, -0.02]);
  return { object: g };
}

/** 13 롤러 체인: 큰·작은 스프로킷 + 두 바퀴를 감은 체인 고리(납작 링크) */
export function miniChain(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.12, 0.04, 0.8, -0.05, 0.02, 0);
  const A = { y: 0.24, z: -0.2, r: 0.14, n: 28 };
  const B = { y: 0.2, z: 0.24, r: 0.07, n: 14 };
  for (const s of [A, B]) {
    gearX(g, M.steel(P), s.r, s.n, 0.02, 0, s.y, s.z);
    // 축은 바퀴보다 길게(끝면 겹침 없음)
    cylX(g, M.iron(P), 0.018, 0.09, -0.02, s.y, s.z, 12);
    box(g, M.iron(P), 0.03, s.y - 0.04, 0.03, -0.06, (s.y - 0.04) / 2 + 0.04, s.z);
  }
  // 체인: 두 원의 바깥 접선을 따라 점을 놓고 작은 링크를 늘어놓는다
  const path = new THREE.Path();
  const ang = Math.atan2(B.y - A.y, B.z - A.z);
  const d = Math.hypot(B.y - A.y, B.z - A.z);
  const phi = Math.acos((A.r - B.r) / d);
  path.absarc(A.z, A.y, A.r + 0.01, ang + phi, ang - phi + Math.PI * 2, false);
  path.absarc(B.z, B.y, B.r + 0.01, ang - phi, ang + phi, false);
  path.closePath();
  const pts = path.getSpacedPoints(70);
  for (let k = 0; k < pts.length - 1; k++) {
    const p = pts[k]!;
    const q = pts[k + 1]!;
    const l = box(g, k % 2 ? M.dark(P) : M.steel(P), 0.03, 0.012, 0.022, 0.0, p.y, p.x);
    l.rotation.x = -Math.atan2(q.y - p.y, q.x - p.x);
  }
  return { object: g };
}

/** 14 「로봇」이라는 말: 작은 무대(막 둘) + 펼친 대본 */
export function miniStage(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.06, 0.7, 0, 0.03, 0);
  box(g, M.darkWood(P), 0.04, 0.42, 0.7, -0.13, 0.27, 0);
  for (const s of [-1, 1]) {
    const c = box(g, M.red(P), 0.03, 0.38, 0.15, -0.09, 0.25, s * 0.27);
    c.rotation.x = s * 0.06;
  }
  box(g, M.red(P), 0.04, 0.06, 0.7, -0.09, 0.45, 0);
  // 무대 위 네모 몸 인형(얼굴 없음)
  box(g, M.steel(P), 0.06, 0.1, 0.08, -0.04, 0.12, 0);
  box(g, M.steel(P), 0.05, 0.05, 0.05, -0.04, 0.2, 0);
  // 대본(펼친 책)
  for (const s of [-1, 1]) {
    const p = box(g, M.paper(P), 0.1, 0.008, 0.08, 0.08, 0.075, s * 0.045);
    p.rotation.x = s * 0.15;
  }
  return { object: g };
}

/** 15 운반 차량: 납작 짐차 + 바닥의 길 띠 + 끄는 짐수레 */
export function miniAgv(c = 0xe0702a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.dark(P), 0.12, 0.006, 0.8, 0, 0.003, 0);
  box(g, M.yellow(P), 0.03, 0.008, 0.8, 0, 0.007, 0);
  box(g, M.tint(P, c), 0.18, 0.08, 0.26, 0, 0.07, -0.18);
  box(g, M.dark(P), 0.12, 0.02, 0.16, 0, 0.12, -0.18);
  for (const [dz, dx] of [
    [-0.28, -0.08],
    [-0.28, 0.08],
    [-0.08, -0.08],
    [-0.08, 0.08]
  ] as const)
    cylX(g, M.black(P), 0.03, 0.02, dx, 0.03, dz, 12);
  // 짐수레
  rod(g, M.iron(P), 0.006, [0, 0.06, -0.05], [0, 0.06, 0.06]);
  box(g, M.wood(P), 0.2, 0.03, 0.26, 0, 0.07, 0.2);
  box(g, M.cream(P), 0.14, 0.1, 0.16, 0, 0.14, 0.2);
  for (const dz of [0.1, 0.3]) for (const dx of [-0.09, 0.09]) cylX(g, M.black(P), 0.025, 0.02, dx, 0.025, dz, 12);
  return { object: g };
}

/** 로봇 팔 작은 꼴(받침·허리·두 팔·손끝 집게). pose = [허리, 어깨, 팔꿈치] */
function smallArm(g: THREE.Object3D, P: Pal, color: number, pose: [number, number, number], s = 1): THREE.Group {
  const root = new THREE.Group();
  root.scale.setScalar(s);
  g.add(root);
  cylY(root, M.dark(P), 0.1, 0.12, 0.06, 0, 0.03, 0, 20);
  const waist = new THREE.Group();
  waist.position.y = 0.06;
  waist.rotation.y = pose[0];
  root.add(waist);
  cylY(waist, M.tint(P, color), 0.075, 0.085, 0.1, 0, 0.05, 0, 18);
  const sh = new THREE.Group();
  sh.position.y = 0.13;
  sh.rotation.z = pose[1];
  waist.add(sh);
  cylZ(sh, M.dark(P), 0.045, 0.13, 0, 0, 0, 16);
  box(sh, M.tint(P, color), 0.05, 0.24, 0.07, 0, 0.12, 0);
  const el = new THREE.Group();
  el.position.y = 0.24;
  el.rotation.z = pose[2];
  sh.add(el);
  cylZ(el, M.dark(P), 0.035, 0.11, 0, 0, 0, 14);
  box(el, M.tint(P, color), 0.04, 0.2, 0.05, 0, 0.1, 0);
  cylY(el, M.dark(P), 0.025, 0.025, 0.04, 0, 0.215, 0, 12);
  for (const d of [-1, 1]) box(el, M.steel(P), 0.012, 0.05, 0.012, 0, 0.25, d * 0.015);
  return root;
}

/** 16 공장의 로봇 팔: 받침 위 팔 + 틀(네모 상자)과 꺼낸 부품 */
export function miniArm(c = 0xe0702a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.4, 0.03, 0.8, 0, 0.015, 0);
  smallArm(g, P, c, [0.2, -0.75, -1.1], 0.95).position.set(0, 0.03, -0.1);
  box(g, M.dark(P), 0.22, 0.16, 0.22, 0, 0.11, 0.26);
  box(g, M.glow(P), 0.1, 0.02, 0.1, 0, 0.2, 0.26);
  return { object: g };
}

/** 17 점용접 로봇: 팔 + 끝의 집게 + 차체 문짝 판 + 불꽃 점 */
export function miniWeld(c = 0xe0702a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.4, 0.03, 0.8, 0, 0.015, 0);
  smallArm(g, P, c, [-0.25, -0.6, -1.3], 0.95).position.set(0, 0.03, -0.18);
  const panel = box(g, M.steel(P), 0.03, 0.22, 0.32, 0.0, 0.17, 0.2);
  panel.rotation.x = 0.06;
  box(g, M.iron(P), 0.06, 0.06, 0.06, 0.0, 0.045, 0.2);
  for (const [y, z] of [
    [0.22, 0.12],
    [0.15, 0.16],
    [0.24, 0.26]
  ] as const)
    sphere(g, M.glow(P), 0.012, 0.022, y, z);
  return { object: g };
}

/** 18 바퀴 탐사 로봇: 판 몸 + 태양 전지판 + 바퀴 여섯 + 작은 기둥 눈(얼굴 없음) + 붉은 땅 */
export function miniRover(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ground = mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 9), M.sand(P), 0, 0.02, 0);
  g.add(ground);
  const rock = mesh(new THREE.DodecahedronGeometry(0.05, 0), M.stone(P), 0.12, 0.06, 0.2);
  g.add(rock);
  box(g, M.cream(P), 0.2, 0.06, 0.28, 0, 0.13, 0);
  box(g, M.blue(P), 0.22, 0.012, 0.3, 0, 0.167, 0);
  for (const z of [-0.12, 0, 0.12])
    for (const x of [-0.12, 0.12]) {
      cylX(g, M.dark(P), 0.035, 0.035, x, 0.075, z, 14);
      rod(g, M.steel(P), 0.005, [x * 0.8, 0.1, z], [x * 0.8, 0.13, z * 0.8]);
    }
  rod(g, M.steel(P), 0.006, [0.06, 0.17, 0.08], [0.06, 0.26, 0.08]);
  box(g, M.dark(P), 0.03, 0.03, 0.05, 0.06, 0.27, 0.08);
  return { object: g };
}

/** 19 두 발로 걷는 사람 꼴 로봇(얼굴 없는 둥근 머리, 상표 없음): 한 발을 내디딘 자세 */
function biped(g: THREE.Object3D, P: Pal, armUp: number): void {
  const step = 0.18;
  for (const s of [-1, 1]) {
    const hip: [number, number, number] = [0, 0.27, s * 0.045];
    const knee: [number, number, number] = [s * step * 0.4, 0.14, s * 0.05];
    const foot: [number, number, number] = [s * step * 0.55, 0.03, s * 0.05];
    rod(g, M.steel(P), 0.018, hip, knee, 10);
    rod(g, M.steel(P), 0.016, knee, foot, 10);
    sphere(g, M.dark(P), 0.02, ...knee);
    box(g, M.dark(P), 0.08, 0.02, 0.045, foot[0] + 0.015, 0.012, foot[2]);
  }
  box(g, M.white(P), 0.08, 0.06, 0.13, 0, 0.29, 0);
  box(g, M.white(P), 0.09, 0.14, 0.15, 0, 0.39, 0);
  box(g, M.dark(P), 0.04, 0.05, 0.08, 0.04, 0.41, 0);
  sphere(g, M.white(P), 0.045, 0, 0.52, 0);
  box(g, M.dark(P), 0.03, 0.025, 0.06, 0.035, 0.525, 0);
  for (const s of [-1, 1]) {
    const sh: [number, number, number] = [0, 0.44, s * 0.09];
    const el: [number, number, number] = [0.04, 0.36 + (s > 0 ? armUp : 0), s * 0.11];
    rod(g, M.steel(P), 0.013, sh, el, 8);
    rod(g, M.steel(P), 0.012, el, [0.09, 0.32 + (s > 0 ? armUp * 1.6 : 0), s * 0.11], 8);
  }
}
export function miniBiped(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.36, 0.02, 0.36, 0, 0.01, 0);
  const b = new THREE.Group();
  b.position.y = 0.02;
  biped(b, P, 0);
  g.add(b);
  return { object: g };
}

/** 20 재난 대응: 두 발 로봇이 벽의 밸브 바퀴를 돌리는 모습 + 계단 */
export function miniValve(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.dark(P), 0.4, 0.02, 0.8, 0, 0.01, 0);
  const b = new THREE.Group();
  b.position.set(-0.05, 0.02, -0.12);
  biped(b, P, 0.08);
  g.add(b);
  // 벽과 밸브 바퀴(축이 바퀴 앞으로 나오게)
  box(g, M.cream(P), 0.04, 0.5, 0.26, 0.15, 0.25, -0.12);
  ring(g, M.red(P), 0.06, 0.009, 0.11, 0.42, -0.12, 'x', 24);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    rod(g, M.red(P), 0.006, [0.11, 0.42, -0.12], [0.11, 0.42 + 0.06 * Math.sin(a), -0.12 + 0.06 * Math.cos(a)]);
  }
  cylX(g, M.steel(P), 0.012, 0.08, 0.1, 0.42, -0.12, 10);
  // 계단
  for (let k = 0; k < 3; k++) box(g, M.stone(P), 0.3, 0.05 * (k + 1), 0.1, 0, 0.025 * (k + 1) + 0.02, 0.12 + k * 0.1);
  return { object: g };
}

// ───────── 문 옆 소품(움직임) ─────────

/** 1관: 맞물린 두 톱니바퀴(이 24 : 12) — 작은 바퀴가 2배 빠르게, 서로 반대로 돈다. 축 끝은 바퀴 앞으로 튀어나온다 */
export function miniGearPair(c = 0xb8862e, P = new Pal()): MovingMini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.24, 0.04, 0.9, 0, 0.02, 0);
  box(g, M.darkWood(P), 0.03, 0.62, 0.9, -0.09, 0.33, 0);
  const T = 0.04;
  const Rb = 0.24;
  const Rs = 0.12;
  const big = new THREE.Group();
  big.position.set(0, 0.36, -0.16);
  const small = new THREE.Group();
  // 축 사이 = 두 피치원(이끝·이뿌리 가운데) 반지름의 합 0.2445 + 0.1235
  small.position.set(0, 0.36, -0.16 + 0.368);
  g.add(big, small);
  const bm = mesh(gearGeo(Rb + 0.02, 24, T, 0.12), M.tint(P, c));
  bm.rotation.y = Math.PI / 2;
  big.add(bm);
  const sm = mesh(gearGeo(Rs + 0.02, 12, T, 0.2), M.steel(P));
  sm.rotation.y = Math.PI / 2;
  small.add(sm);
  // 바퀴살 무늬(큰 바퀴 구멍 네 개 대신 짙은 원판)
  const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, T + 0.012, 18), M.dark(P));
  hub.rotation.z = Math.PI / 2;
  big.add(hub);
  // 축(바퀴 앞면보다 3 cm 앞으로)
  for (const p of [big.position, small.position]) cylX(g, M.iron(P), 0.02, 0.14, -0.02 + 0.03, p.y, p.z, 12);
  // 작은 바퀴의 이를 큰 바퀴 골에 맞춤(반 칸)
  const kS = -24 / 12;
  const base = Math.PI / 12;
  return {
    object: g,
    moving: [big, small],
    tick(t: number) {
      const a = t * 0.35;
      big.rotation.x = a;
      small.rotation.x = kS * a + base;
    }
  };
}

/** 2관: 손잡이 상자 위 인형 — 달걀 캠이 돌며 인형이 오르내린다(얼굴 없음) */
export function miniCamDoll(c = 0x1f9a8a, P = new Pal()): MovingMini {
  const g = new THREE.Group();
  // 상자(앞 = +x 는 비우고 옆판·뒤판만)
  box(g, M.wood(P), 0.4, 0.02, 0.5, 0, 0.01, 0);
  box(g, M.wood(P), 0.4, 0.3, 0.02, 0, 0.16, -0.24);
  box(g, M.wood(P), 0.4, 0.3, 0.02, 0, 0.16, 0.24);
  box(g, M.wood(P), 0.02, 0.3, 0.46, -0.19, 0.16, 0);
  box(g, M.wood(P), 0.4, 0.02, 0.5, 0, 0.32, 0);
  // 축(상자 옆판 밖으로 나와 손잡이)
  cylZ(g, M.iron(P), 0.012, 0.62, 0, 0.12, 0.04, 10);
  const crank = new THREE.Group();
  crank.position.set(0, 0.12, 0.34);
  g.add(crank);
  box(crank, M.tint(P, c), 0.02, 0.12, 0.02, 0, 0.05, 0);
  cylZ(crank, M.red(P), 0.016, 0.06, 0, 0.1, 0.03, 10);
  const cam = new THREE.Group();
  cam.position.set(0, 0.12, 0);
  g.add(cam);
  const cm = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 24), M.tint(P, c));
  cm.rotation.x = Math.PI / 2;
  cm.scale.set(1.35, 1, 1);
  cm.position.x = 0.025;
  cam.add(cm);
  // 인형(막대 + 둥근 머리 + 팔)
  const doll = new THREE.Group();
  g.add(doll);
  cylY(doll, M.steel(P), 0.008, 0.008, 0.26, 0, 0.29, 0, 8);
  cylY(doll, M.cream(P), 0.04, 0.05, 0.1, 0, 0.46, 0, 14);
  sphere(doll, M.cream(P), 0.04, 0, 0.55, 0);
  for (const s of [-1, 1]) rod(doll, M.cream(P), 0.01, [0, 0.49, s * 0.04], [0.03, 0.43, s * 0.08]);
  cylY(doll, M.steel(P), 0.022, 0.022, 0.012, 0, 0.165, 0, 12);
  return {
    object: g,
    moving: [cam, crank, doll],
    tick(t: number) {
      const a = t * 1.4;
      cam.rotation.z = -a;
      crank.rotation.z = -a;
      // 달걀 캠 맨 위 높이(긴 반지름 0.081 + 0.025 치우침)를 따른다
      const top = 0.06 + 0.04 * Math.max(0, Math.cos(a)) ** 2;
      doll.position.y = top - 0.045;
    }
  };
}

/** 3관: 쇠공 조속기(받침 위에서 천천히 돈다) */
export function miniGovernor(c = 0x3f6fd0, P = new Pal()): MovingMini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.34, 0.06, 0.34, 0, 0.03, 0);
  const s = governor(g, P, 0.7, c);
  return {
    object: g,
    moving: [s],
    tick(t: number) {
      s.rotation.y = t * 1.2;
    }
  };
}

/** 4관: 받침 위 작은 로봇 팔(허리가 천천히 좌우로) */
export function miniArmDoor(c = 0xe0702a, P = new Pal()): MovingMini {
  const g = new THREE.Group();
  box(g, M.iron(P), 0.4, 0.03, 0.4, 0, 0.015, 0);
  const a = smallArm(g, P, c, [0, -0.5, -1.0], 1.3);
  a.position.y = 0.03;
  const waist = a.children[1] as THREE.Group;
  return {
    object: g,
    moving: [waist],
    tick(t: number) {
      waist.rotation.y = 0.6 * Math.sin(t * 0.5);
    }
  };
}
