// ★ 철근 콘크리트 보 만들기 — 전용 장면(콘크리트 벽으로 둘러싼 작업장)과 보 모형.
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.
// BeamRig: 잘게 나눈 상자의 꼭짓점을 처짐 꼴(sim.ts)대로 옮겨 휨을 그리고, 꼭짓점 색으로 눌림(붉은색)·당김(푸른색)을 칠한다 — 중립축에서 멀수록 진하다.
//   중립축 선 · 철근 · 금 · 짐 상자 · 화살표(눌려요 → ← / 당겨져요 ← →)가 같은 꼴로 함께 휜다. 휘는 모양은 실제보다 크게 그린다(창에 적음).
// FormRig: 3단계의 거푸집(바닥판·옆판·덮개·붓는 통·다지는 막대). 앞 옆판은 속이 보이게 비친다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, Arrow3, canvasTex, grainTex, tagSheet, rng, ease, clamp01, lerp, smooth, B_COLOR, PUSH, PULL, STEEL_COLOR } from '../common';
import { BEAM } from '../data';
import { FONT, css } from '../../../../../musk/kit/text';
import { sag, slope, strain, MAX_LOAD, type Mode, type Place } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 보 치수: 길이·높이·폭, 가운데 높이 */
export const LEN = 4.0;
export const HGT = 0.52;
export const DEP = 0.44;
export const CY = 1.5;
/** 내민 보의 가운데 x(벽은 왼쪽) */
export const CANT_X = 5.4;
/** 짐을 올릴 때 속의 철근이 비쳐 보이는 콘크리트의 불투명도 */
export const SEE = 0.62;

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(
    list.map((g) => (g.index ? g.toNonIndexed() : g)),
    false
  );
  for (const g of list) g.dispose();
  return out ?? new THREE.BufferGeometry();
}
function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 휘는 부품: 원래 꼭짓점을 기억해 두고 다시 옮긴다 */
interface Bent {
  mesh: THREE.Mesh;
  base: Float32Array;
}
const bent = (geo: THREE.BufferGeometry, mat: THREE.Material): Bent => ({ mesh: new THREE.Mesh(geo, mat), base: (geo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array });

const REBAR_Y: Record<Place, number> = { 0: HGT / 2 - 0.075, 1: 0, 2: -HGT / 2 + 0.075 };

export class BeamRig {
  readonly group = new THREE.Group();
  /** 짐(칸)과 화면에 보이는 짐 */
  load = 0;
  private loadK = 0;
  /** 금이 자란 정도 0~1(목표) */
  crackTo = 0;
  crackK = 0;
  /** 색 띠 · 이름표 · 화살표를 보일지 */
  bands = true;
  words = true;
  /** 휘는 방향 화살표 */
  bendHint = false;
  /** 부은 높이 0~1, 옆으로 퍼짐 0~1, 굳은 정도 0~1 */
  fill = 1;
  spread = 0;
  /** 철근이 들었을 때 콘크리트의 불투명도(만드는 동안은 0.88, 짐을 올릴 때는 속이 비치게 SEE) */
  glassy = SEE;
  /** 떼어 보기 0~1: 콘크리트 겉을 위로 → 철근을 앞으로 */
  explode = 0;
  dry = 1;
  /** 빈틈 0~1 */
  voids = 0;
  solid = true;
  private con: Bent;
  private conM: THREE.MeshStandardMaterial;
  private axis: Bent;
  private bars: Bent[] = [];
  private barM: THREE.MeshStandardMaterial;
  private cracks: Bent;
  private crackInfo: { x: number; h: number }[] = [];
  private boxes: THREE.InstancedMesh;
  private voidM: THREE.InstancedMesh;
  private voidAt: { x: number; y: number; r: number }[] = [];
  private topA: [Arrow3, Arrow3];
  private botA: [Arrow3, Arrow3];
  private hintA: Arrow3;
  private tagPush: THREE.Mesh;
  private tagPull: THREE.Mesh;
  private tagAxis: THREE.Mesh;
  private tagCrack: THREE.Mesh;
  private place: Place = 2;
  private count = 0;
  private barDrop = 1;
  private key = '';
  private dummy = new THREE.Object3D();

  constructor(
    private c: Ctx,
    readonly mode: Mode
  ) {
    const g = this.group;
    // 콘크리트 보
    const cg = new THREE.BoxGeometry(LEN, HGT, DEP, 64, 10, 3);
    cg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cg.attributes.position!.count * 3).fill(1), 3));
    this.conM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, map: grainTex([226, 224, 218], 9), transparent: true });
    this.con = bent(cg, this.conM);
    this.con.mesh.castShadow = true;
    this.con.mesh.renderOrder = 1;
    // 중립축 선(앞면 가운데 높이)
    const seg: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 25; i++) seg.push(box(0.09, 0.012, 0.006, -LEN / 2 + 0.08 + i * 0.16, 0, DEP / 2 + 0.004));
    this.axis = bent(merge(seg), new THREE.MeshBasicMaterial({ color: 0x24292e, toneMapped: false }));
    // 철근 셋(길이 방향)
    this.barM = new THREE.MeshStandardMaterial({ color: 0x7a5a44, metalness: 0.5, roughness: 0.5, emissive: PULL, emissiveIntensity: 0 });
    for (let k = 0; k < 3; k++) {
      const r = new THREE.CylinderGeometry(0.026, 0.026, LEN + 0.1, 10, 48);
      r.rotateZ(Math.PI / 2);
      const b = bent(r, this.barM);
      b.mesh.visible = false;
      this.bars.push(b);
    }
    // 금: 당겨지는 겉면에서 안쪽으로
    const cr: number[] = [];
    const rr = rng(47);
    const sgn = mode === 'simple' ? -1 : 1;
    const xs = mode === 'simple' ? [0, -0.3, 0.32, -0.62, 0.6] : [-LEN / 2 + 0.05, -LEN / 2 + 0.34, -LEN / 2 + 0.64];
    xs.forEach((x0, k) => {
      const h = (mode === 'simple' ? [0.36, 0.24, 0.26, 0.15, 0.16] : [0.34, 0.24, 0.15])[k]!;
      this.crackInfo.push({ x: x0, h });
      const n = 7;
      let px = x0;
      for (let i = 0; i < n; i++) {
        const y0 = sgn * (HGT / 2 - (h * i) / n);
        const y1 = sgn * (HGT / 2 - (h * (i + 1)) / n);
        const nx = x0 + (rr() - 0.5) * 0.06;
        const w0 = 0.017 * (1 - i / n);
        const w1 = 0.017 * (1 - (i + 1) / n);
        const z = DEP / 2 + 0.006;
        const q = [px - w0, y0, px + w0, y0, nx + w1, y1, px - w0, y0, nx + w1, y1, nx - w1, y1];
        for (let j = 0; j < 12; j += 2) cr.push(q[j]!, q[j + 1]!, z);
        px = nx;
      }
    });
    const crg = new THREE.BufferGeometry();
    crg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cr), 3));
    this.cracks = bent(crg, new THREE.MeshBasicMaterial({ color: 0x15120f, side: THREE.DoubleSide, toneMapped: false }));
    this.cracks.mesh.renderOrder = 2;
    for (const b of [this.con, this.axis, this.cracks, ...this.bars]) {
      b.mesh.frustumCulled = false;
      g.add(b.mesh);
    }
    // 짐 상자
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.27, 0.2, 0.3), new THREE.MeshStandardMaterial({ map: this.boxTex(), roughness: 0.7 }), MAX_LOAD);
    this.boxes.frustumCulled = false;
    this.boxes.castShadow = true;
    g.add(this.boxes);
    // 빈틈
    this.voidM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x33312d, roughness: 1 }), 46);
    this.voidM.frustumCulled = false;
    const rv = rng(29);
    for (let i = 0; i < 46; i++) this.voidAt.push({ x: (rv() - 0.5) * (LEN - 0.3), y: (rv() - 0.5) * (HGT - 0.12), r: 0.014 + rv() * 0.02 });
    g.add(this.voidM);
    // 화살표: 위 한 쌍 · 아래 한 쌍(어느 쪽이 눌리는지는 꼴에 따라)
    const top = mode === 'simple' ? c.M.push : c.M.pull;
    const bot = mode === 'simple' ? c.M.pull : c.M.push;
    this.topA = [new Arrow3(top, 0.022), new Arrow3(top, 0.022)];
    this.botA = [new Arrow3(bot, 0.022), new Arrow3(bot, 0.022)];
    this.hintA = new Arrow3(c.M.safety, 0.03);
    for (const a of [...this.topA, ...this.botA, this.hintA]) g.add(a.group);
    const L = BEAM.labels;
    this.tagPush = tagSheet([{ text: L.push, pos: [0, 0, 0], color: PUSH }], 0.12);
    this.tagPull = tagSheet([{ text: L.pull, pos: [0, 0, 0], color: PULL }], 0.12);
    this.tagAxis = tagSheet([{ text: L.axis, pos: [0, 0, 0], color: STEEL_COLOR }], 0.09);
    this.tagCrack = tagSheet([{ text: L.crack, pos: [0, 0, 0], color: B_COLOR }], 0.1);
    g.add(this.tagPush, this.tagPull, this.tagAxis, this.tagCrack);
    this.apply(true);
  }

  private boxTex(): THREE.CanvasTexture {
    return canvasTex(128, 96, (q) => {
      q.fillStyle = '#c99a5c';
      q.fillRect(0, 0, 128, 96);
      q.strokeStyle = '#8a6232';
      q.lineWidth = 8;
      q.strokeRect(4, 4, 120, 88);
      q.fillStyle = '#4a3216';
      q.font = `900 46px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(BEAM.hud.load, 64, 50);
    });
  }

  setRebar(place: Place, count: number, drop = false): void {
    this.place = place;
    this.count = count;
    if (drop) this.barDrop = 0;
    this.key = '';
  }

  /** 휨의 크기(가장 큰 처짐, m — 크게 그림) */
  private delta(): number {
    return 0.03 * this.loadK + 0.13 * this.crackK;
  }

  /** 보 위의 점(x, y) → 휜 자리 */
  at(x: number, y: number): [number, number] {
    const d = this.delta();
    const s = clamp01((x + LEN / 2) / LEN);
    const over = x - (s * LEN - LEN / 2);
    const th = (-d * slope(this.mode, s)) / LEN;
    // 받침은 끝에서 조금 안쪽이지만, 끝을 기준으로 그려도 눈에 띄지 않는다
    return [x - y * th, -d * sag(this.mode, s) + y + over * th];
  }

  private bend(b: Bent, oy = 0): void {
    const p = b.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = this.at(b.base[i * 3]!, b.base[i * 3 + 1]! + oy);
      p.setXYZ(i, x, y, b.base[i * 3 + 2]!);
    }
    p.needsUpdate = true;
  }

  private apply(force = false): void {
    const key = [this.loadK.toFixed(3), this.crackK.toFixed(3), this.bands, this.fill.toFixed(3), this.spread.toFixed(3), this.dry.toFixed(2), this.voids.toFixed(2), this.count, this.place, this.solid, this.barDrop.toFixed(2), this.glassy, this.explode].join();
    if (!force && key === this.key) return;
    this.key = key;
    const { mode, c } = this;
    // 콘크리트: 휨 + 색
    const geo = this.con.mesh.geometry;
    const p = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const wet = new THREE.Color(0x86847e);
    const dryC = new THREE.Color(0xd8d6d0);
    const bc = wet.lerp(dryC, clamp01(this.dry)).multiplyScalar(c.bright ? 1 : 0.7);
    const red = new THREE.Color(PUSH);
    const blue = new THREE.Color(PULL);
    const tmp = new THREE.Color();
    const amp = this.bands ? clamp01(0.35 + this.loadK * 0.13) * smooth(0, 0.6, this.loadK) : 0;
    const f = Math.max(0.02, this.fill);
    for (let i = 0; i < p.count; i++) {
      const x = this.con.base[i * 3]!;
      const y0 = this.con.base[i * 3 + 1]!;
      const z = this.con.base[i * 3 + 2]!;
      const low = 0.5 - y0 / HGT;
      const y = -HGT / 2 + (y0 + HGT / 2) * f * (1 - 0.42 * this.spread * (1 + 0.12 * Math.sin(x * 5 + z * 4)));
      const [bx, by] = this.at(x, y);
      p.setXYZ(i, bx * (1 + 0.06 * this.spread * low), by, z * (1 + 1.3 * this.spread * low));
      const e = strain(mode, (x + LEN / 2) / LEN, (y0 / HGT) * 2);
      tmp.copy(bc).lerp(e > 0 ? blue : red, Math.min(0.92, Math.abs(e) * amp));
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    p.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
    // 철근이 있으면 속이 비쳐 보인다
    this.conM.opacity = this.count > 0 ? this.glassy : 1;
    this.conM.depthWrite = this.count === 0 || this.glassy > 0.8;
    this.con.mesh.visible = this.solid && this.fill > 0.02;
    this.con.mesh.position.y = smooth(0, 0.6, this.explode) * 0.72;
    this.bend(this.axis);
    this.bend(this.cracks);
    const pull = this.count > 0 ? Math.max(0, strain(mode, mode === 'simple' ? 0.5 : 0, REBAR_Y[this.place] / (HGT / 2))) : 0;
    this.barM.emissiveIntensity = this.bands || this.words ? pull * clamp01(this.loadK * 0.16) * 1.4 : 0;
    this.bars.forEach((b, i) => {
      b.mesh.visible = i < this.count;
      if (!b.mesh.visible) return;
      this.bend(b, REBAR_Y[this.place]);
      b.mesh.position.z = this.count === 1 ? 0 : lerp(-0.13, 0.13, i / (this.count - 1)) * (1 + this.explode) + smooth(0.5, 1, this.explode) * 0.45;
      b.mesh.position.y = 0.9 * (1 - this.barDrop);
    });
    // 금은 자란 만큼만(당겨지는 겉면 쪽부터 잘라 보임)
    const n = this.crackInfo.length * 7 * 6;
    void n;
    this.cracks.mesh.visible = this.crackK > 0.02;
    const cp = this.cracks.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < this.crackInfo.length; k++) {
      for (let i = 0; i < 7; i++) {
        const show = i / 7 < this.crackK * 1.05 && (k === 0 || this.crackK > 0.25 + k * 0.1);
        if (show) continue;
        for (let v = 0; v < 6; v++) cp.setXYZ((k * 7 + i) * 6 + v, 0, -50, 0);
      }
    }
    // 빈틈
    this.voidAt.forEach((v, i) => {
      const on = this.solid && v.y + HGT / 2 < HGT * f - 0.03 && this.spread < 0.05 ? this.voids : 0;
      const [x, y] = this.at(v.x, v.y);
      this.dummy.position.set(x, y, DEP / 2 + 0.001);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(Math.max(1e-4, v.r * 1.3 * on), Math.max(1e-4, v.r * on), Math.max(1e-4, 0.006 * on));
      this.dummy.updateMatrix();
      this.voidM.setMatrixAt(i, this.dummy.matrix);
    });
    this.voidM.visible = this.voids > 0.02 && this.solid;
    this.voidM.instanceMatrix.needsUpdate = true;
  }

  /** 금이 시작되는 자리(이름표) */
  private crackPos(): [number, number] {
    const s = this.mode === 'simple' ? -1 : 1;
    return this.at(this.crackInfo[0]!.x, (s * HGT) / 2);
  }

  update(dt: number): void {
    this.loadK = ease(this.loadK, this.load, dt, 5);
    if (Math.abs(this.loadK - this.load) < 0.004) this.loadK = this.load;
    this.crackK = ease(this.crackK, this.crackTo, dt, 2.2);
    if (Math.abs(this.crackK - this.crackTo) < 0.004) this.crackK = this.crackTo;
    this.barDrop = Math.min(1, ease(this.barDrop, 1.02, dt, 4));
    this.apply();
    const { mode } = this;
    // 짐 상자(한 층에 셋씩). 내민 보는 끝 쪽
    const cx = mode === 'simple' ? 0 : LEN / 2 - 0.46;
    const s = (cx + LEN / 2) / LEN;
    const [bx, by] = this.at(cx, HGT / 2);
    const tilt = (-this.delta() * slope(mode, s)) / LEN;
    this.boxes.count = Math.round(this.load);
    for (let i = 0; i < this.boxes.count; i++) {
      const row = Math.floor(i / 3);
      const ox = ((i % 3) - 1) * 0.29;
      const oy = 0.1 + row * 0.205;
      this.dummy.position.set(bx + ox * Math.cos(tilt) - oy * Math.sin(tilt), by + oy * Math.cos(tilt) + ox * Math.sin(tilt), 0);
      this.dummy.rotation.set(0, 0, tilt);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.boxes.setMatrixAt(i, this.dummy.matrix);
    }
    this.boxes.instanceMatrix.needsUpdate = true;
    // 힘 화살표: 휨이 가장 큰 곳 둘레의 위·아래 겉면 앞
    const on = this.bands && this.loadK > 0.3 && this.fill > 0.98;
    const mx = mode === 'simple' ? 0 : -LEN / 2 + 0.72;
    const len = 0.2 + Math.min(0.32, this.loadK * 0.04);
    const z = DEP / 2 + 0.07;
    const pair = (a: [Arrow3, Arrow3], y: number, inward: boolean): void => {
      for (const k of [0, 1] as const) {
        const sg = k === 0 ? -1 : 1;
        const near = this.at(mx + sg * 0.09, y);
        const far = this.at(mx + sg * (0.09 + len), y);
        const vn = new THREE.Vector3(near[0], near[1], z);
        const vf = new THREE.Vector3(far[0], far[1], z);
        a[k].visible = on;
        if (on) a[k].set(inward ? vf : vn, inward ? vn : vf);
      }
    };
    pair(this.topA, HGT / 2 - 0.06, mode === 'simple');
    pair(this.botA, -HGT / 2 + 0.06, mode !== 'simple');
    const w = on && this.words;
    const tagX = mode === 'simple' ? -0.98 : 0.02;
    const tp = this.at(tagX, HGT / 2 - 0.06);
    const bt = this.at(tagX, -HGT / 2 + 0.06);
    const [pu, pl] = mode === 'simple' ? [tp, bt] : [bt, tp];
    this.tagPush.visible = this.tagPull.visible = w;
    this.tagPush.position.set(pu[0], pu[1], z);
    this.tagPull.position.set(pl[0], pl[1], z);
    const ax = this.at(mode === 'simple' ? 1.42 : 1.1, 0);
    this.tagAxis.visible = this.axis.mesh.visible = this.words && this.bands &&this.fill > 0.98 && this.solid && this.spread < 0.02 && this.explode < 0.02;
    this.tagAxis.position.set(ax[0], ax[1] + 0.09, DEP / 2 + 0.03);
    const cr = this.crackPos();
    this.tagCrack.visible = this.crackK > 0.3;
    this.tagCrack.position.set(cr[0] + (mode === 'simple' ? 0.26 : 0.16), cr[1] + (mode === 'simple' ? -0.12 : 0.13), z);
    // 휘는 방향 안내(내민 보의 끝이 아래로)
    this.hintA.visible = this.bendHint && this.loadK > 0.3;
    if (this.hintA.visible) {
      const e = this.at(LEN / 2, 0);
      this.hintA.set(new THREE.Vector3(e[0] + 0.22, 0.3, 0), new THREE.Vector3(e[0] + 0.22, Math.min(e[1] - 0.1, -0.12), 0));
    }
  }

  reset(): void {
    this.load = this.loadK = 0;
    this.crackTo = this.crackK = 0;
    this.fill = this.dry = 1;
    this.spread = this.voids = 0;
    this.solid = true;
    this.glassy = SEE;
    this.explode = 0;
    this.bendHint = false;
    this.count = 0;
    this.barDrop = 1;
    this.key = '';
  }
}

/** 3단계 거푸집과 연장 */
export class FormRig {
  readonly group = new THREE.Group();
  /** 세움 0~1(목표) · 덮개 · 붓기 0~1 · 다지기 0~1(−1 이면 쉼) */
  up = 0;
  cover = false;
  pour = -1;
  vib = -1;
  private k = 0;
  private coverK = 0;
  private front: THREE.Group;
  private back: THREE.Group;
  private endL: THREE.Group;
  private endR: THREE.Group;
  private floor: THREE.Mesh;
  private sheet: THREE.Mesh;
  private bucket: THREE.Group;
  private rod: THREE.Mesh;
  private tag: THREE.Mesh;

  constructor(c: Ctx) {
    const M = c.M;
    const t = 0.05;
    const pv = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, z: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(x, -HGT / 2, z);
      g.add(new THREE.Mesh(geo, mat));
      this.group.add(g);
      return g;
    };
    const ribs = (z: number): THREE.BufferGeometry[] => [-1.8, -0.9, 0, 0.9, 1.8].map((x) => box(0.07, HGT, 0.06, x, HGT / 2, z));
    const clear = new THREE.MeshStandardMaterial({ color: 0xd9ac72, roughness: 0.6, transparent: true, opacity: 0.26, depthWrite: false });
    this.front = pv(box(LEN, HGT, t, 0, HGT / 2, t / 2), clear, 0, DEP / 2 + 0.01);
    this.front.add(new THREE.Mesh(merge([...ribs(t + 0.03), box(LEN, 0.05, 0.05, 0, HGT - 0.025, t + 0.025), box(LEN, 0.05, 0.05, 0, 0.025, t + 0.025)]), M.wood));
    this.back = pv(merge([box(LEN, HGT, t, 0, HGT / 2, -t / 2), ...ribs(-t - 0.03)]), M.ply, 0, -DEP / 2 - 0.01);
    this.endL = pv(box(t, HGT, DEP + t * 2, -t / 2, HGT / 2, 0), M.ply, -LEN / 2 - 0.01, 0);
    this.endR = pv(box(t, HGT, DEP + t * 2, t / 2, HGT / 2, 0), M.ply, LEN / 2 + 0.01, 0);
    this.floor = new THREE.Mesh(box(LEN + 0.1, 0.05, DEP + 0.12, 0, -HGT / 2 - 0.03, 0), M.ply);
    this.group.add(this.floor);
    this.sheet = new THREE.Mesh(merge([box(LEN + 0.1, 0.02, DEP + 0.16, 0, 0, 0), box(LEN + 0.1, 0.12, 0.012, 0, -0.06, DEP / 2 + 0.1)]), new THREE.MeshStandardMaterial({ color: c.bright ? 0x5f9fc4 : 0x427594, roughness: 0.7 }));
    this.group.add(this.sheet);
    this.bucket = new THREE.Group();
    const cone = new THREE.CylinderGeometry(0.3, 0.1, 0.4, 24, 1, true);
    cone.translate(0, 0.55, 0);
    const stream = new THREE.CylinderGeometry(0.06, 0.075, 0.6, 14);
    stream.translate(0, 0.05, 0);
    this.bucket.add(new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ color: 0x5b646d, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide })), new THREE.Mesh(stream, M.wet));
    this.group.add(this.bucket);
    const rg = [new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), new THREE.CylinderGeometry(0.018, 0.018, 0.6, 8), new THREE.BoxGeometry(0.24, 0.13, 0.13)];
    rg[1]!.translate(0, 0.5, 0);
    rg[2]!.translate(0, 0.82, 0);
    this.rod = new THREE.Mesh(merge(rg), M.steelDark);
    this.group.add(this.rod);
    this.tag = tagSheet([{ text: BEAM.labels.form, pos: [-1.45, HGT / 2 + 0.17, DEP / 2 + 0.12], color: B_COLOR }], 0.1);
    this.group.add(this.tag);
    this.group.visible = false;
  }

  snap(up: number): void {
    this.up = this.k = up;
    this.cover = false;
    this.coverK = 0;
    this.pour = this.vib = -1;
  }

  update(dt: number, t: number): void {
    if (!this.group.visible) return;
    this.k = ease(this.k, this.up, dt, 4.5);
    const lay = (1 - this.k) * (Math.PI / 2 - 0.03);
    this.front.rotation.x = lay;
    this.back.rotation.x = -lay;
    this.endL.rotation.z = lay;
    this.endR.rotation.z = -lay;
    // 다 눕힌 틀은 치운다
    for (const g of [this.front, this.back, this.endL, this.endR, this.tag]) g.visible = this.k > 0.04;
    this.floor.visible = this.k > 0.04;
    this.coverK = ease(this.coverK, this.cover ? 1 : 0, dt, 4);
    this.sheet.visible = this.coverK > 0.03;
    this.sheet.position.set(0, HGT / 2 + 0.03 + 0.5 * (1 - this.coverK), -0.6 * (1 - this.coverK));
    this.bucket.visible = this.pour >= 0 && this.pour < 1;
    this.bucket.position.set(-1.6 + 3.2 * Math.max(0, this.pour), HGT / 2 + 0.1, 0);
    this.rod.visible = this.vib >= 0 && this.vib < 1;
    this.rod.position.set(-1.7 + 3.4 * Math.max(0, this.vib), 0.1 + 0.14 * Math.abs(Math.sin(this.vib * 16)) + Math.sin(t * 95) * 0.003, 0);
  }
}

export interface BeamScene {
  group: THREE.Group;
  main: BeamRig;
  cant: BeamRig;
  cantHold: THREE.Group;
  form: FormRig;
  update(dt: number, t: number): void;
}

export function buildBeamScene(c: Ctx): BeamScene {
  const g = new THREE.Group();
  g.name = 'steel:beamYard';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 바닥
  const ft = grainTex([176, 174, 168], 15);
  ft.repeat.set(6, 7);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 26), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(2.5, 0, 9.1);
  floor.receiveShadow = true;
  g.add(floor);
  // 벽: 거푸집 자국이 남은 콘크리트(이음 줄과 구멍)
  const wt = canvasTex(512, 512, (q) => {
    q.fillStyle = '#b9b7b1';
    q.fillRect(0, 0, 512, 512);
    const r = rng(33);
    for (let i = 0; i < 900; i++) {
      q.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,60,58'},${0.03 + r() * 0.05})`;
      q.fillRect(r() * 512, r() * 512, 2 + r() * 7, 2 + r() * 4);
    }
    q.strokeStyle = 'rgba(70,70,68,.45)';
    q.lineWidth = 3;
    q.strokeRect(1, 1, 510, 510);
    q.fillStyle = 'rgba(50,50,48,.7)';
    for (const x of [128, 384])
      for (const y of [128, 384]) {
        q.beginPath();
        q.arc(x, y, 7, 0, Math.PI * 2);
        q.fill();
      }
  });
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  // 벽은 보보다 어둡게(같은 콘크리트색이면 보가 벽에 묻힌다)
  const wm = new THREE.MeshStandardMaterial({ map: wt, color: 0x77808b, roughness: 0.92 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 2.2, (uv.getY(k) * h) / 2.2);
    const m = new THREE.Mesh(geo, wm);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  wall(22, 9, 2.5, -3.2, 0);
  wall(26, 9, -8.5, 9.7, Math.PI / 2);
  wall(26, 9, 13.5, 9.7, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 26), c.M.concreteDark);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(2.5, 8.9, 9.1);
  g.add(ceil);
  // 간판
  const st = canvasTex(1024, 160, (q) => {
    q.fillStyle = '#23282d';
    q.fillRect(0, 0, 1024, 160);
    q.fillStyle = css(B_COLOR);
    q.fillRect(0, 0, 14, 160);
    q.fillStyle = '#f3f5f7';
    q.font = `900 64px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(BEAM.title, 512, 84);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.47), new THREE.MeshBasicMaterial({ map: st, toneMapped: false }));
  sign.position.set(0, 3.7, -3.17);
  g.add(sign);
  // 빛
  g.add(new THREE.HemisphereLight(0xffffff, 0x6a6660, c.bright ? 1.5 : 1.15));
  const key = new THREE.SpotLight(0xffffff, 230, 0, 0.8, 0.5, 2);
  key.position.set(2.2, 6.2, 5.4);
  key.target.position.set(1.6, 1.2, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
  }
  g.add(key, key.target);
  // 두 끝을 받친 보: 강철 받침 둘
  const main = new BeamRig(c, 'simple');
  main.group.position.set(0, CY, 0);
  g.add(main.group);
  const sup: THREE.BufferGeometry[] = [];
  const base = CY - HGT / 2;
  for (const x of [-LEN / 2 + 0.14, LEN / 2 - 0.14]) {
    sup.push(box(0.3, base - 0.12, 0.5, x, (base - 0.12) / 2, 0), box(0.5, 0.06, 0.7, x, 0.03, 0));
    const cap = new THREE.CylinderGeometry(0.06, 0.06, 0.5, 16);
    cap.rotateX(Math.PI / 2);
    cap.translate(x, base - 0.06, 0);
    sup.push(cap);
  }
  const supM = new THREE.Mesh(merge(sup), c.M.steelDark);
  supM.castShadow = supM.receiveShadow = true;
  g.add(supM);
  const form = new FormRig(c);
  form.group.position.set(0, CY, 0);
  g.add(form.group);
  // 내민 보: 왼쪽 벽에 박힘
  const cantHold = new THREE.Group();
  cantHold.position.set(CANT_X, 0, 0);
  const wb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.0, 1.5), c.M.concreteDark);
  wb.position.set(-LEN / 2 - 0.35, 1.5, 0);
  wb.castShadow = wb.receiveShadow = true;
  const cant = new BeamRig(c, 'cantilever');
  cant.group.position.y = CY;
  cantHold.add(wb, cant.group);
  g.add(cantHold);
  // 움직이지 않는 이름표
  const L = BEAM.labels;
  const t1 = tagSheet(
    [
      { text: L.support, pos: [-LEN / 2 + 0.14, 0.62, 0.3], color: STEEL_COLOR },
      { text: L.support, pos: [LEN / 2 - 0.14, 0.62, 0.3], color: STEEL_COLOR }
    ],
    0.11
  );
  // 「벽」 이름표는 내민 보와 함께 보이고 숨는다
  cantHold.add(tagSheet([{ text: L.wall, pos: [-LEN / 2 - 0.35, 2.3, 0.77], color: STEEL_COLOR }], 0.13));
  t1.name = 'steel:beamTags';
  g.add(t1);
  return {
    group: g,
    main,
    cant,
    cantHold,
    form,
    update(dt, t) {
      main.update(dt);
      if (cantHold.visible) cant.update(dt);
      form.update(dt, t);
    }
  };
}
