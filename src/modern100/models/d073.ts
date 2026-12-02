// 073 택배 분류 컨베이어 — 모터로 도는 작은 바퀴 28개의 방향을 같은 길이의 팔과 막대 틀로 함께 틀어, 바퀴와 상자 사이의 마찰로 상자를 옆길로 보낸다.
// 설계표 docs/modern100-sheets/073.md · 식은 kit/k073.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 10.5 초). 주황 상자의 길은 만들 때 한 번 셈한 표를 읽는다.
// 좌표: 앞 +x, 옆길 쪽 +z. 받침과 상자는 rotation.y = −(각). 바퀴 받침 28개·바퀴 28개·팔·띠·롤러는 InstancedMesh 로 그린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, lathe, merge, mesh, tint, type V2 } from '../../models/parts/geom';
import { DEG, boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k073';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y_AXIS = v3(0, 1, 0);
const Z_AXIS = v3(0, 0, 1);
const ONE = v3(1, 1, 1);
const HALF_PI = Math.PI / 2;
/** 본 컨베이어 바깥 끝 롤러의 x, 벽·덮개의 바깥 끝 */
const X_BELT_IN = -2.135;
const X_BELT_OUT = 2.135;
const X_END = 2.205;

const COL = {
  belt: 0x46545f,
  steel: 0x9fb0bc,
  wall: 0x5d8fb0,
  cheek: 0x65737e,
  tunnel: 0x364754,
  scan: 0x3f5f78,
  red: 0xe03a2e,
  cover: 0xb9cbd6,
  pivot: 0x8196a4,
  edge: 0x718c9d,
  swivel: 0x2f7fd8,
  arm: 0xf2b619,
  rubber: 0x38434c,
  white: 0xf4f6f8,
  frame: 0xf08c1e,
  motor: 0x27446b,
  roller: 0x7b8b97,
  band: 0x2fae5a,
  laneWall: 0x5da78a,
  boxBlue: 0x6aa7dd,
  boxOrange: 0xe7a35a,
  tape: 0xe6d9b0
};

// ───────────── 모양 도우미 ─────────────
/** x–z 평면의 모양을 y0 ~ y1 로 압출 */
function slabXZ(shape: THREE.Shape, y0: number, y1: number, seg = 24): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: seg });
  g.rotateX(Math.PI / 2);
  g.translate(0, y1, 0);
  return g;
}
/** x–y 평면의 모양을 z0 ~ z1 로 압출 */
function slabXY(shape: THREE.Shape, z0: number, z1: number, seg = 24): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, z0);
  return g;
}
function rectShape(x0: number, x1: number, y0: number, y1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  return s;
}
function rectPath(x0: number, x1: number, y0: number, y1: number): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(x0, y0);
  p.lineTo(x1, y0);
  p.lineTo(x1, y1);
  p.lineTo(x0, y1);
  p.closePath();
  return p;
}
function polyShape(pts: V2[]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}
/** 양 끝이 둥근 막대(위에서 본 모양) */
function stadium(x0: number, x1: number, w: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(x1, 0, w, -HALF_PI, HALF_PI, false);
  s.absarc(x0, 0, w, HALF_PI, 3 * HALF_PI, false);
  s.closePath();
  return s;
}
/** 닫힌 납작한 띠: 두 롤러 중심 xa, xb · 높이 yc · 바깥 반지름 ro · 안 반지름 ri · z ±.30 */
function beltGeo(xa: number, xb: number, yc: number, ro: number, ri: number): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  outer.absarc(xb, yc, ro, -HALF_PI, HALF_PI, false);
  outer.absarc(xa, yc, ro, HALF_PI, 3 * HALF_PI, false);
  outer.closePath();
  const hole = new THREE.Path();
  hole.absarc(xb, yc, ri, -HALF_PI, HALF_PI, false);
  hole.absarc(xa, yc, ri, HALF_PI, 3 * HALF_PI, false);
  hole.closePath();
  outer.holes.push(hole);
  return slabXY(outer, -0.3, 0.3, 32);
}
const tinted = (geo: THREE.BufferGeometry, c: number): THREE.BufferGeometry => tint(geo, c);

/** 정점 색을 쓰는 재질 */
function vcMat(rough = 0.5, metal = 0.1): THREE.MeshPhysicalMaterial {
  const m = paint(0xffffff, { roughness: rough, metalness: metal });
  m.vertexColors = true;
  return m;
}

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 와 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

const noShadow = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = false;
  return m;
};

// ───────────── 납작한 화살표 ─────────────
interface FlatArrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  hl: number;
  put(ox: number, oy: number, oz: number, dx: number, dz: number, len: number): void;
}
function headGeo(hl: number, hw: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -hw / 2, 0, 0, hw / 2, hl, 0, 0], 3));
  g.computeVertexNormals();
  return g;
}
function shaftGeo(w: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 0.004, w);
  g.translate(0.5, 0, 0);
  return g;
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.5);
  m.depthTest = false;
  m.depthWrite = false;
  m.side = THREE.DoubleSide;
  return m;
}
function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
  setMM(o, { kind: 'arrow' });
}
function makeFlatArrow(name: string, color: number): FlatArrow {
  const grp = named(new THREE.Group(), name);
  const mat = arrowMat(color);
  const hl = 0.07;
  const shaft = noShadow(mesh(shaftGeo(0.022), mat));
  const head = noShadow(mesh(headGeo(hl, 0.07), mat));
  shaft.receiveShadow = head.receiveShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  markArrow(grp);
  return {
    grp,
    shaft,
    head,
    hl,
    put(ox, oy, oz, dx, dz, len): void {
      grp.position.set(ox, oy, oz);
      grp.rotation.y = -Math.atan2(dz, dx);
      shaft.scale.x = Math.max(0.001, len - hl);
      head.position.x = len - hl;
    }
  };
}

export default function buildD073(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.0));

  const matSteel = paint(COL.steel, { roughness: 0.4, metalness: 0.35 });
  const matBelt = paint(COL.belt, { roughness: 0.75, metalness: 0 });
  const matWall = paint(COL.wall, { roughness: 0.5, metalness: 0.05 });
  const matCheek = paint(COL.cheek, { roughness: 0.55, metalness: 0.1 });
  const matTunnel = paint(COL.tunnel, { roughness: 0.55, metalness: 0.05 });
  const matScan = paint(COL.scan, { roughness: 0.5, metalness: 0.1 });
  const matWindow = glow(COL.red, 0.9);
  const matCover = paint(COL.cover, { roughness: 0.5, metalness: 0.05 });
  const matPivot = paint(COL.pivot, { roughness: 0.5, metalness: 0.1 });
  const matEdge = paint(COL.edge, { roughness: 0.5, metalness: 0.1 });
  const matFrame = paint(COL.frame, { roughness: 0.45, metalness: 0.05 });
  const matMotor = paint(COL.motor, { roughness: 0.45, metalness: 0.2 });
  const matArm = paint(COL.arm, { roughness: 0.45, metalness: 0.05 });
  const matBand = paint(COL.band, { roughness: 0.6, metalness: 0 });
  matBand.side = THREE.DoubleSide;
  const matLaneWall = paint(COL.laneWall, { roughness: 0.5, metalness: 0.05 });
  const matVC = vcMat(0.5, 0.1);
  const matWhite = paint(COL.white, { roughness: 0.5, metalness: 0 });

  // 단계별로 보이고 숨기는 묶음
  const mainG = named(new THREE.Group(), 'mainG'); // 0·1단계: 본 컨베이어와 센서, 덮개
  const coverG = named(new THREE.Group(), 'coverG'); // 0·1단계: 덮개판·뒤쪽 안전벽·옆 막대
  const laneG = named(new THREE.Group(), 'lane'); // 0·1단계: 옆길
  const parcelG = named(new THREE.Group(), 'parcels'); // 0·1단계: 상자
  g.add(mainG, coverG, laneG, parcelG);
  laneG.position.set(-0.1338, 0, 0.2317);
  laneG.rotation.y = -30 * DEG;

  const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 본 컨베이어(들어오는 길·나가는 길) ─────────────
  // 설계표는 바깥 끝 롤러가 ±2.16 이지만 검사의 전시 영역(x ±2.2)에 맞추려고 ±2.135 로 안쪽으로 옮겼다(덮개·벽도 ±2.205)
  addMesh(mainG, beltGeo(X_BELT_IN, -0.86, 0.99, 0.06, 0.048), matBelt, 'beltIn');
  addMesh(mainG, beltGeo(0.5, X_BELT_OUT, 0.99, 0.06, 0.048), matBelt, 'beltOut');
  // 끝 롤러(띠 속, 띠의 안 반지름보다 아주 조금 작게)와 축
  addMesh(mainG, merge([X_BELT_IN, -0.86, 0.5, X_BELT_OUT].map((x) => cylGeo('z', 0.0475, -0.3, 0.3, x, 0.99, 24))), matSteel, 'beltRollers');
  addMesh(
    mainG,
    // 설계표는 x .50 롤러의 앞 축을 z .40 까지 내고 받침판(x .44~.86 · z .33~.39)과 다리로 받치지만, 옆길의 짧은 롤러 끝(z .33~.35)과 부딪혀
    // 앞 축을 edgeBar 뒤쪽 면(z .305)까지만 내어 거기에 기대게 하고 받침판과 앞쪽 다리는 뺐다
    merge([
      ...[X_BELT_IN, -0.86, X_BELT_OUT].map((x) => cylGeo('z', 0.02, -0.4, 0.4, x, 0.99, 16)),
      cylGeo('z', 0.02, -0.4, 0.305, 0.5, 0.99, 16)
    ]),
    matCheek,
    'beltCheeks'
  );
  {
    const legs: THREE.BufferGeometry[] = [];
    for (const x of [-2.05, -0.95, 0.65, 1.95]) {
      for (const z of [-0.36, 0.36]) {
        if (x === 0.65 && z > 0) continue;
        legs.push(boxGeo(x - 0.03, x + 0.03, 0.18, 0.88, z - 0.03, z + 0.03));
      }
    }
    addMesh(mainG, merge(legs), matCheek, 'mainLegs');
    addMesh(
      mainG,
      merge([
        boxGeo(-X_END, -0.8, 0.88, 1.13, -0.38, -0.34),
        boxGeo(0.44, X_END, 0.88, 1.13, -0.38, -0.34),
        boxGeo(-X_END, -0.8, 0.88, 1.13, 0.34, 0.38),
        boxGeo(0.86, X_END, 0.88, 1.13, 0.34, 0.38)
      ]),
      matWall,
      'mainWalls'
    );
  }
  // 덮개(들어오는 쪽·나가는 쪽): 옆판·윗판·바깥 끝 막음, 벽과 띄운 .02 는 작은 이음판
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -X_END : 1.7;
    const x1 = side < 0 ? -1.7 : X_END;
    const xe0 = side < 0 ? -X_END : X_END - 0.008;
    const xe1 = side < 0 ? -X_END + 0.008 : X_END;
    const lx0 = side < 0 ? -2.15 : 1.85;
    const lx1 = side < 0 ? -1.85 : 2.15;
    addMesh(
      mainG,
      merge([
        boxGeo(x0, x1, 0.88, 1.56, -0.44, -0.4),
        boxGeo(x0, x1, 0.88, 1.56, 0.4, 0.44),
        boxGeo(x0, x1, 1.52, 1.56, -0.44, 0.44),
        boxGeo(xe0, xe1, 0.88, 1.56, -0.44, 0.44),
        boxGeo(lx0, lx1, 0.95, 1.05, 0.38, 0.4),
        boxGeo(lx0, lx1, 0.95, 1.05, -0.4, -0.38)
      ]),
      matTunnel,
      side < 0 ? 'tunnelIn' : 'tunnelOut'
    );
  }
  // 읽는 센서
  addMesh(
    mainG,
    merge([
      boxGeo(-1.33, -1.27, 0.18, 1.78, 0.46, 0.5),
      boxGeo(-1.33, -1.27, 0.18, 1.78, -0.5, -0.46),
      boxGeo(-1.36, -1.24, 1.76, 1.82, -0.5, 0.5),
      boxGeo(-1.38, -1.22, 1.64, 1.76, -0.1, 0.1)
    ]),
    matScan,
    'scanner'
  );
  noShadow(addMesh(mainG, boxGeo(-1.34, -1.26, 1.636, 1.64, -0.06, 0.06), matWindow, 'scanWindow'));

  // 두 길의 흰 줄(0.21 간격, V 로 움직이고 윗면 양 끝 0.04 에서 크기가 0 ↔ 1)
  interface Stripes {
    im: THREE.InstancedMesh;
    xa: number;
    la: number;
    n: number;
  }
  const mkStripes = (name: string, xa: number, xb: number): Stripes => {
    const la = xb - xa;
    const n = Math.ceil(la / 0.21) + 1;
    const im = new THREE.InstancedMesh(boxGeo(-0.0175, 0.0175, 0, 0.0022, -0.26, 0.26), matWhite, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    mainG.add(im);
    return { im, xa, la, n };
  };
  const stripesIn = mkStripes('stripesIn', X_BELT_IN, -0.86);
  const stripesOut = mkStripes('stripesOut', 0.5, X_BELT_OUT);

  // ───────────── 옆길 ─────────────
  const lanes = K.laneRollers();
  const laneYc = K.YT - K.RL;
  const laneCos = Math.cos(K.LANE_ANG);
  {
    const cyl = tinted(cylGeo('z', K.RL, -0.5, 0.5, 0, 0, 32), COL.steel);
    const stripeG: THREE.BufferGeometry[] = [cyl];
    for (let k = 0; k < 2; k++) stripeG.push(tinted(boxGeo(K.RL - 0.002, K.RL + 0.0007, -0.006, 0.006, -0.5, 0.5).rotateZ(k * Math.PI), COL.white));
    // 검사기가 인스턴스 자리를 빼고 기본 모양만 보므로, 기본 모양을 실제 높이에 구워 두고 인스턴스에서 그만큼을 뺀다
    const laneGeo = merge(stripeG);
    laneGeo.translate(0, laneYc, 0);
    var laneRollerMesh = new THREE.InstancedMesh(laneGeo, matVC, lanes.length);
    laneRollerMesh.name = 'laneRollers';
    laneRollerMesh.frustumCulled = false;
    laneG.add(laneRollerMesh);
    // 얇은 축: 위쪽은 벽(n .34), 아래쪽은 벽(n −.34) 또는 짧은 롤러는 edgeBar(세계 z .324)까지
    const axles: THREE.BufferGeometry[] = [];
    for (const r of lanes) {
      const nAx = r.s >= 0.93 ? -0.34 : (0.324 - 0.2317 - 0.5 * r.s) / laneCos;
      axles.push(cylGeo('z', 0.012, Math.min(nAx, r.nLo), 0.34, r.s, laneYc, 12));
    }
    addMesh(laneG, merge(axles), matSteel, 'laneAxles');
    const wallUp = addMesh(laneG, boxGeo(-0.28, 2.3, 0.88, 1.13, 0.3, 0.34), matLaneWall, 'laneWallUp');
    addMesh(laneG, boxGeo(0.93, 2.3, 0.88, 1.13, -0.34, -0.3), matLaneWall, 'laneWallLow');
    addMesh(
      laneG,
      merge([boxGeo(0.92, 0.98, 0.18, 0.88, 0.29, 0.35), boxGeo(2.17, 2.23, 0.18, 0.88, 0.29, 0.35), boxGeo(0.92, 0.98, 0.18, 0.88, -0.35, -0.29), boxGeo(2.17, 2.23, 0.18, 0.88, -0.35, -0.29)]),
      matLaneWall,
      'laneLegs'
    );
    addMesh(
      laneG,
      merge([boxGeo(1.72, 2.3, 0.88, 1.56, 0.34, 0.38), boxGeo(1.72, 2.3, 0.88, 1.56, -0.38, -0.34), boxGeo(1.72, 2.3, 1.52, 1.56, -0.38, 0.38), boxGeo(2.28, 2.3, 0.88, 1.56, -0.38, 0.38)]),
      matTunnel,
      'laneTunnel'
    );
    addTip('tipLaneWall0', wallUp, 1.0, 1.04, 0.341);
    addTip('tipLaneWall1', wallUp, 0.4, 1.131, 0.32);
  }

  // ───────────── 바퀴밭 ─────────────
  const wheelHoles = (r: number): THREE.Path[] => {
    const hs: THREE.Path[] = [];
    for (const x of K.XS) for (const z of K.ZS) hs.push(circlePath(x, z, r));
    return hs;
  };
  {
    const cp = rectShape(-0.79, 0.43, -0.32, 0.305);
    cp.holes.push(...wheelHoles(0.064));
    addMesh(coverG, slabXZ(cp, 1.023, 1.035, 20), matCover, 'coverPlate');
    // 설계표는 y 1.00~1.13 이지만, 2단계에서 벽 뒤의 모터가 보이도록 막대가 지나는 구멍 위(.955)부터 벽을 덮개 묶음에 넣었다
    addMesh(coverG, boxGeo(-0.8, 0.44, 0.955, 1.13, -0.36, -0.32), matWall, 'guardBack');
    addMesh(
      coverG,
      merge([boxGeo(-0.56, 0.84, 0.98, 1.035, 0.305, 0.325), boxGeo(-0.57, -0.53, 0.18, 0.98, 0.307, 0.323), boxGeo(0.8, 0.84, 0.18, 0.98, 0.307, 0.323)]),
      matEdge,
      'edgeBar'
    );
  }
  const bedG = named(new THREE.Group(), 'bed');
  g.add(bedG);
  {
    const pp = rectShape(-0.79, 0.43, -0.32, 0.305);
    pp.holes.push(...wheelHoles(0.049));
    addMesh(bedG, slabXZ(pp, 0.885, 0.905, 20), matPivot, 'pivotPlate');
    // 뒤쪽 틀: 막대가 지나는 구멍
    const ws = polyShape([
      [-0.8, 0.6],
      [0.44, 0.6],
      [0.44, 0.955],
      [-0.055, 0.955],
      [-0.055, 0.91],
      [-0.145, 0.91],
      [-0.145, 0.955],
      [-0.8, 0.955]
    ]);
    addMesh(bedG, slabXY(ws, -0.36, -0.32), matWall, 'bedWall');
    // 앞쪽 틀: 띠가 보이는 창(위가 트임)과 롤러 축 구멍
    const fs = polyShape([
      [-0.8, 0.6],
      [0.44, 0.6],
      [0.44, 0.905],
      [0.2, 0.905],
      [0.2, 0.72],
      [0.1, 0.72],
      [0.1, 0.905],
      [-0.8, 0.905]
    ]);
    fs.holes.push(circlePath(-0.34, 0.74, 0.025));
    addMesh(bedG, slabXY(fs, 0.305, 0.325, 24), matWall, 'bedFront');
    const legs: THREE.BufferGeometry[] = [];
    for (const x of [-0.75, 0.39]) for (const z of [-0.34, 0.34]) legs.push(boxGeo(x - 0.03, x + 0.03, 0.18, 0.6, z - 0.03, z + 0.03));
    addMesh(bedG, merge(legs), matWall, 'bedLegs');
  }

  // 바퀴 받침(위 고리·아래 통·양 옆판·축·팔과 핀): 한 덩어리, 정점색
  const swivelGeo = ((): THREE.BufferGeometry => {
    const prof: V2[] = [
      [0.04, 0.865],
      [0.048, 0.865],
      [0.048, 0.905],
      [0.062, 0.905],
      [0.062, 0.925],
      [0.04, 0.925],
      [0.04, 0.865]
    ];
    const parts: THREE.BufferGeometry[] = [tinted(lathe(prof, 28), COL.swivel)];
    for (const s of [-1, 1]) {
      const z0 = s > 0 ? 0.02 : -0.026;
      const z1 = s > 0 ? 0.026 : -0.02;
      parts.push(tinted(boxGeo(-0.05, 0.05, 0.925, 0.935, z0, z1), COL.swivel));
      parts.push(tinted(boxGeo(-0.015, 0.015, 0.935, K.YW + 0.007, z0, z1), COL.swivel));
    }
    parts.push(tinted(cylGeo('z', 0.006, -0.0275, 0.0275, 0, K.YW, 12), COL.steel));
    parts.push(tinted(slabXZ(stadium(0.045, 0.08, 0.01), 0.91, 0.9255, 16), COL.arm));
    parts.push(tinted(cylGeo('y', 0.006, 0.9255, 0.948, 0.08, 0, 12), COL.arm));
    return merge(parts);
  })();
  const swivels = new THREE.InstancedMesh(swivelGeo, matVC, 28);
  swivels.name = 'swivels';
  swivels.frustumCulled = false;
  bedG.add(swivels);

  // 작은 바퀴 28개: 홈 있는 고무 바퀴(가운데 홈 r .030, 양쪽 테에 흰 줄 4개씩)
  const wheelGeo = ((): THREE.BufferGeometry => {
    const R = K.RW;
    const prof: V2[] = [
      [0.0065, -0.018],
      [R, -0.018],
      [R, -0.007],
      [0.03, -0.007],
      [0.03, 0.007],
      [R, 0.007],
      [R, 0.018],
      [0.0065, 0.018],
      [0.0065, -0.018]
    ];
    const tire = lathe(prof, 40);
    tire.rotateX(Math.PI / 2);
    const parts: THREE.BufferGeometry[] = [tinted(tire, COL.rubber)];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const z0 = s > 0 ? 0.008 : -0.017;
        const z1 = s > 0 ? 0.017 : -0.008;
        parts.push(tinted(boxGeo(R - 0.002, R + 0.0007, -0.007, 0.007, z0, z1).rotateZ(k * HALF_PI + Math.PI / 4), COL.white));
      }
    }
    const wg = merge(parts);
    wg.translate(0, K.YW, 0);
    return wg;
  })();
  const wheels = new THREE.InstancedMesh(wheelGeo, matVC, 28);
  wheels.name = 'miniWheels';
  wheels.frustumCulled = false;
  bedG.add(wheels);

  // 모터 든 롤러 7개(z −.32 ~ .305, 바퀴 홈마다 폭 .014 · r .030 의 홈, 흰 줄 4개)
  const ROLLER_ZC = -0.0075;
  const ROLLER_H = 0.3125;
  const rollerGeo = ((): THREE.BufferGeometry => {
    const prof: V2[] = [
      [0, -ROLLER_H],
      [0.045, -ROLLER_H]
    ];
    const edges: number[] = [-ROLLER_H];
    for (const z of K.ZS) {
      const c = z - ROLLER_ZC;
      prof.push([0.045, c - 0.007], [0.03, c - 0.007], [0.03, c + 0.007], [0.045, c + 0.007]);
      edges.push(c - 0.011, c + 0.011);
    }
    prof.push([0.045, ROLLER_H], [0, ROLLER_H]);
    edges.push(ROLLER_H);
    const body = lathe(prof, 36);
    body.rotateX(Math.PI / 2);
    const parts: THREE.BufferGeometry[] = [tinted(body, COL.roller)];
    for (let e = 0; e < edges.length; e += 2) {
      const a = edges[e]!;
      const b = edges[e + 1]!;
      if (b - a < 0.02) continue;
      for (let k = 0; k < 4; k++) parts.push(tinted(boxGeo(0.0445, 0.0458, -0.006, 0.006, a, b).rotateZ(k * HALF_PI), COL.white));
    }
    const rg = merge(parts);
    rg.translate(0, 0.74, 0);
    return rg;
  })();
  const driveRollers = new THREE.InstancedMesh(rollerGeo, matVC, 7);
  driveRollers.name = 'driveRollers';
  driveRollers.frustumCulled = false;
  bedG.add(driveRollers);
  // 앞 틀 구멍을 지나 밖으로 보이는 롤러 축 끝 덮개
  addMesh(bedG, cylGeo('z', 0.022, 0.305, 0.326, K.XS[2]!, 0.74, 20), paint(COL.roller, { roughness: 0.45, metalness: 0.2 }), 'rollerAxleCap');
  addTip('tipRollerCap', g, K.XS[2]!, 0.74, 0.327);

  // 동력 띠 28개: 둥근 고무 띠(관) 하나를 모두가 함께 쓴다. δ 가 바뀔 때만 정점을 고친다
  const TUBE_S = 8;
  const BN = 2 * K.BAND_N;
  const bandPos = new THREE.BufferAttribute(new Float32Array(BN * TUBE_S * 3), 3);
  bandPos.setUsage(THREE.DynamicDrawUsage);
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', bandPos);
  {
    const idx: number[] = [];
    for (let i = 0; i < BN; i++) {
      for (let m = 0; m < TUBE_S; m++) {
        const a = i * TUBE_S + m;
        const b = ((i + 1) % BN) * TUBE_S + m;
        const c = ((i + 1) % BN) * TUBE_S + ((m + 1) % TUBE_S);
        const d = i * TUBE_S + ((m + 1) % TUBE_S);
        idx.push(a, c, b, a, d, c);
      }
    }
    bandGeo.setIndex(idx);
  }
  const bandPts = new Float64Array(BN * 3);
  const tubeT = v3(0, 0, 0);
  const tubeN = v3(0, 0, 0);
  const tubeB = v3(0, 0, 0);
  const fillBand = (deltaRad: number): void => {
    K.bandPath(deltaRad, bandPts);
    const arr = bandPos.array as Float32Array;
    for (let i = 0; i < BN; i++) {
      const p0 = (i + BN - 1) % BN;
      const p1 = (i + 1) % BN;
      tubeT.set(bandPts[3 * p1]! - bandPts[3 * p0]!, bandPts[3 * p1 + 1]! - bandPts[3 * p0 + 1]!, bandPts[3 * p1 + 2]! - bandPts[3 * p0 + 2]!).normalize();
      tubeN.set(-tubeT.y, tubeT.x, 0).normalize();
      tubeB.crossVectors(tubeT, tubeN);
      for (let m = 0; m < TUBE_S; m++) {
        const th = (2 * Math.PI * m) / TUBE_S;
        const cs = Math.cos(th) * 0.005;
        const sn = Math.sin(th) * 0.005;
        const o = (i * TUBE_S + m) * 3;
        arr[o] = bandPts[3 * i]! + cs * tubeN.x + sn * tubeB.x;
        arr[o + 1] = bandPts[3 * i + 1]! + cs * tubeN.y + sn * tubeB.y;
        arr[o + 2] = bandPts[3 * i + 2]! + cs * tubeN.z + sn * tubeB.z;
      }
    }
    bandPos.needsUpdate = true;
    bandGeo.computeVertexNormals();
    bandGeo.computeBoundingSphere();
    bandGeo.computeBoundingBox();
  };
  fillBand(0);
  const bands = new THREE.InstancedMesh(bandGeo, matBand, 28);
  bands.name = 'driveBands';
  bands.frustumCulled = false;
  bedG.add(bands);
  {
    const m = new THREE.Matrix4();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) bands.setMatrixAt(i * 4 + j, m.makeTranslation(K.XS[i]!, 0, K.ZS[j]!));
    bands.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 7; i++) driveRollers.setMatrixAt(i, m.makeTranslation(K.XS[i]!, 0, ROLLER_ZC));
    driveRollers.instanceMatrix.needsUpdate = true;
  }
  addTip('tipBand', g, 0.17, 0.8, 0.23);

  // 막대 틀: 가로 막대 7개와 긴 막대 2개(i = 3 만 뒤로 길게), 팔 핀 29개의 구멍. 돌지 않고 작은 원을 그리며 옮겨진다
  const frameG = named(new THREE.Group(), 'frameG');
  bedG.add(frameG);
  {
    const xb = K.XS.map((x) => x + K.ARM);
    const outer = polyShape([
      [-0.591, -0.317],
      [xb[3]! - 0.011, -0.317],
      [xb[3]! - 0.011, -0.46],
      [xb[3]! + 0.011, -0.46],
      [xb[3]! + 0.011, -0.317],
      [0.391, -0.317],
      [0.391, 0.293],
      [-0.591, 0.293]
    ]);
    for (let k = 0; k < 6; k++) outer.holes.push(rectPath(xb[k]! + 0.011, xb[k + 1]! - 0.011, -0.301, 0.277));
    for (const x of xb) for (const z of K.ZS) outer.holes.push(circlePath(x, z, 0.0065));
    outer.holes.push(circlePath(xb[3]!, K.MOTOR[1], 0.0065));
    const fm = addMesh(frameG, slabXZ(outer, 0.927, 0.943, 16), matFrame, 'linkFrame');
    addTip('tipFrame', fm, 0.22, 0.944, 0.285);
  }

  // 방향 모터: 몸·축·선반(축 구멍), 같은 팔과 핀은 모터 축을 돈다
  {
    const sh = rectShape(-0.28, -0.08, -0.52, -0.36);
    sh.holes.push(circlePath(K.MOTOR[0], K.MOTOR[1], 0.02));
    addMesh(
      bedG,
      merge([cylGeo('y', 0.065, 0.69, 0.885, K.MOTOR[0], K.MOTOR[1], 32), cylGeo('y', 0.018, 0.885, 0.91, K.MOTOR[0], K.MOTOR[1], 16), slabXZ(sh, 0.885, 0.895, 16)]),
      matMotor,
      'steerMotor'
    );
  }
  const motorArmG = named(new THREE.Group(), 'motorArmG');
  motorArmG.position.set(K.MOTOR[0], 0, K.MOTOR[1]);
  bedG.add(motorArmG);
  addMesh(motorArmG, merge([slabXZ(stadium(0, K.ARM, 0.01), 0.91, 0.9255, 16), cylGeo('y', 0.006, 0.9255, 0.948, K.ARM, 0, 12)]), matArm, 'motorArm');
  addTip('tipMotor', g, K.MOTOR[0], 0.926, K.MOTOR[1]);
  // 0번 줄·3번 열 받침의 팔(받침을 따라 도는 지시선 끝)
  const armTipG = named(new THREE.Group(), 'armTipG');
  armTipG.position.set(K.XS[0]!, 0, K.ZS[3]!);
  bedG.add(armTipG);
  addTip('tipArm', armTipG, 0.07, 0.926, 0.007);
  // 바퀴 윗면의 지시선 끝(바퀴 윗면 가운데는 제자리)
  addTip('tipWheel0', g, K.XS[3]!, 1.0505, K.ZS[0]!);
  addTip('tipWheel1', g, K.XS[2]!, 1.0505, K.ZS[3]!);
  addTip('tipWheel2', g, K.XS[0]!, 1.0505, K.ZS[0]!);

  // 지시선 끝: 센서 앞면·앞벽·덮개 윗면
  addTip('tipScanner', g, -1.3, 1.72, 0.101);
  addTip('tipMainWall0', g, -1.15, 1.0, 0.381);
  addTip('tipMainWall1', g, -0.93, 1.131, 0.36);
  addTip('tipTunnelOut', g, 1.75, 1.561, -0.2);

  // ───────────── 상자 ─────────────
  const parcels: THREE.Group[] = [];
  for (let k = 0; k < 3; k++) {
    const h = K.PH[k]!;
    const pg = named(new THREE.Group(), `parcel${k}`);
    const body = tinted(rboxGeo(-K.PL / 2, K.PL / 2, 0, h, -K.PW / 2, K.PW / 2, 0.012, 0.004), k === 1 ? COL.boxOrange : COL.boxBlue);
    const tape = tinted(boxGeo(-0.2, 0.2, h - 0.001, h + 0.003, -0.035, 0.035), COL.tape);
    const label = tinted(boxGeo(-0.17, -0.04, h - 0.001, h + 0.003, 0.04, 0.14), COL.white);
    pg.add(named(mesh(merge([body, tape, label]), matVC), `parcelBody${k}`));
    parcelG.add(pg);
    parcels.push(pg);
  }
  // 센서의 빨간 빛: 센서 아래에서 상자 윗면까지 얇은 세모 띠(z = 0 면)
  const beamPos = new THREE.BufferAttribute(new Float32Array(9), 3);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', beamPos);
  beamGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const beamMat = glow(COL.red, 0.9);
  beamMat.side = THREE.DoubleSide;
  beamMat.transparent = true;
  beamMat.opacity = 0.7;
  const beam = noShadow(named(new THREE.Mesh(beamGeo, beamMat), 'scanLight'));
  beam.receiveShadow = false;
  beam.frustumCulled = false;
  beam.userData.noAO = true;
  setMM(beam, { kind: 'flow' });
  parcelG.add(beam);

  // ───────────── 화살표 ─────────────
  const boxWay = makeFlatArrow('boxWay', 0x20a464);
  const friction = makeFlatArrow('friction', 0xe03a2e);
  const wheelWay = makeFlatArrow('wheelWay', 0x20a464);
  const forwardPart = makeFlatArrow('forwardPart', 0x1267b4);
  const sidePart = makeFlatArrow('sidePart', 0xa8327d);
  g.add(boxWay.grp, friction.grp, wheelWay.grp, forwardPart.grp, sidePart.grp);
  // 28개 바퀴 위의 작은 초록 화살표(길이 .09, 폭만 절반)
  const SA_HL = 0.035;
  const smallShaft = new THREE.InstancedMesh(shaftGeo(0.011), arrowMat(0x20a464), 28);
  const smallHead = new THREE.InstancedMesh(headGeo(SA_HL, 0.035), arrowMat(0x20a464), 28);
  const smallArrows = named(new THREE.Group(), 'wheelArrows');
  for (const im of [smallShaft, smallHead]) {
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.renderOrder = 8;
    smallArrows.add(im);
  }
  smallShaft.name = 'wheelArrowShaft';
  smallHead.name = 'wheelArrowHead';
  markArrow(smallArrows);
  g.add(smallArrows);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: string | null;
    k: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '읽는 센서', pos: [-1.3, 2.05, -0.3], target: 'tipScanner', k: 0.7 },
    { stage: 0, text: '본 컨베이어', pos: [-1.15, 0.72, 0.95], target: 'tipMainWall0', k: 0.7 },
    { stage: 0, text: '방향 트는 바퀴', pos: [-0.1, 1.62, -0.75], target: 'tipWheel0', k: 0.7 },
    { stage: 0, text: '옆길 컨베이어', pos: [0.15, 0.8, 1.45], target: 'tipLaneWall0', k: 0.7 },
    { stage: 0, text: '나가는 덮개', pos: [1.2, 1.72, -0.75], target: 'tipTunnelOut', k: 0.7 },
    { stage: 1, text: '방향 트는 바퀴', pos: [-0.42, 1.1, 0.74], target: 'tipWheel1', k: 0.5 },
    { stage: 1, text: '옆길 컨베이어', pos: [0.05, 1.1, 1.0], target: 'tipLaneWall1', k: 0.5 },
    { stage: 1, text: '본 컨베이어', pos: [-0.98, 1.1, 0.5], target: 'tipMainWall1', k: 0.5 },
    { stage: 1, text: '상자가 가는 쪽', pos: [0, 1.5, 0], target: null, k: 0.45 },
    { stage: 1, text: '바닥의 마찰', pos: [0, 1.4, 0], target: null, k: 0.45 },
    { stage: 2, text: '방향 트는 바퀴', pos: [-0.72, 1.16, -0.45], target: 'tipWheel2', k: 0.32 },
    { stage: 2, text: '방향 팔', pos: [-0.8, 0.86, 0.4], target: 'tipArm', k: 0.32 },
    { stage: 2, text: '이어 주는 막대 틀', pos: [0.28, 0.86, 0.5], target: 'tipFrame', k: 0.32 },
    { stage: 2, text: '방향 모터', pos: [-0.22, 1.12, -0.72], target: 'tipMotor', k: 0.32 },
    { stage: 2, text: '모터 든 롤러', pos: [-0.42, 0.62, 0.5], target: 'tipRollerCap', k: 0.32 },
    { stage: 2, text: '동력 띠', pos: [0.1, 0.62, 0.46], target: 'tipBand', k: 0.32 },
    { stage: 2, text: '바퀴 윗면이 가는 쪽', pos: [0, 1.14, 0], target: null, k: 0.3 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${td.stage}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.position.set(...td.pos);
    w.scale.set(td.k, td.k, 1);
    tagRoot.add(w);
    wraps.push(w);
  }
  const tagWayIdx = TAGS.findIndex((t) => t.stage === 1 && t.text === '상자가 가는 쪽');
  const tagFricIdx = TAGS.findIndex((t) => t.stage === 1 && t.text === '바닥의 마찰');
  const tagTopIdx = TAGS.findIndex((t) => t.stage === 2 && t.text === '바퀴 윗면이 가는 쪽');

  // ───────────── 상태와 한 장면 ─────────────
  const table = K.buildTable();
  const pst = [K.newPState(), K.newPState(), K.newPState()];
  let tm = 0;
  let stage = 0;
  let manual = false;
  const ctl = { angle: 15 };
  let lastDelta = Number.NaN;
  let cNow = 0;
  let deltaNow = 0;
  const cur = { showWay: false, showFric: false, wayLen: 0, wayDx: 0, wayDz: 0, wayX: 0, wayZ: 0 };
  const mat = new THREE.Matrix4();
  const mNegWheel = new THREE.Matrix4().makeTranslation(0, -K.YW, 0);
  const mNegRoller = new THREE.Matrix4().makeTranslation(0, -0.74, 0);
  const mNegLane = new THREE.Matrix4().makeTranslation(0, -laneYc, 0);
  const qY = new THREE.Quaternion();
  const qZ = new THREE.Quaternion();
  const qT = new THREE.Quaternion();
  const pos = v3(0, 0, 0);
  const sc = v3(1, 1, 1);

  const setDelta = (deg: number): void => {
    if (Math.abs(deg - lastDelta) < 1e-9) return;
    lastDelta = deg;
    const dr = deg * DEG;
    const cd = Math.cos(dr);
    const sd = Math.sin(dr);
    qY.setFromAxisAngle(Y_AXIS, -dr);
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 4; j++) {
        mat.compose(pos.set(K.XS[i]!, 0, K.ZS[j]!), qY, ONE);
        swivels.setMatrixAt(i * 4 + j, mat);
        // 작은 초록 화살표: 바퀴 가운데에서 −.045 ~ +.045
        const ox = K.XS[i]! - 0.045 * cd;
        const oz = K.ZS[j]! - 0.045 * sd;
        mat.compose(pos.set(ox, 1.06, oz), qY, sc.set(0.055, 1, 1));
        smallShaft.setMatrixAt(i * 4 + j, mat);
        mat.compose(pos.set(ox + 0.055 * cd, 1.06, oz + 0.055 * sd), qY, ONE);
        smallHead.setMatrixAt(i * 4 + j, mat);
      }
    }
    sc.set(1, 1, 1);
    swivels.instanceMatrix.needsUpdate = true;
    smallShaft.instanceMatrix.needsUpdate = true;
    smallHead.instanceMatrix.needsUpdate = true;
    frameG.position.set(K.ARM * (cd - 1), 0, K.ARM * sd);
    motorArmG.rotation.y = -dr;
    armTipG.rotation.y = -dr;
    fillBand(dr);
    // 2단계의 큰 화살표
    wheelWay.put(-0.18, 1.09, 0, cd, sd, 0.36);
    const lf = 0.36 * cd;
    const ls = 0.36 * sd;
    forwardPart.grp.visible = stage === 2 && lf >= 0.05;
    sidePart.grp.visible = stage === 2 && ls >= 0.05;
    forwardPart.put(-0.18, 1.09, 0, 1, 0, Math.max(lf, 0.05));
    sidePart.put(-0.18 + lf, 1.09, 0, 0, 1, Math.max(ls, 0.05));
  };

  // 자동 ↔ 조작 전환은 0.45초 동안 부드럽게 잇는다(blend 0 = 자동 각, 1 = 조작 각). 정지 중에도 끝까지 가도록 자체 시계로 센다.
  // 조작 각은 2단계에서만 쓴다(0·1단계는 상자가 닿기 전에 틀고 지나간 뒤 되돌리는 시각표를 지켜야 한다).
  const BLEND_S = 0.45;
  let blend = 0;
  let blendWall = Number.NaN;
  let blendRaf = 0;
  let angS = ctl.angle;
  let disposed = false;
  const blendTarget = (): number => (manual && stage === 2 ? 1 : 0);
  const blendAdvance = (): void => {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = Number.isNaN(blendWall) ? 0 : Math.min(0.1, Math.max(0, (now - blendWall) / 1000));
    blendWall = now;
    const tg = blendTarget();
    if (blend < tg) blend = Math.min(tg, blend + dt / BLEND_S);
    else if (blend > tg) blend = Math.max(tg, blend - dt / BLEND_S);
    // 조작 값을 바꿀 때(단추)도 한 번에 옮겨 가지 않게 30°를 0.45초에 가는 빠르기로 따라간다. 자동일 때는 조작 값에 맞춰 둔다
    if (blend === 0 && tg === 0) angS = ctl.angle;
    else if (angS < ctl.angle) angS = Math.min(ctl.angle, angS + (30 * dt) / BLEND_S);
    else if (angS > ctl.angle) angS = Math.max(ctl.angle, angS - (30 * dt) / BLEND_S);
  };
  const blendBusy = (): boolean => blend !== blendTarget() || (blendTarget() === 1 && angS !== ctl.angle);
  const blendKick = (): void => {
    if (blendRaf !== 0 || disposed || typeof requestAnimationFrame === 'undefined') return;
    blendWall = performance.now();
    const loop = (): void => {
      blendRaf = 0;
      if (disposed) return;
      blendAdvance();
      apply();
      if (blendBusy()) blendRaf = requestAnimationFrame(loop);
    };
    blendRaf = requestAnimationFrame(loop);
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cNow = c;
    const dAuto = K.deltaDeg(c);
    const bw = blend * blend * (3 - 2 * blend);
    const dUse = dAuto + (angS - dAuto) * bw;
    deltaNow = dUse;    setDelta(dUse);
    const dr = dUse * DEG;

    // 바퀴와 롤러는 제 축으로 돈다(무늬가 90° 마다 되풀이되므로 접어서 돌린다)
    const a4 = K.mod((K.V * tm) / K.RW, HALF_PI);
    qZ.setFromAxisAngle(Z_AXIS, -a4);
    qY.setFromAxisAngle(Y_AXIS, -dr);
    qT.copy(qY).multiply(qZ);
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 4; j++) wheels.setMatrixAt(i * 4 + j, mat.compose(pos.set(K.XS[i]!, K.YW, K.ZS[j]!), qT, ONE).multiply(mNegWheel));
      driveRollers.setMatrixAt(i, mat.compose(pos.set(K.XS[i]!, 0.74, ROLLER_ZC), qZ, ONE).multiply(mNegRoller));
    }
    wheels.instanceMatrix.needsUpdate = true;
    driveRollers.instanceMatrix.needsUpdate = true;
    // 옆길 롤러
    const a2 = K.mod((K.V * tm) / K.RL, Math.PI);
    qZ.setFromAxisAngle(Z_AXIS, -a2);
    for (let k = 0; k < lanes.length; k++) {
      const r = lanes[k]!;
      laneRollerMesh.setMatrixAt(k, mat.compose(pos.set(r.s, laneYc, (r.nLo + r.nHi) / 2), qZ, sc.set(1, 1, r.nHi - r.nLo)).multiply(mNegLane));
    }
    sc.set(1, 1, 1);
    laneRollerMesh.instanceMatrix.needsUpdate = true;
    // 두 길의 흰 줄
    const off = K.mod(K.V * tm, 0.21);
    qT.identity();
    for (const st of [stripesIn, stripesOut]) {
      for (let j = 0; j < st.n; j++) {
        const s = off + 0.21 * j;
        const f = Math.max(0, Math.min(1, s / 0.04, (st.la - s) / 0.04));
        mat.compose(pos.set(st.xa + s, K.YT, 0), qT, sc.set(f, 1, 1));
        st.im.setMatrixAt(j, mat);
      }
      st.im.instanceMatrix.needsUpdate = true;
    }
    sc.set(1, 1, 1);

    // 상자
    for (let k = 0; k < 3; k++) {
      const p = pst[k]!;
      K.parcelState(k, tm, table, p);
      parcels[k]!.visible = p.vis;
      parcels[k]!.position.set(p.x, K.YT, p.z);
      parcels[k]!.rotation.y = -p.a;
    }
    // 센서의 빨간 빛
    let beamOn = false;
    for (let k = 0; k < 3; k++) {
      const p = pst[k]!;
      if (p.vis && p.x >= -1.51 && p.x <= -1.09) {
        const top = K.YT + K.PH[k]! + 0.005;
        beamPos.setXYZ(0, -1.3, 1.634, 0);
        beamPos.setXYZ(1, -1.42, top, 0);
        beamPos.setXYZ(2, -1.18, top, 0);
        beamPos.needsUpdate = true;
        beamOn = true;
      }
    }
    beam.visible = beamOn;

    // 1단계: 상자가 가는 쪽(초록)과 바닥의 마찰(빨강)
    let wayK = -1;
    for (const k of [1, 0, 2]) {
      const p = pst[k]!;
      if (p.vis && p.x > -0.85 && p.x < 0.52) {
        wayK = k;
        break;
      }
    }
    cur.showWay = stage === 1 && wayK >= 0;
    boxWay.grp.visible = cur.showWay;
    if (wayK >= 0) {
      const p = pst[wayK]!;
      const sp = Math.hypot(p.vx, p.vz);
      cur.wayLen = (0.46 * sp) / K.V;
      cur.wayDx = p.vx / sp;
      cur.wayDz = p.vz / sp;
      cur.wayX = p.x;
      cur.wayZ = p.z;
      boxWay.put(p.x, 1.4, p.z, cur.wayDx, cur.wayDz, cur.wayLen);
    }
    const p1 = pst[1]!;
    const fm = Math.hypot(p1.fx, p1.fz);
    cur.showFric = stage === 1 && p1.vis && fm / K.MU_G > 0.15;
    friction.grp.visible = cur.showFric;
    if (cur.showFric) friction.put(p1.x, 1.065, p1.z, p1.fx / fm, p1.fz / fm, (0.4 * fm) / K.MU_G);

    // 이름표
    const cd = Math.cos(dr);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.stage === stage;
    if (stage === 1) {
      wraps[tagWayIdx]!.visible = cur.showWay;
      wraps[tagFricIdx]!.visible = cur.showFric;
      if (cur.showWay) {
        const ex = cur.wayX + cur.wayDx * cur.wayLen;
        const ez = cur.wayZ + cur.wayDz * cur.wayLen;
        wraps[tagWayIdx]!.position.set(ex + (ex > 0.7 ? -0.2 : 0.12), 1.4 + 0.12, ez - 0.18);
      }
      if (cur.showFric) wraps[tagFricIdx]!.position.set(p1.x - 0.02, 1.4, p1.z + (0.4 * p1.fz) / K.MU_G + 0.24);
    }
    // 설계표는 z = .36 sinδ − .22 이지만 30° 에서 파란 화살표 끝을 덮어서 z 를 −.22 로 고정했다
    if (stage === 2) wraps[tagTopIdx]!.position.set(-0.18 + 0.36 * cd + 0.06, 1.14, -0.22);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const s2 = stage === 2;
    mainG.visible = !s2;
    coverG.visible = !s2;
    laneG.visible = !s2;
    parcelG.visible = !s2;
    smallArrows.visible = s2;
    wheelWay.grp.visible = s2;
    forwardPart.grp.visible = s2;
    sidePart.grp.visible = s2;
    if (!s2) {
      boxWay.grp.visible = false;
      friction.grp.visible = false;
    }
    lastDelta = Number.NaN;
    apply();
    if (blendBusy()) blendKick();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const principle = [
    '바퀴는 늘 모터로 돌아요. 바퀴의 방향을 바꾸면 윗면이 가는 쪽도 바뀌어서, 상자를 다른 길로 보낼 수 있어요.',
    '상자의 앞쪽이 먼저 바퀴에 닿는 동안 앞과 뒤의 마찰 방향이 달라 몸이 조금 돌아요. 상자 전체가 바퀴와 옆길에 놓이면 모두 같은 빠르기라서 더 돌거나 미끄러지지 않아요.',
    '팔의 길이와 방향이 모두 같아요. 막대 틀이 돌지 않고 작은 원을 그리며 옮겨져 모든 바퀴가 같은 각으로 돌아요. 앞쪽 몫과 옆쪽 몫은 화살표를 나눈 값이라서, 두 퍼센트를 더하면 100%가 되는 것은 아니에요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const dd = deltaNow;
    const dr = dd * DEG;
    if (stage < 2) {
      out.push({ label: '바퀴 각도', value: `${Math.round(dd)}°` });
      out.push({ label: '지금', value: K.nowText(cNow) });
      out.push({ label: '각도 조작', value: '이 단계에서는 쓰이지 않아요. 상자가 닿기 전에 바퀴를 틀고 지나간 뒤 되돌리는 시각을 지켜야 상자가 안전하게 가요. 각도는 「함께 트는 바퀴」 단계에서 바꿔 보세요.' });
    }
    if (stage === 1) {
      const p = pst[1]!;
      if (p.vis) {
        out.push({ label: '주황 상자의 몸이 돈 각', value: `${((p.a * 180) / Math.PI).toFixed(1)}°` });
        out.push({ label: '주황 상자가 가는 쪽', value: `${Math.round((Math.atan2(p.vz, p.vx) * 180) / Math.PI)}°` });
      }
    }
    if (stage === 2) {
      out.push({ label: '모든 바퀴의 각', value: `${Math.round(dd)}°` });
      out.push({ label: '앞으로 가는 몫(파랑)', value: `${Math.round(100 * Math.cos(dr))}%` });
      out.push({ label: '옆으로 가는 몫(자주)', value: `${Math.round(100 * Math.sin(dr))}%` });
      out.push({ label: '막대 틀이 옆으로 간 거리(모형)', value: `${(8 * Math.sin(dr)).toFixed(1)}칸` });
    }
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '도는 바퀴와 띠 사이에 손이나 옷, 머리카락이 끼일 수 있어요. 만지거나 올라가지 마세요. 긴 머리를 묶고 작업하는 사람의 안내를 따라요. 고치거나 청소하는 사람은 먼저 전기를 끊고 켜지 못하게 잠가요.' });
    if (stage === 0) out.push({ label: '메모', value: '빠르기는 실제 1.5 m/s로 정하고 약 3배 느리게 보여요. 상자의 간격은 바퀴를 틀고 되돌릴 수 있게 두었어요. 덮개 속에서 다음 상자가 이어져요.' });
    else if (stage === 1)
      out.push({
        label: '메모',
        value: '빠르기는 실제 1.5 m/s로 정하고 약 3배 느리게 보여요. 상자의 간격은 바퀴를 틀고 되돌릴 수 있게 두었어요. 덮개 속에서 다음 상자가 이어져요. 무게가 고르게 걸리고 마찰이 어느 정도 있다고 보아 상자가 약 11.5° 돌아요. 실제 각은 상자, 바퀴와 트는 때에 따라 달라요.'
      });
    else out.push({ label: '메모', value: '상자와 덮개판, 뒤쪽 안전벽을 떼어 냈어요. 화살표는 힘이 아니라 바퀴 윗면의 빠르기예요.' });
    out.push({ label: '메모', value: '작은 바퀴의 높이는 늘 같아요. 바퀴가 올라왔다 내려가거나, 톱니 막대로 방향을 트는 제품도 있어요. 부품은 크게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '상자 나누기', hint: '센서가 주황 상자를 읽은 다음 무엇이 바뀌나요? 앞뒤 상자는 어느 길로 가나요?', view: { pos: [0.28, 4.25, 5.6], target: [0, 0.85, 0.28] } },
      { id: 'divert', label: '옆길로 보내기', hint: '초록은 상자가 가는 쪽이에요. 테이프를 보면 상자의 몸은 길보다 적게 돌아요.', view: { pos: [-0.02, 2.95, 2.5], target: [-0.02, 1.0, 0.18] } },
      { id: 'steer', label: '함께 트는 바퀴', hint: '각도를 바꿔 보세요. 같은 길이의 팔이 막대 틀에 이어져 모든 바퀴가 나란히 돌아요.', view: { pos: [0.1, 2.2, 1.55], target: [-0.18, 0.88, -0.02] } }
    ],
    setStage,
    controls: [{ id: 'angle', label: '바퀴 각도 (곧은 길에서 튼 각)', min: 0, max: 30, step: 5, value: 15, unit: '°' }],
    presets: [
      { label: '곧게', values: { angle: 0 } },
      { label: '반만', values: { angle: 15 } },
      { label: '옆길로', values: { angle: 30 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'angle') return;
      manual = true;
      ctl.angle = Math.max(0, Math.min(30, v));
      apply();
      blendKick();
    },
    resetControls(): void {
      manual = false;
      ctl.angle = 15;
      apply();
      blendKick();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      blendAdvance();
      apply();
    },
    view: { pos: [0.28, 4.25, 5.6], target: [0, 0.85, 0.28] },
    dispose(): void {
      disposed = true;
      if (blendRaf !== 0 && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(blendRaf);
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      bandGeo.dispose();
    }
  };
}
