// wood-eaves 처마와 햇빛 — 집을 옆에서 자른 모습. 처마 길이와 계절을 바꾸면 햇빛이 방바닥에 닿는 깊이가 달라진다(force.ts 의 sunDepth).
// 왼쪽 = 방, 오른쪽 = 마당(해가 있는 쪽). 햇빛은 처마 끝과 문 위에 가려진 나머지만 문으로 들어온다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, type Part } from '../common';
import { EAVES, EAVES_CARDS } from '../data';
import { DEV, Lab, Todo, bar, cards, picks, show, slide, type Bar, type Frame, type Picks, type Slide, type Step } from '../kit';
import { X_EAVES as X } from '../labs';
import { DOOR_H, EAVE_H, ROOM_DEEP, SUN, WINTER_NEED, lightAtDoor, sunDepth } from '../force';
import { COL, ball, box, cylY, join, paint, rodG, type V3 } from '../mech';

/** 집 1 m = 모형 S m */
const S = 0.37;
/** 문(벽)의 자리와 방바닥 높이 */
const WX = 0.18;
const FY = 0.16;
const D = 0.9;
const P = (x: number, y: number, z = 0): V3 => [WX + x * S, FY + y * S, z];
/** 지붕의 기울기와 마룻대의 자리 */
const PITCH = 0.36;
const RX = WX - ROOM_DEEP * S * 0.52;
/** 처마 길이(cm) 손잡이의 두 끝 */
const LO = 20;
const HI = 240;

class EavesLab extends Lab {
  private len = 40;
  private season = 0;
  /** 이 길이에서 확인한 계절 */
  private seen = [false, false];
  private L = 0.4;
  private deg = SUN[0] as number;
  private roof: THREE.Mesh;
  private lintel: THREE.Mesh;
  private posts: THREE.Mesh;
  private ridge: THREE.Mesh;
  private raft: THREE.Mesh;
  private sun: THREE.Mesh;
  private beam: THREE.Mesh;
  private pos: Float32Array;
  private tagSun: THREE.Mesh[];
  private tagEave: THREE.Mesh;
  private ui: { todo: Todo; len: Slide; season: Picks; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, EAVES, X);
    const back = WX - ROOM_DEEP * S;
    const g: THREE.BufferGeometry[] = [paint(box(3.2, 0.04, 1.2, 0, 0.02, 0), COL.grass)];
    // 방바닥과 밑, 뒤쪽 벽, 왼쪽 벽
    g.push(paint(box(ROOM_DEEP * S, FY - 0.04, D, WX - (ROOM_DEEP * S) / 2, (FY + 0.04) / 2, 0), COL.woodLight));
    g.push(paint(box(ROOM_DEEP * S + 0.03, EAVE_H * S + 0.12, 0.03, WX - (ROOM_DEEP * S) / 2, FY + (EAVE_H * S + 0.12) / 2, -D / 2 - 0.015), COL.plaster));
    g.push(paint(box(0.03, EAVE_H * S + 0.1, D, back - 0.015, FY + (EAVE_H * S + 0.1) / 2, 0), COL.plaster));
    // 문 위 벽과 문틀(뒤쪽 끝·앞쪽 끝의 기둥은 가늘게)
    const dy = FY + DOOR_H * S;
    // 문 위 벽과 마룻대 밑 기둥은 지붕 밑면까지 닿게 높이를 바꾼다(처마를 늘이면 지붕이 높아진다)
    this.lintel = f.solid(paint(box(0.04, 1, D, 0, 0.5, 0), COL.wood), WX, dy, 0);
    this.posts = f.solid(join([-1, 1].map((k) => paint(box(0.045, 1, 0.045, 0, 0.5, k * (D / 2 - 0.03)), COL.wood))), RX, FY, 0);
    this.ridge = f.solid(paint(new THREE.CylinderGeometry(0.03, 0.03, D + 0.1, 14).rotateX(Math.PI / 2), COL.woodDark), RX, 0, 0);
    g.push(paint(box(0.05, dy - 0.04, 0.05, WX, 0.04 + (dy - 0.04) / 2, -D / 2 + 0.01), COL.wood));
    // 앉은 사람과 낮은 책상
    g.push(paint(new THREE.CapsuleGeometry(0.055, 0.1, 4, 12).translate(back + 0.32, FY + 0.15, -0.22), COL.person), paint(ball(0.047, back + 0.32, FY + 0.305, -0.22), COL.skin), paint(new THREE.CapsuleGeometry(0.036, 0.16, 4, 10).rotateZ(Math.PI / 2).translate(back + 0.32, FY + 0.036, -0.15), COL.dark));
    g.push(paint(box(0.24, 0.02, 0.16, back + 0.55, FY + 0.11, -0.24), COL.woodDark), paint(cylY(0.012, 0.1, back + 0.46, FY + 0.05, -0.24, 8), COL.woodDark), paint(cylY(0.012, 0.1, back + 0.64, FY + 0.05, -0.24, 8), COL.woodDark));
    // 방바닥 눈금(1 m 마다)
    for (let i = 1; i < 4; i++) g.push(paint(box(0.008, 0.003, D, WX - i * S, FY + 0.0015, 0), COL.woodDark));
    f.still(join(g));
    // 지붕과 서까래: 처마 끝이 원점, 왼쪽 위로 뻗는다(길이는 처마 길이에 맞춰 늘린다)
    this.roof = f.solid(paint(box(1, 0.05, D + 0.14, -0.5, 0.055, 0), COL.tile));
    const r: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) r.push(paint(rodG([-1, 0.015, -0.4 + i * 0.16], [0, 0.015, -0.4 + i * 0.16], 0.015, 8), COL.wood));
    this.raft = f.solid(join(r));
    this.sun = f.solid(paint(ball(0.075, 0, 0, 0, 20), 0xffc83d));
    // 햇빛 띠(옆에서 본 네모 + 바닥에 닿는 네모): 자리만 바꾼다
    this.pos = new Float32Array(12 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 3);
    this.beam = new THREE.Mesh(geo, f.c.P.get('wd:sunlight', () => new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false })));
    this.beam.renderOrder = 1;
    f.g.add(this.beam);
    const B = X.labels;
    f.label(B.floor, WX - 2.4 * S, 0.1, D / 2 + 0.03);
    f.label(B.door, WX + 0.14, FY + 0.3, -D / 2 + 0.08);
    this.tagSun = B.sun.map((q) => f.tags(f.g, [[q, 0, 0, 0]]));
    this.tagEave = f.tags(f.g, [[B.eave, 0, 0, 0]]);
    DEV.report[EAVES.id] = () => ({ len: this.len, season: this.season, seen: this.seen, depth: SUN.map((d) => sunDepth(this.len / 100, d)), done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const todo = new Todo(b, X.todo);
    const len = slide(p, 'len', { label: X.len, min: LO, max: HI, step: 10, value: 40, format: (v) => `${v} cm`, ends: X.lenEnds, onInput: (v) => this.act(() => this.setLen(v)) });
    const season = picks(b, 'season', X.seasons, 0, (i) => this.act(() => this.setSeason(i)), X.season);
    this.ui = { todo, len, season, bar: bar(b, X.bar, [WINTER_NEED / ROOM_DEEP, 1]) };
  }
  protected reset(): void {
    this.len = this.open ? 40 : 110;
    this.season = 0;
    this.seen = [false, false];
    if (this.open) this.res?.set('info', X.start);
  }
  protected closed(): void {
    this.ui = null;
  }
  private get good(): [boolean, boolean] {
    const e = this.len / 100;
    return [sunDepth(e, SUN[0]) <= 0, sunDepth(e, SUN[1]) >= WINTER_NEED];
  }
  private setLen(v: number): void {
    if (v !== this.len) this.seen = [false, false];
    this.len = v;
    this.tell();
  }
  private setSeason(i: number): void {
    this.season = i;
    this.tell();
  }
  private tell(): void {
    const [sum, win] = this.good;
    this.seen[this.season] = true;
    if (this.season === 0 && !sum) return void this.res?.set('bad', X.sumIn);
    if (this.season === 1 && !win) return void this.res?.set('bad', X.winOut);
    if (this.seen[0] && this.seen[1] && sum && win) return this.finish(X.ok);
    this.res?.set('info', this.season ? X.winIn : X.sumOut);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const [sum, win] = this.good;
    show(u.todo.root, this.easy);
    u.todo.set([this.seen[0]! && sum, this.seen[1]! && win]);
    u.len.set(this.len);
    u.season.set(this.season);
    show(u.bar.root, this.easy);
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.setSeason(0)],
      [3.4, () => this.setLen(110)],
      [6.4, () => this.setSeason(1)],
      [9.6, () => ((this.season = 0), undefined)],
      [11.4, () => ((this.season = 1), undefined)],
      [13.4, () => undefined]
    ];
  }
  private quad(i: number, a: V3, b: V3, c: V3, d: V3): void {
    [a, b, c, d].forEach((v, k) => this.pos.set(v, (i * 4 + k) * 3));
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있을 때는 여름과 겨울을 번갈아 보인다
    const season = this.open ? this.season : Math.floor(t / 6) % 2;
    this.L = ease(this.L, this.len / 100, dt, 6);
    this.deg = ease(this.deg, SUN[season]!, dt, 4);
    const E = this.L;
    const rad = (this.deg * Math.PI) / 180;
    // 지붕: 처마 끝(E, EAVE_H)에서 왼쪽 위로
    const tip = P(E, EAVE_H);
    const run = E * S + ROOM_DEEP * S * 0.55;
    const w = run / Math.cos(PITCH);
    for (const m of [this.roof, this.raft]) {
      m.position.set(...tip);
      m.rotation.z = -PITCH;
      m.scale.x = w;
    }
    /** 서까래 밑면의 높이 */
    const under = (x: number): number => tip[1] + (tip[0] - x) * Math.tan(PITCH);
    this.lintel.scale.y = under(WX + 0.02) - this.lintel.position.y;
    this.ridge.position.y = under(RX) - 0.032;
    this.posts.scale.y = this.ridge.position.y - 0.028 - FY;
    // 햇빛: 처마 끝을 스친 빛줄기(윗줄)와 문턱을 지나는 나란한 빛줄기(아랫줄) 사이
    const tan = Math.tan(rad);
    const h0 = lightAtDoor(E, this.deg);
    const h = Math.max(0, Math.min(DOOR_H, h0));
    const deep = Math.min(ROOM_DEEP, h / tan);
    const zf = D / 2 - 0.02;
    const zb = -D / 2 + 0.02;
    const xMax = (1.5 - WX) / S;
    const yMax = (1.66 - FY) / S;
    // 윗줄이 닿는 곳(문이 있는 벽이나 마당)과 아랫줄이 닿는 곳
    const F: [number, number] = h0 > 0 ? [0, h0] : [E - EAVE_H / tan, 0];
    const G: [number, number] = h0 > 0 ? [0, 0] : [Math.min(xMax, F[0] + 1.1), 0];
    const far = (a: [number, number]): V3 => {
      const x = Math.min(xMax, a[0] + (yMax - a[1]) / tan);
      return P(x, a[1] + (x - a[0]) * tan, zf);
    };
    this.quad(0, P(F[0], F[1], zf), far(F), far(G), P(G[0], G[1], zf));
    // 방 안의 빛(옆면 세모), 방바닥에 닿은 빛
    this.quad(1, P(0, h, zf), P(0, 0, zf), P(-deep, 0, zf), P(-deep, 0, zf));
    this.quad(2, P(0, 0.012, zf), P(-deep, 0.012, zf), P(-deep, 0.012, zb), P(0, 0.012, zb));
    this.beam.geometry.attributes.position!.needsUpdate = true;
    // 해: 빛 띠의 끝에 둔다
    const [sa, sb] = [far(F), far(G)];
    const sun = [(sa[0] + sb[0]) / 2, (sa[1] + sb[1]) / 2] as const;
    this.sun.position.set(sun[0], sun[1] + 0.05, -0.1);
    this.tagSun.forEach((m, i) => {
      m.visible = i === season;
      m.position.set(Math.min(1.2, sun[0]), sun[1] + 0.2, 0);
    });
    this.tagEave.position.set(tip[0] - 0.12, tip[1] - 0.075, D / 2 + 0.1);
    this.ui?.bar.set(deep / ROOM_DEEP, '', 'rgba(242,194,48,.85)');
  }
  protected extra(b: HTMLElement): void {
    cards(b, EAVES_CARDS);
  }
}

export function buildEaves(f: Frame): Part {
  const lab = new EavesLab(f);
  lab.mount({ dist: 3.1, h: 0.95, look: 0.76, side: 0.95, notes: X.notes });
  return { update: (dt, t) => lab.update(dt, t) };
}
