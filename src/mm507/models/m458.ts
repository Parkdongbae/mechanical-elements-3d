// 458 도르래 두레박 — 도르래에 건 줄 양 끝의 두레박이 엇갈려 오르내린다. 내려간 통은 우물 물에 잠겨 차고,
// 올라온 통은 귀 막대가 걸이 밑에 걸려 바깥으로 기울며 물받이 통에 물을 쏟는다(주기 8 초).
// 도르래 각(= 왼쪽 고리 높이 P_L)만 시간표, 나머지는 모두 t 의 닫힌 식. 설계표 docs/mm507-sheets/458.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, pulley, ropeAround, setMM, tag } from '../kit';
import { K458, area458, bucketWater458, flowArrow458, frac, pL458, psi458, surf458, waterGeo458 } from '../kit/k458';
import { darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const { R, YC, ZC } = K458;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const deg = (r: number): number => r / DEG;

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** x 부호를 바꾼 상자(오른쪽 짝) */
const boxMir = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => boxGeo(-x1, -x0, y0, y1, z0, z1);

interface State458 {
  tc: number;
  pl: number;
  pr: number;
  theta: number;
  psiL: number;
  psiR: number;
  aL: number;
  aR: number;
}

function state458(t: number): State458 {
  const tc = ((t % 8) + 8) % 8;
  const pl = pL458(tc);
  const pr = 2.53 - pl;
  return {
    tc,
    pl,
    pr,
    theta: (pl - 1.265) / R,
    psiL: psi458(pl),
    psiR: psi458(pr),
    aL: area458(tc),
    aR: area458(tc + 4)
  };
}

/** XY 다각형을 z0 ~ z1 로 민 판 */
function zPlate(pts: V2[], z0: number, z1: number, hole?: { c: V2; r: number }): THREE.BufferGeometry {
  const s = shapeFrom(pts);
  if (hole) s.holes.push(circlePath(hole.c[0], hole.c[1], hole.r));
  const geo = extrude(s, z1 - z0);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

export default function buildM458(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let cur = state458(0);
  g.add(displayStand());

  // ── 땅 덩이 둘 · 우물 뒷벽 · 우물 물 ──
  const soil = paint(0x7a6448);
  const earthL = mesh(boxGeo(-1.75, -0.55, 0.18, 1.2, -0.25, 0.55), soil);
  earthL.name = 'earthL';
  const earthR = mesh(boxMir(-1.75, -0.55, 0.18, 1.2, -0.25, 0.55), soil);
  earthR.name = 'earthR';
  const wellBack = mesh(boxGeo(-0.55, 0.55, 0.18, 1.2, -0.25, -0.15), paint(0x5a5048));
  wellBack.name = 'wellBack';
  // 우물 물: 부피(두레박이 또렷이 비치게 옅게)와 물 면(얇은 판, 이름표 대상)
  const wellBody = mesh(boxGeo(-0.548, 0.548, 0.182, 0.556, -0.148, 0.54), clearMat(0x1478e0, 0.28));
  wellBody.name = 'wellWaterBody';
  wellBody.castShadow = false;
  setMM(wellBody, { kind: 'arrow' });
  g.add(wellBody);
  const wellWater = mesh(boxGeo(-0.548, 0.548, 0.556, 0.56, -0.148, 0.54), clearMat(0x3a9cf0, 0.62));
  wellWater.name = 'wellWater';
  wellWater.castShadow = false;
  g.add(earthL, earthR, wellBack, wellWater);

  // ── 기둥 둘 · 들보 · 지붕 둘 ──
  const postMat = wood(0x4e3420);
  const postL = mesh(boxGeo(-1.3, -1.2, 1.2, 2.98, -0.1, 0.4), postMat);
  postL.name = 'postL';
  const postR = mesh(boxMir(-1.3, -1.2, 1.2, 2.98, -0.1, 0.4), postMat);
  postR.name = 'postR';
  const beam = mesh(boxGeo(-1.32, 1.32, 2.98, 3.06, -0.1, 0.4), postMat);
  beam.name = 'beam';
  const roofPts: V2[] = [
    [-1.45, 3.036],
    [0, 3.23],
    [0, 3.28],
    [-1.45, 3.086]
  ];
  const roofGeoL = extrude(shapeFrom(roofPts), 0.6);
  roofGeoL.translate(0, 0, 0.15);
  const roofGeoR = extrude(shapeFrom(roofPts.map(([x, y]): V2 => [-x, y]).reverse()), 0.6);
  roofGeoR.translate(0, 0, 0.15);
  const roofMat = paint(0x8a3a2a);
  const roofL = mesh(roofGeoL, roofMat);
  roofL.name = 'roofL';
  const roofR = mesh(roofGeoR, roofMat);
  roofR.name = 'roofR';
  // 박공 판: 들보와 두 지붕 사이를 막는다
  const gable = mesh(zPlate([[-1.26, 3.06], [1.26, 3.06], [0, 3.231]], -0.06, -0.02), wood(0xa87848));
  gable.name = 'gable';
  g.add(postL, postR, beam, roofL, roofR, gable);

  // ── 띠쇠 둘(들보 밑면에 붙음) · 도르래 축 ──
  // 도르래 허브(앞뒤 ±0.06) 바깥에 두고 축 구멍을 뚫는다
  const strap: V2[] = [[-0.04, 2.6], [0.04, 2.6], [0.04, 2.98], [-0.04, 2.98]];
  const strapHole = { c: [0, YC] as V2, r: 0.026 };
  const hanger = mesh(merge([zPlate(strap, 0.063, 0.083, strapHole), zPlate(strap, 0.217, 0.237, strapHole)]), darkSteel());
  hanger.name = 'hanger';
  const axleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.2, 24);
  axleGeo.rotateX(Math.PI / 2);
  axleGeo.translate(0, YC, ZC);
  const axle = mesh(axleGeo, steel());
  axle.name = 'axle';
  g.add(hanger, axle);

  // ── 도르래(rotation.z = −θ) ──
  // 키트 V홈은 줄(지름 0.028)보다 좁아 줄이 테 위에 얹혀 보이므로 턱 있는 둥근 홈을 쓴다(459 와 같은 방식):
  // 홈 바닥 0.2376, 줄 중심 0.2516(설계표 그대로), 바깥 턱 0.2856
  const wheel = pulley(0.2456, { width: 0.06, spokes: 6, hub: 0.026 });
  wheel.name = 'pulley';
  wheel.position.set(0, YC, ZC);
  g.add(wheel);

  // ── 줄(밝은 삼베색) ──
  const rope = new Rope(0.014);
  rope.group.name = 'rope';
  g.add(rope.group);
  // 줄 양 끝 표시(연결 검사용) — 실제 줄 경로의 첫 점·끝 점
  const ropeEndL = new THREE.Object3D();
  ropeEndL.name = 'ropeEndL';
  const ropeEndR = new THREE.Object3D();
  ropeEndR.name = 'ropeEndR';
  g.add(ropeEndL, ropeEndR);
  const ropeColor = (): void => {
    const s = rope.group.children[0];
    if (s instanceof THREE.Mesh) (s.material as THREE.MeshStandardMaterial).color.set(0xeadcb0);
  };

  // ── 두레박 둘 ──
  const barrelMat = wood(0xc8863a);
  const bodyProfile: V2[] = [
    [0, -0.3],
    [0.125, -0.3],
    [0.145, -0.05],
    [0.13, -0.05],
    [0.11, -0.28],
    [0, -0.28]
  ];
  const bailPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = (-90 + (180 * i) / 24) * DEG;
    bailPts.push(v(0.15 * Math.sin(u), -0.06 + 0.06 * Math.cos(u), 0));
  }
  const bailCurve = new THREE.CatmullRomCurve3(bailPts);
  const pinGeo = (sx: number): THREE.BufferGeometry => new THREE.SphereGeometry(0.013, 12, 8).translate(0.15 * sx, -0.06, 0);

  const mkBucket = (side: 'L' | 'R'): { grp: THREE.Group; water: THREE.Mesh } => {
    const sx = side === 'L' ? -1 : 1; // 바깥 쪽 부호
    const grp = new THREE.Group();
    grp.name = 'bucket' + side;
    const body = mesh(lathe(bodyProfile, 64), barrelMat);
    body.name = 'bucketBody' + side;
    const hoopA = mesh(lathe(tubeProfile(0.128, 0.137, -0.26, -0.24), 64), darkSteel());
    hoopA.name = 'hoops';
    const hoopB = mesh(lathe(tubeProfile(0.139, 0.149, -0.1, -0.08), 64), darkSteel());
    hoopB.name = 'hoops';
    const bail = mesh(merge([new THREE.TubeGeometry(bailCurve, 32, 0.008, 8, false), pinGeo(1), pinGeo(-1)]), steel());
    bail.name = 'bail';
    const earGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 16);
    earGeo.rotateX(Math.PI / 2);
    earGeo.translate(sx * 0.155, -0.04, 0);
    const ear = mesh(earGeo, steel());
    ear.name = 'ear' + side;
    const bracket = mesh(sx < 0 ? boxGeo(-0.16, -0.135, -0.06, -0.03, -0.015, 0.015) : boxGeo(0.135, 0.16, -0.06, -0.03, -0.015, 0.015), steel());
    bracket.name = 'earBracket' + side;
    const water = mesh(waterGeo458(), clearMat(0x1478e0, 0.85));
    water.name = 'water' + side;
    water.castShadow = false;
    grp.add(body, hoopA, hoopB, bail, ear, bracket, water);
    grp.position.set(sx * R, 1, ZC);
    return { grp, water };
  };
  const bL = mkBucket('L');
  const bR = mkBucket('R');
  g.add(bL.grp, bR.grp);

  // ── 기울이는 걸이 둘 ──
  const railMat = darkSteel();
  const railL = mesh(merge([boxGeo(-1.2, -0.25, 1.8546, 1.8846, -0.065, -0.035), boxGeo(-1.2, -0.25, 1.8546, 1.8846, 0.335, 0.365)]), railMat);
  railL.name = 'railL';
  const railR = mesh(merge([boxMir(-1.2, -0.25, 1.8546, 1.8846, -0.065, -0.035), boxMir(-1.2, -0.25, 1.8546, 1.8846, 0.335, 0.365)]), railMat);
  railR.name = 'railR';
  g.add(railL, railR);

  // ── 물받이 통 둘 · 통 물 둘 ──
  const troughMat = wood(0xd0a060);
  const troughGeo = (m: typeof boxGeo): THREE.BufferGeometry =>
    merge([
      m(-1.08, -0.58, 1.2, 1.23, -0.05, 0.35),
      m(-1.08, -1.05, 1.23, 1.48, -0.05, 0.35),
      m(-0.61, -0.58, 1.23, 1.48, -0.05, 0.35),
      m(-1.05, -0.61, 1.23, 1.48, -0.05, -0.02),
      m(-1.05, -0.61, 1.23, 1.48, 0.32, 0.35)
    ]);
  const troughL = mesh(troughGeo(boxGeo), troughMat);
  troughL.name = 'troughL';
  const troughR = mesh(troughGeo(boxMir), troughMat);
  troughR.name = 'troughR';
  const tWaterMat = clearMat(0x1478e0, 0.75);
  const troughWaterL = mesh(boxGeo(-1.048, -0.612, 1.232, 1.42, -0.018, 0.318), tWaterMat);
  troughWaterL.name = 'troughWaterL';
  troughWaterL.castShadow = false;
  const troughWaterR = mesh(boxMir(-1.048, -0.612, 1.232, 1.42, -0.018, 0.318), tWaterMat);
  troughWaterR.name = 'troughWaterR';
  troughWaterR.castShadow = false;
  g.add(troughL, troughR, troughWaterL, troughWaterR);

  // ── 물 입자: 쏟는 물 24 + 24, 차오르는 물 8 + 8 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const mkDot = (parent: THREE.Object3D): THREE.Mesh => {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    parent.add(m);
    return m;
  };
  const pourL = Array.from({ length: 24 }, () => mkDot(g));
  const pourR = Array.from({ length: 24 }, () => mkDot(g));
  const fillL = Array.from({ length: 8 }, () => mkDot(bL.grp));
  const fillR = Array.from({ length: 8 }, () => mkDot(bR.grp));

  // ── 흐름 화살표 둘 ──
  const flowUp = flowArrow458([v(-0.55, 0.9, 0.6), v(-0.55, 1.5, 0.6)], 0x2f7fd8);
  flowUp.name = 'flowUp';
  const flowPour = flowArrow458([v(-0.45, 2.1, 0.6), v(-0.75, 1.77, 0.6)], 0x2f7fd8);
  flowPour.name = 'flowPour';
  const flowUpR = flowArrow458([v(0.55, 0.9, 0.6), v(0.55, 1.5, 0.6)], 0x2f7fd8);
  flowUpR.name = 'flowUpR';
  const flowPourR = flowArrow458([v(0.45, 2.1, 0.6), v(0.75, 1.77, 0.6)], 0x2f7fd8);
  flowPourR.name = 'flowPourR';
  g.add(flowUp, flowPour, flowUpR, flowPourR);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('도르래', v(0.85, 2.95, 0.6)), 'pulley'),
    leaderTo(tag('줄', v(0.75, 2.15, 0.6)), 'rope'),
    leaderTo(tag('왼쪽 두레박', v(-1.25, 1.0, 0.75)), 'bucketBodyL'),
    leaderTo(tag('오른쪽 두레박', v(1.45, 1.2, 0.7)), 'bucketBodyR'),
    leaderTo(tag('우물 물', v(-1.05, 0.45, 0.75)), 'wellWater'),
    leaderTo(tag('물받이 통', v(-1.55, 1.6, 0.6)), 'troughL'),
    leaderTo(tag('기울이는 걸이', v(-1.4, 2.1, 0.6)), 'railL'),
    leaderTo(tag('틀', v(1.6, 2.6, 0.6)), 'postR')
  );

  /** 쏟는 물 한 줄 — 나온 때 te 기준(왼쪽 side −1, 오른쪽 +1: 주기를 4 초 민 같은 식, x 부호만 반대) */
  const pour = (dots: THREE.Mesh[], side: -1 | 1): void => {
    dots.forEach((m, idx) => {
      const k = Math.floor(idx / 8);
      const j = idx % 8;
      const tau = 0.32 * frac(j / 8 + k / 24 + t / 0.32);
      const te = t - tau;
      const tcE = (((te + (side < 0 ? 0 : 4)) % 8) + 8) % 8;
      const ph = pL458(tcE); // 그때 그쪽 고리 높이
      const pe = psi458(ph);
      // 입술 = 고리 기준 (바깥 −0.13, −0.05) 을 ψ 만큼 돌린 자리(왼쪽 반시계, 오른쪽은 x 부호만 반대)
      const lipX = side < 0 ? -R + (-0.13 * Math.cos(pe) + 0.05 * Math.sin(pe)) : R + (0.13 * Math.cos(pe) - 0.05 * Math.sin(pe));
      const lipY = ph + (-0.13 * Math.sin(pe) - 0.05 * Math.cos(pe));
      const x = lipX + side * 1.4 * tau;
      const y = lipY - 4.9 * tau * tau;
      m.position.set(x, y, ZC + (k - 1) * 0.08);
      m.visible = tcE >= K458.POUR_FROM && tcE < K458.POUR_TO && y > 1.42;
    });
  };

  /** 차오르는 물(그룹 좌표) — 통 테가 우물 물 아래로 들어간 뒤 0.6 초 */
  const fill = (dots: THREE.Mesh[], tcB: number, a: number): void => {
    const on = tcB >= K458.T_IN && tcB < K458.T_IN + 0.6;
    const yw = surf458(0, a, 0);
    dots.forEach((m, j) => {
      m.visible = on;
      const f = frac(j / 8 + t / 0.4);
      m.position.set(-0.09 + 0.06 * (j % 4), -0.05 - (-0.05 - yw) * f, j < 4 ? -0.05 : 0.05);
    });
  };

  const apply = (): void => {
    cur = state458(t);
    wheel.rotation.z = -cur.theta;
    bL.grp.position.y = cur.pl;
    bR.grp.position.y = cur.pr;
    bL.grp.rotation.z = cur.psiL;
    bR.grp.rotation.z = -cur.psiR;
    const ropePts = ropeAround({ p: [-R, cur.pl], w: ZC }, [{ c: [0, YC], r: R, ccw: false, w: ZC }], { p: [R, cur.pr], w: ZC });
    rope.setPath(ropePts);
    ropeEndL.position.copy(ropePts[0]!);
    ropeEndR.position.copy(ropePts[ropePts.length - 1]!);
    ropeColor();
    bucketWater458(bL.water.geometry, cur.aL, cur.psiL, -1);
    bucketWater458(bR.water.geometry, cur.aR, cur.psiR, 1);
    bL.water.visible = cur.aL > 1e-5;
    bR.water.visible = cur.aR > 1e-5;
    // 흐름 화살표: 오르는 쪽과 쏟는 쪽만
    const tcR = (cur.tc + 4) % 8;
    flowUp.visible = cur.tc < 2.4;
    flowUpR.visible = tcR < 2.4;
    flowPour.visible = cur.tc >= K458.POUR_FROM && cur.tc < K458.POUR_TO;
    flowPourR.visible = tcR >= K458.POUR_FROM && tcR < K458.POUR_TO;
    pour(pourL, -1);
    pour(pourR, 1);
    fill(fillL, cur.tc, cur.aL);
    fill(fillR, (cur.tc + 4) % 8, cur.aR);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const rising = cur.tc < 3.6 || cur.tc >= 7.6;
      return [
        { label: '도르래 각', value: deg(cur.theta).toFixed(0) + '°' },
        { label: '올라가는 쪽', value: rising ? '왼쪽 두레박' : '오른쪽 두레박' },
        { label: '두레박 기울기', value: deg(Math.max(cur.psiL, cur.psiR)).toFixed(0) + '°' },
        { label: '메모', value: '빈 두레박을 끌어내리면 줄이 도르래를 넘어 반대쪽 찬 두레박이 올라온다' },
        { label: '메모', value: '올라온 두레박의 귀 막대가 걸이 밑에 걸려 두레박이 바깥으로 기울며 물받이 통에 물을 쏟는다(판화에 없는 보충 장치)' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [0, 1.85, 6.9], target: [0, 1.72, 0.15] }
  };
}
