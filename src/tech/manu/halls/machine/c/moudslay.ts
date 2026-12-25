// machine-moudslay 「모즐리의 나사 깎는 선반」 — 작업대 위의 옛 선반: 나란한 삼각 막대 두 개, 그 사이의 어미나사, 칼을 실은 이동대(칼을 미는 나사·눈금 손잡이),
// 왼쪽 끝에는 주축과 어미나사를 잇는 바꿔 끼우는 톱니바퀴 한 쌍(톱니바퀴는 남아 있지 않아 짐작해 그림 — 단순하게 그린 모형).
// 체험 「톱니바퀴로 피치 맞추기」: 목표 피치(2 mm·1 mm)를 고르고 비(1:1·1:2·1:4)를 끼운 뒤 「어미나사로 깎기」.
//   피치 = 어미나사 피치(체험용 4 mm) ÷ (주축이 도는 수 ÷ 어미나사가 도는 수). 「손으로 칼을 밀어 깎기」는 칼이 들쭉날쭉 나아가 골 간격이 고르지 않다.
// 실패: 손으로 깎기(들쭉날쭉) · 비를 틀리게 끼움(피치가 목표와 다름). 시범 보기는 손으로 → 틀린 비 → 맞는 비로 성공 글에서 끝난다.
// 글은 data.ts 의 MOUD(M2-039~048). 어미나사 피치·목표 피치는 체험용 숫자, 톱니바퀴는 짐작해 그림.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, C_COLOR, clamp01, rng } from '../common';
import { MOUD, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frameC, world, row, box, cyl, Timeline, gearGeo, diagTex, fuse, fuseAuto, pickRow, sec } from './base';

const T = MOUD.exp;
const L = MOUD.labels;
const AX_Y = 0.52; // 주축 높이
const SCREW_Y = 0.33; // 어미나사 높이
const D = AX_Y - SCREW_Y; // 두 축 사이 거리 0.19
const GX = -0.97; // 톱니바퀴 면의 x
const BLANK_A = -0.34;
const BLANK_B = 0.55;
const X0 = -0.28; // 칼 첫 자리
const U = 0.024; // 1 mm → 모형 길이
const CUT = 25; // 깎는 길이(mm, 체험용)
const REV = 6; // 초당 주축 바퀴 수(그림)
const LEAD = 4; // 어미나사 피치(mm, 체험용)
const RATIO = [1, 2, 4]; // 주축 : 어미나사 = 1 : n
const TARGETS = [2, 1]; // 목표 피치(mm, 체험용)
const TEETH: [number, number][] = [
  [30, 30],
  [20, 40],
  [12, 48]
];
type Kind = 'lead' | 'hand';
interface Cut {
  kind: Kind;
  t: number;
  dur: number;
  pitch: number;
  marks: number[];
  ratio: number;
  target: number;
}

/** 손으로 밀 때 칼이 나아간 비율(0~1) — 빨라졌다 느려졌다 하며 앞으로만 간다 */
const HAND_T = 3.0;
const handTable = (() => {
  const N = 240;
  const cum = [0];
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const w = Math.max(0.04, (1 + 0.95 * Math.sin(2 * Math.PI * 1.7 * u + 0.3)) * (1 + 0.65 * Math.sin(2 * Math.PI * 3.9 * u)));
    cum.push(cum[i - 1]! + w);
  }
  return cum.map((v) => v / cum[N]!);
})();
const handF = (u: number): number => {
  const x = clamp01(u) * (handTable.length - 1);
  const i = Math.min(handTable.length - 2, Math.floor(x));
  return handTable[i]! + (handTable[i + 1]! - handTable[i]!) * (x - i);
};

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameC(c, s, tags, MOUD.title, MOUD.part, 1.5);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  body.scale.setScalar(1.15);
  g.add(body);
  // ── 작업대와 양 끝 틀(정적) ──
  // 꼬리받침(정적)까지 한 번에 합쳐 그린다(꼭짓점 색)
  body.add(
    ...fuseAuto(c, [
      box(M.woodDark, [2.3, 0.1, 0.72], [0, 0.05, 0]),
      box(M.iron, [0.24, 0.2, 0.5], [-0.64, 0.2, 0]),
      box(M.iron, [0.2, 0.2, 0.5], [0.76, 0.2, 0]),
      box(M.paint, [0.16, 0.26, 0.22], [0.66, 0.483, 0]),
      cyl(M.steel, 0.015, 0.07, [0.57, AX_Y, 0], 'x', 10)
    ])
  );
  // ── 삼각 막대 두 개(모서리가 위로 선 네모 막대) ──
  const barsHold = new THREE.Group();
  body.add(barsHold);
  const bars: THREE.Mesh[] = [];
  for (const z of [-0.13, 0.13]) {
    const b = box(M.steel, [1.7, 0.04, 0.04], [0.05, 0.325, z]);
    b.rotation.x = Math.PI / 4;
    bars.push(b);
  }
  barsHold.add(fuse(M.steel, bars));
  // ── 어미나사 ──
  const leadHold = new THREE.Group();
  body.add(leadHold);
  const leadTex = diagTex('#b9942f', '#5a4410', 22, 2);
  const lead = new THREE.Mesh(
    (() => {
      const geo = new THREE.CylinderGeometry(0.024, 0.024, 1.9, 16, 1, true);
      geo.rotateZ(-Math.PI / 2);
      return geo;
    })(),
    new THREE.MeshStandardMaterial({ map: leadTex, metalness: 0.5, roughness: 0.45 })
  );
  lead.position.set(-0.02, SCREW_Y, 0);
  leadHold.add(lead);
  // ── 주축대(머리 상자) + 주축 + 척 + 공작물 ──
  const spindleHold = new THREE.Group();
  body.add(spindleHold);
  spindleHold.add(box(M.paint, [0.3, 0.34, 0.42], [-0.65, 0.47, 0]));
  const spin = new THREE.Group();
  spin.position.set(0, AX_Y, 0);
  spindleHold.add(spin);
  const spinParts: THREE.Mesh[] = [cyl(M.steel, 0.035, 0.62, [-0.71, 0, 0], 'x', 14), cyl(M.steelDark, 0.085, 0.06, [-0.37, 0, 0], 'x', 20)];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    spinParts.push(box(M.chrome, [0.04, 0.03, 0.03], [-0.33, Math.cos(a) * 0.062, Math.sin(a) * 0.062]));
  }
  spin.add(...fuseAuto(c, spinParts));
  // 공작물(홈이 새겨지는 쇠 막대) — 홈 무늬는 캔버스에 그린다
  const CW = 64;
  const CH = 1024;
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const g2 = cv.getContext('2d')!;
  const blankTex = new THREE.CanvasTexture(cv);
  blankTex.colorSpace = THREE.SRGBColorSpace;
  blankTex.anisotropy = 4;
  const blank = new THREE.Mesh(
    (() => {
      const geo = new THREE.CylinderGeometry(0.05, 0.05, BLANK_B - BLANK_A, 28);
      geo.rotateZ(-Math.PI / 2);
      return geo;
    })(),
    new THREE.MeshStandardMaterial({ map: blankTex, metalness: 0.6, roughness: 0.4 })
  );
  blank.position.set((BLANK_A + BLANK_B) / 2, 0, 0);
  spin.add(blank);
  const rowOf = (x: number): number => ((BLANK_B - x) / (BLANK_B - BLANK_A)) * CH;
  const drawBlank = (marks: number[], upTo: number): void => {
    g2.fillStyle = '#8c949b';
    g2.fillRect(0, 0, CW, CH);
    g2.fillStyle = '#6d747b';
    g2.fillRect(0, 0, 5, CH); // 돌아가는 것이 보이게 길게 줄 하나
    for (const p of marks) {
      if (p > upTo + 1e-6) continue;
      const y = rowOf(X0 + p * U);
      g2.fillStyle = '#23272b';
      g2.fillRect(0, y - 4, CW, 7);
      g2.fillStyle = '#eef1f3';
      g2.fillRect(0, y + 3, CW, 2);
    }
    blankTex.needsUpdate = true;
  };
  drawBlank([], 0);
  // ── 칼을 실은 이동대(x = 칼 자리) + 칼을 미는 나사 + 눈금 손잡이(셋 다 같이 움직임) ──
  const slideHold = new THREE.Group();
  const pushHold = new THREE.Group();
  const dialHold = new THREE.Group();
  body.add(slideHold, pushHold, dialHold);
  const slide = new THREE.Group();
  slideHold.add(slide);
  slide.add(
    ...fuseAuto(c, [
      box(M.paint, [0.26, 0.05, 0.3], [0, 0.38, 0]),
      box(M.ironDark, [0.1, 0.1, 0.1], [0, 0.455, 0.11]),
      box(M.chrome, [0.02, 0.02, 0.1], [0, 0.515, 0.09]),
      box(M.copper, [0.12, 0.03, 0.08], [0, 0.335, 0])
    ])
  );
  const handle = cyl(M.wood, 0.024, 0.3, [0, 0.515, 0.27], 'z', 10);
  handle.visible = false;
  slide.add(handle);
  const push = new THREE.Group();
  pushHold.add(push);
  push.add(cyl(M.steel, 0.012, 0.15, [0, 0.43, 0.235], 'z', 8));
  const dial = new THREE.Group();
  dialHold.add(dial);
  dial.add(...fuseAuto(c, [cyl(M.brass, 0.05, 0.03, [0, 0.43, 0.32], 'z', 20), cyl(M.brass, 0.01, 0.06, [0.03, 0.46, 0.345], 'z', 8)]));
  // ── 바꿔 끼우는 톱니바퀴 한 쌍(주축 쪽 · 어미나사 쪽) ──
  const gearHold = new THREE.Group();
  body.add(gearHold);
  const MODU = (2 * D) / 60; // 톱니 크기(지름 ÷ 톱니 수) — 두 바퀴의 톱니 수 합이 늘 60이라 맞물린다
  const geoA = TEETH.map(([ta]) => gearGeo((ta * MODU) / 2 / 0.93, ta, 0.03));
  const geoB = TEETH.map(([, tb]) => gearGeo((tb * MODU) / 2 / 0.93, tb, 0.03));
  const pivA = new THREE.Group();
  pivA.position.set(GX, AX_Y, 0);
  const pivB = new THREE.Group();
  pivB.position.set(GX, SCREW_Y, 0);
  const gA = new THREE.Mesh(geoA[0]!, M.copper);
  const gB = new THREE.Mesh(geoB[0]!, M.brass);
  pivA.add(gA);
  pivB.add(gB);
  gearHold.add(pivA, pivB);

  const ex = new Explode(
    [
      { obj: spindleHold, dir: [-1, 0.45, 0], dist: 0.3, label: L.spindle, labelOffset: [0, 0.3, 0.1] },
      { obj: barsHold, dir: [0, 0, -1], dist: 0.3, label: L.bars, labelOffset: [0.1, 0.0, -0.05] },
      { obj: slideHold, dir: [0, 1, 0], dist: 0.34, label: L.slide, labelOffset: [0, 0.1, 0] },
      { obj: pushHold, dir: [0, 0.35, 1], dist: 0.4, label: L.push, labelOffset: [0, -0.07, 0.0] },
      { obj: dialHold, dir: [0, 0.5, 1], dist: 0.55, label: L.dial, labelOffset: [0, 0.09, 0.0] },
      { obj: leadHold, dir: [0, -0.15, 1], dist: 0.34, label: L.lead, labelOffset: [0.5, -0.1, 0.0] },
      { obj: gearHold, dir: [-1, 0.0, 0.25], dist: 0.34, label: L.gears, labelOffset: [-0.05, 0.3, 0.0] }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.06 }
  );
  body.add(ex.labels);

  const marker = new Marker(0.15);
  const tl = new Timeline();
  const rand = rng(2024);
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let target = 0;
  let ratio = 0;
  let cut: Cut | null = null;
  let back = 0; // 되돌아오는 중이면 0~1
  let carX = X0;
  let spinA = 0;
  let spinV = 0;
  let handMode = false;
  let pitchText = '';
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; tip: HTMLElement; gearInfo: HTMLElement; pitch: HTMLElement; tgt: ReturnType<typeof pickRow>; rat: ReturnType<typeof pickRow>; cutBtns: HTMLButtonElement[] } | null = null;

  // 맞물림: 주축 쪽 톱니가 아래(어미나사 쪽)로 들어가는 자리에서 어미나사 쪽 홈이 위로 오도록 맞춘다
  const phase = (): { thA: number; thB: number } => {
    const [ta, tb] = TEETH[ratio]!;
    return { thA: -Math.PI / 2 - 0.315 * ((Math.PI * 2) / ta), thB: Math.PI / 2 - 0.815 * ((Math.PI * 2) / tb) };
  };
  const setGears = (): void => {
    gA.geometry = geoA[ratio]!;
    gB.geometry = geoB[ratio]!;
    pivA.rotation.set(0, Math.PI / 2, 0);
    pivB.rotation.set(0, Math.PI / 2, 0);
  };
  const correct = (): number => RATIO.findIndex((n) => LEAD / n === TARGETS[target]);
  const paint = (): void => {
    if (!ui) return;
    ui.tgt.setSel(target);
    ui.rat.setSel(ratio);
    const [ta, tb] = TEETH[ratio]!;
    ui.gearInfo.textContent = fill(T.gearNow, { 주축: ta, 어미: tb, 바퀴: RATIO[ratio]! });
    ui.tip.textContent = easy ? T.pairs : '';
    const idle = !cut && back === 0 && !demo;
    ui.rat.btns.forEach((b, i) => b.classList.toggle('mc-blink', easy && idle && i === correct()));
    ui.pitch.textContent = pitchText;
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    cut = null;
    back = 0;
    carX = X0;
    spinV = 0;
    handMode = false;
    pitchText = '';
    marker.hide();
    drawBlank([], 0);
    ui?.res.set('', '');
    setGears();
    paint();
  };
  const startCut = (kind: Kind): void => {
    if (cut || back > 0 || !ui) return;
    marker.hide();
    handMode = kind === 'hand';
    handle.visible = handMode;
    const pitch = LEAD / RATIO[ratio]!;
    let marks: number[] = [];
    let dur = HAND_T;
    if (kind === 'lead') {
      dur = CUT / (pitch * REV);
      for (let k = 1; k * pitch <= CUT + 1e-6; k++) marks.push(k * pitch);
    } else {
      for (let k = 1; k / REV <= HAND_T; k++) marks.push(CUT * handF(k / REV / HAND_T) + (rand() - 0.5) * 0.15);
      marks = marks.map((m, i) => Math.max(0.2 * (i + 1), m)).sort((a, b) => a - b);
    }
    cut = { kind, t: 0, dur, pitch, marks, ratio, target };
    pitchText = '';
    drawBlank([], 0);
    if (!demo) ui.res.set('info', kind === 'lead' ? T.leadInfo : T.handInfo);
    paint();
  };
  const finish = (k: Cut): void => {
    if (!ui) return;
    if (k.kind === 'hand') {
      const sp = k.marks.map((m, i) => m - (i ? k.marks[i - 1]! : 0));
      pitchText = fill(T.pitchHand, { 작게: Math.max(0.1, Math.min(...sp)).toFixed(1), 크게: Math.max(...sp).toFixed(1) });
      marker.at(body, [X0 + (CUT * U) / 2, AX_Y, 0.1], 0);
      ui.res.set('bad', T.failHand);
    } else {
      pitchText = fill(T.pitchNow, { 값: k.pitch });
      if (k.pitch === TARGETS[k.target]) ui.res.set('ok', `${T.ok} ${fill(T.okPitch, { 값: k.pitch })}`);
      else {
        marker.at(body, [GX - 0.02, (AX_Y + SCREW_Y) / 2, 0], Math.PI / 2);
        ui.res.set('bad', T.fail);
      }
    }
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    target = 0;
    ratio = 0;
    ui?.res.set('info', T.demo);
    paint();
    tl.add(0.4, () => startCut('hand'));
    tl.add(HAND_T + 1.6, () => {
      ratio = 0;
      setGears();
      paint();
    });
    tl.add(0.6, () => startCut('lead'));
    tl.add(CUT / (LEAD * REV) + 1.6, () => {
      ratio = 1;
      setGears();
      paint();
    });
    tl.add(0.6, () => startCut('lead'));
    tl.add(CUT / ((LEAD / 2) * REV) + 1.2, () => {
      demo = false;
      paint();
    });
  };

  const view = { pos: world(f, [-1.4, 1.25, 2.1]), target: world(f, [-0.3, 0.45, 0]) };
  const exp = new Exp({
    title: MOUD.title,
    line: MOUD.line,
    desc: MOUD.desc,
    view,
    orbit: [1.0, 4.6],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        resetRun();
      });
      p.text(T.how);
      const tgt = pickRow(p.body, T.targets, (i) => {
        if (cut || back > 0) return;
        target = i;
        ui?.res.set('', '');
        paint();
      });
      sec(p.body, T.gearLabel);
      const rat = pickRow(p.body, T.ratios, (i) => {
        if (cut || back > 0) return;
        ratio = i;
        setGears();
        ui?.res.set('', '');
        paint();
      });
      const gearInfo = el('p', 'mc-count');
      p.body.appendChild(gearInfo);
      const tip = el('div', 'mc-tip');
      p.body.appendChild(tip);
      const cutBtns = row(p.body, [
        [T.cutLead, () => (demo ? undefined : startCut('lead')), true],
        [T.cutHand, () => (demo ? undefined : startCut('hand'))]
      ]);
      const res = resultLine(p.body);
      const pitchEl = el('p', 'mc-count');
      p.body.appendChild(pitchEl);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, () => {
          resetRun();
          target = 0; // 처음부터: 고른 목표·톱니 비도 처음 값으로
          ratio = 0;
          setGears();
          paint();
        }]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('faster'));
      p.body.appendChild(n);
      p.text(MOUD.restored, 'mk-exp-note');
      ui = { res, tip, gearInfo, pitch: pitchEl, tgt, rat, cutBtns };
      resetRun();
      setHook('__mcC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[MOUD.id], C_COLOR),
    exit: () => {
      resetRun();
      ex.set(0, true);
      handle.visible = false;
      ui = null;
      setHook('__mcC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    cut: (k: string) => startCut(k === 'hand' ? 'hand' : 'lead'),
    state: () => ({ id: MOUD.id, easy, demo, target, ratio, busy: !!cut || back > 0, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', pitch: pitchText })
  };
  c.kit.station({ id: MOUD.id, title: MOUD.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: MOUD.desc });
  setGears();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      let spinTo = 0;
      if (cut) {
        cut.t += dt;
        const k = clamp01(cut.t / cut.dur);
        const mm = cut.kind === 'lead' ? Math.min(CUT, cut.pitch * REV * cut.t) : CUT * handF(k);
        carX = X0 + mm * U;
        spinTo = REV * Math.PI * 2;
        drawBlank(cut.marks, mm);
        if (k >= 1) {
          const done = cut;
          cut = null;
          back = 0.0001;
          drawBlank(done.marks, CUT);
          finish(done);
        }
      } else if (back > 0) {
        back = Math.min(1, back + dt / 0.8);
        carX += (X0 - carX) * Math.min(1, dt * 5);
        if (back >= 1) {
          back = 0;
          carX = X0;
          handMode = false;
          handle.visible = false;
          paint();
        }
      }
      spinV += (spinTo - spinV) * Math.min(1, dt * 6);
      spinA += spinV * dt;
      spin.rotation.x = spinA;
      const { thA, thB } = phase();
      const [ta, tb] = TEETH[ratio]!;
      pivA.rotation.z = spinA;
      const thetaB = -(ta / tb) * (spinA - thA) + thB;
      pivB.rotation.z = thetaB;
      lead.rotation.x = thetaB;
      slide.position.x = carX;
      push.position.x = carX;
      dial.position.x = carX;
    },
    dispose() {
      setHook('__mcC', null);
      geoA.forEach((q) => q.dispose());
      geoB.forEach((q) => q.dispose());
      blankTex.dispose();
    }
  };
}
