// 136 공구 자동 바꿈 장치 — 두 손 팔이 주축의 공구와 창고의 다음 공구를 함께 잡아, 빼고, 반 바퀴 돌려 끼운다.
// 주축은 접시 용수철이 당김 막대를 끌어올려 공구의 당김 볼트를 물고, 풀림 실린더의 압축 공기가 막대를 눌러 놓는다.
// 설계표 docs/modern100-sheets/136.md · 식은 kit/k136.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 24 초, 바꾸기 두 번).
// 조작 칸은 없다: 공구 바꾸기는 기계가 스스로 하는 일이고 사람이 손으로 움직이는 부품이 없다(설계표 「조작」).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, helixFin, named, ringGeo } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k136';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const SPX = K.SPX;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, z)을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
const rectPts = (x0: number, x1: number, z0: number, z1: number): V2[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1]
];

/** 닫힌 (r, y) 단면을 돌린 몸. half 면 z ≤ 0 반쪽과 z = 0 의 잘린 면(양쪽 두 장) */
function revolve(profile: V2[], half: boolean, segs = 64): { body: THREE.BufferGeometry; cut: THREE.BufferGeometry | null } {
  const closed: V2[] = [...profile, profile[0]!];
  if (!half) return { body: lathe(closed, segs), cut: null };
  // LatheGeometry 는 φ 에서 x = r sinφ, z = r cosφ 이므로 φ π/2 ~ 3π/2 가 z ≤ 0 쪽
  const body = lathe(closed, segs / 2, Math.PI / 2, Math.PI);
  const right = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [r, y] as V2)));
  const left = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [-r, y] as V2)));
  return { body, cut: merge([right, left]) };
}
const tubeProf = (rIn: number, rOut: number, y0: number, y1: number): V2[] => [
  [rIn, y0],
  [rOut, y0],
  [rOut, y1],
  [rIn, y1]
];

/** 양면 도장(속이 보이는 반쪽 회전체·얇은 판) */
const paint2 = (color: number): THREE.MeshPhysicalMaterial => {
  const m = paint(color);
  m.side = THREE.DoubleSide;
  return m;
};

interface Arrow {
  grp: THREE.Group;
}
/** +x 방향 곧은 화살표. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const l = Math.max(0.01, len - 0.07);
  const barG = new THREE.CylinderGeometry(0.011, 0.011, l, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(l / 2, 0, 0);
  const headG = new THREE.ConeGeometry(0.032, 0.07, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(l + 0.035, 0, 0);
  for (const gg of [barG, headG]) {
    const o = mesh(gg, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp };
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

interface Tool {
  carrier: THREE.Group;
  spin: THREE.Group;
  tipBand: THREE.Mesh;
  tipFlange: THREE.Mesh;
  tipStud: THREE.Mesh;
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 세계 자리. null 이면 숨김 */
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D;
}

export default function buildD136(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  const matFrame = paint(0xc9d1d8);
  const matBracket = paint(0xb8c2ca);
  const matHead = paint2(0x8a96a0);
  const matCut = paint2(CUT);
  matCut.roughness = 0.6;
  const matSpindle = paint2(0x9aa3ad);
  const matRotor = paint2(0x3a434c);
  const matDark = paint2(0x4d5a64);
  const matBar = paint2(0x5f6b75);
  const matSpring = paint2(0xd14fa0);
  const matCylinder = paint2(0x7d8a96);
  const matArm = paint2(0x5f7d95);
  const matGripIn = paint2(0xe8c25a);
  const matMag = paint2(0xb8c2ca);
  const matPocket = paint2(0x9aa6b0);
  const matStator = paint2(0xd9822b);
  matStator.emissive = new THREE.Color(0xff9a30);
  matStator.emissiveIntensity = 0;
  const matAir = paint2(0x79b8ee);
  matAir.emissive = new THREE.Color(0x79b8ee);
  matAir.emissiveIntensity = 0;

  // ───────────── 기둥·받침 ─────────────
  g.add(named(mesh(boxGeo(-1.7, 1.15, 0.18, 3.2, -1.15, -0.9), matFrame), 'column'));
  g.add(named(mesh(boxGeo(0.6, 0.9, 2.3, 2.9, -0.9, -0.24), matBracket), 'headBracket'));
  g.add(named(mesh(boxGeo(-0.15, 0.15, 2.4, 2.7, -0.9, -0.3), matBracket), 'camBracket'));
  g.add(named(mesh(boxGeo(-1.45, -1.25, 2.72, 2.82, -0.9, 0), matBracket), 'magBracket'));

  // ───────────── 주축 머리(고정). 겉 단계는 온전히, 자른 그림 단계는 z ≤ 0 반쪽과 살구색 잘린 면 ─────────────
  const HEAD_SEG: [number, number, number][] = [
    [2.01, 2.38, 0.135],
    [2.38, 2.72, 0.2],
    [2.72, 2.88, 0.135],
    [2.88, 2.95, 0.04]
  ];
  const headFull = named(
    mesh(
      merge(
        HEAD_SEG.map(([y0, y1, r]) => {
          const s = shapeFrom(rectPts(0.51, 0.99, -0.24, 0.24));
          s.holes.push(circlePath(SPX, 0, r));
          return prism(s, y0, y1, 64);
        })
      ),
      matHead
    ),
    'headHousing'
  );
  g.add(headFull);
  const headHalfG = named(new THREE.Group(), 'headHousingCut');
  g.add(headHalfG);
  {
    const parts: THREE.BufferGeometry[] = [];
    const cuts: THREE.BufferGeometry[] = [];
    for (const [y0, y1, r] of HEAD_SEG) {
      const pts: V2[] = [
        [0.51, 0],
        [0.51, -0.24],
        [0.99, -0.24],
        [0.99, 0],
        [SPX + r, 0]
      ];
      for (let i = 1; i < 32; i++) {
        const a = (Math.PI * i) / 32;
        pts.push([SPX + r * Math.cos(a), -r * Math.sin(a)]);
      }
      pts.push([SPX - r, 0]);
      parts.push(prism(shapeFrom(pts), y0, y1, 4));
      cuts.push(boxGeo(0.51, SPX - r, y0, y1, 0, 0.003), boxGeo(SPX + r, 0.99, y0, y1, 0, 0.003));
    }
    headHalfG.add(named(mesh(merge(parts), matHead), 'headHousingHalf'));
    const c = named(mesh(merge(cuts), matCut), 'headCutFace');
    c.castShadow = false;
    headHalfG.add(c);
  }

  // 베어링·코일(머리 속이라 겉 단계에는 안 보인다 — 늘 반쪽)
  const addHalf = (name: string, prof: V2[], mat: THREE.Material, cutMat: THREE.Material, parent: THREE.Object3D, x = SPX): THREE.Mesh => {
    const { body, cut } = revolve(prof, true);
    body.translate(x, 0, 0);
    const m = named(mesh(body, mat), name);
    parent.add(m);
    if (cut !== null) {
      cut.translate(x, 0, 0);
      const cm = named(mesh(cut, cutMat), `${name}Cut`);
      cm.castShadow = false;
      parent.add(cm);
    }
    return m;
  };
  addHalf('bearings', tubeProf(0.11, 0.135, 2.03, 2.1), matSpindle, matSpindle, g);
  addHalf('bearings2', tubeProf(0.11, 0.135, 2.78, 2.85), matSpindle, matSpindle, g);
  addHalf('stator', tubeProf(0.135, 0.2, 2.4, 2.7), matStator, matStator, g);

  // ───────────── 주축(σ). 당김 막대·손가락·접시 용수철이 함께 돈다 ─────────────
  const spinG = named(new THREE.Group(), 'spindleG');
  spinG.position.set(SPX, 0, 0);
  g.add(spinG);
  const SPINDLE_PROF: V2[] = [
    [0.077, 2.0],
    [0.11, 2.0],
    [0.11, 2.88],
    [0.03, 2.88],
    [0.03, 2.75],
    [0.085, 2.75],
    [0.085, 2.42],
    [0.045, 2.42],
    [0.045, 2.29],
    [0.062, 2.29],
    [0.062, 2.22],
    [0.045, 2.22]
  ];
  const spindleFull = named(mesh(revolve(SPINDLE_PROF, false).body, matSpindle), 'spindle');
  const rotorFull = named(mesh(revolve(tubeProf(0.11, 0.125, 2.4, 2.7), false).body, matRotor), 'rotorBand');
  spinG.add(spindleFull, rotorFull);
  const spinHalfG = named(new THREE.Group(), 'spindleCut');
  spinG.add(spinHalfG);
  addHalf('spindleHalf', SPINDLE_PROF, matSpindle, matSpindle, spinHalfG, 0);
  addHalf('rotorBandHalf', tubeProf(0.11, 0.125, 2.4, 2.7), matRotor, matRotor, spinHalfG, 0);

  // 당김 막대(position.y = −db)
  const drawG = named(new THREE.Group(), 'drawbarG');
  spinG.add(drawG);
  // 물림 몸 밑에는 볼트 머리가 들어갈 홈(r .031, 깊이 .032)이 있다 — 막대가 .03 내려가도 볼트 머리(r .03, 윗면 2.31)에 박히지 않는다(검증에서 고침)
  const geoGripBody = lathe(
    [
      [0, 2.342],
      [0.031, 2.342],
      [0.031, 2.31],
      [0.04, 2.31],
      [0.04, 2.36],
      [0, 2.36]
    ],
    32
  );
  drawG.add(named(mesh(merge([cylGeo('y', 0.025, 2.36, 2.94, 0, 0, 24), geoGripBody, cylGeo('y', 0.07, 2.66, 2.7, 0, 0, 40)]), matBar), 'drawbar'));
  // 집게 손가락 넷: 위끝(막대 몸 밑)을 돌림축으로 기울어 갈고리가 바깥으로 벌어진다
  const fingerGeo = merge([ringGeo(0.018, 0.045, 2.255, 2.27, -35, 35, 0.001), ringGeo(0.032, 0.045, 2.27, 2.31, -35, 35, 0.001)]);
  fingerGeo.translate(-K.FINGER_PIVOT_R, -2.31, 0);
  const fingerPivots: THREE.Group[] = [];
  const frontFingers: THREE.Group[] = [];
  let tipFinger: THREE.Mesh | null = null;
  for (const psi of [45, 135, 225, 315]) {
    const outer = named(new THREE.Group(), `finger${psi}`);
    outer.rotation.y = -psi * DEG; // 로컬 +x → (cosψ, ·, sinψ)
    drawG.add(outer);
    const piv = new THREE.Group();
    piv.position.set(K.FINGER_PIVOT_R, 2.31, 0);
    outer.add(piv);
    piv.add(named(mesh(fingerGeo, matDark), 'finger'));
    fingerPivots.push(piv);
    if (Math.sin(psi * DEG) > 0) frontFingers.push(outer);
    if (psi === 225) tipFinger = tipMesh('tipFinger', piv, 0.045 - K.FINGER_PIVOT_R, -0.02, 0);
  }
  const tipDrawbar = tipMesh('tipDrawbar', drawG, 0, 2.5, 0.026);

  // 접시 용수철 8장(늘 반쪽): 칸 높이가 바뀌면 scale.y 로 늘이고 줄인다
  const springMeshes: THREE.Mesh[] = [];
  {
    const H0 = 0.03;
    const t = 0.006;
    const up = revolve(
      [
        [0.03, 0],
        [0.078, H0 - t],
        [0.078, H0],
        [0.03, t]
      ],
      true
    );
    const dn = revolve(
      [
        [0.03, H0 - t],
        [0.078, 0],
        [0.078, t],
        [0.03, H0]
      ],
      true
    );
    const gUp = merge([up.body, up.cut!]);
    const gDn = merge([dn.body, dn.cut!]);
    for (let i = 0; i < 8; i++) {
      const m = named(mesh(i % 2 === 0 ? gUp : gDn, matSpring), `discSpring${i}`);
      spinG.add(m);
      springMeshes.push(m);
    }
  }

  // ───────────── 풀림 실린더(고정) ─────────────
  const CYL_PARTS: V2[][] = [tubeProf(0.035, 0.12, 2.95, 2.97), tubeProf(0.1, 0.12, 2.97, 3.18), tubeProf(0.012, 0.12, 3.18, 3.2)];
  const cylFull = named(
    mesh(
      merge(
        CYL_PARTS.map((p) => {
          const b = revolve(p, false).body;
          b.translate(SPX, 0, 0);
          return b;
        })
      ),
      matCylinder
    ),
    'cylinder'
  );
  g.add(cylFull);
  const cylHalfG = named(new THREE.Group(), 'cylinderCut');
  g.add(cylHalfG);
  {
    const bodies: THREE.BufferGeometry[] = [];
    const cuts: THREE.BufferGeometry[] = [];
    for (const p of CYL_PARTS) {
      const { body, cut } = revolve(p, true);
      body.translate(SPX, 0, 0);
      cut!.translate(SPX, 0, 0.0015);
      bodies.push(body);
      cuts.push(cut!);
    }
    cylHalfG.add(named(mesh(merge(bodies), matCylinder), 'cylinderHalf'));
    const c = named(mesh(merge(cuts), matCut), 'cylinderCutFace');
    c.castShadow = false;
    cylHalfG.add(c);
  }
  g.add(named(mesh(revolve(tubeProf(0.012, 0.02, 3.2, 3.26), false).body.translate(SPX, 0, 0), matCylinder), 'airPort'));
  // 피스톤(position.y = 아랫면 y_pu): 판은 반쪽(통 속이라 겉 단계에는 안 보인다), 막대는 온전히
  const pistonG = named(new THREE.Group(), 'pistonG');
  pistonG.position.set(SPX, 3.1, 0);
  g.add(pistonG);
  addHalf('piston', tubeProf(0, 0.1, 0, 0.03), matDark, matDark, pistonG, 0);
  pistonG.add(named(mesh(cylGeo('y', 0.03, -0.12, 0, 0, 0, 24), matDark), 'pistonRod'));
  const pSpring = coilSpring('pistonSpring', 3, 0.06, 0.007, 0xd14fa0);
  pSpring.group.rotation.z = Math.PI / 2; // 로컬 +x → +y
  pSpring.group.position.set(SPX, 2.97, 0);
  g.add(pSpring.group);
  // 압축 공기(피스톤 위 칸, 늘 반쪽). 높이 1 로 만들어 scale.y
  const airG = named(new THREE.Group(), 'cylAirG');
  airG.position.set(SPX, 3.13, 0);
  g.add(airG);
  {
    const { body, cut } = revolve(tubeProf(0, 0.098, 0, 1), true);
    const air = named(mesh(merge([body, cut!]), matAir), 'cylAir');
    air.castShadow = false;
    air.userData.noAO = true;
    setMM(air, { kind: 'flow' });
    airG.add(air);
  }
  // 공기 관: 기둥 속(밸브, 그리지 않음) → 기둥 윗면 → 실린더 꼭지
  const PIPE_Y = 3.28;
  const PIPE_Z = -1.0;
  {
    const matPipe = paint(0x3a434c);
    const R = 0.012;
    g.add(
      named(
        mesh(
          merge([
            cylGeo('y', R, 3.2, PIPE_Y, SPX, PIPE_Z, 16),
            cylGeo('z', R, PIPE_Z, 0, SPX, PIPE_Y, 16),
            cylGeo('y', R, 3.26, PIPE_Y, SPX, 0, 16),
            new THREE.SphereGeometry(R, 12, 8).translate(SPX, PIPE_Y, PIPE_Z),
            new THREE.SphereGeometry(R, 12, 8).translate(SPX, PIPE_Y, 0)
          ]),
          matPipe
        ),
        'airPipe'
      )
    );
  }
  const PIPE_PTS: [number, number, number][] = [
    [SPX, 3.2, PIPE_Z],
    [SPX, PIPE_Y, PIPE_Z],
    [SPX, PIPE_Y, 0],
    [SPX, 3.255, 0]
  ];
  const pipeLen: number[] = [0];
  for (let i = 1; i < PIPE_PTS.length; i++) {
    const a = PIPE_PTS[i - 1]!;
    const b = PIPE_PTS[i]!;
    pipeLen.push(pipeLen[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const PIPE_L = pipeLen[pipeLen.length - 1]!;
  const NDOT = 8;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 10, 8), glow(0x79b8ee, 0.9), NDOT);
  dots.name = 'airFlow';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  const M4 = new THREE.Matrix4();
  const pipeAt = (s: number): [number, number, number] => {
    for (let i = 1; i < PIPE_PTS.length; i++) {
      if (s <= pipeLen[i]! || i === PIPE_PTS.length - 1) {
        const a = PIPE_PTS[i - 1]!;
        const b = PIPE_PTS[i]!;
        const f = K.clamp((s - pipeLen[i - 1]!) / (pipeLen[i]! - pipeLen[i - 1]!), 0, 1);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
    }
    return PIPE_PTS[0]!;
  };

  // ───────────── 캠 상자와 모터 ─────────────
  {
    const s = shapeFrom(rectPts(-0.3, 0.3, -0.3, 0.3));
    s.holes.push(circlePath(0, 0, 0.07));
    g.add(named(mesh(prism(s, 2.3, 2.8, 40), paint2(0x8a96a0)), 'camBox'));
  }
  const camMotor = named(mesh(merge([cylGeo('z', 0.11, 0.3, 0.56, 0, 2.55, 40), cylGeo('z', 0.08, 0.56, 0.565, 0, 2.55, 40)]), paint(0x4d5a64)), 'camMotor');
  g.add(camMotor);
  const camMark = named(new THREE.Group(), 'camMotorMarkG');
  camMark.position.set(0, 2.55, 0.565);
  g.add(camMark);
  camMark.add(named(mesh(boxGeo(-0.012, 0.07, -0.009, 0.009, 0, 0.004), paint(0xffffff)), 'camMotorMark'));

  // ───────────── 두 손 팔: armLift(오르내림) → armRot(돎) ─────────────
  const armLift = named(new THREE.Group(), 'armLift');
  armLift.position.set(0, K.ARM_Y, 0);
  g.add(armLift);
  const armRot = named(new THREE.Group(), 'armRot');
  armLift.add(armRot);
  {
    const halfRing = (cx: number, rIn: number, rOut: number, sign: number): THREE.Shape => {
      const pts: V2[] = [];
      const N = 32;
      for (let i = 0; i <= N; i++) {
        const a = (Math.PI * i) / N;
        pts.push([cx + rOut * Math.cos(a), sign * rOut * Math.sin(a)]);
      }
      for (let i = N; i >= 0; i--) {
        const a = (Math.PI * i) / N;
        pts.push([cx + rIn * Math.cos(a), sign * rIn * Math.sin(a)]);
      }
      return shapeFrom(pts);
    };
    armRot.add(
      named(
        mesh(
          merge([
            cylGeo('y', 0.12, -0.08, 0.08, 0, 0, 40),
            boxGeo(-0.66, 0.66, -0.03, 0.03, -0.06, 0.06),
            prism(halfRing(K.ARM_R, 0.085, 0.13, -1), -0.03, 0.03, 4),
            prism(halfRing(-K.ARM_R, 0.085, 0.13, 1), -0.03, 0.03, 4),
            cylGeo('y', 0.06, 0.08, 0.82, 0, 0, 32)
          ]),
          matArm
        ),
        'arm'
      )
    );
    // 반달 집게 안쪽 면(V 홈에 들어가는 면)
    armRot.add(named(mesh(merge([prism(halfRing(K.ARM_R, 0.08, 0.085, -1), -0.03, 0.03, 4), prism(halfRing(-K.ARM_R, 0.08, 0.085, 1), -0.03, 0.03, 4)]), matGripIn), 'gripperFaces'));
  }
  const tipArmBar = tipMesh('tipArmBar', armRot, 0.35, 0.031, 0);
  // 집게 반원의 닫힌 쪽 윗면(A1 은 로컬 −z, A2 는 로컬 +z)
  const tipGripper1 = tipMesh('tipGripper1', armRot, K.ARM_R, 0.031, -0.11);
  const tipGripper2 = tipMesh('tipGripper2', armRot, -K.ARM_R, 0.031, 0.11);
  const tipArmShaft = tipMesh('tipArmShaft', armLift, 0, 0.3, 0.061);

  // ───────────── 공구 창고(φ) ─────────────
  const magG = named(new THREE.Group(), 'magazineG');
  magG.position.set(K.MAG_X, 0, 0);
  g.add(magG);
  const pocketXZ = (j: number): [number, number] => {
    const a = K.pocketAngle(j) * DEG;
    return [K.POCKET_R * Math.cos(a), -K.POCKET_R * Math.sin(a)];
  };
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 0.72, 0, Math.PI * 2, false);
    for (let j = 0; j < 6; j++) {
      const [x, z] = pocketXZ(j);
      disc.holes.push(circlePath(x, z, 0.035));
    }
    magG.add(named(mesh(prism(disc, 2.3, 2.36, 72), matMag), 'magDisc'));
    magG.add(named(mesh(cylGeo('y', 0.06, 2.36, 2.72, 0, 0, 24), matMag), 'magShaft'));
    const POCKET_PROF: V2[] = [
      [0.077, 2.005],
      [0.12, 2.005],
      [0.12, 2.3],
      [0.035, 2.3],
      [0.035, 2.22],
      [0.045, 2.22]
    ];
    const ps: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 6; j++) {
      const b = revolve(POCKET_PROF, false, 48).body;
      const [x, z] = pocketXZ(j);
      b.translate(x, 0, z);
      ps.push(b);
    }
    magG.add(named(mesh(merge(ps), matPocket), 'pockets'));
  }
  g.add(named(mesh(cylGeo('y', 0.1, 2.82, 3.0, K.MAG_X, 0, 32), paint(0x4d5a64)), 'magMotor'));
  // 바꾸는 꽂이(5번)의 앞쪽 면: 창고 각 60° 에서 세계 +z 를 향한다
  const tipPocket = (() => {
    const [x, z] = pocketXZ(5);
    const a = 210 * DEG;
    return tipMesh('tipPocket', magG, x + 0.121 * Math.cos(a), 2.15, z - 0.121 * Math.sin(a));
  })();
  const tipMagRim = tipMesh('tipMagRim', g, K.MAG_X, 2.33, 0.721);

  // ───────────── 공구 ─────────────
  const geoStud = lathe(
    [
      [0, 0.22],
      [0.016, 0.22],
      [0.016, 0.27],
      [0.03, 0.27],
      [0.03, 0.31],
      [0, 0.31]
    ],
    32
  );
  const geoTaper = lathe(
    [
      [0, 0],
      [0.075, 0],
      [0.043, 0.22],
      [0, 0.22]
    ],
    48
  );
  const geoFlange = lathe(
    [
      [0, -0.12],
      [0.1, -0.12],
      [0.1, -0.095],
      [0.075, -0.095],
      [0.075, -0.025],
      [0.1, -0.025],
      [0.1, 0],
      [0, 0]
    ],
    56
  );
  const geoHolder = lathe(
    [
      [0, -0.3],
      [0.065, -0.3],
      [0.065, -0.12],
      [0, -0.12]
    ],
    40
  );
  const geoBand = revolve(tubeProf(0.06, 0.0665, -0.26, -0.16), false, 40).body;
  // 드릴 끝: 아래가 뾰족한 원뿔(위 r .03 → 아래 0)
  const geoDrillTip = new THREE.ConeGeometry(0.03, 0.04, 24);
  geoDrillTip.rotateX(Math.PI);
  geoDrillTip.translate(0, -0.68, 0);
  const geoDrillBody = merge([cylGeo('y', 0.03, -0.66, -0.3, 0, 0, 24), geoDrillTip]);
  const geoEnd = cylGeo('y', 0.04, -0.62, -0.3, 0, 0, 28);
  // 날의 나선 홈 무늬 두 줄(돌면 무늬가 흘러 공구가 도는 것이 보인다). helixFin 은 z 를 따라 감고 rotateX(−π/2) 가 z → y 로 보낸다
  const helix = (r: number, y0: number, y1: number): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const a0 of [0, Math.PI]) {
      // 피치 .32: 나선 각이 드릴 30°·엔드밀 38°(실물 범위). 높이가 오를수록 위에서 보아 반시계로 감기는 오른나선 — 주축이 위에서 보아 시계로 돌 때 깎는 방향
      const h = helixFin(r - 0.002, r + 0.003, 0.006, y0, y1, a0, (Math.PI * 2) / 0.32, 1, 36);
      h.rotateX(-Math.PI / 2);
      parts.push(h);
    }
    return merge(parts);
  };
  const geoDrillFlute = helix(0.03, -0.64, -0.3);
  const geoEndFlute = helix(0.04, -0.62, -0.3);
  const matStud = steel();
  const matTaper = paint(0xb8c2ca);
  const matFlange = paint(0x7d8a96);
  const matCutter = paint(0xd8dde3, { metalness: 0.6, roughness: 0.3 });
  const matFlute = paint(0x5f6b75);
  const makeTool = (name: string, band: number, endmill: boolean): Tool => {
    const carrier = named(new THREE.Group(), name);
    const spin = new THREE.Group();
    carrier.add(spin);
    spin.add(named(mesh(geoStud, matStud), 'pullStud'));
    spin.add(named(mesh(geoTaper, matTaper), 'taper'));
    spin.add(named(mesh(geoFlange, matFlange), 'flange'));
    spin.add(named(mesh(geoHolder, matFlange), 'holder'));
    spin.add(named(mesh(geoBand, paint(band)), 'holderBand'));
    spin.add(named(mesh(endmill ? geoEnd : geoDrillBody, matCutter), 'cutter'));
    spin.add(named(mesh(endmill ? geoEndFlute : geoDrillFlute, matFlute), 'cutterFlute'));
    const tipBand = tipMesh(`${name}TipBand`, carrier, 0, -0.21, 0.0675);
    const tipFlange = tipMesh(`${name}TipFlange`, carrier, 0, -0.11, 0.101);
    const tipStud = tipMesh(`${name}TipStud`, carrier, -0.031, 0.29, 0);
    return { carrier, spin, tipBand, tipFlange, tipStud };
  };
  const T1 = makeTool('toolBlue', 0x2f7fd8, false);
  const T2 = makeTool('toolOrange', 0xf08c1e, true);
  g.add(T1.carrier, T2.carrier);
  for (let j = 0; j < 5; j++) {
    const tl = makeTool(`toolGray${j}`, 0x9aa6b0, false);
    const [x, z] = pocketXZ(j);
    tl.carrier.position.set(x, K.TOOL_Y, z);
    tl.spin.rotation.y = j * 0.7;
    magG.add(tl.carrier);
  }

  // ───────────── 화살표 ─────────────
  // 팔이 도는 쪽(흰 굽은 화살, 팔 앞쪽 r .95, 길이 50°)
  const turnG = named(new THREE.Group(), 'armTurnArrow');
  g.add(turnG);
  const turnHeads: THREE.Mesh[] = [];
  {
    const m = glow(0xffffff, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const arc = new THREE.TorusGeometry(0.95, 0.011, 8, 40, 50 * DEG);
    arc.rotateX(-Math.PI / 2); // (x, y) → (x, ·, −y): 각 a 가 rotation.y 와 같은 쪽
    const arcM = mesh(arc, m);
    turnG.add(arcM);
    // 촉: +쪽 끝(a = 50°, 반시계로 갈 때) / 0 쪽 끝(시계로 갈 때)
    for (const [a, sgn] of [
      [50, 1],
      [0, -1]
    ] as [number, number][]) {
      const head = new THREE.ConeGeometry(0.032, 0.07, 16);
      const tan = v3(-Math.sin(a * DEG), 0, -Math.cos(a * DEG)).multiplyScalar(sgn);
      head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), tan));
      head.translate(0.95 * Math.cos(a * DEG) + tan.x * 0.035, 0, -0.95 * Math.sin(a * DEG) + tan.z * 0.035);
      const hm = mesh(head, m);
      turnG.add(hm);
      turnHeads.push(hm);
    }
    turnG.rotation.y = -115 * DEG; // 50° 호의 가운데가 세계 +z(앞)
    turnG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(turnG, { kind: 'arrow' });
  }
  const liftArrow = makeArrow('armLiftArrow', 0xffffff, 0.25);
  g.add(liftArrow.grp);
  const airArrow = makeArrow('airPush', 0x3f9fe0, 0.14);
  airArrow.grp.rotation.z = -Math.PI / 2;
  airArrow.grp.position.set(SPX, 3.15, 0.14);
  g.add(airArrow.grp);
  const springArrow = makeArrow('springPull', 0xd14fa0, 0.14);
  springArrow.grp.rotation.z = Math.PI / 2;
  springArrow.grp.position.set(SPX, 2.62, 0.14);
  g.add(springArrow.grp);
  // 손으로 공구를 받치는 힘(보라, 위로): 「공구풀기 단추」로 손가락이 벌어졌는데 팔이 공구를 잡고 있지 않을 때만. 테 밑면 앞쪽에서 위로
  const HAND_LEN = 0.12;
  const handArrow = makeArrow('handHold', 0x7a4fd0, HAND_LEN);
  handArrow.grp.rotation.z = Math.PI / 2;
  g.add(handArrow.grp);
  const tipHand = tipMesh('tipHand', handArrow.grp, HAND_LEN * 0.7, 0, 0);

  // 고정 지시선 자리
  const tipHead = tipMesh('tipHead', g, SPX, 2.6, 0.241);
  const tipCam = tipMesh('tipCam', g, 0, 2.55, 0.566);
  const tipSpringCut = tipMesh('tipSpringCut', g, SPX + 0.04, 2.55, 0.001);
  const tipCylCut = tipMesh('tipCylCut', g, SPX + 0.11, 3.1, 0.002);
  const tipAir = tipMesh('tipAir', g, SPX - 0.05, 3.165, 0.001);
  const tipCoil = tipMesh('tipCoil', g, SPX - 0.17, 2.55, 0.001);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let pose = K.poseAt(0);
  /** 지금 주축에 꽂힌 공구(없으면 −1) */
  let inSpindle = 0;
  // 조작: 「순서」는 시각 tm 을 손으로 정하고(목표 tTgt 로 부드럽게 간다), 「공구풀기 단추」는 실린더를 max(자동 p, 누름) 으로 누른다
  let manual = false;
  let seqVal = 0; // 0~100
  let tBase = 0; // 조작을 시작한 바꾸기의 처음 시각(12 의 배수, 풀지 않은 시각)
  let rTgt = 0; // 단추 누름 목표 0~1
  let rCur = 0; // 지금 누름 0~1
  let rVel = 0; // 누름이 바뀌는 쪽(notes·화살표용)
  let tRate = 1; // 시각이 흐르는 빠르기(자동 1, 조작 중에는 순서 막대를 따라가는 빠르기 — 멈추면 0, 되감으면 음수). 화살표·notes 의 움직임 쪽에 곱한다
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const tTgt = (): number => tBase + K.cOfSeq(seqVal);
  /** 지금 손가락이 벌어졌는데 팔이 공구를 잡지 않았는가(손으로 받쳐야 함) */
  let needHand = false;
  let drop = 0;

  const wp = (o: THREE.Object3D): THREE.Vector3 => {
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };
  const off = (o: THREE.Object3D, dx: number, dy: number, dz: number): [number, number, number] => {
    const p = wp(o);
    return [p.x + dx, p.y + dy, p.z + dz];
  };
  /**
   * 「반달 집게」 이름표는 창고 쪽 집게만 따라간다(주축 쪽 집게는 이 구도에서 주축 머리 밑에 가려진다).
   * 잡으러 갈 때(1.6~5.2초)와 놓고 돌아올 때(6.4~10초)만 보이고, 팔이 반 바퀴 도는 동안은 숨긴다(두 집게가 자리를 바꾸므로).
   */
  const gripTagPos = (side: 1 | 2): [number, number, number] | null => {
    const { k, c } = pose;
    let want: 1 | 2 | 0 = 0;
    if (c >= 1.6 && c < 5.2) want = k === 0 ? 2 : 1;
    else if (c >= 6.4 && c < 10) want = k === 0 ? 1 : 2;
    if (want !== side) return null;
    const lx = side === 1 ? K.ARM_R : -K.ARM_R;
    const th = pose.theta * DEG;
    return [lx * Math.cos(th) + 0.3, K.ARM_Y + pose.Y + 0.4, -lx * Math.sin(th) + 0.3];
  };

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { stages: [0], text: '주축 머리', k: 0.62, pos: () => [0.8, 3.12, 1.0], tip: tipHead },
    { stages: [0], text: '공구 창고', k: 0.62, pos: () => [-1.5, 3.0, 0.9], tip: tipMagRim },
    { stages: [0], text: '두 손 팔', k: 0.6, pos: () => off(armLift, 0.45, 0.9, 0.95), tip: tipArmBar },
    { stages: [0], text: '캠 상자와 모터', k: 0.58, pos: () => [-0.15, 3.15, 0.75], tip: tipCam },
    { stages: [0], text: '파란 띠 공구', k: 0.55, pos: () => off(T1.carrier, 0.3, -0.55, 0.3), tip: T1.tipBand },
    { stages: [0], text: '주황 띠 공구', k: 0.55, pos: () => off(T2.carrier, 0.3, -0.55, 0.3), tip: T2.tipBand },
    { stages: [1], text: '반달 집게', k: 0.52, pos: () => gripTagPos(1), tip: tipGripper1 },
    { stages: [1], text: '반달 집게', k: 0.52, pos: () => gripTagPos(2), tip: tipGripper2 },
    { stages: [1], text: 'V 홈 테', k: 0.5, pos: () => off(T1.carrier, 0.42, -0.3, 0.3), tip: T1.tipFlange },
    { stages: [1], text: '공구 꽂이', k: 0.5, pos: () => [-1.2, 2.55, 0.45], tip: tipPocket },
    { stages: [1], text: '팔 축(돌고 오르내림)', k: 0.5, pos: () => [0.45, 2.55, 0.4], tip: tipArmShaft },
    { stages: [2], text: '당김 막대', k: 0.48, pos: () => [1.25, 2.95, 0.25], tip: tipDrawbar },
    { stages: [2], text: '접시 용수철', k: 0.48, pos: () => [1.3, 2.62, 0.25], tip: tipSpringCut },
    { stages: [2], text: '집게 손가락', k: 0.46, pos: () => [1.25, 2.2, 0.25], tip: tipFinger! },
    { stages: [2], text: '당김 볼트', k: 0.46, pos: () => (inSpindle === 0 ? [0.25, 2.3, 0.25] : null), tip: T1.tipStud },
    { stages: [2], text: '당김 볼트', k: 0.46, pos: () => (inSpindle === 1 ? [0.25, 2.3, 0.25] : null), tip: T2.tipStud },
    { stages: [2], text: '풀림 실린더', k: 0.46, pos: () => [1.3, 3.22, 0.25], tip: tipCylCut },
    { stages: [2], text: '압축 공기', k: 0.46, pos: () => (pose.p > 0.02 ? [0.25, 3.18, 0.25] : null), tip: tipAir },
    { stages: [2], text: '주축 모터 코일', k: 0.46, pos: () => [0.2, 2.62, 0.25], tip: tipCoil },
    { stages: [0, 1, 2], text: '손으로 받치는 힘', k: 0.5, pos: () => (needHand ? off(handArrow.grp, 0.4, HAND_LEN + 0.02, 0.15) : null), tip: tipHand }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  const placeTool = (tl: Tool, n: 0 | 1): void => {
    const w = K.toolWorld(n, pose, stage !== 2);
    const dn = n === inSpindle ? drop : 0;
    tl.carrier.position.set(w.x, w.y - dn, w.z);
    tl.spin.rotation.y = w.yaw * DEG;
  };

  const apply = (): void => {
    const base = K.poseAt(tm);
    // 단추 누름은 실린더를 더 누를 수만 있다(자동 순서가 누르는 동안은 그대로)
    const pEff = Math.max(base.p, rCur);
    const byHand = rCur > base.p;
    const dbE = K.dbOf(pEff);
    pose = {
      ...base,
      dTheta: base.dTheta * tRate,
      dY: base.dY * tRate,
      dSigma: base.dSigma * Math.abs(tRate),
      dPhi: base.dPhi * tRate,
      p: pEff,
      dp: byHand ? rVel : base.dp * tRate,
      db: dbE,
      o: K.oOf(dbE)
    };
    const ps = pose;
    {
      const h1 = K.placeOf(0, ps.k, ps.c).holder;
      const h2 = K.placeOf(1, ps.k, ps.c).holder;
      inSpindle = h1 === 'spindle' ? 0 : h2 === 'spindle' ? 1 : -1;
    }
    needHand = inSpindle >= 0 && ps.o > 0.0005 && K.gripDist(ps.theta) > 0.005;
    drop = inSpindle >= 0 ? K.handDrop(ps.o, ps.theta) : 0;
    const cut = stage === 2;
    // 팔
    armLift.position.y = K.ARM_Y + ps.Y;
    armRot.rotation.y = ps.theta * DEG;
    // 주축: 자른 그림 단계에서는 돌리지 않는다(자른 반쪽이 함께 돌면 틀려 보인다)
    spinG.rotation.y = cut ? 0 : -ps.sigma;
    drawG.position.y = -ps.db;
    const beta = K.fingerTilt(ps.o);
    for (const piv of fingerPivots) piv.rotation.z = beta;
    const top = 2.66 - ps.db;
    const cell = (top - 2.42) / 8;
    for (let i = 0; i < 8; i++) {
      const m = springMeshes[i]!;
      m.position.y = 2.42 + i * cell;
      m.scale.y = cell / 0.03;
    }
    matStator.emissiveIntensity = (1.2 * ps.dSigma) / K.W0;
    // 실린더
    const ypu = 3.1 - 0.07 * ps.p;
    pistonG.position.y = ypu;
    pSpring.set(ypu - 2.97);
    airG.visible = ps.p > 0.02;
    airG.position.y = ypu + 0.03;
    airG.scale.y = Math.max(0.001, 3.18 - (ypu + 0.03));
    matAir.emissiveIntensity = 0.4 * ps.p;
    // 공기 관의 점: p 가 오르면 실린더 쪽으로, 내리면 기둥 쪽으로 흐르고 그 밖에는 멈춘다
    dots.visible = ps.p > 0.02;
    {
      const phase = 1.5 * ps.p;
      for (let i = 0; i < NDOT; i++) {
        let f = (i / NDOT + phase) % 1;
        if (f < 0) f += 1;
        const [x, y, z] = pipeAt(f * PIPE_L);
        M4.makeTranslation(x, y, z);
        dots.setMatrixAt(i, M4);
      }
      dots.instanceMatrix.needsUpdate = true;
    }
    // 창고·캠 모터
    magG.rotation.y = ps.phi * DEG;
    camMark.rotation.z = -ps.mu;
    // 공구
    placeTool(T1, 0);
    placeTool(T2, 1);
    camMotor.visible = stage !== 2;
    camMark.visible = stage !== 2;

    // 보이기
    headFull.visible = !cut;
    headHalfG.visible = cut;
    spindleFull.visible = !cut;
    rotorFull.visible = !cut;
    spinHalfG.visible = cut;
    cylFull.visible = !cut;
    cylHalfG.visible = cut;
    for (const f of frontFingers) f.visible = !cut;

    // 화살표
    const turning = Math.abs(ps.dTheta) > 5;
    turnG.visible = stage === 1 && turning;
    turnG.position.y = 2.06 + ps.Y;
    turnHeads[0]!.visible = ps.dTheta > 0;
    turnHeads[1]!.visible = ps.dTheta < 0;
    const lifting = Math.abs(ps.dY) > 0.05;
    liftArrow.grp.visible = stage === 1 && lifting;
    liftArrow.grp.position.set(-0.2, K.ARM_Y + ps.Y, 0.35);
    liftArrow.grp.rotation.z = ps.dY > 0 ? Math.PI / 2 : -Math.PI / 2;
    airArrow.grp.visible = cut && (ps.dp > 0 || ps.p > 0.98);
    springArrow.grp.visible = cut && ps.db < 0.005 && inSpindle >= 0;
    handArrow.grp.visible = needHand;
    if (needHand) handArrow.grp.position.set(SPX, K.TOOL_Y - drop - 0.12 - 0.006 - HAND_LEN, 0.085);

    g.updateMatrixWorld(true);
    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (vis) {
        const pp = def.pos();
        if (pp === null) vis = false;
        else w.position.set(pp[0], pp[1], pp[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const ps = pose;
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: manual && ps.c <= K.SEQ_C0 + 0.001 ? '팔이 처음 자리(바꾸기 전, 주축은 멈춤)' : K.phaseText(ps.k, ps.c) });
    out.push({ label: '주축의 공구', value: inSpindle === 0 ? '파란 띠' : inSpindle === 1 ? '주황 띠' : '팔에 들림' });
    out.push({ label: '팔이 돈 각', value: `${(((ps.theta % 360) + 360) % 360).toFixed(0)}°` });
    out.push({ label: '팔 높이', value: `${((-ps.Y * 100) / K.DROP).toFixed(0)}% 내려감` });
    let clampTxt: string;
    if (ps.db >= 0.005) clampTxt = ps.o > 0.001 ? '놓음(손가락이 벌어짐)' : ps.dp > 0 ? '막대가 눌려 내려가는 중' : '용수철이 막대를 끌어올리는 중';
    else if (ps.dp > 0) clampTxt = '실린더가 막대를 누르기 시작';
    else if (ps.dp < 0) clampTxt = '용수철이 막대를 끌어올리는 중';
    else clampTxt = inSpindle >= 0 ? '공구를 물고 있음' : '닫힘';
    out.push({ label: '주축', value: clampTxt });
    if (rCur > 0.005 || manual) out.push({ label: '공구풀기 단추', value: `${Math.round(rCur * 100)}% 누름` });
    if (needHand) out.push({ label: '손', value: '팔이 공구를 잡고 있지 않아요. 손가락이 벌어지면 공구가 빠지므로 손으로 받치고 눌러요(보라 화살표).' });
    const principle = [
      '두 손 팔이 쓰던 공구와 다음 공구를 한꺼번에 잡아 반 바퀴 돌려요. 그래서 한 번에 바꿀 수 있어요.',
      '반달 집게는 열린 쪽으로 다가가 V 홈에 들어가요. 공구는 홈 위 테가 집게에 걸려 떨어지지 않아요.',
      '접시 용수철이 늘 당김 막대를 끌어올려 공구를 물어요. 놓을 때만 압축 공기가 막대를 눌러요. 그래서 전기가 끊겨도 공구가 빠지지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const colors = [
      '파란 띠 = 처음 주축에 있던 드릴, 주황 띠 = 창고에서 꺼내는 엔드밀, 회색 띠 = 창고에 남은 공구. 캠 모터의 흰 막대가 돌면 캠 상자가 일하는 중이에요. 하늘색 점 = 실린더로 들어가거나 빠지는 압축 공기.',
      '흰 굽은 화살표 = 팔이 도는 쪽, 흰 곧은 화살표 = 팔이 오르내리는 쪽. 노란 면 = 반달 집게의 안쪽(V 홈에 들어가는 면). 하늘색 점 = 압축 공기.',
      '하늘색 = 압축 공기(관의 점은 공기가 흐르는 쪽), 하늘색 화살표 = 공기가 피스톤을 미는 힘, 분홍 화살표 = 접시 용수철이 막대를 끌어올리는 힘, 살구색 = 자른 면, 코일이 빛나면 주축이 도는 중.'
    ];
    out.push({ label: '색과 화살표', value: `${colors[stage]!} 보라 화살표 = 공구풀기 단추를 누를 때 손으로 공구를 받치는 힘.` });
    out.push({ label: '메모', value: '꽂이를 여섯 개로 줄이고, 팔이 공구를 붙잡는 핀·베어링 구슬·일감을 뺐어요. 캠 상자 속의 캠과 기둥 속의 공기 밸브는 그리지 않았어요. 압축 공기는 기둥 속 밸브에서 관을 따라 실린더 위 칸으로 들어가고, 주축이 공구를 다시 물 때는 같은 관으로 밸브를 거쳐 빠져요.' });
    out.push({ label: '메모', value: '아주 느리게 그렸고, 당김 막대가 움직이는 양과 손가락이 벌어지는 양을 크게 그렸어요. 깎는 일은 빼고 주축이 잠깐 도는 것으로만 나타냈어요.' });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '속을 보이려고 주축 머리·주축·실린더의 앞쪽 반을 잘라 냈어요. 자른 그림이라 주축이 돌 때도 멈춘 채 보여요(코일 빛으로 도는 때를 알 수 있어요). 앞쪽 손가락 둘과, 주축을 가리는 캠 상자 모터도 이 단계에서 숨겼어요. 되풀이하려고 두 번 바꾼 뒤 창고를 처음 자리로 돌려요.'
          : stage === 1
            ? '주축 쪽 집게는 이 구도에서 주축 머리 밑에 가려져요. 창고 쪽 집게를 보세요 — 두 집게는 한 팔이라 똑같이 잡고 놓아요. 되풀이하려고 두 번 바꾼 뒤 창고를 처음 자리로 돌려요.'
            : '되풀이하려고 두 번 바꾼 뒤(파랑 → 주황 → 파랑) 창고를 처음 자리로 돌려요. 주축 속은 「주축이 물고 놓기」 단계에서 보세요.'
    });
    return out;
  };

  const snd = (t0: number, t1: number, d: number): void => {
    if (d <= 0 || d >= 0.5) return;
    const a = K.wrapT(t0) % K.HALF;
    const b = K.wrapT(t1) % K.HALF;
    const crossed = (x: number): boolean => (a <= b ? a < x && x <= b : a < x || x <= b);
    if (crossed(K.T_RELEASE)) mdPluck(180, 0.15);
    else if (crossed(K.T_CLAMP)) mdPluck(330, 0.15);
  };

  const VIEW0 = { pos: [0.3, 2.7, 3.45] as [number, number, number], target: [-0.45, 1.98, -0.2] as [number, number, number] };
  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '공구 바꾸기',
        hint: '팔이 돌아 두 공구를 잡고, 빼고, 반 바퀴 돌려 끼워요. 파랑과 주황 공구가 자리를 바꿔요.',
        view: VIEW0
      },
      {
        id: 'arm',
        label: '두 손 팔',
        hint: '반달 집게가 공구의 V 홈에 들어가요. 집게가 열린 쪽으로 다가가 잡고, 반대로 돌아 놓아요.',
        view: { pos: [0.22, 2.45, 2.75], target: [-0.05, 1.82, -0.05] }
      },
      {
        id: 'clamp',
        label: '주축이 물고 놓기',
        hint: '접시 용수철이 당김 막대를 끌어올려 볼트를 물어요. 실린더 공기가 막대를 누르면 손가락이 벌어져요.',
        view: { pos: [1.5, 2.72, 1.92], target: [0.72, 2.55, 0] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'seq', label: '순서 (팔이 공구를 바꾸는 차례)', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'release', label: '공구풀기 단추 (주축 머리, 손으로 누름)', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'seq' && id !== 'release') return;
      if (!manual) {
        // 조작을 시작한 바꾸기를 정한다: 이미 바꾸기가 끝났으면(c ≥ 9.6) 다음 바꾸기로 — 시각을 앞으로만 돌려 이어 간다
        manual = true;
        const p0 = K.poseAt(tm);
        tBase = tm - p0.c + (p0.c >= K.SEQ_C1 ? K.HALF : 0);
      }
      if (id === 'seq') seqVal = K.clamp(v, 0, 100);
      else rTgt = K.clamp(v, 0, 100) / 100;
      if (stopped()) {
        // 정지 중이거나 아직 움직인 적이 없으면 바로 그 자세
        tm = tTgt();
        rCur = rTgt;
        rVel = 0;
        tRate = 0;
      }
      apply();
    },
    resetControls(): void {
      if (!manual && rTgt === 0) return;
      manual = false;
      seqVal = 0;
      rTgt = 0;
      // 시각은 지금 자리에서 그대로 이어 가고, 단추 누름만 부드럽게 0 으로 돌아간다(정지 중이면 바로)
      if (stopped()) {
        rCur = 0;
        rVel = 0;
      }
      tRate = 1;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const t0 = tm;
      if (manual) {
        // 순서 막대의 자리로 부드럽게 간다(빠르기 한계 1초에 4초 몫)
        const diff = tTgt() - tm;
        const step = diff * (1 - Math.exp(-6 * Math.abs(dt)));
        const lim = 4 * Math.abs(dt);
        const dtm = Math.abs(diff) < 1e-4 ? diff : K.clamp(step, -lim, lim);
        tm += dtm;
        tRate = Math.abs(dt) > 1e-6 && Math.abs(dtm) > 1e-5 ? dtm / Math.abs(dt) : 0;
      } else {
        tm += d;
        tRate = 1;
      }
      const rPrev = rCur;
      const dr = rTgt - rCur;
      rCur = Math.abs(dr) < 1e-4 ? rTgt : rCur + dr * (1 - Math.exp(-8 * Math.abs(dt)));
      rVel = rCur - rPrev;
      apply();
      if (!manual) snd(t0, tm, d);
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
