// machine-cromford 「크럼퍼드 공장과 뮬」(주인) — 받침 위 세 층 공장 모형(앞벽을 열 수 있음), 오른쪽 수차(물이 흐르며 돎)와 물길 둘(개울 · 광산 배수로),
// 안에는 층마다 수력 방적기(작은 틀)와 둘째 층의 뮬(수레가 오감). 수차 굴대 → 세운 축으로 힘이 올라간다.
// 체험 두 가지: 「날실과 씨실」(실 카드를 고르고 그 실을 잣는 방적기를 누름 — 틀리면 그 기계에 붉은 고리) ·
// 「방적기 연표」(사건 카드 다섯을 앞선 일부터 — 맞을 때마다 공장 창에 불이 하나씩, 틀리면 까닭). 시범 보기는 고른 체험을 스스로 마친다.
// 글은 data.ts 의 CROM(M2-004·013·014·019~031). 「산업 혁명」은 여섯 물음 「그래서」 칸에 풀이와 함께 한 번(J-09).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, canvasTex, A_COLOR, WATER } from '../common';
import { CROM, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frame, frontView, row, box, cyl, spokedWheel, Timeline } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = CROM.exp;
const L = CROM.labels;
const BW = 1.0; // 공장 너비(x)
const BD = 0.5; // 깊이(z)
const FH = 0.3; // 층 높이
const BX = -0.3; // 공장 가운데 x
const WX = 0.38; // 수차 x
const WR = 0.26;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, CROM.title, CROM.part, 1.36);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  // ── 공장 건물: 뒷벽·옆벽·바닥 셋·지붕(앞벽은 따로 — 열 수 있음) ──
  const stone = c.P.get('mc:millStone', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9b48e : 0x7a6a52, roughness: 0.9 }));
  body.add(box(stone, [BW, FH * 3, 0.03], [BX, (FH * 3) / 2, -BD / 2]));
  for (const sx of [-1, 1]) body.add(box(stone, [0.03, FH * 3, BD], [BX + (sx * BW) / 2, (FH * 3) / 2, 0]));
  for (let k = 0; k < 3; k++) body.add(box(M.woodDark, [BW, 0.02, BD], [BX, k * FH + 0.01, 0]));
  // 박공지붕: 세모 기둥(축 x, 꼭짓점 위). 세모 밑변이 깊이 BD 를 덮고 높이는 0.55배로 낮춘다
  const rr = (BD / 2 + 0.03) / Math.sin((Math.PI * 2) / 3);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, BW + 0.06, 3, 1), c.P.get('mc:slate', () => new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.7 })));
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = -Math.PI / 2;
  roof.scale.set(1, 1, 0.55);
  roof.position.set(BX, FH * 3 + rr * 0.5 * 0.55, 0);
  body.add(roof);
  // 앞벽(창 무늬) — 창빛은 층마다 켜진다(연표 체험)
  const winTex = canvasTex(256, 256, (gx) => {
    gx.fillStyle = c.bright ? '#c9b48e' : '#7a6a52';
    gx.fillRect(0, 0, 256, 256);
    gx.fillStyle = '#2a2420';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) gx.fillRect(14 + k * 40, 20 + r * 85, 26, 46);
  });
  const front = new THREE.Mesh(new THREE.BoxGeometry(BW, FH * 3, 0.03), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.85 }));
  front.position.set(BX, (FH * 3) / 2, BD / 2);
  const frontHold = new THREE.Group();
  frontHold.add(front);
  body.add(frontHold);
  // 창빛(층마다 한 줄 — 앞벽 바로 앞)
  const lamps: THREE.MeshStandardMaterial[] = [];
  for (let r = 0; r < 5; r++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x3a3028, emissive: 0xffc86a, emissiveIntensity: 0, roughness: 0.5 });
    lamps.push(m);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.06), m);
    strip.position.set(BX - 0.4 + r * 0.2, FH * 3 + 0.02, BD / 2 + 0.02);
    frontHold.add(strip);
  }
  // ── 안: 층마다 수력 방적기 두 대(작은 틀), 둘째 층에 뮬(긴 틀 + 수레) ──
  const frames: THREE.Group[] = [];
  const fg: THREE.BufferGeometry[] = [];
  for (const k of [0, 2]) {
    for (const dx of [-0.24, 0.16]) {
      const b = new THREE.BoxGeometry(0.28, 0.12, 0.14);
      b.translate(BX + dx, k * FH + 0.08, -0.05);
      fg.push(b);
    }
  }
  const wfMesh = new THREE.Mesh(mergeGeometries(fg, false)!, M.paint);
  const wfHold = new THREE.Group();
  wfHold.add(wfMesh);
  body.add(wfHold);
  frames.push(wfHold);
  const muleHold = new THREE.Group();
  body.add(muleHold);
  muleHold.add(box(M.iron, [0.8, 0.05, 0.08], [BX, FH + 0.06, -0.14]));
  const muleCar = box(M.wood, [0.06, 0.08, 0.3], [BX - 0.3, FH + 0.07, 0.02]);
  muleHold.add(muleCar);
  frames.push(muleHold);
  // 세운 축(수차 쪽 벽 안)
  const upright = cyl(M.steel, 0.012, FH * 3 - 0.04, [BX + BW / 2 - 0.08, (FH * 3) / 2, -0.15], 'y', 8);
  body.add(upright);
  // ── 수차 + 굴대 + 물길 둘 ──
  const wheelHold = new THREE.Group();
  wheelHold.position.set(WX, WR + 0.04, 0.02);
  body.add(wheelHold);
  const wheel = spokedWheel(WR, 0.014, 8, M.wood, 0.03);
  wheel.rotation.y = Math.PI / 2;
  wheelHold.add(wheel);
  const paddles: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const p = new THREE.BoxGeometry(0.1, 0.06, 0.008);
    p.rotateX(a);
    p.translate(0, Math.cos(a) * (WR - 0.03), Math.sin(a) * (WR - 0.03));
    paddles.push(p);
  }
  const pad = new THREE.Mesh(mergeGeometries(paddles, false)!, M.woodDark);
  wheel.add(pad);
  pad.rotation.y = -Math.PI / 2;
  body.add(cyl(M.iron, 0.014, WX - (BX + BW / 2) + 0.04, [(WX + BX + BW / 2) / 2, WR + 0.04, 0.02], 'x', 8));
  // 물길: 개울(뒤 → 앞, 수차 밑) · 광산 배수로(왼쪽 뒤에서 합류)
  const trough = c.P.get('mc:trough', () => new THREE.MeshStandardMaterial({ color: 0x6b6254, roughness: 0.9 }));
  body.add(box(trough, [0.16, 0.03, 1.2], [WX, 0.015, 0]));
  for (const sx of [-1, 1]) body.add(box(trough, [0.02, 0.08, 1.2], [WX + sx * 0.08, 0.04, 0]));
  body.add(box(trough, [0.9, 0.03, 0.1], [WX - 0.5, 0.015, -0.48]));
  for (const sz of [-1, 1]) body.add(box(trough, [0.9, 0.06, 0.02], [WX - 0.5, 0.03, -0.48 + sz * 0.05]));
  const wtex = canvasTex(64, 256, (gx) => {
    const gr = gx.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, '#2f6fae');
    gr.addColorStop(0.5, '#8ccaf4');
    gr.addColorStop(1, '#2f6fae');
    gx.fillStyle = gr;
    gx.fillRect(0, 0, 64, 256);
    gx.fillStyle = 'rgba(255,255,255,.4)';
    for (let i = 0; i < 14; i++) gx.fillRect((i * 23) % 60, (i * 71) % 256, 3, 20);
  });
  wtex.wrapS = wtex.wrapT = THREE.RepeatWrapping;
  wtex.repeat.set(1, 3);
  const waterM = new THREE.MeshStandardMaterial({ color: WATER, map: wtex, emissive: 0x2a6aa0, emissiveMap: wtex, emissiveIntensity: c.bright ? 0.25 : 0.6, roughness: 0.2 });
  const w1 = new THREE.PlaneGeometry(0.13, 1.2);
  w1.rotateX(-Math.PI / 2);
  w1.translate(WX, 0.05, 0);
  const w2 = new THREE.PlaneGeometry(0.08, 0.86);
  w2.rotateX(-Math.PI / 2);
  w2.rotateY(Math.PI / 2);
  w2.translate(WX - 0.5, 0.045, -0.48);
  const water = new THREE.Mesh(mergeGeometries([w1, w2], false)!, waterM);
  g.add(water);
  // 물길 이름 자리(이름표 대신 떼어 보기 이름표)
  const streamTag = new THREE.Object3D();
  streamTag.position.set(WX, 0.06, -0.5);
  const drainTag = new THREE.Object3D();
  drainTag.position.set(WX - 0.85, 0.06, -0.48);
  body.add(streamTag, drainTag);
  collapseKeep(body, [frontHold, wfHold, muleHold, wheelHold, upright, streamTag, drainTag]);

  const ex = new Explode(
    [
      { obj: frontHold, dir: [-1, 0, 0.35], dist: 1.15, label: L.mill, labelOffset: [0, 0.55, 0] },
      { obj: wfHold, dir: [0, 0, 1], dist: 0.32, label: L.frame },
      { obj: muleHold, dir: [0, 0.1, 1], dist: 0.38, label: L.mule },
      { obj: wheelHold, dir: [1, 0, 0], dist: 0.2, label: L.wheel },
      { obj: streamTag, dir: [0, 1, 0], dist: 0.06, label: L.stream, labelOffset: [0, 0.05, 0] },
      { obj: drainTag, dir: [0, 1, 0], dist: 0.06, label: L.drain, labelOffset: [0, 0.05, 0] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  const marker = new Marker(0.08);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let mode = 0;
  let yarnSel = -1;
  const placed = [false, false];
  let order: number[] = [];
  let shuffled: number[] = [0, 3, 1, 4, 2];
  let okYarn = false;
  let okTime = false;
  let open = false;
  let exs: { set(k: number): void } | null = null;
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement } | null = null;

  const markOn = (m: number): void => {
    // m: 0 수력 방적기 · 1 뮬
    if (m === 0) marker.at(g, [BX - 0.04, 2 * FH + 0.12, BD / 2 + 0.06], 0);
    else marker.at(g, [BX, FH + 0.1, BD / 2 + 0.06], 0);
  };
  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    if (mode === 0) {
      h.appendChild(el('p', 'mk-exp-note', T.howYarn));
      const cards = el('div', 'mc-cards');
      const ca = el('div', 'col');
      const cb = el('div', 'col');
      T.yarns.forEach((y, i) => {
        const b = el('button', placed[i] ? 'done' : i === yarnSel ? 'sel' : '', `${y.t} — ${y.d}`);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (placed[i]) return;
          yarnSel = i;
          render();
        });
        ca.appendChild(b);
      });
      T.machines.forEach((m, i) => {
        const b = el('button', '', easy ? `${m} · ${T.hints[i]!.split(': ')[1]}` : m);
        b.type = 'button';
        b.addEventListener('click', () => pickMachine(i));
        cb.appendChild(b);
      });
      cards.append(ca, cb);
      h.appendChild(cards);
    } else {
      h.appendChild(el('p', 'mk-exp-note', T.howTime));
      const done = el('div', 'mc-steps');
      order.forEach((i, k) => {
        const b = el('button', 'done', `${k + 1}. ${T.cards[i]!.t}`);
        b.type = 'button';
        done.appendChild(b);
      });
      if (order.length) h.appendChild(done);
      const left = el('div', 'mc-cards');
      left.style.gridTemplateColumns = '1fr';
      const col = el('div', 'col');
      for (const i of shuffled) {
        if (order.includes(i)) continue;
        const cd = T.cards[i]!;
        const b = el('button', '', easy ? `${cd.y} · ${cd.t}` : cd.t);
        b.type = 'button';
        b.addEventListener('click', () => pickCard(i));
        col.appendChild(b);
      }
      left.appendChild(col);
      h.appendChild(left);
    }
  };
  const pickMachine = (m: number): void => {
    if (!ui) return;
    if (yarnSel < 0) {
      ui.res.set('info', T.pickYarn);
      return;
    }
    // 날실(0) → 수력 방적기(0), 씨실(1) → 뮬(1)
    if (yarnSel === m) {
      placed[yarnSel] = true;
      marker.hide();
      const msg = fill(T.placed, { 실: T.yarns[yarnSel]!.t, 기계: T.machines[m]! });
      yarnSel = -1;
      if (placed[0] && placed[1]) {
        okYarn = true;
        ui.res.set('ok', T.okYarn);
        demo = false;
      } else ui.res.set('info', msg);
    } else {
      markOn(m);
      ui.res.set('bad', yarnSel === 1 ? T.failWeft : T.failWarp);
    }
    render();
  };
  const pickCard = (i: number): void => {
    if (!ui) return;
    const want = order.length;
    if (i === want) {
      order.push(i);
      marker.hide();
      if (order.length === T.cards.length) {
        okTime = true;
        ui.res.set('ok', T.okTime);
        demo = false;
      } else ui.res.set('info', `${order.length} / ${T.cards.length}`);
    } else {
      marker.at(g, [BX, FH * 3 + 0.05, BD / 2 + 0.06], 0);
      ui.res.set('bad', T.failTime);
    }
    render();
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    yarnSel = -1;
    placed[0] = placed[1] = false;
    order = [];
    shuffled = [0, 3, 1, 4, 2];
    okYarn = okTime = false;
    marker.hide();
    ui?.res.set('', '');
    render();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    if (mode === 0) {
      ui?.res.set('info', T.demo);
      tl.add(0.8, () => {
        yarnSel = 0;
        render();
      });
      tl.add(0.9, () => pickMachine(0));
      tl.add(0.9, () => {
        yarnSel = 1;
        render();
      });
      tl.add(0.9, () => pickMachine(1));
    } else {
      ui?.res.set('info', T.demoTime);
      for (let k = 0; k < T.cards.length; k++) tl.add(0.8, () => pickCard(k));
    }
  };

  const view = frontView(f, 2.6, 1.3, 0.5, 0.05);
  const exp = new Exp({
    title: CROM.title,
    line: CROM.line,
    desc: CROM.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        resetRun();
      });
      p.choices(T.modes, (i) => {
        mode = i;
        resetRun();
      }, mode);
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      ui = { res, host };
      const [wallBtn] = row(p.body, [
        [T.open, () => {
          open = !open;
          wallBtn!.textContent = open ? T.close : T.open; // 열면 「공장 벽 닫기」로
          if (exs) exs.set(open ? 1 : 0);
          else ex.set(open ? 1 : 0);
        }],
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      exs = explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[CROM.id], A_COLOR),
    exit: () => {
      resetRun();
      open = false;
      ex.set(0, true);
      ui = null;
      setHook('__mcA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    mode: (i: number) => {
      mode = i;
      resetRun();
    },
    yarn: (i: number) => {
      yarnSel = i;
      render();
    },
    machine: (i: number) => pickMachine(i),
    card: (i: number) => pickCard(i),
    state: () => ({ id: CROM.id, easy, demo, mode, yarnSel, placed: [...placed], order: [...order], okYarn, okTime, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: CROM.id, title: CROM.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.55, experience: exp, desc: CROM.desc });

  let mt = 0;
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      wheel.rotation.x -= dt0 * 0.8;
      wtex.offset.y += dt0 * 0.6;
      upright.rotation.y += dt0 * 2;
      mt += dt0;
      muleCar.position.x = BX - 0.3 + (0.5 + 0.5 * Math.sin(mt * 0.9)) * 0.55;
      const lit = mode === 1 ? order.length : okYarn ? 5 : 0;
      lamps.forEach((m, i) => (m.emissiveIntensity = i < lit ? 2.2 : 0));
      void okTime;
    },
    dispose() {
      setHook('__mcA', null);
    }
  };
}
