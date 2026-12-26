// body-insulin — 연구가 이어진 차례(뽑아내기 → 더 깨끗하게 거르기 → 사람에게 쓰임 → 미생물이 만듦) 카드 넷을 놓는다.
// 차례가 맞으면 오른쪽 미생물 통에서 병이 고르게 늘어선다. 동물·주사 장면은 그리지 않는다. 약 쓰는 방법 안내도 없다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, photoStand, B_COLOR } from '../common';
import { EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { type Pt, Dots, Lab, Order, Plates, addRow, boxG, cardFace, cylG, latheG, mesh, paint, paintAll, stage } from '../kit';

const D = EXP.insulin;
const T = STATIONS['body-insulin'];
/** 놓는 자리(앞줄)와 기다리는 자리(뒷줄, 섞인 차례) */
const PUT = (i: number): Pt => [-0.9 + i * 0.6, 0.11, 0.6];
const WAIT = [2, 0, 3, 1];
const POOL = (i: number): Pt => [-0.9 + WAIT.indexOf(i) * 0.6, 0.12, 0.28];
const NB = 12;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const BZ = -0.3;

  // ── 뽑아내는 그릇 · 거르는 기둥 · 모은 병 ──
  const flask = (x: number, liq: number, col: number): THREE.BufferGeometry[] => [paint(col, latheG([[0, 0.01], [0.105, 0.01], [0.115, 0.03], [0.115 - liq * 0.35, 0.03 + liq], [0, 0.03 + liq]], x, 0.03, BZ))];
  st.put(
    paint(0xe9eef2, boxG(2.4, 0.03, 0.5, 0, 0.015, BZ)),
    ...flask(-1.0, 0.1, 0xd9914a),
    // 거르는 기둥: 굵은 층 → 고운 층
    paint(0x8a97a3, cylG(0.012, 0.6, 'y', -0.6, 0.33, BZ - 0.08, 10), boxG(0.16, 0.02, 0.2, -0.56, 0.04, BZ - 0.02), boxG(0.03, 0.02, 0.1, -0.58, 0.5, BZ - 0.04)),
    paint(0xd9914a, cylG(0.058, 0.08, 'y', -0.54, 0.53, BZ, 24)),
    paint(0xe6cfa0, cylG(0.058, 0.12, 'y', -0.54, 0.43, BZ, 24)),
    paint(0xf6efdc, cylG(0.058, 0.12, 'y', -0.54, 0.31, BZ, 24)),
    paint(0xaab5be, latheG([[0.06, 0.25], [0.012, 0.19], [0.012, 0.15]], -0.54, 0, BZ)),
    ...flask(-0.54, 0.035, 0xf5e3b0),
    // 모은 작은 병 하나
    paint(0xf5e3b0, cylG(0.034, 0.07, 'y', -0.2, 0.066, BZ, 20)),
    paint(0xe0784e, cylG(0.026, 0.03, 'y', -0.2, 0.135, BZ, 20)),
    // 미생물 통: 받침과 뚜껑
    paint(0x5a6b7c, cylG(0.2, 0.06, 'y', 0.24, 0.06, BZ, 40), cylG(0.2, 0.05, 'y', 0.24, 0.62, BZ, 40), cylG(0.03, 0.08, 'y', 0.24, 0.68, BZ, 14), cylG(0.016, 0.12, 'x', 0.47, 0.13, BZ, 12)),
    paint(0xcfe7ea, boxG(0.72, 0.02, 0.4, 0.84, 0.04, BZ))
  );
  const clear = new THREE.Mesh(paintAll([paint(0xffffff, latheG([[0.02, 0.17], [0.125, 0.0], [0.13, 0.02], [0.035, 0.2], [0.035, 0.27]], -1.0, 0.03, BZ), latheG([[0.125, 0.0], [0.13, 0.02], [0.06, 0.12]], -0.54, 0.03, BZ), cylG(0.19, 0.5, 'y', 0.24, 0.34, BZ, 40))]), M.glass);
  clear.renderOrder = 3;
  g.add(clear);
  st.put(paint(0xf3e0a4, cylG(0.17, 0.4, 'y', 0.24, 0.29, BZ, 40)));
  // 통 겉에 비치는 미생물(짧은 막대)
  const mic = new Dots(g, new THREE.CapsuleGeometry(0.011, 0.028, 4, 8), c.P.get('bd:mic', () => new THREE.MeshStandardMaterial({ color: 0x3aa58a, roughness: 0.6 })), 40);
  // 고르게 만든 병
  const bottles = new Dots(g, paintAll([paint(0xf5e3b0, cylG(0.034, 0.07, 'y', 0, 0.035, 0, 18)), paint(0x3aa58a, cylG(0.026, 0.03, 'y', 0, 0.085, 0, 18))]), M.vc, NB);
  // 카드 놓는 자리 표시
  st.put(...[0, 1, 2, 3].map((i) => paint(0xc9d4de, boxG(0.54, 0.008, 0.16, PUT(i)[0], 0.004, 0.6))));
  mesh(g, M.vc, paint(0x7a8894, ...[0, 1, 2].map((i) => new THREE.ConeGeometry(0.022, 0.05, 3).rotateZ(-Math.PI / 2).translate(-0.6 + i * 0.6, 0.02, 0.7))));

  tg(T.labels.b0!, -1.0, 0.4, BZ);
  tg(T.labels.b1!, -0.54, 0.68, BZ);
  tg(T.labels.b2!, -0.2, 0.24, BZ);
  tg(T.labels.tank!, 0.24, 0.8, BZ);
  photoStand(c, s, st.top, 'body-insulin-model', { lx: 0.88, lz: -0.6, y: 0.62, width: 0.46 });

  // ── 체험 ──
  const plates = new Plates(g, 4, 0.52, 0.2, (q, i, w, h) => cardFace(q, w, h, (lab.easy ? D.plates : D.platesN)[i]!, B_COLOR));
  const order: Order = new Order(4, () => (lab.easy ? D.cards : D.cardsN), () => lab.user(), () => place());
  let made = NB;
  let want = NB;
  const place = (): void => {
    for (let i = 0; i < 4; i++) {
      const at = order.slots.indexOf(i);
      plates.to(i, at >= 0 ? PUT(at) : POOL(i));
    }
    // 차례를 바꾸면 병도 비운다
    if (lab.on) want = made = 0;
  };
  const check = (): void => {
    if (!order.full()) return void lab.res?.set('info', UI.putAll);
    if (order.right()) {
      lab.demoing = false;
      want = NB;
      return void lab.res?.set('ok', D.ok);
    }
    // 앞뒤가 바뀐 첫 짝의 까닭
    const at = (i: number): number => order.slots.indexOf(i);
    lab.res?.set('bad', at(3) !== 3 ? D.bad[2]! : at(0) > at(1) ? D.bad[0]! : D.bad[1]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note],
    view: { pos: W(0.05, 1.45, 2.7), target: W(0, 0.28, 0.02) },
    bubbleY: st.top + 1.45,
    controls: (p) => {
      order.ui(p.body, D.title, 'card', WAIT);
      addRow(p, btn(UI.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      order.clear();
      if (!lab.on) order.slots = [0, 1, 2, 3];
      plates.redraw();
      place();
      want = made = lab.on ? 0 : NB;
    },
    demo: () => {
      [0, 1, 2, 3].forEach((i) => lab.after(1 + i * 1.3, () => order.put(i)));
      lab.after(6.6, check);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad)
  });
  lab.reset();
  plates.snap();

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      plates.update(d);
      made = Math.min(want, made + d * 4);
      for (let i = 0; i < 40; i++) {
        // 각과 높이를 서로 다른 비로 흩어야 한 줄로 꿰인 나선처럼 보이지 않는다
        const a = i * 0.75488 * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.12;
        const y = 0.13 + ((i * 0.56984 + t * 0.03) % 1) * 0.34;
        mic.set(i, 0.24 + Math.cos(a) * 0.176, y, BZ + Math.sin(a) * 0.176, 1, i * 1.3 + Math.sin(t + i) * 0.3);
      }
      mic.flush();
      for (let i = 0; i < NB; i++) {
        const k = clamp01(made - i);
        bottles.set(i, 0.56 + (i % 6) * 0.112, 0.05 + (1 - k) * 0.1, BZ - 0.08 + Math.floor(i / 6) * 0.14, k);
      }
      bottles.flush();
    },
    dispose: () => lab.dispose()
  };
}
