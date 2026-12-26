// semi-ic 집적 회로 — 1 칩 속 들여다보기(부분들을 선으로 이어야 회로가 된다, 값 표 E1-058·059, E2-024), 2 스위치 둘로 판단하기(한 줄 = 그리고, 나란히 = 또는, 진리표).
// 1 의 길: 전지 + → 오른쪽 다리 → 저항 부분 → 트랜지스터 부분 → 왼쪽 다리 → 전지 −. 콘덴서 부분은 곁길 — 직류가 계속 흐르지 않으므로 알갱이가 지나지 않는다.
// 2 의 길: 전지 + → 스위치 가·나(한 줄 또는 나란히) → 저항기 → 발광 다이오드 → 전지 −. 표의 칸은 그 경우를 정말 켜 본 때에만 회로 상태에서 바로 채운다.
// 실패: 뚜껑이 덮인 채 잇기 · 잇지 않고 전지 잇기 · 할 일에 맞지 않는 회로 고르기.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Board, Flow, StationLab, boxG, ease, el, fitView, frameOf, gridPaper, light, mergeGeos, photoStand, plinth, register, rigid, standBoard, tagSheet, wireG, D_COLOR } from '../common';
import { E_IC as E, STATIONS, SYM, UI } from '../data';
import { SLOTS } from '../zone';
import { type Host, KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, WY, fixed, fixedCells, moved, resistorParts, reversed } from '../gear';
import { HOT, INK, arrowHead, dot, line, symAt, text } from '../sym';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';

type Kind = 0 | 1;

export function buildIc(c: Ctx): Part {
  const t = STATIONS['semi-ic'];
  const s = SLOTS['semi-ic'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const S = {
    stage: 0,
    done: [false, false],
    // 1 칩
    lid: false,
    wire: 0,
    power: false,
    used: [false, false],
    live: false,
    // 2 판단
    kind: 0 as Kind,
    task: 0,
    sw: [false, false],
    seen: [[-1, -1, -1, -1], [-1, -1, -1, -1]],
    lit: false,
    named: true
  };
  const B = 0.02;
  const y = WY + B;
  f.S(boxG(2.9, B, 1.24, 0, B / 2, 0.12), M.pcb);

  /** 단계마다 통째로 켜고 끄는 묶음 */
  const stageGroup = (): { g: THREE.Group; put: Host['put']; close(): void } => {
    const g = new THREE.Group();
    const st = new THREE.Group();
    g.add(st);
    f.g.add(g);
    return {
      g,
      put: (geo, mat) => void st.add(new THREE.Mesh(geo, mat)),
      close: () => {
        mergeStatic(st);
        collapseStatics(st);
      }
    };
  };

  // ═════════ 1 칩 속 ═════════
  const A = stageGroup();
  const CX = 0.15;
  const BW = 0.94;
  A.put(boxG(BW, 0.08, 0.5, CX, 0.15, 0), M.black);
  A.put(boxG(0.76, 0.02, 0.34, CX, 0.2, 0), M.silicon);
  const legs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++)
    for (const d of [-1, 1]) legs.push(boxG(0.05, 0.02, 0.09, CX - 0.36 + i * 0.12, 0.15, d * 0.285), boxG(0.05, 0.15, 0.02, CX - 0.36 + i * 0.12, 0.085, d * 0.33));
  A.put(mergeGeos(legs), M.lead);
  const DY = 0.213;
  const PR: P3 = [CX + 0.34, DY, 0.13];
  const PL: P3 = [CX - 0.34, DY, 0.13];
  const R1: P3 = [CX + 0.26, DY, 0.05];
  const R0: P3 = [CX + 0.08, DY, 0.05];
  const T1: P3 = [CX - 0.05, DY, 0.05];
  const T0: P3 = [CX - 0.23, DY, 0.05];
  const C1: P3 = [CX + 0.08, DY, -0.1];
  const C0: P3 = [CX - 0.08, DY, -0.1];
  A.put(mergeGeos([PR, PL].map((p) => boxG(0.07, 0.012, 0.05, p[0], DY - 0.002, p[2]))), M.gold);
  // 저항 부분(구불구불한 길) · 트랜지스터 부분(세 줄) · 콘덴서 부분(마주 본 두 판)
  const zig: P3[] = [R1];
  for (let i = 0; i < 6; i++) zig.push([R1[0] - 0.02 - i * 0.028, DY, i % 2 ? 0.02 : 0.08]);
  zig.push(R0);
  A.put(wireG(zig, 0.007), M.cream);
  A.put(mergeGeos([boxG(0.05, 0.02, 0.1, T1[0] - 0.02, DY, 0.05), boxG(0.05, 0.02, 0.1, T0[0] + 0.02, DY, 0.05)]), M.nType);
  A.put(boxG(0.09, 0.02, 0.1, (T0[0] + T1[0]) / 2, DY, 0.05), M.pType);
  A.put(mergeGeos([boxG(0.05, 0.02, 0.1, C1[0] - 0.03, DY, -0.1), boxG(0.05, 0.02, 0.1, C0[0] + 0.03, DY, -0.1)]), M.brass);
  // 전지와 두 다리
  const ZB = 0.58;
  fixedCells(c, A.put, 2, CX, ZB, 0.11);
  const legR: P3 = [CX + 0.36, 0.06, 0.345];
  const legL: P3 = [CX - 0.36, 0.06, 0.345];
  const wOut: P3[] = [[CX + 0.24, 0.11, ZB], [CX + 0.36, y, ZB], legR];
  const wIn: P3[] = [legL, [CX - 0.36, y, ZB], [CX - 0.24, 0.11, ZB]];
  A.close();
  // 전지 전선은 이을 때만 있다
  const cable = new THREE.Mesh(mergeGeos([wOut, wIn].map((w) => wireG(w, 0.012))), M.wire);
  A.g.add(cable);
  const links: [P3, P3][] = [[PR, R1], [R0, T1], [T0, PL], [R0, C1], [C0, PL]];
  const arc = ([a, b]: [P3, P3]): P3[] => Array.from({ length: 9 }, (_, i) => {
    const k = i / 8;
    return [a[0] + (b[0] - a[0]) * k, DY + 0.01 + Math.sin(k * Math.PI) * 0.075, a[2] + (b[2] - a[2]) * k] as P3;
  });
  const flat = ([a, b]: [P3, P3]): P3[] => [[a[0], DY + 0.012, a[2]], [b[0], DY + 0.012, a[2]], [b[0], DY + 0.012, b[2]]];
  const gold = new THREE.Mesh(mergeGeos(links.map((l) => wireG(arc(l), 0.005))), M.gold);
  const alu = new THREE.Mesh(
    mergeGeos(
      links.flatMap((l) => {
        const [p, q, r] = flat(l) as [P3, P3, P3];
        return [boxG(Math.abs(q[0] - p[0]) + 0.024, 0.006, 0.024, (p[0] + q[0]) / 2, p[1], p[2]), boxG(0.024, 0.006, Math.abs(r[2] - q[2]) + 0.024, q[0], p[1], (q[2] + r[2]) / 2)];
      })
    ),
    M.lead
  );
  A.g.add(gold, alu);
  const inside = tagSheet(
    [
      { text: t.labels.res!, pos: [CX + 0.42, 0.36, -0.02], color: D_COLOR },
      { text: t.labels.tr!, pos: [CX - 0.42, 0.36, -0.02], color: D_COLOR },
      { text: t.labels.cap!, pos: [CX, 0.4, -0.2], color: D_COLOR }
    ],
    0.034
  );
  A.g.add(inside);
  A.g.add(tagSheet([{ text: t.labels.battery!, pos: [CX, 0.06, ZB + 0.1], color: D_COLOR }, { text: t.labels.leg!, pos: [CX + 0.5, 0.06, 0.36], color: D_COLOR }], 0.045));
  const lid = rigid([[boxG(BW, 0.1, 0.5, 0, 0, 0), M.black], [new THREE.CylinderGeometry(0.026, 0.026, 0.004, 18).translate(-0.38, 0.052, 0.12), M.grey]]);
  A.g.add(lid);
  let lidK = 0;
  const chipPath = (w: number): P3[] => {
    const via = (i: number): P3[] => (w === 1 ? arc(links[i]!) : flat(links[i]!));
    const up = (p: P3): P3 => [p[0], p[1] + 0.012, p[2]];
    return [[CX - 0.22, 0.166, ZB], [CX + 0.22, 0.166, ZB], ...wOut, [legR[0], 0.16, 0.34], [legR[0], 0.2, 0.2], ...via(0), ...zig.map(up), ...via(1), up(T1), up(T0), ...via(2), [legL[0], 0.2, 0.2], [legL[0], 0.16, 0.34], ...wIn];
  };
  const chipFlow = new Flow(c.beads, 34, chipPath(1), f.g.matrixWorld, 0.0115);

  // ═════════ 2 스위치 둘 ═════════
  const L = stageGroup();
  const LB = -0.3;
  const ax = 0.78;
  const bx = 0.38;
  const za = 0.02;
  const zb = 0.42;
  const zm = 0.22;
  const XR = 1.12;
  const XM = 0.06;
  const rx = -0.26;
  const lx = -0.72;
  const XL = -1.14;
  fixedCells(c, L.put, 2, 0, LB, 0.11);
  const host2: Host = { dyn: L.g, put: L.put };
  const ka = new Knife(c, host2, ax, za, B);
  const kb = new Knife(c, host2, bx, zb, B);
  fixed(L.put, resistorParts(M), rx, B, zm);
  const led = new Led(c, L.g, lx, zm, { color: 0x30d060 });
  led.g.position.y = B;
  const bat: P3[] = [[-0.22, 0.166, LB], [0.22, 0.166, LB]];
  const w0: P3[] = [[0.24, 0.11, LB], [0.34, y, LB], [XR, y, LB], [XR, y, za]];
  const wa: P3[] = [[XR, y, za], [ax + KNIFE_H, 0.075, za]];
  const wbOut: P3[] = [[bx - KNIFE_H, 0.075, zb], [XM, y, zb], [XM, y, zm]];
  const wr: P3[] = [[XM, y, zm], [rx + RES_H, y, zm]];
  const wl: P3[] = [[rx - RES_H, y, zm], [lx + LED_H, y, zm]];
  const wz: P3[] = [[lx - LED_H, y, zm], [XL, y, zm], [XL, y, LB], [-0.34, y, LB], [-0.24, 0.11, LB]];
  L.put(mergeGeos([w0, wa, wbOut, wr, wl, wz].map((w) => wireG(w, 0.012))), M.wire);
  L.close();
  // 한 줄: 가 → 나 / 나란히: 오른쪽 기둥에서 나로, 가에서 왼쪽 기둥으로
  const mid = 0.58;
  const ser: P3[] = [[ax - KNIFE_H, 0.075, za], [mid, y, za], [mid, y, zb], [bx + KNIFE_H, 0.075, zb]];
  const parB: P3[] = [[XR, y, za], [XR, y, zb], [bx + KNIFE_H, 0.075, zb]];
  const parA: P3[] = [[ax - KNIFE_H, 0.075, za], [XM, y, za], [XM, y, zm]];
  const wires = [new THREE.Mesh(wireG(ser, 0.012), M.wire), new THREE.Mesh(mergeGeos([wireG(parB, 0.012), wireG(parA, 0.012)]), M.wire)];
  L.g.add(...wires);
  L.g.add(
    tagSheet(
      [
        { text: t.labels.swA!, pos: [ax + 0.02, 0.045, za + 0.13], color: D_COLOR },
        { text: t.labels.swB!, pos: [bx, 0.045, zb + 0.13], color: D_COLOR },
        { text: t.labels.lres!, pos: [rx, 0.045, zm + 0.13], color: D_COLOR },
        { text: t.labels.led!, pos: [lx, 0.045, zm + 0.13], color: D_COLOR },
        { text: t.labels.battery!, pos: [0, 0.21, LB], color: D_COLOR }
      ],
      0.045
    )
  );
  const over = (x: number, z: number): P3[] => [[x + KNIFE_H, 0.1, z], [x - KNIFE_H, 0.1, z]];
  const tail: P3[] = [...wr, ...moved(reversed(RES_PATH), rx, zm, 0, B), ...wl, ...moved(Led.path(), lx, zm, 0, B), ...wz];
  const fs = new Flow(c.beads, 40, [...bat, ...w0, ...wa, ...over(ax, za), ...ser, ...over(bx, zb), ...wbOut, ...tail], f.g.matrixWorld, 0.0145);
  const fa = new Flow(c.beads, 24, [...bat, ...w0, ...wa, ...over(ax, za), ...parA, ...tail], f.g.matrixWorld, 0.0145);
  const fb = new Flow(c.beads, 24, [...bat, ...w0, ...parB, ...over(bx, zb), ...wbOut, ...tail], f.g.matrixWorld, 0.0145);

  // ═════════ 뒤 그림판 ═════════
  const board = new Board(1200, 440, 1.8, 0.66, (g, W, H) => {
    gridPaper(g, W, H, c.bright, D_COLOR);
    g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = 7;
    g.lineJoin = g.lineCap = 'round';
    if (S.stage === 0) {
      const now = !S.lid ? 0 : S.wire ? 2 : 1;
      for (let i = 0; i < 3; i++) {
        const x = 30 + i * 385;
        g.fillStyle = i === now ? 'rgba(138,92,196,.2)' : 'rgba(255,255,255,.35)';
        g.fillRect(x, 30, 370, 300);
        g.strokeStyle = i === now ? '#8a5cc4' : 'rgba(29,67,80,.35)';
        g.lineWidth = i === now ? 8 : 4;
        g.strokeRect(x, 30, 370, 300);
        text(g, E.legend[i]!, x + 185, 66, 34, INK, 'center', 350);
        chipSketch(g, x + 185, 205, i);
      }
      text(g, E.notes[now]!, W / 2, 384, 34, INK, 'center', W - 70);
      return;
    }
    // 왼쪽 회로도
    const x0 = 80;
    const x1 = 690;
    const y0 = 96;
    const y1 = 350;
    const o = { a: 50, fs: 30, dy: 46 };
    symAt(g, { k: 'battery', n: 2, name: SYM.battery }, 385, y0 - 6, { a: 50, fs: 30, dy: 58 });
    line(g, 435, y0 - 6, x1, y0 - 6, x1, 250);
    line(g, 335, y0 - 6, x0, y0 - 6, x0, y1 - 60, 150 - 50, y1 - 60);
    const ym = y1 - 60;
    symAt(g, { k: 'led', lit: S.lit ? 0.7 : 0, glow: '#30d060', rev: true }, 150, ym, { a: 50 });
    line(g, 200, ym, 280 - 50, ym);
    symAt(g, { k: 'res' }, 280, ym, { a: 50 });
    const sw = (i: number, x: number, yy: number): void => {
      symAt(g, { k: S.sw[i] ? 'swClosed' : 'swOpen', name: i ? E.table.b : E.table.a }, x, yy, { ...o, fs: 36 });
    };
    if (S.kind === 0) {
      line(g, 330, ym, 430 - 50, ym);
      sw(1, 430, ym);
      line(g, 480, ym, 590 - 50, ym);
      sw(0, 590, ym);
      line(g, 640, ym, x1, ym, x1, 240);
    } else {
      line(g, 330, ym, 390, ym);
      line(g, 510 - 50, ym - 68, 390, ym - 68, 390, ym + 60, 510 - 50, ym + 60);
      line(g, 560, ym - 68, x1, ym - 68);
      line(g, 560, ym + 60, x1, ym + 60, x1, 200);
      sw(0, 510, ym - 68);
      sw(1, 510, ym + 60);
      dot(g, 390, ym, 9);
      dot(g, x1, ym - 68, 9);
    }
    if (S.lit) {
      g.fillStyle = HOT;
      arrowHead(g, 570, y0 - 6, 0, 18);
      arrowHead(g, x0, 200, -Math.PI / 2, 18);
    }
    // 오른쪽 진리표
    const tx = 760;
    const cw = [110, 110, 180];
    const rh = 58;
    const top = S.named ? 92 : 62;
    if (S.named) text(g, E.names[S.kind]!, tx + 200, 50, 28, '#6a3fa6', 'center', 410);
    const now = (S.sw[0] ? 2 : 0) + (S.sw[1] ? 1 : 0);
    for (let r = 0; r < 5; r++) {
      const yy = top + r * rh;
      let x = tx;
      const q = r - 1;
      const v = r ? S.seen[S.kind]![q]! : -1;
      const row = r ? [q & 2 ? E.table.on : E.table.off, q & 1 ? E.table.on : E.table.off, v < 0 ? E.table.q : v ? E.table.on : E.table.off] : [E.table.a, E.table.b, E.table.out];
      cw.forEach((w, k) => {
        g.fillStyle = r === 0 ? '#8a5cc4' : q === now ? '#efe2ff' : '#ffffff';
        if (k === 2 && v === 1) g.fillStyle = '#c9f2d2';
        g.fillRect(x, yy, w, rh);
        g.strokeStyle = '#5b4a78';
        g.lineWidth = 3;
        g.strokeRect(x, yy, w, rh);
        text(g, row[k]!, x + w / 2, yy + rh / 2, r ? 29 : 34, r ? INK : '#ffffff');
        x += w;
      });
    }
  });
  standBoard(c, f, board, 0, 1.8, 0.66, { lz: -0.64, y: 0.72 });
  photoStand(c, f, { lx: -1.26, lz: -0.6, width: 0.52, index: 0, y: 0.62 });
  photoStand(c, f, { lx: 1.26, lz: -0.6, width: 0.52, index: 2, y: 0.62 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const show = (): void => {
    A.g.visible = S.stage === 0;
    L.g.visible = S.stage === 1;
    gold.visible = S.wire === 1;
    alu.visible = S.wire === 2;
    cable.visible = S.power;
    inside.visible = S.lid;
    if (S.wire) chipFlow.setPath(chipPath(S.wire));
    wires.forEach((w, i) => (w.visible = i === S.kind));
  };

  let host: HTMLElement | null = null;
  let stagePick: ReturnType<StationLab['pick']> | null = null;
  let paints: (() => void)[] = [];
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  // ── 1 ──
  const judgeChip = (l: StationLab): void => {
    if (!S.power) return;
    if (!S.wire) return l.fail(E.badOpen, E.hintOpen);
    S.used[S.wire - 1] = true;
    if (l.easy || S.used.every(Boolean)) l.win(E.ok, E.whyChip, E.whyChipBad, () => finish(l, 0));
    else l.info(E.live);
  };
  const toggleLid = (l: StationLab): void => {
    S.lid = !S.lid;
    l.wipe();
    if (S.lid && !S.wire) l.info(E.open);
    show();
  };
  const setWire = (l: StationLab, i: number): void => {
    l.wipe();
    if (!S.lid) return l.fail(E.badLid);
    S.wire = i;
    show();
    if (S.power) judgeChip(l);
    else if (i) l.info(i === 1 ? E.gold : E.alu);
  };
  const setPower = (l: StationLab): void => {
    S.power = !S.power;
    l.wipe();
    show();
    judgeChip(l);
  };
  // ── 2 ──
  const setKind = (l: StationLab, k: Kind): void => {
    S.kind = k;
    S.sw = [false, false];
    S.named = l.easy || (k === 0 && S.task > 0) || (k === 1 && S.task > 1);
    ka.snap(false);
    kb.snap(false);
    l.wipe();
    show();
  };
  const flip = (l: StationLab, i: number): void => {
    S.sw[i] = !S.sw[i];
    (i ? kb : ka).want = S.sw[i]!;
    const on = S.kind ? S.sw[0] || S.sw[1] : S.sw[0] && S.sw[1];
    if (l.asking()) return;
    l.info(on ? E.lit : E.dark);
  };
  const decide = (l: StationLab): void => {
    if (S.task > 1) return;
    if (S.seen[S.kind]!.some((v) => v < 0)) return l.info(E.more);
    if (S.task === 0) {
      if (S.kind !== 0) return l.fail(E.badAnd, E.hintAnd);
      S.task = 1;
      S.named = true;
      return l.win(E.okAnd);
    }
    if (S.kind !== 1) return l.fail(E.badOr, E.hintOr);
    l.win(E.okOr, E.why, E.whyBad, () => {
      S.task = 2;
      S.named = true;
      finish(l, 1);
    });
  };
  const views = [f.view(2.45, 1.5, 0.4, 0, 0), f.view(2.65, 1.5, 0.4, 0, 0)];
  const go = (l: StationLab, i: number, focus = true): void => {
    Object.assign(S, { stage: i, lid: false, wire: 0, power: false, used: [false, false], task: 0, seen: [[-1, -1, -1, -1], [-1, -1, -1, -1]] });
    lidK = 0;
    setKind(l, i && !l.easy ? 1 : 0);
    l.setHow(E.how[i]![l.easy ? 0 : 1]!);
    render(l);
    if (focus) l.x?.focus(fitView(views[i]!));
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    if (S.stage === 0) {
      const b = l.btn('', 'lid', () => toggleLid(l));
      l.row(host, b);
      const p = l.pick(host, E.wires, E.wireOpts, 'wire', (i) => setWire(l, i));
      const q = l.btn('', 'power', () => setPower(l));
      l.row(host, q);
      host.appendChild(el('p', 'mk-exp-note', E.capNote));
      paints.push(() => {
        b.textContent = E.look[S.lid ? 1 : 0]!;
        p.set(S.wire);
        q.textContent = E.power[S.power ? 1 : 0]!;
        q.classList.toggle('se-on', S.power);
      });
      return;
    }
    const goal = el('div', 'se-goal');
    host.appendChild(goal);
    const k = l.pick(host, E.kind, E.kinds, 'kind', (i) => setKind(l, i as Kind));
    const bs = [0, 1].map((i) => l.btn('', `s${i}`, () => flip(l, i)));
    l.row(host, ...bs);
    const d = l.btn(E.decide, 'decide', () => decide(l));
    l.row(host, d);
    paints.push(() => {
      goal.textContent = E.goals[S.task]!;
      k.set(S.kind);
      bs.forEach((b, i) => {
        b.textContent = `${E.sw[i]} · ${E.onOff[S.sw[i] ? 1 : 0]}`;
        b.classList.toggle('se-on', !!S.sw[i]);
      });
      d.disabled = S.task > 1;
    });
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: views[0]!,
    orbit: [1.0, 5],
    how: [E.how[0]![0]!, E.how[0]![1]!],
    notes: ['simple', 'bigger'],
    ui(l, box) {
      stagePick = l.pick(box, '', E.stages, 'stage', (i) => go(l, i));
      host = el('div');
      box.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${UI.done}` : E.stages[i]!));
      for (const p of paints) p();
    },
    reset(l) {
      S.done = [false, false];
      const moved0 = S.stage !== 0;
      go(l, 0, moved0);
    },
    demo(l) {
      l.after(0.8, () => toggleLid(l));
      l.after(3, () => setWire(l, 1));
      l.after(5.5, () => setPower(l));
      if (!l.easy) l.after(8, () => setWire(l, 2));
      let t0 = 11;
      l.after(t0, () => go(l, 1));
      for (const k of [0, 1] as const) {
        l.after(t0 + 0.8, () => setKind(l, k));
        [0, 1, 0].forEach((i, n) => l.after(t0 + 2 + n * 1.5, () => flip(l, i)));
        l.after(t0 + 7.2, () => decide(l));
        t0 += 10;
      }
      l.after(t0 + 0.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 0, lid: true, wire: 1, power: true, kind: 0, sw: [false, false], named: true });
      ka.snap(false);
      kb.snap(false);
      show();
    },
    closed() {
      host = null;
      stagePick = null;
      paints = [];
    },
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), lid: S.lid, wire: S.wire, power: S.power, live: S.live, par: S.kind === 1, a: ka.closed, b: kb.closed, lit: S.lit, task: S.task, seen: S.seen.map((q) => q.join('/')).join(','), beads: S.stage ? fs.running || fa.running || fb.running : chipFlow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.25);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      lidK = ease(lidK, S.lid ? 1 : 0, dt, 5);
      lid.position.set(CX - 1.06 * lidK, 0.24 - 0.17 * lidK + Math.sin(lidK * Math.PI) * 0.22, 0);
      S.live = S.stage === 0 && S.power && S.wire > 0;
      chipFlow.run(dt, S.live ? 0.24 : 0);
      ka.update(dt);
      kb.update(dt);
      const a = ka.closed;
      const b = kb.closed;
      S.lit = S.stage === 1 && (S.kind ? a || b : a && b);
      led.set(S.lit ? 0.6 : 0);
      const sp = 0.26;
      fs.run(dt, S.lit && S.kind === 0 ? sp : 0);
      const both = a && b ? 0.5 : 1;
      fa.run(dt, S.lit && S.kind === 1 && a ? sp * both : 0);
      fb.run(dt, S.lit && S.kind === 1 && b ? sp * both : 0);
      if (S.stage === 1 && a === S.sw[0] && b === S.sw[1]) S.seen[S.kind]![(a ? 2 : 0) + (b ? 1 : 0)] = S.lit ? 1 : 0;
      board.sync([S.stage, S.lid, S.wire, S.kind, S.sw, S.lit, S.named, S.seen[S.kind]].join('|'));
    }
  };
}

/** 그림판의 작은 칩 그림: 0 겉모양, 1 속의 부분들, 2 이어 주는 선 */
function chipSketch(g: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#8e979f';
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.fillRect(-120 + i * 44, s > 0 ? 70 : -96, 20, 26);
  g.fillStyle = '#1b1f23';
  g.fillRect(-140, -72, 280, 144);
  if (!k) {
    g.fillStyle = '#8e979f';
    dot(g, -112, 40, 10);
    g.restore();
    return;
  }
  g.fillStyle = '#7f92a8';
  g.fillRect(-116, -54, 232, 108);
  if (k === 2) {
    g.strokeStyle = '#f0c040';
    g.lineWidth = 6;
    line(g, 104, 38, 84, 14);
    line(g, 22, 10, -16, 10);
    line(g, -78, 10, -104, 38);
    line(g, 22, 10, 22, -34);
    line(g, -30, -34, -104, 38);
  }
  g.strokeStyle = '#f4ead2';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(84, 12);
  for (let i = 0; i < 6; i++) g.lineTo(76 - i * 9, i % 2 ? -4 : 26);
  g.lineTo(22, 10);
  g.stroke();
  g.fillStyle = '#4d8fd8';
  g.fillRect(-78, -8, 62, 36);
  g.fillStyle = '#e2934a';
  g.fillRect(-58, -8, 22, 36);
  g.fillStyle = '#cfa24a';
  g.fillRect(-30, -48, 18, 28);
  g.fillRect(4, -48, 18, 28);
  g.restore();
}
