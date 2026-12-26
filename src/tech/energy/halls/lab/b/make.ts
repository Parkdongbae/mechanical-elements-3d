// lab-make 「⑤ 실행: 만들기와 작업 안전」 — 안전 수칙 카드 세 장을 먼저 올리고(EV2-023), 부품 놓기 → 전선 잇기(긴 다리를 + 에: E2-021) → 드러난 전선 테이프로 감기(EV2-022) → 움직여 보기.
// 다치는 장면은 없다. 커터 칼은 칼날에 덮개를 씌운 채 놓여 있다.
// 그리기 호출: 카드 1 + 부품 약 7 + 전선 2 + 이음 1 + 머리 1 + 날개 1 + 바람 1 + 점 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, plinthFor, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, LampSet, PROBES, type Pt, SMALL, addRow, addStat, boxG, localGroup, mergeGeos, rodG, worldOf } from '../kit';
import { CardSet, ledHeadG, ledLegG, motorG, movePieces, pieces, propG, resistorG } from '../gear';
import { css, roundRect } from '../../../../../musk/kit/text';
import { fitText } from '../write';

const D = EXP.make;
const T = STATIONS['lab-make'];
const MX = -0.42;
const LX = 0.42;
const PZ = 0.0;
/** 수칙 카드가 서는 높이(앞의 부품에 가리지 않게 올린다) */
const RAIL = 0.54;

/** 수칙 그림: 덮개 씌운 칼 · 손과 자리(차분히) · 사람 둘(알리기) */
function ruleIcon(g: CanvasRenderingContext2D, i: number, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 8;
  g.strokeStyle = g.fillStyle = '#7a4210';
  if (i === 0) {
    g.rotate(-0.5);
    g.fillStyle = '#e8862e';
    roundRect(g, -46, -13, 54, 26, 9);
    g.fill();
    g.fillStyle = '#3fa66a';
    roundRect(g, 8, -11, 42, 22, 5);
    g.fill();
  } else if (i === 1) {
    g.beginPath();
    g.arc(0, 0, 38, 0, 7);
    g.stroke();
    for (const k of [-14, 14]) {
      g.beginPath();
      g.arc(k, -8, 5, 0, 7);
      g.fill();
    }
    g.beginPath();
    g.moveTo(-15, 14);
    g.lineTo(15, 14);
    g.stroke();
  } else {
    for (const [k, q] of [[-22, 0.8], [20, 1]] as const) {
      g.beginPath();
      g.arc(k, 2 - 20 * q, 11 * q, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(k, 36, 20 * q, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#3f9a4c';
    g.beginPath();
    g.moveTo(-14, -44);
    g.quadraticCurveTo(0, -54, 12, -44);
    g.stroke();
  }
  g.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  // 작업 판(나무) + 자름 판
  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.wood);
  addStat(c, s, top, [boxG(1.5, 0.012, 0.74, 0, 0.036, 0.04)], c.P.get('lw:cutMat', () => new THREE.MeshStandardMaterial({ color: 0x2f7a5c, roughness: 0.8 })));
  // 부품 상자(왼쪽), 테이프 뭉치·커터 칼(오른쪽)
  addStat(c, s, top, [boxG(0.36, 0.014, 0.44, -1.02, 0.045, 0.1), ...[-1, 1].flatMap((k) => [boxG(0.014, 0.12, 0.44, -1.02 + k * 0.18, 0.09, 0.1), boxG(0.36, 0.12, 0.014, -1.02, 0.09, 0.1 + k * 0.22)])], M.paper);
  addStat(c, s, top, [new THREE.TorusGeometry(0.075, 0.032, 12, 34).rotateX(Math.PI / 2).translate(1.0, 0.065, -0.1)], M.tape);
  const knife = (l: THREE.BufferGeometry[]): THREE.BufferGeometry[] => l.map((q) => q.rotateY(0.35).translate(1.02, 0.05, 0.3));
  addStat(c, s, top, knife([boxG(0.055, 0.03, 0.26, 0, 0, 0.06)]), c.P.get('lw:cutter', () => new THREE.MeshStandardMaterial({ color: 0xe8862e, roughness: 0.5 })));
  addStat(c, s, top, knife([boxG(0.05, 0.028, 0.13, 0, 0, -0.135)]), M.tape);
  // 수칙 카드 틀
  addStat(c, s, top, [boxG(2.0, 0.05, 0.1, 0, RAIL - 0.035, -0.6), boxG(2.0, 0.6, 0.02, 0, RAIL + 0.26, -0.665), ...[-0.9, 0.9].map((x) => boxG(0.07, RAIL, 0.07, x, RAIL / 2, -0.63))], M.woodDark);

  const cw = 0.56;
  const ch = 0.5;
  const cards = new CardSet(3, cw, ch, (q, i, w, h) => {
    q.fillStyle = css(B_COLOR);
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fffaf0';
    roundRect(q, 8, 8, w - 16, h - 16, 14);
    q.fill();
    ruleIcon(q, i, w / 2, h * 0.32, 50);
    q.fillStyle = '#2b1c0c';
    fitText(q, D.rule[i]!, w / 2, h * 0.58, w - 34, h * 0.36, 32, 900);
  });

  // ── 만드는 것: 바람 전동기 — 전선 — 저항(+ 쪽 줄) — 발광 다이오드 ──
  const put = new THREE.Group();
  put.add(...pieces([...movePieces(motorG(c, 0.075, 0.36), MX, 0.042, PZ), ...movePieces(resistorG(c, 0.075), 0.05, 0.075, PZ - 0.16),...movePieces(ledLegG(c, 0.075, 0.32), LX, 0.042, PZ), { geos: [boxG(0.34, 0.03, 0.16, LX, 0.055, PZ)], mat: M.white }]));
  const prop = new THREE.Mesh(propG(0.26, 3, -1, 0.9), M.white);
  prop.position.set(MX, 0.042 + 0.36, PZ + 0.075 * 2.25);
  put.add(prop);
  const led = new LampSet([[LX, 0.042 + 0.32, PZ]], ledHeadG(0.075), c.bright ? 0x9b5a55 : 0x7a3a36, 0xff2f1c);
  put.add(led.mesh);
  // 전선: 전동기 + → 긴 다리(왼쪽) · 짧은 다리(오른쪽) → 전동기 −
  const yy = 0.075;
  const plus: Pt[] = [[MX + 0.05, 0.36, PZ - 0.12], [MX + 0.16, yy, PZ - 0.16], [LX - 0.1125, yy, PZ - 0.16], [LX - 0.1125, 0.1, PZ]];
  const minus: Pt[] = [[LX + 0.0375, 0.1, PZ], [LX + 0.0375, yy, PZ + 0.2], [MX + 0.24, yy, PZ + 0.2], [MX + 0.2, yy, PZ - 0.1], [MX - 0.02, 0.33, PZ - 0.12]];
  const run = (p: Pt[]): THREE.BufferGeometry => mergeGeos(p.slice(1).map((q, i) => rodG(p[i]!, q, 0.011, 8)));
  const wire = new THREE.Group();
  wire.add(new THREE.Mesh(run(plus), M.plus), new THREE.Mesh(run(minus), M.minus));
  const ends: Pt[] = [plus[0]!, plus[3]!, minus[0]!, minus[4]!];
  const joint = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), 4);
  joint.frustumCulled = false;
  const DUM = new THREE.Object3D();
  const copper = new THREE.Color(0xd9853f);
  const green = new THREE.Color(0x35b26a);
  /** 지금 이음에 테이프가 감긴 꼴인가 */
  let wrapped = false;
  const wrap = (on: boolean): void => {
    wrapped = on;
    ends.forEach((p, i) => {
      DUM.position.set(p[0], p[1], p[2]);
      DUM.rotation.set(0, 0, 0);
      DUM.scale.set(on ? 0.022 : 0.015, on ? 0.075 : 0.05, on ? 0.022 : 0.015);
      DUM.updateMatrix();
      joint.setMatrixAt(i, DUM.matrix);
      joint.setColorAt(i, on ? green : copper);
    });
    joint.instanceMatrix.needsUpdate = true;
    if (joint.instanceColor) joint.instanceColor.needsUpdate = true;
  };
  wrap(false);
  wire.add(joint);
  // 점은 긴 다리로 올라가 머리를 지나 짧은 다리로 내려온다(두 다리 밑을 가로질러 건너뛰지 않게)
  const through: Pt[] = [[LX - 0.1125, 0.138, PZ], [LX - 0.0375, 0.186, PZ], [LX - 0.0375, 0.37, PZ], [LX + 0.0375, 0.37, PZ]];
  const dots = new FlowDots([...plus, ...through, ...minus], 38, 0.018, M.elec);
  const gust = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6).rotateX(Math.PI / 2), M.wind, 7);
  gust.frustumCulled = false;
  g.add(cards.mesh, put, wire, dots.mesh, gust);

  const tg = (t: string, x: number, z: number): void => SMALL.bag.add(t, W(x, 0.05, z), { yaw: s.yaw, pitch: 0.75, color: B_COLOR });
  tg(T.labels.box!, -1.02, 0.42);
  tg(T.labels.tape!, 0.98, 0.08);
  tg(T.labels.cutter!, 0.86, 0.58);
  SMALL.bag.add(T.labels.rules!, W(0, RAIL - 0.09, -0.545), { yaw: s.yaw, color: B_COLOR });

  // ── 상태 ──
  const rule = [false, false, false];
  let started = false;
  /** 끝낸 차례 수(0~4) */
  let step = 0;
  let asking = false;
  let ruleB: HTMLButtonElement[] = [];
  let stepB: HTMLButtonElement[] = [];
  let startB: HTMLButtonElement | null = null;
  let count: HTMLElement | null = null;
  let legBox: HTMLElement | null = null;
  const read = (): number => rule.filter(Boolean).length;
  const paint = (): void => {
    ruleB.forEach((b, i) => {
      b.classList.toggle('done', rule[i]!);
      b.classList.toggle('lw-blink', lab.easy && !rule[i] && !started);
    });
    startB?.classList.toggle('lw-blink', lab.easy && read() === 3 && !started);
    if (startB) startB.disabled = started;
    stepB.forEach((b, i) => {
      b.classList.toggle('done', i < step);
      b.classList.toggle('lw-blink', lab.easy && started && !asking && i === step);
    });
    if (count) count.textContent = fill(D.ruleOn, { 수: read() });
    if (legBox) legBox.style.display = asking ? '' : 'none';
    legBox?.querySelectorAll('button').forEach((b) => b.classList.remove('bad'));
    wrap(step >= 3);
  };
  const start = (): void => {
    if (read() < 3) return void lab.res?.set('bad', D.badStart);
    started = true;
    paint();
    lab.res?.set('info', D.started);
  };
  const doStep = (i: number): void => {
    if (!started) return void lab.res?.set('bad', D.before);
    if (i < step) return;
    if (i > step) return void lab.res?.set('bad', fill(D.notYet, { 일: D.step[step]! }));
    if (i === 1 && !asking) {
      asking = true;
      paint();
      return void lab.res?.set('info', D.legAsk);
    }
    if (i === 1) return;
    step = i + 1;
    paint();
    lab.res?.set(step === 4 ? 'ok' : 'info', step === 4 ? `${D.done[3]} ${D.ok}` : D.done[i]!);
  };
  const leg = (i: number, b?: HTMLElement): void => {
    if (!asking) return;
    if (i) {
      b?.classList.add('bad');
      return void lab.res?.set('bad', D.legBad);
    }
    asking = false;
    step = 2;
    paint();
    lab.res?.set('info', D.done[1]!);
  };
  const init = (): void => {
    rule.fill(false);
    started = asking = false;
    step = 0;
    paint();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.6, 2.6), target: W(0, 0.42, -0.05) },
    bubbleY: top + 1.65,
    controls: (p) => {
      p.body.appendChild(el('div', 'lw-sec', D.rules));
      const box = el('div', 'lw-why');
      ruleB = D.rule.map((t, i) => btn(t, `rule${i}`, () => (lab.user(), (rule[i] = true), paint(), lab.res?.set('info', t)), ''));
      box.append(...ruleB);
      count = el('p', 'lw-count');
      p.body.append(box, count);
      startB = btn(D.start, 'start', () => (lab.user(), start()), 'mk-btn mk-btn-primary lw-go');
      addRow(p, startB);
      p.body.appendChild(el('div', 'lw-sec', D.steps));
      const grid = el('div', 'lw-why');
      stepB = D.step.map((t, i) => btn(t, `do${i}`, () => (lab.user(), doStep(i)), ''));
      // 보이는 차례는 섞는다
      grid.append(...[2, 0, 3, 1].map((i) => stepB[i]!));
      p.body.appendChild(grid);
      legBox = el('div');
      legBox.appendChild(el('div', 'lw-sec', D.legAsk));
      const lr = el('div', 'lw-pick');
      [1, 0].forEach((i) => {
        const b = btn(D.legs[i]!, `leg${i}`, () => (lab.user(), leg(i, b)), '');
        lr.appendChild(b);
      });
      legBox.appendChild(lr);
      p.body.appendChild(legBox);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: init,
    reset: init,
    demo: () => {
      for (let i = 0; i < 3; i++) lab.after(0.7 + i * 0.7, () => ((rule[i] = true), paint()));
      lab.after(3.0, start);
      lab.after(4.0, () => doStep(0));
      lab.after(5.4, () => doStep(1));
      lab.after(6.6, () => leg(0));
      lab.after(8.0, () => doStep(2));
      lab.after(9.6, () => (doStep(3), (lab.demoing = false)));
    },
    exit: () => {
      ruleB = [];
      stepB = [];
      startB = null;
      count = legBox = null;
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  // 쉬는 동안에는 다 만든 장치가 바람에 켜졌다 쉬었다 한다
  let idle = 0;
  const runs = (): boolean => (lab.on ? step >= 4 : idle < 6);
  PROBES.list.push({ name: 'make', live: runs, dots: [dots], lamps: () => led.lit(0) });
  const up = [0, 0, 0];
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const e3 = new THREE.Euler();
  const p3 = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let w = 0;
  let gx = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) idle = (idle + d) % 9;
      const tapeOn = !lab.on || step >= 3;
      if (tapeOn !== wrapped) wrap(tapeOn);
      for (let i = 0; i < 3; i++) {
        // 읽기 전 카드는 틀 앞에 누워 있고, 읽으면 틀에 선다
        up[i] = ease(up[i]!, !lab.on || rule[i] ? 1 : 0, d, 6);
        const k = up[i]!;
        m4.compose(p3.set((i - 1) * 0.62, 0.07 + (RAIL - 0.07 + ch / 2) * k,-0.6 + (1 - k) * 0.22), q4.setFromEuler(e3.set(-0.1 - (1 - k) * 1.42, 0, 0)), one);
        cards.set(i, m4);
      }
      put.visible = !lab.on || step >= 1;
      wire.visible = !lab.on || step >= 2;
      const on = runs();
      dots.update(d, on ? 0.7 : 0);
      led.set(0, on ? 1 : 0);
      w = ease(w, on ? 10 : 0, d, 3);
      prop.rotation.z += w * d;
      gust.visible = on;
      if (!on) return;
      gx += d * 0.9;
      for (let i = 0; i < 7; i++) {
        const u = (gx + i * 0.1) % 0.6;
        const a = i * 2.4;
        DUM.rotation.set(0, 0, 0);
        DUM.position.set(MX + Math.cos(a) * 0.05 * (1 + (i % 4)), 0.4 + Math.sin(a) * 0.05 * (1 + (i % 4)), PZ + 0.2 + (0.6 - u));
        DUM.scale.set(1, 1, 0.16 * clamp01(Math.min(u, 0.6 - u) * 10) + 1e-4);
        DUM.updateMatrix();
        gust.setMatrixAt(i, DUM.matrix);
      }
      gust.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
