// screen-amoled-start 「스스로 빛나는 화면의 시작」(다음 세대): 연표 판(값 S104·S105만) + 판 아래 연표 막대(빛나는 표지가 움직인다).
// 표지를 2007년 9월·2008년 8월 칸에 맞추면 그 칸에 회사 이름이 나타난다(어느 회사의 일인지 따로 표시 — 개인의 일로 쓰지 않음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { roundRect } from '../../../../musk/kit/text';
import { type Ctx, MID, light, tagSheet } from '../common';
import { PANEL } from '../data';
import { Board, Demo, type Disp, ease, focusFit, head, tail, txt } from './util';

export const AMOLED_POS: [number, number] = [7.7, 7.4];
const BW = 3.2;
const BH = 1.5;
const BY = 1.55;
/** 연표 시작·끝(해, 소수는 달) */
const Y0 = 2006.5;
const Y1 = 2009.3;
const CELLS = [2007 + 8.5 / 12, 2008 + 7.5 / 12];

export function buildAmoled(c: Ctx): Disp {
  const T = PANEL.amoledStart;
  const [OX, OZ] = AMOLED_POS;
  light(c, [OX, 6.0, OZ + 3.2], [OX, 1.4, OZ], { color: MID, intensity: 150, angle: 0.42, lens: 'mid' });

  const g = new THREE.Group();
  g.name = 'screen-amoled-start';
  // 받침 다리·틀(정적)
  for (const dx of [-BW / 2 + 0.15, BW / 2 - 0.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, BY - BH / 2, 0.08), c.M.frame);
    post.position.set(OX + dx, (BY - BH / 2) / 2, OZ - 0.06);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.6), c.M.frame);
    foot.position.set(OX + dx, 0.025, OZ - 0.06);
    c.statics.add(post, foot);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.06), c.M.caseBlack);
  back.position.set(OX, BY, OZ - 0.06);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.12, 0.03, 0.08), c.M.glow);
  rim.position.set(OX, BY + BH / 2 + 0.065, OZ - 0.06);
  c.statics.add(back, rim);
  c.kit.collider.addBox(OX, OZ - 0.06, BW / 2 + 0.1, 0.35);

  const S = { at: 0, show: 0, hit: -1 };
  const xOf = (y: number, W: number): number => 70 + ((y - Y0) / (Y1 - Y0)) * (W - 140);
  const board = new Board(1600, 750, BW, BH, (cg, W, H) => {
    cg.fillStyle = '#0d1420';
    roundRect(cg, 0, 0, W, H, 24);
    cg.fill();
    cg.fillStyle = '#4f7dff';
    cg.fillRect(0, 0, W, 10);
    txt(cg, T.boardTitle, 50, 78, 46, '#ffffff', 'left', 900);
    txt(cg, T.boardNote, W - 50, 78, 28, '#9fb8d6', 'right', 700);
    // 연표 선과 해 눈금
    const ly = 520;
    cg.strokeStyle = '#7f9bc0';
    cg.lineWidth = 6;
    cg.beginPath();
    cg.moveTo(50, ly);
    cg.lineTo(W - 50, ly);
    cg.stroke();
    for (let y = 2007; y <= 2009; y++) {
      const x = xOf(y, W);
      cg.strokeStyle = '#7f9bc0';
      cg.lineWidth = 4;
      cg.beginPath();
      cg.moveTo(x, ly - 18);
      cg.lineTo(x, ly + 18);
      cg.stroke();
      txt(cg, `${y}`, x, ly + 64, 40, '#cfe0f5', 'center', 800);
    }
    // 두 칸
    T.events.forEach((e, i) => {
      const x = xOf(CELLS[i]!, W);
      const on = S.hit === i;
      const cw = 560;
      const cx = Math.min(W - cw - 30, Math.max(30, x - cw / 2));
      cg.fillStyle = on ? (i === 0 ? '#1f4f8f' : '#1d6a5f') : '#172233';
      roundRect(cg, cx, 130, cw, 300, 22);
      cg.fill();
      cg.strokeStyle = on ? '#ffffff' : '#2c3d55';
      cg.lineWidth = on ? 5 : 3;
      roundRect(cg, cx, 130, cw, 300, 22);
      cg.stroke();
      txt(cg, e.when, cx + 30, 198, 46, '#ffffff', 'left', 900);
      if (on) {
        txt(cg, e.who, cx + 30, 290, 52, i === 0 ? '#9fd0ff' : '#8ff0d8', 'left', 900);
        txt(cg, e.what, cx + 30, 370, 34, '#dbe7f5', 'left', 700);
      } else {
        txt(cg, T.hidden, cx + 30, 300, 36, '#6f86a6', 'left', 700);
      }
      cg.strokeStyle = on ? '#ffffff' : '#2c3d55';
      cg.lineWidth = 3;
      cg.beginPath();
      cg.moveTo(x, 430);
      cg.lineTo(x, ly);
      cg.stroke();
      cg.fillStyle = on ? '#ffffff' : '#7f9bc0';
      cg.beginPath();
      cg.arc(x, ly, 14, 0, Math.PI * 2);
      cg.fill();
    });
  });
  board.mesh.position.set(0, BY, -0.025);
  g.add(board.mesh);

  // 연표 막대(판 아래 선반) + 움직이는 표지
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(BW - 0.1, 0.04, 0.22), c.M.frame);
  shelf.position.set(OX, BY - BH / 2 - 0.1, OZ + 0.06);
  c.statics.add(shelf);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xffd36b, toneMapped: false }));
  g.add(marker);
  const mx = (y: number): number => -BW / 2 + ((70 + ((y - Y0) / (Y1 - Y0)) * (1600 - 140)) / 1600) * BW;
  g.add(tagSheet([{ text: T.tagBar, pos: [0, BY - BH / 2 - 0.27, 0.2], color: 0xffd36b }], 0.1));

  const yearAt = (v: number): number => Y0 + v * (Y1 - Y0);
  const apply = (): void => {
    const y = yearAt(S.show);
    marker.position.set(mx(y), BY - BH / 2 - 0.01, 0.12);
    let hit = -1;
    CELLS.forEach((cy, i) => {
      if (Math.abs(y - cy) < 0.17) hit = i;
    });
    if (hit !== S.hit) {
      S.hit = hit;
      board.redraw();
      exp.hit(hit);
    }
  };
  const exp = new AmoledExp(S);
  apply();

  return {
    object: g,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      if (Math.abs(S.show - S.at) > 1e-4) {
        S.show = ease(S.show, S.at, dt, 6);
        if (Math.abs(S.show - S.at) < 0.002) S.show = S.at;
        apply();
      }
    },
    dispose() {
      board.tex.dispose();
    }
  };
}

class AmoledExp implements Experience {
  private slider: { set(v: number): void } | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private demo = new Demo();
  constructor(private S: { at: number; show: number; hit: number }) {}

  hit(i: number): void {
    const T = PANEL.amoledStart;
    if (i < 0) this.card?.set('', T.cardNone[0], T.cardNone[1]);
    else {
      const e = T.events[i]!;
      this.card?.set(e.when, e.who, e.what);
      sfx('blip', 0.5);
    }
  }
  private go(v: number): void {
    this.S.at = v;
    this.slider?.set(Math.round(v * 100));
  }

  enter(x: ExperienceCtx): void {
    const T = PANEL.amoledStart;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: T.bar,
      min: 0,
      max: 100,
      value: Math.round(this.S.at * 100),
      ends: T.barEnds,
      format: () => '',
      onInput: (v) => {
        this.demo.stop();
        this.S.at = v / 100;
      }
    });
    const toV = (y: number): number => (y - Y0) / (Y1 - Y0);
    x.panel.choices(
      T.events.map((e) => e.when),
      (i) => {
        this.demo.stop();
        this.go(toV(CELLS[i]!));
      },
      -1
    );
    this.card = x.panel.card();
    this.hit(this.S.hit);
    x.panel.button(
      PANEL.common.demo,
      () =>
        this.demo.start([
          [0, () => this.go(0)],
          [0.6, () => this.go(toV(CELLS[0]!))],
          [3.2, () => this.go(toV(CELLS[1]!))],
          [6.0, () => this.go(1)]
        ]),
      true
    );
    tail(x, T);
    const [OX, OZ] = AMOLED_POS;
    focusFit(x, { pos: [OX, 1.75, OZ + 4.0], target: [OX, 1.35, OZ] }, 1.0);
    x.setOrbitLimits(2, 8);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.at = 0;
    this.slider = null;
    this.card = null;
  }
}
