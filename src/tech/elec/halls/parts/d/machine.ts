// parts-machine 전기 부품 — 1 변압기(왼쪽, 전원 쪽 10번 · 전구 쪽 5/10/20번), 2 전동기와 발전기(오른쪽, 같은 장치에 건전지 또는 전구). 값 표 E2-030~034.
// 변압기: 두 코일은 이어져 있지 않다. 교류면 두 쪽 알갱이가 왔다 갔다 하고, 직류면 전원 쪽만 한 방향으로 흐르고 전구 쪽은 0.
// 전동기/발전기: 정류자(축 왼쪽 끝)가 있어 바깥 전선의 전류는 한 방향이고, 코일 안은 반 바퀴마다 방향이 바뀐다.
//   같은 쪽으로 돌 때 발전기의 전류는 전동기 때와 반대 방향으로 흐른다. 코일이 멈추면 전기가 생기지 않는다.
// 실패: 직류를 이음 · 감은 수가 같음 · 목표와 반대 · 전구를 이었는데 돌리지 않음.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, ease, fitView, frameOf, helix, light, mergeGeos, plinth, register, rigid, rodG, schemBoard, tubeG, wireG, D_COLOR } from '../common';
import { E_MACH as E, STATIONS, SYM } from '../data';
import { SLOTS } from '../zone';
import { Bulb, WY, cell, hostOf, moved, valueTag } from '../gear';
import { HOT, INK, arrowHead, drawSym, text } from '../sym';

const N1 = 10;
const N2 = [5, 10, 20];
const V1 = 3;

export function buildMachine(c: Ctx): Part {
  const t = STATIONS['parts-machine'];
  const s = SLOTS['parts-machine'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);

  // ── 1 변압기 ──
  const Z = 0.12;
  const L1 = -0.74;
  const L2 = -0.46;
  const Y0 = 0.1;
  const Y1 = 0.34;
  const CR = 0.06;
  f.S(mergeGeos([boxG(0.36, 0.07, 0.075, -0.6, 0.035, Z), boxG(0.36, 0.07, 0.075, -0.6, 0.405, Z), boxG(0.075, 0.3, 0.075, L1, 0.22, Z), boxG(0.075, 0.3, 0.075, L2, 0.22, Z)]), M.iron);
  const coilPts = (x: number, n: number, phase: number, per: number): P3[] => helix([x, Y1, Z], [x, Y0, Z], CR, n, per, phase);
  // 축이 아래를 볼 때 sin 쪽은 −x 라서, 바깥쪽(왼쪽 다리는 −x)에서 시작하고 끝난다
  const c1 = coilPts(L1, N1, Math.PI / 2, 12);
  f.S(tubeG(c1, 0.0062, 5), M.copper);
  const seconds = N2.map((n) => {
    const m = new THREE.Mesh(tubeG(coilPts(L2, n, -Math.PI / 2, 10), n > 12 ? 0.0046 : 0.0062, 5), M.wire);
    f.g.add(m);
    return m;
  });
  const SX = -1.0;
  const zb = Z - 0.26;
  const zf = Z + 0.26;
  const pIn: P3[] = [[SX, 0.1, zb], [SX + 0.1, 0.12, zb], c1[0]!];
  const pOut: P3[] = [c1[c1.length - 1]!, [SX + 0.14, 0.1, zf], [SX, 0.1, zf]];
  f.S(mergeGeos([wireG(pIn, 0.008), wireG(pOut, 0.008)]), M.wire);
  const ac = rigid([
    [boxG(0.17, 0.2, 0.44, SX, 0.1, Z), M.white],
    [boxG(0.18, 0.02, 0.45, SX, 0.205, Z), M.pcb],
    [mergeGeos([cylG(0.014, 0.014, 0.03, SX, 0.085, zb + 0.02), cylG(0.014, 0.014, 0.03, SX, 0.085, zf - 0.02)]), M.brass]
  ]);
  const wave: P3[] = [];
  for (let i = 0; i <= 16; i++) wave.push([SX - 0.05 + (i / 16) * 0.1, 0.12 + Math.sin((i / 16) * Math.PI * 2) * 0.03, Z + 0.223]);
  ac.add(new THREE.Mesh(tubeG(wave, 0.005, 5), M.red));
  const dc = new THREE.Group();
  for (const d of [-0.12, 0.12]) {
    const g = cell(c);
    g.rotation.y = Math.PI / 2;
    g.position.set(SX, 0.1, Z + d);
    dc.add(g);
  }
  dc.add(rigid([[boxG(0.12, 0.05, 0.46, SX, 0.025, Z), M.black]]));
  f.g.add(ac, dc);
  const BX = -0.18;
  const BK = 0.8;
  const bulb = new Bulb(c, f.g, BX, Z, BK);
  bulb.g.rotation.y = Math.PI / 2;
  const top2: P3 = [L2 + CR, Y1, Z];
  const bot2: P3 = [L2 + CR, Y0, Z];
  const by = WY * BK;
  const sIn: P3[] = [top2, [L2 + 0.13, 0.3, Z - 0.1], [BX, by, Z - 0.18], [BX, by, Z - 0.1]];
  const sOut: P3[] = [[BX, by, Z + 0.1], [BX, by, Z + 0.18], [L2 + 0.13, by, Z + 0.18], bot2];
  f.S(mergeGeos([wireG(sIn, 0.008), wireG(sOut, 0.008)]), M.wire);
  const prim = new Flow(c.beads, 40, [...pIn, ...c1, ...pOut, [SX, 0.16, zf - 0.05], [SX, 0.16, zb + 0.05]], f.g.matrixWorld, 0.0105);
  const bulbPath = moved(Bulb.path().map(([x, y, z]) => [x * BK, y * BK, z] as P3), BX, Z, -Math.PI / 2);
  const paths2 = N2.map((n) => [...sIn, ...bulbPath, ...sOut, ...[...coilPts(L2, n, -Math.PI / 2, 10)].reverse()]);
  const sec = new Flow(c.beads, 40, paths2[1]!, f.g.matrixWorld, 0.0105);
  const r1 = valueTag(h, -0.84, 0.055, 0.46, 0.2);
  const r2 = valueTag(h, -0.38, 0.055, 0.46, 0.2);
  f.label(t.labels.src!, -1.06, 0.045, 0.47);
  f.label(t.labels.core!, -0.6, 0.485, Z + 0.04);
  f.label(t.labels.first!, -0.92, 0.42, Z + 0.05);
  f.label(t.labels.second!, -0.27, 0.42, Z + 0.05);

  // ── 2 전동기와 발전기 ──
  const AX = 0.74;
  const AY = 0.3;
  const AZ = 0.03;
  f.S(mergeGeos([boxG(0.72, 0.03, 0.34, AX - 0.02, 0.015, AZ), boxG(0.32, 0.1, 0.1, AX, 0.07, AZ - 0.02), boxG(0.32, 0.45, 0.03, AX, 0.25, AZ - 0.115)]), M.dark);
  f.S(mergeGeos([boxG(0.02, 0.32, 0.05, AX - 0.22, 0.16, AZ), boxG(0.02, 0.32, 0.05, AX + 0.22, 0.16, AZ)]), M.steel);
  f.S(boxG(0.32, 0.06, 0.2, AX, AY + 0.15, AZ - 0.005), M.red);
  f.S(boxG(0.32, 0.05, 0.2, AX, AY - 0.155, AZ - 0.005), M.blue);
  const rotor = new THREE.Group();
  rotor.position.set(AX, AY, AZ);
  const W2 = 0.1;
  const H2 = 0.13;
  const turnsG = [-0.009, 0, 0.009].flatMap((o) => [rodG([-H2, o, W2], [H2, o, W2], 0.005, 6), rodG([-H2, o, -W2], [H2, o, -W2], 0.005, 6), rodG([H2, o, W2], [H2, o, -W2], 0.005, 6), rodG([-H2, o, W2], [-H2, o, 0.014], 0.005, 6), rodG([-H2, o, -W2], [-H2, o, -0.014], 0.005, 6)]);
  rotor.add(
    rigid([
      [rodG([-0.36, 0, 0], [0.31, 0, 0], 0.009, 10), M.steel],
      [mergeGeos(turnsG), M.copper],
      [boxG(0.24, 0.02, 0.17), M.wood],
      [mergeGeos([wireG([[-H2, 0, 0.014], [-0.31, 0, 0.014]], 0.004), wireG([[-H2, 0, -0.014], [-0.31, 0, -0.014]], 0.004)]), M.copper],
      [new THREE.CylinderGeometry(0.024, 0.024, 0.05, 20).rotateZ(Math.PI / 2).translate(-0.32, 0, 0), M.brass],
      [boxG(0.052, 0.05, 0.004, -0.32, 0, 0), M.black],
      [boxG(0.014, 0.11, 0.022, 0.305, 0.045, 0), M.steel],
      [rodG([0.305, 0.09, 0], [0.37, 0.09, 0], 0.015, 12), M.wood]
    ])
  );
  f.g.add(rotor);
  const QX = AX - 0.32;
  const PZ = 0.42;
  const TL = 0.5;
  const TR = 0.98;
  const wF: P3[] = [[QX, AY, AZ + 0.028], [QX, 0.12, AZ + 0.05], [QX, WY, AZ + 0.2], [QX, WY, PZ], [TL, WY, PZ]];
  const wB: P3[] = [[TR, WY, PZ], [1.1, WY, PZ], [1.1, WY, AZ - 0.2], [QX, WY, AZ - 0.2], [QX, 0.12, AZ - 0.05], [QX, AY, AZ - 0.028]];
  f.S(mergeGeos([wireG(wF, 0.009), wireG(wB, 0.009)]), M.wire);
  f.S(mergeGeos([cylG(0.018, 0.022, 0.06, TL, 0, PZ, 12), cylG(0.018, 0.022, 0.06, TR, 0, PZ, 12)]), M.brass);
  const LX = (TL + TR) / 2;
  const loadB = new THREE.Group();
  for (const d of [-0.12, 0.12]) {
    const g = cell(c);
    g.position.set(LX + d, 0.085, PZ);
    loadB.add(g);
  }
  loadB.add(rigid([[boxG(0.4, 0.035, 0.1, LX, 0.0175, PZ), M.black]]));
  const loadL = new THREE.Group();
  const lamp = new Bulb(c, loadL, LX, PZ, 0.8);
  loadL.add(rigid([[mergeGeos([wireG([[TL, WY, PZ], [LX - 0.1, by, PZ]], 0.008), wireG([[TR, WY, PZ], [LX + 0.1, by, PZ]], 0.008)]), M.wire]]));
  f.g.add(loadB, loadL);
  // 전류(건전지일 때): 건전지 + (오른쪽) → 뒤 전선 → 솔 → 코일 → 앞 솔 → 건전지 −
  const through: P3[][] = [
    [[TL, WY, PZ], [LX - 0.23, 0.14, PZ], [LX + 0.23, 0.14, PZ], [TR, WY, PZ]],
    [[TL, WY, PZ], ...moved(Bulb.path().map(([x, y, z]) => [x * 0.8, y * 0.8, z] as P3), LX, PZ), [TR, WY, PZ]]
  ];
  const ext = new Flow(c.beads, 36, [...wB, ...wF, ...through[0]!], f.g.matrixWorld, 0.0115);
  const inner = new Flow(c.beads, 16, [[-0.3, 0.006, 0.02], [-H2, 0.012, 0.02], [-H2, 0.012, W2], [H2, 0.012, W2], [H2, 0.012, -W2], [-H2, 0.012, -W2], [-H2, 0.012, -0.02], [-0.3, 0.006, -0.02]], rotor.matrixWorld, 0.0105);
  f.label(t.labels.magnet!, AX + 0.06, 0.525, AZ + 0.1);
  f.label(t.labels.coil!, AX - 0.3, 0.42, AZ + 0.06);
  // 쉬고 있는 본보기: 기어 모터 · 모터 드라이버
  f.S(mergeGeos([boxG(0.17, 0.07, 0.07, 0.06, 0.035, 0.36)]), M.yellow);
  f.S(mergeGeos([new THREE.CylinderGeometry(0.03, 0.03, 0.08, 18).rotateZ(Math.PI / 2).translate(0.18, 0.035, 0.36), rodG([0.0, 0.035, 0.39], [0.0, 0.035, 0.43], 0.01, 10)]), M.steel);
  f.S(boxG(0.17, 0.02, 0.15, 0.08, 0.01, 0.02), M.red);
  f.S(boxG(0.07, 0.06, 0.05, 0.08, 0.05, 0.0), M.black);
  f.S(mergeGeos([-0.05, 0, 0.05].map((d) => boxG(0.035, 0.03, 0.03, 0.08 + d, 0.035, 0.07))), M.blue);
  f.label(t.labels.gear!, 0.07, 0.045, 0.53);
  f.label(t.labels.driver!, 0.07, 0.135, 0.03);

  const S = { stage: 0, done: [false, false], ac: true, n: 1, step: 0, bat: true, hand: false, om: 0, ang: 0, m: false, g: false, ph: 0 };
  const v2 = (): number => (S.ac ? (V1 * N2[S.n]!) / N1 : 0);
  const cur = (): number => (S.bat ? 1 : S.om / 5);
  const board = schemBoard(c, f, 0, 1.72, 0.58, (g, _W, H) => {
    g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = 6;
    g.lineJoin = g.lineCap = 'round';
    const ln = (...p: number[]): void => {
      g.beginPath();
      g.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
      g.stroke();
    };
    const y0 = 60;
    const y1 = H - 60;
    const ym = H / 2;
    const side = (k: 'ac' | 'battery', x: number): void => {
      g.save();
      g.translate(x, ym);
      g.rotate(-Math.PI / 2);
      g.strokeStyle = INK;
      drawSym(g, { k, n: k === 'battery' ? 2 : 1 }, 60);
      g.restore();
      g.strokeStyle = g.fillStyle = INK;
      g.lineWidth = 6;
    };
    const lampBox = (x: number, lit: number): void => {
      g.fillStyle = '#ffffff';
      g.fillRect(x - 50, ym - 34, 100, 68);
      if (lit > 0) {
        g.fillStyle = `rgba(255,194,60,${0.25 + 0.6 * lit})`;
        g.fillRect(x - 50, ym - 34, 100, 68);
      }
      g.strokeRect(x - 50, ym - 34, 100, 68);
      text(g, SYM.lamp, x, ym, 32, INK);
      ln(x, y0, x, ym - 34);
      ln(x, ym + 34, x, y1);
    };
    if (S.stage === 0) {
      const wind = (x: number, dir: number, n: number): void => {
        const a = y0 + 14;
        const b = y1 - 14;
        g.lineWidth = n > 12 ? 4 : 6;
        g.beginPath();
        g.moveTo(x, a);
        for (let i = 0; i < n; i++) g.quadraticCurveTo(x + dir * 46, a + ((b - a) * (i + 0.5)) / n, x, a + ((b - a) * (i + 1)) / n);
        g.stroke();
        g.lineWidth = 6;
        ln(x, y0, x, a);
        ln(x, b, x, y1);
      };
      side(S.ac ? 'ac' : 'battery', 150);
      ln(150, ym - 60, 150, y0, 440, y0);
      ln(150, ym + 60, 150, y1, 440, y1);
      wind(440, 1, N1);
      g.fillStyle = '#6d7780';
      g.fillRect(494, y0 - 14, 12, y1 - y0 + 28);
      g.fillRect(518, y0 - 14, 12, y1 - y0 + 28);
      wind(584, -1, N2[S.n]!);
      ln(584, y0, 874, y0);
      ln(584, y1, 874, y1);
      lampBox(874, v2() / 6);
      text(g, E.v1, 316, ym - 26, 30, INK);
      text(g, `${V1} V`, 316, ym + 22, 46, '#b8442e');
      text(g, E.v2, 706, ym - 26, 30, INK);
      text(g, `${v2()} V`, 706, ym + 22, 46, '#b8442e');
      return;
    }
    ln(150, y0, 470, y0);
    ln(150, y1, 470, y1);
    if (S.bat) {
      side('battery', 150);
      ln(150, y0, 150, ym - 60);
      ln(150, ym + 60, 150, y1);
    } else lampBox(150, S.om > 0.3 ? S.om / 5 : 0);
    const on = S.bat || S.om > 0.3;
    if (S.bat) {
      g.beginPath();
      g.arc(470, ym, 46, 0, 7);
      g.stroke();
      text(g, 'M', 470, ym + 2, 54, INK, 'center', 0, 900);
      ln(470, y0, 470, ym - 46);
      ln(470, ym + 46, 470, y1);
    } else {
      g.strokeRect(414, ym - 34, 112, 68);
      text(g, t.book[1]!.tab, 470, ym, 32, INK);
      ln(470, y0, 470, ym - 34);
      ln(470, ym + 34, 470, y1);
    }
    if (on) {
      g.fillStyle = HOT;
      arrowHead(g, 310, y0, S.bat ? 0 : Math.PI, 18);
      arrowHead(g, 310, y1, S.bat ? Math.PI : 0, 18);
    }
    text(g, S.bat ? t.book[0]!.tab : t.book[1]!.tab, 780, ym - 46, 50, INK, 'center', 380);
    text(g, S.bat ? E.doneM : on ? E.doneG : '', 780, ym + 34, 44, '#b0640c', 'center', 400);
  });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.38 });

  const show = (): void => {
    ac.visible = S.ac;
    dc.visible = !S.ac;
    seconds.forEach((m, i) => (m.visible = i === S.n));
    sec.setPath(paths2[S.n]!);
    r1.set(`${V1} V`);
    r2.set(`${v2()} V`);
    loadB.visible = S.bat;
    loadL.visible = !S.bat;
    ext.setPath([...wB, ...wF, ...through[S.bat ? 0 : 1]!]);
  };
  const views = [f.view(1.95, 1.4, 0.32, -0.45), f.view(1.95, 1.35, 0.32, 0.5)];
  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let paints: (() => void)[] = [];
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  const quiet = (l: StationLab): void => {
    if (l.kind() === 'bad') l.say('', '');
    show();
  };
  const check = (l: StationLab): void => {
    if (S.step > 1) return;
    if (!S.ac) return l.fail(E.badDc, E.hintDc);
    if (S.n === 1) return l.fail(E.badSame, E.hintT);
    if (S.step === 0) {
      if (S.n === 0) return l.fail(E.badLow, E.hintT);
      S.step = 1;
      return l.info(E.step);
    }
    if (S.n === 2) return l.fail(E.badHigh, E.hintT);
    S.step = 2;
    l.win(E.okT, undefined, [], () => finish(l, 0));
  };
  const run = (l: StationLab): void => {
    if (S.bat) S.m = true;
    else if (S.hand) S.g = true;
    else return l.fail(E.badStill, E.hintM);
    if (S.m && S.g) l.win(E.okM, E.why, E.whyBad, () => finish(l, 1));
    else l.info(S.bat ? E.isMotor : E.isGen);
  };
  const setLoad = (l: StationLab, bat: boolean): void => {
    if (bat === S.bat) return;
    S.bat = bat;
    S.hand = false;
    S.om = 0;
    quiet(l);
  };
  const hand = (l: StationLab): void => {
    if (S.bat) return l.info(E.handBat);
    S.hand = !S.hand;
    if (l.kind() === 'bad') l.say('', '');
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    if (S.stage === 0) {
      const goal = document.createElement('div');
      goal.className = 'pt-goal';
      host.appendChild(goal);
      const a = l.pick(host, E.src, E.srcs, 'src', (i) => {
        S.ac = i === 0;
        quiet(l);
      });
      const b = l.pick(host, E.turns, E.turnOpts, 'n', (i) => {
        S.n = i;
        quiet(l);
      });
      l.row(host, l.btn(E.check, 'check', () => check(l)));
      paints.push(() => {
        goal.textContent = E.goals[S.step] ?? '';
        a.set(S.ac ? 0 : 1);
        b.set(S.n);
      });
    } else {
      const a = l.pick(host, E.load, E.loads, 'load', (i) => setLoad(l, i === 0));
      const bh = l.btn('', 'hand', () => hand(l));
      l.row(host, bh, l.btn(E.run, 'run', () => run(l)));
      const marks = document.createElement('div');
      marks.className = 'pt-goal';
      host.appendChild(marks);
      paints.push(() => {
        a.set(S.bat ? 0 : 1);
        bh.textContent = E.hand[S.hand ? 1 : 0]!;
        bh.classList.toggle('pt-on', S.hand);
        marks.textContent = [S.m && E.doneM, S.g && E.doneG].filter(Boolean).map((q) => `✓ ${q as string}`).join('   ');
      });
    }
  };
  const go = (l: StationLab, i: number, focus = true): void => {
    Object.assign(S, { stage: i, ac: l.easy, n: 1, step: 0, bat: false, hand: false, om: 0, m: false, g: false });
    show();
    l.setHow(E.how[i]![l.easy ? 0 : 1]);
    l.say('', '');
    if (focus) l.x?.focus(fitView(views[i]!));
    render(l);
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: views[0]!,
    orbit: [1.0, 5],
    how: [E.how[0]![0], E.how[0]![1]],
    notes: ['exp', 'simple'],
    ui(l, el) {
      stagePick = l.pick(el, '', E.stages, 'stage', (i) => go(l, i));
      host = document.createElement('div');
      el.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!));
      for (const p of paints) p();
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0, false);
      l.x?.focus(fitView(views[0]!));
    },
    demo(l) {
      const set = (at: number, fn: () => void): void =>
        l.after(at, () => {
          fn();
          show();
        });
      if (!l.easy) set(0.6, () => (S.ac = true));
      set(1.4, () => (S.n = 2));
      l.after(3, () => check(l));
      set(5, () => (S.n = 0));
      l.after(6.6, () => check(l));
      l.after(9, () => go(l, 1));
      l.after(10.4, () => setLoad(l, true));
      l.after(12.4, () => run(l));
      l.after(15, () => setLoad(l, false));
      l.after(16, () => hand(l));
      l.after(18, () => run(l));
      l.after(21, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 0, ac: true, n: 2, step: 0, bat: true, hand: false });
      show();
    },
    closed() {
      host = null;
      stagePick = null;
      paints = [];
    },
    state: () => ({ stage: S.stage, step: S.step, done: S.done.map(Number).join(''), ac: S.ac, n: S.n, v2: v2(), bat: S.bat, hand: S.hand, om: +S.om.toFixed(1), lit: v2() > 0, lamp: !S.bat && S.om > 0.3, beads: ext.running, sec: sec.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      S.ph += dt * 4;
      // 전구 쪽 전류는 전압이 높을수록 크고, 전원 쪽 전류는 그 (감은 수의 비)배 — 전압을 높인 쪽의 전류가 더 작아야 에너지가 맞는다
      const osc = Math.sin(S.ph) * 0.16 * Math.pow(N2[S.n]! / N1, 0.6);
      prim.run(dt, S.ac ? (osc * N2[S.n]!) / N1 : 0.14, true);
      sec.run(dt, S.ac ? osc : 0, S.ac);
      bulb.set(S.ac ? 0.12 + v2() * 0.13 : 0);
      const to = S.bat || S.hand ? 5 : 0;
      S.om = Math.abs(to - S.om) < 0.05 ? to : ease(S.om, to, dt, to ? 3 : 4);
      S.ang = (S.ang + S.om * dt) % (Math.PI * 2);
      rotor.rotation.x = S.ang;
      rotor.updateMatrixWorld(true);
      const on = S.bat || S.om > 0.3;
      const dir = (S.bat ? 1 : -1) * cur() * 0.22;
      ext.run(dt, on ? dir : 0, on);
      inner.run(dt, on ? dir * (Math.cos(S.ang) >= 0 ? 1 : -1) : 0, on);
      lamp.set(!S.bat && on ? (S.om / 5) * 0.85 : 0);
      board.sync([S.stage, S.ac, S.n, S.bat, on, S.bat ? 0 : Math.round(S.om * 4)].join());
    }
  };
}
