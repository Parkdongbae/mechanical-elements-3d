// fire-problem 「화석 에너지의 네 가지 문제」 — 연료 → 열 → 증기 → 터빈 → 발전기 → 전선 → 집(EV2-005). 카드를 차례로 이으면 그 자리의 모형이 살아나고,
// 끝까지 이으면 「한 곳 끊어 보기」로 어디를 끊어도 그 뒤가 모두 멈추는 것을 본다. 뒤 판은 살필 점 네 가지를 같은 크기로(EV2-004). 연기·피해 장면은 없다.
// 그리기 호출: 판 1 + 불꽃 1 + 김 1 + 도는 것 1 + 점 1 + 집 창 1 + 이음 등 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, el, ease, plinthFor, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { type Pt, Flame, FlowDots, LampSet, Lab, Puffs, SMALL, addStat, boxG, cylG, houseG, localGroup, mergeGeos, rodG, steamMat, worldOf } from '../kit';

const D = EXP.problem;
const L = STATIONS['fire-problem'].labels;
const N = 7;
const X = (i: number): number => -1.08 + i * 0.36;
const Z = 0.2;
/** 카드가 보이는 차례 */
const SHOW = [4, 1, 6, 0, 3, 5, 2];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 뒤 판: 살필 점 네 가지(같은 크기·같은 색) ──
  const board = new Board(1200, 440, 2.3, 0.84, (q, w, h) => {
    q.fillStyle = '#20282b';
    roundRect(q, 0, 0, w, h, 24);
    q.fill();
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillStyle = '#ffffff';
    q.font = `900 50px ${FONT}`;
    q.fillText(D.four, w / 2, 56);
    D.fourRows.forEach((t, i) => {
      const x = 24 + (i % 2) * 584;
      const y = 112 + Math.floor(i / 2) * 158;
      q.fillStyle = '#31444a';
      roundRect(q, x, y, 568, 140, 18);
      q.fill();
      q.fillStyle = css(D_COLOR);
      q.fillRect(x + 14, y + 26, 8, 88);
      q.fillStyle = '#f2f6f6';
      let fs = 42;
      q.font = `800 ${fs}px ${FONT}`;
      while (q.measureText(t).width > 510) q.font = `800 ${--fs}px ${FONT}`;
      q.fillText(t, x + 292, y + 72);
    });
  });
  board.mesh.position.set(...W(0, 1.0, -0.6));
  board.mesh.rotation.y = s.yaw;
  c.kit.root.add(board.mesh);
  addStat(c, s, top, [boxG(2.38, 0.92, 0.04, 0, 1.0, -0.625), rodG([-0.9, 0, -0.64], [-0.9, 0.6, -0.64], 0.02), rodG([0.9, 0, -0.64], [0.9, 0.6, -0.64], 0.02)], M.woodDark);

  // ── 일곱 자리의 모형(움직이지 않는 몸) ──
  addStat(c, s, top, [boxG(2.5, 0.02, 0.5, 0, 0.01, Z)], M.stone);
  const lumps: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const q = new THREE.IcosahedronGeometry(0.045, 0);
    q.rotateX(i);
    q.rotateZ(i * 2);
    q.translate(X(0) + ((i % 3) - 1) * 0.07, 0.055 + (i > 6 ? 0.07 : 0), Z + (Math.floor(i / 3) - 1) * 0.07);
    lumps.push(q);
  }
  addStat(c, s, top, lumps, M.coal);
  // 열: 벽돌 아궁이
  addStat(c, s, top, [boxG(0.04, 0.24, 0.24, X(1) - 0.11, 0.14, Z), boxG(0.04, 0.24, 0.24, X(1) + 0.11, 0.14, Z), boxG(0.26, 0.04, 0.24, X(1), 0.28, Z), boxG(0.2, 0.24, 0.03, X(1), 0.14, Z - 0.1)], M.brick);
  // 증기: 물통 + 굽은 관(터빈으로)
  addStat(c, s, top, [cylG(0.1, 0.24, 'y', X(2), 0.14, Z, 24), rodG([X(1) + 0.12, 0.2, Z], [X(2) - 0.08, 0.2, Z], 0.02, 10), rodG([X(2), 0.26, Z], [X(2), 0.38, Z], 0.02, 10), rodG([X(2), 0.38, Z], [X(3) - 0.1, 0.38, Z], 0.02, 10), rodG([X(3) - 0.1, 0.38, Z], [X(3) - 0.1, 0.28, Z], 0.02, 10)], M.copper);
  // 터빈 받침, 발전기 몸, 이어진 축
  addStat(c, s, top, [boxG(0.05, 0.18, 0.06, X(3) - 0.13, 0.11, Z), boxG(0.05, 0.18, 0.06, X(3) + 0.13, 0.11, Z), cylG(0.095, 0.18, 'x', X(4) + 0.01, 0.2, Z, 26), boxG(0.18, 0.1, 0.16, X(4) + 0.01, 0.06, Z)], M.iron);
  // 전선: 전봇대 둘
  addStat(c, s, top, [rodG([X(5) - 0.1, 0.02, Z], [X(5) - 0.1, 0.44, Z], 0.011), rodG([X(5) + 0.1, 0.02, Z], [X(5) + 0.1, 0.44, Z], 0.011), boxG(0.02, 0.015, 0.14, X(5) - 0.1, 0.42, Z), boxG(0.02, 0.015, 0.14, X(5) + 0.1, 0.42, Z)], M.woodDark);
  // 전선은 두 가닥(발전기에서 나가 집을 거쳐 되돌아오는 닫힌 길)
  addStat(c, s, top, [-0.05, 0.05].flatMap((k) => [rodG([X(4) + 0.06, 0.27, Z + k], [X(5) - 0.1, 0.433, Z + k], 0.006), rodG([X(5) - 0.1, 0.433, Z + k], [X(5) + 0.1, 0.433, Z + k], 0.006), rodG([X(5) + 0.1, 0.433, Z + k], [X(6), 0.27, Z + k], 0.006)]), M.brass);
  const h = houseG(0.22, 0.2, 0.22, X(6), 0.02, Z);
  addStat(c, s, top, [h.wall], M.wall);
  addStat(c, s, top, [h.roof], M.roof);

  // ── 움직이는 것 ──
  const flame = new Flame(6, 0.06, 0.17);
  flame.mesh.position.set(X(1), 0.03, Z);
  const puffs = new Puffs(9, steamMat(c));
  // 터빈: 같은 축에 붙은 날개 바퀴 셋 + 발전기까지 이어진 축(함께 돈다)
  const rot: THREE.BufferGeometry[] = [cylG(0.016, 0.46, 'x', 0.09, 0, 0, 12)];
  for (const dx of [-0.06, 0, 0.06]) {
    rot.push(cylG(0.035, 0.03, 'x', dx, 0, 0, 14));
    for (let i = 0; i < 9; i++) {
      const b = boxG(0.012, 0.075, 0.034, 0, 0.065, 0);
      b.rotateY(0.6);
      b.translate(dx, 0, 0);
      b.rotateX((i / 9) * Math.PI * 2);
      rot.push(b);
    }
  }
  const turbine = new THREE.Mesh(mergeGeos(rot), M.steel);
  turbine.position.set(X(3), 0.2, Z);
  const dots = new FlowDots([[X(4) + 0.06, 0.275, Z + 0.055], [X(5) - 0.1, 0.438, Z + 0.055], [X(5) + 0.1, 0.438, Z + 0.055], [X(6), 0.275, Z + 0.055]] as Pt[], 9, 0.014, M.elec);
  const win = new LampSet([[X(6) - 0.05, 0.13, Z + 0.112], [X(6) + 0.05, 0.13, Z + 0.112]], new THREE.BoxGeometry(0.06, 0.07, 0.008), 0x3a3f46);
  const link = new LampSet(
    Array.from({ length: N }, (_, i) => [X(i), 0.035, Z + 0.21] as Pt),
    new THREE.SphereGeometry(0.02, 12, 8),
    0x5a5650,
    0x7dfa9a
  );
  g.add(flame.mesh, puffs.mesh, turbine, dots.mesh, win.mesh, link.mesh);
  const names = [L.fuel!, L.heat!, L.steam!, L.turbine!, L.gen!, L.wire!, L.home!];
  names.forEach((t, i) => SMALL.bag.add(t, W(X(i), 0.045, Z + (i === 3 ? 0.44 : 0.33)), { yaw: s.yaw, pitch: 0.5, color: D_COLOR }));

  // ── 상태 ──
  let n = 0;
  let cut = -1;
  let cards: HTMLButtonElement[] = [];
  let hint: HTMLElement | null = null;
  let cutBox: HTMLElement | null = null;
  let cutB: HTMLButtonElement[] = [];
  const live = (i: number): boolean => (lab.on ? i < n && (cut < 0 || i < cut) : true);

  const paint = (): void => {
    cards.forEach((b, j) => {
      b.classList.toggle('good', SHOW[j]! < n);
      b.classList.remove('bad');
    });
    if (hint) {
      hint.style.display = lab.easy && n < N ? '' : 'none';
      hint.textContent = D.hints[Math.min(n, N - 1)]!;
    }
    if (cutBox) cutBox.style.display = n >= N ? '' : 'none';
    cutB.forEach((b, i) => b.classList.toggle('bad', i === cut));
  };
  const pick = (i: number): void => {
    if (i < n) return;
    if (i !== n) {
      paint();
      cards[SHOW.indexOf(i)]?.classList.add('bad');
      lab.res?.set('bad', n === 0 ? fill(D.badFirst, { 카드: D.cards[i]! }) : fill(D.bad, { 앞: D.cards[n - 1]!, 카드: D.cards[i]! }));
      return;
    }
    n++;
    if (n >= N) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('', '');
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-problem'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0, 1.45, 2.85), target: W(0, 0.68, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      const box = el('div', 'ef-grid');
      cards = SHOW.map((i) => {
        const b = btn(D.cards[i]!, `card${i}`, () => (lab.user(), pick(i)), '');
        box.appendChild(b);
        return b;
      });
      p.body.appendChild(box);
      hint = el('p', 'ef-state');
      p.body.appendChild(hint);
      cutBox = el('div');
      cutBox.appendChild(el('div', 'ef-sec', D.cut));
      const cg = el('div', 'ef-grid');
      cutB = D.cards.slice(0, N - 1).map((t, i) => {
        const b = btn(
          t,
          `cut${i}`,
          () => {
            cut = cut === i ? -1 : i;
            lab.res?.set(cut < 0 ? 'ok' : 'bad', cut < 0 ? D.joined : fill(D.cutBad, { 카드: t }));
            paint();
          },
          ''
        );
        cg.appendChild(b);
        return b;
      });
      cutBox.appendChild(cg);
      p.body.appendChild(cutBox);
    },
    level: () => paint(),
    reset: () => {
      n = 0;
      cut = -1;
      paint();
    },
    demo: () => {
      for (let i = 0; i < N; i++) lab.after(0.6 + i * 0.75, () => pick(i));
    },
    exit: () => {
      cards = [];
      cutB = [];
      hint = cutBox = null;
    }
  });
  tags.add(STATIONS['fire-problem'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  let kf = 0;
  let w = 0;
  let kw = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      for (let i = 0; i < N; i++) link.set(i, live(i) ? 1 : 0);
      kf = ease(kf, live(1) ? 1 : 0, d, 4);
      flame.update(t, kf);
      const st = live(2);
      puffs.update(st, (i) => {
        // 증기는 관 옆을 따라 물통 → 터빈으로 간다
        const u = (t * 0.45 + i / 9) % 1;
        const x = u < 0.25 ? X(2) : X(2) + (X(3) - 0.1 - X(2)) * Math.min(1, (u - 0.25) / 0.5);
        const y = u < 0.25 ? 0.28 + u * 0.4 : u < 0.75 ? 0.38 : 0.38 - (u - 0.75) * 0.5;
        return [x, y, Z + 0.03, 0.022];
      });
      w = ease(w, live(3) ? 7 : 0, d, 2);
      turbine.rotation.x -= w * d;
      dots.update(d, live(5) && w > 1 ? 0.5 : 0);
      kw = ease(kw, live(6) ? 1 : 0, d, 4);
      const q = Math.round(kw * 20) / 20;
      win.set(0, q);
      win.set(1, q);
    },
    dispose: () => lab.dispose()
  };
}
