// mobile-cell 땅을 칸으로 나누기 — 육각 칸에 번호(색)를 칠해요. 이웃한 칸에 같은 번호를 칠하면 전파가 섞이고,
// 떨어진 칸에서는 같은 번호를 다시 써요. 칸에서 칸으로 넘겨받기는 만들지 않는다(더 보기로만).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type TagBag, Board, A_COLOR, Demo, Exp, addStation, boxPlinth, levelChoice, light, localToWorld, panelPhotos, pickOn, statusLine, testHook } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { T } from './text';
import { box, photoAt, stand, standView } from './util';

const S = TEXT.cell;
const SLOT = SLOTS['mobile-cell']!;

const DIRS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1]
];
/** 번호 세 가지의 색(번호 글자도 함께 써서 색만으로 구별하지 않게) */
const PAL = ['#e8a23c', '#4f9ad8', '#58c28a'];
const PAL_HEX = [0xe8a23c, 0x4f9ad8, 0x58c28a];

interface Cell {
  q: number;
  r: number;
  ring: number;
  nb: number[];
}

const CELLS: Cell[] = [];
for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) CELLS.push({ q, r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)), nb: [] });
CELLS.sort((a, b) => a.ring - b.ring || Math.atan2(a.r * 0.866, a.q + a.r / 2) - Math.atan2(b.r * 0.866, b.q + b.r / 2));
CELLS.forEach((c, i) => {
  for (const [dq, dr] of DIRS) {
    const j = CELLS.findIndex((o) => o.q === c.q + dq && o.r === c.r + dr);
    c.nb.push(j);
  }
  void i;
});
/** 풀이 한 가지: 이웃한 칸은 항상 다른 번호가 되는 칠하기(번호 세 가지) */
const SOL = CELLS.map((c) => (((c.q - c.r) % 3) + 3) % 3);

let HS = 0.3; // 육각형 한 변(m) — 쉬움(칸 7개)은 크게, 보통(칸 19개)은 작게
const BW = 2.9;
const BH = 2.5;
const PW = 1024;
const PHH = Math.round((PW * BH) / BW);
const PPM = PW / BW;
const hexLocal = (c: Cell): [number, number] => [HS * Math.sqrt(3) * (c.q + c.r / 2), HS * 1.5 * c.r];

export function buildCellStand(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.8;
  boxPlinth(c, px, pz, 1.55, 1.4, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;

  // ── 정적: 뒤판(사진 거는 판)과 지붕 난간 ──
  box(3.0, 1.5, 0.06, M.frame, 0, 0.75, -1.34, st);
  box(3.08, 0.05, 0.1, M.alu, 0, 1.52, -1.34, st);
  for (const x of [-1.45, 1.45]) box(0.06, 0.34, 0.06, M.alu, x, 0.17, 1.3, st);
  box(2.96, 0.04, 0.04, M.alu, 0, 0.32, 1.3, st);
  photoAt(c, 'mobile-cell', 0, dyn, -0.78, 0.82, -1.29, 1.2);
  photoAt(c, 'mobile-cell', 1, dyn, 0.8, 0.84, -1.29, 0.82);

  // ── 땅 판(바닥에 닿는 얇은 콘크리트 판) ──
  box(BW + 0.04, 0.03, BH + 0.04, M.concrete, 0, 0.015, 0, st);

  // ── 그림판: 육각 칸 ──
  const st2 = {
    level: 0 as 0 | 1,
    colors: CELLS.map(() => -1),
    fixed: CELLS.map(() => false),
    active: CELLS.map(() => true),
    done: false
  };
  const activeSet = (): void => {
    HS = st2.level === 0 ? 0.5 : 0.3;
    for (let i = 0; i < CELLS.length; i++) st2.active[i] = st2.level === 1 || CELLS[i]!.ring <= 1;
  };
  const conflicts = (): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < CELLS.length; i++) {
      if (!st2.active[i] || st2.colors[i]! < 0) continue;
      for (const j of CELLS[i]!.nb) if (j > i && st2.active[j] && st2.colors[j] === st2.colors[i]) out.push([i, j]);
    }
    return out;
  };
  const hexPath = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number): void => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = ((60 * k - 30) * Math.PI) / 180;
      const x = cx + s * Math.cos(a);
      const y = cy + s * Math.sin(a);
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  };
  const center = (i: number): [number, number] => {
    const [lx, lz] = hexLocal(CELLS[i]!);
    return [PW / 2 + lx * PPM, PHH / 2 + lz * PPM];
  };
  let bad: [number, number][] = [];
  const draw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = c.bright ? '#dfe5ea' : '#161d28';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = c.bright ? '#9aa6b2' : '#33415a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    const s = HS * PPM;
    for (let i = 0; i < CELLS.length; i++) {
      const [cx, cy] = center(i);
      hexPath(g, cx, cy, s - 3);
      if (!st2.active[i]) {
        g.fillStyle = c.bright ? '#cfd6dd' : '#1f2735';
        g.fill();
        continue;
      }
      const col = st2.colors[i]!;
      g.fillStyle = col >= 0 ? PAL[col]! : c.bright ? '#aab4bf' : '#3a4558';
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = c.bright ? '#2b3440' : '#0b0f16';
      g.stroke();
      if (col >= 0) {
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 3;
        for (const rr of [0.55, 0.8]) {
          g.beginPath();
          g.arc(cx, cy, s * rr, 0, Math.PI * 2);
          g.stroke();
        }
      }
      g.fillStyle = col >= 0 ? '#10151c' : c.bright ? '#2b3440' : '#8793a6';
      g.font = `800 ${Math.round(s * 0.42)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(col >= 0 ? String(col + 1) : '?', cx, cy + s * 0.5);
      if (st2.fixed[i]) {
        const lx = cx - s * 0.52;
        const ly = cy - s * 0.34;
        g.fillStyle = '#10151c';
        g.fillRect(lx - 11, ly - 2, 22, 17);
        g.strokeStyle = '#10151c';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(lx, ly - 2, 7, Math.PI, 0);
        g.stroke();
      }
    }
    // 같은 번호가 맞닿은 경계: 빨간 줄 + 「지직」
    for (const [i, j] of bad) {
      const a = CELLS[i]!;
      const d = a.nb.indexOf(j);
      const [cx, cy] = center(i);
      const a0 = ((60 * d - 30) * Math.PI) / 180;
      const a1 = ((60 * d + 30) * Math.PI) / 180;
      const x0 = cx + s * Math.cos(a0);
      const y0 = cy + s * Math.sin(a0);
      const x1 = cx + s * Math.cos(a1);
      const y1 = cy + s * Math.sin(a1);
      g.strokeStyle = '#ff3b30';
      g.lineWidth = 12;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      g.font = `800 40px ${FONT}`;
      g.textAlign = 'center';
      g.lineWidth = 8;
      g.strokeStyle = '#7a0b05';
      g.strokeText(S.noise, mx, my);
      g.fillStyle = '#fff3f0';
      g.fillText(S.noise, mx, my);
    }
  };
  const board = new Board(PW, PHH, BW, BH, draw, 0.4);
  board.mesh.rotation.x = -Math.PI / 2;
  board.mesh.position.set(0, 0.04, 0);
  dyn.add(board.mesh);

  // ── 기지국 탑(칸마다 하나, 한 번에 그림) ──
  const towerGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.014, 0.022, 0.26, 8).translate(0, 0.13, 0),
    ...[0, 1, 2].map((k) => new THREE.BoxGeometry(0.05, 0.1, 0.014).translate(0, 0, 0.034).rotateY((k * 2 * Math.PI) / 3).translate(0, 0.25, 0))
  ])!;
  const towers = new THREE.InstancedMesh(towerGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.3 }), CELLS.length);
  dyn.add(towers);
  const dummy = new THREE.Object3D();
  const tc = new THREE.Color();
  const syncTowers = (): void => {
    for (let i = 0; i < CELLS.length; i++) {
      const [lx, lz] = hexLocal(CELLS[i]!);
      dummy.position.set(lx, 0.04, lz);
      dummy.scale.setScalar(st2.active[i] ? (HS / 0.3) * 0.9 : 0.0001);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
      const col = st2.colors[i]!;
      tc.set(col >= 0 ? PAL_HEX[col]! : c.bright ? 0xdde3e8 : 0x9aa4b2);
      towers.setColorAt(i, tc);
    }
    towers.instanceMatrix.needsUpdate = true;
    if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
  };

  // ── 자동차: 가운데 칸 안에서만 달려요 ──
  const car = new THREE.Group();
  const carMat = c.P.get('mo:cellCar', () => new THREE.MeshStandardMaterial({ color: 0xe8e8ee, roughness: 0.4, metalness: 0.4 }));
  box(0.1, 0.03, 0.05, carMat, 0, 0.03, 0, car);
  box(0.05, 0.026, 0.044, M.glass, -0.005, 0.056, 0, car);
  dyn.add(car);

  // ── 이름표 ──
  const tp = (lx: number, ly: number, lz: number): [number, number, number] => localToWorld(px, pz, yaw, lx, PH + ly, lz);
  tags.add(S.tags.tower, tp(-0.75, 0.55, -0.05), { yaw, color: A_COLOR });
  tags.add(S.tags.antenna, tp(0.5, 0.66, -0.05), { yaw, color: A_COLOR });
  tags.add(S.tags.border, tp(0.8, 0.25, 0.35), { yaw, color: A_COLOR });
  tags.add(S.tags.car, tp(-0.6, 0.3, 0.6), { yaw, color: A_COLOR });
  light(c, [px - Math.sin(yaw) * 0.4, 3.9, pz + Math.cos(yaw) * 1.8], [px, PH + 0.1, pz], { intensity: 150, angle: 0.55, color: 0xffd9a6 });

  // ── 체험 ──
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let note: HTMLElement | null = null;
  let legend: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;
  let t = 0;

  const repaint = (): void => {
    bad = conflicts();
    board.redraw();
    syncTowers();
  };
  const reset = (): void => {
    activeSet();
    for (let i = 0; i < CELLS.length; i++) {
      st2.colors[i] = -1;
      st2.fixed[i] = false;
    }
    if (st2.level === 0) {
      for (const i of [0, 1]) {
        st2.colors[i] = SOL[i]!;
        st2.fixed[i] = true;
      }
    }
    st2.done = false;
    repaint();
  };
  const evaluate = (announce: boolean): void => {
    repaint();
    const left = CELLS.filter((_, i) => st2.active[i] && st2.colors[i]! < 0).length;
    if (bad.length) {
      status?.set(S.bad, 'bad');
      if (announce) sfx('wrong', 0.5);
      return;
    }
    if (left > 0) {
      status?.set(T.cell.left(left), 'info');
      return;
    }
    const cnt = CELLS.filter((_, i) => st2.active[i]).length;
    const used = st2.colors.filter((v, i) => st2.active[i] && v >= 0);
    const kinds = new Set(used).size;
    // 「같은 번호를 다시 썼다」는 실제로 같은 번호가 두 칸 이상일 때만
    const reused = kinds < used.length;
    status?.set(`${S.ok} ${T.cell.done(kinds, cnt, reused)}`, 'ok');
    if (announce && !st2.done) sfx('ok', 0.6);
    st2.done = true;
  };
  const tap = (i: number): void => {
    if (!st2.active[i]) return;
    if (st2.fixed[i]) {
      status?.set(T.cell.locked, 'info');
      return;
    }
    st2.colors[i] = st2.colors[i]! < 0 ? 0 : (st2.colors[i]! + 1) % 3;
    st2.done = false;
    evaluate(true);
  };
  const cellWorld = (i: number): [number, number, number] => {
    const [lx, lz] = hexLocal(CELLS[i]!);
    return localToWorld(px, pz, yaw, lx, PH + 0.04, lz);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.also],
    get view() {
      return standView(px, PH, pz, yaw, 3.2, 3.3, 0.2, 0.0);
    },
    viewPhone: { pos: localToWorld(px, pz, yaw, 0, PH + 3.6, 3.3), target: localToWorld(px, pz, yaw, 0, PH - 0.1, 0.1) },
    notes: ['simple'],
    more: S.more,
    orbit: [2.2, 6.5],
    build(x, p) {
      levelChoice(
        p,
        (lv) => {
          demo.stop();
          st2.level = lv;
          reset();
          if (note) note.textContent = lv === 0 ? S.easyNote : S.normalNote;
          status?.set(T.cell.start, 'info');
        },
        st2.level
      );
      note = p.text(S.hint);
      legend = document.createElement('div');
      Object.assign(legend.style, { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '4px 0 6px' });
      PAL.forEach((col, k) => {
        const chip = document.createElement('span');
        chip.textContent = `${k + 1}  ${T.cell.kind(k + 1)}`;
        Object.assign(chip.style, { background: col, color: '#10151c', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', fontSize: '13px' });
        legend!.appendChild(chip);
      });
      p.body.appendChild(legend);
      status = statusLine(p);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        reset();
        dbtn.textContent = TEXT.ui.demoStop;
        const order = CELLS.map((_, i) => i).filter((i) => st2.active[i] && !st2.fixed[i]);
        demo.start([
          ...order.map((i, k) => ({
            at: 0.5 + k * 0.4,
            run: () => {
              st2.colors[i] = SOL[i]!;
              evaluate(false);
            }
          })),
          {
            at: 0.9 + order.length * 0.4,
            run: () => {
              dbtn.textContent = TEXT.ui.demo;
              evaluate(true);
            }
          }
        ]);
      });
      p.button(T.cell.clear, () => {
        demo.stop();
        dbtn.textContent = TEXT.ui.demo;
        reset();
        status?.set(T.cell.start, 'info');
      });
      note.textContent = st2.level === 0 ? S.easyNote : S.normalNote;
      p.text(T.cell.lockHint, 'mk-exp-note');
      panelPhotos(p, S.id);
      stopPick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        const u = hit.uv.x * PW;
        const v = (1 - hit.uv.y) * PHH;
        let best = -1;
        let bd = HS * PPM;
        for (let i = 0; i < CELLS.length; i++) {
          const [cx, cy] = center(i);
          const d = Math.hypot(cx - u, cy - v);
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
        if (best >= 0) {
          demo.stop();
          tap(best);
        }
      });
      reset();
      status.set(T.cell.start, 'info');
      void x;
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      stopPick?.();
      stopPick = null;
      status = null;
      note = null;
      legend = null;
      st2.level = 0;
      reset();
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.4 });

  activeSet();
  reset();

  testHook(S.id, {
    badTap: () => {
      st2.level = 0;
      reset();
      const i = CELLS.findIndex((cc, k) => st2.active[k] && !st2.fixed[k] && cc.nb.some((j) => j > k && j >= 0 && st2.active[j] && !st2.fixed[j]));
      const j = CELLS[i]!.nb.find((n) => n > i && n >= 0 && st2.active[n] && !st2.fixed[n])!;
      tap(i);
      tap(j);
    },
    okFill: () => {
      st2.level = 0;
      reset();
      for (let i = 0; i < CELLS.length; i++) if (st2.active[i] && !st2.fixed[i]) st2.colors[i] = SOL[i]!;
      evaluate(true);
    }
  });
  if (import.meta.env.DEV) {
    const w = window as unknown as { __mobileCell?: unknown };
    w.__mobileCell = {
      pos: cellWorld,
      info: () => ({ colors: [...st2.colors], fixed: [...st2.fixed], active: [...st2.active], sol: SOL, nb: CELLS.map((c) => c.nb) })
    };
  }
  return {
    stations: 1,
    update(dt) {
      t += dt;
      const a = t * 0.8;
      const carR = HS * 0.5;
      car.position.set(Math.cos(a) * carR, 0.04, Math.sin(a) * carR);
      car.rotation.y = -a - Math.PI / 2;
    }
  };
}
