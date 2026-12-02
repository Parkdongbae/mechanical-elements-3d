// 061 로봇의 나란한 집게 — 가운데 기어가 위·아래 톱니 막대를 서로 반대로 움직여 두 손가락이 나란히 모인다.
// 설계표 docs/modern100-sheets/061.md · 식은 kit/k061.ts. grip 그룹의 세계 위치 = (0, 1.88 + h, 0), grip 로컬 (0,0,0) = 기어 중심.
// 좌표: 앞 +z, 오른쪽 +x, 위 +y. 자동 장면(T = 14 초)에 더해 조작 칸 「집게」(오므린 정도)·「높이」(팔 높이)가 모든 단계에서 쓰인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, rubber, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k061';

const DEG = Math.PI / 180;

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식). always 보이는 면에 둔다 */
function makeTip(name: string, x: number, y: number, z: number, still = false): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.userData.leaderStill = still;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** +x 방향 곧은 화살표(설계표: 몸통 r 0.015, 원뿔 r 0.042·길이 0.08). center = true 면 원점이 가운데(뒤집어 놓아도 같은 자리) */
function makeArrow(name: string, color: number, center = false): { grp: THREE.Group; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.042, 0.08, 20);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.04, 0, 0);
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(hg, m), `${name}Head`);
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    grp.visible = len > 0.08;
    if (len <= 0.08) return;
    shaft.scale.x = Math.max(0.001, len - 0.08);
    shaft.position.x = center ? -len / 2 : 0;
    head.position.x = (center ? len / 2 : len) - 0.08;
  };
  set(0);
  return { grp, set };
}

/** 기어 앞의 굽은 화살표(−40°~+40° 호 + 원뿔). dir 1 = 시계 방향(머리가 −40°), −1 = 반시계(머리가 +40°) */
function makeCurvedArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const a = 40 * DEG;
  const arc = named(mesh(new THREE.RingGeometry(0.255, 0.285, 32, 1, -a, 2 * a), m), `${name}Arc`);
  grp.add(arc);
  const te = dir === 1 ? -a : a;
  const head = named(mesh(new THREE.ConeGeometry(0.042, 0.08, 20), m), `${name}Head`);
  head.position.set(0.27 * Math.cos(te), 0.27 * Math.sin(te), 0);
  const dx = dir === 1 ? Math.sin(te) : -Math.sin(te);
  const dy = dir === 1 ? -Math.cos(te) : Math.cos(te);
  head.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  grp.add(head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  grp.visible = false;
  return grp;
}

export default function buildD061(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 2.6));

  // ───────────── 재질 ─────────────
  const BLUE = 0x2f7fd8;
  const ORANGE = 0xf08c1e;
  const matBlue = paint(BLUE, { roughness: 0.45, metalness: 0.1 });
  const matOrange = paint(ORANGE, { roughness: 0.45, metalness: 0.1 });
  const matPlate = paint(0xb9c6cf, { roughness: 0.5, metalness: 0.2 });
  const matWall = paint(0x8fa1af, { roughness: 0.5, metalness: 0.2 });
  const matGuide = paint(0x6f8291, { roughness: 0.5, metalness: 0.2 });
  const matColumn = paint(0x4f6678, { roughness: 0.5, metalness: 0.2 });
  const matCover = paint(0x5b7f95, { roughness: 0.5, metalness: 0.1 });
  const matMotor = paint(0x3f4a54, { roughness: 0.45, metalness: 0.3 });
  const matCut = paint(0xf2c79b, { roughness: 0.6, metalness: 0 });
  const matShaft = steel();
  const matRubber = rubber({ color: 0x37414b });
  const matCarton = paint(0xf3dfae, { roughness: 0.7, metalness: 0 });
  const matTape = paint(0xd9b36c, { roughness: 0.6, metalness: 0 });

  // ───────────── 기둥(세계 고정) ─────────────
  g.add(named(mesh(boxGeo(-0.16, 0.16, 0.18, 3.0, -1.05, -0.75), matColumn), 'liftColumn'));

  // ───────────── 집게 묶음(grip) ─────────────
  const grip = named(new THREE.Group(), 'grip');
  grip.position.set(0, 1.88, 0);
  g.add(grip);

  // 몸통: 뒤판·옆벽·윗벽
  grip.add(named(mesh(boxGeo(-1.46, 1.46, -0.93, 0.73, -0.36, -0.28), matPlate), 'backPlate'));
  grip.add(
    named(
      mesh(
        merge([boxGeo(-1.46, -1.38, -0.93, 0.73, -0.28, 0.17), boxGeo(1.38, 1.46, -0.93, 0.73, -0.28, 0.17)]),
        matWall
      ),
      'sideWalls'
    )
  );
  grip.add(named(mesh(boxGeo(-1.38, 1.38, 0.65, 0.73, -0.28, 0.17), matWall), 'topWall'));
  // 1·2단계: 덮개를 뺀 자리의 잘린 면(옆벽·윗벽 앞면에 두께 0.004 살구색)
  const cutFilms = named(
    mesh(
      merge([
        boxGeo(-1.46, -1.38, -0.93, 0.73, 0.17, 0.174),
        boxGeo(1.38, 1.46, -0.93, 0.73, 0.17, 0.174),
        boxGeo(-1.38, 1.38, 0.65, 0.73, 0.17, 0.174)
      ]),
      matCut
    ),
    'cutFilms'
  );
  grip.add(cutFilms);

  // 안내 레일(양 끝이 옆벽에 붙음) + 막대 받침 둘(뒤판에 붙고 막대의 등에 닿음)
  grip.add(named(mesh(boxGeo(-1.38, 1.38, -0.86, -0.74, -0.1, 0.1), matShaft), 'railBar'));
  const rackGuides = named(
    mesh(merge([boxGeo(-0.27, -0.17, 0.57, 0.65, -0.28, 0.1), boxGeo(0.17, 0.27, -0.65, -0.57, -0.28, 0.1)]), matGuide),
    'rackGuides'
  );
  grip.add(rackGuides);

  // 로봇 팔 끝 받침(뒤판 뒤면과 기둥 앞면에 닿음)
  grip.add(
    named(
      mesh(
        merge([
          boxGeo(-0.25, 0.25, 0.28, 0.68, -0.75, -0.36),
          boxGeo(-0.25, -0.16, 0.28, 0.68, -1.05, -0.75),
          boxGeo(0.16, 0.25, 0.28, 0.68, -1.05, -0.75)
        ]),
        matGuide
      ),
      'armCarriage'
    )
  );

  // ───────────── 기어(돌지 않는 gearYaw 안에서 gearSpin 이 돈다) ─────────────
  const gearYaw = named(new THREE.Group(), 'gearYaw');
  grip.add(gearYaw);
  const gearSpin = spurGear(20, 0.04, { width: 0.16, spokes: 0 });
  gearSpin.name = 'gearSpin';
  gearYaw.add(gearSpin);
  // 앞면의 흰 띠(기어와 함께 돈다): 회전이 보이게
  gearSpin.add(named(mesh(boxGeo(0.1, 0.25, -0.016, 0.016, 0.08, 0.084), paint(0xf7f7f7)), 'gearStrip'));
  // 기어 이름표의 끝 자리(gearYaw 는 돌지 않으므로 선 끝이 함께 돌지 않는다)
  const gearTip = makeTip('gearTip', 0.27, 0.19, 0.081, true);
  gearYaw.add(gearTip);

  // 기어 축(뒤판에 붙고 기어 구멍 r 0.056 과 맞닿는다). 1·2단계의 앞 끝은 모터에서 잘린 살구색
  const gearShaft = named(mesh(cylGeo('z', 0.056, -0.28, 0.256, 0, 0, 32), matShaft), 'gearShaft');
  const gearShaftCut = named(mesh(cylGeo('z', 0.056, 0.256, 0.26, 0, 0, 32), matCut), 'gearShaftCut');
  grip.add(gearShaft, gearShaftCut);

  // ───────────── 움직이는 두 묶음 ─────────────
  const rackGeo = extrude(shapeFrom(K.rackOutline()), 0.2);
  const upGeo = rackGeo.clone();
  upGeo.translate(0, 0.4, 0); // 위 막대: 피치선 y 0.40, 이는 −y
  const dnGeo = rackGeo.clone();
  dnGeo.translate(0, 0.4, 0);
  dnGeo.rotateZ(Math.PI); // 아래 막대: 원점 둘레로 180°(좌우·위아래가 함께 뒤집힘, 음수 scale 금지)

  // 왼쪽 묶음: 위 막대(+q)에 왼쪽 손가락
  const leftMover = named(new THREE.Group(), 'leftMover');
  grip.add(leftMover);
  const upperRack = named(mesh(upGeo, matBlue), 'upperRack');
  setMM(upperRack, { kind: 'rack', fn: 'd061', teeth: 7, module: 0.04, pitch: Math.PI * 0.04 });
  leftMover.add(upperRack);
  leftMover.add(named(mesh(boxGeo(-1.26, -1.06, -0.67, 0.45, -0.1, 0.1), matBlue), 'leftArm'));
  leftMover.add(
    named(
      mesh(
        merge([
          boxGeo(-1.34, -0.98, -0.74, -0.67, -0.17, 0.17),
          boxGeo(-1.34, -0.98, -0.93, -0.86, -0.17, 0.17),
          boxGeo(-1.34, -0.98, -0.86, -0.74, 0.1, 0.17),
          boxGeo(-1.34, -0.98, -0.86, -0.74, -0.17, -0.1)
        ]),
        matBlue
      ),
      'leftBlock'
    )
  );
  leftMover.add(
    named(
      mesh(merge([boxGeo(-1.34, -0.78, -1.03, -0.93, -0.12, 0.12), boxGeo(-0.9, -0.78, -1.6, -1.03, -0.12, 0.12)]), matBlue),
      'leftFinger'
    )
  );
  const leftPad = named(mesh(boxGeo(-0.78, -0.74, -1.56, -1.15, -0.14, 0.14), matRubber), 'leftPad');
  leftMover.add(leftPad);
  const fingerLTip = makeTip('fingerLTip', -0.84, -1.28, 0.121);
  const rackUpTip = makeTip('rackUpTip', -0.9, 0.54, 0.101);
  const padLTip = makeTip('padLTip', -0.76, -1.5, 0.141);
  leftMover.add(fingerLTip, rackUpTip, padLTip);

  // 오른쪽 묶음: 아래 막대(−q)에 오른쪽 손가락
  const rightMover = named(new THREE.Group(), 'rightMover');
  grip.add(rightMover);
  const lowerRack = named(mesh(dnGeo, matOrange), 'lowerRack');
  setMM(lowerRack, { kind: 'rack', fn: 'd061', teeth: 7, module: 0.04, pitch: Math.PI * 0.04 });
  rightMover.add(lowerRack);
  rightMover.add(named(mesh(boxGeo(1.06, 1.26, -0.67, -0.57, -0.1, 0.1), matOrange), 'rightArm'));
  rightMover.add(
    named(
      mesh(
        merge([
          boxGeo(0.98, 1.34, -0.74, -0.67, -0.17, 0.17),
          boxGeo(0.98, 1.34, -0.93, -0.86, -0.17, 0.17),
          boxGeo(0.98, 1.34, -0.86, -0.74, 0.1, 0.17),
          boxGeo(0.98, 1.34, -0.86, -0.74, -0.17, -0.1)
        ]),
        matOrange
      ),
      'rightBlock'
    )
  );
  rightMover.add(
    named(
      mesh(merge([boxGeo(0.78, 1.34, -1.03, -0.93, -0.12, 0.12), boxGeo(0.78, 0.9, -1.6, -1.03, -0.12, 0.12)]), matOrange),
      'rightFinger'
    )
  );
  const rightPad = named(mesh(boxGeo(0.74, 0.78, -1.56, -1.15, -0.14, 0.14), matRubber), 'rightPad');
  rightMover.add(rightPad);
  const fingerRTip = makeTip('fingerRTip', 0.84, -1.28, 0.121);
  const rackDnTip = makeTip('rackDnTip', 0.75, -0.48, 0.101);
  rightMover.add(fingerRTip, rackDnTip);

  // ───────────── 상자(세계 (bx, by, 0)) ─────────────
  const carton = named(new THREE.Group(), 'carton');
  carton.add(named(mesh(boxGeo(-0.38, 0.38, 0.18, 0.72, -0.28, 0.28), matCarton), 'cartonBox'));
  carton.add(named(mesh(boxGeo(-0.04, 0.04, 0.18, 0.72, 0.28, 0.284), matTape), 'cartonTape'));
  const cartonTip = makeTip('cartonTip', 0.18, 0.32, 0.281);
  carton.add(cartonTip);
  g.add(carton);

  // ───────────── 화살표 ─────────────
  // 모터가 돌리는 쪽(1단계, 빨강): 두 모양을 미리 만들어 시각에 따라 바꿔 보인다
  const motorCw = makeCurvedArrow('motorTurnCw', 0xd8362f, 1);
  const motorCcw = makeCurvedArrow('motorTurnCcw', 0xd8362f, -1);
  motorCw.position.set(0, 0, 0.12);
  motorCcw.position.set(0, 0, 0.12);
  grip.add(motorCw, motorCcw);
  // 막대가 가는 쪽(1단계, 흰색): 막대 앞면 앞, 가운데 원점이라 뒤집어도 같은 자리
  const rackDirUp = makeArrow('rackDirUp', 0xffffff, true);
  rackDirUp.grp.position.set(-0.84, 0.51, 0.13);
  leftMover.add(rackDirUp.grp);
  const rackDirDn = makeArrow('rackDirDn', 0xffffff, true);
  rackDirDn.grp.position.set(0.84, -0.51, 0.13);
  rightMover.add(rackDirDn.grp);
  // 손가락이 누르는 힘(2단계, 빨강): 끝이 고무판과 상자의 경계. 상자와 함께 세계 좌표이므로 grip 밖에 둔다
  const pressR = makeArrow('pressRight', 0xd8362f);
  const pressL = makeArrow('pressLeft', 0xd8362f);
  pressR.grp.rotation.z = Math.PI; // 오른쪽: 꼬리 bx+0.64 → 끝 bx+0.38 (상자 쪽, −x)
  g.add(pressR.grp, pressL.grp);
  // 마찰이 떠받치는 힘(2단계, 초록 +y)과 상자의 무게(남색 −y). 상자의 세계 높이 yc 를 따른다
  const fricR = makeArrow('frictionRight', 0x2fae5a);
  fricR.grp.rotation.z = Math.PI / 2;
  const fricL = makeArrow('frictionLeft', 0x2fae5a);
  fricL.grp.rotation.z = Math.PI / 2;
  const weight = makeArrow('cartonWeight', 0x2b3a55);
  weight.grp.rotation.z = -Math.PI / 2;
  g.add(fricR.grp, fricL.grp, weight.grp);
  // 손으로 미는 힘(0·2단계, 보라 +x)
  const handPush = makeArrow('handPush', 0x7a4fd0);
  g.add(handPush.grp);

  // ───────────── 앞덮개와 모터(0단계만) ─────────────
  const frontCover = named(mesh(boxGeo(-1.46, 1.46, -0.62, 0.73, 0.17, 0.23), matCover), 'frontCover');
  grip.add(frontCover);
  const gripMotor = named(new THREE.Group(), 'gripMotor');
  gripMotor.add(named(mesh(cylGeo('z', 0.26, 0.23, 0.72, 0, 0, 48), matMotor), 'gripMotorBody'));
  gripMotor.add(named(mesh(cylGeo('z', 0.1, 0.72, 0.724, 0, 0, 24), paint(0x232a31)), 'gripMotorCap'));
  grip.add(gripMotor);
  const motorTip = makeTip('motorTip', -0.16, 0.12, 0.722);
  const bodyTip = makeTip('bodyTip', 1.0, 0.5, 0.231);
  const railTip = makeTip('railTip', 0, -0.8, 0.101);
  grip.add(motorTip, bodyTip, railTip);

  // ───────────── 이름표(단계마다 자기 그룹, 자리는 apply 에서 따라간다) ─────────────
  const stG = [named(new THREE.Group(), 'stage0'), named(new THREE.Group(), 'stage1'), named(new THREE.Group(), 'stage2')];
  g.add(...stG);
  const addLab = (parent: THREE.Object3D, text: string, k: number, target: THREE.Object3D): THREE.Group => {
    const lg = named(new THREE.Group(), `label_${text}`);
    lg.scale.setScalar(k);
    const sp = tag(text, new THREE.Vector3(0, 0, 0));
    lg.add(leaderTo(sp, target));
    parent.add(lg);
    return lg;
  };
  // 0단계
  const lbMotor = addLab(stG[0]!, '집게 모터', 0.85, motorTip);
  const lbBody = addLab(stG[0]!, '집게 몸통', 0.85, bodyTip);
  const lbFingerL0 = addLab(stG[0]!, '왼쪽 손가락', 0.85, fingerLTip);
  const lbFingerR0 = addLab(stG[0]!, '오른쪽 손가락', 0.85, fingerRTip);
  const lbCarton = addLab(stG[0]!, '상자', 0.85, cartonTip);
  lbCarton.position.set(0, 0.3, 0.95);
  const lbHand0 = addLab(stG[0]!, '손으로 미는 힘', 0.75, handPush.grp);
  // 1단계
  const lbRackUp = addLab(stG[1]!, '위 톱니 막대', 0.62, rackUpTip);
  const lbRackDn = addLab(stG[1]!, '아래 톱니 막대', 0.62, rackDnTip);
  const lbGear = addLab(stG[1]!, '가운데 기어', 0.62, gearTip);
  const lbRail = addLab(stG[1]!, '안내 레일', 0.62, railTip);
  const lbFingerL1 = addLab(stG[1]!, '왼쪽 손가락', 0.62, fingerLTip);
  const lbFingerR1 = addLab(stG[1]!, '오른쪽 손가락', 0.62, fingerRTip);
  const lbMotorTurn = addLab(stG[1]!, '모터가 돌리는 쪽', 0.62, motorCw);
  // 2단계
  const lbFingerL2 = addLab(stG[2]!, '왼쪽 손가락', 0.5, fingerLTip);
  const lbFingerR2 = addLab(stG[2]!, '오른쪽 손가락', 0.5, fingerRTip);
  const lbPad = addLab(stG[2]!, '고무판', 0.5, padLTip);
  const lbPress = addLab(stG[2]!, '손가락이 누르는 힘', 0.45, pressR.grp);
  const lbFric = addLab(stG[2]!, '마찰이 떠받치는 힘', 0.45, fricR.grp);
  const lbWeight = addLab(stG[2]!, '상자의 무게', 0.45, weight.grp);
  const lbHand2 = addLab(stG[2]!, '손으로 미는 힘', 0.45, handPush.grp);

  // ───────────── 상태와 자리 맞춤 ─────────────
  let tm = 0;
  let stage = 0;
  const st = K.stateAt(0, { c: 0, q: 0, phi: 0, h: 0, g: 0, bx: 0.14, by: 0 });
  const fp: [number, number, number] = [0, 0, 0];

  // 조작 상태: 학생이 「집게」·「높이」를 만지면 수동. 같은 식(기어 φ = −q/RP, 두 막대 ±q, 팔 높이 h)을 q·h 만 바꿔 쓴다
  const RATE_Q = 0.35; // 만지지 않은 쪽이 처음 값으로 가는 빠르기(q/초)
  const RATE_H = 0.3; // (h/초)
  const mm = K.newMan();
  let manual = false;
  let blendT: number = K.BLEND; // < BLEND 면 조작에서 자동으로 이어 붙이는 중
  const snap = { q: 0, h: 0, bx: 0, by: 0 };
  const cT = { grip: 0, height: 100 };
  let dirSign = 0;
  let dirT = 0;
  let prevQ = 0;
  const cur = { q: 0, h: 0, bx: 0, by: 0 }; // 지금 그리는 값(자동이든 조작이든) — notes 가 읽는다
  let mode = 0; // 0 자동, 1 이어 붙이는 중, 2 조작
  const approach = (v: number, t: number, step: number): number => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);

  const apply = (): void => {
    K.stateAt(tm, st);
    mode = manual ? 2 : blendT < K.BLEND ? 1 : 0;
    let q = st.q;
    let h = st.h;
    let bx = st.bx;
    let by = st.by;
    if (mode === 2) {
      q = mm.q;
      h = mm.h;
      bx = mm.bx;
      by = mm.by;
    } else if (mode === 1) {
      const w = K.sm(blendT / K.BLEND);
      q = snap.q + (st.q - snap.q) * w;
      h = snap.h + (st.h - snap.h) * w;
      bx = snap.bx + (st.bx - snap.bx) * w;
      by = snap.by + (st.by - snap.by) * w;
    }
    cur.q = q;
    cur.h = h;
    cur.bx = bx;
    cur.by = by;
    const Y = 1.88 + h;
    const yc = 0.45 + by;
    grip.position.set(0, Y, 0);
    gearSpin.rotation.z = -q / K.RP;
    leftMover.position.x = q;
    rightMover.position.x = -q;
    carton.position.set(bx, by, 0);
    // 꾹 누르면 고무판이 바깥 면을 두고 얇아진다(안쪽 면 = 상자 면)
    const sq = mode === 2 ? 1 - mm.comp / 0.04 : 1;
    leftPad.scale.x = sq;
    leftPad.position.x = -0.78 * (1 - sq);
    rightPad.scale.x = sq;
    rightPad.position.x = 0.78 * (1 - sq);
    // 화살표 길이(set 이 visible 을 정하므로 먼저 부른다)
    rackDirUp.set(0.26);
    rackDirDn.set(0.26);
    pressR.set(0.26);
    pressL.set(0.26);
    fricR.set(0.16);
    fricL.set(0.16);
    weight.set(0.32);
    handPush.set(0.35);
    // 단계 보이기: 0단계는 덮개·모터, 1·2단계는 기어·축·받침·잘린 면
    const outer = stage === 0;
    frontCover.visible = outer;
    gripMotor.visible = outer;
    gearYaw.visible = !outer;
    gearShaft.visible = !outer;
    gearShaftCut.visible = !outer;
    rackGuides.visible = !outer;
    cutFilms.visible = !outer;
    // 모터가 돌리는 쪽: 모일 때 +40°→−40°, 벌어질 때 −40°→+40°. 조작 중에는 손가락이 움직인 쪽(멈추고 0.5 초까지)
    let closing: boolean;
    let opening: boolean;
    let pressRWin: boolean;
    let pressLWin: boolean;
    let fricVis: boolean;
    let handWin: boolean;
    let ym = yc - 0.13; // 누르는 힘 화살표의 높이
    if (mode === 0) {
      closing = st.c > 1.8 && st.c < 4.0;
      opening = st.c > 9.8 && st.c < 11.4;
      pressRWin = st.c > 3.07 && st.c < 9.4;
      pressLWin = st.c > 4.0 && st.c < 9.4;
      fricVis = by > 0.001;
      handWin = st.c > 12.8 && st.c < 13.7;
    } else if (mode === 2) {
      closing = dirT > 0 && dirSign > 0;
      opening = dirT > 0 && dirSign < 0;
      pressRWin = mm.eng && mm.cr;
      pressLWin = mm.eng && mm.cl;
      fricVis = mm.held && by > 0.001;
      handWin = false;
      const lo = Math.max(0.32 + h, 0.18 + by);
      const hi = Math.min(0.73 + h, 0.72 + by);
      if (hi > lo) ym = (lo + hi) / 2;
    } else {
      closing = false;
      opening = false;
      pressRWin = false;
      pressLWin = false;
      fricVis = false;
      handWin = false;
    }
    motorCw.visible = !outer && closing;
    motorCcw.visible = !outer && opening;
    lbMotorTurn.visible = closing || opening; // 화살표가 있을 때만
    // 막대가 가는 쪽: 모일 때 위는 +x, 아래는 −x. 벌어질 때 반대
    rackDirUp.grp.visible = !outer && (closing || opening);
    rackDirDn.grp.visible = rackDirUp.grp.visible;
    rackDirUp.grp.rotation.z = closing ? 0 : Math.PI;
    rackDirDn.grp.rotation.z = closing ? Math.PI : 0;
    // 누르는 힘(끝이 고무판·상자 경계), 마찰, 무게
    pressR.grp.position.set(bx + 0.64, ym, 0.3);
    pressL.grp.position.set(-bx - 0.64, ym, 0.3);
    pressR.grp.visible = stage === 2 && pressRWin;
    pressL.grp.visible = stage === 2 && pressLWin;
    fricR.grp.position.set(0.31, yc - 0.02, 0.3);
    fricL.grp.position.set(-0.31, yc - 0.02, 0.3);
    weight.grp.position.set(0, yc + 0.1, 0.3);
    fricR.grp.visible = stage === 2 && fricVis;
    fricL.grp.visible = fricR.grp.visible;
    weight.grp.visible = fricR.grp.visible;
    handPush.grp.position.set(bx - 0.74, 0.42, 0);
    handPush.grp.visible = (stage === 0 || stage === 2) && handWin;
    // 이름표 자리(설계표의 세계 좌표 = grip 자리 + 로컬)
    lbMotor.position.set(-0.95, Y + 0.9, 0.3);
    lbBody.position.set(0.95, Y + 0.9, 0.1);
    lbFingerL0.position.set(-1.45 + 0.5 * q, Y - 1.28, 0.2);
    lbFingerR0.position.set(1.5 - 0.5 * q, Y - 1.28, 0.2);
    lbHand0.position.set(bx - 1.05, 0.42, 0.1);
    lbHand0.visible = stage === 0 && handWin;
    lbRackUp.position.set(-0.95 + q, Y + 0.93, 0.15);
    lbRackDn.position.set(0.95 - 0.3 * q, Y - 0.24, 0.2);
    lbGear.position.set(0.98, Y + 0.21, 0.2);
    lbRail.position.set(0, Y - 1.13, 0.2);
    lbFingerL1.position.set(-1.3 + q, Y - 1.22, 0.25);
    lbFingerR1.position.set(1.3 - q, Y - 1.22, 0.25);
    lbMotorTurn.position.set(0.57, Y, 0.14);
    lbFingerL2.position.set(-1.02 + 0.6 * q, Y - 1.18, 0.2);
    lbFingerR2.position.set(1.02 - 0.6 * q, Y - 1.18, 0.2);
    lbPad.position.set(-0.8 + q, Y - 1.66, 0.35);
    lbPress.position.set(0.88, ym, 0.32);
    lbPress.visible = stage === 2 && pressRWin;
    lbFric.position.set(0, yc + 0.21, 0.32);
    lbFric.visible = stage === 2 && fricVis;
    lbWeight.position.set(0, yc - 0.31, 0.32);
    lbWeight.visible = stage === 2 && fricVis;
    lbHand2.position.set(bx - 0.92, 0.42, 0.1);
    lbHand2.visible = stage === 2 && handWin;
  };

  /** 조작 한 걸음(d 초). 만지지 않은 쪽은 처음 값으로 천천히 가고, 놓친 상자는 시간에 따라 떨어진다 */
  const stepManual = (d: number): void => {
    if (d > 0) {
      mm.qr = approach(mm.qr, K.qOfPct(cT.grip), RATE_Q * d);
      mm.hq = approach(mm.hq, K.hOfPct(cT.height), RATE_H * d);
      K.fall(mm, d);
    }
    K.settle(mm);
    if (Math.abs(mm.q - prevQ) > 1e-6) {
      dirSign = mm.q > prevQ ? 1 : -1;
      dirT = 0.5;
    } else dirT = Math.max(0, dirT - d);
    prevQ = mm.q;
  };

  /** 자동 움직임의 지금 자세에서 이어 받는다(들려 있으면 꾹 누른 채) */
  const enterManual = (): void => {
    K.stateAt(tm, st);
    const lifted = st.by > 0.001;
    mm.qr = st.q + (lifted ? K.SQ_MAX : 0);
    mm.q = mm.qr;
    mm.hq = st.h;
    mm.h = st.h;
    mm.bx = st.bx;
    mm.by = st.by;
    mm.vy = 0;
    mm.held = lifted;
    mm.off = st.by - st.h;
    cT.grip = 0;
    cT.height = 100;
    prevQ = mm.q;
    dirT = 0;
    dirSign = 0;
    manual = true;
    blendT = K.BLEND;
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    stG.forEach((s, i) => (s.visible = i === stage));
    apply();
  };

  const views = [
    { pos: [1.1, 1.95, 5.0] as [number, number, number], target: [0, 1.62, -0.1] as [number, number, number] },
    { pos: [0.15, 2.0, 3.95] as [number, number, number], target: [0, 1.8, 0] as [number, number, number] },
    { pos: [0.2, 1.15, 3.3] as [number, number, number], target: [0, 0.86, 0] as [number, number, number] }
  ];

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '손가락 하나가 움직인 거리(가장 많이 움직였을 때 = 100%)', value: `${Math.min(100, Math.round((100 * cur.q) / K.Q_MAX))}%` });
    out.push({ label: '기어가 돈 각', value: `${Math.round((cur.q / K.RP) * (180 / Math.PI))}°` });
    const c = st.c;
    if (mode === 2) {
      const onFloor = mm.by <= 0.001;
      out.push({
        label: '상자',
        value: !onFloor && !mm.held ? '떨어지는 중'
          : mm.held && !onFloor ? '들려 있음'
          : mm.eng && mm.cr && mm.cl ? '양쪽에서 잡힘'
          : mm.eng && (mm.cr || mm.cl) ? '손가락이 밀어 옮기는 중'
          : Math.abs(mm.bx) < 0.005 ? '가운데에 있음'
          : mm.bx > 0 ? '오른쪽에 치우쳐 있음'
          : '왼쪽에 치우쳐 있음'
      });
      out.push({ label: '팔의 높이(가장 높을 때 = 100%)', value: `${Math.round((100 * cur.h) / K.H_MAX)}%` });
      if (mm.eng && mm.cr && mm.cl) {
        out.push({ label: '누르는 정도(고무판이 눌린 정도)', value: `${Math.round(100 * mm.u)}%` });
        out.push({
          label: '마찰이 낼 수 있는 힘(상자의 무게 = 100%)',
          value: `${Math.round((100 * mm.u) / K.U_HOLD)}%${mm.u >= K.U_HOLD - 1e-9 ? ' — 무게 이상이라 들 수 있어요' : ' — 무게보다 작아 상자가 미끄러져요'}`
        });
      }
      if (mm.hBlock) out.push({ label: '막힘', value: '손가락이 상자 윗면에 걸려 더 내려가지 않아요. 집게를 먼저 벌리세요.' });
      if (mm.qBlock) out.push({ label: '막힘', value: '손가락 끝이 상자 옆면에 걸려 더 오므려지지 않아요. 먼저 팔을 내려 상자 옆에 놓으세요.' });
      if (mm.eng && mm.cr && mm.cl && !mm.held && onFloor && mm.u < K.U_HOLD - 1e-9 && mm.h > 0.001)
        out.push({ label: '들기', value: '누르는 힘이 모자라 마찰이 무게보다 작아요. 팔을 올려도 상자가 따라오지 않고 바닥에 남아요.' });
    } else {
      out.push({
        label: '상자',
        value:
          c < 3.07 ? '오른쪽에 치우쳐 있음'
          : c < 4 ? '가운데로 밀리는 중'
          : c < 4.6 ? '양쪽에서 잡힘'
          : c < 9 ? '들려 있음'
          : c < 9.8 ? '바닥에 놓임'
          : c < 12.8 ? '가운데에 있음'
          : c < 13.7 ? '손으로 옮기는 중'
          : '오른쪽에 치우쳐 있음'
      });
    }
    if (stage === 2) out.push({ label: '떠받치는 힘', value: cur.by > 0.001 && (mode !== 2 || mm.held) ? '양쪽의 마찰' : cur.by > 0.001 ? '받쳐 주는 것이 없음(떨어지는 중)' : '바닥이 떠받침' });
    out.push({
      label: '원리',
      value:
        stage === 0 ? '두 손가락은 늘 가운데에서 같은 거리만큼 떨어져 있어요. 먼저 닿은 손가락이 상자를 밀고, 다른 손가락도 닿으면 가운데에서 잡혀요.'
        : stage === 1 ? '기어가 시계 방향으로 돌면 위 막대는 오른쪽, 아래 막대는 왼쪽으로 가요. 위 막대에는 왼쪽 손가락, 아래 막대에는 오른쪽 손가락이 달려서 서로 모여요.'
        : '손가락은 상자를 옆에서 눌러요. 들린 상자가 미끄러지지 않게 위로 떠받치는 것은 양쪽의 마찰이에요. 세게 누르면 마찰이 커질 수 있지만, 너무 세면 물건이 망가질 수 있어요.'
    });
    out.push({
      label: '메모',
      value: '모터가 기어를 돌리는 집게예요. 공기로 막대를 밀고, 기어는 두 막대가 같은 거리를 가게 맞추는 제품도 있어요.'
    });
    out.push({
      label: '메모',
      value: '기어와 막대를 크게 그리고 나사·구슬·전선은 뺐어요. 로봇 팔의 움직임을 위아래로 줄였어요. 되풀이하려고 손으로 상자를 조금 옮겨요.'
    });
    if (stage === 1) out.push({ label: '메모', value: '하얀 화살표는 막대가 가는 쪽이에요. 앞덮개와 앞쪽의 모터를 뺐어요.' });
    if (stage === 2)
      out.push({
        label: '메모',
        value: '들려 있는 동안 초록 화살표 둘을 더한 길이는 무게 화살표와 같아요. 빨간 화살표의 길이는 힘의 크기가 아니에요. 들고 내릴 때의 작은 힘 변화는 뺐어요.'
      });
    return out;
  };

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '상자가 조금 오른쪽에 놓여 있어요. 두 손가락 가운데 어느 쪽이 먼저 닿는지 보세요.', view: views[0]! },
      { id: 'gear', label: '기어와 톱니 막대', hint: '위 막대와 아래 막대가 가는 쪽을 비교하세요. 막대에 달린 손가락도 함께 움직여요.', view: views[1]! },
      { id: 'grip', label: '누르는 힘과 마찰', hint: '빨간 화살표는 누르는 힘, 초록 화살표는 마찰이에요. 상자가 들렸을 때 둘을 비교하세요.', view: views[2]! }
    ],
    setStage,
    notes,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 1) return null;
      fp[0] = 0;
      fp[1] = cur.h;
      fp[2] = 0;
      return fp;
    },
    controls: [
      { id: 'grip', label: '집게 오므린 정도', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'height', label: '높이 올린 정도', min: 0, max: 100, step: 1, value: 100, unit: '%' }
    ],
    presets: [
      { label: '벌리기', values: { grip: 0 } },
      { label: '잡기', values: { height: 0, grip: 100 } },
      { label: '들기', values: { height: 100 } },
      { label: '내려놓기', values: { height: 0, grip: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'grip' && id !== 'height') return;
      if (!manual) enterManual();
      const val = Math.max(0, Math.min(100, v));
      if (id === 'grip') {
        cT.grip = val;
        mm.qr = K.qOfPct(val);
      } else {
        cT.height = val;
        mm.hq = K.hOfPct(val);
      }
      stepManual(0);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      snap.q = mm.q;
      snap.h = mm.h;
      snap.bx = mm.bx;
      snap.by = mm.by;
      manual = false;
      blendT = 0;
      apply();
    },
    isManual: () => manual,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      tm += d;
      if (manual) stepManual(d);
      else if (blendT < K.BLEND) blendT += d;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
