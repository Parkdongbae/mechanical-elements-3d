// mass-line-why 「한 대에 12시간 30분」 — 평벨트 위 장난감 차 세 대와 일꾼. 스위치 셋(규격 맞춘 부품·잘게 나눈 작업·일감이 흘러오기)에 따라
// 일꾼이 차에서 차로 걸어 다니거나, 차가 벨트를 타고 일꾼 앞으로 온다. 차에는 차대 → 바퀴 → 기관 → 몸체가 차례로 붙는다.
// 벨트는 동쪽(오른쪽) 드럼 뒤의 전동기가 돌리고 넓은 면이 드럼 테를 감싼다. 걸린 시간 막대의 눈금은 체험용, 「약 12시간 30분」만 기록(M2-157).
// 글은 data.ts 의 LWHY(M2-156~158, M2-160, M2-171).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Timeline, el, resultLine, levelRow, row, btn, infoInto, setHook, C_COLOR, clamp01, ensureCss } from '../common';
import { LWHY, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, many, put, stage, still, tagsTo, notes, paint, workerParts, viewAt } from '../b/base';

const T = LWHY.exp;
const L = LWHY.labels;
/** 벨트 윗면 높이, 드럼 반지름, 드럼 x(±), 차 줄 z, 일꾼 z */
const BY = 0.16;
const DR = 0.055;
const DX = 1.12;
const WZ = -0.3;
/** 흐를 때 차가 서는 자리 */
const POS = (i: number): number => -0.93 + i * 0.31;
/** 멈춘 자리 조립의 차 자리 */
const STILL = [-0.66, 0, 0.66];

type Key = [number, number];
interface Plan {
  cars: Key[][];
  workers: Key[][];
  /** built[차][부품] = 붙는 때 */
  built: number[][];
  /** [시작, 끝, 일꾼] */
  busy: [number, number, number][];
  dur: number;
}

function at(k: Key[], t: number): number {
  if (t <= k[0]![0]) return k[0]![1];
  for (let i = 1; i < k.length; i++) {
    const [t1, x1] = k[i]!;
    if (t <= t1) {
      const [t0, x0] = k[i - 1]!;
      return x0 + ((x1 - x0) * (t - t0)) / Math.max(1e-6, t1 - t0);
    }
  }
  return k[k.length - 1]![1];
}

/** 켠 것에 따라 움직임 짜기 */
function plan(std: boolean, split: boolean, flow: boolean): Plan {
  const job = std ? 0.8 : 1.5;
  const built = [0, 1, 2].map(() => [Infinity, Infinity, Infinity]);
  const busy: [number, number, number][] = [];
  const n = split ? 3 : 1;
  if (flow) {
    const home = split ? [POS(2), POS(3), POS(4)] : [POS(3)];
    const workers: Key[][] = home.map((x) => [[0, x]]);
    // 차 0 이 앞장: 처음 자리 2·1·0
    const idx = [2, 1, 0];
    const cars: Key[][] = idx.map((i) => [[0, POS(i)]]);
    let t = 0.3;
    const move = (): void => {
      cars.forEach((k, c) => k.push([t, POS(idx[c]!)]));
      for (let c = 0; c < 3; c++) idx[c]!++;
      t += 0.5;
      cars.forEach((k, c) => k.push([t, POS(idx[c]!)]));
    };
    if (split) {
      for (let step = 0; step < 5; step++) {
        if (step) move();
        let any = false;
        for (let c = 0; c < 3; c++) {
          const j = idx[c]! - 2;
          if (j < 0 || j > 2) continue;
          any = true;
          busy.push([t, t + job, j]);
          built[c]![j] = t + job * 0.8;
        }
        if (any) t += job;
      }
    } else {
      for (let c = 0; c < 3; c++) {
        move();
        for (let j = 0; j < 3; j++) {
          busy.push([t, t + job, 0]);
          built[c]![j] = t + job * 0.8;
          t += job;
        }
      }
    }
    return { cars, workers, built, busy, dur: t + 0.2 };
  }
  // 멈춘 자리: 일꾼이 차에서 차로
  const cars: Key[][] = STILL.map((x) => [[0, x]]);
  const walk = 0.7;
  const workers: Key[][] = [];
  const free = [0, 0, 0];
  let end = 0;
  for (let w = 0; w < n; w++) {
    const k: Key[] = [[0, STILL[0]! - 0.3 - w * 0.14]];
    let t = 0;
    for (let c = 0; c < 3; c++) {
      k.push([t + walk, STILL[c]!]);
      t += walk;
      // 앞사람이 그 차에서 끝낼 때까지 기다린다
      if (free[c]! > t) {
        k.push([free[c]!, STILL[c]!]);
        t = free[c]!;
      }
      const jobs = split ? [w] : [0, 1, 2];
      for (const j of jobs) {
        busy.push([t, t + job, w]);
        built[c]![j] = t + job * 0.8;
        t += job;
        k.push([t, STILL[c]!]);
      }
      free[c] = t;
    }
    workers.push(k);
    end = Math.max(end, t);
  }
  return { cars, workers, built, busy, dur: end + 0.2 };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, LWHY.title, C_COLOR, 1.22, c.M.glowC);
  if (LWHY.part) tags.add(LWHY.part, st.w([0, 1.08, -0.5]), { yaw: s.yaw, color: C_COLOR });
  const g = st.g;

  const fixed: THREE.BufferGeometry[] = [
    // 벨트 틀·다리
    bx(DX * 2, 0.04, 0.02, K.steelDark, 0, BY - DR, 0.19),
    bx(DX * 2, 0.04, 0.02, K.steelDark, 0, BY - DR, -0.19),
    ...[-1.02, 0, 1.02].flatMap((x) => [-0.19, 0.19].map((z) => bx(0.04, BY - DR, 0.03, K.iron, x, (BY - DR) / 2, z))),
    // 벨트 윗띠·아랫띠
    bx(DX * 2, 0.012, 0.32, K.black, 0, BY - 0.006, 0),
    bx(DX * 2, 0.012, 0.32, K.black, 0, BY - DR * 2 + 0.006, 0),
    // 전동기(동쪽 드럼 뒤 끝)
    cy(0.06, 0.14, K.green, DX, BY - DR, -0.3, 'z'),
    cy(0.015, 0.06, K.chrome, DX, BY - DR, -0.2, 'z'),
    bx(0.12, BY - DR - 0.05, 0.12, K.iron, DX, (BY - DR - 0.05) / 2, -0.3)
  ];
  // 부품 상자 선반(일꾼 뒤)
  for (const x of [-0.31, 0, 0.31]) {
    fixed.push(bx(0.24, 0.02, 0.14, K.wood, x, 0.24, -0.55), bx(0.02, 0.24, 0.02, K.iron, x - 0.1, 0.12, -0.55), bx(0.02, 0.24, 0.02, K.iron, x + 0.1, 0.12, -0.55));
    fixed.push(bx(0.24, 0.05, 0.012, K.yellow, x, 0.27, -0.485), bx(0.24, 0.05, 0.012, K.yellow, x, 0.27, -0.615));
  }
  still(c, st, fixed);

  const drums = many(c, g, [cy(DR, 0.34, K.steel, 0, 0, 0, 'z', 20), bx(DR * 1.6, 0.012, 0.006, K.yellow, 0, 0, 0.174), bx(0.012, DR * 1.6, 0.006, K.yellow, 0, 0, 0.174)], 2);
  const NS = 14;
  const slats = many(c, g, [bx(0.012, 0.004, 0.32, K.iron)], NS);
  // 차(차대·바퀴·기관·몸체)
  const chassis = many(c, g, [bx(0.25, 0.026, 0.13, K.yellow, 0, 0.033, 0), bx(0.02, 0.012, 0.15, K.steel, -0.08, 0.033, 0), bx(0.02, 0.012, 0.15, K.steel, 0.08, 0.033, 0)], 3);
  const wheels = many(c, g, [cy(0.032, 0.02, K.black, 0, 0, 0, 'z', 14), cy(0.012, 0.022, K.chrome, 0, 0, 0, 'z', 8)], 12);
  const engines = many(c, g, [bx(0.06, 0.05, 0.08, K.copper), cy(0.012, 0.03, K.chrome, 0, 0.035, 0)], 3);
  const bodies = many(c, g, [bx(0.23, 0.05, 0.135, K.red, 0, 0, 0), bx(0.11, 0.055, 0.125, K.red, -0.035, 0.05, 0), bx(0.07, 0.032, 0.128, 0xbfe0f2, -0.035, 0.052, 0)], 3);
  const workers = many(c, g, workerParts(), 3);
  // 선반 위 부품(규격을 맞추면 가지런한 같은 꼴, 아니면 제각각)
  const stock = many(c, g, [paint(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), K.copper)], 9);

  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.car, -0.93, 0.36, 0.14],
      [L.worker, -0.66, 0.6, WZ],
      [L.bin, 0.55, 0.3, -0.55],
      [L.part, -0.55, 0.4, -0.55],
      [L.line, 0.72, 0.04, 0.3]
    ],
    C_COLOR
  );

  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let fast = 1;
  let active = false;
  let demo = false;
  const on = [false, false, false];
  let pl: Plan = plan(false, false, false);
  let t = 0;
  let running = false;
  let made = false;
  let spin = 0;
  let lastLead = 0;
  let idle = 0;
  let ui: { res: ReturnType<typeof resultLine>; sw: HTMLButtonElement[]; meter: { set(k: number, text?: string): void }; card: HTMLElement } | null = null;

  const timeOf = (): number => (on[0] ? 0.7 : 1) * (on[1] ? 0.65 : 1) * (on[2] ? 0.6 : 1);
  const paintUi = (): void => {
    if (!ui) return;
    ui.sw.forEach((b, i) => {
      b.classList.toggle('ms-on', on[i]!);
      b.setAttribute('aria-pressed', String(on[i]));
      b.textContent = easy ? `${T.switches[i]} · ${T.switchHelp[i]}` : T.switches[i]!;
    });
    ui.card.textContent = !on[0] && !on[1] && !on[2] ? T.oldCard : '';
  };
  const layout = (): void => {
    pl = plan(on[0]!, on[1]!, on[2]!);
    t = 0;
    running = false;
    made = false;
    lastLead = at(pl.cars[0]!, 0);
  };
  const flip = (i: number): void => {
    on[i] = !on[i];
    layout();
    ui?.res.set('', '');
    ui?.meter.set(0, '');
    paintUi();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    on.fill(false);
    layout();
    ui?.res.set('', '');
    ui?.meter.set(0, '');
    paintUi();
  };
  const run = (): void => {
    layout();
    running = true;
    ui?.res.set('', '');
    paintUi();
  };
  const finish = (): void => {
    running = false;
    made = true;
    demo = false;
    if (!on[0]) ui?.res.set('bad', T.failPart);
    else if (!on[2]) ui?.res.set('bad', T.failFlow);
    else if (!on[1]) ui?.res.set('bad', T.failSplit);
    else ui?.res.set('ok', T.ok);
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    ui?.meter.set(timeOf(), T.oldCard);
    [0, 1, 2].forEach((i) =>
      tl.add(1.4, () => {
        flip(i);
        ui?.res.set('info', T.switches[i]!);
        ui?.meter.set(timeOf(), '');
      })
    );
    tl.add(1.4, run);
  };

  const exp = new Exp({
    title: LWHY.title,
    line: LWHY.line,
    desc: LWHY.desc,
    view: viewAt(st, 0, 0.22, 2.2, 1.0),
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintUi();
      });
      p.text(T.how);
      const box = el('div', 'ms-row');
      p.body.appendChild(box);
      const sw = T.switches.map((label, i) => btn(box, label, () => !demo && flip(i)));
      sw.forEach((b) => (b.style.flexBasis = '100%'));
      const runRow = el('div', 'ms-row');
      p.body.appendChild(runRow);
      btn(runRow, T.run, () => !demo && run(), true);
      const meter = p.meter(T.timeBar);
      const card = el('div', 'ms-count');
      p.body.appendChild(card);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'exp', 'simple', 'size');
      ui = { res, sw, meter, card };
      reset();
      setHook('__msLineWhy', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[LWHY.id], C_COLOR),
    exit: () => {
      active = false;
      reset();
      ui = null;
      easy = true;
      setHook('__msLineWhy', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ on: [...on], running, made, demo, t: Math.round(t * 10) / 10, dur: Math.round(pl.dur * 10) / 10, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: LWHY.id, title: LWHY.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.5, experience: exp, desc: LWHY.desc });

  let clock = 0;
  const WHEEL: [number, number][] = [
    [-0.08, 0.075],
    [0.08, 0.075],
    [-0.08, -0.075],
    [0.08, -0.075]
  ];
  const step = (dt: number): void => {
    clock += dt;
    if (running) {
      t += dt;
      const k = clamp01(t / pl.dur);
      ui?.meter.set(timeOf() * k, k >= 1 && !on[0] && !on[1] && !on[2] ? T.oldCard : '');
      if (t >= pl.dur) finish();
    }
    // 벨트: 차가 띠를 타고 갈 때만 돈다(ω = v / R)
    const flow = on[2]!;
    const lead = at(pl.cars[0]!, t);
    if (flow) spin += Math.max(0, lead - lastLead);
    lastLead = lead;
    for (let i = 0; i < 2; i++) put(drums, i, i ? DX : -DX, BY - DR, 0, { rz: -spin / DR });
    for (let i = 0; i < NS; i++) {
      const gap = (DX * 2) / NS;
      put(slats, i, -DX + ((i * gap + spin) % (DX * 2)), BY + 0.001, 0);
    }
    for (let k = 0; k < 3; k++) {
      const x = at(pl.cars[k]!, t);
      const b = pl.built[k]!;
      const has = (j: number): boolean => t >= b[j]!;
      // 규격이 안 맞으면 붙이기 전에 부품이 걸려 덜컹거린다
      const fit = (j: number): number => (!on[0] && running && t > b[j]! - 1.1 && t < b[j]! ? 1 : 0);
      put(chassis, k, x, BY, 0);
      WHEEL.forEach(([dx, dz], w) => put(wheels, k * 4 + w, x + dx, BY + 0.032, dz, has(0) ? { rz: flow ? -spin / 0.032 : 0 } : { s: 0 }));
      const j1 = fit(1);
      put(engines, k, x + 0.065, BY + 0.07 + j1 * 0.05 + j1 * 0.012 * Math.sin(clock * 23), j1 * 0.02 * Math.sin(clock * 17), has(1) || j1 ? { rz: j1 * 0.4 } : { s: 0 });
      const j2 = fit(2);
      put(bodies, k, x, BY + 0.105 + j2 * 0.11 + j2 * 0.01 * Math.sin(clock * 21), 0, has(2) || j2 ? { rz: j2 * 0.18 } : { s: 0 });
    }
    for (let w = 0; w < 3; w++) {
      const k = pl.workers[w];
      if (!k) {
        put(workers, w, 0, 0, 0, { s: 0 });
        continue;
      }
      const x = at(k, t);
      const busy = running && pl.busy.some(([a, b, who]) => who === w && t >= a && t < b);
      const walking = running && Math.abs(at(k, t + 0.05) - x) > 0.002;
      put(workers, w, x, walking ? Math.abs(Math.sin(clock * 11)) * 0.02 : 0, WZ, { rx: busy ? 0.16 + 0.1 * Math.sin(clock * (on[0] ? 9 : 16)) : 0, ry: walking ? Math.sign(at(k, t + 0.05) - x) * 1.1 : 0 });
    }
    for (let i = 0; i < 9; i++) {
      const bin = [-0.31, 0, 0.31][Math.floor(i / 3)]!;
      const neat = on[0]!;
      put(stock, i, bin - 0.07 + (i % 3) * 0.07, 0.268, -0.55, neat ? {} : { sx: 0.7 + ((i * 7) % 5) * 0.16, sy: 0.6 + ((i * 3) % 4) * 0.35, sz: 0.7 + ((i * 5) % 3) * 0.2, rz: ((i % 3) - 1) * 0.45, ry: i });
    }
  };
  step(0);

  return {
    update(dt0) {
      const dt = dt0 * fast;
      tl.update(dt);
      if (!active && !running) {
        idle += dt;
        if (idle > 2) {
          idle = 0;
          on.fill(true);
          run();
        }
      }
      step(dt);
    },
    dispose() {
      setHook('__msLineWhy', null);
    }
  };
}
