// 036 충격 흡수 장치 — 같은 턱을 넘는 두 차체(기름 없음 / 기름 있음)를 나란히 비교하고, 통 속 기름·막대·가스의 부피 변화를 본다.
// 설계표 docs/modern100-sheets/036.md · 식은 kit/k036.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초, 조작 없음).
// e = 차체 − 바퀴 받침의 높이 차(+ 는 용수철이 늘어남). 1단계의 눌림 S = −2.5e(+ 는 눌림).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag, tagWidth } from '../../mm507/kit';
import { darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k036';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const C_NO = 0xf08c1e; // 기름 없음 — 주황
const C_OIL = 0x2f7fd8; // 기름 있음 — 파랑
const CUT = 0xf2c79b;
const GREEN = 0x2fae5a;
const RED = 0xe03a2e;
const HEAT = 0xff6a3d;
const FRAME = 0x4f6678;

type Prof = readonly (readonly [number, number])[];

/** (r, y) 단면을 y 축 둘레로 돌린 회전체. 단면은 스스로 닫고(안 닫으면 안쪽 벽이 빈다) 반시계로 바로잡는다. half 면 z ≤ 0 인 뒤쪽 절반 */
function lathY(profile: Prof, segs = 40, half = false): THREE.BufferGeometry {
  const pts: V2[] = profile.map(([r, y]) => [r, y] as V2);
  const f = pts[0]!;
  const l = pts[pts.length - 1]!;
  if (f[0] !== l[0] || f[1] !== l[1]) pts.push([f[0], f[1]]);
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) area += pts[i]![0] * pts[i + 1]![1] - pts[i + 1]![0] * pts[i]![1];
  if (area < 0) pts.reverse();
  return half ? lathe(pts, Math.max(8, segs / 2), Math.PI / 2, Math.PI) : lathe(pts, segs);
}

/** z 축 둘레 고리(반지름 r0~r1, z0~z1) */
function ringZ(r0: number, r1: number, z0: number, z1: number, segs = 40): THREE.BufferGeometry {
  const g = lathY([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** y 축 둘레 고리를 (x, z) 에 둔다 */
function ringY(r0: number, r1: number, y0: number, y1: number, x: number, z: number): THREE.BufferGeometry {
  const g = lathY([[r0, y0], [r1, y0], [r1, y1], [r0, y1]], 24);
  g.translate(x, 0, z);
  return g;
}

/** 높이 1(y 0~1)인 뒤쪽 반쪽 속이 찬(r0 = 0) 또는 고리꼴(r0 > 0) 기둥. 잘린 면(z = 0, 법선 +z)을 함께 만든다 */
function halfSolid(r0: number, r1: number): THREE.BufferGeometry {
  const plane = (x0: number, x1: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(x1 - x0, 1);
    g.translate((x0 + x1) / 2, 0.5, 0);
    return g;
  };
  const parts: THREE.BufferGeometry[] = [lathY([[r0, 0], [r1, 0], [r1, 1], [r0, 1]], 48, true)];
  if (r0 <= 0) parts.push(plane(-r1, r1));
  else parts.push(plane(-r1, -r0), plane(r0, r1));
  return merge(parts);
}

/** 구멍 난 피스톤: (x, 뒤로 s) 평면의 반원에 (±0.245, 0) 의 반원 홈을 파고 두께 0.14 로 뽑아 눕힌다(뒤쪽 z ≤ 0 절반) */
function pistonGeo(): THREE.BufferGeometry {
  const R = 0.358;
  const rn = 0.045;
  const cx = 0.245;
  const s = new THREE.Shape();
  s.moveTo(-R, 0);
  s.lineTo(-cx - rn, 0);
  s.absarc(-cx, 0, rn, Math.PI, 0, true);
  s.lineTo(cx - rn, 0);
  s.absarc(cx, 0, rn, Math.PI, 0, true);
  s.lineTo(R, 0);
  s.absarc(0, 0, R, 0, Math.PI, false);
  s.closePath();
  const g = extrude(s, 0.14, 0, 24);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 피스톤 홈의 어두운 벽(홈 반지름보다 0.001 작은 뒤쪽 반쪽 원통 둘) */
function holeWallGeo(): THREE.BufferGeometry {
  const mk = (x: number): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(0.044, 0.044, 0.14, 20, 1, true, Math.PI / 2, Math.PI);
    g.translate(x, 0, 0);
    return g;
  };
  return merge([mk(-0.245), mk(0.245)]);
}

/** +x 방향 화살표. 길이를 바꿔 쓴다(minLen 보다 짧으면 숨긴다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, kind: 'arrow' | 'flow', minLen: number): { grp: THREE.Group; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.05, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.045, 0, 0);
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(hg, m), `${name}Head`);
  grp.add(shaft, head);
  const set = (len: number): void => {
    grp.visible = len >= minLen;
    if (!grp.visible) return;
    shaft.scale.x = Math.max(0.001, len - 0.09);
    head.position.x = len - 0.09;
  };
  set(0);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind });
  return { grp, set };
}

/** 이름표 지시선이 닿는 자리: 부품의 면 위에 놓는 보이지 않는 아주 작은 삼각형(부품의 자식) */
function anchorOn(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const ag = new THREE.BufferGeometry();
  ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const a = named(new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ visible: false })), name);
  a.position.set(x, y, z);
  a.castShadow = false;
  a.receiveShadow = false;
  a.frustumCulled = false;
  parent.add(a);
  return a;
}

// ───────────── 길(두 장치가 한 버퍼를 나눠 쓴다) ─────────────
const ROAD_NC = 160;
const ROAD_XR = 0.94;
const ROAD_Y0 = 0.18;
const ROAD_YT = 0.42;
const ROAD_ZF = 0.3;
const ROAD_ZB = -0.26;

interface Road {
  geo: THREE.BufferGeometry;
  update: (xs: number) => void;
}

function buildRoad(): Road {
  const n1 = ROAD_NC + 1;
  const topB = 0;
  const frB = 2 * n1;
  const bkB = 4 * n1;
  const botB = 6 * n1;
  const enL = botB + 4;
  const enR = enL + 4;
  const total = enR + 4;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const idx: number[] = [];
  const xs: number[] = [];
  for (let i = 0; i < n1; i++) xs.push(-ROAD_XR + (2 * ROAD_XR * i) / ROAD_NC);
  const set = (k: number, x: number, y: number, z: number): void => {
    pos[3 * k] = x;
    pos[3 * k + 1] = y;
    pos[3 * k + 2] = z;
  };
  const setN = (k: number, x: number, y: number, z: number): void => {
    nor[3 * k] = x;
    nor[3 * k + 1] = y;
    nor[3 * k + 2] = z;
  };
  for (let i = 0; i < n1; i++) {
    const x = xs[i]!;
    set(topB + 2 * i, x, ROAD_YT, ROAD_ZF);
    set(topB + 2 * i + 1, x, ROAD_YT, ROAD_ZB);
    setN(topB + 2 * i, 0, 1, 0);
    setN(topB + 2 * i + 1, 0, 1, 0);
    set(frB + 2 * i, x, ROAD_YT, ROAD_ZF);
    set(frB + 2 * i + 1, x, ROAD_Y0, ROAD_ZF);
    setN(frB + 2 * i, 0, 0, 1);
    setN(frB + 2 * i + 1, 0, 0, 1);
    set(bkB + 2 * i, x, ROAD_YT, ROAD_ZB);
    set(bkB + 2 * i + 1, x, ROAD_Y0, ROAD_ZB);
    setN(bkB + 2 * i, 0, 0, -1);
    setN(bkB + 2 * i + 1, 0, 0, -1);
  }
  for (let i = 0; i < ROAD_NC; i++) {
    const tF = topB + 2 * i;
    const tF2 = topB + 2 * i + 2;
    idx.push(tF, tF2, tF2 + 1, tF, tF2 + 1, tF + 1); // 윗면(+y)
    const f0 = frB + 2 * i;
    idx.push(f0, f0 + 1, f0 + 3, f0, f0 + 3, f0 + 2); // 앞면(+z)
    const b0 = bkB + 2 * i;
    idx.push(b0, b0 + 3, b0 + 1, b0, b0 + 2, b0 + 3); // 뒷면(−z)
  }
  // 아랫면(−y)
  set(botB, -ROAD_XR, ROAD_Y0, ROAD_ZF);
  set(botB + 1, ROAD_XR, ROAD_Y0, ROAD_ZF);
  set(botB + 2, ROAD_XR, ROAD_Y0, ROAD_ZB);
  set(botB + 3, -ROAD_XR, ROAD_Y0, ROAD_ZB);
  for (let k = 0; k < 4; k++) setN(botB + k, 0, -1, 0);
  idx.push(botB, botB + 2, botB + 1, botB, botB + 3, botB + 2);
  // 두 끝(왼쪽 −x, 오른쪽 +x). 윗점의 높이는 길에 맞춰 고친다
  for (const [b, x, sg] of [[enL, -ROAD_XR, -1], [enR, ROAD_XR, 1]] as const) {
    set(b, x, ROAD_YT, ROAD_ZF);
    set(b + 1, x, ROAD_Y0, ROAD_ZF);
    set(b + 2, x, ROAD_Y0, ROAD_ZB);
    set(b + 3, x, ROAD_YT, ROAD_ZB);
    for (let k = 0; k < 4; k++) setN(b + k, sg, 0, 0);
    if (sg > 0) idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    else idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  const na = new THREE.BufferAttribute(nor, 3);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', na);
  geo.setIndex(idx);
  const hs = new Float64Array(n1);
  const update = (xsTime: number): void => {
    const shift = K.V * xsTime;
    for (let i = 0; i < n1; i++) hs[i] = ROAD_YT + K.roadH(xs[i]! + shift);
    for (let i = 0; i < n1; i++) {
      const y = hs[i]!;
      pos[3 * (topB + 2 * i) + 1] = y;
      pos[3 * (topB + 2 * i + 1) + 1] = y;
      pos[3 * (frB + 2 * i) + 1] = y;
      pos[3 * (bkB + 2 * i) + 1] = y;
      const a = hs[Math.max(0, i - 1)]!;
      const b = hs[Math.min(n1 - 1, i + 1)]!;
      const dx = xs[Math.min(n1 - 1, i + 1)]! - xs[Math.max(0, i - 1)]!;
      const sl = (b - a) / dx;
      const l = Math.hypot(sl, 1);
      for (const k of [topB + 2 * i, topB + 2 * i + 1]) setN(k, -sl / l, 1 / l, 0);
    }
    pos[3 * enL + 1] = hs[0]!;
    pos[3 * (enL + 3) + 1] = hs[0]!;
    pos[3 * enR + 1] = hs[n1 - 1]!;
    pos[3 * (enR + 3) + 1] = hs[n1 - 1]!;
    pa.needsUpdate = true;
    na.needsUpdate = true;
  };
  update(0);
  geo.computeBoundingSphere();
  return { geo, update };
}

// ───────────── 기록선(차체가 흔들린 자취) ─────────────
const TRACE_N = 121;
const TRACE_SPAN = 6;
interface Trace {
  mesh: THREE.Mesh;
  update: (mode: K.Mode, t: number) => void;
}
function buildTrace(color: number): Trace {
  const pos = new Float32Array(TRACE_N * 2 * 3);
  const nor = new Float32Array(TRACE_N * 2 * 3);
  const idx: number[] = [];
  for (let n = 0; n < TRACE_N; n++) {
    const x = 0.62 - (0.24 * TRACE_SPAN * n) / (TRACE_N - 1);
    for (let k = 0; k < 2; k++) {
      pos[3 * (2 * n + k)] = x;
      pos[3 * (2 * n + k) + 1] = 2.98;
      pos[3 * (2 * n + k) + 2] = -0.382;
      nor[3 * (2 * n + k) + 2] = 1;
    }
  }
  for (let n = 0; n < TRACE_N - 1; n++) {
    const a = 2 * n;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mat = paint(color, { roughness: 0.5 });
  mat.side = THREE.DoubleSide;
  const m = named(mesh(geo, mat), 'trace');
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.userData.noAO = true;
  setMM(m, { kind: 'flow' });
  const update = (mode: K.Mode, t: number): void => {
    for (let n = 0; n < TRACE_N; n++) {
      const y = 2.98 + K.bodyY(mode, t - (TRACE_SPAN * n) / (TRACE_N - 1));
      pos[3 * (2 * n) + 1] = y + 0.011;
      pos[3 * (2 * n + 1) + 1] = y - 0.011;
    }
    pa.needsUpdate = true;
  };
  return { mesh: m, update };
}

// ───────────── 0단계: 장치 하나 ─────────────
interface RigDevice {
  group: THREE.Group;
  carrier: THREE.Group;
  wheelRot: THREE.Group;
  spring: ReturnType<typeof coilSpring>;
  springEnd: THREE.Object3D;
  tube: THREE.Mesh;
  body: THREE.Group;
  road: THREE.Mesh;
  tireAnchor: THREE.Mesh;
  board: THREE.Mesh;
  marks: THREE.Mesh[];
  trace: Trace;
}

const MARK_N = 5;

function buildRig(xc: number, color: number, side: string, roadGeo: THREE.BufferGeometry, tubeColor: number): RigDevice {
  const group = named(new THREE.Group(), `rig${side}`);
  group.position.x = xc;

  // 길과 흰 표시
  const road = named(mesh(roadGeo, paint(0x5f7280)), `road${side}`);
  road.frustumCulled = false;
  group.add(road);
  const markGeo = boxGeo(-0.5, 0.5, 0.27, 0.31, 0.301, 0.307);
  const markMat = paint(0xf4f7fa);
  const marks: THREE.Mesh[] = [];
  for (let k = 0; k < MARK_N; k++) {
    const mk = named(mesh(markGeo, markMat), `roadMark${side}${k}`);
    mk.castShadow = false;
    mk.frustumCulled = false;
    group.add(mk);
    marks.push(mk);
  }

  // 바퀴 받침과 그 위의 것(y 변화 = w)
  const carrier = named(new THREE.Group(), `carrier${side}`);
  group.add(carrier);
  const wheelRot = named(new THREE.Group(), `wheel${side}`);
  wheelRot.position.set(0, 0.76, 0);
  carrier.add(wheelRot);
  const tire = named(mesh(ringZ(0.24, 0.34, -0.12, 0.12, 48), rubber()), `tire${side}`);
  const rimParts: THREE.BufferGeometry[] = [ringZ(0.2, 0.24, -0.1, 0.1, 48), ringZ(0.036, 0.065, -0.07, 0.07, 20)];
  for (let k = 0; k < 5; k++) {
    const sp = boxGeo(0.06, 0.205, -0.025, 0.025, -0.05, 0.05);
    sp.rotateZ((k * 2 * Math.PI) / 5);
    rimParts.push(sp);
  }
  const rim = named(mesh(merge(rimParts), paint(0xd5dee5)), `wheelRim${side}`);
  const markShape = annularSector(0.26, 0.32, -0.16, 0.16);
  const tireMarkGeo = extrude(markShape, 0.006, 0, 6);
  tireMarkGeo.translate(0, 0, 0.124);
  const tireMark = named(mesh(tireMarkGeo, paint(0xf4f7fa)), `tireMark${side}`);
  tireMark.castShadow = false;
  wheelRot.add(tire, rim, tireMark);
  // 이름표 지시선이 닿는 자리: 타이어 겉면과 같은 크기의 보이지 않는 원기둥. 도는 바퀴가 아니라 돌지 않는 받침에 달아 선 끝이 따라 돌지 않는다
  const tireAnchor = named(new THREE.Mesh(cylGeo('z', 0.34, -0.12, 0.12, 0, 0.76, 32), new THREE.MeshBasicMaterial({ visible: false })), `tireAnchor${side}`);
  tireAnchor.castShadow = false;
  tireAnchor.receiveShadow = false;
  tireAnchor.frustumCulled = false;
  carrier.add(tireAnchor);

  const frameParts: THREE.BufferGeometry[] = [
    boxGeo(-0.07, 0.07, 0.72, 1.26, 0.16, 0.2),
    boxGeo(-0.07, 0.07, 0.72, 1.26, -0.2, -0.16),
    boxGeo(-0.5, 0.5, 1.2, 1.26, -0.22, 0.22),
    ringY(0.036, 0.07, 1.16, 1.26, 0.5, -0.36),
    ringY(0.036, 0.07, 1.16, 1.26, -0.5, -0.36),
    boxGeo(0.46, 0.54, 1.2, 1.26, -0.3, -0.2),
    boxGeo(-0.54, -0.46, 1.2, 1.26, -0.3, -0.2)
  ];
  carrier.add(named(mesh(merge(frameParts), paint(FRAME)), `carrierFrame${side}`));
  carrier.add(named(mesh(cylGeo('z', 0.035, -0.2, 0.2, 0, 0.76, 20), steel()), `axle${side}`));

  const spring = coilSpring(`spring${side}`, 6, 0.12, 0.02, 0xf2c230);
  spring.group.position.set(-0.24, 1.26, 0);
  spring.group.rotation.z = Math.PI / 2;
  carrier.add(spring.group);
  const springEnd = spring.group.getObjectByName(`spring${side}End`)!;

  // 기름이 든(또는 빈) 통: 아래는 받침에, 위는 막대가 지나는 구멍이 있는 고리. 속은 비어 있어 막대가 닿지 않는다
  const tubeGeo = lathY([[0, 1.26], [0.095, 1.26], [0.095, 1.88], [0.037, 1.88], [0.037, 1.86], [0.08, 1.86], [0.08, 1.28], [0, 1.28]], 32);
  tubeGeo.translate(0.24, 0, 0);
  const tube = named(mesh(tubeGeo, paint(tubeColor)), `tube${side}`);
  carrier.add(tube);

  // 차체(y 변화 = y)
  const body = named(new THREE.Group(), `body${side}`);
  group.add(body);
  body.add(
    named(
      mesh(
        merge([
          boxGeo(-0.66, 0.66, 2.12, 2.42, -0.26, 0.28),
          ringY(0.036, 0.07, 2.16, 2.4, 0.5, -0.36),
          ringY(0.036, 0.07, 2.16, 2.4, -0.5, -0.36),
          boxGeo(0.46, 0.54, 2.16, 2.4, -0.3, -0.25),
          boxGeo(-0.54, -0.46, 2.16, 2.4, -0.3, -0.25)
        ]),
        paint(color)
      ),
      `carBody${side}`
    )
  );
  body.add(named(mesh(cylGeo('y', 0.035, 1.46, 2.12, 0.24, 0, 20), steel()), `rod${side}`));
  body.add(
    named(mesh(merge([cylGeo('y', 0.014, 2.42, 2.98, 0.62, -0.22, 12), cylGeo('z', 0.014, -0.385, -0.22, 0.62, 2.98, 12)]), darkSteel()), `pen${side}`)
  );

  // 안내 기둥과 기록판(고정)
  group.add(named(mesh(merge([cylGeo('y', 0.036, 0.18, 2.78, 0.5, -0.36, 16), cylGeo('y', 0.036, 0.18, 2.78, -0.5, -0.36, 16)]), steel()), `posts${side}`));
  const board = named(mesh(boxGeo(-0.92, 0.92, 2.74, 3.22, -0.44, -0.395), paint(0xf4f7fa)), `recordBoard${side}`);
  group.add(board);
  const line = named(mesh(boxGeo(-0.92, 0.92, 2.977, 2.983, -0.395, -0.391), paint(0x9fb0bb)), `recordLine${side}`);
  line.castShadow = false;
  group.add(line);
  const trace = buildTrace(color);
  group.add(trace.mesh);

  return { group, carrier, wheelRot, spring, springEnd, tube, body, road, tireAnchor, board, marks, trace };
}

// ───────────── 1단계: 확대한 통 하나 ─────────────
interface CutDevice {
  group: THREE.Group;
  piston: THREE.Mesh;
  pistonG: THREE.Group;
  pistonAnchor: THREE.Mesh;
  rod: THREE.Mesh;
  moveArrow: ReturnType<typeof makeArrow>;
  oil?: {
    divider: THREE.Mesh;
    dividerAnchor: THREE.Mesh;
    gas: THREE.Mesh;
    oilLow: THREE.Mesh;
    oilUp: THREE.Mesh;
    dots: THREE.InstancedMesh;
    drag: ReturnType<typeof makeArrow>;
    heat: ReturnType<typeof makeArrow>[];
  };
}

const DOT_Z = 0.018;

function buildCut(xc: number, color: number, side: string, withOil: boolean): CutDevice {
  const group = named(new THREE.Group(), `cut${side}`);
  group.position.x = xc;
  group.add(named(mesh(boxGeo(-0.5, 0.5, 0.18, 0.4, -0.46, 0.2), paint(FRAME)), `wheelSideBase${side}`));
  group.add(named(mesh(lathY([[0, 0.4], [0.42, 0.4], [0.42, 2.42], [0.13, 2.42], [0.13, 2.34], [0.36, 2.34], [0.36, 0.46], [0, 0.46]], 48, true), paint(color)), `cutTube${side}`));
  const cutFace = named(
    mesh(
      merge([
        boxGeo(-0.42, -0.36, 0.4, 2.42, -0.004, 0),
        boxGeo(0.36, 0.42, 0.4, 2.42, -0.004, 0),
        boxGeo(-0.36, 0.36, 0.4, 0.46, -0.004, 0),
        boxGeo(-0.36, -0.13, 2.34, 2.42, -0.004, 0),
        boxGeo(0.13, 0.36, 2.34, 2.42, -0.004, 0)
      ]),
      paint(CUT, { roughness: 0.6 })
    ),
    `cutFace${side}`
  );
  cutFace.castShadow = false;
  group.add(cutFace);

  // 막대와 피스톤(y = yP)
  const pistonG = named(new THREE.Group(), `pistonG${side}`);
  group.add(pistonG);
  const piston = named(mesh(pistonGeo(), paint(0x8a7fb5)), `piston${side}`);
  const holeWall = named(mesh(holeWallGeo(), new THREE.MeshStandardMaterial({ color: 0x3a4652, roughness: 0.8, side: THREE.DoubleSide })), `pistonHole${side}`);
  holeWall.castShadow = false;
  const rod = named(mesh(cylGeo('y', 0.13, 0.07, 1.17, 0, 0, 32), steel()), `pistonRod${side}`);
  const joint = named(mesh(boxGeo(-0.26, 0.26, 1.17, 1.25, -0.2, 0.2), paint(color)), `bodyJoint${side}`);
  pistonG.add(piston, holeWall, rod, joint);
  // 지시선 자리: 피스톤의 잘린 면(막대 바로 옆, 홈과 막대 사이)
  const pistonAnchor = anchorOn(piston, `pistonAnchor${side}`, -0.165, 0, 0);

  const moveArrow = makeArrow(`moveArrow${side}`, GREEN, 'arrow', 0.1);
  group.add(moveArrow.grp);

  const dev: CutDevice = { group, piston, pistonG, pistonAnchor, rod, moveArrow };
  if (withOil) {
    const divider = named(mesh(halfSolid(0, 0.358), paint(0x2a9d8f)), `divider${side}`);
    const dividerAnchor = anchorOn(divider, `dividerAnchor${side}`, 0.25, 0.5, 0);
    const mkFlow = (geo: THREE.BufferGeometry, col: number, name: string): THREE.Mesh => {
      const m = named(mesh(geo, paint(col, { roughness: 0.6, metalness: 0 })), name);
      m.castShadow = false;
      m.userData.noAO = true;
      setMM(m, { kind: 'flow' });
      return m;
    };
    const gas = mkFlow(halfSolid(0, 0.356), 0xcdeccd, `gas${side}`);
    const oilLow = mkFlow(halfSolid(0, 0.356), 0xf0cf62, `oilLow${side}`);
    const oilUp = mkFlow(halfSolid(0.132, 0.356), 0xf0cf62, `oilUp${side}`);
    const dotMat = new THREE.MeshStandardMaterial({ color: 0x8a5a12, roughness: 0.5 });
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 6), dotMat, K.OIL_DOTS);
    dots.name = `oilDots${side}`;
    dots.frustumCulled = false;
    dots.castShadow = false;
    dots.receiveShadow = false;
    dots.userData.noAO = true;
    setMM(dots, { kind: 'flow' });
    const drag = makeArrow(`dragArrow${side}`, RED, 'arrow', 0.1);
    const heat = [0, 1, 2].map((i) => makeArrow(`heatArrow${side}${i}`, HEAT, 'flow', 0.04));
    group.add(divider, gas, oilLow, oilUp, dots, drag.grp);
    for (const h of heat) group.add(h.grp);
    dev.oil = { divider, dividerAnchor, gas, oilLow, oilUp, dots, drag, heat };
  }
  return dev;
}

export default function buildD036(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  const rigG = named(new THREE.Group(), 'rig');
  const cutG = named(new THREE.Group(), 'cut');
  g.add(rigG, cutG);

  // ═════════════ 0단계: 두 장치와 길 ═════════════
  const road = buildRoad();
  const rigL = buildRig(-1.06, C_NO, 'L', road.geo, 0x955612);
  const rigR = buildRig(1.06, C_OIL, 'R', road.geo, 0x1d4f86);
  rigG.add(rigL.group, rigR.group);

  // ═════════════ 1단계: 확대한 두 통 ═════════════
  const cutL = buildCut(-1.1, C_NO, 'L', false);
  const cutR = buildCut(1.1, C_OIL, 'R', true);
  cutG.add(cutL.group, cutR.group);
  const oilR = cutR.oil!;

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader'); // 부품이 하나도 없는 빈 그룹: 지시선을 달지 않는 이름표의 대상
  g.add(noLeader);
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const mkTag = (stage: number, text: string, scale: number, target: THREE.Object3D | null): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${stage}_${text}`);
    w.scale.set(scale, scale, 1);
    w.userData.stage = stage;
    w.userData.scale = scale;
    w.userData.text = text;
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target ?? noLeader));
    tagRoot.add(w);
    return w;
  };
  const tNoOil = mkTag(0, '기름 없음', 0.75, null);
  const tOil = mkTag(0, '기름 있음', 0.75, null);
  const tRecord = mkTag(0, '차체의 흔들림', 0.6, rigR.board);
  const tSpring = mkTag(0, '코일 용수철', 0.6, rigL.springEnd);
  const tTubeL = mkTag(0, '빈 통', 0.6, rigL.tube);
  const tTubeR = mkTag(0, '기름이 든 통', 0.6, rigR.tube);
  const tWheel = mkTag(0, '바퀴', 0.6, rigR.tireAnchor);
  const tRoad = mkTag(0, '턱이 있는 길', 0.6, rigR.road);
  const t1No = mkTag(1, '기름 없음(공기만)', 0.6, null);
  const t1Oil = mkTag(1, '기름 있음', 0.6, null);
  const t1Piston = mkTag(1, '구멍 난 피스톤', 0.5, cutR.pistonAnchor);
  const t1Rod = mkTag(1, '피스톤 막대', 0.5, cutR.rod);
  const t1OilTxt = mkTag(1, '기름', 0.5, null);
  const t1Div = mkTag(1, '움직이는 칸막이', 0.48, oilR.dividerAnchor);
  const t1Gas = mkTag(1, '가스', 0.5, null);
  const t1Drag = mkTag(1, '기름의 저항', 0.5, null);
  const t1Heat = mkTag(1, '열', 0.5, null);
  const tagWraps = [tNoOil, tOil, tRecord, tSpring, tTubeL, tTubeR, tWheel, tRoad, t1No, t1Oil, t1Piston, t1Rod, t1OilTxt, t1Div, t1Gas, t1Drag, t1Heat];
  /** 이름표의 월드 가로 크기(힘 이름표를 화살표 끝 바로 옆에 놓는 데 쓴다) */
  const tagW = (w: THREE.Group): number => tagWidth(String(w.userData.text)) * 0.42 * Number(w.userData.scale);

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  const pt = { x: 0, y: 0 };
  const m4 = new THREE.Matrix4();

  const applyRig = (r: RigDevice, e: number, y: number, mode: K.Mode): void => {
    r.carrier.position.y = D.w;
    r.wheelRot.rotation.z = -D.ang;
    r.spring.set(0.86 + e);
    r.body.position.y = y;
    r.trace.update(mode, tm);
    // 길의 흰 표시(길과 함께 −x 로 간다). 길 끝(±0.92)에서 자른다
    for (let k = 0; k < MARK_N; k++) {
      const a = D.markPh - 1.2 + k * K.MARK_SP;
      const lo = Math.max(a, -0.92);
      const hi = Math.min(a + 0.22, 0.92);
      const mk = r.marks[k]!;
      if (hi - lo < 0.002) {
        mk.visible = false;
      } else {
        mk.visible = true;
        mk.position.x = (lo + hi) / 2;
        mk.scale.x = hi - lo;
      }
    }
  };

  const applyCut = (c: CutDevice, e: number, ed: number): void => {
    const yP = K.pistonY(e);
    c.pistonG.position.y = yP;
    const up = ed > 0;
    const spd = Math.abs(ed) / 0.69;
    c.moveArrow.grp.position.set(0.34, yP + 1.21, 0.22);
    c.moveArrow.grp.rotation.z = up ? Math.PI / 2 : -Math.PI / 2;
    c.moveArrow.set(Math.abs(ed) < 0.03 ? 0 : 0.14 + 0.1 * Math.min(1, spd));
    const o = c.oil;
    if (!o) return;
    const yF = K.dividerTop(e);
    o.divider.position.y = yF - 0.1;
    o.divider.scale.y = 0.1;
    o.gas.position.y = 0.46;
    o.gas.scale.y = yF - 0.1 - 0.46;
    o.oilLow.position.y = yF;
    o.oilLow.scale.y = yP - 0.07 - yF;
    o.oilUp.position.y = yP + 0.07;
    o.oilUp.scale.y = 2.34 - (yP + 0.07);
    for (let j = 0; j < K.OIL_DOTS; j++) {
      K.oilDot(j, yP, yF, pt);
      m4.makeTranslation(pt.x, pt.y, DOT_Z);
      o.dots.setMatrixAt(j, m4);
    }
    o.dots.instanceMatrix.needsUpdate = true;
    // 기름의 저항: 늘 피스톤 움직임의 반대쪽(−sign(e′)), 멈추면 0
    o.drag.grp.position.set(-0.06, yP, 0.18);
    o.drag.grp.rotation.z = up ? -Math.PI / 2 : Math.PI / 2;
    o.drag.set(0.5 * spd);
    // 열: 지금 열로 바뀌는 빠르기(e′ 의 제곱)에 맞춘 길이
    const hl = 0.26 * spd * spd;
    [1.35, 1.62, 1.89].forEach((hy, i) => {
      const h = o.heat[i]!;
      h.grp.position.set(0.43, hy, 0);
      h.set(hl);
    });
  };

  const apply = (): void => {
    K.drive(tm, D);
    road.update(D.xs);
    applyRig(rigL, D.e0, D.y0, K.MODE_NO);
    applyRig(rigR, D.e1, D.y1, K.MODE_OIL);
    applyCut(cutL, D.e0, D.ed0);
    applyCut(cutR, D.e1, D.ed1);

    // 0단계 이름표
    tNoOil.position.set(-1.06, 2.27 + D.y0, 0.4);
    tOil.position.set(1.06, 2.27 + D.y1, 0.4);
    tRecord.position.set(0, 3.32, -0.3);
    tSpring.position.set(-1.95, 1.62 + D.y0 / 2, 0.2);
    tTubeL.position.set(-0.32, 1.45 + D.w, 0.2);
    tTubeR.position.set(1.98, 1.5 + D.w, 0.2);
    tWheel.position.set(0.34, 0.95 + D.w, 0.3);
    tRoad.position.set(0.55, 0.36, 0.85);

    // 1단계 이름표
    const yP1 = K.pistonY(D.e1);
    const yF1 = K.dividerTop(D.e1);
    t1No.position.set(-1.1, 0.29, 0.5);
    t1Oil.position.set(1.1, 0.29, 0.5);
    t1Piston.position.set(0, yP1, 0.1);
    t1Rod.position.set(0, yP1 + 1.1, 0.1);
    t1OilTxt.position.set(1.8, 2.2, 0.1);
    t1Div.position.set(1.92, yF1 - 0.01, 0.1);
    t1Gas.position.set(1.8, 0.62, 0.1);
    // 힘 이름표는 화살표 끝 바로 옆(왼쪽)에 놓는다
    const dragLen = 0.5 * (Math.abs(D.ed1) / 0.69);
    const dragTipY = yP1 + (D.ed1 > 0 ? -1 : 1) * dragLen;
    t1Drag.position.set(1.1 - 0.06 - 0.07 - tagW(t1Drag) / 2, dragTipY, 0.18);
    const heatLen = 0.26 * (Math.abs(D.ed1) / 0.69) ** 2;
    t1Heat.position.set(1.1 + 0.43 + heatLen + 0.07 + tagW(t1Heat) / 2, 1.62, 0.05);
    t1Drag.visible = stage === 1 && oilR.drag.grp.visible;
    t1Heat.visible = stage === 1 && oilR.heat[1]!.grp.visible;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(1, Math.round(i)));
    rigG.visible = stage === 0;
    cutG.visible = stage === 1;
    for (const w of tagWraps) w.visible = w.userData.stage === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const yWord = (y: number): string => (Math.abs(y) < 0.005 ? '거의 멈춤' : y > 0 ? '위로 움직인 자리' : '아래로 움직인 자리');
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      out.push({ label: '차체(기름 없음)', value: `${yWord(D.y0)} (${D.y0.toFixed(2)})` });
      out.push({ label: '차체(기름 있음)', value: `${yWord(D.y1)} (${D.y1.toFixed(2)})` });
      out.push({ label: '바퀴와 턱', value: D.xt < K.TB ? '바퀴가 턱을 넘는 중' : D.xs < 0 ? '턱이 다가오는 중' : '턱을 넘은 뒤' });
    } else {
      const ed = D.ed1;
      const still = Math.abs(ed) < 0.03;
      out.push({ label: '막대(기름 있음)', value: still ? '거의 멈춤' : ed < 0 ? '들어가는 중' : '나오는 중' });
      out.push({ label: '기름이 가는 쪽', value: still ? '거의 멈춤' : ed < 0 ? '아래쪽 방 → 위쪽 방' : '위쪽 방 → 아래쪽 방' });
      out.push({ label: '기름의 저항', value: still ? '거의 없음' : ed < 0 ? '막대를 위로 밂' : '막대를 아래로 밂' });
      out.push({ label: '가스 방의 크기', value: `처음의 ${Math.round(((K.dividerTop(D.e1) - 0.56) / 0.42) * 100)}%` });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '용수철은 눌리면서 에너지를 저장했다가 다시 돌려줘요. 기름의 저항은 흔들림의 에너지를 열로 바꿔 출렁임을 줄여요.'
          : '피스톤이 움직이면 기름은 작은 구멍으로 반대쪽 방에 가요. 저항은 늘 움직임의 반대쪽이고, 에너지가 열로 바뀌어요. 막대가 들어온 부피만큼 가스가 줄어들어요.'
    });
    out.push({ label: '메모', value: '흔들림은 느리게, 통은 크게 그렸어요. 통 속 단계는 바퀴 쪽 통을 기준으로 보고, 두 피스톤의 움직임을 2.5배로 키웠어요. 타이어가 눌리는 것은 뺐어요.' });
    out.push({ label: '메모', value: '저항은 빠르기에 비례한다고 보았어요. 실제 장치의 밸브는 누를 때와 늘어날 때 저항이 다를 수 있어요. 온도는 계산하지 않았어요.' });
    out.push({ label: '메모', value: '통이 두 겹인 것과 용수철을 통에 끼운 것도 있어요. 기름이 없는 쪽에도 이음매의 마찰은 조금 있다고 보았어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '흔들림 비교', hint: '같은 턱을 넘은 두 차체를 비교하세요. 위쪽 선은 차체가 흔들린 기록이에요.', view: { pos: [0, 2.2, 5.5], target: [0, 1.74, 0] } },
      { id: 'inside', label: '통 속의 기름', hint: '막대가 움직이면 기름이 작은 구멍을 지나요. 빨간 저항 화살표가 막대의 움직임과 반대인지 보세요.', view: { pos: [0, 1.9, 5.0], target: [0, 1.68, 0] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 2.2, 5.5], target: [0, 1.74, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
