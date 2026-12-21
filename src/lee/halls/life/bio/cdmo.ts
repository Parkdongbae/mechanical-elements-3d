// life-cdmo — 위탁 개발·생산: 긴 받침 위에 줄여 만든 건물 모형 둘(왼쪽 「의약품 회사」, 오른쪽 「위탁 회사」 — 이름·로고 없음),
// 앞에 「후보 물질 → 개발 → 시험 생산 → 상업 생산」 카드 네 장(다시 그리는 판 하나). 「맡기기」를 누르면 위쪽 투명 관을 따라
// 빛 점이 의약품 회사에서 위탁 회사로 가고, 만든 약 상자가 아래쪽 길을 따라 맡긴 회사로 돌아간다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FlowDots } from '../../../../musk/kit/fx';
import { COOL, boxPlinth, light, type Ctx } from '../common';
import { BIO } from '../data';
import { Board, Demo, Say, type Disp, clamp01, focusFit, head, mat, rrect, sbox, scyl, smooth, tail, tagSheet2, txt, addStatic } from './util';

const D = BIO.cdmo;
const U = BIO.cdmoUi;

export const CDMO_POS: [number, number] = [17.4, 7.4];

interface CdmoState {
  /** 지금 밝힌 카드(-1 없음) */
  card: number;
  /** 본 카드 수(차례대로) */
  seen: number;
  /** 맡기기 움직임 시간(-1 = 쉼) */
  sendT: number;
  done: boolean;
  auto: boolean;
}

function drawCards(g: CanvasRenderingContext2D, w: number, h: number, s: CdmoState): void {
  g.clearRect(0, 0, w, h);
  const n = 4;
  const gap = 24;
  const cw = (w - gap * (n + 1) - 60 * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const x = gap + i * (cw + gap + 60);
    const on = i === s.card;
    const seen = i < s.seen;
    g.fillStyle = on ? '#d9b26a' : seen ? '#26384a' : '#16202b';
    rrect(g, x, 10, cw, h - 20, 22);
    g.fill();
    g.strokeStyle = on ? '#fff3d6' : '#4a5a6a';
    g.lineWidth = 5;
    rrect(g, x, 10, cw, h - 20, 22);
    g.stroke();
    txt(g, `${i + 1}`, x + 26, 70, 44, on ? '#1b2230' : '#9fb0c2');
    txt(g, U.cards[i]!, x + cw / 2, h / 2 + 22, 56, on ? '#1b2230' : '#ffffff', 'center');
    if (i < n - 1) {
      // 카드 사이 화살표
      const ax = x + cw + gap / 2 + 30;
      g.fillStyle = seen ? '#d9b26a' : '#5a6878';
      g.beginPath();
      g.moveTo(ax - 18, h / 2 - 24);
      g.lineTo(ax + 18, h / 2);
      g.lineTo(ax - 18, h / 2 + 24);
      g.closePath();
      g.fill();
    }
  }
}

class CdmoExp implements Experience {
  private demo = new Demo();
  private say: Say | null = null;
  private pick: { el: HTMLElement; set(i: number): void } | null = null;
  private btnSend: HTMLButtonElement | null = null;
  private btnDemo: HTMLButtonElement | null = null;
  private result: HTMLElement | null = null;
  private wasSending = false;
  active = false;
  constructor(
    private s: CdmoState,
    private redraw: () => void
  ) {}
  private choose(i: number): void {
    const s = this.s;
    if (i > s.seen) {
      this.pick?.set(s.card);
      this.say?.set('bad', U.order);
      return;
    }
    s.card = i;
    if (i === s.seen) s.seen = i + 1;
    this.pick?.set(i);
    this.say?.set('info', `${U.cards[i]} — ${U.says[i]}${s.seen >= 4 && i === 3 ? ` ${U.allCards}` : ''}`);
    this.btnSend?.classList.toggle('mk-btn-primary', s.seen >= 4);
    this.redraw();
    sfx('blip');
  }
  private send(): void {
    const s = this.s;
    if (s.sendT >= 0) return;
    s.sendT = 0;
    this.wasSending = true;
    this.say?.set('info', U.sending);
  }
  private reset(): void {
    this.stopDemo();
    Object.assign(this.s, { card: -1, seen: 0, sendT: -1, done: false });
    this.pick?.set(-1);
    this.btnSend?.classList.remove('mk-btn-primary');
    if (this.result) this.result.style.display = 'none';
    this.say?.set('info', U.pickCard);
    this.redraw();
  }
  private startDemo(): void {
    this.reset();
    if (this.btnDemo) this.btnDemo.textContent = BIO.flowUi.demoStop;
    this.demo.start([
      [0.4, () => this.choose(0)],
      [2.4, () => this.choose(1)],
      [4.4, () => this.choose(2)],
      [6.4, () => this.choose(3)],
      [8.6, () => this.send()],
      [15.5, () => { if (this.btnDemo) this.btnDemo.textContent = BIO.common.demo; }]
    ]);
  }
  private stopDemo(): void {
    if (!this.demo.running) return;
    this.demo.stop();
    if (this.btnDemo) this.btnDemo.textContent = BIO.common.demo;
  }
  enter(x: ExperienceCtx): void {
    this.active = true;
    this.s.auto = false;
    head(x, D);
    this.say = new Say(x.panel.text([''], 'mk-exp-note'));
    this.pick = x.panel.choices(U.cards, (i) => { this.stopDemo(); this.choose(i); }, -1);
    this.btnSend = x.panel.button(U.send, () => { this.stopDemo(); this.send(); });
    this.btnDemo = x.panel.button(BIO.common.demo, () => (this.demo.running ? this.stopDemo() : this.startDemo()));
    x.panel.button(BIO.common.reset, () => this.reset());
    this.result = x.panel.text([U.done], '');
    this.result.style.display = 'none';
    tail(x, D);
    x.panel.text([U.model], 'mk-exp-note');
    this.reset();
    const [px, pz] = CDMO_POS;
    focusFit(x, { pos: [px, 2.9, pz + 5.6], target: [px, 1.1, pz - 0.6] });
    x.setOrbitLimits(2.5, 11);
  }
  tick(dt: number): void {
    this.demo.update(dt);
    if (!this.active) return;
    const s = this.s;
    if (this.wasSending && s.sendT > 2.6 && s.sendT - dt <= 2.6) this.say?.set('info', U.back);
    if (this.wasSending && s.done) {
      this.wasSending = false;
      this.say?.set('ok', U.done);
      if (this.result) this.result.style.display = '';
      sfx('ok');
    }
  }
  update(): void {}
  exit(): void {
    this.active = false;
    this.demo.stop();
    Object.assign(this.s, { card: -1, seen: 0, sendT: -1, done: false, auto: true });
    this.redraw();
    this.say = null;
    this.pick = null;
    this.btnSend = this.btnDemo = null;
    this.result = null;
  }
  state(): Record<string, unknown> {
    return { ...this.s };
  }
}

export function buildCdmo(c: Ctx): Disp & { exp: CdmoExp } {
  const [ox, oz] = CDMO_POS;
  const bright = c.bright;
  const TOP = 0.8;
  const PZ = oz - 0.9; // 받침 가운데(전시대 자리보다 북쪽)
  boxPlinth(c, ox, PZ, 2.7, 0.85, TOP);
  const wall = mat(c, 'mdlWall', () => new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.6, metalness: 0.02 }));
  const wall2 = mat(c, 'mdlWall2', () => new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.55, metalness: 0.05 }));
  const glassy = mat(c, 'mdlGlass', () => new THREE.MeshStandardMaterial({ color: 0x5f86a8, roughness: 0.15, metalness: 0.4 }));
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const ground = mat(c, 'mdlGround', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb7c2b0 : 0x55624f, roughness: 0.9 }));

  // 왼쪽: 의약품 회사(사무동 + 연구동)
  const LX = ox - 1.75;
  sbox(c, ground, 1.5, 0.02, 1.2, LX, TOP + 0.01, PZ);
  sbox(c, wall, 0.5, 0.9, 0.45, LX - 0.25, TOP + 0.02 + 0.45, PZ - 0.1);
  for (let k = 0; k < 6; k++) sbox(c, glassy, 0.51, 0.05, 0.46, LX - 0.25, TOP + 0.12 + k * 0.14, PZ - 0.1);
  sbox(c, wall2, 0.8, 0.32, 0.5, LX + 0.35, TOP + 0.02 + 0.16, PZ + 0.1);
  for (let k = 0; k < 2; k++) sbox(c, glassy, 0.81, 0.04, 0.51, LX + 0.35, TOP + 0.12 + k * 0.12, PZ + 0.1);
  // 오른쪽: 위탁 회사(긴 공장동 + 배양 통 넷 + 높은 동)
  const RX = ox + 1.6;
  sbox(c, ground, 1.8, 0.02, 1.2, RX, TOP + 0.01, PZ);
  sbox(c, wall, 1.3, 0.34, 0.6, RX - 0.1, TOP + 0.02 + 0.17, PZ + 0.15);
  sbox(c, wall2, 1.32, 0.03, 0.62, RX - 0.1, TOP + 0.37, PZ + 0.15);
  sbox(c, wall, 0.45, 0.6, 0.45, RX + 0.6, TOP + 0.02 + 0.3, PZ - 0.3);
  for (let k = 0; k < 3; k++) sbox(c, glassy, 0.46, 0.04, 0.46, RX + 0.6, TOP + 0.15 + k * 0.15, PZ - 0.3);
  for (let k = 0; k < 4; k++) {
    scyl(c, steel, 0.08, 0.36, RX - 0.65 + k * 0.24, TOP + 0.02 + 0.18, PZ - 0.32, 16);
    addStatic(c, new THREE.SphereGeometry(0.08, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel, RX - 0.65 + k * 0.24, TOP + 0.38, PZ - 0.32);
  }

  // 위쪽 길(맡기기): 투명 관 아치 — 빛 점은 맡길 때만
  const a0 = new THREE.Vector3(LX - 0.25, TOP + 1.05, PZ - 0.1);
  const a1 = new THREE.Vector3(RX - 0.1, TOP + 0.55, PZ + 0.15);
  const arc = new THREE.QuadraticBezierCurve3(a0, new THREE.Vector3(ox, TOP + 1.9, PZ - 0.05), a1);
  const tubeMat = mat(c, 'tube', () => new THREE.MeshPhysicalMaterial({ color: 0xe4f1f7, transparent: true, opacity: bright ? 0.42 : 0.3, roughness: 0.08, depthWrite: false }));
  addStatic(c, new THREE.TubeGeometry(arc, 60, 0.035, 8, false), tubeMat, 0, 0, 0);
  // 화살촉(위탁 회사 쪽)
  const tipMat = mat(c, 'tip', () => new THREE.MeshStandardMaterial({ color: 0xd9b26a, metalness: 0.4, roughness: 0.4 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 14), tipMat);
  const tan = arc.getTangent(1);
  tip.position.copy(a1).addScaledVector(tan, 0.04);
  tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  c.statics.add(tip);
  const dots = new FlowDots(arc, { count: 18, color: 0xd9b26a, size: 0.07, speed: 0.9 });
  dots.visible = false;
  c.kit.root.add(dots);
  // 아래쪽 길(돌아가기): 건물 앞을 지나는 낮은 아치 — 약 상자가 움직인다.
  // (받침 앞 가장자리에 두었더니 앞의 카드 판에 가려 체험 카메라에서 상자가 보이지 않았다)
  const back = new THREE.QuadraticBezierCurve3(new THREE.Vector3(RX - 0.45, TOP + 0.42, PZ + 0.5), new THREE.Vector3(ox, TOP + 0.95, PZ + 0.5), new THREE.Vector3(LX + 0.5, TOP + 0.42, PZ + 0.5));
  addStatic(c, new THREE.TubeGeometry(back, 40, 0.014, 6, false), tipMat, 0, 0, 0);
  const tip2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 12), tipMat);
  const tan2 = back.getTangent(1);
  tip2.position.copy(back.getPoint(1)).addScaledVector(tan2, 0.04);
  tip2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan2);
  c.statics.add(tip2);
  const box = new THREE.Group();
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.14), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 }));
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.03, 0.145), new THREE.MeshStandardMaterial({ color: 0x3f8fe8, roughness: 0.4 }));
  box.add(boxMesh, band);
  box.scale.setScalar(1.4); // 체험 카메라 거리에서도 보이게
  box.visible = false;
  c.kit.root.add(box);

  // 카드 판(받침 앞, 비스듬히)
  const s: CdmoState = { card: -1, seen: 0, sendT: -1, done: false, auto: true };
  const cards = new Board(2048, 300, 4.4, 0.64, (g, w, h) => drawCards(g, w, h, s), { transparent: true, front: true }); // 뒤(북쪽)에서 보면 뒤집힌 글이라 앞면만
  cards.mesh.position.set(ox, TOP + 0.1, PZ + 1.02);
  cards.mesh.rotation.x = -1.0;
  c.kit.root.add(cards.mesh);
  sbox(c, c.M.plinthTop, 4.9, 0.04, 0.5, ox, TOP + 0.02, PZ + 0.95 - 0.02);

  const sheet = tagSheet2(
    [
      { text: U.client, pos: [LX, TOP + 1.3, PZ + 0.35] },
      { text: U.maker, pos: [RX, TOP + 0.95, PZ + 0.55] },
      { text: U.send, pos: [ox, TOP + 1.95, PZ - 0.05], color: 0xd9b26a },
      { text: U.model, pos: [ox, TOP + 0.22, PZ - 0.3], color: 0x8fb0d0 } // 돌아가는 아치 뒤 아래(상자가 지나며 가리지 않게)
    ],
    0.1
  );
  c.kit.root.add(sheet);
  light(c, [ox, 6.6, PZ + 4.0], [ox, TOP + 0.4, PZ], { color: COOL, intensity: 320, angle: 0.48, lens: 'cool' });

  const exp = new CdmoExp(s, () => cards.redraw());
  let autoT = 0;
  const tmp = new THREE.Vector3();
  return {
    object: new THREE.Group(),
    experience: exp,
    exp,
    update(dt) {
      exp.tick(dt);
      // 저절로 도는 모습: 카드가 차례로 밝고, 맡기기·돌아가기가 되풀이된다
      if (s.auto) {
        autoT += dt;
        const cyc = autoT % 14;
        const want = cyc < 8 ? Math.floor(cyc / 2) : -1;
        if (want !== s.card) {
          s.card = want;
          s.seen = want < 0 ? 4 : want + 1;
          cards.redraw();
        }
        if (cyc >= 8 && s.sendT < 0) s.sendT = 0;
      }
      if (s.sendT >= 0) {
        s.sendT += dt;
        const t = s.sendT;
        dots.visible = t < 2.6;
        dots.update(dt);
        box.visible = t >= 2.6 && t < 5.4;
        if (box.visible) {
          const u = smooth(0, 1, clamp01((t - 2.6) / 2.6));
          back.getPointAt(u, tmp);
          box.position.set(tmp.x, tmp.y + 0.08, tmp.z);
        }
        if (t >= 5.6) {
          s.sendT = -1;
          dots.visible = false;
          box.visible = false;
          if (!s.auto) s.done = true;
        }
      }
    },
    dispose() {
      cards.dispose();
    }
  };
}
