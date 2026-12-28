// space-nuri-table 나로호에서 누리호까지 — 같은 비율로 줄인 두 발사체(47.2 m → 1.5 m, 33.5 m → 1.06 m)와 발사 순서 맞추기.
// 카드 여섯 장(1단 연소 · 1단 분리 · 2단 연소 · 덮개 분리 · 3단 연소 · 위성 분리)을 차례로 누르면 누리호 모형이 그대로 움직인다.
// 로켓은 제자리에 있고 떼어 낸 단이 아래로 멀어진다(로켓과 함께 올라가며 보는 모습). 2단은 3단 엔진 카드에서 함께 뗀다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease, el, photoStand } from '../common';
import { NURI, X_NURI as X } from '../data';
import { DEV, Lab, setText, type Frame } from '../kit';
import { COL, box, cylY, join, lathe, paint, type V2 } from '../mech';
import { flame, satG, stageG } from '../props';

const K = 1.5 / 47.2;
const NX = 0.28;
const AX = -0.72;
const Z0 = 0.05;
/** 누리호 모형: 반지름과 각 단의 아래 끝 높이 */
const R1 = (3.5 / 2) * K * 1.12;
const R2 = R1 * 0.8;
const R3 = R1 * 0.78;
const FOOT = 0.1;
const S1 = FOOT;
const S2 = S1 + 0.68;
const S3 = S2 + 0.36;
const CAP = S3 + 0.2;
const TIP = FOOT + 1.5;
/** 카드 화면 차례 → 순서 번호 */
const ORDER = [3, 0, 5, 2, 1, 4];
/** 카드마다 움직이는 시간(초) */
const DUR = [1.8, 1.8, 1.6, 1.8, 2.2, 2.0];

class NuriLab extends Lab {
  private s1 = new THREE.Group();
  private s2 = new THREE.Group();
  private s3 = new THREE.Group();
  private caps: THREE.Mesh[] = [];
  private sat: THREE.Mesh;
  private flames: THREE.Mesh[] = [];
  private tags: THREE.Mesh[] = [];
  private satTag: THREE.Mesh;
  /** 지금까지 놓은 수 */
  private n = 0;
  /** 마지막 카드가 시작된 뒤 흐른 시간 */
  private t = 0;
  private idle = 0;
  /** 단마다 떨어져 나간 정도(0~1) */
  private off = { s1: 0, s2: 0, cap: 0, sat: 0 };
  private ui: { cards: HTMLButtonElement[]; order: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, NURI, X);
    const { c } = f;
    const V = (l: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(l), c.M.vc);
      m.castShadow = true;
      return m;
    };
    // 발사대(그림 꼴): 바닥판·불길 구멍 테·뒤쪽 탑
    const g: THREE.BufferGeometry[] = [paint(cylY(0.2, 0.03, NX, 0.015, Z0, 40), COL.dark), paint(cylY(0.2, 0.03, AX, 0.015, Z0, 40), COL.dark)];
    for (const x of [NX, AX]) for (const s of [-1, 1]) g.push(paint(box(0.02, FOOT - 0.03, 0.02, x + s * 0.075, (FOOT + 0.03) / 2, Z0 - 0.02), COL.steel));
    // 뒤쪽 기둥(두 로켓을 붙들지 않고 높이만 견주는 자): 10 m 마다 눈금
    g.push(paint(box(0.02, 1.62, 0.02, -0.22, 0.81, -0.3), COL.steel));
    for (let i = 0; i <= 5; i++) g.push(paint(box(0.11, 0.01, 0.022, -0.22, FOOT + i * 10 * K, -0.298), COL.gold));
    // 나로호: 붉은 띠의 1단 + 가는 2단 + 덮개(33.5 m)
    const ra = R1 * 0.86;
    const HN = 33.5 * K;
    g.push(...stageG(ra, HN * 0.74, 1, COL.white, COL.red).map((q) => q.translate(AX, FOOT, Z0)));
    g.push(paint(cylY(ra * 0.92, HN * 0.05, AX, FOOT + HN * 0.765, Z0, 32), COL.dark));
    g.push(paint(lathe([[0.0001, HN * 0.21], [ra * 0.3, HN * 0.195], [ra * 0.7, HN * 0.14], [ra * 0.92, HN * 0.07], [ra * 0.92, 0]].reverse() as V2[], 32).translate(AX, FOOT + HN * 0.79, Z0), COL.white));
    f.solid(join(g)).castShadow = true;
    // 누리호 1단(엔진 넷)·2단(하나)·3단(하나)
    this.s1.add(V([...stageG(R1, S2 - S1 - 0.03, 4, COL.white, COL.blue), paint(lathe([[R1, 0], [R2, 0.03]], 36).translate(0, S2 - S1 - 0.03, 0), COL.dark)]));
    this.s2.add(V(stageG(R2, S3 - S2 - 0.012, 1, COL.white, COL.blue)));
    this.s3.add(V([...stageG(R3, CAP - S3, 1, COL.white, COL.blue), paint(cylY(R3 * 0.5, 0.02, 0, CAP - S3 + 0.01, 0, 20), COL.dark)]));
    this.s1.position.set(NX, S1, Z0);
    this.s2.position.set(NX, S2, Z0);
    this.s3.position.set(NX, S3, Z0);
    f.g.add(this.s1, this.s2, this.s3);
    // 덮개: 앞뒤가 아니라 왼쪽·오른쪽 두 짝
    const prof: V2[] = [[R3 * 1.04, 0], [R3 * 1.04, 0.13], [R3 * 0.82, 0.19], [R3 * 0.45, 0.235], [0.0001, TIP - CAP]];
    const inn: V2[] = prof.map(([a, b]) => [Math.max(0.0001, a - 0.004), Math.max(0, b - 0.004)] as V2).reverse();
    for (const s of [0, 1]) {
      const m = V([paint(lathe([...prof, ...inn], 24, s ? 0 : Math.PI, Math.PI), COL.white)]);
      m.position.set(NX, CAP, Z0);
      f.g.add(m);
      this.caps.push(m);
    }
    this.sat = V(satG(0.034).map((q) => q.scale(0.62, 1, 1)));
    f.g.add(this.sat);
    // 불꽃: 1단 넷은 한 묶음, 2단, 3단
    for (const [p, r, len, n] of [[this.s1, R1 * 0.3, 0.26, 4], [this.s2, R2 * 0.42, 0.24, 1], [this.s3, R3 * 0.36, 0.2, 1]] as [THREE.Group, number, number, number][])
      for (let i = 0; i < n; i++) {
        const m = flame(c, p, r, len);
        const a = (i / n) * Math.PI * 2 + Math.PI / 4;
        const d = n > 1 ? R1 * 0.52 : 0;
        m.position.set(Math.cos(a) * d, n > 1 ? -R1 * 0.5 : -R2 * 0.7, Math.sin(a) * d);
        m.userData.stage = n > 1 ? 0 : p === this.s2 ? 1 : 2;
        this.flames.push(m);
      }
    const L = X.labels;
    const side = R1 + 0.2;
    this.tags = [f.tag(this.s1, L.s1, side, 0.33, 0.02), f.tag(this.s2, L.s2, side, 0.17, 0.02), f.tag(this.s3, L.s3, side, 0.1, 0.02), f.tag(f.g, L.cap, NX + side - 0.04, CAP + 0.14, Z0 + 0.02)];
    this.satTag = f.tag(f.g, L.sat, 0, 0, 0);
    f.label(L.nuri, NX, 0.055, Z0 + 0.24);
    f.label(L.naro, AX, 0.055, Z0 + 0.24);
    DEV.report[NURI.id] = () => ({ n: this.n, t: this.t, off: this.off, 불: this.flames.map((m) => m.visible), 길이: { 누리호: (TIP - FOOT) / K, 나로호: HN / K }, 위성: this.sat.position.toArray(), result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const row = el('div', 'spc-pick');
    const cards = ORDER.map((i) => {
      const q = document.createElement('button');
      q.type = 'button';
      q.dataset.k = `card${i}`;
      q.textContent = X.cards[i]!;
      q.addEventListener('click', () => this.act(() => this.put(i)));
      row.appendChild(q);
      return q;
    });
    b.appendChild(row);
    const order = el('p', 'spc-count');
    b.appendChild(order);
    this.ui = { cards, order };
  }
  protected extra(p: ExpPanel): void {
    for (const t of [X.t1, X.t2, X.t3]) {
      const tb = el('table', 'spc-table');
      tb.appendChild(el('caption', '', t.cap));
      const line = (cells: readonly string[], head: boolean): void => {
        const tr = el('tr');
        cells.forEach((q, i) => tr.appendChild(el(head || i === 0 ? 'th' : 'td', '', q)));
        tb.appendChild(tr);
      };
      line(t.head, true);
      for (const r of t.rows) line(r, false);
      p.body.appendChild(tb);
    }
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cards.forEach((q, k) => {
      const i = ORDER[k]!;
      const placed = i < this.n || (this.easy && i === 5);
      q.classList.toggle('done', placed);
      q.disabled = placed && !this.showing; // 시범이 놓은 카드도 눌러서 시범을 멈출 수 있게
    });
    const list = X.cards.slice(0, this.n).map((q, i) => `${i + 1} ${q}`);
    const tail = this.easy && this.n < 6 ? ` … 6 ${X.cards[5]!}` : '';
    setText(u.order, `${X.order}: ${list.length ? list.join(' → ') : X.none}${tail}`);
  }
  protected reset(): void {
    this.n = this.easy && this.open ? 1 : 0;
    this.t = 9;
    this.off = { s1: 0, s2: 0, cap: 0, sat: 0 };
    this.idle = 0;
    this.sync();
    if (this.n === 1) this.res?.set('info', X.next[0]!);
  }
  protected closed(): void {
    this.ui = null;
  }
  private get busy(): boolean {
    return this.n > 0 && this.t < DUR[this.n - 1]!;
  }
  private put(i: number): void {
    if (this.busy) {
      this.res?.set('info', X.busy);
      return;
    }
    const want = this.n;
    if (i !== want) {
      this.res?.set('bad', want === 0 ? (i === 1 ? X.why[1]! : X.why2first) : want === 3 && i === 4 ? X.why4cover : want === 4 && i === 5 ? X.why5burn : X.why[i]!);
      return;
    }
    this.next();
  }
  private next(): void {
    this.n++;
    this.t = 0;
    this.res?.set('info', X.next[this.n - 1]!);
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    for (let i = this.n; i < 6; i++) out.push([0.6 + (i - this.n) * 2.8, () => this.n < 6 && this.next()]);
    return out;
  }
  tick(dt: number, time: number): void {
    const was = this.t;
    this.t += dt;
    if (!this.open) {
      // 진열: 13초마다 여섯 차례를 되풀이
      this.idle += dt;
      if (this.n < 6 ? this.idle > 2.4 : this.idle > 5) {
        this.idle = 0;
        if (this.n === 6) {
          this.n = 0;
          this.off = { s1: 0, s2: 0, cap: 0, sat: 0 };
        } else {
          this.n++;
          this.t = 0;
        }
      }
    } else {
      if (this.easy && this.n === 5 && was < DUR[4]! && this.t >= DUR[4]!) this.next(); // 쉬움: 마지막 일은 놓여 있다
      if (this.n === 6 && was < DUR[5]! && this.t >= DUR[5]!) this.finish(X.ok);
    }
    const n = this.n;
    const o = this.off;
    const go = (on: boolean, v: number, k: number): number => (on ? ease(v, 1, dt, k) : v);
    o.s1 = go(n >= 2, o.s1, 1.5);
    o.s2 = go(n >= 5, o.s2, 1.5);
    o.cap = go(n >= 4, o.cap, 1.6);
    o.sat = go(n >= 6, o.sat, 1.6);
    // 떼어 낸 1단은 왼쪽 아래로 비켜나 받침 뒤에 눕고, 2단은 오른쪽 아래로
    this.s1.position.set(NX - 0.44 * o.s1, S1 + 0.02 * Math.sin(o.s1 * Math.PI), Z0 - 0.3 * o.s1);
    this.s1.rotation.z = 0.12 * o.s1;
    this.s2.position.set(NX + 0.56 * o.s2, S2 - 0.42 * o.s2, Z0 - 0.12 * o.s2);
    this.s2.rotation.z = -0.35 * o.s2;
    this.caps.forEach((m, i) => {
      const s = i ? 1 : -1;
      m.position.set(NX + s * 0.36 * o.cap, CAP - 0.05 * o.cap, Z0);
      m.rotation.z = -s * 0.5 * o.cap;
    });
    const y = CAP + 0.055 + o.sat * 0.3;
    this.sat.position.set(NX + o.sat * 0.02, y, Z0);
    // 펼치기: 덮개 안에서는 전지판을 접고 있다가 떨어져 나온 뒤 편다
    this.sat.scale.set(0.5 + 1.1 * clamp01(o.sat * 1.4 - 0.4), 1, 1);
    this.sat.rotation.y = o.sat * time * 0.5;
    const lit = n === 1 ? 0 : n === 3 || n === 4 ? 1 : n === 5 && (this.t > 0.7 || o.s2 > 0.6) ? 2 : -1;
    this.flames.forEach((m, i) => {
      m.visible = m.userData.stage === lit;
      m.scale.y = 0.85 + 0.25 * Math.sin(time * 40 + i * 1.7);
    });
    this.tags[3]!.visible = o.cap < 0.05;
    this.satTag.visible = o.cap > 0.8;
    this.satTag.position.set(NX, y + 0.085, Z0 + 0.03);
  }
}

export function buildNuri(f: Frame): Part {
  const l = new NuriLab(f);
  l.mount({ dist: 2.6, h: 0.85, look: 0.86, lookX: 0, notes: X.notes, bubbleY: 2.65 });
  photoStand(f.c, f.slot, 0, { lx: 1.95, lz: -0.7, y: 1.4, width: 1.05, index: 1 });
  photoStand(f.c, f.slot, 0, { lx: -1.75, lz: -0.7, y: 1.45, width: 0.72, index: 0 });
  return { update: (dt, t) => l.update(dt, t) };
}
