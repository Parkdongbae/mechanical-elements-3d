// 147 기타 줄감개 — 단추의 벌레 나사가 기둥의 벌레 바퀴를 한 이씩 밀어 줄을 조금씩 감고, 줄이 되돌리려 해도 바퀴가 나사를 돌리지 못해 풀리지 않는다.
// 설계표 docs/modern100-sheets/147.md · 식은 kit/k147.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 조작: 「단추 돌린 바퀴 수」(손으로 단추를 돌림), 「튕김 세기」(손으로 줄을 튕김). 모든 단계에서 되고 정지 중에도 바로 바뀐다.
// 좌표는 세계 좌표. 기둥 축 = z (중심 (0, 1.70)), 벌레 나사 축 = x (y 1.26, z −.50).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, circlePts, extrude, lathe, loft, merge, mesh, rodProfile, shapeFrom, type LoftLayer, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k147';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const TAU = K.TAU;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const PY = 1.7; // 기둥 축 높이
const WY = 1.26; // 벌레 나사 축 높이
const WZ = -0.5; // 벌레 나사 축 z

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

/** 축이 z 인 회전체: 단면 (r, z) */
function lathZ(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2); // 단면의 y → 세계 z
  return g;
}

/** 모양을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** (z, y) 평면의 모양을 x0 ~ x1 두께의 판으로(모양의 x = 세계 z, y = 세계 y) */
function plateX(shape: THREE.Shape, x0: number, x1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, segs);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 두 점 사이의 가는 원기둥 */
function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, segs = 12): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** 벌레 나사산: 사다리꼴 단면(뿌리 r .088 폭 .060, 끝 r .18 폭 .025)을 리드 .1257 의 오른나사 나선(x = .02·φ)으로 쓸어 만든다 */
function wormThread(): THREE.BufferGeometry {
  const U = 13.5; // 가운데선이 x ±.27 까지 (뿌리 폭 .03 을 더하면 ±.30 = 뿌리 원기둥 끝)
  const n = Math.round(((2 * U) / TAU) * 24);
  const RR = 0.088;
  const HR = 0.03;
  const RC = 0.18;
  const HC = 0.0125;
  const pt = (u: number, r: number, dx: number): number[] => [K.C_LEAD * u + dx, r * Math.cos(u), r * Math.sin(u)];
  const prof = (u: number): number[][] => [pt(u, RR, -HR), pt(u, RC, -HC), pt(u, RC, HC), pt(u, RR, HR)];
  const pos: number[] = [];
  const idx: number[] = [];
  // 면 셋(왼쪽 옆면 · 꼭대기 · 오른쪽 옆면)을 각각 따로 이어, 면 사이는 각이 지고 나선 방향은 매끈하게
  for (let e = 0; e < 3; e++) {
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const u = -U + (2 * U * k) / n;
      const pr = prof(u);
      pos.push(...pr[e]!, ...pr[e + 1]!);
    }
    for (let k = 0; k < n; k++) {
      const a = base + 2 * k;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  // 두 끝 마개
  for (const [u, flip] of [[-U, false], [U, true]] as const) {
    const base = pos.length / 3;
    for (const q of prof(u)) pos.push(...q);
    if (flip) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 기둥의 줄 구멍 자리(z .60 ~ .64): 지름 방향(x)으로 r .02 구멍이 뚫린 조각. 얇은 원판 조각을 쌓아 구멍이 둥글게 보인다 */
function slottedSlab(): THREE.BufferGeometry {
  const R = K.POST_R;
  const z0 = 0.6;
  const z1 = 0.64;
  const N = 10;
  const dz = (z1 - z0) / N;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < N; k++) {
    const zc = z0 + dz * (k + 0.5);
    const h = Math.sqrt(Math.max(0, 0.02 * 0.02 - (zc - 0.62) * (zc - 0.62)));
    const th = Math.asin(Math.min(1, h / R));
    for (const sg of [1, -1]) {
      const pts: V2[] = [];
      const M = 24;
      for (let i = 0; i <= M; i++) {
        const a = th + ((Math.PI - 2 * th) * i) / M;
        pts.push([R * Math.cos(a), sg * R * Math.sin(a)]);
      }
      const g = extrude(shapeFrom(pts), dz, 0, 8);
      g.translate(0, 0, zc);
      parts.push(g);
    }
  }
  return merge(parts);
}

/** +x 방향 곧은 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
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

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: () => [number, number, number];
  /** 지시선이 닿을 곳(없으면 지시선 없음) */
  tip: THREE.Object3D | null;
  /** 도는 부품이라 지시선 끝을 처음 자리에 고정 */
  still?: boolean;
}

export default function buildD147(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.0, 3.0));

  // ───────────── 재질 ─────────────
  const matWood = paint(0xb98a5a, { roughness: 0.65, metalness: 0.02 });
  const matBush = paint(0xc9d1d8);
  const matIvory = paint(0xf0ebe0, { roughness: 0.5, metalness: 0 });
  const matPeg = paint(0x7d8a96);
  const matHouse = paint(0xc9d1d8);
  const matPost = steel();
  const matWheel = paint(0xd4a84a, { metalness: 0.5, roughness: 0.35 });
  const matWScrew = paint(0x9aa6b0);
  const matWorm = paint(0x9aa3ad, { metalness: 0.7, roughness: 0.32 });
  matWorm.side = THREE.DoubleSide;
  const matShaft = steel();
  const matCollar = paint(0x7d8a96);
  const matDot = paint(0xffffff, { roughness: 0.5, metalness: 0 });
  const matString = paint(0xd8dde3, { metalness: 0.6, roughness: 0.3 });
  matString.side = THREE.DoubleSide;
  const matMark = paint(0x3a4550, { roughness: 0.6, metalness: 0 });

  // ───────────── 머리판(세운 판, 기둥 구멍 r .125 이 앞뒤로 뚫림) ─────────────
  {
    const s = shapeFrom([
      [-0.8, 0.18],
      [0.8, 0.18],
      [0.8, 2.4],
      [-0.8, 2.4]
    ]);
    s.holes.push(circlePath(0, PY, 0.125));
    g.add(named(mesh(plateZ(s, -0.26, 0.26, 64), matWood), 'headstock'));
  }
  // 기둥 고리(머리판 앞면 z .26~.30, r .125~.20)
  g.add(named(mesh(lathZ([[0.125, 0.26], [0.2, 0.26], [0.2, 0.3], [0.125, 0.3], [0.125, 0.26]], 64).translate(0, PY, 0), matBush), 'bushing'));
  // 너트(줄 받침)
  g.add(named(mesh(boxGeo(-0.4, 0.4, 0.58, 0.62, 0.26, 0.372), matIvory), 'nut'));
  // 줄 끝 고정: 받침과 앞면에 박은 핀
  g.add(named(mesh(boxGeo(-0.2, -0.06, 0.24, 0.36, 0.26, 0.32), matPeg), 'anchor'));
  g.add(named(mesh(cylGeo('z', 0.015, 0.32, 0.346, K.STR_X, 0.3, 16), matPeg), 'anchorPin'));

  // ───────────── 기어 상자(머리판 뒤). 뒷벽은 따로 만들어 1·2단계에 숨긴다 ─────────────
  {
    const front = shapeFrom([
      [-0.44, 1.02],
      [0.48, 1.02],
      [0.48, 2.1],
      [-0.44, 2.1]
    ]);
    front.holes.push(circlePath(0, PY, 0.125));
    const right = shapeFrom([
      [-0.71, 1.02],
      [-0.29, 1.02],
      [-0.29, 2.1],
      [-0.71, 2.1]
    ]);
    right.holes.push(circlePath(WZ, WY, 0.055));
    g.add(
      named(
        mesh(
          merge([
            plateZ(front, -0.29, -0.26, 64),
            boxGeo(-0.44, -0.41, 1.02, 2.1, -0.71, -0.29),
            plateX(right, 0.45, 0.48, 32),
            boxGeo(-0.41, 0.45, 2.07, 2.1, -0.71, -0.29),
            boxGeo(-0.41, 0.45, 1.02, 1.05, -0.71, -0.29)
          ]),
          matHouse
        ),
        'housing'
      )
    );
  }
  const housingBack = named(mesh(boxGeo(-0.44, 0.48, 1.02, 2.1, -0.74, -0.71), matHouse), 'housingBack');
  g.add(housingBack);

  // ───────────── 기둥 + 벌레 바퀴 + 감긴 줄(rotation.z = −2πn/15) ─────────────
  const postG = named(new THREE.Group(), 'postG');
  postG.position.set(0, PY, 0);
  g.add(postG);
  {
    const end: V2[] = [
      [0, 0.64],
      [K.POST_R, 0.64],
      [K.POST_R, 0.76]
    ];
    for (let i = 1; i <= 8; i++) {
      const a = ((Math.PI / 2) * i) / 8;
      end.push([K.POST_R - 0.04 + 0.04 * Math.cos(a), 0.76 + 0.04 * Math.sin(a)]);
    }
    end.push([0, 0.8]);
    postG.add(named(mesh(merge([lathZ(rodProfile(K.POST_R, -0.62, 0.6), 64), slottedSlab(), lathZ(end, 64)]), matPost), 'post'));
  }
  // 벌레 바퀴: 15이, n = 0 에서 잇골 가운데가 −y(맞물린 곳)를 향한다. z 에 따라 .476 rad/단위 비틀어(z −.44 에서 +1.64°) 나사산과 나란히
  {
    const outline = involuteOutline(K.TEETH, 0.34, 0.25, -Math.PI / 2 - Math.PI / K.TEETH);
    const layers: LoftLayer[] = [];
    const NL = 8;
    for (let i = 0; i <= NL; i++) {
      const z = -0.56 + (0.12 * i) / NL;
      layers.push({ z, s: 1, hs: 1, rot: 0.476 * (z + 0.5) });
    }
    postG.add(named(mesh(loft(outline, [circlePts(K.POST_R, 64)], layers), matWheel), 'wheel'));
  }
  // 기둥 뒤끝 나사 머리(기둥 끝면 z −.62 에서 .03 내민다)
  postG.add(named(mesh(cylGeo('z', 0.06, -0.65, -0.62, 0, 0, 32), matWScrew), 'wheelScrew'));
  // 감긴 줄: 고리 4개 + 맨 위 고리에서 구멍까지의 줄 + 구멍을 지난 줄과 꼬리
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const z of [0.384, 0.41, 0.436, 0.462]) parts.push(new THREE.TorusGeometry(K.WRAP_R, 0.012, 8, 72).translate(0, 0, z));
    parts.push(cylBetween(v3(K.STR_X, 0, 0.462), v3(K.STR_X, 0, 0.62), 0.012));
    parts.push(new THREE.SphereGeometry(0.012, 12, 8).translate(K.STR_X, 0, 0.62));
    parts.push(cylGeo('x', 0.012, K.STR_X, 0.2, 0, 0.62, 12));
    const w = named(mesh(merge(parts), matString), 'wraps');
    postG.add(w);
  }

  // ───────────── 벌레 나사 + 단추 축 + 버팀 고리 + 단추(rotation.x = +2πn) ─────────────
  const wormG = named(new THREE.Group(), 'wormG');
  wormG.position.set(0, WY, WZ);
  g.add(wormG);
  wormG.add(named(mesh(merge([cylGeo('x', 0.09, -0.3, 0.3, 0, 0, 48), wormThread()]), matWorm), 'worm'));
  wormG.add(named(mesh(merge([cylGeo('x', 0.05, -0.43, -0.3, 0, 0, 24), cylGeo('x', 0.05, 0.3, 0.4, 0, 0, 24), cylGeo('x', 0.05, 0.45, 1.0, 0, 0, 24)]), matShaft), 'wormShaft'));
  wormG.add(named(mesh(cylGeo('x', 0.08, 0.4, 0.45, 0, 0, 32), matCollar), 'thrustCollar'));
  {
    // 단추: 납작한 달걀꼴(x 1.00~1.30, 반지름 .22, 두께 .10)과 축에 끼운 둥근 자리
    const pts: V2[] = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      // 바깥쪽(오른쪽)이 조금 더 통통한 달걀: x 1.00~1.30, 높이 ±.22 안
      pts.push([1.15 + 0.15 * Math.cos(a), (0.22 * Math.sin(a) * (1 + 0.08 * Math.cos(a))) / 1.08]);
    }
    const plate = extrude(shapeFrom(pts), 0.1, 0.006, 8);
    plate.translate(0, 0, 0); // 두께 z ±.05 가운데 = 축 (로컬)
    const hub = cylGeo('x', 0.06, 1.0, 1.1, 0, 0, 32);
    wormG.add(named(mesh(merge([plate, hub]), matIvory), 'button'));
    // 흰 점(+y 쪽, 양쪽 넓은 면)
    wormG.add(named(mesh(merge([cylGeo('z', 0.02, 0.05, 0.056, 1.16, 0.15, 24), cylGeo('z', 0.02, -0.056, -0.05, 1.16, 0.15, 24)]), matDot), 'buttonDot'));
  }

  // ───────────── 기타 줄(위: 기둥에서 내려오는 점 → 너트 20칸, 아래: 너트 → 줄 끝 고정) ─────────────
  const NR = 22;
  const NSIDE = 8;
  const STR_R = 0.012;
  const NV = 20; // 너트까지 칸 수
  const ringY: number[] = [];
  for (let k = 0; k <= NV; k++) ringY.push(K.STR_TOP - ((K.STR_TOP - K.STR_NUT) * k) / NV);
  ringY.push(0.3);
  const ringX = (k: number): number => (k === NR - 1 ? K.STR_X : K.STR_X);
  const ringZ = (k: number): number => (k === NR - 1 ? 0.332 : K.STR_Z);
  const strPos = new Float32Array(NR * NSIDE * 3);
  const strNrm = new Float32Array(NR * NSIDE * 3);
  const strGeo = new THREE.BufferGeometry();
  {
    const idx: number[] = [];
    for (let k = 0; k < NR; k++) {
      for (let m = 0; m < NSIDE; m++) {
        const a = (m / NSIDE) * TAU;
        strNrm[(k * NSIDE + m) * 3] = Math.cos(a);
        strNrm[(k * NSIDE + m) * 3 + 2] = Math.sin(a);
      }
    }
    for (let k = 0; k < NR - 1; k++) {
      for (let m = 0; m < NSIDE; m++) {
        const m1 = (m + 1) % NSIDE;
        const a = k * NSIDE + m;
        const b = k * NSIDE + m1;
        const c = (k + 1) * NSIDE + m1;
        const d = (k + 1) * NSIDE + m;
        idx.push(a, b, c, a, c, d);
      }
    }
    strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
    strGeo.setAttribute('normal', new THREE.BufferAttribute(strNrm, 3));
    strGeo.setIndex(idx);
  }
  const stringMesh = named(mesh(strGeo, matString), 'string');
  stringMesh.frustumCulled = false;
  g.add(stringMesh);
  const setString = (dx: (y: number) => number): void => {
    for (let k = 0; k < NR; k++) {
      const x = ringX(k) + (k < NV + 1 ? dx(ringY[k]!) : 0);
      for (let m = 0; m < NSIDE; m++) {
        const a = (m / NSIDE) * TAU;
        const o = (k * NSIDE + m) * 3;
        strPos[o] = x + STR_R * Math.cos(a);
        strPos[o + 1] = ringY[k]!;
        strPos[o + 2] = ringZ(k) + STR_R * Math.sin(a);
      }
    }
    (strGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  };
  // 줄 표시 3(쉬는 자리 y .90·1.15·1.40): 줄이 감기면 기둥 쪽(위)으로 옮겨 간다
  const MARK_Y0 = [0.9, 1.15, 1.4];
  const marks: THREE.Mesh[] = MARK_Y0.map((_y0, i) => {
    const m = named(mesh(lathe([[0.0121, -0.015], [0.016, -0.015], [0.016, 0.015], [0.0121, 0.015], [0.0121, -0.015]], 16), matMark), `stringMark${i}`);
    g.add(m);
    return m;
  });

  // ───────────── 화살표 ─────────────
  // 2단계: 줄이 기둥을 되돌리려는 힘(빨강 굽은 화살, 바퀴 뒷면), 기어가 나사를 미는 힘(진한 초록), 버팀 고리가 벽을 미는 힘(회색)
  // 줄은 머리판 앞면에 있어 뒤에서는 보이지 않는다. 그래서 줄의 당김이 기둥(과 한 몸인 바퀴)을 되돌리려는 쪽(앞에서 보아 반시계 = +z 둘레)을
  // 바퀴 뒷면(z −.575, 반지름 .185)에 붙은 굽은 화살로 그린다. 화살 가운데는 줄이 기둥을 떠나는 쪽(−x).
  const PULL_R = 0.185;
  const PULL_Z = -0.575;
  const PULL_A0 = 125 * DEG;
  const PULL_SPAN = 110 * DEG;
  const pullG = named(new THREE.Group(), 'stringPull');
  {
    const m = glow(0xe03a2e, 0.9);
    const arc = new THREE.TorusGeometry(PULL_R, 0.013, 8, 40, PULL_SPAN - 6 * DEG);
    arc.rotateZ(PULL_A0);
    const aEnd = PULL_A0 + PULL_SPAN - 6 * DEG;
    const tx = -Math.sin(aEnd);
    const ty = Math.cos(aEnd);
    const head = new THREE.ConeGeometry(0.04, 0.09, 16);
    head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(tx, ty, 0)));
    head.translate(PULL_R * Math.cos(aEnd) + tx * 0.045, PULL_R * Math.sin(aEnd) + ty * 0.045, 0);
    // 기둥 축에 둔 그룹을 줄의 당김만큼 키운다(반지름 .185 → n 4 에서 .232, 바퀴 이뿌리 .25 안)
    pullG.position.set(0, PY, PULL_Z);
    pullG.add(mesh(arc, m), mesh(head, m));
    pullG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(pullG, { kind: 'arrow' });
  }
  // 굽은 화살 가운데(지시선 자리). 화살표 그룹 안은 지시선 대상에서 빠지므로 g 에 두고 apply 에서 화살 크기를 따라간다
  const PULL_TIP_A = 175 * DEG;
  const tPull = tipMesh('tipPull', g, PULL_R * Math.cos(PULL_TIP_A), PY + PULL_R * Math.sin(PULL_TIP_A), PULL_Z);
  const pushArrow = makeArrow('gearPush', 0x16805c, 0.3);
  pushArrow.grp.position.set(0, 1.44, WZ);
  // 버팀 고리가 벽을 미는 힘: 고리와 벽이 닿는 고리 띠(r .05~.08) 높이에서 +x, 화살 끝이 벽 안쪽 면 .45 에 닿는다(apply).
  // 축(쇠색) 위에 겹치면 안 보이므로 축 위로 비키고 짙은 색으로
  const COLLAR_AY = WY + 0.068;
  const collarArrow = makeArrow('collarForce', 0x262b33, 0.2);
  collarArrow.grp.position.set(0.45, COLLAR_AY, WZ);
  g.add(pullG, pushArrow.grp, collarArrow.grp);
  // 곧은 화살 막대 위의 지시선 자리(화살표 그룹 밖)
  const tPush = tipMesh('tipPush', g, 0.12, 1.44, WZ);
  const tCollarF = tipMesh('tipCollarForce', g, 0.45 + 0.08, COLLAR_AY, WZ);

  // 1단계: 손의 힘(보라 굽은 화살, 단추 둘레 r .30, 90°). 돌리는 쪽 끝에만 촉이 보인다
  const handG = named(new THREE.Group(), 'handForce');
  g.add(handG);
  const handHeads: THREE.Mesh[] = [];
  {
    const m = glow(PURPLE, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const R = 0.3;
    const a0 = 225 * DEG;
    const arc = new THREE.TorusGeometry(R, 0.011, 8, 40, 90 * DEG);
    arc.rotateZ(a0);
    // 둥근 줄 로컬 (x, y, z) → 세계 (z, x, y): φ(+y → +z)가 로컬 각과 같게
    const perm = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
    arc.applyMatrix4(perm);
    arc.translate(1.15, WY, WZ);
    handG.add(mesh(arc, m));
    for (const [phiDeg, sgn] of [
      [315, 1],
      [225, -1]
    ] as [number, number][]) {
      const phi = phiDeg * DEG;
      const ty = -Math.sin(phi) * sgn;
      const tz = Math.cos(phi) * sgn;
      const head = new THREE.ConeGeometry(0.034, 0.075, 16);
      head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(0, ty, tz)));
      head.translate(1.15, WY + R * Math.cos(phi) + ty * 0.037, WZ + R * Math.sin(phi) + tz * 0.037);
      const hm = mesh(head, m);
      handG.add(hm);
      handHeads.push(hm);
    }
    handG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(handG, { kind: 'arrow' });
  }

  // ───────────── 지시선 자리(보이지 않는 작은 삼각형. 도는 부품의 점은 돌지 않는 부모에 둔다) ─────────────
  const tHead = tipMesh('tipHeadstock', g, -0.55, 2.1, 0.26);
  const tPost = tipMesh('tipPost', g, 0, 1.82, 0.74);
  const tString = tipMesh('tipString', g, K.STR_X, 1.1, K.STR_Z + STR_R);
  const tNut = tipMesh('tipNut', g, 0.2, 0.6, 0.372);
  const tButton = tipMesh('tipButton', g, 1.15, 1.47, WZ);
  // 기어 상자: 앞에서는 머리판에 가려 보이지 않으므로 1단계(뒤)에서, 뒷벽을 치워 드러난 왼벽 뒤끝 면에
  const tHouse = tipMesh('tipHousing', g, -0.425, 1.62, -0.712);
  const tWorm = tipMesh('tipWorm', g, 0, 1.09, -0.55);
  const tWheel = tipMesh('tipWheel', g, 0, 2.03, -0.56);
  const tButton2 = tipMesh('tipButtonBack', g, 1.15, 1.4, -0.55);
  const tCollar = tipMesh('tipCollar', g, 0.425, 1.24, -0.576);
  const tThread = tipMesh('tipThread', g, -0.15, 1.26, -0.68);

  // ───────────── 상태 ─────────────
  let tm = 0; // 자동 시각(닫힌 식)
  let mt = 0; // 조작 시계(정지 중에는 가지 않고, 되감아도 앞으로만 간다)
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let nFrom = 0;
  let nTo = 0;
  let t0 = 0;
  let ts = 0;
  let moving = false;
  let gTgt = 1; // 튕김 세기 목표(0~1)
  let gSm = 1; // 지금 세기(부드럽게 따라간다)
  let wA = 1; // 자동 튕김이 줄을 떨게 하는 정도(조작 중에는 0)
  const events: number[] = []; // 손으로 튕긴 때(mt)
  let pendPluck = 0; // 소리: 1 도착, 2 손
  let nPrev = 0;
  let rate = 0; // 화면에서 단추가 도는 쪽·빠르기(바퀴/초)
  let curN = 0;
  let lastK = 0;
  let retT = K.RETURN_T; // 「자동으로 보기」로 이어 붙이는 시간(돌릴 양에 따라 손으로 돌리는 빠르기와 같게)

  const nNow = (): number => {
    if (mode === 'auto') return K.nAuto(tm);
    if (mode === 'manual') return moving ? nFrom + (nTo - nFrom) * K.S((mt - t0) / ts) : nTo;
    const s = K.S((mt - t0) / retT);
    return nFrom * (1 - s) + K.nAuto(tm) * s;
  };

  /** 손으로 한 번 튕긴다. 바로 앞(.35초 안)에 튕겼으면 건너뛴다(막대를 끌 때 소리가 잇달아 나지 않게). 튕겼으면 true */
  const addEvent = (): boolean => {
    if (events.length > 0 && mt - events[events.length - 1]! < 0.35) return false;
    events.push(mt);
    while (events.length > 3) events.shift();
    return true;
  };
  let lastSound = -1e9; // 마지막으로 소리를 낸 조작 시계(바로 겹치는 소리는 건너뛴다)

  const advance = (): void => {
    if (mode === 'manual' && moving && mt - t0 >= ts) {
      moving = false;
      events.push(t0 + ts);
      while (events.length > 3) events.shift();
      pendPluck = pendPluck === 0 ? 1 : pendPluck;
    }
    if (mode === 'return' && mt - t0 >= retT) mode = 'auto';
    while (events.length > 0 && mt - events[0]! >= K.VIB_END) events.shift();
  };

  // 줄의 x 어긋남(자동 + 손으로 튕긴 것을 겹쳐서)
  let autoTau = 1e9;
  const vibAt = (y: number): number => {
    let s = wA * K.vib(y, autoTau);
    for (const e of events) s += K.vib(y, mt - e);
    return gSm * s;
  };

  // ───────────── 이름표 ─────────────
  let T = 1;
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const TAGS: TagDef[] = [
    { stages: [0], text: '기타 머리판', k: 0.62, pos: () => [-1.25, 2.3, 0.4], tip: tHead },
    { stages: [0], text: '줄감개 기둥', k: 0.6, pos: () => [0.55, 2.35, 0.85], tip: tPost, still: true },
    { stages: [0], text: '기타 줄', k: 0.6, pos: () => [-0.85, 1.1, 0.6], tip: tString },
    { stages: [0], text: '너트(줄 받침)', k: 0.56, pos: () => [0.8, 0.68, 0.55], tip: tNut },
    { stages: [0], text: '돌림 단추', k: 0.58, pos: () => [1.3, 2.0, -0.3], tip: tButton, still: true },
    { stages: [1], text: '기어 상자', k: 0.52, pos: () => [-0.5, 0.95, -0.95], tip: tHouse },
    { stages: [1], text: '벌레 나사', k: 0.52, pos: () => [0.12, 0.93, -0.95], tip: tWorm, still: true },
    { stages: [1], text: '벌레 바퀴', k: 0.52, pos: () => [-0.2, 2.3, -0.95], tip: tWheel, still: true },
    { stages: [1], text: '돌림 단추', k: 0.5, pos: () => [0.95, 1.98, -0.85], tip: tButton2, still: true },
    { stages: [1], text: '버팀 고리', k: 0.48, pos: () => [0.82, 1.02, -0.9], tip: tCollar, still: true },
    { stages: [2], text: '줄이 기둥을 되돌리려는 힘', k: 0.46, pos: () => [-0.25, 2.06, -0.8], tip: tPull },
    { stages: [2], text: '기어가 나사를 미는 힘', k: 0.46, pos: () => [0.3 * T + 0.12, 1.6, WZ], tip: tPush },
    { stages: [2], text: '나사산 기울기', k: 0.44, pos: () => [-0.45, 1.0, -0.85], tip: tThread, still: true },
    { stages: [2], text: '버팀 고리가 벽을 미는 힘', k: 0.44, pos: () => [0.55, 0.98, -0.6], tip: tCollarF }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  const apply = (): void => {
    const n = nNow();
    curN = n;
    T = K.tension(n);
    autoTau = K.autoPluck(tm).tau;
    postG.rotation.z = K.postDeg(n) * DEG;
    wormG.rotation.x = TAU * n;

    // 줄과 줄 표시
    setString(vibAt);
    MARK_Y0.forEach((y0, i) => {
      const y = y0 + K.markShift(y0, n);
      marks[i]!.position.set(K.STR_X + vibAt(y), y, K.STR_Z);
    });
    tString.position.x = K.STR_X + vibAt(1.1);

    // 보이기
    housingBack.visible = stage === 0;

    // 화살표
    const f2 = stage === 2;
    pullG.visible = f2;
    pullG.scale.set(T, T, 1);
    tPull.position.set(PULL_R * T * Math.cos(PULL_TIP_A), PY + PULL_R * T * Math.sin(PULL_TIP_A), PULL_Z);
    pushArrow.grp.visible = f2;
    collarArrow.grp.visible = f2;
    setArrowLen(pushArrow, 0.3 * T);
    // 화살 끝이 오른벽 안쪽 면(x .45)에 닿게: 고리 쪽에서 벽을 민다
    setArrowLen(collarArrow, 0.2 * T);
    collarArrow.grp.position.x = 0.45 - 0.2 * T;
    tCollarF.position.x = 0.45 - 0.2 * T + 0.05;
    const turning = Math.abs(rate) > 0.05;
    handG.visible = stage === 1 && turning;
    handHeads[0]!.visible = rate > 0;
    handHeads[1]!.visible = rate < 0;

    // 이름표
    for (const { w, def } of wraps) {
      const vis = def.stages.includes(stage);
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

  /** 정지 단추를 누른 직후 시작한 움직임은 update 가 오지 않으므로, 멈춘 것을 알아채면 도중 자세에 서지 않고 목표 자세로 간다 */
  const settle = (): void => {
    if (!moving && mode !== 'return' && pendPluck !== 2) return;
    if (!stopped()) return;
    if (pendPluck === 2) {
      // 정지 직후 튕김: 튕긴 직후(떨림이 가장 클 때)의 모습으로 두고, 나중에 재생할 때 묵은 소리를 내지 않는다
      if (events.length > 0) events[events.length - 1] = mt - 1 / 24;
      pendPluck = 0;
    }
    if (mode === 'manual') {
      moving = false;
      wA = 0;
    } else if (mode === 'return') {
      mode = 'auto';
      gSm = gTgt;
      wA = 1;
    }
    rate = 0;
    nPrev = nNow();
    apply();
  };

  // ───────────── 조작 ─────────────
  let turnVal = K.N_MAX; // 「단추 돌린 바퀴 수」 막대의 지금 값(처음 값 4)
  const setControl = (id: string, v: number): void => {
    if (id === 'pluck' && mode !== 'manual') {
      // 튕김 세기만 바꿔도 「내가 조작 중」이 되어 막대가 진하게 보인다 → 단추도 막대에 보이는 값(turnVal)으로 맞춘다
      setControl('turn', turnVal);
    }
    if (id === 'turn') {
      const tgt = K.clamp(v, 0, K.N_MAX);
      turnVal = tgt;
      const cur = nNow();
      mode = 'manual';
      if (stopped()) {
        // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
        moving = false;
        nTo = tgt;
        wA = 0;
        rate = 0;
      } else {
        const dn = tgt - cur;
        if (Math.abs(dn) < 0.005) {
          moving = false;
          nTo = cur;
        } else {
          nFrom = cur;
          nTo = tgt;
          ts = K.turnTime(dn);
          t0 = mt;
          moving = true;
        }
      }
      nPrev = nNow();
      apply();
    } else if (id === 'pluck') {
      gTgt = K.clamp(v, 0, 100) / 100;
      if (stopped()) {
        gSm = gTgt;
        // 정지 중: 튕긴 직후(떨림이 가장 클 때)의 모습으로 둔다. 0 이면 줄이 곧다(gSm 0)
        events.length = 0;
        if (gTgt > 0) events.push(mt - 1 / 24);
        pendPluck = 0;
      } else if (gTgt > 0) {
        if (addEvent()) pendPluck = 2;
      } else {
        // 0: 튕기지 않는다. 남은 떨림은 gSm 이 .2초쯤에 0 으로 줄며 잦아든다(소리 없음)
        if (pendPluck === 2) pendPluck = 0;
      }
      apply();
    }
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const n = curN;
    const f = K.pitch(n);
    const out: MovementNote[] = [];
    out.push({ label: '단추 돌린 바퀴', value: `${n.toFixed(2)}바퀴` });
    out.push({ label: '기둥이 돈 각', value: `${(24 * n).toFixed(1)}°` });
    out.push({ label: '줄의 당김', value: `처음의 ${T.toFixed(2)}배` });
    out.push({ label: '소리 높이', value: `${f.toFixed(0)}Hz${f.toFixed(0) === '196' ? ' — 솔(G)' : ''}` });
    const principle = [
      '단추 15바퀴에 기둥이 1바퀴 돌아요. 그래서 줄을 아주 조금씩 감아 음을 곱게 맞출 수 있어요.',
      '나사산이 한 바퀴 돌 때 바퀴의 이를 하나씩 밀어요. 바퀴의 이 15개를 모두 밀면 기둥이 한 바퀴 돌아요.',
      '줄이 당겨도 바퀴는 나사를 옆으로 밀 뿐이에요. 나사산의 기울기가 마찰보다 작아 나사가 돌지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const colors = [
      '은색 줄 위의 짙은 회색 띠 셋 = 줄 표시(줄이 감기면 기둥 쪽으로 옮겨 가요). 단추의 흰 점 = 단추가 도는 것을 보여 주는 표시.',
      '보라색 굽은 화살표 = 손이 단추를 돌리는 힘과 방향(돌리는 동안만 보여요). 단추의 흰 점 = 단추가 도는 것을 보여 주는 표시.',
      '빨간 굽은 화살표 = 줄이 기둥(과 바퀴)을 풀리는 쪽으로 되돌리려는 힘, 진한 초록 = 바퀴가 나사를 옆(축 방향)으로 미는 힘, 짙은 회색 = 버팀 고리가 상자 벽을 미는 힘. 줄이 세게 당겨질수록 화살표가 커져요.'
    ];
    out.push({ label: '색과 화살표', value: colors[stage]! });
    out.push({ label: '메모', value: '줄감개를 약 10배로 크게, 이 수를 적게 그렸어요. 줄이 잘 늘어나게 그려서 실제보다 단추를 많이 돌려요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '기어 상자는 머리판 뒤에 있어 앞에서는 보이지 않아요. 기어는 뒤에서만 보이므로 다음 두 단계는 뒤에서 본 그림이고, 단추가 왼쪽에 오며 기둥이 반대로 도는 것처럼 보여요.'
          : stage === 1
            ? '뒤에서 보는 그림이라 단추가 왼쪽에 오고, 기둥이 앞에서 볼 때와 반대로 도는 것처럼 보여요. 속을 보이려고 기어 상자의 뒷벽을 치웠어요.'
            : '뒤에서 보는 그림이에요. 줄은 머리판 앞면에 있어 보이지 않으므로, 줄이 당기는 힘 대신 그 힘이 기둥과 바퀴를 되돌리려는 쪽을 바퀴 뒷면의 굽은 화살표로 그렸어요. 속을 보이려고 기어 상자의 뒷벽을 치웠어요.'
    });
    out.push({ label: '메모', value: '기어가 드러난 줄감개, 한쪽에 여섯 개를 늘어놓은 머리판도 있어요. 비율은 제품마다 달라요. 줄의 떨림은 크고 느리게 그렸고, 너트의 줄 홈·상자 나사는 생략했어요. 브리지까지 가는 줄은 짧게 잘라 줄 끝 고정 핀에 묶었어요.' });
    return out;
  };

  const VIEW0 = { pos: [2.1, 2.05, 2.7] as [number, number, number], target: [0.2, 1.4, 0.05] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '줄 감기', hint: '단추를 돌리면 기둥이 조금씩 돌며 줄을 감아요. 줄이 세게 당겨질수록 소리가 높아져요.', view: VIEW0 },
      {
        id: 'worm',
        label: '벌레 기어',
        hint: '단추가 15바퀴 돌 때 바퀴는 1바퀴 돌아요. 뒤에서 보아서 기둥이 앞에서와 반대로 도는 것처럼 보여요.',
        view: { pos: [0.52, 1.98, -2.53], target: [0.3, 1.5, -0.5] }
      },
      {
        id: 'lock',
        label: '저절로 안 풀리는 까닭',
        hint: '줄이 기둥을 되돌리려 하면 바퀴는 나사를 옆으로만 밀어요. 나사산이 거의 눕혀 있어 마찰이 이겨요.',
        view: { pos: [0.33, 1.64, -2.08], target: [0.12, 1.45, -0.5] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'turn', label: '단추 돌린 바퀴 수', min: 0, max: K.N_MAX, step: 0.25, value: K.N_MAX, unit: '바퀴' },
      { id: 'pluck', label: '튕김 세기 (손으로 줄 튕기기)', min: 0, max: 100, step: 10, value: 100, unit: '%' }
    ],
    presets: [
      { label: '풀림', values: { turn: 0 } },
      { label: '반쯤', values: { turn: 2 } },
      { label: '맞춤', values: { turn: 4 } }
    ],
    setControl,
    resetControls(): void {
      turnVal = K.N_MAX;
      if (mode === 'auto' && gTgt === 1) return;
      gTgt = 1;
      if (stopped()) {
        events.length = 0;
        mode = 'auto';
        moving = false;
        gSm = 1;
        wA = 1;
        rate = 0;
        pendPluck = 0;
        nPrev = nNow();
      } else if (mode === 'manual') {
        // 지금 자세에서 자동 식으로 부드럽게 이어 붙인다(끝에서는 자동 n 과 같다)
        nFrom = nNow();
        retT = Math.max(K.RETURN_T, K.turnTime(nFrom - K.nAuto(tm)));
        mode = 'return';
        t0 = mt;
        moving = false;
        pendPluck = 0;
      }
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual' || gTgt !== 1;
    },
    followPoint: () => {
      settle(); // 매 프레임 불리므로 정지 중에도 멈춘 것을 알아챈다
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const ad = Math.abs(d); // 되감을 때 update 는 음수 dt 를 주므로, 조작 상태는 크기만 쓴다
      tm += d;
      mt += ad;
      const ks = 1 - Math.exp(-10 * Math.abs(dt));
      gSm += (gTgt - gSm) * ks;
      wA += ((mode === 'manual' ? 0 : 1) - wA) * ks;
      advance();
      const ap = K.autoPluck(tm);
      const nn = nNow();
      if (ad > 1e-5) rate = (nn - nPrev) / ad;
      nPrev = nn;
      apply();
      // 소리: 자동 튕김은 닫힌 식의 때에, 조작은 단추가 도착했을 때와 손으로 튕겼을 때
      // 세기는 막대 값(gTgt)을 따른다: 0 이면 소리 없음. .15초 안에 겹치는 소리는 건너뛴다
      const quiet = speed <= 0 || ad >= 0.5 || gTgt < 0.02;
      const pluckSound = (): void => {
        if (quiet || mt - lastSound < 0.15) return;
        mdPluck(K.pitch(nn), 0.16 * gTgt);
        lastSound = mt;
      };
      if (ap.k !== lastK) {
        if (mode === 'auto') pluckSound();
        lastK = ap.k;
      }
      if (pendPluck !== 0) {
        pluckSound();
        pendPluck = 0;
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
