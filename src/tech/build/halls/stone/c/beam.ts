// stone-beam 돌 보는 길게 걸칠 수 없어요 — 길이(1·2·4칸)·짐·가운데 기둥을 바꾸며 보의 위쪽 눌림과 아래쪽 당김을 본다.
// 당기는 힘 ∝ (제 무게만 0.5, 짐까지 1) × 걸친 칸 수². 휘는 모습은 크게 그렸다(실제 돌 보의 휨은 눈에 보이지 않을 만큼 작다).

import * as THREE from 'three';
import { btn, ease, photoStand, type Part } from '../common';
import { BEAM } from '../data';
import { CRACK, beamPull } from '../force';
import { DEV, Lab, Todo, addRow, bar, picks, setText, show, type Bar, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_BEAM as X } from '../labs';
import { Arrows, Beads, Blocks, COL, box, cylY, join, paint, rock, slab, type V3 } from '../mech';

const CELL = 0.66;
const LEN = [1, 2, 4];
const G = 0.06;
/** 기둥 높이·보 두께·보 너비 */
const HP = 0.56;
const HB = 0.17;
const DB = 0.3;
const Y1 = G + HP;
const SEG = 48;

class BeamLab extends Lab {
  private len = 0;
  private load = false;
  private post = false;
  private seen = [false, false, false, false];
  private L = CELL;
  private bend = 0;
  private beam: THREE.Mesh;
  private base: Float32Array;
  private posts: Blocks;
  private loads: Blocks;
  private crack: THREE.Mesh;
  private beamTag: THREE.Mesh;
  private joint: THREE.Mesh;
  private crackTag: THREE.Mesh;
  private arrows: Arrows;
  private beads: Beads;
  private ui: { len: Picks; load: HTMLButtonElement; post: HTMLButtonElement; bar: Bar; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, BEAM, X);
    f.still(join([paint(box(3.16, G, 0.8, 0, G / 2, 0), COL.soilLight)]));
    const g = paint(new THREE.BoxGeometry(1, HB, DB, SEG, 1, 1), COL.stoneLight);
    this.base = Float32Array.from(g.attributes.position!.array);
    this.beam = f.solid(g, 0, Y1 + HB / 2, 0);
    const post = join([paint(cylY(0.085, HP - 0.08, 0, 0, 0), 0xffffff), paint(box(0.23, 0.04, 0.25, 0, HP / 2 - 0.02, 0), 0xffffff), paint(box(0.23, 0.04, 0.25, 0, -HP / 2 + 0.02, 0), 0xffffff)]);
    this.posts = new Blocks(3, post, f.c.M.many, [0, 0.4, 0], 2);
    this.loads = new Blocks(4, rock(0.4, 0.17, 0.24, 3, 0.07), f.c.M.many, [0, 0.9, 0], 2);
    for (let i = 0; i < 3; i++) this.posts.color(i, new THREE.Color(COL.stone));
    for (let i = 0; i < 4; i++) this.loads.color(i, new THREE.Color(COL.stoneDark));
    this.crack = f.solid(paint(slab([[-0.014, 0], [-0.004, 0.04], [-0.013, 0.07], [0, 0.115], [0.004, 0.07], [0.014, 0.038], [0.012, 0]], 0, 0.008), COL.black));
    // 가운데 기둥 위에서 돌 보 둘이 맞닿은 줄(기둥을 더 세웠을 때만)
    this.joint = f.solid(paint(box(0.007, HB + 0.004, DB + 0.004), COL.black), 0, Y1 + HB / 2, 0);
    this.crackTag = f.tags(f.g, [[X.labels.crack, 0.24, 0, 0.02]], 0.044);
    this.arrows = new Arrows(20, f.c.M.sign, [0, 0.5, 0], 2, 0.013);
    this.beads = new Beads(110, f.c.M.sign, [0, 0.5, 0], 2, 0.015);
    f.g.add(this.posts.mesh, this.loads.mesh, this.arrows.group, this.beads.mesh);
    this.beamTag = f.tags(f.g, [[X.labels.beam, 0, 0, 0]], 0.046);
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.46, y: 1.66, width: 0.62 });
    DEV.report[BEAM.id] = () => ({ len: LEN[this.len], load: this.load, post: this.post, seen: this.seen, pull: this.pull });
  }
  private get pull(): number {
    return beamPull(LEN[this.len]!, this.post ? 1 : 0, this.load);
  }
  protected build(b: HTMLElement): void {
    const len = picks(b, 'len', X.len, (i) => this.act(() => this.set(() => (this.len = i))), X.lenHead);
    const load = btn('', 'load', () => this.act(() => this.set(() => (this.load = !this.load)), false, true));
    const post = btn('', 'post', () => this.act(() => this.setPost(), false, true));
    addRow(b, load, post);
    this.ui = { len, load, post, bar: bar(b, X.bar, CRACK / 9), todo: new Todo(b, X.todo) };
  }
  protected reset(): void {
    this.len = this.open ? 0 : 1;
    this.load = !this.open;
    this.post = false;
    this.seen = [false, false, false, false];
  }
  protected closed(): void {
    this.ui = null;
  }
  private setPost(): void {
    if (this.len === 0) return this.info(X.shortPost);
    this.set(() => (this.post = !this.post));
  }
  /** 값 하나를 바꾸고, 무엇을 바꾸어 어떻게 되었는지 말한다 */
  private set(f: () => void): void {
    const was = { len: this.len, load: this.load, post: this.post };
    f();
    if (this.len === 0) this.post = false;
    const p = this.pull;
    const crack = p > CRACK;
    if (this.len === 0 && this.load) this.seen[0] = true;
    if (this.len === 1) this.seen[1] = true;
    if (this.len === 2 && crack) this.seen[2] = true;
    if (this.len === 2 && this.post && this.load) this.seen[3] = true;
    if (crack) return this.bad(this.load ? X.crack : X.crackSelf);
    if (this.easy || this.showing ? this.seen.every(Boolean) : this.seen[3]) return this.complete(this.post ? `${X.posted} ${X.ok}` : X.ok);
    if (this.len < was.len) return this.info(X.shorter);
    if (this.len > was.len) return this.info(was.len === 0 ? X.two : X.longer);
    if (this.post !== was.post) return this.info(this.post ? X.posted : X.unposted);
    this.info(this.load ? X.loaded : X.plain);
  }
  protected sync(): void {
    const u = this.ui!;
    u.len.set(this.len);
    setText(u.load, X.load[Number(this.load)]!);
    setText(u.post, X.post[Number(this.post)]!);
    show(u.todo.root, this.easy);
    u.todo.set(this.seen);
    const p = this.pull;
    u.bar.set(p / 9, X.barText[p > CRACK ? 2 : p > 1 ? 1 : 0]!, 'rgba(92,156,255,.8)');
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (!this.seen[0]) return [X.tips[0]!, this.len === 0 ? u.load : u.len.buttons[0]];
    if (!this.seen[1]) return [X.tips[1]!, u.len.buttons[1]];
    if (this.len !== 2) return [X.tips[2]!, u.len.buttons[2]];
    // 기둥을 먼저 세워 두었으면 금이 가는 곳을 아직 보지 못했다
    if (!this.seen[2]) return this.post ? [X.tips[5]!, u.post] : [X.tips[2]!, u.len.buttons[2]];
    return this.post ? [X.tips[4]!, u.load] : [X.tips[3]!, u.post];
  }
  protected demoSteps(): Step[] {
    return [
      [0.8, () => this.set(() => (this.load = true))],
      [4.0, () => this.set(() => (this.len = 1))],
      [7.6, () => this.set(() => (this.len = 2))],
      [11.4, () => this.set(() => (this.post = true))]
    ];
  }
  tick(dt: number, t: number): void {
    const n = LEN[this.len]!;
    const spans = this.post ? 2 : 1;
    this.L = dt ? ease(this.L, n * CELL, dt, 6) : n * CELL;
    const still = Math.abs(this.L - n * CELL) < 0.01;
    const crack = this.pull > CRACK;
    this.bend = ease(this.bend, Math.min(0.06, 0.007 + this.pull * 0.006), dt || 1, 5);
    const L = this.L;
    const span = L / spans;
    // 받침 사이마다 활처럼 휜다(받침 위에서는 0)
    const sag = (x: number): number => {
      const u = ((x + L / 2) % span) / span;
      return this.bend * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
    };
    const pos = this.beam.geometry.attributes.position as THREE.BufferAttribute;
    const full = L + 0.2;
    for (let i = 0; i < pos.count; i++) {
      const x = this.base[i * 3]! * full;
      pos.setXYZ(i, x, this.base[i * 3 + 1]! - (Math.abs(x) < L / 2 ? sag(x) : 0), this.base[i * 3 + 2]!);
    }
    pos.needsUpdate = true;
    const px = this.post ? [-L / 2, 0, L / 2] : [-L / 2, L / 2];
    for (let i = 0; i < 3; i++) if (i < px.length) this.posts.set(i, [px[i]!, G + HP / 2, 0]);
      else this.posts.hide(i);
    const cx = (i: number): number => (i - (n - 1) / 2) * CELL * (L / (n * CELL));
    for (let i = 0; i < 4; i++) {
      if (this.load && i < n) this.loads.set(i, [cx(i), Y1 + HB + 0.083 - sag(cx(i)), 0]);
      else this.loads.hide(i);
    }
    // 보의 오른쪽 끝 위(짐과 겹치지 않는 곳)
    this.beamTag.position.set(L / 2 + 0.2, Y1 + HB + 0.05, DB / 2);
    this.joint.visible = this.post;
    this.crack.visible = crack && still;
    this.crackTag.visible = this.crack.visible && this.open;
    this.crack.position.set(0, Y1 - this.bend, DB / 2 + 0.001);
    this.crackTag.position.set(0, Y1 - this.bend - 0.075, DB / 2 + 0.03);
    // 힘: 위쪽 눌림(붉음) · 아래쪽 당김(푸름), 기둥은 위아래 눌림
    const A = this.arrows;
    const z = DB / 2 + 0.03;
    const k = 0.75 + Math.min(1.1, this.pull * 0.13);
    A.begin();
    for (let s = 0; s < spans; s++) {
      const c = -L / 2 + span * (s + 0.5);
      const w = Math.min(0.24, span * 0.32);
      const y = Y1 - this.bend;
      A.pair([c - w, y + HB * 0.76, z], [c + w, y + HB * 0.76, z], true, k);
      A.pair([c - w, y + HB * 0.24, z], [c + w, y + HB * 0.24, z], false, k);
    }
    for (const x of px) A.pair([x, Y1 - 0.08, z], [x, G + 0.08, z], true, 0.85);
    A.end();
    const paths: V3[][] = [];
    for (let i = 0; i < n; i++) {
      const x = cx(i);
      // 가까운 두 받침으로 나뉘어 땅까지
      const l = Math.max(...px.filter((q) => q <= x + 1e-6));
      const r = Math.min(...px.filter((q) => q >= x - 1e-6));
      const y = Y1 + HB * 0.5 - sag(x);
      const top = this.load ? Y1 + HB + 0.1 : y;
      for (const q of l === r ? [l] : [l, r]) paths.push([[x, top, z + 0.02], [x, y, z + 0.02], [q + 0.05, Y1 + HB * 0.5, z + 0.02], [q + 0.05, 0.01, z + 0.02]]);
    }
    this.beads.set(still ? paths : [], t, 0.12, 0.15);
  }
}

export function buildBeam(f: Frame): Part {
  const lab = new BeamLab(f);
  lab.mount({ dist: 3.5, h: 0.95, look: 0.66, bubbleY: 2.6, legend: ['push', 'pull', 'load'], notes: ['exp', 'bigger'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
