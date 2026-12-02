// 069 굴착기의 팔 — 기름 실린더의 길이가 큰 팔·작은 팔을 돌리고, 바가지는 레버와 링크(네 마디 연결)를 거쳐 돈다. 2단계는 실린더 하나의 기름 길.
// 설계표 docs/modern100-sheets/069.md · 식은 kit/k069.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 16초). 조작은 1단계의 팔꿈치·바가지 실린더 길이.
// 좌표: x 오른쪽(굴착기의 앞), y 위, z 보는 쪽. 큰 팔은 A 에서 α, 작은 팔은 B 에서 ψ, 바가지는 C 에서 β 로 도는 그룹(세계각). 레버·링크·실린더는 양 끝 핀을 직접 맞춘다(scale 하지 않는다).
// 크기: 어떤 제품의 치수가 아닌 설명 모형. 0·1단계는 작게 줄인 굴착기, 2단계는 실린더 하나를 크게 그린 별도의 그림.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k069';

const DEG = K.DEG;
const PI = Math.PI;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function poly(pts: V2[], holes: ReadonlyArray<readonly [number, number, number]> = []): THREE.Shape {
  const s = shapeFrom(pts);
  for (const [x, y, r] of holes) s.holes.push(circlePath(x, y, r));
  return s;
}
function discShape(r: number, hole = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, 2 * PI, false);
  if (hole > 0) s.holes.push(circlePath(0, 0, hole));
  return s;
}
/** 앞뒤 두 판(z 가 +a~+b 와 −b~−a) */
function twin(shape: () => THREE.Shape, a: number, b: number, segs = 24): THREE.BufferGeometry[] {
  return [slab(shape(), a, b, segs), slab(shape(), -b, -a, segs)];
}
/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}
/** 원 여럿을 감싸는 볼록 껍질(반지름 0 은 점) */
function hullShape(circles: readonly (readonly [number, number, number])[], n = 28): THREE.Shape {
  const pts: V2[] = [];
  for (const [cx, cy, r] of circles) {
    if (r <= 0) pts.push([cx, cy]);
    else
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: V2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return shapeFrom([...lower, ...upper]);
}
/** 열린 꺾은선을 진행 방향의 오른쪽으로 t 만큼 안쪽으로 민 점들(꼭짓점은 마이터) */
function insetRight(pts: V2[], t: number): V2[] {
  const nrm: V2[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const dx = pts[i + 1]![0] - pts[i]![0];
    const dy = pts[i + 1]![1] - pts[i]![1];
    const l = Math.hypot(dx, dy);
    nrm.push([dy / l, -dx / l]);
  }
  return pts.map((p, i) => {
    const a = nrm[Math.max(0, i - 1)]!;
    const b = nrm[Math.min(nrm.length - 1, i)]!;
    let mx = a[0] + b[0];
    let my = a[1] + b[1];
    const ml = Math.hypot(mx, my);
    mx /= ml;
    my /= ml;
    const k = t / Math.max(0.3, mx * b[0] + my * b[1]);
    return [p[0] + mx * k, p[1] + my * k] as V2;
  });
}

// ───────────── 화살표 ─────────────
function finishArrow(grp: THREE.Group): void {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
}
/** 손의 힘 화살표(+x 를 향함. 왼쪽은 rotation.z = π). 길이 0.25: 막대 0.175 + 원뿔 0.075 */
function makeHandArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'handForce');
  const m = glow(0x7a4fd0, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  grp.add(named(mesh(cylGeo('x', 0.014, 0, 0.175, 0, 0, 12), m), 'handForceRod'));
  grp.add(named(mesh(cylGeo('x', 0.04, 0.175, 0.25, 0, 0, 16, 0.0005), m), 'handForceHead'));
  finishArrow(grp);
  return grp;
}

export default function buildD069(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.6));

  // ───────────── 재질 ─────────────
  const matYellow = paint(0xf2b619);
  const matBodyDark = paint(0x35434c);
  const matBodyBase = paint(0x536976);
  const matHouse = paint(0x708994);
  const matSky = paint(0x8fd3ef, { roughness: 0.2, metalness: 0 });
  const matBracket = paint(0x4f6678);
  const matSteel = steel();
  const matOrange = paint(0xf08c1e);
  const matLever = paint(0xd65342);
  const matLink = paint(0x18978b);
  const dull = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
  const matGroundM = dull(0x7e6b52);
  const matGroundD = dull(0x8f7657);
  const matSoilBox = paint(0x398a83);
  const matSoil = dull(0x80583a);
  matSoil.side = THREE.DoubleSide;
  const matCut = new THREE.MeshStandardMaterial({ color: CUT, roughness: 0.8, metalness: 0 });

  // ═════════════ 0·1단계: 굴착기 ═════════════
  const armG = named(new THREE.Group(), 'armWorld');
  g.add(armG);
  const world0 = named(new THREE.Group(), 'stage0World'); // 0단계에서만 보이는 땅·통·흙
  armG.add(world0);
  const arm = (o: THREE.Object3D): void => {
    armG.add(o);
  };

  // 땅과 몸통
  arm(named(mesh(boxGeo(-2.15, -0.62, 0.18, 0.75, -0.75, 0.75), matGroundM), 'machineGround'));
  {
    const pts: V2[] = [
      [-0.62, 0.18],
      [2.15, 0.18],
      [2.15, K.GROUND_Y],
      [K.XQ + K.RQ * Math.sin(K.A0), K.GROUND_Y]
    ];
    const NA = 48;
    for (let k = 1; k < NA; k++) {
      const a = K.A0 * (1 - (2 * k) / NA);
      pts.push([K.XQ + K.RQ * Math.sin(a), K.YQ - K.RQ * Math.cos(a)]);
    }
    pts.push([K.XQ - K.RQ * Math.sin(K.A0), K.GROUND_Y], [-0.62, K.GROUND_Y]);
    world0.add(named(mesh(slab(shapeFrom(pts), -0.32, 0.32), matGroundD), 'digGround'));
  }
  for (const [z0, z1] of [
    [0.45, 0.75],
    [-0.75, -0.45]
  ] as const) arm(named(mesh(slab(stadiumShape(-1.925, 0.875, -0.975, 0.875, 0.125), z0, z1, 24), matBodyDark), 'bodyTracks'));
  arm(
    named(
      mesh(merge([boxGeo(-1.85, -1.05, 0.83, 0.95, -0.45, 0.45), cylGeo('y', 0.34, 0.95, 1.0, -1.6, 0, 40), boxGeo(-2.1, -1.24, 1.0, 1.1, -0.62, 0.62)]), matBodyBase),
      'bodyBase'
    )
  );
  arm(named(mesh(merge([boxGeo(-2.1, -1.68, 1.1, 1.72, -0.62, 0.62), boxGeo(-1.66, -1.28, 1.1, 1.95, -0.62, -0.36)]), matHouse), 'bodyHouse'));
  arm(named(mesh(merge([boxGeo(-1.6, -1.34, 1.5, 1.85, -0.362, -0.356), boxGeo(-1.292, -1.286, 1.5, 1.85, -0.58, -0.4)]), matSky), 'cabWindow'));
  // 붐 받침(A·D1 구멍)
  arm(
    named(
      mesh(
        merge(
          twin(
            () =>
              poly(
                [
                  [-1.6, 1.1],
                  [-1.5, 1.36],
                  [-1.3, 1.36],
                  [-1.06, 1.1],
                  [-1.06, 0.98],
                  [-1.24, 0.98],
                  [-1.24, 1.1]
                ],
                [
                  [K.AX, K.AY, 0.038],
                  [K.D1X, K.D1Y, 0.038]
                ]
              ),
            0.16,
            0.185
          )
        ),
        matBracket
      ),
      'boomBracket'
    )
  );
  arm(named(mesh(cylGeo('z', 0.035, -0.18, 0.18, K.AX, K.AY, 28), matSteel), 'pinA'));
  arm(named(mesh(cylGeo('z', 0.035, -0.32, 0.32, K.D1X, K.D1Y, 28), matSteel), 'pinD1'));
  // 흙 받는 통
  {
    const t = 0.04;
    world0.add(
      named(
        mesh(
          merge([
            boxGeo(0.86, 1.66, 0.75, 0.79, -0.32, 0.32),
            boxGeo(0.86, 0.86 + t, 0.79, 1.02, -0.32, 0.32),
            boxGeo(1.66 - t, 1.66, 0.79, 1.02, -0.32, 0.32),
            boxGeo(0.86 + t, 1.66 - t, 0.79, 1.02, -0.32, -0.32 + t),
            boxGeo(0.86 + t, 1.66 - t, 0.79, 1.02, 0.32 - t, 0.32)
          ]),
          matSoilBox
        ),
        'soilBox'
      )
    );
  }

  // 큰 팔(A 에서 α)
  const boomG = named(new THREE.Group(), 'boomArm');
  boomG.position.set(K.AX, K.AY, 0);
  arm(boomG);
  {
    const BOOM: V2[] = [
      [-0.12, -0.08],
      [0, -0.13],
      [0.5, 0],
      [0.9, 0.12],
      [1.3, 0.05],
      [1.5, 0],
      [1.85, -0.11],
      [1.96, 0],
      [1.85, 0.11],
      [1.35, 0.21],
      [0.9, 0.36],
      [0.55, 0.31],
      [0, 0.13],
      [-0.1, 0.08]
    ];
    const FILL: V2[] = [
      [-0.12, -0.08],
      [0, -0.13],
      [0.5, 0],
      [0.9, 0.12],
      [1.3, 0.05],
      [1.5, 0],
      [1.5, 0.18],
      [1.35, 0.21],
      [0.9, 0.36],
      [0.55, 0.31],
      [0, 0.13],
      [-0.1, 0.08]
    ];
    boomG.add(
      named(
        mesh(
          merge([
            ...twin(
              () =>
                poly(BOOM, [
                  [0, 0, 0.038],
                  [K.L1, 0, 0.038],
                  [K.E1L[0], K.E1L[1], 0.038]
                ]),
              0.1,
              0.15
            ),
            slab(
              poly(FILL, [
                [0, 0, 0.038],
                [K.E1L[0], K.E1L[1], 0.038]
              ]),
              -0.1,
              0.1
            ),
            ...twin(
              () =>
                poly(
                  [
                    [0.58, 0.29],
                    [0.64, 0.58],
                    [0.76, 0.58],
                    [0.84, 0.33]
                  ],
                  [[K.FL[0], K.FL[1], 0.028]]
                ),
              0.045,
              0.08
            )
          ]),
          matYellow
        ),
        'boomPlates'
      )
    );
    boomG.add(named(mesh(cylGeo('z', 0.035, -0.32, 0.32, K.E1L[0], K.E1L[1], 28), matSteel), 'pinE1'));
    boomG.add(named(mesh(cylGeo('z', 0.025, -0.0825, 0.0825, K.FL[0], K.FL[1], 24), matSteel), 'pinF'));
  }

  // 작은 팔(B 에서 ψ)
  const stickG = named(new THREE.Group(), 'stickArm');
  arm(stickG);
  {
    const CORE: V2[] = [
      [-0.1, -0.06],
      [-0.05, -0.1],
      [0.4, -0.09],
      [1.03, -0.055],
      [1.03, 0.055],
      [0.5, 0.1],
      [0.16, 0.14],
      [-0.05, 0.1],
      [-0.1, 0.06]
    ];
    stickG.add(
      named(
        mesh(
          merge([
            slab(
              poly(CORE, [
                [0, 0, 0.038],
                [K.L2, 0, 0.038],
                [K.ML[0], K.ML[1], 0.026]
              ]),
              -0.09,
              0.09
            ),
            ...twin(
              () =>
                poly(
                  [
                    [-0.37, 0.07],
                    [0, 0.04],
                    [0.02, 0.18],
                    [-0.25, 0.19],
                    [-0.37, 0.17]
                  ],
                  [[K.GL[0], K.GL[1], 0.023]]
                ),
              0.045,
              0.08
            ),
            ...twin(
              () =>
                poly(
                  [
                    [0.03, 0.1],
                    [0.03, 0.31],
                    [0.17, 0.31],
                    [0.17, 0.1]
                  ],
                  [[K.HL[0], K.HL[1], 0.023]]
                ),
              0.045,
              0.08
            )
          ]),
          matYellow
        ),
        'stickCore'
      )
    );
    stickG.add(named(mesh(cylGeo('z', 0.035, -0.1525, 0.1525, 0, 0, 28), matSteel), 'pinB'));
    stickG.add(named(mesh(cylGeo('z', 0.019, -0.18, 0.18, K.ML[0], K.ML[1], 20), matSteel), 'pinM'));
    stickG.add(named(mesh(cylGeo('z', 0.02, -0.0825, 0.0825, K.GL[0], K.GL[1], 20), matSteel), 'pinG'));
    stickG.add(named(mesh(cylGeo('z', 0.02, -0.0825, 0.0825, K.HL[0], K.HL[1], 20), matSteel), 'pinH'));
  }

  // 바가지(C 에서 β)
  const bucketG = named(new THREE.Group(), 'bucket');
  arm(bucketG);
  const OUTER: V2[] = [
    [0.1, 0.12],
    [0.1, 0.3],
    [0.28, 0.33],
    [0.42, 0.29],
    [0.5, 0.19],
    [0.56, 0]
  ];
  const bucketBand = (): THREE.Shape => {
    const inner = insetRight(OUTER, 0.022);
    return shapeFrom([...OUTER, ...inner.slice().reverse()]);
  };
  // 오른쪽 N: 로컬 (C 에서 n, 85°)
  const NLX = K.NLEN * Math.cos(K.NANG);
  const NLY = K.NLEN * Math.sin(K.NANG);
  {
    bucketG.add(named(mesh(slab(bucketBand(), -0.3, 0.3), matOrange), 'bucketShell'));
    bucketG.add(
      named(
        mesh(
          slab(
            shapeFrom([
              [0.1, 0.1],
              [0.1, 0.3],
              [0.28, 0.33],
              [0.42, 0.29],
              [0.5, 0.19],
              [0.56, 0]
            ]),
            -0.3,
            -0.27
          ),
          matOrange
        ),
        'bucketBackPlate'
      )
    );
    const cutFace = named(mesh(slab(bucketBand(), 0.3, 0.301), matCut), 'bucketCutFace');
    cutFace.castShadow = false;
    bucketG.add(cutFace);
    const teeth: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const z = -0.25 + 0.1 * k;
      // 날 끝 T(.56, 0) 앞으로 튀어나오지 않게: 땅쪽 방향(.9925, .1219)으로 T 보다 더 나가는 점이 없고, 모두 날 끝 뒤(이미 긁힌 쪽)에 있다
      teeth.push(boxGeo(0.535, 0.558, 0, 0.012, z - 0.025, z + 0.025));
    }
    bucketG.add(named(mesh(merge(teeth), matSteel), 'bucketTeeth'));
    bucketG.add(
      named(
        mesh(
          merge(
            twin(
              () =>
                (() => {
                  const s = hullShape([
                    [0, 0, 0.075],
                    [NLX, NLY, 0.05],
                    [0.07, 0.26, 0],
                    [0.1, 0.3, 0],
                    [0.11, 0.3, 0],
                    [0.11, 0.25, 0]
                  ]);
                  s.holes.push(circlePath(0, 0, 0.038), circlePath(NLX, NLY, 0.023));
                  return s;
                })(),
              0.18,
              0.22
            )
          ),
          matOrange
        ),
        'bucketEars'
      )
    );
    bucketG.add(named(mesh(cylGeo('z', 0.035, -0.2225, 0.2225, 0, 0, 28), matSteel), 'pinC'));
    bucketG.add(named(mesh(cylGeo('z', 0.02, -0.2225, 0.2225, NLX, NLY, 20), matSteel), 'pinN'));
  }
  // 바가지 속 흙(중심 (.28,.29) 에서 √f 배)
  const SC: V2 = [0.28, 0.29];
  const bucketSoil = named(
    mesh(
      slab(
        shapeFrom(
          (
            [
              [0.53, 0.03],
              [0.12, 0.11],
              [0.1, 0.25],
              [0.28, 0.29],
              [0.4, 0.255],
              [0.465, 0.17]
            ] as V2[]
          ).map(([x, y]) => [x - SC[0], y - SC[1]] as V2)
        ),
        -0.27,
        0.27
      ),
      matSoil
    ),
    'bucketSoil'
  );
  bucketSoil.position.set(SC[0], SC[1], 0);
  bucketG.add(bucketSoil);

  // 레버(M–K)와 링크(K–N)
  const leverG = named(new THREE.Group(), 'bucketLever');
  arm(leverG);
  {
    const sh = (): THREE.Shape => {
      const s = stadiumShape(0, 0, K.ELEV, 0, 0.03);
      s.holes.push(circlePath(0, 0, 0.022), circlePath(K.ELEV, 0, 0.022));
      return s;
    };
    leverG.add(named(mesh(merge(twin(sh, 0.1, 0.13)), matLever), 'leverPlates'));
    leverG.add(named(mesh(cylGeo('z', 0.019, -0.18, 0.18, K.ELEV, 0, 20), matSteel), 'pinK'));
  }
  const linkG = named(new THREE.Group(), 'bucketLink');
  arm(linkG);
  {
    const sh = (): THREE.Shape => {
      const s = stadiumShape(0, 0, K.GLNK, 0, 0.03);
      s.holes.push(circlePath(0, 0, 0.022), circlePath(K.GLNK, 0, 0.022));
      return s;
    };
    linkG.add(named(mesh(merge(twin(sh, 0.14, 0.17)), matLink), 'linkPlates'));
  }

  // 실린더 넷(큰 팔은 한 쌍). 통은 고정 길이, 막대는 움직이는 핀에서 반대쪽으로 고정 길이
  interface Cyl {
    root: THREE.Group;
    rod: THREE.Group;
    mat: THREE.MeshPhysicalMaterial;
    barrel: THREE.Mesh;
  }
  const makeCyl = (name: string, zc: number, rB: number, rRing: number, zw: number, barrelLen: number, rodLen: number, holeA: number, holeB: number): Cyl => {
    const root = named(new THREE.Group(), name);
    root.position.z = zc;
    const mat = paint(0x35749d);
    const barrel = named(mesh(cylGeo('x', rB, rRing * 0.9, barrelLen, 0, 0, 28), mat), `${name}Barrel`);
    root.add(barrel);
    root.add(named(mesh(slab(discShape(rRing, holeA), -zw, zw, 28), matSteel), `${name}BaseRing`));
    const rod = named(new THREE.Group(), `${name}Rod`);
    rod.add(named(mesh(cylGeo('x', rB * 0.48, -rodLen, -rRing * 0.9, 0, 0, 20), matSteel), `${name}RodBar`));
    rod.add(named(mesh(slab(discShape(rRing, holeB), -zw, zw, 28), matSteel), `${name}EndRing`));
    root.add(rod);
    arm(root);
    return { root, rod, mat, barrel };
  };
  const bigL = makeCyl('boomCylinderL', 0.25, 0.055, 0.06, 0.05, K.BARREL[0]!, K.ROD[0]!, 0.038, 0.038);
  const bigR = makeCyl('boomCylinderR', -0.25, 0.055, 0.06, 0.05, K.BARREL[0]!, K.ROD[0]!, 0.038, 0.038);
  bigR.mat.dispose();
  bigR.mat = bigL.mat;
  bigR.barrel.material = bigL.mat;
  const elbowCyl = makeCyl('stickCylinder', 0, 0.05, 0.045, 0.04, K.BARREL[1]!, K.ROD[1]!, 0.028, 0.023);
  const bucketCyl = makeCyl('bucketCylinder', 0, 0.045, 0.045, 0.04, K.BARREL[2]!, K.ROD[2]!, 0.023, 0.022);

  // 땅의 흙 층(120칸, 왼쪽부터)
  const dugSoil = named(new THREE.Mesh(new THREE.BufferGeometry(), matSoil), 'dugSoil');
  {
    const pos: number[] = [];
    const nor: number[] = [];
    const ZH = 0.27;
    const rin = (a: number): number => Math.max(K.SOIL_IN, (K.YQ - K.GROUND_Y) / Math.cos(a));
    const P = (r: number, a: number): [number, number] => [K.XQ + r * Math.sin(a), K.YQ - r * Math.cos(a)];
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[]): void => {
      for (const p of [a, b, c, a, c, d]) {
        pos.push(p[0]!, p[1]!, p[2]!);
        nor.push(n[0]!, n[1]!, n[2]!);
      }
    };
    for (let j = 0; j < K.NC; j++) {
      const aL = -K.A0 + j * K.DA;
      const aR = aL + K.DA;
      const iL = P(rin(aL), aL);
      const iR = P(rin(aR), aR);
      const oL = P(K.RQ, aL);
      const oR = P(K.RQ, aR);
      const am = (aL + aR) / 2;
      quad([iL[0], iL[1], -ZH], [iL[0], iL[1], ZH], [iR[0], iR[1], ZH], [iR[0], iR[1], -ZH], [-Math.sin(am), Math.cos(am), 0]);
      quad([oL[0], oL[1], ZH], [oR[0], oR[1], ZH], [iR[0], iR[1], ZH], [iL[0], iL[1], ZH], [0, 0, 1]);
      quad([oL[0], oL[1], -ZH], [iL[0], iL[1], -ZH], [iR[0], iR[1], -ZH], [oR[0], oR[1], -ZH], [0, 0, -1]);
      quad([oR[0], oR[1], -ZH], [iR[0], iR[1], -ZH], [iR[0], iR[1], ZH], [oR[0], oR[1], ZH], [Math.cos(aR), Math.sin(aR), 0]);
    }
    dugSoil.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    dugSoil.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    dugSoil.geometry.computeBoundingSphere();
    dugSoil.castShadow = false;
    dugSoil.receiveShadow = true;
    dugSoil.frustumCulled = false;
    world0.add(dugSoil);
  }
  const SOIL_VERTS = 24; // 한 칸 = 사각형 넷 = 삼각형 8 개
  // 통 흙과 쏟는 24알
  const boxSoil = named(mesh(boxGeo(0.9, 1.62, 0, 1, -0.28, 0.28), matSoil), 'boxSoil');
  boxSoil.position.y = 0.79;
  world0.add(boxSoil);
  // 알: 반지름 그대로의 구. 감춘 알은 크기 0 으로 두고, 검사의 상자가 원점 둘레로 퍼지지 않게 메시를 위로 1 옮겨 둔다(행렬에서 뺀다)
  const GRAIN_LIFT = 1;
  const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(K.GRAIN_R, 14, 10), matSoil, K.NG);
  grains.name = 'soilGrains';
  grains.frustumCulled = false;
  grains.position.y = GRAIN_LIFT;
  world0.add(grains);
  const mG = new THREE.Matrix4();
  const mZero = new THREE.Matrix4().makeScale(0, 0, 0);

  // ═════════════ 2단계: 기름의 길 ═════════════
  const oilG = named(new THREE.Group(), 'oilWorld');
  g.add(oilG);
  const matWall = paint(0x566f7e, { roughness: 0.8, metalness: 0 });
  const matPipe = paint(0xb7c6d1, { roughness: 0.6, metalness: 0.05 });
  const matValve = paint(0x7f93a1, { roughness: 0.6, metalness: 0.05 });
  const matTank = paint(0x8a9ca8, { roughness: 0.6, metalness: 0.05 });
  const matBarrel2 = paint(0x35749d);
  const matPistonRed = paint(0xd04030, { roughness: 0.5, metalness: 0.1 });
  const matRodYellow = paint(0xf2c230, { roughness: 0.4, metalness: 0.2 });
  const matSpool = paint(0x4d91c8);
  const matPump = paint(0x27446b);
  const COL_RED = new THREE.Color(0xe26637);
  const COL_YEL = new THREE.Color(0xe6bc50);
  const COL_ORG = new THREE.Color(0xe99a3a);
  const oilMat = (c: THREE.Color): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c.clone(), roughness: 0.55, metalness: 0 });
  const mIn = oilMat(COL_ORG);
  const mA = oilMat(COL_ORG);
  const mB = oilMat(COL_ORG);
  const mEA = oilMat(COL_YEL);
  const mEB = oilMat(COL_YEL);
  const mTank = oilMat(COL_YEL);
  const mBoreL = oilMat(COL_YEL);
  const mBoreR = oilMat(COL_YEL);
  const mBoreM = oilMat(COL_ORG);
  const cutBits: THREE.BufferGeometry[] = [];
  const peach = (x0: number, x1: number, y0: number, y1: number): void => {
    cutBits.push(boxGeo(x0, x1, y0, y1, 0, 0.002));
  };

  // 뒤쪽 벽판과 받침
  oilG.add(named(mesh(boxGeo(-2.15, 2.15, 0.18, 3.0, -0.46, -0.4), matWall), 'wallPanel'));
  {
    const posts: THREE.BufferGeometry[] = [];
    const post = (x: number, y: number, zb: number): void => {
      posts.push(cylGeo('z', 0.045, -0.4, zb, x, y, 16));
    };
    for (const x of [-1.6, -0.7]) post(x, 2.5, -0.3);
    for (const x of [-1.0, 0, 1.0]) post(x, 1.15, -0.3);
    for (const x of [-0.5, 0.5]) post(x, 0.4, -0.3);
    for (const [x, y] of [
      [-1.84, 1.66],
      [-0.3, 1.66],
      [0.3, 1.9],
      [-0.44, 1.9]
    ] as const)
      post(x, y, -0.3);
    oilG.add(named(mesh(merge(posts), matWall), 'wallPosts'));
  }

  // 실린더(z ≤ 0 인 절반). 단면 shape 의 (sx, sy) = (y − 2.5, z), 압출 축은 x
  const CY = 2.5;
  const sector = (x0: number, x1: number, r0: number, r1: number, th0: number, th1: number): THREE.BufferGeometry => {
    const geo = permuteXYZtoZXY(extrude(annularSector(r0, r1, th0 * DEG + PI, th1 * DEG + PI), x1 - x0, 0, 40));
    geo.translate((x0 + x1) / 2, CY, 0);
    return geo;
  };
  const halfDisc = (x0: number, x1: number, r: number, hole = 0): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, PI, 2 * PI, false);
    if (hole > 0) s.absarc(0, 0, hole, 2 * PI, PI, true);
    s.closePath();
    const geo = permuteXYZtoZXY(extrude(s, x1 - x0, 0, 40));
    geo.translate((x0 + x1) / 2, CY, 0);
    return geo;
  };
  oilG.add(
    named(
      mesh(
        merge([
          sector(-1.9, -1.78, 0.25, 0.31, 30, 180),
          sector(-1.78, -0.5, 0.25, 0.31, 0, 180),
          sector(-0.5, -0.38, 0.25, 0.31, 30, 180),
          halfDisc(-2.06, -1.9, 0.31),
          halfDisc(-0.38, -0.2, 0.31, 0.1255)
        ]),
        matBarrel2
      ),
      'cylinderBarrel'
    )
  );
  peach(-1.78, -0.5, 2.19, 2.25);
  peach(-1.9, -0.38, 2.75, 2.81);
  peach(-2.06, -1.9, 2.19, 2.81);
  peach(-0.38, -0.2, 2.19, CY - 0.1255);
  peach(-0.38, -0.2, CY + 0.1255, 2.81);
  // 피스톤과 막대(그룹 x = x), 그리고 막대 끝 고리
  const rodG = named(new THREE.Group(), 'pistonGroup');
  oilG.add(rodG);
  rodG.add(named(mesh(halfDisc(-1.78, -1.6, 0.248), matPistonRed), 'piston'));
  rodG.add(named(mesh(halfDisc(-1.6, 0.1, 0.125), matRodYellow), 'pistonRod'));
  {
    const eye = new THREE.Shape();
    eye.absarc(0.18, CY, 0.08, 0, 2 * PI, false);
    eye.holes.push(circlePath(0.18, CY, 0.035));
    rodG.add(named(mesh(slab(eye, -0.06, 0), matRodYellow), 'pistonRodEye'));
  }
  // 방의 기름(길이 1 짜리를 scale.x 로)
  const chamberGeo = (inner: number): THREE.BufferGeometry => {
    const d = 0.004;
    const R = 0.248;
    const s = new THREE.Shape();
    const dr = Math.asin(d / R);
    s.absarc(0, 0, R, PI + dr, 2 * PI - dr, false);
    if (inner > 0) {
      const di = Math.asin(d / inner);
      s.absarc(0, 0, inner, 2 * PI - di, PI + di, true);
    }
    s.closePath();
    const geo = permuteXYZtoZXY(extrude(s, 1, 0, 40));
    geo.translate(0.5, CY, 0);
    return geo;
  };
  const chamberL = named(mesh(chamberGeo(0), mA), 'oilChamberL');
  const chamberR = named(mesh(chamberGeo(0.126), mB), 'oilChamberR');
  chamberL.castShadow = false;
  chamberR.castShadow = false;
  oilG.add(chamberL, chamberR);

  // 관(앞을 튼 네모 길). 안쪽 폭 .12, 벽 .03. 모서리는 한 번씩만 채운다
  const HW = 0.06;
  const WT = 0.09;
  interface PipeOpt {
    zBack: [number, number];
    zWall: [number, number];
    zFill: [number, number];
  }
  const FULL: PipeOpt = { zBack: [-0.3, -0.28], zWall: [-0.28, 0], zFill: [-0.28, -0.1] };
  const SHALLOW: PipeOpt = { zBack: [-0.2, -0.18], zWall: [-0.18, 0], zFill: [-0.18, -0.1] };
  const pipeSolid = (pts: V2[], o: PipeOpt, out: THREE.BufferGeometry[]): void => {
    const n = pts.length - 1;
    const dirs: V2[] = [];
    for (let i = 0; i < n; i++) {
      const dx = pts[i + 1]![0] - pts[i]![0];
      const dy = pts[i + 1]![1] - pts[i]![1];
      const l = Math.hypot(dx, dy);
      dirs.push([dx / l, dy / l]);
    }
    for (let i = 0; i < n; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const d = dirs[i]!;
      const nx = -d[1];
      const ny = d[0];
      // 모서리를 한 번씩만 채우려고 길마다 시작·끝(진행 방향 거리 u: p0 → p1)을 다르게 둔다.
      // 들어오는 길: 뒤판·바깥 벽은 .09 더 가고 안쪽 벽은 .06 모자라게 끝낸다. 나가는 길: 뒤판·안쪽 벽은 .09 뒤에서, 바깥 벽은 .06 앞에서 시작한다
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      let uBack0 = 0;
      let uBack1 = L;
      const uSide0 = [0, 0]; // 왼쪽(+n)·오른쪽(−n) 벽
      const uSide1 = [L, L];
      if (i > 0) {
        const dp = dirs[i - 1]!;
        const cr = dp[0] * d[1] - dp[1] * d[0]; // >0 이면 왼쪽으로 꺾임
        uBack0 = WT;
        for (let s = 0; s < 2; s++) {
          const inner = cr > 0 ? s === 0 : s === 1;
          uSide0[s] = inner ? WT : -HW;
        }
      }
      if (i < n - 1) {
        const dn = dirs[i + 1]!;
        const cr = d[0] * dn[1] - d[1] * dn[0];
        uBack1 = L + WT;
        for (let s = 0; s < 2; s++) {
          const inner = cr > 0 ? s === 0 : s === 1;
          uSide1[s] = inner ? L - HW : L + WT;
        }
      }
      const at = (u: number, w: number): V2 => [p0[0] + d[0] * u + nx * w, p0[1] + d[1] * u + ny * w];
      const box = (u0: number, u1: number, w0: number, w1: number, z0: number, z1: number): void => {
        const a = at(u0, w0);
        const b = at(u1, w1);
        out.push(boxGeo(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), z0, z1));
      };
      box(uBack0, uBack1, -WT, WT, o.zBack[0], o.zBack[1]);
      box(uSide0[0]!, uSide1[0]!, HW, WT, o.zWall[0], o.zWall[1]);
      box(uSide0[1]!, uSide1[1]!, -WT, -HW, o.zWall[0], o.zWall[1]);
    }
  };
  const pipeFill = (pts: V2[], o: PipeOpt, out: THREE.BufferGeometry[]): void => {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const L = Math.hypot(dx, dy);
      const d: V2 = [dx / L, dy / L];
      const u0 = i > 0 ? HW : 0;
      const u1 = i < n - 1 ? L + HW : L;
      const a: V2 = [p0[0] + d[0] * u0 - d[1] * HW, p0[1] + d[1] * u0 + d[0] * HW];
      const b: V2 = [p0[0] + d[0] * u1 + d[1] * HW, p0[1] + d[1] * u1 - d[0] * HW];
      out.push(boxGeo(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), o.zFill[0], o.zFill[1]));
    }
  };
  const PA: V2[] = [
    [-1.84, 2.12],
    [-1.84, 1.66],
    [-0.3, 1.66],
    [-0.3, 1.5]
  ];
  const PB: V2[] = [
    [-0.44, 2.12],
    [-0.44, 1.9],
    [0.3, 1.9],
    [0.3, 1.5]
  ];
  const solids: THREE.BufferGeometry[] = [];
  pipeSolid(PA, FULL, solids);
  pipeSolid(PB, FULL, solids);
  pipeSolid(
    [
      [-0.6, 0.72],
      [-0.6, 0.6]
    ],
    FULL,
    solids
  );
  pipeSolid(
    [
      [0.6, 0.72],
      [0.6, 0.6]
    ],
    FULL,
    solids
  );
  pipeSolid(
    [
      [-0.6, 0.6],
      [-0.6, 0.3]
    ],
    SHALLOW,
    solids
  );
  pipeSolid(
    [
      [0.6, 0.6],
      [0.6, 0.3]
    ],
    SHALLOW,
    solids
  );
  pipeSolid(
    [
      [0, 0.6],
      [0, 0.72]
    ],
    FULL,
    solids
  );
  pipeSolid(
    [
      [0, 0.46],
      [0, 0.6]
    ],
    SHALLOW,
    solids
  );
  oilG.add(named(mesh(merge(solids), matPipe), 'oilPipes'));
  const addFill = (name: string, mat: THREE.Material, parts: Array<[V2[], PipeOpt]>): void => {
    const bits: THREE.BufferGeometry[] = [];
    for (const [p, o] of parts) pipeFill(p, o, bits);
    const m = named(mesh(merge(bits), mat), name);
    m.castShadow = false;
    oilG.add(m);
  };
  addFill('oilPipeA', mA, [
    [
      [
        [-0.3, 1.27],
        [-0.3, 1.66],
        [-1.84, 1.66],
        [-1.84, 2.25]
      ],
      FULL
    ]
  ]);
  addFill('oilPipeB', mB, [
    [
      [
        [0.3, 1.27],
        [0.3, 1.9],
        [-0.44, 1.9],
        [-0.44, 2.25]
      ],
      FULL
    ]
  ]);
  addFill('oilPipeIn', mIn, [
    [
      [
        [0, 1.03],
        [0, 0.6]
      ],
      FULL
    ],
    [
      [
        [0, 0.6],
        [0, 0.46]
      ],
      SHALLOW
    ]
  ]);
  addFill('oilPipeEA', mEA, [
    [
      [
        [-0.6, 1.03],
        [-0.6, 0.6]
      ],
      FULL
    ],
    [
      [
        [-0.6, 0.6],
        [-0.6, 0.3]
      ],
      SHALLOW
    ]
  ]);
  addFill('oilPipeEB', mEB, [
    [
      [
        [0.6, 1.03],
        [0.6, 0.6]
      ],
      FULL
    ],
    [
      [
        [0.6, 0.6],
        [0.6, 0.3]
      ],
      SHALLOW
    ]
  ]);
  // 실린더 이음판(길 양옆, 두께 .03)과 뒤판
  {
    const jun = (xc: number): THREE.BufferGeometry[] => {
      const pts: V2[] = [
        [2.12, -0.28],
        [2.12, 0],
        [2.19, 0]
      ];
      const th1 = Math.asin(0.28 / 0.31);
      for (let k = 1; k <= 14; k++) {
        const th = (th1 * k) / 14;
        pts.push([CY - 0.31 * Math.cos(th), -0.31 * Math.sin(th)]);
      }
      const out: THREE.BufferGeometry[] = [];
      for (const [x0, x1] of [
        [xc - 0.09, xc - 0.06],
        [xc + 0.06, xc + 0.09]
      ] as const) {
        const geo = permuteXYZtoZXY(extrude(shapeFrom(pts), x1 - x0, 0, 8));
        geo.translate((x0 + x1) / 2, 0, 0);
        out.push(geo);
      }
      out.push(boxGeo(xc - 0.09, xc + 0.09, 2.12, 2.367, -0.3, -0.28));
      return out;
    };
    oilG.add(named(mesh(merge([...jun(-1.84), ...jun(-0.44)]), matPipe), 'cylinderJunctions'));
  }

  // 조절 밸브(세 자리). 몸통은 겹치지 않는 네모들로 나누어 실제 빈 길을 남긴다
  const VY = 1.15;
  {
    const body: Array<[number, number, number, number]> = [];
    const addBox = (x0: number, x1: number, y0: number, y1: number): void => {
      body.push([x0, x1, y0, y1]);
      peach(x0, x1, y0, y1);
    };
    for (const [x0, x1] of [
      [-1.4, -0.66],
      [-0.54, -0.06],
      [0.06, 0.54],
      [0.66, 1.4]
    ] as const)
      addBox(x0, x1, 0.72, 1.03);
    for (const [x0, x1] of [
      [-1.4, -0.36],
      [-0.24, 0.24],
      [0.36, 1.4]
    ] as const)
      addBox(x0, x1, 1.27, 1.5);
    addBox(-1.4, -1.36, 1.03, 1.27);
    const bits: THREE.BufferGeometry[] = body.map(([x0, x1, y0, y1]) => boxGeo(x0, x1, y0, y1, -0.28, 0));
    // 오른쪽 벽: 막대가 지나는 구멍 y ±.034, z −.194 ~ −.126
    bits.push(boxGeo(1.36, 1.4, 1.03, VY - 0.034, -0.28, 0), boxGeo(1.36, 1.4, VY + 0.034, 1.27, -0.28, 0));
    bits.push(boxGeo(1.36, 1.4, VY - 0.034, VY + 0.034, -0.28, -0.194), boxGeo(1.36, 1.4, VY - 0.034, VY + 0.034, -0.126, 0));
    peach(1.36, 1.4, 1.03, VY - 0.034);
    peach(1.36, 1.4, VY + 0.034, 1.27);
    peach(1.36, 1.4, VY - 0.034, VY + 0.034);
    bits.push(boxGeo(-1.4, 1.4, 0.72, 1.5, -0.3, -0.28));
    oilG.add(named(mesh(merge(bits), matValve), 'valveBody'));
  }
  // 막힌 구멍 쪽에 비친 속의 기름: 뒤쪽 얇은 층
  {
    const m = (name: string, mat: THREE.Material, g: THREE.BufferGeometry): void => {
      const x = named(mesh(g, mat), name);
      x.castShadow = false;
      oilG.add(x);
    };
    // 구멍(위 둘, 아래 셋)의 기름
    m('portA', mA, boxGeo(-0.36, -0.24, 1.27, 1.5, -0.28, -0.1));
    m('portB', mB, boxGeo(0.24, 0.36, 1.27, 1.5, -0.28, -0.1));
    m('portIn', mIn, boxGeo(-0.06, 0.06, 0.72, 1.03, -0.28, -0.1));
    m('portEA', mEA, boxGeo(-0.66, -0.54, 0.72, 1.03, -0.28, -0.1));
    m('portEB', mEB, boxGeo(0.54, 0.66, 0.72, 1.03, -0.28, -0.1));
  }
  // 속 통(막대가 지나는 안)의 기름: 단위 폭 1 짜리를 x 로 옮기고 scale.x 로 폭을 준다
  const boreFill = (name: string, mat: THREE.Material): THREE.Mesh => {
    const m = named(mesh(boxGeo(0, 1, VY - 0.12, VY + 0.12, -0.28, -0.24), mat), name);
    m.castShadow = false;
    oilG.add(m);
    return m;
  };
  const boreL = boreFill('boreOilL', mBoreL);
  const boreM = boreFill('boreOilM', mBoreM);
  const boreR = boreFill('boreOilR', mBoreR);
  // 밸브 막대(그룹 x = σ). 모든 y 는 세계 값
  const spoolG = named(new THREE.Group(), 'controlSpool');
  oilG.add(spoolG);
  spoolG.add(
    named(
      mesh(
        merge([
          boxGeo(-0.93, 0.93, VY - 0.045, VY + 0.045, -0.22, -0.1),
          boxGeo(-0.39, -0.21, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(0.21, 0.39, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(-0.93, -0.82, VY - 0.12, VY + 0.12, -0.24, -0.002),
          boxGeo(0.82, 0.93, VY - 0.12, VY + 0.12, -0.24, -0.002)
        ]),
        matSpool
      ),
      'spoolBody'
    )
  );
  spoolG.add(named(mesh(boxGeo(0.93, 1.55, VY - 0.03, VY + 0.03, -0.19, -0.13), matSteel), 'spoolRod'));
  spoolG.add(named(mesh(cylGeo('x', 0.07, 1.55, 1.65, VY, -0.16, 24), matRodYellow), 'spoolHandle'));
  const springL = coilSpring('centerSpringL', 6, 0.055, 0.01, 0x2fae5a);
  springL.group.position.set(-1.36, VY, -0.16);
  const springR = coilSpring('centerSpringR', 6, 0.055, 0.01, 0x2fae5a);
  springR.group.position.set(1.36, VY, -0.16);
  springR.group.rotation.y = PI;
  oilG.add(springL.group, springR.group);

  // 기름통
  const tankOil = named(mesh(boxGeo(-0.8, 0.8, 0, 1, -0.28, -0.2), mTank), 'tankOil');
  {
    const t: THREE.BufferGeometry[] = [
      boxGeo(-0.84, 0.84, 0.18, 0.22, -0.3, 0),
      boxGeo(-0.84, -0.8, 0.22, 0.6, -0.3, 0),
      boxGeo(0.8, 0.84, 0.22, 0.6, -0.3, 0),
      boxGeo(-0.8, 0.8, 0.22, 0.6, -0.3, -0.28)
    ];
    oilG.add(named(mesh(merge(t), matTank), 'oilTank'));
    peach(-0.84, 0.84, 0.18, 0.22);
    peach(-0.84, -0.8, 0.22, 0.6);
    peach(0.8, 0.84, 0.22, 0.6);
    tankOil.castShadow = false;
    tankOil.position.y = 0.22;
    oilG.add(tankOil);
  }
  // 기름 펌프
  const pumpBar = named(new THREE.Group(), 'pumpBar');
  {
    oilG.add(named(mesh(merge([cylGeo('z', 0.1, -0.18, -0.02, 0, 0.36, 36), cylGeo('z', 0.06, -0.28, -0.18, 0, 0.36, 24)]), matPump), 'oilPump'));
    pumpBar.position.set(0, 0.36, 0);
    pumpBar.add(named(mesh(boxGeo(-0.07, 0.07, -0.012, 0.012, -0.02, -0.004), matRodYellow), 'pumpBarBox'));
    oilG.add(pumpBar);
  }
  // 밸브·실린더 이음의 앞면(살구색) — 한꺼번에
  {
    const m = named(new THREE.Mesh(merge(cutBits), matCut), 'cutFaces');
    m.castShadow = false;
    oilG.add(m);
  }

  // 흐름의 점(깊이 검사 켬)
  interface DotPath {
    pts: V2[];
    cum: number[];
    len: number;
    n: number;
  }
  const mkPath = (pts: V2[]): DotPath => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const len = cum[cum.length - 1]!;
    return { pts, cum, len, n: Math.ceil(len / K.SP) + 1 };
  };
  const pIN = mkPath([
    [-0.38, 0.36],
    [0, 0.36],
    [0, VY]
  ]);
  const pA = mkPath([
    [-0.3, VY],
    [-0.3, 1.66],
    [-1.84, 1.66],
    [-1.84, 2.28]
  ]);
  const pB = mkPath([
    [0.3, VY],
    [0.3, 1.9],
    [-0.44, 1.9],
    [-0.44, 2.28]
  ]);
  const pEA = mkPath([
    [-0.6, VY],
    [-0.6, 0.3]
  ]);
  const pEB = mkPath([
    [0.6, VY],
    [0.6, 0.3]
  ]);
  const pCinA = mkPath([
    [0, VY],
    [-0.3, VY]
  ]);
  const pCinB = mkPath([
    [0, VY],
    [0.3, VY]
  ]);
  const pCbEB = mkPath([
    [0.3, VY],
    [0.6, VY]
  ]);
  const pCaEA = mkPath([
    [-0.3, VY],
    [-0.6, VY]
  ]);
  const paths = [pIN, pA, pB, pEA, pEB, pCinA, pCinB, pCbEB, pCaEA];
  const nDots = paths.reduce((s, p) => s + p.n, 0);
  const DOT_R = 0.035;
  const DOT_LIFT = 1.5; // 감춘 점(크기 0)이 원점에 몰려 검사 상자를 넓히지 않게 메시를 위로 옮겨 두고 행렬에서 뺀다
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(DOT_R, 14, 10), paint(0x55320d, { grain: false, roughness: 0.4, metalness: 0 }), nDots);
  dots.name = 'oilDots';
  dots.position.y = DOT_LIFT;
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  dots.userData.noAO = true;
  oilG.add(dots);
  const mD = new THREE.Matrix4();
  const dotAt = (p: DotPath, u: number, out: V2): void => {
    let k = 1;
    while (k < p.pts.length - 1 && u > p.cum[k]!) k++;
    const a = p.pts[k - 1]!;
    const b = p.pts[k]!;
    const f = (u - p.cum[k - 1]!) / Math.max(1e-9, p.cum[k]! - p.cum[k - 1]!);
    out[0] = a[0] + (b[0] - a[0]) * f;
    out[1] = a[1] + (b[1] - a[1]) * f;
  };
  const dotXY: V2 = [0, 0];

  // 손의 힘 화살표
  const handArrow = makeHandArrow();
  oilG.add(handArrow);

  // ═════════════ 이름표 ═════════════
  const T = {
    boom0: tip(boomG, 'tipBoom0', 1.15, 0.18, 0.151),
    stick0: tip(stickG, 'tipStick0', 0.32, 0, 0.091),
    bucket0: tip(bucketG, 'tipBucket0', 0.451, 0.233, 0.302),
    body0: tip(g, 'tipBody0', -1.9, 1.6, 0.621),
    soil0: tip(world0, 'tipSoil0', K.XQ, 0.5, 0.321),
    box0: tip(world0, 'tipBox0', 1.4, 0.9, 0.321),
    bigCyl1: tip(bigL.barrel, 'tipBigCyl1', 0.4, 0, 0.056),
    elbowCyl1: tip(elbowCyl.barrel, 'tipElbowCyl1', 0.5, 0, 0.051),
    bucketCyl1: tip(bucketCyl.barrel, 'tipBucketCyl1', 0.25, 0, 0.046),
    lever1: tip(leverG, 'tipLever1', 0.13, 0, 0.131),
    link1: tip(linkG, 'tipLink1', 0.13, 0, 0.171),
    bucket1: tip(bucketG, 'tipBucket1', 0.451, 0.233, 0.302),
    piston2: tip(rodG, 'tipPiston2', -1.69, 2.7, 0.003),
    rod2: tip(rodG, 'tipRod2', -0.1, 2.6, 0.003),
    chL2: tip(oilG, 'tipChamberL2', -1.84, 2.32, 0.003),
    chR2: tip(oilG, 'tipChamberR2', -0.42, 2.3, 0.003),
    valve2: tip(oilG, 'tipValve2', 0.9, 1.39, 0.005),
    handle2: tip(spoolG, 'tipHandle2', 1.6, 1.22, -0.16),
    pump2: tip(oilG, 'tipPump2', 0.055, 0.38, -0.019),
    tank2: tip(oilG, 'tipTank2', -0.82, 0.42, 0.003),
    pipe2: tip(oilG, 'tipPipe2', -0.675, 0.65, 0.003)
  };
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    when?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, place: (w: THREE.Group) => void, when?: () => boolean): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, when });
  };
  const ps = K.newPose();
  const fixed = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  // 0단계(배율 .75)
  addLab(0, '큰 팔', 0.75, T.boom0, (w) => w.position.set(K.AX + (0.95 * Math.cos(ps.alpha) - 0.3 * Math.sin(ps.alpha)) - 0.62, K.AY + (0.95 * Math.sin(ps.alpha) + 0.3 * Math.cos(ps.alpha)) + 0.52, 0.35));
  addLab(0, '작은 팔', 0.75, T.stick0, (w) => w.position.set(ps.bx + 0.3 * (ps.cx - ps.bx) + 0.75, ps.by + 0.3 * (ps.cy - ps.by) + 0.22, 0.35));
  addLab(0, '바가지', 0.75, T.bucket0, (w) => w.position.set(ps.cx + 0.5 * (ps.tx - ps.cx) + 0.6, ps.cy + 0.5 * (ps.ty - ps.cy), 0.35));
  addLab(0, '몸통', 0.75, T.body0, fixed(-1.95, 2.22, 0.4));
  addLab(0, '흙', 0.75, T.soil0, fixed(K.XQ, 0.36, 0.45));
  addLab(0, '흙 받는 통', 0.75, T.box0, fixed(1.4, 0.36, 0.45));
  // 1단계(배율 .60)
  addLab(1, '큰 팔 실린더(한 쌍)', 0.6, T.bigCyl1, fixed(-0.3, 0.46, 0.4));
  addLab(1, '팔꿈치 실린더', 0.6, T.elbowCyl1, (w) => w.position.set(ps.fx + 0.45 * (ps.gx - ps.fx) - 0.42, ps.fy + 0.45 * (ps.gy - ps.fy) + 0.3, 0.35));
  addLab(1, '바가지 실린더', 0.6, T.bucketCyl1, (w) => w.position.set(ps.hx + 0.35 * (ps.kx - ps.hx) + 0.55, ps.hy + 0.35 * (ps.ky - ps.hy) + 0.16, 0.35));
  addLab(1, '레버', 0.6, T.lever1, (w) => w.position.set(ps.mx + 0.4 * (ps.kx - ps.mx) - 0.42, ps.my + 0.4 * (ps.ky - ps.my), 0.35));
  addLab(1, '링크', 0.6, T.link1, (w) => w.position.set(ps.kx + 0.5 * (ps.nx - ps.kx) + 0.36, ps.ky + 0.5 * (ps.ny - ps.ky) + 0.06, 0.35));
  addLab(1, '바가지', 0.6, T.bucket1, (w) => w.position.set(ps.tx + 0.3 * Math.cos(ps.beta), ps.ty + 0.18 * Math.sin(ps.beta), 0.35));
  // 2단계
  const oil = K.newOil();
  addLab(2, '피스톤', 0.72, T.piston2, (w) => w.position.set(-1.69 + oil.x, 2.95, 0));
  addLab(2, '피스톤 막대', 0.72, T.rod2, (w) => w.position.set(0.35 + 0.8 * oil.x, 2.92, 0));
  addLab(2, '왼쪽 방', 0.6, T.chL2, fixed(-1.35, 2.07, 0.05));
  addLab(2, '오른쪽 방', 0.6, T.chR2, fixed(-0.8, 2.07, 0.05));
  addLab(2, '조절 밸브', 0.7, T.valve2, fixed(0.8, 1.64, 0));
  addLab(2, '밸브 막대', 0.65, T.handle2, fixed(1.78, 1.4, 0));
  addLab(2, '기름 펌프', 0.7, T.pump2, fixed(1.18, 0.33, 0));
  addLab(2, '기름통', 0.7, T.tank2, fixed(-1.2, 0.4, 0));
  addLab(2, '돌아오는 관', 0.65, T.pipe2, fixed(-1.22, 0.64, 0));
  addLab(
    2,
    '조종간에서 온 힘',
    0.55,
    null,
    (w) => w.position.set(1.6 + oil.sigma + 0.25 * Math.sign(oil.sigma), 0.97, 0.05),
    () => Math.abs(oil.sigma) > 0.001
  );

  // ═════════════ 상태와 그리기 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  // 조작: 큰 팔(어깨)·팔꿈치·바가지 실린더의 길이. 0·1단계에서 같은 식(길이 → 자세)으로 쓴다
  const CTL0 = { boom: 75, elbow: 50, bucket: 50 };
  const ctl = { boom: CTL0.boom, elbow: CTL0.elbow, bucket: CTL0.bucket };
  /** 자세에 쓰는 조작 값(자동으로 돌아가는 동안에도 마지막 조작 값에서 부드럽게 이어 가려고 따로 둔다) */
  const man = { boom: CTL0.boom, elbow: CTL0.elbow, bucket: CTL0.bucket };
  /** 자동(0) ↔ 조작(1)의 섞임. 0.5초에 걸쳐 움직인다(멈춘 채 조작하면 바로) */
  let wMan = 0;
  let wGoal = 0;
  let lastUpd = -1e9;
  const pct: [number, number, number] = [0, 0, 0];
  const pa = K.newPose();
  const pb = K.newPose();
  const bA = K.newPose();
  const bM = K.newPose();
  const dl = [0, 0, 0];
  let curC = 0;
  let dRod = 0;

  /** 자동 움직임의 자세 */
  const autoPoseAt = (t: number, o: K.Pose): void => {
    if (stage === 0) K.digPose(K.mod(t, K.PERIOD), o);
    else {
      K.linkPercent(K.mod(t, K.PERIOD), pct);
      K.linkPose(pct[0], pct[1], pct[2], o);
    }
  };
  /** 지금 시각(또는 조작 값)의 자세를 o 에. 조작이 섞이는 동안은 세 각을 섞어 닫힌 식으로 다시 구한다 */
  const poseAt = (t: number, o: K.Pose): void => {
    const wp = K.S(wMan);
    if (wp <= 0) {
      autoPoseAt(t, o);
      return;
    }
    K.linkPose(man.boom, man.elbow, man.bucket, bM);
    if (wp >= 1) {
      K.linkPose(man.boom, man.elbow, man.bucket, o);
      return;
    }
    autoPoseAt(t, bA);
    // 큰 팔이 먼저(앞 절반), 팔꿈치·바가지는 나중(뒤 절반)에 옮겨 가야 긁던 날 끝이 땅 아래로 들어가지 않는다(0단계)
    const wa = Math.min(1, wp * 2);
    const wr = Math.max(0, wp * 2 - 1);
    K.poseFromAngles(bA.alpha + (bM.alpha - bA.alpha) * wa, bA.rel + (bM.rel - bA.rel) * wr, bA.rho + (bM.rho - bA.rho) * wr, o);
  };

  const setCyl = (c: Cyl, px: number, py: number, qx: number, qy: number, len: number): void => {
    c.root.position.x = px;
    c.root.position.y = py;
    c.root.rotation.z = Math.atan2(qy - py, qx - px);
    c.rod.position.x = len;
  };

  const apply = (): void => {
    const s = stage;
    const c = K.mod(tm, K.PERIOD);
    curC = c;
    armG.visible = s < 2;
    oilG.visible = s === 2;
    world0.visible = s === 0;
    if (s < 2) {
      poseAt(tm, ps);
      boomG.rotation.z = ps.alpha;
      stickG.position.set(ps.bx, ps.by, 0);
      stickG.rotation.z = ps.psi;
      bucketG.position.set(ps.cx, ps.cy, 0);
      bucketG.rotation.z = ps.beta;
      leverG.position.set(ps.mx, ps.my, 0);
      leverG.rotation.z = Math.atan2(ps.ky - ps.my, ps.kx - ps.mx);
      linkG.position.set(ps.kx, ps.ky, 0);
      linkG.rotation.z = Math.atan2(ps.ny - ps.ky, ps.nx - ps.kx);
      setCyl(bigL, K.D1X, K.D1Y, ps.e1x, ps.e1y, ps.l1);
      setCyl(bigR, K.D1X, K.D1Y, ps.e1x, ps.e1y, ps.l1);
      setCyl(elbowCyl, ps.fx, ps.fy, ps.gx, ps.gy, ps.l2);
      setCyl(bucketCyl, ps.hx, ps.hy, ps.kx, ps.ky, ps.l3);
      // 길이의 변화(±.01 초)
      poseAt(tm - 0.01, pa);
      poseAt(tm + 0.01, pb);
      dl[0] = pb.l1 - pa.l1;
      dl[1] = pb.l2 - pa.l2;
      dl[2] = pb.l3 - pa.l3;
      const mv = (d: number): number => (Math.abs(d) > 1e-5 ? 0.7 : 0);
      bigL.mat.emissive.setHex(0xf08c1e);
      bigL.mat.emissiveIntensity = mv(dl[0]!);
      elbowCyl.mat.emissive.setHex(0xf08c1e);
      elbowCyl.mat.emissiveIntensity = mv(dl[1]!);
      bucketCyl.mat.emissive.setHex(0xf08c1e);
      bucketCyl.mat.emissiveIntensity = mv(dl[2]!);

      if (s === 0) {
        // 땅의 흙
        // 조작 중(섞임 sw)에는 흙을 퍼내지 않은 처음 그대로 둔다(팔이 자동 움직임의 자리에 있지 않으므로)
        const sw = K.S(wMan);
        const nAuto = K.groundCells(c);
        const nCell = Math.round(nAuto + (K.NC - nAuto) * sw);
        dugSoil.visible = nCell > 0;
        dugSoil.geometry.setDrawRange(0, nCell * SOIL_VERTS);
        // 바가지 흙: 중심 (.28,.29) 에서 √f 배
        const f = K.bucketSoilFrac(c) * (1 - sw);
        bucketSoil.visible = f > 1e-4;
        const sf = Math.sqrt(Math.max(f, 1e-6));
        bucketSoil.scale.set(sf, sf, 1);
        // 통 흙
        const bf = K.boxSoilFrac(c) * (1 - sw);
        boxSoil.visible = bf > 1e-4;
        boxSoil.scale.y = Math.max(1e-4, 0.0928 * bf);
        // 알
        for (let i = 0; i < K.NG; i++) {
          const y = K.grainY(i, c);
          if (y === null || sw >= 1) grains.setMatrixAt(i, mZero);
          else {
            const gr = K.GRAINS[i]!;
            mG.makeTranslation(gr.x, y - GRAIN_LIFT, gr.z);
            if (sw > 0) {
              // 섞이는 0.5초 동안은 알이 작아지며 사라진다(매 프레임 새 객체 없이)
              const k = 1 - sw;
              mG.elements[0] = k;
              mG.elements[5] = k;
              mG.elements[10] = k;
            }
            grains.setMatrixAt(i, mG);
          }
        }
        grains.instanceMatrix.needsUpdate = true;
      } else {
        bucketSoil.visible = false;
      }
    } else {
      // 기름의 길
      K.oilAt(tm, oil);
      dRod = K.rodX(K.mod(tm + 0.01, K.OIL_T)) - K.rodX(K.mod(tm - 0.01, K.OIL_T));
      const x = oil.x;
      const sg = oil.sigma;
      rodG.position.x = x;
      chamberL.position.x = -1.9;
      chamberL.scale.x = 0.12 + x;
      chamberR.position.x = -1.6 + x;
      chamberR.scale.x = 1.22 - x;
      spoolG.position.x = sg;
      springL.set(0.43 + sg);
      springR.set(0.43 - sg);
      // 색
      mA.color.copy(COL_ORG).lerp(COL_RED, oil.redA).lerp(COL_YEL, oil.yelA);
      mB.color.copy(COL_ORG).lerp(COL_RED, oil.redB).lerp(COL_YEL, oil.yelB);
      mIn.color.copy(COL_ORG).lerp(COL_RED, oil.redIn);
      mBoreM.color.copy(mIn.color);
      // 속 통의 기름 구간(막대 위치에 따라)
      const setBore = (m: THREE.Mesh, x0: number, x1: number): void => {
        m.visible = x1 - x0 > 1e-4;
        m.position.x = x0;
        m.scale.x = Math.max(1e-4, x1 - x0);
      };
      setBore(boreL, -1.36 + 0.001, sg - 0.39);
      setBore(boreM, sg - 0.21, sg + 0.21);
      setBore(boreR, sg + 0.39, 1.36 - 0.001);
      // 기름통 높이
      tankOil.scale.y = oil.level - 0.22;
      // 펌프의 노란 막대
      pumpBar.rotation.z = (-2 * PI * tm) / 2;
      // 손의 힘
      const on = Math.abs(sg) > 0.001;
      handArrow.visible = on;
      if (on) {
        const sgn = Math.sign(sg);
        handArrow.position.set(1.6 + sg + 0.05 * sgn, VY, 0.05);
        handArrow.rotation.z = sgn > 0 ? 0 : PI;
      }
      // 점
      let id = 0;
      const put = (p: DotPath, phase: number, fadeStart: boolean, fadeEnd: boolean, k: number, nearPump: boolean): void => {
        const base = K.mod(phase, K.SP);
        for (let j = 0; j < p.n; j++) {
          const u = base + j * K.SP;
          let sc = 0;
          if (u <= p.len && k > 0.02) {
            sc = k;
            if (fadeStart) sc *= K.clamp(u / 0.1, 0, 1);
            if (fadeEnd) sc *= K.clamp((p.len - u) / 0.1, 0, 1);
            if (sc > 0.02) {
              dotAt(p, u, dotXY);
              if (nearPump && Math.hypot(dotXY[0], dotXY[1] - 0.36) < 0.11) sc = 0;
              if (sc > 0.02) {
                mD.makeScale(sc, sc, sc);
                mD.setPosition(dotXY[0], dotXY[1] - DOT_LIFT, -0.045);
                dots.setMatrixAt(id++, mD);
                continue;
              }
            }
          }
          dots.setMatrixAt(id++, mZero);
        }
      };
      const op = oil.open / 0.12;
      put(pIN, oil.inP, true, false, 1, true);
      put(pA, oil.aP, false, true, 1, false);
      put(pB, oil.bP, false, true, 1, false);
      put(pEA, oil.eaP, false, true, 1, false);
      put(pEB, oil.ebP, false, true, 1, false);
      put(pCinA, oil.connIn, false, false, sg < 0 ? op : 0, false);
      put(pCinB, oil.connIn, false, false, sg > 0 ? op : 0, false);
      put(pCbEB, oil.connEB, false, false, sg < 0 ? op : 0, false);
      put(pCaEA, oil.connEA, false, false, sg > 0 ? op : 0, false);
      dots.instanceMatrix.needsUpdate = true;
    }

    g.updateMatrixWorld(true);
    for (const l of labs) {
      const on = l.stage === s && (l.when === undefined || l.when());
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const STEPS = ['작은 팔을 당김', '큰 팔을 내림', '긁을 준비', '땅을 긁음', '바가지를 오므림', '큰 팔을 올림', '작은 팔을 폄', '바가지를 벌림', '흙을 쏟음', '다음 장면 준비'];
  const chg = (d: number): string => (d > 1e-5 ? '늘어나는 중' : d < -1e-5 ? '줄어드는 중' : '멈춤');
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) out.push({ label: '지금 하는 일', value: manual ? '직접 조작 중(땅과 통의 흙은 처음 그대로)' : STEPS[K.stepOf(curC)]! });
    if (stage === 1) {
      out.push({ label: '큰 팔의 각', value: `${Math.round(ps.alpha / DEG)}°` });
      out.push({ label: '작은 팔의 각', value: `${Math.round(ps.psi / DEG)}°` });
      out.push({ label: '바가지의 각', value: `${Math.round(ps.beta / DEG)}°` });
    }
    if (stage < 2) {
      if (manual) {
        out.push({ label: '큰 팔 실린더', value: `${Math.round(ctl.boom)}%` });
        out.push({ label: '팔꿈치 실린더', value: `${Math.round(ctl.elbow)}%` });
        out.push({ label: '바가지 실린더', value: `${Math.round(ctl.bucket)}%` });
      } else {
        out.push({ label: '큰 팔 실린더', value: chg(dl[0]!) });
        out.push({ label: '팔꿈치 실린더', value: chg(dl[1]!) });
        out.push({ label: '바가지 실린더', value: chg(dl[2]!) });
      }
    } else {
      out.push({ label: '움직임', value: dRod > 1e-6 ? '막대가 나오는 중' : dRod < -1e-6 ? '막대가 들어가는 중' : '멈춤' });
      out.push({ label: '기름이 들어가는 방', value: dRod > 1e-6 ? '왼쪽 방' : dRod < -1e-6 ? '오른쪽 방' : '없음' });
      out.push({ label: '기름통으로 나가는 방', value: dRod > 1e-6 ? '오른쪽 방' : dRod < -1e-6 ? '왼쪽 방' : '없음' });
      out.push({ label: '밀 때의 힘(모형)', value: '78.5kN' });
      out.push({ label: '당길 때의 힘(모형)', value: '58.9kN(75%)' });
      out.push({ label: '조작 칸', value: '큰 팔·팔꿈치·바가지 실린더의 조작은 팔이 보이는 그림에서만 써요. 이 그림은 실린더 하나만 크게 그려서 밸브 막대가 알아서 움직여요.' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '실린더가 길어지고 짧아지면 세 관절이 돌아요. 모형에서는 작은 팔을 당기는 동안 날 끝이 땅을 긁어요.'
          : stage === 1
            ? '실린더가 관절에서 떨어진 곳을 밀거나 당겨 지레처럼 돌려요. 바가지 실린더는 레버와 링크의 네 마디 연결로 바가지를 돌려요.'
            : '기름은 눌러도 부피가 아주 조금만 줄어 힘을 전하기 좋아요. 힘은 압력과 넓이로 정해져요. 피스톤이 넓으면 힘이 커지지만, 같은 양의 기름으로는 움직이는 거리가 짧아져요.'
    });
    out.push({
      label: '메모',
      value: '굴착기 둘레에 가지 마세요. 몸통과 팔이 갑자기 돌 수 있고, 들린 바가지 아래도 아주 위험해요. 작업하는 사람도 운전하는 사람이 자신을 보고 있는지 먼저 확인해야 해요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '속이 보이게 땅의 앞뒤와 바가지의 앞 옆판을 떼어 내고, 긁는 깊이를 줄였어요. 흙은 뭉쳐 있다가 바가지를 벌릴 때 떨어진다고 단순하게 정했어요. 다시 보여 주려고 통의 흙을 없애고 땅을 되돌려요. 실제로 저절로 돌아오지 않아요.'
          : stage === 1
            ? '큰 팔 실린더는 앞뒤로 한 쌍이에요. 작은 굴착기에는 하나인 것도 있어요. 조작하면 세 실린더의 길이가 바로 팔의 각을 정해요. 움직이는 통은 주황색으로 빛나요.'
            : '실린더 하나와 관을 크게 펼친 그림이에요. 펌프를 기름통에 넣고 안전 밸브와 조종 신호는 생략했어요. 다른 장치에서는 밸브가 가운데일 때도 기름이 기름통으로 돌 수 있어요. 힘을 셈할 때 마찰과 되돌아가는 기름의 압력은 뺐어요.'
    });
    return out;
  };

  const views = [
    { pos: [0.35, 2.15, 5.5] as [number, number, number], target: [-0.05, 1.53, 0] as [number, number, number] },
    { pos: [0.25, 1.95, 5.15] as [number, number, number], target: [-0.18, 1.55, 0] as [number, number, number] },
    { pos: [0.1, 1.75, 5.75] as [number, number, number], target: [-0.1, 1.53, -0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'dig', label: '흙 파기', hint: '작은 팔을 당기며 긁고, 큰 팔을 올린 다음 바가지를 벌려 흙을 쏟아요.', view: views[0]! },
      { id: 'linkage', label: '실린더와 지레', hint: '실린더 길이를 바꿔 보세요. 바가지는 빨간 레버와 청록색 링크를 거쳐 돌아요.', view: views[1]! },
      { id: 'oil', label: '기름의 길', hint: '막대가 나올 때와 들어갈 때, 기름이 들어가는 방과 나가는 방을 따라가 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [
      // 큰 팔은 75~100% 만 쓴다: 이보다 짧으면 0단계의 흙 받는 통 벽에 바가지가 박힌다(자동 움직임도 75~100%)
      { id: 'boom', label: '어깨 큰 팔 실린더의 길이(짧음 75, 긺 100)', min: 75, max: 100, step: 5, value: CTL0.boom, unit: '%' },
      { id: 'elbow', label: '팔꿈치 실린더의 길이(짧음 0, 긺 100)', min: 0, max: 100, step: 5, value: CTL0.elbow, unit: '%' },
      { id: 'bucket', label: '바가지 실린더의 길이(짧음 0, 긺 100)', min: 0, max: 100, step: 5, value: CTL0.bucket, unit: '%' }
    ],
    presets: [
      { label: '처음', values: { boom: 75, elbow: 50, bucket: 50 } },
      { label: '당겨 긁기', values: { boom: 75, elbow: 80, bucket: 45 } },
      { label: '펴서 쏟기', values: { boom: 75, elbow: 5, bucket: 5 } },
      { label: '오므리기', values: { boom: 75, elbow: 75, bucket: 100 } },
      { label: '높이 들기', values: { boom: 100, elbow: 50, bucket: 50 } }
    ],
    setControl(id: string, value: number): void {
      if (id === 'boom') ctl.boom = K.clamp(value, 75, 100);
      else if (id === 'elbow') ctl.elbow = K.clamp(value, 0, 100);
      else if (id === 'bucket') ctl.bucket = K.clamp(value, 0, 100);
      else return;
      manual = true;
      man.boom = ctl.boom;
      man.elbow = ctl.elbow;
      man.bucket = ctl.bucket;
      wGoal = 1;
      // 멈춰 있으면(update 가 오지 않으면) 섞지 않고 바로 값대로
      if (performance.now() - lastUpd > 250) wMan = 1;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.boom = CTL0.boom;
      ctl.elbow = CTL0.elbow;
      ctl.bucket = CTL0.bucket;
      wGoal = 0;
      if (performance.now() - lastUpd > 250) wMan = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = performance.now();
      tm += dt * speed;
      if (wMan !== wGoal) {
        const st = dt / 0.5;
        wMan = wGoal > wMan ? Math.min(wGoal, wMan + st) : Math.max(wGoal, wMan - st);
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
