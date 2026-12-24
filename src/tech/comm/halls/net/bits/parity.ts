// net-parity 짝수 맞춤 비트로 틀린 곳 찾기.
// 쉬움: 글자 하나(데이터 7칸 + 맞춤 1칸)를 보내고, 잡음이 한 칸을 뒤집으면 받는 쪽이 1의 개수가 홀수인 것을 보고 「틀렸다」를 알아채요.
//       두 칸이 뒤집히면 1의 개수가 다시 짝수라서 못 알아채는 한계도 보여요. 틀린 칸을 눌러 고치려 하면 「어느 칸인지는 몰라요」.
// 보통: 줄 4개 × 8칸 + 칸 맞춤 줄. 맞춤 칸을 직접 맞추고, 잡음이 한 칸을 뒤집으면 켜진 줄과 칸이 만나는 곳이 틀린 칸이에요(체험용 단계).
// 글자는 한글 글 안에 섞지 않고 따로 그린다. 모형은 원리 그림.

import * as THREE from 'three';
import { type Ctx, TagBag, Board, BITS_COLOR, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth, rng } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, clearBoard, el, loc, mesh, panelView, stand, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { bitsOf, codeOf, fillGrid, gridAlarms, ones, parityOf } from './logic';

const S = TEXT.bits.parity;
const SLOT = SLOTS['net-parity']!;
const SCREEN = '#07140c';
const LETTERS = ['A', 'H', 'I', 'l', 'o'];
const GRID_LETTERS = ['A', 'H', 'I', 'o'];

export function buildParity(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  box(3.4, 1.9, 0.06, M.cabinet, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);

  // ── 상태 ──
  const rand = rng(20261224);
  const state = {
    level: 0 as 0 | 1,
    letter: 0,
    flips: [] as number[], // 쉬움: 뒤집힌 칸(0~7)
    counted: false,
    grid: [] as boolean[][], // 보통: 받는 쪽 판(4줄 + 칸 맞춤 줄) — 보내는 쪽에서 정한 값
    sentGrid: [] as boolean[][],
    gridFlips: [] as [number, number][],
    gridReady: false,
    gridDone: false
  };
  const dataBits = (): boolean[] => bitsOf(codeOf(LETTERS[state.letter]!)!);
  const sentRow = (): boolean[] => {
    const d = dataBits();
    return [...d, parityOf(d)];
  };
  const recvRow = (): boolean[] => sentRow().map((b, i) => (state.flips.includes(i) ? !b : b));
  const resetGrid = (): void => {
    const d = GRID_LETTERS.map((ch) => bitsOf(codeOf(ch)!));
    const right = fillGrid(d);
    state.sentGrid = right;
    // 학생이 맞춰야 하는 맞춤 칸(마지막 칸·마지막 줄)은 모두 0 으로 비워 둔다
    state.grid = right.map((r, ri) => r.map((b, ci) => (ri === 4 || ci === 7 ? false : b)));
    state.gridFlips = [];
    state.gridReady = false;
    state.gridDone = false;
  };
  resetGrid();

  // ── 보드 ──
  const sendB = new Board(900, 170, 1.75, 0.33, () => {}, 0.8);
  sendB.mesh.position.set(-0.78, 1.55, -0.385);
  const sendP = new Board(130, 170, 0.25, 0.33, () => {}, 0.8);
  sendP.mesh.position.set(0.31, 1.55, -0.385);
  const recvB = new Board(900, 170, 1.75, 0.33, () => {}, 0.8);
  recvB.mesh.position.set(-0.78, 0.7, -0.385);
  const recvP = new Board(130, 170, 0.25, 0.33, () => {}, 0.8);
  recvP.mesh.position.set(0.31, 0.7, -0.385);
  const wire = new Board(900, 220, 2.05, 0.5, () => {}, 0.8);
  wire.mesh.position.set(-0.6, 1.12, -0.385);
  const counter = new Board(440, 330, 0.9, 0.66, () => {}, 0.8);
  counter.mesh.position.set(1.2, 1.45, -0.385);
  const gridB = new Board(1150, 760, 2.4, 1.58, () => {}, 0.8);
  gridB.mesh.position.set(-0.4, 1.0, -0.385);
  dyn.add(sendB.mesh, sendP.mesh, recvB.mesh, recvP.mesh, wire.mesh, counter.mesh, gridB.mesh);
  // 경고등(켜지면 빨강, 안 켜지면 어두운 회색, 켜 보기 전에는 회색)
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x2c332e });
  const lamp = mesh(new THREE.SphereGeometry(0.15, 18, 12), lampMat, 1.2, 0.75, -0.3, dyn);
  box(0.4, 0.06, 0.12, M.steel, 1.2, 0.58, -0.35, st);

  const cell = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, on: boolean, o: { check?: boolean; bad?: boolean; mark?: boolean; text?: string } = {}): void => {
    g.fillStyle = on ? '#ffd36a' : '#1d2a22';
    g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.lineWidth = 5;
    g.strokeStyle = o.bad ? '#ff5a4a' : o.check ? '#4cc47a' : '#33423a';
    g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    if (o.mark) {
      g.strokeStyle = '#ff5a4a';
      g.lineWidth = 7;
      g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
    g.fillStyle = on ? '#2a1d00' : '#5dff9a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${Math.round(h * 0.52)}px ${FONT}`;
    g.fillText(o.text ?? (on ? '1' : '0'), x + w / 2, y + h / 2 + 2);
  };
  const scr = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = SCREEN;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 5;
    g.strokeRect(2.5, 2.5, w - 5, h - 5);
  };
  const lampLit = (): boolean => state.counted && ones(recvRow()) % 2 === 1;

  const drawEasy = (): void => {
    const sent = sentRow();
    const recv = recvRow();
    sendB.setDraw((g, w, h) => {
      scr(g, w, h);
      const cw = (w - 8) / 7;
      for (let i = 0; i < 7; i++) cell(g, 4 + i * cw, 0, cw, h, sent[i]!);
    });
    sendP.setDraw((g, w, h) => {
      scr(g, w, h);
      cell(g, 0, 0, w, h, sent[7]!, { check: true });
    });
    recvB.setDraw((g, w, h) => {
      scr(g, w, h);
      const cw = (w - 8) / 7;
      for (let i = 0; i < 7; i++) cell(g, 4 + i * cw, 0, cw, h, recv[i]!); // 받는 쪽은 바뀐 칸을 모른다 — 표시하지 않는다(번개만)
    });
    recvP.setDraw((g, w, h) => {
      scr(g, w, h);
      cell(g, 0, 0, w, h, recv[7]!, { check: true });
    });
    wire.setDraw((g, w, h) => {
      scr(g, w, h);
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = '#5dff9a';
      g.fillText(T.parity.sendWord, 18, 32);
      g.fillText(T.parity.recvWord, 18, h - 22);
      // 가는 길: 칸마다 아래 화살표, 잡음이 닿은 칸에는 번개(칸 가운데 x 는 위아래 줄 그림판과 같은 자리)
      for (let i = 0; i < 8; i++) {
        const wx = i < 7 ? -1.655 + (i + 0.5) * 0.25 : 0.31;
        const cx = ((wx + 1.625) / 2.05) * w;
        g.strokeStyle = 'rgba(93,255,154,0.55)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(cx, 54);
        g.lineTo(cx, h - 54);
        g.stroke();
        g.fillStyle = 'rgba(93,255,154,0.55)';
        g.beginPath();
        g.moveTo(cx - 9, h - 62);
        g.lineTo(cx + 9, h - 62);
        g.lineTo(cx, h - 46);
        g.fill();
        if (state.flips.includes(i)) {
          g.strokeStyle = '#ffe14a';
          g.lineWidth = 9;
          g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(cx + 14, 48);
          g.lineTo(cx - 8, 98);
          g.lineTo(cx + 10, 108);
          g.lineTo(cx - 14, h - 52);
          g.stroke();
        }
      }
    });
    counter.setDraw((g, w, h) => {
      scr(g, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#5dff9a';
      g.font = `800 40px ${FONT}`;
      g.fillText(T.parity.count, w / 2, 56);
      const n = ones(recv);
      g.font = `800 130px ${FONT}`;
      g.fillStyle = !state.counted ? '#5f7a68' : n % 2 === 0 ? '#4cc47a' : '#ff6a5a';
      g.fillText(state.counted ? `${n}` : '?', w / 2, h / 2 + 24);
      g.font = `700 34px ${FONT}`;
      g.fillStyle = '#5dff9a';
      g.fillText(state.counted ? (n % 2 === 0 ? T.parity.lampOk : T.parity.lampBad) : T.parity.lampSilent, w / 2, h - 36, w - 20);
    });
  };

  const gridCell = (ri: number, ci: number): { x: number; y: number; w: number; h: number } => {
    const left = 150;
    const top = 90;
    const cw = (1150 - left - 40) / 8;
    const ch = (760 - top - 20) / 5;
    return { x: left + ci * cw, y: top + ri * ch, w: cw, h: ch };
  };
  const drawGrid = (): void => {
    const al = gridAlarms(state.grid);
    gridB.setDraw((g, w, h) => {
      scr(g, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#5dff9a';
      g.font = `800 34px ${FONT}`;
      g.fillText(T.parity.dataCol, gridCell(0, 3).x + gridCell(0, 3).w / 2 + gridCell(0, 0).w / 2, 40);
      g.fillText(T.parity.checkCol, gridCell(0, 7).x + gridCell(0, 7).w / 2, 40);
      for (let ri = 0; ri < 5; ri++) {
        const r0 = gridCell(ri, 0);
        g.fillStyle = al.rows.includes(ri) ? '#ff6a5a' : '#5dff9a';
        g.font = `800 56px ${FONT}`;
        if (ri < 4) g.fillText(GRID_LETTERS[ri]!, 74, r0.y + r0.h / 2);
        else {
          g.font = `800 26px ${FONT}`;
          g.fillText(T.parity.checkRow, 74, r0.y + r0.h / 2, 120);
        }
        for (let ci = 0; ci < 8; ci++) {
          const q = gridCell(ri, ci);
          const flipped = state.gridFlips.some(([a, b]) => a === ri && b === ci) && state.gridReady;
          // 하나가 틀렸을 때 만나는 곳은 학생이 찾는다(경고 막대만). 둘이 틀리면 후보 네 곳을 보인다
          const mark = al.rows.length > 1 && al.cols.length > 1 && al.rows.includes(ri) && al.cols.includes(ci) && state.gridReady;
          cell(g, q.x, q.y, q.w, q.h, state.grid[ri]![ci]!, { check: ri === 4 || ci === 7, bad: flipped && state.gridDone, mark });
        }
      }
      // 경고: 켜진 칸·줄 표시
      for (const ci of al.cols) {
        const q = gridCell(4, ci);
        g.fillStyle = '#ff6a5a';
        g.fillRect(q.x + 8, 70, q.w - 16, 10);
      }
      for (const ri of al.rows) {
        const q = gridCell(ri, 7);
        g.fillStyle = '#ff6a5a';
        g.fillRect(q.x + q.w + 4, q.y + 10, 14, q.h - 20);
      }
    });
  };

  const refresh = (): void => {
    sendB.mesh.visible = sendP.mesh.visible = recvB.mesh.visible = recvP.mesh.visible = wire.mesh.visible = counter.mesh.visible = lamp.visible = state.level === 0;
    gridB.mesh.visible = state.level === 1;
    drawEasy();
    drawGrid();
    lampMat.color.set(state.level === 0 ? (lampLit() ? 0xff4a3a : state.counted ? 0x4cc47a : 0x2c332e) : 0x2c332e);
  };

  const ex = new Explode(
    [
      { obj: sendP.mesh, dir: [0.6, 0.3, 1], dist: 0.45, label: S.tags.check, labelOffset: [0, 0.26, 0.05] },
      { obj: recvP.mesh, dir: [0.6, -0.3, 1], dist: 0.45, label: S.tags.check, labelOffset: [0, -0.26, 0.05] },
      { obj: lamp, dir: [0.4, -0.3, 1], dist: 0.4, label: S.tags.lamp, labelOffset: [0, -0.28, 0] },
      { obj: counter.mesh, dir: [0.6, 0.3, 1], dist: 0.45, label: S.tags.counter, labelOffset: [0, 0.45, 0.05] }
    ],
    { bright: c.bright, color: BITS_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  // 쉬움 판(보내는 줄·받는 줄·잡음 길)에만 맞는 이름표는 따로 묶어, 보통(줄·칸 맞춤 판)에서는 감춘다 — 큰 판 위에 겹쳐 보이지 않게
  const easyTags = new TagBag(0.1, 'net:parity-easy');
  easyTags.add(S.tags.data, loc(px, PH, pz, yaw, -0.78, 1.8, -0.3), { yaw, color: BITS_COLOR });
  easyTags.add(S.tags.check, loc(px, PH, pz, yaw, 0.31, 1.8, -0.3), { yaw, color: BITS_COLOR });
  easyTags.add(S.tags.noise, loc(px, PH, pz, yaw, -0.6, 1.0, -0.3), { yaw, color: BITS_COLOR });
  easyTags.add(S.tags.lamp, loc(px, PH, pz, yaw, 1.2, 0.45, -0.3), { yaw, color: BITS_COLOR });
  const easyTagMesh = easyTags.flush(c.kit.root);
  void tags; // 이 전시대의 이름표는 모두 쉬움 판 것이라 easyTags 로 옮김
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 90, angle: 0.55, lens: 'cool', color: 0xf0fff4 });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:btags');
  let status: ReturnType<typeof statusLine> | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let letterSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let easyBox: HTMLElement | null = null;
  let gridBox: HTMLElement | null = null;
  let recvBtns: HTMLButtonElement[] = [];
  let sendCells: HTMLElement[] = [];
  let gridBtns: HTMLButtonElement[][] = [];
  let countEl: HTMLElement | null = null;
  let lampEl: HTMLElement | null = null;
  let noteGrid: HTMLElement | null = null;

  const paintDom = (): void => {
    const sent = sentRow();
    const recv = recvRow();
    sendCells.forEach((e, i) => {
      e.textContent = sent[i] ? '1' : '0';
      e.classList.toggle('is-on', !!sent[i]);
    });
    recvBtns.forEach((b, i) => {
      b.textContent = recv[i] ? '1' : '0';
      b.classList.toggle('is-on', !!recv[i]);
      // 받는 쪽은 어느 칸이 바뀌었는지 알 수 없다 — 바뀐 칸을 표시하지 않는다(맞춤 칸 테두리만)
      b.style.outline = '';
    });
    if (countEl) {
      const n = ones(recv);
      countEl.textContent = state.counted ? `${T.parity.count} ${n}${T.parity.countWord}` : `${T.parity.count} ?`;
    }
    if (lampEl) {
      lampEl.style.background = !state.counted ? '#2c332e' : lampLit() ? '#ff4a3a' : '#4cc47a';
      lampEl.textContent = !state.counted ? T.parity.lampSilent : lampLit() ? T.parity.lampBad : T.parity.lampOk;
    }
    gridBtns.forEach((row, ri) =>
      row.forEach((b, ci) => {
        const on = state.grid[ri]![ci]!;
        b.textContent = on ? '1' : '0';
        b.classList.toggle('is-on', on);
        const al = gridAlarms(state.grid);
        // 경고는 맞춤 칸에만 켠다(홀수가 된 줄의 끝 칸 · 칸의 맨 아래 칸) — 만나는 곳은 학생이 찾는다
        const lamp = state.gridReady && !state.gridDone && ((ci === 7 && al.rows.includes(ri)) || (ri === 4 && al.cols.includes(ci)));
        b.style.outline = lamp ? '3px solid #e0574a' : ri === 4 || ci === 7 ? '2px solid #4cc47a' : '';
      })
    );
    if (easyBox) easyBox.style.display = state.level === 0 ? '' : 'none';
    if (gridBox) gridBox.style.display = state.level === 1 ? '' : 'none';
    if (noteGrid) noteGrid.style.display = state.level === 1 ? '' : 'none';
  };
  const redraw = (): void => {
    refresh();
    paintDom();
  };

  const pickFlips = (n: number): number[] => {
    const set: number[] = [];
    while (set.length < n) {
      const k = Math.floor(rand() * 8);
      if (!set.includes(k)) set.push(k);
    }
    return set;
  };
  const noiseEasy = (n: number): void => {
    state.flips = pickFlips(n);
    state.counted = false;
    redraw();
    status?.set(n === 1 ? T.parity.noised1 : T.parity.noised2, 'info');
  };
  const countEasy = (): void => {
    state.counted = true;
    redraw();
    const m = ones(recvRow());
    if (state.flips.length === 0) status?.set(T.parity.lampSilent, 'info');
    else if (m % 2 === 1) status?.set(`${S.odd(m)} ${T.parity.easyAlarm}`, 'ok');
    else status?.set(`${T.parity.twoQuiet} ${S.twoFlips}`, 'bad');
  };
  const againEasy = (): void => {
    state.flips = [];
    state.counted = false;
    redraw();
    status?.set(T.parity.easyStart, 'info');
  };
  const noiseGrid = (n: number): void => {
    // 맞춤 칸이 모두 맞아야 보낼 수 있다
    const al0 = gridAlarms(state.grid);
    if (!state.gridReady) {
      if (al0.rows.length || al0.cols.length) {
        const ri = al0.rows[0];
        const ci = al0.cols[0];
        const msg =
          ri !== undefined
            ? T.parity.wrongRow(ri + 1, ones(state.grid[ri]!))
            : T.parity.wrongCol(ci! + 1, state.grid.reduce((k, r) => k + (r[ci!] ? 1 : 0), 0));
        status?.set(msg, 'bad');
        return;
      }
      state.gridReady = true;
    }
    // 이미 보낸 뒤 다시 넣으면 처음 판으로
    state.grid = state.sentGrid.map((r) => r.slice());
    const picks: [number, number][] = [];
    while (picks.length < n) {
      const a: [number, number] = [Math.floor(rand() * 5), Math.floor(rand() * 8)];
      if (picks.every((p) => p[0] !== a[0] && p[1] !== a[1])) picks.push(a);
    }
    state.gridFlips = picks;
    for (const [a, b] of picks) state.grid[a]![b] = !state.grid[a]![b];
    state.gridDone = false;
    redraw();
    const al = gridAlarms(state.grid);
    void al;
    if (n === 1) status?.set(T.parity.findHint, 'info');
    else status?.set(T.parity.twoGrid, 'bad');
  };
  const resetGridState = (): void => {
    resetGrid();
    redraw();
    status?.set(T.parity.normalStart, 'info');
  };
  const setLevel = (lv: 0 | 1): void => {
    demo.stop();
    state.level = lv;
    levelSeg?.set(lv);
    state.flips = [];
    state.counted = false;
    resetGrid();
    redraw();
    status?.set(lv === 0 ? T.parity.easyStart : T.parity.normalStart, 'info');
  };
  const setLetter = (i: number): void => {
    state.letter = i;
    letterSeg?.set(i);
    state.flips = [];
    state.counted = false;
    redraw();
  };
  const clickRecv = (i: number): void => {
    demo.stop();
    if (state.flips.length === 0) {
      status?.set(T.parity.easyStart, 'info');
      return;
    }
    // 틀린 칸을 알 수 없다: 고쳐 보려는 시도
    if (!state.counted) countEasy();
    status?.set(`${S.cantFix} ${T.parity.easyHint}`, 'bad');
    void i;
  };
  const clickGrid = (ri: number, ci: number): void => {
    demo.stop();
    if (!state.gridReady || state.gridFlips.length === 0) {
      if (ri === 4 || ci === 7) {
        state.grid[ri]![ci] = !state.grid[ri]![ci];
        state.gridReady = false;
        redraw();
        const al = gridAlarms(state.grid);
        if (!al.rows.length && !al.cols.length) status?.set(T.parity.gridReady, 'ok');
        else status?.set(T.parity.normalStart, 'info');
      } else status?.set(T.parity.normalStart, 'info');
      return;
    }
    if (state.gridDone) return;
    const al = gridAlarms(state.grid);
    if (al.rows.length === 1 && al.cols.length === 1) {
      if (ri === al.rows[0] && ci === al.cols[0]) {
        state.grid[ri]![ci] = !state.grid[ri]![ci];
        state.gridDone = true;
        redraw();
        status?.set(`${S.okFind}. ${T.parity.fixedOk}`, 'ok');
      } else status?.set(T.parity.fixedBad, 'bad');
    } else status?.set(T.parity.twoGrid, 'bad');
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['simple'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      levelSeg = p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => setLevel(i === 0 ? 0 : 1), state.level);
      status = statusLine(p);
      // ── 쉬움 칸 ──
      easyBox = el('div', {});
      easyBox.appendChild(el('div', { fontWeight: '800', margin: '4px 0' }, T.parity.letterPick));
      const lseg = p.choices(LETTERS, (i) => setLetter(i), state.letter);
      letterSeg = lseg;
      easyBox.appendChild(lseg.el);
      easyBox.appendChild(el('div', { fontWeight: '800', margin: '8px 0 4px' }, T.parity.sendWord));
      const sRow = el('div', { display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: '4px' });
      sendCells = [];
      for (let i = 0; i < 8; i++) {
        const d = el('div', { textAlign: 'center', padding: '6px 0', borderRadius: '8px', fontWeight: '800', background: 'rgba(127,211,155,0.16)', border: i === 7 ? '2px solid #4cc47a' : '2px solid transparent' }, '0');
        sRow.appendChild(d);
        sendCells.push(d);
      }
      easyBox.appendChild(sRow);
      easyBox.appendChild(el('div', { fontWeight: '800', margin: '8px 0 4px' }, T.parity.recvWord));
      const rRow = el('div', { display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: '4px' });
      recvBtns = [];
      for (let i = 0; i < 8; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.textContent = '0';
        b.setAttribute('aria-label', `${T.parity.bitCell} ${i + 1}`);
        b.style.padding = '6px 0';
        if (i === 7) b.style.borderColor = '#4cc47a';
        b.addEventListener('click', () => clickRecv(i));
        rRow.appendChild(b);
        recvBtns.push(b);
      }
      easyBox.appendChild(rRow);
      countEl = el('div', { fontWeight: '800', margin: '8px 0 2px' });
      lampEl = el('div', { fontWeight: '800', padding: '6px 10px', borderRadius: '10px', color: '#fff', margin: '4px 0' });
      lampEl.setAttribute('role', 'status');
      easyBox.append(countEl, lampEl);
      const bar = el('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '6px 0' });
      const bNoise = p.button(S.noiseBtn, () => {
        demo.stop();
        noiseEasy(1);
      }, true);
      const bTwo = p.button(T.parity.noiseTwo, () => {
        demo.stop();
        noiseEasy(2);
      });
      const bCount = p.button(S.countBtn, () => {
        demo.stop();
        countEasy();
      });
      const bAgain = p.button(T.parity.again, () => {
        demo.stop();
        againEasy();
      });
      bar.append(bNoise, bTwo, bCount, bAgain);
      easyBox.appendChild(bar);
      easyBox.appendChild(el('p', { margin: '6px 0', lineHeight: '1.5' }, S.example));
      p.body.appendChild(easyBox);
      // ── 보통 칸(줄·칸 맞춤 판) ──
      gridBox = el('div', {});
      gridBox.appendChild(el('div', { fontWeight: '800', margin: '4px 0' }, S.findTitle));
      const gg = el('div', { display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: '4px' });
      gridBtns = [];
      for (let ri = 0; ri < 5; ri++) {
        const row: HTMLButtonElement[] = [];
        for (let ci = 0; ci < 8; ci++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.padding = '6px 0';
          b.textContent = '0';
          b.setAttribute('aria-label', `${T.parity.rowWord(ri + 1)} ${T.parity.colWord(ci + 1)}`);
          b.addEventListener('click', () => clickGrid(ri, ci));
          gg.appendChild(b);
          row.push(b);
        }
        gridBtns.push(row);
      }
      gridBox.appendChild(gg);
      const bar2 = el('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '6px 0' });
      const g1 = p.button(S.noiseBtn, () => {
        demo.stop();
        noiseGrid(1);
      }, true);
      const g2 = p.button(T.parity.noiseTwo, () => {
        demo.stop();
        noiseGrid(2);
      });
      const g3 = p.button(T.parity.again, () => {
        demo.stop();
        resetGridState();
      });
      bar2.append(g1, g2, g3);
      gridBox.appendChild(bar2);
      p.body.appendChild(gridBox);
      noteGrid = el('div', { margin: '4px 0' });
      noteGrid.appendChild(el('span', { opacity: '0.85' }, T.parity.gridNote));
      p.body.appendChild(noteGrid);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        setLevel(0);
        setLetter(0);
        dbtn.textContent = TEXT.ui.demoStop;
        demo.start([
          { at: 0.4, run: () => status?.set(T.parity.easyStart, 'info') },
          { at: 1.6, run: () => {
              state.flips = [2];
              state.counted = false;
              redraw();
            } },
          { at: 3.4, run: () => countEasy() },
          { at: 6.0, run: () => againEasy() },
          { at: 7.0, run: () => {
              state.flips = [1, 5];
              state.counted = false;
              redraw();
            } },
          { at: 8.8, run: () => countEasy() },
          { at: 12.5, run: () => {
              dbtn.textContent = TEXT.ui.demo;
              againEasy();
              status?.set(TEXT.ui.demoEnd, 'ok');
            } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addPhoto(x, S.id);
      redraw();
      status.set(state.level === 0 ? T.parity.easyStart : T.parity.normalStart, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      if (easyTagMesh) easyTagMesh.visible = state.level === 0 && ex.value < 0.12;
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      if (easyTagMesh) easyTagMesh.visible = true;
      state.level = 0;
      state.letter = 0;
      state.flips = [];
      state.counted = false;
      resetGrid();
      status = null;
      levelSeg = null;
      letterSeg = null;
      easyBox = gridBox = countEl = lampEl = noteGrid = null;
      recvBtns = [];
      sendCells = [];
      gridBtns = [];
      refresh();
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  refresh();
  void clearBoard;
  return { stations: 1, update() {} };
}
