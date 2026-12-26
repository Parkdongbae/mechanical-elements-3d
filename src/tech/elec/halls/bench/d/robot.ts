// bench-robot 로봇으로 이어져요 — 센서 → 제어 장치 → 전동기 카드를 차례대로 이으면 센서의 세 가닥과 전동기의 두 가닥이 이어지고(전원은 뒤의 건전지 홀더), 손이 다가올 때마다 전동기가 톱니를 돌려 로봇 팔을 움직인다. 끝나면 로봇 박물관 단추가 나온다.
// 톱니: 작은 톱니(12개)와 큰 톱니(36개)가 맞물려 반대로 돈다. 큰 톱니 각 = −작은 톱니 각 / 3, 이 하나의 엇갈림은 처음 각으로 맞춘다.

import * as THREE from 'three';
import { type Ctx, type Part, Dots, StationLab, boxG, cylG, ease, el, frameOf, light, linkBox, mergeGeos, plinth, register, rigid, schemBoard, tagsIn, wireG, D_COLOR } from '../common';
import { E_ROBOT as E, STATIONS, fill } from '../data';
import { SLOTS } from '../zone';
import { CELL_L, fixedCells, hostOf } from '../gear';
import { INK, arrowHead, line, text } from '../sym';
import { css, roundRect } from '../../../../../musk/kit/text';

const MIX = [2, 0, 1];
const Z1 = 12;
const Z2 = 36;
const MOD = 0.01;
const R1 = (MOD * Z1) / 2;
const R2 = (MOD * Z2) / 2;

/** 톱니바퀴(축 = z, 두께 d). 이끝 = 반지름 + 1 모듈, 이뿌리 = 반지름 − 1.25 모듈. 각 0 에 이의 가운데 */
function gearG(n: number, d: number, hole: number): THREE.BufferGeometry {
  const r = (MOD * n) / 2;
  const p = (Math.PI * 2) / n;
  const sh = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = i * p;
    const pts: [number, number][] = [[r - 1.25 * MOD, -0.3], [r, -0.235], [r + MOD, -0.115], [r + MOD, 0.115], [r, 0.235], [r - 1.25 * MOD, 0.3]];
    for (const [q, k] of pts) {
      const x = Math.cos(a + k * p) * q;
      const y = Math.sin(a + k * p) * q;
      if (i === 0 && k === -0.3) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
  }
  sh.closePath();
  const ho = new THREE.Path();
  ho.absarc(0, 0, hole, 0, Math.PI * 2, true);
  sh.holes.push(ho);
  return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -d / 2);
}

export function buildRobot(c: Ctx): Part {
  const t = STATIONS['bench-robot'];
  const s = SLOTS['bench-robot'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  f.S(boxG(2.7, 0.02, 0.8, 0, 0.01, 0.24), M.pcb);
  // 센서 모듈
  const SX = -1.05;
  f.S(boxG(0.3, 0.05, 0.2, SX, 0.045, 0.2), M.pcbDark);
  f.S(boxG(0.28, 0.2, 0.02, SX, 0.17, 0.2), M.green);
  f.S(mergeGeos([-0.06, 0.06].map((x) => new THREE.CylinderGeometry(0.034, 0.034, 0.06, 18).rotateX(Math.PI / 2).translate(SX + x, 0.19, 0.24))), M.black);
  // 손(센서 앞에서 다가왔다 멀어진다)
  const hand = rigid([[mergeGeos([boxG(0.15, 0.17, 0.04, 0, 0, 0), ...[-0.056, -0.019, 0.019, 0.056].map((x, i) => boxG(0.03, [0.11, 0.13, 0.13, 0.1][i]!, 0.034, x, 0.085 + [0.055, 0.065, 0.065, 0.05][i]!, 0)), boxG(0.03, 0.1, 0.034, 0.1, 0.02, 0).rotateZ(-0.35)]), M.skin]]);
  f.g.add(hand);
  // 제어 장치
  const CX = -0.3;
  f.S(boxG(0.4, 0.05, 0.3, CX, 0.045, 0.2), M.pcbDark);
  f.S(boxG(0.36, 0.02, 0.26, CX, 0.08, 0.2), M.blue);
  f.S(boxG(0.13, 0.05, 0.13, CX, 0.115, 0.2), M.black);
  f.S(mergeGeos([-1, 1].flatMap((d) => [-0.12, -0.04, 0.04, 0.12].map((z) => cylG(0.013, 0.013, 0.035, CX + d * 0.15, 0.09, 0.2 + z, 10)))), M.brass);
  // 전동기와 톱니, 로봇 팔(톱니 축 = z)
  const GX = 0.42;
  const GY = 0.26;
  const BX = GX + R1 + R2;
  const GZ = 0.32;
  f.S(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 26).rotateX(Math.PI / 2).translate(GX, GY, 0.12), M.steel);
  f.S(boxG(0.13, GY - 0.05, 0.16, GX, (GY - 0.05) / 2 + 0.01, 0.12), M.dark);
  f.S(mergeGeos([boxG(0.1, GY + 0.05, 0.05, BX, (GY + 0.05) / 2 + 0.01, 0.16), boxG(0.26, 0.03, 0.2, BX, 0.03, 0.16)]), M.steel);
  const g1 = rigid([[gearG(Z1, 0.05, 0.01), M.brass], [new THREE.CylinderGeometry(0.011, 0.011, 0.16, 12).rotateX(Math.PI / 2).translate(0, 0, -0.04), M.lead]]);
  g1.position.set(GX, GY, GZ);
  const AL = 0.34;
  const g2 = rigid([
    [gearG(Z2, 0.045, 0.02), M.gold],
    [new THREE.CylinderGeometry(0.021, 0.021, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0, -0.03), M.lead],
    [mergeGeos([boxG(0.07, AL, 0.035, 0, AL / 2, 0.045), new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20).rotateX(Math.PI / 2).translate(0, 0, 0.045), new THREE.CylinderGeometry(0.045, 0.045, 0.045, 20).rotateX(Math.PI / 2).translate(0, AL, 0.045)]), M.white],
    [mergeGeos([boxG(0.13, 0.026, 0.035, 0, AL + 0.05, 0.045), boxG(0.026, 0.09, 0.03, -0.05, AL + 0.1, 0.045), boxG(0.026, 0.09, 0.03, 0.05, AL + 0.1, 0.045)]), M.dark]
  ]);
  g2.position.set(BX, GY, GZ);
  f.g.add(g1, g2);
  // 건전지 홀더와 제어 장치로 가는 두 선(늘 이어져 있다). + 가 오른쪽
  const BZ = -0.08;
  const BL = CELL_L * 1.5;
  fixedCells(c, hostOf(f).put, 3, CX, BZ, 0.11);
  f.S(wireG([[CX + BL, 0.11, BZ], [CX + BL + 0.07, 0.06, BZ], [CX + BL + 0.07, 0.06, 0.04], [CX + 0.15, 0.06, 0.04], [CX + 0.15, 0.1, 0.08]], 0.01), M.red);
  f.S(wireG([[CX - BL, 0.11, BZ], [CX - BL - 0.07, 0.06, BZ], [CX - BL - 0.07, 0.06, 0.04], [CX - 0.15, 0.06, 0.04], [CX - 0.15, 0.1, 0.08]], 0.01), M.black);
  // 카드의 차례를 맞출 때마다 이어지는 선: 센서의 전원·신호·접지 세 가닥, 전동기의 두 가닥
  const OX = GX - 0.18;
  const wires = [
    rigid([
      [wireG([[SX + 0.15, 0.06, 0.14], [CX - 0.2, 0.06, 0.14]], 0.01), M.red],
      [wireG([[SX + 0.15, 0.06, 0.2], [CX - 0.2, 0.06, 0.2]], 0.01), M.yellow],
      [wireG([[SX + 0.15, 0.06, 0.26], [CX - 0.2, 0.06, 0.26]], 0.01), M.black]
    ]),
    rigid([
      [wireG([[CX + 0.2, 0.06, 0.2], [OX, 0.06, 0.2], [OX, GY - 0.04, 0.09], [GX - 0.06, GY - 0.04, 0.09]], 0.01), M.red],
      [wireG([[CX + 0.2, 0.06, 0.28], [OX + 0.02, 0.06, 0.28], [OX + 0.02, GY - 0.04, 0.17], [GX - 0.06, GY - 0.04, 0.17]], 0.01), M.black]
    ])
  ];
  f.g.add(...wires);
  // 신호 하나, 전동기로 갔다가 돌아오는 전류 둘
  const pulse = new Dots(f.g, 3, c.bright ? 0xff8a14 : 0xffc04a, 0.022);
  // 로봇 박물관 문(끝나면 열린다)
  const DX = 1.2;
  f.S(mergeGeos([boxG(0.03, 0.4, 0.05, DX - 0.14, 0.22, -0.12), boxG(0.03, 0.4, 0.05, DX + 0.14, 0.22, -0.12), boxG(0.31, 0.03, 0.05, DX, 0.43, -0.12)]), M.wood);
  f.S(boxG(0.25, 0.38, 0.01, DX, 0.21, -0.15), c.P.get('bench:doorGlow', () => new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false })));
  const leaf = new THREE.Mesh(boxG(0.25, 0.38, 0.02, 0.125, 0, 0), M.blue);
  leaf.position.set(DX - 0.125, 0.21, -0.12);
  f.g.add(leaf);
  tagsIn(f.g, [{ text: E.door, pos: [DX - 0.02, 0.5, -0.09], color: D_COLOR }], 0.034);
  // 손이 오가는 자리를 비켜 오른쪽에
  f.label(t.labels.sensor!, SX + 0.24, 0.05, 0.5);
  f.label(t.labels.ctrl!, CX, 0.05, 0.56);
  f.label(t.labels.motor!, GX - 0.02, 0.05, 0.56);
  f.label(t.labels.gear!, BX + 0.04, 0.05, 0.56);
  f.label(t.labels.arm!, BX + 0.42, 0.05, 0.4);

  const S = { n: 0, done: false, ph: 0, a: 0, door: 0, near: false };
  const board = schemBoard(c, f, 0, 2.3, 0.4, (g, W, H) => {
    const cw = W / 3;
    E.cards.forEach((q, i) => {
      const x = (i + 0.5) * cw;
      const on = i < S.n;
      g.fillStyle = on ? css(D_COLOR) : 'rgba(90,60,130,.1)';
      roundRect(g, x - 118, H / 2 - 46, 236, 92, 16);
      g.fill();
      text(g, on ? q : '?', x, H / 2 + 2, 38, on ? '#ffffff' : '#8d80a0', 'center', 210, 900);
      if (!i) return;
      g.strokeStyle = g.fillStyle = i < S.n ? '#e0861a' : 'rgba(90,60,130,.35)';
      g.lineWidth = 8;
      line(g, x - cw + 128, H / 2, x - 146, H / 2);
      arrowHead(g, x - 138, H / 2, 0, 16);
    });
    g.strokeStyle = INK;
  }, { y: 0.98, lz: -0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  let ask: HTMLElement | null = null;
  let cards: HTMLElement | null = null;
  let go: HTMLElement | null = null;
  const put = (l: StationLab, i: number): void => {
    if (S.n >= 3) return;
    if (i !== S.n) return l.fail(E.bad[S.n]!);
    S.n++;
    if (S.n < 3) l.say('ok', E.tell[i]!);
    else
      l.win(E.ok, E.why, E.whyBad, () => {
        S.done = true;
      });
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(2.9, 1.5, 0.42),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(l, host) {
      ask = el('div', 'bn-goal');
      cards = el('div', 'bn-cards');
      for (const i of l.easy ? MIX : [1, 2, 0]) cards.appendChild(l.btn(E.cards[i]!, `c${i}`, () => put(l, i), ''));
      go = linkBox(E.go, 'go');
      host.append(ask, cards, go);
    },
    paint() {
      if (ask) {
        ask.style.display = S.n < 3 ? '' : 'none';
        if (S.n < 3) ask.textContent = fill(E.next, { 수: E.nth[S.n]! });
      }
      cards?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = Number(b.dataset.k!.slice(1)) < S.n));
      if (go) go.style.display = S.done ? '' : 'none';
    },
    reset() {
      Object.assign(S, { n: 0, done: false });
    },
    demo(l) {
      for (let i = 0; i < 3; i++) l.after(1 + i * 2, () => put(l, i));
      l.after(12, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { n: 3, done: true });
    },
    closed() {
      ask = cards = go = null;
    },
    state: () => ({ n: S.n, moving: S.done })
  });
  lab.s.idle();
  register(c, f, lab, 1.4);
  let hz = 0.62;
  let p = 0;
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      S.ph = S.done ? S.ph + dt * 0.9 : 0;
      // 손: 다가왔다(신호 있음) 멀어진다
      S.near = S.done && Math.sin(S.ph) > 0;
      hz = ease(hz, S.near ? 0.42 : 0.68, dt, 5);
      hand.position.set(SX, 0.2, hz);
      const see = hz < 0.52;
      S.a = ease(S.a, S.done && see ? 1 : 0, dt, 2.2);
      const a2 = -0.95 * S.a + 0.35;
      g2.rotation.z = a2;
      // 맞물림: 작은 톱니의 오른쪽(각 0)과 큰 톱니의 왼쪽(각 π)에서 이와 골이 만난다. 큰 톱니는 이가 짝수라 각 π 에도 이가 있으므로 작은 톱니를 반 칸 돌려 골을 맞춘다
      g1.rotation.z = -a2 * (Z2 / Z1) + Math.PI / Z1;
      wires[0]!.visible = S.n > 1;
      wires[1]!.visible = S.n > 2;
      p = (p + dt * 0.8) % 1;
      const on = S.done && see;
      pulse.at(0, SX + 0.16 + p * (CX - 0.2 - SX - 0.16), 0.075, 0.2, on);
      pulse.at(1, CX + 0.2 + p * (OX - CX - 0.2), 0.075, 0.2, on);
      pulse.at(2, OX + 0.02 - p * (OX - CX - 0.18), 0.075, 0.28, on);
      S.door = ease(S.door, S.done ? 1 : 0, dt, 2.5);
      leaf.rotation.y = -S.door * 1.9;
      board.sync(`${S.n}`);
    }
  };
}
