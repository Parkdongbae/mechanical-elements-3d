// car-engine-model 「4행정 기관을 뜯어 봐요」 — 둥근 받침 위 4행정 기관 단면 모형(★ 시험실과 같은 모형을 작게, 늘 천천히 돈다).
// 떼어 보기: 앞 유리판 · 흡기 밸브 · 배기 밸브 · 점화 플러그 · 플라이휠. 값 표 T2-001 ~ T2-012.
// 체험: 「4행정 기관 / 2행정 기관」 모형 바꾸기, 크랭크 돌리기·조금 돌리기, 크랭크 바퀴·폭발 세기.
//   쉬움: 돌리는 동안 말풍선이 행정 이름을 알려 주고, 두 모형에서 폭발을 두 번씩 세면 성공.
//   보통: 「크랭크를 몇 바퀴 돌려야 폭발이 두 번일까요?」에 답하면 그만큼 돌며 센다(4행정 4바퀴 · 2행정 2바퀴). 두 모형 모두 맞히면 성공.
//   실패 보기: 점화 플러그를 빼고 돌리면 불이 붙지 않고, 흡기 밸브를 빼고 돌리면 압축 때 기체가 샌다(까닭 글).
//   「시범 보기」: 4행정 모형이 두 바퀴 돌며 네 행정 이름이 차례로 켜진다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, plinthFor, A_COLOR } from '../common';
import { MODEL, FOUR, STATIONS, UI, IDEAL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FourStrokeModel } from '../stroke/models';
import { Cycle, twoStrokeGas } from '../stroke/sim';

const MO = MODEL;
const D2R = Math.PI / 180;
const SC = 0.82;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const model = new FourStrokeModel(c, { scale: SC });
  const g = model.group;
  g.position.set(x, top + 0.345 * SC + 0.004, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const L = MO.labels;
  const ex = new Explode(
    [
      { obj: model.glass, dir: [0, 0, 1], dist: 0.32, label: L.glass },
      { obj: model.inHold, dir: [-0.6, 1, 0.4], dist: 0.26, label: L.inValve },
      { obj: model.exHold, dir: [0.6, 1, 0.4], dist: 0.26, label: L.exValve },
      { obj: model.plug, dir: [0, 1, 0.3], dist: 0.3, label: L.plug },
      { obj: model.flywheel, dir: [0, 0, -1], dist: 0.3, label: L.flywheel }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.085 }
  );
  g.add(ex.labels);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(MO.title, [x + fx * 0.02, top + 1.62, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  tags.add(MO.part, [x + fx * 0.02, top + 1.51, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  light(c, [x + fx * 2.0, 5.4, z + fz * 2.0], [x, top + 0.5, z], { intensity: 170, angle: 0.36, shadow: true });

  const cy = new Cycle();
  let deg = 0;
  let two = false;
  let inExp = false;
  let easy = true;
  let turning = false;
  let goal = -1;
  let booms = 0;
  let lastTdc = 0;
  let demo = false;
  const okModes = [false, false];
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let askBox: HTMLElement | null = null;
  let turnBtn: HTMLButtonElement | null = null;
  let plugBtn: HTMLButtonElement | null = null;
  let valveBtn: HTMLButtonElement | null = null;
  let warned = false;

  const plan = (): void => {
    // 흡기 밸브를 빼면 그 구멍은 늘 열려 있다
    cy.valves = model.inValveOut ? ['in', 'in', 'in', 'ex'] : ['in', 'shut', 'shut', 'ex'];
    model.setCams(cy.valves.map((v) => [v === 'in' && !model.inValveOut, v === 'ex'] as [boolean, boolean]));
  };
  const resetRun = (): void => {
    cy.reset();
    deg = 0;
    booms = 0;
    lastTdc = 0;
    goal = -1;
    turning = false;
    demo = false;
    warned = false;
    plan();
    model.setAngle(0);
    model.setMark(null);
    if (askBox) askBox.innerHTML = '';
    res?.set('', '');
    if (tip) tip.textContent = '';
    paint();
  };
  const paint = (): void => {
    if (turnBtn) turnBtn.textContent = turning ? MO.exp.stop : MO.exp.turn;
    if (plugBtn) plugBtn.textContent = model.plugOut ? MO.exp.plugIn : MO.exp.plugOut;
    if (valveBtn) {
      valveBtn.textContent = model.inValveOut ? MO.exp.valveIn : MO.exp.valveOut;
      valveBtn.disabled = two;
    }
    if (count) count.textContent = fill(MO.exp.counter, { 바퀴: Math.floor(deg / 360), 번: booms });
  };
  const setMode = (i: number): void => {
    two = i === 1;
    model.setTwoStroke(two);
    if (two && model.inValveOut) {
      model.inValveOut = false;
      model.inValve.visible = true;
    }
    resetRun();
    if (!easy) ask();
  };
  /** 보통: 몇 바퀴? */
  const ask = (): void => {
    if (!askBox) return;
    askBox.innerHTML = '';
    askBox.appendChild(el('div', 'cr-sec', MO.exp.ask));
    const row = el('div', 'cr-row');
    MO.exp.askChoices.forEach((t, i) => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.addEventListener('click', () => {
        const n = [1, 2, 4][i]!;
        cy.reset();
        deg = 0;
        booms = 0;
        lastTdc = 0;
        plan();
        goal = n * 360;
        turning = true;
        res?.set('', '');
        paint();
      });
      row.appendChild(b);
    });
    askBox.appendChild(row);
  };
  /** 다 돈 뒤 판정 */
  const judge = (): void => {
    const right = two ? 720 : 1440;
    if (!easy) {
      if (goal === right && booms === 2) {
        okModes[two ? 1 : 0] = true;
        res?.set(okModes[0] && okModes[1] ? 'ok' : 'info', okModes[0] && okModes[1] ? MO.exp.success : fill(MO.exp.askOne, { 바퀴: goal / 360, 번: booms }));
      } else res?.set('bad', fill(MO.exp.askWrong, { 바퀴: goal / 360, 번: booms }));
    }
  };
  const boom = (): void => {
    if (model.plugOut) return;
    model.fire();
    if (two) booms++;
    else if (cy.spark()) booms++;
  };
  const step = (d: number, dt: number): void => {
    const before = deg;
    deg += d;
    if (two) {
      // 위 끝(360 의 배수)을 지날 때마다 폭발
      const tdc = Math.floor(deg / 360);
      if (tdc > lastTdc) {
        lastTdc = tdc;
        boom();
      }
      model.setAngle(deg * D2R);
      if (model.plugOut && !warned && deg > 380) {
        warned = true;
        res?.set('bad', MO.exp.failPlug);
        model.setMark('plug');
      }
    } else {
      cy.step(d, dt);
      const cyc = cy.cycDeg;
      if (!cy.firedThis && cyc >= 354 && cyc < 400 && Math.floor(before / 720) === Math.floor(deg / 720)) boom();
      model.setAngle(deg * D2R);
      if (inExp && model.plugOut && !warned && cyc > 380 && cyc < 540) {
        warned = true;
        res?.set('bad', MO.exp.failPlug);
        model.setMark('plug');
      }
      if (inExp && model.inValveOut && !warned && cyc > 260 && cyc < 360) {
        warned = true;
        res?.set('bad', MO.exp.failValve);
        model.setMark('inValve');
      }
    }
    // 쉬움: 크랭크가 알맞은 바퀴(4행정 4바퀴 · 2행정 2바퀴)를 다 돌았을 때 폭발 2번을 한 번만 알린다
    const full = two ? 720 : 1440;
    if (inExp && easy && !demo && !okModes[two ? 1 : 0] && before < full && deg >= full && booms >= 2) {
      okModes[two ? 1 : 0] = true;
      if (okModes[0] && okModes[1]) res?.set('ok', MO.exp.success);
      else res?.set('info', fill(MO.exp.askOne, { 바퀴: full / 360, 번: booms }));
    }
    if (inExp && tip && (easy || demo)) {
      if (two) {
        const a = deg % 360;
        tip.textContent = a < 110 ? MO.exp.twoTips[1]! : a < 250 ? MO.exp.twoTips[2]! : MO.exp.twoTips[0]!;
      } else tip.textContent = `${FOUR.short[cy.stroke]!} · ${fill(FOUR.slot, { 번: cy.stroke + 1, 시작: cy.stroke * 180, 끝: cy.stroke * 180 + 180 })}`;
    }
  };

  const exp = new Exp({
    title: MO.title,
    line: MO.line,
    desc: MO.desc,
    view: { pos: [x + fx * 2.4, top + 0.85, z + fz * 2.4], target: [x, top + 0.56, z] },
    orbit: [1.0, 4],
    build: (_x: ExperienceCtx, p) => {
      inExp = true;
      levelRow(p, MO.exp.easy, MO.exp.normal, (e) => {
        easy = e;
        okModes.fill(false);
        resetRun();
        if (!easy) ask();
      });
      p.choices(MO.exp.modes, setMode, two ? 1 : 0);
      p.text(MO.exp.how);
      const row = el('div', 'cr-row');
      turnBtn = el('button', 'mk-btn mk-btn-primary', MO.exp.turn);
      turnBtn.type = 'button';
      turnBtn.addEventListener('click', () => {
        demo = false;
        goal = -1;
        turning = !turning;
        paint();
      });
      const nudge = el('button', 'mk-btn', MO.exp.nudge);
      nudge.type = 'button';
      nudge.addEventListener('click', () => {
        turning = false;
        step(15, 0.1);
        paint();
      });
      row.append(turnBtn, nudge);
      p.body.appendChild(row);
      count = el('p', 'cr-count');
      p.body.appendChild(count);
      tip = el('div', 'cr-tip');
      p.body.appendChild(tip);
      askBox = el('div');
      p.body.appendChild(askBox);
      res = resultLine(p.body);
      const r2 = el('div', 'cr-row');
      plugBtn = el('button', 'mk-btn', MO.exp.plugOut);
      plugBtn.type = 'button';
      plugBtn.addEventListener('click', () => {
        model.plugOut = !model.plugOut;
        model.plug.visible = !model.plugOut;
        resetRun();
      });
      valveBtn = el('button', 'mk-btn', MO.exp.valveOut);
      valveBtn.type = 'button';
      valveBtn.addEventListener('click', () => {
        model.inValveOut = !model.inValveOut;
        model.inValve.visible = !model.inValveOut;
        resetRun();
      });
      r2.append(plugBtn, valveBtn);
      p.body.appendChild(r2);
      const r3 = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        if (two) setMode(0);
        model.plugOut = false;
        model.plug.visible = true;
        model.inValveOut = false;
        model.inValve.visible = true;
        resetRun();
        demo = true;
        goal = 720;
        turning = true;
        if (res) res.set('info', MO.exp.demo);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        // 처음부터: 뺀 부품(점화 플러그·흡기 밸브)도 제자리로
        model.plugOut = false;
        model.plug.visible = true;
        model.inValveOut = false;
        model.inValve.visible = true;
        resetRun();
        if (!easy) ask();
      });
      r3.append(dm, again);
      p.body.appendChild(r3);
      explodeSlider(p, ex, UI.explode);
      p.text(MO.exp.two, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(IDEAL), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetRun();
    },
    after: (_x, p) => infoInto(p, STATIONS[MO.id], A_COLOR),
    exit: () => {
      inExp = false;
      turning = false;
      demo = false;
      ex.set(0, true);
      model.plugOut = false;
      model.plug.visible = true;
      model.inValveOut = false;
      model.inValve.visible = true;
      if (two) {
        two = false;
        model.setTwoStroke(false);
      }
      model.setMark(null);
      plan();
    }
  });
  if (import.meta.env.DEV) (window as unknown as { __carModel?: unknown }).__carModel = { state: () => ({ two, easy, deg, booms, goal, turning, okModes: [...okModes] }) };
  c.kit.station({ id: MO.id, title: MO.title, pos: [x + fx * 1.25, z + fz * 1.25], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.85, verb: UI.look, experience: exp, desc: MO.desc });
  plan();
  return {
    update(dt, t) {
      ex.update(dt);
      if (inExp) {
        if (turning) {
          const sp = demo ? 70 : 120;
          let d = sp * dt;
          if (goal > 0) d = Math.min(d, goal - deg);
          step(d, dt);
          if (goal > 0 && deg >= goal - 1e-6) {
            turning = false;
            if (demo) {
              demo = false;
              res?.set('ok', MO.exp.demo);
            } else judge();
            goal = -1;
          }
          paint();
        } else cy.step(0, dt);
      } else {
        // 쉬는 동안 천천히 돈다
        step(40 * dt, dt);
        if (deg > 7200) {
          deg -= 7200;
          cy.deg -= 7200;
          lastTdc = Math.floor(deg / 360);
        }
      }
      model.update(dt, two ? twoStrokeGas(deg) : cy.view(), t);
    },
    dispose() {
      exp.exit();
    }
  };
}
