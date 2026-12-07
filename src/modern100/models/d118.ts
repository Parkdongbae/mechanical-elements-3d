// 118 전자저울 — 접시는 알루미늄 막대 한쪽 끝에 얹혀 있고, 막대가 얇은 목 네 곳에서 휘면
// 목에 붙은 변형 게이지(금속 줄 무늬)의 저항이 바뀌어 회로가 무게를 숫자로 보여 준다.
// 설계표 docs/modern100-sheets/118.md · 식과 7획 표는 kit/k118.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 조작 「무게」는 모든 단계에서 걸리고(controlStage 없음) 정지 중에도 바로 바뀐다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, merge, mesh, roundedRect } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k118';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식) */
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

/** 꼭짓점의 처음 자리를 새겨 두고 매 프레임 고쳐 쓴다(막대·줄·게이지의 휨) */
interface Deform {
  attr: THREE.BufferAttribute;
  bx: Float32Array;
  by: Float32Array;
  bz: Float32Array;
}
function deformData(geo: THREE.BufferGeometry): Deform {
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = attr.count;
  const bx = new Float32Array(n);
  const by = new Float32Array(n);
  const bz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    bx[i] = attr.getX(i);
    by[i] = attr.getY(i);
    bz[i] = attr.getZ(i);
  }
  return { attr, bx, by, bz };
}
/** y = 처음 y − δ·w(x)(목 사이에서 직선, 왼쪽 목 왼쪽은 0, 오른쪽 목 오른쪽은 δ) */
function setBend(d: Deform, delta: number): void {
  for (let i = 0; i < d.bx.length; i++) d.attr.setY(i, d.by[i]! - delta * K.wOf(d.bx[i]!));
  d.attr.needsUpdate = true;
}

/** x 로 nx 칸 나눈 상자(휨 식이 목 자리 x 에서 꺾이도록 가운데 꼭짓점을 넣는다) */
function boxSeg(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, nx: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, nx, 1, 1);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
}

/** +x 방향 화살표(밑면이 0). setArrowLen 로 길이를 매 프레임 바꾼다. glow·깊이 검사·쓰기 끔·나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  sg.translate(0, 0.5, 0);
  sg.rotateZ(-Math.PI / 2);
  const shaft = mesh(sg, mat);
  const hg = new THREE.ConeGeometry(0.04, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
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
  return { grp, shaft, head };
}
function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.shaft.scale.x = l;
  a.head.position.x = l + 0.045;
}

/** 꺾은선 관(구부러진 곳마다 공 하나로 잇는다) */
function tubeGeo(pts: readonly (readonly [number, number, number])[], r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const d = new THREE.Vector3();
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    if (len < 1e-6) continue;
    const c = new THREE.CylinderGeometry(r, r, len, 10, 1, true);
    q.setFromUnitVectors(up, d.clone().normalize());
    c.applyQuaternion(q);
    c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    parts.push(c);
  }
  for (const p of pts) {
    const s = new THREE.SphereGeometry(r, 10, 8);
    s.translate(p[0], p[1], p[2]);
    parts.push(s);
  }
  return merge(parts);
}

export default function buildD118(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matBody = paint(0xdfe6ea);
  const matFeet = plastic(0x2b2f33);
  const matPanel = paint(0x1d2b3a, { roughness: 0.3 });
  const matSeg = glow(0xff6a3d, 0.9);
  const matFixed = paint(0x4d5a64);
  const matBeam = paint(0xc9d1d8, { metalness: 0.85, roughness: 0.32 });
  matBeam.side = THREE.DoubleSide; // 휜 막대의 구멍 안쪽 면이 비스듬히 보여도 비지 않게
  const matGaugeBase = paint(0xe8d27a, { roughness: 0.5 });
  const matFoil = paint(0xc98a4b, { metalness: 0.7, roughness: 0.35 });
  const matLeadRed = paint(0xd8503f, { roughness: 0.6 });
  const matLeadBlack = paint(0x2b2f33, { roughness: 0.6 });
  const matBoard = paint(0x2e7d4f, { roughness: 0.6 });
  const matChip = plastic(0x1d2329);
  const matPlate = paint(0xf4f6f7, { roughness: 0.35 });
  const matCut = paint(0xf2c79b, { roughness: 0.6 });
  const matItemA = paint(0x2f7fd8, { roughness: 0.45 });
  const matItemB = paint(0xf08c1e, { roughness: 0.45 });
  const matItemM = paint(0x8a96a0, { metalness: 0.4, roughness: 0.5 });

  // ───────────── 몸통: 다리·바닥 판·옆벽(앞벽 왼쪽은 속 보기 단계부터 숨긴다) ─────────────
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const leg = named(mesh(cylGeo('y', 0.08, 0.18, 0.21, sx * 1.4, sz * 1.0, 24), matFeet), `leg${1 + (sx < 0 ? 0 : 2) + (sz < 0 ? 0 : 1)}`);
    g.add(leg);
  }
  g.add(named(mesh(boxGeo(-1.6, 1.6, 0.21, 0.26, -1.2, 1.2), matBody), 'baseFloor'));
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.6, 1.6, 0.26, 0.52, -1.2, -1.14), // 뒷벽
          boxGeo(-1.6, -1.54, 0.26, 0.52, -1.14, 1.14), // 왼벽
          boxGeo(1.54, 1.6, 0.26, 0.52, -1.14, 1.14), // 오른벽
          boxGeo(0.6, 1.6, 0.26, 0.52, 1.14, 1.2) // 앞벽 오른쪽(표시창이 붙는다)
        ]),
        matBody
      ),
      'walls'
    )
  );
  const frontWallL = named(mesh(boxGeo(-1.6, 0.6, 0.26, 0.52, 1.14, 1.2), matBody), 'frontWallL');
  g.add(frontWallL);

  // ───────────── 표시창: 4자리 7획 숫자(앞자리 0 은 끈다) ─────────────
  const displayG = named(new THREE.Group(), 'display');
  g.add(displayG);
  displayG.add(named(mesh(boxGeo(0.8, 1.45, 0.3, 0.48, 1.2, 1.23), matPanel), 'displayPanel'));
  const SEG_BOX: Record<string, [number, number, boolean]> = {
    a: [0, 0.067, true],
    g: [0, 0, true],
    d: [0, -0.067, true],
    b: [0.047, 0.034, false],
    c: [0.047, -0.034, false],
    f: [-0.047, 0.034, false],
    e: [-0.047, -0.034, false]
  };
  const segBox = (s: string): THREE.BufferGeometry => {
    const [dx, dy, hz] = SEG_BOX[s]!;
    return hz
      ? boxGeo(dx - 0.04, dx + 0.04, dy - 0.007, dy + 0.007, -0.002, 0.002)
      : boxGeo(dx - 0.007, dx + 0.007, dy - 0.03, dy + 0.03, -0.002, 0.002);
  };
  const digitGeos: THREE.BufferGeometry[] = [];
  for (let d = 0; d < 10; d++) digitGeos.push(merge(K.SEG_OF[d]!.map(segBox)));
  const digitMeshes: THREE.Mesh[][] = [];
  for (let p = 0; p < 4; p++) {
    const row: THREE.Mesh[] = [];
    for (let d = 0; d < 10; d++) {
      const m = named(mesh(digitGeos[d]!, matSeg), `digit${p}_${d}`);
      m.position.set(K.DIGIT_X[p]!, 0.39, 1.233);
      m.visible = false;
      m.castShadow = false;
      m.receiveShadow = false;
      displayG.add(m);
      row.push(m);
    }
    digitMeshes.push(row);
  }

  // ───────────── 고정 받침(막대의 왼쪽 끝이 얹힌다) ─────────────
  const fixedBlock = named(mesh(boxGeo(-1.3, -0.9, 0.26, 0.36, -0.14, 0.14), matFixed), 'fixedBlock');
  g.add(fixedBlock);

  // ───────────── 무게 막대: 원 둘(r 0.07)과 그 사이 홈(y 0.43~0.49)을 뺀 판, z ±0.14 압출 ─────────────
  // 윗·아래 변에 목 x(−0.75·−0.05) 꼭짓점을 넣어 휨이 그 사이에서 직선이 되게 한다
  const beamShape = new THREE.Shape();
  beamShape.moveTo(-1.3, 0.36);
  beamShape.lineTo(-0.75, 0.36);
  beamShape.lineTo(-0.05, 0.36);
  beamShape.lineTo(0.5, 0.36);
  beamShape.lineTo(0.5, 0.56);
  beamShape.lineTo(-0.05, 0.56);
  beamShape.lineTo(-0.75, 0.56);
  beamShape.lineTo(-1.3, 0.56);
  beamShape.closePath();
  // 구멍 윤곽 하나: 왼쪽 원 위 → 홈 윗변 → 오른쪽 원 위·오른쪽·아래 → 홈 아랫변 → 왼쪽 원 아래·왼쪽(목 두께 0.56 − 0.53 = 0.03)
  const R = 0.07;
  const ANG = Math.asin(0.03 / R);
  const DX = R * Math.cos(ANG);
  const hole = new THREE.Path();
  hole.moveTo(-0.75 - DX, 0.49);
  hole.absarc(-0.75, 0.46, R, Math.PI - ANG, ANG, true);
  hole.lineTo(-0.05 - DX, 0.49);
  hole.absarc(-0.05, 0.46, R, Math.PI - ANG, -(Math.PI - ANG), true);
  hole.lineTo(-0.75 + DX, 0.43);
  hole.absarc(-0.75, 0.46, R, -ANG, -(Math.PI + ANG), true);
  beamShape.holes.push(hole);
  const beamGeo = extrude(beamShape, 0.28, 0, 40);
  const beam = named(mesh(beamGeo, matBeam), 'beam');
  g.add(beam);
  const beamBend = deformData(beamGeo);

  // ───────────── 변형 게이지 넷: 바탕(노랑) + 줄 6가닥·잇는 띠·끝 패드(구리) ─────────────
  // 꼭짓점마다 막대와 같은 휨 식을 쓰고, 줄무늬는 x 길이를 (1 ± e)배, z 굵기를 (1 ∓ 0.3e)배 한다
  interface Gauge {
    gx: number;
    sgn: number;
    base: Deform;
    foil: Deform;
  }
  const makeGauge = (gx: number, top: boolean, sgn: number, name: string): Gauge => {
    const yb0 = top ? 0.56 : 0.356;
    const yb1 = top ? 0.564 : 0.36;
    const yf0 = top ? 0.564 : 0.354;
    const yf1 = top ? 0.566 : 0.356;
    // 게이지 가운데(= 목 자리 x)에 꼭짓점을 둔다: 휨 식이 거기서 꺾여 막대 윗면에 꼭 붙는다
    const baseGeo = boxSeg(gx - 0.07, gx + 0.07, yb0, yb1, -0.055, 0.055, 2);
    const parts: THREE.BufferGeometry[] = [];
    const Z = [-0.04, -0.024, -0.008, 0.008, 0.024, 0.04];
    for (const z of Z) parts.push(boxSeg(gx - 0.05, gx + 0.05, yf0, yf1, z - 0.0035, z + 0.0035, 2));
    for (let i = 0; i < 5; i++) {
      const left = i % 2 === 1;
      parts.push(boxGeo(gx + (left ? -0.057 : 0.05), gx + (left ? -0.05 : 0.057), yf0, yf1, Z[i]! - 0.0035, Z[i + 1]! + 0.0035));
    }
    // 끝 패드 둘(.02×.02): 줄이 6가닥(짝수)이라 첫 줄과 끝 줄의 남은 끝이 모두 왼쪽이다
    parts.push(boxGeo(gx - 0.07, gx - 0.05, yf0, yf1, -0.05, -0.03));
    parts.push(boxGeo(gx - 0.07, gx - 0.05, yf0, yf1, 0.03, 0.05));
    const foilGeo = merge(parts);
    g.add(named(mesh(baseGeo, matGaugeBase), `${name}Base`), named(mesh(foilGeo, matFoil), `${name}Foil`));
    return { gx, sgn, base: deformData(baseGeo), foil: deformData(foilGeo) };
  };
  // 위 왼쪽·아래 오른쪽은 늘어나고(+), 위 오른쪽·아래 왼쪽은 줄어든다(−)
  const gauges = [makeGauge(-0.75, true, 1, 'gaugeTL'), makeGauge(-0.05, true, -1, 'gaugeTR'), makeGauge(-0.75, false, -1, 'gaugeBL'), makeGauge(-0.05, false, 1, 'gaugeBR')];
  const setGauge = (gg: Gauge, delta: number, e: number): void => {
    const sx = 1 + gg.sgn * e;
    const sz = 1 - 0.3 * gg.sgn * e;
    const f = gg.foil;
    for (let i = 0; i < f.bx.length; i++) {
      const x = gg.gx + (f.bx[i]! - gg.gx) * sx;
      f.attr.setXYZ(i, x, f.by[i]! - delta * K.wOf(x), f.bz[i]! * sz);
    }
    f.attr.needsUpdate = true;
    setBend(gg.base, delta);
  };

  // ───────────── 게이지 줄: 윗면의 납작한 띠(위 왼쪽 게이지 → z +0.09 빨강, 위 오른쪽 게이지 → z −0.09 검정) ─────────────
  // 게이지 왼쪽 끝 패드 밑에서 띠로 나와 막대 왼쪽 끝까지, 그다음은 관으로 바닥을 따라 회로판 옆면까지 간다
  const leadRedGeo = merge([boxGeo(-1.3, -0.8, 0.56, 0.563, 0.084, 0.096), boxGeo(-0.82, -0.8, 0.56, 0.5635, 0.04, 0.09)]);
  // 검정 띠는 왼쪽 목(x −0.75)에서 나눈다: 휨 식이 거기서 꺾이므로 꼭짓점이 없으면 띠가 통째로 기울어 막대에 박힌다
  const leadBlackGeo = merge([
    boxGeo(-1.3, -0.75, 0.56, 0.563, -0.096, -0.084),
    boxGeo(-0.75, -0.1, 0.56, 0.563, -0.096, -0.084),
    boxGeo(-0.12, -0.1, 0.56, 0.5635, -0.09, -0.04)
  ]);
  g.add(named(mesh(leadRedGeo, matLeadRed), 'leadRed'), named(mesh(leadBlackGeo, matLeadBlack), 'leadBlack'));
  const leadBends = [deformData(leadRedGeo), deformData(leadBlackGeo)];
  // 막대 왼쪽 끝(−1.30) 바깥으로 내려와 바닥판(0.26) 위를 지나고, 고정 받침(z ±0.14)을 비켜 회로판(x 0.75 옆면)에 꽂힌다
  const leadTube = (sigma: number, endZ: number, mat: THREE.Material, name: string): THREE.Mesh =>
    named(
      mesh(
        tubeGeo(
          [
            [-1.305, 0.557, sigma * 0.09],
            [-1.36, 0.45, sigma * 0.09],
            [-1.36, 0.268, sigma * 0.09],
            [-1.36, 0.268, sigma * 0.175],
            [-0.86, 0.268, sigma * 0.175],
            [0.75, 0.268, endZ]
          ],
          0.006
        ),
        mat
      ),
      name
    );
  g.add(leadTube(1, -0.21, matLeadRed, 'leadTubeRed'), leadTube(-1, -0.39, matLeadBlack, 'leadTubeBlack'));

  // ───────────── 회로판(다리 회로·증폭기)과 표시창까지의 관 ─────────────
  const boardG = named(new THREE.Group(), 'board');
  g.add(boardG);
  boardG.add(named(mesh(boxGeo(0.75, 1.4, 0.26, 0.29, -0.7, 0.1), matBoard), 'boardPlate'));
  boardG.add(named(mesh(merge([boxGeo(0.9, 1.02, 0.29, 0.32, -0.5, -0.38), boxGeo(1.12, 1.24, 0.29, 0.32, -0.3, -0.18)]), matChip), 'chips'));
  g.add(
    named(
      mesh(
        tubeGeo(
          [
            [1.1, 0.275, 0.1],
            [1.1, 0.268, 0.16],
            [1.1, 0.268, 1.134],
            [1.1, 0.4, 1.134]
          ],
          0.006
        ),
        matLeadBlack
      ),
      'boardWire'
    )
  );

  // ───────────── 접시·받침(−δ 로 함께 내려간다) ─────────────
  const platSpacer = named(mesh(boxGeo(0.1, 0.5, 0.56, 0.62, -0.3, 0.14), matFixed), 'platSpacer');
  g.add(platSpacer);
  const plateFullGeo = extrude(roundedRect(-1.55, -1.15, 1.55, 1.15, 0.1), 0.06);
  plateFullGeo.rotateX(-Math.PI / 2);
  plateFullGeo.translate(0, 0.65, 0);
  const platform = named(mesh(plateFullGeo, matPlate), 'platform');
  g.add(platform);
  // 속 보기 단계부터의 접시: 뒤쪽 조각(z −1.15~−0.20, 잘린 면은 살구색)
  const cutShape = new THREE.Shape();
  cutShape.moveTo(-1.55, 0.2);
  cutShape.lineTo(-1.55, 1.05);
  cutShape.absarc(-1.45, 1.05, 0.1, Math.PI, Math.PI / 2, true);
  cutShape.lineTo(1.45, 1.15);
  cutShape.absarc(1.45, 1.05, 0.1, Math.PI / 2, 0, true);
  cutShape.lineTo(1.55, 0.2);
  cutShape.closePath();
  const plateCutGeo = extrude(cutShape, 0.06);
  plateCutGeo.rotateX(-Math.PI / 2);
  plateCutGeo.translate(0, 0.65, 0);
  const platformCut = named(mesh(plateCutGeo, matPlate), 'platformCut');
  const platformCutFace = named(mesh(boxGeo(-1.5495, 1.5495, 0.6205, 0.6795, -0.21, -0.1995), matCut), 'platformCutFace');
  g.add(platformCut, platformCutFace);

  // ───────────── 물건(바닥 가운데가 원점이라 sc 로 키워도 바닥이 그 자리다) ─────────────
  const itemA = named(mesh(boxGeo(-0.25, 0.25, 0, 0.2, -0.25, 0.25), matItemA), 'itemA');
  const itemB = named(mesh(boxGeo(-0.3, 0.3, 0, 0.3, -0.3, 0.3), matItemB), 'itemB');
  const itemM = named(mesh(boxGeo(-0.25, 0.25, 0, 1, -0.25, 0.25), matItemM), 'itemM');
  g.add(itemA, itemB, itemM);

  // ───────────── 화살표 ─────────────
  const handA = makeArrow('handHoldA', 0x7a4fd0);
  const handB = makeArrow('handHoldB', 0x7a4fd0);
  const pressA = makeArrow('pressArrowA', 0x27313a);
  const pressB = makeArrow('pressArrowB', 0x27313a);
  const pressM = makeArrow('pressArrowM', 0x27313a);
  for (const a of [handA, handB]) a.grp.rotation.z = Math.PI / 2; // 위로
  for (const a of [pressA, pressB, pressM]) a.grp.rotation.z = -Math.PI / 2; // 아래로
  g.add(handA.grp, handB.grp, pressA.grp, pressB.grp, pressM.grp);
  // 늘어남 화살(휘는 목과 게이지 단계): 위 왼쪽 게이지는 양 끝에서 바깥으로(빨강), 위 오른쪽 게이지는 양 끝 바깥에서 안으로(파랑)
  interface Stretch {
    arr: Arrow;
    gx: number;
    side: number; // −1 = 게이지 왼쪽 끝, +1 = 오른쪽 끝
    out: boolean;
  }
  const stretch: Stretch[] = [];
  for (const [gx, out, color] of [[-0.75, true, 0xe03a2e], [-0.05, false, 0x2f7fd8]] as const) {
    for (const side of [-1, 1]) {
      const arr = makeArrow(`stretch${out ? 'Out' : 'In'}${side < 0 ? 'L' : 'R'}`, color);
      // 바깥으로: 끝(±0.09)에서 바깥쪽을 향함. 안으로: 바깥에서 끝(±0.09)을 향함
      arr.grp.rotation.z = (out ? side > 0 : side < 0) ? 0 : Math.PI;
      g.add(arr.grp);
      stretch.push({ arr, gx, side, out });
    }
  }

  // ───────────── 지시선 자리(보이지 않는 작은 삼각형) ─────────────
  tipMesh('plateTip', platform, -1.1, 0.68, 0.8); // 접시 메시는 −δ 로 내려간다
  tipMesh('beamTip', platSpacer, 0.3, 0.4, 0.141); // 막대 오른쪽 끝(−δ 를 따라간다)
  tipMesh('spacerTip', platSpacer, 0.3, 0.59, 0.141);
  tipMesh('dropSideTip', platSpacer, 0.2, 0.47, 0.141);
  // 움직이지 않는 자리는 가리키는 부품의 자식으로 둔다(막대의 왼쪽 목·고정된 쪽은 w = 0 이라 움직이지 않는다)
  tipMesh('displayTip', displayG, 1.1, 0.44, 1.234);
  tipMesh('fixedTip', fixedBlock, -1.1, 0.31, 0.141);
  tipMesh('fixedSideTip', beam, -1.05, 0.47, 0.141);
  tipMesh('boardTip', boardG, 1.0, 0.29, -0.1);
  tipMesh('neckTip', beam, -0.75, 0.545, 0.141);
  tipMesh('gaugeTLTip', beam, -0.75, 0.566, 0.03);
  tipMesh('gaugeTLTip0', beam, -0.75, 0.566, 0);
  const gaugeTRTip = tipMesh('gaugeTRTip', g, -0.05, 0.566, 0); // −δ 를 따라간다
  const itemTip = tipMesh('itemTip', g, 0, 1, -0.62); // 보이는 물건의 윗면 가운데

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    dyn?: 'hand' | 'drop' | 'item';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '접시', k: 0.66, pos: [-1.2, 1.1, 0.9], target: 'plateTip' },
    { stage: 0, text: '표시창', k: 0.66, pos: [1.65, 0.95, 1.4], target: 'displayTip' },
    { stage: 0, text: '올린 물건', k: 0.62, pos: [0.05, 1.7, -0.3], target: 'itemTip', dyn: 'item' },
    { stage: 0, text: '손이 받치는 힘', k: 0.55, pos: [0, 0, 0], target: null, dyn: 'hand' },
    { stage: 1, text: '무게 막대', k: 0.6, pos: [0.15, 0.3, 0.7], target: 'beamTip' },
    { stage: 1, text: '고정 받침', k: 0.6, pos: [-1.2, 0.3, 0.7], target: 'fixedTip' },
    { stage: 1, text: '접시 받침', k: 0.6, pos: [0.8, 0.98, 0.6], target: 'spacerTip' },
    { stage: 1, text: '변형 게이지', k: 0.6, pos: [-1.35, 0.95, 0.1], target: 'gaugeTLTip' },
    { stage: 1, text: '회로판', k: 0.6, pos: [1.3, 0.7, 0.5], target: 'boardTip' },
    { stage: 2, text: '늘어나는 게이지', k: 0.5, pos: [-0.82, 0.86, 0.25], target: 'gaugeTLTip0' },
    { stage: 2, text: '줄어드는 게이지', k: 0.5, pos: [0.0, 0.86, 0.25], target: 'gaugeTRTip' },
    { stage: 2, text: '얇은 목', k: 0.5, pos: [-0.55, 0.3, 0.35], target: 'neckTip' },
    { stage: 2, text: '고정된 쪽', k: 0.46, pos: [-1.22, 0.66, 0.25], target: 'fixedSideTip' },
    { stage: 2, text: '내려가는 쪽', k: 0.46, pos: [0.3, 0.68, 0.2], target: 'dropSideTip', dyn: 'drop' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Wrap {
    w: THREE.Group;
    def: TagDef;
  }
  const wraps: Wrap[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다(손 화살표 끝 바로 위에 붙는 이름표)
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0; // 자동 시계
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  let stage = 0;
  const cur = { L: 0 };
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  // ───────────── 조작: 무게(추). 조작 중에는 A·B 를 숨기고 itemM, 접시의 무게는 M 으로 0.4 초에 옮겨 간다 ─────────────
  let manual = false;
  let M = 700;
  const ease = { from: 0, t0: 0, dur: 0 }; // 재생 중 조작: 지금 무게에서 M 으로 부드럽게
  let blendOn = false; // 자동으로 돌아갈 때 0.6 초에 이어 붙인다
  let blendL = 0;
  let blendT0 = 0;
  const autoL = (): number => K.loadOf(K.itemAt(tm, K.T0_A), K.itemAt(tm, K.T0_B));
  const solveL = (): number => {
    if (manual) {
      if (ease.dur <= 0) return M;
      const u = K.clamp01((mt - ease.t0) / ease.dur);
      return ease.from + (M - ease.from) * K.S(u);
    }
    const a = autoL();
    if (blendOn) {
      const u = K.clamp01((tm - blendT0) / 0.6);
      if (u >= 1) {
        blendOn = false;
        return a;
      }
      return a + (blendL - a) * (1 - K.S(u));
    }
    return a;
  };

  const setDisplay = (n: number): void => {
    const s = String(Math.max(0, Math.min(9999, n))).padStart(4, ' ');
    for (let p = 0; p < 4; p++) {
      const ch = s[p]!;
      for (let d = 0; d < 10; d++) digitMeshes[p]![d]!.visible = ch === String(d);
    }
  };

  const apply = (): void => {
    const L = solveL();
    cur.L = L;
    const delta = K.deltaOf(L);
    const e = K.stretchOf(L);
    // 막대·줄·게이지의 꼭짓점 휨, 접시·받침·물건은 −δ 로 함께 내려간다(돌지 않는다)
    setBend(beamBend, delta);
    for (const lb of leadBends) setBend(lb, delta);
    for (const gg of gauges) setGauge(gg, delta, e);
    const plateTop = 0.68 - delta;
    platSpacer.position.y = -delta;
    platform.position.y = -delta;
    platformCut.position.y = -delta;
    platformCutFace.position.y = -delta;
    gaugeTRTip.position.y = 0.566 - delta;
    setDisplay(Math.round(L));

    // 물건 A·B(조작 중에는 숨기고 추를 보인다)
    const a = manual ? K.itemAt(-1, K.T0_A) : K.itemAt(tm, K.T0_A);
    const b = manual ? K.itemAt(-1, K.T0_B) : K.itemAt(tm, K.T0_B);
    itemA.visible = a.vis;
    itemA.position.set(-0.7, plateTop + a.h, -0.62);
    itemA.scale.setScalar(Math.max(0.001, a.sc));
    itemB.visible = b.vis;
    itemB.position.set(0.55, plateTop + b.h, -0.62);
    itemB.scale.setScalar(Math.max(0.001, b.sc));
    const hm = 0.06 + (0.34 * M) / 1000;
    itemM.visible = manual && M > 0;
    itemM.scale.set(1, hm, 1);
    itemM.position.set(0, plateTop, -0.62);
    // 「올린 물건」 지시선: 보이는 물건의 윗면 가운데(B → A → 추)
    let itemVis = true;
    if (b.vis) itemTip.position.set(0.55, plateTop + b.h + 0.3 * b.sc, -0.62);
    else if (a.vis) itemTip.position.set(-0.7, plateTop + a.h + 0.2 * a.sc, -0.62);
    else if (itemM.visible) itemTip.position.set(0, plateTop + hm, -0.62);
    else itemVis = false;

    // 손이 받치는 힘(보라): 물건이 보이고 아직 다 실리지 않았을 때만, 모든 단계. 돌려주는 값은 화살 끝의 높이
    const hand = (st: K.ItemState, m: number, cx: number, ih: number, arr: Arrow): number | null => {
      const on = !manual && st.vis && 1 - st.ell > 0.02;
      arr.grp.visible = on;
      if (!on) return null;
      const len = 0.2 + (0.3 * m * (1 - st.ell)) / 500;
      const y0 = plateTop + st.h + ih * st.sc;
      arr.grp.position.set(cx, y0, -0.62);
      setArrowLen(arr, len);
      return y0 + len;
    };
    const tipA = hand(a, K.MASS_A, -0.7, 0.2, handA);
    const tipB = hand(b, K.MASS_B, 0.55, 0.3, handB);

    // 물건이 누르는 힘(검정, 속 보기 단계만): 물건 바닥 가운데(접시 윗면)에서 아래로
    const press = (st: K.ItemState, m: number, cx: number, arr: Arrow): void => {
      const len = (0.3 * st.ell * m) / 500;
      const on = stage === 1 && !manual && st.vis && len >= 0.05;
      arr.grp.visible = on;
      if (on) {
        arr.grp.position.set(cx, plateTop, -0.62);
        setArrowLen(arr, len);
      }
    };
    press(a, K.MASS_A, -0.7, pressA);
    press(b, K.MASS_B, 0.55, pressB);
    const pm = (0.3 * L) / 500; // 추가 누르는 힘은 접시에 실린 무게만큼(조작 직후 옮겨 가는 동안에도 맞게)
    pressM.grp.visible = stage === 1 && manual && M > 0 && pm >= 0.05;
    if (pressM.grp.visible) {
      pressM.grp.position.set(0, plateTop, -0.62);
      setArrowLen(pressM, pm);
    }

    // 늘어남 화살(휘는 목과 게이지 단계, e < 0.01 이면 숨김). 막대 윗면을 따라 −δ·w(x)
    const stOn = stage === 2 && e >= 0.01;
    const stLen = 0.06 + (0.1 * e) / 0.15;
    for (const s of stretch) {
      s.arr.grp.visible = stOn;
      if (!stOn) continue;
      const x = s.gx + s.side * (s.out ? 0.09 : 0.09 + stLen);
      s.arr.grp.position.set(x, 0.574 - delta * K.wOf(s.gx + s.side * 0.09), 0);
      setArrowLen(s.arr, stLen);
    }

    // 이름표
    const handTip = tipA !== null ? { x: -0.7, y: tipA } : tipB !== null ? { x: 0.55, y: tipB } : null;
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.dyn === 'hand') {
        vis = stage <= 1 && handTip !== null; // 저울·속 보기 단계에서 화살표와 함께
        if (handTip !== null) w.position.set(handTip.x, handTip.y + 0.12, -0.62);
      } else if (def.dyn === 'drop') {
        w.position.set(def.pos[0], def.pos[1] - delta, def.pos[2]);
      } else if (def.dyn === 'item') {
        vis = vis && itemVis;
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    frontWallL.visible = stage === 0;
    platform.visible = stage === 0;
    platformCut.visible = stage !== 0;
    platformCutFace.visible = stage !== 0;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const PRINCIPLE = [
    '무게가 접시를 누르면 속의 막대가 아주 조금 휘어요. 휜 정도를 전기로 읽어 숫자로 보여 줘요.',
    '막대 가운데 구멍 때문에 얇은 목 네 곳이 주로 휘어요. 그래서 접시 쪽 끝은 기울지 않고 곧게 내려가, 물건을 어디에 놓아도 비슷하게 재요.',
    '금속 줄이 늘어나면 길고 가늘어져 전기가 덜 흘러요(저항이 커져요). 줄어들면 반대예요. 회로가 두 쪽의 차이를 키워 무게로 바꿔요.'
  ];
  const COLORS = [
    '보라 화살표는 물건을 받치는 손의 힘이에요. 표시창의 주황 숫자가 잰 무게(g)예요.',
    '보라 화살표는 손이 받치는 힘, 검정 화살표는 물건이 접시를 누르는 힘이에요. 빨강·검정 줄은 게이지에서 회로판으로 가는 전선이에요.',
    '빨간 화살은 게이지가 늘어나는 쪽, 파란 화살은 줄어드는 쪽이에요. 노란 판 위의 구리색 지그재그 줄이 변형 게이지예요.'
  ];
  const notes = (): MovementNote[] => {
    const L = cur.L;
    const on = L >= 5;
    const out: MovementNote[] = [
      { label: '접시의 무게', value: `${Math.round(L)}g` },
      { label: '막대 끝이 내려간 양(1000g = 100)', value: `${Math.round((100 * L) / 1000)}` },
      { label: '위 왼쪽 게이지', value: on ? '늘어남 → 저항 커짐' : '그대로' },
      { label: '위 오른쪽 게이지', value: on ? '줄어듦 → 저항 작아짐' : '그대로' },
      { label: '저항이 바뀐 정도(1000g = 100)', value: `${Math.round((100 * L) / 1000)}` },
      { label: '원리', value: PRINCIPLE[stage]! },
      { label: '색과 화살표', value: COLORS[stage]! },
      { label: '메모', value: '막대가 휘는 양과 게이지가 늘어나는 양을 아주 크게 그렸어요. 실제로는 눈으로 볼 수 없을 만큼 작아요.' },
      { label: '메모', value: '막대는 목에서만 휘고 사이 띠는 곧다고 단순하게 그렸어요. 아래쪽 게이지 둘도 위와 반대로 늘고 줄어요.' },
      { label: '메모', value: '다리 회로와 증폭기는 초록 판 하나로, 전선은 위 게이지 둘의 두 가닥으로 줄였어요. 너무 무거운 물건을 막는 멈춤 나사, 전지와 영점 단추는 뺐어요.' },
      { label: '메모', value: '되풀이해 보려고 물건이 나타나 손으로 놓이고, 다시 들려 사라지게 그렸어요. 손 대신 보라 화살표로 손의 힘을 보였어요.' }
    ];
    if (stage >= 1) out.push({ label: '메모', value: '속을 보려고 앞벽 왼쪽을 치우고 접시의 앞쪽을 잘라 냈어요. 잘린 면은 살구색이에요.' });
    return out;
  };

  const VIEW0 = { pos: [1.65, 2.6, 3.84] as [number, number, number], target: [0, 0.62, 0.1] as [number, number, number] };

  return {
    group: g,
    stages: [
      { id: 'look', label: '저울', hint: '물건을 올리면 표시창의 숫자가 바뀌어요. 접시가 아주 조금 내려가는 것을 크게 그렸어요.', view: VIEW0 },
      {
        id: 'inside',
        label: '속 보기',
        hint: '접시는 막대의 오른쪽 끝에 얹혀 있어요. 막대는 얇은 목에서 휘어 끝이 기울지 않고 곧게 내려가요.',
        view: { pos: [0.1, 3.0, 3.7], target: [0, 0.45, 0] }
      },
      {
        id: 'gauge',
        label: '휘는 목과 게이지',
        hint: '왼쪽 게이지는 늘어나 저항이 커지고, 오른쪽 게이지는 줄어들어 저항이 작아져요. 그 차이로 무게를 재요.',
        view: { pos: [-0.335, 1.475, 2.015], target: [-0.4, 0.5, 0] }
      }
    ],
    setStage,
    controls: [{ id: 'mass', label: '무게', min: 0, max: 1000, step: 50, value: 700, unit: 'g' }],
    presets: [
      { label: '빈 접시', values: { mass: 0 } },
      { label: '200g', values: { mass: 200 } },
      { label: '700g', values: { mass: 700 } },
      { label: '1000g', values: { mass: 1000 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'mass') return;
      const now = solveL();
      manual = true;
      blendOn = false;
      M = Math.max(0, Math.min(1000, v));
      if (stopped()) {
        ease.dur = 0; // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
      } else {
        ease.from = now;
        ease.t0 = mt;
        ease.dur = 0.4;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      const now = solveL();
      manual = false;
      if (stopped()) {
        blendOn = false; // 정지 중이면 바로 자동 자세로
      } else {
        blendOn = true;
        blendL = now;
        blendT0 = tm;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
