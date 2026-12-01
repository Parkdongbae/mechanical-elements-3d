// 040 스쿠터의 무단 변속기 — 앞뒤 두 바퀴는 각각 원뿔 판 두 장을 마주 놓은 V자 홈이고, 길이가 일정한 V 벨트가 네 원뿔면에 옆면으로 닿는다.
// 엔진이 빨라지면 앞 바퀴의 둥근 추가 곧게 가려고 하며 비탈을 밀고, 비탈이 추를, 추가 움직이는 원판을 −z 쪽으로 밀어 홈이 좁아진다.
// 설계표 docs/modern100-sheets/040.md · 식과 표는 kit/k040.ts. 자동 움직임은 시각 t 만의 닫힌 식(주기 16초, 회전각은 적분 표).
// 좌표: 세계 좌표(축이 z). 앞 바퀴 F = (+1.1349, 1.25), 뒤 바퀴 R = (−1.1349, 1.25). 바퀴는 화면에서 시계 방향(rotation.z = −θ).
// 매 프레임: 벨트의 위치·법선은 미리 만든 버퍼를 고쳐 쓰고, 원판·추·용수철은 위치만 바꾼다(새 지오메트리·객체를 만들지 않는다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, boxMesh, cylGeo, cylMesh, named, permuteXYZtoYZX } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k040';

const PI = Math.PI;
const DEG = PI / 180;
const BLUE_D = 0x1d5fa8;
const BLUE = 0x2f7fd8;
const ORANGE_D = 0xc5680f;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const GRAY = 0x8a98a5;
const BELT_COLOR = 0x343b41;
const YELLOW = 0xf2c230;
const POST_COLOR = 0x637d8e;
const PINK = 0xd14fa0;
const RED = 0xe03a2e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** (r, z) 닫힌 단면을 z 축 둘레로 한 바퀴 돌린 회전체. 단면은 반시계(바깥 벽에서 z 가 커지는 방향)로 맞추고 첫 점을 끝에 더해 닫는다 */
function spinSolid(pts: K.RZ[], segs = 96): THREE.BufferGeometry {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  const ring: V2[] = a < 0 ? [...pts].reverse() : [...pts];
  const g = lathe([...ring, ring[0]!], segs);
  g.rotateX(PI / 2);
  return g;
}

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형 */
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

/** +x 방향 화살표(꼬리가 원점). 길이는 set 으로 바꾼다(미리 만든 막대·원뿔의 크기·위치만 고침) */
function makeArrow(color: number, name: string): { grp: THREE.Group; set(len: number): void } {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(0.05, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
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
  const set = (len: number): void => {
    const l = Math.max(0.12, len);
    shaft.scale.x = l - 0.1;
    head.position.x = l - 0.1;
  };
  set(0.3);
  return { grp, set };
}

export default function buildD040(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.2));

  // ───────────── 재질 ─────────────
  const matFixedF = paint(BLUE_D, { roughness: 0.5, metalness: 0.1 });
  const matMoveF = paint(BLUE, { roughness: 0.5, metalness: 0.1 });
  const matFixedR = paint(ORANGE_D, { roughness: 0.5, metalness: 0.1 });
  const matMoveR = paint(ORANGE, { roughness: 0.5, metalness: 0.1 });
  const matRoller = paint(GREEN, { roughness: 0.45, metalness: 0.1 });
  const matRamp = paint(GRAY, { roughness: 0.5, metalness: 0.3 });
  const matPost = paint(POST_COLOR, { roughness: 0.55, metalness: 0.2 });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matBelt = paint(BELT_COLOR, { roughness: 0.65, metalness: 0 });
  const matYellow = paint(YELLOW, { roughness: 0.5, metalness: 0 });
  const matShaft = steel();

  // ═════════════ 3D 묶음(0·1단계) ═════════════
  const drive = named(new THREE.Group(), 'drive3D');
  g.add(drive);

  // ───────────── 앞 바퀴(엔진 쪽) ─────────────
  const frontSpin = named(new THREE.Group(), 'frontSpin');
  frontSpin.position.set(K.FX, K.AY, 0);
  drive.add(frontSpin);
  frontSpin.add(cylMesh('z', 0.08, -1.08, 0.88, 0, 0, matShaft, 'frontShaft', 36));
  frontSpin.add(named(mesh(spinSolid(K.frontFixedPts(), 96), matFixedF), 'frontFixed'));
  const frontMoveG = named(new THREE.Group(), 'frontMoveG');
  frontSpin.add(frontMoveG);
  frontMoveG.add(named(mesh(spinSolid(K.frontMovePts(), 96), matMoveF), 'frontMove'));
  // 낮은 막대 여덟: 각 추의 양옆에 하나씩(추를 옆에서 밀어 함께 돌린다)
  {
    const zf = 0.8 * K.TT + 0.05;
    const gs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      for (const sgn of [1, -1]) {
        const y0 = sgn > 0 ? 0.135 : -0.155;
        const y1 = sgn > 0 ? 0.155 : -0.135;
        const b = boxGeo(0.2, 0.76, y0, y1, zf, zf + 0.05);
        b.rotateZ(k * (PI / 2));
        gs.push(b);
      }
    }
    frontMoveG.add(named(mesh(merge(gs), matFixedF), 'rollerGuides'));
  }
  // 둥근 추 네 개: 원둘레 방향을 축으로 하는 원기둥. 반지름 rp, z zc 는 자세마다 바뀐다
  const rollers: THREE.Mesh[] = [];
  {
    const rg = cylGeo('y', K.RHO, -0.13, 0.13, 0, 0, 40);
    for (let k = 0; k < 4; k++) {
      const holder = named(new THREE.Group(), `rollerG${k}`);
      holder.rotation.z = k * (PI / 2);
      frontSpin.add(holder);
      const r = named(mesh(rg, matRoller), `roller${k}`);
      holder.add(r);
      rollers.push(r);
    }
  }
  // 비탈 판: 네 팔(원둘레 방향 ±0.06) + 가운데 관. 비탈 z = Z0 − r·tanβ
  {
    const pts = K.rampArmPts();
    const arm0 = permuteXYZtoYZX(extrude(shapeFrom(pts.map(([r, z]): V2 => [z, r])), 0.12, 0, 1));
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      const a = arm0.clone();
      a.rotateZ(k * (PI / 2));
      parts.push(a);
    }
    arm0.dispose();
    parts.push(
      spinSolid(
        [
          [0.08, 0.69],
          [0.18, 0.69],
          [0.18, 0.76],
          [0.08, 0.76]
        ],
        48
      )
    );
    frontSpin.add(named(mesh(merge(parts), matRamp), 'rampArms'));
  }
  frontSpin.add(
    named(
      mesh(
        spinSolid(
          [
            [0.08, 0.76],
            [0.13, 0.76],
            [0.13, 0.83],
            [0.08, 0.83]
          ],
          32
        ),
        matShaft
      ),
      'frontNut'
    )
  );
  frontSpin.add(boxMesh(0.34, 0.66, -0.018, 0.018, 0.7595, 0.766, matWhite, 'frontMark'));

  // 앞 받침(돌지 않음): 뒤쪽 판과, 축을 받치는 고리
  drive.add(boxMesh(K.FX - 0.16, K.FX + 0.16, 0.18, 1.48, -1.2, -1.08, matPost, 'frontPost'));
  {
    const ring = named(
      mesh(
        spinSolid(
          [
            [0.08, -1.08],
            [0.15, -1.08],
            [0.15, -1.0],
            [0.08, -1.0]
          ],
          32
        ),
        matPost
      ),
      'frontRing'
    );
    ring.position.set(K.FX, K.AY, 0);
    drive.add(ring);
  }

  // ───────────── 뒤 바퀴 ─────────────
  const rearSpin = named(new THREE.Group(), 'rearSpin');
  rearSpin.position.set(K.RX, K.AY, 0);
  drive.add(rearSpin);
  rearSpin.add(cylMesh('z', 0.08, -1.08, 0.34, 0, 0, matShaft, 'rearShaft', 36));
  rearSpin.add(named(mesh(spinSolid(K.rearFixedPts(), 96), matFixedR), 'rearFixed'));
  const rearMoveG = named(new THREE.Group(), 'rearMoveG');
  rearSpin.add(rearMoveG);
  rearMoveG.add(named(mesh(spinSolid(K.rearMovePts(), 96), matMoveR), 'rearMove'));
  rearSpin.add(
    named(
      mesh(
        spinSolid(
          [
            [0.08, -0.96],
            [0.3, -0.96],
            [0.3, -0.9],
            [0.08, -0.9]
          ],
          48
        ),
        matShaft
      ),
      'springStop'
    )
  );
  const rearSpring = coilSpring('rearSpring', 6, 0.24, 0.028, PINK);
  rearSpring.group.position.set(0, 0, -0.9);
  rearSpring.group.rotation.y = -PI / 2;
  rearSpin.add(rearSpring.group);
  rearSpin.add(boxMesh(0.3, 0.76, -0.018, 0.018, K.ZG_FLAT - 0.0005, K.ZG_FLAT + 0.006, matWhite, 'rearMark'));

  drive.add(boxMesh(K.RX - 0.16, K.RX + 0.16, 0.18, 1.48, -1.2, -1.08, matPost, 'rearPost'));
  {
    const ring = named(
      mesh(
        spinSolid(
          [
            [0.08, -1.08],
            [0.15, -1.08],
            [0.15, -1.0],
            [0.08, -1.0]
          ],
          32
        ),
        matPost
      ),
      'rearRing'
    );
    ring.position.set(K.RX, K.AY, 0);
    drive.add(ring);
  }

  // ───────────── V 벨트 ─────────────
  const P = K.newPose();
  K.poseOf(30, P);
  const beltPos = new Float32Array(K.BELT_VERTS * 3);
  const beltNor = new Float32Array(K.BELT_VERTS * 3);
  const bpAttr = new THREE.BufferAttribute(beltPos, 3);
  const bnAttr = new THREE.BufferAttribute(beltNor, 3);
  bpAttr.setUsage(THREE.DynamicDrawUsage);
  bnAttr.setUsage(THREE.DynamicDrawUsage);
  const beltGeo = new THREE.BufferGeometry();
  beltGeo.setAttribute('position', bpAttr);
  beltGeo.setAttribute('normal', bnAttr);
  beltGeo.setIndex(new THREE.BufferAttribute(K.beltIndex(), 1));
  K.fillBelt(P, beltPos, beltNor);
  beltGeo.computeBoundingBox();
  beltGeo.boundingSphere = new THREE.Sphere(v3(0, K.AY, 0), 3);
  const vBelt = named(mesh(beltGeo, matBelt), 'vBelt');
  vBelt.frustumCulled = false;
  drive.add(vBelt);
  // 벨트 위의 노란 표시 12개: 길의 접선에 맞춰 놓고, 벨트의 모든 점과 같은 빠르기 v 로 간다
  const markGeo = boxGeo(-0.0275, 0.0275, 0.049, 0.06, -0.12, 0.12);
  const marks: THREE.Mesh[] = [];
  for (let i = 0; i < K.MARK_N; i++) {
    const m = named(mesh(markGeo, matYellow), `beltMark${i}`);
    m.castShadow = false;
    drive.add(m);
    marks.push(m);
  }

  // ═════════════ 2단계: 축을 지나게 자른 그림(두 바퀴를 가로로 눕혀 나란히) ═════════════
  // 앞 바퀴 X = X0F + K·z, 뒤 바퀴 X = X0R + K·z, 둘 다 Y = YC ± K·r. 축 방향이 화면의 좌우다. 모든 자른 면은 z −0.05~0.05.
  const sec = named(new THREE.Group(), 'sectionBoard');
  g.add(sec);
  const KS = 1.45;
  const YC = 1.7;
  const X0F = 0.5985;
  const X0R = -0.559;
  const cutGeo = (pts: K.RZ[], x0: number, sgn: number): THREE.BufferGeometry => {
    const poly: V2[] = pts.map(([r, z]): V2 => [x0 + KS * z, YC + sgn * KS * r]);
    return extrude(shapeFrom(poly), 0.1, 0, 1);
  };
  /** 위·아래 한 쌍의 자른 면(아래쪽은 점의 y 부호를 바꿔 만든다) */
  const cutPair = (pts: K.RZ[], x0: number, mat: THREE.Material, name: string): [THREE.Mesh, THREE.Mesh] => {
    const up = named(mesh(cutGeo(pts, x0, 1), mat), `${name}Up`);
    const dn = named(mesh(cutGeo(pts, x0, -1), mat), `${name}Dn`);
    sec.add(up, dn);
    return [up, dn];
  };
  sec.add(boxMesh(-2.12, 2.12, 0.18, 3.18, -0.75, -0.69, paint(0x7f9cae, { roughness: 0.7, metalness: 0 }), 'sectionBack'));
  const [frontFixedUp] = cutPair(K.frontFixedPts(), X0F, matFixedF, 'frontFixedCut');
  const [frontMoveUp, frontMoveDn] = cutPair(K.frontMovePts(), X0F, matMoveF, 'frontMoveCut');
  cutPair(K.rearFixedPts(), X0R, matFixedR, 'rearFixedCut');
  const [rearMoveUp, rearMoveDn] = cutPair(K.rearMovePts(), X0R, matMoveR, 'rearMoveCut');
  const [, rampDn] = cutPair(K.rampCutPts(), X0F, matRamp, 'rampCut');
  cutPair(
    [
      [0.08, 0.76],
      [0.13, 0.76],
      [0.13, 0.83],
      [0.08, 0.83]
    ],
    X0F,
    matShaft,
    'nutCut'
  );
  cutPair(
    [
      [0.08, -0.96],
      [0.3, -0.96],
      [0.3, -0.9],
      [0.08, -0.9]
    ],
    X0R,
    matShaft,
    'stopCut'
  );
  // 벨트 단면 네 개: 벨트 가운데를 원점으로 한 사다리꼴(바깥쪽이 넓다). 위치는 벨트 가운데 z 와 감긴 반지름으로 정한다
  const beltCutGeo = (sgn: number): THREE.BufferGeometry => {
    const ao = KS * K.HW_OUT;
    const ai = KS * K.HW_IN;
    const yo = sgn * KS * K.OUT;
    const yi = -sgn * KS * K.INN;
    return extrude(
      shapeFrom([
        [-ao, yo],
        [ao, yo],
        [ai, yi],
        [-ai, yi]
      ]),
      0.1,
      0,
      1
    );
  };
  const beltCuts = {
    fUp: named(mesh(beltCutGeo(1), matBelt), 'beltCutFrontUp'),
    fDn: named(mesh(beltCutGeo(-1), matBelt), 'beltCutFrontDn'),
    rUp: named(mesh(beltCutGeo(1), matBelt), 'beltCutRearUp'),
    rDn: named(mesh(beltCutGeo(-1), matBelt), 'beltCutRearDn')
  };
  sec.add(beltCuts.fUp, beltCuts.fDn, beltCuts.rUp, beltCuts.rDn);
  // 둥근 추의 단면(원판): 원둘레 방향이 화면과 수직이라 원으로 보인다
  const rollerCutUp = cylMesh('z', KS * K.RHO, -0.05, 0.05, 0, 0, matRoller, 'rollerCutUp', 40);
  const rollerCutDn = cylMesh('z', KS * K.RHO, -0.05, 0.05, 0, 0, matRoller, 'rollerCutDn', 40);
  sec.add(rollerCutUp, rollerCutDn);
  // 온전한 축 둘(X 방향 원기둥)과 축 끝을 배경판에 잇는 네 상자
  sec.add(cylMesh('x', KS * 0.08, 0.12, X0F + KS * 0.88, YC, 0, matShaft, 'sectionFrontShaft', 36));
  sec.add(cylMesh('x', KS * 0.08, -1.98, X0R + KS * 0.34, YC, 0, matShaft, 'sectionRearShaft', 36));
  for (const [xa, xb] of [
    [-1.98, -1.9],
    [-0.145, -0.066],
    [0.12, 0.2],
    [1.795, 1.875]
  ] as const) {
    sec.add(boxMesh(xa, xb, 1.62, 1.78, -0.69, -0.116, matPost, `sectionPost${xa}`));
  }
  // 누름 용수철: 큰 공용 용수철(온전한 3D 코일). 왼쪽은 멈춤 고리, 오른쪽은 움직이는 원판에 닿는다
  const sectionSpring = coilSpring('sectionSpring', 6, 0.348, 0.0406, PINK);
  sectionSpring.group.position.set(X0R - 0.9 * KS, YC, 0);
  sec.add(sectionSpring.group);
  // 힘 화살표: 아래쪽 추와 원판의 접점에서 −X, 위쪽 추와 비탈의 접점에서 비탈이 추를 미는 방향, 위쪽 용수철 끝에서 +X
  const rollerForce = makeArrow(RED, 'rollerForce');
  const rampForce = makeArrow(0xffffff, 'rampForce');
  const springForce = makeArrow(ORANGE, 'springForce');
  rollerForce.grp.rotation.z = PI;
  const BETA = Math.atan(K.TB);
  rampForce.grp.rotation.z = PI + BETA;
  sec.add(rollerForce.grp, rampForce.grp, springForce.grp);

  // ───────────── 엔진의 회전 방향 화살표(0단계) ─────────────
  const engineArrow = rotArrow(0.28, false);
  engineArrow.name = 'engineArrow';
  engineArrow.position.set(K.FX, K.AY, 0.9);
  g.add(engineArrow);

  // ───────────── 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위) ─────────────
  // 원판의 점은 회전하지 않고 축 방향으로만 따라가는 그룹에 둔다(원판은 축 둘레로 대칭이라 돌아도 같은 면 위의 점이다)
  const frontStill = named(new THREE.Group(), 'frontStill');
  frontStill.position.set(K.FX, K.AY, 0);
  drive.add(frontStill);
  const frontMoveStill = named(new THREE.Group(), 'frontMoveStill');
  frontMoveStill.position.set(K.FX, K.AY, 0);
  drive.add(frontMoveStill);
  const rearStill = named(new THREE.Group(), 'rearStill');
  rearStill.position.set(K.RX, K.AY, 0);
  drive.add(rearStill);
  const polar = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];
  const zFmid = K.ZF - 0.8 * K.TT - 0.025;
  tip(frontStill, 'tipFrontFixed0', ...polar(0.803, 90), zFmid);
  tip(frontStill, 'tipFrontFixed1', ...polar(0.803, 65), zFmid);
  tip(frontStill, 'tipFrontShaft', 0, 0, 0.882);
  tip(rearStill, 'tipRearFixed0', ...polar(0.843, 90), K.ZG + 0.84 * K.TT + 0.025);
  // 설계표는 둘레면 가운데(r 0.803, z = zB − 0.025)였으나, 1단계 카메라에서는 그 둘레면이 반대쪽을 향해 앞면 가장자리에 가려진다.
  // 그래서 앞면의 가장자리 안쪽(막대 끝 0.76, 추 끝 0.735 바깥의 맨 앞면 고리)으로 옮겼다.
  tip(frontMoveStill, 'tipFrontMove1', ...polar(0.775, 115), 0.8 * K.TT + 0.05 + 0.001);
  const tipBeltTop = tip(drive, 'tipBeltTop', 0, 2, 0);
  // 설계표는 위쪽 직선의 바깥면 x 0.35 였으나, 1단계 카메라에서 앞 바퀴의 앞면 가장자리 뒤에 가려져 x 0.15 로 옮겼다
  const BELT_TIP_X = 0.15;
  const tipBeltLine = tip(drive, 'tipBeltLine', BELT_TIP_X, 2, 0);
  // 2단계: 움직이는 부품의 점은 그 부품의 자식으로 둔다(자른 면 앞 z 0.051)
  {
    const zMoveMid = 0.76 * K.TT + 0.025;
    tip(frontMoveUp, 'tipCutMove', X0F + KS * zMoveMid, YC + KS * 0.72, 0.051);
    tip(frontFixedUp, 'tipCutFixed', X0F + KS * (K.ZF - 0.76 * K.TT - 0.025), YC + KS * 0.72, 0.051);
    tip(rollerCutUp, 'tipCutRoller', 0, 0, 0.051);
    tip(rampDn, 'tipCutRamp', X0F + KS * ((K.Z0 - 0.36 * K.TB + 0.76) / 2), YC - KS * 0.36, 0.051);
    tip(beltCuts.fDn, 'tipCutBeltFront', 0, 0, 0.051);
    tip(beltCuts.rDn, 'tipCutBeltRear', 0, 0, 0.051);
    // 누름 용수철의 고정 끝 고리(멈춤 고리에 닿은 끝)의 앞쪽 아래 점: 고리 중심선에서 바깥으로 철사 반지름만큼
    const ringR = 0.348 + 0.0406;
    tip(sectionSpring.group.getObjectByName('sectionSpringEnd')!, 'tipCutSpring', 0.0406, ringR * -0.5, ringR * 0.866);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, at: [number, number, number]): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    const t = tag(text, v3(0, 0, 0));
    w.add(leaderTo(t, target === null ? w : target));
    w.position.set(...at);
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st });
    return w;
  };
  // 0단계
  addLab(0, '앞 V자 바퀴', 0.75, 'tipFrontFixed0', [1.2, 2.38, 0]);
  addLab(0, '뒤 V자 바퀴', 0.75, 'tipRearFixed0', [-1.2, 2.5, 0]);
  addLab(0, 'V 벨트', 0.75, 'tipBeltTop', [0, 2.2, 0]);
  addLab(0, '엔진 쪽 축', 0.75, 'tipFrontShaft', [1.15, 0.33, 0.86]);
  // 1단계
  addLab(1, '움직이는 원판', 0.55, 'tipFrontMove1', [0.42, 1.98, 0.5]);
  addLab(1, '고정 원판', 0.55, 'tipFrontFixed1', [1.5, 2.16, -0.3]);
  addLab(1, 'V 벨트', 0.55, 'tipBeltLine', [0.08, 1.62, 0]);
  // 2단계
  addLab(2, '움직이는 원판', 0.66, 'tipCutMove', [1.2, 3.02, 0.1]);
  addLab(2, '고정 원판', 0.66, 'tipCutFixed', [0.18, 3.02, 0.1]);
  addLab(2, '둥근 추', 0.66, 'tipCutRoller', [1.74, 2.62, 0.1]);
  addLab(2, '비탈 판', 0.66, 'tipCutRamp', [1.76, 1.22, 0.1]);
  addLab(2, '앞 바퀴의 벨트', 0.66, 'tipCutBeltFront', [0.68, 0.36, 0.1]);
  addLab(2, '뒤 바퀴의 벨트', 0.66, 'tipCutBeltRear', [-0.65, 0.36, 0.1]);
  addLab(2, '누름 용수철', 0.66, 'tipCutSpring', [-1.5, 1.0, 0.1]);
  // 힘 이름표는 화살표 끝 바로 옆에 두고 지시선을 달지 않는다(자세를 따라간다)
  const labRollerForce = addLab(2, '추가 원판을 미는 힘', 0.62, null, [1, 1, 0.1]);
  const labSpringForce = addLab(2, '용수철이 원판을 미는 힘', 0.62, null, [-1, 2.2, 0.1]);

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { engine: 30 };
  const ctl = { engine: CTL0.engine };
  const sp = K.newSpin();
  const bp = K.newBeltPt();

  const applyDrive = (): void => {
    frontSpin.rotation.z = -sp.th1;
    rearSpin.rotation.z = -sp.th2;
    frontMoveG.position.z = P.zM;
    frontMoveStill.position.z = P.zM;
    rearMoveG.position.z = P.zN;
    rearSpring.set(P.spring);
    for (const r of rollers) r.position.set(P.rp, 0, P.zc);

    K.fillBelt(P, beltPos, beltNor);
    bpAttr.needsUpdate = true;
    bnAttr.needsUpdate = true;
    beltGeo.computeBoundingBox();
    for (let i = 0; i < K.MARK_N; i++) {
      K.beltAt(P, sp.d + (i * K.L) / K.MARK_N, bp);
      const m = marks[i]!;
      m.position.set(bp.x, bp.y, bp.z);
      m.rotation.z = Math.atan2(bp.ty, bp.tx);
    }
    // 벨트 이름표 자리: 윗면 x 0 의 점, 위쪽 직선 바깥면 x 0.35 의 점
    const cg = Math.cos(P.gamma);
    const sg = Math.sin(P.gamma);
    tipBeltTop.position.set(0, K.AY + ((P.r1 + P.r2) / 2 + 0.052) / cg, (P.zb1 + P.zb2) / 2);
    const u = (BELT_TIP_X - (K.RX - P.r2 * sg)) / (K.FX - P.r1 * sg - (K.RX - P.r2 * sg));
    tipBeltLine.position.set(BELT_TIP_X, K.AY + (P.r1 + (BELT_TIP_X - K.C / 2) * sg + 0.052) / cg, P.zb2 + u * (P.zb1 - P.zb2));
  };

  const applySection = (): void => {
    const sx = KS * P.zM;
    frontMoveUp.position.x = sx;
    frontMoveDn.position.x = sx;
    const rx = KS * P.zN;
    rearMoveUp.position.x = rx;
    rearMoveDn.position.x = rx;
    beltCuts.fUp.position.set(X0F + KS * P.zb1, YC + KS * P.r1, 0);
    beltCuts.fDn.position.set(X0F + KS * P.zb1, YC - KS * P.r1, 0);
    beltCuts.rUp.position.set(X0R + KS * P.zb2, YC + KS * P.r2, 0);
    beltCuts.rDn.position.set(X0R + KS * P.zb2, YC - KS * P.r2, 0);
    rollerCutUp.position.set(X0F + KS * P.zc, YC + KS * P.rp, 0);
    rollerCutDn.position.set(X0F + KS * P.zc, YC - KS * P.rp, 0);
    sectionSpring.set(KS * P.spring);
    // 힘의 크기는 예로 보인 것(정확한 길이 비율은 아니다): q = (n/100)²·rp/0.62
    const q = ((P.n / 100) * (P.n / 100) * P.rp) / 0.62;
    const fl = 0.18 + 0.2 * q;
    rollerForce.set(fl);
    rollerForce.grp.position.set(X0F + KS * P.zB, YC - KS * P.rp, 0.09);
    rampForce.set(fl);
    rampForce.grp.position.set(X0F + KS * (P.zc + K.RHO * Math.cos(BETA)), YC + KS * (P.rp + K.RHO * Math.sin(BETA)), 0.09);
    springForce.set(0.22 + 0.3 * (0.716 - P.spring));
    springForce.grp.position.set(X0R + KS * P.zE, YC + 0.348, 0.09);
    labRollerForce.position.set(X0F + KS * P.zc, YC - KS * P.rp - 0.25, 0.1);
    labSpringForce.position.set(X0R + KS * P.zE - 0.42, 2.22, 0.1);
  };

  const apply = (): void => {
    if (manual) {
      K.poseOf(ctl.engine, P);
      K.manualAt(ctl.engine, tm, P, sp);
    } else {
      K.autoAt(tm, sp);
      K.poseOf(sp.n, P);
    }
    drive.visible = stage < 2;
    sec.visible = stage === 2;
    engineArrow.visible = stage === 0;
    for (const l of labs) l.w.visible = l.stage === stage;
    if (stage < 2) applyDrive();
    else applySection();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '엔진의 도는 빠르기', value: `${Math.round(P.n)}%` });
    out.push({ label: '앞 바퀴가 한 번 돌 때 뒤 바퀴는', value: `${(P.r1 / P.r2).toFixed(2)}바퀴` });
    out.push({ label: '앞에서 벨트가 감긴 반지름', value: `${Math.round((100 * P.r1) / K.R1_MAX)}%(가장 클 때 = 100%)` });
    out.push({ label: '뒤에서 벨트가 감긴 반지름', value: `${Math.round((100 * P.r2) / K.R2_MAX)}%(가장 클 때 = 100%)` });
    const principle = [
      '벨트 길이는 거의 같아요. 앞에서 바깥쪽에 감기면 뒤에서는 안쪽에 감겨요. 벨트의 빠르기는 앞뒤가 같으므로, 뒤쪽의 감긴 반지름이 작을수록 뒤 바퀴가 빨리 돌아요. 같은 일을 할 때 빨라지는 대신 돌리는 힘은 작아져요.',
      '원을 도는 추는 곧게 가려고 해요. 그래서 바깥쪽의 비탈을 밀어요. 비탈은 추를 안쪽과 원판 쪽으로 되밀고, 추가 원판을 밀어 홈을 좁혀요.',
      '벨트는 넓은 윗면이 아니라 비스듬한 양쪽 옆면의 마찰로 힘을 전해요. 흰 화살표는 비탈이 추를 미는 힘이에요. 이 힘의 안쪽 부분이 추를 원을 따라 돌게 해요. 추는 원판을 벨트 쪽으로 밀어요. 뒤에서는 벨트가 홈을 벌리며 용수철을 눌러요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({
      label: '메모',
      value: '크기를 키우고 매우 느리게 돌렸어요. 변속하는 빠르기는 도는 빠르기에 비해 크게 과장해서, 그동안에는 벨트와 원판의 표시가 크게 어긋나 보여요. 벨트의 길이가 변하지 않는다고 보았고, 홈의 전체 각 30°와 속도비는 모형의 값이에요.'
    });
    out.push({
      label: '메모',
      value: '추는 네 개, 비탈은 곧게 만들고 추의 구름은 생략했어요. 추의 수와 모양은 제품마다 달라요. 엔진과 클러치, 힘에 맞추는 장치는 빼서, 실제로 변속하는 빠르기는 다를 수 있어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '두 바퀴를 축을 따라 잘라 나란히 놓은 그림이에요. 추와 함께 돌며 보았다고 생각하고 회전을 뺐어요.'
          : '엔진 쪽에서 본 모습이에요. 엔진을 빼고 축 받침은 뒤쪽에 모았어요. 같은 축의 두 원판은 함께 돌고, 그중 하나만 축을 따라 움직여요.'
    });
    return out;
  };

  const views = [
    { pos: [1.5, 3.1, 4.55] as [number, number, number], target: [0.02, 1.2, 0] as [number, number, number] },
    { pos: [2.45, 2.3, 2.55] as [number, number, number], target: [1.0, 1.24, 0.1] as [number, number, number] },
    { pos: [0, 1.8, 5.15] as [number, number, number], target: [-0.04, 1.7, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'whole', label: '전체 움직임', hint: '오른쪽이 앞 바퀴예요. 앞에서 벨트가 커지면 뒤에서 작아져요. 흰 선으로 빠르기를 비교하세요.', view: views[0]! },
      { id: 'weight', label: '앞 바퀴와 추', hint: '초록 추가 바깥쪽으로 가며 회색 비탈을 밀어요. 파란 원판이 벨트 쪽으로 가는지 보세요.', view: views[1]! },
      { id: 'section', label: '홈과 벨트', hint: '축을 따라 자른 그림이에요. 벨트의 비스듬한 옆면이 두 원판에 늘 닿고, 뒤 용수철은 눌려요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'engine', label: '엔진의 도는 빠르기(가장 빠를 때 = 100)', min: 30, max: 100, step: 5, value: CTL0.engine, unit: '%' }],
    presets: [
      { label: '느리게', values: { engine: 30 } },
      { label: '중간', values: { engine: 65 } },
      { label: '빠르게', values: { engine: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'engine') return;
      manual = true;
      ctl.engine = Math.min(100, Math.max(30, value));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.engine = CTL0.engine;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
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
