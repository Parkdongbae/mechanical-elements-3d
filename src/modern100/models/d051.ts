// 051 잠수함의 물탱크 — 물의 양이 무게를 바꾸고, 뜨는 힘과의 차이가 잠수정을 움직인다.
// 설계표 docs/modern100-sheets/051.md · 식·적분표는 kit/k051.ts. 잘린 단면은 살구색 앞판, 탱크·관 길에는 앞판이 없다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { ghost, glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k051';

const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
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

/** 세로 힘 화살표(밑변이 원점, +y 로 길게). 길이는 매 프레임 scale 로 바꾼다. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.05, 0.09, 16), m);
  head.castShadow = shaft.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}

/** 캡슐(두 중심 cx±a, cy, 반지름 r)의 경로. cw 면 시계 방향(구멍용) */
function capsulePath(cx: number, cy: number, a: number, r: number, cw: boolean): THREE.Path {
  const p = new THREE.Path();
  if (cw) {
    p.absarc(cx + a, cy, r, Math.PI / 2, -Math.PI / 2, true);
    p.absarc(cx - a, cy, r, -Math.PI / 2, -Math.PI * 1.5, true);
  } else {
    p.absarc(cx + a, cy, r, -Math.PI / 2, Math.PI / 2, false);
    p.absarc(cx - a, cy, r, Math.PI / 2, Math.PI * 1.5, false);
  }
  p.closePath();
  return p;
}

export default function buildD051(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.4));

  // ───────────── 재질 ─────────────
  const matHull = paint(0xf2b619);
  const matCutHull = paint(0xe5aa38);
  const matCutFace = paint(CUT, { roughness: 0.6 });
  const matBack = paint(0x426d83);
  const matFoam = paint(0xf0c67a);
  const matHullFace = paint(0x7da9c0, { roughness: 0.6 });
  const matTube = paint(0x497c9d);
  const matSilver = paint(0xb9c6cf, { roughness: 0.35, metalness: 0.6 });
  const matGreen = paint(0x2f9e6b);
  const matBand = paint(0x789aa4);
  const matGate = paint(0xd84a42);
  const matTeal = paint(0x12958f);
  const matWater = paint(0x2386d8, { grain: false });
  const matSea = paint(0x4f9bc4, { grain: false });
  const matSand = paint(0xd6bd86, { grain: false });
  const matAir = paint(0xdbe9f0, { grain: false });

  // ───────────── 바다(세계에 고정) ─────────────
  const seaG = named(new THREE.Group(), 'sea');
  g.add(seaG);
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  seaG.add(named(mesh(boxGeo(-1.95, 1.95, 0.18, 2.55, -0.85, -0.8), matSea), 'seaBack'));
  seaG.add(named(mesh(boxGeo(-1.95, 1.95, 2.55, 3.2, -0.85, -0.8), matAir), 'airBack'));
  seaG.add(named(mesh(boxGeo(-1.95, 1.95, 0.18, 0.3, -0.8, 0.55), matSand), 'seaSand'));
  // 수면: 반투명 판. 0단계는 잠수정 앞까지, 1·2단계는 잘린 몸통 뒤까지만(단면을 가로지르지 않는다)
  const mkSurf = (name: string, z1: number): THREE.Mesh => {
    const m = named(mesh(boxGeo(-1.95, 1.95, 2.545, 2.555, -0.8, z1), ghost(0x8bd0ee, 0.35)), name);
    (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    m.renderOrder = 3;
    m.castShadow = m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    return m;
  };
  seaG.add(reg(mkSurf('waterTop0', 0.55), [0]));
  seaG.add(reg(mkSurf('waterTopCut', -0.41), [1, 2]));
  // 수면의 끝단(1·2단계, 단면 옆 하늘색 띠)
  for (const [x0, x1] of [[1.6, 1.95], [-1.95, -1.6]] as [number, number][]) {
    const e = named(mesh(boxGeo(x0, x1, 2.54, 2.56, -0.01, 0.01), paint(0x8bd0ee, { grain: false })), `waterEdge${x0 > 0 ? 'R' : 'L'}`);
    e.castShadow = e.receiveShadow = false;
    setMM(e, { kind: 'flow' });
    e.userData.noAO = true;
    seaG.add(reg(e, [1, 2]));
  }

  // ───────────── 잠수정(sub 의 y 가 몸통 가운데) ─────────────
  const sub = named(new THREE.Group(), 'sub');
  g.add(sub);
  const subWhole = named(new THREE.Group(), 'subWhole');
  sub.add(subWhole);

  // ───────────── 겉모습(0단계): 옆모습 윤곽을 통째로 압출(z −0.40~0.40, 모따기 없음) ─────────────
  const AH = K.AH;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-AH, -K.R);
  hullShape.lineTo(AH, -K.R);
  hullShape.absarc(AH, 0, K.R, -Math.PI / 2, Math.PI / 2, false);
  hullShape.lineTo(-AH, K.R);
  hullShape.absarc(-AH, 0, K.R, Math.PI / 2, Math.PI * 1.5, false);
  hullShape.closePath();
  subWhole.add(named(mesh(extrude(hullShape, 0.8), matHull), 'hull'));
  // 둥근 창 셋
  const matGlass = paint(0x214c67, { roughness: 0.25 });
  for (const [wx, nm] of [[-0.55, 'A'], [0, 'B'], [0.55, 'C']] as [number, string][]) {
    const dg = new THREE.CylinderGeometry(0.12, 0.12, 0.012, 28);
    dg.rotateX(Math.PI / 2);
    dg.translate(wx, 0, 0.406);
    subWhole.add(named(mesh(dg, matGlass), `window${nm}`));
    const ring = named(mesh(new THREE.RingGeometry(0.12, 0.15, 28), matSilver), `windowRing${nm}`);
    ring.position.set(wx, 0, 0.412);
    subWhole.add(ring);
  }
  // 수평 날개(0단계만)
  const fins = named(
    mesh(
      merge([boxGeo(0.88, 1.35, -0.1, -0.06, 0.4, 0.62), boxGeo(0.88, 1.35, -0.1, -0.06, -0.62, -0.4)]),
      paint(0x7190a2, { grain: false })
    ),
    'fins'
  );
  subWhole.add(fins);
  addTip('tipBody', subWhole, -0.95, 0.16, 0.401);
  addTip('tipFins', fins, 1.15, -0.08, 0.621);

  // ───────────── 위쪽 공기 마개 둘(경첩 (±0.79, 0.42), 항상 보임) ─────────────
  const mkLid = (sx: 1 | -1): THREE.Group => {
    const lid = named(new THREE.Group(), `airLid${sx > 0 ? 'R' : 'L'}`);
    lid.position.set(0.79 * sx, 0.42, 0);
    lid.add(named(mesh(boxGeo(sx > 0 ? 0 : -0.12, sx > 0 ? 0.12 : 0, 0, 0.03, -0.2, 0), matTeal), `airLid${sx > 0 ? 'R' : 'L'}Body`));
    if (sx > 0) addTip('tipLidR', lid, 0.07, 0.015, 0.001);
    sub.add(lid);
    return lid;
  };
  const lidR = mkLid(1);
  const lidL = mkLid(-1);

  const cutG = named(new THREE.Group(), 'cut');
  sub.add(cutG);

  // ───────────── 단면 조각: 몸 z −0.36~−0.004 + 앞판 z −0.004~0(구멍·관 길에는 앞판 없음) ─────────────
  const zMove = (geo: THREE.BufferGeometry, dz: number): THREE.BufferGeometry => {
    geo.translate(0, 0, dz);
    return geo;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number): THREE.Shape => shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const cutPiece = (name: string, shape: THREE.Shape, mat: THREE.Material, withFace = true): void => {
    const grp = named(new THREE.Group(), name);
    grp.add(named(mesh(zMove(extrude(shape, 0.356), -0.182), mat), `${name}Body`));
    if (withFace) {
      const f = named(mesh(zMove(extrude(shape, 0.004), -0.002), matCutFace), `${name}Face`);
      f.castShadow = false;
      f.receiveShadow = false;
      grp.add(f);
    }
    cutG.add(grp);
  };
  // 단면 조각은 그림자를 받지 않는다(얕은 각도의 벽에 그림자 얼룩이 생긴다)
  cutG.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) m.receiveShadow = false;
  });
  // 뒤판(온전한 윤곽, z −0.40~−0.36)
  cutG.add(named(mesh(zMove(extrude(hullShape, 0.04), -0.38), matBack), 'hullBack'));
  // 양 끝 반원판(코 조각)
  const capShape = (sx: 1 | -1): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(sx * AH, -K.R);
    s.absarc(sx * AH, 0, K.R, -Math.PI / 2, Math.PI / 2, sx < 0);
    s.closePath();
    return s;
  };
  cutPiece('endCapR', capShape(1), matCutHull);
  cutPiece('endCapL', capShape(-1), matCutHull);
  // 탱크 위벽(가운데 0.08 이 위 구멍)
  cutPiece('tankTopRa', rect(0.5, 0.36, 0.81, 0.42), matCutHull);
  cutPiece('tankTopRb', rect(0.89, 0.36, 1.15, 0.42), matCutHull);
  cutPiece('tankTopLa', rect(-0.81, 0.36, -0.5, 0.42), matCutHull);
  cutPiece('tankTopLb', rect(-1.15, 0.36, -0.89, 0.42), matCutHull);
  // 탱크 아랫벽(가운데 0.08 이 아래 구멍)
  cutPiece('tankBotRa', rect(0.5, -0.42, 0.82, -0.36), matCutHull);
  cutPiece('tankBotRb', rect(0.9, -0.42, 1.15, -0.36), matCutHull);
  cutPiece('tankBotLa', rect(-0.82, -0.42, -0.5, -0.36), matCutHull);
  cutPiece('tankBotLb', rect(-1.15, -0.42, -0.9, -0.36), matCutHull);
  // 가운데 몸통(뜨는 재료): 캡슐 구멍이 뚫린 판. 구멍은 0.246 로 압력 통(0.24)과 얇은 틈을 남긴다(깊이 다툼 방지)
  const midShape = (sx: 1 | -1): THREE.Shape => {
    const s = shapeFrom([[sx * -0.5, -0.42], [sx * 0.5, -0.42], [sx * 0.5, 0.23], [sx * -0.5, 0.23]]);
    s.holes.push(capsulePath(0, -0.07, 0.24, 0.246, true));
    return s;
  };
  cutPiece('middleLower', midShape(1), matFoam);
  cutPiece('middleLowerL', midShape(-1), matFoam);
  cutPiece('middleTop', rect(-0.5, 0.37, 0.5, 0.42), matFoam);
  // 갈벽(관이 지나는 틈 y 0.284~0.316 을 남김)
  cutPiece('bayWallRa', rect(0.46, 0.23, 0.5, 0.284), matFoam);
  cutPiece('bayWallRb', rect(0.46, 0.316, 0.5, 0.37), matFoam);
  cutPiece('bayWallLa', rect(-0.5, 0.23, -0.46, 0.284), matFoam);
  cutPiece('bayWallLb', rect(-0.5, 0.316, -0.46, 0.37), matFoam);
  // 압력을 견디는 통(캡슐 고리, 몸통 구멍과 맞닿음)
  const tubeShape = (sx: 1 | -1, rOut: number, rIn: number | null): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(sx * 0.24, -0.07, rOut, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(sx * -0.24, -0.07, rOut, Math.PI / 2, Math.PI * 1.5, false);
    s.closePath();
    if (rIn !== null) s.holes.push(capsulePath(0, -0.07, 0.24, rIn, true));
    return s;
  };
  cutPiece('pressureHull', tubeShape(1, 0.24, 0.18), matTube, false);
  {
    const f = named(mesh(zMove(extrude(tubeShape(1, 0.24, 0.18), 0.004), -0.002), matHullFace), 'pressureHullFace');
    f.castShadow = false;
    f.receiveShadow = false;
    cutG.add(f);
  }
  // 압축 공기 통(x축 캡슐)과 뒤받침
  const cylXGeo = (r: number, x0: number, x1: number, y: number, z: number, segs = 24): THREE.BufferGeometry => {
    const cg = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
    cg.rotateZ(-Math.PI / 2);
    cg.translate((x0 + x1) / 2, y, z);
    return cg;
  };
  cutG.add(
    named(
      mesh(
        merge([
          cylXGeo(0.055, -0.245, 0.245, 0.3, -0.06),
          new THREE.SphereGeometry(0.055, 20, 14).translate(-0.245, 0.3, -0.06),
          new THREE.SphereGeometry(0.055, 20, 14).translate(0.245, 0.3, -0.06)
        ]),
        matGreen
      ),
      'airBottle'
    )
  );
  cutG.add(
    named(mesh(merge([boxGeo(0.14, 0.18, 0.23, 0.37, -0.36, -0.113), boxGeo(-0.18, -0.14, 0.23, 0.37, -0.36, -0.113)]), matBand), 'bottleBands')
  );
  // 관(좌우, 앞뒤 4짝씩 — 관의 길이라 앞판 없음)
  const pipeParts: THREE.BufferGeometry[] = [];
  for (const sx of [1, -1] as const) {
    for (const [pa, pb] of [[0.3, 0.375], [0.415, 0.46]] as [number, number][]) {
      pipeParts.push(boxGeo(Math.min(sx * pa, sx * pb), Math.max(sx * pa, sx * pb), 0.27, 0.284, -0.12, 0));
      pipeParts.push(boxGeo(Math.min(sx * pa, sx * pb), Math.max(sx * pa, sx * pb), 0.316, 0.33, -0.12, 0));
    }
  }
  cutG.add(named(mesh(merge(pipeParts), matSilver), 'airPipe'));
  // 압축 공기 밸브(빨강 판, 열리면 +0.045)
  const mkGate = (sx: 1 | -1): THREE.Group => {
    const nm = `airGate${sx > 0 ? 'R' : 'L'}`;
    const gate = named(new THREE.Group(), nm);
    gate.add(named(mesh(boxGeo(sx > 0 ? 0.375 : -0.415, sx > 0 ? 0.415 : -0.375, 0.28, 0.32, -0.12, 0), matGate), `${nm}Body`));
    if (sx < 0) addTip('tipGateL', gate, -0.395, 0.3, 0.001);
    cutG.add(gate);
    return gate;
  };
  const gateR = mkGate(1);
  const gateL = mkGate(-1);
  // 탱크 속 물(높이 1의 상자를 scale.y 로 바꾼다)
  const tankWater = named(
    mesh(merge([boxGeo(0.5, 1.15, 0, 1, -0.36, -0.004), boxGeo(-1.15, -0.5, 0, 1, -0.36, -0.004)]), matWater),
    'tankWater'
  );
  tankWater.position.y = -0.36;
  tankWater.castShadow = false;
  tankWater.receiveShadow = false;
  setMM(tankWater, { kind: 'flow' });
  tankWater.userData.noAO = true;
  sub.add(tankWater);
  addTip('tipWaterL', tankWater, -0.82, 0.5, -0.003);
  // 단면 앞면 위의 지시선 끝
  addTip('tipTankL', cutG, -0.72, -0.12, 0.001);
  addTip('tipHole', cutG, 0.902, -0.39, 0.001);
  addTip('tipTube', cutG, 0, -0.28, 0.001);
  addTip('tipBottle', cutG, 0, 0.3, -0.0049);

  // ───────────── 흐름의 점(잠수정을 따라간다, 앞면 z 0.02, 깊이 검사 켬) ─────────────
  const mkDots = (name: string, color: number, r: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), paint(color, { grain: false }), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    sub.add(im);
    return im;
  };
  const dotsWater = mkDots('dotsWater', 0x0b2f7a, 0.026, 14);
  const dotsAir = mkDots('dotsAir', 0xeef9ff, 0.022, 24);
  const dotsComp = mkDots('dotsComp', 0x7dffb0, 0.022, 12);
  const tmpM = new THREE.Matrix4();
  /** 오른쪽 탱크의 점 i 와, x 부호만 바꾼 왼쪽 탱크의 점(뒤쪽 절반 번호)을 함께 놓는다 */
  const putDot = (d: THREE.InstancedMesh, i: number, x: number, y: number, s: number): void => {
    const sc = s > 0.002 ? s : 0;
    tmpM.makeScale(sc, sc, sc);
    tmpM.setPosition(x, y, 0.02);
    d.setMatrixAt(i, tmpM);
    tmpM.setPosition(-x, y, 0.02);
    d.setMatrixAt(i + d.count / 2, tmpM);
  };
  const AIR_PTS: [number, number][] = [
    [0.72, 0.3],
    [0.85, 0.33],
    [0.85, 0.42],
    [0.85, 0.72]
  ];
  const COMP_PTS: [number, number][] = [
    [0.3, 0.3],
    [0.56, 0.3],
    [0.62, 0.26]
  ];
  const pathLen = (pts: [number, number][]): number => {
    let L = 0;
    for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
    return L;
  };
  const pathAt = (pts: [number, number][], d: number, out: [number, number]): void => {
    let rest = Math.max(0, d);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const L = Math.hypot(bx - ax, by - ay);
      if (rest <= L || i === pts.length - 2) {
        const u = Math.max(0, Math.min(1, rest / L));
        out[0] = ax + (bx - ax) * u;
        out[1] = ay + (by - ay) * u;
        return;
      }
      rest -= L;
    }
  };
  const AIR_IN = pathLen(AIR_PTS.slice(0, 3));
  const AIR_LEN = pathLen(AIR_PTS);
  const COMP_LEN = pathLen(COMP_PTS);
  const pp: [number, number] = [0, 0];
  const hideY = -10;
  const placeDots = (c: number): void => {
    const waterTop = -0.36 + 0.72 * cur.f;
    const active = K.waterActive(c);
    const yE = -0.36 + Math.min(0.12, 0.36 * cur.f);
    for (let i = 0; i < 7; i++) {
      const d = 0.07 * (i + frac(12 * cur.f));
      putDot(dotsWater, i, 0.86, -0.72 + d, -0.72 + d <= yE ? active : 0);
    }
    const nAir = 12 * K.S((c - 0.8) / 2.2);
    for (let i = 0; i < 12; i++) {
      const d = 0.07 * i;
      let sc = Math.max(0, Math.min(1, nAir - i));
      if (sc > 0) {
        pathAt(AIR_PTS, d, pp);
        if (d >= AIR_LEN - 0.0005) sc = 0;
        else if (d < AIR_IN && pp[1] <= waterTop) sc = 0;
        sc *= cur.vent; // 위 마개가 닫히면 흐르지 않으므로 숨긴다
      }
      putDot(dotsAir, i, sc > 0 ? pp[0] : 0, sc > 0 ? pp[1] : hideY, sc);
    }
    const mComp = frac(12 * K.S((c - 5.0) / 2.6));
    for (let i = 0; i < 6; i++) {
      const d = 0.065 * (i + mComp) - 0.003;
      if (d < 0 || d > COMP_LEN - 0.0005) {
        putDot(dotsComp, i, 0, hideY, 0);
        continue;
      }
      pathAt(COMP_PTS, d, pp);
      // 공기 밸브가 닫히면 숨긴다. 좁은 관(반폭 0.016) 안에서는 작게, 탱크 안에서는 크게
      const sc = cur.gate * (pp[0] < 0.5 ? 0.64 : 1);
      putDot(dotsComp, i, pp[0], pp[1], sc);
    }
    dotsWater.instanceMatrix.needsUpdate = true;
    dotsAir.instanceMatrix.needsUpdate = true;
    dotsComp.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 힘 화살표(깊이 검사를 끄고 나중에 그린다) ─────────────
  const arrLift = makeArrow('arrLift', 0x2f7fd8);
  const arrWeight = makeArrow('arrWeight', 0xf08c1e);
  const arrDiff = makeArrow('arrDiff', 0xd95594);
  const arrDrag = makeArrow('arrDrag', 0x12958e);
  const setArrow = (a: { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh }, x: number, base: number, len: number, up: boolean, z: number): void => {
    a.grp.position.set(x, base, z);
    a.grp.rotation.z = up ? 0 : Math.PI;
    a.shaft.scale.y = Math.max(0.01, len - 0.09);
    a.head.position.y = len - 0.045;
  };
  for (const a of [arrLift, arrWeight, arrDiff, arrDrag]) sub.add(a.grp);

  // ───────────── 이름표(sub 를 따라간다) ─────────────
  interface TagDef {
    stage: number;
    text: string;
    target: string | null;
    k: number;
    px: number;
    py: number;
    pz: number;
    dyn?: 'lift' | 'weight' | 'diff' | 'drag';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '잠수정 몸통', target: 'tipBody', k: 0.8, px: -0.95, py: 0.62, pz: 0.4 },
    { stage: 0, text: '수평 날개', target: 'tipFins', k: 0.8, px: 1.05, py: -0.62, pz: 0.5 },
    { stage: 0, text: '뜨는 힘', target: null, k: 0.8, px: 0.38, py: 0, pz: 0.45, dyn: 'lift' },
    { stage: 0, text: '무게', target: null, k: 0.8, px: 0.28, py: 0, pz: 0.45, dyn: 'weight' },
    { stage: 1, text: '물탱크', target: 'tipTankL', k: 0.78, px: -1.1, py: -0.64, pz: 0.2 },
    { stage: 1, text: '위쪽 공기 마개', target: 'tipLidR', k: 0.78, px: 1.0, py: 0.8, pz: 0.2 },
    { stage: 1, text: '아래 물 구멍', target: 'tipHole', k: 0.78, px: 1.36, py: -0.64, pz: 0.2 },
    { stage: 1, text: '압축 공기 통', target: 'tipBottle', k: 0.78, px: 0.05, py: 0.62, pz: 0.2 },
    { stage: 1, text: '압축 공기 밸브', target: 'tipGateL', k: 0.78, px: -0.85, py: 0.8, pz: 0.2 },
    { stage: 1, text: '압력을 견디는 통', target: 'tipTube', k: 0.72, px: -0.02, py: -0.64, pz: 0.2 },
    { stage: 2, text: '탱크 속 물', target: 'tipWaterL', k: 0.78, px: -1.1, py: 0.62, pz: 0.2 },
    { stage: 2, text: '뜨는 힘', target: null, k: 0.78, px: 0.36, py: 0, pz: 0.2, dyn: 'lift' },
    { stage: 2, text: '무게', target: null, k: 0.78, px: 0.28, py: 0, pz: 0.2, dyn: 'weight' },
    { stage: 2, text: '두 힘의 차이', target: null, k: 0.78, px: 1.22, py: 0, pz: 0.2, dyn: 'diff' },
    { stage: 2, text: '물의 저항', target: null, k: 0.78, px: 1.22, py: 0, pz: 0.2, dyn: 'drag' }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  sub.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    sub.add(w);
    wraps.push(w);
  }






  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const ctl = { water: 70 };
  // 자동↔조작 이음(실제 시계 0.5초, smoothstep)
  const nowS = (): number => performance.now() / 1000;
  let bFrom = 0;
  let bTo = 0;
  let bT0 = -10;
  const blendNow = (): number => {
    const u = Math.min(1, Math.max(0, (nowS() - bT0) / 0.5));
    return bFrom + (bTo - bFrom) * u * u * (3 - 2 * u);
  };
  const blendTo = (x: number): void => {
    if (x === bTo) return;
    bFrom = blendNow();
    bTo = x;
    bT0 = nowS();
  };
  const pose = { y: 2.361, v: 0, f: 0 };
  const cur = { y: pose.y, v: 0, f: 0, B: K.DRY, W: K.DRY, drag: 0, vent: 0, gate: 0 };

  const apply = (): void => {
    const held = manual;
    // 자동 ↔ 조작은 0.5초 동안 부드럽게 잇는다(자리·물 높이·마개·밸브·힘을 같은 비율로 섞는다)
    const wm = blendNow();
    const mixing = held || wm > 0.0001;
    K.poseAt(tm, pose);
    const c = K.mod15(tm);
    const aF = pose.f;
    const aY = pose.y;
    const aV = pose.v;
    const aVent = K.ventOpen(c);
    const aGate = K.gateOpen(c);
    const aB = K.below(K.YS - aY);
    const aDrag = K.dragF(aY, aV);
    if (mixing) {
      const mx = (a: number, h: number): number => a + (h - a) * wm;
      cur.f = mx(aF, ctl.water / 100);
      cur.y = mx(aY, 1.6);
      cur.v = mx(aV, 0);
      cur.vent = mx(aVent, 0);
      cur.gate = mx(aGate, 0);
      cur.B = mx(aB, K.AREA);
      cur.drag = mx(aDrag, 0);
    } else {
      cur.f = aF;
      cur.y = aY;
      cur.v = aV;
      cur.vent = aVent;
      cur.gate = aGate;
      cur.B = aB;
      cur.drag = aDrag;
    }
    cur.W = K.weightOf(cur.f);
    sub.position.y = cur.y;
    lidR.rotation.z = (Math.PI / 2) * cur.vent;
    lidL.rotation.z = (-Math.PI / 2) * cur.vent;
    gateR.position.y = 0.045 * cur.gate;
    gateL.position.y = 0.045 * cur.gate;
    tankWater.visible = stage >= 1 && cur.f >= 0.003;
    tankWater.scale.y = Math.max(0.0005, 0.72 * cur.f);
    // 흐름의 점(1단계만)
    const showDots = stage === 1 && wm < 0.5; // 조작 중에는 마개·밸브가 닫혀 물길이 흐르지 않는다
    dotsWater.visible = showDots;
    dotsAir.visible = showDots;
    dotsComp.visible = showDots;
    if (showDots) placeDots(K.mod15(tm));
    // 힘 화살표(0·2단계, 2단계는 앞에)
    const zA = stage === 2 ? 0.2 : 0.45;
    arrLift.grp.visible = stage !== 1;
    arrWeight.grp.visible = stage !== 1;
    setArrow(arrLift, 0, 0.02, 0.26 * cur.B, true, zA);
    setArrow(arrWeight, 0, -0.06, 0.26 * cur.W, false, zA);
    arrDiff.grp.visible = stage === 2 && Math.abs(cur.B - cur.W) > 0.1;
    setArrow(arrDiff, 1.3, 0, 0.8 * Math.abs(cur.B - cur.W), cur.B >= cur.W, 0.2);
    arrDrag.grp.visible = stage === 2 && Math.abs(cur.drag) > 0.1;
    setArrow(arrDrag, 1.46, 0, 0.8 * Math.abs(cur.drag), cur.drag >= 0, 0.2);
    // 이름표(움직이는 힘 이름표는 화살표 끝을 따라간다)
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      let vis = td.stage === stage;
      let py = td.py;
      if (td.dyn === 'lift') py = 0.02 + 0.26 * cur.B;
      else if (td.dyn === 'weight') py = -0.06 - 0.26 * cur.W;
      else if (td.dyn === 'diff') {
        py = 0.8 * (cur.B - cur.W) + Math.sign(cur.B - cur.W) * 0.12;
        vis = vis && Math.abs(cur.B - cur.W) > 0.1;
      } else if (td.dyn === 'drag') {
        py = 0.8 * cur.drag + Math.sign(cur.drag) * 0.12;
        vis = vis && Math.abs(cur.drag) > 0.1;
      } else if (td.target === 'tipWaterL') vis = vis && cur.f >= 0.02;
      w.visible = vis;
      w.position.set(td.px, py, td.pz);
    }
  };
  apply();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    subWhole.visible = stage === 0;
    cutG.visible = stage >= 1;
    apply();
  };
  setStage(0);

  const 원리 = [
    '물을 채우면 겉 크기는 그대로인데 무거워져요. 완전히 잠기면 뜨는 힘은 같지만, 떠오르며 몸통이 물 밖으로 나오면 작아져요. 무게와 같아지면 물 위에서 멈춰요.',
    '마개를 열면 바깥의 물이 공기를 밀어내며 들어와요. 마개를 닫고 압축 공기를 넣으면 물이 아래 구멍으로 나가요. 깊은 곳에서는 바깥 물의 압력보다 높은 공기가 필요해요.',
    '70%에서 두 힘이 같아요. 멈춘 채 놓으면 그대로 있지만, 가라앉거나 떠오르던 중이면 물이 막아 느려질 때까지 더 움직여요. 물의 양은 깊이를 정하지 않아요.'
  ];

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const held = manual;
    out.push({ label: '탱크의 물', value: `${Math.round(100 * cur.f)}%` });
    out.push({ label: '무게(완전히 잠겼을 때 뜨는 힘 = 100%)', value: `${Math.round((100 * cur.W) / K.AREA)}%` });
    out.push({ label: '뜨는 힘(완전히 잠겼을 때 = 100%)', value: `${Math.round((100 * cur.B) / K.AREA)}%` });
    if (stage === 2) out.push({ label: '힘의 차이(뜨는 힘 − 무게)', value: `${Math.round((100 * (cur.B - cur.W)) / K.AREA)}%` });
    out.push({
      label: '움직임',
      value: held ? '붙잡아 두고 견줌' : Math.abs(cur.v) < 0.015 ? '거의 멈춤' : cur.v > 0 ? '떠오르는 중' : '가라앉는 중'
    });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '물탱크를 크게 만들고 움직임을 느리게 그렸어요. 실제 큰 탱크는 보통 가득 채우고, 작은 탱크로 무게를 맞춰요. 탱크는 앞뒤나 양옆에 있어요.' });
    out.push({ label: '메모', value: '두꺼운 안쪽 통은 깊은 물의 압력을 견뎌요. 바깥 껍데기와 물탱크에는 바깥 물의 압력이 전해져요. 공기의 압축과 다시 채우기는 뺐어요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '수평 날개는 앞으로 갈 때 물을 밀어 몸통의 방향을 바꿔요. 그래서 물탱크만으로 깊이를 조절하지 않아요.'
          : stage === 1
            ? '실제로는 올라오며 커진 공기가 물을 더 밀어낼 수 있어요. 마개와 관의 모양은 단순하게 바꿨어요.'
            : '조작할 때는 잠수정을 완전히 잠긴 곳에 붙잡아요. 자동에서 분홍과 청록 화살표의 길이가 같으면 일정한 빠르기로 움직여요. 이 둘은 다른 두 힘보다 약 3배 크게 그렸어요.'
    });
    if (held && stage !== 2) {
      out.push({
        label: '메모',
        value: '조작하는 동안은 잠수정을 완전히 잠긴 곳에 붙잡고 마개와 밸브를 닫아 두어요. 물의 양만 바뀌어 무게가 달라져요. 물이 드나드는 흐름은 자동 움직임에서 볼 수 있어요.'
      });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '가라앉고 떠오르기', hint: '무게와 뜨는 힘을 견주세요. 떠 있을 때는 몸통 일부가 물 밖에 있어요.', view: { pos: [0.45, 2.25, 5.35], target: [0, 1.6, 0] } },
      { id: 'tank', label: '물탱크의 물길', hint: '물이 들어올 때와 나갈 때, 위 마개와 초록 공기의 길이 어떻게 달라지는지 보세요.', view: { pos: [0, 1.95, 4.9], target: [0, 1.66, 0] } },
      { id: 'force', label: '힘 견주기', hint: '물의 양을 바꿔 보세요. 70%에서 두 힘이 같아요. 물의 양이 깊이를 정하지는 않아요.', view: { pos: [0, 1.85, 4.9], target: [0, 1.6, 0] } }
    ],
    setStage,
    controls: [{ id: 'water', label: '물탱크 속 물의 양', min: 0, max: 100, step: 5, value: 70, unit: '%' }],
    presets: [
      { label: '비우기', values: { water: 0 } },
      { label: '두 힘이 같게', values: { water: 70 } },
      { label: '가득', values: { water: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'water') return;
      manual = true;
      blendTo(1);
      ctl.water = Math.max(0, Math.min(100, value));
      apply();
    },
    resetControls(): void {
      manual = false;
      blendTo(0); // 돌아오는 동안은 마지막 조작 값에서 자동으로 섞여 간다
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.45, 2.25, 5.35], target: [0, 1.6, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
