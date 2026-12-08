// 139 병 채움 줄의 별 바퀴 — 나사가 병 사이를 한 칸씩 띄우고, 홈 달린 별 바퀴가 병을 하나씩 받아 둥글게 돌려 채움 회전대에 넘긴다.
// 회전대를 도는 동안 음료가 채워지고, 다른 별 바퀴가 받아 내보내는 띠에 놓는다. 두 바퀴는 홈 간격(.30)과 빠르기가 같고 탁자 밑 기어로 함께 돈다.
// 설계표 docs/modern100-sheets/139.md · 식은 kit/k139.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초, 병 하나에 2.5 초).
// 조작 칸 「채움 양」: 노즐이 멈추는 음료 높이(가득 찼을 때의 30~100%). 모든 단계에서 조작된다(설계표 「조작」).
// 좌표는 세계 좌표(평면 x·z). 평면 각 α 는 +x 에서 +z 쪽으로 재고 묶음 rotation.y = −α.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tint, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k139';

const DEG = K.DEG;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y = 세계 z)을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 반지름 rIn ~ rOut, 높이 y0 ~ y1 의 고리(축 y, 원점) */
function ringY(rIn: number, rOut: number, y0: number, y1: number, segs = 72): THREE.BufferGeometry {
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

/** 양면 도장(얇은 판·속이 보이는 몸) */
const paint2 = (color: number): THREE.MeshPhysicalMaterial => {
  const m = paint(color);
  m.side = THREE.DoubleSide;
  return m;
};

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

/** 기어 한 장(위에서 본 모양, 반시계, 축 구멍 포함)을 y0 ~ y1 의 수평 입체로. phase: 첫 이의 가운데 각(라디안) */
function gearGeo(teeth: number, hole: number, y0: number, y1: number, phase: number): THREE.BufferGeometry {
  const rp = (teeth * K.GEAR_M) / 2;
  const ra = rp + K.GEAR_M;
  const rf = rp - 1.25 * K.GEAR_M;
  const s = shapeFrom(involuteOutline(teeth, ra, rf, phase));
  s.holes.push(circlePath(0, 0, hole));
  return prism(s, y0, y1, 8);
}

/** 나사 날개: 곡선 F(v) = (X(v), 나사 로컬 각 2πv + π)를 따라 반지름 .05 ~ .11, 축 방향 두께 .02 의 띠를 쓸어 만든다 */
function bladeGeo(): THREE.BufferGeometry {
  const N = 220;
  const v0 = -0.38;
  const v1 = 2.95;
  const h = 0.01;
  const r0 = 0.05;
  const r1 = 0.11;
  const pos: number[] = [];
  const nor: number[] = [];
  const sec = (i: number): { x: number; c: number; s: number } => {
    const v = v0 + ((v1 - v0) * i) / N;
    const th = 2 * Math.PI * v + Math.PI;
    return { x: K.screwX(v), c: Math.cos(th), s: Math.sin(th) };
  };
  type Face = { a: [number, number]; b: [number, number]; n: (c: number, s: number) => [number, number, number] };
  const faces: Face[] = [
    { a: [-h, r1], b: [h, r1], n: (c, s) => [0, c, s] },
    { a: [h, r0], b: [-h, r0], n: (c, s) => [0, -c, -s] },
    { a: [h, r0], b: [h, r1], n: () => [1, 0, 0] },
    { a: [-h, r1], b: [-h, r0], n: () => [-1, 0, 0] }
  ];
  const P = (q: { x: number; c: number; s: number }, d: [number, number]): [number, number, number] => [q.x + d[0], d[1] * q.c, d[1] * q.s];
  const push = (p: [number, number, number], n: [number, number, number]): void => {
    pos.push(p[0], p[1], p[2]);
    nor.push(n[0], n[1], n[2]);
  };
  for (let i = 0; i < N; i++) {
    const q0 = sec(i);
    const q1 = sec(i + 1);
    for (const f of faces) {
      const n0 = f.n(q0.c, q0.s);
      const n1 = f.n(q1.c, q1.s);
      push(P(q0, f.a), n0);
      push(P(q0, f.b), n0);
      push(P(q1, f.b), n1);
      push(P(q0, f.a), n0);
      push(P(q1, f.b), n1);
      push(P(q1, f.a), n1);
    }
  }
  // 두 끝 마개
  for (const [i, sg] of [
    [0, -1],
    [N, 1]
  ] as [number, number][]) {
    const q = sec(i);
    const n: [number, number, number] = [0, -q.s * sg, q.c * sg];
    const A = P(q, [-h, r0]);
    const B = P(q, [h, r0]);
    const Cc = P(q, [h, r1]);
    const D = P(q, [-h, r1]);
    for (const p of [A, B, Cc, A, Cc, D]) push(p, n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // 법선은 면의 감김에서 얻는다(위·아래 둘레 면의 감김이 손으로 준 법선과 반대라 날개가 검게 보였다. 양면 재질이라 감김 쪽과 관계없이 밝게 보인다)
  g.computeVertexNormals();
  return g;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: [number, number, number];
  /** null 이면 지시선 없음 */
  tip: THREE.Object3D | null;
  /** 도는 부품을 가리키는 지시선은 처음 자리에 고정 */
  still?: boolean;
}

export default function buildD139(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // 「함께 도는 기어」 단계에서 치우는 것(탁자와 그 위의 모든 것)
  const upper: THREE.Object3D[] = [];
  const [CX, CZ] = K.C;
  const [S1X, S1Z] = K.S1;
  const [S2X, S2Z] = K.S2;
  const GX = -0.8; // 띠 홈의 끝(회전대 구멍과 .03 이상 떨어져 탁자가 둘로 갈라지지 않게)

  // ───────────── 재질 ─────────────
  const matTable = paint2(0xc9d1d8);
  const matLeg = paint(0x9aa6b0);
  const matBelt = paint(0x4d5a64);
  const matMark = glow(0xffffff, 0.6);
  matMark.side = THREE.DoubleSide;
  const matScrew = paint2(0xe8ecef);
  const matMetal = paint(0x9aa6b0);
  const matMetal2 = paint2(0x9aa6b0);
  const matStar = paint2(0x2f7fd8);
  const matStarGear = paint2(0x2f7fd8);
  const matBigGear = paint2(0xe8c25a);
  const matSmallGear = paint2(0x7d8a96);
  const matDisc = paint2(0xb8c2ca);
  const matDeck = paint2(0xf08c1e);
  const matRail = paint(0x7d8a96);
  const matMotor = paint(0x4d5a64);
  const matBottle = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.3, metalness: 0 });
  const matDrink = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.35, metalness: 0 });
  const matDot = glow(0xf0a030, 0.9);

  // ───────────── 탁자와 다리 ─────────────
  {
    const outline: V2[] = [
      [-2.15, -1.3],
      [1.85, -1.3], // 설계표는 1.55 — 주 모터와 작은 기어(x 1.81 까지)가 탁자 밑에 들어가게 넓혔다
      [1.85, 1.3],
      [-2.15, 1.3],
      [-2.15, 0.4165],
      [GX, 0.4165],
      [GX, 0.1565],
      [-2.15, 0.1565],
      [-2.15, -0.1565],
      [GX, -0.1565],
      [GX, -0.4165],
      [-2.15, -0.4165]
    ];
    const s = shapeFrom(outline);
    s.holes.push(circlePath(CX, CZ, 1.12), circlePath(S1X, S1Z, 0.04), circlePath(S2X, S2Z, 0.04));
    const tm0 = named(mesh(prism(s, 0.4, 0.46, 96), matTable), 'table');
    g.add(tm0);
    upper.push(tm0);
    const legs: THREE.BufferGeometry[] = [];
    for (const x of [-2.05, -0.3, 1.45]) for (const z of [-1.2, 1.2]) legs.push(cylGeo('y', 0.04, 0.18, 0.4, x, z, 16));
    const lg = named(mesh(merge(legs), matLeg), 'tableLegs');
    g.add(lg);
    upper.push(lg);
  }

  // ───────────── 띠(홈 안 상자)와 흐름 무늬 ─────────────
  const beltInM = named(mesh(boxGeo(-2.15, GX, 0.4, 0.46, 0.1565, 0.4165), matBelt), 'beltIn');
  const beltOutM = named(mesh(boxGeo(-2.15, GX, 0.4, 0.46, -0.4165, -0.1565), matBelt), 'beltOut');
  g.add(beltInM, beltOutM);
  upper.push(beltInM, beltOutM);
  const makeMarks = (name: string, n: number, z: number, flip: boolean): THREE.InstancedMesh => {
    const pts: V2[] = flip
      ? [
          [0.03, -0.04],
          [-0.03, 0],
          [0.03, 0.04]
        ]
      : [
          [-0.03, -0.04],
          [0.03, 0],
          [-0.03, 0.04]
        ];
    const im = new THREE.InstancedMesh(prism(shapeFrom(pts), 0.46, 0.462, 4), matMark, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    setMM(im, { kind: 'flow' });
    im.position.z = z;
    g.add(im);
    upper.push(im);
    return im;
  };
  const marksIn = makeMarks('beltInMarks', K.BELT_IN_N, K.Z_IN, false);
  const marksOut = makeMarks('beltOutMarks', K.BELT_OUT_N, K.Z_OUT, true);
  const M4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const P3 = new THREE.Vector3();
  const S3 = new THREE.Vector3();

  // ───────────── 넣는 나사 ─────────────
  const SCREW_Y = 0.58;
  const SCREW_Z = 0.4415;
  const screwG = named(new THREE.Group(), 'feedScrewG');
  screwG.position.set(0, SCREW_Y, SCREW_Z);
  g.add(screwG);
  upper.push(screwG);
  screwG.add(named(mesh(merge([cylGeo('x', 0.05, -1.8, -0.76, 0, 0, 40), cylGeo('x', 0.03, -1.84, -1.8, 0, 0, 24), cylGeo('x', 0.03, -0.76, -0.72, 0, 0, 24)]), matScrew), 'feedScrew'));
  screwG.add(named(mesh(bladeGeo(), matScrew), 'feedScrewBlade'));
  // 나사 받침 둘(구멍 r .03 에 축 끝이 들어간다). 병 쪽 면은 z .40 으로 두어 구멍이 열리지 않게 했다
  {
    const blocks: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [
      [-1.84, -1.8],
      [-0.76, -0.72]
    ] as [number, number][]) {
      const s = shapeFrom([
        [-0.52, 0.46],
        [-0.4, 0.46],
        [-0.4, 0.63],
        [-0.52, 0.63]
      ]);
      s.holes.push(circlePath(-SCREW_Z, SCREW_Y, 0.03));
      const bg = extrude(s, x1 - x0, 0, 24);
      bg.rotateY(Math.PI / 2);
      bg.translate((x0 + x1) / 2, 0, 0);
      blocks.push(bg);
    }
    const bm = named(mesh(merge(blocks), matMetal), 'screwBlocks');
    g.add(bm);
    upper.push(bm);
  }
  const motorM = named(mesh(cylGeo('x', 0.07, -2.08, -1.84, SCREW_Y, SCREW_Z, 32), matMotor), 'screwMotor');
  const motorBaseM = named(mesh(boxGeo(-2.08, -1.84, 0.46, 0.51, 0.47, 0.52), matMotor), 'screwMotorBase');
  g.add(motorM, motorBaseM);
  upper.push(motorM, motorBaseM);

  // ───────────── 별 바퀴 둘 ─────────────
  const HUB_PROF: V2[] = [
    [0.04, 0.46],
    [0.1, 0.46],
    [0.1, 0.78],
    [0, 0.78],
    [0, 0.72],
    [0.04, 0.72],
    [0.04, 0.46]
  ];
  const starPlate = (): THREE.BufferGeometry => {
    const s = shapeFrom(K.notchedDisc(0.417, K.RS, 0.12, 8, 0));
    s.holes.push(circlePath(0, 0, 0.1));
    return prism(s, 0.72, 0.76, 8);
  };
  const makeStar = (name: string, cx: number, cz: number): THREE.Group => {
    const sg = named(new THREE.Group(), `${name}G`);
    sg.position.set(cx, 0, cz);
    g.add(sg);
    const plateM = named(mesh(merge([starPlate(), lathe(HUB_PROF, 40)]), matStar), name);
    sg.add(plateM);
    upper.push(plateM);
    sg.add(named(mesh(cylGeo('y', 0.04, 0.26, 0.72, 0, 0, 24), matStar), `${name}Shaft`));
    sg.add(named(mesh(gearGeo(K.Z_STAR, 0.04, 0.26, 0.32, Math.PI / K.Z_STAR), matStarGear), `${name}Gear`));
    return sg;
  };
  const star1G = makeStar('star1', S1X, S1Z);
  const star2G = makeStar('star2', S2X, S2Z);
  // 별 바퀴 축 아래 받침(바닥 틀 위)
  g.add(named(mesh(merge([cylGeo('y', 0.07, 0.18, 0.26, S1X, S1Z, 24), cylGeo('y', 0.07, 0.18, 0.26, S2X, S2Z, 24)]), matMetal), 'starBearings'));

  // ───────────── 채움 회전대 ─────────────
  const carG = named(new THREE.Group(), 'carouselG');
  carG.position.set(CX, 0, CZ);
  g.add(carG);
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 1.1, 0, Math.PI * 2, false);
    disc.holes.push(circlePath(0, 0, 0.1));
    const discM = named(mesh(prism(disc, 0.4, 0.46, 96), matDisc), 'carouselDisc');
    carG.add(discM, named(mesh(cylGeo('y', 0.1, 0.18, 0.46, 0, 0, 40), matDisc), 'carouselAxis'));
    upper.push(discM);
    carG.add(named(mesh(gearGeo(K.Z_BIG, 0.1, 0.26, 0.32, 0), matBigGear), 'bigGear'));
    const deck = shapeFrom(K.notchedDisc(0.99, K.RC, 0.12, 20, 0));
    deck.holes.push(circlePath(0, 0, 0.8));
    const deckM = named(mesh(prism(deck, 0.6, 0.64, 8), matDeck), 'grooveDeck');
    carG.add(deckM);
    upper.push(deckM);
    const parts: THREE.BufferGeometry[] = [];
    // 기둥·살 관 다섯(72° 간격): 회전대는 10초에 72° 돌므로 넷(90°)이면 주기 이음매에서 살 관이 튄다
    for (let k = 0; k < 5; k++) {
      const a = (9 + 72 * k) * DEG; // 홈 사이 각
      parts.push(cylGeo('y', 0.02, 0.46, 0.6, 0.82 * Math.cos(a), 0.82 * Math.sin(a), 12));
      const sp = cylGeo('x', 0.025, 0.12, 0.915, 1.125, 0, 16);
      sp.rotateY(-a);
      parts.push(sp);
    }
    parts.push(cylGeo('y', 0.12, 0.46, 1.3, 0, 0, 40));
    parts.push(cylGeo('y', 0.4, 1.3, 1.6, 0, 0, 56));
    parts.push(cylGeo('y', 0.07, 1.6, 1.66, 0, 0, 32));
    parts.push(ringY(0.915, 0.995, 1.1, 1.15, 96));
    for (let k = 0; k < 20; k++) {
      const a = k * 18 * DEG;
      parts.push(cylGeo('y', 0.03, 0.94, 1.1, K.RC * Math.cos(a), K.RC * Math.sin(a), 12));
    }
    const frameM = named(mesh(merge(parts), matMetal2), 'carouselFrame');
    carG.add(frameM);
    upper.push(frameM);
  }

  // ───────────── 난간(고정) ─────────────
  {
    const parts: THREE.BufferGeometry[] = [];
    const arc = (cx: number, cz: number, r0: number, r1: number, a0: number, a1: number): void => {
      const gg = prism(annularSector(r0, r1, a0 * DEG, a1 * DEG), 0.52, 0.56, 96);
      gg.translate(cx, 0, cz);
      parts.push(gg);
    };
    const post = (x: number, z: number, y1 = 0.52): void => {
      parts.push(cylGeo('y', 0.012, 0.46, y1, x, z, 10));
    };
    // 넣는 줄·내보내는 줄의 곧은 난간
    parts.push(boxGeo(-2.05, S1X, 0.52, 0.56, 0.1615, 0.1815));
    parts.push(boxGeo(-2.05, -1.84, 0.48, 0.5, 0.3915, 0.4115)); // 나사 모터 아랫면(.51)과 비킨다
    parts.push(boxGeo(-2.05, S2X, 0.52, 0.56, -0.1815, -0.1615));
    parts.push(boxGeo(-2.05, S2X, 0.52, 0.56, -0.4115, -0.3915));
    for (const x of [-1.95, -1.55, -1.15, -0.86]) {
      post(x, 0.1715);
      post(x, -0.1715);
      post(x, -0.4015);
    }
    post(-1.99, 0.4015, 0.48);
    // 별 바퀴 둘레
    arc(S1X, S1Z, 0.487, 0.507, -90, -40);
    arc(S2X, S2Z, 0.487, 0.507, 40, 90);
    for (const a of [-85, -65, -45]) post(S1X + 0.497 * Math.cos(a * DEG), S1Z + 0.497 * Math.sin(a * DEG));
    for (const a of [45, 65, 85]) post(S2X + 0.497 * Math.cos(a * DEG), S2Z + 0.497 * Math.sin(a * DEG));
    // 회전대 둘레: 140° → 0° → −140°, 바깥 r 1.15 의 기둥에서 짧은 팔로
    arc(CX, CZ, 1.06, 1.08, -140, 140);
    for (let k = 0; k < 13; k++) {
      const a = (-132 + 22 * k) * DEG;
      parts.push(cylGeo('y', 0.012, 0.46, 0.56, CX + 1.15 * Math.cos(a), CZ + 1.15 * Math.sin(a), 10));
      const arm = boxGeo(1.08, 1.15, 0.52, 0.56, -0.01, 0.01);
      arm.rotateY(-a);
      arm.translate(CX, 0, CZ);
      parts.push(arm);
    }
    const railM = named(mesh(merge(parts), matRail), 'rails');
    g.add(railM);
    upper.push(railM);
  }

  // ───────────── 공급 관(고정) ─────────────
  const PIPE: [number, number, number][] = [
    [CX, 0.3, -1.4],
    [CX, 1.85, -1.4],
    [CX, 1.85, CZ],
    [CX, 1.665, CZ]
  ];
  {
    const sp = (x: number, y: number, z: number): THREE.BufferGeometry => new THREE.SphereGeometry(0.04, 16, 12).translate(x, y, z);
    const supM = named(
      mesh(merge([cylGeo('y', 0.04, 0.18, 1.85, CX, -1.4, 20), cylGeo('z', 0.04, -1.4, CZ, CX, 1.85, 20), cylGeo('y', 0.04, 1.66, 1.85, CX, CZ, 20), sp(CX, 1.85, -1.4), sp(CX, 1.85, CZ)]), matMetal),
      'supply'
    );
    g.add(supM);
    upper.push(supM);
  }
  const pipeLen: number[] = [0];
  for (let i = 1; i < PIPE.length; i++) {
    const a = PIPE[i - 1]!;
    const b = PIPE[i]!;
    pipeLen.push(pipeLen[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const PIPE_L = pipeLen[pipeLen.length - 1]!;
  const pipeAt = (s: number, out: THREE.Vector3): void => {
    for (let i = 1; i < PIPE.length; i++) {
      if (s <= pipeLen[i]! || i === PIPE.length - 1) {
        const a = PIPE[i - 1]!;
        const b = PIPE[i]!;
        const f = K.clamp((s - pipeLen[i - 1]!) / (pipeLen[i]! - pipeLen[i - 1]!), 0, 1);
        out.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
        return;
      }
    }
  };

  // ───────────── 탁자 밑 기어와 주 모터 ─────────────
  const motorGearG = named(new THREE.Group(), 'motorGearG');
  motorGearG.position.set(K.MOTOR_X, 0, 0);
  g.add(motorGearG);
  motorGearG.add(named(mesh(merge([gearGeo(K.Z_MOTOR, 0.03, 0.26, 0.32, 0), cylGeo('y', 0.03, 0.32, 0.33, 0, 0, 16)]), matSmallGear), 'motorGear'));
  g.add(named(mesh(cylGeo('y', 0.14, 0.18, 0.26, K.MOTOR_X, 0, 32), matMotor), 'mainMotor'));

  // ───────────── 병 30 칸과 음료 ─────────────
  const bottleGeo = ((): THREE.BufferGeometry => {
    const prof: V2[] = [
      [0, 0.46],
      [0.1, 0.46],
      [0.1, 0.76],
      [0.095, 0.8],
      [0.075, 0.83],
      [0.045, 0.855],
      [0.035, 0.87],
      [0.035, 0.89],
      [0.042, 0.89],
      [0.042, 0.9],
      [0.035, 0.9],
      [0.035, 0.91],
      [0.027, 0.91],
      [0.027, 0.865],
      [0.067, 0.825],
      [0.087, 0.795],
      [0.092, 0.76],
      [0.092, 0.468],
      [0, 0.468]
    ];
    // 앞(+z) 반쪽을 잘라 낸 병: z ≤ 0 반쪽과 z = 0 의 잘린 면(살구색)
    const body = tint(lathe([...prof, prof[0]!], 32, Math.PI / 2, Math.PI), 0xd8eef5);
    const right = tint(new THREE.ShapeGeometry(shapeFrom(prof)), CUT);
    const left = tint(new THREE.ShapeGeometry(shapeFrom(prof.map(([r, y]) => [-r, y] as V2))), CUT);
    return merge([body, right, left]);
  })();
  const drinkGeo = ((): THREE.BufferGeometry => {
    const body = tint(
      lathe(
        [
          [0, 0],
          [0.09, 0],
          [0.09, 1],
          [0, 1],
          [0, 0]
        ],
        32,
        Math.PI / 2,
        Math.PI
      ),
      0xf0a030
    );
    const face = tint(new THREE.ShapeGeometry(shapeFrom([[-0.09, 0], [0.09, 0], [0.09, 1], [-0.09, 1]])), 0xf7b955);
    return merge([body, face]);
  })();
  // 병 묶음 그룹을 만들지 않고 병마다 g 에 바로 둔다(큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게)
  const bottles: { grp: THREE.Group; drink: THREE.Mesh }[] = [];
  for (let j = 0; j < K.NB; j++) {
    const grp = named(new THREE.Group(), `bottle${j}`);
    grp.add(named(mesh(bottleGeo, matBottle), 'bottleShell'));
    const drink = named(mesh(drinkGeo, matDrink), 'drink');
    drink.position.y = 0.47;
    drink.scale.y = 0.001; // 채움 전·숨은 병에서 음료 높이가 1 로 남아 기둥에 박힌 것으로 잡히지 않게
    drink.castShadow = false;
    grp.add(drink);
    g.add(grp); // 보이기는 apply 의 병 차례에서 정한다(upper 에 넣으면 숨긴 병이 다시 켜진다)
    bottles.push({ grp, drink });
  }

  // ───────────── 음료 흐름(점) ─────────────
  const NDOT_PIPE = 10;
  const NDOT_STREAM = 4;
  const MAX_FILL = 16;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), matDot, NDOT_PIPE + MAX_FILL * NDOT_STREAM);
  dots.name = 'drinkFlow';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  upper.push(dots);
  // 살 관 속(회전대와 함께 돈다): 기둥에서 노즐 고리 쪽으로
  const NDOT_SPOKE = 4;
  const SPOKE_A = [9, 81, 153, 225, 297];
  const spokeDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), matDot, SPOKE_A.length * NDOT_SPOKE);
  spokeDots.name = 'drinkFlowSpokes';
  spokeDots.castShadow = false;
  spokeDots.receiveShadow = false;
  spokeDots.frustumCulled = false;
  spokeDots.userData.noAO = true;
  setMM(spokeDots, { kind: 'flow' });
  carG.add(spokeDots);
  upper.push(spokeDots);

  // ───────────── 지시선 자리 ─────────────
  const tipRoot = g; // 지시선 끝점은 g 의 바로 아래에 둔다(묶음 상자가 이름표를 가린다고 잡히지 않게)
  const tipScrew = tipMesh('tipScrew', tipRoot, -1.3, 0.63, SCREW_Z);
  const dStar = K.dir(127);
  const tipStar = tipMesh('tipStar', tipRoot, S1X + 0.24 * dStar[0], 0.76, S1Z + 0.24 * dStar[1]);
  const tipCarRing = tipMesh('tipCarRing', tipRoot, CX, 1.15, CZ + 0.955);
  const tipTank = tipMesh('tipTank', tipRoot, CX, 1.6, 0.3);
  const tipBeltOut = tipMesh('tipBeltOut', tipRoot, -1.6, 0.46, -0.29);
  const dDeck = K.dir(112.8);
  const tipDeck = tipMesh('tipDeck', tipRoot, CX + 0.82 * dDeck[0], 0.64, CZ + 0.82 * dDeck[1]);
  const dRail = K.dir(120);
  const tipRail = tipMesh('tipRail', tipRoot, CX + 1.07 * dRail[0], 0.56, CZ + 1.07 * dRail[1]);
  const tipT1 = tipMesh('tipHandover', tipRoot, K.T1[0], 0.8, K.T1[1]); // 넘김 점(별 바퀴 1 → 회전대) — 병 몸 위쪽 높이
  const tipBlade = tipMesh('tipBlade', tipRoot, -1.1, SCREW_Y + 0.11, SCREW_Z);
  const tipMotorEnd = tipMesh('tipMotor', tipRoot, -1.96, 0.65, SCREW_Z);
  const tipBig = tipMesh('tipBigGear', tipRoot, CX, 0.32, CZ + 0.9);
  const tipStarGear = tipMesh('tipStarGear', tipRoot, S1X, 0.32, S1Z + 0.34);
  const tipSmall = tipMesh('tipSmallGear', tipRoot, K.MOTOR_X, 0.32, 0.19);
  const tipMain = tipMesh('tipMainMotor', tipRoot, K.MOTOR_X, 0.33, 0); // 모터는 작은 기어 밑에 가려지므로 기어를 뚫고 올라온 모터 축 끝에 댄다

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { stage: 0, text: '넣는 나사', k: 0.64, pos: [-1.75, 1.35, 0.7], tip: tipScrew, still: true }, // 390 폭에서 왼쪽 끝에 잘려 안쪽으로
    { stage: 0, text: '별 바퀴', k: 0.64, pos: [-0.85, 0.8, 1.75], tip: tipStar, still: true },
    { stage: 0, text: '채움 회전대', k: 0.68, pos: [1.25, 1.55, 1.2], tip: tipCarRing, still: true },
    { stage: 0, text: '탱크', k: 0.64, pos: [0.95, 2.05, 0.25], tip: tipTank, still: true },
    { stage: 0, text: '내보내는 띠', k: 0.7, pos: [-1.8, 0.95, -0.9], tip: tipBeltOut },
    { stage: 1, text: '별 바퀴의 홈', k: 0.52, pos: [-1.15, 1.05, 1.1], tip: tipStar, still: true },
    { stage: 1, text: '회전대의 홈', k: 0.52, pos: [-0.05, 1.0, 0.95], tip: tipDeck, still: true },
    { stage: 1, text: '바깥 난간', k: 0.5, pos: [-0.25, 0.8, 1.15], tip: tipRail },
    { stage: 1, text: '넘김 점', k: 0.5, pos: [-0.3, 1.15, 0.62], tip: tipT1 }, // 예전 자리(−.42, 1.1, .25)는 화면에서 회전대 뒤쪽 홈 판 위로 보여 넘김 점을 잘못 가리켰다
    { stage: 2, text: '나사 날개', k: 0.48, pos: [-1.3, 0.6, 0.95], tip: tipBlade }, // 나사 앞 아래(날개를 가리지 않게)
    { stage: 2, text: '간격 .24', k: 0.46, pos: [-1.62, 0.98, 0.25], tip: null },
    { stage: 2, text: '간격 .30', k: 0.46, pos: [-0.95, 0.98, 0.25], tip: null },
    { stage: 2, text: '나사 모터', k: 0.46, pos: [-1.95, 0.9, 0.75], tip: tipMotorEnd },
    { stage: 3, text: '큰 기어(회전대)', k: 0.5, pos: [0.6, 0.6, 1.5], tip: tipBig, still: true },
    { stage: 3, text: '별 바퀴 기어', k: 0.5, pos: [-1.2, 0.6, 1.45], tip: tipStarGear, still: true },
    { stage: 3, text: '모터 기어', k: 0.48, pos: [1.55, 0.6, 0.95], tip: tipSmall, still: true },
    { stage: 3, text: '주 모터(기어 밑)', k: 0.48, pos: [1.6, 0.6, -0.55], tip: tipMain, still: true }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let filling = 0;
  // 조작: 채움 양(병이 다 찼을 때 음료 높이의 비율). amt 는 목표 amtT 로 부드럽게 따라간다(정지 중이면 바로)
  let amt = 1;
  let amtT = 1;
  let lastUpd = -1e9;
  const bp = { x: 0, z: 0, part: 0 };

  const apply = (): void => {
    const w = K.wOf(tm);
    star1G.rotation.y = -K.star1Deg(w) * DEG;
    star2G.rotation.y = -K.star2Deg(w) * DEG;
    carG.rotation.y = -K.carouselDeg(w) * DEG;
    motorGearG.rotation.y = -K.motorGearDeg(w) * DEG;
    screwG.rotation.x = K.screwRot(w);

    // 띠 무늬
    for (let k = 0; k < K.BELT_IN_N; k++) {
      M4.makeTranslation(K.beltInMark(k, tm), 0, 0);
      marksIn.setMatrixAt(k, M4);
    }
    marksIn.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < K.BELT_OUT_N; k++) {
      M4.makeTranslation(K.beltOutMark(k, tm), 0, 0);
      marksOut.setMatrixAt(k, M4);
    }
    marksOut.instanceMatrix.needsUpdate = true;

    // 병과 음료, 떨어지는 음료 점
    filling = 0;
    for (let j = 0; j < K.NB; j++) {
      const b = bottles[j]!;
      const u = K.uOf(w, j);
      if (!K.visibleU(u)) {
        b.grp.visible = false;
        b.drink.scale.y = 0.001;
        continue;
      }
      K.bottleAt(u, bp);
      // 「간격 벌리기」 단계: 뒤쪽 내보내는 줄의 병은 앞줄의 간격 이름표와 헷갈려 숨긴다. 「함께 도는 기어」 단계는 탁자 위를 모두 치운다
      b.grp.visible = stage !== 3 && !(stage === 2 && bp.part === 6);
      b.grp.position.set(bp.x, 0, bp.z);
      // 채움: 노즐은 f 의 빠르기로 붓다가 음료가 정한 높이(채움 양 amt)에 닿으면 멈춘다
      const f = K.fillOf(u);
      const lv = Math.min(f, amt);
      b.drink.visible = f > 0;
      b.drink.scale.y = Math.max(0.001, 0.28 * lv);
      if (f > 0 && f < amt && filling < MAX_FILL) {
        filling++;
        const L = 0.94 - (0.47 + 0.28 * lv);
        for (let k = 0; k < NDOT_STREAM; k++) {
          // 모든 줄기가 같은 위상(칸 번호 j 는 병 하나가 지날 때마다 바뀌어, j 로 위상을 주면 2.5초마다 점이 튀었다)
          const ph = (((tm / 0.4 + k / NDOT_STREAM) % 1) + 1) % 1;
          P3.set(bp.x, 0.94 - L * ph, bp.z);
          M4.makeTranslation(P3.x, P3.y, P3.z);
          dots.setMatrixAt(NDOT_PIPE + (filling - 1) * NDOT_STREAM + k, M4);
        }
      }
    }
    // 공급 관의 점(관 지름보다 크게 그려 보이게)
    const dP = PIPE_L / NDOT_PIPE;
    for (let k = 0; k < NDOT_PIPE; k++) {
      pipeAt(((((k + 1.6 * tm) % NDOT_PIPE) + NDOT_PIPE) % NDOT_PIPE) * dP, P3);
      S3.set(2.4, 2.4, 2.4);
      M4.compose(P3, Q0, S3);
      dots.setMatrixAt(k, M4);
    }
    dots.count = NDOT_PIPE + filling * NDOT_STREAM;
    dots.instanceMatrix.needsUpdate = true;
    // 살 관의 점
    const dS = (0.915 - 0.12) / NDOT_SPOKE;
    for (let s = 0; s < SPOKE_A.length; s++) {
      const a = SPOKE_A[s]! * DEG;
      for (let k = 0; k < NDOT_SPOKE; k++) {
        const r = 0.12 + ((((k + 2.5 * tm) % NDOT_SPOKE) + NDOT_SPOKE) % NDOT_SPOKE) * dS;
        P3.set(r * Math.cos(a), 1.125, r * Math.sin(a));
        S3.set(1.8, 1.8, 1.8);
        M4.compose(P3, Q0, S3);
        spokeDots.setMatrixAt(s * NDOT_SPOKE + k, M4);
      }
    }
    spokeDots.instanceMatrix.needsUpdate = true;

    // 「나사 날개」 지시선 끝: 날개 위가 나사 바로 위를 지나는 곳(그 단계 이름표 근처의 한 피치 안)
    tipBlade.position.x = K.bladeTopX(w, -1.52);

    // 「함께 도는 기어」 단계: 탁자와 그 위의 모든 것을 치우고 위에서 내려다본다
    for (const o of upper) o.visible = stage !== 3;
    for (const { w: wr, def } of wraps) wr.visible = def.stage === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '병 사이(넣는 줄)', value: '0.24' });
    out.push({ label: '병 사이(별 바퀴·회전대)', value: '0.30' });
    out.push({ label: '별 바퀴', value: '8칸, 한 칸에 45°' });
    out.push({ label: '회전대', value: '20칸, 한 칸에 18°' });
    out.push({ label: '채우는 중인 병', value: `${filling}개` });
    out.push({ label: '채움 양', value: `가득 찼을 때 높이의 ${Math.round(amtT * 100)}%에서 노즐이 멈춤` });
    const principle = [
      '나사가 병 간격을 맞추고, 홈 바퀴들이 병을 하나씩 받아 넘겨요. 회전대를 도는 동안 음료가 채워져요.',
      '두 바퀴의 홈 간격이 같고 넘김 점에서 빠르기도 같아요. 그래서 병이 멈추지 않고 옮겨 가요.',
      '나사 날개 사이가 점점 넓어져 병을 한 칸씩 띄워요. 나사 한 바퀴에 병이 하나씩 나가요.',
      '큰 기어 60개 이와 별 바퀴 기어 24개 이의 비는 회전대 20칸과 별 바퀴 8칸의 비와 같아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '파랑 = 별 바퀴, 주황 판 = 회전대의 홈 판, 병 속 짙은 주황 = 채우는 음료, 흰 화살 무늬 = 띠가 가는 쪽, 살구색 = 병의 잘린 면' });
    out.push({ label: '메모', value: '병은 앞쪽 반을 잘라 속이 보이게 했어요(옅은 주황 = 음료의 잘린 면). 노즐은 내려오지 않고 입구 위에서 붓게 그렸어요. 뚜껑 닫기와 센서는 뺐어요.' });
    out.push({ label: '메모', value: '아주 느리게 그렸어요(병 하나에 2.5초). 끝으로 나간 병은 사라지고 앞에서 새 병이 나와요. 넣는 띠는 병보다 조금 빨라 병 밑에서 미끄러져요. 채움 양을 바꾸면 이미 채운 병의 높이도 함께 바뀌게 그렸어요.' });
    out.push({
      label: '메모',
      value:
        stage === 3
          ? '탁자 밑 기어가 보이게 탁자와 그 위의 병·바퀴·나사·난간·공급 관을 모두 치우고 위에서 내려다봐요. 큰 기어와 별 바퀴 기어는 서로 반대로 돌아요. 주 모터는 작은 기어 바로 밑이라 가려져요(지시선은 기어를 뚫고 올라온 모터 축에 닿아요).'
          : stage === 2
            ? '뒤쪽 내보내는 줄의 병은 앞줄의 간격 이름표와 헷갈려 이 그림에서는 숨겼어요. 탱크·기둥·노즐 속은 보이지 않아요.'
            : '탱크·기둥·노즐 속은 보이지 않아요. 음료는 공급 관에서 이음 고리와 탱크를 지나 살 관과 노즐로 가요.'
    });
    return out;
  };

  const VIEW0 = { pos: [0.3, 2.95, 3.4] as [number, number, number], target: [-0.3, 0.55, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '병 채움 줄', hint: '병이 나사 → 별 바퀴 → 회전대 → 별 바퀴 → 띠 차례로 넘어가요. 회전대를 도는 동안 음료가 채워져요.', view: VIEW0 },
      { id: 'handover', label: '넘겨주기', hint: '별 바퀴와 회전대의 홈이 넘김 점에서 딱 만나요. 두 바퀴의 홈 간격과 빠르기가 같아요.', view: { pos: [-0.5, 2.4, 2.25], target: [-0.62, 0.6, 0.4] } },
      { id: 'screw', label: '간격 벌리기', hint: '나사 날개 사이가 앞으로 갈수록 넓어져요. 붙어 오던 병이 한 칸씩 띄워져요.', view: { pos: [-1.45, 1.75, 1.6], target: [-1.3, 0.58, 0.4] } },
      { id: 'gears', label: '함께 도는 기어', hint: '큰 기어가 두 별 바퀴의 기어를 돌려요. 기어로 이어져 있어 박자가 늘 맞아요.', view: { pos: [0.15, 2.9, 2.6], target: [0.15, 0.25, 0.0] } }
    ],
    setStage,
    controls: [{ id: 'amount', label: '채움 양', min: 30, max: 100, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '적게', values: { amount: 40 } },
      { label: '반쯤', values: { amount: 70 } },
      { label: '가득', values: { amount: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'amount') return;
      amtT = Math.max(0.3, Math.min(1, v / 100));
      if (performance.now() - lastUpd > 250) amt = amtT;
      apply();
    },
    resetControls(): void {
      amtT = 1;
      if (performance.now() - lastUpd > 250) amt = amtT;
      apply();
    },
    isManual: () => amtT !== 1,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = performance.now();
      tm += dt * speed;
      const d = amtT - amt;
      amt += Math.abs(d) < 1e-4 ? d : d * Math.min(1, dt * 4);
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
