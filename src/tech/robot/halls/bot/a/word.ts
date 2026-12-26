// bot-word 「로봇」이라는 말 — 작은 극장 무대. 물음을 맞힐 때마다 막이 열리고, 안에 희곡 속 인공 일꾼(상상해 그린 모형)이 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, canvasTex, dimIf, ease, el, photoStand } from '../common';
import { WORD, X_WORD as X, fill } from '../data';
import { Asker, DEV, Lab, type Ask, type Frame, setText, turnAsk } from '../kit';
import { COL, ball, box, cylX, cylY, join, paint, rodG } from '../mech';

const LX = -0.3;
/** 무대 앞 구멍 반 너비·높이, 무대 바닥 윗면 */
const OW = 0.62;
const OH = 0.7;
const FY = 0.12;

function curtainGeo(): THREE.BufferGeometry {
  // 바깥 끝(x = 0)에서 안쪽(x = OW + 0.02)으로 드리운 주름막
  const g = new THREE.PlaneGeometry(OW + 0.02, OH + 0.04, 60, 1).translate((OW + 0.02) / 2, FY + (OH + 0.04) / 2, 0);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * Math.sin((p.getX(i) / OW) * Math.PI * 14));
  g.computeVertexNormals();
  return g;
}

class WordLab extends Lab {
  private curtains: THREE.Mesh[] = [];
  private arms: THREE.Mesh[] = [];
  private name: THREE.Mesh;
  private k = 0;
  private n = 0;
  private good: number[] = [];
  private asker: Asker | null = null;
  private count: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, WORD, X);
    const { c } = f;
    // 무대 몸통
    const red = 0xa8343c;
    f.S(box(1.62, FY, 0.86, 0, FY / 2, 0), c.M.wood, LX, 0, -0.12);
    f.S(join([box(1.7, 0.03, 0.05, 0, FY + 0.006, 0.31)]), c.M.brass, LX, 0, -0.12);
    const fr: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) fr.push(paint(box(0.18, OH + 0.14, 0.1, s * (OW + 0.09), FY + (OH + 0.14) / 2, 0.2), COL.cream), paint(box(0.05, OH, 0.03, s * (OW + 0.1), FY + OH / 2, 0.262), COL.brass));
    fr.push(paint(box(OW * 2 + 0.44, 0.17, 0.12, 0, FY + OH + 0.08, 0.2), COL.cream), paint(box(OW * 2 + 0.5, 0.03, 0.16, 0, FY + OH + 0.18, 0.2), COL.brass));
    // 앞에 늘어뜨린 짧은 막(조가비 꼴)
    for (let i = 0; i < 7; i++) fr.push(paint(new THREE.CircleGeometry(0.1, 20, Math.PI, Math.PI).translate(-0.54 + i * 0.18, FY + OH, 0.268), red));
    // 막대 옆벽과 지붕
    fr.push(paint(box(0.03, OH + 0.1, 0.6, -OW - 0.16, FY + (OH + 0.1) / 2, -0.15), COL.woodDark), paint(box(0.03, OH + 0.1, 0.6, OW + 0.16, FY + (OH + 0.1) / 2, -0.15), COL.woodDark), paint(box(OW * 2 + 0.36, 0.03, 0.6, 0, FY + OH + 0.12, -0.15), COL.woodDark));
    f.solid(join(fr), LX, 0, -0.12);
    // 배경 그림: 굴뚝과 큰 바퀴가 있는 공장(글 없음)
    const tex = canvasTex(768, 400, (g) => {
      g.fillStyle = '#e8c79a';
      g.fillRect(0, 0, 768, 400);
      g.fillStyle = '#c98f63';
      for (const [x, w, h] of [[40, 60, 260], [150, 46, 300], [600, 56, 280], [690, 40, 230]] as const) g.fillRect(x, 400 - h, w, h);
      g.fillStyle = '#8a5a48';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(200 + i * 62, 400);
        g.lineTo(200 + i * 62, 230);
        g.lineTo(262 + i * 62, 190);
        g.lineTo(262 + i * 62, 400);
        g.fill();
      }
      g.strokeStyle = '#5d3b34';
      for (const [x, y, r] of [[120, 270, 78], [660, 250, 90]] as const) {
        g.lineWidth = 14;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.stroke();
        g.lineWidth = 9;
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + r * Math.cos(i * 1.047), y + r * Math.sin(i * 1.047));
          g.stroke();
        }
      }
    });
    f.S(new THREE.PlaneGeometry(OW * 2 + 0.3, OH + 0.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, name: 'bot:stageDrop' }), LX, FY + (OH + 0.1) / 2, -0.5);
    // 인공 일꾼 셋: 얼굴 없는 사람 꼴. 팔(상자 든 덩어리)만 어깨에서 돈다
    const blue = 0x5b7f9e;
    [-0.36, 0, 0.36].forEach((x, i) => {
      // 앞으로 내민 상자가 닫힌 막(주름 ±0.018)을 뚫지 않는 자리
      const z = i === 1 ? -0.27 : -0.21;
      f.solid(
        join([
          paint(ball(0.042, 0, 0.44, 0), 0xd9b48c),
          paint(cylY(0.018, 0.04, 0, 0.395, 0, 14), 0xd9b48c),
          paint(new THREE.CylinderGeometry(0.062, 0.05, 0.17, 20).translate(0, 0.295, 0), blue),
          paint(cylY(0.053, 0.02, 0, 0.215, 0, 20), COL.dark),
          paint(rodG([-0.027, 0.21, 0], [-0.032, 0.02, 0], 0.022), blue),
          paint(rodG([0.027, 0.21, 0], [0.032, 0.02, 0], 0.022), blue),
          paint(box(0.045, 0.022, 0.08, -0.032, 0.011, 0.014), COL.black),
          paint(box(0.045, 0.022, 0.08, 0.032, 0.011, 0.014), COL.black)
        ]),
        LX + x,
        FY,
        z
      );
      const arm = f.solid(join([paint(cylX(0.024, 0.16, 0, 0, 0, 14), blue), paint(rodG([-0.074, 0, 0], [-0.062, -0.02, 0.13], 0.016), blue), paint(rodG([0.074, 0, 0], [0.062, -0.02, 0.13], 0.016), blue), paint(ball(0.017, -0.06, -0.02, 0.135), 0xd9b48c), paint(ball(0.017, 0.06, -0.02, 0.135), 0xd9b48c), paint(box(0.105, 0.07, 0.08, 0, -0.012, 0.142), COL.wood)]), LX + x, FY + 0.355, z);
      this.arms.push(arm);
    });
    // 막 두 폭: 바깥 끝을 붙들고 접힌다
    const mat = new THREE.MeshStandardMaterial({ color: dimIf(red, c.bright, 0.7), roughness: 0.8, side: THREE.DoubleSide });
    const geo = curtainGeo();
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(LX + s * (OW + 0.01), 0, 0.03);
      m.scale.x = -s;
      f.g.add(m);
      this.curtains.push(m);
    }
    f.label(X.imagine, LX, 0.045, 0.34);
    this.name = f.tag(f.g, X.labels.worker, LX, FY + 0.035, -0.06, 0.036);
    photoStand(c, f.slot, f.top, { lx: 0.97, lz: -0.14, y: 0.55, width: 0.6 });
    DEV.report[WORD.id] = () => ({ 연막: this.k, 푼것: this.n, 답: this.now()?.ok, result: this.res?.kind() });
  }
  private get all(): number {
    return this.easy ? 3 : 4;
  }
  private now(): Ask | null {
    const q = X.asks[this.n];
    if (!q || this.n >= this.all) return null;
    return turnAsk(q, this.easy ? 3 : 4, this.easy ? [2, 1, 0][this.n]! : [3, 2, 1, 0][this.n]!);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.count = el('p', 'rbt-count');
    p.body.appendChild(this.count);
    this.asker = new Asker(p.body, 4, (i) => this.stay(() => this.pick(i)));
  }
  protected reset(): void {
    this.n = 0;
    this.good = [];
    this.draw();
  }
  protected closed(): void {
    this.asker = null;
    this.count = null;
  }
  private draw(bad = -1): void {
    const q = this.now();
    if (q) this.asker?.show(q, this.good, bad);
    else this.asker?.show(null);
    setText(this.count, fill(X.count, { 수: this.n, 모두: this.all }));
  }
  private pick(i: number): void {
    const q = this.now();
    if (!q) return;
    if (!q.ok.includes(i)) {
      this.draw(i);
      this.res?.set('bad', q.why[i]!);
      return;
    }
    if (!this.good.includes(i)) this.good.push(i);
    if (this.good.length < q.ok.length) {
      this.draw();
      this.res?.set('info', q.why[i]!);
      return;
    }
    this.n++;
    this.good = [];
    this.draw();
    if (this.n >= this.all) this.finish(this.easy ? X.ok : X.okNormal);
    else this.res?.set('info', `${q.ok.length > 1 ? '' : `${q.why[i]!} `}${X.next}`);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 1;
    for (let n = 0; n < this.all; n++) {
      const cnt = X.asks[n]!.ok.length;
      for (let k = 0; k < cnt; k++) {
        out.push([t, () => this.pick(this.now()!.ok.find((i) => !this.good.includes(i))!)]);
        t += k < cnt - 1 ? 1 : 2.6;
      }
    }
    return out;
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있으면 막이 3분의 2쯤 열려 안이 보인다
    const to = this.open ? 0.08 + (0.92 * this.n) / this.all : 0.72;
    this.k = dt ? ease(this.k, to, dt, 2.2) : to;
    this.name.visible = this.k > 0.25;
    this.curtains.forEach((m, i) => (m.scale.x = (i ? -1 : 1) * (1 - 0.82 * this.k)));
    this.arms.forEach((m, i) => (m.rotation.x = -0.25 + 0.4 * Math.sin(t * 1.6 + i * 1.3)));
  }
}

export function buildWord(f: Frame): Part {
  const l = new WordLab(f);
  l.mount({ dist: 2.85, h: 0.8, look: 0.36, lookX: 0.02, notes: ['simple', X.imagine] });
  return { update: (dt, t) => l.update(dt, t) };
}
