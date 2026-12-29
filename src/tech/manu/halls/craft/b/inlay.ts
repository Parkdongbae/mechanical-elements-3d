// craft-inlay 상감 무늬 — 왼쪽: 무늬가 단계마다 바뀌는 병, 오른쪽: 그릇 벽을 크게 잘라 본 단면(홈을 새기고 · 다른 흙을 메우고 · 겉을 다듬고 · 유약을 바르고 · 굽는다).
// 단면의 홈·메운 흙은 진짜로 파이고 채워진다(칠이 아니다). 구우면 붉은 흙은 검게, 흰 흙은 희게 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, canvasTex, clamp01, el, lerp } from '../common';
import { INLAY, X_INLAY as X, fill } from '../data';
import { DEV, Lab, addRow, picks, show, type Frame, type Picks } from '../kit';
import { COL, box, cylY, join, lathe, paint, slabG, type V2 } from '../mech';
import { curve, skin } from '../props';

/** 단면 덩이: 너비·두께·깊이, 홈 셋의 가운데와 반 너비·깊이 */
const BW = 1.16;
const BH = 0.3;
const BD = 0.44;
const GX = [-0.34, 0, 0.34];
const GW = 0.075;
const GH = 0.13;
const OX = 0.55;
const OY = 0.24;
const RAW = 0xb9a98f;
const FIRED = 0x9fb3a2;
const RED: [number, number] = [COL.redClay, 0x2a2624];
const WHITE: [number, number] = [COL.whiteClay, 0xf7f5ec];
/** 병 윤곽(무늬는 가장 넓은 자리의 띠) */
const JAR: V2[] = [[0.12, 0], [0.125, 0.02], [0.115, 0.04], [0.14, 0.14], [0.19, 0.29], [0.215, 0.4], [0.2, 0.49], [0.14, 0.56], [0.075, 0.6], [0.068, 0.63], [0.09, 0.66]];

const hex = (v: number): string => `#${v.toString(16).padStart(6, '0')}`;
const top = (n: number): V2[] => {
  // 홈을 n 개 판 덩이의 앞모습
  const p: V2[] = [[-BW / 2, 0], [BW / 2, 0], [BW / 2, BH]];
  for (let i = 2; i >= 0; i--) {
    const x = GX[i]!;
    if (i < n) p.push([x + GW, BH], [x + GW * 0.7, BH - GH], [x - GW * 0.7, BH - GH], [x - GW, BH]);
  }
  p.push([-BW / 2, BH]);
  return p;
};

class InlayLab extends Lab {
  private blocks: THREE.Mesh[];
  private bodyMat: THREE.MeshStandardMaterial;
  private fillMat: THREE.MeshStandardMaterial;
  private fills: THREE.Mesh;
  private over: THREE.Mesh;
  private glaze: THREE.Mesh;
  private knife: THREE.Mesh;
  private trimmer: THREE.Mesh;
  private cracks: THREE.Mesh;
  private jar: THREE.Mesh;
  private jarTex: THREE.CanvasTexture;
  private jarMat: THREE.MeshStandardMaterial;
  private drawn = '';
  /** 다 된 단계 수 0~5 */
  private n = 0;
  /** 하는 중인 단계(-1 없음)와 진행 0~1 */
  private doing = -1;
  private k = 0;
  private clay = 0;
  private fit = 0;
  private crack = false;
  private idle = 0;
  private ui: { b: HTMLButtonElement[]; clay: Picks; fit: Picks; fitBox: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, INLAY, X);
    const g = f.g;
    f.still([paint(cylY(0.24, 0.05, -0.62, 0.025, 0, 40), COL.woodDark), paint(box(BW + 0.16, 0.05, BD + 0.14, OX, 0.025, 0), COL.woodDark), ...[-1, 1].map((s) => paint(box(0.06, OY - 0.05, BD, OX + s * (BW / 2 - 0.06), 0.05 + (OY - 0.05) / 2, 0), COL.wood))]);
    this.bodyMat = skin(RAW, 0.8);
    this.fillMat = skin(RED[0], 0.8);
    const at = (m: THREE.Mesh): THREE.Mesh => {
      m.position.set(OX, OY, 0);
      g.add(m);
      return m;
    };
    this.blocks = [0, 1, 2, 3].map((i) => at(new THREE.Mesh(slabG(top(i), BD), this.bodyMat)));
    // 메운 흙(홈과 꼭 같은 꼴)과 겉에 넘친 흙
    this.fills = at(new THREE.Mesh(join(GX.map((x) => slabG([[x - GW * 0.7, BH - GH], [x + GW * 0.7, BH - GH], [x + GW, BH], [x - GW, BH]], BD + 0.002))), this.fillMat));
    this.over = at(new THREE.Mesh(join(GX.map((x) => slabG([[x - GW - 0.07, BH], [x + GW + 0.07, BH], [x + GW + 0.03, BH + 0.03], [x, BH + 0.042], [x - GW - 0.03, BH + 0.03]], BD + 0.002))), this.fillMat));
    this.glaze = at(new THREE.Mesh(box(BW, 0.026, BD, 0, BH + 0.0135, 0), new THREE.MeshStandardMaterial({ color: 0xa9d8c4, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.05 })));
    this.knife = at(new THREE.Mesh(join([paint(slabG([[0, 0], [0.028, 0.075], [-0.028, 0.075]], 0.02), COL.steel), paint(cylY(0.018, 0.26, 0, 0.2, 0, 14), COL.wood)].map((q) => q.rotateZ(-0.5))), f.c.M.vc));
    this.trimmer = at(new THREE.Mesh(join([paint(box(0.016, 0.07, BD * 0.9, 0, 0.035, 0), COL.steel), paint(cylY(0.018, 0.2, 0, 0.17, 0, 14), COL.wood)].map((q) => q.rotateZ(-0.45))), f.c.M.vc));
    const crack: THREE.BufferGeometry[] = [];
    for (const x of GX) for (const s of [-1, 1]) crack.push(paint(slabG([[x + s * GW * 0.95, BH + 0.001], [x + s * (GW + 0.035), BH - 0.09], [x + s * (GW + 0.012), BH - 0.16], [x + s * (GW + 0.055), BH - 0.23], [x + s * (GW + 0.05), BH - 0.23], [x + s * (GW - 0.002), BH - 0.16], [x + s * (GW + 0.02), BH - 0.09]].map((q) => q as V2), BD + 0.006), 0x1c1410));
    this.cracks = at(new THREE.Mesh(join(crack), f.c.M.vc));
    // 병: 무늬 띠를 캔버스로
    this.jarTex = canvasTex(1024, 512, () => undefined);
    this.jarMat = new THREE.MeshStandardMaterial({ map: this.jarTex, roughness: 0.75 });
    this.jar = new THREE.Mesh(lathe(curve(JAR), 56), this.jarMat);
    this.jar.position.set(-0.62, 0.05, 0);
    this.jar.castShadow = true;
    g.add(this.jar);
    const L = X.labels;
    f.label(L.cut, OX, OY + BH + 0.34, -0.1);
    f.label(L.body, OX - 0.42, OY + 0.07, BD / 2 + 0.02);
    this.tags = [f.tag(g, L.groove, OX + 0.4, OY + 0.07, BD / 2 + 0.02), f.tag(g, L.fill, OX + 0.4, OY + 0.07, BD / 2 + 0.02), f.tag(g, L.glaze, OX - BW / 2 - 0.1, OY + BH + 0.05, BD / 2 + 0.02)];
    DEV.report[INLAY.id] = () => ({ n: this.n, doing: this.doing, clay: this.clay, fit: this.fit, crack: this.crack, done: this.done, result: this.res?.kind() });
  }
  private tags: THREE.Mesh[];

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const clay = picks(b, 'clay', X.clay, 0, (i) =>
      this.act(() => {
        // 이미 메웠으면 흙을 바꿀 수 없다
        this.fresh();
        if (this.n >= 2 || this.doing === 1) this.res?.set('info', X.again);
        else this.clay = i;
        this.sync();
      })
    );
    const fitBox = el('div');
    b.appendChild(fitBox);
    const fit = picks(fitBox, 'fit', X.fit, -1, (i) =>
      this.act(() => {
        this.fresh();
        if (this.n >= 2 || this.doing === 1) this.res?.set('info', X.again);
        else this.fit = i;
        this.sync();
      })
    );
    const buttons = X.steps.map((t, i) => btn(t, `step${i}`, () => this.act(() => this.press(i)), 'mk-btn mk-btn-primary'));
    addRow(b, ...buttons);
    this.ui = { b: buttons, clay, fit, fitBox };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.n = 0;
    this.doing = -1;
    this.k = 0;
    this.clay = 0;
    this.fit = 0;
    this.crack = false;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.clay.set(this.clay);
    u.fit.set(this.fit);
    show(u.fitBox, !this.easy);
    u.b.forEach((b, i) => b.classList.toggle('crf-blink', this.easy && !this.done && this.doing < 0 && i === this.n));
  }
  /** 터진 그릇이 놓여 있으면 새 그릇으로 */
  private fresh(): void {
    if (!this.crack) return;
    this.crack = false;
    this.n = 0;
    this.res?.set('', '');
  }
  private press(i: number): void {
    if (this.doing >= 0) return;
    this.fresh();
    const bad = (t: string): void => {
      this.res?.set('bad', t);
      this.sync();
    };
    if (i < this.n) return this.res?.set('info', X.again);
    if (i > this.n) {
      if (i === 4 && this.n < 2) return bad(X.noFire[this.n]!);
      if (this.n === 0) return bad(i === 2 ? X.noOver : X.noGroove);
      if (this.n === 1) return bad(i === 2 ? X.noOver : X.noFill);
      if (this.n === 2) return bad(X.noTrim);
      return bad(X.noGlaze);
    }
    this.doing = i;
    this.k = 0;
    this.res?.set('', '');
    this.sync();
  }
  private did(): void {
    const i = this.doing;
    this.doing = -1;
    this.n = i + 1;
    if (i < 4) this.res?.set('info', fill(X.said[i]!, { 흙: X.clay[this.clay]! }));
    else if (this.fit) {
      this.crack = true;
      this.res?.set('bad', X.crack);
    } else this.finish(X.ok[this.clay]!);
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    return [0, 1, 2, 3, 4].map((i) => [0.5 + i * 2.6, () => this.press(i)]);
  }

  tick(dt: number, time: number): void {
    let n = this.n;
    let d = this.doing;
    let k = this.k;
    let clay = this.clay;
    if (!this.open) {
      this.idle = (this.idle + dt) % 32;
      const q = (this.idle % 16) / 2;
      clay = this.idle < 16 ? 0 : 1;
      n = Math.min(5, Math.floor(q));
      d = q < 5 && q % 1 > 0.35 ? n : -1;
      k = clamp01(((q % 1) - 0.35) / 0.65);
    } else if (d >= 0) {
      this.k = k = Math.min(1, this.k + dt / 1.5);
      if (k >= 1) {
        this.did();
        n = this.n;
        d = -1;
      }
    }
    const cut = n >= 1 ? 3 : d === 0 ? Math.min(3, Math.floor(k * 3.3)) : 0;
    this.blocks.forEach((m, i) => (m.visible = i === cut));
    const fired = n >= 5 ? 1 : d === 4 ? k : 0;
    const pal = clay ? WHITE : RED;
    this.bodyMat.color.setHex(RAW).lerp(new THREE.Color(FIRED), fired);
    this.fillMat.color.setHex(pal[0]).lerp(new THREE.Color(pal[1]), fired);
    const glow = d === 4 ? Math.sin(Math.PI * k) : 0;
    for (const m of [this.bodyMat, this.fillMat, this.jarMat]) {
      m.emissive.setHex(0xff5a1c);
      m.emissiveIntensity = glow * 0.55;
    }
    const fk = n >= 2 ? 1 : d === 1 ? k : 0;
    this.fills.visible = fk > 0.02;
    // 홈 바닥에서 위로 차오르게
    this.fills.scale.y = lerp(0.2, 1, fk);
    this.fills.position.y = OY + (BH - GH) * (1 - this.fills.scale.y);
    this.over.visible = (n === 2 && d !== 2) || (d === 1 && k > 0.85) || (d === 2 && k < 0.98);
    const tr = d === 2 ? k : 0;
    // 다듬는 동안: 왼쪽부터 걷어 낸다
    this.over.scale.x = 1 - tr;
    this.over.position.x = OX + (tr * BW) / 2;
    this.trimmer.visible = d === 2;
    this.trimmer.position.set(OX - BW / 2 + tr * BW, OY + BH + 0.002, 0);
    this.knife.visible = d === 0;
    const gi = Math.min(2, Math.floor(k * 3));
    this.knife.position.set(OX + GX[gi]! + Math.sin(time * 9) * 0.03, OY + BH - 0.06, lerp(-BD / 2, BD / 2, (k * 3) % 1));
    const gk = n >= 4 ? 1 : d === 3 ? k : 0;
    this.glaze.visible = gk > 0.01;
    this.glaze.scale.x = Math.max(0.01, gk);
    this.glaze.position.x = OX - (BW / 2) * (1 - gk);
    this.cracks.visible = this.open && this.crack;
    this.tags[0]!.visible = cut === 3 && fk < 0.02;
    this.tags[1]!.visible = fk > 0.5;
    this.tags[2]!.visible = gk > 0.9;
    this.paintJar(n, d, k, pal, fired);
    this.jar.rotation.y += dt * 0.25;
    this.jarMat.roughness = n >= 4 ? 0.25 : 0.75;
  }
  /** 병의 무늬: 국화 여섯 송이와 두 줄. 단계가 바뀔 때만 다시 그린다 */
  private paintJar(n: number, d: number, k: number, pal: [number, number], fired: number): void {
    const cut = n >= 1 ? 1 : d === 0 ? k : 0;
    const fil = n >= 2 ? 1 : d === 1 && k > 0.5 ? 1 : 0;
    const over = fil && n < 3;
    const key = [Math.round(cut * 8), fil, over, pal[0], fired >= 1 ? 'end' : Math.floor(fired * 6), this.crack].join();
    if (key === this.drawn) return;
    this.drawn = key;
    const cv = this.jarTex.image as HTMLCanvasElement;
    const g = cv.getContext('2d')!;
    const mix = (a: number, b: number): string => `#${new THREE.Color(a).lerp(new THREE.Color(b), fired).getHexString()}`;
    g.fillStyle = mix(RAW, FIRED);
    g.fillRect(0, 0, 1024, 512);
    const ink = fil ? mix(pal[0], pal[1]) : hex(0x6e5f4a);
    const cnt = Math.round(cut * 8);
    if (cnt > 0) {
      // 병 높이의 가운데 띠(그림의 위 = 병의 위)
      g.fillStyle = ink;
      for (const y of [150, 330]) g.fillRect(0, y, (1024 * cnt) / 8, 9);
      for (let i = 0; i < cnt; i++) {
        const x = 64 + i * 128;
        if (over) {
          g.globalAlpha = 0.55;
          g.beginPath();
          g.arc(x, 244, 58, 0, 7);
          g.fill();
          g.globalAlpha = 1;
        }
        for (let a = 0; a < 10; a++) {
          g.save();
          g.translate(x, 244);
          g.rotate((a * Math.PI) / 5);
          g.beginPath();
          g.ellipse(0, -31, 7.5, 17, 0, 0, 7);
          g.fill();
          g.restore();
        }
        g.beginPath();
        g.arc(x, 244, 9, 0, 7);
        g.fill();
      }
    }
    if (this.crack) {
      g.strokeStyle = '#1c1410';
      g.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.moveTo(64 + i * 128, 170);
        g.lineTo(80 + i * 128, 230);
        g.lineTo(58 + i * 128, 270);
        g.lineTo(84 + i * 128, 330);
        g.stroke();
      }
    }
    this.jarTex.needsUpdate = true;
  }
}

export function buildInlay(f: Frame): Part {
  const l = new InlayLab(f);
  l.mount({ dist: 2.35, h: 0.75, look: 0.4, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
