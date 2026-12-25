// steam-compare 「그때 → 지금(견줌)」 — 받침 위에 세운 견줌 벽 한 장.
//   윗줄: 리버풀–맨체스터 같은 길을 가는 데 걸린 시간(운하 배 약 12시간 · 마차 약 3시간 · 기차 1시간 46분) — 같은 눈금 막대 셋.
//   아랫줄: 우리나라 경인선(처음 문을 연 구간 약 33 km, 기차 1시간 30~40분쯤) — 따로 한 줄, 윗줄과 견주지 않는다(J-03).
// 체험: 막대가 자라는 연출 · 막대(벽 또는 창 단추)를 눌러 걸린 시간 읽기(쉬움은 값이 보이고, 보통은 눌러야 보인다) ·
//   「무엇이 달라졌나」 고르기. 「쓰임이 다름」·「힘의 줄기」 글은 창 안에 놓는다.
// 벽은 캔버스 판(Board 한 장 = 그리기 호출 1). 막대가 자라는 동안에만 다시 그린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { type Ctx, type Part, TagBag, Exp, Board, ensureCss, el, resultLine, levelRow, infoInto, light, boxPlinth, pickOn, D_COLOR, GAS } from '../common';
import { COMPARE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';

const W1 = COMPARE.wall1;
const X = COMPARE.exp;

const PW = 1536;
const PH = 720;
const BW = 1000; // 윗줄 막대 가장 긴 길이(px)
const BX = 240;
/** 막대 4개의 그림 자리(캔버스 px). 윗줄 셋 + 아랫줄 하나 */
const ROWS = [
  { y: 222, line: 0, k: 0 },
  { y: 296, line: 0, k: 1 },
  { y: 370, line: 0, k: 2 },
  { y: 552, line: 1, k: 0 }
];
const BAR_H = 50;
const COLORS = ['#6aa3c8', '#d6a84a', '#4fbf7a', '#4fbf7a'];
const OWN_MAX = 120; // 아랫줄 눈금의 끝(그 줄만의 눈금)

interface Bar {
  t: string;
  v: string;
  min: number;
  max: number;
  line: number;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [x0, z0] = s.pos;
  const H = 0.55;
  const zW = z0 + 0.5; // 벽 자리(보는 사람은 북쪽)
  boxPlinth(c, x0, zW, 1.7, 0.28, H, true, M.glowD);
  // 벽을 받치는 기둥 둘
  for (const sx of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.07), M.brassDark);
    post.position.set(x0 + sx, H + 0.95, zW + 0.04);
    c.statics.add(post);
  }
  const bars: Bar[] = ROWS.map((r) => {
    const b = W1.lines[r.line]!.bars[r.k]!;
    return { t: b.t, v: b.v, min: b.min, max: r.line === 0 ? 720 : OWN_MAX, line: r.line };
  });

  // 상태
  const st = { g0: 0, revealed: [false, false, false, false], sel: -1, growT: 0, growing: true, easy: true, inExp: false, demo: 0, demoT: 0, idle: 0 };
  const growOf = (i: number): number => {
    const k = Math.max(0, Math.min(1, (st.growT - i * 0.45) / 1.6));
    return 1 - Math.pow(1 - k, 3);
  };
  const showVal = (i: number): boolean => (st.inExp ? st.easy || st.revealed[i]! : true) && growOf(i) >= 0.99;

  const draw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#13181a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 8;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#f4f2ea';
    g.font = `900 64px ${FONT}`;
    g.fillText(W1.title, 56, 70);
    // 윗줄
    g.font = `800 34px ${FONT}`;
    g.fillStyle = '#d9d4c4';
    g.fillText(W1.lines[0]!.name, 56, 150);
    g.fillStyle = '#e8c15a';
    g.font = `800 30px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(X.sameScale, w - 56, 150);
    g.textAlign = 'left';
    // 아랫줄 틀
    g.strokeStyle = 'rgba(232,193,90,.55)';
    g.lineWidth = 3;
    g.strokeRect(40, 430, w - 80, 215);
    g.font = `800 34px ${FONT}`;
    g.fillStyle = '#d9d4c4';
    g.fillText(W1.lines[1]!.name, 56, 475);
    g.fillStyle = '#e8c15a';
    g.font = `800 30px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(X.ownScale, w - 56, 475);
    g.textAlign = 'left';
    // 막대
    bars.forEach((b, i) => {
      const r = ROWS[i]!;
      const len = (b.min / b.max) * BW * growOf(i);
      g.font = `900 38px ${FONT}`;
      g.fillStyle = '#f4f2ea';
      g.fillText(b.t, 64, r.y);
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.fillRect(BX, r.y - BAR_H / 2, BW, BAR_H);
      g.fillStyle = COLORS[i]!;
      g.fillRect(BX, r.y - BAR_H / 2, Math.max(2, len), BAR_H);
      if (st.sel === i) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 5;
        g.strokeRect(BX - 4, r.y - BAR_H / 2 - 4, BW + 8, BAR_H + 8);
      }
      if (showVal(i)) {
        g.fillStyle = '#ffffff';
        g.font = `900 36px ${FONT}`;
        g.fillText(b.v, BX + len + 16, r.y + 1);
      } else if (growOf(i) >= 0.99 && st.inExp) {
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.font = `800 28px ${FONT}`;
        g.fillText(X.hidden, BX + len + 16, r.y + 1);
      }
    });
    g.fillStyle = '#bdb8a8';
    g.font = `700 28px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(W1.note, w / 2, 685);
  };
  const board = new Board(PW, PH, 3.2, 1.5, draw, 0.6);
  board.mesh.position.set(x0, H + 1.25, zW - 0.05);
  board.mesh.rotation.y = Math.PI; // 앞면이 북쪽(보는 사람)을 본다
  c.kit.root.add(board.mesh);

  tags.add(COMPARE.title, [x0, H + 0.2, zW - 0.3], { yaw: s.yaw, color: D_COLOR });
  light(c, [x0, 5.6, z0 - 2.4], [x0, 0.4, zW - 0.6], { intensity: 90, angle: 0.3, lens: 'warm', color: GAS });

  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let barBtns: HTMLButtonElement[] = [];
  let askBox: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;

  const select = (i: number): void => {
    st.sel = i;
    st.revealed[i] = true;
    const b = bars[i]!;
    barBtns.forEach((e, k) => e.classList.toggle('is-on', k === i));
    if (tip) tip.textContent = `${i === 3 ? '경인선' : '리버풀–맨체스터'} · ${b.t}: ${b.v}`;
    board.redraw();
  };
  const regrow = (): void => {
    st.growT = 0;
    st.growing = true;
  };
  const resetAll = (): void => {
    st.revealed = [false, false, false, false];
    st.sel = -1;
    st.demo = 0;
    res?.set('', '');
    if (tip) tip.textContent = '';
    barBtns.forEach((e) => e.classList.remove('is-on'));
    regrow();
  };

  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view: { pos: [x0, H + 1.3, z0 - 3.0], target: [x0, H + 1.2, zW] },
    orbit: [1.8, 6],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      levelRow(p, W1.easy, W1.normal, (e) => {
        st.easy = e;
        resetAll();
      });
      p.text(W1.how);
      barBtns = [];
      const grid = el('div', 'st-grid2');
      bars.forEach((b, i) => {
        const btn = el('button', 'mk-btn', i === 3 ? `경인선 · ${b.t}` : b.t);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          st.demo = 0;
          select(i);
        });
        barBtns.push(btn);
        grid.appendChild(btn);
      });
      p.body.appendChild(grid);
      tip = el('div', 'st-tip');
      p.body.appendChild(tip);
      const row = el('div', 'st-row');
      const grow = el('button', 'mk-btn', X.grow);
      grow.type = 'button';
      grow.addEventListener('click', resetAll);
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        resetAll();
        st.demo = 1;
        st.demoT = 0;
        if (tip) tip.textContent = X.demoLine;
      });
      row.append(grow, demo);
      p.body.appendChild(row);
      // 무엇이 달라졌나
      p.body.appendChild(el('div', 'st-sec', X.askT));
      const ask = el('div', 'st-grid2');
      X.choices.forEach((t, i) => {
        const b = el('button', 'mk-btn', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (i === 0) res?.set('ok', X.success);
          else res?.set('bad', X.fail);
        });
        ask.appendChild(b);
      });
      p.body.appendChild(ask);
      askBox = ask;
      res = resultLine(p.body);
      // 쓰임이 다름 · 힘의 줄기(글)
      const w2 = COMPARE.wall2;
      p.body.appendChild(el('div', 'st-sec', w2.title));
      const list = el('div');
      list.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px;line-height:1.45;margin:2px 0 8px;';
      for (const [a, b] of w2.rows) {
        const ka = el('b', '', a);
        ka.style.cssText = 'white-space:nowrap;color:#e8c15a;';
        list.append(ka, el('span', '', b));
      }
      p.body.appendChild(list);
      const w3 = COMPARE.wall3;
      p.body.appendChild(el('div', 'st-sec', w3.title));
      const flow = el('div');
      flow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;font-size:13px;font-weight:800;margin:2px 0 4px;';
      w3.steps.forEach((t, i) => {
        if (i) flow.appendChild(el('span', '', '→'));
        const chip = el('span', '', t);
        chip.style.cssText = 'padding:4px 8px;border-radius:8px;background:rgba(232,193,90,.16);border:1px solid rgba(232,193,90,.5);';
        flow.appendChild(chip);
      });
      p.body.appendChild(flow);
      p.text(w3.door, 'mk-exp-note');
      st.inExp = true;
      st.easy = true;
      resetAll();
      // 벽을 직접 눌러도 된다
      stopPick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        const y = (1 - hit.uv.y) * PH;
        let best = -1;
        let bd = 999;
        ROWS.forEach((r, i) => {
          const d = Math.abs(y - r.y);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (best >= 0 && bd < 48) {
          st.demo = 0;
          select(best);
        }
      });
    },
    after: (_x, p) => infoInto(p, STATIONS[COMPARE.id], D_COLOR),
    exit: () => {
      st.inExp = false;
      st.demo = 0;
      st.sel = -1;
      stopPick?.();
      stopPick = null;
      res = null;
      tip = null;
      barBtns = [];
      askBox = null;
      regrow();
    }
  });
  const station = STATIONS[COMPARE.id];
  c.kit.station({ id: COMPARE.id, title: COMPARE.title, pos: [x0, z0 - 1.55], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: H + 1.9, experience: exp, desc: station.desc });
  void askBox;

  return {
    update(dt) {
      let dirty = false;
      if (st.growing) {
        st.growT += dt;
        dirty = true;
        if (st.growT > 0.45 * 3 + 1.8) st.growing = false;
      } else if (!st.inExp) {
        // 걷는 동안: 몇 초에 한 번 다시 자란다
        st.idle += dt;
        if (st.idle > 12) {
          st.idle = 0;
          regrow();
        }
      }
      if (st.demo > 0) {
        st.demoT += dt;
        const at = [3.4, 5.0, 6.6];
        for (let i = 0; i < 3; i++) {
          if (st.demoT > at[i]! && !st.revealed[i]) {
            select(i);
            dirty = true;
          }
        }
        // 세 막대를 다 읽은 뒤 「점점 줄었어요」를 골라 성공으로 끝낸다
        if (st.demoT > 7.6 && st.demoT - dt <= 7.6) res?.set('ok', X.success);
        if (st.demoT > 8.5) st.demo = 0;
      }
      if (dirty) board.redraw();
    },
    dispose() {
      exp.exit();
    }
  };
}
