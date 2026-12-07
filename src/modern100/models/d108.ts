// 108 돌리는 깡통 따개 — 손잡이를 쥐면 칼 바퀴가 뚜껑을 뚫고 테가 두 바퀴 사이에 물린다. 돌림 손잡이는 톱니 바퀴만 돌리고,
// 톱니가 테를 밀어 깡통이 돌며 칼 바퀴가 따라 구르며 뚜껑을 자른다. 설계표 docs/modern100-sheets/108.md · 식은 kit/k108.ts.
// 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초). 조작(쥐기·돌리기)은 모든 단계에서 되고, 값이 바뀌면 바로 그 자세로 그린다.
// 좌표: 깡통 축 = y 축(x 0, z 0), 따개는 +x 쪽. 깡통 로컬 각 ψ = atan2(z, x), 깡통은 rotation.y = +Φ.
// 따개의 위 몸통·칼 바퀴 팔은 경첩(y 1.53, z 0.32, 축 x) 둘레 rotation.x = +β. 톱니 바퀴·축·손잡이는 축(y 1.2255, z 0) 둘레 rotation.x = −θk.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, lathe, merge, rodProfile, shapeFrom, tubeProfile, circlePath, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k108';

const DEG = K.DEG;
const TAU = K.TAU;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const ORANGE = 0xf08c1e;
/** 경첩 자리 */
const HY = 1.53;
const HZ = 0.32;
/** 톱니 바퀴 축의 높이 */
const WY = 1.2255;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function makeTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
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

/** (z, y) 평면의 모양을 x0 ~ x1 두께의 판으로(모양의 x = 세계 z, y = 세계 y) */
function plateX(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const gg = extrude(shape, x1 - x0, 0, 16);
  gg.rotateY(-Math.PI / 2);
  gg.translate((x0 + x1) / 2, 0, 0);
  return gg;
}

/** 모양 점들(z, y)로 만든 판. 구멍(중심 z, y 와 반지름)을 줄 수 있다 */
function plate(pts: V2[], x0: number, x1: number, ...holes: [number, number, number][]): THREE.BufferGeometry {
  const s = shapeFrom(pts);
  for (const h of holes) s.holes.push(circlePath(h[0], h[1], h[2]));
  return plateX(s, x0, x1);
}

/** 깡통 로컬 각 ψ(x = r cosψ, z = r sinψ)로 나눈 고리. 칸 n 개, 칸마다 따로 그려 drawRange 로 보이는 각을 고른다 */
function ringSegGeo(rIn: number, rOut: number, y0: number, y1: number, n: number, psi0: number, solid: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const pt = (r: number, a: number, y: number): number[] => [r * Math.cos(a), y, r * Math.sin(a)];
  const tri = (a: number[], b: number[], c: number[]): void => {
    pos.push(...a, ...b, ...c);
  };
  for (let k = 0; k < n; k++) {
    const a = psi0 + k * K.DPSI;
    const b = a + K.DPSI;
    const A = pt(rIn, a, y1);
    const B = pt(rOut, a, y1);
    const C = pt(rOut, b, y1);
    const D = pt(rIn, b, y1);
    tri(A, C, B);
    tri(A, D, C);
    if (solid) {
      const A0 = pt(rIn, a, y0);
      const B0 = pt(rOut, a, y0);
      const C0 = pt(rOut, b, y0);
      const D0 = pt(rIn, b, y0);
      tri(A0, B0, C0);
      tri(A0, C0, D0);
      tri(B0, C, C0);
      tri(B0, B, C);
      tri(A0, D0, D);
      tri(A0, D, A);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 힘 화살표 공통 마무리(깊이 검사 끔, 나중에 그림, layer 1) */
function finishArrow(grp: THREE.Group): THREE.Group {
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
  return grp;
}

/** 점들을 따라 가는 화살표(막대 r .014 + 끝 원뿔 r .04·길이 min(.08, .5길이)). 마지막 점이 촉 끝 */
function pathArrow(name: string, color: number, pts: THREE.Vector3[]): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += pts[i]!.distanceTo(pts[i - 1]!);
  const cl = Math.min(0.08, 0.5 * total);
  // 원뿔 밑 = 끝에서 길이 cl 만큼 거슬러 간 점
  let rem = cl;
  let cut = pts.length - 1;
  const base = pts[pts.length - 1]!.clone();
  for (let j = pts.length - 1; j >= 1; j--) {
    const seg = pts[j]!.clone().sub(pts[j - 1]!);
    const L = seg.length();
    if (rem <= L) {
      base.copy(pts[j]!).addScaledVector(seg.normalize(), -rem);
      cut = j;
      break;
    }
    rem -= L;
  }
  const stem = [...pts.slice(0, cut), base];
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < stem.length; i++) {
    const p0 = stem[i - 1]!;
    const p1 = stem[i]!;
    const len = p0.distanceTo(p1);
    if (len < 1e-6) continue;
    const cyl = new THREE.CylinderGeometry(0.014, 0.014, len, 8);
    cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), p1.clone().sub(p0).normalize()));
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    cyl.translate(mid.x, mid.y, mid.z);
    parts.push(cyl);
  }
  const tip = pts[pts.length - 1]!;
  const dir = tip.clone().sub(base).normalize();
  const cone = new THREE.ConeGeometry(0.04, cl, 16);
  cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
  const cm = base.clone().add(tip).multiplyScalar(0.5);
  cone.translate(cm.x, cm.y, cm.z);
  const sm = new THREE.Mesh(merge(parts), mat);
  sm.name = 'stem';
  const hm = new THREE.Mesh(cone, mat);
  hm.name = 'head';
  grp.add(sm, hm);
  return finishArrow(grp);
}

export default function buildD108(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.2));

  // ───────────── 재질 ─────────────
  const two = (m: THREE.Material): THREE.Material => {
    m.side = THREE.DoubleSide;
    return m;
  };
  const matRed = two(paint(0xc8463c, { roughness: 0.5 }));
  const matWhite = two(paint(0xf2f2f2, { roughness: 0.5 }));
  const matCanIn = two(paint(0x3a3f44, { roughness: 0.7 }));
  const matSeam = two(paint(0xc9d1d7, { roughness: 0.35, metalness: 0.5 }));
  const matLid = two(paint(0xd6dde2, { roughness: 0.35, metalness: 0.5 }));
  // 뚜껑 안쪽·자를 자리 고리·잘린 자리는 새 뚜껑으로 바뀔 때 투명도를 바꾼다.
  // 평소에는 불투명으로 둔다(투명 재질은 그늘(AO) 그리기에서 빠져, 뚜껑 위에 깡통 속 그늘이 비쳐 뚫린 깡통처럼 보였다)
  const fadeMat = (m: THREE.Material): THREE.Material => m;
  const matLidInner = fadeMat(two(paint(0xd6dde2, { roughness: 0.35, metalness: 0.5 }))) as THREE.MeshPhysicalMaterial;
  const matKerf = fadeMat(two(paint(0xd6dde2, { roughness: 0.35, metalness: 0.5 }))) as THREE.MeshPhysicalMaterial;
  const matCutEdge = fadeMat(two(paint(0x2b2f33, { roughness: 0.8 }))) as THREE.MeshPhysicalMaterial;
  const matDot = fadeMat(two(paint(0x8e979f, { roughness: 0.5 }))) as THREE.MeshPhysicalMaterial;
  const matCutFace = two(paint(CUT, { roughness: 0.6 }));
  const matFeed = paint(0x55606a, { roughness: 0.4, metalness: 0.5 });
  const matShaft = paint(0x8e979f, { roughness: 0.35, metalness: 0.5 });
  const matKey = paint(0xd0453a, { roughness: 0.5 });
  const matLower = paint(0xb8c2ca, { roughness: 0.4, metalness: 0.3 });
  const matUpper = paint(0x8e9aa5, { roughness: 0.4, metalness: 0.3 });
  const matGrip = paint(0x2f3a44, { roughness: 0.7 });
  const matPin = paint(0x6f7a84, { roughness: 0.35, metalness: 0.5 });
  const matCutter = paint(0xdfe5ea, { roughness: 0.25, metalness: 0.7 });
  const matMark = paint(0x39424a, { roughness: 0.6 });

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(new THREE.Mesh(geo, mat), name);

  // ───────────── 깡통(canG, rotation.y = Φ) ─────────────
  const canG = named(new THREE.Group(), 'can');
  g.add(canG);
  const canFull = named(new THREE.Group(), 'canFull');
  const canHalf = named(new THREE.Group(), 'canHalf');
  canG.add(canFull, canHalf);
  const lidInnerGs: THREE.Group[] = [];

  /** 깡통 몸(전체 또는 z ≤ 0 반쪽) */
  const buildCan = (parent: THREE.Group, half: boolean): void => {
    const segs = half ? 48 : 96;
    const ps = half ? Math.PI / 2 : 0;
    const pl = half ? Math.PI : TAU;
    const L = (profile: V2[], n = segs): THREE.BufferGeometry => lathe(profile, n, ps, pl);
    parent.add(mk(L([[1.0, 0.18], [1.0, 1.4]]), matRed, 'canWall'));
    parent.add(mk(L([[0.99, 1.4], [0.99, 0.19], [0, 0.19]]), matCanIn, 'canInside'));
    // 흰 세로 띠 8개(폭 .10, 45° 마다, 바깥 r 1.002). 반쪽에는 z ≤ 0 쪽 4개만
    const stripes: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const pc = (22.5 + 45 * k) * DEG;
      if (half && (pc < Math.PI / 2 || pc > 1.5 * Math.PI)) continue;
      const w = 0.1 / 1.002;
      stripes.push(lathe([[1.002, 0.18], [1.002, 1.4]], 4, pc - w / 2, w));
    }
    parent.add(mk(merge(stripes), matWhite, 'canStripes'));
    parent.add(mk(L([[0.955, 1.44], [0.955, 1.52], [1.06, 1.52], [1.06, 1.4], [1.0, 1.4], [1.0, 1.44], [0.955, 1.44]]), matSeam, 'seam'));
    parent.add(mk(L(tubeProfile(0.93, 0.955, 1.43, 1.44)), matLid, 'lidOuter'));
    const lidG = named(new THREE.Group(), 'lidInnerG');
    lidG.add(mk(L(rodProfile(0.89, 1.43, 1.44)), matLidInner, 'lidInner'));
    parent.add(lidG);
    lidInnerGs.push(lidG);
  };
  buildCan(canFull, false);
  buildCan(canHalf, true);

  // 안쪽 뚜껑 위의 점(돌면 보임). 안쪽 뚜껑과 함께 가라앉는다. 로컬 ψ = −110°(z < 0)
  const dotG = named(new THREE.Group(), 'lidDotG');
  {
    const dg = lathe(rodProfile(0.04, 1.438, 1.446), 20);
    dg.translate(0.5 * Math.cos(-110 * DEG), 0, 0.5 * Math.sin(-110 * DEG));
    dotG.add(mk(dg, matDot, 'lidDot'));
    canG.add(dotG);
  }

  // 자를 자리 고리(r .89~.93, y 1.43~1.44, 360 칸)와 잘린 자리 띠(r .885~.935, y 1.425)
  const kerf = mk(ringSegGeo(0.89, 0.93, 1.43, 1.44, K.SEGS, 0, true), matKerf, 'lidKerf');
  const KERF_VPS = 24;
  canG.add(kerf);
  const cutEdge = mk(ringSegGeo(0.885, 0.935, 1.425, 1.425, K.CUT_SEGS, -K.GAP, false), matCutEdge, 'cutEdge');
  const CUT_VPS = 6;
  cutEdge.castShadow = false;
  canG.add(cutEdge);

  // 1단계의 잘린 면(살구색, z 0 ~ .002): 벽·테·뚜껑
  {
    const caps: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const bx = (a: number, b: number, y0: number, y1: number): THREE.BufferGeometry => (s > 0 ? boxGeo(a, b, y0, y1, 0, 0.002) : boxGeo(-b, -a, y0, y1, 0, 0.002));
      caps.push(bx(0.99, 1.0, 0.18, 1.4), bx(0.955, 1.06, 1.44, 1.52), bx(1.0, 1.06, 1.4, 1.44), bx(0.93, 0.955, 1.43, 1.44));
    }
    caps.push(boxGeo(-0.93, -0.89, 1.43, 1.44, 0, 0.002), boxGeo(-0.89, 0.89, 1.43, 1.44, 0, 0.002));
    const capMesh = mk(merge(caps), matCutFace, 'canCutFace');
    capMesh.castShadow = false;
    canHalf.add(capMesh);
  }
  // 뚫기 전 +x 쪽 자를 자리 고리의 잘린 면(뚫으면 구멍이라 없다)
  const kerfCap = mk(boxGeo(0.89, 0.93, 1.43, 1.44, 0, 0.002), matCutFace, 'kerfCutFace');
  kerfCap.castShadow = false;
  canG.add(kerfCap);

  // ───────────── 따개: 아래 몸통(고정) ─────────────
  g.add(
    mk(
      plate(
        [[0.45, 1.05], [0.45, 1.78], [0.2, 1.78], [0.2, 1.48], [-0.25, 1.48], [-0.4, 1.46], [-0.4, 1.3], [-0.25, 1.05]],
        1.12,
        1.18,
        [0, WY, 0.032],
        [HZ, HY, 0.037]
      ),
      matLower,
      'lowerBody'
    )
  );
  g.add(mk(plate([[-0.4, 1.46], [-1.7, 1.46], [-1.75, 1.38], [-1.7, 1.3], [-0.4, 1.3]], 1.12, 1.18), matGrip, 'lowerGrip'));
  g.add(mk(cylGeo('x', 0.035, 1.1, 1.27, HY, HZ, 24), matPin, 'hingePin'));

  // ───────────── 톱니 바퀴·축·돌림 손잡이(crankG, rotation.x = −θk) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(0, WY, 0);
  g.add(crankG);
  {
    // 톱니 20개: 끝 r .1725(폭 6°), 뿌리 r .150(폭 9°)
    const pts: V2[] = [];
    for (let k = 0; k < 20; k++) {
      const a = k * 18 * DEG;
      for (const [r, d] of [[0.15, -4.5], [0.1725, -3], [0.1725, 3], [0.15, 4.5]] as const) pts.push([r * Math.cos(a + d * DEG), r * Math.sin(a + d * DEG)]);
    }
    crankG.add(mk(plateX(shapeFrom(pts), 1.01, 1.06), matFeed, 'feedWheel'));
    // 축 r .03: x 1.05(바퀴 속에 .01 묻음) ~ 1.45(허브 속에 .01 묻음)
    crankG.add(mk(cylGeo('x', 0.03, 1.05, 1.45, 0, 0, 20), matShaft, 'shaft'));
    // 돌림 손잡이: 허브 r .06·x 1.40~1.46, 날개 둘(허브에서 .35 까지, 폭 .12, 두께 .04, 끝은 둥글게) 위·아래
    const keyParts: THREE.BufferGeometry[] = [cylGeo('x', 0.06, 1.4, 1.46, 0, 0, 24)];
    keyParts.push(plateX(shapeFrom(roundedRectPts(-0.06, 0.05, 0.06, 0.35, 0.058)), 1.41, 1.45));
    keyParts.push(plateX(shapeFrom(roundedRectPts(-0.06, -0.35, 0.06, -0.05, 0.058)), 1.41, 1.45));
    crankG.add(mk(merge(keyParts), matKey, 'key'));
  }

  // ───────────── 위 몸통·칼 바퀴 팔·칼 바퀴(upperMove, 경첩 둘레 rotation.x = β) ─────────────
  const upperMove = named(new THREE.Group(), 'upperMove');
  upperMove.position.set(0, HY, HZ);
  g.add(upperMove);
  const rel = <T extends THREE.BufferGeometry>(geo: T): T => {
    geo.translate(0, -HY, -HZ);
    return geo;
  };
  upperMove.add(
    mk(
      rel(plate([[0.45, 1.45], [0.45, 1.8], [-0.3, 1.8], [-0.42, 1.76], [-0.42, 1.62], [-0.3, 1.58], [0.2, 1.58], [0.2, 1.45]], 1.19, 1.25, [HZ, HY, 0.037])),
      matUpper,
      'upperBody'
    )
  );
  upperMove.add(mk(rel(plate([[-0.42, 1.76], [-1.7, 1.76], [-1.75, 1.69], [-1.7, 1.62], [-0.42, 1.62]], 1.19, 1.25)), matGrip, 'upperGrip'));
  // 칼 바퀴 팔: 칼 바퀴(윗점 1.66)가 팔에 닿지 않게 설계표보다 .10 높였다(y 1.70~1.80). 귀는 팔 속으로 .02 들어간다
  upperMove.add(mk(rel(boxGeo(0.8, 1.21, 1.7, 1.8, -0.05, 0.05)), matUpper, 'cutterArm'));
  upperMove.add(mk(rel(boxGeo(0.82, 0.87, 1.5, 1.72, -0.04, 0.04)), matUpper, 'cutterLug'));
  // 짧은 축 r .02: 귀(~.87)와 칼 바퀴(.89~)에 .005 씩 묻힌다
  upperMove.add(mk(rel(cylGeo('x', 0.02, 0.865, 0.895, HY, 0, 12)), matShaft, 'cutterAxle'));

  const cutterG = named(new THREE.Group(), 'cutterG');
  cutterG.position.set(0, 0, -HZ); // 칼 바퀴 중심 (y 1.53, z 0)
  upperMove.add(cutterG);
  {
    // 날: 안쪽(−x) 면에서 바깥 .03 을 비스듬히 깎음. 바깥 면 x .93
    const wheel = lathe([[0, 0.89], [0.1, 0.89], [0.13, 0.92], [0.13, 0.93], [0, 0.93]], 64);
    wheel.rotateZ(-Math.PI / 2); // 축 y → 축 x
    cutterG.add(mk(wheel, matCutter, 'cutter'));
    // 굴러 도는 것이 보이게 바깥 면에 짙은 점 셋(.0025 내밀게)
    const dots: THREE.BufferGeometry[] = [];
    for (const a of [0, 140, 250]) dots.push(cylGeo('x', 0.018, 0.925, 0.9325, 0.075 * Math.cos(a * DEG), 0.075 * Math.sin(a * DEG), 12));
    cutterG.add(mk(merge(dots), matMark, 'cutterMarks'));
  }

  // ───────────── 힘 화살표 ─────────────
  const upRel = (x: number, y: number, z: number): THREE.Vector3 => v3(x, y - HY, z - HZ);
  // 쥐는 힘: 위 손잡이 끝 윗면에서 아래로 / 아래 손잡이 끝 아랫면에서 위로(길이 .30)
  const squeezeTop = pathArrow('squeezeTop', PURPLE, [upRel(1.22, 2.06, -1.6), upRel(1.22, 1.76, -1.6)]);
  upperMove.add(squeezeTop);
  const squeezeBot = pathArrow('squeezeBot', PURPLE, [v3(1.15, 1.0, -1.6), v3(1.15, 1.3, -1.6)]);
  g.add(squeezeBot);
  // 돌리는 힘: 손잡이 바깥(x 1.52) 중심 (y 1.2255, z 0), r .42, 호 80°, 바깥에서 보아 시계 방향(윗점에서 −z 쪽)
  const keyTurn = (() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (-40 + (80 * i) / 14) * DEG;
      pts.push(v3(1.52, WY + 0.42 * Math.cos(a), -0.42 * Math.sin(a)));
    }
    return pathArrow('keyTurn', PURPLE, pts);
  })();
  g.add(keyTurn);
  // 톱니가 테를 미는 쪽(주황): (1.035, 1.41, 0) 에서 −z 로 .30
  const toothPush = pathArrow('toothPush', ORANGE, [v3(1.035, 1.41, 0), v3(1.035, 1.41, -0.3)]);
  g.add(toothPush);
  // 깡통이 도는 쪽(주황): 뚜껑 위 y 1.47, r .55, 위에서 보아 +x 에서 −z 쪽(ψ −30° → −90°)
  const canTurn = (() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (-30 - (60 * i) / 14) * DEG;
      pts.push(v3(0.55 * Math.cos(a), 1.47, 0.55 * Math.sin(a)));
    }
    return pathArrow('canTurn', ORANGE, pts);
  })();
  g.add(canTurn);

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  makeTip('tipKey', g, 1.461, WY, 0); // 돌림 손잡이 허브 바깥 면(축 위라 돌아도 제자리)
  makeTip('tipGrip', upperMove, 1.22, 1.76 - HY, -1.2 - HZ); // 위 손잡이 윗면
  // 칼 바퀴 둘레(원통 면, 바깥 쪽 위): 돌아도 같은 면 위의 점
  makeTip('tipCutter', upperMove, 0.925, Math.sqrt(0.13 * 0.13 - 0.07 * 0.07), 0.07 - HZ);
  makeTip('tipCutter1', upperMove, 0.888, 0.05, -HZ); // 칼 바퀴 안쪽 면(1단계: 깡통 쪽에서 본다)
  // 잘린 자리: 따개 판 뒤로 가려지지 않는 곳(ψ_world −38°, r .91). 깡통이 40° 넘게 돌아 그곳이 잘린 뒤에 이름표를 보인다
  makeTip('tipCut', g, 0.91 * Math.cos(38 * DEG), 1.43, -0.91 * Math.sin(38 * DEG));
  // 겉모습 단계의 카메라에서는 따개 판에 가려, 뒤쪽(ψ_world −110°)의 잘린 자리를 가리킨다(110° 넘게 돈 뒤에 보인다)
  makeTip('tipCut0', g, 0.91 * Math.cos(110 * DEG), 1.43, -0.91 * Math.sin(110 * DEG));
  makeTip('tipFeed', g, 1.0085, 1.15, 0.05); // 톱니 바퀴 안쪽 면
  makeTip('tipSeam', canHalf, 1.03, 1.47, 0.0021); // 테 잘린 면
  makeTip('tipLid', canHalf, 0.7, 1.435, 0.0021); // 뚜껑 잘린 면
  makeTip('tipWall', canHalf, 0.995, 1.1, 0.0021); // 벽 잘린 면
  makeTip('tipUpper', upperMove, 1.22, 1.66 - HY, 0.4505 - HZ); // 위 몸통 앞 끝면(1단계에서 보이는 면)
  makeTip('tipLower', g, 1.1195, 1.25, 0.3); // 아래 몸통 안쪽 면(깡통 쪽에서 보이는 면)

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    onUpper?: boolean;
    /** 'cut' 잘린 자리가 있을 때만 · 'turn' 손잡이 돌리는 화살표가 보일 때만 · 'push' 톱니 화살표가 보일 때만 */
    only?: 'cut' | 'turn' | 'push';
    /** only 'cut' 일 때, 깡통이 이 각(도)보다 더 잘렸을 때 */
    minCut?: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '돌림 손잡이', k: 0.66, pos: [1.95, 0.95, 0.7], target: 'tipKey' },
    { stage: 0, text: '쥐는 손잡이', k: 0.66, pos: [1.0, 2.15, -1.0], target: 'tipGrip', onUpper: true },
    { stage: 0, text: '칼 바퀴', k: 0.62, pos: [0.2, 2.3, 0.6], target: 'tipCutter', onUpper: true },
    { stage: 0, text: '잘린 자리', k: 0.6, pos: [-0.1, 1.95, -0.9], target: 'tipCut0', only: 'cut', minCut: 115 },
    { stage: 1, text: '칼 바퀴', k: 0.5, pos: [0.55, 1.95, 0.2], target: 'tipCutter1', onUpper: true },
    { stage: 1, text: '톱니 바퀴', k: 0.5, pos: [1.65, 1.02, 0.2], target: 'tipFeed' },
    { stage: 1, text: '깡통 테', k: 0.5, pos: [1.45, 1.8, 0.1], target: 'tipSeam' },
    { stage: 1, text: '뚜껑', k: 0.5, pos: [0.45, 1.25, 0.1], target: 'tipLid' },
    { stage: 1, text: '깡통 벽', k: 0.5, pos: [0.62, 0.95, 0.1], target: 'tipWall' },
    { stage: 1, text: '위 몸통', k: 0.5, pos: [1.62, 2.02, 0.2], target: 'tipUpper', onUpper: true },
    { stage: 1, text: '아래 몸통', k: 0.5, pos: [1.72, 1.35, 0.4], target: 'tipLower' },
    { stage: 2, text: '돌림 손잡이', k: 0.6, pos: [1.9, 1.3, 0.0], target: 'tipKey' },
    { stage: 2, text: '칼 바퀴', k: 0.6, pos: [0.9, 2.45, 0.2], target: 'tipCutter', onUpper: true },
    { stage: 2, text: '깡통이 도는 쪽', k: 0.58, pos: [0.0, 1.5, -0.5], target: null, only: 'turn' },
    { stage: 2, text: '톱니가 테를 미는 쪽', k: 0.55, pos: [1.5, 1.7, -0.5], target: null, only: 'push' },
    { stage: 2, text: '잘린 자리', k: 0.58, pos: [-0.6, 1.6, 0.4], target: 'tipCut', only: 'cut', minCut: 40 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    if (def.onUpper === true) {
      w.position.set(def.pos[0], def.pos[1] - HY, def.pos[2] - HZ);
      upperMove.add(w);
    } else {
      w.position.set(def.pos[0], def.pos[1], def.pos[2]);
      tagRoot.add(w);
    }
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 조작 상태
  let manual = false;
  const man = { sq: 0, crank: 0, phi: 0, cutMax: 0, punched: false, sink: 0, tTurn: -1e9, moved: false };
  const resetCut = (): void => {
    man.phi = 0;
    man.cutMax = 0;
    man.punched = false;
    man.sink = 0;
  };
  const manualPose = (): K.Pose => {
    const turning = man.moved && performance.now() - man.tTurn < 600;
    return {
      sq: man.sq,
      beta: K.betaOf(man.sq),
      theta: man.crank * TAU,
      phi: man.phi,
      cutMax: man.cutMax,
      pierced: K.isPierced(man.sq),
      punched: man.punched,
      sink: man.sink,
      alpha: 1,
      turning
    };
  };
  let cur: K.Pose = K.autoAt(0);
  // 「자동으로 보기」로 돌아갈 때 손잡이·돌림 손잡이·깡통 각을 0.5 초에 걸쳐 자동 자세로 잇는다(튀지 않게)
  let blendK = 0;
  let blendFrom: K.Pose | null = null;
  const BLEND_T = 0.5;

  const setOpacity = (a: number): void => {
    const tr = a < 0.999;
    for (const m of [matLidInner, matKerf, matCutEdge, matDot]) {
      m.opacity = a;
      if (m.transparent !== tr) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
    }
  };

  const apply = (): void => {
    const p = manual ? manualPose() : K.autoAt(tm);
    if (!manual && blendK > 0 && blendFrom !== null) {
      const w = K.S(blendK);
      p.sq += (blendFrom.sq - p.sq) * w;
      p.beta += (blendFrom.beta - p.beta) * w;
      p.theta += K.wrapPi(blendFrom.theta - p.theta) * w;
      p.phi += K.wrapPi(blendFrom.phi - p.phi) * w;
    }
    cur = p;
    const half = stage === 1;
    upperMove.rotation.x = p.beta;
    crankG.rotation.x = -p.theta;
    cutterG.rotation.x = K.ROLL * p.phi;
    // 1단계는 깡통을 반으로 잘라 보이려고 돌리지 않고, 자른 자국·가라앉음·투명도도 그리지 않는다
    canG.rotation.y = half ? 0 : p.phi;
    canFull.visible = !half;
    canHalf.visible = half;
    const [s0, s1] = K.kerfRange(p.punched, half ? 0 : p.cutMax);
    const a0 = half ? Math.max(s0, K.SEGS / 2) : s0;
    kerf.geometry.setDrawRange(a0 * KERF_VPS, Math.max(0, s1 - a0) * KERF_VPS);
    kerf.visible = s1 > a0;
    kerfCap.visible = half && !p.punched;
    const ce = half ? 0 : K.cutEdgeCount(p.punched, p.cutMax);
    cutEdge.geometry.setDrawRange(0, ce * CUT_VPS);
    cutEdge.visible = ce > 0;
    const sinkY = half ? 0 : -0.025 * p.sink;
    for (const lg of lidInnerGs) lg.position.y = sinkY;
    dotG.position.y = sinkY;
    setOpacity(half ? 1 : p.alpha);

    // 화살표
    const showSq = p.sq > 0.02 && stage === 0;
    squeezeTop.visible = showSq;
    squeezeBot.visible = showSq;
    const showTurn = p.turning;
    keyTurn.visible = showTurn && stage !== 1;
    const showPush = p.turning && p.pierced && stage === 2;
    toothPush.visible = showPush;
    const showCanTurn = p.turning && p.pierced && stage === 2;
    canTurn.visible = showCanTurn;

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis && def.only === 'cut') vis = p.cutMax > (def.minCut ?? 40) * DEG;
      else if (vis && def.only === 'turn') vis = showCanTurn;
      else if (vis && def.only === 'push') vis = showPush;
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'squeeze' && id !== 'crank') return;
    if (!manual) {
      manual = true;
      man.sq = 0;
      man.crank = 0;
      man.moved = false;
      resetCut();
    }
    if (id === 'squeeze') {
      man.sq = K.clamp(v, 0, 100) / 100;
    } else {
      const nv = K.clamp(v, 0, 6);
      const d = (nv - man.crank) * TAU;
      man.crank = nv;
      // 쥐어서 테를 물었을 때만 깡통이 돈다(쥐지 않으면 톱니가 테를 물지 못해 미끄러진다)
      if (K.isPierced(man.sq) && d !== 0) man.phi = K.clamp(man.phi + d / K.RATIO, 0, TAU);
      if (d !== 0) {
        man.moved = true;
        man.tTurn = performance.now();
      }
    }
    if (K.isPierced(man.sq)) {
      man.punched = true;
      man.cutMax = Math.max(man.cutMax, man.phi);
    }
    // 놓고(0) 돌림도 0 으로 되돌리면 새 깡통
    if (man.sq === 0 && man.crank === 0) {
      resetCut();
      man.moved = false;
    }
    if (stopped()) man.sink = man.cutMax >= TAU - 1e-6 ? 1 : 0;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur;
    const out: MovementNote[] = [];
    out.push({ label: '쥐기', value: `${Math.round(100 * p.sq)}%` });
    out.push({ label: '칼 바퀴', value: p.pierced ? '뚜껑을 뚫음' : p.sq > K.TOUCH_SQ ? '뚜껑에 닿음' : '떨어져 있음' });
    out.push({ label: '돌림 손잡이', value: `${(p.theta / TAU).toFixed(2)}바퀴` });
    let can = `${Math.round(p.phi / DEG)}°`;
    if (stage === 1) can += '(이 단계에서는 돌리지 않고 그림)';
    else if (!p.pierced && p.theta > 0.01 && manual) can += p.sq < 0.05 ? '(쥐지 않아 테가 물리지 않음, 톱니만 헛돎)' : '(덜 쥐어 테가 물리지 않음, 톱니만 헛돎)';
    out.push({ label: '깡통', value: can });
    out.push({ label: '잘린 둘레', value: `${Math.round((100 * (stage === 1 ? 0 : p.cutMax)) / TAU)}%` });
    const principle = [
      '쥐면 칼 바퀴가 뚜껑을 뚫고, 돌리면 톱니 바퀴가 테를 밀어 깡통이 돌아요. 칼 바퀴는 굴러 가며 뚜껑을 잘라요.',
      '깡통 테가 위의 칼 바퀴와 아래의 톱니 바퀴 사이에 꽉 물려요. 그래서 톱니가 미끄러지지 않고 테를 밀 수 있어요.',
      '톱니 바퀴는 작고 깡통 테는 커서, 손잡이를 여러 바퀴 돌려야 깡통이 한 바퀴 돌아요. 대신 작은 힘으로 테를 밀 수 있어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '깡통은 실제의 2~3배쯤, 따개 머리와 두 바퀴는 더 크게 그렸어요. 테의 튀어나온 부분도 두껍게 그렸어요. 실제로는 따개가 깡통 둘레를 돌기도 해요.' });
    if (stage === 1) {
      out.push({ label: '메모', value: '속이 보이게 깡통 앞쪽 반을 잘라 냈어요. 잘라 보이려고 이 단계의 깡통은 돌리지 않고 자른 자국도 그리지 않았어요. 두 바퀴는 돌아요.' });
    } else if (stage === 2) {
      out.push({ label: '메모', value: '톱니 바퀴는 아래 몸통 판 뒤에 가려 이 단계에서는 보이지 않아요. 주황 곧은 화살표가 톱니가 테 아랫면을 미는 자리와 쪽이에요.' });
    } else {
      out.push({ label: '메모', value: '제품에 따라 칼 바퀴도 작은 기어로 함께 돌리거나, 뚜껑 옆을 잘라요.' });
    }
    out.push({ label: '메모', value: '잘린 뚜껑의 가장자리는 날카로워요. 맨손으로 만지지 마세요. 다 자른 뒤 깡통은 되풀이를 위해 처음 모습으로 돌아가요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '두 손잡이를 쥐면 칼 바퀴가 뚜껑을 뚫어요. 돌림 손잡이를 돌리면 깡통이 돌며 잘려요.', view: { pos: [2.9, 3.1, 3.3], target: [0.2, 1.2, -0.3] } },
      { id: 'grip', label: '테를 무는 두 바퀴', hint: '테가 위의 칼 바퀴와 아래의 톱니 바퀴 사이에 물려요. 잘라 보이려고 이 단계의 깡통은 멈춰 그렸어요.', view: { pos: [0.75, 1.85, 2.4], target: [1.1, 1.4, -0.1] } },
      { id: 'turn', label: '돌리면 깡통이 돈다', hint: '톱니가 테 아랫면을 밀어 깡통이 돌아요. 손잡이를 6바퀴 돌리면 깡통이 한 바퀴 돌아요.', view: { pos: [2.3, 3.6, 2.2], target: [0.3, 1.2, -0.2] } }
    ],
    setStage,
    controls: [
      { id: 'squeeze', label: '쥐기', min: 0, max: 100, step: 10, value: 0, unit: '%' },
      { id: 'crank', label: '돌리기', min: 0, max: 6, step: 0.25, value: 0, unit: '바퀴' }
    ],
    presets: [
      { label: '쥐어 뚫기', values: { squeeze: 100 } },
      { label: '깡통 반 바퀴', values: { squeeze: 100, crank: 3 } },
      { label: '다 자르기', values: { squeeze: 100, crank: 6 } },
      { label: '놓기', values: { squeeze: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      const from = manualPose();
      // 지금 상태와 가장 비슷한 자동 시각으로 이어 붙이고, 움직이는 중이면 0.5 초에 걸쳐 섞는다
      const c = K.autoTimeFor(man.punched, from.pierced, man.phi, man.cutMax);
      tm = tm - K.mod(tm, K.T) + c;
      manual = false;
      blendFrom = stopped() ? null : from;
      blendK = blendFrom === null ? 0 : 1;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (blendK > 0) blendK = Math.max(0, blendK - Math.abs(dt * speed) / BLEND_T);
      if (manual) {
        // 다 자르면 안쪽 뚜껑이 0.4 초에 걸쳐 가라앉는다
        const tgt = man.cutMax >= TAU - 1e-6 ? 1 : 0;
        const step = Math.abs(dt * speed) / 0.4;
        man.sink = man.sink < tgt ? Math.min(tgt, man.sink + step) : Math.max(tgt, man.sink - step);
      }
      apply();
    },
    view: { pos: [2.9, 3.1, 3.3], target: [0.2, 1.2, -0.3] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

/** 둥근 모서리 사각형의 점열(roundedRect 의 모양을 점으로 — shapeFrom 으로 다시 쓰기 위해) */
function roundedRectPts(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const out: V2[] = [];
  const arc = (cx: number, cy: number, a0: number): void => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + ((Math.PI / 2) * i) / 6;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  arc(x1 - r, y0 + r, -Math.PI / 2);
  arc(x1 - r, y1 - r, 0);
  arc(x0 + r, y1 - r, Math.PI / 2);
  arc(x0 + r, y0 + r, Math.PI);
  return out;
}
