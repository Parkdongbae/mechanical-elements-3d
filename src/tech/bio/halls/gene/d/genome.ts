// gene-genome — 긴 유전 정보 띠를 구간으로 나누어 읽는다. 읽는 창이 구간 위로 옮겨 가고, 아래 크게 본 판에서 두 사람의 글자가 다른 자리를 찾는다.
// 다른 자리는 두 글자 차례를 견주어 셈한다. 실제로는 다른 자리가 훨씬 드물어서 창에 꼬리표를 붙인다. 숫자는 값 표의 「약 30억 쌍」만 쓴다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, photoStand, D_COLOR, OK_GREEN } from '../common';
import { EXP, LETTERS, STATIONS, UI, fill } from '../data';
import { BASES, Pool, Sticks, colOf, letterMats } from '../dna';
import type { Slot } from '../zone';
import { type Seg, Dots, Lab, Multi, addRow, boxG, cylG, frameG, mesh, paint, pickSeg, stage } from '../kit';

const D = EXP.genome;
const T = STATIONS['gene-genome'];
const K = 8;
/** 두 사람의 글자(체험용). 구간마다 다른 곳: 2 · 1 · 0 · 2 */
const ONE = 'ATGCCTAG' + 'GGATTCAC' + 'CTAGGATC' + 'TTCAGCGA';
const TWO = 'ATACCTGG' + 'GGATTGAC' + 'CTAGGATC' + 'TCCAGCAA';
const diffs = (s: number): number[] => Array.from({ length: K }, (_, i) => i).filter((i) => ONE[s * K + i] !== TWO[s * K + i]);

const CX = -0.27;
const bigX = (i: number): number => CX + (i - (K - 1) / 2) * 0.212;
const chipX = (i: number): number => CX + (i - (ONE.length - 1) / 2) * 0.055;
const ROW = [0.62, 0.36];
const CHIP = [1.15, 1.07];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  st.put(
    ...frameG(CX, 0.54, -0.12, 1.86, 0.86),
    paint(0xf7f2fc, boxG(1.86, 0.86, 0.02, CX, 0.54, -0.12)),
    paint(0xe4dcf0, boxG(1.78, 0.2, 0.01, CX, ROW[0]!, -0.108), boxG(1.78, 0.2, 0.01, CX, ROW[1]!, -0.108)),
    // 긴 띠를 거는 막대와 양쪽 두루마리
    paint(0x6a5a86, boxG(1.86, 0.2, 0.02, CX, 1.11, -0.16), ...[-1, 1].flatMap((k) => [cylG(0.05, 0.26, 'y', CX + k * 0.98, 1.11, -0.14, 24), cylG(0.014, 1.0, 'y', CX + k * 0.98, 0.5, -0.14, 10), cylG(0.09, 0.02, 'y', CX + k * 0.98, 0.01, -0.14, 24)]))
  );
  // 긴 띠의 글자 토막(색 = 글자)
  const chips = new Dots(g, boxG(0.047, 0.066, 0.012), M.inst, ONE.length * 2);
  [ONE, TWO].forEach((q, k) => [...q].forEach((b, i) => {
    chips.set(k * ONE.length + i, chipX(i), CHIP[k]!, -0.143);
    chips.color(k * ONE.length + i, colOf(b));
  }));
  chips.flush();
  const win = mesh(g, M.vc, paint(0xf2b01e, ...[-1, 1].flatMap((k) => [boxG(K * 0.055 + 0.03, 0.016, 0.03, 0, k * 0.095, 0), boxG(0.016, 0.2, 0.03, k * (K * 0.0275 + 0.008), 0, 0)])));
  win.position.set(chipX(3.5), 1.11, -0.125);
  const rays = new Sticks(g, cylG(0.5, 1, 'y', 0, 0, 0, 6), c.P.get('gn:ray', () => new THREE.MeshBasicMaterial({ color: 0xf2b01e, toneMapped: false })), 2);

  const disc = new THREE.CircleGeometry(0.5, 30);
  const big = letterMats().map((m) => new Pool(g, disc, m, K * 2));
  const ringG = (): THREE.BufferGeometry => {
    const q = new THREE.Shape();
    q.moveTo(-0.098, -0.25);
    q.lineTo(0.098, -0.25);
    q.lineTo(0.098, 0.25);
    q.lineTo(-0.098, 0.25);
    q.closePath();
    const h = new THREE.Path();
    h.moveTo(-0.084, -0.236);
    h.lineTo(-0.084, 0.236);
    h.lineTo(0.084, 0.236);
    h.lineTo(0.084, -0.236);
    h.closePath();
    q.holes.push(h);
    return new THREE.ShapeGeometry(q);
  };
  const flat = c.P.get('gn:flatInst', () => new THREE.MeshBasicMaterial({ toneMapped: false }));
  const box = new Pool(g, ringG(), flat, K);
  const lit = new Pool(g, new THREE.PlaneGeometry(0.17, 0.48), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), K);

  tg(T.labels.strip!, CX, 1.28, -0.12);
  tg(T.labels.one!, CX - 0.74, 0.785, -0.09);
  tg(T.labels.two!, CX - 0.74, 0.2, -0.09);
  photoStand(c, s, st.top, 'gene-genome-books', { lx: 1.13, lz: -0.3, y: 0.36, width: 0.48 });

  // ── 상태 ──
  let seg = 0;
  let read = [false, false, false, false];
  let segB: Seg | null = null;
  let state: HTMLElement | null = null;
  const goal = (): number => (lab.easy ? 2 : 4);
  const count = (): number => read.filter(Boolean).length;
  const pos = new Multi(Array.from({ length: K }, (_, i) => String(i + 1)), () => lab.user(), () => {});
  const say = (): void => {
    if (state) state.textContent = fill(D.read, { 수: count(), 모두: goal() });
    segB?.el.querySelectorAll('button').forEach((b, i) => {
      b.textContent = read[i] ? `${D.segs[i]} ✓` : D.segs[i]!;
      b.classList.toggle('gn-hide', lab.easy && i > 1);
    });
  };
  const setSeg = (i: number): void => {
    seg = i;
    segB?.set(i);
    pos.clear();
    // 이미 읽은 구간은 찾은 자리를 그대로 보여 준다
    if (read[i]) diffs(i).forEach((q) => (pos.set(q, true), pos.mark(q, 'good')));
  };
  const check = (): void => {
    const d = diffs(seg);
    const l = pos.list;
    const bad = l.filter((q) => !d.includes(q));
    l.forEach((q) => pos.mark(q, d.includes(q) ? 'good' : 'bad'));
    if (bad.length) return void lab.res?.set('bad', fill(D.wrong, { 수: bad[0]! + 1 }));
    if (!l.length && d.length) return void lab.res?.set('bad', D.none);
    if (l.length < d.length) return void lab.res?.set('info', D.more);
    read[seg] = true;
    say();
    const line = d.length ? fill(D.good, { 구간: D.segs[seg]!, 수: d.length }) : fill(D.same, { 구간: D.segs[seg]! });
    if (count() >= goal()) return lab.win(`${line} ${D.ok}`);
    lab.res?.set('info', line + D.next);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [D.note, LETTERS, 'simple'],
    view: { pos: W(-0.04, 1.0, 2.55), target: W(-0.04, 0.68, -0.05) }, // 왼쪽 두루마리와 오른쪽 사진이 모두 들어오게
    bubbleY: st.top + 1.65,
    controls: (p) => {
      segB = pickSeg(p, D.seg, D.segs, 'seg', (i) => (lab.user(), setSeg(i)));
      state = p.body.appendChild(Object.assign(document.createElement('p'), { className: 'gn-state' }));
      pos.ui(p.body, D.pos, 'pos');
      addRow(p, btn(UI.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      read = [false, false, false, false];
      setSeg(0);
      say();
    },
    demo: () => {
      let a = 1;
      for (let i = 0; i < goal(); i++) {
        lab.after(a, () => setSeg(i));
        a += 1.2;
        for (const q of diffs(i)) {
          lab.after(a, () => pos.set(q, true));
          a += 0.8;
        }
        lab.after(a, check);
        a += 2;
      }
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segB = null;
      state = null;
    }
  });

  let wx = chipX(3.5);
  let idle = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        idle += d;
        seg = Math.floor(idle / 4) % 4;
      }
      const goalX = chipX(seg * K + 3.5);
      wx = ease(wx, goalX, d, 5);
      win.position.x = wx;
      const half = K * 0.0275;
      rays.set(0, [wx - half, 1.02, -0.12], [CX - 0.89, 0.965, -0.11], 0.007);
      rays.set(1, [wx + half, 1.02, -0.12], [CX + 0.89, 0.965, -0.11], 0.007);
      rays.flush();
      const near = 1 - Math.min(1, Math.abs(wx - goalX) / 0.25);
      big.forEach((q) => q.begin());
      box.begin();
      lit.begin();
      const ds = diffs(seg);
      for (let i = 0; i < K; i++) {
        [ONE, TWO].forEach((q, k) => big[BASES.indexOf(q[seg * K + i] as 'A')]!.put(bigX(i), ROW[k]!, -0.098, 0, 0.165 * (0.2 + 0.8 * near)));
        if (lab.on && pos.on[i]) box.put(bigX(i), 0.49, -0.095, 0, 1, 1, 1, read[seg] && ds.includes(i) ? OK_GREEN : D_COLOR);
        else if (lab.on && lab.easy && !read[seg] && ds.includes(i)) lit.put(bigX(i), 0.49, -0.1, 0, 0.92 + Math.sin(t * 5) * 0.08);
      }
      big.forEach((q) => q.end());
      box.end();
      lit.end();
    },
    dispose: () => lab.dispose()
  };
}
