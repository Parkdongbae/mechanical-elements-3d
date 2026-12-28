// space-sputnik 처음 궤도에 오른 위성 — 왼쪽: 겉을 열어 속(송신기·전지)을 보는 공 모형, 오른쪽: 작은 지구를 도는 위성과 신호 물결.
// 날짜 막대 0 ~ 92일(0 = 1957년 10월 4일, 22 = 10월 26일 전지가 다 됨, 92 = 1958년 1월 4일 사라짐). 신호가 멎어도 위성은 같은 빠르기로 계속 돈다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { sfx } from '../../../../../musk/kit/audio';
import { type Part, btn, clamp01, ease, photoStand } from '../common';
import { SPUTNIK, UI, X_SPUT as X } from '../data';
import { Asker, DEV, Lab, Lamp, Todo, addRow, setText, show, type Frame } from '../kit';
import { COL, box, cylY, join, paint, rodG, TAU } from '../mech';
import { northGlobe } from '../props';

const DEAD = 22;
const END = 92;
/** 모형: 자리와 반지름 */
const MX = -0.52;
const MY = 0.66;
const MR = 0.27;
/** 지구 */
const EX = 0.62;
const EY = 0.62;
const ER = 0.3;
const EO = 0.41;
/** 한 바퀴를 보여 주는 시간(초) */
const LAP = 6;
const RINGS = 3;

const dateOf = (d: number): string => {
  const t = new Date(Date.UTC(1957, 9, 4 + d));
  return `${t.getUTCFullYear()}년 ${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일`;
};

class SputnikLab extends Lab {
  private lid = new THREE.Group();
  private lamp: Lamp;
  private cells: Lamp[];
  private sat: THREE.Mesh;
  private satM: THREE.MeshStandardMaterial;
  private rings: THREE.Mesh[] = [];
  private ringM: THREE.MeshBasicMaterial[] = [];
  private inner: THREE.Mesh[];
  private day = 0;
  private opened = false;
  private lift = 0;
  private a = 0;
  /** 신호 듣는 중(초). 음수 = 듣지 않음 */
  private hear = -1;
  private beeps = 0;
  private fade = 1;
  private got = [false, false, false];
  private asked = false;
  private ui: { date: { set(v: number): void }; open: HTMLButtonElement; mark: HTMLElement; todo: Todo; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, SPUTNIK, X);
    const { c } = f;
    const half = (up: boolean): THREE.BufferGeometry[] => {
      const g = new THREE.SphereGeometry(MR, 48, 20, 0, TAU, up ? 0 : Math.PI / 2, Math.PI / 2);
      const inn = new THREE.SphereGeometry(MR - 0.012, 48, 20, 0, TAU, up ? 0 : Math.PI / 2, Math.PI / 2);
      // 안쪽 면은 안에서 보이게 뒤집는다
      const ix = inn.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const q = ix.getX(i);
        ix.setX(i, ix.getX(i + 2));
        ix.setX(i + 2, q);
      }
      const n = inn.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      return [paint(g, 0xd5dbe2), paint(inn, 0x98a2ae), paint(new THREE.TorusGeometry(MR + 0.004, 0.011, 10, 56).rotateX(Math.PI / 2).translate(0, up ? 0.012 : -0.012, 0), COL.steel)];
    };
    // 아래 껍데기 + 받침 + 속(송신기와 전지)
    const g: THREE.BufferGeometry[] = [...half(false).map((q) => q.translate(MX, MY, 0)), paint(cylY(0.2, 0.03, MX, 0.015, 0, 36), COL.dark), paint(cylY(0.03, MY - MR - 0.01, MX, (MY - MR + 0.01) / 2, 0, 18), COL.steel), paint(cylY(0.09, 0.02, MX, MY - MR + 0.012, 0, 24), COL.steel)];
    g.push(paint(cylY(MR - 0.03, 0.012, MX, MY - 0.03, 0, 40), COL.navy));
    // 전지 묶음 셋(아래 큰 덩어리)과 송신기 상자(가운데)
    for (const i of [-1, 0, 1]) g.push(paint(box(0.1, 0.09, 0.2, MX + i * 0.115, MY + 0.02, -0.02), COL.gold), paint(box(0.104, 0.014, 0.204, MX + i * 0.115, MY + 0.05, -0.02), COL.dark));
    g.push(paint(box(0.2, 0.1, 0.13, MX, MY + 0.116, -0.03), COL.teal), paint(box(0.16, 0.05, 0.006, MX, MY + 0.12, 0.038), COL.cream));
    for (let i = 0; i < 4; i++) g.push(paint(cylY(0.008, 0.02, MX - 0.06 + i * 0.04, MY + 0.176, -0.03, 10), COL.steel));
    // 오른쪽: 지구 받침과 도는 길
    g.push(paint(cylY(0.17, 0.03, EX, 0.015, -0.1, 32), COL.dark), paint(cylY(0.022, EY - ER + 0.04, EX, (EY - ER + 0.04) / 2, -0.1, 16), COL.steel), paint(new THREE.TorusGeometry(EO, 0.0032, 8, 80).translate(EX, EY, -0.04), COL.violet));
    f.solid(join(g)).castShadow = true;
    // 위 껍데기(안테나 넷과 함께 들린다). 안테나는 공 앞쪽(위)에서 뒤로 비스듬히 젖혀진 막대
    const up = half(true);
    for (let i = 0; i < 4; i++) {
      const w = (i / 4) * TAU + Math.PI / 4;
      const p: [number, number, number] = [Math.cos(w) * MR * 0.72, MR * 0.7, Math.sin(w) * MR * 0.72];
      const long = i % 2 ? 0.62 : 0.54;
      up.push(paint(rodG(p, [p[0] + Math.cos(w) * long * 0.62, p[1] - long * 0.42, p[2] + Math.sin(w) * long * 0.62], 0.0065), COL.steel), paint(new THREE.SphereGeometry(0.022, 14, 10).translate(...p), COL.dark));
    }
    this.lid.add(new THREE.Mesh(join(up), c.M.vc));
    this.lid.position.set(MX, MY, 0);
    f.g.add(this.lid);
    this.lamp = new Lamp(f.g, 0.014, MX + 0.055, MY + 0.12, 0.046, 0x5ee08a, 0x4a525c);
    this.cells = [-1, 0, 1].map((i) => new Lamp(f.g, 0.01, MX + i * 0.115, MY + 0.02, 0.084, 0xffd23a, 0x4a525c));
    const e = northGlobe(c, ER, 52);
    e.root.position.set(EX, EY, -0.04);
    e.spin.rotation.y = 1.3;
    f.g.add(e.root);
    this.satM = c.P.get('space:sputSat', () => new THREE.MeshStandardMaterial({ color: 0xf2f5f8, emissive: 0xaeb8c4, emissiveIntensity: 0.5, metalness: 0.2, roughness: 0.4, transparent: true }));
    this.sat = new THREE.Mesh(join([new THREE.SphereGeometry(0.024, 18, 12), ...[0, 1, 2, 3].map((i) => rodG([0, 0, 0], [-0.075, Math.cos((i / 4) * TAU + 0.8) * 0.035, Math.sin((i / 4) * TAU + 0.8) * 0.035], 0.0022, 6))].map((q) => paint(q, 0xffffff))), this.satM);
    f.g.add(this.sat);
    for (let i = 0; i < RINGS; i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0x35c06a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
      const r = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 44), m);
      r.visible = false;
      f.g.add(r);
      this.rings.push(r);
      this.ringM.push(m);
    }
    this.inner = [f.tag(f.g, X.labels.radio, MX, MY + 0.245, 0.05), f.tag(f.g, X.labels.cell, MX + 0.02, MY - 0.045, 0.27)];
    this.outer = f.tag(f.g, X.labels.shell, MX, MY - MR - 0.09, 0.2);
    f.tag(this.lid, X.labels.ant, 0.44, 0.02, 0.24);
    f.label(X.labels.orbit, EX, EY - EO - 0.09, 0.04);
    DEV.report[SPUTNIK.id] = () => ({ day: this.day, 날짜: dateOf(this.day), 신호: this.hear >= 0, 울림: this.beeps, 위성보임: this.fade, 각: this.a, 열림: this.lift, got: this.got, result: this.res?.kind() });
  }
  private outer: THREE.Mesh;

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const date = p.slider({ label: X.date, min: 0, max: END, value: 0, ends: X.ends as [string, string], format: dateOf, onInput: (v) => this.act(() => this.turn(v), true) });
    date.input.dataset.k = 'day';
    const mark = document.createElement('p');
    mark.className = 'spc-tip';
    b.appendChild(mark);
    const open = btn(X.open[0]!, 'open', () => this.act(() => this.flip(), true));
    addRow(b, btn(X.listen, 'listen', () => this.act(() => this.listen(), true), 'mk-btn mk-btn-primary'), open);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { date, open, mark, todo, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.date.set(this.day);
    setText(u.open, X.open[this.opened ? 1 : 0]!);
    this.got.forEach((v, i) => u.todo.set(i, v));
    show(u.mark, this.easy);
    setText(u.mark, X.mark[this.day >= END ? 2 : this.day >= DEAD ? 1 : 0]!);
  }
  protected reset(): void {
    this.day = 0;
    this.opened = false;
    this.hear = -1;
    this.beeps = 0;
    this.got = [false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private say(kind: 'info' | 'bad' | '', text: string): void {
    if (!this.done) this.res?.set(kind, text);
  }
  private turn(v: number): void {
    const was = this.day;
    this.day = v;
    this.hear = -1;
    this.sync();
    if (v >= END) this.hit(2, X.gone);
    // 막대를 끄는 동안 여러 번 불리므로, 시범을 멈췄다는 글은 지우지 않는다
    else if ((was >= END || this.res?.kind() === 'info') && this.res?.el.textContent !== UI.demoCut) this.say('', '');
  }
  private flip(): void {
    this.opened = !this.opened;
    this.sync();
  }
  private listen(): void {
    if (this.day >= END) return this.say('info', X.goneListen);
    this.hear = 0;
    this.beeps = 0;
    if (this.day >= DEAD) this.hit(1, X.silent);
    else this.hit(0, X.beep);
  }
  private hit(i: number, text: string): void {
    this.got[i] = true;
    this.sync();
    if (!this.got.every(Boolean)) return this.say('info', text);
    if (this.done) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else {
      this.say('info', `${text} ${X.ok}`);
      if (!this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [[0.4, () => this.flip()], [1.6, () => this.listen()]];
    for (let i = 1; i <= 6; i++) out.push([5 + i * 0.25, () => this.turn(i * 5)]);
    out.push([7.2, () => this.listen()]);
    for (let i = 1; i <= 6; i++) out.push([11 + i * 0.25, () => this.turn(30 + Math.round((i * 62) / 6))]);
    if (!this.easy) out.push([16, () => this.answer(2)]);
    return out;
  }
  tick(dt: number, time: number): void {
    // 위성은 신호와 관계없이 늘 같은 빠르기로 돈다(시계 반대 방향)
    this.a += (dt * TAU) / LAP;
    const gone = this.day >= END;
    this.fade = ease(this.fade, gone ? 0 : 1, dt, 2.2);
    if (gone && this.fade < 0.02) this.fade = 0;
    // 마지막에는 조금 내려오며 흐려진다
    const r = EO - (1 - this.fade) * 0.07;
    const x = EX - Math.sin(this.a) * r;
    const y = EY + Math.cos(this.a) * r;
    this.sat.position.set(x, y, -0.04);
    this.sat.rotation.z = Math.atan2(-Math.sin(this.a), -Math.cos(this.a));
    this.satM.opacity = this.fade;
    this.sat.visible = this.fade > 0;
    this.lift = ease(this.lift, this.opened || !this.open ? 1 : 0, dt, 4);
    this.lid.position.y = MY + this.lift * 0.34;
    this.inner.forEach((m) => (m.visible = this.lift > 0.6));
    this.outer.visible = this.lift < 0.4;
    // 신호: 0.6초마다 한 번씩 물결이 퍼진다(전지가 있을 때만)
    const power = this.day < DEAD;
    let sig = -1;
    if (this.hear >= 0) {
      this.hear += dt;
      const n = Math.floor(this.hear / 0.6) + 1;
      if (power && n > this.beeps && this.beeps < 5) {
        this.beeps = n;
        sfx('blip');
      }
      if (this.hear > 3.6) this.hear = -1;
      sig = this.hear;
    } else if (!this.open) sig = time % 6;
    const beating = power && !gone && sig >= 0 && sig < 3;
    this.lamp.set(beating && sig % 0.6 < 0.32);
    this.cells.forEach((l) => l.set(power));
    for (let i = 0; i < RINGS; i++) {
      const k = beating || (power && sig >= 3 && sig < 3.6) ? (sig - i * 0.6) % 1.8 : -1;
      const on = k >= 0 && k < 1.8 && sig - i * 0.6 >= 0;
      this.rings[i]!.visible = on;
      if (!on) continue;
      const q = k / 1.8;
      this.rings[i]!.position.set(x, y, 0.02);
      this.rings[i]!.scale.setScalar(0.03 + q * 0.3);
      this.ringM[i]!.opacity = 0.85 * clamp01(1 - q);
    }
  }
}

export function buildSputnik(f: Frame): Part {
  const l = new SputnikLab(f);
  l.mount({ dist: 2.45, h: 0.75, look: 0.62, lookX: 0, notes: X.notes, bubbleY: 2.55 });
  photoStand(f.c, f.slot, 0, { lx: 1.95, lz: -0.7, y: 1.4, width: 1.15, index: 0 });
  return { update: (dt, t) => l.update(dt, t) };
}
