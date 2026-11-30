// 421 트렁크 기관 전용 키트 — 상수 K421, 닫힌 식 자세(state421), 뒤 반쪽 단면 껍데기(실린더·밸브 자리·밸브 상자·배기 덩이),
// 통로 띠, 피스톤·트렁크·피트먼·크랭크·편심·밸브 연동, 증기 방·증기 점. 설계표 docs/mm507-sheets/421.md 의 치수·식 그대로.
// 크랭크 각 θ = (π/3)·t 하나만 시간표. 단면 평면 z = 0.40(앞 반쪽을 잘라 냄), 실린더 축 x = −0.40.
import * as THREE from 'three';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, polygonFace, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;

export const K421 = {
  X0: -0.4,
  ZC: 0.4,
  O: [-0.4, 2.45] as V2,
  R: 0.3,
  L: 1.6,
  E: 0.0595,
  GAMMA: 0.847006,
  LE: 1.3,
  XS: 0.46,
  YMID: 1.4769,
  OMEGA: PI / 3,
  PORTS: { X: [0.64, 0.72] as V2, B: [0.8, 0.88] as V2, T: [0.96, 1.04] as V2 },
  CUT: 0xd2552e,
  CUT_MOVE: 0xe8c46a,
  /** 구멍 폭 = 밸브 최대 열림 */
  PORT_W: 0.08
};

export type P3 = [number, number, number];

/** 증기 점 길 — 2D 점은 z 0.43. xfer·exh 의 4 번 점은 매 프레임 y 에 s 를 더한다(밸브 오목 속을 따라감) */
export const PATHS: Record<'fresh' | 'xfer' | 'exh', P3[]> = {
  fresh: [[1.6, 1.0, 0.28], [0.66, 1.0, 0.28], [0.6, 1.12, 0.43], [0.41, 1.02, 0.43], [0.3, 1.0, 0.43], [0.205, 1.0, 0.43], [0.205, 1.3, 0.43], [0.04, 1.3, 0.43]],
  xfer: [[0.04, 1.3, 0.43], [0.205, 1.3, 0.43], [0.205, 1.0, 0.43], [0.41, 1.0, 0.43], [0.43, 0.92, 0.43], [0.43, 0.84, 0.43], [0.205, 0.84, 0.43], [0.205, 0.415, 0.43], [-0.3, 0.41, 0.43]],
  exh: [[-0.3, 0.41, 0.43], [0.205, 0.415, 0.43], [0.205, 0.84, 0.43], [0.41, 0.84, 0.43], [0.43, 0.76, 0.43], [0.41, 0.68, 0.43], [0.34, 0.68, 0.43], [0.34, 0.32, 0.43], [0.8, 0.32, 0.43], [1.6, 0.32, 0.28]]
};

// ───────────── 닫힌 식 ─────────────

export interface State421 {
  theta: number;
  P: V2;
  yp: number;
  vp: number;
  E: V2;
  ys: number;
  s: number;
  openFresh: number;
  openXfer: number;
  openExh: number;
  /** 내려가는 행정(0 < θ < 180°) */
  down: boolean;
}

export function state421(t: number): State421 {
  const { O, R, L, E, GAMMA, LE, XS, YMID, X0, OMEGA, PORT_W } = K421;
  const theta = OMEGA * t;
  const sn = Math.sin(theta);
  const cs = Math.cos(theta);
  const root = Math.sqrt(L * L - R * R * sn * sn);
  const P: V2 = [X0 + R * sn, O[1] + R * cs];
  const yp = O[1] + R * cs - root;
  // d y_p / dt — 설계표 파이썬의 부호(1 + …)는 미분과 반대라 직접 미분한 식을 쓴다
  const vp = (-R * sn + (R * R * sn * cs) / root) * OMEGA;
  const Ep: V2 = [X0 + E * Math.sin(theta + GAMMA), O[1] + E * Math.cos(theta + GAMMA)];
  const ys = Ep[1] - Math.sqrt(LE * LE - (XS - Ep[0]) ** 2);
  const s = ys - YMID;
  const openFresh = s < 0 ? Math.min(PORT_W, -s) : 0;
  const openXfer = s > 0 ? Math.min(PORT_W, s) : 0;
  return { theta, P, yp, vp, E: Ep, ys, s, openFresh, openXfer, openExh: openFresh, down: sn > 1e-9 };
}

// ───────────── 도우미 ─────────────

const boxG = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** z 축 원기둥(로컬 y → +z) */
const zRodG = (r: number, z0: number, z1: number, c = 0, seg = 40): THREE.BufferGeometry => lathe(rodProfile(r, z0, z1, c, c), seg).rotateX(PI / 2);

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

const rect = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 축 (x0, ZC) 의 뒤 반쪽(z ≤ ZC) 회전체 — 프로파일 (반지름, 높이), 바깥벽에서 높이가 늘어나는 방향(반시계) */
export function halfLathe421(profile: V2[], seg = 72): THREE.BufferGeometry {
  return lathe(profile, seg, PI / 2, PI).translate(K421.X0, 0, K421.ZC);
}

/** 자른 면(평면 z = z0) 다각형들을 한 지오메트리로 */
export function cutFace421(polys: V2[][], z0 = K421.ZC): THREE.BufferGeometry {
  return merge(polys.map((p) => polygonFace(p).translate(0, 0, z0)));
}

const cutFixed = (polys: V2[][], name: string): THREE.Mesh => named(mesh(cutFace421(polys), paint(K421.CUT)), name);
const cutMoving = (polys: V2[][], name: string): THREE.Mesh => named(mesh(cutFace421(polys), paint(K421.CUT_MOVE)), name);

/** 회전체 단면 프로파일의 한쪽(반지름 구간 × 높이 구간) 을 축 양쪽 사각 둘로 */
const sides = (rIn: number, rOut: number, y0: number, y1: number): V2[][] => {
  const x0 = K421.X0;
  return [rect(x0 - rOut, x0 - rIn, y0, y1), rect(x0 + rIn, x0 + rOut, y0, y1)];
};

// ───────────── 고정 껍데기 ─────────────

const FRONT = 0.398; // 상자 앞면 — 자른 면(z 0.40) 보다 0.002 뒤

/** 실린더(무쇠, 이름 cylinder) — 받침판 + 바닥 덮개·통 벽·머리를 한 회전체로. 자른 면 주홍 */
export function cylinder421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cylinderGroup';
  const prof: V2[] = [[0, 0.26], [0.65, 0.26], [0.65, 1.48], [0.335, 1.48], [0.335, 1.34], [0.555, 1.34], [0.555, 0.38], [0, 0.38]];
  const body = merge([boxG(-1.15, 0.35, 0.18, 0.26, -0.25, FRONT), halfLathe421(prof)]);
  g.add(named(mesh(body, castIron()), 'cylinder'));
  g.add(
    cutFixed(
      [
        rect(-1.15, 0.35, 0.18, 0.26),
        rect(K421.X0 - 0.65, K421.X0 + 0.65, 0.26, 0.38),
        ...sides(0.555, 0.65, 0.38, 1.34),
        ...sides(0.335, 0.65, 1.34, 1.48)
      ],
      'cylinderCut'
    )
  );
  return g;
}

/** 패킹 상자(무쇠, 이름 stuffingBox) — 머리 위 + 누름 덮개 */
export function stuffingBox421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'stuffingBoxGroup';
  const prof: V2[] = [[0.335, 1.48], [0.45, 1.48], [0.45, 1.6], [0.5, 1.6], [0.5, 1.66], [0.335, 1.66]];
  g.add(named(mesh(halfLathe421(prof, 64), castIron()), 'stuffingBox'));
  g.add(cutFixed([...sides(0.335, 0.45, 1.48, 1.6), ...sides(0.335, 0.5, 1.6, 1.66)], 'stuffingBoxCut'));
  return g;
}

/** 밸브 자리 덩이(무쇠, 이름 valveSeat) + 배기 덩이(exhaustBox) */
export function seatBlocks421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'seatGroup';
  g.add(named(mesh(boxG(0.18, 0.4, 0.26, 1.3, 0.16, FRONT), castIron()), 'valveSeat'));
  // 자른 면은 실린더 벽 자른 면(x ≤ 0.25) 과 겹치지 않게 x 0.25 부터
  g.add(cutFixed([rect(0.25, 0.4, 0.26, 1.3)], 'valveSeatCut'));
  g.add(named(mesh(boxG(0.4, 0.8, 0.26, 0.42, 0.16, FRONT), castIron()), 'exhaustBox'));
  g.add(cutFixed([rect(0.4, 0.8, 0.26, 0.42)], 'exhaustBoxCut'));
  return g;
}

/** 밸브 상자(무쇠, 이름 valveChest, 뒤 반쪽) — 벽 셋 + 막대 구멍 낸 위 벽·패킹 보스 + 뒷벽(밝은 회색) */
export function valveChest421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'valveChestGroup';
  const z0 = 0.2;
  const walls = merge([
    boxG(0.4, 0.72, 0.42, 0.46, z0, FRONT),
    boxG(0.68, 0.72, 0.46, 1.18, z0, FRONT),
    // 위 벽: 가운데(밸브 막대 자리 x 0.44 ~ 0.48)는 z 0.38 까지만 — 막대(반지름 0.018, 축 z 0.40) 구멍
    boxG(0.4, 0.44, 1.18, 1.22, z0, FRONT),
    boxG(0.48, 0.72, 1.18, 1.22, z0, FRONT),
    boxG(0.44, 0.48, 1.18, 1.22, z0, 0.38),
    // 패킹 보스(안내 막대 안쪽 면 0.425·0.495 사이)
    boxG(0.425, 0.44, 1.22, 1.28, 0.36, FRONT),
    boxG(0.48, 0.495, 1.22, 1.28, 0.36, FRONT),
    boxG(0.44, 0.48, 1.22, 1.28, 0.36, 0.38)
  ]);
  g.add(named(mesh(walls, castIron()), 'valveChest'));
  g.add(named(mesh(boxG(0.4, 0.72, 0.42, 1.22, 0.16, 0.2), paint(0x8a8f96, { roughness: 0.6 })), 'valveChestBack'));
  g.add(
    cutFixed(
      [
        rect(0.4, 0.72, 0.42, 0.46),
        rect(0.68, 0.72, 0.46, 1.18),
        rect(0.4, 0.44, 1.18, 1.22),
        rect(0.48, 0.72, 1.18, 1.22),
        rect(0.425, 0.44, 1.22, 1.28),
        rect(0.48, 0.495, 1.22, 1.28)
      ],
      'valveChestCut'
    )
  );
  return g;
}

/** 통로 띠 셋(짙은 남색, 이름 passages, z 0.403) — 서로 겹치지 않는 사각들 */
export function passages421(): THREE.Mesh {
  const polys: V2[][] = [
    // T(윗방)
    rect(0.175, 0.4, 0.96, 1.04),
    rect(0.175, 0.235, 1.04, 1.25),
    rect(0.155, 0.235, 1.25, 1.34),
    // B(아랫방)
    rect(0.175, 0.4, 0.8, 0.88),
    rect(0.175, 0.235, 0.45, 0.8),
    rect(0.155, 0.235, 0.38, 0.45),
    // X(배기)
    rect(0.3, 0.4, 0.64, 0.72),
    rect(0.3, 0.38, 0.36, 0.64),
    rect(0.3, 0.8, 0.28, 0.36)
  ];
  const m = mesh(cutFace421(polys, 0.403), paint(0x1d2633));
  m.castShadow = false;
  return named(m, 'passages');
}

function pipeMat(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  base.transparent = true;
  base.opacity = 0.6; // 지시선 대상이 되는 가장 옅은 값(0.6 미만은 대상에서 빠진다)
  base.depthWrite = false;
  base.side = THREE.DoubleSide;
  return base;
}

function xPipe(x0: number, x1: number, y: number, z: number, r: number, mat: THREE.Material, name: string): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), 28, 1, true).rotateZ(PI / 2).translate((x0 + x1) / 2, y, z);
  const m = mesh(geo, mat);
  m.castShadow = false;
  return named(m, name);
}

/** 들어오는 관(구리, 반투명) — 상자 오른쪽 벽을 지나 속에서 끝 */
export const steamInlet421 = (): THREE.Mesh => xPipe(0.66, 1.6, 1.0, 0.28, 0.045, pipeMat(copper()), 'steamInlet');
/** 배기 관(어두운 강, 반투명) — 배기 덩이에서 응축기로 */
export const exhaustPipe421 = (): THREE.Mesh => xPipe(0.8, 1.6, 0.32, 0.28, 0.045, pipeMat(darkSteel()), 'exhaustPipe');

/** 왼쪽 기둥·들보·베어링(무쇠, 한 메시 frame) — 한 윤곽을 압출, 베어링에 축 구멍 */
export function frame421(): THREE.Mesh {
  const outline: V2[] = [[-1.3, 0.18], [-1.18, 0.18], [-1.18, 2.53], [-0.5, 2.53], [-0.5, 2.36], [-0.3, 2.36], [-0.3, 2.65], [-1.3, 2.65]];
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(K421.O[0], K421.O[1], 0.052));
  return named(mesh(extrude(shape, 0.12, 0, 48).translate(0, 0, -0.14), castIron()), 'frame');
}

/** 밸브 막대 안내 막대 둘 + 위 덮개(무쇠, 고정) */
export function stemGuide421(): THREE.Mesh {
  const geo = merge([boxG(0.405, 0.425, 1.22, 1.66, 0.36, 0.44), boxG(0.495, 0.515, 1.22, 1.66, 0.36, 0.44), boxG(0.405, 0.515, 1.66, 1.69, 0.36, 0.44)]);
  return named(mesh(geo, castIron()), 'stemGuide');
}

// ───────────── 크랭크 · 편심 ─────────────

/** 크랭크 축(강철, 이름 crankShaft) — 원점 = O, 축 z. 팔 속(0.30)까지 */
export const crankShaft421 = (): THREE.Mesh => named(mesh(zRodG(0.05, -0.205, 0.3, 0.003, 32), steel()), 'crankShaft');

/** 크랭크 팔(강철, 이름 crankWeb) — 원점 = 축 O, +y 가 크랭크 핀 쪽. 한 윤곽(축 쪽 반지름 0.10, 핀 쪽 0.08, 팔 반폭 0.07) */
export function crankWeb421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crankWeb';
  const hw = 0.07;
  const yb = Math.sqrt(0.1 * 0.1 - hw * hw);
  const yt = 0.3 - Math.sqrt(0.08 * 0.08 - hw * hw);
  const aT = Math.atan2(yt - 0.3, hw);
  const aB = Math.atan2(yb, -hw);
  const s = new THREE.Shape();
  s.moveTo(hw, yb);
  s.lineTo(hw, yt);
  s.absarc(0, 0.3, 0.08, aT, PI - aT, false);
  s.lineTo(-hw, yb);
  s.absarc(0, 0, 0.1, aB, 2 * PI + Math.atan2(yb, hw), false);
  g.add(named(mesh(extrude(s, 0.06, 0, 32).translate(0, 0, 0.31), steel()), 'crankArm'));
  return g;
}

/** 크랭크 핀(크롬, 이름 crankPin) — 원점 = 핀 중심(그룹 로컬 (0, 0.30)), z 0.28 ~ 0.465 + 머리 0.465 ~ 0.48 */
export function crankPin421(): THREE.Mesh {
  const m = mesh(merge([zRodG(0.04, 0.28, 0.465, 0.002, 32), zRodG(0.06, 0.465, 0.48, 0.002, 32)]), chrome());
  m.position.set(0, K421.R, 0);
  return named(m, 'crankPin');
}

/** 편심판(강철, 이름 eccentric) — 로컬 중심 0.0595·(sin 48.53°, cos 48.53°) */
export function eccentric421(): THREE.Mesh {
  const m = mesh(zRodG(0.13, -0.035, 0.035, 0.003, 48), steel());
  m.position.set(K421.E * Math.sin(K421.GAMMA), K421.E * Math.cos(K421.GAMMA), 0);
  return named(m, 'eccentric');
}

/** 편심 띠(파랑, 이름 eccentricStrap, 원점 = E) + 편심 막대(eccentricRod, +x 쪽으로 길이 1.30) — 한 그룹으로 E 에 놓고 막대 방향으로 기울인다 */
export function eccentricLink421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'eccentricLink';
  const blue = paint(0x3f7fd0);
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.165, 0, 2 * PI, false);
  ring.holes.push(circlePath(0, 0, 0.132));
  g.add(named(mesh(extrude(ring, 0.06, 0, 48), blue), 'eccentricStrap'));
  // 막대: 띠 벽 속(0.15)에서 시작, 끝 눈(반지름 0.04, 구멍 0.022) 중심이 1.30. 두께는 띠보다 0.002 얇게(같은 면 겹침 방지)
  const L = K421.LE;
  const yEdge = 0.025;
  const xEdge = L - Math.sqrt(0.04 * 0.04 - yEdge * yEdge);
  const aE = Math.atan2(-yEdge, xEdge - L);
  const rod = new THREE.Shape();
  rod.moveTo(0.15, -yEdge);
  rod.lineTo(xEdge, -yEdge);
  rod.absarc(L, 0, 0.04, aE, -aE, false);
  rod.lineTo(0.15, yEdge);
  rod.closePath();
  rod.holes.push(circlePath(L, 0, 0.022));
  g.add(named(mesh(extrude(rod, 0.056, 0, 32), blue), 'eccentricRod'));
  return g;
}

/** 밸브 막대 핀(강철, 이름 stemPin) — 원점 = V 의 (x, y), z −0.04 ~ 0.445 */
export const stemPin421 = (): THREE.Mesh => named(mesh(zRodG(0.02, -0.04, 0.445, 0.002, 24), steel()), 'stemPin');

/** 크로스헤드(강철, 이름 stemHead) — 원점 = (0, y_s), x 0.43 ~ 0.49 */
export const stemHead421 = (): THREE.Mesh => named(mesh(boxG(0.43, 0.49, -0.05, 0.05, 0.36, 0.44), steel()), 'stemHead');

/** 밸브 막대(크롬, 이름 valveStem) — 원점 = (0, 1.04 + s), 위로 길이 0.3869 */
export function valveStem421(): THREE.Mesh {
  const len = K421.YMID - 1.09; // 0.3869 — 크로스헤드 바닥 y_s − 0.05 와 밸브 윗면 1.04 + s 사이(일정)
  const geo = lathe(rodProfile(0.018, 0, len, 0, 0), 24).translate(K421.XS, 0, K421.ZC);
  return named(mesh(geo, chrome()), 'valveStem');
}

/** 미끄럼 밸브(빨강, 이름 valve) — 원점 = 세계 원점, 위치 y = s. 단면 윤곽을 z 0.22 ~ 0.58 로 압출 */
export function valve421(): THREE.Mesh {
  const pts: V2[] = [[0.402, 0.56], [0.52, 0.56], [0.52, 1.04], [0.402, 1.04], [0.402, 0.96], [0.46, 0.96], [0.46, 0.72], [0.402, 0.72]];
  return named(mesh(extrude(shapeFrom(pts), 0.36, 0, 8).translate(0, 0, K421.ZC), paint(0xd8342c)), 'valve');
}

// ───────────── 피스톤 · 트렁크 · 피트먼 ─────────────

/** 피스톤·트렁크 그룹 pistonGroup — 위치 y = y_p. 안의 좌표는 높이 = 세계 y − y_p */
export function pistonGroup421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pistonGroup';
  const X0 = K421.X0;
  // 피스톤(놋쇠): 가운데 오목(반지름 0.12, 깊이 0.14)
  const pProf: V2[] = [[0, -0.1], [0.55, -0.1], [0.55, 0.08], [0.12, 0.08], [0.12, -0.06], [0, -0.06]];
  g.add(named(mesh(halfLathe421(pProf), brass()), 'piston'));
  g.add(
    cutMoving(
      [[[X0 - 0.55, -0.1], [X0 + 0.55, -0.1], [X0 + 0.55, 0.08], [X0 + 0.12, 0.08], [X0 + 0.12, -0.06], [X0 - 0.12, -0.06], [X0 - 0.12, 0.08], [X0 - 0.55, 0.08]]],
      'pistonCut'
    )
  );
  // 트렁크(놋쇠 밝게)
  const tm = brass();
  tm.emissive.setHex(0x332200);
  g.add(named(mesh(halfLathe421(tubeProfile(0.29, 0.33, 0.08, 1.16), 72), tm), 'trunk'));
  g.add(cutMoving(sides(0.29, 0.33, 0.08, 1.16), 'trunkCut'));
  // 핀 받침 뒤 귀 + 피스톤 핀(크롬, 원점 = 핀 중심)
  g.add(named(mesh(boxG(X0 - 0.05, X0 + 0.05, -0.06, 0.06, 0.27, 0.355), brass()), 'pistonLug'));
  const pin = mesh(zRodG(0.035, 0.27, 0.46, 0.002, 32), chrome());
  pin.position.set(X0, 0, 0);
  g.add(named(pin, 'pistonPin'));
  return g;
}

/** 피트먼(강철, 이름 pitman) — 원점 = 아래 눈 중심(피스톤 핀), +y 가 위 눈(크랭크 핀) 쪽, 길이 1.60 */
export function pitman421(): THREE.Mesh {
  const eye = (cy: number, outer: number, hole: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, cy, outer, 0, 2 * PI, false);
    s.holes.push(circlePath(0, cy, hole));
    return extrude(s, 0.08, 0, 32).translate(0, 0, K421.ZC);
  };
  const L = K421.L;
  const bar = new THREE.CylinderGeometry(0.035, 0.035, L - 0.1, 24).translate(0, L / 2, K421.ZC);
  const m = mesh(merge([eye(0, 0.06, 0.037), eye(L, 0.075, 0.042), bar]), steel());
  return named(m, 'pitman');
}

// ───────────── 증기 방 · 화살표 ─────────────

/** 증기 방(뒤 반쪽 회전체, 높이 1 — position.y·scale.y 로 늘임, 불투명도 0.6 = 이름표 대상) */
export function chambers421(): { top: THREE.Mesh; bottom: THREE.Mesh } {
  const mk = (name: string, prof: V2[]): THREE.Mesh => {
    const m = mesh(halfLathe421(prof, 64), ghost(0x2f3e55, 0.6));
    m.castShadow = false;
    m.receiveShadow = false;
    (m.material as THREE.Material).side = THREE.DoubleSide;
    return named(m, name);
  };
  return {
    top: mk('chamberTop', tubeProfile(0.335, 0.552, 0, 1)),
    bottom: mk('chamberBottom', rodProfile(0.552, 0, 1))
  };
}

export type ChamberMode = 'fresh' | 'exhaust' | 'expand';

/** 증기 방 색: 새 증기 = 흰(emissive 0.4), 배기 = 짙은 남색, 팽창 = 옅은 파랑 */
export function setChamber421(m: THREE.Mesh, mode: ChamberMode): void {
  const mat = m.material as THREE.MeshStandardMaterial;
  if (mode === 'fresh') {
    mat.color.setHex(0xffffff);
    mat.emissive.setHex(0xffffff);
    mat.emissiveIntensity = 0.4;
  } else if (mode === 'exhaust') {
    mat.color.setHex(0x2f3e55);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  } else {
    mat.color.setHex(0x9fc4ee);
    mat.emissive.setHex(0x9fc4ee);
    mat.emissiveIntensity = 0.15;
  }
  mat.opacity = 0.6;
}

/** 피스톤 방향 화살표(노랑, 이름 pistonArrow) — 원점 = 가운데, +y 를 가리킴(아래면 rotation.z = π) */
export function pistonArrow421(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pistonArrow';
  const mat = paint(0xf2b619);
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 16).translate(0, -0.06, 0), mat));
  g.add(mesh(new THREE.ConeGeometry(0.06, 0.12, 20).translate(0, 0.13, 0), mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}

// ───────────── 증기 점 ─────────────

const dotGeo = new THREE.SphereGeometry(0.03, 14, 10); // 판정: 0.022 는 정면 전체에서 잘 안 보여 키움(통로 폭 0.06~0.08 안)

/** 증기 점 n 개(한 길) — kind: 흰(새 증기) / 옅은 파랑(건너감) / 회색(배기) */
export function steamDots421(name: string, kind: 'white' | 'blue' | 'gray', n = 6): { group: THREE.Group; dots: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.name = name;
  const mat = kind === 'white' ? glow(0xffffff, 0.9) : kind === 'blue' ? glow(0x9fc4ee, 0.7) : paint(0xb8bcc2, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < n; k++) {
    const d = mesh(dotGeo, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    d.name = `${name}_${k}`;
    dots.push(d);
    g.add(d);
  }
  return { group: g, dots };
}

const frac = (x: number): number => x - Math.floor(x);

/** 점 위치: 점 k 의 비율 f = frac(0.5·t + k/n) 를 꺾은선 길이 비율로. 처음·끝 10% 에서 크기 0 → 1 → 0, 크기에 scale(열림 / 0.08) 곱함 */
export function moveDots421(dots: THREE.Mesh[], path: P3[], t: number, scale: number): void {
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  dots.forEach((d, k) => {
    const f = frac(0.5 * t + k / dots.length);
    const size = scale * Math.min(1, f / 0.1, (1 - f) / 0.1);
    if (size < 0.03) {
      d.visible = false;
      return;
    }
    d.visible = true;
    d.scale.setScalar(size);
    const s = f * len;
    let i = 1;
    while (i < cum.length - 1 && cum[i]! < s) i++;
    const u = cum[i]! > cum[i - 1]! ? (s - cum[i - 1]!) / (cum[i]! - cum[i - 1]!) : 0;
    const a = path[i - 1]!;
    const b = path[i]!;
    d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  });
}
