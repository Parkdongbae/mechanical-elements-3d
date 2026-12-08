// 131 수평으로 도는 조립 로봇 — 두 팔이 선 축 둘레로만 돌아 손끝을 바닥과 나란한 면에서 옮기고, 둘째 팔 끝의 나사 축이 곧게 오르내려 부품을 집어 꽂는다.
// 설계표 docs/modern100-sheets/131.md · 식은 kit/k131.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 좌표는 세계 좌표(평면 x·z). 첫째 팔 그룹은 어깨 축 S 에 원점을 두고 rotation.y = φ1, 둘째 팔은 첫째 팔의 자식(끝 로컬 (1,0,0))이고 rotation.y = φ2(상대각).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k131';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const [SX, SZ] = K.S;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=세계 z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 48);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 반지름 rIn~rOut, 높이 y0~y1 의 고리(축 y), 중심 (cx, cz) */
function ringY(rIn: number, rOut: number, y0: number, y1: number, cx = 0, cz = 0, segs = 64): THREE.BufferGeometry {
  const g = lathe(
    [
      [rIn, y0],
      [rOut, y0],
      [rOut, y1],
      [rIn, y1],
      [rIn, y0]
    ],
    segs
  );
  g.translate(cx, 0, cz);
  return g;
}

/** 원기둥(축 y) 중심 (cx, cz) */
function cylY(r: number, y0: number, y1: number, cx = 0, cz = 0, segs = 48): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1), segs);
  g.translate(cx, 0, cz);
  return g;
}

/** 위에서 보아 납작한 사각 기둥 가운데 (cx, cz), 한 변 w */
function squareY(w: number, y0: number, y1: number, cx: number, cz: number): THREE.BufferGeometry {
  return boxGeo(cx - w / 2, cx + w / 2, y0, y1, cz - w / 2, cz + w / 2);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 표시용(흐름 종류) 메시: 그림자·AO 없음 */
function markMesh(g: THREE.BufferGeometry, color: number, name: string, kind: 'flow' | 'arrow' = 'flow', intensity = 0.8): THREE.Mesh {
  const m = glow(color, intensity);
  m.side = THREE.DoubleSide;
  const o = named(mesh(g, m), name);
  o.castShadow = false;
  o.receiveShadow = false;
  o.userData.noAO = true;
  o.frustumCulled = false;
  setMM(o, { kind });
  return o;
}

/** 위에서 본 평평한 띠(반지름 r ± w, 각 0 → a, 높이 y) — 각이 바뀌면 점을 다시 쓴다 */
const ARC_N = 48;
interface ArcRibbon {
  grp: THREE.Group;
  set(a: number): void;
}
function makeArc(name: string, r: number, color: number, w = 0.011): ArcRibbon {
  const pos = new Float32Array((ARC_N + 1) * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx: number[] = [];
  for (let j = 0; j < ARC_N; j++) idx.push(2 * j, 2 * j + 1, 2 * j + 3, 2 * j, 2 * j + 3, 2 * j + 2);
  geo.setIndex(idx);
  const nrm = new Float32Array((ARC_N + 1) * 2 * 3);
  for (let v = 0; v < (ARC_N + 1) * 2; v++) nrm[v * 3 + 1] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  // 빛을 약하게(0.35): 위에서 밝게 비치면 0.8 에서는 색이 희게 바래 보였다
  const ribbon = markMesh(geo, color, `${name}Ribbon`, 'flow', 0.35);
  const headG = new THREE.ConeGeometry(0.032, 0.085, 16);
  headG.translate(0, -0.0425, 0); // 끝(뾰족한 쪽)이 원점
  const head = markMesh(headG, color, `${name}Head`, 'arrow', 0.45);
  const grp = named(new THREE.Group(), name);
  grp.add(ribbon, head);
  let last = 1e9;
  const up = v3(0, 1, 0);
  const dir = v3(0, 0, 0);
  return {
    grp,
    set(a: number): void {
      if (Math.abs(a - last) < 1e-5) return;
      last = a;
      for (let j = 0; j <= ARC_N; j++) {
        const th = (a * j) / ARC_N;
        const c = Math.cos(th);
        const s = Math.sin(th);
        pos[j * 6] = (r - w) * c;
        pos[j * 6 + 2] = -(r - w) * s;
        pos[j * 6 + 3] = (r + w) * c;
        pos[j * 6 + 5] = -(r + w) * s;
      }
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      // 화살촉: 호의 끝, 각이 커지는 쪽(a>0)으로 접선
      const sg = a >= 0 ? 1 : -1;
      head.position.set(r * Math.cos(a), 0, -r * Math.sin(a));
      dir.set(-Math.sin(a) * sg, 0, -Math.cos(a) * sg);
      head.quaternion.setFromUnitVectors(up, dir);
    }
  };
}

/** 점선: +x 방향 길이 len 을 dash 개의 짧은 상자로 */
function dashedLine(name: string, len: number, n: number, dash: number, color: number, wid = 0.022): THREE.Mesh {
  const gap = (len - n * dash) / (n - 1);
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = k * (dash + gap);
    parts.push(boxGeo(x0, x0 + dash, -0.002, 0.002, -wid / 2, wid / 2));
  }
  return markMesh(merge(parts), color, name);
}

/** 평면 점열(x, z)을 따라 가는 폭 wid 의 띠(skip = 2 면 한 칸씩 건너뛰어 점선). 높이 y */
function ribbonAlong(pts: K.V2[], y: number, wid: number, skip: number): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let k = 0; k < pts.length - 1; k++) {
    if (k % skip !== 0) continue;
    const a = pts[k]!;
    const b = pts[k + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * (wid / 2);
    const nz = (dx / l) * (wid / 2);
    const q = [
      [a[0] - nx, a[1] - nz],
      [a[0] + nx, a[1] + nz],
      [b[0] + nx, b[1] + nz],
      [b[0] - nx, b[1] - nz]
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i]![0]!, y, q[i]![1]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) nrm.push(0, 1, 0);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
/** 2단계 표시 색(위에서 밝게 비치는 팔 위에서도 보이게 팔 색보다 짙다) */
const ARC_BLUE = 0x0b4cb0;
const ARC_ORANGE = 0xd05a00;
const GREEN = 0x1c8a45;
const GREY = 0x7d8a96;
const CUT = 0xf2c79b;
/** 2단계 표시의 높이(설계표는 1.71 이었으나 팔·모터와 겹치지 않게 풀리 윗면 1.88 위로) */
const ARC_Y = 1.92;
/**
 * 단계 카메라. 모터 단계는 정면에서 조금 왼쪽(자동 동작에서 첫째 팔이 기둥 앞을 가리지 않는 쪽). 위에서 본 단계는 자동 동작이
 * 4:3 화면을 채우게 두고, 손으로 조작해 팔이 이 틀을 벗어나면 followPoint 로 카메라를 옆으로만 옮겨 팔을 화면 안에 둔다
 * (손끝이 닿는 범위 전체를 담으면 지름 3.7 이라 자동 동작이 화면의 3분의 1로 작아진다).
 */
const VIEWS: { pos: [number, number, number]; target: [number, number, number] }[] = [
  { pos: [1.35, 2.95, 3.3], target: [-0.35, 1.2, 0.05] },
  { pos: [-0.8, 2.6, 3.65], target: [-0.35, 1.25, 0.0] },
  { pos: [-0.42, 5.3, 1.2], target: [-0.42, 0.9, -0.12] }
];
/** 조작 칸의 처음 값(받침 A 위 자세를 5° 칸에 맞춘 값). 자동으로 보는 동안 막대는 이 값을 보인다 */
const J1_START = -75;
const J2_START = 85;

export default function buildD131(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.4));

  // ───────────── 재질 ─────────────
  const matFlange = paint(0x9aa6b0);
  const matColumn = paint(0xc9d1d8);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matMotor = paint(0x4d5a64);
  const matGearBox = paint(0x7d8a96);
  const matArm1 = paint(BLUE);
  const matArm2 = paint(ORANGE);
  const matPulley = paint(0x56606a);
  const matWhite = paint(0xf2f2f2, { roughness: 0.5 });
  const matBelt = paint(0x27313a, { roughness: 0.7 });
  const matBeltMark = paint(0x9aa6b0, { roughness: 0.5 });
  const matShaft = paint(0x9aa3ad, { metalness: 0.8, roughness: 0.35 });
  const matGroove = paint(0x4d5a64);
  const matPeg = paint(0xf2b619);
  const matPadA = paint(0xb8c2ca);
  const matFixB = paint(0x8fa2af);
  const matRing = paint(0x7d8a96);

  // ───────────── 고정 부품 ─────────────
  g.add(named(mesh(cylY(0.4, 0.18, 0.26, SX, SZ, 72), matFlange), 'baseFlange'));
  // 받침 기둥: 관 r .25~.28, 위 뚜껑(가운데 r .19 구멍으로 감속기 출력 원판이 나온다)
  const colProfile: [number, number][] = [
    [0.25, 0.26],
    [0.28, 0.26],
    [0.28, 1.28],
    [0.19, 1.28],
    [0.19, 1.26],
    [0.25, 1.26],
    [0.25, 0.26]
  ];
  const colFull = named(mesh(lathe(colProfile, 96), matColumn), 'column');
  colFull.position.set(SX, 0, SZ);
  g.add(colFull);
  // 1단계: 앞쪽 반(z > Sz)을 잘라 낸 기둥과 잘린 면(살구색)
  const colCut = named(new THREE.Group(), 'columnCut');
  {
    const half = named(mesh(lathe(colProfile, 64, Math.PI / 2, Math.PI), matColumn), 'columnHalf');
    half.position.set(SX, 0, SZ);
    colCut.add(half);
    const faces: THREE.BufferGeometry[] = [];
    for (const sg of [1, -1]) {
      const x0 = sg > 0 ? SX + 0.25 : SX - 0.28;
      const x1 = sg > 0 ? SX + 0.28 : SX - 0.25;
      faces.push(boxGeo(x0, x1, 0.26, 1.26, SZ, SZ + 0.001));
      const lx0 = sg > 0 ? SX + 0.19 : SX - 0.28;
      const lx1 = sg > 0 ? SX + 0.28 : SX - 0.19;
      faces.push(boxGeo(lx0, lx1, 1.26, 1.28, SZ, SZ + 0.001));
    }
    const face = named(mesh(merge(faces), matCut), 'columnCutFace');
    face.castShadow = false;
    colCut.add(face);
  }
  g.add(colCut);

  // 어깨 모터(기둥 속, 고정): 받침대 + 몸통 + 위 축. 표시판은 따로(50φ1 로 돈다)
  g.add(named(mesh(merge([cylY(0.12, 0.26, 0.4, SX, SZ), cylY(0.14, 0.4, 0.8, SX, SZ), cylY(0.03, 0.79, 0.96, SX, SZ, 24)]), matMotor), 'j1Motor'));
  const j1Mark = named(new THREE.Group(), 'j1Mark');
  j1Mark.position.set(SX, 0, SZ);
  g.add(j1Mark);
  j1Mark.add(named(mesh(ringY(0.03, 0.08, 0.86, 0.89), matMotor), 'j1MarkPlate'));
  {
    const st = named(mesh(boxGeo(0.035, 0.0805, 0.8895, 0.8915, -0.007, 0.007), matWhite), 'j1MarkLine');
    st.castShadow = false;
    j1Mark.add(st);
  }
  // 감속기: 고정 몸(기둥 안쪽 벽에 닿는 테두리)
  g.add(
    named(
      mesh(
        (() => {
          const p = lathe(
            [
              [0, 0.95],
              [0.2, 0.95],
              [0.2, 1.14],
              [0.25, 1.14],
              [0.25, 1.2],
              [0, 1.2]
            ],
            72
          );
          p.translate(SX, 0, SZ);
          return p;
        })(),
        matGearBox
      ),
      'j1Reducer'
    )
  );

  // 부품 받침 A · 꽂는 고정대 B
  const [AX, AZ] = K.A;
  const [BX, BZ] = K.B;
  g.add(named(mesh(squareY(0.3, 0.18, 0.4, AX, AZ), matPadA), 'padA'));
  {
    const ring = named(mesh(ringY(0.07, 0.08, 0.4, 0.402, AX, AZ, 48), matRing), 'padAMark');
    ring.castShadow = false;
    g.add(ring);
  }
  {
    const shape = shapeFrom([
      [BX - 0.15, BZ - 0.15],
      [BX + 0.15, BZ - 0.15],
      [BX + 0.15, BZ + 0.15],
      [BX - 0.15, BZ + 0.15]
    ]);
    shape.holes.push(circlePath(BX, BZ, 0.058));
    g.add(named(mesh(merge([squareY(0.3, 0.18, 0.3, BX, BZ), prism(shape, 0.3, 0.4)]), matFixB), 'fixtureB'));
  }

  // ───────────── 첫째 팔(어깨 축 S, rotation.y = φ1) ─────────────
  const arm1G = named(new THREE.Group(), 'arm1G');
  arm1G.position.set(SX, 0, SZ);
  g.add(arm1G);
  {
    const shape = shapeFrom(K.hullPts(0, 0.18, 1.0, 0.16, 36));
    shape.holes.push(circlePath(1.0, 0, 0.045));
    arm1G.add(named(mesh(merge([prism(shape, 1.3, 1.5), cylY(0.22, 1.28, 1.3)]), matArm1), 'arm1'));
  }
  arm1G.add(named(mesh(cylY(0.18, 1.2, 1.28), matGearBox), 'j1Output'));
  // 팔꿈치 모터(첫째 팔 끝 아래) · 아래 표시판(50φ2) · 첫째 팔과 둘째 팔 사이의 고리
  arm1G.add(named(mesh(cylY(0.1, 1.06, 1.3, 1.0, 0), matMotor), 'j2Motor'));
  const j2Mark = named(new THREE.Group(), 'j2Mark');
  j2Mark.position.set(1.0, 0, 0);
  arm1G.add(j2Mark);
  j2Mark.add(named(mesh(cylY(0.08, 1.04, 1.06, 0, 0, 40), matPulley), 'j2MarkPlate'));
  {
    const st = named(mesh(boxGeo(0.05, 0.0815, 1.04, 1.06, -0.007, 0.007), matWhite), 'j2MarkLine');
    st.castShadow = false;
    j2Mark.add(st);
  }
  arm1G.add(named(mesh(ringY(0.045, 0.12, 1.5, 1.52, 1.0, 0), matMotor), 'elbowWasher'));

  // ───────────── 둘째 팔(팔꿈치 E = 첫째 팔 로컬 (1,0,0), 상대각 φ2) ─────────────
  const arm2G = named(new THREE.Group(), 'arm2G');
  arm2G.position.set(1.0, 0, 0);
  arm1G.add(arm2G);
  {
    const shape = shapeFrom(K.hullPts(0, 0.14, 0.8, 0.12, 36));
    shape.holes.push(circlePath(0.8, 0, 0.055));
    arm2G.add(named(mesh(prism(shape, 1.52, 1.68), matArm2), 'arm2'));
  }
  arm2G.add(named(mesh(cylY(0.04, 1.29, 1.53, 0, 0, 32), matMotor), 'elbowShaft'));
  // 너트 통(고정) · 너트 풀리(ψn) · 오르내림 모터(고정) · 모터 풀리(ψm) · 벨트
  arm2G.add(named(mesh(ringY(0.055, 0.09, 1.68, 1.8, 0.8, 0), matGearBox), 'nutHousing'));
  const nutPulley = named(new THREE.Group(), 'nutPulley');
  nutPulley.position.set(0.8, 0, 0);
  arm2G.add(nutPulley);
  nutPulley.add(named(mesh(ringY(0.055, 0.07, 1.8, 1.88), matPulley), 'nutPulleyDrum'));
  {
    const st = named(mesh(boxGeo(0.057, 0.069, 1.8795, 1.8815, -0.005, 0.005), matWhite), 'nutPulleyMark');
    st.castShadow = false;
    nutPulley.add(st);
  }
  arm2G.add(named(mesh(cylY(0.07, 1.68, 1.8, 0.45, 0), matMotor), 'zMotor'));
  const zPulley = named(new THREE.Group(), 'zMotorPulley');
  zPulley.position.set(0.45, 0, 0);
  arm2G.add(zPulley);
  zPulley.add(named(mesh(cylY(0.04, 1.8, 1.88, 0, 0, 40), matPulley), 'zMotorPulleyDrum'));
  {
    const st = named(mesh(boxGeo(0.006, 0.038, 1.8795, 1.8815, -0.004, 0.004), matWhite), 'zMotorPulleyMark');
    st.castShadow = false;
    zPulley.add(st);
  }
  {
    const outer = shapeFrom(K.hullPts(K.BELT_X0, 0.052, K.BELT_X1, 0.082, 32));
    outer.holes.push(pathFrom(K.hullPts(K.BELT_X0, 0.04, K.BELT_X1, 0.07, 32)));
    arm2G.add(named(mesh(prism(outer, 1.815, 1.865), matBelt), 'zBelt'));
  }
  const NMARK = 8;
  const markGeo = boxGeo(-0.015, 0.015, -0.015, 0.015, -0.002, 0.002);
  const beltMarks: THREE.Mesh[] = [];
  for (let k = 0; k < NMARK; k++) {
    const m = named(mesh(markGeo, matBeltMark), `beltMark${k}`);
    m.castShadow = false;
    arm2G.add(m);
    beltMarks.push(m);
  }

  // 오르내림 축(둘째 팔 끝 구멍을 지나 y 만 바뀐다): 축 + 나선 줄 + 곧은 홈 + 집게 몸 + 손가락
  const shaftG = named(new THREE.Group(), 'zShaft');
  shaftG.position.set(0.8, K.YUP, 0);
  arm2G.add(shaftG);
  shaftG.add(named(mesh(cylY(K.SHAFT_R, -0.01, 1.3, 0, 0, 48), matShaft), 'zShaftRod'));
  {
    const pts: THREE.Vector3[] = [];
    const steps = K.HELIX_TURNS * 24;
    for (let k = 0; k <= steps; k++) {
      const p = K.helixPt((k / steps) * K.HELIX_TURNS * 2 * Math.PI);
      pts.push(v3(p[0], p[1], p[2]));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, K.HELIX_TUBE, 6, false);
    shaftG.add(named(mesh(tube, matGroove), 'zShaftThread'));
    const strips = merge([boxGeo(-0.006, 0.006, 0, 1.3, 0.0493, 0.0508), boxGeo(-0.006, 0.006, 0, 1.3, -0.0508, -0.0493)]);
    shaftG.add(named(mesh(strips, matGroove), 'zShaftGroove'));
  }
  shaftG.add(named(mesh(boxGeo(-0.05, 0.05, -0.1, 0, -0.13, 0.13), matMotor), 'gripBody'));
  const fingerGeo = boxGeo(-0.03, 0.03, -0.22, -0.1, -0.02, 0.02);
  const fingerA = named(mesh(fingerGeo, matPulley), 'fingerA');
  const fingerB = named(mesh(fingerGeo, matPulley), 'fingerB');
  shaftG.add(fingerA, fingerB);

  // 부품(핀)
  const peg = named(mesh(lathe(rodProfile(0.05, 0, K.PEG_H), 40), matPeg), 'peg');
  g.add(peg);

  // ───────────── 2단계 표시(위에서 본 두 관절 각, 손끝이 지나는 길, 닿는 거리) ─────────────
  const marks2 = named(new THREE.Group(), 'marks2');
  g.add(marks2);
  const refLine = dashedLine('refLine', 0.6, 4, 0.09, GREY);
  refLine.position.set(SX, ARC_Y, SZ);
  const arc1 = makeArc('arc1', 0.45, ARC_BLUE, 0.014);
  arc1.grp.position.set(SX, ARC_Y, SZ);
  const ext1 = dashedLine('ext1', 0.45, 4, 0.06, GREY);
  ext1.position.set(1.0, ARC_Y, 0);
  const arc2 = makeArc('arc2', 0.35, ARC_ORANGE, 0.014);
  arc2.grp.position.set(1.0, ARC_Y, 0);
  marks2.add(refLine, arc1.grp);
  arm1G.add(ext1, arc2.grp);
  const pathPts: K.V2[] = [];
  for (let k = 0; k <= 40; k++) {
    const s = K.sm(k / 40);
    pathPts.push(K.fk(K.JA[0] + (K.JB[0] - K.JA[0]) * s, K.JA[1] + (K.JB[1] - K.JA[1]) * s).T);
  }
  const handPath = markMesh(ribbonAlong(pathPts, 0.185, 0.03, 2), GREEN, 'handPath');
  marks2.add(handPath);
  const reachPts: K.V2[] = [];
  // 어깨가 도는 범위(−80°~60°) 전체에서 팔을 다 펴면 닿는 끝 — 손으로 조작할 때 손끝이 갈 수 있는 바깥 경계
  for (let k = 0; k <= 112; k++) {
    const a = (K.J1_MIN + ((K.J1_MAX - K.J1_MIN) * k) / 112) * DEG;
    reachPts.push([SX + 1.8 * Math.cos(a), SZ - 1.8 * Math.sin(a)]);
  }
  const reachArc = markMesh(ribbonAlong(reachPts, 0.185, 0.018, 1), GREY, 'reachArc');
  marks2.add(reachArc);

  // ───────────── 지시선 자리 ─────────────
  // 기둥: 카메라 쪽 겉면의 낮은 곳(첫째 팔·팔꿈치 모터가 앞으로 와도 가리지 않는 높이)
  const tipColumn = tipMesh('tipColumn', g, SX + 0.28 * Math.sin(28 * DEG), 0.42, SZ + 0.28 * Math.cos(28 * DEG));
  // 첫째 팔: 어깨 쪽 윗면(둘째 팔은 어깨에서 0.5 넘게 떨어져 지나므로 이곳을 덮지 않는다)
  const tipArm1 = tipMesh('tipArm1', arm1G, 0.12, 1.5, 0);
  const tipArm2 = tipMesh('tipArm2', arm2G, 0.3, 1.68, 0);
  // 축: 너트 풀리 윗면(1.88)보다 위로 나온 부분의 가운데 축 위(높이는 apply 에서 맞춘다). 둘째 팔 아래 부분은 팔·기둥에 자주 가린다
  const tipShaft = tipMesh('tipShaft', shaftG, 0, 1.0, 0);
  const tipGrip = tipMesh('tipGrip', shaftG, 0, -0.05, 0);
  const tipPad = tipMesh('tipPad', g, AX + 0.1, 0.4, AZ + 0.1);
  const tipHole = tipMesh('tipHole', g, BX + 0.058, 0.4, BZ);
  const tipMotor1 = tipMesh('tipMotor1', g, SX - 0.03, 0.6, SZ + 0.137);
  const tipReducer = tipMesh('tipReducer', g, SX - 0.04, 1.05, SZ + 0.196);
  const tipMotor2 = tipMesh('tipMotor2', arm1G, 1.0, 1.15, 0.1);
  const tipZMotor = tipMesh('tipZMotor', arm2G, 0.45 + 0.055, 1.8, 0);
  const beltTip = (() => {
    const q = K.beltAt(K.BELT_S_TOP);
    return tipMesh('tipBelt', arm2G, q.x + q.nx * 0.006, 1.84, q.z + q.nz * 0.006);
  })();
  const tipNut = tipMesh('tipNut', arm2G, 0.8 + 0.0625, 1.88, 0);
  const tipThread = tipShaft;
  const pm = pathPts[20]!;
  const tipPath = tipMesh('tipPath', g, pm[0], 0.185, pm[1]);
  const tipReach = tipMesh('tipReach', g, SX + 1.8 * Math.cos(35 * DEG), 0.185, SZ + 1.8 * Math.sin(35 * DEG));

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로(빠르기는 그대로) 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let lastClose = 0;
  // 조작 상태
  let manual = false;
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  const man = {
    from: { p1: K.JA[0], p2: K.JA[1], yF: K.YUP, g: 0 } as K.Pose,
    t1: K.JA[0],
    t2: K.JA[1],
    t0: 0,
    ts: 0,
    active: false,
    returning: false
  };

  interface Cur extends K.Pose {
    phase: number;
    h: number;
    peg: { x: number; z: number; y0: number };
    lifting: boolean;
  }
  const cur: Cur = { p1: K.JA[0], p2: K.JA[1], yF: K.YUP, g: 0, phase: 7, h: 0, peg: { x: AX, z: AZ, y0: K.PEG_A }, lifting: false };
  const autoState = (): Cur => {
    const a = K.autoAt(tm);
    return { p1: a.p1, p2: a.p2, yF: a.yF, g: a.g, phase: a.phase, h: a.h, peg: K.autoPeg(a), lifting: false };
  };
  const manPose = (): K.SeekOut => {
    if (!man.active) return { p1: man.t1, p2: man.t2, yF: K.YUP, g: 0, done: true, lifting: false };
    return K.seekAt(man.from, man.t1, man.t2, mt - man.t0, man.ts);
  };
  const manState = (): Cur => {
    const s = manPose();
    return { p1: s.p1, p2: s.p2, yF: s.yF, g: s.g, phase: -1, h: 0, peg: { x: AX, z: AZ, y0: K.PEG_A }, lifting: s.lifting };
  };
  const toCycleStart = (): void => {
    tm = Math.floor(tm / K.PERIOD) * K.PERIOD; // 자동 자세가 받침 A 위 맨 위(조작이 끝난 자세와 같다)에서 다시 시작한다
    lastClose = K.closeId(tm);
  };
  const state = (): Cur => {
    if (manual && man.returning && mt - man.t0 >= man.ts) {
      manual = false; // 처음 자세(받침 A 위)에 닿았다 — 여기서부터 닫힌 식
      man.returning = false;
      man.active = false;
      toCycleStart();
    }
    return manual ? manState() : autoState();
  };

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stages: number[];
    text: string;
    k: number;
    pos: () => [number, number, number] | null;
    tip: THREE.Object3D | null;
    parent: THREE.Object3D;
  }
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  let Tw: K.V2 = K.fk(cur.p1, cur.p2).T;
  let Ew: K.V2 = K.fk(cur.p1, cur.p2).E;
  // 팔을 따라가는 이름표: 팔 로컬 좌표(lx, y, lz)를 세계 좌표로(이름표를 팔의 자식으로 두면 팔 묶음 상자 안에 들어가 가림 검사가 헷갈린다)
  const a1w = (lx: number, y: number, lz: number): [number, number, number] => [
    SX + lx * Math.cos(cur.p1) + lz * Math.sin(cur.p1),
    y,
    SZ - lx * Math.sin(cur.p1) + lz * Math.cos(cur.p1)
  ];
  const a2w = (lx: number, y: number, lz: number): [number, number, number] => {
    const a = cur.p1 + cur.p2;
    return [Ew[0] + lx * Math.cos(a) + lz * Math.sin(a), y, Ew[1] - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  /** 축이 너트 풀리 윗면(1.88) 위로 나온 부분의 가운데 높이(세계) */
  const shaftTopY = (): number => (1.88 + cur.yF + 1.3) / 2;
  /** 단계 카메라에서 보아 손(집게)이 기둥 뒤에 숨는가: 카메라→손 선분이 기둥 축에서 0.33 안을 지나고 손이 기둥보다 멀다 */
  const handBehindColumn = (): boolean => {
    const v = VIEWS[stage]!.pos;
    const dx = Tw[0] - v[0];
    const dz = Tw[1] - v[2];
    const l2 = dx * dx + dz * dz;
    const t = ((SX - v[0]) * dx + (SZ - v[2]) * dz) / l2;
    if (t <= 0 || t >= 1) return false;
    return Math.hypot(v[0] + t * dx - SX, v[2] + t * dz - SZ) < 0.33;
  };
  const TAGS: TagDef[] = [
    { stages: [0], text: '받침 기둥', k: 0.64, pos: () => [-1.75, 1.1, 0.4], tip: tipColumn, parent: tagRoot },
    // 두 팔이 접혀 겹쳐도 이름표가 서로 떨어지게, 팔 가운데에서 세계 방향으로 비킨다
    // 첫째 팔은 어깨 쪽 끝(제자리에서 돎)을 가리키고 이름표도 어깨 위에 둔다 — 두 팔이 접혀 겹쳐도 둘째 팔 이름표와 떨어진다
    { stages: [0], text: '첫째 팔', k: 0.62, pos: () => [SX - 0.5, 1.95, SZ + 0.3], tip: tipArm1, parent: tagRoot },
    {
      stages: [0],
      text: '둘째 팔',
      k: 0.62,
      pos: () => [Ew[0] + 0.3 * Math.cos(cur.p1 + cur.p2) + 0.05, 1.92, Ew[1] - 0.3 * Math.sin(cur.p1 + cur.p2) + 0.45],
      tip: tipArm2,
      parent: tagRoot
    },
    { stages: [0], text: '오르내림 축', k: 0.6, pos: () => [Tw[0] + 0.42, shaftTopY() + 0.12, Tw[1] + 0.15], tip: tipShaft, parent: tagRoot },
    // 손이 기둥 뒤로 가면(손으로 조작할 때만) 집게가 가려 지시선이 기둥을 가리키므로 숨긴다
    { stages: [0], text: '집게', k: 0.58, pos: () => (handBehindColumn() ? null : [Tw[0] + 0.4, cur.yF + 0.05, Tw[1] - 0.1]), tip: tipGrip, parent: tagRoot },
    { stages: [0], text: '부품 받침', k: 0.56, pos: () => [0.8, 0.5, 0.6], tip: tipPad, parent: tagRoot },
    { stages: [0], text: '꽂는 구멍', k: 0.56, pos: () => [1.05, 0.5, -1.4], tip: tipHole, parent: tagRoot },
    { stages: [1], text: '어깨 모터', k: 0.55, pos: () => [-1.9, 0.5, 0.3], tip: tipMotor1, parent: tagRoot },
    { stages: [1], text: '감속기', k: 0.55, pos: () => [-1.85, 1.1, 0.35], tip: tipReducer, parent: tagRoot },
    { stages: [1], text: '팔꿈치 모터', k: 0.55, pos: () => a1w(1.0, 0.55, 0.15), tip: tipMotor2, parent: tagRoot },
    { stages: [1], text: '오르내림 모터', k: 0.52, pos: () => a2w(0.2, 2.3, 0.35), tip: tipZMotor, parent: tagRoot },
    { stages: [1], text: '벨트', k: 0.52, pos: () => a2w(0.65, 2.0, -0.4), tip: beltTip, parent: tagRoot },
    { stages: [1], text: '너트 풀리', k: 0.52, pos: () => a2w(1.2, 2.0, 0.2), tip: tipNut, parent: tagRoot },
    { stages: [1], text: '나사 축(돌지 않음)', k: 0.52, pos: () => [Tw[0] + 0.5, shaftTopY() - 0.3, Tw[1] + 0.2], tip: tipThread, parent: tagRoot },
    {
      stages: [2],
      text: '어깨 관절 각',
      k: 0.55,
      pos: () => (Math.abs(cur.p1) < 4 * DEG ? null : [SX + 0.6 * Math.cos(cur.p1 / 2), ARC_Y + 0.05, SZ - 0.6 * Math.sin(cur.p1 / 2)]),
      tip: null,
      parent: tagRoot
    },
    {
      stages: [2],
      text: '팔꿈치 관절 각',
      k: 0.55,
      pos: () =>
        Math.abs(cur.p2) < 4 * DEG ? null : [Ew[0] + 0.5 * Math.cos(cur.p1 + cur.p2 / 2), ARC_Y + 0.05, Ew[1] - 0.5 * Math.sin(cur.p1 + cur.p2 / 2)],
      tip: null,
      parent: tagRoot
    },
    { stages: [2], text: '손끝이 지나는 길', k: 0.52, pos: () => (manual ? null : [0.75, 0.3, -0.1]), tip: tipPath, parent: tagRoot },
    { stages: [2], text: '다 펴면 닿는 거리', k: 0.5, pos: () => [1.05, 0.3, 0.85], tip: tipReach, parent: tagRoot }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    def.parent.add(w);
    wraps.push({ w, def });
  }

  const apply = (): void => {
    const s = state();
    cur.p1 = s.p1;
    cur.p2 = s.p2;
    cur.yF = s.yF;
    cur.g = s.g;
    cur.phase = s.phase;
    cur.h = s.h;
    cur.peg = s.peg;
    cur.lifting = s.lifting;
    const kin = K.fk(s.p1, s.p2);
    Tw = kin.T;
    Ew = kin.E;

    arm1G.rotation.y = s.p1;
    arm2G.rotation.y = s.p2;
    j1Mark.rotation.y = 50 * s.p1;
    j2Mark.rotation.y = 50 * s.p2;
    shaftG.position.y = s.yF;
    tipShaft.position.y = (1.88 + 1.3 - s.yF) / 2; // 축 로컬: 풀리 위로 나온 부분의 가운데
    const psi = K.psiN(s.yF);
    nutPulley.rotation.y = psi;
    zPulley.rotation.y = K.PSI_RATIO * psi;
    const sh = K.beltShift(psi);
    for (let k = 0; k < NMARK; k++) {
      const b = K.beltAt(sh + (k * K.BELT_LEN) / NMARK);
      const m = beltMarks[k]!;
      m.position.set(b.x + b.nx * 0.008, 1.84, b.z + b.nz * 0.008);
      m.rotation.y = Math.atan2(-b.tz, b.tx);
    }
    const inner = 0.09 - 0.04 * s.g;
    fingerA.position.z = inner + 0.02;
    fingerB.position.z = -(inner + 0.02);
    peg.position.set(s.peg.x, s.peg.y0, s.peg.z);

    // 1단계: 기둥 앞쪽 반을 잘라 낸다
    colFull.visible = stage !== 1;
    colCut.visible = stage === 1;
    // 2단계 표시
    marks2.visible = stage === 2;
    arc1.grp.visible = stage === 2 && Math.abs(s.p1) > 2 * DEG;
    arc2.grp.visible = stage === 2 && Math.abs(s.p2) > 2 * DEG;
    ext1.visible = stage === 2;
    arc1.set(s.p1);
    arc2.set(s.p2);
    handPath.visible = stage === 2 && !manual;
    reachArc.visible = stage === 2;

    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (vis) {
        const pp = def.pos();
        if (pp === null) vis = false;
        else w.position.set(pp[0], pp[1], pp[2]);
      }
      w.visible = vis;
    }
    updateFollow();
  };

  // 위에서 본 단계: 팔(팔꿈치 둥근 끝 r .18, 손끝 r .13, 축 윗끝)이 화면 틀(평면 x −1.75~0.75, z −1.0~1.0, 축은 손끝 z ≥ −0.8)을
  // 벗어날 때만 그만큼 카메라를 옮긴다. 관절 각의 연속 함수라 움직임이 튀지 않고, 자동 동작에서는 늘 0 이다.
  const follow: [number, number, number] = [0, 0, 0];
  const shiftAxis = (pts: [number, number, number][]): number => {
    // pts: [값, 아래 한계, 위 한계] → v − hi ≤ s ≤ v − lo
    let sMin = -1e9;
    let sMax = 1e9;
    for (const [v, lo, hi] of pts) {
      sMin = Math.max(sMin, v - hi);
      sMax = Math.min(sMax, v - lo);
    }
    if (sMin > sMax) return (sMin + sMax) / 2;
    if (sMin > 0) return sMin;
    if (sMax < 0) return sMax;
    return 0;
  };
  const updateFollow = (): void => {
    if (stage !== 2) {
      follow[0] = follow[2] = 0;
      return;
    }
    follow[0] = shiftAxis([
      [Ew[0] - 0.18, -1.75, 9],
      [Ew[0] + 0.18, -9, 0.75],
      [Tw[0] - 0.13, -1.75, 9],
      [Tw[0] + 0.13, -9, 0.75]
    ]);
    follow[2] = shiftAxis([
      [Ew[1] - 0.18, -1.0, 9],
      [Ew[1] + 0.18, -9, 1.0],
      [Tw[1] - 0.13, -0.8, 9],
      [Tw[1] + 0.13, -9, 1.0]
    ]);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'j1' && id !== 'j2') return;
    const now: Cur = manual ? manState() : autoState();
    // 지금 찾아가는 중이면 그 빠르기(막대를 끄는 동안 끊기지 않고 이어 가게)
    const vel: K.V2 = manual && man.active ? K.seekVel(man.from, man.t1, man.t2, mt - man.t0, man.ts) : [0, 0];
    if (!manual || man.returning) {
      // 처음 만진다(또는 「자동으로 보기」로 돌아가는 중): 자동일 때 막대에 보이는 처음 값(어깨 −75°, 팔꿈치 85°)에서 시작하고 만진 칸만 바뀐다.
      // 부품은 받침 A 에 놓인다
      man.t1 = J1_START * DEG;
      man.t2 = J2_START * DEG;
    }
    if (id === 'j1') man.t1 = K.clamp(v, K.J1_MIN, K.J1_MAX) * DEG;
    else man.t2 = K.clamp(v, K.J2_MIN, K.J2_MAX) * DEG;
    manual = true;
    man.returning = false;
    if (stopped()) {
      // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
      man.active = false;
    } else {
      const ts = K.seekTime(K.dMax(now, man.t1, man.t2));
      const r = K.seekResume({ p1: now.p1, p2: now.p2, yF: now.yF, g: now.g }, man.t1, man.t2, vel, ts);
      man.from = r.from;
      man.ts = ts;
      man.t0 = mt - r.tau0;
      man.active = true;
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const phaseText = (): string => {
    if (manual) return '손으로 조작';
    switch (cur.phase) {
      case 0:
        return '내려가는 중';
      case 1:
        return '집는 중';
      case 2:
        return '올리는 중';
      case 3:
        return '옮기는 중';
      case 4:
        return cur.h === 0 ? '꽂는 중' : '되돌려 놓는 중';
      case 5:
        return '놓는 중';
      case 6:
        return '올리는 중';
      default:
        return '기다림';
    }
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const d = Math.hypot(Tw[0] - SX, Tw[1] - SZ);
    out.push({ label: '어깨 관절', value: `${(cur.p1 / DEG).toFixed(0)}°` });
    out.push({ label: '팔꿈치 관절', value: `${(cur.p2 / DEG).toFixed(0)}°` });
    out.push({ label: '손끝 자리(어깨에서 거리)', value: d.toFixed(2) });
    out.push({ label: '손 높이(맨 위 = 0)', value: `${(K.YUP - cur.yF).toFixed(2)} 내려감` });
    out.push({ label: '지금', value: phaseText() });
    if (stage === 2) {
      const o = K.ik(K.A, -1);
      out.push({ label: '같은 자리의 다른 자세', value: `팔꿈치를 반대로 꺾어도 같은 손끝 자리에 갈 수 있어요(부품 받침: 어깨 ${(o[0] / DEG).toFixed(0)}°, 팔꿈치 ${(o[1] / DEG).toFixed(0)}°). 「받침 위」와 「팔꿈치 반대」 단추로 두 자세를 견줄 수 있어요(5° 칸에 맞춰 손끝이 0.02쯤 어긋나요). 꽂는 구멍 위는 어깨 60°, 팔꿈치 −85°예요` });
      out.push({ label: '표시 색', value: '파랑 호 = 어깨 각, 주황 호 = 팔꿈치 각(첫째 팔 방향에서 잰 각), 회색 점선 = 기준선과 첫째 팔을 늘인 선, 초록 점선 = 손끝이 지나는 길(자동일 때만), 회색 호 = 어깨가 도는 범위(−80°~60°)에서 팔을 다 펴면 닿는 끝' });
    }
    const principle = [
      '두 팔은 선 축 둘레로만 돌아 손끝을 바닥과 나란한 면에서 옮겨요. 높이는 끝의 축 하나가 맡아요. 옆으로는 조금 휘어 맞춰 들어가고 위아래로는 단단해서 꽂는 일에 알맞아요.',
      '너트 풀리가 돌면 너트가 나사의 홈을 밀어 축이 곧게 오르내려요. 곧은 홈이 축을 붙잡아 축은 돌지 않아요.',
      '손끝 자리는 두 팔의 길이와 두 관절 각으로 정해져요. 거꾸로 손끝 자리를 정하면 두 관절 각을 계산해 모터를 돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '손목 돌림 축, 전선과 공기 관, 덮개, 제어기를 뺐어요. 집게가 둘째 팔 방향으로 함께 돌아요. 실제보다 아주 느리게 움직여요.' });
    out.push({ label: '메모', value: '나사의 홈과 너트를 크게 그렸어요. 감속 50배(모터 표시판은 관절의 50배로 돌아요)와 나사가 한 바퀴에 0.10 오르는 값은 모형 값이에요.' });
    out.push({ label: '메모', value: '시험 동작으로 같은 부품을 꽂았다가 되돌려 놓아요. 조작을 시작하면 부품은 부품 받침으로 돌아가고 집게는 열려요. 「자동으로 보기」를 누르면 손이 부품 받침 위로 가서 처음부터 다시 시작해요.' });
    if (manual) out.push({ label: '메모', value: '손으로 조작할 때 손은 맨 위에 머물러 받침·고정대 위를 지나도 닿지 않아요. 관절 각은 막대 끝(어깨 −80°~60°, 팔꿈치 −140°~140°)에서 멈춰요. 이 범위에서는 손끝이 기둥(0.64 넘게 떨어짐)이나 첫째 팔에 닿지 않아요. 손이 기둥 뒤로 가면 가려진 「집게」 이름표는 숨겨요.' });
    if (stage === 1) out.push({ label: '메모', value: '모터와 감속기가 보이게 기둥 앞쪽 반을 잘라 냈어요(살구색이 잘린 면).' });
    return out;
  };

  const snd = (dt: number, speed: number): void => {
    const id = K.closeId(tm);
    if (id !== lastClose) {
      if (!manual && speed > 0 && dt * speed < 0.5) mdPluck(520, 0.2);
      lastClose = id;
    }
  };

  return {
    group: g,
    stages: [
      { id: 'work', label: '집어서 꽂기', hint: '두 팔은 선 축 둘레로만 돌고, 높이는 끝의 축이 맡아요. 집어서 꽂는 차례를 보세요.', view: VIEWS[0]! },
      { id: 'motors', label: '모터와 나사', hint: '모터 셋이 각각 어깨, 팔꿈치, 너트를 돌려요. 너트가 돌면 나사 축이 곧게 오르내려요.', view: VIEWS[1]! },
      { id: 'top', label: '위에서 본 두 관절', hint: '파란 각과 주황 각, 두 관절 각만 정하면 손끝 자리가 정해져요. 회색 호 안이 손끝이 갈 수 있는 곳이에요.', view: VIEWS[2]! }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'j1', label: '어깨 관절 각도', min: K.J1_MIN, max: K.J1_MAX, step: 5, value: J1_START, unit: '°' },
      { id: 'j2', label: '팔꿈치 관절 각도', min: K.J2_MIN, max: K.J2_MAX, step: 5, value: J2_START, unit: '°' }
    ],
    presets: [
      // 이름표 「부품 받침」「꽂는 구멍」과 같은 낱말. 「팔꿈치 반대」는 받침 위 같은 자리에 팔꿈치를 반대로 꺾은 자세.
      // 휴대전화 폭(390)에서 한 줄에 들도록 넷만 둔다(구멍 위의 반대 자세는 어깨 60°·팔꿈치 −85°, 막대로 만들 수 있다)
      { label: '받침 위', values: { j1: J1_START, j2: J2_START } },
      { label: '구멍 위', values: { j1: -15, j2: 85 } },
      { label: '팔꿈치 반대', values: { j1: 0, j2: -85 } },
      { label: '곧게', values: { j1: 0, j2: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || man.returning) return;
      if (stopped()) {
        manual = false;
        man.active = false;
        toCycleStart();
      } else {
        const now = manState();
        const vel: K.V2 = man.active ? K.seekVel(man.from, man.t1, man.t2, mt - man.t0, man.ts) : [0, 0];
        man.returning = true;
        man.t1 = K.JA[0];
        man.t2 = K.JA[1];
        const ts = K.seekTime(K.dMax(now, man.t1, man.t2));
        const r = K.seekResume({ p1: now.p1, p2: now.p2, yF: now.yF, g: now.g }, man.t1, man.t2, vel, ts);
        man.from = r.from;
        man.ts = ts;
        man.t0 = mt - r.tau0;
        man.active = true;
      }
      apply();
    },
    isManual: () => manual && !man.returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      apply();
      snd(dt, speed);
    },
    view: VIEWS[0]!,
    followPoint: (): readonly [number, number, number] | null => (stage === 2 ? follow : null),
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
