// 161 방아쇠 분무기 — 병 위에 돌려 끼운 분무 머리. 방아쇠(지레)가 옆으로 누운 피스톤 펌프를 밀어 물을 내보내고,
// 놓으면 펌프 방 속 용수철이 피스톤을 되민다. 넓어진 펌프 방으로는 바깥 공기가 병 속 물을 밀어 올린다.
// 설계표 docs/modern100-sheets/161.md 「업그레이드 결과」 · 식은 kit/k161.ts.
// 좌표: x 오른쪽 = 노즐 쪽, y 위, 자르는 면 z = 0(속 보기에서는 z > 0 쪽 껍데기를 잘라 낸다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber, steel } from '../../models/materials';
import { creased, extrude, lathe, merge, mesh, polygonFace, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k161';

const PURPLE = 0x7a4fd0;
const AIR = 0x22a862;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 큰 치수 ─────────────
const OUT_Y = 2.68; //   노즐로 가는 관의 높이
/** 병 몸통을 실물 비율(지름의 약 1.8배 높이)로 늘린 길이 — 병 바닥은 y = 0.18 − DROP */
const DROP = 0.7;
/** 분무기 전체를 전시 범위에 맞추는 배율(1칸 ≈ 실물 6.2cm × 배율 앞의 치수) */
const SCALE = 0.9;
const LEVEL = 0.66; //   병 속 물의 높이
const PITCH = 0.07; //   병목 나사산 간격
const SHELL_W = 0.25; // 머리 덮개 반너비(z)
const SHELL_T = 0.03;

// 얇은 면을 앞뒤로 겹쳐 그리는 순서(z)
const Z_CUT = 0.001;
const Z_WATER = 0.004;
const Z_DOT = 0.014;

// ═════════════ 모양 도구 ═════════════

/** LatheGeometry 는 x = r sin φ, z = r cos φ → φ 90°~270° 가 뒤쪽(z ≤ 0) 반 */
const turn = (p: V2[], half: boolean, segs = 64): THREE.BufferGeometry =>
  half ? lathe(p, segs / 2, Math.PI / 2, Math.PI) : lathe(p, segs);

/** 축이 x 인 회전체: 단면 (r, x), 축 높이 y */
function turnX(p: V2[], half: boolean, y: number, segs = 64): THREE.BufferGeometry {
  const g = turn(p, half, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** 바깥 반지름 rows 의 둘레에 세로 골을 낸 회전체(뚜껑·노즐의 미끄럼 막이) */
function ribbed(p: V2[], rRib: number, ribs: number, depth: number, half: boolean): THREE.BufferGeometry {
  const per = 8;
  const segs = (half ? ribs / 2 : ribs) * per;
  const g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), segs, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i <= segs; i++) {
    const k = i % per;
    const dip = k === 0 ? 1 : k === 1 || k === per - 1 ? 0.7 : 0;
    for (let j = 0; j < p.length; j++) {
      if (Math.abs(p[j]![0] - rRib) > 1e-6) continue;
      const n = i * p.length + j;
      const s = (rRib - depth * dip) / rRib;
      pos.setX(n, pos.getX(n) * s);
      pos.setZ(n, pos.getZ(n) * s);
    }
  }
  return creased(g, 30);
}

/** 단면 (r, y) 을 자른 면의 왼쪽·오른쪽 도형으로 */
const faceR = (p: V2[]): THREE.BufferGeometry => polygonFace(p);
const faceL = (p: V2[]): THREE.BufferGeometry => polygonFace(p.map(([r, y]) => [-r, y] as V2).reverse());
/** 축이 x 인 단면 (r, x) 의 위·아래 도형 */
const faceUp = (p: V2[], y: number): THREE.BufferGeometry => polygonFace(p.map(([r, x]) => [x, y + r] as V2).reverse());
const faceDn = (p: V2[], y: number): THREE.BufferGeometry => polygonFace(p.map(([r, x]) => [x, y - r] as V2));
const rect = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 모서리마다 반지름을 준 다각형(반시계) → 촘촘한 점 */
function roundPoly(pts: [number, number, number][], n = 10): V2[] {
  const out: V2[] = [];
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const [x, y, r] = pts[i]!;
    const a = pts[(i + N - 1) % N]!;
    const b = pts[(i + 1) % N]!;
    const la = Math.hypot(a[0] - x, a[1] - y);
    const lb = Math.hypot(b[0] - x, b[1] - y);
    const ua: V2 = [(a[0] - x) / la, (a[1] - y) / la];
    const ub: V2 = [(b[0] - x) / lb, (b[1] - y) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2;
    const d = r / Math.tan(half);
    const bis: V2 = [ua[0] + ub[0], ua[1] + ub[1]];
    const bl = Math.hypot(bis[0], bis[1]);
    const c: V2 = [x + (bis[0] / bl) * (r / Math.sin(half)), y + (bis[1] / bl) * (r / Math.sin(half))];
    const a0 = Math.atan2(y + ua[1] * d - c[1], x + ua[0] * d - c[0]);
    let da = Math.atan2(y + ub[1] * d - c[1], x + ub[0] * d - c[0]) - a0;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= n; k++) out.push([c[0] + r * Math.cos(a0 + (da * k) / n), c[1] + r * Math.sin(a0 + (da * k) / n)]);
  }
  return out;
}

/** 반시계 윤곽을 안쪽으로 d 만큼 */
function inset(o: V2[], d: number): V2[] {
  const n = o.length;
  return o.map(([x, y], i) => {
    const a = o[(i + n - 1) % n]!;
    const b = o[(i + 1) % n]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    return [x - (ty / l) * d, y + (tx / l) * d] as V2;
  });
}

/** 속이 빈 껍데기의 뒤쪽 반(z ≤ 0): 옆 모서리를 둥글린 바깥 면 + 안쪽 면 + z = 0 의 테 */
function shellHalf(o: V2[], w: number, t: number, round: number): THREE.BufferGeometry {
  const rings: [number, number][] = [];
  const arc = (r: number, base: number, zTop: number, rev: boolean): void => {
    const a: [number, number][] = [];
    for (let k = 0; k <= 7; k++) {
      const th = (Math.PI / 2) * (k / 7);
      a.push([base + r * (1 - Math.cos(th)), zTop + r - r * Math.sin(th)]);
    }
    rings.push(...(rev ? a.reverse() : a));
  };
  rings.push([0, 0]);
  arc(round, 0, -w, false);
  const mid = rings.length;
  arc(round - t, t, -w + t, true);
  rings.push([t, 0]);
  const loops = rings.map(([d, z]) => ({ p: inset(o, d), z }));
  const pos: number[] = [];
  const tri = (a: V2, az: number, b: V2, bz: number, c: V2, cz: number): void => {
    pos.push(a[0], a[1], az, b[0], b[1], bz, c[0], c[1], cz);
  };
  const n = o.length;
  for (let k = 0; k < loops.length; k++) {
    if (k === mid - 1) continue; // 옆 판은 아래에서 막는다
    const A = loops[k]!;
    const B = loops[(k + 1) % loops.length]!;
    for (let m = 0; m < n; m++) {
      const m1 = (m + 1) % n;
      tri(A.p[m]!, A.z, B.p[m1]!, B.z, A.p[m1]!, A.z);
      tri(A.p[m]!, A.z, B.p[m]!, B.z, B.p[m1]!, B.z);
    }
  }
  for (const [L, front] of [[loops[mid - 1]!, false], [loops[mid]!, true]] as const) {
    for (const f of THREE.ShapeUtils.triangulateShape(L.p.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
      const [a, b, c] = [L.p[f[0]!]!, L.p[f[1]!]!, L.p[f[2]!]!];
      const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      if (ccw === front) tri(a, L.z, b, L.z, c, L.z);
      else tri(a, L.z, c, L.z, b, L.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 40);
}

/** z 를 뒤집은 짝(면 방향도 바로잡음) */
function mirrorZ(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  for (const name of ['position', 'normal'] as const) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i += 3) {
      const [bx, by, bz] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
      a.setXYZ(i, a.getX(i), a.getY(i), -a.getZ(i));
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), -a.getZ(i + 2));
      a.setXYZ(i + 2, bx, by, -bz);
    }
  }
  return g;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 표시용(검사·그림자에서 빼는) 물체로 */
function asFlow<O extends THREE.Object3D>(o: O, kind: 'flow' | 'arrow' = 'flow'): O {
  o.traverse((c) => {
    c.castShadow = false;
    c.userData.noAO = true;
  });
  setMM(o, { kind });
  return o;
}

/** 화살표: 끝(뾰족한 곳)이 원점, 로컬 −y 로 향함 */
function arrowGeo(len: number, r: number): THREE.BufferGeometry {
  const h = Math.min(len * 0.5, r * 4.2);
  return lathe([[0, 0], [r * 2.3, h], [r, h], [r, len], [0, len]], 24);
}

// ═════════════ 부품 단면 ═════════════

/** 병(바깥 → 안쪽 닫힌 고리). shift: 나사산 자리(반대쪽 단면은 반 칸 어긋난다) */
function bottleProfile(shift: number): V2[] {
  const foot: V2[] = [[0, 0.212], [0.38, 0.205], [0.43, 0.182], [0.52, 0.18], [0.555, 0.19], [0.577, 0.215], [0.582, 0.25], [0.582, 0.315], [0.568, 0.335]];
  const p: V2[] = [...foot.map(([r, y]) => [r, y - DROP] as V2), [0.568, 0.9], [0.582, 0.92], [0.582, 0.98]];
  for (let k = 1; k <= 14; k++) {
    const a = (Math.PI / 2) * (k / 14);
    p.push([0.255 + 0.327 * Math.cos(a), 0.98 + 0.29 * Math.sin(a)]);
  }
  p.push([0.24, 1.285], [0.24, 1.36]);
  for (let y = 1.4 + shift; y < 1.555; y += PITCH) p.push([0.24, y - 0.02], [0.262, y - 0.008], [0.262, y + 0.008], [0.24, y + 0.02]);
  p.push([0.24, 1.585], [0.195, 1.585], [0.195, 1.27]);
  for (let k = 14; k >= 0; k--) {
    const a = (Math.PI / 2) * (k / 14);
    p.push([0.225 + 0.325 * Math.cos(a), 0.975 + 0.265 * Math.sin(a)]);
  }
  p.push([0.55, 0.26 - DROP], [0.535, 0.232 - DROP], [0.5, 0.222 - DROP], [0, 0.242 - DROP]);
  return p;
}

/** 돌려 끼우는 뚜껑(안쪽 나사산이 병목 나사산 사이에 든다) */
function collarProfile(shift: number): V2[] {
  const p: V2[] = [[0.27, 1.335], [0.322, 1.335], [0.335, 1.35], [0.335, 1.63], [0.315, 1.665], [0.29, 1.68], [0.205, 1.68], [0.205, 1.6305], [0.27, 1.6305]];
  for (let y = 1.4 + 3 * PITCH + shift - PITCH / 2; y > 1.36; y -= PITCH) {
    if (y > 1.6) continue;
    p.push([0.27, y + 0.016], [0.249, y + 0.005], [0.249, y - 0.005], [0.27, y - 0.016]);
  }
  return p;
}

/** 물길의 반너비(아래에서 위로) — 기둥 속 구멍이자 물 그림의 윤곽 */
const CHANNEL: V2[] = [
  [K.SEAT_R, 1.72],
  [K.SEAT_R, K.SEAT_IN],
  [0.085, K.SEAT_IN + 0.015],
  [0.085, 1.915],
  [K.SEAT_R, 1.93],
  [K.SEAT_R, K.SEAT_OUT],
  [0.085, K.SEAT_OUT + 0.015],
  [0.085, 2.73]
];
/** 밸브 기둥 + 병목에 얹히는 받침 테 */
const COLUMN: V2[] = [[0.052, 1.6], [0.235, 1.6], [0.235, 1.63], [0.13, 1.63], [0.13, 2.75], [0.11, 2.78], [0, 2.78], [0, 2.73], ...[...CHANNEL].reverse(), [0.052, 1.72], [0.052, 1.6]];
/** 펌프 통 (r, x): 왼쪽 끝은 기둥에 박힌 가는 물길 관, 오른쪽은 열림 */
const BARREL: V2[] = [[0.05, 0.1], [0.085, 0.1], [0.085, 0.2], [0.185, 0.2], [0.2, 0.215], [0.2, 0.62], [0.218, 0.628], [0.218, 0.672], [0.21, K.PUMP_X1], [0.158, K.PUMP_X1], [K.PUMP_R, 0.672], [K.PUMP_R, K.PUMP_X0], [0.05, K.PUMP_X0], [0.05, 0.1]];
const OUT_PIPE: V2[] = [[0.04, 0.1], [0.072, 0.1], [0.072, 1.1], [0.04, 1.1], [0.04, 0.1]];
const NOZZLE: V2[] = [[0.076, 1.03], [0.125, 1.03], [0.142, 1.045], [0.142, 1.165], [0.122, 1.195], [0.07, 1.21], [0.05, 1.2], [0.013, 1.196], [0.013, 1.15], [0.04, 1.112], [0.076, 1.112], [0.076, 1.03]];
const TUBE_Y0 = 0.3 - DROP;
const TUBE: V2[] = [[0.035, TUBE_Y0], [0.05, TUBE_Y0], [0.05, 1.715], [0.035, 1.715], [0.035, TUBE_Y0]];

/** 머리 덮개의 옆모습 */
const SHELL = roundPoly([
  [-0.27, 1.695, 0.09],
  [0.23, 1.695, 0.09],
  [0.23, 2.53, 0.07],
  [1.02, 2.53, 0.09],
  [1.02, 2.8, 0.09],
  [0.72, 2.9, 0.8],
  [-0.08, 2.93, 0.4],
  [-0.38, 2.66, 0.28],
  [-0.25, 2.3, 0.3]
]);

/** 방아쇠 옆모습(축이 원점, 곧게 내려온 자세) */
function triggerShape(): THREE.Shape {
  const ctrl: V2[] = [[-0.062, 0.02], [-0.05, -0.1], [-0.008, -0.2], [0, -0.32], [0.002, -0.46], [0.03, -0.62], [0.078, -0.755], [0.135, -0.79], [0.17, -0.75], [0.135, -0.65], [0.104, -0.52], [0.1, -0.36], [0.112, -0.2], [0.1, -0.06], [0.06, 0.04], [0, 0.066]];
  const c = new THREE.CatmullRomCurve3(ctrl.map(([x, y]) => v3(x, y, 0)), true, 'centripetal');
  const pts = c.getPoints(96).slice(0, -1);
  return shapeFrom(pts.map((p) => [p.x, p.y] as V2));
}

// ═════════════ 흐름의 점 ═════════════

interface Track {
  mesh: THREE.InstancedMesh;
  /** s: 흐른 거리(칸) · ballY: 길에 있는 구슬의 중심 높이(점이 구슬에 파묻히지 않게 그만큼 줄인다)
   *  · sealX: 펌프 통 안에서 피스톤 뒤쪽 끝(그보다 안쪽의 공기 점은 피스톤이 차지한 자리라 숨긴다) */
  set(s: number, ballY?: number, sealX?: number): void;
}
const M4 = new THREE.Matrix4();
/** 꺾은선 길을 따라 같은 간격으로 흐르는 점들. 양 끝에서는 작아지며 들어오고 나간다 */
function track(name: string, pts: V2[], gap: number, r: number, color: number): Track {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const len = acc[acc.length - 1]!;
  const n = Math.floor(len / gap) + 1;
  const im = asFlow(named(new THREE.InstancedMesh(new THREE.SphereGeometry(r, 16, 12), glow(color, 0.35), n), name));
  im.frustumCulled = false;
  return {
    mesh: im,
    set(s: number, ballY = -9, sealX = -9): void {
      const off = K.mod(s, gap);
      for (let i = 0; i < n; i++) {
        const d = off + i * gap;
        let k = 0;
        while (k < pts.length - 2 && d > acc[k + 1]!) k++;
        const f = Math.min(1, (d - acc[k]!) / (acc[k + 1]! - acc[k]!));
        const x = pts[k]![0] + (pts[k + 1]![0] - pts[k]![0]) * f;
        const y = pts[k]![1] + (pts[k + 1]![1] - pts[k]![1]) * f;
        const room = (Math.sqrt(x * x + (y - ballY) ** 2 + Z_DOT * Z_DOT) - K.BALL_R) / r;
        const seal = y > K.PUMP_Y - K.PUMP_R && y < K.PUMP_Y ? (x - sealX) / r : 1;
        const sc = d >= len ? 0.0001 : Math.max(0.0001, Math.min(1, d / 0.05, (len - d) / 0.05, room, seal));
        M4.makeScale(sc, sc, sc);
        M4.setPosition(x, y, Z_DOT);
        im.setMatrixAt(i, M4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  };
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
  /** 물이 뿜어질 때만 */
  mist?: boolean;
}

export default function buildD161(): ModernModel {
  const root = new THREE.Group();
  root.add(floorStand(2.0, 1.4));
  // 아래 좌표는 모두 분무기 묶음 g 안의 것이다. 병 바닥(0.18 − DROP)이 받침 윗면 0.18 에 놓인다
  const g = named(new THREE.Group(), 'sprayer');
  g.scale.setScalar(SCALE);
  g.position.y = 0.18 - (0.18 - DROP) * SCALE;
  root.add(g);

  // ───────────── 재질: 흰 병·머리 + 주황 방아쇠·노즐, 속 부품은 저마다 다른 색 ─────────────
  const matBottle = plastic(0xd7e6ea, { roughness: 0.32, grain: false });
  const matShell = plastic(0xf1f4f6, { roughness: 0.38, grain: false });
  const matCore = plastic(0xb9c6cf, { roughness: 0.45, grain: false });
  const matTube = plastic(0xe9eff2, { roughness: 0.3, grain: false });
  const matTrigger = paint(0xf08c1e, { roughness: 0.4, metalness: 0 });
  const matPiston = plastic(0x3f4a9a, { roughness: 0.42, grain: false });
  const matBall = paint(0xe0392e, { roughness: 0.22, metalness: 0.1 });
  const matCut = plastic(0xf2c79b, { roughness: 0.75, grain: false });
  const matPool = plastic(0xa8dbf5, { roughness: 0.25, grain: false });
  const matWater = plastic(0x6bbdf0, { roughness: 0.35, grain: false });
  const matAirWay = plastic(0xe4f5ea, { roughness: 0.6, grain: false });

  // 겉모습용(통째)과 속 보기용(뒤쪽 반 + 자른 면)
  const fullG = named(new THREE.Group(), 'wholeG');
  const cutG = named(new THREE.Group(), 'cutG');
  g.add(fullG, cutG);
  setMM(fullG, { kind: 'block' });
  setMM(cutG, { kind: 'block' });
  const cutFace = (name: string, geos: THREE.BufferGeometry[], z = Z_CUT): void => {
    const m = named(mesh(merge(geos).translate(0, 0, z), matCut), name);
    m.castShadow = false;
    cutG.add(m);
  };

  // ───────────── 병 ─────────────
  fullG.add(named(mesh(turn(bottleProfile(0), false, 96), matBottle), 'bottle'));
  cutG.add(named(mesh(turn(bottleProfile(0), true, 96), matBottle), 'bottleHalf'));
  cutFace('bottleCut', [faceR(bottleProfile(0)), faceL(bottleProfile(PITCH / 2))]);
  {
    // 상표 자리: 색 띠와 물방울 그림
    const band = lathe([[0.566, -0.26], [0.5735, -0.26], [0.5735, 0.8], [0.566, 0.8], [0.566, -0.26]], 72);
    fullG.add(named(mesh(band, plastic(0x4fb3a5, { roughness: 0.5, grain: false })), 'label'));
    const drop: V2[] = [];
    for (let k = 0; k <= 24; k++) {
      const a = (-215 + (250 * k) / 24) * K.DEG;
      drop.push([0.15 * Math.cos(a), 0.19 + 0.15 * Math.sin(a)]);
    }
    drop.push([0, 0.535]);
    // 병의 둥근 면을 따라 휜 얇은 그림: 가운데(0, 0.24)에서 윤곽까지 고리로 잘게 나눈다
    const rings = 10;
    const at = (k: number, m: number): THREE.Vector3 => {
      const [dx, dy] = drop[m % drop.length]!;
      const x = (dx * k) / rings;
      return v3(x, 0.24 + ((dy - 0.24) * k) / rings, Math.sqrt(0.577 * 0.577 - x * x));
    };
    const tri: THREE.Vector3[] = [];
    for (let k = 0; k < rings; k++) {
      for (let m = 0; m < drop.length; m++) {
        tri.push(at(k, m), at(k + 1, m), at(k + 1, m + 1));
        if (k > 0) tri.push(at(k, m), at(k + 1, m + 1), at(k, m + 1));
      }
    }
    const dg = creased(new THREE.BufferGeometry().setFromPoints(tri), 40);
    dg.rotateY(24 * K.DEG);
    fullG.add(named(mesh(dg, plastic(0xffffff, { roughness: 0.4, grain: false })), 'labelDrop'));
  }

  // ───────────── 돌려 끼우는 뚜껑 + 고무 고리 ─────────────
  fullG.add(named(mesh(ribbed(collarProfile(0), 0.335, 36, 0.012, false), matShell), 'collar'));
  cutG.add(named(mesh(ribbed(collarProfile(0), 0.335, 36, 0.012, true), matShell), 'collarHalf'));
  cutFace('collarCut', [faceR(collarProfile(0)), faceL(collarProfile(PITCH / 2))]);
  {
    const ring: V2[] = [[0.196, 1.585], [0.238, 1.585], [0.238, 1.6], [0.196, 1.6], [0.196, 1.585]];
    cutG.add(named(mesh(merge([turn(ring, true), faceR(ring).translate(0, 0, 0.002), faceL(ring).translate(0, 0, 0.002)]), rubber()), 'gasket'));
  }

  // ───────────── 머리: 덮개 + 방아쇠 축 귀 ─────────────
  const half = shellHalf(SHELL, SHELL_W, SHELL_T, 0.075);
  const lug = (z: number): THREE.BufferGeometry => extrude(stadiumShape(K.PX, 2.57, K.PX, K.PY, 0.068), 0.032, 0.006, 20, 2).translate(0, 0, z);
  fullG.add(named(mesh(merge([half.clone(), mirrorZ(half), lug(-0.135), lug(0.135)]), matShell), 'shell'));
  cutG.add(named(mesh(merge([half, lug(-0.135)]), matShell), 'shellHalf'));
  {
    const ring = shapeFrom(SHELL);
    ring.holes.push(new THREE.Path(inset(SHELL, SHELL_T).map(([x, y]) => new THREE.Vector2(x, y))));
    cutFace('shellCut', [new THREE.ShapeGeometry(ring)], Z_CUT - 0.0005);
  }
  const pin = lathe([[0, -0.165], [0.034, -0.165], [0.04, -0.158], [0.04, -0.152], [0.024, -0.151], [0.024, 0.151], [0.04, 0.152], [0.04, 0.158], [0.034, 0.165], [0, 0.165]], 32);
  pin.rotateX(Math.PI / 2);
  pin.translate(K.PX, K.PY, 0);
  g.add(named(mesh(pin, steel()), 'triggerPin'));

  // ───────────── 펌프 몸통: 밸브 기둥 · 펌프 통 · 나가는 관 · 공기 길 ─────────────
  const duct = (z0: number, z1: number): THREE.BufferGeometry[] => {
    const a = extrude(shapeFrom([[0.13, 1.63], [0.197, 1.63], [0.197, 1.835], [0.57, 1.835], [0.59, 1.86], [0.59, 1.94], [0.13, 1.94]]), z1 - z0, 0.006, 8, 2);
    a.translate(0, 0, (z0 + z1) / 2);
    return [a];
  };
  fullG.add(named(mesh(merge([turnX(BARREL, false, K.PUMP_Y), ...duct(-0.05, 0.05)]), matCore), 'barrel'));
  fullG.add(named(mesh(turn([[0, 1.6], [0.235, 1.6], [0.235, 1.63], [0.2, 1.63], [0.2, 1.71], [0, 1.71]], false), matCore), 'neckSeat'));
  cutG.add(named(mesh(merge([turn(COLUMN, true), turnX(BARREL, true, K.PUMP_Y), turnX(OUT_PIPE, true, OUT_Y), ...duct(-0.05, 0)]), matCore), 'core'));
  cutFace('coreCut', [
    faceR(COLUMN),
    faceL(COLUMN),
    faceUp(BARREL, K.PUMP_Y),
    faceDn(BARREL, K.PUMP_Y),
    faceUp(OUT_PIPE, OUT_Y),
    faceDn(OUT_PIPE, OUT_Y),
    polygonFace([[0.13, 1.6], [0.197, 1.6], [0.197, 1.7], [0.21, 1.72], [0.21, 1.835], [0.57, 1.835], [0.59, 1.86], [0.59, 1.93], [0.13, 1.93]])
  ]);
  // 구슬이 너무 높이 뜨지 않게 하는 멈춤 턱(왼쪽 벽)
  cutFace('stops', [polygonFace(rect(-0.09, 1.893, -0.035, 1.925)), polygonFace(rect(-0.09, 2.593, -0.035, 2.625))], Z_WATER + 0.002);

  // ───────────── 노즐 ─────────────
  const nozzle = (h: boolean): THREE.BufferGeometry => ribbed(NOZZLE, 0.142, 20, 0.012, h).rotateZ(-Math.PI / 2).translate(0, OUT_Y, 0);
  fullG.add(named(mesh(nozzle(false), matTrigger), 'nozzle'));
  cutG.add(named(mesh(nozzle(true), matTrigger), 'nozzleHalf'));
  cutFace('nozzleCut', [faceUp(NOZZLE, OUT_Y), faceDn(NOZZLE, OUT_Y)]);

  // ───────────── 빨대 관 ─────────────
  cutG.add(named(mesh(turn(TUBE, true, 40), matTube), 'dipTube'));
  cutFace('tubeCut', [faceR(TUBE), faceL(TUBE)], Z_WATER);

  // ───────────── 물(병 속 · 물길) 과 공기 길 ─────────────
  const waterG = named(new THREE.Group(), 'waterG');
  {
    const inner: V2[] = [[0, 0.243 - DROP], [0.5, 0.224 - DROP], [0.534, 0.234 - DROP], [0.548, 0.262 - DROP], [0.548, LEVEL], [0, LEVEL]];
    waterG.add(named(mesh(merge([turn(inner, true, 72), faceR(inner), faceL(inner)]).translate(0, 0, 0.0005), matPool), 'pool'));
    const c: V2[] = [...CHANNEL, ...[...CHANNEL].reverse().map(([r, y]) => [-r, y] as V2)];
    const way = [
      polygonFace(rect(-0.035, TUBE_Y0, 0.035, 1.722)),
      polygonFace(c),
      polygonFace(rect(0.03, K.PUMP_Y - 0.05, K.PUMP_X0 + 0.001, K.PUMP_Y + 0.05)),
      polygonFace([[0.06, OUT_Y - 0.04], [1.112, OUT_Y - 0.04], [1.15, OUT_Y - 0.013], [1.196, OUT_Y - 0.013], [1.196, OUT_Y + 0.013], [1.15, OUT_Y + 0.013], [1.112, OUT_Y + 0.04], [0.06, OUT_Y + 0.04]])
    ];
    waterG.add(named(mesh(merge(way).translate(0, 0, Z_WATER), matWater), 'waterWay'));
    const air = [polygonFace(rect(0.522, 1.852, 0.558, K.PUMP_Y - K.PUMP_R + 0.001)), polygonFace(rect(0.147, 1.852, 0.54, 1.888)), polygonFace(rect(0.147, 1.585, 0.183, 1.87))];
    waterG.add(named(mesh(merge(air).translate(0, 0, Z_WATER), matAirWay), 'airWay'));
  }
  /** 펌프 방의 물: 왼쪽 끝이 원점인 너비 1 의 판(피스톤 앞면까지 늘린다) */
  const pumpWater = named(mesh(polygonFace(rect(0, K.PUMP_Y - K.PUMP_R, 1, K.PUMP_Y + K.PUMP_R)), matWater), 'pumpWater');
  pumpWater.position.set(K.PUMP_X0, 0, Z_WATER);
  waterG.add(pumpWater);
  asFlow(waterG);
  g.add(waterG);

  // ───────────── 구슬 둘 ─────────────
  const ballGeo = new THREE.SphereGeometry(K.BALL_R, 40, 28);
  const inletBall = named(mesh(ballGeo, matBall), 'inletBall');
  const outletBall = named(mesh(ballGeo.clone(), matBall), 'outletBall');
  g.add(inletBall, outletBall);

  // ───────────── 피스톤(끝판이 원점, 왼쪽이 물 쪽) + 되돌림 용수철 ─────────────
  const pistonG = named(new THREE.Group(), 'pistonG');
  {
    const body: V2[] = [
      [0, -0.4], [0.12, -0.4], [0.147, -0.392], [0.149, -0.375], [0.128, -0.36], [0.128, -0.325], [0.149, -0.312], [0.149, -0.29], [0.135, -0.28],
      [0.06, -0.272], [0.045, -0.255], [0.045, -0.05], [0.07, -0.036], [0.07, -0.01], [0.062, 0], [0, 0]
    ];
    pistonG.add(named(mesh(turnX(body, false, 0), matPiston), 'piston'));
    pistonG.position.y = K.PUMP_Y;
    setMM(pistonG, { kind: 'block' });
  }
  g.add(pistonG);
  const spring = coilSpring('spring', 5, 0.095, 0.0085, 0xc3ccd6);
  spring.group.position.set(K.PUMP_X0, K.PUMP_Y, 0);
  g.add(spring.group);

  // ───────────── 방아쇠(축이 원점) ─────────────
  const triggerG = named(new THREE.Group(), 'triggerG');
  triggerG.position.set(K.PX, K.PY, 0);
  {
    const body = extrude(triggerShape(), 0.2, 0.028, 1, 5);
    const boss = lathe([[0.026, -0.112], [0.058, -0.112], [0.064, -0.106], [0.064, 0.106], [0.058, 0.112], [0.026, 0.112], [0.026, -0.112]], 36).rotateX(Math.PI / 2);
    // 피스톤 끝판을 미는 볼록한 턱
    const push = lathe([[0, -0.06], [K.R_PUSH - 0.006, -0.06], [K.R_PUSH, -0.054], [K.R_PUSH, 0.054], [K.R_PUSH - 0.006, 0.06], [0, 0.06]], 36).rotateX(Math.PI / 2);
    push.translate(0, -K.L_PUSH, 0);
    // 손가락 자리의 미끄럼 막이 줄
    const ribs: THREE.BufferGeometry[] = [];
    for (const [x, y, a] of [[0.102, -0.4, -3], [0.104, -0.48, 2], [0.112, -0.56, 9], [0.128, -0.64, 16]] as [number, number, number][]) {
      const r = extrude(stadiumShape(0, -0.055, 0, 0.055, 0.01), 0.018, 0.005, 10, 2);
      r.rotateX(Math.PI / 2);
      r.rotateZ(Math.PI / 2 + a * K.DEG);
      r.translate(x, y, 0);
      ribs.push(r);
    }
    triggerG.add(named(mesh(merge([body, boss, push, ...ribs]), matTrigger), 'trigger'));
    setMM(triggerG, { kind: 'lever', length: 0.8, pivot: [0, 0, 0], tip: [0.13, -0.78, 0] });
  }
  g.add(triggerG);

  // ───────────── 손가락이 미는 힘(보라) ─────────────
  const fingerForce = named(new THREE.Group(), 'fingerForce');
  fingerForce.add(mesh(arrowGeo(0.32, 0.024), glow(PURPLE, 0.7)));
  fingerForce.rotation.z = -Math.PI / 2;
  fingerForce.position.set(0.145, -K.L_FINGER, 0);
  asFlow(fingerForce, 'arrow');
  triggerG.add(fingerForce);

  // ───────────── 병 속 물을 누르는 공기(초록 화살표) ─────────────
  const airPush = named(new THREE.Group(), 'airPush');
  for (const x of [-0.4, -0.21, 0.24, 0.42]) {
    const a = mesh(arrowGeo(0.15, 0.014), glow(AIR, 0.5));
    a.position.set(x, LEVEL + 0.012, Z_DOT);
    airPush.add(a);
  }
  asFlow(airPush, 'arrow');
  g.add(airPush);

  // ───────────── 흐름의 점 ─────────────
  const WATER_DOT = 0x1a55b8;
  const TRAVEL = 0.9; // 한 번 쥘 때 관 속에서 점이 가는 거리(간격 0.15 의 6배라 주기마다 이어진다)
  const inTrack = track('flowIn', [[-0.3, 0.42 - DROP], [-0.12, 0.29 - DROP], [-0.02, 0.268 - DROP], [0, 0.32 - DROP], [0, 1.72], [0.05, 1.775], [0.069, 1.81], [0.069, 1.87], [0.02, 1.925], [0, 1.96], [0, 2.1]], 0.15, 0.0155, WATER_DOT);
  const outTrack = track('flowOut', [[0, 2.13], [0, 2.42], [0.05, 2.475], [0.069, 2.51], [0.069, 2.6], [0.12, OUT_Y], [1.11, OUT_Y], [1.196, OUT_Y]], 0.15, 0.0155, WATER_DOT);
  const AIR_TRAVEL = 0.54;
  const airTrack = track('flowAir', [[0.74, 1.88], [0.71, 1.98], [0.65, 2.015], [0.57, 2.01], [0.54, 1.96], [0.54, 1.87], [0.165, 1.87], [0.165, 1.5], [0.17, 1.38], [0.25, 1.2]], 0.09, 0.0135, AIR);
  const flowG = named(new THREE.Group(), 'flowG');
  flowG.add(inTrack.mesh, outTrack.mesh, airTrack.mesh);
  // 펌프 방의 점: 간격을 지킨 채 피스톤과 똑같이 옮겨 간다(물은 줄어들지 않는다). 쥐면 물길 쪽으로 빠져나가고 놓으면 돌아온다.
  // 값은 [피스톤 앞면에서의 거리, 높이, 사라지는 x]. 가운데 줄은 물길 관까지 이어진다
  const CH: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) CH.push([0.03 + i * 0.075, 0, 0.05]);
  for (const y of [-0.127, 0.127]) for (let i = 0; i < 3; i++) CH.push([0.0675 + i * 0.075, y, K.PUMP_X0 + 0.012]);
  const chamberDots = asFlow(named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.0155, 16, 12), glow(WATER_DOT, 0.35), CH.length), 'flowPump'));
  chamberDots.frustumCulled = false;
  flowG.add(chamberDots);
  asFlow(flowG);
  g.add(flowG);
  const setChamber = (u: number): void => {
    const w = K.faceX(u) - K.PUMP_X0;
    pumpWater.scale.x = w;
    CH.forEach(([d, y, end], i) => {
      const x = K.faceX(u) - d;
      const s = Math.max(0.0001, Math.min(1, (x - end) / 0.03));
      M4.makeScale(s, s, s);
      M4.setPosition(x, K.PUMP_Y + y, Z_DOT); // 가운데 줄은 용수철 속(감김보다 안쪽)을 지난다
      chamberDots.setMatrixAt(i, M4);
    });
    chamberDots.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 뿜어 나온 물방울 ─────────────
  const N = 220;
  const LIFE = 0.95;
  const mist = asFlow(named(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0x4fa8ea, 0.3), N), 'mist'));
  mist.frustumCulled = false;
  g.add(mist);
  /** 방울마다 정해진 흩어짐(번호만의 식이라 되풀이해도 같고, 이웃 번호끼리 줄지어 보이지 않는다) */
  const scatter = (i: number, k: number): number => K.mod(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453, 1);
  const dirs = Array.from({ length: N }, (_, i) => {
    const q = Math.sqrt(scatter(i, 1));
    const a = scatter(i, 2) * Math.PI * 2;
    // 빠르기도 방울마다 조금씩 다르다
    return { a: q * Math.cos(a) * 0.27, b: q * Math.sin(a) * 0.27, r: 0.009 + 0.009 * scatter(i, 3), v: 0.62 + 0.42 * scatter(i, 4) };
  });
  const age = new Float32Array(N).fill(99); // 조작 중의 나이
  const force = new Float32Array(N);
  const setDrop = (i: number, a: number, f: number): boolean => {
    if (a < 0 || a > LIFE) {
      M4.makeScale(1e-5, 1e-5, 1e-5);
      M4.setPosition(1.2, OUT_Y, 0);
      mist.setMatrixAt(i, M4);
      return false;
    }
    const d = dirs[i]!;
    const x = (0.4 + 0.6 * f) * d.v * 1.85 * (1 - Math.exp(-a / 0.8));
    const s = d.r * Math.min(1, 0.35 + a * 5) * Math.min(1, (LIFE - a) / 0.3);
    M4.makeScale(s, s, s);
    M4.setPosition(1.2 + x, OUT_Y + x * d.a - 0.16 * a * a, x * d.b);
    mist.setMatrixAt(i, M4);
    return true;
  };

  // ───────────── 지시선 끝 ─────────────
  const tBottle = tip('tipBottle', g, -0.32, 0.96, 0.49);
  const tHead = tip('tipHead', g, 0.1, 2.76, 0.245);
  const tCollar = tip('tipNozzle0', g, 1.12, OUT_Y + 0.07, 0.115);
  const tTrigger = tip('tipTrigger', triggerG, 0.06, -0.55, 0.101);
  const tBarrel = tip('tipBarrel', g, 0.42, K.PUMP_Y + 0.175, 0.003);
  const tPiston = tip('tipPiston', pistonG, -0.33, 0.06, 0.115);
  const tSpring = tip('tipSpring', g, 0, 0, 0);
  const tIn = tip('tipIn', inletBall, -0.02, 0, 0.052);
  const tOut = tip('tipOut', outletBall, -0.02, 0, 0.052);
  const tTube = tip('tipTube', g, 0.043, 0.0, 0.006);
  const tVent = tip('tipVent', g, 0.54, 1.9, 0.006);
  const tNozzle = tip('tipNozzle', g, 1.13, OUT_Y + 0.09, 0.003);
  const tMist = tip('tipMist', g, 1.62, OUT_Y + 0.02, 0);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '병', target: tBottle, k: 0.95, p: [-1.2, 1.25, 0.3] },
    { st: 0, text: '머리', target: tHead, k: 0.95, p: [-0.75, 2.8, 0.2] },
    { st: 0, text: '노즐', target: tCollar, k: 0.95, p: [1.2, 3.05, 0.1] },
    { st: 0, text: '방아쇠', target: tTrigger, k: 0.95, p: [1.45, 1.4, 0.2] },
    { st: 0, text: '뿜어 나온 물', target: tMist, k: 0.95, p: [1.85, 2.15, 0.1], mist: true },
    { st: 1, text: '빨대 관', target: tTube, k: 0.88, p: [-1.15, 0.12, 0.1] },
    { st: 1, text: '들어가는 구슬', target: tIn, k: 0.88, p: [-1.15, 1.78, 0.1] },
    { st: 1, text: '나가는 구슬', target: tOut, k: 0.88, p: [-1.15, 2.45, 0.1] },
    { st: 1, text: '공기 구멍', target: tVent, k: 0.88, p: [1.25, 1.25, 0.1] },
    { st: 1, text: '방아쇠', target: tTrigger, k: 0.88, p: [1.68, 1.72, 0.1] },
    { st: 1, text: '노즐', target: tNozzle, k: 0.88, p: [1.4, 3.05, 0.05] },
    { st: 2, text: '나가는 구슬', target: tOut, k: 0.42, p: [-0.42, 2.45, 0.05] },
    { st: 2, text: '들어가는 구슬', target: tIn, k: 0.42, p: [-0.42, 1.9, 0.05] },
    { st: 2, text: '실린더', target: tBarrel, k: 0.42, p: [0.5, 2.43, 0.05] },
    { st: 2, text: '피스톤', target: tPiston, k: 0.42, p: [0.42, 1.72, 0.2] },
    { st: 2, text: '복귀 용수철', target: tSpring, k: 0.42, p: [-0.4, 2.18, 0.05] },
    { st: 2, text: '공기 구멍', target: tVent, k: 0.42, p: [0.72, 1.6, 0.05] },
    { st: 2, text: '노즐', target: tNozzle, k: 0.42, p: [1.2, 2.97, 0.05] },
    { st: 2, text: '방아쇠', target: tTrigger, k: 0.42, p: [1.2, 2.22, 0.05] }
  ];
  const wraps = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let uCur = 0;
  let uTgt = 0;
  // 조작 중에 흐른 양과, 자동으로 돌아간 뒤에도 점이 튀지 않게 이어 주는 차이
  let qo = 0;
  let qi = 0;
  let qa = 0;
  let offO = 0;
  let offI = 0;
  let offA = 0;
  let debt = 0.5; //  병으로 아직 못 들어온 공기의 몫
  let openO = 0;
  let openI = 0;
  let dir = 0;
  let emit = 0;
  let nextDrop = 0;
  let keepMist = false; // 자동으로 돌아온 뒤 남은 방울이 사라질 때까지
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const uNow = (): number => (mode === 'auto' ? K.uAt(tm) : uCur);

  const apply = (): void => {
    const auto = mode === 'auto';
    const u = uNow();
    const o = auto ? K.outOpen(tm) : openO;
    const i = auto ? K.inOpen(tm) : openI;
    triggerG.rotation.z = K.phi(u) * K.DEG;
    pistonG.position.x = K.rodX(u);
    spring.set(K.faceX(u) - K.PUMP_X0);
    tSpring.position.set((K.faceX(u) + K.PUMP_X0) / 2, K.PUMP_Y - 0.06, 0.08);
    outletBall.position.set(0, K.SEAT_OUT + K.SEAT_H + K.VALVE_LIFT * o, 0);
    inletBall.position.set(0, K.SEAT_IN + K.SEAT_H + K.VALVE_LIFT * i, 0);

    const inside = stage !== 0;
    fullG.visible = !inside;
    cutG.visible = inside;
    waterG.visible = inside;
    flowG.visible = inside;
    inletBall.visible = inside;
    outletBall.visible = inside;
    airPush.visible = inside && i > 0.15;
    fingerForce.visible = auto ? K.squeezing(tm) : u > 0.01 && uTgt > 0 && dir >= 0;

    if (inside) {
      inTrack.set((auto ? K.qIn(tm) + offI : qi) * TRAVEL, inletBall.position.y);
      outTrack.set((auto ? K.qOut(tm) + offO : qo) * TRAVEL, outletBall.position.y);
      airTrack.set((auto ? K.qAir(tm) + offA : qa) * AIR_TRAVEL, -9, K.rodX(u) - 0.275);
      setChamber(u);
    }
    let alive = 0;
    const c = K.mod(tm, K.T);
    for (let k = 0; k < N; k++) {
      let on: boolean;
      if (auto && !keepMist) {
        const x = (k + 0.5) / N;
        on = setDrop(k, c - x * K.TP, 4 * x * (1 - x));
      } else on = setDrop(k, age[k]!, force[k]!);
      if (on) alive++;
    }
    mist.instanceMatrix.needsUpdate = true;
    mist.visible = alive > 0;
    for (let k = 0; k < TAGS.length; k++) wraps[k]!.visible = TAGS[k]!.st === stage && (TAGS[k]!.mist !== true || alive > 40);
  };

  /** 조작 중에 u 가 바뀐 만큼 물과 공기를 흘린다 */
  const flow = (du: number): void => {
    if (du > 0) {
      qo += du;
      if (uCur > K.VENT_U) {
        const a = Math.min(debt, 2 * du);
        qa += a;
        debt -= a;
      }
    } else if (du < 0) {
      qi -= du;
      if (uCur > K.VENT_U) qa -= du;
      else debt = Math.min(1, debt - du);
    }
  };
  const moveTo = (u: number): void => {
    const du = u - uCur;
    uCur = u;
    flow(du);
  };
  const enterManual = (): void => {
    if (mode !== 'auto') return;
    uCur = K.uAt(tm);
    qo = K.qOut(tm) + offO;
    qi = K.qIn(tm) + offI;
    qa = K.qAir(tm) + offA;
    debt = Math.max(0, K.qIn(tm) - K.qAir(tm) + 0.5);
    openO = K.outOpen(tm);
    openI = K.inOpen(tm);
    if (!keepMist) {
      const c = K.mod(tm, K.T);
      for (let k = 0; k < N; k++) {
        const x = (k + 0.5) / N;
        const a = c - x * K.TP;
        age[k] = a >= 0 ? a : 99;
        force[k] = 4 * x * (1 - x);
      }
    }
    keepMist = true;
  };
  const toAuto = (): void => {
    mode = 'auto';
    offO = qo - K.qOut(tm);
    offI = qi - K.qIn(tm);
    offA = qa - K.qAir(tm);
    dir = 0;
  };
  const rest = (): void => {
    openO = 0;
    openI = 0;
    dir = 0;
    age.fill(99);
  };

  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') {
      moveTo(K.uAt(tm));
      keepMist = false;
      toAuto();
    } else {
      if (uCur === uTgt && openO === 0 && openI === 0 && dir === 0) return;
      moveTo(uTgt);
      rest();
    }
    apply();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const u = uNow();
    const out: MovementNote[] = [];
    out.push({ label: '행정', value: `${(K.stroke(u) * SCALE).toFixed(2)}칸` });
    out.push({ label: '지레비', value: `${(K.L_FINGER / K.L_PUSH).toFixed(0)} : 1` });
    out.push({ label: '단계', value: mode === 'auto' ? K.phaseOf(tm) : dir > 0 ? '누르는 중' : dir < 0 ? '되돌아오는 중' : u > 0.01 ? '멈춤' : '평상' });
    const principle = [
      '방아쇠를 쥐면 지레가 피스톤을 눌러 실린더 속 물이 밀려 나와요.',
      '손을 놓으면 용수철이 피스톤을 되밀어 실린더 속이 넓어져요. 그러면 바깥 공기가 병 속 물을 빨대 관으로 밀어 올려요.',
      '구슬 둘이 한쪽으로만 열리는 문이라 물은 병 → 실린더 → 노즐 한 방향으로만 가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) out.push({ label: '메모', value: '보라색 화살표 = 손가락이 미는 힘. 쥔 채로 멈추면 물도 멈춰요.' });
    else {
      out.push({ label: '메모', value: '파란 점 = 물, 초록 점과 화살표 = 바깥 공기, 보라색 화살표 = 손가락이 미는 힘.' });
      out.push({ label: '메모', value: '속을 보이려고 병과 머리의 앞쪽 반을 잘라 냈어요. 물이 줄어드는 높이는 그리지 않았어요.' });
    }
    out.push({ label: '메모', value: '실물보다 크고 느리게 그렸어요. 밸브의 모양과 공기 구멍의 자리는 제품마다 달라요.' });
    return out;
  };

  const VIEW0 = { pos: [1.95, 2.45, 5.2] as [number, number, number], target: [0.36, 1.72, 0] as [number, number, number] };
  return {
    group: root,
    stages: [
      { id: 'look', label: '겉모습', hint: '방아쇠를 쥐면 지레가 피스톤을 눌러 물이 나와요.', view: VIEW0 },
      { id: 'pump', label: '속 보기', hint: '쥐면 나가는 구슬이 열리고, 놓으면 들어가는 구슬이 열려요. 파란 점을 따라가 보세요.', view: { pos: [0.98, 2.15, 5.3], target: [0.3, 1.72, 0] } },
      { id: 'nozzle', label: '펌프 확대', hint: '구슬 둘이 한쪽으로만 열리는 문이라 물은 한 방향으로만 가요.', view: { pos: [0.68, 2.91, 2.1], target: [0.38, 2.68, 0] } }
    ],
    setStage,
    controls: [{ id: 'trigger', label: '누름', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '안 누름', values: { trigger: 0 } },
      { label: '반', values: { trigger: 50 } },
      { label: '끝까지', values: { trigger: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'trigger') return;
      enterManual();
      uTgt = K.clamp(v, 0, 100) / 100;
      mode = 'manual';
      if (stopped()) {
        moveTo(uTgt);
        rest();
      }
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = 'return';
      if (stopped()) settle();
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const h = dt * speed;
      tm += h;
      if (mode !== 'auto') {
        const goal = mode === 'return' ? K.uAt(tm) : uTgt;
        const step = Math.abs(h) / 1.1;
        const d = goal - uCur;
        const was = uCur;
        moveTo(Math.abs(d) <= step ? goal : uCur + Math.sign(d) * step);
        const moved = uCur - was;
        dir = Math.sign(moved);
        const k = 1 - Math.exp(-14 * Math.abs(h));
        openO += ((dir > 0 ? 1 : 0) - openO) * k;
        openI += ((dir < 0 ? 1 : 0) - openI) * k;
        if (dir <= 0 && openO < 0.01) openO = 0;
        if (dir >= 0 && openI < 0.01) openI = 0;
        if (moved > 0) {
          emit += moved * N * 0.95;
          while (emit >= 1) {
            emit -= 1;
            age[nextDrop] = 0;
            force[nextDrop] = 0.75;
            nextDrop = (nextDrop + 1) % N;
          }
        }
        if (mode === 'return' && uCur === goal) toAuto();
      }
      if (keepMist) {
        let left = false;
        for (let k = 0; k < N; k++) {
          age[k] = Math.min(99, age[k]! + Math.abs(h));
          if (age[k]! < LIFE) left = true;
        }
        // 남은 방울이 없고 새로 뿜기 전이면 시각의 식으로 돌아간다
        if (mode === 'auto' && !left) keepMist = false;
      }
      apply();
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
