// 143 밀면 열리는 비상문 막대 — 미는 판을 누르면 꺾인 지레가 돌아 연결 막대가 걸쇠를 당겨 받침쇠에서 뺀다.
// 설계표 docs/modern100-sheets/143.md · 식은 kit/k143.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 문 위 부품은 「닫혔을 때의 세계 좌표」로 만들어 doorIn(문 묶음 속, (+.70, 0, +.05) 옮김)에 넣는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k143';
import { mdPluck } from '../sound';

type V2 = K.V2;
const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=세계 z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 32);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
const prismPts = (pts: V2[], y0: number, y1: number): THREE.BufferGeometry => prism(shapeFrom(pts), y0, y1);
const rectPts = (x0: number, z0: number, x1: number, z1: number): V2[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1]
];
/** 직사각형 구멍(점 순서를 거꾸로) */
function rectHole(x0: number, z0: number, x1: number, z1: number): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(x0, z0);
  p.lineTo(x0, z1);
  p.lineTo(x1, z1);
  p.lineTo(x1, z0);
  p.closePath();
  return p;
}
/** 반지름 rIn~rOut, 높이 y0~y1 의 고리(축 y) */
function ringY(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz: number, segs = 40): THREE.BufferGeometry {
  const g = lathe(
    [
      [rIn, y0],
      [rOut, y0],
      [rOut, y1],
      [rIn, y1],
      [rIn, y0]
    ],
    segs
  );
  g.translate(cx, 0, cz);
  return g;
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.016, 0.016, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.1, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.05, 0, 0);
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
  setArrowLen(a, 0.3);
  return a;
}
function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.1);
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

const ARROW_LEN = 0.36;
/** 문 닫힘 장치 화살표 자리(문 위, 닫힌 세계 좌표). 속 보기 두 단계는 더 아래 */
const CLOSER_X = 0.45;
const CLOSER_Y = 1.3;
const CLOSER_Y2 = 0.95;
/** 손이 미는 힘 화살표 x(빨간 띠 오른쪽 끝 가까이 — 휴대전화 속 보기에서 화면 안에 들게) */
const PUSH_X = 0.02;
const approach = (v: number, goal: number, step: number): number => (Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step);

export default function buildD143(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matWall = paint(0xd8d2c4, { roughness: 0.85, metalness: 0 });
  const matFrame = paint(0x7d8a96);
  const matStrike = paint(0x4d5a64, { metalness: 0.5, roughness: 0.4 });
  const matTrack = paint(0x9aa6b0);
  const matDoor = paint(0x8fa3b0, { roughness: 0.55 });
  const matHinge = paint(0x56606a, { metalness: 0.6, roughness: 0.35 });
  const matBar = paint(0xc9d1d8, { metalness: 0.5, roughness: 0.35 });
  const matRed = paint(0xd8503f, { roughness: 0.6, metalness: 0 });
  const matCase = paint(0x9aa6b0);
  const matSteel = steel();
  const matCrank = paint(0xf08c1e, { roughness: 0.45 });
  const matLink = paint(0x2f7fd8, { roughness: 0.45 });
  const matBolt = paint(0xd9a640, { metalness: 0.55, roughness: 0.32 });
  const matCloser = paint(0x56606a);
  const matCloserArm = paint(0x7d8a96);

  // ───────────── 고정: 벽·문틀·멈춤 턱·받침쇠·레일 ─────────────
  g.add(
    named(
      mesh(merge([boxGeo(-1.6, -0.84, 0.18, 3.26, -0.12, 0), boxGeo(0.8, 1.6, 0.18, 3.26, -0.12, 0), boxGeo(-0.84, 0.8, 3.2, 3.26, -0.12, 0)]), matWall),
      'wall'
    )
  );
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.84, -0.73, 0.18, 3.2, -0.12, 0.02),
          boxGeo(0.66, 0.8, 0.18, 1.5, -0.12, 0.02),
          boxGeo(0.66, 0.8, 1.64, 3.2, -0.12, 0.02),
          boxGeo(-0.73, 0.66, 3.06, 3.2, -0.12, 0.02)
        ]),
        matFrame
      ),
      'frame'
    )
  );
  g.add(
    named(
      mesh(
        merge([
          // 끝 상자 높이(y 1.45~1.69)는 비운다 — 문이 열릴 때 끝 상자 오른쪽 앞 모서리가 이 자리(x .62~.66)를 지난다
          boxGeo(0.62, 0.66, 0.21, 1.4, 0, 0.02),
          boxGeo(0.62, 0.66, 1.75, 3.02, 0, 0.02),
          boxGeo(-0.73, 0.66, 3.02, 3.06, 0, 0.02),
          boxGeo(-0.73, -0.64, 0.21, 3.02, 0, 0.02) // 경첩 쪽 멈춤 턱(문과 문틀 사이 틈을 방 쪽에서 덮는다)
        ]),
        matFrame
      ),
      'stopLip'
    )
  );
  // 받침쇠: 문틀 모서리를 감싸는 판(z −.12~.02) + 방 쪽 덩어리(z .02~.26). 걸쇠 홈 x .66~.76 · y 1.52~1.62 · z .155~.215
  g.add(
    named(
      mesh(
        merge([
          boxGeo(0.66, 0.8, 1.5, 1.64, -0.12, 0.02),
          boxGeo(0.66, 0.83, 1.5, 1.64, 0.02, 0.155),
          boxGeo(0.76, 0.83, 1.5, 1.64, 0.155, 0.215),
          boxGeo(0.66, 0.76, 1.5, 1.52, 0.155, 0.215),
          boxGeo(0.66, 0.83, 1.5, 1.64, 0.215, 0.26)
        ]),
        matStrike
      ),
      'strike'
    )
  );
  // 홈의 윗덮개(속 보기 단계에서 떼어 걸쇠와 턱이 보이게 한다)
  const strikeLid = named(mesh(boxGeo(0.66, 0.76, 1.62, 1.64, 0.155, 0.215), matStrike), 'strikeLid');
  g.add(strikeLid);
  const strikeCut = named(
    mesh(
      merge([boxGeo(0.66, 0.76, 1.62, 1.64, 0.155, 0.157), boxGeo(0.66, 0.76, 1.62, 1.64, 0.213, 0.215), boxGeo(0.758, 0.76, 1.62, 1.64, 0.157, 0.213)]),
      paint(0xf2c79b, { roughness: 0.8, metalness: 0 })
    ),
    'strikeCut'
  );
  g.add(strikeCut);
  g.add(named(mesh(boxGeo(-0.3, 0.3, 3.07, 3.12, 0.02, 0.06), matTrack), 'closerTrack'));

  // 경첩의 문틀 쪽(아래 절반 마디와 날개)
  const HINGE_Y = [0.55, 1.65, 2.75];
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const y of HINGE_Y) {
      parts.push(cylGeo('y', 0.025, y - 0.1, y - 0.002, K.HX, K.HZ, 24));
      parts.push(boxGeo(-0.73, -0.71, y - 0.1, y - 0.002, -0.055, -0.045));
    }
    g.add(named(mesh(merge(parts), matHinge), 'hingesFixed'));
  }

  // ───────────── 문 ─────────────
  const doorG = named(new THREE.Group(), 'doorG');
  doorG.position.set(K.HX, 0, K.HZ);
  g.add(doorG);
  const doorIn = named(new THREE.Group(), 'doorIn');
  doorIn.position.set(-K.HX, 0, -K.HZ);
  doorG.add(doorIn);

  doorIn.add(named(mesh(boxGeo(-0.665, 0.65, 0.21, 3.05, -0.05, 0), matDoor), 'doorLeaf'));
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const y of HINGE_Y) {
      parts.push(cylGeo('y', 0.025, y + 0.002, y + 0.1, K.HX, K.HZ, 24));
      parts.push(boxGeo(-0.69, -0.6, y + 0.002, y + 0.1, -0.06, -0.05));
    }
    doorIn.add(named(mesh(merge(parts), matHinge), 'hinges'));
  }
  doorIn.add(named(mesh(boxGeo(-0.55, 0.3, 1.5, 1.64, 0, 0.03), matBar), 'channel'));
  doorIn.add(named(mesh(merge([cylGeo('z', 0.015, 0.03, 0.11, -0.4, 1.57, 24), cylGeo('z', 0.015, 0.03, 0.11, 0.1, 1.57, 24)]), matSteel), 'padGuides'));

  // 미는 판(z 에서 −δ). 안내 기둥이 지나는 둥근 구멍 둘
  const padG = named(new THREE.Group(), 'padG');
  doorIn.add(padG);
  {
    const sh = shapeFrom(rectPts(-0.5, 1.52, 0.3, 1.62));
    sh.holes.push(circlePath(-0.4, 1.57, 0.0172), circlePath(0.1, 1.57, 0.0172));
    const pg = extrude(sh, 0.04, 0, 32);
    pg.translate(0, 0, 0.1);
    padG.add(named(mesh(pg, matBar), 'pad'));
    padG.add(named(mesh(boxGeo(-0.3, 0.06, 1.55, 1.59, 0.12, 0.122), matRed), 'padStripe'));
    // 판 끝 걸이: 팔 1 끝 핀이 x 쪽으로 미끄러지는 홈(x .32~.37, z = 지레 축 z ± .008)
    const tsh = shapeFrom(rectPts(0.3, K.KZ - 0.01, 0.38, K.KZ + 0.028));
    tsh.holes.push(rectHole(0.32, K.KZ - 0.008, 0.37, K.KZ + 0.008));
    padG.add(named(mesh(prism(tsh, 1.6, 1.638), matBar), 'padTab'));
  }

  // 끝 상자(뒤는 문 면): 아래판, 왼쪽 벽(판 구멍), 오른쪽 벽(걸쇠 구멍) / 덮개: 앞판·위판
  doorIn.add(
    named(
      mesh(
        merge([
          boxGeo(0.3, 0.6, 1.45, 1.47, 0, 0.22),
          boxGeo(0.3, 0.32, 1.47, 1.52, 0, 0.22),
          boxGeo(0.3, 0.32, 1.665, 1.67, 0, 0.22),
          boxGeo(0.3, 0.32, 1.52, 1.665, 0.12, 0.22),
          boxGeo(0.58, 0.6, 1.47, 1.53, 0, 0.22),
          boxGeo(0.58, 0.6, 1.61, 1.67, 0, 0.22),
          boxGeo(0.58, 0.6, 1.53, 1.61, 0, 0.165),
          boxGeo(0.58, 0.6, 1.53, 1.61, 0.195, 0.22)
        ]),
        matCase
      ),
      'endCase'
    )
  );
  const cover = named(mesh(merge([boxGeo(0.3, 0.6, 1.45, 1.69, 0.22, 0.24), boxGeo(0.3, 0.6, 1.67, 1.69, 0, 0.22)]), matCase), 'endCaseCover');
  doorIn.add(cover);
  doorIn.add(named(mesh(cylGeo('y', 0.012, 1.47, 1.67, K.KX, K.KZ, 24), matSteel), 'pivotPin'));

  // 꺾인 지레(축 K, rotation.y = −κ). 팔 1 → (−.08, 0), 팔 2 → (0, .12). 끝에 핀 구멍
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(K.KX, 0, K.KZ);
  doorIn.add(crankG);
  {
    const a1 = stadiumShape(-0.026, 0, -K.L1, 0, 0.0125);
    a1.holes.push(circlePath(-K.L1, 0, 0.0085));
    const a2 = stadiumShape(0, 0.026, 0, K.L2, 0.0125);
    a2.holes.push(circlePath(0, K.L2, 0.0085));
    crankG.add(named(mesh(merge([prism(a1, 1.64, 1.66), prism(a2, 1.64, 1.66), ringY(0.0125, 0.02, 1.64, 1.66, 0, 0)]), matCrank), 'bellCrank'));
    crankG.add(named(mesh(merge([cylGeo('y', 0.008, 1.6, 1.665, -K.L1, 0, 16), cylGeo('y', 0.008, 1.615, 1.665, 0, K.L2, 16)]), matSteel), 'crankPins'));
  }

  // 연결 막대(T2 → 걸쇠 핀). 핀 구멍 둘, 걸쇠 쪽 핀은 막대에 붙어 걸쇠 홈 속을 미끄러진다
  const linkG = named(new THREE.Group(), 'linkG');
  doorIn.add(linkG);
  {
    const sh = stadiumShape(0, 0, K.LINK, 0, 0.01);
    sh.holes.push(circlePath(0, 0, 0.0085));
    linkG.add(named(mesh(prism(sh, 1.615, 1.635), matLink), 'latchLink'));
    linkG.add(named(mesh(cylGeo('y', 0.008, 1.6, 1.64, K.LINK, 0, 16), matSteel), 'linkPin'));
  }

  // 걸쇠(꼬리가 원점, +x 로 .192). 빗면: 아랫면 끝(.192, .165) → 윗면(.122, .195). 윗면 꼬리 쪽 홈
  const boltG = named(new THREE.Group(), 'boltG');
  doorIn.add(boltG);
  {
    const L = K.BOLT_LEN;
    const prof: V2[] = [
      [0, K.BZ0],
      [L, K.BZ0],
      [L - K.BEVEL, K.BZ1],
      [0, K.BZ1]
    ];
    const top = shapeFrom(prof);
    top.holes.push(rectHole(K.SLOT0, 0.174, K.SLOT0 + K.SLOT_LEN, 0.186));
    boltG.add(named(mesh(merge([prismPts(prof, 1.53, 1.6), prism(top, 1.6, 1.61)]), matBolt), 'latchBolt'));
    boltG.add(named(mesh(boxGeo(-0.01, 0, 1.53, 1.6, 0.1, 0.195), matBolt), 'boltFlange'));
  }
  const spring = coilSpring('returnSpring', 8, 0.02, 0.004, 0x2fae5a);
  spring.group.position.set(0.32, 1.55, 0.12);
  doorIn.add(spring.group);

  // 문 닫힘 장치: 몸통·축(문 위), 팔·미끄럼쇠(세계)
  doorIn.add(named(mesh(boxGeo(-0.6, -0.3, 2.8, 2.92, 0, 0.08), matCloser), 'closerBody'));
  doorIn.add(named(mesh(cylGeo('y', 0.015, 2.92, 2.955, -0.35, 0.04, 24), matSteel), 'closerAxle'));
  const armG = named(new THREE.Group(), 'closerArmG');
  g.add(armG);
  {
    const sh = stadiumShape(0, 0, K.ARM_LEN, 0, 0.015);
    sh.holes.push(circlePath(0, 0, 0.0158), circlePath(K.ARM_LEN, 0, 0.0105));
    armG.add(named(mesh(prism(sh, 2.93, 2.955), matCloserArm), 'closerArm'));
  }
  const sliderG = named(new THREE.Group(), 'closerSliderG');
  g.add(sliderG);
  sliderG.add(named(mesh(boxGeo(-0.03, 0.03, 2.957, 3.07, -0.015, 0.015), matCloserArm), 'closerSlider'));
  sliderG.add(named(mesh(cylGeo('y', 0.01, 2.93, 2.957, 0, 0, 16), matSteel), 'closerSliderPin'));

  // ───────────── 화살표 ─────────────
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0);
  pushArrow.grp.rotation.y = Math.PI / 2; // +x → −z
  setArrowLen(pushArrow, ARROW_LEN);
  doorIn.add(pushArrow.grp);
  const closerArrow = makeArrow('closerArrow', 0x2f7fd8);
  setArrowLen(closerArrow, ARROW_LEN);
  closerArrow.grp.rotation.y = -Math.PI / 2; // +x → +z
  closerArrow.grp.position.set(CLOSER_X, CLOSER_Y, 0);
  doorIn.add(closerArrow.grp);

  // ───────────── 지시선 자리 ─────────────
  tipMesh('padFrontTip', padG, -0.2, 1.6, 0.12);
  tipMesh('caseTip', doorIn, 0.45, 1.69, 0.15);
  tipMesh('strikeSideTip', g, 0.83, 1.57, 0.15);
  tipMesh('closerTip', doorIn, -0.45, 2.86, 0.08);
  tipMesh('hingeTip', g, K.HX, 1.6, K.HZ + 0.025);
  tipMesh('padTopTip', padG, 0.15, 1.62, 0.1);
  tipMesh('crankTip', doorIn, K.KX, 1.66, K.KZ + 0.016);
  tipMesh('linkTip', linkG, K.LINK / 2, 1.635, 0);
  tipMesh('boltTip', boltG, 0.11, 1.61, 0.172);
  tipMesh('bevelTip', boltG, K.BOLT_LEN - K.BEVEL / 2, 1.61, (K.BZ0 + K.BZ1) / 2);
  tipMesh('lipTip', g, 0.72, 1.64, 0.09);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    onDoor?: boolean;
    dyn?: 'push' | 'closer';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '밀어 여는 막대', k: 0.62, pos: [-0.2, 1.95, 0.35], target: 'padFrontTip', onDoor: true },
    { stage: 0, text: '끝 상자', k: 0.58, pos: [0.3, 2.1, 0.4], target: 'caseTip', onDoor: true },
    { stage: 0, text: '받침쇠(문틀)', k: 0.58, pos: [1.15, 1.3, 0.45], target: 'strikeSideTip' },
    { stage: 0, text: '문 닫힘 장치', k: 0.58, pos: [-0.1, 2.75, 0.55], target: 'closerTip', onDoor: true },
    { stage: 0, text: '경첩', k: 0.56, pos: [-1.15, 1.95, 0.35], target: 'hingeTip' },
    { stage: 1, text: '미는 판', k: 0.48, pos: [0.2, 1.78, 0.3], target: 'padTopTip', onDoor: true },
    { stage: 1, text: '꺾인 지레', k: 0.48, pos: [0.3, 1.85, 0.1], target: 'crankTip', onDoor: true },
    { stage: 1, text: '연결 막대', k: 0.46, pos: [0.6, 1.78, 0.36], target: 'linkTip', onDoor: true },
    { stage: 1, text: '걸쇠', k: 0.48, pos: [0.76, 1.8, 0.26], target: 'boltTip', onDoor: true },
    { stage: 1, text: '되돌림 용수철', k: 0.46, pos: [0.42, 1.4, 0.3], target: 'returnSpringEnd', onDoor: true },
    { stage: 2, text: '걸쇠의 빗면', k: 0.4, pos: [0.5, 1.82, 0.09], target: 'bevelTip', onDoor: true },
    { stage: 2, text: '받침쇠의 턱', k: 0.4, pos: [1.0, 1.82, 0.09], target: 'lipTip' },
    { stage: 2, text: '되돌림 용수철', k: 0.38, pos: [0.34, 1.74, 0.3], target: 'returnSpringEnd', onDoor: true },
    { stage: 1, text: '손이 미는 힘', k: 0.44, pos: [0, 0, 0], target: null, onDoor: true, dyn: 'push' },
    { stage: 2, text: '문 닫힘 장치가 미는 쪽', k: 0.42, pos: [0, 0, 0], target: null, onDoor: true, dyn: 'closer' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.onDoor === true ? doorIn : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  const man = { d: 0, g: 0, pushV: 0, doorV: 0 };
  let blend: { d0: number; t0: number } | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  const BLEND = 0.6;
  const fp: [number, number, number] = [0, 0, 0];
  const D_RATE = 0.1; // 조작: 누름 깊이 1초에 .10 까지
  const G_RATE = 20; // 조작: 문 1초에 20° 까지

  interface Cur {
    d: number;
    g: number;
    k: number;
    tipL: number;
    tip: number;
    pushed: boolean; // 받침쇠가 빗면을 밀어 링크보다 더 들어가 있다
    phase: K.Phase | 'manual';
    c: number;
    locked: boolean;
  }
  const cur: Cur = { d: 0, g: 0, k: 0, tipL: K.TIP_OUT, tip: K.TIP_OUT, pushed: false, phase: 'closed', c: 0, locked: false };

  const doorTarget = (): number => {
    // 닫힌 문은 걸쇠가 덜 빠졌으면 열리지 않는다(잠김)
    if (man.doorV > man.g && man.g < 0.5 && !K.canOpen(man.d)) return man.g;
    return man.doorV;
  };

  const apply = (): void => {
    let d: number;
    let gDeg: number;
    if (manual) {
      d = man.d;
      gDeg = man.g;
      cur.phase = 'manual';
    } else {
      const a = K.autoAt(tm);
      d = a.d;
      gDeg = a.g;
      if (blend !== null) {
        const e = K.S((tm - blend.t0) / BLEND);
        if (e >= 1 || tm < blend.t0) blend = null;
        else d = blend.d0 + (a.d - blend.d0) * e;
      }
      cur.phase = a.phase;
      cur.c = a.c;
    }
    cur.d = d;
    cur.g = gDeg;
    cur.k = K.kappa(d);
    cur.tipL = K.tipLink(d);
    cur.tip = Math.min(cur.tipL, K.allowance(gDeg));
    cur.pushed = cur.tip < cur.tipL - 1e-6;
    cur.locked = manual && man.g < 0.5 && man.doorV > man.g + 0.01 && !K.canOpen(man.d);

    doorG.rotation.y = gDeg * DEG;
    padG.position.z = -d;
    crankG.rotation.y = -cur.k;
    const t2 = K.arm2End(cur.k);
    const px = K.pinX(cur.k);
    linkG.position.set(t2[0], 0, t2[1]);
    linkG.rotation.y = -Math.atan2(K.ZPIN - t2[1], px - t2[0]);
    const tail = cur.tip - K.BOLT_LEN;
    boltG.position.x = tail;
    spring.set(K.springLen(cur.tip));
    // 문 닫힘 장치
    const P = K.closerP(gDeg);
    const xs = K.sliderX(gDeg);
    armG.position.set(P[0], 0, P[1]);
    armG.rotation.y = -Math.atan2(K.SLIDER_Z - P[1], xs - P[0]);
    sliderG.position.set(xs, 0, K.SLIDER_Z);

    // 화살표: 손(보라)은 누르는 동안, 문 닫힘 장치(파랑)는 닫는 동안
    const showPush = manual ? man.pushV > 0 : cur.phase === 'press' || cur.phase === 'open';
    const showCloser = manual ? gDeg > 0.5 : cur.phase === 'closing';
    pushArrow.grp.visible = showPush;
    pushArrow.grp.position.set(PUSH_X, 1.57, 0.12 - d + ARROW_LEN);
    closerArrow.grp.visible = showCloser;
    // 속 보기 두 단계는 위에서 내려다보므로 y 1.3 에 두면 화살표가 걸쇠·연결 막대·이름표 위에 겹친다 → 더 아래로
    closerArrow.grp.position.set(CLOSER_X, stage >= 1 ? CLOSER_Y2 : CLOSER_Y, 0);

    cover.visible = stage === 0;
    strikeLid.visible = stage === 0;
    strikeCut.visible = stage !== 0;
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      // 빗면 걸쇠 단계: 문이 많이 열리면 걸쇠·용수철이 화면 위로 나가므로 그 이름표는 숨긴다(받침쇠 근처에 올 때만)
      if (def.stage === 2 && def.onDoor === true && def.dyn === undefined) vis = vis && gDeg < 12;
      if (def.dyn === 'push') {
        vis = vis && showPush;
        w.position.set(PUSH_X - 0.08, 1.66, 0.12 - d + ARROW_LEN * 0.75);
      } else if (def.dyn === 'closer') {
        vis = vis && showCloser;
        w.position.set(CLOSER_X + 0.2, stage >= 1 ? CLOSER_Y2 : CLOSER_Y, ARROW_LEN - 0.02);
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
  const settleNow = (): void => {
    man.d = (K.D_MAX * man.pushV) / 100;
    man.g = doorTarget();
  };
  const setControl = (id: string, v: number): void => {
    if (id !== 'push' && id !== 'door') return;
    if (!manual) {
      man.d = cur.d;
      man.g = cur.g;
      man.pushV = 0;
      man.doorV = 0;
      manual = true;
      blend = null;
    }
    if (id === 'push') man.pushV = K.clamp(v, 0, 100);
    else man.doorV = K.clamp(v, 0, K.G_MAX);
    if (stopped()) settleNow();
    else armSettle();
    apply();
  };
  // 정지 직후 .25초 안의 조작이나 조작 직후의 정지: 목표 자세에 닿을 때까지 .15초마다 보고, update 가 끊겼으면 목표 자세로 놓는다
  const reached = (): boolean => Math.abs(man.d - (K.D_MAX * man.pushV) / 100) < 1e-9 && Math.abs(man.g - doorTarget()) < 1e-9;
  function armSettle(): void {
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      if (!manual || reached()) return;
      if (stopped()) {
        settleNow();
        apply();
      } else armSettle();
    }, 150);
  }
  // 시각을 되돌릴 때(음수 dt)도 목표 쪽으로만 간다(멀어지거나 범위를 넘지 않게)
  const stepManual = (h: number): void => {
    const a = Math.abs(h);
    man.d = approach(man.d, (K.D_MAX * man.pushV) / 100, D_RATE * a);
    man.g = approach(man.g, doorTarget(), G_RATE * a);
  };

  // ───────────── 화면 문구 ─────────────
  const nowText = (): string => {
    if (manual) {
      if (cur.locked) return '걸쇠가 받침쇠에 걸려 문이 안 열려요';
      if (cur.pushed) return '받침쇠에 밀려 걸쇠가 들어감';
      if (cur.g < 0.5) return K.canOpen(cur.d) ? '걸쇠가 빠져 문을 열 수 있음' : '닫혀 잠김';
      return '손으로 조작';
    }
    switch (cur.phase) {
      case 'closed':
        return '닫혀 잠김';
      case 'press':
        return '막대를 누름';
      case 'open':
        return '문이 열림';
      case 'release':
        return '손을 뗌';
      case 'closing':
        if (cur.pushed) return '받침쇠에 밀려 걸쇠가 들어감';
        return cur.g < 1 ? '걸쇠가 다시 나와 잠김' : '문 닫힘 장치가 닫음';
      default:
        return cur.c < 10.4 ? '걸쇠가 다시 나와 잠김' : '닫혀 잠김';
    }
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '막대를 누른 깊이', value: `${Math.round((100 * cur.d) / K.D_MAX)}%` });
    out.push({ label: '걸쇠가 받침쇠에 걸친 길이', value: cur.g < 0.5 ? `${Math.max(0, cur.tip - K.FACE_X).toFixed(3)}` : '0(문이 열림)' });
    out.push({ label: '꺾인 지레가 돈 각', value: `${(cur.k / DEG).toFixed(0)}°` });
    out.push({ label: '문 열린 각', value: `${cur.g.toFixed(0)}°` });
    out.push({ label: '지금', value: nowText() });
    const principle = [
      '막대를 밀기만 하면 걸쇠가 빠져요. 급할 때 손잡이를 찾아 돌리지 않아도 몸으로 밀어 나갈 수 있어요.',
      '미는 판이 들어가면 꺾인 지레의 한 팔이 밀려 돌고, 다른 팔이 연결 막대로 걸쇠를 당겨요. 미는 방향이 걸쇠를 빼는 방향으로 꺾여요.',
      '걸쇠의 앞은 빗면이라 문이 닫힐 때 받침쇠 앞면에 밀려 들어가요. 문 쪽 면은 곧은 면이라 열려는 쪽으로는 턱에 걸려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '화살표 색', value: '보라 = 손이 막대를 미는 힘, 파랑 = 문 닫힘 장치가 문을 미는 쪽' });
    out.push({ label: '메모', value: '막대 장치와 걸쇠를 약 3배 크게 그렸어요. 미는 판은 안내 기둥을 따라 곧게 들어간다고 단순하게 했어요. 막대를 절반 남짓(약 55%)까지 누르지 않으면 걸쇠가 턱에 걸려 문이 안 열려요.' });
    out.push({ label: '메모', value: '바깥 손잡이·열쇠, 걸쇠 고정 장치, 문 닫힘 장치 속의 기름 완충기는 뺐어요. 받침쇠는 문틀 모서리까지 감싸서, 문이 닫힐 때 그 앞면이 걸쇠의 빗면을 밀어요.' });
    out.push({ label: '메모', value: '걸쇠가 문 속에 묻히거나 위아래 봉으로 잠그는 것, 가로 봉을 누르는 것도 있어요. 빨간 띠는 누르는 곳 표시예요.' });
    if (stage >= 1) out.push({ label: '메모', value: '속이 보이게 끝 상자의 앞 덮개와 위 덮개, 받침쇠 홈의 윗덮개를 뗐어요(뗀 자리는 살구색).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '밀어서 열기', hint: '막대를 밀면 걸쇠가 빠져 문이 밖으로 열려요. 손을 떼면 문 닫힘 장치가 문을 되돌려요.', view: { pos: [-1.3, 2.85, 3.7], target: [0.05, 1.62, -0.25] } },
      { id: 'inside', label: '끝 상자 속', hint: '미는 판이 들어가면 꺾인 지레가 돌아 연결 막대가 걸쇠를 끌어당겨요.', view: { pos: [0.58, 2.35, 0.72], target: [0.42, 1.58, 0.1] } },
      { id: 'latch', label: '빗면 걸쇠', hint: '문이 닫힐 때 받침쇠 앞면이 걸쇠의 빗면을 밀어 넣어요. 턱을 지나면 용수철이 걸쇠를 다시 내밀어요.', view: { pos: [0.66, 2.55, 0.5], target: [0.6, 1.58, 0.04] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'push', label: '막대 누르기(깊이)', min: 0, max: 100, step: 10, value: 0, unit: '%' },
      { id: 'door', label: '문 여는 각도', min: 0, max: 30, step: 5, value: 0, unit: '°' }
    ],
    presets: [
      { label: '끝까지 밀어 열기', values: { push: 100, door: 30 } },
      { label: '손 떼고 닫기', values: { push: 0, door: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      const m = K.matchPhase(man.d, man.g);
      const base = tm - (((tm % K.PERIOD) + K.PERIOD) % K.PERIOD);
      tm = base + m.c;
      blend = { d0: man.d, t0: tm };
      manual = false;
      apply();
    },
    isManual: () => manual,
    // 끝 상자 속 단계: 문과 함께 도는 끝 상자를 카메라가 따라간다(닫혔을 때가 원점)
    followPoint: () => {
      if (stage !== 1) return null;
      const p = K.onDoor(0.45, 0.12, cur.g);
      fp[0] = p[0] - 0.45;
      fp[2] = p[1] - 0.12;
      return fp;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const h = dt * speed;
      const wasPushed = cur.pushed;
      const tip0 = cur.tip;
      tm += h;
      if (manual) stepManual(h);
      apply();
      // 빗면 제한에서 풀려 걸쇠가 받침쇠 홈으로 튀어나오는 순간 딸깍
      if (wasPushed && !cur.pushed && cur.tip > tip0 + 0.01 && cur.g < 1 && speed > 0 && h > 0 && h < 0.5) mdPluck(523, 0.15);
    },
    view: { pos: [-1.3, 2.85, 3.7], target: [0.05, 1.62, -0.25] },
    dispose(): void {
      if (settleTimer !== null) clearTimeout(settleTimer);
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
