// arch-thrust 「옆으로 미는 힘과 받침」 — 네모 받침 위에 돌 아치 하나와 양쪽 받침(기둥)을 크게 세운 모형.
// 체험: 「아치 높이」(납작하게 · 보통 · 높게)와 「받침 두께」(5단)를 맞춘다. 납작할수록 아치가 받침을 옆으로 더 세게 밀고(일반 원리 — 체험용 숫자 18 · 10 · 7),
//   받침이 두꺼울수록 잘 버틴다(2 · 5 · 9 · 15 · 22). 버티는 힘이 모자라면 받침이 조금 벌어지고 꼭대기에 틈이 난다(B1-112·B1-113 — 무너지는 장면 없음).
//   세 가지 높이를 모두 버티면 성공 글. 붉은 화살표: 아치가 미는 힘은 바깥으로, 받침이 버티는 힘은 안으로(눌려요 — 붉은색).
// 그리기 호출: 돌(왼쪽·오른쪽 반쪽 + 받침을 한 덩어리씩) 2 + 이름표 2. 화살표·힘 이름표는 체험 중에만 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, infoInto, light, plinthFor, slotView, wedgeGeo, tag, disposeTree, forceLegend, ease, B_COLOR, ARCH_COLOR, PUSH } from '../common';
import { THRUST, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { mergeGeos, boxG, Lab, v3 } from './kit';

const D = THRUST;
/** 반 폭(받침 안쪽 사이 간격의 절반) · 받침 높이 · 아치 두께 · 앞뒤 깊이 */
const A = 0.7;
const HP = 0.5;
const TH = 0.14;
const DEP = 0.42;
const N = 6;
/** 아치 높이 세 가지(모형 m) */
const RISES = [0.3, 0.55, 0.8];
/** 받침 두께 다섯 단(모형 m) */
const THICKS = [0.2, 0.3, 0.4, 0.5, 0.6];
/** 체험용 숫자: 높이별 옆으로 미는 힘, 받침 두께별 버티는 힘 */
const THR = [18, 10, 7];
const RES = [2, 5, 9, 15, 22];

/** 한쪽 반쪽(받침 + 아치 돌 여섯). 원점은 받침 바깥 아래 모서리 */
function halfGeo(side: 1 | -1, rise: number, t: number): THREE.BufferGeometry {
  const R = (A * A + rise * rise) / (2 * rise);
  const hc = rise - R;
  const phiF = Math.atan2(-hc, A);
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) {
    const f0 = phiF + ((Math.PI / 2 - phiF) * i) / N;
    const f1 = phiF + ((Math.PI / 2 - phiF) * (i + 1)) / N;
    const [a0, a1] = side > 0 ? [f0, f1] : [Math.PI - f1, Math.PI - f0];
    const g = wedgeGeo(R, R + TH, a0, a1, DEP - 0.02, 0.012, 3);
    g.translate(0, hc + HP, 0);
    list.push(g);
  }
  // 받침(안쪽은 아치 발 아래까지, 바깥은 두께 t)
  const x0 = A - 0.02;
  const x1 = A + t;
  list.push(boxG(x1 - x0, HP, DEP, side * ((x0 + x1) / 2), HP / 2, 0));
  const g = mergeGeos(list);
  g.translate(-side * (A + t), 0, 0);
  return g;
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
  let hi = 1;
  let ti = 2;
  const halves: THREE.Mesh[] = [];
  for (const side of [1, -1] as const) {
    const m = new THREE.Mesh(halfGeo(side, RISES[hi]!, THICKS[ti]!), M.stone);
    g.add(m);
    halves.push(m);
  }
  const placeHalves = (): void => {
    const t = THICKS[ti]!;
    halves.forEach((m, k) => {
      const side = k === 0 ? 1 : -1;
      m.geometry.dispose();
      m.geometry = halfGeo(side, RISES[hi]!, t);
      m.position.set(side * (A + t), 0, 0);
    });
  };
  placeHalves();
  // 이름표(아치·받침은 늘 보인다, 힘 이름은 체험 중에만)
  const lblArch = tag(D.labels.arch, 0.07, ARCH_COLOR);
  const lblPier = tag(D.labels.pier, 0.07, ARCH_COLOR);
  const lblThrust = tag(D.labels.thrust, 0.055, PUSH);
  const lblResist = tag(D.labels.resist, 0.055, PUSH);
  g.add(lblArch, lblPier, lblThrust, lblResist);
  // 힘 화살표(붉은색 — 아치가 받침을 미는 힘은 바깥으로, 받침이 버티는 힘은 안으로)
  const thrustA = [new Arrow3(M.push, 0.016), new Arrow3(M.push, 0.016)];
  const resistA = [new Arrow3(M.push, 0.016), new Arrow3(M.push, 0.016)];
  for (const a of [...thrustA, ...resistA]) g.add(a.group);
  light(c, W(0, 3.8, 1.8), W(0, 0.5, 0), { intensity: 170, angle: 0.5 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let spread = 0;
  let spreadTo = 0;
  let held = [false, false, false];
  let demo = -1;
  let thickS: { set(v: number): void } | null = null;
  let heightSeg: { set(i: number): void } | null = null;
  let barT: { set(k: number, t?: string): void } | null = null;
  let barR: { set(k: number, t?: string): void } | null = null;
  let barWhy: HTMLElement | null = null;
  let stepsEl: HTMLElement | null = null;

  const layout = (): void => {
    const t = THICKS[ti]!;
    const r = RISES[hi]!;
    lblArch.position.set(0, HP + r + TH + 0.1, zf);
    lblPier.position.set(-(A + t / 2) - 0.02, HP * 0.55, zf);
    const lx = Math.min(A + t + 0.45, 1.5);
    lblThrust.position.set(lx, HP + 0.1, zf);
    lblResist.position.set(lx, HP * 0.3 - 0.12, zf);
    const T = THR[hi]!;
    const Rr = RES[ti]!;
    const lt = 0.1 + T * 0.017;
    const lr = 0.1 + Rr * 0.012;
    for (const side of [1, -1] as const) {
      const k = side > 0 ? 0 : 1;
      // 아치가 받침을 미는 힘: 아치 발에서 바깥으로(받침 윗부분 앞면)
      thrustA[k]!.set(v3(side * (A - 0.1), HP - 0.1, zf), v3(side * (A - 0.1 + lt), HP - 0.1, zf));
      // 받침이 버티는 힘: 받침 바깥에서 안으로(받침 아랫부분 앞면)
      resistA[k]!.set(v3(side * (A + t + lr), HP * 0.3, zf), v3(side * (A + t - 0.04), HP * 0.3, zf));
    }
  };
  const paint = (): void => {
    const T = THR[hi]!;
    const Rr = RES[ti]!;
    barT?.set(T / 22, String(T));
    barR?.set(Rr / 22, String(Rr));
    if (barWhy) barWhy.textContent = lab.easy ? D.exp.barWhy : '';
    if (stepsEl) stepsEl.textContent = fill(D.exp.steps, { 수: held.filter(Boolean).length });
    const vis = active;
    for (const a of [...thrustA, ...resistA]) a.visible = vis;
    lblThrust.visible = vis;
    lblResist.visible = vis;
  };
  const evalNow = (announce: boolean): void => {
    const ok = RES[ti]! >= THR[hi]!;
    spreadTo = ok ? 0 : 0.045 + 0.05 * Math.min(1, (THR[hi]! - RES[ti]!) / THR[hi]!);
    if (ok) held[hi] = true;
    layout();
    paint();
    if (!announce || !lab.res) return;
    if (ok) {
      if (held.every(Boolean)) lab.res.set('ok', D.exp.success);
      else lab.res.set('info', D.exp.held);
    } else {
      if (lab.easy) lab.res.set('bad', D.exp.failThin);
      else {
        lab.res.set('bad', D.exp.failNote);
        lab.askOnce('thin', D.exp.askThin, D.exp.failThin);
      }
    }
  };
  const reset = (): void => {
    demo = -1;
    hi = 1;
    ti = 2;
    held = [false, false, false];
    spread = spreadTo = 0;
    placeHalves();
    heightSeg?.set(1);
    thickS?.set(2);
    lab.res?.set('', '');
    layout();
    paint();
  };
  const setHeight = (i: number): void => {
    hi = i;
    placeHalves();
    heightSeg?.set(i);
  };
  const setThick = (i: number): void => {
    ti = i;
    placeHalves();
    thickS?.set(i);
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 3.1, 1.3),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      reset();
      lab.top(p, D.exp, () => {
        held = [false, false, false];
        evalNow(false);
        lab.res?.set('', '');
      });
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'ar-sec', D.exp.height));
      heightSeg = p.choices(D.exp.heights, (i) => {
        demo = -1;
        setHeight(i);
        evalNow(true);
      }, 1);
      thickS = p.slider({
        label: D.exp.thick,
        min: 0,
        max: 4,
        value: 2,
        ends: [D.exp.thickEnds[0]!, D.exp.thickEnds[1]!],
        format: (v) => `${v + 1} / 5`,
        onInput: (v) => {
          demo = -1;
          setThick(v);
          evalNow(true);
        }
      });
      barT = p.meter(D.exp.barThrust);
      barR = p.meter(D.exp.barResist);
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
      evalNow(false);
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
      thickS = null;
      heightSeg = null;
      barT = barR = null;
      barWhy = stepsEl = null;
      hi = 1;
      ti = 2;
      held = [false, false, false];
      spread = spreadTo = 0;
      placeHalves();
      layout();
      paint();
    }
  });
  layout();
  paint();

  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: STATIONS[D.id].verb, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: B_COLOR });

  return {
    update(dt, t) {
      if (demo >= 0) {
        demo += dt;
        const steps: [number, number, number][] = [
          [0.2, 0, 0],
          [2.4, 0, 4],
          [4.6, 1, 1],
          [6.8, 1, 3],
          [9.0, 2, 1],
          [11.2, 2, 2]
        ];
        const cur = steps.filter((st) => demo >= st[0]);
        const last = cur[cur.length - 1];
        if (last && (hi !== last[1] || ti !== last[2])) {
          setHeight(last[1]);
          setThick(last[2]);
          evalNow(true);
        }
        if (demo > 13.5) demo = -1;
      }
      spread = ease(spread, spreadTo, dt, 5);
      halves.forEach((m, k) => (m.rotation.z = -(k === 0 ? 1 : -1) * spread));
      void t;
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
