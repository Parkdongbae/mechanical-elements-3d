// body-robot — 손잡이를 한 칸(10) 움직이면 손끝이 그대로 10, 또는 5분의 1인 2 만큼 따라온다. 구슬을 집어 컵에 놓는다(허용 ±2).
// 로봇 팔은 스스로 정하지 않고 손잡이만큼만 움직인다. 사람·수술 모습은 그리지 않는다. 의수·의족 사진은 쓰임을 담담하게 소개한다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, ease, el, photoStand, txt } from '../common';
import { EXP, RULE, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Dots, Lab, addRow, boxG, cylG, latheG, mesh, paint, pickSeg, sphG, stage } from '../kit';

const D = EXP.robot;
const T = STATIONS['body-robot'];
/** 자 위의 자리 0~100 → x */
const PX = (v: number): number => -0.8 + (v / 100) * 1.6;
const TZ = 0.14;
const BASE: [number, number, number] = [0, 0.16, -0.42];
const L1 = 0.56;
const L2 = 0.56;
const HAND = 0.17;
const OK = 2;
const START = 50;
const EASY = { beads: [26], cup: 82 };
const NORMAL = { beads: [33, 71], cup: 87 };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;

  // ── 자(위를 보는 눈금 판) ──
  const ruler = new Board(1360, 200, 1.7, 0.25, (q, w, h) => {
    q.fillStyle = '#f3f7fb';
    q.fillRect(0, 0, w, h);
    const X = (v: number): number => ((PX(v) + 0.85) / 1.7) * w;
    for (let v = 0; v <= 100; v += 2) {
      q.fillStyle = '#51677d';
      q.fillRect(X(v) - 1.5, h - (v % 10 ? 26 : 48), 3, v % 10 ? 26 : 48);
      if (v % 20 === 0) txt(q, String(v), X(v), h - 74, 34, '#27466e', 'center', 900);
    }
  });
  ruler.mesh.rotation.x = -Math.PI / 2;
  ruler.mesh.position.set(0, 0.034, TZ + 0.02);
  g.add(ruler.mesh);
  ruler.redraw();
  st.put(
    paint(0x7f93a8, boxG(1.74, 0.03, 0.29, 0, 0.016, TZ + 0.02)),
    // 팔 받침
    paint(0xe4eaef, cylG(0.17, 0.05, 'y', 0, 0.025, BASE[2], 36), cylG(0.11, 0.1, 'y', 0, 0.09, BASE[2], 32)),
    // 손잡이 길
    paint(0x7f93a8, boxG(0.8, 0.03, 0.12, 0, 0.016, 0.6)),
    paint(0x3a4652, boxG(0.7, 0.008, 0.024, 0, 0.034, 0.6))
  );

  // ── 팔: 도는 몸통 → 위팔 → 아래팔 → 손끝(늘 아래를 본다) ──
  const yaw = new THREE.Group();
  yaw.position.set(...BASE);
  g.add(yaw);
  mesh(yaw, M.vc, paint(0x4a86d8, cylG(0.075, 0.15, 'x', 0, 0.03, 0, 28)), paint(0xe4eaef, boxG(0.12, 0.08, 0.13, 0, -0.01, 0)));
  const link = (len: number, w: number): THREE.BufferGeometry[] => [paint(0xf2f5f7, boxG(w, len, w * 1.15, 0, len / 2, 0)), paint(0x4a86d8, cylG(w * 0.75, w * 1.5, 'x', 0, len, 0, 24))];
  const j1 = new THREE.Group();
  j1.position.y = 0.03;
  yaw.add(j1);
  mesh(j1, M.vc, ...link(L1, 0.075));
  const j2 = new THREE.Group();
  j2.position.y = L1;
  j1.add(j2);
  mesh(j2, M.vc, ...link(L2, 0.06));
  const hand = new THREE.Group();
  g.add(hand);
  mesh(hand, M.vc, paint(0x35404c, cylG(0.02, 0.1, 'y', 0, HAND - 0.05, 0, 16)), paint(0x4a86d8, boxG(0.09, 0.025, 0.05, 0, HAND - 0.105, 0)));
  const claw = [-1, 1].map((k) => {
    const q = mesh(hand, M.vc, paint(0x35404c, boxG(0.012, 0.075, 0.03, 0, 0.028, 0), boxG(0.014, 0.014, 0.03, -k * 0.006, -0.008, 0)));
    return { q, k };
  });

  // ── 구슬·컵·손잡이 ──
  const beads = new Dots(g, sphG(0.028, 0, 0, 0, 18), M.inst, 2);
  beads.color(0, 0xe0784e);
  beads.color(1, 0x3aa58a);
  const cup = mesh(g, M.vc, paint(0xf2c230, latheG([[0, 0.002], [0.052, 0.002], [0.066, 0.075], [0.058, 0.075], [0.046, 0.01], [0, 0.01]], 0, 0.036, 0, 30)));
  const knob = mesh(g, M.vc, paint(0x35404c, cylG(0.014, 0.1, 'y', 0, 0.09, 0, 14)), paint(0xe0784e, sphG(0.04, 0, 0.16, 0, 20)), paint(0x5a6b7c, boxG(0.1, 0.02, 0.09, 0, 0.045, 0)));

  tg(T.labels.grip!, -0.56, 0.06, 0.62);
  tg(T.labels.arm!, 0.3, 0.12, BASE[2] + 0.12);
  tg(D.board, 0.72, 0.06, 0.36);
  photoStand(c, s, st.top, 'body-robot-iron-arm', { lx: -0.92, lz: -0.6, y: 0.62, width: 0.42 });
  photoStand(c, s, st.top, 'body-robot-ancient-leg', { lx: 0.94, lz: -0.6, y: 0.62, width: 0.42 });

  // ── 상태 ──
  let small = 0;
  let tip = START;
  let held = false;
  let n = 0; // 컵에 넣은 수
  let nudge = 0;
  let dip = 0;
  let x = PX(START);
  let seg: Seg | null = null;
  let info: HTMLElement | null = null;
  const set = (): typeof EASY => (!lab.on || lab.easy ? EASY : NORMAL);
  const over = (): boolean => n >= set().beads.length;
  const goal = (): number => (held ? set().cup : set().beads[Math.min(n, set().beads.length - 1)]!);
  const sync = (): void => {
    seg?.set(small);
    if (!info) return;
    const a = fill(D.gauge, { 수: small ? 2 : 10 });
    info.textContent = lab.easy && !over() ? `${a} · ${fill(D.dist, { 곳: held ? D.cup : D.bead, 수: Math.abs(goal() - tip) })}` : a;
  };
  const side = (): string => D.side[goal() < tip ? 0 : 1]!;
  const move = (dir: number): void => {
    if (over()) return void lab.res?.set('info', D.all);
    const to = tip + dir * (small ? 2 : 10);
    nudge = dir;
    if (to < 0 || to > 100) return void lab.res?.set('info', D.end);
    tip = to;
    sync();
  };
  const grab = (): void => {
    if (over()) return void lab.res?.set('info', D.all);
    if (held) return void lab.res?.set('info', D.hold);
    dip = 1;
    if (Math.abs(goal() - tip) > OK) return void lab.res?.set('bad', fill(small ? D.missSmall : D.missBig, { 쪽: side() }));
    held = true;
    sync();
    lab.res?.set('info', D.grabbed);
  };
  const drop = (): void => {
    if (over()) return void lab.res?.set('info', D.all);
    if (!held) return void lab.res?.set('info', D.noBead);
    if (Math.abs(goal() - tip) > OK) return void lab.res?.set('bad', fill(small ? D.offSmall : D.offBig, { 쪽: side() }));
    held = false;
    n++;
    sync();
    if (!over()) return void lab.res?.set('info', D.next);
    lab.demoing = false;
    lab.res?.set('ok', D.ok);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [RULE, D.note, 'simple'],
    view: { pos: W(0.1, 1.45, 2.55), target: W(0, 0.32, 0.05) },
    bubbleY: st.top + 1.65,
    controls: (p) => {
      seg = pickSeg(p, D.scale, D.scales, 'scale', (i) => (lab.user(), (small = i), sync()));
      addRow(p, ...D.move.map((m, i) => btn(m, `move${i}`, () => (lab.user(), move(i ? 1 : -1)))));
      addRow(p, btn(D.grab, 'grab', () => (lab.user(), grab()), 'mk-btn mk-btn-primary'), btn(D.drop, 'drop', () => (lab.user(), drop()), 'mk-btn mk-btn-primary'));
      info = p.body.appendChild(el('p', 'bd-state'));
    },
    reset: () => {
      small = 0;
      tip = START;
      held = false;
      n = 0;
      nudge = dip = 0;
      sync();
    },
    demo: () => {
      let a = 1;
      const act = (f: () => void, gap = 0.75): void => {
        lab.after(a, f);
        a += gap;
      };
      let at = START;
      const { beads: B, cup: C } = set();
      const travel = (to: number): void => {
        act(() => ((small = 0), sync()), 0.5);
        while (Math.abs(to - at) >= 9) {
          const k = Math.sign(to - at);
          at += k * 10;
          act(() => move(k));
        }
        if (Math.abs(to - at) <= OK) return;
        act(() => ((small = 1), sync()), 0.7);
        while (Math.abs(to - at) > 1) {
          const k = Math.sign(to - at);
          at += k * 2;
          act(() => move(k));
        }
      };
      for (const b of B) {
        travel(b);
        act(grab, 1.3);
        travel(C);
        act(drop, 1.3);
      }
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      seg = null;
      info = null;
    }
  });

  const put = (i: number): number => PX(set().beads[i]!);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const want = lab.on ? PX(tip) : Math.sin(t * 0.5) * 0.6;
      x = ease(x, want, d, 6);
      nudge = ease(nudge, 0, d, 3);
      dip = Math.max(0, dip - d * 1.6);
      knob.position.set(lab.on ? nudge * 0.22 : (x / 0.6) * 0.22, 0, 0.6);
      // 손끝 높이: 들고 있으면 조금 위, 집을 때 내려갔다 온다
      const y = (held ? 0.16 : 0.13) - Math.sin(Math.min(1, dip) * Math.PI) * 0.07;
      hand.position.set(x, y, TZ);
      claw.forEach(({ q, k }) => (q.position.x = k * (held ? 0.034 : 0.05)));
      // 두 마디 셈(손목까지)
      const dx = x - BASE[0];
      const dz = TZ - BASE[2];
      const r = Math.hypot(dx, dz);
      const h = y + HAND - (BASE[1] + 0.03);
      const D0 = Math.min(L1 + L2 - 0.001, Math.hypot(r, h));
      const lift = Math.atan2(h, r);
      const A = Math.acos((L1 * L1 + D0 * D0 - L2 * L2) / (2 * L1 * D0));
      const B = Math.acos((L1 * L1 + L2 * L2 - D0 * D0) / (2 * L1 * L2));
      yaw.rotation.y = Math.atan2(dx, dz);
      j1.rotation.x = Math.PI / 2 - (lift + A);
      j2.rotation.x = Math.PI - B;
      const N = set();
      cup.position.set(PX(N.cup), 0, TZ);
      for (let i = 0; i < 2; i++) {
        if (i >= N.beads.length) beads.set(i, 0, 0, 0, 0);
        else if (i < n) beads.set(i, PX(N.cup) + (i ? 0.014 : -0.012), 0.078 + i * 0.045, TZ, 1);
        else if (i === n && held) beads.set(i, x, y - 0.002, TZ, 1);
        else beads.set(i, put(i), 0.063, TZ, 1);
      }
      beads.flush();
    },
    dispose: () => lab.dispose()
  };
}
