// space-people 사람이 우주로, 우주 정거장 — 지구 둘레를 도는 정거장 모형과 해 차례 카드 다섯 장.
// 정거장 몸통은 늘 지구를 향해 함께 돌고, 태양 전지판은 해 쪽(왼쪽)을 보도록 되돌려 돈다(뼈대가 도는 면에 수직이라 뼈대를 축으로 돌 수 있다).
// 지구 그림자에 들면 전지판이 어두워진다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el } from '../common';
import { PEOPLE, X_PEOPLE as X, fill } from '../data';
import { Asker, DEV, Lab, addRow, setText, show, type Frame } from '../kit';
import { COL, ball, box, cylX, cylY, cylZ, join, paint, TAU } from '../mech';
import { globe } from '../props';

const ER = 0.36;
const EY = 0.62;
/** 도는 길 반지름(지구 가운데에서) */
const EO = 0.78;
const LAP = 12;
/** 도는 면: 바로 앞에서 보되 조금 위에서 내려다본 꼴로 기울인다 */
const TILT = 0.5;

class PeopleLab extends Lab {
  private pivot = new THREE.Group();
  private station = new THREE.Group();
  private wings = new THREE.Group();
  private wingM: THREE.MeshStandardMaterial;
  private earth: THREE.Group;
  private tags: THREE.Mesh[] = [];
  private a = 0.4;
  private order: number[] = [];
  private spin = -1;
  private asked = false;
  private ui: { cards: { b: HTMLButtonElement; year: HTMLElement }[]; list: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, PEOPLE, X);
    const { c } = f;
    f.solid(join([paint(cylY(0.24, 0.03, 0, 0.015, -0.05, 40), COL.dark), paint(cylY(0.026, EY - ER + 0.04, 0, (EY - ER + 0.04) / 2, -0.05, 18), COL.steel)]));
    this.earth = globe(c, ER, 56);
    this.earth.position.set(0, EY, -0.05);
    f.g.add(this.earth);
    // 도는 면 묶음: 그 안의 y 축 = 도는 축
    this.pivot.position.set(0, EY, -0.05);
    this.pivot.rotation.x = TILT;
    f.g.add(this.pivot);
    this.pivot.add(new THREE.Mesh(paint(new THREE.TorusGeometry(EO, 0.003, 8, 110).rotateX(Math.PI / 2), COL.violet), c.M.vc));
    this.pivot.add(this.station);
    // 정거장(원점 = 가운데): x = 나아가는 쪽(모듈이 이어진 줄), y = 뼈대(도는 축과 나란함), z = 지구 반대쪽
    const s: THREE.BufferGeometry[] = [];
    for (const [x, len, r] of [[-0.13, 0.09, 0.026], [-0.035, 0.09, 0.028], [0.06, 0.09, 0.028], [0.145, 0.07, 0.024]] as const) s.push(paint(cylX(r, len, x, 0, 0, 24), COL.white), paint(cylX(r * 1.04, 0.012, x + len / 2, 0, 0, 24), COL.steel));
    s.push(paint(cylZ(0.022, 0.09, 0.015, 0, -0.06, 20), COL.cream), paint(ball(0.02, 0.015, 0, -0.108, 14), COL.dark), paint(cylZ(0.024, 0.08, 0.105, 0, 0.055, 20), COL.cream));
    s.push(paint(box(0.022, 0.62, 0.022, -0.035, 0, 0.045), COL.steel));
    for (let i = -7; i <= 7; i++) s.push(paint(box(0.028, 0.006, 0.028, -0.035, i * 0.04, 0.045), COL.dark));
    const body = new THREE.Mesh(join(s), c.M.vc);
    body.castShadow = true;
    this.station.add(body);
    // 전지판: 뼈대(y)를 축으로 돈다. 네 쌍
    this.wingM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x2a3f9a, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.4 });
    const w: THREE.BufferGeometry[] = [];
    for (const y of [-0.28, -0.2, 0.2, 0.28])
      for (const k of [-1, 1]) {
        w.push(paint(box(0.17, 0.058, 0.004, k * 0.115, y, 0), 0x3c55b8), paint(box(0.17, 0.004, 0.006, k * 0.115, y, 0), COL.gold));
        for (let i = 0; i < 4; i++) w.push(paint(box(0.002, 0.058, 0.006, k * (0.05 + i * 0.043), y, 0), 0x9fb0ea));
      }
    this.wings.add(new THREE.Mesh(join(w), this.wingM));
    this.wings.position.set(-0.035, 0, 0.045);
    this.station.add(this.wings);
    // 해가 있는 쪽: 왼쪽에 노란 등과 화살표
    const sun: THREE.BufferGeometry[] = [paint(ball(0.075, -1.2, EY, -0.05, 26), 0xffd23a), paint(cylY(0.012, EY - 0.07, -1.2, (EY - 0.07) / 2, -0.05, 12), COL.dark), paint(cylY(0.08, 0.02, -1.2, 0.01, -0.05, 26), COL.dark)];
    const sm = new THREE.Mesh(join(sun), c.P.get('space:sun', () => new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffc23a, emissiveIntensity: 0.35, roughness: 0.6 })));
    f.g.add(sm);
    const L = X.labels;
    f.label(L.sun, -1.14, EY + 0.16, 0.0);
    f.label(L.earth, 0, 0.1, 0.24);
    this.tags = [f.tag(f.g, L.panel, 0, 0, 0), f.tag(f.g, L.module, 0, 0, 0)];
    DEV.report[PEOPLE.id] = () => ({ a: this.a, spin: this.spin, 전지판방향: this.sunward(), 그림자: this.dark, order: this.order, result: this.res?.kind() });
  }
  private dark = false;
  private readonly tmp = new THREE.Vector3();
  /** 전지판 면이 해 쪽(−x)을 보는 정도(1 = 똑바로) */
  private sunward(): number {
    this.wings.updateWorldMatrix(true, false);
    this.tmp.set(0, 0, 1).transformDirection(this.wings.matrixWorld);
    const s = new THREE.Vector3(-1, 0, 0).transformDirection(this.f.g.matrixWorld);
    return Math.abs(this.tmp.dot(s));
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const row = el('div', 'spc-pick');
    const cards = X.cards.map((q, i) => {
      const e = btn('', `card${i}`, () => this.act(() => this.put(i)), '');
      e.style.flex = '1 1 100%';
      const year = el('small', '', q.year);
      e.append(el('span', '', q.name), year);
      row.appendChild(e);
      return { b: e, year };
    });
    b.appendChild(row);
    const list = el('p', 'spc-count');
    b.appendChild(list);
    addRow(b, btn(X.spin, 'spin', () => this.act(() => this.turn(), true)));
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { cards, list, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cards.forEach(({ b, year }, i) => {
      const got = this.order.includes(i);
      b.disabled = got && !this.showing; // 시범이 놓은 카드도 눌러서 시범을 멈출 수 있게
      b.classList.toggle('done', got);
      show(year, this.easy || got);
    });
    setText(u.list, `${X.order}: ${this.order.length ? this.order.map((i) => X.cards[i]!.year).join(' → ') : X.none}`);
  }
  protected reset(): void {
    this.order = [];
    this.spin = -1;
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private put(i: number): void {
    const q = X.cards[i]!;
    if (this.order.includes(i)) return;
    if (q.at !== this.order.length) {
      this.res?.set('bad', X.late);
      return;
    }
    this.order.push(i);
    this.sync();
    const text = fill(X.got, { 해: q.year, 일: q.name });
    if (this.order.length < X.cards.length) this.res?.set('info', text);
    else if (this.easy) this.finish(X.ok);
    else {
      this.res?.set('info', X.ok);
      if (!this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
    }
  }
  private turn(): void {
    if (this.spin >= 0) {
      if (!this.done) this.res?.set('info', X.busy);
      return;
    }
    this.spin = 0;
    if (!this.done) this.res?.set('info', X.spinning);
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const byYear = [0, 1, 2, 3, 4].map((at) => X.cards.findIndex((q) => q.at === at));
    const out: [number, () => void][] = [[0.4, () => this.turn()]];
    byYear.forEach((i, k) => out.push([10 + k * 1.6, () => this.put(i)]));
    if (!this.easy) out.push([19.5, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    // 진열: 천천히 계속 돈다. 체험 중에는 「한 바퀴 보기」를 누를 때 조금 빨리 한 바퀴
    if (!this.open) this.a += (dt * TAU) / 40;
    else if (this.spin >= 0) {
      const step = (dt * TAU) / (LAP * 0.75);
      this.spin += step;
      this.a += step;
      if (this.spin >= TAU) {
        this.spin = -1;
        // 「돌아요」「도는 중이에요」 글이 그대로 떠 있을 때만 「돌았어요」로 바꾼다(그 사이에 나온 카드·물음의 글은 지우지 않는다)
        const now = this.res?.el.textContent;
        if (!this.done && (now === X.spinning || now === X.busy)) this.res?.set('info', X.spinDone);
      }
    }
    this.a %= TAU;
    // 앞을 지날 때 왼쪽에서 오른쪽으로(동쪽으로) 돈다
    const x = Math.sin(this.a) * EO;
    const z = Math.cos(this.a) * EO;
    this.station.position.set(x, 0, z);
    this.station.rotation.y = this.a; // z 축이 늘 지구 반대쪽 = 몸통은 지구를 따라 돈다
    this.wings.rotation.y = -this.a - Math.PI / 2; // 전지판 면은 늘 왼쪽(해)
    this.dark = x > 0 && Math.abs(z) < ER;
    this.wingM.emissiveIntensity = this.dark ? 0 : 0.6;
    this.wingM.color.setHex(this.dark ? 0x4a4f60 : 0xffffff);
    this.earth.rotation.y = 0.6;
    const cs = Math.cos(TILT);
    const sn = Math.sin(TILT);
    const y1 = EY - z * sn;
    const z1 = -0.05 + z * cs;
    const back = z < 0 && Math.abs(x) < ER + 0.25;
    this.tags[0]!.visible = this.tags[1]!.visible = !back;
    this.tags[0]!.position.set(x, y1 + 0.36, z1 + 0.05);
    this.tags[1]!.position.set(x + 0.02, y1 - 0.13, z1 + 0.16);
  }
}

export function buildPeople(f: Frame): Part {
  const l = new PeopleLab(f);
  l.mount({ dist: 2.75, h: 0.75, look: 0.62, lookX: -0.2, notes: X.notes, bubbleY: 2.45, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
