// ★ 되돌려 쓰는 고리의 길 모형 — LoopMap(길·작업장·물건·새어 나가는 조각)과 전용 장면 LoopScene.
// 자리: 자원 → 만들기 → 쓰기 → 다 쓴 뒤 갈림길 → 앞 통로 → 작업장 넷(또는 쓰레기 봉투) → 뒤 통로 → 쓰기(재활용만 만들기).
// 물건은 여기서 만든 길(Way)의 점만 따라간다 — 그린 화살표와 지나간 자리가 어긋나지 않는다.

import * as THREE from 'three';
import { type Ctx, canvasTex, ease, tagSheet } from '../common';
import { X_LOOP as X } from '../data';
import { COL, TAU, ball, box, cylX, cylY, cylZ, gable, join, lathe, paint, personG, rodG, type V2 } from '../geo';
import { bagG, boardsG, bottleG, cartonG, chairG, chairPotG, clothRollG, fluffG, heapG, jeansG, organizerG, paperG, tiedBagG, vaseG } from '../things';

export const ORIGIN = new THREE.Vector3(0, 0, 90);

/** 자리 [x, z] */
export const AT = {
  res: [-2.7, -1.2] as V2,
  make: [-0.9, -1.2] as V2,
  use: [1.5, -1.2] as V2,
  fork: [3.0, 0.3] as V2,
  /** 작업장: 다시 · 고쳐 · 재활용 · 새활용(길 카드 차례) */
  way: [[2.0, 1.0], [1.1, 1.0], [-0.9, 1.0], [0.2, 1.0]] as V2[],
  bag: [3.0, 2.75] as V2,
  leak: [-2.4, 1.6] as V2
};
const FRONT = 1.95;
const BACK = 0.02;
const WAY_COL = [0x3d8fc4, COL.orange, COL.green, COL.plum];

/** 모서리를 둥글린 길 하나 */
export class Way {
  readonly pts: V2[] = [];
  private s: number[] = [0];
  constructor(corner: V2[], r = 0.24) {
    corner.forEach((p, i) => {
      const a = corner[i - 1];
      const b = corner[i + 1];
      if (!a || !b) {
        this.pts.push(p);
        return;
      }
      const to = (q: V2): V2 => {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const k = Math.min(r, d / 2) / d;
        return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      };
      const p0 = to(a);
      const p1 = to(b);
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const u = 1 - t;
        this.pts.push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]);
      }
    });
    for (let i = 1; i < this.pts.length; i++) this.s.push(this.s[i - 1]! + Math.hypot(this.pts[i]![0] - this.pts[i - 1]![0], this.pts[i]![1] - this.pts[i - 1]![1]));
  }
  get len(): number {
    return this.s[this.s.length - 1]!;
  }
  /** 길이 d 만큼 간 자리와 방향 [x, z, dx, dz] */
  at(d: number): [number, number, number, number] {
    const v = Math.min(this.len, Math.max(0, d));
    let i = 1;
    while (i < this.s.length - 1 && this.s[i]! < v) i++;
    const a = this.pts[i - 1]!;
    const b = this.pts[i]!;
    const L = Math.max(1e-6, this.s[i]! - this.s[i - 1]!);
    const t = (v - this.s[i - 1]!) / L;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }
  /** 바닥에 까는 띠 */
  ribbon(w: number, y: number): THREE.BufferGeometry {
    const pos: number[] = [];
    const idx: number[] = [];
    this.pts.forEach((p, i) => {
      const a = this.pts[Math.max(0, i - 1)]!;
      const b = this.pts[Math.min(this.pts.length - 1, i + 1)]!;
      const L = Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1]));
      const nx = (-(b[1] - a[1]) / L) * (w / 2);
      const nz = ((b[0] - a[0]) / L) * (w / 2);
      pos.push(p[0] - nx, y, p[1] - nz, p[0] + nx, y, p[1] + nz);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
}

export type EdgeKey = 'res' | 'make' | 'out' | 'go0' | 'go1' | 'go2' | 'go3' | 'bag' | 'back0' | 'back1' | 'back2' | 'back3';
const goPts = (w: V2): V2[] => [AT.fork, [AT.fork[0], FRONT], [w[0], FRONT], w];
const backPts = (w: V2): V2[] => (Math.abs(w[0] - AT.use[0]) < 0.01 ? [w, AT.use] : [w, [w[0], BACK], [AT.use[0], BACK], AT.use]);
export const WAYS: Record<EdgeKey, Way> = {
  res: new Way([AT.res, AT.make]),
  make: new Way([AT.make, AT.use]),
  out: new Way([AT.use, [AT.fork[0], AT.use[1]], AT.fork]),
  go0: new Way(goPts(AT.way[0]!)),
  go1: new Way(goPts(AT.way[1]!)),
  go2: new Way(goPts(AT.way[2]!)),
  go3: new Way(goPts(AT.way[3]!)),
  bag: new Way([AT.fork, AT.bag]),
  back0: new Way(backPts(AT.way[0]!)),
  back1: new Way(backPts(AT.way[1]!)),
  back2: new Way([AT.way[2]!, AT.make]),
  back3: new Way(backPts(AT.way[3]!))
};
const KEYS = Object.keys(WAYS) as EdgeKey[];

/** 물건 모습: 'old' 쓰던 물건 · 'raw' 원료 · 'bag' 봉투 · 0~3 길을 지난 뒤 */
export type Form = 'old' | 'raw' | 'bag' | 0 | 1 | 2 | 3;

function formGeo(thing: number, f: Form): THREE.BufferGeometry {
  if (f === 'bag') return tiedBagG();
  const hole = (): THREE.BufferGeometry => paint(cylZ(0.016, 0.003, -0.066, 0.1, 0.014, 16), COL.black);
  if (thing === 0) {
    if (f === 'raw') return heapG(COL.bottle, { color2: 0x8fd6bb, size: 0.028 });
    if (f === 0) return join([bottleG(), paint(cylY(0.029, 0.03, 0, 0.318, 0, 20), COL.blue)]);
    if (f === 2) return bottleG(0x6fb8a0, COL.gold);
    return f === 3 ? vaseG() : bottleG();
  }
  if (thing === 1) {
    if (f === 'raw') return fluffG();
    if (f === 1) return join([jeansG(), paint(box(0.05, 0.045, 0.004, -0.066, 0.1, 0.0155), COL.orange), ...[-1, 1].map((s) => paint(box(0.05, 0.004, 0.005, -0.066, 0.1 + s * 0.02, 0.0165), COL.cream))]);
    if (f === 2) return clothRollG();
    return f === 3 ? bagG() : join([jeansG(), hole()]);
  }
  if (thing === 2) {
    if (f === 'raw') return heapG(COL.wood, { color2: COL.woodLight, flat: true, size: 0.026, n: 56 });
    if (f === 1) return chairG(false);
    if (f === 2) return boardsG();
    return f === 3 ? chairPotG() : chairG(true);
  }
  if (f === 'raw') return heapG(COL.card, { color2: COL.cream, flat: true, size: 0.026, n: 60 });
  if (f === 0) return join([cartonG(true), paint(cylX(0.045, 0.12, -0.02, 0.13, 0, 24), COL.teal), paint(box(0.07, 0.1, 0.08, 0.06, 0.13, 0.02), COL.plum)]);
  if (f === 2) return paperG();
  return f === 3 ? organizerG() : cartonG();
}
/** 새어 나가는 조각의 색(물건마다) */
const CHIP = [COL.bottle, COL.denim, COL.woodDark, COL.cardDark];
/** 물건 크기(장면에서 잘 보이게) */
const SCALE = [1.45, 1.35, 1.5, 1.6];
const MAX_CHIP = 4;
const NARROW = 26;

const arrowG = (s = 1): THREE.BufferGeometry => {
  const sh = new THREE.Shape([[-0.05, -0.055], [0.0, 0], [-0.05, 0.055], [0.0, 0.055], [0.055, 0], [0.0, -0.055]].map(([a, b]) => new THREE.Vector2(a! * s, b! * s)));
  return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
};

/** 작업장·건물 같은 멈춘 것 */
function props(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const disc = (p: V2, r: number, c: number): void => {
    out.push(paint(cylY(r, 0.03, p[0], 0.018, p[1], 44), COL.cream), paint(new THREE.TorusGeometry(r, 0.018, 8, 52).rotateX(Math.PI / 2).translate(p[0], 0.03, p[1]), c));
  };
  const add = (x: number, z: number, list: THREE.BufferGeometry[]): void => {
    for (const g of list) out.push(g.translate(x, 0.03, z));
  };
  disc(AT.res, 0.42, COL.woodDark);
  disc(AT.make, 0.36, COL.navy);
  disc(AT.use, 0.36, COL.gold);
  disc(AT.fork, 0.24, COL.dark);
  AT.way.forEach((p, i) => disc(p, 0.29, WAY_COL[i]!));
  disc(AT.bag, 0.32, COL.dark);
  // 자원: 모래 더미·통나무·목화
  add(AT.res[0], AT.res[1], [
    paint(new THREE.ConeGeometry(0.17, 0.17, 28).translate(-0.17, 0.085, -0.12), 0xe2c48c),
    ...[[0.06, 0.055], [0.17, 0.055], [0.115, 0.15]].map(([x, y]) => paint(cylZ(0.052, 0.34, x!, y!, -0.12, 20), COL.wood)),
    ...[[0.06, 0.055], [0.17, 0.055], [0.115, 0.15]].map(([x, y]) => paint(cylZ(0.036, 0.342, x!, y!, -0.12, 20), COL.woodLight)),
    ...[[-0.14, 0.2], [-0.05, 0.24], [-0.1, 0.13], [0.02, 0.17]].map(([x, z]) => paint(ball(0.06, x!, 0.05, z!, 14), COL.white))
  ]);
  // 만들기: 톱날 지붕 공장(자리 뒤쪽)
  const roof = (x: number): THREE.BufferGeometry => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.27, 0), new THREE.Vector2(0.27, 0.15)]), { depth: 0.36, bevelEnabled: false });
    return g.translate(x, 0.42, -0.18);
  };
  add(AT.make[0], AT.make[1] - 0.62, [
    paint(box(0.81, 0.42, 0.34, 0, 0.21, 0), COL.cream),
    ...[-0.405, -0.135, 0.135].map((x) => paint(roof(x), COL.navy)),
    paint(box(0.24, 0.27, 0.02, 0, 0.135, 0.172), COL.dark),
    ...[-0.27, 0.27].map((x) => paint(box(0.15, 0.12, 0.02, x, 0.27, 0.172), COL.blue)),
    paint(cylY(0.045, 0.42, 0.33, 0.66, -0.08, 20), COL.steel)
  ]);
  // 쓰기: 작은 집과 사람
  add(AT.use[0], AT.use[1] - 0.62, [
    paint(box(0.62, 0.42, 0.34, 0, 0.21, 0), 0xf3dcae),
    paint(gable(0.72, 0.22, 0.46).translate(0, 0.42, 0), COL.red),
    paint(box(0.15, 0.27, 0.02, -0.13, 0.135, 0.172), COL.woodDark),
    paint(box(0.17, 0.14, 0.02, 0.14, 0.24, 0.172), COL.blue)
  ]);
  add(AT.use[0] - 0.5, AT.use[1] - 0.2, [personG(0.44, COL.teal)]);
  // 갈림길 푯말
  add(AT.fork[0] + 0.42, AT.fork[1] - 0.1, [paint(cylY(0.014, 0.52, 0, 0.26, 0, 12), COL.woodDark), paint(box(0.24, 0.07, 0.02, -0.06, 0.46, 0), COL.olive), paint(box(0.24, 0.07, 0.02, 0.05, 0.36, 0), COL.dark)]);
  // 작업장 소품: 물 대야 · 망치와 나사돌리개 · 분쇄 통 · 가위와 물감
  const w = AT.way;
  add(w[0]![0] + 0.36, w[0]![1] - 0.26, [paint(lathe([[0, 0], [0.1, 0], [0.14, 0.1], [0.148, 0.1], [0.148, 0.11], [0.134, 0.11], [0.095, 0.01]], 30), COL.white), paint(cylY(0.128, 0.004, 0, 0.078, 0, 30), COL.blue), ...[[0.05, 0.03], [-0.05, 0.05], [0, -0.06]].map(([x, z]) => paint(ball(0.026, x!, 0.088, z!, 12), COL.white))]);
  add(w[1]![0] + 0.36, w[1]![1] - 0.26, [paint(box(0.24, 0.13, 0.13, 0, 0.065, 0), COL.red), paint(new THREE.TorusGeometry(0.05, 0.011, 8, 20, Math.PI).translate(0, 0.13, 0), COL.dark), paint(rodG([-0.07, 0.14, 0.03], [0.07, 0.16, 0.08], 0.011, 10), COL.gold), paint(rodG([0.07, 0.16, 0.08], [0.13, 0.168, 0.1], 0.006, 8), COL.steel)]);
  add(w[2]![0] - 0.4, w[2]![1] - 0.2, [
    paint(box(0.24, 0.2, 0.22, 0, 0.1, 0), COL.green),
    paint(lathe([[0.05, 0.2], [0.15, 0.33], [0.16, 0.33], [0.06, 0.2]], 4).rotateY(Math.PI / 4), COL.steel),
    paint(cylZ(0.05, 0.02, 0, 0.1, 0.115, 24), COL.dark),
    paint(box(0.16, 0.015, 0.1, 0.18, 0.04, 0.03).rotateZ(-0.1), COL.steel)
  ]);
  add(w[3]![0] - 0.36, w[3]![1] - 0.26, [
    paint(cylY(0.085, 0.13, 0, 0.065, 0, 26), COL.plum),
    ...[[-0.03, 0.01, COL.gold], [0.03, -0.02, COL.blue], [0.0, 0.04, COL.red]].map(([x, z, c]) => paint(cylY(0.009, 0.2, x!, 0.18, z!, 8), c!)),
    ...[[-0.03, 0.01], [0.03, -0.02], [0.0, 0.04]].map(([x, z]) => paint(new THREE.ConeGeometry(0.014, 0.04, 10).translate(x!, 0.3, z!), COL.woodDark))
  ]);
  // 새어 나간 것 받침
  add(AT.leak[0], AT.leak[1], [paint(box(1.0, 0.02, 0.66, 0, 0.0, 0), COL.steel), ...[-1, 1].map((s) => paint(box(1.0, 0.07, 0.02, 0, 0.035, s * 0.33), COL.dark)), ...[-1, 1].map((s) => paint(box(0.02, 0.07, 0.66, s * 0.5, 0.035, 0), COL.dark))]);
  return out;
}

export class LoopMap {
  readonly group = new THREE.Group();
  private edges: Record<EdgeKey, THREE.Mesh>;
  private item: THREE.Mesh;
  private pool = new Map<string, THREE.BufferGeometry>();
  private flow: THREE.InstancedMesh;
  private flowKeys: EdgeKey[] = [];
  private flowT = 0;
  private chips: THREE.InstancedMesh;
  private chipK = [0, 0, 0, 0];
  private chipN = 0;
  private chipFrom: V2 = [0, 0];
  private fresh: THREE.InstancedMesh;
  private freshT = -1;
  private cutM: THREE.Mesh;
  private key = '';
  private pop = 1;
  private m4 = new THREE.Matrix4();

  constructor(private c: Ctx, labels: number) {
    const g = this.group;
    // 바탕 길(회색)과 방향 화살표, 작업장
    const deco = props();
    for (const k of KEYS) {
      deco.push(paint(WAYS[k].ribbon(0.17, 0.006), 0x9aa39a));
      const L = WAYS[k].len;
      const n = Math.max(1, Math.round(L / 0.8));
      for (let i = 0; i < n; i++) {
        const [x, z, dx, dz] = WAYS[k].at(((i + 0.5) * L) / n);
        deco.push(paint(arrowG(0.95).rotateY(-Math.atan2(dz, dx)).translate(x, 0.009, z), COL.white));
      }
    }
    const base = new THREE.Mesh(join(deco), c.M.vc);
    base.receiveShadow = base.castShadow = true;
    g.add(base);
    this.edges = Object.fromEntries(
      KEYS.map((k) => {
        const m = new THREE.Mesh(WAYS[k].ribbon(0.2, 0.013), c.M.on);
        m.visible = false;
        g.add(m);
        return [k, m];
      })
    ) as unknown as Record<EdgeKey, THREE.Mesh>;
    this.item = new THREE.Mesh(this.geo(0, 'old'), c.M.vc);
    this.item.castShadow = true;
    g.add(this.item);
    this.flow = new THREE.InstancedMesh(arrowG(1.25), c.P.get('sustain:flow', () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), NARROW);
    this.flow.count = 0;
    this.flow.frustumCulled = false;
    g.add(this.flow);
    const inst = (geo: THREE.BufferGeometry, n: number): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), n);
      for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(COL.gold));
      m.count = 0;
      m.frustumCulled = false;
      g.add(m);
      return m;
    };
    this.chips = inst(new THREE.BoxGeometry(0.1, 0.035, 0.07), MAX_CHIP);
    this.fresh = inst(new THREE.IcosahedronGeometry(0.05, 0), 3);
    // 끊긴 자리 표시: 빨간 가위표
    this.cutM = new THREE.Mesh(join([1, -1].map((s) => box(0.34, 0.03, 0.07).rotateY((s * Math.PI) / 4))), c.P.get('sustain:cut', () => new THREE.MeshStandardMaterial({ color: 0xe0452e, emissive: 0xe0452e, emissiveIntensity: 0.4, roughness: 0.5 })));
    this.cutM.visible = false;
    g.add(this.cutM);
    g.add(this.tags(labels));
    this.set(0, 'old');
  }
  /** 이름표(카메라 쪽으로 눕힌 판) */
  private tags(h: number): THREE.Mesh {
    const L = X.labels;
    const tilt = 0.75;
    const at = (x: number, y: number, z: number): [number, number, number] => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).toArray() as [number, number, number];
    const m = tagSheet(
      [
        { text: L.res, pos: at(AT.res[0], 0.12, AT.res[1] + 0.55), color: COL.wood },
        { text: L.make, pos: at(AT.make[0] - 0.42, 0.12, AT.make[1] + 0.42), color: COL.blue },
        { text: L.use, pos: at(AT.use[0], 0.12, AT.use[1] + 0.5), color: COL.gold },
        { text: L.fork, pos: at(AT.fork[0] + 0.5, 0.1, AT.fork[1] + 0.3), color: COL.steel },
        ...AT.way.map((p, i) => ({ text: L.ways[i]!, pos: at(p[0], 0.1, p[1] + 0.52), color: WAY_COL[i]! })),
        { text: L.bag, pos: at(AT.bag[0] - 0.75, 0.1, AT.bag[1] + 0.1), color: COL.steel },
        { text: L.leak, pos: at(AT.leak[0] + 0.12, 0.12, AT.leak[1] + 0.56), color: COL.red }
      ],
      h
    );
    m.rotation.x = -tilt;
    m.name = 'sustain:loopTags';
    return m;
  }
  private geo(t: number, f: Form): THREE.BufferGeometry {
    const k = f === 'bag' ? 'bag' : `${t}:${f}`;
    let g = this.pool.get(k);
    if (!g) this.pool.set(k, (g = formGeo(t, f)));
    return g;
  }
  /** 물건 모습 바꾸기(바뀔 때 한 번 톡 커졌다 돌아온다) */
  set(t: number, f: Form): void {
    const k = `${t}:${f}`;
    if (k === this.key) return;
    this.key = k;
    this.item.geometry = this.geo(t, f);
    this.item.userData.s = f === 'bag' ? 1.5 : SCALE[t];
    this.pop = 0;
    (this.chips.material as THREE.MeshStandardMaterial).color.set(0xffffff);
    for (let i = 0; i < MAX_CHIP; i++) this.chips.setColorAt(i, new THREE.Color(t === 0 && f === 3 ? COL.cream : CHIP[t]!)); // 꽃병이 될 때 남는 것은 떼어 낸 종이 이름표
    if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
  }
  place(x: number, z: number, y = 0.034): void {
    this.item.position.set(x, y, z);
  }
  get at(): THREE.Vector3 {
    return this.item.position;
  }
  /** 길 색: 초록(지나온·닫힌 길) · 노랑(고른 길) · 없으면 회색 */
  paint(on: readonly EdgeKey[], warm: readonly EdgeKey[] = []): void {
    for (const k of KEYS) {
      const m = this.edges[k];
      const a = on.includes(k);
      m.visible = a || warm.includes(k);
      m.material = a ? this.c.M.on : this.c.M.warm;
      m.position.y = a ? 0.002 : 0;
    }
  }
  /** 닫힌 고리를 따라 흐르는 흰 화살표(빈 목록이면 끈다) */
  stream(keys: EdgeKey[]): void {
    this.flowKeys = keys;
  }
  cut(p: V2 | null): void {
    this.cutM.visible = !!p;
    if (p) this.cutM.position.set(p[0], 0.05, p[1]);
  }
  /** 조각 n 개를 작업장에서 받침으로 */
  leak(n: number, from: V2): void {
    this.chipN = n;
    this.chipFrom = from;
    this.chipK = [0, 0, 0, 0];
  }
  /** 새 자원이 만들기로 조금 들어간다 */
  feed(on: boolean): void {
    this.freshT = on ? 0 : -1;
  }
  tick(dt: number): void {
    this.pop = Math.min(1, this.pop + dt * 3);
    const s = (this.item.userData.s as number) * (1 + 0.28 * Math.sin(Math.PI * this.pop));
    this.item.scale.setScalar(s);
    // 흐르는 화살표
    const total = this.flowKeys.reduce((a, k) => a + WAYS[k].len, 0);
    const n = total ? Math.min(NARROW, Math.round(total / 0.5)) : 0;
    this.flow.count = n;
    this.flowT = (this.flowT + dt * 0.7) % Math.max(0.01, total / Math.max(1, n));
    for (let i = 0; i < n; i++) {
      let d = (i * total) / n + this.flowT;
      let k = 0;
      while (k < this.flowKeys.length - 1 && d > WAYS[this.flowKeys[k]!].len) d -= WAYS[this.flowKeys[k++]!].len;
      const [x, z, dx, dz] = WAYS[this.flowKeys[k]!].at(d);
      this.flow.setMatrixAt(i, this.m4.makeRotationY(-Math.atan2(dz, dx)).setPosition(x, 0.024, z));
    }
    if (n) this.flow.instanceMatrix.needsUpdate = true;
    // 새어 나가는 조각
    this.chips.count = this.chipN;
    for (let i = 0; i < this.chipN; i++) {
      this.chipK[i] = Math.min(1, this.chipK[i]! + dt * (0.75 - i * 0.09));
      const k = ease(0, 1, this.chipK[i]!, 3) / ease(0, 1, 1, 3);
      const tx = AT.leak[0] - 0.3 + i * 0.2;
      const tz = AT.leak[1] + (i % 2 ? 0.12 : -0.12);
      this.chips.setMatrixAt(i, this.m4.makeRotationY(i * 1.1 + (1 - k) * 5).setPosition(this.chipFrom[0] + (tx - this.chipFrom[0]) * k, 0.06 + Math.sin(Math.PI * k) * 0.8, this.chipFrom[1] + (tz - this.chipFrom[1]) * k));
    }
    if (this.chipN) this.chips.instanceMatrix.needsUpdate = true;
    // 새로 들어가는 자원
    this.fresh.count = this.freshT < 0 ? 0 : 3;
    if (this.freshT >= 0) {
      this.freshT = (this.freshT + dt * 0.32) % 1;
      for (let i = 0; i < 3; i++) {
        const [x, z] = WAYS.res.at(0.3 + ((this.freshT + i / 3) % 1) * (WAYS.res.len - 0.5));
        this.fresh.setMatrixAt(i, this.m4.makeRotationY(i + this.freshT * TAU).setPosition(x, 0.07, z));
      }
      this.fresh.instanceMatrix.needsUpdate = true;
    }
  }
  report(): Record<string, unknown> {
    return { 물건: this.key, 자리: this.item.position.toArray(), 조각: this.chipN, 조각도착: this.chipK.slice(0, this.chipN), 새자원: this.freshT >= 0, 흐름: this.flowKeys, 켜진길: KEYS.filter((k) => this.edges[k].visible), 끊김: this.cutM.visible };
  }
  dispose(): void {
    for (const g of this.pool.values()) g.dispose();
    this.pool.clear();
  }
}

/** 전용 장면: 마당 바닥과 낮은 나무 울타리, 조명 */
export class LoopScene {
  readonly group = new THREE.Group();
  readonly map: LoopMap;
  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'sustain:loopScene';
    const tint = c.bright ? 0xffffff : 0xa6a89c;
    const ground = canvasTex(256, 256, (q) => {
      q.fillStyle = '#dfe6c6';
      q.fillRect(0, 0, 256, 256);
      q.strokeStyle = '#cdd6b0';
      q.lineWidth = 4;
      q.strokeRect(0, 0, 256, 256);
    });
    const wall = canvasTex(256, 64, (q) => {
      ['#c9a26c', '#b98f58', '#d3b07c', '#bd9862'].forEach((k, i) => {
        q.fillStyle = k;
        q.fillRect(0, i * 16, 256, 15);
        q.fillStyle = '#8d6a3e';
        q.fillRect(0, i * 16 + 15, 256, 1);
        q.fillRect((i * 90 + 40) % 256, i * 16, 2, 15);
      });
    });
    for (const t of [ground, wall]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const plane = (map: THREE.Texture, w: number, h: number, u: number, v: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / u, (uv.getY(k) * h) / v);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: tint, roughness: 0.9 }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      m.receiveShadow = true;
      g.add(m);
    };
    plane(ground, 26, 20, 1, 1, 0, 0, 5, -Math.PI / 2, 0);
    plane(wall, 26, 7, 2.4, 1.2, 0, 3.5, -4.2, 0, 0);
    plane(wall, 20, 7, 2.4, 1.2, -13, 3.5, 5, 0, Math.PI / 2);
    plane(wall, 20, 7, 2.4, 1.2, 13, 3.5, 5, 0, -Math.PI / 2);
    const deco: THREE.BufferGeometry[] = [];
    for (const [x, z, s] of [[-5.2, -3.1, 1], [-3.4, -3.3, 0.8], [3.6, -3.2, 0.85], [5.4, -2.9, 1.1], [-5.6, 0.6, 0.9], [5.7, 0.8, 0.9]] as const) {
      deco.push(paint(cylY(0.09 * s, 0.7 * s, x, 0.35 * s, z, 14), COL.woodDark), paint(ball(0.5 * s, x, 1.05 * s, z, 20), COL.leaf), paint(ball(0.36 * s, x + 0.26 * s, 1.35 * s, z + 0.1, 18), COL.green), paint(ball(0.34 * s, x - 0.28 * s, 1.25 * s, z - 0.05, 18), 0x79b35c));
    }
    const dm = new THREE.Mesh(join(deco), c.M.vc);
    dm.castShadow = dm.receiveShadow = true;
    g.add(dm);
    this.map = new LoopMap(c, 0.115);
    g.add(this.map.group);
    g.add(new THREE.HemisphereLight(0xfaffee, 0x8a8f78, c.bright ? 2.4 : 1.5));
    const key = new THREE.SpotLight(0xfff3dc, c.bright ? 380 : 260, 0, 0.8, 0.6, 2);
    key.position.set(-2.4, 6.6, 3.4);
    key.target.position.set(0.2, 0, 0.6);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
  }
}
