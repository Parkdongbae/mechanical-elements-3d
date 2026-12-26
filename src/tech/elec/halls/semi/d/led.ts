// semi-led 발광 다이오드의 길 — 전지 전압이 켜지는 전압(체험용: 빨강 2 V · 파랑 3 V)보다 높아야 켜진다(값 표 E1-064~067, E2-060~064). 저항기 100 Ω 은 늘 함께 있다.
// 전류 = (전지 전압 − 켜지는 전압) ÷ 100 Ω, 알맞은 전류 20 mA. 넘으면 스위치 날이 닿기 전에 회로를 끊는다(4.5 V 에 빨강 = 25 mA).
// 실패: 전압이 낮거나 같음 · 알맞은 전류를 넘음. 부품을 바꾸면 스위치가 저절로 꺼진다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Board, Flow, StationLab, batteryParts, boxG, cylG, el, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, schemBoard, standBoard, wireG, D_COLOR } from '../common';
import { E_LED as E, STATIONS, SYM, UI, fill } from '../data';
import { SLOTS } from '../zone';
import { CELL_L, CELL_R, KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, WY, digitalMeter, fixed, hostOf, moved, resistorParts, reversed } from '../gear';
import { INK, schem, text } from '../sym';

const V_ON = [2, 3];
const TINT = [0xff2a18, 0x2f6dff];
const I_MAX = 20;

export function buildLed(c: Ctx): Part {
  const t = STATIONS['semi-led'];
  const s = SLOTS['semi-led'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  /** cell = 전지 수 − 1, col 0 = 빨강 · 1 = 파랑 */
  const S = { cell: 1, col: 0, lit: false, cut: false, judged: false, steady: 0, seen: [false, false] };
  const mAOf = (): number => Math.max(0, ((S.cell + 1) * 1.5 - V_ON[S.col]!) * 10);
  const over = (): boolean => mAOf() > I_MAX + 1e-6;
  const B = 0.02;
  const y = WY + B;
  const BZ = -0.24;
  const FZ = 0.4;
  const EX = 1.16;
  const CX = -0.4;
  const TN = CX - 0.44;
  const TP = CX + 0.44;
  const CY = 0.11;
  const KX = 0.6;
  const AX = 0.76;
  const RX = 0.16;
  const LX = -0.52;
  const LK = 1.5;
  f.S(boxG(2.6, B, 1.06, 0, B / 2, 0.09), M.pcb);
  f.S(boxG(0.8, 0.05, 0.13, CX, 0.04, BZ), M.black);
  f.S(mergeGeos([TN, TP].map((x) => cylG(0.02, 0.026, CY - B, x, B, BZ, 14))), M.brass);
  const packs = [1, 2, 3].map((n) => {
    const half = (n * CELL_L) / 2;
    const leads = n === 3 ? [] : [[mergeGeos([-1, 1].map((d) => wireG([[CX + d * 0.44, CY, BZ], [CX + d * half, CY, BZ]], 0.01))), M.copper] as [THREE.BufferGeometry, THREE.Material]];
    const g = rigid([...batteryParts(M, n, CX, CY, BZ, CELL_L, CELL_R), ...leads]);
    f.g.add(g);
    return g;
  });
  f.S(mergeGeos([-1, 1].map((d) => wireG([[CX + d * 0.44, CY, BZ], [CX + d * 0.355, CY, BZ]], 0.01))), M.copper);
  const knife = new Knife(c, h, KX, BZ, B);
  const meter = digitalMeter(c, h, AX, FZ, B);
  fixed(h.put, resistorParts(M), RX, B, FZ);
  const led = new Led(c, f.g, LX, FZ, { k: LK });
  led.g.position.y = B;
  const ly = WY * LK + B;
  const w1: P3[] = [[TP, CY, BZ], [TP + 0.1, y, BZ], [KX - KNIFE_H, 0.075, BZ]];
  const w2: P3[] = [[KX + KNIFE_H, 0.075, BZ], [EX, y, BZ], [EX, y, FZ], [AX + 0.14, y, FZ]];
  const w3: P3[] = [[AX - 0.14, y, FZ], [RX + RES_H, y, FZ]];
  const w4: P3[] = [[RX - RES_H, y, FZ], [LX + LED_H * LK, ly, FZ]];
  const w5: P3[] = [[LX - LED_H * LK, ly, FZ], [LX - LED_H * LK - 0.06, y, FZ], [-EX, y, FZ], [-EX, y, BZ], [TN - 0.08, y, BZ], [TN, CY, BZ]];
  f.S(mergeGeos([w1, w2, w3, w4, w5].map((w) => wireG(w, 0.012))), M.wire);
  const path = (): P3[] => {
    const half = ((S.cell + 1) * CELL_L) / 2 - 0.02;
    return [...w1, [KX - KNIFE_H, 0.1, BZ], [KX + KNIFE_H, 0.1, BZ], ...w2, ...w3, ...moved(reversed(RES_PATH), RX, FZ, 0, B), ...w4, ...moved(Led.path(), LX, FZ, 0, B, LK), ...w5, [CX - half - 0.03, CY + 0.014, BZ], [CX - half, CY + 0.056, BZ], [CX + half, CY + 0.056, BZ], [CX + half + 0.03, CY + 0.014, BZ]];
  };
  const flow = new Flow(c.beads, 50, path(), f.g.matrixWorld, 0.0145);
  f.label(t.labels.battery!, CX, 0.21, BZ);
  f.label(t.labels.sw!, KX + 0.02, 0.05, BZ + 0.13);
  f.label(t.labels.meter!, AX, 0.05, FZ + 0.12);
  f.label(t.labels.res!, RX, 0.05, FZ + 0.12);
  f.label(t.labels.led!, LX - 0.06, 0.05, FZ + 0.16);

  const board = schemBoard(
    c,
    f,
    -0.5,
    0.92,
    0.6,
    (g, W, H) => {
      schem(
        g,
        110,
        140,
        W - 110,
        H - 140,
        {
          top: [{ k: 'battery', n: S.cell + 1, name: SYM.battery }, { k: knife.want ? 'swClosed' : 'swOpen', name: SYM.sw }],
          bottom: [{ k: 'box', name: SYM.meter, a: 76 }, { k: 'res', name: SYM.res }, { k: 'led', name: SYM.led, lit: S.lit ? mAOf() / I_MAX : 0, glow: S.col ? '#3a7dff' : '#ff5a3c' }]
        },
        { live: S.lit, a: 70, fs: 40, lw: 8, arrow: 0.8 }
      );
    },
    { lz: -0.62, y: 0.68 }
  );
  // 빛이 넓어진 길
  const road = new Board(960, 640, 0.9, 0.6, (g, W, H) => {
    g.fillStyle = c.bright ? '#1d2c36' : '#121c23';
    g.fillRect(0, 0, W, H);
    text(g, E.road.title, W / 2, 62, 52, '#eaf6fb');
    const cols = ['#5a3038', '#ff4a30', '#3f86ff', '#ffffff'];
    E.road.items.forEach(([when, what], i) => {
      const yy = 164 + i * 122;
      if (i) {
        g.strokeStyle = 'rgba(234,246,251,.5)';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(130, yy - 80);
        g.lineTo(130, yy - 44);
        g.stroke();
      }
      g.fillStyle = cols[i]!;
      g.beginPath();
      g.arc(130, yy, 38, 0, 7);
      g.fill();
      if (!i) {
        // 눈에 보이지 않는 빛: 점선 테
        g.setLineDash([10, 9]);
        g.strokeStyle = '#eaf6fb';
        g.lineWidth = 4;
        g.stroke();
        g.setLineDash([]);
      }
      text(g, when, 210, yy, 46, '#ffd98a', 'left', 300);
      text(g, what, 530, yy, 48, '#eaf6fb', 'left', 390);
    });
    g.strokeStyle = INK;
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
  });
  standBoard(c, f, road, 0.5, 0.9, 0.6, { lz: -0.62, y: 0.68 });
  photoStand(c, f, { lx: -1.28, lz: -0.6, width: 0.48, index: 0, y: 0.62 });
  photoStand(c, f, { lx: 1.28, lz: -0.6, width: 0.48, index: 1, y: 0.62 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const sync = (): void => {
    packs.forEach((g, i) => (g.visible = i === S.cell));
    led.tint(TINT[S.col]!);
    flow.setPath(path());
  };
  let goal: HTMLElement | null = null;
  let cp: ReturnType<StationLab['pick']> | null = null;
  let lp: ReturnType<StationLab['pick']> | null = null;
  let sw: HTMLButtonElement | null = null;
  const change = (l: StationLab, o: { cell?: number; col?: number }): void => {
    if ((o.cell ?? S.cell) === S.cell && (o.col ?? S.col) === S.col) return;
    Object.assign(S, o, { cut: false, judged: false, steady: 0 });
    l.wipe();
    if (knife.want) {
      knife.want = false;
      l.info(E.autoOff);
    }
    sync();
  };
  const toggle = (l: StationLab): void => {
    Object.assign(S, { cut: false, judged: false, steady: 0 });
    if (l.asking()) l.wipe();
    if (knife.want) {
      knife.want = false;
      if (l.kind() !== 'ok') l.wipe();
      return;
    }
    if (over()) {
      knife.snap(false);
      S.cut = true;
      return l.fail(E.over, E.hintOver);
    }
    knife.want = true;
    if (mAOf() <= 0) l.fail(E.bad, E.hint);
    else l.wipe();
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(2.6, 1.5, 0.38),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['exp', 'simple'],
    ui(l, host) {
      goal = el('div', 'se-goal');
      host.appendChild(goal);
      cp = l.pick(host, E.cells, E.cellOpts, 'cell', (i) => change(l, { cell: i }));
      lp = l.pick(host, E.color, E.colors, 'col', (i) => change(l, { col: i }), '44%');
      sw = l.btn('', 'sw', () => toggle(l));
      l.row(host, sw);
    },
    paint() {
      if (goal) goal.textContent = fill(E.goal, { 빨강: S.seen[0] ? E.yes : E.no, 파랑: S.seen[1] ? E.yes : E.no });
      cp?.set(S.cell);
      lp?.set(S.col);
      if (sw) {
        sw.textContent = knife.want ? UI.swOff : UI.swOn;
        sw.classList.toggle('se-on', knife.want);
      }
    },
    reset(l) {
      Object.assign(S, { cell: l.easy ? 1 : 0, col: l.easy ? 0 : 1, cut: false, judged: false, steady: 0, seen: [false, false] });
      knife.snap(false);
      sync();
    },
    demo(l) {
      l.after(0.8, () => change(l, { cell: 1, col: 0 }));
      l.after(1.6, () => toggle(l));
      l.after(5.5, () => change(l, { cell: 2, col: 1 }));
      l.after(7.2, () => toggle(l));
      l.after(12, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { cell: 2, col: 1, cut: false, judged: true });
      knife.snap(true);
      sync();
    },
    closed() {
      goal = null;
      cp = lp = null;
      sw = null;
    },
    state: () => ({ cell: S.cell, col: S.col, on: knife.want, lit: S.lit, i: S.lit ? mAOf() : 0, cut: S.cut, seen: S.seen.map(Number).join(''), beads: flow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.3);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.update(dt);
      const i = knife.closed && !over() ? mAOf() : 0;
      S.lit = i > 0;
      led.set(i / I_MAX);
      meter.set(`${i} mA`);
      flow.run(dt, S.lit ? 0.04 + i * 0.016 : 0);
      board.sync([S.cell, S.col, knife.want, S.lit].join());
      if (!lab.isOpen() || !S.lit || S.judged) return;
      S.steady += dt;
      if (S.steady < 0.6) return;
      S.judged = true;
      S.seen[S.col] = true;
      const msg = fill(E.lit, { 전류: i, 밝기: (i / I_MAX) * 100 });
      if (S.seen.every(Boolean)) lab.win(E.ok, E.why, E.whyBad);
      else lab.info(`${msg} ${S.col ? E.nextRed : E.nextBlue}`);
      lab.s.paint?.(lab);
    }
  };
}
