// germ-pox-who — 카드 셋(제스티의 우두 접종 → 제너의 시험 → 책으로 펴냄)을 일어난 차례대로 놓는다. 맞으면 실험 노트에 한 줄씩 적히고 책이 펼쳐진다.
// 우두 상자(도구)와 나무로 깎은 소만 두고, 누구에게 접종했는지는 그림에 넣지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, ease, plinthFor, txt, B_COLOR } from '../common';
import { EXP, RULE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { type Pt, Lab, Order, Plates, SMALL, addPaint, addRow, boxG, cardFace, cylG, localGroup, mesh, paint, worldOf } from '../kit';
import { cowG } from './why';

const D = EXP.who;
const L = STATIONS['germ-pox-who'].labels;
const SLOT: Pt[] = [-0.72, 0, 0.72].map((x) => [x, 0.17, 0.3]);
const REST: Pt[] = [
  [0.72, 0.17, 0.62],
  [-0.72, 0.17, 0.62],
  [0, 0.17, 0.62]
];
const BOOK: Pt = [0.72, 0.03, -0.18];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 실험 노트(펼친 공책을 세워 둔 판) ──
  let wrote = 0;
  const note = new Board(1100, 620, 1.3, 0.733, (q, w, h) => {
    q.fillStyle = '#fbf5e6';
    q.fillRect(0, 0, w, h);
    q.strokeStyle = '#c9b48c';
    q.lineWidth = 2;
    for (let y = 150; y < h; y += 72) {
      q.beginPath();
      q.moveTo(40, y + 36);
      q.lineTo(w - 40, y + 36);
      q.stroke();
    }
    q.fillStyle = '#cc7a3a';
    q.fillRect(0, 0, 20, h);
    txt(q, D.noteTitle, 60, 68, 50, '#6a3f1a', 'left', 900);
    D.notes.forEach((t, i) => {
      const k = clamp01(wrote - i);
      if (k <= 0) return;
      q.save();
      q.beginPath();
      q.rect(0, 0, 60 + (w - 100) * k, h);
      q.clip();
      // 줄(258·402·546) 바로 위에 앉힌다
      txt(q, t, 60, 228 + i * 144, 46, '#22292b', 'left', 800, w - 110);
      q.restore();
    });
  });
  note.mesh.position.set(-0.3, 0.72, -0.42);
  note.mesh.rotation.x = -0.12;
  g.add(note.mesh);
  addPaint(s, top, paint(0x6a4326, boxG(1.38, 0.8, 0.03).rotateX(-0.12).translate(-0.3, 0.72, -0.442), boxG(0.05, 0.42, 0.05, -0.72, 0.2, -0.5), boxG(0.05, 0.42, 0.05, 0.12, 0.2, -0.5)));

  // ── 우두 상자와 나무 소 ──
  addPaint(
    s,
    top,
    paint(0x8a5632, boxG(0.34, 0.13, 0.22, -0.92, 0.065, -0.12)),
    paint(0xd6ad55, boxG(0.36, 0.02, 0.24, -0.92, 0.14, -0.12), boxG(0.05, 0.05, 0.012, -0.92, 0.1, -0.004)),
    ...cowG(0.42, -0.42, 0, -0.1),
    paint(0xcdb48a, ...SLOT.map(([x, , z]) => boxG(0.66, 0.014, 0.2, x, 0.007, z))),
    // 책 받침
    paint(0x6a4326, boxG(0.66, 0.03, 0.42, BOOK[0], 0.015, BOOK[2]))
  );

  // ── 책: 뒤표지와 속장은 멈춰 있고, 앞표지가 왼쪽 모서리에서 열린다 ──
  addPaint(s, top, paint(0x7a2f38, boxG(0.3, 0.014, 0.36, BOOK[0] + 0.15, 0.037, BOOK[2])), paint(0xf6efdc, boxG(0.285, 0.045, 0.345, BOOK[0] + 0.146, 0.066, BOOK[2])), paint(0xb9a98a, ...[0, 1, 2, 3, 4, 5].map((i) => boxG(0.2, 0.001, 0.012, BOOK[0] + 0.15, 0.0892, BOOK[2] - 0.12 + i * 0.045))));
  const cover = new THREE.Group();
  cover.position.set(BOOK[0], 0.09, BOOK[2]);
  g.add(cover);
  mesh(cover, M.vc, paint(0x7a2f38, boxG(0.3, 0.014, 0.36, 0.15, 0.009, 0)), paint(0xd6ad55, boxG(0.2, 0.004, 0.012, 0.15, 0.018, -0.08), boxG(0.2, 0.004, 0.012, 0.15, 0.018, 0.08), cylG(0.035, 0.004, 'y', 0.15, 0.018, 0, 20)));
  let open = 0;

  const plates = new Plates(g, 3, 0.66, 0.27, (q, i, w, h) => cardFace(q, w, h, lab.easy || !lab.on ? D.cards[i]! : D.cardsN[i]!, B_COLOR), -0.3);
  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.box!, -0.92, 0.21, -0.02);
  tg(L.book!, BOOK[0] + 0.12, 0.3, BOOK[2] - 0.2);

  let good = false;
  const lay = (): void => [0, 1, 2].forEach((i) => {
    const at = order.slots.indexOf(i);
    plates.to(i, at >= 0 ? SLOT[at]! : REST[i]!);
  });
  const order = new Order(3, () => (lab.easy ? D.cards : D.cardsN), () => {
    lab.user();
    good = false;
    lay();
  });
  const check = (): void => {
    if (!order.full()) return void lab.res?.set('info', UI.putAll);
    if (order.right()) {
      good = true;
      lab.demoing = false;
      return void lab.res?.set('ok', D.success);
    }
    good = false;
    // 책이 시험보다 앞에 있으면 그 까닭을, 아니면 앞선 일의 까닭을
    lab.res?.set('bad', order.slots.indexOf(2) < order.slots.indexOf(1) ? D.badBook : D.badFirst);
  };
  const put = (i: number): void => {
    order.slots = [...order.slots, i];
    order.sync();
    lay();
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-pox-who'],
    exp: D,
    notes: [RULE, 'simple'],
    view: { pos: W(0.18, 1.45, 2.7), target: W(0.18, 0.42, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      order.ui(p.body, D.put, 'card', [2, 0, 1]);
      addRow(p, btn(UI.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      good = !lab.on;
      order.slots = lab.on ? [] : [0, 1, 2];
      order.sync();
      lay();
      plates.redraw();
    },
    demo: () => {
      [0, 1, 2].forEach((i) => lab.after(1 + i * 1.3, () => put(i)));
      lab.after(5.2, check);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad)
  });
  tags.add(STATIONS['germ-pox-who'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  lab.reset();
  plates.snap();
  note.redraw();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      plates.update(d);
      const w = good ? Math.min(3, wrote + d * 1.1) : 0;
      if (w !== wrote) {
        wrote = w;
        note.redraw();
      }
      open = ease(open, good && wrote > 2 ? 1 : 0, d, 3);
      cover.rotation.z = open * Math.PI * 0.985;
    },
    dispose: () => lab.dispose()
  };
}
