// future-battery 「전지에 모아 두기」 — 낮에 채우고(태양 전지 → 전지) 저녁에 쓴다(전지 → 전구). 밤 막대 다섯 칸을 끝까지 밝히면 성공(EV1-067).
// 스위치는 쉬기/채우기/쓰기, 전지 칸은 다섯. 전구 한 개는 밤 한 칸에 전지 한 칸, 두 개는 두 칸을 쓴다(체험용).
// 실패: 저녁에 채우기 / 빈 전지로 쓰기 / 밤이 끝나기 전에 빔 / (보통) 전구 두 개.
// 옆 카드: 연료 전지는 모아 두는 장치가 아니다(EV2-010).
// 그리기 호출: 전지 칸 1 + 밤 막대 1 + 해·달 2 + 스위치 1 + 점 2 + 전구 2 + 판 1 + 사진.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, ease, el, photoStand, plinthFor, A_COLOR, C_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, FlowDots, Lab, LampSet, PROBES, type Pt, type Seg, SMALL, addStat, bar, boxG, cylG, localGroup, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Bulbs, pvMat } from '../power';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const D = EXP.battery;
const L = STATIONS['future-battery'].labels;
const N = 5;
const OFF: Pt = [0, 0, 0.018];
const CX = -0.02;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  const pv = boxG(0.56, 0.025, 0.4, 0, 0, 0);
  pv.rotateX(0.6);
  pv.translate(-0.92, 0.32, 0);
  addStat(c, s, top, [pv], pvMat(c));
  addStat(c, s, top, [-1, 1].flatMap((k) => [rodG([-0.92 + k * 0.22, 0.03, -0.12], [-0.92 + k * 0.22, 0.38, -0.12], 0.013, 10), rodG([-0.92 + k * 0.22, 0.03, 0.12], [-0.92 + k * 0.22, 0.23, 0.12], 0.013, 10)]), M.steel);
  // 전지: 유리 통 안에 다섯 칸, 오른쪽 끝에 볼록한 꼭지
  addStat(c, s, top, [cylG(0.17, 0.84, 'x', CX, 0.25, 0, 34)], M.glass);
  addStat(c, s, top, [cylG(0.175, 0.03, 'x', CX - 0.43, 0.25, 0, 34), cylG(0.175, 0.03, 'x', CX + 0.43, 0.25, 0, 34), cylG(0.06, 0.05, 'x', CX + 0.47, 0.25, 0, 20), boxG(0.1, 0.07, 0.3, CX - 0.28, 0.06, 0), boxG(0.1, 0.07, 0.3, CX + 0.28, 0.06, 0)], M.steel);
  const cells = new LampSet(Array.from({ length: N }, (_, i) => [CX - 0.33 + i * 0.165, 0.25, 0] as Pt), cylG(0.145, 0.145, 'x', 0, 0, 0, 30), c.bright ? 0x9aa7b3 : 0x3a444e, 0x3fbf6a);
  // 전선: 태양 전지 → 전지 왼쪽 / 전지 오른쪽 → 전구 둘
  const wIn: Pt[] = [[-0.7, 0.24, 0.08], [-0.62, 0.05, 0.1], [-0.5, 0.05, 0.02], [CX - 0.45, 0.2, 0]];
  const wOut: Pt[] = [[CX + 0.49, 0.25, 0], [0.62, 0.05, 0.05], [0.74, 0.05, 0.32], [1.1, 0.05, 0.32]];
  addStat(c, s, top, [...pairG(wIn, 0.0075, OFF), ...pairG(wOut, 0.0075, OFF)], M.copper);
  const bulbs = new Bulbs(c, s, top + 0.03, [[0.78, 0, 0.32], [1.08, 0, 0.32]], 0.08);
  // 스위치: 받침과 돌아가는 손잡이
  addStat(c, s, top, [boxG(0.3, 0.05, 0.18, CX, 0.055, 0.46), cylG(0.02, 0.05, 'y', CX, 0.1, 0.46, 14)], M.iron);
  const lever = new THREE.Mesh(boxG(0.03, 0.022, 0.15, 0, 0.13, 0.06), M.brass);
  lever.position.set(CX, 0, 0.46);
  // 밤 막대
  addStat(c, s, top, [boxG(1.0, 0.03, 0.1, 0.0, 0.045, 0.64)], M.steelDark);
  const night = new LampSet(Array.from({ length: N }, (_, i) => [-0.38 + i * 0.19, 0.075, 0.64] as Pt), boxG(0.17, 0.03, 0.07), 0x44505d, 0xffc21a);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 22, 16), c.P.get('nw:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  sun.position.set(-0.98, 1.0, -0.45);
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.09, -1.9, 1.9, false);
  moonShape.absarc(-0.055, 0, 0.1, 1.25, -1.25, true);
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(moonShape, { depth: 0.02, bevelEnabled: false }), c.P.get('nw:moon', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xd9b64a : 0xf6e7a8, toneMapped: false })));
  moon.position.set(-0.98, 1.0, -0.45);
  const inD = new FlowDots(shift(wIn, OFF), 8, 0.017, M.elec);
  const outD = new FlowDots(shift(wOut, OFF), 11, 0.017, M.elec);
  g.add(cells.mesh, lever, night.mesh, sun, moon, inD.mesh, outD.mesh, bulbs.group);

  // 옆 카드: 전지와 연료 전지
  const board = new Board(640, 400, 0.78, 0.4875, (q, w, h) => {
    q.fillStyle = '#14233a';
    roundRect(q, 0, 0, w, h, 24);
    q.fill();
    const C = D.card;
    const line = (t: string, y: number, fs: number, col: string): void => {
      q.fillStyle = col;
      let f = fs;
      q.font = `900 ${f}px ${FONT}`;
      while (q.measureText(t).width > w - 60) q.font = `900 ${--f}px ${FONT}`;
      q.fillText(t, 30, y);
    };
    q.textAlign = 'left';
    q.textBaseline = 'middle';
    line(C[0]!, 52, 46, '#7fe0a0');
    line(C[1]!, 108, 34, '#eef4fb');
    q.fillStyle = 'rgba(255,255,255,.25)';
    q.fillRect(30, 158, w - 60, 3);
    line(C[2]!, 212, 46, '#ffb27a');
    line(C[3]!, 272, 34, '#eef4fb');
    line(C[4]!, 330, 34, '#eef4fb');
  });
  board.mesh.position.set(-0.22, 0.92, -0.62);
  g.add(board.mesh);
  addStat(c, s, top, [-0.5, 0.06].map((x) => rodG([x, 0.03, -0.64], [x, 0.92, -0.64], 0.014, 10)), M.steelDark);
  photoStand(c, s, top, { lx: 0.75, lz: -0.6, y: 0.9, width: 0.72 });

  const tg = (t: string, x: number, y: number, z: number, col = C_COLOR): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.pv!, -0.92, 0.075, 0.34, A_COLOR);
  tg(L.cell!, CX, 0.49, 0.1);
  tg(L.sw!, CX + 0.3, 0.075, 0.5);
  tg(L.lamp!, 0.93, 0.075, 0.5);

  // ── 상태 ──
  let eve = 0;
  let sw = 0;
  let lamps = 1;
  let cell = 0;
  let dark = 0;
  let over = false;
  let two = false;
  let segT: Seg | null = null;
  let segS: Seg | null = null;
  let segL: Seg | null = null;
  let boxL: HTMLElement | null = null;
  let bC: Bar | null = null;
  let bN: Bar | null = null;
  const paint = (): void => {
    segT?.set(eve);
    segS?.set(sw);
    segL?.set(lamps - 1);
    if (boxL) boxL.style.display = lab.easy ? 'none' : '';
  };
  /** 스위치나 때가 바뀌었다 */
  const change = (): void => {
    over = false;
    if (!eve) dark = 0;
    if (sw === 0) lab.res?.set('', '');
    else if (sw === 1) lab.res?.set(eve ? 'bad' : 'info', eve ? D.badNight : cell >= N ? D.full : D.charging);
    else if (!eve) lab.res?.set('info', D.dayUse);
    else if (cell <= 0) lab.res?.set('bad', D.badEmpty);
    else {
      if (dark >= N) dark = 0;
      two = lamps === 2;
      lab.res?.set('info', D.using);
    }
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-battery'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0.03, 1.4, 2.75), target: W(0.03, 0.5, 0) },
    bubbleY: top + 1.65,
    controls: (p) => {
      segT = pickSeg(p, D.time, D.times, 'time', (i) => (lab.user(), (eve = i), change()));
      segS = pickSeg(p, D.sw, D.sws, 'sw', (i) => (lab.user(), (sw = i), change()));
      const n0 = p.body.childElementCount;
      segL = pickSeg(p, D.lamps, D.lampN, 'lamp', (i) => (lab.user(), (lamps = i + 1), change()));
      boxL = el('div');
      boxL.append(...[...p.body.children].slice(n0));
      p.body.appendChild(boxL);
      bC = bar(p.body, '', '#2f9a55');
      bN = bar(p.body, '', '#d99a00');
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      eve = sw = cell = dark = 0;
      lamps = 1;
      over = two = false;
      paint();
    },
    reset: () => {
      eve = sw = cell = dark = 0;
      lamps = 1;
      over = two = false;
      paint();
    },
    demo: () => {
      lab.after(1, () => ((sw = 1), change()));
      lab.after(6, () => ((sw = 0), (eve = 1), change()));
      lab.after(7, () => ((sw = 2), change()));
      lab.after(13.5, () => (lab.demoing = false));
    },
    exit: () => {
      segT = segS = segL = null;
      boxL = null;
      bC = bN = null;
    }
  });
  tags.add(STATIONS['future-battery'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  const charge = (): boolean => (lab.on ? !eve && sw === 1 && cell < N : idle < 5);
  const use = (): boolean => (lab.on ? !!eve && sw === 2 && cell > 0 && !over : idle >= 6 && idle < 11);
  let idle = 0;
  PROBES.list.push({ name: 'bat-in', live: charge, dots: [inD] }, { name: 'bat-out', live: use, dots: [outD], lamps: () => bulbs.lit(0) || bulbs.lit(1) });

  let ang = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (lab.on) {
        if (charge()) {
          cell = Math.min(N, cell + d / 0.8);
          if (cell >= N) lab.res?.set('info', D.full);
        } else if (use()) {
          cell = Math.max(0, cell - (d * lamps) / 1.1);
          if (lamps === 2) two = true;
          dark = Math.min(N, dark + d / 1.1);
          if (dark >= N - 1e-6 || (cell <= 1e-6 && dark > N - 0.05)) {
            over = true;
            dark = N;
            lab.res?.set('ok', D.success);
          } else if (cell <= 1e-6) {
            cell = 0;
            lab.res?.set('bad', two ? D.badTwo : D.badShort);
          }
        }
      } else {
        idle = (idle + d) % 12;
        cell = idle < 5 ? idle : idle < 6 ? N : Math.max(0, 11 - idle);
        dark = idle < 6 ? 0 : Math.min(N, idle - 6);
      }
      const isEve = lab.on ? !!eve : idle >= 5.5;
      sun.visible = !isEve;
      moon.visible = isEve;
      for (let i = 0; i < N; i++) {
        cells.set(i, cell >= i + 0.98 ? 1 : cell > i + 0.02 ? 0.45 : 0);
        night.set(i, dark >= i + 0.98 ? 1 : 0);
      }
      const on = use();
      inD.update(d, charge() ? 0.4 : 0);
      outD.upTo = lab.on && lamps === 2 ? 1 : 0.67; // 한 개만 켜면 점은 첫 전구까지만
      outD.update(d, on ? 0.45 * (lab.on ? lamps : 1) : 0);
      bulbs.set(0, on ? 1 : 0);
      bulbs.set(1, on && (!lab.on || lamps === 2) ? 1 : 0);
      const sws = lab.on ? sw : idle < 5 ? 1 : idle < 6 ? 0 : 2;
      ang = ease(ang, sws === 1 ? -0.8 : sws === 2 ? 0.8 : 0, d, 9);
      lever.rotation.y = ang;
      if (lab.on) {
        bC?.set(cell / N, fill(D.cells, { 수: Math.ceil(cell - 0.02) }));
        bN?.set(dark / N, fill(D.night, { 수: Math.floor(dark + 0.02) }));
      }
    },
    dispose: () => lab.dispose()
  };
}
