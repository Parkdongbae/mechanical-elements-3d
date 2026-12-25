// mass-steel-why 「선철과 강철은 달라요」(주인 갈래) — 받침 위 왼쪽에 반을 자른 용광로(고로: 철광석·석탄이 위에서 내려오며 녹고,
// 바닥에 고인 쇳물이 홈통을 따라 「선철 칸」으로 흘러간다), 가운데 「선철 칸」, 오른쪽 세로 탄소 눈금(0~4%)과 「강철 칸」.
// 체험 「쇠를 가려요」: 시료 카드(탄소 3.5·3.2·0.2·1.0% — 체험용 숫자)를 고르고 선철/강철 칸에 놓는다 → 눈금에 시료 막대가 그 탄소 높이로 오른다.
// 틀린 칸이면 failPig/failSteel + 붉은 고리, 넷을 다 맞으면 ok → 「더 좋은 강철은 어느 쪽?」. 시범 보기: 선철 시료의 탄소가 줄어 강철 띠로 내려온다.
// 글은 data.ts 의 WHY(M2-098 ~ M2-102). 쉬움에서만 눈금에 띠 색과 띠 이름이 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Board, el, resultLine, levelRow, row, infoInto, setHook, rigid, A_COLOR, clamp01, smooth, Timeline } from '../common';
import { WHY, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, frontView, world, box, cyl } from './base';

const T = WHY.exp;
const L = WHY.labels;
/** 시료 수(체험용) */
const N = T.samples.length;
/** 눈금 판: 가운데 (SX, SY, SZ), 크기 SW × SH, 캔버스 CW × CH */
const SX = 0.42;
const SZ = -0.22;
const SW = 0.42;
const SH = 1.0;
const SY = 0.16 + SH / 2;
const CW = 256;
const CH = 610;
/** 캔버스 안 0% 와 4% 자리 */
const C0 = 548;
const C4 = 58;
/** 칸: 0 선철 칸 · 1 강철 칸(가운데 x, z) */
const BIN: [number, number][] = [
  [-0.12, 0.16],
  [0.98, 0.16]
];
/** 칸 안 시료별 자리(시료마다 정해 둔다) */
const BIN_OFF: [number, number][] = [
  [-0.09, -0.06],
  [0.09, -0.06],
  [-0.09, 0.07],
  [0.09, 0.07]
];
/** 시료가 처음 놓인 줄(앞쪽) */
const START = (i: number): [number, number, number] => [-0.42 + i * 0.28, 0.035, 0.58];
/** 시료 막대 색 */
const BAR_COL = [0xe8b923, 0x3fa0d8, 0x58c06a, 0xd86aa0];

const cToCanvas = (c: number): number => C0 + ((C4 - C0) * c) / 4;
const cToY = (c: number): number => SY + SH / 2 - (cToCanvas(c) / CH) * SH;
/** 눈금 판 위 시료 막대 x(모형 좌표) */
const colX = (i: number): number => SX - SW / 2 + SW * ((92 + i * 40) / CW);

/** 「시료 2을」처럼 받침이 어긋나지 않게(2·4 로 끝나면 「를」) */
function placedText(name: string, bin: string): string {
  let s = fill(T.placed, { 시료: name, 칸: bin });
  if (/[24]$/.test(name)) s = s.replace(`${name}을`, `${name}를`);
  return s;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, WHY.title, WHY.part, 1.55);
  const g = f.g;
  const M = c.M;
  const brickDS = c.P.get('ms:a:brickDS', () => new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 0.9, side: THREE.DoubleSide }));
  const ironDS = c.P.get('ms:a:ironDS', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x3d4144 : 0x2e3134, metalness: 0.65, roughness: 0.55, side: THREE.DoubleSide }));
  const sand = c.P.get('ms:a:sand', () => new THREE.MeshStandardMaterial({ color: 0x8d7a5e, roughness: 0.95 }));

  // ── 용광로(반을 자른 단면, 앞이 잘려 안이 보인다) ──
  const FX = -0.78;
  const FZ = -0.14;
  const F = new THREE.Group();
  F.position.set(FX, 0, FZ);
  g.add(F);
  const outer: [number, number][] = [
    [0.3, 0],
    [0.31, 0.22],
    [0.37, 0.42],
    [0.28, 0.95],
    [0.21, 1.1],
    [0.21, 1.15]
  ];
  const wall = 0.065;
  const prof = [...outer, ...outer.map(([r, y]) => [r - wall, y] as [number, number]).reverse()].map(([r, y]) => new THREE.Vector2(r, y));
  // 안벽(내화 벽돌) — 뒤쪽 반만(phi π/2 ~ 3π/2 = z ≤ 0)
  F.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28, Math.PI / 2, Math.PI), brickDS));
  // 겉 철판(조금 크게, 바깥 선만)
  F.add(new THREE.Mesh(new THREE.LatheGeometry(outer.map(([r, y]) => new THREE.Vector2(r + 0.012, y)), 28, Math.PI / 2, Math.PI), ironDS));
  // 잘린 면(벽 두께) — 오른쪽·왼쪽
  const shape = new THREE.Shape(prof.map((v) => new THREE.Vector2(v.x, v.y)));
  const capR = new THREE.ShapeGeometry(shape);
  const capL = new THREE.ShapeGeometry(shape);
  capL.scale(-1, 1, 1);
  F.add(new THREE.Mesh(capR, brickDS), new THREE.Mesh(capL, brickDS));
  // 바닥판
  F.add(cyl(M.ironDark, 0.36, 0.03, [0, 0.015, 0], 'y', 20));
  // 바닥에 고인 쇳물(반원기둥 + 잘린 면)
  const poolG = new THREE.CylinderGeometry(0.235, 0.235, 0.12, 20, 1, false, Math.PI / 2, Math.PI);
  poolG.translate(0, 0.09, 0);
  F.add(new THREE.Mesh(poolG, M.molten));
  F.add(box(M.molten, [0.47, 0.12, 0.004], [0, 0.09, -0.002]));
  // 꼭대기 넣는 곳(테)
  F.add(cyl(M.ironDark, 0.23, 0.03, [0, 1.165, 0], 'y', 20));
  rigid([F]);

  // 위에서 내려오며 녹는 철광석·석탄 덩이(한 묶음)
  const NC = 34;
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.032, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.1 }), NC);
  chunks.position.set(FX, 0, FZ);
  g.add(chunks);
  const ore = new THREE.Color((M.ore as THREE.MeshStandardMaterial).color);
  const coal = new THREE.Color(0x2a2a2c);
  const cs = Array.from({ length: NC }, (_, k) => ({ ph: (k * 0.6180339) % 1, a: Math.PI * (0.55 + 0.9 * ((k * 0.3819) % 1)), rr: 0.25 + 0.7 * ((k * 0.7071) % 1), spin: k }));
  cs.forEach((_, k) => chunks.setColorAt(k, k % 2 ? coal : ore));
  const dm = new THREE.Object3D();
  const placeChunks = (t: number): void => {
    for (let k = 0; k < NC; k++) {
      const q = cs[k]!;
      const ph = (q.ph + t * 0.05) % 1;
      const y = 1.1 - ph * 0.82; // 1.1 → 0.28
      const rIn = y > 0.95 ? 0.13 : y > 0.42 ? 0.13 + ((0.95 - y) / 0.53) * 0.16 : 0.29 - ((0.42 - y) / 0.2) * 0.05;
      const r = rIn * q.rr;
      dm.position.set(Math.sin(q.a) * r, y, Math.cos(q.a) * r - 0.035);
      dm.rotation.set(q.spin, q.spin * 1.7 + t * 0.2, 0);
      // 아래로 갈수록 녹아 작아진다
      dm.scale.setScalar(y < 0.48 ? Math.max(0.01, (y - 0.28) / 0.2) : 1);
      dm.updateMatrix();
      chunks.setMatrixAt(k, dm.matrix);
    }
    chunks.instanceMatrix.needsUpdate = true;
  };
  placeChunks(0);

  // ── 홈통 → 선철 칸, 칸 둘, 눈금 받침대 ──
  const S = new THREE.Group();
  g.add(S);
  const runL = 0.42;
  const run = new THREE.Group();
  run.position.set(FX + 0.29, 0.07, FZ + 0.04);
  run.rotation.set(0, -0.5, -0.1);
  run.add(box(sand, [runL, 0.03, 0.08], [runL / 2, 0, 0]), box(sand, [runL, 0.04, 0.015], [runL / 2, 0.02, 0.035]), box(sand, [runL, 0.04, 0.015], [runL / 2, 0.02, -0.035]));
  run.add(box(M.molten, [runL, 0.012, 0.05], [runL / 2, 0.018, 0]));
  run.updateMatrixWorld(true);
  for (const m of [...run.children]) {
    m.applyMatrix4(run.matrix);
    S.add(m);
  }
  for (const [bx, bz] of BIN) {
    S.add(box(sand, [0.42, 0.03, 0.32], [bx, 0.015, bz]));
    S.add(box(M.ironDark, [0.44, 0.05, 0.02], [bx, 0.025, bz - 0.16]), box(M.ironDark, [0.44, 0.05, 0.02], [bx, 0.025, bz + 0.16]));
    S.add(box(M.ironDark, [0.02, 0.05, 0.32], [bx - 0.21, 0.025, bz]), box(M.ironDark, [0.02, 0.05, 0.32], [bx + 0.21, 0.025, bz]));
  }
  // 선철 칸 안 쇳물 고임(홈통 끝)
  S.add(box(M.molten, [0.12, 0.012, 0.08], [BIN[0]![0] - 0.13, 0.036, BIN[0]![1] - 0.08]));
  S.add(box(M.steelDark, [SW + 0.06, 0.04, 0.12], [SX, 0.02, SZ]), box(M.steelDark, [0.04, SH + 0.12, 0.03], [SX, 0.16 + SH / 2 - 0.04, SZ - 0.03]));
  S.add(box(M.steelDark, [SW + 0.04, SH + 0.04, 0.012], [SX, SY, SZ - 0.01]));
  // 시료 줄 받침(앞쪽 얇은 판 — 고르기 전 시료가 놓이는 자리)
  S.add(box(M.steel, [1.12, 0.012, 0.14], [0, 0.006, 0.58]));
  rigid([S]);

  // ── 탄소 눈금(그림판) ──
  let easy = true;
  /** 시료 막대 높이(탄소 %), 없으면 null */
  const barC: (number | null)[] = Array(N).fill(null);
  const drawScale = (cg: CanvasRenderingContext2D, w: number): void => {
    cg.fillStyle = '#f3efe6';
    cg.fillRect(0, 0, w, CH);
    if (easy) {
      cg.fillStyle = 'rgba(224,112,46,0.32)';
      cg.fillRect(54, cToCanvas(4), w - 60, cToCanvas(3) - cToCanvas(4));
      cg.fillStyle = 'rgba(74,143,200,0.2)';
      cg.fillRect(54, cToCanvas(2), w - 60, cToCanvas(0) - cToCanvas(2));
      cg.fillStyle = 'rgba(74,143,200,0.3)';
      cg.fillRect(54, cToCanvas(1.7), w - 60, cToCanvas(0.15) - cToCanvas(1.7));
    }
    cg.textAlign = 'right';
    cg.textBaseline = 'middle';
    cg.font = '800 24px sans-serif';
    for (let k = 0; k <= 8; k++) {
      const y = cToCanvas(k / 2);
      cg.lineWidth = k % 2 ? 2 : 3;
      cg.strokeStyle = k % 2 ? 'rgba(43,46,49,0.3)' : 'rgba(43,46,49,0.6)';
      cg.beginPath();
      cg.moveTo(k % 2 ? 46 : 40, y);
      cg.lineTo(w - 6, y);
      cg.stroke();
      cg.fillStyle = '#2b2e31';
      if (k % 2 === 0) cg.fillText(`${k / 2}%`, 50, y - 15);
    }
    if (easy) {
      cg.textAlign = 'left';
      cg.font = '800 21px sans-serif';
      cg.fillStyle = '#9a3c10';
      cg.fillText(L.pigBand, 60, cToCanvas(3.82)); // 시료 막대(3.5 아래)와 겹치지 않게 띠 위쪽
      cg.fillStyle = '#1d4f7c';
      cg.fillText(L.steelBand, 60, cToCanvas(1.85) + 14);
    }
    // 시료 번호(아래 줄)
    cg.textAlign = 'center';
    cg.font = '900 26px sans-serif';
    for (let i = 0; i < N; i++) {
      const x = 92 + i * 40;
      cg.fillStyle = '#' + BAR_COL[i]!.toString(16).padStart(6, '0');
      cg.fillRect(x - 16, C0 + 16, 32, 32);
      cg.fillStyle = '#1b1d20';
      cg.fillText(String(i + 1), x, C0 + 33);
    }
  };
  const board = new Board(CW, CH, SW, SH, (cg, w) => drawScale(cg, w), 0.9);
  board.mesh.position.set(SX, SY, SZ);
  g.add(board.mesh);

  // 시료 막대(눈금 판 위) — 한 묶음
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.032, 0.016, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), N);
  g.add(bars);
  for (let i = 0; i < N; i++) bars.setColorAt(i, new THREE.Color(BAR_COL[i]!));
  const barY: number[] = Array(N).fill(cToY(0));

  // 시료 덩이(쇠 막대) — 한 묶음
  const ingots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.045, 0.075), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.45 }), N);
  g.add(ingots);
  const ingPos = Array.from({ length: N }, (_, i) => new THREE.Vector3(...START(i)));
  const ingFrom = ingPos.map((v) => v.clone());
  const ingTo = ingPos.map((v) => v.clone());
  const ingK: number[] = Array(N).fill(1);
  const IRON = new THREE.Color(0x7d848a);
  const SEL = new THREE.Color(0xe8c24a);
  const HOT = new THREE.Color(0xff7a2a);
  const hot: number[] = Array(N).fill(0);
  const tmpC = new THREE.Color();
  for (let i = 0; i < N; i++) ingots.setColorAt(i, IRON);

  // 이름표(정적, 구역 판에 모인다)
  const W = (p: [number, number, number]): [number, number, number] => world(f, p);
  tags.add(L.furnace, W([FX, 1.34, FZ]), { yaw: s.yaw, color: A_COLOR });
  // 왼쪽에 두면 체험 화면 밖으로 잘린다 → 둘 다 오른쪽에 위아래로
  tags.add(L.ore, W([FX + 0.4, 1.0, 0.12]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.coal, W([FX + 0.4, 0.84, 0.12]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.pig, W([FX + 0.1, 0.3, 0.3]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.scale, W([SX, SY + SH / 2 + 0.12, SZ + 0.02]), { yaw: s.yaw, color: A_COLOR });
  // 칸 이름은 칸 앞(아래쪽)에 — 칸 안의 시료를 가리지 않게
  tags.add(T.bins[0]!, W([BIN[0]![0], 0.06, BIN[0]![1] + 0.27]), { yaw: s.yaw, color: A_COLOR });
  tags.add(T.bins[1]!, W([BIN[1]![0], 0.06, BIN[1]![1] + 0.27]), { yaw: s.yaw, color: A_COLOR });

  const marker = new Marker(0.09);
  const tl = new Timeline();
  // ── 상태 ──
  let demo = false;
  let sel = -1;
  /** 시료별 놓은 칸(-1 아직) */
  const placed: number[] = Array(N).fill(-1);
  let done = false;
  let asked = false;
  let demoC = -1;
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; cards: HTMLButtonElement[]; ask: HTMLElement } | null = null;
  const name = (i: number): string => `시료 ${i + 1}`;
  const rightBin = (i: number): number => (T.samples[i]! >= 2 ? 0 : 1);
  const slotOf = (i: number, b: number): [number, number, number] => [BIN[b]![0] + BIN_OFF[i]![0], 0.055, BIN[b]![1] + BIN_OFF[i]![1]];
  const moveIngot = (i: number, to: [number, number, number]): void => {
    ingFrom[i]!.copy(ingPos[i]!);
    ingTo[i]!.set(...to);
    ingK[i] = 0;
  };
  const paintCards = (): void => {
    if (!ui) return;
    ui.cards.forEach((b, i) => {
      b.classList.toggle('sel', i === sel);
      b.classList.toggle('used', placed[i] === rightBin(i));
    });
    ui.ask.style.display = done && !asked && !demo ? '' : 'none';
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    demoC = -1;
    sel = -1;
    done = false;
    asked = false;
    for (let i = 0; i < N; i++) {
      placed[i] = -1;
      barC[i] = null;
      hot[i] = 0;
      moveIngot(i, START(i));
    }
    marker.hide();
    board.redraw();
    ui?.res.set('', '');
    paintCards();
  };
  const pick = (i: number): void => {
    if (demo) return;
    sel = i;
    marker.hide();
    ui?.res.set('info', fill(T.sample, { 번: i + 1, 값: T.samples[i]!.toFixed(1) }));
    paintCards();
  };
  const putIn = (b: number): void => {
    if (demo || !ui) return;
    if (sel < 0) {
      ui.res.set('info', T.pickFirst);
      return;
    }
    const i = sel;
    const pos = slotOf(i, b);
    placed[i] = b;
    moveIngot(i, pos);
    barC[i] = T.samples[i]!;
    sel = -1;
    if (b !== rightBin(i)) {
      // 선철 시료를 강철 칸에 → failPig, 강철 시료를 선철 칸에 → failSteel
      done = false;
      ui.res.set('bad', b === 1 ? T.failPig : T.failSteel);
      marker.at(g, [pos[0], pos[1] + 0.05, pos[2]], 0);
      marker.mesh.rotation.x = Math.PI / 2;
    } else {
      marker.hide();
      if (placed.every((q, k) => q === rightBin(k))) {
        done = true;
        ui.res.set('ok', T.ok);
      } else ui.res.set('info', placedText(name(i), T.bins[b]!));
    }
    paintCards();
  };
  const answer = (k: number): void => {
    if (!ui) return;
    if (k === 1) {
      asked = true;
      ui.res.set('ok', T.askOk);
    } else ui.res.set('bad', T.askBad);
    paintCards();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    paintCards();
    // 시료 1(3.5%)을 선철 칸에 → 탄소를 태워 1.0% 까지 줄이며 → 강철 칸으로
    placed[0] = 0;
    moveIngot(0, slotOf(0, 0));
    barC[0] = T.samples[0]!;
    tl.add(1.0, () => {
      demoC = T.samples[0]!;
    });
    tl.add(3.4, () => {
      demoC = -1;
      barC[0] = 1.0;
      placed[0] = 1;
      moveIngot(0, slotOf(0, 1));
    });
    tl.add(1.0, () => {
      demo = false;
      ui?.res.set('ok', T.demoDone);
      paintCards();
    });
  };

  const view = frontView(f, 2.3, 1.3, 0.6, 0.05);
  const exp = new Exp({
    title: WHY.title,
    line: WHY.line,
    desc: WHY.desc,
    view,
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const wrap = el('div', 'ms-cards');
      const cards = T.samples.map((v, i) => {
        const b = el('button', '', fill(T.sample, { 번: i + 1, 값: v.toFixed(1) }));
        b.type = 'button';
        b.addEventListener('click', () => pick(i));
        wrap.appendChild(b);
        return b;
      });
      p.body.appendChild(wrap);
      row(p.body, [
        [T.bins[0]!, () => putIn(0), true],
        [T.bins[1]!, () => putIn(1), true]
      ]);
      const res = resultLine(p.body);
      const ask = el('div');
      ask.appendChild(el('p', 'ms-sec', T.ask));
      row(ask, T.askOpts.map((t, i) => [t, () => answer(i)] as [string, () => void]));
      p.body.appendChild(ask);
      ui = { res, cards, ask };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      reset();
      setHook('__msA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[WHY.id], A_COLOR),
    exit: () => {
      reset();
      ui = null;
      easy = true;
      board.redraw();
      setHook('__msA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: WHY.id, easy, demo, sel, placed: [...placed], done, asked, bars: barC.map((v) => (v === null ? null : Math.round(v * 100) / 100)), kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: WHY.id, title: WHY.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.75, experience: exp, desc: WHY.desc });

  let tt = 0;
  let lastBoard = '';
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tt += dt;
      tl.update(dt);
      marker.update(t);
      placeChunks(tt);
      // 시범: 탄소가 줄어든다(덩이는 달궈져 빛난다)
      if (demoC >= 0) {
        demoC = Math.max(1.0, demoC - dt * 0.8);
        barC[0] = demoC;
        hot[0] = 1;
      } else hot[0] = Math.max(0, hot[0]! - dt);
      for (let i = 0; i < N; i++) {
        if (ingK[i]! < 1) {
          ingK[i] = Math.min(1, ingK[i]! + dt * 1.8);
          const k = smooth(0, 1, ingK[i]!);
          ingPos[i]!.lerpVectors(ingFrom[i]!, ingTo[i]!, k);
          ingPos[i]!.y += Math.sin(k * Math.PI) * 0.18;
        }
        dm.position.copy(ingPos[i]!);
        dm.rotation.set(0, 0, 0);
        dm.scale.setScalar(1);
        dm.updateMatrix();
        ingots.setMatrixAt(i, dm.matrix);
        tmpC.copy(i === sel ? SEL : IRON).lerp(HOT, clamp01(hot[i]!));
        ingots.setColorAt(i, tmpC);
        const v = barC[i];
        if (v === null || v === undefined) {
          dm.scale.setScalar(0);
          barY[i] = cToY(0);
        } else barY[i] = barY[i]! + (cToY(v) - barY[i]!) * Math.min(1, dt * 5);
        dm.position.set(colX(i), barY[i]!, SZ + 0.012);
        dm.updateMatrix();
        bars.setMatrixAt(i, dm.matrix);
      }
      ingots.instanceMatrix.needsUpdate = true;
      if (ingots.instanceColor) ingots.instanceColor.needsUpdate = true;
      bars.instanceMatrix.needsUpdate = true;
      // 눈금 판은 쉬움/보통이 바뀔 때만 다시 그린다
      const key = String(easy);
      if (key !== lastBoard) {
        lastBoard = key;
        board.redraw();
      }
    },
    dispose() {
      setHook('__msA', null);
    }
  };
}
