// steam-watt-build 「와트 기관을 뜯어 봐요」 — 둥근 받침 위 와트 회전 기관 모형(단순하게 그린 모형, 값 표 T1-084 의 부품).
// 걷는 동안: 천천히 돌며 위·아래 증기 밸브가 번갈아 켜지고, 조속기가 돈다.
// 체험: 「떼어 보기」 손잡이(조속기 → 플라이휠 → 태양·행성 톱니바퀴 → 평행 운동 장치 → 흔들보 → 공기 펌프 → 응축기 → 실린더),
//   「부품 이어 붙이기」: 잇는 장치(사슬 / 평행 운동 장치)와 바꾸는 장치(크랭크 / 태양·행성 톱니바퀴)를 골라 「움직여 보기」.
//   사슬 → failChain(T1-089) + 붉은 고리, 크랭크 → infoCrank(T1-092), 평행 운동 장치 + 태양·행성 톱니바퀴 → success.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, plinthFor, A_COLOR, GAS } from '../common';
import { WATT_BUILD, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { WattModel } from '../engine/models';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';

const W = WATT_BUILD;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const k = 0.55;
  const model = new WattModel(c, k);
  model.group.position.set(x - 0.15 * k, top, z);
  model.group.rotation.y = s.yaw;
  c.kit.root.add(model.group);
  // 공용 Explode 는 첫 부품의 이름표 자리를 셀 때 부모의 세계 행렬이 묵은 값이면 엉뚱한 곳에 둔다 — 먼저 맞춰 둔다
  model.group.updateMatrixWorld(true);
  const ex = new Explode(model.explodeParts(), { bright: c.bright, color: A_COLOR, labelH: 0.15 });
  model.group.add(ex.labels);
  tags.add(W.title, [x, top + 1.72, z + 0.05], { yaw: s.yaw, color: A_COLOR });
  light(c, [x, 5.6, z + 2.4], [x, top + 0.7, z], { intensity: 170, angle: 0.36, lens: 'warm', color: GAS, shadow: true });

  let inExp = false;
  let running = true;
  let phi = 0;
  let speed = 1.1;
  let link: 'parallel' | 'chain' = 'parallel';
  let conv: 'sun' | 'crank' = 'sun';
  let easy = true;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let demoT = -1;
  let linkSeg: { set(i: number): void } | null = null;
  let convSeg: { set(i: number): void } | null = null;

  const setTip = (t: string): void => {
    if (tip) tip.textContent = easy ? t : '';
  };
  const pickLink = (i: number): void => {
    link = i === 0 ? 'chain' : 'parallel';
    running = false;
    model.mark(null);
    res?.set('', '');
    setTip(i === 0 ? W.exp.tipChain : W.exp.tipParallel);
  };
  const pickConv = (i: number): void => {
    conv = i === 0 ? 'crank' : 'sun';
    running = false;
    model.mark(null);
    res?.set('', '');
    setTip(i === 0 ? W.exp.tipCrank : W.exp.tipSun);
  };
  const run = (): void => {
    model.mark(null);
    if (link === 'chain') {
      running = false;
      res?.set('bad', W.exp.failChain);
      model.mark('chain');
      return;
    }
    running = true;
    if (conv === 'crank') {
      res?.set('info', W.exp.infoCrank);
      return;
    }
    res?.set('ok', W.exp.success);
  };

  const exp = new Exp({
    title: W.title,
    line: W.line,
    desc: W.desc,
    view: { pos: [x + 0.2, top + 1.4, z + 3.2], target: [x + 0.1, top + 0.68, z] },
    orbit: [1.4, 5],
    build: (_x, p) => {
      ensureCss();
      inExp = true;
      running = false;
      link = 'parallel';
      conv = 'sun';
      explodeSlider(p, ex, UI.explode);
      p.body.appendChild(el('div', 'st-sec', W.exp.title));
      levelRow(p, W.exp.easy, W.exp.normal, (e) => {
        easy = e;
        if (!easy && tip) tip.textContent = '';
      });
      p.text(W.exp.how);
      p.body.appendChild(el('div', 'st-sec', W.exp.link));
      linkSeg = p.choices(W.exp.links, pickLink, 1);
      p.body.appendChild(el('div', 'st-sec', W.exp.conv));
      convSeg = p.choices(W.exp.convs, pickConv, 1);
      tip = el('div', 'st-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'st-row');
      const go = el('button', 'mk-btn mk-btn-primary', UI.run);
      go.type = 'button';
      go.addEventListener('click', () => {
        demoT = -1;
        run();
      });
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        demoT = 0;
        easy = true;
        if (tip) tip.textContent = W.exp.demoLine;
      });
      row.append(go, demo);
      p.body.appendChild(row);
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => infoInto(p, STATIONS[W.id], A_COLOR),
    update: (dt) => {
      ex.update(dt);
      model.showLabels(ex.value <= 0.15);
      if (demoT < 0) return;
      const before = demoT;
      demoT += dt;
      const at = (t: number): boolean => before < t && demoT >= t;
      if (at(0.4)) {
        linkSeg?.set(0);
        pickLink(0);
      }
      if (at(2.6)) run();
      if (at(5.0)) {
        linkSeg?.set(1);
        pickLink(1);
      }
      if (at(7.0)) {
        convSeg?.set(0);
        pickConv(0);
      }
      if (at(8.6)) run();
      if (at(11.2)) {
        convSeg?.set(1);
        pickConv(1);
      }
      if (at(12.8)) {
        run();
        demoT = -1;
      }
    },
    exit: () => {
      inExp = false;
      running = true;
      link = 'parallel';
      conv = 'sun';
      demoT = -1;
      ex.set(0, true);
      model.showLabels(true);
      model.mark(null);
      res = null;
      tip = null;
      linkSeg = convSeg = null;
    }
  });
  c.kit.station({ id: W.id, title: W.title, pos: [x + Math.sin(s.yaw) * 1.4, z + Math.cos(s.yaw) * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, experience: exp, desc: STATIONS[W.id].desc });

  return {
    update(dt, t) {
      speed = running ? 1.1 : 0;
      phi += dt * speed;
      const ph = ((phi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const up = ph < Math.PI; // 0 ~ π: 피스톤이 오름(아래 증기 + 위 응축기)
      model.set({
        mode: 'rotary',
        phi,
        link,
        conv,
        fly: true,
        gov: true,
        su: running && !up,
        cl: running && !up,
        sl: running && up,
        cu: running && up,
        top: running ? (up ? 0.1 : 1) : 0.6,
        bot: running ? (up ? 1 : 0.1) : 0.6,
        hot: 1,
        throttle: 0.55,
        spread: running ? 0.45 : 0.1,
        govAngle: (model.state.govAngle + dt * speed * 3) % (Math.PI * 2)
      });
      model.update(dt, t);
      void inExp;
    },
    dispose() {
      exp.exit();
    }
  };
}
