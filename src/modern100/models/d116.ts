// 116 움직임을 느끼는 작은 칩 — 휴대전화 속 칩에는 용수철에 매단 추가 있다. 칩이 흔들려 방향을 바꾸면 추는 곧게 가려 해서 칩에 대해 더 밀리고,
// 추의 빗살과 고정 빗살 사이 틈이 한쪽은 줄고 한쪽은 늘어 전기를 모으는 정도가 달라진다. 그 차이를 읽은 값(초록 막대)으로 보인다.
// 설계표 docs/modern100-sheets/116.md · 식은 kit/k116.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 8 초). 상태는 시각 t 와 조작 값뿐이라
// 정지 중 조작도 바로 반영되고, 자동으로 돌아가도 남는 상태가 없다. 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, named, rboxMesh } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k116';

const DEG = K.DEG;
const PURPLE = 0x7a4fd0;
const PINK = 0xd14fa0;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x228747;
const CUT = 0xf2c79b;
const XM = [-0.52, -0.26, 0, 0.26, 0.52];
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 모양 점들(x, z)로 만든 수평 입체 y0 ~ y1 */
function prismPts(pts: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), y1 - y0, 0, 4);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.012, 0.012, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.035, 0.08, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.04, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, bar, head };
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.08);
  a.bar.scale.x = l;
  a.head.position.x = l;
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

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 지금 자리(부모 좌표). null 이면 숨김 */
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
  parent: THREE.Object3D;
}

export default function buildD116(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.0));

  // ───────────── 재질 ─────────────
  const matPlate = paint(0x7f9cae);
  const matPhone = paint(0x2b3440);
  const matScreen = paint(0x1d2b3a, { roughness: 0.25 });
  const matCut = paint(CUT, { roughness: 0.6 });
  const matBoard = paint(0x2e7d4f);
  const matIc = paint(0x1a1d22);
  const matWhite = paint(0xdfe6ea);
  const matPanel = paint(0x263844);
  const matBarG = paint(0x2fae5a);
  const matMark = paint(0x27313a);
  const matSub = paint(0xb8c5ce);
  const matAnchor = paint(0x4d5a64);
  const matMass = paint(GREEN);
  const matA = paint(BLUE);
  const matB = paint(ORANGE);
  const matSpring = paint(PINK);
  const matBall = steel();

  // ───────────── 묶음 ─────────────
  const plate = named(new THREE.Group(), 'plate'); // position = X(t)
  const phoneG = named(new THREE.Group(), 'phone'); // 0단계
  const chipG = named(new THREE.Group(), 'chip'); // 1·2단계
  const dirG = named(new THREE.Group(), 'dirMarkG'); // 0단계
  const massG = named(new THREE.Group(), 'massUnit'); // position.x = u
  const tagRoot = named(new THREE.Group(), 'tags');
  plate.add(phoneG, chipG);
  chipG.add(massG);
  g.add(plate, dirG, tagRoot);

  // ───────────── 구름 공 넷(세계에 두고 X/2 만큼 옮긴다) ─────────────
  const ballRest: [number, number][] = [[-1.55, -1.35], [1.55, -1.35], [-1.55, 1.35], [1.55, 1.35]];
  const balls: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const b = named(mesh(new THREE.SphereGeometry(0.03, 16, 12), matBall), `ball${i}`);
    b.position.set(ballRest[i]![0], 0.21, ballRest[i]![1]);
    g.add(b);
    balls.push(b);
  }

  // ───────────── 받침판 ─────────────
  plate.add(rboxMesh(-1.75, 1.75, 0.24, 0.27, -1.55, 1.55, 0.08, matPlate, 'shakePlate', 0.004));

  // ───────────── 읽은 값 판(고정, 흔들리지 않는 화면 바깥의 표시) ─────────────
  g.add(named(mesh(boxGeo(-1.0, 1.0, 0.18, 0.8, -1.98, -1.92), matPanel), 'readPanel'));
  {
    const parts: THREE.BufferGeometry[] = [boxGeo(-0.95, 0.95, 0.5475, 0.5525, -1.925, -1.917)];
    for (const x of [0, 0.17, -0.17, 0.34, -0.34, 0.51, -0.51]) parts.push(boxGeo(x - 0.004, x + 0.004, 0.51, 0.59, -1.925, -1.9165));
    const sc = named(mesh(merge(parts), matWhite), 'readScale');
    sc.castShadow = false;
    g.add(sc);
  }
  const readBar = named(mesh(boxGeo(-0.5, 0.5, 0.5, 0.6, -1.922, -1.912), matBarG), 'readBar'); // 크기만 바꾼다
  readBar.castShadow = false;
  g.add(readBar);

  // ───────────── 흔드는 방향 표시(바닥, 0단계) ─────────────
  dirG.position.set(-1.9, 0, 1.62); // 설계표는 (−1.75, 1.75) 였으나 90° 일 때 화살촉이 바닥 끝(2.0)에 걸려 옮겼다
  {
    const yb = 0.18;
    const yt = 0.182;
    const parts = [
      prismPts([[-0.17, -0.015], [0.17, -0.015], [0.17, 0.015], [-0.17, 0.015]], yb, yt),
      prismPts([[0.17, -0.035], [0.25, 0], [0.17, 0.035]], yb, yt),
      prismPts([[-0.17, 0.035], [-0.25, 0], [-0.17, -0.035]], yb, yt)
    ];
    const d = named(mesh(merge(parts), matMark), 'dirMark');
    d.castShadow = false;
    d.userData.noAO = true;
    setMM(d, { kind: 'flow' });
    dirG.add(d);
  }

  // ───────────── 0단계: 휴대전화(귀퉁이를 잘라 속의 칩이 보이게) ─────────────
  phoneG.add(named(mesh(prismPts([[-0.8, -1.45], [0.8, -1.45], [0.8, 1.45], [-0.8, 1.45]], 0.27, 0.31), matPhone), 'phoneBase'));
  phoneG.add(named(mesh(prismPts([[-0.1, -1.45], [0.8, -1.45], [0.8, 1.45], [-0.8, 1.45], [-0.8, -0.75], [-0.1, -0.75]], 0.31, 0.37), matPhone), 'phoneBody'));
  phoneG.add(named(mesh(prismPts([[-0.04, -1.39], [0.74, -1.39], [0.74, 1.39], [-0.74, 1.39], [-0.74, -0.69], [-0.04, -0.69]], 0.37, 0.372), matScreen), 'phoneScreen'));
  {
    const cut = named(mesh(merge([boxGeo(-0.1015, -0.1, 0.31, 0.37, -1.45, -0.7515), boxGeo(-0.8, -0.1015, 0.31, 0.37, -0.7515, -0.75)]), matCut), 'phoneCutFace');
    cut.castShadow = false;
    phoneG.add(cut);
  }
  phoneG.add(named(mesh(boxGeo(-0.78, -0.12, 0.31, 0.315, -1.43, -0.77), matBoard), 'phoneBoard'));
  const sensorChip = named(mesh(boxGeo(-0.56, -0.34, 0.315, 0.345, -1.21, -0.99), matIc), 'sensorChip');
  phoneG.add(sensorChip);
  {
    const dot = named(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 16), matWhite), 'sensorDot');
    dot.position.set(-0.52, 0.346, -1.17);
    dot.castShadow = false;
    phoneG.add(dot);
  }

  // ───────────── 1·2단계: 칩 속(덮개 뚜껑은 처음부터 없다) ─────────────
  chipG.add(rboxMesh(-1.55, 1.55, 0.27, 0.33, -1.4, 1.4, 0.05, matSub, 'substrate', 0.004));
  chipG.add(named(mesh(merge([boxGeo(1.22, 1.34, 0.33, 0.47, -0.34, 0.34), boxGeo(-1.34, -1.22, 0.33, 0.47, -0.34, 0.34)]), matAnchor), 'anchors'));
  {
    // 추 + 움직이는 빗살(추의 자식, 한 몸)
    const parts: THREE.BufferGeometry[] = [boxGeo(-0.62, 0.62, 0.39, 0.47, -0.42, 0.42)];
    for (const xm of XM) {
      parts.push(boxGeo(xm - 0.02, xm + 0.02, 0.39, 0.47, 0.42, 0.92));
      parts.push(boxGeo(xm - 0.02, xm + 0.02, 0.39, 0.47, -0.92, -0.42));
    }
    massG.add(named(mesh(merge(parts), matMass), 'mass'));
  }
  {
    // 고정 빗살 A(파랑, 움직이는 빗살의 왼쪽) · B(주황, 오른쪽): 빗살 + 기둥 패드
    const aParts: THREE.BufferGeometry[] = [];
    const bParts: THREE.BufferGeometry[] = [];
    for (const xm of XM) {
      for (const rs of [1, -1]) {
        const z = (a: number, b: number): [number, number] => (rs > 0 ? [a, b] : [-b, -a]);
        const [a0, a1] = z(0.5, 0.98);
        const [p0, p1] = z(0.98, 1.08);
        aParts.push(boxGeo(xm - 0.11, xm - 0.07, 0.39, 0.47, a0, a1));
        aParts.push(boxGeo(xm - 0.125, xm - 0.055, 0.33, 0.47, p0, p1));
        const [b0, b1] = z(0.5, 1.12);
        const [q0, q1] = z(1.12, 1.22);
        bParts.push(boxGeo(xm + 0.07, xm + 0.11, 0.39, 0.47, b0, b1));
        bParts.push(boxGeo(xm + 0.055, xm + 0.125, 0.33, 0.47, q0, q1));
      }
    }
    chipG.add(named(mesh(merge(aParts), matA), 'fixA'));
    chipG.add(named(mesh(merge(bParts), matB), 'fixB'));
  }

  // 접힌 용수철 둘(sx = +1 오른쪽, −1 왼쪽): 다리 넷 + 이음 다섯. 상자를 미리 만들고 위치·크기만 바꾼다
  const unit = new THREE.BoxGeometry(1, 1, 1);
  interface Spring {
    sx: number;
    legs: THREE.Mesh[];
    joints: THREE.Mesh[];
  }
  const springs: Spring[] = [];
  for (const sx of [1, -1]) {
    const sp: Spring = { sx, legs: [], joints: [] };
    for (let k = 1; k <= 4; k++) {
      const m = named(mesh(unit, matSpring), `springLeg${sx > 0 ? 'R' : 'L'}${k}`);
      chipG.add(m);
      sp.legs.push(m);
    }
    for (let j = 0; j < 5; j++) {
      const m = named(mesh(unit, matSpring), `springJoint${sx > 0 ? 'R' : 'L'}${j}`);
      chipG.add(m);
      sp.joints.push(m);
    }
    springs.push(sp);
  }

  // 전기를 모으는 정도 막대(원기둥, 높이만 바꾼다)
  const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 24);
  const capBarA = named(mesh(barGeo, matA), 'capBarA');
  const capBarB = named(mesh(barGeo, matB), 'capBarB');
  capBarA.position.x = -0.4;
  capBarB.position.x = 0.4;
  capBarA.position.z = 1.31;
  capBarB.position.z = 1.31;
  chipG.add(capBarA, capBarB);

  // ───────────── 화살표 ─────────────
  const handPush = makeArrow('handPush', PURPLE);
  const springPull = makeArrow('springPull', PINK);
  plate.add(handPush.grp);
  chipG.add(springPull.grp);

  // ───────────── 지시선 자리 ─────────────
  const tipScreen = tipMesh('tipScreen', phoneG, 0.4, 0.372, 0.6);
  const tipSensor = tipMesh('tipSensor', phoneG, -0.45, 0.345, -1.1);
  const tipPanel = tipMesh('tipPanel', g, 0.9, 0.7, -1.915);
  const tipDir = tipMesh('tipDir', dirG, 0.1, 0.182, 0); // 흔드는 방향 표시의 막대 윗면(표시와 함께 돈다)
  const tipMass =tipMesh('tipMass', massG, -0.3, 0.47, 0.2);
  const tipSpring = tipMesh('tipSpring', chipG, 0.9, 0.46, 0); // x 는 apply 에서 오른쪽 다리2 에 맞춘다
  const tipAnchor = tipMesh('tipAnchor', chipG, 1.28, 0.47, -0.25);
  const tipFixA1 = tipMesh('tipFixA1', chipG, -0.61, 0.47, 1.03);
  const tipFixB1 = tipMesh('tipFixB1', chipG, 0.61, 0.47, 1.17);
  const tipMove2 = tipMesh('tipMove2', massG, 0, 0.47, 0.7);
  const tipFixA2 = tipMesh('tipFixA2', chipG, -0.09, 0.47, 0.8);
  const tipFixB2 = tipMesh('tipFixB2', chipG, 0.09, 0.47, 0.8);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았으면 -1
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않는다 → 마지막 update 시각으로 정지를 알아챈다
  /** 재생하다가 멈춘 상태(정지 단추 또는 빠르기 0). 처음 update 전(미리보기의 &ctl 등)은 아니다 */
  const pausedAfterPlay = (): boolean => lastSpeed >= 0 && (lastSpeed === 0 || performance.now() - lastUpd > 250);
  const playing = (): boolean => lastSpeed > 0 && performance.now() - lastUpd <= 250;
  let manual = false;
  let shake = 55;
  let tilt = 0;
  let cur: K.State = K.stateAt(0, null);
  const fp: [number, number, number] = [0, 0, 0];
  // 재생 중 자동↔조작이 바뀌면 세기·각을 BLEND 초 동안 이어 준다(판이 한 번에 튀지 않게). 정지 중에는 바로 바뀐다
  let blend: { s0: number; th0: number; t0: number } | null = null;
  const startBlend = (): void => {
    blend = playing() ? { s0: cur.s, th0: cur.th, t0: tm } : null;
  };
  // 정지 중 조작: 판이 가운데(sin πt ≈ 0)면 세기·각을 바꿔도 아무것도 안 변하므로, 시각을 가장 크게 흔들린 순간(0.5 + k)으로 옮긴다.
  // 시각 자체를 옮기므로 다시 재생하거나 자동으로 돌아가도 그 자리에서 이어진다(튀지 않음)
  const snapForPause = (): void => {
    if (pausedAfterPlay()) tm = Math.round(tm - 0.5) + 0.5;
  };

  // ───────────── 이름표 ─────────────
  const handEnd = (): [number, number, number] => {
    const rr = K.rim(cur.th) * cur.sg;
    const L = cur.hand;
    // 화살표 가운데 바로 위. 뒤쪽으로 미는 화살표(90° 쪽)라 이름표가 뒤의 읽은 값 판(x −1.0~1.0) 앞에 오면
    // 화살표가 시작하는 판 테두리의 왼쪽 옆, 낮은 자리로 옮긴다(판의 막대·눈금을 가리지 않게)
    const r = rr + (cur.sg * L) / 2;
    const x = r * Math.cos(cur.th);
    const z = r * Math.sin(cur.th);
    if (z + cur.X[1] < -1.2 && Math.abs(x + cur.X[0]) < 1.4) return [rr * Math.cos(cur.th) - 0.55, 0.53, rr * Math.sin(cur.th) + 0.1];
    return [x, 0.3 + 0.3, z];
  };
  const TAGS: TagDef[] = [
    { stages: [0], text: '휴대전화', k: 0.66, pos: () => [0.95, 0.75, 0.9], tip: tipScreen, parent: plate },
    { stages: [0], text: '가속도 센서 칩', k: 0.66, pos: () => [-1.35, 0.85, -0.55], tip: tipSensor, parent: plate },
    { stages: [0], text: '읽은 값', k: 0.62, pos: () => [1.35, 0.95, -1.95], tip: tipPanel, parent: tagRoot },
    { stages: [0, 1], text: '손이 미는 힘', k: 0.55, pos: () => (cur.hand >= 0.08 ? handEnd() : null), tip: null, parent: plate },
    { stages: [0], text: '흔드는 방향', k: 0.55, pos: () => [-1.9, 0.85, 1.95], tip: tipDir, parent: tagRoot },
    { stages: [1], text: '추', k: 0.55, pos: () => [-0.35, 0.95, 0.2], tip: tipMass, parent: massG },
    { stages: [1], text: '접힌 용수철', k: 0.55, pos: () => [1.2, 0.95, 0.75], tip: tipSpring, parent: plate },
    { stages: [1], text: '고정 기둥', k: 0.55, pos: () => [1.45, 0.8, -0.85], tip: tipAnchor, parent: plate },
    { stages: [1], text: '고정 빗살 A', k: 0.52, pos: () => [-1.15, 0.85, 1.25], tip: tipFixA1, parent: plate },
    { stages: [1], text: '고정 빗살 B', k: 0.52, pos: () => [0.95, 0.85, 1.45], tip: tipFixB1, parent: plate },
    { stages: [1], text: '읽은 값', k: 0.52, pos: () => [1.35, 0.95, -1.95], tip: tipPanel, parent: tagRoot },
    { stages: [2], text: '움직이는 빗살', k: 0.48, pos: () => [-0.25, 0.6, 0.33], tip: tipMove2, parent: massG },
    { stages: [2], text: '고정 빗살 A', k: 0.48, pos: () => [-0.3, 0.66, 1.0], tip: tipFixA2, parent: plate },
    { stages: [2], text: '고정 빗살 B', k: 0.48, pos: () => [0.3, 0.66, 1.0], tip: tipFixB2, parent: plate },
    { stages: [2], text: '좁아진 틈', k: 0.44, pos: () => (Math.abs(cur.u) > 0.008 ? [(cur.u > 0 ? 0.045 : -0.045) + cur.u, 0.58, 0.55] : null), tip: null, parent: plate },
    { stages: [2], text: '전기를 모으는 정도', k: 0.4, pos: () => [0, 0.5, 1.32], tip: null, parent: plate }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    def.parent.add(w);
    wraps.push({ w, def });
  }

  const BAR_ID = 0.0005;
  const apply = (): void => {
    const t = tm;
    const goal = K.shakeOf(manual ? { shake, tilt } : null, t);
    if (blend !== null) {
      const e = K.ease((t - blend.t0) / K.BLEND);
      if (e >= 1 || t < blend.t0) blend = null;
      else {
        goal.s = blend.s0 + (goal.s - blend.s0) * e;
        goal.th = blend.th0 + (goal.th - blend.th0) * e;
      }
    }
    cur = K.stateWith(t, goal);
    const { X, u } = cur;

    plate.position.set(X[0], 0, X[1]);
    for (let i = 0; i < 4; i++) balls[i]!.position.set(ballRest[i]![0] + X[0] / 2, 0.21, ballRest[i]![1] + X[1] / 2);
    dirG.rotation.y = -cur.th;
    fp[0] = X[0];
    fp[1] = 0;
    fp[2] = X[1];

    // 읽은 값 막대: 0 에서 0.85·R 까지
    const len = K.BAR_LEN * cur.R;
    readBar.visible = Math.abs(len) > 0.002;
    readBar.scale.x = Math.max(BAR_ID, Math.abs(len));
    readBar.position.x = len / 2;

    // 추와 용수철
    massG.position.x = u;
    for (const sp of springs) {
      for (let k = 1; k <= 4; k++) {
        const m = sp.legs[k - 1]!;
        m.position.set(K.legX(sp.sx, u, k), 0.43, 0);
        m.scale.set(0.025, 0.06, 0.505);
      }
      for (let j = 0; j < 5; j++) {
        const xa = K.legX(sp.sx, u, j);
        const xb = K.legX(sp.sx, u, j + 1);
        // 다리와 이어지는 쪽만 다리 폭의 절반만큼 더 뻗는다(추·기둥 쪽은 그 면에서 끝)
        const ea = j === 0 ? 0 : 0.0125;
        const eb = j === 4 ? 0 : 0.0125;
        const lo = Math.min(xa, xb) - (xa < xb ? ea : eb);
        const hi = Math.max(xa, xb) + (xa < xb ? eb : ea);
        const m = sp.joints[j]!;
        m.position.set((lo + hi) / 2, 0.43, j % 2 === 0 ? 0.24 : -0.24);
        m.scale.set(hi - lo, 0.06, 0.025);
      }
    }
    tipSpring.position.x = K.legX(1, u, 2);

    // 전기를 모으는 정도 막대
    const hA = 0.12 * cur.CA;
    const hB = 0.12 * cur.CB;
    capBarA.scale.y = hA;
    capBarA.position.y = 0.33 + hA / 2;
    capBarB.scale.y = hB;
    capBarB.position.y = 0.33 + hB / 2;

    // 화살표: 손이 미는 힘(판 테두리에서 sg·d 방향), 용수철이 추를 끄는 힘(추 윗면 가운데에서 −sign(u))
    const showHand = cur.hand >= 0.08;
    handPush.grp.visible = showHand;
    if (showHand) {
      const rr = K.rim(cur.th) * cur.sg;
      handPush.grp.position.set(rr * Math.cos(cur.th), 0.3, rr * Math.sin(cur.th));
      handPush.grp.rotation.y = Math.atan2(-cur.sg * Math.sin(cur.th), cur.sg * Math.cos(cur.th));
      setArrowLen(handPush, cur.hand);
    }
    const pl = (0.45 * Math.abs(u)) / K.U_MAX;
    const showPull = stage >= 1 && pl >= 0.08;
    springPull.grp.visible = showPull;
    if (showPull) {
      springPull.grp.position.set(u, 0.48, 0);
      springPull.grp.rotation.y = u > 0 ? Math.PI : 0;
      setArrowLen(springPull, pl);
    }

    phoneG.visible = stage === 0;
    chipG.visible = stage >= 1;
    dirG.visible = stage === 0;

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
    const out: MovementNote[] = [];
    const deg = Math.round(cur.th / DEG);
    out.push({ label: '흔드는 세기', value: `${Math.round(100 * cur.s)}%` });
    out.push({ label: '흔드는 각도', value: manual ? `${deg}°` : '0°(좌우)' });
    const au = Math.abs(cur.u);
    out.push({
      label: '추가 밀린 거리(틈에 견주어)',
      value: au < 0.002 ? '거의 0' : `${Math.round((100 * au) / K.GAP)}% ${cur.u > 0 ? '오른쪽' : '왼쪽'}`
    });
    out.push({ label: '틈 A · 틈 B', value: `${Math.round((100 * cur.dA) / K.GAP)}% · ${Math.round((100 * cur.dB) / K.GAP)}%` });
    out.push({ label: '읽은 값', value: `${Math.round(100 * cur.R)}` });
    const principle = [
      '휴대전화가 흔들리면 칩 속의 추가 조금 늦게 따라와요. 그 차이를 전기로 읽어 얼마나 세게, 어느 쪽으로 흔드는지 알아요.',
      '칩이 방향을 바꿀 때 추는 곧게 가려고 해요. 휜 용수철이 추를 끌고 가므로, 세게 흔들수록 추가 더 많이 밀려요. 용수철은 좌우로만 무르고 앞뒤로는 단단해요.',
      '틈이 좁아지면 마주 본 두 판에 전기가 더 많이 모여요. 한쪽 틈이 줄면 다른 쪽은 늘어나므로, 두 값의 차이로 밀린 쪽과 거리를 정확히 알아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({
      label: '화살표 색',
      value: stage === 0 ? '보라 = 손이 판에 주는 힘(방향). 초록 막대 = 읽은 값' : '보라 = 손이 판에 주는 힘, 분홍 = 용수철이 추를 끄는 힘. 파랑 = 고정 빗살 A 쪽, 주황 = 고정 빗살 B 쪽(막대도 같은 색), 초록 = 추와 읽은 값'
    });
    const memo1 = [
      '속 구조가 보이게 휴대전화의 한 귀퉁이를 잘라 냈어요(잘린 면은 살구색). 칩 속 구조는 이 모형보다 수천 배 넘게 작아요. 판은 크게, 2초에 한 번 흔들어요. 판 아래 네 공은 바닥에 놓으려고 넣은 받침이에요.',
      '칩 속이 보이게 휴대전화 겉을 치우고 칩만 그렸어요. 속 구조를 수천 배 넘게, 추가 밀리는 거리를 틈에 견주어 아주 크게 그렸어요. 실제 칩은 몇 mm 이고 틈은 머리카락보다 훨씬 가늘어요.',
      '카메라가 칩과 함께 움직여 칩이 멈춘 듯 보여요(판과 칩은 실제로 흔들리고 있어요). 휴대전화 겉은 치우고 칩만 그렸고, 추가 밀리는 거리를 틈에 견주어 아주 크게 그렸어요. 실제 틈은 머리카락보다 훨씬 가늘어요.'
    ];
    out.push({ label: '메모', value: memo1[stage]! });
    out.push({ label: '메모', value: '실제 용수철은 가는 다리가 휘어요. 여기서는 다리 사이가 고르게 벌어지고 좁아지는 것으로 그렸어요. 전선·회로·덮개와 다른 두 방향의 구조는 뺐어요.' });
    out.push({ label: '메모', value: '이 센서는 중력도 느껴요. 휴대전화를 세우면 추가 아래로 조금 밀려 있어서 기울기를 알고 화면 방향을 바꿔요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '흔드는 휴대전화',
        hint: '휴대전화를 흔들면 뒤의 초록 막대가 움직여요. 세게, 또는 비스듬히 흔들면 어떻게 바뀌나요?',
        view: { pos: [0, 5.15, 3.3], target: [0, 0.3, 0.25] }
      },
      {
        id: 'inside',
        label: '칩 속',
        hint: '칩이 방향을 바꿀 때 초록 추는 곧게 가려고 해서 조금 더 가요. 분홍 용수철이 추를 끌고 가요.',
        view: { pos: [0, 5.05, 3.2], target: [0, 0.3, 0.2] }
      },
      {
        id: 'gap',
        label: '빗살 틈',
        hint: '카메라가 칩과 함께 움직여요. 초록 빗살이 파랑에 가까워지면 주황과는 멀어져요.',
        view: { pos: [0, 1.42, 1.98], target: [0, 0.4, 0.86] }
      }
    ],
    setStage,
    controls: [
      { id: 'shake', label: '세게 흔든 정도', min: 0, max: 100, step: 10, value: 55, unit: '%' },
      { id: 'tilt', label: '비스듬히 흔든 각도', min: 0, max: 90, step: 15, value: 0, unit: '°' }
    ],
    presets: [
      { label: '살살', values: { shake: 30, tilt: 0 } },
      { label: '세게', values: { shake: 100, tilt: 0 } },
      { label: '비스듬히 45°', values: { shake: 100, tilt: 45 } },
      { label: '옆으로 90°', values: { shake: 100, tilt: 90 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'shake') shake = K.clamp(v, 0, 100);
      else if (id === 'tilt') tilt = K.clamp(v, 0, 90);
      else return;
      startBlend();
      snapForPause();
      manual = true;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      startBlend();
      manual = false;
      apply();
    },
    isManual: () => manual,
    followPoint: () => (stage === 2 ? fp : null),
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 5.15, 3.3], target: [0, 0.3, 0.25] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
