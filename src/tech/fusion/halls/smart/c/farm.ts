// smart-farm 「스마트 팜이란」 — 농장의 할 일 셋(더운 온실 · 넓은 밭의 잎 · 익은 토마토)에 알맞은 기술을 맡긴다(FV-030, FV-031).
// 쉬움: 기술만 고름 · 보통: 따를 규칙도. 실패: 맞지 않는 기술(할 일마다 까닭) · 규칙이 모자람(한 번만 움직임 / 알리지 않음 / 모두 땀).
// 왼쪽 온실: 환기창·물 주기 · 가운데 밭: 드론이 잎을 훑고 깃발 · 오른쪽: 수확 로봇이 토마토를 따서 바구니에.
// 그리기 호출: 창 1 · 유리 1 · 온실 바닥 빛 1 · 물·바람 점 1 · 드론 1 · 날개 1 · 깃발 1 · 로봇 2 · 토마토 2 · 등 1.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, photoWall } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, addRow, inst, mergeGeos, pBall, pBox, pCyl, pRod, pickSeg, setAt, stage } from '../kit';
import { fruitG, leafG, tomatoG } from '../models';

const D = EXP.farm;
const T = STATIONS['smart-farm'];
const L = T.labels;
const GX = -0.82;
const FX = 0.02;
const TX = 0.86;
/** 토마토 여섯 알: 자리와 익었는지 */
const FRUIT: { p: Pt; ripe: boolean }[] = [
  { p: [TX - 0.24, 0.42, -0.24], ripe: true },
  { p: [TX - 0.2, 0.27, -0.24], ripe: false },
  { p: [TX + 0.02, 0.46, -0.24], ripe: false },
  { p: [TX + 0.05, 0.3, -0.24], ripe: true },
  { p: [TX + 0.27, 0.4, -0.24], ripe: true },
  { p: [TX + 0.3, 0.25, -0.24], ripe: false }
];
/** 밭의 포기 자리 · 무늬가 있는 포기 */
const FIELD: Pt[] = [-0.3, -0.1, 0.1].flatMap((z) => [-0.24, -0.08, 0.08, 0.24].map((x): Pt => [FX + x, 0.05, z]));
const SICK = 6;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'smart-farm-ifarm', { lx: -1.4, y: 2.75, h: 1.0 });
  photoWall(c, s, 'smart-farm-vertical-lettuce', { lx: 0.55, y: 2.75, h: 1.0 });
  const g: THREE.BufferGeometry[] = [];
  // ── 온실 뼈대와 화분 ──
  const FR = 0xf2f6f7;
  for (const x of [GX - 0.32, GX + 0.32]) {
    for (const z of [-0.38, 0.14]) g.push(pRod(FR, [x, 0, z], [x, 0.42, z], 0.012));
    g.push(pRod(FR, [x, 0.42, -0.38], [x, 0.6, -0.12], 0.012), pRod(FR, [x, 0.6, -0.12], [x, 0.42, 0.14], 0.012));
  }
  for (const [y, z] of [[0.42, -0.38], [0.42, 0.14], [0.6, -0.12], [0.02, -0.38], [0.02, 0.14]] as const) g.push(pRod(FR, [GX - 0.32, y, z], [GX + 0.32, y, z], 0.012));
  g.push(pBox(0xf4f8f8, 0.5, 0.07, 0.14, GX, 0.035, -0.2), pBox(0x6b4a34, 0.47, 0.012, 0.11, GX, 0.074, -0.2));
  for (const x of [-0.17, 0, 0.17]) g.push(...tomatoG(GX + x, 0.075, -0.2, 0.26, x * 9));
  // 물 주기 관
  g.push(pRod(0x3a86d4, [GX - 0.3, 0.4, -0.2], [GX + 0.3, 0.4, -0.2], 0.01), pRod(0x3a86d4, [GX - 0.3, 0.02, -0.2], [GX - 0.3, 0.4, -0.2], 0.01));
  // ── 밭 ──
  g.push(pBox(0x7a553a, 0.68, 0.03, 0.66, FX, 0.015, -0.1));
  for (const z of [-0.3, -0.1, 0.1]) g.push(pBox(0x8a6244, 0.66, 0.025, 0.1, FX, 0.04, z));
  FIELD.forEach((p, i) => {
    for (let k = 0; k < 5; k++) {
      const q = leafG(0.1, 0.055, i === SICK ? 0x8fae4a : k % 2 ? 0x4fa35c : 0x5fb268, 0.8);
      q.rotateX(0.65);
      q.rotateY((k / 5) * Math.PI * 2 + i);
      q.translate(...p);
      g.push(q);
    }
    if (i === SICK) for (let k = 0; k < 7; k++) g.push(pBall(0x5a3a22, 0.007, p[0] + Math.cos(k * 2.4) * 0.045, 0.108 - (k % 2) * 0.01, p[2] + Math.sin(k * 2.4) * 0.045, 1, 0.5, 1));
  });
  // ── 토마토 줄과 바구니 ──
  g.push(pBox(0xf4f8f8, 0.72, 0.08, 0.16, TX, 0.04, -0.34), pBox(0x6b4a34, 0.69, 0.012, 0.13, TX, 0.084, -0.34));
  for (const x of [-0.24, 0.02, 0.28]) g.push(...tomatoG(TX + x, 0.085, -0.34, 0.44, x * 7 + 1));
  for (const f of FRUIT) g.push(pRod(0x4b8a45, [f.p[0], f.p[1] + 0.03, -0.24], [f.p[0], f.p[1] + 0.07, -0.33], 0.004));
  g.push(pBox(0x59666c, 0.8, 0.012, 0.03, TX, 0.006, -0.05), pBox(0x59666c, 0.8, 0.012, 0.03, TX, 0.006, 0.07));
  const BKT: Pt = [TX + 0.24, 0, 0.27];
  g.push(pBox(0xc99a5e, 0.28, 0.015, 0.18, BKT[0], 0.01, BKT[2]));
  for (const k of [-1, 1]) g.push(pBox(0xc99a5e, 0.28, 0.07, 0.012, BKT[0], 0.045, BKT[2] + k * 0.085), pBox(0xc99a5e, 0.012, 0.07, 0.18, BKT[0] + k * 0.135, 0.045, BKT[2]));
  st.put(g, M.paint);
  st.tg(L.house!, GX, 0.06, 0.5);
  st.tg(L.field!, FX - 0.12, 0.06, 0.5);
  st.tg(L.pick!, TX - 0.24, 0.06, 0.5);
  st.tg(L.basket!, BKT[0], 0.06, 0.5);
  st.tg(L.drone!, FX, 0.86, -0.1);

  // 유리(두 비탈) · 지붕 창
  const glassG = new THREE.PlaneGeometry(0.62, 0.31);
  glassG.rotateX(-Math.PI / 2 + 0.605);
  glassG.translate(GX, 0.51, 0.01);
  st.g.add(new THREE.Mesh(glassG, M.glass));
  const vent = st.mesh([pBox(0xf2f6f7, 0.6, 0.012, 0.02, 0, 0, -0.3), pBox(0xf2f6f7, 0.012, 0.012, 0.31, -0.3, 0, -0.15), pBox(0xf2f6f7, 0.012, 0.012, 0.31, 0.3, 0, -0.15), pBox(0xbfe4ee, 0.58, 0.005, 0.29, 0, 0, -0.15)], M.paint, GX, 0.612, -0.125);
  const heatM = new THREE.MeshBasicMaterial({ color: 0xf0a070, toneMapped: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), heatM);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(GX, 0.004, -0.12);
  st.g.add(floor);
  const flow = new FlowDots(
    [
      [[GX - 0.17, 0.39, -0.2], [GX - 0.17, 0.09, -0.2]],
      [[GX, 0.39, -0.2], [GX, 0.09, -0.2]],
      [[GX + 0.17, 0.39, -0.2], [GX + 0.17, 0.09, -0.2]],
      [[GX + 0.1, 0.2, 0], [GX, 0.45, -0.15], [GX - 0.08, 0.8, -0.35]]
    ],
    4,
    0.011,
    M.drop,
    st.g,
    0.4
  );
  // 드론
  const arms = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4);
  const drone = st.mesh([pBox(0xf4f8f8, 0.1, 0.035, 0.1), pBall(0x22303a, 0.018, 0, -0.024, 0.02), ...arms.map((a) => pRod(0x3a464b, [0, 0, 0], [Math.cos(a) * 0.12, 0.01, Math.sin(a) * 0.12], 0.007)), ...arms.map((a) => pCyl(0x3a464b, 0.012, 0.03, 'y', Math.cos(a) * 0.12, 0.015, Math.sin(a) * 0.12, 10))], M.paint);
  const props = inst([pBox(0x59666c, 0.1, 0.003, 0.012), pBox(0x59666c, 0.012, 0.003, 0.1)], M.paint, 4, drone);
  const flag = st.mesh([pRod(0xf4f8f8, [0, 0, 0], [0, 0.22, 0], 0.005), pBox(0xe2574a, 0.09, 0.06, 0.004, 0.047, 0.19, 0)], M.paint, FIELD[SICK]![0] + 0.03, 0.05, FIELD[SICK]![2] - 0.05);
  // 수확 로봇: 몸통(줄을 따라 감) + 위아래 팔
  const bot = st.mesh([pBox(0x2a9aa8, 0.16, 0.08, 0.16, 0, 0.055, 0), pBox(0x9fb0b7, 0.03, 0.46, 0.03, 0, 0.32, 0), ...[-0.06, 0.06].flatMap((x) => [-0.06, 0.06].map((z) => pCyl(0x22303a, 0.024, 0.02, 'x', x * 1.35, 0.024, z, 14)))], M.paint, TX, 0, 0.01);
  const hand = st.mesh([pBox(0xf0b81e, 0.05, 0.05, 0.1, 0, 0, 0.0), pBox(0xf0b81e, 0.02, 0.02, 0.12, 0, 0, -0.09), pBox(0x3a464b, 0.012, 0.05, 0.05, 0.036, -0.005, -0.165), pBox(0x3a464b, 0.012, 0.05, 0.05, -0.036, -0.005, -0.165), pBox(0x3a464b, 0.085, 0.012, 0.014, 0, 0, -0.142)], M.paint, 0, 0.3, 0, bot);
  const redG = mergeGeos(fruitG(0xe2402e, 0.034));
  const greenG = mergeGeos(fruitG(0x8cc152, 0.031));
  const mk = (gg: THREE.BufferGeometry, n: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(gg, M.paint, n);
    m.frustumCulled = false;
    st.g.add(m);
    return m;
  };
  const reds = mk(redG, 3);
  const greens = mk(greenG, 3);
  const lamps = new LampSet([[GX + 0.32, 0.45, 0.16], [FX + 0.3, 0.06, 0.24], [TX - 0.42, 0.06, 0.24]], new THREE.SphereGeometry(0.02, 12, 8), st.g);

  let job = -1;
  let tech = -1;
  let rule = 1;
  let done = [false, false, false];
  /** 지금 움직이는 일과 흐른 때 */
  let run = -1;
  let rt = 0;
  let good = true;

  let jobSeg: Seg | null = null;
  let techSeg: Seg | null = null;
  let ruleHost: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let panel: ExpPanel | null = null;
  const sync = (): void => {
    jobSeg?.set(job);
    techSeg?.set(tech);
    if (ruleHost && panel) {
      ruleHost.innerHTML = '';
      if (!lab.easy && tech >= 0) {
        const k = pickSeg(panel, D.rule, D.rules[tech]!, 'rule', (i) => {
          lab.user();
          rule = i;
          run = -1;
          lab.res?.set('', '');
        }, rule);
        ruleHost.appendChild(k.box);
      }
    }
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
  };
  const DUR = [5, 5.2, 8.4];
  const go = (): void => {
    run = -1;
    if (job < 0) return void lab.res?.set('bad', D.firstJob);
    if (tech < 0) return void lab.res?.set('bad', D.firstTech);
    if (tech !== job) return void lab.res?.set('bad', fill(D.wrong[job]!, { 기술: D.techs[tech]! }));
    run = job;
    rt = 0;
    good = lab.easy || rule === 1;
    lab.res?.set('info', D.running);
  };
  const end = (): void => {
    if (!lab.on) return;
    const j = run;
    if (!good) return void lab.res?.set('bad', D.badRule[j]!);
    const byDemo = lab.demoing;
    lab.demoing = false;
    if (!byDemo) done[j] = true;
    lab.res?.set('ok', done.every(Boolean) ? `${D.ok[j]} ${D.success}` : D.ok[j]!);
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: st.W(0, 1.3, 2.75), target: st.W(0, 0.42, 0) },
    bubbleY: st.top + 1.35,
    controls: (p) => {
      panel = p;
      jobSeg = pickSeg(p, D.job, D.jobs, 'job', (i) => {
        lab.user();
        job = i;
        run = -1;
        lab.res?.set('', '');
        sync();
      }, -1);
      techSeg = pickSeg(p, D.tech, D.techs, 'tech', (i) => {
        lab.user();
        tech = i;
        rule = 0;
        run = -1;
        lab.res?.set('', '');
        sync();
      }, -1);
      ruleHost = el('div');
      p.body.appendChild(ruleHost);
      addRow(p.body, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      job = tech = run = -1;
      rule = 0;
      done = [false, false, false];
      sync();
    },
    demo: () => {
      lab.after(0.7, () => {
        job = 2;
        sync();
      });
      lab.after(1.6, () => {
        tech = 2;
        rule = 1;
        sync();
      });
      lab.after(2.6, go);
    },
    exit: () => {
      jobSeg = techSeg = null;
      ruleHost = count = null;
      panel = null;
    }
  });

  const HOT = new THREE.Color(0xf0a070);
  const COOL = new THREE.Color(0xa8dcb0);
  let heat = 1;
  let open = 0;
  let auto = -1;
  const dp = new THREE.Vector3(FX, 0.7, -0.1);
  /** 딸 차례 */
  const plan = (): number[] => FRUIT.flatMap((f, i) => (good ? (f.ripe ? [i] : []) : [i]));
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on && run < 0) {
        auto = (auto + 1) % 3;
        run = auto;
        rt = 0;
        good = true;
      }
      const was = rt;
      if (run >= 0) {
        rt += d;
        if (was < DUR[run]! && rt >= DUR[run]!) end();
        if (!lab.on && rt > DUR[run]! + 1.5) run = -1;
      }
      // ── 온실 ──
      const a = run === 0 ? rt : -1;
      const act = a >= 0 && (good ? a < 3.6 : a < 1.6);
      open = ease(open, act ? 1 : 0, d, 4);
      vent.rotation.x = 0.605 * -1 + open * 1.0;
      const cool = a >= 0 && (good ? a > 1 : a > 0.8 && a < 2.2);
      heat = ease(heat, cool || (good && lab.on && done[0]!) ? 0 : 1, d, 1.4);
      heatM.color.copy(COOL).lerp(HOT, heat);
      for (let i = 0; i < 4; i++) flow.on[i] = act;
      flow.update(d);
      // ── 드론: 줄을 따라 오가며 훑는다 ──
      const b = run === 1 ? rt : -1;
      let tx = FX;
      let tz = -0.1;
      if (b >= 0 && b < 4.6) {
        const u = Math.min(b / 3.9, 0.999) * 3;
        const row = Math.floor(u);
        const f = u - row;
        tx = FX + (row % 2 ? 0.26 - f * 0.52 : -0.26 + f * 0.52);
        tz = -0.3 + row * 0.2;
      }
      dp.set(ease(dp.x, tx, d, 6), 0.62 + (b < 0 ? 0.08 : 0) + Math.sin(t * 2.2) * 0.008, ease(dp.z, tz, d, 6));
      drone.position.copy(dp);
      arms.forEach((q, i) => setAt(props, i, Math.cos(q) * 0.12, 0.033, Math.sin(q) * 0.12, 1, t * 26 * (i % 2 ? 1 : -1)));
      const found = (b > 3.9 && good) || (lab.on && done[1]! && run !== 1);
      flag.scale.setScalar(ease(flag.scale.x, found ? 1 : 0.001, d, 7));
      // ── 수확 로봇 ──
      const k = run === 2 ? rt : -1;
      const list = plan();
      const each = good ? 2.4 : 1.25;
      const n = k < 0 ? -1 : Math.floor(k / each);
      const u = k < 0 ? 0 : (k / each) % 1;
      const cur = n >= 0 && n < list.length ? list[n]! : -1;
      let bx = TX;
      let hy = 0.3;
      let reach = 0;
      let turn = 0;
      if (cur >= 0) {
        turn = clamp01((u - 0.55) / 0.18) - clamp01((u - 0.94) / 0.06);
        const f = FRUIT[cur]!.p;
        const toB = clamp01((u - 0.55) / 0.2);
        bx = f[0] + (BKT[0] - f[0]) * toB;
        hy = f[1];
        reach = clamp01((u - 0.25) / 0.12) - clamp01((u - 0.42) / 0.12);
      }
      bot.position.x = ease(bot.position.x, bx, d, 9);
      hand.position.y = ease(hand.position.y, hy, d, 9);
      hand.position.z = -0.085 * reach;
      // 딴 뒤에는 몸을 돌려 바구니 쪽을 본다
      bot.rotation.y = turn * Math.PI;
      const arm = hand.position.z - 0.165;
      let r = 0;
      let gr = 0;
      let inB = 0;
      FRUIT.forEach((f, i) => {
        let x = f.p[0];
        let y = f.p[1];
        let z = f.p[2];
        const at = k >= 0 ? list.indexOf(i) : lab.on && done[2]! && f.ripe ? FRUIT.slice(0, i).filter((q) => q.ripe).length : -1;
        const all = k < 0 && at >= 0;
        if (at >= 0 && (all || at < n || (at === n && u > 0.42))) {
          const drop = all || at < n ? 1 : clamp01((u - 0.78) / 0.16);
          const sx = BKT[0] - 0.085 + (inB % 3) * 0.085;
          const sz = BKT[2] - 0.035 + Math.floor(inB / 3) * 0.07;
          inB++;
          const hx = bot.position.x + Math.sin(bot.rotation.y) * arm;
          const hz = bot.position.z + Math.cos(bot.rotation.y) * arm;
          x = hx + (sx - hx) * drop;
          y = hand.position.y + (0.052 - hand.position.y) * drop;
          z = hz + (sz - hz) * drop;
        }
        if (f.ripe) setAt(reds, r++, x, y, z);
        else setAt(greens, gr++, x, y, z);
      });
      for (let i = 0; i < 3; i++) lamps.set(i, lab.on ? (done[i] || run === i ? 1 : 0) : run === i ? 1 : 0, done[i] || !lab.on ? 0x6df0a0 : 0xffb02e);
    },
    dispose: () => lab.dispose()
  };
}
