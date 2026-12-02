// 079 자동문 — 두 바퀴에 건 이 달린 띠의 위 가닥에 오른쪽 문, 아래 가닥에 왼쪽 문을 묶어 모터 하나로 함께 열고 닫는다.
// 설계표 docs/modern100-sheets/079.md. 식·길의 점은 kit/k079.ts. 닫히던 문이 사람을 알아채면 멈춘 뒤 다시 열린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k079';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip, d051 addTip 과 같은 방법) */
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

export default function buildD079(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.0));

  // ───────────── 재질 ─────────────
  const matPost = paint(0x6f8291);
  const matBack = paint(0x9fb0bb);
  const matPanel = paint(0xb7c8d2);
  const matRail = paint(0x8c9aa5, { metalness: 0.5, roughness: 0.4 });
  const matCover = paint(0x4f6f86);
  const matSensor = paint(0x2b3440);
  const matLens = paint(0x11161c, { grain: false });
  const matGuide = paint(0xf2b619);
  const matFloor = paint(0xd8dee2, { grain: false });
  const matWheel = paint(0x3f4a54);
  const matWhite = paint(0xf5f8fa, { grain: false });
  const matBelt = paint(0x2d343b);
  const matTooth = paint(0x59636e);
  const matGearBox = paint(0x536a7a);
  const matMotor = paint(0x3f4a54);
  const matPerson = paint(0x7a8f5a);
  const matZoneOk = paint(0x66b58a, { grain: false });
  const matZoneHot = paint(0xf08c1e, { grain: false });

  /** 단계마다 보이는 것 목록 */
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };

  // ───────────── 바닥과 문틀(고정) ─────────────
  g.add(named(mesh(boxGeo(-2.1, 2.1, 0.18, 0.2, -1.9, 1.9), matFloor), 'floorPlate'));
  for (const sx of [1, -1] as const) {
    const px0 = sx > 0 ? 1.95 : -2.05;
    const px1 = sx > 0 ? 2.05 : -1.95;
    g.add(named(mesh(boxGeo(px0, px1, 0.2, 2.98, -0.34, 0.1), matPost), `sidePost${sx > 0 ? 'R' : 'L'}`));
  }
  g.add(named(mesh(boxGeo(-1.95, 1.95, 2.1, 2.98, -0.34, -0.3), matBack), 'headerBack'));
  for (const sx of [1, -1] as const) {
    const px0 = sx > 0 ? 0.84 : -1.95;
    const px1 = sx > 0 ? 1.95 : -0.84;
    g.add(named(mesh(boxGeo(px0, px1, 0.2, 2.06, -0.16, -0.1), matPanel), `fixedPanel${sx > 0 ? 'R' : 'L'}`));
    g.add(named(mesh(boxGeo(px0, px1, 2.06, 2.1, -0.3, -0.1), matPanel), `fixedPanelTop${sx > 0 ? 'R' : 'L'}`));
  }
  g.add(named(mesh(boxGeo(-1.85, 1.85, 2.24, 2.3, -0.3, -0.02), matRail), 'topRail'));
  g.add(named(mesh(boxGeo(-1.85, 1.85, 2.3, 2.33, -0.03, -0.02), matRail), 'railLip'));

  // 앞 덮개(0단계만). 윗판은 모터가 나올 구멍(x −1.80~−1.60, z −0.32~−0.12)을 남긴다
  const coverTop = merge([
    boxGeo(-1.95, 1.95, 2.98, 3.0, -0.12, 0.1),
    boxGeo(-1.95, 1.95, 2.98, 3.0, -0.34, -0.32),
    boxGeo(-1.95, -1.8, 2.98, 3.0, -0.32, -0.12),
    boxGeo(-1.6, 1.95, 2.98, 3.0, -0.32, -0.12)
  ]);
  const cover = named(new THREE.Group(), 'headerCover');
  cover.add(named(mesh(merge([boxGeo(-1.95, 1.95, 2.12, 2.98, 0.07, 0.1), coverTop]), matCover), 'headerCoverBody'));
  g.add(reg(cover, [0]));

  // 센서(앞: 0단계만, 뒤: 늘 보임)
  const sensorF = named(new THREE.Group(), 'sensorFront');
  sensorF.add(named(mesh(boxGeo(-0.16, 0.16, 2.46, 2.6, 0.1, 0.18), matSensor), 'sensorFrontBody'));
  sensorF.add(named(mesh(boxGeo(-0.07, 0.07, 2.5, 2.56, 0.18, 0.184), matLens), 'sensorFrontLens'));
  g.add(reg(sensorF, [0]));
  g.add(named(mesh(boxGeo(-0.16, 0.16, 2.46, 2.6, -0.42, -0.34), matSensor), 'sensorBack'));

  // 아래 안내 부품(노랑): 밑판 + 날개. 문의 홈(z 0.005~0.020·0.040~0.055) 앞뒤 면에 닿는다
  for (const sx of [1, -1] as const) {
    const gd = named(new THREE.Group(), `floorGuide${sx > 0 ? 'R' : 'L'}`);
    gd.add(named(mesh(boxGeo(Math.min(0.68 * sx, 0.8 * sx), Math.max(0.68 * sx, 0.8 * sx), 0.2, 0.215, -0.02, 0.14), matGuide), `guideBase${sx > 0 ? 'R' : 'L'}`));
    gd.add(named(mesh(boxGeo(Math.min(0.715 * sx, 0.765 * sx), Math.max(0.715 * sx, 0.765 * sx), 0.215, 0.28, 0.02, 0.04), matGuide), `guideWing${sx > 0 ? 'R' : 'L'}`));
    g.add(gd);
    if (sx > 0) addTip('tipGuide', gd, 0.76, 0.217, 0.12);
  }

  // ───────────── 문(왼쪽/오른쪽: x 부호만 바꿔 좌표로 만든다, 음수 scale 없음) ─────────────
  const matDoorPanel = paint(0xdcecf3);
  const matFrameR = paint(0xf08c1e);
  const matFrameL = paint(0x2f7fd8);
  const matClampR = paint(0xb85f0d);
  const matClampL = paint(0x1a559d);

  const mkDoor = (sx: 1 | -1, matFrame: THREE.Material, matClamp: THREE.Material, armTop: number): { grp: THREE.Group; spins: THREE.Group[] } => {
    const nm = `door${sx > 0 ? 'R' : 'L'}`;
    const grp = named(new THREE.Group(), nm);
    const bx = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, part: string): void => {
      grp.add(named(mesh(boxGeo(Math.min(a * sx, b * sx), Math.max(a * sx, b * sx), y0, y1, z0, z1), mat), `${nm}${part}`));
    };
    bx(0.06, 0.72, 0.38, 2.08, 0.02, 0.04, matDoorPanel, 'Panel');
    bx(0, 0.06, 0.3, 2.16, 0.005, 0.055, matFrame, 'FrameVL'); // 세로 틀
    bx(0.72, 0.78, 0.3, 2.16, 0.005, 0.055, matFrame, 'FrameVR');
    bx(0.06, 0.72, 2.08, 2.16, 0.005, 0.055, matFrame, 'FrameTop');
    bx(0, 0.78, 0.3, 0.38, 0.005, 0.055, matFrame, 'FrameBot');
    bx(0, 0.78, 0.22, 0.3, 0.005, 0.02, matFrame, 'GrooveBack'); // 아래 안내 홈(뒤 판)
    bx(0, 0.78, 0.22, 0.3, 0.04, 0.055, matFrame, 'GrooveFront'); // 홈(앞 판)
    bx(0.12, 0.18, 2.16, 2.4, 0.02, 0.04, matFrame, 'HangerA');
    bx(0.6, 0.66, 2.16, 2.4, 0.02, 0.04, matFrame, 'HangerB');
    const spins: THREE.Group[] = [];
    for (const cx of [0.15, 0.63]) {
      const spin = named(new THREE.Group(), `${nm}Roller${cx}`);
      spin.position.set(cx * sx, 2.37, 0);
      const wg = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 24);
      wg.rotateX(Math.PI / 2);
      wg.translate(0, 0, -0.07);
      spin.add(named(mesh(wg, matWheel), `${nm}Roller${cx}Body`));
      const dg = new THREE.CylinderGeometry(0.012, 0.012, 0.002, 12); // 흰 점(돌아 보이게)
      dg.rotateX(Math.PI / 2);
      dg.translate(0.045, 0, -0.039);
      spin.add(named(mesh(dg, matWhite), `${nm}Roller${cx}Dot`));
      grp.add(spin);
      spins.push(spin);
      grp.add(named(mesh(cylGeo('z', 0.012, -0.1, 0.04, cx * sx, 2.37), matRail), `${nm}Roller${cx}Axle`));
    }
    bx(0.42, 0.48, 2.16, armTop, 0.02, 0.04, matFrame, 'ClampArm');
    // 클램프 두 판: 띠의 등과 이끝에 닿는다(오른쪽 위 가닥 2.8613/2.7953, 왼쪽 아래 가닥 2.5587/2.6147)
    const cy = sx > 0 ? [2.8613, 2.8813, 2.7953, 2.8253] : [2.5587, 2.5787, 2.6147, 2.6447];
    bx(0.38, 0.52, cy[0]!, cy[1]!, -0.11, 0.04, matClamp, 'ClampOut');
    bx(0.38, 0.52, cy[2]!, cy[3]!, -0.11, 0.04, matClamp, 'ClampIn');
    if (sx > 0) {
      addTip('tipDoorR', grp, 0.75, 1.65, 0.057);
      addTip('tipClampR', grp, 0.45, 2.81, 0.042);
      addTip('tipRoller', grp, 0.195, 2.37, -0.038);
    } else {
      addTip('tipDoorL', grp, -0.6, 2.12, 0.057);
      addTip('tipClampL', grp, -0.45, 2.57, 0.042);
    }
    return { grp, spins };
  };

  const doorR = mkDoor(1, matFrameR, matClampR, 2.8813);
  const doorL = mkDoor(-1, matFrameL, matClampL, 2.6487);
  g.add(doorR.grp, doorL.grp);

  // ───────────── 이 달린 띠(움직이지 않는 고리 + 길의 식으로 움직이는 이·표시) ─────────────
  const beltShape = new THREE.Shape();
  beltShape.moveTo(-K.CX, K.CY - (K.RP + 0.014));
  beltShape.lineTo(K.CX, K.CY - (K.RP + 0.014));
  beltShape.absarc(K.CX, K.CY, K.RP + 0.014, -Math.PI / 2, Math.PI / 2, false);
  beltShape.lineTo(-K.CX, K.CY + (K.RP + 0.014));
  beltShape.absarc(-K.CX, K.CY, K.RP + 0.014, Math.PI / 2, Math.PI * 1.5, false);
  beltShape.closePath();
  const beltHole = new THREE.Path();
  beltHole.moveTo(-K.CX, K.CY + (K.RP - 0.006));
  beltHole.lineTo(K.CX, K.CY + (K.RP - 0.006));
  beltHole.absarc(K.CX, K.CY, K.RP - 0.006, Math.PI / 2, -Math.PI / 2, true);
  beltHole.lineTo(-K.CX, K.CY - (K.RP - 0.006));
  beltHole.absarc(-K.CX, K.CY, K.RP - 0.006, -Math.PI / 2, -Math.PI * 1.5, true);
  beltHole.closePath();
  beltShape.holes.push(beltHole);
  const beltGeo = extrude(beltShape, 0.1, 0, 48); // 반원마다 48점
  beltGeo.translate(0, 0, -0.06); // z −0.11~−0.01
  g.add(named(mesh(beltGeo, matBelt), 'beltBody'));
  addTip('tipBelt1', g, 0, 2.856, -0.009);
  addTip('tipBelt2', g, 1.28, 2.856, -0.009);

  // 이 152개: 사다리꼴(뿌리 x ±0.0105·y −0.006, 이끝 x ±0.0070·y −0.022), 로컬 +x 가는 방향, +y 바깥쪽
  const toothShape = shapeFrom([
    [-0.0105, -0.006],
    [0.0105, -0.006],
    [0.007, -0.022],
    [-0.007, -0.022]
  ]);
  const toothGeo = extrude(toothShape, 0.1, 0, 2);
  toothGeo.translate(0, 0, -0.06);
  const teeth = new THREE.InstancedMesh(toothGeo, matTooth, 152);
  teeth.name = 'beltTeeth';
  teeth.frustumCulled = false;
  g.add(teeth);

  // 띠 등의 흰 표시 15개(0.50마다, 이 5·15·…·145의 길이, 마지막 간격 0.60)
  const marks = new THREE.InstancedMesh(boxGeo(-0.016, 0.016, 0.014, 0.018, -0.11, -0.01), matWhite, K.MARK_K.length);
  marks.name = 'beltMarks';
  marks.frustumCulled = false;
  g.add(marks);

  const m4 = new THREE.Matrix4();
  const placeBelt = (im: THREE.InstancedMesh, s0: (i: number) => number, d: number): void => {
    for (let i = 0; i < im.count; i++) {
      const p = K.pathPoint(s0(i) + d);
      m4.makeRotationZ(p.rz);
      m4.setPosition(p.x, p.y, 0);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 띠 바퀴(이골 16개, 두 바퀴 모두 rotation.z = −d/rp) ─────────────
  const mkPulley = (sx: 1 | -1, col: number, nm: string, tips: [string, number, number, number][]): { stat: THREE.Group; spin: THREE.Group } => {
    const stat = named(new THREE.Group(), `${nm}Stat`);
    stat.position.set(K.CX * sx, K.CY, 0);
    const pts: V2[] = [];
    const rD = K.RP - 0.006; // 바깥(이가 닿는 원)
    const rGro = K.RP - 0.025; // 이골 바닥
    const step = Math.PI / 8;
    for (let k = 0; k < K.GROOVES; k++) {
      const a = k * step; // 이골 가운데 각 k·22.5°
      const at = (r: number, w: number, o: number): V2 => {
        const q = Math.sqrt(r * r - w * w);
        return [q * Math.cos(a) - o * w * Math.sin(a), q * Math.sin(a) + o * w * Math.cos(a)];
      };
      pts.push(at(rD, 0.0155, -1), at(rGro, 0.012, -1), at(rGro, 0.012, 1), at(rD, 0.0155, 1));
      for (let j = 1; j <= 3; j++) {
        const b = a + (step * j) / 4;
        pts.push([rD * Math.cos(b), rD * Math.sin(b)]);
      }
    }
    const shape = shapeFrom(pts);
    shape.holes.push(circlePath(0, 0, 0.02)); // 축 구멍
    const diskGeo = extrude(shape, 0.115, 0, 4);
    diskGeo.translate(0, 0, -0.0625); // z −0.12~−0.005
    const spin = named(new THREE.Group(), nm);
    spin.add(named(mesh(diskGeo, paint(col)), `${nm}Disk`));
    const dotG = new THREE.CylinderGeometry(0.014, 0.014, 0.002, 16); // 흰 점(돌아 보이게)
    dotG.rotateX(Math.PI / 2);
    dotG.translate(0.065, 0, -0.004);
    spin.add(named(mesh(dotG, matWhite), `${nm}Dot`));
    stat.add(spin);
    const flange = new THREE.Shape();
    flange.absarc(0, 0, 0.15, 0, Math.PI * 2, false); // 뒤쪽 턱(앞에는 없음)
    flange.holes.push(circlePath(0, 0, 0.02));
    const flGeo = extrude(flange, 0.01, 0, 32);
    flGeo.translate(0, 0, -0.125); // z −0.130~−0.120
    stat.add(named(mesh(flGeo, matRail), `${nm}Flange`));
    stat.add(named(mesh(cylGeo('z', 0.02, -0.3, 0.005, 0, 0), matRail), `${nm}Axle`));
    for (const [tn, tx, ty, tz] of tips) addTip(tn, stat, tx - K.CX * sx, ty - K.CY, tz); // 멈춘 그룹에 둔다(돌지 않음)
    g.add(stat);
    return { stat, spin };
  };

  const pulleyL = mkPulley(-1, 0xd8432f, 'pulleyL', [['tipPulleyL', -1.67, 2.64, -0.003]]);
  const pulleyR = mkPulley(1, 0x8c9ba5, 'pulleyR', [
    ['tipPulleyR', 1.7, 2.8, -0.003],
    ['tipPulleyR2', 1.7, 2.65, -0.003]
  ]);

  // 감속 기어 상자(뒤판에 붙음)와 모터(기어 상자에 붙음)
  g.add(named(mesh(boxGeo(-1.8, -1.6, 2.62, 2.82, -0.3, -0.14), matGearBox), 'gearBox'));
  g.add(named(mesh(cylGeo('y', 0.09, 2.82, 3.16, -1.7, -0.22), matMotor), 'doorMotor'));
  addTip('tipMotor', g, -1.6523, 3.08, -0.1437); // 모터 옆면(시트 값 (−1.65, 3.08, −0.14)을 면 위로 0.004 끌어당김)

  // ───────────── 사람 표시(0단계만, z만 움직인다) ─────────────
  const person = named(new THREE.Group(), 'personMark');
  const bodyProf: V2[] = [
    [0, 0.2],
    [0.2, 0.2],
    [0.2, 1.17],
    [0.19, 1.205],
    [0.16, 1.235],
    [0.1, 1.248],
    [0, 1.25]
  ];
  person.add(named(mesh(lathe(bodyProf, 32), matPerson), 'personBody'));
  const headG = new THREE.SphereGeometry(0.14, 24, 16);
  headG.translate(0, 1.4, 0);
  person.add(named(mesh(headG, matPerson), 'personHead'));
  g.add(reg(person, [0]));

  // ───────────── 알아채는 구역(바닥의 얇은 판 둘, 0단계만) ─────────────
  const mkZone = (sx: 1 | -1, nm: string): THREE.Mesh => {
    const m = named(mesh(boxGeo(-0.75, 0.75, 0.2, 0.204, Math.min(0.18 * sx, 1.0 * sx), Math.max(0.18 * sx, 1.0 * sx)), matZoneOk), nm);
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    g.add(m);
    return reg(m, [0]);
  };
  const zoneFront = mkZone(1, 'senseZoneFront');
  const zoneBack = mkZone(-1, 'senseZoneBack');
  addTip('tipZone', g, -0.7, 0.206, 0.75);

  // ───────────── 방향 화살표(가로, 두 모양을 미리 만들어 바꿔 보인다) ─────────────
  const mkArrow = (nm: string, len: number): { out: THREE.Group; inn: THREE.Group } => {
    const make = (flip: boolean): THREE.Group => {
      const grp = named(new THREE.Group(), `${nm}${flip ? 'In' : 'Out'}`);
      const m = glow(0x2fae5a, 0.9);
      m.depthTest = false;
      m.depthWrite = false;
      const sg = new THREE.CylinderGeometry(0.018, 0.018, len - 0.08, 12); // 몸통(머리와 0.01 겹침)
      sg.rotateZ(-Math.PI / 2);
      sg.translate(-0.04, 0, 0);
      const shaft = mesh(sg, m);
      const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
      hg.rotateZ(-Math.PI / 2);
      hg.translate(len / 2 - 0.045, 0, 0);
      const head = mesh(hg, m);
      shaft.castShadow = head.castShadow = false;
      shaft.renderOrder = head.renderOrder = 8;
      grp.add(shaft, head);
      if (flip) grp.rotation.z = Math.PI;
      grp.traverse((o) => {
        o.layers.set(1);
        o.userData.noAO = true;
      });
      grp.visible = false;
      setMM(grp, { kind: 'arrow' });
      return grp;
    };
    const out = make(false);
    const inn = make(true);
    g.add(out, inn);
    return { out, inn };
  };
  const arrDoorR = mkArrow('arrDoorR', 0.32);
  const arrDoorL = mkArrow('arrDoorL', 0.32);
  const arrTop = mkArrow('arrStrandTop', 0.22);
  const arrBot = mkArrow('arrStrandBot', 0.22);

  // ───────────── 이름표(움직이는 문의 이름표는 문 그룹을 따라간다) ─────────────
  addTip('tipSensor', sensorF, 0.1, 2.58, 0.185);
  addTip('tipRail', g, 1.75, 2.28, -0.018);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface TagDef {
    stage: number;
    text: string;
    parent: THREE.Object3D;
    pos: [number, number, number];
    dx?: (d: number) => number; // 부모 그룹 이동 외의 추가 이동
    target: THREE.Object3D | null;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '센서', parent: g, pos: [0.05, 3.1, 0.4], target: sensorF.getObjectByName('tipSensor') ?? null },
    { stage: 0, text: '왼쪽 문', parent: doorL.grp, pos: [-0.85, 2.02, 0.4], dx: (d) => 0.55 * d, target: doorL.grp.getObjectByName('tipDoorL') ?? null },
    { stage: 0, text: '오른쪽 문', parent: doorR.grp, pos: [1.15, 1.75, 0.4], dx: (d) => -0.65 * d, target: doorR.grp.getObjectByName('tipDoorR') ?? null },
    { stage: 0, text: '아래 안내 부품', parent: g, pos: [1.5, 0.5, 0.5], target: g.getObjectByName('tipGuide') ?? null },
    { stage: 0, text: '알아채는 구역', parent: g, pos: [-1.35, 0.26, 0.9], target: g.getObjectByName('tipZone') ?? null },
    { stage: 1, text: '모터', parent: g, pos: [-1.3, 3.12, 0.1], target: g.getObjectByName('tipMotor') ?? null },
    { stage: 1, text: '모터 쪽 띠 바퀴', parent: g, pos: [-1.45, 2.4, 0.35], target: pulleyL.stat.getObjectByName('tipPulleyL') ?? null },
    { stage: 1, text: '반대쪽 띠 바퀴', parent: g, pos: [1.55, 3.08, 0.1], target: pulleyR.stat.getObjectByName('tipPulleyR') ?? null },
    { stage: 1, text: '이 달린 띠', parent: g, pos: [0, 3.06, 0.1], target: g.getObjectByName('tipBelt1') ?? null },
    { stage: 1, text: '위 레일', parent: g, pos: [1.55, 2.05, 0.3], target: g.getObjectByName('tipRail') ?? null },
    { stage: 1, text: '왼쪽 문의 클램프', parent: doorL.grp, pos: [-0.45, 1.9, 0.3], dx: (d) => 0.2 * d, target: doorL.grp.getObjectByName('tipClampL') ?? null },
    { stage: 1, text: '오른쪽 문의 클램프', parent: doorR.grp, pos: [0.5, 1.68, 0.3], dx: (d) => -0.4 * d, target: doorR.grp.getObjectByName('tipClampR') ?? null },
    { stage: 1, text: '굴림 바퀴', parent: doorR.grp, pos: [0.3, 1.4, 0.3], target: doorR.grp.getObjectByName('tipRoller') ?? null },
    { stage: 2, text: '반대쪽 띠 바퀴', parent: g, pos: [1.62, 2.38, 0.1], target: pulleyR.stat.getObjectByName('tipPulleyR2') ?? null },
    { stage: 2, text: '이 달린 띠', parent: g, pos: [1.02, 3.0, 0.1], target: g.getObjectByName('tipBelt2') ?? null },
    { stage: 2, text: '위 가닥', parent: g, pos: [0.72, 2.93, 0.1], target: null },
    { stage: 2, text: '아래 가닥', parent: g, pos: [0.72, 2.5, 0.1], target: null }
  ];
  const TAG_SCALE = [0.75, 0.6, 0.34];
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target ?? noLeader));
    w.scale.set(TAG_SCALE[td.stage]!, TAG_SCALE[td.stage]!, 1);
    td.parent.add(w);
    wraps.push(w);
  }

  // ── 이름표 ──

  // ───────────── 상태(시각만의 닫힌 식, 어느 시각으로 건너뛰어도 같은 그림) ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { c: 0, d: 0, z: 1.5, seen: false, txt: '' };

  // ───────────── 조작(학생): 사람의 자리 z 와 「사이」. 자동 장면과 같은 문 식(d, 띠·바퀴·굴림 바퀴)을 쓰고, 문은 센서 규칙으로 시간에 따라 움직인다 ─────────────
  // 센서: |z| < 1.0 이면 알아챔(알아채는 동안 문은 열림). 알아채지 못한 채 0.8초 지나면 닫힘. 닫히다 알아채면 멈추고(감속) 다시 열림.
  // 사람은 걸어서 움직이고(최대 1.2/초), 문이 덜 열렸으면 문 앞(z 0.30 / −0.24)에서 기다린다. 문 사이에 사람이 있으면 문이 0.28 아래로 닫히지 않는다.
  const WALK = 1.2;
  const ACC_P = 3.0;
  const V_OPEN = 0.75;
  const V_CLOSE = 0.5;
  const ACC_D = 1.5;
  const HOLD = 0.8;
  const Z_FRONT = 0.3;
  const Z_BACK = -0.24;
  const Z_IN_F = 0.29;
  const Z_IN_B = -0.23;
  const D_ENTER = 0.3;
  const D_MIN = 0.28;
  const Z_DOORWAY = 0.02;
  const Z_START = 1.5;
  let manual = false;
  let ret = false; // 자동으로 돌아가는 중(사람은 출발 자리로, 문은 닫힌 채로 — 그 뒤 시각 0 에서 이어 붙임)
  let zA = Z_START;
  let vP = 0;
  let dA = 0;
  let vD = 0;
  let unseenT = 0;
  let zReq = Z_START;
  let gapReq = 0;
  let enterLatch = false;
  let wasClosing = false;
  let blockedP = false;
  let lastD = 0; // 가장 최근 update 에서 흐른 시간
  const tow = (v: number, vt: number, a: number, h: number): number => (Math.abs(vt - v) <= a * h ? vt : v + Math.sign(vt - v) * a * h);

  const stepOnce = (h: number): void => {
    // 사람
    let zt = zReq;
    if (gapReq >= 0.5) {
      if (Math.abs(zReq) < 1 || enterLatch) zt = Z_DOORWAY;
      else if (Math.abs(zA - zReq) < 0.05 && dA < 0.45) {
        enterLatch = true; // 문이 닫히기 시작했으면(또는 닫혔으면) 들어선다
        zt = Z_DOORWAY;
      }
    } else enterLatch = false;
    const inZ0 = zA < Z_IN_F && zA > Z_IN_B;
    const gate = dA < D_ENTER && !inZ0; // 문이 덜 열려 사람이 들어설 수 없음
    blockedP = false;
    if (gate) {
      if (zA >= Z_IN_F && zt < Z_FRONT) {
        zt = Z_FRONT;
        blockedP = zA - Z_FRONT < 0.15;
      } else if (zA <= Z_IN_B && zt > Z_BACK) {
        zt = Z_BACK;
        blockedP = Z_BACK - zA < 0.15;
      }
    }
    const dz = zt - zA;
    const vt = Math.sign(dz) * Math.min(WALK, Math.sqrt(2 * ACC_P * 0.9 * Math.abs(dz)));
    vP = tow(vP, vt, ACC_P, h);
    const zOld = zA;
    zA += vP * h;
    if (Math.abs(zt - zA) < 1e-4 && Math.abs(vP) < 0.02) {
      zA = zt;
      vP = 0;
    }
    if (gate) {
      if (zOld >= Z_IN_F && zA < Z_FRONT) {
        zA = Z_FRONT;
        vP = Math.max(vP, 0);
      } else if (zOld <= Z_IN_B && zA > Z_BACK) {
        zA = Z_BACK;
        vP = Math.min(vP, 0);
      }
    }
    // 문(센서 규칙)
    const seen = Math.abs(zA) < 1;
    const inZ = zA < Z_IN_F && zA > Z_IN_B;
    unseenT = seen ? 0 : unseenT + h;
    const target = seen || unseenT < HOLD ? 0.7 : 0;
    const dist = target - dA;
    const vtd = Math.abs(dist) > 1e-9 ? Math.sign(dist) * Math.min(dist > 0 ? V_OPEN : V_CLOSE, Math.sqrt(2 * ACC_D * 0.9 * Math.abs(dist))) : 0;
    vD = tow(vD, vtd, ACC_D, h);
    dA += vD * h;
    if (Math.abs(target - dA) < 1e-4 && Math.abs(vD) < 0.02) {
      dA = target;
      vD = 0;
    }
    if (dA > 0.7) {
      dA = 0.7;
      vD = Math.min(vD, 0);
    }
    const dMin = inZ ? D_MIN : 0;
    if (dA < dMin) {
      dA = dMin;
      vD = Math.max(vD, 0);
    }
    if (dA < 0) {
      dA = 0;
      vD = Math.max(vD, 0);
    }
    if (vD < -0.02) wasClosing = true;
    else if (dA >= 0.7 - 1e-6 || dA <= 1e-6) wasClosing = false;
  };
  const stepMan = (dt: number): void => {
    if (!(dt > 0)) return;
    const n = Math.max(1, Math.ceil(dt / 0.01));
    for (let i = 0; i < n; i++) stepOnce(dt / n);
  };
  const nowText = (c: number): string =>
    c < 1.6 ? '닫혀 있음' : c < 3 ? '열리는 중' : c < 7.3 ? '열려 있음' : c < 8.57 ? '닫히는 중' : c < 8.9 ? '사람을 알아채고 멈춤' : c < 10.1 ? '다시 열리는 중' : c < 12.5 ? '열려 있음' : c < 14.6 ? '닫히는 중' : '닫혀 있음';
  const manualText = (): string => {
    if (vD > 0.02) return wasClosing ? '다시 열리는 중' : '열리는 중';
    if (vD < -0.02) return '닫히는 중';
    if (dA >= 0.699) return '열려 있음';
    if (dA <= 0.001) return '닫혀 있음';
    return '사람을 알아채고 멈춤';
  };

  const setSlot = (slot: { out: THREE.Group; inn: THREE.Group }, show: boolean, showOut: boolean, x: number, y: number, z: number): void => {
    slot.out.visible = show && showOut;
    slot.inn.visible = show && !showOut;
    slot.out.position.set(x, y, z);
    slot.inn.position.set(x, y, z);
  };

  const apply = (): void => {
    const auto = !manual && !ret;
    const c = ((tm % 15) + 15) % 15;
    const d = auto ? K.poseD(c) : dA;
    const z = auto ? K.personZ(c) : zA;
    const seen = K.seenOf(z);
    cur.c = c;
    cur.d = d;
    cur.z = z;
    cur.seen = seen;
    cur.txt = auto ? nowText(c) : manualText();
    // 두 문은 반대로, 두 띠 바퀴는 함께 −d/rp, 굴림 바퀴는 문마다 부호가 다르다
    doorR.grp.position.x = d;
    doorL.grp.position.x = -d;
    const wheel = -d / K.RP;
    pulleyL.spin.rotation.z = wheel;
    pulleyR.spin.rotation.z = wheel;
    for (const s of doorR.spins) s.rotation.z = -d / K.ROLL_R;
    for (const s of doorL.spins) s.rotation.z = d / K.ROLL_R;
    placeBelt(teeth, (i) => K.PITCH * i, d);
    placeBelt(marks, (i) => K.PITCH * K.MARK_K[i]!, d);
    person.position.z = z;
    const between = !auto && Math.abs(z) < 0.18; // 문 사이에 선 사람은 앞뒤 구역 모두에 걸친다
    zoneFront.material = seen && (z > 0 || between) ? matZoneHot : matZoneOk;
    zoneBack.material = seen && (z < 0 || between) ? matZoneHot : matZoneOk;
    const opening = auto ? K.inWindows(c, K.ARROW_WINDOWS.open) : vD > 0.02;
    const closing = auto ? K.inWindows(c, K.ARROW_WINDOWS.close) : vD < -0.02;
    const moving = opening || closing;
    if (stage === 1) {
      setSlot(arrDoorR, moving, opening, 0.39 + d, 2.96, 0.08);
      setSlot(arrDoorL, moving, closing, -0.39 - d, 2.48, 0.08);
    } else if (stage === 2) {
      setSlot(arrTop, moving, opening, 0.82, 2.9, 0.03);
      setSlot(arrBot, moving, closing, 0.82, 2.54, 0.03);
    } else {
      setSlot(arrDoorR, false, true, 0.39, 2.96, 0.08);
      setSlot(arrDoorL, false, true, -0.39, 2.48, 0.08);
      setSlot(arrTop, false, true, 0.82, 2.9, 0.03);
      setSlot(arrBot, false, true, 0.82, 2.54, 0.03);
    }
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      w.visible = td.stage === stage;
      if (w.visible) w.position.set(td.pos[0] + (td.dx ? td.dx(d) : 0), td.pos[1], td.pos[2]);
    }
  };
  apply();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    apply();
  };
  setStage(0);

  const 원리 = [
    '센서가 사람을 알아채면 모터가 문을 열어요. 닫히는 동안 다시 알아채면 먼저 멈춘 뒤 반대쪽으로 돌아 문을 열어요.',
    '하나의 띠라도 위와 아래 가닥은 반대로 가요. 각 가닥에 문을 한 짝씩 묶으면 모터 하나로 두 문을 움직일 수 있어요. 무게는 레일 위의 굴림 바퀴가 받쳐요.',
    '띠의 이가 바퀴의 홈에 맞물려서 잘 미끄러지지 않아요. 바퀴가 한 칸 돌면 두 가닥도 한 칸씩 서로 반대로 가요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '문 한 짝이 열린 정도', value: `${Math.round((100 * cur.d) / 0.7)}%` });
    out.push({ label: '지금', value: cur.txt });
    if (manual || ret) {
      const inDoor = cur.z < Z_IN_F && cur.z > Z_IN_B;
      out.push({ label: '사람의 자리', value: inDoor ? '문 사이' : `문의 ${cur.z > 0 ? '앞쪽' : '뒤쪽'} ${Math.abs(cur.z).toFixed(2)} m` });
      if (blockedP) out.push({ label: '사람 멈춤', value: '문이 아직 덜 열려서 문 앞에서 기다려요. 문이 열린 뒤에 들어서요.' });
      out.push({ label: '조작', value: '센서가 알아채는 동안 문은 열려 있고, 사람이 멀어지면 잠깐 기다렸다가 닫혀요. 닫히는 중에 알아채면 멈춘 뒤 다시 열려요.' });
    }
    if (stage === 0) out.push({ label: '센서', value: cur.seen ? '사람을 알아챘음' : '구역에 사람이 없음' });
    if (stage === 1) out.push({ label: '위 가닥이 움직인 거리 : 아래 가닥이 움직인 거리', value: '1 : 1, 방향은 반대' });
    if (stage === 2) out.push({ label: '띠 바퀴가 돈 각', value: `${Math.round(((cur.d / K.RP) * 180) / Math.PI)}°` });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '문에 기대거나 닫히는 문으로 뛰어들지 마세요. 손을 문틈에 넣지 말고 천천히 지나가세요. 센서가 언제나 사람을 알아채는 것은 아니에요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '알아채는 구역의 모양은 단순하게 그렸어요. 정전 때 열리는 문, 전지로 움직이는 문, 손으로 여는 문처럼 제품마다 동작이 달라요.'
          : '앞 덮개와 전선은 뺐어요. 띠의 이와 바퀴를 크게 그렸어요. 초록 화살표는 움직이는 쪽이에요. 힘의 크기가 아니에요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '열리고 닫히기', hint: '사람이 바닥의 구역에 들어오면 문이 열려요. 두 번째에는 닫히던 문이 멈추고 다시 열려요.', view: { pos: [1.15, 2.55, 5.75], target: [0.02, 1.48, 0] } },
      { id: 'belt', label: '띠와 두 문', hint: '주황 문은 위 가닥에, 파란 문은 아래 가닥에 묶였어요. 두 클램프가 가는 쪽을 비교하세요.', view: { pos: [0.25, 2.65, 4.85], target: [0, 2.3, 0] } },
      { id: 'teeth', label: '맞물린 이', hint: '띠의 이가 바퀴의 홈에 들어가요. 위 가닥과 아래 가닥이 반대로 가는 것을 보세요.', view: { pos: [1.28, 2.82, 1.95], target: [1.22, 2.66, 0] } }
    ],
    setStage,
    controls: [
      { id: 'dist', label: '거리 문에서 사람까지(앞쪽 +, 뒤쪽 −)', min: -1.5, max: 1.5, step: 0.05, value: Z_START, unit: 'm' },
      { id: 'gap', label: '사이 문 사이에 서기(0 아니오, 1 예)', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '다가가기', values: { dist: 0.6, gap: 0 } },
      { label: '지나가기', values: { dist: -1.5, gap: 0 } },
      { label: '멀어지기', values: { dist: Z_START, gap: 0 } },
      { label: '닫힐 때 들어서기', values: { dist: Z_START, gap: 1 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'dist' && id !== 'gap') return;
      if (!manual && !ret) {
        // 자동 장면의 지금 자세(문 d·사람 z 와 그 빠르기)에서 이어 받는다
        const c = ((tm % 15) + 15) % 15;
        const e = 1e-3;
        dA = K.poseD(c);
        vD = (K.poseD(c + e) - K.poseD(c - e)) / (2 * e);
        zA = K.personZ(c);
        vP = (K.personZ(c + e) - K.personZ(c - e)) / (2 * e);
        unseenT = K.seenOf(zA) ? 0 : HOLD;
        zReq = Z_START;
        gapReq = 0;
        enterLatch = false;
        wasClosing = vD < -0.02;
      }
      manual = true;
      ret = false;
      if (id === 'dist') {
        zReq = Math.max(-1.5, Math.min(1.5, v));
        enterLatch = false;
      } else gapReq = v;
      // 시간이 멈춰 있을 때(update 의 dt 가 0)만 한 걸음 보여 준다. 흐르는 중에는 시간이 그대로 이어 준다(막대를 끌 때 시간이 빨라지지 않게)
      if (lastD <= 0) stepMan(1 / 30);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ret = true;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      lastD = d;
      tm += d;
      if (ret) {
        // 자동으로 돌아가기: 사람이 출발 자리로 걸어가고 문이 닫히면, 그 자세에서 이어지는 시각 0 으로 간다
        zReq = Z_START;
        gapReq = 0;
        enterLatch = false;
        stepMan(d);
        if (Math.abs(zA - Z_START) < 1e-3 && Math.abs(vP) < 0.02 && dA <= 1e-3 && Math.abs(vD) < 0.02) {
          ret = false;
          zA = Z_START;
          vP = 0;
          dA = 0;
          vD = 0;
          tm = 0;
        }
      } else if (manual) stepMan(d);
      apply();
    },
    view: { pos: [1.15, 2.55, 5.75], target: [0.02, 1.48, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
