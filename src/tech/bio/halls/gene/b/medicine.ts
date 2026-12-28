// gene-medicine — 통에 유전자·영양 물을 넣을지 고르고 기른다. 왼쪽 병 줄(동물에서 얻기)은 들쭉날쭉한 채 그대로, 오른쪽 병 줄(미생물이 만들기)은 고르게 차오른다.
// 동물의 몸·주사 장면은 그리지 않는다(왼쪽은 병만). 약 쓰는 방법 안내도 없다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, photoStand, smooth, GENE } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Seg, Dots, Lab, addRow, boxG, cylG, mesh, paint, paintAll, pickSeg, stage, tubeG } from '../kit';

const D = EXP.medicine;
const T = STATIONS['gene-medicine'];
const NM = 56;
const NB = 6;
const TX = -0.02;
const TR = 0.27;
/** 왼쪽 병에 담긴 정도(들쭉날쭉) */
const UNEVEN = [0.35, 0.8, 0.15, 0.6, 0.25, 0];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const bx = (side: number, i: number): number => side * 0.86 + ((i % 3) - 1) * 0.17;
  const bz = (i: number): number => 0.16 + Math.floor(i / 3) * 0.2;
  // ── 통, 거르는 곳, 관, 병 선반 둘 ──
  st.put(
    paint(0x5f5670, cylG(TR + 0.03, 0.07, 'y', TX, 0.035, 0, 44), cylG(TR + 0.03, 0.05, 'y', TX, 0.87, 0, 44), cylG(0.04, 0.09, 'y', TX, 0.93, 0, 18), cylG(0.02, 0.62, 'y', TX, 0.55, 0, 12)),
    paint(0xf3ead0, cylG(TR - 0.055, 0.62, 'y', TX, 0.38, 0, 44)),
    paint(0xe9e2f2, boxG(0.62, 0.03, 0.5, -0.86, 0.015, 0.26), boxG(0.62, 0.03, 0.5, 0.86, 0.015, 0.26)),
    paint(0x9aa3b0, tubeG([[TX + TR, 0.14, 0], [0.38, 0.14, 0], [0.42, 0.2, 0.0], [0.46, 0.34, 0.0]], 0.018, 30), tubeG([[0.6, 0.34, 0.0], [0.7, 0.42, 0.04], [0.86, 0.42, 0.1], [0.86, 0.32, 0.16]], 0.018, 30)),
    paint(0x7a6a96, cylG(0.09, 0.2, 'x', 0.53, 0.34, 0, 28)),
    paint(0xf6efdc, ...[0, 1, 2].map((i) => cylG(0.093, 0.025, 'x', 0.47 + i * 0.06, 0.34, 0, 28))),
    paint(0x5f5670, boxG(0.05, 0.25, 0.05, 0.53, 0.125, 0))
  );
  const jar = paintAll([paint(0xffffff, cylG(0.06, 0.2, 'y', 0, 0.1, 0, 22))]);
  const glassJ = new THREE.InstancedMesh(jar, M.glass, NB * 2);
  glassJ.renderOrder = 3;
  const o = new THREE.Object3D();
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < NB; i++) {
      o.position.set(bx(k ? 1 : -1, i), 0.03, bz(i));
      o.updateMatrix();
      glassJ.setMatrixAt(k * NB + i, o.matrix);
    }
  glassJ.frustumCulled = false;
  g.add(glassJ);
  const caps = new Dots(g, cylG(0.045, 0.035, 'y', 0, 0, 0, 20), M.inst, NB * 2);
  const liq = new THREE.InstancedMesh(cylG(0.046, 1, 'y', 0, 0.5, 0, 22), M.inst, NB * 2);
  liq.frustumCulled = false;
  g.add(liq);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < NB; i++) {
      caps.set(k * NB + i, bx(k ? 1 : -1, i), 0.248, bz(i));
      caps.color(k * NB + i, k ? GENE : 0xb98c62);
      liq.setColorAt(k * NB + i, new THREE.Color(k ? 0x6cc48c : 0xe0b45e));
    }
  caps.flush();
  // 통 속 미생물(짧은 막대)과 초록 약 성분
  const mic = new Dots(g, new THREE.CapsuleGeometry(0.014, 0.036, 4, 10), M.inst, NM);
  for (let i = 0; i < NM; i++) mic.color(i, 0x7a55b8);
  const med = new Dots(g, new THREE.SphereGeometry(0.0115, 10, 8), M.inst, 60);
  for (let i = 0; i < 60; i++) med.color(i, GENE);
  // 병에 섞여 들어간 미생물(통에 든 것 그대로 담았을 때)
  const stray = new Dots(g, new THREE.CapsuleGeometry(0.009, 0.022, 4, 8), M.inst, NB * 3);
  for (let i = 0; i < NB * 3; i++) stray.color(i, 0x7a55b8);
  const flow = new Dots(g, new THREE.SphereGeometry(0.014, 10, 8), M.inst, 10);
  for (let i = 0; i < 10; i++) flow.color(i, GENE);
  const shell = new THREE.Mesh(cylG(TR, 0.76, 'y', TX, 0.46, 0, 44), M.glass);
  shell.renderOrder = 3;
  g.add(shell);
  mesh(g, M.vc, paint(0xb9a5dc, cylG(TR + 0.006, 0.02, 'y', TX, 0.7, 0, 44)));

  tg(T.labels.tank!, TX, 1.05, 0);
  tg(T.labels.filter!, 0.53, 0.52, 0.02);
  tg(T.labels.old!, -0.86, 0.36, 0.1);
  tg(T.labels.now!, 0.92, 0.56, 0.05);
  photoStand(c, s, st.top, 'gene-medicine-bioreactor', { lx: -0.82, lz: -0.55, y: 0.85, width: 0.5 });

  // ── 상태 ──
  let gene = 0;
  let food = 0;
  let take = 0;
  let run = -1;
  let k = 1; // 자란 정도
  let shownRun = true;
  let segs: (Seg | null)[] = [null, null, null];
  let takeBox: HTMLElement | null = null;
  const empty = (): void => {
    run = -1;
    k = lab.on ? 0 : 1;
    shownRun = !lab.on;
  };
  const end = (): void => {
    if (!food) return void lab.res?.set('bad', D.noFood);
    if (!gene) return void lab.res?.set('bad', D.noGene);
    if (!lab.easy && !take) return void lab.res?.set('bad', D.raw);
    lab.win(D.ok);
  };
  const go = (): void => {
    k = 0;
    run = 0;
    shownRun = true;
    lab.res?.set('info', D.running);
  };
  const set = (i: number, v: number): void => {
    if (i === 0) gene = v;
    else if (i === 1) food = v;
    else take = v;
    segs[i]?.set(v);
    empty();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note, 'faster'],
    view: { pos: W(0.05, 1.2, 2.7), target: W(0, 0.42, 0.05) },
    bubbleY: st.top + 1.6,
    controls: (p) => {
      const row = (i: number, t: string, l: string[], key: string): Seg => pickSeg(p, t, l, key, (v) => (lab.user(), set(i, v)));
      segs = [row(0, D.gene, D.genes, 'gene'), row(1, D.food, D.foods, 'food'), null];
      const n0 = p.body.childElementCount;
      segs[2] = row(2, D.take, D.takes, 'take');
      takeBox = el('div');
      while (p.body.childElementCount > n0) takeBox.appendChild(p.body.children[n0]!);
      p.body.appendChild(takeBox);
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      const v = lab?.on ? 0 : 1;
      [0, 1, 2].forEach((i) => set(i, v));
      takeBox?.classList.toggle('gn-hide', lab.easy);
    },
    demo: () => {
      lab.after(0.9, () => set(1, 1));
      lab.after(1.8, go);
      lab.after(9.4, () => {
        set(0, 1);
        set(2, 1);
      });
      lab.after(10.4, go);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segs = [null, null, null];
      takeBox = null;
    }
  });
  gene = food = take = 1;

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (run >= 0) {
        run += d / 4.2;
        k = clamp01(run);
        if (run >= 1) {
          run = -1;
          end();
        }
      }
      const grow = shownRun && food ? smooth(0, 0.6, k) : 0;
      const n = 6 + Math.round(grow * (NM - 6));
      const made = shownRun && food && gene ? smooth(0.2, 0.9, k) : 0;
      for (let i = 0; i < NM; i++) {
        const a = i * 0.75488 * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.12;
        const y = 0.12 + ((i * 0.56984 + t * 0.025) % 1) * 0.52;
        mic.set(i, TX + Math.cos(a) * (TR - 0.042), y, Math.sin(a) * (TR - 0.042), i < n ? 1 : 0, i * 1.3 + Math.sin(t + i) * 0.3);
      }
      mic.flush();
      for (let i = 0; i < 60; i++) {
        const a = i * 2.39996 + 0.4;
        const y = 0.1 + ((i * 0.7548 + t * 0.04) % 1) * 0.54;
        med.set(i, TX + Math.cos(a) * (TR - 0.036), y, Math.sin(a) * (TR - 0.036), i < made * 60 ? 1 : 0);
      }
      med.flush();
      // 병: 오른쪽은 모두 같은 높이로 차오른다. 영양 물과 미생물만 있을 때는 비어 있다
      const fillR = made * smooth(0.45, 1, k);
      const raw = !take && !lab.easy;
      for (let i = 0; i < NB; i++) {
        o.position.set(bx(-1, i), 0.035, bz(i));
        // 비어 있는 병에는 바닥에 얇은 판도 남기지 않는다
        const has = (v: number): number => (v > 0.004 ? 1 : 1e-4);
        o.scale.set(has(UNEVEN[i]!), Math.max(1e-4, UNEVEN[i]! * 0.17), has(UNEVEN[i]!));
        o.updateMatrix();
        liq.setMatrixAt(i, o.matrix);
        o.position.set(bx(1, i), 0.035, bz(i));
        o.scale.set(has(fillR), Math.max(1e-4, fillR * 0.15), has(fillR));
        o.updateMatrix();
        liq.setMatrixAt(NB + i, o.matrix);
        for (let q = 0; q < 3; q++) {
          const a = q * 2.1 + i;
          stray.set(i * 3 + q, bx(1, i) + Math.cos(a) * 0.026, 0.055 + q * 0.045, bz(i) + 0.044, raw && fillR > 0.35 + q * 0.2 ? 1 : 0, a);
        }
      }
      liq.instanceMatrix.needsUpdate = true;
      stray.flush();
      const moving = made > 0.05 && k < 1;
      for (let i = 0; i < 10; i++) {
        const q = (t * 0.35 + i / 10) % 1;
        // 거른 뒤의 관 끝에서 병 위로 떨어진다
        flow.set(i, 0.86 + ((i % 3) - 1) * 0.17 * q, 0.32 - q * 0.06, 0.16, moving && q < 0.95 ? 0.9 : 0);
      }
      flow.flush();
    },
    dispose: () => lab.dispose()
  };
}
