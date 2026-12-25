// mass-line-build 「줄을 손봐 나갔어요」 — 뒤에는 부품 하나의 시간 막대판(약 20분 → 13분 → 5분마다 하나, M2-161~163 실제 기록),
// 앞에는 차대 줄. 운반 방법 셋: 손으로 미끄러뜨리기(일꾼이 밀고 멈추기를 되풀이) · 밧줄과 감는 기계(전동기 → 감는 통 → 밧줄 → 차대) ·
// 사슬 운반 장치(전동기 → 사슬 바퀴 → 바닥 홈의 사슬 → 걸쇠가 차대를 밂). 빠르기 그림은 둘째 탭에서 판에 그려진다.
// 글은 data.ts 의 LBUILD(M2-161~167, M2-171).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Timeline, Board, el, resultLine, levelRow, row, btn, infoInto, setHook, focusFit, C_COLOR, clamp01, lerp, ensureCss } from '../common';
import { LBUILD, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, solid, many, put, stage, still, tagsIn, tagsTo, notes, picks, workerParts, viewAt } from '../b/base';

const T = LBUILD.exp;
const L = LBUILD.labels;
/** 바닥판 윗면, 줄 z, 차대 높이(틀), 사슬 바퀴 x·반지름, 감는 통 x·반지름 */
const FY = 0.07;
const LZ = 0.16;
const SX = 1.1;
const SR = 0.028;
const WX = 1.13;
const WR = 0.07;
/** 차대 처음 자리, 옮기는 거리 */
const START = [-0.78, -0.3, 0.18];
const TRAVEL = 0.58;
const DUR = 5;
/** 카드 차례(섞어 놓음) */
const ORDER = [2, 0, 1];
const MIN = [20, 13, 5];

/** 옮긴 거리(0~1): 손 · 밧줄 · 사슬 */
function progress(mode: number, u: number): number {
  if (mode === 2) return u;
  if (mode === 1) return u + 0.012 * Math.sin(u * Math.PI * 8);
  // 손: 밀다가 멈추기를 들쭉날쭉
  const K_: [number, number][] = [
    [0, 0],
    [0.12, 0.2],
    [0.3, 0.21],
    [0.36, 0.3],
    [0.55, 0.31],
    [0.72, 0.68],
    [0.86, 0.69],
    [1, 1]
  ];
  for (let i = 1; i < K_.length; i++) {
    const [t1, p1] = K_[i]!;
    if (u <= t1) {
      const [t0, p0] = K_[i - 1]!;
      return lerp(p0, p1, (u - t0) / (t1 - t0));
    }
  }
  return 1;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, LBUILD.title, C_COLOR, 1.36, c.M.glowC);
  if (LBUILD.part) tags.add(LBUILD.part, st.w([0, 1.23, -0.5]), { yaw: s.yaw, color: C_COLOR });
  const g = st.g;

  // ── 고정 부품 ──
  still(c, st, [
    // 바닥(가운데 사슬 홈)
    bx(2.5, FY, 0.2, K.wood, 0, FY / 2, LZ - 0.13),
    bx(2.5, FY, 0.2, K.wood, 0, FY / 2, LZ + 0.13),
    bx(2.5, 0.012, 0.06, K.black, 0, 0.006, LZ),
    // 막대판 다리
    bx(0.05, 0.56, 0.05, K.iron, -0.58, 0.28, -0.52),
    bx(0.05, 0.56, 0.05, K.iron, 0.58, 0.28, -0.52)
  ]);

  // ── 차대 ──
  const frames = many(
    c,
    g,
    [
      bx(0.36, 0.022, 0.022, K.steelDark, 0, 0, -0.07),
      bx(0.36, 0.022, 0.022, K.steelDark, 0, 0, 0.07),
      bx(0.022, 0.022, 0.16, K.steelDark, -0.14, 0, 0),
      bx(0.022, 0.022, 0.16, K.steelDark, 0, 0, 0),
      bx(0.022, 0.022, 0.16, K.steelDark, 0.14, 0, 0),
      bx(0.07, 0.04, 0.07, K.copper, 0.09, 0.03, 0)
    ],
    3
  );
  const wheels = many(c, g, [cy(0.036, 0.022, K.black, 0, 0, 0, 'z', 14), cy(0.013, 0.026, K.chrome, 0, 0, 0, 'z', 8), bx(0.058, 0.007, 0.004, K.chrome, 0, 0, 0.012)], 12);
  const workers = many(c, g, workerParts(), 7);

  // ── 밧줄과 감는 기계 ──
  const winchBase = solid(c, g, [bx(0.16, 0.08, 0.3, K.blue, WX, FY + 0.04, LZ), cy(0.06, 0.12, K.green, WX, FY + 0.12, LZ - 0.22, 'z')]);
  const drum = solid(c, g, [cy(WR, 0.11, K.brass, 0, 0, 0, 'z', 22), cy(0.015, 0.2, K.chrome, 0, 0, -0.07, 'z'), bx(WR * 1.7, 0.012, 0.006, K.black, 0, 0, 0.058), bx(0.012, WR * 1.7, 0.006, K.black, 0, 0, 0.058)]);
  drum.position.set(WX, FY + 0.17, LZ);
  const ropes = many(c, g, [cy(0.007, 1, 0xd9bd84, 0, 0, 0, 'x', 6)], 3);

  // ── 사슬 운반 장치 ──
  const chainMotor = solid(c, g, [cy(0.055, 0.12, K.green, SX, 0.065, LZ - 0.33, 'z'), cy(0.01, 0.34, K.chrome, SX, 0.05, LZ - 0.12, 'z')]);
  const sprockets = many(c, g, [cy(SR, 0.04, K.yellow, 0, 0, 0, 'z', 18), bx(SR * 2.3, 0.008, 0.042, K.yellow), bx(0.008, SR * 2.3, 0.042, K.yellow)], 2);
  const NL = 68;
  const links = many(c, g, [bx(0.04, 0.009, 0.02, K.chrome)], NL);
  const dogs = many(c, g, [bx(0.022, 0.06, 0.03, K.red)], 3);

  // ── 시간 막대판 · 빠르기 그림 ──
  let tab = 0;
  let easy = true;
  let built = 0;
  let mode = -1;
  let trace: number[] = [];
  const board = new Board(
    768,
    340,
    1.28,
    0.567,
    (g2, w, h) => {
      g2.fillStyle = '#f3efe6';
      g2.fillRect(0, 0, w, h);
      g2.textBaseline = 'middle';
      g2.textAlign = 'left';
      if (tab === 0) {
        g2.font = '800 30px sans-serif';
        g2.fillStyle = '#6b5410';
        g2.fillText(T.record, 24, 30);
        for (let i = 0; i < 3; i++) {
          const y = 66 + i * 92;
          g2.fillStyle = '#1d2024';
          g2.font = '800 30px sans-serif';
          g2.fillText(T.ways[i]!, 24, y + 24);
          g2.fillStyle = 'rgba(0,0,0,0.08)';
          g2.fillRect(250, y, 300, 50);
          if (i < built) {
            g2.fillStyle = ['#b4462e', '#d9a92a', '#368a56'][i]!;
            const bw = (MIN[i]! / 20) * 300;
            g2.fillRect(250, y, bw, 50);
            if (easy || built === 3) {
              g2.fillStyle = '#1d2024';
              g2.font = '900 30px sans-serif';
              g2.fillText(T.times[i]!, 564, y + 25);
            }
          }
        }
      } else {
        g2.fillStyle = '#1d2024';
        g2.font = '800 32px sans-serif';
        g2.fillText(mode >= 0 ? T.carry[mode]! : T.tabs[1]!, 24, 34);
        g2.font = '800 26px sans-serif';
        g2.fillText(T.speed, 24, 90);
        g2.strokeStyle = 'rgba(0,0,0,0.5)';
        g2.lineWidth = 3;
        g2.beginPath();
        g2.moveTo(130, 80);
        g2.lineTo(130, h - 40);
        g2.lineTo(w - 20, h - 40);
        g2.stroke();
        g2.strokeStyle = mode === 0 ? '#b4462e' : mode === 1 ? '#b98a10' : '#2f7a4a';
        g2.lineWidth = 7;
        g2.beginPath();
        trace.forEach((v, i) => {
          const x = 134 + (i / 100) * (w - 160);
          const y = h - 44 - Math.min(3, v) * 72;
          if (i) g2.lineTo(x, y);
          else g2.moveTo(x, y);
        });
        g2.stroke();
      }
    },
    0.9
  );
  board.mesh.position.set(0, 0.84, -0.5);
  g.add(board.mesh);

  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.chassis, -0.55, 0.36, LZ],
      [L.worker, -0.98, 0.58, -0.18],
      [L.floor, -0.95, 0.04, 0.42]
    ],
    C_COLOR
  );
  const tagRope = tagsIn(
    g,
    [
      [L.rope, 0.75, 0.32, LZ + 0.1],
      [L.winch, 1.05, 0.44, LZ]
    ],
    C_COLOR
  );
  const tagChain = tagsIn(g, [[L.chain, 0.72, 0.04, 0.44]], C_COLOR);

  const tl = new Timeline();
  let fast = 1;
  let active = false;
  let demo = false;
  let sel = -1;
  let pick = 2;
  let run: { t: number } | null = null;
  let dist = 0;
  let lastP = 0;
  let idle = 0;
  let help: HTMLElement | null = null;
  let ui: {
    x: ExperienceCtx;
    res: ReturnType<typeof resultLine>;
    t0: HTMLElement;
    t1: HTMLElement;
    ways: ReturnType<typeof picks>;
    carry: ReturnType<typeof picks>;
  } | null = null;

  const paintUi = (): void => {
    if (!ui) return;
    // 쉬움 설명은 막대 이야기라 둘째 탭에서는 숨긴다
    if (help) help.style.display = tab === 0 ? '' : 'none';
    ui.t0.style.display = tab === 0 ? '' : 'none';
    ui.t1.style.display = tab === 1 ? '' : 'none';
    ui.ways.bs.forEach((b, i) => {
      const w = ORDER[i]!;
      b.textContent = easy && w < built ? `${T.ways[w]} · ${T.times[w]}` : T.ways[w]!;
      b.classList.toggle('sel', sel === w);
      b.classList.toggle('good', w < built);
    });
    ui.carry.set(pick);
    board.redraw();
  };
  const viewFor = (): { pos: [number, number, number]; target: [number, number, number] } => (tab === 0 ? viewAt(st, 0, 0.62, 2.0, 0.3) : viewAt(st, 0, 0.3, 2.35, 0.85));
  const stopRun = (): void => {
    run = null;
    mode = -1;
    dist = 0;
    lastP = 0;
    trace = [];
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    built = 0;
    sel = -1;
    pick = 2;
    stopRun();
    ui?.res.set('', '');
    paintUi();
  };
  const choose = (w: number): void => {
    sel = w;
    ui?.res.set('', '');
    paintUi();
  };
  const assemble = (): void => {
    if (sel < 0) {
      ui?.res.set('info', T.order);
      return;
    }
    if (sel !== built) {
      ui?.res.set(built === 3 ? 'info' : 'bad', built === 3 ? T.ok : T.bad);
      return;
    }
    built++;
    sel = -1;
    if (built === 3) ui?.res.set('ok', T.ok);
    else ui?.res.set('info', T.order);
    paintUi();
  };
  const carry = (): void => {
    stopRun();
    mode = pick;
    run = { t: 0 };
    ui?.res.set('', '');
    paintUi();
  };
  const setTab = (i: number): void => {
    tab = i;
    tl.cancel();
    demo = false;
    ui?.res.set('', '');
    paintUi();
    if (ui) focusFit(ui.x, viewFor(), 0.8);
  };
  const startDemo = (): void => {
    const t = tab;
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    if (t === 0) {
      [0, 1, 2].forEach((w) =>
        tl.add(1.2, () => {
          sel = w;
          assemble();
        })
      );
      tl.add(0.2, () => (demo = false));
    } else {
      [0, 1, 2].forEach((m) =>
        tl.add(m ? DUR + 1.5 : 0.6, () => {
          pick = m;
          carry();
        })
      );
      tl.add(DUR + 0.5, () => (demo = false));
    }
  };

  const exp = new Exp({
    title: LBUILD.title,
    line: LBUILD.line,
    desc: LBUILD.desc,
    view: viewAt(st, 0, 0.62, 2.0, 0.3),
    orbit: [0.9, 4.5],
    build: (x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      tab = 0;
      p.choices(T.tabs, setTab);
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      help = p.body.lastElementChild as HTMLElement;
      const t0 = el('div');
      p.body.appendChild(t0);
      t0.appendChild(el('p', 'ms-sec', T.how));
      const ways = picks(
        t0,
        ORDER.map((w) => T.ways[w]!),
        (i) => !demo && choose(ORDER[i]!)
      );
      t0.appendChild(el('p', 'mk-exp-note', T.order));
      btn(t0, T.build, () => !demo && assemble(), true);
      const t1 = el('div');
      p.body.appendChild(t1);
      t1.appendChild(el('p', 'ms-sec', T.carryHow));
      const carryRow = picks(t1, T.carry, (i) => {
        if (demo || run) return;
        pick = i;
        stopRun();
        ui?.res.set('', '');
        paintUi();
      });
      btn(t1, T.move, () => !demo && !run && carry(), true);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      // 막대의 시간은 실제 기록(M2-161~163)이고 빠르기 그림에는 숫자가 없어 「체험용 숫자」 꼬리표를 달지 않는다
      notes(p.body, 'simple', 'size');
      ui = { x, res, t0, t1, ways, carry: carryRow };
      reset();
      setHook('__msLineBuild', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[LBUILD.id], C_COLOR),
    exit: () => {
      active = false;
      tab = 0;
      easy = true;
      reset();
      ui = null;
      board.redraw();
      setHook('__msLineBuild', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ tab, built, sel, pick, mode, running: !!run, demo, dist: Math.round(dist * 100) / 100, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: LBUILD.id, title: LBUILD.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.6, experience: exp, desc: LBUILD.desc });

  let drawT = 0;
  const WHEEL: [number, number][] = [
    [-0.13, -0.095],
    [0.13, -0.095],
    [-0.13, 0.095],
    [0.13, 0.095]
  ];
  /** 걸친 사슬 고리 위 한 점(길이 s) */
  const loop = (q: number): [number, number, number] => {
    const straight = SX * 2;
    const arc = Math.PI * SR;
    const total = straight * 2 + arc * 2;
    let u = ((q % total) + total) % total;
    const cyy = 0.05;
    if (u < straight) return [-SX + u, cyy + SR, 0];
    u -= straight;
    if (u < arc) {
      const a = u / SR;
      return [SX + Math.sin(a) * SR, cyy + Math.cos(a) * SR, -a];
    }
    u -= arc;
    if (u < straight) return [SX - u, cyy - SR, Math.PI];
    u -= straight;
    const a = u / SR;
    return [-SX - Math.sin(a) * SR, cyy - Math.cos(a) * SR, Math.PI - a];
  };
  const step = (dt: number): void => {
    const shownMode = mode >= 0 ? mode : pick;
    if (run) {
      run.t += dt;
      const u = clamp01(run.t / DUR);
      const p = progress(mode, u);
      const speed = ((p - lastP) / Math.max(1e-4, dt)) * DUR;
      lastP = p;
      dist = p * TRAVEL;
      // 마지막 토막은 시간이 잘려 빠르기가 0 처럼 나오므로 바로 앞 값을 잇는다
      while (trace.length <= u * 100) trace.push(u >= 1 && trace.length ? trace[trace.length - 1]! : Math.max(0, speed));
      drawT += dt;
      if (drawT > 0.12 || u >= 1) {
        drawT = 0;
        if (tab === 1) board.redraw();
      }
      if (u >= 1) {
        run = null;
        if (mode === 0) ui?.res.set('bad', T.carryBad);
        else if (mode === 1) ui?.res.set('info', T.carryRope);
        else ui?.res.set('ok', T.carryOk);
      }
    }
    const rope = shownMode === 1;
    const chain = shownMode === 2;
    const hand = shownMode === 0;
    winchBase.visible = drum.visible = ropes.visible = tagRope.visible = rope;
    chainMotor.visible = sprockets.visible = links.visible = dogs.visible = tagChain.visible = chain;
    for (let k = 0; k < 3; k++) {
      const x = START[k]! + dist;
      put(frames, k, x, FY + 0.075, LZ);
      WHEEL.forEach(([dx, dz], w) => put(wheels, k * 4 + w, x + dx, FY + 0.036, LZ + dz, { rz: -dist / 0.036 }));
      // 걸쇠: 사슬에서 올라와 차대 뒤 가로대를 민다
      put(dogs, k, x - 0.165, 0.11, LZ);
    }
    // 밧줄: 감는 통 → 앞 차대 → 가운데 → 뒤
    for (let k = 0; k < 3; k++) {
      const a = START[k]! + dist + 0.18;
      const b = k === 2 ? WX : START[k + 1]! + dist - 0.18;
      // 마지막 토막은 감는 통 윗자리로 비스듬히 올라간다
      const rise = k === 2 ? WR + 0.08 : 0;
      put(ropes, k, (a + b) / 2, FY + 0.09 + rise / 2, LZ, { sx: Math.hypot(b - a, rise), sy: 1, sz: 1, rz: Math.atan2(rise, b - a) });
    }
    drum.rotation.z = -dist / WR;
    for (let i = 0; i < 2; i++) put(sprockets, i, i ? SX : -SX, 0.05, LZ, { rz: -dist / SR });
    const total = SX * 4 + Math.PI * SR * 2;
    for (let i = 0; i < NL; i++) {
      const [x, y, a] = loop((i * total) / NL + dist);
      put(links, i, x, y, LZ, { rz: a });
    }
    // 일꾼: 0~4 줄 뒤의 조립공, 5·6 손으로 미는 사람
    for (let w = 0; w < 5; w++) put(workers, w, -0.8 + w * 0.4, 0, -0.18, { rx: run ? 0.1 + 0.07 * Math.sin((run.t + w) * 8) : 0 });
    for (let w = 0; w < 2; w++) {
      const k = w ? 2 : 0;
      if (!hand) {
        put(workers, 5 + w, 0, 0, 0, { s: 0 });
        continue;
      }
      put(workers, 5 + w, START[k]! + dist - 0.25, FY, LZ, { ry: Math.PI / 2, rx: run ? 0.12 : 0 });
    }
  };
  step(0);

  return {
    update(dt0) {
      const dt = dt0 * fast;
      tl.update(dt);
      if (!active && !run) {
        idle += dt;
        if (idle > 2) {
          idle = 0;
          pick = 2;
          carry();
        }
      }
      step(dt);
    },
    dispose() {
      setHook('__msLineBuild', null);
    }
  };
}
