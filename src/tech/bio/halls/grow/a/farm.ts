// grow-farm 「골라서 다시 심기」 — 이삭 열 포기 가운데 셋을 골라 다시 심기를 세대마다 되풀이한다. 포기 하나는 자라는 동안 바뀌지 않는다:
// 다시 심으면 앞 세대는 거두어 사라지고(쪼그라듦), 새 싹이 자라 새 알 수를 갖는다. 뒤판에 세대마다 열 이삭의 알 수를 점으로 찍어 무리가 옮겨 가는 것을 보인다.
// 셈(체험용): 자손의 알 수 = 고른 셋의 평균 쪽으로 75 % 옮긴 값 + 흔들림. 목표 평균 34 알.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, ease, el, photoStand, pickOn, plinthFor, rng, A_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { Lab, SMALL, addPaint, addRow, boxG, localGroup, paint, worldOf } from '../kit';
import { earG, furrowG, stalkG } from '../plants';
import { FONT } from '../../../../../musk/kit/text';

const D = EXP.farm;
const L = STATIONS['grow-farm'].labels;
const N = 10;
const GOAL = 34;
const LAST = 6;
const COLS = 5;
const SOIL = 0.11;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const field = furrowG(2.3, 0.94, 2, 0.08);
  field.translate(0, 0, 0.24);
  addPaint(s, top, field);

  // ── 이삭 열 포기 ──
  const at = (i: number): [number, number] => [-0.92 + (i % COLS) * 0.46, 0.24 + (i < COLS ? -0.235 : 0.235)];
  const stalkGeo = stalkG(0.34);
  const earGeo = earG();
  const plants = Array.from({ length: N }, (_, i) => {
    const p = new THREE.Group();
    const [x, z] = at(i);
    p.position.set(x, SOIL, z);
    p.rotation.y = i * 1.3;
    const ear = new THREE.Mesh(earGeo, M.vc);
    ear.position.y = 0.34;
    p.add(new THREE.Mesh(stalkGeo, M.vc), ear);
    p.userData.i = i;
    g.add(p);
    return { p, ear };
  });
  // 누르기 쉬운 투명 기둥
  const hitGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.72, 8);
  const hits = plants.map((_, i) => {
    const h = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    const [x, z] = at(i);
    h.position.set(x, SOIL + 0.36, z);
    h.userData.i = i;
    g.add(h);
    return h;
  });
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.085, 0.011, 8, 28).rotateX(Math.PI / 2), M.pollen, N);
  rings.frustumCulled = false;
  g.add(rings);

  // ── 뒤판 ──
  let hist: number[][] = [];
  const board = new Board(1024, 460, 1.62, 0.728, (q, w, h) => {
    q.fillStyle = '#221a12';
    q.fillRect(0, 0, w, h);
    q.textBaseline = 'middle';
    q.fillStyle = '#fbf1de';
    q.textAlign = 'left';
    q.font = `900 42px ${FONT}`;
    q.fillText(D.board, 36, 42);
    q.font = `700 26px ${FONT}`;
    q.textAlign = 'right';
    q.fillStyle = '#e9c48a';
    q.fillText(D.mean, w - 34, 44);
    const y = (v: number): number => 380 - ((v - 8) / 38) * 290;
    const x = (i: number): number => 150 + i * 144;
    q.setLineDash([12, 10]);
    q.strokeStyle = '#6fd08c';
    q.lineWidth = 4;
    q.beginPath();
    q.moveTo(96, y(GOAL));
    q.lineTo(w - 24, y(GOAL));
    q.stroke();
    q.setLineDash([]);
    q.fillStyle = '#8fe0a6';
    q.textAlign = 'left';
    q.font = `800 27px ${FONT}`;
    q.fillText(D.goal, 24, y(GOAL));
    // 여섯 세대를 넘기면(쉬움) 가장 새 여섯 세대를 보인다
    const skip = Math.max(0, hist.length - LAST);
    for (let i = 0; i < LAST; i++) {
      q.fillStyle = i < hist.length ? '#fbf1de' : 'rgba(251,241,222,.35)';
      q.textAlign = 'center';
      q.font = `800 28px ${FONT}`;
      q.fillText(fill(D.gen, { 수: skip + i + 1 }), x(i), 428);
    }
    hist.slice(skip).forEach((a, i) => {
      q.fillStyle = 'rgba(244,211,94,.85)';
      a.forEach((v, k) => {
        q.beginPath();
        q.arc(x(i) - 45 + k * 10, y(v), 7, 0, 7);
        q.fill();
      });
      const m = a.reduce((t, v) => t + v, 0) / a.length;
      q.strokeStyle = '#ff9a4a';
      q.lineWidth = 7;
      q.beginPath();
      q.moveTo(x(i) - 50, y(m));
      q.lineTo(x(i) + 50, y(m));
      q.stroke();
    });
  });
  board.mesh.position.set(0.42, 1.0, -0.62);
  g.add(board.mesh);
  addPaint(s, top, paint(0x7a5230, boxG(1.7, 0.8, 0.03, 0.42, 1.0, -0.64), boxG(0.05, 0.62, 0.04, -0.2, 0.31, -0.64), boxG(0.05, 0.62, 0.04, 1.04, 0.31, -0.64)));
  SMALL.bag.add(L.field!, W(-0.72, 0.03, 0.765), { yaw: s.yaw, color: A_COLOR });
  photoStand(c, s, top, { lx: -0.88, lz: -0.62, y: 0.74, width: 0.52, index: 0 });

  // ── 상태 ──
  let grains: number[] = [];
  let gen = 1;
  let picks = new Set<number>();
  let grow = 1; // 0 = 씨앗, 1 = 다 자람
  let phase: 'idle' | 'cut' | 'grow' = 'idle';
  let next: number[] = [];
  let over = false;
  let r = rng(11);
  let btns: HTMLButtonElement[] = [];
  let state: HTMLElement | null = null;
  let offPick: (() => void) | null = null;

  const mean = (a: number[]): number => a.reduce((t, v) => t + v, 0) / a.length;
  const scaleOf = (v: number): number => 0.55 + (v - 10) / 30;
  const paintBtns = (): void => {
    btns.forEach((b, i) => {
      b.textContent = lab.easy ? fill(D.oneN, { 수: i + 1, 알: grains[i]! }) : fill(D.one, { 수: i + 1 });
      b.classList.toggle('sel', picks.has(i));
    });
    if (state) state.textContent = `${fill(D.genNow, { 수: gen, 목표: GOAL })} ${D.avg} ${fill(D.avgV, { 수: Math.round(mean(grains)) })}`;
  };
  const toggle = (i: number): void => {
    if (phase !== 'idle' || over) return;
    lab.res?.set('', '');
    if (picks.has(i)) picks.delete(i);
    else if (picks.size < 3) picks.add(i);
    paintBtns();
  };
  const plant = (all: boolean): void => {
    if (phase !== 'idle' || over) return;
    if (!all && picks.size !== 3) {
      lab.res?.set('bad', fill(D.need, { 수: picks.size }));
      return;
    }
    const was = mean(grains);
    const par = all ? was : mean([...picks].map((i) => grains[i]!));
    const mid = was + (par - was) * 0.75;
    const spread = [-6, -4, -3, -1.5, -0.5, 0.5, 1.5, 3, 4, 6];
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [spread[i], spread[j]] = [spread[j]!, spread[i]!];
    }
    next = spread.map((d) => Math.round(Math.max(10, Math.min(46, mid + d + (r() - 0.5)))));
    phase = 'cut';
    lab.res?.set('info', D.growing);
    lab.after(2.6, () => {
      const m = mean(grains);
      if (m >= GOAL) {
        over = true;
        lab.demoing = false;
        lab.res?.set('ok', fill(D.success, { 수: gen }));
      } else if (!lab.easy && gen >= LAST) {
        over = true;
        lab.res?.set('bad', D.badLate);
      } else if (all) lab.res?.set('bad', D.badAll);
      else if (m < was - 0.4) lab.res?.set('bad', D.badSmall);
      else lab.res?.set('info', fill(D.next, { 수: gen }));
    });
  };
  const start = (): void => {
    r = rng(lab?.easy === false ? 23 : 11);
    grains = [19, 25, 16, 22, 28, 18, 24, 15, 21, 27];
    gen = 1;
    picks = new Set();
    phase = 'idle';
    grow = 1;
    over = false;
    hist = [grains.slice()];
    board.redraw();
  };
  const best = (): void => {
    picks = new Set([...grains.keys()].sort((a, b) => grains[b]! - grains[a]!).slice(0, 3));
    paintBtns();
  };
  const demoStep = (): void => {
    if (over || !lab.demoing) return;
    best();
    lab.after(1.2, () => plant(false));
    lab.after(5.2, demoStep);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-farm'],
    exp: D,
    notes: ['exp', 'simple'],
    view: { pos: W(-0.35, 1.75, 2.75), target: W(0.02, 0.55, 0) },
    bubbleY: top + 1.7,
    controls: (p) => {
      state = p.body.appendChild(el('p', 'gw-state'));
      p.body.appendChild(el('div', 'gw-sec', D.pick));
      const grid = p.body.appendChild(el('div', 'gw-grid'));
      btns = Array.from({ length: N }, (_, i) => btn('', `ear${i}`, () => (lab.user(), toggle(i)), ''));
      grid.append(...btns);
      addRow(p, btn(D.go, 'go', () => (lab.user(), plant(false)), 'mk-btn mk-btn-primary'), btn(D.all, 'all', () => (lab.user(), plant(true))));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      lab.clear();
      start();
      paintBtns();
    },
    reset: () => {
      start();
      paintBtns();
    },
    demo: () => lab.after(0.6, demoStep),
    enter: () => {
      offPick = pickOn(c, hits, (h) => (lab.user(), toggle(h.object.userData.i as number)));
    },
    exit: () => {
      offPick?.();
      offPick = null;
      btns = [];
      state = null;
    }
  });
  start();
  tags.add(STATIONS['grow-farm'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const dm = new THREE.Object3D();
  const ringK = new Array(N).fill(0) as number[];
  const syncRings = (d: number): void => {
    for (let i = 0; i < N; i++) {
      ringK[i] = ease(ringK[i]!, picks.has(i) && phase === 'idle' ? 1 : 0, d, 10);
      const [x, z] = at(i);
      dm.position.set(x, SOIL + 0.3, z);
      dm.scale.setScalar(Math.max(1e-4, ringK[i]!));
      dm.updateMatrix();
      rings.setMatrixAt(i, dm.matrix);
    }
    rings.instanceMatrix.needsUpdate = true;
    rings.visible = ringK.some((k) => k > 0.02);
  };
  const pose = (t: number): void => {
    plants.forEach(({ p, ear }, i) => {
      const k = clamp01(grow * 1.25 - (i % 5) * 0.05);
      p.scale.setScalar(Math.max(1e-4, k));
      p.rotation.z = Math.sin(t * 1.4 + i) * 0.02;
      const v = scaleOf(grains[i]!);
      const e = clamp01((k - 0.5) * 2);
      ear.scale.set(Math.max(1e-3, (0.75 + v * 0.3) * e), Math.max(1e-3, v * e), Math.max(1e-3, (0.75 + v * 0.3) * e));
    });
  };
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (phase === 'cut') {
        grow = Math.max(0, grow - d * 1.6);
        if (grow === 0) {
          // 앞 세대는 거두었다 — 여기서부터는 새 세대
          grains = next;
          gen++;
          picks = new Set();
          hist.push(grains.slice());
          board.redraw();
          paintBtns();
          phase = 'grow';
        }
      } else if (phase === 'grow') {
        grow = Math.min(1, grow + d * 0.65);
        if (grow === 1) phase = 'idle';
      }
      pose(t);
      syncRings(d);
    },
    dispose: () => lab.dispose()
  };
}
