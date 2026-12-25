// mass-compare 「그때 → 지금(견줌)」 — 뒤 벽 판에 세 줄 막대(쇠의 양 · 차 조립 시간 · 기관 부품), 앞에는 고른 줄의 작은 움직이는 모형.
// 막대는 같은 줄 안에서만 견준다. 모형도 한 줄 안에서는 같은 잣대(쇳덩이 1개 ≒ 35 kg, 걸리는 시간 비율 750:350 · 20:13:5).
// 모형 바닥 색 = 그 막대 색. 그리기 호출 2(판 한 장 + 상자 묶음). 글은 data.ts 의 COMPARE.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Timeline, Marker, Board, el, resultLine, levelRow, row, infoInto, setHook, addStatic, D_COLOR, ensureCss } from '../common';
import { COMPARE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { K, many, put, stage, notes, picks, viewAt } from '../b/base';

const T = COMPARE.exp;
const ROWS = COMPARE.rows;
const CW = 1536;
const CH = 700;
const BW = 2.46;
const BH = (BW * CH) / CW;
const BY = 0.52 + BH / 2;
const BZ = -0.56;
const BAR_COL = ['#b59a78', '#f09a3a', '#e66a4c'];
const BAR_HEX = [0xb59a78, 0xf09a3a, 0xe66a4c];
const NAME_Y = [42, 202, 362];
const FONT = '"Pretendard","Noto Sans KR",system-ui,sans-serif';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, COMPARE.title, D_COLOR, BY + BH / 2 + 0.13, c.M.glowD);
  const g = st.g;

  // 판 틀·다리(정적 묶음)
  const sg = new THREE.Group();
  sg.position.copy(g.position);
  sg.rotation.y = g.rotation.y;
  c.statics.add(sg);
  const fixed = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
    sg.add(addStatic(c, new THREE.BoxGeometry(w, h, d), c.M.frame, x, y, z));
  };
  fixed(BW + 0.06, BH + 0.06, 0.03, 0, BY, BZ);
  for (const x of [-1.0, 1.0]) fixed(0.06, BY - BH / 2, 0.06, x, (BY - BH / 2) / 2, BZ);

  // ── 상태 ──
  let easy = true;
  let sel = 0;
  let demo = false;
  let active = false;
  let fast = 1;
  let clock = 0;
  const shown = new Set<string>();
  const grow = ROWS.map((r) => r.bars.map(() => 1));
  const solved = [false, false, false];
  let wrong = -1;

  const board = new Board(
    CW,
    CH,
    BW,
    BH,
    (gg, w, h) => {
      gg.fillStyle = '#17150f';
      gg.fillRect(0, 0, w, h);
      gg.textBaseline = 'middle';
      ROWS.forEach((r, ri) => {
        const y = NAME_Y[ri]!;
        if (ri === sel) {
          gg.fillStyle = 'rgba(63,159,116,.22)';
          gg.fillRect(12, y - 30, w - 24, 60 + r.bars.length * 46);
        }
        gg.textAlign = 'left';
        gg.fillStyle = '#9fe0c0';
        gg.font = `900 38px ${FONT}`;
        gg.fillText(r.name, 36, y);
        const max = Math.max(...r.bars.map((b) => b.value));
        r.bars.forEach((b, bi) => {
          const by = y + 46 + bi * 45;
          gg.textAlign = 'right';
          gg.fillStyle = '#f4efe6';
          gg.font = `800 32px ${FONT}`;
          gg.fillText(b.label, 520, by);
          const len = (b.value / max) * 680 * grow[ri]![bi]!;
          gg.fillStyle = BAR_COL[bi]!;
          gg.fillRect(540, by - 17, Math.max(4, len), 34);
          gg.textAlign = 'left';
          gg.font = `900 34px ${FONT}`;
          gg.fillStyle = '#ffe2b8';
          gg.fillText(easy || shown.has(`${ri}:${bi}`) ? b.text : '？', 540 + len + 14, by);
        });
      });
      // 재료의 줄기
      gg.textAlign = 'left';
      gg.font = `800 32px ${FONT}`;
      let x = 36;
      COMPARE.chain.forEach((p, i) => {
        gg.fillStyle = '#f4efe6';
        gg.fillText(p, x, h - 40);
        x += gg.measureText(p).width + 20;
        if (i < COMPARE.chain.length - 1) {
          gg.fillStyle = '#3fbf88';
          gg.fillText('→', x, h - 40);
          x += 52;
        }
      });
    },
    0.85
  );
  board.mesh.position.set(0, BY, BZ + 0.017);
  g.add(board.mesh);

  // ── 앞 모형(상자 묶음 하나) ──
  const lit = c.P.get('ms:d:inst', () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.5 }));
  const inst = many(c, g, [new THREE.BoxGeometry(1, 1, 1)], 220, lit);
  const col = new THREE.Color();
  let n = 0;
  const bit = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rz = 0): void => {
    put(inst, n, x, y, z, { sx, sy, sz, rz });
    inst.setColorAt(n++, col.set(color));
  };
  /** 일꾼(발 y0) */
  const man = (x: number, z: number, lean = 0, y0 = 0.02): void => {
    bit(x - 0.018, y0 + 0.045, z, 0.026, 0.09, 0.03, K.steelDark);
    bit(x + 0.018, y0 + 0.045, z, 0.026, 0.09, 0.03, K.steelDark);
    bit(x, y0 + 0.135, z, 0.07, 0.09, 0.045, K.blue, lean);
    bit(x - lean * 0.07, y0 + 0.21, z, 0.048, 0.048, 0.048, K.skin);
    bit(x - lean * 0.08, y0 + 0.244, z, 0.062, 0.022, 0.062, K.yellow);
  };
  const car = (x: number, z: number, parts: number, y = 0.02): void => {
    bit(x, y + 0.045, z, 0.2, 0.02, 0.1, K.yellow);
    for (const dx of [-0.065, 0.065]) for (const dz of [-0.058, 0.058]) bit(x + dx, y + 0.028, z + dz, 0.046, 0.046, 0.018, K.black);
    if (parts > 0) bit(x + 0.06, y + 0.08, z, 0.05, 0.045, 0.06, K.copper);
    if (parts > 1) {
      bit(x - 0.015, y + 0.082, z, 0.11, 0.05, 0.11, K.red);
      bit(x - 0.035, y + 0.122, z, 0.07, 0.034, 0.1, 0xbfe0f2);
    }
  };
  const pad = (x: number, w: number, color: number): void => bit(x, 0.01, 0.16, w, 0.02, 0.6, color);

  const scene = (): void => {
    n = 0;
    const tm = clock;
    if (sel === 0) {
      // 퍼들법: 낮은 화로 + 긴 막대로 젓는 일꾼, 쇳덩이 1개
      pad(-0.66, 1.0, BAR_HEX[0]!);
      bit(-0.85, 0.1, 0.02, 0.28, 0.16, 0.26, 0x9a5a40);
      bit(-0.85, 0.19, 0.02, 0.3, 0.03, 0.28, 0x6b4030);
      bit(-0.72, 0.1, 0.02, 0.025, 0.08, 0.12, 0xff8a2a);
      bit(-0.97, 0.27, -0.03, 0.06, 0.16, 0.06, 0x6b4030);
      const push = 0.03 * Math.sin(tm * 4);
      man(-0.48 + push, 0.02, 0.25);
      bit(-0.6 + push, 0.13, 0.02, 0.26, 0.014, 0.014, K.chrome, -0.12);
      bit(-0.66, 0.05, 0.3, 0.075, 0.06, 0.075, 0x8a9096);
      // 베서머의 첫 시험 전로: 통 + 불꽃, 쇳덩이 10개(1개 ≒ 35 kg)
      pad(0.62, 1.1, BAR_HEX[1]!);
      for (const x of [0.33, 0.63]) bit(x, 0.14, 0.0, 0.035, 0.26, 0.06, K.blue);
      bit(0.48, 0.2, 0.0, 0.3, 0.02, 0.02, K.chrome);
      bit(0.48, 0.12, 0.0, 0.18, 0.04, 0.18, 0x50555b);
      bit(0.48, 0.19, 0.0, 0.22, 0.11, 0.22, 0x5c6268);
      bit(0.48, 0.275, 0.0, 0.16, 0.07, 0.16, 0x50555b);
      bit(0.48, 0.32, 0.0, 0.09, 0.025, 0.09, K.yellow);
      const h = 0.09 + 0.03 * Math.sin(tm * 17);
      bit(0.48, 0.335 + h / 2, 0.0, 0.05, h, 0.05, 0xffa030);
      bit(0.48 + 0.01 * Math.sin(tm * 11), 0.34 + h, 0.0, 0.025, 0.04, 0.025, 0xfff1c4);
      for (let i = 0; i < 10; i++) bit(0.7 + (i % 5) * 0.09, 0.05, 0.22 + Math.floor(i / 5) * 0.11, 0.075, 0.06, 0.075, 0x8a9096);
    } else if (sel === 1) {
      // 멈춘 자리: 한 대 둘레를 일꾼이 오가며 부품을 붙인다(한 대 7.5초)
      pad(-0.66, 1.0, BAR_HEX[0]!);
      const k0 = (tm % 7.5) / 7.5;
      car(-0.66, 0.15, Math.floor(k0 * 3));
      const walk = -0.66 + 0.34 * Math.sin(k0 * Math.PI * 6);
      man(walk, -0.02, 0);
      bit(-1.02, 0.07, -0.02, 0.16, 0.1, 0.1, K.wood);
      // 차대 줄: 차가 벨트를 타고 일꾼 앞으로(한 대 3.5초)
      pad(0.62, 1.1, BAR_HEX[1]!);
      bit(0.62, 0.035, 0.17, 1.04, 0.03, 0.16, K.black);
      for (let i = 0; i < 8; i++) bit(0.13 + ((i * 0.13 + tm * 0.085) % 1.0), 0.051, 0.17, 0.012, 0.004, 0.16, K.iron);
      const gap = 0.3;
      for (let i = 0; i < 3; i++) {
        const u = (tm / 3.5 + i / 3) % 1;
        const x = 0.62 - 0.4 + u * 3 * gap * 0.9;
        car(x, 0.17, Math.min(2, Math.floor(u * 3)), 0.035);
      }
      for (const x of [0.32, 0.6, 0.88]) man(x, -0.02, 0.06 * Math.sin(tm * 6 + x * 9));
    } else {
      // 기관 부품: 다 만든 부품이 앞에 쌓인다. 걸리는 시간 비율 20 : 13 : 5 (1분 = 0.2초)
      const per = [4, 2.6, 1];
      const cx = [-0.82, 0, 0.82];
      const window_ = 16; // 같은 시간 동안 만든 수를 견준다
      const tw = tm % window_;
      for (let k = 0; k < 3; k++) {
        const x = cx[k]!;
        pad(x, 0.74, BAR_HEX[k]!);
        bit(x, 0.1, 0.06, 0.6, 0.025, 0.11, k === 2 ? K.black : K.wood);
        for (const dx of [-0.27, 0.27]) bit(x + dx, 0.055, 0.06, 0.03, 0.07, 0.08, K.iron);
        const u = (tw / per[k]!) % 1;
        if (k === 0) {
          man(x, -0.09, 0.12 * Math.sin(tm * 8));
          bit(x, 0.14, 0.07, 0.07, 0.05, 0.06, K.copper);
        } else {
          for (let i = 0; i < 4; i++) man(x - 0.21 + i * 0.14, -0.09, 0.1 * Math.sin(tm * 8 + i * 2));
          if (k === 1) for (let i = 0; i < 4; i++) bit(x - 0.21 + i * 0.14, 0.135, 0.07, 0.05, 0.035, 0.045, K.copper);
          else {
            for (let i = 0; i < 6; i++) bit(x - 0.27 + ((i * 0.09 + tm * 0.09) % 0.54), 0.135, 0.07, 0.05, 0.035, 0.045, K.copper);
            for (let i = 0; i < 6; i++) bit(x - 0.27 + ((i * 0.09 + 0.045 + tm * 0.09) % 0.54), 0.114, 0.07, 0.008, 0.004, 0.11, K.steel);
          }
        }
        const made = Math.floor(tw / per[k]!);
        for (let i = 0; i < made; i++) bit(x - 0.21 + (i % 8) * 0.06, 0.04, 0.24 + Math.floor(i / 8) * 0.08, 0.042, 0.04, 0.055, 0xd08a50);
        bit(x - 0.27 + 0.54 * u, 0.028, 0.43, 0.02, 0.016, 0.02, 0xfff1c4);
      }
    }
    inst.count = n;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };

  // ── 조작 ──
  const tl = new Timeline();
  const marker = new Marker(0.07);
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement } | null = null;
  const regrow = (ri: number): void => {
    grow[ri]!.forEach((_, i) => (grow[ri]![i] = 0));
  };
  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    h.appendChild(el('p', 'ms-sec', T.pickRow));
    const pr = picks(
      h,
      ROWS.map((r) => r.name),
      (i) => !demo && selectRow(i)
    );
    pr.set(sel);
    pr.bs.forEach((b, i) => b.classList.toggle('good', solved[i]!));
    const list = el('div', 'ms-pick');
    ROWS[sel]!.bars.forEach((b, i) => {
      const open = easy || shown.has(`${sel}:${i}`);
      const bt = el('button', '', open ? fill(T.read, { 이름: b.label, 값: b.text }) : b.label);
      bt.type = 'button';
      bt.style.flexBasis = '100%';
      bt.style.borderLeft = `8px solid ${BAR_COL[i]}`;
      bt.addEventListener('click', () => !demo && read(i));
      list.appendChild(bt);
    });
    h.appendChild(list);
    const q = T.qs[sel]!;
    h.appendChild(el('p', 'ms-sec', T.prompt));
    h.appendChild(el('p', 'ms-count', q.q));
    const op = picks(h, [...q.opts], (i) => !demo && answer(i));
    op.bs.forEach((b, i) => {
      b.style.flexBasis = '100%';
      if (solved[sel] && i === q.answer) b.classList.add('good');
      if (wrong === i) b.classList.add('bad');
    });
  };
  const selectRow = (i: number): void => {
    sel = i;
    wrong = -1;
    clock = 0;
    marker.hide();
    regrow(i);
    ui?.res.set('', '');
    render();
  };
  const read = (i: number): void => {
    shown.add(`${sel}:${i}`);
    grow[sel]![i] = 0;
    const b = ROWS[sel]!.bars[i]!;
    ui?.res.set('info', fill(T.read, { 이름: b.label, 값: b.text }));
    board.redraw();
    render();
  };
  const answer = (i: number): void => {
    const q = T.qs[sel]!;
    if (i === q.answer) {
      solved[sel] = true;
      wrong = -1;
      marker.hide();
      const all = solved.every(Boolean);
      ui?.res.set('ok', all ? `${q.ok} ${T.okAll}` : q.ok);
      if (all) demo = false;
    } else {
      wrong = i;
      ROWS[sel]!.bars.forEach((_, k) => shown.add(`${sel}:${k}`));
      regrow(sel);
      // 판에서 그 줄 이름 옆을 짚는다
      marker.at(g, [-BW / 2 + 0.05, BY + BH / 2 - (NAME_Y[sel]! / CH) * BH, BZ + 0.04]);
      ui?.res.set('bad', q.why);
    }
    render();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    shown.clear();
    solved.fill(false);
    wrong = -1;
    sel = 0;
    clock = 0;
    marker.hide();
    regrow(0);
    ui?.res.set('', '');
    board.redraw();
    render();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    [0, 1, 2].forEach((i) => {
      tl.add(i ? 2.2 : 0.2, () => selectRow(i));
      ROWS[i]!.bars.forEach((_, k) => tl.add(0.7, () => read(k)));
      tl.add(1.2, () => answer(T.qs[i]!.answer));
    });
  };

  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: STATIONS[COMPARE.id].desc,
    view: viewAt(st, 0, 0.66, 2.7, 0.75),
    orbit: [1.2, 4.8],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'simple', 'size');
      ui = { res, host };
      reset();
      setHook('__msCompare', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[COMPARE.id], D_COLOR),
    exit: () => {
      easy = true;
      reset();
      active = false;
      ui = null;
      setHook('__msCompare', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ easy, sel, demo, solved: [...solved], shown: [...shown], kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: COMPARE.id, title: COMPARE.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + BY + BH / 2 + 0.4, experience: exp, desc: STATIONS[COMPARE.id].desc });
  scene();

  return {
    update(dt0, now) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(now);
      clock += dt0;
      // 들어가 보지 않을 때는 줄을 돌려 가며 보여 준다
      if (!active && clock > 12) {
        sel = (sel + 1) % 3;
        clock = 0;
        regrow(sel);
      }
      let moving = false;
      for (const r of grow)
        r.forEach((v, i) => {
          if (v < 1) {
            r[i] = Math.min(1, v + dt * 1.4);
            moving = true;
          }
        });
      if (moving) board.redraw();
      scene();
    },
    dispose() {
      setHook('__msCompare', null);
    }
  };
}
