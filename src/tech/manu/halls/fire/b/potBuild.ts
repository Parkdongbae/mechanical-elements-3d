// fire-pot-build 토기와 가마를 뜯어 봐요 — 가운데 굽는 곳 단면(구덩이 → 땅굴 → 비탈로 바꿔 보기), 왼쪽 앞에 흙띠를 쌓은 그릇 하나.
// 산화 불·환원 불을 바꾸면 구멍이 막히고 화살촉이 멈추며 그릇 빛깔이 바뀐다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, el, photoStand } from '../common';
import { POTBUILD, X_KILN as X } from '../data';
import { DEV, Lab, picks, show, type Frame, type Picks } from '../kit';
import { COL, FLAT, cylY, join, paint, radiusAt } from '../shape';
import { Kilns } from './kilns';

const KX = 0.18;
const KS = 1.05;

class KilnLab extends Lab {
  private k: Kilns;
  private part = -1;
  private mark: THREE.Mesh;
  private tags: THREE.Mesh[];
  private pitTag: THREE.Mesh;
  private placeP: Picks | null = null;
  private partP: Picks | null = null;
  private partH: HTMLElement | null = null;
  private fireP: Picks | null = null;
  private bob = 0;
  private idle = 0;

  constructor(f: Frame) {
    super(f, POTBUILD, X);
    this.k = new Kilns(f.g, f.c.M.vc, true);
    this.k.group.position.set(KX, 0, -0.1);
    this.k.group.scale.setScalar(KS);
    this.mark = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xf2c230, toneMapped: false }));
    f.g.add(this.mark);
    // 흙띠를 쌓은 그릇: 띠 하나하나가 보인다
    const coils: THREE.BufferGeometry[] = [paint(cylY(0.17, 0.02, 0, 0.01, 0, 32), COL.wood), paint(cylY(0.075, 0.016, 0, 0.028, 0, 24), COL.clayWet)];
    for (let i = 0; i < 8; i++) {
      const y = i / 8;
      coils.push(paint(new THREE.TorusGeometry(radiusAt(FLAT, y + 0.06) * 0.3 - 0.006, 0.0185, 10, 32).rotateX(Math.PI / 2).translate(0, 0.045 + y * 0.29, 0), i % 2 ? COL.clayWet : 0x9a6d4c));
    }
    f.still(join(coils), -1.12, 0, 0.18);
    f.label(X.labels.coil, -0.9, 0.03, 0.5);
    const L = X.labels;
    this.tags = [L.mouth, L.room, L.chimney].map((t) => f.tag(f.g, t, 0, 0, 0, 0.05));
    this.pitTag = f.tag(f.g, L.pit, KX, 0.055, 0.16, 0.05);
    photoStand(f.c, f.slot, f.top, { lx: -1.12, lz: -0.5, y: 0.62, width: 0.5 });
    DEV.report[POTBUILD.id] = () => ({ kind: this.k.kind, blocked: this.k.blocked, part: this.part });
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'mfr-sec', X.place));
    this.placeP = picks(p.body, 'place', X.places, 0, (i) => this.act(() => this.place(i)));
    this.partH = el('p', 'mfr-sec', X.part);
    p.body.appendChild(this.partH);
    this.partP = picks(p.body, 'part', X.parts, -1, (i) => this.act(() => this.look(i)));
    p.body.appendChild(el('p', 'mfr-sec', X.fire));
    this.fireP = picks(p.body, 'air', X.fires, 0, (i) => this.act(() => this.air(i)));
    this.fireP.buttons.forEach((b) => (b.style.flex = '1 1 45%'));
  }
  private place(i: number): void {
    this.k.set(i);
    if (i === 0) this.k.blocked = false;
    this.part = -1;
    this.res?.set('info', X.say[i]!);
    this.sync();
  }
  private look(i: number): void {
    if (this.k.kind === 0) {
      this.res?.set('info', X.noPart);
      return;
    }
    this.part = i;
    this.res?.set('info', X.partSay[i]!);
    this.sync();
  }
  private air(i: number): void {
    if (this.k.kind === 0 && i === 1) {
      this.res?.set('info', X.noFire);
      return;
    }
    this.k.blocked = i === 1;
    this.res?.set('info', X.fireSay[i]!);
    this.sync();
  }
  private sync(): void {
    const kiln = this.k.kind > 0;
    this.tags.forEach((t, i) => {
      const s = this.k.spot(i);
      t.visible = !!s;
      if (s) t.position.set(KX + s[0] * KS, s[1] * KS, 0.14);
    });
    this.pitTag.visible = !kiln;
    this.placeP?.set(this.k.kind);
    this.partP?.set(this.part);
    this.fireP?.set(this.k.blocked ? 1 : 0);
    show(this.partH, kiln);
    show(this.partP?.row ?? null, kiln);
  }
  protected reset(): void {
    this.k.set(0);
    this.k.blocked = false;
    this.part = -1;
    this.idle = 0;
    this.sync();
  }
  protected closed(): void {
    this.placeP = this.partP = this.fireP = null;
    this.partH = null;
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.3, () => this.place(0)],
      [5, () => this.place(1)],
      [10, () => this.look(0)],
      [13, () => this.look(1)],
      [16, () => this.look(2)],
      [20, () => this.air(1)],
      [25, () => this.air(0)],
      [28, () => this.place(2)]
    ];
  }
  tick(dt: number): void {
    if (!this.open) {
      // 진열: 여섯 숨마다 다음 굽는 곳으로
      this.idle += dt;
      if (this.idle > 7) {
        this.idle = 0;
        this.k.set((this.k.kind + 1) % 3);
        this.sync();
      }
    }
    this.k.update(dt);
    this.bob += dt;
    const s = this.part >= 0 ? this.k.spot(this.part) : undefined;
    this.mark.visible = !!s;
    if (s) this.mark.position.set(KX + s[0] * KS, s[1] * KS + 0.1 + Math.sin(this.bob * 4) * 0.012, 0.14);
  }
}

export function buildPotBuild(f: Frame): Part {
  const l = new KilnLab(f);
  l.mount({ dist: 2.75, h: 0.95, look: 0.38, notes: ['simple', 'size'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
