// spark-ohm 옴의 법칙 — 전지(1.5·3·4.5 V)와 저항(10·20·30 Ω)을 골라 전류를 목표에 맞춘다. 전류 = 전압 ÷ 저항(값 표 E1-019·E2-040).
// 저항 앞뒤의 전류계 둘은 늘 같은 값(E2-042). 실패: 스위치 열림 · 목표보다 큼 · 작음. 저항은 지그재그 기호(판정 7).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Board, Flow, StationLab, frameOf, plinth, register, light, batteryParts, boxG, wireG, mergeGeos, rigid, zigzag, num, B_COLOR } from '../common';
import { STATIONS, E_OHM as E, UI, fill } from '../data';
import { SLOTS } from '../zone';
import { Knife, digitalMeter } from '../parts';
import { FONT, css } from '../../../../../musk/kit/text';

const VS = [1.5, 3, 4.5];
const RS = [10, 20, 30];
const GOALS = [
  [0.3, 0.15],
  [0.45, 0.15, 0.1]
];

export function buildOhm(c: Ctx): Part {
  const t = STATIONS['spark-ohm'];
  const s = SLOTS['spark-ohm'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const FZ = 0.3;
  const BZ = -0.18;
  // 전지 받침: 세 칸을 나란히(왼쪽이 +). 쓰지 않는 칸은 구리 막대가 잇는다
  const CW = 0.26;
  const X0 = -0.56;
  f.S(boxG(CW * 3 + 0.08, 0.03, 0.15, X0 + CW * 1.5, 0.015, BZ), M.woodDark);
  const cells: THREE.Group[] = [];
  const bars: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const g = rigid(batteryParts(M, 1, 0, 0, 0, CW, 0.052));
    g.rotation.y = Math.PI;
    g.position.set(X0 + CW * (i + 0.5), 0.085, BZ);
    f.g.add(g);
    cells.push(g);
    const b = rigid([[boxG(CW, 0.014, 0.03), M.copper]]);
    b.position.set(X0 + CW * (i + 0.5), 0.085, BZ);
    f.g.add(b);
    bars.push(b);
  }
  const XE = X0 + CW * 3;
  const knife = new Knife(c, f, 0.62, BZ, 0.2);
  const a1 = digitalMeter(c, f, -0.55, FZ);
  const a2 = digitalMeter(c, f, 0.55, FZ);
  // 저항(사기 막대에 감은 띠)
  f.S(mergeGeos([boxG(0.03, 0.07, 0.07, -0.17, 0.035, FZ), boxG(0.03, 0.07, 0.07, 0.17, 0.035, FZ)]), M.brass);
  f.S(new THREE.CylinderGeometry(0.036, 0.036, 0.32, 20).rotateZ(Math.PI / 2).translate(0, 0.08, FZ), M.cream);
  const rings = new THREE.Mesh(new THREE.BufferGeometry(), M.dark);
  f.g.add(rings);
  const setRings = (n: number): void => {
    rings.geometry.dispose();
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n * 5; i++) list.push(new THREE.CylinderGeometry(0.0385, 0.0385, 0.008, 18).rotateZ(Math.PI / 2).translate(-0.13 + (0.26 * (i + 0.5)) / (n * 5), 0.08, FZ));
    rings.geometry = mergeGeos(list);
  };
  const y = 0.05;
  const w1: P3[] = [[X0, 0.085, BZ], [X0 - 0.12, 0.085, BZ], [-0.95, 0.02, BZ], [-0.95, 0.02, FZ], [-0.72, y, FZ], [-0.69, y, FZ]];
  const w2: P3[] = [[-0.41, y, FZ], [-0.3, 0.02, FZ], [-0.24, 0.02, FZ], [-0.18, 0.08, FZ]];
  const w3: P3[] = [[0.18, 0.08, FZ], [0.24, 0.02, FZ], [0.3, 0.02, FZ], [0.41, y, FZ]];
  const w4: P3[] = [[0.69, y, FZ], [0.72, y, FZ], [0.95, 0.02, FZ], [0.95, 0.02, BZ], [0.73, 0.06, BZ]];
  const w5: P3[] = [[0.51, 0.06, BZ], [0.4, 0.05, BZ], [XE, 0.085, BZ]];
  f.S(mergeGeos([w1, w2, w3, w4, w5].map((w) => wireG(w, 0.011))), M.wire);
  /** 도는 길(빈 칸에서는 구리 막대 위, 전지 칸에서는 전지 위로 지난다) */
  const pathFor = (n: number): P3[] => {
    const xe = X0 + CW * n;
    const over: P3[] = n < 3 ? [[xe + 0.02, 0.097, BZ], [xe - 0.02, 0.142, BZ]] : [[xe - 0.02, 0.142, BZ]];
    return [...w1, ...w2, [-0.16, 0.122, FZ], [0.16, 0.122, FZ], ...w3, ...w4, ...w5, ...over, [X0 + 0.03, 0.142, BZ]];
  };
  const flow = new Flow(c.beads, 46, pathFor(2), f.g.matrixWorld, 0.0145);

  // 셈 판
  const S = { v: 1, r: 0, on: true, k: 0, busy: false };
  flow.gap([0.52, 0.06, BZ], [0.72, 0.06, BZ], () => !S.on);
  const amp = (): number =>(S.on ? VS[S.v]! / RS[S.r]! : 0);
  const board = new Board(1024, 400, 1.5, 0.586, (g, W, H) => {
    g.fillStyle = '#1d1812';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 8;
    g.strokeRect(6, 6, W - 12, H - 12);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd98a';
    g.font = `900 62px ${FONT}`;
    g.fillText(E.formula, W / 2, 74);
    g.fillStyle = '#fbf4e6';
    g.font = `900 70px ${FONT}`;
    g.fillText(S.on ? `${VS[S.v]} V ÷ ${RS[S.r]} Ω = ${num(amp())} A` : E.open, W / 2, 190);
    // 지그재그 저항 기호 + 전류 화살표(굵기 = 전류)
    g.strokeStyle = '#f0a860';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    zigzag(g, W / 2 - 170, 312, W / 2 + 170, 34, 3 + S.r * 2);
    const th = 4 + amp() * 60;
    for (const x of [W / 2 - 400, W / 2 + 200]) {
      if (!S.on) continue;
      g.fillStyle = '#ffb347';
      g.fillRect(x, 312 - th / 2, 150, th);
      g.beginPath();
      g.moveTo(x + 150, 312 - th / 2 - 16);
      g.lineTo(x + 200, 312);
      g.lineTo(x + 150, 312 + th / 2 + 16);
      g.fill();
    }
  });
  board.mesh.position.set(0, 0.63, -0.5);
  f.g.add(board.mesh);
  f.S(boxG(1.56, 0.64, 0.03, 0, 0.63, -0.53), M.woodDark);
  f.S(mergeGeos([boxG(0.05, 0.34, 0.05, -0.6, 0.17, -0.54), boxG(0.05, 0.34, 0.05, 0.6, 0.17, -0.54)]), M.woodDark);
  f.label(t.labels.battery!, X0 + CW * 1.5, 0.21, BZ + 0.02);
  f.label(t.labels.sw!, 0.9, 0.17, BZ - 0.06);
  f.label(t.labels.a1!, -0.55, 0.28, FZ + 0.02);
  f.label(t.labels.a2!, 0.55, 0.28, FZ + 0.02);
  f.label(t.labels.res!, 0, 0.19, FZ + 0.02);
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const show = (): void => {
    cells.forEach((g, i) => (g.visible = i <= S.v));
    bars.forEach((g, i) => (g.visible = i > S.v));
    flow.setPath(pathFor(S.v + 1));
    setRings(S.r + 1);
    const a = `${num(amp())} A`;
    a1.set(a);
    a2.set(a);
    board.redraw();
  };
  let pv: { set(i: number): void } | null = null;
  let pr: { set(i: number): void } | null = null;
  let bSw: HTMLButtonElement | null = null;
  let goal: HTMLElement | null = null;
  const goals = (l: StationLab): number[] => GOALS[l.easy ? 0 : 1]!;
  const check = (l: StationLab): void => {
    const g = goals(l)[S.k];
    if (g === undefined) return;
    const a = amp();
    if (!S.on) return l.fail(E.badOpen);
    if (Math.abs(a - g) > 0.0005) return l.fail(a > g ? E.badBig : E.badSmall);
    const say = fill(E.step, { 전압: VS[S.v]!, 저항: RS[S.r]!, 전류: num(a) });
    S.k++;
    if (S.k >= goals(l).length) l.win(E.ok, E.why, E.whyBad);
    else l.info(say);
  };
  const set = (l: StationLab, v: number, r: number): void => {
    S.v = v;
    S.r = r;
    if (l.kind() !== 'ok') l.say('', '');
    show();
  };
  const lab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.35, 1.45, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['exp', 'simple'],
    ui(l, host) {
      goal = document.createElement('div');
      goal.className = 'sk-goal';
      host.appendChild(goal);
      pv = l.pick(host, E.volts, VS.map((v) => `${v} V`), 'v', (i) => set(l, i, S.r));
      pr = l.pick(host, E.ohms, RS.map((v) => `${v} Ω`), 'r', (i) => set(l, S.v, i));
      bSw = l.btn('', 'sw', () => {
        S.on = !S.on;
        l.say('', '');
        show();
      });
      l.row(host, bSw, l.btn(E.check, 'check', () => check(l)));
    },
    paint(l) {
      pv?.set(S.v);
      pr?.set(S.r);
      if (bSw) bSw.textContent = S.on ? UI.swOff : UI.swOn;
      const g = goals(l)[S.k];
      if (goal) goal.textContent = g === undefined ? '' : `${fill(E.goalNo, { 수: S.k + 1 })} · ${fill(E.goal, { 전류: num(g) })}`;
    },
    reset(l) {
      Object.assign(S, { v: 0, r: 2, on: l.easy, k: 0 });
      show();
    },
    demo(l) {
      const plan: [number, number][] = l.easy ? [[1, 0], [1, 1]] : [[2, 0], [1, 1], [1, 2]];
      l.after(0.5, () => {
        S.on = true;
        show();
      });
      plan.forEach(([v, r], i) => {
        l.after(1.2 + i * 3.4, () => set(l, v, S.r));
        l.after(2.2 + i * 3.4, () => set(l, S.v, r));
        l.after(3.2 + i * 3.4, () => check(l));
      });
      l.after(1.6 + plan.length * 3.4, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { v: 1, r: 0, on: true, k: 0 });
      show();
    },
    state: () => ({ v: VS[S.v], r: RS[S.r], on: S.on, k: S.k, amp: amp() })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.set(S.on);
      knife.update(dt);
      flow.speed = amp() * 1.5;
      flow.update(dt);
    }
  };
}
