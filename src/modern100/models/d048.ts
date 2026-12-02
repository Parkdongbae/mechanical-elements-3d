// 048 비행기의 움직이는 날개 면 — 날개와 꼬리의 판(보조 날개·승강타·방향타·내림 판)을 꺾으면 공기의 방향이 바뀌고,
// 공기는 판에 반대 방향으로 힘을 준다. 0단계는 받침의 공을 중심으로 기체가 옆으로 기울고, 코를 들고, 코를 왼쪽으로 돈다(판의 각을 시간으로 쌓은 값).
// 1·2단계는 꼬리와 날개의 단면, 3단계는 조종간과 페달로 힘과 돌리려는 방향을 본다(자동은 수평, 조작하면 0단계와 같은 자세로 움직임). 설계표 docs/modern100-sheets/048.md · 식은 kit/k048.ts.
// 좌표: 오른쪽 +x, 위 +y, 코는 −z(뒤에서 본 화면). 기체 그룹의 순서는 airframe(yaw) → airframePitch(pitch) → airframeRoll(roll) → 기체 부품. 중심 PV = (0, 1.30, 0).
// 크기: 특정 기종이 아닌 설명 모형. 동체와 판을 굵게 하고 판이 꺾이는 각과 기체의 움직임을 크게 했다. 1·2단계의 단면은 다른 크기다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k048';

const DEG = K.DEG;
const PI = Math.PI;
const PV_Y = 1.3;
const SEC_Y = 1.7;
const YELLOW = 0xf2b619;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const RED = 0xd8432f;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 판 하나: shape 의 첫 축은 뒤(+z), 둘째 축은 두께, 폭(x) 만큼 압출해 가운데 기준으로 놓는다 */
function panelGeo(s: K.PanelSpec, width: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(K.panelPts(s)), width, 0, 24);
  g.rotateY(-PI / 2);
  return g;
}

// ───────────── 화살표(깊이 검사를 끄고 나중에 그린다). 로컬 +x 로 뻗는다 ─────────────
const HEAD = 0.09;
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function finishArrow(grp: THREE.Group, meshes: THREE.Mesh[]): void {
  for (const m of meshes) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
function makeArrow(color: number, name: string): Arrow {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  finishArrow(grp, [shaft, head]);
  return { grp, shaft, head };
}
function setArrow(a: Arrow, x: number, y: number, z: number, angDeg: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = angDeg * DEG;
  a.shaft.scale.x = Math.max(1e-4, len - HEAD);
  a.head.position.x = len - HEAD;
}
/** 점들을 따라 굽은 화살표(끝의 원뿔은 마지막 구간의 방향) */
function makeArcArrow(color: number, name: string, pts: THREE.Vector3[]): THREE.Group {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.015, 10, false), mat);
  const n = pts.length;
  const tdir = pts[n - 1]!.clone().sub(pts[n - 2]!).normalize();
  const head = mesh(new THREE.ConeGeometry(0.045, HEAD, 16), mat);
  head.quaternion.setFromUnitVectors(v3(0, 1, 0), tdir);
  head.position.copy(pts[n - 1]!).addScaledVector(tdir, HEAD / 2);
  grp.add(tube, head);
  finishArrow(grp, [tube, head]);
  return grp;
}

export default function buildD048(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.0));

  // ───────────── 재질 ─────────────
  const matBody = paint(0xb9cfe0);
  const matFixed = paint(0x7696ad);
  const matStand = paint(0x526676);
  const matBall = paint(YELLOW);
  const matGlass = paint(0x35536e, { roughness: 0.25 });
  const matAilL = paint(BLUE);
  const matAilR = paint(ORANGE);
  const matFlap = paint(0xf2b619);
  const matElev = paint(GREEN);
  const matRudder = paint(RED);
  const matBase = paint(0x758794);
  const matGrip = paint(0x3d4b58);
  const matPedal = paint(YELLOW);
  const matBoard = paint(0x6f8fa3);

  // ═════════════ 비행기·조종 장치(0·3단계) ═════════════
  const planeG = named(new THREE.Group(), 'planeSet');
  g.add(planeG);
  // 받침: 바닥 → 가는 기둥 → 노란 공
  planeG.add(
    named(
      mesh(
        lathe(
          [
            [0, 0.18],
            [0.14, 0.18],
            [0.14, 0.23],
            [0.06, 0.28],
            [0.04, 1.235],
            [0, 1.235]
          ],
          48
        ),
        matStand
      ),
      'standColumn'
    )
  );
  planeG.add(
    (() => {
      const m = named(mesh(new THREE.SphereGeometry(0.065, 32, 20), matBall), 'standBall');
      m.position.set(0, PV_Y, 0);
      return m;
    })()
  );

  // 기체: 이 그룹 안의 부품은 PV 를 원점으로 한 로컬 좌표
  const airframe = named(new THREE.Group(), 'airframe');
  airframe.position.set(0, PV_Y, 0);
  const pitchG = named(new THREE.Group(), 'airframePitch');
  const rollG = named(new THREE.Group(), 'airframeRoll');
  planeG.add(airframe);
  airframe.add(pitchG);
  pitchG.add(rollG);

  // 동체: 단면을 lathe 로 만들어 앞뒤 축(z)에 놓는다(코 −z)
  {
    const fg = lathe(
      [
        [0, -1.55],
        [0.08, -1.5],
        [0.15, -1.38],
        [0.19, -1.15],
        [0.19, 0.65],
        [0.06, 1.62],
        [0, 1.65]
      ],
      64
    );
    fg.rotateX(PI / 2);
    fg.translate(0, 0.42, 0);
    rollG.add(named(mesh(fg, matBody), 'fuselage'));
  }
  // 받침과 동체를 잇는 짧은 기둥(기체와 함께 돈다)
  rollG.add(named(mesh(cylGeo('y', 0.035, 0.055, 0.24, 0, 0, 24), matStand), 'standPost'));
  // 조종석 유리: 동체 겉에서 0.002 띄운 얇은 활 모양 판
  {
    const gg = extrude(annularSector(0.192, 0.196, (90 - 26) * DEG, (90 + 26) * DEG), 0.28, 0, 8);
    gg.translate(0, 0.42, -0.96);
    const m = named(mesh(gg, matGlass), 'cockpitGlass');
    m.castShadow = false;
    rollG.add(m);
  }
  // 고정된 날개(뒤쪽으로 젖힌 모양): 평면 네 점 (x, z), 높이 0.335~0.385
  const wingGeo = (sx: number): THREE.BufferGeometry => {
    const s = shapeFrom([
      [sx * 0.17, 0.42],
      [sx * 1.8, 0.18],
      [sx * 1.8, -0.205],
      [sx * 0.17, -0.205]
    ]);
    const geo = extrude(s, 0.05, 0, 1);
    geo.rotateX(-PI / 2); // 모양의 y → −z, 압출 z → y
    geo.translate(0, 0.36, 0);
    return geo;
  };
  rollG.add(named(mesh(wingGeo(-1), matFixed), 'mainWingLeft'));
  rollG.add(named(mesh(wingGeo(1), matFixed), 'mainWingRight'));
  // 날개 가장자리(뒤로 나온 얇은 칸막이)
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      for (const [a, b] of [
        [0.17, 0.27],
        [1.03, 1.07],
        [1.77, 1.8]
      ] as const) {
        parts.push(boxGeo(Math.min(sx * a, sx * b), Math.max(sx * a, sx * b), 0.345, 0.375, 0.205, 0.41));
      }
    }
    rollG.add(named(mesh(merge(parts), matFixed), 'wingEdge'));
  }
  // 보조 날개(왼쪽 파랑 · 오른쪽 주황)와 내림 판(노랑): 축은 고정된 날개의 뒷면에서 0.025 뒤
  const aileronGeo = panelGeo(K.AILERON, 0.68);
  const flapGeo = panelGeo(K.FLAP, 0.74);
  const ailL = named(new THREE.Group(), 'aileronLeft');
  ailL.position.set(-1.42, 0.36, 0.23);
  const ailLPanel = named(mesh(aileronGeo, matAilL), 'aileronLeftPanel');
  ailL.add(ailLPanel);
  const ailR = named(new THREE.Group(), 'aileronRight');
  ailR.position.set(1.42, 0.36, 0.23);
  const ailRPanel = named(mesh(aileronGeo, matAilR), 'aileronRightPanel');
  ailR.add(ailRPanel);
  rollG.add(ailL, ailR);
  const flapLeft = named(mesh(flapGeo, matFlap), 'wingFlapLeft');
  flapLeft.position.set(-0.65, 0.36, 0.23);
  const flapRight = named(mesh(flapGeo, matFlap), 'wingFlapRight');
  flapRight.position.set(0.65, 0.36, 0.23);
  rollG.add(flapLeft, flapRight);
  // 수평 꼬리와 승강타(두 판은 같은 그룹)
  rollG.add(named(mesh(boxGeo(-0.62, 0.62, 0.44, 0.48, 1.06, 1.365), matFixed), 'tailPlane'));
  const elevators = named(new THREE.Group(), 'elevators');
  elevators.position.set(0, 0.46, 1.385);
  const elevGeo = panelGeo(K.ELEVATOR, 0.48);
  const elevLeft = named(mesh(elevGeo, matElev), 'elevatorLeft');
  elevLeft.position.x = -0.36;
  const elevRight = named(mesh(elevGeo, matElev), 'elevatorRight');
  elevRight.position.x = 0.36;
  elevators.add(elevLeft, elevRight);
  rollG.add(elevators);
  // 수직 꼬리와 방향타
  {
    const s = shapeFrom([
      [0.5, 1.0],
      [0.5, 1.365],
      [1.15, 1.365],
      [1.15, 1.2]
    ]); // (y, z) — 압출 방향이 x
    const geo = extrude(s, 0.045, 0, 1);
    permuteXYZtoZXY(geo); // x = 압출, y = 모양의 x, z = 모양의 y
    rollG.add(named(mesh(geo, matFixed), 'finPlane'));
  }
  const rudder = named(new THREE.Group(), 'rudder');
  rudder.position.set(0, 0.875, 1.385);
  const rudderGeo = panelGeo(K.RUDDER, 0.51);
  rudderGeo.rotateZ(PI / 2);
  const rudderMesh = named(mesh(rudderGeo, matRudder), 'rudderPanel');
  rudder.add(rudderMesh);
  rollG.add(rudder);

  // 조종 장치(바닥에 놓인 받침 위): 조종간과 페달
  planeG.add(named(mesh(boxGeo(-1.82, -1.08, 0.18, 0.46, 1.25, 1.85), matBase), 'controlBase'));
  const stick = named(new THREE.Group(), 'controlStick');
  stick.position.set(-1.25, 0.51, 1.52);
  stick.rotation.order = 'YXZ';
  stick.add(named(mesh(new THREE.SphereGeometry(0.05, 20, 14), matGrip), 'stickBall'));
  stick.add(named(mesh(cylGeo('y', 0.022, 0.03, 0.43, 0, 0, 16), matGrip), 'stickRod'));
  const handle = named(mesh(boxGeo(-0.09, 0.09, 0.4, 0.45, -0.04, 0.04), matGrip), 'stickHandle');
  stick.add(handle);
  planeG.add(stick);
  const pedalGeo = new THREE.BoxGeometry(0.12, 0.14, 0.05);
  const pedalLeft = named(mesh(pedalGeo, matPedal), 'pedalLeft');
  pedalLeft.position.set(-1.68, 0.53, 1.52);
  const pedalRight = named(mesh(pedalGeo, matPedal), 'pedalRight');
  pedalRight.position.set(-1.5, 0.53, 1.52);
  planeG.add(pedalLeft, pedalRight);

  // ═════════════ 단면(1·2단계) ═════════════
  const airG = named(new THREE.Group(), 'airSet');
  g.add(airG);
  airG.add(named(mesh(boxGeo(-2.15, 2.15, 0.18, 3.1, -0.34, -0.28), matBoard), 'airBoard'));
  const sectionG = named(new THREE.Group(), 'airSection');
  sectionG.position.set(0, SEC_Y, 0);
  airG.add(sectionG);
  {
    const geo = extrude(shapeFrom(K.sectionOutline()), 0.34, 0, 24);
    geo.translate(0, 0, -0.11); // z −0.28 ~ 0.06
    sectionG.add(named(mesh(geo, matBody), 'fixedSection'));
  }
  const movePivot = named(new THREE.Group(), 'movingPivot');
  movePivot.position.set(0.45, 0, 0);
  sectionG.add(movePivot);
  const matMoveTail = paint(GREEN);
  const matMoveFlap = paint(0xf2b619);
  let movingSection: THREE.Mesh;
  {
    const s = shapeFrom(K.panelPts(K.SECTION_PANEL, 40));
    s.holes.push(pathFrom(circlePts(0.033, 32)));
    const geo = extrude(s, 0.33, 0, 24);
    geo.translate(0, 0, -0.105); // z −0.27 ~ 0.06
    movingSection = named(mesh(geo, matMoveTail), 'movingSection');
    movePivot.add(movingSection);
  }
  sectionG.add(named(mesh(cylGeo('z', 0.03, -0.28, 0.1, 0.45, 0, 24), matStand), 'sectionPin'));
  const fixedSection = sectionG.getObjectByName('fixedSection') as THREE.Mesh;

  // 공기의 점 200 개(미리 만든 InstancedMesh 의 자리만 고쳐 쓴다)
  const NDOT = K.DOT_D.length * K.DOT_K;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(K.DOT_R, 10, 8), glow(0xbfe6ff, 0.55), NDOT);
  dots.name = 'airDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  airG.add(dots);
  const dm = new THREE.Matrix4();

  // ═════════════ 화살표 ═════════════
  const aPush = makeArrow(ORANGE, 'arrowPushAir'); // 1단계: 판이 공기를 미는 힘
  const aAirTail = makeArrow(0x12a5c8, 'arrowAirPushTail'); // 1단계: 공기가 꼬리를 미는 힘
  const aLift = makeArrow(GREEN, 'arrowLift'); // 2단계
  const aDrag = makeArrow(0xe03a2e, 'arrowDrag');
  // 3단계: 판(파랑·주황·초록)과 시작 부분이 겹쳐도 구별되도록 어느 판의 색과도 다른 자홍색
  const FORCE = 0xc2185b;
  const aFAilL = makeArrow(FORCE, 'arrowForceAilLeft');
  const aFAilR = makeArrow(FORCE, 'arrowForceAilRight');
  const aFElevL = makeArrow(FORCE, 'arrowForceElevLeft');
  const aFElevR = makeArrow(FORCE, 'arrowForceElevRight');
  const arcPts = (cx: number, cy: number, z: number, r: number, a0: number, a1: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (a0 + ((a1 - a0) * i) / 24) * DEG;
      out.push(v3(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
    }
    return out;
  };
  const nosePts = (a0: number, a1: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (a0 + ((a1 - a0) * i) / 24) * DEG;
      out.push(v3(0.42, 1.72 + 1.45 * Math.sin(a), -1.45 * Math.cos(a)));
    }
    return out;
  };
  const arcTiltL = makeArcArrow(YELLOW, 'arrowTiltLeft', arcPts(0, 1.72, 0.2, 0.62, 60, 120));
  const arcTiltR = makeArcArrow(YELLOW, 'arrowTiltRight', arcPts(0, 1.72, 0.2, 0.62, 120, 60));
  const arcNoseUp = makeArcArrow(YELLOW, 'arrowNoseUp', nosePts(-6, 24));
  const arcNoseDown = makeArcArrow(YELLOW, 'arrowNoseDown', nosePts(6, -24));
  // 3단계 방향타: 공기가 방향타(꼬리)에 주는 힘과 코를 좌우로 돌리려는 방향(위에서 본 활 모양)
  const aFRud = makeArrow(FORCE, 'arrowForceRudder');
  const noseYawPts = (a0: number, a1: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (a0 + ((a1 - a0) * i) / 24) * DEG;
      out.push(v3(-1.45 * Math.sin(a), 2.05, -1.45 * Math.cos(a)));
    }
    return out;
  };
  const arcNoseLeft = makeArcArrow(YELLOW, 'arrowNoseLeft', noseYawPts(-6, 24));
  const arcNoseRight = makeArcArrow(YELLOW, 'arrowNoseRight', noseYawPts(6, -24));
  for (const a of [aPush, aAirTail, aLift, aDrag]) g.add(a.grp);
  // 3단계의 힘·돌리려는 방향 화살표는 기체와 함께 기울고 돈다: 기체가 수평일 때의 세계 좌표로 적은 화살표를 이 그룹에 넣고,
  // 이 그룹을 기체의 자세(chain)와 같게 움직인다(기체 원점 PV 만큼 옮겨서)
  const bodyG = named(new THREE.Group(), 'bodyArrows');
  for (const a of [aFAilL, aFAilR, aFElevL, aFElevR, aFRud]) bodyG.add(a.grp);
  bodyG.add(arcTiltL, arcTiltR, arcNoseUp, arcNoseDown, arcNoseLeft, arcNoseRight);
  g.add(bodyG);
  const bodyM = new THREE.Matrix4();
  const bodyShift = new THREE.Matrix4().makeTranslation(0, -PV_Y, 0);

  // ═════════════ 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ═════════════
  const topOf = (s: K.PanelSpec, z: number): number => K.panelTopY(s, z) + 0.001;
  tip(ailLPanel, 'tip0AilL', 0, topOf(K.AILERON, 0.07), 0.07);
  tip(ailRPanel, 'tip0AilR', 0, topOf(K.AILERON, 0.07), 0.07);
  tip(flapRight, 'tip0Flap', 0, topOf(K.FLAP, 0.07), 0.07);
  tip(elevRight, 'tip0Elev', 0.12, topOf(K.ELEVATOR, 0.07), 0.07);
  tip(rudderMesh, 'tip0Rudder', topOf(K.RUDDER, 0.07), 0.14, 0.07);
  tip(handle, 'tip0Stick', 0, 0.451, 0.01);
  tip(pedalLeft, 'tip0Pedal', 0, 0.0705, 0);
  tip(fixedSection, 'tip1Fixed', -0.55, 0.02, 0.0605);
  tip(movingSection, 'tip1Moving', 0.4, 0, 0.0605);
  tip(fixedSection, 'tip2Fixed', -0.45, -0.03, 0.0605);
  tip(movingSection, 'tip2Moving', 0.4, 0, 0.0605);
  tip(elevRight, 'tip3Elev', 0, topOf(K.ELEVATOR, 0.07), 0.07);

  // ═════════════ 상태 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  // 조작 값: side(왼쪽 −), pull(당기기 +), pedal(왼쪽 페달을 밟으면 −). 식의 lat·ped 는 왼쪽이 + 라서 부호를 한곳에서만 바꾼다
  const ctl = { side: 0, pull: 0, pedal: 0 };
  /** 조작 중인 0 단계 자세(°)와 코 좌우의 빠르기. 자동 식과 같은 법칙(기울기·코의 위아래는 판의 값을 쌓고, 코의 좌우는 τ 0.45 로 되돌아옴)으로 시간에 따라 쌓는다 */
  const att = { roll: 0, pitch: 0, yaw: 0, yawv: 0 };
  /** 조작을 끝내고 자동으로 돌아올 때 자세가 튀지 않도록 남긴 차이(시간에 따라 0 으로) */
  const back = { roll: 0, pitch: 0, yaw: 0, w: 0 };
  const BACK_T = 0.6;
  /** 「수평으로」: 학생이 반대로 조종해 수평으로 되돌리는 동작을 대신 보인다(판·조종간이 반대쪽으로 움직이고, 수평이 되면 멈춘다) */
  let leveling = false;
  /** 조작 중인 판·조종간의 값(식의 부호: lat·ped 는 왼쪽이 +). 수평으로 되돌리는 동안은 자세로 정한다 */
  const mv = { lat: 0, pull: 0, ped: 0 };
  const manualVals = (): void => {
    if (leveling) {
      mv.lat = Math.max(-1, Math.min(1, -att.roll / 6));
      mv.pull = Math.max(-1, Math.min(1, -att.pitch / 4));
      mv.ped = Math.max(-1, Math.min(1, -att.yaw / 12));
    } else {
      mv.lat = -ctl.side / 100;
      mv.pull = ctl.pull / 100;
      mv.ped = -ctl.pedal / 100;
    }
  };
  /** 지금 값 */
  const cur = { lat: 0, pull: 0, ped: 0, roll: 0, pitch: 0, yaw: 0, d: 0, fl: 0 };
  const chain = new THREE.Matrix4();
  const tv = new THREE.Vector3();
  /** 돌리기 전 기체의 로컬 점 → 세 그룹을 실제로 거친 자리 */
  const T = (x: number, y: number, z: number): THREE.Vector3 => tv.set(x, y, z).applyMatrix4(chain);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stages: number[];
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number | number[], text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    const stages = Array.isArray(st) ? st : [st];
    const w = named(new THREE.Group(), `label${stages.join('')}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stages, place, show });
  };
  /** 0단계와 3단계에 같은 부품·같은 지시점으로 쓰는 이름표: 단계마다 자리와 크기만 다르다(이름표 수를 늘리지 않는다) */
  const addLab03 = (text: string, target: string, place0: (w: THREE.Group) => void, place3: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    addLab(
      [0, 3],
      text,
      0.68,
      target,
      (w) => {
        w.scale.setScalar(stage === 0 ? 0.68 : 0.72);
        (stage === 0 ? place0 : place3)(w);
      },
      show
    );
  };
  /** 4단계에서 조작해 기체가 기운 동안은 부품 이름표를 숨긴다(힘·돌리려는 방향 이름표가 겹치지 않도록) */
  const tilted = (): boolean => manual && (Math.abs(cur.roll) > 2 || Math.abs(cur.pitch) > 2 || Math.abs(cur.yaw) > 2);
  const partShow = (): boolean => stage === 0 || !tilted();
  /** 4단계 화살표 끝의 세계 자리(기체를 따라 간 자리)에서 세계 좌표의 위·바깥쪽으로 일정하게 띄운 자리 */
  const tipOff = (x: number, y: number, z: number, ox: number, oy: number, oz: number) => (w: THREE.Group): void => {
    const p = T(x, y - PV_Y, z);
    w.position.set(p.x + ox, p.y + oy, p.z + oz);
  };
  const at = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  const near = (x: number, y: number, z: number, ox: number, oy: number, oz: number) => (w: THREE.Group): void => {
    const p = T(x, y, z);
    w.position.set(p.x + ox, p.y + oy, p.z + oz);
  };
  /** 기체가 수평일 때의 세계 좌표로 적은 자리가, 기체의 자세를 따라 간 세계 자리(3단계 이름표가 기체와 함께 움직이게) */
  const bt = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.copy(T(x, y - PV_Y, z));
  };
  const absD = (): number => Math.abs(cur.d);
  const sd = (): number => (cur.d >= 0 ? 1 : -1);
  const tailEase = (): number => K.S(-cur.d / 0.25); // d 가 0 에서 음수로 가는 동안 이름표를 천천히 반대쪽으로

  // 0단계
  addLab03('왼쪽 보조 날개', 'tip0AilL', near(-1.42, 0.36, 0.33, -0.1, 0.42, 0), bt(-0.62, 1.3, 1.0), partShow);
  addLab03('오른쪽 보조 날개', 'tip0AilR', near(1.42, 0.36, 0.33, -0.05, -0.32, 0.2), bt(1.52, 1.3, 0.55), partShow);
  // 조작해 기체가 기운 동안은 가운데에서 움직이지 않는 내림 판 이름표를 숨긴다(승강타 이름표와 겹침)
  addLab(0, '내림 판', 0.68, 'tip0Flap', near(0.65, 0.36, 0.35, 0, -0.35, 0.2), () => !tilted());
  // 오른쪽으로 크게 기운 자세에서는 오른쪽 보조 날개 이름표와 겹치므로 승강타 이름표를 왼쪽 아래로 옮긴다(자동 움직임에는 이 자세가 없다)
  addLab(0, '승강타', 0.68, 'tip0Elev', (w) => {
    const s = K.S(-(cur.roll + 6) / 8);
    near(0.5, 0.46, 1.5, 0.32 - 0.8 * s, -0.16 - 0.25 * s, 0.1)(w);
  });
  addLab03('방향타', 'tip0Rudder', near(0, 1.0, 1.5, -0.05, 0.36, 0), bt(0, 3.1, 1.65), partShow);
  addLab03('조종간', 'tip0Stick', at(-1.28, 1.08, 1.45), at(-1.05, 0.55, 1.75));
  addLab03('페달', 'tip0Pedal', at(-1.65, 0.34, 1.95), at(-1.5, 0.3, 2.05));
  // 1단계
  addLab(1, '고정된 꼬리 날개', 0.68, 'tip1Fixed', (w) => w.position.set(-0.75, 2.22 - 1.04 * tailEase(), 0.1));
  addLab(1, '승강타', 0.68, 'tip1Moving', (w) => w.position.set(1.02, 1.28 + 0.84 * tailEase(), 0.1));
  addLab(1, '지나가는 공기', 0.68, null, at(-1.62, 2.78, 0.1));
  addLab(
    1,
    '판이 공기를 미는 힘',
    0.64,
    null,
    (w) => {
      const f = 0.6 * absD();
      w.position.set(1.55, SEC_Y + sd() * (0.05 + f) + sd() * 0.16, 0.15);
    },
    () => absD() >= 0.16
  );
  addLab(
    1,
    '공기가 꼬리를 미는 힘',
    0.64,
    null,
    (w) => {
      const f = 0.6 * absD();
      w.position.set(0.13, SEC_Y - sd() * (0.1 + f) - sd() * 0.14, 0.15);
    },
    () => absD() >= 0.16
  );
  // 2단계
  addLab(2, '날개', 0.68, 'tip2Fixed', at(-1.0, 1.28, 0.1));
  addLab(2, '내림 판', 0.68, 'tip2Moving', (w) => w.position.set(0.95, 1.2 - 0.25 * cur.fl, 0.1));
  addLab(2, '지나가는 공기', 0.68, null, at(-1.62, 2.78, 0.1));
  addLab(2, '뜨는 힘', 0.65, null, (w) => w.position.set(-0.15, SEC_Y + 0.45 + 0.4 * cur.fl + 0.12, 0.15));
  // 설계표는 화살표 끝의 오른쪽 0.34·위 0.02. 그 자리는 날개 끝과 내림 판의 축을 가려, 날개 윗면 위(끝에서 오른쪽 0.60, 위 0.26)로 옮겼다
  addLab(2, '공기의 저항', 0.62, null, (w) => w.position.set(-0.15 + 0.14 + 0.22 * cur.fl + 0.6, SEC_Y + 0.26, 0.15));
  // 3단계
  addLab(3, '승강타', 0.72, 'tip3Elev', bt(0.5, 0.95, 1.72), partShow);
  addLab(
    3,
    '방향타가 받는 힘',
    0.68,
    null,
    // 화살표 끝(기체를 따라 감)에서 세계 좌표의 바깥쪽(힘의 쪽)·위로 일정하게 띄운다
    (w) => tipOff(K.sgn(cur.ped) * (0.04 + 0.45 * Math.abs(cur.ped)), 2.175, 1.55, 0.45, 0.45, 0)(w),
    () => Math.abs(cur.ped) >= 0.2
  );
  // 돌리려는 방향 이름표는 기체와 함께 기울지 않는 자리(세계 좌표)에 둔다
  addLab(3, '코를 왼쪽으로 돌리려는 방향', 0.74, null, at(-1.9, 3.2, 0), () => cur.ped >= 0.2);
  addLab(3, '코를 오른쪽으로 돌리려는 방향', 0.74, null, at(-1.9, 3.2, 0), () => cur.ped <= -0.2);
  addLab(
    3,
    '보조 날개가 받는 힘',
    0.68,
    null,
    (w) => tipOff(-1.42, 1.66 - 0.45 * cur.lat, 0.33, -0.35, -K.sgn(cur.lat) * 0.2, 0)(w),
    () => Math.abs(cur.lat) >= 0.2
  );
  addLab(
    3,
    '승강타가 받는 힘',
    0.68,
    null,
    (w) => tipOff(0.4, 1.76 - 0.45 * cur.pull, 1.48, 0.3, -K.sgn(cur.pull) * 0.2, 0.1)(w),
    () => Math.abs(cur.pull) >= 0.2
  );
  addLab(3, '왼쪽으로 기울이려는 방향', 0.72, null, at(0, 3.2, 0), () => cur.lat >= 0.2);
  addLab(3, '오른쪽으로 기울이려는 방향', 0.72, null, at(0, 3.2, 0), () => cur.lat <= -0.2);
  addLab(3, '코를 들려는 방향', 0.74, null, at(1.9, 3.2, 0), () => cur.pull >= 0.2);
  addLab(3, '코를 숙이려는 방향', 0.74, null, at(1.9, 3.2, 0), () => cur.pull <= -0.2);

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const p = K.wrapT(tm);
    // 값 정하기
    cur.d = K.dTail(p);
    cur.fl = K.flapFrac(p);
    if (stage === 0) {
      manualVals();
      cur.lat = manual ? mv.lat : K.lat0(p);
      cur.pull = manual ? mv.pull : K.pull0(p);
      cur.ped = manual ? mv.ped : K.ped0(p);
      if (manual) {
        cur.roll = att.roll;
        cur.pitch = att.pitch;
        cur.yaw = att.yaw;
      } else {
        const w = back.w * back.w * (3 - 2 * back.w);
        cur.roll = K.rollDeg(p) + back.roll * w;
        cur.pitch = K.pitchDeg(p) + back.pitch * w;
        cur.yaw = K.yawDeg(p) + back.yaw * w;
      }
    } else if (stage === 3) {
      // 자동으로 볼 때는 힘을 비교하려고 기체를 수평으로 두고, 조작하면 0단계와 같은 자세(att)로 움직인다
      manualVals();
      cur.lat = manual ? mv.lat : K.lat3(p);
      cur.pull = manual ? mv.pull : K.pull3(p);
      cur.ped = manual ? mv.ped : 0;
      if (manual) {
        cur.roll = att.roll;
        cur.pitch = att.pitch;
        cur.yaw = att.yaw;
      } else {
        const w = back.w * back.w * (3 - 2 * back.w);
        cur.roll = back.roll * w;
        cur.pitch = back.pitch * w;
        cur.yaw = back.yaw * w;
      }
    }

    const s03 = stage === 0 || stage === 3;
    planeG.visible = s03;
    airG.visible = stage === 1 || stage === 2;

    if (s03) {
      airframe.rotation.y = cur.yaw * DEG;
      pitchG.rotation.x = cur.pitch * DEG;
      rollG.rotation.z = cur.roll * DEG;
      ailL.rotation.x = -K.PANEL_MAX * cur.lat * DEG;
      ailR.rotation.x = K.PANEL_MAX * cur.lat * DEG;
      elevators.rotation.x = -K.PANEL_MAX * cur.pull * DEG;
      rudder.rotation.y = -K.PANEL_MAX * cur.ped * DEG;
      stick.rotation.set(18 * cur.pull * DEG, 0, 18 * cur.lat * DEG);
      pedalLeft.position.z = 1.52 - 0.07 * cur.ped;
      pedalRight.position.z = 1.52 + 0.07 * cur.ped;
      airframe.updateMatrix();
      pitchG.updateMatrix();
      rollG.updateMatrix();
      chain.copy(airframe.matrix).multiply(pitchG.matrix).multiply(rollG.matrix);
      bodyM.copy(chain).multiply(bodyShift);
      bodyM.decompose(bodyG.position, bodyG.quaternion, bodyG.scale);
    }

    if (stage === 1 || stage === 2) {
      const panelDeg = stage === 1 ? K.TAIL_MAX * cur.d : -K.FLAP_MAX * cur.fl;
      const secDeg = stage === 1 ? 0 : K.SEC_TILT2;
      sectionG.rotation.z = secDeg * DEG;
      movePivot.rotation.z = panelDeg * DEG;
      movingSection.material = stage === 1 ? matMoveTail : matMoveFlap;
      for (let j = 0; j < K.DOT_D.length; j++) {
        const d = K.DOT_D[j]!;
        for (let k = 0; k < K.DOT_K; k++) {
          const x = K.dotX(k, tm);
          const y = K.dotYW(x, d, panelDeg, secDeg);
          const sc = K.dotScale(x, y);
          dm.makeScale(sc, sc, sc);
          dm.setPosition(x, y, 0.09);
          dots.setMatrixAt(j * K.DOT_K + k, dm);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 화살표
    const f1 = 0.6 * absD();
    const on1 = stage === 1 && f1 >= HEAD;
    aPush.grp.visible = on1;
    aAirTail.grp.visible = on1;
    if (on1) {
      setArrow(aPush, 1.55, SEC_Y + sd() * 0.05, 0.15, sd() * 90, f1);
      setArrow(aAirTail, 0.15, SEC_Y - sd() * 0.1, 0.15, -sd() * 90, f1);
    }
    aLift.grp.visible = stage === 2;
    aDrag.grp.visible = stage === 2;
    if (stage === 2) {
      setArrow(aLift, -0.15, SEC_Y, 0.15, 90, 0.45 + 0.4 * cur.fl);
      setArrow(aDrag, -0.15, SEC_Y, 0.15, 0, 0.14 + 0.22 * cur.fl);
    }
    const onLat = stage === 3 && Math.abs(cur.lat) >= 0.2;
    const onPull = stage === 3 && Math.abs(cur.pull) >= 0.2;
    aFAilL.grp.visible = onLat;
    aFAilR.grp.visible = onLat;
    if (onLat) {
      const len = 0.45 * Math.abs(cur.lat);
      setArrow(aFAilL, -1.42, 1.66, 0.33, -K.sgn(cur.lat) * 90, len);
      setArrow(aFAilR, 1.42, 1.66, 0.33, K.sgn(cur.lat) * 90, len);
    }
    aFElevL.grp.visible = onPull;
    aFElevR.grp.visible = onPull;
    if (onPull) {
      const len = 0.45 * Math.abs(cur.pull);
      setArrow(aFElevL, -0.4, 1.76, 1.48, -K.sgn(cur.pull) * 90, len);
      setArrow(aFElevR, 0.4, 1.76, 1.48, -K.sgn(cur.pull) * 90, len);
    }
    const onPed = stage === 3 && Math.abs(cur.ped) >= 0.2;
    aFRud.grp.visible = onPed;
    if (onPed) setArrow(aFRud, 0.04 * K.sgn(cur.ped), PV_Y + 0.875, 1.55, cur.ped > 0 ? 0 : 180, 0.45 * Math.abs(cur.ped));
    arcNoseLeft.visible = stage === 3 && cur.ped >= 0.2;
    arcNoseRight.visible = stage === 3 && cur.ped <= -0.2;
    arcTiltL.visible = stage === 3 && cur.lat >= 0.2;
    arcTiltR.visible = stage === 3 && cur.lat <= -0.2;
    arcNoseUp.visible = stage === 3 && cur.pull >= 0.2;
    arcNoseDown.visible = stage === 3 && cur.pull <= -0.2;

    for (const l of labs) {
      const on = l.stages.includes(stage) && l.show();
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const endWord = (v: number, eps: number): string => (Math.abs(v) < eps ? '가운데' : v > 0 ? '위' : '아래');
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      const moving: string[] = [];
      if (Math.abs(cur.lat) > 0.01) moving.push('좌우 보조 날개');
      if (Math.abs(cur.pull) > 0.01) moving.push('승강타');
      if (Math.abs(cur.ped) > 0.01) moving.push('방향타');
      out.push({ label: '지금 움직이는 부품', value: moving.length > 0 ? moving.join(', ') : '모두 가운데' });
      // 자동 움직임은 0 이상이고, 조작하면 반대쪽(오른쪽·코 숙임·코가 오른쪽)도 된다. 그때는 방향을 글로 밝힌다
      const ang = (v: number, neg: string): string => {
        const n = Math.round(Math.abs(v));
        return v < -0.5 ? `${neg} ${n}°` : `${n}°`;
      };
      out.push({ label: '왼쪽으로 기운 각', value: ang(cur.roll, '오른쪽으로') });
      out.push({ label: '코를 든 각', value: ang(cur.pitch, '숙임') });
      out.push({ label: '코가 왼쪽으로 돈 각', value: ang(cur.yaw, '오른쪽으로') });
      if (manual) out.push({ label: '조종 중', value: '조종간과 페달을 가운데로 해도 기운 자세는 남아요. 반대로 조종해 되돌려요.' });
    } else if (stage === 1) {
      const c = Math.abs(cur.d) < 0.05;
      out.push({ label: '승강타의 뒤끝', value: c ? '가운데' : cur.d > 0 ? '위' : '아래' });
      out.push({ label: '공기가 꼬리를 미는 방향', value: c ? '힘 없음(이 모형)' : cur.d > 0 ? '아래' : '위' });
    } else if (stage === 2) {
      out.push({ label: '내림 판을 편 정도', value: `${Math.round(cur.fl * 100)}%` });
      out.push({ label: '바뀌는 힘', value: cur.fl < 0.005 ? '접었을 때의 힘' : '뜨는 힘과 저항이 함께 커짐' });
    } else {
      out.push({ label: '왼쪽 보조 날개의 뒤끝', value: endWord(cur.lat, 0.01) });
      out.push({ label: '오른쪽 보조 날개의 뒤끝', value: endWord(-cur.lat, 0.01) });
      out.push({ label: '승강타의 뒤끝', value: endWord(cur.pull, 0.01) });
      out.push({ label: '방향타의 뒤끝', value: Math.abs(cur.ped) < 0.01 ? '가운데' : cur.ped > 0 ? '왼쪽' : '오른쪽' });
      const ang = (v: number, neg: string): string => {
        const n = Math.round(Math.abs(v));
        return v < -0.5 ? `${neg} ${n}°` : `${n}°`;
      };
      out.push({ label: '왼쪽으로 기운 각', value: ang(cur.roll, '오른쪽으로') });
      out.push({ label: '코를 든 각', value: ang(cur.pitch, '숙임') });
      out.push({ label: '코가 왼쪽으로 돈 각', value: ang(cur.yaw, '오른쪽으로') });
      if (!manual) out.push({ label: '자세', value: '자동으로 볼 때는 힘을 비교하려고 수평으로 둠' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '판을 꺾은 동안 기체가 기울거나 코를 들어요. 가운데로 하면 도는 빠르기가 줄지만, 자세가 바로 0이 되지 않아요. 반대로 조종해 되돌려요.'
          : stage === 1
            ? '판이 공기를 위로 밀면 공기는 꼬리를 아래로 밀어요. 두 힘은 서로 반대 방향이에요. 꼬리가 내려가면 코가 올라가요.'
            : stage === 2
              ? '내림 판은 날개의 모양과 넓이를 바꿔 뜨는 힘을 키워요. 그러면 공기의 저항도 커져요.'
              : '왼쪽 날개의 힘을 줄이고 오른쪽 날개의 힘을 키우면 왼쪽으로 기울려 해요. 조종간을 가운데로 하면 판이 새로 만드는 힘의 차이가 없어져요.'
    });
    if (stage === 0) {
      out.push({ label: '메모', value: '비행기는 주로 기울여서 방향을 바꿔요. 방향타는 코의 방향을 맞추는 데 중요해요. 여객기에서는 날개 윗면의 스포일러를 보조 날개와 함께 쓰기도 해요.' });
      out.push({ label: '메모', value: '짧은 움직임만 보여 줘요. 도는 빠르기를 쌓아 자세를 정했어요. 실제로는 빠르기와 바람에 따라 달라지고, 한 판을 움직이면 다른 방향으로도 조금 움직일 수 있어요. 수직 꼬리에는 코를 바람 쪽으로 되돌리는 효과를 넣었어요.' });
      out.push({ label: '메모', value: '받침의 공을 중심으로 돌렸어요. 실제 비행기는 무게 중심 둘레로 돌아요. 각도와 판의 움직임을 크게 그리고 바퀴·엔진·조종 장치의 연결은 뺐어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '비행기를 왼쪽에서 본 꼬리 단면이에요. 코는 화면 왼쪽에 있어요. 공기 점의 빠르기는 실제와 달라요.' });
      out.push({ label: '메모', value: '가운데에서 힘이 없는 꼬리라고 정했어요. 실제 꼬리는 평소에도 힘을 낼 수 있어요. 두 화살표의 길이는 서로 같지만 실제 힘의 값은 아니에요.' });
    } else if (stage === 2) {
      out.push({ label: '메모', value: '같은 빠르기로 공기가 지나갈 때의 모습이에요. 이륙에는 중간쯤, 착륙에는 더 크게 펴기도 해요. 정확한 각도는 비행기마다 달라요.' });
      out.push({ label: '메모', value: '넓어지는 날개와 생략한 좁은 틈은 그리지 않았어요. 화살표는 힘이 커지는지만 비교하며 길이로 실제 값을 알 수 없어요.' });
    } else {
      out.push({ label: '메모', value: '조종간과 페달을 움직이면 판이 힘을 받고, 그 힘이 비행기를 기울이거나 코를 돌려요. 기운 자세는 가운데로 해도 남으니 반대로 조종해 되돌려요. 자동으로 볼 때는 힘을 비교하려고 수평으로 두었어요.' });
      out.push({ label: '메모', value: '화살표는 판 때문에 더해지거나 줄어든 힘이에요. 날개 전체의 뜨는 힘이 아래로 바뀌었다는 뜻은 아니에요.' });
      out.push({ label: '메모', value: '비행기는 주로 기울여서 돌고, 방향타도 함께 써요. 여객기의 스포일러도 보조 날개를 도울 수 있어요. 이 단계에서는 내림 판을 가운데에 두었어요.' });
    }
    return out;
  };

  const views = [
    { pos: [1.55, 3.35, 5.0] as [number, number, number], target: [-0.02, 1.38, 0.02] as [number, number, number] },
    { pos: [0.12, 1.95, 4.95] as [number, number, number], target: [0, 1.62, 0] as [number, number, number] },
    { pos: [0.12, 1.95, 4.95] as [number, number, number], target: [0, 1.62, 0] as [number, number, number] },
    { pos: [1.05, 3.7, 4.95] as [number, number, number], target: [0, 1.4, 0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'flight', label: '세 방향', hint: '판이 가운데로 가도 기운 자세가 남아 있어요. 반대로 조종해야 자세를 되돌려요.', view: views[0]! },
      { id: 'air', label: '공기와 힘', hint: '승강타가 공기를 위로 밀면 꼬리는 어느 쪽으로 밀릴까요? 두 화살표를 비교하세요.', view: views[1]! },
      { id: 'flap', label: '내림 판', hint: '내림 판을 펴면 초록색 힘과 빨간색 힘이 어떻게 바뀌는지 함께 보세요.', view: views[2]! },
      { id: 'control', label: '조종해 보기', hint: '조종간과 페달을 움직여 힘과 돌리려는 방향을 보세요. 비행기가 힘을 받아 기울거나 코가 돌아요.', view: views[3]! }
    ],
    setStage,
    controls: [
      { id: 'side', label: '옆으로 움직인 조종간(왼쪽 −, 오른쪽 +)', min: -100, max: 100, step: 25, value: 0, unit: '%' },
      { id: 'pull', label: '앞뒤로 움직인 조종간(밀기 −, 당기기 +)', min: -100, max: 100, step: 25, value: 0, unit: '%' },
      { id: 'pedal', label: '페달을 밟은 쪽(왼쪽 −, 오른쪽 +)', min: -100, max: 100, step: 25, value: 0, unit: '%' }
    ],
    // controlStage 를 두지 않는다: 조종간과 페달은 모든 단계에서 보인다(1·2단계는 꼬리·주날개 단면이라 값을 쓰지 않는다)
    presets: [
      { label: '가운데', values: { side: 0, pull: 0, pedal: 0 } },
      { label: '왼쪽', values: { side: -100, pull: 0, pedal: 0 } },
      { label: '당기기', values: { side: 0, pull: 100, pedal: 0 } },
      { label: '왼쪽 페달', values: { side: 0, pull: 0, pedal: -100 } },
      // 「수평으로」: 기운 자세는 가운데로 해도 남으므로, 반대로 조종해 되돌리는 모습을 보인다(level 은 칸이 아니라 이 단추만 쓰는 값, 맨 뒤에 둔다)
      { label: '수평', values: { side: 0, pull: 0, pedal: 0, level: 1 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'side' && id !== 'pull' && id !== 'pedal' && id !== 'level') return;
      if (!Number.isFinite(v)) return;
      if (!manual) {
        // 자동 자세에서 이어서 시작(자세가 튀지 않게). 조작 값은 모두 0 에서 시작한다.
        // 3단계의 자동은 수평이므로 거기서 시작하면 수평에서 시작한다
        const p = K.wrapT(tm);
        const e = 0.02;
        const a3 = stage === 3;
        att.roll = a3 ? 0 : K.rollDeg(p);
        att.pitch = a3 ? 0 : K.pitchDeg(p);
        att.yaw = a3 ? 0 : K.yawDeg(p);
        att.yawv = a3 ? 0 : (K.yawDeg(K.wrapT(tm + e)) - K.yawDeg(K.wrapT(tm - e))) / (2 * e);
        back.w = 0;
        manual = true;
      }
      if (id === 'level') {
        // 「수평으로」: 반대로 조종해 수평이 되면 멈춘다(값 0 은 칸에 표시된 값 그대로)
        leveling = v > 0;
      } else {
        leveling = false;
        ctl[id] = Math.min(100, Math.max(-100, v));
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      const p = K.wrapT(tm);
      const a3 = stage === 3;
      back.roll = att.roll - (a3 ? 0 : K.rollDeg(p));
      back.pitch = att.pitch - (a3 ? 0 : K.pitchDeg(p));
      back.yaw = att.yaw - (a3 ? 0 : K.yawDeg(p));
      back.w = 1;
      leveling = false;
      manual = false;
      ctl.side = 0;
      ctl.pull = 0;
      ctl.pedal = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const ds = dt * speed;
      tm += ds;
      if (manual && (stage === 0 || stage === 3) && ds > 0) {
        // 0·3 단계 자세 쌓기(두 단계가 같은 자세 att 를 쓴다): 식과 같은 법칙. 기울기 25/0.9 °/초·lat, 코의 위아래 12/0.9 °/초·pull,
        // 코의 좌우는 τ 0.45 의 2차 반응(목표 12°·ped)으로 가운데로 해도 천천히 되돌아온다.
        const n = Math.max(1, Math.ceil(ds / 0.016));
        const h = ds / n;
        for (let i = 0; i < n; i++) {
          manualVals();
          const lat = mv.lat;
          const pl = mv.pull;
          const pd = mv.ped;
          att.roll = Math.min(K.ROLL_MAX, Math.max(-K.ROLL_MAX, att.roll + ((K.ROLL_MAX / 0.9) * lat * h)));
          att.pitch = Math.min(K.PITCH_MAX, Math.max(-K.PITCH_MAX, att.pitch + ((K.PITCH_MAX / 0.9) * pl * h)));
          const tau = 0.45;
          const acc = (K.YAW_MAX * pd - att.yaw) / (tau * tau) - (2 * att.yawv) / tau;
          att.yawv += acc * h;
          att.yaw += att.yawv * h;
          if (leveling && Math.abs(att.roll) < 0.05 && Math.abs(att.pitch) < 0.05 && Math.abs(att.yaw) < 0.1) {
            att.roll = 0;
            att.pitch = 0;
            att.yaw = 0;
            att.yawv = 0;
            leveling = false;
          }
        }
      } else if (!manual && back.w > 0) {
        back.w = Math.max(0, back.w - ds / BACK_T);
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
