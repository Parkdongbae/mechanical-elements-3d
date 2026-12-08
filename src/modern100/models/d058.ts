// 058 짐 쌓는 로봇의 나란한 팔 — 돌림대의 고정 핀 → 아래쪽 막대 → 관절 세모판 → 위쪽 막대 → 손목 판으로 방향이 이어져 두 팔이 움직여도 손목이 늘 수평이다.
// 설계표 docs/modern100-sheets/058.md · 식은 kit/k058.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15초). 조작은 1단계의 두 팔 각.
// 좌표: 돌림대 그룹(turn)의 로컬은 +x 가 팔을 뻗는 쪽, y 가 위, +z 가 보조 막대와 모터가 있는 쪽. 관절 세모판과 손목 판은 위치만 옮기고 회전하지 않는다.
// 크기: 어떤 제품의 치수가 아닌 설명 모형(0·1단계 같은 크기, 2단계는 0.62 배). 보조 막대와 관절판을 크게 그렸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k058';

const DEG = K.DEG;
const PI = Math.PI;
const MAGENTA = 0xc92a5b;
const NAVY = 0x1f3f78;
const SKY = 0x1ba6d8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 원 여럿을 감싸는 볼록 껍질(원마다 n 점) */
function hullShape(circles: readonly (readonly [number, number, number])[], n = 32): THREE.Shape {
  const pts: V2[] = [];
  for (const [cx, cy, r] of circles) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * PI;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: V2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return shapeFrom([...lower, ...upper]);
}

/** 돌림대 옆판의 윤곽(A 둘레 r 0.14 와 P 둘레 r 0.06 을 합침. 뒤판은 P 의 원을 뺌) */
function sideShape(withP: boolean): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.26, 0.46);
  s.lineTo(0.24, 0.46);
  s.lineTo(0.24, K.A_Y);
  s.absarc(K.A_X, K.A_Y, 0.14, 0, PI, false);
  if (withP) {
    s.lineTo(K.A_X + K.P_VEC[0] + 0.06, K.A_Y);
    s.absarc(K.A_X + K.P_VEC[0], K.A_Y, 0.06, 0, PI, false);
  } else {
    s.lineTo(-0.26, K.A_Y);
  }
  s.closePath();
  s.holes.push(circlePath(K.A_X, K.A_Y, 0.038));
  return s;
}

// ───────────── 화살표 ─────────────
function finishArrow(grp: THREE.Group): void {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
}
/** 모터가 팔을 돌리는 쪽을 보이는 둥근 화살표(중심 반지름 0.19, 100°~170°). ccw = 각이 커지는 쪽 */
function makeTurnArrow(name: string, color: number, ccw: boolean): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const R = 0.19;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = (100 + (70 * i) / 24) * DEG;
    pts.push(v3(R * Math.cos(a), R * Math.sin(a), 0));
  }
  const arc = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 8, false), m);
  arc.name = `${name}Arc`;
  const te = (ccw ? 170 : 100) * DEG;
  const dx = ccw ? -Math.sin(te) : Math.sin(te);
  const dy = ccw ? Math.cos(te) : -Math.cos(te);
  const head = mesh(new THREE.ConeGeometry(0.035, 0.07, 16), m);
  head.name = `${name}Head`;
  head.position.set(R * Math.cos(te) + dx * 0.035, R * Math.sin(te) + dy * 0.035, 0);
  head.rotation.z = Math.atan2(dy, dx) - PI / 2;
  grp.add(arc, head);
  finishArrow(grp);
  grp.visible = false;
  return grp;
}

export default function buildD058(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.8));

  // ───────────── 재질 ─────────────
  const matPed = paint(0x627889);
  const matTable = paint(0xa7b8c3);
  const matSide = paint(0x7890a2);
  const matBlue = paint(0x2f7fd8);
  const matOrange = paint(0xf08c1e);
  const matYellow = paint(0xf2c230);
  const matRod = paint(0x2fae5a);
  const matSteel = steel();
  const matLowMotor = paint(0x285887);
  const matUpMotor = paint(0xa95d20);
  const matGripMotor = paint(0x627889);
  const matGripTurn = paint(0x9ba9b4);
  const matGrip = paint(0x536a7a);
  const matBox = paint(0xd7a669, { roughness: 0.7, metalness: 0 });
  const matTape = paint(0x8a5a2e, { roughness: 0.7, metalness: 0 });
  const matStandTop = paint(0x758b9b);
  const matFixedBox = paint(0xb67c4c, { roughness: 0.7, metalness: 0 });
  const matLoad = paint(0x8c6240);
  const matMag = paint(MAGENTA);
  const matNavy = paint(NAVY);
  const matSky = paint(SKY);

  // ───────────── 로봇 한 대(full = 보조 막대와 세모판이 있음, 아니면 손목을 위 팔에 고정한 비교용) ─────────────
  interface Robot {
    root: THREE.Group;
    pedG: THREE.Group;
    turn: THREE.Group;
    lowerArm: THREE.Group;
    upperArm: THREE.Group;
    triangle: THREE.Group | null;
    lowerRod: THREE.Group | null;
    upperRod: THREE.Group | null;
    wrist: THREE.Group;
    gripTurn: THREE.Group;
    gripL: THREE.Mesh;
    gripR: THREE.Mesh;
    marks: THREE.Mesh[];
    setPose: (ps: K.Pose, phi: number, theta: number, j: number) => void;
  }
  const makeRobot = (full: boolean, sfx: string): Robot => {
    const nm = (n: string): string => n + sfx;
    const root = named(new THREE.Group(), nm('robotRoot'));
    const marks: THREE.Mesh[] = [];
    const stripMesh = (parent: THREE.Object3D, mat: THREE.Material, name: string, x0: number, x1: number, y: number, z0: number): THREE.Mesh => {
      const m = named(mesh(boxGeo(x0, x1, y - 0.012, y + 0.012, z0, z0 + 0.004), mat), nm(name));
      m.castShadow = false;
      m.receiveShadow = false;
      marks.push(m);
      parent.add(m);
      return m;
    };
    // 받침(고정)
    const pedG = named(new THREE.Group(), nm('pedestalG'));
    root.add(pedG);
    pedG.add(named(mesh(cylGeo('y', 0.42, 0.18, 0.34, 0, 0, 48), matPed), nm('pedestal')));
    // 돌림대(허리 모터로 y 둘레로 돎)
    const turn = named(new THREE.Group(), nm('turnGroup'));
    root.add(turn);
    turn.add(named(mesh(cylGeo('y', 0.38, 0.34, 0.46, 0, 0, 48), matTable), nm('turntable')));
    turn.add(
      named(
        mesh(merge([slab(sideShape(true), 0.165, 0.235), slab(sideShape(false), -0.235, -0.165), boxGeo(-0.26, -0.14, 0.46, 0.72, -0.165, 0.165)]), matSide),
        nm('turntableSides')
      )
    );
    turn.add(named(mesh(cylGeo('z', 0.13, 0.235, 0.42, K.A_X, K.A_Y, 40), matLowMotor), nm('lowerMotor')));
    if (full) {
      // 고정 핀 P: 돌림대의 앞 옆판에 붙고 돌림대와 함께 돈다
      const px = K.A_X + K.P_VEC[0];
      const py = K.A_Y + K.P_VEC[1];
      turn.add(named(mesh(merge([cylGeo('z', 0.02, 0.235, 0.32, px, py, 20), cylGeo('z', 0.03, 0.311, 0.32, px, py, 20)]), matSteel), nm('pinP')));
      stripMesh(turn, matMag, 'stripTurn', K.A_X - 0.26, K.A_X - 0.14, K.A_Y - 0.03, 0.235);
    }

    // 아래 팔(A 에서 α)
    const lowerArm = named(new THREE.Group(), nm('lowerArm'));
    lowerArm.position.set(K.A_X, K.A_Y, 0);
    turn.add(lowerArm);
    {
      const sh = (): THREE.Shape => {
        const s = stadiumShape(0, 0, K.L_A, 0, 0.11);
        s.holes.push(circlePath(K.L_A, 0, 0.038));
        return s;
      };
      lowerArm.add(named(mesh(merge([slab(sh(), 0.1, 0.16), slab(sh(), -0.16, -0.1), boxGeo(0.3, 0.8, -0.07, 0.07, -0.1, 0.1)]), matBlue), nm('lowerArmBody')));
      lowerArm.add(named(mesh(cylGeo('z', 0.035, -0.235, 0.235, 0, 0, 28), matSteel), nm('pinA')));
      if (!full) lowerArm.add(named(mesh(cylGeo('z', 0.13, 0.16, 0.42, K.L_A, 0, 40), matUpMotor), nm('upperMotor')));
    }

    // 위 팔(B 에서 β)
    const upperArm = named(new THREE.Group(), nm('upperArm'));
    turn.add(upperArm);
    {
      const s = stadiumShape(0, 0, K.L_B, 0, 0.085);
      s.holes.push(circlePath(K.L_B, 0, 0.038));
      upperArm.add(named(mesh(slab(s, -0.08, 0.08), matOrange), nm('upperArmBody')));
      upperArm.add(named(mesh(full ? cylGeo('z', 0.035, -0.16, 0.24, 0, 0, 28) : cylGeo('z', 0.035, -0.16, 0.16, 0, 0, 28), matSteel), nm('pinB')));
    }

    // 관절 세모판(B 에 놓이고 회전 0), 두 보조 막대
    let triangle: THREE.Group | null = null;
    let lowerRod: THREE.Group | null = null;
    let upperRod: THREE.Group | null = null;
    if (full) {
      triangle = named(new THREE.Group(), nm('elbowTriangle'));
      turn.add(triangle);
      const hs = hullShape([
        [K.P_VEC[0], K.P_VEC[1], 0.055],
        [0, 0, 0.15],
        [K.R_VEC[0], K.R_VEC[1], 0.055]
      ]);
      hs.holes.push(circlePath(0, 0, 0.038));
      triangle.add(named(mesh(slab(hs, 0.18, 0.24), matYellow), nm('elbowTriangleBody')));
      triangle.add(named(mesh(cylGeo('z', 0.13, 0.24, 0.42, 0, 0, 40), matUpMotor), nm('upperMotor')));
      for (const [pn, vx, vy] of [
        ['pinQ', K.P_VEC[0], K.P_VEC[1]],
        ['pinR', K.R_VEC[0], K.R_VEC[1]]
      ] as const) {
        triangle.add(named(mesh(merge([cylGeo('z', 0.02, 0.24, 0.32, vx, vy, 20), cylGeo('z', 0.03, 0.311, 0.32, vx, vy, 20)]), matSteel), nm(pn)));
      }
      stripMesh(triangle, matMag, 'stripTri', -0.26, -0.14, -0.03, 0.24);
      const nv = named(mesh(boxGeo(0.14, 0.24, -0.012, 0.012, 0.24, 0.244), matNavy), nm('stripTriNavy'));
      nv.rotation.z = 80 * DEG;
      nv.castShadow = false;
      nv.receiveShadow = false;
      marks.push(nv);
      triangle.add(nv);

      const rodGeo = (): THREE.BufferGeometry => {
        const s = stadiumShape(0, 0, 1.2, 0, 0.032);
        s.holes.push(circlePath(0, 0, 0.023), circlePath(1.2, 0, 0.023));
        return slab(s, 0.26, 0.31, 24);
      };
      lowerRod = named(new THREE.Group(), nm('lowerRod'));
      lowerRod.position.set(K.A_X + K.P_VEC[0], K.A_Y + K.P_VEC[1], 0);
      lowerRod.add(named(mesh(rodGeo(), matRod), nm('lowerRodBody')));
      turn.add(lowerRod);
      upperRod = named(new THREE.Group(), nm('upperRod'));
      upperRod.add(named(mesh(rodGeo(), matRod), nm('upperRodBody')));
      turn.add(upperRod);
    }

    // 손목 판(C 에 놓임. 설계표의 회전은 0, 비교용은 θ)
    const wrist = named(new THREE.Group(), nm('wristPlate'));
    turn.add(wrist);
    {
      const circ = (r: number): THREE.Shape => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r, 0, 2 * PI, false);
        return s;
      };
      const front: THREE.BufferGeometry[] = [slab(stadiumShape(0, 0, 0.34, 0, 0.06), 0.1, 0.16), slab(circ(0.09), 0.1, 0.16)];
      if (full) front.push(slab(stadiumShape(0, 0, K.R_VEC[0], K.R_VEC[1], 0.055), 0.1, 0.16));
      const back: THREE.BufferGeometry[] = [slab(stadiumShape(0, 0, 0.34, 0, 0.06), -0.16, -0.1), slab(circ(0.09), -0.16, -0.1)];
      wrist.add(named(mesh(merge([...front, ...back, boxGeo(0.13, 0.4, -0.06, 0.06, -0.1, 0.1)]), matYellow), nm('wristPlateBody')));
      // 끝면이 판의 바깥면과 겹쳐 무늬가 생기지 않게 설계표의 z ±0.16 보다 0.0025 더 내민다
      wrist.add(named(mesh(cylGeo('z', 0.035, -0.1625, 0.1625, 0, 0, 28), matSteel), nm('pinC')));
      if (full) {
        wrist.add(named(mesh(merge([cylGeo('z', 0.02, 0.16, 0.32, K.R_VEC[0], K.R_VEC[1], 20), cylGeo('z', 0.03, 0.311, 0.32, K.R_VEC[0], K.R_VEC[1], 20)]), matSteel), nm('pinS')));
        const nv = named(mesh(boxGeo(0.1, 0.24, -0.012, 0.012, 0.16, 0.164), matNavy), nm('stripWristNavy'));
        nv.rotation.z = 80 * DEG;
        nv.castShadow = false;
        nv.receiveShadow = false;
        marks.push(nv);
        wrist.add(nv);
      }
      wrist.add(named(mesh(cylGeo('y', 0.09, 0.06, 0.22, K.TOOL_DX, 0, 32), matGripMotor), nm('gripMotor')));
    }
    // 손목 돌림 부분: 세로축 둘레로 −φ 만큼 돌아 집게와 상자가 세계 x 축에 그대로 맞는다
    const gripTurn = named(new THREE.Group(), nm('gripTurn'));
    gripTurn.position.set(K.TOOL_DX, 0, 0);
    wrist.add(gripTurn);
    gripTurn.add(named(mesh(merge([cylGeo('y', 0.11, -0.16, -0.06, 0, 0, 32), boxGeo(-0.36, 0.36, -0.22, -0.16, -0.1, 0.1)]), matGripTurn), nm('gripBeam')));
    const gripL = named(mesh(boxGeo(-0.04, 0, -0.46, -0.22, -0.12, 0.12), matGrip), nm('gripLeft'));
    const gripR = named(mesh(boxGeo(0, 0.04, -0.46, -0.22, -0.12, 0.12), matGrip), nm('gripRight'));
    gripTurn.add(gripL, gripR);

    const setPose = (ps: K.Pose, phi: number, theta: number, j: number): void => {
      turn.rotation.y = phi;
      lowerArm.rotation.z = ps.alpha;
      upperArm.position.set(ps.bx, ps.by, 0);
      upperArm.rotation.z = ps.beta;
      if (triangle !== null && lowerRod !== null && upperRod !== null) {
        triangle.position.set(ps.bx, ps.by, 0);
        lowerRod.rotation.z = Math.atan2(ps.qy - ps.py, ps.qx - ps.px);
        upperRod.position.set(ps.rx, ps.ry, 0);
        upperRod.rotation.z = Math.atan2(ps.sy - ps.ry, ps.sx - ps.rx);
      }
      wrist.position.set(ps.cx, ps.cy, 0);
      wrist.rotation.z = theta;
      gripTurn.rotation.y = -phi;
      const inner = 0.25 + 0.07 * j;
      gripL.position.x = -inner;
      gripR.position.x = inner;
    };
    return { root, pedG, turn, lowerArm, upperArm, triangle, lowerRod, upperRod, wrist, gripTurn, gripL, gripR, marks, setPose };
  };

  const main = makeRobot(true, '');
  const cmp = makeRobot(false, 'Cmp');
  g.add(main.root, cmp.root);

  // 1단계의 모터가 돌리는 방향(미리 만든 둥근 화살표)
  const arrA = [makeTurnArrow('lowerTurnCcw', 0x2f7fd8, true), makeTurnArrow('lowerTurnCw', 0x2f7fd8, false)];
  const arrB = [makeTurnArrow('upperTurnCcw', 0xf08c1e, true), makeTurnArrow('upperTurnCw', 0xf08c1e, false)];
  for (const a of arrA) {
    a.position.set(K.A_X, K.A_Y, 0.45);
    main.turn.add(a);
  }
  for (const a of arrB) main.turn.add(a);

  // ───────────── 상자(밑면 중심이 원점) ─────────────
  interface Box {
    g: THREE.Group;
    sky: THREE.Mesh;
    tipFront: THREE.Mesh;
    tipCenter: THREE.Mesh;
  }
  const boxBody = rboxGeo(-0.25, 0.25, 0, 0.34, -0.2, 0.2, 0.015, 0.004);
  const arrowDecal = extrude(
    shapeFrom([
      [-0.015, 0],
      [0.015, 0],
      [0.015, 0.09],
      [0.045, 0.09],
      [0, 0.16],
      [-0.045, 0.09],
      [-0.015, 0.09]
    ]),
    0.004,
    0,
    1
  ).translate(-0.12, 0.09, 0.202);
  const makeBox = (name: string): Box => {
    const b = named(new THREE.Group(), name);
    b.add(named(mesh(boxBody, matBox), `${name}Body`));
    b.add(named(mesh(boxGeo(-0.02, 0.02, 0.34, 0.343, -0.2, 0.2), matTape), `${name}Tape`));
    b.add(named(mesh(arrowDecal, matTape), `${name}Mark`));
    const sky = named(mesh(boxGeo(-0.2, 0.2, 0.34, 0.344, 0.13, 0.142), matSky), `${name}SkyLine`);
    sky.castShadow = false;
    b.add(sky);
    const tipFront = tip(b, `${name}TipFront`, 0.15, 0.05, 0.201);
    const tipCenter = tip(b, `${name}TipCenter`, 0, 0.17, 0.201);
    return { g: b, sky, tipFront, tipCenter };
  };
  const boxL = makeBox('movingBox');
  const boxR = makeBox('movingBoxCmp');
  g.add(boxL.g, boxR.g);

  // ───────────── 0단계의 받침들(세계 고정) ─────────────
  const world0 = named(new THREE.Group(), 'stage0World');
  g.add(world0);
  {
    const sx = K.START_XZ[0];
    const sz = K.START_XZ[1];
    const parts: THREE.BufferGeometry[] = [boxGeo(sx - 0.36, sx + 0.36, 0.44, 0.5, sz - 0.3, sz + 0.3)];
    for (const dx of [-0.29, 0.29]) for (const dz of [-0.23, 0.23]) parts.push(cylGeo('y', 0.035, 0.18, 0.44, sx + dx, sz + dz, 20));
    world0.add(named(mesh(merge(parts), matStandTop), 'startStand'));
    const ex = K.END_XZ[0];
    const ez = K.END_XZ[1];
    world0.add(named(mesh(boxGeo(ex - 0.36, ex + 0.36, 0.18, 0.3, ez - 0.31, ez + 0.31), matLoad), 'loadPlate'));
    world0.add(named(mesh(boxGeo(ex - 0.25, ex + 0.25, 0.3, 0.64, ez - 0.2, ez + 0.2), matFixedBox), 'stackedBox'));
  }

  // ───────────── 지시선이 닿는 자리 ─────────────
  const T = {
    base0: tip(main.pedG, 'tipBase0', -0.2, 0.26, 0.37),
    lowerArm0: tip(main.lowerArm, 'tipLowerArm0', 0.5, 0, 0.161),
    upperArm0: tip(main.upperArm, 'tipUpperArm0', 0.8, -0.03, 0.081),
    rod0: tip(main.lowerRod!, 'tipRod0', 0.9, 0, 0.311),
    grip0: tip(main.gripTurn, 'tipGrip0', 0.3, -0.19, 0.101),
    pin1: tip(main.turn, 'tipPin1', K.A_X + K.P_VEC[0], K.A_Y + K.P_VEC[1], 0.321),
    lowRod1: tip(main.lowerRod!, 'tipLowRod1', 0.45, 0, 0.311),
    lowerArm1: tip(main.lowerArm, 'tipLowerArm1', 0.42, -0.04, 0.161),
    tri1: tip(main.triangle!, 'tipTri1', -0.22, 0.04, 0.241),
    upRod1: tip(main.upperRod!, 'tipUpRod1', 0.5, 0, 0.311),
    upperArm1: tip(main.upperArm, 'tipUpperArm1', 0.6, -0.03, 0.081),
    wrist1: tip(main.wrist, 'tipWrist1', 0.045, 0.2, 0.165),
    lowMotor1: tip(main.turn, 'tipLowMotor1', K.A_X + 0.05, K.A_Y - 0.08, 0.421),
    upMotor1: tip(main.triangle!, 'tipUpMotor1', 0.05, 0.08, 0.421)
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { lower: 90, upper: -10 };
  const ctl = { lower: CTL0.lower, upper: CTL0.upper };
  const cyc = K.newCycle();
  const ps = K.newPose();
  const ab = { alpha: 0, beta: 0 };
  const bw = { x: 0, y: 0, z: 0 };
  const dA = { alpha: 0, beta: 0 };
  const dB = { alpha: 0, beta: 0 };
  let tiltR = 0;
  let curAlpha = 0;
  let curBeta = 0;
  // 수동 ↔ 자동이 바뀔 때 0.45초 동안 두 팔이 건너뛰지 않게 잇는다(바뀌기 전 보이던 각과 목표 각의 차이가 줄어듦)
  const BLEND = 0.45;
  const nowS = (): number => performance.now() / 1000;
  let shownA = 90 * DEG;
  let shownB = -10 * DEG;
  let blT0 = -1;
  let blA = 0;
  let blB = 0;
  let raf = 0;

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, place: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place });
  };
  const tv = new THREE.Vector3();
  /** 부품 로컬 점 + 세계 값 */
  const part = (o: THREE.Object3D, x: number, y: number, z: number, ox: number, oy: number, oz: number) => (w: THREE.Group): void => {
    o.localToWorld(tv.set(x, y, z));
    w.position.set(tv.x + ox, tv.y + oy, tv.z + oz);
  };
  const fixed = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  // 0단계(배율 0.75)
  addLab(0, '받침과 돌림대', 0.75, T.base0, fixed(-1.45, 0.5, 0.35));
  addLab(0, '아래 팔', 0.75, T.lowerArm0, part(main.lowerArm, 0.55, 0, 0, -0.62, -0.05, 0));
  addLab(0, '위 팔', 0.75, T.upperArm0, part(main.upperArm, 0.75, 0, 0, 0.15, 0.62, 0));
  addLab(0, '나란한 보조 막대', 0.75, T.rod0, part(main.lowerRod!, 0.95, 0, 0, -0.65, 0.3, 0));
  addLab(0, '집게', 0.75, T.grip0, part(main.gripTurn, 0, -0.19, 0, 0.75, 0.12, 0));
  addLab(0, '옮기는 상자', 0.75, boxL.tipFront, part(boxL.g, 0, 0, 0, 0.72, 0.05, 0.1));
  // 1단계(배율 0.60)
  addLab(1, '고정 핀', 0.6, T.pin1, fixed(-1.62, 0.8, 0.3));
  addLab(1, '아래쪽 보조 막대', 0.6, T.lowRod1, part(main.lowerRod!, 0.45, 0, 0.3, -0.5, 0, 0));
  addLab(1, '아래 팔', 0.6, T.lowerArm1, part(main.lowerArm, 0.42, 0, 0.16, 0.5, -0.05, 0));
  addLab(1, '관절 세모판', 0.6, T.tri1, part(main.triangle!, -0.3, 0, 0.2, -0.2, 0.3, 0));
  addLab(1, '위쪽 보조 막대', 0.6, T.upRod1, part(main.upperRod!, 0.72, 0, 0.3, 0.2, 0.27, 0));
  addLab(1, '위 팔', 0.6, T.upperArm1, part(main.upperArm, 0.6, 0, 0.1, -0.02, -0.28, 0));
  addLab(1, '손목 판', 0.6, T.wrist1, part(main.wrist, 0.26, 0.22, 0.1, 0.38, 0.12, 0));
  addLab(1, '아래 팔 모터', 0.6, T.lowMotor1, fixed(-0.1, 0.52, 0.5));
  addLab(1, '위 팔 모터', 0.6, T.upMotor1, part(main.triangle!, 0, 0, 0.42, 0.12, 0.56, 0));
  // 2단계
  addLab(2, '보조 막대가 있음', 0.85, null, fixed(-0.95, 2.02, 0));
  addLab(2, '손목을 위 팔에 고정함', 0.85, null, fixed(1.05, 2.02, 0));
  addLab(2, '수평인 상자', 0.7, boxL.tipCenter, part(boxL.g, 0, 0, 0, 0.02, -0.16, 0.15));
  addLab(2, '기울어지는 상자', 0.7, boxR.tipCenter, part(boxR.g, 0, 0, 0, 0.02, -0.22, 0.15));

  // ───────────── 그리기 ─────────────
  const gripJ = (): number => (stage === 0 ? cyc.j : 0);
  const apply = (): void => {
    const s = stage;
    let phi = 0;
    if (s === 0) {
      // 0단계는 상자 받침의 높이에 맞춰 정해진 순서로 움직이는 시범이라 조작 각을 쓰지 않는다
      K.cycleAt(tm, cyc);
      curAlpha = cyc.alpha;
      curBeta = cyc.beta;
      phi = cyc.phi;
      blT0 = -1;
    } else if (manual) {
      curAlpha = ctl.lower * DEG;
      curBeta = ctl.upper * DEG;
    } else {
      K.autoAngles(tm, ab);
      curAlpha = ab.alpha;
      curBeta = ab.beta;
    }
    if (blT0 >= 0) {
      const u = (nowS() - blT0) / BLEND;
      if (u >= 1) blT0 = -1;
      else {
        const e = 1 - u * u * (3 - 2 * u);
        curAlpha += blA * e;
        curBeta += blB * e;
      }
    }
    shownA = curAlpha;
    shownB = curBeta;
    K.poseOf(curAlpha, curBeta, ps);

    // 로봇의 세계 자리
    const two = s === 2;
    const sc = two ? 0.62 : 1;
    if (s === 0) main.root.position.set(K.AXIS0[0], 0, K.AXIS0[1]);
    else if (s === 1) main.root.position.set(-0.85, 0, 0);
    else main.root.position.set(-1.72, 0.0684, 0);
    main.root.scale.setScalar(sc);
    cmp.root.position.set(0.25, 0.0684, 0);
    cmp.root.scale.setScalar(0.62);
    cmp.root.visible = two;
    main.setPose(ps, phi, 0, gripJ());
    tiltR = 0;
    if (two) {
      tiltR = curBeta + 10 * DEG;
      cmp.setPose(ps, 0, tiltR, 0);
    }

    // 표시 켜고 끄기
    world0.visible = s === 0;
    for (const m of main.marks) m.visible = s === 1;
    boxR.g.visible = two;
    boxL.sky.visible = two;
    boxR.sky.visible = two;

    // 상자: 0단계는 잡힌 동안에만 집게를 따르고, 그 밖에는 받침 위에 정확히 놓인다
    const rp = main.root.position;
    if (s === 0 && !cyc.held) {
      const xz = cyc.atEnd ? K.END_XZ : K.START_XZ;
      boxL.g.position.set(xz[0], cyc.atEnd ? K.BASE_END : K.BASE_START, xz[1]);
    } else {
      K.heldBoxAt(rp.x, rp.y, rp.z, sc, phi, ps.cx, ps.cy, 0, bw);
      boxL.g.position.set(bw.x, bw.y, bw.z);
    }
    boxL.g.scale.setScalar(sc);
    boxL.g.rotation.z = 0;
    if (two) {
      K.heldBoxAt(cmp.root.position.x, cmp.root.position.y, cmp.root.position.z, 0.62, 0, ps.cx, ps.cy, tiltR, bw);
      boxR.g.position.set(bw.x, bw.y, bw.z);
      boxR.g.scale.setScalar(0.62);
      boxR.g.rotation.z = tiltR;
    }

    // 1단계: 모터가 돌리는 쪽(조작 중에는 숨김)
    for (const a of arrA) a.visible = false;
    for (const a of arrB) a.visible = false;
    if (s === 1 && !manual) {
      K.autoAngles(tm - 0.01, dA);
      K.autoAngles(tm + 0.01, dB);
      const da = ((dB.alpha - dA.alpha) / DEG / 0.02);
      const db = ((dB.beta - dA.beta) / DEG / 0.02);
      if (Math.abs(da) > 2) arrA[da > 0 ? 0 : 1]!.visible = true;
      if (Math.abs(db) > 2) arrB[db > 0 ? 0 : 1]!.visible = true;
    }
    for (const a of arrB) a.position.set(ps.bx, ps.by, 0.45);

    g.updateMatrixWorld(true);
    for (const l of labs) {
      l.w.visible = l.stage === s;
      if (l.w.visible) l.place(l.w);
    }
  };

  /** 막 바뀐 모드의 목표 각과 바뀌기 전에 보이던 각의 차이를 구해 0.45초 동안 줄인다 */
  const tmpAb = { alpha: 0, beta: 0 };
  const startBlend = (pA: number, pB: number): void => {
    if (stage === 0) return; // 0단계는 조작과 관계없이 자동이라 이을 것이 없다
    let a: number;
    let b: number;
    if (manual) {
      a = ctl.lower * DEG;
      b = ctl.upper * DEG;
    } else {
      K.autoAngles(tm, tmpAb);
      a = tmpAb.alpha;
      b = tmpAb.beta;
    }
    blA = pA - a;
    blB = pB - b;
    blT0 = nowS();
    // 멈춰 있어도(update 가 없어도) 잇는 동안은 직접 다시 그린다
    if (raf === 0 && typeof requestAnimationFrame === 'function') {
      const kick = (): void => {
        raf = 0;
        apply();
        if (blT0 >= 0) raf = requestAnimationFrame(kick);
      };
      raf = requestAnimationFrame(kick);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const STEPS_A = ['집으러 내려감', '상자 잡기', '들어 올림', '돌려서 옮김', '쌓으러 내려감', '상자 놓기', '집게 올리기'];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      const label = cyc.step === 4 && cyc.h === 1 ? '받침에 놓으러 내려감' : STEPS_A[cyc.step]!;
      out.push({ label: '지금 하는 일', value: label });
      if (manual) out.push({ label: '팔의 각 조작', value: '이 단계는 상자 받침의 높이에 맞춰 정해진 순서로 움직이는 시범이라 쓰지 않아요(“평행사변형 둘”·“비교하기”에 반영돼요)' });
    }
    if (stage === 1 || (stage === 2 && manual)) {
      out.push({ label: '아래 팔의 각', value: `${Math.round(curAlpha / DEG)}°` });
      out.push({ label: '위 팔의 각', value: `${Math.round(curBeta / DEG)}°` });
    }
    if (stage !== 2) out.push({ label: '손목의 기울기', value: `${Math.round(main.wrist.rotation.z / DEG)}°` });
    if (stage === 2) {
      out.push({ label: '왼쪽 상자의 기울기', value: `${Math.round(main.wrist.rotation.z / DEG)}°` });
      out.push({ label: '오른쪽 상자의 기울기', value: `${Math.round(tiltR / DEG)}°` });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '돌림대와 두 팔이 손목의 자리를 정해요. 손목의 모터는 상자의 방향을 맞춰요. 네 축으로 상자를 나란히 쌓아요.'
          : stage === 1
            ? '진홍색 두 선은 아래쪽 평행사변형 때문에 나란해요. 남색 두 선은 위쪽 평행사변형 때문에 나란해요. 세모판이 앞의 방향을 다음 막대로 이어 손목이 기울지 않아요.'
            : '왼쪽은 보조 막대와 세모판이 손목의 방향을 잡아요. 오른쪽은 손목이 위 팔에 고정되어 위 팔과 같은 각만큼 기울어요.'
    });
    out.push({ label: '메모', value: '작업 중인 로봇 가까이 가면 위험해요. 로봇은 멈춰 있다가 갑자기 움직일 수도 있어요. 안전 울타리 안에 들어가지 마세요.' });
    out.push({
      label: '메모',
      value: '막대는 수평을 잡고 모터가 팔을 움직여요. 위 팔 모터는 관절 세모판에 있어요. 아래쪽에 모터를 두고 다른 막대로 위 팔을 움직이는 제품도 있어요. 균형 장치와 감속기는 생략했어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '되풀이해 보이려고 쌓은 상자를 다시 내려놓아요. 상자가 놓일 때만 집게가 벌어져요. 안전 울타리는 화면에 그리지 않았어요.'
          : stage === 1
            ? '둥근 화살표는 모터가 팔을 돌리는 방향이에요. 무거운 짐을 들면 보조 막대도 힘을 받아요.'
            : '오른쪽은 막대를 떼어 낸 실제 로봇이 아니에요. 비교하려고 손목을 위 팔에 고정했다고 바꾼 그림이에요.'
    });
    return out;
  };

  const views = [
    { pos: [-0.55, 2.75, 4.4] as [number, number, number], target: [-0.14, 1.14, 0] as [number, number, number] },
    { pos: [0.35, 2.0, 4.5] as [number, number, number], target: [-0.05, 1.38, 0.05] as [number, number, number] },
    { pos: [0.08, 1.85, 5.0] as [number, number, number], target: [-0.12, 1.0, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '상자 옮기기', hint: '두 팔이 움직이고 돌림대가 돌아도 손목은 수평이에요. 상자가 들리고 놓이는 때도 보세요.', view: views[0]! },
      { id: 'linkage', label: '평행사변형 둘', hint: '노란 세모판을 보세요. 자리는 바뀌어도 기울지 않고 위쪽 막대로 손목의 방향을 잡아요.', view: views[1]! },
      { id: 'compare', label: '비교하기', hint: '두 팔은 똑같이 움직여요. 오른쪽만 손목을 위 팔에 고정해서 상자가 함께 기울어요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'lower', label: '아래 팔의 각(수평에서)', min: K.LOWER_MIN, max: K.LOWER_MAX, step: 5, value: CTL0.lower, unit: '°' },
      { id: 'upper', label: '위 팔의 각(수평에서, 위쪽 +)', min: K.UPPER_MIN, max: K.UPPER_MAX, step: 5, value: CTL0.upper, unit: '°' }
    ],
    presets: [
      { label: '처음', values: { lower: 90, upper: -10 } },
      { label: '팔 펴기', values: { lower: 70, upper: 15 } },
      { label: '팔 접기', values: { lower: 110, upper: -35 } }
    ],
    setControl(id: string, value: number): void {
      const was = manual;
      const pA = shownA;
      const pB = shownB;
      if (id === 'lower') ctl.lower = K.clamp(value, K.LOWER_MIN, K.LOWER_MAX);
      else if (id === 'upper') ctl.upper = K.clamp(value, K.UPPER_MIN, K.UPPER_MAX);
      else return;
      manual = true;
      if (!was) startBlend(pA, pB);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      const pA = shownA;
      const pB = shownB;
      manual = false;
      ctl.lower = CTL0.lower;
      ctl.upper = CTL0.upper;
      startBlend(pA, pB);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      if (raf !== 0 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
