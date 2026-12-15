// 실물 크기 건설 장비(방 바닥에 세우는 전시물): 탠덤 롤러 · 덤프트럭 · 굴착기.
// 각 장비는 정점 색을 쓴 메시 하나(그리기 1번). 원점 = 바닥 가운데, +x 가 앞, 단위 m(실물).
// 상자만 쌓지 않는다: 옆모습 윤곽을 둥글게 깎아 뽑아낸 차체, 원기둥 바퀴통·타이어(도넛), 고리 모양 무한궤도, 굽은 붐·유압 실린더.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { colorGeo } from './vehicles';

type V2 = [number, number];

const YELLOW = 0xf2b705;
const YELLOW_D = 0xc99406;
const ORANGE = 0xe8761c;
const DARK = 0x2a2d32;
const DARK2 = 0x3c4047;
const STEEL = 0x8e959e;
const CHROME = 0xd9dde2;
const GLASS = 0x22384d;
const TIRE = 0x1b1c1f;
const RIM = 0xb9bec6;
const LAMP = 0xfff3c8;

/** 둥근 모서리 다각형(각 꼭짓점을 r 만큼 깎아 원호로) */
function rounded(pts: V2[], r: number, seg = 4): THREE.Shape {
  const n = pts.length;
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Vector2(...pts[i]!);
    const a = new THREE.Vector2(...pts[(i + n - 1) % n]!);
    const b = new THREE.Vector2(...pts[(i + 1) % n]!);
    const da = a.clone().sub(p);
    const db = b.clone().sub(p);
    const rr = Math.min(r, da.length() * 0.45, db.length() * 0.45);
    da.normalize();
    db.normalize();
    const p0 = p.clone().addScaledVector(da, rr);
    const p1 = p.clone().addScaledVector(db, rr);
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      // 2차 베지어(p0 → p → p1)
      const x = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p.x + t * t * p1.x;
      const y = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p.y + t * t * p1.y;
      out.push(new THREE.Vector2(x, y));
    }
  }
  return new THREE.Shape(out);
}

/** 옆모습(x,y) 윤곽을 z 로 뽑아낸다. 가운데 z, 두께 d. bevel 로 모서리를 둥글린다 */
function side(pts: V2[] | THREE.Shape, d: number, z: number, hex: number, o: { r?: number; bevel?: number } = {}): THREE.BufferGeometry {
  const shape = Array.isArray(pts) ? (o.r ? rounded(pts, o.r) : new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)))) : pts;
  const bv = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - bv * 2), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, z - d / 2 + bv);
  return colorGeo(g, hex);
}

/** 평면 윤곽(x,z)을 y0 에서 h 만큼 세운다 */
function plan(pts: V2[] | THREE.Shape, h: number, y0: number, hex: number, o: { r?: number; bevel?: number } = {}): THREE.BufferGeometry {
  const shape = Array.isArray(pts) ? (o.r ? rounded(pts.map(([x, z]) => [x, -z] as V2), o.r) : new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))) : pts;
  const bv = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - bv * 2), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bv, 0);
  return colorGeo(g, hex);
}

function cylZ(r: number, len: number, x: number, y: number, z: number, hex: number, seg = 28): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return colorGeo(g, hex);
}

/** a → b 를 잇는 원기둥(유압 실린더·기둥) */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number, seg = 14): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return colorGeo(g, hex);
}

function boxG(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colorGeo(g, hex);
}

/** 타이어(도넛 + 접지면) + 휠. 축은 z */
function tire(r: number, w: number, x: number, y: number, z: number, outer: 1 | -1): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const tube = w * 0.5;
  const t = new THREE.TorusGeometry(r - tube, tube, 10, 32);
  t.scale(1, 1, 1);
  t.translate(x, y, z);
  out.push(colorGeo(t, TIRE));
  out.push(cylZ(r - tube * 0.15, w * 0.92, x, y, z, TIRE, 32));
  // 휠(움푹 들어간 접시 + 너트 고리)
  const rim = new THREE.CylinderGeometry(r * 0.56, r * 0.6, 0.04, 24);
  rim.rotateX(Math.PI / 2);
  rim.translate(x, y, z + outer * (w * 0.46 + 0.005));
  out.push(colorGeo(rim, RIM));
  const hub = new THREE.CylinderGeometry(r * 0.18, r * 0.22, 0.06, 12);
  hub.rotateX(Math.PI / 2);
  hub.translate(x, y, z + outer * (w * 0.46 + 0.03));
  out.push(colorGeo(hub, DARK2));
  return out;
}

function finish(parts: THREE.BufferGeometry[], name: string): THREE.Mesh {
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.18 }));
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** 탠덤 진동 롤러(아스팔트 다짐): 길이 약 4.6 m, 폭 약 1.9 m, 강철 바퀴통 지름 약 1.2 m, 운전석 지붕 높이 약 3 m */
export function bigRoller(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [];
  const R = 0.6;
  const DW = 1.7;
  for (const x of [1.65, -1.65]) {
    P.push(cylZ(R, DW, x, R, 0, STEEL, 40));
    for (const s of [-1, 1]) {
      const ring = new THREE.TorusGeometry(R - 0.02, 0.025, 6, 40);
      ring.translate(x, R, s * (DW / 2));
      P.push(colorGeo(ring, DARK2));
      P.push(cylZ(R * 0.34, 0.06, x, R, s * (DW / 2 + 0.02), DARK, 20));
      // 바퀴통을 감싼 틀(옆판): 위가 둥근 판
      P.push(side([[x - 0.74, 0.86], [x - 0.2, 0.82], [x + 0.2, 0.82], [x + 0.74, 0.86], [x + 0.78, 1.18], [x + 0.55, 1.42], [x - 0.55, 1.42], [x - 0.78, 1.18]], 0.08, s * (DW / 2 + 0.1), YELLOW, { r: 0.12 }));
      // 바퀴통 축 받침(옆판에서 축까지 내려온 팔)
      P.push(side([[x - 0.14, R], [x + 0.14, R], [x + 0.2, 0.9], [x - 0.2, 0.9]], 0.07, s * (DW / 2 + 0.1), YELLOW_D, { r: 0.05 }));
    }
    // 바퀴통 위 덮개(물 뿌리개 관과 긁개)
    P.push(side([[x - 0.75, 1.3], [x + 0.75, 1.3], [x + 0.7, 1.46], [x - 0.7, 1.46]], DW + 0.26, 0, YELLOW_D, { bevel: 0.02 }));
    P.push(rod(new THREE.Vector3(x + 0.62 * Math.sign(x), 1.05, -0.85), new THREE.Vector3(x + 0.62 * Math.sign(x), 1.05, 0.85), 0.03, DARK2));
  }
  // 가운데 몸통(엔진·물탱크): 모서리를 깎은 옆모습
  P.push(side([[-1.0, 0.5], [1.0, 0.5], [1.05, 1.38], [0.82, 1.62], [-0.82, 1.62], [-1.05, 1.38]], 1.5, 0, YELLOW, { r: 0.1, bevel: 0.04 }));
  // 꺾이는 관절(가운데 아래)
  P.push(cylZ(0.18, 0.5, 0, 0.6, 0, DARK, 16));
  // 엔진 덮개 숨구멍(어두운 홈)
  for (let i = 0; i < 5; i++) P.push(boxG(0.06, 0.02, 1.2, -0.7 + i * 0.12, 1.625, 0, DARK2));
  // 운전대 받침·의자·손잡이
  P.push(side([[-0.55, 1.62], [0.15, 1.62], [0.15, 1.72], [-0.55, 1.72]], 1.6, 0, DARK, { bevel: 0.02 }));
  P.push(side([[-0.45, 1.72], [-0.05, 1.72], [-0.05, 1.9], [-0.3, 1.92], [-0.42, 2.45], [-0.52, 2.45]], 0.55, 0, DARK2, { r: 0.05, bevel: 0.03 }));
  P.push(rod(new THREE.Vector3(0.45, 1.62, 0), new THREE.Vector3(0.25, 2.2, 0), 0.04, DARK));
  const wheel = new THREE.TorusGeometry(0.2, 0.025, 6, 24);
  wheel.rotateY(Math.PI / 2);
  wheel.rotateZ(-0.5);
  wheel.translate(0.24, 2.22, 0);
  P.push(colorGeo(wheel, DARK));
  // 운전석 지붕(ROPS): 기둥 넷 + 둥근 지붕판
  for (const [x, z] of [[-0.62, 0.7], [-0.62, -0.7], [0.55, 0.7], [0.55, -0.7]] as const) P.push(rod(new THREE.Vector3(x, 1.62, z), new THREE.Vector3(x * 0.96, 2.9, z * 0.96), 0.045, DARK));
  P.push(plan([[-0.85, -0.85], [0.8, -0.85], [0.8, 0.85], [-0.85, 0.85]], 0.1, 2.88, YELLOW, { r: 0.18, bevel: 0.03 }));
  // 경광등
  const beacon = new THREE.CylinderGeometry(0.06, 0.08, 0.13, 12);
  beacon.translate(-0.1, 3.05, 0);
  P.push(colorGeo(beacon, ORANGE));
  // 앞뒤 전조등
  for (const s of [-1, 1]) for (const x of [-1.0, 1.0]) {
    const l = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14);
    l.rotateZ(Math.PI / 2);
    l.translate(x + Math.sign(x) * 0.03, 1.45, s * 0.55);
    P.push(colorGeo(l, LAMP));
  }
  return finish(P, 'big-roller');
}

/** 덤프트럭(앞 1축 + 뒤 2축): 길이 약 7.6 m, 폭 약 2.5 m, 높이 약 3.1 m */
export function bigDumpTruck(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [];
  const TR = 0.52;
  const TW = 0.32;
  // 차대(두 줄 긴 틀)
  for (const s of [-1, 1]) P.push(side([[-3.7, 0.72], [3.3, 0.72], [3.3, 1.02], [-3.7, 1.02]], 0.22, s * 0.48, DARK));
  // 바퀴: 앞 한 쌍, 뒤 두 축 겹바퀴
  for (const s of [-1, 1] as const) {
    P.push(...tire(TR, TW, 2.6, TR, s * 1.05, s));
    for (const x of [-1.6, -2.95]) {
      P.push(...tire(TR, TW, x, TR, s * 1.07, s));
      P.push(...tire(TR, TW, x, TR, s * 0.72, s));
    }
    // 앞바퀴 흙받이(반원 띠)
    const arc = new THREE.Shape();
    arc.absarc(0, 0, 0.66, 0, Math.PI, false);
    arc.absarc(0, 0, 0.58, Math.PI, 0, true);
    P.push(side(arc, 0.42, 0, DARK).translate(2.6, TR, s * 1.03));
    // 뒤 흙받이 판·연료 탱크(오른쪽만)
    P.push(boxG(0.03, 0.5, 0.5, -3.65, 0.75, s * 0.9, DARK));
    if (s < 0) P.push(cylZ(0.28, 1.0, 0, 0, 0, STEEL, 20).rotateY(Math.PI / 2).translate(0.9, 0.95, -1.02));
  }
  // 운전석(앞이 둥글고 앞유리가 비스듬한 옆모습)
  const cab: V2[] = [[2.05, 1.02], [3.72, 1.02], [3.8, 1.95], [3.62, 2.92], [3.4, 3.08], [2.1, 3.08], [2.05, 2.95]];
  P.push(side(cab, 2.36, 0, ORANGE, { r: 0.16, bevel: 0.05 }));
  // 앞유리(비탈면에 덧댄 어두운 판) · 옆 창
  P.push(side([[3.78, 2.0], [3.83, 2.02], [3.68, 2.86], [3.63, 2.84]], 2.0, 0, GLASS));
  for (const s of [-1, 1]) P.push(side([[2.3, 2.05], [3.45, 2.05], [3.55, 2.85], [2.32, 2.88]], 0.02, s * 1.2, GLASS, { r: 0.06 }));
  // 문 손잡이·계단·거울
  for (const s of [-1, 1]) {
    P.push(boxG(0.36, 0.06, 0.08, 2.9, 1.15, s * 1.18, DARK));
    P.push(boxG(0.5, 0.05, 0.25, 2.95, 0.62, s * 1.12, DARK));
    P.push(rod(new THREE.Vector3(3.7, 2.6, s * 1.15), new THREE.Vector3(3.9, 2.6, s * 1.38), 0.025, DARK));
    P.push(side([[3.85, 2.2], [3.97, 2.2], [3.97, 2.62], [3.85, 2.62]], 0.12, s * 1.42, DARK, { r: 0.03 }));
  }
  // 앞 범퍼·그릴·전조등
  P.push(side([[3.68, 0.72], [3.92, 0.72], [3.95, 1.05], [3.7, 1.05]], 2.44, 0, DARK, { bevel: 0.03 }));
  for (let i = 0; i < 4; i++) P.push(boxG(0.03, 0.05, 1.3, 3.81, 1.25 + i * 0.12, 0, DARK2));
  for (const s of [-1, 1]) {
    const l = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16);
    l.rotateZ(Math.PI / 2);
    l.translate(3.95, 0.92, s * 0.9);
    P.push(colorGeo(l, LAMP));
  }
  // 배기관(운전석 뒤)
  P.push(rod(new THREE.Vector3(1.95, 1.0, -1.0), new THREE.Vector3(1.95, 3.3, -1.0), 0.07, DARK2));
  // 짐칸: U 자 단면을 길이 방향으로 뽑아냄(바닥이 둥글게 꺾인 통) + 앞벽·운전석 보호 지붕 + 뒷문
  const u = new THREE.Shape();
  const hw = 1.24;
  const y0 = 1.18;
  const y1 = 2.52;
  const t = 0.08;
  const outer: V2[] = [[-hw, y1], [-hw, y0 + 0.2], [-hw + 0.2, y0], [hw - 0.2, y0], [hw, y0 + 0.2], [hw, y1]];
  const inner: V2[] = [[hw - t, y1], [hw - t, y0 + 0.22], [hw - 0.22, y0 + t], [-hw + 0.22, y0 + t], [-hw + t, y0 + 0.22], [-hw + t, y1]];
  [...outer, ...inner].forEach(([a, b], i) => (i ? u.lineTo(a, b) : u.moveTo(a, b)));
  const tub = new THREE.ExtrudeGeometry(u, { depth: 5.75, bevelEnabled: false });
  tub.rotateY(Math.PI / 2);
  tub.translate(-3.78, 0, 0);
  P.push(colorGeo(tub, 0x9a7b4f));
  // 위 테두리(둥근 관)
  for (const s of [-1, 1]) P.push(rod(new THREE.Vector3(-3.8, y1 + 0.02, s * (hw - 0.03)), new THREE.Vector3(1.98, y1 + 0.02, s * (hw - 0.03)), 0.06, 0x7d6340));
  // 옆 보강대(세로)
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) P.push(boxG(0.1, y1 - y0 - 0.15, 0.06, -3.4 + i * 1.02, (y0 + y1) / 2 + 0.05, s * (hw + 0.02), 0x7d6340));
  // 앞벽과 운전석 위로 나온 보호 지붕
  P.push(side([[1.9, y0 + 0.012], [2.0, y0 + 0.012], [2.0, 2.95], [2.75, 3.25], [2.75, 3.33], [1.9, 3.02]], 2.46, 0, 0x8a6c43));
  // 뒷문(살짝 기울어짐)
  P.push(side([[-3.86, y0 + 0.05], [-3.76, y0 + 0.05], [-3.7, y1 + 0.05], [-3.8, y1 + 0.05]], 2.5, 0, 0x7d6340));
  // 실린 자갈 더미(낮은 둥근 둔덕)
  const mound = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  mound.scale(2.55, 0.55, 1.08);
  mound.translate(-0.9, y1 - 0.3, 0);
  P.push(colorGeo(mound, 0x8f877a));
  return finish(P, 'big-dump-truck');
}

/** 무한궤도 한 짝(옆모습 둥근 고리 + 신발판 + 바퀴): 길이 L, 높이 H, 폭 W, 가운데 z */
function track(L: number, H: number, W: number, z: number, out: 1 | -1): THREE.BufferGeometry[] {
  const P: THREE.BufferGeometry[] = [];
  const r = H / 2;
  const x0 = -L / 2 + r;
  const x1 = L / 2 - r;
  // 궤도 몸통(둥근 끝)
  const s = new THREE.Shape();
  s.moveTo(x0, 0);
  s.lineTo(x1, 0);
  s.absarc(x1, r, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(x0, H);
  s.absarc(x0, r, r, Math.PI / 2, Math.PI * 1.5, false);
  P.push(side(s, W, z, DARK));
  // 신발판(돌기) — 둘레를 따라
  const per = 2 * (x1 - x0) + 2 * Math.PI * r;
  const n = Math.round(per / 0.2);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    let px: number;
    let py: number;
    let ang: number;
    if (d < x1 - x0) {
      px = x0 + d;
      py = -0.02;
      ang = 0;
    } else if ((d -= x1 - x0) < Math.PI * r) {
      const a = -Math.PI / 2 + d / r;
      px = x1 + Math.cos(a) * (r + 0.02);
      py = r + Math.sin(a) * (r + 0.02);
      ang = a + Math.PI / 2;
    } else if ((d -= Math.PI * r) < x1 - x0) {
      px = x1 - d;
      py = H + 0.02;
      ang = Math.PI;
    } else {
      d -= x1 - x0;
      const a = Math.PI / 2 + d / r;
      px = x0 + Math.cos(a) * (r + 0.02);
      py = r + Math.sin(a) * (r + 0.02);
      ang = a + Math.PI / 2;
    }
    const g = new THREE.BoxGeometry(0.07, 0.06, W + 0.04);
    g.rotateZ(ang);
    g.translate(px, py, z);
    P.push(colorGeo(g, 0x1c1d20));
  }
  // 바깥 면의 바퀴(앞 유동륜·뒤 구동륜·아래 굴림 바퀴)
  const o = z + out * (W / 2 + 0.02);
  P.push(cylZ(r * 0.82, 0.06, x1, r, o, DARK2, 24), cylZ(r * 0.82, 0.06, x0, r, o, DARK2, 24));
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BoxGeometry(0.08, r * 1.5, 0.03);
    g.rotateZ((i / 6) * Math.PI);
    g.translate(x0, r, o + out * 0.04);
    P.push(colorGeo(g, YELLOW_D));
  }
  for (let i = 0; i < 5; i++) P.push(cylZ(0.13, 0.05, x0 + 0.35 + (i * (x1 - x0 - 0.7)) / 4, 0.2, o, DARK2, 16));
  // 궤도 틀(가운데 노란 띠)
  P.push(side([[x0 - 0.1, 0.32], [x1 + 0.1, 0.32], [x1 - 0.1, H - 0.18], [x0 + 0.1, H - 0.18]], W * 0.5, z + out * 0.02, YELLOW_D, { r: 0.08 }));
  return P;
}

/** 리본(폴리라인 둘레 두께 w 의 띠) 다각형 → 옆모습으로 뽑아내기 */
function ribbon(path: V2[], half: number[], d: number, z: number, hex: number): THREE.BufferGeometry {
  const L: V2[] = [];
  const Rr: V2[] = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    const h = half[i]!;
    L.push([path[i]![0] + nx * h, path[i]![1] + ny * h]);
    Rr.push([path[i]![0] - nx * h, path[i]![1] - ny * h]);
  }
  return side([...L, ...Rr.reverse()], d, z, hex, { r: 0.08, bevel: 0.03 });
}

/** 굴착기(20톤급): 궤도 길이 약 4.4 m, 폭 약 2.8 m, 운전석 높이 약 3 m, 붐을 들어 앞을 파는 자세 */
export function bigExcavator(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [];
  // 아래(궤도 둘 + 가운데 몸통)
  P.push(...track(4.4, 0.92, 0.6, 1.1, 1), ...track(4.4, 0.92, 0.6, -1.1, -1));
  P.push(side([[-1.15, 0.38], [1.15, 0.38], [0.95, 0.95], [-0.95, 0.95]], 1.6, 0, DARK2, { r: 0.08 }));
  // 도는 받침(선회 베어링)
  const ring = new THREE.CylinderGeometry(0.95, 1.0, 0.16, 32);
  ring.translate(0, 1.03, 0);
  P.push(colorGeo(ring, DARK));
  // 윗몸 바닥판: 뒤가 둥근 평면(평형추 쪽 반지름 1.4)
  const deck = new THREE.Shape();
  deck.moveTo(1.6, 1.32);
  deck.lineTo(-0.55, 1.32);
  deck.absarc(-0.55, 0, 1.32, Math.PI / 2, Math.PI * 1.5, false);
  deck.lineTo(1.6, -1.32);
  deck.lineTo(1.6, 1.32);
  P.push(plan(deck, 0.24, 1.11, DARK));
  // 엔진실(뒤 둥근 몸통) — 평면 윤곽을 세운다
  const house = new THREE.Shape();
  house.moveTo(-0.3, 1.3);
  house.lineTo(-0.55, 1.3);
  house.absarc(-0.55, 0, 1.3, Math.PI / 2, Math.PI * 1.5, false);
  house.lineTo(-0.3, -1.3);
  house.lineTo(-0.3, 1.3);
  P.push(plan(house, 0.95, 1.35, YELLOW, { bevel: 0.05 }));
  // 평형추(아래 둥근 어두운 띠)
  const cw = new THREE.Shape();
  cw.moveTo(-0.55, 1.34);
  cw.absarc(-0.55, 0, 1.34, Math.PI / 2, Math.PI * 1.5, false);
  cw.lineTo(-0.55, -1.0);
  cw.absarc(-0.55, 0, 1.0, Math.PI * 1.5, Math.PI / 2, true);
  P.push(plan(cw, 0.42, 1.36, DARK2, { bevel: 0.03 }));
  // 엔진 덮개 숨구멍
  for (let i = 0; i < 6; i++) P.push(boxG(0.08, 0.02, 1.4, -1.45 + i * 0.16, 2.31, 0, DARK2));
  // 오른쪽 앞 공구함·연료 탱크(모서리 둥근 덩어리)
  P.push(side([[-0.3, 1.35], [1.55, 1.35], [1.55, 2.0], [1.35, 2.2], [-0.3, 2.2]], 1.1, -0.72, YELLOW, { r: 0.08, bevel: 0.04 }));
  // 운전석(왼쪽 앞): 앞이 비스듬한 옆모습 + 유리 창
  const cabPts: V2[] = [[-0.45, 1.35], [1.42, 1.35], [1.5, 2.15], [1.36, 3.0], [1.22, 3.08], [-0.4, 3.08], [-0.45, 2.98]];
  P.push(side(cabPts, 1.0, 0.75, YELLOW, { r: 0.1, bevel: 0.04 }));
  P.push(side([[-0.28, 1.98], [1.2, 1.98], [1.3, 2.92], [-0.26, 2.94]], 0.02, 1.265, GLASS, { r: 0.07 }));
  P.push(side([[-0.28, 1.98], [1.2, 1.98], [1.3, 2.92], [-0.26, 2.94]], 0.02, 0.235, GLASS, { r: 0.07 }));
  P.push(side([[1.49, 1.6], [1.53, 1.62], [1.4, 2.95], [1.36, 2.93]], 0.86, 0.75, GLASS));
  // 손잡이·거울·배기관
  P.push(rod(new THREE.Vector3(-0.2, 2.3, 1.3), new THREE.Vector3(-0.2, 3.25, 1.3), 0.03, DARK));
  P.push(rod(new THREE.Vector3(-1.3, 2.3, -0.5), new THREE.Vector3(-1.3, 2.75, -0.5), 0.06, DARK2));
  // 붐(굽은 팔): 발 F → 무릎 K → 끝 A.  팔(암): A → B.  버킷은 B 에서
  const F: V2 = [1.35, 1.75];
  const K: V2 = [F[0] + 3.5 * Math.cos(1.13), F[1] + 3.5 * Math.sin(1.13)];
  const A: V2 = [K[0] + 2.4 * Math.cos(0.62), K[1] + 2.4 * Math.sin(0.62)];
  const B: V2 = [A[0] - 0.22, A[1] - 2.9];
  const zb = -0.2;
  P.push(ribbon([F, [(F[0] + K[0]) / 2, (F[1] + K[1]) / 2], K, [(K[0] + A[0]) / 2, (K[1] + A[1]) / 2], A], [0.34, 0.42, 0.45, 0.36, 0.28], 0.56, zb, YELLOW));
  // 붐 발 받침(덩어리)
  P.push(side([[0.9, 1.35], [1.62, 1.35], [1.62, 2.1], [1.2, 2.2], [0.9, 1.9]], 0.8, zb, YELLOW_D, { r: 0.06 }));
  // 암(위쪽 끝이 A 위로 조금 나온다)
  const Atop: V2 = [A[0] + 0.12, A[1] + 0.55];
  P.push(ribbon([Atop, A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], B], [0.26, 0.3, 0.24, 0.18], 0.42, zb, YELLOW));
  // 핀(관절) 마디
  for (const p of [F, K, A, B]) P.push(cylZ(0.12, 0.7, p[0], p[1], zb, DARK, 14));
  // 유압 실린더: 붐 둘(양옆), 암 하나(붐 위), 버킷 하나(암 뒤)
  const v = (p: V2, z: number): THREE.Vector3 => new THREE.Vector3(p[0], p[1], z);
  const lerp2 = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const s of [-1, 1]) {
    const a0 = v([1.25, 1.55], zb + s * 0.36);
    const a1 = v(lerp2(F, K, 0.62), zb + s * 0.36);
    const mid = a0.clone().lerp(a1, 0.55);
    P.push(rod(a0, mid, 0.11, YELLOW_D), rod(mid, a1, 0.055, CHROME));
  }
  {
    const a0 = v([K[0] - 0.2, K[1] + 0.45], zb);
    const a1 = v([Atop[0] - 0.05, Atop[1] - 0.05], zb);
    const mid = a0.clone().lerp(a1, 0.58);
    P.push(rod(a0, mid, 0.1, YELLOW_D), rod(mid, a1, 0.05, CHROME));
  }
  {
    const a0 = v([Atop[0] - 0.15, Atop[1] - 0.35], zb);
    const a1 = v([B[0] - 0.35, B[1] + 0.35], zb);
    const mid = a0.clone().lerp(a1, 0.6);
    P.push(rod(a0, mid, 0.085, YELLOW_D), rod(mid, a1, 0.045, CHROME));
  }
  // 버킷: 뒤가 둥근 국자 모양 옆판 둘 + 둥근 바닥판 + 이빨
  const bk = new THREE.Shape();
  const bx = B[0];
  const by = B[1];
  bk.moveTo(bx - 0.25, by + 0.15);
  bk.lineTo(bx + 0.25, by + 0.1);
  bk.quadraticCurveTo(bx + 0.75, by - 0.45, bx + 0.25, by - 1.05);
  bk.lineTo(bx - 0.55, by - 1.0);
  bk.quadraticCurveTo(bx - 0.3, by - 0.45, bx - 0.25, by + 0.15);
  for (const s of [-1, 1]) P.push(side(bk, 0.05, zb + s * 0.55, YELLOW_D));
  const shell: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    // 등판 곡선(위 → 아래 끝)
    const x = (1 - t) * (1 - t) * (bx + 0.25) + 2 * (1 - t) * t * (bx + 0.75) + t * t * (bx + 0.25);
    const y = (1 - t) * (1 - t) * (by + 0.1) + 2 * (1 - t) * t * (by - 0.45) + t * t * (by - 1.05);
    shell.push(new THREE.Vector3(x, y, 0));
  }
  shell.push(new THREE.Vector3(bx - 0.55, by - 1.0, 0));
  for (let i = 0; i < shell.length - 1; i++) {
    const a = shell[i]!;
    const b = shell[i + 1]!;
    const d = b.clone().sub(a);
    const g = new THREE.BoxGeometry(d.length() + 0.02, 0.05, 1.1);
    g.rotateZ(Math.atan2(d.y, d.x));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, zb);
    P.push(colorGeo(g, YELLOW_D));
  }
  for (let i = 0; i < 5; i++) {
    const tooth = new THREE.ConeGeometry(0.06, 0.22, 4);
    tooth.rotateZ(Math.PI / 2 + 0.06);
    tooth.translate(bx - 0.62, by - 1.0, zb - 0.44 + i * 0.22);
    P.push(colorGeo(tooth, DARK2));
  }
  return finish(P, 'big-excavator');
}
