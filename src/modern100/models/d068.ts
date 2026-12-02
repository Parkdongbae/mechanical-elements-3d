// 068 공기 실린더와 방향 밸브 — 전자석이 밸브 막대를 왼쪽으로 당기면 압축 공기가 왼쪽 방으로 들어가 피스톤이 수레를 밀고, 전기를 끊으면 용수철이 막대를 되돌려 피스톤이 수레를 당긴다. 반대쪽 방의 공기는 배기구로 나간다.
// 설계표 docs/modern100-sheets/068.md · 식·점의 길·회전체·관은 kit/k068.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작(2026-12-02): 밸브 자리·조임 칸과 빠른 선택(내밀기·당기기·멈춤·천천히).
// 0단계는 닫힌 겉모습, 1단계는 앞(z = 0)을 자른 전체와 공기의 점, 2단계는 밸브와 짧은 관만 크게. 확대·단순화한 설명 모형이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, merge, mesh, polygonFace, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k068';
import { boxGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const AX = 2.5;
const VY = 1.15;
const PI = Math.PI;

interface Arrow {
  grp: THREE.Group;
  set(len: number): void;
}

/** +x 방향 화살표(밑변 0, 끝 len). 깊이 검사를 끄고 나중에 그린다. 길이는 크기로만 바꾼다 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  sg.rotateZ(-PI / 2);
  const hg = new THREE.ConeGeometry(0.04, 0.075, 16);
  hg.rotateZ(-PI / 2);
  const shaft = mesh(sg, m);
  const head = mesh(hg, m);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const sl = Math.max(0.005, len - 0.075);
    shaft.scale.x = sl;
    shaft.position.x = sl / 2;
    head.position.x = len - 0.0375;
  };
  set(0.2);
  return { grp, set };
}

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

const boxes = (rs: K.R4[], z0: number, z1: number): THREE.BufferGeometry[] => rs.map((r) => boxGeo(r[0], r[1], r[2], r[3], z0, z1));

/** 네 점(두 삼각형)의 얇은 판 */
function quadGeo(p: [number, number, number][]): THREE.BufferGeometry {
  const a = p[0]!;
  const b = p[1]!;
  const c = p[2]!;
  const d = p[3]!;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geo.computeVertexNormals();
  return geo;
}

/** 실린더와 관이 이어지는 곳의 옆벽(앞쪽이 열린 길). yz 단면을 x 로 .03 압출 */
function channelWallGeo(xc: number): THREE.BufferGeometry[] {
  const R = 0.31;
  const te = Math.asin(0.28 / R);
  const pts: V2[] = [[2.12, -0.28], [2.12, 0], [2.19, 0]];
  const n = 10;
  for (let i = 1; i <= n; i++) {
    const th = (te * i) / n;
    pts.push([AX - R * Math.cos(th), -R * Math.sin(th)]);
  }
  const out: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const g = extrude(shapeFrom(pts), 0.03);
    permuteXYZtoZXY(g);
    g.translate(xc + sx * 0.075, 0, 0);
    out.push(g);
  }
  return out;
}

export default function buildD068(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 2.5));

  // ───────────── 재질 ─────────────
  const matBoard = paint(0x5f7888);
  const matBarrel = paint(0x85a7bd);
  const matBarrelEdge = paint(0x85a7bd);
  matBarrelEdge.side = THREE.DoubleSide;
  const matCaps = paint(0x52758d);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matPiston = paint(0xd85a4d);
  const matRod = paint(0xf2bf32);
  const matCart = paint(0x566d7e);
  const matCargo = paint(0x80bfdc);
  const matRail = steel({ color: 0xcfd8df });
  const matWall = paint(0x9fb4c2);
  const matBack = paint(0xdfe9ef);
  const matValve = paint(0x7f95a6);
  const matSpool = paint(0x4d91c8);
  const matIron = paint(0x688977);
  const matFixed = paint(0x536a7a);
  const matCoil = paint(0xc87545);
  matCoil.emissive.setHex(0xd8601c);
  matCoil.emissiveIntensity = 0;
  const matNeedle = paint(0xd85a4d);
  const matSupport = paint(0x586f80);
  const matDark = paint(0x1f2a33);
  const matCoilBox = paint(0xb06a3c);

  const noShadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    return m;
  };

  // ═════════════ 벽판 ═════════════
  g.add(named(mesh(boxGeo(-2.15, 2.15, 0.18, 3.0, -0.46, -0.4), matBoard), 'backBoard'));

  // ═════════════ 항상 있는 밸브 몸의 받침 ═════════════
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.95, -0.8, 0.78, 1.44, -0.4, -0.3),
          boxGeo(0.8, 0.95, 0.78, 1.44, -0.4, -0.3),
          boxGeo(-1.9, -1.76, 0.9, 1.4, -0.4, -0.3)
        ]),
        matSupport
      ),
      'valveFoot'
    )
  );

  // ═════════════ 0단계: 닫힌 겉모습 look ═════════════
  const lookG = named(new THREE.Group(), 'look');
  g.add(lookG);
  const cylLook = named(new THREE.Group(), 'cylinderLook');
  lookG.add(cylLook);
  {
    const barrel = revX68([[-1.9, 0.25], [-0.38, 0.25], [-0.38, 0.31], [-1.9, 0.31]]);
    cylLook.add(named(mesh(barrel, matBarrel), 'cylinderBarrel'));
    cylLook.add(named(mesh(revX68([[-2.06, 0], [-1.9, 0], [-1.9, 0.31], [-2.06, 0.31]]), matCaps), 'cylinderCapL'));
    cylLook.add(named(mesh(revX68([[-0.38, 0.1025], [-0.2, 0.1025], [-0.2, 0.31], [-0.38, 0.31]]), matCaps), 'cylinderCapR'));
  }
  const rodLook = named(new THREE.Group(), 'pistonRodLook');
  rodLook.add(named(mesh(revX68([[-1.6, 0], [0.1, 0], [0.1, 0.10206], [-1.6, 0.10206]]), matRod), 'pistonRod'));
  lookG.add(rodLook);
  addTip('tipRodLook', rodLook, -0.05, 2.58, 0.064);
  addTip('tipBarrelLook', lookG, -1.15, 2.73, 0.214);
  lookG.add(
    named(mesh(boxGeo(-1.75, -1.65, 2.3, 2.7, -0.4, -0.31), matSupport), 'cylinderFootL'),
    named(mesh(boxGeo(-0.65, -0.55, 2.3, 2.7, -0.4, -0.31), matSupport), 'cylinderFootR')
  );
  // 닫힌 네모 관(같은 중심선, 폭 .18, z −.30~−.02)과 받침
  {
    const lines: [number, number][][] = [
      [[-1.84, 2.36], [-1.84, 1.66], [-0.3, 1.66], [-0.3, 1.5]],
      [[-0.44, 2.36], [-0.44, 1.9], [0.3, 1.9], [0.3, 1.5]],
      [[2.1, 0.4], [0, 0.4], [0, 0.72]]
    ];
    const parts: THREE.BufferGeometry[] = [];
    const feet: THREE.BufferGeometry[] = [];
    for (const ln of lines) {
      const { plates } = K.pipeRects(ln);
      parts.push(...boxes(plates, -0.3, -0.02));
      feet.push(...footRects(ln, -0.4, -0.3));
    }
    lookG.add(named(mesh(merge(parts), matWall), 'closedPipes'));
    lookG.add(named(mesh(merge(feet), matSupport), 'closedPipeFeet'));
  }
  // 닫힌 밸브 상자와 코일 상자
  lookG.add(
    named(
      mesh(merge([boxGeo(-1.16, 1.16, 0.72, 1.5, -0.3, 0.18), boxGeo(-1.4, -1.16, 0.95, 1.5, -0.3, 0.18)]), matValve),
      'valveBox'
    ),
    named(mesh(boxGeo(-2.1, -1.4, 0.88, 1.42, -0.3, 0.18), matCoilBox), 'coilBox'),
    // 아래쪽 배기 구멍(±.64)을 짙게
    named(
      mesh(
        merge([
          boxGeo(-0.74, -0.54, 0.716, 0.72, -0.3, 0.18),
          boxGeo(0.54, 0.74, 0.716, 0.72, -0.3, 0.18),
          boxGeo(-0.74, -0.54, 0.72, 0.78, 0.18, 0.182),
          boxGeo(0.54, 0.74, 0.72, 0.78, 0.18, 0.182)
        ]),
        matDark
      ),
      'exhaustHoleRim'
    )
  );
  addTip('tipValveLook', lookG, 0.75, 1.38, 0.181);
  addTip('tipCoilLook', lookG, -1.72, 1.38, 0.181);
  addTip('tipInPipeLook', lookG, 1.45, 0.49, -0.1);
  addTip('tipExhaustLook', lookG, -0.64, 0.719, 0.1);

  // ═════════════ 수레와 레일(0·1단계) ═════════════
  const cartRoot = named(new THREE.Group(), 'cartRoot');
  g.add(cartRoot);
  const cart = named(new THREE.Group(), 'cart');
  cart.add(
    named(
      mesh(merge([boxGeo(0.1, 0.18, 2.3, 2.66, -0.25, 0.25), boxGeo(0.1, 0.8, 2.2, 2.28, -0.25, 0.25), boxGeo(0.1, 0.18, 2.28, 2.3, -0.25, 0.25)]), matCart),
      'cartBody'
    ),
    named(mesh(boxGeo(0.22, 0.74, 2.28, 2.72, -0.2, 0.2), matCargo), 'cargo')
  );
  addTip('tipCart', cart, 0.48, 2.24, 0.251);
  cartRoot.add(cart, named(mesh(boxGeo(0.02, 2.1, 2.1, 2.2, -0.4, 0.2), matRail), 'cartRail'));

  // ═════════════ 1·2단계: 앞을 자른 그림 cut ═════════════
  const cutG = named(new THREE.Group(), 'cut');
  g.add(cutG);

  // ── 밸브 몸(겹치지 않는 네모, z −.28~0) · 앞 살구판 · 뒤판 ──
  const bodyR: K.R4[] = [
    [-0.54, -0.06, 0.72, 0.95], [0.06, 0.54, 0.72, 0.95],
    [-1.4, -1.36, 0.95, 1.02], [-1.36, -0.66, 0.95, 1.03], [-0.54, -0.06, 0.95, 1.03], [0.06, 0.54, 0.95, 1.03], [0.66, 1.16, 0.95, 1.03],
    [1.1, 1.16, 1.03, 1.27],
    [-1.4, -1.36, 1.28, 1.5], [-1.36, -0.36, 1.27, 1.5], [-0.24, 0.24, 1.27, 1.5], [0.36, 1.16, 1.27, 1.5],
    // 배기 조절 나사가 지나는 바깥 벽(나사 자리만 비움: y .76~.84, z −.18~−.10)
    [-1.16, -0.74, 0.72, 0.76], [-1.16, -0.74, 0.84, 0.95], [0.74, 1.16, 0.72, 0.76], [0.74, 1.16, 0.84, 0.95]
  ];
  const bodyParts: THREE.BufferGeometry[] = [
    ...boxes(bodyR, -0.28, 0),
    boxGeo(-1.16, -0.74, 0.76, 0.84, -0.28, -0.18),
    boxGeo(-1.16, -0.74, 0.76, 0.84, -0.1, 0),
    boxGeo(0.74, 1.16, 0.76, 0.84, -0.28, -0.18),
    boxGeo(0.74, 1.16, 0.76, 0.84, -0.1, 0)
  ];
  // 용수철 벽(막대 구멍 y ±.034, z −.194~−.126)
  const swParts: THREE.BufferGeometry[] = [
    boxGeo(-1.4, -1.36, 1.02, 1.116, -0.28, 0),
    boxGeo(-1.4, -1.36, 1.184, 1.28, -0.28, 0),
    boxGeo(-1.4, -1.36, 1.116, 1.184, -0.28, -0.194),
    boxGeo(-1.4, -1.36, 1.116, 1.184, -0.126, 0)
  ];
  cutG.add(named(mesh(merge(bodyParts), matValve), 'valveBody'));
  cutG.add(named(mesh(merge(swParts), matValve), 'springWall'));
  const plateR: K.R4[] = [...bodyR.slice(0, 12), [-1.16, -0.74, 0.72, 0.95], [0.74, 1.16, 0.72, 0.95], [-1.4, -1.36, 1.02, 1.28], [-2.1, -1.4, 0.88, 0.94], [-2.1, -1.4, 1.36, 1.42]];
  cutG.add(noShadow(named(mesh(merge(boxes(plateR, 0, 0.004)), matCut), 'valveCut')));
  cutG.add(
    named(
      mesh(merge([boxGeo(-1.16, 1.16, 0.72, 1.5, -0.3, -0.28), boxGeo(-1.4, -1.16, 0.95, 1.5, -0.3, -0.28), boxGeo(-2.1, -1.4, 0.88, 1.42, -0.3, -0.28)]), matBack),
      'valveBack'
    )
  );
  // 코일 집(위아래 벽 · 왼쪽 멈춤판 = 고정된 쇠)
  cutG.add(
    named(mesh(merge([boxGeo(-2.1, -1.4, 0.88, 0.94, -0.28, 0), boxGeo(-2.1, -1.4, 1.36, 1.42, -0.28, 0)]), matValve), 'coilHousing'),
    named(mesh(boxGeo(-2.1, -1.96, 0.94, 1.36, -0.28, 0), matFixed), 'fixedCore')
  );
  const coil = named(mesh(merge([boxGeo(-1.96, -1.62, VY + 0.09, VY + 0.2, -0.25, -0.02), boxGeo(-1.96, -1.62, VY - 0.2, VY - 0.09, -0.25, -0.02)]), matCoil), 'coil');
  cutG.add(coil);

  // ── 밸브 막대(x = σ) ──
  const spool = named(new THREE.Group(), 'valveSpool');
  spool.add(
    named(
      mesh(
        merge([
          boxGeo(-0.93, 0.93, VY - 0.045, VY + 0.045, -0.22, -0.1),
          boxGeo(-0.39, -0.21, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(0.21, 0.39, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(-0.93, -0.82, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(0.82, 0.93, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(-1.55, -0.93, VY - 0.03, VY + 0.03, -0.19, -0.13)
        ]),
        matSpool
      ),
      'spoolBody'
    ),
    named(mesh(boxGeo(-1.81, -1.55, VY - 0.07, VY + 0.07, -0.23, -0.03), matIron), 'ironCore')
  );
  addTip('tipSpoolEnd', spool, 0.86, 1.2, 0);
  addTip('tipSpoolLand', spool, 0.3, 1.22, 0);
  cutG.add(spool);

  // ── 되돌리는 용수철 ──
  const spring = coilSpring('returnSpring', 6, 0.055, 0.01, 0x2fae5a);
  spring.group.name = 'returnSpringG';
  spring.group.position.set(-1.36, VY, -0.16);
  cutG.add(spring.group);
  const springEnd = spring.group.getObjectByName('returnSpringEnd')!;

  // ── 배기 조절 나사(y .80, z −.14) ──
  const needleR = K.revX([[0.635, 0], [0.75, 0.035], [1.22, 0.035], [1.22, 0.065], [1.28, 0.065], [1.28, 0]], 0, 2 * PI, 24);
  needleR.translate(0, 0.8, -0.14);
  const needleL = K.revX([[-0.635, 0], [-0.75, 0.035], [-1.22, 0.035], [-1.22, 0.065], [-1.28, 0.065], [-1.28, 0]], 0, 2 * PI, 24);
  needleL.translate(0, 0.8, -0.14);
  const needleRM = named(mesh(needleR, matNeedle), 'needleR');
  const needleLM = named(mesh(needleL, matNeedle), 'needleL');
  cutG.add(needleRM, needleLM);
  addTip('tipNeedleHead', needleLM, -1.25, 0.8, -0.075);

  // ── 밸브 쪽 지시선 끝 ──
  addTip('tipValve', cutG, 1.0, 1.4, 0.005);
  addTip('tipCoil', cutG, -1.72, 1.33, -0.019);
  addTip('tipInPipe', cutG, 1.5, 0.325, 0.005);
  addTip('tipExL', cutG, -0.76, 0.74, 0.005);
  addTip('tipExR', cutG, 0.76, 0.74, 0.005);

  // ═════════════ 1단계: 실린더·피스톤·긴 관 cylG / pipeG ═════════════
  const cylG = named(new THREE.Group(), 'cylinderCut');
  cutG.add(cylG);
  {
    const half = (prof: K.Prof, p0 = PI / 2, pl = PI, segs = 24): THREE.BufferGeometry => {
      const gg = K.revX(prof, p0, pl, segs);
      gg.translate(0, AX, 0);
      return gg;
    };
    const wall = (x0: number, x1: number): K.Prof => [[x0, 0.25], [x1, 0.25], [x1, 0.31], [x0, 0.31]];
    // 통: 가운데는 반쪽 전체, 관이 이어지는 두 구간은 아래쪽 잘린 면에서 뒤로 30° 비움
    cylG.add(
      named(mesh(merge([half(wall(-1.78, -0.5)), half(wall(-1.9, -1.78), (2 * PI) / 3, (5 * PI) / 6, 20), half(wall(-0.5, -0.38), (2 * PI) / 3, (5 * PI) / 6, 20)]), matBarrel), 'cylinderBarrel')
    );
    const edge = (x0: number, x1: number): THREE.BufferGeometry => {
      const s3 = Math.sin((2 * PI) / 3);
      return quadGeo([
        [x0, AX - s3 * 0.25, -0.125],
        [x1, AX - s3 * 0.25, -0.125],
        [x1, AX - s3 * 0.31, -0.155],
        [x0, AX - s3 * 0.31, -0.155]
      ]);
    };
    cylG.add(named(mesh(merge([edge(-1.9, -1.78), edge(-0.5, -0.38)]), matBarrelEdge), 'cylinderOpeningEdge'));
    cylG.add(
      named(mesh(half([[-2.06, 0], [-1.9, 0], [-1.9, 0.31], [-2.06, 0.31]]), matCaps), 'cylinderCapL'),
      named(mesh(half([[-0.38, 0.1025], [-0.2, 0.1025], [-0.2, 0.31], [-0.38, 0.31]]), matCaps), 'cylinderCapR')
    );
    cylG.add(
      noShadow(
        named(
          mesh(
            merge(
              boxes(
                [
                  [-1.9, -0.38, AX + 0.25, AX + 0.31],
                  [-1.78, -0.5, AX - 0.31, AX - 0.25],
                  [-2.06, -1.9, AX - 0.31, AX + 0.31],
                  [-0.38, -0.2, AX + 0.1025, AX + 0.31],
                  [-0.38, -0.2, AX - 0.31, AX - 0.1025]
                ],
                0,
                0.004
              )
            ),
            matCut
          ),
          'cylinderCut'
        )
      )
    );
    // 관이 이어지는 두 곳의 옆벽·뒤판
    cylG.add(named(mesh(merge([...channelWallGeo(-1.84), ...channelWallGeo(-0.44)]), matWall), 'channelWalls'));
    cylG.add(named(mesh(merge([boxGeo(-1.93, -1.75, 2.12, 2.367, -0.3, -0.28), boxGeo(-0.53, -0.35, 2.12, 2.367, -0.3, -0.28)]), matBack), 'channelBack'));
    cylG.add(
      named(mesh(boxGeo(-1.75, -1.65, 2.3, 2.7, -0.4, -0.31), matSupport), 'cylinderFootL'),
      named(mesh(boxGeo(-0.65, -0.55, 2.3, 2.7, -0.4, -0.31), matSupport), 'cylinderFootR')
    );
    addTip('tipRoomL', cylG, -1.84, 2.3, 0);
    addTip('tipRoomR', cylG, -0.42, 2.3, 0);
  }
  // 피스톤과 막대(반쪽 + 자기 색의 잘린 면). 그룹 x = 이동 거리
  const pistonRoot = named(new THREE.Group(), 'pistonRoot');
  {
    const hf = (prof: K.Prof): THREE.BufferGeometry => {
      const gg = K.revX(prof, PI / 2, PI, 24);
      gg.translate(0, AX, 0);
      return gg;
    };
    pistonRoot.add(named(mesh(hf([[-1.78, 0], [-1.6, 0], [-1.6, 0.248], [-1.78, 0.248]]), matPiston), 'piston'));
    pistonRoot.add(named(mesh(hf([[-1.6, 0], [0.1, 0], [0.1, 0.10206], [-1.6, 0.10206]]), matRod), 'pistonRodCut'));
    const face = (x0: number, x1: number, r: number, mat: THREE.Material, nm: string): void => {
      pistonRoot.add(noShadow(named(mesh(polygonFace([[x0, AX - r], [x1, AX - r], [x1, AX + r], [x0, AX + r]]), mat), nm)));
    };
    face(-1.78, -1.6, 0.248, matPiston, 'pistonFace');
    face(-1.6, 0.1, 0.10206, matRod, 'pistonRodFace');
    addTip('tipPiston', pistonRoot, -1.69, 2.7, 0.003);
    addTip('tipRodCut', pistonRoot, -0.1, 2.59, 0.003);
  }
  cutG.add(pistonRoot);

  // 긴 관(앞을 튼 네모 관: 벽 z −.28~0, 뒤판 z −.30~−.28)과 받침
  const pipeG = named(new THREE.Group(), 'longPipes');
  cutG.add(pipeG);
  {
    const lines: [number, number][][] = [
      [[-1.84, 2.12], [-1.84, 1.66], [-0.3, 1.66], [-0.3, 1.5]],
      [[-0.44, 2.12], [-0.44, 1.9], [0.3, 1.9], [0.3, 1.5]],
      [[2.1, 0.4], [0, 0.4], [0, 0.72]]
    ];
    const w: THREE.BufferGeometry[] = [];
    const p: THREE.BufferGeometry[] = [];
    const f: THREE.BufferGeometry[] = [];
    for (const ln of lines) {
      const r = K.pipeRects(ln);
      w.push(...boxes(r.walls, -0.28, 0));
      p.push(...boxes(r.plates, -0.3, -0.28));
      f.push(...footRects(ln, -0.4, -0.3));
    }
    pipeG.add(named(mesh(merge(w), matWall), 'pipeWalls'));
    pipeG.add(named(mesh(merge(p), matBack), 'pipeBack'));
    pipeG.add(named(mesh(merge(f), matSupport), 'pipeFeet'));
  }

  // ═════════════ 2단계: 밸브에 붙은 짧은 관 stubG ═════════════
  const stubG = named(new THREE.Group(), 'shortPipes');
  cutG.add(stubG);
  {
    const lines: [number, number][][] = [
      [[-0.3, 1.5], [-0.3, 1.66]],
      [[0.3, 1.5], [0.3, 1.66]],
      [[0, 0.4], [0, 0.72]]
    ];
    const w: THREE.BufferGeometry[] = [];
    const p: THREE.BufferGeometry[] = [];
    for (const ln of lines) {
      const r = K.pipeRects(ln);
      w.push(...boxes(r.walls, -0.28, 0));
      p.push(...boxes(r.plates, -0.3, -0.28));
    }
    stubG.add(named(mesh(merge(w), matWall), 'stubWalls'));
    stubG.add(named(mesh(merge(p), matBack), 'stubBack'));
    stubG.add(named(mesh(boxGeo(-0.09, 0.09, 0.4, 0.72, -0.4, -0.3), matSupport), 'stubFoot'));
    addTip('tipStubL', stubG, -0.37, 1.58, 0.005);
    addTip('tipStubR', stubG, 0.37, 1.58, 0.005);
    addTip('tipStubIn', stubG, 0.075, 0.55, 0.005);
  }

  // ═════════════ 공기의 점 ═════════════
  const S = K.DS;
  const NIN = Math.floor((K.IN_LEN + K.JOIN) / S) + 2;
  const NA = Math.floor(K.PATH_A.len / S) + 2;
  const NB = Math.floor(K.PATH_B.len / S) + 2;
  const NE = Math.floor((K.PATH_EA.len + K.JOIN) / S) + 2;
  const total = 2 * NIN + NA + NB + 2 * NE;
  const dotGeo = new THREE.SphereGeometry(0.035, 14, 10);
  const mkDots = (n: number, name: string): THREE.InstancedMesh => {
    const m = paint(0xffffff, { grain: false });
    const d = new THREE.InstancedMesh(dotGeo, m, n);
    d.name = name;
    d.castShadow = false;
    d.frustumCulled = false;
    d.renderOrder = 5;
    setMM(d, { kind: 'flow' });
    d.userData.noAO = true;
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < n; i++) d.setColorAt(i, white);
    g.add(d);
    return d;
  };
  const dots = mkDots(total, 'airDots');
  // 방의 점: x −1.84 부터 간격 .12 의 13줄 × y 4행
  const ROOM_Y = [2.32, 2.44, 2.56, 2.68];
  const roomDots = mkDots(13 * 4, 'roomDots');

  // ═════════════ 힘 화살표 ═════════════
  const leftAir = makeArrow('leftAirForce', 0x20a464);
  const rightAir = makeArrow('rightAirForce', 0x187b4a);
  rightAir.grp.rotation.z = PI;
  const coilF = makeArrow('coilForce', 0xa8327d);
  coilF.grp.rotation.z = PI;
  const springF = makeArrow('springForce', 0x6b3fc0);
  g.add(leftAir.grp, rightAir.grp, coilF.grp, springF.grp);

  // ═════════════ 이름표 ═════════════
  type Fn = (d: K.Drive) => number;
  interface TagDef {
    stage: 0 | 1 | 2;
    text: string;
    target: THREE.Object3D | string | null;
    k: number;
    px: number | Fn;
    py: number;
    pz: number;
    vis?: (d: K.Drive) => boolean;
  }
  let coilOn = false; // 전자석이 당기는 중인가(자동은 0.8~6.4초, 조작은 밸브 막대가 전자석 쪽으로 가 있을 때)
  const TAGS: TagDef[] = [
    { stage: 0, text: '공기 실린더', target: 'tipBarrelLook', k: 0.85, px: -1.15, py: 3.0, pz: 0.2 },
    { stage: 0, text: '피스톤 막대', target: 'tipRodLook', k: 0.85, px: (d) => 0.12 + 0.25 * d.x, py: 2.98, pz: 0.2 },
    { stage: 0, text: '방향 밸브', target: 'tipValveLook', k: 0.85, px: 0.75, py: 1.62, pz: 0.25 },
    { stage: 0, text: '전자석', target: 'tipCoilLook', k: 0.85, px: -1.72, py: 1.62, pz: 0.25 },
    { stage: 0, text: '압축 공기 관', target: 'tipInPipeLook', k: 0.85, px: 1.55, py: 0.68, pz: 0.2 },
    { stage: 0, text: '공기 빼는 구멍', target: 'tipExhaustLook', k: 0.85, px: -0.78, py: 0.52, pz: 0.2 },
    { stage: 0, text: '받침 수레', target: 'tipCart', k: 0.8, px: (d) => 0.55 + d.x, py: 1.92, pz: 0.35 },

    { stage: 1, text: '피스톤', target: 'tipPiston', k: 0.72, px: (d) => -1.69 + d.x, py: 2.95, pz: 0 },
    { stage: 1, text: '피스톤 막대', target: 'tipRodCut', k: 0.72, px: (d) => 0.55 + 0.8 * d.x, py: 2.92, pz: 0 },
    { stage: 1, text: '왼쪽 방', target: 'tipRoomL', k: 0.6, px: -1.35, py: 2.07, pz: 0.05 },
    { stage: 1, text: '오른쪽 방', target: 'tipRoomR', k: 0.6, px: -0.8, py: 2.07, pz: 0.05 },
    { stage: 1, text: '방향 밸브', target: 'tipValve', k: 0.72, px: 0.92, py: 1.63, pz: 0 },
    { stage: 1, text: '밸브 막대', target: 'tipSpoolEnd', k: 0.72, px: 1.5, py: 1.1, pz: 0 },
    { stage: 1, text: '전자석', target: 'tipCoil', k: 0.65, px: -1.75, py: 1.52, pz: 0 },
    { stage: 1, text: '압축 공기 들어옴', target: 'tipInPipe', k: 0.65, px: 1.6, py: 0.17, pz: 0 },
    { stage: 1, text: '왼쪽 배기 구멍', target: 'tipExL', k: 0.65, px: -1.05, py: 0.52, pz: 0 },
    { stage: 1, text: '오른쪽 배기 구멍', target: 'tipExR', k: 0.65, px: 1.32, py: 0.6, pz: 0 },

    { stage: 2, text: '전자석', target: 'tipCoil', k: 0.5, px: -1.82, py: 1.58, pz: 0 },
    { stage: 2, text: '되돌리는 용수철', target: springEnd, k: 0.5, px: -1.2, py: 1.62, pz: 0 },
    { stage: 2, text: '왼쪽 방으로', target: 'tipStubL', k: 0.5, px: -0.52, py: 1.72, pz: 0 },
    { stage: 2, text: '오른쪽 방으로', target: 'tipStubR', k: 0.5, px: 0.52, py: 1.72, pz: 0 },
    { stage: 2, text: '막는 굵은 부분', target: 'tipSpoolLand', k: 0.5, px: 0.95, py: 1.6, pz: 0 },
    { stage: 2, text: '압축 공기 들어옴', target: 'tipStubIn', k: 0.5, px: 0, py: 0.24, pz: 0 },
    { stage: 2, text: '왼쪽 배기', target: 'tipExL', k: 0.5, px: -0.36, py: 0.56, pz: 0 },
    { stage: 2, text: '오른쪽 배기', target: 'tipExR', k: 0.5, px: 1.02, py: 0.6, pz: 0 },
    { stage: 2, text: '배기 조절 나사', target: 'tipNeedleHead', k: 0.5, px: -1.0, py: 0.6, pz: 0 },
    { stage: 2, text: '전자석이 당기는 힘', target: null, k: 0.45, px: -1.72, py: 0.78, pz: 0.05, vis: () => coilOn },
    { stage: 2, text: '용수철이 미는 힘', target: null, k: 0.42, px: (d) => -1.02 + d.sigma, py: 1.36, pz: 0.05 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.stage}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    g.add(w);
    wraps.push(w);
  }

  // ═════════════ 상태와 그리기 ═════════════
  let tm = 0;
  let stage = 0;
  const drv = K.newDrive();
  const drvA = K.newDrive();
  const tmpM = new THREE.Matrix4();

  // ───────────── 조작(2026-12-02): 밸브 막대의 자리 · 배기 조임 ─────────────
  // 자동 움직임의 식은 그대로 두고, 조작 중에는 같은 부품(밸브 막대 σ·피스톤 x·두 방의 압력과 공기의 양)을 아래 식으로 이어 간다.
  //  · 열린 폭 wL·wR 은 자동과 같은 식, 공기의 양 mA=pA·LA, mB=pB·LB(압력은 바깥 공기 = 1, 6 = 공급 압력)
  //  · 들어옴 쪽 방: dm/dt = KIN·o·(6−p), 배기 쪽 방: dm/dt = −KEX·o·thr·max(0, p−1)  (o = 열린 폭/.12)
  //  · 피스톤: 알짜힘 F = pA − κpB − (1−κ)(막대 끝 바깥 공기), 속도 v = clamp(GP·F, ±VMAX), 끝(0~1.10)에서 멈춤
  //  · 조임 u: 나사 끝이 안쪽 벽으로 .055u 다가가 틈이 .095 → .095−.055u, 배기 통로 thr = (1 − .58u)²(정한 값, 틈의 비율의 제곱)
  const KIN = 1.2;
  const KEX = 1.5;
  const GP = 0.6;
  const VMAX = 0.65;
  const KAPPA = 5 / 6;
  const KMA = (12 * K.DS) / 7.2;
  const KMB = (10 * K.DS) / 7.2;
  const X_MAX = 1.1;
  const ctl = { valve: 0, tight: 0 };
  let manual = false;
  const st = { sigma: 0.15, x: 0, mA: 0.12, mB: 7.32, cumIN: 0, cumEA: 0, cumEB: 0, u: 0, fl: 0, v: 0 };
  const off = { sigma: 0.15, x: 0, pA: 1, pB: 6, u: 0 };
  const shift = { inn: 0, ea: 0, eb: 0 };
  let tB = -1;
  const BLEND = 0.6;
  let uShow = 0; // 보이는 조임(0~1)
  const sigT = (): number => 0.15 - (0.3 * ctl.valve) / 100;
  const wBlend = (): number => (tm - tB < BLEND ? 1 - K.sm((tm - tB) / BLEND) : 0);
  const fillDerived = (D: K.Drive, sigma: number, x: number, pA: number, pB: number): void => {
    D.sigma = sigma;
    D.x = x;
    D.pA = pA;
    D.pB = pB;
    D.LA = 0.12 + x;
    D.LB = 1.22 - x;
    D.MA = KMA * (pA * D.LA - 0.12);
    D.MB = KMB * (pB * D.LB - 7.32);
    D.wL = Math.max(0, Math.min(0.12, -sigma - 0.03));
    D.wR = Math.max(0, Math.min(0.12, sigma - 0.03));
    D.eOn = (0.15 - sigma) / 0.3;
  };
  /** 지금 보이는 모든 값 drv(자동이거나 조작, 조작에서 돌아오는 순간의 이음) */
  const pose = (): void => {
    K.drive(tm, drvA);
    const D = drv;
    if (manual) {
      fillDerived(D, st.sigma, st.x, st.mA / (0.12 + st.x), st.mB / (1.22 - st.x));
      D.cumIN = st.cumIN;
      D.cumEA = st.cumEA;
      D.cumEB = st.cumEB;
      D.flow = st.fl > 0.01;
      D.mv = st.v > 0.01 ? 1 : st.v < -0.01 ? -1 : 0;
      uShow = st.u;
      coilOn = st.sigma < 0.149 && sigT() <= st.sigma + 1e-9;
    } else {
      const w = wBlend();
      fillDerived(D, drvA.sigma + (off.sigma - drvA.sigma) * w, drvA.x + (off.x - drvA.x) * w, drvA.pA + (off.pA - drvA.pA) * w, drvA.pB + (off.pB - drvA.pB) * w);
      D.cumIN = drvA.cumIN + shift.inn;
      D.cumEA = drvA.cumEA + shift.ea;
      D.cumEB = drvA.cumEB + shift.eb;
      D.flow = drvA.flow;
      D.mv = drvA.mv;
      uShow = off.u * w;
      coilOn = drvA.c >= 0.8 && drvA.c < 6.4;
    }
    D.c = drvA.c;
    D.n = drvA.n;
  };
  /** 조작 중 한 걸음(조작 값이 그대로면 시각과 조작 값만으로 이어진다) */
  const stepPhys = (dt: number): void => {
    const n = Math.min(2000, Math.max(1, Math.ceil(dt * 240)));
    const h = dt / n;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const wL = Math.max(0, Math.min(0.12, -st.sigma - 0.03));
      const wR = Math.max(0, Math.min(0.12, st.sigma - 0.03));
      const oL = wL / 0.12;
      const oR = wR / 0.12;
      const gf = 1 - 0.58 * st.u;
      const thr = gf * gf;
      const LA = 0.12 + st.x;
      const LB = 1.22 - st.x;
      const pA = st.mA / LA;
      const pB = st.mB / LB;
      const dmA = oL * KIN * Math.max(0, 6 - pA) - oR * KEX * thr * Math.max(0, pA - 1);
      const dmB = oR * KIN * Math.max(0, 6 - pB) - oL * KEX * thr * Math.max(0, pB - 1);
      const F = pA - KAPPA * pB - (1 - KAPPA);
      const v0 = Math.max(-VMAX, Math.min(VMAX, GP * F));
      const nx = Math.max(0, Math.min(X_MAX, st.x + v0 * h));
      st.v = (nx - st.x) / h;
      st.x = nx;
      st.mA += dmA * h;
      st.mB += dmB * h;
      const dMA = KMA * dmA * h;
      const dMB = KMB * dmB * h;
      if (oL > 0) {
        st.cumIN += dMA;
        st.cumEB -= dMB;
      }
      if (oR > 0) {
        st.cumIN += dMB;
        st.cumEA -= dMA;
      }
      moved += Math.abs(dMA) + Math.abs(dMB);
    }
    st.fl = moved / dt;
  };
  const pt: [number, number] = [0, 0];
  const cBlue = new THREE.Color(BLUE);
  const cOrange = new THREE.Color(ORANGE);
  const cA = new THREE.Color();
  const cB = new THREE.Color();
  const cRoom = new THREE.Color();

  const put = (d: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sc: number, col: THREE.Color): void => {
    const s = sc > 0.02 ? sc : 0;
    tmpM.makeScale(s, s, s);
    tmpM.setPosition(x, y, z);
    d.setMatrixAt(i, tmpM);
    d.setColorAt(i, col);
  };

  const placeFlow = (): void => {
    const D = drv;
    const Z = -0.045;
    const s2 = stage === 2;
    cA.copy(cOrange).lerp(cBlue, K.sm((-D.sigma - 0.03) / 0.12));
    cB.copy(cOrange).lerp(cBlue, K.sm((D.sigma - 0.03) / 0.12));
    let i = 0;
    // 들어오는 길 IN 과 들어오는 잇는 길(→ A, → B)
    const fIN = K.mod(D.cumIN, S);
    const jl = K.IN_LEN;
    for (let j = 0; j < NIN; j++) {
      const dd = fIN + j * S;
      if (dd <= jl) {
        K.PATH_IN.at(dd, pt);
        let sa = K.cl01(dd / 0.1);
        if (s2) sa *= K.cl01((dd - 2.1) / 0.1);
        put(dots, i++, pt[0], pt[1], Z, sa, cBlue);
        put(dots, i++, 0, 0, Z, 0, cBlue);
      } else if (dd <= jl + K.JOIN) {
        const q = dd - jl;
        put(dots, i++, -q, VY, Z, D.wL / 0.12, cBlue);
        put(dots, i++, q, VY, Z, D.wR / 0.12, cBlue);
      } else {
        put(dots, i++, 0, 0, Z, 0, cBlue);
        put(dots, i++, 0, 0, Z, 0, cBlue);
      }
    }
    // A·B 길(점이 실린더 쪽으로 간 거리 MA·MB)
    const fA = K.mod(D.MA + K.OA, S);
    for (let j = 0; j < NA; j++) {
      const p = fA + j * S;
      K.PATH_A.at(p, pt);
      let sc = K.cl01((K.PATH_A.len - p) / 0.1);
      if (s2) sc *= K.cl01((0.51 - p) / 0.08);
      put(dots, i++, pt[0], pt[1], Z, p <= K.PATH_A.len ? sc : 0, cA);
    }
    const fB = K.mod(D.MB + K.OA, S);
    for (let j = 0; j < NB; j++) {
      const p = fB + j * S;
      K.PATH_B.at(p, pt);
      let sc = K.cl01((K.PATH_B.len - p) / 0.1);
      if (s2) sc *= K.cl01((0.51 - p) / 0.08);
      put(dots, i++, pt[0], pt[1], Z, p <= K.PATH_B.len ? sc : 0, cB);
    }
    // 배기 길(왼쪽 EA, 오른쪽 EB)과 나가는 잇는 길
    const exhaust = (cum: number, path: K.Poly, sgn: number, w: number): void => {
      const e0 = -K.JOIN + K.mod(cum + K.OE + K.JOIN, S);
      for (let j = 0; j < NE; j++) {
        const e = e0 + j * S;
        if (e < 0) {
          put(dots, i++, sgn * (0.6 + e), VY, Z, e >= -K.JOIN ? w / 0.12 : 0, cOrange);
        } else if (e <= path.len) {
          path.at(e, pt);
          // 닫힌 배기 길에는 멈춘 점을 남기지 않는다. 조임이 클수록 나사 끝(y .80)을 지나는 점이 작아진다
          const squeeze = 1 - 0.9 * uShow * K.sm(1 - Math.abs(pt[1] - 0.8) / 0.07);
          put(dots, i++, pt[0], pt[1], Z, K.cl01((path.len - e) / 0.1) * K.cl01(w / 0.12) * squeeze, cOrange);
        } else put(dots, i++, 0, 0, Z, 0, cOrange);
      }
    };
    exhaust(D.cumEA, K.PATH_EA, -1, D.wR);
    exhaust(D.cumEB, K.PATH_EB, 1, D.wL);
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  };

  const placeRoom = (): void => {
    const D = drv;
    const pistonL = -1.78 + D.x;
    const pistonR = -1.6 + D.x;
    let i = 0;
    for (let col = 0; col < 13; col++) {
      const x = -1.84 + 0.12 * col;
      for (let row = 0; row < 4; row++) {
        const k = 4 * col + row;
        const r = K.mod(7 * k, 12) / 12;
        const y = ROOM_Y[row]!;
        let p = 0;
        let near = 0;
        if (x <= pistonL) {
          p = D.pA;
          near = Math.min(pistonL - x, x + 1.9);
        } else if (x >= pistonR && (row === 0 || row === 3)) {
          p = D.pB;
          near = Math.min(x - pistonR, -0.38 - x);
        }
        let sc = 0;
        if (p > 0) sc = K.sm((p / 6 - r) / 0.08) * K.cl01((near - 0.045) / 0.02 + 0.0);
        cRoom.copy(cOrange).lerp(cBlue, K.cl01((p - 1) / 5));
        put(roomDots, i++, x, y, -0.05, sc, cRoom);
      }
    }
    roomDots.instanceMatrix.needsUpdate = true;
    if (roomDots.instanceColor) roomDots.instanceColor.needsUpdate = true;
  };

  const apply = (): void => {
    pose();
    const D = drv;
    needleRM.position.x = -0.055 * uShow;
    needleLM.position.x = 0.055 * uShow;
    cart.position.x = D.x;
    rodLook.position.x = D.x;
    pistonRoot.position.x = D.x;
    spool.position.x = D.sigma;
    spring.set(0.43 + D.sigma);
    matCoil.emissiveIntensity = D.eOn;

    if (stage >= 1) {
      placeFlow();
      placeRoom();
    }

    // 힘 화살표
    const f1 = stage === 1;
    const lenL = 0.055 * D.pA;
    leftAir.grp.visible = f1;
    leftAir.set(lenL);
    leftAir.grp.position.set(-1.78 + D.x - lenL, AX, 0.05);
    const lenR = 0.055 * D.pB * (5 / 6);
    rightAir.grp.visible = f1;
    rightAir.set(lenR);
    rightAir.grp.position.set(-1.6 + D.x + lenR, AX + 0.17, 0.05);
    const f2 = stage === 2;
    coilF.grp.visible = f2 && coilOn;
    coilF.set(0.22);
    coilF.grp.position.set(-1.68 + D.sigma, VY, 0.05);
    springF.grp.visible = f2;
    springF.set(0.22);
    springF.grp.position.set(-0.93 + D.sigma, VY, 0.05);

    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const wp = wraps[i]!;
      wp.visible = td.stage === stage && (td.vis ? td.vis(D) : true);
      wp.position.set(typeof td.px === 'number' ? td.px : td.px(D), td.py, td.pz);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    cutG.visible = stage >= 1;
    cartRoot.visible = stage <= 1;
    cylG.visible = stage === 1;
    pistonRoot.visible = stage === 1;
    pipeG.visible = stage === 1;
    stubG.visible = stage === 2;
    dots.visible = stage >= 1;
    roomDots.visible = stage === 1;
    apply();
  };
  setStage(0);

  // ═════════════ 화면 문구 ═════════════
  const 원리 = [
    '압축 공기와 배기의 길을 바꿔 피스톤이 반대로 움직여요.',
    '높은 압력의 공기는 피스톤을 밀고 반대쪽 공기는 배기구로 나가요. 막대 쪽은 공기가 미는 넓이가 작아 힘도 작아요.',
    '전자석이 쇠를 당겨 밸브 막대를 옮겨요. 전기가 꺼지면 용수철이 되돌려요. 움직이는 중에는 길을 잠깐 모두 막아 압축 공기가 바로 빠지지 않아요.'
  ];
  const notes = (): MovementNote[] => {
    const D = drv;
    const out: MovementNote[] = [];
    out.push({ label: '밸브 막대', value: D.sigma < -0.03 ? '전자석 쪽' : D.sigma > 0.03 ? '용수철이 민 쪽' : '가운데: 닫힘' });
    out.push({ label: '피스톤', value: D.mv > 0 ? '나오는 중' : D.mv < 0 ? '들어가는 중' : '멈춤' });
    if (manual) {
      out.push({ label: '피스톤이 나온 정도', value: `${Math.round((100 * D.x) / X_MAX)}%` });
      out.push({ label: '배기 조임', value: `${Math.round(100 * uShow)}%(조일수록 배기가 느려 피스톤이 천천히 움직여요)` });
    }
    if (stage === 1) {
      out.push({ label: '왼쪽 방 압력', value: `${(D.pA - 1).toFixed(1)}기압(바깥보다)` });
      out.push({ label: '오른쪽 방 압력', value: `${(D.pB - 1).toFixed(1)}기압(바깥보다)` });
      out.push({ label: '같은 5기압 차이로 미는 힘', value: '628N' });
      out.push({ label: '같은 5기압 차이로 당기는 힘', value: '524N(83%)' });
    }
    if (stage === 2) {
      const open = D.wL > 0 ? '왼쪽 방' : D.wR > 0 ? '오른쪽 방' : '두 길 모두 닫힘';
      out.push({ label: '압축 공기가 가는 곳', value: open });
      out.push({ label: '반대쪽 공기', value: D.wL > 0 || D.wR > 0 ? '배기구' : '막힘' });
      out.push({ label: '공기의 흐름', value: D.flow ? '흐름' : '멈춤' });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '움직이는 실린더에 손이 끼이거나 세게 맞을 수 있어요. 전기를 꺼도 압력이 남아 갑자기 움직일 수 있어요. 움직이는 곳에 손을 넣지 마세요. 고치는 사람은 공기 공급을 끊고 남은 압력도 빼요.' });
    out.push({ label: '메모', value: '절대 압력과 바깥보다 높은 압력은 달라요. 모형의 6은 바깥보다 5기압 높은 값이에요. 온도와 작은 누출은 빼고, 압력에 부피를 곱해 공기의 양을 비교했어요. 힘은 지름 4cm의 실린더와 1기압을 100kPa로 정해 계산했어요.' });
    if (stage === 1) {
      out.push({ label: '메모', value: `초록은 왼쪽 공기, 짙은 초록은 오른쪽 공기가 피스톤을 미는 힘이에요. 마찰과 수레를 움직이는 힘, 막대를 미는 바깥 공기는 화살표로 그리지 않았어요. 관 속 공기는 생략하고 ${manual ? '배기 나사는 조임 칸으로만 움직여요.' : '배기 나사를 고정했어요.'}` });
    }
    if (manual) {
      out.push({ label: '메모', value: '밸브 칸으로 막대를 직접 옮겼어요. 전자석 쪽 끝은 전기를 넣은 자리와 같고, 가운데는 두 길이 모두 닫혀 두 방의 공기가 갇혀요. 갇힌 공기가 눌리거나 늘어 피스톤이 조금 더 가다 멈출 수 있어요. 공기가 드나드는 빠르기와 조임의 효과는 정한 값이에요.' });
    }
    if (stage === 2) {
      out.push({ label: '메모', value: '가운데의 닫힌 폭과 구멍의 모양은 제품마다 달라요. 다른 밸브는 바뀌는 순간에 길이 잠시 겹칠 수도 있어요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '막대가 나올 때와 들어갈 때 수레는 어떻게 움직이나요? 밸브가 두 방향을 바꿔요.', view: { pos: [0.45, 2.0, 5.95], target: [0, 1.55, -0.1] } },
      { id: 'flow', label: '공기의 길', hint: '파란 공기가 들어가는 방과 주황 공기가 나가는 방을 비교해 보세요.', view: { pos: [0.1, 1.75, 5.75], target: [0, 1.57, -0.1] } },
      { id: 'valve', label: '밸브 막대', hint: '전자석과 용수철이 밸브 막대를 옮겨요. 가운데에서는 두 방으로 가는 길이 모두 닫혀요.', view: { pos: [-0.45, 1.35, 3.85], target: [-0.45, 1.1, -0.1] } }
    ],
    setStage,
    controls: [
      { id: 'valve', label: '밸브 자리', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'tight', label: '조임 정도', min: 0, max: 100, step: 1, value: 0, unit: '%' }
    ],
    presets: [
      { label: '내밀기', values: { valve: 100, tight: 0 } },
      { label: '당기기', values: { valve: 0, tight: 0 } },
      { label: '멈춤', values: { valve: 50, tight: 0 } },
      { label: '천천히', values: { valve: 100, tight: 80 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'valve' && id !== 'tight') return;
      const val = Math.max(0, Math.min(100, v));
      if (!manual) {
        // 자동에서 넘어오는 순간: 피스톤·압력·점은 지금 보이는 값에서 이어 간다
        pose();
        st.sigma = drv.sigma;
        st.x = drv.x;
        st.mA = drv.pA * drv.LA;
        st.mB = drv.pB * drv.LB;
        st.cumIN = drv.cumIN;
        st.cumEA = drv.cumEA;
        st.cumEB = drv.cumEB;
        // 건드리지 않은 칸도 화면에 보이는 처음 값(밸브 자리 0 = 용수철 쪽, 조임 0)으로 맞춘다. 피스톤·압력·점은 그대로 이어진다
        ctl.valve = 0;
        ctl.tight = 0;
        st.sigma = sigT();
        st.u = 0;
        st.fl = 0;
        st.v = 0;
        manual = true;
      }
      ctl[id] = val;
      if (id === 'valve') st.sigma = sigT();
      else st.u = val / 100;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      pose();
      off.sigma = drv.sigma;
      off.x = drv.x;
      off.pA = drv.pA;
      off.pB = drv.pB;
      off.u = uShow;
      shift.inn = drv.cumIN - drvA.cumIN;
      shift.ea = drv.cumEA - drvA.cumEA;
      shift.eb = drv.cumEB - drvA.cumEB;
      manual = false;
      ctl.valve = 0;
      ctl.tight = 0;
      tB = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const h = dt * speed;
      tm += h;
      if (manual && h > 0) stepPhys(h);
      apply();
    },
    view: { pos: [0.45, 2.0, 5.95], target: [0, 1.55, -0.1] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

/** 닫힌 모습용 온 바퀴 회전체(축 x, 높이 AX). 단면 [x, r] */
function revX68(profile: K.Prof): THREE.BufferGeometry {
  const gg = K.revX(profile, 0, 2 * PI, 48);
  gg.translate(0, AX, 0);
  return gg;
}

/** 관의 받침(각 직선 구간의 가운데, 길이 .14, 폭 .18) */
function footRects(pts: readonly (readonly [number, number])[], z0: number, z1: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    const cnt = Math.max(1, Math.ceil(len / 0.8));
    for (let k = 0; k < cnt; k++) {
      const f = (k + 0.5) / cnt;
      const cx = a[0] + (b[0] - a[0]) * f;
      const cy = a[1] + (b[1] - a[1]) * f;
      const hor = Math.abs(b[0] - a[0]) > 0;
      out.push(hor ? boxGeo(cx - 0.07, cx + 0.07, cy - 0.09, cy + 0.09, z0, z1) : boxGeo(cx - 0.09, cx + 0.09, cy - 0.07, cy + 0.07, z0, z1));
    }
  }
  return out;
}
