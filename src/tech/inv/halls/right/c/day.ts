// right-day 「발명의 날 달력」 — 받침 뒤 이젤에 달력 판(왼쪽 옛 달력 4월, 오른쪽 양력 5월), 오른쪽 끝 측우기(돌 받침 + 원통), 앞쪽 비스듬한 연표 줄 판.
// ㄱ 옛 달력에서 양력으로: 날짜 단추를 누르면 「29일」 칸 조각이 옛 달력에서 양력 칸으로 날아가 앉는다. 19일이면 발명의 날.
// ㄴ 연표 세우기: 카드 다섯 장을 해 순서대로 골라 연표 줄에 놓는다. 1442를 1441보다 먼저 고르면 swapWrong, 그 밖의 앞지르기는 orderWrong.
// 글은 data.ts 의 DAY(N2-082~086, N1-152·154·157). 날짜 칸의 요일 배치는 그림을 위한 배치예요(해의 요일을 뜻하지 않음).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, Exp, Board, Timeline, el, resultLine, levelRow, tabs, row, infoInto, setHook, frame, frontView, frontPos, world, toStatic, addStation, box, cyl, canvasTex, fastK, wrapLines, C_COLOR } from '../common';
import { DAY, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const T = DAY.exp;
const ANSWER = 19;
// 달력 판 픽셀 배치
const PW = 1184;
const PH = 512;
const BW = 1.85;
const BH = 0.8;
const OLD = { x: 24, y: 120, cw: 60, ch: 70, n: 30 };
const SOL = { x: 512, y: 120, cw: 92, ch: 70, n: 31 };
const cellPx = (cal: typeof OLD, d: number): [number, number] => {
  const i = d - 1;
  return [cal.x + (i % 7) * cal.cw + cal.cw / 2, cal.y + Math.floor(i / 7) * cal.ch + cal.ch / 2];
};
// 카드 보이는 차례(섞음): 1957, 1442, 1994, 1441, 1973~1982
const SHOW = [2, 1, 4, 0, 3];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, DAY.title, 1.45);
  const g = f.g;
  const M = c.M;
  const L = DAY.labels;
  // ── 이젤(정적) ──
  const bx = -0.22;
  const by = 0.5;
  const bz = -0.38;
  toStatic(
    c,
    f,
    box(M.woodDark, [BW + 0.08, BH + 0.08, 0.03], [bx, by, bz - 0.02]),
    box(M.wood, [0.05, 0.9, 0.05], [bx - 0.8, 0.45, bz - 0.06]),
    box(M.wood, [0.05, 0.9, 0.05], [bx + 0.8, 0.45, bz - 0.06]),
    box(M.wood, [BW + 0.1, 0.04, 0.08], [bx, 0.09, bz]),
    // 측우기: 돌 받침 + 원통
    box(M.gray, [0.3, 0.16, 0.3], [0.98, 0.08, -0.25]),
    box(M.gray, [0.2, 0.04, 0.2], [0.98, 0.18, -0.25]),
    cyl(M.steel, 0.075, 0.34, [0.98, 0.37, -0.25], 'y', 20),
    cyl(M.ink, 0.079, 0.012, [0.98, 0.3, -0.25], 'y', 20),
    cyl(M.ink, 0.079, 0.012, [0.98, 0.44, -0.25], 'y', 20),
    // 연표 받침
    box(M.woodDark, [2.26, 0.05, 0.3], [0, 0.025, 0.42])
  );
  tags.add(L.gauge, world(f, [0.98, 0.72, -0.25]), { yaw: s.yaw, color: C_COLOR });
  tags.add(L.old, world(f, [bx - 0.5, 0.98, bz]), { yaw: s.yaw, color: C_COLOR });
  tags.add(L.solar, world(f, [bx + 0.35, 0.98, bz]), { yaw: s.yaw, color: C_COLOR });
  tags.add(L.line, world(f, [-0.76, 0.24, 0.25]), { yaw: s.yaw, color: C_COLOR });

  // ── 상태 ──
  let easy = true;
  let landed = -1; // 조각이 앉은 양력 날
  let aDone = false;
  const placed: number[] = []; // 연표에 놓은 카드(원래 차례 번호)
  let bDone = false;
  let flash = -1; // 연표 칸 붉은 깜박임(잘못 고른 카드)
  let tab = 0;

  // ── 달력 판 ──
  const cal = new Board(PW, PH, BW, BH, (x, w, h) => drawCal(x, w, h));
  cal.mesh.position.set(bx, by, bz);
  g.add(cal.mesh);
  function drawCal(x: CanvasRenderingContext2D, w: number, h: number): void {
    x.fillStyle = '#fbf6ea';
    x.fillRect(0, 0, w, h);
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    // 옛 달력
    x.fillStyle = '#efe3c6';
    x.fillRect(12, 12, 452, h - 24);
    x.fillStyle = '#6b4a22';
    x.font = `800 36px ${FONT}`;
    x.fillText('옛 달력 4월', 238, 64);
    for (let d = 1; d <= OLD.n; d++) {
      const [cx, cy] = cellPx(OLD, d);
      const is29 = d === 29;
      const gone = is29 && landed >= 0;
      x.fillStyle = is29 ? (gone ? '#e6dbc0' : '#d9a441') : '#fffaf0';
      x.fillRect(cx - OLD.cw / 2 + 3, cy - OLD.ch / 2 + 3, OLD.cw - 6, OLD.ch - 6);
      x.fillStyle = is29 ? (gone ? '#b9a98a' : '#3a2408') : '#9a8a6a';
      x.font = `${is29 ? 800 : 600} ${is29 ? 30 : 24}px ${FONT}`;
      x.fillText(String(d), cx, cy);
    }
    // 양력 5월
    x.fillStyle = '#e2ecf4';
    x.fillRect(492, 12, w - 504, h - 24);
    x.fillStyle = '#23466b';
    x.font = `800 36px ${FONT}`;
    x.fillText('양력 5월', 492 + (w - 504) / 2, 64);
    for (let d = 1; d <= SOL.n; d++) {
      const [cx, cy] = cellPx(SOL, d);
      const hit = d === landed;
      const hint = easy && !aDone && tab === 0 && Math.floor((d - 1) / 7) === Math.floor((ANSWER - 1) / 7);
      x.fillStyle = hit ? (d === ANSWER ? '#57c08f' : '#f0a49a') : hint ? '#cfe0f0' : '#ffffff';
      x.fillRect(cx - SOL.cw / 2 + 3, cy - SOL.ch / 2 + 3, SOL.cw - 6, SOL.ch - 6);
      x.fillStyle = hit ? '#10301f' : '#355070';
      x.font = `${hit ? 800 : 600} ${hit ? 30 : 24}px ${FONT}`;
      x.fillText(String(d), cx, cy - (hit && d === ANSWER ? 12 : 0));
      if (hit && d === ANSWER) {
        x.font = `800 16px ${FONT}`;
        x.fillText('발명의 날', cx, cy + 18);
      }
    }
    // 가운데 화살표
    x.strokeStyle = '#8a7a5a';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(468, h / 2);
    x.lineTo(488, h / 2);
    x.stroke();
  }
  const pxToLocal = (px: number, py: number): THREE.Vector3 => new THREE.Vector3(bx + (px / PW - 0.5) * BW, by + (0.5 - py / PH) * BH, bz + 0.012);

  // 날아가는 「29일」 조각
  const tileTex = canvasTex(128, 96, (x) => {
    x.fillStyle = '#d9a441';
    x.fillRect(0, 0, 128, 96);
    x.fillStyle = '#3a2408';
    x.font = `800 30px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('4월', 64, 30);
    x.fillText('29일', 64, 66);
  });
  const tileMat = new THREE.MeshBasicMaterial({ map: tileTex, toneMapped: false });
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.075), tileMat);
  tile.visible = false;
  g.add(tile);
  let fly: { a: THREE.Vector3; b: THREE.Vector3; t: number; to: number } | null = null;

  // ── 연표 판 ──
  const LW = 2.2;
  const LH = 0.36;
  const tl2 = new Board(1408, 230, LW, LH, (x, w, h) => drawLine(x, w, h));
  tl2.mesh.position.set(0, 0.09, 0.42);
  tl2.mesh.rotation.x = -1.05;
  g.add(tl2.mesh);
  function drawLine(x: CanvasRenderingContext2D, w: number, h: number): void {
    x.fillStyle = '#f4efe2';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#6b4a22';
    x.fillRect(30, h - 40, w - 60, 8);
    const n = T.cards.length;
    const sw = (w - 60) / n;
    for (let i = 0; i < n; i++) {
      const cx = 30 + sw * i + sw / 2;
      x.fillStyle = '#6b4a22';
      x.beginPath();
      x.arc(cx, h - 36, 12, 0, Math.PI * 2);
      x.fill();
      const k = placed[i];
      const rx = cx - sw / 2 + 10;
      const rw = sw - 20;
      if (k === undefined) {
        x.strokeStyle = i === flash ? '#d8432f' : '#c8b896';
        x.lineWidth = i === flash ? 6 : 3;
        x.setLineDash([10, 8]);
        roundRect(x, rx, 16, rw, h - 76, 12);
        x.stroke();
        x.setLineDash([]);
        continue;
      }
      const card = T.cards[k]!;
      x.fillStyle = '#ffffff';
      roundRect(x, rx, 16, rw, h - 76, 12);
      x.fill();
      x.strokeStyle = '#35a387';
      x.lineWidth = 4;
      x.stroke();
      x.fillStyle = '#1f5f4c';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = `800 34px ${FONT}`;
      x.fillText(card.y, cx, 44);
      x.fillStyle = '#333';
      x.font = `600 19px ${FONT}`;
      wrapLines(x, card.t, rw - 16)
        .slice(0, 3)
        .forEach((ln, j) => x.fillText(ln, cx, 82 + j * 24));
    }
  }

  // ── 조작 ──
  const tl = new Timeline();
  let ui: { res: Result; days: HTMLButtonElement[]; cards: HTMLButtonElement[]; resB: Result; left: HTMLElement } | null = null;

  const paint = (): void => {
    cal.redraw();
    tl2.redraw();
    if (!ui) return;
    ui.days.forEach((b, i) => {
      const d = i + 1;
      b.classList.toggle('good', d === landed && d === ANSWER);
      b.classList.toggle('bad', d === landed && d !== ANSWER);
      b.classList.toggle('ir-blink', easy && !aDone && d === ANSWER);
    });
    const next = SHOW.filter((k) => !placed.includes(k)).sort((a, b) => a - b)[0];
    ui.cards.forEach((b, j) => {
      const k = SHOW[j]!;
      const on = placed.includes(k);
      b.disabled = on;
      b.classList.toggle('done', on);
      b.classList.toggle('ir-blink', easy && !bDone && k === next);
    });
    ui.left.textContent = `${T.left} ${T.cards.length - placed.length}장`;
  };
  const pick = (d: number): void => {
    if (fly || d < 1 || d > SOL.n) return;
    const [ox, oy] = cellPx(OLD, 29);
    const [sx, sy] = cellPx(SOL, d);
    landed = -1;
    tile.visible = true;
    fly = { a: pxToLocal(ox, oy), b: pxToLocal(sx, sy), t: 0, to: d };
    tile.position.copy(fly.a);
    cal.redraw();
  };
  const land = (d: number): void => {
    landed = d;
    tile.visible = false;
    if (d === ANSWER) {
      aDone = true;
      ui?.res.set('ok', `5월 19일 · ${T.aOk}`);
    } else ui?.res.set('bad', T.aWrong);
    paint();
  };
  const card = (k: number): void => {
    if (bDone || placed.includes(k) || !T.cards[k]) return;
    const next = [0, 1, 2, 3, 4].find((i) => !placed.includes(i))!;
    if (k !== next) {
      flash = placed.length;
      ui?.resB.set('bad', k === 1 && next === 0 ? T.swapWrong : T.orderWrong);
      paint();
      tl.add(0.9, () => {
        flash = -1;
        tl2.redraw();
      });
      return;
    }
    flash = -1;
    placed.push(k);
    if (placed.length === T.cards.length) {
      bDone = true;
      ui?.resB.set('ok', T.bOk);
    } else ui?.resB.set('info', T.bHow);
    paint();
  };
  const resetA = (): void => {
    tl.cancel();
    fly = null;
    tile.visible = false;
    landed = -1;
    aDone = false;
    ui?.res.set('', '');
    paint();
  };
  const resetB = (): void => {
    tl.cancel();
    placed.length = 0;
    bDone = false;
    flash = -1;
    ui?.resB.set('', '');
    paint();
  };
  const demoA = (): void => {
    tl.cancel();
    resetA();
    ui?.res.set('info', T.demo);
    tl.add(0.6, () => pick(ANSWER));
  };
  const demoB = (): void => {
    tl.cancel();
    resetB();
    ui?.resB.set('info', T.demoB);
    for (let k = 0; k < T.cards.length; k++) tl.add(0.8, () => card(k));
  };

  const view = frontView(f, 2.15, 1.3, 0.4);
  const exp = new Exp({
    title: DAY.title,
    line: DAY.line,
    desc: DAY.desc,
    view,
    orbit: [0.9, 4.2],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const [pa, pb] = tabs(p, T.tabs, (i) => {
        tab = i;
        tl.cancel();
        paint();
      });
      // ㄱ
      pa.appendChild(el('p', '', T.aHow));
      pa.appendChild(el('p', 'ir-sec', `${T.oldCell} → ${T.month}`));
      const grid = el('div', 'ir-cal');
      const days: HTMLButtonElement[] = [];
      for (let d = 1; d <= SOL.n; d++) {
        const b = el('button', '', String(d));
        b.type = 'button';
        b.addEventListener('click', () => pick(d));
        grid.appendChild(b);
        days.push(b);
      }
      pa.appendChild(grid);
      const res = resultLine(pa);
      row(pa, [
        [UI.demo, demoA],
        [UI.reset, resetA]
      ]);
      // ㄴ
      pb.appendChild(el('p', '', T.bHow));
      const cw = el('div', 'ir-cards');
      const cards = SHOW.map((k) => {
        const cd = T.cards[k]!;
        const b = el('button', '', `${cd.y} · ${cd.t}`);
        b.type = 'button';
        b.addEventListener('click', () => card(k));
        cw.appendChild(b);
        return b;
      });
      pb.appendChild(cw);
      const left = el('p', 'ir-note');
      pb.appendChild(left);
      const resB = resultLine(pb);
      row(pb, [
        [UI.demo, demoB],
        [UI.reset, resetB]
      ]);
      ui = { res, days, cards, resB, left };
      tab = 0;
      resetA();
      resetB();
      setHook(DAY.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[DAY.id]),
    exit: () => {
      tl.cancel();
      ui = null;
      setHook(DAY.id, null);
    }
  });
  const hook = {
    state: () => ({ id: DAY.id, easy, tab, landed, aDone, flying: !!fly, placed: [...placed], bDone, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', kindB: ui?.resB.kind() ?? '', textB: ui?.resB.el.textContent ?? '' }),
    pick: (d: number) => pick(Number(d)),
    card: (k: number) => card(Number(k)),
    demoA,
    demoB,
    resetA,
    resetB
  };
  addStation(c, { id: DAY.id, title: DAY.title, pos: frontPos(f, 1.35), exp, desc: DAY.desc, bubbleY: f.top + 1.55 });

  return {
    update(dt0) {
      const dt = dt0 * fastK();
      tl.update(dt);
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 0.9);
        const k = fly.t * fly.t * (3 - 2 * fly.t);
        tile.position.lerpVectors(fly.a, fly.b, k);
        tile.position.z += Math.sin(Math.PI * k) * 0.12;
        tile.position.y += Math.sin(Math.PI * k) * 0.08;
        if (fly.t >= 1) {
          const d = fly.to;
          fly = null;
          land(d);
        }
      }
    },
    dispose() {
      setHook(DAY.id, null);
      cal.tex.dispose();
      tl2.tex.dispose();
      tileTex.dispose();
      tileMat.dispose();
    }
  };
}
