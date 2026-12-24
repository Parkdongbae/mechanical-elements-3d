// phone-dial 회전 다이얼: 숫자 구멍을 멈춤쇠까지 돌렸다 놓으면 용수철로 돌아오면서 접점이 숫자만큼 열렸다 닫혀 전류가 끊겨요(흔히 쓰인 방식: 1은 한 번 … 0은 열 번, 1초에 10번).
// 끊김은 선 위 그래프에 나타나고, 끊김 하나마다 옆의 자동 교환기 팔이 한 단계 올라가요(단순하게 그린 모형).
// 다이얼이 실제보다 크게 그려진 모형이다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, B_COLOR, CURRENT, OK_COLOR, BAD_COLOR, creamBack, inkCss, ease, light, statusLine, subHead, Demo, Exp, addStation, addNote, levelChoice, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, clearBoard, loc, mesh, panelView, stand, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';

const S = TEXT.dial;
const SLOT = SLOTS['phone-dial']!;

const DEG = Math.PI / 180;
/** 다이얼 가운데(받침 윗면 기준) */
const DX = -0.62;
const DY = 0.86;
const R_DISC = 0.5;
const R_HOLE = 0.056;
const R_RING = 0.355;
/** 멈춤쇠 자리(수학 각도, 보는 쪽에서 반시계 방향이 +) — 오른쪽 아래 */
const STOP = -42 * DEG;
/** 숫자 d(1~10, 10 이 0) 구멍을 멈춤쇠까지 돌리는 각도(도) */
const travel = (d: number): number => 40 + 30 * d;
const holeAngle = (d: number): number => STOP + travel(d) * DEG;
const RETURN_SPEED = 300; // 도/초 — 구멍 간격 30°마다 한 번이라 1초에 10번
const labelOf = (d: number): string => (d === 10 ? '0' : String(d));

interface Seg {
  a: number;
  b: number;
}

export function buildDial(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.25, 0.62, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // ── 정적: 뒷판·다이얼 집·접점 상자 ──
  box(2.5, 1.6, 0.05, M.wood, 0, 0.8, -0.2, st);
  box(2.56, 0.06, 0.12, M.frame, 0, 1.62, -0.2, st);
  cyl(R_DISC + 0.07, R_DISC + 0.07, 0.09, M.ebonite, DX, DY, -0.02, st, 40).rotation.x = Math.PI / 2;
  // 다이얼 집 앞 테(황동)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R_DISC + 0.06, 0.012, 8, 48), M.brass);
  rim.position.set(DX, DY, 0.045);
  st.add(rim);
  cyl(0.05, 0.05, 0.06, M.brass, DX, DY, 0.09, st, 14).rotation.x = Math.PI / 2; // 가운데 마개
  // 접점 상자 받침
  box(0.62, 0.34, 0.08, M.frame, 0.62, 0.58, -0.13, st);
  // 교환기 팔 기둥(자동 교환기 옆 작은 판)
  box(0.12, 0.8, 0.04, M.frame, 0.17, 0.5, -0.15, st);
  for (let i = 0; i < 6; i++) box(0.014, 0.014, 0.06, M.cord, 0.55 + i * 0.05, 0.4, -0.14, st);

  // 숫자판(고정): 구멍 뒤에 숫자가 보임
  const plate = new Board(512, 512, 2 * (R_DISC + 0.01), 2 * (R_DISC + 0.01), (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = c.bright ? '#f2e8cf' : '#2a2018';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = inkCss(c.bright);
    g.font = `800 56px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let d = 1; d <= 10; d++) {
      const a = holeAngle(d);
      const rr = (R_RING / (R_DISC + 0.01)) * (w / 2);
      g.fillText(labelOf(d), w / 2 + Math.cos(a) * rr, h / 2 - Math.sin(a) * rr + 2);
    }
  });
  clearBoard(plate);
  plate.mesh.position.set(DX, DY, 0.05);
  dyn.add(plate.mesh);

  // 돌아가는 다이얼 원판(구멍 열 개)
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R_DISC, 0, Math.PI * 2, false);
  for (let d = 1; d <= 10; d++) {
    const a = holeAngle(d);
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * R_RING, Math.sin(a) * R_RING, R_HOLE, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const disc = new THREE.Group();
  disc.position.set(DX, DY, 0.065);
  const discMesh = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 20 }), M.brass, 0, 0, 0, disc);
  void discMesh;
  // 고른 구멍 표시 고리
  const markMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, emissive: CURRENT, emissiveIntensity: c.bright ? 1.6 : 2.8, roughness: 0.5 });
  const mark = mesh(new THREE.TorusGeometry(R_HOLE + 0.012, 0.01, 8, 24), markMat, 0, 0, 0.026, disc);
  dyn.add(disc);

  // 손가락 멈춤쇠
  const stop = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), M.iron, DX + Math.cos(STOP) * (R_DISC - 0.02), DY + Math.sin(STOP) * (R_DISC - 0.02), 0.1, dyn);
  stop.rotation.z = STOP + Math.PI / 2 + 0.3;

  // 접점 한 쌍: 고정 막대 + 움직이는 막대(열리면 올라감) + 전류 표시등
  const contactGrp = new THREE.Group();
  const fixedBar = mesh(new THREE.BoxGeometry(0.34, 0.025, 0.05), M.copper, 0.62, 0.52, -0.06, contactGrp);
  void fixedBar;
  const moveBar = new THREE.Group();
  moveBar.position.set(0.45, 0.55, -0.06);
  mesh(new THREE.BoxGeometry(0.34, 0.025, 0.05), M.brass, 0.17, 0, 0, moveBar);
  contactGrp.add(moveBar);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: CURRENT, emissiveIntensity: 2, roughness: 0.5 });
  mesh(new THREE.SphereGeometry(0.04, 12, 10), lampMat, 0.62, 0.72, -0.06, contactGrp);
  dyn.add(contactGrp);

  // 용수철(돌아오게 하는 것)
  const hel: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    hel.push(new THREE.Vector3(0.5 + t * 0.26, 0.42 + Math.sin(t * Math.PI * 12) * 0.035, -0.06 + Math.cos(t * Math.PI * 12) * 0.035));
  }
  const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 120, 0.006, 5), M.iron, 0, 0, 0, dyn);

  // 자동 교환기 팔 기둥(작은 모형): 접점 열 + 팔
  const stepRoot = new THREE.Group();
  const stepContacts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.018, 0.04), M.brass, 10);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 10; i++) {
    dm.position.set(0.17, 0.2 + i * 0.062, -0.1);
    dm.updateMatrix();
    stepContacts.setMatrixAt(i, dm.matrix);
  }
  stepRoot.add(stepContacts);
  const wiper = mesh(new THREE.BoxGeometry(0.16, 0.022, 0.03), M.copper, 0.1, 0.2, -0.07, stepRoot);
  dyn.add(stepRoot);

  // 선 위 전류 그래프
  const graph = new Board(768, 340, 1.15, 0.51, () => {});
  graph.mesh.position.set(0.63, 1.2, -0.17);
  dyn.add(graph.mesh);

  // 분해 보기: 다이얼 원판 → 접점 → 용수철
  const ex = new Explode(
    [
      { obj: disc, dir: [0, 0, 1], dist: 0.4, label: S.tags.hole, labelOffset: [Math.cos(holeAngle(2)) * R_RING, Math.sin(holeAngle(2)) * R_RING + 0.1, 0.04] },
      { obj: stop, dir: [0, 0, 0.3], dist: 0.0, label: S.tags.stop, labelOffset: [0.12, -0.12, 0.05] },
      { obj: contactGrp, dir: [0, 0.6, 0.6], dist: 0.25, label: S.tags.contact, labelOffset: [0.62, 0.95 - 0.55 + 0.15, 0] },
      { obj: spring, dir: [0, -1, 0.4], dist: 0.22, label: S.tags.spring, labelOffset: [0.63, 0.5, 0.0] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.075 }
  );
  dyn.add(ex.labels);

  // 정적 이름표
  const yaw = SLOT.yaw;
  const tp = (x: number, y: number, z: number): [number, number, number] => loc(px, PH, pz, yaw, x, y, z);
  tags.add(S.tags.hole, tp(DX - 0.05, DY + R_DISC + 0.18, 0.1), { yaw, color: B_COLOR });
  tags.add(S.tags.stop, tp(DX + 0.48, DY - 0.58, 0.14), { yaw, color: B_COLOR });
  tags.add(S.tags.contact, tp(0.5, 0.26, 0.0), { yaw, color: B_COLOR });
  tags.add(S.tags.spring, tp(0.98, 0.3, 0.0), { yaw, color: B_COLOR });
  // 팔 기둥 맨 위(0.76)와 그래프 판 아랫변(0.945) 사이 — 전에는 1.0 이라 그래프 위를 덮었다
  tags.add(T.dial.armTag, tp(0.17, 0.85, 0.02), { yaw, color: B_COLOR });
  light(c, [px - Math.sin(yaw) * 0.5, 3.9, pz + Math.cos(yaw) * 1.4], [px, PH + 0.8, pz], { intensity: 140, angle: 0.5, lens: 'warm' });

  // ── 체험 상태 ──
  const gate = tagGate(c, 'phone:b2tags');
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let slider: { set(v: number): void; input: HTMLInputElement } | null = null;
  let digitSeg: { set(i: number): void } | null = null;
  let seq: HTMLElement | null = null;

  const st2 = {
    level: 0 as 0 | 1,
    digit: 1, // 고른 구멍(1~10)
    angle: 0, // 지금 원판 각도(도, 멈춤쇠 쪽으로 돌린 양)
    phase: 'idle' as 'idle' | 'drag' | 'return',
    pulses: 0,
    open: false,
    t: 0,
    segs: [] as Seg[],
    startCount: 0,
    expectCount: 0,
    target: 4, // 쉬움: 숫자(1~10) / 보통: 세 자리 번호 index
    number: [4, 7, 10] as number[],
    pos: 0,
    entered: [] as number[],
    wiper: 0
  };

  const drawGraph = (): void => {
    graph.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.fillStyle = inkCss(c.bright);
      g.font = `800 28px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.dial.graphTitle, 22, 42);
      g.textAlign = 'right';
      g.font = `700 24px ${FONT}`;
      g.fillText(T.dial.graphRate, w - 22, 42);
      const x0 = 70;
      const x1 = w - 24;
      const yHi = 120;
      const yLo = 250;
      g.textAlign = 'right';
      g.font = `700 22px ${FONT}`;
      g.fillText(T.dial.graphOn, x0 - 8, yHi + 8);
      g.fillText(T.dial.graphOff, x0 - 8, yLo + 8);
      g.strokeStyle = 'rgba(120,90,50,0.35)';
      g.lineWidth = 1;
      const span = 1.4; // 초
      for (let k = 0; k <= 14; k++) {
        const xx = x0 + ((x1 - x0) * k) / 14;
        g.beginPath();
        g.moveTo(xx, yHi - 14);
        g.lineTo(xx, yLo + 14);
        g.stroke();
      }
      // 끊김 구간: 위(흐름) ↔ 아래(끊김)
      const upto = st2.t;
      const X = (t: number): number => x0 + ((x1 - x0) * Math.min(t, span)) / span;
      g.strokeStyle = '#2aa7e0';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(X(0), yHi);
      let endT = st2.phase === 'idle' ? Math.max(0.8, upto + 0.1) : upto;
      for (const sgm of st2.segs) {
        const e = sgm.b < 0 ? upto : sgm.b;
        g.lineTo(X(sgm.a), yHi);
        g.lineTo(X(sgm.a), yLo);
        g.lineTo(X(e), yLo);
        if (sgm.b >= 0) g.lineTo(X(e), yHi);
        else endT = -1;
      }
      if (endT >= 0) g.lineTo(X(endT), yHi);
      g.stroke();
      // 셈 숫자
      g.fillStyle = st2.pulses ? '#b8653a' : inkCss(c.bright);
      g.textAlign = 'right';
      g.font = `800 52px ${FONT}`;
      g.fillText(`${st2.pulses}`, w - 26, h - 22);
      g.textAlign = 'left';
      g.font = `700 24px ${FONT}`;
      g.fillStyle = inkCss(c.bright);
      g.fillText(T.dial.count, 24, h - 30);
    });
  };
  drawGraph();

  const applyDisc = (): void => {
    disc.rotation.z = -st2.angle * DEG;
    const a = holeAngle(st2.digit);
    mark.position.set(Math.cos(a) * R_RING, Math.sin(a) * R_RING, 0.026);
    const openAng = st2.open ? 0.5 : 0;
    moveBar.rotation.z = openAng;
    lampMat.emissiveIntensity = st2.open ? 0.05 : c.bright ? 2.2 : 3.4;
    wiper.position.y = 0.2 + st2.wiper * 0.062;
  };
  applyDisc();

  const showTarget = (): void => {
    if (!card) return;
    if (st2.level === 0) card.set(labelOf(st2.target), T.dial.targetEasy, T.dial.targetEasyNote);
    else {
      const n = st2.number.map(labelOf).join(' ');
      card.set(n, T.dial.targetNormal, T.dial.targetNormalNote(st2.pos + 1));
    }
    if (seq) seq.textContent = st2.level === 1 ? T.dial.entered(st2.entered.map(labelOf).join(' ')) : '';
  };
  const rollTarget = (): void => {
    if (st2.level === 0) {
      let t = st2.target;
      while (t === st2.target) t = 1 + Math.floor(Math.random() * 10);
      st2.target = t;
    } else {
      st2.number = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 10));
      st2.pos = 0;
      st2.entered = [];
    }
  };

  const setDigit = (d: number): void => {
    st2.digit = d;
    digitSeg?.set(d - 1);
    applyDisc();
  };

  const drag = (v: number): void => {
    if (st2.phase === 'return') return;
    st2.phase = 'drag';
    st2.angle = (v / 100) * travel(st2.digit);
    applyDisc();
  };
  const release = (): void => {
    if (st2.phase !== 'drag') return;
    const T0 = travel(st2.digit);
    const a = st2.angle;
    const full = a >= T0 - 4;
    const d = st2.digit;
    const cnt = full ? d : Math.max(0, Math.min(d - 1, Math.floor((a - 40) / 30 + 0.1)));
    st2.expectCount = cnt;
    st2.startCount = cnt;
    st2.pulses = 0;
    st2.wiper = 0;
    st2.t = 0;
    st2.segs = [];
    st2.open = false;
    if (a < 1) {
      st2.phase = 'idle';
      return;
    }
    st2.phase = 'return';
    status?.set(T.dial.returning, 'info');
  };
  const finish = (): void => {
    st2.phase = 'idle';
    st2.open = false;
    const n = st2.pulses;
    const full = n === st2.digit;
    const shown = n === 10 ? 0 : n;
    if (!full) {
      status?.set(n === 0 ? S.short : `${S.short} ${S.read(n, shown)}`, 'bad');
      sfx('wrong', 0.5);
    } else if (st2.level === 0) {
      if (n === st2.target) {
        status?.set(S.read(n, shown), 'ok');
        sfx('ok', 0.6);
      } else {
        status?.set(`${S.read(n, shown)} ${T.dial.notTarget(labelOf(st2.target))}`, 'bad');
        sfx('wrong', 0.5);
      }
    } else if (n === st2.number[st2.pos]) {
      st2.entered.push(n);
      st2.pos += 1;
      if (st2.pos >= 3) {
        status?.set(`${S.read(n, shown)} ${T.dial.numberDone(st2.number.map(labelOf).join(' '))}`, 'ok');
        sfx('ok', 0.7);
      } else status?.set(`${S.read(n, shown)} ${T.dial.nextDigit(st2.pos + 1)}`, 'ok');
      showTarget();
    } else {
      status?.set(`${S.read(n, shown)} ${T.dial.notTarget(labelOf(st2.number[st2.pos]!))}`, 'bad');
      sfx('wrong', 0.5);
    }
    drawGraph();
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 3.3, 0.2, 0.2);
    },
    six: {
      use: T.dial.six.use,
      first: T.dial.six.first,
      after: T.dial.six.after,
      also: S.also,
      next: T.dial.six.next
    },
    sixStart: 'use',
    notes: ['bigger', 'simple'],
    more: S.more,
    orbit: [2, 5.2],
    build(x, p) {
      levelChoice(
        p,
        (lv) => {
          demo.stop();
          st2.level = lv;
          st2.phase = 'idle';
          st2.entered = [];
          st2.pos = 0;
          st2.angle = 0;
          st2.pulses = 0;
          st2.segs = [];
          st2.wiper = 0;
          slider?.set(0);
          rollTarget();
          showTarget();
          applyDisc();
          drawGraph();
          status?.set(T.dial.start, 'info');
        },
        st2.level
      );
      card = p.card();
      seq = document.createElement('p');
      seq.className = 'mk-exp-text';
      p.body.appendChild(seq);
      status = statusLine(p);
      subHead(p, T.dial.pickHole);
      digitSeg = p.choices(
        Array.from({ length: 10 }, (_, i) => labelOf(i + 1)),
        (i) => {
          demo.stop();
          if (st2.phase === 'return') return;
          slider?.set(0);
          st2.angle = 0;
          setDigit(i + 1);
        },
        st2.digit - 1
      );
      slider = p.slider({
        label: T.dial.turn,
        min: 0,
        max: 100,
        step: 1,
        value: 0,
        format: (v) => `${v}%`,
        ends: [T.dial.turnStart, T.dial.turnStop],
        onInput: (v) => {
          demo.stop();
          drag(v);
        }
      });
      const rel = (): void => release();
      slider.input.addEventListener('change', rel);
      slider.input.addEventListener('pointerup', rel);
      slider.input.addEventListener('keyup', rel);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        if (st2.phase === 'return') return;
        dbtn.textContent = TEXT.ui.demoStop;
        setDigit(4);
        slider?.set(0);
        st2.angle = 0;
        demo.start([
          { at: 0.4, run: () => drag(25) },
          { at: 0.8, run: () => drag(50) },
          { at: 1.2, run: () => drag(75) },
          { at: 1.6, run: () => drag(100) },
          { at: 2.4, run: () => { slider?.set(100); release(); } },
          { at: 6.2, run: () => { dbtn.textContent = TEXT.ui.demo; status?.set(TEXT.ui.demoEnd, 'ok'); } }
        ]);
      });
      p.button(T.dial.nextBtn, () => {
        demo.stop();
        if (st2.phase === 'return') return;
        st2.pulses = 0;
        st2.segs = [];
        st2.wiper = 0;
        rollTarget();
        showTarget();
        applyDisc();
        drawGraph();
        status?.set(T.dial.start, 'info');
      });
      explodeSlider(p, ex);
      addPhoto(x, S.id);
      rollTarget();
      showTarget();
      status.set(T.dial.start, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      if (st2.phase === 'return') {
        st2.t += dt;
        const prev = st2.angle;
        st2.angle = Math.max(0, st2.angle - RETURN_SPEED * dt);
        const total = st2.startCount * 30;
        const isOpen = st2.angle > 0 && st2.angle <= total && st2.angle % 30 >= 15;
        if (isOpen && !st2.open) {
          st2.pulses += 1;
          st2.wiper = Math.min(10, st2.pulses);
          st2.segs.push({ a: st2.t, b: -1 });
          sfx('blip', 0.25);
        } else if (!isOpen && st2.open) {
          const last = st2.segs[st2.segs.length - 1];
          if (last) last.b = st2.t;
        }
        st2.open = isOpen;
        slider?.set(Math.round((st2.angle / travel(st2.digit)) * 100));
        if (prev > 0 && st2.angle <= 0) {
          const last = st2.segs[st2.segs.length - 1];
          if (last && last.b < 0) last.b = st2.t;
          st2.open = false;
          applyDisc();
          finish();
        }
        applyDisc();
        drawGraph();
      }
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      st2.phase = 'idle';
      st2.angle = 0;
      st2.open = false;
      st2.pulses = 0;
      st2.segs = [];
      st2.wiper = 0;
      applyDisc();
      drawGraph();
      status = null;
      card = null;
      slider = null;
      digitSeg = null;
      seq = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.4 });
  void OK_COLOR;
  void BAD_COLOR;
  void addNote;
  void ease;
  return { stations: 1, update() {} };
}
