// future-convert 「에너지는 꼴만 바뀌어요: 효율」 — 넣은 에너지 기둥(100) → 장치 → 쓸모 있게 바뀐 몫 + 열 같은 다른 꼴로 바뀐 몫(두 기둥을 더하면 넣은 것과 같다, EV1-069).
// 장치 셋: 양수 발전 약 80%(EV1-065) · 1883년 셀레늄 태양 전지 1%도 안 됨(EV1-043) · 1954년 실리콘 태양 전지 약 4~6%(EV1-045). 두 태양 전지끼리만 견준다.
// 막대(0~120)로 어림하고 연다. 100을 넘기면 실패(나온 에너지는 넣은 에너지보다 많을 수 없다), 너무 낮거나 높으면 어느 쪽인지 말한다.
// 그리기 호출: 기둥 3 + 어림 고리 1 + 장치 3 + 물 1 + 점 3 + 판 1.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, PROBES, type Pt, type Seg, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, worldOf } from '../kit';
import { pvMat, turbineG } from '../power';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const D = EXP.convert;
const L = STATIONS['future-convert'].labels;
/** 기둥에 그리는 쓸모 있는 몫(1%도 안 됨은 0.8, 약 4~6% 는 5 로 그린다) */
const USE = [80, 0.8, 5];
/** 맞은 것으로 치는 어림 [쉬움 아래, 위, 보통 아래, 위] */
const FIT = [
  [65, 95, 74, 86],
  [0, 8, 0, 2],
  [2, 14, 3, 8]
];
/** 기둥 높이(100 = H) */
const H = 0.7;
const IX = -0.95;
const UX = 0.62;
const RX = 1.0;
const Y0 = 0.05;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  addStat(c, s, top, [cylG(0.13, H, 'y', IX, Y0 + H / 2, 0.1, 30), cylG(0.13, H * 1.2, 'y', UX, Y0 + H * 0.6, 0.1, 30), cylG(0.13, H, 'y', RX, Y0 + H / 2, 0.1, 30)], M.glass);
  addStat(c, s, top, [IX, UX, RX].map((x) => cylG(0.15, 0.03, 'y', x, 0.04, 0.1, 30)), M.steel);
  // 100 높이 눈금(넣은 만큼)
  addStat(c, s, top, [IX, UX, RX].map((x) => new THREE.TorusGeometry(0.133, 0.007, 8, 32).rotateX(Math.PI / 2).translate(x, Y0 + H, 0.1)), M.white);
  addStat(c, s, top, [boxG(0.66, 0.05, 0.6, -0.16, 0.055, 0.05)], M.steelDark);

  const col = (x: number, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(cylG(0.118, 1, 'y', 0, 0.5, 0, 28), mat);
    m.position.set(x, Y0, 0.1);
    g.add(m);
    return m;
  };
  const cIn = col(IX, M.light);
  const cUse = col(UX, M.elec);
  const cRest = col(RX, M.heat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.013, 10, 36).rotateX(Math.PI / 2), M.okGreen);
  g.add(ring);

  // ── 장치 셋(하나만 보인다) ──
  const dev: THREE.Group[] = [0, 1, 2].map(() => new THREE.Group());
  // 양수: 높은 못과 낮은 못, 물관, 터빈
  dev[0]!.add(
    new THREE.Mesh(mergeGeos([boxG(0.26, 0.42, 0.34, -0.32, 0.29, 0), boxG(0.3, 0.03, 0.38, -0.32, 0.515, 0), boxG(0.28, 0.04, 0.38, 0.02, 0.1, 0)]), M.stone),
    new THREE.Mesh(mergeGeos([boxG(0.24, 0.04, 0.32, -0.32, 0.55, 0), boxG(0.24, 0.02, 0.33, 0.02, 0.13, 0)]), M.water),
    new THREE.Mesh(mergeGeos([rodG([-0.2, 0.53, 0.05], [-0.06, 0.24, 0.05], 0.03, 14), rodG([-0.06, 0.24, 0.05], [-0.06, 0.13, 0.05], 0.03, 14), cylG(0.075, 0.16, 'x', -0.06, 0.24, 0.05, 24)]), M.glass)
  );
  const spin = new THREE.Mesh(turbineG(0.7, 0.24, 0.06), M.steel);
  spin.position.set(-0.06, 0.24, 0.05);
  dev[0]!.add(spin);
  const cell = (mat: THREE.Material, w: number, h: number): THREE.Mesh => {
    const b = boxG(w, 0.02, h, 0, 0, 0);
    b.rotateX(0.75);
    b.translate(-0.16, 0.34, 0.05);
    return new THREE.Mesh(b, mat);
  };
  const legs = (): THREE.Mesh => new THREE.Mesh(mergeGeos([-1, 1].flatMap((k) => [rodG([-0.16 + k * 0.16, 0.08, -0.06], [-0.16 + k * 0.16, 0.44, -0.06], 0.011, 8), rodG([-0.16 + k * 0.16, 0.08, 0.16], [-0.16 + k * 0.16, 0.24, 0.16], 0.011, 8)])), M.steel);
  dev[1]!.add(cell(c.P.get('nw:selen', () => new THREE.MeshStandardMaterial({ color: 0x6d5a52, metalness: 0.55, roughness: 0.35 })), 0.4, 0.34), legs());
  dev[2]!.add(cell(pvMat(c), 0.46, 0.36), legs());
  g.add(...dev);

  const mid: Pt = [-0.16, 0.36, 0.08];
  const inD = new FlowDots([[IX + 0.12, 0.36, 0.1], mid], 9, 0.02, M.light);
  const useD = new FlowDots([[mid[0] + 0.1, 0.36, 0.1], [UX - 0.13, 0.36, 0.1]], 7, 0.02, M.elec);
  const restD = new FlowDots([[mid[0] + 0.1, 0.3, 0.12], [0.3, 0.12, 0.42], [0.9, 0.12, 0.42], [RX, 0.14, 0.24]], 14, 0.02, M.heat);
  g.add(inD.mesh, useD.mesh, restD.mesh);

  // 뒤 판: 장치 이름과 열어 본 값
  const got = [false, false, false];
  let cur = 0;
  const board = new Board(900, 330, 1.7, 0.623, (q, w, h) => {
    q.fillStyle = '#14233a';
    roundRect(q, 0, 0, w, h, 24);
    q.fill();
    q.textBaseline = 'middle';
    D.cards.forEach((t, i) => {
      const y = 58 + i * 106;
      if (i === cur) {
        q.fillStyle = 'rgba(242,194,48,.2)';
        roundRect(q, 14, y - 46, w - 28, 92, 14);
        q.fill();
      }
      q.textAlign = 'left';
      q.fillStyle = '#eef4fb';
      q.font = `800 38px ${FONT}`;
      q.fillText(t, 36, y);
      q.textAlign = 'right';
      q.fillStyle = got[i] ? '#ffd45a' : '#7f90a6';
      q.font = `900 42px ${FONT}`;
      q.fillText(got[i] ? D.vals[i]! : '?', w - 36, y);
    });
  });
  board.mesh.position.set(0, 1.18, -0.6);
  g.add(board.mesh);
  addStat(c, s, top, [-0.7, 0.7].map((x) => rodG([x, 0.03, -0.62], [x, 1.2, -0.62], 0.016, 10)), M.steelDark);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: D_COLOR });
  tg(L.input!, IX, 0.075, 0.36);
  tg(L.useful!, 0.42, 0.075, 0.56);
  tg(L.rest!, 0.92, 0.075, 0.68);

  // ── 상태 ──
  let guess = 50;
  let open = false;
  let won = false;
  let seg: Seg | null = null;
  let sl: { input: HTMLInputElement; set(v: number): void } | null = null;
  let hint: HTMLElement | null = null;
  let io: HTMLElement | null = null;
  const paint = (): void => {
    seg?.set(cur);
    if (hint) {
      hint.style.display = lab.easy && !open ? '' : 'none';
      hint.textContent = D.hints[cur]!;
    }
    if (io) io.textContent = `${D.inputs[cur]} → ${D.outs[cur]}`;
    board.redraw();
  };
  const pick = (i: number): void => {
    cur = i;
    open = got[i]!;
    lab.res?.set(open ? 'ok' : '', open ? D.ok[i]! : '');
    paint();
  };
  const judge = (): void => {
    const f = FIT[cur]!;
    const lo = f[lab.easy ? 0 : 2]!;
    const hi = f[lab.easy ? 1 : 3]!;
    open = false;
    if (guess > 100) lab.res?.set('bad', D.badOver);
    else if (guess < lo) lab.res?.set('bad', D.badLow);
    else if (guess > hi) lab.res?.set('bad', D.badHigh);
    else {
      open = got[cur] = true;
      if (!won && got.every(Boolean)) {
        won = true;
        lab.res?.set('ok', `${D.ok[cur]} ${D.success}`);
      } else lab.res?.set('ok', D.ok[cur]!);
    }
    paint();
  };
  const init = (): void => {
    cur = 0;
    got.fill(false);
    open = won = false;
    guess = 50;
    sl?.set(50);
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-convert'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.5, 2.9), target: W(0, 0.62, 0) },
    bubbleY: top + 1.85,
    controls: (p) => {
      seg = pickSeg(p, D.device, D.cards, 'dev', (i) => (lab.user(), pick(i)));
      io = el('p', 'nw-state');
      p.body.appendChild(io);
      const q = p.slider({
        label: D.guess,
        min: 0,
        max: 120,
        step: 1,
        value: 50,
        ends: D.ends,
        format: (v) => fill(D.guessN, { 수: v }),
        onInput: (v) => {
          lab.user();
          guess = v;
          if (!got[cur]) lab.res?.set('', '');
        }
      });
      q.input.dataset.k = 'guess';
      sl = q;
      if (!q.el.parentElement) p.body.appendChild(q.el);
      hint = el('p', 'nw-tip');
      p.body.appendChild(hint);
      addRow(p, btn(D.go, 'go', () => (lab.user(), judge()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => {
      p.body.appendChild(el('p', 'mk-exp-note', D.pair));
      lab.idea(p, D.ideas, D.ideaOk, D.ideaBad);
    },
    level: init,
    reset: init,
    demo: () => {
      for (let i = 1; i <= 6; i++) lab.after(0.7 + i * 0.35, () => ((guess = 50 + i * 5), sl?.set(guess)));
      lab.after(3.6, () => (judge(), (lab.demoing = false)));
    },
    exit: () => {
      seg = null;
      sl = null;
      hint = io = null;
    }
  });
  tags.add(STATIONS['future-convert'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  let idle = 0;
  const live = (): boolean => !lab.on || open;
  PROBES.list.push({ name: 'convert', live, dots: [inD, useD, restD] });
  let hu = 0;
  let hr = 0;
  let gy = 50;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) idle = (idle + d) % 15;
      const k = lab.on ? cur : Math.floor(idle / 5);
      const on = live();
      dev.forEach((q, i) => (q.visible = i === k));
      if (k === 0 && on) spin.rotation.x += d * 6;
      cIn.scale.y = H;
      hu = ease(hu, on ? USE[k]! / 100 : 0, d, on ? 3 : 14);
      hr = ease(hr, on ? 1 - USE[k]! / 100 : 0, d, on ? 3 : 14);
      cUse.scale.y = Math.max(0.0005, hu * H);
      cRest.scale.y = Math.max(0.0005, hr * H);
      cUse.visible = hu > 0.002;
      cRest.visible = hr > 0.002;
      ring.visible = lab.on;
      gy = ease(gy, guess, d, 14);
      ring.position.set(UX, Y0 + (gy / 100) * H, 0.1);
      inD.update(d, on ? 0.3 : 0);
      useD.update(d, on ? 0.3 : 0);
      restD.update(d, on ? 0.3 : 0);
    },
    dispose: () => lab.dispose()
  };
}
