// solve-draw 「그려서 나타내요」(작업자 c/) — 탁자(받침) 위 상자 하나와 이젤에 세운 세 그림 틀(사투상·등각·투시, 투시 틀에는 소점 표시).
// 체험: 틀을 고르고 선택지(안쪽 길이·세 축 사이 각·소점)를 골라 「그리기」 → 창 안 캔버스와 3D 틀 판에 같은 상자가 그려진다.
//   틀에 맞으면 초록, 아니면 빨강 + 까닭(badOblique·badIso·badPersp). 세 틀을 모두 맞게 그리면 DRAW.exp.ok(끌어낸 설명 — DERIVED 꼬리표).
//   프리핸드 칸은 마우스(손가락)로 자유롭게 그린다. 3D 틀 판을 눌러도 그 틀이 골라진다.
// 그림은 기하적으로 맞게: 사투상 = 정면 실제 크기 + 45° 선 + 안쪽 길이 절반, 등각 = 서로 120° 인 세 축에 실제 길이, 투시 = 한 소점으로 모이는 선.
// 글은 data.ts 의 DRAW(V2-185~193). 상자 크기(3 : 2 : 2)는 체험용 숫자.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, light, slotView, resultLine, levelRow, el, btn, setHook, pickOn, C_COLOR, OK_GREEN, BAD_RED } from '../common';
import type { Slot } from '../zone';
import { DRAW, DERIVED, STATIONS, UI } from '../data';
import { Frame, bake, box, Sheet, Queue, hex } from './kit';

const T = DRAW.exp;
type Pt = [number, number];
/** 상자 너비·높이·안쪽 길이(체험용) */
const BW = 3;
const BH = 2;
const BD = 2;
const C45 = Math.cos(Math.PI / 4);
const C30 = Math.cos(Math.PI / 6);
const S30 = 0.5;
/** 틀마다 맞는 선택지 번호(depthChoices·angleChoices·vpChoices 의 둘째) */
const RIGHT = [1, 1, 1];
const OPTS = [DRAW.depthChoices, DRAW.angleChoices, DRAW.vpChoices];
const BAD = [T.badOblique, T.badIso, T.badPersp];

interface Shape {
  /** 정면·윗면·옆면(보이는 세 면) */
  faces: Pt[][];
  guides: [Pt, Pt][];
  marks: { p: Pt; t: string }[];
  vp?: Pt;
  horizon?: number;
}

/** 소점(투시 틀) — 상자 오른쪽 위 */
const VP: Pt = [BW + 1.7, BH + 1.5];
const PT = 0.58;
const toVp = (p: Pt): Pt => [VP[0] + (p[0] - VP[0]) * PT, VP[1] + (p[1] - VP[1]) * PT];

/** frame(0 사투상·1 등각·2 투시)과 고른 선택지 opt 로 그린 상자 */
function shape(frame: number, opt: number): Shape {
  const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
  if (frame === 0) {
    // 사투상: 정면은 실제 크기, 안쪽은 45° 선 — 길이는 opt 1 이면 절반(맞음), 0 이면 정면과 같게(틀림)
    const k = opt === 1 ? 0.5 : 1;
    const r: Pt = [k * BD * C45, k * BD * C45];
    const front: Pt[] = [
      [0, 0],
      [BW, 0],
      [BW, BH],
      [0, BH]
    ];
    const top: Pt[] = [[0, BH], [BW, BH], add([BW, BH], r), add([0, BH], r)];
    const side: Pt[] = [[BW, 0], add([BW, 0], r), add([BW, BH], r), [BW, BH]];
    const full: Pt = [BD * C45, BD * C45];
    return {
      faces: [front, top, side],
      guides: [
        [[BW, BH], add([BW, BH], full)],
        [[BW, 0], add([BW, 0], full)],
        [[0, BH], add([0, BH], full)]
      ],
      marks: [
        { p: [BW + 0.42, BH + 0.1], t: '45°' },
        { p: add([BW, 0], [full[0] * 0.5 + 0.18, full[1] * 0.5 - 0.1]), t: '½' }
      ]
    };
  }
  if (frame === 1) {
    if (opt === 1) {
      // 등각: 가까운 위 꼭짓점에서 서로 120° 인 세 축(아래, 오른쪽 위 30°, 왼쪽 위 30°)에 실제 길이를 옮긴다
      const P = (a: number, b: number, c: number): Pt => [a * BW * C30 - c * BD * C30, a * BW * S30 + c * BD * S30 + b * BH];
      const top0 = P(0, 1, 0);
      const L = 1.25;
      return {
        faces: [
          [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)],
          [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)],
          [P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)]
        ],
        guides: [
          [top0, [top0[0] + L * BW * C30, top0[1] + L * BW * S30]],
          [top0, [top0[0] - L * BD * C30, top0[1] + L * BD * S30]],
          [top0, [top0[0], top0[1] - L * BH]]
        ],
        marks: [{ p: [top0[0], top0[1] + 0.55], t: '120°' }]
      };
    }
    // 틀림(90°): 너비와 높이가 직각, 안쪽은 비스듬히 실제 길이 — 세 축이 120° 를 이루지 않는다
    const P = (a: number, b: number, c: number): Pt => [a * BW + c * BD * C45, b * BH + c * BD * C45];
    const top0 = P(0, 1, 0);
    return {
      faces: [
        [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)],
        [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)],
        [P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0)]
      ],
      guides: [],
      marks: [{ p: [top0[0] + 0.3, top0[1] - 0.3], t: '90°' }]
    };
  }
  // 투시: 정면 + 소점으로 모이는 선(opt 1, 맞음) / 소점 없이 나란한 선(opt 0, 틀림)
  const front: Pt[] = [
    [0, 0],
    [BW, 0],
    [BW, BH],
    [0, BH]
  ];
  const mid: Pt = [BW / 2, BH / 2];
  const shift: Pt = [toVp(mid)[0] - mid[0], toVp(mid)[1] - mid[1]];
  const back = (p: Pt): Pt => (opt === 1 ? toVp(p) : add(p, shift));
  return {
    faces: [front, [[0, BH], [BW, BH], back([BW, BH]), back([0, BH])], [[BW, 0], back([BW, 0]), back([BW, BH]), [BW, BH]]],
    guides: [
      [[0, BH], VP],
      [[BW, BH], VP],
      [[BW, 0], VP]
    ],
    marks: [],
    vp: VP,
    horizon: VP[1]
  };
}

/** 틀마다 두 선택지를 모두 담는 그림 범위(틀 안 자리가 바뀌지 않게) */
const BOUNDS = [0, 1, 2].map((f) => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const o of [0, 1]) {
    const s = shape(f, o);
    for (const p of [...s.faces.flat(), ...s.guides.flat(), ...(s.vp ? [s.vp] : [])]) {
      x0 = Math.min(x0, p[0]);
      y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]);
      y1 = Math.max(y1, p[1]);
    }
  }
  return { x0, y0, x1, y1 };
});

/** 한 틀 그리기: 종이 + 제목 + (쉬움) 점선 안내 + (투시) 소점 + 그린 상자(맞으면 초록·틀리면 빨강) */
function paintFrame(g: CanvasRenderingContext2D, rx: number, ry: number, rw: number, rh: number, frame: number, drawn: number, easy: boolean, picked: boolean): void {
  const u = rw / 512;
  g.save();
  g.fillStyle = '#fbf8f0';
  g.fillRect(rx, ry, rw, rh);
  g.strokeStyle = picked ? hex(0xe8a020) : hex(C_COLOR);
  g.lineWidth = (picked ? 12 : 8) * u;
  g.strokeRect(rx + 4 * u, ry + 4 * u, rw - 8 * u, rh - 8 * u);
  g.fillStyle = '#2a2a2a';
  g.font = `900 ${46 * u}px ${FONT}`;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillText(DRAW.frames[frame]!, rx + 22 * u, ry + 16 * u);
  const b = BOUNDS[frame]!;
  const top = 70 * u;
  const m = 34 * u;
  const sc = Math.min((rw - 2 * m) / (b.x1 - b.x0), (rh - top - m) / (b.y1 - b.y0));
  const ox = rx + (rw - (b.x1 - b.x0) * sc) / 2 - b.x0 * sc;
  const oy = ry + top + (rh - top - m + (b.y1 - b.y0) * sc) / 2 + b.y0 * sc;
  const P = (p: Pt): [number, number] => [ox + p[0] * sc, oy - p[1] * sc];
  const ref = shape(frame, RIGHT[frame]!);
  if (easy) {
    g.setLineDash([10 * u, 9 * u]);
    g.strokeStyle = 'rgba(60,110,170,0.75)';
    g.lineWidth = 3 * u;
    for (const [a, c] of ref.guides) {
      g.beginPath();
      g.moveTo(...P(a));
      g.lineTo(...P(c));
      g.stroke();
    }
    if (ref.horizon !== undefined) {
      g.beginPath();
      g.moveTo(rx + 20 * u, P([0, ref.horizon])[1]);
      g.lineTo(rx + rw - 20 * u, P([0, ref.horizon])[1]);
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = 'rgba(40,90,150,0.9)';
    g.font = `800 ${26 * u}px ${FONT}`;
    g.textBaseline = 'middle';
    for (const k of ref.marks) g.fillText(k.t, ...P(k.p));
  }
  if (ref.vp) {
    const [vx, vy] = P(ref.vp);
    g.fillStyle = hex(0xd04a8a);
    g.beginPath();
    g.arc(vx, vy, 9 * u, 0, Math.PI * 2);
    g.fill();
    g.font = `800 ${26 * u}px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(DRAW.labels.vp, vx - 6 * u, vy - 10 * u);
    g.textAlign = 'left';
  }
  if (drawn >= 0) {
    const s = shape(frame, drawn);
    const good = drawn === RIGHT[frame];
    const col = good ? OK_GREEN : BAD_RED;
    const tints = [0.16, 0.3, 0.42];
    s.faces.forEach((f, i) => {
      g.beginPath();
      f.forEach((p, k) => (k ? g.lineTo(...P(p)) : g.moveTo(...P(p))));
      g.closePath();
      g.fillStyle = hex(col, tints[i]!);
      g.fill();
    });
    g.strokeStyle = hex(good ? 0x1f8a48 : 0xd02a1a);
    g.lineWidth = 6 * u;
    g.lineJoin = 'round';
    for (const f of s.faces) {
      g.beginPath();
      f.forEach((p, k) => (k ? g.lineTo(...P(p)) : g.moveTo(...P(p))));
      g.closePath();
      g.stroke();
    }
    if (!good && s.marks.length && frame === 1) {
      g.fillStyle = hex(0xd02a1a);
      g.font = `800 ${26 * u}px ${FONT}`;
      for (const k of s.marks) g.fillText(k.t, ...P(k.p));
    }
  }
  g.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const F = new Frame(s);
  const top = plinthFor(c, s, M.glowC);
  // ── 정적: 이젤 셋(다리·받침턱·뒤판)과 상자 ──
  const st = F.group();
  const FX = [-0.84, 0, 0.84];
  const FZ = -0.3;
  const PW = 0.62;
  const TILT = 0.12;
  const cy = top + 0.13 + PW / 2;
  for (const x of FX) {
    st.add(box(M.woodDark, [0.03, 0.82, 0.03], [x - 0.24, top + 0.4, FZ - 0.08], [-TILT, 0, 0]));
    st.add(box(M.woodDark, [0.03, 0.82, 0.03], [x + 0.24, top + 0.4, FZ - 0.08], [-TILT, 0, 0]));
    st.add(box(M.woodDark, [0.03, 0.78, 0.03], [x, top + 0.38, FZ - 0.26], [0.38, 0, 0]));
    st.add(box(M.wood, [PW + 0.06, 0.03, 0.06], [x, top + 0.115, FZ + 0.02]));
    st.add(box(M.ply, [PW + 0.04, PW + 0.04, 0.015], [x, cy, FZ - 0.012], [-TILT, 0, 0]));
  }
  // 상자(정면 앞쪽, 너비 : 높이 : 안쪽 = 3 : 2 : 2)
  const bx = 0;
  const bz = 0.42;
  st.add(box(M.card, [0.3, 0.2, 0.2], [bx, top + 0.1, bz]));
  st.add(box(M.tape, [0.3, 0.004, 0.05], [bx, top + 0.202, bz]));
  st.add(box(M.paper, [0.12, 0.07, 0.003], [bx, top + 0.1, bz + 0.1015]));
  bake(c, st);
  // ── 세 틀 판(캔버스 하나, 그리기 호출 1) ──
  const sheet = new Sheet(
    1536,
    512,
    FX.map((x, i) => ({ px: [i * 512, 0, 512, 512] as [number, number, number, number], size: [PW, PW] as [number, number], pos: [x, cy, FZ] as [number, number, number], tilt: TILT }))
  );
  const mov = F.group();
  mov.add(sheet.mesh);
  c.kit.root.add(mov);
  // 이름표
  tags.add(DRAW.title, F.w(0, top + 1.12, FZ - 0.05), { yaw: s.yaw, color: C_COLOR });
  FX.forEach((x, i) => tags.add([DRAW.labels.oblique, DRAW.labels.iso, DRAW.labels.persp][i]!, F.w(x, top + 0.92, FZ - 0.05), { yaw: s.yaw, color: C_COLOR }));
  tags.add(DRAW.labels.box, F.w(bx + 0.33, top + 0.12, bz), { yaw: s.yaw, color: C_COLOR });
  light(c, F.w(0, 4.4, 2.0), F.w(0, top + 0.3, -0.1), { intensity: 130, angle: 0.42 });

  // ── 상태 ──
  let easy = true;
  let frame = 0;
  const sel = [0, 0, 0];
  const drawn = [-1, -1, -1];
  let done = false;
  let free = 0;
  const q = new Queue();
  let ui: {
    res: ReturnType<typeof resultLine>;
    cv: HTMLCanvasElement;
    opts: HTMLElement;
    frames: { set(i: number): void };
    derived: HTMLElement;
  } | null = null;
  let unpick: (() => void) | null = null;

  const paint3d = (): void => sheet.redraw((g) => [0, 1, 2].forEach((i) => paintFrame(g, i * 512, 0, 512, 512, i, drawn[i]!, easy, ui !== null && i === frame)));
  const paintCv = (): void => {
    if (!ui) return;
    const g = ui.cv.getContext('2d')!;
    g.clearRect(0, 0, ui.cv.width, ui.cv.height);
    paintFrame(g, 0, 0, ui.cv.width, ui.cv.height, frame, drawn[frame]!, easy, false);
  };
  const paintOpts = (): void => {
    if (!ui) return;
    ui.opts.innerHTML = '';
    OPTS[frame]!.forEach((label, i) => {
      const b = el('button', sel[frame] === i ? 'sel' : '', label);
      b.type = 'button';
      b.addEventListener('click', () => {
        sel[frame] = i;
        paintOpts();
      });
      ui!.opts.appendChild(b);
    });
  };
  const paintAll = (): void => {
    paint3d();
    paintCv();
    paintOpts();
  };
  const pickFrame = (i: number): void => {
    frame = i;
    ui?.frames.set(i);
    paintAll();
  };
  const drawNow = (): void => {
    const f = frame;
    drawn[f] = sel[f]!;
    const good = drawn[f] === RIGHT[f];
    if (!ui) return;
    if (!good) {
      done = false;
      ui.derived.style.display = 'none';
      ui.res.set('bad', BAD[f]!);
    } else if (drawn.every((d, i) => d === RIGHT[i])) {
      done = true;
      ui.res.set('ok', T.ok);
      ui.derived.style.display = '';
    } else ui.res.set('info', T.good);
    paintAll();
  };
  const reset = (): void => {
    q.clear();
    frame = 0;
    sel.fill(0);
    drawn.fill(-1);
    done = false;
    ui?.frames.set(0);
    ui?.res.set('', '');
    if (ui) ui.derived.style.display = 'none';
    paintAll();
  };
  const demo = (): void => {
    reset();
    for (const f of [0, 1, 2]) {
      q.add(0.7, () => pickFrame(f));
      q.add(0.7, () => {
        sel[f] = RIGHT[f]!;
        paintOpts();
      });
      q.add(0.6, drawNow);
    }
  };

  const exp = new Exp({
    title: DRAW.title,
    line: DRAW.line,
    desc: DRAW.desc,
    view: slotView(s, top, 2.9, 1.4),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p: ExpPanel) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintAll();
      });
      p.text(T.head);
      p.body.appendChild(el('div', 'sv-sec', T.pickFrame));
      const frames = p.choices(DRAW.frames, (i) => pickFrame(i), frame);
      const opts = el('div', 'sv-pick');
      p.body.appendChild(opts);
      const r1 = el('div', 'sv-row');
      p.body.appendChild(r1);
      btn(r1, T.draw, drawNow, true);
      const cv = el('canvas', 'sv-cv');
      cv.width = 512;
      cv.height = 400;
      p.body.appendChild(cv);
      const res = resultLine(p.body);
      const derived = el('p', 'mk-exp-note');
      derived.appendChild(noteEl(DERIVED));
      derived.style.display = 'none';
      p.body.appendChild(derived);
      // 프리핸드 칸
      p.body.appendChild(el('div', 'sv-sec', T.free));
      const fc = el('canvas', 'sv-cv');
      fc.width = 512;
      fc.height = 260;
      const fg = fc.getContext('2d')!;
      const clearFree = (): void => {
        fg.fillStyle = '#fbf8f0';
        fg.fillRect(0, 0, fc.width, fc.height);
      };
      clearFree();
      let last: [number, number] | null = null;
      const at = (e: PointerEvent): [number, number] => {
        const r = fc.getBoundingClientRect();
        return [((e.clientX - r.left) / r.width) * fc.width, ((e.clientY - r.top) / r.height) * fc.height];
      };
      fc.addEventListener('pointerdown', (e) => {
        last = at(e);
        fc.setPointerCapture(e.pointerId);
      });
      fc.addEventListener('pointermove', (e) => {
        if (!last) return;
        const pt = at(e);
        fg.strokeStyle = '#2b2b33';
        fg.lineWidth = 3.2;
        fg.lineCap = 'round';
        fg.beginPath();
        fg.moveTo(...last);
        fg.lineTo(...pt);
        fg.stroke();
        last = pt;
        free++;
      });
      const up = (): void => {
        last = null;
      };
      fc.addEventListener('pointerup', up);
      fc.addEventListener('pointercancel', up);
      p.body.appendChild(fc);
      const r2 = el('div', 'sv-row');
      p.body.appendChild(r2);
      btn(r2, T.freeClear, () => {
        clearFree();
        free = 0;
      });
      const r3 = el('div', 'sv-row');
      p.body.appendChild(r3);
      btn(r3, UI.demo, demo);
      btn(r3, UI.reset, reset);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', T.note);
      p.body.appendChild(n);
      ui = { res, cv, opts, frames, derived };
      reset();
      unpick = pickOn(c, [sheet.mesh], (hit) => {
        const i = sheet.panelAt(hit.uv);
        if (i >= 0) pickFrame(i);
      });
      setHook('__svC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[DRAW.id], C_COLOR),
    exit: () => {
      q.clear();
      unpick?.();
      unpick = null;
      ui = null;
      paint3d();
      setHook('__svC', null);
    }
  });
  const hook = {
    state: () => ({ id: DRAW.id, easy, frame, sel: [...sel], drawn: [...drawn], done, free, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    pick: (i: number) => pickFrame(i),
    opt: (i: number) => {
      sel[frame] = i;
      paintOpts();
    },
    draw: () => drawNow()
  };
  c.kit.station({ id: DRAW.id, title: DRAW.title, pos: [s.pos[0] + F.fx * 1.3, s.pos[1] + F.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, experience: exp, desc: DRAW.desc });
  paint3d();

  return {
    update(dt) {
      q.update(dt);
    },
    dispose() {
      unpick?.();
      setHook('__svC', null);
      sheet.dispose();
    }
  };
}
