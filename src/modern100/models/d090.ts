// 090 자판기의 나선 밀대 — 나선은 제자리에서 한 바퀴 돌고, 과자 상자는 피치 하나씩 나아간다.
// 설계표 docs/modern100-sheets/090.md · 닫힌 식은 kit/k090.ts. 앞은 +x, 화면 앞쪽은 +z.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glass, glow, paint, steel } from '../../models/materials';
import { boxGeo, named } from '../kit/k001b';
import { merge, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k090';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const UPV = v3(0, 1, 0);
const TMPV = v3(0, 0, 0);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 방식) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}

/** 힘 화살표(막대 r .016, 머리 원뿔 r .045·길이 .085). 깊이 검사 끔, 나중에 그린다 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.016, 0.016, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.045, 0.085, 14), m);
  head.castShadow = shaft.castShadow = false;
  head.receiveShadow = shaft.receiveShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}

/** 화살표를 밑변 (x,y,z)·방향 (dx,dy,dz)·길이 len으로 놓는다. 머리와 막대가 맞닿는다 */
function poseArrow(a: Arrow, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number): void {
  a.grp.position.set(x, y, z);
  TMPV.set(dx, dy, dz).normalize();
  a.grp.quaternion.setFromUnitVectors(UPV, TMPV);
  a.shaft.scale.y = Math.max(0.01, len - 0.085);
  a.head.position.y = len - 0.0425;
}

/** 노란 별(상자 앞면 표시, 글자·상표 아님) */
function starGeo(r: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.42;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/** 과자 상자 하나(로컬 중심 기준 x ±.06·높이 ±.46·z −.32~.32, 흰 원판+노란 별) */
function makeSnack(name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  grp.add(named(mesh(boxGeo(-0.06, 0.06, -0.46, 0.46, -0.32, 0.32), paint(0x2f9b72)), `${name}Body`));
  const white = paint(0xeef1f4);
  for (const sx of [1, -1] as const) {
    const disc = mesh(new THREE.CircleGeometry(0.14, 28), white);
    disc.geometry.rotateY((sx * Math.PI) / 2);
    disc.position.x = sx * 0.061;
    disc.castShadow = disc.receiveShadow = false;
    grp.add(named(disc, `${name}Disc${sx > 0 ? 'F' : 'B'}`));
    const star = mesh(starGeo(0.045), paint(0xf2b619));
    star.geometry.rotateY((sx * Math.PI) / 2);
    star.position.x = sx * 0.0635;
    star.castShadow = star.receiveShadow = false;
    grp.add(named(star, `${name}Star${sx > 0 ? 'F' : 'B'}`));
  }
  return grp;
}

export default function buildD090(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.8));

  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };

  // ── 선반·다리·칸막이 ──
  const shelf = reg(named(mesh(boxGeo(-2.2, 0.4, 1.3, 1.36, -0.54, 0.48), paint(0xb9c8d0)), 'shelf'), [0, 1, 2]);
  g.add(shelf);
  addTip('tipShelfA', shelf, -0.35, 1.33, 0.482);
  addTip('tipShelfB', shelf, 0, 1.33, 0.482);
  {
    const legGeo = merge([
      boxGeo(-2.15, -2.05, 0.18, 1.3, -0.5, -0.38),
      boxGeo(-2.15, -2.05, 0.18, 1.3, 0.34, 0.46),
      boxGeo(0.2, 0.3, 0.18, 1.3, -0.5, -0.38),
      boxGeo(0.2, 0.3, 0.18, 1.3, 0.34, 0.46)
    ]);
    g.add(reg(named(mesh(legGeo, paint(0x536d7c)), 'shelfLegs'), [0, 1, 2]));
  }
  const divider = reg(named(mesh(boxGeo(-1.78, 0.4, 1.36, 1.9, -0.52, -0.482), paint(0x8ca8b5)), 'rearDivider'), [0, 1]);
  g.add(divider);
  addTip('tipDivider', divider, 0.35, 1.902, -0.5);

  // ── 모터(고정)와 표시등 ──
  const motor = named(new THREE.Group(), 'motor');
  g.add(motor);
  motor.add(named(mesh(boxGeo(-2.2, -1.95, 1.5, 2.1, -0.3, 0.3), paint(0x34424d)), 'motorBody'));
  motor.add(named(mesh(boxGeo(-2.2, -1.95, 1.36, 1.5, -0.22, 0.22), paint(0x536d7c)), 'motorMount'));
  addTip('tipMotor0', motor, -2.08, 1.95, 0.302);
  addTip('tipMotor2', motor, -2.05, 1.95, 0.302);
  const indG = named(mesh(new THREE.SphereGeometry(0.025, 12, 10), glow(0x2fd864, 1.2)), 'motorLightOn');
  indG.position.set(-2.06, 2.115, 0.26);
  const indR = named(mesh(new THREE.SphereGeometry(0.025, 12, 10), glow(0xe03a2e, 1.2)), 'motorLightOff');
  indR.position.copy(indG.position);
  motor.add(indG, indR);

  // ── 멈춤 스위치(고정 상자+기둥) ──
  const swBox = named(new THREE.Group(), 'stopSwitch');
  g.add(swBox);
  swBox.add(named(mesh(boxGeo(-1.95, -1.87, 1.74, 1.86, 0.34, 0.48), paint(0x2d7d72)), 'stopSwitchBody'));
  swBox.add(named(mesh(boxGeo(-1.95, -1.87, 1.36, 1.74, 0.4, 0.48), paint(0x536d7c)), 'stopSwitchPost'));
  addTip('tipSwitch', swBox, -1.89, 1.76, 0.482);

  // ── 꺼내는 통 ──
  const bin = named(new THREE.Group(), 'bin');
  g.add(bin);
  const binMat = paint(0x6d8795);
  bin.add(named(mesh(boxGeo(0.53, 1.62, 0.326, 0.375813, -0.52, 0.46), binMat), 'binFloor'));
  bin.add(named(mesh(boxGeo(0.6, 1.55, 0.18, 0.326, -0.4, 0.34), binMat), 'binSupport'));
  bin.add(named(mesh(boxGeo(0.48, 0.53, 0.18, 0.7, -0.52, 0.46), binMat), 'binLeft'));
  bin.add(named(mesh(boxGeo(0.48, 1.62, 0.18, 0.88, -0.57, -0.52), binMat), 'binBack'));
  addTip('tipBin', bin, 1.05, 0.35, 0.462);

  // ── 유리문과 기둥 ──
  const glassGrp = named(new THREE.Group(), 'glassDoor');
  g.add(glassGrp);
  const pane = reg(named(mesh(boxGeo(1.66, 1.7, 0.78, 2.7, -0.52, 0.46), glass(0x8fc7ea, 0.18)), 'glassPane'), [0, 1]);
  pane.castShadow = pane.receiveShadow = false;
  glassGrp.add(pane);
  const frameMat = paint(0x536d7c);
  glassGrp.add(reg(named(mesh(boxGeo(1.65, 1.71, 0.73, 0.78, -0.52, 0.46), frameMat), 'glassFrameB'), [0, 1]));
  glassGrp.add(reg(named(mesh(boxGeo(1.65, 1.71, 2.7, 2.75, -0.52, 0.46), frameMat), 'glassFrameT'), [0, 1]));
  glassGrp.add(
    reg(
      named(
        mesh(merge([boxGeo(1.65, 1.71, 0.18, 2.75, -0.57, -0.52), boxGeo(1.65, 1.71, 0.18, 2.75, 0.46, 0.51)]), paint(0x536d7c)),
        'doorPosts'
      ),
      [0, 1]
    )
  );
  addTip('tipGlass', glassGrp, 1.68, 2.73, 0.512);
  glassGrp.add(reg(named(mesh(boxGeo(1.7, 1.73, 1.49, 1.61, 0.2, 0.3), paint(0xf2b619)), 'buttonPad'), [0, 1]));

  // ── 꺼내는 문(경첩 (1.66, .73) 위쪽, 밖으로 열림) ──
  const pickupDoor = reg(named(new THREE.Group(), 'pickupDoor'), [0, 1]);
  pickupDoor.position.set(1.66, 0.73, 0);
  pickupDoor.add(named(mesh(boxGeo(0, 0.03, -0.34, 0, -0.48, 0.42), paint(0x315768)), 'pickupDoorBody'));
  pickupDoor.add(named(mesh(boxGeo(0.03, 0.06, -0.26, -0.2, -0.06, 0.06), paint(0xf2b619)), 'doorHandle'));
  g.add(pickupDoor);

  // ── 채울 상자(종이)와 새 과자 ──
  const refill = named(new THREE.Group(), 'refill');
  g.add(refill);
  refill.add(reg(named(mesh(boxGeo(-1.82, -1.23, 0.18, 0.85, -1.49, -0.71), paint(0x61798a)), 'refillStand'), [0, 1]));
  const paper = paint(0xc49a64);
  const inner = paint(0x5a432c);
  refill.add(reg(named(mesh(boxGeo(-1.8, -1.77, 0.85, 2.0, -1.47, -0.73), paper), 'cartonWallL'), [0, 1]));
  refill.add(reg(named(mesh(boxGeo(-1.28, -1.25, 0.85, 2.0, -1.47, -0.73), paper), 'cartonWallR'), [0, 1]));
  refill.add(reg(named(mesh(boxGeo(-1.77, -1.28, 0.85, 2.0, -1.47, -1.44), paper), 'cartonWallB'), [0, 1]));
  refill.add(reg(named(mesh(boxGeo(-1.77, -1.28, 0.85, 2.0, -0.76, -0.73), paper), 'cartonWallF'), [0, 1]));
  refill.add(reg(named(mesh(boxGeo(-1.77, -1.28, 0.85, 0.88, -1.44, -0.76), inner), 'cartonBottom'), [0, 1]));
  refill.add(reg(named(mesh(boxGeo(-1.77, -1.28, 0.88, 0.9, -1.44, -0.76), inner), 'cartonFill'), [0, 1]));
  // 윗면: 긴 구멍(x −1.595~−1.455·z −1.43~−.77)을 남긴 네 조각
  refill.add(reg(named(mesh(merge([boxGeo(-1.8, -1.77, 2.0, 2.02, -1.47, -0.73), boxGeo(-1.28, -1.25, 2.0, 2.02, -1.47, -0.73)]), paper), 'cartonTopSide'), [0, 1]));
  refill.add(reg(named(mesh(merge([boxGeo(-1.77, -1.595, 2.0, 2.02, -1.47, -0.73), boxGeo(-1.455, -1.28, 2.0, 2.02, -1.47, -0.73)]), paper), 'cartonTopLong'), [0, 1]));
  refill.add(reg(named(mesh(merge([boxGeo(-1.595, -1.455, 2.0, 2.02, -1.47, -1.43), boxGeo(-1.595, -1.455, 2.0, 2.02, -0.77, -0.73)]), paper), 'cartonTopEnd'), [0, 1]));

  // ── 나선(helix 그룹, 축 중심 y 1.802·z 0, 제자리 회전 −2πn) ──
  const psiOf = (x: number): number => ((x - K.C0) * 2 * Math.PI) / K.P;
  const PSI_MIN = psiOf(-1.745);
  const PSI_CUT = psiOf(-1.2);
  const PSI_M1 = psiOf(-0.94);
  const PSI_M2 = psiOf(-0.88);
  const PSI_MAX = psiOf(0.318);
  const helix = named(new THREE.Group(), 'helix');
  helix.position.set(0, K.HELIX_Y, 0);
  g.add(helix);
  const matWire = paint(0x4d5d66, { grain: false });
  const matCutWire = paint(0xe03a2e, { grain: false });
  const helixPts = (a: number, b: number, step: number): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    const n = Math.max(6, Math.ceil(Math.abs(b - a) / step));
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = K.helixLocal(a + ((b - a) * i) / n);
      pts.push(v3(x, y, z));
    }
    return pts;
  };
  const tube = (a: number, b: number, mat: THREE.Material): THREE.Mesh => {
    const curve = new THREE.CatmullRomCurve3(helixPts(a, b, 0.1));
    return mesh(new THREE.TubeGeometry(curve, Math.max(8, Math.round(curve.getLength() / 0.06)), 0.022, 10, false), mat);
  };
  const capMat = paint(0x4d5d66, { grain: false });
  capMat.side = THREE.DoubleSide;
  /** 철사 끝의 평평한 뚜껑(off 만큼 접선 안쪽에 둠) */
  const capAt = (psi: number, off: number, name: string, st: number[]): void => {
    const [x, y, z] = K.helixLocal(psi);
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), capMat);
    c.quaternion.setFromUnitVectors(v3(0, 0, 1), v3(K.P / (2 * Math.PI), -K.HELIX_R * Math.sin(psi), K.HELIX_R * Math.cos(psi)).normalize());
    c.position.set(x + (off * K.P) / (2 * Math.PI), y - off * K.HELIX_R * Math.sin(psi), z + off * K.HELIX_R * Math.cos(psi));
    c.castShadow = c.receiveShadow = false;
    helix.add(reg(named(c, name), st));
  };
  helix.add(reg(named(tube(PSI_MIN, PSI_CUT, matWire), 'wireMainA1'), [0, 1, 2]));
  helix.add(reg(named(tube(PSI_CUT, PSI_M1, matWire), 'wireMainA2'), [0, 1]));
  helix.add(reg(named(tube(PSI_M2, PSI_MAX, matWire), 'wireMainB'), [0, 1]));
  helix.add(reg(named(tube(PSI_M1, PSI_M2, matCutWire), 'turnMark'), [0, 1]));
  capAt(PSI_MIN, -0.0005, 'capStart', [0, 1, 2]);
  capAt(PSI_CUT, -0.0005, 'capCut', [2]);
  capAt(PSI_CUT, 0.0005, 'capCutJ', [0, 1]);
  capAt(PSI_M1, -0.0005, 'capM1a', [0, 1]);
  capAt(PSI_M1, 0.0005, 'capM1b', [0, 1]);
  capAt(PSI_M2, -0.0005, 'capM2a', [0, 1]);
  capAt(PSI_M2, 0.0005, 'capM2b', [0, 1]);
  capAt(PSI_MAX, 0.0005, 'capEnd', [0, 1]);

  // ── 모터 축과 시작 막대(helix의 자식) ──
  {
    const sg = new THREE.CylinderGeometry(0.03, 0.03, 0.205, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(-1.8475, 0, 0);
    helix.add(reg(named(mesh(sg, steel()), 'motorShaft'), [0, 1, 2]));
  }
  {
    const [ax, ay, az] = K.helixLocal(PSI_MIN);
    const dir = v3(0, ay, az);
    const len = dir.length();
    const armGeo = new THREE.CylinderGeometry(0.022, 0.022, len, 10);
    armGeo.translate(0, len / 2, 0);
    const arm = mesh(armGeo, matWire);
    arm.quaternion.setFromUnitVectors(UPV, dir.normalize());
    arm.position.set(ax, 0, 0);
    helix.add(reg(named(arm, 'helixArm'), [0, 1, 2]));
    addTip('tipArm', helix, ax, ay * 0.6, az * 0.6);
  }

  // ── 한 바퀴 원판(r(α)=.18+.05[1−S(|α−90°|/25°)])과 주황 돌기 ──
  {
    const discShape = new THREE.Shape();
    const ND = 120;
    for (let i = 0; i <= ND; i++) {
      const aDeg = (i / ND) * 360;
      const a = (aDeg * Math.PI) / 180;
      const r = K.discR(aDeg);
      if (i === 0) discShape.moveTo(-r * Math.sin(a), r * Math.cos(a));
      else discShape.lineTo(-r * Math.sin(a), r * Math.cos(a));
    }
    discShape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.03, 0, Math.PI * 2, true);
    discShape.holes.push(hole);
    const dg = new THREE.ExtrudeGeometry(discShape, { depth: 0.04, bevelEnabled: false });
    dg.rotateY(Math.PI / 2);
    dg.translate(-1.93, 0, 0);
    helix.add(reg(named(mesh(dg, paint(0x8fa6b0)), 'turnDisc'), [0, 1, 2]));
    const bumpShape = new THREE.Shape();
    const NB = 20;
    for (let i = 0; i <= NB; i++) {
      const aDeg = 70 + (40 * i) / NB;
      const a = (aDeg * Math.PI) / 180;
      const r = K.discR(aDeg);
      if (i === 0) bumpShape.moveTo(-r * Math.sin(a), r * Math.cos(a));
      else bumpShape.lineTo(-r * Math.sin(a), r * Math.cos(a));
    }
    for (let i = NB; i >= 0; i--) {
      const aDeg = 70 + (40 * i) / NB;
      const a = (aDeg * Math.PI) / 180;
      const r = K.discR(aDeg) - 0.012;
      bumpShape.lineTo(-r * Math.sin(a), r * Math.cos(a));
    }
    bumpShape.closePath();
    const bg = new THREE.ExtrudeGeometry(bumpShape, { depth: 0.004, bevelEnabled: false });
    bg.rotateY(Math.PI / 2);
    bg.translate(-1.889, 0, 0);
    helix.add(reg(named(mesh(bg, paint(0xf08c1e)), 'turnBump'), [0, 1, 2]));
  }

  // ── 빨간 단추(helix의 자식이 아니다, z로만 움직인다) ──
  const button = reg(named(new THREE.Group(), 'switchButton'), [0, 1, 2]);
  button.position.set(-1.91, K.HELIX_Y, 0.18);
  {
    const coneG = new THREE.CylinderGeometry(0.004, 0.02, 0.03, 12);
    coneG.rotateX(-Math.PI / 2);
    coneG.translate(0, 0, 0.015);
    button.add(named(mesh(coneG, paint(0xe03a2e)), 'switchButtonTip'));
    const bodyG = new THREE.CylinderGeometry(0.02, 0.02, 0.13, 12);
    bodyG.rotateX(-Math.PI / 2);
    bodyG.translate(0, 0, 0.095);
    button.add(named(mesh(bodyG, paint(0xe03a2e)), 'switchButtonBody'));
  }
  g.add(button);

  // ── 과자 상자들(나선과 함께 돌지 않는다) ──
  const snacks: THREE.Group[] = [];
  for (let j = 0; j < 3; j++) {
    const s = reg(makeSnack(`snack${j}`), [0, 1]);
    s.position.set(-1.525 + j * K.P, K.SNACK_Y, K.SNACK_Z);
    g.add(s);
    snacks.push(s);
  }
  snacks[2]!.add(addTip('tipSnack2', snacks[2]!, 0, 0.3, 0.322));
  const frontSnack = reg(makeSnack('frontSnack'), [0, 1]);
  g.add(frontSnack);
  const newSnack = reg(makeSnack('newSnack'), [0, 1]);
  newSnack.visible = false;
  g.add(newSnack);

  // ── 움직이는 이름표 점(고정 부모, 매 프레임 옮긴다) ──
  const wireTip = addTip('wireTip', g, 0, 0, 0);
  const markTip = addTip('markTip', g, 0, 0, 0);

  // ── 힘 화살표 ──
  const aPush = makeArrow('pushButton', 0x7a4fd0);
  g.add(reg(aPush.grp, [0, 1]));
  const aWire = makeArrow('wirePush', 0xe03a2e);
  g.add(reg(aWire.grp, [1]));
  const aWeight = makeArrow('weightArrow', 0xf08c1e);
  g.add(reg(aWeight.grp, [0]));
  const aTake = makeArrow('takePull', 0x7a4fd0);
  g.add(reg(aTake.grp, [0, 1]));
  const aLift = makeArrow('liftPush', 0x7a4fd0);
  g.add(reg(aLift.grp, [0, 1]));

  // ── 이름표(원판 점은 고정: r .112 < .18이라 도는 원판면에 항상 닿는다) ──
  addTip('tipDisc', g, -1.889, 1.91, 0.03);
  interface TagDef {
    stage: number;
    text: string;
    target: string | null;
    k: number;
    px: number;
    py: number;
    pz: number;
    move?: (c: number, n: number) => readonly [number, number, number];
    show?: (c: number, n: number) => boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '모터', target: 'tipMotor0', k: 0.62, px: -2.02, py: 2.62, pz: 0.2 },
    { stage: 0, text: '나선 철사', target: 'wireTip', k: 0.62, px: -1.35, py: 0.95, pz: 0.5 },
    { stage: 0, text: '과자 상자', target: 'tipSnack2', k: 0.62, px: -0.15, py: 2.72, pz: 0.2 },
    { stage: 0, text: '선반', target: 'tipShelfA', k: 0.62, px: -0.35, py: 0.95, pz: 0.5 },
    { stage: 0, text: '꺼내는 통', target: 'tipBin', k: 0.62, px: 1.05, py: 0.1, pz: 0.5 },
    { stage: 0, text: '유리문', target: 'tipGlass', k: 0.62, px: 1.85, py: 2.95, pz: 0.1 },
    {
      stage: 0, text: '과자의 무게(떨어질 때)', target: null, k: 0.56, px: 0, py: 0, pz: 0,
      move: (c) => {
        const p = K.frontSnackPose(c);
        return [p.x + 0.52, p.y - 0.15, p.z + 0.35] as const;
      },
      show: (c) => c >= 3.46679 && c <= 4.46424
    },
    {
      stage: 0, text: '손으로 드는 힘', target: null, k: 0.56, px: 0, py: 0, pz: 0,
      move: (c) => {
        const p = K.newSnackPose(c);
        return [-1.045, Math.min(3.22, p.y - K.L / 2 + 1.12), p.z] as const;
      },
      show: (c) => c >= 8 && c <= 10.9
    },
    { stage: 0, text: '단추를 누르는 힘', target: null, k: 0.56, px: 1.45, py: 1.5, pz: 0.5, show: (c) => c >= 0.4 && c < 1 },
    { stage: 0, text: '꺼내는 힘', target: null, k: 0.56, px: 1.95, py: 0.22, pz: 0.55, show: (c) => c >= 5.8 && c <= 6.7 },
    { stage: 1, text: '나선 철사', target: 'wireTip', k: 0.48, px: -1.4, py: 1.02, pz: 0.5 },
    { stage: 1, text: '빨간 표시', target: 'markTip', k: 0.48, px: -0.75, py: 1.02, pz: 0.5 },
    { stage: 1, text: '뒤쪽 칸막이', target: 'tipDivider', k: 0.48, px: 0.42, py: 2.1, pz: -0.4 },
    { stage: 1, text: '선반', target: 'tipShelfB', k: 0.48, px: 0, py: 1.02, pz: 0.5 },
    { stage: 1, text: '과자 상자', target: 'tipSnack2', k: 0.48, px: -0.3, py: 2.62, pz: 0.2 },
    {
      stage: 1, text: '철사가 미는 힘', target: null, k: 0.44, px: 0, py: 0, pz: 0,
      move: (_c, n) => [-0.52 + 0.5 * n, 2.42, 0.3] as const,
      show: (c) => c >= 1.2 && c <= 4.2
    },
    { stage: 2, text: '모터', target: 'tipMotor2', k: 0.3, px: -2.12, py: 2.24, pz: 0.1 },
    { stage: 2, text: '한 바퀴 원판', target: 'tipDisc', k: 0.3, px: -1.55, py: 2.24, pz: 0.1 },
    { stage: 2, text: '멈춤 스위치', target: 'tipSwitch', k: 0.3, px: -1.62, py: 1.5, pz: 0.5 },
    { stage: 2, text: '나선 철사', target: 'tipArm', k: 0.3, px: -1.22, py: 2.02, pz: 0.2 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.visible = false;
    g.add(w);
    wraps.push(w);
  }

  // ── 상태와 매 프레임 적용 ──
  let tm = 0;
  let stage = 0;
  const inSt = (st: number[]): boolean => st.includes(stage);
  const apply = (): void => {
    const c = K.cyc(tm);
    const n = K.turnN(tm);
    helix.rotation.x = -2 * Math.PI * n;
    for (let j = 0; j < 3; j++) snacks[j]!.position.x = K.rearSnackX(j, n);
    const fp = K.frontSnackPose(c);
    frontSnack.visible = fp.visible && stage !== 2;
    frontSnack.position.set(fp.x, fp.y, fp.z);
    frontSnack.rotation.z = fp.rotZ;
    frontSnack.scale.setScalar(Math.max(0.001, fp.s));
    const np = K.newSnackPose(c);
    newSnack.visible = np.visible && stage !== 2;
    newSnack.position.set(np.x, np.y, np.z);
    wireTip.position.set(K.wireTipX(n), K.HELIX_Y, 0.442);
    const mp = K.markPoint(n);
    markTip.position.set(mp[0], mp[1], mp[2]);
    button.position.z = K.buttonZ(n);
    const running = c >= 1.2 && c < 4.2;
    indG.visible = running;
    indR.visible = !running;
    pickupDoor.rotation.z = K.doorAngle(tm);
    poseArrow(aPush, 1.95, 1.55, 0.25, -1, 0, 0, 0.22);
    aPush.grp.visible = inSt([0, 1]) && c >= 0.4 && c < 1;
    poseArrow(aWire, -1.1066 + 0.5 * n, 2.189, 0.2, 1, 0, 0, 0.3);
    aWire.grp.visible = inSt([1]) && c >= 1.2 && c <= 4.2;
    poseArrow(aWeight, fp.x, fp.y, 0.2, 0, -1, 0, 0.42);
    aWeight.grp.visible = inSt([0]) && c >= 3.46679 && c <= 4.46424;
    poseArrow(aTake, fp.x + 0.1, 0.436, 0.25, 1, 0, 0, 0.32);
    aTake.grp.visible = inSt([0, 1]) && c >= 5.8 && c <= 6.7;
    poseArrow(aLift, np.x, np.y + K.L / 2, np.z, 0, 1, 0, 0.2);
    aLift.grp.visible = inSt([0, 1]) && c >= 8 && c <= 10.9;
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      w.visible = td.stage === stage && (td.show ? td.show(c, n) : true);
      if (td.move) {
        const p = td.move(c, n);
        w.position.set(p[0], p[1], p[2]);
      } else {
        w.position.set(td.px, td.py, td.pz);
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    apply();
  };

  const 원리 = [
    '나선이 한 바퀴 돌면 과자들이 철사 한 칸만큼 나아가요. 맨 앞 과자의 무게 중심이 선반 끝을 지나면 받쳐 주는 곳 바깥으로 나가요. 그러면 무게 때문에 앞쪽으로 기울어 떨어져요.',
    '철사는 제자리에서 돌지만, 같은 각에서 철사가 지나는 자리는 앞으로 옮겨 가요. 철사가 과자의 뒤쪽을 밀고, 선반과 칸막이는 과자가 함께 돌거나 옆으로 움직이지 않게 잡아 줘요.',
    '한 바퀴가 끝나면 원판의 주황 돌기가 빨간 단추를 눌러요. 신호를 받은 제어 장치가 모터의 전기를 끊어서 나선이 처음 자리에서 멈춰요.'
  ];
  const SAFE1 = '자판기를 흔들거나 기울이지 마세요. 넘어지면 크게 다치거나 목숨을 잃을 수 있어요. 꺼내는 곳에는 손을 깊이 넣거나 몸을 넣지 마세요.';
  const SAFE2 = '물건이 걸리면 기계를 건드리지 말고 자판기에 적힌 안내 번호로 연락하거나 관리하는 사람에게 알려요. 손이나 팔이 끼면 억지로 빼지 말고 주위 어른에게 알리고, 바로 119에 도움을 요청해요.';
  const notes = (): MovementNote[] => {
    const c = K.cyc(tm);
    const n = K.turnN(tm);
    const out: MovementNote[] = [];
    out.push({ label: '나선이 돈 정도', value: `${Math.round(360 * n)}°` });
    out.push({ label: '과자가 앞으로 간 정도(철사 한 칸 = 100%)', value: `${Math.round(100 * n)}%` });
    if (stage === 0) {
      let now = '기다림';
      if (c >= 0.4 && c < 1) now = '단추를 누르는 중';
      else if (c >= 1.2 && c < 3.46679) now = '철사가 과자를 미는 중';
      else if (c >= 3.46679 && c < 4.46424) now = '맨 앞 과자가 떨어지는 중';
      else if (c >= 5.4 && c < 7.2) now = '과자를 꺼내는 중';
      else if (c >= 8 && c <= 10.9) now = '관리자가 빈 칸을 채우는 장면';
      out.push({ label: '지금', value: now });
    } else if (stage === 1) {
      out.push({ label: '철사 한 칸의 간격(피치)', value: '한 바퀴에 나아가는 거리와 같음' });
    } else {
      out.push({ label: '모터', value: c >= 1.2 && c < 4.2 ? '회전 중' : '멈춤' });
      const dist = Math.min(n, 1 - n);
      const sw = dist < 0.002 ? '완전히 눌림' : 360 * dist < 25 ? '눌리거나 되돌아오는 중' : '떨어짐';
      out.push({ label: '멈춤 스위치', value: sw });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '실제보다 천천히 움직이고 단단한 상자로 줄였어요. 실제 봉지는 휘고 눌려요. 이 모형은 한 바퀴에 한 개를 내지만, 반 바퀴 등으로 내는 것도 있어요.' });
    if (stage === 0) {
      out.push({ label: '메모', value: '과자를 꺼낸 다음 상자가 작아지는 것은 사람이 가져간 장면을 줄인 것이에요. 채우기는 기계 문과 열쇠를 생략하고, 허락받은 관리자가 여러 과자를 넣는 일을 하나로 줄였어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '상자는 철사의 앞쪽을 비켜 세웠고 앞쪽 칸막이를 뺐어요. 실제 과자의 크기와 철사가 닿는 곳은 달라요. 보라색 화살표는 손의 힘이에요.' });
    } else {
      out.push({ label: '메모', value: '전선과 스위치 속 용수철을 뺐어요. 이 모형은 원판의 돌기와 스위치를 쓰지만, 다른 센서를 쓰는 기계도 있어요.' });
    }
    out.push({ label: '메모', value: SAFE1 });
    out.push({ label: '메모', value: SAFE2 });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'vend', label: '나오는 차례', hint: '단추를 누른 뒤 과자가 한 칸씩 나아가는 것과 맨 앞 상자가 떨어지는 때를 보세요.', view: { pos: [0.35, 2.75, 5.45], target: [-0.12, 1.62, -0.15] } },
      { id: 'spiral', label: '나선과 과자', hint: '빨간 표시는 앞뒤로 가지 않고 돌아요. 철사 사이의 과자 상자는 돌지 않고 앞으로 가요.', view: { pos: [-0.35, 2.78, 3.25], target: [-0.65, 1.78, -0.1] } },
      { id: 'turn', label: '딱 한 바퀴', hint: '주황 돌기가 빨간 단추를 누르는 때를 보세요. 한 바퀴가 끝나면 모터도 멈춰요.', view: { pos: [-1.1, 2.42, 1.8], target: [-1.83, 1.82, 0.02] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.35, 2.75, 5.45], target: [-0.12, 1.62, -0.15] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
