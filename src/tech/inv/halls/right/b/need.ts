// right-need 「특허를 받으려면」 — 받침 위 왼쪽에서 오른쪽으로: 문 앞 띠 → 산업상 이용 가능성 문 → 신규성 문 → 진보성 문 → 특허 도장 판.
// 서류 카드(한 메시)가 문을 하나씩 지나가며, 멈춘 문은 붉어져요. 뒤쪽에 출원 날짜 달력 판(Board)과 천장 침대 모형(정적).
// 체험 ㄱ 「세 요건으로 가려내기」: 카드를 고르고 멈출 곳을 고르면 카드가 그곳까지 가요. 맞으면 good, 「세 문을 모두 지나요」를 잘못 고르면 passWrong,
//   다른 문은 stopWrong(바른 곳에 붉은 고리). 넷 다 하면 aOk. 아래에 천장 침대 생각해 보기(정답 없음, N2-112).
// 체험 ㄴ 「누가 먼저 출원했나」: 이야기 넷마다 고르기 → okText / bad. 넷 다 맞히면 bOk. 글은 data.ts 의 NEED(N2-045~056, R-03·R-04).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type TagBag, type Result, Exp, Marker, Timeline, Board, el, resultLine, levelRow, tabs, row, noteRow, tagPill, thoughtBox, focusFit, infoInto, setHook, frame, frontView, frontPos, world, toStatic, box, rigid, fastK, colorMat, wrapLines, addStation, B_COLOR } from '../common';
import { NEED, STATIONS, UI, TAGS, fill } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import type { Slot } from '../zone';

const T = NEED.exp;
const L = NEED.labels;
/** 문 자리(모형 x): front 띠 · ind · new · step · pass(도장) */
const GATE_X: Record<string, number> = { front: -0.68, ind: -0.36, new: -0.02, step: 0.32, pass: 0.7 };
/** 카드가 멈추는 x */
const STOP_X: Record<string, number> = { front: -0.82, ind: -0.46, new: -0.12, step: 0.22, pass: 0.7 };
const START_X = -0.98;
const LINE_Z = 0.12;
const CARD_Y = 0.07;
const GATE_IDS = ['ind', 'new', 'step'];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, NEED.title, 1.3, true);
  const g = f.g;
  const M = c.M;
  const okMat = colorMat(c, B_COLOR, 0.5, 0.15);
  const redMat = colorMat(c, 0xd64a3a, 0.5, 0.1);
  // ── 길 바닥 띠(정적) ──
  toStatic(c, f, box(M.ink, [1.9, 0.006, 0.2], [-0.12, 0.003, LINE_Z]));
  // ── 문 앞 띠(멈추면 붉어짐) ──
  const frontBar = box(okMat, [0.03, 0.03, 0.24], [GATE_X.front!, 0.015, LINE_Z]);
  g.add(frontBar);
  // ── 문 셋: 기둥 둘 + 들보 → 한 메시 ──
  const gates: Record<string, THREE.Mesh> = {};
  for (const id of GATE_IDS) {
    const x = GATE_X[id]!;
    const parts: THREE.BufferGeometry[] = [];
    for (const dz of [-0.12, 0.12]) parts.push(new THREE.BoxGeometry(0.03, 0.3, 0.03).translate(x, 0.15, LINE_Z + dz));
    parts.push(new THREE.BoxGeometry(0.04, 0.035, 0.28).translate(x, 0.31, LINE_Z));
    const m = new THREE.Mesh(mergeGeometries(parts, false)!, okMat);
    g.add(m);
    gates[id] = m;
  }
  // ── 특허 도장 판(정적) + 찍힌 도장(지나면 보임) ──
  toStatic(c, f, box(M.paper, [0.22, 0.008, 0.16], [GATE_X.pass!, 0.004, LINE_Z]), box(M.woodDark, [0.24, 0.004, 0.18], [GATE_X.pass!, 0.001, LINE_Z]));
  const seal = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.05, 24), colorMat(c, 0xd64a3a, 0.6, 0));
  seal.rotation.x = -Math.PI / 2;
  seal.position.set(GATE_X.pass! + 0.05, 0.02, LINE_Z - 0.03);
  seal.visible = false;
  g.add(seal);
  // ── 서류 카드(한 메시: 종이 + 파란 띠) ──
  const card = new THREE.Group();
  card.add(box(M.paper, [0.12, 0.09, 0.008], [0, 0, 0]), box(okMat, [0.12, 0.016, 0.01], [0, 0.033, 0]), box(M.ink, [0.08, 0.006, 0.01], [0, 0.0, 0.001]), box(M.ink, [0.08, 0.006, 0.01], [0, -0.016, 0.001]));
  card.position.set(START_X, CARD_Y, LINE_Z);
  card.rotation.y = 0.5;
  g.add(card);
  rigid([card]);
  // ── 천장 침대 모형(정적): 방 상자 + 천장 판 + 케이블 + 침대 ──
  {
    const bx = 0.72;
    const bz = -0.28;
    toStatic(
      c,
      f,
      box(M.woodLight, [0.36, 0.008, 0.22], [bx, 0.004, bz]),
      box(M.white, [0.36, 0.3, 0.008], [bx, 0.15, bz - 0.11]),
      box(M.white, [0.36, 0.01, 0.22], [bx, 0.3, bz]),
      box(M.wood, [0.26, 0.03, 0.14], [bx, 0.2, bz + 0.01]),
      box(M.paper, [0.24, 0.02, 0.12], [bx, 0.225, bz + 0.01])
    );
    for (const dx of [-0.12, 0.12]) for (const dz of [-0.05, 0.07]) toStatic(c, f, box(M.steel, [0.004, 0.09, 0.004], [bx + dx, 0.25, bz + dz]));
  }
  // ── 출원 날짜 달력 판(체험 ㄴ) ──
  let scene = -1;
  let lit: [boolean, boolean] = [false, false];
  let boardNote = '';
  const board = new Board(1024, 480, 0.9, 0.42, (gg, w, h) => {
    gg.fillStyle = 'rgba(22,24,42,0.94)';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#e8ecff';
    gg.font = `900 46px ${FONT}`;
    gg.textBaseline = 'top';
    gg.textAlign = 'left';
    const sc = scene >= 0 ? T.scenes[scene]! : null;
    gg.fillText(sc ? sc.t : L.cal, 28, 22);
    // 1~14일 칸
    const cw = (w - 56) / 14;
    const cy = 110;
    for (let d = 1; d <= 14; d++) {
      const x = 28 + (d - 1) * cw;
      gg.fillStyle = 'rgba(255,255,255,0.08)';
      gg.fillRect(x + 3, cy, cw - 6, 70);
      gg.fillStyle = '#c8cfee';
      gg.font = `800 30px ${FONT}`;
      gg.textAlign = 'center';
      gg.fillText(String(d), x + cw / 2, cy + 18);
    }
    // 날짜 카드(가 위, 나 아래)
    if (sc) {
      sc.dates.forEach((d, k) => {
        if (!d) return;
        const x = 28 + (d - 1) * cw;
        const y = cy + 82 + k * 78;
        gg.fillStyle = k === 0 ? '#5b6fd6' : '#d9682f';
        gg.fillRect(x + 2, y, cw - 4, 66);
        gg.fillStyle = '#fff';
        gg.font = `900 38px ${FONT}`;
        gg.fillText(k === 0 ? L.a : L.b, x + cw / 2, y + 12);
      });
    }
    // 등불 둘(가·나)
    ([L.a, L.b] as string[]).forEach((n, k) => {
      const x = w - 220 + k * 110;
      const y = h - 90;
      gg.beginPath();
      gg.arc(x, y, 34, 0, Math.PI * 2);
      gg.fillStyle = lit[k] ? '#ffd25a' : 'rgba(255,255,255,0.12)';
      gg.fill();
      gg.fillStyle = lit[k] ? '#2a2200' : '#c8cfee';
      gg.font = `900 32px ${FONT}`;
      gg.textAlign = 'center';
      gg.fillText(n, x, y - 17);
    });
    if (boardNote) {
      gg.fillStyle = '#ffd25a';
      gg.font = `800 32px ${FONT}`;
      gg.textAlign = 'left';
      wrapLines(gg, boardNote, w - 320)
        .slice(0, 2)
        .forEach((ln, i) => gg.fillText(ln, 28, h - 120 + i * 42));
    }
  });
  board.mesh.position.set(-0.4, 0.86, -0.3);
  toStatic(c, f, box(c.M.woodDark, [0.03, 0.8, 0.03], [-0.75, 0.4, -0.33]), box(c.M.woodDark, [0.03, 0.8, 0.03], [-0.05, 0.4, -0.33]));
  board.mesh.rotation.x = -0.12;
  g.add(board.mesh);
  // 이름표
  const tagAt = (text: string, p: [number, number, number]): void => tags.add(text, world(f, p), { yaw: s.yaw, color: B_COLOR });
  tagAt(L.g1, [GATE_X.ind! - 0.1, 0.4, LINE_Z + 0.05]);
  tagAt(L.g2, [GATE_X.new!, 0.54, LINE_Z + 0.05]);
  tagAt(L.g3, [GATE_X.step!, 0.4, LINE_Z + 0.05]);
  tagAt(L.stamp, [GATE_X.pass!, 0.16, LINE_Z + 0.1]);
  tagAt(L.doc, [START_X, 0.2, LINE_Z + 0.05]);
  tagAt(L.bed, [0.72, 0.4, -0.2]);

  const marker = new Marker(0.07);
  const tl = new Timeline();
  // ── 상태 ──
  let tab = 0;
  let easy = true;
  let sel = -1;
  let busy = false;
  const doneA = new Set<number>();
  const doneB = new Set<number>();
  let aDone = false;
  let bDone = false;
  let cardX = START_X;
  let goalX = START_X;
  let passedIdx = 0;
  let onArrive: (() => void) | null = null;
  let ui: { resA: Result; resB: Result; tip: HTMLElement; cardBtns: HTMLButtonElement[]; stopBtns: HTMLButtonElement[]; sceneBtns: HTMLButtonElement[]; story: HTMLElement; choiceBox: HTMLElement } | null = null;

  const paintGates = (red: string | null): void => {
    frontBar.material = red === 'front' ? redMat : okMat;
    for (const id of GATE_IDS) gates[id]!.material = red === id ? redMat : okMat;
  };
  const paintA = (): void => {
    if (!ui) return;
    const next = [0, 1, 2, 3].find((i) => !doneA.has(i)) ?? -1;
    ui.cardBtns.forEach((b, i) => {
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', doneA.has(i));
      b.classList.toggle('ir-blink', easy && sel < 0 && i === next);
    });
    ui.stopBtns.forEach((b) => (b.disabled = busy));
  };
  const resetCard = (): void => {
    cardX = START_X;
    goalX = START_X;
    passedIdx = 0;
    onArrive = null;
    card.visible = true;
    seal.visible = false;
    paintGates(null);
    marker.hide();
  };
  const resetA = (): void => {
    tl.cancel();
    busy = false;
    sel = -1;
    doneA.clear();
    aDone = false;
    resetCard();
    ui?.resA.set('', '');
    if (ui) ui.tip.textContent = '';
    paintA();
  };
  const pick = (i: number): void => {
    if (busy || i < 0 || i >= T.cards.length) return;
    sel = sel === i ? -1 : i;
    resetCard();
    ui?.resA.set('', '');
    if (ui) ui.tip.textContent = '';
    paintA();
  };
  /** k: T.gates 번호(0 front … 4 pass), −1 은 pass 와 같음 */
  const stop = (k: number): void => {
    if (busy) return;
    if (sel < 0) {
      ui?.resA.set('info', UI.pickCard);
      return;
    }
    const gid = k < 0 ? 'pass' : T.gates[k]?.id;
    if (!gid) return;
    const cd = T.cards[sel]!;
    const ci = sel;
    resetCard();
    busy = true;
    paintA();
    ui?.resA.set('info', T.moving);
    goalX = STOP_X[gid]!;
    onArrive = () => {
      busy = false;
      if (gid === 'pass') seal.visible = true;
      else paintGates(gid);
      if (cd.ok.includes(gid)) {
        doneA.add(ci);
        sel = -1;
        ui?.resA.set('ok', fill(T.good, { 까닭: cd.why }) + (doneA.size === T.cards.length ? ' ' + T.aOk : ''));
        if (doneA.size === T.cards.length) aDone = true;
      } else {
        const tx = GATE_X[cd.ok[0]!]!;
        marker.at(g, [tx, 0.18, LINE_Z + 0.16]);
        ui?.resA.set('bad', fill(gid === 'pass' ? T.passWrong : T.stopWrong, { 까닭: cd.why }));
      }
      paintA();
    };
  };
  const demo = (): void => {
    resetA();
    tab = 0;
    ui?.resA.set('info', T.aHow);
    tl.add(0.8, () => pick(0));
    tl.add(1.0, () => stop(T.gates.findIndex((x) => x.id === T.cards[0]!.ok[0])));
  };
  /** ㄴ 시범: 첫 이야기(다른 날 출원)의 날짜 카드를 놓고 먼저 낸 쪽에 불을 켠다 */
  const demoB = (): void => {
    tl.cancel();
    resetB();
    ui?.resB.set('info', T.demo);
    tl.add(1.2, () => {
      showScene(0);
      ui?.resB.set('info', T.demo);
    });
    tl.add(1.6, () => answer(0, T.scenes[0]!.ok));
  };

  // ── ㄴ ──
  const paintB = (): void => {
    if (!ui) return;
    const next = [0, 1, 2, 3].find((i) => !doneB.has(i)) ?? -1;
    ui.sceneBtns.forEach((b, i) => {
      b.classList.toggle('sel', scene === i);
      b.classList.toggle('done', doneB.has(i));
      b.classList.toggle('ir-blink', easy && scene !== i && i === next);
    });
  };
  const showScene = (i: number): void => {
    if (i < 0 || i >= T.scenes.length) return;
    scene = i;
    lit = [false, false];
    boardNote = '';
    board.redraw();
    if (!ui) return;
    const sc = T.scenes[i]!;
    ui.story.textContent = sc.story + ' (' + sc.dates.filter((d) => d).map((d) => fill(T.day, { 수: d })).join(' · ') + ')';
    ui.choiceBox.replaceChildren();
    const r = el('div', 'ir-cards');
    sc.choices.forEach((t, j) => {
      const b = el('button', '', t);
      b.type = 'button';
      b.addEventListener('click', () => answer(i, j));
      r.appendChild(b);
    });
    ui.choiceBox.appendChild(r);
    ui.resB.set('', '');
    paintB();
  };
  const answer = (i: number, j: number): void => {
    if (scene !== i) showScene(i);
    const sc = T.scenes[i]!;
    if (j !== sc.ok) {
      lit = [false, false];
      boardNote = '';
      board.redraw();
      ui?.resB.set('bad', sc.bad);
      return;
    }
    if (sc.id === 'diff') lit = [true, false];
    else if (sc.id === 'first') lit = [false, true];
    else lit = [false, false];
    boardNote = sc.id === 'same' ? sc.choices[sc.ok]! : sc.id === 'open' ? L.g2 : '';
    board.redraw();
    doneB.add(i);
    const all = doneB.size === T.scenes.length;
    if (all) bDone = true;
    ui?.resB.set('ok', sc.okText + (all ? ' ' + T.bOk : ''));
    if (ui && 'follow' in sc && sc.follow) {
      const fb = el('button', 'mk-btn', sc.follow);
      fb.type = 'button';
      fb.addEventListener('click', () => {
        lit = [false, false];
        boardNote = '';
        board.redraw();
        ui?.resB.set('info', sc.followText ?? '');
      });
      ui.choiceBox.appendChild(fb);
    }
    paintB();
  };
  const resetB = (): void => {
    scene = -1;
    doneB.clear();
    bDone = false;
    lit = [false, false];
    boardNote = '';
    board.redraw();
    if (ui) {
      ui.story.textContent = '';
      ui.choiceBox.replaceChildren();
      ui.resB.set('', '');
    }
    paintB();
  };

  const view = frontView(f, 2.25, 1.3, 0.42, 0.35);
  /** ㄴ 은 뒤쪽 달력 판을 가까이 */
  const viewB = { pos: world(f, [-0.35, 1.25, 1.35]), target: world(f, [-0.38, 0.76, -0.3]) };
  const exp = new Exp({
    title: NEED.title,
    line: NEED.line,
    desc: NEED.desc,
    view,
    orbit: [0.9, 4],
    build: (x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      tab = 0;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        if (ui) ui.stopBtns.forEach((b) => ((b.querySelector('small') as HTMLElement).style.display = e ? '' : 'none'));
        paintA();
        paintB();
      });
      const [pa, pb] = tabs(p, T.tabs, (i) => {
        tab = i;
        focusFit(x, i ? viewB : view, 0.8);
      });
      // ㄱ
      pa.appendChild(el('p', '', T.aHow));
      pa.appendChild(el('p', 'ir-sec', T.cardHead));
      const cr = el('div', 'ir-cards');
      const cardBtns = T.cards.map((cd, i) => {
        const b = el('button', '', cd.t);
        b.type = 'button';
        b.addEventListener('click', () => pick(i));
        cr.appendChild(b);
        return b;
      });
      pa.appendChild(cr);
      pa.appendChild(el('p', 'ir-sec', T.stopHead));
      const bins = el('div', 'ir-bins');
      const stopBtns = T.gates.map((gt, k) => {
        const b = el('button');
        b.type = 'button';
        b.append(el('span', '', gt.t), el('small', '', gt.hint));
        b.addEventListener('click', () => stop(k));
        bins.appendChild(b);
        return b;
      });
      pa.appendChild(bins);
      const tip = el('div', 'ir-tip');
      pa.appendChild(tip);
      const resA = resultLine(pa);
      row(pa, [
        [UI.demo, demo],
        [UI.reset, resetA]
      ]);
      const nA = noteRow(pa, ['simple', 'size']);
      nA.prepend(tagPill(`${T.cardHead}: ${TAGS.made}`));
      // 천장 침대 생각해 보기(정답 없음)
      const q = el('div', 'ir-q');
      q.append(el('b', '', T.bedHead + ' — ' + T.bed), tagPill(TAGS.question));
      thoughtBox(q, 'need-bed', T.bedPlace, UI.saved, UI.save);
      pa.appendChild(q);
      // ㄴ
      pb.appendChild(el('p', '', T.bHow));
      pb.appendChild(el('p', 'ir-sec', T.sceneHead));
      const sr = el('div', 'ir-cards');
      const sceneBtns = T.scenes.map((sc, i) => {
        const b = el('button', '', sc.t);
        b.type = 'button';
        b.addEventListener('click', () => showScene(i));
        sr.appendChild(b);
        return b;
      });
      pb.appendChild(sr);
      const story = el('p', 'ir-tip');
      pb.appendChild(story);
      const choiceBox = el('div');
      pb.appendChild(choiceBox);
      const resB = resultLine(pb);
      row(pb, [
        [UI.demo, demoB],
        [
          UI.reset,
          () => {
            tl.cancel();
            resetB();
          }
        ]
      ]);
      const nB = noteRow(pb, ['simple']);
      nB.prepend(tagPill(TAGS.madePeople));
      ui = { resA, resB, tip, cardBtns, stopBtns, sceneBtns, story, choiceBox };
      resetA();
      resetB();
      setHook(NEED.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[NEED.id]),
    exit: () => {
      tl.cancel();
      busy = false;
      resetCard();
      card.position.x = START_X;
      ui = null;
      setHook(NEED.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: NEED.id,
      tab,
      easy,
      sel,
      busy,
      cardX: Math.round(cardX * 100) / 100,
      doneA: [...doneA],
      aDone,
      scene,
      lit,
      doneB: [...doneB],
      bDone,
      kind: (tab === 0 ? ui?.resA.kind() : ui?.resB.kind()) ?? '',
      text: (tab === 0 ? ui?.resA.el.textContent : ui?.resB.el.textContent) ?? ''
    }),
    pick,
    stop,
    scene: (a: string) => {
      const [i, j] = String(a).split(',').map(Number);
      tab = 1;
      if (j === undefined || isNaN(j)) showScene(i!);
      else answer(i!, j);
    },
    demo,
    resetA,
    resetB
  };
  addStation(c, { id: NEED.id, title: NEED.title, pos: frontPos(f, 1.3), exp, desc: NEED.desc, bubbleY: f.top + 1.4 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      if (onArrive) {
        const step = 0.45 * dt;
        cardX = Math.min(goalX, cardX + step);
        // 지나가는 문의 질문
        while (passedIdx < GATE_IDS.length && cardX >= GATE_X[GATE_IDS[passedIdx]!]! - 0.12) {
          const id = GATE_IDS[passedIdx]!;
          if (ui) ui.tip.textContent = T.asks[id] ?? '';
          passedIdx++;
        }
        if (cardX >= goalX - 1e-4) {
          const fcb = onArrive;
          onArrive = null;
          fcb();
        }
      }
      card.position.x = cardX;
      card.position.y = CARD_Y + (onArrive ? Math.abs(Math.sin(t * 9)) * 0.012 : 0);
    },
    dispose() {
      setHook(NEED.id, null);
    }
  };
}
