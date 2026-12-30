// 192 회전문 — 둥근 벽 2(호 124°) 안에서 날개 3이 반시계로 돈다. 사람 셋이 손잡이를 밀며 방에 실려 드나든다.
// 설계표 docs/modern100-sheets/192.md · 식은 kit/k192.ts. 단위 1 = 1m. +z 바깥(길) · −z 안(로비).
// 사람과 날개는 문 각 θ 만의 식이라 θ 가 멈추면(조작 0) 모두 그 자리에 선다. 바깥 바람 점만 시계를 따로 쓴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k192';

const DEG = K.DEG;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 앞에서 본 둥근 모서리 판(x0~x1, y0~y1)을 z 가운데 zc, 두께 d 로 */
function plate(x0: number, x1: number, y0: number, y1: number, d: number, zc = 0, r = 0.008): THREE.BufferGeometry {
  const g = extrude(roundedRect(x0, y0, x1, y1, Math.min(r, (x1 - x0) / 3, (y1 - y0) / 3)), d, 0, 6);
  g.translate(0, 0, zc);
  return g;
}

/** 평면 각 a0→a1, 반지름 r0~r1, 높이 y0~y1 의 굽은 띠 */
function arcBar(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a0 * DEG, a1 * DEG, false);
  s.absarc(0, 0, r0, a1 * DEG, a0 * DEG, true);
  s.closePath();
  const g = extrude(s, y1 - y0, 0, 48);
  g.rotateX(-Math.PI / 2); // 모양의 +y → 세계 −z (평면 각과 같은 방향)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

function line3(pts: THREE.Vector3[], r: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 8, false);
}

/** 바닥에 붙은 납작 화살표. 기본은 −z 쪽을 가리킨다 */
function floorArrow(len: number): THREE.BufferGeometry {
  const h = len / 2;
  const g = extrude(
    shapeFrom([
      [-0.028, -h],
      [0.028, -h],
      [0.028, h - 0.14],
      [0.085, h - 0.14],
      [0, h],
      [-0.085, h - 0.14],
      [-0.028, h - 0.14]
    ]),
    0.006
  );
  g.rotateX(-Math.PI / 2);
  return g;
}

function overlay(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.castShadow = false;
    c.receiveShadow = false;
    c.layers.set(1);
    c.userData.noAO = true;
  });
}

interface Person {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Group[];
  arms: { upper: THREE.Mesh; fore: THREE.Mesh; hand: THREE.Mesh; elbow: THREE.Mesh; side: number }[];
}

interface TagDef {
  st: number;
  text: string;
  k: number;
  pos: () => [number, number, number];
  tip: THREE.Object3D;
}

export default function buildD192(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 3.6));

  // ───────────── 재질 ─────────────
  const matAlu = aluminum();
  const matFrame = paint(0x44525f, { roughness: 0.4, metalness: 0.45 });
  const matWall = paint(0x8796a4, { roughness: 0.4, metalness: 0.45 });
  const matKick = paint(0xaab4bd, { roughness: 0.35, metalness: 0.6 });
  const matMat = paint(0x4b4f57, { roughness: 0.9, metalness: 0 });
  const matStone = paint(0xd8cfc0, { roughness: 0.8, metalness: 0 });
  const matStone2 = paint(0xb7ac9b, { roughness: 0.8, metalness: 0 });
  const matRubber = rubber();
  const matBar = chrome();
  const matSteel = steel();
  const matGlint = paint(0xf4fbff, { roughness: 0.2, metalness: 0 });
  const matYellow = paint(0xd98a0b, { roughness: 0.6, metalness: 0 });
  const matContact = glow(0x2fbf62, 0.8);

  // ───────────── 바닥(매트·문턱) ─────────────
  g.add(named(mesh(lathe(rodProfile(K.R_IN, 0.18, 0.193), 72), matMat), 'floorMat'));
  g.add(named(mesh(merge([arcBar(K.R_IN, K.R_OUT, K.WALL_HALF, 180 - K.WALL_HALF, 0.18, 0.19), arcBar(K.R_IN, K.R_OUT, 180 + K.WALL_HALF, 360 - K.WALL_HALF, 0.18, 0.19)]), matSteel), 'sill'));
  g.add(named(mesh(lathe(rodProfile(0.13, 0.19, 0.2, 0, 0.004), 40), matSteel), 'floorBearing'));

  // ───────────── 둥근 벽 2: 굽은 테 · 아래 판 · 기둥 · 유리 빗금 ─────────────
  const wallMeshes: THREE.Object3D[] = [];
  K.WALLS.forEach(([a0, a1], w) => {
    const wall = named(new THREE.Group(), w === 0 ? 'wallR' : 'wallL');
    const frame: THREE.BufferGeometry[] = [
      arcBar(K.R_IN, K.R_OUT, a0, a1, 2.3, K.Y1),
      arcBar(K.R_IN, K.R_OUT, a0, a1, 0.18, 0.25),
      arcBar(K.R_IN, K.R_OUT, a0, a1, 0.42, 0.48)
    ];
    for (const a of [a0 + 1.3, (a0 + a1) / 2, a1 - 1.3]) frame.push(arcBar(K.R_IN, K.R_OUT, a - 1.3, a + 1.3, 0.25, 2.3));
    wall.add(mesh(merge(frame), matWall));
    wall.add(mesh(arcBar(1.117, 1.137, a0 + 2, a1 - 2, 0.25, 0.42), matKick));
    const glint: THREE.BufferGeometry[] = [];
    const at = (a: number, y: number): THREE.Vector3 => {
      const [x, z] = K.polar(a, 1.128);
      return v3(x, y, z);
    };
    for (const [a, span] of [
      [a0 + 2.6, 1],
      [(a0 + a1) / 2 + 1.3, 1]
    ] as [number, number][]) {
      for (const [da, dy] of [
        [22, 0.45],
        [12, 0.25]
      ] as [number, number][]) {
        glint.push(line3([at(a, 2.31 - dy * span), at(a + da / 2, 2.31 - dy / 2), at(a + da, 2.31)], 0.006));
      }
    }
    wall.add(mesh(merge(glint), matGlint));
    g.add(wall);
    wallMeshes.push(wall);
  });

  // ───────────── 건물 벽 토막(문 양옆) ─────────────
  for (const sg of [1, -1]) {
    const x0 = sg > 0 ? K.R_OUT : -1.66;
    const x1 = sg > 0 ? 1.66 : -K.R_OUT;
    g.add(named(mesh(plate(x0, x1, 0.18, K.Y1, 0.14, 0, 0.012), matStone), sg > 0 ? 'facadeR' : 'facadeL'));
    g.add(named(mesh(merge([plate(x0, x1, 0.18, 0.34, 0.015, 0.0775), plate(x0, x1, 0.18, 0.34, 0.015, -0.0775)]), matStone2), sg > 0 ? 'plinthR' : 'plinthL'));
  }

  // ───────────── 천장 둘레(덮개 판은 걷음) · 가로보 · 위 베어링 ─────────────
  const canopy = named(new THREE.Group(), 'canopy');
  canopy.add(named(mesh(lathe(tubeProfile(K.R_IN + 0.001, 1.24, K.Y1, 2.68, 0.012), 96), matAlu), 'canopyRing'));
  canopy.add(named(mesh(lathe(tubeProfile(1.238, 1.252, 2.5, 2.58, 0.004), 96), matFrame), 'canopyBand'));
  canopy.add(named(mesh(plate(-K.R_IN - 0.002, K.R_IN + 0.002, 2.49, 2.57, 0.08), matAlu), 'beam'));
  canopy.add(named(mesh(lathe(rodProfile(0.12, 2.425, 2.49, 0.006, 0), 40), matSteel), 'topBearing'));
  g.add(canopy);

  // ───────────── 날개 3 + 가운데 축(한 몸으로 돈다) ─────────────
  const blades = named(new THREE.Group(), 'blades');
  setMM(blades, { kind: 'wheel', axis: 'y' });
  g.add(blades);
  blades.add(
    named(
      mesh(
        merge([
          lathe(rodProfile(0.055, 0.2, 2.425, 0.004, 0.004), 40),
          lathe(rodProfile(0.085, 0.2, 0.3, 0.006, 0.006), 40),
          lathe(rodProfile(0.085, 2.28, 2.4, 0.006, 0.006), 40)
        ]),
        matSteel
      ),
      'shaft'
    )
  );
  const wings: THREE.Group[] = [];
  const contacts: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const wing = named(new THREE.Group(), `wing${k}`);
    // 틀: 안쪽·바깥 세로살, 위 가로살
    wing.add(named(mesh(merge([plate(0.05, 0.115, 0.23, 2.38, 0.045), plate(1.015, 1.083, 0.23, 2.38, 0.045), plate(0.115, 1.015, 2.29, 2.38, 0.045)]), matFrame), 'wingFrame'));
    wing.add(named(mesh(plate(0.115, 1.015, 0.23, 0.45, 0.032), matKick), 'kick'));
    // 고무 솔: 아래·바깥·위 가장자리
    wing.add(named(mesh(merge([plate(0.06, 1.083, 0.2, 0.23, 0.02, 0, 0.004), plate(1.083, K.R_TIP, 0.23, 2.38, 0.02, 0, 0.004), plate(0.06, 1.083, 2.38, K.Y1, 0.02, 0, 0.004)]), matRubber), 'seal'));
    // 유리 빗금(틀 두 변에 걸친 가는 흰 줄)
    wing.add(
      named(
        mesh(
          merge([
            line3([v3(0.66, 2.295, 0), v3(1.02, 1.935, 0)], 0.007),
            line3([v3(0.82, 2.295, 0), v3(1.02, 2.095, 0)], 0.007),
            line3([v3(0.11, 0.8, 0), v3(0.46, 0.445, 0)], 0.007),
            line3([v3(0.11, 0.62, 0), v3(0.29, 0.445, 0)], 0.007)
          ]),
          matGlint
        ),
        'glint'
      )
    );
    // 미는 손잡이(사람이 뒤에서 미는 면 = 로컬 +z)와 받침 둘
    const barG: THREE.BufferGeometry[] = [];
    const bar = lathe(rodProfile(0.022, 0.2, 1.06, 0.008, 0.008), 20);
    bar.rotateZ(-Math.PI / 2);
    bar.translate(0, K.BAR_Y, K.BAR_OFF);
    barG.push(bar);
    for (const x of [0.085, 1.045]) {
      barG.push(plate(x - 0.02, x + 0.02 , K.BAR_Y - 0.02, K.BAR_Y + 0.02, 0.07, 0.055));
    }
    barG.push(plate(0.085, 0.22, K.BAR_Y - 0.014, K.BAR_Y + 0.014, 0.022, K.BAR_OFF));
    wing.add(named(mesh(merge(barG), matBar), 'pushBar'));
    // 벽에 닿은 동안 켜지는 초록 띠
    const c = named(mesh(plate(1.055, K.R_TIP, 0.75, 1.55, 0.06, 0, 0.006), matContact), `contact${k}`);
    c.userData.noAO = true;
    wing.add(c);
    contacts.push(c);
    blades.add(wing);
    wings.push(wing);
  }

  // ───────────── 사람 셋 ─────────────
  const matSkin = plastic(0xe2b08a);
  const matHair = plastic(0x3a2a20);
  const matPants = plastic(0x34404e);
  const matShoe = plastic(0x22262b);
  const SHIRTS = [0x2f7fd8, 0xf08c1e, 0xb8506a];
  const unitLimb = (r0: number, r1: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, 1, 14);
  const people: Person[] = SHIRTS.map((color, i) => {
    const matShirt = plastic(color);
    const root = named(new THREE.Group(), `person${i}`);
    const body = new THREE.Group();
    root.add(body);
    const torso = lathe(
      [
        [0, 0.9],
        [0.135, 0.9],
        [0.14, 1.05],
        [0.182, 1.34],
        [0.177, 1.43],
        [0.11, 1.49],
        [0, 1.5]
      ],
      32
    );
    torso.scale(1, 1, 0.62);
    const shoulders = [1, -1].map((s) => new THREE.SphereGeometry(0.052, 16, 12).translate(s * 0.177, 1.395, 0));
    body.add(mesh(merge([torso, ...shoulders]), matShirt));
    body.add(mesh(merge([new THREE.CylinderGeometry(0.048, 0.055, 0.09, 16).translate(0, 1.52, 0), new THREE.SphereGeometry(0.112, 24, 18).translate(0, 1.645, 0)]), matSkin));
    // 골반: 두 다리의 위 끝과 윗옷 밑단 사이를 메운다
    const pelvis = lathe(
      [
        [0, 0.835],
        [0.1, 0.84],
        [0.143, 0.875],
        [0.146, 0.945],
        [0.138, 0.955],
        [0, 0.955]
      ],
      32
    );
    pelvis.scale(1, 1, 0.66);
    body.add(mesh(pelvis, matPants));
    const hair = new THREE.SphereGeometry(0.12, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hair.rotateX(-0.45);
    hair.translate(0, 1.652, -0.004);
    body.add(mesh(hair, matHair));
    const legs = [1, -1].map((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.078, 0.93, 0);
      leg.add(mesh(new THREE.CylinderGeometry(0.072, 0.048, 0.86, 16).translate(0, -0.43, 0), matPants));
      leg.add(mesh(extrude(roundedRect(-0.055, -0.08, 0.055, 0.15, 0.04), 0.07, 0, 8).rotateX(Math.PI / 2).translate(0, -0.895, 0), matShoe));
      body.add(leg);
      return leg;
    });
    const arms = [1, -1].map((side) => {
      const upper = mesh(unitLimb(0.05, 0.038), matShirt);
      const fore = mesh(unitLimb(0.036, 0.028), matSkin);
      const hand = mesh(new THREE.SphereGeometry(0.038, 16, 12), matSkin);
      const elbow = mesh(new THREE.SphereGeometry(0.043, 18, 12), matShirt);
      body.add(upper, fore, hand, elbow);
      return { upper, fore, hand, elbow, side };
    });
    g.add(root);
    return { root, body, legs, arms };
  });

  // ───────────── 바닥 흐름 화살표(드나드는 방향 4 + 문 안 도는 방향 1) ─────────────
  const flow = named(new THREE.Group(), 'flowArrows');
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, z, turn] of [
      [0.3, 1.38, 0],
      [-0.3, 1.38, Math.PI],
      [0.3, -1.36, 0],
      [-0.3, -1.36, Math.PI]
    ] as [number, number, number][]) {
      const a = floorArrow(0.4);
      a.rotateY(turn);
      a.translate(x, 0.184, z);
      parts.push(a);
    }
    parts.push(arcBar(0.3, 0.345, 200, 470, 0.193, 0.199));
    const [hx, hz] = K.polar(110, 0.3225);
    const head = floorArrow(0.14);
    // 110° 자리의 반시계 접선 방향
    head.rotateY(110 * DEG + Math.PI / 2);
    head.translate(hx - 0.06, 0.197, hz + 0.022);
    parts.push(head);
    flow.add(mesh(merge(parts), matYellow));
  }
  setMM(flow, { kind: 'arrow' });
  g.add(flow);

  // ───────────── 손이 손잡이를 미는 힘(보라) ─────────────
  const pushArrows = people.map((_p, i) => {
    const grp = named(new THREE.Group(), `push${i}`);
    const m = glow(PURPLE, 0.9);
    const bar = new THREE.CylinderGeometry(0.02, 0.02, 0.24, 12);
    bar.rotateX(Math.PI / 2);
    bar.translate(0, 0, 0.2);
    const head = new THREE.ConeGeometry(0.055, 0.12, 18);
    head.rotateX(-Math.PI / 2);
    head.translate(0, 0, 0.06);
    grp.add(mesh(bar, m), mesh(head, m));
    overlay(grp);
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    return grp;
  });

  // ───────────── 바깥 바람(출입문 단계): 날개에 닿으면 멈춘다 ─────────────
  const WIND_X = [-0.3, 0.05, 0.3];
  const WIND_Y = 2.08;
  const NW = 4;
  const windG = named(new THREE.Group(), 'wind');
  const windGeo = merge([
    new THREE.ConeGeometry(0.06, 0.13, 14).rotateX(-Math.PI / 2).translate(0, 0, -0.095),
    new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10).rotateX(Math.PI / 2).translate(0, 0, 0.09)
  ]);
  const windMesh = new THREE.InstancedMesh(windGeo, glow(0x2aa7e8, 0.75), WIND_X.length * NW);
  windMesh.frustumCulled = false;
  windG.add(windMesh);
  const stops = WIND_X.map((x) => {
    const s = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.014, 24).rotateX(Math.PI / 2), glow(0x1763a8, 0.7));
    s.position.set(x, WIND_Y, 0);
    windG.add(s);
    return s;
  });
  overlay(windG);
  windG.traverse((c) => c.layers.set(0));
  setMM(windG, { kind: 'flow' });
  g.add(windG);

  // ───────────── 지시선 자리 ─────────────
  const tWing = tipMesh('tipWing', wings[0]!, 0.7, 2.36, 0.03);
  const tWingEnd = tipMesh('tipWingEnd', wings[1]!, K.R_TIP, 1.75, 0.012);
  const tBar = tipMesh('tipBar', wings[2]!, 0.3, K.BAR_Y, K.BAR_OFF + 0.022);
  // 겉모습 단계의 「회전 날개」: 뚫린 천장으로 보이는 뒤쪽 날개의 위 살을 가리킨다(사람에 가리지 않는다)
  const tWingTop = tipMesh('tipWingTop', g, 0, 2.383, -0.55);
  const tShaft = tipMesh('tipShaft', g, 0, 1.4, 0.058);
  const [wx, wz] = K.polar(0, K.R_OUT);
  const tWall = tipMesh('tipWall', g, wx - 0.01, 2.35, wz + 0.02);
  const [w2x, w2z] = K.polar(-32, K.R_OUT);
  const tWall2 = tipMesh('tipWallFront', g, w2x, 0.45, w2z);
  const tDoor = tipMesh('tipDoor', g, -0.3, 0.19, 1.1);
  const tFlow = tipMesh('tipFlow', g, 0.32, 0.19, 1.48);
  const tWind = tipMesh('tipWind', g, -0.3, WIND_Y, 1.55);

  // ───────────── 이름표 ─────────────
  let th = 0; // 누적 문 각(도)
  const wingPos = (k: number, r: number, y: number): [number, number, number] => {
    const [x, z] = K.polar(K.wingDeg(th, k), r);
    return [x, y, z];
  };
  const TAGS: TagDef[] = [
    { st: 0, text: '회전 날개', k: 0.82, pos: () => [-1.85, 2.6, -0.2], tip: tWingTop },
    { st: 0, text: '중앙 축', k: 0.82, pos: () => [-1.75, 1.75, 0.6], tip: tShaft },
    { st: 0, text: '둥근 벽', k: 0.82, pos: () => [1.75, 2.85, 0.5], tip: tWall },
    { st: 0, text: '흐름 화살표', k: 0.8, pos: () => [1.45, 0.45, 1.3], tip: tFlow },
    { st: 1, text: '날개', k: 0.8, pos: () => wingPos(0, 0.7, 2.7), tip: tWing },
    { st: 1, text: '중앙 축', k: 0.8, pos: () => [-1.55, 2.6, -0.1], tip: tShaft },
    { st: 1, text: '날개 끝', k: 0.8, pos: () => wingPos(1, 1.5, 2.1), tip: tWingEnd },
    { st: 1, text: '미는 손잡이', k: 0.95, pos: () => wingPos(2, 1.5, 0.75), tip: tBar },
    { st: 2, text: '둥근 벽', k: 0.78, pos: () => [1.75, 0.6, 1.0], tip: tWall2 },
    { st: 2, text: '출입구', k: 0.78, pos: () => [-1.5, 0.55, 1.5], tip: tDoor },
    { st: 2, text: '바깥 공기', k: 0.78, pos: () => [-1.25, 2.95, 1.3], tip: tWind }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagWraps = TAGS.map((def) => {
    const w = new THREE.Group();
    w.name = `label_${def.st}_${def.text}`;
    w.add(leaderTo(tag(def.text, v3(0, 0, 0)), def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    return { w, def };
  });

  // ───────────── 상태와 그리기 ─────────────
  let clock = 0; // 바람 점의 시계
  let stage = 0;
  let auto = true;
  let turnV = 50;

  const UP = v3(0, 1, 0);
  const tmpD = v3(0, 0, 0);
  const tmpP = v3(0, 0, 0);
  const sh = v3(0, 0, 0);
  const hd = v3(0, 0, 0);
  const el = v3(0, 0, 0);
  const setLimb = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    tmpD.subVectors(b, a);
    const len = tmpD.length();
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(UP, tmpD.multiplyScalar(1 / (len || 1)));
  };
  const L1 = 0.338; // 팔 한 마디 — 바깥쪽 손도 손잡이에 닿는 길이

  const posePerson = (p: Person, i: number): void => {
    const w = K.walkerAt(th, i);
    const swing = w.swing;
    p.root.position.set(w.x, 0.19, w.z);
    p.root.rotation.y = w.yaw;
    // 앞으로 나간 다리의 신발 끝이 바닥에 닿는 높이(파묻히지 않게)
    p.body.position.y = 0.93 * (Math.cos(swing) - 1) + 0.15 * Math.sin(Math.abs(swing)) + 0.004;
    p.legs[0]!.rotation.x = swing;
    p.legs[1]!.rotation.x = -swing;
    const phi = w.wing * DEG;
    const cy = Math.cos(w.yaw);
    const sy = Math.sin(w.yaw);
    for (const a of p.arms) {
      sh.set(a.side * 0.18, 1.4, 0);
      // 늘어뜨린 손(걸을 때 다리와 엇갈려 흔든다)
      hd.set(a.side * 0.195, 0.79, -a.side * swing * 0.6 + 0.02);
      if (w.hold > 0) {
        // 손잡이 위의 점(세계) → 사람 좌표. 사람의 +x 는 축 쪽이다
        const r = K.RIDE_R - a.side * (a.side > 0 ? 0.17 : 0.13);
        const off = K.BAR_OFF + 0.055; // 손 구(r .038)가 손잡이 뒤쪽 면에 닿는 자리
        const bx = r * Math.cos(phi) + off * Math.sin(phi) - w.x;
        const bz = -r * Math.sin(phi) + off * Math.cos(phi) - w.z;
        tmpP.set(bx * cy - bz * sy, K.BAR_Y - 0.19 - p.body.position.y, bx * sy + bz * cy);
        hd.lerp(tmpP, w.hold);
      }
      tmpD.subVectors(hd, sh);
      const d = Math.min(tmpD.length(), L1 * 2 - 0.004);
      tmpD.normalize();
      hd.copy(sh).addScaledVector(tmpD, d);
      // 팔꿈치: 아래로, 늘어뜨린 팔은 뒤로 굽는다(문틀에 걸리지 않게 옆으로는 조금만)
      el.set(a.side * 0.12, -1, -0.6);
      el.addScaledVector(tmpD, -el.dot(tmpD)).normalize().multiplyScalar(Math.sqrt(Math.max(0, L1 * L1 - (d * d) / 4)));
      el.addScaledVector(tmpD, d / 2).add(sh);
      setLimb(a.upper, sh, el);
      setLimb(a.fore, el, hd);
      a.hand.position.copy(hd);
      a.elbow.position.copy(el);
    }
    // 미는 힘 화살표: 손잡이 바깥쪽(r .98), 사람이 있는 쪽에서 손잡이로
    const arrow = pushArrows[i]!;
    const moving = (auto ? K.SPEED : K.speedOf(turnV)) > 0;
    arrow.visible = stage !== 2 && moving && w.hold > 0.95;
    const R = 0.98;
    arrow.position.set(R * Math.cos(phi) + (K.BAR_OFF + 0.02) * Math.sin(phi), K.BAR_Y, -R * Math.sin(phi) + (K.BAR_OFF + 0.02) * Math.cos(phi));
    arrow.rotation.y = phi;
  };

  const mtx = new THREE.Matrix4();
  const apply = (): void => {
    blades.rotation.y = 0;
    for (let k = 0; k < 3; k++) {
      const deg = K.wingDeg(th, k);
      wings[k]!.rotation.y = deg * DEG;
      contacts[k]!.visible = K.onWall(deg);
    }
    people.forEach(posePerson);
    canopy.visible = stage !== 1;

    windG.visible = stage === 2;
    WIND_X.forEach((x, j) => {
      const hit = K.windStop(th, x);
      stops[j]!.position.z = hit + 0.008;
      for (let n = 0; n < NW; n++) {
        const z = 2.0 - K.mod(clock * 0.55 + (n * 2.8) / NW + j * 0.13, 2.8);
        const on = z - 0.16 > hit;
        mtx.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).setPosition(x, WIND_Y, z);
        windMesh.setMatrixAt(j * NW + n, mtx);
      }
    });
    windMesh.instanceMatrix.needsUpdate = true;

    const back = K.wingDeg(th, 0) + 120 * Math.round((105 - K.wingDeg(th, 0)) / 120);
    const [fx, fz] = K.polar(back, 0.6);
    tWingTop.position.set(fx, 2.383, fz);

    for (const { w, def } of tagWraps) {
      w.visible = def.st === stage;
      if (w.visible) w.position.set(...def.pos());
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const PRINCIPLE = [
    '날개가 돌면 방이 돌아 사람을 실어 날라요.',
    '양쪽 둥근 벽에는 언제나 날개 끝이 하나씩 닿아 있어요.',
    '벽과 날개가 막아 있어 바깥 공기가 곧장 들어오지 못해요.'
  ];
  const notes = (): MovementNote[] => {
    const speedDeg = auto ? K.SPEED : K.speedOf(turnV);
    const out: MovementNote[] = [];
    out.push({ label: '회전 속도', value: `${Math.round(speedDeg)}°/초` });
    out.push({ label: '누적 각', value: `${Math.round(K.mod(th, 360))}°` });
    out.push({ label: '날개', value: '3개' });
    out.push({ label: '단계', value: speedDeg > 0 ? '회전 중' : '정지' });
    out.push({ label: '원리', value: PRINCIPLE[stage]! });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '파란 화살표는 바깥 바람이에요. 날개에 닿으면 더 가지 못해요. 문이 멈춰 있어도 마찬가지예요.'
          : '초록 띠는 날개 끝이 둥근 벽에 닿은 곳, 보라 화살표는 손이 손잡이를 미는 힘이에요.'
    });
    out.push({ label: '메모', value: '사람이 손을 놓은 잠깐 동안에도 문은 돌던 기세로 조금 더 돌아요.' });
    out.push({ label: '메모', value: '유리를 빼고 살(패널)만 그렸어요.' });
    out.push({ label: '메모', value: '천장과 바닥 무늬를 생략했어요.' });
    out.push({ label: '메모', value: '같은 세 사람이 되풀이해 드나드는 것으로 그렸어요. 모터로 돌리는 문도 있어요.' });
    return out;
  };

  const VIEW0 = { pos: [1.98, 4.47, 4.66] as [number, number, number], target: [0, 1.2, 0.1] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'top', label: '위에서', hint: '날개가 돌면 방이 돌아 사람을 실어 날라요.', view: VIEW0 },
      { id: 'blade', label: '날개와 축', hint: '양쪽 둥근 벽에는 언제나 날개 끝이 하나씩 닿아 있어요.', view: { pos: [0.64, 5.78, 3.52], target: [0, 1.0, 0.2] } },
      { id: 'wall', label: '벽과 출입문', hint: '벽과 날개가 막아 있어 바깥 공기가 곧장 들어오지 못해요.', view: { pos: [2.79, 2.97, 4.65], target: [0, 1.3, 0.2] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '회전', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { turn: 0 } },
      { label: '빠르게', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      auto = false;
      turnV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      auto = true;
      turnV = 50;
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      clock += d;
      th += (auto ? K.SPEED : K.speedOf(turnV)) * d;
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
