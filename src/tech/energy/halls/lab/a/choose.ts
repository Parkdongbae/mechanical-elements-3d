// lab-choose 「③ 해결 방안 탐색 및 선정」 — 부품 네 가지를 낮 칸·밤 칸에 놓아 보고 그때 쓸 수 있는 것을 고른다(EV2-019·020·021).
// 날씨가 둘이다: 「낮에 맑고 밤에 바람」이면 낮 태양 전지·밤 바람 전동기, 「낮에 맑고 온종일 바람」이면 낮에 바람 전동기도 된다 — 되는 짜임을 모두 받아들인다.
// 칸마다 부품 → 전선 두 가닥 → 전등(닫힌 길). 부품이 그때 전기를 만들지 못하면 점도 불빛도 없다.
// 그리기 호출: 칸 그림 1 + 카드 1 + 놓인 부품(칸마다 많아야 5) + 날개 2 + 전등 1 + 점 2.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, LampSet, PROBES, type Pt, type Seg, addRow, addStat, boxG, cylG, localGroup, pickSeg, rodG, worldOf } from '../kit';
import { type Piece, motorG, pieces, propG, solarG } from '../gear';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { fitText } from '../write';

const D = EXP.choose;
const T = STATIONS['lab-choose'];
const BX = [-0.62, 0.62];
const BZ = -0.12;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  addStat(c, s, top, BX.map((x) => boxG(1.14, 0.03, 0.86, x, 0.015, BZ)), M.white);
  addStat(c, s, top, [boxG(0.03, 0.72, 0.86, 0, 0.36, BZ)], M.wood);

  // ── 뒤 그림: 낮 하늘 · 밤하늘(바람 세기에 따라 바람 줄) ──
  let day = 0;
  const back = new Board(1140, 400, 2.36, 0.828, (q, w, h) => {
    for (const k of [0, 1]) {
      const x0 = (k * w) / 2;
      const gr = q.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, k ? '#14204a' : '#6fb4ea');
      gr.addColorStop(1, k ? '#3a3a74' : '#e2f1fb');
      q.fillStyle = gr;
      q.fillRect(x0, 0, w / 2, h);
      q.fillStyle = k ? '#ffefb8' : '#ffc93a';
      q.beginPath();
      if (k) {
        q.arc(x0 + 90, 84, 44, Math.PI * 0.3, Math.PI * 1.7);
        q.arc(x0 + 116, 84, 37, Math.PI * 1.62, Math.PI * 0.38, true);
      } else q.arc(x0 + 90, 84, 44, 0, 7);
      q.fill();
      if (k) for (let i = 0; i < 26; i++) q.fillRect(x0 + ((i * 197) % (w / 2)), (i * 83) % (h * 0.7), 4, 4);
      // 바람 줄
      const strong = k === 1 || day === 1;
      q.strokeStyle = k ? 'rgba(190,225,250,.85)' : 'rgba(40,110,160,.75)';
      q.lineWidth = 7;
      q.lineCap = 'round';
      for (let i = 0; i < (strong ? 3 : 1); i++) {
        const y = 150 + i * 48;
        const L = strong ? 200 : 70;
        q.beginPath();
        q.moveTo(x0 + 300 - i * 26, y);
        q.quadraticCurveTo(x0 + 300 + L * 0.6 - i * 26, y - 16, x0 + 300 + L - i * 26, y);
        q.stroke();
      }
      q.fillStyle = 'rgba(20,22,40,.82)';
      roundRect(q, x0 + 160, 26, 380, 64, 16);
      q.fill();
      q.fillStyle = '#fff';
      q.font = `900 40px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(k ? T.labels.night! : T.labels.day!, x0 + 350, 60);
    }
  });
  back.mesh.position.set(0, 0.5, BZ - 0.47);
  addStat(c, s, top, [boxG(2.42, 0.88, 0.03, 0, 0.5, BZ - 0.492)], M.steelDark);
  g.add(back.mesh);

  // ── 놓이는 부품(칸 둘 × 네 가지) ──
  const model = (k: number): Piece[] => {
    if (k === 0) return solarG(c, 0.42);
    if (k === 1) return motorG(c, 0.062, 0.3);
    if (k === 2) return [{ geos: [cylG(0.15, 0.012, 'y', 0, 0.02, 0, 36)], mat: M.brass }, { geos: [cylG(0.1, 0.012, 'y', 0, 0.032, 0, 32)], mat: M.paper }];
    const pel: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) pel.push(boxG(0.035, 0.044, 0.035, (i - 2) * 0.055, 0.038, (j - 2) * 0.055));
    return [{ geos: [boxG(0.29, 0.016, 0.29, 0, 0.008, 0), boxG(0.29, 0.016, 0.29, 0, 0.068, 0)], mat: M.paper }, { geos: pel, mat: M.iron }];
  };
  const MX = -0.26;
  const sets = BX.map((x) =>
    [0, 1, 2, 3].map((k) => {
      const q = new THREE.Group();
      q.add(...pieces(model(k)));
      q.position.set(x + MX, 0.03, BZ - 0.06);
      g.add(q);
      return q;
    })
  );
  const props = BX.map((_, i) => {
    const m = new THREE.Mesh(propG(0.22, 3, -1, 0.9), M.white);
    m.position.set(0, 0.3, 0.062 * 2.25);
    sets[i]![1]!.add(m);
    return m;
  });
  // ── 전등과 전선 두 가닥 ──
  const LX = 0.33;
  addStat(c, s, top, BX.flatMap((x) => [cylG(0.09, 0.05, 'y', x + LX, 0.055, BZ + 0.02, 26), cylG(0.045, 0.06, 'y', x + LX, 0.11, BZ + 0.02, 20)]), M.steelDark);
  const lamp = new LampSet(BX.map((x) => [x + LX, 0.215, BZ + 0.02] as Pt), new THREE.SphereGeometry(0.085, 24, 18), 0x8d949b, 0xffc21a);
  const loops = BX.map((x) => ({
    out: [[x + MX - 0.1, 0.05, BZ + 0.12], [x + MX - 0.1, 0.045, BZ + 0.3], [x + LX - 0.03, 0.045, BZ + 0.3], [x + LX - 0.03, 0.05, BZ + 0.1]] as Pt[],
    back: [[x + LX + 0.03, 0.05, BZ + 0.1], [x + LX + 0.03, 0.045, BZ + 0.37], [x + MX - 0.16, 0.045, BZ + 0.37], [x + MX - 0.16, 0.05, BZ + 0.1]] as Pt[]
  }));
  const run = (p: Pt[]): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, 0.009, 8));
  addStat(c, s, top, loops.flatMap((l) => run(l.out)), M.plus);
  addStat(c, s, top, loops.flatMap((l) => run(l.back)), M.minus);
  const dots = loops.map((l) => new FlowDots([...l.out, ...l.back].map(([x, y, z]) => [x, y + 0.006, z] as Pt), 26, 0.016, M.elec));
  g.add(lamp.mesh, ...dots.map((q) => q.mesh));

  // ── 부품 카드(앞줄): 이름과 쓸 수 있는 때(쉬움) ──
  let cardEasy = true;
  const strip = new Board(1400, 230, 2.46, 0.404, (q, w, h) => {
    for (let i = 0; i < 4; i++) {
      const cw = w / 4;
      q.fillStyle = css(A_COLOR);
      roundRect(q, i * cw + 6, 4, cw - 12, h - 8, 20);
      q.fill();
      q.fillStyle = '#fdfaf2';
      roundRect(q, i * cw + 14, 12, cw - 28, h - 24, 14);
      q.fill();
      q.fillStyle = '#1f2a24';
      fitText(q, D.parts[i]!, (i + 0.5) * cw, 18, cw - 50, cardEasy ? 80 : h - 36, 48, 900);
      if (!cardEasy) continue;
      q.fillStyle = '#4a3a70';
      fitText(q, D.good[i]!, (i + 0.5) * cw, 104, cw - 50, 96, 36, 800);
    }
  });
  strip.mesh.position.set(0, 0.085, 0.585);
  strip.mesh.rotation.x = -1.2;
  addStat(c, s, top, [boxG(2.5, 0.02, 0.42).rotateX(Math.PI / 2 - 1.2).translate(0, 0.073, 0.58)], M.wood);
  g.add(strip.mesh);

  // ── 상태 ──
  let pick = -1;
  const put = [-1, -1];
  let bs: HTMLButtonElement[] = [];
  let tip: HTMLElement | null = null;
  let note: HTMLElement | null = null;
  let daySeg: Seg | null = null;
  /** 칸 k 의 부품이 그때 전기를 만드나 */
  const works = (k: number): boolean => put[k] === 0 ? k === 0 : put[k] === 1 ? k === 1 || day === 1 : false;
  const windAt = (k: number): number => (k === 1 || day === 1 ? 11 : 1.3);
  const paint = (): void => {
    bs.forEach((b, i) => b.classList.toggle('sel', i === pick));
    if (tip) tip.textContent = lab.easy && pick >= 0 ? `${D.goodT}: ${D.good[pick]} · ${D.careT}: ${D.care[pick]}` : '';
    if (note) note.textContent = fill(D.dayNote, { 바람: day ? D.windy : D.calm });
    daySeg?.set(day);
    if (cardEasy !== lab.easy) {
      cardEasy = lab.easy;
      strip.redraw();
    }
  };
  const place = (k: number): void => {
    if (pick < 0) return void lab.res?.set('bad', D.first);
    put[k] = pick;
    const p = pick;
    if (!works(k)) return void lab.res?.set('bad', p === 0 ? D.solarNight : p === 1 ? D.windDay : p === 2 ? D.piezo : D.peltier);
    if (works(0) && works(1)) return void lab.res?.set('ok', put[0] === 0 ? D.ok : D.ok2);
    lab.res?.set('info', fill(k ? D.goodNight : D.goodDay, { 부품: D.parts[p]! }));
  };
  const clear = (): void => {
    pick = -1;
    put.fill(-1);
    paint();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.7, 2.5), target: W(0, 0.3, 0) },
    bubbleY: top + 1.35,
    controls: (p) => {
      daySeg = pickSeg(p, D.day, D.days, 'day', (i) => {
        lab.user();
        day = i;
        back.redraw();
        clear();
        lab.res?.set('', '');
      });
      note = el('p', 'mk-exp-note');
      p.body.appendChild(note);
      p.body.appendChild(el('div', 'lw-sec', D.pick));
      const box = el('div', 'lw-grid');
      box.style.gridTemplateColumns = '1fr 1fr';
      bs = D.parts.map((t, i) => btn(t, `part${i}`, () => (lab.user(), (pick = i), paint()), ''));
      box.append(...bs);
      tip = el('div', 'lw-tip');
      p.body.append(box, tip);
      addRow(p, btn(D.putDay, 'putDay', () => (lab.user(), place(0))), btn(D.putNight, 'putNight', () => (lab.user(), place(1))));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: clear,
    reset: () => {
      if (day) {
        day = 0;
        back.redraw();
      }
      clear();
    },
    demo: () => {
      lab.after(0.8, () => ((pick = 0), paint()));
      lab.after(1.9, () => place(0));
      lab.after(4.2, () => ((pick = 1), paint()));
      lab.after(5.3, () => (place(1), (lab.demoing = false)));
    },
    exit: () => {
      bs = [];
      tip = note = null;
      daySeg = null;
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  [0, 1].forEach((k) => PROBES.list.push({ name: `choose${k}`, live: () => works(k), dots: [dots[k]!], lamps: () => lamp.lit(k) }));
  const w = [0, 0];
  let idle = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        idle = (idle + d) % 14;
        put[0] = idle > 1.5 ? 0 : -1;
        put[1] = idle > 5 ? 1 : -1;
      }
      for (const k of [0, 1]) {
        sets[k]!.forEach((q, i) => (q.visible = put[k] === i));
        w[k] = ease(w[k]!, windAt(k), d, 3);
        props[k]!.rotation.z += w[k]! * d;
        const on = works(k);
        dots[k]!.update(d, on ? 0.55 : 0);
        lamp.set(k, on ? 1 : 0);
      }
    },
    dispose: () => lab.dispose()
  };
}
