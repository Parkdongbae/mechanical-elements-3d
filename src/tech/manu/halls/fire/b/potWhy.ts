// fire-pot-why 흙 그릇은 왜 생겼을까 — 왼쪽: 돌 셋에 기대 불 위에 선 뾰족바닥 토기(삶기), 가운데: 반으로 잘라 속을 보인 토기, 오른쪽: 곡식을 담은 납작바닥 토기(저장).
// 누른 단추에 맞는 것만 움직인다: 김이 오르고 / 뚜껑이 열리고 / 잘린 토기가 앞으로 나온다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease, photoStand } from '../common';
import { POTWHY, X_POTWHY as X } from '../data';
import { Flame, Flow } from '../fx';
import { DEV, Lab, picks, type Frame, type Picks } from '../kit';
import { COL, FLAT, POINTED, ball, comb, cylX, cylY, join, lathe, lumps, paint, pot, radiusAt, rock, type V3 } from '../shape';

const L = -0.86;
const R = 0.8;
const LIFT = 0.075;

class WhyLab extends Lab {
  private pick = 0;
  private p: Picks | null = null;
  private flame: Flame;
  private steam: Flow;
  private lid: THREE.Mesh;
  private half: THREE.Mesh;
  private a = 0;
  private b = 0;

  constructor(f: Frame) {
    super(f, POTWHY, X);
    // 삶는 토기: 뾰족한 바닥이 잿더미에 묻히고 돌 셋이 받친다. 아가리 바로 아래까지 물
    const H = 0.46;
    const stones: THREE.BufferGeometry[] = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      return paint(rock(0.075, 0.075, 0.06, 40 + i, 0.1, 1).translate(Math.cos(a) * 0.175, 0.06, Math.sin(a) * 0.175), COL.stoneDark);
    });
    f.still(join([
      pot(POINTED, H, 0xb98058, { inner: 0x6d4a34 }).translate(0, LIFT, 0),
      ...comb(POINTED, H, 0x6b4630).map((g) => g.translate(0, LIFT, 0)),
      paint(cylY(radiusAt(POINTED, 0.84) * H - 0.018, 0.004, 0, LIFT + 0.84 * H, 0, 32), COL.water),
      ...[0, 1, 2, 3, 4].map((i) => paint(ball(0.022, Math.cos(i * 2.4) * 0.07, LIFT + 0.84 * H + 0.004, Math.sin(i * 2.4) * 0.07, 10), 0xb07a42)),
      paint(lathe([[0.0, 0.05], [0.12, 0.035], [0.27, 0.0]], 28).scale(1, 1, 1), 0x9a9188),
      ...stones,
      ...[0, 1, 2, 3, 4].map((i) => paint(cylX(0.014, 0.2, 0, 0, 0, 8).rotateY(i * 1.25).translate(Math.cos(i * 1.25 + 0.3) * 0.16, 0.035, Math.sin(i * 1.25 + 0.3) * 0.16), COL.charcoal))
    ]), L, 0, 0.12);
    this.flame = new Flame(f.g, 7, 0.3, 0.3, 0.17, 5);
    this.flame.mesh.position.set(L, 0.03, 0.12);
    const top = LIFT + H;
    this.steam = new Flow(f.g, [[L, top + 0.01, 0.12], [L + 0.05, top + 0.14, 0.12], [L - 0.04, top + 0.28, 0.12], [L + 0.03, top + 0.44, 0.12]] as V3[], 6, 0xd8e4ec, 0.014, 0.8);
    // 저장하는 토기
    const H2 = 0.42;
    const grain = lumps(46, 0.25, 0.25, 0.013, COL.grain, 90, 0.02).map((g) => g.translate(0, 0.8 * H2, 0));
    f.still(join([
      pot(FLAT, H2, 0xc08a60, { inner: 0x7d563c }),
      paint(cylY(radiusAt(FLAT, 0.8) * H2 - 0.018, 0.01, 0, 0.79 * H2, 0, 30), 0xc79a45),
      ...grain
    ]), R, 0, 0.08);
    this.lid = f.solid(join([paint(cylY(0.17, 0.02, 0, 0.01, 0, 32), COL.wood), paint(cylY(0.022, 0.04, 0, 0.04, 0, 14), COL.woodDark)]), R, H2, 0.08);
    // 반으로 자른 토기: 자른 면에 모래 알갱이가 박혀 보인다
    const H3 = 0.5;
    const cut: THREE.BufferGeometry[] = [pot(POINTED, H3, 0xb98058, { rim: 0xa56d45, inner: 0x93613f, half: true, t: 0.07 })];
    for (const s of [-1, 1])
      for (let i = 0; i < 22; i++) {
        const y = 0.12 + (i / 22) * 0.84;
        const r = radiusAt(POINTED, y) - 0.012 - 0.045 * ((i * 0.618) % 1);
        cut.push(paint(rock(0.0055, 0.0055, 0.003, i + 7, 0.1, 0).translate(s * r * H3, y * H3, 0.001), i % 3 ? 0xf2ead8 : 0x4a4038));
      }
    this.half = f.solid(join(cut));
    f.still(join([paint(lathe([[0.0, 0.09], [0.1, 0.075], [0.2, 0.0]], 28, Math.PI / 2, Math.PI), COL.sand), paint(cylY(0.25, 0.012, 0, 0.006, 0, 36), COL.woodDark)]), 0, 0, -0.12);
    const N = X.labels;
    f.label(N.pointed, L, 0.03, 0.5);
    f.label(N.comb, L, LIFT + H * 0.68, 0.12 + 0.19);
    f.label(N.flat, R, 0.03, 0.42);
    f.label(N.mouth, R + 0.3, H2, 0.12);
    f.tag(this.half, N.grain, 0, 0.18, 0.05, 0.045);
    photoStand(f.c, f.slot, f.top, { lx: 0.46, lz: -0.5, y: 0.62, width: 0.36 });
    DEV.report[POTWHY.id] = () => ({ pick: this.pick, 뚜껑: this.lid.position.y, 김: this.steam.on, 앞으로: this.half.position.z });
  }
  protected build(p: ExpPanel): void {
    this.p = picks(p.body, 'see', X.picks, 0, (i) => this.act(() => this.go(i)));
  }
  private go(i: number): void {
    this.pick = i;
    this.p?.set(i);
    this.res?.set('info', X.say[i]!);
  }
  protected reset(): void {
    this.pick = 0;
    this.p?.set(0);
  }
  protected closed(): void {
    this.p = null;
  }
  protected demoSteps(): [number, () => void][] {
    return [[0.3, () => this.go(0)], [4.5, () => this.go(1)], [9, () => this.go(2)]];
  }
  tick(dt: number): void {
    const k = this.pick;
    this.flame.set(k === 0 ? 1 : 0.45);
    this.flame.update(dt);
    this.steam.on = k === 0;
    this.steam.update(dt, 0.12);
    this.a = ease(this.a, k === 1 ? 1 : 0, dt, 4);
    this.lid.position.set(R + this.a * 0.235, 0.42 * (1 - this.a) + 0.16 * this.a + Math.sin(this.a * Math.PI) * 0.2, 0.08);
    this.lid.rotation.z = -this.a * 1.15;
    this.b = ease(this.b, k === 2 ? 1 : 0, dt, 4);
    this.half.position.set(0, 0.03, -0.12 + this.b * 0.06);
    this.half.scale.setScalar(1 + this.b * 0.16);
  }
}

export function buildPotWhy(f: Frame): Part {
  const l = new WhyLab(f);
  l.mount({ dist: 2.4, h: 1.0, look: 0.22, notes: ['simple', 'size'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
