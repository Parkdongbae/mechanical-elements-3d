// stone-pyramid 피라미드의 돌 — 큰 피라미드 모형(왼쪽 절반은 흰 석회암을 덮은 모습, 오른쪽 절반은 안쪽 돌)과 모래 위 썰매 끌기(마른 모래·적신 모래).
// 모형의 높이 : 밑변 = 146 : 230. 층 수는 줄여 그렸다. 사람 수와 돌의 크기도 모형 값이다.

import * as THREE from 'three';
import { btn, clamp01, ease, photoStand, type Part } from '../common';
import { PYRAMID } from '../data';
import { DEV, Lab, Todo, bar, picks, type Bar, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_PYR as X } from '../labs';
import { Arrows, COL, Crew, box, hexa, join, paint, rodG, unitRod, type V3 } from '../mech';

const B = 0.98;
const HP = (B * 146) / 230;
const PX = -0.78;
const PZ = -0.2;
const LAYERS = 14;
/** 모래 길 */
const TZ = 0.46;
const TY = 0.08;
const X0 = -1.2;
const X1 = -0.05;
const MEN = 4;

class PyramidLab extends Lab {
  private sand = -1;
  private run = 0;
  private going = false;
  private seen = [false, false];
  private wet = 0;
  private sandM: THREE.MeshStandardMaterial;
  private sled: THREE.Mesh;
  private heap: THREE.Mesh;
  private rope: THREE.Mesh;
  private crew: Crew;
  private arrows: Arrows;
  private ui: { sand: Picks; go: HTMLButtonElement; bar: Bar; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, PYRAMID, X);
    const parts: THREE.BufferGeometry[] = [paint(box(3.0, 0.05, 1.42, 0, 0.025, 0), COL.sand)];
    const Y = 0.05;
    for (let i = 0; i < LAYERS; i++) {
      const w = B * (1 - i / LAYERS) - 0.02;
      const h = HP / LAYERS;
      parts.push(paint(box(w, h, w, PX, Y + h * (i + 0.5), PZ), i % 2 ? 0xc9ae7c : 0xb99b69));
    }
    // 겉을 덮은 흰 석회암: 왼쪽 절반
    const b = B / 2 + 0.012;
    const top: V3 = [PX, Y + HP + 0.012, PZ];
    parts.push(paint(hexa([[PX - b, Y, PZ + b], [PX - b, Y, PZ - b], [PX, Y, PZ - b], [PX, Y, PZ + b]], [[top[0] - 0.001, top[1], top[2] + 0.001], [top[0] - 0.001, top[1], top[2] - 0.001], [top[0], top[1], top[2] - 0.001], [top[0], top[1], top[2] + 0.001]]), COL.lime));
    f.still(join(parts));
    this.sandM = f.c.P.get('st:sledSand', () => new THREE.MeshStandardMaterial({ color: COL.sand, roughness: 0.95 }));
    const road = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.03, 0.34).translate(0, TY - 0.015, TZ), this.sandM);
    f.g.add(road);
    this.sled = f.solid(join([...[-0.07, 0.07].map((z) => paint(box(0.42, 0.03, 0.028, 0, 0.015, z), COL.woodDark)), ...[-0.13, 0, 0.13].map((x) => paint(box(0.03, 0.02, 0.19, x, 0.04, 0), COL.wood)), paint(box(0.28, 0.17, 0.17, -0.01, 0.135, 0), COL.lime), paint(rodG([-0.01, 0.045, 0.09], [-0.01, 0.222, 0.09], 0.007), COL.rope), paint(box(0.012, 0.012, 0.19, -0.01, 0.225, 0), COL.rope)]));
    this.heap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.sandM);
    f.g.add(this.heap);
    this.rope = f.solid(paint(unitRod(8), COL.rope));
    this.crew = new Crew(MEN, f.c.M.many, [0, 0.3, TZ], 2, 0.36);
    this.arrows = new Arrows(4, f.c.M.sign, [0, 0.3, TZ], 2, 0.012);
    f.g.add(this.crew.group, this.arrows.group);
    f.label(X.labels.pyr, PX, Y + HP + 0.12, PZ + 0.1);
    f.label(X.labels.tall, PX + 0.47, Y + HP * 0.96, PZ + 0.1);
    f.label(X.labels.wide, PX + 0.7, Y + HP * 0.7, PZ + 0.1);
    f.label(X.labels.lime, PX - 0.32, Y + HP * 0.5, PZ + 0.36);
    photoStand(f.c, f.slot, f.top, { lx: 0.72, lz: -0.5, y: 0.82, width: 0.66 });
    DEV.report[PYRAMID.id] = () => ({ sand: this.sand, run: this.run, going: this.going, seen: this.seen });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      sand: picks(b, 'sand', X.sand, (i) => this.act(() => this.setSand(i)), X.head),
      go: btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'),
      bar: null as unknown as Bar,
      todo: null as unknown as Todo
    };
    b.appendChild(this.ui.go);
    this.ui.bar = bar(b, X.bar);
    this.ui.todo = new Todo(b, X.todo);
  }
  protected reset(): void {
    this.sand = this.open ? -1 : 1;
    this.run = this.open ? 0 : 0.45;
    this.going = false;
    this.seen = [false, false];
  }
  protected closed(): void {
    this.ui = null;
  }
  private setSand(i: number): void {
    if (this.going) return this.info(X.busy);
    if (i === this.sand) return;
    this.sand = i;
    this.run = 0;
    this.res?.set('', '');
  }
  private go(): void {
    if (this.sand < 0) return this.info(X.pick);
    if (this.going) return this.info(X.busy);
    this.run = 0;
    this.going = true;
    this.info(X.busy);
  }
  private arrive(): void {
    this.going = false;
    this.seen[this.sand] = true;
    const text = this.sand ? X.wet : X.dry;
    if (this.seen.every(Boolean)) this.complete(`${text} ${X.ok}`);
    else this.info(text);
    this.refresh();
  }
  protected sync(): void {
    const u = this.ui!;
    u.sand.set(this.sand);
    u.sand.buttons.forEach((q, i) => q.classList.toggle('done', this.seen[i]!));
    u.go.disabled = this.sand < 0;
    u.todo.set(this.seen);
    const k = this.sand < 0 ? 0 : this.sand ? 0.42 : 0.84;
    u.bar.set(k, X.barText[this.sand + 1]!, 'rgba(92,156,255,.75)');
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (this.going) return null;
    const want = this.seen[0] ? 1 : 0;
    return this.sand === want ? [X.tips[2]!, u.go] : [X.tips[want]!, u.sand.buttons[want]];
  }
  protected demoSteps(): Step[] {
    return [
      [0.8, () => this.setSand(0)],
      [2.0, () => this.go()],
      [9.6, () => this.setSand(1)],
      [10.8, () => this.go()]
    ];
  }
  tick(dt: number, t: number): void {
    const dry = this.sand !== 1;
    if (this.going) {
      this.run = clamp01(this.run + dt / (dry ? 5.4 : 2.9));
      if (this.run >= 1) this.arrive();
    }
    this.wet = dt ? ease(this.wet, dry ? 0 : 1, dt, 4) : Number(!dry);
    this.sandM.color.set(COL.sand).lerp(this.wetC, this.wet);
    const x = X0 + (X1 - X0) * this.run;
    this.sled.position.set(x, TY, TZ);
    // 마른 모래는 썰매 앞에 쌓인다
    const h = dry && this.sand === 0 ? Math.min(1, this.run * 3) : 0;
    this.heap.visible = h > 0.02;
    this.heap.position.set(x + 0.23, TY - 0.002, TZ);
    this.heap.scale.set(0.1 * h + 0.001, 0.075 * h + 0.001, 0.12 * h + 0.001);
    const hand = (i: number): V3 => [x + 0.62 + i * 0.27, TY + 0.19, TZ + 0.02];
    const a: V3 = [x + 0.2, TY + 0.04, TZ];
    const b = hand(MEN - 1);
    // 밧줄: 썰매에서 첫 사람 손까지 비스듬히, 그 뒤로는 손을 따라 곧게
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.rope.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.rope.scale.set(0.007, d.length(), 0.007);
    this.rope.quaternion.setFromUnitVectors(this.up, d.normalize());
    for (let i = 0; i < MEN; i++) {
      const p = hand(i);
      const u = (p[0] - a[0]) / (b[0] - a[0]);
      this.crew.set(i, { at: [p[0] + 0.06, TY, TZ + (i % 2 ? 0.07 : -0.07)], face: 1, lean: this.going ? (dry ? 0.5 : 0.32) : 0.12, hand: [p[0], a[1] + (b[1] - a[1]) * u, p[2]], step: this.going ? t * (dry ? 5 : 8) + i : 0 });
    }
    this.arrows.begin();
    if (this.going) this.arrows.pair([x + 0.24, TY + 0.13, TZ + 0.06], [x + 0.56, TY + 0.2, TZ + 0.06], false, dry ? 1.5 : 0.85);
    this.arrows.end();
  }
  private wetC = new THREE.Color(COL.sandWet);
  private up = new THREE.Vector3(0, 1, 0);
}

export function buildPyramid(f: Frame): Part {
  const lab = new PyramidLab(f);
  lab.mount({ dist: 3.5, h: 1.15, look: 0.4, legend: ['pull'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
