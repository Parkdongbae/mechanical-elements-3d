// mass-quality 「많이 만들면 달라진 것과 품질 검사」 — 앞: 받침대에 나란히 놓인 막대 20개(왼쪽 끝을 뒤 막이에 맞춰 길이가 앞 끝에 보인다)와
// 옆으로 옮겨 가는 눈금 자. 뒤: 점 찍는 판(가운데 선 100, 위·아래 한계선 — 체험용). 판의 점은 바로 앞 막대와 같은 자리에 찍힌다.
// 선 안의 작은 흔들림은 그냥 두고, 선을 넘은 점만 원인을 찾는다. 글은 data.ts 의 QUALITY(M2-168~172, M2-180·181, R-10).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Timeline, Board, el, resultLine, reveal, levelRow, row, btn, infoInto, setHook, pickOn, C_COLOR, ensureCss } from '../common';
import { QUALITY, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, solid, many, put, stage, still, tagsTo, notes, picks, viewAt } from '../b/base';

const T = QUALITY.exp;
const L = QUALITY.labels;
/** 막대 길이 20개(mm, 체험용) */
const V = [100.4, 99.5, 100.9, 99.2, 100.1, 99.8, 100.6, 103.1, 99.4, 100.3, 101.1, 99.7, 100.0, 98.9, 100.5, 96.8, 99.6, 100.8, 99.3, 100.2];
const N = V.length;
const HI = 102;
const LO = 98;
const out = (i: number): boolean => V[i]! > HI || V[i]! < LO;
/** 막대 i 의 x */
const RX = (i: number): number => -0.9 + i * 0.095;
/** 판: 너비·높이·가운데 높이 */
const BW = 2.0;
const BH = 0.76;
const BC = 0.78;
/** 막대 받침 높이, 뒤 막이 z, 기준 길이 */
const TY = 0.22;
const Z0 = 0.06;
const rodLen = (v: number): number => 0.32 + (v - 100) * 0.022;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, QUALITY.title, C_COLOR, 1.42, c.M.glowC);
  if (QUALITY.part) tags.add(QUALITY.part, st.w([0, 1.29, -0.34]), { yaw: s.yaw, color: C_COLOR });
  const g = st.g;

  still(c, st, [
    // 막대 받침대(막대 밑 가로 받침 둘) + 뒤 막이
    bx(1.98, 0.03, 0.04, K.wood, 0, TY - 0.037, Z0 + 0.06),
    bx(1.98, 0.03, 0.04, K.wood, 0, TY - 0.037, Z0 + 0.24),
    ...[-0.96, 0, 0.96].flatMap((x) => [Z0 + 0.06, Z0 + 0.24].map((z) => bx(0.04, TY - 0.05, 0.04, K.iron, x, (TY - 0.05) / 2, z))),
    bx(1.98, 0.1, 0.03, K.steelDark, 0, TY, Z0 - 0.016),
    // 자가 미끄러지는 레일
    cy(0.012, 2.02, K.chrome, 0, TY + 0.07, Z0 - 0.04, 'x'),
    // 점 판 다리
    bx(0.05, BC - BH / 2, 0.05, K.iron, -0.9, (BC - BH / 2) / 2, -0.36),
    bx(0.05, BC - BH / 2, 0.05, K.iron, 0.9, (BC - BH / 2) / 2, -0.36),
    bx(BW + 0.06, BH + 0.06, 0.03, K.steelDark, 0, BC, -0.36)
  ]);

  const rods = many(c, g, [cy(0.024, 1, K.white, 0, 0, 0, 'z', 14)], N, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.4 }));
  // 눈금 자(레일에 얹힌 채 막대 위로 옮겨 간다) + 앞 끝을 짚는 턱
  const gauge = new THREE.Group();
  g.add(gauge);
  solid(c, gauge, [
    bx(0.05, 0.06, 0.05, K.red, 0, TY + 0.07, Z0 - 0.04),
    bx(0.022, 0.012, 0.52, K.yellow, 0, TY + 0.07, Z0 + 0.21),
    ...Array.from({ length: 13 }, (_, k) => bx(k % 4 ? 0.012 : 0.022, 0.003, 0.004, K.black, 0, TY + 0.078, Z0 + 0.04 + k * 0.035))
  ]);
  const jaw = solid(c, gauge, [bx(0.04, 0.09, 0.012, K.red, 0, TY + 0.03, 0)]);

  let easy = true;
  let shown = 0;
  let sel = -1;
  const solved: boolean[] = Array(N).fill(false);
  /** 점마다 고른 원인 후보 */
  const chosen: number[] = Array(N).fill(0);
  const noted = (i: number): string => fill(T.noted, { 원인: T.causes[chosen[i]!]! });
  const py = (v: number, h: number): number => h / 2 - ((v - 100) / 4.4) * (h / 2);
  const drawChart = (g2: CanvasRenderingContext2D, w: number, h: number, labels: boolean): void => {
    g2.fillStyle = '#f5f2ea';
    g2.fillRect(0, 0, w, h);
    const px = (i: number): number => (RX(i) / BW + 0.5) * w;
    const line = (v: number, color: string, dash: number[]): void => {
      g2.setLineDash(dash);
      g2.strokeStyle = color;
      g2.lineWidth = Math.max(2, h / 130);
      g2.beginPath();
      g2.moveTo(0, py(v, h));
      g2.lineTo(w, py(v, h));
      g2.stroke();
      g2.setLineDash([]);
    };
    line(100, '#2f7a4a', []);
    line(HI, '#c4492f', [w / 60, w / 90]);
    line(LO, '#c4492f', [w / 60, w / 90]);
    if (labels) {
      g2.font = `800 ${Math.round(h / 14)}px sans-serif`;
      // 점과 겹치지 않게 맨 위·맨 아래 빈 띠에 적는다
      g2.textAlign = 'left';
      g2.textBaseline = 'middle';
      g2.fillStyle = '#1f5c36';
      g2.fillText(`── ${L.center}`, w * 0.03, h * 0.07);
      g2.fillStyle = '#9a2c18';
      g2.fillText(`┄┄ ${L.limits}`, w * 0.62, h * 0.07);
    }
    g2.strokeStyle = 'rgba(30,34,40,0.45)';
    g2.lineWidth = Math.max(1.5, h / 220);
    g2.beginPath();
    for (let i = 0; i < shown; i++) {
      if (i) g2.lineTo(px(i), py(V[i]!, h));
      else g2.moveTo(px(i), py(V[i]!, h));
    }
    g2.stroke();
    for (let i = 0; i < shown; i++) {
      g2.fillStyle = solved[i] ? '#2f7a4a' : '#1d3f66';
      g2.beginPath();
      g2.arc(px(i), py(V[i]!, h), Math.max(5, w / 90), 0, Math.PI * 2);
      g2.fill();
      if (i === sel) {
        g2.strokeStyle = '#e8a400';
        g2.lineWidth = Math.max(3, w / 150);
        g2.beginPath();
        g2.arc(px(i), py(V[i]!, h), Math.max(10, w / 46), 0, Math.PI * 2);
        g2.stroke();
      }
    }
  };
  const board = new Board(1024, 390, BW, BH, (g2, w, h) => drawChart(g2, w, h, easy), 0.9);
  board.mesh.position.set(0, BC, -0.343);
  g.add(board.mesh);

  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.rods, -0.62, 0.11, 0.52],
      [L.ruler, 0.75, 0.11, 0.56],
      [L.chart, 0, BC - BH / 2 + 0.06, -0.3]
    ],
    C_COLOR
  );

  const tl = new Timeline();
  let fast = 1;
  let active = false;
  let demo = false;
  let finding = false;
  let gx = RX(0);
  let idle = 0;
  let cv: HTMLCanvasElement | null = null;
  let ui: { res: ReturnType<typeof resultLine>; cause: HTMLElement; count: HTMLElement; len: HTMLElement } | null = null;

  const redraw = (): void => {
    board.redraw();
    if (cv) drawChart(cv.getContext('2d')!, cv.width, cv.height, easy);
  };
  const paintUi = (): void => {
    redraw();
    if (!ui) return;
    ui.cause.style.display = finding ? '' : 'none';
    ui.len.textContent = sel >= 0 ? fill(T.len, { 번: sel + 1, 값: V[sel]!.toFixed(1) }) : '';
    ui.count.textContent = `${shown} / ${N}`;
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    finding = false;
    shown = 0;
    sel = -1;
    solved.fill(false);
    ui?.res.set('', '');
    paintUi();
  };
  /** 다 재고 넘은 점을 모두 처리했는지 */
  const check = (): boolean => {
    const ok = shown === N && V.every((_, i) => !out(i) || solved[i]);
    if (ok) ui?.res.set('ok', T.ok);
    return ok;
  };
  const measure = (): void => {
    if (shown >= N) {
      check();
      return;
    }
    sel = shown;
    shown++;
    finding = false;
    ui?.res.set('', '');
    check();
    paintUi();
  };
  const all = (): void => {
    shown = N;
    finding = false;
    ui?.res.set('', '');
    check();
    paintUi();
  };
  const select = (i: number): void => {
    if (demo || i < 0 || i >= shown) return;
    sel = i;
    finding = false;
    ui?.res.set('', '');
    paintUi();
  };
  const find = (): void => {
    if (sel < 0) {
      ui?.res.set('info', T.needPoint);
      return;
    }
    if (!out(sel)) {
      finding = false;
      ui?.res.set('bad', T.failInside);
    } else {
      finding = true;
      ui?.res.set('', '');
    }
    paintUi();
    if (finding && ui) reveal(ui.cause);
  };
  const leave = (): void => {
    if (sel < 0) {
      ui?.res.set('info', T.needPoint);
      return;
    }
    finding = false;
    if (out(sel) && !solved[sel]) ui?.res.set('bad', T.failLeave);
    else if (!check()) ui?.res.set('info', solved[sel] ? noted(sel) : T.failInside);
    paintUi();
  };
  const cause = (k: number): void => {
    if (!finding || sel < 0) return;
    solved[sel] = true;
    chosen[sel] = k;
    finding = false;
    if (!check()) ui?.res.set('info', noted(sel));
    paintUi();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    let extra = 0;
    for (let i = 0; i < N; i++) {
      tl.add(0.35 + extra, () => {
        sel = shown;
        shown++;
        paintUi();
      });
      extra = 0;
      if (out(i)) {
        tl.add(0.7, () => {
          finding = true;
          paintUi();
        });
        tl.add(1.6, () => {
          cause(V[i]! > HI ? 0 : 2);
          if (i < N - 1) ui?.res.set('info', T.demo);
        });
        extra = 0.6;
      }
    }
    tl.add(0.4, () => {
      demo = false;
      check();
      paintUi();
    });
  };

  const exp = new Exp({
    title: QUALITY.title,
    line: QUALITY.line,
    desc: QUALITY.desc,
    view: viewAt(st, 0, 0.55, 2.35, 0.6),
    orbit: [0.9, 4.5],
    build: (x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      reset();
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintUi();
      });
      p.text(T.how);
      const r1 = el('div', 'ms-row');
      p.body.appendChild(r1);
      btn(r1, T.measure, () => !demo && measure(), true);
      btn(r1, T.measureAll, () => !demo && all(), true);
      const count = el('div', 'ms-count');
      p.body.appendChild(count);
      cv = el('canvas', 'ms-cv');
      cv.width = 640;
      cv.height = 300;
      cv.style.cursor = 'pointer';
      cv.addEventListener('click', (e) => {
        const b = cv!.getBoundingClientRect();
        const xw = ((e.clientX - b.left) / b.width - 0.5) * BW;
        select(Math.round((xw - RX(0)) / 0.095));
      });
      p.body.appendChild(cv);
      const len = el('div', 'ms-count');
      p.body.appendChild(len);
      notes(p.body, 'exp'); // 막대 길이·한계선은 체험용(R-10)
      const r2 = el('div', 'ms-row');
      p.body.appendChild(r2);
      btn(r2, T.find, () => !demo && find());
      btn(r2, T.leave, () => !demo && leave());
      const causeRow = picks(p.body, T.causes, (k) => !demo && cause(k));
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'simple', 'size');
      ui = { res, cause: causeRow.el, count, len };
      paintUi();
      stopPick = pickOn(c, [board.mesh], (hit) => {
        if (hit.uv) select(Math.round(((hit.uv.x - 0.5) * BW - RX(0)) / 0.095));
      });
      void x;
      setHook('__msQuality', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[QUALITY.id], C_COLOR),
    exit: () => {
      active = false;
      stopPick?.();
      stopPick = null;
      cv = null;
      ui = null;
      easy = true;
      reset();
      setHook('__msQuality', null);
    }
  });
  let stopPick: (() => void) | null = null;
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ shown, sel, finding, solved: solved.map((v, i) => (v ? i + 1 : 0)).filter(Boolean), demo, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: QUALITY.id, title: QUALITY.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.65, experience: exp, desc: QUALITY.desc });

  const col = new THREE.Color();
  const step = (dt: number): void => {
    const target = sel >= 0 ? sel : 0;
    gx += (RX(target) - gx) * Math.min(1, dt * 9);
    gauge.position.x = gx;
    jaw.position.z = Z0 + rodLen(V[target]!) + 0.008;
    for (let i = 0; i < N; i++) {
      const l = rodLen(V[i]!);
      put(rods, i, RX(i), TY, Z0 + l / 2, { sx: 1, sy: 1, sz: l });
      col.set(solved[i] ? 0x49b46e : i === sel ? 0xf2bc2a : 0xb9c0c8);
      rods.setColorAt(i, col);
    }
    rods.instanceColor!.needsUpdate = true;
  };
  rods.setColorAt(0, col);
  step(0);

  return {
    update(dt0) {
      const dt = dt0 * fast;
      tl.update(dt);
      // 구경하는 동안: 하나씩 재어 점을 찍는다
      if (!active) {
        idle += dt;
        if (idle > 0.9) {
          idle = 0;
          if (shown >= N) reset();
          else measure();
        }
      }
      step(dt);
    },
    dispose() {
      stopPick?.();
      setHook('__msQuality', null);
    }
  };
}
