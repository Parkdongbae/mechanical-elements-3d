// 115 전기 면도기의 왕복 날 — 모터 축 끝의 치우친 핀이 흔들 받침의 긴 홈을 옆으로 밀어, 한쪽으로 도는 회전을 속날의 좌우 왕복으로 바꾼다.
// 설계표 docs/modern100-sheets/115.md · 식은 kit/k115.ts. 모든 움직임은 모터 각 φ 와 치우친 거리 e 만의 닫힌 식(자동은 φ = π·t, T = 2 초).
// 0단계는 온전한 몸통과 머리 틀, 1·2단계는 앞쪽(z ≥ 0)을 잘라 낸다(아래 notes 와 설계표 「제작 결과」 참고). 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, roundedRect, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k115';
import { MdTone } from '../sound';

const DEG = K.DEG;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// 몸통(고정): x ±.70, z ±.36, y .18~1.70, 벽 .04
const BX = 0.7;
const BZ = 0.36;
const BW = 0.04;
const BR = 0.06;
const HEAD_TOP = 2.3;
/** 자르는 자리 단계의 피부 띠 밑면(겉날 꼭대기 2.40 에서 .025 띄움 — 털이 들어가는 길을 보이려고) */
const SKIN_Y0 = 2.425;

/** 모양(x, z)을 y0~y1 높이의 기둥으로 세운다(모양의 y → 세계 z) */
function prismXZ(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 16);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 모양(u = −z, y)을 x0~x1 로 늘인 기둥(세계 z = −u) */
function extX(shape: THREE.Shape, x0: number, x1: number, segs = 8): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, segs);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 앞(z ≥ 0)을 자른 몸통의 벽(뒤 절반) */
function halfWall(): THREE.Shape {
  const s = new THREE.Shape();
  const r = BR;
  const ri = BR - BW;
  s.moveTo(-BX, 0);
  s.lineTo(-BX, -BZ + r);
  s.absarc(-BX + r, -BZ + r, r, Math.PI, 1.5 * Math.PI, false);
  s.lineTo(BX - r, -BZ);
  s.absarc(BX - r, -BZ + r, r, 1.5 * Math.PI, 2 * Math.PI, false);
  s.lineTo(BX, 0);
  s.lineTo(BX - BW, 0);
  s.lineTo(BX - BW, -BZ + BW + ri);
  s.absarc(BX - BW - ri, -BZ + BW + ri, ri, 0, -0.5 * Math.PI, true);
  s.lineTo(-BX + BW + ri, -BZ + BW);
  s.absarc(-BX + BW + ri, -BZ + BW + ri, ri, -0.5 * Math.PI, -Math.PI, true);
  s.lineTo(-BX + BW, 0);
  s.closePath();
  return s;
}

/** 앞을 자른 판(바닥·윗 판): z −.36 ~ 0. notch 이면 모터 축 구멍(r .05)의 반쪽이 파인다 */
function halfSlab(notch: boolean): THREE.Shape {
  const s = new THREE.Shape();
  const r = BR;
  s.moveTo(BX, 0);
  if (notch) {
    s.lineTo(0.05, 0);
    s.absarc(0, 0, 0.05, 0, -Math.PI, true);
  }
  s.lineTo(-BX, 0);
  s.lineTo(-BX, -BZ + r);
  s.absarc(-BX + r, -BZ + r, r, Math.PI, 1.5 * Math.PI, false);
  s.lineTo(BX - r, -BZ);
  s.absarc(BX - r, -BZ + r, r, 1.5 * Math.PI, 2 * Math.PI, false);
  s.closePath();
  return s;
}

/** 굽은 겉날의 조각 하나: 반지름 r0~r1, 세로에서 잰 각 th0~th1(도, +z 쪽이 +), x0~x1 */
function arcPiece(r0: number, r1: number, th0: number, th1: number, x0: number, x1: number): THREE.BufferGeometry {
  // 모양 좌표 (u = −z, v = y − 중심): 각 θ 의 점 = (−r sinθ, r cosθ) = 모양 각 a = 90° + θ
  const a0 = (90 + th0) * DEG;
  const a1 = (90 + th1) * DEG;
  const segs = Math.max(1, Math.ceil((th1 - th0) / 6));
  const g = extX(annularSector(r0, r1, a0, a1), x0, x1, segs);
  g.translate(0, K.FOIL_CY, 0);
  return g;
}

/** 겉날: 구멍 사이의 살만 이은 굽은 판. 각 [thMin, thMax] 만(뒤 절반 −50~0, 앞 절반 0~50) */
function foilGeo(thMin: number, thMax: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of K.foilRibs()) parts.push(arcPiece(K.FOIL_RIN, K.FOIL_ROUT, thMin, thMax, x0, x1));
  for (const [x0, x1] of K.holeColumns()) {
    for (const [t0, t1] of K.solidTh(thMin, thMax)) parts.push(arcPiece(K.FOIL_RIN, K.FOIL_ROUT, t0, t1, x0, x1));
  }
  return merge(parts);
}

/** 속날 한 장의 몸(호 띠 r .25~.278 + 가운데 다리). half 이면 뒤 절반(u ≥ 0 = z ≤ 0)만 */
function bladeBodyShape(half: boolean): THREE.Shape {
  const vBot = 2.195 - K.FOIL_CY;
  const leg = K.BLADE_LEG;
  const rIn = K.BLADE_R_IN;
  const rM = K.BLADE_R_EDGE;
  const thLeg = Math.asin(leg / rIn) / DEG;
  const pt = (r: number, th: number): [number, number] => [r * Math.sin(th * DEG), r * Math.cos(th * DEG)];
  const pts: [number, number][] = [];
  const arc = (r: number, a: number, b: number): void => {
    const n = Math.max(2, Math.ceil(Math.abs(b - a) / 3));
    for (let i = 0; i <= n; i++) pts.push(pt(r, a + ((b - a) * i) / n));
  };
  const vLeg = Math.sqrt(rIn * rIn - leg * leg);
  if (half) pts.push([0, vBot]);
  else pts.push([-leg, vBot]);
  pts.push([leg, vBot], [leg, vLeg]);
  arc(rIn, thLeg, K.BLADE_TH); // 안쪽 호
  arc(rM, K.BLADE_TH, half ? 0 : -K.BLADE_TH); // 바깥쪽 호(위로 넘어간다)
  if (!half) {
    arc(rIn, -K.BLADE_TH, -thLeg);
    pts.push([-leg, vLeg]);
  }
  return shapeFrom(pts);
}

/** 속날의 날 끝 띠(r .278~.288, 밝은 쇠) */
function bladeEdgeShape(half: boolean): THREE.Shape {
  const pt = (r: number, th: number): [number, number] => [r * Math.sin(th * DEG), r * Math.cos(th * DEG)];
  const t0 = half ? 0 : -K.BLADE_TH;
  const n = Math.ceil((K.BLADE_TH - t0) / 3);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push(pt(K.BLADE_R_OUT, t0 + ((K.BLADE_TH - t0) * i) / n));
  for (let i = n; i >= 0; i--) pts.push(pt(K.BLADE_R_EDGE, t0 + ((K.BLADE_TH - t0) * i) / n));
  return shapeFrom(pts);
}

/** 속날 15장을 한 덩어리로(x = −.42 + .06 k). 슬라이더 로컬 좌표 */
function bladesGeo(edge: boolean, half: boolean): THREE.BufferGeometry {
  const shape = edge ? bladeEdgeShape(half) : bladeBodyShape(half);
  const base = extX(shape, -K.BLADE_T / 2, K.BLADE_T / 2, 1);
  base.translate(0, K.FOIL_CY, 0);
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < K.BLADE_N; k++) parts.push(base.clone().translate(K.bladeX(k), 0, 0));
  base.dispose();
  return merge(parts);
}

/** 흔들 받침: x ±.40, z −.28 ~ zMax, y 1.94~2.04. 아래가 열린 긴 홈(x ±.035, z ±.18, y 1.94~1.99), 안내 막대 구멍 r .03(z ±.23, y 1.99).
 *  cut 이면 z .07 에서 잘라(앞쪽을 뺌) 홈의 단면이 보이고, 앞쪽 구멍은 없다. */
function bridgeGeo(cut: boolean): THREE.BufferGeometry {
  const zMin = -0.28;
  const zMax = cut ? 0.07 : 0.28;
  const y0 = 1.94;
  const y1 = 2.04;
  const yG = 1.99;
  const holes = (): THREE.Path[] => {
    const h = [circlePath(0.23, 1.99, 0.03)]; // z −.23 (모양 u = −z)
    if (!cut) h.push(circlePath(-0.23, 1.99, 0.03));
    return h;
  };
  const u = (z: number, y: number): [number, number] => [-z, y];
  // 홈이 없는 단면(x 가 홈 밖)
  const sA = shapeFrom([u(zMin, y0), u(zMax, y0), u(zMax, y1), u(zMin, y1)]);
  sA.holes.push(...holes());
  // 홈이 있는 단면(x ±.035)
  const outline: [number, number][] = [u(zMin, y0), u(-0.18, y0), u(-0.18, yG)];
  if (cut) outline.push(u(zMax, yG));
  else outline.push(u(0.18, yG), u(0.18, y0), u(zMax, y0));
  outline.push(u(zMax, y1), u(zMin, y1));
  const sB = shapeFrom(outline);
  sB.holes.push(...holes());
  return merge([extX(sA, -0.4, -0.035, 4), extX(sB, -0.035, 0.035, 4), extX(sA.clone(), 0.035, 0.4, 4)]);
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const headL = 0.06;
  const sl = Math.max(0.01, len - headL);
  const sg = new THREE.CylinderGeometry(0.012, 0.012, sl, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.035, headL, 14);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  for (const g of [sg, hg]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 모터가 도는 쪽(위에서 보아 반시계) 호 화살표: 반지름 .23, 120°. 그룹 원점 = 모터 축 */
function makeTurnArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'motorTurn');
  const m = glow(0xffffff, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const th0 = (-120 * Math.PI) / 180;
  const th1 = 0;
  const arc = extrude(annularSector(0.22, 0.24, th0, th1), 0.008, 0, 24);
  arc.rotateX(-Math.PI / 2);
  // 모양 각 θ 의 세계 자리 = (r cosθ, −r sinθ), 가는 쪽(반시계) = (−sinθ, −cosθ)
  const px = 0.23 * Math.cos(th1);
  const pz = -0.23 * Math.sin(th1);
  const t = v3(-Math.sin(th1), 0, -Math.cos(th1));
  const head = new THREE.ConeGeometry(0.04, 0.1, 14);
  head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
  head.translate(px + t.x * 0.05, 0, pz + t.z * 0.05);
  for (const g of [arc, head]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

interface TagDef {
  stage: number;
  text: string;
  x: number;
  y: number;
  z: number;
  k: number;
  tip: THREE.Object3D;
}

export default function buildD115(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 2.4));

  // ───────────── 재질 ─────────────
  const two = <T extends THREE.Material>(m: T): T => {
    m.side = THREE.DoubleSide; // 잘라 낸 부품은 안쪽 면도 보이게
    return m;
  };
  const matBody = two(paint(0x3f4d5a));
  const matCut = two(paint(CUT, { roughness: 0.6 }));
  const matHead = two(paint(0x56606a));
  const matMotor = paint(0x8a96a0, { metalness: 0.5 });
  const matMount = paint(0x77838d);
  const matSteel = steel();
  const matCrank = paint(0xf08c1e);
  const matPin = paint(0xc96a12);
  const matBridge = two(paint(0x2f7fd8));
  const matHolder = two(paint(0x1f5fa8));
  const matBlade = two(paint(0xc9d0d6, { metalness: 0.4 }));
  const matEdge = two(steel());
  const matFoil = two(paint(0xd5dbe0, { metalness: 0.45, roughness: 0.3 }));
  const matSkin = two(paint(0xe8b896, { roughness: 0.6 }));
  const matHair = paint(0x2e2018, { roughness: 0.7 });

  const fullG = named(new THREE.Group(), 'fullBody'); // 0단계 몸통
  const cutG = named(new THREE.Group(), 'cutBody'); // 1·2단계 몸통(앞을 자름)
  const innerG = named(new THREE.Group(), 'inner'); // 모터와 받침
  const crankG = named(new THREE.Group(), 'crankUnit'); // 모터 축에서 도는 묶음(rotation.y = φ)
  const headG = named(new THREE.Group(), 'headFrame'); // 머리 틀(고정)
  const headFrontG = named(new THREE.Group(), 'headFront'); // 0단계만: 앞벽·앞 막대·앞 안내 막대·겉날 앞 절반
  const slider = named(new THREE.Group(), 'slider'); // 흔들 받침·용수철·속날 틀·속날(position.x = e cosφ)
  const skinG = named(new THREE.Group(), 'skinHair'); // 2단계: 피부 띠와 털
  const arrowG = named(new THREE.Group(), 'arrows');
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(fullG, cutG, innerG, crankG, headG, headFrontG, slider, skinG, arrowG, tagRoot);

  // 지시선이 닿는 자리: 보이는 부품의 면 위에 보이지 않는 작은 삼각형을 둔다
  const tipMesh = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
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
  };

  // ═════════ 몸통 ═════════
  {
    const outer = (): THREE.Shape => roundedRect(-BX, -BZ, BX, BZ, BR);
    // 0단계: 온전한 몸통(바닥 판 + 벽 + 윗 판)
    const wall = outer();
    wall.holes.push(roundedRect(-BX + BW, -BZ + BW, BX - BW, BZ - BW, BR - BW));
    fullG.add(named(mesh(prismXZ(outer(), 0.18, 0.22), matBody), 'bodyFloor'));
    fullG.add(named(mesh(prismXZ(wall, 0.22, 1.64), matBody), 'bodyWall'));
    const top = outer();
    top.holes.push(circlePath(0, 0, 0.05));
    fullG.add(named(mesh(prismXZ(top, 1.64, 1.7), matBody), 'bodyTop'));
    // 1·2단계: 앞(z ≥ 0)을 자른 몸통 — 잘린 면은 살구색
    cutG.add(named(mesh(prismXZ(halfSlab(false), 0.18, 0.22), matBody), 'bodyFloorCut'));
    cutG.add(named(mesh(prismXZ(halfWall(), 0.22, 1.64), matBody), 'bodyWallCut'));
    cutG.add(named(mesh(prismXZ(halfSlab(true), 1.64, 1.7), matBody), 'bodyTopCut'));
    const caps = [
      boxGeo(-BX, -BX + BW, 0.22, 1.64, 0, 0.004),
      boxGeo(BX - BW, BX, 0.22, 1.64, 0, 0.004),
      boxGeo(-BX, -0.05, 1.64, 1.7, 0, 0.004),
      boxGeo(0.05, BX, 1.64, 1.7, 0, 0.004),
      boxGeo(-BX, BX, 0.18, 0.22, 0, 0.004)
    ];
    const cap = named(mesh(merge(caps), matCut), 'bodyCutFace');
    cap.castShadow = false;
    cutG.add(cap);
  }

  // ═════════ 모터와 받침(몸통 안, 고정) ═════════
  innerG.add(named(mesh(cylGeo('y', 0.25, 1.1, 1.62, 0, 0, 48), matMotor), 'motor'));
  {
    // 받침 고리(r .245~.30, y 1.30~1.36 — 모터 겉에 .005 묻힘) + 옆벽·뒷벽까지 막대(앞 막대는 잘려 나간 앞벽 쪽이라 뺐다)
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.3, 0, Math.PI * 2, false);
    ring.holes.push(circlePath(0, 0, 0.245));
    innerG.add(
      named(
        mesh(
          merge([
            prismXZ(ring, 1.3, 1.36),
            boxGeo(0.295, 0.665, 1.3, 1.36, -0.03, 0.03),
            boxGeo(-0.665, -0.295, 1.3, 1.36, -0.03, 0.03),
            boxGeo(-0.03, 0.03, 1.3, 1.36, -0.325, -0.295)
          ]),
          matMount
        ),
        'motorMount'
      )
    );
  }

  // ═════════ 모터 축에서 도는 묶음(crankG: 원점 = 모터 축, rotation.y = φ) ═════════
  crankG.add(named(mesh(cylGeo('y', 0.03, 1.61, 1.73, 0, 0, 20), matSteel), 'motorShaft'));
  crankG.add(named(mesh(cylGeo('y', 0.19, 1.72, 1.76, 0, 0, 48), matCrank), 'crankDisk'));
  const pin = named(mesh(cylGeo('y', 0.03, 1.75, 1.97, 0, 0, 20), matPin), 'pin'); // 로컬 x = e 에 둔다
  crankG.add(pin);

  // ═════════ 머리 틀(고정) ═════════
  headG.add(named(mesh(merge([boxGeo(-BX, -0.64, 1.695, HEAD_TOP, -BZ, BZ), boxGeo(0.64, BX, 1.695, HEAD_TOP, -BZ, BZ)]), matHead), 'headEnds'));
  headG.add(named(mesh(boxGeo(-0.645, 0.645, 1.695, HEAD_TOP, -BZ, -0.32), matHead), 'headBackWall'));
  headG.add(named(mesh(boxGeo(-0.645, 0.645, 2.2, HEAD_TOP, -0.325, -0.22), matHead), 'foilBarBack'));
  headG.add(named(mesh(cylGeo('x', 0.025, -0.65, 0.65, 1.99, -0.23, 20), matSteel), 'guideRodBack'));
  headG.add(named(mesh(foilGeo(-K.FOIL_TH, 0), matFoil), 'foilBack'));
  headFrontG.add(named(mesh(boxGeo(-0.645, 0.645, 1.695, HEAD_TOP, 0.32, BZ), matHead), 'headFrontWall'));
  headFrontG.add(named(mesh(boxGeo(-0.645, 0.645, 2.2, HEAD_TOP, 0.22, 0.325), matHead), 'foilBarFront'));
  headFrontG.add(named(mesh(cylGeo('x', 0.025, -0.65, 0.65, 1.99, 0.23, 20), matSteel), 'guideRodFront'));
  headFrontG.add(named(mesh(foilGeo(0, K.FOIL_TH), matFoil), 'foilFront'));

  // ═════════ 흔들 받침과 속날(slider: position.x = e cosφ) ═════════
  const bridgeFull = named(mesh(bridgeGeo(false), matBridge), 'bridge');
  const bridgeCut = named(mesh(bridgeGeo(true), matBridge), 'bridgeCut');
  slider.add(bridgeFull, bridgeCut);
  const spring = coilSpring('pressSpring', 4, 0.04, 0.008, 0xd14fa0);
  spring.group.rotation.z = Math.PI / 2; // +x(용수철 방향) → +y
  spring.group.position.set(0, 2.038, 0);
  spring.set(0.104); // 받침 윗면 2.04 와 속날 틀 아랫면 2.14 에 .002 씩 묻힌다
  slider.add(spring.group);
  slider.add(named(mesh(boxGeo(-0.43, 0.43, 2.14, 2.2, -0.06, 0.06), matHolder), 'cutterHolder'));
  const bladesFull = named(new THREE.Group(), 'bladesFull');
  bladesFull.add(named(mesh(bladesGeo(false, false), matBlade), 'blades'), named(mesh(bladesGeo(true, false), matEdge), 'bladeEdges'));
  const bladesHalf = named(new THREE.Group(), 'bladesHalf');
  bladesHalf.add(named(mesh(bladesGeo(false, true), matBlade), 'bladesCut'), named(mesh(bladesGeo(true, true), matEdge), 'bladeEdgesCut'));
  slider.add(bladesFull, bladesHalf);

  // ═════════ 자르는 자리 단계: 피부 띠와 털(크게 그림) ═════════
  // 피부 띠는 앞 절반을 잘라 내고(z −.06~0), 털이 피부에서 구멍으로 들어가는 길이 보이게 겉날 꼭대기(2.40)에서 .025 띄운다.
  skinG.add(named(mesh(boxGeo(-0.45, 0.45, SKIN_Y0, SKIN_Y0 + 0.05, -0.06, 0), matSkin), 'skin'));
  // 털(r .012, 구멍 z 반폭 .0127 안): 피부 속 .005 에서 겉날 안쪽 면(2.39)까지는 늘 있고, 그 밑의 끝(stub)은 속날이 지날 때마다 잘린다
  skinG.add(named(mesh(merge(K.HAIR_X.map((x) => cylGeo('y', K.HAIR_R, K.HAIR_CUT_Y, SKIN_Y0 + 0.005, x, 0, 16))), matHair), 'hairs'));
  const unitHair = (): THREE.BufferGeometry => cylGeo('y', K.HAIR_R, -1, 0, 0, 0, 16); // 윗면이 원점, 길이 1(scale.y 로 늘인다)
  const hairStubs = K.HAIR_X.map((x, i) => {
    const m = named(mesh(unitHair(), matHair), `hairTip${i}`);
    m.position.set(x, K.HAIR_CUT_Y, 0);
    skinG.add(m);
    return m;
  });
  const hairPieces = K.HAIR_X.map((_, i) => {
    const m = named(mesh(unitHair(), matHair), `hairCutPiece${i}`);
    m.castShadow = false;
    skinG.add(m);
    return m;
  });

  // ═════════ 화살표 ═════════
  const pinPush = makeArrow('pinPush', 0xe03a2e, 0.2);
  const springPush = makeArrow('springPush', 0xd14fa0, 0.12);
  const motorTurn = makeTurnArrow();
  motorTurn.position.set(0, 1.78, 0);
  arrowG.add(pinPush, springPush, motorTurn);

  // ───────────── 이름표 ─────────────
  const FP0 = K.foilPoint(0.425, 9.6, 0.3003); // 겉날 윗면(구멍 줄 사이의 살)
  const FP1 = K.foilPoint(0.63, -30, 0.2895); // 겉날 안쪽 면(끝 판, 속날이 닿지 않는 자리)
  const tips = {
    foil0: tipMesh('tipFoil0', g, FP0[0], FP0[1], FP0[2]),
    head0: tipMesh('tipHead0', g, 0.55, 2.0, 0.361), // 머리 틀 앞벽
    body0: tipMesh('tipBody0', g, 0.5, 1.0, 0.361), // 몸통 앞면
    motor1: tipMesh('tipMotor1', g, -0.1, 1.5, 0.2297), // 모터 겉(앞쪽)
    pin1: tipMesh('tipPin1', g, 0, 1.86, 0), // 핀의 앞쪽 면 — apply 에서 핀을 따라간다
    bridge1: tipMesh('tipBridge1', slider, -0.3, 2.0, 0.071), // 흔들 받침 잘린 면
    groove1: tipMesh('tipGroove1', slider, -0.05, 1.965, 0.071), // 홈 가장자리 옆
    blade1: tipMesh('tipBlade1', slider, K.bladeX(0) + K.BLADE_T / 2 + 0.001, 2.33, 0.15), // 맨 왼쪽 날의 오른쪽 면
    foil1: tipMesh('tipFoil1', g, FP1[0], FP1[1], FP1[2]),
    hair2: tipMesh('tipHair2', g, -0.15, 2.413, K.HAIR_R + 0.0005), // 왼쪽 털의 앞면(피부와 겉날 사이)
    hole2: tipMesh('tipHole2', g, 0.05, 2.396, -0.001), // 털이 없는 구멍(x .05) 속 — 잘린 겉날 가장자리의 틈
    edge2: tipMesh('tipEdge2', slider, K.bladeX(8), 2.383, 0.001), // 속날 잘린 면의 날 끝
    skin2: tipMesh('tipSkin2', g, -0.06, 2.452, 0.001) // 피부 띠 잘린 면
  };
  const springEnd = spring.group.getObjectByName('pressSpringEnd') ?? slider;
  const TAGS: TagDef[] = [
    { stage: 0, text: '그물 겉날', x: 0.95, y: 2.75, z: 0.4, k: 0.64, tip: tips.foil0 },
    { stage: 0, text: '머리 틀', x: 1.15, y: 2.0, z: 0.5, k: 0.62, tip: tips.head0 },
    { stage: 0, text: '몸통', x: 1.15, y: 1.0, z: 0.5, k: 0.62, tip: tips.body0 },
    { stage: 1, text: '모터', x: -1.05, y: 1.35, z: 0.2, k: 0.56, tip: tips.motor1 },
    { stage: 1, text: '치우친 핀', x: 0.95, y: 1.78, z: 0.3, k: 0.54, tip: tips.pin1 },
    { stage: 1, text: '흔들 받침', x: -1.05, y: 1.98, z: 0.3, k: 0.54, tip: tips.bridge1 },
    { stage: 1, text: '받침의 홈', x: -0.55, y: 1.58, z: 0.5, k: 0.5, tip: tips.groove1 },
    { stage: 1, text: '속날', x: -1.0, y: 2.52, z: 0.3, k: 0.54, tip: tips.blade1 },
    { stage: 1, text: '그물 겉날', x: 0.95, y: 2.55, z: 0.2, k: 0.54, tip: tips.foil1 },
    { stage: 1, text: '속날 누름 용수철', x: 1.0, y: 2.2, z: 0.3, k: 0.5, tip: springEnd },
    { stage: 2, text: '털', x: -0.18, y: 2.495, z: 0, k: 0.15, tip: tips.hair2 },
    { stage: 2, text: '피부', x: -0.08, y: 2.505, z: 0, k: 0.15, tip: tips.skin2 },
    { stage: 2, text: '겉날 구멍', x: 0.035, y: 2.505, z: 0, k: 0.15, tip: tips.hole2 },
    { stage: 2, text: '속날의 날', x: 0.17, y: 2.495, z: 0, k: 0.15, tip: tips.edge2 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.x, def.y, def.z);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0; // 자동 움직임의 시각 — 모터 각 φ = π·tm
  let stage = 0;
  let manual = false;
  let phiM = 0; // 조작 값(라디안)
  let eM = K.E_AUTO;
  const st = (): { phi: number; e: number } => ({ phi: manual ? phiM : K.motorAngle(tm), e: manual ? eM : K.E_AUTO });

  const apply = (): void => {
    const { phi, e } = st();
    const x = K.sliderX(phi, e);
    crankG.rotation.y = phi;
    pin.position.x = e;
    slider.position.x = x;
    const [px, pz] = K.pinXZ(phi, e);
    tips.pin1.position.set(px, 1.86, pz + 0.0305);

    // 핀이 홈 벽을 미는 쪽(받침이 가는 쪽) — 자동일 때만, 거의 안 움직일 때는 숨김
    const sn = Math.sin(phi);
    const pushOn = stage >= 1 && !manual && Math.abs(sn) >= 0.15;
    pinPush.visible = pushOn;
    if (pushOn) {
      // 속 보기: 받침 위. 자르는 자리: 가까이 본 화면에 들어오게 속날 틀 앞에 작게(속날이 가는 쪽)
      if (stage === 1) pinPush.position.set(x, 2.08, 0.1);
      else pinPush.position.set(x, 2.275, 0.075);
      pinPush.scale.setScalar(stage === 1 ? 1 : 0.5);
      pinPush.rotation.y = sn < 0 ? 0 : Math.PI; // 받침 속도 부호 = sign(−sinφ)
    }

    // 자르는 자리 단계: 털 끝과 잘려 떨어지는 토막
    if (stage === 2) {
      K.HAIR_X.forEach((xh, i) => {
        const hs = K.hairState(xh, phi, e);
        const stub = hairStubs[i]!;
        stub.visible = hs.stub > 0.001;
        stub.scale.y = Math.max(0.001, hs.stub);
        const pc = hairPieces[i]!;
        const pp = hs.piece;
        pc.visible = pp !== null;
        if (pp) {
          // 자른 날의 면에 붙어 밀려가며 떨어지고, 끝 무렵에 작아져 사라진다
          const f = pp.age > 0.7 * K.PIECE_LIFE ? Math.max(0.05, 1 - (pp.age - 0.7 * K.PIECE_LIFE) / (0.3 * K.PIECE_LIFE)) : 1;
          pc.position.set(K.bladeX(pp.k) + x + pp.side * K.HAIR_W, K.HAIR_CUT_Y - 0.5 * K.PIECE_FALL * pp.age * pp.age, 0);
          pc.scale.set(f, pp.len * f, f);
        }
      });
    }
    springPush.visible = stage === 1;
    springPush.position.set(x + 0.03, 2.205, 0);
    springPush.rotation.z = Math.PI / 2;
    motorTurn.visible = stage === 1 && !manual;

    for (const { w, def } of wraps) w.visible = def.stage === stage;
  };

  const setStage = (s: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(s)));
    fullG.visible = stage === 0;
    cutG.visible = stage >= 1;
    headFrontG.visible = stage === 0;
    bridgeFull.visible = stage === 0;
    bridgeCut.visible = stage >= 1;
    bladesFull.visible = stage <= 1;
    bladesHalf.visible = stage === 2;
    skinG.visible = stage === 2;
    apply();
  };
  setStage(0);

  // ── 소리: 자동으로 움직이는 동안 웅 하는 낮은 소리(실제 소리를 흉내 낸 것이 아니다) ──
  const tone = new MdTone('sine');

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const { phi, e } = st();
    const out: MovementNote[] = [];
    out.push({ label: '모터가 핀을 돌린 각', value: `${Math.round(K.deg360(phi)) % 360}°` });
    out.push({ label: '속날의 자리', value: `${K.sliderX(phi, e).toFixed(3)}(가운데가 0, 오른쪽이 +)` });
    out.push({ label: '왕복 거리', value: `${(2 * e).toFixed(2)}(핀 거리의 2배)` });
    out.push({ label: '한 번 갈 때 지나가는 날', value: `${K.bladesPerStroke(e).toFixed(1)}장` });
    out.push({ label: '겉날', value: '멈춤' });
    if (stage === 2) {
      const tipsTxt = K.HAIR_X.map((xh) => {
        const s = K.hairState(xh, phi, e).stub;
        return s < 0.001 ? '막 잘림' : s.toFixed(3);
      });
      out.push({ label: '겉날 밑으로 내려온 털 끝(왼쪽·가운데·오른쪽)', value: tipsTxt.join(' · ') });
    }
    const principle = [
      '겉날은 얼굴에 닿아 피부를 지키고, 속에서 속날이 좌우로 빠르게 움직여요.',
      '핀은 원을 그리지만 홈이 앞뒤로 길어서 앞뒤 움직임은 그냥 미끄러져요. 옆 움직임만 받침을 밀어 속날이 좌우로 왔다 갔다 해요.',
      '용수철이 속날을 겉날 안쪽에 붙여요. 구멍에 들어온 털은 속날의 날과 구멍 가장자리 사이에서 가위처럼 잘려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '머리를 약 10배로, 겉날 두께와 구멍을 크게, 모터를 아주 느리게 그렸어요. 실제로는 1초에 수십 번 이상 왕복해요.' });
    out.push({ label: '메모', value: '실제 흔들 받침은 휘는 다리로 매다는 경우가 많아요. 이 모형은 곧은 막대 위를 미끄러지게 단순하게 했어요.' });
    out.push({ label: '메모', value: '털과 피부는 자르는 자리 단계에만 그렸어요.' });
    if (stage >= 1) {
      out.push({
        label: '메모',
        value:
          '속을 보이려고 몸통과 머리 틀의 앞쪽을 잘라 냈어요(몸통의 잘린 면은 살구색). 겉날도 앞쪽 반을 잘랐고, 흔들 받침도 홈이 보이게 앞쪽을 잘라서 앞쪽 안내 막대는 뺐어요. 핀은 앞쪽으로 가도 홈이 있던 자리에 그대로 있어요.'
      });
      if (stage === 1) out.push({ label: '메모', value: '빨간 화살표는 핀이 홈 벽을 밀어 받침이 가는 쪽, 분홍 화살표는 용수철이 속날을 겉날 쪽으로 누르는 힘, 흰 호는 모터가 도는 쪽이에요.' });
    }
    if (stage === 2) {
      out.push({ label: '메모', value: '자르는 자리가 보이게 속날과 피부 띠도 앞쪽 반을 잘랐어요(속날의 잘린 면은 속날 색). 살구색 띠는 피부, 짙은 갈색 막대는 털이에요.' });
      out.push({
        label: '메모',
        value:
          '털과 구멍은 아주 크게, 털 끝이 겉날 밑으로 내려오는 길이도 길게 그렸어요. 털이 들어가는 길이 보이게 피부를 겉날에서 조금 띄웠어요(실제로는 피부가 겉날에 닿아요). 속날 판이 털에 닿으면 겉날 안쪽 면에서 잘리고, 잘린 토막은 그 날에 밀려 떨어지다 사라져요. 실제로는 면도기를 움직이면 다른 털이 계속 구멍에 들어오는데, 여기서는 같은 털 끝이 다시 내려오게 그렸어요.'
      });
      out.push({ label: '메모', value: '작은 빨간 화살표는 속날이 지금 가는 쪽이에요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '면도기 머리', hint: '겉날은 멈춰 있어요. 속에서 무엇이 좌우로 움직이는지 다음 단계에서 보세요.', view: { pos: [1.6, 2.6, 3.9], target: [0, 1.55, 0] } },
      { id: 'inside', label: '속 보기', hint: '주황 핀은 원을 그리고, 파란 흔들 받침과 속날은 좌우로만 움직여요.', view: { pos: [0.4, 2.15, 3.2], target: [0, 1.75, 0] } },
      { id: 'cut', label: '자르는 자리', hint: '털 끝이 겉날 구멍 밑으로 내려오면, 지나가는 속날이 구멍 가장자리와 함께 가위처럼 잘라 떨어뜨려요.', view: { pos: [0.064, 2.493, 0.463], target: [0, 2.39, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'angle', label: '각도 (핀이 돈 각)', min: 0, max: 360, step: 15, value: 0, unit: '°' },
      { id: 'ecc', label: '핀거리 (축에서 핀까지)', min: K.E_MIN, max: K.E_MAX, step: 0.02, value: K.E_AUTO }
    ],
    presets: [
      { label: '오른쪽 끝', values: { angle: 0, ecc: 0.1 } },
      { label: '가운데', values: { angle: 90, ecc: 0.1 } },
      { label: '왼쪽 끝', values: { angle: 180, ecc: 0.1 } },
      { label: '짧은 왕복', values: { angle: 0, ecc: 0.06 } },
      { label: '긴 왕복', values: { angle: 0, ecc: 0.14 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'angle' && id !== 'ecc') return;
      if (!manual) {
        // 하나만 바꾸면 다른 하나는 그때의 자동 값(각은 그때의 각, 거리는 .10)을 그대로 쓴다
        manual = true;
        phiM = K.motorAngle(tm);
        eM = K.E_AUTO;
      }
      if (id === 'angle') phiM = (Math.max(0, Math.min(360, v)) * Math.PI) / 180;
      else eM = Math.max(K.E_MIN, Math.min(K.E_MAX, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      tm = phiM / K.OMEGA; // 손으로 둔 각에서 이어서 돈다
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const sp = Math.max(0, speed);
      if (!manual) tm += dt * sp;
      apply();
      tone.set(120, !manual && sp > 0 ? 0.12 : 0);
    },
    view: { pos: [1.6, 2.6, 3.9], target: [0, 1.55, 0] },
    dispose(): void {
      tone.dispose();
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
