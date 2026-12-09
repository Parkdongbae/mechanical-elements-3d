// 144 기울여 여는 창 — 손잡이 각도가 창짝 둘레의 막대를 밀어 잠금 핀 넷의 자리를 바꾸고,
// 걸리는 핀의 조합에 따라 창이 잠기거나(0°), 옆으로 열리거나(90°), 위쪽만 안으로 기운다(180°).
// 설계표 docs/modern100-sheets/144.md · 식은 kit/k144.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 2026-12-10: 손잡이 기어(피니언) → 오른쪽 세로 막대의 랙(아래로 s) → 모서리 돌림쇠 띠 → 아래 막대(−x)·위 막대(+x) 를 그리고,
// 「잠금 핀의 조합」「두 가지 도는 축」에서 창짝 테·덮개판을 비치게 한다(사용자 지시).
// 묶음: turnG(옆 축 x −.90, z .045 · rotation.y = −ω) → tiltG(가로 축 y .605, z .045 · rotation.x = τ) → sash(닫혔을 때 세계 좌표).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { gearDims, involuteOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k144';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HAND = 0x7a4fd0;
const TEAL = 0x16805c;
const MAGENTA = 0xc0388f;

/** 구멍 뚫린 판(x·y 모양)을 z0 ~ z1 두께로 */
function holedPlate(o: [number, number, number, number], h: [number, number, number, number], z0: number, z1: number): THREE.BufferGeometry {
  const s = shapeFrom([
    [o[0], o[1]],
    [o[2], o[1]],
    [o[2], o[3]],
    [o[0], o[3]]
  ] as V2[]);
  const hole = new THREE.Path();
  hole.moveTo(h[0], h[1]);
  hole.lineTo(h[0], h[3]);
  hole.lineTo(h[2], h[3]);
  hole.lineTo(h[2], h[1]);
  hole.closePath();
  s.holes.push(hole);
  const g = extrude(s, z1 - z0, 0, 4);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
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
  return { grp, bar, head };
}
function setArrowLen(a: Arrow, len: number): void {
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

/** 점선 축 표시(원점을 지나는 축 'x' 또는 'y', 길이 a0~a1). 토막 .08 · 틈 .05 */
function dashedAxis(axis: 'x' | 'y', a0: number, a1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let a = a0; a < a1 - 0.01; a += 0.13) parts.push(cylGeo(axis, 0.008, a, Math.min(a + 0.08, a1), 0, 0, 10));
  return merge(parts);
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: () => [number, number, number];
  tip: THREE.Object3D | null;
  /** 이 조건일 때만 보인다(축 이름표는 그 축 표시가 보일 때만) */
  when?: () => boolean;
}

export default function buildD144(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matWall = paint(0xb9a58c, { roughness: 0.8 });
  const matFrame = paint(0xf4f4f0, { roughness: 0.5 });
  const matKeeper = paint(0x2f7fd8);
  const matHw = paint(0x9aa3ad, { metalness: 0.5, roughness: 0.35 });
  const matSash = paint(0xc9d4dc, { roughness: 0.45 });
  const matGlass = paint(0xbfe3f2, { metalness: 0.1, roughness: 0.2 }); // 불투명(반투명을 쓰지 않는다)
  const matHandle = paint(0xb8c2ca, { metalness: 0.55, roughness: 0.3 });
  const matPlate = paint(0x9aa3ad, { metalness: 0.5, roughness: 0.35 });
  const matSlot = paint(0x27313a, { roughness: 0.7 });
  const matPin = paint(0xf08c1e);
  const matCorner = paint(0x7d8a96, { metalness: 0.4, roughness: 0.4 });
  const matArm = paint(0x56606a, { metalness: 0.4, roughness: 0.4 });
  // 손잡이 기어(노랑)·구동 막대(짙은 청회색)·모서리 돌림쇠 띠(밝은 회색)·띠의 점(짙은 색)
  const matGear = paint(0xd9a520, { metalness: 0.45, roughness: 0.35 });
  const matRod = paint(0x45525f, { metalness: 0.45, roughness: 0.4 });
  const matBand = paint(0x8f9ba6, { metalness: 0.5, roughness: 0.35 });
  const matStud = paint(0x1f262d, { roughness: 0.6 });
  // 「잠금 핀의 조합」「두 가지 도는 축」에서 속을 보이려고 앞쪽 창짝 테·덮개판을 비치게(사용자 지시, 148번 matPlateGhost 방식)
  const ghostOf = (color: number, opacity: number): THREE.MeshStandardMaterial => {
    const m = paint(color, { roughness: 0.6, metalness: 0.1 });
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
    return m;
  };
  const matSashGhost = ghostOf(0xc9d4dc, 0.14);
  const matPlateGhost = ghostOf(0x9aa3ad, 0.2);
  const matCornerGhost = ghostOf(0x7d8a96, 0.2);
  const matSlotGhost = ghostOf(0x27313a, 0.25);

  // ───────────── 고정: 벽·문틀·받침쇠·위 팔 축 받침·경첩(틀 쪽) ─────────────
  g.add(named(mesh(holedPlate([-1.6, 0.18, 1.6, 3.26], [-0.95, 0.55, 0.95, 3.15], -0.2, 0), matWall), 'wall'));
  g.add(named(mesh(holedPlate([-0.95, 0.55, 0.95, 3.15], [-0.85, 0.65, 0.85, 3.05], -0.1, 0), matFrame), 'frame'));
  // 받침쇠(2026-12-10): 손잡이 기어가 오른쪽 막대를 아래로 밀므로(옆 핀 −y, 아래 핀 −x) 기둥이 핀이 들어오는 쪽 끝에 오게 거울로 옮김
  const keeper = (name: string, y0: number): THREE.Mesh =>
    named(
      mesh(merge([boxGeo(0.89, 0.95, y0 - 0.03, y0 + 0.08, 0, 0.012), boxGeo(0.9, 0.95, y0 + 0.06, y0 + 0.08, 0.012, 0.09), boxGeo(0.9, 0.95, y0 - 0.03, y0 + 0.06, 0.075, 0.09)]), matKeeper),
      name
    );
  g.add(keeper('keeperK1', K.PIN_C1_Y), keeper('keeperK2', K.PIN_C2_Y));
  g.add(named(mesh(merge([boxGeo(0.47, 0.585, 0.55, 0.6, 0, 0.012), boxGeo(0.47, 0.49, 0.55, 0.6, 0.012, 0.09), boxGeo(0.49, 0.585, 0.555, 0.6, 0.075, 0.09)]), matKeeper), 'keeperKB'));
  // 위 팔 축 받침: 뒤판 + 아래·위 턱(팔이 그 사이에서 돈다) + 세운 핀 F
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.95, -0.87, 3.09, 3.15, 0, 0.015),
          boxGeo(-0.95, -0.87, 3.09, 3.108, 0.015, 0.08),
          boxGeo(-0.95, -0.87, 3.132, 3.15, 0.015, 0.08),
          cylGeo('y', 0.012, 3.108, 3.132, K.STAY_F[0], K.STAY_F[2], 24)
        ]),
        matHw
      ),
      'stayPivot'
    )
  );
  // 모서리 경첩(틀 쪽): 창 쪽 공이 윗면(y .585)에 얹힌다
  g.add(named(mesh(boxGeo(-0.95, -0.86, 0.55, 0.585, 0, 0.08), matHw), 'hingeFrame'));

  // ───────────── 창짝 묶음 ─────────────
  const turnG = named(new THREE.Group(), 'turnG');
  turnG.position.set(K.AXIS_X, 0, K.AXIS_Z);
  g.add(turnG);
  const tiltG = named(new THREE.Group(), 'tiltG');
  tiltG.position.set(-K.AXIS_X, K.AXIS_Y, 0);
  turnG.add(tiltG);
  const sash = named(new THREE.Group(), 'sash');
  sash.position.set(0, -K.AXIS_Y, -K.AXIS_Z);
  tiltG.add(sash);

  // 창짝 테: 뒤 판(z 0~.03) + 가운데 판(z .03~.07, 둘레 홈과 손잡이 기어 칸을 비움) + 앞 판(z .07~.10, 손잡이 축 구멍).
  // 손잡이 쪽 옆 테는 기어가 들어가게 폭 .15(안쪽 x .73). 오른쪽 홈 x .85~.88, 아래 홈 y .62~.65(x .27~), 위 홈 y 3.05~3.08(x −.82~),
  // 모서리 칸 x .79~.88, 기어 칸 x .735~.85 · y 1.50~2.00
  const OPEN: [number, number, number, number] = [-0.78, 0.72, 0.73, 2.98];
  {
    const holeOpen = (): THREE.Path => {
      const p = new THREE.Path();
      p.moveTo(OPEN[0], OPEN[1]);
      p.lineTo(OPEN[0], OPEN[3]);
      p.lineTo(OPEN[2], OPEN[3]);
      p.lineTo(OPEN[2], OPEN[1]);
      p.closePath();
      return p;
    };
    const mid = shapeFrom([
      [-0.88, 0.62],
      [0.27, 0.62],
      [0.27, 0.65],
      [0.79, 0.65],
      [0.79, 0.72],
      [0.85, 0.72],
      [0.85, 1.5],
      [0.735, 1.5],
      [0.735, 2.0],
      [0.85, 2.0],
      [0.85, 2.98],
      [0.79, 2.98],
      [0.79, 3.05],
      [-0.82, 3.05],
      [-0.82, 3.08],
      [-0.88, 3.08]
    ] as V2[]);
    mid.holes.push(holeOpen());
    const midG = extrude(mid, 0.04, 0, 4);
    midG.translate(0, 0, 0.05);
    const front = shapeFrom([
      [-0.88, 0.62],
      [0.88, 0.62],
      [0.88, 3.08],
      [-0.88, 3.08]
    ] as V2[]);
    front.holes.push(holeOpen());
    const sp = new THREE.Path();
    sp.moveTo(K.HANDLE_X - 0.015, K.HANDLE_Y - 0.015);
    sp.lineTo(K.HANDLE_X - 0.015, K.HANDLE_Y + 0.015);
    sp.lineTo(K.HANDLE_X + 0.015, K.HANDLE_Y + 0.015);
    sp.lineTo(K.HANDLE_X + 0.015, K.HANDLE_Y - 0.015);
    sp.closePath();
    front.holes.push(sp);
    const frontG = extrude(front, 0.03, 0, 4);
    frontG.translate(0, 0, 0.085);
    sash.add(named(mesh(merge([holedPlate([-0.88, 0.62, 0.88, 3.08], OPEN, 0, 0.03), midG, frontG]), matSash), 'sashFrame'));
  }
  // 비칠 때 테의 윤곽(겉모서리 선)
  const sashOutline = named(
    new THREE.LineSegments(new THREE.EdgesGeometry(holedPlate([-0.88, 0.62, 0.88, 3.08], OPEN, 0, 0.1), 30), new THREE.LineBasicMaterial({ color: 0x5f6e7b })),
    'sashOutline'
  );
  sashOutline.visible = false;
  sash.add(sashOutline);
  sash.add(named(mesh(boxGeo(OPEN[0], OPEN[2], OPEN[1], OPEN[3], 0.045, 0.055), matGlass), 'glass'));
  // 막대 덮개판(오른쪽·아래·위 면). 위 면은 위 핀이 경첩 쪽 끝까지 가므로 x −.875 까지
  sash.add(
    named(mesh(merge([boxGeo(0.88, 0.885, 0.7, 3.0, 0.035, 0.065), boxGeo(-0.8, 0.8, 0.615, 0.62, 0.035, 0.065), boxGeo(-0.875, 0.8, 3.08, 3.085, 0.035, 0.065)]), matPlate), 'facePlates')
  );
  // 핀이 지나는 홈(덮개판 위의 짙은 띠, 폭 .028 — 핀 기둥 지름 .024 보다 넓다)
  {
    const sl: THREE.BufferGeometry[] = [];
    const m = 0.027;
    for (const y0 of [K.PIN_C1_Y, K.PIN_C2_Y]) sl.push(boxGeo(0.885, 0.8856, y0 - 0.16 - m, y0 + m, 0.036, 0.064));
    sl.push(boxGeo(K.PIN_B_X - 0.16 - m, K.PIN_B_X + m, 0.6144, 0.615, 0.036, 0.064));
    sl.push(boxGeo(K.PIN_T_X - m, K.PIN_T_X + 0.16 + m, 3.085, 3.0856, 0.036, 0.064));
    sash.add(named(mesh(merge(sl), matSlot), 'pinSlots'));
  }
  const pinSlots = sash.getObjectByName('pinSlots') as THREE.Mesh;
  pinSlots.castShadow = false;
  const facePlates = sash.getObjectByName('facePlates') as THREE.Mesh;
  const sashFrame = sash.getObjectByName('sashFrame') as THREE.Mesh;
  // 모서리 덮개(오른쪽 아래·위의 L 판 — 속의 모서리 돌림쇠 띠를 덮는다)
  const cornerDrives = named(
    mesh(
      merge([
        boxGeo(0.88, 0.885, 0.615, 0.7, 0.035, 0.065),
        boxGeo(0.8, 0.88, 0.615, 0.62, 0.035, 0.065),
        boxGeo(0.88, 0.885, 3.0, 3.085, 0.035, 0.065),
        boxGeo(0.8, 0.88, 3.08, 3.085, 0.035, 0.065)
      ]),
      matCorner
    ),
    'cornerDrives'
  );
  sash.add(cornerDrives);
  // 위 팔 미끄럼 홈: 바닥판 + 두 레일 + 경첩 쪽 끝 막이(미끄럼 핀이 x −.515 에서 닿는다)
  sash.add(
    named(
      mesh(
        merge([
          boxGeo(-0.535, -0.26, 3.085, 3.088, 0.02, 0.07),
          boxGeo(-0.53, -0.26, 3.088, 3.1, 0.02, 0.029),
          boxGeo(-0.53, -0.26, 3.088, 3.1, 0.061, 0.07),
          boxGeo(-0.535, -0.53, 3.088, 3.1, 0.02, 0.07)
        ]),
        matCorner
      ),
      'stayGuide'
    )
  );
  // 모서리 경첩(창 쪽): 판 + 공(옆 축과 가로 축이 만나는 점)
  sash.add(named(mesh(merge([boxGeo(-0.88, -0.8, 0.6, 0.62, 0.02, 0.08), new THREE.SphereGeometry(0.02, 20, 14).translate(K.AXIS_X, K.AXIS_Y, K.AXIS_Z)]), matHw), 'hingeSash'));

  // 손잡이(축 (.80, 1.75), rotation.z = −h)
  const handleG = named(new THREE.Group(), 'handleG');
  handleG.position.set(K.HANDLE_X, K.HANDLE_Y, 0);
  sash.add(handleG);
  handleG.add(
    named(
      mesh(
        merge([
          cylGeo('z', 0.05, 0.1, 0.12, 0, 0, 40),
          cylGeo('z', 0.03, 0.12, 0.155, 0, 0, 32),
          boxGeo(-0.02, 0.02, -K.HANDLE_LEN + 0.02, 0, 0.125, 0.155),
          cylGeo('z', 0.02, 0.125, 0.155, 0, -K.HANDLE_LEN + 0.02, 24)
        ]),
        matHandle
      ),
      'handle'
    )
  );
  const tipHandle = tipMesh('tipHandle', handleG, 0, 0, 0.156);
  // 손잡이 기어(피니언, 잇수 10, 피치 반지름 .16/π): 손잡이와 한 몸으로 돈다. 창짝 테 속 기어 칸(z .04~.06)에 있고
  // 네모 축이 앞 판의 구멍을 지나 손잡이 받침에 이어진다
  {
    const gd = gearDims(K.PINION_N, K.PINION_R);
    const gearG = extrude(shapeFrom(involuteOutline(K.PINION_N, gd.ra, gd.rf)), 0.02, 0, 4);
    gearG.translate(0, 0, 0.05);
    handleG.add(named(mesh(gearG, matGear), 'handleGear'));
    handleG.add(named(mesh(boxGeo(-0.008, 0.008, -0.008, 0.008, 0.06, 0.1), matHw), 'handleSpindle'));
  }
  // 지시선: 기어 오른쪽 위(손잡이 받침 r .05 밖으로 보이는 이 고리, 랙과 물리는 곳 바로 위)
  const tipGear = tipMesh('tipGear', sash, K.HANDLE_X + 0.052 * Math.cos(35 * DEG), K.HANDLE_Y + 0.052 * Math.sin(35 * DEG), 0.061);

  // ───────────── 구동 막대(창짝 둘레 홈 속, z .04~.06) ─────────────
  // 오른쪽 세로 막대: 랙이 기어 오른쪽에서 물려 손잡이를 돌리면 s 만큼 내려간다(−y). 옆 핀 둘이 붙어 있다
  const rodSide = named(mesh((() => {
    const gg = extrude(shapeFrom(K.rodOutline() as V2[]), 0.02, 0, 4);
    gg.translate(0, 0, 0.05);
    return gg;
  })(), matRod), 'rodSide');
  // 아래 막대(아래 핀, −x 로 s) · 위 막대(위 핀, +x 로 s)
  const rodBottom = named(mesh(boxGeo(K.BOT_X0, K.BOT_X1, K.ROD_YB - 0.01, K.ROD_YB + 0.01, 0.04, 0.06), matRod), 'rodBottom');
  const rodTop = named(mesh(boxGeo(K.TOP_X0, K.TOP_X1, K.ROD_YT - 0.01, K.ROD_YT + 0.01, 0.04, 0.06), matRod), 'rodTop');
  sash.add(rodSide, rodBottom, rodTop);
  const tipRod = tipMesh('tipRod', rodSide, K.ROD_X, 1.35, 0.061);
  const tipRodTop = tipMesh('tipRodTop', rodTop, 0.3, K.ROD_YT, 0.061);
  // 모서리 돌림쇠: 막대 끝을 잇는 휘는 띠(두께 .008, z .042~.058). 호는 늘 같은 자리에 있고 곧은 부분의 길이가 s 에 따라 바뀐다
  const BW = 0.004;
  const arcGeo = (c: [number, number], a0: number, a1: number): THREE.BufferGeometry => {
    const pts: V2[] = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([c[0] + (K.BAND_R + BW) * Math.cos(a), c[1] + (K.BAND_R + BW) * Math.sin(a)]);
    }
    for (let i = n; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([c[0] + (K.BAND_R - BW) * Math.cos(a), c[1] + (K.BAND_R - BW) * Math.sin(a)]);
    }
    const gg = extrude(shapeFrom(pts), 0.016, 0, 4);
    gg.translate(0, 0, 0.05);
    return gg;
  };
  const bandArcB = named(mesh(arcGeo(K.CB, -Math.PI / 2, 0), matBand), 'cornerBandB');
  const bandArcT = named(mesh(arcGeo(K.CT, 0, Math.PI / 2), matBand), 'cornerBandT');
  const bandVB = named(mesh(boxGeo(K.ROD_X - BW, K.ROD_X + BW, 0, 1, 0.042, 0.058), matBand), 'bandStraightVB');
  const bandHB = named(mesh(boxGeo(0, 1, K.ROD_YB - BW, K.ROD_YB + BW, 0.042, 0.058), matBand), 'bandStraightHB');
  const bandVT = named(mesh(boxGeo(K.ROD_X - BW, K.ROD_X + BW, 0, 1, 0.042, 0.058), matBand), 'bandStraightVT');
  const bandHT = named(mesh(boxGeo(0, 1, K.ROD_YT - BW, K.ROD_YT + BW, 0.042, 0.058), matBand), 'bandStraightHT');
  sash.add(bandArcB, bandArcT, bandVB, bandHB, bandVT, bandHT);
  // 띠 위의 점(띠의 한 자리에 박힌 작은 머리): 띠가 모서리를 돌아 미끄러지는 것이 보이게
  const STUD_Q = [0.04, 0.1, 0.16, 0.22];
  const studGeo = cylGeo('z', 0.005, 0.057, 0.062, 0, 0, 16);
  const studsB = STUD_Q.map((_, i) => named(mesh(studGeo.clone(), matStud), `bandStudB${i}`));
  const studsT = STUD_Q.map((_, i) => named(mesh(studGeo.clone(), matStud), `bandStudT${i}`));
  for (const o of [...studsB, ...studsT]) {
    o.castShadow = false;
    sash.add(o);
  }
  studGeo.dispose();
  const tipBand = tipMesh('tipBand', sash, K.CB[0] + K.BAND_R * Math.SQRT1_2, K.CB[1] - K.BAND_R * Math.SQRT1_2, 0.059);

  // 잠금 핀 넷(주황) — 막대에 박혀 함께 간다. 옆 둘은 −y 로 s, 아래는 −x 로 s, 위는 +x 로 s
  const pinGeoX = (y: number): THREE.BufferGeometry => merge([cylGeo('x', 0.012, K.ROD_XR - 0.005, 0.915, y, 0.05, 20), cylGeo('x', 0.02, 0.915, 0.935, y, 0.05, 24)]);
  const camC1 = named(mesh(pinGeoX(K.PIN_C1_Y), matPin), 'camC1');
  const camC2 = named(mesh(pinGeoX(K.PIN_C2_Y), matPin), 'camC2');
  const camB = named(mesh(merge([cylGeo('y', 0.012, 0.59, K.ROD_YB - 0.005, K.PIN_B_X, 0.05, 20), cylGeo('y', 0.02, 0.57, 0.59, K.PIN_B_X, 0.05, 24)]), matPin), 'camB');
  const camT = named(mesh(merge([cylGeo('y', 0.012, K.ROD_YT + 0.005, 3.09, K.PIN_T_X, 0.05, 20), cylGeo('y', 0.02, 3.09, 3.105, K.PIN_T_X, 0.05, 24)]), matPin), 'camT');
  sash.add(camC1, camC2, camB, camT);
  const tipC1 = tipMesh('tipC1', camC1, 0.935, K.PIN_C1_Y, 0.05);
  // 아래 핀은 기울이기 자세에서 머리가 기울임 받침 턱 뒤에 숨으므로, 턱(y .60) 위로 드러난 기둥 앞면을 가리킨다
  const tipB = tipMesh('tipB', camB, K.PIN_B_X, 0.607, 0.0625);
  const tipT = tipMesh('tipT', camT, K.PIN_T_X, 3.105, 0.05);

  // 위 팔 미끄럼 핀(창짝 홈 속, x = xs(τ))
  const slider = named(mesh(cylGeo('y', 0.015, 3.088, 3.13, 0, 0.045, 20), steel()), 'staySlider');
  sash.add(slider);

  // 지시선 자리(창짝)
  const tipSashTop = tipMesh('tipSashTop', sash, -0.4, 3.03, 0.101);
  const tipBall = tipMesh('tipBall', sash, K.AXIS_X, K.AXIS_Y, K.AXIS_Z + 0.02);

  // ───────────── 위 팔(세계, 매 프레임 놓는다): F 에 원점, 로컬 +x 가 미끄럼쇠 쪽 ─────────────
  const armG = named(new THREE.Group(), 'stayArmG');
  armG.position.set(K.STAY_F[0], K.STAY_F[1], K.STAY_F[2]);
  g.add(armG);
  armG.add(
    named(
      mesh(
        merge([
          lathe(
            [
              [0.012, -0.01],
              [0.025, -0.01],
              [0.025, 0.01],
              [0.012, 0.01],
              [0.012, -0.01]
            ],
            32
          ),
          boxGeo(0.02, K.STAY_LEN - 0.015, -0.01, 0.01, -0.02, 0.02)
        ]),
        matArm
      ),
      'stayArm'
    )
  );
  // 팔 걸이: 위 핀 머리(팔 로컬 z −.015~.025)를 앞뒤 틈 .005 로 감싸는 두 입술
  armG.add(
    named(
      mesh(merge([boxGeo(0.105, 0.255, -0.032, 0.01, -0.026, -0.02), boxGeo(0.105, 0.255, -0.01, 0.01, 0.02, 0.036), boxGeo(0.105, 0.255, -0.032, -0.01, 0.03, 0.036)]), matArm),
      'stayCatch'
    )
  );
  const tipArm = tipMesh('tipArm', armG, 0.36, 0.0, 0.021);
  const qArm = new THREE.Quaternion();
  const X1 = v3(1, 0, 0);
  const dirArm = new THREE.Vector3();

  // ───────────── 축 표시(2단계) ─────────────
  const matTurnOn = glow(TEAL, 0.9);
  const matTurnOff = glow(0x9fc9b8, 0.5);
  const matTiltOn = glow(MAGENTA, 0.9);
  const matTiltOff = glow(0xdcaac8, 0.5);
  for (const m of [matTurnOn, matTurnOff, matTiltOn, matTiltOff]) {
    m.depthTest = false;
    m.depthWrite = false;
  }
  const turnAxis = named(mesh(dashedAxis('y', 0.5, 3.22), matTurnOn), 'turnAxis');
  turnAxis.position.set(K.AXIS_X, 0, K.AXIS_Z);
  const tiltAxis = named(mesh(dashedAxis('x', -1.0, 1.0), matTiltOn), 'tiltAxis');
  tiltAxis.position.set(0, K.AXIS_Y, K.AXIS_Z);
  for (const o of [turnAxis, tiltAxis]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 7;
    o.layers.set(1);
    o.userData.noAO = true;
    setMM(o, { kind: 'arrow' });
    g.add(o);
  }

  // ───────────── 손의 힘(보라) ─────────────
  const handTurn = makeArrow('handTurn', HAND);
  const handPull = makeArrow('handPull', HAND);
  sash.add(handTurn.grp, handPull.grp);
  setArrowLen(handTurn, 0.2);
  setArrowLen(handPull, 0.3);

  // ───────────── 이름표 ─────────────
  const SW = (x: number, y: number, z: number): (() => [number, number, number]) => () => K.sashToWorld([x, y, z], cur.omega, cur.tau);
  const fixed = (x: number, y: number, z: number): (() => [number, number, number]) => () => [x, y, z];
  const armMid = (dx: number, dy: number, dz: number): (() => [number, number, number]) => () => {
    const p = armG.localToWorld(v3(0.3, 0, 0));
    return [p.x + dx, p.y + dy, p.z + dz];
  };
  const TAGS: TagDef[] = [
    { stage: 0, text: '손잡이', k: 0.72, pos: SW(1.25, 1.95, 0.4), tip: tipHandle },
    { stage: 0, text: '창짝', k: 0.7, pos: fixed(-1.25, 2.5, 0.45), tip: tipSashTop },
    { stage: 0, text: '문틀', k: 0.7, pos: fixed(-1.3, 0.75, 0.4), tip: null },
    { stage: 0, text: '위 팔', k: 0.68, pos: armMid(-0.35, -0.07, 0.5), tip: tipArm },
    { stage: 1, text: '잠금 핀(옆)', k: 0.55, pos: SW(1.3, 1.42, 0.3), tip: tipC1 },
    { stage: 1, text: '받침쇠(잠금)', k: 0.55, pos: fixed(1.38, 1.0, 0.25), tip: null },
    { stage: 1, text: '아래 핀', k: 0.52, pos: SW(0.2, 0.42, 0.45), tip: tipB },
    { stage: 1, text: '기울임 받침', k: 0.52, pos: fixed(1.32, 0.5, 0.15), tip: null },
    { stage: 1, text: '구동 막대', k: 0.52, pos: SW(1.3, 1.82, 0.25), tip: tipRod },
    { stage: 1, text: '모서리 돌림쇠', k: 0.5, pos: SW(1.3, 0.74, 0.4), tip: tipBand },
    { stage: 1, text: '손잡이 기어', k: 0.52, pos: SW(0.35, 2.15, 0.4), tip: tipGear },
    { stage: 2, text: '구동 막대', k: 0.6, pos: SW(0.75, 3.3, 0.3), tip: tipRodTop },
    { stage: 2, text: '옆으로 여는 축', k: 0.64, pos: fixed(-1.3, 2.3, 0.1), tip: null, when: () => turnAxis.visible },
    { stage: 2, text: '기울이는 축', k: 0.64, pos: fixed(0.25, 0.35, 0.3), tip: null, when: () => tiltAxis.visible },
    { stage: 2, text: '위 팔', k: 0.6, pos: armMid(0.45, 0.1, 0.3), tip: tipArm },
    { stage: 2, text: '위 핀', k: 0.6, pos: SW(-1.3, 3.0, 0.3), tip: tipT },
    { stage: 2, text: '모서리 경첩', k: 0.6, pos: fixed(-1.45, 0.85, 0.45), tip: tipBall }
  ];
  // 고정 부품을 가리키는 지시선 자리(세계)
  const tipFrame = tipMesh('tipFrame', g, -0.4, 0.585, 0.001); // 아래 테(창짝 밑으로 보이는 띠)
  const tipK1 = tipMesh('tipK1', g, 0.925, 1.12, 0.0905);
  const tipKB = tipMesh('tipKB', g, 0.53, 0.58, 0.0905);
  TAGS[2]!.tip = tipFrame;
  TAGS[5]!.tip = tipK1;
  TAGS[7]!.tip = tipKB;
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 축 이름표는 지시선 없음(빈 자기 그룹을 대상으로 정해 자동 고르기를 막는다) — 축 바로 옆에 둔다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 조작
  let manual = false;
  let returning = false; // 「자동으로 보기」로 부드럽게 돌아가는 중
  let hReq = 0;
  let openReq = 0;
  let act: K.ManAct = 'hold'; // 조작 중 지금 하는 일(먼저 닫음 → 손잡이 돌림 → 다시 엶)
  const man: K.ManState = { h: 0, omega: 0, tau: 0 };
  let mdh = 0; // 조작 중 손잡이가 도는 쪽
  let mdo = 0; // 조작 중 창이 열리는 쪽
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;

  interface Cur {
    h: number;
    omega: number;
    tau: number;
    dh: number;
    dOpen: number;
    phase: K.Phase | 'manual';
  }
  const cur: Cur = { h: 0, omega: 0, tau: 0, dh: 0, dOpen: 0, phase: 'locked' };

  const readState = (): void => {
    if (manual) {
      cur.h = man.h;
      cur.omega = man.omega;
      cur.tau = man.tau;
      cur.dh = mdh;
      cur.dOpen = mdo;
      cur.phase = 'manual';
    } else {
      const a = K.autoAt(tm);
      cur.h = a.h;
      cur.omega = a.omega;
      cur.tau = a.tau;
      cur.dh = a.dh;
      cur.dOpen = a.dOpen;
      cur.phase = a.phase;
    }
  };

  const apply = (): void => {
    readState();
    const s = K.rodOf(cur.h);
    turnG.rotation.y = -cur.omega * DEG;
    tiltG.rotation.x = cur.tau * DEG;
    handleG.rotation.z = -cur.h * DEG;
    // 손잡이 기어가 오른쪽 막대를 s 만큼 내리고, 띠가 모서리를 돌아 아래 막대를 −x, 위 막대를 +x 로 끈다
    rodSide.position.set(0, -s, 0);
    rodBottom.position.set(-s, 0, 0);
    rodTop.position.set(s, 0, 0);
    camC1.position.set(0, -s, 0);
    camC2.position.set(0, -s, 0);
    camB.position.set(-s, 0, 0);
    camT.position.set(s, 0, 0);
    bandVB.position.y = K.CB[1];
    bandVB.scale.y = K.SIDE_Y0 - s - K.CB[1];
    bandHB.position.x = K.BOT_X1 - s;
    bandHB.scale.x = K.CB[0] - (K.BOT_X1 - s);
    bandVT.position.y = K.SIDE_Y1 - s;
    bandVT.scale.y = K.CT[1] - (K.SIDE_Y1 - s);
    bandHT.position.x = K.TOP_X1 + s;
    bandHT.scale.x = K.CT[0] - (K.TOP_X1 + s);
    STUD_Q.forEach((q, i) => {
      const pb = K.bandPoint('b', q + s);
      studsB[i]!.position.set(pb[0], pb[1], 0);
      const pt = K.bandPoint('t', q - s);
      studsT[i]!.position.set(pt[0], pt[1], 0);
    });
    // 「잠금 핀의 조합」「두 가지 도는 축」: 앞쪽 창짝 테·덮개판을 비치게
    const ghost = stage !== 0;
    sashFrame.material = ghost ? matSashGhost : matSash;
    facePlates.material = ghost ? matPlateGhost : matPlate;
    cornerDrives.material = ghost ? matCornerGhost : matCorner;
    pinSlots.material = ghost ? matSlotGhost : matSlot;
    for (const o of [sashFrame, facePlates, cornerDrives]) {
      o.castShadow = !ghost;
      o.receiveShadow = !ghost; // 비치는 면에 그림자가 얼룩으로 찍히지 않게
    }
    pinSlots.receiveShadow = !ghost;
    sashOutline.visible = ghost;
    const xs = K.sliderX(cur.tau);
    slider.position.x = xs;
    // 위 팔: F → 미끄럼쇠의 세계 점(창짝 (xs, 3.12, .045))
    const sp = K.sashToWorld([xs, 3.12, 0.045], cur.omega, cur.tau);
    dirArm.set(sp[0] - K.STAY_F[0], sp[1] - K.STAY_F[1], sp[2] - K.STAY_F[2]).normalize();
    qArm.setFromUnitVectors(X1, dirArm);
    armG.quaternion.copy(qArm);

    // 축 표시
    const turnOn = K.isTurnPos(cur.h) && cur.tau < 0.01;
    const tiltOn = K.isTiltPos(cur.h) && cur.omega < 0.01;
    // 쓰지 않는 축은 옅고 가늘게. 다른 쪽으로 열려 있을 때는 창짝 위에 겹쳐 보여 헷갈리므로 숨긴다
    turnAxis.visible = stage === 2 && cur.tau < 0.01;
    tiltAxis.visible = stage === 2 && cur.omega < 0.01;
    turnAxis.material = turnOn ? matTurnOn : matTurnOff;
    tiltAxis.material = tiltOn ? matTiltOn : matTiltOff;
    turnAxis.scale.set(turnOn ? 1 : 0.6, 1, turnOn ? 1 : 0.6);
    tiltAxis.scale.set(1, tiltOn ? 1 : 0.6, tiltOn ? 1 : 0.6);

    // 손의 힘
    const [tx, ty] = K.handleTip(cur.h);
    handTurn.grp.visible = cur.dh !== 0;
    if (cur.dh !== 0) {
      const a = cur.h * DEG;
      const dx = -Math.cos(a) * cur.dh;
      const dy = Math.sin(a) * cur.dh;
      handTurn.grp.position.set(tx, ty, 0.14);
      handTurn.grp.rotation.set(0, 0, Math.atan2(dy, dx));
    }
    handPull.grp.visible = cur.dOpen !== 0;
    if (cur.dOpen > 0) {
      // 당김: 손잡이 끝에서 방 안쪽(+z)으로
      handPull.grp.position.set(tx, ty, 0.155);
      handPull.grp.rotation.set(0, -Math.PI / 2, 0);
    } else if (cur.dOpen < 0) {
      // 밂: 방 안쪽에서 손잡이 끝으로(−z)
      handPull.grp.position.set(tx, ty, 0.155 + 0.3);
      handPull.grp.rotation.set(0, Math.PI / 2, 0);
    }

    g.updateMatrixWorld(true);
    for (const { w, def } of wraps) {
      const vis = def.stage === stage && (def.when === undefined || def.when());
      if (vis) {
        const p = def.pos();
        w.position.set(p[0], p[1], p[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // 정지 중 조작: 곧장 마지막 자세(재생 중이면 닫기 → 돌리기 → 열기 차례로 닿을 자세)
  const settleNow = (): void => {
    const r = K.settle(hReq, openReq);
    man.h = r.h;
    man.omega = r.omega;
    man.tau = r.tau;
    act = 'hold';
    mdh = 0;
    mdo = 0;
  };
  // 정지 단추를 누른 직후(마지막 update 뒤 250ms 안)의 조작, 조작 직후의 정지도 정지 중 조작이 되게:
  // 마지막 자세에 닿을 때까지 300ms 마다 보고, update 가 250ms 넘게 오지 않았으면 곧장 놓는다
  const armTimer = (): void => {
    if (pendingTimer !== null) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (!manual) return;
      if (performance.now() - lastUpd > 250) {
        if (returning) {
          returning = false;
          manual = false;
        } else settleNow();
        apply();
      } else if (returning || !K.atTarget(man, hReq, openReq)) armTimer();
    }, 300);
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'handle' && id !== 'open') return;
    if (!manual || returning) {
      // 자동에서 조작으로: 지금 자세에서 이어 간다
      readState();
      man.h = cur.h;
      man.omega = cur.omega;
      man.tau = cur.tau;
      manual = true;
      returning = false;
    }
    if (id === 'handle') hReq = Math.round(K.clamp(v, 0, 180) / 90) * 90;
    else openReq = K.clamp(v, 0, 100);
    if (stopped()) settleNow();
    else armTimer();
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const h = cur.h;
    const s = K.rodOf(h);
    let hTxt: string;
    if (h < 0.5) hTxt = '아래(잠금)';
    else if (Math.abs(h - 90) < 0.5) hTxt = '옆(옆 열기)';
    else if (h > 179.5) hTxt = '위(기울이기)';
    else hTxt = `돌리는 중 ${h.toFixed(0)}°`;
    out.push({ label: '손잡이', value: hTxt });
    out.push({ label: '막대가 움직인 거리', value: s.toFixed(3) });
    out.push({ label: '옆 잠금 핀 둘', value: K.sideLocked(s) ? '걸림' : '풀림' });
    out.push({ label: '아래 기울임 받침', value: K.bottomEngaged(s) ? '걸림' : '풀림' });
    out.push({ label: '위 팔 잠금', value: K.topEngaged(s) ? '걸림' : '풀림' });
    let oTxt = '닫힘';
    if (cur.omega > 0.05) oTxt = `옆으로 ${cur.omega.toFixed(0)}°`;
    else if (cur.tau > 0.05) oTxt = `위가 안으로 ${cur.tau.toFixed(1)}°`;
    out.push({ label: '열린 각', value: oTxt });
    let now: string;
    if (cur.phase === 'manual') {
      if (returning) now = act === 'closeFirst' ? '먼저 창을 닫고 자동 움직임으로 돌아가요' : '자동 움직임으로 돌아가는 중';
      else if (act === 'closeFirst') now = '먼저 창을 닫아요(열린 채로는 손잡이가 안 돌아가요)';
      else if (act === 'turn') now = '닫힌 창에서 손잡이를 돌려요';
      else if (act === 'open') now = K.isTiltPos(man.h) ? '위쪽을 안으로 기울여요' : '옆으로 열어요';
      else if (act === 'close') now = '창을 닫아요';
      else if (hReq === 0 && openReq > 0 && Math.abs(man.h) < 0.5) now = '잠겨 있어 열리지 않아요';
      else now = '손으로 조작';
    } else {
      const P: Record<K.Phase, string> = { locked: '잠김', turnHandle: '손잡이를 돌림', opening: '옆으로 엶', closing: '닫음', tilting: '기울임', tiltClosing: '닫음' };
      now = P[cur.phase];
    }
    out.push({ label: '지금', value: now });
    const principle = [
      '손잡이 각도 하나로 잠금·옆 열기·기울이기를 골라요. 손잡이가 창짝 둘레의 막대를 밀어 핀들의 자리가 한꺼번에 바뀌어요.',
      '손잡이의 기어가 막대를 밀고, 막대가 모서리를 돌아 핀 넷을 함께 움직여요. 아래: 옆 핀이 받침쇠에 걸려 잠겨요. 옆: 옆 핀이 빠지고 위 팔이 창에 묶여 옆으로 열려요. 위: 아래 핀이 기울임 받침에 걸리고 위 팔이 풀려 위쪽만 기울어요.',
      '옆으로 열 때는 위 팔 끝과 아래 모서리 경첩을 잇는 세로 축, 기울일 때는 아래 모서리 경첩과 기울임 받침을 잇는 가로 축으로 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({
      label: '색과 화살표',
      value:
        stage === 2
          ? '청록 점선 = 옆으로 여는 축, 자홍 점선 = 기울이는 축(지금 쓰는 축이 진하고 굵어요. 한쪽으로 열려 있는 동안 다른 축은 창짝에 겹쳐 헷갈리므로 숨겨요). 보라 화살표 = 손이 손잡이를 돌리거나 창을 당기고 미는 힘. 창짝 테는 속의 막대가 보이게 비치게 그렸어요.'
          : stage === 1
            ? '주황 = 막대에 붙어 함께 움직이는 잠금 핀, 파랑 = 문틀에 고정된 받침쇠, 노랑 = 손잡이 기어, 짙은 회색 = 구동 막대, 밝은 회색 띠 = 모서리 돌림쇠(검은 점이 띠와 함께 미끄러져요). 창짝 테와 덮개판은 속이 보이게 비치게 그렸어요. 보라 화살표 = 손이 손잡이를 돌리거나 창을 당기고 미는 힘.'
            : '주황 = 창짝과 함께 움직이는 잠금 핀, 파랑 = 문틀에 고정된 받침쇠. 보라 화살표 = 손이 손잡이를 돌리거나 창을 당기고 미는 힘.'
    });
    out.push({ label: '메모', value: '핀과 받침쇠, 막대가 움직이는 거리를 약 4배 크게, 핀 수를 넷으로 줄였어요. 실제 기어와 막대는 창짝 테 속 홈에 있어 보이지 않아요. 「잠금 핀의 조합」「두 가지 도는 축」에서는 창짝 테와 덮개판을 비치게 해 속을 보여요.' });
    out.push({ label: '메모', value: '손잡이를 위로 돌리면 기어가 오른쪽 막대를 아래로 밀어요. 막대 끝의 휘는 띠가 모서리를 돌아 아래 막대는 경첩 쪽으로, 위 막대는 손잡이 쪽으로 움직여요.' });
    out.push({ label: '메모', value: '실제 창은 열린 채로는 손잡이가 돌아가지 않아요(잘못 조작 막는 장치, 그리지 않음). 그래서 열린 채 다른 손잡이 자리를 고르면 창을 먼저 닫고 손잡이를 돌린 뒤 다시 열어요. 고무 패킹은 뺐고, 위 팔은 한 막대로 줄였어요(실제는 가위처럼 접혀요). 유리는 비치지 않게 옅은 하늘색으로 칠했어요.' });
    out.push({ label: '메모', value: '핀의 수와 자리, 손잡이 순서는 제품마다 달라요. 기울어지는 각(10°)과 옆으로 여는 각(35°)은 모형 값이에요.' });
    return out;
  };

  const VIEW0 = { pos: [2.4, 2.3, 3.9] as [number, number, number], target: [0, 1.85, 0.35] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '손잡이 세 자리', hint: '손잡이 아래는 잠김, 옆은 옆으로 열기, 위는 기울이기예요. 손잡이를 돌릴 때마다 핀이 움직여요.', view: VIEW0 },
      { id: 'pins', label: '잠금 핀의 조합', hint: '주황 핀이 파란 받침쇠의 턱 뒤에 있으면 걸린 거예요. 손잡이의 기어가 막대를 밀고, 막대가 모서리를 돌아 핀 넷을 함께 움직여요.', view: { pos: [2.35, 1.5, 2.25], target: [0.72, 1.32, 0.08] } },
      { id: 'axes', label: '두 가지 도는 축', hint: '옆으로 열 때는 청록 세로 축, 기울일 때는 자홍 가로 축으로 돌아요. 두 축은 왼쪽 아래 모서리 경첩에서 만나요.', view: { pos: [-2.45, 2.75, 4.0], target: [-0.2, 1.95, 0.2] } }
    ],
    setStage,
    controls: [
      { id: 'handle', label: '손잡이 각도(0 아래 · 90 옆 · 180 위)', min: 0, max: 180, step: 90, value: 0, unit: '°' },
      { id: 'open', label: '창열기 정도(0 닫힘 · 100 끝까지)', min: 0, max: 100, step: 10, value: 0, unit: '%' }
    ],
    presets: [
      { label: '잠금', values: { handle: 0, open: 0 } },
      { label: '옆 열기', values: { handle: 90, open: 100 } },
      { label: '기울이기', values: { handle: 180, open: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || returning) return;
      hReq = 0;
      openReq = 0;
      if (stopped()) {
        manual = false;
        mdh = 0;
        mdo = 0;
      } else {
        returning = true;
        armTimer();
      }
      apply();
    },
    isManual: () => manual && !returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (manual) {
        const step = Math.abs(dt * speed);
        const prev = { h: man.h, omega: man.omega, tau: man.tau };
        let r: K.ManState & { act: K.ManAct };
        if (returning) {
          const a = K.autoAt(tm);
          r = K.stepMan(man, a.h, 0, step, { omega: a.omega, tau: a.tau });
          if (Math.abs(r.h - a.h) < 0.5 && Math.abs(r.omega - a.omega) < 0.2 && Math.abs(r.tau - a.tau) < 0.05) {
            manual = false;
            returning = false;
          }
        } else r = K.stepMan(man, hReq, openReq, step);
        man.h = r.h;
        man.omega = r.omega;
        man.tau = r.tau;
        act = r.act;
        const eps = 1e-4;
        mdh = man.h > prev.h + eps ? 1 : man.h < prev.h - eps ? -1 : 0;
        const op = man.omega + man.tau;
        const opPrev = prev.omega + prev.tau;
        mdo = op > opPrev + eps ? 1 : op < opPrev - eps ? -1 : 0;
      }
      apply();
    },
    view: VIEW0,
    dispose(): void {
      if (pendingTimer !== null) clearTimeout(pendingTimer);
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
