// smart-plan 「공장에 정보를 합치는 계획」 — 주문 → 자재 → 만들기 → 검사 → 내보내기 다섯 칸. 칸 사이 네 곳에 소식 카드를 붙이고 주문을 넣는다(FV-025).
// 쉬움: 이을 곳만 누름 · 보통: 알맞은 소식 카드를 골라 붙임(엉뚱한 카드는 되묻는다). 실패: 카드가 빠진 네 곳마다 그 칸에서 멈춘다.
// 그리기 호출: 카드 1 · 지나가는 물건 1 · 신호 점 1 · 등 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, FlowDots, Lab, LampSet, addRow, backBoard, boardBg, boardBox, boardText, inst, mergeGeos, pBall, pBox, pCyl, pRod, setAt, stage, toggles } from '../kit';

const D = EXP.plan;
const T = STATIONS['smart-plan'];
const L = T.labels;
const X = [-1.04, -0.52, 0, 0.52, 1.04];
const COL = [0x8b5cd6, 0xc99a5e, 0xe07b2e, 0x2a9aa8, 0x3a86d4];
const BY = 0.13;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  // ── 다섯 칸 ──
  const g: THREE.BufferGeometry[] = [pBox(0x3a464b, 2.4, 0.012, 0.16, 0, BY - 0.006, 0.26), pBox(0xc3d2d6, 2.4, 0.05, 0.02, 0, BY - 0.035, 0.35), pBox(0xc3d2d6, 2.4, 0.05, 0.02, 0, BY - 0.035, 0.17)];
  for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) g.push(pBox(0x9fb0b7, 0.03, 0.09, 0.18, x, 0.045, 0.26));
  X.forEach((x, i) => g.push(pBox(0xeaf1f3, 0.4, 0.04, 0.4, x, 0.02, -0.18), pBox(COL[i]!, 0.4, 0.012, 0.02, x, 0.046, 0.01)));
  // 주문: 화면과 받침
  g.push(pBox(0x2b3a48, 0.28, 0.2, 0.03, X[0]!, 0.24, -0.2), pBox(0x9fdbe2, 0.24, 0.16, 0.004, X[0]!, 0.24, -0.182), pBox(0x59666c, 0.04, 0.11, 0.03, X[0]!, 0.09, -0.21), pBox(0x59666c, 0.16, 0.014, 0.12, X[0]!, 0.047, -0.2));
  for (const k of [0, 1, 2]) g.push(pBox(COL[0]!, 0.15 - k * 0.03, 0.018, 0.004, X[0]! - 0.02 - k * 0.015, 0.285 - k * 0.045, -0.179));
  // 자재: 선반과 판 더미
  for (const y of [0.06, 0.2, 0.34]) g.push(pBox(0x9fb0b7, 0.34, 0.015, 0.22, X[1]!, y, -0.2));
  for (const a of [-0.165, 0.165]) for (const b of [-0.3, -0.1]) g.push(pBox(0x9fb0b7, 0.015, 0.36, 0.015, X[1]! + a, 0.21, b));
  for (const [x, y] of [[-0.09, 0.0675], [0.07, 0.0675], [-0.07, 0.2075], [0.09, 0.2075]] as const) for (let k = 0; k < 3; k++) g.push(pBox(k % 2 ? 0xd9ae74 : COL[1]!, 0.12, 0.024, 0.16, X[1]! + x, y + 0.012 + k * 0.026, -0.2));
  // 만들기: 누르는 기계
  g.push(pBox(COL[2]!, 0.3, 0.06, 0.26, X[2]!, 0.07, -0.2), pBox(COL[2]!, 0.05, 0.36, 0.2, X[2]! - 0.125, 0.26, -0.2), pBox(COL[2]!, 0.05, 0.36, 0.2, X[2]! + 0.125, 0.26, -0.2), pBox(COL[2]!, 0.3, 0.07, 0.22, X[2]!, 0.44, -0.2));
  // 검사: 돋보기 받침
  g.push(pBox(COL[3]!, 0.26, 0.05, 0.22, X[3]!, 0.065, -0.2), pRod(0x59666c, [X[3]! - 0.09, 0.09, -0.26], [X[3]! - 0.09, 0.34, -0.26], 0.012), pRod(0x59666c, [X[3]! - 0.09, 0.34, -0.26], [X[3]! + 0.02, 0.3, -0.17], 0.012));
  g.push(pCyl(0x59666c, 0.08, 0.02, 'y', X[3]! + 0.03, 0.29, -0.16, 24), pCyl(0xcfe8ee, 0.066, 0.024, 'y', X[3]! + 0.03, 0.29, -0.16, 24));
  // 내보내기: 문이 열린 짐칸
  g.push(pBox(COL[4]!, 0.02, 0.28, 0.32, X[4]! - 0.16, 0.18, -0.2), pBox(COL[4]!, 0.02, 0.28, 0.32, X[4]! + 0.16, 0.18, -0.2), pBox(COL[4]!, 0.34, 0.02, 0.32, X[4]!, 0.33, -0.2), pBox(COL[4]!, 0.34, 0.28, 0.02, X[4]!, 0.18, -0.35), pBox(0xf4f8f8, 0.3, 0.012, 0.3, X[4]!, 0.046, -0.2));
  st.put(g, M.paint);
  X.forEach((x, i) => st.tg(L[`s${i}`]!, x, 0.06, 0.5, COL[i]));
  // 오르내리는 누름판
  const press = st.mesh([pBox(0x59666c, 0.18, 0.05, 0.16), pCyl(0x9fb0b7, 0.02, 0.14, 'y', 0, 0.08, 0)], M.paint, X[2]!, 0.3, -0.2);

  // ── 소식 카드 네 장(칸 사이에 선다) ──
  const cards = inst([pBox(0x8b5cd6, 0.09, 0.12, 0.012, 0, 0.13, 0), pBox(0xf4effc, 0.066, 0.016, 0.014, 0, 0.16, 0), pBox(0xf4effc, 0.066, 0.016, 0.014, 0, 0.13, 0), pRod(0x59666c, [0, 0, 0], [0, 0.08, 0], 0.006), pCyl(0x59666c, 0.03, 0.01, 'y', 0, 0.005, 0)], M.paint, 4, st.g);
  const mid = (i: number): number => (X[i]! + X[i + 1]!) / 2;
  const flow = new FlowDots([0, 1, 2, 3].map((i): Pt[] => [[X[i]! + 0.16, 0.1, -0.02], [mid(i), 0.24, -0.02], [X[i + 1]! - 0.16, 0.1, -0.02]]), 4, 0.014, M.signal, st.g, 0.35);
  const lamps = new LampSet(X.map((x): Pt => [x, 0.055, 0.04]), new THREE.SphereGeometry(0.02, 12, 8), st.g);
  // 지나가는 물건: 칸마다 꼴이 달라진다(주문 쪽지 → 자재 판 → 컵 → 검사 표를 붙인 컵 → 상자)
  const cup = (): THREE.BufferGeometry[] => [pCyl(0x57b6d8, 0.045, 0.11, 'y', 0, 0.055, 0, 22, 0.034)];
  const shapes = [
    mergeGeos([pBox(0xffffff, 0.1, 0.012, 0.13, 0, 0.006, 0), pBox(0x8b5cd6, 0.07, 0.004, 0.012, 0, 0.013, -0.03), pBox(0x8b5cd6, 0.07, 0.004, 0.012, 0, 0.013, 0.01)]),
    mergeGeos([pBox(0xd9ae74, 0.12, 0.05, 0.12, 0, 0.025, 0)]),
    mergeGeos(cup()),
    mergeGeos([...cup(), pBall(0x6df0a0, 0.02, 0, 0.13, 0)]),
    mergeGeos([pBox(0xe8a83a, 0.15, 0.12, 0.13, 0, 0.06, 0), pBox(0xc98a24, 0.03, 0.122, 0.132, 0, 0.061, 0)])
  ];
  const item = new THREE.Mesh(shapes[0]!, M.paint);
  st.g.add(item);

  let on = [false, false, false, false];
  let card = -1;
  /** 물건이 있는 칸(−1 = 아직) */
  let at = -1;
  let px = X[0]!;
  let stuck = -1;
  let running = false;

  const board = backBoard(c, st, { pw: 1300, ph: 400, w: 2.0, y: 0.98 }, (q, w, h) => {
    boardBg(q, w, h);
    boardText(q, D.board[0]!, 40, 50, 40, '#9fdbe2');
    const bw = 200;
    const xs = [0, 1, 2, 3, 4].map((i) => 40 + i * ((w - 80 - bw) / 4));
    for (let i = 0; i < 4; i++) {
      const a = xs[i]! + bw / 2;
      const b = xs[i + 1]! + bw / 2;
      q.strokeStyle = on[i] ? '#ffb02e' : stuck === i ? '#ff7a5c' : 'rgba(255,255,255,.35)';
      q.lineWidth = 9;
      q.setLineDash(on[i] ? [] : [10, 16]);
      q.beginPath();
      q.moveTo(a, 190);
      q.lineTo(a, 270);
      q.lineTo(b, 270);
      q.lineTo(b, 190);
      q.stroke();
      q.setLineDash([]);
      boardText(q, on[i] ? D.cards[i]! : D.board[1]!, (a + b) / 2, i % 2 ? 350 : 318, 34, on[i] ? '#ffd65a' : 'rgba(255,255,255,.55)', 'center', 300);
    }
    xs.forEach((x, i) => {
      boardBox(q, x, 104, bw, 92, 16, i <= at ? '#2f8f98' : '#29474f', i <= at ? '#9ff0d0' : '', 4);
      boardText(q, L[`s${i}`]!, x + bw / 2, 152, 42, '#ffffff', 'center', bw - 16);
    });
  });

  let cardTg: ReturnType<typeof toggles> | null = null;
  let spotTg: ReturnType<typeof toggles> | null = null;
  let cardBox: HTMLElement | null = null;
  const sync = (): void => {
    if (cardBox) cardBox.style.display = lab.easy ? 'none' : '';
    cardTg?.paint([0, 1, 2, 3].map((i) => i === card));
    spotTg?.paint(on);
    board.redraw();
  };
  const halt = (): void => {
    lab.clear();
    running = false;
    at = -1;
    stuck = -1;
    px = X[0]!;
  };
  const spot = (i: number): void => {
    halt();
    if (on[i]) {
      on[i] = false;
      lab.res?.set('info', fill(D.off, { 칸: D.spots[i]! }));
    } else if (lab.easy || lab.demoing) {
      on[i] = true;
      lab.res?.set('info', fill(D.put, { 칸: D.spots[i]! }));
    } else if (card < 0) lab.res?.set('bad', D.first);
    else if (card !== i) lab.res?.set('bad', fill(D.wrong, { 칸: D.spots[i]! }));
    else {
      on[i] = true;
      card = -1;
      lab.res?.set('info', fill(D.put, { 칸: D.spots[i]! }));
    }
    sync();
  };
  const step = (n: number): void => {
    at = n;
    if (n === 4) {
      running = false;
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else if (!on[n]) {
      running = false;
      stuck = n;
      lab.res?.set('bad', D.miss[n]!);
    } else lab.after(1.25, () => step(n + 1));
    sync();
  };
  const go = (): void => {
    halt();
    running = true;
    lab.res?.set('info', D.running);
    at = 0;
    sync();
    lab.after(0.9, () => step(0));
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note],
    view: { pos: st.W(0, 1.25, 2.75), target: st.W(0, 0.45, 0) },
    bubbleY: st.top + 1.55,
    controls: (p) => {
      cardBox = el('div');
      cardBox.appendChild(el('div', 'fs-sec', D.card));
      cardTg = toggles(cardBox, D.cards, 'card', (i) => {
        lab.user();
        card = card === i ? -1 : i;
        lab.res?.set('', '');
        sync();
      });
      p.body.appendChild(cardBox);
      p.body.appendChild(el('div', 'fs-sec', D.spot));
      spotTg = toggles(p.body, D.spots, 'spot', (i) => (lab.user(), spot(i)));
      addRow(p.body, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      on = [false, false, false, false];
      card = -1;
      halt();
      sync();
    },
    demo: () => {
      for (let i = 0; i < 4; i++)
        lab.after(0.7 + i * 0.8, () => {
          on[i] = true;
          sync();
        });
      lab.after(4.4, () => {
        running = true;
        step(0);
      });
    },
    exit: () => {
      cardTg = spotTg = null;
      cardBox = null;
    }
  });

  let auto = 0;
  let pressT = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        on = [true, true, true, true];
        const n = Math.floor(auto / 1.6) % 6;
        auto += d;
        const m = Math.floor(auto / 1.6) % 6;
        if (m !== n || at < 0) {
          at = Math.min(4, m);
          if (m === 0) px = X[0]!;
          board.redraw();
        }
      }
      const n = Math.max(0, at);
      px = ease(px, X[n]!, d, 5);
      // 가까운 칸의 꼴로 보인다
      let k = 0;
      for (let i = 1; i < 5; i++) if (Math.abs(px - X[i]!) < Math.abs(px - X[k]!)) k = i;
      item.geometry = shapes[k]!;
      item.visible = at >= 0;
      item.position.set(px, BY, 0.26);
      pressT = at === 2 ? pressT + d : 0;
      press.position.y = 0.3 - 0.13 * Math.max(0, Math.sin(Math.min(pressT * 5, Math.PI)));
      for (let i = 0; i < 4; i++) {
        setAt(cards, i, mid(i), 0, -0.02, on[i] ? 1 : 0);
        flow.on[i] = on[i]! && at >= i && (running || !lab.on || at === 4);
      }
      flow.update(d);
      for (let i = 0; i < 5; i++) {
        const blink = stuck === i;
        lamps.set(i, i <= at ? (blink ? (Math.sin(t * 6) > 0 ? 1 : 0.35) : 1) : 0, blink ? 0xff6a4a : 0x6df0a0);
      }
    },
    dispose: () => {
      lab.dispose();
      for (const g of shapes) g.dispose(); // 바꿔 끼우는 꼴은 지금 달린 것 말고도 모두 버린다
    }
  };
}
