// 020 휴대폰 진동 모터 — 축에 한쪽으로 치우친 반달 추를 빠르게 돌리면 축과 추가 서로 당기고,
// 당기는 방향이 계속 돌아 몸통이 떨린다. 설계표 docs/modern100-sheets/020.md.
// 모든 움직임은 시각 t 만의 닫힌 식: 회전각 a = 2π·(n/12000)·t, 몸통의 자리 = (−δ·cos a, −δ·sin a).
// spin 은 body 의 자식이므로 추의 자리에 δ 를 또 더하지 않는다. 초록 점(전체 무게 중심)과 두 원은 고정.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, rodProfile, roundedRect, tint } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const TAU = Math.PI * 2;
/** 자동(기본) 분당 회전수 — 1.5초에 한 바퀴, 6초에 4바퀴 */
const N_AUTO = 8000;
/** 2단계 추의 무게 중심(축에서) — weightShape(0.62, 0.13, 0.05) 의 rc */
const RC = 0.25288;
const RED = 0xe03a2e; // 추가 축을 당기는 힘
const TEAL = 0x12958f; // 축이 추를 당기는 힘
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a; // 전체 무게 중심 점
/** 이름표 스프라이트의 크기 배율(stlShared 의 LABEL_SCALE) — 이름표 사각형의 월드 크기를 셈할 때 쓴다 */
const LABEL_SCALE = 0.42;
/** 힘 이름표와 화살표 끝 사이의 틈(월드) */
const FORCE_GAP = 0.07;
/** 힘 이름표가 가운데 점·두 원에서 떨어져야 하는 거리(월드) */
const FORCE_KEEP = 0.2;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

interface ForceArrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** 힘 화살표: 막대(길이 1 원기둥) + 원뿔. 매 프레임 자리·각·길이만 바꾼다(새 지오메트리 없음) */
function makeForceArrow(color: number, name: string, parent: THREE.Object3D): ForceArrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const bg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  bg.rotateZ(-Math.PI / 2);
  bg.translate(0.5, 0, 0);
  const bar = mesh(bg, mat);
  const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.05, 0, 0);
  const head = mesh(hg, mat);
  for (const m of [bar, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  parent.add(grp);
  return { grp, bar, head };
}

/** 화살표를 (sx, sy, 0.47) 에서 ang 방향으로 길이 len — 원뿔 길이·반지름을 같은 비율로 줄인다 */
function placeForce(a: ForceArrow, sx: number, sy: number, ang: number, len: number): void {
  const cone = Math.min(0.1, 0.55 * len);
  a.grp.position.set(sx, sy, 0.47);
  a.grp.rotation.z = ang;
  a.bar.scale.x = Math.max(0.001, len - cone);
  a.head.position.x = Math.max(0.001, len - cone);
  a.head.scale.setScalar(cone / 0.1);
}

/** 치우친 추 단면(xy): 반달(반지름 ρ, +x 쪽) + 왼쪽 반원 허브(반지름 h), 축 구멍 b. 무게 중심이 +x 쪽 */
function weightShape(rho: number, hub: number, bore: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, rho, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, hub);
  s.absarc(0, 0, hub, Math.PI / 2, Math.PI * 1.5, false);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, bore, 0, TAU, true);
  s.holes.push(hole);
  return s;
}

/** 고른 추(원판) — 반달 두 조각을 두 색으로 합쳐 도는 것이 보이게 한다 */
function evenWeightGeo(rho: number, bore: number, depth: number): THREE.BufferGeometry {
  const a = tint(extrude(annularSector(bore, rho, 0, Math.PI), depth, 0, 48), 0x2f7fd8);
  const b = tint(extrude(annularSector(bore, rho, Math.PI, TAU), depth, 0, 48), 0x8cc0f5);
  return merge([a, b]);
}

/** 받침 고무 단면(xy): 네모 위면에 반지름 r 인 원형 홈(모터가 앉는 요람, 위로 열림) */
function cradleShape(halfW: number, yBot: number, yTop: number, r: number): THREE.Shape {
  const a = Math.asin(yTop / r);
  const s = new THREE.Shape();
  s.moveTo(-halfW, yTop);
  s.lineTo(-r * Math.cos(a), yTop);
  s.absarc(0, 0, r, Math.PI - a, a, false);
  s.lineTo(halfW, yTop);
  s.lineTo(halfW, yBot);
  s.closePath();
  return s;
}

/** 지시선이 닿을 자리: 부품 면 위(부품의 자식)에 놓는 보이지 않는 아주 작은 삼각형 — d019 의 drivePostTip 과 같은 방법.
 *  자동으로 고르면 앞의 추나 뒤의 면을 가리키는 것처럼 보이므로, 늘 보이는 면의 점을 직접 정한다 */
function anchorTip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const tip = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  tip.position.set(x, y, z);
  parent.add(tip);
  return tip;
}

export default function buildD020(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.6));

  // ───────────── 재질 ─────────────
  const matSponge = plastic(0xf3d27a, { roughness: 0.9, grain: false });
  const matCase = paint(0x3d5a80);
  const matScreen = paint(0x14202e, { roughness: 0.15 });
  const matIcons = plastic(0xffffff, { grain: false });
  matIcons.vertexColors = true;
  const matBattery = plastic(0xdde4e9, { grain: false });
  const matBoard = plastic(0x2f8f6b, { grain: false });
  const matDark = plastic(0x2b3138, { grain: false });
  const matRubber = rubber({ color: 0x2b3138 });
  const matMotor = steel();
  const matShaft = steel();
  const matWeight = paint(ORANGE);
  const matEven = paint(0xffffff);
  matEven.vertexColors = true;
  const matPost = paint(0xdfe6ec);
  const matTick = paint(0xe03a2e);

  // ───────────── 스펀지(0·1단계, 모양이 바뀌는 부품) ─────────────
  // 밑면이 로컬 y 0, 높이 h 인 상자. position 은 (0,0,0) — matrix 로만 놓는다(설계표의 행렬)
  const spongePad = named(mesh(boxGeo(-1.7, 1.7, 0, 0.3, -0.92, 0.92), matSponge), 'spongePad');
  spongePad.matrixAutoUpdate = false;
  g.add(spongePad);

  // ───────────── 휴대폰(0·1단계) — phone 그룹 = 몸통의 자리 ─────────────
  const phone = named(new THREE.Group(), 'phone');
  g.add(phone);
  const phoneCase = named(mesh((() => {
    const plate = extrude(roundedRect(-1.55, -0.8, 1.55, 0.8, 0.16), 0.02, 0.004, 24);
    plate.rotateX(-Math.PI / 2);
    plate.translate(0, 0.49, 0);
    const wallShape = roundedRect(-1.55, -0.8, 1.55, 0.8, 0.16);
    wallShape.holes.push(roundedRect(-1.49, -0.74, 1.49, 0.74, 0.11));
    const wall = extrude(wallShape, 0.26, 0.004, 24);
    wall.rotateX(-Math.PI / 2);
    wall.translate(0, 0.63, 0);
    return merge([plate, wall]);
  })(), matCase), 'phoneCase');
  phone.add(phoneCase);
  // 화면 + 화면 그림(0단계만)
  const screenG = named(new THREE.Group(), 'screenG');
  phone.add(screenG);
  const phoneScreen = named(mesh((() => {
    const geo = extrude(roundedRect(-1.55, -0.8, 1.55, 0.8, 0.16), 0.04, 0.004, 24);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.78, 0);
    return geo;
  })(), matScreen), 'phoneScreen');
  screenG.add(phoneScreen);
  {
    // 한 변 0.22, 모서리 0.05 인 둥근 네모 8개(로고·글자 없음)
    const colors = [0x4fb3e8, 0x66c28a, 0xf6c667, 0xe98b7a, 0xb39be0, 0x7fd0c8, 0xf0a35e, 0x9fb4c8];
    const xs = [-0.75, -0.25, 0.25, 0.75];
    const zs = [-0.22, 0.22];
    const icons: THREE.BufferGeometry[] = [];
    colors.forEach((c, i) => {
      const ic = extrude(roundedRect(-0.11, -0.11, 0.11, 0.11, 0.05), 0.004, 0, 8);
      ic.rotateX(-Math.PI / 2);
      ic.translate(xs[i % 4]!, 0.802, zs[i < 4 ? 0 : 1]!);
      icons.push(tint(ic, c));
    });
    screenG.add(named(mesh(merge(icons), matIcons), 'screenIcons'));
  }
  // 속 부품(1단계만): 전지·회로판·칩 둘 + 받침 고무 + 작은 모터 + 축·추
  const innerG = named(new THREE.Group(), 'innerG');
  phone.add(innerG);
  innerG.add(named(mesh(boxGeo(-1.25, 0.55, 0.5, 0.68, -0.6, 0.6), matBattery), 'battery'));
  innerG.add(named(mesh(boxGeo(0.7, 1.45, 0.5, 0.54, -0.7, -0.3), matBoard), 'board'));
  innerG.add(named(mesh(merge([boxGeo(0.8, 1.0, 0.54, 0.6, -0.6, -0.4), boxGeo(1.12, 1.34, 0.54, 0.6, -0.6, -0.4)]), matDark), 'chips'));
  const rsGeo = extrude(cradleShape(0.16, -0.135, 0.045, 0.1), 0.32, 0, 16);
  rsGeo.translate(1.15, 0.635, 0.04);
  const rubberSmall = named(mesh(rsGeo, matRubber), 'rubberSmall');
  innerG.add(rubberSmall);
  const msGeo = lathe(rodProfile(0.1, -0.2, 0.28, 0.012, 0.012), 32);
  msGeo.rotateX(Math.PI / 2);
  msGeo.translate(1.15, 0.635, 0);
  const motorSmall = named(mesh(msGeo, matMotor), 'motorSmall');
  innerG.add(motorSmall);
  // 모터의 윗면(오른쪽 위 60°)에 닿는다 — 늘 위에서 보이는 은색 옆면이다(뒤의 칩과 겹치는 옆선을 피한다)
  const motorSmallTip = anchorTip(motorSmall, 'motorSmallTip', 1.15 + 0.1 * Math.cos(Math.PI / 3), 0.635 + 0.1 * Math.sin(Math.PI / 3), 0.02);
  const spinSmall = named(new THREE.Group(), 'spinSmall');
  spinSmall.position.set(1.15, 0.635, 0);
  innerG.add(spinSmall);
  // 축은 추 앞으로 0.06 튀어나온다(끝에 지시선이 닿는다). 안쪽 벽 0.74 와는 0.18 떨어져 있다
  const shaftSmall = named(mesh(cylGeo('z', 0.018, 0.28, 0.56, 0, 0), matShaft), 'shaftSmall');
  spinSmall.add(shaftSmall);
  const shaftTip = anchorTip(spinSmall, 'shaftTip', 0, 0, 0.5602);
  // 받침 고무의 윗면 왼쪽 띠(모터 홈 가장자리 1.0607 과 왼쪽 끝 0.99 사이) — 늘 위에서 보이고 추에 가리지 않는다
  const rubberTip = anchorTip(rubberSmall, 'rubberTip', 1.025, 0.6805, 0.04);
  const wsGeo = extrude(weightShape(0.115, 0.041, 0.03), 0.14, 0, 24);
  wsGeo.translate(0, 0, 0.43);
  const weightSmall = named(mesh(wsGeo, matWeight), 'weightSmall');
  spinSmall.add(weightSmall);

  // ───────────── 확대한 모형 unit(kind) — 2단계 하나, 3단계 둘 ─────────────
  interface Unit {
    grp: THREE.Group;
    body: THREE.Group;
    sponge: THREE.Mesh;
    spin: THREE.Group;
    weight: THREE.Mesh;
    bodyPlate: THREE.Mesh;
    motor: THREE.Mesh;
    /** 지시선 자리: 모터 윗면 뒤쪽(추에 가리지 않음) · 몸통 조각 앞면의 왼쪽/오른쪽 끝(추 반지름 밖) */
    motorTip: THREE.Mesh;
    plateTipL: THREE.Mesh;
    plateTipR: THREE.Mesh;
    arrows: ForceArrow[];
    /** 몸통이 움직이는 거리(고른 추는 0) */
    delta: number;
  }

  const makeUnit = (kind: 'half' | 'even'): Unit => {
    const grp = named(new THREE.Group(), `unit_${kind}`);
    // 스펀지(모양이 바뀌는 부품, 밑면 y 0 · 높이 0.40)
    const sponge = named(mesh(boxGeo(-0.9, 0.9, 0, 0.4, -0.62, 0.06), matSponge), 'spongeBig');
    sponge.matrixAutoUpdate = false;
    grp.add(sponge);
    // body 그룹 = 몸통의 자리
    const body = named(new THREE.Group(), 'body');
    grp.add(body);
    const bodyPlate = named(mesh(boxGeo(-0.95, 0.95, 0.58, 0.7, -0.68, 0.12), matCase), 'bodyPlate');
    body.add(bodyPlate);
    const rbGeo = extrude(cradleShape(0.5, -0.44, 0.1, 0.34), 0.5, 0, 16);
    rbGeo.translate(0, 1.14, -0.3);
    body.add(named(mesh(rbGeo, matRubber), 'rubber'));
    const mGeo = lathe(rodProfile(0.34, -0.62, 0.04, 0.02, 0.015), 48);
    mGeo.rotateX(Math.PI / 2);
    mGeo.translate(0, 1.14, 0);
    const hGeo = lathe(rodProfile(0.12, 0.04, 0.08, 0.006, 0.006), 24);
    hGeo.rotateX(Math.PI / 2);
    hGeo.translate(0, 1.14, 0);
    const motor = named(mesh(merge([mGeo, hGeo]), matMotor), 'motor');
    body.add(motor);
    const motorTip = anchorTip(motor, 'motorTip', 0.34 * Math.cos(Math.PI / 3), 1.14 + 0.34 * Math.sin(Math.PI / 3), -0.5); // 위쪽(60°), 뒤쪽 z −0.5
    const plateTipL = anchorTip(bodyPlate, 'plateTipL', -0.82, 0.64, 0.1205);
    const plateTipR = anchorTip(bodyPlate, 'plateTipR', 0.82, 0.64, 0.1205);
    // 앞면의 짙은 나사 자리 둘(멈춰 있는 것이 보이게)
    body.add(named(mesh(merge([cylGeo('z', 0.045, 0.04, 0.046, 0, 1.36), cylGeo('z', 0.045, 0.04, 0.046, 0, 0.92)]), matDark), 'motorScrewSeats'));
    // spin 그룹(body 의 자식 — 몸통이 움직여도 함께 가고, 추 자리에 δ 를 더하지 않는다)
    const spin = named(new THREE.Group(), 'spin');
    spin.position.set(0, 1.14, 0);
    body.add(spin);
    spin.add(named(mesh(cylGeo('z', 0.05, 0.08, 0.46, 0, 0), matShaft), 'shaft'));
    const wGeo = kind === 'half'
      ? extrude(weightShape(0.62, 0.13, 0.05), 0.24, 0, 24)
      : evenWeightGeo(0.62, 0.05, 0.24);
    wGeo.translate(0, 0, 0.28);
    const weight = named(mesh(wGeo, kind === 'half' ? matWeight : matEven), 'weight');
    spin.add(weight);
    // 기준 막대 + 빨간 눈금(고정 — body 의 자식이 아니다)
    grp.add(named(mesh(boxGeo(-1.16, -1.1, 0.18, 0.95, 0.0, 0.08), matPost), 'refPost'));
    // 빨간 기준 눈금: 몸통 조각의 왼쪽 끝(멈춘 자리 −0.95)에서 0.11 떨어진 키 큰 막대 — 떨리는 몸통은 이 막대에 다가갔다 멀어지고, 안 떨리는 몸통은 늘 같은 거리다
    grp.add(named(mesh(boxGeo(-1.1, -1.06, 0.5, 0.88, 0.0, 0.1), matTick), 'refTick'));
    // 힘 화살표(unit 안 — 3단계 배율이 함께 곱해진다)
    const arrows: ForceArrow[] = [];
    if (kind === 'half') arrows.push(makeForceArrow(RED, 'pullShaftArrow', grp));
    else {
      arrows.push(makeForceArrow(RED, 'pullArrowA', grp));
      arrows.push(makeForceArrow(RED, 'pullArrowB', grp));
    }
    return { grp, body, sponge, spin, weight, bodyPlate, motor, motorTip, plateTipL, plateTipR, arrows, delta: kind === 'half' ? 0.1 : 0 };
  };

  const unit2 = makeUnit('half');
  g.add(unit2.grp);
  const unitL = makeUnit('half'); // 왼쪽: 치우친 추
  unitL.grp.scale.setScalar(0.72);
  unitL.grp.position.set(-1.0, 0.0504, 0);
  g.add(unitL.grp);
  const unitR = makeUnit('even'); // 오른쪽: 고른 추
  unitR.grp.scale.setScalar(0.72);
  unitR.grp.position.set(1.0, 0.0504, 0);
  g.add(unitR.grp);

  // ───────────── 2단계 표시(깊이 검사 끔, 그림자·AO 없음, z 0.47) ─────────────
  const display = named(new THREE.Group(), 'display');
  g.add(display);
  const overlay = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.noAO = true;
    m.layers.set(1);
    setMM(m, { kind: 'flow' });
    return m;
  };
  const glowMat = (color: number): THREE.MeshStandardMaterial => {
    const m = glow(color, 1);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  // 전체 무게 중심 점(초록, 고정 — body 의 자식이 아니다). leaderTo 대상이라 레이어 0 유지 + anchor 표식
  const matCom = glowMat(GREEN);
  const comDot = markAnchor(named(mesh(new THREE.CircleGeometry(0.045, 24), matCom), 'comDot'), [0, 0, 0]);
  comDot.position.set(0, 1.14, 0.47);
  comDot.castShadow = false;
  comDot.receiveShadow = false;
  comDot.renderOrder = 8;
  comDot.userData.noAO = true;
  display.add(comDot);
  const comTip = anchorTip(comDot, 'comTip', 0, 0, 0.001); // 지시선은 초록 점의 한가운데에 닿는다
  // 두 고정 원: 축이 도는 길(파랑 r 0.10) · 추의 무게 중심이 도는 길(짙은 주황 r 0.153), 굵기 0.008
  const ringShaft = overlay(named(mesh(new THREE.RingGeometry(0.093, 0.107, 48), glowMat(0x2f7fd8)), 'shaftOrbitRing'));
  ringShaft.position.set(0, 1.14, 0.47);
  ringShaft.renderOrder = 5;
  const ringWeight = overlay(named(mesh(new THREE.RingGeometry(0.146, 0.16, 64), glowMat(0xb85c00)), 'weightOrbitRing'));
  ringWeight.position.set(0, 1.14, 0.47);
  ringWeight.renderOrder = 5;
  // 두 점을 잇는 가는 흰 선(길이 rc 인 상자를 돌림) — 늘 초록 점을 지난다
  const lineGeo = new THREE.BoxGeometry(RC, 0.016, 0.006);
  lineGeo.translate(RC / 2, 0, 0);
  const comLine = overlay(named(mesh(lineGeo, glowMat(0xffffff)), 'comLine'));
  comLine.renderOrder = 6;
  const shaftDot = overlay(named(mesh(new THREE.CircleGeometry(0.034, 20), glowMat(0x2f7fd8)), 'shaftDot'));
  shaftDot.renderOrder = 7;
  const weightDot = overlay(named(mesh(new THREE.CircleGeometry(0.034, 20), glowMat(0xb85c00)), 'weightDot'));
  weightDot.renderOrder = 7;
  display.add(ringShaft, ringWeight, comLine, shaftDot, weightDot);
  // 2단계의 청록 화살표(축이 추를 당김) — 빨강은 unit 안에 있다
  const pullWeightArrow = makeForceArrow(TEAL, 'pullWeightArrow', display);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: THREE.Object3D; // noLeader = 지시선 없음
    scale: number;
    still?: boolean; // 도는 추·축: 선 끝을 처음 자리에 고정
    force?: boolean; // 힘 이름표 — 화살표 쪽을 따라간다
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '휴대폰 몸통', pos: [-0.95, 1.05, -0.75], target: phoneCase, scale: 0.95 },
    { stage: 0, text: '푹신한 스펀지', pos: [-0.75, 0.22, 1.2], target: spongePad, scale: 0.95 },
    { stage: 0, text: '휴대폰 화면', pos: [0.95, 1.05, -0.75], target: phoneScreen, scale: 0.95 },
    { stage: 1, text: '작은 모터', pos: [1.5, 1.02, -0.25], target: motorSmallTip, scale: 0.62 },
    { stage: 1, text: '받침 고무', pos: [0.62, 0.95, 0.0], target: rubberTip, scale: 0.62 },
    { stage: 1, text: '모터 축', pos: [1.62, 0.86, 0.3], target: shaftTip, scale: 0.62, still: true },
    { stage: 1, text: '반달 추', pos: [0.72, 0.75, 0.58], target: weightSmall, scale: 0.62, still: true },
    { stage: 1, text: '휴대폰 몸통', pos: [1.1, 0.35, 1.0], target: phoneCase, scale: 0.62 },
    { stage: 2, text: '반달 추', pos: [-0.95, 1.55, 0.3], target: unit2.weight, scale: 0.8, still: true },
    { stage: 2, text: '작은 모터', pos: [0.75, 1.6, -0.3], target: unit2.motorTip, scale: 0.8 },
    { stage: 2, text: '휴대폰 몸통 조각', pos: [-0.95, 0.2, 0.5], target: unit2.plateTipL, scale: 0.8 },
    { stage: 2, text: '전체 무게 중심', pos: [0.5, 0.55, 0.55], target: comTip, scale: 0.8 },
    { stage: 2, text: '축을 당기는 힘', pos: [0, 0, 0], target: noLeader, scale: 0.62, force: true },
    { stage: 2, text: '추를 당기는 힘', pos: [0, 0, 0], target: noLeader, scale: 0.62, force: true },
    { stage: 3, text: '치우친 추(반달)', pos: [-1.0, 1.66, 0.3], target: unitL.weight, scale: 1.0, still: true },
    { stage: 3, text: '고른 추(원판)', pos: [1.0, 1.66, 0.3], target: unitR.weight, scale: 1.0, still: true },
    { stage: 3, text: '떨리는 몸통', pos: [-1.0, 0.2, 0.75], target: unitL.plateTipL, scale: 1.0 },
    { stage: 3, text: '떨리지 않는 몸통', pos: [1.0, 0.2, 0.75], target: unitR.plateTipR, scale: 1.0 }
  ];
  const wrapsByStage: THREE.Group[][] = [[], [], [], []];
  let forceLblShaft: THREE.Group | null = null;
  let forceLblWeight: THREE.Group | null = null;
  /** 힘 이름표의 반폭·반높이(월드) — 화살표 끝 바로 바깥에 놓을 때 쓴다 */
  const forceHalf = new Map<THREE.Group, [number, number]>();
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.stage}_${d.text}`);
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    wrapsByStage[d.stage]!.push(w);
    if (d.force === true) {
      if (d.text === '축을 당기는 힘') forceLblShaft = w;
      else forceLblWeight = w;
      forceHalf.set(w, [((0.55 + d.text.length * 0.14) * LABEL_SCALE * d.scale) / 2, (0.34 * LABEL_SCALE * d.scale) / 2]);
    }
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let rpm = N_AUTO; // 목표(조작 값) — notes 에 보인다
  let rpmS = N_AUTO; // 지금 화면의 빠르기(목표로 0.3초쯤에 부드럽게 따라감)
  // 각 a = 자동 식(2π·(8000/12000)·t) + extra. extra 는 (빠르기 − 8000) 만큼의 각을 시간으로 쌓은 것이라
  // 어느 때나 각이 이어지고(건너뜀 없음), 빠르기가 양수라 거꾸로 돌지 않으며, 자동(8000)에서는 extra 가 멈춰 6초에 4바퀴로 되풀이한다.
  let extra = 0;
  let lastUpd = -1e9;

  const apply = (): void => {
    const a = TAU * (N_AUTO / 12000) * tm + extra;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const len = 0.6 * (rpmS / 12000) ** 2;
    // 0·1단계: 휴대폰(δ 0.02) — 몸통의 자리는 추의 반대쪽(−δ)
    phone.position.set(-0.02 * ca, -0.02 * sa, 0);
    spongePad.matrix.set(1, (-0.02 * ca) / 0.3, 0, 0, 0, 1 + (-0.02 * sa) / 0.3, 0, 0.18, 0, 0, 1, 0, 0, 0, 0, 1);
    spongePad.matrixWorldNeedsUpdate = true;
    spinSmall.rotation.z = a;
    // 2·3단계: 확대 모형(치우친 추 δ 0.10, 고른 추 δ 0) — 스펀지 윗면이 몸통과 같은 거리만큼 움직인다
    const pose = (u: Unit): void => {
      u.body.position.set(-u.delta * ca, -u.delta * sa, 0);
      u.sponge.matrix.set(1, (-u.delta * ca) / 0.4, 0, 0, 0, 1 + (-u.delta * sa) / 0.4, 0, 0.18, 0, 0, 1, -0.28, 0, 0, 0, 1);
      u.sponge.matrixWorldNeedsUpdate = true;
      u.spin.rotation.z = a;
    };
    pose(unit2);
    pose(unitL);
    pose(unitR);
    // 2단계: 축의 자리 S, 추의 무게 중심 G
    const sx2 = -0.1 * ca;
    const sy2 = 1.14 - 0.1 * sa;
    const gx2 = sx2 + RC * ca;
    const gy2 = sy2 + RC * sa;
    // 추가 축을 당기는 빨강(S 에서 추 쪽, +0.10 비킴) · 축이 추를 당기는 청록(G 에서 안쪽, −0.10 비킴)
    placeForce(unit2.arrows[0]!, sx2 - 0.1 * sa, sy2 + 0.1 * ca, a, len);
    placeForce(pullWeightArrow, gx2 + 0.1 * sa, gy2 - 0.1 * ca, a + Math.PI, len);
    // 3단계: 왼쪽 빨강 하나, 오른쪽 빨강 둘(서로 지워짐)
    placeForce(unitL.arrows[0]!, sx2, sy2, a, len);
    placeForce(unitR.arrows[0]!, 0, 1.14, a, len);
    placeForce(unitR.arrows[1]!, 0, 1.14, a + Math.PI, len);
    // 표시: 축 점 · 추의 무게 중심 점 · 흰 선(늘 초록 점을 지난다)
    shaftDot.position.set(sx2, sy2, 0.47);
    weightDot.position.set(gx2, gy2, 0.47);
    comLine.position.set(sx2, sy2, 0.47);
    comLine.rotation.z = a;
    // 힘 이름표는 실제 화살표 끝(ex, ey) 바로 바깥 — 화살표 방향에 비켜 둔 쪽(p)을 조금 섞어, 짧은 화살표에서도 가운데 점·원을 가리지 않는다.
    // 이름표 사각형이 u 방향으로 끝에서 GAP 만큼 떨어지게 중심을 잡는다(길이가 바뀌면 같이 움직인다)
    // 화살표가 짧으면 화살표가 놓인 옆쪽(p)에, 길면 끝 너머(d)에 둔다 — 어느 때나 자기 화살표가 가장 가까운 화살표다
    const tt = Math.min(1, len / 0.6);
    const kd = 1.5 * tt;
    const kp = 1 - 0.7 * tt;
    const putLabel = (w: THREE.Group | null, ex: number, ey: number, ux: number, uy: number): void => {
      if (w === null) return;
      const [hw, hh] = forceHalf.get(w)!;
      const n = Math.hypot(ux, uy);
      const vx = ux / n;
      const vy = uy / n;
      const off = FORCE_GAP + hw * Math.abs(vx) + hh * Math.abs(vy);
      let cx = ex + vx * off;
      let cy = ey + vy * off - 1.14; // 가운데(초록 점) 기준
      // 이름표 사각형이 가운데 점·두 원(반지름 0.157)과 FORCE_KEEP 안으로 겹치면 가운데에서 먼 쪽으로 밀어낸다(연속이라 튀지 않는다)
      for (let it = 0; it < 4; it++) {
        const px = Math.min(Math.max(0, cx - hw), cx + hw);
        const py = Math.min(Math.max(0, cy - hh), cy + hh);
        const dd = Math.hypot(px, py);
        if (dd >= FORCE_KEEP) break;
        if (dd > 1e-6) {
          cx += (px / dd) * (FORCE_KEEP - dd);
          cy += (py / dd) * (FORCE_KEEP - dd);
        } else {
          cx += vx * FORCE_KEEP;
          cy += vy * FORCE_KEEP;
        }
      }
      w.position.set(cx, cy + 1.14, 0.45);
    };
    // 빨강 끝: 시작 (sx2 − 0.1 sa, sy2 + 0.1 ca) + 길이 len · (ca, sa) — 오른쪽 위로 비킨 쪽(p = (−sa, ca))
    putLabel(forceLblShaft, sx2 - 0.1 * sa + len * ca, sy2 + 0.1 * ca + len * sa, kd * ca - kp * sa, kd * sa + kp * ca);
    // 청록 끝: 시작 (gx2 + 0.1 sa, gy2 − 0.1 ca) + 길이 len · (−ca, −sa) — 반대쪽(−p)
    putLabel(forceLblWeight, gx2 + 0.1 * sa - len * ca, gy2 - 0.1 * ca - len * sa, -(kd * ca - kp * sa), -(kd * sa + kp * ca));
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    phone.visible = stage <= 1;
    spongePad.visible = stage <= 1;
    screenG.visible = stage === 0;
    innerG.visible = stage === 1;
    unit2.grp.visible = stage === 2;
    display.visible = stage === 2;
    unitL.grp.visible = stage === 3;
    unitR.grp.visible = stage === 3;
    for (let k = 0; k < 4; k++) for (const w of wrapsByStage[k]!) w.visible = k === stage;
    apply();
  };
  // 작은 부품의 그림자 잔무늬를 뺀다(d008 과 같은 처리)
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const f = (rpm / 12000) ** 2;
    const out: MovementNote[] = [];
    out.push({ label: '도는 빠르기', value: `1분에 ${rpm}번(1초에 ${Math.round(rpm / 60)}번)` });
    if (stage === 2) {
      out.push({ label: '서로 당기는 힘(12,000번일 때 100%)', value: `${Math.round(100 * f)}%` });
      out.push({ label: '움직이는 거리', value: '빠르기가 달라도 거의 같음' });
    }
    if (stage === 3) {
      out.push({ label: '치우친 추', value: '축을 한쪽으로 당김' });
      out.push({ label: '고른 추', value: '양쪽으로 당기는 힘이 서로 지워짐' });
    }
    const principle = [
      '추가 한쪽으로 치우쳐 있어서, 돌 때 축을 추가 있는 쪽으로 당겨요. 그 방향이 계속 돌아서 휴대폰이 떨려요.',
      '추가 한쪽으로 치우쳐 있어서, 돌 때 축을 추가 있는 쪽으로 당겨요. 그 방향이 계속 돌아서 휴대폰이 떨려요.',
      '축은 추를 안쪽으로 당기고, 추는 같은 크기로 축을 반대쪽으로 당겨요. 손을 맞잡고 도는 두 사람처럼, 몸통과 추는 초록 점의 반대편에서 돌아요. 두 배 빠르면 힘은 네 배예요.',
      '고른 추는 양쪽이 축을 똑같은 크기로, 서로 반대쪽으로 당겨요. 힘이 서로 지워져서 몸통이 떨리지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '떨림을 아주 크게, 빠르기는 실제의 200분의 1로 보여 줘요. 실제 움직임은 0.01mm쯤일 때도 있어서 눈으로 보기 어려워요.' });
    out.push({ label: '메모', value: '모터는 휴대폰보다 약 2배로 크게 그렸어요. 모터 속과 전선은 생략했어요. 모양은 제품마다 달라요.' });
    if (stage === 1) out.push({ label: '메모', value: '받침 고무가 모터를 휴대폰에 꼭 끼워 잡아요.' });
    if (stage === 2) out.push({ label: '메모', value: '두 힘은 같은 직선 위에 있지만, 겹쳐 보이지 않게 조금 비켜 그렸어요. 푹신한 스펀지에 놓인 경우예요. 손으로 쥐면 움직임이 조금 달라질 수 있어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '휴대폰이 스펀지 위에서 작은 원을 그리며 떨어요. 실제보다 크게, 아주 천천히 보여요.', view: { pos: [1.5, 2.9, 3.7], target: [0, 0.42, 0.02] } },
      { id: 'inside', label: '속 보기', hint: '모터의 축 끝에 달린 주황색 반달 추를 보세요. 추가 돌면 휴대폰 전체가 함께 떨어요.', view: { pos: [1.55, 2.0, 2.35], target: [0.86, 0.6, 0.1] } },
      { id: 'force', label: '서로 당기는 힘', hint: '추와 몸통은 초록 점의 양쪽에서 돌아요. 도는 빠르기를 두 배로 하면 힘은 몇 배가 될까요?', view: { pos: [0.82, 2.45, 2.22], target: [0, 1.0, 0.1] } },
      { id: 'compare', label: '추 비교하기', hint: '두 추는 같은 빠르기로 돌아요. 빨간 눈금과 몸통을 견주면 어느 쪽이 떨리는지 보여요.', view: { pos: [0.3, 1.8, 4.75], target: [0, 0.8, 0] } }
    ],
    setStage,
    controls: [
      { id: 'rpm', label: '도는 빠르기(1분에 도는 횟수)', min: 4000, max: 12000, step: 1000, value: N_AUTO, unit: '번' }
    ],
    presets: [
      { label: '느리게', values: { rpm: 4000 } },
      { label: '6,000번', values: { rpm: 6000 } },
      { label: '6,000번의 두 배', values: { rpm: 12000 } }
    ],
    // controlStage 없음: 도는 빠르기는 4단계 모두에서 같은 식(a = 2π·(n/12000)·t)으로 반영된다
    setControl(id: string, value: number): void {
      if (id !== 'rpm' || !Number.isFinite(value)) return;
      manual = true;
      rpm = Math.min(12000, Math.max(4000, value));
      // 멈춰 있을 때(update 가 안 불림)는 각이 쌓이지 않으니 화살표·수치가 바로 바뀌게 빠르기를 바로 맞춘다
      if (performance.now() - lastUpd > 150) rpmS = rpm;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      rpm = N_AUTO;
      if (performance.now() - lastUpd > 150) rpmS = rpm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = performance.now();
      tm += dt * speed;
      const r0 = rpmS;
      rpmS += (rpm - rpmS) * (1 - Math.exp(-dt / 0.1));
      if (Math.abs(rpm - rpmS) < 1) rpmS = rpm;
      extra += TAU * (((r0 + rpmS) / 2 - N_AUTO) / 12000) * dt * speed;
      apply();
    },
    view: { pos: [1.5, 2.9, 3.7], target: [0, 0.42, 0.02] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
