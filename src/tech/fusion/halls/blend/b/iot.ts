// blend-iot 「사물 인터넷」 — 음료 자판기 → 센서 → 통신 기능 → 학교 컴퓨터망 → 판단 → 멀리 있는 화면과 알림등. 끊긴 곳에서 신호가 멈춘다(FV-009, FV-011).
// 이음새 셋을 켜고, 음료를 꺼내 알림등이 언제 켜지는지 본다(보통은 알릴 기준도 고른다). 실패: 끊긴 이음새 셋 · 기준 0개(늦음) · 기준 8개(늘 켜짐). 채워서 꺼지면 성공.
// 판단과 알림등은 1982년 기록에 없는 것이라 「체험용으로 더했어요」 꼬리표를 단다.
// 그리기 호출: 자판기 유리 1 · 음료 1 · 떨어지는 음료 1 · 신호 점 1 · 상태 등 1 · 화면 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, el } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, boardBg, boardBox, boardText, mergeGeos, pBox, pCyl, pRod, pickSeg, stage, toggles } from '../kit';

const D = EXP.iot;
const T = STATIONS['blend-iot'];
const L = T.labels;
const FULL = 8;
const LIMIT = [0, 2, 8];
const MX = -0.92;
/** 신호가 가는 길: 센서 → 통신 기능 → 컴퓨터망 → 판단 → 화면 */
const LEGS: Pt[][] = [
  [[MX + 0.02, 0.17, 0.34], [MX + 0.3, 0.1, 0.4], [-0.42, 0.13, 0.3]],
  [[-0.42, 0.13, 0.3], [-0.42, 0.08, 0.02], [0.02, 0.08, -0.05]],
  [[0.02, 0.08, -0.05], [0.4, 0.08, -0.05], [0.4, 0.13, 0.24]],
  [[0.4, 0.13, 0.24], [0.62, 0.07, 0.24], [0.95, 0.07, 0.1], [0.95, 0.2, 0.0]]
];
const can = (i: number): Pt => [MX - 0.165 + (i % 4) * 0.11, i < 4 ? 0.81 : 0.55, 0.0];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  // ── 자판기(앞이 열린 상자 + 유리 + 나오는 곳) ──
  const R = 0xc8505a;
  st.put(
    [
      pBox(R, 0.6, 1.1, 0.03, MX, 0.55, -0.2),
      pBox(R, 0.03, 1.1, 0.42, MX - 0.285, 0.55, 0),
      pBox(R, 0.03, 1.1, 0.42, MX + 0.285, 0.55, 0),
      pBox(R, 0.6, 0.08, 0.42, MX, 1.06, 0),
      pBox(R, 0.6, 0.06, 0.42, MX, 0.03, 0),
      pBox(0xf6efe6, 0.54, 0.96, 0.01, MX, 0.54, -0.18),
      pBox(0xd5dbe0, 0.54, 0.015, 0.3, MX, 0.735, -0.02),
      pBox(0xd5dbe0, 0.54, 0.015, 0.3, MX, 0.475, -0.02),
      pBox(R, 0.6, 0.06, 0.03, MX, 0.36, 0.2),
      pBox(0x2f353b, 0.5, 0.02, 0.3, MX, 0.075, 0.03),
      pBox(0xf6efe6, 0.42, 0.05, 0.006, MX, 1.06, 0.214)
    ],
    M.paint
  );
  // 전선이 지나는 길과 상자들
  const flat = LEGS.flat();
  st.put(
    [
      ...flat.slice(1).map((p, i) => pRod(0x5a6068, flat[i]!, p, 0.008)),
      // 센서(나오는 곳 위 작은 눈)
      pBox(0x2f353b, 0.12, 0.06, 0.05, MX + 0.02, 0.17, 0.235),
      pRod(0x5a6068, [MX + 0.02, 0.17, 0.25], [MX + 0.02, 0.17, 0.34], 0.008),
      // 통신 기능 상자 + 안테나
      pBox(0x8b5cd6, 0.24, 0.1, 0.18, -0.42, 0.09, 0.3),
      pRod(0x2f353b, [-0.34, 0.13, 0.24], [-0.34, 0.32, 0.24], 0.007),
      // 판단 상자
      pBox(0x3b6f8f, 0.26, 0.14, 0.2, 0.4, 0.1, 0.24),
      pBox(0xdfeaf0, 0.18, 0.07, 0.004, 0.4, 0.11, 0.342)
    ],
    M.paint
  );
  // 학교 컴퓨터망: 컴퓨터 셋이 전선으로 이어짐
  const pcs: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-0.12, -0.34], [0.14, -0.42], [0.4, -0.34]] as const) {
    pcs.push(pBox(0xe9e2d2, 0.18, 0.05, 0.16, x, 0.025, z), pBox(0xe9e2d2, 0.16, 0.13, 0.13, x, 0.12, z), pBox(0x27483b, 0.12, 0.09, 0.004, x, 0.125, z + 0.067), pRod(0x5a6068, [x, 0.02, z + 0.08], [x * 0.6 + 0.06, 0.02, -0.12], 0.006), pRod(0x5a6068, [x * 0.6 + 0.06, 0.02, -0.12], [0.14, 0.08, -0.05], 0.006));
  }
  st.put([...pcs, pBox(0x5a6068, 0.36, 0.03, 0.06, 0.14, 0.05, -0.05)], M.paint);
  // 멀리 있는 화면(책상 위) + 알림등 기둥
  st.put([pBox(0xb98a5a, 0.62, 0.04, 0.34, 0.95, 0.1, -0.06), pBox(0xb98a5a, 0.04, 0.1, 0.3, 0.68, 0.05, -0.06), pBox(0xb98a5a, 0.04, 0.1, 0.3, 1.22, 0.05, -0.06), pBox(0x33383f, 0.56, 0.4, 0.04, 0.95, 0.47, -0.1), pBox(0x33383f, 0.08, 0.16, 0.03, 0.95, 0.2, -0.12), pBox(0x33383f, 0.24, 0.016, 0.16, 0.95, 0.128, -0.1), pRod(0x5a6068, [1.17, 0.12, 0.05], [1.17, 0.26, 0.05], 0.012)], M.paint);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.62), M.glass);
  glass.position.set(MX, 0.7, 0.2);
  st.g.add(glass);
  // 음료(원기둥 + 옅은 뚜껑) — 색은 전시대마다 칠한 색판
  const canG = mergeGeos([pCyl(0x3a86d4, 0.038, 0.12, 'y', 0, 0, 0, 20), pCyl(0xe6eaed, 0.034, 0.128, 'y', 0, 0, 0, 20), pCyl(0xffffff, 0.0385, 0.03, 'y', 0, 0.005, 0, 20)]);
  const cans = new THREE.InstancedMesh(canG, M.paint, FULL);
  cans.frustumCulled = false;
  const drop = new THREE.Mesh(canG, M.paint);
  st.g.add(cans, drop);
  const flow = LEGS.map((p) => new FlowDots(p, 5, 0.017, M.signal));
  const all = new THREE.Group();
  all.add(...flow.map((f) => f.mesh));
  st.g.add(all);
  // 등: 센서 · 통신 · 컴퓨터망 · 판단
  const lamps = new LampSet([[MX + 0.02, 0.17, 0.265], [-0.34, 0.33, 0.24], [0.14, 0.075, -0.01], [0.49, 0.18, 0.24]], new THREE.SphereGeometry(0.022, 14, 10), 0x5c4a48, 0x6df0a0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5c4a48, toneMapped: false }));
  bulb.position.set(1.17, 0.3, 0.05);
  st.g.add(lamps.mesh, bulb);

  let link = [false, false, false];
  let left = FULL;
  /** 화면이 알고 있는 수(−1 = 모름) */
  let known = -1;
  let rule = 1;
  let alarmed = false;
  let dropK = 1;
  let from: Pt = can(7);
  const screen = new Board(560, 400, 0.51, 0.364, (q, w, h) => {
    boardBg(q, w, h, known >= 0 && known <= LIMIT[rule]! ? '#5a1f22' : '#12283a');
    boardText(q, D.left, w / 2, 62, 50, 'rgba(255,255,255,.85)', 'center', w - 40);
    if (known < 0) return boardText(q, D.unknown, w / 2, 215, 70, 'rgba(255,255,255,.55)', 'center', w - 50);
    boardText(q, fill(D.n, { 수: known }), w / 2, 175, 120, '#ffffff', 'center');
    for (let i = 0; i < FULL; i++) {
      if (i < known) boardBox(q, 42 + i * 61, 280, 46, 84, 10, '#7fc0f0');
      else boardBox(q, 42 + i * 61, 280, 46, 84, 10, '', 'rgba(255,255,255,.3)', 3);
    }
  });
  screen.mesh.position.set(0.95, 0.47, -0.079);
  st.g.add(screen.mesh);

  st.tg(L.machine!, MX, 1.18, 0.1);
  st.tg(L.sensor!, MX + 0.02, 0.06, 0.55);
  st.tg(L.comm!, -0.42, 0.06, 0.48);
  st.tg(L.net!, 0.14, 0.3, -0.42);
  st.tg(L.judge!, 0.4, 0.06, 0.48);
  st.tg(L.screen!, 0.82, 0.06, 0.26);
  st.tg(L.lamp!, 1.17, 0.06, 0.26);

  const linked = (): boolean => link.every(Boolean);
  const upTo = (): number => {
    const i = link.indexOf(false);
    return i < 0 ? 4 : i;
  };
  const place = (): void => {
    const o = new THREE.Object3D();
    for (let i = 0; i < FULL; i++) {
      o.position.set(...can(i));
      o.position.y -= 0.002;
      o.scale.setScalar(i < left ? 1 : 1e-5);
      o.updateMatrix();
      cans.setMatrixAt(i, o.matrix);
    }
    cans.instanceMatrix.needsUpdate = true;
  };
  let linkTg: ReturnType<typeof toggles> | null = null;
  let ruleSeg: Seg | null = null;
  let ruleBox: HTMLElement | null = null;
  const alarm = (): boolean => known >= 0 && known <= LIMIT[rule]!;
  const sync = (): void => {
    linkTg?.paint(link);
    if (ruleBox) ruleBox.style.display = lab.easy ? 'none' : '';
    ruleSeg?.set(rule);
    place();
    screen.redraw();
  };
  /** 신호가 끝까지 갔을 때 화면이 새 수를 안다 */
  const report = (): void => {
    if (linked()) known = left;
  };
  const setLink = (i: number): void => {
    link[i] = !link[i];
    if (linked()) {
      report();
      if (rule === 2) lab.res?.set('bad', D.always);
      else lab.res?.set('info', D.linked);
    } else {
      known = -1;
      lab.res?.set('bad', D.miss[upTo()]!);
    }
    sync();
  };
  const take = (): void => {
    if (left <= 0) return void lab.res?.set('bad', D.empty);
    left--;
    from = can(left);
    dropK = 0;
    if (!linked()) {
      sync();
      return void lab.res?.set('bad', D.miss[upTo()]!);
    }
    report();
    if (rule === 2) lab.res?.set('bad', D.always);
    else if (left <= LIMIT[rule]!) {
      if (rule === 0) lab.res?.set('bad', D.late);
      else {
        alarmed = true;
        lab.res?.set(left ? 'ok' : 'bad', left ? fill(D.alarm, { 수: left }) : D.drained);
      }
    } else lab.res?.set('info', fill(D.taken, { 수: left }));
    sync();
  };
  const refill = (): void => {
    if (left >= FULL) return void lab.res?.set('info', D.full);
    left = FULL;
    if (linked()) report();
    if (!linked()) lab.res?.set('bad', D.miss[upTo()]!);
    else if (rule === 2) lab.res?.set('bad', D.always);
    else if (alarmed) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('info', D.filled);
    sync();
  };
  const setRule = (i: number): void => {
    rule = i;
    alarmed = false;
    if (linked() && i === 2) lab.res?.set('bad', D.always);
    else lab.res?.set('', '');
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'exp', D.note],
    view: { pos: st.W(0, 1.45, 2.85), target: st.W(0, 0.5, 0) },
    bubbleY: st.top + 1.7,
    controls: (p) => {
      p.body.appendChild(el('div', 'bl-sec', D.link));
      linkTg = toggles(p.body, D.links, 'link', (i) => (lab.user(), setLink(i)));
      const n0 = p.body.childElementCount;
      ruleSeg = pickSeg(p, D.rule, D.rules, 'rule', (i) => (lab.user(), setRule(i)), 1);
      ruleBox = el('div');
      ruleBox.append(...[...p.body.children].slice(n0));
      p.body.appendChild(ruleBox);
      const r = el('div', 'bl-row');
      r.append(btn(D.take, 'take', () => (lab.user(), take()), 'mk-btn mk-btn-primary'), btn(D.fill, 'fill', () => (lab.user(), refill())));
      p.body.appendChild(r);
    },
    reset: () => {
      link = [false, false, false];
      left = FULL;
      known = -1;
      rule = lab.easy ? 1 : 0;
      alarmed = false;
      dropK = 1;
      sync();
    },
    demo: () => {
      rule = 1;
      sync();
      for (let i = 0; i < 3; i++) lab.after(0.8 + i * 1.1, () => setLink(i));
      for (let i = 0; i < 6; i++) lab.after(4.6 + i * 1.2, take);
      lab.after(13.4, refill);
    },
    exit: () => {
      linkTg = null;
      ruleSeg = null;
      ruleBox = null;
    }
  });
  place();

  let auto = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 모두 이어진 채 음료가 하나씩 나간다
        auto += d;
        if (!linked()) link = [true, true, true];
        rule = 1;
        if (auto > 2.2) {
          auto = 0;
          if (left <= 2) left = FULL;
          else {
            left--;
            from = can(left);
            dropK = 0;
          }
          known = left;
          place();
          screen.redraw();
        } else if (known < 0) {
          known = left;
          screen.redraw();
        }
      }
      if (dropK < 1) dropK = Math.min(1, dropK + d * 1.5);
      // 앞으로 나와 떨어진 뒤 나오는 곳에 눕는다
      const k = dropK;
      const out = clamp01(k * 3);
      const fall = clamp01((k - 0.33) / 0.45);
      drop.visible = k < 1;
      drop.position.set(from[0] + (MX - from[0]) * fall, from[1] - (from[1] - 0.123) * fall * fall, from[2] + 0.15 * out * (1 - fall) + 0.08 * fall);
      drop.rotation.z = (fall * Math.PI) / 2;
      const n = upTo();
      flow.forEach((f, i) => f.update(d, i < n ? 0.4 : 0));
      for (let i = 0; i < 3; i++) lamps.set(i, link[i] ? 1 : 0);
      lamps.set(3, linked() ? 1 : 0);
      (bulb.material as THREE.MeshBasicMaterial).color.setHex(alarm() ? (Math.sin(t * 6) > -0.3 ? 0xff5a3c : 0xb03a28) : 0x5c4a48);
    },
    dispose: () => lab.dispose()
  };
}
