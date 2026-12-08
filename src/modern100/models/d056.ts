// 056 물결 기어 감속기 — 타원 캠이 얇은 톱니 컵을 눌러 고정된 바깥 고리와 긴 쪽 두 곳에서만 깊이 물리게 하고, 캠이 한 바퀴 돌면 컵이 톱니 두 개만큼(잇수 차) 반대로 돈다.
// 설계표 docs/modern100-sheets/056.md · 식·윤곽·컵 꼭짓점 버퍼는 kit/k056.ts(three 없음). 모든 움직임은 시각 t 하나만의 닫힌 식(15 초 되풀이, 조작 없음).
// 좌표: drive 그룹의 로컬 z 축이 축이고 +z 가 모터(입력) 쪽. 각은 앞(+z)에서 보아 +x 가 0°, 시계 반대 방향이 +. 컵 메시는 매 프레임 꼭짓점·법선만 고친다(새 지오메트리를 만들지 않는다).
// 확대: 톱니 잇수는 컵 20·고리 22 로 줄이고 휨을 크게 과장했다(notes 에 적음). 컵 메시에는 α 를 한 번만 곱하고 메시 자체를 또 돌리지 않는다. 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k056';

const DEG = K.DEG;
const S = K.S;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const NAVY = 0x273444;
const CUT = 0xf2c79b;
const DARK = 0x4f6678;
const STAND_Y = 1.72;

const toV2 = (a: Float64Array): V2[] => {
  const out: V2[] = [];
  for (let i = 0; i < a.length / 2; i++) out.push([a[2 * i]!, a[2 * i + 1]!]);
  return out;
};

/** 속이 빈 원기둥(관): 반지름 rIn ~ rOut, z0 ~ z1 */
function tubeGeo(rIn: number, rOut: number, z0: number, z1: number, segs = 64): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, K.TAU, false);
  s.holes.push(circlePath(0, 0, rIn));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 아래쪽 호에 맞춘 받침 판(로컬 좌표): x0~x1, 바닥 yb, 윗면은 중심 (0, 0) 반지름 rr 인 원의 아래 호, z0~z1 */
function saddleGeo(yb: number, rr: number, x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry {
  const pts: V2[] = [[x0, yb], [x1, yb]];
  const n = Math.max(2, Math.round((x1 - x0) / 0.04));
  for (let s = n; s >= 0; s--) {
    const x = x0 + ((x1 - x0) * s) / n;
    pts.push([x, -Math.sqrt(rr * rr - x * x)]);
  }
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 출력축 받침: 폭 ±0.20, 바닥 −1.54, 윗면 0 에서 축(r 0.16)의 아래 반쪽을 감싸는 홈 — 축에 정말 닿는다 */
function postGeo(): THREE.BufferGeometry {
  const r = 0.16;
  const pts: V2[] = [[-0.2, -1.54], [0.2, -1.54], [0.2, 0], [r, 0]];
  for (let s = 1; s <= 47; s++) {
    const a = (-Math.PI * s) / 48;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  pts.push([-r, 0], [-0.2, 0]);
  const g = extrude(shapeFrom(pts), 0.2, 0, 2);
  g.translate(0, 0, -1.4);
  return g;
}

// ───────────── 화살표(로컬 +x 로 0 에서 시작, 깊이 검사 끔) ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function markArrow(root: THREE.Object3D, kind: string): void {
  root.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
  setMM(root, { kind });
}
function makeArrow(mat: THREE.Material, name: string, rod: number, coneR: number, coneL: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, coneL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(coneL / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  markArrow(grp, 'arrow');
  return { grp, shaft, head, coneL0: coneL };
}
function putArrow(a: Arrow, x: number, y: number, z: number, dx: number, dy: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, Math.atan2(dy, dx));
  const cl = Math.min(a.coneL0, 0.5 * len);
  a.shaft.scale.x = Math.max(0.001, len - cl);
  a.head.position.x = len - cl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  return m;
}

export default function buildD056(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.8));

  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const matSteel = steel();
  const matPost = paint(DARK, { roughness: 0.55, metalness: 0.3 });

  const drive = named(new THREE.Group(), 'drive');
  g.add(drive);
  const lookG = named(new THREE.Group(), 'lookParts'); // 0단계 고정 부품
  const coreG = named(new THREE.Group(), 'coreParts'); // 1·2단계 고정 부품(컵·구슬·출력축 받침)
  const ringG = named(new THREE.Group(), 'ringParts'); // 2단계: 고리와 받침
  const inG = named(new THREE.Group(), 'camTurn'); // α 로 도는 묶음
  const outG = named(new THREE.Group(), 'outTurn'); // β 로 도는 묶음
  const inLook = named(new THREE.Group(), 'camTurnLook');
  const inCore = named(new THREE.Group(), 'camTurnCore');
  const outLook = named(new THREE.Group(), 'outTurnLook');
  const outCore = named(new THREE.Group(), 'outTurnCore');
  const tipG = named(new THREE.Group(), 'tips');
  const tip0 = named(new THREE.Group(), 'tips0');
  const tip1 = named(new THREE.Group(), 'tips1');
  const tip2 = named(new THREE.Group(), 'tips2');
  tipG.add(tip0, tip1, tip2);
  inG.add(inLook, inCore);
  outG.add(outLook, outCore);
  drive.add(lookG, coreG, ringG, inG, outG, tipG);

  // ═════════════ 모든 단계: 출력축과 출력 막대(β 로 돎) ═════════════
  outG.add(named(mesh(cylGeo('z', 0.16, -1.75, -0.7, 0, 0, 48), matSteel), 'outShaft'));
  const barMat = paint(GREEN, { roughness: 0.5, metalness: 0.1 });
  const barYel = paint(YELLOW, { roughness: 0.5, metalness: 0 });
  outG.add(named(mesh(boxGeo(-0.72, 0.72, -0.09, 0.09, -1.87, -1.75), barMat), 'outBar'));
  outG.add(named(mesh(merge([boxGeo(0.72, 0.8, -0.09, 0.09, -1.87, -1.75), boxGeo(-0.8, -0.72, -0.09, 0.09, -1.87, -1.75)]), barYel), 'outBarEnds'));

  // ═════════════ 0단계: 통에 든 겉모습 ═════════════
  {
    // 닫힌 회전체 단면 (반지름, z). 구멍은 축에 꼭 맞게(0.16, 0.13) 해서 축이 허공에 뜨지 않게 했다
    const prof: V2[] = [[0.16, -0.9], [1.4, -0.9], [1.4, 0.45], [0.13, 0.45], [0.13, 0.37], [1.375, 0.37], [1.375, -0.82], [0.16, -0.82], [0.16, -0.9]];
    const hg = lathe(prof, 96);
    hg.rotateX(Math.PI / 2);
    lookG.add(named(mesh(hg, paint(0x5b7f95, { roughness: 0.5, metalness: 0.3 })), 'lookHousing'));
    lookG.add(named(mesh(saddleGeo(-1.525, 1.4, -0.6, 0.6, -0.7, 0.25), matPost), 'housingSaddle'));
    lookG.add(named(mesh(cylGeo('z', 0.5, 1.0, 1.75, 0, 0, 64), paint(0x3f4a54, { roughness: 0.5, metalness: 0.3 })), 'inputMotor'));
    lookG.add(named(mesh(saddleGeo(-1.525, 0.5, -0.3, 0.3, 1.15, 1.6), matPost), 'motorStand'));
    inLook.add(named(mesh(cylGeo('z', 0.13, 0.35, 1.0, 0, 0, 48), matSteel), 'lookShaft'));
    inLook.add(named(mesh(merge([boxGeo(0.12, 0.28, -0.05, 0.05, 0.8, 0.88), boxGeo(-0.28, -0.12, -0.05, 0.05, 0.8, 0.88)]), barYel), 'lookFlag'));
    outLook.add(named(mesh(tubeGeo(0.16, 0.6, -1.6, -1.15, 96), barMat), 'lookDrum'));
    const stripes: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const sg = extrude(annularSector(0.6, 0.606, -6 * DEG, 6 * DEG), 0.41, 0, 4);
      sg.translate(0, 0, -1.375);
      sg.rotateZ(60 * k * DEG);
      stripes.push(sg);
    }
    const st = named(mesh(merge(stripes), barYel), 'lookDrumStripes');
    st.castShadow = false;
    outLook.add(st);
  }

  // ═════════════ 1·2단계: 컵·캠·베어링·구슬 ═════════════
  const cc = (hex: number): [number, number, number] => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  const cupBuf = K.makeCupBuf(cc(BLUE), cc(YELLOW));
  const cupGeo = new THREE.BufferGeometry();
  const cPos = new THREE.BufferAttribute(cupBuf.pos, 3);
  const cNor = new THREE.BufferAttribute(new Float32Array(cupBuf.pos.length), 3);
  cPos.setUsage(THREE.DynamicDrawUsage);
  cNor.setUsage(THREE.DynamicDrawUsage);
  cupGeo.setAttribute('position', cPos);
  cupGeo.setAttribute('normal', cNor);
  cupGeo.setAttribute('color', new THREE.BufferAttribute(cupBuf.col, 3));
  cupGeo.setIndex(new THREE.BufferAttribute(cupBuf.index, 1));
  cupGeo.computeVertexNormals();
  cupGeo.computeBoundingSphere();
  const cupMat = paint(0xffffff, { roughness: 0.45, metalness: 0.25 });
  cupMat.vertexColors = true;
  const cup = named(mesh(cupGeo, cupMat), 'flexCup');
  coreG.add(cup);

  outCore.add(named(mesh(cylGeo('z', 0.9682, -0.7, -0.62, 0, 0, 96), paint(BLUE, { roughness: 0.45, metalness: 0.25 })), 'cupBottom'));
  coreG.add(named(mesh(postGeo(), matPost), 'outPost'));

  // 타원 캠(입력축 구멍 r 0.13)과 얇은 베어링 고리 둘
  {
    const cs = shapeFrom(toV2(K.curvePts(180, K.CAM_H)));
    cs.holes.push(circlePath(0, 0, 0.13));
    const cg = extrude(cs, 0.22, 0, 48);
    cg.translate(0, 0, 0.19);
    inCore.add(named(mesh(cg, paint(ORANGE, { roughness: 0.45, metalness: 0.15 })), 'waveCam'));
    const line = named(mesh(merge([boxGeo(0.13, 0.8, -0.0175, 0.0175, 0.3, 0.304), boxGeo(-0.8, -0.13, -0.0175, 0.0175, 0.3, 0.304)]), paint(0x15181b, { roughness: 0.6, metalness: 0 })), 'camLine');
    line.castShadow = false;
    inCore.add(line);
    const race = (hOut: number, hIn: number, color: number, name: string): THREE.Mesh => {
      const s = shapeFrom(toV2(K.curvePts(180, hOut)));
      s.holes.push(pathFrom(toV2(K.curvePts(180, hIn))));
      const rg = extrude(s, 0.18, 0, 8);
      rg.translate(0, 0, 0.19);
      return named(mesh(rg, paint(color, { roughness: 0.3, metalness: 0.6 })), name);
    };
    inCore.add(race(K.INNER_RACE_H[1], K.INNER_RACE_H[0], 0xaab4bc, 'innerRace'));
    inCore.add(race(K.OUTER_RACE_H[1], K.OUTER_RACE_H[0], 0xd5dde2, 'outerRace'));
    inCore.add(named(mesh(cylGeo('z', 0.13, 0.08, 0.596, 0, 0, 48), matSteel), 'inputShaft'));
    const capM = named(mesh(cylGeo('z', 0.13, 0.596, 0.6, 0, 0, 48), paint(CUT, { roughness: 0.6, metalness: 0 })), 'inputShaftCut');
    capM.castShadow = false;
    inCore.add(capM);
  }
  const ballGeo = new THREE.SphereGeometry(K.BALL_R * S, 20, 14);
  const balls = new THREE.InstancedMesh(ballGeo, paint(0xe8edf1, { roughness: 0.2, metalness: 0.7 }), K.BALLS);
  balls.name = 'bearingBalls';
  balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  balls.frustumCulled = false;
  balls.castShadow = true;
  balls.receiveShadow = true;
  coreG.add(balls);

  // ═════════════ 2단계: 안쪽 이 고리와 받침 ═════════════
  {
    const rs = new THREE.Shape();
    rs.absarc(0, 0, K.RING.outer * S, 0, K.TAU, false);
    const ro = K.ringOutline();
    const hole: V2[] = [];
    for (let i = 0; i < ro.length / 2; i++) hole.push([ro[2 * i]! * S, ro[2 * i + 1]! * S]);
    rs.holes.push(pathFrom(hole));
    const rg = extrude(rs, K.RING.z1 - K.RING.z0, 0, 128);
    rg.translate(0, 0, (K.RING.z0 + K.RING.z1) / 2);
    ringG.add(named(mesh(rg, paint(0x8e9ba5, { roughness: 0.5, metalness: 0.4 })), 'circularSpline'));
    const mk = named(mesh(boxGeo(-0.012, 0.012, 1.23, 1.34, 0.34, 0.344), paint(0x2b333a, { roughness: 0.6, metalness: 0 })), 'ringMark');
    mk.castShadow = false;
    ringG.add(mk);
    ringG.add(named(mesh(saddleGeo(-1.54, K.RING.outer * S, -0.6, 0.6, 0, 0.34), matPost), 'ringSaddle'));
  }

  // 화살표: 캠이 누르는 힘(남색 둘, 캠과 함께 움직임), 컵이 도는 쪽(초록 굽은 화살표, 고리 바깥)
  const arrNavy = aMat(NAVY);
  const press = [makeArrow(arrNavy, 'camPress0', 0.018, 0.05, 0.09), makeArrow(arrNavy, 'camPress1', 0.018, 0.05, 0.09)];
  ringG.add(press[0]!.grp, press[1]!.grp);
  {
    const R = 1.47;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = (75 - 30 * (k / 12) * (0.88)) * DEG; // 75° → 48.6°(화살촉이 그 앞 45° 까지)
      pts.push(v3(R * Math.cos(a), R * Math.sin(a), 0.36));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.018, 8, false);
    const a1 = 48.6 * DEG;
    const aE = 45 * DEG;
    const tx = Math.sin(aE);
    const ty = -Math.cos(aE);
    const hg = new THREE.ConeGeometry(0.05, 0.09, 16);
    hg.rotateZ(Math.atan2(ty, tx) - Math.PI / 2);
    // 화살촉의 밑면을 굽은 끝에 붙이고 45° 쪽을 향하게 한다
    hg.translate(R * Math.cos(a1) + tx * 0.045, R * Math.sin(a1) + ty * 0.045, 0.36);
    const am = aMat(GREEN);
    const ga = named(new THREE.Group(), 'cupTurnArrow');
    ga.add(mesh(tube, am), mesh(hg, am));
    markArrow(ga, 'arrow');
    ringG.add(ga);
  }

  // ═════════════ 지시선 끝(보이지 않는 작은 삼각형, 모두 고정 부모) ═════════════
  tip0.add(makeTip('tipMotor', 0.45, 0.22, 1.4), makeTip('tipInput0', 0.125, 0.04, 0.94), makeTip('tipHousing', 1.21, 0.71, -0.2), makeTip('tipDrum', 0.565, 0.21, -1.45));
  const tipBear1 = makeTip('tipBearing1', 0, 0, 0.281);
  const tipCup1 = makeTip('tipCup1', 0, 0, -0.155);
  tip1.add(makeTip('tipCam1', -0.39, 0.225, 0.301), tipBear1, tipCup1, makeTip('tipBottom1', 0.91, 0.331, -0.66), makeTip('tipOut1', 0.15, 0.055, -1.65));
  const tipCup2 = makeTip('tipCup2', 0, 0, 0.361);
  const tipBear2 = makeTip('tipBearing2', 0, 0, 0.281);
  tip2.add(makeTip('tipRing2', -0.912, 0.912, 0.341), tipCup2, tipBear2, makeTip('tipCam2', -0.258, -0.369, 0.301), makeTip('tipInput2', 0.06, 0, 0.601));

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const labRoot = named(new THREE.Group(), 'tags');
  g.add(labRoot);
  interface Lab {
    lg: THREE.Group;
    st: number;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(x, y, z);
    const sp = tag(text, v3(0, 0, 0));
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st });
    return lg;
  };
  addLab(0, '작은 모터', 0.8, 'tipMotor', -1.12, 2.2, 0.2);
  addLab(0, '입력축(빠름)', 0.8, 'tipInput0', -0.85, 0.42, 0.75);
  addLab(0, '감속기 통', 0.8, 'tipHousing', 0.1, 2.8, 0);
  addLab(0, '출력 통(느림)', 0.8, 'tipDrum', 1.35, 2.35, 0);
  // 두 지시선이 엇갈리지 않게 위·아래를 맞바꾸었다(캠 끝은 아래 왼쪽에서, 베어링 끝은 위 왼쪽에서)
  addLab(1, '타원 캠', 0.7, 'tipCam1', -1.5, 0.8, 0.6);
  addLab(1, '얇은 볼베어링', 0.7, 'tipBearing1', -1.45, 2.75, 0.5);
  addLab(1, '얇은 톱니 컵', 0.7, 'tipCup1', 0.1, 3.05, 0.2);
  addLab(1, '둥근 컵 바닥', 0.7, 'tipBottom1', 1.15, 2.75, 0);
  addLab(1, '출력축', 0.7, 'tipOut1', 1.35, 0.9, -0.3);
  addLab(2, '안쪽 이 고리', 0.75, 'tipRing2', -1.62, 2.85, 0.4);
  addLab(2, '얇은 톱니 컵', 0.75, 'tipCup2', -1.72, 1.1, 0.4);
  addLab(2, '얇은 볼베어링', 0.75, 'tipBearing2', 1.62, 0.62, 0.4);
  addLab(2, '타원 캠', 0.75, 'tipCam2', -1.55, 0.52, 0.4);
  addLab(2, '입력축', 0.75, 'tipInput2', 1.72, 1.95, 0.6);
  addLab(2, '컵이 도는 쪽', 0.75, null, 1.42, 2.95, 0.4);
  const lForce = addLab(2, '캠이 누르는 힘', 0.5, null, 0, 0, 0.66);

  // ───────────── 장면 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let dirty = true;
  let lastC = Number.NaN;
  let curC = 0;
  const dummy = new THREE.Object3D();
  const tmp = new Float64Array(2);

  const DRIVE: { p: [number, number, number]; ry: number; s: number }[] = [
    { p: [0.02, 1.4, 0], ry: -90, s: 0.8 },
    { p: [-0.4, STAND_Y, 0], ry: -58, s: 1 },
    { p: [0, STAND_Y, 0], ry: 0, s: 1 }
  ];

  const apply = (): void => {
    const c = K.mod(tm, K.PERIOD);
    curC = c;
    if (c === lastC && !dirty) return;
    lastC = c;
    dirty = false;
    const alpha = K.alphaOf(c);
    const beta = K.betaOf(c);
    inG.rotation.z = alpha;
    outG.rotation.z = beta;
    if (stage >= 1) {
      cupBuf.fill(alpha, beta);
      cPos.needsUpdate = true;
      cupGeo.computeVertexNormals();
      cupGeo.computeBoundingSphere();
      cupGeo.computeBoundingBox();
      for (let i = 0; i < K.BALLS; i++) {
        K.ballXY(i, alpha, tmp, 0);
        dummy.position.set(tmp[0]!, tmp[1]!, 0.19);
        dummy.updateMatrix();
        balls.setMatrixAt(i, dummy.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;
    }
    if (stage === 1) {
      K.worldXY(K.C_TOOTH, 150 * DEG - alpha, -0.0425, alpha, tmp, 0);
      tipBear1.position.set(tmp[0]!, tmp[1]!, 0.281);
      K.worldXY(K.C_Z155, 20 * DEG - alpha, 0.03, alpha, tmp, 0);
      tipCup1.position.set(tmp[0]!, tmp[1]!, -0.155);
    }
    if (stage === 2) {
      K.worldXY(K.C_TOOTH, 205 * DEG - alpha, 0, alpha, tmp, 0);
      tipCup2.position.set(tmp[0]!, tmp[1]!, 0.361);
      K.worldXY(K.C_TOOTH, 310 * DEG - alpha, -0.0425, alpha, tmp, 0);
      tipBear2.position.set(tmp[0]!, tmp[1]!, 0.281);
      // 캠이 누르는 힘: 캠의 긴 쪽 양 끝(각 α, α + 180°), 중심에서 r 0.20 → 0.80
      for (let k = 0; k < 2; k++) {
        const a = alpha + k * Math.PI;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        putArrow(press[k]!, 0.2 * dx, 0.2 * dy, 0.34, dx, dy, 0.6);
      }
      const q = alpha + 38 * DEG;
      lForce.position.set(0.46 * Math.cos(q), STAND_Y + 0.46 * Math.sin(q), 0.66);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const d = DRIVE[stage]!;
    drive.position.set(d.p[0], d.p[1], d.p[2]);
    drive.rotation.set(0, d.ry * DEG, 0);
    drive.scale.setScalar(d.s);
    lookG.visible = stage === 0;
    inLook.visible = stage === 0;
    outLook.visible = stage === 0;
    coreG.visible = stage >= 1;
    inCore.visible = stage >= 1;
    outCore.visible = stage >= 1;
    ringG.visible = stage === 2;
    tip0.visible = stage === 0;
    tip1.visible = stage === 1;
    tip2.visible = stage === 2;
    for (const l of labs) l.lg.visible = l.st === stage;
    dirty = true;
    apply();
  };
  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = curC;
    if (stage !== 1) {
      out.push({ label: '캠이 돈 각', value: `${Math.round(120 * c)}°` });
      out.push({ label: '컵과 출력축이 돈 각(캠과 반대)', value: `${(12 * c).toFixed(0)}°` });
      out.push({ label: '감속비', value: '1/10' });
    }
    if (stage === 2) {
      out.push({ label: '컵과 고리의 잇수', value: '20개와 22개' });
      out.push({ label: '캠 한 바퀴에 컵이 움직인 톱니', value: '2개' });
    }
    if (stage === 1) {
      out.push({ label: '열린 쪽이 휜 정도', value: '긴 쪽 12% 길게, 짧은 쪽 14% 짧게(중립선)' });
      out.push({ label: '바닥', value: '휘지 않음' });
    }
    const principle = [
      '잇수의 차이를 이용해 빠른 회전을 아주 느린 회전으로 바꿔요. 손실을 빼고 생각하면 느려진 만큼 돌리는 힘이 커져요.',
      '캠이 볼베어링을 거쳐 얇은 컵의 벽을 눌러요. 컵의 열린 쪽은 타원으로 휘지만 바닥은 둥글어서 출력축을 고르게 돌릴 수 있어요.',
      '긴 쪽에서 컵의 톱니가 고리의 골에 깊이 들어가요. 캠이 돌면 이웃 톱니가 차례로 들어가고 나와요. 컵의 톱니가 두 개 적어서, 한 바퀴가 끝나면 컵은 두 톱니만큼 반대쪽에 있어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '여기서는 고리를 고정했어요. 실제 로봇 관절에는 톱니가 수백 개인 것도 있고, 제품마다 컵 모양과 힘을 꺼내는 쪽이 달라요. 1/100처럼 더 크게 감속하는 것도 있어요.' });
    if (stage === 0) out.push({ label: '메모', value: '속을 0.8배로 줄여 통에 넣었어요. 안의 톱니와 휨은 “휘는 컵”·“톱니 두 개 차이”에서 실제보다 아주 크게 그렸어요.' });
    if (stage >= 1) out.push({ label: '메모', value: '휨과 톱니를 아주 크게 그렸어요. 베어링의 구슬을 떼어 놓는 틀은 뺐어요. 바깥 베어링 고리도 실제로는 휘면서 컵을 따라 천천히 돌아요.' });
    if (stage === 1) out.push({ label: '메모', value: '바깥 고리를 빼서 컵의 벽을 보여 줘요. 컵의 앞쪽에서 바닥까지 휨이 곧게 줄어든다고 보았어요.' });
    if (stage === 2) out.push({ label: '메모', value: '초록 화살표는 바깥 고리가 아니라 컵이 도는 방향이에요. 톱니를 쉽게 구별하도록 노란 톱니 둘을 칠했어요. 톱니의 모양은 실제 제품의 모양이 아니에요.' });
    return out;
  };

  const views = [
    { pos: [0.1, 2.3, 4.4] as [number, number, number], target: [0.05, 1.35, 0] as [number, number, number] },
    { pos: [-0.35, 2.4, 4.35] as [number, number, number], target: [0.12, 1.62, 0] as [number, number, number] },
    { pos: [0.12, 1.95, 4.75] as [number, number, number], target: [0, 1.74, 0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터 쪽 축의 노란 막대는 빠르게 돌아요. 출력 통의 노란 줄은 반대 방향으로 천천히 움직여요.', view: views[0]! },
      { id: 'cup', label: '휘는 컵', hint: '캠이 있는 열린 쪽은 크게 휘지만, 뒤의 컵 바닥은 둥근 채 출력축과 함께 돌아요.', view: views[1]! },
      { id: 'mesh', label: '톱니 두 개 차이', hint: '물리는 두 곳은 캠의 긴 쪽이에요. 캠이 한 바퀴 돌 때 노란 톱니가 두 칸만큼 반대로 가요.', view: views[2]! }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      cupGeo.dispose();
      ballGeo.dispose();
      balls.dispose();
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
