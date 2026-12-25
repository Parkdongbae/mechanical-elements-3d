// parts-cap 콘덴서 — 스위치 ①(모으기) / 가운데 / ②(내보내기). 셈은 값 표 E2-066·R-05(체험용):
//   모으기: 전압이 3 V 로 1초마다 남은 차이의 약 37 % 만 남게 다가감. 내보내기: (전압 − 2 V)가 1초마다 약 37 % 로 줄고, 2 V 근처에서 멈춘다.
//   전류 = 차이 ÷ 100 Ω. 저항기는 두 길이 함께 쓰는 가운데 가지에 있다. 전류가 0.5 mA 아래면 멈춘 것으로 본다(알갱이·불빛 없음 — 가득 모은 뒤 내보내면 3초).
// 실패: 콘덴서가 거꾸로(회로를 끊음) · 모으지 않고 내보내기.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, canvasTex, cylG, ease, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, schemBoard, wireG, C_COLOR } from '../common';
import { E_CAP as E, STATIONS, SYM, fill } from '../data';
import { SLOTS } from '../zone';
import { LED_H, Led, RES_H, RES_PATH, WY, fixedCells, fixedResistor, moved } from '../gear';
import { HOT, INK, arrowHead, drawSym, text } from '../sym';

const V_ON = 2;
const V_BAT = 3;
const I_MIN = 0.5;

export function buildCap(c: Ctx): Part {
  const t = STATIONS['parts-cap'];
  const s = SLOTS['parts-cap'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const FZ = 0.36;
  const PZ = 0.2;
  const RZ = 0.05;
  const CZ = -0.16;
  const BZ = -0.34;
  const D = 0.14;
  const RX = 0.92;
  f.S(boxG(2.02, 0.02, 0.92, 0, 0.01, 0.02), M.pcb);
  // 왼쪽: 전지 두 칸(+ 가 오른쪽)
  const BX = -0.54;
  fixedCells(c, f, 2, BX, 0.1, FZ);
  f.S(boxG(0.52, 0.04, 0.12, BX, 0.04, FZ), M.black);
  // 가운데 가지: 스위치 축 → 저항기 → 콘덴서 → 뒤쪽 줄
  const RK = 0.55;
  fixedResistor(c, f, 0, 0.022, RZ, RK, Math.PI / 2);
  const ry = WY * RK + 0.022;
  f.S(mergeGeos([cylG(0.022, 0.03, 0.07, 0, 0.02, PZ, 16), cylG(0.018, 0.024, 0.066, -D, 0.02, PZ + D, 14), cylG(0.018, 0.024, 0.066, D, 0.02, PZ + D, 14)]), M.brass);
  // 오른쪽: 발광 다이오드(+ 가 왼쪽)
  const LX = 0.52;
  const led = new Led(c, f.g, LX, FZ);
  led.g.rotation.y = Math.PI;
  led.g.position.y = 0.02;
  const y = WY + 0.02;
  const C1: P3 = [-D, 0.075, PZ + D];
  const C2: P3 = [D, 0.075, PZ + D];
  const wA: P3[] = [[BX + 0.24, 0.1, FZ], [BX + 0.3, y, FZ], C1];
  const wB: P3[] = [C2, [D + 0.08, y, FZ], [LX - LED_H, y, FZ]];
  const wC: P3[] = [[LX + LED_H, y, FZ], [RX, y, FZ], [RX, y, BZ], [0, y, BZ]];
  const wD: P3[] = [[0, y, BZ], [-RX, y, BZ], [-RX, y, FZ], [BX - 0.3, y, FZ], [BX - 0.24, 0.1, FZ]];
  const wM1: P3[] = [[0, 0.07, PZ], [0, ry, RZ + RES_H * RK]];
  const wM2: P3[] = [[0, ry, RZ - RES_H * RK], [0, 0.04, CZ + 0.06]];
  const wM3: P3[] = [[0, 0.04, CZ - 0.06], [0, y, BZ]];
  f.S(mergeGeos([wA, wB, wC, wD, wM1, wM2, wM3].map((w) => wireG(w, 0.011))), M.wire);
  // 스위치 날
  const lever = rigid([[boxG(0.018, 0.01, 0.21, 0, 0, 0.1), M.copper], [cylG(0.013, 0.013, 0.07, 0, 0, 0.2, 10), M.black]]);
  lever.position.set(0, 0.095, PZ);
  f.g.add(lever);
  // 전해 콘덴서(로컬 +z 가 + 쪽)
  const cap = new THREE.Group();
  const face = canvasTex(128, 128, (g) => {
    g.fillStyle = '#c9d1d4';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#7d878c';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(20, 64);
    g.lineTo(108, 64);
    g.stroke();
    text(g, '+', 64, 96, 62, '#c0392b', 'center', 0, 900);
    text(g, '−', 64, 30, 62, '#1c2b4a', 'center', 0, 900);
  });
  cap.add(
    rigid([
      [cylG(0.088, 0.088, 0.24, 0, 0.055, 0, 30), M.blue],
      [mergeGeos([cylG(0.09, 0.09, 0.012, 0, 0.055, 0, 30), cylG(0.09, 0.09, 0.008, 0, 0.29, 0, 30)]), M.lead],
      [new THREE.CylinderGeometry(0.0895, 0.0895, 0.21, 10, 1, true, Math.PI - 0.32, 0.64).translate(0, 0.175, 0), M.white],
      [new THREE.CylinderGeometry(0.0895, 0.0895, 0.05, 10, 1, true, -0.3, 0.6).translate(0, 0.23, 0), M.red]
    ])
  );
  const topM = new THREE.Mesh(new THREE.CircleGeometry(0.082, 28).rotateX(-Math.PI / 2).translate(0, 0.2995, 0), new THREE.MeshBasicMaterial({ map: face }));
  cap.add(topM);
  cap.position.set(0, 0, CZ);
  f.g.add(cap);
  f.label(t.labels.battery!, BX, 0.225, FZ - 0.02);
  f.label(t.labels.cap!, 0.33, 0.27, CZ);
  f.label(t.labels.led!, LX, 0.045, FZ + 0.13);
  f.label(t.labels.p1!, -D - 0.05, 0.045, PZ + D + 0.12);
  f.label(t.labels.p2!, D + 0.06, 0.045, PZ + D + 0.2);
  f.label(t.labels.res!, 0.22, 0.05, RZ);

  /** 스위치: 0 = ① · 1 = 가운데 · 2 = ② */
  const S = { sw: 1, ang: 0, rev: false, turn: 0, v: 2, from: 0, time: 0, mode: '' as '' | 'in' | 'out', cur: 0, said: false };
  const inPath: P3[] = [[BX + 0.23, 0.156, FZ], ...wA, [-D, 0.105, PZ + D], [0, 0.105, PZ], ...wM1];
  const mid: P3[] = [...moved(RES_PATH.map(([a, b, d]) => [a * RK, b * RK, d] as P3), 0, RZ, Math.PI / 2, 0.022), ...wM2, [0, 0.15, CZ], ...wM3];
  const charge = new Flow(c.beads, 40, [...inPath, ...mid, ...wD, [BX - 0.23, 0.156, FZ]], f.g.matrixWorld, 0.0135);
  const drain = new Flow(c.beads, 34, [[0, 0.105, PZ], ...wM1, ...mid, ...[...wC].reverse(), ...moved([...Led.path()].reverse(), LX, FZ, Math.PI, 0.02), ...[...wB].reverse(), [D, 0.105, PZ + D]], f.g.matrixWorld, 0.0135);

  const board = schemBoard(c, f, -0.28, 1.24, 0.62, (g, _W, H) => {
    const x0 = 110;
    const xm = 400;
    const x1 = 690;
    const y0 = 80;
    const y1 = H - 62;
    const ln = (...p: number[]): void => {
      g.beginPath();
      g.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
      g.stroke();
    };
    g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = 7;
    g.lineJoin = g.lineCap = 'round';
    const sym = (k: 'battery' | 'led' | 'res', x: number, yy: number, a: number, rot: number, n = 1, lit = 0): void => {
      g.save();
      g.translate(x, yy);
      g.rotate(rot);
      g.strokeStyle = INK;
      drawSym(g, { k, n, lit }, a);
      g.restore();
      g.lineWidth = 7;
      g.strokeStyle = g.fillStyle = INK;
    };
    const ym = (y0 + y1) / 2;
    sym('battery', x0, ym, 54, -Math.PI / 2, 2);
    ln(x0, ym - 54, x0, y0, xm - 62, y0);
    ln(x0, ym + 54, x0, y1, x1, y1, x1, ym + 54);
    sym('led', x1, ym, 54, Math.PI / 2, 1, S.mode === 'out' ? Math.min(1, S.cur / 14) : 0);
    ln(x1, ym - 54, x1, y0, xm + 62, y0);
    // 스위치 날
    const py = y0 + 66;
    const tip = S.sw === 0 ? [xm - 62, y0] : S.sw === 2 ? [xm + 62, y0] : [xm, y0 - 8];
    g.lineWidth = 8;
    ln(xm, py, tip[0]!, tip[1]!);
    g.lineWidth = 7;
    for (const [x, yy] of [[xm - 62, y0], [xm + 62, y0], [xm, py]]) {
      g.beginPath();
      g.arc(x!, yy!, 9, 0, 7);
      g.fill();
    }
    text(g, '①', xm - 62, y0 - 34, 34, INK);
    text(g, '②', xm + 62, y0 - 34, 34, INK);
    sym('res', xm, py + 62, 50, Math.PI / 2);
    ln(xm, py, xm, py + 12);
    const cy = py + 172;
    ln(xm, py + 112, xm, cy - 32);
    g.strokeRect(xm - 74, cy - 32, 148, 64);
    text(g, SYM.cap, xm, cy + 1, 32, INK);
    ln(xm, cy + 32, xm, y1);
    g.fillStyle = S.rev ? '#c0392b' : INK;
    text(g, S.rev ? SYM.minus : SYM.plus, xm - 28, cy - 50, 34, S.rev ? '#c0392b' : INK);
    text(g, S.rev ? SYM.plus : SYM.minus, xm - 28, cy + 52, 34, S.rev ? '#c0392b' : INK);
    text(g, SYM.battery, x0 + 48, ym, 30, INK, 'left');
    text(g, SYM.res, xm + 32, py + 62, 30, INK, 'left');
    text(g, SYM.led, x1 - 40, ym + 66, 28, INK, 'right');
    if (S.mode) {
      g.fillStyle = HOT;
      const a = 14;
      if (S.mode === 'in') {
        arrowHead(g, (x0 + xm - 62) / 2, y0, 0, a);
        arrowHead(g, (x0 + xm) / 2, y1, Math.PI, a);
      } else {
        arrowHead(g, (x1 + xm + 62) / 2, y0, 0, a);
        arrowHead(g, (x1 + xm) / 2, y1, Math.PI, a);
      }
    }
    // 전압 막대
    const gx = 850;
    const gh = y1 - y0;
    g.fillStyle = 'rgba(36,72,58,.14)';
    g.fillRect(gx, y0, 66, gh);
    g.fillStyle = S.v > V_ON + 0.03 ? '#e0861a' : '#7ba58a';
    g.fillRect(gx, y1 - (gh * S.v) / V_BAT, 66, (gh * S.v) / V_BAT);
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.strokeRect(gx, y0, 66, gh);
    const yo = y1 - (gh * V_ON) / V_BAT;
    ln(gx - 18, yo, gx + 84, yo);
    text(g, '3 V', gx + 78, y0 + 8, 28, INK, 'left');
    text(g, '2 V', gx + 90, yo, 28, INK, 'left');
    text(g, E.volt, gx + 26, y1 + 34, 26, INK);
  });
  photoStand(c, f, { lx: 0.98, lz: -0.55, width: 0.42 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  let ps: { set(i: number): void } | null = null;
  let bv: { set(k: number, text?: string, color?: string): void } | null = null;
  let bt: { set(k: number, text?: string, color?: string): void } | null = null;
  const setSw = (l: StationLab, i: number): void => {
    if (i === 0 && S.rev) {
      S.sw = 1;
      return l.fail(E.badRev, E.hintRev);
    }
    if (i === S.sw) return;
    S.sw = i;
    S.said = false;
    if (i === 0) l.info(E.charging);
    else if (i === 1) {
      if (l.kind() !== 'ok') l.say('', '');
    } else {
      S.from = S.v;
      if (S.v <= V_ON + 0.1) return l.fail(E.badEmpty, E.hintEmpty);
      S.time = 0;
      l.info(E.releasing);
    }
  };
  const flip = (l: StationLab): void => {
    S.rev = !S.rev;
    S.sw = 1;
    S.v = 0;
    S.time = 0;
    l.info(E.flipped);
  };
  const lab = new StationLab(c, {
    t,
    color: C_COLOR,
    view: f.view(2.4, 1.5, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['exp', 'simple'],
    ui(l, host) {
      ps = l.pick(host, E.sw, E.sws, 'sw', (i) => setSw(l, i));
      l.row(host, l.btn(E.flip, 'flip', () => flip(l)));
      bv = l.bar(host, E.volt);
      bt = l.bar(host, E.time);
    },
    paint() {
      ps?.set(S.sw);
    },
    reset(l) {
      Object.assign(S, { sw: 1, rev: !l.easy, v: 0, time: 0, said: false, mode: '', cur: 0 });
    },
    demo(l) {
      if (S.rev) l.after(0.6, () => flip(l));
      l.after(1.4, () => setSw(l, 0));
      l.after(6.2, () => setSw(l, 2));
      l.after(12, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { sw: 0, rev: false, v: 2, time: 0, said: true });
    },
    closed() {
      ps = bv = bt = null;
    },
    state: () => ({ sw: S.sw, rev: S.rev, v: +S.v.toFixed(2), mode: S.mode, time: +S.time.toFixed(1), beads: charge.running || drain.running, lit: S.mode === 'out' })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  const ANG = [-Math.PI / 4, 0, Math.PI / 4];
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const open = lab.isOpen();
      const to = ANG[S.sw]!;
      const before = S.ang;
      S.ang = Math.abs(to - S.ang) < 0.05 ? to : ease(S.ang, to, dt, 14);
      const arrived = S.ang === to;
      lever.rotation.y = S.ang;
      S.turn = ease(S.turn, S.rev ? Math.PI : 0, dt, 9);
      cap.rotation.y = S.turn;
      S.mode = '';
      S.cur = 0;
      if (arrived && before === to && !S.rev) {
        if (S.sw === 0) {
          const i = (V_BAT - S.v) * 10;
          if (i > I_MIN) {
            S.mode = 'in';
            S.cur = i;
            S.v = V_BAT - (V_BAT - S.v) * Math.exp(-dt);
          } else {
            S.v = V_BAT;
            if (open && !S.said) {
              S.said = true;
              lab.info(E.full);
            } else if (!open) S.sw = 2;
          }
        } else if (S.sw === 2) {
          const i = (S.v - V_ON) * 10;
          if (i > I_MIN) {
            S.mode = 'out';
            S.cur = i;
            S.v = V_ON + (S.v - V_ON) * Math.exp(-dt);
            S.time += dt;
          } else if (open) {
            if (!S.said && S.time > 0.05) {
              S.said = true;
              if (S.from >= 2.9) lab.win(E.ok, E.why, E.whyBad);
              else lab.fail(E.half, E.hintEmpty);
            }
          } else S.sw = 0;
        }
      }
      led.set(S.mode === 'out' ? S.cur / 20 : 0);
      charge.run(dt, S.mode === 'in' ? 0.04 + S.cur * 0.018 : 0);
      // 내보낼 때는 콘덴서의 + 쪽에서 나와 스위치 쪽으로 — 길을 거꾸로 돈다
      drain.run(dt, S.mode === 'out' ? -(0.04 + S.cur * 0.024) : 0);
      bv?.set(S.v / V_BAT, `${S.v.toFixed(1)} V`, S.v > V_ON ? 'rgba(224,134,26,.85)' : '');
      bt?.set(S.time / 5, fill(E.sec, { 수: S.time.toFixed(1) }), 'rgba(207,95,74,.85)');
      board.sync([S.sw, S.rev, S.mode, Math.round(S.v * 25), Math.round(S.cur * 2)].join());
    }
  };
}
