// lab-problem 「① 문제 확인」 — 흩어진 걸음 카드 여섯 장을 첫걸음부터 차례로 길에 놓는다(교E 214~219). 맞으면 그 칸의 등이 켜지고, 틀리면 튕겨 나온다.
// 그리기 호출: 카드 1 + 등 1 + 물음 판 1(받침은 정적).

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, el, plinthFor, A_COLOR, HALL_COLOR } from '../common';
import { EXP, ORD, STATIONS, STEPS, fill } from '../data';
import type { Slot } from '../zone';
import { Lab, LampSet, type Pt, addStat, boxG, cylG, localGroup, rodG, worldOf } from '../kit';
import { CardSet } from '../gear';
import { css, roundRect } from '../../../../../musk/kit/text';
import { fitText } from '../write';

const D = EXP.problem;
const T = STATIONS['lab-problem'];
/** 흩어진 자리의 차례(왼쪽부터) */
const MIX = [3, 0, 5, 2, 4, 1];
const X = (i: number): number => (i - 2.5) * 0.4;

/** 걸음 그림(글자 없음): 물음표 · 돋보기 · 갈림길에서 하나 · 연필과 선 · 망치 · 별 점수표 */
export function stepIcon(g: CanvasRenderingContext2D, i: number, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.strokeStyle = g.fillStyle = '#5b3a8c';
  g.lineWidth = 9;
  g.lineCap = g.lineJoin = 'round';
  const line = (...p: number[]): void => {
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let k = 2; k < p.length; k += 2) g.lineTo(p[k]!, p[k + 1]!);
    g.stroke();
  };
  const dot = (cx: number, cy: number, q: number, full = true): void => {
    g.beginPath();
    g.arc(cx, cy, q, 0, 7);
    full ? g.fill() : g.stroke();
  };
  if (i === 0) {
    g.beginPath();
    g.arc(0, -16, 22, Math.PI, Math.PI * 2.35);
    g.quadraticCurveTo(0, 6, 0, 20);
    g.stroke();
    dot(0, 40, 6);
  } else if (i === 1) {
    dot(-8, -8, 26, false);
    line(12, 12, 36, 38);
  } else if (i === 2) {
    line(0, 42, 0, 14, -30, -14);
    line(0, 14, 30, -14);
    dot(-32, -26, 12, false);
    dot(32, -26, 13);
  } else if (i === 3) {
    line(-38, 38, 10, 38);
    line(-24, 18, -30, 34, -14, 28, 32, -20, 22, -30, -24, 18);
  } else if (i === 4) {
    line(-26, 38, 12, -8);
    g.lineWidth = 20;
    line(-6, -28, 30, 6);
  } else {
    g.lineWidth = 7;
    g.strokeRect(-30, -40, 60, 80);
    for (const q of [-20, 0, 20]) {
      dot(-14, q, 5);
      line(0, q, 16, q);
    }
  }
  g.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  // 길(여섯 칸의 홈대)과 칸 사이 화살 막대, 물음 판 기둥
  addStat(c, s, top, [boxG(2.52, 0.06, 0.2, 0, 0.03, -0.3), boxG(2.52, 0.1, 0.03, 0, 0.08, -0.38)], M.wood);
  addStat(c, s, top, [0, 1, 2, 3, 4].map((i) => cylG(0.001, 0.06, 'x', X(i) + 0.2, 0.08, -0.17, 14, 0.028)), M.elec);
  addStat(c, s, top, [rodG([-1.05, 0, -0.62], [-1.05, 1.3, -0.62], 0.022, 12), rodG([1.05, 0, -0.62], [1.05, 1.3, -0.62], 0.022, 12)], M.steelDark);
  const cw = 0.34;
  const ch = 0.42;
  const cards = new CardSet(6, cw, ch, (q, i, w, h) => {
    q.fillStyle = css(A_COLOR);
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fdfaf2';
    roundRect(q, 10, 10, w - 20, h - 20, 18);
    q.fill();
    stepIcon(q, i, w / 2, h * 0.34, w * 0.28);
    q.fillStyle = '#1f2a24';
    fitText(q, STEPS[i]!, w / 2, h * 0.62, w - 34, h * 0.33, 52, 900);
  });
  const lamps = new LampSet(STEPS.map((_, i) => [X(i), 0.62, -0.36] as Pt), new THREE.SphereGeometry(0.035, 18, 12), 0x6c7075, 0xffc21a);
  addStat(c, s, top, STEPS.map((_, i) => rodG([X(i), 0.1, -0.4], [X(i), 0.6, -0.37], 0.007, 6)), M.steel);
  const ask = new Board(1280, 300, 2.2, 0.516, (q, w, h) => {
    q.fillStyle = '#2a2140';
    roundRect(q, 0, 0, w, h, 30);
    q.fill();
    q.fillStyle = css(HALL_COLOR);
    q.fillRect(0, h - 16, w, 16);
    q.fillStyle = '#fff6d8';
    fitText(q, T.labels.q!, w / 2, 20, w - 90, h - 50, 68, 900);
  });
  ask.mesh.position.set(0, 1.12, -0.59);
  g.add(cards.mesh, lamps.mesh, ask.mesh);

  // ── 상태 ──
  let placed = 0;
  let idleN = 0;
  let idleT = 0;
  const at = STEPS.map(() => new THREE.Vector3());
  const tilt = STEPS.map(() => 0);
  const kick = STEPS.map(() => 0);
  let bs: HTMLButtonElement[] = [];
  let next: HTMLElement | null = null;
  const n = (): number => (lab.on ? placed : idleN);
  const goal = (i: number): [number, number, number, number] => (i < n() ? [X(i), 0.06 + (ch / 2) * Math.cos(0.12), -0.31, -0.12] : [X(MIX.indexOf(i)), 0.12, 0.43, -1.02]);
  const paint = (): void => {
    bs.forEach((b, i) => {
      b.classList.toggle('done', i < placed);
      b.disabled = i < placed;
      b.classList.remove('bad');
    });
    if (next) next.textContent = placed >= 6 ? '' : fill(D.next, { 번: ORD[placed]!,일: lab.easy ? D.does[placed]! : '?' });
  };
  const put = (i: number): void => {
    if (placed >= 6) return;
    if (i !== placed) {
      paint();
      bs[i]?.classList.add('bad');
      kick[i] = 1;
      return void lab.res?.set('bad', fill(D.bad, { 걸음: STEPS[i]! }));
    }
    placed++;
    paint();
    lab.res?.set(placed === 6 ? 'ok' : 'info', placed === 6 ? D.ok : fill(D.good, { 번: ORD[i]!,걸음: STEPS[i]! }));
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [],
    view: { pos: W(0, 1.35, 2.75), target: W(0, 0.55, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      p.body.appendChild(el('div', 'lw-sec', D.pick));
      next = el('p', 'lw-state');
      p.body.appendChild(next);
      const box = el('div', 'lw-grid');
      box.style.gridTemplateColumns = '1fr 1fr';
      bs = STEPS.map((t, i) => btn(t, `step${i}`, () => (lab.user(), put(i)), ''));
      box.append(...MIX.map((i) => bs[i]!));
      p.body.appendChild(box);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      placed = 0;
      paint();
    },
    reset: () => {
      placed = 0;
      paint();
    },
    demo: () => {
      for (let i = 0; i < 6; i++) lab.after(1 + i * 1.1, () => (put(i), i === 5 && (lab.demoing = false)));
    },
    exit: () => {
      bs = [];
      next = null;
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3();
  STEPS.forEach((_, i) => {
    const [x, y, z, r] = goal(i);
    at[i]!.set(x, y, z);
    tilt[i] = r;
  });
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        idleT = (idleT + d) % 14;
        idleN = Math.min(6, Math.floor(idleT / 1.6));
      }
      const k = 1 - Math.exp(-5 * d);
      for (let i = 0; i < 6; i++) {
        const [x, y, z, r] = goal(i);
        kick[i] = Math.max(0, kick[i]! - d * 1.6);
        v.set(x, y, z);
        const far = at[i]!.distanceTo(v);
        at[i]!.lerp(v, k);
        tilt[i] = tilt[i]! + (r - tilt[i]!) * k;
        const hop = Math.sin(kick[i]! * Math.PI);
        // 옮겨 가는 동안에는 다른 카드 위로 지나가고, 틀리면 길 쪽으로 갔다가 튕겨 나온다
        m.compose(v.set(at[i]!.x, at[i]!.y + Math.min(0.18, far * 0.35) + hop * 0.25, at[i]!.z - hop * 0.45), q.setFromEuler(e.set(tilt[i]!, 0, hop * 0.2)), one);
        cards.set(i, m);
        lamps.set(i, i < n() ? 1 : 0);
      }
    },
    dispose: () => lab.dispose()
  };
}
