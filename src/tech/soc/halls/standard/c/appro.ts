// standard-appro 「적정 기술이란」 — 둥근 받침 위에 비스듬히 세운 조건 다섯 칸 바퀴(상징 모형). 칸마다 작은 표시물(동전·벽돌과 통나무·손잡이·해·렌치와 톱니)이 있다.
// 칸을 누르거나 창의 단추로 고르면 그 칸이 솟고, 앞쪽 글판에 그 칸의 짧은 장면 글(APPRO.cells)이 뜬다.
// 체험 탭: 뜻 고르기(카드 넷) → 까닭 잇기(카드 셋을 차례대로) → 조건 바퀴 → 읽기 카드. 사람 모습은 두지 않는다. 글은 data.ts 의 APPRO·CONDITIONS.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import {
  type Ctx,
  type Part,
  TagBag,
  Board,
  Exp,
  Timeline,
  C_COLOR,
  frame,
  frontView,
  world,
  hangPhotos,
  addStation,
  standPos,
  stationHook,
  infoInto,
  levelRow,
  tabRow,
  resultLine,
  row,
  el,
  box,
  cyl,
  collapseKeep,
  rigid,
  pickOn,
  ease,
  focusFit
} from '../common';
import { APPRO, CONDITIONS, STATIONS, UI, TAILS } from '../data';
import type { Slot } from '../zone';

const T = APPRO.exp;
/** 바퀴 반지름·가운데·기울기(앞으로 숙임) */
const WR = 0.6;
const HUB = 0.15;
const WC: [number, number, number] = [0, 0.36, -0.12];
const TILT = 0.5;
/** 칸 가운데 각(앞에서 볼 때 0 = 앞쪽) — 정면에 칸 경계가 오도록 36° 돌림 */
const cellAng = (i: number): number => ((36 + i * 72) * Math.PI) / 180;
/** 까닭 카드를 보여 주는 차례(바른 차례는 0,1,2) */
const SHOW = [2, 0, 1];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, APPRO.title, APPRO.part, 1.3);
  const g = f.g;
  const M = c.M;

  // ── 받침 위 받침대와 바퀴 ──
  g.add(cyl(M.woodDark, 0.2, 0.03, [0, 0.015, WC[2]], 'y', 24));
  g.add(cyl(M.woodDark, 0.045, WC[1], [0, WC[1] / 2, WC[2]], 'y', 12));
  const W = new THREE.Group();
  W.position.set(...WC);
  W.rotation.x = TILT;
  g.add(W);
  W.add(cyl(M.wood, WR + 0.03, 0.04, [0, -0.02, 0], 'y', 40));
  W.add(cyl(M.clay, HUB, 0.1, [0, 0.05, 0], 'y', 24));
  W.add(cyl(M.clayDark, HUB * 0.55, 0.012, [0, 0.106, 0], 'y', 20));

  const cellMats = [M.yellow, M.clay, M.blue, M.orange, M.green];
  const cells: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    const a = cellAng(i);
    const sh = new THREE.Shape();
    const half = (34 * Math.PI) / 180;
    // 모양 판의 각 φ = θ − π/2 (rotateX(−π/2) 뒤 x = r sin θ, z = r cos θ)
    const p0 = a - half - Math.PI / 2;
    const p1 = a + half - Math.PI / 2;
    sh.absarc(0, 0, WR, p0, p1, false);
    sh.lineTo(Math.cos(p1) * (HUB + 0.02), Math.sin(p1) * (HUB + 0.02));
    sh.absarc(0, 0, HUB + 0.02, p1, p0, true);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    cg.add(new THREE.Mesh(geo, cellMats[i]!));
    const R = 0.4;
    icon(c, cg, i, Math.sin(a) * R, Math.cos(a) * R);
    W.add(cg);
    cells.push(cg);
  }
  rigid(cells);
  collapseKeep(W, cells);

  // ── 앞쪽 글판(비스듬히 눕힌 독서대 꼴) ──
  const lect = new THREE.Group();
  lect.position.set(0, 0.0, 0.8);
  g.add(lect);
  lect.add(box(M.woodDark, [0.04, 0.12, 0.04], [-0.36, 0.06, 0]), box(M.woodDark, [0.04, 0.12, 0.04], [0.36, 0.06, 0]));
  const brd = new Board(1024, 300, 0.86, 0.252, (gg, w, h) => drawBoard(gg, w, h, -1, false));
  brd.mesh.position.set(0, 0.15, 0.0);
  brd.mesh.rotation.x = -1.0;
  const back = box(M.woodDark, [0.9, 0.012, 0.27], [0, 0.145, -0.006]);
  back.rotation.x = -1.0 + Math.PI / 2;
  lect.add(back);
  lect.add(brd.mesh);
  collapseKeep(lect, [brd.mesh]);
  collapseKeep(g, [W, lect]);

  // ── 칸 이름표(부품 이름표는 작은 글씨 판 하나로) ──
  const small = new TagBag(0.065);
  const mw = new THREE.Matrix4().makeRotationX(TILT).setPosition(...WC);
  for (let i = 0; i < 5; i++) {
    const a = cellAng(i);
    const R = i === 2 ? 0.5 : 0.78;
    const v = new THREE.Vector3(Math.sin(a) * R, i === 2 ? 0.32 : 0.12, Math.cos(a) * R).applyMatrix4(mw);
    if (i === 0 || i === 4) v.y += 0.1;
    small.add(CONDITIONS[i]!, world(f, [v.x, v.y, v.z]), { yaw: s.yaw, color: C_COLOR });
  }
  small.flush(c.kit.root, 'sc:appro:tags');

  hangPhotos(c, s, { y: 2.38 });

  // ── 상태 ──
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let tab = 0;
  let defDone = false;
  let order = 0; // 바르게 이은 까닭 수
  let sel = -1;
  let wave = -1; // 성공 물결(초)
  let fast = 1;
  const lift = [0, 0, 0, 0, 0];
  let xc: ExperienceCtx | null = null;
  let unpick: (() => void) | null = null;
  type UiRefs = {
    res: ReturnType<typeof resultLine>;
    tabs: ReturnType<typeof tabRow>;
    secs: HTMLElement[];
    defBtns: HTMLButtonElement[];
    ordBtns: HTMLButtonElement[];
    chain: HTMLElement;
    cellBtns: HTMLButtonElement[];
  };
  let ui: UiRefs | null = null;
  const done = (): boolean => defDone && order >= 3;

  const paintBoard = (): void => brd.setDraw((gg, w, h) => drawBoard(gg, w, h, sel, done() && sel < 0));
  const paint = (): void => {
    if (!ui) return;
    ui.defBtns.forEach((b, i) => {
      b.classList.toggle('done', defDone && i === T.defRight);
      b.classList.toggle('sc-blink', easy && !defDone && i === T.defRight);
    });
    ui.ordBtns.forEach((b, k) => {
      const r = SHOW[k]!;
      b.classList.toggle('done', r < order);
      b.classList.toggle('sc-blink', easy && defDone && r === order && order < 3);
      const tagI = b.querySelector('i');
      if (tagI) tagI.textContent = r < order ? String(r + 1) : '';
    });
    ui.chain.innerHTML = '';
    for (let k = 0; k < order; k++) ui.chain.appendChild(el('li', '', T.reasonsFull[k]!));
    ui.chain.style.display = order ? '' : 'none';
    ui.cellBtns.forEach((b, i) => b.classList.toggle('sc-on', i === sel));
    ui.tabs.done(0, defDone);
    ui.tabs.done(1, order >= 3);
  };
  const showTab = (i: number): void => {
    tab = i;
    ui?.secs.forEach((d, k) => (d.style.display = k === i ? '' : 'none'));
    if (i === 1 && !defDone) ui?.res.set('info', T.defFirst);
    if (xc) focusFit(xc, i === 2 ? wheelView : view, 0.8);
  };
  const pickCell = (i: number): void => {
    sel = i;
    ui?.res.set('info', APPRO.cells[i]!);
    paintBoard();
    paint();
  };
  const pickDef = (i: number): void => {
    if (!ui || defDone) return;
    if (i !== T.defRight) {
      ui.defBtns[i]?.classList.add('bad');
      ui.res.set('bad', T.defBad);
      return;
    }
    defDone = true;
    ui.defBtns.forEach((b) => b.classList.remove('bad'));
    ui.res.set('info', T.defOk);
    paint();
    tl.add(demo ? 0.6 : 0.9, () => ui?.tabs.set(1));
  };
  const pickReason = (r: number): void => {
    if (!ui) return;
    if (!defDone) {
      ui.res.set('info', T.defFirst);
      return;
    }
    if (order >= 3 || r < order) return;
    const k = SHOW.indexOf(r);
    if (r !== order) {
      ui.ordBtns[k]?.classList.add('bad');
      ui.res.set('bad', order === 0 ? T.orderBad : T.orderBad2);
      return;
    }
    ui.ordBtns.forEach((b) => b.classList.remove('bad'));
    order++;
    paint();
    if (order >= 3) {
      demo = false;
      sel = -1;
      wave = 0;
      ui.res.set('ok', T.ok);
      paintBoard();
    } else ui.res.set('info', T.reasonsFull[order - 1]!);
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    defDone = false;
    order = 0;
    sel = -1;
    wave = -1;
    ui?.defBtns.forEach((b) => b.classList.remove('bad'));
    ui?.ordBtns.forEach((b) => b.classList.remove('bad'));
    paintBoard();
    paint();
    ui?.tabs.set(0);
    ui?.res.set('', '');
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(1.2, () => pickDef(T.defRight));
    tl.add(1.6, () => pickReason(0));
    tl.add(1.1, () => pickReason(1));
    tl.add(1.1, () => pickReason(2));
  };

  const view = frontView(f, 2.2, 1.35, 0.32);
  const wheelView = { pos: world(f, [0, 1.25, 1.6]), target: world(f, [0, 0.3, -0.05]) };
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    pickCell,
    state: () => ({ id: APPRO.id, easy, demo, tab, defDone, order, sel, ok: done(), lift: lift.map((v) => Math.round(v * 100) / 100), kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  const exp = new Exp({
    title: APPRO.title,
    line: APPRO.line,
    desc: APPRO.desc,
    view,
    orbit: [1.0, 4.5],
    note: T.note,
    build: (x, p) => {
      xc = x;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      const tabs = tabRow(p.body, T.tabs, (i) => showTab(i));
      // 뜻 고르기
      const sDef = el('div');
      const dc = el('div', 'sc-cards');
      const defBtns = T.defs.map((d, i) => {
        const b = el('button', '', d);
        b.type = 'button';
        b.addEventListener('click', () => pickDef(i));
        dc.appendChild(b);
        return b;
      });
      sDef.appendChild(dc);
      // 까닭 잇기
      const sOrd = el('div');
      const oc = el('div', 'sc-cards');
      const ordBtns = SHOW.map((r) => {
        const b = el('button', '', T.reasons[r]!);
        b.type = 'button';
        b.appendChild(el('i'));
        b.addEventListener('click', () => pickReason(r));
        oc.appendChild(b);
        return b;
      });
      const chain = el('ol', 'mk-exp-text');
      chain.style.margin = '4px 0';
      chain.style.paddingLeft = '20px';
      chain.style.fontSize = '13px';
      sOrd.append(oc, chain);
      // 조건 바퀴
      const sWheel = el('div');
      const gc = el('div', 'sc-grid2');
      const cellBtns = CONDITIONS.map((cn, i) => btn2(gc, cn, () => pickCell(i)));
      const tn = el('p', 'mk-exp-note');
      tn.appendChild(noteEl(TAILS.symbol));
      sWheel.append(gc, tn);
      // 읽기 카드
      const sRead = el('div');
      for (const r of APPRO.reading) sRead.appendChild(el('p', 'sc-tip', r));
      const secs = [sDef, sOrd, sWheel, sRead];
      for (const d of secs) p.body.appendChild(d);
      const res = resultLine(p.body);
      ui = { res, tabs, secs, defBtns, ordBtns, chain, cellBtns };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      reset();
      unpick = pickOn(c, cells, (h) => {
        let o: THREE.Object3D | null = h.object;
        while (o && !cells.includes(o as THREE.Group)) o = o.parent;
        const i = cells.indexOf(o as THREE.Group);
        if (i < 0) return;
        if (tab !== 2) ui?.tabs.set(2);
        pickCell(i);
      });
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], C_COLOR),
    exit: () => {
      tl.cancel();
      demo = false;
      unpick?.();
      unpick = null;
      ui = null;
      xc = null;
      sel = -1;
      wave = -1;
      paintBoard();
      stationHook(s.id, null);
    }
  });
  addStation(c, { id: s.id, title: APPRO.title, pos: standPos(s, 1.35), exp, reach: 2.6, bubbleY: f.top + 1.3, verb: STATIONS[s.id].verb ?? UI.try });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      if (wave >= 0) wave += dt;
      if (wave > 3.2) wave = -1;
      for (let i = 0; i < 5; i++) {
        let to = i === sel ? 1 : 0;
        if (wave >= 0) {
          const k = wave - i * 0.25;
          to = k > 0 && k < 1.4 ? Math.sin((k / 1.4) * Math.PI) : 0;
        }
        lift[i] = ease(lift[i]!, to, dt, 8);
        cells[i]!.position.y = lift[i]! * 0.09;
      }
      if (sel < 0 && wave < 0) W.rotation.z = Math.sin(t * 0.4) * 0.015;
    },
    dispose() {
      unpick?.();
      stationHook(s.id, null);
    }
  };
}

function btn2(parent: HTMLElement, label: string, f: () => void): HTMLButtonElement {
  const b = el('button', 'mk-btn', label);
  b.type = 'button';
  b.addEventListener('click', f);
  parent.appendChild(b);
  return b;
}

/** 칸마다 작은 표시물(칸 가운데 cx, cz · 칸 윗면 y 0.05) — 칸 묶음의 직속 자식으로 둔다(rigid 로 합침) */
function icon(c: Ctx, g: THREE.Group, i: number, cx: number, cz: number): void {
  const M = c.M;
  const y = 0.05;
  if (i === 0) {
    // 적은 비용: 쌓은 동전
    for (let k = 0; k < 3; k++) g.add(cyl(M.brass, 0.045, 0.014, [cx - 0.03, y + 0.008 + k * 0.016, cz], 'y', 18));
    for (let k = 0; k < 2; k++) g.add(cyl(M.brass, 0.045, 0.014, [cx + 0.06, y + 0.008 + k * 0.016, cz + 0.02], 'y', 18));
  } else if (i === 1) {
    // 그 지역의 재료: 흙벽돌과 통나무
    g.add(box(M.clayDark, [0.09, 0.035, 0.05], [cx - 0.04, y + 0.018, cz - 0.02]));
    g.add(box(M.clayDark, [0.09, 0.035, 0.05], [cx + 0.055, y + 0.018, cz - 0.02]));
    g.add(box(M.clayDark, [0.09, 0.035, 0.05], [cx + 0.008, y + 0.054, cz - 0.02]));
    g.add(cyl(M.wood, 0.022, 0.16, [cx, y + 0.022, cz + 0.06], 'x', 10));
  } else if (i === 2) {
    // 간단한 사용법: 손잡이 하나만 있는 꼭지
    g.add(cyl(M.gray, 0.05, 0.03, [cx, y + 0.015, cz], 'y', 18));
    g.add(cyl(M.steel, 0.01, 0.1, [cx, y + 0.08, cz], 'y', 8));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), M.red);
    knob.position.set(cx, y + 0.14, cz);
    g.add(knob);
  } else if (i === 3) {
    // 재생 가능한 에너지: 해와 햇살
    g.add(cyl(M.steel, 0.008, 0.08, [cx, y + 0.04, cz], 'y', 6));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), M.yellow);
    sun.position.set(cx, y + 0.12, cz);
    g.add(sun);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = box(M.yellow, [0.012, 0.03, 0.012], [cx + Math.cos(a) * 0.065, y + 0.12 + Math.sin(a) * 0.065, cz]);
      r.rotation.z = a - Math.PI / 2;
      g.add(r);
    }
  } else {
    // 쓰는 사람과 고치는 일: 렌치와 톱니
    const h = box(M.steel, [0.15, 0.016, 0.026], [cx - 0.01, y + 0.01, cz + 0.03]);
    h.rotation.y = 0.5;
    g.add(h);
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.01, 6, 14, Math.PI * 1.5), M.steel);
    head.rotation.x = -Math.PI / 2;
    head.position.set(cx + 0.055, y + 0.01, cz - 0.008);
    g.add(head);
    g.add(cyl(M.steelDark, 0.04, 0.02, [cx - 0.03, y + 0.012, cz - 0.05], 'y', 16));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const tth = box(M.steelDark, [0.018, 0.02, 0.018], [cx - 0.03 + Math.cos(a) * 0.046, y + 0.012, cz - 0.05 + Math.sin(a) * 0.046]);
      tth.rotation.y = -a;
      g.add(tth);
    }
  }
}

/** 앞 글판: 고른 칸이 없으면 다섯 조건, 고르면 그 칸의 장면 글, 다 이으면 성공 글 */
function drawBoard(g: CanvasRenderingContext2D, w: number, h: number, sel: number, ok: boolean): void {
  g.fillStyle = '#f6efe2';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c98a3c';
  g.fillRect(0, 0, w, 14);
  g.fillRect(0, h - 8, w, 8);
  g.textBaseline = 'top';
  g.fillStyle = '#2a2118';
  if (sel >= 0) {
    const full = APPRO.cells[sel]!;
    const cut = full.indexOf(':');
    const head = cut > 0 ? full.slice(0, cut) : CONDITIONS[sel]!;
    const body = cut > 0 ? full.slice(cut + 1).trim() : full;
    g.font = `900 64px ${FONT}`;
    g.fillText(head, 36, 34);
    g.font = `700 50px ${FONT}`;
    wrap(g, body, 36, 124, w - 72, 62, 3);
  } else if (ok) {
    g.font = `800 50px ${FONT}`;
    wrap(g, APPRO.exp.ok, 36, 40, w - 72, 64, 4);
  } else {
    g.font = `900 54px ${FONT}`;
    g.fillText(APPRO.part, 36, 32);
    g.font = `700 42px ${FONT}`;
    wrap(g, CONDITIONS.join(' · '), 36, 112, w - 72, 56, 3);
  }
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number): void {
  let line = '';
  let n = 0;
  for (const wd of text.split(' ')) {
    const t = line ? `${line} ${wd}` : wd;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, y + n * lh);
      n++;
      line = wd;
      if (n >= maxLines) return;
    } else line = t;
  }
  if (line && n < maxLines) g.fillText(line, x, y + n * lh);
}
