// steam-newcomen-build 「뉴커먼 기관을 뜯어 봐요」 — 둥근 받침 위 뉴커먼 기관 모형(단순하게 그린 모형).
// 체험: 단계 단추 ①~④를 차례로 눌러 모형을 움직이며 피스톤 위·아래 압력 막대를 본다(값 표 T1-066 ~ T1-070).
//   차례를 건너뛰면 까닭 글(②를 건너뛰고 ③ → failSkip3, 그 밖 → failOrder) + 붉은 고리로 그 부품을 가리킨다.
//   쉬움: 단계마다 말풍선(까닭). 보통: 막대만 — 마지막에 「피스톤을 내린 것은?」 고르기.
// 여섯 물음 카드·사진 칸은 창 아래에.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, ease, A_COLOR, GAS } from '../common';
import { NEWCOMEN, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { plinthFor } from '../common';
import { NewcomenModel, type NewcomenPart } from '../engine/models';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';

const N = NEWCOMEN;

/** 단계마다 모형이 가는 자리 */
const TARGET = [
  { valve: true, jet: false, p: 1, steam: 1, push: false },
  { valve: false, jet: true, p: 1, steam: 0, push: false },
  { valve: false, jet: true, p: 0, steam: 0, push: true },
  { valve: false, jet: false, p: 0, steam: 0, push: false }
];
/** 차례를 어겼을 때 가리킬 부품 */
const WRONG_PART: NewcomenPart[] = ['valve', 'jet', 'piston', 'rod'];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const model = new NewcomenModel(c, 0.62);
  model.group.position.set(x, top, z);
  model.group.rotation.y = s.yaw;
  c.kit.root.add(model.group);
  // 공용 Explode 는 첫 부품의 이름표 자리를 셀 때 부모의 세계 행렬이 묵은 값이면 엉뚱한 곳에 둔다 — 먼저 맞춰 둔다
  model.group.updateMatrixWorld(true);
  const ex = new Explode(model.explodeParts(), { bright: c.bright, color: A_COLOR, labelH: 0.15 });
  model.group.add(ex.labels);
  let inExp = false;
  tags.add(N.title, [x, top + 1.92, z - 0.05], { yaw: s.yaw, color: A_COLOR });
  light(c, [x, 5.6, z - 2.4], [x, top + 0.8, z], { intensity: 170, angle: 0.36, lens: 'warm', color: GAS, shadow: true });

  // 모형 상태(부드럽게 따라감)
  const cur = { p: 0, steam: 0, water: 0 };
  let tgt = { valve: false, jet: false, p: 0, steam: 0, push: false };
  let water = 0;
  let k = 0; // 다음에 할 단계(0 ~ 4)
  let easy = true;
  let demoT = -1;
  let idleT = 0;
  let stepBtns: HTMLButtonElement[] = [];
  let tip: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let mAbove: { set(k: number, text?: string): void } | null = null;
  let mBelow: { set(k: number, text?: string): void } | null = null;
  let askBox: HTMLElement | null = null;

  const paint = (): void => {
    stepBtns.forEach((b, i) => {
      b.classList.toggle('done', i < k);
      b.classList.toggle('on', i === k && easy && demoT < 0);
    });
  };
  const resetAll = (): void => {
    k = 0;
    tgt = { valve: false, jet: false, p: 0, steam: 0, push: false };
    model.mark(null);
    res?.set('', '');
    if (tip) tip.textContent = '';
    if (askBox) askBox.innerHTML = '';
    demoT = -1;
    paint();
  };
  const finish = (): void => {
    if (easy) {
      res?.set('ok', N.exp.success);
      return;
    }
    // 보통: 피스톤을 내린 것은?
    if (!askBox) return;
    askBox.innerHTML = '';
    askBox.appendChild(el('div', 'st-sec', N.exp.ask));
    const row = el('div', 'st-grid2');
    N.exp.askChoices.forEach((t, i) => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (i === 1) res?.set('ok', N.exp.success);
        else res?.set('bad', N.exp.askWrong);
      });
      row.appendChild(b);
    });
    askBox.appendChild(row);
  };
  const doStep = (i: number, fromDemo = false): void => {
    idleT = 0;
    if (k >= 4) resetAll();
    if (i !== k) {
      res?.set('bad', i === 2 && k === 1 ? N.exp.failSkip3 : N.exp.failOrder);
      model.mark(WRONG_PART[k] ?? 'valve');
      return;
    }
    model.mark(null);
    res?.set('', '');
    tgt = { ...TARGET[i]! };
    if (i === 3) water = Math.min(1, water + 0.34);
    if (tip) tip.textContent = easy || fromDemo ? N.exp.tips[i]! : '';
    k = i + 1;
    paint();
    if (k === 4 && !fromDemo) finish();
    if (k === 4 && fromDemo) res?.set('ok', N.exp.success);
  };

  const exp = new Exp({
    title: N.title,
    line: N.line,
    desc: N.desc,
    view: { pos: [x, top + 1.5, z - 3.3], target: [x, top + 0.72, z] },
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      levelRow(p, N.exp.easy, N.exp.normal, (e) => {
        easy = e;
        resetAll();
      });
      p.text(N.exp.how);
      const row = el('div', 'st-steps');
      stepBtns = N.exp.steps.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          demoT = -1;
          doStep(i);
        });
        row.appendChild(b);
        return b;
      });
      p.body.appendChild(row);
      tip = el('div', 'st-tip');
      p.body.appendChild(tip);
      mAbove = p.meter(N.exp.above);
      mBelow = p.meter(N.exp.below);
      p.body.appendChild(noteEl('exp'));
      askBox = el('div');
      p.body.appendChild(askBox);
      res = resultLine(p.body);
      const r2 = el('div', 'st-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        resetAll();
        demoT = 0;
        if (tip) tip.textContent = N.exp.demoLine;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', resetAll);
      r2.append(demo, again);
      p.body.appendChild(r2);
      explodeSlider(p, ex, UI.explode);
      p.body.appendChild(noteEl('simple'));
      inExp = true;
      resetAll();
    },
    after: (_x, p) => infoInto(p, STATIONS[N.id], A_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        const before = demoT;
        demoT += dt;
        for (let i = 0; i < 4; i++) {
          const at = 0.8 + i * 2.2;
          if (before < at && demoT >= at) doStep(i, true);
        }
        if (demoT > 10) demoT = -1;
      }
      idleT += dt;
    },
    exit: () => {
      inExp = false;
      ex.set(0, true);
      model.showLabels(true);
      demoT = -1;
      model.mark(null);
      stepBtns = [];
      tip = null;
      res = null;
      mAbove = mBelow = null;
      askBox = null;
      tgt = { valve: false, jet: false, p: 0, steam: 0, push: false };
    }
  });
  const station = STATIONS[N.id];
  c.kit.station({ id: N.id, title: N.title, pos: [x + Math.sin(s.yaw) * 1.4, z + Math.cos(s.yaw) * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.6, experience: exp, desc: station.desc });

  return {
    update(dt, t) {
      cur.p = ease(cur.p, tgt.p, dt, tgt.push ? 3.2 : 2.2);
      cur.steam = ease(cur.steam, tgt.steam, dt, 3);
      cur.water = ease(cur.water, water, dt, 2);
      model.set({ p: cur.p, valve: tgt.valve, jet: tgt.jet, steam: cur.steam, push: tgt.push && cur.p > 0.03, water: cur.water });
      model.update(dt, t);
      if (inExp) {
        ex.update(dt);
        model.showLabels(ex.value <= 0.15);
      }
      // 압력 막대(공기의 압력 = 1 눈금)
      mAbove?.set(1 / 1.1, N.exp.air);
      const below = 0.04 + cur.steam * 1.01;
      mBelow?.set(below / 1.1, cur.steam > 0.5 ? N.exp.steam : N.exp.vacuum);
      // 걷는 동안(체험 밖): 천천히 한 번 움직임을 되풀이해 보인다
      if (!res) {
        const ph = (t % 8) / 8;
        const i = ph < 0.35 ? 0 : ph < 0.5 ? 1 : ph < 0.75 ? 2 : 3;
        tgt = { ...TARGET[i]! };
        if (i === 3) water = (water + dt * 0.1) % 1;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
