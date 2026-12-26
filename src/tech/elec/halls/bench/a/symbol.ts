// bench-symbol 회로 기호와 회로도 — 받침 위 부품 열하나, 뒤 그림판에 기호와 이름(자리가 앞 부품과 같다).
// 체험: 창에 기호가 하나씩 나오면 부품을 고른다(쉬움 셋 중 하나, 보통 열하나 중 하나). 맞으면 부품 둘레에 고리가 켜지고 그림판이 채워진다.

import * as THREE from 'three';
import { type Ctx, type Part, Dots, StationLab, boxG, el, frameOf, light, photoStand, plinth, register, schemBoard, A_COLOR } from '../common';
import { E_SYM as E, STATIONS, fill } from '../data';
import { SLOTS } from '../zone';
import { INK, type SymKind, paintSymbol, symbolCanvas, text } from '../sym';
import { type Bits, Knife, Led, VarRes, acFace, acParts, diodeParts, fixed, fixedCells, hostOf, ldrParts, motorParts, resistorParts, transistorParts, WY } from '../gear';

const KIND: SymKind[] = ['battery', 'ac', 'swOpen', 'swClosed', 'res', 'var', 'diode', 'led', 'transistor', 'motor', 'ldr'];
/** 묻는 차례 */
const ORDER = [0, 4, 2, 3, 6, 7, 5, 10, 9, 8, 1];
/** 쉬움에서 함께 나오는 두 부품(헷갈리기 쉬운 것끼리) */
const PAIR: [number, number][] = [[1, 6], [9, 0], [3, 4], [2, 0], [5, 10], [4, 2], [7, 3], [6, 8], [10, 9], [8, 1], [4, 5]];
const at = (i: number): [number, number] => (i < 6 ? [-1.12 + i * 0.44, 0.02] : [-0.9 + (i - 6) * 0.44, 0.46]);

export function buildSymbol(c: Ctx): Part {
  const t = STATIONS['bench-symbol'];
  const s = SLOTS['bench-symbol'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  f.S(boxG(2.78, 0.02, 1.0, -0.02, 0.01, 0.22), M.pcb);
  const Y = 0.02;
  const put = (bits: Bits, i: number, k = 1): void => fixed(h.put, bits, at(i)[0], Y, at(i)[1], k);
  fixedCells(c, h.put, 1, ...at(0), 0.09);
  put(acParts(M), 1, 0.9);
  const face = acFace(at(1)[0], Y - 0.012, at(1)[1] - 0.008);
  f.g.add(face);
  const knives = [2, 3].map((i) => new Knife(c, h, ...at(i), Y));
  knives[1]!.snap(true);
  for (const k of knives) k.update(1);
  put(resistorParts(M), 4);
  const vr = new VarRes(c, f.g, ...at(5));
  vr.g.position.y = Y;
  vr.turn(0.65);
  put(diodeParts(M), 6);
  const led = new Led(c, f.g, ...at(7));
  led.g.position.y = Y;
  led.g.rotation.y = Math.PI; // 기호와 같이 긴 다리(+)가 왼쪽
  put(transistorParts(M, [[-0.09, WY, 0.03], [0, WY, -0.06], [0.09, WY, 0.03]]), 8, 1.2);
  put(motorParts(M), 9);
  put(ldrParts(M), 10);
  const rings = new Dots(f.g, 11, c.bright ? 0xf09a10 : 0xffc04a, 1, new THREE.TorusGeometry(0.19, 0.008, 6, 40).rotateX(Math.PI / 2));

  const S = { step: 0, got: [] as number[] };
  const target = (): number => ORDER[S.step] ?? -1;
  const board = schemBoard(c, f, -0.36, 2.0, 0.72, (g, W, H) => {
    const cw = (W - 40) / 6;
    KIND.forEach((k, i) => {
      const top = i < 6;
      const x = 20 + (top ? i + 0.5 : i - 6 + 1) * cw;
      const y = top ? H * 0.27 : H * 0.72;
      const on = S.got.includes(i);
      g.strokeStyle = on ? '#8a58c0' : 'rgba(90,60,130,.35)';
      g.lineWidth = 3;
      g.setLineDash(on ? [] : [10, 9]);
      g.strokeRect(x - cw / 2 + 7, y - 74, cw - 14, 150);
      g.setLineDash([]);
      if (!on) return;
      if (k === 'transistor') {
        // 작은 칸에서는 세 선의 이름을 빼고 기호만
        const cv = symbolCanvas(k, '', true);
        g.drawImage(cv, x - 90, y - 60, 180, 84);
      } else paintSymbol(g, k, '', x, y - 14, INK, 0.72);
      text(g, E.names[i]!, x, y + 54, 25, INK, 'center', cw - 22);
    });
  }, { y: 0.8, lz: -0.6 });
  photoStand(c, f, { lx: 1.16, width: 0.6, lz: -0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const show = (): void => {
    KIND.forEach((_, i) => rings.at(i, at(i)[0], Y + 0.012, at(i)[1], lab.isOpen() && S.got.includes(i)));
    board.sync(S.got.join());
  };
  let card: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let host: HTMLElement | null = null;
  /** 다음 기호 카드와 고를 단추들 */
  const deal = (l: StationLab): void => {
    if (!card || !host || !count) return;
    count.textContent = fill(E.count, { 수: S.got.length });
    card.innerHTML = host.innerHTML = '';
    const q = target();
    if (q < 0) return;
    const cv = symbolCanvas(KIND[q]!, E.ask, true);
    cv.className = 'bn-card';
    card.append(cv, el('div', 'bn-sec', E.ask));
    const list = l.easy ? [q, ...PAIR[q]!].sort((a, b) => ((a * 7 + q) % 11) - ((b * 7 + q) % 11)) : KIND.map((_, i) => i);
    l.row(host, ...list.map((i) => l.btn(E.names[i]!, `n${i}`, () => pick(l, i))));
  };
  const pick = (l: StationLab, i: number): void => {
    const q = target();
    if (q < 0) return;
    if (i !== q) return l.fail(E.bad, E.clue[q]!);
    S.got.push(q);
    S.step++;
    show();
    deal(l);
    if (S.got.length === KIND.length) l.win(E.ok);
    else l.say('ok', fill(E.right, { 이름: E.names[q]!, 단서: E.clue[q]! }));
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.7, 1.55, 0.42),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(_l, root) {
      count = el('div', 'bn-goal');
      card = el('div');
      host = el('div');
      root.append(count, card, host);
    },
    reset(l) {
      S.step = 0;
      S.got = [];
      show();
      deal(l);
    },
    demo(l) {
      ORDER.forEach((q, i) => l.after(1 + i * 1.6, () => pick(l, q)));
      l.after(1.5 + ORDER.length * 1.6, () => l.demoEnd());
    },
    idle() {
      S.step = ORDER.length;
      S.got = KIND.map((_, i) => i);
      show();
    },
    closed() {
      card = host = count = null;
    },
    state: () => ({ target: target(), got: S.got.length })
  });
  lab.s.idle();
  register(c, f, lab, 1.45);
  return {
    update(dt) {
      lab.step(dt);
    }
  };
}
