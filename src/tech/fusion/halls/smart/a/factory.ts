// smart-factory 「스마트 공장」 — 컵 만드는 줄: 만드는 기계 → 센서 → 판단(인공지능) → 로봇 팔 → 상자. 셋째 컵부터 기계가 어긋나 찌그러진 컵이 나온다(FV-023, FV-024, M3-192).
// 센서·인공지능·로봇을 켜고 끄고(보통은 불량으로 보는 기준도) 컵 여덟 개를 만든다. 셋이 이어지고 기준이 알맞으면 골라내고, 기계에 소식이 되돌아가 바로잡힌다.
// 실패: 센서 꺼짐 · 판단 꺼짐 · 로봇 꺼짐(그 뒤가 모두 멈춤) · 기준이 느슨함 · 깐깐함.
// 그리기 호출: 컵 1 · 팔 1 · 집게 1 · 신호 점 1 · 등 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, paint, photoWall } from '../common';
import { EXP, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, FlowDots, Lab, LampSet, backBoard, boardBg, boardBox, boardDot, boardText, chainRow, pBox, pCyl, pRod, pickSeg, stage, toggles } from '../kit';

const D = EXP.factory;
const T = STATIONS['smart-factory'];
const L = T.labels;
const N = 8;
/** 기계가 어긋났을 때 컵마다 찌그러진 정도(0 고름 ~ 1) */
const BENT = [0, 0.06, 0.36, 0.06, 0.62, 0.36, 0.06, 0.36];
/** 바로잡힌 뒤 */
const FINE = [0, 0.06, 0.06, 0.06, 0.06, 0.06, 0.06, 0.06];
/** 기준마다 불량으로 보는 정도 */
const LIMIT = [0.5, 0.2, 0.04];
const X0 = -0.82;
const XS = -0.3;
const XA = 0.36;
const X1 = 0.86;
const BY = 0.14;
const ZA = -0.4;
const RCH = 0.4;
const SPEED = 0.5;
const GAP = 1.15;

interface Cup {
  d: number;
  x: number;
  /** 0 줄 위 · 1 집힘 · 2 골라낸 칸 · 3 상자로 떨어짐 · 4 상자 안 */
  at: number;
  seen: boolean;
  pick: boolean;
  t: number;
  slot: number;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'smart-factory-palletizing', { lx: -0.9, y: 3.2, h: 1.05 });
  // ── 움직이지 않는 것 ──
  const wall = (x: number, z: number, w: number, d: number, hex: number): THREE.BufferGeometry[] => [
    pBox(hex, w, 0.02, d, x, 0.01, z),
    pBox(hex, w, 0.1, 0.015, x, 0.06, z - d / 2),
    pBox(hex, w, 0.1, 0.015, x, 0.06, z + d / 2),
    pBox(hex, 0.015, 0.1, d, x - w / 2, 0.06, z),
    pBox(hex, 0.015, 0.1, d, x + w / 2, 0.06, z)
  ];
  st.put(
    [
      // 만드는 기계(앞쪽 아래가 뚫린 상자)
      pBox(0xe07b2e, 0.34, 0.3, 0.42, -1.04, 0.45, 0),
      pBox(0xe07b2e, 0.12, 0.3, 0.42, -1.15, 0.15, 0),
      pBox(0x59666c, 0.34, 0.03, 0.44, -1.04, 0.61, 0),
      pCyl(0x59666c, 0.05, 0.14, 'y', -1.04, 0.69, 0),
      pBox(0x2b3a48, 0.16, 0.1, 0.004, -1.04, 0.48, 0.212),
      // 줄: 띠·롤러·다리
      pBox(0x3a464b, X1 - X0, 0.012, 0.22, (X0 + X1) / 2, BY - 0.006, 0),
      pBox(0xc3d2d6, X1 - X0, 0.05, 0.02, (X0 + X1) / 2, BY - 0.035, 0.125),
      pBox(0xc3d2d6, X1 - X0, 0.05, 0.02, (X0 + X1) / 2, BY - 0.035, -0.125),
      pCyl(0x9fb0b7, 0.028, 0.23, 'z', X0, BY - 0.03, 0),
      pCyl(0x9fb0b7, 0.028, 0.23, 'z', X1, BY - 0.03, 0),
      ...[-0.6, 0.05, 0.7].flatMap((x) => [pBox(0x9fb0b7, 0.03, 0.09, 0.03, x, 0.045, 0.125), pBox(0x9fb0b7, 0.03, 0.09, 0.03, x, 0.045, -0.125)]),
      // 센서 문(두 기둥 + 위에서 내려다보는 눈)
      pBox(0x4a5a62, 0.04, 0.46, 0.04, XS, 0.23, 0.17),
      pBox(0x4a5a62, 0.04, 0.46, 0.04, XS, 0.23, -0.17),
      pBox(0x4a5a62, 0.06, 0.05, 0.38, XS, 0.47, 0),
      pCyl(0x22303a, 0.045, 0.06, 'y', XS, 0.415, 0),
      // 판단 상자
      pBox(0x8b5cd6, 0.3, 0.22, 0.2, -0.12, 0.11, -0.47),
      pBox(0xe9e2f8, 0.22, 0.1, 0.004, -0.12, 0.12, -0.368),
      // 전선: 센서 → 판단 → 팔, 판단 → 기계
      pRod(0x59666c, [XS, 0.012, -0.17], [-0.2, 0.012, -0.37], 0.008),
      pRod(0x59666c, [0.03, 0.03, -0.47], [XA - 0.08, 0.03, ZA], 0.008),
      pRod(0x59666c, [-0.27, 0.03, -0.47], [-1.1, 0.03, -0.47], 0.008),
      pRod(0x59666c, [-1.1, 0.03, -0.47], [-1.1, 0.03, -0.21], 0.008),
      // 팔 밑동
      pCyl(0x59666c, 0.09, 0.04, 'y', XA, 0.02, ZA),
      // 골라낸 칸 · 상자
      ...wall(XA + RCH + 0.02, ZA - 0.02, 0.3, 0.3, 0xd98a7a),
      ...wall(1.08, 0, 0.28, 0.5, 0xc99a5e)
    ],
    M.paint
  );
  st.tg(L.maker!, -1.0, 0.06, 0.45);
  st.tg(L.eye!, XS, 0.06, 0.3);
  st.tg(L.judge!, -0.12, 0.27, -0.42);
  st.tg(L.arm!, XA, 0.06, 0.3);
  st.tg(L.bin!, XA + RCH + 0.02, 0.17, -0.2);
  st.tg(L.box!, 1.04, 0.06, 0.45);

  // ── 컵 ──
  const prof = [[0, 0], [0.032, 0], [0.042, 0.1], [0.038, 0.1], [0.029, 0.008], [0, 0.008]].map(([a, b]) => new THREE.Vector2(a!, b!));
  const cups = new THREE.InstancedMesh(paint(new THREE.LatheGeometry(prof, 22), 0x57b6d8), M.paint, N);
  cups.frustumCulled = false;
  st.g.add(cups);
  // ── 로봇 팔: 기둥(돎) + 가로 팔 + 위아래로 움직이는 집게 ──
  const arm = st.mesh([pCyl(0xf0b81e, 0.06, 0.42, 'y', 0, 0.23, 0), pBox(0xf0b81e, 0.1, 0.08, RCH + 0.06, 0, 0.47, RCH / 2), pCyl(0x3a464b, 0.062, 0.03, 'y', 0, 0.52, 0), pBox(0x3a464b, 0.08, 0.12, 0.08, 0, 0.47, RCH)], M.paint, XA, 0, ZA);
  const grip = st.mesh([pCyl(0x9fb0b7, 0.014, 0.34, 'y', 0, 0.2, 0, 10), pBox(0x3a464b, 0.13, 0.025, 0.04, 0, 0.035, 0), pBox(0x3a464b, 0.012, 0.07, 0.035, 0.057, -0.005, 0), pBox(0x3a464b, 0.012, 0.07, 0.035, -0.057, -0.005, 0)], M.paint, 0, 0, RCH, arm);
  const flow = new FlowDots(
    [
      [[XS, 0.4, -0.17], [XS, 0.02, -0.17], [-0.2, 0.03, -0.37]],
      [[0.03, 0.04, -0.47], [XA - 0.08, 0.04, ZA]],
      [[-0.27, 0.04, -0.47], [-1.1, 0.04, -0.47], [-1.1, 0.04, -0.21], [-1.1, 0.3, -0.21]]
    ],
    5,
    0.016,
    M.signal,
    st.g,
    0.6
  );
  const lamps = new LampSet([[XS, 0.51, 0], [-0.12, 0.24, -0.47], [XA, 0.56, ZA]], new THREE.SphereGeometry(0.024, 14, 10), st.g);

  let link = [false, false, false];
  let rule = 1;
  let list: Cup[] = [];
  let made = 0;
  let clock = 0;
  let fixed = false;
  let running = false;
  /** 팔이 하는 일: 0 쉼, 그 밖은 흐른 때 */
  let armT = -1;
  let held: Cup | null = null;
  let look: Cup | null = null;
  let news = 0;
  const auto = { rest: 0 };

  const board = backBoard(c, st, { pw: 1100, ph: 420, w: 1.7, y: 1.12 }, (q, w, h) => {
    boardBg(q, w, h);
    boardText(q, D.board[0]!, 44, 56, 42, '#9fdbe2');
    const x0 = 44;
    const W = w - 88;
    boardBox(q, x0, 110, W, 74, 14, 'rgba(255,255,255,.13)');
    if (!link[0]) boardText(q, D.board[2]!, w / 2, 148, 42, 'rgba(255,255,255,.65)', 'center');
    else if (look) boardBox(q, x0, 110, Math.max(20, W * clamp01(look.d / 0.8)), 74, 14, link[1] && look.d > LIMIT[rule]! ? '#ff8a5c' : '#57b6d8');
    const lx = x0 + W * (LIMIT[rule]! / 0.8);
    if (link[1]) {
      q.fillStyle = '#ffd65a';
      q.fillRect(lx - 4, 96, 8, 102);
      boardText(q, D.board[1]!, Math.max(lx, 150), 226, 34, '#ffd65a', 'center');
    }
    const msg = !link[0] ? '' : !link[1] ? D.board[5]! : !look ? D.none : look.d > LIMIT[rule]! ? D.board[4]! : D.board[3]!;
    if (msg) {
      boardDot(q, 70, 330, 20, !link[1] || !look ? '#8a9aa2' : look.d > LIMIT[rule]! ? '#ff8a5c' : '#6df0a0');
      boardText(q, msg, 110, 332, 48);
    }
  });

  const inBox = (): number => list.filter((q) => q.at >= 3).length;
  const badBox = (): number => list.filter((q) => q.at >= 3 && q.d > 0.2).length;
  const inBin = (): number => list.filter((q) => q.at === 2).length;
  const start = (): void => {
    list = [];
    made = 0;
    clock = GAP;
    fixed = false;
    running = true;
    armT = -1;
    held = null;
    look = null;
    news = 0;
    board.redraw();
  };

  let linkTg: ReturnType<typeof toggles> | null = null;
  let ruleSeg: (Seg & { box: HTMLElement }) | null = null;
  let count: HTMLElement | null = null;
  let chain: ReturnType<typeof chainRow> | null = null;
  const steps = (): number => {
    const i = link.indexOf(false);
    return i < 0 ? 3 : i;
  };
  const say = (): void => {
    if (count) count.textContent = fill(D.count, { 수: inBox(), 나: badBox(), 다: inBin() });
  };
  const sync = (): void => {
    linkTg?.paint(link);
    if (ruleSeg) ruleSeg.box.style.display = lab.easy ? 'none' : '';
    ruleSeg?.set(rule);
    chain?.set(steps(), steps() < 3);
    say();
    board.redraw();
  };
  const finish = (): void => {
    running = false;
    if (!lab.on) return;
    lab.demoing = false;
    const n = steps();
    if (n < 3) lab.res?.set('bad', D.miss[n]!);
    else if (rule === 0) lab.res?.set('bad', D.loose);
    else if (rule === 2) lab.res?.set('bad', D.strict);
    else lab.res?.set('ok', D.success);
    say();
  };
  const clearRun = (): void => {
    list = [];
    running = false;
    armT = -1;
    held = null;
    look = null;
    news = 0;
    fixed = false;
  };
  const go = (): void => {
    start();
    lab.res?.set('info', D.running);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'exp', UI.news],
    view: { pos: st.W(0, 1.35, 2.75), target: st.W(0, 0.5, 0) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      p.body.appendChild(el('div', 'fs-sec', D.link));
      linkTg = toggles(p.body, D.links, 'link', (i) => {
        lab.user();
        link[i] = !link[i];
        clearRun();
        lab.res?.set('', '');
        sync();
      });
      ruleSeg = pickSeg(p, D.rule, D.rules, 'rule', (i) => {
        lab.user();
        rule = i;
        clearRun();
        lab.res?.set('', '');
        sync();
      }, 1);
      const r = el('div', 'fs-row');
      r.appendChild(btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(r);
      chain = chainRow(p.body);
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      link = [false, false, false];
      rule = lab.easy ? 1 : 0;
      clearRun();
      sync();
    },
    demo: () => {
      rule = 1;
      for (let i = 0; i < 3; i++)
        lab.after(0.7 + i * 0.8, () => {
          link[i] = true;
          sync();
        });
      lab.after(3.4, start);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      linkTg = null;
      ruleSeg = null;
      count = null;
      chain = null;
    }
  });

  const mat = new THREE.Matrix4();
  const mv = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const drawCup = (i: number, q: Cup | undefined): void => {
    if (!q) {
      mat.makeScale(1e-5, 1e-5, 1e-5);
      cups.setMatrixAt(i, mat);
      return;
    }
    // 찌그러짐: 옆으로 납작 + 기울어짐
    const d = q.d;
    mat.set(1 + d * 0.35, d * 0.55, 0, 0, 0, 1 - d * 0.35, 0, 0, 0, 0, 1 - d * 0.6, 0, 0, 0, 0, 1);
    mv.makeTranslation(P.x, P.y, P.z).multiply(mat);
    cups.setMatrixAt(i, mv);
  };

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 셋 다 이어진 채 되풀이
        if (!running) {
          auto.rest -= d;
          if (auto.rest <= 0) {
            link = [true, true, true];
            rule = 1;
            start();
            auto.rest = 3;
          }
        }
      }
      if (running) {
        clock += d;
        if (made < N && clock >= GAP) {
          clock -= GAP;
          list.push({ d: (fixed ? FINE : BENT)[made]!, x: X0, at: 0, seen: false, pick: false, t: 0, slot: 0 });
          made++;
        }
        let ahead = 9;
        for (const q of list) {
          if (q.at === 0) {
            const stop = q.pick ? XA : 9;
            q.x = Math.min(q.x + d * SPEED, stop, ahead - 0.12);
            ahead = q.x;
            if (!q.seen && q.x >= XS) {
              q.seen = true;
              if (link[0]) {
                look = q;
                if (link[1] && q.d > LIMIT[rule]!) {
                  if (link[2]) q.pick = true;
                  if (link[2] && !fixed) {
                    fixed = true;
                    news = 2.4;
                  }
                }
                board.redraw();
              }
            }
            if (q.pick && q.x >= XA - 1e-3 && armT < 0) {
              armT = 0;
              held = q;
            }
            if (q.x >= X1) {
              q.slot = inBox();
              q.at = 3;
              q.t = 0;
              say();
            }
          } else if (q.at === 3) {
            q.t += d * 2.6;
            if (q.t >= 1) q.at = 4;
          }
        }
        if (made >= N && list.every((q) => q.at === 2 || q.at === 4) && armT < 0) finish();
      }
      // 팔: 내려가기 .2 → 집어 올리기 .2 → 돌기 .25 → 내려놓기 .15 → 돌아오기 .25
      let yaw = 0;
      let down = 0;
      if (armT >= 0) {
        armT += d;
        const a = armT;
        const seg = (t0: number, len: number): number => clamp01((a - t0) / len);
        yaw = (seg(0.4, 0.25) - seg(0.8, 0.25)) * (Math.PI / 2);
        down = seg(0, 0.2) - seg(0.2, 0.2) + 0.6 * (seg(0.62, 0.1) - seg(0.76, 0.1));
        if (held && a >= 0.2 && held.at === 0) held.at = 1;
        if (held && a >= 0.75 && held.at === 1) {
          held.slot = inBin();
          held.at = 2;
          held.t = 0;
          held = null;
          say();
        }
        if (a > 1.05) armT = -1;
      }
      arm.rotation.y = yaw;
      grip.position.y = 0.36 - 0.13 * down;
      for (let i = 0; i < N; i++) {
        const q = list[i];
        if (q) {
          if (q.at === 0) P.set(q.x, BY, 0);
          else if (q.at === 1) P.set(XA + Math.sin(yaw) * RCH, grip.position.y - 0.09, ZA + Math.cos(yaw) * RCH);
          else if (q.at === 2) {
            q.t = Math.min(1, q.t + d * 5);
            const lay = Math.floor(q.slot / 9);
            const n = q.slot % 9;
            const tx = XA + RCH + 0.02 + ((n % 3) - 1) * 0.092;
            const tz = ZA - 0.02 + (Math.floor(n / 3) - 1) * 0.092;
            P.set(XA + RCH + (tx - XA - RCH) * q.t, 0.2 + (0.022 + lay * 0.1 - 0.2) * q.t, ZA + (tz - ZA) * q.t);
          } else {
            const tx = 1.08 + ((q.slot % 2) - 0.5) * 0.12;
            const tz = (Math.floor(q.slot / 2) - 1.5) * 0.115;
            const k = q.at === 4 ? 1 : q.t;
            P.set(X1 + (tx - X1) * k, BY + 0.05 * Math.sin(Math.PI * k) + (0.022 - BY) * k * k, tz * k);
          }
        }
        drawCup(i, q);
      }
      cups.instanceMatrix.needsUpdate = true;
      news = Math.max(0, news - d);
      flow.on[0] = link[0]! && running;
      flow.on[1] = link[0]! && link[1]! && running;
      flow.on[2] = news > 0;
      flow.update(d);
      lamps.set(0, link[0] ? 1 : 0);
      lamps.set(1, link[0] && link[1] ? 1 : 0);
      lamps.set(2, steps() === 3 ? 1 : 0);
    },
    dispose: () => lab.dispose()
  };
}
