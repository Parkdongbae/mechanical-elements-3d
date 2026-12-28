// new-fiber-use 어디에 쓰고 무엇이 남았나 — 자동차 부품 · 풍력 발전기 날개(자른 면) · 고압 가스 통(자른 모형) · 작은 물건 네 곳에 강철과 탄소 섬유 복합재를 갈아 끼우며
// 무게·연료·값 막대 셋을 함께 읽는다. 아래에는 교과서의 새 재료 이름 카드 여섯.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, ease, el } from '../common';
import { FUSE, X_FUSE as X, fill, josa } from '../data';
import { DEV, Lab, addRow, bar, blinkOnly, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, cylY, join, lathe, paint, pbox, plate, type V2 } from '../mech';

const XS = [-1.16, -0.32, 0.42, 1.1];
/** 네 곳에 알맞다고 본 재료(0 강철, 1 복합재) */
const FIT = [1, 1, 1, 0];

/** 자동차 문 둘레 뼈대 꼴 */
function carG(col: number, hi: number): THREE.BufferGeometry {
  const out: V2[] = [[-0.26, 0], [0.24, 0], [0.26, 0.2], [0.12, 0.4], [-0.16, 0.4], [-0.26, 0.24]];
  const hole = (k: number): V2[] => [[-0.2, 0.06], [0.18, 0.06], [0.2, 0.19], [0.09, 0.35], [-0.13, 0.35], [-0.2, 0.22]].map(([x, y]): V2 => [x! * k, y!]);
  return join([paint(plate(out, 0.05, [hole(1)]), col), pbox(hi, 0.4, 0.03, 0.054, 0, 0.12, 0)]);
}
/** 날개 자른 면: 겉껍질(위아래로 볼록한 물방울 꼴)과 안쪽 버팀 두 장 */
function bladeG(col: number, hi: number): THREE.BufferGeometry {
  const foil = (k: number, dx: number): V2[] => {
    const up: V2[] = [];
    const lo: V2[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const t = 0.26 * (1.4845 * Math.sqrt(u) - 0.63 * u - 1.758 * u * u + 1.4215 * u ** 3 - 0.5075 * u ** 4);
      up.push([(u - 0.5) * 0.62 * k + dx, t * 0.62 * k]);
      lo.push([(u - 0.5) * 0.62 * k + dx, -t * 0.42 * k]);
    }
    return [...up, ...lo.reverse().slice(1, -1)];
  };
  return join([paint(plate(foil(1, 0), 0.34, [foil(0.86, -0.012)]), col), pbox(hi, 0.02, 0.13, 0.33, -0.12, 0.02, 0), pbox(hi, 0.02, 0.105, 0.33, 0.05, 0.018, 0)]).translate(0, 0.16, 0);
}
/** 가스 통: 앞쪽 4분의 1을 잘라 벽 두께가 보인다 */
function tankG(col: number, hi: number): THREE.BufferGeometry {
  const pts = (r: number): V2[] => {
    const a: V2[] = [];
    for (let i = 0; i <= 10; i++) a.push([Math.max(0.001, Math.sin((i / 10) * Math.PI / 2) * r), 0.14 - Math.cos((i / 10) * Math.PI / 2) * r]);
    for (let i = 0; i <= 10; i++) a.push([Math.max(0.022, Math.cos((i / 10) * Math.PI / 2) * r), 0.34 + Math.sin((i / 10) * Math.PI / 2) * r]);
    return a;
  };
  const outer = pts(0.14);
  const inner = pts(0.11);
  // 도려낸 자리의 벽 면 둘
  const wall = (a: number): THREE.BufferGeometry => {
    const s = new THREE.Shape([...outer, ...[...inner].reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false }).translate(0, 0, -0.001).rotateY(a - Math.PI / 2);
  };
  const from = 0.9;
  const len = Math.PI * 1.5;
  const flip = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    // 안쪽 면이 보이도록 뒤집는다
    const n = g.toNonIndexed();
    g.dispose();
    const p = n.attributes.position!;
    for (let i = 0; i < p.count; i += 3) for (const k of [0, 1, 2]) {
      const t = p.array[(i + 1) * 3 + k]!;
      p.array[(i + 1) * 3 + k] = p.array[(i + 2) * 3 + k]!;
      p.array[(i + 2) * 3 + k] = t;
    }
    n.deleteAttribute('normal');
    n.computeVertexNormals();
    return n;
  };
  return join([paint(lathe(outer, 30, from, len), col), paint(flip(lathe(inner, 30, from, len)), 0xd8dde2), paint(wall(from), hi), paint(wall(from + len), hi), paint(cylY(0.026, 0.05, 0, 0.5, 0, 16), COL.brass)]);
}
/** 작은 물건: 벽걸이 고리 */
function hookG(col: number, hi: number): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(0.06, 0.014, 10, 24, Math.PI * 1.25).rotateZ(Math.PI * 0.95).translate(0, 0.1, 0.05);
  return join([paint(ring, hi), pbox(col, 0.12, 0.2, 0.02, 0, 0.2, 0), pbox(hi, 0.028, 0.06, 0.05, -0.06, 0.14, 0.03)]);
}

class FiberUseLab extends Lab {
  private place = -1;
  private mat = -1;
  private fixed: number[] = [-1, -1, -1, -1];
  private models: [THREE.Mesh, THREE.Mesh][] = [];
  private lift = [0, 0, 0, 0];
  private placeP: Picks | null = null;
  private matP: Picks | null = null;
  private fixB: HTMLButtonElement | null = null;
  private bars: Bar[] = [];
  private bad = -1;

  constructor(f: Frame) {
    super(f, FUSE, X);
    const mk = [carG, bladeG, tankG, hookG];
    mk.forEach((g, i) => {
      const rot = [0.25, 0.5, 0, 0.3][i]!;
      const pair = [g(COL.steel, 0x8f98a2), g(COL.carbon, COL.carbonHi)].map((geo, k) => {
        const m = f.solid(geo, XS[i]!, 0.05, 0, !k);
        m.rotation.y = rot;
        return m;
      }) as [THREE.Mesh, THREE.Mesh];
      this.models.push(pair);
    });
    f.still(join(XS.map((x, i) => paint(cylY([0.34, 0.36, 0.2, 0.16][i]!, 0.05, x, 0.025, 0, 40), 0x8b8f96))));
    const L = X.labels;
    [L.car, L.blade, L.tank, L.small].forEach((t, i) => f.label(t, XS[i]!, 0.04, 0.44 + (i % 2) * 0.09));
    DEV.report[FUSE.id] = () => ({ 곳: this.place, 재료: this.mat, 정함: this.fixed.join(','), 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'mnw-sec', X.place));
    this.placeP = picks(p.body, 'place', X.places, -1, (i) => this.act(() => this.goPlace(i)));
    for (const b of this.placeP.buttons) b.style.flex = '1 1 45%';
    p.body.appendChild(el('p', 'mnw-sec', X.mat));
    this.matP = picks(p.body, 'mat', X.mats, -1, (i) => this.act(() => this.goMat(i)));
    this.bars = [X.weight, X.fuel, X.cost].map((t) => bar(p.body, t));
    this.fixB = btn(X.fix, 'fix', () => this.act(() => this.fix()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.fixB);
    p.body.appendChild(el('p', 'mnw-sec', X.cards));
    picks(p.body, 'news', X.news, -1, (i) => this.act(() => {
      const n = X.news[i]!;
      // 그래핀은 교과서의 새 재료 목록에 없으므로 뜻만 말한다
      this.res?.set('info', i === 5 ? X.graphene : fill(X.newsSay, { 이름: n, 은: josa(n, '은', '는') }));
    }, true));
  }
  protected closed(): void {
    this.placeP = this.matP = null;
    this.fixB = null;
    this.bars = [];
  }
  protected reset(): void {
    this.place = this.mat = this.bad = -1;
    this.fixed = [-1, -1, -1, -1];
    this.draw();
  }
  private goPlace(i: number): void {
    this.place = i;
    this.bad = -1;
    this.mat = this.fixed[i]!;
    this.res?.set(this.mat >= 0 ? 'info' : '', this.mat >= 0 ? X.fixed : '');
    this.draw();
  }
  private goMat(i: number): void {
    if (this.place < 0) return this.res?.set('info', X.pickBoth);
    if (this.fixed[this.place]! >= 0) return this.res?.set('info', X.fixed);
    this.mat = i;
    this.bad = -1;
    this.res?.set('', '');
    this.draw();
  }
  private fix(): void {
    const { place: p, mat: m } = this;
    if (p >= 0 && this.fixed[p]! >= 0) return this.res?.set('info', X.fixed);
    if (p < 0 || m < 0) return this.res?.set('bad', X.pickBoth);
    if (FIT[p] !== m) {
      this.bad = m;
      this.res?.set('bad', X.bad[p]!);
      return this.draw();
    }
    this.fixed[p] = m;
    if (this.fixed.every((v) => v >= 0)) this.finish(`${X.ok[p]!} ${X.done}`);
    else this.res?.set('ok', X.ok[p]!);
    this.draw();
  }
  private draw(): void {
    this.models.forEach((q, i) => {
      const v = i === this.place && this.mat >= 0 ? this.mat : this.fixed[i]! >= 0 ? this.fixed[i]! : 0;
      q[0].visible = v === 0;
      q[1].visible = v === 1;
    });
    if (!this.open) return;
    const { place: p, mat: m } = this;
    this.placeP?.set(p);
    this.placeP?.buttons.forEach((b, i) => b.classList.toggle('good', this.fixed[i]! >= 0));
    this.matP?.set(m);
    this.matP?.buttons.forEach((b, i) => b.classList.toggle('bad', i === this.bad));
    const cf = m === 1;
    const why = (t: string): string => (this.easy && cf ? ` — ${t}` : '');
    const none = p < 0 || m < 0;
    this.bars[0]?.set(none ? 0 : cf ? 0.34 : 0.92, none ? '' : (cf ? X.light : X.heavy) + (this.easy && cf ? (p === 0 ? ` — ${X.whyLight}` : '') : ''), 'rgba(140,150,160,.85)');
    this.bars[1]?.set(none || p !== 0 ? 0 : cf ? 0.62 : 0.8, none ? '' : p !== 0 ? X.notCar : (cf ? X.less : X.much) + why(X.whyFuel), 'rgba(90,150,80,.8)');
    this.bars[2]?.set(none ? 0 : cf ? 0.92 : 0.3, none ? '' : (cf ? X.high : X.low) + why(X.whyCost), 'rgba(210,150,60,.8)');
    const n = this.fixed.filter((v) => v >= 0).length;
    this.todo(fill(X.goal, { 수: n }));
    let on: HTMLElement | null | undefined = null;
    if (this.easy && !this.done) on = p < 0 || this.fixed[p]! >= 0 ? this.placeP?.buttons[this.fixed.indexOf(-1)] : m < 0 ? null : this.fixB;
    blinkOnly([...(this.placeP?.buttons ?? []), this.fixB], on);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 0.4;
    for (let i = 0; i < 4; i++) {
      out.push([t, () => this.goPlace(i)], [t + 0.9, () => this.goMat(1 - FIT[i]!)], [t + 2.3, () => this.goMat(FIT[i]!)], [t + 3.7, () => this.fix()]);
      t += 6.2;
    }
    return out;
  }
  tick(dt: number): void {
    this.models.forEach((q, i) => {
      this.lift[i] = ease(this.lift[i]!, this.open && i === this.place ? 1 : 0, dt, 6);
      for (const m of q) m.scale.setScalar(1 + this.lift[i]! * 0.12);
    });
  }
}

export function buildFiberUse(f: Frame): Part {
  const l = new FiberUseLab(f);
  l.mount({ dist: 3.15, h: 0.95, look: 0.24, lookX: -0.08, notes: [X.notes, 'simple', 'size'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
