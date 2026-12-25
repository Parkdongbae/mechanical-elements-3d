// sky-wright-tunnel 「라이트 형제의 바람 굴」 — 나무로 짠 긴 통로(앞면 유리)에 팬이 바람을 불고, 가운데 날개 모형이 막대에 매달려 있다. 모형이 받는 힘은 옆 눈금판의 두 막대(양력·항력)로 읽는다.
// 체험: 날개 꼴(위아래가 같은 / 위가 볼록한)과 날개 길이·폭(짧고 넓은 / 보통 / 길고 가는)을 바꿔 가며 「재어 적기」로 표에 적고, 표에서 가장 좋은 꼴을 골라 「정하기」.
//   계산(체험용, 받음각 5도로 고정): 양력 계수 CL = 2π/(1+2/AR) × (5 + α0)° (α0: 위가 볼록한 날개 2.3도, 같은 날개 0 — wing/sim.ts 와 같은 값), 항력 계수 CD = 0.02 + CL²/(π × 0.85 × AR),
//   날개 길이 대 폭의 비 AR = 2(짧고 넓은) · 4(보통) · 8(길고 가는). 눈금 칸 = 양력 CL × 10, 항력 CD × 100. 좋은 정도 = 양력 칸 ÷ 항력 칸.
//   실패 까닭: 두 가지만 재고 고름(100~200개를 재어 견줬어요) / 표에 더 좋은 꼴이 있음 / 표에서는 가장 좋지만 아직 재지 않은 더 좋은 꼴이 있음. 성공: 길고 가는 날개(볼록한 꼴)를 가려냄.
//   「시범 보기」는 여섯 꼴을 차례로 재어 적고 가장 좋은 꼴을 정해 성공 글로 끝난다. 흐름선은 ★ 날개 바람 시험과 같은 계산(wing/sim.ts)이라 날개 둘레를 돌아 통로 끝까지 이어진다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, boxPlinth, slotView, B_COLOR, LIFT as LIFT_C, DRAG } from '../common';
import { TUNNEL, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { traceAll, type Shape } from '../wing/sim';
import { bake, foilGeo, follow, FlowViz, cyl, box, ensureBCss } from './kit';

const T = TUNNEL;
const E = T.exp;
const D2R = Math.PI / 180;
const ALPHA = 5;
const SPAN = 0.62;
const ARS = [2, 4, 6];
const SHAPES: Shape[] = ['sym', 'cam'];
const A0: Record<Shape, number> = { sym: 0, cam: 2.3 };

/** 길이·폭 비와 날개 꼴 → 양력·항력 계수(체험용) */
export function coef(shape: Shape, ar: number): { cl: number; cd: number } {
  const a = (2 * Math.PI) / (1 + 2 / ar);
  const cl = a * (ALPHA + A0[shape]) * D2R;
  const cd = 0.02 + (cl * cl) / (Math.PI * 0.85 * ar);
  return { cl, cd };
}
const ratioOf = (shape: Shape, ar: number): number => {
  const c = coef(shape, ar);
  return (c.cl * 10) / (c.cd * 100);
};

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = 0.8;
  boxPlinth(c, x, z, 1.5, 0.85, top, true, c.M.glowB);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];

  // ───── 정적: 통로 · 팬 틀 · 저울 받침 · 눈금판 ─────
  const stat = new THREE.Group();
  stat.position.set(x, top, z);
  stat.rotation.y = s.yaw;
  c.statics.add(stat);
  const X1 = -0.95;
  const X2 = 0.9;
  const LEN = X2 - X1;
  const YB = 0.2;
  const YT = 0.82;
  const HZ = 0.35;
  const wall = (w: number, h: number, d: number, px: number, py: number, pz: number, m: THREE.Material): void => {
    stat.add(box(w, h, d, m, px, py, pz));
  };
  wall(LEN, 0.04, HZ * 2 + 0.04, (X1 + X2) / 2, YB - 0.02, 0, M.wood); // 바닥
  wall(LEN, 0.04, HZ * 2 + 0.04, (X1 + X2) / 2, YT + 0.02, 0, M.wood); // 천장
  wall(LEN, YT - YB, 0.03, (X1 + X2) / 2, (YT + YB) / 2, -HZ - 0.015, M.woodDark); // 뒷벽
  wall(LEN, YT - YB, 0.012, (X1 + X2) / 2, (YT + YB) / 2, HZ + 0.006, M.glass); // 앞 유리
  // 유리창 틀(앞쪽 가로·세로 나무 띠)
  for (const px of [X1 + 0.015, X2 - 0.015, 0.5]) wall(0.03, YT - YB + 0.04, 0.03, px, (YT + YB) / 2, HZ + 0.02, M.wood);
  wall(LEN, 0.03, 0.03, (X1 + X2) / 2, YB + 0.015, HZ + 0.02, M.wood);
  wall(LEN, 0.03, 0.03, (X1 + X2) / 2, YT - 0.015, HZ + 0.02, M.wood);
  // 받침 다리 둘
  for (const px of [-0.6, 0.75]) wall(0.12, YB - 0.04, HZ * 2, px, (YB - 0.04) / 2 + 0.02, 0, M.woodDark);
  // 바람을 고르는 격자(통로 입구 쪽)
  for (let k = 0; k < 5; k++) wall(0.015, YT - YB - 0.04, 0.02, X1 + 0.12, (YT + YB) / 2, -0.2 + k * 0.1, M.steel);
  // 팬 틀(고리)과 전동기
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 24), M.steel);
  ring.position.set(X1 - 0.12, (YT + YB) / 2, 0);
  ring.rotation.y = Math.PI / 2;
  stat.add(ring);
  const motor = cyl(0.07, 0.3, M.steelDark, 12);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(X1 - 0.36, (YT + YB) / 2, 0);
  stat.add(motor);
  wall(0.012, 0.58, 0.012, X1 - 0.12, (YT + YB) / 2, 0, M.steelDark);
  wall(0.012, 0.012, 0.52, X1 - 0.12, (YT + YB) / 2, 0, M.steelDark);
  // 저울 받침(천장 위 상자)
  wall(0.34, 0.12, 0.3, 0.05, YT + 0.1, 0, M.steelDark);
  wall(0.3, 0.02, 0.26, 0.05, YT + 0.17, 0, M.steel);
  // 눈금판(뒤쪽 오른쪽에 선 판): 판 + 두 막대 홈 + 눈금
  const BX = 1.27;
  const BZ = 0.05;
  wall(0.46, 0.8, 0.04, BX, 0.45, BZ, M.blockDark);
  wall(0.12, 0.66, 0.02, BX - 0.11, 0.42, BZ + 0.03, M.steelDark);
  wall(0.12, 0.66, 0.02, BX + 0.11, 0.42, BZ + 0.03, M.steelDark);
  for (let k = 0; k <= 10; k++) wall(0.05, 0.006, 0.012, BX, 0.09 + k * 0.062, BZ + 0.045, M.white);
  wall(0.34, 0.04, 0.3, BX, 0.02, BZ, M.woodDark);
  // 이름표(정적)
  tags.add(T.title, W(0.0, top + 1.55, 0.1), { yaw: s.yaw, color: B_COLOR });
  tags.add(T.labels.box, W(-0.15, top + YT + 0.42, 0.35), { yaw: s.yaw, color: B_COLOR });
  tags.add(T.labels.fan, W(X1 - 0.14, top + YT + 0.1, 0.4), { yaw: s.yaw, color: B_COLOR });
  tags.add(T.labels.wing, W(0.05, top + 0.13, 0.42), { yaw: s.yaw, color: B_COLOR });
  tags.add(T.labels.gauge, W(BX - 0.2, top + 1.0, BZ + 0.1), { yaw: s.yaw, color: B_COLOR });
  tags.add(E.lift, W(BX - 0.11, top + 0.09, BZ + 0.1), { yaw: s.yaw, color: LIFT_C });
  tags.add(E.drag, W(BX + 0.11, top + 0.09, BZ + 0.1), { yaw: s.yaw, color: DRAG });
  light(c, [x + fx * 2.3 + 0.9 * fz, 5.2, z + fz * 2.3 - 0.9 * fx], [x, top + 0.5, z], { intensity: 190, angle: 0.5 });

  // ───── 움직이는 것 ─────
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  const fanG = new THREE.Group();
  fanG.position.set(X1 - 0.12, (YT + YB) / 2, 0);
  for (let k = 0; k < 4; k++) {
    const bl = box(0.012, 0.26, 0.07, M.chrome, 0, 0.14, 0);
    const holder = new THREE.Group();
    holder.rotation.x = (k * Math.PI) / 2;
    bl.rotation.y = 0.5;
    holder.add(bl);
    fanG.add(holder);
  }
  const hub = cyl(0.04, 0.05, M.chrome, 10);
  hub.rotation.z = Math.PI / 2;
  fanG.add(hub);
  bake(fanG);
  root.add(fanG);
  // 저울에 매달린 날개 모형(막대 + 날개): 윗끝이 저울 받침
  const PX = -0.02;
  const PY = (YT + YB) / 2;
  const hang = new THREE.Group();
  hang.position.set(PX, YT + 0.04, 0);
  root.add(hang);
  const rodM = cyl(0.01, YT + 0.04 - PY, M.steelDark, 6);
  rodM.position.y = -(YT + 0.04 - PY) / 2;
  hang.add(rodM);
  const wingHolder = new THREE.Group();
  wingHolder.position.y = -(YT + 0.04 - PY);
  hang.add(wingHolder);
  let wingMesh: THREE.Mesh | null = null;
  const flow = new FlowViz(SPAN / 2 + 0.012);
  flow.group.position.set(PX, PY, 0);
  root.add(flow.group);
  // 눈금판 막대(양력 초록 · 항력 빨강)
  const barH = 0.62;
  const mkBar = (color: number, dx: number): THREE.Mesh => {
    const g = new THREE.BoxGeometry(0.09, 1, 0.02);
    g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.4 }));
    m.position.set(BX + dx, 0.09, BZ + 0.05);
    m.scale.y = 0.001;
    root.add(m);
    return m;
  };
  const liftBar = mkBar(LIFT_C, -0.11);
  const dragBar = mkBar(DRAG, 0.11);

  // ───── 상태 ─────
  type Row = { shape: number; ar: number };
  let easy = true;
  let shapeI = 0;
  let arI = 0;
  let rows: Row[] = [];
  let chosen = -1;
  let demo = -1;
  let demoT = 0;
  let key = '';
  let curL = 0;
  let curD = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let upM: { set(k: number, t?: string): void } | null = null;
  let dnM: { set(k: number, t?: string): void } | null = null;
  let tableEl: HTMLElement | null = null;
  let decide: HTMLButtonElement | null = null;
  let shapeCh: { set(i: number): void } | null = null;
  let arCh: { set(i: number): void } | null = null;
  let liveEl: HTMLElement | null = null;
  let active = false;

  const cur = (): Row => ({ shape: shapeI, ar: arI });
  const rowName = (r: Row): string => `${E.shapes[r.shape]} · ${E.sizes[r.ar]}`;
  const ratioRow = (r: Row): number => ratioOf(SHAPES[r.shape]!, ARS[r.ar]!);
  const coefOf = (r: Row): { cl: number; cd: number } => coef(SHAPES[r.shape]!, ARS[r.ar]!);
  const best = (): Row => {
    let b: Row = { shape: 0, ar: 0 };
    let bv = -1;
    for (let sI = 0; sI < 2; sI++)
      for (let a = 0; a < 3; a++) {
        const v = ratioRow({ shape: sI, ar: a });
        if (v > bv) {
          bv = v;
          b = { shape: sI, ar: a };
        }
      }
    return b;
  };
  const same = (a: Row, b: Row): boolean => a.shape === b.shape && a.ar === b.ar;

  const rebuildWing = (): void => {
    const k = `${shapeI}-${arI}`;
    if (k === key) return;
    key = k;
    const sh = SHAPES[shapeI]!;
    const ar = ARS[arI]!;
    const ch = SPAN / ar;
    if (wingMesh) {
      wingMesh.removeFromParent();
      wingMesh.geometry.dispose();
    }
    const geo = foilGeo(sh, ch, SPAN, 1);
    geo.rotateY(Math.PI); // 앞끝이 −x(바람이 오는 쪽)
    wingMesh = new THREE.Mesh(geo, M.red);
    wingMesh.rotation.z = -ALPHA * D2R;
    wingHolder.add(wingMesh);
    // 흐름선(바람은 왼쪽 팬에서 오른쪽으로)
    const kU = ch / 4.04;
    const seedsM = [-0.24, -0.16, -0.1, -0.055, -0.02, 0.02, 0.055, 0.1, 0.16, 0.24];
    const cc = coef(sh, ar).cl;
    const r = traceAll({ shape: sh, alphaDeg: ALPHA, seeds: seedsM.map((m) => m / kU), x0: -6, x1: 6, downwash: 0.075, cl: cc * 1.4 });
    flow.set({ lines: r.lines, k: kU, mirror: false, extend: [X1 - PX + 0.04, X2 - PX - 0.02] });
  };
  const showCur = (): void => {
    const r = cur();
    const { cl, cd } = coefOf(r);
    curL = cl;
    curD = cd;
    upM?.set(Math.min(1, cl / 0.8), fill(E.kan, { 수: (cl * 10).toFixed(1) }));
    dnM?.set(Math.min(1, cd / 0.07), fill(E.kan, { 수: (cd * 100).toFixed(1) }));
    if (liveEl) liveEl.textContent = easy ? fill(E.nowRatio, { 수: ratioRow(r).toFixed(1) }) : '';
  };
  const paintTable = (): void => {
    if (!tableEl) return;
    tableEl.textContent = '';
    if (!rows.length) tableEl.appendChild(el('p', 'mk-exp-note', E.empty));
    rows.forEach((r, i) => {
      const { cl, cd } = coefOf(r);
      const b = el('button', chosen === i ? 'sel' : '');
      b.type = 'button';
      b.textContent = fill(E.rowText, { 꼴: rowName(r), 양: (cl * 10).toFixed(1), 항: (cd * 100).toFixed(1), 비: ratioRow(r).toFixed(1) });
      b.addEventListener('click', () => {
        demo = -1;
        chosen = i;
        paintTable();
        res?.set('', '');
      });
      tableEl!.appendChild(b);
    });
    if (decide) decide.disabled = chosen < 0;
  };
  const record = (): void => {
    const r = cur();
    if (rows.some((q) => same(q, r))) {
      res?.set('info', E.already);
      return;
    }
    rows.push(r);
    res?.set('', '');
    paintTable();
  };
  const judge = (): void => {
    if (chosen < 0) return;
    const pick = rows[chosen]!;
    if (rows.length < 3) {
      res?.set('bad', fill(E.failFew, { 수: rows.length }));
      return;
    }
    const rowsBest = Math.max(...rows.map(ratioRow));
    if (ratioRow(pick) < rowsBest - 1e-9) {
      res?.set('bad', E.failWorse);
      return;
    }
    if (!same(pick, best())) {
      res?.set('bad', E.failUntested);
      return;
    }
    res?.set('ok', E.success);
  };
  const setSel = (sI: number, aI: number): void => {
    shapeI = sI;
    arI = aI;
    shapeCh?.set(sI);
    arCh?.set(aI);
    rebuildWing();
    showCur();
  };
  const reset = (): void => {
    rows = [];
    chosen = -1;
    demo = -1;
    res?.set('', '');
    if (tip) tip.textContent = '';
    setSel(0, 0);
    paintTable();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: ((vw) => ({ pos: vw.pos, target: [vw.target[0], top + 0.55, vw.target[2]] as [number, number, number] }))(slotView(s, top, 3.4, 1.35)),
    orbit: [1.6, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      active = true;
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        showCur();
      });
      p.text(E.how);
      p.body.appendChild(el('div', 'sk-sec', E.shapeHead));
      shapeCh = p.choices(E.shapes, (i) => {
        demo = -1;
        setSel(i, arI);
        res?.set('', '');
      });
      p.body.appendChild(el('div', 'sk-sec', E.sizeHead));
      arCh = p.choices(E.sizes, (i) => {
        demo = -1;
        setSel(shapeI, i);
        res?.set('', '');
      });
      upM = p.meter(E.lift);
      dnM = p.meter(E.drag);
      liveEl = el('p', 'sk-live');
      p.body.appendChild(liveEl);
      p.button(E.record, () => {
        demo = -1;
        record();
      }, true);
      p.body.appendChild(el('div', 'sk-sec', E.table));
      tableEl = el('div', 'sk-pick');
      tableEl.style.flexDirection = 'column';
      p.body.appendChild(tableEl);
      decide = p.button(E.decide, () => {
        demo = -1;
        judge();
      });
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'sk-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        demo = 0;
        demoT = 0;
        if (tip) tip.textContent = E.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(dm, again);
      p.body.appendChild(row);
      p.body.appendChild(el('p', 'mk-exp-note', E.see));
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('calc'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      p.body.appendChild(el('p', 'mk-exp-note', E.angleNote));
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[T.id], B_COLOR),
    exit: () => {
      active = false;
      demo = -1;
    }
  });
  c.kit.station({ id: T.id, title: T.title, pos: [x + fx * 1.35, z + fz * 1.35], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.9, verb: UI.look, experience: exp, desc: T.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyTunnel = {
      state: () => ({ easy, shapeI, arI, rows: rows.map((r) => rowName(r)), chosen, best: rowName(best()), res: res?.kind() ?? '', text: res?.el.textContent ?? '' })
    };
  }
  rebuildWing();
  showCur();

  let spin = 0;
  let lv = 0;
  let dv = 0;
  return {
    update(dt) {
      // 시범: 여섯 꼴을 차례로 재어 적고 가장 좋은 꼴을 정한다
      if (demo >= 0) {
        demoT += dt;
        const order: [number, number][] = [
          [0, 0],
          [1, 0],
          [0, 2],
          [0, 1],
          [1, 1],
          [1, 2]
        ];
        const step = Math.floor(demoT / 1.1);
        if (step < order.length) {
          const [a, b] = order[step]!;
          if (shapeI !== a || arI !== b) setSel(a, b);
          if (demoT - step * 1.1 > 0.6 && !rows.some((q) => q.shape === a && q.ar === b)) record();
        } else if (step === order.length) {
          const bi = rows.findIndex((q) => same(q, best()));
          if (bi >= 0 && chosen !== bi) {
            chosen = bi;
            paintTable();
          }
        } else {
          judge();
          demo = -1;
        }
      }
      // 팬·흐름·저울 막대
      spin += dt * (active ? 14 : 3);
      fanG.rotation.x = spin;
      flow.setSpeed(active ? 1 : 0.4);
      flow.update(dt);
      lv = follow(lv, Math.min(1, curL / 0.8), dt, 7);
      dv = follow(dv, Math.min(1, curD / 0.07), dt, 7);
      liftBar.scale.y = Math.max(0.001, lv * barH);
      dragBar.scale.y = Math.max(0.001, dv * barH);
    },
    dispose() {
      exp.exit();
      flow.dispose();
    }
  };
}
