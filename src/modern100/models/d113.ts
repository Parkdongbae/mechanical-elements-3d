// 113 하드디스크의 읽기 팔 — 팔 뒤의 납작한 코일이 두 극의 자석 사이에서 전류에 따라 힘을 받아 팔이 축 둘레로 돈다.
// 설계표 docs/modern100-sheets/113.md · 식은 kit/k113.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초, 2초마다 새 목표 트랙).
// 좌표는 모두 세계 좌표(평면 x·z). 팔 그룹은 받침 축 P 에 원점을 두고 rotation.y = −δ.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, glow, paint, plastic, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k113';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const [PX, PZ] = K.P;
const [CX, CZ] = K.C;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=세계 z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 32);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y), 두께 → −y(가운데 기준)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 모양 점들(x, z)로 만든 수평 입체 */
function prismPts(pts: K.V2[], y0: number, y1: number): THREE.BufferGeometry {
  return prism(shapeFrom(pts), y0, y1);
}

/** 반지름 rIn~rOut, 높이 y0~y1 의 고리(축 y, 원점) */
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

/** 원기둥(축 y) 중심 (cx, cz) */
function cylY(r: number, y0: number, y1: number, cx: number, cz: number, segs = 48): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1), segs);
  g.translate(cx, 0, cz);
  return g;
}

/** 부채꼴 고리 조각(P 가운데, 세계 각 a0 → a1, 반지름 r0~r1, 높이 y0~y1) */
function sectorGeo(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = prism(annularSector(r0, r1, a0, a1), y0, y1);
  g.translate(PX, 0, PZ);
  return g;
}

/** 폭이 줄고 기울어진 판(누름 판): x0 → x1, 두 끝의 아래·위 높이와 반폭 */
function taperGeo(x0: number, x1: number, lo0: number, hi0: number, hw0: number, lo1: number, hi1: number, hw1: number): THREE.BufferGeometry {
  const p = [v3(x0, lo0, -hw0), v3(x0, lo0, hw0), v3(x0, hi0, hw0), v3(x0, hi0, -hw0)];
  const q = [v3(x1, lo1, -hw1), v3(x1, lo1, hw1), v3(x1, hi1, hw1), v3(x1, hi1, -hw1)];
  const cen = new THREE.Vector3();
  for (const a of [...p, ...q]) cen.add(a);
  cen.multiplyScalar(1 / 8);
  const pos: number[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void => {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const mid = a.clone().add(b).add(c).add(d).multiplyScalar(0.25).sub(cen);
    const tris = n.dot(mid) >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const t of tris) pos.push(t.x, t.y, t.z);
  };
  quad(p[0]!, p[1]!, p[2]!, p[3]!);
  quad(q[0]!, q[1]!, q[2]!, q[3]!);
  quad(p[0]!, p[1]!, q[1]!, q[0]!);
  quad(p[3]!, p[2]!, q[2]!, q[3]!);
  quad(p[1]!, p[2]!, q[2]!, q[1]!);
  quad(p[0]!, p[3]!, q[3]!, q[0]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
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
  setArrowLen(a, 0.2);
  return a;
}

function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식) */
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

const YEL = 0xf2b619;
const GRN = 0x2fae5a;

export default function buildD113(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matTray = aluminum({ color: 0xb8c2ca });
  const matSpindle = paint(0x7d8a96);
  const matPlatter = paint(0xd8dde3, { metalness: 0.55, roughness: 0.3 });
  const matClamp = paint(0x9aa6b0);
  const matMark = paint(0x7d8a96);
  const matPost = steel();
  const matArm = paint(0x5f7d95);
  const matHead = paint(0x27313a);
  const matCoil = paint(0xd9822b, { metalness: 0.4, roughness: 0.35 });
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matMagSide = paint(0x9aa3ab);
  const matN = plastic(0xd8503f, { roughness: 0.75 });
  const matS = plastic(0x3f7fd0, { roughness: 0.75 });
  const matYoke = paint(0x56606a);

  // ───────────── 고정 부품 ─────────────
  const fixedG = g; // 부품을 g 에 바로 둔다(큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게)

  // 바닥 틀: 판 + 둘레 벽(두께 .05, 위 .40)
  {
    const outer = roundedRect(-1.85, -1.3, 1.65, 1.4, 0.08);
    const wallShape = roundedRect(-1.85, -1.3, 1.65, 1.4, 0.08);
    wallShape.holes.push(roundedRect(-1.8, -1.25, 1.6, 1.35, 0.03));
    fixedG.add(named(mesh(merge([prism(outer, 0.18, 0.26), prism(wallShape, 0.26, 0.4)]), matTray), 'baseTray'));
  }
  fixedG.add(named(mesh(cylY(0.25, 0.26, 0.55, CX, CZ), matSpindle), 'spindle'));
  fixedG.add(named(mesh(cylY(0.09, 0.26, 0.7, PX, PZ, 32), matPost), 'pivotPost'));

  // 자석과 철판(P 가운데 부채꼴, 세계 각). 경계 BETA 에서 각이 작은 쪽이 N(빨강), 큰 쪽이 S(파랑)
  const B = K.BETA;
  const H = K.MAG_HALF;
  fixedG.add(named(mesh(sectorGeo(0.22, 0.8, B - H, B + H, 0.26, 0.45), matYoke), 'yokeLow'));
  fixedG.add(named(mesh(merge([sectorGeo(0.26, 0.76, B - H, B, 0.45, 0.526), sectorGeo(0.26, 0.76, B, B + H, 0.45, 0.526)]), matMagSide), 'magnetLowSide'));
  fixedG.add(named(mesh(sectorGeo(0.26, 0.76, B - H, B, 0.526, 0.53), matN), 'magnetN'));
  fixedG.add(named(mesh(sectorGeo(0.26, 0.76, B, B + H, 0.526, 0.53), matS), 'magnetS'));

  // 위 자석·철판·기둥(0단계만)
  const upperList: THREE.Object3D[] = [];
  const upperG = {
    add(o: THREE.Object3D): void {
      g.add(o);
      upperList.push(o);
    }
  };
  upperG.add(named(mesh(merge([sectorGeo(0.26, 0.76, B - H, B, 0.704, 0.78), sectorGeo(0.26, 0.76, B, B + H, 0.704, 0.78)]), matMagSide), 'magnetHighSide'));
  upperG.add(named(mesh(sectorGeo(0.26, 0.76, B - H, B, 0.7, 0.704), matS), 'magnetHighN')); // N 쪽 위의 아랫면은 S(파랑)
  upperG.add(named(mesh(sectorGeo(0.26, 0.76, B, B + H, 0.7, 0.704), matN), 'magnetHighS')); // S 쪽 위의 아랫면은 N(빨강)
  const YH = K.POST_ANG + 6 * DEG; // 기둥 윗면까지 덮도록 위 철판은 ±64°
  upperG.add(named(mesh(sectorGeo(0.22, 0.8, B - YH, B + YH, 0.78, 0.84), matYoke), 'yokeHigh'));
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const a = B + s * K.POST_ANG;
      posts.push(cylY(0.05, 0.26, 0.78, PX + K.POST_R * Math.cos(a), PZ + K.POST_R * Math.sin(a), 24));
    }
    upperG.add(named(mesh(merge(posts), matYoke), 'magnetPosts'));
  }

  // ───────────── 원판(계속 돈다) ─────────────
  const platterG = named(new THREE.Group(), 'platterG');
  platterG.position.set(CX, 0, CZ);
  g.add(platterG);
  platterG.add(named(mesh(ringY(0.25, 1.15, 0.5, 0.53, 96), matPlatter), 'platter'));
  {
    const clamp = cylY(0.32, 0.53, 0.57, 0, 0, 48);
    const screws: THREE.BufferGeometry[] = [clamp];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      screws.push(cylY(0.025, 0.57, 0.585, 0.22 * Math.cos(a), 0.22 * Math.sin(a), 12));
    }
    platterG.add(named(mesh(merge(screws), matClamp), 'clamp'));
  }
  // 기록 표시: r .55·.80·1.00 에 짧은 띠 각 24개(길이가 고르지 않아 돌면 보인다)
  {
    const bands: THREE.BufferGeometry[] = [];
    [0.55, 0.8, 1.0].forEach((r, ri) => {
      for (let k = 0; k < 24; k++) {
        const long = (k * 7 + ri * 5) % 11 < 4;
        const half = long ? 0.03 : 0.015;
        const b = boxGeo(r - 0.006, r + 0.006, 0.531, 0.533, -half, half);
        b.rotateY(-(k * 15 + ri * 4) * DEG);
        bands.push(b);
      }
    });
    const marks = named(mesh(merge(bands), matMark), 'dataMarks');
    marks.castShadow = false;
    marks.userData.noAO = true;
    setMM(marks, { kind: 'flow' });
    platterG.add(marks);
  }

  // ───────────── 찾는 트랙 고리(고정, 반지름이 목표를 따라 바뀐다) ─────────────
  const RING_N = 120;
  const ringPos = new Float32Array(RING_N * 2 * 3);
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  {
    const idx: number[] = [];
    for (let k = 0; k < RING_N; k++) {
      const a = k * 2;
      const b = ((k + 1) % RING_N) * 2;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
    ringGeo.setIndex(idx);
    const nrm = new Float32Array(RING_N * 2 * 3);
    for (let v = 0; v < RING_N * 2; v++) nrm[v * 3 + 1] = 1;
    ringGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  }
  const matRing = glow(YEL, 1.0);
  matRing.side = THREE.DoubleSide;
  const trackRing = named(mesh(ringGeo, matRing), 'trackRing');
  trackRing.position.set(CX, 0.5345, CZ);
  trackRing.castShadow = false;
  trackRing.receiveShadow = false;
  trackRing.frustumCulled = false;
  trackRing.userData.noAO = true;
  setMM(trackRing, { kind: 'flow' });
  g.add(trackRing);
  let ringR = -1;
  const setRing = (r: number): void => {
    if (Math.abs(r - ringR) < 1e-6) return;
    ringR = r;
    for (let k = 0; k < RING_N; k++) {
      const a = (k / RING_N) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ringPos[k * 6] = (r - 0.006) * c;
      ringPos[k * 6 + 2] = (r - 0.006) * s;
      ringPos[k * 6 + 3] = (r + 0.006) * c;
      ringPos[k * 6 + 5] = (r + 0.006) * s;
    }
    (ringGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  };

  // ───────────── 읽기 팔(받침 축 둘레로 돈다) ─────────────
  const armG = named(new THREE.Group(), 'armG');
  armG.position.set(PX, 0, PZ);
  g.add(armG);
  {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(ringY(0.09, 0.16, 0.58, 0.66, 40)); // 통
    parts.push(prismPts([[0.12, -0.08], [1.0, -0.04], [1.0, 0.04], [0.12, 0.08]], 0.6, 0.63)); // 팔판(통 안으로 들어가 한 몸)
    parts.push(taperGeo(0.95, 1.17, 0.6, 0.62, 0.04, 0.545, 0.565, 0.015)); // 누름 판(비스듬히)
    for (const phi of [K.LEG_A, K.LEG_B]) {
      // 코일 받침대(다리 방향 r .14~.265, 폭 .05, y .60~.63)
      const b = boxGeo(0.14, 0.265, 0.6, 0.63, -0.025, 0.025);
      b.rotateY(-phi);
      parts.push(b);
    }
    armG.add(named(mesh(merge(parts), matArm), 'arm'));
  }
  armG.add(named(mesh(boxGeo(1.15, 1.23, 0.535, 0.555, -0.03, 0.03), matHead), 'head'));
  // 코일(납작한 부채꼴 고리)
  {
    const shape = shapeFrom(K.coilOuter());
    shape.holes.push(shapeFrom(K.coilHole()));
    armG.add(named(mesh(prism(shape, 0.585, 0.645), matCoil), 'coil'));
  }
  // 코일 전류(노란 점 24개)
  const NDOT = 24;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xffd23e, 1.0), NDOT);
  dots.name = 'coilCurrent';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  armG.add(dots);
  const M4 = new THREE.Matrix4();

  // 화살표(2단계): 자기장(초록) · 코일이 받는 힘(빨강). 팔의 자식이라 코일을 따라간다
  const fieldG = named(new THREE.Group(), 'fieldArrows');
  armG.add(fieldG);
  const fA = makeArrow('fieldArrowN', 0x16805c);
  const fB = makeArrow('fieldArrowS', 0x16805c);
  {
    const pa = [K.POST_R * Math.cos(K.LEG_A), K.POST_R * Math.sin(K.LEG_A)];
    const pb = [K.POST_R * Math.cos(K.LEG_B), K.POST_R * Math.sin(K.LEG_B)];
    fA.grp.position.set(pa[0]!, 0.47, pa[1]!);
    fA.grp.rotation.z = Math.PI / 2; // 위로
    setArrowLen(fA, 0.16);
    fB.grp.position.set(pb[0]!, 0.63, pb[1]!);
    fB.grp.rotation.z = -Math.PI / 2; // 아래로
    setArrowLen(fB, 0.16);
    fieldG.add(fA.grp, fB.grp);
  }
  const forceA = makeArrow('forceLegA', 0xe03a2e);
  const forceB = makeArrow('forceLegB', 0xe03a2e);
  armG.add(forceA.grp, forceB.grp);
  const FL = 0.28;

  // ───────────── 지시선 자리(보이지 않는 작은 삼각형) ─────────────
  tipMesh('platterTip', fixedG, CX - 0.636, 0.532, CZ + 0.636); // 원판 윗면(돌지 않는 부모에 둔다)
  tipMesh('armTip', armG, 0.6, 0.63, 0);
  tipMesh('headTip', armG, 1.19, 0.555, 0);
  tipMesh('yokeHighTip', g,PX + 0.6 * Math.cos(-7 * DEG), 0.84, PZ + 0.6 * Math.sin(-7 * DEG));
  const ringTip = tipMesh('ringTip', fixedG, CX, 0.5345, CZ); // 고리 위의 한 점(apply 에서 반지름에 맞춘다)
  tipMesh('coilTip', armG, -0.72, 0.645, 0);
  tipMesh('postTip', fixedG, PX, 0.7, PZ);
  tipMesh('legTip', armG, 0.6 * Math.cos(K.LEG_B), 0.645, 0.6 * Math.sin(K.LEG_B));
  tipMesh('currentTip', armG, -K.COIL_R_IN, 0.668, 0); // 코일 안쪽 호 가운데 위(노란 점이 지나가는 길)
  tipMesh('fieldTip', armG, K.POST_R * Math.cos(K.LEG_A), 0.668, K.POST_R * Math.sin(K.LEG_A)); // 다리 154° 의 자기장 화살표 위
  const polePt = (a: number): K.V2 => [PX + 0.64 * Math.cos(a), PZ + 0.64 * Math.sin(a)];
  const pN = polePt(B - 30 * DEG);
  const pS = polePt(B + 30 * DEG);
  tipMesh('poleNTip', fixedG, pN[0], 0.531, pN[1]);
  tipMesh('poleSTip', fixedG, pS[0], 0.531, pS[1]);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    onArm?: boolean;
    dyn?: 'head' | 'force' | 'field';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '원판', k: 0.64, pos: [-1.55, 0.75, 1.35], target: 'platterTip' },
    { stage: 0, text: '읽기 팔', k: 0.62, pos: [0.05, 0.95, 1.45], target: 'armTip' },
    { stage: 0, text: '읽기 머리', k: 0.58, pos: [0, 0, 0], target: 'headTip', dyn: 'head' },
    { stage: 0, text: '위 자석', k: 0.62, pos: [1.55, 1.05, 0.1], target: 'yokeHighTip' },
    { stage: 0, text: '찾는 트랙', k: 0.56, pos: [-1.65, 0.7, -0.95], target: 'ringTip' },
    { stage: 1, text: '납작한 코일', k: 0.6, pos: [1.35, 0.95, -0.15], target: 'coilTip' },
    { stage: 1, text: 'N극', k: 0.56, pos: [pN[0], 0.531 + 0.4, pN[1]], target: 'poleNTip' },
    { stage: 1, text: 'S극', k: 0.56, pos: [pS[0] - 0.2, 0.531 + 0.35, pS[1] + 0.35], target: 'poleSTip' },
    { stage: 1, text: '받침 축', k: 0.56, pos: [0.3, 0.95, -0.35], target: 'postTip' },
    { stage: 1, text: '코일의 전류', k: 0.54, pos: [0.55, 0.9, 1.15], target: 'currentTip' },
    { stage: 2, text: '자기장', k: 0.46, pos: [0, 0, 0], target: 'fieldTip', dyn: 'field', onArm: true },
    { stage: 2, text: '코일이 받는 힘', k: 0.46, pos: [0, 0, 0], target: null, dyn: 'force', onArm: true },
    { stage: 2, text: '코일의 다리', k: 0.46, pos: [1.62, 0.92, 0.95], target: 'legTip' },
    { stage: 2, text: 'N극', k: 0.44, pos: [pN[0] + 0.4, 0.531 + 0.18, pN[1] - 0.1], target: 'poleNTip' },
    { stage: 2, text: 'S극', k: 0.44, pos: [pS[0] - 0.2, 0.531 + 0.22, pS[1] + 0.35], target: 'poleSTip' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.onArm === true ? armG : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로(빠르기는 그대로) 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let lastId = 0;
  let pendingPluck = false;
  // 조작 상태
  let manual = false;
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  const man = { da: K.deltaOfTr(50), db: K.deltaOfTr(50), t0: 0, ts: 0, tgt: 50, ph0: 0, active: false, returning: false };
  const RETURN_T = 0.6; // 자동으로 돌아갈 때: 이 시간 뒤의 자동 자세로 같은 식으로 찾아 가서 튀지 않게 이어 붙인다

  interface Cur {
    delta: number;
    i: number;
    seeking: boolean;
    accel: boolean;
    tgt: number;
    phase: number;
  }
  const cur: Cur = { delta: K.deltaOfTr(50), i: 0, seeking: false, accel: false, tgt: 50, phase: 0 };
  const autoState = (): Cur => {
    const a = K.autoAt(tm);
    return { delta: a.delta, i: a.i, seeking: a.seeking, accel: a.accel, tgt: a.tgt, phase: a.dots };
  };
  const manState = (): Cur => {
    if (!man.active) return { delta: man.db, i: 0, seeking: false, accel: false, tgt: man.tgt, phase: man.ph0 };
    const s = K.seekAt(man.da, man.db, mt - man.t0, man.ts);
    return { delta: s.delta, i: s.i, seeking: s.seeking, accel: s.accel, tgt: man.tgt, phase: man.ph0 + s.dots };
  };
  const state = (): Cur => {
    if (manual && man.returning && mt - man.t0 >= man.ts) {
      manual = false; // 자동 자세에 닿았다 — 여기서부터 닫힌 식
      man.returning = false;
      man.active = false;
    }
    return manual ? manState() : autoState();
  };

  const apply = (): void => {
    const s = state();
    cur.delta = s.delta;
    cur.i = s.i;
    cur.seeking = s.seeking;
    cur.accel = s.accel;
    cur.tgt = s.tgt;
    cur.phase = s.phase;

    armG.rotation.y = -s.delta;
    platterG.rotation.y = Math.PI * tm;
    const rT = K.rOfTr(s.tgt);
    setRing(rT);
    matRing.color.set(s.seeking ? YEL : GRN);
    matRing.emissive.set(s.seeking ? YEL : GRN);
    ringTip.position.set(CX + rT * Math.cos(-120 * DEG), 0.5345, CZ + rT * Math.sin(-120 * DEG));
    matCoil.emissiveIntensity = 0.7 * Math.abs(s.i);

    // 전류 점
    dots.visible = stage >= 1;
    if (dots.visible) {
      for (let k = 0; k < NDOT; k++) {
        const f = (((s.phase + k / NDOT) % 1) + 1) % 1;
        const p = K.loopPoint(f * K.LOOP_LEN);
        M4.makeTranslation(p[0], 0.648, p[1]);
        dots.setMatrixAt(k, M4);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 화살표(2단계)
    fieldG.visible = stage === 2;
    const showForce = stage === 2 && s.i !== 0;
    forceA.grp.visible = showForce;
    forceB.grp.visible = showForce;
    let forceTip: K.V2 = [0, 0];
    if (showForce) {
      const sg = s.i > 0 ? 1 : -1;
      [[forceA, K.LEG_A], [forceB, K.LEG_B]].forEach(([arr, phi]) => {
        const a = arr as Arrow;
        const ph = phi as number;
        const tx = -Math.sin(ph) * sg;
        const tz = Math.cos(ph) * sg;
        a.grp.position.set(K.POST_R * Math.cos(ph), 0.7, K.POST_R * Math.sin(ph));
        a.grp.rotation.y = Math.atan2(-tz, tx);
        setArrowLen(a, FL);
        // 이름표는 바깥쪽으로 뻗는 화살표 끝 옆: 안쪽 트랙 쪽(+)이면 다리 154°, 바깥쪽(−)이면 다리 206° 의 것
        if ((sg > 0 && ph === K.LEG_A) || (sg < 0 && ph === K.LEG_B)) forceTip = [K.POST_R * Math.cos(ph) + tx * (FL + 0.06), K.POST_R * Math.sin(ph) + tz * (FL + 0.06)];
      });
    }

    for (const o of upperList) o.visible = stage === 0;

    // 이름표
    const head = K.headAt(s.delta);
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.dyn === 'head') w.position.set(head[0] - 0.35, 0.555 + 0.3, head[1] + 0.35);
      else if (def.dyn === 'force') {
        w.position.set(forceTip[0], 0.7 + 0.3, forceTip[1]);
        vis = vis && showForce;
      } else if (def.dyn === 'field') {
        // 다리 154° 의 화살표 뒤쪽(화면 위쪽)에 두어 「코일이 받는 힘」 이름표와 떨어지게 한다(지시선으로 화살표를 가리킨다)
        w.position.set(K.POST_R * Math.cos(K.LEG_A) + 0.32, 0.95, K.POST_R * Math.sin(K.LEG_A) + 0.32);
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
  const setControl = (id: string, v: number): void => {
    if (id !== 'track') return;
    const tr = K.clamp(v, 0, 100);
    const now = manual ? manState() : autoState();
    const db = K.deltaOfTr(tr);
    manual = true;
    man.returning = false;
    man.tgt = tr;
    if (stopped()) {
      // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
      pendingPluck = false;
      man.active = false;
      man.db = db;
      man.ph0 = now.phase;
    } else {
      const dTr = K.trOfR(K.rOfDelta(now.delta)) - tr;
      if (Math.abs(dTr) < 0.01) {
        man.active = false;
        man.db = now.delta;
        man.ph0 = now.phase;
      } else {
        man.da = now.delta;
        man.db = db;
        man.ts = K.seekTime(dTr);
        man.t0 = mt;
        man.ph0 = now.phase;
        man.active = true;
        pendingPluck = true;
      }
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const r = K.rOfDelta(cur.delta);
    const tr = K.clamp(K.trOfR(r), 0, 100);
    out.push({ label: '머리의 자리', value: `${Math.round(tr)}% (원판 반지름 ${r.toFixed(2)})` });
    let cv = '0(제자리)';
    if (cur.i !== 0) {
      // 부호만 쓰면 「+ = 출발, − = 멈춤」으로 오해하기 쉬워, 팔을 어느 쪽으로 미는 전류인지 함께 적는다
      cv = cur.i > 0 ? '팔을 안쪽으로 미는 방향(+)' : '팔을 바깥쪽으로 미는 방향(−)';
      cv = cur.accel ? `출발: ${cv}` : `멈춤(브레이크): ${cv}`;
    }
    out.push({ label: '코일 전류', value: cv });
    out.push({ label: '팔이 돈 각(안쪽 트랙에서)', value: `${(-171.307 - cur.delta / DEG).toFixed(1)}°` });
    out.push({ label: '원판', value: '1초에 반 바퀴(실제는 1분에 약 5400~7200바퀴)' });
    const principle = [
      '팔이 축 둘레로 돌아 머리가 둥근 트랙들을 오가요. 원판이 돌기 때문에 머리는 한 자리에서 트랙 한 바퀴를 모두 읽을 수 있어요.',
      '코일의 두 다리 밑은 극이 서로 달라요. 전류도 두 다리에서 반대로 흘러, 두 다리가 같은 쪽으로 밀려요.',
      '전류를 거꾸로 하면 힘도 거꾸로예요. 빨리 출발했다가 반대 힘으로 브레이크를 걸어 목표 트랙에 멈춰요. 전류의 +는 팔을 안쪽 트랙 쪽으로 미는 방향이에요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '덮개를 벗기고 원판 한 장, 머리 하나만 그렸어요. 원판과 찾기를 아주 느리게, 머리가 뜬 틈을 크게 그렸어요.' });
    out.push({ label: '메모', value: '실제 팔은 머리가 읽은 위치 신호로 전류를 계속 고치며 멈춰요. 이 모형은 일정한 힘으로 가속하고 멈추게 단순하게 했어요.' });
    out.push({ label: '메모', value: '원판이 도는 방향과 팔의 모양은 제품마다 달라요.' });
    if (stage >= 1) out.push({ label: '메모', value: '코일이 보이게 위 자석·철판과 기둥을 잠시 치웠어요. 코일은 위아래 자석 사이에 있어요(트랙 찾기 단계에서 보여요).' });
    return out;
  };

  const snd = (dt: number, speed: number): void => {
    const a = K.autoAt(tm);
    if (a.id !== lastId) {
      if (!manual && speed > 0 && dt * speed < 0.5) mdPluck(330, 0.25);
      lastId = a.id;
    }
    if (pendingPluck && speed > 0) {
      pendingPluck = false;
      mdPluck(330, 0.25);
    }
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '트랙 찾기', hint: '원판은 계속 돌고, 팔은 축 둘레로 돌아 머리를 노란 트랙으로 옮겨요.', view: { pos: [0.35, 3.45, 3.35], target: [-0.15, 0.45, 0.25] } },
      { id: 'coil', label: '코일과 자석', hint: '코일의 노란 점이 전류예요. 출발할 때와 멈출 때 전류 방향이 바뀌는지 보세요.', view: { pos: [0.55, 3.25, 3.05], target: [0, 0.48, 0.35] } },
      { id: 'force', label: '코일이 받는 힘', hint: '두 다리 밑의 자석 극이 달라요. 전류도 반대라서 두 다리가 같은 쪽으로 밀려요.', view: { pos: [1.75, 1.85, 2.0], target: [1.15, 0.55, 0.5] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'track', label: '트랙 자리(안쪽 0 · 바깥 100)', min: 0, max: 100, step: 5, value: 50, unit: '%' }],
    presets: [
      { label: '안쪽', values: { track: 0 } },
      { label: '가운데', values: { track: 50 } },
      { label: '바깥', values: { track: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || man.returning) return;
      pendingPluck = false;
      if (stopped()) {
        manual = false;
        man.active = false;
      } else {
        const now = manState();
        man.returning = true;
        man.da = now.delta;
        man.db = K.autoAt(tm + RETURN_T).delta;
        man.ts = RETURN_T;
        man.t0 = mt;
        man.ph0 = now.phase;
        man.active = true;
      }
      apply();
    },
    isManual: () => manual && !man.returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      apply();
      snd(dt, speed);
    },
    view: { pos: [0.35, 3.45, 3.35], target: [-0.15, 0.45, 0.25] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
