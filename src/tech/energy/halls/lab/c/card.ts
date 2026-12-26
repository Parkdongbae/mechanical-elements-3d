// lab-card 「에너지 절약 카드 뉴스」 — 제목·그림 조각·한 줄 글로 카드를 만들어 게시판에 붙인다(EV2-026). 네 장까지.
// 실패: 그림 없음 / 빈 글 / 아끼는 양을 숫자로 적음(절약량은 말하지 않는다).
// 그리기 호출: 게시판 1 + 지금 만드는 카드 1.

import { Board, type Ctx, type Part, type TagBag, btn, el, plinthFor, C_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { Lab, type Seg, addRow, addStat, boxG, cylG, localGroup, pickSeg, rodG, worldOf } from '../kit';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { fitText, textInput } from '../write';

const D = EXP.card;
const T = STATIONS['lab-card'];
const MAX = 4;

interface News {
  title: number;
  pic: number;
  text: string;
}
/** 체험하지 않을 때 게시판에 걸린 보기 카드 */
const SAMPLE: News[] = D.holds.slice(0, 4).map((h, i) => ({ title: i % 2, pic: i, text: h.replace(/^예: /, '') }));

/** 그림 조각(글자 없음): 전등 · 창문 · 플러그 · 문 · 옷 · 계단 */
function picIcon(g: CanvasRenderingContext2D, i: number, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.lineWidth = 6;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#3a2c4a';
  const box = (a: number, b: number, w: number, h: number, col: string, q = 4): void => {
    g.fillStyle = col;
    roundRect(g, a, b, w, h, q);
    g.fill();
    g.stroke();
  };
  if (i === 0) {
    g.fillStyle = '#d5d8de';
    g.beginPath();
    g.arc(0, -10, 28, Math.PI * 0.75, Math.PI * 2.25);
    g.lineTo(11, 26);
    g.lineTo(-11, 26);
    g.closePath();
    g.fill();
    g.stroke();
    box(-11, 28, 22, 14, '#8d949b');
  } else if (i === 1) {
    box(-38, -40, 76, 80, '#bfe6ff');
    g.fillStyle = '#ffc93a';
    g.beginPath();
    g.arc(16, -18, 11, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(0, -40);
    g.lineTo(0, 40);
    g.moveTo(-38, 0);
    g.lineTo(38, 0);
    g.stroke();
  } else if (i === 2) {
    box(-20, -14, 40, 34, '#f0a35a', 8);
    g.beginPath();
    g.moveTo(-9, -14);
    g.lineTo(-9, -34);
    g.moveTo(9, -14);
    g.lineTo(9, -34);
    g.moveTo(0, 20);
    g.quadraticCurveTo(0, 44, 30, 40);
    g.stroke();
  } else if (i === 3) {
    box(-26, -42, 52, 84, '#b98452');
    g.fillStyle = '#ffd65a';
    g.beginPath();
    g.arc(14, 4, 5, 0, 7);
    g.fill();
  } else if (i === 4) {
    g.fillStyle = '#5aa6d8';
    g.beginPath();
    for (const [k, [a, b]] of [[-14, -36], [-44, -18], [-34, 4], [-22, -4], [-22, 40], [22, 40], [22, -4], [34, 4], [44, -18], [14, -36], [0, -26]].entries()) k ? g.lineTo(a!, b!) : g.moveTo(a!, b!);
    g.closePath();
    g.fill();
    g.stroke();
  } else {
    g.fillStyle = '#c9b8e6';
    g.beginPath();
    for (const [k, [a, b]] of [[-42, 38], [-42, 18], [-20, 18], [-20, -2], [2, -2], [2, -22], [24, -22], [24, -40], [42, -40], [42, 38]].entries()) k ? g.lineTo(a!, b!) : g.moveTo(a!, b!);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function drawNews(q: CanvasRenderingContext2D, n: News, x: number, y: number, w: number, h: number): void {
  q.save();
  q.translate(x, y);
  q.fillStyle = '#fffdf6';
  roundRect(q, 0, 0, w, h, 16);
  q.fill();
  q.fillStyle = n.title ? '#2f86c6' : '#c65a9a';
  roundRect(q, 0, 0, w, h * 0.2, 16);
  q.fill();
  q.fillRect(0, h * 0.1, w, h * 0.1);
  q.fillStyle = '#fff';
  fitText(q, D.titles[n.title]!, w / 2, 0, w - 24, h * 0.2, h * 0.115, 900);
  if (n.pic >= 0) picIcon(q, n.pic, w / 2, h * 0.41, h * 0.17);
  q.fillStyle = '#2a1f33';
  if (n.text) fitText(q, n.text, w / 2, h * 0.63, w - 30, h * 0.33, h * 0.105, 800);
  q.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.wood);

  /** 체험 중인가(그림판은 체험을 짓기 전에도 그려지므로 따로 둔다) */
  let on = false;
  let pinned: News[] = [];
  const now: News = { title: 0, pic: -1, text: '' };
  const board = new Board(1280, 860, 1.78, 1.196, (q, w, h) => {
    q.fillStyle = '#c79a62';
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#b78a54';
    for (let i = 0; i < 260; i++) q.fillRect((i * 137) % w, (i * 211) % h, 5, 3);
    q.fillStyle = '#4a2f14';
    q.font = `900 50px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(T.labels.board!, w / 2, 48);
    const list = on ? pinned : SAMPLE;
    for (let i = 0; i < MAX; i++) {
      const x = 40 + (i % 2) * 610;
      const y = 92 + Math.floor(i / 2) * 382;
      const n = list[i];
      if (!n) {
        q.strokeStyle = 'rgba(74,47,20,.45)';
        q.lineWidth = 5;
        q.setLineDash([16, 14]);
        roundRect(q, x, y, 590, 360, 16);
        q.stroke();
        q.setLineDash([]);
        continue;
      }
      drawNews(q, n, x, y, 590, 360);
      q.fillStyle = '#d8452f';
      q.beginPath();
      q.arc(x + 295, y + 6, 13, 0, 7);
      q.fill();
    }
  });
  board.mesh.position.set(-0.24, 0.8, -0.32);
  addStat(c, s, top, [boxG(1.88, 1.3, 0.04, -0.24, 0.8, -0.345), rodG([-0.95, 0, -0.42], [-0.95, 0.4, -0.38], 0.025, 12), rodG([0.47, 0, -0.42], [0.47, 0.4, -0.38], 0.025, 12), boxG(0.12, 0.03, 0.5, -0.95, 0.045, -0.42), boxG(0.12, 0.03, 0.5, 0.47, 0.045, -0.42)], M.woodDark);

  // 지금 만드는 카드(앞 오른쪽 받침에 비스듬히)
  const draft = new Board(590, 360, 0.84, 0.5125, (q, w, h) => {
    q.clearRect(0, 0, w, h);
    drawNews(q, on ? now : SAMPLE[1]!, 0, 0, w, h);
  });
  draft.mesh.position.set(0.72, 0.2, 0.42);
  draft.mesh.rotation.set(-0.85, 0, 0);
  addStat(c, s, top, [boxG(0.9, 0.024, 0.56).rotateX(Math.PI / 2 - 0.85).translate(0.72, 0.186, 0.408), boxG(0.9, 0.03, 0.06, 0.72, 0.045, 0.6)], M.white);
  // 색연필 셋과 풀
  const pen = (x: number, z: number, a: number) => cylG(0.013, 0.3, 'x', 0, 0, 0, 8).rotateY(a).translate(x, 0.045, z);
  addStat(c, s, top, [pen(-0.62, 0.42, 0.3)], M.plus);
  addStat(c, s, top, [pen(-0.56, 0.5, 0.15)], M.minus);
  addStat(c, s, top, [pen(-0.66, 0.34, 0.5)], M.tape);
  addStat(c, s, top, [cylG(0.04, 0.16, 'y', -0.2, 0.11, 0.46, 22)], M.paper);
  addStat(c, s, top, [cylG(0.042, 0.05, 'y', -0.2, 0.21, 0.46, 22)], M.glowC);
  g.add(board.mesh, draft.mesh);

  // ── 상태 ──
  let titleSeg: Seg | null = null;
  let bs: HTMLButtonElement[] = [];
  let input: HTMLInputElement | null = null;
  const paint = (): void => {
    titleSeg?.set(now.title);
    bs.forEach((b, i) => b.classList.toggle('sel', i === now.pic));
    if (input) input.placeholder = lab.easy && now.pic >= 0 ? D.holds[now.pic]! : D.hold;
    draft.redraw();
  };
  const init = (): void => {
    pinned = [];
    now.title = 0;
    now.pic = -1;
    now.text = '';
    if (input) input.value = '';
    board.redraw();
    paint();
  };
  const pin = (): void => {
    const v = (input?.value ?? '').trim();
    if (pinned.length >= MAX) return void lab.res?.set('bad', D.full);
    if (now.pic < 0) return void lab.res?.set('bad', D.noPic);
    if (!v) return void lab.res?.set('bad', D.empty);
    if (/\d|퍼센트|%/.test(v)) return void lab.res?.set('bad', D.num);
    now.text = v;
    pinned.push({ ...now });
    board.redraw();
    now.pic = -1;
    now.text = '';
    if (input) input.value = '';
    paint();
    lab.res?.set('ok', `${D.ok} ${pinned.length < MAX ? D.more : D.full}`);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [],
    view: { pos: W(0.05, 1.45, 2.6), target: W(0.05, 0.55, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      on = true;
      titleSeg = pickSeg(p, D.title, D.titles, 'title', (i) => (lab.user(), (now.title = i), paint()));
      p.body.appendChild(el('div', 'lw-sec', D.pic));
      const box = el('div', 'lw-grid');
      bs = D.pics.map((t, i) => btn(t, `pic${i}`, () => (lab.user(), (now.pic = i), paint()), ''));
      box.append(...bs);
      p.body.append(box, el('div', 'lw-sec', D.write));
      input = textInput('card', D.write, D.hold);
      input.addEventListener('input', () => {
        lab.user();
        lab.res?.set('', '');
        now.text = input?.value.trim() ?? '';
        draft.redraw();
      });
      p.body.appendChild(input);
      addRow(p, btn(D.pin, 'pin', () => (lab.user(), pin()), 'mk-btn mk-btn-primary'));
    },
    level: init,
    reset: init,
    demo: () => {
      lab.after(0.8, () => ((now.pic = 0), paint()));
      lab.after(2.2, () => {
        if (input) input.value = D.demoText;
        now.text = D.demoText;
        paint();
      });
      lab.after(4, () => (pin(), (lab.demoing = false)));
    },
    exit: () => {
      on = false;
      titleSeg = null;
      bs = [];
      input = null;
      board.redraw();
      draft.redraw();
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  return { update: (dt) => lab.tick(Math.min(dt, 0.1)), dispose: () => lab.dispose() };
}
