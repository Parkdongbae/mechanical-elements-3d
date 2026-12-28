// 베틀 한 대 — 뜯어 보는 모형(craft-loom-build)·마당 진열(굳혀서)·★ 장면이 함께 쓴다.
// 좌표(m): z = 날실이 흐르는 쪽(+z 가 짜는 사람, −z 가 도투마리), x = 옷감 너비, y = 위. 단순하게 그린 모형이라 날실 수·크기는 실제와 다르다.
//
// 움직임의 이음(값 표 M1-111~118):
//   끌신을 당김 → 신끈이 신대 끝을 아래로 → 용두머리가 돎 → 눈썹대 끝이 위로 → 눈썹끈 → 잉아대와 잉아 → 잉아에 걸린 날실(P)이 위로 = 틈 A
//   끌신을 놓음 → 잉아가 내려와 느슨 → 비거미가 벌려 둔 대로 다른 무리(Q)가 위 = 틈 B
//   신끈·눈썹끈·잉아의 길이는 늘 같다(끌신 자리는 신끈 길이에서 셈한다).
//   바디는 날실을 따라 앞뒤로만 움직이고, 북은 바디와 옷감 끝 사이의 틈으로 지나간다.
// 엮임: 틈 A 로 넣은 씨실은 P 아래·Q 위, 틈 B 로 넣은 씨실은 그 반대. 옷감에서 날실은 줄마다 위아래를 바꾼다.

import * as THREE from 'three';
import { type Ctx, clamp01, lerp, smooth, tagSheet } from '../common';
import { LOOM_TAGS as T } from '../data';
import { COL, box, cylX, cylY, join, paint, rodG, type V3 } from '../mech';
import { Doll, Link } from '../props';

/** 도투마리 · 비거미 · 잉아 · 바디(쉬는 자리) · 북 길 · 옷감 처음 끝 · 말코 */
const Z = { dotu: -1.5, big: -0.85, ing: -0.27, reed: -0.03, buk: 0.07, fell: 0.38, mal: 0.54 };
const PITCH = 0.012;
const HALF = 0.276;
const ENDS = 24;
const BIG = 0.13;
const UPP = 0.2;
const AMP = 0.0055;
const RY = 1.38;
const RZ = -0.75;
const BROW = 0.48;
const TAIL = 0.5;
const ROPE = 0.34;
const BROWCORD = 0.15;
const SHOE_X = 0.26;
const SHOE_Y = 0.11;
/** 날실이 놓이는 높이 */
export const lineY = (z: number): number => 0.8 - 0.05 * z;

export type Shed = 'A' | 'B';
export interface LoomPose {
  /** 끌신: 0 놓음 ~ 1 끝까지 당김 */
  foot: number;
  /** 부티끈이 느슨한 정도 0 ~ 1 */
  slack: number;
  /** 바디: 0 쉬는 자리 ~ 1 옷감 끝까지 침 */
  beat: number;
  /** 북이 있는 쪽(1 오른쪽, -1 왼쪽)에서 반대쪽으로 간 정도 0 ~ 1 */
  side: 1 | -1;
  fly: number;
  /** 다져진 씨실 줄(넣은 틈) */
  rows: readonly Shed[];
  /** 아직 치지 않은 씨실 */
  loose: Shed | null;
  /** 잘못 들어간 씨실(붉게) */
  bad: boolean;
}
export const REST: LoomPose = { foot: 0, slack: 0, beat: 0, side: 1, fly: 0, rows: [], loose: null, bad: false };

export type PartKey = 'dotu' | 'ingah' | 'yongdu' | 'brow' | 'shoe' | 'big' | 'badi' | 'buk' | 'mal' | 'buti';

/** 날실 한 무리(가는 실 여러 올)를 한 덩어리로: 자리표 zs 마다 높이만 바꾼다 */
class Sheet {
  readonly mesh: THREE.Mesh;
  private y: Float32Array;
  private pos: THREE.BufferAttribute;
  constructor(c: Ctx, xs: number[], private zs: number[], r: number, color: number) {
    const n = zs.length;
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const k = new THREE.Color(color);
    const ring = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
    this.y = new Float32Array(xs.length * n * 4);
    let v = 0;
    for (const x of xs)
      for (let i = 0; i < n; i++)
        ring.forEach(([a, b], q) => {
          pos.push(x + a * r, 0, zs[i]!);
          nor.push(a, b, 0);
          col.push(k.r, k.g, k.b);
          this.y[v] = b * r;
          if (i + 1 < n) {
            const w = v - q + ((q + 1) % 4);
            idx.push(v, v + 4, w, w, v + 4, w + 4);
          }
          v++;
        });
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.Float32BufferAttribute(pos, 3);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v * 2), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, -0.45), 1.3);
    this.mesh = new THREE.Mesh(g, c.M.vc);
  }
  set(f: (z: number, i: number) => number): void {
    const n = this.zs.length;
    const h = this.zs.map(f);
    for (let v = 0; v < this.y.length; v++) this.pos.setY(v, h[(v >> 2) % n]! + this.y[v]!);
    this.pos.needsUpdate = true;
  }
}

export class Loom {
  readonly g = new THREE.Group();
  readonly part: Record<PartKey, THREE.Group>;
  private threads = new THREE.Group();
  private tags = new THREE.Group();
  private p: Sheet;
  private q: Sheet;
  private cords: { brow: THREE.Mesh; tail: Link; weft: Link };
  private weft: Record<Shed, THREE.InstancedMesh>;
  private badRow: THREE.Mesh;
  private head: THREE.Mesh;
  private doll: Doll;
  private belt: THREE.Mesh;
  private cordLen: number;
  private apartK = 0;
  /** 셈한 것(검증용) */
  readonly info = { gap: 0, shoeZ: 0, angle: 0, bar: 0, bukY: 0, bukGap: [0, 0], miss: 0 };

  /** press = 눌림대 이름표도 보일까(★ 에서는 날실 두 무리의 이름과 겹쳐 뺀다) */
  constructor(c: Ctx, labels: boolean, press = true) {
    const g = this.g;
    const add = (list: THREE.BufferGeometry[], parent: THREE.Object3D = g): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const W = COL.wood;
    const D = COL.woodDark;
    // ── 틀: 누운 다리 둘, 앞다리 둘(용두머리를 받침), 뒷다리 둘(도투마리를 받침), 앉는 널
    const fr: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      fr.push(paint(box(0.06, 0.09, 2.72, s * 0.5, 0.45, -0.27), W));
      fr.push(paint(box(0.07, RY - 0.03, 0.08, s * 0.5, (RY - 0.03) / 2, RZ), W));
      for (const dz of [-0.06, 0.06]) fr.push(paint(box(0.07, 0.09, 0.03, s * 0.5, RY - 0.005, RZ + dz), D));
      fr.push(paint(box(0.07, lineY(Z.dotu) - 0.05, 0.08, s * 0.5, (lineY(Z.dotu) - 0.05) / 2, Z.dotu), W));
      for (const dz of [-0.065, 0.065]) fr.push(paint(box(0.07, 0.1, 0.03, s * 0.5, lineY(Z.dotu) - 0.01, Z.dotu + dz), D));
      fr.push(paint(box(0.07, 0.42, 0.08, s * 0.5, 0.21, 0.98), W));
    }
    fr.push(paint(box(0.94, 0.06, 0.05, 0, 0.2, Z.dotu), D), paint(box(0.94, 0.06, 0.05, 0, 0.2, RZ), D), paint(box(0.94, 0.06, 0.05, 0, 0.2, 0.98), D));
    fr.push(paint(box(1.08, 0.035, 0.3, 0, 0.512, 0.82), COL.bamboo));
    add(fr);
    const grp = (): THREE.Group => {
      const o = new THREE.Group();
      g.add(o);
      return o;
    };
    this.part = { dotu: grp(), ingah: grp(), yongdu: grp(), brow: new THREE.Group(), shoe: grp(), big: grp(), badi: grp(), buk: grp(), mal: grp(), buti: grp() };
    const P = this.part;
    // ── 도투마리: 가운데 날실 뭉치와 양 끝 날개
    const dy = lineY(Z.dotu);
    P.dotu.position.set(0, dy - 0.05, Z.dotu);
    add([paint(cylX(0.025, 1.08, 0, 0, 0, 16), D), paint(cylX(0.05, 0.6, 0, 0, 0, 28), COL.yarn), ...[-1, 1].flatMap((s) => [paint(box(0.03, 0.2, 0.09, s * 0.325, 0, 0), W), paint(box(0.03, 0.09, 0.2, s * 0.325, 0, 0), W)])], P.dotu);
    // ── 용두머리(원점 = 도는 축): 굴대 + 신대(뒤로). 눈썹대는 앞으로 — 함께 돈다
    P.yongdu.position.set(0, RY, RZ);
    add([paint(cylX(0.045, 1.07, 0, 0, 0, 24), D), paint(rodG([0.42, 0, 0], [0.42, 0, -TAIL], 0.018, 12), W), paint(cylX(0.026, 0.03, 0.42, 0, -TAIL, 14), D)], P.yongdu);
    P.yongdu.add(P.brow);
    add([...[-1, 1].flatMap((s) => [paint(box(0.03, 0.035, BROW, s * 0.2, 0, BROW / 2), W), paint(cylX(0.018, 0.036, s * 0.2, 0, BROW, 12), D)])], P.brow);
    // ── 잉아: 잉아대 하나와 날실 한 무리에 걸린 실 고리(원점 = 고리 아래 끝 = 걸린 날실)
    const xs = Array.from({ length: ENDS }, (_, i) => -HALF + (2 * HALF * i) / (ENDS - 1));
    const px = xs.filter((_, i) => i % 2 === 0);
    const qx = xs.filter((_, i) => i % 2 === 1);
    add([paint(cylX(0.014, 0.66, 0, ROPE, 0, 14), D), ...px.map((x) => paint(cylY(0.0028, ROPE, x, ROPE / 2, 0, 6), COL.paper)), ...px.map((x) => paint(new THREE.TorusGeometry(0.008, 0.0024, 6, 12).rotateY(Math.PI / 2).translate(x, 0, 0), COL.red))], P.ingah);
    // ── 비거미: 날실 사이에 끼운 세모 틀(윗대는 Q 무리를 받치고, 아랫대는 P 무리를 누른다)
    P.big.position.set(0, lineY(Z.big), Z.big);
    const top = BIG - 0.018;
    add([paint(cylX(0.013, 0.66, 0, top, 0, 14), W), paint(cylX(0.013, 0.66, 0, -top, 0, 14), W), ...[-1, 1].flatMap((s) => [paint(rodG([s * 0.32, top, 0], [s * 0.32, -top, 0], 0.012, 10), D), paint(rodG([s * 0.32, top, 0], [s * 0.32, 0, -0.1], 0.01, 10), D), paint(rodG([s * 0.32, -top, 0], [s * 0.32, 0, -0.1], 0.01, 10), D)])], P.big);
    // ── 바디: 위아래 바디집과 빗살
    const reed: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) reed.push(paint(box(0.7, 0.034, 0.032, 0, s * 0.165, 0), D), paint(box(0.026, 0.33, 0.026, s * 0.337, 0, 0), D));
    for (let i = 0; i <= ENDS; i++) reed.push(paint(box(0.0035, 0.3, 0.014, -HALF - HALF / (ENDS - 1) + (2 * HALF * i) / (ENDS - 1), 0, 0), COL.bamboo));
    add(reed, P.badi);
    // ── 북: 배 꼴 나무통과 씨실 꾸리
    add([paint(new THREE.SphereGeometry(1, 24, 12).scale(0.125, 0.0125, 0.026), COL.red), paint(cylX(0.0085, 0.12, 0, 0.008, 0, 14), COL.weft)], P.buk);    // ── 말코와 짜인 옷감 처음 부분
    const my = lineY(Z.mal);
    P.mal.position.set(0, my, Z.mal);
    add([paint(cylX(0.026, 0.8, 0, -0.024, 0, 20), D), paint(cylX(0.031, 0.58, 0, -0.024, 0, 24), COL.cream), ...[-1, 1].map((s) => paint(cylX(0.034, 0.03, s * 0.385, -0.024, 0, 18), W))], P.mal);
    // ── 부티(허리에 두르는 띠)와 부티끈
    const ring: V3[] = [[-0.385, 0, 0], [-0.24, 0.02, 0.12], [-0.17, 0.03, 0.25], [-0.1, 0.035, 0.34], [0, 0.035, 0.365], [0.1, 0.035, 0.34], [0.17, 0.03, 0.25], [0.24, 0.02, 0.12], [0.385, 0, 0]];
    P.buti.position.set(0, my - 0.024, Z.mal);
    const curve = new THREE.CatmullRomCurve3(ring.map((v) => new THREE.Vector3(...v)));
    this.belt = add([paint(new THREE.TubeGeometry(curve, 48, 0.011, 8), COL.orange), ...[-1, 0, 1].map((s) => paint(box(0.11, 0.075, 0.014, s * 0.09, 0.035, 0.372 - Math.abs(s) * 0.028).rotateY(0), COL.orange))], P.buti);
    // ── 끌신
    add([paint(new THREE.SphereGeometry(1, 18, 10).scale(0.05, 0.032, 0.11).translate(0, -0.05, -0.02), D), paint(box(0.09, 0.018, 0.2, 0, -0.09, -0.02), D), paint(new THREE.TorusGeometry(0.03, 0.006, 6, 14).translate(0, 0, -0.11), COL.orange)], P.shoe);

    // ── 실
    g.add(this.threads);
    const zs = [Z.mal];
    for (let i = 26; i >= -26; i--) zs.push(Z.fell + (i * PITCH) / 2);
    zs.push(0.2,Z.buk, 0, Z.reed, -0.15, Z.ing, -0.4, -0.55, -0.7, Z.big, -1.0, -1.15, -1.3, -1.42, Z.dotu);
    this.p = new Sheet(c, px, zs, 0.0042, COL.warpP);
    this.q = new Sheet(c, qx, zs, 0.0042, COL.warpQ);
    this.threads.add(this.p.mesh, this.q.mesh);
    // 이미 짜 둔 앞부분(엮인 무늬가 보이게 씨실 막대를 줄지어)
    const wavy = (sign: number): THREE.BufferGeometry => {
      const pts = [new THREE.Vector3(-HALF - 0.014, 0, 0), ...xs.map((x, i) => new THREE.Vector3(x, (i % 2 === 0 ? -1 : 1) * sign * AMP, 0)), new THREE.Vector3(HALF + 0.014, 0, 0)];
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 78, 0.0046, 6);
    };
    const head: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 13; i++) {
      const z = Z.fell + 0.006 + i * PITCH;
      head.push(paint(wavy(i % 2 ? 1 : -1).translate(0, lineY(z), z), COL.cream));
    }
    this.head = new THREE.Mesh(join(head), c.M.vc);
    this.threads.add(this.head);
    const wm = c.P.get('craft:weft', () => new THREE.MeshStandardMaterial({ color: COL.weft, roughness: 0.8 }));
    const inst = (sign: number): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(wavy(sign), wm, 14);
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0.25), 0.5);
      this.threads.add(m);
      return m;
    };
    this.weft = { A: inst(1), B: inst(-1) };
    this.badRow = new THREE.Mesh(wavy(1), c.P.get('craft:badweft', () => new THREE.MeshBasicMaterial({ color: 0xff3a24, toneMapped: false })));
    this.badRow.visible = false;
    this.threads.add(this.badRow);
    const bc = add([...[-1, 1].map((s) => paint(cylY(0.005, 1, s * 0.2, 0.5, 0, 8), COL.paper))], this.threads);
    this.cords = { brow: bc, tail: new Link(this.threads, c, 0.0065, COL.orange), weft: new Link(this.threads, c, 0.003, COL.weft) };
    this.doll = new Doll(g, c, 1.12, COL.cream);
    const T0 = this.tip(this.angleAt(this.barY(0, 0, Z.fell)));
    this.cordLen = Math.hypot(T0[0] - SHOE_X, T0[1] - SHOE_Y, T0[2] - 0.1);

    // ── 이름표(보는 사람은 +x 쪽)
    if (labels) {
      const yaw = Math.PI / 2;
      const tag = (parent: THREE.Object3D, list: [string, number, number, number][]): void => {
        const m = tagSheet(list.map(([text, x, y, z]) => ({ text, pos: [x, y, z] as V3, yaw })), 0.062);
        parent.add(m);
      };
      g.add(this.tags);
      tag(this.tags, [[T.dotu, 0.42, dy + 0.17, Z.dotu], [T.big, 0.62, lineY(Z.big) + 0.24, Z.big], [T.mal, 0.52, my - 0.12, Z.mal - 0.04], [T.leg, 0.56, 0.62, RZ], [T.lie, 0.56, 0.36, -1.15], ...(press ? [[T.null, 0.4, 0.98, -0.52] as [string, number, number, number]] : [])]);
      tag(P.yongdu, [[T.yongdu, 0.56, 0.11, 0]]);
      tag(P.brow, [[T.brow, 0.26, 0.07, BROW * 0.72]]);
      tag(P.ingah, [[T.ingah, 0.36, 0.22, 0.02]]);
      tag(P.badi, [[T.badi, 0.38, 0.235, 0.05]]);
      tag(P.shoe, [[T.shoe, 0.1, 0.1, 0.02]]);
      tag(P.buti, [[T.buti, 0.3, -0.13, 0.3]]);
    }
    // 눌림대(이름만): 비거미와 잉아 사이 날실 위에 놓인 대
    this.nul = add([paint(cylX(0.012, 0.66, 0, 0, 0, 12), W)]);
    this.set(REST);
  }
  private nul: THREE.Mesh;

  private angleAt(bar: number): number {
    return Math.asin(THREE.MathUtils.clamp((bar + BROWCORD - RY) / BROW, -0.95, 0.95));
  }
  private tip(a: number): V3 {
    return [0.42, RY - TAIL * Math.sin(a), RZ - TAIL * Math.cos(a)];
  }
  /** 무리마다의 높이 어긋남(짜이지 않은 곳) */
  private off(z: number, foot: number, slack: number, fell: number): [number, number] {
    let p: number;
    let q: number;
    if (z >= fell) p = q = 0;
    else if (z <= Z.big) {
      const k = (z - Z.dotu) / (Z.big - Z.dotu);
      q = BIG * k;
      p = -BIG * k;
    } else {
      q = (BIG * (fell - z)) / (fell - Z.big);
      const rest = (-BIG * (fell - Z.ing)) / (fell - Z.big);
      const h = lerp(rest, UPP, foot);
      p = z < Z.ing ? lerp(-BIG, h, (z - Z.big) / (Z.ing - Z.big)) : (h * (fell - z)) / (fell - Z.ing);
    }
    if (slack > 0) {
      // 느슨하면 두 무리가 함께 처져 벌어지지 않는다
      const m = (p + q) / 2;
      const near = smooth(Z.big + 0.05, Z.ing, z) * slack * 0.9;
      const sag = 0.055 * slack * Math.sin(Math.PI * clamp01((Z.mal - z) / (Z.mal - Z.big)));
      p = lerp(p, m, near) - sag;
      q = lerp(q, m, near) - sag;
    }
    return [p, q];
  }
  private barY(foot: number, slack: number, fell: number): number {
    return lineY(Z.ing) + this.off(Z.ing, foot, slack, fell)[0] + ROPE;
  }

  set(s: LoomPose): void {
    const P = this.part;
    const n = s.rows.length;
    const fell = Z.fell - n * PITCH;
    // 옷감 속 엮임: 줄 i 의 가운데 = fell0 − (i + .5)·PITCH
    // 미리 짜 둔 앞부분도 첫 줄과 번갈아 이어지게: 첫 줄이 틈 B 면 앞부분의 위아래를 뒤집는다(날실 수가 짝수라 좌우로 뒤집으면 위아래가 바뀐 엮임이 된다)
    const flip = (s.rows[0] ?? s.loose) === 'B' ? -1 : 1;
    this.head.scale.x = flip;
    const sg = (i: number): number => (i < 0 ? (i % 2 ? -1 : 1) * flip : i >= n ? 0 : s.rows[i] === 'A' ? 1 : -1);
    const rip = (z: number): number => {
      const r = (Z.fell - z) / PITCH - 0.5;
      const i = Math.floor(r);
      return AMP * lerp(sg(i), sg(i + 1), smooth(0, 1, r - i));
    };
    const belt = -0.02 * s.slack;
    const drop = (z: number): number => (z > fell ? belt * clamp01((z - fell) / (Z.mal - fell)) : 0);
    const yp = (z: number, k: 0 | 1): number => lineY(z) + this.off(z, s.foot, s.slack, fell)[k] + (z > fell - PITCH * 0.6 && z < Z.mal ? (k ? -1 : 1) * rip(z) : 0) + drop(z);
    this.p.set((z) => yp(z, 0));
    this.q.set((z) => yp(z, 1));
    // 잉아 · 눈썹끈 · 용두머리 · 신끈 · 끌신
    const py = yp(Z.ing, 0);
    P.ingah.position.set(0, py, Z.ing);
    const bar = py + ROPE;
    const a = this.angleAt(bar);
    P.yongdu.rotation.x = -a;
    const by = RY + BROW * Math.sin(a);
    const bz = RZ + BROW * Math.cos(a);
    const cord = this.cords.brow;
    cord.position.set(0, bar, Z.ing);
    cord.rotation.x = Math.atan2(bz - Z.ing, by - bar);
    cord.scale.set(1, Math.hypot(by - bar, bz - Z.ing), 1);
    const tip = this.tip(a);
    const dz = Math.sqrt(Math.max(0, this.cordLen ** 2 - (tip[0] - SHOE_X) ** 2 - (tip[1] - SHOE_Y) ** 2)) || 1;
    const shoeZ = tip[2] + dz;
    P.shoe.position.set(SHOE_X, SHOE_Y, shoeZ + 0.11);
    this.cords.tail.set(tip, [SHOE_X, SHOE_Y, shoeZ]);
    // 바디: 옷감 끝(아직 치지 않은 씨실이 있으면 그 씨실)까지 밀고 온다
    const rz = lerp(Z.reed, fell - 0.018, s.beat);
    P.badi.position.set(0, lineY(rz), rz);
    // 북: 벌어진 틈의 가운데 높이로
    const f = this.off(Z.buk, s.foot, s.slack, fell);
    // (꾸리가 위로 조금 솟아 있어 2 mm 낮춘다 — 옷감이 길어져 틈이 좁아져도 위 날실에 닿지 않게)
    const mid = lineY(Z.buk) + (f[0] + f[1]) / 2 - 0.002;
    const e = smooth(0, 1, s.fly);
    const bx = s.side * lerp(0.44, -0.44, e);
    P.buk.position.set(bx, mid, Z.buk);
    // 씨실: 다져진 줄 + 아직 치지 않은 줄(바디가 밀어 온다)
    const M4 = new THREE.Matrix4();
    const cnt = { A: 0, B: 0 };
    const put = (k: Shed, z: number, y: number): void => {
      this.weft[k].setMatrixAt(cnt[k]++, M4.makeTranslation(0, y, z));
    };
    s.rows.forEach((k, i) => {
      const z = Z.fell - (i + 0.5) * PITCH;
      put(k, z, lineY(z) + drop(z));
    });
    const lz = Math.min(fell - PITCH / 2, Math.max(0.125, rz + 0.024));
    const lo = this.off(lz, s.foot, s.slack, fell);
    if (s.loose) put(s.loose, lz, lineY(lz) + (lo[0] + lo[1]) / 2);
    for (const k of ['A', 'B'] as const) {
      this.weft[k].count = cnt[k];
      this.weft[k].visible = cnt[k] > 0;
      this.weft[k].instanceMatrix.needsUpdate = true;
    }
    this.badRow.visible = s.bad;
    this.badRow.position.set(0, lineY(0.15) + (f[0] + f[1]) / 2 + 0.004, 0.15);
    // 북에서 옷감 끝까지 풀려 나오는 씨실
    const from: V3 = s.loose ? [s.side * (HALF + 0.014), lineY(lz) + (lo[0] + lo[1]) / 2, lz] : [s.side * (HALF + 0.014), lineY(fell), fell - 0.004];
    this.cords.weft.set(from, [bx + (s.fly > 0.02 ? s.side : -s.side) * 0.1, mid, Z.buk]);
    P.buti.position.y = P.mal.position.y - 0.024 + belt;
    this.belt.position.z = -0.01 * s.slack;
    this.belt.position.y = -0.03 * s.slack;
    P.mal.position.y = lineY(Z.mal) + belt;
    this.nul.position.set(0, yp(-0.55, 1) + 0.016, -0.55);
    // 짜는 사람: 북 쪽 손은 북을 밀고, 다른 손은 바디집을 쥔다. 북이 건너가면 두 손이 일을 바꾼다
    const reedHand = (sx: number): V3 => [sx * 0.19, lineY(rz) + 0.19, rz + 0.045];
    const hold = (sx: number): V3 => [sx * 0.52, mid + 0.005, Z.buk + 0.05];
    const go = smooth(0, 0.3, s.fly);
    const got = smooth(0.62, 0.95, s.fly);
    const mix = (u: V3, v: V3, k: number): V3 => [lerp(u[0], v[0], k), lerp(u[1], v[1], k) + 0.06 * Math.sin(Math.PI * k), lerp(u[2], v[2], k)];
    const near: V3 = s.fly < 0.3 ? [s.side * lerp(0.52, 0.36, go), mid + 0.005, Z.buk + 0.05] : mix([s.side * 0.36, mid + 0.005, Z.buk + 0.05], reedHand(s.side), smooth(0.35, 0.95, s.fly));
    const far: V3 = mix(reedHand(-s.side), hold(-s.side), got);
    this.doll.set({ hip: [0, 0.6, 0.78], lean: 0.36 - 0.1 * s.beat + 0.04 * s.slack, hands: s.side > 0 ? [far, near] : [near, far], feet: [[-0.16, 0.1, 0.36], [SHOE_X, 0.12, shoeZ + 0.12]] });
    Object.assign(this.info, { gap: f[0] - f[1], shoeZ, angle: a, bar, bukY: mid, bukGap: [Math.min(...f), Math.max(...f)].map((v) => v + lineY(Z.buk)), miss: this.doll.miss });
    if (this.apartK > 0) this.apart(this.apartK);
  }

  /** 뜯어 보기: 0 = 다 붙음, 1 도투마리, 2 잉아·용두머리, 3 바디, 4 말코까지 떼어 낸다(사이 값은 움직이는 중) */
  apart(k: number): void {
    this.apartK = k;
    const P = this.part;
    const on = k < 0.03;
    this.threads.visible = on;
    this.doll.visible = on;
    P.buti.visible = on;
    P.buk.visible = on;
    this.nul.visible = on;
    this.tags.visible = on;
    if (on) return;
    const s = (i: number): number => smooth(0, 1, k - i);
    P.dotu.position.set(0, lineY(Z.dotu) - 0.05 + 0.5 * s(0), Z.dotu - 0.12 * s(0));
    P.yongdu.position.y = RY + 0.4 * s(1);
    P.ingah.position.y = lineY(Z.ing) + 0.3 * s(1);
    P.badi.position.set(0, lineY(Z.reed) + 0.62 * s(2), 0.12 * s(2) + Z.reed);
    P.mal.position.set(0, lineY(Z.mal) + 0.34 * s(3), Z.mal + 0.12 * s(3));
  }
  /** 다시 붙일 때 돌려놓기 */
  whole(): void {
    this.apartK = 0;
    const P = this.part;
    P.dotu.position.set(0, lineY(Z.dotu) - 0.05, Z.dotu);
    P.yongdu.position.y = RY;
    P.mal.position.set(0, lineY(Z.mal), Z.mal);
    this.apart(0);
  }
  /** 이름표 켜고 끄기(멀리 있을 때) */
  label(on: boolean): void {
    this.tags.visible = on && this.apartK < 0.03;
  }
  /** 부품을 가리킬 자리(베틀 좌표) */
  at(k: PartKey): V3 {
    const o = this.part[k];
    this.g.updateWorldMatrix(true, true);
    const v = this.g.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    const d: Record<PartKey, V3> = { dotu: [0.34, 0.1, 0], ingah: [0.33, ROPE + 0.02, 0], yongdu: [0.5, 0.05, 0], brow: [0.2, 0.12, BROW * 0.8], shoe: [0.04, 0.02, 0], big: [0.33, BIG, 0], badi: [0.34, 0.19, 0], buk: [0, 0.03, 0.02], mal: [0.4, 0.02, 0], buti: [0.2, 0.05, 0.22] };
    const q = d[k];
    return [v.x + q[0], v.y + q[1], v.z + q[2]];
  }
}
