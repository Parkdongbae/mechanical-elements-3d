// 418 뷰캐넌·라이터의 미끄럼 밸브 전용 키트 — 상수 K418, 닫힌 식 자세(state418), 뒤 반쪽 단면 껍데기(실린더·밸브 자리·증기 상자),
// 매단 틀 판(세로 홈·호 홈), 막대 B·롤러 C·밸브·피스톤·증기 방·증기 점. 설계표 docs/mm507-sheets/418.md 의 치수·식 그대로.
// 크랭크 각 θ = (π/2)·t 하나만 시간표, 밸브 x_v = 0.15·sin θ, 피스톤 x_p = −0.40·cos θ.
import * as THREE from 'three';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;

export const K418 = {
  E: 0.15,
  RP: 0.4,
  L: 1.1,
  /** 롤러가 막대 위 핀에서 아래 핀 쪽으로 간 몫 = 0.70 / 1.10 */
  K: 0.7 / 1.1,
  YQ: 1.482,
  YSEAT: 1.2,
  YCYL: 0.62,
  OMEGA: PI / 2,
  PORTS: { L: [-0.45, -0.3] as V2, X: [-0.1, 0.1] as V2, R: [0.3, 0.45] as V2 },
  CUT: 0xd2552e
};

/** 호 D 가운데선(롤러 중심 자취) y(x) = 1.482 + 0.4·√(1.21 − (x/K)²) */
export const arcY418 = (x: number): number => K418.YQ + (1 - K418.K) * Math.sqrt(K418.L * K418.L - (x / K418.K) ** 2);

/** 설계표의 17 점(0.05 간격, x −0.40 ~ 0.40) */
export const ARC_PTS: V2[] = Array.from({ length: 17 }, (_, i) => {
  const x = -0.4 + 0.05 * i;
  return [x, arcY418(x)] as V2;
});

// ───────────── 닫힌 식 ─────────────

export interface State418 {
  theta: number;
  xv: number;
  xp: number;
  vp: number;
  yt: number;
  C: V2;
  /** 왼쪽 들임 = 오른쪽 배기 = max(0, x_v) */
  openL: number;
  /** 오른쪽 들임 = 왼쪽 배기 = max(0, −x_v) */
  openR: number;
  /** 1 = 왼쪽 방이 새 증기, −1 = 오른쪽 방, 0 = 둘 다 배기 */
  steamLeft: number;
}

export function state418(t: number): State418 {
  const { E, RP, L, K, YQ, OMEGA } = K418;
  const theta = OMEGA * t;
  const xv = E * Math.sin(theta);
  const xp = -RP * Math.cos(theta);
  const vp = RP * OMEGA * Math.sin(theta);
  const yt = YQ + Math.sqrt(L * L - xv * xv);
  const C: V2 = [K * xv, yt - K * (yt - YQ)];
  return {
    theta,
    xv,
    xp,
    vp,
    yt,
    C,
    openL: Math.max(0, xv),
    openR: Math.max(0, -xv),
    steamLeft: xv > 1e-9 ? 1 : xv < -1e-9 ? -1 : 0
  };
}

// ───────────── 도우미 ─────────────

const boxG = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** z 축 원기둥(로컬 y → +z) */
const zRodG = (r: number, z0: number, z1: number, c = 0, seg = 40): THREE.BufferGeometry => lathe(rodProfile(r, z0, z1, c, c), seg).rotateX(PI / 2);
/** x 축 원기둥 */
const xRodG = (r: number, x0: number, x1: number, c = 0, seg = 40): THREE.BufferGeometry => lathe(rodProfile(r, x0, x1, c, c), seg).rotateZ(-PI / 2);

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** 뒤 반쪽(z ≤ 0) 회전체 — 프로파일은 (반지름, x), 중심선 높이 y */
function halfLathe(profile: V2[], y: number, seg = 40): THREE.BufferGeometry {
  return lathe(profile, seg, PI / 2, PI).rotateZ(-PI / 2).translate(0, y, 0);
}

/** 자른 면(z 0) 사각형 하나 */
const cutRect = (x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry =>
  new THREE.ShapeGeometry(shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]));

const cutMat = (): THREE.MeshPhysicalMaterial => paint(K418.CUT);

/** 자른 면 메시들 합침(주홍) */
function cutMesh(geos: THREE.BufferGeometry[], name: string): THREE.Mesh {
  const m = mesh(merge(geos), cutMat());
  m.name = name;
  return m;
}

function shapeWithHoles(outline: V2[], holes: V2[][]): THREE.Shape {
  const s = shapeFrom(outline);
  holes.forEach((h) => s.holes.push(pathFrom(h)));
  return s;
}

/** 경기장꼴(세로 홈) 윤곽 — 반원 중심 (cx, y0)·(cx, y1), 반지름 r */
function stadiumPts(cx: number, y0: number, y1: number, r: number, n = 14): V2[] {
  const pts: V2[] = [[cx + r, y0], [cx + r, y1]];
  for (let i = 1; i < n; i++) {
    const a = (PI * i) / n;
    pts.push([cx + r * Math.cos(a), y1 + r * Math.sin(a)]);
  }
  pts.push([cx - r, y1], [cx - r, y0]);
  for (let i = 1; i < n; i++) {
    const a = PI + (PI * i) / n;
    pts.push([cx + r * Math.cos(a), y0 + r * Math.sin(a)]);
  }
  return pts;
}

/** 호 홈 윤곽 — 가운데선 ±hw 띠, 양 끝 반원 */
function arcSlotPts(hw: number, n = 40): V2[] {
  const xs = Array.from({ length: n + 1 }, (_, i) => -0.4 + (0.8 * i) / n);
  const normal = (x: number): V2 => {
    const e = 1e-5;
    const s = (arcY418(x + e) - arcY418(x - e)) / (2 * e);
    const l = Math.hypot(s, 1);
    return [-s / l, 1 / l];
  };
  const lower: V2[] = [];
  const upper: V2[] = [];
  for (const x of xs) {
    const nn = normal(x);
    const y = arcY418(x);
    lower.push([x - hw * nn[0], y - hw * nn[1]]);
    upper.push([x + hw * nn[0], y + hw * nn[1]]);
  }
  const pts: V2[] = [...lower];
  const nE = normal(xs[n]!);
  const aE = Math.atan2(nE[1], nE[0]);
  for (let i = 1; i < 12; i++) {
    const a = aE - PI + (PI * i) / 12;
    pts.push([xs[n]! + hw * Math.cos(a), arcY418(xs[n]!) + hw * Math.sin(a)]);
  }
  pts.push(...upper.reverse());
  const nS = normal(xs[0]!);
  const aS = Math.atan2(nS[1], nS[0]);
  for (let i = 1; i < 12; i++) {
    const a = aS + (PI * i) / 12;
    pts.push([xs[0]! + hw * Math.cos(a), arcY418(xs[0]!) + hw * Math.sin(a)]);
  }
  return pts;
}

// ───────────── 실린더·받침 발 ─────────────

/** 실린더(무쇠, 이름 cylinder, 뒤 반쪽): 통 + 뚜껑 둘 + 오른쪽 패킹 보스, 자른 면 주홍 */
export function cylinder418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cylinder';
  const y = K418.YCYL;
  const body = merge([
    halfLathe(tubeProfile(0.24, 0.3, -1.0, 1.0), y, 48),
    halfLathe(rodProfile(0.3, -1.06, -1.0), y, 48),
    halfLathe(tubeProfile(0.036, 0.3, 1.0, 1.06), y, 48),
    halfLathe(tubeProfile(0.036, 0.07, 1.05, 1.1), y, 24)
  ]);
  g.add(named(mesh(body, castIron()), 'cylinderBody'));
  g.add(
    cutMesh(
      [
        cutRect(-1.0, 1.0, 0.86, 0.92),
        cutRect(-1.0, 1.0, 0.32, 0.38),
        cutRect(-1.06, -1.0, 0.32, 0.92),
        cutRect(1.0, 1.06, 0.656, 0.92),
        cutRect(1.0, 1.06, 0.32, 0.584),
        cutRect(1.06, 1.1, 0.656, 0.69),
        cutRect(1.06, 1.1, 0.55, 0.584)
      ],
      'cylinderCut'
    )
  );
  return g;
}

/** 받침 발 둘(무쇠) — 위끝은 통 벽 속(반지름 0.292, 바깥 0.30 보다 0.008 안)을 따라 굽어 묻힘. 앞면은 자른 면보다 0.004 뒤 */
export function cylFeet418(): THREE.Mesh {
  const ytop = (u: number): number => 0.62 - Math.sqrt(0.292 * 0.292 - u * u);
  const pts: V2[] = [[0.004, 0.18], [0.2, 0.18]];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const u = 0.2 - (0.196 * i) / n;
    pts.push([u, ytop(u)]);
  }
  const mk = (xc: number): THREE.BufferGeometry => extrude(shapeFrom(pts), 0.16).rotateY(PI / 2).translate(xc, 0, 0);
  return named(mesh(merge([mk(-0.7), mk(0.7)]), castIron()), 'cylFeet');
}

// ───────────── 밸브 자리 덩이 · 통로 ─────────────

/** 밸브 자리 덩이(무쇠, 이름 seatBlock, 뒤 반쪽) — 윗면 y 1.20 이 밸브 자리 */
export function seatBlock418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'seatBlock';
  g.add(named(mesh(boxG(-0.98, 0.98, 0.9, 1.2, -0.22, -0.003), castIron()), 'seatBlockBody'));
  g.add(cutMesh([cutRect(-0.98, 0.98, 0.92, 1.2)], 'seatBlockCut'));
  return g;
}

/** 통로(짙은 남색, 이름 passages) — 자른 면 앞에 얇게 + 배기 구멍 원판 */
export function passages418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'passagesGroup';
  const z0 = 0.002;
  const z1 = 0.006;
  const left: THREE.BufferGeometry[] = [
    boxG(-0.45, -0.3, 1.01, 1.2, z0, z1),
    boxG(-0.95, -0.45, 1.01, 1.11, z0, z1),
    boxG(-0.95, -0.85, 0.84, 1.01, z0, z1)
  ];
  const right: THREE.BufferGeometry[] = [
    boxG(0.3, 0.45, 1.01, 1.2, z0, z1),
    boxG(0.45, 0.95, 1.01, 1.11, z0, z1),
    boxG(0.85, 0.95, 0.84, 1.01, z0, z1)
  ];
  g.add(named(mesh(merge([...left, ...right, boxG(-0.1, 0.1, 0.98, 1.2, z0, z1)]), paint(0x1d2633)), 'passages'));
  const hole = new THREE.CylinderGeometry(0.05, 0.05, 0.002, 32).rotateX(PI / 2).translate(0, 1.03, 0.007);
  g.add(named(mesh(hole, paint(0x0b0f16)), 'exhaustMouth'));
  return g;
}

// ───────────── 꺾인 관 ─────────────

function bentCurve(pts: THREE.Vector3[], bendR: number): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = pts[0]!.clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const d1 = b.clone().sub(a);
    const d2 = c.clone().sub(b);
    const r = Math.min(bendR, d1.length() * 0.49, d2.length() * 0.49);
    d1.normalize();
    d2.normalize();
    const p1 = b.clone().addScaledVector(d1, -r);
    const p2 = b.clone().addScaledVector(d2, r);
    path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    cur = p2;
  }
  path.add(new THREE.LineCurve3(cur, pts[pts.length - 1]!));
  return path;
}

function pipeMat(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  base.transparent = true;
  base.opacity = 0.6; // 지시선 대상이 되는 가장 옅은 값(0.6 미만은 대상에서 빠진다)
  base.depthWrite = false;
  base.side = THREE.DoubleSide;
  return base;
}

function pipeMesh(pts: [number, number, number][], r: number, bendR: number, mat: THREE.Material, name: string, extra: THREE.BufferGeometry[] = []): THREE.Mesh {
  const curve = bentCurve(
    pts.map((p) => new THREE.Vector3(...p)),
    bendR
  );
  const tube = new THREE.TubeGeometry(curve, 96, r, 16, false);
  // 속이 빈 관: 안쪽 면(뒤집음)을 더해 벽을 만든다 — 점이 관 속에 있어도 '박힘'이 아니다
  const inner = new THREE.TubeGeometry(curve, 96, r - 0.008, 16, false);
  const idx = inner.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  const nor = inner.getAttribute('normal');
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  const m = mesh(merge([tube, inner, ...extra]), mat);
  m.castShadow = false;
  return named(m, name);
}

/** 배기 관(어두운 강, 뒤로 빠져 왼쪽으로 가 위로 올라감) + 끝 나팔 */
export function exhaustPipe418(): THREE.Mesh {
  const flare = new THREE.CylinderGeometry(0.06, 0.03, 0.1, 24, 1, true).translate(-1.5, 2.35, -0.26);
  return pipeMesh(
    [[0, 1.03, -0.22], [0, 1.03, -0.26], [-1.5, 1.03, -0.26], [-1.5, 2.3, -0.26]],
    0.03,
    0.06,
    pipeMat(darkSteel()),
    'exhaustPipe',
    [flare]
  );
}

/** 증기 들어오는 관(구리, 상자 오른쪽 벽을 지나 안쪽에서 끝) */
export function steamInlet418(): THREE.Mesh {
  return pipeMesh([[1.75, 2.85, -0.1], [1.75, 2.2, -0.1], [0.7, 2.2, -0.1]], 0.05, 0.1, pipeMat(copper()), 'steamInlet');
}

// ───────────── 증기 상자 ─────────────

const OUT: V2[] = [[-0.85, 1.2], [0.85, 1.2], [0.85, 1.95], [0.45, 2.95], [-0.45, 2.95], [-0.85, 1.95]];
const WALL: V2[] = [
  [-0.85, 1.2], [-0.8, 1.2], [-0.8, 1.95], [-0.42, 2.9], [0.42, 2.9], [0.8, 1.95], [0.8, 1.2],
  [0.85, 1.2], [0.85, 1.95], [0.45, 2.95], [-0.45, 2.95], [-0.85, 1.95]
];

/** 증기 상자(이름 steamChest, 뒤 반쪽): 벽(무쇠) + 자른 면(주홍) + 뒷벽(밝은 회색) + 플랜지 판 둘 + 꼭대기 보스 */
export function steamChest418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'steamChest';
  // 벽: 뒷벽 안(z −0.22)에서 앞(z −0.003)까지
  const wall = extrude(shapeFrom(WALL), 0.217).translate(0, 0, -0.1115);
  g.add(named(mesh(wall, castIron()), 'chestWall'));
  const back = extrude(shapeFrom(OUT), 0.05).translate(0, 0, -0.225);
  g.add(named(mesh(back, paint(0x8a8f96, { roughness: 0.6 })), 'chestBack'));
  // 플랜지 판(벽 속으로 0.01 묻음)과 보스
  const flange = merge([boxG(-1.2, -0.84, 1.9, 1.98, -0.25, -0.003), boxG(0.84, 1.2, 1.9, 1.98, -0.25, -0.003), boxG(-0.1, 0.1, 2.94, 3.0, -0.1, -0.003)]);
  g.add(named(mesh(flange, castIron()), 'chestFlange'));
  g.add(
    cutMesh(
      [
        new THREE.ShapeGeometry(shapeFrom(WALL)),
        cutRect(-1.2, -0.85, 1.9, 1.98),
        cutRect(0.85, 1.2, 1.9, 1.98),
        cutRect(-0.1, 0.1, 2.95, 3.0)
      ],
      'chestCut'
    )
  );
  // 오른쪽 벽의 밸브 막대 패킹 보스(뒤 반쪽 관, 벽 속으로 0.02 묻음)
  const packing = mesh(halfLathe(tubeProfile(0.026, 0.06, 0.83, 1.0), 1.28, 32), castIron());
  g.add(named(packing, 'stemPacking'));
  g.add(cutMesh([cutRect(0.85, 1.0, 1.306, 1.34), cutRect(0.85, 1.0, 1.22, 1.254)], 'packingCut'));
  return g;
}

/** 조절 나사(강철, 이름 adjustScrew)와 너트 */
export function adjustScrew418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'adjustScrew';
  g.add(named(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 24).translate(0, 2.98, 0), steel()), 'screwRod'));
  const nut = new THREE.CylinderGeometry(0.06, 0.06, 0.058, 6).translate(0, 3.031, 0);
  g.add(named(mesh(nut, darkSteel()), 'adjustNut'));
  return g;
}

// ───────────── 매단 틀 ─────────────

const FRAME_OUT: V2[] = [[-0.12, 2.85], [0.12, 2.85], [0.12, 2.4], [0.5, 2.0], [0.5, 1.7], [-0.5, 1.7], [-0.5, 2.0], [-0.12, 2.4]];

/** 틀 판 한 장(세로 홈·호 홈 구멍) — z 중심 zc, 두께 0.03. ghost = true 면 반투명 앞 판 */
export function arcPlate418(ghostPlate: boolean): THREE.Mesh {
  const shape = shapeWithHoles(FRAME_OUT, [stadiumPts(0, 2.561, 2.599, 0.031), arcSlotPts(0.046)]);
  const geo = extrude(shape, 0.03).translate(0, 0, ghostPlate ? 0.085 : -0.085);
  const m = mesh(geo, ghostPlate ? ghost(0x6c7a89, 0.35) : paint(0x6c7a89, { roughness: 0.55 }));
  if (ghostPlate) m.castShadow = false;
  return named(m, ghostPlate ? 'arcPlateFront' : 'arcPlateBack');
}

/** 매단 틀 묶음(arcFrame) — 두 판 + 위 덩이 + 아래 간격 막대 둘 */
export function arcFrame418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'arcFrame';
  g.add(arcPlate418(false), arcPlate418(true));
  const blocks = merge([boxG(-0.12, 0.12, 2.8, 2.85, -0.075, 0.075), boxG(0.45, 0.49, 1.71, 1.75, -0.075, 0.075), boxG(-0.49, -0.45, 1.71, 1.75, -0.075, 0.075)]);
  g.add(named(mesh(blocks, paint(0x6c7a89, { roughness: 0.55 })), 'arcBlocks'));
  return g;
}

// ───────────── 막대 B · 핀 · 롤러 ─────────────

/** 막대 B(크롬) — 원점 = 위 눈, −y 가 아래 핀 쪽 */
export function rodB418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rodB';
  const eye = (cy: number, hole: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, cy, 0.05, 0, PI * 2, false);
    s.holes.push(circlePath(0, cy, hole));
    return extrude(s, 0.06, 0, 32);
  };
  const geo = merge([eye(0, 0.031), eye(-0.7, 0.021), eye(-1.1, 0.026), boxG(-0.03, 0.03, -0.665, -0.035, -0.028, 0.028), boxG(-0.03, 0.03, -1.065, -0.735, -0.028, 0.028)]);
  g.add(named(mesh(geo, chrome()), 'rodBBody'));
  return g;
}

/** 위 핀(강철): 세로 홈을 꿰뚫음, 양 끝 머리 */
export function topPin418(): THREE.Mesh {
  const geo = merge([zRodG(0.03, -0.1095, 0.1095, 0.002), zRodG(0.045, 0.1005, 0.1105, 0.001), zRodG(0.045, -0.1105, -0.1005, 0.001)]);
  return named(mesh(geo, steel()), 'topPin');
}

/** 롤러 C(놋쇠, 이름 rollerC) — 원점 = 롤러 축 C. 롤러 둘은 호 홈 속, 축(강철)은 앞뒤로 나옴 */
export function roller418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rollerC';
  const rolls = merge([zRodG(0.045, 0.071, 0.099, 0.002, 40), zRodG(0.045, -0.099, -0.071, 0.002, 40)]);
  g.add(named(mesh(rolls, brass()), 'rollerWheels'));
  const axle = merge([zRodG(0.02, -0.114, 0.114, 0.001, 24), zRodG(0.035, 0.105, 0.115, 0.001, 24), zRodG(0.035, -0.115, -0.105, 0.001, 24)]);
  g.add(named(mesh(axle, steel()), 'rollerAxle'));
  return g;
}

// ───────────── 밸브 · 밸브 막대 ─────────────

/** 밸브 A(빨강, 이름 valve) — 원점 = 밸브 바닥 가운데. 귀 둘 + 아래 핀(강철, bottomPin) 포함 */
export function valve418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'valve';
  const prof: V2[] = [[-0.45, 0], [-0.3, 0], [-0.3, 0.08], [0.3, 0.08], [0.3, 0], [0.45, 0], [0.45, 0.16], [-0.45, 0.16]];
  const red = paint(0xd8342c);
  g.add(named(mesh(extrude(shapeFrom(prof), 0.3), red), 'valveBody'));
  const earPts: V2[] = [[-0.06, 0.155], [0.06, 0.155], [0.06, 0.28]];
  for (let i = 1; i < 14; i++) {
    const a = (PI * i) / 14;
    earPts.push([0.06 * Math.cos(a), 0.28 + 0.06 * Math.sin(a)]);
  }
  earPts.push([-0.06, 0.28]);
  const ear = (zc: number): THREE.BufferGeometry => extrude(shapeWithHoles(earPts, [Array.from({ length: 20 }, (_, i) => [0.026 * Math.cos((2 * PI * i) / 20), 0.28 + 0.026 * Math.sin((2 * PI * i) / 20)] as V2)]), 0.03).translate(0, 0, zc);
  g.add(named(mesh(merge([ear(0.05), ear(-0.05)]), red), 'valveEars'));
  const pin = mesh(zRodG(0.025, -0.075, 0.075, 0.002, 24), steel());
  pin.position.set(0, 0.28, 0);
  g.add(named(pin, 'bottomPin'));
  return g;
}

/** 밸브 막대(강철, 이름 valveStem) — 원점 기준 x 0.44(밸브 속) ~ 1.55 + 이음쇠. 그룹 위치 x = x_v */
export function valveStem418(): THREE.Mesh {
  const geo = merge([xRodG(0.025, 0.44, 1.55, 0.002, 24).translate(0, 1.28, 0), boxG(1.55, 1.63, 1.23, 1.33, -0.04, 0.04)]);
  return named(mesh(geo, steel()), 'valveStem');
}

// ───────────── 피스톤 · 막대 · 증기 방 ─────────────

/** 피스톤(놋쇠, 이름 piston) — 원점 = (0, 0.62, 0), 위치 x = x_p */
export function piston418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'piston';
  g.position.set(0, K418.YCYL, 0);
  g.add(named(mesh(xRodG(0.235, -0.08, 0.08, 0.004, 48), brass()), 'pistonDisc'));
  const ring = (x: number): THREE.BufferGeometry => new THREE.TorusGeometry(0.235, 0.006, 8, 64).rotateY(PI / 2).translate(x, 0, 0);
  g.add(named(mesh(merge([ring(-0.04), ring(0.04)]), steel()), 'pistonRings'));
  return g;
}

/** 피스톤 막대(크롬, 이름 pistonRod) — 원점 = (0, 0.62, 0), 위치 x = x_p. 끝 눈 */
export function pistonRod418(): THREE.Mesh {
  const eye = new THREE.CylinderGeometry(0.04, 0.04, 0.05, 24).rotateX(PI / 2).translate(1.55, 0, 0);
  const m = mesh(merge([xRodG(0.035, 0.07, 1.55, 0.002, 24), eye]), chrome());
  m.position.set(0, K418.YCYL, 0);
  return named(m, 'pistonRod');
}

/** 증기 방 둘(뒤 반쪽 원기둥) — 단위 길이(x 0 ~ 1), position.x·scale.x 로 늘인다 */
export function chambers418(): { left: THREE.Mesh; right: THREE.Mesh } {
  const mk = (name: string, hole: boolean): THREE.Mesh => {
    const prof = hole ? tubeProfile(0.0375, 0.232, 0, 1) : rodProfile(0.232, 0, 1);
    const m = mesh(halfLathe(prof, K418.YCYL, 36), ghost(0x2f3e55, 0.45));
    m.castShadow = false;
    m.receiveShadow = false;
    (m.material as THREE.Material).side = THREE.DoubleSide; // 열린 앞쪽에서 뒤 반쪽의 안쪽 면이 보이게
    return named(m, name);
  };
  return { left: mk('chamberL', false), right: mk('chamberR', true) };
}

/** 증기 방의 색: 새 증기 = 밝은 흰 반투명, 배기 = 짙은 남색 반투명 */
export function setChamber418(m: THREE.Mesh, steam: boolean): void {
  const mat = m.material as THREE.MeshStandardMaterial;
  if (steam) {
    mat.color.setHex(0xffffff);
    mat.emissive.setHex(0xffffff);
    mat.emissiveIntensity = 0.5;
    mat.opacity = 0.35;
  } else {
    mat.color.setHex(0x2f3e55);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
    mat.opacity = 0.45;
  }
}

/** 피스톤 방향 화살표(노랑) — 원점 = 화살표 가운데, +x 를 가리킴(왼쪽이면 rotation.y = π) */
export function pistonArrow418(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pistonArrow';
  const mat = paint(0xf2b619);
  const shaft = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 16).rotateZ(-PI / 2).translate(-0.06, 0, 0), mat);
  const head = mesh(new THREE.ConeGeometry(0.06, 0.12, 20).rotateZ(-PI / 2).translate(0.15, 0, 0), mat);
  g.add(shaft, head);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}

// ───────────── 증기 점 ─────────────

export type P3 = [number, number, number];

export const PATHS: Record<'inPath' | 'admL' | 'admR' | 'exL' | 'exR', P3[]> = {
  inPath: [[1.75, 2.85, -0.1], [1.75, 2.2, -0.1], [0.7, 2.2, -0.1]],
  admL: [[-0.7, 1.4, 0.03], [-0.375, 1.24, 0.03], [-0.375, 1.06, 0.03], [-0.9, 1.06, 0.03], [-0.9, 0.84, 0.03], [-0.93, 0.7, 0.03]],
  admR: [[0.7, 1.4, 0.03], [0.375, 1.24, 0.03], [0.375, 1.06, 0.03], [0.9, 1.06, 0.03], [0.9, 0.84, 0.03], [0.93, 0.7, 0.03]],
  exR: [
    [0.93, 0.7, 0.03], [0.9, 0.84, 0.03], [0.9, 1.06, 0.03], [0.375, 1.06, 0.03], [0.375, 1.24, 0.03], [0.18, 1.25, 0.03], [0, 1.22, 0.03], [0, 1.03, 0.03],
    [0, 1.03, -0.26], [-1.5, 1.03, -0.26], [-1.5, 2.35, -0.26]
  ],
  exL: [
    [-0.93, 0.7, 0.03], [-0.9, 0.84, 0.03], [-0.9, 1.06, 0.03], [-0.375, 1.06, 0.03], [-0.375, 1.24, 0.03], [-0.18, 1.25, 0.03], [0, 1.22, 0.03], [0, 1.03, 0.03],
    [0, 1.03, -0.26], [-1.5, 1.03, -0.26], [-1.5, 2.35, -0.26]
  ]
};

const dotGeo = new THREE.SphereGeometry(0.022, 14, 10);

/** 증기 점 여섯(흰 = 새 증기 glow, 회색 = 배기) — 한 길에 6 개 */
export function steamDots418(name: string, white: boolean): { group: THREE.Group; dots: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.name = name;
  const mat = white ? glow(0xffffff, 0.9) : paint(0xb8bcc2, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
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

/** 점 위치: 점 k 의 비율 f = frac(0.6·t + k/6) 를 꺾은선 길이 비율로 놓음. 처음·끝 10% 에서 크기 0 → 1, 1 → 0. scale = 열림 몫(0 이면 숨김) */
export function moveDots418(dots: THREE.Mesh[], path: P3[], t: number, scale: number): void {
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  dots.forEach((d, k) => {
    const f = frac(0.6 * t + k / dots.length);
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
