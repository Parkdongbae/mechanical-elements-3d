// solve-judge 「돌아보고 평가해요」(작업자 c/) — 받침 위 갈림길 모형: 앞쪽 바닥 판(여섯 단계 칸 + 평가에서 앞 단계로 돌아가는 길 세 갈래),
// 뒤쪽 다섯 기준 판(창의성·기능성·실용성·경제성·심미성 — 매긴 점수가 점으로 켜짐), 평가 칸 위 시제품, 왼쪽 처음 문제 카드.
// 체험: 시제품 이야기 카드(JUDGE.cards) 고르기 → 다섯 기준 점수(1~5) → 돌아갈 길 고르기.
//   알맞은 길(go)이면 그 길이 초록으로 켜지고 시제품이 그 단계로 돌아가며 ok. 「끝났어요」 → badDone, 다른 길 → badPath(그 길이 붉게), 점수 없이 → badNoScore.
// 글은 data.ts 의 JUDGE(V2-154·199~201)와 STEPS6. 점수는 체험용, 모형은 상징(SYMBOL).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, light, slotView, resultLine, levelRow, el, btn, setHook, rigid, Marker, flatBoard, C_COLOR, OK_GREEN, BAD_RED } from '../common';
import type { Slot } from '../zone';
import { JUDGE, STEPS6, SYMBOL, STATIONS, UI } from '../data';
import { Frame, bake, box, Sheet, Queue, hex, wrap } from './kit';

const T = JUDGE.exp;
/** 바닥 판 캔버스·크기 */
const PW = 2048;
const PHX = 640;
const PLW = 2.3;
const PLD = 0.72;
const PLZ = 0.38;
const TILE_Y = 480;
const TILE_W = 300;
const TILE_H = 150;
const tileX = (i: number): number => 171 + i * 341;
/** 돌아가는 길 셋의 닿는 칸(문제 확인 · 해결 방안 탐색 및 선정 · 실행)과 휘는 높이(조절점 y) */
const PATH_TO = [0, 2, 4];
const PATH_C = [-250, -40, 210];

function bez(i: number, k: number): [number, number] {
  const sx = tileX(5);
  const ex = tileX(PATH_TO[i]!);
  const y0 = TILE_Y - TILE_H / 2;
  const cx = (sx + ex) / 2;
  const cy = PATH_C[i]!;
  const a = (1 - k) * (1 - k);
  const b = 2 * k * (1 - k);
  const c = k * k;
  return [a * sx + b * cx + c * ex, a * y0 + b * cy + c * y0];
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const F = new Frame(s);
  const top = plinthFor(c, s, M.glowC);
  const BX = [-0.8, -0.4, 0, 0.4, 0.8];
  const BZ = -0.48;
  const BWID = 0.32;
  const BHGT = 0.38;
  const BY = top + 0.08 + BHGT / 2;
  const CARD: [number, number] = [-1.12, -0.12];
  // ── 정적: 기준 판 받침, 바닥 판 테두리, 처음 문제 카드 ──
  const st = F.group();
  for (const x of BX) {
    st.add(box(M.woodDark, [BWID + 0.03, 0.05, 0.08], [x, top + 0.025, BZ]));
    st.add(box(M.wood, [BWID + 0.02, BHGT + 0.02, 0.015], [x, BY, BZ - 0.012], [-0.08, 0, 0]));
  }
  st.add(box(M.woodLight, [PLW + 0.04, 0.012, PLD + 0.04], [0, top + 0.006, PLZ]));
  const card = flatBoard(0.26, 0.34, 260, (g, W, H) => {
    g.fillStyle = '#fbf6e6';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = hex(C_COLOR);
    g.lineWidth = 6;
    g.strokeRect(5, 5, W - 10, H - 10);
    g.fillStyle = '#2a2a2a';
    g.font = `800 25px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(STEPS6[0]!, W / 2, 18);
    g.font = `900 120px ${FONT}`;
    g.fillStyle = hex(0xe08a3c);
    g.fillText('?', W / 2, 64);
    g.fillStyle = 'rgba(40,40,40,0.35)';
    for (let k = 0; k < 3; k++) g.fillRect(40, 230 + k * 28, W - 80, 7);
  });
  card.position.set(CARD[0], top + 0.2, CARD[1]);
  card.rotation.x = -0.15;
  st.add(card, box(M.woodDark, [0.22, 0.03, 0.06], [CARD[0], top + 0.015, CARD[1] + 0.02]));
  bake(c, st);

  // ── 움직이는 것 ──
  const mov = F.group();
  c.kit.root.add(mov);
  const plate = new Sheet(PW, PHX, [{ px: [0, 0, PW, PHX], size: [PLW, PLD], pos: [0, top + 0.014, PLZ], flat: true }]);
  const boards = new Sheet(
    2048,
    512,
    BX.map((x, i) => ({ px: [i * 409, 0, 400, 475] as [number, number, number, number], size: [BWID, BHGT] as [number, number], pos: [x, BY, BZ] as [number, number, number], tilt: 0.08 }))
  );
  // 시제품(접은 종이 상자 + 테이프) — 평가 칸 위
  const proto = new THREE.Group();
  proto.add(box(M.paperB, [0.12, 0.004, 0.09], [0, 0.002, 0]));
  proto.add(box(M.paperB, [0.12, 0.07, 0.004], [0, 0.035, 0.045]), box(M.paperB, [0.12, 0.07, 0.004], [0, 0.035, -0.045]));
  proto.add(box(M.paperB, [0.004, 0.07, 0.09], [0.06, 0.035, 0]), box(M.paperB, [0.004, 0.07, 0.09], [-0.06, 0.035, 0]));
  proto.add(box(M.yellow, [0.02, 0.09, 0.02], [0.03, 0.08, 0.0]), box(M.blue, [0.02, 0.1, 0.02], [-0.02, 0.085, 0.01]));
  rigid([proto]);
  const toLocal = (px: number, py: number): [number, number] => [(px / PW - 0.5) * PLW, PLZ + (py / PHX - 0.5) * PLD];
  const home = toLocal(tileX(5), TILE_Y);
  proto.position.set(home[0], top + 0.016, home[1]);
  mov.add(plate.mesh, boards.mesh, proto);
  const marker = new Marker(0.08);
  // 이름표
  tags.add(JUDGE.title, F.w(0, top + 0.86, BZ), { yaw: s.yaw, color: C_COLOR });
  tags.add(JUDGE.labels.boards, F.w(0, top + 0.12 + BHGT + 0.1, BZ + 0.02), { yaw: s.yaw, color: C_COLOR });
  tags.add(JUDGE.labels.card, F.w(CARD[0], top + 0.54, CARD[1]), { yaw: s.yaw, color: C_COLOR });
  tags.add(JUDGE.labels.proto, F.w(home[0] - 0.05, top + 0.24, home[1]), { yaw: s.yaw, color: C_COLOR });
  tags.add(JUDGE.labels.paths, F.w(-0.2, top + 0.09, PLZ - PLD / 2 - 0.02), { yaw: s.yaw, color: C_COLOR });
  light(c, F.w(0, 4.4, 2.1), F.w(0, top + 0.15, 0), { intensity: 130, angle: 0.44 });

  // ── 상태 ──
  let easy = true;
  let cardI = -1;
  const scores = JUDGE.cards.map(() => [0, 0, 0, 0, 0]);
  /** 켜진 길(−1 없음)과 그 길이 맞는지 */
  let lit = -1;
  let litGood = false;
  const solved = new Set<number>();
  let travel = -1; // 시제품이 가는 중인 길(진행 k)
  let travelK = 0;
  const q = new Queue();
  let ui: { res: ReturnType<typeof resultLine>; cards: HTMLButtonElement[]; sels: HTMLSelectElement[]; helps: HTMLElement[]; tip: HTMLElement } | null = null;

  const paintPlate = (t = 0): void =>
    plate.redraw((g) => {
      g.fillStyle = '#efe6d2';
      g.fillRect(0, 0, PW, PHX);
      // 앞으로 가는 화살표
      g.strokeStyle = 'rgba(60,60,60,0.55)';
      g.lineWidth = 8;
      for (let i = 0; i < 5; i++) {
        const x0 = tileX(i) + TILE_W / 2 + 6;
        const x1 = tileX(i + 1) - TILE_W / 2 - 6;
        g.beginPath();
        g.moveTo(x0, TILE_Y);
        g.lineTo(x1, TILE_Y);
        g.stroke();
        g.beginPath();
        g.moveTo(x1, TILE_Y);
        g.lineTo(x1 - 14, TILE_Y - 10);
        g.lineTo(x1 - 14, TILE_Y + 10);
        g.closePath();
        g.fillStyle = 'rgba(60,60,60,0.55)';
        g.fill();
      }
      // 여섯 칸
      for (let i = 0; i < 6; i++) {
        const x = tileX(i) - TILE_W / 2;
        const y = TILE_Y - TILE_H / 2;
        const target = lit >= 0 && PATH_TO[lit] === i;
        g.fillStyle = target ? (litGood ? hex(OK_GREEN, 0.85) : hex(BAD_RED, 0.55)) : i === 5 ? hex(C_COLOR, 0.55) : '#fbf8f0';
        g.fillRect(x, y, TILE_W, TILE_H);
        g.strokeStyle = hex(C_COLOR);
        g.lineWidth = 6;
        g.strokeRect(x, y, TILE_W, TILE_H);
        g.fillStyle = '#202020';
        g.font = `800 34px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        const n = Math.ceil(g.measureText(STEPS6[i]!).width / (TILE_W - 30));
        wrap(g, STEPS6[i]!, tileX(i), TILE_Y - (n * 40) / 2, TILE_W - 30, 40, 3);
      }
      // 돌아가는 길 셋
      for (let i = 0; i < 3; i++) {
        const on = lit === i;
        g.strokeStyle = on ? (litGood ? hex(OK_GREEN) : hex(BAD_RED)) : 'rgba(80,80,90,0.55)';
        g.lineWidth = on ? 18 + 4 * Math.sin(t * 6) : 9;
        g.setLineDash(on ? [] : [22, 16]);
        g.beginPath();
        for (let k = 0; k <= 40; k++) {
          const [x, y] = bez(i, k / 40);
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
        g.setLineDash([]);
        // 화살촉(닿는 칸 쪽)
        const [ax, ay] = bez(i, 1);
        const [bx, by] = bez(i, 0.94);
        const ang = Math.atan2(ay - by, ax - bx);
        g.fillStyle = g.strokeStyle;
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(ax - 34 * Math.cos(ang - 0.45), ay - 34 * Math.sin(ang - 0.45));
        g.lineTo(ax - 34 * Math.cos(ang + 0.45), ay - 34 * Math.sin(ang + 0.45));
        g.closePath();
        g.fill();
        // 이름
        const [lx, ly] = bez(i, 0.5);
        g.font = `800 36px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        const w = g.measureText(JUDGE.paths[i]!).width + 26;
        g.fillStyle = on ? (litGood ? hex(0x1f7a40) : hex(0xb02a1a)) : 'rgba(40,40,50,0.82)';
        g.fillRect(lx - w / 2, ly - 54, w, 48);
        g.fillStyle = '#ffffff';
        g.fillText(JUDGE.paths[i]!, lx, ly - 12);
      }
    });
  const paintBoards = (): void =>
    boards.redraw((g) => {
      const sc = cardI >= 0 ? scores[cardI]! : [0, 0, 0, 0, 0];
      for (let i = 0; i < 5; i++) {
        const x = i * 409;
        g.fillStyle = '#fbf8f0';
        g.fillRect(x, 0, 400, 475);
        g.strokeStyle = hex(C_COLOR);
        g.lineWidth = 8;
        g.strokeRect(x + 4, 4, 392, 467);
        g.fillStyle = '#222';
        g.font = `900 64px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillText(JUDGE.criteria[i]!, x + 200, 34);
        if (easy) {
          g.font = `700 32px ${FONT}`;
          g.fillStyle = '#555';
          wrap(g, JUDGE.criteriaHelp[i]!, x + 200, 120, 360, 38, 2);
        }
        const v = sc[i]!;
        for (let k = 0; k < 5; k++) {
          const cx = x + 72 + k * 64;
          const cy = 300;
          g.beginPath();
          g.arc(cx, cy, 25, 0, Math.PI * 2);
          g.fillStyle = k < v ? (v <= 2 ? hex(0xe0603a) : hex(OK_GREEN)) : '#ddd6c6';
          g.fill();
        }
        g.fillStyle = '#222';
        g.font = `900 70px ${FONT}`;
        g.fillText(v ? String(v) : '', x + 200, 350);
      }
    });
  const paintUi = (): void => {
    if (!ui) return;
    ui.cards.forEach((b, i) => {
      b.classList.toggle('sel', i === cardI);
      b.classList.toggle('good', solved.has(i));
    });
    const sc = cardI >= 0 ? scores[cardI]! : null;
    ui.sels.forEach((sl, i) => {
      sl.value = sc && sc[i] ? String(sc[i]) : '';
      sl.disabled = !sc;
    });
    ui.helps.forEach((h) => (h.style.display = easy ? 'block' : 'none'));
  };
  const paintAll = (): void => {
    paintPlate();
    paintBoards();
    paintUi();
  };
  const goHome = (): void => {
    travel = -1;
    proto.position.set(home[0], top + 0.016, home[1]);
  };
  const pickCard = (i: number): void => {
    cardI = i;
    lit = -1;
    marker.hide();
    goHome();
    if (ui) ui.tip.textContent = '';
    ui?.res.set('info', JUDGE.cards[i]!.t);
    paintAll();
  };
  const setScore = (k: number, v: number): void => {
    if (cardI < 0) return;
    scores[cardI]![k] = v;
    paintBoards();
  };
  const choosePath = (i: number): void => {
    if (!ui) return;
    if (cardI < 0) {
      ui.res.set('info', T.head);
      return;
    }
    ui.tip.textContent = '';
    goHome();
    if (scores[cardI]!.some((v) => !v)) {
      lit = -1;
      marker.at(mov, [0, BY, BZ + 0.05], 0);
      ui.res.set('bad', T.badNoScore);
    } else if (i === 3) {
      lit = -1;
      marker.at(mov, [home[0], top + 0.08, home[1]], 0);
      ui.res.set('bad', T.badDone);
    } else if (i !== JUDGE.cards[cardI]!.go) {
      lit = i;
      litGood = false;
      const [lx, lz] = toLocal(...bez(i, 0.5));
      marker.at(mov, [lx, top + 0.05, lz], 0);
      ui.res.set('bad', T.badPath);
    } else {
      lit = i;
      litGood = true;
      marker.hide();
      solved.add(cardI);
      travel = i;
      travelK = 0;
      ui.res.set('ok', T.ok);
      ui.tip.textContent = T.goWhy[cardI]!;
    }
    paintAll();
  };
  const reset = (): void => {
    q.clear();
    cardI = -1;
    lit = -1;
    scores.forEach((r) => r.fill(0));
    solved.clear();
    marker.hide();
    goHome();
    if (ui) ui.tip.textContent = '';
    ui?.res.set('', '');
    paintAll();
  };
  const demo = (): void => {
    reset();
    const sc = [4, 4, 2, 3, 3];
    q.add(0.6, () => pickCard(1));
    sc.forEach((v, k) => q.add(0.45, () => {
      setScore(k, v);
      paintUi();
    }));
    q.add(0.8, () => choosePath(1));
  };

  const exp = new Exp({
    title: JUDGE.title,
    line: JUDGE.line,
    desc: JUDGE.desc,
    view: slotView(s, top, 2.9, 1.55),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p: ExpPanel) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintAll();
      });
      p.text(T.head);
      const pick = el('div', 'sv-pick');
      p.body.appendChild(pick);
      const cards = JUDGE.cards.map((cd, i) => {
        const b = el('button', '', cd.t);
        b.type = 'button';
        b.addEventListener('click', () => pickCard(i));
        pick.appendChild(b);
        return b;
      });
      p.body.appendChild(el('div', 'sv-sec', T.score));
      const tb = el('table', 'sv-mx');
      const helps: HTMLElement[] = [];
      const sels = JUDGE.criteria.map((name, k) => {
        const tr = el('tr');
        const td = el('td');
        td.append(el('span', '', name));
        const h = el('small', '', JUDGE.criteriaHelp[k]);
        h.style.cssText = 'display:block;font-weight:700;opacity:.75';
        helps.push(h);
        td.append(h);
        const td2 = el('td');
        const sl = el('select');
        for (const v of ['', '1', '2', '3', '4', '5']) {
          const o = el('option', '', v);
          o.value = v;
          sl.appendChild(o);
        }
        sl.addEventListener('change', () => setScore(k, Number(sl.value) || 0));
        td2.appendChild(sl);
        tr.append(td, td2);
        tb.appendChild(tr);
        return sl;
      });
      p.body.appendChild(tb);
      p.body.appendChild(el('div', 'sv-sec', T.pathHead));
      const r1 = el('div', 'sv-row');
      p.body.appendChild(r1);
      JUDGE.paths.forEach((name, i) => btn(r1, name, () => choosePath(i), i < 3));
      const res = resultLine(p.body);
      const tip = el('div', 'sv-tip');
      p.body.appendChild(tip);
      const r3 = el('div', 'sv-row');
      p.body.appendChild(r3);
      btn(r3, UI.demo, demo);
      btn(r3, UI.reset, reset);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(SYMBOL), ' ', noteEl('exp'), ' ', T.note);
      p.body.appendChild(n);
      ui = { res, cards, sels, helps, tip };
      reset();
      setHook('__svC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[JUDGE.id], C_COLOR),
    exit: () => {
      q.clear();
      ui = null;
      reset();
      setHook('__svC', null);
    }
  });
  const hook = {
    state: () => ({ id: JUDGE.id, easy, card: cardI, scores: cardI >= 0 ? [...scores[cardI]!] : [], lit, litGood, solved: [...solved], travel, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    card: (i: number) => pickCard(i),
    scoreAll: (v: number) => {
      for (let k = 0; k < 5; k++) setScore(k, v);
      paintUi();
    },
    path: (i: number) => choosePath(i)
  };
  c.kit.station({ id: JUDGE.id, title: JUDGE.title, pos: [s.pos[0] + F.fx * 1.3, s.pos[1] + F.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc: JUDGE.desc });
  paintAll();
  let acc = 0;

  return {
    update(dt, t) {
      q.update(dt);
      marker.update(t);
      if (lit >= 0) {
        acc += dt;
        if (acc > 0.12) {
          acc = 0;
          paintPlate(t);
        }
      }
      if (travel >= 0 && travelK < 1) {
        travelK = Math.min(1, travelK + dt * 0.45);
        // 칸 가운데 → 길 → 닿는 칸 가운데
        const k = travelK;
        let px: number;
        let py: number;
        if (k < 0.1) {
          [px, py] = bez(travel, 0);
          py = TILE_Y + (py - TILE_Y) * (k / 0.1);
        } else if (k > 0.9) {
          [px, py] = bez(travel, 1);
          py = py + (TILE_Y - py) * ((k - 0.9) / 0.1);
        } else [px, py] = bez(travel, (k - 0.1) / 0.8);
        const [lx, lz] = toLocal(px, py);
        proto.position.set(lx, top + 0.016 + Math.sin(k * Math.PI) * 0.06, lz);
      }
    },
    dispose() {
      setHook('__svC', null);
      plate.dispose();
      boards.dispose();
    }
  };
}
