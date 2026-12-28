// fire-clay-game 흙 빚어 굽기 — 왼쪽 빚는 자리에서 흙띠를 쌓고 무늬를 새겨 말린 뒤, 오른쪽 굽는 곳(단면)에 넣어 굽는다.
// 뾰족한 바닥은 엎어 놓은 꼴로 아가리부터, 납작한 바닥은 바닥부터 쌓는다. 흙띠는 한 기하를 그리는 범위(drawRange)로 한 줄씩 늘린다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, ease, el } from '../common';
import { CLAY, UI, X_CLAY as X, X_KILN, fill } from '../data';
import { DEV, Lab, Moves, addRow, bar, blinkOnly, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, FLAT, POINTED, comb, cylY, join, paint, pot, radiusAt } from '../shape';
import { Kilns, POT_H } from './kilns';

const H = 0.3;
const N = 6;
const TX = -0.98;
const TZ = 0.1;
const TY = 0.05;
const KX = 0.42;
const KZ = -0.08;
const LINES = [POINTED, FLAT];
const WET = new THREE.Color(0x9a6f50);
const DRY = new THREE.Color(0xd3aa80);
const SOFT = new THREE.Color(0xc98a5a);
const HARD = new THREE.Color(0xb35c3a);
const REDU = new THREE.Color(0x6f777c);

class ClayLab extends Lab {
  private mv = new Moves();
  private kiln: Kilns;
  private pot = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  private coils: { m: THREE.Mesh; per: number }[] = [];
  private bodies: THREE.Mesh[];
  private combs: THREE.Mesh[];
  private stand: THREE.Mesh;
  private base = 0;
  /** 0 바닥부터 · 1 아가리부터 · −1 아직 */
  private from = -1;
  private n = 0;
  private step = 0;
  private place = 0;
  /** 구운 곳(−1 = 아직) */
  private fired = -1;
  private temp = 0;
  private hard = 0;
  private col = new THREE.Color();
  private want = new THREE.Color();
  private goal: HTMLElement | null = null;
  private baseP: Picks | null = null;
  private fromP: Picks | null = null;
  private placeP: Picks | null = null;
  private b: Record<'coil' | 'comb' | 'dry' | 'fire' | 'block', HTMLButtonElement> | null = null;
  private tempB: Bar | null = null;
  private hardB: Bar | null = null;

  constructor(f: Frame) {
    super(f, CLAY, X);
    this.kiln = new Kilns(f.g, f.c.M.vc, false);
    this.kiln.group.position.set(KX, 0, KZ);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    f.g.add(this.pot);
    const mk = (g: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(g, this.mat);
      m.castShadow = true;
      this.pot.add(m);
      return m;
    };
    LINES.forEach((line, b) => {
      const list: THREE.BufferGeometry[] = [];
      for (let i = 0; i < N; i++) {
        // 쌓는 차례: 뾰족 = 아가리(위)에서 바닥으로, 납작 = 바닥에서 위로
        const q = b === 0 ? N - 1 - i : i;
        const y = (q + 0.5) / N;
        list.push(paint(new THREE.TorusGeometry(Math.max(0.016, radiusAt(line, y) * H - 0.012), H / N / 1.9, 10, 30).rotateX(Math.PI / 2).translate(0, y * H, 0), i % 2 ? 0xffffff : 0xe2dad2));
      }
      const per = list[0]!.attributes.position!.count;
      this.coils.push({ m: mk(join(list)), per });
    });
    this.bodies = LINES.map((line) => mk(pot(line, H, 0xffffff, { inner: 0x9a9088, seg: 30 })));
    this.combs = LINES.map((line) => mk(join(comb(line, H, 0x6a5a4e))));
    // 뾰족한 그릇을 바로 세울 때 받치는 모래 고리
    this.stand = f.solid(paint(new THREE.TorusGeometry(0.085, 0.032, 10, 28).rotateX(Math.PI / 2), COL.sand), TX, TY + 0.02, TZ);
    f.still(join([paint(cylY(0.24, 0.03, 0, TY - 0.016, 0, 36), COL.wood), paint(cylY(0.05, TY - 0.03, 0, (TY - 0.03) / 2, 0, 16), COL.woodDark)]), TX, 0, TZ);
    f.label(X.labels.table, TX, 0.03, 0.46);
    f.label(X.labels.kiln, KX, 0.045, 0.24);
    DEV.report[CLAY.id] = () => ({ base: this.base, from: this.from, n: this.n, step: this.step, place: this.place, fired: this.fired, busy: this.mv.busy, 막음: this.kiln.blocked, res: this.res?.kind() });
  }
  /** 이 바닥 모양에 맞는 시작(뾰족 = 아가리부터) */
  private get right(): number {
    return this.base === 0 ? 1 : 0;
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.append(this.goal, el('p', 'mfr-sec', X.base));
    this.baseP = picks(p.body, 'base', X.bases, 0, (i) =>
      this.act(() => {
        if (this.mv.busy) return this.busy();
        // 바닥 모양을 바꾸면 새 흙으로 다시 빚는다
        const e = this.place;
        this.reset();
        this.place = e;
        this.base = i;
        this.res?.set('', '');
        this.pose();
        this.draw();
      })
    );
    p.body.appendChild(el('p', 'mfr-sec', X.from));
    this.fromP = picks(p.body, 'from', X.froms, -1, (i) => this.act(() => this.start(i)));
    const mk = (k: string, t: string, f: () => void): HTMLButtonElement => btn(t, k, () => this.act(f));
    this.b = {
      coil: mk('coil', X.coil, () => this.addCoil()),
      comb: mk('comb', X.comb, () => this.carve()),
      dry: mk('dry', X.dry, () => this.dry()),
      fire: mk('fire', X.fire, () => this.fire()),
      block: mk('block', X.block, () => this.block())
    };
    addRow(p.body, this.b.coil, this.b.comb, this.b.dry);
    p.body.appendChild(el('p', 'mfr-sec', X.place));
    this.placeP = picks(p.body, 'place', X_KILN.places, 0, (i) =>
      this.act(() => {
        if (this.mv.busy) return this.busy();
        this.place = i;
        this.kiln.blocked = false;
        this.res?.set('', '');
        // 가마 안에 있던 그릇은 꺼내 두고 다른 곳에서 다시 굽는다
        if (this.step === 5) {
          this.step = 4;
          this.back(() => undefined);
        }
        this.draw();
      })
    );
    addRow(p.body, this.b.fire, this.b.block);
    this.tempB = bar(p.body, X.temp);
    this.hardB = bar(p.body, X.hard);
  }
  private busy(): void {
    this.res?.set('info', this.step >= 4 ? X.firing : UI.wait);
  }
  private start(i: number): void {
    if (this.mv.busy) return this.busy();
    if (this.step > 1 || this.n > 0) {
      this.res?.set('info', X.coiled);
      return;
    }
    if (i !== this.right) {
      this.res?.set('bad', X.wrongFrom);
      return;
    }
    this.from = i;
    this.step = 1;
    this.res?.set('', '');
    this.draw();
  }
  private addCoil(): void {
    if (this.mv.busy) return this.busy();
    if (this.step === 0) {
      this.res?.set('info', X.noFrom);
      return;
    }
    if (this.step > 1) {
      this.res?.set('info', X.coiled);
      return;
    }
    this.n++;
    this.res?.set('', '');
    if (this.n >= N) {
      this.step = 2;
      this.mv.add(0.7, () => undefined, () => {
        this.res?.set('info', X.coiled);
        this.pose();
        this.draw();
      });
    }
    this.pose();
    this.draw();
  }
  private carve(): void {
    if (this.mv.busy) return this.busy();
    if (this.step < 2) return this.res?.set('info', X.noCoil);
    if (this.step > 2) return this.res?.set('info', X.combed);
    this.step = 3;
    this.res?.set('info', X.combed);
    this.pose();
    this.draw();
  }
  private dry(): void {
    if (this.mv.busy) return this.busy();
    if (this.step < 2) return this.res?.set('info', X.noCoil);
    if (this.step === 2) return this.res?.set('info', X.noComb);
    if (this.step > 3) return this.res?.set('info', X.dried);
    this.want.copy(DRY);
    const flip = this.base === 0;
    this.mv.add(1.6, (k) => {
      if (!flip) return;
      // 엎어 놓았던 그릇을 들어 바로 세운다
      this.pot.rotation.x = Math.PI * (1 - k);
      this.pot.position.y = TY + (1 - k) * H + Math.sin(k * Math.PI) * 0.16 + k * 0.012;
    }, () => {
      this.step = 4;
      this.res?.set('info', flip ? `${X.flipped} ${X.dried}` : X.dried);
      this.pose();
      this.draw();
    });
    this.draw();
  }
  private fire(): void {
    if (this.mv.busy) return this.busy();
    if (this.step < 2) return this.res?.set('info', X.noCoil);
    if (this.step < 4) return this.res?.set('bad', this.step === 2 ? X.noComb : X.wet);
    this.res?.set('info', X.firing);
    this.step = 4;
    this.kiln.blocked = false;
    this.fired = -1;
    const slots = this.kiln.slots(this.place);
    const [sx, sy] = slots[Math.floor(slots.length / 2)]!;
    const a = this.pot.position.clone();
    const s0 = this.pot.scale.x;
    const s1 = POT_H / H;
    const to = new THREE.Vector3(KX + sx, sy + (this.base === 0 ? -0.007 : 0), KZ + 0.03);
    this.kiln.heat = 0;
    this.temp = 0;
    this.hard = 0;
    const hot = this.place > 0;
    const c0 = this.col.clone();
    this.mv.add(0.9, (k) => {
      this.pot.position.lerpVectors(a, to, k);
      // 앞쪽으로 돌아 단면 앞에서 들어간다
      this.pot.position.z += Math.sin(k * Math.PI) * 0.42;
      this.pot.position.y += Math.sin(k * Math.PI) * 0.12;
      this.pot.scale.setScalar(s0 + (s1 - s0) * k);
    });
    this.mv.add(2.6, (k) => {
      this.kiln.heat = clamp01(k * 3);
      this.temp = (hot ? 0.82 : 0.5) * k;
      this.want.copy(c0).lerp(hot ? HARD : SOFT, k);
    }, () => {
      this.fired = this.place;
      this.hard = hot ? 0.8 : 0.35;
      if (hot) {
        this.step = 5;
        this.res?.set('info', X.hot);
        this.draw();
      } else this.back(() => this.res?.set('info', X.pit));
    });
    this.draw();
  }
  /** 구운 그릇을 꺼내 빚는 자리로 */
  private back(then: () => void): void {
    const a = this.pot.position.clone();
    const s0 = this.pot.scale.x;
    this.mv.add(1, (k) => {
      this.kiln.heat = 1 - k;
      this.pot.position.lerpVectors(a, this.home(), k);
      this.pot.position.z += Math.sin(k * Math.PI) * 0.42;
      this.pot.position.y += Math.sin(k * Math.PI) * 0.12;
      this.pot.scale.setScalar(s0 + (1 - s0) * k);
    }, () => {
      then();
      this.draw();
    });
  }
  private home(): THREE.Vector3 {
    return new THREE.Vector3(TX, TY + (this.base === 0 ? 0.012 : 0), TZ);
  }
  private block(): void {
    if (this.mv.busy) return this.busy();
    if (this.step < 5) {
      this.res?.set('info', this.place === 0 ? X.noBlock : X.notYet);
      return;
    }
    this.res?.set('', '');
    this.kiln.blocked = true;
    this.want.copy(REDU);
    this.mv.add(2.2, () => undefined, () =>
      this.back(() => {
        this.kiln.blocked = false;
        this.finish(X.done);
      })
    );
    this.draw();
  }
  protected reset(): void {
    this.mv.clear();
    this.base = 0;
    this.from = -1;
    this.n = 0;
    this.step = 0;
    this.place = 0;
    this.fired = -1;
    this.temp = this.hard = 0;
    this.kiln.blocked = false;
    this.kiln.heat = 0;
    this.want.copy(WET);
    this.col.copy(WET);
    this.pose();
    this.draw();
  }
  /** 지금 단계의 겉모습(그릇 자리·보이는 부분) */
  private pose(): void {
    const whole = this.step >= 2 && !(this.step === 2 && this.mv.busy);
    LINES.forEach((_, i) => {
      const on = i === this.base;
      const c = this.coils[i]!;
      c.m.visible = on && !whole && this.n > 0;
      c.m.geometry.setDrawRange(0, c.per * this.n);
      this.bodies[i]!.visible = on && whole;
      this.combs[i]!.visible = on && this.step >= 3;
    });
    this.pot.scale.setScalar(1);
    const over = this.base === 0 && this.step < 4;
    this.pot.rotation.x = over ? Math.PI : 0;
    if (over) this.pot.position.set(TX, TY + H, TZ);
    else this.pot.position.copy(this.home());
    this.stand.visible = this.base === 0 && this.step >= 4;
  }
  protected closed(): void {
    this.goal = null;
    this.baseP = this.fromP = this.placeP = null;
    this.b = null;
    this.tempB = this.hardB = null;
  }
  private draw(): void {
    this.kiln.set(this.place);
    if (!this.open || !this.b) return;
    setText(this.goal, fill(X.goal[this.step]!, { 수: this.n, 모두: N }));
    show(this.goal, !this.done);
    this.baseP!.set(this.base);
    this.fromP!.set(this.from);
    this.placeP!.set(this.place);
    const b = this.b;
    let on: HTMLElement | null = null;
    if (this.easy && !this.mv.busy && !this.done) {
      if (this.step === 0) on = this.fromP!.buttons[this.right]!;
      else if (this.step === 1) on = b.coil;
      else if (this.step === 2) on = b.comb;
      else if (this.step === 3) on = b.dry;
      else if (this.step === 4) on = this.fired === 0 && this.place === 0 ? this.placeP!.buttons[1]! : b.fire;
      else on = b.block;
    }
    blinkOnly([...this.fromP!.buttons, ...this.placeP!.buttons, ...Object.values(b)], on);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [[0.6, () => this.start(1)]];
    for (let i = 0; i < N; i++) out.push([1.4 + i * 0.5, () => this.addCoil()]);
    const put = (i: number) => (): void => {
      this.place = i;
      this.draw();
    };
    out.push([5.4, () => this.carve()], [6.6, () => this.dry()], [9, () => this.fire()], [16, put(1)], [17, () => this.fire()], [23.5, () => this.block()]);
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
    this.kiln.update(dt);
    for (const k of ['r', 'g', 'b'] as const) this.col[k] = ease(this.col[k], this.want[k], dt, 3);
    this.mat.color.copy(this.col);
    if (this.open) {
      // 다 구운 뒤에는 고른 곳이 아니라 구운 곳의 온도를 말한다
      const hot = (this.fired < 0 ? this.place : this.fired) > 0;
      this.tempB?.set(this.temp, this.temp > 0.05 ? X.temps[hot ? 1 : 0]! : '—');
      this.hardB?.set(this.hard, this.hard > 0 ? X.hards[this.fired] ?? '' : '—', 'rgba(110,150,190,.8)');
    }
  }
}

export function buildClay(f: Frame): Part {
  const l = new ClayLab(f);
  l.mount({ dist: 2.6, h: 1.0, look: 0.28, lookX: 0, notes: ['exp', 'simple'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
