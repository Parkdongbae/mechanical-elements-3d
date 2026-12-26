// body-longevity — 이 관에서 본 기술 하나와 바라는 방향을 골라 제안 카드를 만든다. 정답·점수가 없고, 적은 글은 어디에도 보내거나 남기지 않는다(창을 닫으면 지워진다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, el, txt, D_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { css, roundRect } from '../../../../../musk/kit/text';
import { type Pt, Dots, Lab, Multi, addRow, boxG, cylG, frameG, paint, rodG, sphG, stage, tubeG } from '../kit';

const D = EXP.long;
const T = STATIONS['body-longevity'];
const PX = (i: number): number => -1.0 + i * 0.4;
const PZ = 0.5;

/** 너비에 맞춰 줄 나누기(빈칸에서, 긴 낱말은 글자에서) */
function wrap(q: CanvasRenderingContext2D, t: string, max: number, rows: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of t.split(' ')) {
    let rest = w;
    while (rest) {
      const add = line ? `${line} ${rest}` : rest;
      if (q.measureText(add).width <= max) {
        line = add;
        rest = '';
      } else if (line) {
        out.push(line);
        line = '';
      } else {
        let n = rest.length;
        while (n > 1 && q.measureText(rest.slice(0, n)).width > max) n--;
        out.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
    }
  }
  if (line) out.push(line);
  return out.slice(0, rows);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  let mine = '';
  let done = false;
  let ta: HTMLTextAreaElement | null = null;
  let more: HTMLElement | null = null;

  // ── 제안 카드 ──
  const board: Board = new Board(1400, 760, 1.66, 0.9, (q, w, h) => {
    q.fillStyle = css(D_COLOR);
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fbf8ff';
    roundRect(q, 14, 14, w - 28, h - 28, 22);
    q.fill();
    txt(q, T.labels.card!, 50, 66, 50, css(D_COLOR), 'left', 900);
    if (done) txt(q, '✔', w - 74, 66, 56, '#2f9e62', 'center', 900);
    const rows = lab.on && !lab.easy ? 4 : 2;
    const val = [tech.list.map((i) => D.techs[i]!), wish.list.map((i) => D.wishes[i]!), care.list.map((i) => D.cares[i]!), mine ? [mine] : []];
    const H = (h - 200) / rows;
    for (let i = 0; i < rows; i++) {
      const y = 116 + i * H;
      q.fillStyle = i % 2 ? '#f1eafa' : '#e8ddf6';
      roundRect(q, 40, y, w - 80, H - 10, 14);
      q.fill();
      txt(q, D.slots[i]!, 64, y + (H - 10) / 2, 34, '#5b3a94', 'left', 900, 250);
      const t = val[i]!.join(' · ');
      const px = rows === 2 ? 44 : 34;
      txt(q, '', 0, 0, px);
      const L = t ? wrap(q, t, w - 420, rows === 2 ? 4 : 3) : [D.empty];
      const lh = Math.min(px * 1.25, (H - 14) / Math.max(1, L.length));
      L.forEach((r, k) => txt(q, r, 340, y + (H - 10) / 2 + (k - (L.length - 1) / 2) * lh, Math.min(px, lh), t ? '#241a33' : '#8d83a0', 'left', t ? 800 : 600, w - 400));
    }
    txt(q, D.ask, w / 2, h - 50, 32, '#5b3a94', 'center', 800, w - 100);
  });
  board.mesh.position.set(0, 0.68, -0.42);
  g.add(board.mesh);
  st.put(...frameG(0, 0.68, -0.42, 1.66, 0.9));

  // ── 이 관에서 본 기술 여섯(작은 모형) ──
  const x = PX;
  const y0 = 0.034;
  const pads = new Dots(g, cylG(0.17, 0.03, 'y', 0, 0, 0, 36), c.M.inst, 6);
  const ring = (r: number, t: number, X: number, y: number, z: number): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, 10, 36).translate(X, y, z);
  const drop = new THREE.LatheGeometry([[0, 0], [0.045, 0.02], [0.062, 0.06], [0.05, 0.1], [0.022, 0.15], [0, 0.19]].map(([a, b]) => new THREE.Vector2(a!, b!)), 28).translate(x(2), y0 + 0.02, PZ);
  const curl: Pt[] = [[x(0) - 0.02, y0 + 0.02, PZ + 0.05], [x(0) + 0.08, y0 + 0.015, PZ + 0.04], [x(0) + 0.07, y0 + 0.05, PZ - 0.03], [x(0), y0 + 0.09, PZ - 0.03]];
  st.put(
    // 청진기
    paint(0x35404c, tubeG(curl, 0.009, 40)),
    paint(0xaab5be, tubeG([curl[3]!, [x(0) - 0.05, y0 + 0.13, PZ - 0.03], [x(0) - 0.045, y0 + 0.2, PZ - 0.03]], 0.007, 16), tubeG([curl[3]!, [x(0) + 0.05, y0 + 0.13, PZ - 0.03], [x(0) + 0.045, y0 + 0.2, PZ - 0.03]], 0.007, 16), cylG(0.036, 0.016, 'y', x(0) - 0.04, y0 + 0.012, PZ + 0.06, 24)),
    // 영상: 고리와 몸 모형
    paint(0xdfe6ec, ring(0.085, 0.024, x(1), y0 + 0.11, PZ)),
    paint(0x8fb8e6, new THREE.CapsuleGeometry(0.028, 0.12, 6, 14).rotateX(Math.PI / 2).translate(x(1), y0 + 0.11, PZ)),
    // 피 방울(색 방울)
    paint(0xef9a86, drop),
    // 인공 신장: 막과 방울
    paint(0x8a5ab8, ...[-0.075, -0.025, 0.025, 0.075].map((q) => boxG(0.032, 0.014, 0.12, x(3) + q, y0 + 0.09, PZ))),
    paint(0x7f93a8, boxG(0.22, 0.012, 0.14, x(3), y0 + 0.006, PZ), boxG(0.012, 0.18, 0.14, x(3) - 0.105, y0 + 0.09, PZ), boxG(0.012, 0.18, 0.14, x(3) + 0.105, y0 + 0.09, PZ)),
    paint(0x3f78d0, sphG(0.026, x(3) - 0.05, y0 + 0.123, PZ), sphG(0.026, x(3) + 0.045, y0 + 0.123, PZ + 0.02)),
    paint(0xf08a30, sphG(0.012, x(3), y0 + 0.03, PZ + 0.02), sphG(0.012, x(3) + 0.05, y0 + 0.025, PZ + 0.04)),
    // 인공 장기: 두 관을 잇는 조각
    paint(0xe2875f, cylG(0.034, 0.07, 'x', x(4) - 0.085, y0 + 0.08, PZ, 20), cylG(0.034, 0.07, 'x', x(4) + 0.085, y0 + 0.08, PZ, 20)),
    paint(0x4a90d8, cylG(0.037, 0.1, 'x', x(4), y0 + 0.08, PZ, 20)),
    paint(0xaab7c4, boxG(0.02, 0.06, 0.02, x(4) - 0.085, y0 + 0.025, PZ), boxG(0.02, 0.06, 0.02, x(4) + 0.085, y0 + 0.025, PZ)),
    // 수술 로봇: 관절 팔
    paint(0xf2f5f7, rodG([x(5) - 0.07, y0 + 0.03, PZ], [x(5) - 0.03, y0 + 0.17, PZ], 0.015, 12), rodG([x(5) - 0.03, y0 + 0.17, PZ], [x(5) + 0.07, y0 + 0.12, PZ], 0.012, 12)),
    paint(0x4a86d8, cylG(0.04, 0.03, 'y', x(5) - 0.07, y0 + 0.015, PZ, 24), sphG(0.02, x(5) - 0.03, y0 + 0.17, PZ), sphG(0.016, x(5) + 0.07, y0 + 0.12, PZ)),
    paint(0x35404c, rodG([x(5) + 0.07, y0 + 0.12, PZ], [x(5) + 0.07, y0 + 0.04, PZ], 0.006, 8))
  );
  tg(T.labels.table!, 0, 0.03, 0.74);

  // ── 체험 ──
  const touch = (): void => {
    // 시범 도중에 글을 적기 시작하면 적은 것은 남긴다
    done = false;
    lab.user();
  };
  const redraw = (): void => board.redraw();
  const tech = new Multi(D.techs, touch, redraw, true);
  const wish = new Multi(D.wishes, touch, redraw);
  const care = new Multi(D.cares, touch, redraw);
  const finish = (): void => {
    if (tech.one < 0) return void lab.res?.set('info', D.noTech);
    if (!wish.list.length) return void lab.res?.set('info', D.noWish);
    if (!lab.easy && !care.list.length) return void lab.res?.set('info', D.noCare);
    if (!lab.easy && !mine) return void lab.res?.set('info', D.noMine);
    lab.demoing = false;
    done = true;
    redraw();
    lab.res?.set('ok', D.ok);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [D.note, 'simple'],
    view: { pos: W(0.1, 1.35, 2.75), target: W(0, 0.52, 0) },
    bubbleY: st.top + 1.55,
    controls: (p) => {
      tech.ui(p.body, D.techT, 'tech');
      wish.ui(p.body, D.wishT, 'wish');
      more = p.body.appendChild(el('div'));
      care.ui(more, D.careT, 'care');
      more.appendChild(el('div', 'bd-sec', D.mine));
      ta = el('textarea', 'bd-in');
      ta.maxLength = 50;
      ta.placeholder = D.ph;
      ta.dataset.k = 'line';
      ta.setAttribute('aria-label', D.mine);
      ta.addEventListener('input', () => {
        const v = ta?.value ?? '';
        touch();
        if (ta && ta.value !== v) ta.value = v;
        mine = v.trim();
        redraw();
      });
      more.append(ta, el('p', 'mk-exp-note', D.keep));
      addRow(p, btn(D.done, 'done', () => (touch(), finish()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      tech.clear();
      wish.clear();
      care.clear();
      mine = '';
      done = false;
      if (ta) ta.value = '';
      more?.classList.toggle('bd-hide', lab.easy);
      redraw();
    },
    demo: () => {
      lab.after(1, () => (tech.set(1, true), redraw()));
      lab.after(2.2, () => (wish.set(0, true), redraw()));
      lab.after(3.2, () => (wish.set(1, true), redraw()));
      if (lab.easy) return lab.after(4.6, finish);
      lab.after(4.4, () => (care.set(1, true), redraw()));
      lab.after(5.6, () => {
        mine = D.sample;
        if (ta) ta.value = mine;
        redraw();
      });
      lab.after(7, finish);
    },
    exit: () => {
      ta = null;
      more = null;
    }
  });
  board.redraw();

  return {
    update(dt) {
      lab.tick(Math.min(dt, 0.1));
      for (let i = 0; i < 6; i++) {
        pads.set(i, x(i), 0.017, PZ);
        pads.color(i, lab.on && tech.on[i] ? 0xf2c230 : 0xd9cfe8);
      }
      pads.flush();
    },
    dispose: () => lab.dispose()
  };
}
