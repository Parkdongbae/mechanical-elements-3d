// 「자율주행 0~5단계」 벽 패널(동쪽 벽) + 탐구 실험실 자율주행 실험으로 가는 단추.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import { panelMesh, roundRect } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { AUTO } from './data';
import { font } from './uikit';

const A = AUTO.sae;
const RED = 0xe8333a;

/** 사람(주황) → 시스템(파랑) 사다리 */
function drawLadder(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pick = -1): void {
  const rows = A.levels.length;
  const gap = 8;
  const rh = (h - gap * (rows - 1) - 80) / rows;
  // 위가 5단계
  for (let i = 0; i < rows; i++) {
    const lv = rows - 1 - i;
    const L = A.levels[lv]!;
    const ry = y + 40 + i * (rh + gap);
    const sys = lv >= 3;
    const grd = g.createLinearGradient(x, 0, x + w, 0);
    grd.addColorStop(0, sys ? 'rgba(70,150,255,0.55)' : 'rgba(255,150,60,0.55)');
    grd.addColorStop(1, sys ? 'rgba(70,150,255,0.12)' : 'rgba(255,150,60,0.12)');
    g.fillStyle = grd;
    roundRect(g, x, ry, w, rh, 12);
    g.fill();
    if (lv === 2 || lv === pick) {
      g.strokeStyle = lv === pick ? '#ffffff' : '#ff6b6b';
      g.lineWidth = lv === pick ? 5 : 4;
      roundRect(g, x + 2, ry + 2, w - 4, rh - 4, 11);
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.font = font(900, rh * 0.52);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(L.lv, x + 18, ry + rh / 2 + 1);
    g.font = font(800, rh * 0.34);
    g.fillText(L.name, x + 18 + rh * 0.55, ry + rh / 2 + 1);
    g.textAlign = 'right';
    g.fillStyle = sys ? '#bcd8ff' : '#ffd3ad';
    g.font = font(700, rh * 0.27);
    g.fillText(L.who, x + w - 14, ry + rh / 2 + 1);
  }
  // FSD 표시(2단계 줄 옆)
  g.fillStyle = '#ff6b6b';
  g.font = font(800, 24);
  g.textAlign = 'right';
  g.textBaseline = 'bottom';
  g.fillText(`▲ ${A.fsdTag}`, x + w, y + h);
  // 위 머리글
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.font = font(800, 22);
  g.fillStyle = '#ffb27a';
  g.fillText(`● ${A.person}`, x, y + 2);
  g.fillStyle = '#8fc0ff';
  g.fillText(`● ${A.system}`, x + 110, y + 2);
}

export function saePanel(): THREE.Group {
  return panelMesh({
    title: A.panel.title,
    body: A.panel.body,
    kicker: A.panel.kicker,
    color: RED,
    width: 4.4,
    ratio: 0.6,
    draw: (g, x, y, w, h) => drawLadder(g, x, y, w, h)
  });
}

export class SaeExperience implements Experience {
  private card: { set(a: string, b: string, c?: string): void } | null = null;
  constructor(private view: { pos: [number, number, number]; target: [number, number, number] }) {}

  enter(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(A.title, AUTO.zone);
    p.text(A.intro);
    this.card = p.card();
    const show = (i: number): void => {
      const L = A.levels[i]!;
      this.card?.set(A.lvLabel(L.lv), `${L.name} · ${L.who}`, L.note);
    };
    p.choices(
      A.levels.map((l) => `${l.lv}`),
      (i) => {
        show(i);
        sfx('blip', 0.6);
      },
      2
    );
    show(2);
    p.text(A.fsd, 'mk-exp-note');
    p.text(A.rules, 'mk-exp-small');
    p.button(
      A.go,
      () => {
        sfx('ok', 0.7);
        x.kit.navigate('lab/auto');
      },
      true
    );
    x.focus(this.view, 1);
    x.setOrbitLimits(2.5, 6);
  }

  update(): void {}

  exit(): void {
    this.card = null;
  }
}
