// smart-ai 「인공지능으로 작물 살피기」 — 잎 사진 카드에 이름표를 붙이고 익힌 뒤, 새 사진 셋을 가려내게 한다. 셋째는 흙이 묻은 고른 잎이라 틀릴 수 있다(FV-036, 정확도 숫자 없음).
// 가려내는 방법(단순하게): 붙인 이름표마다 「거뭇한 자리가 얼마나 있나」 의 평균을 내고, 새 사진을 가까운 쪽으로 — 그래서 이름표를 거꾸로 붙이면 거꾸로 나온다.
// 실패: 이름표가 적음 · 익히기 전에 새 사진 · 이름표를 잘못 붙임 · 흙 묻은 잎(사람이 다시 봐야 앎).
// 그리기 호출: 그림판 2(카드 · 새 사진) · 카메라 1 · 신호 점 1 · 등 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, el, photoWall, rng } from '../common';
import { EXP, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, addRow, backBoard, boardBg, boardBox, boardText, pBox, pCyl, pRod, pickSeg, stage } from '../kit';
import { fruitG, tomatoG } from '../models';

const D = EXP.ai;
const T = STATIONS['smart-ai'];
const L = T.labels;
/** 카드: k 무늬가 있는 잎인가, dark 거뭇한 자리의 정도, kind 그림(0 고름 · 1 점무늬 · 2 흙 · 3 그늘진 고른 잎 · 4 옅은 점무늬) */
interface Leaf {
  sick: boolean;
  dark: number;
  kind: number;
}
const CARDS: Leaf[] = [
  { sick: false, dark: 0.03, kind: 0 },
  { sick: true, dark: 0.75, kind: 1 },
  { sick: false, dark: 0.05, kind: 0 },
  { sick: true, dark: 0.85, kind: 1 },
  { sick: true, dark: 0.7, kind: 1 },
  { sick: false, dark: 0.02, kind: 0 },
  { sick: false, dark: 0.22, kind: 3 },
  { sick: true, dark: 0.48, kind: 4 }
];
const NEW: Leaf[] = [
  { sick: false, dark: 0.06, kind: 0 },
  { sick: true, dark: 0.78, kind: 1 },
  { sick: false, dark: 0.62, kind: 2 }
];

/** 잎 그림 한 장(가운데 x, y · 크기 s). big 이면 흙이 겉에 얹힌 것까지 자세히 */
function drawLeaf(q: CanvasRenderingContext2D, x: number, y: number, s: number, l: Leaf, seed: number, big = false): void {
  const r = rng(seed * 97 + 5);
  q.save();
  q.translate(x, y);
  q.rotate(-0.35);
  q.scale(s, s);
  const path = (): void => {
    q.beginPath();
    q.moveTo(0, 0.52);
    q.bezierCurveTo(-0.44, 0.34, -0.42, -0.2, 0, -0.52);
    q.bezierCurveTo(0.42, -0.2, 0.44, 0.34, 0, 0.52);
  };
  path();
  q.fillStyle = l.kind === 3 ? '#4d8a45' : l.sick ? '#86a848' : '#5fae52';
  q.fill();
  q.save();
  path();
  q.clip();
  q.strokeStyle = 'rgba(235,250,215,.7)';
  q.lineWidth = 0.022;
  q.beginPath();
  q.moveTo(0, 0.52);
  q.lineTo(0, -0.5);
  for (const v of [-0.28, -0.08, 0.12, 0.3]) for (const k of [-1, 1]) {
    q.moveTo(0, v + 0.08);
    q.lineTo(k * 0.34, v - 0.1);
  }
  q.stroke();
  if (l.kind === 3) {
    q.fillStyle = 'rgba(20,50,30,.35)';
    q.fillRect(-0.5, -0.6, 0.42, 1.2);
  }
  if (l.kind === 1 || l.kind === 4) {
    // 점무늬: 옅은 가운데와 짙은 테를 가진 동그라미
    const n = l.kind === 1 ? 15 : 8;
    for (let i = 0; i < n; i++) {
      const px = (r() - 0.5) * 0.6;
      const py = (r() - 0.5) * 0.8;
      const pr = 0.03 + r() * 0.025;
      q.fillStyle = '#4a2f1c';
      q.beginPath();
      q.arc(px, py, pr, 0, 7);
      q.fill();
      q.fillStyle = '#c9b48c';
      q.beginPath();
      q.arc(px, py, pr * 0.45, 0, 7);
      q.fill();
    }
  }
  if (l.kind === 2) {
    // 흙: 들쭉날쭉한 덩어리가 아래쪽에 몰려 있다
    for (let i = 0; i < 13; i++) {
      const px = (r() - 0.5) * 0.5;
      const py = 0.05 + r() * 0.34;
      const pr = 0.03 + r() * 0.035;
      q.fillStyle = i % 2 ? '#6b4a34' : '#7f5a3e';
      q.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const rr = pr * (0.7 + r() * 0.6);
        q.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
      }
      q.closePath();
      q.fill();
      if (big) {
        q.fillStyle = 'rgba(255,240,220,.35)';
        q.beginPath();
        q.arc(px - pr * 0.25, py - pr * 0.3, pr * 0.22, 0, 7);
        q.fill();
      }
    }
  }
  q.restore();
  q.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'smart-ai-leaf-spot', { lx: 0.1, y: 3.3, h: 1.0 });
  const g: THREE.BufferGeometry[] = [];
  // 토마토 화분(오른쪽) — 카메라가 본다
  g.push(pCyl(0xd98a5a, 0.13, 0.16, 'y', 1.02, 0.08, 0.05, 28, 0.1), pCyl(0x6b4a34, 0.115, 0.01, 'y', 1.02, 0.163, 0.05, 28), ...tomatoG(1.02, 0.165, 0.05, 0.44, 2), ...fruitG(0xe2402e, 0.032, 0.965, 0.36, 0.09), ...fruitG(0xe2402e, 0.03, 1.07, 0.46, 0.09), ...fruitG(0x9cc65a, 0.027, 0.98, 0.52, 0.07));
  // 카메라 받침
  g.push(pCyl(0x59666c, 0.08, 0.02, 'y', 0.66, 0.01, 0.3, 24), pRod(0x59666c, [0.66, 0.02, 0.3], [0.66, 0.3, 0.3], 0.012));
  // 익히는 상자
  g.push(pBox(0x8b5cd6, 0.34, 0.2, 0.22, 0.28, 0.1, 0.24), pBox(0xe9e2f8, 0.26, 0.1, 0.004, 0.28, 0.11, 0.352), pBox(0x59666c, 0.36, 0.02, 0.24, 0.28, 0.01, 0.24));
  g.push(pRod(0x59666c, [0.45, 0.02, 0.3], [0.62, 0.02, 0.3], 0.007), pRod(0x59666c, [0.11, 0.02, 0.24], [-0.14, 0.02, 0.14], 0.007));
  st.put(g, M.paint);
  const cam = st.mesh([pBox(0x22303a, 0.13, 0.08, 0.06), pCyl(0x59666c, 0.03, 0.05, 'z', 0, 0, 0.05, 20), pCyl(0x9fdbe2, 0.02, 0.052, 'z', 0, 0, 0.051, 20), pBox(0xf0b81e, 0.03, 0.02, 0.03, 0.03, 0.05, 0)], M.paint, 0.66, 0.34, 0.3);
  cam.rotation.y = Math.PI / 2 + 0.55;
  st.tg(L.cam!, 0.72, 0.06, 0.52);
  st.tg(L.plant!, 1.08, 0.06, 0.32);
  st.tg(L.cards!, -0.62, 0.05, 0.5);
  st.tg(L.fresh!, 0.48, 1.45, -0.6);
  const flow = new FlowDots([[[-0.14, 0.03, 0.14], [0.11, 0.03, 0.24]], [[0.62, 0.03, 0.3], [0.45, 0.03, 0.3]]] as Pt[][], 5, 0.016, M.signal, st.g, 0.3);
  const lamps = new LampSet([[0.28, 0.215, 0.24]], new THREE.SphereGeometry(0.022, 14, 10), st.g);

  /** 붙인 이름표: 0 없음 · 1 고른 잎 · 2 무늬 있는 잎 */
  let tagsOf = CARDS.map(() => 0);
  let n = 6;
  let learned = false;
  let mean = [0, 0];
  let shown = -1;
  let guess = 0;
  let checked = [false, false, false];
  let learning = 0;

  // 카드 판(비스듬히 누운 그림판): 넉 장씩 두 줄
  const cards = new Board(1180, 720, 1.18, 0.72, (q, w, h) => {
    q.fillStyle = '#e9f0ea';
    q.fillRect(0, 0, w, h);
    const cols = n === 6 ? 3 : 4;
    const cw = w / cols;
    const ch = h / 2;
    for (let i = 0; i < n; i++) {
      const x = (i % cols) * cw;
      const y = Math.floor(i / cols) * ch;
      boardBox(q, x + 14, y + 12, cw - 28, ch - 24, 18, '#ffffff', '#b9c9c0', 4);
      drawLeaf(q, x + cw / 2, y + 140, 230, CARDS[i]!, i + 1);
      boardText(q, fill(D.card, { 수: i + 1 }), x + 34, y + 46, 34, '#4a5a52');
      const k = tagsOf[i]!;
      boardBox(q, x + 28, y + ch - 92, cw - 56, 62, 12, k === 0 ? '#dde5e0' : k === 1 ? '#3f9a56' : '#b8662a');
      boardText(q, D.tags[k]!, x + cw / 2, y + ch - 60, 36, k === 0 ? '#5a6a62' : '#ffffff', 'center', cw - 70);
    }
  });
  cards.mesh.rotation.x = -1.0;
  cards.mesh.position.set(-0.64, 0.35, 0.05);
  st.g.add(cards.mesh);
  // 카드 판 받침(뒤판과 다리)
  const bk = pBox(0xb98a5a, 1.22, 0.76, 0.02, 0, 0, -0.014);
  bk.rotateX(-1.0);
  bk.translate(-0.64, 0.35, 0.05);
  st.put([bk, pBox(0x9a7046, 1.1, 0.6, 0.02, -0.64, 0.3, -0.26), pBox(0x9a7046, 1.1, 0.12, 0.02, -0.64, 0.06, 0.32)], M.paint);

  const board = backBoard(c, st, { pw: 900, ph: 620, w: 1.1, y: 1.0, x: 0.48 }, (q, w, h) => {
    boardBg(q, w, h);
    boardBox(q, 30, 40, 430, h - 80, 20, '#eef4ee');
    if (shown < 0) {
      boardText(q, D.fresh, 245, h / 2, 48, '#8a9a92', 'center');
      return;
    }
    drawLeaf(q, 245, h / 2, 430, NEW[shown]!, shown + 31, true);
    if (guess < 1) return;
    boardText(q, D.says.replace('{이름표}', D.tags[guess]!), 685, 210, 54, '#ffd65a', 'center', 400);
    if (checked[shown]) {
      boardBox(q, 500, 330, 370, 130, 18, '#2e7a50');
      boardText(q, NEW[shown]!.kind === 2 ? D.zoom : D.tags[NEW[shown]!.sick ? 2 : 1]!, 685, 396, 50, '#ffffff', 'center', 350);
    }
  });

  let grid: HTMLElement | null = null;
  let newSeg: Seg | null = null;
  let count: HTMLElement | null = null;
  const redraw = (): void => {
    cards.redraw();
    board.redraw();
  };
  const sync = (): void => {
    n = lab.easy ? 6 : 8;
    if (grid) {
      // 단추는 한 번만 짓고 글만 바꾼다(다시 지으면 누르고 있던 단추와 글쇠 초점을 잃는다)
      grid.className = lab.easy ? 'fs-grid' : 'fs-grid two';
      [...grid.children].forEach((q, i) => {
        const b = q as HTMLElement;
        b.style.display = i < n ? '' : 'none';
        b.textContent = `${fill(D.card, { 수: i + 1 })} · ${D.tags[tagsOf[i]!]}`;
        b.classList.toggle('sel', tagsOf[i]! > 0);
      });
    }
    newSeg?.set(shown);
    if (count) count.textContent = fill(D.count, { 수: checked.filter(Boolean).length });
    redraw();
  };
  const forget = (): void => {
    learned = false;
    shown = -1;
    guess = 0;
    checked = [false, false, false];
    learning = 0;
  };
  const turn = (i: number): void => {
    tagsOf[i] = (tagsOf[i]! + 1) % 3;
    forget();
    lab.res?.set('', '');
    sync();
  };
  const learn = (): void => {
    forget();
    const of = (k: number): number[] => CARDS.slice(0, n).flatMap((l, i) => (tagsOf[i] === k ? [l.dark] : []));
    const a = of(1);
    const b = of(2);
    if (a.length < 2 || b.length < 2) {
      lab.res?.set('bad', D.few);
      return sync();
    }
    const avg = (v: number[]): number => v.reduce((x, y) => x + y, 0) / v.length;
    mean = [avg(a), avg(b)];
    learned = true;
    learning = 2;
    lab.res?.set('info', fill(D.learned, { 수: a.length + b.length }));
    sync();
  };
  const wrongTag = (): boolean => CARDS.slice(0, n).some((l, i) => tagsOf[i]! > 0 && (tagsOf[i] === 2) !== l.sick);
  const show = (i: number): void => {
    if (!learned) {
      lab.res?.set('bad', D.first);
      return sync();
    }
    shown = i;
    const v = NEW[i]!.dark;
    guess = Math.abs(v - mean[0]!) <= Math.abs(v - mean[1]!) ? 1 : 2;
    learning = 1.2;
    lab.res?.set('info', fill(D.guess, { 이름표: D.tags[guess]! }));
    sync();
  };
  const check = (k: number): void => {
    if (shown < 0) return void lab.res?.set('bad', D.noGuess);
    const l = NEW[shown]!;
    const right = l.sick ? 2 : 1;
    if (k !== right) {
      lab.res?.set('bad', l.kind === 2 ? `${D.disagree} ${D.zoom}?` : D.disagree);
      return;
    }
    const byDemo = lab.demoing;
    checked[shown] = true;
    const all = checked.every(Boolean);
    if (l.kind === 2) lab.res?.set(guess === right ? 'info' : 'ok', guess === right ? D.dirtFixed : D.dirt);
    else if (guess !== right) lab.res?.set('bad', D.wrongTags);
    else lab.res?.set('ok', fill(D.agree, { 이름표: D.tags[right]! }));
    if (all && !byDemo && !wrongTag()) lab.res?.set('ok', `${lab.res.el.textContent} ${D.success}`);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note, UI.news],
    view: { pos: st.W(0, 1.5, 2.7), target: st.W(0, 0.55, 0) },
    bubbleY: st.top + 1.7,
    controls: (p) => {
      p.body.appendChild(el('div', 'fs-sec', D.cards));
      grid = el('div', 'fs-grid');
      grid.append(...CARDS.map((_, i) => btn('', `card${i}`, () => (lab.user(), turn(i)), '')));
      p.body.appendChild(grid);
      addRow(p.body, btn(D.learn, 'learn', () => (lab.user(), learn()), 'mk-btn mk-btn-primary'));
      newSeg = pickSeg(p, D.fresh, D.news, 'new', (i) => (lab.user(), show(i)), -1);
      p.body.appendChild(el('div', 'fs-sec', D.check));
      addRow(p.body, btn(D.checks[0]!, 'chk0', () => (lab.user(), check(1))), btn(D.checks[1]!, 'chk1', () => (lab.user(), check(2))));
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      tagsOf = CARDS.map(() => 0);
      forget();
      sync();
    },
    demo: () => {
      CARDS.slice(0, lab.easy ? 6 : 8).forEach((l, i) =>
        lab.after(0.5 + i * 0.35, () => {
          tagsOf[i] = l.sick ? 2 : 1;
          sync();
        })
      );
      lab.after(4, learn);
      lab.after(6.2, () => show(2));
      lab.after(9, () => {
        check(1);
        lab.demoing = false;
      });
    },
    exit: () => {
      grid = count = null;
      newSeg = null;
    }
  });

  let auto = 0;
  let step = -1;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        auto = (auto + d) % 15;
        const k = Math.floor(auto / 2.5);
        if (k !== step) {
          step = k;
          if (!tagsOf[0]) tagsOf = CARDS.map((l) => (l.sick ? 2 : 1));
          shown = Math.floor(k / 2);
          guess = shown === 0 ? 1 : 2;
          checked = [false, false, false].map((_, i) => i === shown && k % 2 === 1);
          learning = k % 2 ? 0 : 1.6;
          redraw();
        }
      } else step = -1;
      learning = Math.max(0, learning - d);
      flow.on[0] = learning > 0 && shown < 0;
      flow.on[1] = learning > 0 && shown >= 0;
      flow.update(d);
      lamps.set(0, learned || !lab.on ? (learning > 0 ? 0.5 + 0.5 * Math.sin(t * 9) : 1) : 0);
    },
    dispose: () => lab.dispose()
  };
}
