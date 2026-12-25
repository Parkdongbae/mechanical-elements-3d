// machine-compare 「그때 → 지금(견줌)」(작업자 d/) — 견줌 벽: 세 줄 막대(실 가닥 수 · 방직 공장 직기 · 재는 눈금)가 자라고, 줄마다 「무엇이 달라졌나」를 고른다.
// 값은 값 표 M2-002·010·018(가닥 수) · M2-093·095(직기) · M2-083·087(눈금) 채택만, 줄 안의 막대끼리만 견준다(줄마다 눈금이 다르다). 벽 아래에는 「힘의 줄기」와 다음 관 한 줄.
// 글은 data.ts 의 COMPARE · TEXT. 막대는 InstancedMesh 한 번으로 그린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Board, el, resultLine, levelRow, infoInto, setHook, collapseKeep, D_COLOR, ease } from '../common';
import { COMPARE, STATIONS, TEXT, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frameZ, viewOf, box, Timeline, row } from '../b/base';
import { ensureDCss } from './css';
import { isManuHallOpen } from '../../../registry';

const T = COMPARE.exp;
const BARS = COMPARE.bars;
const CW = 1792; // 판 그림 폭(px)
const CH = 932;
const BW = 2.5; // 판 폭(m)
const BH = 1.3;
const BY = 0.72; // 판 가운데 높이
const BZ = -0.42; // 판 z
const NAME_X = 560;
const BAR_X = 590;
const BAR_MAX = 940; // 한 줄 가장 긴 막대(px)
const ROW_Y = [110, 430, 640]; // 줄 제목 y(px)
const PITCH = 62;
const PX = BW / CW;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameZ(c, s, tags, COMPARE.title, undefined, 1.58, c.M.glowD, D_COLOR);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  body.add(box(M.woodDark, [2.5, 0.03, 1.5], [0, 0.015, 0]));
  // 판 틀과 다리
  body.add(box(M.iron, [BW + 0.08, 0.04, 0.06], [0, BY - BH / 2 - 0.02, BZ]), box(M.iron, [BW + 0.08, 0.04, 0.06], [0, BY + BH / 2 + 0.02, BZ]));
  body.add(box(M.iron, [0.04, BH + 0.08, 0.06], [-BW / 2 - 0.02, BY, BZ]), box(M.iron, [0.04, BH + 0.08, 0.06], [BW / 2 + 0.02, BY, BZ]));
  for (const x of [-1.0, 1.0]) body.add(box(M.iron, [0.06, BY - BH / 2, 0.3], [x, (BY - BH / 2) / 2 + 0.03, BZ + 0.06]));

  // 막대 위치(판 그림 px → 모형 m)
  interface Bar {
    row: number;
    i: number;
    y: number;
    len: number; // px
    val: number;
  }
  const bars: Bar[] = [];
  BARS.forEach((r, ri) => {
    const mx = Math.max(...r.items.map((it) => it[1]));
    r.items.forEach((it, i) => bars.push({ row: ri, i, y: ROW_Y[ri]! + 58 + i * PITCH, len: Math.max(14, (it[1] / mx) * BAR_MAX), val: it[1] }));
  });
  const px2x = (px: number): number => (px / CW - 0.5) * BW;
  const py2y = (py: number): number => BY + (0.5 - py / CH) * BH;

  // ── 판(글자 그림): 막대 이름·제목·값(읽은 것만)·힘의 줄기·다음 관 ──
  let readSet = new Set<number>();
  let easy = true;
  const drawBoard = (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    gg.fillStyle = '#17120f';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#c8604a';
    gg.fillRect(0, 0, w, 72);
    gg.fillStyle = '#fff4e8';
    gg.font = '900 50px "Pretendard","Noto Sans KR",system-ui,sans-serif';
    gg.textBaseline = 'middle';
    gg.textAlign = 'left';
    gg.fillText(COMPARE.title, 40, 38);
    BARS.forEach((r, ri) => {
      gg.fillStyle = '#ffd7a8';
      gg.font = '900 38px "Pretendard","Noto Sans KR",system-ui,sans-serif';
      gg.textAlign = 'left';
      gg.fillText(r.title, 40, ROW_Y[ri]!);
      gg.fillStyle = 'rgba(255,255,255,.14)';
      gg.fillRect(40, ROW_Y[ri]! + 22, w - 80, 2);
    });
    bars.forEach((b, k) => {
      const it = BARS[b.row]!.items[b.i]!;
      gg.fillStyle = '#f4efe6';
      gg.font = '800 32px "Pretendard","Noto Sans KR",system-ui,sans-serif';
      gg.textAlign = 'right';
      gg.fillText(it[0], NAME_X, b.y);
      if (easy || readSet.has(k)) {
        gg.textAlign = 'left';
        gg.fillStyle = '#ffd7a8';
        gg.font = '900 34px "Pretendard","Noto Sans KR",system-ui,sans-serif';
        gg.fillText(`${it[1]}${BARS[b.row]!.unit}`, BAR_X + b.len + 14, b.y);
      }
    });
    // 힘의 줄기(벽 3) + 다음 관
    gg.fillStyle = '#ffd7a8';
    gg.font = '900 34px "Pretendard","Noto Sans KR",system-ui,sans-serif';
    gg.textAlign = 'left';
    gg.fillText(T.wall3, 40, 850);
    gg.font = '800 32px "Pretendard","Noto Sans KR",system-ui,sans-serif';
    let x = 300;
    COMPARE.power.forEach((p, i) => {
      gg.fillStyle = '#f4efe6';
      gg.fillText(p, x, 850);
      x += gg.measureText(p).width + 18;
      if (i < COMPARE.power.length - 1) {
        gg.fillStyle = '#c8604a';
        gg.fillText('→', x, 850);
        x += 52;
      }
    });
    gg.fillStyle = '#ffb27a';
    gg.font = '800 30px "Pretendard","Noto Sans KR",system-ui,sans-serif';
    gg.fillText(`${isManuHallOpen('mass') ? TEXT.doorNext : TEXT.doorLobby} →`, 40, 896); // 다음 관이 닫혀 있으면 동쪽 문은 로비로
    gg.fillStyle = '#c8b8a4';
    gg.font = '700 28px "Pretendard","Noto Sans KR",system-ui,sans-serif';
    gg.fillText(COMPARE.powerMore, 400, 896);
  };
  const board = new Board(CW, CH, BW, BH, drawBoard, 0.8);
  board.mesh.position.set(0, BY, BZ + 0.031);
  body.add(board.mesh);

  // ── 막대(InstancedMesh 8개) ──
  const barGeo = new THREE.BoxGeometry(1, 1, 1);
  // 판과 같이 조명을 받지 않는 재질: 어두운 모드의 센 전시 조명에 막대 색(옛 것 갈색 · 새 것 주황·빨강)이 하얗게 바래던 것을 막는다
  const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const inst = new THREE.InstancedMesh(barGeo, barMat, bars.length);
  const colOld = new THREE.Color(0xb59a78);
  const colNew = [new THREE.Color(0xe66a4c), new THREE.Color(0xf09a3a), new THREE.Color(0xf2c14a), new THREE.Color(0xff5b3a)];
  bars.forEach((b, k) => {
    const n = BARS[b.row]!.items.length;
    inst.setColorAt(k, b.i === 0 ? colOld : n > 2 && b.i < n - 1 ? colNew[b.i]! : colNew[0]!);
  });
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  body.add(inst);
  const growK = bars.map(() => 1);
  const growTo = bars.map(() => 1);
  const pulse = bars.map(() => 0);
  const dummy = new THREE.Object3D();
  const setBars = (): void => {
    bars.forEach((b, k) => {
      const len = b.len * PX * growK[k]!;
      const h = 0.048 * (1 + pulse[k]! * 0.5);
      dummy.position.set(px2x(BAR_X) + len / 2, py2y(b.y), BZ + 0.031 + 0.018);
      dummy.scale.set(Math.max(0.004, len), h, 0.036 + pulse[k]! * 0.02);
      dummy.updateMatrix();
      inst.setMatrixAt(k, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  };
  setBars();
  collapseKeep(body, [board.mesh, inst]);

  // ── 체험 상태 ──
  const marker = new Marker(0.08);
  const tl = new Timeline();
  let demo = false;
  const isDemo = (): boolean => demo;
  let rowSel = 0;
  const done = [false, false, false];
  let picked = -1;
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement; tabs: { set(i: number): void } } | null = null;
  const barsOfRow = (r: number): number[] => bars.map((b, k) => (b.row === r ? k : -1)).filter((k) => k >= 0);
  const regrow = (r: number | -1): void => {
    bars.forEach((b, k) => {
      if (r < 0 || b.row === r) {
        growK[k] = 0;
        growTo[k] = 1;
      }
    });
  };
  const repaintBoard = (): void => {
    board.redraw();
  };
  const readBar = (k: number): void => {
    readSet.add(k);
    pulse[k] = 1;
    const b = bars[k]!;
    const it = BARS[b.row]!.items[b.i]!;
    ui?.res.set('info', fill(T.read, { 이름: it[0], 값: it[1], 단위: BARS[b.row]!.unit }));
    repaintBoard();
    render();
  };
  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    h.appendChild(el('div', 'mc-sec', BARS[rowSel]!.title));
    const list = el('div', 'mc-bars');
    barsOfRow(rowSel).forEach((k) => {
      const b = bars[k]!;
      const it = BARS[b.row]!.items[b.i]!;
      const btn = el('button', 'mc-bar');
      btn.type = 'button';
      const track = el('div', 'mc-track');
      const fi = el('i');
      const mx = Math.max(...BARS[b.row]!.items.map((q) => q[1]));
      fi.style.width = `${(it[1] / mx) * 100}%`;
      fi.style.background = b.i === 0 ? '#b59a78' : '#e66a4c';
      track.appendChild(fi);
      btn.append(el('span', '', it[0]), el('b', '', easy || readSet.has(k) ? `${it[1]} ${BARS[b.row]!.unit}` : '?'), track);
      btn.addEventListener('click', () => readBar(k));
      list.appendChild(btn);
    });
    h.appendChild(list);
    const q = T.qs[rowSel]!;
    h.appendChild(el('div', 'mc-ask', `${T.prompt} ${q.q}`));
    const opts = el('div', 'mc-opts');
    q.opts.forEach((o, i) => {
      const b = el('button', picked === i ? (i === q.answer ? 'right' : 'sel') : done[rowSel] && i === q.answer ? 'right' : '', o);
      b.type = 'button';
      b.addEventListener('click', () => answer(i));
      opts.appendChild(b);
    });
    h.appendChild(opts);
  };
  const answer = (i: number): void => {
    if (!ui) return;
    const q = T.qs[rowSel]!;
    picked = i;
    if (i === q.answer) {
      done[rowSel] = true;
      marker.hide();
      const all = done.every(Boolean);
      ui.res.set('ok', all ? `${q.ok} ${T.okAll}` : q.ok);
      if (all) demo = false;
    } else {
      const ks = barsOfRow(rowSel);
      const k = ks[ks.length - 1]!;
      marker.at(g, [px2x(BAR_X + bars[k]!.len), py2y(bars[k]!.y), BZ + 0.07], 0);
      ui.res.set('bad', q.why);
    }
    render();
  };
  const setRow = (r: number): void => {
    rowSel = r;
    picked = -1;
    marker.hide();
    ui?.tabs.set(r);
    regrow(r);
    render();
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    readSet = new Set();
    done.fill(false);
    picked = -1;
    rowSel = 0;
    marker.hide();
    ui?.tabs.set(0);
    ui?.res.set('', '');
    repaintBoard();
    regrow(-1);
    render();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    for (let r = 0; r < 3; r++) {
      tl.add(r === 0 ? 1.4 : 1.2, () => setRow(r));
      tl.add(1.2, () => readBar(barsOfRow(r)[barsOfRow(r).length - 1]!));
      tl.add(1.2, () => answer(T.qs[r]!.answer));
    }
  };

  const view = viewOf(f, 2.5, 1.55, 0.72, 0.0, 0.0);
  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        repaintBoard();
        render();
      });
      p.body.appendChild(el('div', 'mc-sec', T.pickRow));
      const tabs = p.choices(T.tabs, (i) => setRow(i), rowSel);
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      ui = { res, host, tabs };
      row(p.body, [
        [UI.demo, startDemo],
        [T.grow, () => regrow(-1)],
        [UI.reset, resetRun]
      ]);
      const pw = el('div', 'mc-wall');
      pw.appendChild(el('div', 'mc-sec', T.wall3));
      const flow = el('div', 'mc-flow');
      COMPARE.power.forEach((q, i) => {
        flow.appendChild(el('span', '', q));
        if (i < COMPARE.power.length - 1) flow.appendChild(el('em', '', '→'));
      });
      pw.appendChild(flow);
      pw.appendChild(el('p', 'mk-exp-note', COMPARE.powerMore));
      p.body.appendChild(pw);
      p.text(COMPARE.barNote, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcD', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[COMPARE.id], D_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      setHook('__mcD', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    row: setRow,
    read: readBar,
    answer,
    demo: startDemo,
    reset: resetRun,
    state: () => ({ id: COMPARE.id, demo: isDemo(), easy, row: rowSel, read: [...readSet], done: [...done], picked, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: COMPARE.id, title: COMPARE.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.7, experience: exp, desc: COMPARE.desc });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      let moved = false;
      bars.forEach((_b, k) => {
        const nv = ease(growK[k]!, growTo[k]!, dt0, 2.4);
        const np = ease(pulse[k]!, 0, dt0, 4);
        if (Math.abs(nv - growK[k]!) > 0.0004 || Math.abs(np - pulse[k]!) > 0.0004) moved = true;
        growK[k] = nv;
        pulse[k] = np;
      });
      if (moved) setBars();
    },
    dispose() {
      setHook('__mcD', null);
    }
  };
}
