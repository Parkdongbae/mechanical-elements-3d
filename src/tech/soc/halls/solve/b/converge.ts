// solve-converge 「생각 좁히기」(둘째 구역 작업자) — 받침 위 「평가 행렬 판」: 비스듬한 표 판(아이디어 카드 셋 × 기준 넷 점수 칸 + 합계),
// 오른쪽 뒤 합계 막대 셋(점수를 매기면 오른다), 그 앞 아이디어 카드 셋(합계가 가장 높은 카드가 앞으로 나온다),
// 오른쪽 앞 흩어진 작은 카드 열두 장과 묶음 상자 셋(하이라이팅 — 비슷한 카드를 묶으면 상자로 모여 판이 줄어든다).
// 조작 ㄱ: 0~5점 매기기(창의 고르기 칸). 조작 ㄴ: 「교과서 보기 불러오기」 — 합계만 18·17·10 막대로(기준별 점수는 값 표에 없어 칸을 비운다).
// 가장 높은 안 고르기 → 약점 한 줄 → ok. 점수 없이 고르면 badNoScore, 가장 높지 않은 안 → badNotTop, 약점을 비우면 badWeak.
// 조작 ㄷ: 비슷한 카드 묶기(groupOk).
// 그리기 호출(걷는 동안): 표 판 1 + 막대 1 + 카드 셋 3 + 작은 카드 1 (+ 정적 묶음).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, Marker, el, btn, resultLine, levelRow, infoInto, setHook, slotView, canvasTex, B_COLOR, OK_GREEN, rng } from '../common';
import { BRIDGE, CONVERGE, STATIONS, UI, SYMBOL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { css } from '../../../../../musk/kit/text';
import { frame, box, fitText, Steps, instanced, setInst } from '../a/svkit';

const T = CONVERGE.exp;
const NC = CONVERGE.criteria.length; // 4
const NI = CONVERGE.ideas.length; // 3
const MAX_T = NC * CONVERGE.maxEach; // 20
/** 표 판 자리·크기·기울기(지역) */
const MPOS: [number, number, number] = [-0.5, 0.25, 0.0];
const MW = 1.45;
const MH = 0.95;
const TILT = 0.5;
const PW = 1024;
const PH = 672;
/** 막대·카드·묶음 상자(지역) */
const BAR_X = [0.56, 0.84, 1.12];
const BAR_Z = -0.45;
const BAR_H = 0.6;
const CARD_Z = -0.12;
const TRAY_Z = 0.58;
const IDEA_COL = [0xe08a3c, 0x3f95d6, 0xc85a86];
/** 작은 카드 열두 장의 묶음(0·1·2 — 줄·손잡이·다른 것, 글은 보이지 않는 상징) */
const GROUP = [0, 1, 2, 2, 2, 0, 0, 1, 0, 2, 1, 0];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, c.M.glowB);
  const M = c.M;
  // ── 정적: 표 판 받침, 막대 바닥판, 묶음 상자 ──
  f.st.add(box(M.woodDark, [MW - 0.08, 0.46, 0.04], [MPOS[0], 0.23, -0.4]));
  f.st.add(box(M.woodDark, [MW - 0.08, 0.03, 0.06], [MPOS[0], 0.015, 0.42]));
  f.st.add(box(M.plastic, [0.86, 0.02, 0.2], [0.84, 0.01, BAR_Z]));
  for (const x of BAR_X) {
    f.st.add(box(M.card, [0.24, 0.012, 0.16], [x, 0.006, TRAY_Z]));
    f.st.add(box(M.card, [0.24, 0.05, 0.012], [x, 0.025, TRAY_Z - 0.08]), box(M.card, [0.24, 0.05, 0.012], [x, 0.025, TRAY_Z + 0.08]));
  }

  // ── 상태(그림판이 읽는다) ──
  const scores: number[][] = Array.from({ length: NI }, () => new Array(NC).fill(-1) as number[]);
  let book = false;
  let chosen = -1;
  let done = false;
  const totals = (): number[] => (book ? [...CONVERGE.bookTotals] : scores.map((r) => r.reduce((a, v) => a + Math.max(0, v), 0)));
  const anyScore = (): boolean => book || scores.some((r) => r.some((v) => v >= 0));
  const allScored = (): boolean => book || scores.every((r) => r.every((v) => v >= 0));
  const topIdx = (): number => {
    if (!anyScore()) return -1;
    const tt = totals();
    const m = Math.max(...tt);
    return tt.indexOf(m);
  };

  // ── 표 판(그림판) ──
  const mg = new THREE.Group();
  mg.position.set(...MPOS);
  mg.rotation.x = -Math.PI / 2 + TILT;
  f.dy.add(mg);
  const colX = [0, 250, 404, 558, 712, 866, 1024];
  const rowY = [0, 120, 304, 488, 672];
  const board = new Board(PW, PH, MW, MH, (g, W) => {
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, W, PH);
    const top = topIdx();
    const tt = totals();
    // 머리 줄
    g.fillStyle = css(B_COLOR);
    g.fillRect(0, 0, W, rowY[1]!);
    g.fillStyle = '#ffffff';
    for (let k = 0; k < NC; k++) fitText(g, CONVERGE.criteria[k]!, (colX[k + 1]! + colX[k + 2]!) / 2, rowY[1]! / 2, 140, 100, 40, 2, 900);
    fitText(g, BRIDGE.board.sum,(colX[5]! + colX[6]!) / 2, rowY[1]! / 2, 140, 100, 56, 1, 900);
    for (let i = 0; i < NI; i++) {
      const y0 = rowY[i + 1]!;
      const y1 = rowY[i + 2]!;
      if (i === chosen) {
        g.fillStyle = 'rgba(63,191,106,0.28)';
        g.fillRect(0, y0, W, y1 - y0);
      } else if (i === top) {
        g.fillStyle = 'rgba(255,200,80,0.28)';
        g.fillRect(0, y0, W, y1 - y0);
      }
      g.fillStyle = css(IDEA_COL[i]!);
      g.fillRect(0, y0 + 10, 16, y1 - y0 - 20);
      g.fillStyle = '#20160c';
      fitText(g, CONVERGE.ideas[i]!, colX[1]! / 2 + 8, (y0 + y1) / 2, 230, 160, 44, 2, 900);
      for (let k = 0; k < NC; k++) {
        const v = book ? -1 : scores[i]![k]!;
        g.fillStyle = v >= 0 ? '#20160c' : '#b8ad98';
        fitText(g, v >= 0 ? String(v) : '·', (colX[k + 1]! + colX[k + 2]!) / 2, (y0 + y1) / 2, 130, 150, 92, 1, 900);
      }
      g.fillStyle = i === top ? '#8a4a00' : '#20160c';
      fitText(g, anyScore() ? String(tt[i]) : '·', (colX[5]! + colX[6]!) / 2, (y0 + y1) / 2, 140, 150, 96, 1, 900);
    }
    g.strokeStyle = 'rgba(60,50,40,0.45)';
    g.lineWidth = 4;
    for (const x of colX.slice(1, 6)) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, PH);
      g.stroke();
    }
    for (const y of rowY.slice(1, 4)) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
  });
  mg.add(board.mesh);
  const cellMarker = new Marker(0.16);

  // ── 합계 막대 셋 ──
  const barMat = c.P.get('sv:conv:bar', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }));
  const barGeo = new THREE.BoxGeometry(0.16, 1, 0.12);
  barGeo.translate(0, 0.5, 0);
  const bars = instanced(barGeo, barMat, NI, [0.84, 0.35, BAR_Z, 0.6]);
  bars.name = 'sv:conv:bars';
  IDEA_COL.forEach((col, i) => bars.setColorAt(i, new THREE.Color(col)));
  f.dy.add(bars);
  const barK = [0, 0, 0];

  // ── 아이디어 카드 셋(한 그림 텍스처를 나눠 씀) ──
  const atlas = canvasTex(512, 576, (g) => {
    for (let i = 0; i < NI; i++) {
      const y = i * 192;
      g.fillStyle = '#fbf8f0';
      g.fillRect(0, y, 512, 192);
      g.fillStyle = css(IDEA_COL[i]!);
      g.fillRect(0, y, 512, 30);
      g.fillStyle = '#20160c';
      fitText(g, CONVERGE.ideas[i]!, 256, y + 112, 480, 150, 76, 2, 900);
    }
  });
  const cardMat = new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false });
  const ideaCards = BAR_X.map((x, i) => {
    const geo = new THREE.PlaneGeometry(0.26, 0.0975);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / NI);
    const m = new THREE.Mesh(geo, cardMat);
    m.position.set(x, 0.06, CARD_Z);
    m.rotation.x = -0.35;
    m.name = `sv:conv:card${i}`;
    f.dy.add(m);
    return m;
  });
  const cardZ = [0, 0, 0];

  // ── 작은 카드 열두 장(하이라이팅) ──
  const smallMat = c.P.get('sv:conv:small', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  const smalls = instanced(new THREE.BoxGeometry(0.075, 0.006, 0.05), smallMat, GROUP.length, [0.84, 0.05, TRAY_Z, 0.5]);
  smalls.name = 'sv:conv:smalls';
  const scatter: [number, number, number][] = [];
  const r = rng(11);
  for (let k = 0; k < GROUP.length; k++) {
    scatter.push([0.45 + r() * 0.8, 0.012 + k * 0.0005, 0.32 + r() * 0.12]);
    smalls.setColorAt(k, new THREE.Color([0xfbf8f0, 0xd6ecff, 0xffe2c0][GROUP[k]!]!));
  }
  f.dy.add(smalls);
  let groupK = 0;
  let grouping = false;

  // ── 이름표 ──
  f.tag(tags, CONVERGE.title, [0, 1.2, -0.5], B_COLOR);
  f.tag(tags, CONVERGE.labels.bars, [0.84, BAR_H + 0.22, BAR_Z], B_COLOR);
  f.tag(tags, CONVERGE.labels.cells, [-0.75, -0.12, 0.83], B_COLOR);
  f.tag(tags, CONVERGE.labels.group, [0.62, -0.12, 0.83], B_COLOR);

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let fast = 1;
  const steps = new Steps();
  let ui: {
    res: ReturnType<typeof resultLine>;
    tip: HTMLElement;
    sels: HTMLSelectElement[][];
    totalTd: HTMLElement[];
    helps: HTMLElement[];
    picks: HTMLButtonElement[];
    weakBox: HTMLElement;
    weak: HTMLTextAreaElement;
    bookB: HTMLButtonElement;
  } | null = null;

  const paint = (): void => {
    if (!ui) return;
    const tt = totals();
    ui.sels.forEach((row, i) =>
      row.forEach((sl, k) => {
        sl.value = book || scores[i]![k]! < 0 ? '' : String(scores[i]![k]);
        sl.disabled = book;
      })
    );
    ui.totalTd.forEach((td, i) => (td.textContent = anyScore() ? fill(T.total, { n: tt[i]! }) : ''));
    ui.helps.forEach((h) => (h.style.display = easy ? '' : 'none'));
    ui.picks.forEach((b, i) => b.classList.toggle('sv-on', i === chosen));
    ui.weakBox.style.display = chosen >= 0 ? '' : 'none';
    ui.bookB.classList.toggle('sv-on', book);
  };
  const changed = (): void => {
    if (chosen >= 0 || done) {
      chosen = -1;
      done = false;
    }
    cellMarker.hide();
    board.redraw();
    paint();
  };
  const setScore = (i: number, k: number, v: number): void => {
    if (book) {
      book = false;
    }
    scores[i]![k] = v;
    if (!done) ui?.res.set('', '');
    changed();
  };
  const loadBook = (): void => {
    book = true;
    ui?.res.set('info', T.bookLine);
    changed();
  };
  const pickIdea = (i: number): void => {
    if (!allScored()) {
      ui?.res.set('bad', T.badNoScore);
      cellMarker.at(mg, [0, 0, 0.03], 0);
      return;
    }
    const tt = totals();
    if (tt[i]! < Math.max(...tt)) {
      ui?.res.set('bad', T.badNotTop);
      chosen = -1;
      cellMarker.at(f.dy, [BAR_X[i]!, 0.16, CARD_Z + 0.05], 0);
      paint();
      return;
    }
    chosen = i;
    done = false;
    cellMarker.hide();
    ui?.res.set('info', T.weakHead);
    board.redraw();
    paint();
    ui?.weak.focus();
  };
  const weakDone = (): void => {
    if (chosen < 0) {
      ui?.res.set('bad', T.badNoScore);
      return;
    }
    if (!ui || !ui.weak.value.trim()) {
      ui?.res.set('bad', T.badWeak);
      return;
    }
    done = true;
    ui.res.set('ok', T.ok);
  };
  const groupCards = (): void => {
    if (groupK >= 1 || grouping) return;
    grouping = true;
  };
  const reset = (): void => {
    steps.cancel();
    demo = false;
    for (const row of scores) row.fill(-1);
    book = false;
    chosen = -1;
    done = false;
    groupK = 0;
    grouping = false;
    cellMarker.hide();
    if (ui) {
      ui.weak.value = '';
      ui.tip.textContent = '';
      ui.res.set('', '');
    }
    board.redraw();
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', UI.demo);
    steps.add(0.6, loadBook);
    steps.add(1.6, () => pickIdea(topIdx()));
    steps.add(0.8, () => {
      if (ui) ui.weak.value = T.weakPh.replace(/^예:\s*/, '');
    });
    steps.add(0.6, weakDone);
    steps.add(0.8, () => {
      groupCards();
      demo = false;
    });
  };

  const exp = new Exp({
    title: CONVERGE.title,
    line: CONVERGE.line,
    desc: CONVERGE.desc,
    view: slotView(s, f.top, 2.5, 1.5),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.body.appendChild(el('div', 'sv-sec', T.head));
      const table = el('table', 'sv-mx');
      const hr = el('tr');
      hr.appendChild(el('th'));
      const helps: HTMLElement[] = [];
      CONVERGE.criteria.forEach((cr, k) => {
        const th = el('th', '', cr);
        const h = el('div', 'sv-help', CONVERGE.criteriaHelp[k]);
        h.style.cssText = 'font-weight:700;font-size:10.5px;opacity:.75;margin-top:2px';
        helps.push(h);
        th.appendChild(h);
        hr.appendChild(th);
      });
      hr.appendChild(el('th', '', BRIDGE.board.sum));
      table.appendChild(hr);
      const sels: HTMLSelectElement[][] = [];
      const totalTd: HTMLElement[] = [];
      CONVERGE.ideas.forEach((name, i) => {
        const tr = el('tr');
        tr.appendChild(el('td', '', name));
        const row: HTMLSelectElement[] = [];
        for (let k = 0; k < NC; k++) {
          const td = el('td');
          const sl = el('select');
          sl.appendChild(new Option('·', ''));
          for (let v = 0; v <= CONVERGE.maxEach; v++) sl.appendChild(new Option(String(v), String(v)));
          sl.addEventListener('change', () => setScore(i, k, sl.value === '' ? -1 : Number(sl.value)));
          td.appendChild(sl);
          tr.appendChild(td);
          row.push(sl);
        }
        const tdT = el('td');
        tdT.style.fontWeight = '900';
        tr.appendChild(tdT);
        totalTd.push(tdT);
        sels.push(row);
        table.appendChild(tr);
      });
      p.body.appendChild(table);
      const bookB = btn(p.body, T.book, loadBook);
      p.body.appendChild(el('div', 'sv-sec', T.pick));
      const pr = el('div', 'sv-row');
      const picks = CONVERGE.ideas.map((name, i) => btn(pr, name, () => pickIdea(i)));
      p.body.appendChild(pr);
      const weakBox = el('div');
      weakBox.appendChild(el('div', 'sv-sec', T.weakHead));
      const weak = el('textarea', 'sv-in');
      weak.placeholder = T.weakPh;
      weakBox.appendChild(weak);
      btn(weakBox, T.weakDone, weakDone, true);
      p.body.appendChild(weakBox);
      const res = resultLine(p.body);
      p.body.appendChild(el('div', 'sv-sec', T.groupHead));
      btn(p.body, T.groupBtn, groupCards);
      const tip = el('p', 'sv-tip');
      p.body.appendChild(tip);
      const row = el('div', 'sv-row');
      btn(row, UI.demo, startDemo);
      btn(row, UI.reset, reset);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note', T.note + ' ');
      n.append(noteEl(SYMBOL));
      p.body.appendChild(n);
      ui = { res, tip, sels, totalTd, helps, picks, weakBox, weak, bookB };
      reset();
      setHook('__svB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[CONVERGE.id], B_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__svB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: CONVERGE.id, easy, demo, book, scores: scores.map((r) => [...r]), totals: totals(), top: topIdx(), chosen, done, grouped: groupK >= 1, bars: barK.map((v) => Math.round(v * 100) / 100), kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', tip: ui?.tip.textContent ?? '' }),
    score: (a: string) => {
      const [i, k, v] = String(a).split(',').map(Number);
      setScore(i!, k!, v!);
    },
    fillAll: (v: number) => {
      for (let i = 0; i < NI; i++) for (let k = 0; k < NC; k++) scores[i]![k] = Number(v) + (i === 1 ? 1 : 0) - (i === 2 && k < 2 ? 1 : 0);
      book = false;
      changed();
    },
    book: () => loadBook(),
    pick: (i: number) => pickIdea(i),
    weak: (t: string) => {
      if (ui) ui.weak.value = String(t ?? '');
    },
    weakDone: () => weakDone(),
    group: () => groupCards(),
    demo: () => startDemo(),
    reset: () => reset()
  };
  c.kit.station({ id: s.id, title: CONVERGE.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: CONVERGE.desc });

  const glowCol = new THREE.Color(OK_GREEN);
  const placeSmalls = (): void => {
    const cnt = [0, 0, 0];
    for (let k = 0; k < GROUP.length; k++) {
      const gi = GROUP[k]!;
      const n = cnt[gi]!++;
      const a = scatter[k]!;
      const b: [number, number, number] = [BAR_X[gi]!, 0.016 + n * 0.007, TRAY_Z];
      const e = groupK * groupK * (3 - 2 * groupK);
      const lift = Math.sin(groupK * Math.PI) * 0.12;
      setInst(smalls, k, [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + lift, a[2] + (b[2] - a[2]) * e], [0, (1 - e) * (k * 0.7), 0]);
    }
    smalls.instanceMatrix.needsUpdate = true;
  };
  placeSmalls();
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      steps.update(dt);
      cellMarker.update(t);
      const tt = totals();
      const top = topIdx();
      for (let i = 0; i < NI; i++) {
        const goal = anyScore() ? tt[i]! / MAX_T : 0;
        barK[i] = barK[i]! + (goal - barK[i]!) * Math.min(1, dt * 4);
        setInst(bars, i, [BAR_X[i]!, 0.02, BAR_Z], [0, 0, 0], [1, Math.max(0.002, barK[i]! * BAR_H), 1]);
        const front = i === chosen || (chosen < 0 && i === top) ? 1 : 0;
        cardZ[i] = cardZ[i]! + (front - cardZ[i]!) * Math.min(1, dt * 4);
        const m = ideaCards[i]!;
        m.position.z = CARD_Z + cardZ[i]! * 0.2;
        m.position.y = 0.06 + cardZ[i]! * 0.04 + (i === chosen ? 0.01 * Math.sin(t * 4) : 0);
      }
      bars.instanceMatrix.needsUpdate = true;
      if (chosen >= 0) {
        bars.setColorAt(chosen, new THREE.Color(IDEA_COL[chosen]!).lerp(glowCol, 0.3 + 0.3 * Math.sin(t * 4)));
        bars.instanceColor!.needsUpdate = true;
      } else {
        IDEA_COL.forEach((col, i) => bars.setColorAt(i, new THREE.Color(col)));
        bars.instanceColor!.needsUpdate = true;
      }
      if (grouping) {
        groupK = Math.min(1, groupK + dt * 1.4);
        placeSmalls();
        if (groupK >= 1) {
          grouping = false;
          if (ui) ui.tip.textContent = T.groupOk;
        }
      }
    },
    dispose() {
      setHook('__svB', null);
    }
  };
}
