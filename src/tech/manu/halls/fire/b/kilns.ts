// 굽는 곳 셋의 단면 모형(한데 구덩이 · 땅굴 가마 · 비탈 가마) — fire-pot-build 와 fire-clay-game 이 함께 쓴다.
// 왼쪽 아래가 아궁이, 오른쪽 위가 굴뚝. 공기(푸른 화살촉)는 아궁이로 들어가고, 뜨거운 공기(주황 화살촉)는 그릇 사이를 지나 굴뚝으로 올라가 나간다.
// 원점 = 땅덩이 바닥 가운데, 앞을 자른 면 = +z. 너비 1.5 m, 깊이 0.42 m.

import * as THREE from 'three';
import { ease, lerp } from '../common';
import { Flame, Flow } from '../fx';
import { COL, FLAT, box, cutBlock, cylX, join, paint, plate, pot, type V2, type V3 } from '../shape';

const DEP = 0.42;
export const POT_H = 0.13;

interface Plan {
  solids: V2[][];
  back: V2[];
  roof: V2[][];
  /** 그릇이 놓이는 자리(바닥) */
  slots: V2[];
  /** 땔감·불 자리(바닥 가운데)와 너비 */
  fire: [number, number, number];
  air: V3[];
  hot: V3[][];
  /** 막는 자리: [x, y, 너비, 높이] */
  plugs: [number, number, number, number][];
  /** 아궁이·번조실·굴뚝 표시 자리 */
  spots: V2[];
}

/** 계단으로 오르는 바닥: x0 부터 너비 w 씩 n 칸, 칸마다 h 씩 높아진다 */
const stairs = (x0: number, y0: number, w: number, h: number, n: number): V2[] =>
  Array.from({ length: n }, (_, i): V2[] => [
    [x0 + i * w, y0 + (i + 1) * h],
    [x0 + (i + 1) * w, y0 + (i + 1) * h]
  ]).flat();

const Z = 0.13;
const PLANS: Plan[] = [
  {
    solids: [[[-0.75, 0], [0.75, 0], [0.75, 0.2], [0.44, 0.2], [0.34, 0.1], [-0.34, 0.1], [-0.44, 0.2], [-0.75, 0.2]]],
    back: [],
    roof: [],
    slots: [[-0.17, 0.1], [0, 0.1], [0.17, 0.1]],
    fire: [0, 0.11, 0.6],
    air: [[-0.72, 0.27, Z], [-0.5, 0.26, Z], [-0.34, 0.19, Z]],
    hot: [[[-0.2, 0.26, Z], [-0.26, 0.42, Z], [-0.42, 0.62, Z]], [[0.2, 0.26, Z], [0.26, 0.42, Z], [0.42, 0.62, Z]], [[0, 0.28, Z], [0.02, 0.45, Z], [0, 0.7, Z]]],
    plugs: [],
    spots: []
  },
  {
    solids: [
      [[-0.75, 0], [0.75, 0], [0.75, 0.64], [0.56, 0.61], [0.56, 0.24], ...stairs(-0.36, 0.06, 0.2, 0.04, 4).reverse(), [-0.36, 0.06], [-0.75, 0.06]],
      [[-0.75, 0.25], [-0.42, 0.31], [0.44, 0.46], [0.44, 0.59], [-0.75, 0.42]]
    ],
    back: [[-0.75, 0], [0.75, 0], [0.75, 0.64], [0.56, 0.61], [0.56, 0.8], [0.44, 0.8], [0.44, 0.59], [-0.75, 0.42]],
    roof: [[[0.4, 0.585], [0.44, 0.585], [0.44, 0.8], [0.4, 0.8]], [[0.56, 0.605], [0.6, 0.61], [0.6, 0.8], [0.56, 0.8]]],
    slots: [[-0.26, 0.1], [-0.06, 0.14], [0.14, 0.18], [0.34, 0.22]],
    fire: [-0.52, 0.065, 0.2],
    air: [[-1.02, 0.2, Z], [-0.86, 0.17, Z], [-0.68, 0.14, Z]],
    hot: [[[-0.46, 0.22, Z], [-0.2, 0.27, Z], [0.2, 0.35, Z], [0.44, 0.38, Z], [0.5, 0.52, Z], [0.5, 0.78, Z], [0.53, 0.98, Z]]],
    plugs: [[-0.74, 0.155, 0.03, 0.2], [0.5, 0.81, 0.13, 0.03]],
    spots: [[-0.55, 0.52], [0.0, 0.6], [0.5, 0.92]]
  },
  {
    solids: [[[-0.75, 0], [0.75, 0], [0.75, 0.46], [0.56, 0.4], ...stairs(-0.4, 0.06, 0.16, 0.06, 6).reverse(), [-0.4, 0.06], [-0.75, 0.06]]],
    back: [[-0.7, 0.06], [-0.4, 0.06], [0.62, 0.42], [0.62, 0.86], [0.5, 0.86], [0.5, 0.66], [-0.4, 0.3], [-0.7, 0.24]],
    roof: [[[-0.7, 0.24], [-0.4, 0.3], [0.5, 0.66], [0.5, 0.86], [0.46, 0.86], [0.46, 0.69], [-0.41, 0.345], [-0.7, 0.285]], [[0.62, 0.41], [0.66, 0.425], [0.66, 0.86], [0.62, 0.86]]],
    slots: [[-0.32, 0.12], [-0.16, 0.18], [0.0, 0.24], [0.16, 0.3], [0.32, 0.36]],
    fire: [-0.54, 0.065, 0.18],
    air: [[-1.02, 0.2, Z], [-0.86, 0.17, Z], [-0.64, 0.14, Z]],
    hot: [[[-0.5, 0.2, Z], [-0.3, 0.29, Z], [0.1, 0.45, Z], [0.44, 0.58, Z], [0.56, 0.7, Z], [0.56, 0.84, Z], [0.59, 1.02, Z]]],
    plugs: [[-0.7, 0.15, 0.03, 0.19], [0.56, 0.87, 0.13, 0.03]],
    spots: [[-0.55, 0.4], [-0.05, 0.6], [0.56, 0.98]]
  }
];

export class Kilns {
  readonly group = new THREE.Group();
  kind = 0;
  /** 막음(환원 불) */
  blocked = false;
  /** 불의 세기 0~1 */
  heat = 1;
  private sets: { g: THREE.Group; pots: THREE.Mesh | null; flame: Flame; air: Flow; hot: Flow[]; plug: THREE.Mesh | null }[];
  private potMat: THREE.MeshStandardMaterial;
  private tone = 0;

  /** pots = 구울 그릇을 자리마다 놓아 둔다(아니면 자리를 비운다) */
  constructor(parent: THREE.Object3D, vc: THREE.Material, pots: boolean) {
    parent.add(this.group);
    this.potMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.sets = PLANS.map((q, i) => {
      const g = new THREE.Group();
      this.group.add(g);
      const list = q.back.length ? cutBlock(q.solids, q.back, DEP, COL.earth, COL.earthDark) : q.solids.map((s) => paint(plate(s, DEP), COL.earth));
      for (const r of q.roof) list.push(paint(plate(r, DEP), 0xc08a5c));
      const [fx, fy, fw] = q.fire;
      for (let k = 0; k < 5; k++) list.push(paint(cylX(0.012, fw * 0.7, 0, 0, 0, 8).rotateY(0.5 + k * 0.62).translate(fx + (k - 2) * fw * 0.08, fy + 0.012 + (k % 2) * 0.016, 0.02), k % 2 ? COL.woodDark : COL.charcoal));
      const body = new THREE.Mesh(join(list), vc);
      body.castShadow = body.receiveShadow = true;
      g.add(body);
      let pm: THREE.Mesh | null = null;
      if (pots) {
        pm = new THREE.Mesh(join(q.slots.map(([x, y]) => pot(FLAT, POT_H, 0xd08a5c, { seg: 20, inner: 0x8a5636 }).translate(x, y, 0))), this.potMat);
        g.add(pm);
      }
      const flame = new Flame(g, i ? 5 : 9, fw, 0.2, i ? 0.13 : 0.2, 8 + i);
      flame.mesh.position.set(fx, fy + 0.01, 0.02);
      const plug = q.plugs.length ? new THREE.Mesh(join(q.plugs.map(([x, y, w, h]) => paint(box(w, h, DEP * 0.98, x, y, 0), 0xd9a56e))), vc) : null;
      if (plug) g.add(plug);
      return { g, pots: pm, flame, air: new Flow(g, q.air, 4, 0x4aa3df, 0.017), hot: q.hot.map((h) => new Flow(g, h, i ? 11 : 4, 0xff8a2a, 0.016)), plug };
    });
    this.set(0);
  }
  set(kind: number): void {
    this.kind = kind;
    this.sets.forEach((s, i) => (s.g.visible = i === kind));
  }
  slots(kind = this.kind): V2[] {
    return PLANS[kind]!.slots;
  }
  spot(part: number, kind = this.kind): V2 | undefined {
    return PLANS[kind]!.spots[part];
  }
  update(dt: number): void {
    const s = this.sets[this.kind]!;
    const shut = this.blocked && this.kind > 0;
    const h = this.heat;
    s.flame.set(h * (shut ? 0.55 : 1));
    s.flame.update(dt);
    // 막으면 새 공기가 들어오지 못하고 연기도 나가지 못한다
    s.air.on = h > 0.05 && !shut;
    s.air.update(dt, 0.22);
    for (const q of s.hot) {
      q.on = h > 0.05 && !shut;
      q.update(dt, 0.26);
    }
    if (s.plug) s.plug.visible = shut;
    this.tone = ease(this.tone, shut ? 1 : 0, dt, 1.6);
    this.potMat.color.setRGB(lerp(1, 0.55, this.tone), lerp(1, 0.78, this.tone), lerp(1, 1.12, this.tone));
  }
}
