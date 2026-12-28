// fire-stone 돌을 깨고 갈아요 — 몸돌에서 조각(격지)을 네 방법으로 떼어 내고, 돌날을 숫돌에 간다.
// 몸돌은 돌덩이 하나를 면 넷으로 미리 잘라 둔 것(shape.split): 떼이기 전에는 조각이 제자리에 붙어 있어 온전한 돌로 보이고, 떨어지면 밝은 새 면이 드러난다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el, lerp, photoStand } from '../common';
import { STONE, X_STONE as X, fill } from '../data';
import { DEV, Lab, Moves, addRow, bar, blinkOnly, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, Slab, box, join, lumps, paint, rock, split, type Cut, type V3 } from '../shape';

const UP = new THREE.Vector3(0, 1, 0);
/** 몸돌 가운데 */
const C0 = new THREE.Vector3(-0.1, 0.125, 0.08);
const NORMALS: V3[] = [[-0.85, 0.42, 0.42], [-0.22, 0.4, 0.9], [0.5, 0.42, 0.78], [0.9, 0.42, 0.1]];
/** 떨어진 조각이 놓이는 자리 */
const DROP: [number, number][] = [[-0.55, 0.5], [-0.24, 0.58], [0.08, 0.58], [0.38, 0.5]];
/** 도구가 쉬는 자리(끝이 닿는 점, 자루 쪽 방향) */
const REST = {
  stone: { at: new THREE.Vector3(-0.62, 0.05, -0.32), dir: new THREE.Vector3(0, 1, 0) },
  antler: { at: new THREE.Vector3(-0.9, 0.018, 0.0), dir: new THREE.Vector3(0.1, 0.02, 1).normalize() }
};
/** 모룻돌 윗면 */
const ANVIL = new THREE.Vector3(0.42, 0.13, -0.3);
const WHET = new THREE.Vector3(1.0, 0.07, 0.22);

class StoneLab extends Lab {
  private mv = new Moves();
  private core = new THREE.Group();
  private body: THREE.Mesh;
  private caps: { m: THREE.Mesh; n: THREE.Vector3; at: THREE.Vector3; r: number }[] = [];
  private halves: THREE.Mesh[] = [];
  private stone: THREE.Mesh;
  private antler: THREE.Mesh;
  private axe = new Slab(30, COL.stone);
  private axeM: THREE.Mesh;
  private cut = 0;
  private used = new Set<number>();
  private method = 0;
  private where = 0;
  private force = 1;
  private broken = false;
  private ground = 0;
  private goal: HTMLElement | null = null;
  private methodP: Picks | null = null;
  private whereP: Picks | null = null;
  private forceP: Picks | null = null;
  private hitB: HTMLButtonElement | null = null;
  private freshB: HTMLButtonElement | null = null;
  private grindB: HTMLButtonElement | null = null;
  private sharp: Bar | null = null;
  private smooth: Bar | null = null;

  constructor(f: Frame) {
    super(f, STONE, X);
    const src = rock(0.2, 0.125, 0.165, 5, 0.07, 2);
    const p = src.attributes.position!;
    const cuts: Cut[] = NORMALS.map((n) => {
      const v = new THREE.Vector3(...n).normalize();
      let far = 0;
      for (let i = 0; i < p.count; i++) far = Math.max(far, p.getX(i) * v.x + p.getY(i) * v.y + p.getZ(i) * v.z);
      return { n, d: far - 0.03 };
    });
    const s = split(src, cuts, COL.stone, COL.stoneFresh);
    const mk = (g: THREE.BufferGeometry, parent: THREE.Object3D): THREE.Mesh => {
      const m = new THREE.Mesh(g, f.c.M.vc);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    this.body = mk(s.body, this.core);
    this.caps = s.caps.map((c, i) => {
      c.geo.computeBoundingSphere();
      return { m: mk(c.geo, f.g), n: new THREE.Vector3(...NORMALS[i]!).normalize(), at: new THREE.Vector3(...c.at), r: c.geo.boundingSphere!.radius };
    });
    // 한가운데를 쳤을 때: 두 쪽으로 갈라진 몸돌
    const h = split(src, [{ n: [1, 0.12, 0.1], d: 0.01 }], COL.stone, COL.stoneFresh);
    const other = h.caps[0]!;
    this.halves = [mk(h.body, f.g), mk(other.geo.translate(...other.at), f.g)];
    src.dispose();
    f.g.add(this.core);
    // 도구: 원점 = 끝(닿는 점), +y = 손 쪽
    this.stone = f.solid(paint(rock(0.052, 0.06, 0.05, 21, 0.08, 1).translate(0, 0.055, 0), COL.quartz));
    const horn = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.004, 0.08, 0), new THREE.Vector3(0.02, 0.17, 0), new THREE.Vector3(0.055, 0.25, 0)]);
    const hg = new THREE.TubeGeometry(horn, 18, 0.016, 10);
    const hp = hg.attributes.position!;
    for (let i = 0; i < hp.count; i++) {
      const y = hp.getY(i);
      const k = 0.25 + 0.75 * Math.min(1, Math.max(0, y) / 0.09);
      const mid = horn.getPointAt(Math.min(1, Math.max(0, y / 0.25)));
      hp.setX(i, mid.x + (hp.getX(i) - mid.x) * k);
      hp.setZ(i, hp.getZ(i) * k);
    }
    hg.computeVertexNormals();
    this.antler = f.solid(paint(hg, COL.antler));
    // 가죽 깔개, 모룻돌, 숫돌, 돌 부스러기
    f.still(join([
      paint(box(1.35, 0.008, 0.98, -0.1, 0.004, 0.18), COL.leather),
      paint(rock(0.16, 0.085, 0.13, 33, 0.06, 1).scale(1, 1, 1).translate(ANVIL.x, 0.06, ANVIL.z), COL.stoneDark),
      paint(box(0.44, 0.07, 0.2, WHET.x, 0.035, WHET.z), 0xa59a88),
      paint(box(0.4, 0.004, 0.14, WHET.x, 0.071, WHET.z), 0xc4b9a6),
      ...lumps(16, 1.1, 0.7, 0.008, COL.stoneFresh, 60).map((g) => g.translate(-0.1, 0.008, 0.2))
    ]));
    // 견주어 보는 간석기 둘: 날만 간 것 · 겉 전체를 간 것
    [0, 1].forEach((k) => {
      const a = new Slab(26, COL.stone);
      axeShape(a, k ? 1 : 0, 1);
      if (!k) a.tint((s2) => (s2 > 0.72 ? 0xb9c0c4 : COL.stone));
      else a.tint(() => 0xaab2b6);
      f.still(a.geo.rotateX(-0.9), 0.78 + k * 0.42, 0.115, -0.46);
      f.still(paint(box(0.3, 0.06, 0.1, 0, 0.03, 0), COL.woodDark), 0.78 + k * 0.42, 0, -0.46);
      f.label(k ? X.labels.all : X.labels.edge, 0.78 + k * 0.44, 0.035, -0.38);
    });
    this.axeM = f.solid(this.axe.geo);
    const L = X.labels;
    f.label(L.core, -0.1, 0.03, 0.36);
    f.label(L.stone, -0.62, 0.03, -0.18);
    f.label(L.antler, -0.88, 0.03, 0.34);
    f.label(L.anvil, 0.42, 0.03, -0.12);
    f.label(L.whet, WHET.x, 0.03, 0.4);
    f.label(L.flake, -0.1, 0.03, 0.72);
    photoStand(f.c, f.slot, f.top, { lx: -1.16, lz: -0.48, y: 0.5, width: 0.42 });
    DEV.report[STONE.id] = () => ({ cut: this.cut, method: this.method, where: this.where, force: this.force, broken: this.broken, ground: this.ground, busy: this.mv.busy, res: this.res?.kind() });
  }
  private get need(): number {
    return this.easy ? 4 : 3;
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.append(this.goal, el('p', 'mfr-sec', X.method));
    const set = (f: () => void) => (): void => this.act(() => {
      if (this.mv.busy) return;
      f();
      this.res?.set('', '');
      this.draw();
    });
    this.methodP = picks(p.body, 'm', X.methods, 0, (i) => set(() => (this.method = i))());
    this.methodP.buttons.forEach((b) => (b.style.flex = '1 1 45%'));
    p.body.appendChild(el('p', 'mfr-sec', X.where));
    this.whereP = picks(p.body, 'w', X.wheres, 0, (i) => set(() => (this.where = i))());
    p.body.appendChild(el('p', 'mfr-sec', X.force));
    this.forceP = picks(p.body, 'f', X.forces, 1, (i) => set(() => (this.force = i))());
    this.hitB = btn(X.hit, 'hit', () => this.act(() => this.hit()), 'mk-btn mk-btn-primary');
    this.freshB = btn(X.fresh, 'fresh', () => this.act(() => this.fresh()), 'mk-btn mk-btn-primary');
    this.grindB = btn(X.grind, 'grind', () => this.act(() => this.grind()));
    addRow(p.body, this.hitB, this.freshB, this.grindB);
    this.sharp = bar(p.body, X.sharp);
    this.smooth = bar(p.body, X.smooth);
  }
  protected reset(): void {
    this.mv.clear();
    this.cut = 0;
    this.used.clear();
    this.method = 0;
    this.where = this.easy ? 0 : 1;
    this.force = this.easy ? 1 : 0;
    this.ground = 0;
    this.fresh(true);
  }
  protected closed(): void {
    this.goal = this.hitB = this.freshB = this.grindB = null;
    this.methodP = this.whereP = this.forceP = null;
    this.sharp = this.smooth = null;
  }
  /** 새 몸돌: 이미 떼어 낸 수는 그대로 세고 돌만 바꾼다 */
  private fresh(all = false): void {
    if (!all && (!this.broken || this.mv.busy)) return;
    this.broken = false;
    this.res?.set('', '');
    this.rest();
    this.draw();
  }
  /** 모든 것을 지금 상태의 제자리에 */
  private rest(): void {
    this.core.position.copy(C0);
    this.core.rotation.set(0, 0, 0);
    this.body.visible = !this.broken;
    this.halves.forEach((h, i) => {
      h.visible = this.broken;
      h.position.copy(C0).add(new THREE.Vector3(i ? 0.09 : -0.07, -0.02, 0));
      h.rotation.set(0, 0, i ? -0.35 : 0.3);
    });
    this.caps.forEach((c, i) => {
      if (i < this.cut) this.lay(i);
      else {
        c.m.visible = !this.broken;
        c.m.position.copy(C0).add(c.at);
        c.m.quaternion.identity();
      }
    });
    this.hold(this.stone, REST.stone.at, REST.stone.dir);
    this.hold(this.antler, REST.antler.at, REST.antler.dir);
    this.axePose(0);
  }
  /** 떨어진 조각: 떼인 면을 바닥으로 눕힌다 */
  private lay(i: number): void {
    const c = this.caps[i]!;
    const [x, z] = DROP[i]!;
    c.m.visible = true;
    c.m.position.set(x, 0.011, z);
    c.m.quaternion.setFromUnitVectors(c.n, UP);
  }
  /** 도구 끝을 at 에, 자루를 dir 쪽으로 */
  private hold(m: THREE.Mesh, at: THREE.Vector3, dir: THREE.Vector3): void {
    m.position.copy(at);
    m.quaternion.setFromUnitVectors(UP, dir);
  }
  private axePose(x: number): void {
    axeShape(this.axe, 0, this.ground);
    const k = this.ground;
    this.axe.tint((s) => (s > 0.7 ? mix(COL.stone, 0xb9c0c4, k) : COL.stone));
    this.axeM.position.set(WHET.x - 0.03 + x, WHET.y + 0.036, WHET.z);
    this.axeM.rotation.set(0, 0, -0.07);
  }
  private hit(): void {
    if (this.mv.busy) return;
    if (this.broken) {
      this.res?.set('info', X.broken);
      return;
    }
    if (this.cut >= this.need) {
      this.res?.set('info', X.goalGrind);
      return;
    }
    if (this.easy && this.used.has(this.method)) {
      this.res?.set('info', X.used);
      return;
    }
    this.res?.set('', '');
    const cap = this.caps[this.cut]!;
    const center = this.where === 1;
    const n = center ? UP.clone() : cap.n.clone();
    // 치는 점: 가장자리(곧 떨어질 조각의 바깥) 또는 한가운데 꼭대기
    const P = center ? C0.clone().add(new THREE.Vector3(0, 0.122, 0)) : C0.clone().add(cap.at).addScaledVector(n, 0.026);
    const m = this.method;
    const soft = this.force === 0;
    const fly = (from: THREE.Vector3, q0: THREE.Quaternion): void => {
      const i = this.cut;
      const [x, z] = DROP[i]!;
      const to = new THREE.Vector3(x, 0.011, z);
      const q1 = new THREE.Quaternion().setFromUnitVectors(cap.n, UP);
      this.cut++;
      this.used.add(m);
      this.mv.add(0.7, (k) => {
        cap.m.position.lerpVectors(from, to, k);
        cap.m.position.y += Math.sin(k * Math.PI) * 0.1;
        cap.m.quaternion.slerpQuaternions(q0, q1, k);
      }, () => {
        this.rest();
        this.res?.set('ok', `${X.ok[m]!}${this.cut >= this.need ? ` ${X.goalGrind}` : ''}`);
        this.draw();
      });
    };
    const land = (from: THREE.Vector3): void => {
      if (center && !soft) {
        this.broken = true;
        this.body.visible = false;
        for (const c of this.caps.slice(this.cut)) c.m.visible = false;
        this.halves.forEach((h) => (h.visible = true));
        this.mv.add(0.4, (k) => this.halves.forEach((h, i) => {
          h.position.copy(C0).add(new THREE.Vector3(i ? 0.09 * k : -0.07 * k, -0.02 * k, 0));
          h.rotation.set(0, 0, (i ? -0.35 : 0.3) * k);
        }), () => {
          this.rest();
          this.res?.set('bad', X.center);
          this.draw();
        });
      } else if (soft || center)
        this.mv.add(0.3, () => undefined, () => {
          this.rest();
          this.res?.set('bad', X.weak);
          this.draw();
        });
      else fly(from, cap.m.quaternion.clone());
    };
    const swing = (tool: THREE.Mesh, rest: { at: THREE.Vector3; dir: THREE.Vector3 }, tip: THREE.Vector3, dir: THREE.Vector3, then: () => void): void => {
      const back = tip.clone().addScaledVector(dir, soft ? 0.07 : 0.2);
      this.mv.add(0.55, (k) => this.hold(tool, new THREE.Vector3().lerpVectors(rest.at, back, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.08, 0)), new THREE.Vector3().lerpVectors(rest.dir, dir, k).normalize()));
      this.mv.add(soft ? 0.5 : 0.16, (k) => this.hold(tool, new THREE.Vector3().lerpVectors(back, tip, k * k), dir), then);
    };
    const tilt = n.clone().lerp(UP, 0.35).normalize();
    if (m === 0) swing(this.stone, REST.stone, P, tilt, () => land(cap.m.position.clone()));
    else if (m === 1) {
      // 뿔 끝을 가장자리에 대고, 뿔의 뒤끝을 돌망치로 친다
      const end = P.clone().addScaledVector(tilt, 0.255);
      this.mv.add(0.55, (k) => this.hold(this.antler, new THREE.Vector3().lerpVectors(REST.antler.at, P, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.1, 0)), new THREE.Vector3().lerpVectors(REST.antler.dir, tilt, k).normalize()));
      swing(this.stone, REST.stone, end, tilt, () => land(cap.m.position.clone()));
    } else if (m === 2) {
      // 몸돌을 들어 모룻돌에 내리친다: 떨어질 조각이 아래로 가게 돌린다
      const q = new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, -1, 0));
      const edge = P.clone().sub(C0).applyQuaternion(q);
      const down = ANVIL.clone().sub(edge);
      const high = down.clone().add(new THREE.Vector3(0, soft ? 0.08 : 0.24, 0));
      const left = this.caps.slice(this.cut);
      const pose = (pos: THREE.Vector3, rot: THREE.Quaternion): void => {
        this.core.position.copy(pos);
        this.core.quaternion.copy(rot);
        for (const c of left) {
          c.m.position.copy(c.at).applyQuaternion(rot).add(pos);
          c.m.quaternion.copy(rot);
        }
      };
      const id = new THREE.Quaternion();
      this.mv.add(0.8, (k) => pose(new THREE.Vector3().lerpVectors(C0, high, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.08, 0)), id.clone().slerp(q, k)));
      this.mv.add(soft ? 0.5 : 0.18, (k) => pose(new THREE.Vector3().lerpVectors(high, down, k * k), q), () => land(cap.m.position.clone()));
    } else {
      // 뿔 끝으로 지그시 누른다
      this.mv.add(0.6, (k) => this.hold(this.antler, new THREE.Vector3().lerpVectors(REST.antler.at, P, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.1, 0)), new THREE.Vector3().lerpVectors(REST.antler.dir, tilt, k).normalize()));
      this.mv.add(0.7, (k) => this.hold(this.antler, P.clone().addScaledVector(n, -0.012 * k * (soft ? 0.2 : 1)), tilt), () => land(cap.m.position.clone()));
    }
    this.draw();
  }
  private grind(): void {
    if (this.mv.busy) return;
    if (this.cut < this.need) {
      this.res?.set('info', X.early);
      return;
    }
    const g0 = this.ground;
    const g1 = Math.min(1, g0 + 1 / 3);
    this.res?.set('', '');
    this.mv.add(1.5, (k) => {
      this.ground = lerp(g0, g1, k);
      this.axePose(Math.sin(k * Math.PI * 6) * 0.06);
    }, () => {
      this.ground = g1 > 0.99 ? 1 : g1;
      this.axePose(0);
      if (this.ground === 1) this.finish(X.done);
      else this.res?.set('info', X.grinding[g1 > 0.5 ? 1 : 0]!);
      this.draw();
    });
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    const all = this.cut >= this.need;
    setText(this.goal, all ? X.goalGrind : fill(X.goal[this.easy ? 0 : 1]!, { 수: this.cut, 모두: this.need }));
    show(this.goal, !this.done);
    this.methodP!.set(this.method);
    this.whereP!.set(this.where);
    this.forceP!.set(this.force);
    this.methodP!.buttons.forEach((b, i) => b.classList.toggle('good', this.easy && this.used.has(i)));
    show(this.freshB, this.broken);
    show(this.hitB, !this.broken);
    const next = [0, 1, 2, 3].find((i) => !this.used.has(i));
    const E = this.easy && !this.mv.busy;
    const list = [this.hitB, this.freshB, this.grindB, ...this.methodP!.buttons, ...this.whereP!.buttons, ...this.forceP!.buttons];
    let on: HTMLElement | null = null;
    if (E) {
      if (this.broken) on = this.freshB;
      else if (all) on = this.ground < 1 ? this.grindB : null;
      else if (this.used.has(this.method)) on = this.methodP!.buttons[next ?? 0]!;
      else if (this.where === 1) on = this.whereP!.buttons[0]!;
      else if (this.force === 0) on = this.forceP!.buttons[1]!;
      else on = this.hitB;
    }
    blinkOnly(list, on);
    this.sharp?.set(this.cut / this.need, `${this.cut} / ${this.need}`);
    this.smooth?.set(this.ground, `${Math.round(this.ground * 100)}`, 'rgba(110,150,190,.8)');
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 0.6;
    for (let i = 0; i < this.need; i++) {
      out.push([t, () => {
        this.method = i;
        this.where = 0;
        this.force = 1;
        this.draw();
      }], [t + 0.7, () => this.hit()]);
      t += 6;
    }
    for (let i = 0; i < 3; i++) out.push([t + i * 2.2, () => this.grind()]);
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
  }
}

function mix(a: number, b: number, k: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
}

/** 돌날: 날(+x 쪽)이 넓고 얇다. whole = 겉 전체를 갈았나, k = 간 정도(0 = 뗀 채로 울퉁불퉁) */
function axeShape(a: Slab, whole: number, k: number): void {
  const bump = (s: number, q: number): number => Math.sin(s * 23 + q) * 0.65 + Math.sin(s * 41 + q * 2) * 0.35;
  const rough = (s: number): number => (whole ? 0 : s > 0.7 ? 1 - k : 1);
  a.shape(
    0.27,
    (s) => 0.036 + 0.03 * s + bump(s, 1) * 0.006 * rough(s),
    (s) => Math.max(0.0015, (s < 0.12 ? 0.018 + s * 0.05 : s < 0.62 ? 0.024 : 0.024 * (1 - (s - 0.62) / 0.38)) + bump(s, 4) * 0.0035 * rough(s) * (s > 0.97 ? 0.4 : 1))
  );
}

export function buildStone(f: Frame): Part {
  const l = new StoneLab(f);
  l.mount({ dist: 2.35, h: 1.3, look: 0.1, lookX: 0, notes: ['exp', 'simple'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
