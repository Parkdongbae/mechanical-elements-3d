// craft-celadon-build 청자를 구워요 — 비탈에 지은 가마를 길이로 잘라 속이 보이게 한 모형. 불길은 낮은 아궁이에서 높은 굴뚝 쪽으로 비탈을 타고 오른다.
// 그릇 하나를 유약·갑발·입구·온도를 정해 굽고, 푸른 그릇(환원 불)과 누런 그릇(산화 불)을 앞쪽 받침에 나란히 놓아 견준다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, lerp, photoStand, smooth } from '../common';
import { KILN, X_KILN as X, fill } from '../data';
import { DEV, Lab, Todo, addRow, bar, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, RAD, box, coneY, cylY, join, paint, slabG, type V2 } from '../mech';
import { Dots, bowlG, potG, skin } from '../props';

/** 비탈: 바닥 높이 = y0 + (x − x0)·기울기 */
const X0 = -1.12;
const X1 = 1.2;
const SL = Math.tan(12 * RAD);
const floorY = (x: number): number => 0.1 + (x - X0) * SL;
const R = 0.36;
const Z = -0.18;
/** 갑발 자리(가운데가 구울 그릇) */
const SPOTS = [-0.62, -0.24, 0.14, 0.52, 0.9];
const NOW = 2;
const LO = 1250;
const HI = 1300;
const FIRE = 5.2;
const TMIN = 900;
const TMAX = 1400;

const RAW = 0xc9a886;
const COAT = 0xd9d6cc;
type Out = 'blue' | 'brown' | 'soot' | 'low' | 'high' | '';

class KilnLab extends Lab {
  private pot: THREE.Mesh;
  private skin: THREE.MeshStandardMaterial;
  private spots: THREE.Mesh;
  private sagger: THREE.Mesh;
  private door: THREE.Mesh;
  private flames: Dots;
  private air: Dots;
  private shown: THREE.Mesh[];
  private glazed = false;
  private bare = 0;
  private openDoor = 0;
  private temp = 1100;
  private t = -1;
  private got = [false, false];
  private last: Out = '';
  private hold = 0;
  private idle = 0;
  private ui: { glaze: HTMLButtonElement; sag: Picks; door: Picks; temp: { set(v: number): void }; band: Bar; heat: Bar; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, KILN, X);
    const { c } = f;
    const still: THREE.BufferGeometry[] = [];
    // 언덕(비탈)
    const hill: V2[] = [[-1.6, 0], [1.62, 0], [1.62, floorY(X1) + 0.02], [X1, floorY(X1)], [X0, floorY(X0)], [-1.6, 0.06]];
    still.push(paint(slabG(hill, 1.0).translate(0, 0, Z), 0x9a7a52), paint(box(3.22, 0.012, 1.0, 0, 0.006, Z), COL.woodDark));
    // 가마 벽: 뒤쪽 반 굴(축은 비탈을 따라 기운다). 앞쪽은 잘라 냈다
    const L = (X1 - X0) / Math.cos(12 * RAD);
    const vault = (r0: number, r1: number, color: number): THREE.BufferGeometry => {
      const sh = new THREE.Shape();
      sh.moveTo(r1, 0);
      sh.absarc(0, 0, r1, 0, Math.PI / 2, false);
      sh.lineTo(0, r0);
      sh.absarc(0, 0, r0, Math.PI / 2, 0, true);
      sh.lineTo(r1, 0);
      // 꼴의 x → −z(뒤), z → x(길이)
      return paint(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2).rotateZ(12 * RAD).translate(X0, floorY(X0), Z), color);
    };
    still.push(vault(R, R + 0.012, 0x8a4a30), vault(R + 0.012, R + 0.07, 0xb87650));
    // 아궁이 앞벽과 굴뚝
    still.push(paint(box(0.08, 0.1, R + 0.05, X0 - 0.03, floorY(X0) + R + 0.02, Z - R / 2), 0x9a5a38), paint(box(0.08, R + 0.05, 0.1, X0 - 0.03, floorY(X0) + R / 2, Z - R - 0.01), 0x9a5a38));
    still.push(paint(coneY(0.09, 0.13, 0.5, X1 + 0.14, floorY(X1) + 0.42, Z - 0.16, 24), 0x9a5a38), paint(box(0.24, 0.3, 0.3, X1 + 0.1, floorY(X1) + 0.13, Z - 0.17), 0x9a5a38));
    // 장작
    for (let i = 0; i < 4; i++) still.push(paint(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 12).rotateX(Math.PI / 2).translate(X0 + 0.1 + (i % 3) * 0.05, floorY(X0 + 0.12) + 0.025 + Math.floor(i / 3) * 0.042, Z - 0.14), COL.wood));
    // 갑발(둥근 흙 통)과 도지미: 비탈에서도 그릇이 바로 서게 아래쪽을 괸다
    const sag = (x: number, half: boolean): THREE.BufferGeometry[] => {
      const y = floorY(x) + 0.035;
      const out: V2[] = [[0.13, 0], [0.135, 0.02], [0.135, 0.19]];
      return [paint(potG(out, 0.014, 28, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2).translate(x, y, Z - 0.02), 0xc48a5c), ...(half ? [] : [paint(cylY(0.14, 0.018, x, y + 0.199, Z - 0.02, 28), 0xa8744a)])];
    };
    SPOTS.forEach((x, i) => {
      still.push(paint(slabG([[x - 0.12, floorY(x - 0.12) - 0.004], [x + 0.12, floorY(x + 0.12) - 0.004], [x + 0.12, floorY(x + 0.12)], [x + 0.115, floorY(x) + 0.036], [x - 0.12, floorY(x) + 0.036]], 0.2).translate(0, 0, Z - 0.02), COL.clayDark));
      if (i !== NOW) still.push(...sag(x, false));
    });
    // 견줌 받침 둘
    const SX = [0.62, 1.12];
    for (const x of SX) still.push(paint(cylY(0.17, 0.06, x, 0.03, 0.6, 32), COL.wood));
    f.still(still);
    this.sagger = f.solid(join(sag(SPOTS[NOW]!, true)));
    this.skin = skin(RAW, 0.5);
    this.pot = new THREE.Mesh(bowlG(0.095), this.skin);
    this.pot.position.set(SPOTS[NOW]!, floorY(SPOTS[NOW]!) + 0.05, Z - 0.02);
    f.g.add(this.pot);
    this.spots = new THREE.Mesh(join([0.4, 1.2, 2.1, 5.2].map((a, i) => paint(new THREE.SphereGeometry(1, 12, 8).scale(0.022, 0.016, 0.006).rotateY(a).translate(Math.sin(a) * 0.084, 0.04 + (i % 2) * 0.016, Math.cos(a) * 0.084), COL.soot))), c.M.vc);
    this.pot.add(this.spots);
    this.door = f.solid(paint(box(0.05, R - 0.02, R - 0.06, 0, 0, 0), COL.stone), X0 - 0.09, floorY(X0) + R / 2 - 0.02, Z - R / 2 + 0.02);
    this.flames = new Dots(f.g, 130, 0.026, COL.flame, { opacity: 0.85 });
    this.air = new Dots(f.g, 26, 0.013, 0xcfe8ff);
    this.shown = [0x86b8a4, COL.tan].map((k, i) => {
      const m = new THREE.Mesh(bowlG(0.13), skin(k, 0.28));
      m.position.set(SX[i]!, 0.06, 0.6);
      f.g.add(m);
      return m;
    });
    const Q = X.labels;
    f.label(Q.mouth, X0 - 0.16, floorY(X0) + R + 0.16, Z + 0.06);
    f.label(Q.room, 0.34, floorY(0.34) + R + 0.15, Z + 0.03);
    f.label(Q.sagger, SPOTS[3]!, floorY(SPOTS[3]!) + 0.13, Z + 0.17);
    f.label(Q.pad, SPOTS[1]!, floorY(SPOTS[1]!) - 0.04, 0.34);
    f.label(Q.slope, -0.72, 0.09, 0.34);
    f.label(Q.chimney, X1 + 0.14, floorY(X1) + 0.75, Z);
    f.label(Q.now, SPOTS[NOW]!, floorY(SPOTS[NOW]!) - 0.05, 0.34);
    f.label(Q.blue, SX[0]!, 0.27, 0.6);
    f.label(Q.brown, SX[1]!, 0.27, 0.6);
    DEV.report[KILN.id] = () => ({ glazed: this.glazed, bare: this.bare, door: this.openDoor, temp: this.temp, t: this.t, got: this.got, last: this.last, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const glaze = btn(X.glaze, 'glaze', () => this.set(() => (this.glazed = true)));
    addRow(b, glaze);
    const sag = picks(b, 'sag', X.sagger, 0, (i) => this.set(() => (this.bare = i)));
    const door = picks(b, 'door', X.door, 0, (i) => this.set(() => (this.openDoor = i)));
    const s = p.slider({ label: X.temp, min: TMIN, max: TMAX, step: 10, value: 1100, format: (v) => fill(X.tempFmt, { 수: v.toLocaleString('ko-KR') }), onInput: (v) => this.set(() => (this.temp = v)) });
    s.input.dataset.k = 'temp';
    const band = bar(b, X.temp, [(LO - TMIN) / (TMAX - TMIN), (HI - TMIN) / (TMAX - TMIN)]);
    addRow(b, btn(X.fire, 'fire', () => this.act(() => this.fire()), 'mk-btn mk-btn-primary'));
    const heat = bar(b, X.heat);
    this.ui = { glaze, sag, door, temp: s, band, heat, todo };
  }
  protected closed(): void {
    this.ui = null;
  }
  /** 굽기 전에 정하는 것 하나 바꾸기(불을 때는 동안에는 잠근다) */
  private set(f: () => void): void {
    this.act(() => {
      if (this.t >= 0) {
        this.res?.set('info', X.busy);
        this.sync();
        return;
      }
      this.fresh();
      f();
      this.res?.set('', '');
      this.sync();
    });
  }
  /** 구워진 그릇이 남아 있으면 새 그릇으로 */
  private fresh(): void {
    if (!this.last) return;
    this.last = '';
    this.glazed = false;
  }
  protected reset(): void {
    this.glazed = false;
    this.bare = this.openDoor = 0;
    this.temp = 1100;
    this.t = -1;
    this.got = [false, false];
    this.last = '';
    this.hold = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.sag.set(this.bare);
    u.door.set(this.openDoor);
    u.temp.set(this.temp);
    u.band.set((this.temp - TMIN) / (TMAX - TMIN), '', 'rgba(224,138,60,.75)');
    u.band.band(this.easy);
    const on = this.glazed && !this.last;
    if (u.glaze.textContent !== (on ? X.glazed : X.glaze)) u.glaze.textContent = on ? X.glazed : X.glaze;
    u.glaze.classList.toggle('crf-blink', this.easy && !on && this.t < 0 && !this.got.every(Boolean));
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  private fire(): void {
    if (this.t >= 0) {
      this.res?.set('info', X.busy);
      return;
    }
    this.fresh();
    if (!this.glazed) {
      this.res?.set('bad', X.noGlaze);
      this.sync();
      return;
    }
    this.res?.set('info', X.kinds[this.openDoor]!);
    this.t = 0;
    this.sync();
  }
  private bake(): void {
    this.t = -1;
    const hot = this.temp;
    let out: Out;
    if (hot < LO) out = 'low';
    else if (hot > HI) out = 'high';
    else if (this.bare) out = 'soot';
    else out = this.openDoor ? 'brown' : 'blue';
    this.last = out;
    this.hold = 0;
    if (out === 'low' || out === 'high' || out === 'soot') {
      this.res?.set('bad', X[out]);
      this.sync();
      return;
    }
    this.got[out === 'blue' ? 0 : 1] = true;
    this.sync();
    if (this.got[0] && this.got[1]) this.finish(`${X[out]} ${X.ok}`);
    else this.res?.set('info', `${X[out]} ${this.got[0] ? X.nextBrown : X.nextBlue}`);
  }
  protected demoSteps(): [number, () => void][] {
    const put = (door: number) => (): void => {
      this.fresh();
      this.glazed = true;
      this.openDoor = door;
      this.temp = 1280;
      this.sync();
    };
    return [[0.5, put(0)], [1.6, () => this.fire()], [1.6 + FIRE + 3, put(1)], [2.8 + FIRE + 3, () => this.fire()]];
  }

  tick(dt: number, time: number): void {
    let t = this.t;
    let air = this.openDoor;
    if (!this.open) {
      this.idle = (this.idle + dt) % 20;
      t = (this.idle % 10) * 0.6;
      air = this.idle < 10 ? 0 : 1;
    } else if (this.t >= 0) {
      this.t += dt;
      t = this.t;
      if (this.t >= FIRE) {
        this.bake();
        t = -1;
      }
    }
    const heat = t >= 0 ? smooth(0, FIRE * 0.75, t) : 0;
    // 그릇 색: 흙 → 유약 → 구워진 색
    const s = this.skin;
    const col = !this.open ? COAT : this.last ? { blue: 0x86b8a4, brown: COL.tan, soot: 0x93a894, low: 0xcdb9a6, high: 0x9a9070 }[this.last] : this.glazed ? COAT : RAW;
    s.color.setHex(col);
    s.roughness = this.last === 'blue' || this.last === 'brown' ? 0.28 : 0.6;
    s.emissive.setHex(0xff5a1c);
    s.emissiveIntensity = heat * 0.7;
    this.spots.visible = this.last === 'soot';
    this.hold = Math.min(1, this.hold + dt);
    this.sagger.visible = !this.open || this.bare === 0;
    this.door.visible = air === 0;
    this.shown.forEach((m, i) => (m.visible = !this.open || this.got[i]!));
    // 불길: 아궁이에서 비탈을 타고 올라 굴뚝으로
    let n = 0;
    if (heat > 0)
      for (let i = 0; i < 130; i++) {
        const q = (time * 0.42 + i * 0.6180339) % 1;
        const x = lerp(X0 + 0.08, X1 - 0.02, q);
        const up = floorY(x) + 0.05 + ((i * 0.37) % 1) * 0.26 + Math.sin(time * 7 + i) * 0.012;
        const k = heat * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, q * 1.4 + 0.15)));
        this.flames.put(n++, x, up, Z - 0.09 - ((i * 0.73) % 1) * 0.2, k * (0.5 + ((i * 0.29) % 1) * 0.6), q < 0.35 ? 0xffd070 : q < 0.7 ? 0xff9a3c : 0xe8622c);
      }
    this.flames.show(n);
    // 열린 입구로 들어오는 공기(산소)
    let m = 0;
    if (heat > 0 && air)
      for (let i = 0; i < 26; i++) {
        const q = (time * 0.5 + i / 26) % 1;
        this.air.put(m++, X0 - 0.42 + q * 0.75, floorY(X0) + 0.09 + ((i * 0.41) % 1) * 0.16, Z - 0.08 - ((i * 0.77) % 1) * 0.18, 1 - clamp01((q - 0.75) * 4) * 0.9);
      }
    this.air.show(m);
    this.ui?.heat.set((heat * this.temp) / TMAX, heat ? fill(X.tempFmt, { 수: (Math.round((20 + heat * (this.temp - 20)) / 10) * 10).toLocaleString('ko-KR') }) : '', 'rgba(232,98,44,.8)');
  }
}

export function buildKiln(f: Frame): Part {
  const l = new KilnLab(f);
  l.mount({ dist: 2.85, h: 0.95, look: 0.45, notes: X.notes, wide: 1.15 });
  photoStand(f.c, f.slot, 0, { lx: -2.7, lz: -0.4, y: 1.4, width: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
