// car-compare 「견줌: 쓰임이 다른 기관과 장치」 견줌 벽 「그때 → 지금」 — 네모 받침 위 벽 판 + 막대 둘(1897년 디젤 기관 효율 26.2 % · 그 무렵 증기 기관 약 10 %, 같은 근거 「그때의 시험 값」, 값 표 T2-069·T2-070).
// 막대는 자라는 연출(체험 창을 열면 다시 자란다). 체험 둘:
//   1) 「무엇이 달라졌나」 고르기: 막대를 보고 알맞은 말을 고른다(틀린 두 갈래 각각 까닭 글).
//   2) 「쓰임 맞추기」: 설명 카드 열두 장을 알맞은 상자(4행정·2행정·디젤·드럼·디스크·촉매 변환기)에 넣는다(상자마다 두 장). 까닭 글은 data.ts 의 failPort·failDiesel·failDisc·failOther.
// 값 표가 한 근거로 주는 견줌만 쓴다(어느 쪽이 더 좋은지가 아니라 어떤 일에 알맞은지).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, el, levelRow, infoInto, slotView, rng, ease, clamp01, D_COLOR } from '../common';
import { COMPARE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { makeBase, seal, box, cyl, labels, registerStation, lod, resultScroll, paint } from './../c/base';

const SCALE = 0.021; // 1 % 당 높이(m)
const BAR_W = 0.3;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowD);
  const { g, fixed, top } = b;

  // ── 막대 둘(자란다) ──
  const dieselMat = paint(0xe08a3a, { emissive: 0xe08a3a, metal: 0.1, rough: 0.5 });
  const steamMat = paint(0x8aa0b4, { emissive: 0x8aa0b4, metal: 0.1, rough: 0.5 });
  const bars: { m: THREE.Mesh; h: number; x: number }[] = [
    { m: new THREE.Mesh(new THREE.BoxGeometry(BAR_W, 1, BAR_W), dieselMat), h: COMPARE.bars.diesel.v * SCALE, x: -0.82 },
    { m: new THREE.Mesh(new THREE.BoxGeometry(BAR_W, 1, BAR_W), steamMat), h: COMPARE.bars.steam.v * SCALE, x: -0.42 }
  ];
  for (const bar of bars) {
    bar.m.position.set(bar.x, 0.01, 0.1);
    bar.m.scale.y = 0.001;
    g.add(bar.m);
  }
  fixed.add(box(0.95, 0.02, 0.56, M.steelDark, -0.62, 0.01, 0.1));
  // 눈금(10 % 마다 가는 줄)
  for (let k = 1; k <= 3; k++) fixed.add(box(0.9, 0.004, 0.01, M.steel, -0.62, 0.02 + 10 * k * SCALE, -0.2));
  fixed.add(box(0.012, 0.02 + 30 * SCALE, 0.012, M.steel, -1.08, (0.02 + 30 * SCALE) / 2, -0.2));
  // 막대 이름과 값(그림판 둘)
  const mkLabel = (text: string, w: number): Board =>
    new Board(512, 128, w, w / 4, (q, pw, ph) => {
      q.fillStyle = 'rgba(20,18,18,0.92)';
      roundRect(q, 0, 0, pw, ph, 18);
      q.fill();
      q.fillStyle = css(D_COLOR);
      q.fillRect(0, 12, 8, ph - 24);
      q.font = `900 46px ${FONT}`;
      const tw = q.measureText(text).width;
      if (tw > pw - 48) q.font = `900 ${Math.floor((46 * (pw - 48)) / tw)}px ${FONT}`;
      q.fillStyle = '#fbefe6';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(text, pw / 2 + 4, ph / 2 + 2);
    });
  const lbD = mkLabel(COMPARE.bars.diesel.t, 0.4);
  const lbS = mkLabel(COMPARE.bars.steam.t, 0.4);
  lbD.mesh.position.set(-0.82, 0.0, 0.26);
  lbS.mesh.position.set(-0.42, 0.0, 0.26);
  g.add(lbD.mesh, lbS.mesh);
  const basis = mkLabel(COMPARE.bars.basis, 0.6);
  basis.mesh.position.set(-0.62, 0.075, 0.7);
  g.add(basis.mesh);

  // ── 견줌 벽 판(그때 → 지금) ──
  const wall = new Board(1700, 640, 1.3, 0.489, (q, w, h) => {
    q.fillStyle = '#1b1614';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.fillStyle = css(D_COLOR);
    q.fillRect(0, 0, 16, h);
    q.font = `900 56px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    q.fillText(COMPARE.wallTitle, 44, 26);
    COMPARE.wallRows.forEach((row, i) => {
      const y = 130 + i * 118;
      q.fillStyle = css(D_COLOR);
      q.font = `800 44px ${FONT}`;
      q.fillText(row[0]!, 44, y);
      q.fillStyle = '#d9cdc2';
      q.font = `700 38px ${FONT}`;
      q.fillText(row[1]!, 44, y + 52);
    });
  });
  wall.mesh.position.set(0.58, 0.64, -0.1);
  g.add(wall.mesh);
  fixed.add(box(0.04, 0.5, 0.04, M.steelDark, -0.04, 0.27, -0.12), box(0.04, 0.5, 0.04, M.steelDark, 1.2, 0.27, -0.12));
  // 오른쪽 받침 위 작은 상징: 드럼 원판 · 실린더(쓰임이 다른 장치)
  fixed.add(cyl(0.11, 0.03, M.alu, 0.45, 0.03, 0.4, 'y', 20));
  fixed.add(cyl(0.05, 0.05, M.chrome, 0.45, 0.07, 0.4, 'y', 12));
  fixed.add(cyl(0.07, 0.22, M.red, 0.82, 0.12, 0.4, 'y', 16));
  fixed.add(cyl(0.05, 0.02, M.steelDark, 0.82, 0.24, 0.4, 'y', 12));
  fixed.add(cyl(0.09, 0.12, M.copper, 1.12, 0.07, 0.4, 'x', 16));

  tags.add(COMPARE.title, b.W(0, top + 1.5, -0.1), { yaw: s.yaw, color: D_COLOR });
  labels(b, [
    { text: COMPARE.small[0]!, pos: [0.45, 0.2, 0.45], color: D_COLOR },
    { text: COMPARE.small[1]!, pos: [0.82, 0.36, 0.45], color: D_COLOR },
    { text: COMPARE.small[2]!, pos: [1.1, 0.24, 0.45], color: D_COLOR }
  ], 0.032);
  seal(b);

  // ── 막대 자라기 ──
  let grow = 0; // 0 ~ 1
  let growGoal = 1;
  let cycle = 0;
  let inExp = false;
  const replay = (): void => {
    grow = 0;
    growGoal = 1;
    cycle = 0;
  };

  // ── 체험 ──
  let easy = true;
  let mode = 0;
  let res: ReturnType<typeof resultScroll> | null = null;
  let panelA: HTMLElement | null = null;
  let panelB: HTMLElement | null = null;
  // 1) 무엇이 달라졌나
  let askBtns: HTMLButtonElement[] = [];
  // 2) 쓰임 맞추기
  const cards = COMPARE.exp.cards.map((_, i) => i);
  let order: number[] = [];
  let at = 0;
  let boxBtns: HTMLButtonElement[] = [];
  let cardEl: HTMLElement | null = null;
  let progEl: HTMLElement | null = null;
  let demoT = -1;
  const shuffle = (): void => {
    const r = rng(5 + Math.floor(Math.random() * 1000));
    order = [...cards];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
  };
  const paintSort = (): void => {
    if (!cardEl || !progEl) return;
    if (at >= order.length) {
      cardEl.textContent = '';
      progEl.textContent = `${order.length} / ${order.length}`;
    } else {
      cardEl.textContent = COMPARE.exp.cards[order[at]!]!.t;
      progEl.textContent = `${at} / ${order.length}`;
    }
    boxBtns.forEach((bt, i) => {
      bt.textContent = COMPARE.exp.boxes[i]! + (easy ? `\n${COMPARE.exp.hints[i]!}` : '');
    });
  };
  const resetSort = (): void => {
    at = 0;
    demoT = -1;
    shuffle();
    paintSort();
  };
  const putIn = (bx: number): void => {
    if (at >= order.length) return;
    const ci = order[at]!;
    const cd = COMPARE.exp.cards[ci]!;
    if (cd.b === bx) {
      at++;
      res?.set(at >= order.length ? 'ok' : 'info', at >= order.length ? COMPARE.exp.success : `${COMPARE.exp.cards[ci]!.t} → ${COMPARE.exp.boxes[bx]!}`);
    } else {
      res?.set('bad', ci === 3 ? COMPARE.exp.failPort : ci === 4 || ci === 5 ? COMPARE.exp.failDiesel : ci === 9 ? COMPARE.exp.failDisc : COMPARE.exp.failOther);
    }
    paintSort();
  };
  const choose = (i: number): void => {
    const a = COMPARE.ask.choices[i]!;
    if (a.ok) res?.set('ok', COMPARE.ask.success);
    else res?.set('bad', a.why);
    askBtns.forEach((bt, k) => bt.classList.toggle('sel', k === i));
  };

  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view: slotView(s, top, 2.7, 1.1),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      inExp = true;
      replay();
      levelRow(p, COMPARE.exp.easy, COMPARE.exp.normal, (e) => {
        easy = e;
        paintSort();
      });
      p.choices(COMPARE.modes, (i) => {
        mode = i;
        if (panelA) panelA.style.display = i === 0 ? '' : 'none';
        if (panelB) panelB.style.display = i === 1 ? '' : 'none';
        res?.set('', '');
        if (i === 0) replay();
      }, mode);
      const a0 = p.body.children.length;
      p.text(COMPARE.ask.how);
      const box1 = el('div', 'cr-grid2');
      askBtns = COMPARE.ask.choices.map((q, i) => {
        const bt = el('button', 'mk-btn', q.t);
        bt.type = 'button';
        bt.style.gridColumn = '1 / -1';
        bt.addEventListener('click', () => choose(i));
        box1.appendChild(bt);
        return bt;
      });
      p.body.appendChild(box1);
      const rep = el('button', 'mk-btn', COMPARE.ask.again);
      rep.type = 'button';
      rep.addEventListener('click', replay);
      p.body.appendChild(rep);
      panelA = wrap(p.body, a0);
      const b0 = p.body.children.length;
      p.text(COMPARE.exp.how);
      progEl = el('p', 'cr-count');
      cardEl = el('div', 'cr-tip');
      cardEl.style.fontWeight = '900';
      p.body.append(progEl, cardEl);
      const grid = el('div', 'cr-grid2');
      boxBtns = COMPARE.exp.boxes.map((_, i) => {
        const bt = el('button', 'mk-btn', '');
        bt.type = 'button';
        bt.style.whiteSpace = 'pre-line';
        bt.addEventListener('click', () => {
          demoT = -1;
          putIn(i);
        });
        grid.appendChild(bt);
        return bt;
      });
      p.body.appendChild(grid);
      panelB = wrap(p.body, b0);
      res = resultScroll(p.body);
      const row = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        if (mode === 0) {
          replay();
          res?.set('info', COMPARE.ask.demo);
        } else {
          resetSort();
          demoT = 0;
          res?.set('info', COMPARE.exp.demo);
        }
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        res?.set('', '');
        askBtns.forEach((bt) => bt.classList.remove('sel'));
        resetSort();
        replay();
      });
      row.append(dm, again);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      panelB.style.display = mode === 1 ? '' : 'none';
      panelA.style.display = mode === 0 ? '' : 'none';
      resetSort();
    },
    after: (_x, p) => infoInto(p, STATIONS[COMPARE.id], D_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        demoT += dt;
        if (demoT > 1.0 && at < order.length) {
          demoT = 0;
          putIn(COMPARE.exp.cards[order[at]!]!.b);
        }
        if (at >= order.length) demoT = -1;
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      mode = 0;
      res = null;
    }
  });
  function wrap(body: HTMLElement, from: number): HTMLElement {
    const d = el('div');
    for (const k of [...body.children].slice(from)) d.appendChild(k);
    body.appendChild(d);
    return d;
  }
  registerStation(c, b, exp, top + 1.6, COMPARE.title, COMPARE.desc);
  const apply = (): void => {
    for (const bar of bars) {
      const h = Math.max(0.001, bar.h * clamp01(grow));
      bar.m.scale.y = h;
      bar.m.position.y = 0.02 + h / 2;
    }
    lbD.mesh.position.y = 0.02 + Math.max(0.0, bars[0]!.h * clamp01(grow)) + 0.07;
    lbS.mesh.position.y = 0.02 + Math.max(0.0, bars[1]!.h * clamp01(grow)) + 0.08;
  };
  apply();

  return {
    update(dt) {
      lod(c, b, 12);
      // 쉴 때는 천천히 자랐다 줄었다를 되풀이하고, 체험 중에는 자란 채로 둔다
      if (inExp) {
        grow = Math.min(1, grow + dt * 0.7);
      } else {
        cycle += dt;
        const k = cycle % 12;
        growGoal = k < 2.2 ? k / 2.2 : k < 10.5 ? 1 : 1 - (k - 10.5) / 1.5;
        grow = ease(grow, growGoal, dt, 8);
      }
      apply();
    },
    dispose() {
      exp.exit();
    }
  };
}
