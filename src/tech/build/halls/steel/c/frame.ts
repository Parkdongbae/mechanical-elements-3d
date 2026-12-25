// steel-frame 「철골 뼈대 세우기」 — 네모 받침 위 흙 판에 벽이 받치는 벽돌 건물(왼쪽)과 기둥·보가 받치는 뼈대 건물(오른쪽)을 나란히.
// 체험: ① 층 수 손잡이(1~6층, 체험용)로 두 건물을 함께 올린다. 벽돌 건물은 「층에 맞게 두껍게」면 아래층 벽이 두꺼워지고, 「그대로 얇게」면 3층부터 아래층에
//   금이 가요(무너지는 장면 없음). ② 뼈대 건물을 「강철 기둥 → I자 보 → 바닥 → 바깥벽」 차례로 세운다(체험 차례). 붉은 무게 화살표가 지붕에서 땅까지 이어진다.
// 실패 넷: 바깥벽·바닥 먼저 · 벽돌 벽 그대로 얇게 · 기둥 없이 보 · 「벽이 전혀 필요 없어요」 고르기. (B2-171, B2-172, B2-173, B2-177)
// 그리기 호출(체험 밖): 벽돌 벽 1 + 벽돌 건물 바닥 1 + 기둥 1 + 보 1 + 바닥 1 + 바깥벽 1 = 6. 화살표·금·무게 이름표는 체험 중에만.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, btn, el, infoInto, light, plinthFor, photoStand, tag, disposeTree, forceLegend, ease, smooth, ibeamGeo, C_COLOR, PUSH } from '../common';
import { STATIONS, UI, C_EXP, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { SMALL, Lab, addStat, boxG, localGroup, mergeGeos, rodG, segK, v3, worldOf } from './kit';

const D = C_EXP.frame;
const T = STATIONS['steel-frame'];
const L = T.labels!;

/** 건물 가운데 x(벽돌 −, 뼈대 +) · 너비 · 깊이 · 층 높이 · 흙 판 두께 · 층 수 범위 */
const BX = 0.62;
const BW = 0.6;
const BD = 0.46;
const FH = 0.15;
const BASE = 0.03;
const NMIN = 1;
const NMAX = 6;
/** 금이 가기 시작하는 층 수(체험용) · 성공을 보는 층 수(체험용) */
const N_CRACK = 3;
const N_SEE = 4;

/** 벽돌 건물의 층 i(0 = 아래층) 벽 두께 */
function wallT(i: number, n: number, thick: boolean): number {
  return thick ? 0.02 + 0.014 * (n - 1 - i) : 0.02;
}

function brickWalls(n: number, thick: boolean): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const t = wallT(i, n, thick);
    const h = FH - 0.012;
    const y = BASE + i * FH + h / 2;
    list.push(boxG(BW, h, t, -BX, y, -BD / 2 + t / 2));
    for (const sd of [-1, 1]) {
      list.push(boxG(t, h, BD, -BX + sd * (BW / 2 - t / 2), y, 0));
      // 앞쪽은 기둥 같은 벽 두 토막만(안이 보이게 자른 모형)
      list.push(boxG(0.11, h, t, -BX + sd * (BW / 2 - 0.055), y, BD / 2 - t / 2));
    }
  }
  return mergeGeos(list);
}

function brickSlabs(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 1; i <= n; i++) list.push(boxG(BW + 0.02, 0.014, BD + 0.02, -BX, BASE + i * FH - 0.007, 0));
  return mergeGeos(list);
}

const COLS: [number, number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 1],
  [0, 1],
  [1, 1]
];

function frameCols(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const h = n * FH;
  for (const [cx, cz] of COLS) {
    const g = ibeamGeo(h, 0.032, 0.03);
    g.rotateZ(Math.PI / 2);
    g.translate(BX + cx * (BW / 2 - 0.02), BASE + h / 2, cz * (BD / 2 - 0.02));
    list.push(g);
  }
  return mergeGeos(list);
}

function frameBeams(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 1; i <= n; i++) {
    const y = BASE + i * FH - 0.014;
    for (const cz of [-1, 1]) {
      const g = ibeamGeo(BW - 0.04, 0.026, 0.02);
      g.translate(BX, y, cz * (BD / 2 - 0.02));
      list.push(g);
    }
    for (const cx of [-1, 0, 1]) {
      const g = ibeamGeo(BD - 0.04, 0.026, 0.02);
      g.rotateY(Math.PI / 2);
      g.translate(BX + cx * (BW / 2 - 0.02), y, 0);
      list.push(g);
    }
  }
  return mergeGeos(list);
}

function frameFloors(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 1; i <= n; i++) list.push(boxG(BW - 0.01, 0.01, BD - 0.01, BX, BASE + i * FH + 0.005, 0));
  return mergeGeos(list);
}

/** 얇은 바깥벽: 뒤·양옆은 판, 앞은 층마다 아래쪽 띠(안이 보이게) */
function frameSkin(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const h = n * FH;
  const t = 0.006;
  list.push(boxG(BW + 0.02, h, t, BX, BASE + h / 2, -BD / 2 - 0.006));
  for (const sd of [-1, 1]) list.push(boxG(t, h, BD + 0.02, BX + sd * (BW / 2 + 0.006), BASE + h / 2, 0));
  for (let i = 0; i < n; i++) list.push(boxG(BW + 0.02, FH * 0.38, t, BX, BASE + i * FH + FH * 0.19, BD / 2 + 0.006));
  return mergeGeos(list);
}

/** 금(벽돌 건물 앞 벽 토막 앞면의 갈지자 줄) */
function cracks(n: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const rows = Math.min(2, n);
  for (let i = 0; i < rows; i++) {
    for (const sd of [-1, 1]) {
      const cx = -BX + sd * (BW / 2 - 0.055);
      const y0 = BASE + i * FH + 0.015;
      const zf = BD / 2 + 0.003 + (i === 0 ? wallT(0, n, false) * 0 : 0);
      const pts: [number, number][] = [
        [cx - 0.02, y0 + FH * 0.78],
        [cx + 0.012, y0 + FH * 0.55],
        [cx - 0.01, y0 + FH * 0.32],
        [cx + 0.018, y0 + FH * 0.08]
      ];
      for (let k = 0; k < pts.length - 1; k++) list.push(rodG([pts[k]![0], pts[k]![1], zf], [pts[k + 1]![0], pts[k + 1]![1], zf], 0.0035, 4));
    }
  }
  return mergeGeos(list);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것: 흙 판(땅) ──
  addStat(c, s, top, [boxG(2.36, BASE, 0.64, 0, BASE / 2, 0)], M.soil);

  // ── 움직이는 것 ──
  const bWall = new THREE.Mesh(new THREE.BufferGeometry(), M.brick);
  const bSlab = new THREE.Mesh(new THREE.BufferGeometry(), M.concrete);
  const fCol = new THREE.Mesh(new THREE.BufferGeometry(), M.steel);
  const fBeam = new THREE.Mesh(new THREE.BufferGeometry(), M.steelDark);
  const fFloor = new THREE.Mesh(new THREE.BufferGeometry(), M.concrete);
  const fSkin = new THREE.Mesh(new THREE.BufferGeometry(), M.concreteLight);
  const crack = new THREE.Mesh(new THREE.BufferGeometry(), M.frame);
  g.add(bWall, bSlab, fCol, fBeam, fFloor, fSkin, crack);
  const frameParts = [fCol, fBeam, fFloor, fSkin];
  const crackTag = tag(D.crack, 0.05, PUSH);
  const wTagB = tag(D.weight, 0.05, PUSH);
  const wTagF = tag(D.weight, 0.05, PUSH);
  const arB = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  const arF = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  g.add(crackTag, wTagB, wTagF, ...arB.map((a) => a.group), ...arF.map((a) => a.group));
  light(c, W(0, 3.8, 1.8), W(0, 0.5, 0), { intensity: 85, angle: 0.5 });
  photoStand(c, s, top, { lx: 0, lz: -0.62, y: 1.32, width: 0.6 });

  // 이름표(움직이지 않는 것)
  SMALL.bag.add(L.brick!, W(-1.2, 0.14, 0.1), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.column!, W(1.1, 0.1, 0.2), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.ibeam!, W(1.1, 0.19, 0.2), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.floor!, W(1.1, 0.28, 0.2), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.skin!, W(1.1, 0.37, 0.2), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.ground, W(0, 0.06, 0.37), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.brickName, W(-BX, -0.1, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.frameName, W(BX, -0.1, 0.815), { yaw: s.yaw, color: C_COLOR });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let n = 3;
  let thick = true;
  let placed = [true, true, true, true];
  const drop = [0, 0, 0, 0];
  let explode = 0;
  let demo = -1;
  let geoKey = '';
  let floorsS: { set(v: number): void } | null = null;
  let segWall: { set(i: number): void } | null = null;
  let explodeS: { set(v: number): void } | null = null;
  let partBtns: HTMLButtonElement[] = [];
  let countEl: HTMLElement | null = null;

  const rebuild = (): void => {
    const key = `${n}|${thick}`;
    if (key === geoKey) return;
    geoKey = key;
    for (const m of [bWall, bSlab, fCol, fBeam, fFloor, fSkin, crack]) m.geometry.dispose();
    bWall.geometry = brickWalls(n, thick);
    bSlab.geometry = brickSlabs(n);
    fCol.geometry = frameCols(n);
    fBeam.geometry = frameBeams(n);
    fFloor.geometry = frameFloors(n);
    fSkin.geometry = frameSkin(n);
    crack.geometry = cracks(n);
  };

  const nextPart = (): number => placed.findIndex((p) => !p);
  const cracked = (): boolean => n >= N_CRACK && !thick;

  const paint = (): void => {
    rebuild();
    const vis = active;
    // 떼어 보기: 바깥벽 → 바닥 → I자 보 → 강철 기둥 차례로 앞으로 빠진다
    const ex = [smooth(0.75, 1, explode), smooth(0.5, 0.75, explode), smooth(0.25, 0.5, explode), smooth(0, 0.25, explode)];
    frameParts.forEach((m, i) => {
      m.visible = placed[i]!;
      m.position.set(0, ex[i]! * 0.08 * i + drop[i]!, ex[i]! * (0.14 + 0.13 * i));
    });
    const h = n * FH + BASE;
    const cr = vis && cracked();
    crack.visible = cr;
    crackTag.visible = cr;
    crackTag.position.set(-BX, BASE + FH * 0.5, BD / 2 + 0.1);
    for (const [k, a] of arB.entries()) {
      const ax = -BX + (k === 0 ? -1 : 1) * (BW / 2 - 0.055);
      a.set(v3(ax, h + 0.12, BD / 2 + 0.04), v3(ax, -0.005, BD / 2 + 0.04));
      a.visible = vis;
    }
    const fOn = vis && placed[0]! && placed[1]! && explode < 0.02;
    for (const [k, a] of arF.entries()) {
      const ax = BX + (k === 0 ? -1 : 1) * (BW / 2 - 0.02);
      a.set(v3(ax, h + 0.12, BD / 2 + 0.03), v3(ax, -0.005, BD / 2 + 0.03));
      a.visible = fOn;
    }
    wTagB.visible = vis;
    wTagB.position.set(-BX, h + 0.18, BD / 2 + 0.04);
    wTagF.visible = fOn;
    wTagF.position.set(BX, h + 0.18, BD / 2 + 0.04);
    const nx = nextPart();
    partBtns.forEach((b, i) => {
      b.classList.toggle('done', placed[i]!);
      b.classList.toggle('sl-blink', lab.easy && i === nx);
    });
    if (countEl) countEl.textContent = fill(D.count, { 수: placed.filter(Boolean).length });
  };

  const check = (): void => {
    if (!lab.res) return;
    if (cracked()) lab.res.set('bad', D.failThin);
    else if (placed.every(Boolean) && n >= N_SEE && thick) lab.res.set('ok', D.success);
    else if (placed.every(Boolean) && n < N_SEE) lab.res.set('info', D.moreFloors);
    else if (lab.res.kind() === 'bad' && lab.res.el.textContent === D.failThin) lab.res.set('', '');
  };

  const place = (i: number): void => {
    if (placed[i]) return;
    const nx = nextPart();
    if (i !== nx) {
      // 기둥 없이 보를 걸면 · 뼈대보다 바닥·바깥벽을 먼저 놓으면
      lab.res?.set('bad', i === 1 && !placed[0] ? D.failBeam : D.failOrder);
      const b = partBtns[i];
      if (b) {
        b.classList.add('bad');
        setTimeout(() => b.classList.remove('bad'), 900);
      }
      return;
    }
    placed[i] = true;
    drop[i] = 0.3;
    lab.res?.set('info', D.placed[i]!);
    if (placed.every(Boolean)) check();
    paint();
  };

  const setN = (v: number): void => {
    n = v;
    floorsS?.set(v);
    paint();
  };

  const reset = (): void => {
    demo = -1;
    n = 2;
    thick = true;
    placed = [false, false, false, false];
    drop.fill(0);
    explode = 0;
    floorsS?.set(n);
    segWall?.set(0);
    explodeS?.set(0);
    lab.res?.set('', '');
    lab.clearIdea();
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [x + fx * 2.9, top + 1.25, z + fz * 2.9], target: [x, top + 0.5, z] },
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      reset();
      lab.top(p, D, () => paint());
      p.body.appendChild(forceLegend(false));
      floorsS = p.slider({
        label: D.floors,
        min: NMIN,
        max: NMAX,
        value: n,
        ends: D.floorEnds,
        format: (v) => fill(D.floorFmt, { 수: v }),
        onInput: (v) => {
          demo = -1;
          setN(v);
          check();
        }
      });
      p.body.appendChild(el('div', 'sl-sec', D.brickWall));
      const sw = p.choices(D.brickWalls, (i) => {
        demo = -1;
        thick = i === 0;
        paint();
        check();
      }, 0);
      segK(sw, 'wall');
      segWall = sw;
      p.body.appendChild(el('div', 'sl-sec', D.order));
      const grid = el('div', 'sl-grid');
      grid.style.gridTemplateColumns = '1fr 1fr';
      partBtns = D.parts.map((t, i) => {
        const b = btn(t, `part${i}`, () => {
          demo = -1;
          place(i);
        }, '');
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      countEl = el('p', 'sl-count');
      p.body.appendChild(countEl);
      explodeS = p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        value: 0,
        ends: UI.explodeEnds,
        format: (v) => `${v}%`,
        onInput: (v) => {
          explode = v / 100;
          paint();
        }
      });
      lab.idea(p, D.ideaQ, D.ideas, (i) => {
        const good = i === D.ideaRight;
        lab.markIdea(i, good);
        lab.res?.set(good ? 'info' : 'bad', good ? D.ideaOk : D.failIdea);
      });
      lab.bottom(
        p,
        () => {
          reset();
          demo = 0;
        },
        reset
      );
      paint();
    },
    after: (_x, p) => {
      const nn = el('p', 'mk-exp-note');
      nn.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(nn);
      infoInto(p, T, C_COLOR);
    },
    exit: () => {
      active = false;
      lab.exit();
      floorsS = null;
      segWall = null;
      explodeS = null;
      partBtns = [];
      countEl = null;
      demo = -1;
      n = 3;
      thick = true;
      placed = [true, true, true, true];
      drop.fill(0);
      explode = 0;
      paint();
    }
  });

  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: T.verb, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(T.part!, W(0, -0.4, 0.815), { yaw: s.yaw, color: C_COLOR });
  paint();

  return {
    update(dt) {
      if (demo >= 0) {
        const d0 = demo;
        demo += dt;
        const at = (t: number): boolean => d0 < t && demo >= t;
        for (let i = 0; i < 4; i++) if (at(0.4 + i * 1.0)) place(i);
        for (let k = 3; k <= NMAX; k++) if (at(4.6 + (k - 3) * 0.8)) {
          setN(k);
          check();
        }
        if (demo > 8.5) demo = -1;
      }
      let moved = false;
      for (let i = 0; i < 4; i++) {
        if (drop[i]! > 0) {
          drop[i] = ease(drop[i]!, 0, dt, 7);
          if (drop[i]! < 0.001) drop[i] = 0;
          moved = true;
        }
      }
      if (moved) paint();
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
