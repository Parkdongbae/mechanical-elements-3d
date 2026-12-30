// 179 배의 흔들림 줄이는 지느러미 — 옆에서 오는 파도에 흔들리는 배와, 물속 양쪽의 지느러미 한 쌍.
// 기울기 센서 → 유압 펌프 → 유압 실린더 → 팔 → 지느러미 축 → 지느러미가 비스듬해짐 → 물이 꺾이며 미는 힘 → 배가 되돌아온다.
// 설계표 docs/modern100-sheets/179.md 「업그레이드 결과」 · 식 kit/k179.ts. 소리 없음.
// 좌표: +z 뱃머리(카메라 쪽), +x 화면 오른쪽, y 위. 지느러미 장치는 sideG 로컬(X 축을 따라 바깥, Y 지느러미에 수직, Z 뱃머리).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import {
  circlePath,
  creased,
  extrude,
  hexPrism,
  lathe,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  tint,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named, splitZ } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k179';

type V3 = [number, number, number];
const PI = Math.PI;
const sm = K.smooth;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 큰 치수(실물 24 m 배의 약 1/140 을 6배 크게 = 1 m 가 0.17) ─────────────
const SEA = 1.28; //    잔잔한 물 높이
const ROLL_Y = 1.3; //  배가 흔들리는 중심
const ZC = 0.2; //      속을 볼 때 배를 자르는 자리(이 앞의 뱃머리를 치운다)
const ZB = -0.6; //     기계실 뒷벽
const WATER_Z = -0.63; // 물을 자른 자리(속을 볼 때)
const WAVE_TIP_Z = 2.12; // 「파도」 지시선이 닿는 자리(겉모습, 뱃머리 앞)
const SHELL = 0.022; // 배 바깥판 두께
const Z0 = -2.0;
const Z1 = 2.05;
const FIN_X = 0.449; // 지느러미 축이 배 바깥판을 지나는 자리(그 자리의 면에 수직)
const FIN_Y = 0.952;
const FIN_TILT = 42; // 수평에서 아래로
const ARM_X = -0.2; //  팔이 있는 자리(축을 따라 배 안쪽)

// ───────────── 모양 도우미 ─────────────
/** 점 격자 → 면. (i 방향) × (j 방향) 이 바깥 */
function grid(rows: V3[][], flip = false, crease = 40): THREE.BufferGeometry {
  const pos: number[] = [];
  const tri = (a: V3, b: V3, c: V3): void => {
    for (const q of flip ? [a, c, b] : [a, b, c]) pos.push(...q);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i]!;
    const B = rows[i + 1]!;
    for (let j = 0; j < A.length - 1; j++) {
      tri(A[j]!, B[j]!, B[j + 1]!);
      tri(A[j]!, B[j + 1]!, A[j + 1]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return creased(g, crease);
}

/** 둥근 사각형(겹친 점 없이) */
function rrectPts(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [
    [x1 - r, y0 + r, -PI / 2],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, PI / 2],
    [x0 + r, y0 + r, PI]
  ] as V3[]) {
    for (let k = 0; k <= 8; k++) pts.push([cx + r * Math.cos(a0 + (PI / 16) * k), cy + r * Math.sin(a0 + (PI / 16) * k)]);
  }
  return pts;
}
/** 위에서 본 모양(X = x, Y = z)을 y0 ~ y1 두께로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.004): THREE.BufferGeometry {
  return extrude(shape, y1 - y0, c, 24, 2)
    .rotateX(PI / 2)
    .translate(0, (y0 + y1) / 2, 0);
}
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.02, c = 0.005): THREE.BufferGeometry =>
  flat(shapeFrom(rrectPts(x0, z0, x1, z1, r)), y0, y1, c);
/** 단면(반지름, 축 방향)을 x 축 / z 축 둘레로 */
const latheX = (p: V2[], segs = 40): THREE.BufferGeometry => lathe(p, segs).rotateZ(-PI / 2);
const latheZ = (p: V2[], segs = 40): THREE.BufferGeometry => lathe(p, segs).rotateX(PI / 2);
/** x 를 뒤집은 모양(면의 앞뒤도 바로잡음) — 반대쪽 장치 */
function mirrorX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const swap = (a: THREE.BufferAttribute, i: number, j: number): void => {
    const q: V3 = [a.getX(i), a.getY(i), a.getZ(i)];
    a.setXYZ(i, a.getX(j), a.getY(j), a.getZ(j));
    a.setXYZ(j, ...q);
  };
  for (const a of [p, n]) for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  for (let i = 0; i + 2 < p.count; i += 3) {
    swap(p, i + 1, i + 2);
    swap(n, i + 1, i + 2);
  }
  return g;
}
const tube = (pts: V3[], r: number, n = 48): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => v3(...q))), n, r, 12);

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

// ───────────── 배 모양 ─────────────
const beam = (z: number): number => {
  if (z > 0.65) return 0.575 * Math.pow(Math.max(0, 1 - ((z - 0.65) / (Z1 - 0.65)) ** 2), 0.85);
  if (z < -1.2) return 0.575 - 0.06 * ((-1.2 - z) / 0.8) ** 2;
  return 0.575;
};
const sheer = (z: number): number => 1.68 + 0.36 * sm((z - 0.35) / 1.9);
const keel = (z: number): number => 0.84 + 0.72 * Math.max(0, (z - 1.2) / 0.85) ** 1.9 + 0.2 * sm((-0.9 - z) / 1.1);
const boxy = (z: number): number => 0.55 + 0.4 * sm((z - 0.65) / 1.2);
/** 높이 y 에서 배의 반폭 */
function halfAt(z: number, y: number): number {
  const e = boxy(z);
  const k = keel(z);
  const c = Math.pow(K.clamp(1 - (y - k) / (sheer(z) - k), 0, 1), 1 / e);
  return beam(z) * Math.pow(Math.sqrt(Math.max(0, 1 - c * c)), e);
}
/** 단면 윤곽: 바닥 가운데 → 옆 → 위 (x ≥ 0), inset 만큼 안쪽 */
function section(z: number, yTop: number, inset = 0, n = 40): V2[] {
  const k = keel(z);
  const p: V2[] = [];
  for (let j = 0; j <= n; j++) {
    const y = k + (sheer(z) - k) * (j / n) ** 2.6;
    p.push([halfAt(z, y), y]);
  }
  const q = inset === 0 ? p : p.map(([x, y], j) => {
    const a = p[Math.max(0, j - 1)]!;
    const b = p[Math.min(n, j + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return j === 0 ? ([0, y + inset] as V2) : ([Math.max(0, x - ((b[1] - a[1]) / l) * inset), y + ((b[0] - a[0]) / l) * inset] as V2);
  });
  const out = q.filter(([, y]) => y < yTop - 1e-6);
  const last = out[out.length - 1]!;
  const next = q[out.length] ?? last;
  const f = next === last ? 0 : (yTop - last[1]) / (next[1] - last[1]);
  out.push([last[0] + (next[0] - last[0]) * f, yTop]);
  return out;
}
const both = (p: V2[]): V2[] => [...[...p].reverse().map(([x, y]) => [-x, y] as V2), ...p.slice(1)];

const stations = ((): number[] => {
  const zs: number[] = [];
  for (let z = Z0; z < 0.64; z += 0.11) zs.push(z);
  for (let i = 0; i <= 26; i++) zs.push(0.65 + (Z1 - 0.65) * Math.sin((PI / 2) * (i / 26)));
  return zs;
})();
/** 배 바깥판의 띠(높이 lo ~ hi), 좌우 함께 */
function hullBand(lo: number, hi: number, n: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const rows = stations.map((z) => {
      const a = Math.max(lo, keel(z));
      const b = Math.max(Math.min(hi, sheer(z)), a);
      return Array.from({ length: n + 1 }, (_, j) => {
        const u = j / n;
        const y = a + (b - a) * (lo < 0 ? u ** 2.6 : u);
        return [s * halfAt(z, y), y, z] as V3;
      });
    });
    out.push(grid(rows, s > 0, 60));
    const r0 = rows[0]!;
    out.push(grid([r0.map(([, y, z]) => [0, y, z] as V3), r0], s < 0, 30)); // 배꼬리 판
  }
  return merge(out);
}

/** 기계실 둘레(ZB ~ ZC)의 바깥판: 두께가 있는 닫힌 덩어리. 바깥은 outer, 안쪽은 갑판 아래 inner · 갑판 위 above 색 */
function hullShell(lo: number, hi: number, n: number, yDeck: number, outer: number, inner: number, above: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  const inset = (z: number, y: number): V2 => {
    const k = keel(z);
    if (y - k < 1e-9) return [0, k + SHELL];
    const e = Math.min(0.002, (y - k) / 2);
    const dx = halfAt(z, y + e) - halfAt(z, y - e);
    const l = Math.hypot(dx, 2 * e);
    return [Math.max(0, halfAt(z, y) - ((2 * e) / l) * SHELL), y + (dx / l) * SHELL];
  };
  const zs = [ZB, -0.3, 0, ZC];
  const yb = (z: number): number => Math.min(hi, sheer(z));
  const ya = (z: number): number => Math.max(lo, keel(z));
  const y = (z: number, u: number, a = ya(z), b = yb(z)): number => a + (b - a) * (lo < 0 ? u ** 2.6 : u);
  const us = (m: number): number[] => Array.from({ length: m + 1 }, (_, j) => j / m);
  for (const s of [1, -1]) {
    const O = (z: number, h: number): V3 => [s * halfAt(z, h), h, z];
    const I = (z: number, h: number): V3 => {
      const q = inset(z, h);
      return [s * q[0], q[1], z];
    };
    out.push(tint(grid(zs.map((z) => us(n).map((u) => O(z, y(z, u)))), s > 0, 60), outer));
    if (hi > yDeck) {
      out.push(tint(grid(zs.map((z) => us(n).map((u) => I(z, y(z, u, ya(z), yDeck)))), s < 0, 60), inner));
      out.push(tint(grid(zs.map((z) => us(4).map((u) => I(z, y(z, u, yDeck, yb(z))))), s < 0, 60), above));
    } else out.push(tint(grid(zs.map((z) => us(n).map((u) => I(z, y(z, u)))), s < 0, 60), inner));
    // 위 가장자리, (바닥이 아니면) 아래 가장자리, 앞뒤 끝
    out.push(tint(grid(zs.map((z) => [O(z, yb(z)), I(z, yb(z))]), s > 0), hi > yDeck ? above : inner));
    if (lo > 0) out.push(tint(grid(zs.map((z) => [O(z, lo), I(z, lo)]), s < 0), inner));
    for (const z of [ZB, ZC]) {
      const h = hi > yDeck ? [...us(n).map((u) => y(z, u, ya(z), yDeck)), ...us(4).slice(1).map((u) => y(z, u, yDeck, yb(z)))] : us(n).map((u) => y(z, u));
      out.push(tint(grid([h.map((q) => O(z, q)), h.map((q) => I(z, q))], z === ZC ? s < 0 : s > 0), outer)); // 바깥 색(가장자리 점이 밖에서 비치지 않게)
    }
  }
  return merge(out);
}

interface Piece {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  name: string;
}
/** 자르는 자리(ZC)의 앞뒤로 나눈다 */
function cutPieces(list: Piece[], back: THREE.Group, front: THREE.Group): void {
  for (const p of list) {
    // 바깥판은 기계실 자리(ZB ~ ZC)를 두께 있는 판(hullShell)으로 따로 만든다. 앞뒤 판은 0.003 겹쳐 이음에 틈이 비치지 않게 한다
    const hull = p.name.startsWith('hull');
    const za = hull ? ZC - 0.003 : ZC;
    const zb = ZB + 0.003;
    const { near, far } = splitZ(p.geo.translate(0, 0, -za));
    const aft = far && hull ? splitZ(far.translate(0, 0, za - zb)).far?.translate(0, 0, zb) : far?.translate(0, 0, za);
    if (aft) back.add(named(mesh(aft, p.mat), p.name));
    if (near) front.add(named(mesh(near.translate(0, 0, za), p.mat), `${p.name}Bow`));
  }
}

/** 배: 뒤쪽(늘 보임) · 뱃머리 쪽(속을 볼 때 숨김) · 잘린 면 */
function buildShip(): { back: THREE.Group; front: THREE.Group; faces: THREE.Mesh } {
  const back = named(new THREE.Group(), 'shipAft');
  const front = named(new THREE.Group(), 'shipBow');
  const navy = paint(0x27405f, { roughness: 0.38 });
  navy.side = THREE.DoubleSide;
  const cream = paint(0xf4f2ea, { roughness: 0.5 });
  const teal = paint(0xe8792b, { roughness: 0.45 });
  const deckY = (z: number): number => sheer(z) - 0.07;
  const list: Piece[] = [
    { geo: hullBand(-1, 1.27, 26), mat: paint(0x72818d, { roughness: 0.6 }), name: 'hullBottom' },
    { geo: hullBand(1.27, 1.315, 2), mat: paint(0xf4f6f8, { roughness: 0.5 }), name: 'hullStripe' },
    { geo: hullBand(1.315, 9, 10), mat: navy, name: 'hullSide' }
  ];
  // 갑판(윗면·아랫면)
  const deckRow = (z: number, dy: number): V3[] => {
    const y = deckY(z) + dy;
    const b = Math.max(0, halfAt(z, y) - 0.004);
    return [[b, y, z], [0, y, z], [-b, y, z]];
  };
  list.push({ geo: merge([grid(stations.map((z) => deckRow(z, 0))), grid(stations.map((z) => deckRow(z, -0.024)), true)]), mat: paint(0xb98a5a, { roughness: 0.8, metalness: 0 }), name: 'deck' });
  // 옆 고무 테(방현재)
  const strake: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const pts = stations.filter((z, i) => i % 2 === 0 || z > 0.64).map((z) => [s * (halfAt(z, sheer(z) - 0.02) + 0.004), sheer(z) - 0.004, z] as V3);
    strake.push(tube(pts, 0.017, 130));
  }
  strake.push(tube([[-0.51, sheer(Z0) - 0.004, Z0], [0, sheer(Z0) - 0.004, Z0], [0.51, sheer(Z0) - 0.004, Z0]], 0.017, 12));
  list.push({ geo: merge(strake), mat: rubber(), name: 'strake' });

  // 선실(벽만 있는 상자) 두 층 + 지붕. 앞이 살짝 뒤로 누운 조타실
  const y0 = 1.6;
  const y1 = 2.0;
  const y2 = 2.36;
  const walls = (hw: number, za: number, zb: number, r: number, a: number, b: number): THREE.BufferGeometry => {
    const s = shapeFrom(rrectPts(-hw, za, hw, zb, r));
    s.holes.push(new THREE.Path(rrectPts(-hw + 0.022, za + 0.022, hw - 0.022, zb - 0.022, r - 0.018).reverse().map(([x, y]) => new THREE.Vector2(x, y))));
    return flat(s, a, b, 0);
  };
  /** 조타실 앞을 위로 갈수록 뒤로 눕힌다 */
  const rake = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z > 0.36) p.setZ(i, z - (p.getY(i) - y1) * 0.3 * K.clamp((z - 0.36) / 0.4, 0, 1));
    }
    return g;
  };
  list.push({ geo: merge([walls(0.42, -1.35, 0.98, 0.14, y0, y1), rake(walls(0.34, -0.42, 0.76, 0.1, y1, y2))]), mat: cream, name: 'house' });
  list.push({ geo: merge([box(-0.46, 0.46, y1 - 0.006, y1 + 0.02, -1.5, 1.03, 0.16, 0.006), box(-0.39, 0.39, y2 - 0.006, y2 + 0.024, -0.5, 0.72, 0.12, 0.007)]), mat: teal, name: 'roofs' });
  // 창
  const panes: THREE.BufferGeometry[] = [];
  const pane = (w: number, h: number, x: number, y: number, z: number, ry: number, rx = 0): void => {
    panes.push(extrude(shapeFrom(rrectPts(-w / 2, -h / 2, w / 2, h / 2, 0.022)), 0.012, 0.003, 8).rotateX(rx).rotateY(ry).translate(x, y, z));
  };
  for (const s of [1, -1]) {
    for (const z of [-1.08, -0.78, -0.48, -0.18, 0.1, 0.5, 0.74]) pane(0.17, 0.16, s * 0.421, 1.82, z, PI / 2);
    for (const z of [-0.22, 0.08, 0.46]) pane(0.2, 0.19, s * 0.341, 2.19, z, PI / 2);
  }
  for (const x of [-0.2, 0, 0.2]) {
    pane(0.17, 0.16, x, 1.84, 0.981, 0);
    pane(0.17, 0.2, x, 2.19, 0.76 - 0.19 * 0.3 + 0.002, 0, -Math.atan(0.3));
  }
  list.push({ geo: merge(panes), mat: plastic(0x1d2b3a, { roughness: 0.16, metalness: 0.3 }), name: 'windows' });
  // 난간(뱃머리 · 윗갑판)
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    for (const dy of [0.12, 0.2]) {
      const pts: V3[] = [];
      for (let z = 0.75; z < 1.99; z += 0.12) pts.push([s * Math.max(0, halfAt(z, sheer(z)) - 0.02), sheer(z) + dy, z]);
      pts.push([0, sheer(1.98) + dy, 1.985]);
      rail.push(tube(pts, dy === 0.2 ? 0.009 : 0.006, 60));
    }
    for (let z = 0.75; z < 1.96; z += 0.2) rail.push(lathe(rodProfile(0.007, 0, 0.2), 12).translate(s * Math.max(0, halfAt(z, sheer(z)) - 0.02), sheer(z) - 0.004, z));
    for (const dy of [0.11]) rail.push(tube([[s * 0.42, y1 + dy, -0.55], [s * 0.42, y1 + dy, -1.38], [s * 0.36, y1 + dy, -1.45], [0, y1 + dy, -1.45]], 0.008, 40));
    for (const z of [-0.6, -0.85, -1.1, -1.35]) rail.push(lathe(rodProfile(0.007, 0, 0.11), 12).translate(s * 0.42, y1 + 0.016, z));
  }
  list.push({ geo: merge(rail), mat: chrome({ roughness: 0.25 }), name: 'rails' });
  // 굴뚝 · 돛대 · 레이더 · 닻
  list.push({ geo: merge([box(-0.13, 0.13, y1 + 0.01, y1 + 0.38, -0.95, -0.66, 0.07, 0.015)]), mat: navy.clone(), name: 'funnel' });
  const mast = merge([
    lathe([[0, y2], [0.032, y2], [0.016, y2 + 0.52], [0.0, y2 + 0.525]], 24).translate(0, 0, -0.25),
    latheX(rodProfile(0.008, -0.17, 0.17, 0.002, 0.002), 14).translate(0, y2 + 0.38, -0.25),
    box(-0.05, 0.05, y2 + 0.18, y2 + 0.195, -0.26, -0.1, 0.02, 0.004)
  ]);
  list.push({ geo: mast, mat: aluminum(), name: 'mast' });
  list.push({ geo: merge([box(-0.17, 0.17, y2 + 0.225, y2 + 0.25, -0.17, -0.13, 0.015, 0.006), lathe(rodProfile(0.03, y2 + 0.19, y2 + 0.228), 24).translate(0, 0, -0.15), lathe([[0, y2 + 0.52], [0.022, y2 + 0.52], [0.022, y2 + 0.56], [0.0, y2 + 0.575]], 20).translate(0, 0, -0.25)]), mat: plastic(0xf4f6f8), name: 'radar' });
  const anchor: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const z = 1.62;
    const y = 1.72;
    const x = halfAt(z, y);
    const a = Math.atan2(halfAt(z - 0.05, y) - halfAt(z + 0.05, y), 0.1);
    const parts = [lathe(rodProfile(0.011, -0.07, 0.05, 0.003, 0.003), 16), extrude(shapeFrom([[-0.05, -0.02], [-0.038, -0.065], [0, -0.09], [0.038, -0.065], [0.05, -0.02], [0.03, -0.05], [0, -0.062], [-0.03, -0.05]]), 0.02, 0.003, 4), new THREE.TorusGeometry(0.022, 0.006, 10, 24).translate(0, 0.062, 0)];
    anchor.push(merge(parts).rotateY(PI / 2 - a).translate(x + 0.016, y, z));
    if (s < 0) anchor[anchor.length - 1] = mirrorX(anchor[anchor.length - 1]!);
  }
  list.push({ geo: merge(anchor), mat: darkSteel(), name: 'anchors' });
  cutPieces(list, back, front);

  // 바깥판 안쪽 면 · 기계실 뒷벽 · 갈비 뼈대(뒤쪽에만)
  const yIn = (z: number): number => deckY(z) - 0.024;
  for (const [nm, lo, hi, n, color, rough] of [
    ['hullBottomMid', -1, 1.27, 26, 0x72818d, 0.6],
    ['hullStripeMid', 1.27, 1.315, 2, 0xf4f6f8, 0.5],
    ['hullSideMid', 1.315, 9, 10, 0x27405f, 0.38]
  ] as [string, number, number, number, number, number][]) {
    const m = paint(0xffffff, { roughness: rough });
    m.vertexColors = true;
    m.side = THREE.DoubleSide;
    back.add(named(mesh(hullShell(lo, hi, n, yIn(0), color, 0xdfe5ea, 0x27405f), m), nm));
  }
  back.add(named(mesh(polygonFace(both(section(ZB, yIn(ZB), SHELL))).translate(0, 0, ZB), paint(0xbccad4, { roughness: 0.75, metalness: 0 })), 'bulkhead'));
  const ribs: THREE.BufferGeometry[] = [];
  for (const z of [-0.38]) {
    const a = both(section(z, yIn(z), SHELL - 0.002));
    const b = both(section(z, yIn(z), SHELL + 0.035));
    ribs.push(extrude(shapeFrom([...a, ...[...b].reverse()]), 0.02, 0, 2).translate(0, 0, z));
  }
  back.add(named(mesh(merge(ribs), paint(0x9fb0bd, { roughness: 0.6 })), 'ribs'));
  // 뒤쪽 선실 안의 칸막이
  back.add(named(mesh(merge([polygonFace([[-0.4, y0 + 0.02], [0.4, y0 + 0.02], [0.4, y1], [-0.4, y1]]).translate(0, 0, -0.35), polygonFace([[-0.32, y1 + 0.01], [0.32, y1 + 0.01], [0.32, y2], [-0.32, y2]]).translate(0, 0, -0.35)]), paint(0xd9cfb8, { roughness: 0.8, metalness: 0 })), 'cabinWall'));

  // 잘린 면
  const zf = ZC + 0.0008;
  const top = sheer(ZC);
  const so = both(section(ZC, top));
  const si = both(section(ZC, top, SHELL));
  const rect = (xa: number, xb: number, ya: number, yb: number): THREE.BufferGeometry => polygonFace([[xa, ya], [xb, ya], [xb, yb], [xa, yb]]);
  const dk = deckY(ZC);
  const fc = [
    polygonFace([...so, ...[...si].reverse()]),
    rect(-0.55, 0.55, dk - 0.024, dk),
    rect(-0.46, 0.46, y1 - 0.006, y1 + 0.02),
    rect(-0.39, 0.39, y2 - 0.006, y2 + 0.024)
  ];
  for (const s of [1, -1]) {
    fc.push(rect(s > 0 ? 0.398 : -0.42, s > 0 ? 0.42 : -0.398, dk, y1));
    fc.push(rect(s > 0 ? 0.318 : -0.34, s > 0 ? 0.34 : -0.318, y1 + 0.02, y2));
  }
  const faces = named(mesh(merge(fc).translate(0, 0, zf), paint(0xf2c79b, { roughness: 0.7, metalness: 0 })), 'cutFace');
  back.add(faces);
  setMM(back, { kind: 'block' });
  setMM(front, { kind: 'block' });
  return { back, front, faces };
}

/** 지느러미: 앞이 둥글고 뒤가 얇은 날개 모양. X = 길이(바깥), Z = 앞 */
function finGeo(): THREE.BufferGeometry {
  const xa = 0.03;
  const xb = 0.325;
  const n = 18;
  const loop = (x: number, thick: number, shrink: number): V3[] => {
    const u = (x - xa) / (xb - xa);
    const le = 0.092 - 0.03 * u - shrink;
    const te = -0.168 + 0.035 * u + shrink * 0.6;
    const c = le - te;
    const half = (s: number): number => 5 * 0.17 * c * thick * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
    const p: V3[] = [];
    const at = (k: number): number => (1 - Math.cos((PI * k) / n)) / 2;
    for (let k = n; k >= 0; k--) p.push([x, half(at(k)), le - c * at(k)]);
    for (let k = 1; k <= n; k++) p.push([x, -half(at(k)), le - c * at(k)]);
    p.push(p[0]!);
    return p;
  };
  const flatEnd = (x: number): V3[] => loop(x, 0, 0);
  const rows: V3[][] = [flatEnd(xa)];
  for (let i = 0; i <= 8; i++) rows.push(loop(xa + ((xb - 0.022 - xa) * i) / 8, 1, 0));
  for (let k = 1; k <= 6; k++) {
    const a = (PI / 2) * (k / 6);
    rows.push(loop(xb - 0.022 + 0.022 * Math.sin(a), Math.max(0, Math.cos(a)), 0.02 * (1 - Math.cos(a))));
  }
  return grid(rows, true, 42);
}

/** 굵기가 다른 두 끝을 이은 팔 윤곽 — (0,0) 반지름 r0 → (0,L) 반지름 r1 */
function armShape(L: number, r0: number, r1: number): THREE.Shape {
  const a = Math.asin((r0 - r1) / L);
  const p: V2[] = [];
  for (let k = 0; k <= 16; k++) {
    const t = a + ((PI - 2 * a) * k) / 16;
    p.push([r1 * Math.cos(t), L + r1 * Math.sin(t)]);
  }
  for (let k = 0; k <= 24; k++) {
    const t = PI - a + ((PI + 2 * a) * k) / 24;
    p.push([r0 * Math.cos(t), r0 * Math.sin(t)]);
  }
  return shapeFrom(p);
}
/** (Z, Y) 로 그린 판을 X 두께로 세운다: 모양의 x → 로컬 Z, y → 로컬 Y */
const plateX = (s: THREE.Shape, x0: number, x1: number, c = 0.003): THREE.BufferGeometry =>
  extrude(s, x1 - x0, c, 24, 2)
    .rotateY(-PI / 2)
    .translate((x0 + x1) / 2, 0, 0);

interface Side {
  fin: THREE.Group;
  cyl: THREE.Group;
  rod: THREE.Group;
  arrow: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  flow: THREE.InstancedMesh;
  root: THREE.Group;
}

const LANES: V2[] = [];
for (const x of [0.1, 0.2, 0.3]) for (const y of [0.05, -0.05]) LANES.push([x, y]);
LANES.push([0.15, 0.12], [0.25, -0.12]);
const PER = 7;
const FLOW_A = 0.95;
const FLOW_CUT = 0.5;
const FLOW_B = -0.62;

/** 지느러미 장치 한쪽. s = +1 화면 오른쪽, −1 왼쪽 */
function buildSide(s: 1 | -1): Side {
  const nm = s > 0 ? 'R' : 'L';
  const root = named(new THREE.Group(), `finUnit${nm}`);
  root.position.set(s * FIN_X, FIN_Y, 0);
  root.rotation.z = -s * FIN_TILT * K.RAD;
  const G = (g: THREE.BufferGeometry): THREE.BufferGeometry => (s > 0 ? g : mirrorX(g));

  // 고정: 배 바깥판을 지나는 축 받침 + 볼트 + 실린더를 매단 귀
  const fixed = named(new THREE.Group(), `finFrame${nm}`);
  const housing = latheX([[0.0315, -0.135], [0.05, -0.135], [0.054, -0.131], [0.054, -0.066], [0.09, -0.062], [0.09, -0.038], [0.054, -0.036], [0.054, 0.002], [0.066, 0.002], [0.066, 0.008], [0.058, 0.014], [0.0315, 0.014], [0.0315, -0.135]], 48);
  fixed.add(named(mesh(G(housing), paint(0x5f7d92, { roughness: 0.45, metalness: 0.25 })), `housing${nm}`));
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (PI / 4) * (i + 0.5);
    bolts.push(lathe(rodProfile(0.0115, -0.006, 0.006, 0, 0.002), 6).rotateZ(PI / 2).translate(-0.068, 0.073 * Math.cos(a), 0.073 * Math.sin(a)));
  }
  fixed.add(named(mesh(G(merge(bolts)), darkSteel()), `housingBolts${nm}`));
  const lugs: THREE.BufferGeometry[] = [];
  for (const [x, yEnd] of [[ARM_X - 0.036, 0.424],[ARM_X + 0.036, 0.345]] as V2[]) {
    const lug = shapeFrom([[K.ARM - 0.026, K.CYL_Y - 0.012], [K.ARM - 0.014, K.CYL_Y - 0.026], [K.ARM + 0.014, K.CYL_Y - 0.026], [K.ARM + 0.026, K.CYL_Y - 0.012], [K.ARM + 0.045, yEnd], [K.ARM - 0.045, yEnd]]);
    lugs.push(plateX(lug, x - 0.006, x + 0.006, 0.002));
  }
  fixed.add(named(mesh(G(merge(lugs)), paint(0x5f7d92, { roughness: 0.45, metalness: 0.25 })), `lugs${nm}`));
  const pinX = (y: number, z: number, h: number): THREE.BufferGeometry =>
    merge([latheX(rodProfile(0.0095, -h, h), 20), latheX(rodProfile(0.017, h - 0.002, h + 0.008, 0, 0.003), 20), latheX(rodProfile(0.017, -h - 0.008, -h + 0.002, 0.003, 0), 20)]).translate(ARM_X, y, z);
  fixed.add(named(mesh(G(pinX(K.CYL_Y, K.ARM, 0.043)), steel()), `topPin${nm}`));
  setMM(fixed, { kind: 'block', axis: 'x' });
  root.add(fixed);

  // 도는 것: 축 + 팔 + 지느러미(한 몸)
  const fin = named(new THREE.Group(), `fin${nm}`);
  setMM(fin, { kind: 'shaft', axis: 'x' });
  fin.add(named(mesh(G(latheX([[0, -0.255], [0.02, -0.255], [0.024, -0.251], [0.024, -0.232], [0.03, -0.228], [0.03, 0.05], [0, 0.05]], 36)), steel()), `finShaft${nm}`));
  const armS = armShape(K.ARM, 0.055, 0.026);
  armS.holes.push(circlePath(0, 0, 0.029));
  const armG = merge([plateX(armS, ARM_X - 0.017, ARM_X + 0.017, 0.004).rotateX(0)]);
  // 모양의 y(팔 길이)를 로컬 Z 로 눕힌다: X 축 둘레 +90° (Y → Z)
  armG.rotateX(PI / 2);
  fin.add(named(mesh(G(armG), paint(0x2f7fd8, { roughness: 0.35, metalness: 0.2 })), `arm${nm}`));
  fin.add(named(mesh(G(hexPrism(0.062, 0.02, true, true).rotateZ(PI / 2).translate(-0.24, 0, 0)), darkSteel()), `shaftNut${nm}`));
  fin.add(named(mesh(G(pinX(0, K.ARM, 0.034)), steel()), `armPin${nm}`));
  const yellow = paint(0xf2b619, { roughness: 0.35, metalness: 0.1 });
  fin.add(named(mesh(G(merge([finGeo(), latheX([[0, 0.018], [0.046, 0.018], [0.046, 0.03], [0.03, 0.044], [0, 0.044]], 36)])), yellow), `finBlade${nm}`));
  root.add(fin);

  // 유압 실린더: 통(위 핀에 매달려 조금 흔들림) + 막대(드나듦)
  const cyl = named(new THREE.Group(), `cylinder${nm}`);
  cyl.position.set(s * ARM_X, K.CYL_Y, K.ARM);
  const barrel = merge([
    lathe([[0, -0.15], [0.026, -0.15], [0.031, -0.145], [0.031, -0.127], [0.027, -0.125], [0.027, -0.05], [0.031, -0.048], [0.031, -0.03], [0.026, -0.025], [0, -0.025]], 40),
    latheX(tubeProfile(0.0098, 0.023, -0.027, 0.027, 0.003), 32)
  ]);
  cyl.add(named(mesh(G(barrel), paint(0xe0592a, { roughness: 0.35, metalness: 0.2 })), `barrel${nm}`));
  cyl.add(named(mesh(G(merge([lathe(rodProfile(0.007, 0, 0.018), 14).rotateX(-PI / 2).translate(0, -0.04, -0.028), lathe(rodProfile(0.007, 0, 0.022), 14).rotateX(-PI / 2).translate(0, -0.136, -0.027), tube([[0, -0.136, -0.045], [0, -0.115, -0.049], [0, -0.085, -0.049], [0, -0.062, -0.049]], 0.006, 16)])), steel()), `ports${nm}`));
  const rod = named(new THREE.Group(), `cylRod${nm}`);
  const L = K.CYL_L0;
  rod.add(named(mesh(G(lathe(rodProfile(0.0115, -L + 0.052, -0.078, 0, 0.003), 24)), chrome()), `rod${nm}`));
  const clevisS = shapeFrom([[-0.02, -L + 0.061], [0.02, -L + 0.061],[0.02, -L], [0.014, -L - 0.014], [0, -L - 0.02], [-0.014, -L - 0.014], [-0.02, -L]]);
  rod.add(named(mesh(G(merge([plateX(clevisS, -0.032, -0.0195, 0.002), plateX(clevisS, 0.0195, 0.032, 0.002), box(-0.032, 0.032, -L + 0.05, -L + 0.063, -0.02, 0.02, 0.006, 0.002)])), darkSteel({ color: 0x8893a0 })), `clevis${nm}`));
  setMM(cyl, { kind: 'rod' });
  cyl.add(rod);
  root.add(cyl);

  // 물 힘(지느러미가 물에서 받는 힘) — 지느러미 면 위에서 시작
  const red = glow(0xe03428, 0.75);
  const arrow = named(new THREE.Group(), `force${nm}`);
  arrow.position.set(s * 0.18, 0, 0.0);
  const shaft = mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 20).translate(0, 0.5, 0), red);
  const head = mesh(new THREE.ConeGeometry(0.046, 0.1, 28).translate(0, 0.05, 0), red);
  arrow.add(shaft, head);
  arrow.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(arrow, { kind: 'arrow' });
  root.add(arrow);

  // 배가 나아가니 앞에서 뒤로 흐르는 물
  const flow = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.0125, 10, 7), glow(0x1f6fe0, 0.55), LANES.length * PER), `waterFlow${nm}`);
  flow.frustumCulled = false;
  flow.castShadow = false;
  flow.userData.noAO = true;
  setMM(flow, { kind: 'flow' });
  root.add(flow);
  return { fin, cyl, rod, arrow, shaft, head, flow, root };
}

/** 기계실 가운데: 유압 펌프 받침 · 기울기 센서 상자 · 호스와 전선 */
function buildMachine(): { g: THREE.Group; needle: THREE.Group } {
  const g = named(new THREE.Group(), 'machineRoom');
  setMM(g, { kind: 'block' });
  const grey = paint(0x6f8794, { roughness: 0.5, metalness: 0.2 });
  // 기름통 + 받침 다리
  g.add(named(mesh(merge([box(-0.14, 0.14, 0.9, 1.06, -0.52, -0.2, 0.025, 0.008), box(-0.12, -0.08, 0.855, 0.905, -0.5, -0.22, 0.008, 0.002), box(0.08, 0.12, 0.855, 0.905, -0.5, -0.22, 0.008, 0.002), box(-0.155, 0.155, 1.055, 1.072, -0.535, -0.185, 0.03, 0.004)]), grey), 'oilTank'));
  // 전기 모터(가로) + 펌프
  const fins: V2[] = [[0, -0.5]];
  for (let z = -0.49; z < -0.34; z += 0.016) fins.push([0.05, z], [0.05, z + 0.007], [0.043, z + 0.009], [0.043, z + 0.014]);
  fins.push([0.05, -0.335], [0.05, -0.325], [0, -0.325]);
  const motor = latheZ(fins.map(([r, z]) => [r, z] as V2), 40).translate(0, 1.13, 0);
  g.add(named(mesh(merge([motor, box(-0.035, 0.035, 1.068, 1.1, -0.48, -0.35, 0.008, 0.002)]), paint(0x2f9e6b, { roughness: 0.4, metalness: 0.2 })), 'pumpMotor'));
  g.add(named(mesh(merge([latheZ([[0, -0.326], [0.036, -0.326], [0.036, -0.29], [0.026, -0.285], [0.026, -0.262], [0, -0.262]], 32).translate(0, 1.13, 0), box(-0.07, 0.07, 1.066, 1.155, -0.262, -0.205, 0.008, 0.004)]), steel({ color: 0xaab4be })), 'pumpValves'));
  // 기울기 센서 상자(뒷벽에 붙음)와 눈금판
  g.add(named(mesh(box(-0.13, 0.13, 1.29, 1.53, ZB - 0.004, ZB + 0.1, 0.02, 0.008), paint(0xf4f6f8, { roughness: 0.45 })), 'sensorBox'));
  const zf = ZB + 0.1;
  const dial = [latheZ([[0, zf - 0.002], [0.092, zf - 0.002], [0.092, zf + 0.012], [0.082, zf + 0.012], [0.082, zf + 0.005], [0, zf + 0.005]], 48).translate(0, 1.41, 0)];
  g.add(named(mesh(merge(dial), plastic(0x23303c)), 'sensorDial'));
  const marks: THREE.BufferGeometry[] = [];
  for (let a = -40; a <= 40; a += 10) {
    const long = a === 0 ? 0.05 : 0.058;
    marks.push(extrude(shapeFrom([[-0.002, -0.076], [0.002, -0.076], [0.002, -long], [-0.002, -long]]), 0.003, 0, 1).rotateZ(a * K.RAD).translate(0, 1.41, zf + 0.0062));
  }
  g.add(named(mesh(merge(marks), glow(0xf4f6f8, 0.4)), 'sensorMarks'));
  const needle = named(new THREE.Group(), 'sensorNeedle');
  needle.position.set(0, 1.41, zf + 0.01);
  needle.add(mesh(merge([extrude(shapeFrom([[-0.007, 0.012], [0.007, 0.012], [0.004, -0.058], [0, -0.066], [-0.004, -0.058]]), 0.004, 0.001, 2), latheZ(rodProfile(0.011, -0.006, 0.006, 0, 0.002), 24)]), glow(0xffb01f, 0.5)));
  g.add(needle);
  // 전선: 센서 → 밸브 덩어리
  g.add(named(mesh(tube([[0.05, 1.295, ZB + 0.05], [0.055, 1.24, ZB + 0.06], [0.09, 1.2, -0.42], [0.075, 1.2, -0.28], [0.045, 1.15, -0.235]], 0.0065), rubber({ color: 0x20242a })), 'sensorCable'));
  // 호스: 밸브 덩어리 → 양쪽 실린더(위 핀 가까이라 실린더가 흔들려도 붙어 있다)
  const hoses: THREE.BufferGeometry[] = [];
  const c = Math.cos(FIN_TILT * K.RAD);
  const n = Math.sin(FIN_TILT * K.RAD);
  const W = (X: number, Y: number, z: number): V3 => [FIN_X + X * c + Y * n, FIN_Y - X * n + Y * c, z];
  for (const [dy, z, y] of [[-0.04, K.ARM - 0.044, 1.135], [-0.062, K.ARM - 0.047, 1.095]] as V3[]) {
    const e = W(ARM_X, K.CYL_Y + dy, z);
    const h = tube([[0.066, y, -0.232], [0.12, y + 0.005, -0.23], [0.22, y + 0.06, -0.21], [e[0] - 0.09, e[1] - 0.005, -0.11], [e[0] - 0.012, e[1], 0.0], [e[0], e[1], z - 0.03], e], 0.0085, 64);
    hoses.push(h, mirrorX(h));
  }
  g.add(named(mesh(merge(hoses), rubber()), 'hoses'));
  return { g, needle };
}

/** 물 덩어리(x0 ~ x1, 뒤 z0 ~ 앞 z1): 윗면과 잘린 세 면. 매 프레임 높이만 고쳐 쓴다 */
function buildWater(name: string, x0: number, x1: number, z0: number, z1: number, NX: number, NZ: number): { g: THREE.Group; draw: (t: number, w: number) => void } {
  const g = named(new THREE.Group(), name);
  const X = (i: number): number => x0 + ((x1 - x0) * i) / NX;
  const Z = (j: number): number => z1 - ((z1 - z0) * j) / NZ;
  const index = (a: number, b: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
      const p = i * (b + 1) + j;
      const q = p + b + 1;
      out.push(p, q, q + 1, p, q + 1, p + 1);
    }
    return out;
  };
  const make = (a: number, b: number): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    const n = (a + 1) * (b + 1);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    geo.setIndex(index(a, b));
    return geo;
  };
  const top = make(NX, NZ);
  const NY = 12;
  const face = make(NX, NY);
  const ends = [make(NZ, NY), make(NZ, NY)];
  const deep = new THREE.Color(0x4f9fc6);
  const light = new THREE.Color(0xa9dcec);
  const foam = new THREE.Color(0xf2fbff);
  const q = new THREE.Color();
  const colour = (geo: THREE.BufferGeometry, a: number): void => {
    const c = new Float32Array((a + 1) * (NY + 1) * 3);
    for (let i = 0; i <= a; i++) for (let j = 0; j <= NY; j++) {
      q.copy(deep).lerp(light, rowU(j));
      if (j >= NY - 1) q.copy(foam);
      c.set([q.r, q.g, q.b], (i * (NY + 1) + j) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  };
  /** 물속 줄의 높이 비율. 맨 위 한 줄은 물결 가장자리의 흰 띠 */
  const rowU = (j: number): number => (j >= NY - 1 ? 1 : j / (NY - 2));
  colour(face, NX);
  for (const e of ends) colour(e, NZ);
  const matTop = plastic(0x4b9cc4, { roughness: 0.25, grain: false });
  const matSide = plastic(0xffffff, { roughness: 0.6, grain: false });
  matSide.vertexColors = true;
  const ms = [named(mesh(top, matTop), 'waterTop'), named(mesh(face, matSide), 'waterFace'), mesh(ends[0]!, matSide), mesh(ends[1]!, matSide)];
  for (const m of ms) {
    m.castShadow = false;
    m.frustumCulled = false;
    g.add(m);
  }
  setMM(g, { kind: 'flow' });
  const P = (geo: THREE.BufferGeometry): THREE.BufferAttribute => geo.getAttribute('position') as THREE.BufferAttribute;
  const N = (geo: THREE.BufferGeometry): THREE.BufferAttribute => geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) N(face).setXYZ(i * (NY + 1) + j, 0, 0, 1);
  ends.forEach((e, k) => {
    for (let i = 0; i < N(e).count; i++) N(e).setXYZ(i, k === 0 ? 1 : -1, 0, 0);
  });
  const draw = (t: number, w: number): void => {
    const h = (x: number, z: number): number => SEA + K.waveY(x, z, t, w);
    const p = P(top);
    const n = N(top);
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const x = X(i);
      const z = Z(j);
      const y = h(x, z);
      p.setXYZ(i * (NZ + 1) + j, x, y, z);
      const gx = (h(x + 0.01, z) - y) / 0.01;
      const gz = (h(x, z + 0.01) - y) / 0.01;
      const l = Math.hypot(gx, 1, gz);
      n.setXYZ(i * (NZ + 1) + j, -gx / l, 1 / l, -gz / l);
    }
    p.needsUpdate = true;
    n.needsUpdate = true;
    const col = (geo: THREE.BufferGeometry, i: number, x: number, z: number): void => {
      const y = h(x, z);
      for (let j = 0; j <= NY; j++) P(geo).setXYZ(i * (NY + 1) + j, x, j === NY ? y : 0.002 + (y - 0.018 - 0.002) * rowU(j), z);
    };
    for (let i = 0; i <= NX; i++) col(face, i, X(i), z1);
    for (let i = 0; i <= NZ; i++) {
      col(ends[0]!, i, x1, Z(i));
      col(ends[1]!, i, x0, Z(NZ - i));
    }
    for (const e of [face, ...ends]) P(e).needsUpdate = true;
  };
  return { g, draw };
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: V3;
  /** 배와 함께 움직이지 않는 이름표 */
  fixed?: boolean;
  /** 물 힘 이름표(+1 오른쪽, −1 왼쪽): 힘이 있을 때만 보이고, 힘이 위면 위에 아래면 아래에 선다 */
  force?: 1 | -1;
}

export default function buildD179(): ModernModel {
  const g = new THREE.Group();
  const rollG = named(new THREE.Group(), 'ship');
  const inShip = new THREE.Group();
  inShip.position.y = -ROLL_Y;
  rollG.add(inShip);
  g.add(rollG);

  const ship = buildShip();
  inShip.add(ship.back, ship.front);
  const machine = buildMachine();
  inShip.add(machine.g);
  const R = buildSide(1);
  const L = buildSide(-1);
  inShip.add(R.root, L.root);
  // 속을 볼 때: 배를 자른 자리 뒤의 물(앞에서 본 물결). 겉모습: 배 길이만 한 물을 배 한가운데(x = 0)에서 잘라 보는 쪽 지느러미가 드러난다
  const water = buildWater('water', -2.2, 2.2, -2.1, WATER_Z, 72, 14);
  const waterSide = buildWater('waterSide', -1.5, 0, -2.8, 2.4, 26, 40);
  g.add(water.g, waterSide.g);

  // ───────────── 지시선 끝 ─────────────
  const tHull = tip('tipHull', inShip, halfAt(1.15, 1.45) + 0.002, 1.45, 1.15);
  const tHullCut = tip('tipHullCut', inShip, -0.5635, 1.45, ZC + 0.002);
  const tFinR = tip('tipFinR', R.fin, 0.24, 0.018, 0.03);
  const tShaft = tip('tipShaft', L.fin, 0.2565, 0.004, 0.004);
  const tArm = tip('tipArm', L.fin, -ARM_X + 0.0175, 0, 0.085);
  const tCyl = tip('tipCyl', L.cyl, 0.01, -0.1, 0.0255);
  const tPump = tip('tipPump', inShip, -0.01, 1.165, -0.34);
  const tSensor = tip('tipSensor', inShip, -0.112, 1.34, ZB + 0.101);
  const tSensorR = tip('tipSensorR', inShip, 0.112, 1.36, ZB + 0.101);
  const tWave = tip('tipWave', g, 0.002, SEA - 0.02, WAVE_TIP_Z);
  // 화살표(겹쳐 그리는 층) 밖에 두어야 지시선이 그려진다 — 자리는 drawSide 가 옮긴다
  const tForceR = tip('tipForceR', R.root, 0.18, 0.12, 0.017);
  const tForceL = tip('tipForceL', L.root, -0.18, 0.12, 0.017);
  const tFlow = tip('tipFlow', R.root, 0.27, 0, 0.24);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '선체', target: tHull, k: 0.75, p: [0.75, 0.6, 1.35], fixed: true },
    { st: 0, text: '지느러미', target: tFinR, k: 0.75, p: [1.1, 0.5, -0.1], fixed: true },
    { st: 0, text: '파도', target: tWave, k: 0.7, p: [0.02, 0.95, 2.2], fixed: true },
    { st: 1, text: '지느러미', target: tFinR, k: 0.45, p: [0.93, 0.98, 0.1], fixed: true },
    { st: 1, text: '지느러미 축', target: tShaft, k: 0.45, p: [0.02, 0.95, 0.24] },
    { st: 1, text: '팔', target: tArm, k: 0.45, p: [-0.14, 0.76, 0.24] },
    { st: 1, text: '유압 실린더', target: tCyl, k: 0.45, p: [-0.72, 1.36, 0.24] },
    { st: 1, text: '유압 펌프', target: tPump, k: 0.45, p: [0.26, 1.3, -0.1] },
    { st: 1, text: '기울기 센서', target: tSensor, k: 0.45, p: [-0.3, 1.5, 0.0] },
    { st: 1, text: '흐르는 물', target: tFlow, k: 0.45, p: [0.86, 0.68, 0.25], fixed: true },
    { st: 2, text: '물 힘', target: tForceR, k: 0.6, p: [1.2, 1.05, 0.1], force: 1 },
    { st: 2, text: '물 힘', target: tForceL, k: 0.6, p: [-1.2, 1.05, 0.1], force: -1 },
    { st: 2, text: '지느러미', target: tFinR, k: 0.6, p: [1.14, 0.7, 0.1], fixed: true },
    { st: 2, text: '선체', target: tHullCut, k: 0.6, p: [-1.0, 1.72, 0.32], fixed: true },
    { st: 2, text: '기울기 센서', target: tSensorR, k: 0.6, p: [0.98, 1.74, 0.32], fixed: true }
  ];
  const wraps = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    (td.fixed === true ? g : inShip).add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  const W0 = 0.5;
  const tgt = { w: W0, e: 1 };
  const cur = { w: W0, e: 0, c: 0 }; // 파도 · 지느러미를 쓰는 정도 · 줄어든 정도
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const follow = (): void => {
    cur.w = W0;
    cur.e = K.finUse(tm);
    cur.c = K.calm(tm);
  };

  const fm = new THREE.Matrix4();
  const drawSide = (S: Side, s: number, fin: number): void => {
    S.fin.rotation.x = -fin * K.RAD;
    const c = K.cylinder(fin);
    S.cyl.rotation.x = c.tilt;
    S.rod.position.y = K.CYL_L0 - c.len;
    const a = Math.abs(fin) / K.FIN_MAX;
    S.arrow.visible = stage !== 1 && a > 0.08;
    S.arrow.rotation.z = fin >= 0 ? 0 : PI;
    const len = 0.05 + 0.3 * a;
    S.shaft.position.y = 0.024;
    S.shaft.scale.y = len;
    S.head.position.y = 0.024 + len;
    // 물길
    const tn = Math.tan(fin * K.RAD);
    const za = stage === 0 ? FLOW_A : FLOW_CUT; // 앞에서 볼 때는 잘린 배 앞의 빈 곳까지 나오지 않게
    const span = za - FLOW_B;
    let i = 0;
    LANES.forEach(([x, y], k) => {
      for (let m = 0; m < PER; m++) {
        const z = za - span * K.mod(m / PER + k * 0.377 + (tm * 0.5) / span, 1);
        const q = K.clamp(Math.min((za - z) / 0.1, (z - FLOW_B) / 0.06), 0, 1);
        fm.makeScale(q, q, q).setPosition(s * x, y + tn * K.bend(z), z);
        S.flow.setMatrixAt(i++, fm);
      }
    });
    S.flow.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    if (mode === 'auto') follow();
    const roll = K.rollOf(tm, cur.w, cur.c);
    rollG.rotation.z = roll * K.RAD;
    rollG.position.y = ROLL_Y + K.heaveOf(tm, cur.w);
    machine.needle.rotation.z = -roll * K.RAD; // 바늘은 늘 똑바로 아래
    const fin = K.finOf(tm, cur.w, cur.e);
    drawSide(L, -1, fin);
    drawSide(R, 1, -fin);
    const mid = Math.sign(fin) * (0.024 + (0.05 + (0.3 * Math.abs(fin)) / K.FIN_MAX) * 0.75);
    tForceL.position.y = mid;
    tForceR.position.y = -mid;
    (stage === 0 ? waterSide : water).draw(tm, cur.w);
    tWave.position.y = SEA - 0.03 + K.waveY(0, WAVE_TIP_Z, tm, cur.w);
    for (let i = 0; i < TAGS.length; i++) {
      const s = TAGS[i]!.force;
      wraps[i]!.visible = TAGS[i]!.st === stage && (s === undefined || L.arrow.visible);
      if (s === undefined) continue;
      const up = -s * fin >= 0; // 오른쪽 지느러미의 각은 −fin
      wraps[i]!.position.set(s * (up ? 1.2 : 0.62), up ? 1.05 : 0.38, 0.1);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    ship.front.visible = stage === 0;
    ship.faces.visible = stage !== 0;
    waterSide.g.visible = stage === 0;
    water.g.visible = stage !== 0;
    apply();
  };
  setStage(0);

  /** 멈춘 채 조작하면 목표로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (cur.w === tgt.w && cur.e === tgt.e && cur.c === tgt.e) return;
    else {
      cur.w = tgt.w;
      cur.e = tgt.e;
      cur.c = tgt.e;
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const roll = K.rollOf(tm, cur.w, cur.c);
    const fin = K.finOf(tm, cur.w, cur.e);
    const f1 = (x: number): string => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1);
    const out: MovementNote[] = [];
    out.push({ label: '선체 각', value: `${f1(roll)}°` });
    out.push({ label: '지느러미 각', value: `${f1(Math.abs(fin))}°` });
    out.push({ label: '물 힘', value: Math.abs(fin) < 2 ? '없음' : fin > 0 ? '왼쪽은 위로, 오른쪽은 아래로' : '왼쪽은 아래로, 오른쪽은 위로' });
    out.push({ label: '단계', value: cur.w < 0.02 ? '잔잔함' : cur.e < 0.05 ? '지느러미 멈춤' : K.leaning(tm) > 0 ? '기우는 것을 막는 중' : roll * fin >= 0 ? '바로 세우는 중' : '반대로 넘어가는 것을 막는 중' });
    const principle = [
      '파도에 배가 기울면 물속의 지느러미가 저절로 돌아 흔들림을 줄여요.',
      '유압 실린더가 팔을 밀면 축이 돌고, 비스듬해진 지느러미가 흐르는 물을 꺾어요.',
      '기우는 쪽은 위로, 반대쪽은 아래로 미는 두 물 힘이 배를 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '자동 재생은 지느러미를 멈춘 때와 쓰는 때를 번갈아 보여 줘요. 지느러미를 멈추면 배가 훨씬 크게 흔들려요.' });
      out.push({ label: '메모', value: '지느러미는 배의 양쪽에 하나씩 있어요. 잘 보이게 보는 쪽의 물을 잘라 냈고, 지느러미를 실물보다 조금 크게 그렸어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '파란 점 = 배가 나아갈 때 뱃머리 쪽에서 뒤로 흐르는 물. 배가 멈추면 물이 흐르지 않아 이 힘도 거의 없어요.' });
      out.push({ label: '메모', value: '속이 보이게 뱃머리 쪽을 잘라 냈어요. 실린더의 수와 놓인 방향은 제품마다 달라요.' });
    } else {
      out.push({ label: '메모', value: '빨간 화살표 = 물이 지느러미를 미는 힘. 왼쪽과 오른쪽은 화면에서 본 쪽이에요.' });
      out.push({ label: '메모', value: '센서가 기우는 빠르기도 함께 재서, 지느러미가 기울기보다 조금 먼저 돌아요. 파도는 고르게 줄여 그렸어요.' });
    }
    return out;
  };

  const VIEW0 = { pos: [3.75, 1.4, 3.4] as V3, target: [0, 1.36, 0.2] as V3 };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '파도에 배가 기울면 물속의 지느러미가 저절로 돌아 흔들림을 줄여요.', view: VIEW0 },
      { id: 'fin', label: '지느러미', hint: '유압 실린더가 팔을 밀면 축이 돌고, 비스듬해진 지느러미가 흐르는 물을 꺾어요.', view: { pos: [0.72, 1.62, 2.2], target: [0.08, 1.08, 0] } },
      { id: 'force', label: '물 힘', hint: '기우는 쪽은 위로, 반대쪽은 아래로 미는 두 물 힘이 배를 되돌려요.', view: { pos: [0.44, 1.36, 2.95], target: [0, 1.2, 0] } }
    ],
    setStage,
    controls: [
      { id: 'wave', label: '파도', min: 0, max: 100, step: 10, value: 50, unit: '%' },
      { id: 'fin', label: '지느러미', min: 0, max: 100, step: 50, value: 100, unit: '%' }
    ],
    presets: [
      { label: '잔잔', values: { wave: 0, fin: 100 } },
      { label: '보통', values: { wave: 50, fin: 100 } },
      { label: '큰 파도', values: { wave: 100, fin: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wave' && id !== 'fin') return;
      if (mode === 'auto') {
        follow();
        tgt.w = W0;
        tgt.e = 1;
      }
      mode = 'manual';
      const u = K.clamp(v, 0, 100) / 100;
      if (id === 'wave') tgt.w = u;
      else tgt.e = u;
      if (stopped()) {
        cur.w = tgt.w;
        cur.e = tgt.e;
        cur.c = tgt.e;
      }
      apply();
    },
    resetControls(): void {
      tgt.w = W0;
      tgt.e = 1;
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        const d = Math.abs(dt * speed);
        const to = (a: number, b: number, s: number): number => (Math.abs(b - a) <= s ? b : a + Math.sign(b - a) * s);
        const back = mode === 'return';
        const w = back ? W0 : tgt.w;
        const e = back ? K.finUse(tm) : tgt.e;
        cur.w = to(cur.w, w, d * 0.4);
        cur.e = to(cur.e, e, d * 1.9);
        const c = back ? K.calm(tm) : cur.e;
        cur.c = to(cur.c, c, d * 0.6);
        if (back && cur.w === w && cur.e === e && cur.c === c) mode = 'auto';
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
