// craft-loom-build 베틀을 뜯어 봐요 — 작게 줄인 베틀(loom.ts)을 옆에서 본다. 부품을 고르면 노란 화살표가 가리키고, 움직이는 부품은 베틀이 실제로 움직여 보인다.
// 뜯어 보기는 날실이 흐르는 차례(도투마리 → 잉아·용두머리 → 바디 → 말코)로 떼어 낸다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part, clamp01, el, smooth } from '../common';
import { LOOM, UI, X_LOOM as X, fill } from '../data';
import { DEV, Lab, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { Loom, REST, type LoomPose, type Shed } from './loom';

const K = 0.76;

class LoomLab extends Lab {
  private loom: Loom;
  private box = new THREE.Group();
  private arrow: Arrow3;
  private sel = -1;
  private seen = new Set<number>();
  private q = 0;
  private bad = -1;
  private ap = 0;
  private apTo = 0;
  private t = 0;
  private idle = 0;
  private ui: { parts: Picks; ap: Picks; seen: Bar; ask: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, LOOM, X);
    this.loom = new Loom(f.c, true);
    // 이름표가 있는 옆면(+x)이 보는 사람 쪽을 향하게. 왼쪽이 짜는 사람, 오른쪽이 도투마리
    this.box.rotation.y = -Math.PI / 2;
    this.box.scale.setScalar(K);
    this.box.position.set(-0.16, 0, 0);
    this.box.add(this.loom.g);
    f.g.add(this.box);
    this.arrow = new Arrow3(f.c.M.way, 0.011);
    f.g.add(this.arrow.group);
    this.arrow.group.visible = false;
    DEV.report[LOOM.id] = () => ({ sel: this.sel, seen: this.seen.size, q: this.q, ap: this.ap, done: this.done, result: this.res?.kind(), ...this.loom.info });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const ask = el('p', 'crf-tip');
    b.appendChild(ask);
    const parts = picks(b, 'part', X.parts.map((q) => q.name), -1, (i) => this.act(() => this.pick(i), this.easy));
    const seen = bar(b, X.seen);
    b.appendChild(el('p', 'crf-sec', X.apartHead));
    const ap = picks(b, 'apart', X.apart, 0, (i) =>
      this.act(() => {
        this.apTo = i;
        this.sync();
      }, true)
    );
    this.ui = { parts, ap, seen, ask };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sel = this.bad = -1;
    this.seen.clear();
    this.q = 0;
    this.apTo = 0;
    this.t = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.parts.set(this.sel);
    u.parts.buttons.forEach((b, i) => {
      b.classList.toggle('bad', i === this.bad);
      b.classList.toggle('good', this.easy ? this.seen.has(i) && i !== this.sel : X.askList.slice(0, this.q).includes(i));
    });
    u.ap.set(this.apTo);
    show(u.seen.root, this.easy);
    show(u.ask, !this.easy && this.q < X.askList.length);
    u.seen.set(this.seen.size / 8, fill(X.count, { 수: this.seen.size }), 'rgba(63,154,132,.8)');
    if (this.q < X.askList.length) setText(u.ask, fill(X.ask, { 일: X.parts[X.askList[this.q]!]!.does }));
  }
  private pick(i: number): void {
    const part = X.parts[i]!;
    this.t = 0;
    if (this.apTo) this.apTo = 0;
    if (this.easy) {
      this.sel = i;
      this.seen.add(i);
      this.sync();
      const text = `${part.name} — ${part.does}`;
      if (this.seen.size === 8 && !this.done) this.finish(`${text} ${X.ok}`);
      else this.res?.set('info', text);
      return;
    }
    const want = X.askList[this.q]!;
    this.sel = i;
    if (i !== want) {
      this.bad = i;
      this.sync();
      this.res?.set('bad', fill(X.wrong, { 이름: part.name, 일: `${part.name}: ${part.does}` }));
      return;
    }
    this.bad = -1;
    this.q++;
    this.sync();
    const text = fill(X.right, { 이름: part.name, 수: this.q });
    if (this.q === X.askList.length) this.finish(`${text} ${X.okN}`);
    else this.res?.set('info', text);
  }
  protected demoSteps(): [number, () => void][] {
    const list = this.easy ? X.parts.map((_, i) => i) : X.askList;
    const s: [number, () => void][] = list.map((i, k) => [0.5 + k * 3, () => this.pick(i)]);
    const t = 0.5 + list.length * 3;
    for (let i = 1; i <= 5; i++)
      s.push([
        t + i * 1.3,
        () => {
          this.sel = -1;
          this.apTo = i % 5;
          this.sync();
          // 다 떼었다가 다시 붙인 마지막 걸음에서야 시범이 끝난다
          this.res?.set('info', i === 5 ? UI.demoEnd : `${X.apartHead}: ${X.apart[i]!}`);
        }
      ]);
    return s;
  }

  tick(dt: number, _t: number): void {
    const p: LoomPose = { ...REST };
    if (!this.open) {
      // 진열: 두 틈으로 번갈아 짜는 모습(여섯 줄까지 짜고 다시)
      this.idle = (this.idle + dt) % 30;
      const n = Math.floor(this.idle / 5);
      const q = this.idle % 5;
      const side = n % 2 ? -1 : 1;
      const rows: Shed[] = Array.from({ length: n }, (_, i) => (i % 2 ? 'B' : 'A'));
      const was = n % 2 ? 1 : 0;
      p.foot = was + (1 - 2 * was) * smooth(0, 1.1, q);
      p.side = side as 1 | -1;
      p.rows = rows;
      if (q > 1.4 && q < 2.9) p.fly = smooth(1.4, 2.9, q);
      if (q >= 2.9) {
        p.side = -side as 1 | -1;
        p.loose = n % 2 ? 'B' : 'A';
      }
      p.beat = smooth(3.3, 3.8, q) - smooth(4.0, 4.6, q);
      if (q > 3.9) {
        p.rows = [...rows, p.loose!];
        p.loose = null;
      }
    } else if (this.sel >= 0) {
      this.t += dt;
      const k = X.parts[this.sel]!.key;
      const c = this.t % 3.2;
      const wave = smooth(0.2, 1, c) - smooth(1.8, 2.6, c);
      if (k === 'ingah' || k === 'yongdu' || k === 'shoe' || k === 'big') p.foot = wave;
      else if (k === 'badi') p.beat = wave;
      else if (k === 'buk') {
        p.foot = 1;
        p.fly = clamp01(smooth(0.2, 1.3, c) - smooth(1.8, 2.9, c));
      }
    }
    const to = this.open ? this.apTo : 0;
    const step = dt * 2.2;
    const was = this.ap;
    this.ap = Math.abs(to - this.ap) <= step ? to : this.ap + Math.sign(to - this.ap) * step;
    if (was > 0 && this.ap === 0) this.loom.whole();
    this.loom.set(p);
    if (this.ap > 0) this.loom.apart(this.ap);
    const on = this.open && this.sel >= 0 && this.ap < 0.03;
    this.arrow.group.visible = on;
    if (on) {
      const a = this.loom.at(X.parts[this.sel]!.key);
      // 베틀 좌표 → 받침 좌표(옆면이 앞을 보게 돌아 있다)
      const v = new THREE.Vector3(...a).multiplyScalar(K).applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2).add(this.box.position);
      v.z += 0.015;
      const from = v.clone().add(new THREE.Vector3(-0.1, 0.17, 0.2));
      this.arrow.set(from, v);
    }
  }
}

export function buildLoomParts(f: Frame): Part {
  const l = new LoomLab(f);
  l.mount({ dist: 2.45, h: 0.75, look: 0.56, notes: X.notes, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
