// phone-quality 「불량품을 태운 날」: 받침 위 작은 생산 라인 모형(작업 다섯 칸 → 좋은 제품 상자 / 불량 상자)과 북쪽 벽의 1995년 패널.
// 그날의 장면(태우는 모습)은 그리지 않고 글과 패널로만 둔다. 체험: 불량이 생기는 칸을 고르고 「계속 돌리기」/「라인 세우기」로 돌려
// 뒤쪽 상자에 쌓이는 불량 수를 견준다. 라인 세우기는 검사 칸에서 불량을 보면 줄을 멈추고(경고등), 원인을 고친 뒤 다시 돌린다. 개수는 모형 값.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, light } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const QX = -6.8;
const QZ = -8.2;
const PH = 0.85;
const BELT_Y = PH + 0.1;
const X_IN = -1.5;
const X_END = 1.12;
const CELLS = [-1.2, -0.7, -0.2, 0.3, 0.8];
const INSPECT = 3;
const SPEED = 0.2;
const GAP = 0.75; // 초
const MAX_ITEMS = 24;
const PILE = 36;

interface Item {
  x: number;
  bad: boolean;
}

export function buildQuality(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.quality;
  boxPlinth(c, QX, QZ, 1.7, 0.5, PH);
  // 컨베이어(몸통 + 띠 + 롤러 끝)
  const belt = c.P.get('ph:belt', () => new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.8 }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(X_END - X_IN + 0.1, 0.06, 0.22), c.M.frame);
  body.position.set(QX + (X_IN + X_END) / 2, PH + 0.04, QZ);
  const top = new THREE.Mesh(new THREE.BoxGeometry(X_END - X_IN + 0.06, 0.012, 0.18), belt);
  top.position.set(QX + (X_IN + X_END) / 2, BELT_Y - 0.016, QZ);
  c.statics.add(body, top);
  for (const x of [X_IN, X_END]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), c.M.caseSilver);
    r.rotation.x = Math.PI / 2;
    r.position.set(QX + x, BELT_Y - 0.03, QZ);
    c.statics.add(r);
  }
  // 작업 칸(문 꼴 틀 + 머리) — 칸마다 상태 등
  CELLS.forEach((x, i) => {
    for (const dz of [-0.13, 0.13]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.025), c.M.caseGrey);
      p.position.set(QX + x, BELT_Y + 0.12, QZ + dz);
      c.statics.add(p);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.3), c.M.caseGrey);
    beam.position.set(QX + x, BELT_Y + 0.26, QZ);
    const tool = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.06), i === INSPECT ? c.M.glowSoft : c.M.caseBlack);
    tool.position.set(QX + x, BELT_Y + 0.21, QZ);
    c.statics.add(beam, tool);
    tags.push({ text: `${i + 1} ${T.cells[i]}`, pos: [QX + x, BELT_Y + 0.36, QZ], color: i === INSPECT ? 0x9ff0e6 : undefined });
  });
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), CELLS.length);
  const m4 = new THREE.Matrix4();
  CELLS.forEach((x, i) => {
    lamps.setMatrixAt(i, m4.makeTranslation(QX + x, BELT_Y + 0.3, QZ + 0.13));
    lamps.setColorAt(i, new THREE.Color(OK));
  });
  c.kit.root.add(lamps);
  // 경고등 기둥(줄이 돌면 초록, 멈추면 빨강)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), c.M.caseSilver);
  pole.position.set(QX - 1.6, PH + 0.25, QZ - 0.3);
  c.statics.add(pole);
  const andonMat = emissive(OK, 3);
  const andon = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 16), andonMat);
  andon.position.set(QX - 1.6, PH + 0.55, QZ - 0.3);
  c.kit.root.add(andon);
  // 상자 둘(좋은 제품 · 불량)
  const crate = c.P.get('ph:crate', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9a77a : 0x8a6d4a, roughness: 0.85 }));
  const bins: [number, number][] = [
    [QX + 1.42, QZ - 0.2],
    [QX + 1.42, QZ + 0.2]
  ];
  for (const [bx, bz] of bins) {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.32), crate);
    floor.position.set(bx, PH + 0.01, bz);
    c.statics.add(floor);
    for (const [w, d, ox, oz] of [
      [0.34, 0.02, 0, -0.15],
      [0.34, 0.02, 0, 0.15],
      [0.02, 0.32, -0.16, 0],
      [0.02, 0.32, 0.16, 0]
    ] as const) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), crate);
      s.position.set(bx + ox, PH + 0.06, bz + oz);
      c.statics.add(s);
    }
  }
  tags.push({ text: T.good, pos: [bins[0]![0], PH + 0.26, bins[0]![1]], color: 0x29d3bf }, { text: T.bad, pos: [bins[1]![0], PH + 0.26, bins[1]![1]], color: 0xff5a4a });
  tags.push({ text: EARLY.common.modelCount, pos: [QX - 0.9, PH + 0.04, QZ + 0.53], pitch: 0.5, color: 0x8a9aa0 });
  // 줄 위 제품(인스턴스) + 상자 속 더미 둘
  const itemGeo = new THREE.BoxGeometry(0.1, 0.018, 0.055);
  itemGeo.translate(0, 0.009, 0);
  const itemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 });
  const items = new THREE.InstancedMesh(itemGeo, itemMat, MAX_ITEMS);
  items.count = 0;
  c.kit.root.add(items);
  const piles = [new THREE.InstancedMesh(itemGeo, itemMat, PILE), new THREE.InstancedMesh(itemGeo, itemMat, PILE)];
  piles.forEach((p) => {
    p.count = 0;
    c.kit.root.add(p);
  });
  light(c, [QX, 5.6, QZ + 2.6], [QX, PH + 0.2, QZ], { intensity: 180, angle: 0.4, lens: 'mid' });
  // 북쪽 벽 1995년 패널(글만 — 그날의 장면은 그리지 않는다)
  c.kit.panel({ title: T.panelTitle, kicker: T.title, body: T.panelBody, color: 0xff8a6a, pos: [QX, -14.94], rotY: 0, width: 3.0, ratio: 0.5, y: 2.3 });

  // ── 시뮬레이션 ──
  const list: Item[] = [];
  let running = true;
  let spawnT = 0;
  let fault = 2;
  let faultOn = false;
  let mode = 1;
  let stopT = 0;
  let fixed = false;
  let fixedT = 0;
  let good = 0;
  let bad = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let countEl: HTMLElement | null = null;
  let pick: { set(i: number): void } | null = null;
  let modePick: { set(i: number): void } | null = null;
  const demo = new Demo();
  const cGood = new THREE.Color(c.bright ? 0x8d96a3 : 0xb7c0cc);
  const cBad = new THREE.Color(0xff4a3a);
  const col = new THREE.Color();
  const reset = (): void => {
    list.length = 0;
    good = 0;
    bad = 0;
    faultOn = false;
    running = true;
    stopT = 0;
    fixed = false;
    spawnT = 0;
    card?.set('—', T.running, '');
  };
  const pileAt = (k: number, i: number, m: THREE.Matrix4): THREE.Matrix4 => {
    const [bx, bz] = bins[k]!;
    const layer = Math.floor(i / 4);
    const slot = i % 4;
    return m.makeTranslation(bx - 0.06 + (slot % 2) * 0.12, PH + 0.025 + layer * 0.02, bz - 0.07 + Math.floor(slot / 2) * 0.14);
  };
  const draw = (): void => {
    items.count = list.length;
    list.forEach((it, i) => {
      items.setMatrixAt(i, m4.makeTranslation(QX + it.x, BELT_Y - 0.01, QZ));
      items.setColorAt(i, it.bad ? cBad : cGood);
    });
    items.instanceMatrix.needsUpdate = true;
    if (items.instanceColor) items.instanceColor.needsUpdate = true;
    const n = [Math.min(PILE, good), Math.min(PILE, bad)];
    piles.forEach((p, k) => {
      p.count = n[k]!;
      for (let i = 0; i < p.count; i++) {
        p.setMatrixAt(i, pileAt(k, i, m4));
        p.setColorAt(i, k ? cBad : cGood);
      }
      p.instanceMatrix.needsUpdate = true;
      if (p.instanceColor) p.instanceColor.needsUpdate = true;
    });
    CELLS.forEach((_, i) => lamps.setColorAt(i, col.set(faultOn && i === fault ? 0xff4a3a : !running && i === INSPECT ? 0xffb020 : OK)));
    lamps.instanceColor!.needsUpdate = true;
    andonMat.emissive.set(running ? OK : 0xff4a3a);
    andonMat.color.set(running ? OK : 0xff4a3a);
    if (countEl) countEl.textContent = T.count(good, bad);
  };
  const stopLine = (): void => {
    running = false;
    stopT = 3.2;
    card?.set('■', T.stopped, '');
  };
  const step = (dt: number): void => {
    if (!running) {
      stopT -= dt;
      if (stopT <= 0) {
        // 원인을 고치고, 줄 위에 이미 생긴 불량은 꺼내 불량 상자로 옮긴 뒤 다시 돌린다
        faultOn = false;
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i]!.bad) {
            list.splice(i, 1);
            bad++;
          }
        }
        fixed = true;
        running = true;
        card?.set('▶', T.fixed, '');
        fixedT = 2.5;
      }
      return;
    }
    spawnT -= dt;
    if (spawnT <= 0 && list.length < MAX_ITEMS) {
      spawnT = GAP;
      list.push({ x: X_IN, bad: false });
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i]!;
      const x0 = it.x;
      it.x += SPEED * dt;
      if (faultOn && x0 < CELLS[fault]! && it.x >= CELLS[fault]!) it.bad = true;
      // 검사 칸에서 불량을 보면(라인 세우기) 줄을 멈춘다. 포장 칸 불량은 상자에 닿을 때 본다
      const seeAt = fault > INSPECT ? X_END : CELLS[INSPECT]!;
      if (mode === 1 && it.bad && x0 < seeAt && it.x >= seeAt && running) stopLine();
      if (it.x >= X_END) {
        list.splice(i, 1);
        if (it.bad) bad++;
        else good++;
        if (good > PILE * 2) good = PILE;
      }
    }
    if (faultOn && mode === 0 && bad >= 3) {
      const [a, b] = T.resultKeep;
      card?.set(String(bad), a!, b);
    }
    if (fixed && mode === 1) {
      fixedT -= dt;
      if (fixedT <= 0) {
        const [a, b] = T.resultStop;
        card?.set(String(bad), a!, b);
        fixed = false;
      }
    }
  };
  draw();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      x.panel.text([T.pickCell], 'mk-exp-note');
      pick = x.panel.choices(T.cells.map((s, i) => `${i + 1} ${s}`), (i) => ((fault = i), demo.stop()), fault);
      x.panel.text([T.modeLabel], 'mk-exp-note');
      modePick = x.panel.choices(T.modes, (i) => ((mode = i), demo.stop()), mode);
      x.panel.button(T.start, () => {
        demo.stop();
        faultOn = true;
        fixed = false;
      }, true);
      x.panel.button(EARLY.common.reset, () => (demo.stop(), reset()));
      card = x.panel.card();
      countEl = x.panel.text([T.count(good, bad)]);
      demoButton(x, () =>
        demo.start([
          [0, () => (reset(), (fault = 1), (mode = 0), pick?.set(1), modePick?.set(0))],
          [2.5, () => (faultOn = true)],
          [13, () => (reset(), (mode = 1), modePick?.set(1))],
          [15.5, () => (faultOn = true)]
        ])
      );
      tail(x, T);
      reset();
      x.focus({ pos: [QX + 0.1, PH + 1.2, QZ + 2.5], target: [QX, PH + 0.15, QZ] });
      x.setOrbitLimits(1.2, 5.5);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      countEl = null;
      pick = modePick = null;
    }
  };
  c.kit.station({ id: 'phone-quality', title: T.title, pos: [QX, QZ], object: new THREE.Group(), pedestal: 'none', collide: 0, reach: 2.8, bubbleY: 1.8, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      step(Math.min(dt, 0.25));
      draw();
    }
  };
}

const OK = 0x29d3bf;
