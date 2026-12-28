// craft-bangjja 방짜를 두드려요 — 왼쪽 화덕에서 달구고, 가운데 모루에서 메로 두드려 펴고, 오른쪽 찬물 통에 담그고, 깎는 틀에서 마무리한다.
// 놋쇠는 덩이 → 납작한 판 → 그릇으로 네 번에 걸쳐 바뀐다. 식으면 두드려도 펴지지 않는다. 집게는 늘 왼손에 잡혀 있어 놋쇠가 떠다니지 않는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, ease, lerp, photoStand, smooth } from '../common';
import { BANGJJA, X_BANGJJA as X, fill } from '../data';
import { DEV, Lab, addRow, bar, type Bar, type Frame } from '../kit';
import { COL, box, cylY, join, paint, type V2, type V3 } from '../mech';
import { Doll, Link, Turned, mixPts, potG, skin, water } from '../props';

/** 놋쇠 윤곽(바깥 아래 → 위 → 안 아래, 점 10개): 덩이 → 판 → 얕은 그릇 → 그릇 */
const SHAPES: V2[][] = [
  [[0.0001, 0], [0.055, 0], [0.068, 0.012], [0.068, 0.03], [0.058, 0.042], [0.045, 0.045], [0.034, 0.0455], [0.022, 0.046], [0.01, 0.046], [0.0001, 0.046]],
  [[0.0001, 0], [0.09, 0], [0.102, 0.005], [0.105, 0.012], [0.1, 0.019], [0.085, 0.0205], [0.065, 0.021], [0.043, 0.021], [0.02, 0.021], [0.0001, 0.021]],
  [[0.0001, 0], [0.085, 0], [0.115, 0.008], [0.138, 0.022], [0.14, 0.031], [0.13, 0.03], [0.105, 0.018], [0.07, 0.012], [0.035, 0.0115], [0.0001, 0.0115]],
  [[0.0001, 0], [0.065, 0], [0.105, 0.012], [0.135, 0.045], [0.142, 0.068], [0.135, 0.068], [0.127, 0.046], [0.098, 0.019], [0.05, 0.0085], [0.0001, 0.008]],
  [[0.0001, 0], [0.055, 0], [0.096, 0.018], [0.128, 0.066], [0.138, 0.112], [0.132, 0.112], [0.121, 0.067], [0.09, 0.025], [0.045, 0.0075], [0.0001, 0.007]]
];
const SPOT: Record<'stove' | 'anvil' | 'tub' | 'lathe', V3> = { stove: [-1.12, 0.47, 0.02], anvil: [-0.2, 0.42, 0.1], tub: [0.62, 0.3, 0.1], lathe: [1.25, 0.42, 0.08] };
type Place = keyof typeof SPOT;
const LOW = 0.33;
type Did = 'pour' | 'heat' | 'hit' | 'quench' | 'turn' | '';
const TIME: Record<Exclude<Did, ''>, number> = { pour: 1.8, heat: 2.2, hit: 1.9, quench: 2.2, turn: 3 };

class BangjjaLab extends Lab {
  private metal: Turned;
  private mat: THREE.MeshStandardMaterial;
  private smith = new THREE.Group();
  private doll: Doll;
  private tong: Link;
  private stick: Link;
  private head: THREE.Mesh;
  private pour: Link;
  private crucible: THREE.Mesh;
  private wheel: THREE.Mesh;
  private embers: THREE.MeshStandardMaterial;
  private at = new THREE.Vector3(...SPOT.anvil);
  private ratio = 50;
  private have = false;
  private heat = 0;
  private step = 0;
  private shape = 0;
  private quenched = false;
  /** 깎아 마무리까지 했나(시범에서도 참이 된다) */
  private cut = false;
  private place: Place = 'anvil';
  private doing: Did = '';
  private t = 0;
  private spin = 0;
  private idle = 0;
  private ui: { ratio: { set(v: number): void }; band: Bar; hot: Bar; shape: Bar; b: Record<Exclude<Did, ''>, HTMLButtonElement> } | null = null;

  constructor(f: Frame) {
    super(f, BANGJJA, X);
    const { c } = f;
    const still: THREE.BufferGeometry[] = [];
    // 화덕: 위가 트인 둥근 흙 화덕
    still.push(paint(potG([[0.27, 0], [0.28, 0.06], [0.25, 0.4], [0.24, 0.44]], 0.06, 36), 0x8a5a40).translate(SPOT.stove[0], 0, SPOT.stove[2]));
    // 모루: 나무 그루터기 위의 넓은 돌
    still.push(paint(cylY(0.17, 0.3, SPOT.anvil[0], 0.15, SPOT.anvil[2], 28), COL.woodDark), paint(cylY(0.2, 0.12, SPOT.anvil[0], 0.36, SPOT.anvil[2], 32), COL.stone));
    // 찬물 통
    const [tx, , tz] = SPOT.tub;
    still.push(paint(potG([[0.23, 0], [0.24, 0.02], [0.255, 0.4]], 0.02, 32), COL.wood).translate(tx, 0, tz), ...[0.07, 0.3].map((y) => paint(new THREE.TorusGeometry(0.245 + y * 0.035, 0.008, 8, 40).rotateX(Math.PI / 2).translate(tx, y, tz), COL.bamboo)));
    const [lx, , lz] = SPOT.lathe;
    still.push(paint(box(0.42, 0.05, 0.36, lx, 0.025, lz), COL.woodDark), paint(cylY(0.035, 0.34, lx, 0.2, lz, 16), COL.dark));
    f.still(still);
    this.embers = skin(0x5a2a1a, 0.9);
    this.embers.emissive.setHex(0xff5a1c);
    const coal = new THREE.Mesh(join(Array.from({ length: 16 }, (_, i) => new THREE.IcosahedronGeometry(0.045, 0).translate(SPOT.stove[0] + Math.cos(i * 2.4) * 0.036 * Math.sqrt(i + 0.3), 0.405 + (i % 3) * 0.008, SPOT.stove[2] + Math.sin(i * 2.4) * 0.036 * Math.sqrt(i + 0.3)))), this.embers);
    f.g.add(coal);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.232, 40).rotateX(-Math.PI / 2), water(c));
    w.position.set(tx, 0.34, tz);
    f.g.add(w);
    this.wheel = f.solid(join([paint(cylY(0.13, 0.03, 0, 0, 0, 36), COL.wood), paint(box(0.03, 0.032, 0.03, 0.11, 0, 0), COL.orange)]), lx, 0.395, lz);
    this.mat = skin(COL.bangjja, 0.32, 0.55);
    this.mat.side = THREE.DoubleSide;
    this.metal = new Turned(f.g, this.mat, 10, 44);
    this.crucible = f.solid(join([paint(potG([[0.05, 0], [0.07, 0.03], [0.075, 0.12]], 0.012, 24), 0x5a4a44), paint(cylY(0.06, 0.004, 0, 0.095, 0, 24), COL.hot)]));
    this.pour = new Link(f.g, c, 0.011, COL.hot);
    // 일하는 사람: 뒤에 서서 앞을 본다
    this.smith.rotation.y = Math.PI;
    f.g.add(this.smith);
    this.doll = new Doll(this.smith, c, 0.92, COL.cream, true);
    this.tong = new Link(f.g, c, 0.009, COL.dark);
    this.stick = new Link(f.g, c, 0.013, COL.wood);
    this.head = f.solid(join([paint(cylY(0.036, 0.12, 0, 0, 0, 24), COL.dark)]));
    const L = X.labels;
    f.label(L.stove, SPOT.stove[0], 0.18, SPOT.stove[2] + 0.3);
    f.label(L.anvil, SPOT.anvil[0], 0.18, SPOT.anvil[2] + 0.22);
    f.label(L.tub, tx, 0.18, tz + 0.28);
    f.label(L.lathe, lx, 0.12, lz + 0.22);
    DEV.report[BANGJJA.id] = () => ({ ratio: this.ratio, have: this.have, heat: this.heat, step: this.step, quenched: this.quenched, doing: this.doing, 손모자람: this.doll.miss, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const s = p.slider({ label: X.ratio, min: 50, max: 100, value: 50, format: (v) => fill(X.ratioFmt, { 구리: v, 주석: 100 - v }), onInput: (v) => this.act(() => this.setRatio(v)) });
    s.input.dataset.k = 'ratio';
    const band = bar(b, X.ratio, [(76 - 50) / 50, (80 - 50) / 50]);
    const big = 'mk-btn mk-btn-primary';
    const mk = (k: Exclude<Did, ''>, text: string, cls = 'mk-btn'): HTMLButtonElement => btn(text, k, () => this.act(() => this.press(k)), cls);
    const u = { pour: mk('pour', X.pour, big), heat: mk('heat', X.heat, big), hit: mk('hit', X.hit, big), quench: mk('quench', X.quench), turn: mk('turn', X.turn) };
    addRow(b, u.pour);
    addRow(b, u.heat, u.hit);
    addRow(b, u.quench, u.turn);
    const hot = bar(b, X.hotBar);
    const shape = bar(b, X.shape);
    this.ui = { ratio: s, band, hot, shape, b: u };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.ratio = 50;
    this.have = false;
    this.heat = this.step = this.shape = 0;
    this.quenched = this.cut = false;
    this.place = 'anvil';
    this.doing = '';
    this.t = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.ratio.set(this.ratio);
    u.band.set((this.ratio - 50) / 50, '', 'rgba(210,166,78,.8)');
    u.band.band(this.easy);
    u.shape.set(this.step / 4, `${this.step} / 4`, 'rgba(63,154,132,.8)');
    this.hint();
  }
  /** 쉬움: 다음에 할 일이 반짝인다 */
  private hint(): void {
    const u = this.ui;
    if (!u) return;
    const ok = Math.abs(this.ratio - 78) <= 2;
    const next: Did = !this.easy || this.cut || this.doing ? '' : !this.have ? (ok ? 'pour' : '') : this.quenched ? 'turn' : this.heat < LOW + 0.05 ? 'heat' : this.step < 4 ? 'hit' : 'quench';
    for (const k of Object.keys(u.b) as Exclude<Did, ''>[]) u.b[k].classList.toggle('crf-blink', k === next);
  }
  /** 이미 부은 뒤의 안내: 다음에 할 일은 어디까지 했는지에 따라 다르다 */
  private get already(): string {
    return this.quenched ? X.after : this.step >= 4 ? X.enough : X.pouredAlready;
  }
  private setRatio(v: number): void {
    // 이미 부은 놋쇠의 비율은 바꿀 수 없다
    if (this.have || this.doing) this.res?.set('info', this.already);
    else this.ratio = v;
    this.sync();
  }
  private press(k: Exclude<Did, ''>): void {
    if (this.doing) return;
    const bad = (t: string): void => void this.res?.set('bad', t);
    const go = (place: Place): void => {
      this.doing = k;
      this.t = 0;
      this.place = place;
      this.res?.set('', '');
      this.sync();
    };
    if (k === 'pour') {
      if (this.have) this.res?.set('info', this.already);
      else if (Math.abs(this.ratio - 78) > 2) bad(X.mixBad);
      else go('anvil');
      return;
    }
    if (!this.have) return bad(X.noMetal);
    if (k === 'heat') {
      if (this.quenched) this.res?.set('info', X.after);
      else go('stove');
    } else if (k === 'hit') {
      if (this.quenched) this.res?.set('info', X.after);
      else if (this.step >= 4) this.res?.set('info', X.enough);
      else if (this.heat < LOW) bad(X.cold);
      else go('anvil');
    } else if (k === 'quench') {
      if (this.quenched) this.res?.set('info', X.after);
      else if (this.step < 4) bad(X.notYet);
      else if (this.heat < LOW) bad(X.quenchCold);
      else go('tub');
    } else if (this.step < 4) bad(X.notYet);
    else if (!this.quenched) bad(X.noQuench);
    else go('lathe');
  }
  private ended(): void {
    const d = this.doing;
    this.doing = '';
    if (d === 'pour') {
      this.have = true;
      this.heat = 0.25;
      this.res?.set('info', X.poured);
    } else if (d === 'heat') {
      this.heat = 1;
      this.place = 'anvil';
      this.res?.set('info', X.heated);
    } else if (d === 'hit') {
      this.step++;
      this.res?.set('info', this.step >= 4 ? X.bowl : X.hitOk);
    } else if (d === 'quench') {
      this.quenched = true;
      this.heat = 0;
      this.place = 'lathe';
      this.res?.set('info', X.quenched);
    } else {
      this.cut = true;
      this.finish(X.ok);
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.4, () => this.setRatio(78)], [1.2, () => this.press('pour')]];
    let t = 3.6;
    const add = (k: Exclude<Did, ''>): void => {
      s.push([t, () => this.press(k)]);
      t += TIME[k] + 0.6;
    };
    add('heat');
    add('hit');
    add('hit');
    add('heat');
    add('hit');
    add('hit');
    add('heat');
    add('quench');
    add('turn');
    return s;
  }

  tick(dt: number, time: number): void {
    let d = this.doing;
    let heat = this.heat;
    let place = this.place;
    let have = this.have;
    let t = this.t;
    let sh = this.step;
    if (!this.open) {
      // 진열: 달구고 두드리기를 되풀이
      this.idle = (this.idle + dt) % 24;
      const n = Math.floor(this.idle / 6);
      const q = this.idle % 6;
      have = true;
      sh = n + (q > 4.6 ? 1 : 0);
      place = q < 2.6 ? 'stove' : 'anvil';
      heat = q < 2.4 ? smooth(0.6, 2.2, q) : 1 - (q - 2.4) * 0.17;
      d = q > 3.4 && q < 5.6 ? 'hit' : '';
      t = q - 3.4;
    } else {
      if (d) {
        this.t += dt;
        t = this.t;
        if (d === 'heat') this.heat = Math.max(this.heat, smooth(0.7, 2.1, t));
        else if (d === 'quench') this.heat = lerp(this.heat, 0, smooth(0.9, 1.6, t));
        else this.heat = Math.max(0, this.heat - dt * 0.035);
        if (this.t >= TIME[d]) {
          this.ended();
          d = this.doing;
        }
      } else if (this.have) this.heat = Math.max(0, this.heat - dt * 0.035);
      heat = this.heat;
      place = this.place;
      have = this.have;
      sh = this.step + (d === 'hit' ? clamp01(t / TIME.hit) : 0);
      this.hint();
    }
    this.shape = dt ? ease(this.shape, sh, dt, 8) : sh;
    const i = Math.min(3, Math.floor(this.shape));
    this.metal.set(mixPts(SHAPES[i]!, SHAPES[i + 1]!, clamp01(this.shape - i)));
    // 놋쇠의 자리: 사이를 옮길 때는 둥글게 들어 올린다
    const to = SPOT[place];
    const far = Math.hypot(to[0] - this.at.x, to[2] - this.at.z);
    this.at.x = dt ? ease(this.at.x, to[0], dt, 5) : to[0];
    this.at.z = dt ? ease(this.at.z, to[2], dt, 5) : to[2];
    let y = to[1];
    if (place === 'tub') y = lerp(0.52, 0.2, smooth(0.8, 1.2, t) - smooth(1.7, 2.1, t));
    this.at.y = Math.max(y, 0.42 + Math.min(0.16, far * 0.9)) * (far > 0.05 ? 1 : 0) + (far > 0.05 ? 0 : y);
    const m = this.metal.mesh;
    m.position.y = dt ? ease(m.position.y, this.at.y, dt, 12) : this.at.y;
    m.position.x = this.at.x;
    m.position.z = this.at.z;
    const shown = have || (d === 'pour' && t > 1.1);
    m.visible = shown;
    this.mat.color.setHex(COL.bangjja).lerp(new THREE.Color(COL.hot), heat * 0.8);
    this.mat.emissive.setHex(0xff4a10);
    this.mat.emissiveIntensity = heat * 0.75;
    this.mat.roughness = this.cut ? 0.14 : 0.4;
    this.embers.emissiveIntensity = 0.7 + 0.2 * Math.sin(time * 5) + (place === 'stove' ? 0.5 : 0);
    // 녹여 붓기
    const pouring = d === 'pour';
    this.crucible.visible = pouring;
    this.pour.mesh.visible = pouring && t > 0.6 && t < 1.5;
    if (pouring) {
      const tilt = smooth(0.3, 0.8, t) - smooth(1.4, 1.7, t);
      this.crucible.position.set(SPOT.anvil[0] + 0.12, 0.66, SPOT.anvil[2]);
      this.crucible.rotation.z = tilt * 1.35;
      this.pour.set([SPOT.anvil[0] + 0.0, 0.67, SPOT.anvil[2]], [SPOT.anvil[0], 0.425, SPOT.anvil[2]]);
    }
    // 깎아 마무리: 판이 돌며 겉을 깎는다
    const cutting = d === 'turn';
    this.spin += dt * (cutting ? 9 * smooth(0, 0.6, t) * (1 - smooth(2.5, 3, t)) : d === 'hit' ? 0.8 : 0);
    this.wheel.rotation.y = this.spin;
    m.rotation.y = this.spin;
    // 사람: 놋쇠 뒤에 서서 왼손(보는 사람의 오른쪽)은 집게, 오른손은 메
    const mx = m.position.x;
    const sx = mx + 0.02;
    this.smith.position.set(sx, 0, 0);
    const rim = SHAPES[4]![3]![0] * (0.6 + 0.4 * clamp01(this.shape / 4));
    const hold: V3 = pouring ? [SPOT.anvil[0] + 0.2, 0.72, 0.02] : [mx + 0.2, Math.max(m.position.y + 0.17, 0.64), m.position.z - 0.2];
    const strike = d === 'hit' ? Math.abs(Math.cos((t / TIME.hit) * Math.PI * 3)) : 0.35;
    const up = d === 'hit' ? strike : 0.35;
    const topY = m.position.y + SHAPES[Math.min(4, Math.round(this.shape))]![9]![1];
    const blow = d === 'hit' && !pouring;
    const hx = blow ? mx - 0.02 : mx - 0.26;
    const hy = blow ? topY + 0.062 + up * 0.34 : 0.62;
    const hz = blow ? m.position.z : 0.02;
    const grip: V3 = [hx - 0.15, hy + 0.12 + up * 0.08, hz - (blow ? 0.24 : 0.2)];
    const cutHand: V3 = [mx - rim - 0.1, m.position.y + 0.27, m.position.z - 0.17];
    const rh: V3 = cutting ? cutHand : pouring ? [SPOT.anvil[0] + 0.05, 0.75, -0.05] : grip;
    this.head.visible = !cutting && !pouring;
    this.stick.mesh.visible = true;
    this.head.position.set(hx, hy, hz);
    if (cutting) this.stick.set(cutHand, [mx - rim - 0.005, m.position.y + 0.06, m.position.z], 0.006);
    else if (pouring) this.stick.set([SPOT.anvil[0] + 0.05, 0.75, -0.05], [SPOT.anvil[0] + 0.12, 0.74, 0.05], 0.007);
    else this.stick.set([hx, hy + 0.03, hz], [grip[0] - 0.035, grip[1] + 0.012, grip[2] - 0.045], 0.013);
    this.tong.mesh.visible = shown && !cutting && !pouring;
    this.tong.set([mx + rim * 0.86, m.position.y + 0.035, m.position.z - rim * 0.3], hold);
    // 인형 좌표(돌아앉음): x·z 가 뒤집힌다
    const L = (v: V3): V3 => [-(v[0] - sx), v[1], -v[2]];
    this.doll.set({ hip: [0, 0.79, 0.52], lean: blow ? 0.5 - up * 0.2 : 0.42, hands: [L(cutting ? [mx + 0.26, m.position.y + 0.27, m.position.z - 0.17] : hold), L(rh)], feet: [[-0.13, 0.05, 0.42], [0.15, 0.05, 0.56]] });
    const u = this.ui;
    if (u) u.hot.set(heat, '', heat < LOW ? 'rgba(150,150,160,.8)' : 'rgba(255,122,52,.85)');
  }
}

export function buildBangjja(f: Frame): Part {
  const l = new BangjjaLab(f);
  l.mount({ dist: 2.9, h: 0.85, look: 0.55, notes: X.notes, bubbleY: 2.6, wide: 1.15 });
  photoStand(f.c, f.slot, 0, { lx: 2.6, lz: -0.4, y: 1.4, width: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
