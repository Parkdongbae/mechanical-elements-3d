// gene-scissors — 안내 조각을 골라 붙이고, 붙은 자리만 자른다. 보통에서는 글자 하나를 바꾼 조각까지 잇는다.
// 안내 조각이 붙는 자리는 글자 짝으로 띠 전체에서 찾는다(find). 안내 조각은 위 가닥과 짝을 이루고, 그동안 짝 가닥은 아래로 벌어진다.
// 두 가닥은 목표 한가운데에서 나란히 잘린다 — ★ 작업대의 제한 효소(정해진 차례에서 어긋나게 자름)와 다른 점이다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, smooth, tagSheet, D_COLOR, GENE, STRAND, STRAND2 } from '../common';
import { EXP, LETTERS, STATIONS, fill } from '../data';
import { Ladder, PAIR, Pool, comp } from '../dna';
import type { Slot } from '../zone';
import { Lab, Multi, addRow, boxG, cylG, mesh, paint, stage } from '../kit';

const D = EXP.scissors;
const T = STATIONS['gene-scissors'];
/** 띠(위 가닥, 왼쪽에서 오른쪽으로) */
const STRIP = 'GCATTG' + 'CCATGT' + 'TACGGA' + 'CTTG' + 'AGTCCA' + 'GT';
const TARGET = 'TACGGA';
const AT = STRIP.indexOf(TARGET);
const K = TARGET.length;
/** 안내 조각: 목표와 짝 · 다른 자리와 짝 · 짝이 맞는 자리 없음 · 한 글자만 어긋남(보통) */
export const GUIDES = [comp(TARGET), comp('AGTCCA'), 'CGATAC', 'ATGACT'];
/** 이을 조각: 셋째 글자만 바꿈 · 원래와 같음 · 두 곳이 달라짐 */
const FIX = ['TATGGA', 'TACGGA', 'TATGCA'];
/** 안내 조각과 글자마다 짝이 맞는 자리(없으면 −1) */
export const find = (guide: string): number => STRIP.indexOf(comp(guide));

const P = 0.078;
const H = 0.1;
const Y = 0.92;
const GCOL = 0xc0587e;
const X = (i: number): number => (i - (STRIP.length - 1) / 2) * P;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  st.put(
    paint(0x6a5a86, ...[-1.18, 1.18].flatMap((x) => [cylG(0.022, 1.0, 'y', x, 0.5, -0.12, 14), boxG(0.24, 0.03, 0.24, x, 0.015, -0.12)]), cylG(0.018, 2.36, 'x', 0, 0.99, -0.13, 12)),
    paint(0xe9e2f2, boxG(2.2, 0.02, 0.5, 0, 0.01, 0.3))
  );
  const lad = new Ladder(g, 90, c.M.inst);
  const mark = new Pool(g, boxG(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), 1);
  // 가위: 두 날과 손잡이(날 끝이 아래)
  const tool = new THREE.Group();
  g.add(tool);
  const blades = [-1, 1].map((k) => {
    const m = mesh(tool, M.vc, paint(0xb9c2cc, new THREE.ConeGeometry(0.026, 0.3, 4).rotateX(Math.PI).scale(1, 1, 0.35).translate(0, -0.15, k * 0.006)), paint(D_COLOR, new THREE.TorusGeometry(0.052, 0.015, 10, 28).translate(k * 0.03, 0.12, k * 0.006), cylG(0.013, 0.08, 'y', k * 0.008, 0.035, k * 0.006, 10)));
    return m;
  });
  mesh(tool, M.vc, paint(0x5a6472, cylG(0.016, 0.034, 'z', 0, 0, 0, 14)));
  const tag = (t: string, col: number): THREE.Mesh => {
    const m = tagSheet([{ text: t, pos: [0, 0, 0], color: col }], 0.052);
    g.add(m);
    return m;
  };
  const tGuide = tag(T.labels.guide!, GCOL);
  const tTarget = tag(T.labels.target!, 0xf2b01e);
  const tCut = tag(T.labels.cut!, D_COLOR);
  tg(T.labels.strip!, -0.86, Y - 0.27, 0);

  // ── 상태 ──
  let at = -1; // 안내 조각이 붙은 자리
  let cut = false;
  let fixed = -1; // 이은 조각
  let fixBox: HTMLElement | null = null;
  const guide = new Multi(GUIDES, () => lab.user(), () => fresh(), true);
  const fix = new Multi(FIX, () => lab.user(), () => {}, true);
  const fresh = (): void => {
    at = -1;
    cut = false;
    fixed = -1;
  };
  const stick = (): void => {
    const i = guide.one;
    if (i < 0) return void lab.res?.set('info', D.pick);
    if (cut) return void lab.res?.set(at === AT ? 'info' : 'bad', at === AT ? D.already : D.wrong);
    at =find(GUIDES[i]!);
    if (at < 0) return void lab.res?.set('bad', D.nowhere);
    lab.res?.set('info', D.stuck);
  };
  const snip = (): void => {
    if (cut) return void lab.res?.set(at === AT ? 'info' : 'bad', at === AT ? D.already : D.wrong);
    if (guide.one < 0) return void lab.res?.set('info', D.pick);
    if (at < 0) return void lab.res?.set('bad', D.noGuide);
    cut = true;
    if (at !== AT) {
      guide.mark(guide.one, 'bad');
      return void lab.res?.set('bad', D.wrong);
    }
    if (lab.easy) return lab.win(D.okCut);
    lab.res?.set('info', D.okCut + D.next);
  };
  const join = (): void => {
    if (!cut) return void lab.res?.set('info', D.cutFirst);
    if (at !== AT) return void lab.res?.set('bad', D.wrong);
    const i = fix.one;
    if (i < 0) return void lab.res?.set('info', D.pickFix);
    fixed = i;
    // 바뀐 글자를 하나씩 견준다: 셋째 글자만 달라야 한다
    const d = [...FIX[i]!].flatMap((b, k) => (b === TARGET[k] ? [] : [k]));
    if (!d.length) return void lab.res?.set('bad', D.fixSame);
    if (d.length > 1 || d[0] !== 2) return void lab.res?.set('bad', D.fixBad);
    lab.win(D.ok);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', LETTERS, D.note],
    view: { pos: W(0.0, 1.15, 2.6), target: W(0, 0.72, 0) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      p.body.appendChild(el('p', 'gn-state', fill(D.target, { 글: TARGET })));
      guide.ui(p.body, D.guide, 'guide', [2, 0, 3, 1]);
      addRow(p, btn(D.stick, 'stick', () => (lab.user(), stick())), btn(D.cut, 'cut', () => (lab.user(), snip()), 'mk-btn mk-btn-primary'));
      fixBox = p.body.appendChild(el('div'));
      fixBox.appendChild(el('p', 'gn-state', fill(D.fixT, { 가: TARGET[2]!, 나: FIX[0]![2]! })));
      fix.ui(fixBox, D.fix, 'fix', [1, 2, 0]);
      const r = el('div', 'gn-row');
      r.appendChild(btn(D.join, 'join', () => (lab.user(), join()), 'mk-btn mk-btn-primary'));
      fixBox.appendChild(r);
    },
    reset: () => {
      guide.clear();
      fix.clear();
      fresh();
      if (!lab.on) at = AT;
      fixBox?.classList.toggle('gn-hide', lab.easy);
      fixBox?.parentElement?.querySelector('[data-k="guide3"]')?.classList.toggle('gn-hide', lab.easy);
    },
    demo: () => {
      lab.after(1, () => (guide.set(0, true), fresh()));
      lab.after(2, stick);
      lab.after(4.6, snip);
      if (lab.easy) return;
      lab.after(8, () => fix.set(0, true));
      lab.after(9, join);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      fixBox = null;
    }
  });
  at = AT;

  let near = 0; // 안내 조각이 자리에 붙은 정도
  let away = 0.42; // 붙지 않았을 때의 높이(띠에서)
  let gx = 0;
  let gap = 0;
  let shut = 0;
  let last = AT;
  let piece = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const gi = lab.on ? guide.one : 0;
      if (at >= 0) last = at;
      const held = at >= 0 && fixed < 0;
      near = ease(near, held ? 1 : 0, d, 4);
      gx = ease(gx, held ? X(at + (K - 1) / 2) : Math.sin(t * 0.8) * 0.5, d, 4);
      gap = ease(gap, cut && fixed < 0 ? 0.13 : 0, d, 5);
      shut = ease(shut, cut ? 1 : 0, d, 7);
      piece = ease(piece, fixed >= 0 ? 1 : 0, d, 4);
      const n = smooth(0, 1, near) * (cut ? 1 - Math.min(1, gap / 0.13) * 0.999 : 1);
      away = n > 0.985 || cut ? -0.4 : near < 0.5 && !held ? 0.42 : away;
      const seq = fixed >= 0 ? STRIP.slice(0, AT) + FIX[fixed]! + STRIP.slice(AT + K) : STRIP;
      lad.begin();
      for (let i = 0; i < seq.length; i++) {
        const b = seq[i]!;
        const inS = i >= last && i < last + K;
        const x = X(i) + (i < last + K / 2 ? -gap / 2 : gap / 2);
        // 안내 조각이 붙으면 위 가닥은 조금 올라가고 짝 가닥은 아래로 벌어진다
        const up = inS ? n * 0.05 : 0;
        const dn = inS ? n * 0.11 : 0;
        const nw = fixed >= 0 && i >= AT && i < AT + K;
        const rise = nw ? (1 - piece) * 0.25 : 0;
        lad.base(b, x, Y + H / 2 + up + rise, 0, 0, P, nw ? GENE : STRAND);
        lad.base(PAIR[b]!, x, Y - H / 2 - dn + rise, 0, Math.PI, P, nw ? GENE : STRAND2);
        if (dn < 0.02) lad.link(b, PAIR[b]!, x, Y + H / 2 + up + rise, x, Y - H / 2 - dn + rise, 0, P);
      }
      // 안내 조각
      const showG = gi >= 0 && fixed < 0;
      if (showG) {
        const q = GUIDES[gi]!;
        // 붙기 전에는 띠 위에서 떠다니고, 자른 뒤에는 띠 아래로 물러난다(위에는 가위가 있다)
        const y = Y + away + ((Y - H / 2 + 0.05) - (Y + away)) * n;
        for (let i = 0; i < K; i++) {
          const x = gx + (i - (K - 1) / 2) * P;
          lad.base(q[i]!, x, y, 0.004, Math.PI, P, GCOL);
          if (n > 0.97) lad.link(STRIP[last + i]!, q[i]!, x, Y + H / 2 + 0.05, x, y, 0, P);
        }
        tGuide.position.set(gx, y + (away < 0 ? -0.31 + (1 - n) * 0.17 : n > 0.5 ? -0.31 : 0.13), 0.03);
      }
      tGuide.visible = showG;
      lad.end();
      mark.begin();
      const tip = (lab.on && lab.easy) || !lab.on;
      if (tip && fixed < 0) mark.put(X(AT + (K - 1) / 2), Y + 0.005, -0.03, 0, K * P + gap, 0.27 + Math.sin(t * 4) * 0.012, 0.01);
      mark.end();
      tTarget.visible = tip;
      tTarget.position.set(X(AT + (K - 1) / 2), Y + 0.24, 0.02);
      // 가위: 안내 조각이 붙은 자리 위로 온다
      const tx = held || cut ? X(last + (K - 1) / 2) : 0.95;
      tool.position.x = ease(tool.position.x, tx, d, 5);
      tool.position.y = ease(tool.position.y, (held || cut ? Y + 0.58 : Y + 0.62) - Math.sin(Math.min(1, shut) * Math.PI) * 0.22, d, 8);
      tool.position.z = 0.03;
      const o = 0.32 * (1 - shut);
      blades[0]!.rotation.z = -o;
      blades[1]!.rotation.z = o;
      tCut.position.set(tool.position.x + 0.2, tool.position.y + 0.1, 0.02);
    },
    dispose: () => lab.dispose()
  };
}
