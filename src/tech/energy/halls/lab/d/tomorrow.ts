// lab-tomorrow 「내일의 에너지는?」 — 물음 카드 셋 가운데 하나를 골라 내 생각을 한 줄로 건다(EV2-027). 맞고 틀림이 없다(채점하지 않는다).
// 그리기 호출: 카드 1 + 생각 칸 1.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, D_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { Lab, SMALL, addRow, addStat, boxG, localGroup, rodG, worldOf } from '../kit';
import { CardSet } from '../gear';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { fitText, textInput } from '../write';

const D = EXP.tomorrow;
const T = STATIONS['lab-tomorrow'];

/** 물음 그림(글자 없음): 바퀴 달린 탈것 · 집 · 손바닥 위 별 */
function askIcon(g: CanvasRenderingContext2D, i: number, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.lineWidth = 7;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = '#4648a8';
  g.beginPath();
  if (i === 0) {
    roundRect(g, -46, -26, 92, 44, 16);
    g.stroke();
    for (const k of [-24, 24]) {
      g.beginPath();
      g.arc(k, 24, 11, 0, 7);
      g.fill();
    }
    g.beginPath();
    g.moveTo(-34, -6);
    g.lineTo(34, -6);
    g.stroke();
  } else if (i === 1) {
    g.moveTo(-42, -2);
    g.lineTo(0, -40);
    g.lineTo(42, -2);
    g.moveTo(-30, -8);
    g.lineTo(-30, 36);
    g.lineTo(30, 36);
    g.lineTo(30, -8);
    g.stroke();
    g.fillRect(-8, 10, 16, 26);
  } else {
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const q = k % 2 ? 11 : 25;
      k ? g.lineTo(Math.cos(a) * q, -16 + Math.sin(a) * q) : g.moveTo(0, -16 - q);
    }
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-40, 22);
    g.quadraticCurveTo(0, 48, 40, 22);
    g.stroke();
  }
  g.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  addStat(c, s, top, [boxG(2.4, 0.05, 0.12, 0, 0.025, 0.36)], M.wood);
  addStat(c, s, top, [rodG([-0.95, 0, -0.5], [-0.95, 0.75, -0.42], 0.022, 12), rodG([0.95, 0, -0.5], [0.95, 0.75, -0.42], 0.022, 12)], M.steelDark);

  const cw = 0.68;
  const ch = 0.5;
  const cards = new CardSet(3, cw, ch, (q, i, w, h) => {
    q.fillStyle = css(D_COLOR);
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fbfaff';
    roundRect(q, 7, 7, w - 14, h - 14, 14);
    q.fill();
    askIcon(q, i, w / 2, h * 0.27, 34);
    q.fillStyle = '#1f2036';
    fitText(q, D.asks[i]!, w / 2, h * 0.47, w - 28, h * 0.48, 26, 800);
  });

  let pick = -1;
  let text = '';
  const board = new Board(1200, 440, 2.1, 0.77, (q, w, h) => {
    q.fillStyle = '#22234a';
    roundRect(q, 0, 0, w, h, 34);
    q.fill();
    q.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 40; i++) q.fillRect((i * 271) % w, (i * 97) % h, 4, 4);
    q.fillStyle = '#fbfaff';
    roundRect(q, 44, 96, w - 88, h - 140, 24);
    q.fill();
    q.fillStyle = '#ffe9a0';
    q.font = `900 46px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(pick >= 0 && text ? `${T.labels.mine} — ${D.short[pick]}` : T.labels.mine!, w / 2, 52);
    q.fillStyle = text ? '#1f2036' : '#8d8fae';
    fitText(q, text || D.hold, w / 2, 106, w - 150, h - 160, 62, 800);
  });
  board.mesh.position.set(0, 0.95, -0.4);
  addStat(c, s, top, [boxG(2.16, 0.83, 0.03, 0, 0.95, -0.42)], M.steelDark);
  g.add(cards.mesh, board.mesh);
  SMALL.bag.add(T.labels.cards!, W(0, 0.03, 0.62), { yaw: s.yaw, pitch: 0.75, color: D_COLOR });

  // ── 상태 ──
  let bs: HTMLButtonElement[] = [];
  let ask: HTMLElement | null = null;
  let input: HTMLInputElement | null = null;
  const paint = (): void => {
    bs.forEach((b, i) => b.classList.toggle('sel', i === pick));
    if (ask) ask.textContent = pick < 0 ? '' : lab.easy ? `${D.asks[pick]} ${D.opens[pick]}` : D.asks[pick]!;
  };
  const init = (): void => {
    pick = -1;
    text = '';
    if (input) input.value = '';
    board.redraw();
    paint();
  };
  const keep = (): void => {
    const v = (input?.value ?? '').trim();
    if (pick < 0) return void lab.res?.set('info', D.noPick);
    if (!v) return void lab.res?.set('info', D.empty);
    text = v;
    board.redraw();
    lab.res?.set('ok', D.ok);
  };
  const choose = (i: number): void => {
    // 다른 물음을 고르면 앞 물음에 쓴 생각은 내린다
    if (i !== pick && text) {
      text = '';
      board.redraw();
    }
    pick = i;
    lab.res?.set('', '');
    paint();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [],
    view: { pos: W(0, 1.4, 2.75), target: W(0, 0.52, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      p.body.appendChild(el('div', 'lw-sec', D.pick));
      const box = el('div', 'lw-why');
      bs = D.short.map((t, i) => btn(t, `ask${i}`, () => (lab.user(), choose(i)), ''));
      for (const b of bs) b.style.minHeight = '40px';
      box.append(...bs);
      ask = el('div', 'lw-tip');
      input = textInput('mine', D.write, D.hold);
      p.body.append(box, ask, el('div', 'lw-sec', D.write), input);
      addRow(p, btn(D.keep, 'keep', () => (lab.user(), keep()), 'mk-btn mk-btn-primary'));
    },
    level: init,
    reset: init,
    demo: () => {
      lab.after(0.9, () => choose(2));
      lab.after(2.4, () => input && (input.value = D.demoText));
      lab.after(4, () => (keep(), (lab.demoing = false)));
    },
    exit: () => {
      bs = [];
      ask = input = null;
      board.redraw();
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  const up = [0, 0, 0];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p3 = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let idle = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) idle = (idle + d) % 9;
      for (let i = 0; i < 3; i++) {
        up[i] = ease(up[i]!, (lab.on ? pick === i : Math.floor(idle / 3) === i) ? 1 : 0, d, 6);
        m.compose(p3.set((i - 1) * 0.76, 0.05 + (ch / 2) * 0.96 + up[i]! * 0.07, 0.36 + up[i]! * 0.06), q.setFromEuler(e.set(-0.28, 0, 0)), one);
        cards.set(i, m);
      }
    },
    dispose: () => lab.dispose()
  };
}
