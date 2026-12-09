// 146 낚시 릴의 풀림 조절 — 조임 손잡이가 용수철로 실패 속 판 묶음을 눌러 마찰을 만들고,
// 물고기가 그보다 세게 당길 때만 실패가 미끄러져 돌며 줄이 풀린다. 줄에 걸리는 힘은 풀림 힘을 넘지 않는다.
// 설계표 docs/modern100-sheets/146.md · 식은 kit/k146.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 12-10: 조작 「줄걸이 철사」 — 젖히면 줄 걸이(철사 + 줄 걸이 바퀴)가 경첩 축으로 실패 앞쪽을 넘어가고,
// 줄은 실패 앞 끝을 넘어 고리처럼 벗겨져 나간다(실패는 돌지 않음). 「줄이 풀리는 힘」 단계에서만 젖힌다.
// 좌표: 세계. 실패 축은 y 1.25, z 0 의 x 방향 직선. 축 둘레 부품은 axisG(원점 (0, 1.25, 0)) 안에서 y·z 가 축 기준이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, circlePts, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, annularSector, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo, splitZ } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k146';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const AY = K.AX_Y;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도우미(축 기준: y·z 는 축에서 잰다) ─────────────
/** (r, x) 프로파일을 x 축 둘레로 */
function xLathe(profile: V2[], segs = 64): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2); // 축 y → x
  return g;
}
const xRing = (rIn: number, rOut: number, x0: number, x1: number, segs = 64): THREE.BufferGeometry =>
  xLathe(
    [
      [rIn, x0],
      [rOut, x0],
      [rOut, x1],
      [rIn, x1],
      [rIn, x0]
    ],
    segs
  );
const xRod = (r: number, x0: number, x1: number, segs = 48): THREE.BufferGeometry => xLathe(rodProfile(r, x0, x1), segs);
/** 모양(x → 세계 z, y → 세계 y)을 x0~x1 로 곧게 뽑는다 */
function xPrism(shape: THREE.Shape, x0: number, x1: number, segs = 48, yc = 0): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, segs);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, yc, 0);
  return g;
}
/** 납작한 면이 둘 있는 원: 반지름 r, y ±h 를 깎음 */
function flatDiscPts(r: number, h: number, n = 24): V2[] {
  const a = Math.asin(h / r);
  const pts: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const p = -a + (2 * a * k) / n;
    pts.push([r * Math.cos(p), r * Math.sin(p)]);
  }
  for (let k = 0; k <= n; k++) {
    const p = Math.PI - a + (2 * a * k) / n;
    pts.push([r * Math.cos(p), r * Math.sin(p)]);
  }
  return pts;
}
/** 서 있는 판: 바깥 r .15, 구멍 = 축의 납작한 면에 맞춘 모양 */
function standingShape(): THREE.Shape {
  const s = shapeFrom(circlePts(0.15, 72));
  s.holes.push(pathFrom(flatDiscPts(0.052, 0.037)));
  return s;
}
/** 도는 판: 바깥 r .15, 위·아래로 귀(반지름 .175, 폭 .044), 둥근 구멍 r .07 */
function turningShape(): THREE.Shape {
  const R = 0.15;
  const E = 0.175;
  const hw = 0.022;
  const ae = Math.asin(hw / R);
  const yc = Math.sqrt(R * R - hw * hw);
  const pts: V2[] = [];
  const arc = (a0: number, a1: number, n: number): void => {
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
  };
  arc(-Math.PI / 2 + ae, Math.PI / 2 - ae, 28);
  pts.push([hw, E], [-hw, E]);
  arc(Math.PI / 2 + ae, (3 * Math.PI) / 2 - ae, 28);
  pts.push([-hw, -E], [hw, -E]);
  void yc;
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.07));
  return s;
}
/** 실패 앞 통의 안벽: 반지름 .16 원에 위·아래 홈(폭 .05, 바닥 .18) */
function notchedHole(): THREE.Path {
  const r = 0.16;
  const hw = 0.025;
  const a = Math.asin(hw / r);
  const pts: V2[] = [];
  const arc = (a0: number, a1: number, n: number): void => {
    for (let k = 0; k <= n; k++) {
      const p = a0 + ((a1 - a0) * k) / n;
      pts.push([r * Math.cos(p), r * Math.sin(p)]);
    }
  };
  const yIn = Math.sqrt(r * r - hw * hw);
  arc(-Math.PI / 2 + a, Math.PI / 2 - a, 30);
  pts.push([hw, 0.18], [-hw, 0.18], [-hw, yIn]);
  arc(Math.PI / 2 + a, (3 * Math.PI) / 2 - a, 30);
  pts.push([-hw, -yIn], [-hw, -0.18], [hw, -0.18]);
  return pathFrom(pts);
}
/** 조임 손잡이 뚜껑: 바깥 r .19, 둘레에 홈 12개(폭 .03, 깊이 .01), 안은 나사 구멍 r .0505 */
function capShape(): THREE.Shape {
  const R = 0.19;
  const hw = 0.015;
  const ah = Math.asin(hw / R);
  const pts: V2[] = [];
  for (let k = 0; k < 12; k++) {
    const c = (15 + 30 * k) * DEG;
    const a0 = c - ah;
    const a1 = c + ah;
    const next = (15 + 30 * (k + 1)) * DEG - ah;
    pts.push([R * Math.cos(a0) * 0.9473, R * Math.sin(a0) * 0.9473], [R * Math.cos(a1) * 0.9473, R * Math.sin(a1) * 0.9473]);
    for (let j = 1; j <= 3; j++) {
      const p = a1 + ((next - a1) * j) / 4;
      pts.push([R * Math.cos(p), R * Math.sin(p)]);
    }
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.0505));
  return s;
}

/** 두 점 사이를 이은 가는 관(마디마다 둥글게) */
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

/** 나선 돌기(나사산): x0 → x1, 피치 .02, 중심선 반지름 rc, 관 r */
class HelixCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly x0: number,
    private readonly x1: number,
    private readonly rc: number,
    private readonly turns: number
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const a = 2 * Math.PI * this.turns * t;
    return target.set(this.x0 + (this.x1 - this.x0) * t, this.rc * Math.cos(a), this.rc * Math.sin(a));
  }
}

/** 꺾은선 길(길이로 매긴)을 곡선으로 — TubeGeometry 용 */
class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private readonly pp: K.V3 = [0, 0, 0];
  private readonly pd: K.V3 = [0, 1, 0];
  constructor(private readonly p: K.Path) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    K.pathAt(this.p, t * this.p.len, this.pp, this.pd);
    return target.set(this.pp[0], this.pp[1], this.pp[2]);
  }
}
/** 줄 표시의 최대 개수(젖혔을 때 길이 길어진 줄까지) */
const MAX_MARKS = 22;

/** 축 x 방향 단면 도형(x0~x1, r0~r1)을 위·아래(z = 0 단면) 두 장으로 — 잘린 면(+z 를 보는) */
function capPolys(outline: [number, number][]): THREE.BufferGeometry {
  const top: V2[] = outline.map(([x, r]) => [x, r]);
  const bot: V2[] = outline.map(([x, r]) => [x, -r]).reverse() as V2[];
  const mk = (p: V2[]): THREE.BufferGeometry => {
    const g = new THREE.ShapeGeometry(shapeFrom(p));
    return g;
  };
  return merge([mk(top), mk(bot)]);
}
const rectOutline = (x0: number, x1: number, r0: number, r1: number): [number, number][] => [
  [x0, r0],
  [x1, r0],
  [x1, r1],
  [x0, r1]
];

// ───────────── 화살표(+x 방향, 길이를 바꿀 수 있다. 깊이 검사를 끄고 나중에 그린다) ─────────────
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
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
  still?: boolean;
  /** 자리가 당기는 힘에 따라 바뀐다 */
  dyn?: boolean;
}

const PEACH = 0xf2c79b;
const ROD_Y = 1.95;
/** 대의 반지름(x) */
const rodR = (x: number): number => (x <= -0.75 ? 0.06 : 0.045 - (0.025 * (x + 0.75)) / 2.8);

export default function buildD146(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matRod = paint(0x27313a);
  const matCork = paint(0xc9a46a, { roughness: 0.8, metalness: 0 });
  const matRest = paint(0x9aa6b0);
  const matGuide = paint(0x7d8a96);
  const matBody = paint(0x4d5a64);
  const matHandle = paint(0x3a4550);
  const matRotor = paint(0x7d8a96);
  const matSteel = steel({ color: 0xb8c2ca });
  const matCollar = paint(0x9aa6b0);
  const matSpool = paint(0x2f7fd8);
  const matLinePack = paint(0xc8e04a, { roughness: 0.7, metalness: 0 });
  const matDot = paint(0xffffff, { roughness: 0.5, metalness: 0 });
  const matFric = paint(0x5b3a2e, { roughness: 0.85, metalness: 0 });
  const matStand = paint(0xf08c1e);
  const matTurn = paint(0x4a93e6);
  const matKnob = paint(0x3a4550);
  const matSpringCol = 0x3fae5a;
  const matLine = paint(0xc8e04a, { roughness: 0.6, metalness: 0 });
  const matMark = paint(0x3d6b1e, { roughness: 0.7, metalness: 0 });
  const dbl = (m: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial => {
    m.side = THREE.DoubleSide;
    return m;
  };
  const capPeach = dbl(paint(PEACH, { roughness: 0.8, metalness: 0 }));
  const capLine = dbl(paint(0xc8e04a, { roughness: 0.8, metalness: 0 }));
  const capFric = dbl(paint(0x5b3a2e, { roughness: 0.85, metalness: 0 }));
  const capStand = dbl(paint(0xf08c1e));
  const capTurn = dbl(paint(0x4a93e6));

  // ───────────── 대와 받침 ─────────────
  g.add(named(mesh(cylGeo('x', 0.06, -1.85, -0.75, ROD_Y, 0, 32), matCork), 'rodGrip'));
  g.add(named(mesh(cylGeo('x', 0.045, -0.75, 2.05, ROD_Y, 0, 32, 0.02), matRod), 'rod'));
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const x of [-1.3, 1.3]) {
      const ri = rodR(x);
      if (x < 0) parts.push(cylGeo('y', 0.035, 0.18, ROD_Y - ri, x, 0, 24));
      else {
        // 오른쪽 받침은 줄(z 0)이 지나가므로 기둥을 뒤(−z)에 세우고 짧은 팔로 대 밑을 받친다
        parts.push(cylGeo('y', 0.035, 0.18, ROD_Y - ri - 0.026, x, -0.14, 24));
        parts.push(boxGeo(x - 0.015, x + 0.015, ROD_Y - ri - 0.048, ROD_Y - ri - 0.016, -0.14 - 0.035, 0));
      }
      const u = xPrism(
        (() => {
          const s = annularSector(ri, ri + 0.016, Math.PI, 2 * Math.PI);
          return s;
        })(),
        x - 0.015,
        x + 0.015,
        32,
        ROD_Y
      );
      parts.push(u);
    }
    g.add(named(mesh(merge(parts), matRest), 'rodRests'));
  }
  // 줄 고리 셋(관 r .008, 고리 면은 x 에 수직)
  {
    const parts: THREE.BufferGeometry[] = [];
    const ring = (x: number, y: number, R: number): void => {
      const t = new THREE.TorusGeometry(R, 0.008, 10, 40);
      t.rotateY(Math.PI / 2);
      t.translate(x, y, 0);
      parts.push(t);
    };
    ring(K.G1[0], K.G1[1], 0.07);
    ring(K.G2[0], K.G2[1], 0.04);
    ring(K.TIP_RING[0], K.TIP_RING[1], 0.025);
    parts.push(cylGeo('y', 0.008, K.G1[1] + 0.07, ROD_Y - rodR(K.G1[0]), K.G1[0], 0, 12));
    parts.push(cylGeo('y', 0.008, K.G2[1] + 0.04, ROD_Y - rodR(K.G2[0]), K.G2[0], 0, 12));
    g.add(named(mesh(merge(parts), matGuide), 'guides'));
  }

  // ───────────── 릴 발과 몸통 ─────────────
  g.add(named(mesh(merge([boxGeo(-0.45, -0.15, 1.884, 1.91, -0.05, 0.05), boxGeo(-0.36, -0.24, 1.55, 1.884, -0.04, 0.04)]), matBody), 'reelFoot'));
  g.add(named(mesh(rboxGeo(-0.58, -0.02, 0.95, 1.55, -0.17, 0.17, 0.06, 0.008), matBody), 'body'));

  // 감는 손잡이(−z 쪽, 겉모습만 — 돌지 않는다)
  {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(cylGeo('z', 0.03, -0.25, -0.17, -0.3, 1.25, 24));
    parts.push(boxGeo(-0.325, -0.275, 0.98, 1.25, -0.27, -0.25));
    parts.push(cylGeo('z', 0.05, -0.37, -0.27, -0.3, 0.98, 32));
    g.add(named(mesh(merge(parts), matHandle), 'windHandle'));
  }

  // ───────────── 축 기준 그룹 ─────────────
  const axisG = named(new THREE.Group(), 'axisG');
  axisG.position.set(0, AY, 0);
  g.add(axisG);

  // 회전 머리(움직이지 않는다): 컵 + 위·아래 팔 + 경첩 핀. 줄 걸이(철사 + 줄 걸이 바퀴)는 경첩 축으로 젖혀진다
  const bailG = named(new THREE.Group(), 'bailG');
  bailG.position.set(K.BAIL_X, 0, 0);
  axisG.add(bailG);
  {
    const cup = xLathe(
      [
        [0.05, -0.02],
        [0.23, -0.02],
        [0.23, 0.24],
        [0.2, 0.24],
        [0.2, 0],
        [0.05, 0],
        [0.05, -0.02]
      ],
      64
    );
    const arms: THREE.BufferGeometry[] = [cup];
    arms.push(boxGeo(0, 0.1, 0.23, 0.33, -0.03, 0.03), boxGeo(0, 0.36, 0.33, 0.38, -0.03, 0.03)); // 위 팔
    arms.push(boxGeo(0, 0.1, -0.33, -0.23, -0.03, 0.03), boxGeo(0, 0.44, -0.38, -0.33, -0.03, 0.03)); // 아래 팔(끝이 철사 끝 경첩에 닿도록 .44)
    // 위 팔 끝 아래의 경첩 받침: 팔 끝 밑 덩이 + 앞으로 뻗은 받침판(줄 걸이 바퀴보다 낮아 바퀴가 돌아도 닿지 않음)
    arms.push(boxGeo(0.33, 0.36, 0.3, 0.33, -0.02, 0.02), boxGeo(0.33, 0.45, 0.3, 0.315, -0.02, 0.02));
    axisG.add(named(mesh(merge(arms), matRotor), 'rotor'));
    // 경첩 핀(회전 머리에 붙음): 위는 받침판에서 철사 끝을 지나 바퀴 높이까지(줄 걸이 바퀴 위를 지나는 줄보다 낮게)
    axisG.add(named(mesh(cylGeo('y', 0.006, 0.3, 0.377, K.BAIL_X, 0, 16), matSteel), 'bailPin'));
    // 줄 걸이(경첩 기준 좌표): 줄 걸이 바퀴 + 철사. 철사 양 끝이 경첩 축 위에 있다
    // 바퀴 x .37~.43(뒤끝이 위 팔 끝 .36 과 .01 떨어져, 젖힐 때 모서리가 팔 끝을 스치지 않음)
    bailG.add(named(mesh(cylGeo('x', K.ROLLER_R, 0.37 - K.BAIL_X, 0.43 - K.BAIL_X, K.ROLLER_Y - AY, 0, 24), matSteel), 'roller'));
    const pts: K.V3[] = [];
    for (let k = 0; k <= 40; k++) pts.push(K.bailPoint((Math.PI * k) / 40));
    bailG.add(named(mesh(tubeGeo(pts, 0.012), matSteel), 'bail'));
  }

  // 실패 축(고정): 둥근 부분 · 납작한 부분 · 나사
  {
    const parts: THREE.BufferGeometry[] = [xRod(0.05, -0.02, 0.45, 48), xPrism(shapeFrom(flatDiscPts(0.05, 0.035, 20)), 0.45, 0.6, 24), xRod(0.045, 0.6, 0.76, 32)];
    parts.push(new THREE.TubeGeometry(new HelixCurve(0.6, 0.76, 0.045, 8), 8 * 14, 0.005, 6, false));
    axisG.add(named(mesh(merge(parts), matSteel), 'shaft'));
  }
  axisG.add(named(mesh(xRing(0.05, 0.09, 0.22, 0.26, 40), matCollar), 'collar'));

  // ───────────── 판 묶음 모양(온전한 것과 반쪽이 같은 식) ─────────────
  const geoF = (x0: number, x1: number): THREE.BufferGeometry => xRing(0.055, 0.145, x0, x1, 56);
  const geoStand = (x0: number, x1: number): THREE.BufferGeometry => xPrism(standingShape(), x0, x1, 48);
  const geoTurn = (): THREE.BufferGeometry => xPrism(turningShape(), 0.52, 0.53, 48);
  const geoSpool = (): THREE.BufferGeometry => {
    const rear = xLathe(
      [
        [0.055, 0.26],
        [0.3, 0.26],
        [0.3, 0.3],
        [0.2, 0.3],
        [0.2, 0.48],
        [0.055, 0.48],
        [0.055, 0.26]
      ],
      72
    );
    const tubeS = shapeFrom(circlePts(0.2, 72));
    tubeS.holes.push(notchedHole());
    const rimS = shapeFrom(circlePts(0.3, 72));
    rimS.holes.push(notchedHole());
    return merge([rear, xPrism(tubeS, 0.48, 0.64, 48), xPrism(rimS, 0.64, 0.7, 48)]);
  };
  const geoPack = (): THREE.BufferGeometry => xRing(0.2, 0.25, 0.3, 0.64, 72);
  /** 「귀와 납작한 면」 단계용: 앞 통·앞 테·감긴 줄을 판 묶음 높이(x .53, 도는 판 앞면)에서 잘라 낸 실패.
   *  축에 수직으로 잘라서 돌아도 모양이 같고, 홈과 귀는 함께 돈다. */
  const CUT_X = 0.53;
  const geoSpoolCut = (): THREE.BufferGeometry => {
    const rear = xLathe(
      [
        [0.055, 0.26],
        [0.3, 0.26],
        [0.3, 0.3],
        [0.2, 0.3],
        [0.2, 0.48],
        [0.055, 0.48],
        [0.055, 0.26]
      ],
      72
    );
    const tubeS = shapeFrom(circlePts(0.2, 72));
    tubeS.holes.push(notchedHole());
    return merge([rear, xPrism(tubeS, 0.48, CUT_X, 48)]);
  };
  /** 축에 수직인 잘린 면(x 고정, 양면) */
  const xFace = (shape: THREE.Shape, x: number): THREE.BufferGeometry => {
    const gF = new THREE.ShapeGeometry(shape, 48);
    gF.rotateY(-Math.PI / 2);
    gF.translate(x, 0, 0);
    return gF;
  };
  const geoKnob = (): THREE.BufferGeometry => {
    const sleeve = xRing(0.0505, 0.12, 0.68, 0.78, 48);
    const ring = xPrism(capShape(), 0.78, 0.83, 24);
    const face = xRod(0.18, 0.83, 0.84, 48);
    return merge([sleeve, ring, face]);
  };
  const frontOf = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    const s = splitZ(geo);
    return s.far ?? geo;
  };

  // ───────────── 실패 묶음(온전한 것, rotation.x = θ) ─────────────
  const fullG = named(new THREE.Group(), 'fullG');
  axisG.add(fullG);
  const spoolG = named(new THREE.Group(), 'spoolG');
  fullG.add(spoolG);
  spoolG.add(named(mesh(geoSpool(), matSpool), 'spool'));
  spoolG.add(named(mesh(geoPack(), matLinePack), 'linePack'));
  spoolG.add(named(mesh(geoTurn(), matTurn), 'turnPlate'));
  // 「귀와 납작한 면」 단계: 앞을 잘라 낸 실패(귀가 실패 홈에 낀 모습이 앞 테에 가리지 않게)
  const cutSpool = named(mesh(geoSpoolCut(), matSpool), 'spoolCut');
  const cutPack = named(mesh(xRing(0.2, 0.25, 0.3, CUT_X, 72), matLinePack), 'linePackCut');
  const cutFaces = named(new THREE.Group(), 'spoolCutFaces');
  {
    const tubeS = shapeFrom(circlePts(0.2, 72));
    tubeS.holes.push(notchedHole());
    const packS = shapeFrom(circlePts(0.25, 72));
    packS.holes.push(circlePath(0, 0, 0.2));
    cutFaces.add(named(mesh(xFace(tubeS, CUT_X + 0.002), capPeach), 'spoolCutFace'));
    cutFaces.add(named(mesh(xFace(packS, CUT_X + 0.002), capLine), 'packCutFace'));
  }
  spoolG.add(cutSpool, cutPack, cutFaces);
  const spoolFull = spoolG.getObjectByName('spool')!;
  const packFull = spoolG.getObjectByName('linePack')!;
  const dotGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.004, 14);
  dotGeo.rotateZ(-Math.PI / 2);
  const fullDots: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const d = named(mesh(dotGeo, matDot), `lipDot${k}`);
    d.castShadow = false;
    d.position.set(0.702, 0.27 * Math.cos(k * 60 * DEG), 0.27 * Math.sin(k * 60 * DEG));
    spoolG.add(d);
    fullDots.push(d);
  }
  // 서 있는 판과 마찰판(실패와 돌지 않는다)
  const standG = named(new THREE.Group(), 'standG');
  fullG.add(standG);
  standG.add(named(mesh(geoF(0.48, 0.495), matFric), 'fricF3'));
  standG.add(named(mesh(geoStand(0.495, 0.505), matStand), 'standW3'));
  standG.add(named(mesh(geoF(0.505, 0.52), matFric), 'fricF2'));
  standG.add(named(mesh(geoF(0.53, 0.545), matFric), 'fricF1'));
  standG.add(named(mesh(geoStand(0.545, 0.555), matStand), 'standW1'));

  // ───────────── 반쪽 묶음(1단계, 움직이지 않는다) ─────────────
  const halfG = named(new THREE.Group(), 'halfG');
  axisG.add(halfG);
  halfG.add(named(mesh(frontOf(geoSpool()), matSpool), 'halfSpool'));
  halfG.add(named(mesh(frontOf(geoPack()), matLinePack), 'halfPack'));
  halfG.add(named(mesh(frontOf(geoTurn()), matTurn), 'halfTurn'));
  halfG.add(named(mesh(merge([frontOf(geoF(0.48, 0.495)), frontOf(geoF(0.505, 0.52)), frontOf(geoF(0.53, 0.545))]), matFric), 'halfFric'));
  halfG.add(named(mesh(merge([frontOf(geoStand(0.495, 0.505)), frontOf(geoStand(0.545, 0.555))]), matStand), 'halfStand'));
  // 잘린 면(z = 0, +z 를 본다)
  {
    const spoolSection: [number, number][] = [
      [0.26, 0.055],
      [0.26, 0.3],
      [0.3, 0.3],
      [0.3, 0.2],
      [0.64, 0.2],
      [0.64, 0.3],
      [0.7, 0.3],
      [0.7, 0.18],
      [0.48, 0.18],
      [0.48, 0.055]
    ];
    halfG.add(named(mesh(capPolys(spoolSection), capPeach), 'cutSpool'));
    halfG.add(named(mesh(capPolys(rectOutline(0.3, 0.64, 0.2, 0.25)), capLine), 'cutPack'));
    halfG.add(named(mesh(capPolys(rectOutline(0.52, 0.53, 0.07, 0.175)), capTurn), 'cutTurn'));
    halfG.add(
      named(
        mesh(merge([capPolys(rectOutline(0.48, 0.495, 0.055, 0.145)), capPolys(rectOutline(0.505, 0.52, 0.055, 0.145)), capPolys(rectOutline(0.53, 0.545, 0.055, 0.145))]), capFric),
        'cutFric'
      )
    );
    halfG.add(named(mesh(merge([capPolys(rectOutline(0.495, 0.505, 0.037, 0.15)), capPolys(rectOutline(0.545, 0.555, 0.037, 0.15))]), capStand), 'cutStand'));
  }
  const halfDots: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const d = named(mesh(dotGeo, matDot), `halfDot${k}`);
    d.castShadow = false;
    halfG.add(d);
    halfDots.push(d);
  }

  // ───────────── 용수철과 조임 손잡이 ─────────────
  const spring = coilSpring('dragSpring', 4, 0.09, 0.006, matSpringCol);
  spring.group.position.set(0.555, 0, 0);
  axisG.add(spring.group);
  const springEnd = spring.group.getObjectByName('dragSpringEnd') ?? spring.group;

  const slideG = named(new THREE.Group(), 'knobSlide');
  axisG.add(slideG);
  const spinG = named(new THREE.Group(), 'knobSpin');
  slideG.add(spinG);
  spinG.add(named(mesh(geoKnob(), matKnob), 'knob'));
  const knobHalfG = named(new THREE.Group(), 'knobHalf');
  slideG.add(knobHalfG);
  knobHalfG.add(named(mesh(frontOf(geoKnob()), matKnob), 'knobHalfBody'));
  {
    const outline: [number, number][] = [
      [0.68, 0.0505],
      [0.68, 0.12],
      [0.78, 0.12],
      [0.78, 0.19],
      [0.83, 0.19],
      [0.83, 0.18],
      [0.84, 0.18],
      [0.84, 0],
      [0.83, 0],
      [0.83, 0.0505]
    ];
    knobHalfG.add(named(mesh(capPolys(outline), capPeach), 'knobCut'));
  }

  // ───────────── 줄과 줄 표시 ─────────────
  const path = K.makePath(K.linePath());
  const lineMat = matLine;
  const lineFree = named(mesh(tubeGeo(path.pts, 0.006), lineMat), 'lineFree');
  g.add(lineFree);
  // 줄 걸이를 젖혔을 때의 줄: 실패 앞 끝을 넘어 고리처럼 도는 앞부분(벗겨지는 각에 따라 다시 만든다) + G1 뒤의 고정 부분
  const lineOpen = named(new THREE.Mesh(new THREE.BufferGeometry(), lineMat), 'lineOpen');
  lineOpen.castShadow = true;
  g.add(lineOpen);
  const lineOpenTail = named(mesh(tubeGeo(K.openTail(), 0.006), lineMat), 'lineOpenTail');
  g.add(lineOpenTail);
  let openPath: K.Path = path;
  let openPhi = Number.NaN;
  const setOpenLine = (phi: number): void => {
    if (phi === openPhi) return;
    openPhi = phi;
    const head = K.openLinePath(phi);
    const hp = K.makePath(head);
    lineOpen.geometry.dispose();
    lineOpen.geometry = new THREE.TubeGeometry(new PolyCurve(hp), 260, 0.006, 6, false);
    openPath = K.makePath(head.concat(K.openTail().slice(1)));
  };
  const markGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.03, 10);
  const marks: THREE.Mesh[] = [];
  const marksG = named(new THREE.Group(), 'lineMarks'); // 줄 표시를 한데 묶는다(줄을 따라 함께 나간다)
  g.add(marksG);
  for (let i = 0; i < MAX_MARKS; i++) {
    const m = named(mesh(markGeo, matMark), `lineMark${i}`);
    m.castShadow = false;
    marksG.add(m);
    marks.push(m);
  }
  const lineDir = ((): K.V3 => {
    const a = K.TIP_RING;
    const b = K.LINE_END;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
  })();

  // ───────────── 화살표 ─────────────
  const pullArrow = makeArrow('fishPull', 0xe03a2e, 0.3);
  pullArrow.grp.position.set(K.LINE_END[0], K.LINE_END[1], K.LINE_END[2]);
  pullArrow.grp.quaternion.setFromUnitVectors(v3(1, 0, 0), v3(lineDir[0], lineDir[1], lineDir[2]));
  g.add(pullArrow.grp);
  const pressArrows: Arrow[] = [90, 210, 330].map((deg, i) => {
    const a = makeArrow(`springPush${i}`, 0x2fae5a, 0.1);
    a.grp.rotation.y = Math.PI; // −x 방향, 화살 끝이 W1 앞면(x .555)에 닿는다(시작 x 는 apply 에서 길이에 맞춘다)
    a.grp.position.set(0.66, 0.09 * Math.cos(deg * DEG), 0.09 * Math.sin(deg * DEG)); // 용수철 감김 반지름 .09 자리
    axisG.add(a.grp);
    return a;
  });
  const turnArrow = makeArrow('lineTurnForce', 0xe03a2e, 0.2);
  turnArrow.grp.rotation.y = -Math.PI / 2; // +z 방향
  // 감긴 줄 맨 위(r .25 바로 위)에서 실패 둘레 방향으로 — 줄이 실패를 돌리려는 힘과 마찰이 버티는 힘
  const FA: K.V3 = [0.42, 0.265, 0];
  turnArrow.grp.position.set(FA[0], FA[1], FA[2]);
  axisG.add(turnArrow.grp);
  const holdArrow = makeArrow('frictionHold', 0x2f7fd8, 0.2);
  holdArrow.grp.rotation.y = Math.PI / 2; // −z 방향
  holdArrow.grp.position.set(FA[0], FA[1], FA[2]);
  axisG.add(holdArrow.grp);

  // ───────────── 지시선 자리 ─────────────
  const world = g;
  const tipRod = tipMesh('tipRod', world, -1.1, 1.95, 0.06);
  const tipBody = tipMesh('tipBody', world, -0.4, 1.1, 0.17); // body 앞(+z)면
  const tipSpool = tipMesh('tipSpool', axisG, 0.67, -0.29, 0.05);
  const tipRoller = tipMesh('tipRoller', bailG, 0.4 - K.BAIL_X, 0.377, 0); // 바퀴는 줄 걸이와 함께 젖혀진다
  const tipBail = ((): THREE.Mesh => {
    const p = K.bailPoint(20 * DEG); // 실패 위로 보이는 철사 윗부분
    return tipMesh('tipBail', bailG, p[0], p[1], p[2]);
  })();
  const tipPull = tipMesh('tipPull', world, K.LINE_END[0] + lineDir[0] * 0.04, K.LINE_END[1] + lineDir[1] * 0.04, 0.014); // 당김 화살 밑동
  const tipKnob0 = tipMesh('tipKnob0', slideG, 0.8, 0, 0.19);
  const tipKnob1 = tipMesh('tipKnob1', slideG, 0.8, 0.13, 0.002);
  const tipSpring = springEnd;
  const tipW3 = tipMesh('tipW3', axisG, 0.5, -0.1, 0.002);
  const tipW2 = tipMesh('tipW2', axisG, 0.525, -0.16, 0.002);
  const tipF1 = tipMesh('tipF1', axisG, 0.537, 0.1, 0.002);
  const tipShaft = tipMesh('tipShaft', axisG, 0.3, 0, 0.051);
  const tipEar = tipMesh('tipEar', spoolG, CUT_X + 0.002, -0.163, 0.0); // 아래 귀의 앞면(실패 홈 안) — 실패와 함께 돌므로 따라간다
  const tipFlat = tipMesh('tipFlat', axisG, 0.57, 0.036, 0.02);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let f = 0.5; // 조임 손잡이(0~1)
  let pMan: number | null = null; // 손으로 정한 당기는 힘
  let th = 0; // 조작 중(또는 되돌아가는 중)의 실패 각
  let off = 0; // 자동 식에 더하는 값(조작 뒤에도 각이 이어지게)
  let returning = false;
  let retT = 0;
  let fR0 = 0.5;
  let pR0 = 0;
  const RET = 0.6; // 「자동으로 보기」로 돌아가는 시간
  let lastTick = 0;
  let lastTickAt = 0;
  // 줄 걸이: 조작 값(0 닫음 · 1 젖힘), 지금 자세 u(0~1), 줄이 바퀴에서 벗어나 있는지(젖힘이 반을 넘으면)
  let bailTarget = 0;
  let bailU = 0;
  let openE = false;
  let lo = 0; // 젖힌 채 실패 앞으로 벗겨진 줄의 길이(조작 중·되돌아가는 중)
  let offO = 0; // 자동 당김일 때 lOpenAuto 에 더하는 값

  interface Cur {
    f: number;
    P: number;
    D: number;
    T: number;
    v: number;
    th: number;
    open: boolean;
  }
  let cur: Cur = { f: 0.5, P: K.pAuto(0), D: K.dOf(0.5), T: 0, v: 0, th: 0, open: false };
  const isAuto = (): boolean => pMan === null && !returning;
  // 젖힌 동안 실패는 돌지 않는다(각을 th 에 묶어 둔다)
  const thetaNow = (): number => (openE ? th : isAuto() ? K.thetaAuto(tm, f) + off : th);
  const loNow = (): number => (openE && isAuto() ? K.lOpenAuto(tm) + offO : lo);
  /** 이 단계에서 보여 줄 줄 걸이 목표(「줄이 풀리는 힘」 단계에서만 젖힌다) */
  const bailGoal = (): number => (stage === 0 ? bailTarget : 0);
  /** 줄이 바퀴에서 벗어났는지 다시 정하고, 바뀌면 각이 이어지게 맞춘다 */
  const syncOpen = (): void => {
    const want = bailU >= 0.5;
    if (want === openE) return;
    if (want) {
      th = thetaNow();
      openE = true;
      offO = lo - K.lOpenAuto(tm);
    } else {
      lo = loNow();
      openE = false;
      off = th - K.thetaAuto(tm, f);
    }
  };
  const pNow = (): number => {
    if (returning) {
      const u = Math.min(1, retT / RET);
      const e = u * u * (3 - 2 * u);
      return pR0 + (K.pAuto(tm) - pR0) * e;
    }
    return pMan ?? K.pAuto(tm);
  };

  const markQ = new THREE.Quaternion();
  const markP = new THREE.Vector3();
  const pp: K.V3 = [0, 0, 0];
  const pd: K.V3 = [0, 1, 0];
  const Y = v3(0, 1, 0);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagDyn = named(new THREE.Group(), 'tagsDyn');
  g.add(tagDyn);
  const TAGS: TagDef[] = [
    { stage: 0, text: '낚싯대', k: 0.7, pos: () => [-0.85, 2.3, 0.3], tip: tipRod },
    { stage: 0, text: '릴 몸통', k: 0.7, pos: () => [-0.8, 0.8, 0.55], tip: tipBody },
    { stage: 0, text: '실패', k: 0.7, pos: () => [0.3, 0.7, 0.6], tip: tipSpool, still: true },
    { stage: 0, text: '조임 손잡이', k: 0.7, pos: () => [1.15, 1.0, 0.45], tip: tipKnob0, still: true },
    { stage: 0, text: '줄 걸이 바퀴', k: 0.66, pos: () => [0.25, 2.15, 0.4], tip: tipRoller },
    { stage: 0, text: '줄 걸이 철사', k: 0.66, pos: () => [-0.2, 1.72, 0.65], tip: tipBail },
    // 화살 끝을 따라가면 힘이 셀 때 「조임 손잡이」 이름표와 겹친다(390 폭) → 화살 위쪽 옆에 두고 지시선을 화살 밑동에 댄다
    { stage: 0, text: '물고기가 당기는 힘', k: 0.64, pos: () => (cur.P > 0.05 ? [1.62, 1.58, 0.4] : null), tip: tipPull, dyn: true },
    { stage: 1, text: '조임 손잡이', k: 0.52, pos: () => [1.05, 1.62, 0.1], tip: tipKnob1, still: true },
    { stage: 1, text: '누름 용수철', k: 0.5, pos: () => [0.92, 1.05, 0.15], tip: tipSpring },
    { stage: 1, text: '서 있는 판', k: 0.5, pos: () => [0.25, 0.95, 0.2], tip: tipW3 },
    { stage: 1, text: '도는 판', k: 0.5, pos: () => [0.62, 0.82, 0.2], tip: tipW2 },
    { stage: 1, text: '마찰판', k: 0.5, pos: () => [0.2, 1.58, 0.2], tip: tipF1 },
    { stage: 1, text: '실패 축', k: 0.48, pos: () => [-0.05, 1.3, 0.3], tip: tipShaft }, // 아래에 두면 390 폭에서 「서 있는 판」과 겹친다
    { stage: 2, text: '귀와 홈', k: 0.48, pos: () => [0.82, 1.0, 0.3], tip: tipEar },
    { stage: 2, text: '납작한 면', k: 0.48, pos: () => [0.92, 1.2, -0.1], tip: tipFlat },
    // 빨강(+z, 화면 왼쪽)과 파랑(−z, 화면 오른쪽) 이름표는 높이를 달리해 좁은 화면에서도 겹치지 않게 한다
    {
      stage: 2,
      text: '줄이 실패를 돌리려는 힘',
      k: 0.44,
      pos: () => (cur.P > 0.05 ? [FA[0], AY + FA[1] + 0.25, FA[2] + 0.05 * cur.P + 0.02] : null),
      tip: null,
      dyn: true
    },
    {
      stage: 2,
      text: '마찰이 버티는 힘',
      k: 0.44,
      pos: () => (cur.T > 0.05 ? [FA[0], AY + FA[1] + 0.06, FA[2] - 0.05 * cur.T - 0.14] : null),
      tip: null,
      dyn: true
    }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    // 당기는 힘에 따라 자리가 바뀌는 이름표는 따로 묶는다
    (def.dyn === true ? tagDyn : tagRoot).add(w);
    wraps.push({ w, def });
  }
  void tipEar;

  const apply = (): void => {
    const P = pNow();
    const D = K.dOf(f);
    const T = openE ? K.tLineOpen(P) : K.tLine(P, D);
    const v = openE ? K.speedOpen(P) : K.speedOf(P, D);
    const t = thetaNow();
    cur = { f, P, D, T, v, th: t, open: openE };

    // 줄 걸이: 경첩 축(y 방향) 둘레로 실패 앞쪽을 넘어 젖혀진다
    const ub = bailU * bailU * (3 - 2 * bailU);
    bailG.rotation.y = -K.BAIL_OPEN * ub;

    spoolG.rotation.x = t;
    // 조임 손잡이: x 로 −a 이동, 나사 3바퀴
    slideG.position.x = -K.knobIn(f);
    spinG.rotation.x = -2 * Math.PI * 3 * f;
    spring.group.rotation.set(0, 0, 0);
    spring.set(K.springLen(f));

    // 흰 점
    for (let k = 0; k < 6; k++) {
      const a = t + k * 60 * DEG;
      const hy = 0.27 * Math.cos(a);
      const hz = 0.27 * Math.sin(a);
      halfDots[k]!.position.set(0.702, hy, hz);
      halfDots[k]!.visible = stage === 1 && hz <= -0.01;
    }

    // 줄 색과 표시
    lineMat.color.set(T > K.LINE_LIMIT + 1e-6 ? 0xe03a2e : 0xc8e04a);
    // 닫힘: 줄은 줄 걸이 바퀴를 거치고, 실패가 돈 만큼 풀린다. 젖힘: 실패 앞 끝을 넘어 고리처럼 벗겨진 만큼 나간다
    lineFree.visible = !openE;
    lineOpen.visible = openE;
    lineOpenTail.visible = openE;
    let L = t * K.R_WOUND;
    let pth = path;
    if (openE) {
      const l = loNow();
      setOpenLine(K.peelAngle(l));
      L = l;
      pth = openPath;
    }
    for (let i = 0; i < MAX_MARKS; i++) {
      const s = (((L % K.MARK_GAP) + K.MARK_GAP) % K.MARK_GAP) + K.MARK_GAP * i;
      let sc = 0;
      if (s <= pth.len) sc = Math.max(0, Math.min(1, s / K.MARK_FADE, (pth.len - s) / K.MARK_FADE));
      K.pathAt(pth, s, pp, pd);
      const m = marks[i]!;
      markQ.setFromUnitVectors(Y, markP.set(pd[0], pd[1], pd[2]));
      m.quaternion.copy(markQ);
      m.position.set(pp[0], pp[1], pp[2]);
      m.scale.set(sc, sc, sc);
    }

    // 화살표
    // 힘이 0 이면 화살표를 숨긴다(가장 짧은 화살도 촉 길이 .1 이 남으므로)
    pullArrow.grp.visible = stage <= 1 && P > 0.05;
    setArrowLen(pullArrow, 0.07 * P);
    const c = K.squash(f);
    for (const a of pressArrows) {
      a.grp.visible = stage === 2;
      setArrowLen(a, 4 * c);
      a.grp.position.x = 0.556 + Math.max(0.01, 4 * c - 0.09) + 0.09; // 화살 끝 = W1 앞면
    }
    turnArrow.grp.visible = stage === 2 && P > 0.05;
    setArrowLen(turnArrow, 0.05 * P);
    holdArrow.grp.visible = stage === 2 && T > 0.05;
    setArrowLen(holdArrow, 0.05 * T);

    // 단계마다 보이는 것
    fullG.visible = stage !== 1;
    halfG.visible = stage === 1;
    spinG.visible = stage === 0;
    knobHalfG.visible = stage === 1;
    slideG.visible = stage !== 2;
    spring.group.visible = stage !== 2;
    // 「귀와 납작한 면」에서는 앞을 잘라 낸 실패로 바꾼다(흰 점은 앞 테와 함께 없어지고, 귀가 도는 것으로 보인다)
    const cut = stage === 2;
    spoolFull.visible = !cut;
    packFull.visible = !cut;
    for (const d of fullDots) d.visible = !cut;
    cutSpool.visible = cut;
    cutPack.visible = cut;
    cutFaces.visible = cut;

    // 이름표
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
    // 「속의 판 묶음」「귀와 납작한 면」은 실패를 자른 모습이라 줄 걸이를 닫아 둔다(돌아오면 조작 값대로)
    bailU = bailGoal();
    syncOpen();
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  /** 되돌아가는 일을 끝내고 자동 식으로 이어 붙인다(각이 이어지게) */
  const finishReturn = (): void => {
    f = 0.5;
    if (!openE) off = th - K.thetaAuto(tm, f);
    offO = lo - K.lOpenAuto(tm);
    pMan = null;
    returning = false;
  };
  /** 정지 중이면(조작한 뒤 정지를 눌렀을 때도) 도중 자세에 서지 않고 목표 자세로 간다 */
  const settle = (): void => {
    if (!stopped()) return;
    let ch = false;
    if (returning) {
      finishReturn();
      ch = true;
    }
    if (bailU !== bailGoal()) {
      bailU = bailGoal();
      syncOpen();
      ch = true;
    }
    if (ch) apply();
  };
  const setControl = (id: string, v: number): void => {
    if (id !== 'knob' && id !== 'pull' && id !== 'bail') return;
    if (returning) finishReturn();
    if (id === 'bail') {
      bailTarget = v >= 0.5 ? 1 : 0;
      // 정지 중이거나 다른 단계면 바로 그 자세로, 재생 중이면 update 에서 BAIL_TIME 동안 넘어간다
      if (stage !== 0 || stopped()) {
        bailU = bailGoal();
        syncOpen();
      }
    } else if (id === 'knob') {
      const fn = K.clamp(v, 0, 100) / 100;
      if (pMan === null) {
        const old = thetaNow();
        f = fn;
        off = old - K.thetaAuto(tm, f);
      } else f = fn;
    } else {
      const pv = K.clamp(v, 0, 10);
      if (pMan === null) {
        th = thetaNow();
        lo = loNow();
      }
      pMan = pv;
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const s = cur;
    const out: MovementNote[] = [];
    out.push({ label: '조임 손잡이', value: `${(3 * s.f).toFixed(1)}바퀴` });
    out.push({ label: '용수철 줄어든 길이', value: K.squash(s.f).toFixed(3) });
    out.push({ label: '풀림 힘(눈금)', value: s.open ? `${s.D.toFixed(1)}(줄 걸이를 젖혀 쓰이지 않아요)` : s.D.toFixed(1) });
    out.push({ label: '물고기가 당기는 힘(눈금)', value: s.P.toFixed(1) });
    if (s.open) out.push({ label: '줄에 걸린 힘(눈금)', value: `${s.T.toFixed(1)} — 줄이 앞 테를 스치는 작은 힘뿐이에요` });
    else out.push({ label: '줄에 걸린 힘(눈금)', value: `${s.T.toFixed(1)}${s.T > K.LINE_LIMIT + 1e-6 ? ` — 줄이 견디는 힘 ${K.LINE_LIMIT}을 넘어요` : ''}` });
    if (s.open) out.push({ label: '실패', value: s.v > 1e-6 ? `멈춤 — 줄만 앞으로 벗겨져요: 1초에 ${s.v.toFixed(2)}(모형 길이)` : '멈춤' });
    else out.push({ label: '실패', value: s.v > 1e-6 ? `줄 풀림: 1초에 ${s.v.toFixed(2)}(모형 길이)` : '멈춤' });
    // 줄 걸이 상태
    const goal = bailGoal();
    let bs: string;
    if (stage !== 0 && bailTarget === 1) bs = '닫아 둠 — 「줄이 풀리는 힘」 단계에서 젖혀져요';
    else if (bailU !== goal) bs = goal === 1 ? '젖히는 중' : '닫는 중';
    else bs = goal === 1 ? '젖힘 — 줄이 실패 앞으로 벗겨져 나가요' : '닫음 — 줄이 줄 걸이 바퀴에 걸려요';
    out.push({ label: '줄 걸이', value: bs });
    const principle = [
      s.open
        ? '줄 걸이를 젖히면 줄이 줄 걸이 바퀴에서 벗어나 실패 앞 끝을 넘어 고리처럼 풀려 나가요. 실패가 돌지 않아도 되니 판 묶음의 마찰이 버티지 않고, 약한 힘에도 줄이 술술 나가요.'
        : '당기는 힘이 풀림 힘보다 작으면 실패가 멈춰 있어요. 더 세게 당기면 실패가 돌며 줄이 풀려, 줄에 걸린 힘은 풀림 힘보다 커지지 않아요.',
      '손잡이를 조이면 용수철이 줄어들어 판 묶음을 더 세게 눌러요. 누르는 힘이 클수록 마찰이 커져요.',
      '서 있는 판과 도는 판 사이 마찰면이 세 겹이에요. 세 곳의 마찰이 함께 실패를 붙잡아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({
        label: '쓰임',
        value: '줄 걸이를 닫아 두면 줄이 줄 걸이 바퀴를 거쳐 실패에 감겨 있어, 판 묶음을 이기고 실패가 돌아야만 줄이 풀려요. 그래서 던질 때는 줄 걸이를 젖혀 줄이 술술 나가게 하고, 감기 전에 닫아 줄을 바퀴에 다시 걸어요.'
      });
      out.push({ label: '메모', value: '감을 때는 회전 머리가 돌며 줄 걸이 바퀴가 줄을 실패에 감아요. 이 모형은 회전 머리를 세워 두었어요. 줄 걸이는 실제처럼 두 팔 끝을 잇는 경첩을 축으로 실패 앞쪽을 넘어가요.' });
      if (bailTarget === 1 || bailU > 0)
        out.push({ label: '메모', value: '젖힌 동안 줄에 걸린 힘 0.2는 줄이 앞 테를 스치는 작은 힘으로 정한 모형 값이에요. 줄이 바퀴에서 벗어나고 다시 걸리는 순간은 한 번에 바꿔 그렸어요.' });
    }
    out.push({ label: '메모', value: '판과 용수철을 크게 그렸고, 줄이 풀려도 감긴 두께는 그대로예요. 눈금과 줄이 견디는 힘 8은 모형 값이에요. 줄에 걸린 힘이 8을 넘으면 줄이 빨개져요 — 실제라면 줄이 끊어질 수 있어요(끊어지는 장면은 그리지 않았어요).' });
    out.push({ label: '메모', value: '「속의 판 묶음」은 자른 모습을 멈춰 두고 흰 점으로 실패가 도는 것을 보였어요. 실제로는 홈과 귀도 함께 돌아요.' });
    out.push({ label: '메모', value: '조임 손잡이가 몸통 뒤에 있는 릴, 별 모양 바퀴로 조이는 릴도 있어요. 딸깍 소리 장치는 그리지 않았고, 소리는 그 장치를 흉내 냈어요. 감는 손잡이는 겉모습만 있고 돌리지 않아요.' });
    if (stage === 1) out.push({ label: '메모', value: '반으로 자른 면은 살구색이에요. 주황 판은 서 있고 파란 판은 실패와 함께 돌아요. 앞쪽 반을 잘라 낸 실패와 손잡이 말고 용수철은 온전해요.' });
    if (stage === 2) out.push({ label: '메모', value: '귀가 앞 테에 가리지 않게 실패의 앞 통·앞 테·감긴 줄을 파란 판 앞면 높이에서 잘라 냈어요(잘린 면은 살구색과 줄 색). 손잡이와 용수철도 떼어 내고 용수철이 누르는 힘을 초록 화살표로 그렸어요. 빨간 화살표는 줄이 실패를 돌리려는 힘, 파란 화살표는 마찰이 버티는 힘이에요.' });
    if (pMan !== null || Math.abs(f - 0.5) > 1e-6) out.push({ label: '메모', value: '조작하는 동안은 정한 값으로 줄이 풀려요. 「자동으로 보기」를 누르면 지금 도는 각에서 이어져요.' });
    return out;
  };

  const tick = (d: number, speed: number): void => {
    const n = Math.floor(cur.th / (Math.PI / 6));
    const now = performance.now();
    // mdPluck 은 1.5초쯤 울리므로 촘촘하면 이어진 소리가 된다 → 110ms 안에 겹치면 건너뛴다(1초에 9번까지, 속도 3배에서도)
    if (n > lastTick && speed > 0 && d > 0 && d < 0.5 && now - lastTickAt > 110) {
      mdPluck(2400, 0.15);
      lastTickAt = now;
    }
    lastTick = n;
  };

  const VIEW0 = { pos: [0.45, 1.8, 3.7] as [number, number, number], target: [0.45, 1.45, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '줄이 풀리는 힘', hint: '물고기가 풀림 힘보다 세게 당길 때만 실패가 돌며 줄이 풀려요. 줄에 걸리는 힘을 보세요.', view: VIEW0 },
      { id: 'inside', label: '속의 판 묶음', hint: '손잡이가 용수철로 판 묶음을 눌러요. 주황 판은 서 있고 파란 판은 실패와 돌아요. 흰 점이 실패가 도는 것이에요.', view: { pos: [0.95, 1.55, 1.65], target: [0.5, 1.25, 0] } },
      { id: 'grip', label: '귀와 납작한 면', hint: '파란 판의 귀는 실패 홈에 끼여 실패와 돌고, 주황 판은 축의 납작한 면에 걸려 서 있어요. 빨간 힘이 파란 힘보다 크면 실패가 돌아요.', view: { pos: [1.52, 1.7, 1.0], target: [0.5, 1.3, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'knob', label: '조임 손잡이 돌린 양', min: 0, max: 100, step: 5, value: 50, unit: '%' },
      // 휴대전화에서는 첫 낱말만 보인다: 「조임」「당김」「줄걸이」(「줄」만으로는 뜻이 약해 붙여 쓴다)
      { id: 'pull', label: '당김 힘(물고기, 눈금)', min: 0, max: 10, step: 0.5, value: 6 },
      { id: 'bail', label: '줄걸이 (0 닫음 · 1 젖힘)', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '느슨히 조임', values: { knob: 0 } },
      { label: '가운데', values: { knob: 50 } },
      { label: '꽉 조임', values: { knob: 100 } },
      { label: '약한 당김', values: { pull: 3 } },
      { label: '센 당김', values: { pull: 9 } },
      { label: '줄걸이 젖힘', values: { bail: 1 } },
      { label: '줄걸이 닫음', values: { bail: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (returning) return;
      if (pMan === null && Math.abs(f - 0.5) < 1e-9 && bailTarget === 0) return;
      bailTarget = 0;
      th = thetaNow();
      lo = loNow();
      if (stopped()) {
        pMan = null;
        f = 0.5;
        offO = lo - K.lOpenAuto(tm);
        bailU = 0;
        syncOpen();
        off = th - K.thetaAuto(tm, f);
      } else {
        fR0 = f;
        pR0 = pNow();
        retT = 0;
        returning = true;
      }
      apply();
    },
    isManual: () => {
      settle();
      return (pMan !== null || Math.abs(f - 0.5) > 1e-9 || bailTarget === 1) && !returning;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const adt = Math.abs(d);
      tm += d;
      // 줄 걸이를 BAIL_TIME 동안 넘긴다(다 넘어가면 딸깍)
      const goal = bailGoal();
      if (bailU !== goal) {
        const step = adt / K.BAIL_TIME;
        bailU = goal > bailU ? Math.min(goal, bailU + step) : Math.max(goal, bailU - step);
        syncOpen();
        if (bailU === goal && speed > 0 && d < 0.5) mdPluck(goal === 1 ? 1500 : 1800, 0.15);
      }
      if (returning) {
        retT += adt;
        const u = Math.min(1, retT / RET);
        const e = u * u * (3 - 2 * u);
        f = fR0 + (0.5 - fR0) * e;
        const P = pR0 + (K.pAuto(tm) - pR0) * e;
        if (openE) lo += K.speedOpen(P) * adt;
        else th += (K.speedOf(P, K.dOf(f)) / K.R_WOUND) * adt;
        if (u >= 1) finishReturn();
      } else if (pMan !== null) {
        if (openE) lo += K.speedOpen(pMan) * adt;
        else th += (K.speedOf(pMan, K.dOf(f)) / K.R_WOUND) * adt;
      }
      apply();
      tick(d, speed);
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
