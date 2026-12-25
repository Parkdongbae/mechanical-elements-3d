// story-zipper 「지퍼」(작업자 b/) — 받침 위 왼쪽: 천 띠 두 줄 + 이빨(맞물림) + 미끄개(안의 갈라진 길·쐐기·손잡이) + 멈춤쇠. 오른쪽: 저드슨의 틀 판(작은 걸쇠 줄 + 틀).
// 체험(R-04): 손잡이를 올리고 내려 미끄개를 민다 — 올리면 이빨이 엇갈려 물리고 내리면 쐐기가 벌려요(N1-087). 끝에서 더 밀면 멈춤쇠에 걸림(N1-088).
// 「이빨 떼어 보기」 → 「같은 모양 이빨 끼우기」(N1-088). 저드슨의 틀을 당기면 양쪽 걸쇠가 한꺼번에 걸리거나 풀림(N1-084). 시범 보기는 올려 닫은 뒤 내려 엶.
// 글은 data.ts 의 ZIPPER·BX.zipper. 검증 훅 window.__srB.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, resultLine, levelRow, infoInto, setHook, rigid, row, tagSheet, B_COLOR } from '../common';
import { BX, ZIPPER, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { frame, panelView, tagAt, box, Tweens, speed } from './base';
import { ZipRun } from './ziprun';

const T = ZIPPER.exp;
const L = ZIPPER.labels;
const X = BX.zipper;
const X0 = -1.25;
const X1 = 0.15;
const ZZ = 0.05;
const SX_MIN = X0 + 0.2;
const SX_MAX = X1 - 0.17;
const JX0 = 0.48;
const JX1 = 1.25;
/** 저드슨 틀이 움직이는 자리 */
const JS0 = JX0 + 0.16;
const JS1 = JX1 - 0.24;

/** 저드슨 걸쇠 하나: 천에 붙은 밑판에서 맞은편(−z)으로 뻗어 끝이 옆으로 굽은 갈고리(위에서 본 꼴을 두께만큼 세움) */
function claspGeo(): THREE.BufferGeometry {
  const pts: [number, number][] = [
    [-0.022, 0.035],
    [-0.022, 0.012],
    [-0.009, 0.012],
    [-0.009, -0.05],
    [0.032, -0.05],
    [0.032, -0.02],
    [0.02, -0.02],
    [0.02, -0.036],
    [0.006, -0.036],
    [0.006, 0.012],
    [0.022, 0.012],
    [0.022, 0.035]
  ];
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.034, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.017, 0);
  return g;
}

/** 두 갈래 길 사이의 쐐기(위에서 본 세모) */
function wedgeGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape([new THREE.Vector2(0.07, 0), new THREE.Vector2(0.17, -0.045), new THREE.Vector2(0.17, 0.045)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.015, 0);
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, ZIPPER.title, 1.0);
  const g = f.g;
  const M = c.M;
  const marker = new Marker(0.07);
  const tw = new Tweens();

  // ── 정적: 받침 판 · 멈춤쇠 ──
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.woodDark, [1.55, 0.012, 0.62], [(X0 + X1) / 2, 0.004, ZZ]));
  st.add(box(M.woodDark, [0.86, 0.012, 0.56], [(JX0 + JX1) / 2, 0.004, 0.0]));
  // 아래 멈춤쇠(띠 두 줄을 한꺼번에 막음)와 위 멈춤쇠 둘
  st.add(box(M.brass, [0.035, 0.06, 0.3], [X0 + 0.03, 0.04, ZZ]));
  for (const sg of [-1, 1]) st.add(box(M.brass, [0.035, 0.06, 0.1], [X1 - 0.03, 0.04, ZZ + sg * 0.09]));
  rigid([st]);

  // ── 지퍼 띠와 이빨 ──
  const run = new ZipRun({ x0: X0, x1: X1, z: ZZ, gap: 0.056, tooth: [0.028, 0.04, 0.075], tape: 0.13, slope: 0.55, open: 0.12, tapeMat: M.clothBlue, toothMat: M.steel });
  g.add(run.group);
  // 미끄개
  const slider = new THREE.Group();
  {
    slider.add(box(M.steel, [0.2, 0.008, 0.23], [0, 0.004, 0]));
    for (const sg of [-1, 1]) {
      const w = box(M.steel, [0.215, 0.05, 0.012], [0, 0.034, sg * 0.07]);
      w.rotation.y = -sg * 0.34;
      slider.add(w);
    }
    const wedge = box(M.brass, [0.045, 0.05, 0.045], [0.015, 0.034, 0]);
    wedge.rotation.y = Math.PI / 4;
    slider.add(wedge);
    slider.add(box(M.steel, [0.05, 0.03, 0.05], [-0.02, 0.07, 0]));
    slider.add(box(M.brass, [0.17, 0.012, 0.05], [-0.14, 0.088, 0]));
    slider.add(box(M.brass, [0.04, 0.012, 0.075], [-0.235, 0.088, 0]));
    rigid([slider]);
    const lid = box(M.glass, [0.2, 0.008, 0.23], [0, 0.062, 0]);
    slider.add(lid);
  }
  slider.position.set(SX_MIN, 0, ZZ);
  g.add(slider);
  // 쉬움: 이빨이 맞물리는 방향 화살표(미끄개를 따라다님)
  const arrows = new THREE.Group();
  {
    for (const sg of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 10), M.green);
      a.rotation.x = sg * (Math.PI / 2) * -1;
      a.position.set(0.08, 0.07, sg * 0.24);
      arrows.add(a);
    }
    const up = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 10), M.green);
    up.rotation.z = -Math.PI / 2;
    up.position.set(0.22, 0.07, 0.0);
    arrows.add(up);
    rigid([arrows]);
  }
  slider.add(arrows);
  // 미끄개 이름표(미끄개를 따라다님)
  const moveTag = tagSheet(
    [
      { text: L.slider, pos: [0.12, 0.34, 0.0], color: B_COLOR },
      { text: L.pull, pos: [-0.1, 0.2, 0.0], color: B_COLOR }
    ],
    0.048
  );
  slider.add(moveTag);

  // ── 저드슨의 틀 판 ──
  // 갈고리 꼴 걸쇠 두 줄이 틀(두 갈래 길 → 한 길, 위에서 보면 Y 꼴)을 지나며 서로 걸린다(N1-084)
  const jrun = new ZipRun({ x0: JX0, x1: JX1, z: 0.0, gap: 0.12, tooth: [0.05, 0.04, 0.07], tape: 0.1, slope: 0.6, open: 0.13, tapeMat: M.cloth, toothMat: M.brass, shape: claspGeo() });
  jrun.group.position.y = 0.012;
  g.add(jrun.group);
  const jblock = new THREE.Group();
  {
    const ang = Math.atan(0.6);
    for (const sg of [-1, 1]) {
      // 한 길(곧은 벽)과 두 갈래 길(벌어진 벽)
      jblock.add(box(M.copper, [0.13, 0.06, 0.014], [-0.06, 0.045, sg * 0.08]));
      const arm = box(M.copper, [0.2, 0.06, 0.014], [0.085, 0.045, sg * 0.131]);
      arm.rotation.y = -sg * ang;
      jblock.add(arm);
    }
    jblock.add(new THREE.Mesh(wedgeGeo(), M.copper));
    // 두 벽을 잇는 다리와 당기는 손잡이
    jblock.add(box(M.copper, [0.03, 0.012, 0.34], [0.14, 0.081, 0]));
    jblock.add(box(M.copper, [0.03, 0.012, 0.175], [-0.1, 0.081, 0]));
    jblock.add(box(M.red, [0.13, 0.014, 0.04], [0.21, 0.085, 0]));
    rigid([jblock]);
  }
  jblock.position.set(JS0, 0.012, 0);
  g.add(jblock);
  let jPulled = false;

  // ── 떼어 둔 이빨 옆 자리와 바꿀 이빨 ──
  run.aside.set(-0.75, 0.04, ZZ + 0.45);
  const spare = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.04, 0.075), M.steel);
  const SPARE_AT = new THREE.Vector3(-0.45, 0.02, ZZ + 0.45);
  spare.position.copy(SPARE_AT);
  g.add(spare);

  // ── 이름표 ──
  // 앞줄(띠 앞 받침 위)에 두어 이빨·미끄개를 가리지 않는다. 떼어 둔 이빨 자리(x −0.75 · −0.45)는 비운다
  tagAt(tags, f, s, L.teeth, [X0 + 0.2, 0.05, ZZ + 0.42]);
  tagAt(tags, f, s, L.tape, [-0.18, 0.05, ZZ + 0.42]);
  tagAt(tags, f, s, L.stop, [X1 + 0.02, 0.14, ZZ - 0.34]);
  tagAt(tags, f, s, X.judsonName, [(JX0 + JX1) / 2, 0.16, -0.34]);
  tagAt(tags, f, s, X.judsonHook, [(JX0 + JX1) / 2, 0.05, 0.38]);
  tagAt(tags, f, s, X.bigger, [0.15, 0.05, ZZ + 0.66]);

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let sx = SX_MIN;
  let dir = 0;
  let toothStage = 0;
  let topHit = false;
  let ui: { res: ResultLine; slider: { set(v: number): void }; judBtn: HTMLButtonElement } | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => {
    ui?.res.set(k, t);
  };
  const place = (v: number): void => {
    sx = v;
    run.set(v);
    slider.position.x = v;
  };
  const norm = (): number => (sx - SX_MIN) / (SX_MAX - SX_MIN);
  const syncUi = (): void => ui?.slider.set(Math.round(norm() * 100));
  const paint = (): void => {
    arrows.visible = easy && !demo;
    if (ui) ui.judBtn.textContent = jPulled ? X.judsonBack : X.judson;
  };
  /** 미끄개를 목표까지 밀기(멈춤쇠에서 멈춤) */
  const slideTo = (target: number, dur = 0.9): void => {
    const from = sx;
    tw.add(dur, (k) => {
      place(from + (target - from) * k);
      syncUi();
    });
  };
  const push = (up: boolean): void => {
    if (tw.busy) return;
    marker.hide();
    const target = sx + (up ? 0.3 : -0.3);
    dir = up ? 1 : -1;
    if ((up && sx >= SX_MAX - 1e-3) || (!up && sx <= SX_MIN + 1e-3)) {
      marker.at(g, up ? [X1 - 0.03, 0.1, ZZ + 0.09] : [X0 + 0.03, 0.1, ZZ]);
      return say('bad', T.failStop);
    }
    slideTo(Math.max(SX_MIN, Math.min(SX_MAX, target)));
    tw.add(0.01, () => {
      if (!reach()) say('info', T.ok);
    });
  };
  /** 끝까지 올렸다가 끝까지 내렸으면 성공 */
  const reach = (): boolean => {
    if (sx >= SX_MAX - 1e-3) topHit = true;
    if (topHit && sx <= SX_MIN + 1e-3 && !demo) {
      say('ok', T.ok);
      return true;
    }
    return false;
  };
  const toothPull = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (toothStage !== 0) return say('bad', X.needSwap);
    run.rm = run.nearestLeft(sx - 0.12 > X0 + 0.15 ? sx - 0.12 : X0 + 0.15);
    tw.add(0.9, (k) => {
      run.rmK = k;
      run.refreshTeeth();
    }, () => {
      toothStage = 1;
      say('info', X.toothOut);
      paint();
    });
  };
  const toothSwap = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (toothStage !== 1) return say('bad', X.needTooth);
    const rm = run.rm;
    const hx = run.teethX[rm]!;
    const hole = new THREE.Vector3(hx, 0.032, ZZ + run.gapAt(hx) * -1 - 0.075 * 0.27);
    // 바꿀 이빨이 구멍으로, 떼어 낸 이빨은 그 자리에 놓이고 한 쌍이 서로 자리를 바꾼다
    tw.add(1.0, (k) => {
      spare.position.lerpVectors(SPARE_AT, hole, k);
      spare.position.y += Math.sin(k * Math.PI) * 0.16;
    }, () => {
      run.rmK = 0;
      run.refreshTeeth();
      spare.position.copy(run.aside).setY(0.02);
      toothStage = 0;
      run.rm = -1;
      say('ok', T.swap);
    });
  };
  const judson = (): void => {
    if (tw.busy) return;
    marker.hide();
    jPulled = !jPulled;
    const from = jrun.at;
    const to = jPulled ? JS1 : JS0;
    tw.add(1.3, (k) => {
      const v = from + (to - from) * k;
      jrun.set(v);
      jblock.position.x = v;
    }, () => {
      say('info', T.judson);
      paint();
    });
  };

  const resetAll = (): void => {
    tw.clear();
    demo = false;
    marker.hide();
    run.rm = -1;
    run.rmK = 0;
    toothStage = 0;
    topHit = false;
    spare.position.copy(SPARE_AT);
    place(SX_MIN);
    jPulled = false;
    jrun.set(JS0);
    jblock.position.x = JS0;
    syncUi();
    ui?.res.set('info', T.how);
    paint();
  };
  let demoTimer = -1;
  let demoK = 0;
  const startDemo = (): void => {
    resetAll();
    demo = true;
    demoK = 0;
    say('info', X.demo);
    paint();
    demoTimer = 0.6;
  };
  const demoTick = (): void => {
    if (!demo) return;
    if (tw.busy) {
      demoTimer = 0.2;
      return;
    }
    if (demoK < 4) {
      push(true);
      demoK++;
      demoTimer = 0.4;
    } else if (demoK < 8) {
      push(false);
      demoK++;
      demoTimer = 0.4;
    } else {
      demo = false;
      say('ok', X.demoDone);
      paint();
    }
  };

  const view = panelView(f, 2.35, 1.6, 0.05, -0.02);
  const exp = new Exp({
    title: ZIPPER.title,
    line: ZIPPER.line,
    desc: ZIPPER.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const res = resultLine(p.body);
      const sl = p.slider({
        label: X.at,
        min: 0,
        max: 100,
        value: 0,
        step: 1,
        format: (v) => (v >= 99 ? X.atTop : v <= 1 ? X.atEnd : X.atMid),
        ends: X.ends,
        onInput: (v) => {
          if (demo || tw.busy) return;
          marker.hide();
          place(SX_MIN + (SX_MAX - SX_MIN) * (v / 100));
          if (v >= 99) place(SX_MAX);
          if (v <= 1) place(SX_MIN);
          if (!reach()) say('info', T.ok);
        }
      });
      row(p.body, [
        [X.up, () => !demo && push(true), true],
        [X.down, () => !demo && push(false)]
      ]);
      row(p.body, [
        [X.tooth, () => !demo && toothPull()],
        [X.swap, () => !demo && toothSwap()]
      ]);
      const jb = row(p.body, [[X.judson, () => !demo && judson()]])[0]!;
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      ui = { res, slider: sl, judBtn: jb };
      resetAll();
      setHook('__srB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[ZIPPER.id], B_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      setHook('__srB', null);
    }
  });
  const hook = {
    get fast() {
      return speed.v;
    },
    set fast(v: number) {
      speed.v = v;
    },
    up: () => push(true),
    down: () => push(false),
    tooth: () => toothPull(),
    swap: () => toothSwap(),
    judson: () => judson(),
    demo: () => startDemo(),
    state: () => ({ id: ZIPPER.id, easy, demo, sx: +sx.toFixed(2), norm: +norm().toFixed(2), dir, toothStage, jPulled, busy: tw.busy, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: ZIPPER.id, title: ZIPPER.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[ZIPPER.id].desc });
  resetAll();

  return {
    update(dt0, t) {
      const dt = dt0 * speed.v;
      tw.update(dt);
      marker.update(t);
      if (demoTimer >= 0) {
        demoTimer -= dt;
        if (demoTimer < 0) demoTick();
      }
    },
    dispose() {
      setHook('__srB', null);
      run.dispose();
      jrun.dispose();
    }
  };
}
