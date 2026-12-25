// blend-phone 「한 기기에 모인 기능: 스마트폰」 — 따로 쓰던 물건 여섯 개를 기기에 넣고, 부탁에 맞는 기능을 고른다(FV-004).
// 쉬움: 기능 하나 / 보통: 기능 둘을 이어 쓰기. 실패: 고르지 않음 · 맞지 않는 기능 · 둘 가운데 하나만 · 쓰지 않는 기능까지 고름.
// 그리기 호출: 물건 6 · 화면 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, ease, el, paint as dye } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, Lab, addRow, boardBg, boardBox, boardDot, boardText, mergeGeos, pBall, pBox, pCyl, pRod, pSlab, stage, toggles } from '../kit';

const D = EXP.phone;
const T = STATIONS['blend-phone'];
const N = 6;
const SPOT: Pt[] = [
  [-1.02, 0.05, -0.42],
  [-0.72, 0.05, 0.06],
  [-1.02, 0.05, 0.5],
  [0.72, 0.05, 0.06],
  [1.02, 0.05, 0.5],
  [1.0, 0.05, -0.42]
];
const COL = ['#4fb06a', '#e0823a', '#c8507e', '#3a86d4', '#8b5cd6', '#5a6b7c'];

/** 물건 하나(바닥 가운데가 원점, 높이 약 0.3) */
function things(): THREE.BufferGeometry[][] {
  const phone = [pBox(0x3f8f5a, 0.26, 0.07, 0.2, 0, 0.035, 0), pCyl(0xf0ece2, 0.06, 0.012, 'y', 0, 0.076, 0.02, 24), pCyl(0x2a2d31, 0.02, 0.014, 'y', 0, 0.078, 0.02, 16), pBox(0x3f8f5a, 0.04, 0.05, 0.05, -0.08, 0.09, -0.05), pBox(0x3f8f5a, 0.04, 0.05, 0.05, 0.08, 0.09, -0.05), pBox(0x2f6d45, 0.3, 0.035, 0.05, 0, 0.13, -0.05), pCyl(0x2f6d45, 0.035, 0.05, 'y', -0.13, 0.115, -0.05), pCyl(0x2f6d45, 0.035, 0.05, 'y', 0.13, 0.115, -0.05)];
  const cam = [pBox(0x33363b, 0.27, 0.17, 0.1, 0, 0.085, 0), pBox(0x9aa0a6, 0.27, 0.035, 0.102, 0, 0.187, 0), pBox(0x9aa0a6, 0.1, 0.04, 0.09, 0, 0.225, 0), pCyl(0x55595f, 0.065, 0.08, 'z', 0, 0.085, 0.085, 28), pCyl(0x86b8dc, 0.045, 0.006, 'z', 0, 0.085, 0.128, 24), pCyl(0xd0503a, 0.017, 0.02, 'y', 0.1, 0.214, 0)];
  const ring = new THREE.TorusGeometry(0.105, 0.012, 8, 28, Math.PI);
  ring.translate(0, 0.14, 0);
  const music = [pBox(0xd8708f, 0.12, 0.19, 0.03, 0, 0.1, 0.02), pBox(0x2c3136, 0.09, 0.055, 0.004, 0, 0.15, 0.037), pCyl(0xf6e4ea, 0.03, 0.006, 'z', 0, 0.075, 0.038, 24), dye(ring, 0x3b2b33), pCyl(0x3b2b33, 0.045, 0.035, 'x', -0.11, 0.12, 0, 22), pCyl(0x3b2b33, 0.045, 0.035, 'x', 0.11, 0.12, 0, 22)];
  // 접은 지도: 네 폭이 지그재그
  const map: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.BoxGeometry(0.088, 0.2, 0.004);
    p.rotateY(i % 2 ? 0.5 : -0.5);
    p.translate(-0.117 + i * 0.078, 0.1, 0);
    map.push(p);
  }
  const mapG = [...map.map((g, i) => dye(g, i % 2 ? 0xe8efdc : 0xd6e4c8)), pBall(0xd0503a, 0.022, 0.04, 0.17, 0.035), pRod(0xd0503a, [0.04, 0.17, 0.035], [0.04, 0.11, 0.02], 0.006), pBox(0x3a86d4, 0.06, 0.012, 0.004, -0.07, 0.07, 0.03)];
  const game = [pBox(0x7a5cc0, 0.17, 0.25, 0.045, 0, 0.125, 0), pBox(0xa8c890, 0.125, 0.095, 0.006, 0, 0.18, 0.024), pBox(0x2c2438, 0.055, 0.018, 0.01, -0.04, 0.085, 0.026), pBox(0x2c2438, 0.018, 0.055, 0.01, -0.04, 0.085, 0.026), pCyl(0xe8c23a, 0.014, 0.012, 'z', 0.035, 0.075, 0.027), pCyl(0xe8c23a, 0.014, 0.012, 'z', 0.06, 0.1, 0.027)];
  const scr = pBox(0x55606c, 0.32, 0.21, 0.014, 0, 0.105, 0);
  scr.rotateX(-0.25);
  scr.translate(0, 0.016, -0.09);
  const face = pBox(0x9fd0ee, 0.29, 0.175, 0.004, 0, 0.108, 0.009);
  face.rotateX(-0.25);
  face.translate(0, 0.016, -0.09);
  const pc = [pBox(0x6b7682, 0.32, 0.018, 0.22, 0, 0.009, 0.02), pBox(0x2f353b, 0.27, 0.006, 0.1, 0, 0.02, 0.0), scr, face];
  return [phone, cam, music, mapG, game, pc];
}

/** 기능 그림(가운데 cx, cy, 크기 s) */
export function fnIcon(q: CanvasRenderingContext2D, i: number, cx: number, cy: number, s: number, color = '#ffffff'): void {
  q.save();
  q.translate(cx, cy);
  q.strokeStyle = q.fillStyle = color;
  q.lineCap = q.lineJoin = 'round';
  q.lineWidth = s * 0.12;
  if (i === 0) {
    q.lineWidth = s * 0.2;
    q.beginPath();
    q.arc(s * 0.28, -s * 0.28, s * 0.62, Math.PI * 0.5, Math.PI);
    q.stroke();
    boardDot(q, -s * 0.32, -s * 0.3, s * 0.15, color);
    boardDot(q, s * 0.3, s * 0.32, s * 0.15, color);
  } else if (i === 1) {
    boardBox(q, -s * 0.45, -s * 0.26, s * 0.9, s * 0.6, s * 0.1, '', color, s * 0.1);
    q.fillRect(-s * 0.16, -s * 0.4, s * 0.32, s * 0.14);
    q.beginPath();
    q.arc(0, s * 0.04, s * 0.17, 0, 7);
    q.stroke();
  } else if (i === 2) {
    boardDot(q, -s * 0.2, s * 0.28, s * 0.15, color);
    boardDot(q, s * 0.28, s * 0.18, s * 0.15, color);
    q.beginPath();
    q.moveTo(-s * 0.07, s * 0.28);
    q.lineTo(-s * 0.07, -s * 0.3);
    q.lineTo(s * 0.4, -s * 0.4);
    q.lineTo(s * 0.4, s * 0.18);
    q.stroke();
  } else if (i === 3) {
    q.beginPath();
    q.arc(0, -s * 0.12, s * 0.28, Math.PI * 0.85, Math.PI * 0.15);
    q.lineTo(0, s * 0.45);
    q.closePath();
    q.stroke();
    boardDot(q, 0, -s * 0.12, s * 0.09, color);
  } else if (i === 4) {
    boardBox(q, -s * 0.48, -s * 0.26, s * 0.96, s * 0.54, s * 0.24, '', color, s * 0.1);
    q.fillRect(-s * 0.32, -s * 0.03, s * 0.24, s * 0.08);
    q.fillRect(-s * 0.24, -s * 0.11, s * 0.08, s * 0.24);
    boardDot(q, s * 0.18, s * 0.07, s * 0.06, color);
    boardDot(q, s * 0.3, -s * 0.06, s * 0.06, color);
  } else {
    boardBox(q, -s * 0.42, -s * 0.38, s * 0.84, s * 0.54, s * 0.06, '', color, s * 0.1);
    q.fillRect(-s * 0.05, s * 0.16, s * 0.1, s * 0.16);
    q.fillRect(-s * 0.26, s * 0.3, s * 0.52, s * 0.09);
  }
  q.restore();
}

/** 기능이 일하는 모습(화면 안 한 칸) */
function scene(q: CanvasRenderingContext2D, i: number, x: number, y: number, w: number, h: number): void {
  boardBox(q, x, y, w, h, 22, ['#1f4a30', '#bfe2f4', '#4a2035', '#e6efd8', '#2c2350', '#dfe8f0'][i]!);
  const cx = x + w / 2;
  const cy = y + h / 2;
  // 그림이 칸 밖(아래 이름 줄)으로 넘치지 않게 — boardBox 가 남긴 둥근 네모를 그대로 오림 틀로 쓴다
  q.save();
  q.clip();
  if (i === 1) {
    boardDot(q, cx, cy + h * 0.9, h * 0.62, '#7fb268');
    q.strokeStyle = '#3f7a3a';
    q.lineWidth = 10;
    q.beginPath();
    q.moveTo(cx, cy + h * 0.32);
    q.lineTo(cx, cy);
    q.stroke();
    for (let k = 0; k < 6; k++) boardDot(q, cx + Math.cos(k * 1.047) * h * 0.13, cy - h * 0.08 + Math.sin(k * 1.047) * h * 0.13, h * 0.085, '#e86a92');
    boardDot(q, cx, cy - h * 0.08, h * 0.08, '#f4cf4a');
  } else if (i === 3) {
    q.strokeStyle = '#ffffff';
    q.lineWidth = 26;
    q.beginPath();
    q.moveTo(x + w * 0.2, y + h * 0.9);
    q.lineTo(x + w * 0.2, cy);
    q.lineTo(x + w * 0.76, cy);
    q.lineTo(x + w * 0.76, y + h * 0.2);
    q.stroke();
    q.strokeStyle = '#3a86d4';
    q.lineWidth = 10;
    q.stroke();
    boardDot(q, x + w * 0.2, y + h * 0.86, 13, '#3a86d4');
    fnIcon(q, 3, x + w * 0.76, y + h * 0.17, h * 0.24, '#d0503a');
  } else if (i === 0) {
    boardDot(q, cx, cy - h * 0.1, h * 0.17, '#f3cfae');
    boardDot(q, cx, cy + h * 0.42, h * 0.27, '#e8c23a');
    q.strokeStyle = '#9fe0b4';
    q.lineWidth = 7;
    for (const k of [0.27, 0.36, 0.45]) {
      q.beginPath();
      q.arc(cx, cy - h * 0.08, h * k, -0.5, 0.5);
      q.stroke();
      q.beginPath();
      q.arc(cx, cy - h * 0.08, h * k, Math.PI - 0.5, Math.PI + 0.5);
      q.stroke();
    }
  } else if (i === 2) {
    for (let k = 0; k < 9; k++) {
      const a = h * (0.18 + 0.3 * Math.abs(Math.sin(k * 1.9)));
      boardBox(q, x + w * (0.12 + k * 0.088), cy - a / 2, w * 0.045, a, 6, '#f0a0bf');
    }
  } else if (i === 4) {
    for (const [a, b, col] of [[0.2, 0.7, '#e8c23a'], [0.42, 0.5, '#7ad0a0'], [0.64, 0.7, '#7ad0a0'], [0.8, 0.35, '#e86a92']] as const) boardBox(q, x + w * a - 22, y + h * b - 22, 44, 44, 8, col);
  } else for (let k = 0; k < 4; k++) boardBox(q, x + w * 0.14, y + h * (0.2 + k * 0.17), w * [0.7, 0.55, 0.64, 0.4][k]!, h * 0.08, 6, '#7f93a6');
  q.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);

  // ── 받침대와 큰 기기 ──
  st.put([...SPOT.map(([x, , z]) => pCyl(0xf2e6ea, 0.2, 0.05, 'y', x, 0.025, z, 36)), pBox(0x7a553a, 0.62, 0.06, 0.34, 0, 0.03, -0.16)], M.paint);
  st.put([pSlab(0x2b2f36, 0.74, 1.34, 0.07, 0.09, 0, 0.73, -0.16)], M.metal);
  st.tg(T.labels.phone!, 0, 0.09, 0.04);
  D.fns.forEach((f, i) => st.tg(f, SPOT[i]![0], 0.07, SPOT[i]![2] + 0.215));

  const inK = Array<number>(N).fill(0);
  const got = Array<boolean>(N).fill(false);
  let pick = Array<boolean>(N).fill(false);
  let run: number[] = [];
  let ask = 0;

  const screen = new Board(520, 960, 0.66, 1.218, (q, w, h) => {
    boardBg(q, w, h, '#1b2230');
    if (run.length) {
      const n = run.length;
      const ph = (h - 150) / n - 24;
      run.forEach((f, k) => {
        const y = 60 + k * (ph + 24);
        scene(q, f, 30, y, w - 60, ph - 60);
        boardText(q, D.fns[f]!, w / 2, y + ph - 26, 40, '#ffffff', 'center', w - 60);
      });
      return;
    }
    for (let i = 0; i < N; i++) {
      const x = 145 + (i % 2) * 230;
      const y = 190 + Math.floor(i / 2) * 270;
      boardBox(q, x - 82, y - 82, 164, 164, 36, got[i] ? COL[i]! : 'rgba(255,255,255,.05)', got[i] ? '' : 'rgba(255,255,255,.35)', 4);
      if (got[i]) fnIcon(q, i, x, y, 104);
      boardText(q, D.fns[i]!, x, y + 112, 36, got[i] ? '#ffffff' : 'rgba(255,255,255,.45)', 'center', 214);
    }
  });
  screen.mesh.position.set(0, 0.73, -0.122);
  st.g.add(screen.mesh);
  const objs = things().map((g, i) => {
    const m = new THREE.Mesh(mergeGeos(g), M.paint);
    m.position.set(...SPOT[i]!);
    st.g.add(m);
    return m;
  });

  let putTg: ReturnType<typeof toggles> | null = null;
  let useTg: ReturnType<typeof toggles> | null = null;
  let boxA: HTMLElement | null = null;
  let boxB: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let askEl: HTMLElement | null = null;
  let nextB: HTMLButtonElement | null = null;
  let goB: HTMLButtonElement | null = null;
  const asks = (): typeof D.easyAsks | typeof D.normalAsks => (lab.easy ? D.easyAsks : D.normalAsks);
  const full = (): boolean => got.every(Boolean);

  const paint = (): void => {
    putTg?.paint(got);
    useTg?.paint(pick);
    if (count) count.textContent = fill(D.count, { 수: got.filter(Boolean).length });
    if (boxA) boxA.style.display = full() ? 'none' : '';
    if (boxB) boxB.style.display = full() ? '' : 'none';
    if (askEl) askEl.textContent = `${fill(D.ask, { 수: ask + 1 })} — ${asks()[ask]!.t}`;
    if (nextB) nextB.style.display = solved && ask < 2 ? '' : 'none';
    if (goB) goB.style.display = solved ? 'none' : '';
    screen.redraw();
  };
  let solved = false;
  const insert = (i: number): void => {
    if (got[i]) return;
    got[i] = true;
    lab.res?.set(full() ? 'ok' : 'info', full() ? D.full : fill(D.in, { 기능: D.fns[i]! }));
    paint();
  };
  const choose = (i: number): void => {
    if (solved) return;
    pick[i] = !pick[i];
    run = [];
    lab.res?.set('', '');
    paint();
  };
  const go = (): void => {
    const A = asks()[ask]!;
    const on = pick.flatMap((v, i) => (v ? [i] : []));
    if (!on.length) return void lab.res?.set('bad', D.none);
    run = on.slice(0, 2);
    const missing = A.need.filter((n) => !pick[n]);
    const extra = on.filter((n) => !A.need.includes(n));
    if (missing.length) {
      // 알맞은 것이 하나라도 있으면 「무엇이 모자란지」, 없으면 맞지 않는다고
      const miss = A.miss as Record<number, string>;
      lab.res?.set('bad', missing.length === A.need.length && A.need.length > 1 ? D.wrongBoth : miss[missing[0]!]!);
    } else if (extra.length) lab.res?.set('bad', fill(D.extra, { 기능: extra.map((n) => D.fns[n]!).join(', ') }));
    else {
      solved = true;
      run = [...A.need];
      lab.res?.set('ok', ask === 2 ? `${A.ok} ${D.success}` : A.ok);
      lab.demoing = false;
    }
    paint();
  };
  const next = (): void => {
    ask = Math.min(2, ask + 1);
    pick = Array<boolean>(N).fill(false);
    run = [];
    solved = false;
    lab.res?.set('', '');
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: st.W(0.25, 1.35, 2.7), target: st.W(0, 0.6, 0) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      count = el('p', 'bl-count');
      p.body.appendChild(count);
      boxA = el('div');
      boxA.appendChild(el('div', 'bl-sec', D.put));
      putTg = toggles(boxA, D.fns, 'put', (i) => (lab.user(), insert(i)));
      const all = el('div', 'bl-row');
      all.appendChild(
        btn(D.all, 'all', () => {
          lab.user();
          for (let i = 0; i < N; i++) insert(i);
        })
      );
      boxA.appendChild(all);
      boxB = el('div');
      askEl = el('p', 'bl-tip');
      boxB.appendChild(askEl);
      useTg = toggles(boxB, D.fns, 'use', (i) => (lab.user(), choose(i)));
      p.body.append(boxA, boxB);
      const r = addRow(p, (goB = btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary')), (nextB = btn(D.next, 'next', () => (lab.user(), next()), 'mk-btn mk-btn-primary')));
      boxB.appendChild(r);
    },
    reset: () => {
      got.fill(false);
      pick = Array<boolean>(N).fill(false);
      run = [];
      ask = 0;
      solved = false;
      paint();
    },
    demo: () => {
      for (let i = 0; i < N; i++) lab.after(0.6 + i * 0.55, () => insert(i));
      const need = asks()[0]!.need;
      need.forEach((n, k) => lab.after(5.0 + k * 0.9, () => choose(n)));
      lab.after(7.2, go);
    },
    exit: () => {
      putTg = useTg = null;
      boxA = boxB = count = askEl = nextB = goB = null;
    }
  });

  let show = 0;
  let was = -1;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 물건이 하나씩 들어갔다가 다시 나온다
        show = (show + d * 0.55) % 10;
        const n = show < 7 ? Math.min(N, Math.floor(show)) : show < 9 ? N : 0;
        if (n !== was) {
          was = n;
          for (let i = 0; i < N; i++) got[i] = i < n;
          screen.redraw();
        }
      } else was = -1;
      objs.forEach((m, i) => {
        inK[i] = ease(inK[i]!, got[i] ? 1 : 0, d, 4.5);
        const k = inK[i]!;
        const [x, y, z] = SPOT[i]!;
        // 받침에서 떠올라 화면 앞까지 가며 작아진다
        m.position.set(x * (1 - k), y + k * 0.62 + Math.sin(k * Math.PI) * 0.3, z + (0.0 - z) * k);
        m.scale.setScalar(Math.max(0.001, 1 - k * 1.02));
        m.visible = k < 0.97;
        m.rotation.y = k * 2.2;
      });
      void t;
    },
    dispose: () => lab.dispose()
  };
}
