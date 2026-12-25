// arch-buttress 「버팀벽」 — 네모 받침 위에 높은 돌 벽 둘과 그 위를 덮는 둥근 아치(지붕을 받치는 아치)를 세우고, 벽 바깥에 버팀을 댄 모형(단면을 앞뒤로 민 꼴).
// 가만히 둘 때는 왼쪽에 「붙은 버팀벽」, 오른쪽에 「날개 버팀」(벽에서 떨어진 기둥에 비스듬한 팔을 걸친 꼴)이 서 있다.
// 체험: 「버팀 종류」(없음 · 붙은 버팀벽 · 날개 버팀)와 「버팀을 대는 높이」(낮게 · 알맞게 · 높게)를 고른다. 아치는 벽 위쪽(받침선 높이)을 옆으로 밀고(체험용 숫자 10),
//   버팀이 그 높이에 닿으면 힘이 버팀을 따라 땅으로 내려간다(붉은 화살표 길). 없거나 너무 낮거나 높으면 벽이 조용히 바깥으로 기운다(무너지는 장면 없음).
//   붙은 버팀벽과 날개 버팀을 모두 알맞은 높이에 대어 버티면 성공 글.
// 그리기 호출: 벽+아치 반쪽 2 + 버팀 1 + 이름표 3~4. 화살표·힘 이름표는 체험 중에만 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, infoInto, light, plinthFor, slotView, wedgeGeo, tag, tagSheet, disposeTree, forceLegend, ease, B_COLOR, ARCH_COLOR, PUSH } from '../common';
import { BUTTRESS, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { mergeGeos, boxG, slabG, polyG, Lab, v3 } from './kit';

const D = BUTTRESS;
const WI = 0.5; // 안쪽 반 폭
const WT = 0.16; // 벽 두께
const WH = 1.25; // 벽 높이
const SPR = 1.0; // 아치가 벽에서 솟는 높이(옆으로 미는 힘이 걸리는 높이)
const DEP = 0.42;
const BD = 0.26; // 버팀 깊이
const XO = WI + WT; // 벽 바깥면
/** 버팀을 대는 높이 세 가지(알맞게 = 아치가 미는 높이) */
const HC = [0.45, 0.98, 1.22];
const N = 6;
const THRUST_N = 10;
/** 체험용 숫자: 버팀 모양·높이별로 벽을 받치는 힘 */
const HOLD = (kind: number, h: number): number => (kind === 0 ? 4 : h === 1 ? 12 : 7);

/** 벽 + 아치 반쪽(원점은 벽 바깥 아래 모서리) */
function naveGeo(side: 1 | -1): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [boxG(WT, WH, DEP, side * (WI + WT / 2), WH / 2, 0)];
  for (let i = 0; i < N; i++) {
    const f0 = ((Math.PI / 2) * i) / N;
    const f1 = ((Math.PI / 2) * (i + 1)) / N;
    const [a0, a1] = side > 0 ? [f0, f1] : [Math.PI - f1, Math.PI - f0];
    const g = wedgeGeo(WI, WI + 0.11, a0, a1, DEP - 0.04, 0.012, 3);
    g.translate(0, SPR, 0);
    list.push(g);
  }
  const g = mergeGeos(list);
  g.translate(-side * XO, 0, 0);
  return g;
}

/** 버팀 한쪽(kind 1 붙은 버팀벽, 2 날개 버팀) 기하와, 힘이 내려가는 길의 점들(앞면 x–y) */
function buttGeo(side: 1 | -1, kind: number, h: number): { geo: THREE.BufferGeometry[]; path: [number, number][] } {
  const hc = HC[h]!;
  const m = (x: number): number => side * x;
  if (kind === 1) {
    const poly: [number, number][] = [
      [m(XO - 0.01), 0],
      [m(1.28), 0],
      [m(1.28), 0.3 * hc],
      [m(0.86), hc],
      [m(XO - 0.01), hc]
    ];
    if (side < 0) poly.reverse();
    const geo = polyG(poly, BD);
    return { geo: [geo], path: [[m(XO + 0.06), hc - 0.06], [m(0.92), 0.64 * hc], [m(1.08), 0.3 * hc], [m(1.14), 0.03]] };
  }
  const yp = Math.max(0.22, hc - 0.3);
  const pier = boxG(0.24, yp, BD, m(1.18), yp / 2, 0);
  const cap = boxG(0.3, 0.05, BD + 0.04, m(1.18), yp + 0.025, 0);
  const arm = slabG([m(XO - 0.01), hc - 0.05], [m(1.12), yp + 0.03], 0.1, BD);
  return { geo: [pier, cap, arm], path: [[m(XO + 0.05), hc - 0.05], [m(1.12), yp + 0.09], [m(1.18), yp - 0.02], [m(1.18), 0.03]] };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const zf = DEP / 2 + 0.03;

  // ── 모형 ──
  const naves: THREE.Mesh[] = [];
  for (const side of [1, -1] as const) {
    const m = new THREE.Mesh(naveGeo(side), M.stone);
    m.position.set(side * XO, 0, 0);
    g.add(m);
    naves.push(m);
  }
  const butt = new THREE.Mesh(new THREE.BufferGeometry(), M.stoneDark);
  g.add(butt);
  // 힘 이름표 · 이름표
  const L = D.labels;
  const names = tagSheet(
    [
      { text: `◀ ${L.wall} ▶`, pos: [0, 0.7, zf], color: ARCH_COLOR },
      { text: L.arch, pos: [0, 1.7, zf], color: ARCH_COLOR }
    ],
    0.06
  );
  g.add(names);
  const nameButt = [tag(L.buttress, 0.06, ARCH_COLOR), tag(L.buttress, 0.06, ARCH_COLOR)];
  const nameFly = [tag(L.fly, 0.06, ARCH_COLOR), tag(L.fly, 0.06, ARCH_COLOR)];
  [nameButt[0]!, nameFly[0]!].forEach((m) => m.position.set(-1.0, 0.09, 0.58));
  [nameButt[1]!, nameFly[1]!].forEach((m) => m.position.set(1.0, 0.09, 0.58));
  g.add(...nameButt, ...nameFly);
  const lblThrust = tag(L.thrust, 0.055, PUSH);
  const lblHold = tag(L.resist, 0.055, PUSH);
  lblThrust.position.set(0, 1.3, zf);
  lblHold.position.set(1.3, 1.5, zf);
  g.add(lblThrust, lblHold);
  // 화살표: [옆으로 미는 힘 1, 버팀이 받치는 힘 1, 힘의 길 3] × 왼쪽·오른쪽
  const arrows: { thrust: Arrow3; hold: Arrow3; path: Arrow3[] }[] = [];
  for (let k = 0; k < 2; k++) {
    const a = { thrust: new Arrow3(M.push, 0.016), hold: new Arrow3(M.push, 0.016), path: [new Arrow3(M.push, 0.016), new Arrow3(M.push, 0.016), new Arrow3(M.push, 0.016)] };
    g.add(a.thrust.group, a.hold.group, ...a.path.map((p) => p.group));
    arrows.push(a);
  }
  light(c, W(0, 3.8, 1.8), W(0, 0.6, 0), { intensity: 180, angle: 0.5 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  /** 왼쪽·오른쪽 버팀 종류(가만히 둘 때는 붙은 버팀벽 · 날개 버팀) */
  let kinds = [1, 2];
  let hi = 1;
  let held = [false, false];
  let lean = 0;
  let leanTo = 0;
  let demo = -1;
  let kindSeg: { set(i: number): void } | null = null;
  let heightSeg: { set(i: number): void } | null = null;
  let barT: { set(k: number, t?: string): void } | null = null;
  let barH: { set(k: number, t?: string): void } | null = null;
  let barWhy: HTMLElement | null = null;
  let stepsEl: HTMLElement | null = null;
  let ok = true;

  const rebuild = (): void => {
    const geos: THREE.BufferGeometry[] = [];
    const paths: [number, number][][] = [[], []];
    [-1, 1].forEach((side, k) => {
      const kind = kinds[k]!;
      if (kind > 0) {
        const r = buttGeo(side as 1 | -1, kind, hi);
        geos.push(...r.geo);
        paths[k] = r.path;
      }
    });
    butt.geometry.dispose();
    butt.geometry = geos.length ? mergeGeos(geos) : new THREE.BufferGeometry();
    butt.visible = geos.length > 0;
    nameButt[0]!.visible = kinds[0] === 1;
    nameFly[0]!.visible = kinds[0] === 2;
    nameButt[1]!.visible = kinds[1] === 1;
    nameFly[1]!.visible = kinds[1] === 2;
    // 화살표
    [-1, 1].forEach((side, k) => {
      const a = arrows[k]!;
      const kind = kinds[k]!;
      const hc = HC[hi]!;
      const show = active;
      a.thrust.set(v3(side * 0.18, SPR + 0.1, zf), v3(side * (0.18 + 0.34), SPR + 0.1, zf));
      a.thrust.visible = show;
      a.hold.visible = show && kind > 0;
      a.hold.set(v3(side * (XO + 0.36), hc + 0.03, zf), v3(side * (XO + 0.02), hc + 0.03, zf));
      const pts = paths[k]!;
      a.path.forEach((p, i) => {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        p.visible = show && kind > 0 && ok && !!p0 && !!p1;
        if (p0 && p1) p.set(v3(p0[0], p0[1], zf), v3(p1[0], p1[1], zf));
      });
    });
    lblHold.position.y = HC[hi]! + 0.28;
    lblThrust.visible = active;
    lblHold.visible = active && kinds.some((k) => k > 0);
  };
  const evalNow = (announce: boolean): void => {
    const kindNow = kinds[0]!;
    const H = HOLD(kindNow, hi);
    ok = H >= THRUST_N;
    leanTo = ok ? 0 : kindNow === 0 ? 0.07 : 0.04;
    if (ok && kindNow > 0) held[kindNow - 1] = true;
    rebuild();
    barT?.set(1, String(THRUST_N));
    barH?.set(H / 14, String(H));
    if (barWhy) barWhy.textContent = lab.easy ? D.exp.barWhy : '';
    if (stepsEl) stepsEl.textContent = fill(D.exp.steps, { 수: held.filter(Boolean).length });
    if (!announce || !lab.res) return;
    if (ok) {
      if (held.every(Boolean)) lab.res.set('ok', D.exp.success);
      else lab.res.set('info', D.exp.held);
      return;
    }
    const msg = kindNow === 0 ? D.exp.failNone : hi === 0 ? D.exp.failLow : D.exp.failHigh;
    if (lab.easy) lab.res.set('bad', msg);
    else {
      lab.res.set('bad', msg.split('. ')[0]! + '.');
      lab.askOnce(kindNow === 0 ? 'none' : 'height', kindNow === 0 ? D.exp.askNone : D.exp.askHeight, msg);
    }
  };
  const setKind = (i: number): void => {
    kinds = [i, i];
    kindSeg?.set(i);
  };
  const setHeight = (i: number): void => {
    hi = i;
    heightSeg?.set(i);
  };
  const reset = (): void => {
    demo = -1;
    held = [false, false];
    hi = 1;
    kinds = [0, 0];
    kindSeg?.set(0);
    heightSeg?.set(1);
    lean = leanTo = 0;
    lab.res?.set('', '');
    evalNow(false);
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 3.3, 1.4),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D.exp, () => {
        held = [false, false];
        evalNow(false);
        lab.res?.set('', '');
      });
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'ar-sec', D.exp.kind));
      kindSeg = p.choices(D.exp.kinds, (i) => {
        demo = -1;
        setKind(i);
        evalNow(true);
      }, 0);
      p.body.appendChild(el('div', 'ar-sec', D.exp.height));
      heightSeg = p.choices(D.exp.heights, (i) => {
        demo = -1;
        setHeight(i);
        evalNow(true);
      }, 1);
      barT = p.meter(D.exp.barThrust);
      barH = p.meter(D.exp.barHold);
      barWhy = el('p', 'mk-exp-note');
      p.body.appendChild(barWhy);
      stepsEl = el('p', 'ar-count');
      p.body.appendChild(stepsEl);
      lab.bottom(
        p,
        () => {
          reset();
          demo = 0;
        },
        reset
      );
      reset();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], B_COLOR);
    },
    exit: () => {
      active = false;
      demo = -1;
      lab.exit();
      kindSeg = heightSeg = null;
      barT = barH = null;
      barWhy = stepsEl = null;
      kinds = [1, 2];
      hi = 1;
      held = [false, false];
      lean = leanTo = 0;
      ok = true;
      rebuild();
    }
  });
  rebuild();

  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.7, verb: STATIONS[D.id].verb, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: B_COLOR });

  return {
    update(dt) {
      if (demo >= 0) {
        demo += dt;
        // 없음 → 붙은 버팀벽(낮게) → 붙은 버팀벽(알맞게) → 날개 버팀(높게) → 날개 버팀(알맞게)
        const steps: [number, number, number][] = [
          [0.2, 0, 1],
          [2.4, 1, 0],
          [4.6, 1, 1],
          [6.8, 2, 2],
          [9.0, 2, 1]
        ];
        const cur = steps.filter((st) => demo >= st[0]);
        const last = cur[cur.length - 1];
        if (last && (kinds[0] !== last[1] || hi !== last[2])) {
          setKind(last[1]);
          setHeight(last[2]);
          evalNow(true);
        }
        if (demo > 11.5) demo = -1;
      }
      lean = ease(lean, leanTo, dt, 5);
      naves.forEach((m, k) => (m.rotation.z = -(k === 0 ? 1 : -1) * lean));
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
