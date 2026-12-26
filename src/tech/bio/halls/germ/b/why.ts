// germ-pox-why — 연도 막대(1700~1800년)를 돌려 두 방법이 알려진 해를 찾고, 먼저 있던 방법부터 카드를 놓는다.
// 두 칸: 인두법(뚜껑 있는 작은 그릇) · 우두 접종(나무로 깎은 소). 사람·병의 모습은 그리지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, ease, plinthFor, txt, B_COLOR } from '../common';
import { EXP, RULE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, Lab, LampSet, Order, Plates, SMALL, addPaint, addRow, boxG, cardFace, cylG, latheG, localGroup, mesh, paint, rodG, sphG, worldOf } from '../kit';

const D = EXP.why;
const L = STATIONS['germ-pox-why'].labels;
const YEARS = [21, 96];
const BW = 2.2;
const CX = [-0.62, 0.62];
const SLOT: Pt[] = [[-0.34, 0.16, 0.24], [0.34, 0.16, 0.24]];
const REST: Pt[] = [[0.34, 0.16, 0.56], [-0.34, 0.16, 0.56]];

/** 나무로 깎은 소(단순한 꼴) */
export function cowG(k: number, x: number, y: number, z: number): THREE.BufferGeometry[] {
  const b = (w: number, h: number, d: number, px: number, py: number, pz: number): THREE.BufferGeometry => boxG(w * k, h * k, d * k, x + px * k, y + py * k, z + pz * k);
  return [
    paint(0xb98452, b(0.5, 0.24, 0.2, 0, 0.36, 0), b(0.16, 0.16, 0.15, 0.33, 0.45, 0), b(0.08, 0.09, 0.1, 0.43, 0.41, 0), ...[-0.19, 0.19].flatMap((a) => [-0.065, 0.065].map((q) => b(0.06, 0.26, 0.06, a, 0.13, q)))),
    paint(0xf0e2c8, rodG([x + 0.33 * k, y + 0.52 * k, z + 0.05 * k], [x + 0.36 * k, y + 0.6 * k, z + 0.1 * k], 0.013 * k, 8), rodG([x + 0.33 * k, y + 0.52 * k, z - 0.05 * k], [x + 0.36 * k, y + 0.6 * k, z - 0.1 * k], 0.013 * k, 8)),
    paint(0x7a5230, rodG([x - 0.25 * k, y + 0.45 * k, z], [x - 0.31 * k, y + 0.24 * k, z], 0.012 * k, 6))
  ];
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 연도 막대 ──
  let v = 0;
  let cur = 0;
  let found = [false, false];
  const X = (y: number): number => -BW / 2 + 0.12 + (y / 100) * (BW - 0.24);
  const bar = new Board(1400, 200, BW, BW / 7, (q, w, h) => {
    q.fillStyle = '#fbf3e0';
    q.fillRect(0, 0, w, h);
    const px = (y: number): number => ((X(y) + BW / 2) / BW) * w;
    q.strokeStyle = '#5a3a20';
    for (let y = 0; y <= 100; y += 5) {
      q.lineWidth = y % 20 ? 3 : 6;
      q.beginPath();
      q.moveTo(px(y), h);
      q.lineTo(px(y), h - (y % 20 ? 34 : 58));
      q.stroke();
      if (y % 20 === 0) txt(q, String(1700 + y), px(y), h - 84, 38, '#4a2f18', 'center', 800);
    }
    YEARS.forEach((y, i) => {
      if (!lab.easy && !found[i]) return;
      q.fillStyle = found[i] ? '#2f9a5a' : '#cc7a3a';
      q.beginPath();
      q.moveTo(px(y) - 17, 14);
      q.lineTo(px(y) + 17, 14);
      q.lineTo(px(y), 50);
      q.closePath();
      q.fill();
    });
  });
  bar.mesh.position.set(0, 0.96, -0.46);
  g.add(bar.mesh);
  addPaint(s, top, paint(0x6a4326, boxG(BW + 0.08, BW / 7 + 0.08, 0.04, 0, 0.96, -0.49), boxG(0.06, 0.82, 0.05, -1.0, 0.41, -0.5), boxG(0.06, 0.82, 0.05, 1.0, 0.41, -0.5)));
  const mark = mesh(g, c.M.vc, paint(0xc23a2a, boxG(0.022, BW / 7 + 0.12, 0.02, 0, 0, 0), sphG(0.032, 0, -BW / 14 - 0.07, 0, 14)));
  mark.position.set(X(0), 0.96, -0.43);

  // ── 두 칸(앞이 열린 나무 상자) ──
  for (const x of CX) addPaint(s, top, paint(0x8a5632, boxG(0.72, 0.03, 0.34, x, 0.015, -0.2), boxG(0.72, 0.03, 0.34, x, 0.53, -0.2), boxG(0.03, 0.5, 0.34, x - 0.345, 0.27, -0.2), boxG(0.03, 0.5, 0.34, x + 0.345, 0.27, -0.2)), paint(0xefe3c8, boxG(0.68, 0.5, 0.02, x, 0.27, -0.36)));
  addPaint(
    s,
    top,
    // 인두법: 뚜껑 있는 작은 그릇과 받침 접시
    paint(0xe9eef0, latheG([[0, 0], [0.09, 0], [0.13, 0.08], [0.12, 0.15], [0, 0.15]], CX[0]!, 0.05, -0.19, 28), latheG([[0, 0], [0.19, 0.012], [0.2, 0.03], [0, 0.02]], CX[0]!, 0.03, -0.19, 28)),
    paint(0x4a7fa6, latheG([[0.125, 0], [0.09, 0.04], [0.02, 0.055], [0.02, 0.085], [0, 0.09]], CX[0]!, 0.2, -0.19, 28)),
    ...cowG(0.62, CX[1]! - 0.02, 0.03, -0.19),
    // 카드 놓는 자리
    paint(0xcdb48a, ...SLOT.map(([x, , z]) => boxG(0.6, 0.014, 0.2, x, 0.007, z)))
  );
  const lamps = new LampSet(CX.map((x) => [x, 0.565, -0.12] as Pt), cylG(0.04, 0.045, 'y', 0, 0, 0, 18));
  g.add(lamps.mesh);
  const glow = new THREE.InstancedMesh(boxG(0.66, 0.48, 0.004), new THREE.MeshBasicMaterial({ color: 0xffd77a, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }), 2);
  glow.frustumCulled = false;
  CX.forEach((x, i) => glow.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0.27, -0.345)));
  g.add(glow);

  const plates = new Plates(g, 2, 0.58, 0.25, (q, i, w, h) => cardFace(q, w, h, lab.easy || !lab.on ? D.cards[i]! : D.cardsN[i]!, B_COLOR), -0.3);
  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.old!, CX[0]!, 0.65, -0.05);
  tg(L.cow!, CX[1]!, 0.65, -0.05);

  let input: { set(v: number): void } | null = null;
  const lay = (): void => [0, 1].forEach((i) => {
    const at = order.slots.indexOf(i);
    plates.to(i, at >= 0 ? SLOT[at]! : REST[i]!);
  });
  const order = new Order(2, () => (lab.easy ? D.cards : D.cardsN), () => (lab.user(), lay()), (i) => !found[i]);
  const turn = (y: number): void => {
    v = y;
    input?.set(y);
    YEARS.forEach((q, i) => {
      if (Math.abs(y - q) > (lab.easy ? 1 : 0)) return;
      if (!found[i]) {
        found[i] = true;
        bar.redraw();
        order.sync();
      }
      lab.res?.set('info', D.found[i]!);
    });
  };
  const check = (): void => {
    if (!found.every(Boolean)) lab.res?.set('bad', D.dark);
    else if (!order.full()) lab.res?.set('info', UI.putAll);
    else if (!order.right()) lab.res?.set('bad', D.bad);
    else {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    }
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-pox-why'],
    exp: D,
    notes: [RULE, 'simple'],
    view: { pos: W(0.16, 1.4, 2.7), target: W(0.16, 0.5, 0) },
    bubbleY: top + 1.65,
    controls: (p) => {
      const sl = p.slider({ label: D.dial, min: 0, max: 100, step: 1, value: 0, format: (y) => fill(D.year, { 수: 1700 + y }), ends: D.ends, onInput: (y) => (lab.user(), turn(y)) });
      sl.input.dataset.k = 'year';
      input = sl;
      order.ui(p.body, D.put, 'card', [1, 0]);
      addRow(p, btn(UI.check,'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      found = lab.on ? [false, false] : [true, true];
      v = 0;
      input?.set(0);
      order.slots = lab.on ? [] : [0, 1];
      order.sync();
      lay();
      plates.redraw();
      bar.redraw();
    },
    demo: () => {
      for (let i = 1; i <= 7; i++) lab.after(0.8 + i * 0.25, () => turn(i * 3));
      for (let i = 1; i <= 15; i++) lab.after(4.6 + i * 0.16, () => turn(21 + i * 5));
      lab.after(9.4, () => put(0));
      lab.after(10.6, () => put(1));
      lab.after(12, check);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (input = null)
  });
  /** 시범이 카드를 놓을 때(손댐으로 치지 않는다) */
  const put = (i: number): void => {
    order.slots = [...order.slots, i];
    order.sync();
    lay();
  };
  tags.add(STATIONS['germ-pox-why'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  lab.reset();
  plates.snap();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      cur = ease(cur, v, d, 12);
      mark.position.x = X(cur);
      let on = 0;
      const mat = new THREE.Matrix4();
      found.forEach((f, i) => {
        lamps.set(i, f ? 1 : 0);
        if (f) glow.setMatrixAt(on++, mat.makeTranslation(CX[i]!, 0.27, -0.345));
      });
      glow.count = Math.max(1, on);
      glow.visible = on > 0;
      glow.instanceMatrix.needsUpdate = true;
      plates.update(d);
    },
    dispose: () => lab.dispose()
  };
}
