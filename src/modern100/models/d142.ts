// 142 해를 따라가는 태양광 판 — 남북으로 놓인 긴 돌림 축에 판 넷을 붙이고, 가운데 기둥의 모터가 웜(나사 모양 기어)과 웜 바퀴로 축을 천천히 돌려
// 판이 아침에는 동쪽, 낮에는 위, 저녁에는 서쪽을 향하게 한다. 설계표 docs/modern100-sheets/142.md · 식은 kit/k142.ts.
// 동쪽 = +z. 돌림 축(그룹 spin)은 (0, 1.10, 0) 에서 rotation.x = ρ 로 돌고, 웜은 rotation.z = 36ρ 로 돈다(같은 부호).
// 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작 m(0 고정 ~ 1 따라감)만 상태이고 정지 중에는 바로 목표 값, 재생 중에는 1초에 1씩 이어 간다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k142';

const DEG = K.DEG;
const TAU = K.TAU;
const AX = K.AXIS_Y;
const WY = K.WORM_Y; // 웜 중심 y .834
const BLUE = 0x2f7fd8;
const YELLOW = 0xf2b619;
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

/** 축이 x 인 회전체: 단면 (r, x) */
function lathX(profile: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2); // 단면의 y → 세계 x
  return g;
}

/** 축 x 의 고리(안 rIn · 바깥 rOut, x0 ~ x1) */
function ringX(rIn: number, rOut: number, x0: number, x1: number, segs = 40): THREE.BufferGeometry {
  return lathX(
    [
      [rIn, x0],
      [rOut, x0],
      [rOut, x1],
      [rIn, x1],
      [rIn, x0]
    ],
    segs
  );
}

/** (y, z) 평면의 모양(모양의 x = 세계 y, 모양의 y = 세계 z)을 x 방향 두께 x0 ~ x1 의 판으로 */
function plateYZ(shape: THREE.Shape, x0: number, x1: number, curveSegs = 48): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, curveSegs);
  permuteXYZtoZXY(g); // (X, Y, Z) → 세계 (x = Z, y = X, z = Y)
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 웜 나사산: 사다리꼴 단면(뿌리 r .033 반폭 .014 → 끝 r .060 반폭 .0035)을 리드 .0377 의 오른나사 나선으로 쓸어 만든다(축 z, 웜 로컬) */
const LEAD = Math.PI * 0.012; // 모듈 .012
const THREAD_Z0 = -0.028275; // 나선 시작 위상: a = π/2(맨 위) 에서 z = −.01885
function wormThread(): THREE.BufferGeometry {
  const C = LEAD / TAU;
  const a0 = (-0.1055 - THREAD_Z0) / C; // 나사산 가운데 z −.1055 ~ +.1055 (끝면까지 ±.119 < 받침 .13)
  const a1 = (0.1055 - THREAD_Z0) / C;
  const n = Math.round(((a1 - a0) / TAU) * 32);
  const RR = 0.033;
  const HR = 0.014;
  const RC = 0.06;
  const HC = 0.0035;
  const pt = (u: number, r: number, dz: number): number[] => [r * Math.cos(u), r * Math.sin(u), THREAD_Z0 + C * u + dz];
  const prof = (u: number): number[][] => [pt(u, RR, -HR), pt(u, RC, -HC), pt(u, RC, HC), pt(u, RR, HR)];
  const pos: number[] = [];
  const idx: number[] = [];
  // 면 셋(한쪽 옆면 · 꼭대기 · 다른 옆면)을 각각 따로 이어, 면 사이는 각이 지고 나선 방향은 매끈하게
  for (let e = 0; e < 3; e++) {
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const u = a0 + ((a1 - a0) * k) / n;
      const pr = prof(u);
      pos.push(...pr[e]!, ...pr[e + 1]!);
    }
    for (let k = 0; k < n; k++) {
      const a = base + 2 * k;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  // 두 끝 마개
  for (const [u, flip] of [[a0, false], [a1, true]] as const) {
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

/** 단위 길이 +y 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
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
  barG.translate(0, 0.5, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.1, 16);
  headG.translate(0, 0.05, 0);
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
  setArrowLen(a, 0.6);
  return a;
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.1);
  a.bar.scale.y = l;
  a.head.position.y = l;
}

const UP = new THREE.Vector3(0, 1, 0);
/** 화살표를 (x, y, z) 에서 방향 d(y–z 평면 안의 단위 벡터)로 */
function aimArrow(a: Arrow, x: number, y: number, z: number, dy: number, dz: number): void {
  a.grp.position.set(x, y, z);
  a.grp.quaternion.setFromUnitVectors(UP, v3(0, dy, dz));
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: [number, number, number];
  target: string | null;
  still?: boolean;
  /** 움직이는 자리(없으면 pos). null 이면 숨긴다 */
  dyn?: () => [number, number, number] | null;
}

export default function buildD142(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matPost = paint(0x9aa6b0, { roughness: 0.5 });
  const matBear = paint(0x7d8a96, { roughness: 0.5 });
  const matTube = steel();
  const matPanel = paint(0x1f3d6b, { metalness: 0.3, roughness: 0.3 });
  const matFrame = paint(0xc9d1d8, { metalness: 0.6, roughness: 0.35 });
  const matLine = paint(0x6f8fb8, { metalness: 0.3, roughness: 0.4 });
  const matWheel = paint(0xe8c25a, { roughness: 0.35, metalness: 0.3 });
  const matWorm = paint(0xd9822b, { roughness: 0.35, metalness: 0.3 });
  const matShaft = steel();
  const matMotor = paint(0x4d5a64, { roughness: 0.45 });
  const matHouse = paint(0x56606a, { roughness: 0.5 });
  const matCtl = paint(0xd8dee3, { roughness: 0.5 });
  const matLamp = glow(0x2fae5a, 0.9);
  const matSun = glow(0xffd23e, 1.0);

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mk(geo, mat, name);
    parent.add(m);
    return m;
  };

  // ───────────── 고정 부품 ─────────────
  // 기둥 셋(바깥 둘 y .18~1.01, 가운데 y .18~.74)
  add(
    merge([
      boxGeo(-1.55, -1.45, 0.18, 1.01, -0.05, 0.05),
      boxGeo(1.45, 1.55, 0.18, 1.01, -0.05, 0.05),
      boxGeo(-0.05, 0.05, 0.18, 0.74, -0.05, 0.05)
    ]),
    matPost,
    'posts'
  );
  // 축 받침 둘: 고리(축 둘레, 안 .065 · 바깥 .09) + 아래 받침 블록
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [[-1.55, -1.45], [1.45, 1.55]] as const) {
      const r = ringX(0.065, 0.09, x0, x1, 40);
      r.translate(0, AX, 0);
      parts.push(r, boxGeo(x0, x1, 1.01, 1.04, -0.06, 0.06));
    }
    add(merge(parts), matBear, 'bearings');
  }
  // 가운데 기둥 윗판 — x ±.07(설계표 ±.10 은 판(x ±.08 부터)이 동쪽으로 54° 안팎 기울 때 아래 모서리가 윗판에 박혔다. 검증에서 고침)
  add(boxGeo(-0.07, 0.07, 0.74, 0.76, -0.22, 0.42), matPost, 'postPlate');
  // 제어함(가운데 기둥 앞면)과 초록 등
  add(boxGeo(-0.1, 0.1, 0.42, 0.62, 0.05, 0.15), matCtl, 'controller');
  add(cylGeo('z', 0.015, 0.149, 0.156, 0, 0.58, 20), matLamp, 'controllerLamp');
  // 모터(z 방향 원기둥)와 받침 다리
  add(cylGeo('z', 0.06, 0.19, 0.4, 0, WY, 40), matMotor, 'motor');
  add(boxGeo(-0.03, 0.03, 0.76, 0.774, 0.25, 0.35), matMotor, 'motorFoot');
  // 웜 받침 둘(축대 구멍이 있는 블록): x ±.05, y .76~.87, z .13~.17 · −.17~−.13
  {
    const s = shapeFrom([[-0.05, 0.76], [0.05, 0.76], [0.05, 0.87], [-0.05, 0.87]]);
    s.holes.push(circlePath(0, WY, 0.015));
    const parts: THREE.BufferGeometry[] = [];
    for (const zc of [0.15, -0.15]) {
      const b = extrude(s, 0.04, 0, 20);
      b.translate(0, 0, zc);
      parts.push(b);
    }
    add(merge(parts), matBear, 'wormBearings');
  }

  // 돌림 장치 껍데기(1단계에서 치운다): 웜 바퀴를 덮는 옆판 둘과 둥근 테, 그리고 받침 판까지 내려온 발 넷.
  // 설계표의 「웜 덮개 관」은 웜 받침 블록과 바퀴 이가 겹쳐 뺐다(제작 결과 참고). 아래는 웜이 들어가도록 열려 있다
  const housing = ((): THREE.Mesh => {
    const parts: THREE.BufferGeometry[] = [];
    const CH = 0.895; // 옆판 아래 끊는 높이(웜 나사산 위 .874 보다 높게, 관 대신 발로 받침 판에 선다)
    const phiOpen = Math.acos((AX - 0.9) / 0.2525); // 테는 y .90 위만
    const ring = plateYZ(annularSector(0.245, 0.26, Math.PI + phiOpen, Math.PI - phiOpen + TAU), -0.06, 0.06, 64);
    ring.translate(0, AX, 0);
    parts.push(ring);
    // 옆판: 반지름 .07~.26 원판에서 y < CH 를 뺀다
    const half = Math.sqrt(0.26 * 0.26 - (AX - CH) * (AX - CH)); // 끊긴 자리의 z 반폭
    const aCut = Math.atan2(half, -(AX - CH)); // 모양 극각(x = 세계 y 의 위쪽 −)
    for (const [x0, x1] of [[0.045, 0.06], [-0.06, -0.045]] as const) {
      const p = plateYZ(annularSector(0.07, 0.26, TAU - aCut, TAU + aCut), x0, x1, 64); // 아래(극각 π) 쪽 쐐기를 뺀 나머지
      p.translate(0, AX, 0);
      parts.push(p);
      for (const zc of [0.18, -0.18]) parts.push(boxGeo(x0, x1, 0.76, 0.91, zc - 0.01, zc + 0.01)); // 발: 받침 판에서 옆판 아래 끝까지
    }
    return add(merge(parts), matHouse, 'housing');
  })();

  // ───────────── 웜(rotation.z = 36ρ) ─────────────
  const wormG = named(new THREE.Group(), 'wormG');
  wormG.position.set(0, WY, 0);
  g.add(wormG);
  wormG.add(mk(cylGeo('z', 0.035, -0.12, 0.12, 0, 0, 40), matWorm, 'wormRoot'));
  wormG.add(mk(wormThread(), matWorm, 'wormThread'));
  wormG.add(mk(cylGeo('z', 0.015, -0.185, 0.2, 0, 0, 20), matShaft, 'wormShaft'));
  matWorm.side = THREE.DoubleSide;

  // ───────────── 돌림 축과 그 자식(rotation.x = ρ) ─────────────
  const spin = named(new THREE.Group(), 'spin');
  spin.position.set(0, AX, 0);
  g.add(spin);
  spin.add(mk(cylGeo('x', 0.06, -1.7, 1.7, 0, 0, 40), matTube, 'tube'));
  // 웜 바퀴: 36이, 이끝 r .228 · 이뿌리 r .201, x 두께 .05, 가운데 구멍 r .06. ρ = 0 에서 이 하나가 −y(웜 쪽)를 향한다(극각 π)
  {
    const shape = shapeFrom(involuteOutline(K.WORM_N, 0.228, 0.201, Math.PI));
    shape.holes.push(circlePath(0, 0, 0.06));
    const geo = extrude(shape, 0.05, 0, 8);
    permuteXYZtoZXY(geo);
    spin.add(mk(geo, matWheel, 'wheel'));
  }

  // 판 넷(받침대·판·테·선): 판마다 한 그룹 — 1단계에서 가운데 둘을 치운다
  const panelG: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const [x0, x1] = K.PANEL_X[i]!;
    const grp = named(new THREE.Group(), `panel_${i}`);
    spin.add(grp);
    panelG.push(grp);
    // 받침대 둘: 판 양 끝에서 .04 안쪽, 폭 .04, 로컬 y .06~.09, z ±.60
    grp.add(mk(merge([boxGeo(x0 + 0.04, x0 + 0.08, 0.06, 0.09, -0.6, 0.6), boxGeo(x1 - 0.08, x1 - 0.04, 0.06, 0.09, -0.6, 0.6)]), matBear, `rails_${i}`));
    grp.add(mk(boxGeo(x0, x1, 0.09, 0.13, -0.65, 0.65), matPanel, `module_${i}`));
    // 은색 테(폭 .02, y .13~.135)
    grp.add(
      mk(
        merge([
          boxGeo(x0, x1, 0.13, 0.135, -0.65, -0.63),
          boxGeo(x0, x1, 0.13, 0.135, 0.63, 0.65),
          boxGeo(x0, x0 + 0.02, 0.13, 0.135, -0.63, 0.63),
          boxGeo(x1 - 0.02, x1, 0.13, 0.135, -0.63, 0.63)
        ]),
        matFrame,
        `frame_${i}`
      )
    );
    // 가는 선: x 방향 2줄(z ±.21) · z 방향 5줄(폭 .006, y .13~.132)
    const lines: THREE.BufferGeometry[] = [];
    for (const zc of [-0.21, 0.21]) lines.push(boxGeo(x0 + 0.02, x1 - 0.02, 0.13, 0.132, zc - 0.003, zc + 0.003));
    for (let k = 1; k <= 5; k++) {
      const xc = x0 + 0.02 + ((x1 - x0 - 0.04) * k) / 6;
      lines.push(boxGeo(xc - 0.003, xc + 0.003, 0.13, 0.132, -0.63, 0.63));
    }
    grp.add(mk(merge(lines), matLine, `cells_${i}`));
  }

  // ───────────── 해와 햇빛 ─────────────
  const sun = named(mesh(new THREE.SphereGeometry(0.14, 32, 20), matSun), 'sun');
  sun.castShadow = false;
  sun.receiveShadow = false;
  sun.userData.noAO = true;
  g.add(sun);

  // 햇빛: 나란한 빛줄기 다발(햇빛에 수직으로 같은 간격 w). 판에 닿는 줄은 판 윗면에서 끝나고, 판을 비켜 간 줄은 판 면을 지나 조금 더 가다 사라진다.
  // 0단계는 판마다 줄 셋, 1단계는 보이는 바깥 판 둘, 2단계는 앞 판(x .77~1.42) 하나에 줄 다섯(판이 비스듬하면 닿는 줄이 줄어드는 것을 옆에서 본다)
  const LINE_SETS: { p: number; w: number }[][] = [
    [0, 1, 2, 3].flatMap((p) => [-0.42, 0, 0.42].map((w) => ({ p, w }))),
    [-0.42, 0, 0.42].map((w) => ({ p: 0, w })), // 1단계: 먼 판 하나(가까운 판의 빛줄기는 카메라 앞을 크게 가려서 뺀다)
    [-0.42, -0.21, 0, 0.21, 0.42].map((w) => ({ p: 3, w }))
  ];
  const NRAY = 12 * K.RAY_DOTS;
  const cross: K.RayCross = { d: 0, hit: false };
  const rays = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), glow(0xffd23e, 1.0), NRAY);
  rays.name = 'sunlight';
  rays.castShadow = false;
  rays.receiveShadow = false;
  rays.frustumCulled = false;
  rays.userData.noAO = true;
  setMM(rays, { kind: 'flow' });
  g.add(rays);
  // 빛줄기 선(줄마다 가는 노란 선 하나 — 점이 그 위를 흐른다)
  const beamGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 6, 1, true);
  beamGeo.translate(0, 0.5, 0);
  const beams = new THREE.InstancedMesh(beamGeo, glow(0xffd23e, 0.8), 12);
  beams.name = 'sunbeams';
  beams.castShadow = false;
  beams.receiveShadow = false;
  beams.frustumCulled = false;
  beams.userData.noAO = true;
  setMM(beams, { kind: 'flow' });
  g.add(beams);
  const M4 = new THREE.Matrix4();
  const P4 = new THREE.Vector3();
  const Q4 = new THREE.Quaternion();
  const S4 = new THREE.Vector3();
  const QB = new THREE.Quaternion();
  const VS = new THREE.Vector3();

  // 화살표(2단계): 판이 향하는 쪽(파랑) · 햇빛이 오는 쪽(노랑)
  const nArrow = makeArrow('plateDirArrow', BLUE);
  const sArrow = makeArrow('sunDirArrow', YELLOW);
  g.add(nArrow.grp, sArrow.grp);
  const ARROW_L = 0.6;

  // ───────────── 지시선 끝 ─────────────
  tipMesh('tipPanel', panelG[3]!, 1.095, 0.13, 0);
  tipMesh('tipAxis', g, 1.62, AX, 0.06);
  tipMesh('tipHousing', g, 0.06, 1.03, 0.14);
  tipMesh('tipCtl', g, 0, 0.5, 0.15);
  tipMesh('tipWorm', g, 0.05, WY, 0.05);
  tipMesh('tipWheel', spin, 0.025, 0, 0.19); // 바퀴의 +x 면(웜 쪽에서 본 면)
  tipMesh('tipMotor', g, 0.06, WY, 0.3);
  tipMesh('tipAxis1', g, 0.4, AX + 0.06, 0);
  tipMesh('tipBearing', g, 0.05, 0.8, -0.15); // 모터 반대쪽 웜 받침의 +x 면(1단계에서 웜 오른쪽에 보이는 면)

  // ───────────── 이름표 ─────────────
  // 2단계 화살표 이름표 자리(apply 에서 채운다)
  const arrowTagPos: { n: [number, number, number]; s: [number, number, number] } = { n: [0, 0, 0], s: [0, 0, 0] };
  const TAGS: TagDef[] = [
    { stages: [0], text: '태양광 판', k: 0.62, pos: [1.4, 2.1, 0.95], target: 'tipPanel' },
    { stages: [0], text: '돌림 축', k: 0.58, pos: [1.6, 1.8, -0.1], target: 'tipAxis', still: true },
    { stages: [0], text: '돌림 장치', k: 0.58, pos: [0.55, 0.55, 0.95], target: 'tipHousing' },
    { stages: [0], text: '제어함', k: 0.56, pos: [-0.55, 0.35, 0.95], target: 'tipCtl' },
    // 0단계는 해 공의 화면 오른쪽 옆(한낮에 해 위쪽이 화면 끝이라)
    { stages: [0], text: '해', k: 0.58, pos: [0, 0, 0], target: 'sun', dyn: () => (sun.visible ? [sun.position.x + 0.17, sun.position.y - 0.05, sun.position.z - 0.32] : null) },
    // 2단계는 해 공 위(화살표 이름표가 해 공의 옆으로 오기 쉬워서). 한낮에는 해 공과 함께 화면 위로 벗어난다
    { stages: [2], text: '해', k: 0.8, pos: [0, 0, 0], target: 'sun', dyn: () => (sun.visible ? [sun.position.x, sun.position.y + 0.26, sun.position.z] : null) },
    // 동쪽은 아침 해 아래 바닥 쪽, 서쪽은 판 줄 뒤 하늘(해의 길 안쪽) — 둘 다 판과 해 공에 겹치지 않는 자리
    { stages: [0], text: '동쪽', k: 0.8, pos: [-0.5, 0.6, 1.55], target: null },
    { stages: [0], text: '서쪽', k: 0.8, pos: [-1.9, 1.55, -2.0], target: null },
    { stages: [2], text: '동쪽', k: 0.62, pos: [1.2, 0.75, 1.0], target: null },
    { stages: [2], text: '서쪽', k: 0.62, pos: [1.2, 0.75, -1.0], target: null },
    { stages: [1], text: '웜(나사 모양 기어)', k: 0.36, pos: [0.42, 0.62, 0.55], target: 'tipWorm', still: true },
    { stages: [1], text: '웜 바퀴', k: 0.4, pos: [-0.28, 1.12, 0.45], target: 'tipWheel', still: true },
    { stages: [1], text: '모터', k: 0.38, pos: [0.05, 0.66, 0.75], target: 'tipMotor' },
    { stages: [1], text: '돌림 축', k: 0.38, pos: [0.55, 1.2, 0.3], target: 'tipAxis1', still: true },
    { stages: [1], text: '웜 받침', k: 0.34, pos: [0.45, 0.78, 0.2], target: 'tipBearing' },
    { stages: [2], text: '판이 향하는 쪽', k: 0.6, pos: [0, 0, 0], target: null, dyn: () => arrowTagPos.n },
    { stages: [2], text: '햇빛이 오는 쪽', k: 0.6, pos: [0, 0, 0], target: null, dyn: () => (sun.visible ? arrowTagPos.s : null) }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let rt = 0; // 햇빛 점이 흐르는 시계(「자동으로 보기」 때 tm 을 옮겨도 점이 튀지 않게 따로 센다)
  let stage = 0;
  let manual = false;
  let target = 1; // 조작 목표(0 고정 · 1 따라감)
  let mix = 1; // 지금 섞음 m
  // 「해 자리」 조작: 손으로 해를 옮기는 동안은 낮 시각 dayC 가 dayTarget 으로 부드럽게 간다
  let sunMan = false;
  let dayC = 0;
  let dayTarget = 0;
  // 정지 단추를 누르면 update 가 오지 않는다. 마지막 update 뒤 250ms 가 지났거나 아직 받지 못했으면 정지로 보고 조작을 바로 목표 값으로 놓는다(113번 검증에서 정한 방식)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // notes 가 읽는 지금 값
  const cur = { phi: null as number | null, rho: 0, rhoF: 0 };

  const apply = (): void => {
    const phi: number | null = sunMan ? K.phiOfDay(dayC) : K.phiAt(tm);
    const rhoF = sunMan ? K.clamp(K.phiOfDay(dayC), -K.LIM, K.LIM) : K.rhoFollowAt(tm);
    const rho = mix * rhoF;
    cur.phi = phi;
    cur.rho = rho;
    cur.rhoF = rhoF;
    spin.rotation.x = rho;
    wormG.rotation.z = K.WORM_N * rho;

    // 단계에 따른 보이기
    housing.visible = stage !== 1;
    panelG[1]!.visible = stage !== 1;
    panelG[2]!.visible = stage !== 1;

    // 해(1단계는 웜을 가까이 보므로 해 공이 바퀴 뒤에 엉뚱하게 걸리지 않게 숨긴다)
    sun.visible = phi !== null && stage !== 1;
    if (phi !== null) {
      const p = K.sunPos(phi);
      sun.position.set(p[0], p[1], p[2]);
    }

    // 햇빛: 나란한 빛줄기(판 윗면 가운데 위 RAY_H 를 지나는 면에서 햇빛에 수직으로 w 떨어진 줄). 점은 다발 앞(front)에서 판 쪽으로 흐른다
    const showRays = phi !== null;
    rays.visible = showRays;
    beams.visible = showRays;
    if (showRays) {
      const cr = Math.cos(rho);
      const sr = Math.sin(rho);
      const sy = Math.cos(phi);
      const sz = Math.sin(phi);
      const front = 1.3; // 다발 앞 끝(해 공 반지름 1.55 바로 안쪽)
      QB.setFromUnitVectors(UP, VS.set(0, sy, sz));
      let n = 0;
      let nb = 0;
      for (const { p, w } of LINE_SETS[stage]!) {
        const x = K.panelCx(p);
        const by = AX + K.RAY_H * cr - sz * w; // 판 가운데 + w·p, p = (y −sin φ, z cos φ)
        const bz = K.RAY_H * sr + sy * w;
        K.rayCross(phi, rho, w, cross);
        // 비켜 간 줄은 판 면을 지나 RAY_TAIL 만큼 더 가되, 바닥(y .22) 아래로는 가지 않는다
        const dEnd = cross.hit ? cross.d : K.rayMissEnd(phi, rho, w); // 비켜 간 줄: 바닥·돌림 축·판 옆 모서리에서 끝(k142)
        // 선: 끝(판 윗면 또는 비켜 간 끝)에서 다발 앞까지
        P4.set(x, by + sy * dEnd, bz + sz * dEnd);
        S4.set(1, Math.max(0.01, front - dEnd), 1);
        M4.compose(P4, QB, S4);
        beams.setMatrixAt(nb++, M4);
        for (let k = 0; k < K.RAY_DOTS; k++) {
          const u = K.rayU(rt, k);
          const d = front - u;
          const y = by + sy * d;
          const z = bz + sz * d;
          let s = 1;
          if (d < dEnd) s = 0;
          else {
            if (u < K.RAY_GAP) s = u / K.RAY_GAP; // 다발 앞에서 자라며 나타난다
            if (!cross.hit && d < dEnd + 0.3) s = Math.min(s, (d - dEnd) / 0.3); // 비켜 간 줄은 끝에서 작아지며 사라진다
          }
          P4.set(x, y, z);
          S4.setScalar(Math.max(s, 1e-4));
          M4.compose(P4, Q4, S4);
          rays.setMatrixAt(n++, M4);
        }
      }
      rays.count = n;
      rays.instanceMatrix.needsUpdate = true;
      beams.count = nb;
      beams.instanceMatrix.needsUpdate = true;
    }

    // 화살표(2단계): 앞 판(x .77~1.42) 윗면 가운데 (1.095, 로컬 y .135, 0)에서
    const px = K.panelCx(3);
    const py = AX + 0.135 * Math.cos(rho);
    const pz = 0.135 * Math.sin(rho);
    const ny = Math.cos(rho);
    const nz = Math.sin(rho);
    nArrow.grp.visible = stage === 2;
    sArrow.grp.visible = stage === 2 && phi !== null;
    if (stage === 2) {
      aimArrow(nArrow, px, py, pz, ny, nz);
      setArrowLen(nArrow, ARROW_L);
      const an = arrowTagPos.n;
      an[0] = px;
      an[1] = py + ny * (ARROW_L + 0.08);
      an[2] = pz + nz * (ARROW_L + 0.08);
      if (phi !== null) {
        const sy2 = Math.cos(phi);
        const sz2 = Math.sin(phi);
        aimArrow(sArrow, px, py, pz, sy2, sz2);
        setArrowLen(sArrow, ARROW_L);
        const as = arrowTagPos.s;
        as[0] = px;
        as[1] = py + sy2 * (ARROW_L + 0.08);
        as[2] = pz + sz2 * (ARROW_L + 0.08);
        // 두 화살표 끝이 가까우면 이름표를 위·아래로 비킨다(이름표는 옆으로 길어 위아래로 비키는 편이 적게 움직인다)
        const gap = Math.hypot(an[1] - as[1], an[2] - as[2]);
        if (gap < 0.6) {
          const k = 0.2 * (1 - gap / 0.6);
          const up = an[1] >= as[1] ? 1 : -1;
          an[1] += up * k;
          as[1] -= up * k;
        }
      }
    }

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (vis && def.dyn !== undefined) {
        const p = def.dyn();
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
  // mode(빠른 선택 「고정」「따라감」): 판을 평평하게 두거나 해를 따라가게 한다.
  // sun(「해 자리」 막대, 6~18시): 해를 손으로 옮긴다. 처음 잡으면 지금 해(밤이면 지금 판이 향한 쪽)에서 시작해 부드럽게 간다
  const setControl = (id: string, v: number): void => {
    if (id === 'mode') {
      target = v >= 0.5 ? 1 : 0;
      manual = true;
      if (stopped()) mix = target; // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 값
    } else if (id === 'sun') {
      if (!Number.isFinite(v)) return;
      dayTarget = K.dayOfHour(v);
      if (!sunMan) {
        const ph = K.phiAt(tm);
        dayC = ph !== null ? K.dayOfPhi(ph) : K.dayOfPhi(K.rhoFollowAt(tm));
        sunMan = true;
      }
      manual = true;
      if (stopped()) dayC = dayTarget;
    } else return;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const dirText = (a: number, flat: string): string => {
    const d = a / DEG;
    if (Math.abs(d) < 1) return flat;
    return d > 0 ? `동쪽으로 ${K.f0(d)}°` : `서쪽으로 ${K.f0(-d)}°`;
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const { phi, rho } = cur;
    out.push({ label: '판 움직임', value: target === 1 ? '해를 따라감' : '평평하게 고정' });
    out.push({ label: '해의 자리', value: phi === null ? '밤(해 없음)' : dirText(phi, '꼭대기') });
    out.push({ label: '판 각도', value: dirText(rho, '평평') });
    out.push({ label: '판과 햇빛 사이 각', value: phi === null ? '해 없음' : `${K.f0(Math.abs(phi - rho) / DEG)}°` });
    out.push({ label: '판이 받는 빛', value: `${K.f0(100 * K.lightFrac(phi, rho))}%` });
    out.push({ label: '평평하게 고정했다면', value: `${K.f0(100 * K.flatFrac(phi))}%` });
    if (stage === 1) out.push({ label: '웜이 돈 바퀴(평평에서)', value: K.f1((K.WORM_N * (rho / DEG)) / 360) });
    const principle = [
      '긴 축 하나를 돌려 판 여러 장이 함께 해를 향해요. 판이 해를 곧게 볼수록 빛을 많이 받아요.',
      '웜이 한 바퀴 돌면 웜 바퀴는 이 하나(10°)만큼 돌아요. 그래서 작은 모터로 긴 축을 돌려요. 웜의 나사산은 거의 눕혀져 있어, 바람이 판을 밀어도 마찰에 막혀 바퀴가 웜을 돌리지 못해요.',
      '햇빛 줄의 간격은 같은데, 판이 비스듬하면 줄이 판 위에서 넓게 퍼지고 바깥 줄은 판을 비켜 가요. 그래서 받는 빛이 사이 각의 cos 만큼으로 줄어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (phi === null) out.push({ label: '메모', value: '밤에는 해가 없는 동안 판이 평평을 지나 아침 쪽(동쪽)으로 돌아가 다음 날 해를 기다려요.' });
    out.push({ label: '메모', value: '판 4장으로 줄이고 하루를 9초로 줄였어요. 실제 판은 몇 분마다 조금씩 움직여요(「시각」 막대로 해를 옮길 때도 바로 따라오게 그렸어요). 웜과 바퀴는 크게, 짙은 파랑은 전지 판이에요.' });
    out.push({ label: '메모', value: '노란 공이 해예요. 실제 해는 아주 멀고 크지만 판 옆에 가까이·작게 그렸고 동서 높이만 따라가요. 노란 점은 햇빛이고, 해가 멀어 햇빛 줄은 나란해요. 받는 빛은 각도만으로 계산했어요(구름·공기·그림자 빼고).' });
    out.push({ label: '메모', value: '밀대로 돌리거나 모터 하나로 여러 줄을 돌리는 것도 있어요. 아침·저녁에 옆 줄의 그림자를 피하는 동작은 뺐어요.' });
    if (stage === 1) out.push({ label: '메모', value: '웜과 웜 바퀴가 보이게 돌림 장치 껍데기와 가운데 판 두 장·받침대를 치웠어요. 해 공도 숨기고 햇빛 줄은 먼 판 한 장 것만 그렸어요.' });
    if (stage === 2) out.push({ label: '메모', value: '축 끝에서 본 모습이에요. 앞 판 한 장의 햇빛 줄만 그렸고, 한낮에는 해 공이 화면 위로 벗어나요(노란 화살표가 해 쪽). 파란 화살표는 판 윗면에 곧게 선 방향, 노란 화살표는 해가 있는 쪽이에요. 밤에는 해와 노란 화살표를 숨겨요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '해 따라가기', hint: '아침에는 동쪽, 낮에는 위, 저녁에는 서쪽을 향하도록 긴 축이 천천히 돌아요.', view: { pos: [3.6, 2.3, 2.15], target: [-0.42, 1.33, 0] } },
      { id: 'drive', label: '웜과 웜 바퀴', hint: '모터가 웜을 여러 바퀴 돌려야 웜 바퀴와 축이 조금 돌아요. 가운데 판 두 장을 숨겼어요.', view: { pos: [0.8, 0.95, 1.1], target: [0, 0.92, 0] } },
      { id: 'angle', label: '빛이 들어오는 각', hint: '파란 화살과 노란 화살이 겹칠수록 햇빛 줄이 판에 많이 닿아요. 「고정」을 눌러 비교해 보세요.', view: { pos: [3.5, 1.5, 0], target: [0, 1.3, 0] } }
    ],
    setStage,
    // 막대는 「해 자리」 하나, 판의 고정·따라감은 빠른 선택 단추(0·1 숫자 막대를 보이지 않게)
    controls: [{ id: 'sun', label: '시각 (아침 → 저녁)', min: K.H_AM, max: K.H_PM, step: 1, value: 12, unit: '시' }],
    presets: [
      { label: '고정', values: { mode: 0 } },
      { label: '따라감', values: { mode: 1 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      manual = false;
      target = 1;
      if (stopped()) mix = 1;
      if (sunMan) {
        // 손으로 옮긴 해의 자리에서 하루가 이어지게 시계를 옮긴다(해·판이 튀지 않는다. 판의 따라감은 1초에 걸쳐 돌아온다)
        tm = tm - K.mod(tm, K.T) + Math.min(dayC, K.DAY - 1e-6);
        sunMan = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      rt += dt * speed;
      if (speed > 0) {
        mix = K.stepMix(mix, target, dt * speed); // 재생 중 조작은 1초에 1씩 이어 간다
        if (sunMan) dayC = K.stepDay(dayC, dayTarget, dt * speed);
      }
      apply();
    },
    view: { pos: [3.6, 2.3, 2.15], target: [-0.42, 1.33, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
