// body-steth — 가슴 그림판에 종이 관이나 두 귀 청진기를 대고 듣는다. 소리 알갱이가 관을 따라 귀까지 오면 크게, 흩어지면 작게 들린다.
// 심장은 가슴 가운데에서 조금 왼쪽 — 그림 속 사람이 우리를 보고 있으므로 보는 사람 쪽에서는 오른쪽에 그린다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, ease, photoStand, txt } from '../common';
import { EXP, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Dots, Lab, addRow, along, bar, boxG, cylG, frameG, mesh, paint, pickSeg, sphG, stage, tubeG } from '../kit';

const D = EXP.steth;
const T = STATIONS['body-steth'];
const BX = -0.32;
const BY = 0.62;
const BZ = -0.42;
const BW = 1.06;
const BH = 0.98;
/** 대는 자리(그림판 안 0~1): 가 = 그림 속 사람의 오른쪽 가슴, 나 = 심장 가까이, 다 = 배 */
const SPOT: [number, number][] = [
  [0.36, 0.42],
  [0.545, 0.47],
  [0.5, 0.86]
];
const LOUD = [0.42, 1, 0.16];
const N = 60;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  let tool = 1;
  let spot = 1;
  let touch = 1;
  let heard = [false, false, false];
  let beat = 0;

  const board = new Board(848, 784, BW, BH, (q, w, h) => {
    q.fillStyle = '#eaf2fb';
    q.fillRect(0, 0, w, h);
    // 사람 윗몸(단순한 꼴)
    q.fillStyle = '#bcd2ea';
    q.beginPath();
    q.roundRect(w * 0.44, h * 0.04, w * 0.12, h * 0.16, 20);
    q.fill();
    q.beginPath();
    q.moveTo(w * 0.44, h * 0.15);
    q.quadraticCurveTo(w * 0.2, h * 0.17, w * 0.17, h * 0.34);
    q.lineTo(w * 0.2, h * 0.6);
    q.lineTo(w * 0.27, h * 0.62);
    q.lineTo(w * 0.29, h);
    q.lineTo(w * 0.71, h);
    q.lineTo(w * 0.73, h * 0.62);
    q.lineTo(w * 0.8, h * 0.6);
    q.lineTo(w * 0.83, h * 0.34);
    q.quadraticCurveTo(w * 0.8, h * 0.17, w * 0.56, h * 0.15);
    q.closePath();
    q.fill();
    // 허파 둘
    q.fillStyle = '#d9e7f6';
    for (const k of [-1, 1]) {
      q.beginPath();
      q.ellipse(w * (0.5 + k * 0.115), h * 0.42, w * 0.085, h * 0.17, k * 0.12, 0, 7);
      q.fill();
    }
    if (lab.on ? lab.easy || lab.demoing : true) {
      const x = w * 0.53;
      const y = h * 0.47;
      const r = 40;
      q.fillStyle = '#e8705e';
      q.beginPath();
      q.moveTo(x, y + r * 1.25);
      q.bezierCurveTo(x - r * 1.9, y - r * 0.1, x - r * 0.9, y - r * 1.4, x, y - r * 0.4);
      q.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 1.9, y - r * 0.1, x, y + r * 1.25);
      q.fill();
      txt(q, D.heart, x + 78, y + 58, 32, '#a83a2a', 'left', 900);
    }
    SPOT.forEach(([u, v], i) => {
      const on = lab.on && i === spot;
      q.strokeStyle = on ? '#e09a10' : '#4a6f9c';
      q.lineWidth = on ? 9 : 5;
      q.beginPath();
      q.arc(u * w, v * h, 27, 0, 7);
      q.stroke();
      if (i !== spot || !lab.on) txt(q, D.spots[i]!, u * w, v * h + 2, 32, '#27466e', 'center', 900);
    });
    txt(q, D.right, 14, h * 0.75, 25, '#27466e', 'left', 800, w * 0.26);
    txt(q, D.left, w - 14, h * 0.75, 25, '#27466e', 'right', 800, w * 0.26);
  });
  board.mesh.position.set(BX, BY, BZ);
  g.add(board.mesh);
  st.put(...frameG(BX, BY, BZ, BW, BH));

  // ── 듣는 도구: 원점 = 대는 자리(그림판 앞면), +z 로 뻗는다. 귀는 도구 끝에 있다 ──
  const ear = (x: number, y: number, z: number, side: number): THREE.BufferGeometry[] => [
    paint(0xe8b98f, new THREE.TorusGeometry(0.052, 0.016, 10, 26).scale(0.75, 1.15, 1).rotateY((side * Math.PI) / 2).translate(x, y, z), sphG(0.03, x, y - 0.062, z, 12)),
    paint(0xc98a62, new THREE.TorusGeometry(0.026, 0.01, 8, 20).scale(0.75, 1.1, 1).rotateY((side * Math.PI) / 2).translate(x + side * 0.004, y, z))
  ];
  const root = new THREE.Group();
  g.add(root);
  const tools = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  root.add(...tools);
  const front = (z: number): THREE.BufferGeometry[] => [paint(0xe8b98f, new THREE.TorusGeometry(0.052, 0.016, 10, 26).scale(0.75, 1.15, 1).translate(0, 0, z), sphG(0.03, 0, -0.062, z, 12)), paint(0xc98a62, new THREE.TorusGeometry(0.026, 0.01, 8, 20).scale(0.75, 1.1, 1).translate(0, 0, z + 0.004))];
  mesh(tools[0]!, M.vc, ...front(0.52));
  // 종이를 만 관(겹친 끝이 보이게 나선 띠 하나)
  const roll = new THREE.CylinderGeometry(0.045, 0.045, 0.42, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.21);
  mesh(tools[1]!, M.vc, paint(0xf3e6c6, roll), paint(0xcdb98a, boxG(0.006, 0.006, 0.42, 0.045, 0.012, 0.21), new THREE.TorusGeometry(0.045, 0.004, 8, 28).translate(0, 0, 0.42), new THREE.TorusGeometry(0.045, 0.004, 8, 28)), ...front(0.45));
  // 두 귀 청진기: 둥근 판 → 고무관 → 갈라져 두 귀로
  const stem: Pt[] = [
    [0, 0, 0.03],
    [0.02, -0.12, 0.2],
    [0.2, -0.26, 0.36],
    [0.42, -0.2, 0.42]
  ];
  const fork: Pt = [0.5, -0.1, 0.42];
  const arm = (k: number): Pt[] => [fork, [0.5 + k * 0.1, 0.0, 0.42], [0.5 + k * 0.13, 0.12, 0.42], [0.5 + k * 0.085, 0.18, 0.42]];
  mesh(
    tools[2]!,
    M.vc,
    paint(0xb9c3cc, cylG(0.05, 0.022, 'z', 0, 0, 0.012, 30), cylG(0.02, 0.03, 'z', 0, 0, 0.03, 16)),
    paint(0x35404c, tubeG([...stem, fork], 0.012, 60)),
    paint(0xaab5be, tubeG(arm(-1), 0.008, 24), tubeG(arm(1), 0.008, 24)),
    paint(0x35404c, sphG(0.016, 0.415, 0.18, 0.42, 10), sphG(0.016, 0.585, 0.18, 0.42, 10)),
    ...ear(0.385, 0.18, 0.42, -1),
    ...ear(0.615, 0.18, 0.42, 1)
  );
  const pTube = along([[0, 0, 0], [0, 0, 0.44]]);
  const pTwo = [-1, 1].map((k) => along([...new THREE.CatmullRomCurve3([...stem, fork].map((p) => new THREE.Vector3(...p))).getPoints(20).map((v): Pt => [v.x, v.y, v.z]), ...arm(k).slice(1)]));
  const dots = new Dots(root, sphG(0.012, 0, 0, 0, 8), M.sound, N);

  photoStand(c, s, st.top, 'body-steth-mono', { lx: 0.92, lz: -0.55, y: 0.62, width: 0.42 });
  tg(T.labels.chest!, BX, 0.05, BZ + 0.16);

  // ── 상태 ──
  let segs: Seg[] = [];
  let level: Bar | null = null;
  let shown = 0;
  const loud = (): number => (tool === 0 ? 0.22 : touch === 0 ? 0.3 : 1) * LOUD[spot]!;
  const sync = (): void => {
    segs[0]?.set(tool);
    segs[1]?.set(spot);
    segs[2]?.set(touch);
    board.redraw();
  };
  const go = (): void => {
    if (tool === 0) return void lab.res?.set('bad', D.none);
    if (touch === 0) return void lab.res?.set('bad', D.off);
    if (spot !== 1) return void lab.res?.set('bad', D.far[spot]!);
    heard[tool] = true;
    const both = heard[1] && heard[2];
    if (lab.easy || both) lab.res?.set('ok', D.ok[tool]! + (lab.easy ? '' : D.both));
    else lab.res?.set('info', D.ok[tool]! + D.more[tool]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['exp', RULE, 'simple'],
    view: { pos: W(0.35, 1.25, 2.75), target: W(0.08, 0.5, -0.1) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      const mk = (title: string, labels: string[], key: string, on: (i: number) => void, at: number): Seg => pickSeg(p, title, labels, key, (i) => (lab.user(), on(i), sync()), at);
      segs = [mk(D.tool, D.tools, 'tool', (i) => (tool = i), tool), mk(D.spot, D.spots, 'spot', (i) => (spot = i), spot), mk(D.touch, D.touches, 'touch', (i) => (touch = i), touch)];
      level = bar(p.body, D.level, '#d99a1c');
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      tool = lab.on ? 0 : 1;
      spot = lab.on ? 0 : 1;
      touch = lab.on ? 0 : 1;
      heard = [false, false, false];
      sync();
    },
    demo: () => {
      sync();
      lab.after(1.4, go);
      lab.after(4.2, () => ((tool = 1), (touch = 1), sync()));
      lab.after(5.4, go);
      lab.after(8.4, () => ((spot = 1), sync()));
      lab.after(9.6, () => {
        go();
        if (!lab.easy) return;
        lab.demoing = false;
        board.redraw();
      });
      if (lab.easy) return;
      lab.after(12.6, () => ((tool = 2), sync()));
      lab.after(13.8, () => {
        go();
        lab.demoing = false;
        board.redraw();
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segs = [];
      level = null;
    }
  });
  board.redraw();

  const at = new THREE.Vector3((SPOT[1]![0] - 0.5) * BW + BX, (0.5 - SPOT[1]![1]) * BH + BY, BZ + 0.02);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      beat = (beat + d / 1.0) % 1;
      const kind = lab.on ? tool : Math.floor(t / 6) % 2 ? 2 : 1;
      const gap = tool === 0 || touch ? 0.004 : 0.09;
      const q = SPOT[spot]!;
      at.set(ease(at.x, (q[0] - 0.5) * BW + BX, d, 7), ease(at.y, (0.5 - q[1]) * BH + BY, d, 7), ease(at.z, BZ + gap, d, 8));
      root.position.copy(at);
      tools.forEach((m, i) => (m.visible = i === kind));
      // 소리 알갱이: 관이 붙어 있으면 관을 따라, 아니면 사방으로
      const L = lab.on ? loud() : 1;
      const inTube = kind > 0 && (!lab.on || touch === 1);
      for (let i = 0; i < N; i++) {
        const lane = i % 12;
        const k = (Math.floor(i / 12) / 5 + beat / 5 + lane * 0.002) % 1;
        if (inTube) {
          const on = lane < Math.round(12 * L);
          const p = (kind === 1 ? pTube : pTwo[lane % 2]!)(k);
          const a = lane * 2.4;
          const r = kind === 1 ? 0.024 : 0.004;
          dots.set(i, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2], on ? (kind === 1 ? 1 : 1.15) : 0);
        } else {
          const a = lane * 2.39996;
          const cone = 0.25 + (lane / 12) * 1.1;
          const R = k * 0.5;
          dots.set(i, Math.sin(cone) * Math.cos(a) * R, Math.sin(cone) * Math.sin(a) * R, Math.cos(cone) * R, (1 - k) * (0.5 + 0.7 * LOUD[spot]!));
        }
      }
      dots.flush();
      shown = ease(shown, L * (0.92 + 0.08 * Math.sin(beat * 6.283)), d, 6);
      level?.set(shown, `${Math.round(shown * 20) * 5}`);
    },
    dispose: () => lab.dispose()
  };
}
