// new-fiber-why 플라스틱에 섬유를 넣어요 — 틀 위에 섬유와 수지를 번갈아 여섯 겹 쌓고, 열과 압력을 주는 판으로 굳힌 뒤 꺼낸다.
// 보통에서는 아무 차례로나 쌓을 수 있고, 꺼낼 때 결과가 갈린다: 섬유가 모자라면 부러지고, 수지가 모자라면 흩어지고, 고르게 번갈지 않으면 겹 사이가 벌어진다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, lerp, photoStand } from '../common';
import { FWHY, UI, X_FWHY as X, fill } from '../data';
import { DEV, Lab, Moves, addRow, blinkOnly, type Frame } from '../kit';
import { COL, join, paint, pbox, plate, type V2 } from '../mech';

const N = 6;
const LW = 0.56;
const LD = 0.36;
const LH = 0.03;
const MOLD = 0.1;
const UPY = 0.66;
type Kind = 0 | 1; // 0 섬유, 1 수지

function fiberG(): THREE.BufferGeometry {
  const list = [pbox(COL.carbon, LW, LH * 0.8, LD, 0, LH * 0.4, 0)];
  const nx = 14;
  const nz = 9;
  // 짠 무늬: 한 칸 걸러 밝은 가닥
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if ((i + k) % 2) list.push(pbox(COL.carbonHi, LW / nx - 0.002, LH * 0.16, LD / nz - 0.002, ((i + 0.5) / nx - 0.5) * LW, LH * 0.86, ((k + 0.5) / nz - 0.5) * LD));
  return join(list);
}

class FiberWhyLab extends Lab {
  private mv = new Moves();
  private kinds: Kind[] = [];
  private pressed = false;
  private layers: THREE.Mesh[] = [];
  private geos: [THREE.BufferGeometry, THREE.BufferGeometry];
  private pack = new THREE.Group();
  private press: THREE.Mesh;
  private hot: THREE.MeshStandardMaterial;
  private halves: THREE.Mesh[];
  private btns: (HTMLButtonElement | null)[] = [null, null, null, null];

  constructor(f: Frame) {
    super(f, FWHY, X);
    this.geos = [fiberG(), join([pbox(COL.epoxy, LW, LH * 0.94, LD, 0, LH * 0.47, 0)])];
    // 틀(둘레가 낮게 솟은 판)과 누르는 판의 기둥
    f.still(join([
      pbox(COL.steelDark, 0.8, 0.07, 0.56, 0, 0.035, 0),
      pbox(COL.steel, 0.62, 0.03, 0.42, 0, 0.085, 0),
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => pbox(COL.steel, 0.03, 0.96, 0.03, x * 0.38, 0.5, z * 0.24))),
      pbox(COL.steelDark, 0.84, 0.05, 0.56, 0, 1.0, 0)
    ]));
    this.hot = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.5, emissive: 0xff4a10, emissiveIntensity: 0 });
    this.press = new THREE.Mesh(join([pbox(COL.steelDark, 0.72, 0.06, 0.42, 0, 0.03, 0), pbox(COL.steel, 0.12, 0.08, 0.12, 0, 0.1, 0), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => pbox(COL.dark, 0.06, 0.05, 0.06, x * 0.38, 0.03, z * 0.24)))]), this.hot);
    this.press.castShadow = true;
    f.g.add(this.press);
    f.g.add(this.pack);
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(this.geos[0], f.c.M.vc);
      m.castShadow = true;
      this.pack.add(m);
      this.layers.push(m);
    }
    // 수지만 굳힌 판이 부러진 두 토막
    const jag: V2[] = [[0.02, -0.18], [-0.015, -0.1], [0.025, -0.02], [-0.02, 0.07], [0.015, 0.13], [-0.01, 0.18]];
    this.halves = [-1, 1].map((s) => {
      const pts: V2[] = s < 0 ? [[-LW / 2, -0.18], ...jag, [-LW / 2, 0.18]] : [[LW / 2, 0.18], ...[...jag].reverse(), [LW / 2, -0.18]];
      const m = new THREE.Mesh(paint(plate(pts, 0.1).rotateX(Math.PI / 2), COL.epoxy), f.c.M.vc);
      m.castShadow = true;
      this.pack.add(m);
      return m;
    });
    // 곁에 놓인 재료: 짠 천 두루마리와 수지 통
    f.still(join([
      paint(new THREE.CylinderGeometry(0.075, 0.075, 0.4, 28).rotateX(Math.PI / 2).translate(-0.82, 0.075, 0.12), COL.carbon),
      paint(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 16).rotateX(Math.PI / 2).translate(-0.82, 0.075, 0.12), COL.wood),
      paint(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 28, 1, true).translate(-1.14, 0.08, 0.16), COL.steel),
      paint(new THREE.CylinderGeometry(0.088, 0.088, 0.13, 28).translate(-1.14, 0.065, 0.16), COL.epoxy)
    ]));
    f.label(X.labels.fiber, -0.74, 0.03, 0.42);
    f.label(X.labels.resin, -1.12, 0.29, 0.2);
    f.label(X.labels.mold, 0, 0.035, 0.3);
    f.label(X.labels.press, 0, 1.0, 0.3);
    photoStand(f.c, f.slot, f.top, { id: 'new-carbon-roving', lx: 0.98, lz: -0.34, y: 0.4, width: 0.6 });
    DEV.report[FWHY.id] = () => ({ 겹: this.kinds.join(''), 굳음: this.pressed, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }
  free(): void {
    for (const g of this.geos) g.dispose();
  }

  protected build(p: ExpPanel): void {
    const b = (t: string, k: string, f: () => void, cls?: string): HTMLButtonElement => btn(t, k, () => this.act(() => {
      if (this.mv.busy) return this.res?.set('info', UI.wait);
      f();
      this.draw();
    }), cls);
    this.btns = [b(X.fiber, 'fiber', () => this.put(0)), b(X.resin, 'resin', () => this.put(1)), b(X.press, 'press', () => this.pressIt(), 'mk-btn mk-btn-primary'), b(X.take, 'take', () => this.take())];
    addRow(p.body, this.btns[0]!, this.btns[1]!);
    addRow(p.body, this.btns[2]!, this.btns[3]!);
  }
  protected closed(): void {
    this.btns = [null, null, null, null];
  }
  protected reset(): void {
    this.mv.clear();
    this.clearAll();
    if (!this.open) {
      // 다가가기 전에는 네 겹이 놓인 모습
      this.kinds = [0, 1, 0, 1];
      this.lay();
    }
    this.draw();
  }
  private clearAll(): void {
    this.kinds = [];
    this.pressed = false;
    this.press.position.y = UPY;
    this.hot.emissiveIntensity = 0;
    for (const h of this.halves) h.visible = false;
    this.pack.position.set(0, MOLD, 0);
    this.pack.rotation.set(0, 0, 0);
    this.pack.scale.set(1, 1, 1);
    this.lay();
  }
  private lay(): void {
    this.layers.forEach((m, i) => {
      m.visible = i < this.kinds.length;
      m.position.set(0, i * LH, 0);
      m.rotation.set(0, 0, 0);
      if (m.visible) m.geometry = this.geos[this.kinds[i]!];
    });
  }
  private put(k: Kind): void {
    if (this.pressed) return this.res?.set('bad', X.hardened);
    if (this.kinds.length >= N) return this.res?.set('info', X.full);
    if (this.easy && this.kinds[this.kinds.length - 1] === k) return this.res?.set('bad', X.sameEasy);
    this.res?.set('', '');
    this.kinds.push(k);
    this.lay();
    const m = this.layers[this.kinds.length - 1]!;
    const y = m.position.y;
    this.mv.add(0.55, (q) => m.position.set(lerp(-0.7, 0, q), y + Math.sin(q * Math.PI) * 0.22 + (1 - q) * 0.1, lerp(0.3, 0, q)), () => this.draw());
  }
  private pressIt(): void {
    if (this.pressed) return this.res?.set('info', X.already);
    if (this.kinds.length < N) return this.res?.set('bad', X.few);
    this.res?.set('info', X.pressing);
    const top = MOLD + N * LH;
    this.mv.add(0.9, (k) => {
      this.press.position.y = lerp(UPY, top, k);
      this.hot.emissiveIntensity = 0.7 * k;
    });
    this.mv.add(1.2, (k) => {
      this.pack.scale.y = 1 - 0.28 * k;
      this.press.position.y = MOLD + N * LH * (1 - 0.28 * k);
    });
    this.mv.add(0.9, (k) => {
      this.press.position.y = lerp(MOLD + N * LH * 0.72, UPY, k);
      this.hot.emissiveIntensity = 0.7 * (1 - k);
    }, () => {
      this.pressed = true;
      this.res?.set('ok', X.pressed);
      this.draw();
    });
  }
  private take(): void {
    if (this.kinds.length < N) return this.res?.set('bad', X.few);
    if (!this.pressed) {
      // 굳히지 않은 겹은 위의 몇 겹만 미끄러졌다가 제자리로
      this.mv.add(0.8, (k) => this.layers.forEach((m, i) => m.position.set(0, i * LH + k * i * 0.03, k * i * 0.022)), () => this.res?.set('bad', X.badSoft));
      this.mv.add(1.0, () => undefined);
      this.mv.add(0.6, (k) => this.layers.forEach((m, i) => m.position.set(0, i * LH + (1 - k) * i * 0.03, (1 - k) * i * 0.022)), () => this.draw());
      return;
    }
    const fibers = this.kinds.filter((k) => k === 0).length;
    const alt = this.kinds.every((k, i) => !i || k !== this.kinds[i - 1]);
    this.res?.set('', '');
    this.mv.add(1.1, (k) => {
      this.pack.position.set(0, MOLD + 0.2 * k, 0.42 * k);
      this.pack.rotation.x = 0.5 * k;
    });
    if (alt) {
      this.mv.add(0.1, () => undefined, () => {
        this.finish(X.done);
        this.draw();
      });
      return;
    }
    const why = fibers <= 1 ? X.badResin : fibers >= N - 1 ? X.badFiber : X.badMix;
    if (fibers <= 1) {
      this.mv.add(0.8, (k) => {
        this.layers.forEach((m) => (m.visible = false));
        this.halves.forEach((h, i) => {
          const s = i ? 1 : -1;
          h.visible = true;
          h.position.set(s * 0.05 * k, 0.09, 0);
          h.rotation.z = -s * 0.28 * k;
        });
      }, () => this.res?.set('bad', why));
    } else if (fibers >= N - 1)
      this.mv.add(0.9, (k) => this.layers.forEach((m, i) => {
        m.position.set(k * 0.09 * Math.sin(i * 2.4), i * LH * (1 + k * 1.3), k * 0.07 * Math.cos(i * 1.7));
        m.rotation.y = k * 0.35 * Math.sin(i * 3.1);
      }), () => this.res?.set('bad', why));
    else
      this.mv.add(0.9, (k) => {
        // 같은 것끼리 맞닿은 곳에서 벌어진다
        let y = 0;
        this.layers.forEach((m, i) => {
          if (i && this.kinds[i] === this.kinds[i - 1]) y += 0.06 * k;
          m.position.y = i * LH + y;
          m.rotation.z = y * 0.5;
        });
      }, () => this.res?.set('bad', why));
    this.mv.add(2.4, () => undefined, () => {
      this.clearAll();
      this.draw();
    });
  }
  private draw(): void {
    if (!this.open) return;
    const n = this.kinds.length;
    const last = this.kinds[n - 1];
    const next: Kind = last === 0 ? 1 : 0;
    this.todo(!this.easy && !this.pressed ? fill(X.count, { 수: n }) : this.pressed ? (this.easy ? X.goalTake : '') : n >= N ? X.goalPress : n ? fill(X.goalNext, { 이름: X.names[next]!, 수: n }) : X.goalFirst);
    blinkOnly(this.btns, this.easy && !this.mv.busy && !this.done ? this.btns[this.pressed ? 3 : n >= N ? 2 : next] : null);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (f: () => void) => (): void => {
      f();
      this.draw();
    };
    return [...Array.from({ length: N }, (_, i): [number, () => void] => [0.4 + i * 0.9, go(() => this.put((i % 2) as Kind))]), [6.4, go(() => this.pressIt())], [10.4, go(() => this.take())]];
  }
  tick(dt: number): void {
    this.mv.step(dt);
  }
}

export function buildFiberWhy(f: Frame): Part {
  const l = new FiberWhyLab(f);
  l.mount({ dist: 2.65, h: 0.95, look: 0.4, lookX: -0.04, notes: [X.note, 'simple'], bubbleY: 2.3 });
  return { update: (dt, t) => l.update(dt, t), dispose: () => l.free() };
}
