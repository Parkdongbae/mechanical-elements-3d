// 140 승강기의 비상 멈춤 — 칸이 너무 빨라지면 조속기가 줄을 붙잡고, 줄이 멈춘 채 내려가는 칸이 레버로 쐐기를 끌어 올려 레일을 문다.
// 설계표 docs/modern100-sheets/140.md · 식은 kit/k140.ts. 움직임은 시각 t 와 「빠르기」 조작 값만의 닫힌 식(T = 16 초). 조작은 모든 단계에서 되고, 바꿀 때는 1초 동안 잇는다.
// 좌표는 세계 좌표(전시대 뒤판 앞면 z −0.30). 칸 묶음 car 는 position.y = 2.05 − s, 안의 좌표는 바닥 들보 밑면이 y 0.
// 2단계는 왼쪽 멈춤 장치를 x −.88 에서 잘라(삼각형을 평면에서 직접 자르고 잘린 면을 메운다) 속을 보인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k140';

const DEG = K.DEG;
const CUT_X = -0.88;
const CUT_COLOR = 0xf2c79b;
/** 칸이 쉴 때 바닥 들보 밑면의 높이(위 들보 줄 고리 위 3.03 이 승강로 천장 3.15 밑에 오게) */
const CAR_Y0 = 1.85;
/** 매다는 줄 위 끝: 승강로 천장(y 3.15~3.25) 속으로 들어가 위의 권상기로 이어진다 */
const ROPE_TOP = 3.2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도우미 ─────────────
/** 부호 s 가 −1 이면 x 범위를 거울로 뒤집은 상자 */
function bxs(s: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const a = s * x0;
  const b = s * x1;
  return boxGeo(Math.min(a, b), Math.max(a, b), y0, y1, z0, z1);
}

/** 모양(x, y)을 z0~z1 판으로 */
function extZ(shape: THREE.Shape, z0: number, z1: number, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 모양(세계 z, y)을 x0~x1 판으로 */
function extX(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, Math.abs(x1 - x0), 0, 16);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 모양(세계 x, z)을 y0~y1 판으로 */
function extY(shape: THREE.Shape, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 축이 z 인 회전체: 단면 (r, z) */
function lathZ(profile: V2[], segs = 64): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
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

// ───────────── 평면 x = c 로 자르기(x ≥ c 만 남긴다) ─────────────
interface CutResult {
  body: THREE.BufferGeometry | null;
  cap: THREE.BufferGeometry | null;
}

/** 닫힌 입체 하나를 x = c 에서 잘라 x ≥ c 쪽과, 잘린 면(−x 쪽을 보는 판)을 만든다 */
function cutOne(src: THREE.BufferGeometry, c: number, P: number[], N: number[], capP: number[]): void {
  const g = src.index !== null ? src.toNonIndexed() : src;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const get = (i: number): number[] => [pos.getX(i), pos.getY(i), pos.getZ(i), nor ? nor.getX(i) : 0, nor ? nor.getY(i) : 1, nor ? nor.getZ(i) : 0];
  const segs: [number, number, number, number][] = [];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const tri = [get(i), get(i + 1), get(i + 2)];
    const poly: number[][] = [];
    const cr: [number, number][] = [];
    for (let k = 0; k < 3; k++) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      const ia = a[0]! >= c;
      const ib = b[0]! >= c;
      if (ia) poly.push(a);
      if (ia !== ib) {
        const t = (c - a[0]!) / (b[0]! - a[0]!);
        const m = a.map((vv, j) => vv + (b[j]! - vv) * t);
        m[0] = c;
        poly.push(m);
        // 잘린 면용 점: 모서리 양 끝을 정해진 차례로 놓아 이웃 삼각형과 똑같은 값이 나오게 한다
        const swap = a[0]! > b[0]! || (a[0] === b[0] && (a[1]! > b[1]! || (a[1] === b[1] && a[2]! > b[2]!)));
        const lo = swap ? b : a;
        const hi = swap ? a : b;
        const t2 = (c - lo[0]!) / (hi[0]! - lo[0]!);
        cr.push([lo[1]! + (hi[1]! - lo[1]!) * t2, lo[2]! + (hi[2]! - lo[2]!) * t2]);
      }
    }
    for (let k = 1; k + 1 < poly.length; k++) {
      for (const p of [poly[0]!, poly[k]!, poly[k + 1]!]) {
        P.push(p[0]!, p[1]!, p[2]!);
        N.push(p[3]!, p[4]!, p[5]!);
      }
    }
    if (cr.length === 2 && (Math.abs(cr[0]![0] - cr[1]![0]) > 1e-9 || Math.abs(cr[0]![1] - cr[1]![1]) > 1e-9)) segs.push([cr[0]![0], cr[0]![1], cr[1]![0], cr[1]![1]]);
  }
  if (g !== src) g.dispose();
  if (segs.length === 0) return;
  // 선분들을 이어 고리로
  const key = (y: number, z: number): string => `${Math.round(y * 1e5)}|${Math.round(z * 1e5)}`;
  const pt = new Map<string, [number, number]>();
  const adj = new Map<string, number[]>();
  segs.forEach((s, i) => {
    const k0 = key(s[0], s[1]);
    const k1 = key(s[2], s[3]);
    pt.set(k0, [s[0], s[1]]);
    pt.set(k1, [s[2], s[3]]);
    for (const k of [k0, k1]) {
      const l = adj.get(k);
      if (l) l.push(i);
      else adj.set(k, [i]);
    }
  });
  const used = new Array<boolean>(segs.length).fill(false);
  const loops: THREE.Vector2[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const s0 = segs[i]!;
    const startKey = key(s0[0], s0[1]);
    let cur = key(s0[2], s0[3]);
    const ring: [number, number][] = [pt.get(startKey)!];
    while (cur !== startKey) {
      ring.push(pt.get(cur)!);
      const next = (adj.get(cur) ?? []).find((j) => !used[j]);
      if (next === undefined) break;
      used[next] = true;
      const sj = segs[next]!;
      const ka = key(sj[0], sj[1]);
      cur = ka === cur ? key(sj[2], sj[3]) : ka;
    }
    if (ring.length >= 3) loops.push(ring.map(([y, z]) => new THREE.Vector2(z, y)));
  }
  // 바깥 고리와 구멍 고리 나누기
  const inside = (p: THREE.Vector2, poly: THREE.Vector2[]): boolean => {
    let ins = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      const pa = poly[a]!;
      const pb = poly[b]!;
      if (pa.y > p.y !== pb.y > p.y && p.x < ((pb.x - pa.x) * (p.y - pa.y)) / (pb.y - pa.y) + pa.x) ins = !ins;
    }
    return ins;
  };
  const area = (poly: THREE.Vector2[]): number => Math.abs(THREE.ShapeUtils.area(poly));
  const depth = loops.map((l, i) => loops.reduce((n, o, j) => (j !== i && inside(l[0]!, o) ? n + 1 : n), 0));
  loops.forEach((outer, i) => {
    if (depth[i]! % 2 !== 0) return;
    const holes = loops.filter((h, j) => {
      if (depth[j] !== depth[i]! + 1 || !inside(h[0]!, outer)) return false;
      // 가장 작은 바깥 고리에 붙인다
      return loops.every((o2, k) => k === i || depth[k] !== depth[i] || !inside(h[0]!, o2) || area(o2) >= area(outer));
    });
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
    const all = [...outer, ...holes.flat()];
    for (const f of faces) {
      const a = all[f[0]!]!;
      let b = all[f[1]!]!;
      let cc = all[f[2]!]!;
      // 법선이 −x 가 되게: (b − a) × (c − a) 의 x 성분 = (b.y − a.y)(c.x − a.x) − (b.x − a.x)(c.y − a.y) (x = z, y = y)
      const nx = (b.y - a.y) * (cc.x - a.x) - (b.x - a.x) * (cc.y - a.y);
      if (nx > 0) {
        const tmp = b;
        b = cc;
        cc = tmp;
      }
      for (const p of [a, b, cc]) capP.push(c, p.y, p.x);
    }
  });
}

/** 입체 여러 개(서로 떨어진 입체)를 잘라 합친 몸체와 잘린 면 */
function cutList(list: THREE.BufferGeometry[], c: number): CutResult {
  const P: number[] = [];
  const N: number[] = [];
  const capP: number[] = [];
  for (const g of list) cutOne(g, c, P, N, capP);
  const mk = (p: number[], n: number[] | null): THREE.BufferGeometry | null => {
    if (p.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    if (n) geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    else geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array<number>(p.length / 3).fill(0).flatMap(() => [-1, 0, 0]), 3));
    return geo;
  };
  return { body: mk(P, N), cap: mk(capP, null) };
}

// ───────────── 화살표(+x 방향, 길이를 바꿀 수 있다) ─────────────
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
  headL: number;
}

function makeArrow(name: string, color: number, r = 0.013, headR = 0.04, headL = 0.09): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(r, r, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(headR, headL, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(headL / 2, 0, 0);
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
  const a = { grp, bar, head, headL };
  setArrowLen(a, 0.2);
  return a;
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.005, len - a.headL);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

// ───────────── 색 ─────────────
const STEEL = 0x9aa6b0;
const DARK = 0x4d5a64;
const GREY = 0x6b7480;
const SILVER = 0x7d8a96;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const RED = 0xe03c31;
const YELLOW = 0xe8b730;

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: [number, number, number];
  target: string;
  car: boolean;
  still?: boolean;
}

export default function buildD140(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matSteel = paint(STEEL, { metalness: 0.5, roughness: 0.4 });
  const matDark = paint(DARK);
  const matGrey = paint(GREY);
  const matSilver = paint(SILVER);
  const matCab = paint(0xd8d2c0, { roughness: 0.55 });
  const matSeam = paint(0x8a8574, { roughness: 0.6 });
  const matHoist = paint(0x3a3a3a, { roughness: 0.6 });
  const matBox = paint(SILVER);
  const matJaw = paint(BLUE);
  const matWedge = paint(ORANGE);
  const matBeam = paint(YELLOW);
  const matLever = paint(0xd64545);
  const matGovRope = paint(0xc9a25a, { roughness: 0.6 });
  const matWheel = paint(SILVER, { roughness: 0.4, metalness: 0.3 });
  const matFly = paint(GREEN, { roughness: 0.45 });
  const matMark = paint(0xf5f5f5, { roughness: 0.5 });
  const matWeightBox = paint(0x3a3a3a, { roughness: 0.6 });
  const matCut = paint(CUT_COLOR, { roughness: 0.6 });
  const matBand = glow(RED, 0.9);
  const matLamp = glow(GREEN, 0.9);

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);

  // 잘리는 왼쪽 부품: 전체 모양(0·1단계)과 잘린 모양·잘린 면(2단계)을 한 부모 안에 둔다
  const fullList: THREE.Object3D[] = [];
  const cutList2: THREE.Object3D[] = [];
  const addLeft = (parent: THREE.Object3D, name: string, list: THREE.BufferGeometry[], mat: THREE.Material, capMat: THREE.Material): void => {
    const cut = cutList(list, CUT_X);
    const full = mk(merge(list), mat, name);
    parent.add(full);
    fullList.push(full);
    if (cut.body) {
      const body = mk(cut.body, mat, `${name}Cut`);
      body.visible = false;
      parent.add(body);
      cutList2.push(body);
    }
    if (cut.cap) {
      const cap = mk(cut.cap, capMat, `${name}CutFace`);
      cap.castShadow = false;
      cap.visible = false;
      parent.add(cap);
      cutList2.push(cap);
    }
  };
  const addBoth = (parent: THREE.Object3D, name: string, listFor: (s: number) => THREE.BufferGeometry[], mat: THREE.Material, capMat: THREE.Material): void => {
    parent.add(mk(merge(listFor(1)), mat, `${name}R`));
    addLeft(parent, `${name}L`, listFor(-1), mat, capMat);
  };

  // ───────────── 고정: 가이드 레일 둘 ─────────────
  const railList = (s: number): THREE.BufferGeometry[] => {
    const l = [bxs(s, 0.83, 0.95, 0.18, 3.15, -0.03, 0.03), bxs(s, 0.95, 1.01, 0.18, 3.15, -0.1, 0.1)];
    for (const y of [0.8, 1.8, 2.8]) l.push(bxs(s, 0.95, 1.05, y - 0.04, y + 0.04, -0.3, -0.1));
    return l;
  };
  addBoth(g, 'rail', railList, matSteel, matCut);

  // 승강로 천장(위는 기계실 바닥): 뒤판 윗면(y 3.15)에 얹힌 판. 레일 위 끝이 밑면에 닿고, 매다는 줄은 구멍으로 위의 권상기까지 간다
  {
    const sh = shapeFrom([
      [-1.1, -0.42],
      [1.1, -0.42],
      [1.1, 0.14],
      [-1.1, 0.14]
    ]);
    sh.holes.push(circlePath(0, 0, 0.11)); // 매다는 줄이 지나는 구멍
    g.add(mk(extY(sh, 3.15, 3.25), paint(0xb9b6ae, { roughness: 0.8 }), 'shaftCeiling'));
  }

  // ───────────── 칸 묶음 ─────────────
  const car = named(new THREE.Group(), 'car');
  car.position.y = CAR_Y0;
  g.add(car);

  car.add(mk(boxGeo(-0.77, 0.77, 0, 0.1, -0.26, 0.3), matDark, 'plank'));
  car.add(mk(boxGeo(-0.68, 0.68, 0.1, 1.0, -0.24, 0.3), matCab, 'cab'));
  car.add(mk(merge([boxGeo(-0.302, -0.298, 0.15, 0.95, 0.3, 0.303), boxGeo(0.298, 0.302, 0.15, 0.95, 0.3, 0.303)]), matSeam, 'doorSeam'));
  car.add(mk(merge([bxs(1, 0.7, 0.76, 0.1, 1.0, -0.05, 0.05), bxs(-1, 0.7, 0.76, 0.1, 1.0, -0.05, 0.05)]), matDark, 'stiles'));
  car.add(mk(merge([boxGeo(-0.78, 0.78, 1.0, 1.1, -0.08, 0.08), boxGeo(-0.1, 0.1, 1.1, 1.18, -0.04, 0.04)]), matDark, 'crosshead'));

  // 위 안내 신발(날이 지나는 홈은 바깥으로 열림)
  const shoeList = (s: number): THREE.BufferGeometry[] => [bxs(s, 0.78, 0.93, 1.0, 1.1, 0.04, 0.08), bxs(s, 0.78, 0.93, 1.0, 1.1, -0.08, -0.04), bxs(s, 0.78, 0.8, 1.0, 1.1, -0.04, 0.04)];
  addBoth(car, 'guideShoe', shoeList, matGrey, matCut);

  // 멈춤 장치 상자: 바깥 x .77~.93, y −.06~.29, z ±.24. 속 빈 곳 x .845~.915·y −.03~.26·z ±.21. 날 홈 z ±.05(x .80~.93)
  const boxList = (s: number): THREE.BufferGeometry[] => {
    const l: THREE.BufferGeometry[] = [bxs(s, 0.77, 0.8, -0.06, -0.03, -0.24, 0.24), bxs(s, 0.77, 0.8, 0.26, 0.29, -0.24, 0.24)];
    for (const zs of [1, -1]) {
      const z0 = zs > 0 ? 0.05 : -0.24;
      const z1 = zs > 0 ? 0.24 : -0.05;
      const shape = shapeFrom([
        [s * 0.8, z0],
        [s * 0.93, z0],
        [s * 0.93, z1],
        [s * 0.8, z1]
      ]);
      shape.holes.push(circlePath(s * 0.88, zs * 0.07, 0.015)); // 당김 막대 구멍(r .015)
      l.push(extY(shape, -0.06, -0.03));
      l.push(bxs(s, 0.8, 0.93, 0.26, 0.29, z0, z1));
      l.push(bxs(s, 0.77, 0.93, -0.03, 0.26, zs * 0.21, zs * 0.24)); // 옆 벽
      l.push(bxs(s, 0.8, 0.845, -0.03, 0.26, zs > 0 ? 0.05 : -0.21, zs > 0 ? 0.21 : -0.05)); // 안쪽 벽(홈 둘레)
      l.push(bxs(s, 0.915, 0.93, -0.03, 0.26, zs > 0 ? 0.05 : -0.21, zs > 0 ? 0.21 : -0.05)); // 바깥 벽(홈 둘레)
    }
    l.push(bxs(s, 0.77, 0.8, -0.03, 0.26, -0.21, 0.21)); // 안쪽 벽 가운데(홈 뒤)
    return l;
  };
  addBoth(car, 'gearBox', boxList, matBox, matCut);

  // 턱 넷: 날 쪽 면이 경사(y 0 에서 z .10, y .24 에서 z .04), 바깥 면 z .13. z 로만 j 만큼 바깥으로 민다
  const jawGroups: { grp: THREE.Group; zs: number }[] = [];
  const jawShape = (zs: number): THREE.Shape =>
    shapeFrom([
      [zs * 0.1, 0],
      [zs * 0.13, 0],
      [zs * 0.13, 0.24],
      [zs * 0.04, 0.24]
    ]);
  for (const s of [1, -1]) {
    for (const zs of [1, -1]) {
      const grp = named(new THREE.Group(), `jaw_${s}_${zs}`);
      car.add(grp);
      const geo = extX(jawShape(zs), s * 0.85, s * 0.91);
      if (s > 0) grp.add(mk(geo, matJaw, 'jaw'));
      else addLeft(grp, 'jaw', [geo], matJaw, matJaw);
      jawGroups.push({ grp, zs });
    }
  }

  // 턱 뒤 용수철 넷(길이 .08 → .065)
  const jawSprings: { sp: ReturnType<typeof coilSpring>; zs: number; s: number }[] = [];
  for (const s of [1, -1]) {
    for (const zs of [1, -1]) {
      const sp = coilSpring(`jawSpring_${s}_${zs}`, 3, 0.025, 0.01, 0x5b6670);
      sp.group.position.set(s * 0.88, 0.12, zs * 0.13);
      sp.group.rotation.y = zs > 0 ? -Math.PI / 2 : Math.PI / 2;
      sp.set(0.08);
      car.add(sp.group);
      jawSprings.push({ sp, zs, s });
    }
  }

  // 쐐기 넷: 날 쪽 면 z ±.04 의 세로 면(가는 가로 홈 4줄), 바깥 면은 기울기 .25. 쉴 때 턱 경사면에 기대어 위로 올라가며 날 쪽으로 미끄러진다
  const wedgeShape = (zs: number): THREE.Shape => {
    const p: V2[] = [
      [0.04, 0],
      [0.1, 0],
      [0.065, 0.14],
      [0.04, 0.14]
    ];
    for (const y of [0.12, 0.09, 0.06, 0.03]) p.push([0.04, y], [0.044, y], [0.044, y - 0.01], [0.04, y - 0.01]);
    return shapeFrom(p.map(([z, y]) => [zs * z, y] as V2));
  };
  const wedgeGroups: { grp: THREE.Group; zs: number }[] = [];
  for (const s of [1, -1]) {
    for (const zs of [1, -1]) {
      const grp = named(new THREE.Group(), `wedge_${s}_${zs}`);
      car.add(grp);
      const geo = extX(wedgeShape(zs), s * 0.85, s * 0.91);
      if (s > 0) grp.add(mk(geo, matWedge, 'wedge'));
      else addLeft(grp, 'wedge', [geo], matWedge, matWedge);
      wedgeGroups.push({ grp, zs });
    }
  }

  // 당김 막대 넷(원기둥 r .008, 길이 .18, 위 끝이 쐐기 밑면)
  const rodGroups: THREE.Group[] = [];
  for (const s of [1, -1]) {
    const grp = named(new THREE.Group(), `rods_${s}`);
    car.add(grp);
    const list = [cylGeo('y', 0.008, -0.18, 0, s * 0.88, 0.07, 16), cylGeo('y', 0.008, -0.18, 0, s * 0.88, -0.07, 16)];
    if (s > 0) grp.add(mk(merge(list), matDark, 'pullRods'));
    else addLeft(grp, 'pullRods', list, matDark, matDark);
    rodGroups.push(grp);
  }

  // 당김 들보 둘(앞·뒤 막대 + 가로대 둘) — 칸에 대해 위로 w
  const beamG = named(new THREE.Group(), 'liftBeamG');
  car.add(beamG);
  {
    const l: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [
      [-0.9, -0.62],
      [-0.58, 0.58],
      [0.62, 0.92]
    ] as [number, number][])
      l.push(boxGeo(x0, x1, -0.22, -0.18, 0.055, 0.095));
    for (const [x0, x1] of [
      [-0.9, -0.62],
      [-0.58, 0.58],
      [0.62, 0.9]
    ] as [number, number][])
      l.push(boxGeo(x0, x1, -0.22, -0.18, -0.095, -0.055));
    l.push(boxGeo(-0.62, -0.58, -0.22, -0.18, -0.095, 0.095), boxGeo(0.58, 0.62, -0.22, -0.18, -0.095, 0.095));
    addLeft(beamG, 'liftBeams', l, matBeam, matBeam);
    beamG.add(mk(cylGeo('z', 0.01, 0.095, 0.295, 0.9, -0.2, 16), matDark, 'beamPin'));
  }
  // 들보 안내 넷(칸에 붙어 선다)
  car.add(
    mk(
      merge([bxs(1, 0.56, 0.64, -0.25, 0, 0.1, 0.13), bxs(1, 0.56, 0.64, -0.25, 0, -0.13, -0.1), bxs(-1, 0.56, 0.64, -0.25, 0, 0.1, 0.13), bxs(-1, 0.56, 0.64, -0.25, 0, -0.13, -0.1)]),
      matGrey,
      'beamGuides'
    )
  );

  // 당김 레버: 핀 (.60, −.20). 받침판(바닥 들보에 매달림) + 핀 + 팔(긴 구멍) + 줄 고리 원판 + 되돌림 용수철
  car.add(mk(boxGeo(0.56, 0.64, -0.26, 0, 0.22, 0.25), matGrey, 'leverBracket'));
  car.add(mk(cylGeo('z', 0.018, 0.25, 0.295, 0.6, -0.2, 24), matDark, 'leverPin'));
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(0.6, -0.2, 0);
  car.add(leverG);
  {
    // 팔 윤곽(핀 자리가 원점): 반폭 .025, 끝 원판 r .03 (x .60)
    const hx = 0.6 - Math.sqrt(0.03 * 0.03 - 0.025 * 0.025);
    const a = Math.atan2(0.025, 0.6 - hx);
    const sh = new THREE.Shape();
    const px = Math.sqrt(0.03 * 0.03 - 0.025 * 0.025);
    sh.moveTo(px, -0.025);
    sh.lineTo(hx, -0.025);
    sh.absarc(0.6, 0, 0.03, -(Math.PI - a), Math.PI - a, false);
    sh.lineTo(px, 0.025);
    sh.absarc(0, 0, 0.03, Math.atan2(0.025, px), 2 * Math.PI - Math.atan2(0.025, px), false);
    sh.holes.push(circlePath(0, 0, 0.018));
    sh.holes.push(shapeFrom([[0.275, -0.012], [0.325, -0.012], [0.325, 0.012], [0.275, 0.012]]));
    leverG.add(mk(extZ(sh, 0.25, 0.29, 32), matLever, 'lever'));
  }
  const levSpring = coilSpring('leverSpring', 3, 0.02, 0.008, 0x5b6670);
  levSpring.group.position.set(0.7, -0.175, 0.27);
  levSpring.group.rotation.z = Math.PI / 2;
  levSpring.set(0.175);
  car.add(levSpring.group);

  // 칸 무게·빠르기 화살표
  const weightArrow = makeArrow('weight', ORANGE);
  weightArrow.grp.position.set(0, 0.55, 0.32);
  weightArrow.grp.rotation.z = -Math.PI / 2;
  setArrowLen(weightArrow, 0.35);
  car.add(weightArrow.grp);
  const speedArrow = makeArrow('speedArrow', 0x1b6fd0);
  speedArrow.grp.position.set(0.4, 0.55, 0.32);
  car.add(speedArrow.grp);
  const grips: Arrow[] = [];
  for (const zs of [1, -1]) {
    const a = makeArrow('grip', BLUE, 0.01, 0.025, 0.03);
    a.grp.rotation.y = zs > 0 ? Math.PI / 2 : -Math.PI / 2; // +z 쪽 쐐기에서는 −z 로, −z 쪽에서는 +z 로
    setArrowLen(a, 0.05);
    car.add(a.grp);
    grips.push(a);
  }

  // 매다는 줄 셋(칸 밖, 위 끝 고정)
  const hoist: THREE.Mesh[] = [];
  for (const x of [-0.05, 0, 0.05]) {
    const m = mk(cylGeo('y', 0.012, -0.5, 0.5, x, 0, 12), matHoist, 'hoistRope');
    g.add(m);
    hoist.push(m);
  }

  // ───────────── 조속기(고정 받침 + 도는 바퀴 + 원심 추 + 걸림 톱니 + 스위치) ─────────────
  const [GX, GY] = K.GOV_C;
  const [TX, TY] = K.TEN_C;
  g.add(mk(boxGeo(GX - 0.08, GX + 0.08, 2.7, 3.2, -0.3, -0.26), matDark, 'govBracket'));
  g.add(mk(cylGeo('z', 0.03, -0.26, 0.33, GX, GY, 32), matSteel, 'govAxle'));
  // 걸림 톱니: 바깥 r .26, 안쪽에 12개 이(걸리는 면은 반지름 방향, 세계 각 3.75 rad + 30°k)
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, K.RATCHET_OUT_R, 0, 2 * Math.PI, false);
    const pts: V2[] = [];
    const M = 6;
    for (let k = 0; k < K.RATCHET_N; k++) {
      const a0 = K.LOCK_ANGLE + (k * 2 * Math.PI) / K.RATCHET_N;
      for (let m = 0; m <= M; m++) {
        const a = a0 + (m / M) * ((2 * Math.PI) / K.RATCHET_N);
        const r = K.RATCHET_TIP_R + (K.RATCHET_VALLEY_R - K.RATCHET_TIP_R) * (m / M);
        pts.push([r * Math.cos(a), r * Math.sin(a)]);
      }
    }
    const hole = new THREE.Path();
    pts.forEach(([x, y], i) => (i === 0 ? hole.moveTo(x, y) : hole.lineTo(x, y)));
    hole.closePath();
    sh.holes.push(hole);
    const ring = mk(extZ(sh, 0.29, 0.32, 96), matGrey, 'ratchet');
    ring.position.set(GX, GY, 0);
    g.add(ring);
  }
  // 걸림 톱니 받침 기둥 넷(바깥 r .235 — 줄과 겹치지 않는 각)
  for (const k of [0, 1, 2, 3]) {
    const a = (k * Math.PI) / 2;
    const x = GX + 0.235 * Math.cos(a);
    const y = GY + 0.235 * Math.sin(a);
    g.add(mk(cylGeo('z', 0.01, k % 2 === 1 ? -0.26 : -0.3, 0.29, x, y, 12), matDark, 'ratchetPost'));
  }
  // 줄 멈춤 표시(빨강 띠): 걸림 톱니 위쪽
  const stopMark = mk(extZ(annularSector(0.225, 0.255, 75 * DEG, 105 * DEG), 0.32, 0.323, 16), matBand, 'stopMark');
  stopMark.castShadow = false;
  stopMark.position.set(GX, GY, 0);
  stopMark.visible = false;
  g.add(stopMark);

  // 조속기 바퀴(축 z, 줄 홈, 앞면에 방사 줄 셋)
  const wheelProfile = (hole: number): V2[] => [
    [hole, 0.25],
    [0.19, 0.25],
    [0.19, 0.262],
    [0.172, 0.262],
    [0.172, 0.278],
    [0.19, 0.278],
    [0.19, 0.29],
    [hole, 0.29],
    [hole, 0.25]
  ];
  const spokes = (): THREE.BufferGeometry => {
    const l: THREE.BufferGeometry[] = [];
    for (const deg of [75, 195, 315]) {
      const b = boxGeo(0.05, 0.17, -0.01, 0.01, 0.29, 0.295);
      b.rotateZ(deg * DEG);
      l.push(b);
    }
    return merge(l);
  };
  const wheelG = named(new THREE.Group(), 'govWheelG');
  wheelG.position.set(GX, GY, 0);
  g.add(wheelG);
  wheelG.add(mk(lathZ(wheelProfile(0.031)), matWheel, 'govSheave'));
  wheelG.add(mk(spokes(), matWheel, 'govSpokes'));

  // 원심 추 둘: 핀 Q 둘레로 도는 굽은 추(몸 + 끝의 갈고리 + 당기는 용수철)
  const [QX, QY] = K.FLY_Q;
  const flies: { arm: THREE.Group; sp: ReturnType<typeof coilSpring>; base: THREE.Group }[] = [];
  const ANCHOR: [number, number] = [0.05, 0.0];
  const BLOB: [number, number] = [0.16 - QX, -0.065 - QY];
  for (let w = 0; w < 2; w++) {
    const base = named(new THREE.Group(), `flyBase${w}`);
    base.rotation.z = w * Math.PI;
    wheelG.add(base);
    base.add(mk(cylGeo('z', 0.012, 0.29, 0.322, QX, QY, 16), matDark, 'flyPin'));
    base.add(mk(cylGeo('z', 0.01, 0.29, 0.32, ANCHOR[0], ANCHOR[1], 16), matDark, 'springPeg'));
    const arm = named(new THREE.Group(), 'flyArm');
    arm.position.set(QX, QY, 0);
    base.add(arm);
    // 열린 자세(e = 1)의 모양, 핀 자리가 원점
    const bar = stadiumShape(0, 0, 0.0625, 0.0775, 0.013);
    const head = shapeFrom([
      [0.19 - QX, 0 - QY],
      [0.215 - QX, 0 - QY],
      [0.213 - QX, -0.03 - QY],
      [0.185 - QX, -0.045 - QY]
    ]);
    const blob = new THREE.Shape();
    blob.absarc(BLOB[0], BLOB[1], 0.03, 0, 2 * Math.PI, false);
    // 핀 둘레는 윗면(z .32)이 핀 끝 .322 보다 낮게
    arm.add(mk(merge([extZ(bar, 0.295, 0.32, 16), extZ(head, 0.295, 0.32), extZ(blob, 0.295, 0.32, 24)]), matFly, 'flyweight'));
    const sp = coilSpring(`flySpring${w}`, 4, 0.012, 0.005, 0x5b6670);
    sp.group.position.z = 0.3075;
    base.add(sp.group);
    flies.push({ arm, sp, base });
  }
  const updateFly = (e: number): void => {
    const al = K.flyAlpha(e);
    const ca = Math.cos(al);
    const sa = Math.sin(al);
    for (const f of flies) {
      f.arm.rotation.z = al;
      // 추 몸통 중심(핀 둘레로 돌린 자리)에서 용수철 끝까지
      const bx = QX + BLOB[0] * ca - BLOB[1] * sa;
      const by = QY + BLOB[0] * sa + BLOB[1] * ca;
      const dx = bx - ANCHOR[0];
      const dy = by - ANCHOR[1];
      const d = Math.hypot(dx, dy);
      f.sp.group.position.x = ANCHOR[0];
      f.sp.group.position.y = ANCHOR[1];
      f.sp.group.rotation.z = Math.atan2(dy, dx);
      f.sp.set(d - 0.03);
    }
  };

  // 넘침 스위치: 상자 + 등(색으로만 보인다). 받침 기둥이 뒤판에 붙는다
  g.add(mk(boxGeo(1.68, 1.86, 2.85, 3.05, 0.2, 0.32), matDark, 'switchBox'));
  g.add(mk(boxGeo(1.74, 1.8, 2.9, 3.0, -0.3, 0.2), matDark, 'switchStem'));
  const lamp = mk(new THREE.SphereGeometry(0.035, 24, 16), matLamp, 'switchLamp');
  lamp.position.set(1.77, 3.085, 0.27);
  lamp.castShadow = false;
  g.add(lamp);

  // ───────────── 긴장 도르래와 추 ─────────────
  const pulleyG = named(new THREE.Group(), 'tensionPulleyG');
  pulleyG.position.set(TX, TY, 0);
  g.add(pulleyG);
  pulleyG.add(mk(lathZ(wheelProfile(0.021)), matWheel, 'tensionPulley'));
  pulleyG.add(mk(spokes(), matWheel, 'pulleySpokes'));
  g.add(mk(cylGeo('z', 0.02, 0.25, 0.3, TX, TY, 24), matSteel, 'pulleyAxle'));
  g.add(mk(boxGeo(1.37, 1.39, 0.18, 0.7, 0.185, 0.215), matDark, 'weightPost'));
  g.add(mk(boxGeo(1.34, 1.42, 0.34, 0.62, 0.215, 0.25), matDark, 'tensionYoke'));
  g.add(
    mk(
      merge([boxGeo(1.32, 1.37, 0.26, 0.34, 0.17, 0.25), boxGeo(1.39, 1.44, 0.26, 0.34, 0.17, 0.25), boxGeo(1.37, 1.39, 0.26, 0.34, 0.215, 0.25), boxGeo(1.37, 1.39, 0.26, 0.34, 0.17, 0.185)]),
      matWeightBox,
      'tensionWeight'
    )
  );

  // ───────────── 조속기 줄(세계, z .27) ─────────────
  const ropeR = 0.008;
  const unit = (): THREE.BufferGeometry => new THREE.CylinderGeometry(ropeR, ropeR, 1, 10);
  const ropeUp = mk(unit(), matGovRope, 'govRopeUp');
  const ropeDown = mk(unit(), matGovRope, 'govRopeDown');
  g.add(ropeUp, ropeDown);
  g.add(mk(cylGeo('y', ropeR, TY, GY, TX + K.WHEEL_R, K.ROPE_Z, 10), matGovRope, 'govRopeRight'));
  {
    const arcA = new THREE.TorusGeometry(K.WHEEL_R, ropeR, 8, 48, Math.PI);
    arcA.translate(GX, GY, K.ROPE_Z);
    g.add(mk(arcA, matGovRope, 'govRopeArcTop'));
    const arcB = new THREE.TorusGeometry(K.WHEEL_R, ropeR, 8, 48, Math.PI);
    arcB.rotateZ(Math.PI);
    arcB.translate(TX, TY, K.ROPE_Z);
    g.add(mk(arcB, matGovRope, 'govRopeArcBottom'));
  }
  const marks: THREE.Mesh[] = [];
  for (let i = 0; i < K.MARK_A.length; i++) {
    const m = mk(new THREE.SphereGeometry(0.01, 12, 8), matMark, `ropeMark${i + 1}`);
    m.userData.noAO = true;
    g.add(m);
    marks.push(m);
  }
  // 레버 끝 원판(줄 고리). 레버(z .25~.29)와 면이 겹쳐 얼룩지지 않게 앞뒤로 .006 씩 내민다
  const tieDisc = mk(cylGeo('z', 0.032, 0.244, 0.296, 0.6, 0, 24), matSilver, 'ropeEye');
  leverG.add(tieDisc);

  // ───────────── 지시선 끝 ─────────────
  tipMesh('tipCab', car, -0.4, 0.85, 0.3);
  tipMesh('tipRail', g, -0.89, 2.5, 0.03);
  tipMesh('tipGov', g, GX + 0.236 * Math.cos(45 * DEG), GY + 0.236 * Math.sin(45 * DEG), 0.32); // 걸림 톱니 고리 위쪽(줄 표시 점이 지나지 않는 곳)
  tipMesh('tipGovRope', g, TX + K.WHEEL_R, 1.7, K.ROPE_Z);
  tipMesh('tipBoxFront', car, -0.85, 0.1, 0.24);
  tipMesh('tipLever', leverG, 0.4, 0, 0.29);
  tipMesh('tipPulley', g, TX - K.WHEEL_R, TY, 0.29);
  tipMesh('tipHoist', g, 0.05, 3.1, 0.012); // 칸이 쉴 때도 보이는 줄 토막(고리 위 3.03 ~ 천장 3.15)
  tipMesh('tipFly', flies[0]!.arm, BLOB[0], BLOB[1], 0.32); // 추 몸통 — 바퀴와 함께 돌므로 지시선 끝도 따라간다
  tipMesh('tipRatchet', g, GX + 0.236 * Math.cos(250 * DEG), GY + 0.236 * Math.sin(250 * DEG), 0.32);
  tipMesh('tipSheave', g, GX + 0.1 * Math.cos(-100 * DEG), GY + 0.1 * Math.sin(-100 * DEG), 0.29); // 추가 걸리는 각(155°·215° 둘레)과 떨어진 바퀴 앞면
  tipMesh('tipLamp', g, 1.77, 3.12, 0.27);
  const tipWedge = tipMesh('tipWedge', car, -0.88, 0.07, 0.07);
  tipMesh('tipBlade', car, -0.88, 0.2, 0);
  tipMesh('tipJaw', car, -0.88, 0.18, -0.1);
  tipMesh('tipSpring', car, -0.88, 0.12, 0.17);
  const tipRod = tipMesh('tipRod', car, -0.88, -0.1, 0.07);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const BX = -0.85;
  const BY = 0.115;
  const LX = -1.08; // 2단계 이름표는 잘린 면(x −.88)과 왼쪽 레일 받침쇠(x −1.05)보다 카메라 쪽에 둔다
  const TAGS: TagDef[] = [
    { stage: 0, text: '승강기 칸', k: 0.62, pos: [-0.3, 0.68, 0.45], target: 'tipCab', car: true },
    { stage: 0, text: '매다는 줄(위 권상기로)', k: 0.54, pos: [-0.7, 3.06, 0.45], target: 'tipHoist', car: false },
    { stage: 0, text: '가이드 레일', k: 0.58, pos: [-1.55, 2.45, 0.4], target: 'tipRail', car: false },
    { stage: 0, text: '조속기', k: 0.6, pos: [0.75, 3.3, 0.4], target: 'tipGov', car: false },
    { stage: 0, text: '조속기 줄', k: 0.56, pos: [1.85, 1.7, 0.4], target: 'tipGovRope', car: false },
    { stage: 0, text: '비상 멈춤 장치', k: 0.58, pos: [-0.3, -0.55, 0.45], target: 'tipBoxFront', car: true },
    { stage: 0, text: '당김 레버', k: 0.56, pos: [0.55, -0.6, 0.45], target: 'tipLever', car: true },
    { stage: 0, text: '긴장 도르래(추)', k: 0.54, pos: [0.7, 0.45, 0.4], target: 'tipPulley', car: false },
    { stage: 1, text: '원심 추', k: 0.4, pos: [1.17, 3.25, 0.45], target: 'tipFly', car: false },
    { stage: 1, text: '걸림 톱니', k: 0.4, pos: [1.21, 2.63, 0.45], target: 'tipRatchet', car: false },
    { stage: 1, text: '조속기 바퀴', k: 0.4, pos: [1.76, 2.66, 0.45], target: 'tipSheave', car: false, still: true },
    { stage: 1, text: '넘침 스위치 등', k: 0.4, pos: [1.8, 3.25, 0.4], target: 'tipLamp', car: false },
    // 휴대전화 폭에서 잘리지 않게 z ±.2 안에 둔다(화면 오른쪽이 칸 앞 +z)
    { stage: 2, text: '쐐기', k: 0.4, pos: [LX, BY + 0.21, 0.19], target: 'tipWedge', car: true },
    { stage: 2, text: '레일 날', k: 0.4, pos: [LX, BY + 0.28, -0.03], target: 'tipBlade', car: true },
    { stage: 2, text: '턱(경사면)', k: 0.4, pos: [LX, BY + 0.17, -0.2], target: 'tipJaw', car: true },
    { stage: 2, text: '턱 뒤 용수철', k: 0.4, pos: [LX, BY - 0.07, 0.19], target: 'tipSpring', car: true },
    { stage: 2, text: '당김 막대', k: 0.4, pos: [LX, BY - 0.25, 0.14], target: 'tipRod', car: true }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.car ? car : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 조작: 「빠르기」(정해진 빠르기의 %). 자동으로 볼 때는 K.P_AUTO(브레이크 고장으로 150% 까지 빨라지려는 경우)
  let manual = false;
  let pct = K.P_AUTO;
  let mOff = 0; // 조작 주기의 시작(tm 기준). 조작 중에는 c = tm − mOff 의 닫힌 식
  let snap: K.St | null = null; // 값을 바꾼 순간의 자세 — BLEND 초 동안 새 자세로 잇는다
  let bT0 = 0;
  const BLEND = 1.0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 반영된다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const phase = (): number => (manual ? tm - mOff : tm);
  const target = (): K.St => K.stateAt(phase(), manual ? pct : K.P_AUTO);
  const now = (): K.St => {
    const b = target();
    if (!snap) return b;
    const w = K.S(Math.abs(tm - bT0) / BLEND);
    if (w >= 1) {
      snap = null;
      return b;
    }
    return K.blendSt(snap, b, w);
  };
  let cur: K.St = K.stateAt(0, K.P_AUTO);
  let prevLocked = false;
  let prevTouched = false;
  let lampOn: boolean | null = null;
  const pa: [number, number] = [0, 0];
  const tieW: [number, number] = [0, 0];
  const followRef: [number, number, number] = [0, 0, 0];

  const place = (m: THREE.Mesh, x0: number, y0: number, x1: number, y1: number, z: number): void => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    m.scale.y = Math.hypot(dx, dy);
    m.rotation.z = Math.atan2(-dx, dy);
  };

  const apply = (): void => {
    const s = now();
    cur = s;
    const cy = CAR_Y0 - s.s;
    car.position.y = cy;

    // 매다는 줄: 칸 위 고리에서 승강로 천장 구멍 속(y 3.20)까지 — 그 위 기계실의 권상기로 이어진다
    const hb = cy + 1.18;
    for (const m of hoist) {
      m.scale.y = ROPE_TOP - hb;
      m.position.y = (hb + ROPE_TOP) / 2;
    }

    // 레버·되돌림 용수철·들보·막대·쐐기·턱
    leverG.rotation.z = s.phi;
    const topY = K.leverTopAt70(s.phi);
    levSpring.group.position.y = topY;
    levSpring.set(-topY);
    beamG.position.y = s.w;
    for (const r of rodGroups) r.position.y = s.w;
    for (const wd of wedgeGroups) wd.grp.position.set(0, s.w, -wd.zs * s.wz);
    for (const jw of jawGroups) jw.grp.position.z = jw.zs * s.j;
    for (const js of jawSprings) {
      js.sp.group.position.z = js.zs * (0.13 + s.j);
      js.sp.set(0.08 - s.j);
    }

    // 조속기 바퀴·긴장 도르래·원심 추
    wheelG.rotation.z = s.psi;
    pulleyG.rotation.z = s.psi;
    updateFly(s.e);

    // 조속기 줄: 레버 끝(원판) → 위로 조속기 바퀴, 아래로 긴장 도르래
    const tip = K.leverTip(s.phi);
    tieW[0] = tip[0];
    tieW[1] = cy + tip[1];
    const nx = -Math.sin(s.phi);
    const ny = Math.cos(s.phi);
    place(ropeUp, tieW[0] + nx * 0.03, tieW[1] + ny * 0.03, GX - K.WHEEL_R, GY, K.ROPE_Z);
    place(ropeDown, tieW[0] - nx * 0.03, tieW[1] - ny * 0.03, TX - K.WHEEL_R, TY, K.ROPE_Z);
    for (let i = 0; i < marks.length; i++) {
      K.ropePoint(K.MARK_A[i]!, tieW, pa);
      marks[i]!.position.set(pa[0], pa[1], K.ROPE_Z);
    }

    // 넘침 스위치 등과 줄 멈춤 띠
    if (lampOn !== s.lamp) {
      lampOn = s.lamp;
      matLamp.color.set(s.lamp ? RED : GREEN);
      matLamp.emissive.set(s.lamp ? RED : GREEN);
    }
    stopMark.visible = s.gov === 'grab';

    // 화살표
    weightArrow.grp.visible = s.weight;
    const moving = Math.abs(s.v) > 0.02;
    speedArrow.grp.visible = moving;
    if (moving) {
      speedArrow.grp.rotation.z = s.v > 0 ? -Math.PI / 2 : Math.PI / 2;
      setArrowLen(speedArrow, Math.max(0.12, 1.2 * Math.abs(s.v)));
    }
    const gripOn = stage === 2 && s.w > 0.04;
    grips.forEach((a, i) => {
      a.grp.visible = gripOn;
      const zs = i === 0 ? 1 : -1;
      a.grp.position.set(-0.872, s.w + 0.07, zs * 0.08);
    });

    // 지시선 끝(쐐기·막대)
    tipWedge.position.set(-0.88, s.w + 0.07, 0.07);
    tipRod.position.set(-0.88, -0.1 + s.w, 0.07);

    // 왼쪽 부품: 2단계에서만 자른 모양
    for (const o of fullList) o.visible = stage < 2;
    for (const o of cutList2) o.visible = stage === 2;
    for (const { w, def } of wraps) w.visible = def.stage === stage;
  };

  /** 소리를 내지 않는 호출(단계·조작) 뒤에는 「걸림·닿음」 기억을 지금 자세로 맞춘다 */
  const syncPrev = (): void => {
    prevLocked = cur.locked;
    prevTouched = cur.touched;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
    syncPrev();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'speed' || !Number.isFinite(v)) return;
    const p = K.clamp(v, 0, 200);
    if (stopped()) {
      // 정지 중이거나 아직 움직인 적이 없으면: 주기의 같은 자리에서 새 빠르기의 자세로 바로
      if (!manual) mOff = 0;
      snap = null;
    } else {
      // 재생 중: 지금 자세에서 이어 가며, 사건(빨라짐)이 이미 시작됐으면 새 빠르기로 처음부터 다시 출발한다
      snap = cur;
      bT0 = tm;
      const c = K.mod(phase(), K.T);
      if (!manual) mOff = 0;
      if (c >= 3) mOff = tm;
    }
    manual = true;
    pct = p;
    apply();
    syncPrev();
  };
  const resetControls = (): void => {
    if (!manual) return;
    snap = stopped() ? null : cur;
    bT0 = tm;
    manual = false;
    apply();
    syncPrev();
  };

  // ───────────── 화면 문구 ─────────────
  const MODE: Record<K.Mode, string> = {
    rest: '멈춤',
    down: '내려감',
    fast: '빨라짐',
    cut: '스위치가 전기를 끊음(브레이크 고장으로 계속 빨라짐)',
    brake: '스위치가 전기를 끊어 브레이크로 서는 중',
    floor: '층에 서는 중',
    grab: '조속기가 줄을 붙잡음',
    fill: '쐐기가 틈을 메움',
    bite: '쐐기가 레일을 묾',
    hold: '레일을 문 채 멈춤',
    held: '멈춤',
    release: '다시 풀기: 칸을 위로 올려 쐐기를 뺌',
    up: '위로 올라감'
  };
  const GOV: Record<K.Gov, string> = { watch: '살펴봄', cut: '스위치 끊음', grab: '줄을 붙잡음' };
  const KIND: Record<K.Kind, string> = {
    stop: '한계보다 느려 평소처럼 층에 서요',
    switch: `${K.P_SWITCH}%를 넘어 스위치가 전기를 끊고 브레이크로 서요(쐐기는 물지 않음)`,
    trip: `${K.P_TRIP}%를 넘어 조속기가 줄을 붙잡고 쐐기가 레일을 물어요`
  };
  const notes = (): MovementNote[] => {
    const s = cur;
    const out: MovementNote[] = [];
    out.push({ label: '칸 빠르기', value: `정해진 빠르기의 ${Math.round((Math.abs(s.v) / K.V_RATED) * 100)}%` });
    out.push({ label: manual ? '고른 빠르기' : '빠르기(자동)', value: `${Math.round(s.p)}% — ${KIND[s.kind]}` });
    out.push({ label: '한계', value: `스위치 ${K.P_SWITCH}% · 줄 붙잡음 ${K.P_TRIP}%` });
    out.push({ label: '조속기', value: GOV[s.gov] });
    out.push({ label: '쐐기 오른 양', value: s.w.toFixed(3) });
    out.push({ label: '지금', value: MODE[s.mode] });
    const principle = [
      '칸이 너무 빨라지면 조속기가 줄을 멈춰요. 칸은 내려가고 줄은 멈추니 레버가 들려 쐐기를 끌어 올려요.',
      '바퀴가 빨리 돌수록 원심 추가 바깥으로 벌어져요. 먼저 전기를 끊고, 더 빠르면 갈고리가 톱니에 걸려요.',
      '쐐기가 위로 좁아지는 틈에 끼어 레일을 물어요. 더 오르면 턱을 밀어 턱 뒤 용수철을 누르고, 그 용수철 힘으로 레일을 꽉 잡아 칸을 세워요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '권상기와 평형추, 승강로 벽은 뺐어요. 매다는 줄은 승강로 천장 구멍을 지나 위 기계실의 권상기로 가요. 자동으로 볼 때는 브레이크가 듣지 않아 칸이 150%까지 빨라지려는 고장을 가정했어요.' });
    out.push({ label: '메모', value: '한계 빠르기(115%·125%)와 쐐기 틈(.01), 쐐기가 오르는 양(.10), 멈추는 거리는 모형 값이고 아주 크게 그렸어요. 스위치는 등 색(초록 → 빨강)으로만 보여요. 쐐기는 오르며 턱의 경사면을 따라 날 쪽으로 밀리다가, 날에 닿은 뒤에는 턱을 바깥으로 밀어요.' });
    out.push({ label: '메모', value: '물린 쐐기는 칸을 위로 올려야 빠져요. 실제로는 사람이 점검한 뒤 올리지만, 되풀이해 보이려고 8초 뒤 저절로 올려요. 줄이 붙잡힌 동안은 조속기 바퀴도 멈춰요(고장이 아니에요).' });
    out.push({ label: '색', value: '주황 화살표는 칸의 무게, 파랑 화살표(쐐기 단계)는 쐐기가 레일 날을 무는 힘, 흰 점은 줄이 움직이는 것을 보이는 표시, 걸림 톱니 위의 빨간 띠는 줄이 붙잡혔다는 표시예요.' });
    if (stage === 2) out.push({ label: '메모', value: '왼쪽 멈춤 장치를 왼쪽 옆에서 본 그림이에요(오른쪽이 칸 앞쪽). x −.88 에서 잘라 상자와 레일 날의 잘린 면은 살구색이고, 쐐기·턱·막대는 자기 색 그대로 잘려요. 턱 뒤 용수철은 자르지 않았어요.' });
    return out;
  };

  const snd = (dt: number, speed: number): void => {
    const s = cur;
    if (speed > 0 && dt * speed < 0.5 && !snap) {
      if (s.locked && !prevLocked) mdPluck(196, 0.2);
      if (s.touched && !prevTouched) mdPluck(130, 0.25);
    }
    syncPrev();
  };

  const V0 = { pos: [0.75, 1.75, 5.35] as [number, number, number], target: [0.4, 1.72, 0] as [number, number, number] };

  return {
    group: g,
    stages: [
      { id: 'look', label: '너무 빠르면', hint: '칸이 너무 빨라지면 위의 조속기가 줄을 멈춰요. 칸 밑의 빨간 레버가 들리는 것을 보세요.', view: V0 },
      { id: 'gov', label: '조속기', hint: '바퀴가 빨리 돌면 초록 추가 벌어져요. 먼저 등이 빨개지고, 더 빠르면 갈고리가 톱니에 걸려요.', view: { pos: [1.56, 3.0, 1.22], target: [1.49, 2.95, 0.25] } },
      { id: 'gear', label: '쐐기가 레일을 묾', hint: '왼쪽 레일을 옆에서 봐요. 주황 쐐기가 올라가 레일 날과 파란 턱 사이에 끼어요. 위로 갈수록 틈이 좁아요.', view: { pos: [BX - 0.9, CAR_Y0 + BY + 0.1, 0.3], target: [BX, CAR_Y0 + BY - 0.01, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'speed', label: '빠르기 (정해진 빠르기 100%)', min: 0, max: 200, step: 5, value: K.P_AUTO, unit: '%' }],
    presets: [
      { label: '보통', values: { speed: 100 } },
      { label: '조금 빠름', values: { speed: 120 } },
      { label: '너무 빠름', values: { speed: 160 } }
    ],
    setControl,
    resetControls,
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 2) return null;
      followRef[1] = -cur.s;
      return followRef;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
      snd(dt, speed);
    },
    view: V0,
    dispose(): void {
      g.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
