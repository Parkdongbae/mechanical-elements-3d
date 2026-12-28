// fire-bronze-cast 거푸집에 부어요 — 두 짝 거푸집(합범): 뒤쪽 짝은 서 있고, 앞쪽 짝은 왼쪽에 홈을 보이며 놓였다가 표시를 맞춰 닫힌다.
// 청동은 위의 구멍으로 들어가 아래부터 차오른다(붓는 동안과 식히는 동안 앞쪽 짝을 비쳐 보이게 한다). 식기 전에 열면 모양이 무너진다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el, lerp, photoStand } from '../common';
import { CAST, X_CAST as X } from '../data';
import { Flame, Glow, Stream } from '../fx';
import { DEV, Lab, Moves, blinkOnly, type Frame } from '../kit';
import { COL, Slab, box, join, paint, plate, rock, type V2 } from '../shape';
import { HEARTH_H, crucibleGeo, hearthGeo, lipAt, meltGeo, meltMat } from './crucible';

const MX = -0.02;
const MW = 0.34;
const MH = 0.46;
/** 홈의 반 두께 */
const HT = 0.017;
/** 홈의 옆선: [높이, 반 너비] — 날(아래) → 도끼 등 → 붓는 구멍 */
const CAV: V2[] = [[0.06, 0.088], [0.1, 0.082], [0.2, 0.052], [0.31, 0.046], [0.315, 0.02], [0.39, 0.02], [MH, 0.05]];
const GATE = 0.312;
const FULL = 0.425;
const HX = 0.92;
const LAY = new THREE.Vector3(0.34, 0.022, 0.42);
/** 길이 방향(x)을 위로, 너비(z)를 옆으로 세우는 자세 */
const STAND = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));

const halfAt = (y: number): number => {
  for (let i = 0; i + 1 < CAV.length; i++) {
    const [y0, w0] = CAV[i]!;
    const [y1, w1] = CAV[i + 1]!;
    if (y <= y1) return lerp(w0, w1, clamp01((y - y0) / (y1 - y0)));
  }
  return CAV[CAV.length - 1]![1];
};

/** 거푸집 한 짝: 홈이 +z 를 본다(맞닿는 면이 z = 0) */
function half(color: number): THREE.BufferGeometry {
  const w = MW / 2;
  const face: V2[] = [[-w, 0], [w, 0], [w, MH], ...[...CAV].reverse().map(([y, h]): V2 => [h, y]), ...CAV.map(([y, h]): V2 => [-h, y]), [-w, MH]];
  const mark = (x: number): THREE.BufferGeometry => paint(box(0.05, 0.012, 0.006, x, 0.36, -0.0032), 0x3d5f8a);
  return join([
    paint(plate(face, HT).translate(0, 0, -HT / 2), color),
    paint(plate([[-w, 0], [w, 0], [w, MH], [-w, MH]], 0.045).translate(0, 0, -HT - 0.0225), color),
    // 파낸 홈의 바닥(그늘진 색으로 모양이 잘 보이게)
    paint(plate([...CAV.map(([y, h]): V2 => [-h, y]), ...[...CAV].reverse().map(([y, h]): V2 => [h, y])], 0.001).translate(0, 0, -HT + 0.0006), 0x5a5148),
    mark(-0.125),
    mark(0.125),
    // 옆면까지 이어진 맞춤 표시
    paint(box(0.004, 0.012, 0.04, w + 0.001, 0.36, -0.02), 0x3d5f8a),
    paint(box(0.004, 0.012, 0.04, -w - 0.001, 0.36, -0.02), 0x3d5f8a)
  ]);
}

class CastLab extends Lab {
  private mv = new Moves();
  /** 마친 차례(0 녹이기 ~ 6 다듬기) */
  private ok: boolean[] = [];
  private front: THREE.Mesh;
  private solidMat: THREE.Material;
  private glass: THREE.MeshStandardMaterial;
  /** 앞쪽 짝이 왼쪽에 있을 때만 보이는 이름표 */
  private frontTag: THREE.Mesh;
  private rope: THREE.Mesh;
  private flame: Flame;
  private pot = new THREE.Group();
  private melt: THREE.Mesh;
  private stream: Stream;
  private body = new Slab(30, COL.bronze);
  private tail = new Slab(14, COL.bronze);
  private bodyG: Glow;
  private tailG: Glow;
  private slump: Glow;
  private heat = 0;
  private steps: HTMLButtonElement[] = [];

  constructor(f: Frame) {
    super(f, CAST, X);
    f.still(half(COL.stone), MX, 0, 0);
    f.still(join([paint(box(0.42, 0.05, 0.05, 0, 0.025, -0.09), COL.woodDark), paint(box(0.04, 0.3, 0.03, 0, 0.15, -0.082), COL.woodDark)]), MX, 0, 0);
    f.still(hearthGeo(17), HX, 0, 0);
    this.solidMat = f.c.M.vc;
    this.glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, transparent: true, opacity: 0.32, depthWrite: false });
    this.front = f.solid(half(COL.stone));
    const loop = (y: number): THREE.BufferGeometry[] => {
      const w = MW / 2 + 0.008;
      const d = HT + 0.045 + 0.008;
      return [paint(box(w * 2 + 0.014, 0.014, 0.014, 0, y, d), COL.rope), paint(box(w * 2 + 0.014, 0.014, 0.014, 0, y, -d), COL.rope), paint(box(0.014, 0.014, d * 2, w, y, 0), COL.rope), paint(box(0.014, 0.014, d * 2, -w, y, 0), COL.rope)];
    };
    this.rope = f.solid(join([...loop(0.12), ...loop(0.28), paint(rock(0.018, 0.014, 0.014, 3, 0.1, 1).translate(0.05, 0.28, HT + 0.06), COL.rope)]), MX, 0, 0);
    this.flame = new Flame(f.g, 6, 0.24, 0.2, 0.17, 9);
    this.flame.mesh.position.set(HX, 0.03, 0);
    f.g.add(this.pot);
    const pm = new THREE.Mesh(crucibleGeo(), f.c.M.vc);
    pm.castShadow = true;
    const mm = meltMat();
    mm.color.set(0xd2a04a);
    this.melt = new THREE.Mesh(meltGeo(), mm);
    this.pot.add(pm, this.melt);
    this.stream = new Stream(f.g, 0.009, 0xffa040);
    this.bodyG = new Glow(f.g, this.body.geo, true, 0xff6a20);
    this.tailG = new Glow(f.g, this.tail.geo, true, 0xff6a20);
    this.slump = new Glow(f.g, paint(rock(0.13, 0.016, 0.07, 8, 0.18, 2), COL.bronze), true, 0xff6a20);
    this.slump.mesh.position.set(MX, 0.014, 0.3);
    const L = X.labels;
    f.label(L.back, MX, 0.03, 0.14);
    this.frontTag = f.tag(f.g, L.front, -0.6, 0.03, 0.26);
    f.label(L.hole, MX, MH + 0.05, 0);
    f.label(L.mark, MX + 0.4, 0.37, 0.0);
    f.label(L.form, MX + 0.37, 0.16, 0.0);
    f.label(L.pot, HX, 0.4, 0.02);
    photoStand(f.c, f.slot, f.top, { lx: -1.12, lz: -0.42, y: 0.58, width: 0.5 });
    DEV.report[CAST.id] = () => ({ ok: this.ok.map(Number).join(''), busy: this.mv.busy, 앞짝: this.front.position.toArray().map((v) => +v.toFixed(2)), res: this.res?.kind() });
  }
  protected build(p: ExpPanel): void {
    const d = el('div', 'mfr-steps');
    this.steps = X.steps.map((t, i) => btn(t, `st${i}`, () => this.act(() => this.go(i))));
    d.append(...this.steps);
    p.body.appendChild(d);
  }
  protected closed(): void {
    this.steps = [];
  }
  protected reset(): void {
    this.mv.clear();
    this.ok = X.steps.map(() => false);
    this.heat = 0;
    this.pose();
    this.draw();
  }
  private openPose(k: number): void {
    // k 0 = 왼쪽에 홈을 보이며 비스듬히, 1 = 뒤쪽 짝에 꼭 맞게 닫힘
    this.front.position.set(lerp(-0.6, MX, k), Math.sin(k * Math.PI) * 0.05, lerp(0.1, 0, k) + Math.sin(k * Math.PI) * 0.22);
    this.front.rotation.y = lerp(0.25, Math.PI, k);
    this.frontTag.visible = k < 0.05;
  }
  /** 차 있는 만큼(0~1) 거푸집 안에 세운다 */
  private fill(k: number): void {
    const y0 = CAV[0]![0];
    const top = lerp(y0 + 0.004, FULL, k);
    const put = (s: Slab, m: THREE.Mesh, a: number, b: number): void => {
      m.visible = b > a + 0.001;
      if (!m.visible) return;
      s.shape(b - a, (q) => halfAt(lerp(a, b, q)) - 0.001, () => HT - 0.001);
      m.quaternion.copy(STAND);
      m.position.set(MX, (a + b) / 2, 0);
    };
    put(this.body, this.bodyG.mesh, y0, Math.min(top, GATE));
    put(this.tail, this.tailG.mesh, GATE, top);
  }
  private pose(): void {
    const o = this.ok;
    const on = (i: number): boolean => !!o[i];
    this.openPose(on(1) && !on(5) ? 1 : 0);
    this.front.material = on(1) && on(3) && !on(5) ? this.glass : this.solidMat;
    this.rope.visible = on(2) && !on(5);
    this.pot.position.set(HX, HEARTH_H, 0);
    this.pot.rotation.set(0, Math.PI, 0);
    this.melt.visible = on(0) && !on(3);
    this.stream.hide();
    this.slump.mesh.visible = false;
    if (!on(3)) this.bodyG.mesh.visible = this.tailG.mesh.visible = false;
    else if (!on(5)) this.fill(1);
    else this.lay(1);
  }
  /** 굳은 연장을 거푸집에서 꺼내 앞에 눕힌다 */
  private lay(k: number): void {
    this.fill(1);
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
    const q = STAND.clone().slerp(flat, k);
    const mid = (CAV[0]![0] + GATE) / 2;
    const at = new THREE.Vector3(MX, mid, 0).lerp(LAY, k);
    at.z += Math.sin(k * Math.PI) * 0.12;
    const off = (GATE + FULL) / 2 - mid;
    this.bodyG.mesh.position.copy(at);
    this.bodyG.mesh.quaternion.copy(q);
    this.tailG.mesh.position.copy(at).add(new THREE.Vector3(off, 0, 0).applyQuaternion(q));
    this.tailG.mesh.quaternion.copy(q);
    this.tailG.mesh.visible = !this.ok[6];
  }
  private go(i: number): void {
    if (this.mv.busy) return;
    const o = this.ok;
    const bad = (t: string, kind: 'bad' | 'info' = 'bad'): void => this.res?.set(kind, t);
    if (o[i]) return bad(X.already, 'info');
    const end = (t: string) => (): void => {
      o[i] = true;
      this.pose();
      this.res?.set('info', t);
      this.draw();
    };
    if (i === 0) this.mv.add(1.4, () => undefined, end(X.say[0]!));
    else if (i === 1) this.mv.add(1.1, (k) => this.openPose(k), end(X.say[1]!));
    else if (i === 2) {
      if (!o[1]) return bad(X.noAlign);
      this.mv.add(0.7, (k) => {
        this.rope.visible = true;
        this.rope.position.y = (1 - k) * 0.24;
      }, end(X.say[2]!));
    } else if (i === 3) {
      if (!o[0]) return bad(X.noMelt);
      if (!o[1]) return bad(X.noAlign);
      if (!o[2]) return bad(X.noTie);
      this.pour(end(X.say[3]!));
    } else if (i === 4) {
      if (!o[3]) return bad(X.noPour);
      this.mv.add(2, (k) => (this.heat = 1 - k), end(X.say[4]!));
    } else if (i === 5) {
      if (!o[3]) return bad(X.noPour);
      if (!o[4]) return this.collapse();
      this.front.material = this.solidMat;
      this.mv.add(0.4, (k) => (this.rope.position.y = k * 0.24), () => {
        this.rope.visible = false;
        this.rope.position.y = 0;
      });
      this.mv.add(1, (k) => this.openPose(1 - k));
      this.mv.add(1, (k) => this.lay(k), end(X.say[5]!));
    } else {
      if (!o[5]) return bad(o[3] ? X.noOpen : X.noPour);
      this.mv.add(0.9, (k) => {
        this.tailG.mesh.position.x += k * 0.004;
        this.tailG.mesh.position.y = LAY.y;
      }, () => {
        o[6] = true;
        this.body.tint((s) => (s < 0.16 ? 0xe8d08a : 0xd0a24a));
        this.pose();
        this.finish(X.done);
        this.draw();
      });
    }
    this.res?.set('', '');
    this.draw();
  }
  private pour(then: () => void): void {
    // 도가니를 들어 붓는 구멍 위로(자루가 오른쪽 — 입이 왼쪽을 본다)
    const a = 1.05;
    const [lx, ly] = lipAt(a);
    const from = new THREE.Vector3(HX, HEARTH_H, 0);
    const over = new THREE.Vector3(MX + lx, MH + 0.07 - ly, 0);
    this.front.material = this.glass;
    this.mv.add(1, (k) => {
      this.pot.position.lerpVectors(from, over, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.14;
    });
    this.mv.add(0.5, (k) => (this.pot.rotation.z = -a * k));
    this.mv.add(1.8, (k) => {
      this.heat = 1;
      this.fill(k);
      this.stream.set(MX, MH + 0.07, lerp(CAV[0]![0], FULL, k), 0);
      if (k > 0.96) this.melt.visible = false;
    }, () => this.stream.hide());
    this.mv.add(0.9, (k) => {
      this.pot.rotation.z = -a * (1 - Math.min(1, k * 2));
      this.pot.position.lerpVectors(over, from, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.14;
    }, then);
  }
  private collapse(): void {
    this.res?.set('', '');
    this.rope.visible = false;
    this.front.material = this.solidMat;
    this.mv.add(0.8, (k) => this.openPose(1 - k), () => {
      this.bodyG.mesh.visible = this.tailG.mesh.visible = false;
      this.slump.mesh.visible = true;
    });
    this.mv.add(0.8, (k) => this.slump.mesh.scale.set(0.5 + 0.5 * k, 1.8 - 0.8 * k, 0.5 + 0.5 * k), () => this.res?.set('bad', X.soon));
    this.mv.add(2.2, (k) => (this.heat = 1 - k), () => {
      // 무너진 청동은 다시 녹인다 — 처음 차례부터
      this.ok = X.steps.map(() => false);
      this.heat = 0;
      this.pose();
      this.draw();
    });
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    this.steps.forEach((b, i) => b.classList.toggle('done', !!this.ok[i]));
    const next = this.ok.findIndex((v) => !v);
    blinkOnly(this.steps, this.easy && !this.mv.busy && next >= 0 ? this.steps[next] : null);
  }
  protected demoSteps(): [number, () => void][] {
    const at = [0.5, 3, 5.2, 7, 12.6, 15.8, 19.4];
    return at.map((t, i) => [t, () => this.go(i)]);
  }
  tick(dt: number): void {
    this.mv.step(dt);
    this.flame.set(this.ok[3] ? 0.35 : 0.9);
    this.flame.update(dt);
    for (const g of [this.bodyG, this.tailG, this.slump]) g.set(this.heat);
    if (!this.ok[6] && this.tinted) {
      this.body.tint(() => COL.bronze);
      this.tinted = false;
    } else if (this.ok[6]) this.tinted = true;
  }
  private tinted = false;
  dispose(): void {
    // 앞쪽 짝에 붙어 있지 않을 때는 관이 저절로 버리지 못하므로 스스로 버린다
    this.glass.dispose();
  }
}

export function buildCast(f: Frame): Part {
  const l = new CastLab(f);
  l.mount({ dist: 2.45, h: 0.95, look: 0.26, notes: ['simple', 'size'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t), dispose: () => l.dispose() };
}
