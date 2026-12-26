// bench-steps 오토마타 자동화 여섯 걸음 — 뒤 그림판에 빈자리 여섯, 앞에 계단 여섯 칸, 오른쪽에 캠 오토마타.
// 체험: 걸음 카드를 차례대로 놓는다. 하나 놓을 때마다 계단 한 칸이 켜지고, 여섯을 다 놓으면 오토마타가 움직인다. 보통에서는 평가의 다섯 가지도 고른다.
// 오토마타: 전동기 대신 손잡이 축 하나에 둥근 캠 셋(가운데에서 비켜 끼움)이 돌고, 캠에 얹힌 막대가 오르내려 새가 움직인다. 막대 밑판의 높이 = 축 + 비켜 끼운 만큼 × sin + 반지름(캠과 늘 닿아 있다).

import * as THREE from 'three';
import { type Ctx, type Part, StationLab, boxG, cylG, cylX, ease, el, frameOf, light, mergeGeos, plinth, register, rigid, schemBoard, D_COLOR } from '../common';
import { E_STEPS as E, STATIONS, fill } from '../data';
import { SLOTS } from '../zone';
import { INK, text } from '../sym';
import { css, roundRect } from '../../../../../musk/kit/text';

/** 카드가 섞인 차례 */
const MIX = [3, 0, 5, 2, 4, 1];
const AX = 0.92;
const AZ = 0.16;
const CAM_Y = 0.2;
const CAM_R = 0.075;
const CAM_E = 0.035;
const CAMS: [number, number][] = [[-0.2, 0], [0, 2.1], [0.2, 4.2]];

export function buildSteps(c: Ctx): Part {
  const t = STATIONS['bench-steps'];
  const s = SLOTS['bench-steps'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  // 계단 여섯
  const lit: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.05 + i * 0.045;
    const x = -1.3 + i * 0.27;
    f.S(boxG(0.25, h, 0.5, x, h / 2, 0.24), M.wood);
    const m = new THREE.Mesh(boxG(0.23, 0.014, 0.46, x, h + 0.007, 0.24), M.glowD);
    f.g.add(m);
    lit.push(m);
  }
  // 오토마타
  f.S(boxG(0.76, 0.03, 0.4, AX, 0.015, AZ), M.wood);
  f.S(mergeGeos([-1, 1].map((d) => boxG(0.025, 0.42, 0.32, AX + d * 0.34, 0.24, AZ))), M.wood);
  f.S(boxG(0.72, 0.025, 0.34, AX, 0.46, AZ), M.wood);
  f.S(mergeGeos(CAMS.map(([x]) => cylG(0.022, 0.022, 0.07, AX + x, 0.44, AZ, 14))), M.brass);
  const shaft = rigid([
    [cylX(0.012, 0.86, 0.05, 0, 0, 12), M.steel],
    [mergeGeos(CAMS.map(([x, p]) => cylX(CAM_R, 0.05, x, CAM_E * Math.sin(p), CAM_E * Math.cos(p), 30))), M.red],
    [mergeGeos([boxG(0.014, 0.12, 0.022, 0.47, 0.05, 0), cylX(0.014, 0.07, 0.5, 0.1, 0, 12)]), M.brass]
  ]);
  shaft.position.set(AX, CAM_Y, AZ);
  f.g.add(shaft);
  const birds = CAMS.map(([x], i) => {
    const g = rigid([
      [mergeGeos([cylG(0.045, 0.045, 0.012, 0, 0, 0, 20), cylG(0.009, 0.009, 0.36, 0, 0.01, 0, 10)]), M.steel],
      [mergeGeos([new THREE.SphereGeometry(0.06, 18, 12).scale(1.25, 0.9, 0.8).translate(0, 0.41, 0), new THREE.SphereGeometry(0.038, 14, 10).translate(0.065, 0.462, 0), new THREE.ConeGeometry(0.035, 0.1, 10).rotateZ(Math.PI / 2 + 0.3).translate(-0.1, 0.43, 0)]), [M.blue, M.yellow, M.red][i]!],
      [new THREE.ConeGeometry(0.013, 0.04, 8).rotateZ(-Math.PI / 2).translate(0.115, 0.46, 0), M.gold],
      [mergeGeos([-1, 1].map((d) => new THREE.SphereGeometry(0.007, 8, 6).translate(0.082, 0.474, d * 0.031))), M.black]
    ]);
    g.position.set(AX + x, 0, AZ);
    f.g.add(g);
    return g;
  });
  f.label(t.labels.toy!, AX - 0.02, 0.055, AZ + 0.4);

  const S = { n: 0, evals: [] as string[], ph: 0, v: 0, done: false };
  const board = schemBoard(c, f, -0.35, 2.1, 0.66, (g, W) => {
    const cw = (W - 40) / 6;
    E.short.forEach((name, i) => {
      const x = 20 + (i + 0.5) * cw;
      const on = i < S.n;
      g.fillStyle = on ? css(D_COLOR) : 'rgba(90,60,130,.1)';
      roundRect(g, x - cw / 2 + 5, 34, cw - 10, 148, 14);
      g.fill();
      text(g, String(i + 1), x, 74, 46, on ? '#ffffff' : '#8d80a0', 'center', 0, 900);
      if (on) text(g, name, x, 138, 29, '#ffffff', 'center', cw - 22);
    });
    g.strokeStyle = 'rgba(90,60,130,.4)';
    E.evals.forEach((q, i) => {
      const w = (W - 60) / 5;
      const x = 30 + (i + 0.5) * w;
      const on = S.evals.includes(q);
      g.fillStyle = on ? '#2f9468' : 'rgba(90,60,130,.1)';
      roundRect(g, x - w / 2 + 6, 214, w - 12, 72, 14);
      g.fill();
      text(g, on ? q : String(i + 1), x, 252, 30, on ? '#ffffff' : '#8d80a0', 'center', w - 24);
    });
    g.strokeStyle = INK;
  }, { y: 0.98, lz: -0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  let ask: HTMLElement | null = null;
  let cards: HTMLElement | null = null;
  let evs: HTMLElement | null = null;
  const finish = (l: StationLab): void => {
    S.done = true;
    l.say('ok', E.ok);
  };
  const place = (l: StationLab, i: number): void => {
    if (S.n >= 6) return;
    if (i !== S.n) return l.fail(E.bad, E.hint[S.n]!);
    S.n++;
    if (S.n < 6) l.say('ok', fill(E.right, { 이름: E.items[i]!, 뜻: E.tell[i]! }));
    else if (l.easy || l.demoing) {
      S.evals = E.evals.slice();
      finish(l);
    } else l.info(E.evalNow);
  };
  const judge = (l: StationLab, q: string): void => {
    if (S.done || S.evals.includes(q)) return;
    if (!E.evals.includes(q)) return l.fail(fill(E.evalBad, { 이름: q }), E.evalHint);
    S.evals.push(q);
    if (S.evals.length === 5) finish(l);
    else l.wipe();
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(3.0, 1.65, 0.45),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(l, host) {
      ask = el('div', 'bn-goal');
      cards = el('div', 'bn-cards');
      const list = l.easy ? MIX : [...MIX].reverse();
      for (const i of list) cards.appendChild(l.btn(E.items[i]!, `s${i}`, () => place(l, i), ''));
      host.append(ask, cards);
      evs = null;
      if (l.easy) return;
      evs = el('div');
      evs.appendChild(el('div', 'bn-sec', E.evalAsk));
      const box = el('div', 'bn-cards');
      E.evalMix.forEach((q, i) => box.appendChild(l.btn(q, `e${i}`, () => judge(l, q), '')));
      evs.appendChild(box);
      host.appendChild(evs);
    },
    paint() {
      if (ask) {
        ask.style.display = S.n < 6 ? '' : 'none';
        if (S.n < 6) ask.textContent = fill(E.next, { 수: E.nth[S.n]! });
      }
      cards?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = Number(b.dataset.k!.slice(1)) < S.n));
      if (evs) {
        evs.style.display = S.n < 6 ? 'none' : '';
        evs.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = S.done || S.evals.includes(b.textContent!)));
      }
    },
    reset() {
      Object.assign(S, { n: 0, evals: [], done: false });
    },
    demo(l) {
      for (let i = 0; i < 6; i++) l.after(1 + i * 1.7, () => place(l, i));
      l.after(15, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { n: 6, evals: E.evals.slice(), done: true });
    },
    closed() {
      ask = cards = evs = null;
    },
    state: () => ({ n: S.n, evals: S.evals.length, moving: S.done })
  });
  lab.s.idle();
  register(c, f, lab, 1.5);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      S.v = ease(S.v, S.done ? 1.5 : 0, dt, 3);
      S.ph += S.v * dt;
      shaft.rotation.x = S.ph;
      // x 축으로 θ 돌리면 y = e·sin(p)·cosθ − e·cos(p)·sinθ = e·sin(p − θ)
      birds.forEach((b, i) => (b.position.y = CAM_Y + CAM_E * Math.sin(CAMS[i]![1] - S.ph) + CAM_R));
      lit.forEach((m, i) => (m.visible = i < S.n));
      board.sync([S.n, S.evals].join());
    }
  };
}
