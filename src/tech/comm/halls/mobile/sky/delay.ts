// mobile-delay 신호가 위성을 오가는 시간(기둥 묶음: 어떻게 쓰나 · 그래서).
// 받침 위: 양 끝의 지상국 접시 둘과 사람 인형 둘(「나」·「바다 건너 친구」), 가운데 높은 기둥 위의 정지 궤도 위성(그림),
// 위로 → 아래로 가는 전파 길(선)과 그 위를 가는 전파 점. 앞판: 시간 막대(약 0.12초 · 약 0.24초 · 약 0.5초 — 값 표의 계산 값)와 말풍선.
// 체험 「대답 기다리기」: 「말하기」 → 내 말이 위성까지(약 0.12초) → 친구에게(약 0.24초) → 친구가 바로 대답 → 나에게(약 0.5초).
// 실제보다 10배 느리게 보여 준다. 대답이 오기 전에 다시 누르면 「말이 겹쳤어요」. 세 번 주고받으면 성공.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  addStation,
  statusLine,
  light,
  boxPlinth,
  Board,
  skyBack,
  SKY_INK,
  levelChoice,
  Demo,
  addNote,
  hangPhoto,
  panelPhotos,
  testHook,
  localToWorld,
  rod,
  person,
  B_COLOR,
  SIGNAL,
  ORBIT,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { commSat, dishModel } from './util';

const S = TEXT.delay;
const SLOT = SLOTS['mobile-delay']!;
const TOP = 0.6;
/** 값 표의 계산 값(초): 위로 0.12, 한 번 오감 0.24, 대답까지 약 0.5(= 0.12 × 4) */
const LEG = 0.12;
const ROUND = LEG * 4;
const SLOW = 10;

export function buildDelay(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  boxPlinth(c, X, Z, 1.3, 0.55, TOP, yaw);
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);

  // 지상국 둘 + 사람 인형 둘(정적)
  const ends = [-1.0, 1.0];
  ends.forEach((ex, i) => {
    const d = dishModel(c, 0.2, 0.75);
    d.position.set(...localToWorld(X, Z, yaw, ex, TOP, 0.05));
    d.rotation.y = yaw + (i === 0 ? -0.5 : 0.5) + Math.PI;
    c.statics.add(d);
    const pp = person(c.M.mannequin, 0.55);
    pp.position.set(...localToWorld(X, Z, yaw, ex + (i === 0 ? 0.32 : -0.32), TOP, 0.25));
    pp.rotation.y = yaw + (i === 0 ? 0.6 : -0.6);
    c.statics.add(pp);
  });
  // 위성(높은 기둥 위)
  const SAT: [number, number, number] = [0, TOP + 2.1, -0.6];
  c.statics.add(rod(localToWorld(X, Z, yaw, 0, TOP, -0.62), localToWorld(X, Z, yaw, 0, SAT[1] - 0.1, SAT[2]), 0.018, c.M.alu, 8));
  const sat = commSat(c, 0.1);
  sat.position.set(...SAT);
  sat.rotation.x = -Math.PI / 2;
  G.add(sat);
  const A = new THREE.Vector3(ends[0], TOP + 0.3, 0.05);
  const B = new THREE.Vector3(ends[1], TOP + 0.3, 0.05);
  const SV = new THREE.Vector3(...SAT);
  const pathGeo = new THREE.BufferGeometry().setFromPoints([A, SV, B]);
  const path = new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: ORBIT, transparent: true, opacity: 0.6 }));
  G.add(path);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), c.M.signal);
  dot.visible = false;
  G.add(dot);

  // ── 상태 ──
  let t = -1; // 지금 주고받는 말의 시각(실제 초), −1 = 쉬는 중
  let lineI = 0;
  let done = 0;
  let level: 0 | 1 = 0;
  let overlapFlash = 0;
  let warned = false;
  const phase = (): number => (t < 0 ? -1 : Math.min(3, Math.floor(t / LEG)));

  // 앞판(시간 막대 + 말풍선)
  // 그림판은 신호 길(지상국 → 위성 → 지상국)이 그리는 삼각형 안쪽 아래에 둔다 — 신호 선을 가리지 않게
  const board = new Board(1100, 460, 1.2, 0.5, (g, w, h) => {
    skyBack(g, w, h);
    const [mine, theirs] = S.lines[Math.min(lineI, S.lines.length - 1)]!;
    // 말풍선
    const bubble = (text: string, x: number, right: boolean, col: number): void => {
      g.font = `800 30px ${FONT}`;
      const tw = Math.min(w * 0.42, g.measureText(text).width + 40);
      const bx = right ? x - tw : x;
      g.fillStyle = css(col);
      g.globalAlpha = 0.9;
      roundRect(g, bx, 30, tw, 64, 16);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = '#0b1020';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, bx + tw / 2, 62, tw - 20);
    };
    g.fillStyle = SKY_INK;
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(S.me, 30, 110);
    g.textAlign = 'right';
    g.fillText(S.friend, w - 30, 110);
    const ph = phase();
    if (t >= 0) bubble(mine, 30, false, SIGNAL);
    if (t >= LEG * 2) bubble(theirs, w - 30, true, ORBIT);
    // 시간 막대
    const bx = 60;
    const bw = w - 120;
    const by = 250;
    g.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(g, bx, by, bw, 40, 12);
    g.fill();
    const k2 = t < 0 ? (done > 0 ? 1 : 0) : Math.min(1, t / ROUND);
    g.fillStyle = css(k2 >= 1 && t < 0 ? OK_COLOR : SIGNAL);
    roundRect(g, bx, by, Math.max(12, bw * k2), 40, 12);
    g.fill();
    const marks: [number, string][] = [
      [LEG / ROUND, S.marks.a],
      [(LEG * 2) / ROUND, S.marks.b],
      [1, S.marks.c]
    ];
    g.font = `800 26px ${FONT}`;
    g.textBaseline = 'top';
    for (const [u, lab] of marks) {
      const x = bx + bw * u;
      g.fillStyle = SKY_INK;
      g.fillRect(x - 2, by - 14, 4, 68);
      g.textAlign = u >= 1 ? 'right' : 'center';
      if (level === 0) g.fillText(lab, x, by + 62);
    }
    g.textAlign = 'left';
    g.font = `700 22px ${FONT}`;
    g.fillStyle = '#b9c9e8';
    g.fillText(level === 0 ? S.calc : '', bx, by + 100);
    // 지금 무엇이 일어나나
    const now = ph === 0 ? S.goingUp : ph === 1 ? S.goingDown : ph === 2 ? S.replyUp : ph === 3 ? S.replyDown : '';
    g.textAlign = 'center';
    g.font = `800 28px ${FONT}`;
    g.fillStyle = SKY_INK;
    g.fillText(now, w / 2, 170, w - 80);
    if (overlapFlash > 0) {
      g.fillStyle = css(BAD_COLOR);
      g.globalAlpha = Math.min(0.35, overlapFlash);
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }, 0.8);
  board.mesh.position.set(...localToWorld(X, Z, yaw, 0, TOP + 0.68, -0.4));
  board.mesh.rotation.y = yaw;
  k.root.add(board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.56, 0.03), c.M.frame);
  back.position.set(...localToWorld(X, Z, yaw, 0, TOP + 0.68, -0.43));
  back.rotation.y = yaw;
  c.statics.add(back);
  for (const s of [-0.5, 0.5]) c.statics.add(rod(localToWorld(X, Z, yaw, s, TOP, -0.44), localToWorld(X, Z, yaw, s, TOP + 0.42, -0.44), 0.02, c.M.alu, 6));
  tags.add(S.tags.station, localToWorld(X, Z, yaw, -1.0, TOP + 0.68, 0.1), { yaw, color: B_COLOR });
  tags.add(S.tags.sat, localToWorld(X, Z, yaw, 0, SAT[1] + 0.25, SAT[2]), { yaw, color: ORBIT });
  tags.add(S.tags.up, localToWorld(X, Z, yaw, -0.62, TOP + 1.72, -0.1), { yaw, color: SIGNAL });
  tags.add(S.tags.down, localToWorld(X, Z, yaw, 0.62, TOP + 1.72, -0.1), { yaw, color: ORBIT });
  light(c, [X, ROOM_H - 0.4, Z - 2.8], [X, TOP + 0.9, Z], { intensity: 170, angle: 0.5, lens: 'cool', color: 0xe8f0ff });
  hangPhoto(c, S.id, [X + 2.0, 1.8, 11.86], Math.PI, 0.7);

  // ── 체험 ──
  let status: Status | null = null;
  let countEl: HTMLElement | null = null;
  let levelUi: { set(i: number): void } | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const paint = (): void => {
    if (countEl) countEl.textContent = S.done(done, S.lines.length);
  };
  const talk = (): void => {
    if (t >= 0) {
      overlapFlash = 0.8;
      warned = true;
      status?.set(S.overlap, 'bad');
      return;
    }
    if (done >= S.lines.length) {
      done = 0;
      lineI = 0;
    }
    t = 0;
    status?.set(S.goingUp);
  };
  const reset = (): void => {
    t = -1;
    done = 0;
    lineI = 0;
    paint();
    status?.set(S.hint);
  };
  const startDemo = (): void => {
    reset();
    level = 0;
    levelUi?.set(0);
    const gap = ROUND * SLOW + 0.8;
    demo.start([
      { at: 0.3, run: () => talk() },
      { at: 1.6, run: () => talk() },
      { at: 0.3 + gap, run: () => talk() },
      { at: 0.3 + gap * 2, run: () => talk() },
      { at: 0.3 + gap * 3, run: () => status?.set(`${S.ok} ${TEXT.ui.demoEnd}`, 'ok') }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: TEXT.satSix,
    sixStart: 'use',
    notes: [TEXT.ui.slower, 'practice', 'simple'],
    more: S.more,
    view: { pos: [X, 2.4, Z - 3.0], target: [X, 1.45, Z + 0.05] },
    viewPhone: { pos: [X, 3.2, Z - 5.4], target: [X, 1.25, Z + 0.1] },
    build(_x, p) {
      status = statusLine(p);
      levelUi = levelChoice(p, (lv) => {
        stopDemo();
        level = lv;
        status?.set(lv === 0 ? S.easyNote : S.normalNote);
        board.redraw();
      }, level);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      row.append(
        p.button(S.talk, () => {
          stopDemo();
          talk();
        }, true),
        (demoBtn = p.button(TEXT.ui.demo, () => (demo.running ? stopDemo() : startDemo()))),
        p.button(TEXT.ui.reset, () => {
          stopDemo();
          reset();
        })
      );
      countEl = p.text('', 'mk-exp-note');
      addNote(p, TEXT.ui.slower);
      panelPhotos(p, S.id);
      paint();
      status.set(S.hint);
    },
    update(dt) {
      demo.update(dt);
      if (!demo.running && demoBtn && demoBtn.textContent === TEXT.ui.demoStop) demoBtn.textContent = TEXT.ui.demo;
    },
    exit() {
      stopDemo();
      status = null;
      countEl = null;
      levelUi = null;
      demoBtn = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.6], exp, reach: 2.8, bubbleY: 2.4 });
  testHook(S.id, {
    talk: () => talk(),
    overlap: () => {
      talk();
      talk();
    },
    finish: () => {
      done = S.lines.length - 1;
      lineI = done;
      t = -1;
      talk();
    },
    demo: () => startDemo()
  });

  const tmp = new THREE.Vector3();
  let tick = 0;
  let lastPh = -2;
  return {
    stations: 1,
    update(dt) {
      if (overlapFlash > 0) overlapFlash = Math.max(0, overlapFlash - dt);
      if (t >= 0) {
        t += dt / SLOW;
        const ph = phase();
        if (ph !== lastPh) {
          lastPh = ph;
          const msg = ph === 0 ? S.goingUp : ph === 1 ? S.goingDown : ph === 2 ? S.replyUp : S.replyDown;
          if (!warned) status?.set(msg);
        }
        const u = (t % LEG) / LEG;
        // 0: A → 위성, 1: 위성 → B, 2: B → 위성, 3: 위성 → A
        const [p0, p1] = ph === 0 ? [A, SV] : ph === 1 ? [SV, B] : ph === 2 ? [B, SV] : [SV, A];
        dot.position.copy(tmp.copy(p0).lerp(p1, u));
        dot.visible = true;
        if (t >= ROUND) {
          t = -1;
          lastPh = -2;
          dot.visible = false;
          warned = false;
          done++;
          paint();
          if (done >= S.lines.length) status?.set(S.ok, 'ok');
          else {
            lineI = done;
            status?.set(S.done(done, S.lines.length));
          }
        }
      }
      tick += dt;
      if (tick > 0.08) {
        tick = 0;
        board.redraw();
      }
    }
  };
}
