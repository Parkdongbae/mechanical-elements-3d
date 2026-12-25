// blend-print 「3D 바이오 프린팅」 — 노즐이 지나간 자리에만 방울(살아 있는 세포를 나타낸 구슬)이 놓이고, 층은 맨 아래에서 위로 쌓인다(FV-018).
// 실패: 맨 위층부터(받칠 층이 없어 접시로 떨어짐) · 노즐을 조금만 올림(뭉개짐) · 많이 올림(떨어지며 흐트러짐). 여섯 층을 쌓으면 성공.
// 귀·심장 같은 완성된 기관 모양은 만들지 않는다(값 표: 「만들려는 기술」까지) — 구불구불한 격자 조각 하나를 쌓는다.
// 그리기 호출: 방울 1 · 노즐 묶음 1 · 가로대 1 · 나오는 방울 1 · 판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, C_COLOR, btn, clamp01, ease, el, photoWall, rng, tag } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, backBoard, boardBg, boardBox, boardText, pBall, pBox, pCyl, pickSeg, stage } from '../kit';

const D = EXP.print;
const T = STATIONS['blend-print'];
const L = T.labels;
const LAYERS = 6;
/** 방울 지름 = 한 층 높이 */
const H = 0.052;
const NX = 11;
const NZ = 6;
const SX = 0.05;
const SZ = 0.1;
const CX = -0.42;
const CZ = 0.1;
const DISH = 0.1;

/** 한 층의 길: 짝수 층은 x 로 오가고, 홀수 층은 z 로 오간다(노즐이 지나가는 차례 그대로) */
function pathOf(layer: number): [number, number][] {
  const out: [number, number][] = [];
  if (layer % 2 === 0)
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) out.push([((j % 2 ? NX - 1 - i : i) - (NX - 1) / 2) * SX, (j - (NZ - 1) / 2) * SZ]);
  else
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) out.push([(i - (NZ - 1) / 2) * SZ, ((i % 2 ? NX - 1 - j : j) - (NX - 1) / 2) * SX]);
  return out;
}
const PATH = Array.from({ length: LAYERS }, (_, i) => pathOf(i));
const PER = NX * NZ;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'blend-print-printer', { lx: -0.4, y: 2.85, h: 1.5 });

  // ── 프린터 틀 ──
  const frame = 0xe4e8ec;
  st.put([pBox(frame, 1.16, 0.06, 0.92, CX, 0.03, CZ), pBox(frame, 0.06, 0.86, 0.06, CX - 0.55, 0.46, CZ - 0.4), pBox(frame, 0.06, 0.86, 0.06, CX + 0.55, 0.46, CZ - 0.4), pBox(frame, 1.16, 0.06, 0.06, CX, 0.9, CZ - 0.4), pBox(0x9fd0c0, 0.8, 0.02, 0.76, CX, 0.07, CZ)], M.paint);
  const rim = new THREE.CylinderGeometry(0.37, 0.36, 0.05, 48, 1, true);
  rim.translate(CX, DISH + 0.015, CZ);
  st.put([rim], M.glass);
  st.put([pCyl(0xf3f7f8, 0.36, 0.012, 'y', CX, DISH - 0.006, CZ, 48), pCyl(0xf3f7f8, 0.3, 0.02, 'y', CX, 0.085, CZ, 40)], M.paint);
  // 가로대(위아래로 움직임)와 노즐(가로대를 따라 움직임)
  const beam = st.mesh([pBox(0x59626c, 1.08, 0.045, 0.05),pBox(0xc8507e, 0.09, 0.08, 0.09, -0.55, 0, 0), pBox(0xc8507e, 0.09, 0.08, 0.09, 0.55, 0, 0)], M.paint);
  const nozzle = st.mesh([pCyl(0xdfe5ea, 0.038, 0.17, 'y', 0, 0.165, 0, 24), pCyl(0xe89ab8, 0.031, 0.1, 'y', 0, 0.145, 0, 20), pCyl(0x59626c, 0.044, 0.02, 'y', 0, 0.255, 0, 24), pCyl(0xaab3bb, 0.038, 0.05, 'y', 0, 0.055, 0, 20, 0.012), pCyl(0xaab3bb, 0.011, 0.03, 'y', 0, 0.015, 0, 14), pBox(0x59626c, 0.1, 0.05, 0.1, 0, 0.29, 0), pBox(0xc8507e, 0.05, 0.03, 0.68, 0, 0.33, -0.3)], M.paint);

  const bead = new THREE.SphereGeometry(H * 0.56, 14, 10);
  const beads = new THREE.InstancedMesh(bead, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), LAYERS * PER);
  beads.frustumCulled = false;
  beads.castShadow = true;
  const cols = [0xf0a0b8, 0xe57f9c];
  const colr = new THREE.Color();
  for (let i = 0; i < LAYERS * PER; i++) beads.setColorAt(i, colr.set(cols[Math.floor(i / PER) % 2]!));
  st.g.add(beads);
  const wet = st.mesh([pBall(0xf0a0b8, H * 0.4)], M.paint);
  // 노즐 이름표는 노즐을 따라다닌다
  const nz0 = tag(L.nozzle!, 0.055, C_COLOR);
  nz0.position.set(0, 0.41, 0.06);
  nozzle.add(nz0);
  st.tg(L.dish!, CX, 0.05, CZ + 0.49);

  // ── 상태 ──
  type Mode = 'idle' | 'run' | 'bad';
  let mode: Mode = 'idle';
  /** 놓인 방울 수 */
  let laid = 0;
  let goal = 0;
  let from = 1;
  let gap = 1;
  let acc = 0;
  let bad = 0;
  let nudge = 0;
  let showing = false;
  /** 제대로 쌓인 층 수 */
  const good = (): number => (bad ? Math.max(0, Math.ceil(laid / PER) - 1) : Math.floor(laid / PER));
  const board = backBoard(st, { pw: 620, ph: 640, w: 0.86, y: 0.62, x: 0.78, z: -0.36 }, (q, w, h) => {
    boardBg(q, w, h, '#2b2320');
    const n = good();
    boardText(q, fill(D.count, { 수: n }), w / 2, 56, 52, '#ffffff', 'center', w - 50);
    // 옆에서 본 층: 아래에서 위로
    for (let i = 0; i < LAYERS; i++) {
      const y = h - 96 - i * 72;
      // 제대로 쌓이지 않은 층은 채우지 않고 붉은 테만 두른다
      const spoiled = bad > 0 && i === n;
      const part = spoiled ? 0 : clamp01((laid - i * PER) / PER);
      boardBox(q, 110, y, w - 160, 56, 16, 'rgba(255,255,255,.07)', spoiled ? '#ff7a5c' : 'rgba(255,255,255,.3)', spoiled ? 6 : 3);
      if (part > 0.01) boardBox(q, 110, y, Math.max(30, (w - 160) * part), 56, 16, i % 2 ? '#e57f9c' : '#f0a0b8');
      boardText(q, String(i + 1), 62, y + 29, 44, 'rgba(255,255,255,.8)', 'center');
    }
  });
  const o = new THREE.Object3D();
  const r = rng(19);
  const jit = Array.from({ length: PER * 2 }, () => [r() - 0.5, r() - 0.5, r()] as const);
  const yOf = (layer: number): number => DISH + H * 0.5 + layer * H;
  /** 방울 자리 다시 놓기. bad: 1 뭉갬 · 2 흐트러짐 · 3 접시로 떨어짐(맨 위층부터) */
  const place = (): void => {
    for (let i = 0; i < LAYERS * PER; i++) {
      if (i >= laid) {
        o.position.set(0, -5, 0);
        o.scale.setScalar(1e-5);
      } else {
        const la = Math.floor(i / PER);
        const [x, z] = PATH[la]![i % PER]!;
        const last = laid - i <= PER && bad > 0;
        const j = jit[i % PER]!;
        o.scale.set(1, 1, 1);
        o.position.set(CX + x, yOf(la), CZ + z);
        if (last && bad === 1) {
          o.scale.set(1.45, 0.42, 1.45);
          o.position.y = yOf(la) - H * 0.34;
        } else if (last && bad === 2) {
          o.position.x += j[0] * 0.1;
          o.position.z += j[1] * 0.1;
          o.position.y -= j[2] * H * 0.1;
        } else if (last && bad === 3) {
          const rr = Math.min(1, 0.31 / Math.max(0.31, Math.hypot(x, z) * 1.15 + 0.05));
          o.position.set(CX + (x * 1.15 + j[0] * 0.09) * rr, DISH + H * 0.5, CZ + (z * 1.1 + j[1] * 0.09) * rr);
        }
      }
      o.updateMatrix();
      beads.setMatrixAt(i, o.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
  };
  let segs: Seg[] = [];
  let hard: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  const sync = (): void => {
    segs[0]?.set(from);
    segs[1]?.set(gap);
    if (hard) hard.style.display = lab.easy ? 'none' : '';
    if (count) count.textContent = fill(D.count, { 수: good() });
    place();
    board.redraw();
  };
  const wipe = (): void => {
    mode = 'idle';
    laid = goal = bad = 0;
    acc = 0;
    sync();
  };
  const start = (n: number): void => {
    if (mode === 'run') return;
    if (bad || laid >= LAYERS * PER) wipe();
    goal = Math.min(LAYERS, Math.floor(laid / PER) + n) * PER;
    mode = 'run';
    acc = 0;
    if (from === 0) bad = 3; // 받칠 층이 없어 놓는 대로 접시로 떨어진다
    lab.res?.set('info', D.going);
  };
  const change = (f: () => void): void => {
    lab.user();
    f();
    wipe();
    lab.res?.set('', '');
  };
  /** 한 층을 다 놓았을 때 */
  const layerDone = (): void => {
    const n = Math.floor(laid / PER);
    if (from === 0) bad = 3;
    // 첫 층은 접시 바로 위라 높이 차이가 없다 — 둘째 층부터 드러난다
    else if (n >= 2 && gap === 0) bad = 1;
    else if (n >= 2 && gap === 2) bad = 2;
    if (bad) {
      mode = 'bad';
      lab.res?.set('bad', bad === 3 ? D.air : bad === 1 ? D.low : D.high);
      if (bad === 3) goal = laid;
    } else if (n >= LAYERS) {
      mode = 'idle';
      lab.res?.set('ok', D.success);
    } else {
      if (laid >= goal) mode = 'idle';
      lab.res?.set('info', fill(D.layer, { 수: n }));
    }
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'bigger', 'faster'],
    view: { pos: st.W(-0.1, 1.15, 2.7), target: st.W(0, 0.5, 0) },
    bubbleY: st.top + 1.5,
    controls: (p) => {
      const n0 = p.body.childElementCount;
      const a = pickSeg(p, D.from, D.froms, 'from', (i) => change(() => (from = i)));
      const b = pickSeg(p, D.gap, D.gaps, 'gap', (i) => change(() => (gap = i)));
      hard = el('div');
      hard.append(...[...p.body.children].slice(n0));
      p.body.appendChild(hard);
      segs = [a, b];
      count = el('p', 'bl-count');
      p.body.appendChild(count);
      const q = el('div', 'bl-row');
      q.append(btn(D.one, 'one', () => (lab.user(), start(1)), 'mk-btn mk-btn-primary'), btn(D.rest, 'rest', () => (lab.user(), start(LAYERS))));
      p.body.appendChild(q);
    },
    reset: () => {
      from = lab.easy ? 1 : 0;
      gap = lab.easy ? 1 : 0;
      wipe();
    },
    demo: () => {
      from = gap = 1;
      sync();
      lab.after(0.8, () => start(3));
    },
    exit: () => {
      segs = [];
      hard = count = null;
      showing = false;
    }
  });
  place();

  let nx = CX;
  let nz = CZ;
  let ny = yOf(0) + H * 0.5;
  let rest = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 여섯 층을 천천히 쌓고 잠시 쉰 뒤 다시
        if (!showing) {
          showing = true;
          from = gap = 1;
          wipe();
        }
        if (mode !== 'run') {
          rest += d;
          if (rest > 4) {
            rest = 0;
            if (laid >= LAYERS * PER) wipe();
            goal = LAYERS * PER;
            mode = 'run';
          }
        }
      }
      const layer = Math.min(LAYERS - 1, Math.floor(laid / PER));
      if (mode === 'run') {
        acc += d * (lab.on ? 46 : 20);
        while (acc >= 1 && mode === 'run') {
          acc -= 1;
          laid++;
          if (laid % PER === 0) {
            layerDone();
            if (laid >= goal) mode = bad ? 'bad' : 'idle';
          }
        }
        place();
        nudge += d;
        if (nudge > 0.12) {
          nudge = 0;
          board.redraw();
        }
      }
      // 노즐: 지금 놓는 자리 바로 위. 맨 위층부터면 여섯째 층 높이에서 허공에 놓는다
      const i = Math.min(LAYERS * PER - 1, laid);
      const la = Math.floor(i / PER);
      const [px, pz] = PATH[la]![i % PER]!;
      const step = gap === 0 ? 0.35 : gap === 2 ? 2.1 : 1;
      const h = from === 0 ? yOf(LAYERS - 1) : DISH + H * 0.5 + la * H * step;
      nx = ease(nx, CX + px, d, 26);
      nz = ease(nz, CZ + pz, d, 26);
      ny = ease(ny, h + H * 0.5 + (mode === 'run' ? 0 : 0.03), d, 9);
      nozzle.position.set(nx, ny, nz);
      beam.position.set(CX, ny + 0.29, CZ - 0.34);
      wet.visible = mode === 'run' && (from === 0 || gap === 2);
      const fall = (t * 3) % 1;
      wet.position.set(nx, ny - fall * Math.max(0.02, ny - (from === 0 ? DISH : yOf(layer))), nz);
    },
    dispose: () => lab.dispose()
  };
}
