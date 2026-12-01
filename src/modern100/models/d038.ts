// 038 바퀴 잠김 막는 브레이크 — 같은 빠르기로 달리던 두 차가 함께 브레이크를 밟고 운전대를 돌린다. 장치 없는 차는 바퀴가 잠겨 곧게 미끄러지고,
// 장치 있는 차는 밸브가 브레이크액의 압력을 높이고·유지하고·낮춰 바퀴를 굴려서 방향을 바꾼다. 뺀 액은 모으는 방으로 갔다가 펌프가 주 실린더 쪽으로 되돌린다.
// 설계표 docs/modern100-sheets/038.md · 식은 kit/k038.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 10 초, 조작 없음).
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 차는 +x 로 간다(0단계의 장치 있는 차는 +z 쪽으로 방향을 바꾼다).
// 크기: 0단계의 차 길이 0.6 은 실제 약 4 m 의 약 1/7, 1단계 바퀴는 실제 크기에 가깝고, 2단계 밸브·펌프·집게는 크게 키운 설명 그림이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, plastic, steel, rubber } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { tubeGeo } from '../kit/k007';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k038';

const DEGR = Math.PI / 180;
const v3 =(x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const PURPLE = 0x7a4fd0;
const PEACH = 0xf2c79b;

// ───────────── 화살표(로컬 +x 로 0 에서 시작, 깊이 검사 끔) ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, rod = 0.018, coneR = 0.05, coneL = 0.1): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, coneL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(coneL / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head, coneL0: coneL };
}
/** 시작점 (x, y, z), 방향각 ang(rad, z 축 둘레), 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, ang: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, ang);
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형(늘 보이는 그 부품의 면 위에 둔다) */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 다각형(x, z)을 x ∈ [lo, hi] 로 자른다 */
function clipX(poly: V2[], lo: number, hi: number): V2[] {
  const cut = (pts: V2[], keep: (p: V2) => boolean, at: (a: V2, b: V2) => V2): V2[] => {
    const res: V2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      if (keep(a)) res.push(a);
      if (keep(a) !== keep(b)) res.push(at(a, b));
    }
    return res;
  };
  const atX = (x: number) => (a: V2, b: V2): V2 => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  return cut(cut(poly, (p) => p[0] >= lo, atX(lo)), (p) => p[0] <= hi, atX(hi));
}

/** 위(+y)에서 본 평면 조각: 다각형 (x, z) 를 높이 y0~y1 로 */
function flatGeo(poly: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const sh = shapeFrom(poly.map(([x, z]) => [x, -z] as V2));
  const g = extrude(sh, y1 - y0, 0, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** z 축 고리 판: 반지름 rIn ~ rOut, z0 ~ z1, 구멍 holes = [x, y, r][] */
function zRing(rIn: number, rOut: number, z0: number, z1: number, segs = 64, holes: [number, number, number][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, rIn));
  for (const [hx, hy, hr] of holes) s.holes.push(circlePath(hx, hy, hr));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 톱니 고리: 안 r 0.11, 바깥 r 0.16~0.18 에 톱니 40 개(톱니 폭은 간격의 절반), z 0.24~0.30 */
function toneGeo(): THREE.BufferGeometry {
  const pts: V2[] = [];
  const p = (2 * Math.PI) / K.TEETH;
  for (let k = 0; k < K.TEETH; k++) {
    const a = k * p;
    const b = a + p / 2;
    pts.push([0.16 * Math.cos(a), 0.16 * Math.sin(a)], [0.18 * Math.cos(a), 0.18 * Math.sin(a)], [0.18 * Math.cos(b), 0.18 * Math.sin(b)], [0.16 * Math.cos(b), 0.16 * Math.sin(b)]);
  }
  const sh = shapeFrom(pts);
  sh.holes.push(circlePath(0, 0, 0.11));
  const g = extrude(sh, 0.06, 0, 48);
  g.translate(0, 0, 0.27);
  return g;
}

/** 한 방향으로만 길이가 바뀌는 상자: 길이 1, x 0~1 (scale.x 와 position.x 로 구간을 정한다) */
function unitX(y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  return named(mesh(boxGeo(-0.5, 0.5, y0, y1, z0, z1), mat), name);
}
function setSpan(m: THREE.Mesh, a: number, b: number): void {
  const len = Math.max(0, b - a);
  m.visible = len > 0.0005;
  if (m.visible) {
    m.position.x = (a + b) / 2;
    m.scale.x = len;
  }
}

export default function buildD038(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  const flowMesh = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrRed = aMat(RED);
  const arrPurple = aMat(PURPLE);

  const stG = [named(new THREE.Group(), 'stage0'), named(new THREE.Group(), 'stage1'), named(new THREE.Group(), 'stage2')];
  g.add(...stG);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const labRoot = named(new THREE.Group(), 'tags');
  g.add(labRoot);

  // ═════════════ 0단계: 길과 차 ═════════════
  const matRoad = plastic(0x526773, { roughness: 0.95 });
  const matWhite = paint(0xf4f7fa, { roughness: 0.6, metalness: 0 });
  {
    const roadParts = [boxGeo(-2.18, 2.18, 0.18, 0.22, 0.12, 1.68), boxGeo(-2.18, 2.18, 0.18, 0.22, -1.68, -0.12)];
    stG[0]!.add(named(mesh(merge(roadParts), matRoad), 'roads'));
    const edges = [
      boxGeo(-2.18, 2.18, 0.22, 0.223, 0.12, 0.145),
      boxGeo(-2.18, 2.18, 0.22, 0.223, 1.655, 1.68),
      boxGeo(-2.18, 2.18, 0.22, 0.223, -1.68, -1.655),
      boxGeo(-2.18, 2.18, 0.22, 0.223, -0.145, -0.12)
    ];
    const em = named(mesh(merge(edges), matWhite), 'roadEdges');
    em.castShadow = false;
    stG[0]!.add(em);
  }
  // 공사 구역(바닥에 그린 위험 표시)
  const zoneMat = paint(ORANGE, { roughness: 0.7, metalness: 0 });
  const buildZone = (zc: number, name: string): void => {
    const x0 = 1.15;
    const x1 = 2.05;
    const base = named(mesh(boxGeo(x0, x1, 0.222, 0.226, zc - 0.16, zc + 0.16), zoneMat), name);
    base.castShadow = false;
    const stripes: THREE.BufferGeometry[] = [];
    for (let a = x0 - 0.32; a < x1; a += 0.14) {
      const poly = clipX(
        [
          [a, zc + 0.16],
          [a + 0.07, zc + 0.16],
          [a + 0.07 + 0.32, zc - 0.16],
          [a + 0.32, zc - 0.16]
        ],
        x0,
        x1
      );
      if (poly.length >= 3) stripes.push(flatGeo(poly, 0.226, 0.228));
    }
    const st = named(mesh(merge(stripes), matWhite), name + 'Stripes');
    st.castShadow = false;
    stG[0]!.add(base, st);
  };
  buildZone(K.Z_NO, 'workZoneNo');
  buildZone(K.Z_ABS, 'workZoneAbs');

  interface Car {
    grp: THREE.Group;
    front: THREE.Group[];
  }
  const buildCar = (pre: string, color: number): Car => {
    const grp = named(new THREE.Group(), pre);
    const body = paint(color, { roughness: 0.45 });
    grp.add(named(mesh(boxGeo(-0.3, 0.3, 0.06, 0.18, -0.15, 0.15), body), pre + 'Body'));
    grp.add(named(mesh(boxGeo(-0.16, 0.14, 0.18, 0.28, -0.13, 0.13), paint(color, { roughness: 0.5 })), pre + 'Roof'));
    const win = [
      boxGeo(-0.13, 0.11, 0.2, 0.26, 0.13, 0.132),
      boxGeo(-0.13, 0.11, 0.2, 0.26, -0.132, -0.13),
      boxGeo(0.14, 0.142, 0.2, 0.26, -0.1, 0.1),
      boxGeo(-0.162, -0.16, 0.2, 0.26, -0.1, 0.1)
    ];
    const wm = named(mesh(merge(win), paint(0xbfe3f5, { roughness: 0.3, metalness: 0 })), pre + 'Windows');
    wm.castShadow = false;
    grp.add(wm);
    const mk = named(mesh(boxGeo(0.301, 0.308, 0.1, 0.15, -0.1, 0.1), matWhite), pre + 'FrontMark');
    mk.castShadow = false;
    grp.add(mk);
    const tireMat = rubber();
    const front: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const w = named(new THREE.Group(), `${pre}Wheel${sx > 0 ? 'F' : 'R'}${sz > 0 ? 'R' : 'L'}`);
        w.position.set(sx * 0.19, 0.06, sz * 0.13);
        w.add(named(mesh(cylGeo('z', 0.06, -0.025, 0.025, 0, 0, 24), tireMat), w.name + 'Tire'));
        w.add(named(mesh(cylGeo('z', 0.03, -0.0255, 0.0255, 0, 0, 16), steel()), w.name + 'Hub'));
        grp.add(w);
        if (sx > 0) front.push(w);
      }
    }
    return { grp, front };
  };
  const carNo = buildCar('carNo', ORANGE);
  const carAbs = buildCar('carAbs', BLUE);
  stG[0]!.add(carNo.grp, carAbs.grp);

  // 지나간 길: 차의 가운데가 지나간 자리(타이어의 미끄럼 자국이 아니다)
  const TRAIL_N = 42;
  const TRAIL_GAP = 0.085;
  const trailGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const mkTrail = (color: number, name: string): THREE.InstancedMesh => {
    const mat = new THREE.MeshBasicMaterial({ color });
    mat.toneMapped = false;
    const im = new THREE.InstancedMesh(trailGeo, mat, TRAIL_N);
    im.name = name;
    im.frustumCulled = false;
    flowMesh(im);
    stG[0]!.add(im);
    return im;
  };
  const trailNo = mkTrail(ORANGE, 'trailNo');
  const trailAbs = mkTrail(BLUE, 'trailAbs');
  const trailXAbs: number[] = [];
  const trailZAbs: number[] = [];
  for (let i = 0; i < TRAIL_N; i++) {
    const X = K.xOfArc(TRAIL_GAP * i);
    trailXAbs.push(X);
    trailZAbs.push(K.Z_ABS + K.offOf(X));
  }
  // 잠긴 바퀴의 자국: 바퀴 네 개의 앞뒤 길이를 상자 하나의 scale.x 로(길이 1 상자)
  const skidMat = paint(0x182129, { roughness: 0.9, metalness: 0 });
  const skids: { m: THREE.Mesh; dx: number }[] = [];
  for (const dz of [-0.13, 0.13]) {
    for (const dx of [-0.19, 0.19]) {
      const m = unitX(0.228, 0.232, K.Z_NO + dz - 0.02, K.Z_NO + dz + 0.02, skidMat, `skid${dx > 0 ? 'F' : 'R'}${dz > 0 ? 'R' : 'L'}`);
      flowMesh(m);
      stG[0]!.add(m);
      skids.push({ m, dx });
    }
  }
  const SKID_X0 = K.X_START + K.arcS(K.C_LOCK);
  const dm = new THREE.Object3D();

  // ═════════════ 1단계: 센서와 바퀴 ═════════════
  const S1 = stG[1]!;
  const matTestRoad = plastic(0x5f7280, { roughness: 0.95 });
  const matArm = paint(0x5b7486, { roughness: 0.5 });
  const matPost = darkSteel();
  const matTire = rubber();
  const matDisc = paint(0x9aa8b3, { roughness: 0.4, metalness: 0.5 });
  const matTooth = paint(0xf2c230, { roughness: 0.5, metalness: 0.1 });
  const matPad = paint(0x3a4652, { roughness: 0.7, metalness: 0.1 });
  const matSensor = paint(0x26303c, { roughness: 0.6 });
  const matUnit = paint(0x2f8a52, { roughness: 0.5 });
  const matWire = plastic(0x1b1d21, { roughness: 0.6 });
  // 빠르기 판: 설계표는 흰색이지만 배경(밝은 회색)과 구분되지 않아 어두운 청회색으로 바꿈
  const matBoard = paint(0x33434f, { roughness: 0.6, metalness: 0 });
  const matGrayBar = paint(0xc5cfd6, { roughness: 0.6, metalness: 0 });
  const WIRE: [number, number, number][] = [
    [0, 1.183, 0.3],
    [0, 1.183, 0.315],
    [0, 1.73, 0.315],
    [0.2, 1.73, 0.315],
    [0.2, 1.73, 0.2]
  ];
  const wireCum: number[] = [0];
  for (let i = 1; i < WIRE.length; i++) {
    wireCum.push(wireCum[i - 1]! + Math.hypot(WIRE[i]![0] - WIRE[i - 1]![0], WIRE[i]![1] - WIRE[i - 1]![1], WIRE[i]![2] - WIRE[i - 1]![2]));
  }
  const WIRE_LEN = wireCum[wireCum.length - 1]!;
  const wireAt = (d: number, out: [number, number, number]): void => {
    let i = 1;
    while (i < wireCum.length - 1 && d > wireCum[i]!) i++;
    const f = (d - wireCum[i - 1]!) / (wireCum[i]! - wireCum[i - 1]!);
    for (let k = 0; k < 3; k++) out[k] = WIRE[i - 1]![k]! + (WIRE[i]![k]! - WIRE[i - 1]![k]!) * f;
  };

  interface Side {
    xc: number;
    grp: THREE.Group;
    wheel: THREE.Group;
    marks: THREE.Mesh[];
    padF: THREE.Mesh;
    padR: THREE.Mesh;
    pLamp: THREE.MeshPhysicalMaterial;
    carBar: THREE.Mesh;
    wheelBar: THREE.Mesh;
    force: Arrow;
    lamp: THREE.MeshPhysicalMaterial | null;
    dots: THREE.InstancedMesh | null;
  }
  const buildSide = (xc: number, color: number, abs: boolean, pre: string): Side => {
    const sg = named(new THREE.Group(), pre);
    sg.position.x = xc;
    S1.add(sg);
    sg.add(named(mesh(boxGeo(-0.94, 0.94, 0.18, 0.42, -0.25, 0.25), matTestRoad), pre + 'TestRoad'));
    const markMat = matWhite;
    const marks: THREE.Mesh[] = [];
    for (let j = 0; j < 6; j++) {
      const m = unitX(0.3, 0.34, 0.252, 0.258, markMat, `${pre}RoadMark${j}`);
      m.castShadow = false;
      sg.add(m);
      marks.push(m);
    }
    // 바퀴(도는 부분)
    const wheel = named(new THREE.Group(), pre + 'Wheel');
    wheel.position.set(0, 0.97, 0);
    sg.add(wheel);
    wheel.add(named(mesh(zRing(0.42, 0.55, -0.13, 0.13, 96), matTire), pre + 'Tire'));
    {
      const mk: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 5; k++) {
        const b = boxGeo(0.45, 0.52, -0.02, 0.02, 0.129, 0.138);
        b.rotateZ(k * 72 * DEGR + 18 * DEGR);
        mk.push(b);
      }
      const mm = named(mesh(merge(mk), matWhite), pre + 'TireMarks');
      mm.castShadow = false;
      wheel.add(mm);
    }
    const matRim = paint(color, { roughness: 0.4, metalness: 0.2 });
    wheel.add(named(mesh(zRing(0.38, 0.42, -0.13, 0.13, 96), matRim), pre + 'Rim'));
    wheel.add(named(mesh(zRing(0.061, 0.12, -0.1, 0.1, 40), matRim), pre + 'Hub'));
    {
      const sp: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 5; k++) {
        const b = boxGeo(0.11, 0.39, -0.03, 0.03, -0.05, 0.05);
        b.rotateZ(k * 72 * DEGR);
        sp.push(b);
      }
      wheel.add(named(mesh(merge(sp), matRim), pre + 'Spokes'));
    }
    {
      const holes: [number, number, number][] = [];
      for (let k = 0; k < 10; k++) holes.push([0.27 * Math.cos(k * 36 * DEGR), 0.27 * Math.sin(k * 36 * DEGR), 0.025]);
      wheel.add(named(mesh(merge([zRing(0.061, 0.11, 0.1, 0.3, 40), zRing(0.11, 0.36, 0.17, 0.21, 72, holes)]), matDisc), pre + 'DiscWheel'));
    }
    if (abs) {
      const tone = named(mesh(toneGeo(), matTooth), pre + 'ToneRing');
      // 지시선 끝: 톱니 사이로 빠지지 않게 톱니 밑의 둥근 띠(r 0.11~0.16) 앞면 위
      tone.add(makeTip(pre + 'ToneTip', -0.1, -0.09, 0.3005));
      wheel.add(tone);
    }
    // 고정 부품
    sg.add(named(mesh(boxGeo(-0.06, 0.06, 0.18, 2.98, -0.5, -0.38), matPost), pre + 'RearPost'));
    sg.add(named(mesh(cylGeo('z', 0.06, -0.38, 0.31, 0, 0.97, 24), steel()), pre + 'Axle'));
    const ax0 = abs ? -0.05 : -0.55;
    const ax1 = abs ? 0.55 : 0.05;
    sg.add(named(mesh(merge([boxGeo(ax0, ax1, 1.6, 1.66, -0.38, 0.3), boxGeo(-0.04, 0.04, 1.37, 1.6, 0.24, 0.3)]), matArm), pre + 'TopArm'));
    const calMat = paint(color, { roughness: 0.45, metalness: 0.15 });
    sg.add(named(mesh(merge([boxGeo(-0.12, 0.12, 1.2, 1.37, 0.24, 0.3), boxGeo(-0.12, 0.12, 1.2, 1.37, 0.135, 0.155), boxGeo(-0.12, 0.12, 1.34, 1.37, 0.155, 0.24)]), calMat), pre + 'Caliper'));
    // 집게 압력 표시등(빨강): 집게 앞판 앞면, 압력 P 에 따라 밝아진다
    const pLamp = paint(0x4a1a16, { roughness: 0.5, metalness: 0 });
    pLamp.emissive.set(RED);
    pLamp.emissiveIntensity = 0;
    const plm = named(mesh(boxGeo(0.05, 0.1, 1.27, 1.33, 0.299, 0.306), pLamp), pre + 'PressureLamp');
    plm.castShadow = false;
    sg.add(plm);
    const padF = named(mesh(boxGeo(-0.1, 0.1, 1.2, 1.32, 0.216, 0.246), matPad), pre + 'PadFront');
    const padR = named(mesh(boxGeo(-0.1, 0.1, 1.2, 1.32, 0.15, 0.164), matPad), pre + 'PadRear');
    sg.add(padF, padR);
    sg.add(named(mesh(boxGeo(-0.92, 0.92, 1.9, 2.95, -0.38, -0.34), matBoard), pre + 'SpeedBoard'));
    const carBar = unitX(2.5, 2.62, -0.342, -0.32, matGrayBar, pre + 'CarSpeedBar');
    const wheelBar = unitX(2.06, 2.18, -0.342, -0.32, paint(color, { roughness: 0.5, metalness: 0 }), pre + 'WheelSpeedBar');
    for (const b of [carBar, wheelBar]) {
      b.castShadow = false;
      sg.add(b);
    }
    const force = makeArrow(arrRed, pre + 'RoadForce', 0.02, 0.055, 0.11);
    sg.add(force.grp);
    let lamp: THREE.MeshPhysicalMaterial | null = null;
    let dots: THREE.InstancedMesh | null = null;
    if (abs) {
      const sensor = named(mesh(boxGeo(-0.03, 0.03, 1.165, 1.2, 0.24, 0.3), matSensor), pre + 'SpeedSensor');
      // 지시선 끝: 센서 앞면의 왼쪽 끝(작은 불의 바깥)
      sensor.add(makeTip(pre + 'SensorTip', -0.0265, 1.183, 0.3005));
      sg.add(sensor);
      sg.add(named(mesh(boxGeo(0.12, 0.52, 1.66, 1.8, -0.1, 0.2), matUnit), pre + 'ControlUnit'));
      sg.add(named(mesh(tubeGeo(WIRE, 0.012), matWire), pre + 'SensorWire'));
      lamp = paint(0x1d4d2c, { roughness: 0.5, metalness: 0 });
      lamp.emissive.set(0x3ad66a);
      lamp.emissiveIntensity = 0;
      const lm = named(mesh(boxGeo(-0.0225, 0.0225, 1.1705, 1.1955, 0.301, 0.319), lamp), pre + 'SensorLamp');
      lm.castShadow = false;
      sg.add(lm);
      const dmat = new THREE.MeshBasicMaterial({ color: 0xf2c230 });
      dmat.toneMapped = false;
      dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), dmat, 5);
      dots.name = pre + 'SignalDots';
      dots.frustumCulled = false;
      flowMesh(dots);
      sg.add(dots);
    }
    return { xc, grp: sg, wheel, marks, padF, padR, pLamp, carBar, wheelBar, force, lamp, dots };
  };
  const sideNo = buildSide(-1.05, ORANGE, false, 'no1');
  const sideAbs = buildSide(1.05, BLUE, true, 'abs1');

  // ═════════════ 2단계: 밸브와 압력 ═════════════
  const S2 = stG[2]!;
  const matCircuit = plastic(0x526773, { roughness: 0.9 });
  const matBlock = paint(0x4f6678, { roughness: 0.55, metalness: 0.2 });
  const matCut = plastic(PEACH, { roughness: 0.8 });
  const matFluid = plastic(0xf0cf62, { roughness: 0.35 });
  const matMetal = paint(0xbcc8d2, { roughness: 0.35, metalness: 0.6 });
  const matDark = paint(0x39434d, { roughness: 0.6, metalness: 0.2 });
  const matBlue = paint(BLUE, { roughness: 0.45, metalness: 0.15 });
  const matBoard2 = paint(0x33434f, { roughness: 0.6, metalness: 0 });
  const Z0 = -0.22;
  const Z1 = -0.1;
  S2.add(named(mesh(boxGeo(-2.15, 2.15, 0.18, 3.1, -0.36, -0.3), matCircuit), 'circuitBack'));
  S2.add(named(mesh(boxGeo(-0.9, 0.86, 0.18, 2.56, -0.3, -0.22), matBlock), 'blockBack'));
  // 액이 지나는 길(깊이 −0.22~−0.13). 겹치는 면이 없게 나눠 붙인다
  S2.add(
    named(
      mesh(merge([boxGeo(-0.93, 1.3, 2.24, 2.36, Z0, -0.13), boxGeo(-0.61, -0.49, 0.94, 2.24, Z0, -0.13), boxGeo(0.54, 0.66, 1.06, 2.24, Z0, -0.13), boxGeo(-0.49, 0.42, 0.94, 1.06, Z0, -0.13)]), matFluid),
      'fluidPath'
    )
  );
  S2.add(
    named(
      mesh(
        merge([
          boxGeo(-0.9, -0.06, 2.36, 2.56, Z0, Z1),
          boxGeo(0.06, 0.86, 2.36, 2.56, Z0, Z1),
          boxGeo(-0.9, -0.61, 0.18, 2.24, Z0, Z1),
          boxGeo(-0.49, 0.54, 1.06, 2.24, Z0, Z1),
          boxGeo(0.66, 0.86, 1.61, 2.24, Z0, Z1),
          boxGeo(0.66, 0.86, 1.06, 1.49, Z0, Z1),
          boxGeo(-0.61, 0.42, 0.18, 0.94, Z0, Z1),
          boxGeo(0.78, 0.86, 0.18, 1.06, Z0, Z1),
          boxGeo(0.42, 0.78, 0.18, 0.3, Z0, Z1)
        ]),
        matCut
      ),
      'blockFront'
    )
  );
  // 몸통 밖으로 나간 위쪽 길(앞을 튼 관): 뒤벽과 위아래 얇은 벽
  S2.add(named(mesh(boxGeo(0.86, 1.3, 2.21, 2.39, -0.3, Z0), matBlock), 'tubeBack'));
  S2.add(named(mesh(merge([boxGeo(0.86, 1.3, 2.36, 2.39, Z0, Z1), boxGeo(0.86, 1.3, 2.21, 2.24, Z0, Z1)]), matCut), 'tubeWalls'));

  // 주 실린더
  S2.add(named(mesh(boxGeo(-1.68, -0.9, 2.09, 2.51, -0.3, Z0), matBlock), 'masterBack'));
  S2.add(
    named(
      mesh(merge([boxGeo(-1.68, -0.9, 2.45, 2.51, Z0, Z1), boxGeo(-1.68, -0.9, 2.09, 2.15, Z0, Z1), boxGeo(-0.93, -0.9, 2.15, 2.24, Z0, Z1), boxGeo(-0.93, -0.9, 2.36, 2.45, Z0, Z1)]), matCut),
      'masterChamber'
    )
  );
  const masterG = named(new THREE.Group(), 'masterMove');
  S2.add(masterG);
  masterG.add(named(mesh(boxGeo(-1.62, -1.5, 2.153, 2.447, Z0, -0.11), matMetal), 'masterPiston'));
  masterG.add(named(mesh(boxGeo(-1.95, -1.62, 2.27, 2.33, -0.19, -0.13), matMetal), 'masterRod'));
  masterG.add(named(mesh(boxGeo(-1.98, -1.92, 2.06, 2.54, -0.2, -0.1), matDark), 'pedalPlate'));
  const masterFluid = unitX(2.15, 2.45, Z0, -0.13, matFluid, 'masterFluid');
  masterFluid.castShadow = false;
  S2.add(masterFluid);

  // 두 밸브(같은 모양). 로컬 x = 마개가 움직이는 쪽 a, 로컬 y = 옆 방향 q, z = 깊이
  interface Valve {
    grp: THREE.Group;
    plug: THREE.Group;
    springG: THREE.Group;
    spring: { set: (len: number) => void };
    coil: THREE.MeshPhysicalMaterial;
  }
  const buildValve = (pre: string, ox: number, oy: number, vertical: boolean, coilA0: number, springColor: number): Valve => {
    const grp = named(new THREE.Group(), pre + 'Valve');
    grp.position.set(ox, oy, 0);
    if (vertical) grp.rotation.z = Math.PI / 2;
    S2.add(grp);
    const plug = named(new THREE.Group(), pre + 'PlugG');
    grp.add(plug);
    plug.add(named(mesh(boxGeo(-0.12, 0.06, -0.058, 0.058, Z0, Z1), matMetal), pre + 'ValvePlug'));
    plug.add(named(mesh(cylGeo('x', 0.018, 0.06, 0.27, 0, -0.15, 12), matMetal), pre + 'ValveRod'));
    plug.add(named(mesh(cylGeo('x', 0.05, 0.27, 0.43, 0, -0.15, 20), matMetal), pre + 'IronCore'));
    grp.add(named(mesh(merge([boxGeo(0.2, 0.75, 0.14, 0.17, Z0, Z1), boxGeo(0.2, 0.75, -0.17, -0.14, Z0, Z1), boxGeo(0.72, 0.75, -0.14, 0.14, Z0, Z1)]), matBlock), pre + 'Frame'));
    grp.add(named(mesh(merge([boxGeo(0.2, 0.21, 0.02, 0.14, Z0, Z1), boxGeo(0.2, 0.21, -0.14, -0.02, Z0, Z1)]), matBlock), pre + 'PocketCover'));
    const coil = paint(0xc87545, { roughness: 0.45, metalness: 0.3 });
    coil.emissive.set(0xffc928);
    coil.emissiveIntensity = 0;
    grp.add(named(mesh(merge([boxGeo(coilA0, coilA0 + 0.15, 0.055, 0.14, Z0, Z1), boxGeo(coilA0, coilA0 + 0.15, -0.14, -0.055, Z0, Z1)]), coil), pre + 'Coil'));
    const sp = coilSpring(pre + 'Spring', 6, 0.04, 0.008, springColor);
    const springG = named(sp.group, pre + 'SpringG');
    springG.position.set(0.43, 0, -0.15);
    grp.add(springG);
    return { grp, plug, springG, spring: sp, coil };
  };
  const valveIn = buildValve('inlet', 0, 2.36, true, 0.21, 0x2fae5a);
  const valveOut = buildValve('outlet', 0.66, 1.55, false, 0.38, 0xf2c230);

  // 모으는 방과 펌프
  const accG = named(new THREE.Group(), 'accMove');
  S2.add(accG);
  const accPiston = named(mesh(boxGeo(0.422, 0.778, 0.82, 0.94, Z0, -0.11), matMetal), 'accPiston');
  accPiston.add(makeTip('accTip', 0.6, 0.88, -0.1095)); // 지시선 끝: 피스톤 앞면 가운데(왼쪽 모서리의 틈을 피한다)
  accG.add(accPiston);
  const accFluid = named(mesh(boxGeo(0.42, 0.78, 0, 1, Z0, -0.13), matFluid), 'accFluid');
  accFluid.castShadow = false;
  S2.add(accFluid);
  const accSpring = coilSpring('accSpring', 7, 0.036, 0.012, 0x2fae5a);
  accSpring.group.name = 'accSpringG';
  accSpring.group.position.set(0.6, 0.3, -0.17);
  accSpring.group.rotation.z = Math.PI / 2;
  S2.add(accSpring.group);
  S2.add(named(mesh(boxGeo(-0.23, 0.17, 0.83, 1.17, -0.1, 0.04), matDark), 'returnPump'));
  const pumpDisc = named(new THREE.Group(), 'pumpDisc');
  pumpDisc.position.set(-0.03, 1.0, 0);
  pumpDisc.add(named(mesh(cylGeo('z', 0.12, 0.039, 0.055, 0, 0, 32), matMetal), 'pumpDiscFace'));
  pumpDisc.add(named(mesh(boxGeo(-0.1, 0.1, -0.015, 0.015, 0.054, 0.061), paint(0xf2c230, { roughness: 0.5, metalness: 0 })), 'pumpMark'));
  S2.add(pumpDisc);

  // 집게와 원판(옆 단면)
  const calG = named(new THREE.Group(), 'caliperMove');
  S2.add(calG);
  const CZ0 = -0.3;
  const CZ1 = -0.06;
  calG.add(
    named(
      mesh(
        merge([
          boxGeo(1.22, 1.34, 2.14, 2.21, CZ0, CZ1),
          boxGeo(1.22, 1.34, 2.39, 2.46, CZ0, CZ1),
          boxGeo(1.22, 1.58, 2.04, 2.14, CZ0, CZ1),
          boxGeo(1.22, 1.58, 2.46, 2.52, CZ0, CZ1),
          boxGeo(1.96, 2.08, 2.1, 2.52, CZ0, CZ1),
          boxGeo(1.22, 2.08, 2.52, 2.62, CZ0, CZ1)
        ]),
        matBlue
      ),
      'caliperBody'
    )
  );
  calG.add(
    named(
      mesh(
        merge([
          boxGeo(1.22, 1.34, 2.14, 2.21, CZ1, CZ1 + 0.005),
          boxGeo(1.22, 1.34, 2.39, 2.46, CZ1, CZ1 + 0.005),
          boxGeo(1.22, 1.58, 2.04, 2.14, CZ1, CZ1 + 0.005),
          boxGeo(1.22, 1.58, 2.46, 2.52, CZ1, CZ1 + 0.005),
          boxGeo(1.96, 2.08, 2.1, 2.52, CZ1, CZ1 + 0.005),
          boxGeo(1.22, 2.08, 2.52, 2.62, CZ1, CZ1 + 0.005)
        ]),
        matCut
      ),
      'caliperCut'
    )
  );
  const pistonG = named(new THREE.Group(), 'pistonMove');
  S2.add(pistonG);
  pistonG.add(named(mesh(boxGeo(1.4, 1.56, 2.143, 2.457, Z0, -0.09), matMetal), 'caliperPiston'));
  const padL = unitX(2.16, 2.44, Z0, -0.09, matDark, 'padLeft');
  const padR = unitX(2.16, 2.44, Z0, -0.09, matDark, 'padRight');
  const calFluid = unitX(2.14, 2.46, Z0, -0.13, matFluid, 'caliperFluid');
  const calHole = unitX(2.21, 2.39, Z0, -0.13, matFluid, 'caliperHoleFluid');
  for (const m of [calFluid, calHole]) m.castShadow = false;
  S2.add(padL, padR, calFluid, calHole);
  const disc = named(mesh(boxGeo(1.72, 1.8, 0.18, 2.48, -0.24, -0.1), matDisc), 'discSection');
  disc.add(makeTip('discTip', 1.76, 1.65, -0.0995)); // 지시선 끝: 원판 앞면 가운데
  S2.add(disc);
  S2.add(named(mesh(merge([boxGeo(1.25, 1.5, 1.75, 2.04, -0.3, -0.235), boxGeo(1.25, 1.5, 1.96, 2.04, -0.235, -0.1)]), matBlock), 'caliperGuide'));

  // 작은 속도판
  S2.add(named(mesh(boxGeo(0.94, 1.68, 0.18, 1.3, -0.3, -0.26), matBoard2), 'miniBoard'));
  const presBar = unitX(0.98, 1.08, -0.262, -0.245, paint(RED, { roughness: 0.5, metalness: 0 }), 'pressureBar');
  const miniWheelBar = unitX(0.52, 0.62, -0.262, -0.245, paint(BLUE, { roughness: 0.5, metalness: 0 }), 'miniWheelBar');
  const carLine = named(mesh(boxGeo(-0.006, 0.006, 0.46, 0.68, -0.262, -0.24), paint(0x10151a, { roughness: 0.6, metalness: 0 })), 'miniCarLine');
  for (const m of [presBar, miniWheelBar, carLine]) {
    m.castShadow = false;
    S2.add(m);
  }

  // 브레이크액의 점(다섯 길). 각 길의 점은 그 구간의 누적 부피/Ap 만큼 앞이나 뒤로 간다
  interface FPath {
    poly: K.Poly;
    first: number;
    count: number;
    cum: () => number;
    /** 이 길을 막는 밸브의 마개 자리(길을 따라 거리, 반폭)와 열림 비율을 돌려주는 함수 */
    plug?: { at: number; half: number; open: () => number };
    hide?: [number, number];
  }
  const fpaths: FPath[] = [
    { poly: K.makePoly([[-0.9, 2.3], [-0.55, 2.3]]), first: 0, count: 0, cum: () => D.fl.M / K.AP },
    { poly: K.makePoly([[-0.55, 2.3], [0, 2.3], [0.6, 2.3]]), first: 0, count: 0, cum: () => D.fl.Vin / K.AP, plug: { at: 0.55, half: 0.058, open: () => D.inO } },
    { poly: K.makePoly([[0.6, 2.3], [1.37, 2.3]]), first: 0, count: 0, cum: () => D.fl.Vc / K.AP },
    { poly: K.makePoly([[0.6, 2.3], [0.6, 1.55], [0.6, 1.0]]), first: 0, count: 0, cum: () => D.fl.Vout / K.AP, plug: { at: 0.75, half: 0.058, open: () => D.outO } },
    { poly: K.makePoly([[0.6, 1.0], [-0.55, 1.0], [-0.55, 2.3]]), first: 0, count: 0, cum: () => D.fl.Vp / K.AP, hide: [0.43, 0.83] }
  ];
  let nDots = 0;
  for (const fp of fpaths) {
    fp.first = nDots;
    fp.count = K.kCount(fp.poly.len);
    nDots += fp.count;
  }
  const fdMat = new THREE.MeshBasicMaterial({ color: 0xd98a00, depthTest: false, depthWrite: false });
  fdMat.toneMapped = false;
  const fluidDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), fdMat, nDots);
  fluidDots.name = 'fluidDots';
  fluidDots.frustumCulled = false;
  fluidDots.renderOrder = 5;
  flowMesh(fluidDots);
  S2.add(fluidDots);

  // 힘: 발로 누르는 힘(보라, 힘이 작용하는 동안만)
  const pedalForce = makeArrow(arrPurple, 'pedalForce', 0.02, 0.055, 0.11);
  S2.add(pedalForce.grp);

  // ═════════════ 이름표 ═════════════
  interface Lab {
    lg: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, pos: [number, number, number], target: string | null, o: { still?: boolean; vis?: () => boolean } = {}): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(...pos);
    const sp = tag(text, v3(0, 0, 0));
    if (o.still) sp.userData.leaderStill = true;
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st, vis: o.vis });
    return lg;
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();

  // 0단계 이름표
  const lbNo = addLab(0, '장치 없음', 0.7, [-0.96, 0.62, 0.92], 'carNo', { vis: () => D.scale >= 0.999 });
  const lbAbs = addLab(0, '장치 있음', 0.7, [-0.96, 0.62, -1.0], 'carAbs', { vis: () => D.scale >= 0.999 });
  addLab(0, '공사 구역', 0.6, [1.6, 0.25, 1.38], 'workZoneNo');
  addLab(0, '운전대를 똑같이 돌림', 1.0, [-1.25, 0.3, 0.06], null, { vis: () => Math.abs(D.steer) > 0.002 && D.scale >= 0.999 });

  // 1단계 이름표
  addLab(1, '장치 없음', 0.6, [-1.08, 0.29, 0.4], null);
  addLab(1, '장치 있음', 0.6, [1.08, 0.29, 0.4], null);
  addLab(1, '차의 빠르기', 0.5, [-1.45, 2.8, -0.3], null);
  addLab(1, '차의 빠르기', 0.5, [0.71, 2.8, -0.3], null);
  addLab(1, '바퀴의 빠르기', 0.5, [-1.4, 2.36, -0.3], null);
  addLab(1, '바퀴의 빠르기', 0.5, [0.76, 2.36, -0.3], null);
  addLab(1, '제어 장치', 0.5, [1.45, 1.93, 0.2], 'abs1ControlUnit');
  addLab(1, '속도 센서', 0.5, [0.22, 1.28, 0.4], 'abs1SensorTip');
  addLab(1, '톱니 고리', 0.5, [0.2, 0.75, 0.4], 'abs1ToneTip', { still: true });
  addLab(1, '브레이크 집게', 0.5, [0, 1.62, 0.4], 'abs1Caliper');
  // 힘 이름표는 화살표 끝(xc − 0.32, 0.43, 0.30) 바로 왼쪽에 둔다(지시선 없음)
  addLab(1, '길이 바퀴를 막는 힘', 0.5, [-1.78, 0.5, 0.3], null, { vis: () => D.c > 0.65 && D.c < 5.0 });
  addLab(1, '길이 바퀴를 막는 힘', 0.5, [0.34, 0.5, 0.3], null, { vis: () => D.c > 0.65 && D.c < 5.0 });

  // 2단계 이름표
  const lbPedal = addLab(2, '발로 누르는 힘', 0.5, [-1.62, 2.66, 0], null, { vis: () => D.c >= 0.6 && D.c < 7.2 });
  addLab(2, '주 실린더', 0.5, [-1.35, 1.93, 0], 'masterChamber');
  addLab(2, '넣는 밸브', 0.5, [0.55, 2.86, 0], 'inletFrame');
  addLab(2, '빼는 밸브', 0.45, [1.25, 1.83, 0.02], 'outletFrame');
  addLab(2, '브레이크 집게', 0.5, [1.62, 2.8, 0], 'caliperCut');
  addLab(2, '원판', 0.5, [1.98, 1.65, 0], 'discTip');
  addLab(2, '되돌림 펌프', 0.5, [-0.1, 1.36, 0], 'returnPump');
  addLab(2, '브레이크액 모으는 방', 0.45, [0.2, 0.62, 0], 'accTip');
  addLab(2, '집게 압력', 0.4, [1.3, 1.22, 0], null);
  addLab(2, '바퀴의 빠르기', 0.4, [1.3, 0.78, 0], null);

  // ───────────── 그리기 ─────────────
  /** 두 차의 이름표 높이(설계표의 0.62 는 지붕에 겹쳐 선이 안 보여 1.15 로 올림) */
  const LAB_Y = 1.15;
  const updateLook = (): void => {
    const sc = Math.max(1e-4, D.scale);
    const visible = D.scale > 0.001;
    const Xno = K.X_START + D.s;
    carNo.grp.visible = visible;
    carAbs.grp.visible = visible;
    carNo.grp.scale.setScalar(sc);
    carAbs.grp.scale.setScalar(sc);
    carNo.grp.position.set(Xno, 0.22, K.Z_NO);
    carAbs.grp.position.set(D.X, 0.22, K.Z_ABS + D.off);
    carNo.grp.rotation.y = 0;
    carAbs.grp.rotation.y = D.psi;
    for (const w of carNo.front) w.rotation.y = D.steer;
    for (const w of carAbs.front) w.rotation.y = D.steer;
    // 지나간 길
    for (let i = 0; i < TRAIL_N; i++) {
      const show = visible && TRAIL_GAP * i < D.s;
      dm.rotation.set(0, 0, 0);
      dm.position.set(K.X_START + TRAIL_GAP * i, 0.235, K.Z_NO);
      dm.scale.setScalar(show ? sc : 1e-4);
      dm.updateMatrix();
      trailNo.setMatrixAt(i, dm.matrix);
      dm.position.set(trailXAbs[i]!, 0.235, trailZAbs[i]!);
      dm.updateMatrix();
      trailAbs.setMatrixAt(i, dm.matrix);
    }
    trailNo.instanceMatrix.needsUpdate = true;
    trailAbs.instanceMatrix.needsUpdate = true;
    // 잠긴 바퀴의 자국(6.6~7.0초에 폭이 줄고 이후는 숨는다)
    const showSkid = D.c >= K.C_LOCK && D.c < 7.0;
    for (const sk of skids) {
      sk.m.visible = showSkid;
      if (!showSkid) continue;
      setSpan(sk.m, SKID_X0 + sk.dx, Xno + sk.dx);
      sk.m.scale.z = Math.max(1e-3, sc);
    }
    lbNo.position.set(Math.min(Xno, 1.65), LAB_Y, K.Z_NO + 0.2);
    lbAbs.position.set(Math.min(D.X, 1.65), LAB_Y, K.Z_ABS + D.off);
  };

  const setBar = (m: THREE.Mesh, len: number): void => {
    m.scale.x = Math.max(0.001, len);
    m.position.x = -0.8 + m.scale.x / 2;
  };
  const sig: [number, number, number] = [0, 0, 0];
  const updateWheel = (): void => {
    const off = K.mod(D.roll, K.MARK_GAP);
    const forceOn = D.c > 0.65 && D.c < 5.0;
    const turn = (-D.aA * K.TEETH) / (2 * Math.PI); // 센서 앞을 지나간 톱니 수
    for (const sd of [sideNo, sideAbs]) {
      sd.marks.forEach((m, j) => {
        const cx = (j - 2) * K.MARK_GAP - off;
        setSpan(m, Math.max(cx - 0.12, -0.94), Math.min(cx + 0.12, 0.94));
      });
      sd.force.grp.visible = forceOn;
      if (forceOn) putArrow(sd.force, 0.1, 0.43, 0.3, Math.PI, 0.42);
      setBar(sd.carBar, (1.6 * D.V) / K.V0);
    }
    sideNo.wheel.rotation.z = D.aL;
    sideAbs.wheel.rotation.z = D.aA;
    const pairs: [Side, number][] = [
      [sideNo, D.PL],
      [sideAbs, D.P]
    ];
    for (const [sd, P] of pairs) {
      const gg = Math.min(1, P / 0.25);
      sd.padF.position.z = -0.006 * gg;
      sd.padR.position.z = 0.006 * gg;
      sd.pLamp.emissiveIntensity = 1.8 * P;
      sd.pLamp.color.set(P > 0.02 ? 0xe03a2e : 0x4a1a16);
    }
    setBar(sideNo.wheelBar, (1.6 * D.UL) / K.V0);
    setBar(sideAbs.wheelBar, (1.6 * D.U) / K.V0);
    // 센서: 톱니가 앞에 오면 불이 켜진다(바퀴가 서 있으면 어둡다)
    const tooth = K.mod(turn, 1) < 0.5 && D.U >= 0.005;
    sideAbs.lamp!.emissiveIntensity = tooth ? 1.6 : 0;
    sideAbs.lamp!.color.set(tooth ? 0x3ad66a : 0x1d4d2c);
    // 신호 점 다섯 개: 톱니 하나가 지나갈 때마다 선의 1/8 씩
    for (let j = 0; j < 5; j++) {
      wireAt(K.mod((j * WIRE_LEN) / 5 + (WIRE_LEN / 8) * turn, WIRE_LEN), sig);
      dm.rotation.set(0, 0, 0);
      dm.position.set(sig[0], sig[1], sig[2]);
      dm.scale.setScalar(1);
      dm.updateMatrix();
      sideAbs.dots!.setMatrixAt(j, dm.matrix);
    }
    sideAbs.dots!.instanceMatrix.needsUpdate = true;
  };

  const setLen = (m: THREE.Mesh, x0: number, len: number): void => {
    m.scale.x = Math.max(0.001, len);
    m.position.x = x0 + m.scale.x / 2;
  };
  const dp: [number, number] = [0, 0];
  const updateValve = (): void => {
    const f = D.fl;
    const Mx = f.M / 0.03;
    masterG.position.x = Mx;
    setSpan(masterFluid, -1.5 + Mx, -0.93);
    for (const [v, open, on] of [
      [valveIn, D.inO, D.coilIn],
      [valveOut, D.outO, D.coilOut]
    ] as const) {
      const p = 0.13 * open;
      v.plug.position.x = p;
      v.springG.position.x = 0.43 + p;
      v.spring.set(Math.max(0.16, 0.29 - p));
      v.coil.emissiveIntensity = on ? 1.3 : 0;
    }
    const yA = f.acc / 0.036;
    accG.position.y = -yA;
    accFluid.position.y = 0.94 - yA;
    accFluid.scale.y = 0.12 + yA;
    accSpring.set(0.52 - yA);
    pumpDisc.rotation.z = (-4 * Math.PI * f.Vp) / K.Q0;
    const dl = D.delta;
    calG.position.x = -dl;
    pistonG.position.x = dl;
    setSpan(padL, 1.56 + dl, Math.min(1.56 + dl + 0.12, 1.72));
    setSpan(padR, Math.max(1.96 - dl - 0.12, 1.8), 1.96 - dl);
    setSpan(calFluid, Math.max(1.34 - dl, 1.3), 1.4 + dl);
    setSpan(calHole, 1.3, 1.34 - dl);
    setLen(presBar, 0.98, 0.65 * D.P);
    setLen(miniWheelBar, 0.98, (0.65 * D.U) / K.V0);
    carLine.position.x = 0.98 + (0.65 * D.V) / K.V0;
    const pf = D.c >= 0.6 && D.c < 7.2;
    pedalForce.grp.visible = pf;
    if (pf) putArrow(pedalForce, -1.95 + Mx, 2.3, -0.05, 0, 0.37);
    lbPedal.position.x = -1.82 + Mx;
    // 브레이크액의 점
    let idx = 0;
    for (const fp of fpaths) {
      const cum = fp.cum();
      const open = fp.plug ? fp.plug.open() : 1;
      for (let i = 0; i < fp.count; i++) {
        const d = K.DOT_GAP * (K.K_MIN + i) + cum;
        let vis = d >= 0 && d <= fp.poly.len;
        if (vis && fp.plug && open < 0.46 && Math.abs(d - fp.plug.at) < fp.plug.half) vis = false;
        if (vis && fp.hide && d > fp.hide[0] && d < fp.hide[1]) vis = false;
        if (vis) {
          K.polyAt(fp.poly, d, dp);
          dm.position.set(dp[0], dp[1], -0.105);
          dm.scale.setScalar(Math.max(1e-3, K.cl(Math.min(d, fp.poly.len - d) / 0.05)));
        } else {
          dm.position.set(0, 0, -0.105);
          dm.scale.setScalar(1e-4);
        }
        dm.rotation.set(0, 0, 0);
        dm.updateMatrix();
        fluidDots.setMatrixAt(idx++, dm.matrix);
      }
    }
    fluidDots.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    K.drive(tm, D);
    if (stage === 0) updateLook();
    else if (stage === 1) updateWheel();
    else updateValve();
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    stG.forEach((s, i) => (s.visible = i === stage));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const r = Math.round;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      out.push({ label: '지금 하는 일', value: K.PH_LABEL[D.ph0]! });
      out.push({ label: '차의 빠르기', value: `처음의 ${r((100 * D.V) / K.V0)}%` });
      out.push({ label: '앞바퀴 조향각(두 차 같음)', value: `${r(Math.abs(D.steer / DEGR))}°` });
      out.push({ label: '장치 있는 차의 방향', value: `${r(Math.abs(D.psi / DEGR))}°` });
    } else if (stage === 1) {
      out.push({ label: '차의 빠르기', value: `처음의 ${r((100 * D.V) / K.V0)}%` });
      out.push({ label: '장치 없는 바퀴', value: D.lamL > 0.99 && D.V > 0 ? '잠겨서 미끄러짐' : D.UL < 0.005 ? '멈춤' : '굴러가거나 조금 미끄러짐' });
      out.push({ label: '장치 있는 바퀴', value: D.U < 0.005 ? '멈춤' : D.lam > 0.22 ? '미끄럼이 커짐' : '잘 굴러감' });
      out.push({ label: '장치 있는 바퀴의 미끄럼', value: `${r(100 * D.lam)}%` });
    }
    if (stage === 2) {
      const c = D.c;
      let reg: string;
      if (c < 0.6) reg = '밟지 않음';
      else if (c < 1) reg = '브레이크를 밟기 시작';
      else if (c < 5) reg = ['높임', '높은 압력 유지', '낮춤', '낮은 압력 유지'][D.regPh]!;
      else if (c < 5.3) reg = '다시 높임';
      else if (c < 7.2) reg = '유지';
      else if (c < 7.6) reg = '발을 떼는 중';
      else reg = '밟지 않음';
      const inOpen = D.regPh < 0 || D.regPh === 0;
      const outOpen = D.regPh === 2;
      out.push({ label: '압력 조절', value: reg });
      out.push({ label: '넣는 밸브', value: inOpen ? '열림' : '닫힘' });
      out.push({ label: '빼는 밸브', value: outOpen ? '열림' : '닫힘' });
      out.push({ label: '펌프', value: D.pump ? '브레이크액을 되돌림' : '멈춤' });
      out.push({ label: '집게 압력', value: `${r(100 * D.P)}%` });
    }
    let principle = '';
    if (stage === 2) principle = '높일 때는 넣는 밸브, 낮출 때는 빼는 밸브가 열려요. 유지할 때는 둘 다 닫혀요. 낮출 때 나온 액은 펌프가 주 실린더 쪽으로 되돌려 발판을 되밀 수 있어요.';
    else if (stage === 0) principle = '잠긴 바퀴는 옆으로 미는 힘을 충분히 내기 어려워요. 장치가 바퀴를 굴리면 급하게 멈추면서도 방향을 바꿀 수 있어요.';
    else if (stage === 1) principle = '속도 센서는 톱니가 지나가는 것을 세어 바퀴의 빠르기를 알아내요. 바퀴가 너무 빨리 느려지면 제어 장치가 압력을 낮춰요. 길은 구르는 바퀴와 미끄러지는 바퀴를 모두 뒤로 밀어요.';
    out.push({ label: '원리', value: principle });
    out.push({ label: '메모', value: '멈추는 거리가 같은 길을 골라 방향만 비교해요. 길에 따라 짧아지거나 길어질 수 있어요. 눈길이나 자갈길에서는 장치가 있으면 더 길어질 수 있어요.' });
    if (stage === 0) out.push({ label: '메모', value: '차가 작아졌다가 시작 자리에 나타나는 장면은 실제 움직임이 아니에요. 새 차가 다시 시작하는 것으로 봐요.' });
    if (stage === 2) out.push({ label: '메모', value: '밸브·펌프와 눌리는 마찰재를 크고 단순하게 그렸어요. 펌프 속의 액은 이어져요. 집게의 관은 짧은 미끄럼 이음으로 그리고, 막음 고리는 뺐어요.' });
    if (stage === 1) out.push({ label: '메모', value: '차 안쪽에서 본 그림이에요. 바퀴를 제자리에 두고 길을 움직였어요. 바퀴를 붙드는 기둥은 뒤쪽에 단순하게 그렸어요.' });
    return out;
  };
  const views = [
    { pos: [0, 4.4, 4.35] as [number, number, number], target: [0, 0.2, 0.05] as [number, number, number] },
    { pos: [0, 1.85, 5.3] as [number, number, number], target: [0, 1.56, 0] as [number, number, number] },
    { pos: [0.02, 1.75, 4.95] as [number, number, number], target: [0.02, 1.62, -0.15] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'steer', label: '방향 바꾸기', hint: '두 차는 똑같이 브레이크를 밟고 운전대를 돌려요. 어느 차가 공사 구역을 피하는지 비교하세요.', view: views[0]! },
      { id: 'wheel', label: '바퀴와 센서', hint: '회색은 차, 색깔 막대는 바퀴의 빠르기예요. 왼쪽 바퀴는 멈췄는데도 길은 계속 움직여요.', view: views[1]! },
      { id: 'valve', label: '밸브와 압력', hint: '넣는 밸브와 빼는 밸브가 언제 열리는지 보세요. 빠진 브레이크액은 펌프가 왼쪽 위로 되돌려요.', view: views[2]! }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
