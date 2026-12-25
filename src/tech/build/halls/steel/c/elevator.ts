// steel-elevator 「줄이 끊어져도 멈추는 승강대」 — 네모 받침 위에 양옆 기둥(안쪽 면에 톱니 막대)·윗보·감는 통, 그 사이를 오르내리는 승강대(짐 상자만 실은 작은 시험 모형).
// 안전 장치(단순하게 그린 모형 — J-07): 승강대 위 가로대 양쪽에 용수철과 걸쇠. 줄이 팽팽하면 줄에 이은 고리가 걸쇠를 안으로 당겨 용수철이 눌리고
//   걸쇠는 톱니에서 떨어져 있다. 줄이 끊어지면 눌려 있던 용수철이 펴지며 걸쇠를 톱니 쪽으로 밀어, 바로 아래 톱니 위에 걸려 멈춘다(몇 cm — 자 눈금은 체험용).
// 실패 다섯: 장치 없음(맨 아래까지 멈추지 못하고 내려가요 — 부서지는 장면 없음) · 바깥쪽 자리(줄이 팽팽해도 걸쇠가 끼어 못 올라감) · 한쪽 톱니(기울어 멈춤) ·
//   안쪽 자리(걸쇠가 닿지 않음) · 「용수철이 눌려 멈춘다」 고르기. (B2-164, B2-165, B2-166, J-07, 판정 steel-elevator)
// 그리기 호출(체험 밖): 승강대 몸 1 + 짐 상자 1 + 걸쇠·고리 1 + 용수철 2 + 줄 1 + 톱니 막대 2 + 승강대 이름표 2 = 10. 화살표·안내 띠·출발 표시는 체험 중에만.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, Board, btn, el, infoInto, light, plinthFor, tag, tagSheet, disposeTree, forceLegend, ease, smooth, lerp, C_COLOR, PUSH, PULL_TEXT, SAFETY } from '../common';
import { STATIONS, UI, FORCE, C_EXP, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { SMALL, Lab, addRow, addStat, boxG, coilG, localGroup, mergeGeos, polyG, rodG, segK, v3, worldOf } from './kit';

const D = C_EXP.elev;
const T = STATIONS['steel-elevator'];
const L = T.labels!;

/** 기둥 가운데 x · 기둥 굵기 · 기둥 높이 · 기둥 안쪽 면 x · 톱니 끝 x · 톱니 간격 · 첫 톱니 아래 */
const PX = 0.42;
const PW = 0.06;
const PH = 2.0;
const FACE = PX - PW / 2;
const TIP = 0.355;
const PITCH = 0.05;
const Y0 = 0.15;
const NT = 36;
/** 승강대: 반 폭 · 반 깊이 · 가로대 높이 · 걸쇠 높이 · 걸쇠 길이 */
const CW = 0.31;
const CD = 0.18;
const CH = 0.45;
const MY = CH + 0.028;
const PL = 0.07;
/** 승강대 바닥 높이 범위(받침 윗면 위) */
const Y_MIN = 0.07;
const Y_MAX = 1.05;
/** 줄이 감기는 통의 앞 가장자리 높이 */
const ROPE_TOP = 1.92;
/** 걸쇠 자리별 걸쇠 끝 x: [줄이 팽팽할 때, 줄이 끊겼을 때] — 0 닿는 자리, 1 안쪽(닿지 않음), 2 바깥쪽(늘 낌) */
const TIPS: [number, number][] = [
  [0.325, 0.382],
  [0.24, 0.3],
  [0.37, 0.384]
];

type Outcome = 'ok' | 'none' | 'reach' | 'taut' | 'one';

/** 한쪽 톱니 막대(side +1 오른쪽, −1 왼쪽): 윗면이 평평한 톱니 — 내려가는 걸쇠가 윗면에 얹힌다 */
function rackGeo(side: 1 | -1): THREE.BufferGeometry {
  const pts: [number, number][] = [[FACE + 0.012, Y0], [FACE, Y0]];
  for (let k = 0; k < NT; k++) {
    pts.push([TIP, Y0 + (k + 1) * PITCH], [FACE, Y0 + (k + 1) * PITCH]);
  }
  pts.push([FACE + 0.012, Y0 + NT * PITCH]);
  const g = polyG(
    pts.map(([a, b]) => [a * side, b]),
    0.05
  );
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것(정적 묶음) ──
  addStat(c, s, top, [
    boxG(PW, PH, PW, -PX, PH / 2, 0),
    boxG(PW, PH, PW, PX, PH / 2, 0),
    boxG(1.04, 0.07, 0.09, 0, PH + 0.035, 0),
    // 감는 통 걸이
    boxG(0.012, 0.09, 0.03, -0.075, PH - 0.04, -0.045),
    boxG(0.012, 0.09, 0.03, 0.075, PH - 0.04, -0.045)
  ], M.steel);
  const drum = new THREE.CylinderGeometry(0.045, 0.045, 0.13, 16);
  drum.rotateZ(Math.PI / 2);
  drum.translate(0, ROPE_TOP, -0.045);
  addStat(c, s, top, [drum, boxG(1.0, 0.04, 0.5, 0, 0.02, 0), boxG(0.08, 0.03, 0.1, -0.2, 0.055, 0), boxG(0.08, 0.03, 0.1, 0.2, 0.055, 0)], M.steelDark);
  // 자(오른쪽 기둥 앞면, 눈금 0.02 m 마다 — 체험용)
  const RL = 1.8;
  const ruler = new Board(64, 2048, 0.05, RL, (gg, w, h) => {
    gg.fillStyle = '#1c1f23';
    gg.fillRect(0, 0, w, h);
    const n = Math.round(RL / 0.02);
    gg.fillStyle = '#f3e7b0';
    for (let i = 0; i <= n; i++) {
      const yy = h - (i / n) * h;
      const long = i % 5 === 0;
      gg.fillRect(0, yy - 2, long ? w * 0.85 : w * 0.45, 4);
    }
  });
  ruler.mesh.position.set(...W(PX, Y_MIN + RL / 2, PW / 2 + 0.002));
  ruler.mesh.rotation.y = s.yaw;
  c.statics.add(ruler.mesh);

  // ── 움직이는 것 ──
  const rackL = new THREE.Mesh(rackGeo(-1), M.steelDark);
  const rackR = new THREE.Mesh(rackGeo(1), M.steelDark);
  g.add(rackL, rackR);
  const car = new THREE.Group();
  g.add(car);
  const bodyList: THREE.BufferGeometry[] = [boxG(CW * 2, 0.03, CD * 2, 0, 0.015, 0), boxG(CW * 2, 0.03, 0.05, 0, CH, 0)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) bodyList.push(boxG(0.024, CH, 0.024, sx * (CW - 0.02), CH / 2, sz * (CD - 0.015)));
    // 기둥을 따라 미끄러지는 길잡이(톱니 앞뒤)
    for (const yy of [0.03, CH]) for (const sz of [-1, 1]) bodyList.push(boxG(0.075, 0.05, 0.012, sx * (CW + 0.04), yy, sz * 0.034));
  }
  const body = new THREE.Mesh(mergeGeos(bodyList), M.steel);
  const box = new THREE.Mesh(boxG(0.24, 0.18, 0.2, 0, 0.03 + 0.09, 0), M.wood);
  car.add(body, box);
  const mech = new THREE.Mesh(new THREE.BufferGeometry(), M.steelDark);
  const springGeo = coilG(0.013, 7, 0.0035);
  const springR = new THREE.Mesh(springGeo, M.safety);
  const springL = new THREE.Mesh(springGeo, M.safety);
  springL.rotation.y = Math.PI;
  car.add(mech, springR, springL);
  const carTags = tagSheet(
    [
      { text: L.car!, pos: [0, 0.335, CD + 0.01], color: C_COLOR },
      { text: L.box!, pos: [0, 0.12, 0.111], color: C_COLOR }
    ],
    0.05
  );
  const mechTags = tagSheet(
    [
      { text: L.spring!, pos: [0.17, MY + 0.07, 0.05], color: C_COLOR },
      { text: L.pawl!, pos: [0.39, MY + 0.07, 0.05], color: C_COLOR }
    ],
    0.05
  );
  car.add(carTags, mechTags);
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), M.rope);
  g.add(rope);
  // 체험 중에만: 안내 띠(쉬움) · 출발 표시 · 힘 화살표와 낱말
  // 안내 띠는 톱니 뒤에 둔다(앞에 두면 걸쇠가 톱니에 걸리는 모습을 가린다)
  const guide = new THREE.Mesh(
    mergeGeos([boxG(FACE - TIP, 1.2, 0.012, -(TIP + FACE) / 2, 1.1, -0.05), boxG(FACE - TIP, 1.2, 0.012, (TIP + FACE) / 2, 1.1, -0.05)]),
    M.safety
  );
  const guideTag = tag(D.guide, 0.05, SAFETY);
  guideTag.position.set(-0.75, 1.22, 0.04);
  const marker = new THREE.Mesh(boxG(0.085, 0.008, 0.012), M.push);
  const pullA = [new Arrow3(M.pull, 0.012), new Arrow3(M.pull, 0.012)];
  const pullTag = tag(FORCE.pull, 0.05, PULL_TEXT);
  const pushA = [new Arrow3(M.push, 0.009), new Arrow3(M.push, 0.009)];
  const pushTag = tag(FORCE.push, 0.045, PUSH);
  g.add(guide, guideTag, marker, pullTag, ...pullA.map((a) => a.group));
  car.add(pushTag, ...pushA.map((a) => a.group));
  light(c, W(0, 3.8, 1.8), W(0, 1.0, 0), { intensity: 90, angle: 0.5 });

  // 이름표(움직이지 않는 것 — 작은 묶음)
  SMALL.bag.add(L.rack!, W(-0.75, 0.95, 0.04), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.rope!, W(-0.09, 1.82, 0.03), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.ruler, W(0.74, 0.3, 0.04), { yaw: s.yaw, color: C_COLOR });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let device = true;
  let both = true;
  let pos = 0;
  let taut = true;
  let carY = Y_MIN;
  let target = Y_MIN;
  let falling = false;
  let v = 0;
  let stopY = -1;
  let outcome: Outcome = 'ok';
  let ext = 0;
  let tilt = 0;
  let tiltTo = 0;
  let jig = 0;
  let explode = 0;
  let dropStart = 0;
  let demo = -1;
  let stateEl: HTMLElement | null = null;
  let dropEl: HTMLElement | null = null;
  let segDev: { set(i: number): void } | null = null;
  let segRack: { set(i: number): void } | null = null;
  let segPos: { set(i: number): void } | null = null;
  let explodeS: { set(v: number): void } | null = null;
  let mechKey = '';
  let ropeKey = '';

  const tipAt = (e: number): number => lerp(TIPS[pos]![0], TIPS[pos]![1], e);
  const yokeY = (): number => MY + lerp(0.12, 0.045, ext);

  const rebuildMech = (): void => {
    const tp = tipAt(ext);
    const inner = tp - PL;
    const lift1 = smooth(0, 0.34, explode) * 0.22;
    const lift2 = smooth(0.33, 0.67, explode) * 0.12;
    const yy = yokeY() + lift1;
    const key = `${tp.toFixed(4)}|${yy.toFixed(4)}|${lift2.toFixed(3)}`;
    if (key === mechKey) return;
    mechKey = key;
    const py = MY + lift1;
    const list: THREE.BufferGeometry[] = [boxG(0.14, 0.03, 0.035, 0, MY, 0), boxG(0.05, 0.026, 0.03, 0, yy, 0)];
    for (const sd of [-1, 1]) {
      list.push(boxG(PL, 0.028, 0.04, sd * (tp - PL / 2), py, 0));
      // 걸쇠 끝 아랫면을 비스듬히(톱니 윗면에 얹히는 쪽)
      list.push(rodG([sd * 0.02, yy, 0], [sd * inner, py + 0.012, 0], 0.005));
    }
    mech.geometry.dispose();
    mech.geometry = mergeGeos(list);
    springR.position.set(0.07, MY + lift2, 0);
    springL.position.set(-0.07, MY + lift2, 0);
    springR.scale.set(Math.max(0.01, inner - 0.07), 1, 1);
    springL.scale.set(Math.max(0.01, inner - 0.07), 1, 1);
    // 눌려요(왼쪽 용수철 위에서 마주 보는 화살표)
    const ay = MY + lift2 + 0.05;
    pushA[0]!.set(v3(-inner - 0.085, ay, 0.02), v3(-inner + 0.004, ay, 0.02));
    pushA[1]!.set(v3(-0.07 + 0.085, ay, 0.02), v3(-0.07 - 0.004, ay, 0.02));
    pushTag.position.set(-(inner + 0.07) / 2, ay + 0.055, 0.03);
  };

  const ropeBottom = (): number => carY + jig + (device ? yokeY() + 0.013 : CH + 0.015);
  const rebuildRope = (): void => {
    const yb = ropeBottom();
    const key = `${yb.toFixed(4)}|${taut}`;
    if (key === ropeKey) return;
    ropeKey = key;
    rope.geometry.dispose();
    if (taut) rope.geometry = rodG([0, ROPE_TOP, 0], [0, yb, 0], 0.006);
    else rope.geometry = mergeGeos([rodG([0, ROPE_TOP, 0], [0, ROPE_TOP - 0.2, 0], 0.006), rodG([0, yb, 0], [0, yb + 0.06, 0], 0.006), rodG([0, yb + 0.06, 0], [0.05, yb + 0.1, 0.01], 0.006)]);
    const mid = (ROPE_TOP + yb) / 2;
    pullA[0]!.set(v3(0.05, mid + 0.02, 0.03), v3(0.05, mid + 0.15, 0.03));
    pullA[1]!.set(v3(0.05, mid - 0.02, 0.03), v3(0.05, mid - 0.15, 0.03));
    pullTag.position.set(0.21, mid + 0.05, 0.04);
  };

  const paint = (): void => {
    const vis = active;
    rackR.visible = both;
    const rz = smooth(0.66, 1, explode) * 0.32;
    rackL.position.z = rackR.position.z = rz;
    mech.visible = springL.visible = springR.visible = mechTags.visible = device;
    guide.visible = vis && lab.easy && device;
    guideTag.visible = guide.visible;
    for (const a of pullA) a.visible = vis && taut;
    pullTag.visible = vis && taut;
    const pv = vis && device && ext < 0.4;
    for (const a of pushA) a.visible = pv;
    pushTag.visible = pv;
    marker.visible = vis && !taut;
    if (stateEl) {
      stateEl.textContent = !taut ? D.stateCut : !device ? D.stateNoDevice : pos === 2 ? D.stateOuter : D.stateTaut;
    }
  };

  const announce = (): void => {
    const n = Math.max(0, Math.round((dropStart - carY) / 0.02));
    if (dropEl) dropEl.textContent = fill(D.drop, { 수: n });
    if (!lab.res) return;
    if (outcome === 'ok') lab.res.set('ok', D.success);
    else if (outcome === 'none') lab.res.set('bad', D.failNone);
    else if (outcome === 'reach') lab.res.set('bad', D.failReach);
    else if (outcome === 'taut') lab.res.set('bad', D.failTaut);
    else lab.res.set('bad', D.failOne);
  };

  const cut = (): void => {
    if (!taut || falling) return;
    if (carY < Y_MIN + 0.12) {
      lab.res?.set('info', D.needUp);
      return;
    }
    target = carY;
    taut = false;
    dropStart = carY;
    marker.position.set(PX, carY + 0.015, PW / 2 + 0.008);
    if (dropEl) dropEl.textContent = '';
    const reachL = device && TIPS[pos]![1] >= TIP + 0.008;
    outcome = !device ? 'none' : pos === 1 ? 'reach' : pos === 2 ? 'taut' : !both ? 'one' : 'ok';
    if (reachL) {
      // 걸쇠 아랫면이 얹힐 바로 아래 톱니 윗면
      const pawlBottom = carY + MY - 0.014 - 0.012;
      const k = Math.floor((pawlBottom - Y0) / PITCH);
      const topY = Y0 + k * PITCH;
      stopY = topY + 0.014 - MY;
    } else stopY = -1;
    falling = true;
    v = 0;
    lab.res?.set('', '');
    paint();
  };

  const repull = (): void => {
    if (taut) return;
    falling = false;
    taut = true;
    tiltTo = 0;
    target = carY;
    if (dropEl) dropEl.textContent = '';
    lab.res?.set('info', D.pulled);
    paint();
  };

  const move = (dir: 1 | -1): void => {
    demo = -1;
    if (!taut) {
      lab.res?.set('info', D.needPull);
      return;
    }
    if (device && pos === 2) {
      jig = 0.012;
      lab.res?.set('bad', D.failTaut);
      return;
    }
    if (dir > 0 && carY >= Y_MAX - 0.005) return void lab.res?.set('info', D.topEnd);
    if (dir < 0 && carY <= Y_MIN + 0.005) return void lab.res?.set('info', D.bottomEnd);
    target = Math.max(Y_MIN, Math.min(Y_MAX, target + dir * 0.36));
    lab.res?.set('', '');
  };

  /** 설정을 바꿀 때 줄이 끊겨 있으면 먼저 다시 당긴다 */
  const change = (f: () => void): void => {
    demo = -1;
    if (!taut) repull();
    f();
    lab.res?.set('', '');
    mechKey = ropeKey = '';
    paint();
  };

  const reset = (): void => {
    demo = -1;
    device = true;
    both = true;
    pos = 0;
    taut = true;
    carY = target = Y_MIN;
    falling = false;
    v = 0;
    ext = 0;
    tilt = tiltTo = 0;
    jig = 0;
    explode = 0;
    segDev?.set(0);
    segRack?.set(0);
    segPos?.set(0);
    explodeS?.set(0);
    lab.res?.set('', '');
    lab.clearIdea();
    if (dropEl) dropEl.textContent = '';
    mechKey = ropeKey = '';
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [x + fx * 3.0, top + 1.35, z + fz * 3.0], target: [x, top + 0.95, z] },
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      reset();
      lab.top(p, D, () => paint());
      p.body.appendChild(forceLegend());
      p.body.appendChild(el('div', 'sl-sec', D.move));
      const bUp = btn(D.up, 'up', () => move(1));
      const bDown = btn(D.down, 'down', () => move(-1));
      const bCut = btn(D.cut, 'cut', () => {
        demo = -1;
        cut();
      });
      const bPull = btn(D.pull, 'pull', () => {
        demo = -1;
        repull();
      });
      addRow(p, bUp, bDown);
      addRow(p, bCut, bPull);
      stateEl = el('p', 'sl-state');
      p.body.appendChild(stateEl);
      dropEl = el('p', 'sl-count');
      p.body.appendChild(dropEl);
      p.body.appendChild(el('div', 'sl-sec', D.device));
      const sd = p.choices(D.devices, (i) => change(() => (device = i === 0)), 0);
      segK(sd, 'dev');
      segDev = sd;
      p.body.appendChild(el('div', 'sl-sec', D.rack));
      const sr = p.choices(D.racks, (i) => change(() => (both = i === 0)), 0);
      segK(sr, 'rack');
      segRack = sr;
      p.body.appendChild(el('div', 'sl-sec', D.pawl));
      const sp = p.choices(D.pawls, (i) => change(() => (pos = i)), 0);
      segK(sp, 'pos');
      segPos = sp;
      explodeS = p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        value: 0,
        ends: UI.explodeEnds,
        format: (vv) => `${vv}%`,
        onInput: (vv) => {
          explode = vv / 100;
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
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      infoInto(p, T, C_COLOR);
    },
    exit: () => {
      active = false;
      lab.exit();
      stateEl = dropEl = null;
      segDev = segRack = segPos = null;
      explodeS = null;
      reset();
    }
  });

  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: T.verb, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(T.part!, W(0, -0.4, 0.815), { yaw: s.yaw, color: C_COLOR });
  paint();
  rebuildMech();
  rebuildRope();

  return {
    update(dt) {
      if (demo >= 0) {
        const d0 = demo;
        demo += dt;
        if (d0 < 0.3 && demo >= 0.3) target = Y_MAX;
        if (d0 < 3.2 && demo >= 3.2) cut();
        if (demo > 6) demo = -1;
      }
      if (falling) {
        v = Math.min(0.9, v + 1.6 * dt);
        carY -= v * dt;
        if (stopY >= 0 && carY <= stopY && ext > 0.6) {
          carY = stopY;
          falling = false;
          if (outcome === 'one') tiltTo = -0.07;
          announce();
        } else if (carY <= Y_MIN) {
          carY = Y_MIN;
          falling = false;
          announce();
        }
        target = carY;
      } else if (Math.abs(target - carY) > 1e-4) {
        const st = 0.5 * dt;
        carY = Math.abs(target - carY) <= st ? target : carY + Math.sign(target - carY) * st;
      }
      const extTo = device && !taut ? 1 : 0;
      ext = ease(ext, extTo, dt, taut ? 9 : 40);
      if (Math.abs(ext - extTo) < 1e-3) ext = extTo;
      tilt = ease(tilt, tiltTo, dt, 8);
      jig = jig > 0 ? Math.max(0, jig - dt * 0.03) : 0;
      const shake = jig > 0 ? Math.sin(performance.now() * 0.06) * jig : 0;
      car.position.y = carY + shake;
      car.rotation.z = tilt;
      rebuildMech();
      rebuildRope();
      if (active) paint();
    },
    dispose() {
      exp.exit();
      springGeo.dispose();
      disposeTree(g);
    }
  };
}
