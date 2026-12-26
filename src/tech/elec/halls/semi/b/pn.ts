// semi-pn 반도체 — 실리콘 조각 둘에 불순물을 넣어 피형·엔형을 만들고 붙여 다이오드로(값 표 E2-016~018).
// 조각 속: 회색 알 = 실리콘 원자(움직이지 않음), 파란 점 = 자유 전자, 흰 고리 = 정공(천천히 돌아다님). 개수는 뜻이 없는 단순한 그림.
// 실패: 순수한 조각을 붙임 · 두 조각이 같은 종류. 왼쪽 엔형 · 오른쪽 피형으로 붙여도 다이오드이므로 성공으로 본다.

import * as THREE from 'three';
import { type Ctx, type Part, Board, Dots, StationLab, boxG, ease, el, frameOf, gridPaper, light, mergeGeos, plinth, register, rigid, standBoard, B_COLOR, N_TYPE, P_TYPE } from '../common';
import { E_PN as E, STATIONS } from '../data';
import { SLOTS } from '../zone';
import { INK, drawSym, text } from '../sym';
import { css } from '../../../../../musk/kit/text';

type Kind = 0 | 1 | 2;
/** 0 순수, 1 엔형, 2 피형 */
const TINT = [0x6f8296, N_TYPE, P_TYPE];
const W = 0.8;
const HH = 0.34;
const DD = 0.44;
const NC = 11;

export function buildPn(c: Ctx): Part {
  const t = STATIONS['semi-pn'];
  const s = SLOTS['semi-pn'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const S = { kind: [0, 0] as [Kind, Kind], sel: 0, joined: false, k: 0, judged: false };
  f.S(boxG(2.4, 0.04, 0.72, 0, 0.02, 0.2), M.pcb);
  f.S(mergeGeos([boxG(2.3, 0.02, 0.03, 0, 0.05, 0.02), boxG(2.3, 0.02, 0.03, 0, 0.05, 0.38)]), M.steel);
  const y0 = 0.065 + HH / 2;
  const Z = 0.2;
  const atoms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) atoms.push(new THREE.SphereGeometry(0.022, 10, 7).translate(-0.3 + i * 0.15, -0.08 + j * 0.16, -0.14 + k * 0.14));
  const atomG = mergeGeos(atoms);
  const slabs = [0, 1].map(() => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: TINT[0], roughness: 0.25, transparent: true, opacity: 0.56, depthWrite: false });
    const box = new THREE.Mesh(boxG(W, HH, DD), mat);
    box.renderOrder = 2;
    g.add(new THREE.Mesh(atomG, M.silicon), box);
    g.position.set(0, y0, Z);
    f.g.add(g);
    return { g, mat };
  });
  const mark = rigid([[mergeGeos([boxG(W + 0.06, 0.018, 0.018, 0, 0, DD / 2 + 0.03), boxG(W + 0.06, 0.018, 0.018, 0, 0, -DD / 2 - 0.03), boxG(0.018, 0.018, DD + 0.06, -W / 2 - 0.03, 0, 0), boxG(0.018, 0.018, DD + 0.06, W / 2 + 0.03, 0, 0)]), M.glowB]]);
  f.g.add(mark);
  const elec = new Dots(f.g, NC * 2, c.bright ? 0x0f5fd0 : 0x5fb0ff, 0.02);
  const hole = new Dots(f.g, NC * 2, 0xffffff, 0.024, new THREE.TorusGeometry(1, 0.3, 8, 18));
  f.label(t.labels.left!, -0.72, 0.05, 0.64);
  f.label(t.labels.right!, 0.72, 0.05, 0.64);

  const board = new Board(1024, 440, 1.7, 0.73, (g, BW, BH) => {
    gridPaper(g, BW, BH, c.bright, B_COLOR);
    const pw = S.joined ? 400 : 430;
    [0, 1].forEach((i) => {
      const k = S.kind[i]!;
      const x = S.joined ? BW / 2 + (i - 1) * pw : i ? BW - 40 - pw : 40;
      const y = 84;
      const h = 210;
      g.globalAlpha = 0.45;
      g.fillStyle = css(TINT[k]!);
      g.fillRect(x, y, pw, h);
      g.globalAlpha = 1;
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.strokeRect(x, y, pw, h);
      text(g, E.kinds[k]!, x + pw / 2, y - 34, 40, INK, 'center', pw);
      for (let q = 0; q < 6; q++)
        for (let r = 0; r < 3; r++) {
          g.fillStyle = '#66788a';
          g.beginPath();
          g.arc(x + (q + 0.5) * (pw / 6), y + (r + 0.5) * (h / 3), 12, 0, 7);
          g.fill();
        }
      if (k)
        for (let q = 0; q < 7; q++) {
          const px = x + 40 + ((q * 0.618) % 1) * (pw - 80);
          const py = y + 35 + (((q * 3) % 5) / 5) * (h - 40);
          g.beginPath();
          g.arc(px, py, 11, 0, 7);
          if (k === 1) {
            g.fillStyle = '#0f5fd0';
            g.fill();
          } else {
            g.lineWidth = 9;
            g.strokeStyle = '#7a3c08';
            g.stroke();
            g.lineWidth = 4;
            g.strokeStyle = '#ffffff';
            g.stroke();
          }
        }
      if (!S.joined) text(g, E.has[k]!, x + pw / 2, y + h + 36, 32, INK, 'center', pw);
    });
    if (S.joined) {
      const ok = S.kind[0] + S.kind[1] === 3;
      if (ok) {
        g.save();
        g.translate(150, 362);
        g.strokeStyle = g.fillStyle = INK;
        g.lineWidth = 7;
        drawSym(g, { k: 'diode', rev: S.kind[0] === 1 }, 80);
        g.restore();
        text(g, E.joined, 620, 336, 40, INK, 'center', 720);
      }
      text(g, E.legend, ok ? 620 : BW / 2, 392, 27, '#3d5a66', 'center', 720);
    } else text(g, E.legend, BW / 2, BH - 38, 29, '#3d5a66');
  });
  standBoard(c, f, board, 0, 1.7, 0.73, { lz: -0.62, y: 0.78 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.38 });

  const show = (): void => {
    slabs.forEach((q, i) => q.mat.color.set(TINT[S.kind[i]!]!));
    board.sync([...S.kind, S.joined].join());
  };
  let goal: HTMLElement | null = null;
  let slabPick: ReturnType<StationLab['pick']> | null = null;
  let dopePick: ReturnType<StationLab['pick']> | null = null;
  let bJoin: HTMLButtonElement | null = null;
  const pull = (): void => {
    S.joined = false;
    S.judged = false;
  };
  const choose = (l: StationLab, i: number): void => {
    S.sel = i;
    if (l.kind() === 'bad') l.wipe();
  };
  const dope = (l: StationLab, i: number): void => {
    pull();
    l.wipe();
    const k = ([1, 2, 0] as const)[i]!;
    S.kind[S.sel] = k;
    show();
    const want = S.sel ? 1 : 2;
    if (k === 0) l.info(E.pure);
    else if (k === want) l.info(k === 2 ? E.gotP : E.gotN);
    else l.fail(k === 1 ? E.wrongN : E.wrongP, E.hint);
  };
  const join = (l: StationLab): void => {
    l.wipe();
    S.joined = true;
    S.judged = false;
    show();
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.55, 1.45, 0.4),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(l, host) {
      goal = el('div', 'se-goal');
      host.appendChild(goal);
      slabPick = l.pick(host, E.which, E.slabs, 'slab', (i) => choose(l, i));
      dopePick = l.pick(host, E.put, l.easy ? E.dopes : E.blind, 'dope', (i) => dope(l, i), '100%');
      bJoin = l.btn(E.join, 'join', () => join(l));
      l.row(host, bJoin);
      host.appendChild(el('p', 'mk-exp-note', E.legend));
    },
    paint() {
      const [a, b] = S.kind;
      const pn = a + b === 3 && a !== 0 && b !== 0;
      if (goal) goal.textContent = E.goals[S.joined && pn ? 3 : pn ? 2 : a === 2 ? 1 : 0]!;
      slabPick?.set(S.sel);
      dopePick?.set([2, 0, 1][S.kind[S.sel]!]!);
      if (bJoin) bJoin.disabled = S.joined;
    },
    reset() {
      Object.assign(S, { kind: [0, 0], sel: 0, joined: false, judged: false, k: 0 });
      show();
    },
    demo(l) {
      l.after(1, () => dope(l, 1));
      l.after(4, () => choose(l, 1));
      l.after(5, () => dope(l, 0));
      l.after(8, () => join(l));
      l.after(12.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { kind: [2, 1], sel: 0, joined: false, judged: true, k: 0 });
      show();
    },
    closed() {
      goal = null;
      slabPick = dopePick = null;
      bJoin = null;
    },
    state: () => ({ kinds: S.kind.join(''), sel: S.sel, joined: S.joined, k: +S.k.toFixed(2) })
  });
  lab.s.idle();
  register(c, f, lab, 1.3);
  return {
    update(dt0, time) {
      const dt = lab.step(dt0);
      S.k = ease(S.k, S.joined ? 1 : 0, dt, 5);
      if (S.joined && S.k > 0.995) S.k = 1;
      const x = 0.72 + (W / 2 - 0.72) * S.k;
      mark.visible = lab.isOpen() && !S.joined;
      mark.position.set(S.sel ? x : -x, 0.065, Z);
      [0, 1].forEach((i) => {
        const cx = i ? x : -x;
        slabs[i]!.g.position.x = cx;
        const kind = S.kind[i]!;
        for (let q = 0; q < NC; q++) {
          const a = q * 2.4 + i;
          const px = cx + Math.sin(time * (0.23 + q * 0.017) + a * 3.1) * (W / 2 - 0.05);
          const py = y0 + Math.sin(time * (0.31 + q * 0.013) + a * 1.7) * (HH / 2 - 0.05);
          const pz = Z + Math.cos(time * (0.27 + q * 0.019) + a) * (DD / 2 - 0.05);
          elec.at(i * NC + q, px, py, pz, kind === 1);
          hole.at(i * NC + q, px, py, pz, kind === 2);
        }
      });
      if (!lab.isOpen() || !S.joined || S.judged || S.k < 1) return;
      S.judged = true;
      const [a, b] = S.kind;
      if (!a || !b) lab.fail(E.badPure, E.hint);
      else if (a === b) lab.fail(E.badSame, E.hint);
      else lab.win(E.ok, E.why, E.whyBad);
    }
  };
}
