// ★ 전용 장면 — 들판 위의 덮개돌·지레·썰매·길·흙 비탈·받침돌과 사람들. 모형 축척은 약 0.4(덮개돌 1.24 × 0.95 × 0.29).
// 상태(Look)만 받아 그린다. 판정은 index.ts, 힘의 셈은 force.ts.
//
// 자리(x): 돌이 처음 놓인 곳 XS → 끌어 옮긴 곳 XH → 비탈 꼭대기 HEAD → 받침돌 가운데 XT. 비탈 길이 = 비 × 받침돌 높이 SH.

import * as THREE from 'three';
import { type Ctx, B_COLOR, clamp, clamp01, ease, lerp, smooth, tagSheet } from '../common';
import { RAMPS, ROAD, WAY, arms } from '../force';
import { X_MOVE as X } from '../labs';
import { Arrows, Beads, Blocks, COL, C_LOAD, C_PUSH, Crew, box, cylZ, join, paint, rock, slab, unitRod, type V2, type V3 } from '../mech';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
const [SL, ST, SW] = [1.24, 0.29, 0.95];
const XS = -4.2;
const XH = -1.75;
const XT = 2.4;
const HEAD = 1.78;
/** 받침돌 높이(= 비탈 높이) */
const SH = 0.36;
/** 썰매 두께·비탈 흙의 앞면(앞쪽 받침돌이 보이게 그보다 안쪽) */
const SLED = 0.07;
const FZ = 0.22;
/** 처음에 돌이 놓인 잔돌 높이·지레로 드는 높이 */
const REST = 0.05;
const LIFT = 0.1;
const LEVER = 1.8;
const PIV = 0.12;
export const MAX = 12;

export interface Look {
  /** 0 지레 · 1 끌기 · 2 비탈 · 3 흙 걷기 */
  stage: number;
  crew: number;
  /** 지레 비(−1 = 아직 고르지 않음)·지레 일의 진행 0~1·힘이 모자라 들썩임 */
  arm: number;
  lift: number;
  strain: boolean;
  road: number;
  way: number;
  haul: number;
  ramp: number;
  top: number;
  pull: number;
  /** 썰매를 빼고 내려앉음 0~1 */
  seat: number;
  dug: number;
  moving: boolean;
  done: boolean;
}

export const footOf = (r: number): number => HEAD - Math.sqrt(r * r - 1) * SH;

export class MoveScene {
  readonly group = new THREE.Group();
  private stone: THREE.Mesh;
  private sled: THREE.Mesh;
  private pebbles: THREE.Mesh;
  private lever: THREE.Mesh;
  private cross: THREE.Mesh;
  private pivot: THREE.Mesh;
  private props: Blocks;
  private roads: THREE.Mesh[];
  private sandM: THREE.MeshStandardMaterial;
  private heap: THREE.Mesh;
  private logs: Blocks;
  private bumps: Blocks;
  private fills: THREE.Mesh[][];
  private post: THREE.Mesh;
  private pile: THREE.Mesh;
  private rope: Blocks;
  private crew: Crew;
  private arrows: Arrows;
  private beads: Beads;
  private tags: Record<'cap' | 'foot' | 'pivot' | 'rope' | 'ramp', THREE.Mesh>;
  private off = 0;
  private wet = 0;
  private grow = 0;
  private side = 0;
  private wetC = new THREE.Color(COL.sandWet);

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'st:moveScene';
    const sky = new THREE.MeshBasicMaterial({ color: c.bright ? 0xdbe8ea : 0x23302f, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), sky);
      o.position.set(x, 4.5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(30, 0, -7, 0);
    wall(20, -14, 3, Math.PI / 2);
    wall(20, 14, 3, -Math.PI / 2);
    const mesh = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      g.add(m);
      return m;
    };
    const land: THREE.BufferGeometry[] = [paint(new THREE.PlaneGeometry(30, 22).rotateX(-Math.PI / 2).translate(0, 0, 4), COL.grass)];
    // 멀리 보이는 언덕과 바위
    for (const [x, w, h] of [[-9, 9, 1.5], [-1, 12, 1.1], [8, 10, 1.8]] as const) land.push(paint(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(w / 2, h, 1.6).translate(x, -0.02, -5.6), 0x93ad78));
    for (let i = 0; i < 7; i++) land.push(paint(rock(0.5 + (i % 3) * 0.2, 0.3 + (i % 2) * 0.12, 0.4, 200 + i, 0.18).translate(-7 + i * 2.1, 0.14, -2.6 - (i % 3) * 0.5), i % 2 ? COL.stoneDark : COL.stone));
    mesh(land).receiveShadow = true;
    g.add(new THREE.HemisphereLight(0xffffff, 0x8d8a72, c.bright ? 2.3 : 1.5));
    const sun = new THREE.DirectionalLight(0xfff2dc, c.bright ? 2.2 : 1.6);
    sun.position.set(-3, 7, 6);
    g.add(sun, sun.target);

    this.stone = mesh([paint(rock(SL, ST, SW, 88, 0.09), COL.stone)]);
    this.sled = mesh([
      ...[-0.19, 0.19].map((z) => paint(slab([[-0.62, 0.006], [0.58, 0.006], [0.68, 0.05], [0.68, SLED], [-0.62, SLED]], z - 0.03, z + 0.03), COL.woodDark)),
      ...[-0.45, 0, 0.45].map((x) => paint(box(0.06, 0.03, 0.44, x, SLED - 0.016, 0), COL.wood))
    ]);
    this.pebbles = mesh([-0.45, 0.45].flatMap((x) => [-0.25, 0.25].map((z, i) => paint(rock(0.13, REST, 0.13, 30 + i, 0.1).translate(XS + x * 0.8, REST / 2, z), COL.stoneDark))));
    this.lever = mesh([paint(box(LEVER, 0.05, 0.07, LEVER / 2, 0, 0), COL.wood)]);
    this.cross = mesh([paint(cylZ(0.022, 1.5, 0, 0, 0, 12), COL.woodDark)]);
    this.pivot = mesh([paint(slab([[-0.1, 0], [0.1, 0], [0.012, PIV - 0.025], [-0.012, PIV - 0.025]], -0.15, 0.15), COL.stoneDark)]);
    this.props = new Blocks(4, new THREE.BoxGeometry(1, 1, 1), c.M.many, [0, 0.3, 0], 7);
    for (let i = 0; i < 4; i++) this.props.color(i, new THREE.Color(COL.woodDark));
    g.add(this.props.mesh);

    // 길 셋
    const [ra, rb] = [-5.0, HEAD - 0.4];
    const rw = rb - ra;
    const rx = (ra + rb) / 2;
    const flat = mesh([paint(box(rw, 0.03, 1.15, rx, -0.009, 0), COL.soilLight)]);
    const rough = mesh([paint(box(rw, 0.03, 1.15, rx, -0.009, 0), COL.soilDark), ...Array.from({ length: 34 }, (_, i) => paint(rock(0.12 + (i % 3) * 0.04, 0.045 + (i % 2) * 0.02, 0.12, 120 + i, 0.2).translate(ra + 0.1 + (i * (rw - 0.2)) / 33, 0.018, -0.46 + ((i * 7) % 10) * 0.1), i % 2 ? COL.soil : COL.stoneDark))]);
    this.sandM = c.P.get('st:moveSand', () => new THREE.MeshStandardMaterial({ color: COL.sand, roughness: 0.95 }));
    const sand = new THREE.Mesh(box(rw, 0.03, 1.15, rx, -0.009, 0), this.sandM);
    g.add(sand);
    this.roads = [flat, rough, sand];
    this.heap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.sandM);
    g.add(this.heap);
    this.logs = new Blocks(34, unitRod(12).rotateX(Math.PI / 2), c.M.many, [0, 0.2, 0], 7);
    for (let i = 0; i < 34; i++) this.logs.color(i, new THREE.Color(i % 2 ? COL.wood : 0xa87c49));
    this.bumps = new Blocks(18, rock(1, 1, 1, 61, 0.15), c.M.many, [1, 0.2, 0], 4);
    for (let i = 0; i < 18; i++) this.bumps.color(i, new THREE.Color(i % 2 ? COL.soilDark : COL.stoneDark));
    g.add(this.logs.mesh, this.bumps.mesh);

    // 받침돌 둘(탁자식의 판돌)과 비탈 흙: 비마다 세 층(위에서부터 걷는다)
    mesh([-0.3, 0.3].map((z, i) => paint(rock(0.92, SH + 0.05, 0.12, 50 + i, 0.07).translate(XT, (SH - 0.05) / 2, z), COL.stoneLight)));
    const colors = [COL.soilDark, COL.soil, COL.soilLight];
    this.fills = RAMPS.map((r) =>
      [0, 1, 2].map((i) => {
        const h = SH / 3;
        const [y0, y1] = [h * i, h * (i + 1)];
        const w = HEAD - footOf(r);
        const xl = (y: number): number => footOf(r) + (w * y) / SH;
        const xr = (y: number): number => 3.2 - y * 0.35;
        const pts: V2[] = [[xl(y0), y0], [xr(y0), y0], [xr(y1), y1], [xl(y1), y1]];
        return mesh([paint(slab(pts, -0.56, FZ), colors[i]!)]);
      })
    );
    this.post = mesh([paint(cylZ(0.045, 0.7, 3.0, SH + 0.045, -0.12, 16), COL.woodDark)]);
    this.pile = mesh([paint(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.5, 0.55), COL.soil)]);
    this.pile.position.set(1.4, 0, -1.6);
    this.rope = new Blocks(4, unitRod(8), c.M.many, [0, 0.4, 0], 7);
    for (let i = 0; i < 4; i++) this.rope.color(i, new THREE.Color(COL.rope));
    g.add(this.rope.mesh);
    this.crew = new Crew(MAX, c.M.many, [0, 0.4, 0], 8);
    this.arrows = new Arrows(12, c.M.sign, [0, 0.5, 0], 7, 0.022);
    this.beads = new Beads(60, c.M.sign, [2.4, 0.4, 0], 2, 0.022);
    g.add(this.crew.group, this.arrows.group, this.beads.mesh);
    const tag = (text: string): THREE.Mesh => {
      const m = tagSheet([{ text, pos: [0, 0, 0], color: B_COLOR }], 0.085);
      g.add(m);
      return m;
    };
    const L = X.labels;
    this.tags = { cap: tag(L.cap), foot: tag(L.foot), pivot: tag(L.pivot), rope: tag(L.rope), ramp: tag(L.ramp) };
    this.tags.foot.position.set(XT + 0.1, 0.14, 0.4);
  }

  /** 바로 처음 모습으로(부드럽게 옮기지 않고) */
  snap(): void {
    this.off = this.wet = this.grow = this.side = 0;
  }

  draw(q: Look, dt: number, t: number): void {
    const on = q.moving || q.strain;
    // ── 길 ──
    this.roads.forEach((m, i) => (m.visible = i === q.road));
    this.wet = ease(this.wet, q.way === WAY.WET && q.road === ROAD.SAND ? 1 : 0, dt, 4);
    this.sandM.color.set(COL.sand).lerp(this.wetC, this.wet);

    // ── 비탈 흙 ──
    this.grow = q.ramp < 0 ? 0 : Math.min(1, this.grow + dt / 0.9);
    this.fills.forEach((f, r) =>
      f.forEach((m, i) => {
        m.visible = r === q.ramp && i < 3 - q.dug;
        m.scale.y = Math.max(0.01, this.grow);
      })
    );
    const ramp = q.ramp >= 0 && this.grow > 0.2;
    const foot = ramp ? footOf(RAMPS[q.ramp]!) : 99;
    const slope = Math.atan2(SH, HEAD - foot);
    const ground = (x: number): number => (ramp ? SH * clamp01((x - foot) / (HEAD - foot)) * this.grow : 0);
    this.pile.visible = q.dug > 0;
    this.pile.scale.setScalar(0.45 + 0.2 * q.dug);

    // ── 돌과 썰매의 자리 ──
    const x = q.pull > 0 ? lerp(XH, XT, q.pull) : lerp(XS, XH, q.haul);
    const way = q.stage === 1 ? [0, 0.07, 0.034, 0][Math.max(0, q.way)]! : q.stage === 2 && q.top === 0 && x > foot - 0.4 ? 0.02 : 0;
    this.off = ease(this.off, way, dt, 7);
    const h = 0.5;
    const [ya, yb] = [ground(x - h), ground(x + h)];
    const tilt = Math.atan2(yb - ya, h * 2);
    const y = Math.max((ya + yb) / 2, ground(x)) + this.off;
    const u = q.lift;
    const e = smooth(0.88, 1, u);
    if (q.stage === 0) {
      // 지레로 왼쪽을 들고 받친 뒤, 오른쪽도 들고 받친다. 그 사이로 썰매를 밀어 넣는다
      const wob = q.strain ? 0.006 + 0.004 * Math.sin(t * 16) : 0;
      const l = lerp(REST + LIFT * smooth(0.02, 0.26, u) + wob, SLED, e);
      const r = lerp(REST + LIFT * smooth(0.42, 0.66, u), SLED, e);
      this.stone.position.set(XS, (l + r) / 2 + ST / 2, 0);
      this.stone.rotation.z = Math.atan2(r - l, SL);
      this.sled.visible = u > 0.68;
      this.sled.position.set(XS, 0, -1.3 * (1 - smooth(0.68, 0.87, u)));
      this.sled.rotation.z = 0;
    } else {
      const k = q.seat;
      const drop = SLED * smooth(0.7, 1, k);
      const off = SLED - drop;
      this.stone.rotation.z = tilt;
      this.stone.position.set(x - Math.sin(tilt) * (off + ST / 2), y + Math.cos(tilt) * (off + ST / 2), 0);
      this.sled.visible = k < 0.68;
      // 받쳐 놓고 썰매만 비탈 아래로 빼낸다
      const sx = x - 2.2 * smooth(0.05, 0.66, k);
      const [a, b] = [ground(sx - h), ground(sx + h)];
      this.sled.position.set(sx, Math.max((a + b) / 2, ground(sx)) + this.off, 0);
      this.sled.rotation.z = Math.atan2(b - a, h * 2);
    }
    this.pebbles.visible = q.stage === 0;
    // 받침 나무: 1단계에는 든 쪽마다, 내려앉을 때에는 네 귀퉁이에
    for (let i = 0; i < 4; i++) {
      const [sx, sz] = [i % 2 ? 1 : -1, i > 1 ? 1 : -1];
      const lifted = q.stage === 0 && u < 0.97 && u > (sx < 0 ? 0.3 : 0.68);
      const seat = q.seat > 0 && q.seat < 1;
      if (lifted || seat) {
        const hh = lifted ? lerp(REST + LIFT, SLED, e) : SLED * (1 - smooth(0.7, 1, q.seat));
        this.props.set(i, [(lifted ? XS : XT) + sx * 0.5, (lifted ? 0 : SH) + hh / 2, sz * 0.36], [0.12, Math.max(0.002, hh), 0.12]);
      } else this.props.hide(i);
    }

    // ── 지레 ──
    const lv = q.stage === 0 && q.arm >= 0 && u < 0.7;
    const right = u > 0.34;
    this.side = ease(this.side, right ? 1 : 0, dt, 7);
    this.lever.visible = this.cross.visible = this.pivot.visible = lv;
    const A = this.arrows;
    A.begin();
    const s = right ? 1 : -1;
    const ratio = [6, 4, 2, 1, 0.5][Math.max(0, q.arm)]!;
    const a = arms(ratio, LEVER);
    const tipX = XS + s * (SL / 2 - 0.1);
    const press = right ? smooth(0.42, 0.66, u) : smooth(0.02, 0.26, u);
    const tipY = REST - 0.028 + LIFT * press + (q.strain ? 0.006 : 0);
    const pivX = tipX + s * Math.sqrt(Math.max(0.01, a.load ** 2 - (PIV - tipY) ** 2));
    const ang = Math.atan2(PIV - tipY, Math.abs(pivX - tipX));
    const endX = tipX + s * Math.cos(ang) * LEVER;
    const endY = tipY + Math.sin(ang) * LEVER;
    if (lv) {
      this.lever.position.set(tipX, tipY, 0);
      this.lever.rotation.set(0, s > 0 ? 0 : Math.PI, ang);
      this.cross.position.set(endX - s * 0.05, endY + 0.045, 0);
      this.pivot.position.set(pivX, 0, 0);
      if (u < 0.3 || (right && u > 0.4)) {
        // 누르는 쪽(붉음)과 돌의 무게(노랑)
        A.add([endX - s * 0.05, endY + 0.62, 0.0], [endX - s * 0.05, endY + 0.2, 0.0], C_PUSH, 1 + 0.5 / Math.max(0.5, ratio));
        A.add([tipX, REST + ST + 0.5 + LIFT * press, 0], [tipX, REST + ST + 0.12 + LIFT * press, 0], C_LOAD, 1.6);
      }
    }

    // ── 굴림대·박은 통나무·비탈에 깐 통나무 ──
    let n = 0;
    const log = (lx: number, ly: number, r: number, len: number, z = 0, yaw = 0): void => {
      if (n < this.logs.n) this.logs.set(n++, [lx, ly, z], [r, r, len], [0, yaw, 0]);
    };
    if (q.stage === 1 && q.way === WAY.ROLLER) {
      // 굴림대는 썰매가 간 거리의 절반만큼 굴러 뒤로 처진다 — 뒤로 나온 것은 앞에 다시 깐다
      const travel = x - XS;
      const stuck = q.road !== ROAD.FLAT;
      for (let i = 0; i < 24; i++) {
        const lx = XS - 1.4 + i * 0.3 + travel / 2;
        if (lx > x - 0.68 && lx < Math.min(x + 1.2, XH + 1.3)) log(lx, 0.04 - (stuck && q.road === ROAD.SAND ? 0.02 : 0), 0.035, 1.0, 0, stuck ? 0.22 * Math.sin(i * 2.7) : 0);
      }
    } else if (q.stage === 1 && q.way === WAY.PINNED) for (let i = 0; i < 16; i++) log(XS - 0.75 + i * 0.3, 0.006, 0.034, 1.0);
    if (ramp && q.top === 0 && q.dug === 0) {
      const L = Math.hypot(HEAD - foot, SH);
      for (let i = 0; i * 0.24 < L - 0.06; i++) {
        const d = 0.08 + i * 0.24;
        log(foot + Math.cos(slope) * d, Math.sin(slope) * d * this.grow - 0.012, 0.032, 0.74, -0.17);
      }
    }
    this.logs.hideFrom(n);
    for (let i = 0; i < 18; i++) {
      if (ramp && q.top === 2 && q.dug === 0) {
        const d = ((i + 0.5) / 18) * (HEAD - foot);
        this.bumps.set(i, [foot + d, ((SH * d) / (HEAD - foot)) * this.grow, -0.48 + ((i * 5) % 7) * 0.105], [0.13, 0.055, 0.12], [0, i, slope]);
      } else this.bumps.hide(i);
    }
    // 마른 모래는 썰매 앞에 쌓인다
    const hp = q.stage === 1 && q.road === ROAD.SAND && q.way !== WAY.WET && q.way >= 0 ? clamp(q.haul * 5 + (q.strain ? 0.4 : 0), 0, 1) : 0;
    this.heap.visible = hp > 0.03;
    this.heap.position.set(x + 0.72, 0.003, 0);
    this.heap.scale.set(0.2 * hp, 0.13 * hp, 0.42 * hp);

    // ── 밧줄과 사람들 ──
    this.post.visible = ramp && q.stage === 2 && this.grow > 0.95;
    const nose: V3 = [x + Math.cos(tilt) * 0.66 - Math.sin(tilt) * 0.05, y + Math.sin(tilt) * 0.66 + 0.05, 0];
    let pts: V3[] = [];
    this.crew.hideFrom(q.crew);
    const rows = Math.ceil(q.crew / 2);
    if (q.stage === 0) {
      const w = 2 * this.side - 1;
      for (let i = 0; i < q.crew; i++) {
        const k = i % 2 ? 1 : -1;
        const z = (Math.floor(i / 2) - (rows - 1) / 2) * 0.235;
        if (!lv) {
          // 지레가 없을 때(고르기 전·썰매를 밀어 넣는 동안)는 곁에 서서 본다
          const rx = u > 0.6 ? XS + 1.5 : XS - 1.7;
          this.crew.set(i, { at: [rx + k * 0.22, 0, z * 1.15 + 0.15], face: u > 0.6 ? -1 : 1, lean: 0, hand: [rx + k * 0.22, 0.2, z * 1.15 + 0.15], step: 0 });
          continue;
        }
        const bar: V3 = [endX - s * 0.05, endY + 0.06, z];
        const walk = Math.abs(w - s) > 0.12;
        const cx = walk ? XS + w * Math.abs(endX - XS) : bar[0];
        const cz = walk ? z + Math.sin(this.side * Math.PI) * 1.5 : z;
        this.crew.set(i, { at: [cx + k * 0.2, 0, cz], face: walk ? 1 : k > 0 ? -1 : 1, lean: walk ? 0.15 : 0.15 + 0.75 * clamp01((0.5 - endY) / 0.45), hand: walk ? [cx + k * 0.2, 0.2, cz] : bar, step: walk ? t * 9 + i : 0 });
      }
    } else if (q.stage === 1) {
      const lead = 0.55;
      const far = nose[0] + lead + (rows - 1) * 0.3;
      pts = [nose, [nose[0] + lead - 0.1, 0.35, 0], [far + 0.1, 0.35, 0]];
      for (let i = 0; i < q.crew; i++) {
        const cx = nose[0] + lead + Math.floor(i / 2) * 0.3;
        this.crew.set(i, { at: [cx + 0.1, 0, i % 2 ? 0.15 : -0.15], face: 1, lean: on ? (q.strain ? 0.6 : 0.42) : 0.08, hand: [cx, 0.35, i % 2 ? 0.03 : -0.03], step: q.moving ? t * 6 + i : 0 });
      }
    } else if (q.stage === 2) {
      // 받침돌 뒤 제자리에서 손을 번갈아 밧줄을 당겨 모은다. 밧줄은 비탈 위 통나무를 넘는다
      const bar: V3 = [3.0, SH + 0.095, 0];
      const hands = 0.37;
      const far = 3.62 + (rows - 1) * 0.27;
      const crest: V3 = [HEAD, SH + 0.035, 0];
      if (ramp) pts = nose[0] < HEAD - 0.05 ? [nose, crest, bar, [3.4, hands, 0], [far, hands, 0]] : [nose, bar, [3.4, hands, 0], [far, hands, 0]];
      for (let i = 0; i < q.crew; i++) {
        const cx = 3.66 + Math.floor(i / 2) * 0.27;
        const reach = q.moving ? 0.07 * Math.sin(t * 5 + i * 1.3) : 0;
        this.crew.set(i, { at: [cx, 0, i % 2 ? 0.16 : -0.16], face: -1, lean: on ? (q.strain ? -0.5 : -0.34) : 0, hand: ramp ? [cx - 0.16 + reach, hands, i % 2 ? 0.03 : -0.03] : [cx, 0.2, i % 2 ? 0.16 : -0.16], step: 0 });
      }
    } else
      for (let i = 0; i < q.crew; i++) {
        const cx = 3.75 + Math.floor(i / 2) * 0.32;
        this.crew.set(i, { at: [cx, 0, i % 2 ? 0.3 : -0.25], face: -1, lean: 0, hand: [cx, 0.2, i % 2 ? 0.3 : -0.25], step: 0 });
      }
    const roped = q.seat <= 0;
    for (let i = 0; i < 4; i++) {
      if (roped && i < pts.length - 1) this.rope.rod(i, pts[i]!, pts[i + 1]!, 0.013);
      else this.rope.hide(i);
    }
    if (on && roped && pts.length > 1) A.pair([nose[0] + 0.02, nose[1] + 0.12, 0.05], [nose[0] + 0.62, nose[1] + 0.12 + (q.stage === 2 ? Math.sin(tilt) * 0.6 : 0.14), 0.05], false, q.strain ? 1.7 : 1.15);

    // ── 끝: 받침돌이 눌리며 무게를 땅으로 ──
    const paths: V3[][] = [];
    if (q.done) {
      for (const dx of [-0.27, 0.27]) {
        A.pair([XT + dx, SH - 0.02, 0.4], [XT + dx, 0.02, 0.4], true, 1.2);
        paths.push([[XT + dx * 0.3, SH + ST * 0.5, 0.52], [XT + dx * 0.6, SH + ST * 0.5, 0.52], [XT + dx * 0.6, SH - 0.02, 0.4], [XT + dx * 0.6, 0.01, 0.4]]);
      }
    }
    A.end();
    this.beads.set(paths, t, 0.12, 0.16);

    // ── 이름표 ──
    const T = this.tags;
    T.cap.position.set(this.stone.position.x, this.stone.position.y + (q.stage === 0 && lv ? 0.02 : ST / 2 + 0.12), q.stage === 0 && lv ? SW / 2 + 0.03 : 0.1);
    T.pivot.visible = lv;
    T.pivot.position.set(pivX, 0.05, 0.75);
    T.rope.visible = roped && pts.length > 1;
    if (pts.length > 1) T.rope.position.set(q.stage === 2 ? 3.2 : nose[0] + 0.32, q.stage === 2 ? SH + 0.4 : 0.12, q.stage === 2 ? 0.1 : 0.2);
    // 다 끝나면 받침돌의 화살표와 구슬을 가리지 않게 아래로
    T.foot.position.y = q.done ? 0.08 : 0.14;
    T.foot.position.z = q.done ? 0.72 : 0.4;
    T.ramp.visible = ramp && q.dug === 0;
    T.ramp.position.set(lerp(foot, HEAD, 0.72), 0.12, FZ + 0.08);
  }
}
