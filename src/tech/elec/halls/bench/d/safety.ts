// bench-safety 전기 안전 수칙 — 수칙 카드를 연결하기 전 / 연결할 때 / 연결한 뒤 칸에 놓는다(값 표 E2-070~075).
// 여러 때에 맞는 수칙은 여러 칸을 받아들인다. 보통에서는 하면 안 되는 일 두 장이 섞인다(넷째 칸).
// 모형: 끈 스위치와 이어 둔 스냅, 옆에 놓인 건전지. 「스위치 끄기」를 놓으면 스위치가 꺼지고, 「건전지는 나중」을 놓으면 건전지가 끼워진다. 다치는 장면은 없다.

import { type Ctx, type Part, StationLab, batteryParts, boxG, cylG, ease, el, frameOf, light, mergeGeos, plinth, register, rigid, schemBoard, wireG, D_COLOR } from '../common';
import { E_SAFE as E, STATIONS } from '../data';
import { SLOTS } from '../zone';
import { INK, text } from '../sym';
import { Knife, fixed, hostOf, resistorParts } from '../gear';
import { css, roundRect } from '../../../../../musk/kit/text';

const ORDER = [3, 0, 6, 5, 1, 7, 4, 2];

export function buildSafety(c: Ctx): Part {
  const t = STATIONS['bench-safety'];
  const s = SLOTS['bench-safety'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  f.S(boxG(2.6, 0.02, 0.8, 0, 0.01, 0.26), M.pcb);
  const knife = new Knife(c, h, -0.78, 0.24, 0.02);
  fixed(h.put, resistorParts(M), -0.22, 0.02, 0.24);
  // 홀더와 스냅(전선은 회로에 이미 이어져 있다)
  h.put(mergeGeos([boxG(0.42, 0.03, 0.2, 0.42, 0.035, 0.24), boxG(0.02, 0.1, 0.18, 0.22, 0.07, 0.24), boxG(0.02, 0.1, 0.18, 0.62, 0.07, 0.24)]), M.black);
  h.put(wireG([[-0.68, 0.07, 0.24], [-0.38, 0.07, 0.24]], 0.01), M.wire);
  h.put(wireG([[-0.06, 0.07, 0.24], [0.21, 0.07, 0.24]], 0.01), M.black);
  h.put(wireG([[0.63, 0.07, 0.24], [0.76, 0.07, 0.24], [0.76, 0.07, 0.5], [-0.98, 0.07, 0.5], [-0.98, 0.07, 0.24], [-0.88, 0.07, 0.24]], 0.01), M.red);
  h.put(mergeGeos([cylG(0.016, 0.02, 0.05, 0.21, 0.04, 0.24, 12), cylG(0.016, 0.02, 0.05, 0.63, 0.04, 0.24, 12)]), M.brass);
  const cell = rigid(batteryParts(M, 1, 0, 0, 0, 0.37, 0.075));
  f.g.add(cell);
  f.label(t.labels.sw!, -0.78, 0.05, 0.4);
  f.label(t.labels.snap!, 0.42, 0.05, 0.4);
  f.label(t.labels.cell!, 1.08, 0.05, 0.52);

  const S = { sel: -1, put: Array<number>(8).fill(-1), k: 0, four: false };
  const total = (easy: boolean): number => (easy ? 6 : 8);
  const board = schemBoard(c, f, 0, 2.5, 0.78, (g, W, H) => {
    const n = S.four ? 4 : 3;
    const cw = (W - 28) / n;
    for (let b = 0; b < n; b++) {
      const x = 14 + b * cw;
      g.fillStyle = b === 3 ? 'rgba(200,80,50,.14)' : 'rgba(207,116,40,.13)';
      roundRect(g, x + 5, 16, cw - 10, H - 32, 14);
      g.fill();
      text(g, E.bins[b]!, x + cw / 2, 46, 29, b === 3 ? '#a03a24' : '#8a4a10', 'center', cw - 26, 900);
      S.put.filter((q) => q === b).forEach((_, k) => {
        const i = S.put.map((q, j) => (q === b ? j : -1)).filter((j) => j >= 0)[k]!;
        const y = 78 + k * 46;
        g.fillStyle = b === 3 ? '#b04a30' : css(D_COLOR);
        roundRect(g, x + 16, y, cw - 32, 40, 9);
        g.fill();
        text(g, E.short[i]!, x + cw / 2, y + 21, 26, '#ffffff', 'center', cw - 46);
      });
    }
    g.strokeStyle = INK;
  }, { y: 0.92, lz: -0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  let cards: HTMLElement | null = null;
  let bins: ReturnType<StationLab['pick']> | null = null;
  const put = (l: StationLab, b: number): void => {
    const i = S.sel;
    if (i < 0) return l.info(E.pickFirst);
    if (!E.fit[i]!.includes(b)) return l.fail(E.bad[i]!);
    S.put[i] = b;
    S.sel = -1;
    if (i === 0) knife.want = false;
    if (S.put.filter((q) => q >= 0).length === total(l.easy)) return l.win(E.ok);
    l.say('ok', E.right + E.tell[i]! + (E.fit[i]!.length > 1 ? ` ${E.always}` : ''));
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(2.75, 1.55, 0.45),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      host.appendChild(el('div', 'bn-sec', E.pickCard));
      cards = el('div', 'bn-cards');
      for (const i of ORDER) if (i < total(l.easy)) cards.appendChild(l.btn(E.cards[i]!, `c${i}`, () => {
        S.sel = i;
        l.wipe();
      }, ''));
      host.appendChild(cards);
      bins = l.pick(host, E.pickBin, l.easy ? E.bins.slice(0, 3) : E.bins, 'bin', (b) => put(l, b), l.easy ? '30%' : '45%');
    },
    paint(l) {
      const all = S.put.filter((q) => q >= 0).length === total(l.easy);
      bins?.list.forEach((b) => (b.disabled = all));
      cards?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
        const i = Number(b.dataset.k!.slice(1));
        b.disabled = S.put[i]! >= 0;
        b.classList.toggle('sel', i === S.sel);
      });
    },
    reset() {
      Object.assign(S, { sel: -1, put: Array<number>(8).fill(-1), k: 0 });
      knife.snap(true);
    },
    demo(l) {
      const list = l.easy ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6, 7];
      list.forEach((i, k) => {
        l.after(1 + k * 1.8, () => (S.sel = i));
        l.after(1.8 + k * 1.8, () => put(l, E.fit[i]![0]!));
      });
      l.after(3 + list.length * 1.8, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { sel: -1, put: [0, 0, 1, 1, 1, 2, -1, -1], k: 1 });
      knife.snap(false);
    },
    closed() {
      cards = bins = null;
    },
    state: () => ({ sel: S.sel, put: S.put.join(' '), on: knife.want })
  });
  lab.s.idle();
  register(c, f, lab, 1.55);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.update(dt);
      S.k = ease(S.k, S.put[5]! >= 0 ? 1 : 0, dt, 4);
      const lift = Math.sin(S.k * Math.PI) * 0.18;
      cell.position.set(1.08 + (0.42 - 1.08) * S.k, 0.095 + 0.03 * S.k + lift, 0.3 - 0.06 * S.k);
      S.four = lab.isOpen() && !lab.easy;
      board.sync([S.put, S.four].join());
    }
  };
}
