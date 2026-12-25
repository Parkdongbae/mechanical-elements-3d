// 전기·전자 박물관 소품(로비 큰 회로판의 사건마다 하나 · 문 옆 받침) — docs/tech-text/elec/lobby.md 2절 「놓이는 부품」.
// 상표·로고·글자·사람 없이 생김새(라이덴병의 금속박, 볼타 전지의 판 쌓기, 지그재그 저항기, 쇠고리의 두 코일, 진공관의 판 …)만 살린 단순한 코드 모형.
// 크기는 로비가 맞춰 줄이거나 키운다 — 소품의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고, 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음)에서 이름으로 꺼내 쓴다(발명 박물관 소품과 같은 이름은 같은 재질 — 함께 합쳐진다).
// 불이 켜진 모습은 마지막 전등(로비가 짓는다)에만 있다 — 나머지 전구·진공관은 꺼진 전시품이다(불꽃·연기 없음).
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
/** 눕힌 원기둥(축 = x) */
const cylX = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.z = Math.PI / 2;
  g.add(m);
  return m;
};
/** 점들을 잇는 관(전선·필라멘트) */
function tube(g: THREE.Object3D, mat: THREE.Material, pts: [number, number, number][], r: number, seg = 48, closed = false): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    closed,
    'catmullrom',
    0.2
  );
  const m = mesh(new THREE.TubeGeometry(curve, seg, r, 8, closed), mat);
  g.add(m);
  return m;
}
/** 꺾인 선 관(지그재그처럼 모서리가 살아야 할 때) */
function polyTube(g: THREE.Object3D, mat: THREE.Material, pts: [number, number, number][], r: number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = new THREE.Vector3(...pts[i]!);
    const b = new THREE.Vector3(...pts[i + 1]!);
    const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b) + r * 1.2, 8), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
  }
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

// ───────── 재질(Pal 이름표 — 발명 박물관과 같은 이름은 같은 색) ─────────

const std = (color: number, rough = 0.6, metal = 0): (() => THREE.MeshStandardMaterial) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const EM = {
  wood: (P: Pal) => P.get('iWood', std(0xb47c46, 0.62)),
  darkWood: (P: Pal) => P.get('iDarkWood', std(0x6b4526, 0.6)),
  brass: (P: Pal) => P.get('iBrass', std(0xc9a04a, 0.32, 0.85)),
  steel: (P: Pal) => P.get('iSteel', std(0xbfc5cc, 0.28, 0.9)),
  black: (P: Pal) => P.get('iBlack', std(0x1d1d20, 0.35, 0.1)),
  white: (P: Pal) => P.get('iWhite', std(0xf4f4f1, 0.35)),
  cream: (P: Pal) => P.get('iCream', std(0xeee6d2, 0.45)),
  red: (P: Pal) => P.get('iRed', std(0xc8463a, 0.5)),
  iron: (P: Pal) => P.get('eIron', std(0x46484c, 0.45, 0.6)),
  copper: (P: Pal) => P.get('eCopper', std(0xc87533, 0.32, 0.85)),
  zinc: (P: Pal) => P.get('eZinc', std(0x9aa3ab, 0.38, 0.75)),
  cloth: (P: Pal) => P.get('eCloth', std(0xd8c7a0, 0.9)),
  foil: (P: Pal) => P.get('eFoil', std(0xd9dde2, 0.25, 0.9)),
  slate: (P: Pal) => P.get('eSlate', std(0x2f3438, 0.7)),
  ceramic: (P: Pal) => P.get('eCeramic', std(0xe8e1d0, 0.4)),
  resBody: (P: Pal) => P.get('eResBody', std(0xd8c39a, 0.55)),
  band1: (P: Pal) => P.get('eBandBrown', std(0x6b3a1e, 0.5)),
  band2: (P: Pal) => P.get('eBandBlack', std(0x1a1a1a, 0.5)),
  band3: (P: Pal) => P.get('eBandRed', std(0xb8322a, 0.5)),
  band4: (P: Pal) => P.get('eBandGold', std(0xc9a04a, 0.32, 0.85)),
  paint: (P: Pal, c: number) => P.get(`ePaint${c}`, std(c, 0.5, 0.1)),
  needle: (P: Pal) => P.get('eNeedle', std(0xc8463a, 0.4, 0.2)),
  dial: (P: Pal) => P.get('eDial', std(0xf2ecdc, 0.5)),
  glass: (P: Pal) =>
    P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })),
  /** 꺼진 필라멘트(빛나지 않음) */
  filament: (P: Pal) => P.get('eFilament', std(0x5a3a22, 0.5, 0.4)),
  redLens: (P: Pal) => P.get('eRedLens', () => new THREE.MeshStandardMaterial({ color: 0xd0302a, roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x801010, emissiveIntensity: 0.25 })),
  pcb: (P: Pal) => P.get('ePcb', std(0x235c3c, 0.6)),
  rubber: (P: Pal) => P.get('eRubber', std(0x26282b, 0.85))
};

// ───────── 연표 소품 ─────────

/** 1 라이덴병(판정 23): 유리병 · 안쪽 금속박 · 바깥 금속박(아래쪽) · 나무 마개 · 가운데 금속 막대와 둥근 머리 · 사슬 */
export function miniLeyden(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  lathe(g, EM.glass(P), [[0, 0], [0.16, 0], [0.165, 0.02], [0.165, 0.34], [0.12, 0.4], [0.07, 0.43], [0.07, 0.46]], 0, 0, 0, 32);
  cylY(g, EM.foil(P), 0.172, 0.172, 0.22, 0, 0.115, 0, 32);
  cylY(g, EM.foil(P), 0.15, 0.15, 0.2, 0, 0.11, 0, 28);
  cylY(g, EM.darkWood(P), 0.08, 0.075, 0.05, 0, 0.47, 0, 20);
  cylY(g, EM.brass(P), 0.009, 0.009, 0.48, 0, 0.42, 0, 10);
  const ball = mesh(new THREE.SphereGeometry(0.04, 16, 12), EM.brass(P), 0, 0.68, 0);
  g.add(ball);
  for (let k = 0; k < 6; k++) ring(g, EM.brass(P), 0.012, 0.003, 0.004 * (k % 2), 0.36 - k * 0.026, 0, k % 2 ? 'x' : 'z', 10);
  // 옆에 지금의 콘덴서 하나(작은 원통)
  cylY(g, EM.paint(P, 0x2a4f8a), 0.05, 0.05, 0.14, 0.05, 0.07, 0.27, 20);
  cylY(g, EM.foil(P), 0.051, 0.051, 0.012, 0.05, 0.146, 0.27, 20);
  return { object: g };
}

/** 2 볼타 전지: 아연(회색)·구리(붉은 금속)·젖은 천(베이지)을 번갈아 쌓은 기둥 + 나무 받침과 유리 막대 셋 */
export function miniVolta(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, EM.darkWood(P), 0.17, 0.18, 0.05, 0, 0.025, 0, 24);
  cylY(g, EM.darkWood(P), 0.15, 0.15, 0.03, 0, 0.6, 0, 24);
  const mats = [EM.zinc(P), EM.cloth(P), EM.copper(P)];
  let y = 0.06;
  for (let k = 0; k < 18; k++) {
    const h = k % 3 === 1 ? 0.012 : 0.02;
    cylY(g, mats[k % 3]!, 0.08, 0.08, h, 0, y + h / 2, 0, 20);
    y += h + 0.003;
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    cylY(g, EM.glass(P), 0.012, 0.012, 0.56, Math.cos(a) * 0.12, 0.33, Math.sin(a) * 0.12, 8);
  }
  tube(g, EM.copper(P), [[0, 0.07, 0.08], [0.04, 0.05, 0.2], [0.1, 0.01, 0.3]], 0.006, 16);
  tube(g, EM.copper(P), [[0, 0.55, -0.08], [0.06, 0.45, -0.22], [0.1, 0.01, -0.3]], 0.006, 16);
  return { object: g };
}

/** 3 나침반과 전선: 나무 판 · 두 기둥 위로 지나는 곧은 구리 전선 · 그 아래 나침반(바늘 하나) */
export function miniCompass(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.wood(P), 0.36, 0.04, 0.6, 0, 0.02, 0);
  for (const z of [-0.24, 0.24]) cylY(g, EM.darkWood(P), 0.02, 0.025, 0.2, 0, 0.14, z, 10);
  cylZ(g, EM.copper(P), 0.012, 0.54, 0, 0.23, 0, 12);
  cylY(g, EM.brass(P), 0.11, 0.11, 0.035, 0, 0.06, 0, 28);
  cylY(g, EM.dial(P), 0.097, 0.097, 0.004, 0, 0.079, 0, 28);
  // 바늘(전류 때문에 비스듬히 돌아간 모습)
  const n = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0.085, 0);
  s.lineTo(0, 0.012);
  s.lineTo(-0.085, 0);
  s.lineTo(0, -0.012);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const nm = mesh(geo, EM.needle(P), 0, 0.082, 0);
  n.add(nm);
  n.rotation.y = 0.7;
  g.add(n);
  cylY(g, EM.brass(P), 0.008, 0.008, 0.02, 0, 0.088, 0, 8);
  cylY(g, EM.glass(P), 0.1, 0.1, 0.004, 0, 0.096, 0, 28);
  return { object: g };
}

/** 4 저항기(판정 7 — 지그재그): 도자기 받침 위에 지그재그로 꺾인 저항선 + 양쪽 단자 */
export function miniZigzag(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.ceramic(P), 0.16, 0.06, 0.7, 0, 0.03, 0);
  for (const z of [-0.3, 0.3]) {
    cylY(g, EM.brass(P), 0.025, 0.03, 0.12, 0, 0.12, z, 14);
    cylY(g, EM.brass(P), 0.035, 0.035, 0.015, 0, 0.17, z, 14);
  }
  const pts: [number, number, number][] = [[0, 0.16, -0.3], [0, 0.16, -0.22]];
  const n = 6;
  for (let k = 0; k < n; k++) pts.push([0, 0.16 + (k % 2 ? -0.07 : 0.07), -0.2 + ((k + 0.5) / n) * 0.4]);
  pts.push([0, 0.16, 0.22], [0, 0.16, 0.3]);
  polyTube(g, EM.copper(P), pts, 0.011);
  return { object: g };
}

/** 4' 문 옆 받침용 저항기(부품 도감): 띠 넷을 두른 베이지 몸통 + 양쪽 다리 */
export function miniResistor(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.pcb(P), 0.3, 0.03, 0.7, 0, 0.015, 0);
  const body = lathe(g, EM.resBody(P), [[0, -0.16], [0.05, -0.16], [0.07, -0.13], [0.06, -0.09], [0.06, 0.09], [0.07, 0.13], [0.05, 0.16], [0, 0.16]], 0, 0.15, 0, 24);
  body.rotation.x = Math.PI / 2;
  const bands = [EM.band1(P), EM.band2(P), EM.band3(P), EM.band4(P)];
  [-0.09, -0.045, 0, 0.085].forEach((z, k) => cylZ(g, bands[k]!, 0.0625, 0.022, 0, 0.15, z, 24));
  for (const s of [-1, 1]) polyTube(g, EM.steel(P), [[0, 0.15, s * 0.16], [0, 0.15, s * 0.27], [0, 0.03, s * 0.27]], 0.006);
  return { object: g };
}

/** 5 쇠고리와 두 코일: 세운 쇠고리 양쪽에 구리선을 감은 두 코일 */
export function miniCoils(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.wood(P), 0.24, 0.04, 0.6, 0, 0.02, 0);
  const R = 0.2;
  const cy = 0.27;
  ring(g, EM.iron(P), R, 0.035, 0, cy, 0, 'x', 40);
  // 코일: 고리 왼쪽·오른쪽에 감은 고리들
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (const [base, n] of [
    [0, 6],
    [Math.PI, 10]
  ] as const) {
    for (let k = 0; k < n; k++) {
      const th = base + (k - (n - 1) / 2) * 0.1;
      const t = mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 18), EM.copper(P), 0, cy + R * Math.sin(th), R * Math.cos(th));
      t.quaternion.setFromUnitVectors(zAxis, new THREE.Vector3(0, Math.cos(th), -Math.sin(th)));
      g.add(t);
    }
  }
  for (const z of [-0.2, 0.2]) cylY(g, EM.darkWood(P), 0.03, 0.035, 0.08, 0, 0.08, z, 10);
  return { object: g };
}

/** 6 탄소 필라멘트 전구(꺼진 전시품): 둥근 유리 · 말굽 꼴 탄소 실 · 놋쇠 꼭지 */
export function miniCarbonBulb(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, EM.darkWood(P), 0.12, 0.13, 0.05, 0, 0.025, 0, 24);
  cylY(g, EM.brass(P), 0.045, 0.05, 0.08, 0, 0.09, 0, 18);
  for (let k = 0; k < 3; k++) ring(g, EM.brass(P), 0.05, 0.005, 0, 0.07 + k * 0.022, 0, 'y', 18);
  lathe(g, EM.glass(P), [[0.045, 0], [0.07, 0.04], [0.12, 0.12], [0.13, 0.2], [0.11, 0.28], [0.06, 0.33], [0.012, 0.36], [0, 0.37]], 0, 0.13, 0, 32);
  tube(g, EM.filament(P), [[0, 0.15, -0.03], [0, 0.26, -0.06], [0, 0.35, -0.02], [0, 0.36, 0.02], [0, 0.26, 0.06], [0, 0.15, 0.03]], 0.004, 32);
  cylY(g, EM.glass(P), 0.01, 0.01, 0.06, 0, 0.16, 0, 8);
  return { object: g };
}

/** 7 발전기 상자: 받침 · 말굽 꼴 계자 자석 · 가운데 도는 몸(전기자) · 벨트 바퀴 */
export function miniDynamo(c = 0xd88a2a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.darkWood(P), 0.4, 0.06, 0.62, 0, 0.03, 0);
  box(g, EM.paint(P, 0x3a4a3c), 0.3, 0.06, 0.4, 0, 0.09, 0);
  // 계자(두 기둥 + 위 멍에)
  for (const z of [-0.14, 0.14]) box(g, EM.iron(P), 0.2, 0.3, 0.08, 0, 0.27, z);
  box(g, EM.iron(P), 0.2, 0.06, 0.36, 0, 0.45, 0);
  for (const z of [-0.14, 0.14]) cylY(g, EM.copper(P), 0.07, 0.07, 0.16, 0, 0.3, z, 18);
  cylX(g, EM.paint(P, c), 0.075, 0.24, 0, 0.22, 0, 22);
  cylX(g, EM.steel(P), 0.015, 0.42, 0.05, 0.22, 0, 10);
  const pulley = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 24), EM.darkWood(P), 0.24, 0.22, 0);
  pulley.rotation.z = Math.PI / 2;
  g.add(pulley);
  return { object: g };
}

/** 8 변압기: 네모난 철심(테) · 양쪽 다리에 감은 코일 둘(감은 수가 다름) */
export function miniTransformer(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.slate(P), 0.3, 0.04, 0.6, 0, 0.02, 0);
  const W = 0.44;
  const Hh = 0.42;
  const t = 0.07;
  box(g, EM.iron(P), 0.1, t, W, 0, 0.04 + t / 2, 0);
  box(g, EM.iron(P), 0.1, t, W, 0, 0.04 + Hh - t / 2, 0);
  for (const z of [-(W - t) / 2, (W - t) / 2]) box(g, EM.iron(P), 0.1, Hh, t, 0, 0.04 + Hh / 2, z);
  for (const [z, n] of [
    [-(W - t) / 2, 5],
    [(W - t) / 2, 9]
  ] as const)
    for (let k = 0; k < n; k++) {
      const yy = 0.04 + t + 0.02 + ((Hh - 2 * t - 0.04) * (k + 0.5)) / n;
      const r = mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 20), EM.copper(P), 0, yy, z);
      r.rotation.x = Math.PI / 2;
      g.add(r);
    }
  return { object: g };
}

/** 9 경복궁의 전등(꺼진 전시품): 기둥 위 유리 갓 등 — 지붕 모양 놋쇠 머리 · 둥근 유리 · 안쪽 두 막대 */
export function miniPalaceLamp(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, EM.darkWood(P), 0.12, 0.14, 0.05, 0, 0.025, 0, 20);
  cylY(g, EM.iron(P), 0.02, 0.025, 0.3, 0, 0.2, 0, 10);
  cylY(g, EM.brass(P), 0.06, 0.05, 0.04, 0, 0.37, 0, 18);
  lathe(g, EM.glass(P), [[0.05, 0], [0.1, 0.05], [0.12, 0.13], [0.1, 0.21], [0.06, 0.25]], 0, 0.39, 0, 28);
  for (const s of [-1, 1]) cylY(g, EM.black(P), 0.008, 0.008, 0.09, 0, 0.5 + s * 0.06, 0, 8);
  const roof = mesh(new THREE.ConeGeometry(0.13, 0.09, 8), EM.brass(P), 0, 0.69, 0);
  g.add(roof);
  cylY(g, EM.brass(P), 0.012, 0.012, 0.05, 0, 0.75, 0, 8);
  return { object: g };
}

/** 10 전동기와 작은 전차 바퀴: 둥근 전동기 · 작은 톱니 · 큰 바퀴 둘(축) · 레일 조각 */
export function miniTram(c = 0xd88a2a, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (const z of [-0.2, 0.2]) box(g, EM.steel(P), 0.5, 0.03, 0.035, 0, 0.015, z);
  for (const x of [-0.18, 0, 0.18]) box(g, EM.darkWood(P), 0.06, 0.02, 0.56, x, 0.01, 0);
  cylZ(g, EM.steel(P), 0.014, 0.5, -0.05, 0.13, 0, 10);
  for (const z of [-0.2, 0.2]) {
    cylZ(g, EM.iron(P), 0.11, 0.035, -0.05, 0.13, z, 26);
    cylZ(g, EM.steel(P), 0.115, 0.012, -0.05, 0.13, z + (z > 0 ? -0.024 : 0.024), 26);
  }
  // 전동기(축 위 몸통)
  cylZ(g, EM.paint(P, c), 0.085, 0.2, 0.09, 0.2, 0, 24);
  cylZ(g, EM.iron(P), 0.09, 0.03, 0.09, 0.2, -0.11, 24);
  cylZ(g, EM.iron(P), 0.09, 0.03, 0.09, 0.2, 0.11, 24);
  box(g, EM.iron(P), 0.16, 0.03, 0.18, 0.09, 0.11, 0);
  return { object: g };
}

/** 11 진공관 이극관(꺼진 전시품): 검은 받침과 다리 · 유리관 · 안쪽 원통 판 · 가운데 필라멘트 */
export function miniTube(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    cylY(g, EM.steel(P), 0.006, 0.006, 0.06, Math.cos(a) * 0.04, 0.03, Math.sin(a) * 0.04, 8);
  }
  cylY(g, EM.black(P), 0.08, 0.085, 0.07, 0, 0.09, 0, 24);
  lathe(g, EM.glass(P), [[0.075, 0], [0.08, 0.02], [0.08, 0.3], [0.065, 0.34], [0.03, 0.36], [0.008, 0.38], [0, 0.385]], 0, 0.12, 0, 28);
  cylY(g, EM.iron(P), 0.045, 0.045, 0.17, 0, 0.27, 0, 20);
  cylY(g, EM.filament(P), 0.006, 0.006, 0.2, 0, 0.27, 0, 6);
  for (const s of [-1, 1]) cylY(g, EM.steel(P), 0.004, 0.004, 0.24, 0.055 * s, 0.26, 0, 6);
  return { object: g };
}

/** 12 트랜지스터: 쇠 깡통 몸통 · 테 · 다리 셋 */
export function miniTransistor(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, EM.steel(P), 0.1, 0.1, 0.18, 0, 0.29, 0, 28);
  cylY(g, EM.steel(P), 0.115, 0.115, 0.025, 0, 0.19, 0, 28);
  box(g, EM.steel(P), 0.03, 0.02, 0.03, 0.1, 0.19, 0.06);
  for (const [x, z] of [
    [-0.04, -0.05],
    [0.04, 0],
    [-0.04, 0.05]
  ] as const)
    cylY(g, EM.steel(P), 0.007, 0.007, 0.19, x, 0.085, z, 6);
  box(g, EM.pcb(P), 0.24, 0.02, 0.3, 0, 0.01, 0);
  return { object: g };
}

/** 13 집적 회로 칩: 검은 직육면체 · 양쪽 다리 여덟 쌍 · 홈 */
export function miniChip(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.pcb(P), 0.34, 0.02, 0.6, 0, 0.01, 0);
  box(g, EM.black(P), 0.18, 0.07, 0.46, 0, 0.11, 0);
  cylY(g, EM.slate(P), 0.018, 0.018, 0.004, 0.0, 0.146, -0.19, 14);
  for (let k = 0; k < 8; k++) {
    const z = -0.2 + (k + 0.5) * (0.4 / 8);
    for (const s of [-1, 1]) {
      box(g, EM.steel(P), 0.04, 0.012, 0.022, s * 0.11, 0.1, z);
      box(g, EM.steel(P), 0.012, 0.09, 0.022, s * 0.13, 0.06, z);
    }
  }
  return { object: g };
}

/** 14 붉은빛 발광 다이오드와 저항기(판정 9 — 늘 저항과 함께): 붉은 둥근 머리 · 긴 다리와 짧은 다리 · 이어진 작은 저항기 */
export function miniRedLed(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.pcb(P), 0.3, 0.02, 0.64, 0, 0.01, 0);
  // 발광 다이오드(앞쪽)
  cylY(g, EM.redLens(P), 0.06, 0.06, 0.12, 0, 0.26, -0.12, 24);
  cylY(g, EM.redLens(P), 0.07, 0.07, 0.02, 0, 0.2, -0.12, 24);
  const dome = mesh(new THREE.SphereGeometry(0.06, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), EM.redLens(P), 0, 0.32, -0.12);
  g.add(dome);
  cylY(g, EM.steel(P), 0.006, 0.006, 0.18, 0, 0.1, -0.15, 6);
  cylY(g, EM.steel(P), 0.006, 0.006, 0.15, 0, 0.115, -0.09, 6);
  // 저항기(뒤쪽, 다리로 이어짐)
  const body = lathe(g, EM.resBody(P), [[0, -0.07], [0.025, -0.07], [0.032, -0.055], [0.028, -0.04], [0.028, 0.04], [0.032, 0.055], [0.025, 0.07], [0, 0.07]], 0, 0.1, 0.16, 18);
  body.rotation.x = Math.PI / 2;
  [EM.band1(P), EM.band2(P), EM.band1(P), EM.band4(P)].forEach((m, k) => cylZ(g, m, 0.0295, 0.01, 0, 0.1, 0.12 + k * 0.022 + (k === 3 ? 0.012 : 0), 16));
  polyTube(g, EM.steel(P), [[0, 0.1, 0.09], [0, 0.1, -0.09], [0, 0.04, -0.09]], 0.004);
  polyTube(g, EM.steel(P), [[0, 0.1, 0.23], [0, 0.1, 0.27], [0, 0.03, 0.27]], 0.004);
  return { object: g };
}

/** 15 트랜지스터 조립대: 작은 작업대 · 판 위 트랜지스터 셋 · 부품 쟁반 */
export function miniAssembly(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.wood(P), 0.36, 0.035, 0.62, 0, 0.2, 0);
  for (const x of [-0.15, 0.15]) for (const z of [-0.27, 0.27]) box(g, EM.iron(P), 0.03, 0.19, 0.03, x, 0.095, z);
  box(g, EM.pcb(P), 0.2, 0.012, 0.3, 0.02, 0.224, -0.08);
  for (const z of [-0.18, -0.08, 0.02]) {
    cylY(g, EM.steel(P), 0.03, 0.03, 0.05, 0.02, 0.255, z, 16);
    cylY(g, EM.steel(P), 0.035, 0.035, 0.008, 0.02, 0.232, z, 16);
  }
  box(g, EM.paint(P, 0x3a6fa0), 0.16, 0.025, 0.16, 0.0, 0.23, 0.19);
  for (let k = 0; k < 3; k++) cylY(g, EM.steel(P), 0.018, 0.018, 0.03, -0.03 + k * 0.03, 0.255, 0.19, 12);
  return { object: g };
}

/** 마지막 전등(흰빛 발광 다이오드 전등): 빛나는 둥근 덮개 · 흰 목 · 알루미늄 방열 날개 · 놋쇠 꼭지 — 덮개 재질은 로비가 넘긴다(켜고 끄기) */
export function ledLamp(P: Pal, glow: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  cylY(g, EM.brass(P), 0.12, 0.1, 0.2, 0, 0.1, 0, 24);
  for (let k = 0; k < 3; k++) ring(g, EM.brass(P), 0.122, 0.012, 0, 0.04 + k * 0.055, 0, 'y', 24);
  cylY(g, EM.white(P), 0.17, 0.13, 0.1, 0, 0.25, 0, 28);
  // 방열 날개(흰 목 둘레)
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const f = box(g, EM.steel(P), 0.012, 0.2, 0.09, Math.cos(a) * 0.2, 0.4, Math.sin(a) * 0.2);
    f.rotation.y = -a;
  }
  cylY(g, EM.steel(P), 0.24, 0.17, 0.2, 0, 0.4, 0, 32);
  lathe(g, glow, [[0.25, 0], [0.33, 0.08], [0.37, 0.2], [0.35, 0.33], [0.27, 0.45], [0.14, 0.52], [0, 0.545]], 0, 0.5, 0, 40);
  return g;
}

// ───────── 문 옆 받침 소품 ─────────

/** 1관: 손으로 돌리는 발전기와 작은 전구(꺼짐) */
export function miniCrank(c = 0xd88a2a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.darkWood(P), 0.5, 0.05, 0.7, 0, 0.025, 0);
  box(g, EM.paint(P, c), 0.3, 0.26, 0.3, 0, 0.18, -0.12);
  cylX(g, EM.steel(P), 0.02, 0.12, 0.2, 0.2, -0.12, 10);
  box(g, EM.iron(P), 0.03, 0.2, 0.04, 0.27, 0.27, -0.12);
  cylX(g, EM.red(P), 0.03, 0.12, 0.33, 0.35, -0.12, 14);
  // 전선과 전구
  tube(g, EM.copper(P), [[0, 0.1, 0.03], [0.05, 0.06, 0.12], [0, 0.07, 0.2]], 0.008, 16);
  cylY(g, EM.brass(P), 0.035, 0.04, 0.06, 0, 0.08, 0.22, 14);
  lathe(g, EM.glass(P), [[0.035, 0], [0.07, 0.05], [0.08, 0.11], [0.06, 0.17], [0.015, 0.2], [0, 0.205]], 0, 0.11, 0.22, 24);
  tube(g, EM.filament(P), [[0, 0.13, 0.2], [0, 0.22, 0.2], [0, 0.22, 0.24], [0, 0.13, 0.24]], 0.003, 16);
  return { object: g };
}

/** 4관: 브레드보드(흰 판 · 구멍 줄 · 양옆 전원 줄) 위에 꽂은 발광 다이오드와 저항기 */
export function miniBreadboard(c = 0x8a58c0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, EM.white(P), 0.42, 0.05, 0.66, 0, 0.025, 0);
  box(g, EM.cream(P), 0.03, 0.006, 0.64, 0, 0.052, 0);
  for (const s of [-1, 1]) {
    box(g, EM.red(P), 0.008, 0.004, 0.6, s * 0.17, 0.052, 0);
    box(g, EM.paint(P, 0x2a4f8a), 0.008, 0.004, 0.6, s * 0.195, 0.052, 0);
  }
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1])
      for (let j = 0; j < 5; j++) box(g, EM.black(P), 0.012, 0.004, 0.012, s * (0.04 + j * 0.022), 0.052, -0.27 + i * 0.049);
  cylY(g, EM.paint(P, c), 0.03, 0.03, 0.06, 0.06, 0.1, -0.1, 16);
  const dome = mesh(new THREE.SphereGeometry(0.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), EM.paint(P, c), 0.06, 0.13, -0.1);
  g.add(dome);
  const body = lathe(g, EM.resBody(P), [[0, -0.05], [0.018, -0.05], [0.022, -0.04], [0.02, -0.03], [0.02, 0.03], [0.022, 0.04], [0.018, 0.05], [0, 0.05]], -0.06, 0.09, 0.1, 14);
  body.rotation.x = Math.PI / 2;
  polyTube(g, EM.steel(P), [[-0.06, 0.09, 0.05], [-0.06, 0.09, 0.02], [-0.06, 0.055, 0.02]], 0.003);
  polyTube(g, EM.steel(P), [[-0.06, 0.09, 0.15], [-0.06, 0.09, 0.18], [-0.06, 0.055, 0.18]], 0.003);
  return { object: g };
}
