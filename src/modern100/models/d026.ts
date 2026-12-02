// 026 카메라 셔터 — 첫째 막이 센서를 열고 둘째 막이 뒤따라 닫는다. 짧게 찍을 때는 둘째 막이 일찍 출발해 두 막 사이의 틈이 센서를 훑는다.
// 설계표 docs/modern100-sheets/026.md · 식과 조각 윤곽은 kit/k026.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 16 초, 조작 없음).
// 좌표: 앞(카메라 쪽)이 +z. 막은 모두 위(2.46)에서 아래(0.94)로. 막마다 조각 넷이 나란한 팔 둘에 핀으로 이어진다(두 팔은 길이와 각이 같다).
// 조각은 팔과 함께 돌리지 않고 위치만 옮긴다(position = (cosα·l_j, 윗면 또는 아랫면, z_j)). 모든 크기는 처음에 한 번만 만든다. 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k026';

const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = [0x2f7fd8, 0x4f95e6, 0x2565be, 0x6aaaf0];
const ORANGE = [0xf08c1e, 0xf7a64c, 0xd97812, 0xfbb86e];
const GREEN_SPRING = 0x2fae5a;

// ───────────── 모양 도우미 ─────────────
/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형(부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 구멍이 있거나 없는 윤곽을 압출(가운데 기준)한 뒤 z 가운데를 zc 로 옮긴다 */
function plateGeo(pts: V2[], holes: V2[][], depth: number, zc: number): THREE.BufferGeometry {
  const s = shapeFrom(pts);
  for (const h of holes) s.holes.push(pathFrom(h));
  const g = extrude(s, depth, 0, 8);
  g.translate(0, 0, zc);
  return g;
}

/** 둥근 구멍이 있는 조각(핀이 지나가는 구멍) */
function pieceGeo(second: boolean, j: number): THREE.BufferGeometry {
  const p = K.piece(second, j);
  const s = shapeFrom(p.pts);
  for (const [cx, cy] of p.holes) s.holes.push(circlePath(cx, cy, K.HOLE_R));
  return extrude(s, K.TH, 0, 12);
}

/** 팔: d 0~1.55, 폭 0.06. 축 자리를 r 0.031 로 뚫어(왼쪽 끝이 둥글게 파임) 축에 맞닿게 한다 */
function armGeo(z0: number, z1: number): THREE.BufferGeometry {
  const hw = K.ARM.w / 2;
  const R = 0.031;
  const th0 = Math.asin(hw / R);
  const pts: V2[] = [[R * Math.cos(th0), -hw], [K.ARM.len, -hw], [K.ARM.len, hw]];
  const n = 12;
  for (let k = 0; k <= n; k++) {
    const th = th0 - (2 * th0 * k) / n;
    pts.push([R * Math.cos(th), R * Math.sin(th)]);
  }
  pts.pop(); // 마지막 점은 첫 점과 같다
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 4);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 테두리(전자석 앞면의 구리 고리 한 줄): 바깥 윤곽과 안쪽 윤곽(반시계) 사이 */
function frameGeo(outer: V2[], inner: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const s = shapeFrom(outer);
  s.holes.push(pathFrom([...inner].reverse()));
  const g = extrude(s, z1 - z0, 0, 4);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

// ───────────── 화살표 ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
const CONE_L = 0.1;
function makeArrow(mat: THREE.Material, name: string, rod: number, coneR: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, CONE_L, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(CONE_L / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}
/** 시작점 (x, y, z)에서 xy 평면의 방향각 ang 쪽으로 길이 len(촉은 그대로 0.10) */
function putArrow(a: Arrow, x: number, y: number, z: number, ang: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, ang);
  const sl = Math.max(0.001, len - CONE_L);
  a.shaft.scale.x = sl;
  a.head.position.x = sl;
}

export default function buildD026(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.2));

  // ───────────── 재질 ─────────────
  const mPlate = paint(0x7f9cae);
  const mSensor = paint(0x2f8a52);
  const mSteel = steel();
  const mRubber = paint(0x39434d);
  const mCover = paint(0x425868);
  const mArm = paint(0x4a5966);
  const mBar = paint(0xe9b92e);
  const mGuide = steel();
  const mCopperF = paint(0xc9793a);
  const mCopperR = paint(0xc9793a);
  for (const m of [mCopperF, mCopperR]) {
    m.emissive.set(0xff9a30);
    m.emissiveIntensity = 0;
  }
  const mBlue = BLUE.map((c) => paint(c));
  const mOrange = ORANGE.map((c) => paint(c));

  // ───────────── 고정 부품 ─────────────
  const plate = named(
    mesh(
      plateGeo(
        [[-2.2, 0.18], [2.18, 0.18], [2.18, 3.16], [-2.2, 3.16]],
        [[[K.WIN.x0, K.WIN.y0], [K.WIN.x0, K.WIN.y1], [K.WIN.x1, K.WIN.y1], [K.WIN.x1, K.WIN.y0]]],
        0.06,
        0.03
      ),
      mPlate
    ),
    'basePlate'
  );
  g.add(plate);
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.85, -1.55, 0.18, 0.28, -0.55, 0),
          boxGeo(-1.85, -1.55, 0.18, 0.28, 0.06, 0.55),
          boxGeo(1.45, 1.75, 0.18, 0.28, -0.55, 0),
          boxGeo(1.45, 1.75, 0.18, 0.28, 0.06, 0.55)
        ]),
        mPlate
      ),
      'feet'
    )
  );
  g.add(named(mesh(boxGeo(-0.5, 1.6, 0.95, 2.45, -0.06, 0), mSensor), 'sensor'));

  // 센서의 줄 28 개와 오른쪽의 쌓인 빛 막대 28 개(같은 색)
  // 기본 모양은 (0~1)³ 상자(전시 영역 안). 자리와 크기는 인스턴스 행렬로 정한다: 모서리 = 가운데 − 크기/2
  const unit = boxGeo(0, 1, 0, 1, 0, 1);
  const mkRows = (name: string, cx: number, w: number, zc: number, dz: number): THREE.InstancedMesh => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    mat.toneMapped = false;
    const im = new THREE.InstancedMesh(unit, mat, K.ROWS);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    const M = new THREE.Matrix4();
    const Q0 = new THREE.Quaternion();
    const col = new THREE.Color(K.COLOR_DARK);
    for (let j = 0; j < K.ROWS; j++) {
      M.compose(v3(cx - w / 2, K.rowY(j) - K.ROW_H / 2, zc - dz / 2), Q0, v3(w, K.ROW_H, dz));
      im.setMatrixAt(j, M);
      im.setColorAt(j, col);
    }
    im.instanceMatrix.needsUpdate = true;
    g.add(im);
    return im;
  };
  const sensorRows = mkRows('sensorRows', 0.55, 1.98, 0.004, 0.004);
  const exposureBars = mkRows('exposureBars', 2.02, 0.28, 0.067, 0.006);

  // 축·멈춤 핀·용수철 핀
  const px = K.AXX;
  const pivots = merge([
    cylGeo('z', 0.03, 0.06, 0.35, px, K.AXY.A1, 24),
    cylGeo('z', 0.03, 0.06, 0.35, px, K.AXY.A2, 24),
    cylGeo('z', 0.03, 0.06, 0.215, px, K.AXY.B1, 24),
    cylGeo('z', 0.03, 0.06, 0.215, px, K.AXY.B2, 24)
  ]);
  g.add(named(mesh(pivots, mSteel), 'pivots'));
  g.add(
    named(
      mesh(merge([cylGeo('z', K.STOP.r, 0.06, 0.345, K.STOP.x, K.STOP.yF, 20), cylGeo('z', K.STOP.r, 0.06, 0.21, K.STOP.x, K.STOP.yR, 20)]), mRubber),
      'stops'
    )
  );
  g.add(
    named(
      mesh(
        merge([
          cylGeo('z', 0.02, 0.06, 0.46, K.SPRING.anchorF[0], K.SPRING.anchorF[1], 16),
          cylGeo('z', 0.02, 0.06, 0.46, K.SPRING.anchorR[0], K.SPRING.anchorR[1], 16)
        ]),
        mSteel
      ),
      'springPosts'
    )
  );
  // 막대 안내(뒤판 + 왼쪽 턱 + 앞턱)
  g.add(
    named(
      mesh(merge([boxGeo(-2.2, -2.11, 1.5, 1.72, 0.06, 0.36), boxGeo(-2.2, -2.165, 1.5, 1.72, 0.36, 0.41), boxGeo(-2.2, -2.11, 1.5, 1.72, 0.41, 0.44)]), mGuide),
      'barGuide'
    )
  );

  // 전자석(위 팔을 30° 올린 자리): 쇠 + 앞면의 구리 고리 세 줄
  const makeMagnet = (name: string, ay: number, zTop: number, mat: THREE.MeshPhysicalMaterial): THREE.Group => {
    const mg = named(new THREE.Group(), name);
    mg.position.set(px, ay, 0);
    mg.rotation.z = PI / 6;
    const M = K.MAG;
    const prof = K.magnetProfile();
    mg.add(named(mesh(plateGeo(prof, [], zTop - M.z0, (M.z0 + zTop) / 2), mSteel), name + 'Core'));
    const rings: THREE.BufferGeometry[] = [];
    for (const e of [0.012, 0.038, 0.064]) rings.push(frameGeo(K.insetPoly(prof, e), K.insetPoly(prof, e + 0.014), zTop, zTop + M.rise));
    mg.add(named(mesh(merge(rings), mat), name + 'Coil'));
    g.add(mg);
    return mg;
  };
  makeMagnet('magnetFront', K.AXY.A2, K.MAG.zF1, mCopperF);
  makeMagnet('magnetRear', K.AXY.B1, K.MAG.zR1, mCopperR);

  // ───────────── 두 막과 나란한 팔 ─────────────
  const mkArm = (name: string, ay: number, z0: number, z1: number, zTops: number[], withArmature: boolean): THREE.Group => {
    const a = named(new THREE.Group(), name);
    a.position.set(px, ay, 0);
    a.add(named(mesh(armGeo(z0, z1), mArm), name + 'Body'));
    const pins = K.LJ.map((l, j) => cylGeo('z', K.PIN.r, zTops[j]!, zTops[4]!, l, 0, 16));
    a.add(named(mesh(merge(pins), mSteel), name + 'Pins'));
    if (withArmature) a.add(named(mesh(boxGeo(K.ARMATURE.d0, K.ARMATURE.d1, K.ARMATURE.n0, K.ARMATURE.n1, z0, z1), mSteel), name + 'Armature'));
    g.add(a);
    return a;
  };
  // zTops: j 0~3 의 조각 z 가운데, 마지막은 핀 끝
  const zF = [...K.ZF, K.PIN.zFTop];
  const zR = [...K.ZR, K.PIN.zRTop];
  const frontArmLow = mkArm('frontArmLow', K.AXY.A1, K.ARM.zF0, K.ARM.zF1, zF, false);
  const frontArmHigh = mkArm('frontArmHigh', K.AXY.A2, K.ARM.zF0, K.ARM.zF1, zF, true);
  const rearArmHigh = mkArm('rearArmHigh', K.AXY.B1, K.ARM.zR0, K.ARM.zR1, zR, true);
  const rearArmLow = mkArm('rearArmLow', K.AXY.B2, K.ARM.zR0, K.ARM.zR1, zR, false);
  // 굴림 핀(장전 막대의 턱이 미는 곳)과 용수철이 걸리는 핀: 팔의 자식
  frontArmLow.add(named(mesh(cylGeo('z', K.ROLL.r, K.ARM.zF0, K.ROLL.zFTop, K.ROLL.dF, 0, 20), mSteel), 'frontRoller'));
  rearArmHigh.add(named(mesh(cylGeo('z', K.ROLL.r, K.ARM.zR0, K.ROLL.zRTop, K.ROLL.dR, 0, 20), mSteel), 'rearRoller'));
  frontArmLow.add(named(mesh(cylGeo('z', 0.02, K.ARM.zF0, 0.46, K.SPRING.dF, 0, 16), mSteel), 'frontSpringPin'));
  rearArmHigh.add(named(mesh(cylGeo('z', 0.02, K.ARM.zR0, 0.46, K.SPRING.dR, 0, 16), mSteel), 'rearSpringPin'));

  // 막 조각: 조각마다 한 그룹. 모양은 처음에 한 번만 만든다
  const piecesF: THREE.Group[] = [];
  const piecesR: THREE.Group[] = [];
  for (let j = 0; j < 4; j++) {
    const pf = named(new THREE.Group(), 'frontPiece' + j);
    pf.add(named(mesh(pieceGeo(false, j), mBlue[j]!), 'frontPieceBody' + j));
    g.add(pf);
    piecesF.push(pf);
    const pr = named(new THREE.Group(), 'rearPiece' + j);
    pr.add(named(mesh(pieceGeo(true, j), mOrange[j]!), 'rearPieceBody' + j));
    g.add(pr);
    piecesR.push(pr);
  }

  // ───────────── 용수철과 장전 막대 ─────────────
  const frontSpring = coilSpring('frontSpring', K.SPRING.turnsF, K.SPRING.r, K.SPRING.wire, GREEN_SPRING);
  const rearSpring = coilSpring('rearSpring', K.SPRING.turnsR, K.SPRING.r, K.SPRING.wire, GREEN_SPRING);
  frontSpring.group.position.set(K.SPRING.anchorF[0], K.SPRING.anchorF[1], K.SPRING.z);
  rearSpring.group.position.set(K.SPRING.anchorR[0], K.SPRING.anchorR[1], K.SPRING.z);
  g.add(frontSpring.group, rearSpring.group);
  // 용수철 양 끝의 고리: 핀을 감싸는 고리(축은 z). 공용 용수철의 끝 고리(축에 수직)는 핀이 고리 살을 뚫으므로 바꾼다
  const hookGeo = new THREE.TorusGeometry(0.03, 0.008, 8, 28);
  const mHook = paint(GREEN_SPRING);
  const topHooks: THREE.Mesh[] = [];
  for (const [sp, nm] of [[frontSpring, 'frontSpring'], [rearSpring, 'rearSpring']] as const) {
    const old = sp.group.getObjectByName(nm + 'End') as THREE.Mesh | undefined;
    if (old) {
      sp.group.remove(old);
      old.geometry.dispose();
    }
    const low = named(mesh(hookGeo, mHook), nm + 'End'); // 아래 고정 끝
    const top = named(mesh(hookGeo, mHook), nm + 'Hook'); // 팔의 핀에 거는 끝
    sp.group.add(low, top);
    topHooks.push(top);
  }

  const barG = named(new THREE.Group(), 'cockBarGroup');
  g.add(barG);
  const barPts: V2[] = [
    [-2.16, 0.4], [-2.11, 0.4], [-2.11, 0.745], [-1.42, 0.745], [-1.42, 0.815], [-2.11, 0.815],
    [-2.11, 1.765], [-1.56, 1.765], [-1.56, 1.835], [-2.11, 1.835], [-2.11, 1.95], [-2.16, 1.95]
  ];
  barG.add(named(mesh(plateGeo(barPts, [], K.BAR.z1 - K.BAR.z0, (K.BAR.z0 + K.BAR.z1) / 2), mBar), 'cockBar'));

  // ───────────── 덮개(0단계만) ─────────────
  // 앞판의 아래 가장자리와 아래벽은 왼쪽 발(x −1.85~−1.55, 높이 0.28, 앞 z 0.55)이 지나가는 자리를 비운다
  const cover = named(
    mesh(
      merge([
        plateGeo([[-2.2, 0.18], [-1.85, 0.18], [-1.85, 0.28], [-1.55, 0.28], [-1.55, 0.18], [-0.5, 0.18], [-0.5, 3.16], [-2.2, 3.16]], [], 0.04, 0.5),
        boxGeo(-2.2, -1.85, 0.18, 0.22, 0.06, 0.48),
        boxGeo(-1.55, -0.5, 0.18, 0.22, 0.06, 0.48),
        boxGeo(-2.2, -0.5, 3.12, 3.16, 0.06, 0.48)
      ]),
      mCover
    ),
    'cover'
  );
  g.add(cover);
  tip(plate, 'tipWindow', 0.55, 2.43, 0.0603);

  // ───────────── 빛의 얇은 층(2단계만) ─────────────
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffdf55, transparent: true, opacity: 0.7, depthWrite: false });
  lightMat.toneMapped = false;
  const lightRows = new THREE.InstancedMesh(unit, lightMat, K.ROWS);
  lightRows.name = 'lightRows';
  lightRows.castShadow = false;
  lightRows.receiveShadow = false;
  lightRows.frustumCulled = false;
  lightRows.renderOrder = 6;
  lightRows.userData.noAO = true;
  setMM(lightRows, { kind: 'flow' });
  g.add(lightRows);

  // ───────────── 화살표 ─────────────
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const pullF = makeArrow(aMat(0x16804b), 'springForceFront', 0.018, 0.05);
  const pullR = makeArrow(aMat(0x16804b), 'springForceRear', 0.018, 0.05);
  const loadA = makeArrow(aMat(0xd96212), 'loadForce', 0.018, 0.05);
  g.add(pullF.grp, pullR.grp, loadA.grp);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const st = K.newState();
  interface Lab {
    w: THREE.Group;
    stage: number;
    place?: () => void;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (stage: number, text: string, k: number, target: string | null, x: number, y: number, z: number, place?: (w: THREE.Group) => void, vis?: () => boolean): THREE.Group => {
    const w = named(new THREE.Group(), `label${stage}_${text}`);
    const t = tag(text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(target === null ? leaderTo(t, w) : leaderTo(t, target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage, place: place ? () => place(w) : undefined, vis });
    return w;
  };
  // 둘째 막 용수철의 화살표 끝(힘 이름표가 화살표 끝 바로 옆에서 따라간다)
  const rearTip = { x: 0, y: 0 };
  // 0단계
  addLab(0, '셔터 덮개', 0.75, 'cover', -1.35, 2.4, 0.6);
  addLab(0, '빛이 들어오는 창', 0.75, 'tipWindow', 0.55, 2.62, 0.5);
  addLab(0, '줄마다 쌓인 빛', 0.65, null, 1.62, 0.72, 0.2);
  // 1단계
  addLab(1, '첫째 막', 0.7, null, 1.1, 1, 0.4, (w) => w.position.set(1.1, st.yF - 0.22, 0.4));
  addLab(1, '둘째 막', 0.7, null, 0.45, 2.7, 0.4, (w) => w.position.set(0.45, st.yR + 0.22, 0.4)); // 용수철의 힘 이름표와 겹치지 않게 설계표(−0.02)보다 오른쪽
  addLab(1, '첫째 막 용수철', 0.6, 'frontSpringEnd', -1.58, 0.3, 0.5);
  addLab(1, '둘째 막 용수철', 0.6, 'rearSpringEnd', -0.58, 0.3, 0.5);
  addLab(1, '장전 막대', 0.6, 'cockBar', -1.82, 0.46, 0.5);
  addLab(1, '붙잡는 전자석', 0.65, 'magnetRear', -1.55, 2.98, 0.4);
  addLab(1, '줄마다 쌓인 빛', 0.6, null, 1.72, 2.62, 0.2);
  addLab(1, '용수철이 당기는 힘', 0.6, null, 0, 0, 0.5, (w) => w.position.set(rearTip.x + 0.62, rearTip.y, 0.5), () => pullR.grp.visible);
  addLab(1, '장전하는 힘', 0.55, null, -1.62, 0.62, 0.5, (w) => w.position.set(-1.62, 0.62 + st.b, 0.5), () => loadA.grp.visible);
  // 2단계
  addLab(2, '첫째 막', 0.55, null, -0.35, 1, 0.4, (w) => w.position.set(-0.35, st.yF - 0.22, 0.4));
  addLab(2, '둘째 막', 0.55, null, 0.62, 2.7, 0.2, (w) => w.position.set(0.62, st.yR + 0.22, 0.2));
  addLab(2, '들어오는 빛', 0.55, null, 1.0, 0.9, 1.1);
  // 센서는 두 막 사이로만 보인다: 선 끝이 열린 틈의 가운데를 따라가고, 틈이 좁거나 닫히면 이름표도 숨긴다
  const tipSensor = tip(g, 'tipSensor', 1.4, 1.7, 0.008);
  const openLo = (): number => Math.max(0.95, st.yF);
  const openHi = (): number => Math.min(2.45, st.yR);
  addLab(
    2, '이미지 센서', 0.55, 'tipSensor', 1.95, 0.6, 0.1,
    () => {
      tipSensor.position.y = Math.max(1.0, Math.min(2.4, (openLo() + openHi()) / 2));
    },
    () => openHi() - openLo() > 0.3
  );
  addLab(2, '줄마다 쌓인 빛', 0.55, null, 1.85, 2.6, 0.1);

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;

  // ───────────── 조작: 셔터 빠르기(단계)와 셔터 단추 ─────────────
  // 같은 부품·같은 식(w·b·S·exposure)을 쓰되, 한 번 찍는 일을 단추를 누른 시각 t0 와 그때의 빠르기 D(둘째 막의 늦음)가 정한다.
  // 찍는 도중(장전·사진 확인까지)에는 다시 눌러도 받지 않고, 빠르기를 바꾸면 다음 찍기부터 쓴다.
  const CTL0 = { speed: 1, button: 0 };
  let manual = false;
  let finishing = false; // 자동으로 돌아가기로 했지만 찍는 중이던 한 번은 끝까지 마치는 중
  let level = CTL0.speed;
  let btn = CTL0.button;
  let shotOn = false;
  let shotD = K.shutterD(CTL0.speed);
  let shotLv = CTL0.speed;
  let t0 = 0;
  let lastSpeed = 1;
  const uNow = (): number => (shotOn ? tm - t0 : -1);
  /** 자동 움직임에서 넘어오는 순간: 같은 자세의 한 번 찍기 시각으로 이어받는다(튀지 않게) */
  const enterManual = (): void => {
    const c = K.mod(tm, K.T);
    manual = true;
    finishing = false;
    shotOn = true;
    if (c < 1.0 || c >= 15.8) shotOn = false;
    else if (c < 9.0) {
      shotD = K.EXP_SLOW;
      shotLv = 1;
      t0 = tm - (c - 1.0);
    } else {
      // 빠른 사진: 찍는 부분은 같고, 닫힌 채 기다리는 시간과 장전 시각만 다르니 같은 자세의 시각으로 옮긴다
      shotD = K.EXP_FAST;
      shotLv = K.SHUTTER_LEVELS.length;
      let u: number;
      if (c < 10.35) u = c - 9.0;
      else if (c < 13.2) u = K.shotE(shotD);
      else if (c < 15.4) u = K.shotL0(shotD) + (c - 13.2);
      else u = K.shotEx(shotD) + (c - 15.4);
      t0 = tm - u;
    }
  };

  const M4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const P3 = new THREE.Vector3();
  const S3 = new THREE.Vector3();
  const col = new THREE.Color();
  const cDark = new THREE.Color(K.COLOR_DARK);
  const cLight = new THREE.Color(K.COLOR_LIGHT);
  const asin = (v: number): number => Math.asin(Math.max(-1, Math.min(1, v)));

  const apply = (): void => {
    if (manual && shotOn && tm - t0 >= K.shotDone(shotD)) {
      shotOn = false; // 사진을 다 지우고 다시 준비했다
      if (finishing) {
        manual = false;
        finishing = false;
        tm = Math.floor(tm / K.T) * K.T; // 자동 움직임의 「찍을 준비」(c = 0)로 이어 붙인다: 두 막 위·막대 0·센서 어두움으로 같은 자세
      }
    }
    const u = uNow();
    if (manual) K.stateShot(u, shotD, st);
    else K.state(tm, st);
    const { F, R, b } = st;
    const cF = K.cosOf(F);
    const cR = K.cosOf(R);
    const aF = asin(F);
    const aR = asin(R);
    frontArmLow.rotation.z = aF;
    frontArmHigh.rotation.z = aF;
    rearArmHigh.rotation.z = aR;
    rearArmLow.rotation.z = aR;
    for (let j = 0; j < 4; j++) {
      piecesF[j]!.position.set(cF * K.LJ[j]!, K.topF(j, F), K.ZF[j]!);
      piecesR[j]!.position.set(cR * K.LJ[j]!, K.botR(j, R), K.ZR[j]!);
    }
    barG.position.y = b;
    mCopperF.emissiveIntensity = 0.9 * st.mF;
    mCopperR.emissiveIntensity = 0.9 * st.mR;

    // 용수철: 아래 고정점에서 팔의 핀까지(양 끝이 늘 붙어 있다)
    const tfx = px + K.SPRING.dF * cF;
    const tfy = K.AXY.A1 + K.SPRING.dF * F;
    const trx = px + K.SPRING.dR * cR;
    const tfr = K.AXY.B1 + K.SPRING.dR * R;
    const [afx, afy] = K.SPRING.anchorF;
    const [arx, ary] = K.SPRING.anchorR;
    const dfx = tfx - afx;
    const dfy = tfy - afy;
    frontSpring.group.rotation.z = Math.atan2(dfy, dfx);
    const lenF = Math.hypot(dfx, dfy);
    frontSpring.set(lenF);
    topHooks[0]!.position.x = lenF;
    const drx = trx - arx;
    const dry = tfr - ary;
    rearSpring.group.rotation.z = Math.atan2(dry, drx);
    const lenR = Math.hypot(drx, dry);
    rearSpring.set(lenR);
    topHooks[1]!.position.x = lenR;

    // 센서의 줄과 쌓인 빛 막대(같은 줄은 늘 같은 색)
    for (let j = 0; j < K.ROWS; j++) {
      const k = K.brightness(manual ? K.exposureShot(u, shotD, K.rowY(j)) : K.exposure(st.c, K.rowY(j)));
      col.lerpColors(cDark, cLight, k);
      sensorRows.setColorAt(j, col);
      exposureBars.setColorAt(j, col);
    }
    sensorRows.instanceColor!.needsUpdate = true;
    exposureBars.instanceColor!.needsUpdate = true;

    cover.visible = stage === 0;

    // 빛의 얇은 층(2단계): 앞쪽 z 1.4 에서 막(또는 센서)까지
    lightRows.visible = stage === 2;
    if (stage === 2) {
      for (let j = 0; j < K.ROWS; j++) {
        const y = K.rowY(j);
        const ze = K.lightEndZ(y, F, R);
        M4.compose(P3.set(1.0 - 0.006, y - 0.014, ze), Q0, S3.set(0.012, 0.028, K.LIGHT_Z0 - ze));
        lightRows.setMatrixAt(j, M4);
      }
      lightRows.instanceMatrix.needsUpdate = true;
    }

    // 힘 화살표(1단계)
    const s1 = stage === 1;
    pullF.grp.visible = s1 && F > -0.48;
    if (pullF.grp.visible) putArrow(pullF, tfx, tfy, 0.49, Math.atan2(afy - tfy, afx - tfx), 0.35);
    pullR.grp.visible = s1 && R > -0.48;
    if (pullR.grp.visible) {
      const ang = Math.atan2(ary - tfr, arx - trx);
      putArrow(pullR, trx, tfr, 0.49, ang, 0.35);
      rearTip.x = trx + 0.35 * Math.cos(ang);
      rearTip.y = tfr + 0.35 * Math.sin(ang);
    }
    loadA.grp.visible = s1 && (manual ? K.loadingOnShot(u, shotD) : K.loadingOn(st.c));
    if (loadA.grp.visible) putArrow(loadA, -2.135, 0.4 + b, 0.43, PI / 2, 0.35);

    for (const l of labs) {
      l.place?.();
      l.w.visible = l.stage === stage && (l.vis ? l.vis() : true);
    }
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    apply();
  };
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
    if (manual) {
      out.push({ label: '지금', value: K.nowTextShot(uNow(), shotD) });
      out.push({
        label: '한 줄이 빛을 받는 시간',
        value: shotOn ? `${shotD.toFixed(2)}초(느린 그림)` : `다음에 찍으면 ${K.shutterD(level).toFixed(2)}초(느린 그림)`
      });
    } else {
      out.push({ label: '지금', value: K.nowText(st.c) });
      out.push({ label: '한 줄이 빛을 받는 시간', value: st.c < 8.6 ? '2.40초(느린 그림)' : '0.35초(느린 그림)' });
    }
    out.push({ label: '붙잡는 전자석', value: st.onF && st.onR ? '둘 다 켬' : st.onR ? '둘째 막만 켬' : '둘 다 끔' });
    if (manual && !finishing) {
      out.push({
        label: '셔터 빠르기',
        value: `${K.shutterLabel(level)}${shotOn && shotLv !== level ? `(지금 찍는 것은 ${K.shutterLabel(shotLv)}, 바꾼 빠르기는 다음 찍기부터)` : '(빠를수록 둘째 막이 일찍 출발해 틈이 좁아져요)'}`
      });
      out.push({ label: '셔터 단추', value: shotOn ? `${Math.round(btn)}%(찍는 동안에는 다시 눌러도 받지 않아요)` : `${Math.round(btn)}%(끝까지 누르면 찍혀요)` });
    }
    const principle = [
      '느린 셔터는 첫째 막이 다 연 뒤 둘째 막이 닫아요. 빠른 셔터는 둘째 막이 일찍 출발해 틈이 센서를 훑어요.',
      '찍을 때는 용수철이 막을 내려요. 모터가 두 막을 겹쳐 되돌리고, 용수철에 에너지를 저장해요.',
      '한 줄이 빛을 받는 시간은 틈의 폭을 막의 빠르기로 나눈 값이에요. 두 막이 같은 방법으로 움직여 모든 줄의 시간이 같아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '아주 짧은 셔터를 몇 초로 늘렸어요. 위 초 수는 이 느린 그림의 시간이에요. 크기는 약 6배예요(모델 1칸을 10cm로 볼 때)' });
    out.push({ label: '메모', value: '막은 네 조각으로 줄이고 앞뒤 틈을 크게 그렸어요. 조각 수, 장전 방법, 움직이는 방향은 카메라마다 달라요' });
    out.push({ label: '메모', value: '창을 지날 때의 빠르기를 일정하게 했어요. 같은 세기의 빛을 썼으므로 두 사진의 밝기가 달라요. 어두운 사진도 보이게 밝기의 차이를 줄여 그렸어요' });
    return out;
  };

  const views = [
    { pos: [0.55, 2.15, 5.75] as [number, number, number], target: [-0.02, 1.64, 0] as [number, number, number] },
    { pos: [0, 1.95, 5.6] as [number, number, number], target: [-0.02, 1.63, 0.1] as [number, number, number] },
    { pos: [3.43, 2.3, 2.86] as [number, number, number], target: [0.98, 1.66, 0.4] as [number, number, number] } // 설계표(3.62, 2.35, 3.05)보다 7% 가까이
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '먼저 창이 활짝 열렸다 닫혀요. 다음에는 좁은 틈만 지나가요. 오른쪽에 쌓인 빛도 보세요.', view: views[0]! },
      { id: 'inside', label: '막을 움직이는 힘', hint: '전자석이 놓으면 초록 용수철이 막을 내려요. 장전할 때 두 막이 겹쳐 올라가는지도 보세요.', view: views[1]! },
      { id: 'light', label: '빛이 지나는 틈', hint: '노란 빛이 두 막 사이로만 들어가요. 빠른 셔터도 모든 줄이 빛을 받는 시간은 같아요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'speed', label: '빠르기', min: 1, max: K.SHUTTER_LEVELS.length, step: 1, value: CTL0.speed, unit: '단' },
      { id: 'button', label: '단추 누름', min: 0, max: 100, step: 1, value: CTL0.button, unit: '%' }
    ],
    presets: [
      { label: '찍기', values: { button: 100 } },
      { label: '느리게', values: { speed: 1 } },
      { label: '빠르게', values: { speed: K.SHUTTER_LEVELS.length } },
      { label: '떼기', values: { button: 0 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'speed' && id !== 'button') return;
      if (!manual) enterManual();
      finishing = false;
      if (id === 'speed') {
        level = Math.max(1, Math.min(K.SHUTTER_LEVELS.length, Math.round(value)));
      } else {
        const v = Math.max(0, Math.min(100, value));
        btn = v;
        if (v >= 100 - 1e-9 && !shotOn) {
          // 찍는다: 이때의 빠르기로. 재생이 멈춰 있으면 시간이 흐르지 않으므로 첫째 막이 내려가기 시작한 자세로 둔다
          shotOn = true;
          shotD = K.shutterD(level);
          shotLv = level;
          t0 = lastSpeed > 0 ? tm : tm - 0.35;
        }
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      level = CTL0.speed;
      btn = CTL0.button;
      if (!shotOn) {
        manual = false;
        finishing = false;
        tm = Math.floor(tm / K.T) * K.T;
      } else finishing = true; // 찍는 중이던 한 번은 끝까지 마친 뒤 자동으로(튀지 않게)
      apply();
    },
    isManual: () => manual && !finishing,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      tm += dt * speed;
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
