// 092 인형 뽑기의 집게 — 코일이 가운데 쇠 막대를 끌어 올리면, 막대와 고정된 통에 함께 이어진 세 발이 안쪽으로 돌아 오므라든다.
// 설계표 docs/modern100-sheets/092.md · 식과 링크 모양은 kit/k092.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초). 조작은 2단계의 쇠 막대 높이.
// 좌표: 앞 +z, 오른쪽 +x, 위 +y. 집게 로컬은 통 밑 기준 y 0, 세 발의 바깥쪽 각 α = 0°·120°·240°(방향 (cos α, 0, −sin α)).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k092';

const DEG = Math.PI / 180;
const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식) */
interface Adder {
  add(...o: THREE.Object3D[]): void;
}
function makeTip(name: string, x: number, y: number, z: number, parent: Adder): THREE.Mesh {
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

/** x–z 평면 판: 모양은 (x, −z) 로 적고 y0 ~ y1 로 눌러 올린다 */
function plateXZ(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}
const rectShape = (x0: number, x1: number, y0: number, y1: number): THREE.Shape =>
  shapeFrom([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ]);

// ───────────── 납작한 화살표(카메라에서 세모로 보이게 면을 돌린다) ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
const HEAD = 0.08;
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.55);
  m.side = THREE.DoubleSide;
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.PlaneGeometry(1, 0.032);
  sg.translate(0.5, 0, 0);
  const tri = new THREE.Shape();
  tri.moveTo(0, -0.044);
  tri.lineTo(HEAD, 0);
  tri.lineTo(0, 0.044);
  tri.closePath();
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(new THREE.ShapeGeometry(tri), m), `${name}Head`);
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
  grp.visible = false;
  return { grp, shaft, head };
}
const _z = new THREE.Vector3();
const _y = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
/** tail 에서 dir(단위)로 길이 len. 면의 법선은 카메라 cam 을 향하게(방향과 수직인 성분) */
function putArrow(a: Arrow, tail: THREE.Vector3, dir: THREE.Vector3, len: number, cam: THREE.Vector3): void {
  a.grp.position.copy(tail);
  _z.copy(cam).sub(tail);
  _z.addScaledVector(dir, -_z.dot(dir));
  if (_z.lengthSq() < 1e-8) _z.set(0, 1, 0).addScaledVector(dir, -dir.y);
  _z.normalize();
  _y.crossVectors(_z, dir);
  _m4.makeBasis(dir, _y, _z);
  a.grp.quaternion.setFromRotationMatrix(_m4);
  a.shaft.scale.x = Math.max(0.001, len - HEAD);
  a.head.position.x = len - HEAD;
}

// ───────────── 집게(함수 claw(k, cut)) ─────────────
const HOUSE: V2[] = [
  [0.06, -0.04],
  [0.26, -0.04],
  [0.26, 0.8],
  [0.025, 0.8],
  [0.025, 0.74],
  [0.23, 0.74],
  [0.23, 0],
  [0.06, 0]
];
function coilOutline(): V2[] {
  // 바깥 반지름 .23: 통 안쪽 벽(.23)에 맞닿는다(설계표의 .22 는 어디에도 닿지 않아 코일이 떠 보인다)
  const p: V2[] = [
    [0.12, 0.04],
    [0.23, 0.04]
  ];
  const n = 7;
  const h = 0.62 / n;
  for (let i = 0; i < n; i++) {
    const yc = 0.04 + h * (i + 0.5);
    p.push([0.23, yc - 0.01], [0.222, yc - 0.01], [0.222, yc + 0.01], [0.23, yc + 0.01]);
  }
  p.push([0.23, 0.66], [0.12, 0.66]);
  return p;
}

interface Claw {
  root: THREE.Group;
  plunger: THREE.Group;
  feet: THREE.Group[];
  links: THREE.Group[];
  housing: THREE.Mesh;
  k: number;
  setPose(u: number, on: boolean): void;
  pz: K.Pose;
  tips: Record<string, THREE.Mesh>;
}

function makeClaw(k: number, cut: boolean, tagName: string): Claw {
  const root = named(new THREE.Group(), `claw_${tagName}`);
  const sc = <T extends THREE.BufferGeometry>(g: T): T => {
    g.scale(k, k, k);
    return g;
  };
  const prof = (p: V2[]): V2[] => p.map(([r, y]) => [r * k, y * k] as V2);
  const phi0 = cut ? Math.PI / 2 : 0;
  const phiL = cut ? Math.PI : Math.PI * 2;
  const metal = { roughness: 0.4, metalness: 0.3 };
  const matHouse = paint(0x41566d, { roughness: 0.5, metalness: 0.15 });
  const matCoil = paint(0xc87545, { roughness: 0.45, metalness: 0.45 });
  const matCore = paint(0x63717c, { roughness: 0.45, metalness: 0.4 });
  const matRing = paint(0x778c98, metal);
  const matRod = paint(0xd84b3f, { roughness: 0.4, metalness: 0.3 });
  const matHub = paint(0x9e2f27, { roughness: 0.4, metalness: 0.3 });
  const matLink = paint(BLUE, { roughness: 0.4, metalness: 0.15 });
  const matFoot = paint(ORANGE, { roughness: 0.4, metalness: 0.15 });
  const matPin = steel();
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  matCut.side = THREE.DoubleSide;

  // 통·코일·고정된 쇠(2단계는 z ≤ 0 의 절반)
  const housing = named(mesh(lathe(prof(HOUSE), 72, phi0, phiL), matHouse), 'coilHousing');
  root.add(housing);
  const coil = named(mesh(lathe(prof(coilOutline()), 72, phi0, phiL), matCoil), 'coil');
  root.add(coil);
  const core = named(
    mesh(
      lathe(
        prof([
          [0, 0.66],
          [0.1, 0.66],
          [0.1, 0.74],
          [0, 0.74]
        ]),
        72,
        phi0,
        phiL
      ),
      matCore
    ),
    'fixedCore'
  );
  root.add(core);
  if (cut) {
    // 통의 잘린 면은 살구색. 코일과 고정된 쇠는 속 부품이라 잘린 면도 자기 색(코일은 켜고 끄는 색이 보이게)
    const film = (poly: V2[], name: string, mat: THREE.Material): THREE.Mesh => {
      const g = new THREE.ShapeGeometry([shapeFrom(poly), shapeFrom(poly.map(([r, y]) => [-r, y] as V2))]);
      const f = named(mesh(sc(g), mat), name);
      f.castShadow = false;
      f.position.z = 0.003 * k;
      return f;
    };
    root.add(film(HOUSE, 'coilHousingCut', matCut));
    root.add(film(coilOutline(), 'coilCutFace', matCoil));
    const cg = new THREE.ShapeGeometry(rectShape(-0.1, 0.1, 0.66, 0.74));
    const cf = named(mesh(sc(cg), matCore), 'fixedCoreCut');
    cf.castShadow = false;
    cf.position.z = 0.003 * k;
    root.add(cf);
  }

  // 통 고리와 H 쪽 귀
  const ringParts: THREE.BufferGeometry[] = [
    lathe(
      prof([
        [0.26, 0.04],
        [0.3, 0.04],
        [0.3, 0.16],
        [0.26, 0.16],
        [0.26, 0.04]
      ]),
      72
    )
  ];
  for (const a of K.ALPHA) ringParts.push(sc(K.holderEarGeo()).rotateY(a));
  root.add(named(mesh(merge(ringParts), matRing), 'holderRing'));

  // 막대(플런저): 그룹 y = k(−.36 + u). 쇠와 가는 막대, 허브·목, P 쪽 귀
  const plunger = named(new THREE.Group(), 'plunger');
  root.add(plunger);
  plunger.add(
    named(
      mesh(
        lathe(
          prof([
            [0, -0.03],
            [0.05, -0.03],
            [0.05, 0.42],
            [0.09, 0.42],
            [0.09, 0.8],
            [0, 0.8]
          ]),
          48
        ),
        matRod
      ),
      'plungerRod'
    )
  );
  const hubParts: THREE.BufferGeometry[] = [
    lathe(
      prof([
        [0, -0.035],
        [0.1, -0.035],
        [0.1, 0.04],
        [0, 0.04]
      ]),
      48
    )
  ];
  const earParts: THREE.BufferGeometry[] = [];
  for (const a of K.ALPHA) {
    hubParts.push(sc(K.neckBox()).rotateY(a));
    earParts.push(sc(K.plungerEarGeo()).rotateY(a));
  }
  plunger.add(named(mesh(merge(hubParts), matHub), 'plungerHub'));
  plunger.add(named(mesh(merge(earParts), matRod), 'plungerEars'));

  // 발·고리·핀
  const feet: THREE.Group[] = [];
  const links: THREE.Group[] = [];
  const pinGeo = (half: number): THREE.BufferGeometry => sc(cylGeo('z', K.PIN_R, -half, half, 0, 0, 14));
  for (let i = 0; i < 3; i++) {
    const ag = named(new THREE.Group(), `alpha${i}`);
    ag.rotation.y = K.ALPHA[i]!;
    root.add(ag);
    const foot = named(new THREE.Group(), `claws${i}`);
    foot.add(named(mesh(sc(K.footGeo()), matFoot), `clawBody${i}`));
    foot.add(named(mesh(pinGeo(0.05), matPin), `clawPinP${i}`));
    const pm = named(mesh(pinGeo(0.05), matPin), `clawPinM${i}`);
    pm.position.set(K.A_LEN * k, 0, 0);
    foot.add(pm);
    ag.add(foot);
    feet.push(foot);
    const link = named(new THREE.Group(), `sideLinks${i}`);
    link.position.set(K.HX * k, K.HY * k, 0);
    link.add(named(mesh(sc(K.linkGeo()), matLink), `linkBody${i}`));
    ag.add(link);
    links.push(link);
    const ph = named(mesh(pinGeo(0.064), matPin), `clawPinH${i}`);
    ph.position.set(K.HX * k, K.HY * k, 0);
    ag.add(ph);
  }

  // 벌리는 용수철: 통 밑(y −.04k)에서 아래로, 길이 k(.28 − u)
  const spring = coilSpring('openSpring', 3, 0.085 * k, 0.009 * k, 0x2fae5a);
  spring.group.position.set(0, -0.04 * k, 0);
  spring.group.rotation.z = -Math.PI / 2;
  root.add(spring.group);

  const tips: Record<string, THREE.Mesh> = {};
  tips.house = makeTip(`houseTip_${tagName}`, 0, 0.35 * k, 0.262 * k, root);
  tips.rod = makeTip(`rodTip_${tagName}`, -0.015 * k, 0.15 * k, 0.05 * k, plunger);
  tips.foot = makeTip(`footTip_${tagName}`, 0.55 * k, -0.39 * k, 0.031 * k, feet[0]!);
  tips.link = makeTip(`linkTip_${tagName}`, (K.L_LINK / 2) * k, 0, 0.042 * k, links[0]!);
  if (cut) {
    tips.coil = makeTip(`coilTip_${tagName}`, -0.17 * k, 0.42 * k, 0.004, root);
    // 설계표의 y .48 은 u = 0 에서 앞쪽 통 고리에 가려진다 → 고리보다 위인 .62
    tips.steel = makeTip(`steelTip_${tagName}`, -0.045 * k, 0.62 * k, 0.079 * k, plunger);
    tips.core = makeTip(`coreTip_${tagName}`, 0.055 * k, 0.7 * k, 0.004, root);
    tips.pin = makeTip(`pinTip_${tagName}`, 0, 0, 0.051 * k, feet[0]!);
  }

  const pz = K.newPose();
  const setPose = (u: number, on: boolean): void => {
    K.pose(u, pz);
    plunger.position.y = k * (K.PY0 + u);
    for (let i = 0; i < 3; i++) {
      feet[i]!.position.set(k * pz.px, k * pz.py, 0);
      feet[i]!.rotation.z = pz.psi;
      links[i]!.rotation.z = pz.hm;
    }
    spring.set(k * K.springLen(u));
    matCoil.color.setHex(on ? 0xffc22e : 0xc87545);
    matCoil.emissive.setHex(on ? 0x8a5a00 : 0x000000);
  };
  return { root, plunger, feet, links, housing, k, setPose, pz, tips };
}

export default function buildD092(): ModernModel {
  const g = new THREE.Group();
  // 바닥 틀은 하나만 두고(검사기가 하나만 받침으로 안다) 1·2단계에서는 4.2 × 2.4 로 줄여 쓴다
  const stand = floorStand(4.5, 2.6);
  g.add(stand);
  // 단계별 부품은 모두 g 의 바로 아래에 두고(검사기가 부품마다 상자를 보므로) 단계별로 보이기만 바꾼다
  const reg: { o: THREE.Object3D; st: number }[] = [];
  const stageAdder = (st: number): Adder => ({
    add(...os: THREE.Object3D[]): void {
      for (const o of os) {
        reg.push({ o, st });
        g.add(o);
      }
    }
  });
  const g0 = stageAdder(0);
  const g1 = stageAdder(1);
  const g2 = stageAdder(2);

  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshPhysicalMaterial => paint(c, { roughness: 0.55, metalness: 0.1, ...o });
  const matSteel = steel();
  const matWhite = P(0xf4f4f4, { roughness: 0.6 });
  const matDark = P(0x4a5058, { roughness: 0.5, metalness: 0.3 });
  const matMotor = P(0x2f3a44, { roughness: 0.45, metalness: 0.3 });
  const matMark = P(0xe2e8eb, { roughness: 0.5 });
  const matGray = P(0x687d8c, { roughness: 0.5, metalness: 0.2 });

  // ───────────── 0단계 기계 ─────────────
  // 진열대: 바닥, 네 벽, 윗판의 조각. 앞면 x −1.22~−.68, y .24~.66 은 비우고 그 뒤 방(z .08~.75)은 윗면까지 비움
  g0.add(
    named(
      mesh(
        merge([
          boxGeo(-1.35, 1.35, 0.18, 0.24, -0.75, 0.75),
          boxGeo(-1.35, -1.22, 0.24, 0.7, -0.75, 0.75),
          boxGeo(-0.68, 1.35, 0.24, 0.7, -0.75, 0.75),
          boxGeo(-1.22, -0.68, 0.24, 0.7, -0.75, 0.08),
          boxGeo(-1.22, -0.68, 0.66, 0.7, 0.62, 0.75)
        ]),
        P(0x4c8fa5)
      ),
      'cabinetBase'
    )
  );
  const pfs = rectShape(-1.35, 1.35, -0.75, 0.75);
  pfs.holes.push(
    new THREE.Path([new THREE.Vector2(-1.22, -0.62), new THREE.Vector2(-0.68, -0.62), new THREE.Vector2(-0.68, -0.08), new THREE.Vector2(-1.22, -0.08)])
  );
  g0.add(named(mesh(plateXZ(pfs, 0.7, 0.75), P(0xe9d496)), 'playFloor'));
  g0.add(
    named(
      mesh(
        merge([
          boxGeo(-1.24, -1.22, 0.75, 1.05, 0.06, 0.64),
          boxGeo(-0.68, -0.66, 0.75, 1.05, 0.06, 0.64),
          boxGeo(-1.22, -0.68, 0.75, 1.05, 0.06, 0.08),
          boxGeo(-1.22, -0.68, 0.75, 1.05, 0.62, 0.64)
        ]),
        matWhite
      ),
      'exitWalls'
    )
  );
  // 틀: 기둥 넷, 윗막대, 뒤판
  // 틀의 기둥과 윗막대는 따로 두어(상자가 하나로 커지면 안 보이는 곳까지 가림으로 잡힌다) 같은 재질을 나눠 쓴다
  const matFrameBar = P(0x50697c, { metalness: 0.2 });
  let fi = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g0.add(named(mesh(boxGeo(sx * 1.33 - 0.03, sx * 1.33 + 0.03, 0.7, 3.1, sz * 0.73 - 0.03, sz * 0.73 + 0.03), matFrameBar), `cabinetFramePost${fi++}`));
    g0.add(named(mesh(boxGeo(sx * 1.33 - 0.03, sx * 1.33 + 0.03, 3.1, 3.16, -0.76, 0.76), matFrameBar), `cabinetFrameBar${fi++}`));
  }
  for (const sz of [-1, 1]) g0.add(named(mesh(boxGeo(-1.36, 1.36, 3.1, 3.16, sz * 0.73 - 0.03, sz * 0.73 + 0.03), matFrameBar), `cabinetFrameBar${fi++}`));
  g0.add(named(mesh(boxGeo(-1.3, 1.3, 0.75, 3.1, -0.75, -0.73), P(0xc6dce3, { roughness: 0.6 })), 'backPanel'));
  g0.add(
    named(
      mesh(merge([boxGeo(-1.3, -1.24, 2.84, 2.9, -0.73, 0.73), boxGeo(1.24, 1.3, 2.84, 2.9, -0.73, 0.73)]), matSteel),
      'sideRails'
    )
  );

  // 앞뒤로 가는 틀(z 만 움직인다)
  const gantry = named(new THREE.Group(), 'gantry');
  g0.add(gantry);
  gantry.add(named(mesh(merge([boxGeo(-1.14, 1.14, 2.92, 2.98, -0.17, -0.14), boxGeo(-1.14, 1.14, 2.92, 2.98, 0.14, 0.17)]), P(0xf0a23b, { metalness: 0.2 })), 'gantryRods'));
  gantry.add(named(mesh(merge([boxGeo(-1.22, -1.14, 2.91, 2.99, -0.22, 0.22), boxGeo(1.14, 1.22, 2.91, 2.99, -0.22, 0.22)]), P(0xf0a23b, { metalness: 0.2 })), 'gantryEnds'));
  const gAxles: THREE.BufferGeometry[] = [];
  const gWheels: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a0 = sx > 0 ? 1.22 : -1.25;
      gAxles.push(cylGeo('x', 0.015, a0, a0 + 0.03, 2.95, sz * 0.17, 12));
      const wg = named(new THREE.Group(), `gantryWheel${sx > 0 ? 'R' : 'L'}${sz > 0 ? 'F' : 'B'}`);
      wg.position.set(sx * 1.27, 2.95, sz * 0.17);
      wg.add(named(mesh(cylGeo('x', 0.05, -0.02, 0.02, 0, 0, 32), matDark), 'wheelBody'));
      wg.add(named(mesh(sx > 0 ? boxGeo(0.02, 0.025, -0.045, 0.045, -0.006, 0.006) : boxGeo(-0.025, -0.02, -0.045, 0.045, -0.006, 0.006), matMark), 'wheelMark'));
      gantry.add(wg);
      gWheels.push(wg);
    }
  }
  gantry.add(named(mesh(merge(gAxles), matSteel), 'gantryAxles'));
  gantry.add(named(mesh(cylGeo('x', 0.04, -1.3, -1.22, 2.95, 0, 24), matMotor), 'gantryMotor'));

  // 좌우 수레(gantry 의 자식, x 만 움직인다). 높이는 세계 y
  const trolley = named(new THREE.Group(), 'trolley');
  gantry.add(trolley);
  const blueCart = P(0x3f83b5, { metalness: 0.2 });
  {
    const fs = rectShape(-0.17, 0.17, 2.76, 3.06);
    const hole = new THREE.Path();
    hole.absarc(-0.07, 2.9, 0.099, 0, Math.PI * 2, true);
    fs.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.02, bevelEnabled: false, curveSegments: 40 });
    fg.translate(0, 0, 0.1);
    trolley.add(named(mesh(merge([fg, boxGeo(-0.17, 0.17, 2.76, 3.06, -0.12, -0.1)]), blueCart), 'trolleySides'));
    trolley.add(named(mesh(merge([boxGeo(-0.17, -0.15, 2.76, 2.8, -0.1, 0.1), boxGeo(0.15, 0.17, 2.76, 2.8, -0.1, 0.1)]), blueCart), 'trolleyEnds'));
    const bs = rectShape(-0.1, 0.1, -0.12, 0.12);
    const bh = new THREE.Path();
    bh.absarc(0, 0, 0.018, 0, Math.PI * 2, true);
    bs.holes.push(bh);
    trolley.add(named(mesh(plateXZ(bs, 2.74, 2.76), blueCart), 'trolleyFloor'));
    trolley.add(named(mesh(cylGeo('z', 0.03, -0.2, -0.12, 0, 3.05, 24), matMotor), 'trolleyMotor'));
  }
  const cWheels: THREE.Group[] = [];
  const cAxles: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wg = named(new THREE.Group(), `cartWheel${sx > 0 ? 'R' : 'L'}${sz > 0 ? 'F' : 'B'}`);
      wg.position.set(sx * 0.12, 3.025, sz * 0.155);
      wg.add(named(mesh(cylGeo('z', 0.045, -0.01, 0.01, 0, 0, 28), matDark), 'wheelBody'));
      wg.add(named(mesh(sz > 0 ? boxGeo(-0.04, 0.04, -0.006, 0.006, 0.01, 0.014) : boxGeo(-0.04, 0.04, -0.006, 0.006, -0.014, -0.01), matMark), 'wheelMark'));
      trolley.add(wg);
      cWheels.push(wg);
      cAxles.push(cylGeo('z', 0.012, sz > 0 ? 0.12 : -0.145, sz > 0 ? 0.145 : -0.12, sx * 0.12, 3.025, 12));
    }
  }
  trolley.add(named(mesh(merge(cAxles), matSteel), 'cartAxles'));
  // 감는 바퀴
  const reelSmall = named(new THREE.Group(), 'reelSmall');
  reelSmall.position.set(-0.07, 2.9, 0);
  reelSmall.add(
    named(
      mesh(
        merge([
          cylGeo('z', 0.07, -0.055, 0.055, 0, 0, 40),
          cylGeo('z', 0.085, 0.055, 0.065, 0, 0, 40),
          cylGeo('z', 0.085, -0.065, -0.055, 0, 0, 40),
          cylGeo('z', 0.015, -0.1, 0.065, 0, 0, 16)
        ]),
        P(0xf2c230, { metalness: 0.2 })
      ),
      'reelSmallBody'
    )
  );
  reelSmall.add(named(mesh(cylGeo('z', 0.014, 0.065, 0.068, 0.055, 0, 20), matWhite), 'reelSmallDot'));
  trolley.add(reelSmall);

  // 인형들
  const mkDoll = (r: number, name: string, band: boolean, color: number): THREE.Group => {
    const dg = named(new THREE.Group(), name);
    dg.add(named(mesh(new THREE.SphereGeometry(r, 44, 30), P(color, { roughness: 0.6 })), `${name}Body`));
    if (band) {
      const bg = new THREE.SphereGeometry(r * 1.006, 44, 6, 0, Math.PI * 2, Math.PI / 2 - 0.17, 0.34);
      const bm = named(mesh(bg, matWhite), `${name}Band`);
      bm.castShadow = false;
      const bw = new THREE.Group();
      bw.rotation.x = 0.5;
      bw.add(bm);
      dg.add(bw);
    }
    return dg;
  };
  const staticDolls: [number, number, number, number][] = [
    [-0.2, 0.9, -0.35, 0x3f83e0],
    [1.0, 0.9, 0.25, 0x8ed05a],
    [0.35, 0.9, 0.45, 0xf07eb0],
    [0.95, 0.9, -0.5, 0xf2992a]
  ];
  staticDolls.forEach(([x, y, z, c], i) => {
    const d = mkDoll(0.15, `toyFixed${i}`, false, c);
    d.position.set(x, y, z);
    g0.add(d);
  });
  const toySmall = mkDoll(K.DOLL0_R, 'toySmall', true, 0x9364c7);
  g0.add(toySmall);

  // 줄과 꼬인 전선(0단계)
  const ropeGeo = (r: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, 1, 10).translate(0, -0.5, 0);
  const smallRope = named(mesh(ropeGeo(0.009), matWhite), 'smallRope');
  g0.add(smallRope);
  const smallCord = coilSpring('smallCord', 14, 0.035, 0.005, 0x27313a);
  smallCord.group.rotation.z = -Math.PI / 2;
  g0.add(smallCord.group);
  const claw0 = makeClaw(0.5, false, 'small');
  g0.add(claw0.root);

  // ───────────── 1단계 시험대 ─────────────
  const matFrame = P(0x687d8c, { roughness: 0.5, metalness: 0.2 });
  {
    const plate = rectShape(-0.4, 0.14, 2.64, 3.08);
    const ah = new THREE.Path();
    ah.absarc(-0.12, 2.92, 0.022, 0, Math.PI * 2, true);
    plate.holes.push(ah);
    const pg = new THREE.ExtrudeGeometry(plate, { depth: 0.06, bevelEnabled: false, curveSegments: 24 });
    pg.translate(0, 0, -0.16);
    const ls = rectShape(-0.12, 0.12, -0.1, 0.16);
    const lh = new THREE.Path();
    lh.absarc(0, 0, 0.025, 0, Math.PI * 2, true);
    ls.holes.push(lh);
    g1.add(
      named(
        mesh(
          merge([
            boxGeo(-1.4, -1.3, 0.18, 3.16, -0.56, -0.44),
            boxGeo(1.3, 1.4, 0.18, 3.16, -0.56, -0.44),
            boxGeo(-1.4, 1.4, 3.08, 3.18, -0.56, -0.44),
            boxGeo(-0.4, 0.14, 3.08, 3.18, -0.44, -0.1),
            pg,
            plateXZ(ls, 2.6, 2.64)
          ]),
          matFrame
        ),
        'labFrame'
      )
    );
  }
  const bigReel = named(new THREE.Group(), 'bigReel');
  bigReel.position.set(-0.12, 2.92, 0);
  bigReel.add(
    named(
      mesh(
        merge([
          cylGeo('z', 0.12, -0.07, 0.07, 0, 0, 48),
          cylGeo('z', 0.15, 0.07, 0.09, 0, 0, 48),
          cylGeo('z', 0.15, -0.09, -0.07, 0, 0, 48),
          cylGeo('z', 0.022, -0.16, 0.09, 0, 0, 20)
        ]),
        P(0xf2c230, { metalness: 0.2 })
      ),
      'bigReelBody'
    )
  );
  bigReel.add(named(mesh(cylGeo('z', 0.018, 0.09, 0.093, 0.09, 0, 20), matWhite), 'bigReelDot'));
  g1.add(bigReel);
  g1.add(named(mesh(cylGeo('z', 0.13, -0.4, -0.16, -0.12, 2.92, 36), matMotor), 'bigReelMotor'));
  const bigRope = named(mesh(ropeGeo(0.014), matWhite), 'bigRope');
  g1.add(bigRope);
  const bigCord = coilSpring('bigCord', 10, 0.05, 0.007, 0x27313a);
  bigCord.group.rotation.z = -Math.PI / 2;
  g1.add(bigCord.group);
  g1.add(named(mesh(boxGeo(-0.55, 0.55, 0.18, 0.24, -0.45, 0.45), P(0x4c8fa5)), 'toyPlatform'));
  const toyBig = mkDoll(K.DOLL1_R, 'toyBig', true, 0x9364c7);
  g1.add(toyBig);
  const claw1 = makeClaw(0.85, false, 'lab');
  g1.add(claw1.root);

  // ───────────── 2단계 받침 ─────────────
  g2.add(named(mesh(boxGeo(-1.35, -1.27, 0.18, 3.1, -0.1, 0.1), matGray), 'supportPillarL'));
  g2.add(named(mesh(boxGeo(1.27, 1.35, 0.18, 3.1, -0.1, 0.1), matGray), 'supportPillarR'));
  g2.add(named(mesh(boxGeo(-1.35, 1.35, 3.1, 3.2, -0.1, 0.1), matGray), 'supportBeam'));
  g2.add(named(mesh(cylGeo('y', 0.035, 2.84, 3.1, 0, 0, 20), matGray), 'supportRod'));
  const claw2 = makeClaw(1.3, true, 'link');
  claw2.root.position.set(0, 1.8, 0);
  g2.add(claw2.root);

  // ───────────── 화살표 ─────────────
  const takeArrow = makeArrow('takeForce', 0x7a4fd0);
  const tipArrows = [0, 1, 2].map((i) => makeArrow(`tipForce${i}`, 0xd8362f));
  const magnetArrow = makeArrow('magnetForce', 0x1769d2);
  const springArrow = makeArrow('springForce', 0x0e7a34);
  g.add(takeArrow.grp, ...tipArrows.map((a) => a.grp), magnetArrow.grp, springArrow.grp);

  // ───────────── 이름표와 지시선 끝 ─────────────
  const stG = [named(new THREE.Group(), 'stage0Tags'), named(new THREE.Group(), 'stage1Tags'), named(new THREE.Group(), 'stage2Tags')];
  g.add(...stG);
  // 힘 이름표는 화살표 끝 바로 옆에 두므로 지시선이 없다(대상 메시가 없는 빈 그룹을 대상으로 준다)
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D): THREE.Group => {
    const lg = named(new THREE.Group(), `label_${st}_${text}`);
    lg.scale.setScalar(k);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    stG[st]!.add(lg);
    return lg;
  };
  const tTrolley = makeTip('trolleyTip', 0.13, 2.82, 0.121, trolley);
  const tGantry = makeTip('gantryTip', -1.18, 2.95, 0.221, gantry);
  const cordEnd = smallCord.group.getObjectByName('smallCordEnd')!;
  const tToy0 = makeTip('toySmallTip', 0, 0, 0.151, toySmall);
  const tHole = makeTip('exitWallTip', -1.0, 0.95, 0.641, g0);
  const tReel1 = makeTip('bigReelTip', -0.22, 2.98, 0.091, g1);
  const tRope1 = makeTip('bigRopeTip', 0, 2.78, 0.015, g1);
  const cord1End = bigCord.group.getObjectByName('bigCordEnd')!;
  const tToy1 = makeTip('toyBigTip', -0.12, 0, 0.226, toyBig);
  const springEnd2 = claw2.root.getObjectByName('openSpringEnd')!;

  const lb = {
    cart: addLab(0, '좌우 수레', 0.68, tTrolley),
    gantry: addLab(0, '앞뒤로 가는 틀', 0.68, tGantry),
    cord0: addLab(0, '줄과 꼬인 전선', 0.68, cordEnd),
    claw0: addLab(0, '집게', 0.68, claw0.tips.house!),
    doll0: addLab(0, '둥근 인형', 0.62, tToy0),
    hole: addLab(0, '나오는 구멍', 0.68, tHole),
    reel1: addLab(1, '감는 바퀴', 0.6, tReel1),
    rope1: addLab(1, '줄', 0.56, tRope1),
    cord1: addLab(1, '꼬인 전선', 0.56, cord1End),
    house1: addLab(1, '코일이 든 통', 0.6, claw1.tips.house!),
    rod1: addLab(1, '가운데 쇠 막대', 0.6, claw1.tips.rod!),
    link1: addLab(1, '연결 고리', 0.56, claw1.tips.link!),
    foot1: addLab(1, '집게 발', 0.6, claw1.tips.foot!),
    doll1: addLab(1, '둥근 인형', 0.6, tToy1),
    push1: addLab(1, '발이 인형을 미는 힘', 0.5, noLeader),
    coil2: addLab(2, '코일', 0.56, claw2.tips.coil!),
    rod2: addLab(2, '가운데 쇠 막대', 0.56, claw2.tips.steel!),
    core2: addLab(2, '고정된 쇠', 0.52, claw2.tips.core!),
    spring2: addLab(2, '벌리는 용수철', 0.56, springEnd2),
    link2: addLab(2, '연결 고리', 0.56, claw2.tips.link!),
    foot2: addLab(2, '집게 발', 0.56, claw2.tips.foot!),
    pin2: addLab(2, '막대와 발의 핀', 0.52, claw2.tips.pin!),
    magnet2: addLab(2, '코일이 끄는 힘', 0.5, noLeader),
    springF2: addLab(2, '용수철이 미는 힘', 0.5, noLeader)
  };

  // ───────────── 상태와 장면 ─────────────
  const views = [
    { pos: [0.35, 2.45, 5.65] as [number, number, number], target: [0, 1.64, 0] as [number, number, number] },
    { pos: [0.35, 1.95, 4.85] as [number, number, number], target: [0.02, 1.66, 0] as [number, number, number] },
    { pos: [0.15, 1.95, 4.65] as [number, number, number], target: [0.02, 1.66, 0] as [number, number, number] }
  ];
  const camPos = views.map((v) => v3(v.pos[0], v.pos[1], v.pos[2]));
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = 50;
  let rod = CTL0;
  const r0 = K.newRun();
  const r1 = K.newRun();
  let u2now = 0;
  let on2 = false;
  const tmpA = v3(0, 0, 0);
  const tmpD = v3(0, 0, 0);
  const tipTmp: [number, number] = [0, 0];

  const sizeOf = (d: K.Doll): number => Math.max(0.001, d.size);

  // ───────────── 조작(쇠막대 높이)을 모든 단계에서 쓰기 위한 것 ─────────────
  // 자동 ↔ 조작을 바꿀 때 막대가 한 번에 옮겨 가지 않도록 0.45초 동안 부드럽게 잇는다(update 의 dt 로 센다)
  const BLEND = 0.45;
  let blendT = BLEND;
  let uFrom = 0;
  let uLast = 0;
  let onShown = false;
  let rodCapped = false;
  let holdForced = false;
  const capPose = K.newPose();
  const capTip: [number, number] = [0, 0];
  /** 인형이 세 발끝을 막는 한계: 열린 자세에서 닫아 가며 처음 닿는 u(인형이 없거나 닿지 않으면 U_MAX) */
  const holdCap = (k: number, cx: number, cy0: number, cz: number, d: K.Doll, R: number): number => {
    if (!d.show || d.size < 0.5) return K.U_MAX;
    const rad = R * d.size + K.TIP_R * k - 2e-4;
    const clear = (u: number): boolean => {
      K.pose(u, capPose);
      K.tipAt(capPose, capTip);
      const r = k * capTip[0];
      const ty = cy0 + k * capTip[1] - d.y;
      for (let i = 0; i < 3; i++) {
        const a = K.ALPHA[i]!;
        const dx = cx + r * Math.cos(a) - d.x;
        const dz = cz - r * Math.sin(a) - d.z;
        if (dx * dx + ty * ty + dz * dz < rad * rad) return false;
      }
      return true;
    };
    if (!clear(0)) return K.U_MAX;
    let prev = 0;
    const N = 40;
    for (let s = 1; s <= N; s++) {
      const u = (K.U_MAX * s) / N;
      if (!clear(u)) {
        let lo = prev;
        let hi = u;
        for (let it = 0; it < 8; it++) {
          const mid = (lo + hi) / 2;
          if (clear(mid)) lo = mid;
          else hi = mid;
        }
        return lo;
      }
      prev = u;
    }
    return K.U_MAX;
  };
  /** 0·1단계의 막대 높이: 자동이면 시간표의 u. 조작이면 막대 높이(인형이 막으면 거기서 멈춤)와 시간표(인형을 들고 있는 동안은 잡은 자세)를 잇는다 */
  const ctlU = (uAuto: number, coil: boolean, k: number, cx: number, cy0: number, cz: number, d: K.Doll, R: number): number => {
    onShown = manual ? uAuto >= K.U_HOLD - 1e-4 : coil;
    if (!manual && blendT >= BLEND) {
      rodCapped = false;
      holdForced = false;
      return uAuto;
    }
    const w = Math.min(1, uAuto / K.U_HOLD);
    const cap = holdCap(k, cx, cy0, cz, d, R);
    let target = uAuto;
    if (manual) {
      const rodU = (K.U_MAX * rod) / 100;
      target = Math.min(rodU, cap) * (1 - w) + K.U_HOLD * w;
      rodCapped = rodU > cap + 1e-4;
      holdForced = w > 0.999 && rodU < K.U_HOLD - 1e-4;
    } else {
      rodCapped = false;
      holdForced = false;
    }
    let u = target;
    if (blendT < BLEND) u = uFrom + (target - uFrom) * K.S(blendT / BLEND);
    return Math.min(u, cap);
  };

  const apply = (): void => {
    if (stage === 0) {
      K.run0(tm, r0);
      const { x, z, y0, lower, u: uAuto, coil, doll, c } = r0;
      const u = ctlU(uAuto, coil, 0.5, x, y0, z, doll, K.DOLL0_R);
      uLast = u;
      gantry.position.z = z;
      trolley.position.x = x;
      for (const w of gWheels) w.rotation.x = K.gantryWheelRot(z);
      for (const w of cWheels) w.rotation.z = K.cartWheelRot(x);
      reelSmall.rotation.z = K.reel0Rot(lower);
      claw0.root.position.set(x, y0, z);
      claw0.setPose(u, onShown);
      smallRope.position.set(x, 2.9, z);
      smallRope.scale.y = K.rope0(y0);
      smallCord.group.position.set(x, 2.74, z);
      smallCord.set(K.cord0(y0));
      toySmall.visible = doll.show;
      toySmall.position.set(doll.x, doll.y, doll.z);
      toySmall.scale.setScalar(sizeOf(doll));
      const take = c >= 12.2 && c < 12.7;
      takeArrow.grp.visible = take;
      if (take) putArrow(takeArrow, tmpA.set(doll.x, doll.y, doll.z + K.DOLL0_R), tmpD.set(0, 0, 1), 0.3, camPos[0]!);
      lb.cart.position.set(x + 0.58, 3.27, z);
      lb.gantry.position.set(-1.8, 2.62, z);
      lb.cord0.position.set(x + 0.56, 2.66, z);
      lb.claw0.position.set(x + 0.58, y0 - 0.02, z);
      lb.doll0.position.set(doll.x + (c > 11 && c < 14 ? 0.62 : 0.7), doll.y - 0.02, doll.z + 0.2);
      lb.doll0.visible = doll.show && (c < 12.2 || c > 14);
      lb.hole.position.set(-1.72, 1.15, 0.6);
    } else if (stage === 1) {
      K.run1(tm, r1);
      const { y0, lower, u: uAuto, coil, doll, c } = r1;
      const u = ctlU(uAuto, coil, 0.85, 0, y0, 0, doll, K.DOLL1_R);
      uLast = u;
      bigReel.rotation.z = K.reel1Rot(lower);
      claw1.root.position.set(0, y0, 0);
      claw1.setPose(u, onShown);
      bigRope.position.set(0.006, 2.92, 0);
      bigRope.scale.y = K.rope1(y0);
      bigCord.group.position.set(0, 2.6, 0);
      bigCord.set(K.cord1(y0));
      toyBig.position.set(0, doll.y, 0);
      // 발이 인형을 미는 힘: 끝이 닿는 점, 인형의 중심을 향한다(각 발의 평면에서 (−cos35°, +sin35°))
      const push = c >= 2.8 && c < 10.1;
      const ctlish = manual || blendT < BLEND;
      K.tipAt(claw1.pz, tipTmp);
      const tipY = tipTmp[1];
      let anyPush = push;
      if (ctlish) anyPush = false;
      for (let i = 0; i < 3; i++) {
        const a = tipArrows[i]!;
        const ca = Math.cos(K.ALPHA[i]!);
        const sa = -Math.sin(K.ALPHA[i]!);
        if (ctlish) {
          // 조작 중에는 발끝이 인형에 실제로 닿았을 때만, 닿은 점에서 인형의 중심 쪽으로
          const tx = 0.85 * tipTmp[0] * ca;
          const ty = y0 + 0.85 * tipY - doll.y;
          const tz = 0.85 * tipTmp[0] * sa;
          const dist = Math.hypot(tx, ty, tz);
          const touch = dist <= K.DOLL1_R + K.TIP_R * 0.85 + 0.004;
          a.grp.visible = touch;
          if (!touch) continue;
          anyPush = true;
          tmpD.set(-tx / dist, -ty / dist, -tz / dist);
          tmpA.set(0, doll.y, 0).addScaledVector(tmpD, -K.DOLL1_R);
          tmpA.addScaledVector(tmpD, -0.26);
          putArrow(a, tmpA, tmpD, 0.26, camPos[1]!);
          continue;
        }
        a.grp.visible = push;
        if (!push) continue;
        const c35 = Math.cos(35 * DEG);
        const s35 = Math.sin(35 * DEG);
        tmpD.set(-c35 * ca, s35, -c35 * sa);
        tmpA.set(ca * c35, -s35, sa * c35).multiplyScalar(K.DOLL1_R);
        tmpA.y += doll.y;
        tmpA.addScaledVector(tmpD, -0.26);
        putArrow(a, tmpA, tmpD, 0.26, camPos[1]!);
      }
      lb.house1.position.set(1.12, y0 + 0.4, 0.1);
      lb.rod1.position.set(-1.15, y0 - 0.12, 0.1);
      lb.link1.position.set(1.05, y0 - 0.02, 0.1);
      lb.foot1.position.set(1.12, y0 - 0.55, 0.1);
      lb.doll1.position.set(-1.05, doll.y, 0.3);
      lb.push1.position.set(0.7, y0 + 0.85 * tipY - 0.12, 0.1);
      lb.push1.visible = anyPush;
      lb.reel1.position.set(-0.95, 2.98, 0.1);
      lb.rope1.position.set(0.72, 2.8, 0.1);
      lb.cord1.position.set(-0.85, 2.48, 0.1);
    } else {
      const u2t = manual ? (K.U_MAX * rod) / 100 : K.u2(tm);
      u2now = blendT < BLEND ? uFrom + (u2t - uFrom) * K.S(blendT / BLEND) : u2t;
      uLast = u2now;
      on2 = !manual && K.coil2(tm);
      claw2.setPose(u2now, on2);
      const showMag = !manual && on2 && u2now > 0;
      magnetArrow.grp.visible = showMag;
      const my = 1.8 + 1.3 * (K.PY0 + u2now + 0.62);
      if (showMag) putArrow(magnetArrow, tmpA.set(0, my, 0.13), tmpD.set(0, 1, 0), 0.28, camPos[2]!);
      springArrow.grp.visible = true;
      const sy = 1.8 + 1.3 * (K.PY0 + u2now + 0.04);
      putArrow(springArrow, tmpA.set(-0.11, sy + 0.26, 0.2), tmpD.set(0, -1, 0), 0.26, camPos[2]!);
      lb.magnet2.visible = showMag;
      lb.magnet2.position.set(0.53, my + 0.28 - 0.06, 0.13);
      lb.springF2.position.set(-0.64, sy, 0.2);
      lb.coil2.position.set(-1.05, 2.62, 0.1);
      lb.rod2.position.set(-1.15, 2.25, 0.1);
      lb.core2.position.set(0.95, 2.98, 0.1);
      lb.spring2.position.set(-1.3, 1.9, 0.1);
      lb.link2.position.set(1.28, 1.92, 0.1);
      lb.foot2.position.set(1.35, 1.05, 0.1);
      lb.pin2.position.set(-1.3, 1.15, 0.5);
    }
    if (stage !== 0) takeArrow.grp.visible = false;
    if (stage !== 1) for (const a of tipArrows) a.grp.visible = false;
    if (stage !== 2) {
      magnetArrow.grp.visible = false;
      springArrow.grp.visible = false;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    blendT = BLEND;
    for (const r of reg) r.o.visible = r.st === stage;
    if (stage === 0) stand.scale.set(1, 1, 1);
    else stand.scale.set(4.2 / 4.5, 1, 2.4 / 2.6);
    stG.forEach((s, k) => (s.visible = k === stage));
    apply();
  };

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage <= 1) {
      out.push({ label: '지금', value: stage === 0 ? K.PHASE0[K.phase0(r0.c)]! : K.PHASE1[K.phase1(r1.c)]! });
      const cl = stage === 0 ? r0.coil : r1.coil;
      out.push({ label: '코일', value: manual ? (onShown ? '켜짐' : '힘을 뺀 설명용 자세') : cl ? '켜짐' : '꺼짐' });
      if (manual) {
        out.push({ label: '쇠막대 높이(끝까지 올라감 = 100%)', value: `${Math.round((100 * uLast) / K.U_MAX)}%` });
        if (rodCapped) out.push({ label: '막힘', value: '인형이 발끝을 막아서 발이 더 오므라들지 않아요.' });
        if (holdForced) out.push({ label: '고정', value: '인형을 옮기는 동안은 발이 인형을 잡은 자세로 두어요.' });
      }
    } else {
      const ps = claw2.pz.psi / DEG;
      out.push({ label: '쇠막대 높이(끝까지 올라감 = 100%)', value: `${Math.round((100 * u2now) / K.U_MAX)}%` });
      out.push({ label: '열린 자세에서 발이 안쪽으로 돈 각', value: `${Math.round(-4 - ps)}°` });
      out.push({ label: '코일', value: manual ? '힘을 뺀 설명용 자세' : on2 ? '켜짐' : '꺼짐' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '수레는 좌우로, 틀은 앞뒤로 움직여요. 감는 바퀴가 줄을 풀고 감아서 집게를 내리고 올려요. 전류는 따로 이어진 꼬인 전선으로 보내요.'
          : stage === 1
            ? '코일이 켜지면 쇠 막대가 올라가고 발끝 셋이 인형의 아래쪽을 안으로 밀어요. 들어 올릴 때는 세 발의 힘과 마찰이 무게를 받쳐요. 전류를 끊으면 용수철과 무게로 발이 벌어져요.'
            : '발의 위쪽은 빨간 막대와 함께 올라가요. 파란 고리는 발의 가운데가 똑같이 올라가지 못하게 붙들어요. 두 핀이 다르게 움직여 발끝이 안쪽으로 돌아요.'
    });
    out.push({ label: '메모', value: '집게와 힘을 설명하려고 같은 자리의 인형을 집는 장면만 만들었어요. 실제로는 매번 잡히는 것이 아니에요. 게임의 결과나 성공하는 방법을 나타내는 모형이 아니에요.' });
    out.push({ label: '메모', value: '기계 안에 손이나 물건을 넣거나 기계를 흔들지 마세요. 인형이 걸리면 관리하는 사람에게 말하세요.' });
    out.push({
      label: '메모',
      value: '코일과 쇠의 자리가 같을 때, 전류를 키우면 쇠를 끄는 힘은 보통 커져요. 하지만 쇠의 자리나 상태에 따라 힘이 달라져서 늘 전류에 정비례하지는 않아요. 발이 인형을 쥐는 힘도 이 힘에 따라 달라질 수 있어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '유리와 조작판, 작은 감속 장치를 뺐어요. 놓은 인형을 꺼내고 다른 인형을 채우는 장면을 줄여 보였어요. 처음에 잡은 인형이 저절로 돌아온 것이 아니에요.'
          : stage === 1
            ? '집게를 크게 하고 좌우와 앞뒤 움직임을 뺐어요. 빨간 화살표는 발이 인형을 미는 힘이에요. 마찰 화살표는 뺐어요. 줄은 집게를 들고, 꼬인 전선은 전류를 보내요. 전선을 다르게 놓는 기계도 있어요.'
            : '통과 코일의 앞쪽 절반을 잘랐어요. 인형이 없으면 발은 더 오므라들 수 있어요. 파란 힘은 쇠 막대를 위로, 초록 힘은 아래로 작용해요. 용수철 없이 무게로 벌어지는 집게도 있어요. 고정 막대와 보는 설명용 받침이에요.'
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
      { id: 'machine', label: '기계 전체', hint: '좌우 수레와 앞뒤로 가는 틀이 집게를 옮겨요. 줄이 풀리고 감길 때 어느 바퀴가 도나요?', view: views[0]! },
      { id: 'grab', label: '집고 들어 올리기', hint: '발끝이 닿은 다음 쇠 막대가 멈추고 인형이 들려요. 줄과 꼬인 전선의 길이를 비교하세요.', view: views[1]! },
      { id: 'link', label: '발이 오므라드는 까닭', hint: '쇠 막대가 오르면 파란 고리는 발의 가운데를 붙들어요. 그래서 발은 어느 쪽으로 도나요?', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'rod', label: '쇠막대 높이(끝까지 올라감 = 100%)', min: 0, max: 100, step: 10, value: CTL0, unit: '%' }],
    presets: [
      { label: '벌린 발', values: { rod: 0 } },
      { label: '중간', values: { rod: 50 } },
      { label: '오므린 발', values: { rod: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'rod') return;
      if (!manual) {
        uFrom = uLast;
        blendT = 0.03;
        manual = true;
      }
      rod = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (manual) {
        uFrom = uLast;
        blendT = 0;
      }
      manual = false;
      rod = CTL0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (blendT < BLEND) blendT = Math.min(BLEND, blendT + dt);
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
