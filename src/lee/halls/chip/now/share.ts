// chip-share 메모리 점유율 읽기: 막대 둘(디램 매출 기준, 낸드 출하량/매출 고르기). 삼성전자 값만 쓴다(총지휘 판정).
// 카운터포인트 조사 · 2026년 3분기. 「순위는 분기마다 바뀔 수 있어요」를 같은 판에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Board, focusFit, light, ease, NOW_COLOR, type Ctx } from '../common';
import { TEXT } from '../data';
import { mat, sbox, txt } from './util';

const T = TEXT.now.share;
export const SHARE_POS: [number, number] = [23.4, 13.2];
const OX = SHARE_POS[0];
const OZ = SHARE_POS[1];
const BH = 0.3; // 받침 높이
const PPM = 0.02; // 1% 당 높이(m)
const DRAM = 38;
const NAND = [24, 28];

export interface ShareDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildShare(c: Ctx): ShareDisplay {
  const bright = c.bright;
  const baseM = mat(c, 'now:shareBase', () => new THREE.MeshStandardMaterial({ color: bright ? 0xe6edf4 : 0x2c3542, metalness: 0.2, roughness: 0.4 }));
  sbox(c, baseM, 3.8, BH, 1.5, OX, BH / 2, OZ);
  sbox(c, c.M.glowNow, 3.82, 0.03, 1.52, OX, 0.04, OZ);
  c.kit.collider.addBox(OX, OZ, 1.95, 0.8);
  light(c, [OX - 1.2, 7.1, OZ - 3.4], [OX - 0.4, 1.2, OZ], { color: 0xdcefff, intensity: 330, angle: 0.55, lens: 'cool' });
  light(c, [OX + 1.6, 7.1, OZ - 3.4], [OX + 0.9, 1.2, OZ], { color: 0xdcefff, intensity: 260, angle: 0.5, lens: 'cool' });

  const g = new THREE.Group();
  const S = { metric: 0, dram: DRAM, nand: NAND[0]!, nandT: NAND[0]!, flash: 0 };

  // 뒤판: 눈금과 값 글자
  const BW = 3.6;
  const BHh = 2.6;
  const CW = 1200;
  const CH = Math.round((CW * BHh) / BW);
  const ppm = CW / BW;
  const board = new Board(CW, CH, BW, BHh, (cg, w, h) => {
    cg.fillStyle = bright ? '#0f2438' : '#0b1626';
    cg.fillRect(0, 0, w, h);
    cg.fillStyle = '#8fd8ff';
    cg.fillRect(0, 0, w, 10);
    txt(cg, T.source, 40, 60, 40, '#ffffff', 'left', 900);
    txt(cg, T.rank, 40, 112, 32, '#ffd36b', 'left', 800);
    // 눈금(0~100%)
    const y0 = h - 0;
    for (let i = 0; i < 5; i++) {
      const p = i * 25;
      const y = y0 - p * PPM * ppm;
      cg.strokeStyle = i === 4 ? 'rgba(143,216,255,0.8)' : 'rgba(143,216,255,0.35)';
      cg.lineWidth = i === 0 ? 4 : 2;
      cg.setLineDash(i === 0 ? [] : [14, 10]);
      cg.beginPath();
      cg.moveTo(100, y - 1);
      cg.lineTo(w - 40, y - 1);
      cg.stroke();
      cg.setLineDash([]);
      txt(cg, T.pct[i]!, 90, y - 8, 28, '#cfe6fb', 'right', 700);
    }
    // 값 글자(막대 위)
    const colX = [w / 2 - 0.9 * ppm, w / 2 + 0.9 * ppm];
    const vals = [S.dram, S.nand];
    vals.forEach((v, i) => {
      const y = y0 - v * PPM * ppm - 0.72 * ppm * 0.0;
      txt(cg, `${Math.round(v)}%`, colX[i]!, y - 0.1 * ppm - 4, 72, i === 0 ? '#7fd1ff' : '#8ff0d8', 'center', 900);
    });
    txt(cg, `${T.dram} · ${T.who}`, colX[0]!, 172, 34, '#7fd1ff', 'center', 900);
    txt(cg, `${T.nand} · ${T.who}`, colX[1]!, 172, 34, '#8ff0d8', 'center', 900);
  });
  board.mesh.position.set(0, BH + BHh / 2, 0.85);
  board.mesh.rotation.y = Math.PI;
  g.add(board.mesh);

  // 막대(받침 위에 서 있다): 눈금판 앞
  const cols = [mat(c, 'now:colDram', () => new THREE.MeshStandardMaterial({ color: 0x3aa6e0, metalness: 0.2, roughness: 0.3, emissive: 0x1a5f8c, emissiveIntensity: 0.6 })), mat(c, 'now:colNand', () => new THREE.MeshStandardMaterial({ color: 0x35c9b0, metalness: 0.2, roughness: 0.3, emissive: 0x157a6b, emissiveIntensity: 0.6 }))];
  const geo = new THREE.BoxGeometry(0.8, 1, 0.8);
  geo.translate(0, 0.5, 0);
  const bars = cols.map((m, i) => {
    const b = new THREE.Mesh(geo, m);
    b.position.set(i === 0 ? 0.9 : -0.9, BH, 0.0);
    g.add(b);
    return b;
  });
  // 100% 높이의 가는 틀(막대가 어디까지 갈 수 있는지)
  const frames: THREE.BufferGeometry[] = [];
  for (const x of [0.9, -0.9]) {
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.8, 100 * PPM, 0.8));
    e.translate(x, BH + 50 * PPM, 0);
    const p = new THREE.BufferGeometry();
    p.setAttribute('position', e.getAttribute('position'));
    frames.push(p);
  }
  const frame = new THREE.LineSegments(mergeGeometries(frames, false)!, new THREE.LineBasicMaterial({ color: bright ? 0x4a5d73 : 0x8fb0d0, transparent: true, opacity: 0.7 }));
  g.add(frame);

  // 앞 글판: 막대 이름·기준
  const foot = new Board(1200, 140, 3.6, 0.42, (cg, w, h) => {
    cg.fillStyle = bright ? '#0f2438' : '#0b1626';
    cg.fillRect(0, 0, w, h);
    cg.fillStyle = '#8fd8ff';
    cg.fillRect(0, 0, 10, h);
    txt(cg, `${T.dram} · ${T.basisDram}`, w / 2 - 0.9 * ppm, 82, 44, '#7fd1ff', 'center', 900);
    txt(cg, `${T.nand} · ${T.basisNand(S.metric)}`, w / 2 + 0.9 * ppm, 82, 44, '#8ff0d8', 'center', 900);
  });
  foot.mesh.position.set(0, BH * 0.5, -0.755);
  foot.mesh.rotation.y = Math.PI;
  g.add(foot.mesh);

  const apply = (): void => {
    bars[0]!.scale.y = Math.max(0.001, S.dram * PPM);
    bars[1]!.scale.y = Math.max(0.001, S.nand * PPM);
  };
  apply();

  const exp = new ShareExp(S, (i) => {
    S.metric = i;
    S.nandT = NAND[i]!;
    cols[1]!.emissiveIntensity = 0.6;
    foot.redraw();
  }, SHARE_POS);

  let drawn = -1;
  return {
    object: g,
    experience: exp,
    update(dt) {
      const prev = S.nand;
      S.nand = ease(S.nand, S.nandT, dt, 7);
      if (Math.abs(S.nand - S.nandT) < 0.02) S.nand = S.nandT;
      apply();
      const key = Math.round(S.nand * 10);
      if (S.nand !== prev && key !== drawn) {
        drawn = key;
        board.redraw();
      }
      exp.tick(dt);
    },
    dispose() {
      board.tex.dispose();
      foot.tex.dispose();
      geo.dispose();
    }
  };
  void NOW_COLOR;
}

class ShareExp implements Experience {
  private pick: { set(i: number): void } | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private demoBtn: HTMLButtonElement | null = null;
  private demo = false;
  private demoT = 0;
  private lastI = -1;

  constructor(
    private S: { metric: number },
    private setMetric: (i: number) => void,
    private pos: [number, number]
  ) {}

  private choose(i: number, fromUi = false): void {
    this.setMetric(i);
    if (!fromUi) this.pick?.set(i);
    const v = NAND[i]!;
    const [big, title, note] = T.card(`${T.nand} · ${T.pick[i]}`, v);
    this.card?.set(big, title, note);
    this.lastI = i;
  }

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, TEXT.now.kickerOf(T.area));
    x.panel.text(T.intro);
    x.panel.text(T.pickTitle, 'mk-exp-note');
    this.pick = x.panel.choices(T.pick as unknown as string[], (i) => {
      this.stopDemo();
      this.choose(i, true);
    }, this.S.metric);
    this.card = x.panel.card();
    this.choose(this.S.metric, true);
    this.demoBtn = x.panel.button(TEXT.now.demo, () => (this.demo ? this.stopDemo() : this.startDemo()), true);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(T.stale, 'mk-exp-note');
    const [px, pz] = this.pos;
    focusFit(x, { pos: [px - 0.6, 1.9, pz - 5.6], target: [px, 1.4, pz] });
    x.setOrbitLimits(2.5, 10);
  }

  private startDemo(): void {
    this.demo = true;
    this.demoT = 0;
    if (this.demoBtn) this.demoBtn.textContent = TEXT.now.demoStop;
  }
  private stopDemo(): void {
    this.demo = false;
    if (this.demoBtn) this.demoBtn.textContent = TEXT.now.demo;
  }

  tick(dt: number): void {
    if (!this.demo) return;
    this.demoT += dt;
    const i = Math.floor(this.demoT / 2.2) % 2;
    if (i !== this.lastI) this.choose(i);
    if (this.demoT > 13) this.stopDemo();
  }

  update(): void {}

  exit(): void {
    this.stopDemo();
    this.setMetric(0);
  }
}
