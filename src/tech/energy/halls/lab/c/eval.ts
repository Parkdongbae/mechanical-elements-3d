// lab-eval 「⑥ 평가」 — 다섯 항목(창의성·기능성·실용성·경제성·심미성, EV2-024)마다 별 1~5 를 주고, 별이 가장 적은 항목을 찾아 고칠 점을 한 줄로 적는다.
// 점수에 맞고 틀림은 없다. 빈 항목이 있으면 다 채우라고, 가장 적은 항목이 아니면 다시 보라고 말한다(같은 별이 여럿이면 어느 것이나 된다).
// 장치는 두 회로다: 낮에는 태양 전지 → 선풍기, 밤에는 바람 전동기 → 저항 → 발광 다이오드. 저마다 전선 두 가닥으로 닫힌 길이고, 일하지 않는 쪽에는 점이 없다.
// 그리기 호출: 점수표 1 + 장치 약 9 + 머리 1 + 해 1 + 날개 2 + 점 1.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, C_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, LampSet, PROBES, type Pt, SMALL, addRow, addStat, boxG, localGroup, rodG, worldOf } from '../kit';
import { ledHeadG, ledLegG, motorG, movePieces, pieces, propG, resistorG, solarG } from '../gear';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { fitText, textInput } from '../write';

const D = EXP.eval;
const T = STATIONS['lab-eval'];
const N = 5;

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.42 : r;
    i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fillStyle = on ? '#f0a818' : '#e6e0ee';
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = on ? '#b87708' : '#b9b0c8';
  g.stroke();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  // ── 내가 만든 장치(왼쪽): 태양 전지 · 선풍기 · 바람 전동기 · 발광 다이오드가 한 판에 ──
  const X = -0.72;
  addStat(c, s, top, [boxG(1.02, 0.04, 1.06, X, 0.02, 0.02)], M.wood);
  g.add(...pieces([...movePieces(solarG(c, 0.4), X - 0.22, 0.04, -0.22), ...movePieces(motorG(c, 0.06, 0.32), X + 0.24, 0.04, -0.24), ...movePieces(ledLegG(c, 0.055, 0.24), X + 0.26, 0.04, 0.32), ...movePieces(resistorG(c, 0.055), X + 0.29, 0.065, 0.12), ...movePieces(motorG(c, 0.042, 0.17), X - 0.36, 0.04, 0.36), { geos: [rodG([X - 0.44, 0.04, -0.42], [X - 0.44, 0.5, -0.42], 0.008, 10)], mat: M.steel }, { geos: [boxG(0.3, 0.025, 0.14, X + 0.26, 0.052, 0.32)], mat: M.white }]));
  const prop = new THREE.Mesh(propG(0.21, 3, -1, 0.9), M.white);
  prop.position.set(X + 0.24, 0.36, -0.24 + 0.06 * 2.25);
  const led = new LampSet([[X + 0.26, 0.28, 0.32]], ledHeadG(0.055), c.bright ? 0x9b5a55 : 0x7a3a36, 0xff2f1c);
  const y = 0.065;
  const plus: Pt[] = [[X + 0.28, 0.3, -0.34], [X + 0.4, y, -0.34], [X + 0.4, y, 0.12], [X + 0.1775, y, 0.12], [X + 0.1775, 0.09, 0.32]];
  const minus: Pt[] = [[X + 0.2875, 0.09, 0.32], [X + 0.2875, y, 0.44], [X + 0.47, y, 0.44], [X + 0.47, y, -0.4], [X + 0.2, y, -0.4], [X + 0.2, 0.28, -0.34]];
  const run = (p: Pt[]): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, 0.009, 8));
  addStat(c, s, top, run(plus), M.plus);
  addStat(c, s, top, run(minus), M.minus);
  // 점은 긴 다리로 올라가 머리를 지나 짧은 다리로 내려온다
  const through: Pt[] = [[X + 0.1775, 0.112, 0.32], [X + 0.2325, 0.148, 0.32], [X + 0.2325, 0.3, 0.32], [X + 0.2875, 0.3, 0.32]];
  const dots = new FlowDots([...plus, ...through, ...minus], 36, 0.015, M.elec);
  // 낮 회로: 태양 전지 + → 선풍기 전동기 → 태양 전지 −
  const fan = new THREE.Mesh(propG(0.11, 4, 1, 1.5), c.P.get('lw:fanBlade', () => new THREE.MeshStandardMaterial({ color: 0x3fa7d6, roughness: 0.45 })));
  fan.position.set(X - 0.36, 0.21, 0.36 + 0.042 * 2.25);
  const sun = new LampSet([[X - 0.44, 0.54, -0.42]], new THREE.SphereGeometry(0.05, 22, 16), 0x8f97a3, 0xffc93a);
  const dayPlus: Pt[] = [[X - 0.09, 0.215, -0.26], [X + 0.03, y, -0.22], [X + 0.03, y, 0.16], [X - 0.33, y, 0.16], [X - 0.33, 0.21, 0.31]];
  const dayMinus: Pt[] = [[X - 0.39, 0.21, 0.31], [X - 0.39, y, 0.1], [X - 0.04, y, 0.1], [X - 0.04, y, -0.16], [X - 0.15, 0.17, -0.2]];
  addStat(c, s, top, run(dayPlus), M.plus);
  addStat(c, s, top, run(dayMinus), M.minus);
  const dayDots = new FlowDots([...dayPlus, ...dayMinus], 30, 0.015, M.elec);
  g.add(prop, led.mesh, dots.mesh, fan, sun.mesh, dayDots.mesh);
  SMALL.bag.add(T.labels.mine!, W(X, 0.05, 0.63), { yaw: s.yaw, pitch: 0.75, color: C_COLOR });

  // ── 점수표(오른쪽) ──
  const score = [0, 0, 0, 0, 0];
  let fix = -1;
  let memo = '';
  let shown = [...D.demoStars];
  let showFix = 4;
  let showMemo = '';
  const sheet = new Board(1000, 860, 1.42, 1.221, (q, w, h) => {
    q.fillStyle = '#fffdf8';
    roundRect(q, 0, 0, w, h, 28);
    q.fill();
    q.fillStyle = css(C_COLOR);
    roundRect(q, 0, 0, w, 96, 28);
    q.fill();
    q.fillRect(0, 60, w, 36);
    q.fillStyle = '#fff';
    q.font = `900 54px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(D.sheet, w / 2, 50);
    for (let i = 0; i < N; i++) {
      const yy = 160 + i * 104;
      if (i === showFix) {
        q.fillStyle = '#fbe3f0';
        roundRect(q, 24, yy - 46, w - 48, 92, 18);
        q.fill();
      }
      q.fillStyle = '#2a1f33';
      q.textAlign = 'left';
      q.font = `900 48px ${FONT}`;
      q.fillText(D.items[i]!, 54, yy);
      for (let k = 0; k < 5; k++) star(q, 330 + k * 92, yy, 36, k < shown[i]!);
      if (i === showFix) {
        q.fillStyle = '#b0357e';
        q.font = `900 36px ${FONT}`;
        q.fillText(D.fixT, 790, yy);
      }
    }
    q.strokeStyle = '#d9cfe6';
    q.lineWidth = 4;
    roundRect(q, 34, 676, w - 68, 150, 18);
    q.stroke();
    q.fillStyle = showMemo ? '#2a1f33' : '#8a8096';
    fitText(q, showMemo || D.write, w / 2, 684, w - 120, 134, 46, 800);
  });
  sheet.mesh.position.set(0.52, 0.72, -0.18);
  sheet.mesh.rotation.x = -0.14;
  g.add(sheet.mesh);
  addStat(c, s, top, [boxG(1.48, 1.28, 0.03).rotateX(-0.14).translate(0.52, 0.716, -0.2), rodG([0.0, 0, -0.62], [0.0, 0.9, -0.24], 0.018, 10), rodG([1.04, 0, -0.62], [1.04, 0.9, -0.24], 0.018, 10), boxG(1.48, 0.03, 0.1, 0.52, 0.075, -0.06)], M.woodDark);

  // ── 상태 ──
  let done = false;
  let rows: HTMLButtonElement[][] = [];
  let asks: HTMLElement[] = [];
  let findBox: HTMLElement | null = null;
  let input: HTMLInputElement | null = null;
  const redraw = (): void => {
    shown = lab.on ? [...score] : [...D.demoStars];
    showFix = lab.on ? fix : 4;
    showMemo = lab.on ? memo : D.demoFix;
    sheet.redraw();
  };
  const paint = (): void => {
    rows.forEach((r, i) =>
      r.forEach((b, k) => {
        const on = k < score[i]!;
        b.textContent = on ? '★' : '☆';
        b.setAttribute('aria-pressed', String(score[i] === k + 1));
        b.style.color = on ? '#e39a0c' : '';
      })
    );
    asks.forEach((a) => (a.style.display = lab.easy ? '' : 'none'));
    if (findBox) findBox.style.display = done ? '' : 'none';
    findBox?.querySelectorAll<HTMLButtonElement>('button[data-k^=find]').forEach((b, i) => {
      b.classList.toggle('good', fix === i);
      b.classList.remove('bad');
    });
    redraw();
  };
  const give = (i: number, k: number): void => {
    score[i] = k;
    // 별을 바꾸면 찾아 둔 고칠 곳은 다시 찾는다
    fix = -1;
    memo = '';
    paint();
    lab.res?.set('', '');
  };
  const finish = (): void => {
    const e = score.indexOf(0);
    if (e >= 0) return void lab.res?.set('bad', fill(D.bad, { 항목: D.items[e]! }));
    done = true;
    paint();
    lab.res?.set('info', D.find);
  };
  const find = (i: number): void => {
    paint();
    if (score[i]! > Math.min(...score)) {
      findBox?.querySelectorAll<HTMLButtonElement>('button[data-k^=find]')[i]?.classList.add('bad');
      return void lab.res?.set('bad', fill(D.findBad, { 항목: D.items[i]! }));
    }
    fix = i;
    paint();
    lab.res?.set('info', `${fill(D.findOk, { 항목: D.items[i]! })} ${D.fix[i]}`);
  };
  const keep = (): void => {
    const v = (input?.value ?? '').trim();
    if (fix < 0) return void lab.res?.set('bad', D.find);
    if (!v) return void lab.res?.set('bad', D.empty);
    memo = v;
    redraw();
    lab.res?.set('ok', D.ok);
  };
  const init = (): void => {
    score.fill(0);
    fix = -1;
    memo = '';
    done = false;
    if (input) input.value = '';
    paint();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: W(0.05, 1.4, 2.8), target: W(0, 0.48, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      rows = [];
      asks = [];
      D.items.forEach((t, i) => {
        const r = el('div', 'lw-row');
        r.style.cssText = 'align-items:center;flex-wrap:nowrap;margin:2px 0';
        const nm = el('b', '', t);
        nm.style.cssText = 'flex:1 1 auto;font-size:14px';
        r.appendChild(nm);
        rows.push(
          [1, 2, 3, 4, 5].map((k) => {
            const b = btn('☆', `s${i}_${k}`, () => (lab.user(), give(i, k)));
            b.style.cssText = 'flex:0 0 auto;padding:4px 8px;font-size:19px;line-height:1.2';
            b.setAttribute('aria-label', `${t} ${fill(D.star, { 수: k })}`);
            r.appendChild(b);
            return b;
          })
        );
        p.body.appendChild(r);
        const a = el('p', 'mk-exp-note', D.asks[i]);
        a.style.margin = '0 0 4px';
        asks.push(a);
        p.body.appendChild(a);
      });
      addRow(p, btn(D.done, 'done', () => (lab.user(), finish()), 'mk-btn mk-btn-primary'));
      findBox = el('div');
      findBox.appendChild(el('div', 'lw-sec', D.find));
      const fr = el('div', 'lw-pick');
      D.items.forEach((t, i) => fr.appendChild(btn(t, `find${i}`, () => (lab.user(), find(i)), '')));
      findBox.append(fr, el('div', 'lw-sec', D.write));
      input = textInput('memo', D.write, D.hold);
      const kr = el('div', 'lw-row');
      kr.appendChild(btn(D.keep, 'keep', () => (lab.user(), keep())));
      findBox.append(input, kr);
      p.body.appendChild(findBox);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: init,
    reset: init,
    demo: () => {
      D.demoStars.forEach((k, i) => lab.after(0.7 + i * 0.7, () => give(i, k)));
      lab.after(4.6, finish);
      lab.after(5.8, () => find(4));
      lab.after(7.2, () => input && (input.value = D.demoFix));
      lab.after(8.2, () => (keep(), (lab.demoing = false)));
    },
    exit: () => {
      rows = [];
      asks = [];
      findBox = input = null;
      redraw();
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  let u = 0;
  let w = 0;
  let wf = 0;
  // 낮(0~6초) → 쉼 → 밤(8~14초) → 쉼
  const day = (): boolean => u < 6;
  const on = (): boolean => u >= 8 && u < 14;
  PROBES.list.push({ name: 'eval', live: on, dots: [dots], lamps: () => led.lit(0) }, { name: 'eval-day', live: day, dots: [dayDots] });
  redraw();
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      u = (u + d) % 16;
      wf = ease(wf, day() ? 12 : 0, d, 3);
      fan.rotation.z += wf * d;
      dayDots.update(d, day() ? 0.6 : 0);
      sun.set(0, day() ? 1 : 0);
      w = ease(w, on() ? 10 : 0, d, 3);
      prop.rotation.z += w * d;
      dots.update(d, on() ? 0.6 : 0);
      led.set(0, on() ? 1 : 0);
    },
    dispose: () => lab.dispose()
  };
}
