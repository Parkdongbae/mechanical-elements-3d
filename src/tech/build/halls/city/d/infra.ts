// city-infra-map 도시 기반 시설 지도 — 강 → 정수장 → 정수지 → 배수지 → 집 → 하수관 → 처리장 → 강. 일곱 곳을 차례로 이어 물의 고리를 만들고,
// 걸러 낸 것 셋의 쓰임을 나눈다. 강은 뒤에서 앞으로 흐르고, 물을 얻는 곳은 위쪽(뒤), 처리한 물을 내보내는 곳은 아래쪽(앞).
// 「땅 밑 보기」는 땅의 겉을 걷어 관을 보인다. 건물은 흙기둥 위에 서 있어 뜨지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, type Part } from '../common';
import { INFRA } from '../data';
import { DEV, Lab, Order, Sorter, addRow, setText, show, type Frame, type Step } from '../kit';
import { X_INFRA as X } from '../labs';
import { Beads, COL, box, cylX, cylY, houseG, join, paint, pipeG, slab, type V3 } from '../mech';

const BACK = 0.24; // 뒤쪽 땅 윗면
const FRONT = 0.18;
/** 지도는 위에서 내려다보므로 이름표를 위로 젖힌다 */
const TILT = 0.7;
const RAW = new THREE.Color(COL.raw);
const CLEAN = new THREE.Color(0x7ff0e2);
const DIRTY = new THREE.Color(0xc79a68);
const HILL: V3 = [0.12, 0.66, -0.42];
/** 다음 곳까지 가는 길(카드 차례) */
const LEGS: V3[][] = [
  [[-1.62, 0.1, -0.5], [-1.1, 0.1, -0.4]],
  [[-1.1, 0.1, -0.4], [-0.52, 0.1, -0.4]],
  [[-0.52, 0.1, -0.4], [-0.28, 0.1, -0.36], [0.02, HILL[1] + 0.03, -0.3]],
  [[0.2, HILL[1] + 0.03, -0.3], [0.62, 0.13, -0.26], [1.18, 0.13, -0.26]],
  [[1.18, 0.13, -0.14], [1.18, 0.12, 0.2], [0.94, 0.11, 0.36]],
  [[0.94, 0.11, 0.36], [0.1, 0.08, 0.36]],
  [[-0.24, 0.08, 0.36], [-1.2, 0.065, 0.42], [-1.62, 0.06, 0.5]]
];
const LEG_C = [RAW, CLEAN, CLEAN, CLEAN, DIRTY, DIRTY, CLEAN];

class InfraLab extends Lab {
  private dig = false;
  private top: THREE.Mesh;
  private beads: Beads;
  private pipes: THREE.Mesh[];
  private goods: THREE.Mesh[];
  private put = X.cards.map(() => false);
  private sel = -1;
  private order: Order | null = null;
  private sorter: Sorter | null = null;
  private digBtn: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, INFRA, X);
    const g: THREE.BufferGeometry[] = [paint(box(3.8, 0.03, 1.56, 0, 0.015, 0), COL.soilDark)];
    // 강(왼쪽 끝)
    g.push(paint(box(0.46, 0.02, 1.56, -1.67, 0.05, 0), COL.water));
    // 흙기둥: 땅 겉을 걷어도 건물이 서 있는 자리
    const post = (x: number, z: number, w: number, d: number, h: number): void => void g.push(paint(box(w, h - 0.03, d, x, h / 2 + 0.013, z), COL.soil));
    post(-1.1, -0.44, 0.44, 0.34, BACK);
    post(-0.52, -0.44, 0.34, 0.32, BACK);
    post(1.24, -0.32, 0.5, 0.4, BACK);
    post(-0.06, 0.4, 0.66, 0.34, FRONT);
    // 정수장 · 정수지 · 집 · 하수 처리장
    const B = BACK;
    g.push(paint(box(0.44, 0.07, 0.2, -1.1, B + 0.035, -0.36), COL.concrete), ...[-0.13, 0, 0.13].map((x) => paint(box(0.1, 0.008, 0.16, -1.1 + x, B + 0.072, -0.36), COL.clean)), paint(box(0.36, 0.18, 0.12, -1.1, B + 0.09, -0.53), COL.plaster), paint(box(0.4, 0.025, 0.16, -1.1, B + 0.19, -0.53), COL.roof));
    g.push(paint(cylY(0.13, 0.12, -0.52, B + 0.06, -0.44, 24), COL.concrete), paint(cylY(0.11, 0.01, -0.52, B + 0.121, -0.44, 24), COL.clean));
    g.push(...houseG(1.12, B, -0.32, 0.2, 0.2, 0.22), ...houseG(1.38, B, -0.36, 0.2, 0.3, 0.22, 0xe8d9c8));
    g.push(paint(box(0.64, 0.06, 0.3, -0.06, FRONT + 0.03, 0.42), COL.concreteDark), ...[-0.2, 0, 0.2].map((x, i) => paint(cylY(0.085, 0.012, -0.06 + x, FRONT + 0.062, 0.42, 20), [COL.sewage, 0x7f9a72, COL.clean][i]!)));
    // 배수지와 언덕(언덕은 늘 서 있다)
    g.push(paint(slab([[-0.36, 0.03], [0.62, 0.03], [0.34, HILL[1] - 0.02], [-0.1, HILL[1] - 0.02]], 0.56, -0.44), 0x8fb27a), paint(cylY(0.15, 0.13, HILL[0], HILL[1] + 0.045, HILL[2], 26), COL.concrete), paint(cylY(0.13, 0.01, HILL[0], HILL[1] + 0.112, HILL[2], 26), COL.clean));
    // 펌프(언덕 아래)와 강으로 내보내는 관 끝
    g.push(paint(cylX(0.045, 0.12, -0.3, BACK + 0.05, -0.1, 14), 0x4d8a7e), paint(box(0.16, 0.03, 0.12, -0.3, BACK + 0.0, -0.1), COL.iron), paint(box(0.1, BACK - 0.03, 0.12, -0.3, BACK / 2 + 0.013, -0.1), COL.soil), paint(box(0.08, 0.16, 0.2, -1.4, 0.11, 0.47), COL.concrete));
    f.still(join(g));
    // 땅의 겉(걷을 수 있다): 뒤쪽 높은 땅과 앞쪽 낮은 땅
    this.top = f.solid(
      join([
        paint(box(3.32, BACK - 0.03, 0.74, 0.23, BACK / 2 + 0.013, -0.4), COL.grass),
        paint(box(3.32, FRONT - 0.03, 0.74, 0.23, FRONT / 2 + 0.013, 0.4), 0x8fb884),
        paint(slab([[-0.37, 0.036], [-0.37, FRONT - 0.002], [0.37, BACK - 0.002], [0.37, 0.036]], 3.32).rotateY(Math.PI / 2).scale(1, 1, 0.16).translate(0.23, 0, 0), 0x86b57b),
        // 길과 하수관 뚜껑
        paint(box(2.0, 0.006, 0.13, 0.72, FRONT + 0.003, 0.66), COL.asphalt),
        paint(cylY(0.045, 0.012, 0.94, FRONT + 0.004, 0.36, 18), COL.iron)
      ])
    );
    const R = [0.026, 0.026, 0.024, 0.024, 0.042, 0.042, 0.036];
    const col = [COL.raw, 0x2f9d92, 0x2f9d92, 0x2f9d92, COL.sewage, COL.sewage, 0x2f9d92];
    this.pipes = LEGS.map((p, i) => f.solid(join(pipeG(p.map(([x, y, z]): V3 => [x, y - 0.03, z]), R[i]!, col[i]!))));
    this.beads = new Beads(150, f.c.M.rod, [0, 0.3, 0], 2.2, 0.018);
    f.g.add(this.beads.mesh);
    const at: V3[] = [[-1.67, 0.17, 0.0], [-1.1, 0.53, -0.4], [-0.56, 0.46, -0.3], [HILL[0], 0.9, -0.3], [1.26, 0.8, -0.2], [-0.06, 0.34, 0.58], [-1.3, 0.3, 0.6]];
    X.tags.forEach((s, i) => f.label(s, ...at[i]!, TILT));
    // 걸러 낸 것(카드 차례: 메탄가스·찌꺼기·인)
    const where: V3[] = [[0.42, FRONT, 0.5], [-0.82, BACK, -0.2], [1.02, FRONT, 0.52]];
    this.goods = X.cards.map((q, i) => {
      const [x, y, z] = where[i]!;
      const m = f.solid(join([paint(i ? box(0.1, 0.07, 0.1, x, y + 0.035, z) : cylY(0.05, 0.12, x, y + 0.06, z, 16), [0xf0b24a, 0xa98258, 0x9ac06a][i]!)]));
      f.tags(m, [[`${q.name} → ${X.bins[q.bin]![0]}`, x, y + [0.17, 0.12, 0.12][i]!, z + 0.06]], 0.05, TILT);
      return m;
    });
    DEV.report[INFRA.id] = () => ({ n: this.order?.n, put: this.put, sel: this.sel, dig: this.dig, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    this.order = new Order(b, 'place', X.places, X.mix, (i) => this.act(() => this.go(i)), X.head);
    this.sorter = new Sorter(b, X.cards, X.bins, (i) => this.act(() => this.choose(i)), (k) => this.act(() => this.drop(k)), true);
    this.digBtn = btn(X.dig[0]!, 'dig', () => this.act(() => void (this.dig = !this.dig), true));
    addRow(b, this.digBtn);
  }
  protected closed(): void {
    this.order = null;
    this.sorter = null;
    this.digBtn = null;
  }
  protected reset(): void {
    this.order?.reset();
    this.put = X.cards.map(() => false);
    this.sel = -1;
    this.dig = false;
  }
  private go(i: number): void {
    const o = this.order!;
    if (o.pick(i)) return void this.res?.set('info', o.over ? `${X.tell[i]!} ${X.loop}` : X.tell[i]!);
    const { n } = o;
    const w = X.wrong;
    this.res?.set('bad', n === 0 ? w.raw : n < 4 && i >= 4 ? w.used : n === 1 ? w.store : n === 2 ? w.high : n === 4 ? w.house : w.direct);
  }
  // 시범에 끼어들어 물길 처음으로 돌아갔으면 카드는 아직 고르지 않는다
  private choose(i: number): void {
    if (!this.order?.over) return;
    this.sel = i;
    this.res?.set('info', X.picked);
  }
  private drop(k: number): void {
    if (!this.order?.over) return;
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const i = this.sel;
    if (X.cards[i]!.bin !== k) return void this.res?.set('bad', X.sortWrong[i]!);
    this.put[i] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) this.finish(`${X.sortOk[i]!} ${X.done}`);
    else this.res?.set('info', X.sortOk[i]!);
  }
  protected sync(): void {
    if (!this.order || !this.sorter) return;
    const hint = this.easy && !this.showing && !this.done;
    const over = this.order.over;
    this.order.update(hint, !this.showing);
    show(this.order.root, !over);
    this.sorter.update(this.easy, this.sel, this.put, !this.showing);
    show(this.sorter.root, over);
    setText(this.digBtn, X.dig[this.dig ? 1 : 0]!);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = X.places.map((_, i): Step => [0.6 + i * 2.6, () => this.go(i)]);
    X.cards.forEach((q, i) => s.push([19.4 + i * 2.8, () => this.choose(i)], [20.6 + i * 2.8, () => this.drop(q.bin)]));
    return s;
  }
  tick(_dt: number, t: number): void {
    const n = this.open ? (this.order?.n ?? 0) : LEGS.length;
    this.top.visible = !this.dig;
    this.pipes.forEach((m, i) => (m.visible = i < n));
    this.beads.begin();
    // 땅 위에서 볼 때는 관이 묻힌 자리 바로 위(땅 겉)로 물의 길을 비춘다
    for (let i = 0; i < n; i++) {
      const p = this.dig ? LEGS[i]! : LEGS[i]!.map(([x, y, z]): V3 => [x, x < -1.44 ? Math.max(y, 0.08) : Math.max(y, (z < 0 ? BACK : z > 0.1 ? FRONT : BACK) + 0.02), z]);
      this.beads.flow(p, t, 0.1, 0.22, LEG_C[i]!);
    }
    this.beads.end();
    this.goods.forEach((m, i) => (m.visible = !this.open || this.put[i]!));
  }
}

export function buildInfra(f: Frame): Part {
  const lab = new InfraLab(f);
  // 구역 입구 패널이 화면 오른쪽 위에 걸치지 않게 지도처럼 높은 데서 내려다본다
  lab.mount({ dist: 2.4, h: 3.8, look: -0.6, notes: ['simple', 'size', '물 색은 맑은 정도를 나타낸 그림 표현이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
