// standard-compare 「정하는 곳과 견줌, 생각해 보기」 — 넓은 받침 위 낮은 견줌 벽 네 장(그림판 Board).
// 벽 1 정하는 곳(곳 · 하는 일, 맞힌 줄에 표시) · 벽 2 그때 → 지금 세 칸(판정 19, 뒤집으면 바뀜) · 벽 3 표준과 적정 기술 표 · 벽 4 단위가 맞지 않으면(글만, 그림 없음).
// 체험 탭 여섯: ① 설명 카드 → 곳 카드 짝짓기 ② 카드 뒤집기 ③ 표 ④ 단위 글 ⑤ 문제 카드 두 칸 나누기 ⑥ 생각해 보기.
// 마크·로고 그림은 그리지 않는다(판정 1). 글은 data.ts 의 COMPARE 만 쓴다.

import * as THREE from 'three';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { noteEl } from '../../../../shared/note';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type View, focusFit, frame, frontView, Exp, infoInto, addStation, standPos, stationHook, tabRow, resultLine, row, el, box, Board, Marker, Timeline, collapseKeep, D_COLOR } from '../common';
import { COMPARE, STATIONS, TAILS, UI, fill } from '../data';
import type { Slot } from '../zone';

const PL = COMPARE.places;
const MT = COMPARE.match;
const SO = COMPARE.sort;
const CW = 1000; // 판 그림 폭(px)
const CH = 1200;
const BW = 0.6; // 판 폭(m)
const BH = 0.72;
const BY = 0.1 + BH / 2; // 판 가운데 높이(받침 윗면 위) — 윗변 0.82 m
const TILT = -0.08;
/** 설명 카드를 늘어놓는 차례(곳 카드와 같은 줄에 오지 않게) */
const DESC_ORDER = [3, 0, 5, 2, 6, 1, 4];

const F = (w: number, px: number): string => `${w} ${px}px ${FONT}`;

/** 낱말 단위 줄 바꿈(너무 긴 낱말은 글자 단위) */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? `${line} ${word}` : word;
    if (g.measureText(tryLine).width <= maxW) {
      line = tryLine;
      continue;
    }
    if (line) out.push(line);
    line = '';
    let w = word;
    while (g.measureText(w).width > maxW) {
      let k = w.length;
      while (k > 1 && g.measureText(w.slice(0, k)).width > maxW) k--;
      out.push(w.slice(0, k));
      w = w.slice(k);
    }
    line = w;
  }
  if (line) out.push(line);
  return out;
}

function lines(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number): number {
  for (const l of wrap(g, text, maxW)) {
    g.fillText(l, x, y);
    y += lh;
  }
  return y;
}

function head(g: CanvasRenderingContext2D, w: number, h: number, title: string): void {
  g.fillStyle = '#1c1a28';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#7d6bb8';
  g.fillRect(0, 0, w, 104);
  g.fillStyle = '#ffffff';
  g.font = F(900, 54);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(title, 40, 54);
  g.textBaseline = 'top';
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, COMPARE.title, COMPARE.part, 1.22);
  const g = f.g;
  const M = c.M;

  // ───── 체험 상태(판 그림도 이것을 읽는다) ─────
  const matched = new Set<number>();
  const flipped = [false, false, false];

  // ───── 벽 네 장 ─────
  const draw1 = (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    head(gg, w, h, COMPARE.tabs[0]!);
    const top = 130;
    const rh = (h - top - 20) / PL.length;
    PL.forEach((p, i) => {
      const y = top + i * rh;
      const ok = matched.has(i);
      gg.fillStyle = ok ? 'rgba(63,174,92,.32)' : i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.09)';
      roundRect(gg, 24, y + 4, w - 48, rh - 8, 14);
      gg.fill();
      gg.fillStyle = ok ? '#9be6b0' : '#d9cffc';
      gg.font = F(900, 40);
      gg.fillText(`${ok ? '✓ ' : ''}${p.name}`, 44, y + 16);
      gg.fillStyle = '#f2f0fa';
      gg.font = F(700, 32);
      lines(gg, p.card, 44, y + 72, w - 90, 38);
    });
  };
  const draw2 = (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    head(gg, w, h, COMPARE.tabs[1]!);
    const top = 130;
    const ch = (h - top - 90) / 3;
    COMPARE.then.forEach((t, i) => {
      const y = top + i * ch;
      const now = flipped[i];
      gg.fillStyle = now ? 'rgba(125,107,184,.34)' : 'rgba(255,255,255,.08)';
      roundRect(gg, 24, y + 6, w - 48, ch - 12, 16);
      gg.fill();
      gg.fillStyle = now ? '#ffd37a' : '#c9c2e6';
      gg.font = F(900, 36);
      gg.fillText(`${i + 1}  ${now ? COMPARE.nowLabel : COMPARE.thenLabel}`, 46, y + 22);
      gg.fillStyle = '#f2f0fa';
      gg.font = F(700, 33);
      lines(gg, now ? t.now : t.then, 46, y + 74, w - 92, 41);
    });
    gg.fillStyle = '#bdb6d8';
    gg.font = F(700, 30);
    gg.fillText(COMPARE.thenNote, 40, h - 66);
  };
  const draw3 = (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    head(gg, w, h, COMPARE.tabs[2]!);
    const tb = COMPARE.table;
    const x0 = 24;
    const c0 = 190;
    const cw = (w - 48 - c0) / 2;
    let y = 128;
    gg.fillStyle = 'rgba(125,107,184,.45)';
    gg.fillRect(x0, y, w - 48, 58);
    gg.fillStyle = '#ffffff';
    gg.font = F(900, 34);
    tb.head.forEach((t, i) => {
      if (i) gg.fillText(t, x0 + c0 + (i - 1) * cw + 16, y + 12);
    });
    y += 64;
    const rh = (h - y - 16) / tb.rows.length;
    tb.rows.forEach((r, i) => {
      gg.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.09)';
      gg.fillRect(x0, y, w - 48, rh - 6);
      gg.fillStyle = '#d9cffc';
      gg.font = F(900, 30);
      lines(gg, r[0]!, x0 + 12, y + 14, c0 - 24, 36);
      gg.fillStyle = '#f2f0fa';
      gg.font = F(700, 29);
      lines(gg, r[1]!, x0 + c0 + 16, y + 14, cw - 28, 36);
      lines(gg, r[2]!, x0 + c0 + cw + 16, y + 14, cw - 28, 36);
      y += rh;
    });
  };
  const draw4 = (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    head(gg, w, h, COMPARE.units.title);
    let y = 150;
    gg.font = F(700, 38);
    COMPARE.units.lines.forEach((t, i) => {
      gg.fillStyle = i === COMPARE.units.lines.length - 1 ? '#ffd37a' : '#f2f0fa';
      gg.font = F(i === COMPARE.units.lines.length - 1 ? 900 : 700, 38);
      y = lines(gg, t, 44, y, w - 88, 50) + 40;
    });
  };
  const xs = [-0.96, -0.32, 0.32, 0.96];
  const yaws = [0.2, 0, 0, -0.2];
  const zs = [-0.24, -0.3, -0.3, -0.24];
  const boards = [draw1, draw2, draw3, draw4].map((d, i) => {
    const w = new THREE.Group();
    w.position.set(xs[i]!, 0, zs[i]!);
    w.rotation.y = yaws[i]!;
    const panel = new THREE.Group();
    panel.position.y = BY;
    panel.rotation.x = TILT;
    w.add(panel);
    panel.add(box(M.frame, [BW + 0.04, BH + 0.04, 0.03], [0, 0, -0.018]));
    panel.add(box(c.M.glowD, [BW + 0.04, 0.012, 0.034], [0, -BH / 2 - 0.026, -0.016]));
    const b = new Board(CW, CH, BW, BH, d, 0.85);
    b.mesh.position.z = 0.0;
    panel.add(b.mesh);
    for (const sx of [-0.22, 0.22]) w.add(box(M.frame, [0.03, 0.12, 0.08], [sx, 0.06, -0.04]));
    g.add(w);
    return { w, panel, b };
  });
  // 판 묶음을 풀어 g 바로 아래로(정적 부품을 합치려고) — 판(Board)은 무늬가 있어 합쳐지지 않는다
  g.updateMatrixWorld(true);
  for (const { w, panel } of boards) {
    for (const o of [...panel.children]) g.attach(o);
    for (const o of [...w.children]) if (o !== panel) g.attach(o);
    w.removeFromParent();
  }
  // 바닥 가로대(벽판 아래)
  g.add(box(M.frame, [2.5, 0.02, 0.1], [0, 0.01, -0.28]));
  const keep = boards.map((x) => x.b.mesh);
  mergeStatic(g, keep); // 틀 재질은 무늬가 있어 collapseKeep 만으로는 열세 조각이 따로 그려진다
  collapseKeep(g, keep);
  const wall1 = boards[0]!.b;
  const wall2 = boards[1]!.b;

  // ───── 체험 ─────
  const marker = new Marker(0.035);
  const tl = new Timeline();
  let fast = 1;
  let demo = false;
  let easy = true;
  let tab = 0;
  let sel = -1;
  let sortSel = -1;
  let badPlace = -1;
  const placed = SO.cards.map(() => -1);
  const doneTab = COMPARE.tabs.map(() => false);
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement; tabs: ReturnType<typeof tabRow>; help: HTMLElement } | null = null;

  const markTab = (i: number): void => {
    doneTab[i] = true;
    ui?.tabs.done(i);
  };
  const rowY = (j: number): number => {
    const top = 130;
    const rh = (CH - top - 20) / PL.length;
    return BH / 2 - ((top + j * rh + rh / 2) / CH) * BH;
  };

  // ① 짝짓기
  const pickDesc = (i: number): void => {
    if (matched.has(i)) return;
    sel = i;
    badPlace = -1;
    render();
  };
  const pickPlace = (j: number): void => {
    if (matched.has(j)) return;
    if (sel < 0) {
      ui?.res.set('info', MT.how);
      return;
    }
    if (sel === j) {
      matched.add(j);
      sel = -1;
      badPlace = -1;
      marker.hide();
      wall1.redraw();
      if (matched.size === PL.length) {
        markTab(0);
        ui?.res.set('ok', MT.ok);
        demo = false;
      } else ui?.res.set('', '');
    } else {
      const ks = (a: number, b: number): boolean => (a === 1 && b === 2) || (a === 2 && b === 1);
      const why = ks(sel, j) ? MT.badKs : sel === 3 && j === 4 ? MT.badItu : fill(MT.bad, { 곳: PL[sel]!.name, 이야기: PL[sel]!.story });
      badPlace = j;
      marker.at(wall1.mesh, [-BW / 2 + 0.04, rowY(j), 0.01]);
      ui?.res.set('bad', why);
    }
    render();
  };
  // ② 뒤집기
  const flip = (i: number): void => {
    flipped[i] = !flipped[i];
    wall2.redraw();
    if (flipped.every(Boolean)) markTab(1);
    render();
  };
  // ⑤ 두 칸 나누기
  const pickCard = (i: number): void => {
    if (placed[i]! >= 0) return;
    sortSel = i;
    render();
  };
  const pickBin = (b: number): void => {
    if (sortSel < 0) {
      ui?.res.set('info', SO.how);
      return;
    }
    const cd = SO.cards[sortSel]!;
    if (cd.bin === b) {
      placed[sortSel] = b;
      sortSel = -1;
      if (placed.every((v) => v >= 0)) {
        markTab(4);
        ui?.res.set('ok', SO.ok);
      } else ui?.res.set('', '');
    } else {
      // 표준 칸에 「물이 멀어요」 → badWater, 다른 마을 문제 → badLocal, 표준 문제를 마을 칸에 → badStd
      ui?.res.set('bad', cd.bin === 0 ? SO.badStd : sortSel === 3 ? SO.badWater : SO.badLocal);
    }
    render();
  };

  // 벽 한 장을 똑바로 가까이 보는 시점(넓은 화면은 창이 오른쪽을 덮어 과녁을 오른쪽으로)
  let xc: ExperienceCtx | null = null;
  const base = frontView(f, 2.2, 1.05, 0.46);
  const wallView = (i: number): View => {
    const m = boards[i]!.b.mesh;
    m.updateWorldMatrix(true, false);
    const side = window.innerWidth / Math.max(1, window.innerHeight) >= 1.3 ? 0.22 : 0;
    const a = m.localToWorld(new THREE.Vector3(side, 0.04, 1.0));
    const b = m.localToWorld(new THREE.Vector3(side, -0.02, 0));
    return { pos: [a.x, a.y, a.z], target: [b.x, b.y, b.z] };
  };
  const setTab = (i: number): void => {
    if (xc) focusFit(xc, i < 4 ? wallView(i) : base, 0.8);
    tab = i;
    sel = -1;
    sortSel = -1;
    badPlace = -1;
    marker.hide();
    ui?.res.set('', '');
    ui?.tabs.buttons.forEach((b, k) => b.classList.toggle('on', k === i));
    if (i === 2 || i === 3 || i === 5) markTab(i);
    render();
  };

  const card = (parent: HTMLElement, text: string, sub: string, cls: string, onClick: () => void): HTMLButtonElement => {
    const b = el('button', cls, text);
    b.type = 'button';
    if (sub) b.appendChild(el('i', '', sub));
    b.addEventListener('click', onClick);
    parent.appendChild(b);
    return b;
  };

  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    ui.help.textContent = tab === 0 ? (easy ? MT.easy : MT.normal) : tab === 4 ? (easy ? SO.easy : SO.normal) : '';
    ui.help.style.display = tab === 0 || tab === 4 ? '' : 'none';
    if (tab === 0) {
      h.appendChild(el('p', 'mk-exp-note', MT.how));
      const grid = el('div', 'sc-cards');
      const left = el('div', 'col');
      const right = el('div', 'col');
      grid.append(left, right);
      for (const i of DESC_ORDER) card(left, PL[i]!.card, '', matched.has(i) ? 'done' : sel === i ? 'sel' : '', () => pickDesc(i));
      PL.forEach((p, j) => card(right, p.name, easy ? p.hint : '', matched.has(j) ? 'done' : badPlace === j ? 'bad' : '', () => pickPlace(j)));
      h.appendChild(grid);
      h.appendChild(el('div', 'sc-count', `${matched.size} / ${PL.length}`));
      const n = el('p', 'mk-exp-note', MT.note);
      h.appendChild(n);
    } else if (tab === 1) {
      COMPARE.then.forEach((t, i) => {
        const d = el('div', 'sc-card');
        d.style.cursor = 'default';
        d.style.marginBottom = '6px';
        d.appendChild(el('b', '', `${i + 1}  ${flipped[i] ? COMPARE.nowLabel : COMPARE.thenLabel}`));
        d.appendChild(el('div', '', flipped[i] ? t.now : t.then));
        const r = el('div', 'sc-row');
        const b = el('button', flipped[i] ? 'mk-btn sc-on' : 'mk-btn', COMPARE.flip);
        b.type = 'button';
        b.addEventListener('click', () => flip(i));
        r.appendChild(b);
        d.appendChild(r);
        h.appendChild(d);
      });
      h.appendChild(el('p', 'mk-exp-note', COMPARE.thenNote));
    } else if (tab === 2) {
      const tb = el('table', 'sc-table');
      const tr0 = el('tr');
      COMPARE.table.head.forEach((t) => tr0.appendChild(el('th', '', t)));
      tb.appendChild(tr0);
      COMPARE.table.rows.forEach((r) => {
        const tr = el('tr');
        r.forEach((t, k) => tr.appendChild(el(k ? 'td' : 'th', '', t)));
        tb.appendChild(tr);
      });
      h.appendChild(tb);
      const n = el('p', 'mk-exp-note');
      n.appendChild(noteEl(TAILS.derived));
      h.appendChild(n);
    } else if (tab === 3) {
      h.appendChild(el('div', 'sc-sec', COMPARE.units.title));
      COMPARE.units.lines.forEach((t) => h.appendChild(el('p', '', t)));
    } else if (tab === 4) {
      h.appendChild(el('p', 'mk-exp-note', SO.how));
      const grid = el('div', 'sc-cards');
      const left = el('div', 'col');
      const right = el('div', 'col');
      grid.append(left, right);
      SO.cards.forEach((cd, i) => {
        if (placed[i]! < 0) card(left, cd.text, '', sortSel === i ? 'sel' : '', () => pickCard(i));
      });
      SO.bins.forEach((bn, b) => {
        card(right, bn, easy ? SO.binHints[b]! : '', '', () => pickBin(b));
        SO.cards.forEach((cd, i) => {
          if (placed[i] === b) {
            const d = el('div', 'sc-card done', cd.text);
            right.appendChild(d);
          }
        });
      });
      h.appendChild(grid);
      h.appendChild(el('div', 'sc-count', `${placed.filter((v) => v >= 0).length} / ${SO.cards.length}`));
    } else {
      const ol = el('ol');
      ol.style.paddingLeft = '20px';
      COMPARE.think.forEach((q) => {
        const li = el('li', '', q);
        li.style.margin = '0 0 8px';
        li.style.lineHeight = '1.5';
        ol.appendChild(li);
      });
      h.appendChild(ol);
    }
  };

  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    matched.clear();
    flipped.fill(false);
    placed.fill(-1);
    doneTab.fill(false);
    ui?.tabs.buttons.forEach((_b, k) => ui?.tabs.done(k, false));
    wall1.redraw();
    wall2.redraw();
    setTab(0);
  };
  const startDemo = (): void => {
    tl.cancel();
    setTab(0);
    demo = true;
    ui?.res.set('info', COMPARE.demo);
    const i = DESC_ORDER.find((k) => !matched.has(k));
    if (i === undefined) return;
    tl.add(1.0, () => pickDesc(i));
    tl.add(1.2, () => {
      pickPlace(i);
      if (ui && ui.res.kind() !== 'ok') ui.res.set('info', COMPARE.demo);
    });
  };

  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    tab: (i: number) => setTab(i),
    match: (d: number, p: number) => {
      pickDesc(d);
      pickPlace(p);
    },
    flip,
    sort: (cd: number, b: number) => {
      pickCard(cd);
      pickBin(b);
    },
    demo: startDemo,
    reset: resetRun,
    state: () => ({
      id: s.id,
      tab,
      easy,
      demo,
      matched: [...matched].sort(),
      sel,
      flipped: [...flipped],
      placed: [...placed],
      done: [...doneTab],
      marker: marker.mesh.visible,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };

  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view: base,
    orbit: [0.8, 4.5],
    build: (x, p) => {
      xc = x;
      p.choices(UI.levels, (i) => {
        easy = i === 0;
        render();
      });
      const help = el('p', 'mk-exp-note');
      p.body.appendChild(help);
      const tabs = tabRow(p.body, COMPARE.tabs, (i) => setTab(i));
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      ui = { res, host, tabs, help };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      const n = el('p', 'mk-exp-note');
      n.appendChild(noteEl('simple'));
      p.body.appendChild(n);
      easy = true;
      resetRun();
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], D_COLOR),
    exit: () => {
      xc = null;
      resetRun();
      ui = null;
      stationHook(s.id, null);
    }
  });
  addStation(c, { id: s.id, title: COMPARE.title, pos: standPos(s, 1.05), exp, reach: 2.8, bubbleY: f.top + 1.25, verb: UI.try });

  return {
    update(dt0, t) {
      tl.update(Math.min(0.1, dt0) * fast);
      marker.update(t);
    },
    dispose() {
      exp.exit();
      stationHook(s.id, null);
    }
  };
}
