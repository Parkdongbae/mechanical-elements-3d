// 010 서랍의 구슬 레일 — 레일 셋이 차례로 빠지고, 두 레일 사이의 구슬은 미끄러지지 않고 굴러 구슬 틀이 두 레일의 어긋난 거리의 절반만 간다.
// 설계표 docs/modern100-sheets/010.md · 식과 상자 목록은 kit/k010.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 음수 scale 은 쓰지 않는다(위아래 거울·좌우 거울은 상자를 따로 만든다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, steel, wood } from '../../models/materials';
import { merge, mesh, tint } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k010';
import { boxGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const GREEN = 0x2fae5a;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;

const geoOf = (boxes: readonly K.Box[]): THREE.BufferGeometry => merge(boxes.map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])));
const part = (boxes: readonly K.Box[], mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geoOf(boxes), mat), name);

/** 구슬: 반쪽 공 둘(회색·빨강)을 합쳐 두 색의 경계가 무늬가 되게 한다 */
function ballGeo(R: number): THREE.BufferGeometry {
  const a = new THREE.SphereGeometry(R, 32, 20, -Math.PI / 2, Math.PI);
  const b = new THREE.SphereGeometry(R, 32, 20, Math.PI / 2, Math.PI);
  return merge([tint(a, 0xdfe5ea), tint(b, 0xd8362f)]);
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - 0.1);
  const sg = new THREE.CylinderGeometry(0.022, 0.022, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.055, 0.1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - 0.05, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD010(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matFixed = paint(0x8f9ba6);
  const matMid = paint(BLUE);
  const matDrawerRail = paint(GREEN);
  const matCage = paint(ORANGE);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matBall = paint(0xffffff);
  matBall.vertexColors = true;
  const matMark = paint(0xf2b619);

  const lookG = new THREE.Group();
  lookG.name = 'look';
  const railsG = new THREE.Group();
  railsG.name = 'rails';
  const rollG = new THREE.Group();
  rollG.name = 'roll';
  g.add(lookG, railsG, rollG);

  const labels: { lg: THREE.Group; stage: number }[] = [];
  const addLabel = (parent: THREE.Group, text: string, k: number, target: string): THREE.Group => {
    const lg = new THREE.Group();
    lg.name = `label_${text}`;
    lg.scale.setScalar(k);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    parent.add(lg);
    labels.push({ lg, stage: parent === lookG ? 0 : parent === railsG ? 1 : 2 });
    return lg;
  };

  // ═════════════ 1단계: 레일 셋 ═════════════
  const slide1 = new THREE.Group();
  slide1.name = 'slide1';
  slide1.position.set(0, 1.35, 0);
  railsG.add(slide1);

  slide1.add(part(K.FIXED_BOXES, matFixed, 'fixedRail'));
  const midG = new THREE.Group();
  midG.name = 'midRailGroup';
  midG.add(part(K.MID_BODY_BOXES, matMid, 'midRail'), part(K.MID_STOP_BOXES, matMid, 'midStop'));
  slide1.add(midG);
  const drawerG = new THREE.Group();
  drawerG.name = 'drawerRailGroup';
  drawerG.add(part(K.DRAWER_RAIL_BOXES, matDrawerRail, 'drawerRail'));
  slide1.add(drawerG);

  const ballG1 = ballGeo(K.BALL_R);
  const makeCage = (boxes: readonly K.Box[], rowY: number, name: string): { grp: THREE.Group; balls: THREE.Mesh[]; signs: number[] } => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.add(part(boxes, matCage, `${name}Comb`));
    const balls: THREE.Mesh[] = [];
    const signs: number[] = [];
    for (const sg of [1, -1]) {
      for (const x of K.BALL_X) {
        const b = named(mesh(ballG1, matBall), `${name}Ball`);
        b.position.set(x, sg * rowY, 0);
        grp.add(b);
        balls.push(b);
        signs.push(sg); // 윗줄 +, 아랫줄 −(부호가 반대)
      }
    }
    slide1.add(grp);
    return { grp, balls, signs };
  };
  const cageO = makeCage(K.CAGE_OUTER_BOXES, K.OUTER_Y, 'cageOuter');
  const cageI = makeCage(K.CAGE_INNER_BOXES, K.INNER_Y, 'cageInner');

  // 장 옆판 조각(세계 좌표)
  const matSide = wood(0xc89f6c);
  railsG.add(
    part(
      [
        [-2.08, 0, 0.18, 2.12, -0.42, -0.36],
        [-2.08, 0, 0.18, 0.26, -0.6, -0.42]
      ],
      matSide,
      'sidePiece'
    )
  );

  const handArrow1 = makeArrow(0.38, 0x7a4fd0, 'handArrow1');
  slide1.add(handArrow1);

  addLabel(railsG, '고정 레일', 0.72, 'fixedRail');
  addLabel(railsG, '바깥 구슬 틀', 0.72, 'cageOuterComb');
  addLabel(railsG, '가운데 레일', 0.72, 'midRail');
  addLabel(railsG, '안쪽 구슬 틀', 0.72, 'cageInnerComb');
  addLabel(railsG, '서랍 레일', 0.72, 'drawerRail');
  addLabel(railsG, '가운데 레일의 턱', 0.72, 'midStop');
  const L1 = labels.filter((l) => l.stage === 1).map((l) => l.lg);

  // ═════════════ 0단계: 겉모습 ═════════════
  const matCab = paint(0xe8edf1);
  lookG.add(
    part(
      [
        [-2.05, -0.05, 0.18, 0.24, -0.75, 0.75],
        [-2.05, -0.05, 1.59, 1.65, -0.75, 0.75],
        [-2.05, -1.99, 0.24, 1.59, -0.75, 0.75],
        [-1.99, -0.05, 0.24, 1.59, -0.75, -0.69],
        [-1.99, -1.8, 0.24, 1.59, 0.69, 0.75],
        [-0.25, -0.05, 0.24, 1.59, 0.69, 0.75]
      ],
      matCab,
      'cabinet'
    ),
    part(
      [
        [-1.8, -1.792, 0.242, 1.588, 0.692, 0.748],
        [-0.258, -0.25, 0.242, 1.588, 0.692, 0.748]
      ],
      matCut,
      'cabinetCut'
    )
  );

  const drawer = new THREE.Group();
  drawer.name = 'drawer';
  lookG.add(drawer);
  drawer.add(
    part(
      [
        [-1.85, -0.04, 0.55, 0.59, -0.57, 0.57],
        [-1.85, -0.04, 0.59, 1.3, 0.53, 0.57],
        [-1.85, -0.04, 0.59, 1.3, -0.57, -0.53],
        [-1.85, -1.81, 0.59, 1.3, -0.53, 0.53]
      ],
      wood(0xd9b27c),
      'drawerBody'
    ),
    part([[-0.04, 0.02, 0.47, 1.38, -0.72, 0.72]], paint(0xf6c667), 'drawerFront'),
    part(
      [
        [0.1, 0.13, 0.9, 0.95, -0.22, 0.22],
        [0.015, 0.105, 0.9, 0.95, 0.18, 0.22],
        [0.015, 0.105, 0.9, 0.95, -0.22, -0.18]
      ],
      darkSteel(),
      'drawerHandle'
    ),
    part([[-0.85, -0.35, 0.59, 0.7, -0.38, 0.02]], paint(0x4d7fc4), 'book')
  );
  {
    const cg = new THREE.CylinderGeometry(0.11, 0.11, 0.3, 32);
    cg.translate(-0.45, 0.74, 0.28);
    drawer.add(named(mesh(cg, paint(0xe76f51)), 'cup'));
  }

  // 작은 레일 두 벌(앞쪽 side = +1, 먼 쪽 side = −1). 상자 자체를 바꿔 만든다.
  const smallBoxes = (list: readonly K.Box[], side: 1 | -1): K.Box[] => list.map((b) => K.smallBox(b, side));
  const smallBallGeo = new THREE.SphereGeometry(K.SMALL_BALL_R, 12, 8);
  const matSteel = steel();
  const smallMid: THREE.Mesh[] = [];
  const smallDrawer: THREE.Mesh[] = [];
  const smallCageO: THREE.Group[] = [];
  const smallCageI: THREE.Group[] = [];
  for (const side of [1, -1] as const) {
    const sfx = side > 0 ? '0' : '0b';
    lookG.add(part(smallBoxes(K.FIXED_BOXES, side), matFixed, `fixedRail${sfx}`));
    const mid = part(smallBoxes([...K.MID_BODY_BOXES, ...K.MID_STOP_BOXES], side), matMid, `midRail${sfx}`);
    const dr = part(smallBoxes(K.DRAWER_RAIL_BOXES, side), matDrawerRail, `drawerRail${sfx}`);
    lookG.add(mid, dr);
    smallMid.push(mid);
    smallDrawer.push(dr);
    // 틀: 긴 막대만(손가락 없음), 구슬은 한 가지 강철색으로 같은 그룹에 합친다
    const mk = (cageBoxes: readonly K.Box[], dy: number, name: string): THREE.Group => {
      const grp = new THREE.Group();
      grp.name = name;
      const bars: K.Box[] = cageBoxes.slice(0, 2).map((b) => {
        const s = K.smallBox(b, side);
        return [-K.SMALL_BAR_HX, K.SMALL_BAR_HX, s[2], s[3], s[4], s[5]] as K.Box;
      });
      grp.add(part(bars, matCage, `${name}Bar`));
      const balls: THREE.BufferGeometry[] = [];
      for (const sg of [1, -1]) {
        for (const dx of K.SMALL_BALL_DX) {
          const bg = smallBallGeo.clone();
          bg.translate(dx, 0.95 + sg * dy, side * K.SMALL_BALL_Z);
          balls.push(bg);
        }
      }
      grp.add(named(mesh(merge(balls), matSteel), `${name}Balls`));
      lookG.add(grp);
      return grp;
    };
    smallCageO.push(mk(K.CAGE_OUTER_BOXES, K.SMALL_OUTER_DY, `smallCageOuter${sfx}`));
    smallCageI.push(mk(K.CAGE_INNER_BOXES, K.SMALL_INNER_DY, `smallCageInner${sfx}`));
  }

  const handArrow0 = makeArrow(0.28, 0x7a4fd0, 'handArrow0');
  lookG.add(handArrow0);
  const weightArrow = makeArrow(0.4, 0xe03a2e, 'weightArrow');
  weightArrow.rotation.z = -Math.PI / 2;
  lookG.add(weightArrow);

  const lbCabinet = addLabel(lookG, '장', 0.8, 'cabinet');
  const lbDrawer = addLabel(lookG, '서랍', 0.8, 'drawerFront');
  const lbFixed0 = addLabel(lookG, '고정 레일', 0.75, 'fixedRail0');
  const lbMid0 = addLabel(lookG, '가운데 레일', 0.75, 'midRail0');
  const lbDrawerRail0 = addLabel(lookG, '서랍 레일', 0.75, 'drawerRail0');
  const lbWeight = addLabel(lookG, '서랍의 무게', 0.75, 'weightArrow');

  // ═════════════ 2단계: 구르는 구슬 ═════════════
  const baseFront = part([[-1.95, 1.95, 0.18, 0.62, 0, 0.7]], paint(0x4f6678), 'baseFront');
  const rollLower = part(
    [
      [-1.95, 1.95, 0.62, 0.74, 0.05, 0.45],
      [-1.95, 1.95, 0.74, 0.8, 0.05, 0.09]
    ],
    matMid,
    'rollLower'
  );
  rollLower.add(part([[-1.95, 1.95, 0.63, 0.73, 0.45, 0.456]], matCut, 'rollLowerCut'));
  const rollUpper = new THREE.Group();
  rollUpper.name = 'rollUpperGroup';
  const rollUpperBody = part(
    [
      [-1.3, 1.3, 1.22, 1.34, 0.05, 0.45],
      [-1.3, 1.3, 1.16, 1.22, 0.05, 0.09]
    ],
    matDrawerRail,
    'rollUpper'
  );
  rollUpper.add(rollUpperBody, part([[-1.3, 1.3, 1.23, 1.33, 0.45, 0.456]], matCut, 'rollUpperCut'), part([[0.61, 0.65, 1.23, 1.33, 0.456, 0.47]], matMark, 'railMark'));
  const rollCage = new THREE.Group();
  rollCage.name = 'rollCage';
  {
    const fingers: K.Box[] = [[-0.99, 0.99, 0.92, 1.04, 0.05, 0.095]];
    for (const sx of [1, -1]) {
      fingers.push([sx * 0.33 - 0.082, sx * 0.33 + 0.082, 0.92, 1.04, 0.095, 0.42]);
      fingers.push(sx > 0 ? [0.908, 0.99, 0.92, 1.04, 0.095, 0.42] : [-0.99, -0.908, 0.92, 1.04, 0.095, 0.42]);
    }
    rollCage.add(part(fingers, matCage, 'rollCageComb'), part([[0.31, 0.35, 0.93, 1.03, 0.42, 0.435]], matMark, 'cageMark'));
  }
  const rollBallG = ballGeo(K.ROLL_R);
  const rollBalls: THREE.Mesh[] = [];
  [-0.66, 0, 0.66].forEach((x, i) => {
    const b = named(mesh(rollBallG, matBall), `rollBall${i}`);
    b.position.set(x, 0.98, 0.35);
    rollCage.add(b);
    rollBalls.push(b);
  });
  const baseBack = part([[-1.95, 1.95, 0.18, 1.72, -0.75, -0.25]], paint(0xdfe6ec), 'baseBack');
  const slipLower = part([[-1.95, 1.95, 1.72, 1.84, -0.72, -0.35]], matMid, 'slipLower');
  const slipUpper = new THREE.Group();
  slipUpper.name = 'slipUpperGroup';
  slipUpper.add(part([[-1.3, 1.3, 1.84, 1.96, -0.7, -0.35]], matDrawerRail, 'slipUpper'));
  {
    const rs = part([[-1.3, 1.3, 1.832, 1.848, -0.349, -0.338]], glow(0xe03a2e, 0.9), 'rubStrip');
    rs.castShadow = false;
    slipUpper.add(rs);
  }
  // 거리 막대(길이 1 상자를 x 0.03 에 놓고 scale.x 로 늘린다)와 눈금
  const distRail = named(mesh(boxGeo(0, 1, 0.46, 0.54, 0.7, 0.72), paint(GREEN)), 'distRail');
  const distCage = named(mesh(boxGeo(0, 1, 0.24, 0.32, 0.7, 0.72), paint(ORANGE)), 'distCage');
  distRail.position.x = distCage.position.x = 0.03;
  const matTick = paint(0xffffff);
  const ticks = [0.03, 0.63, 1.23].map((x, i) => part([[x - 0.006, x + 0.006, 0.21, 0.57, 0.7, 0.712]], matTick, `distTick${i}`));
  rollG.add(baseFront, rollLower, rollUpper, rollCage, baseBack, slipLower, slipUpper, distRail, distCage, ...ticks);

  const handF = makeArrow(0.2, 0x7a4fd0, 'handFront');
  const handB = makeArrow(0.5, 0x7a4fd0, 'handBack');
  const fricF = makeArrow(0.2, 0xe03a2e, 'fricFront');
  const fricB = makeArrow(0.5, 0xe03a2e, 'fricBack');
  rollG.add(handF, handB, fricF, fricB);

  const lbSlip = addLabel(rollG, '미끄러지는 레일(구슬 없음)', 0.72, 'slipLower');
  const lbRub = addLabel(rollG, '비벼지는 면', 0.65, 'rubStrip');
  const lbRollUpper = addLabel(rollG, '서랍 레일', 0.65, 'rollUpper');
  const lbBall = addLabel(rollG, '쇠구슬', 0.65, 'rollBall1');
  const lbRollCage = addLabel(rollG, '구슬 틀', 0.65, 'rollCageComb');
  const lbRollLower = addLabel(rollG, '가운데 레일', 0.65, 'rollLower');
  const lbDist1 = addLabel(rollG, '서랍 레일이 간 거리', 0.65, 'distTick0');
  const lbDist2 = addLabel(rollG, '구슬 틀이 간 거리', 0.65, 'distTick0');

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();

  const placeHand = (a: THREE.Group, sx: number, sy: number, sz: number, len: number, dir: number): void => {
    a.visible = dir !== 0;
    if (dir === 0) return;
    // 손이 미는 쪽 끝에서 시작한다: 당길 때는 시작점에서 +x, 밀 때는 시작점 + 길이에서 −x
    a.position.set(dir > 0 ? sx : sx + len, sy, sz);
    a.rotation.z = dir > 0 ? 0 : Math.PI;
  };
  const placeFric = (a: THREE.Group, sx: number, sy: number, sz: number, dir: number): void => {
    a.visible = dir !== 0;
    if (dir === 0) return;
    a.position.set(sx, sy, sz);
    a.rotation.z = dir > 0 ? Math.PI : 0; // 마찰은 움직임의 반대
  };

  // ───────────── 조작: 서랍을 당긴 거리 ─────────────
  // 상태는 (r, m): r = 서랍 레일이 가운데 레일에서 나온 거리(0~1), m = 가운데 레일이 나온 거리(0~1), d = r + m.
  // 당길 때도 밀 때도 r 이 먼저 변하고, r 이 끝(당길 때 1, 밀 때 0)에 닿은 뒤에야 m 이 변한다(턱이 닿으면 이어받음).
  // 이 규칙은 자동 움직임의 두 식(여는 반·닫는 반)과 같다.
  let manual = false;
  let mr = 0;
  let mm = 0;
  let mdir = 0;
  let moveTm = -1e9;
  let blendOn = false;
  let blendR = 0;
  let blendM = 0;
  let blendT0 = 0;
  const BLEND_T = 0.6;
  const MOVE_SHOW = 0.5;

  /** 지금 보일 상태를 D 에 채운다 */
  const solve = (): void => {
    if (manual) {
      D.r = mr;
      D.m = mm;
      D.d = mr + mm;
      D.e = D.d / 2;
      D.dir = tm - moveTm < MOVE_SHOW ? mdir : 0;
      return;
    }
    K.drive(tm, D);
    if (blendOn) {
      const u = K.clamp01((tm - blendT0) / BLEND_T);
      if (u >= 1) blendOn = false;
      else {
        const w = 1 - K.S(u);
        D.r += (blendR - D.r) * w;
        D.m += (blendM - D.m) * w;
        D.d = D.r + D.m;
        D.e = D.d / 2;
        D.dir = 0;
      }
    }
  };

  const apply = (): void => {
    solve();
    const { d, r, m, e, dir } = D;
    if (stage === 1) {
      midG.position.x = m;
      drawerG.position.x = d;
      cageO.grp.position.x = K.cageOuterX(m);
      cageI.grp.position.x = K.cageInnerX(m, r);
      const ao = m / 2 / K.BALL_R;
      const ai = r / 2 / K.BALL_R;
      cageO.balls.forEach((b, i) => (b.rotation.z = cageO.signs[i]! * ao));
      cageI.balls.forEach((b, i) => (b.rotation.z = cageI.signs[i]! * ai));
      placeHand(handArrow1, d - 0.2, 0, 0.27, 0.38, dir);
      L1[0]!.position.set(-1.75, 2.2, 0.3);
      L1[1]!.position.set(-1 + m / 2, 2.5, 0.3);
      L1[2]!.position.set(-0.35 + m, 2.2, 0.3);
      L1[3]!.position.set(-1 + m + r / 2, 0.5, 0.3);
      L1[4]!.position.set(-0.35 + d, 0.22, 0.3);
      L1[5]!.position.set(-1.4 + m, 0.22, 0.3);
    } else if (stage === 0) {
      drawer.position.x = 0.9 * d;
      for (let i = 0; i < 2; i++) {
        smallMid[i]!.position.x = 0.9 * m;
        smallDrawer[i]!.position.x = 0.9 * d;
        smallCageO[i]!.position.x = -0.95 + 0.45 * m;
        smallCageI[i]!.position.x = -0.95 + 0.9 * m + 0.45 * r;
      }
      placeHand(handArrow0, 0.03 + 0.9 * d, 1.12, 0, 0.28, dir);
      weightArrow.position.set(-0.95 + 0.9 * d, 0.8, 0.6);
      lbCabinet.position.set(-1.1, 1.9, 0);
      lbDrawer.position.set(0.15 + 0.72 * d, 1.75, 0);
      lbFixed0.position.set(-1.25, 0.5, 0.95);
      lbMid0.position.set(-0.3 + 0.9 * m, 0.52, 0.95);
      lbMid0.visible = m > 0.3;
      lbDrawerRail0.position.set(0.15 + 0.9 * d, 0.3, 0.95);
      lbDrawerRail0.visible = d > 0.3;
      lbWeight.position.set(-1.0 + 0.9 * d, 0.05, 0.95);
    } else {
      const w = 1.2 * e;
      rollUpper.position.x = -0.6 + w;
      slipUpper.position.x = -0.6 + w;
      rollCage.position.x = -0.3 + w / 2;
      const ang = -(w / 2) / K.ROLL_R;
      for (const b of rollBalls) b.rotation.z = ang;
      distRail.scale.x = Math.max(0.001, w);
      distCage.scale.x = Math.max(0.001, w / 2);
      placeHand(handF, 0.35 + w, 1.28, 0.47, 0.2, dir);
      placeHand(handB, 0.35 + w, 1.9, -0.33, 0.5, dir);
      placeFric(fricF, -0.6 + w, 1.22, 0.6, dir);
      placeFric(fricB, -0.6 + w, 1.84, -0.32, dir);
      lbSlip.position.set(-0.95, 2.5, -0.3);
      lbRub.position.set(-0.6 + w, 2.15, -0.3);
      lbRollUpper.position.set(-1.25 + w, 1.5, 0.7);
      lbBall.position.set(-0.3 + w / 2, 0.8, 0.8);
      lbRollCage.position.set(0.8 + w / 2, 1.0, 0.75);
      lbRollLower.position.set(-1.65, 0.86, 0.7);
      lbDist1.position.set(-0.95, 0.5, 0.8);
      lbDist2.position.set(-0.95, 0.28, 0.8);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    railsG.visible = stage === 1;
    rollG.visible = stage === 2;
    apply();
  };
  setStage(0);

  const f1 = (v: number): string => v.toFixed(1);
  const notes = (): MovementNote[] => {
    const { d, r, m, e } = D;
    const out: MovementNote[] = [];
    if (stage < 2) {
      out.push({ label: '서랍이 나온 거리', value: `${f1(20 * d)}cm` });
      out.push({ label: '가운데 레일이 나온 거리', value: `${f1(20 * m)}cm` });
    }
    if (stage === 1) {
      out.push({ label: '바깥 구슬 틀', value: `${f1(10 * m)}cm (가운데 레일의 절반)` });
      out.push({ label: '안쪽 구슬 틀(가운데 레일에서 보면)', value: `${f1(10 * r)}cm (서랍 레일이 ${f1(20 * r)}cm 앞섰을 때)` });
    }
    if (stage === 2) {
      out.push({ label: '서랍 레일이 간 거리', value: `${f1(20 * e)}cm` });
      out.push({ label: '구슬 틀이 간 거리', value: `${f1(10 * e)}cm` });
    }
    const principle = [
      '서랍의 무게는 서랍 레일, 구슬, 가운데 레일, 구슬, 고정 레일을 차례로 지나 장으로 전해져요. 서랍을 많이 빼면 앞쪽이 기울려고 해서, 윗줄의 뒤쪽 구슬도 함께 버텨요.',
      '여는 동안에는 앞쪽 턱이 가운데 레일을 끌고, 닫는 동안에는 뒤쪽 끝판을 서랍 레일이 밀어요. 구슬 틀은 저마다 자기 양옆 두 레일의 움직임을 평균한 만큼 가요.',
      '구슬의 아래쪽은 멈춘 레일에, 위쪽은 움직이는 레일에 미끄러지지 않고 닿아 있어요. 그래서 구슬 가운데는 절반만 가요. 구르면 비벼지는 일이 적어 움직임을 막는 힘도 작아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '레일의 두께와 구슬을 크게 그리고 구슬 수를 줄였어요. 실제 홈은 둥글고 구슬 틀은 구멍 난 얇은 판이에요.' });
    out.push({ label: '메모', value: '레일이 나오는 차례와 턱의 모양은 제품마다 달라요. 잠금 장치와 천천히 닫히는 장치는 생략했어요.' });
    if (stage === 2) out.push({ label: '메모', value: '「구르는 구슬」 단계는 한 쌍의 아랫줄만 크게 그렸어요. 화살표는 어느 쪽이 더 큰지만 보여 줘요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '서랍이 나올 때 초록·파란 레일이 차례로 나와요. 서랍과 물건의 무게는 양쪽 레일이 받쳐요.', view: { pos: [2.9, 2.75, 4.3], target: [-0.05, 0.85, 0] } },
      { id: 'rails', label: '레일 셋', hint: '서랍 레일이 먼저 나오고, 턱과 턱이 닿으면 가운데 레일도 따라와요. 주황색 구슬 틀을 비교하세요.', view: { pos: [0.35, 1.75, 5.35], target: [-0.04, 1.35, 0] } },
      { id: 'roll', label: '구르는 구슬', hint: '노란 표시 둘을 따라가 보세요. 초록 레일이 두 칸 갈 때 주황색 구슬 틀은 한 칸만 가요.', view: { pos: [0, 1.5, 5.75], target: [0, 1.12, 0] } }
    ],
    setStage,
    controls: [{ id: 'pull', label: '서랍 당긴 거리', min: 0, max: 40, step: 1, value: 0, unit: 'cm' }],
    presets: [
      { label: '닫힘', values: { pull: 0 } },
      { label: '조금', values: { pull: 10 } },
      { label: '턱이 닿을 때', values: { pull: 20 } },
      { label: '끝까지', values: { pull: 40 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull') return;
      if (!manual) {
        solve();
        mr = D.r;
        mm = D.m;
        manual = true;
        blendOn = false;
        mdir = 0;
        moveTm = -1e9;
      }
      const target = Math.max(0, Math.min(2, v / 20));
      const delta = target - (mr + mm);
      if (Math.abs(delta) > 1e-9) {
        if (delta > 0) {
          const dr = Math.min(delta, 1 - mr);
          mr = Math.min(1, mr + dr);
          mm = Math.min(1, mm + (delta - dr));
        } else {
          const dr = Math.min(-delta, mr);
          mr = Math.max(0, mr - dr);
          mm = Math.max(0, mm - (-delta - dr));
        }
        mdir = delta > 0 ? 1 : -1;
        moveTm = tm;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blendOn = true;
      blendR = mr;
      blendM = mm;
      blendT0 = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.9, 2.75, 4.3], target: [-0.05, 0.85, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
