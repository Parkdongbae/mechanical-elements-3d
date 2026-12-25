// steel-crane 「타워 크레인의 균형」 — 네모 받침 위 기초에 선 격자 기둥(마스트), 오른쪽으로 뻗은 앞팔(지브)과 왼쪽 뒷팔(카운터 지브),
// 뒷팔의 균형추·감는 기계, 앞팔을 오가는 수레에서 내려온 줄과 짐(단순하게 그린 모형). 크레인은 돌지 않고 자리(r 2.6) 안에 있으며 꼭대기는 천장 보 아래.
// 체험: 짐 무게(1~5톤)·작업 반지름(10~50 m)·균형추 자리(뒷팔 끝·가운데·앞팔 쪽)를 정하고 「들어 올리기」. 모두 체험용 숫자(초안).
//   넘어지려는 힘 = 팔 몫(30) + 짐의 무게 × 기둥에서의 거리(B2-187 끌어낸 원리), 균형추가 맞서는 힘 = 뒷팔 끝 150 · 가운데 95(체험용).
//   균형추를 앞팔 쪽에 두면 맞서지 못하고 오히려 넘어지려는 힘에 더해져요(B2-185). 넘어지는 장면 없이 경고와 기울 듯한 흔들림까지.
// 실패 셋: 무겁고 멀리 · 균형추를 앞팔 쪽으로 · 「가벼우면 아무 데나」 고르기.
// 그리기 호출(체험 밖): 기둥 1 + 팔 1 + 운전실 1 + 감는 기계 1 + 균형추 1 + 수레·갈고리 2 + 줄 1 + 짐 1 + 움직이는 이름표 3 = 12.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, btn, el, infoInto, light, plinthFor, photoStand, tag, disposeTree, forceLegend, ease, clamp01, smooth, C_COLOR, PUSH, OK_GREEN } from '../common';
import { STATIONS, UI, C_EXP, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { SMALL, Lab, addRow, addStat, boxG, localGroup, mergeGeos, rodG, segK, v3, worldOf, type Pt } from './kit';

const D = C_EXP.crane;
const T = STATIONS['steel-crane'];
const L = T.labels!;

/** 기둥 자리 x(받침 가운데 기준) · 앞팔 높이 · 기둥 반 폭 · 앞팔 끝 · 뒷팔 끝(기둥 기준) · 작업 반지름 1 m 당 모형 길이 */
const MX = -0.95;
const MH = 2.3;
const MW = 0.07;
const JIB = 2.25;
const CJ = -1.1;
const K = 0.043;
/** 체험용 숫자: 팔 몫 · 균형추 자리별 맞서는 힘(앞팔 쪽은 오히려 더해짐) · 막대 눈금 끝 */
const ARM = 30;
const COUNTER = [150, 95, -50];
const BAR_MAX = 300;
/** 균형추 자리(기둥 기준 x) */
const CW_X = [-1.0, -0.55, 0.3];
const LIFT = 0.85;

/** 격자 기둥과, 그 위에 얹는 앞팔·뒷팔·꼭대기 탑(떼어 보기에서 따로 든다) */
function craneFrame(): { mast: THREE.BufferGeometry; arms: THREE.BufferGeometry } {
  const list: THREE.BufferGeometry[] = [];
  const r = 0.008;
  // 격자 기둥: 네 모서리 기둥 + 층마다 가로대·빗대
  const step = 0.23;
  const n = Math.round(MH / step);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) list.push(boxG(0.018, MH, 0.018, sx * MW, MH / 2, sz * MW));
  for (let i = 0; i < n; i++) {
    const y0 = i * step;
    const y1 = y0 + step;
    const faces: [Pt, Pt, Pt, Pt][] = [
      [[-MW, y0, MW], [MW, y1, MW], [-MW, y1, MW], [MW, y1, MW]],
      [[MW, y0, -MW], [-MW, y1, -MW], [MW, y1, -MW], [-MW, y1, -MW]],
      [[MW, y0, MW], [MW, y1, -MW], [MW, y1, MW], [MW, y1, -MW]],
      [[-MW, y0, -MW], [-MW, y1, MW], [-MW, y1, -MW], [-MW, y1, MW]]
    ];
    for (const [a, b, c2, d2] of faces) {
      list.push(rodG(a, b, r * 0.8, 4));
      list.push(rodG(c2, d2, r * 0.8, 4));
    }
  }
  const mast = mergeGeos(list.splice(0));
  // 앞팔: 아래 두 줄 + 위 한 줄(세모 단면) + 빗대
  const jy = MH;
  const jt = MH + 0.12;
  list.push(boxG(JIB + MW, 0.016, 0.016, (JIB + MW) / 2 - MW, jy, 0.055), boxG(JIB + MW, 0.016, 0.016, (JIB + MW) / 2 - MW, jy, -0.055));
  list.push(rodG([-MW, jt, 0], [JIB - 0.1, jt, 0], r, 4));
  const js = 0.15;
  for (let xx = -MW; xx < JIB - 0.12; xx += js) {
    for (const sz of [-1, 1]) {
      list.push(rodG([xx, jy, sz * 0.055], [xx + js / 2, jt, 0], r * 0.7, 4));
      list.push(rodG([xx + js / 2, jt, 0], [Math.min(JIB, xx + js), jy, sz * 0.055], r * 0.7, 4));
    }
  }
  list.push(rodG([JIB - 0.1, jt, 0], [JIB, jy, 0.055], r * 0.7, 4), rodG([JIB - 0.1, jt, 0], [JIB, jy, -0.055], r * 0.7, 4));
  // 뒷팔: 두 줄 + 바닥 판
  list.push(boxG(-CJ + MW, 0.02, 0.02, (CJ - MW) / 2 + MW, jy, 0.07), boxG(-CJ + MW, 0.02, 0.02, (CJ - MW) / 2 + MW, jy, -0.07));
  for (let xx = -MW; xx > CJ; xx -= 0.18) list.push(boxG(0.012, 0.012, 0.14, xx, jy, 0));
  // 꼭대기 탑과 버팀줄
  const ay = MH + 0.48;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) list.push(rodG([sx * MW, MH + 0.12, sz * MW], [0, ay, 0], r, 4));
  list.push(rodG([0, ay, 0], [1.35, jt, 0], 0.004, 4), rodG([0, ay, 0], [CJ + 0.08, jy, 0.06], 0.004, 4), rodG([0, ay, 0], [CJ + 0.08, jy, -0.06], 0.004, 4));
  return { mast, arms: mergeGeos(list) };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것: 기초 ──
  addStat(c, s, top, [boxG(0.42, 0.07, 0.42, MX, 0.035, 0)], M.concrete);

  // ── 움직이는 것(기둥 밑을 축으로 흔들릴 수 있게 한 묶음) ──
  const crane = new THREE.Group();
  crane.position.set(MX, 0.07, 0);
  g.add(crane);
  const fg = craneFrame();
  const frame = new THREE.Mesh(fg.mast, M.safety);
  const arms = new THREE.Mesh(fg.arms, M.safety);
  // 운전실(기둥 꼭대기 앞)
  const cab = new THREE.Mesh(boxG(0.12, 0.1, 0.1, MW + 0.06, MH - 0.08, 0.06), M.steelDark);
  const dark = new THREE.Mesh(
    mergeGeos([
      // 감는 기계(뒷팔 위, 줄을 감는 통)
      boxG(0.14, 0.08, 0.12, -0.32, MH + 0.05, 0),
      (() => {
        const d = new THREE.CylinderGeometry(0.035, 0.035, 0.13, 12);
        d.rotateX(Math.PI / 2);
        d.translate(-0.2, MH + 0.05, 0);
        return d;
      })()
    ]),
    M.steelDark
  );
  const cw = new THREE.Mesh(mergeGeos([boxG(0.15, 0.2, 0.13, 0, -0.1, 0), boxG(0.15, 0.012, 0.13, 0, -0.04, 0.0)]), M.concreteDark);
  const trolley = new THREE.Group();
  const trolleyM = new THREE.Mesh(mergeGeos([boxG(0.09, 0.03, 0.13, 0, -0.025, 0)]), M.steelDark);
  trolley.add(trolleyM);
  const hookM = new THREE.Mesh(mergeGeos([boxG(0.05, 0.05, 0.03, 0, 0, 0), rodG([0, -0.025, 0], [0, -0.05, 0], 0.006, 4)]), M.steelDark);
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), M.rope);
  const load = new THREE.Mesh(boxG(1, 1, 1), M.wood);
  crane.add(frame, arms, cab, dark, cw, trolley, hookM, rope, load);
  const tagCw = tag(L.weight!, 0.055, C_COLOR);
  tagCw.position.set(-0.2, -0.1, 0.12);
  cw.add(tagCw);
  const tagRope = tag(L.rope!, 0.055, C_COLOR);
  trolley.add(tagRope);
  const tagLoad = tag(L.load!, 0.055, C_COLOR);
  crane.add(tagLoad);
  // 체험 중에만: 초록 띠 · 무게 화살표 · 경고
  const band = new THREE.Mesh(boxG(1, 0.014, 0.12), M.okGreen);
  const bandTag = tag(D.band, 0.05, OK_GREEN);
  const arLoad = new Arrow3(M.push, 0.014);
  const arCw = new Arrow3(M.push, 0.014);
  const wLoad = tag(D.weight, 0.05, PUSH);
  const wCw = tag(D.weight, 0.05, PUSH);
  const warn = tag(D.warn, 0.07, PUSH);
  warn.position.set(0.6, MH + 0.65, 0.1);
  crane.add(band, bandTag, arLoad.group, arCw.group, wLoad, wCw, warn);
  light(c, W(0.2, 4.8, 2.2), W(0.1, 1.2, 0), { intensity: 120, angle: 0.62 });
  photoStand(c, s, top, { lx: 0.35, lz: -0.6, y: 1.05, width: 0.6 });

  // 이름표(움직이지 않는 것)
  SMALL.bag.add(L.mast!, W(MX + 0.32, 1.1, 0.06), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.jib!, W(MX + 1.25, MH + 0.33, 0.04), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.counter!, W(MX - 0.7, MH + 0.33, 0.06), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.winch!, W(MX - 0.25, MH + 0.21, 0.09), { yaw: s.yaw, color: C_COLOR });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let li = 2;
  let R = 20;
  let ci = 0;
  let lifted = false;
  let liftY = 0;
  let liftTo = 0;
  let wob = 0;
  let demo = -1;
  let okLift = false;
  /** 떼어 보기 0~1: 균형추 → 감는 기계 → 앞팔과 뒷팔 */
  let explode = 0;
  let explodeS: { set(v: number): void } | null = null;
  let segLoad: { set(i: number): void } | null = null;
  let segCw: { set(i: number): void } | null = null;
  let radS: { set(v: number): void } | null = null;
  let barTip: { set(k: number, t?: string): void } | null = null;
  let barCw: { set(k: number, t?: string): void } | null = null;
  let stateEl: HTMLElement | null = null;
  let ropeKey = '';

  const tons = (): number => li + 1;
  const tipF = (): number => ARM + tons() * R + Math.max(0, -COUNTER[ci]!);
  const cwF = (): number => Math.max(0, COUNTER[ci]!);
  const safe = (): boolean => ci !== 2 && tipF() <= cwF();

  const paint = (): void => {
    const vis = active;
    const tx = R * K;
    trolley.position.set(tx, MH - 0.008, 0);
    tagRope.position.set(0.13, -0.12, 0.06);
    const sz = 0.1 + tons() * 0.016;
    const lh = sz * 0.8;
    const ly = -0.07 + lh / 2 + liftY;
    load.scale.set(sz, lh, sz);
    load.position.set(tx, ly, 0);
    const hy = ly + lh / 2 + 0.05;
    hookM.position.set(tx, hy, 0);
    tagLoad.position.set(tx - sz / 2 - 0.07, ly, sz / 2 + 0.02);
    const key = `${tx.toFixed(4)}|${hy.toFixed(4)}`;
    if (key !== ropeKey) {
      ropeKey = key;
      rope.geometry.dispose();
      rope.geometry = mergeGeos([rodG([tx - 0.012, MH - 0.04, 0], [tx - 0.012, hy + 0.02, 0], 0.003, 4), rodG([tx + 0.012, MH - 0.04, 0], [tx + 0.012, hy + 0.02, 0], 0.003, 4)]);
    }
    // 떼어 보기: 균형추는 아래 앞으로, 감는 기계는 앞으로, 두 팔은 위로. 짐과 줄은 떼는 동안 치워 둔다
    const e1 = smooth(0, 0.34, explode);
    const e2 = smooth(0.33, 0.67, explode);
    const e3 = smooth(0.66, 1, explode);
    cw.position.set(CW_X[ci]!, MH - 0.012 - e1 * 0.22, e1 * 0.3);
    dark.position.set(0, -e2 * 0.1, e2 * 0.34);
    arms.position.y = e3 * 0.2;
    trolley.visible = hookM.visible = rope.visible = load.visible = tagLoad.visible = explode < 0.01;
    // 초록 띠: 기둥에서 안전한 거리까지(쉬움, 균형추가 뒷팔에 있을 때)
    const safeR = ci === 2 ? 0 : Math.min(50, (cwF() - ARM) / tons());
    const bandOn = vis && lab.easy && safeR >= 10 && explode < 0.01;
    band.visible = bandTag.visible = bandOn;
    if (bandOn) {
      const bx0 = 0.1;
      const bx1 = safeR * K;
      band.scale.set(bx1 - bx0, 1, 1);
      band.position.set((bx0 + bx1) / 2, MH - 0.05, 0);
      bandTag.position.set((bx0 + bx1) / 2, MH - 0.13, 0.08);
    }
    arLoad.visible = arCw.visible = wLoad.visible = wCw.visible = vis && explode < 0.01;
    // 짐이 바닥에 놓여 있을 때는 화살표가 전시대에 박히지 않게 머리를 바닥 위에 둔다
    const tip = Math.max(ly - 0.16, -0.05);
    arLoad.set(v3(tx + sz / 2 + 0.05, tip + 0.26, 0.05), v3(tx + sz / 2 + 0.05, tip, 0.05));
    wLoad.position.set(tx + sz / 2 + 0.18, tip + 0.1, 0.07);
    const cwx = CW_X[ci]!;
    arCw.set(v3(cwx, MH - 0.24, 0.1), v3(cwx, MH - 0.5, 0.1));
    wCw.position.set(cwx + 0.15, MH - 0.42, 0.11);
    warn.visible = vis && wob > 0.05;
    barTip?.set(tipF() / BAR_MAX, `${tons()}톤 × ${R} m`);
    barCw?.set(cwF() / BAR_MAX);
    if (stateEl) stateEl.textContent = safe() ? D.stateOk : D.stateBad;
  };

  const lower = (): void => {
    lifted = false;
    liftTo = 0;
  };

  const lift = (): void => {
    if (lifted) return;
    // 떼어 놓은 부품을 먼저 붙인다
    explode = 0;
    explodeS?.set(0);
    if (!safe()) {
      wob = 1;
      liftTo = 0.03;
      okLift = false;
      lab.res?.set('bad', ci === 2 ? D.failFront : D.failFar);
      return;
    }
    lifted = true;
    okLift = true;
    liftTo = LIFT;
    lab.res?.set('info', D.lifted);
  };

  const changed = (): void => {
    if (lifted) lower();
    wob = 0;
    liftTo = 0;
    lab.res?.set('', '');
    paint();
  };

  const setR = (v: number): void => {
    R = v;
    radS?.set(v);
    changed();
  };

  const reset = (): void => {
    demo = -1;
    li = 2;
    R = 20;
    ci = 0;
    lifted = false;
    liftY = liftTo = 0;
    wob = 0;
    okLift = false;
    explode = 0;
    explodeS?.set(0);
    segLoad?.set(li);
    segCw?.set(ci);
    radS?.set(R);
    lab.res?.set('', '');
    lab.clearIdea();
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [x + fx * 4.9, top + 2.0, z + fz * 4.9], target: [x, top + 1.3, z] },
    orbit: [1.6, 7.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      reset();
      lab.top(p, D, () => paint());
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'sl-sec', D.load));
      const sl = p.choices(D.loads, (i) => {
        demo = -1;
        li = i;
        changed();
      }, li);
      segK(sl, 'load');
      segLoad = sl;
      radS = p.slider({
        label: D.radius,
        min: 10,
        max: 50,
        step: 5,
        value: R,
        ends: D.radiusEnds,
        format: (v) => fill(D.radiusFmt, { 수: v }),
        onInput: (v) => {
          demo = -1;
          R = v;
          changed();
        }
      });
      p.body.appendChild(el('div', 'sl-sec', D.counter));
      const sc = p.choices(D.counters, (i) => {
        demo = -1;
        ci = i;
        changed();
      }, ci);
      segK(sc, 'cw');
      segCw = sc;
      barTip = p.meter(D.barTip);
      barCw = p.meter(D.barCounter);
      stateEl = el('p', 'sl-state');
      p.body.appendChild(stateEl);
      addRow(
        p,
        btn(D.lift, 'lift', () => {
          demo = -1;
          lift();
        }),
        btn(D.lower, 'lower', () => {
          demo = -1;
          lower();
          wob = 0;
          lab.res?.set('info', D.lowered);
        })
      );
      explodeS = p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        value: 0,
        ends: UI.explodeEnds,
        format: (v) => `${v}%`,
        onInput: (v) => {
          demo = -1;
          if (lifted) {
            lower();
            lab.res?.set('', '');
          }
          explode = v / 100;
          paint();
        }
      });
      lab.idea(p, D.ideaQ, D.ideas, (i) => {
        const good = i === D.ideaRight;
        lab.markIdea(i, good);
        lab.res?.set(good ? 'info' : 'bad', good ? D.ideaOk : D.failIdea);
      });
      lab.bottom(
        p,
        () => {
          reset();
          demo = 0;
        },
        reset
      );
      paint();
    },
    after: (_x, p) => {
      const nn = el('p', 'mk-exp-note');
      nn.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'), ' ', D.noteRule);
      p.body.appendChild(nn);
      infoInto(p, T, C_COLOR);
    },
    exit: () => {
      active = false;
      lab.exit();
      segLoad = segCw = null;
      radS = explodeS = null;
      barTip = barCw = null;
      stateEl = null;
      reset();
    }
  });

  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.5, verb: T.verb, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(T.part!, W(0, -0.4, 0.815), { yaw: s.yaw, color: C_COLOR });
  paint();

  return {
    update(dt, t) {
      if (demo >= 0) {
        const d0 = demo;
        demo += dt;
        const at = (q: number): boolean => d0 < q && demo >= q;
        if (at(0.3)) setR(15);
        if (at(0.9)) lift();
        if (at(3.6)) setR(45);
        if (at(4.6)) lift();
        if (at(7.6)) setR(15);
        if (at(8.2)) lift();
        if (demo > 11) demo = -1;
      }
      const ly0 = liftY;
      liftY = ease(liftY, liftTo, dt, lifted ? 1.6 : 4);
      if (Math.abs(liftY - liftTo) < 1e-3) liftY = liftTo;
      if (lifted && okLift && ly0 < LIFT - 0.01 && liftY >= LIFT - 0.01) lab.res?.set('ok', D.success);
      if (wob > 0) {
        wob = Math.max(0, wob - dt * 0.4);
        if (wob < 0.6) liftTo = 0;
      }
      crane.rotation.z = -Math.abs(Math.sin(t * 7)) * 0.018 * clamp01(wob * 1.4);
      if (active || Math.abs(liftY - ly0) > 1e-5) paint();
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
