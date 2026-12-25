// future-store 「에너지를 모아 두기」 — 낮에 남는 전기를 통에 모아 저녁과 밤에 전구를 켠다(EV2-019, EV1-069).
// 태양 전지 → 낮에 쓰는 전구(늘) + 남는 전기 → 통 → 저녁 전구. 통이 없으면 남는 전기는 「쓰지 못한 전기」 눈금으로만 쌓인다(전선도 없다).
// 셈(체험용): 낮에 남는 전기 8, 작은 통 4·큰 통 8, 꺼낼 때 10분의 9, 저녁 3.5·밤 3.5.
// 실패: 통 없음 → 저녁에 꺼짐 / 작은 통 → 밤에 꺼짐.
// 그리기 호출: 통 2 + 채운 높이 1 + 전선 2 + 해·달 2 + 점 3 + 전구 2 + 판 1.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, clamp01, el, plinthFor, tagSheet, A_COLOR, C_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, FlowDots, Lab, PROBES, type Pt, type Seg, SMALL, addRow, addStat, bar, boxG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Bulbs, pvMat } from '../power';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const D = EXP.store;
const L = STATIONS['future-store'].labels;
const EXTRA = 8;
const CAP = [0, 4, 8];
const GIVE = 0.9;
const NEED = 3.5;
/** 낮·저녁·밤이 걸리는 초 */
const SEC = [5, 3.5, 3.5];
const END = SEC[0]! + SEC[1]! + SEC[2]!;
const OFF: Pt = [0, 0, 0.018];
const BX = 0.2;
const BZ = 0.08;
const HT = [0, 0.26, 0.5];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  // 태양 전지
  const pv = boxG(0.62, 0.025, 0.42, 0, 0, 0);
  pv.rotateX(0.6);
  pv.translate(-0.88, 0.32, -0.1);
  addStat(c, s, top, [pv], pvMat(c));
  addStat(c, s, top, [-1, 1].flatMap((k) => [rodG([-0.88 + k * 0.24, 0.03, -0.22], [-0.88 + k * 0.24, 0.39, -0.22], 0.013, 10), rodG([-0.88 + k * 0.24, 0.03, 0.03], [-0.88 + k * 0.24, 0.23, 0.03], 0.013, 10)]), M.steel);
  // 늘 있는 전선: 태양 전지 → 낮에 쓰는 전구
  const wDay: Pt[] = [[-0.82, 0.24, 0.08], [-0.82, 0.05, 0.2], [-0.82, 0.05, 0.52], [-0.42, 0.05, 0.52]];
  addStat(c, s, top, pairG(wDay, 0.0075, OFF), M.copper);
  // 통이 있을 때만: 태양 전지 → 통 → 저녁 전구
  const wIn: Pt[] = [[-0.62, 0.24, 0.06], [-0.5, 0.05, 0.08], [BX - 0.19, 0.05, BZ]];
  const wOut: Pt[] = [[BX + 0.19, 0.05, BZ], [0.72, 0.05, BZ], [0.88, 0.05, 0.3]];
  const wires = new THREE.Mesh(mergeGeos([...pairG(wIn, 0.0075, OFF), ...pairG(wOut, 0.0075, OFF)]), M.copper);
  const bulbs = new Bulbs(c, s, top + 0.03, [[-0.36, 0, 0.52], [0.92, 0, 0.32]], 0.085);
  const cans = [1, 2].map((i) => new THREE.Mesh(boxG(0.38, HT[i]!, 0.38, 0, HT[i]! / 2, 0), M.glass));
  const rims = [1, 2].map((i) => new THREE.Mesh(mergeGeos([boxG(0.41, 0.03, 0.41, 0, 0.015, 0), boxG(0.41, 0.025, 0.03, 0, HT[i]!, 0.19), boxG(0.41, 0.025, 0.03, 0, HT[i]!, -0.19), boxG(0.03, 0.025, 0.41, 0.19, HT[i]!, 0), boxG(0.03, 0.025, 0.41, -0.19, HT[i]!, 0)]), M.steel));
  for (const m of [...cans, ...rims]) m.position.set(BX, 0.03, BZ);
  const fill = new THREE.Mesh(boxG(0.35, 1, 0.35, 0, 0.5, 0), M.elec);
  fill.position.set(BX, 0.06, BZ);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 22, 16), c.P.get('nw:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.09, -1.9, 1.9, false);
  moonShape.absarc(-0.055, 0, 0.1, 1.25, -1.25, true);
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(moonShape, { depth: 0.02, bevelEnabled: false }), c.P.get('nw:moon', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xd9b64a : 0xf6e7a8, toneMapped: false })));
  moon.position.set(0.55, 1.28, -0.5);
  const dayD = new FlowDots(shift(wDay, OFF), 11, 0.017, M.elec);
  const inD = new FlowDots(shift(wIn, OFF), 9, 0.017, M.elec);
  const outD = new FlowDots(shift(wOut, OFF), 9, 0.017, M.elec);
  g.add(wires, ...cans, ...rims, fill, sun, moon, dayD.mesh, inD.mesh, outD.mesh, bulbs.group);

  // 뒤 눈금판: 때 · 통에 모은 전기 · 쓰지 못한 전기
  const v = { ph: 0, keep: 0, waste: 0 };
  const board = new Board(640, 300, 0.96, 0.45, (q, w, h) => {
    q.fillStyle = '#14233a';
    roundRect(q, 0, 0, w, h, 24);
    q.fill();
    q.textBaseline = 'middle';
    q.textAlign = 'center';
    D.times.forEach((t, i) => {
      q.fillStyle = i === v.ph ? '#f2c230' : 'rgba(255,255,255,.14)';
      roundRect(q, 24 + i * 200, 20, 190, 62, 14);
      q.fill();
      q.fillStyle = i === v.ph ? '#17212e' : '#dfe8f3';
      q.font = `900 38px ${FONT}`;
      q.fillText(t, 119 + i * 200, 53);
    });
    const row = (y: number, name: string, k: number, col: string): void => {
      q.textAlign = 'left';
      q.fillStyle = '#eef4fb';
      q.font = `800 30px ${FONT}`;
      q.fillText(name, 26, y);
      q.fillStyle = 'rgba(255,255,255,.16)';
      roundRect(q, 296, y - 22, 318, 44, 10);
      q.fill();
      if (k > 0.01) {
        q.fillStyle = col;
        roundRect(q, 296, y - 22, Math.max(14, 318 * k), 44, 10);
        q.fill();
      }
    };
    row(140, D.kept, v.keep / EXTRA, '#ffc629');
    row(226, D.waste, v.waste / EXTRA, '#8d97a3');
  });
  board.mesh.position.set(-0.12, 0.98, -0.62);
  g.add(board.mesh);
  addStat(c, s, top, [-0.5, 0.26].map((x) => rodG([x, 0.03, -0.64], [x, 0.98, -0.64], 0.014, 10)), M.steelDark);

  const tg = (t: string, x: number, y: number, z: number, col = C_COLOR): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.pv!, -1.05, 0.075, 0.3, A_COLOR);
  tg(L.day!, -0.3, 0.075, 0.7);
  // 통이 없으면 통과 남는 전기 전선의 이름표도 없다
  const boxTag = tagSheet([{ text: L.extra!, pos: [-0.34, 0.16, 0.12], color: C_COLOR }, { text: L.box!, pos: [BX, 0.075, 0.42], color: C_COLOR }], 0.055);
  g.add(boxTag);
  tg(L.lamp!, 0.92, 0.075, 0.5);

  // ── 상태 ──
  let box = 0;
  /** −1 = 쉼(낮), 0 이상 = 지난 초 */
  let t = -1;
  let keep = 0;
  let waste = 0;
  let judged = false;
  let segE: Seg | null = null;
  let segN: Seg | null = null;
  let boxE: HTMLElement | null = null;
  let boxN: HTMLElement | null = null;
  let bK: Bar | null = null;
  let bW: Bar | null = null;
  const phase = (): number => (t < SEC[0]! ? 0 : t < SEC[0]! + SEC[1]! ? 1 : 2);
  const clear = (): void => {
    t = -1;
    keep = waste = 0;
    judged = false;
  };
  const paint = (): void => {
    if (boxE) boxE.style.display = lab.easy ? '' : 'none';
    if (boxN) boxN.style.display = lab.easy ? 'none' : '';
    segE?.set(box ? 1 : 0);
    segN?.set(box);
  };
  const setBox = (i: number): void => {
    box = i;
    clear();
    lab.res?.set('', '');
  };
  const go = (): void => {
    clear();
    t = 0;
    lab.res?.set('info', D.running);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-store'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.5, 2.8), target: W(0, 0.55, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      const wrap = (f: () => void): HTMLElement => {
        const n0 = p.body.childElementCount;
        f();
        const d = el('div');
        d.append(...[...p.body.children].slice(n0));
        p.body.appendChild(d);
        return d;
      };
      boxE = wrap(() => (segE = pickSeg(p, D.box, D.boxesE, 'boxE', (i) => (lab.user(), setBox(i ? 2 : 0)))));
      boxN = wrap(() => (segN = pickSeg(p, D.box, D.boxesN, 'boxN', (i) => (lab.user(), setBox(i)))));
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      bK = bar(p.body, D.kept, '#d99a00');
      bW = bar(p.body, D.waste, '#7b8794');
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      box = 0;
      clear();
      paint();
    },
    reset: () => {
      box = 0;
      clear();
      paint();
    },
    demo: () => {
      lab.after(0.9, () => (setBox(2), lab.res?.set('info', D.demo), paint()));
      lab.after(2, go);
      lab.after(2 + END + 0.3, () => (lab.demoing = false));
    },
    exit: () => {
      segE = segN = null;
      boxE = boxN = null;
      bK = bW = null;
    }
  });
  tags.add(STATIONS['future-store'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  let idle = 0;
  let key = '';
  const F = {
    day: () => (lab.on ? t < SEC[0]! : idle < SEC[0]!),
    in: () => (lab.on ? t >= 0 && t < SEC[0]! && box > 0 && keep < CAP[box]! : idle < SEC[0]!),
    out: () => (lab.on ? t >= SEC[0]! && keep > 0 : idle >= SEC[0]!)
  };
  PROBES.list.push({ name: 'store-day', live: F.day, dots: [dayD], lamps: () => bulbs.lit(0) }, { name: 'store-in', live: F.in, dots: [inD] }, { name: 'store-out', live: F.out, dots: [outD], lamps: () => bulbs.lit(1) });

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      let u: number;
      let b = box;
      if (lab.on) {
        if (t >= 0 && t < END) {
          const p0 = phase();
          t = Math.min(END, t + d);
          if (p0 === 0) {
            const e = (EXTRA / SEC[0]!) * d;
            const q = Math.min(e, CAP[box]! - keep);
            keep += q;
            waste = Math.min(EXTRA, waste + e - q);
          } else keep = Math.max(0, keep - ((NEED / GIVE) * d) / SEC[p0]!);
          if (keep < 1e-3 && p0 > 0) keep = 0;
          const p1 = phase();
          if (p0 === 0 && p1 === 1) lab.res?.set(box ? 'info' : 'bad', box ? D.runEve : D.badNone);
          if (!judged && p1 > 0 && keep <= 0 && t < END - 0.12) {
            judged = true;
            lab.res?.set('bad', box ? D.badSmall : D.badNone);
          }
          if (t >= END && !judged) {
            judged = true;
            lab.res?.set('ok', D.success);
          }
        }
        else if (t >= END) keep = Math.max(0, keep - d * 0.04); // 밤 끝에 조금 남은 것까지 쓰고 꺼진다
        u = Math.max(0, t);
      } else {
        idle = (idle + d) % END;
        u = idle;
        b = 2;
        keep = idle < SEC[0]! ? (EXTRA * idle) / SEC[0]! : (EXTRA * (END - idle)) / (END - SEC[0]!);
        waste = 0;
      }
      cans.forEach((m, i) => (m.visible = rims[i]!.visible = b === i + 1));
      wires.visible = boxTag.visible = b > 0;
      fill.visible = b > 0 && keep > 0.01;
      fill.scale.y = Math.max(0.001, (keep / CAP[2]!) * (HT[2]! - 0.05));
      const day = u < SEC[0]!;
      sun.visible = day;
      const a = Math.PI * (0.12 + 0.76 * clamp01(u / SEC[0]!));
      sun.position.set(-1.02 - Math.cos(a) * 0.24, 0.95 + Math.sin(a) * 0.32, -0.5);
      moon.visible = !day;
      dayD.update(d, F.day() ? 0.45 : 0);
      inD.update(d, F.in() ? 0.5 : 0);
      outD.update(d, F.out() ? 0.45 : 0);
      bulbs.set(0, F.day() ? 1 : 0);
      bulbs.set(1, F.out() ? 1 : 0);
      const ph = u < SEC[0]! ? 0 : u < SEC[0]! + SEC[1]! ? 1 : 2;
      const k = `${ph}|${keep.toFixed(1)}|${waste.toFixed(1)}`;
      if (k !== key) {
        key = k;
        Object.assign(v, { ph, keep, waste });
        board.redraw();
        bK?.set(keep / EXTRA);
        bW?.set(waste / EXTRA);
      }
    },
    dispose: () => lab.dispose()
  };
}
