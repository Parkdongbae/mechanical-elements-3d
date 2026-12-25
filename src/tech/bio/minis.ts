// 생명기술 박물관 소품(로비 「이중 나선 기둥」 둘레 띠 선반의 사건마다 하나 · 문 옆 받침) — docs/tech-text/bio/lobby.md 2절·4절.
// 상표·로고·글자·사람 얼굴 없이 생김새(옹기, 현미경, 완두 꼬투리, 둥근 접시의 무리, 손뼈 도식, 색 주머니, 이중 나선 …)만 살린 단순한 코드 모형.
// 판정 11: 수술·상처·피·주삿바늘·환자 없음, 세균·바이러스는 무섭지 않은 둥근 꼴. 혈액형은 색 주머니(판정 10).
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다(다른 기술 박물관 소품과 같은 이름은 같은 재질 — 함께 합쳐진다).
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
/** 눕힌 원기둥(축 = z) */
const cylZ = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return m;
};
const ball = (g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, seg = 14): THREE.Mesh => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), mat, x, y, z);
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
/** 점들을 잇는 굽은 관 */
function tube(g: THREE.Object3D, mat: THREE.Material, pts: [number, number, number][], r: number, seg = 32): THREE.Mesh {
  const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6), mat);
  g.add(m);
  return m;
}

// ───────── 재질(Pal 이름표 — 다른 기술 박물관 소품과 같은 이름은 같은 색) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const M = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  paper: (P: Pal) => P.get('iPaper', () => new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.85, side: THREE.DoubleSide })),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  green: (P: Pal) => P.get('iGreen', std(0x5d7a3a, 0.7)),
  leaf: (P: Pal) => P.get('bLeaf', std(0x6fae4a, 0.7)),
  pale: (P: Pal) => P.get('bPaleLeaf', std(0xdcecc0, 0.75)),
  straw: (P: Pal) => P.get('sStraw', std(0xd8b25a, 0.9)),
  onggi: (P: Pal) => P.get('bOnggi', std(0x5a3a26, 0.55, 0.05)),
  clay: (P: Pal) => P.get('sClay', std(0xa8663a, 0.85)),
  ink: (P: Pal) => P.get('iInk', std(0x2a2d33, 0.6)),
  wool: (P: Pal) => P.get('bWool', () => new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.95, flatShading: true })),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  liquid: (P: Pal) => P.get('sLiquid', () => new THREE.MeshStandardMaterial({ color: 0x9fd0e8, roughness: 0.1, transparent: true, opacity: 0.8 })),
  agar: (P: Pal) => P.get('bAgar', () => new THREE.MeshStandardMaterial({ color: 0xf0e2a8, roughness: 0.3, transparent: true, opacity: 0.85 })),
  glow: (P: Pal) => P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })),
  bone: (P: Pal) => P.get('bBone', () => new THREE.MeshStandardMaterial({ color: 0xf4f6ff, emissive: 0xcfe0ff, emissiveIntensity: 0.6, roughness: 0.4 })),
  film: (P: Pal) => P.get('bFilm', std(0x1f2c44, 0.35, 0.1)),
  tint: (P: Pal, c: number) => P.get(`sTint${c}`, std(c, 0.5, 0.1))
};

/** 염기 네 가지 색(이중 나선·유전체 소품 — 글자 없이 색만) */
export const BASE_COLORS = [0xe0604a, 0x4a8fd8, 0xe8b83a, 0x5aa84a];

// ───────── 연표 소품 ─────────

/** T-01 농사: 이삭이 달린 볏단 셋 · 씨앗을 담은 둥근 그릇 */
export function miniFarm(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const [z, s] of [
    [-0.16, 1],
    [-0.04, 0.85],
    [0.08, 0.95]
  ] as const) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const dx = 0.018 * Math.cos(a);
      const dz = 0.018 * Math.sin(a);
      rod(g, M.straw(P), 0.005, [dx, 0, z + dz], [dx * 2.4, 0.3 * s, z + dz * 2.4], 5);
      const ear = mesh(new THREE.SphereGeometry(0.018, 8, 6), M.straw(P), dx * 2.6, 0.32 * s, z + dz * 2.6);
      ear.scale.set(0.8, 2.2, 0.8);
      g.add(ear);
    }
    ring(g, M.darkWood(P), 0.022, 0.006, 0, 0.12 * s, z, 'y', 12);
  }
  lathe(
    g,
    M.wood(P),
    [
      [0.001, 0],
      [0.06, 0.004],
      [0.085, 0.04],
      [0.08, 0.045],
      [0.055, 0.012]
    ],
    0.02,
    0,
    0.22
  );
  for (let k = 0; k < 9; k++) ball(g, M.straw(P), 0.011, 0.02 + 0.04 * Math.cos(k * 2.3) * (k % 3) * 0.5, 0.035, 0.22 + 0.04 * Math.sin(k * 2.3) * (k % 3) * 0.5, 6);
  return { object: g };
}

/** T-02 김치와 장: 배가 부른 옹기 둘(뚜껑) · 배추 한 포기 */
export function miniOnggi(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const [z, s] of [
    [-0.1, 1],
    [0.12, 0.72]
  ] as const) {
    lathe(
      g,
      M.onggi(P),
      [
        [0.001, 0],
        [0.07 * s, 0],
        [0.11 * s, 0.08 * s],
        [0.125 * s, 0.15 * s],
        [0.1 * s, 0.24 * s],
        [0.07 * s, 0.27 * s],
        [0.075 * s, 0.29 * s],
        [0.001, 0.29 * s]
      ],
      0,
      0,
      z
    );
    lathe(
      g,
      M.onggi(P),
      [
        [0.001, 0.035 * s],
        [0.085 * s, 0.01 * s],
        [0.085 * s, 0],
        [0.001, 0]
      ],
      0,
      0.29 * s,
      z
    );
    ball(g, M.onggi(P), 0.014 * s, 0, 0.33 * s, z, 8);
  }
  // 배추(겹친 잎)
  const leaves = [M.pale(P), M.leaf(P)];
  for (let k = 0; k < 6; k++) {
    const l = mesh(new THREE.SphereGeometry(0.05, 10, 8), leaves[k % 2]!, 0.11 + 0.01 * Math.cos(k), 0.07, 0.02 + 0.015 * Math.sin(k * 1.7));
    l.scale.set(0.55, 1.5, 0.75);
    l.rotation.set(0.25 * Math.sin(k * 1.3), k, 0.3 * Math.cos(k * 1.1));
    g.add(l);
  }
  return { object: g };
}

/** T-03 『동의보감』: 실로 꿰맨 옛 책 묶음(겹쳐 쌓은 셋 · 펼친 하나) */
export function miniBook(c = 0xc8463a, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Group();
    box(b, M.tint(P, 0xb08a52), 0.2, 0.04, 0.28, 0, 0.02, 0);
    box(b, M.paper(P), 0.19, 0.03, 0.27, 0.004, 0.02, 0);
    for (const dz of [-0.09, -0.03, 0.03, 0.09]) box(b, M.ink(P), 0.006, 0.042, 0.006, -0.094, 0.02, dz);
    b.position.set(0, k * 0.041, 0);
    b.rotation.y = (k - 1) * 0.08;
    g.add(b);
  }
  box(g, M.tint(P, c), 0.04, 0.004, 0.15, 0.04, 0.124, 0);
  // 펼친 책(옆)
  for (const s of [-1, 1]) {
    const p = box(g, M.paper(P), 0.14, 0.006, 0.12, 0.03, 0.01, 0.22 + s * 0.062);
    p.rotation.x = s * 0.12;
  }
  return { object: g };
}

/** T-04 현미경(옛 경통 현미경): 받침 · 굽은 팔 · 비스듬한 경통 · 재물대 · 거울 — 문 옆 소품(작은 생명 관)도 이것 */
export function miniScope(c = 0x2a9a86, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.black(P), 0.1, 0.12, 0.03, 0, 0.015, 0, 24);
  rod(g, M.brass(P), 0.014, [-0.05, 0.03, 0], [-0.06, 0.2, 0]);
  // 팔(굽은 관)
  tube(
    g,
    M.tint(P, c),
    [
      [-0.06, 0.2, 0],
      [-0.07, 0.28, 0],
      [-0.04, 0.34, 0],
      [0.0, 0.36, 0]
    ],
    0.018,
    16
  );
  // 경통(비스듬히)
  const tubeG = new THREE.Group();
  cylY(tubeG, M.brass(P), 0.028, 0.028, 0.2, 0, 0, 0, 18);
  cylY(tubeG, M.black(P), 0.022, 0.016, 0.05, 0, -0.12, 0, 14);
  cylY(tubeG, M.black(P), 0.032, 0.032, 0.02, 0, 0.11, 0, 18);
  tubeG.position.set(0.04, 0.33, 0);
  tubeG.rotation.z = 0.35;
  g.add(tubeG);
  // 재물대 · 받침 유리 · 거울
  box(g, M.black(P), 0.12, 0.012, 0.1, 0.06, 0.16, 0);
  box(g, M.glass(P), 0.08, 0.003, 0.03, 0.06, 0.168, 0);
  const mirror = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 18), M.steel(P), 0.06, 0.08, 0);
  mirror.rotation.z = 0.6;
  g.add(mirror);
  return { object: g };
}

/** T-05 손 현미경: 작은 놋쇠 판(가운데 렌즈) · 나사 · 옆에 물방울 속 둥근 작은 생물(크게 그림) */
export function miniHandScope(c = 0x2a9a86, P = new Pal()): Mini {
  const g = new THREE.Group();
  const plate = new THREE.Group();
  box(plate, M.brass(P), 0.012, 0.22, 0.09, 0, 0, 0);
  ball(plate, M.glass(P), 0.012, 0.008, 0.06, 0, 10);
  rod(plate, M.steel(P), 0.006, [0.006, -0.11, 0], [0.006, -0.18, 0]);
  rod(plate, M.steel(P), 0.004, [0.03, 0.06, 0], [0.03, -0.06, 0]);
  plate.position.set(0, 0.19, -0.1);
  plate.rotation.z = -0.15;
  g.add(plate);
  cylY(g, M.darkWood(P), 0.04, 0.05, 0.02, 0, 0.01, -0.1, 16);
  // 물방울(투명) 속 둥근 생물 셋
  const drop = mesh(new THREE.SphereGeometry(0.09, 20, 14), M.glass(P), 0.02, 0.07, 0.12);
  drop.scale.y = 0.7;
  g.add(drop);
  for (const [x, y, z] of [
    [0.0, 0.06, 0.1],
    [0.05, 0.08, 0.15],
    [0.03, 0.05, 0.07]
  ] as const) {
    const b = mesh(new THREE.SphereGeometry(0.018, 10, 8), M.tint(P, c), x, y, z);
    b.scale.set(1.6, 0.9, 0.9);
    g.add(b);
  }
  return { object: g };
}

/** T-06 우두: 순한 소 한 마리(얼룩 · 뿔은 짧게) — 장난감 같은 꼴 */
export function miniCow(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.white(P), 0.14, 0.11, 0.26, 0, 0.15, 0);
  box(g, M.white(P), 0.1, 0.09, 0.1, 0, 0.19, 0.17);
  box(g, M.tint(P, 0xf0b6a8), 0.08, 0.04, 0.03, 0, 0.165, 0.225);
  for (const [x, y, z] of [
    [0.071, 0.17, -0.05],
    [-0.071, 0.14, 0.04],
    [0.071, 0.13, 0.07]
  ] as const)
    box(g, M.black(P), 0.002, 0.05, 0.06, x, y, z);
  for (const s of [-1, 1]) {
    rod(g, M.cream(P), 0.008, [s * 0.035, 0.235, 0.17], [s * 0.06, 0.26, 0.16]);
    box(g, M.white(P), 0.04, 0.015, 0.02, s * 0.065, 0.215, 0.15);
    ball(g, M.black(P), 0.009, s * 0.051, 0.2, 0.2, 8);
  }
  for (const x of [-0.05, 0.05]) for (const z of [-0.09, 0.09]) box(g, M.white(P), 0.03, 0.1, 0.03, x, 0.05, z);
  rod(g, M.white(P), 0.006, [0, 0.17, -0.13], [0, 0.08, -0.16]);
  box(g, M.green(P), 0.24, 0.006, 0.36, 0, 0.003, 0);
  return { object: g };
}

/** T-07 파스퇴르: 목이 백조처럼 굽은 둥근 플라스크(속에 국물) · 받침 고리 */
export function miniFlask(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  ring(g, M.steel(P), 0.07, 0.008, 0, 0.012, 0, 'y', 20);
  for (const a of [0, 2.1, 4.2]) rod(g, M.steel(P), 0.005, [0.07 * Math.cos(a), 0.012, 0.07 * Math.sin(a)], [0.09 * Math.cos(a), -0.0, 0.09 * Math.sin(a)]);
  ball(g, M.glass(P), 0.1, 0, 0.1, 0, 22);
  const soup = mesh(new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), M.agar(P), 0, 0.1, 0);
  g.add(soup);
  tube(
    g,
    M.glass(P),
    [
      [0, 0.19, 0],
      [0, 0.28, 0],
      [0, 0.34, 0.05],
      [0, 0.28, 0.11],
      [0, 0.24, 0.15],
      [0, 0.3, 0.2]
    ],
    0.014,
    40
  );
  return { object: g };
}

/** T-08·문(기르고 발효) 완두: 덩굴 줄기와 잎 · 벌어진 꼬투리 속 둥근 완두(노랑과 초록) */
export function miniPea(c = 0xc08a2e, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.clay(P), 0.075, 0.06, 0.08, 0, 0.04, -0.12, 18);
  tube(
    g,
    M.leaf(P),
    [
      [0, 0.08, -0.12],
      [0.01, 0.18, -0.1],
      [-0.01, 0.28, -0.13],
      [0.01, 0.36, -0.1]
    ],
    0.007,
    20
  );
  for (const [y, s] of [
    [0.16, 1],
    [0.24, -1],
    [0.32, 1]
  ] as const) {
    const lf = mesh(new THREE.SphereGeometry(0.035, 10, 8), M.leaf(P), 0.0, y, -0.12 + s * 0.04);
    lf.scale.set(0.3, 0.8, 1.2);
    g.add(lf);
  }
  // 꼬투리(벌어진 두 쪽 + 완두 다섯)
  const pod = new THREE.Group();
  for (const s of [-1, 1]) {
    const half = mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI), M.leaf(P), 0, 0, s * 0.004);
    half.scale.set(2.6, 0.55, 0.6);
    half.rotation.x = s > 0 ? -0.3 : Math.PI + 0.3;
    pod.add(half);
  }
  for (let k = 0; k < 5; k++) ball(pod, k === 2 ? M.green(P) : M.tint(P, 0xe8cf4a), 0.02, -0.08 + k * 0.04, 0.012, 0, 10);
  pod.position.set(0.06, 0.03, 0.12);
  pod.rotation.y = Math.PI / 2;
  g.add(pod);
  ring(g, M.tint(P, c), 0.075, 0.006, 0, 0.08, -0.12, 'y', 20);
  return { object: g };
}

/** T-09 코흐: 뚜껑 연 둥근 접시(밑바닥 노란 배지) 위 둥근 무리 점들 · 옆에 둥근 막대 꼴 세균(웃는 꼴 아님, 단순한 알약 꼴) 크게 */
export function miniDish(c = 0x2a9a86, P = new Pal()): Mini {
  const g = new THREE.Group();
  lathe(
    g,
    M.glass(P),
    [
      [0.001, 0],
      [0.13, 0],
      [0.13, 0.03],
      [0.125, 0.03],
      [0.125, 0.004],
      [0.001, 0.004]
    ],
    0,
    0,
    -0.04,
    36
  );
  cylY(g, M.agar(P), 0.122, 0.122, 0.014, 0, 0.011, -0.04, 32);
  const spots = [
    [0.04, 0.02],
    [-0.05, 0.03],
    [0.01, -0.06],
    [-0.03, -0.03],
    [0.07, -0.04],
    [-0.07, -0.01]
  ];
  for (const [x, z] of spots) {
    const s = mesh(new THREE.SphereGeometry(0.014, 10, 6), M.cream(P), x!, 0.019, -0.04 + z!);
    s.scale.y = 0.4;
    g.add(s);
  }
  // 뚜껑(기대어 세움)
  const lid = lathe(
    g,
    M.glass(P),
    [
      [0.001, 0.004],
      [0.135, 0.004],
      [0.135, 0.03],
      [0.13, 0.03],
      [0.13, 0],
      [0.001, 0]
    ],
    -0.04,
    0.11,
    0.14,
    36
  );
  lid.rotation.z = 1.25;
  // 막대 꼴 세균(크게 그림): 알약 꼴 둘
  for (const [y, rot] of [
    [0.19, 0.4],
    [0.25, -0.5]
  ] as const) {
    const cap = mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 12), M.tint(P, c), 0.04, y, -0.06);
    cap.rotation.z = Math.PI / 2 + rot;
    g.add(cap);
  }
  return { object: g };
}

/** T-10 종두: 뚜껑 연 작은 나무 상자 · 속의 작은 유리병 둘 · 접은 쪽지(바늘 없음) */
export function miniVialBox(c = 0xc8463a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.wood(P), 0.18, 0.012, 0.26, 0, 0.006, 0);
  for (const [w, d, x, z] of [
    [0.18, 0.012, 0, -0.124],
    [0.18, 0.012, 0, 0.124],
    [0.012, 0.26, -0.084, 0],
    [0.012, 0.26, 0.084, 0]
  ] as const)
    box(g, M.wood(P), w, 0.07, d, x, 0.04, z);
  const lid = box(g, M.darkWood(P), 0.012, 0.18, 0.26, -0.12, 0.13, 0);
  lid.rotation.z = 0.25;
  for (const z of [-0.05, 0.04]) {
    cylY(g, M.glass(P), 0.026, 0.026, 0.1, 0, 0.062, z, 14);
    cylY(g, M.liquid(P), 0.021, 0.021, 0.04, 0, 0.034, z, 14);
    cylY(g, M.tint(P, c), 0.02, 0.02, 0.022, 0, 0.122, z, 12);
  }
  const note = box(g, M.paper(P), 0.09, 0.004, 0.12, 0.13, 0.004, 0.06);
  note.rotation.y = 0.3;
  return { object: g };
}

/** T-11 엑스선: 유리관(양쪽 전극) · 옆에 세운 어두운 판 위 손뼈 도식(흰 막대 · 마디) */
export function miniXray(c = 0x4a7fcc, P = new Pal()): Mini {
  const g = new THREE.Group();
  // 유리관(받침 위 눕힘)
  for (const z of [-0.2, -0.04]) rod(g, M.darkWood(P), 0.008, [0, 0, z], [0, 0.12, z]);
  box(g, M.darkWood(P), 0.08, 0.012, 0.2, 0, 0.006, -0.12);
  const bulb = mesh(new THREE.SphereGeometry(0.06, 18, 12), M.glass(P), 0, 0.15, -0.12);
  bulb.scale.set(1, 1, 1.4);
  g.add(bulb);
  cylZ(g, M.glass(P), 0.016, 0.24, 0, 0.15, -0.12, 12);
  for (const z of [-0.24, 0]) cylZ(g, M.steel(P), 0.012, 0.03, 0, 0.15, z, 10);
  ball(g, M.tint(P, c), 0.012, 0, 0.15, -0.13, 8);
  // 손뼈 도식 판(앞 = +x)
  const plate = new THREE.Group();
  box(plate, M.film(P), 0.01, 0.3, 0.22, 0, 0, 0);
  const bone = (y0: number, z0: number, y1: number, z1: number, r: number): void => {
    rod(plate, M.bone(P), r, [0.007, y0, z0], [0.007, y1, z1], 6);
  };
  bone(-0.13, 0, -0.07, 0, 0.012);
  bone(-0.13, 0.025, -0.07, 0.03, 0.01);
  const fingers: [number, number, number][] = [
    [-0.05, 0.06, 0.6],
    [-0.025, 0.08, 0.9],
    [0, 0.09, 1],
    [0.025, 0.085, 0.95],
    [0.05, 0.07, 0.8]
  ];
  for (const [z, len, s] of fingers) {
    const zz = z * 1.6;
    bone(-0.06, zz * 0.5, -0.06 + len * 0.45, zz * 0.85, 0.008);
    bone(-0.06 + len * 0.45 + 0.006, zz * 0.85, -0.06 + len * (0.45 + 0.5 * s) + 0.03, zz, 0.007);
  }
  plate.position.set(0.02, 0.17, 0.12);
  g.add(plate);
  box(g, M.darkWood(P), 0.06, 0.02, 0.24, 0.02, 0.01, 0.12);
  return { object: g };
}

/** T-12 혈액형: 걸이에 매단 색 주머니 넷(A·B·AB·O 를 색으로만 — 판정 10, 피 그림 아님) */
export function miniBloodType(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.steel(P), 0.12, 0.012, 0.4, 0, 0.006, 0);
  for (const z of [-0.18, 0.18]) rod(g, M.steel(P), 0.007, [0, 0, z], [0, 0.32, z]);
  rod(g, M.steel(P), 0.007, [0, 0.32, -0.18], [0, 0.32, 0.18]);
  const cols = [0xe0604a, 0x4a8fd8, 0x9a5ac8, 0xe8b83a];
  cols.forEach((c, k) => {
    const z = -0.135 + k * 0.09;
    rod(g, M.steel(P), 0.003, [0, 0.32, z], [0, 0.27, z], 5);
    const bag = mesh(new THREE.CapsuleGeometry(0.03, 0.08, 6, 12), M.tint(P, c), 0, 0.2, z);
    bag.scale.set(0.55, 1, 1);
    g.add(bag);
  });
  return { object: g };
}

/** T-13 인슐린: 공과 막대로 만든 분자 모형(색 공 여럿) · 옆에 작은 유리병(글자 없음) */
export function miniMolecule(c = 0x4a7fcc, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.06, 0.07, 0.03, 0, 0.015, -0.06, 16);
  rod(g, M.steel(P), 0.006, [0, 0.03, -0.06], [0, 0.12, -0.06]);
  const pts: [number, number, number][] = [
    [0, 0.16, -0.06],
    [0.04, 0.21, -0.02],
    [-0.04, 0.22, -0.1],
    [0.0, 0.27, -0.05],
    [0.05, 0.3, -0.1],
    [-0.05, 0.31, 0.0],
    [0.02, 0.35, -0.02]
  ];
  const mats = [M.tint(P, c), M.white(P), M.red(P), M.tint(P, 0xe8b83a)];
  const links: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
    [3, 4],
    [3, 5],
    [5, 6],
    [4, 6]
  ];
  for (const [a, b] of links) rod(g, M.steel(P), 0.006, pts[a]!, pts[b]!, 6);
  pts.forEach((p, k) => ball(g, mats[k % mats.length]!, k === 3 ? 0.028 : 0.02, p[0], p[1], p[2], 12));
  // 작은 병
  cylY(g, M.glass(P), 0.03, 0.03, 0.1, 0.02, 0.05, 0.14, 16);
  cylY(g, M.liquid(P), 0.025, 0.025, 0.06, 0.02, 0.032, 0.14, 16);
  cylY(g, M.steel(P), 0.022, 0.022, 0.02, 0.02, 0.11, 0.14, 14);
  return { object: g };
}

/** T-14 우장춘: 배추 한 포기 · 무 하나(흰 뿌리 + 잎) · 씨앗 봉투 */
export function miniCabbage(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const lv = [M.pale(P), M.leaf(P)];
  for (let k = 0; k < 8; k++) {
    const l = mesh(new THREE.SphereGeometry(0.06, 12, 8), lv[k % 2]!, 0.012 * Math.cos(k * 1.9), 0.11, -0.1 + 0.012 * Math.sin(k * 1.9));
    l.scale.set(0.6, 1.9, 0.8);
    l.rotation.set(0.18 * Math.sin(k), k * 0.8, 0.18 * Math.cos(k));
    g.add(l);
  }
  // 무(눕힘)
  const rad = mesh(new THREE.CapsuleGeometry(0.035, 0.14, 6, 12), M.white(P), 0.03, 0.035, 0.1);
  rad.rotation.x = Math.PI / 2;
  g.add(rad);
  for (const a of [-0.4, 0, 0.4]) {
    const lf = mesh(new THREE.SphereGeometry(0.04, 10, 6), M.leaf(P), 0.03 + a * 0.05, 0.05, 0.22);
    lf.scale.set(0.5, 0.3, 1.6);
    lf.rotation.y = a;
    g.add(lf);
  }
  const pack = box(g, M.paper(P), 0.006, 0.12, 0.08, 0.1, 0.06, -0.02);
  pack.rotation.z = -0.25;
  box(g, M.leaf(P), 0.007, 0.04, 0.05, 0.1, 0.07, -0.02).rotation.z = -0.25;
  return { object: g };
}

/** 받침 위 작은 이중 나선 모형(가닥 둘 + 가로대) — T-15·문(유전자) */
function helixModel(g: THREE.Object3D, P: Pal, c: number, h: number, r: number, turns: number, rungs: number, y0: number): void {
  const N = 60;
  for (const off of [0, Math.PI]) {
    const pts: [number, number, number][] = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const a = off + t * turns * Math.PI * 2;
      // z 에 빼기: 오른쪽으로 감기는 나선(실제 디엔에이와 같은 방향)
      pts.push([r * Math.cos(a), y0 + t * h, -r * Math.sin(a)]);
    }
    tube(g, off ? M.tint(P, c) : M.white(P), pts, r * 0.16, 80);
  }
  for (let k = 0; k < rungs; k++) {
    const t = (k + 0.5) / rungs;
    const a = t * turns * Math.PI * 2;
    const y = y0 + t * h;
    const ca = Math.cos(a) * r;
    const sa = -Math.sin(a) * r;
    rod(g, M.tint(P, BASE_COLORS[k % 4]!), r * 0.08, [ca, y, sa], [0, y, 0], 6);
    rod(g, M.tint(P, BASE_COLORS[(k + 2) % 4]!), r * 0.08, [0, y, 0], [-ca, y, -sa], 6);
  }
}

/** T-15 디엔에이 모형: 둥근 받침 위 세운 이중 나선 */
export function miniHelix(c = 0x8a5ac0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.1, 0.12, 0.03, 0, 0.015, 0, 24);
  rod(g, M.steel(P), 0.005, [0, 0.03, 0], [0, 0.36, 0], 6);
  helixModel(g, P, c, 0.32, 0.06, 1.2, 10, 0.04);
  return { object: g };
}

/** T-16 컴퓨터 단층 촬영 장치: 둥근 고리 틀 · 앞으로 뻗은 빈 침대(사람 없음) */
export function miniCT(c = 0x4a7fcc, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.white(P), 0.1, 0.06, 0.14, -0.03, 0.03, -0.06);
  const donut = mesh(new THREE.TorusGeometry(0.11, 0.045, 14, 32), M.white(P), -0.03, 0.18, -0.06);
  donut.rotation.y = 0;
  g.add(donut);
  ring(g, M.tint(P, c), 0.11, 0.012, -0.03, 0.18, -0.02, 'z', 32);
  box(g, M.cream(P), 0.08, 0.1, 0.06, -0.03, 0.05, 0.14);
  box(g, M.tint(P, c), 0.06, 0.02, 0.34, -0.03, 0.12, 0.08);
  return { object: g };
}

/** T-17 재조합: 둥근 고리 디엔에이(플라스미드) — 한 토막이 다른 색으로 끼워짐 · 옆에 알약 꼴 세균 */
export function miniPlasmid(c = 0x8a5ac0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, M.darkWood(P), 0.08, 0.09, 0.025, 0, 0.0125, -0.06, 18);
  rod(g, M.steel(P), 0.005, [0, 0.025, -0.06], [0, 0.1, -0.06], 6);
  const R = 0.1;
  const y = 0.2;
  const arc = (a0: number, a1: number, mat: THREE.Material): void => {
    const t = mesh(new THREE.TorusGeometry(R, 0.016, 8, 32, a1 - a0), mat, 0, y, -0.06);
    t.rotation.set(0, Math.PI / 2, a0);
    g.add(t);
  };
  arc(0.5, Math.PI * 2, M.white(P));
  arc(0, 0.5, M.tint(P, c));
  // 세균(알약 꼴, 크게)
  const cap = mesh(new THREE.CapsuleGeometry(0.035, 0.1, 6, 14), M.tint(P, 0x7ec8a8), 0.02, 0.05, 0.16);
  cap.rotation.x = Math.PI / 2;
  g.add(cap);
  ring(g, M.tint(P, c), 0.016, 0.005, 0.02, 0.09, 0.16, 'y', 12);
  return { object: g };
}

/** T-18 복제 양: 털이 뭉게뭉게한 양 한 마리(짧은 다리 · 어두운 얼굴은 둥근 덩어리만) */
export function miniSheep(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const puffs: [number, number, number, number][] = [
    [0, 0.15, 0, 0.08],
    [0, 0.17, -0.07, 0.07],
    [0, 0.17, 0.07, 0.07],
    [0.04, 0.2, 0, 0.06],
    [-0.04, 0.19, 0.03, 0.06],
    [0.03, 0.14, -0.1, 0.05],
    [-0.03, 0.14, 0.09, 0.05]
  ];
  for (const [x, y, z, r] of puffs) g.add(mesh(new THREE.IcosahedronGeometry(r, 1), M.wool(P), x, y, z));
  const head = mesh(new THREE.SphereGeometry(0.045, 12, 10), M.ink(P), 0, 0.2, 0.15);
  head.scale.set(0.9, 1, 1.25);
  g.add(head);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.018, 8, 6), M.ink(P), s * 0.045, 0.22, 0.13);
    ear.scale.set(1.6, 0.6, 0.8);
    g.add(ear);
  }
  for (const x of [-0.04, 0.04]) for (const z of [-0.07, 0.07]) cylY(g, M.ink(P), 0.012, 0.012, 0.09, x, 0.045, z, 8);
  box(g, M.green(P), 0.2, 0.006, 0.34, 0, 0.003, 0);
  return { object: g };
}

/** T-19 유전 정보 읽기: 네 색 토막이 줄지어 붙은 긴 띠 여러 줄(글자 없이 색만) · 책처럼 묶은 판 */
export function miniGenome(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.04, 0.28, 0.34, -0.04, 0.14, 0);
  const rows = 6;
  const cols = 10;
  let seed = 5;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) box(g, M.tint(P, BASE_COLORS[Math.floor(rnd() * 4)]!), 0.006, 0.03, 0.026, -0.017, 0.045 + r * 0.04, -0.14 + q * 0.031);
  // 펼친 쪽(앞에 눕힌 판 둘)
  for (const z of [-0.08, 0.08]) {
    box(g, M.paper(P), 0.14, 0.005, 0.15, 0.06, 0.005, z);
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) box(g, M.tint(P, BASE_COLORS[(r + q * 3) % 4]!), 0.02, 0.003, 0.02, 0.01 + r * 0.032, 0.009, z - 0.05 + q * 0.032);
  }
  return { object: g };
}

/** T-20·문(유전자) 유전자 가위: 디엔에이 토막(두 가닥) · 그 한 자리를 벌린 가위가 집은 꼴 */
export function miniScissors(c = 0x8a5ac0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.18, 0.02, 0.44, 0, 0.01, 0);
  // 디엔에이 토막(누운 사다리 꼴, 가운데가 끊긴 자리)
  for (const x of [-0.04, 0.04]) {
    box(g, M.white(P), 0.018, 0.018, 0.17, x, 0.04, -0.11);
    box(g, M.white(P), 0.018, 0.018, 0.17, x, 0.04, 0.11);
  }
  for (let k = 0; k < 8; k++) {
    const z = k < 4 ? -0.18 + k * 0.045 : 0.045 + (k - 4) * 0.045;
    box(g, M.tint(P, BASE_COLORS[k % 4]!), 0.07, 0.01, 0.012, 0, 0.04, z);
  }
  // 가위(두 날 + 고리 손잡이)
  const sc = new THREE.Group();
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    const blade = box(arm, M.steel(P), 0.012, 0.016, 0.16, 0, 0, 0.08);
    blade.scale.set(1, 1, 1);
    ring(arm, M.tint(P, c), 0.03, 0.008, 0, 0, -0.04, 'y', 18);
    arm.rotation.y = s * 0.28;
    sc.add(arm);
  }
  ball(sc, M.steel(P), 0.01, 0, 0.01, 0, 8);
  sc.position.set(0, 0.13, -0.06);
  sc.rotation.x = 0.5;
  g.add(sc);
  return { object: g };
}

// ───────── 문 옆 소품(몸속 관) ─────────

/** 몸속을 보고 돕는 관 문: 두 귀로 듣는 청진기(귀꽂이 둘 · 갈라지는 관 · 둥근 판) + 말아 쥔 종이 대롱 */
export function miniSteth(c = 0x4a7fcc, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, M.darkWood(P), 0.3, 0.03, 0.56, 0, 0.015, 0);
  // 둥근 판(가슴에 대는 쪽)
  cylY(g, M.steel(P), 0.05, 0.05, 0.03, 0.02, 0.045, 0.16, 24);
  // 관(판 → 갈림 → 두 귀)
  tube(
    g,
    M.tint(P, c),
    [
      [0.02, 0.06, 0.16],
      [0.02, 0.12, 0.08],
      [0.0, 0.2, 0.0],
      [0.0, 0.28, -0.06]
    ],
    0.012,
    24
  );
  for (const s of [-1, 1]) {
    tube(
      g,
      M.tint(P, c),
      [
        [0.0, 0.28, -0.06],
        [s * 0.05, 0.34, -0.08],
        [s * 0.07, 0.42, -0.1]
      ],
      0.009,
      14
    );
    rod(g, M.steel(P), 0.006, [s * 0.07, 0.42, -0.1], [s * 0.06, 0.47, -0.08], 6);
    ball(g, M.black(P), 0.012, s * 0.06, 0.48, -0.08, 8);
  }
  // 말아 쥔 종이 대롱(옛 청진)
  const roll = mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.24, 18, 1, true), M.paper(P), 0.02, 0.06, -0.2);
  roll.rotation.z = Math.PI / 2;
  g.add(roll);
  return { object: g };
}
