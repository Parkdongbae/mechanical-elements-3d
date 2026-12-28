// ai-use 우리 곁의 인공지능 — 작은 마을 여섯 곳(기상 관측소 · 밭 · 교차로 · 공장 · 병원 · 전화 창구). 넣는 자료 카드를 맞는 곳에 이으면 빛이 켜지고 작은 움직임이 보인다.
// 병원에는 환자나 병 이름을 두지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el } from '../common';
import { USE, X_USE as X } from '../data';
import { DEV, Lab, head, picks, setText, type Frame, type Picks } from '../kit';
import { COL, ball, box, coneY, cylX, cylY, cylZ, paint } from '../mech';
import { Dots, Rings } from '../props';

/** 기상 관측소 · 밭 · 교차로 · 공장 · 병원 · 전화 창구. 높은 건물은 뒷줄에(앞줄이 뒷줄의 이름표를 가리지 않게) */
const AT: [number, number][] = [
  [-1.2, -0.52],
  [-1.2, 0.48],
  [0, 0.48],
  [0, -0.52],
  [1.2, -0.52],
  [1.2, 0.48]
];
const N = AT.length;

class TownLab extends Lab {
  private sel = -1;
  private put = AT.map(() => false);
  private badAt = -1;
  private last = -1;
  private lamps: Dots;
  private rings: Rings;
  private rain: Dots;
  private lights: Dots;
  private cloud: THREE.Mesh;
  private leaf: THREE.Mesh;
  private masks: THREE.Mesh;
  private bubble: THREE.Mesh;
  private ui: { data: Picks; places: { b: HTMLButtonElement; sub: HTMLElement }[] } | null = null;

  constructor(f: Frame) {
    super(f, USE);
    const at = (i: number, list: THREE.BufferGeometry[]): THREE.BufferGeometry[] => list.map((g) => g.translate(AT[i]![0], 0.04, AT[i]![1]));
    const lid = (w: number, d: number, y: number, color: number): THREE.BufferGeometry => paint(box(w, 0.03, d, 0, y, 0), color);
    f.still([
      paint(box(3.7, 0.03, 2.1, 0, 0.015, 0), 0xb9cfae),
      paint(box(3.7, 0.006, 0.2, 0, 0.033, -0.02), 0x7b7f88),
      ...[-0.6, 0.6].map((x) => paint(box(0.18, 0.006, 2.1, x, 0.0335, 0), 0x7b7f88)),
      ...AT.map(([x, z]) => paint(box(0.86, 0.012, 0.74, x, 0.036, z), 0xe6e3f2)),
      // 기상 관측소: 둥근 지붕의 탑과 바람개비 기둥
      ...at(0, [paint(box(0.3, 0.26, 0.26, 0.05, 0.13, -0.08), COL.white), paint(cylY(0.05, 0.3, 0.05, 0.4, -0.08, 20), COL.steel), paint(ball(0.12, 0.05, 0.6, -0.08, 24), COL.white), paint(cylY(0.008, 0.36, -0.28, 0.18, 0.1, 8), COL.dark), paint(box(0.14, 0.03, 0.01, -0.24, 0.35, 0.1), COL.red)]),
      // 밭: 두둑과 줄지은 싹
      ...at(1, [...[-0.2, 0, 0.2].map((z) => paint(box(0.7, 0.05, 0.12, 0, 0.025, z), 0x8a5f3a)), ...[-0.2, 0, 0.2].flatMap((z) => [-0.28, -0.14, 0.14, 0.28].flatMap((x) => [paint(coneY(0.002, 0.03, 0.09, x, 0.09, z, 8), COL.green), paint(box(0.08, 0.008, 0.03, x, 0.1, z).rotateZ(0), 0x7cc46a)]))]),
      // 교차로: 엇갈린 길, 신호등 기둥, 작은 차
      ...at(2, [paint(box(0.84, 0.006, 0.24, 0, 0.006, 0), 0x5b5f68), paint(box(0.24, 0.007, 0.72, 0, 0.0065, 0), 0x5b5f68), ...[-0.3, 0.3].map((x) => paint(box(0.12, 0.012, 0.02, x, 0.012, 0), COL.white)), paint(cylY(0.012, 0.46, 0.18, 0.23, -0.18, 10), COL.dark), paint(box(0.07, 0.19, 0.05, 0.18, 0.5, -0.18), COL.black), paint(box(0.15, 0.05, 0.08, -0.24, 0.045, 0.06), COL.blue), paint(box(0.08, 0.04, 0.07, -0.25, 0.09, 0.06), 0xcfe4f4)]),
      // 공장: 톱니 지붕과 앞의 띠
      ...at(3, [paint(box(0.6, 0.26, 0.28, 0, 0.13, -0.16), 0xc9a27a), ...[-0.2, 0, 0.2].map((x) => paint(new THREE.CylinderGeometry(0.115, 0.115, 0.28, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(x, 0.29, -0.16), COL.rose)), paint(cylY(0.03, 0.26, 0.25, 0.42, -0.2, 14), COL.steel), paint(box(0.74, 0.06, 0.16, 0, 0.05, 0.18), COL.dark), ...[-0.36, 0.36].map((x) => paint(cylZ(0.035, 0.16, x, 0.05, 0.18, 16), COL.steel)), paint(box(0.03, 0.24, 0.03, 0.1, 0.12, 0.05), COL.steel), paint(box(0.06, 0.05, 0.12, 0.1, 0.26, 0.09), COL.black)]),
      // 병원: 흰 건물과 초록 띠, 화면 하나
      ...at(4, [paint(box(0.56, 0.4, 0.28, 0, 0.2, -0.12), COL.white), lid(0.6, 0.32, 0.41, COL.teal).translate(0, 0, -0.12), ...[-0.18, 0, 0.18].flatMap((x) => [0.14, 0.29].map((y) => paint(box(0.1, 0.08, 0.01, x, y, 0.025), 0x9fcbe0))), paint(box(0.03, 0.12, 0.03, -0.2, 0.06, 0.24), COL.dark), paint(box(0.18, 0.13, 0.015, -0.2, 0.18, 0.24), COL.black)]),
      // 전화 창구: 책상과 전화기
      ...at(5, [paint(box(0.56, 0.2, 0.22, 0, 0.1, 0.02), COL.wood), paint(box(0.62, 0.02, 0.28, 0, 0.21, 0.02), COL.woodDark), paint(box(0.2, 0.05, 0.15, -0.12, 0.245, 0.04), COL.navy), paint(cylX(0.022, 0.2, -0.12, 0.3, 0.04, 14), COL.navy), ...[-1, 1].map((s) => paint(ball(0.032, -0.12 + s * 0.1, 0.295, 0.04, 14), COL.navy)), paint(box(0.2, 0.14, 0.02, 0.16, 0.3, -0.02), COL.black), paint(box(0.03, 0.05, 0.03, 0.16, 0.235, -0.02), COL.steel)])
    ]);
    X.places.forEach((t, i) => f.label(t, AT[i]![0], 0.09, AT[i]![1] + 0.41));
    this.lamps = new Dots(f.g, N, 0.035, 0x7a7f8a);
    this.rings = new Rings(f.g, N);
    const [cx, cz] = AT[0]!;
    this.cloud = f.solid([paint(ball(0.09, -0.09, 0, 0, 16), 0xc6d2e0), paint(ball(0.12, 0.02, 0.03, 0, 18), 0xdbe4ee), paint(ball(0.08, 0.13, 0, 0, 16), 0xc6d2e0)], cx - 0.24, 0.72, cz + 0.12);
    this.rain = new Dots(f.g, 12, 0.012, 0x2f7fc4, true, 8);
    this.leaf = f.solid([paint(new THREE.SphereGeometry(0.1, 16, 10).scale(1.4, 0.12, 0.8), 0x59b04a), paint(box(0.27, 0.01, 0.008, 0, 0.012, 0), 0xdff0c8), paint(box(0.08, 0.008, 0.012, -0.17, 0, 0), 0x3f8a34)], AT[1]![0], 0.34, AT[1]![1]);
    this.lights = new Dots(f.g, 3, 0.02, 0x3a3d44, true, 12);
    this.masks = f.solid([-0.28, -0.1, 0.08, 0.26].map((x) => paint(box(0.11, 0.014, 0.08, x, 0, 0), COL.white)), AT[3]![0], 0.128, AT[3]![1] + 0.18);
    this.bubble = f.solid([paint(box(0.3, 0.15, 0.02, 0, 0, 0), COL.white), paint(new THREE.ConeGeometry(0.035, 0.07, 4).rotateX(Math.PI).translate(-0.08, -0.105, 0), COL.white), ...[0.035, 0, -0.035].map((y, i) => paint(box(0.22 - i * 0.04, 0.014, 0.024, -i * 0.02, y, 0), COL.violet))], AT[5]![0] + 0.02, 0.56, AT[5]![1]);
    DEV.report[USE.id] = () => ({ sel: this.sel, put: this.put, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    const row = el('div');
    b.appendChild(row);
    const data = picks(row, 'data', X.data, (i) => this.act(() => this.take(i)), '45%');
    for (const i of X.dataMix) data.row.appendChild(data.buttons[i]!);
    head(b, X.placeHead);
    const grid = el('div', 'aih-bins');
    b.appendChild(grid);
    const places = X.places.map((t, i) => {
      const q = btn('', `place${i}`, () => this.act(() => this.drop(i)), '');
      const sub = el('small');
      q.append(el('span', '', t), sub);
      grid.appendChild(q);
      return { b: q, sub };
    });
    this.ui = { data, places };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sel = -1;
    this.put = AT.map(() => !this.open);
    this.badAt = this.last = -1;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.data.set(this.sel, this.put);
    u.places.forEach((q, i) => {
      q.b.className = this.put[i] ? 'good' : i === this.badAt ? 'bad' : this.sel >= 0 ? 'ready' : '';
      setText(q.sub, this.put[i] ? `${X.data[i]!} → ${X.outs[i]!}` : this.easy ? `나오는 답: ${X.outs[i]!}` : '');
    });
  }
  private take(i: number): void {
    this.badAt = -1;
    if (this.put[i]) return void this.res?.set('info', X.used);
    this.sel = i;
    this.res?.set('info', X.picked(X.data[i]!));
  }
  private drop(i: number): void {
    this.badAt = -1;
    if (this.put[i]) return void this.res?.set('info', X.filled);
    if (this.sel < 0) return void this.res?.set('info', X.first);
    if (this.sel !== i) {
      this.badAt = i;
      return void this.res?.set('bad', `${X.wrong[this.sel]!} ${X.seek}`);
    }
    this.put[i] = true;
    this.last = i;
    this.sel = -1;
    if (this.put.every(Boolean)) this.finish(`${X.facts[i]!} ${X.ok}`);
    else this.res?.set('info', X.facts[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.take(1)],
      [2.8, () => this.drop(1)],
      [7.4, () => this.take(4)],
      [9.6, () => this.drop(4)],
      [14, () => undefined]
    ];
  }
  tick(_dt: number, t: number): void {
    AT.forEach(([x, z], i) => {
      this.lamps.put(i, x + 0.36, 0.09, z - 0.3, 1, this.put[i] ? 0xffd84a : 0x7a7f8a);
      if (i === this.last && this.open) this.rings.put(i, x, 0.05, z, 0.34, 0xf2c230);
      else this.rings.hide(i);
    });
    // 이은 곳에만 작은 움직임: 비구름 · 잎 · 신호등 · 띠 · (병원은 등불) · 말풍선
    const [cx, cz] = AT[0]!;
    this.cloud.visible = this.put[0]!;
    this.cloud.position.x = cx - 0.24 + Math.sin(t * 0.7) * 0.05;
    for (let i = 0; i < 12; i++) {
      const k = (t * 0.9 + i * 0.37) % 1;
      if (this.put[0]) this.rain.put(i, this.cloud.position.x - 0.12 + (i % 4) * 0.09, 0.66 - k * 0.6, cz + 0.06 + (i % 3) * 0.06, 1);
      else this.rain.hide(i);
    }
    this.leaf.visible = this.put[1]!;
    this.leaf.rotation.set(0.5, t * 0.8, Math.sin(t * 1.4) * 0.15);
    const phase = Math.floor(t / 1.4) % 3;
    [0xf04a30, 0xf2c230, 0x35c860].forEach((c, i) => this.lights.put(i, AT[2]![0] + 0.18, 0.6 - i * 0.055, AT[2]![1] - 0.15, 1, this.put[2] && [2, 1, 0][phase] === i ? c : 0x3a3d44));
    this.masks.visible = this.put[3]!;
    this.masks.position.x = AT[3]![0] - 0.06 + ((t * 0.12) % 0.18);
    this.bubble.visible = this.put[5]!;
    this.bubble.position.y = 0.56 + Math.sin(t * 2) * 0.015;
    for (const h of [this.lamps, this.rings, this.rain, this.lights]) h.flush();
  }
}

export function buildTown(f: Frame): Part {
  const lab = new TownLab(f);
  lab.mount({ dist: 3.0, h: 2.1, look: 0.16, notes: X.notes, bubbleY: 2.0 });
  return { update: (dt, t) => lab.update(dt, t) };
}
