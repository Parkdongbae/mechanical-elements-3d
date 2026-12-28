// craft-joint 못 없이 짜 맞춰요 — 왼쪽부터 장부맞춤(산지를 박아 버팀) · 주먹장(끝이 목보다 넓어 위에서만 끼움) · 반턱이음(누르는 무게의 마찰로 버팀).
// 푸른 화살표 = 옆으로 당기는 힘, 붉은 화살표 = 누르는 힘. 서로 만나는 꼴은 같은 치수로 깎아 파고들지 않는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part, btn, ease, el, smooth } from '../common';
import { JOINT, X_JOINT as X } from '../data';
import { DEV, Lab, Todo, addRow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylY, cylZ, join, paint, slabG, type V2 } from '../mech';

const CX = [-1.05, 0, 1.05];
const Y = 0.44;
/** 나무의 두께(높이)와 너비 */
const H = 0.14;
const D = 0.16;
const PALE = 0xdcb67e;
const DARK = 0xb8843e;
type Did = 'join' | 'pin' | 'load' | 'pull' | 'side' | '';

/** 위에서 본 꼴(x, z)을 높이 h 로 세운 덩이: 바닥 y = 0 */
const plan = (pts: V2[], h: number): THREE.BufferGeometry => slabG(pts, h).rotateX(Math.PI / 2).translate(0, h / 2, 0);

class JointLab extends Lab {
  private beam: THREE.Mesh[];
  private pin: THREE.Mesh;
  private weight: THREE.Mesh;
  private pull: Arrow3;
  private press: Arrow3;
  private kind = 0;
  private joined = [0, 0, 0];
  private pinned = false;
  private loaded = false;
  private doing: Did = '';
  private t = 0;
  private got = [false, false, false];
  private spot: THREE.Mesh;
  private pinTag: THREE.Mesh;
  private loadTag: THREE.Mesh;
  private ui: { kind: Picks; todo: Todo; top: HTMLButtonElement; side: HTMLButtonElement; hint: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, JOINT, X);
    const { c } = f;
    const still: THREE.BufferGeometry[] = [];
    // 받침 기둥
    const stand = (x: number, h: number): void => void still.push(paint(box(0.1, h, 0.14, x, h / 2, 0), COL.woodDark));
    // ① 기둥에 뚫린 장부 구멍: 구멍 둘레를 네 토막으로 짓는다(구멍은 양 끝이 뚫려 있다)
    const px = CX[0]! - 0.2;
    const th = 0.07;
    const td = 0.08;
    still.push(paint(box(0.17, Y - th / 2, D + 0.04, px, (Y - th / 2) / 2, 0), PALE), paint(box(0.17, 0.2, D + 0.04, px, Y + th / 2 + 0.1, 0), PALE));
    for (const s of [-1, 1]) still.push(paint(box(0.17, th, (D + 0.04 - td) / 2, px, Y, s * (td / 2 + (D + 0.04 - td) / 4)), PALE));
    // ② 주먹장을 받는 나무: 위에서 본 홈(안쪽이 넓다)
    const w0 = 0.032;
    const w1 = 0.058;
    const dl = 0.09;
    const g = 0.001;
    const dx = CX[1]! - 0.06;
    still.push(paint(plan([[-0.32, -D / 2], [0, -D / 2], [0, -w0 - g], [-dl, -w1 - g], [-dl, w1 + g], [0, w0 + g], [0, D / 2], [-0.32, D / 2]], H).translate(dx, Y - H / 2, 0), PALE));
    stand(dx - 0.22, Y - H / 2);
    // ③ 반턱: 왼쪽 나무는 아래 반이 남아 있다
    const hx = CX[2]! - 0.06;
    still.push(paint(slabG([[-0.32, 0], [0.12, 0], [0.12, H / 2], [0, H / 2], [0, H], [-0.32, H]], D).translate(hx, Y - H / 2, 0), PALE));
    stand(hx - 0.22, Y - H / 2);
    // 오른쪽 나무들이 걸쳐지는 받침(당겨도 미끄러질 뿐 떨어지지 않게 길다)
    for (const x of [CX[0]! + 0.2, CX[1]! + 0.3, CX[2]! + 0.36]) still.push(paint(box(0.3, 0.02, 0.2, x, Y - H / 2 - 0.0105, 0), COL.woodDark), paint(box(0.05, Y - H / 2 - 0.02, 0.14, x, (Y - H / 2 - 0.02) / 2, 0), COL.woodDark));
    // 나비장 본보기: 맞댄 두 널에 나비 모양 나무
    const bow: V2[] = [[-0.07, -0.036], [0, -0.014], [0.07, -0.036], [0.07, 0.036], [0, 0.014], [-0.07, 0.036]];
    still.push(paint(box(0.199, 0.045, 0.2, -0.62, 0.0225, 0.52), PALE), paint(box(0.199, 0.045, 0.2, -0.42, 0.0225, 0.52), DARK), paint(plan(bow, 0.004).translate(-0.52, 0.045, 0.52), COL.woodDark));
    f.still(still);
    const L0 = 0.36;
    this.beam = [
      // 장부: 촉이 기둥을 지나 뒤로 조금 나온다. 산지 구멍은 검은 점으로
      f.solid(join([paint(box(L0, H, D, L0 / 2, 0, 0), DARK), paint(box(0.23, th - 0.002, td - 0.002, -0.115, 0, 0), DARK), paint(cylZ(0.013, td + 0.001, -0.1835, 0, 0, 16), COL.black)])),
      f.solid(paint(plan([[0, -D / 2], [L0 + 0.06, -D / 2], [L0 + 0.06, D / 2], [0, D / 2], [0, w0], [-dl, w1], [-dl, -w1], [0, -w0]], H).translate(0, -H / 2, 0), DARK)),
      f.solid(paint(slabG([[0, H / 2], [0.12, H / 2], [0.12, 0], [L0 + 0.1, 0], [L0 + 0.1, H], [0, H]], D).translate(0, -H / 2, 0), DARK))
    ];
    // 산지(비녀 같은 나무못): 기둥 뒤로 나온 장부를 위에서가 아니라 앞에서 꿴다
    this.pin = f.solid(join([paint(cylZ(0.0125, 0.24, 0, 0, 0, 16), COL.bamboo), paint(cylZ(0.021, 0.02, 0, 0, 0.12, 16), COL.bamboo)]));
    this.weight = f.solid(join([paint(cylY(0.075, 0.12, 0, 0.06, 0, 32), COL.stone), paint(new THREE.TorusGeometry(0.03, 0.008, 8, 20).translate(0, 0.145, 0), COL.dark)]));
    this.pull = new Arrow3(c.M.pull, 0.013);
    this.press = new Arrow3(c.M.push, 0.012);
    f.g.add(this.pull.group, this.press.group);
    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.45, 48).rotateX(-Math.PI / 2), c.M.way);
    this.spot.position.y = 0.004;
    this.spot.scale.set(1.08, 1, 0.62);
    f.g.add(this.spot);
    const L = X.labels;
    X.kinds.forEach((t, i) => f.label(t, CX[i]! + 0.02, 0.94, -0.12));
    f.label(L.hole, CX[0]! - 0.2, 0.2, D / 2 + 0.04);
    f.label(L.bow, -0.52, 0.12, 0.52);
    this.pinTag = f.tag(f.g, L.pin, px - 0.12, Y + 0.16, 0.12);
    this.loadTag = f.tag(f.g, L.load, CX[2]! + 0.2, Y + 0.25, 0.06);
    DEV.report[JOINT.id] = () => ({ kind: this.kind, joined: this.joined, pinned: this.pinned, loaded: this.loaded, doing: this.doing, got: this.got, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const kind = picks(b, 'kind', X.kinds, 0, (i) =>
      this.act(() => {
        if (this.doing) return;
        this.kind = i;
        this.res?.set('', '');
        this.sync();
      }, true)
    );
    const hint = el('p', 'crf-tip');
    b.appendChild(hint);
    const top = btn(X.top[0]!, 'top', () => this.act(() => this.join()), 'mk-btn mk-btn-primary');
    const side = btn(X.side, 'side', () => this.act(() => this.start('side')));
    addRow(b, top, side);
    addRow(b, btn(X.pin, 'pin', () => this.act(() => this.doPin())), btn(X.load, 'load', () => this.act(() => this.doLoad())));
    addRow(b, btn(X.pull, 'pull', () => this.act(() => this.doPull()), 'mk-btn mk-btn-primary'));
    this.ui = { kind, todo, top, side, hint };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.kind = 0;
    this.joined = [0, 0, 0];
    this.pinned = this.loaded = false;
    this.doing = '';
    this.got = [false, false, false];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.kind.set(this.kind);
    this.got.forEach((g, i) => u.todo.set(i, g));
    setText(u.top, X.top[this.kind]!);
    show(u.side, this.kind === 1);
    show(u.hint, this.easy);
    setText(u.hint, this.got[this.kind] ? '' : X.hints[this.kind]!);
  }
  private start(d: Did): void {
    if (this.doing) return;
    if (d === 'side' && this.joined[1]) {
      this.res?.set('info', X.already);
      return;
    }
    this.doing = d;
    this.t = 0;
    this.res?.set('', '');
  }
  private join(): void {
    if (this.doing) return;
    if (this.joined[this.kind]) this.res?.set('info', X.already);
    else this.start('join');
  }
  private doPin(): void {
    if (this.doing) return;
    if (this.kind !== 0) this.res?.set('info', X.pinOnly);
    else if (!this.joined[0]) this.res?.set('info', X.first);
    else if (this.pinned) this.res?.set('info', X.pinned);
    else this.start('pin');
  }
  private doLoad(): void {
    if (this.doing) return;
    if (this.kind !== 2) this.res?.set('info', X.loadOnly);
    else if (!this.joined[2]) this.res?.set('info', X.first);
    else if (this.loaded) this.res?.set('info', X.loaded);
    else this.start('load');
  }
  private doPull(): void {
    if (this.doing) return;
    if (!this.joined[this.kind]) this.res?.set('info', X.first);
    else this.start('pull');
  }
  private get holds(): boolean {
    return this.kind === 0 ? this.pinned : this.kind === 1 ? true : this.loaded;
  }
  private ended(): void {
    const d = this.doing;
    const k = this.kind;
    this.doing = '';
    if (d === 'join') {
      this.joined[k] = 1;
      this.res?.set('info', X.joined[k]!);
    } else if (d === 'pin') {
      this.pinned = true;
      this.res?.set('info', X.pinned);
    } else if (d === 'load') {
      this.loaded = true;
      this.res?.set('info', X.loaded);
    } else if (d === 'side') this.res?.set('bad', X.noSide);
    else if (this.holds) {
      this.got[k] = true;
      if (this.got.every(Boolean)) this.finish(`${X.hold[k]!} ${X.ok}`);
      else this.res?.set('info', X.hold[k]!);
    } else {
      this.joined[k] = 0;
      this.res?.set('bad', X.out[k]!);
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const go = (i: number) => (): void => {
      this.kind = i;
      this.res?.set('', '');
      this.sync();
    };
    return [
      [0.4, () => this.join()],
      [2.4, () => this.doPull()],
      [5.4, () => this.join()],
      [7.2, () => this.doPin()],
      [9.0, () => this.doPull()],
      [12.4, go(1)],
      [13.0, () => this.join()],
      [15.0, () => this.doPull()],
      [18.4, go(2)],
      [19.0, () => this.join()],
      [20.8, () => this.doLoad()],
      [22.6, () => this.doPull()]
    ];
  }

  tick(dt: number, time: number): void {
    const k = this.kind;
    let d = this.doing;
    if (d) {
      this.t += dt;
      if (this.t >= (d === 'pull' ? 2.2 : 1.3)) {
        this.ended();
        d = '';
      }
    }
    const show3 = !this.open; // 진열: 다 맞춘 모습
    const e = d ? smooth(0, d === 'pull' ? 1.6 : 1.2, this.t) : 0;
    const bx = [CX[0]! - 0.115, CX[1]! - 0.06, CX[2]! - 0.06];
    // 떨어져 있을 때는 받침 위에 옆으로 비켜 놓여 있다(공중에 떠 있지 않게)
    const apart = [0.25, 0.26, 0.16];
    this.beam.forEach((m, i) => {
      let ox = this.joined[i] || show3 ? 0 : apart[i]!;
      let oy = 0;
      if (i === k && d === 'join') {
        if (i === 0) ox *= 1 - e;
        else {
          // 주먹장·반턱은 들어 올려 옆으로 옮긴 다음 위에서 아래로 내려 끼운다
          ox *= 1 - smooth(0.3, 0.7, this.t);
          oy = 0.2 * (smooth(0, 0.35, this.t) - smooth(0.72, 1.2, this.t));
        }
      } else if (i === k && d === 'side') {
        // 옆에서 밀어 보면 넓은 끝이 홈 입구에 걸린다
        ox = 0.26 - (0.26 - 0.092) * (smooth(0.1, 0.7, this.t) - smooth(0.95, 1.3, this.t));
      } else if (i === k && d === 'pull') {
        if (this.holds) ox = 0.0015 * Math.sin(time * 50) * (e > 0.2 ? 1 : 0);
        else {
          ox = 0.25 * smooth(0.5, 2.0, this.t);
          if (k === 2) ox = 0.16 * smooth(0.5, 1.7, this.t);
        }
      }
      // 체험이 끝나 제자리로 돌아갈 때도 뚝 끊기지 않게 따라간다
      if (dt === 0) m.position.set(bx[i]! + ox, Y + oy, 0);
      else m.position.set(ease(m.position.x, bx[i]! + ox, dt, 22), ease(m.position.y, Y + oy, dt, 22), 0);
    });
    const pinK = this.pinned || show3 ? 1 : d === 'pin' ? e : 0;
    this.pin.visible = this.pinTag.visible = pinK > 0;
    // 산지는 기둥 뒷면에 바로 닿아 있어야 당기는 힘을 받아 준다
    this.pin.position.set(CX[0]! - 0.2985, Y, 0.28 * (1 - pinK));
    const wK = this.loaded || show3 ? 1 : d === 'load' ? e : 0;
    this.weight.visible = this.loadTag.visible = wK > 0;
    this.weight.position.set(CX[2]!, Y + H / 2 + 0.3 * (1 - wK), 0);
    // 힘 화살표
    this.pull.group.visible = this.press.group.visible = false;
    if (d === 'pull') {
      const end = this.beam[k]!.position.x + [0.36, 0.42, 0.46][k]!;
      this.pull.set(new THREE.Vector3(end + 0.01, Y, 0), new THREE.Vector3(end + 0.05 + 0.08 * Math.min(1, this.t * 2), Y, 0));
    }
    if (this.open && k === 2 && wK >= 1) this.press.set(new THREE.Vector3(CX[2]!, Y + H / 2 + 0.34, 0), new THREE.Vector3(CX[2]!, Y + H / 2 + 0.19, 0));
    this.spot.visible = this.open;
    this.spot.position.x = CX[k]! + 0.05;
  }
}

export function buildJoint(f: Frame): Part {
  const l = new JointLab(f);
  l.mount({ dist: 3.1, h: 0.95, look: 0.42, lookX: 0.12, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
