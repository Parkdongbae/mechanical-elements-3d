// change-near 「먼 곳이 가까워져요」(작업자 c/) — 받침 위 도식 「시간 지도」. 기운 그림판(캔버스 하나) 위에 서울·인천(제물포)·노량진·부산 점,
// 연도 단추(1899/1970/2004)를 누를 때마다 경인선·경부고속도로·경부 고속 철도 선이 놓이고, 시간 막대가 줄고, 생활 범위 원이 넓어진다.
// 체험: 시간 읽기 · 생활 범위 넓히기(2004 앞이면 길이 모자라 실패). 그림은 Board(캔버스)로 그려 그리기 호출을 아낀다. 글은 data.ts 의 NEAR.

import * as THREE from 'three';
import {
  type Ctx,
  type Part,
  type TagBag,
  Board,
  Exp,
  Timeline,
  C_COLOR,
  box,
  ease,
  el,
  frame,
  frontView,
  infoInto,
  levelRow,
  photoWall,
  resultLine,
  rigid,
  rod,
  row,
  setHook,
  stationPhotos,
  world
} from '../common';
import { NEAR, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const T = NEAR.exp;
const P = NEAR.parts;
const PW = 1280;
const PH = 700;
const TILT = 0.9;

type Pt = [number, number];
const SEOUL: Pt = [330, 170];
const INCHEON: Pt = [170, 235];
const NORYANGJIN: Pt = [305, 218];
const BUSAN: Pt = [600, 588];
const LAND: Pt[] = [
  [200, 70],
  [430, 60],
  [530, 130],
  [560, 250],
  [620, 360],
  [700, 470],
  [680, 580],
  [610, 665],
  [500, 650],
  [430, 560],
  [340, 470],
  [270, 380],
  [230, 300],
  [160, 262],
  [128, 200],
  [150, 120]
];
const PATHS: Pt[][] = [
  [INCHEON, [235, 228], NORYANGJIN],
  [SEOUL, [350, 260], [392, 350], [470, 430], [540, 520], BUSAN],
  [SEOUL, [385, 255], [455, 380], [525, 470], [570, 545], BUSAN]
];
const LINE_COLOR = ['#b4462e', '#2f5f9a', '#2a8a76'];
const LINE_W = [10, 9, 9];
const R_SMALL = 58;
const R_WIDE = 176;
const BAR_X = 860;
const BAR_MAX = 380;
const RATIO = 160 / 250; // 2시간 40분 / 4시간 10분

function drawPartial(g: CanvasRenderingContext2D, pts: Pt[], t: number): void {
  if (t <= 0) return;
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    seg.push(d);
    total += d;
  }
  let left = total * Math.min(1, t);
  g.beginPath();
  g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) {
    const d = seg[i - 1]!;
    if (left >= d) {
      g.lineTo(pts[i]![0], pts[i]![1]);
      left -= d;
    } else {
      const k = left / d;
      g.lineTo(pts[i - 1]![0] + (pts[i]![0] - pts[i - 1]![0]) * k, pts[i - 1]![1] + (pts[i]![1] - pts[i - 1]![1]) * k);
      break;
    }
  }
  g.stroke();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, NEAR.title, undefined, 1.4);
  const M = c.M;
  const g = f.g;

  // 상태(그림판이 읽는다)
  const prog = [0, 0, 0];
  let stage = -1;
  let circle = 0; // 0 = 작은 원, 1 = 넓어진 원
  let circleGoal = 0;
  let barAfter = 0; // 0 = 막대 하나, 1 = 줄어든 막대
  let shake = 0;
  let readShown = false;
  let easy = true;
  let demo = false;
  let fast = 1;

  const board = new Board(PW, PH, 2.3, 2.3 * (PH / PW), (gg, w, h) => drawAll(gg, w, h), 1.0);
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.62, 0.05);
  tilt.rotation.x = -TILT;
  tilt.add(board.mesh);
  // 판 테두리(정적 부품 — 합쳐진다)
  const bw = 2.3;
  const bh = 2.3 * (PH / PW);
  tilt.add(box(M.frame, [bw + 0.08, 0.04, 0.05], [0, bh / 2 + 0.02, -0.01]), box(M.frame, [bw + 0.08, 0.04, 0.05], [0, -bh / 2 - 0.02, -0.01]));
  tilt.add(box(M.frame, [0.04, bh, 0.05], [-bw / 2 - 0.02, 0, -0.01]), box(M.frame, [0.04, bh, 0.05], [bw / 2 + 0.02, 0, -0.01]));
  tilt.add(box(M.iron, [bw, bh, 0.02], [0, 0, -0.025]));
  g.add(tilt);
  // 뒤 받침 막대
  for (const x of [-1.0, 1.0]) g.add(rod([x, 0.35, -0.36], [x, 0.02, -0.72], 0.025, M.iron, 6));
  g.add(box(M.woodDark, [2.4, 0.04, 1.4], [0, 0.02, 0]));
  rigid([g, tilt]);

  photoWall(c, stationPhotos(s.id)[0], world(f, [0, 0.85, -1.55]), s.yaw, 1.0);

  // ───── 그림 ─────
  function drawAll(gg: CanvasRenderingContext2D, w: number, h: number): void {
    // 바다·땅
    gg.fillStyle = '#d7e6ee';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#eef0d8';
    gg.strokeStyle = '#b8b890';
    gg.lineWidth = 4;
    gg.beginPath();
    LAND.forEach((p, i) => (i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])));
    gg.closePath();
    gg.fill();
    gg.stroke();
    // 생활 범위 원(서울 둘레)
    const cr = R_SMALL + (R_WIDE - R_SMALL) * circle;
    const jit = shake > 0 ? Math.sin(shake * 60) * 7 * shake : 0;
    gg.beginPath();
    gg.arc(SEOUL[0] + jit, SEOUL[1], cr, 0, Math.PI * 2);
    gg.fillStyle = shake > 0 ? 'rgba(220,70,50,0.28)' : 'rgba(217,165,32,0.28)';
    gg.fill();
    gg.lineWidth = 6;
    gg.strokeStyle = shake > 0 ? '#e04a30' : '#d9a520';
    gg.stroke();
    // 길
    gg.lineCap = 'round';
    gg.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      gg.strokeStyle = LINE_COLOR[i]!;
      gg.lineWidth = LINE_W[i]!;
      if (i === 1) gg.setLineDash([22, 12]);
      else gg.setLineDash([]);
      drawPartial(gg, PATHS[i]!, prog[i]!);
    }
    gg.setLineDash([]);
    // 점과 이름
    const dot = (p: Pt, r = 15): void => {
      gg.beginPath();
      gg.arc(p[0], p[1], r, 0, Math.PI * 2);
      gg.fillStyle = '#222';
      gg.fill();
      gg.lineWidth = 5;
      gg.strokeStyle = '#fff';
      gg.stroke();
    };
    dot(INCHEON);
    dot(NORYANGJIN, 12);
    dot(SEOUL, 17);
    dot(BUSAN, 17);
    gg.font = '800 34px "Noto Sans KR", "Malgun Gothic", sans-serif';
    gg.textBaseline = 'middle';
    gg.fillStyle = '#1c2a2e';
    gg.textAlign = 'left';
    gg.fillText(P.seoul, SEOUL[0] + 24, SEOUL[1] - 30);
    gg.textAlign = 'right';
    gg.fillText(P.noryangjin, NORYANGJIN[0] + 6, NORYANGJIN[1] + 40);
    gg.textAlign = 'left';
    gg.fillText(P.incheon, 14, INCHEON[1] + 42);
    gg.textAlign = 'right';
    gg.fillText(P.busan, BUSAN[0] - 26, BUSAN[1] + 4);
    // 길 이름(놓인 것만)
    gg.font = '800 28px "Noto Sans KR", "Malgun Gothic", sans-serif';
    const lab = (i: number, text: string, x: number, y: number, al: CanvasTextAlign): void => {
      if (prog[i]! < 0.95) return;
      gg.textAlign = al;
      gg.fillStyle = LINE_COLOR[i]!;
      gg.fillText(text, x, y);
    };
    lab(0, P.gyeongin, 100, 322, 'center');
    lab(1, P.highway, 400, 470, 'right');
    lab(2, P.ktx, 520, 400, 'left');
    gg.textAlign = 'center';
    gg.fillStyle = '#9a7410';
    gg.font = '800 28px "Noto Sans KR", "Malgun Gothic", sans-serif';
    gg.fillText(P.circle, SEOUL[0], Math.max(26, SEOUL[1] - cr - 22));
    // 연도
    if (stage >= 0) {
      gg.textAlign = 'left';
      gg.fillStyle = '#1c2a2e';
      gg.font = '900 64px "Noto Sans KR", "Malgun Gothic", sans-serif';
      gg.fillText(T.stages[stage]!, 36, 56);
    }
    // 오른쪽: 시간 막대
    gg.fillStyle = '#f6f3ea';
    gg.fillRect(800, 0, w - 800, h);
    gg.fillStyle = '#c9c2ac';
    gg.fillRect(798, 0, 4, h);
    gg.textAlign = 'left';
    gg.fillStyle = '#1c2a2e';
    gg.font = '900 36px "Noto Sans KR", "Malgun Gothic", sans-serif';
    gg.fillText(P.bar, BAR_X - 30, 70);
    gg.font = '700 26px "Noto Sans KR", "Malgun Gothic", sans-serif';
    gg.fillStyle = '#4a5558';
    const words = T.read.split(' ');
    let line = '';
    let ly = 124;
    for (const wd of words) {
      const t2 = line ? `${line} ${wd}` : wd;
      if (gg.measureText(t2).width > 410 && line) {
        gg.fillText(line, BAR_X - 30, ly);
        line = wd;
        ly += 34;
      } else line = t2;
    }
    gg.fillText(line, BAR_X - 30, ly);
    const showTime = easy || readShown;
    const bar = (y: number, len: number, color: string, label: string, on: boolean, cap: string): void => {
      // 막대가 어느 열차의 시간인지 바로 위에 적는다
      gg.fillStyle = '#1c2a2e';
      gg.font = '800 27px "Noto Sans KR", "Malgun Gothic", sans-serif';
      gg.textAlign = 'left';
      gg.fillText(cap, BAR_X - 30, y - 24);
      gg.fillStyle = '#e1dcc9';
      gg.fillRect(BAR_X - 30, y, BAR_MAX + 30, 78);
      gg.fillStyle = color;
      gg.fillRect(BAR_X - 30, y, len, 78);
      if (on) {
        gg.fillStyle = '#fff';
        gg.font = '900 40px "Noto Sans KR", "Malgun Gothic", sans-serif';
        gg.textAlign = 'left';
        gg.fillText(label, BAR_X - 14, y + 40);
      }
    };
    bar(280, BAR_MAX + 30, '#5f7078', T.timeBefore, showTime, T.capBefore);
    const len2 = (BAR_MAX + 30) * (1 - (1 - RATIO) * barAfter);
    if (stage >= 2) bar(440, len2, '#2a8a76', T.timeAfter, showTime && barAfter > 0.9, T.capAfter);
  }
  board.redraw();

  // ───── 체험 ─────
  const tl = new Timeline();
  let ui: { res: ReturnType<typeof resultLine>; st: { set(i: number): void }; lv: { set(i: number): void } } | null = null;
  const note = (kind: 'ok' | 'bad' | 'info' | '', text: string): void => ui?.res.set(kind, text);
  const setStage = (i: number): void => {
    stage = i;
    ui?.st.set(i);
    readShown = false;
    if (i < 2) {
      circleGoal = 0;
    }
    note('info', T.stageMsg[i]!);
    board.redraw();
  };
  const read = (): void => {
    readShown = true;
    note('info', stage >= 2 ? T.readAfter : T.readBefore);
    board.redraw();
  };
  const widen = (): void => {
    if (stage < 2) {
      shake = 1;
      circleGoal = 0;
      note('bad', T.failNoRoad);
    } else {
      circleGoal = 1;
      note('ok', T.ok);
    }
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    stage = -1;
    circleGoal = 0;
    readShown = false;
    shake = 0;
    ui?.st.set(-1);
    note('', '');
    board.redraw();
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    note('info', T.demo);
    tl.add(1.0, () => setStage(0));
    tl.add(1.7, () => setStage(1));
    tl.add(1.7, () => setStage(2));
    tl.add(1.9, read);
    tl.add(1.5, widen);
    tl.add(0.2, () => {
      demo = false;
    });
  };
  const setEasy = (e: boolean): void => {
    easy = e;
    ui?.lv.set(e ? 0 : 1);
    board.redraw();
  };

  const exp = new Exp({
    title: T.title,
    line: STATIONS[NEAR.id].line,
    desc: STATIONS[NEAR.id].desc,
    view: frontView(f, 2.8, 1.6, 0.45),
    orbit: [1.0, 5],
    build: (_x, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => setEasy(e));
      p.text(T.how);
      const st = p.choices(T.stages, (i) => {
        if (!demo) setStage(i);
      }, -1);
      const res = resultLine(p.body);
      ui = { res, st, lv };
      row(p.body, [
        [T.read, () => {
          if (!demo) read();
        }],
        [T.widen, () => {
          if (!demo) widen();
        }, true]
      ]);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      p.text(T.circleNote, 'mk-exp-note');
      p.text(T.mapNote, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('size'));
      p.body.appendChild(n);
      resetAll();
      setHook('__cgC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[NEAR.id], C_COLOR),
    exit: () => {
      resetAll();
      easy = true;
      ui = null;
      setHook('__cgC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    stage: setStage,
    read,
    widen,
    demo: startDemo,
    reset: resetAll,
    easy: (b: number) => setEasy(!!b),
    state: () => ({
      id: NEAR.id,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? '',
      stage,
      circle: Number(circle.toFixed(2)),
      circleGoal,
      barAfter: Number(barAfter.toFixed(2)),
      easy,
      demo
    })
  };
  c.kit.station({ id: NEAR.id, title: NEAR.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[NEAR.id].desc });

  return {
    update(dt0) {
      const dt = Math.min(dt0, 0.05);
      tl.update(dt0 * fast);
      let dirty = false;
      for (let i = 0; i < 3; i++) {
        const goal = stage >= i ? 1 : 0;
        if (Math.abs(prog[i]! - goal) > 0.002) {
          prog[i] = goal > prog[i]! ? Math.min(goal, prog[i]! + dt * 1.1) : Math.max(goal, prog[i]! - dt * 3);
          dirty = true;
        }
      }
      const cNext = ease(circle, circleGoal, dt, 3);
      if (Math.abs(cNext - circle) > 0.0015) {
        circle = cNext;
        dirty = true;
      } else if (circle !== circleGoal) {
        circle = circleGoal;
        dirty = true;
      }
      const bGoal = stage >= 2 ? 1 : 0;
      const bNext = ease(barAfter, bGoal, dt, 2.2);
      if (Math.abs(bNext - barAfter) > 0.002) {
        barAfter = bNext;
        dirty = true;
      } else if (barAfter !== bGoal) {
        barAfter = bGoal;
        dirty = true;
      }
      if (shake > 0) {
        shake = Math.max(0, shake - dt * 1.4);
        dirty = true;
      }
      if (dirty) board.redraw();
    },
    dispose() {
      setHook('__cgC', null);
    }
  };
}
