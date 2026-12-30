// 180 턱 넘는 여섯 바퀴 로봇 — 로커-보기 탐사 로버. 한쪽 바퀴 길에만 놓인 바위 턱을 넘는 동안
// 단단한 흔들 팔·바퀴 틀이 저마다 젖혀져 바퀴 여섯이 모두 땅에 닿고, 차동 막대가 몸체를 두 팔의 가운데 각으로 잡아 준다.
// 설계표 docs/modern100-sheets/180.md 「업그레이드 결과」 · 식은 kit/k180.ts.
// 좌표: x 앞, y 위, z 보는 쪽. 로봇 로컬 원점 = 흔들 팔 축(쉼에서 땅 위 0.58).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, shapeFrom, sweepPlanar, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k180';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 옆에서 본 층(z) ─────────────
const BODY_Z = 0.33; //            몸체 반폭
const ARM_Z = 0.465; //            흔들 팔 가운데
const BOG_Z = 0.53; //             바퀴 틀 가운데
const WHEEL_IN = K.TRACK - K.WHEEL_W;

/** 꺾은선의 모서리를 둥글린다(닫힌 것은 closed) */
function fillet(p: V2[], r: number, closed: boolean, seg = 8): V2[] {
  const out: V2[] = [];
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const c = p[i]!;
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(c);
      continue;
    }
    const a = p[(i - 1 + n) % n]!;
    const b = p[(i + 1) % n]!;
    const la = Math.hypot(a[0] - c[0], a[1] - c[1]);
    const lb = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const d = Math.min(r, la * 0.45, lb * 0.45);
    const A: V2 = [c[0] + ((a[0] - c[0]) * d) / la, c[1] + ((a[1] - c[1]) * d) / la];
    const B: V2 = [c[0] + ((b[0] - c[0]) * d) / lb, c[1] + ((b[1] - c[1]) * d) / lb];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      const u = 1 - t;
      out.push([u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1]]);
    }
  }
  return out;
}
const boxPts = (w: number, h: number): V2[] => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2]
];
/** 둥근 모서리 판(두께 방향 z, 가운데 정렬) */
const plate = (w: number, h: number, d: number, r: number, c = 0.004): THREE.BufferGeometry => extrude(shapeFrom(fillet(boxPts(w, h), r, true)), d, c);
/** 네모 관을 꺾은 길로 */
const tube = (path: V2[], r: number, h: number, d: number, z: number): THREE.BufferGeometry =>
  sweepPlanar(fillet(path, r, false), fillet(boxPts(h, d), 0.012, true, 4), false).translate(0, 0, z);
/** 축이 z 인 회전체: 단면 (r, z) */
const latheZ = (p: V2[], segs = 40): THREE.BufferGeometry => lathe(p, segs).rotateX(Math.PI / 2);
/** 축이 z 인 모따기 원기둥 */
const discZ = (r: number, z0: number, z1: number, x = 0, y = 0, c = 0.006): THREE.BufferGeometry => latheZ(rodProfile(r, z0, z1, c, c)).translate(x, y, 0);
/** 축이 z 인 작은 볼트 머리(여섯 모, 위 모서리 모따기) — 여러 개라 면 수를 아낀다 */
const boltZ = (af: number, x: number, y: number, z: number): THREE.BufferGeometry => latheZ(rodProfile(af / Math.sqrt(3), -0.007, 0.007, 0, af * 0.08), 6).translate(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 땅: 나무 받침 위의 흙판 + 바퀴 자국 + 한쪽 길의 바위 턱 + 잔돌 */
function buildGround(): THREE.Group {
  const g = named(new THREE.Group(), 'groundG');
  const soil = plate(4.34, 2.06, 0.03, 0.07, 0.006).rotateX(Math.PI / 2).translate(0, K.G - 0.015, 0);
  g.add(named(mesh(soil, plastic(0xd8b08a, { roughness: 0.95 })), 'soil'));
  // 바퀴 자국: 옅은 띠와 가로줄
  const marks: THREE.BufferGeometry[] = [];
  for (const s of [1, -1])
    for (let x = -2.06; x <= 2.07; x += 0.047) {
      if (s > 0 && Math.abs(x) < K.ROCK_FOOT + 0.02) continue;
      marks.push(new THREE.PlaneGeometry(0.02, 0.19).rotateX(-Math.PI / 2).translate(x, K.G + 0.0012, s * K.TRACK));
    }
  g.add(named(mesh(merge(marks), plastic(0xb98a63, { roughness: 1 })), 'tracks'));

  // 바위 턱: 옆모습은 식과 똑같은 비탈과 둥근 모서리
  const top = K.G + K.ROCK_H - K.ROCK_RHO;
  const prof: V2[] = [];
  for (let k = 0; k <= 10; k++) {
    const a = (K.ROCK_TH * k) / 10;
    prof.push([K.ROCK_A + K.ROCK_RHO * Math.sin(a), top + K.ROCK_RHO * Math.cos(a)]);
  }
  const low = 0.012; // 흙에 묻힌 깊이
  prof.push([K.ROCK_FOOT + low / Math.tan(K.ROCK_TH), K.G - low]);
  const full = [...prof, ...prof.map(([x, y]) => [-x, y] as V2).reverse()];
  const rock = extrude(shapeFrom(full), 0.34, 0.012).translate(0, 0, 0.765);
  g.add(named(mesh(rock, plastic(0x8a6a58, { roughness: 0.9 })), 'step'));
  // 바위의 층 무늬(보는 쪽 면)
  const bands: THREE.BufferGeometry[] = [];
  for (const [y, h, a, b] of [
    [0.045, 0.012, -0.21, 0.13],
    [0.095, 0.009, -0.1, 0.18],
    [0.15, 0.013, -0.14, 0.09],
    [0.205, 0.008, -0.05, 0.1]
  ] as const)
    bands.push(plate(b - a, h, 0.008, 0.004, 0.002).rotateZ(0.05).translate((a + b) / 2, K.G + y, 0.934));
  g.add(named(mesh(merge(bands), plastic(0x6f5345, { roughness: 1 })), 'strata'));
  // 바퀴 길 밖의 잔돌
  const peb: THREE.BufferGeometry[] = [];
  for (const [x, z, r, q] of [
    [-0.95, 0.2, 0.05, 1],
    [-0.5, -0.25, 0.035, 2],
    [0.35, 0.28, 0.045, 3],
    [1.1, -0.1, 0.055, 4],
    [1.6, 0.3, 0.035, 5],
    [-1.65, -0.2, 0.045, 6],
    [0.42, 0.955, 0.035, 7],
    [-0.4, 0.96, 0.028, 8],
    [1.5, 0.94, 0.03, 9],
    [-1.4, 0.95, 0.035, 10]
  ] as const)
    peb.push(new THREE.DodecahedronGeometry(r, 0).scale(1.25, 0.7, 1).rotateY(q * 1.3).translate(x, K.G + r * 0.35, z));
  g.add(named(mesh(merge(peb), plastic(0x9c7a64, { roughness: 1 })), 'pebbles'));
  setMM(g, { kind: 'block' });
  return g;
}

/** 몸체: 상자 몸통 · 윗판 · 카메라 기둥 · 접시 안테나 · 뒤쪽 전원통 · 앞 눈 */
function buildBody(): THREE.Group {
  const g = named(new THREE.Group(), 'bodyG');
  const white = paint(0xeef1f4, { roughness: 0.5, metalness: 0 });
  const dark = darkSteel({ color: 0x4a545f });
  const hull = extrude(
    shapeFrom(fillet([[-0.6, -0.03], [-0.52, -0.12], [0.4, -0.12], [0.52, -0.02], [0.52, 0.16], [-0.6, 0.16]], 0.03, true)),
    2 * BODY_Z,
    0.014,
    12,
    3
  );
  g.add(named(mesh(hull, white), 'body'));
  // 옆 점검 판과 나사, 냉각 틈
  const side: THREE.BufferGeometry[] = [];
  const dots: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    for (const [cx, w] of [
      [-0.36, 0.34],
      [0.3, 0.28]
    ] as const) {
      side.push(plate(w, 0.16, 0.012, 0.02).translate(cx, 0.02, s * (BODY_Z + 0.004)));
      for (const px of [-1, 1]) for (const py of [-1, 1]) dots.push(boltZ(0.016, cx + px * (w / 2 - 0.02), 0.02 + py * 0.06, 0).scale(1, 1, s).translate(0, 0, s * (BODY_Z + 0.014)));
    }
    for (let i = 0; i < 5; i++) dots.push(plate(0.014, 0.08, 0.006, 0.006, 0.001).translate(-0.45 + i * 0.035, 0.02, s * (BODY_Z + 0.011)));
  }
  g.add(named(mesh(merge(side), aluminum({ color: 0xc4ccd4 })), 'sidePanels'));
  // 윗판
  const deck = plate(1.16, 0.72, 0.03, 0.05, 0.006).rotateX(Math.PI / 2).translate(-0.04, 0.172, 0);
  const boxes = [
    plate(0.22, 0.2, 0.05, 0.02, 0.006).rotateX(Math.PI / 2).translate(-0.1, 0.205, 0.17),
    plate(0.16, 0.14, 0.035, 0.02, 0.006).rotateX(Math.PI / 2).translate(-0.12, 0.2, -0.16)
  ];
  g.add(named(mesh(merge([deck, ...dots]), dark), 'deck'));
  g.add(named(mesh(merge(boxes), aluminum({ color: 0xd9b45a, roughness: 0.4 })), 'deckBoxes'));

  // 카메라 기둥과 머리(두 눈이 앞을 본다)
  const mz = -0.17;
  const mast = merge([
    lathe([[0, 0.18], [0.055, 0.18], [0.055, 0.215], [0.034, 0.235], [0.026, 0.25], [0.026, 0.47], [0.042, 0.48], [0.042, 0.515], [0, 0.515]], 32).translate(0.36, 0, mz),
    plate(0.15, 0.13, 0.26, 0.02, 0.008).translate(0.375, 0.57, mz)
  ]);
  g.add(named(mesh(mast, white), 'mast'));
  const lens = (r: number, z: number): THREE.BufferGeometry =>
    lathe([[0, 0], [r, 0], [r, 0.03], [r - 0.006, 0.036], [r - 0.012, 0.03], [r - 0.014, 0.02], [0, 0.026]], 32).rotateZ(-Math.PI / 2).translate(0.445, 0.575, mz + z);
  const eye = (z: number): THREE.BufferGeometry => lathe([[0, 0], [0.03, 0], [0.03, 0.018], [0.018, 0.024], [0, 0.022]], 24).rotateZ(-Math.PI / 2).translate(0.517, 0.06, z);
  g.add(named(mesh(merge([lens(0.044, 0.065), lens(0.03, -0.07), eye(0.2), eye(0.12), eye(-0.12), eye(-0.2)]), plastic(0x16202b, { roughness: 0.15 })), 'eyes'));

  // 접시 안테나
  const dish = lathe([[0, 0], [0.03, 0], [0.09, 0.012], [0.14, 0.04], [0.143, 0.046], [0.137, 0.048], [0.09, 0.022], [0.03, 0.01], [0, 0.009]], 48);
  const horn = lathe([[0, 0.005], [0.006, 0.005], [0.006, 0.075], [0.016, 0.08], [0.016, 0.095], [0, 0.095]], 20);
  const head = merge([dish, horn]).rotateX(0.5).rotateZ(0.45).translate(-0.42, 0.37, -0.16);
  const post = lathe([[0, 0.18], [0.035, 0.18], [0.035, 0.2], [0.014, 0.21], [0.014, 0.37], [0, 0.375]], 24).translate(-0.42, 0, -0.16);
  g.add(named(mesh(merge([head, post]), white), 'dish'));

  // 뒤쪽 전원통(식힘 날개)
  const can: THREE.BufferGeometry[] = [lathe(rodProfile(0.062, 0, 0.25, 0.01, 0.014), 32)];
  for (let i = 0; i < 8; i++) can.push(plate(0.05, 0.2, 0.007, 0.01, 0.002).translate(0.08, 0.13, 0).rotateY((i * Math.PI) / 4));
  const power = merge(can).rotateZ(1.15).translate(-0.585, 0.06, 0);
  g.add(named(mesh(power, dark.clone()), 'powerCan'));
  // 흔들 팔이 끼워지는 축(좌우 한 줄로 몸체를 가로지른다)
  g.add(named(mesh(merge([discZ(0.03, -0.44, 0.44), discZ(0.075, BODY_Z - 0.01, BODY_Z + 0.05), discZ(0.075, -BODY_Z - 0.05, -BODY_Z + 0.01)]), steel()), 'pivotShaft'));
  return g;
}

/** 바퀴(축 z, 안쪽 면이 −z): 속이 트인 금속 테 + 가로 돌기 + 휜 살 + 바퀴통 */
function wheelParts(): { rim: THREE.BufferGeometry; web: THREE.BufferGeometry } {
  const W = K.WHEEL_W;
  const o = K.R - 0.009;
  const p: V2[] = [[o - 0.03, -W], [o - 0.01, -W], [o - 0.008, -W + 0.004]];
  for (let i = -5; i <= 5; i++) p.push([o - K.CROWN * (i / 5.2) ** 2, (W - 0.006) * (i / 5)]);
  p.push([o - 0.008, W - 0.004], [o - 0.01, W], [o - 0.03, W], [o - 0.03, W - 0.01], [o - 0.018, W - 0.014], [o - 0.018, -W + 0.014], [o - 0.03, -W + 0.01], [o - 0.03, -W]);
  const parts = [latheZ(p, 72)];
  // 가로 돌기: 끝은 정확히 바퀴 반지름(가장자리는 배부름만큼 낮다)
  const cleat = shapeFrom([[-W, o - 0.014], [W, o - 0.014], [W, K.R - K.CROWN], [0, K.R], [-W, K.R - K.CROWN]]);
  for (let i = 0; i < 24; i++) parts.push(extrude(cleat, 0.011, 0.002).rotateY(-Math.PI / 2).rotateZ((i * Math.PI) / 12));
  // 살: 휘어진 띠 여섯
  const web: THREE.BufferGeometry[] = [latheZ([[0, -W + 0.05], [0.031, -W + 0.05], [0.031, -W + 0.012], [0.05, -W + 0.012], [0.056, -W + 0.018], [0.056, 0.03], [0.05, 0.038], [0.03, 0.042], [0, 0.042]])];
  for (let i = 0; i < 6; i++) {
    const path: V2[] = [];
    for (let k = 0; k <= 12; k++) {
      const r = 0.05 + (o - 0.016 - 0.05) * (k / 12);
      const a = 0.75 * Math.sin((Math.PI * k) / 24);
      path.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    web.push(sweepPlanar(path, fillet(boxPts(0.007, 0.075), 0.002, true, 2), false).translate(0, 0, -0.02).rotateZ((i * Math.PI) / 3));
    web.push(boltZ(0.013, 0.038 * Math.cos((i * Math.PI) / 3), 0.038 * Math.sin((i * Math.PI) / 3), 0.044));
  }
  return { rim: merge(parts), web: merge(web) };
}

interface Side {
  rocker: THREE.Group;
  bogie: THREE.Group;
  /** 앞·중간·뒤 */
  wheels: THREE.Group[];
}

/** 한쪽 다리(+z 쪽으로 만든다. 반대쪽은 z 를 뒤집어 쓴다) */
function buildSide(id: string, wheelGeo: { rim: THREE.BufferGeometry; web: THREE.BufferGeometry }): Side {
  const matRocker = paint(0xf08c1e, { roughness: 0.4 });
  const matBogie = paint(0x2f7fd8, { roughness: 0.4 });
  const matMotor = darkSteel({ color: 0x505b66 });
  const matPin = steel();
  const matRim = aluminum({ color: 0xaeb7c0, roughness: 0.42 });
  const matWeb = darkSteel({ color: 0x6d7883 });
  const rocker = named(new THREE.Group(), `rocker${id}`);
  const [fx, fy] = K.FRONT;
  const [bx, by] = K.BOGIE;

  const arm: V2[] = [[bx, by], [-0.13, 0], [0.46, 0], [fx, -0.13], [fx, fy]];
  const hornShape = shapeFrom([[-0.05, 0], [0.05, 0], [0.02, K.HORN], [0.013, K.HORN + 0.016], [-0.013, K.HORN + 0.016], [-0.02, K.HORN]]);
  rocker.add(
    named(
      mesh(
        merge([
          tube(arm, 0.1, 0.066, 0.05, ARM_Z),
          discZ(0.078, 0.43, 0.497),
          discZ(0.055, 0.437, 0.494, bx, by),
          discZ(0.06, 0.435, 0.495, fx, fy),
          extrude(hornShape, 0.026, 0.004).translate(0, 0, ARM_Z)
        ]),
        matRocker
      ),
      `rockerArm${id}`
    )
  );
  // 핀과 볼트: 흔들 팔 축 뚜껑, 바퀴 틀 축
  rocker.add(named(mesh(merge([discZ(0.042, 0.49, 0.503), boltZ(0.04, 0, 0, 0.508), discZ(0.026, 0.48, 0.568, bx, by), boltZ(0.05, bx, by, 0.572)]), matPin), `pins${id}`));
  // 바퀴 모터(바퀴통 속으로 들어간다)
  const motor = (x: number, y: number, z0: number): THREE.BufferGeometry[] => [discZ(0.047, z0, 0.603, x, y), discZ(0.03, 0.59, WHEEL_IN + 0.03, x, y)];
  rocker.add(named(mesh(merge(motor(fx, fy, 0.49)), matMotor), `motorF${id}`));
  // 모터 전선: 팔 위를 따라 흔들 팔 축통 속으로
  const wire = fillet([[fx + 0.043, fy + 0.03], [fx + 0.043, -0.11], [0.475, 0.041], [0.03, 0.041]], 0.1, false);
  const ring: V2[] = [];
  for (let k = 0; k < 10; k++) ring.push([0.008 * Math.cos((k * Math.PI) / 5), 0.008 * Math.sin((k * Math.PI) / 5)]);
  rocker.add(named(mesh(sweepPlanar(wire, ring, false).translate(0, 0, ARM_Z), rubber()), `wire${id}`));

  const bogie = named(new THREE.Group(), `bogie${id}`);
  bogie.position.set(bx, by, 0);
  const [mx, my] = K.MID;
  const [rx, ry] = K.REAR;
  bogie.add(
    named(
      mesh(
        merge([
          tube([[rx, ry], [rx, -0.07], [-0.2, 0], [0.2, 0], [mx, -0.07], [mx, my]], 0.08, 0.058, 0.044, BOG_Z),
          discZ(0.062, 0.505, 0.556),
          discZ(0.056, 0.507, 0.554, mx, my),
          discZ(0.056, 0.507, 0.554, rx, ry)
        ]),
        matBogie
      ),
      `bogieArm${id}`
    )
  );
  bogie.add(named(mesh(merge([...motor(mx, my, 0.55), ...motor(rx, ry, 0.55)]), matMotor), `motorsMR${id}`));
  rocker.add(bogie);

  const wheels = (['F', 'M', 'R'] as const).map((k, i) => {
    const w = named(new THREE.Group(), `wheel${k}_${id}`);
    w.add(named(mesh(wheelGeo.rim, matRim), `rim${k}_${id}`), named(mesh(wheelGeo.web, matWeb), `web${k}_${id}`));
    const [x, y] = [K.FRONT, K.MID, K.REAR][i]!;
    w.position.set(x, y, K.TRACK);
    setMM(w, { kind: 'wheel', axis: 'z' });
    (i === 0 ? rocker : bogie).add(w);
    return w;
  });
  return { rocker, bogie, wheels };
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
  still?: boolean;
}

export default function buildD180(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.12), buildGround());

  // ───────────── 로봇: robotG(자리·옆 기울기) ⊃ 몸체, 좌우 다리 ─────────────
  const robotG = named(new THREE.Group(), 'robotG');
  g.add(robotG);
  const bodyG = buildBody();
  robotG.add(bodyG);
  const wheelGeo = wheelParts();
  const near = buildSide('N', wheelGeo);
  const far = buildSide('F', wheelGeo);
  const mirror = named(new THREE.Group(), 'farSide');
  mirror.scale.z = -1;
  mirror.add(far.rocker);
  robotG.add(near.rocker, mirror);

  // ───────────── 차동 막대(윗판 가운데 기둥에서 돈다) + 좌우 이음 막대 ─────────────
  const matDiff = paint(0x2f9e6b, { roughness: 0.4 });
  const diffPost = lathe([[0, 0.18], [0.05, 0.18], [0.05, 0.196], [0.034, 0.204], [0.034, K.HORN - 0.022], [0.015, K.HORN - 0.022], [0.015, K.HORN + 0.03], [0, K.HORN + 0.03]], 32).translate(K.LINK, 0, 0);
  bodyG.add(named(mesh(diffPost, steel()), 'diffPost'));
  const diffG = named(new THREE.Group(), 'diffBar');
  diffG.position.set(K.LINK, K.HORN, 0);
  {
    const half = extrude(shapeFrom([[0.03, -K.BAR_B], [0.045, 0], [0.03, K.BAR_B], [0.018, K.BAR_B + 0.012], [-0.018, K.BAR_B + 0.012], [-0.03, K.BAR_B], [-0.045, 0], [-0.03, -K.BAR_B], [-0.018, -K.BAR_B - 0.012], [0.018, -K.BAR_B - 0.012]]), 0.03, 0.005).rotateX(Math.PI / 2);
    const hub = lathe([[0.0155, -0.021], [0.058, -0.021], [0.062, -0.017], [0.062, 0.019], [0.058, 0.023], [0.0155, 0.023]], 40);
    diffG.add(named(mesh(merge([half, hub]), matDiff), 'diffArm'));
    const cap = hexPrism(0.05, 0.016, false, true).translate(0, 0.032, 0);
    diffG.add(named(mesh(cap, steel()), 'diffNut'));
  }
  bodyG.add(diffG);
  const linkGeo = ((): THREE.BufferGeometry => {
    const ball = (x: number): THREE.BufferGeometry => new THREE.SphereGeometry(0.022, 24, 16).translate(x, 0, 0);
    return merge([lathe(rodProfile(0.009, 0, K.LINK), 20).rotateZ(-Math.PI / 2), ball(0), ball(K.LINK)]);
  })();
  const matLink = steel();
  const links = [1, -1].map((s) => {
    const m = named(mesh(linkGeo, matLink), s > 0 ? 'linkN' : 'linkF');
    bodyG.add(m);
    return m;
  });

  // ───────────── 닿은 곳 표시(초록 띠) ─────────────
  const matTouch = glow(0x1fc36a, 0.9);
  const touchGeo = plate(0.13, 0.022, 0.012, 0.011, 0.003);
  const touches = Array.from({ length: 6 }, (_, i) => {
    const m = named(new THREE.Mesh(touchGeo, matTouch), `touch${i}`);
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    g.add(m);
    return m;
  });

  // ───────────── 이름표 ─────────────
  const follow = named(new THREE.Group(), 'labelG'); // 로봇 자리만 따라간다
  g.add(follow);
  const [bx, by] = K.BOGIE;
  const tRock = tip('tipRocker', near.rocker, 0.3, 0.034, ARM_Z + 0.01);
  const tBog = tip('tipBogie', near.bogie, -0.14, 0.02, BOG_Z + 0.023);
  const tF = tip('tipFront', near.rocker, K.FRONT[0], K.FRONT[1] + 0.02, K.TRACK + 0.046);
  const tM = tip('tipMid', near.bogie, K.MID[0], K.MID[1] + 0.02, K.TRACK + 0.046);
  const tR = tip('tipRear', near.bogie, K.REAR[0], K.REAR[1] + 0.02, K.TRACK + 0.046);
  const tBody = tip('tipBody', bodyG, 0.44, 0.1, BODY_Z + 0.001);
  const tDiff = tip('tipDiff', diffG, 0, 0.016, 0.24);
  const tStep = tip('tipStep', g, 0.05, K.G + 0.235, 0.936);
  const tPin = tip('tipPin', near.rocker, bx, by, 0.58);
  const TAGS: TagDef[] = [
    { st: 0, text: '몸체', target: tBody, k: 0.5, p: [0.86, 1.22, 0.35] },
    { st: 0, text: '흔들 팔', target: tRock, k: 0.5, p: [0.32, 0.5, 0.6] },
    { st: 0, text: '바퀴 틀', target: tBog, k: 0.5, p: [-0.72, 0.98, 0.7] },
    { st: 0, text: '앞바퀴', target: tF, k: 0.5, p: [1.0, 0.72, 0.95] },
    { st: 0, text: '턱', target: tStep, k: 0.42, p: [-0.02, 0.29, 0.97] },
    { st: 1, text: '흔들 팔', target: tRock, k: 0.42, p: [0.3, 0.5, 0.62] },
    { st: 1, text: '차동 막대', target: tDiff, k: 0.42, p: [-0.16, 1.3, 0.4] },
    { st: 1, text: '몸체', target: tBody, k: 0.42, p: [0.8, 1.12, 0.3] },
    { st: 1, text: '앞바퀴', target: tF, k: 0.42, p: [0.98, 0.72, 0.95] },
    { st: 2, text: '바퀴 틀', target: tBog, k: 0.42, p: [-0.62, 0.92, 0.7] },
    { st: 2, text: '바퀴 틀 축', target: tPin, k: 0.42, p: [-0.3, 1.12, 0.6] },
    { st: 2, text: '중간 바퀴', target: tM, k: 0.42, p: [0.36, 0.42, 0.95] },
    { st: 2, text: '뒤 바퀴', target: tR, k: 0.42, p: [-0.98, 0.62, 0.95] }
  ];
  const wraps = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    (td.text === '턱' ? g : follow).add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let uCur = 0;
  let uTgt = 0;
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const uNow = (): number => (mode === 'auto' ? K.driveOf(tm) : uCur);
  let pose = K.poseAt(0);
  const fp: [number, number, number] = [0, 0, 0];
  const XAX = v3(1, 0, 0);
  const dirV = v3(0, 0, 0);
  const pt = v3(0, 0, 0);
  const cd: [number, number] = [0, -1];

  const apply = (): void => {
    const p = (pose = K.poseAt(uNow()));
    fp[0] = p.x;
    follow.position.x = p.x;
    robotG.position.set(p.x, p.y, 0);
    robotG.rotation.x = p.phi;
    const pitch = (p.aN + p.aF) / 2;
    bodyG.rotation.z = pitch;
    for (const [side, a, b, k] of [
      [near, p.aN, p.bN, 0],
      [far, p.aF, p.bF, 3]
    ] as const) {
      side.rocker.rotation.z = a;
      side.bogie.rotation.z = b - a;
      // 굴러간 길이 ÷ 반지름(다리가 기운 만큼은 뺀다)
      side.wheels.forEach((w, i) => (w.rotation.z = -p.s[k + i]! / K.R - (i === 0 ? a : b)));
    }
    // 차동 막대: 턱 쪽 뿔이 뒤로 간 만큼 반대쪽 뿔은 앞으로 간다
    const del = p.aN - pitch;
    const push = K.HORN * Math.sin(del);
    const yaw = -Math.asin(push / K.BAR_B);
    diffG.rotation.y = yaw;
    links.forEach((m, i) => {
      const s = i === 0 ? 1 : -1;
      m.position.set(-s * push, K.HORN * Math.cos(del), s * ARM_Z);
      dirV.set(K.LINK - s * push, K.HORN, s * K.BAR_B * Math.cos(yaw)).sub(m.position).normalize();
      m.quaternion.setFromUnitVectors(XAX, dirV);
    });
    g.updateMatrixWorld(true);
    const r = K.rollR(p.phi);
    [...near.wheels, ...far.wheels].forEach((w, i) => {
      w.getWorldPosition(pt);
      K.axleY(pt.x, r, i < 3, cd);
      const m = touches[i]!;
      // 보는 쪽 옆면에, 땅에 반쯤 묻히지 않게 살짝 안쪽으로
      m.position.set(pt.x + cd[0] * (r - 0.012), pt.y + cd[1] * (r - 0.012), pt.z + 0.112);
      m.rotation.z = Math.atan2(cd[0], -cd[1]);
    });
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (uCur === uTgt) return;
    uCur = uTgt;
    apply();
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const deg = (r: number): string => `${Math.abs(r / K.RAD) < 0.5 ? 0 : Math.round(r / K.RAD)}°`;
  const PRINCIPLE = [
    '바퀴 여섯이 턱을 넘어도 모두 땅에 붙어요.',
    '한쪽 흔들 팔만 젖혀지면 차동 막대가 돌아, 몸체는 그 절반만 기울어요.',
    '바퀴 틀이 젖혀져 중간·뒤 바퀴를 땅에 붙여요.'
  ];
  const notes = (): MovementNote[] => {
    settle();
    return [
      { label: '접촉 바퀴', value: '6개' },
      { label: '흔들 팔 각', value: deg(pose.aN) },
      { label: '바퀴 틀 각', value: deg(pose.bN) },
      { label: '몸체 기울기', value: deg((pose.aN + pose.aF) / 2) },
      { label: '원리', value: PRINCIPLE[stage]! },
      { label: '메모', value: '초록 띠 = 바퀴가 땅에 닿은 곳. 바퀴마다 속에 든 모터가 바퀴를 돌려요.' },
      { label: '메모', value: '턱은 앞쪽에 보이는 바퀴 길에만 놓았어요. 각은 앞쪽에 보이는 흔들 팔과 바퀴 틀의 각이고, −는 앞쪽이 내려간 거예요.' },
      { label: '메모', value: '턱을 넘은 뒤에는 뒤로 굴러 처음 자리로 돌아와요. 실물보다 작고 빠르게 그렸고, 바퀴 방향을 바꾸는 장치는 뺐어요.' }
    ];
  };

  const VIEW0 = { pos: [1.28, 1.46, 2.78] as [number, number, number], target: [0.07, 0.58, 0.1] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '바퀴 여섯이 턱을 넘어도 모두 땅에 붙어요.', view: VIEW0 },
      { id: 'arm', label: '흔들 팔', hint: '앞바퀴가 오르면 흔들 팔이 젖혀져요.', view: { pos: [1.25, 1.75, 2.35], target: [0.28, 0.66, 0.3] } },
      { id: 'bogie', label: '바퀴 틀', hint: '바퀴 틀이 젖혀져 중간·뒤 바퀴를 땅에 붙여요.', view: { pos: [0.25, 1.2, 2.6], target: [-0.34, 0.55, 0.5] } }
    ],
    setStage,
    controls: [{ id: 'drive', label: '주행', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '시작', values: { drive: 0 } },
      { label: '앞바퀴 오름', values: { drive: 20 } },
      { label: '중간 바퀴 오름', values: { drive: 50 } },
      { label: '넘은 뒤', values: { drive: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'drive') return;
      if (mode === 'auto') uCur = K.driveOf(tm);
      uTgt = K.clamp(v, 0, 100) / 100;
      mode = 'manual';
      if (stopped()) uCur = uTgt;
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    // 카메라가 로봇을 따라간다 — 단계 view 는 로봇이 가운데 있을 때의 구도
    followPoint: () => {
      settle();
      return fp;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        const goal = mode === 'return' ? K.driveOf(tm) : uTgt;
        const step = Math.abs(dt * speed) * 0.45;
        const d = goal - uCur;
        uCur = Math.abs(d) <= step ? goal : uCur + Math.sign(d) * step;
        if (mode === 'return' && uCur === goal) mode = 'auto';
      }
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
