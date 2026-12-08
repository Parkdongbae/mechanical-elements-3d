// 145 핀볼의 채 — 버튼을 누르면 판 아래 코일(전자석)이 쇠 플런저를 끌어들이고, 연결 막대와 크랭크가 그 곧은 움직임을 채의 회전으로 바꿔 공을 친다.
// 채가 끝까지 오르면 크랭크 꼬리가 끝 스위치를 열어 가는 감은 선으로 바뀐 약한 전류가 채를 붙잡고, 버튼을 떼면 되돌림 용수철이 채를 내린다.
// 설계표 docs/modern100-sheets/145.md · 식은 kit/k145.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 8 초).
// 좌표: 판 묶음 board 는 세계 (0, 1.00, 0), rotation.x = +6.5°(앞쪽 +z 가 낮다). 판 위·아래 부품은 모두 판 묶음 안의 로컬 좌표.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k145';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const TILT = 6.5 * DEG;
const SPRING_OFF = 0.022;
const BOARD_Y = 1.0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=판 로컬 z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → (x, ·, z = y), 두께 → −y(가운데 기준)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 모양(x = 세계 z, y = 세계 y)을 x0~x1 로 곧게 뽑은 입체 */
function xPrism(shape: THREE.Shape, x0: number, x1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, segs);
  g.rotateY(-Math.PI / 2); // 모양 (x, y) → (·, y, z = x), 두께 → x
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

const rectPts = (x0: number, x1: number, z0: number, z1: number): V2[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1]
];

/** 축 y 고리(반지름 rIn~rOut, 높이 y0~y1) */
function ringY(rIn: number, rOut: number, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  return lathe(
    [
      [rIn, y0],
      [rOut, y0],
      [rOut, y1],
      [rIn, y1],
      [rIn, y0]
    ],
    segs
  );
}

/** 점열을 따라가는 가는 전선(마디마다 둥글게) */
function tubeGeo(pts: K.V3[], r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const up = v3(0, 1, 0);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    if (len < 1e-6) continue;
    const c = new THREE.CylinderGeometry(r, r, len, 10);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()));
    c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    parts.push(c);
  }
  for (const p of pts) parts.push(new THREE.SphereGeometry(r, 10, 8).translate(p[0], p[1], p[2]));
  return merge(parts);
}

/** 코일 감은 통(축 x, 중심 y COIL_Y · z PLUNGER_Z). half 면 z ≤ PLUNGER_Z 인 뒤쪽 반 */
function coilTube(rIn: number, rOut: number, x0: number, x1: number, half: boolean): THREE.BufferGeometry {
  const prof: V2[] = [
    [rIn, x0],
    [rOut, x0],
    [rOut, x1],
    [rIn, x1],
    [rIn, x0]
  ];
  const g = half ? lathe(prof, 40, Math.PI / 2, Math.PI) : lathe(prof, 72);
  g.rotateZ(-Math.PI / 2); // 축 y → x
  g.translate(0, K.COIL_Y, K.PLUNGER_Z);
  return g;
}

const paint2 = (color: number): THREE.MeshPhysicalMaterial => {
  const m = paint(color);
  m.side = THREE.DoubleSide;
  return m;
};

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, len);
  return a;
}
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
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

interface TagDef {
  stage: number;
  text: string;
  k: number;
  /** b 판 묶음 안 / w 세계 */
  parent: 'b' | 'w';
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
  still?: boolean;
}

interface St {
  a: number;
  pressed: boolean;
  bx: number;
  bz: number;
  kind: 1 | 2;
  sS: number;
  sH: number;
}

export default function buildD145(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.6));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x2d3e5c);
  const matBoard = paint(0xe8dcc0);
  const matFlip = paint(0xf4f4f0);
  const matRubber = paint(0xd8503f, { roughness: 0.8 });
  const matPost = paint(0x9aa6b0);
  const matBlack = paint(0x27313a, { roughness: 0.8 });
  const matBall = paint(0xd0d6dc, { metalness: 0.6, roughness: 0.25 });
  const matSteel = steel();
  const matBtn = paint(0xd8503f);
  const matSwitch = paint(0x56606a);
  const matMount = paint(0x9aa6b0);
  const matBush = paint(0x7d8a96);
  const matCrank = paint(0xf08c1e);
  const matLink = paint(0x2f7fd8);
  const matCoilOuter = paint2(0x9c5a24);
  const matCoilInner = paint2(0xe0913a);
  const matFlange = paint(0xf4f4f0);
  const matBlade = paint(0xd9a640);

  // ───────────── 상자(세계, 고정) ─────────────
  const SN = Math.sin(TILT);
  const CS = Math.cos(TILT);
  /** 판 아랫면(판 로컬 y −.08)의 세계 z 와 y */
  const zUnder = (u: number): number => -0.08 * SN + u * CS;
  const yUnder = (z: number): number => BOARD_Y - 0.08 * CS - ((z + 0.08 * SN) / CS) * SN;
  const zBack = zUnder(-1.7);
  const zFront = zUnder(1.3);
  const FLOOR = 0.18;
  const BTN_Y = 0.62;
  const BTN_Z = 0.95;
  {
    const wallPts: V2[] = [
      [zBack, FLOOR],
      [zFront, FLOOR],
      [zFront, yUnder(zFront)],
      [zBack, yUnder(zBack)]
    ];
    const left = shapeFrom(wallPts);
    left.holes.push(circlePath(BTN_Z, BTN_Y, 0.055)); // 버튼이 드나드는 구멍
    const right = shapeFrom(wallPts);
    g.add(named(mesh(xPrism(left, -1.12, -1.05), matBody), 'cabinetSideLeft'));
    g.add(named(mesh(xPrism(right, 1.05, 1.12), matBody), 'cabinetSideRight'));
    const slab = (z0: number, z1: number): THREE.Shape =>
      shapeFrom([
        [z0, FLOOR],
        [z1, FLOOR],
        [z1, yUnder(z1)],
        [z0, yUnder(z0)]
      ]);
    g.add(named(mesh(xPrism(slab(zBack, zBack + 0.05), -1.05, 1.05), matBody), 'cabinetBack'));
  }
  const cabinetFront = named(mesh(xPrism(shapeFrom([[zFront - 0.05, FLOOR], [zFront, FLOOR], [zFront, yUnder(zFront)], [zFront - 0.05, yUnder(zFront - 0.05)]]), -1.05, 1.05), matBody), 'cabinetFront');
  g.add(cabinetFront);

  // 버튼(누름 .025)과 버튼 스위치(속에 막대가 드나드는 구멍)
  const btnG = named(new THREE.Group(), 'flipperButtonG');
  g.add(btnG);
  btnG.add(named(mesh(merge([cylGeo('x', 0.05, -1.16, -1.12, BTN_Y, BTN_Z, 40), cylGeo('x', 0.012, -1.12, -1.052, BTN_Y, BTN_Z, 16)]), matBtn), 'flipperButton'));
  {
    const sw = shapeFrom(rectPts(BTN_Z - 0.03, BTN_Z + 0.03, BTN_Y - 0.03, BTN_Y + 0.03));
    sw.holes.push(circlePath(BTN_Z, BTN_Y, 0.016));
    g.add(named(mesh(xPrism(sw, -1.05, -1.01, 24), matSwitch), 'buttonSwitch'));
  }
  const tipButton = tipMesh('tipButton', btnG, -1.1605, BTN_Y, BTN_Z);

  // ───────────── 판 묶음 ─────────────
  // 판 로컬 좌표를 쓰는 부품마다 판과 같이 기울어진(원점 (0,1,0), rotation.x +6.5°) 얇은 겉그룹에 넣는다.
  // 하나의 큰 판 묶음으로 두면 검사기가 이름표가 묶음 상자 안에 있다고 가림으로 잘못 잡는다(113번 주석과 같다).
  const tilt = (name?: string): THREE.Group => {
    const w = new THREE.Group();
    if (name !== undefined) w.name = name;
    w.position.set(0, BOARD_Y, 0);
    w.rotation.x = TILT;
    g.add(w);
    return w;
  };
  const board = {
    add(...os: THREE.Object3D[]): void {
      for (const o of os) tilt().add(o);
    }
  };

  const playfield = (() => {
    const s = shapeFrom(rectPts(-1.05, 1.05, -1.7, 1.3));
    s.holes.push(circlePath(K.SX, K.SZ, 0.035));
    return named(mesh(prism(s, -0.08, 0, 64), matBoard), 'playfield');
  })();
  board.add(playfield);

  // 채 묶음(원점 S, rotation.y = a): 채 몸통·고무·축·크랭크·핀
  const flipperG = named(new THREE.Group(), 'flipperG');
  flipperG.position.set(K.SX, 0, K.SZ);
  board.add(flipperG);
  flipperG.add(named(mesh(prism(shapeFrom(K.flipperOutline(0.115, 0.05)), 0.005, 0.165, 24), matFlip), 'flipper'));
  {
    const rs = shapeFrom(K.flipperOutline(0.13, 0.065));
    rs.holes.push(shapeFrom(K.flipperOutline(0.115, 0.05)));
    flipperG.add(named(mesh(prism(rs, 0.045, 0.125, 24), matRubber), 'flipperRubber'));
  }
  flipperG.add(named(mesh(cylGeo('y', 0.03, -0.33, 0.005, 0, 0, 24), matSteel), 'flipperShaft'));
  {
    // 크랭크: 축통(고리) + 팔(앞 +z, 끝이 둥글고 핀 구멍) + 꼬리(뒤 −z)
    const arm = new THREE.Shape();
    arm.moveTo(-0.025, 0.045);
    arm.lineTo(0.025, 0.045);
    arm.lineTo(0.025, K.PIN_L);
    arm.absarc(0, K.PIN_L, 0.025, 0, Math.PI, false);
    arm.lineTo(-0.025, 0.045);
    arm.holes.push(circlePath(0, K.PIN_L, 0.012));
    flipperG.add(
      named(
        mesh(merge([ringY(0.03, 0.06, -0.225, -0.2, 40), prism(arm, -0.225, -0.2, 24), boxGeo(-K.TAIL_HW, K.TAIL_HW, -0.225, -0.2, -K.TAIL_L, -0.045)]), matCrank),
        'crank'
      )
    );
  }
  flipperG.add(named(mesh(cylGeo('y', 0.012, -0.32, -0.195, 0, K.PIN_L, 16), matSteel), 'crankPin'));
  const tipFlipper = tipMesh('tipFlipper', flipperG, 0.4, 0.165, 0);
  const tipCrank = tipMesh('tipCrank', flipperG, 0.045, -0.225, 0);
  const tipTail = tipMesh('tipTail', flipperG, 0, -0.2251, -0.08);

  // 공과 공 멈춤 기둥
  const ball = named(mesh(new THREE.SphereGeometry(K.BALL_R, 48, 32), matBall), 'ball');
  board.add(ball);
  const tipBall = tipMesh('tipBall', ball, 0, K.BALL_R, 0);
  const postMesh = named(mesh(cylGeo('y', 0.035, 0, 0.2, K.POST[0], K.POST[1], 24), matPost), 'ballPost');
  board.add(postMesh);
  board.add(named(mesh(merge([ringY(0.035, 0.04, 0.09, 0.17, 32).translate(K.POST[0], 0, K.POST[1])]), matBlack), 'ballPostRubber'));
  const tipPost = tipMesh('tipPost', postMesh, K.POST[0], 0.2, K.POST[1]);
  const tipBoard = tipMesh('tipBoard', playfield, 0.7, 0, 0.45);

  // ───────────── 판 아래(판 묶음 안) ─────────────
  {
    const mp = shapeFrom(rectPts(-1.0, 0.4, 0.35, 1.1));
    mp.holes.push(circlePath(K.SX, K.SZ, 0.035));
    board.add(named(mesh(prism(mp, -0.11, -0.08, 24), matMount), 'mountPlate'));
  }
  board.add(named(mesh(ringY(0.03, 0.05, -0.2, -0.11, 32).translate(K.SX, 0, K.SZ), matBush), 'bushing'));
  board.add(named(mesh(boxGeo(-0.16, 0.31, -0.13, -0.11, 0.78, 1.03), matBush), 'coilBracket'));

  // 코일: 겉 단계(0·1)는 통째, 2 단계는 앞쪽 반(z > .905)을 잘라 낸 뒤 쪽 반과 두 감은 선의 잘린 면
  const cy = K.COIL_Y;
  const cz = K.PLUNGER_Z;
  const coilFull = named(mesh(coilTube(0.055, 0.12, K.COIL_X0, K.COIL_X1, false), matCoilOuter), 'coil');
  board.add(coilFull);
  const coilHalfG = named(new THREE.Group(), 'coilCut');
  board.add(coilHalfG);
  coilHalfG.add(named(mesh(coilTube(0.055, 0.085, K.COIL_X0, K.COIL_X1, true), matCoilInner), 'coilThickHalf'));
  coilHalfG.add(named(mesh(coilTube(0.085, 0.12, K.COIL_X0, K.COIL_X1, true), matCoilOuter), 'coilThinHalf'));
  {
    const zc0 = cz;
    const zc1 = cz + 0.002;
    const inner = merge([boxGeo(K.COIL_X0, K.COIL_X1, cy + 0.055, cy + 0.085, zc0, zc1), boxGeo(K.COIL_X0, K.COIL_X1, cy - 0.085, cy - 0.055, zc0, zc1)]);
    const outer = merge([boxGeo(K.COIL_X0, K.COIL_X1, cy + 0.085, cy + 0.12, zc0, zc1), boxGeo(K.COIL_X0, K.COIL_X1, cy - 0.12, cy - 0.085, zc0, zc1)]);
    const ci = named(mesh(inner, matCoilInner), 'coilThickCut');
    const co = named(mesh(outer, matCoilOuter), 'coilThinCut');
    ci.castShadow = false;
    co.castShadow = false;
    coilHalfG.add(ci, co);
  }
  // 테판 둘(온전히)
  {
    const fl = (x0: number, x1: number): THREE.BufferGeometry => {
      const gg = lathe(
        [
          [0.055, x0],
          [0.12, x0],
          [0.12, x1],
          [0.055, x1],
          [0.055, x0]
        ],
        72
      );
      gg.rotateZ(-Math.PI / 2);
      gg.translate(0, cy, cz);
      return gg;
    };
    board.add(named(mesh(merge([fl(-0.15, -0.14), fl(0.26, 0.27)]), matFlange), 'coilFlanges'));
  }
  // 코일 멈춤쇠: 통 속 마개 + 뒤판
  board.add(named(mesh(merge([cylGeo('x', 0.05, K.STOP_FRONT, 0.3, cy, cz, 24), boxGeo(0.27, 0.3, cy - 0.12, cy + 0.12, cz - 0.075, cz + 0.075)]), matSteel), 'coilStop'));
  const tipCoil = tipMesh('tipCoil', coilFull, 0.1, cy - 0.12, cz);
  const tipThick = tipMesh('tipThick', coilHalfG, 0.06, cy - 0.07, cz + 0.0021);
  const tipThin = tipMesh('tipThin', coilHalfG, 0.17, cy - 0.1025, cz + 0.0021);

  // 플런저(x 가 xp + .015 ~ xp + .40: 앞 .015 는 연결 막대 끝이 닿는 자리)
  const plunger = named(new THREE.Group(), 'plungerG');
  board.add(plunger);
  plunger.add(named(mesh(cylGeo('x', 0.045, 0, K.PLUNGER_LEN - 0.015, cy, cz, 40), matSteel), 'plunger'));
  const tipPlunger = tipMesh('tipPlunger', plunger, 0.002, cy, cz);

  // 연결 막대(핀 둘 사이 .30, 폭 .03): 로컬 +x 가 플런저 쪽, 원점이 크랭크 핀
  const link = named(new THREE.Group(), 'linkG');
  board.add(link);
  {
    const sh = new THREE.Shape();
    sh.absarc(K.LINK_L, 0, 0.015, -Math.PI / 2, Math.PI / 2, false);
    sh.absarc(0, 0, 0.015, Math.PI / 2, Math.PI * 1.5, false);
    sh.closePath();
    sh.holes.push(circlePath(0, 0, 0.012));
    link.add(named(mesh(prism(sh, -0.26, -0.24, 24), matLink), 'link'));
  }
  const tipLink = tipMesh('tipLink', link, K.LINK_L / 2, -0.24, 0);

  // 쉼 멈춤 기둥·용수철 기둥·되돌림 용수철
  // 쉼 멈춤 기둥: 채가 −30° 에서 크랭크 꼬리의 +x 쪽 면에 닿는다(설계는 크랭크 팔 옆이었으나 2 단계에서 끝 스위치를 가려 꼬리 쪽으로 옮김)
  board.add(named(mesh(cylGeo('y', 0.015, -0.23, -0.11, K.REST_STOP[0], K.REST_STOP[1], 16), matSwitch), 'restStop'));
  board.add(named(mesh(ringY(0.015, 0.02, -0.23, -0.19, 24).translate(K.REST_STOP[0], 0, K.REST_STOP[1]), matBlack), 'restStopRubber'));
  board.add(named(mesh(cylGeo('y', 0.015, -0.32, -0.11, K.SPRING_POST[0], K.SPRING_POST[1], 16), matBush), 'springPost'));
  const spring = coilSpring('returnSpring', 10, 0.025, 0.005, 0x2fae5a);
  board.add(spring.group);
  const tipSpring = spring.group.getObjectByName('returnSpringEnd') ?? spring.group;

  // 끝 스위치: 몸통, 긴 칼날(뿌리 둘레로 휨), 짧은 칼날(고정, 접점 돌기)
  // 몸통은 받침판 아래에 붙고, 칼날 둘은 몸통에서 아래로 매달린 얇은 판(두께 .01). 긴 칼날은 위 끝(뿌리) 둘레로 휘어
  // 아래 끝이 −x 로 간다 — 앞에서 보면 칼날이 옆으로 기울며 아래 끝 접점이 짧은 칼날에서 떨어지는 것이 보인다
  const EB = K.EOS_BASE;
  board.add(named(mesh(boxGeo(EB.x0, EB.x1, EB.y0, EB.y1, EB.z0, EB.z1), matSwitch), 'eosBase'));
  const bladeA = named(new THREE.Group(), 'eosBladeAG');
  bladeA.position.set(K.EOS_ROOT_X, K.EOS_ROOT_Y, 0);
  board.add(bladeA);
  bladeA.add(named(mesh(boxGeo(-K.EOS_H, K.EOS_H, -0.12, 0, K.EOS_AZ[0], K.EOS_AZ[1]), matBlade), 'eosBladeA'));
  board.add(
    named(
      mesh(
        merge([
          boxGeo(K.EOS_B_X - K.EOS_H, K.EOS_B_X + K.EOS_H, -0.25, K.EOS_ROOT_Y, K.EOS_BZ[0], K.EOS_BZ[1]),
          boxGeo(K.EOS_X, K.EOS_B_X - K.EOS_H, -0.245, -0.235, 0.562, 0.578) // 접점 돌기
        ]),
        matBlade
      ),
      'eosBladeB'
    )
  );
  const tipBlade = tipMesh('tipBlade', bladeA, 0, -0.09, K.EOS_AZ[1] + 0.0002);

  // 전선
  board.add(named(mesh(tubeGeo(K.WIRES[0]!.pts, 0.008), paint(K.WIRES[0]!.color)), 'wireRed'));
  board.add(named(mesh(merge(K.WIRES.slice(1).map((w) => tubeGeo(w.pts, 0.008))), paint(0x27313a)), 'wires'));

  // 전류 점(두 길)
  const M4 = new THREE.Matrix4();
  const mkDots = (name: string, n: number, r: number, color: number, inten: number): THREE.InstancedMesh => {
    const d = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), glow(color, inten), n);
    d.name = name;
    d.castShadow = false;
    d.receiveShadow = false;
    d.frustumCulled = false;
    d.userData.noAO = true;
    setMM(d, { kind: 'flow' });
    setMM(tilt(), { kind: 'flow' }).add(d);
    return d;
  };
  const dotsS = mkDots('currentStrong', K.N_STRONG, 0.015, 0xffd23e, 1.0);
  const dotsH = mkDots('currentHold', K.N_HOLD, 0.011, 0xf2b619, 0.7);

  // ───────────── 화살표 ─────────────
  const handArrow = makeArrow('handPress', 0x7a4fd0, 0.28);
  g.add(handArrow.grp);
  const forceArrow = makeArrow('coilPull', 0xe03a2e, K.FORCE_STRONG);
  setMM(tilt(), { kind: 'arrow' }).add(forceArrow.grp);
  const springArrow = makeArrow('springPull', 0x14c26a, K.SPRING_ARROW);
  setMM(tilt(), { kind: 'arrow' }).add(springArrow.grp);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 조작 상태
  let manual = false;
  let returning = false;
  let mBtn = false;
  let mt = 0; // 조작 시계(|dt| 만큼만 간다)
  let mFrom = K.A_UP;
  let mTo = K.A_UP;
  let mT0 = 0;
  let mDur = 0;
  let phS = 0;
  let phH = 0;
  let dKind: 1 | 2 = 2;
  let offS = 0; // 「자동으로 보기」로 돌아갈 때 점이 제자리에 있게 하는 덧셈 값
  let offH = 0;
  let pendingTone = 0;
  const mAngle = (): number => (mDur <= 1e-6 ? mTo : mFrom + (mTo - mFrom) * K.sstep((mt - mT0) / mDur));
  let cur: St = { a: K.A_UP, pressed: true, bx: K.BALL_REST[0], bz: K.BALL_REST[1], kind: 2, sS: 0, sH: 0 };

  const state = (): St => {
    if (manual) {
      // 조작하는 동안 공은 채 뿌리 쪽(u .10)에 기대 채와 함께 움직인다 — 채가 올라가 있으면 받침 자리(공 멈춤 기둥에 닿음)
      const a = mAngle();
      const b = K.ballOnFlipper(0.1, a);
      return { a, pressed: mBtn, bx: b[0], bz: b[1], kind: dKind, sS: phS, sH: phH };
    }
    const b = K.autoBall(tm);
    const f = K.autoFlow(tm);
    return { a: K.autoAngle(tm), pressed: K.autoPressed(tm), bx: b[0], bz: b[1], kind: f.kind, sS: f.sS + offS, sH: f.sH + offH };
  };

  const wp = (o: THREE.Object3D): THREE.Vector3 => {
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };
  void wp;

  // ───────────── 이름표 ─────────────
  const tagRootB = tilt('tagsBoard');
  const tagRootW = named(new THREE.Group(), 'tagsWorld');
  g.add(tagRootW);
  const cOff = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
  const TAGS: TagDef[] = [
    {
      stage: 0,
      text: '채',
      k: 0.62,
      parent: 'b',
      pos: () => {
        const d = K.dirOf(cur.a);
        return cOff(K.SX + 0.4 * d[0] + 0.45, 0.165 + 0.4, K.SZ + 0.4 * d[1] - 0.45);
      },
      tip: tipFlipper
    },
    { stage: 0, text: '공', k: 0.58, parent: 'b', pos: () => cOff(cur.bx - 0.35, K.BALL_R + 0.45, cur.bz - 0.1), tip: tipBall },
    { stage: 0, text: '공 멈춤 기둥', k: 0.54, parent: 'b', pos: () => cOff(-1.0, 0.45, 0.25), tip: tipPost },
    { stage: 0, text: '버튼', k: 0.56, parent: 'w', pos: () => cOff(-1.5, 1.05, 0.7), tip: tipButton },
    { stage: 0, text: '판(약 6.5° 기욺)', k: 0.56, parent: 'b', pos: () => cOff(0.5, 0.35, 0.95), tip: tipBoard },
    { stage: 1, text: '코일(전자석)', k: 0.5, parent: 'b', pos: () => cOff(0.13, -0.6, 1.15), tip: tipCoil },
    { stage: 1, text: '플런저', k: 0.48, parent: 'b', pos: () => cOff(-0.13, -0.62, 1.1), tip: tipPlunger },
    { stage: 1, text: '연결 막대', k: 0.48, parent: 'b', pos: () => cOff(-0.41, -0.6, 1.15), tip: tipLink },
    { stage: 1, text: '크랭크', k: 0.48, parent: 'b', pos: () => cOff(-0.7, -0.62, 1.1), tip: tipCrank, still: true },
    { stage: 1, text: '되돌림 용수철', k: 0.48, parent: 'b', pos: () => cOff(-1.0, -0.45, 0.75), tip: tipSpring },
    { stage: 2, text: '끝 스위치', k: 0.44, parent: 'b', pos: () => cOff(-0.86, -0.2, 0.58), tip: tipBlade },
    // 채가 내려가 있으면 꼬리가 채 축 뒤로 숨으므로 이름표도 숨긴다
    { stage: 2, text: '크랭크 꼬리', k: 0.44, parent: 'b', pos: () => (cur.a >= 5 ? cOff(-0.78, -0.43, 0.62) : null), tip: tipTail },
    { stage: 2, text: '굵은 감은 선', k: 0.44, parent: 'b', pos: () => cOff(-0.02, -0.5, 1.15), tip: tipThick },
    { stage: 2, text: '가는 감은 선', k: 0.44, parent: 'b', pos: () => cOff(0.22, -0.43, 1.15), tip: tipThin },
    {
      stage: 2,
      text: '코일이 당기는 힘',
      k: 0.42,
      parent: 'b',
      pos: () => {
        const k = K.currentKind(cur.pressed, cur.a);
        if (k === 0) return null;
        // 화살표 끝 위(아래쪽은 감은 선 이름표 자리)
        const x = K.plungerX(cur.a) + 0.015 + (k === 1 ? K.FORCE_STRONG : K.FORCE_HOLD);
        return cOff(x + 0.03, K.COIL_Y + 0.2, K.PLUNGER_Z + 0.15);
      },
      tip: null
    },
    {
      stage: 2,
      text: '용수철이 당기는 힘',
      k: 0.42,
      parent: 'b',
      pos: () => {
        const p = K.pinAt(cur.a);
        const L = K.SPRING_ARROW * (K.springLen(cur.a) / K.SPRING_MAX);
        return cOff(p[0] - L * 0.5, -0.31 - 0.14, p[1] + 0.12);
      },
      tip: null
    },
    { stage: 2, text: '센 전류', k: 0.44, parent: 'b', pos: () => (K.currentKind(cur.pressed, cur.a) === 1 ? cOff(-0.4, -0.53, 1.05) : null), tip: null },
    { stage: 2, text: '붙잡는 전류', k: 0.44, parent: 'b', pos: () => (K.currentKind(cur.pressed, cur.a) === 2 ? cOff(-0.4, -0.53, 1.05) : null), tip: null }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    (def.parent === 'b' ? tagRootB : tagRootW).add(w);
    wraps.push({ w, def });
  }

  const Tmp: K.V3 = [0, 0, 0];
  const apply = (): void => {
    const s = state();
    cur = s;
    const a = s.a;
    flipperG.rotation.y = a * DEG;
    ball.position.set(s.bx, K.BALL_R, s.bz);

    // 크랭크 핀 · 플런저 · 연결 막대 · 용수철
    const pin = K.pinAt(a);
    const xp = K.plungerX(a);
    plunger.position.x = xp + 0.015;
    link.position.set(pin[0], 0, pin[1]);
    link.rotation.y = Math.atan2(-(K.PLUNGER_Z - pin[1]), xp - pin[0]);
    const sdx = pin[0] - K.SPRING_POST[0];
    const sdz = pin[1] - K.SPRING_POST[1];
    const sLen = Math.hypot(sdx, sdz);
    spring.group.rotation.y = Math.atan2(-sdz, sdx);
    // 용수철 끝 고리를 기둥 옆(틈 .002)에 둔다 — 고리가 기둥을 뚫지 않게. 먼 끝은 그대로 크랭크 핀
    spring.group.position.set(K.SPRING_POST[0] + (sdx / sLen) * SPRING_OFF, -0.31, K.SPRING_POST[1] + (sdz / sLen) * SPRING_OFF);
    spring.set(sLen - SPRING_OFF);

    // 끝 스위치
    bladeA.rotation.z = -K.eosPush(a).beta;

    // 버튼
    btnG.position.x = s.pressed ? 0.025 : 0;
    handArrow.grp.visible = s.pressed;
    handArrow.grp.position.set(-1.16 + (s.pressed ? 0.025 : 0) - 0.3, BTN_Y, BTN_Z);

    // 전류 점
    dotsS.visible = s.kind === 1;
    dotsH.visible = s.kind === 2;
    {
      const path = s.kind === 1 ? K.pathStrong : K.pathHold;
      const n = s.kind === 1 ? K.N_STRONG : K.N_HOLD;
      const d = s.kind === 1 ? dotsS : dotsH;
      const s0 = s.kind === 1 ? s.sS : s.sH;
      const sp = path.len / n;
      for (let i = 0; i < n; i++) {
        K.pathAt(path, s0 + i * sp, Tmp);
        // 2 단계는 코일 앞쪽 반을 잘라 냈다 — 잘라 낸 자리(허공)를 지나는 점은 감은 선이 없는 곳을 흐르는 것처럼 보이므로 숨긴다
        // (뒤쪽 반을 지나는 점은 감은 선 속이라 원래 보이지 않는다)
        const inCut =
          stage === 2 &&
          Tmp[0] > K.COIL_X0 - 0.013 &&
          Tmp[0] < K.COIL_X1 + 0.013 &&
          Tmp[2] > cz + 0.002 &&
          Math.hypot(Tmp[1] - cy, Tmp[2] - cz) < 0.126;
        if (inCut) M4.makeScale(0, 0, 0).setPosition(Tmp[0], Tmp[1], Tmp[2]);
        else M4.makeTranslation(Tmp[0], Tmp[1], Tmp[2]);
        d.setMatrixAt(i, M4);
      }
      d.instanceMatrix.needsUpdate = true;
    }

    // 화살표(2 단계): 코일이 당기는 힘 · 용수철이 당기는 힘
    const ck = K.currentKind(s.pressed, a);
    forceArrow.grp.visible = stage === 2 && ck !== 0;
    if (ck !== 0) {
      forceArrow.grp.position.set(xp + 0.015, K.COIL_Y, K.PLUNGER_Z);
      setArrowLen(forceArrow, ck === 1 ? K.FORCE_STRONG : K.FORCE_HOLD);
    }
    springArrow.grp.visible = stage === 2;
    {
      const L = K.SPRING_ARROW * (Math.hypot(sdx, sdz) / K.SPRING_MAX);
      springArrow.grp.position.set(pin[0], -0.31, pin[1] + 0.055);
      springArrow.grp.rotation.y = Math.atan2(sdz, -sdx);
      setArrowLen(springArrow, L);
    }

    // 단계마다 보이는 것
    cabinetFront.visible = stage === 0;
    coilFull.visible = stage !== 2;
    coilHalfG.visible = stage === 2;

    // 이름표
    g.updateMatrixWorld(true);
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis) {
        const p = def.pos();
        if (p === null) vis = false;
        else w.position.set(p[0], p[1], p[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const finishReturn = (): void => {
    tm = K.PERIOD * Math.floor(tm / K.PERIOD); // 자동의 처음(채 올림·버튼 누름·공 받침)과 같은 자세
    const f = K.autoFlow(tm);
    offS = phS - f.sS;
    offH = phH - f.sH;
    manual = false;
    returning = false;
  };
  /** 정지 중이면(조작한 뒤 정지를 눌렀을 때도) 도중 자세에 서지 않고 목표 자세로 간다 */
  const settle = (): void => {
    if (!manual || !stopped()) return;
    if (mt - mT0 < mDur) {
      mDur = 0;
      apply();
    }
    if (returning) {
      finishReturn();
      apply();
    }
  };
  const goTo = (to: number, dur: number): void => {
    mFrom = mAngle();
    mTo = to;
    mT0 = mt;
    mDur = stopped() ? 0 : Math.max(0, dur);
    pendingTone = mDur > 1e-6 ? (to === K.A_UP ? 1 : 2) : 0;
  };
  const setControl = (id: string, v: number): void => {
    if (id !== 'button') return;
    if (!manual) {
      const f = K.autoFlow(tm);
      phS = f.sS + offS;
      phH = f.sH + offH;
      dKind = f.kind;
      mFrom = mTo = K.autoAngle(tm);
      mDur = 0;
      mT0 = mt;
      mBtn = K.autoPressed(tm);
      manual = true;
    }
    returning = false;
    const want = v >= 0.5;
    const a0 = mAngle();
    mBtn = want;
    if (want) goTo(K.A_UP, (K.T_UP * (K.A_UP - a0)) / (K.A_UP - K.A_REST));
    else goTo(K.A_REST, (K.T_DOWN * (a0 - K.A_REST)) / (K.A_UP - K.A_REST));
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const s = cur;
    const out: MovementNote[] = [];
    const ck = K.currentKind(s.pressed, s.a);
    out.push({ label: '채 각도', value: `${String(Math.round(s.a)).replace('-', '−')}°(쉼 −30°, 올림 25°)` });
    out.push({ label: '버튼', value: s.pressed ? '누름' : '뗌' });
    out.push({ label: '끝 스위치', value: K.eosOpen(s.a) ? '열림' : '닫힘' });
    out.push({ label: '코일 전류', value: ck === 1 ? '센 전류(굵은 감은 선)' : ck === 2 ? '붙잡는 전류(두 감은 선)' : '0' });
    out.push({ label: '플런저가 들어간 길이', value: K.plungerIn(s.a).toFixed(3) });
    const principle = [
      '버튼을 누르면 판 아래 전자석이 채를 순식간에 돌려 공을 쳐요. 판이 기울어 있어 공은 다시 채 쪽으로 굴러와요.',
      '코일이 쇠 플런저를 끌어당기는 곧은 움직임을 연결 막대와 크랭크가 채의 회전으로 바꿔요. 용수철은 버튼을 떼면 채를 내려요.',
      '센 전류는 채를 빨리 치게 하지만 오래 흐르면 코일이 뜨거워져요. 끝 스위치가 열리면 가는 감은 선까지 지나는 길이 되어 약한 전류로 붙잡아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const colors = [
      '보라 화살표 = 손가락이 버튼을 누르는 힘. 빨간 둥근 단추가 누르는 곳이에요.',
      '노란 점 = 전류(밝고 빠르면 센 전류, 어둡고 느리면 붙잡는 전류). 전류를 끊으면 점은 그 자리에 멈춰요. 초록 용수철이 크랭크 핀을 당겨요.',
      '빨간 화살표 = 코일이 플런저를 끌어당기는 힘, 초록 화살표 = 용수철이 크랭크를 당기는 힘, 밝은 구리색 = 굵은 감은 선, 짙은 구리색 = 가는 감은 선. 노란 점 = 전류.'
    ];
    out.push({ label: '색과 화살표', value: colors[stage]! });
    out.push({ label: '메모', value: '공과 채를 약 10배로, 채와 공의 움직임을 아주 느리게 그렸어요. 채는 한 개, 판은 작은 조각만 그렸어요.' });
    out.push({ label: '메모', value: '공은 곧게 쳐 올렸다가 그대로 내려오는 길로 단순하게 했어요. 전원·되돌아가는 선 끝·버튼 스위치 속은 뺐어요(점은 선 끝에서 사라지고 처음 자리에서 다시 나타나요).' });
    out.push({ label: '메모', value: '전자 회로가 전류를 줄여 붙잡는 기계도 있어요. 이 모형은 끝 스위치와 두 감은 선으로 했어요.' });
    if (stage >= 1) out.push({ label: '메모', value: '판 아래가 보이도록 상자 앞판을 떼었어요. 판은 위에서 본 공·채를 가려요.' });
    if (stage === 2) {
      out.push({ label: '메모', value: '코일 앞쪽 절반을 잘라 냈어요. 잘린 면에 두 감은 선이 보여요. 전류 점은 감은 선 속을 지날 때는 보이지 않아요.' });
      out.push({ label: '메모', value: '끝 스위치는 크게, 조금 일찍(채가 약 12°일 때) 열리게 그려 긴 칼날이 기울며 접점이 떨어지는 것이 보이게 했어요.' });
    }
    if (manual && !returning) out.push({ label: '메모', value: '조작하는 동안 공은 채의 뿌리 쪽에 기대 두었어요(실제로는 채가 내려가 있으면 채를 따라 굴러가요). 「자동으로 보기」를 누르면 채가 올라간 자세에서 다시 시작해요.' });
    return out;
  };

  // ───────────── 소리 ─────────────
  const snd = (t0: number, t1: number, d: number): void => {
    if (d <= 0 || d >= 0.5) return;
    const a = K.cOf(t0);
    const b = K.cOf(t1);
    const crossed = (x: number): boolean => (a <= b ? a < x && x <= b : a < x || x <= b);
    if (crossed(K.C_UP_DONE)) mdPluck(196, 0.35);
    else if (crossed(K.C_DOWN_DONE)) mdPluck(147, 0.2);
    else if (crossed(K.C_LAND)) mdPluck(392, 0.15);
  };

  // 설계표의 0 단계 카메라(오른쪽 앞)는 왼쪽 옆벽 바깥의 버튼이 판에 가려 보이지 않아 왼쪽 앞으로 옮겼다
  const VIEW0 = { pos: [-1.67, 2.8, 2.58] as [number, number, number], target: [-0.3, 0.95, 0.2] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'play', label: '공 치기', hint: '버튼을 누르면 채가 순식간에 올라가 공을 쳐요. 누르고 있으면 채가 올라간 채로 공을 받아요.', view: VIEW0 },
      {
        id: 'under',
        label: '판 아래',
        hint: '코일이 플런저를 끌어당기면 연결 막대가 크랭크를 돌려 판 위의 채가 돌아요. 판 아래를 앞에서 올려다본 모습이에요.',
        view: { pos: [-0.25, 0.28, 2.45], target: [-0.33, 0.62, 0.8] }
      },
      {
        id: 'coil',
        label: '코일과 끝 스위치',
        hint: '채가 거의 끝까지 오르면 크랭크 꼬리가 끝 스위치 칼날을 밀어 열어요. 전류가 가는 감은 선까지 지나 약한 전류로 붙잡아요.',
        // 끝 스위치가 채 축·쉼 멈춤 기둥 뒤에 숨지 않게 왼쪽 앞 아래에서 본다(같은 앞쪽이라 0·1 단계와 좌우가 같다)
        view: { pos: [-1.18, 0.62, 2.15], target: [-0.3, 0.76, 0.72] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'button', label: '버튼 누르기(0 뗌 · 1 누름)', min: 0, max: 1, step: 1, value: 0 }],
    presets: [
      { label: '누름', values: { button: 1 } },
      { label: '뗌', values: { button: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || returning) return;
      const a0 = mAngle();
      mBtn = true;
      returning = true;
      mFrom = a0;
      mTo = K.A_UP;
      mT0 = mt;
      mDur = stopped() ? 0 : Math.max(0, (K.T_UP * (K.A_UP - a0)) / (K.A_UP - K.A_REST));
      pendingTone = 0;
      if (mDur <= 1e-6) finishReturn();
      apply();
    },
    isManual: () => {
      settle();
      return manual && !returning;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      if (manual) {
        const adt = Math.abs(d);
        const done0 = mt - mT0 >= mDur;
        mt += adt;
        const a1 = mAngle();
        if (mBtn) {
          if (K.currentKind(true, a1) === 1) {
            dKind = 1;
            phS += K.V_STRONG * adt;
          } else {
            dKind = 2;
            phH += K.V_HOLD * adt;
          }
        }
        if (!done0 && mt - mT0 >= mDur && pendingTone !== 0) {
          if (speed > 0 && adt < 0.5) {
            if (pendingTone === 1) mdPluck(196, 0.35);
            else mdPluck(147, 0.2);
          }
          pendingTone = 0;
        }
        if (returning && mt - mT0 >= mDur) finishReturn();
        apply();
      } else {
        const t0 = tm;
        tm += d;
        apply();
        snd(t0, tm, d);
      }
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
