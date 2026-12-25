// sky-glider 「글라이더, 날개로 미끄러져요」 — 받침 위 출발 언덕(왼쪽 벼랑)과 땅 눈금자, 언덕에서 미끄러져 내려오는 글라이더(천 날개 · 나무 뼈대 · 꼬리 · 매달린 몸) 모형.
// 체험: 「몸무게 자리」 손잡이로 몸무게를 앞뒤로 옮긴다 → 날개가 바람을 맞는 각(받음각)이 바뀐다(몸무게가 양력이 걸리는 자리보다 뒤면 머리가 들려 각이 커지고, 앞이면 숙어 작아진다).
//   「날리기」를 누르면 받음각에 따라 미끄러지는 거리가 정해진다(체험용 계산: 받음각 α = 7 + 3 × 자리, 높이 20 m, 양력·항력 계수는 ★ 날개 바람 시험의 wing/sim.ts, 몸·뼈대 항력을 더해 활공비에 0.45 를 곱함).
//   실패 까닭: 너무 앞(받음각이 작아 양력이 모자라 곧장 내려옴) / 너무 뒤(받음각이 15도를 넘어 실속 — 더 뜨지 못하고 내려옴) / 목표에 못 미침.
//   쉬움은 받음각이 숫자로 보이고 목표 100 m, 보통은 숫자 없이 목표 130 m 를 스스로 찾는다. 「시범 보기」는 앞 → 뒤 → 알맞게 세 번 날리고 성공 글로 끝난다.
// 높이를 거리보다 크게 그렸다(눈금 한 칸 = 거리 0.0125 m / 높이 0.032 m)는 것은 창에 밝힌다.
// 그리기: 언덕·눈금자는 정적 묶음, 글라이더(천·나무·몸·머리)·흐름선(선·점)·화살표 둘·표지 둘만 움직인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow, el, resultLine, levelRow, infoInto, light, boxPlinth, rod, slotView, tagSheet, B_COLOR, LIFT as LIFT_C, WEIGHT } from '../common';
import { GLIDER, STATIONS, UI, STALL_NOTE, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { cl, cd, traceAll, STALL } from '../wing/sim';
import { bake, clothWing, FlowViz } from './kit';

const G = GLIDER;
const E = G.exp;
const D2R = Math.PI / 180;
const H_REAL = 20; // 출발 언덕 높이(m, 체험용)
const SX = 0.0145; // 거리 1 m 당 모형 길이
const GS = 1.5; // 글라이더 모형 크기 배율
const RZ = 0.95; // 눈금자(받침 앞쪽 가장자리) z
const HM = 0.64; // 언덕 높이(모형)
const X0 = -1.0; // 출발 자리(벼랑 끝)
const FOOT = 0.46 * 1.5; // 땅에 닿을 때 날개 가운데 높이(몸 길이만큼)
const SEEDS = [-1.7, -1.2, -0.75, -0.4, -0.12, 0.12, 0.4, 0.75, 1.3, 1.9];

/** 몸무게 자리 v(칸, −4 앞 ~ +4 뒤) → 받음각(도) */
export const alphaOf = (v: number): number => 7 + 3 * v;
/** 받음각 → 활공비(체험용) */
export function glideRatio(a: number): number {
  const c = cl('cam', a);
  const d = cd('cam', a);
  return Math.max(0, (0.45 * c) / d);
}
/** 받음각 → 날아간 거리(m) */
export const distOf = (a: number): number => Math.max(12, Math.round(H_REAL * glideRatio(a)));

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = 0.8;
  boxPlinth(c, x, z, 1.4, 1.05, top, true, c.M.glowB);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];

  // ───── 정적: 언덕 · 땅 눈금자 ─────
  const stat = new THREE.Group();
  stat.position.set(x, top, z);
  stat.rotation.y = s.yaw;
  c.statics.add(stat);
  const hillSh = new THREE.Shape([new THREE.Vector2(-1.4, 0), new THREE.Vector2(-1.4, 0.12), new THREE.Vector2(-1.22, HM), new THREE.Vector2(-0.98, HM), new THREE.Vector2(-0.98, 0)]);
  const hill = new THREE.Mesh(new THREE.ExtrudeGeometry(hillSh, { depth: 1.5, bevelEnabled: false }), M.green);
  hill.position.z = -0.75;
  stat.add(hill);
  // 벼랑 끝 나무 발판
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.6), M.wood);
  edge.position.set(-1.1, HM + 0.012, 0);
  stat.add(edge);
  // 땅(아스팔트 띠) 위에 눈금자: 흰 띠 + 25 m 마다 눈금
  const gLen = 150 * SX + 0.5;
  const ground = new THREE.Mesh(new THREE.BoxGeometry(gLen, 0.01, 1.4), M.asphalt);
  ground.position.set(X0 + gLen / 2 - 0.0, 0.005, 0.1);
  stat.add(ground);
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(150 * SX, 0.006, 0.05), M.white);
  ruler.position.set(X0 + 75 * SX, 0.012, RZ);
  stat.add(ruler);
  for (let d = 0; d <= 150; d += 25) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.01, d % 50 === 0 ? 0.2 : 0.12), M.white);
    t.position.set(X0 + d * SX, 0.016, RZ - 0.05);
    stat.add(t);
  }
  // 이름표(정적)
  tags.add(G.title, W(0.1, top + 1.95, 0.1), { yaw: s.yaw, color: B_COLOR });
  tags.add(G.labels.hill, W(-1.18, top + HM + 0.12, 0.8), { yaw: s.yaw, color: B_COLOR });
  for (const d of [50, 100, 150]) tags.add(`${d} m`, W(X0 + d * SX, top + 0.17, RZ), { yaw: s.yaw, color: B_COLOR });
  light(c, [x + fx * 2.1 + 0.8 * fz, 5.2, z + fz * 2.1 - 0.8 * fx], [x, top + 0.5, z], { intensity: 180, angle: 0.5 });

  // ───── 움직이는 묶음 ─────
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  // 글라이더: pathG(날아가는 길 방향) → wingG(받음각만큼 머리를 든 날개 · 몸) + 흐름선(길 방향 틀)
  const glider = new THREE.Group();
  glider.scale.setScalar(GS);
  root.add(glider);
  const pathG = new THREE.Group();
  glider.add(pathG);
  const wingG = new THREE.Group();
  pathG.add(wingG);
  const cloth = new THREE.Group();
  const CH = 0.36;
  const HS = 0.56;
  for (const sg of [-1, 1]) {
    // 반쪽 날개: 뿌리(가운데)에서 끝으로 갈수록 위로 휜다(위로 들린 날개 끝)
    const half = new THREE.Group();
    half.rotation.x = -sg * 0.13;
    const w = new THREE.Mesh(clothWing(CH, HS, 0.03, 6, 2, 0.45, sg), M.cloth);
    w.position.set(0, 0, sg * HS * 0.5);
    half.add(w);
    // 앞 뼈대(나무)와 갈비뼈(앞뒤로 긴 나무 막대)
    half.add(rod([0.17, 0.014, 0], [0.04, 0.014, sg * HS], 0.009, M.wood, 6));
    for (const rz of [0.14, 0.28, 0.42, 0.54]) {
      const tt = rz / HS;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(CH * 0.96 * (1 - 0.45 * tt), 0.006, 0.008), M.wood);
      rib.position.set(-0.45 * 0.35 * CH * tt, 0.03 * Math.sin(Math.PI * 0.55) + 0.004, sg * rz);
      half.add(rib);
    }
    cloth.add(half);
  }
  // 꼬리 뼈대 · 가로 꼬리 · 세로 꼬리
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 6), M.wood);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-0.38, 0.02, 0);
  cloth.add(boom);
  const tail = new THREE.Mesh(clothWing(0.14, 0.34, 0.006, 2), M.cloth);
  tail.position.set(-0.6, 0.02, 0);
  cloth.add(tail);
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.12), M.cloth);
  fin.position.set(-0.6, 0.08, 0);
  cloth.add(fin);
  // 날개 가운데 틀(나무 막대 둘)과 몸 매다는 줄
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), M.wood);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.1, -0.04, 0);
  cloth.add(bar);
  wingG.add(cloth);
  // 몸(매달린 사람): 머리·몸통·다리·팔. 몸무게 자리에 따라 앞뒤로 옮긴다
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.19, 0.12), M.blue);
  torso.position.set(0, -0.2, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), M.white);
  head.position.set(0.0, -0.065, 0);
  body.add(torso, head);
  for (const sg of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.05), M.blue);
    leg.position.set(0, -0.4, sg * 0.032);
    body.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 6), M.blue);
    arm.position.set(0.04, -0.13, sg * 0.1);
    arm.rotation.x = -sg * 0.55;
    arm.rotation.z = -0.35;
    body.add(arm);
  }
  wingG.add(body);
  bake(cloth);
  bake(body);
  // 이름표(글라이더와 함께 움직이는 한 판)
  const lbl = tagSheet(
    [
      { text: G.labels.wing, pos: [0.26, 0.2, 0.3], color: B_COLOR },
      { text: G.labels.body, pos: [-0.24, -0.38, 0.3], color: B_COLOR }
    ],
    0.065
  );
  glider.add(lbl);
  // 흐름선(길 방향 틀: 바람은 글라이더 뒤쪽 −x 로 흐른다)
  const flow = new FlowViz(0.0);
  pathG.add(flow.group);
  // 힘 화살표(양력: 길에 수직 위 / 무게: 곧장 아래)
  const upA = new Arrow(LIFT_C, 0.011, 0.07);
  const dnA = new Arrow(WEIGHT, 0.011, 0.07);
  pathG.add(upA.group);
  glider.add(dnA.group);
  // 표지: 목표선(노랑), 닿은 자리(주황 뿔)
  const goalM = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.2), M.yellow);
  goalM.position.set(0, 0.025, RZ);
  root.add(goalM);
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), M.clothRed);
  pin.rotation.x = Math.PI;
  pin.position.set(0, 0.12, RZ);
  pin.visible = false;
  root.add(pin);

  // ───── 상태 ─────
  // 체험 밖에서는 흐름선·힘 화살표를 그리지 않는다(그리기 횟수 절약, 멀리서는 보이지 않는 가는 줄)
  let active = false;
  type Phase = 'idle' | 'fly' | 'done';
  let easy = true;
  let v = 0;
  let phase: Phase = 'idle';
  let t = 0;
  let T = 4;
  let aNow = alphaOf(0);
  let dist = 0;
  let judged = false;
  let demo = -1;
  let demoStep = 0;
  let lastKey = '';
  let slider: { set(val: number): void } | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let distEl: HTMLElement | null = null;
  let liveEl: HTMLElement | null = null;
  let tip: HTMLElement | null = null;
  let flyBtn: HTMLButtonElement | null = null;
  const goal = (): number => (easy ? 100 : 130);
  const startPose = (): { sx: number; sy: number } => ({ sx: X0, sy: HM + FOOT + 0.01 });
  const slopeOf = (D: number): number => Math.min(70 * D2R, Math.atan2(HM, Math.max(0.14, D * SX)));

  const redraw = (): void => {
    const a = aNow;
    const key = `${a.toFixed(2)}`;
    if (key === lastKey) return;
    lastKey = key;
    const aa = Math.min(a, STALL);
    const cc = cl('cam', aa);
    const r = traceAll({ shape: 'cam', alphaDeg: aa, seeds: SEEDS, x0: -4.5, x1: 4.5, downwash: 0.075, cl: cc });
    const k = CH / 4.04;
    flow.set({ lines: r.lines, k, mirror: true, extend: [0.62, -0.62], stall: a > STALL ? 1 : 0 });
    flow.paintStall(a > STALL ? 1 : 0);
  };
  const poseAt = (s01: number): void => {
    const a = aNow;
    const D = dist || distOf(a);
    const { sx, sy } = startPose();
    const dx = D * SX;
    const dy = sy - FOOT - 0.01;
    glider.position.set(sx + dx * s01, sy - dy * s01, 0);
    // 길 기울기: 출발할 때(벼랑 위에 선 자세)와 땅에 닿을 때(발을 딛고 내려선 자세)는 수평으로 돌아온다 — 몸이 늘 날개 아래에 매달려 보이게
    const ease = (k: number): number => k * k * (3 - 2 * k);
    const land = ease(Math.min(1, Math.max(0, (s01 - 0.86) / 0.14)));
    const go = ease(Math.min(1, s01 / 0.08));
    const gam = slopeOf(D) * go * (1 - land);
    pathG.rotation.z = -gam;
    const stalled = a > STALL;
    const wob = stalled && phase === 'fly' ? Math.sin(t * 8) * 0.12 : 0;
    wingG.rotation.z = a * D2R + wob;
    body.position.x = -v * 0.034;
    // 힘 화살표
    const lift = 0.3;
    upA.group.position.set(0, 0.02, 0.14);
    upA.set(lift * (stalled ? 0.45 : 1), new THREE.Vector3(0, 1, 0));
    const inv = pathG.quaternion.clone().invert();
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(inv);
    dnA.group.visible = true;
    // 무게 화살표는 몸(무게 중심) 자리에서 곧장 아래
    const cgLocal = new THREE.Vector3(-v * 0.034, -0.2, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), a * D2R).applyAxisAngle(new THREE.Vector3(0, 0, 1), -gam);
    dnA.group.position.copy(cgLocal).setZ(0.14);
    dnA.set(0.3, new THREE.Vector3(0, -1, 0));
    void down;
    // 이름표는 늘 똑바로(글라이더 묶음은 기울지 않는다)
    lbl.position.set(0, 0, 0);
    lbl.rotation.z = 0;
  };
  const reset = (): void => {
    phase = 'idle';
    t = 0;
    judged = false;
    dist = 0;
    demo = -1;
    pin.visible = false;
    res?.set('', '');
    if (tip) tip.textContent = '';
    if (distEl) distEl.textContent = '';
    aNow = alphaOf(v);
    lastKey = '';
    redraw();
    poseAt(0);
  };
  const launch = (): void => {
    aNow = alphaOf(v);
    dist = distOf(aNow);
    T = 2.6 + dist * 0.016;
    t = 0;
    phase = 'fly';
    judged = false;
    pin.visible = false;
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const judge = (): void => {
    judged = true;
    const a = aNow;
    pin.visible = true;
    pin.position.x = X0 + dist * SX;
    if (distEl) distEl.textContent = fill(E.dist, { 수: dist });
    if (a > STALL) res?.set('bad', E.failBack);
    else if (dist >= goal()) res?.set('ok', E.success);
    else if (a < 1) res?.set('bad', E.failFront);
    else res?.set('bad', E.failShort);
  };

  const exp = new Exp({
    title: G.title,
    line: G.line,
    desc: G.desc,
    // 출발 자리(벼랑, 왼쪽)의 글라이더가 잘리지 않게 시점을 왼쪽으로 조금 옮긴다
    view: ((vw) => {
      const ox = -0.3 * fz;
      const oz = 0.3 * fx;
      return { pos: [vw.pos[0] + ox, vw.pos[1], vw.pos[2] + oz] as [number, number, number], target: [vw.target[0] + ox, top + 0.6, vw.target[2] + oz] as [number, number, number] };
    })(slotView(s, top, 3.7, 1.7)),
    orbit: [1.6, 6.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        goalM.position.x = X0 + goal() * SX;
        reset();
      });
      p.text(E.how);
      slider = p.slider({
        label: E.cg,
        min: -4,
        max: 4,
        step: 0.5,
        value: 0,
        ends: [E.front, E.back],
        format: (val) => (val === 0 ? E.mid : val < 0 ? fill(E.frontN, { 수: -val }) : fill(E.backN, { 수: val })),
        onInput: (val) => {
          v = val;
          if (phase !== 'idle') reset();
          else {
            aNow = alphaOf(v);
            lastKey = '';
            redraw();
            poseAt(0);
          }
          demo = -1;
        }
      });
      flyBtn = p.button(E.fly, () => {
        demo = -1;
        launch();
      }, true);
      liveEl = el('p', 'sk-live');
      p.body.appendChild(liveEl);
      distEl = el('div', 'sk-count');
      p.body.appendChild(distEl);
      p.body.appendChild(el('p', 'mk-exp-note', fill(E.goalText, { 수: 100 })));
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'sk-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        demo = 0;
        demoStep = 0;
        if (tip) tip.textContent = E.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        v = 0;
        slider?.set(0);
        reset();
      });
      row.append(dm, again);
      p.body.appendChild(row);
      p.text(E.see);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('calc'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      p.body.appendChild(el('p', 'mk-exp-note', STALL_NOTE));
      p.body.appendChild(el('p', 'mk-exp-note', E.scaleNote));
      goalM.position.x = X0 + goal() * SX;
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[G.id], B_COLOR),
    update: () => {},
    exit: () => {
      demo = -1;
      active = false;
    }
  });
  c.kit.station({ id: G.id, title: G.title, pos: [x + fx * 1.25, z + fz * 1.25], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.9, verb: UI.look, experience: exp, desc: G.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyGlider = {
      state: () => ({ easy, v, alpha: aNow, phase, dist, goal: goal(), res: res?.kind() ?? '', text: res?.el.textContent ?? '' })
    };
  }
  // 처음에도 모형이 서 있도록
  aNow = alphaOf(0);
  redraw();
  poseAt(0);
  goalM.position.x = X0 + goal() * SX;

  return {
    update(dt) {
      // 시범: 앞 → 뒤 → 알맞게
      if (demo >= 0) {
        demo += dt;
        const seq = [-4, 4, 0];
        if (phase === 'idle' && demo > 0.5 + demoStep * 0.2 && demoStep < 3) {
          v = seq[demoStep]!;
          slider?.set(v);
          aNow = alphaOf(v);
          lastKey = '';
          redraw();
          poseAt(0);
          launch();
          demoStep++;
          demo = 0.4;
        } else if (phase === 'done' && demoStep < 3 && demo > 1.6) {
          phase = 'idle';
          t = 0;
          res?.set('', '');
          pin.visible = false;
          demo = 0;
        } else if (phase === 'done' && demoStep >= 3) demo = -1;
      }
      if (phase === 'fly') {
        t += dt;
        const u = Math.min(1, t / T);
        const e = u * (2 - u) * 0.4 + u * 0.6;
        poseAt(e);
        if (u >= 1) {
          phase = 'done';
          if (!judged) judge();
        }
      }
      if (liveEl) liveEl.textContent = easy ? fill(E.liveAlpha, { 도: Math.round(aNow) }) : '';
      flow.group.visible = upA.group.visible = dnA.group.visible = active;
      if (active) flow.update(dt);
      void flyBtn;
    },
    dispose() {
      exp.exit();
      flow.dispose();
    }
  };
}
